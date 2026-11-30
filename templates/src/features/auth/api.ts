import { ENDPOINTS } from '@/api/endpoints';
import { request } from '@/api/http';

/** 认证域接口（能力层）：只被 stores/session 与登录页使用，返回类型化数据 */

export type LoginPayload = {
  username: string;
  password: string;
};

export type LoginResult = {
  /** accessToken 只在内存，不落盘（刷新页面靠 Cookie 续期） */
  accessToken: string;
};

export type MeResult = {
  id: string;
  name: string;
  username: string;
  roles: string[];
  perms: string[];
};

export function login(payload: LoginPayload): Promise<LoginResult> {
  return request<LoginResult>({ url: ENDPOINTS.auth.login, method: 'POST', data: payload });
}

export function fetchMe(): Promise<MeResult> {
  return request<MeResult>({ url: ENDPOINTS.auth.me, method: 'GET' });
}

export function logout(): Promise<null> {
  return request<null>({ url: ENDPOINTS.auth.logout, method: 'POST' });
}
