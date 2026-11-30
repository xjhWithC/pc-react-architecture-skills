import { HttpResponse, delay, http } from 'msw';

import { ENDPOINTS } from '@/api/endpoints';
import { PERMS } from '@/api/permissions';
import type { BaseResult, PageResult } from '@/api/types';
import type { DemoRow, DemoStatus } from '@/features/example/types';
import { formatDateTime } from '@/shared/utils/datetime';

/**
 * MSW handlers：严格按后端契约实现（BaseResult{code,msg,data} + 分页 {records,total,page,size}
 * + 时间 yyyy-MM-dd HH:mm:ss + 金额字符串）。页面代码与真后端完全一致，切换只改环境变量。
 *
 * 边界（诚实说明）：
 * - refreshToken 用普通 Cookie 模拟 HttpOnly Cookie 的"刷新页面仍能续期"语义
 *   （浏览器 mock 无法写 HttpOnly；生产必须由后端下发 HttpOnly + SameSite + 短有效期）。
 * - 数据在内存里（刷新页面重置），用于演示；不要把它当持久化。
 */

const API_BASE = '/api/v1';
const REFRESH_COOKIE = 'mock_refresh';
const MAX_PAGE_SIZE = 100;

type MockUser = {
  id: string;
  name: string;
  username: string;
  password: string;
  roles: string[];
  perms: string[];
};

const MOCK_USERS: MockUser[] = [
  {
    id: 'u-admin',
    name: '管理员',
    username: 'admin',
    password: 'admin123',
    roles: ['admin'],
    perms: [PERMS.exampleRead, PERMS.exampleCreate, PERMS.exampleDelete],
  },
  {
    id: 'u-operator',
    name: '运营',
    username: 'operator',
    password: 'operator123',
    roles: ['operator'],
    perms: [PERMS.exampleRead],
  },
  {
    id: 'u-viewer',
    name: '访客',
    username: 'viewer',
    password: 'viewer123',
    roles: ['viewer'],
    perms: [],
  },
];

const DEMO_ROWS: DemoRow[] = Array.from({ length: 26 }, (_, index) => {
  const createdAt = new Date(Date.UTC(2026, 0, 1, 0, 30, 0) - index * 86_400_000);
  return {
    id: `demo-${index + 1}`,
    name: `示例数据 ${index + 1}`,
    amount: (1000 + index * 88.5).toFixed(2),
    status: (index % 3 === 0 ? 'disabled' : 'enabled') satisfies DemoStatus,
    createdAt: formatDateTime(createdAt),
  };
});

function ok<T>(data: T): BaseResult<T> {
  return { code: 200, msg: 'ok', data };
}

function fail<T>(code: number, msg: string): BaseResult<T | null> {
  return { code, msg, data: null };
}

function httpError(code: number, msg: string): HttpResponse<BaseResult<null>> {
  const body: BaseResult<null> = fail<null>(code, msg);
  // 也允许后端用 HTTP 4xx 表达鉴权失败：请求层两条路径（HTTP 401 / 契约 401）都走单飞续期
  return HttpResponse.json(body, { status: code });
}

function tokenFor(user: MockUser): string {
  return `mock-access:${user.username}`;
}

function userFromToken(token: string): MockUser | null {
  const username = token.replace('mock-access:', '');
  return MOCK_USERS.find((user) => user.username === username) ?? null;
}

function readAuthUser(request: Request): MockUser | null {
  const header = request.headers.get('Authorization');
  if (!header?.startsWith('Bearer ')) return null;
  return userFromToken(header.slice('Bearer '.length));
}

function setRefreshCookie(username: string | null): void {
  if (typeof document === 'undefined') return;
  document.cookie =
    username === null
      ? `${REFRESH_COOKIE}=; path=/; max-age=0`
      : `${REFRESH_COOKIE}=${encodeURIComponent(username)}; path=/; SameSite=Lax`;
}

/** mock 的"服务端 cookie 查表"：cookie 里放用户名，刷新页面后仍能恢复会话（模拟 HttpOnly refreshToken） */
function readRefreshCookie(): MockUser | null {
  if (typeof document === 'undefined') return null;
  const entry = document.cookie
    .split(';')
    .map((item) => item.trim())
    .find((item) => item.startsWith(`${REFRESH_COOKIE}=`));
  if (!entry) return null;
  const username = decodeURIComponent(entry.slice(REFRESH_COOKIE.length + 1));
  return MOCK_USERS.find((user) => user.username === username) ?? null;
}

/** 后端鉴权：前端两闸只解决"看不见"，接口必须自己校验权限（安全边界在后端） */
function requirePerm(user: MockUser, perm: string): HttpResponse<BaseResult<null>> | null {
  if (!user.perms.includes(perm)) return HttpResponse.json(fail<null>(403, '没有权限执行该操作'));
  return null;
}

