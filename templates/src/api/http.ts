/**
 * 统一请求层（基础层）：组件/页面禁裸 axios（结构门禁 check_structure 会判红）。
 * 拦截器只做四件事：注入令牌、统一解包 BaseResult、401 单飞续期、错误归一为 AppError。
 * 禁止在这里弹 message.error —— 弹提示是页面的决定（内联展示 / 静默 / toast 各不相同）。
 *
 * 依赖方向：基础层不 import 状态层（否则 stores → api → stores 成环），
 * 取令牌/刷新成功/认证失效三个回调由 session store 在装配时注入（authBridge）。
 */
import axios, {
  type AxiosError,
  type AxiosInstance,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from 'axios';

import { ENDPOINTS } from '@/api/endpoints';
import { AppError, toAppError } from '@/api/errors';
import type { BaseResult } from '@/api/types';

type TokenReader = () => string | null;
type AuthFailureHandler = () => void;
type TokenRefreshedHandler = (token: string) => void;

let readToken: TokenReader = () => null;
let onAuthFailure: AuthFailureHandler = () => undefined;
let onTokenRefreshed: TokenRefreshedHandler = () => undefined;

/** 令牌桥：由 stores/session.ts 注入实现，避免基础层反向依赖状态层 */
export const authBridge = {
  setTokenReader(reader: TokenReader): void {
    readToken = reader;
  },
  setAuthFailureHandler(handler: AuthFailureHandler): void {
    onAuthFailure = handler;
  },
  setTokenRefreshedHandler(handler: TokenRefreshedHandler): void {
    onTokenRefreshed = handler;
  },
};

const BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

/** 业务请求实例（带拦截器）。response 拦截器出来的直接是 BaseResult.data */
export const http: AxiosInstance = axios.create({ baseURL: BASE_URL, timeout: 15_000 });

/** 刷新实例：不带拦截器，避免 401 → refresh → 再 401 的死循环 */
const refreshClient: AxiosInstance = axios.create({ baseURL: BASE_URL, timeout: 15_000 });

http.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = readToken();
  if (token) config.headers.set('Authorization', `Bearer ${token}`);
  return config;
});

type RetriableConfig = InternalAxiosRequestConfig & { __retried?: boolean };

/** 单飞：并发 N 个 401 共享同一个 Promise，只发 1 次 /auth/refresh */
let refreshing: Promise<string | null> | null = null;

export function refreshAccessToken(): Promise<string | null> {
  if (!refreshing) {
    refreshing = refreshClient
      .post<BaseResult<{ accessToken: string }>>(ENDPOINTS.auth.refresh)
      .then((response) => {
        const body = response.data;
        return body.code === 200 && body.data?.accessToken ? body.data.accessToken : null;
      })
      .catch(() => null)
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

http.interceptors.response.use(
  async (response) => {
    const body = response.data as BaseResult<unknown>;
    if (!body || typeof body.code !== 'number') {
      // 非契约响应（静态文件 / 代理异常）：原样透传，交给调用方判断
      return response.data as never;
    }
    if (body.code === 200) return body.data as never;

    // 契约允许"HTTP 200 + code 401"：同样走单飞续期 + 重放一次（__retried 防死循环）
    if (body.code === 401) {
      const config = response.config as RetriableConfig;
      if (!config.__retried) {
        config.__retried = true;
        const token = await refreshAccessToken();
        if (token) {
          onTokenRefreshed(token);
          config.headers.set('Authorization', `Bearer ${token}`);
          return http.request(config);
        }
        onAuthFailure();
      }
    }
    throw new AppError(body.code, body.msg);
  },
  async (error: unknown) => {
    const axiosError = error as AxiosError<BaseResult<unknown>>;
    const config = axiosError.config as RetriableConfig | undefined;
    const status = axiosError.response?.status ?? -1;

    if (status === 401 && config && !config.__retried) {
      config.__retried = true;
      const token = await refreshAccessToken();
      if (token) {
        onTokenRefreshed(token);
        config.headers.set('Authorization', `Bearer ${token}`);
        return http.request(config);
      }
      onAuthFailure();
    }

    const body = axiosError.response?.data;
    if (body && typeof body.code === 'number') {
      throw new AppError(body.code, body.msg, { raw: axiosError });
    }
    if (axiosError.code === 'ERR_CANCELED') throw new AppError(-2, '请求已取消', { raw: axiosError });
    if (axiosError.code === 'ECONNABORTED' || axiosError.code === 'ETIMEDOUT') {
      throw new AppError(-3, '请求超时，请稍后重试', { raw: axiosError });
    }
    if (!axiosError.response) throw new AppError(-4, '网络异常，请检查网络连接', { raw: axiosError });
    throw new AppError(status, axiosError.message || '请求失败', { raw: axiosError });
  },
);

/** 类型化请求入口：拦截器已把 BaseResult.data 解包出来，失败一定是 AppError */
export async function request<T>(config: AxiosRequestConfig): Promise<T> {
  try {
    const response = await http.request(config);
    // 响应拦截器在运行时已经把 AxiosResponse 换成了 BaseResult.data；
    // axios 1.21 的类型仍按 AxiosResponse 推断（R 默认是内部 symbol），这里断言回业务类型。
    return response as T;
  } catch (error) {
    throw toAppError(error);
  }
}
