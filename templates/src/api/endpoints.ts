/**
 * 端点收敛：所有接口 URL 只在这里出现（页面/域 api 里出现字符串 URL 即架构违规）。
 * 后端拼写错误也照抄 —— "修正"它等于对不上。
 * baseURL 由 VITE_API_BASE_URL 提供（默认 /api/v1）。
 */
export const ENDPOINTS = {
  auth: {
    login: '/auth/login',
    logout: '/auth/logout',
    refresh: '/auth/refresh',
    me: '/auth/me',
  },
  demos: {
    list: '/demos',
    create: '/demos',
    remove: (id: string) => `/demos/${id}`,
  },
} as const;