export const handlers = [
  http.post(`${API_BASE}${ENDPOINTS.auth.login}`, async ({ request }) => {
    await delay(120);
    const body = (await request.json()) as { username?: string; password?: string };
    const user = MOCK_USERS.find((item) => item.username === body.username && item.password === body.password);
    // 业务错误用 code 400（不是 401）：401 在请求层意味着"令牌过期，去续期"，不是"密码错"
    if (!user) return HttpResponse.json(fail(400, '账号或密码错误'));
    setRefreshCookie(user.username);
    return HttpResponse.json(ok({ accessToken: tokenFor(user) }));
  }),

  http.post(`${API_BASE}${ENDPOINTS.auth.refresh}`, async () => {
    await delay(80);
    // 刷新页面后内存态会丢：凭 Cookie 查回用户，模拟后端用 HttpOnly refreshToken 续期
    const cookieUser = readRefreshCookie();
    if (!cookieUser) return HttpResponse.json(fail(401, '登录已过期'));
    return HttpResponse.json(ok({ accessToken: tokenFor(cookieUser) }));
  }),

  http.post(`${API_BASE}${ENDPOINTS.auth.logout}`, async () => {
    await delay(60);
    setRefreshCookie(null);
    return HttpResponse.json(ok(null));
  }),

  http.get(`${API_BASE}${ENDPOINTS.auth.me}`, async ({ request }) => {
    await delay(80);
    const user = readAuthUser(request);
    // HTTP 401：请求层据此走"单飞续期 → 重放"，不是直接登出
    if (!user) return httpError(401, '登录已过期');
    return HttpResponse.json(ok({ id: user.id, name: user.name, username: user.username, roles: user.roles, perms: user.perms }));
  }),

  http.get(`${API_BASE}${ENDPOINTS.demos.list}`, async ({ request }) => {
    await delay(160);
    const user = readAuthUser(request);
    if (!user) return httpError(401, '登录已过期');
    const blocked = requirePerm(user, PERMS.exampleRead);
    if (blocked) return blocked;

    const url = new URL(request.url);
    const rawPage = Number(url.searchParams.get('page') ?? '1');
    const rawSize = Number(url.searchParams.get('size') ?? '20');
    const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
    // size 上限 100：与后端契约一致，防止前端一次拉全量
    const size = Number.isFinite(rawSize) && rawSize >= 1 ? Math.min(Math.floor(rawSize), MAX_PAGE_SIZE) : 20;
    const keyword = (url.searchParams.get('keyword') ?? '').trim();
    const status = (url.searchParams.get('status') ?? '') as DemoStatus | '';

    const filtered = DEMO_ROWS.filter((row) => {
      const keywordMatched = keyword ? row.name.includes(keyword) : true;
      const statusMatched = status ? row.status === status : true;
      return keywordMatched && statusMatched;
    });
    const start = (page - 1) * size;
    const result: PageResult<DemoRow> = {
      records: filtered.slice(start, start + size),
      total: filtered.length,
      page,
      size,
    };
    return HttpResponse.json(ok(result));
  }),

  http.post(`${API_BASE}${ENDPOINTS.demos.create}`, async ({ request }) => {
    await delay(200);
    const user = readAuthUser(request);
    if (!user) return httpError(401, '登录已过期');
    const blocked = requirePerm(user, PERMS.exampleCreate);
    if (blocked) return blocked;

    const body = (await request.json()) as { name?: string; amount?: string; status?: DemoStatus; description?: string };
    const name = (body.name ?? '').trim();
    if (!name) return HttpResponse.json(fail(400, '名称不能为空'));
    if (!/^\d+(\.\d{1,2})?$/.test(body.amount ?? '')) return HttpResponse.json(fail(400, '金额格式不正确'));

    const row: DemoRow = {
      id: `demo-${Date.now()}`,
      name,
      amount: body.amount ?? '0.00',
      status: body.status ?? 'enabled',
      createdAt: formatDateTime(new Date()),
    };
    DEMO_ROWS.unshift(row);
    return HttpResponse.json(ok(row));
  }),

  http.delete(`${API_BASE}/demos/:id`, async ({ params, request }) => {
    await delay(150);
    const user = readAuthUser(request);
    if (!user) return httpError(401, '登录已过期');
    const blocked = requirePerm(user, PERMS.exampleDelete);
    if (blocked) return blocked;

    const id = String(params.id ?? '');
    const index = DEMO_ROWS.findIndex((row) => row.id === id);
    if (index < 0) return HttpResponse.json(fail(404, '数据不存在或已被删除'));
    DEMO_ROWS.splice(index, 1);
    return HttpResponse.json(ok(null));
  }),
];
