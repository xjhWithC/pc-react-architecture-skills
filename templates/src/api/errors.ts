/**
 * 错误模型：页面只认 AppError，不认 axios / 网络 / HTTP 错误。
 * 用户能看到的"人话"只在 friendly 一处出口（文案收敛，避免每个页面各拼一套）。
 */
export class AppError extends Error {
  readonly code: number;
  readonly traceId?: string;
  readonly raw?: unknown;

  constructor(code: number, message: string, options?: { traceId?: string; raw?: unknown }) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.traceId = options?.traceId;
    this.raw = options?.raw;
  }

  /** 唯一的人话出口：页面弹提示/渲染错误态都用它，不要自己判断 code 拼文案 */
  get friendly(): string {
    if (this.code === 401) return '登录已过期，请重新登录';
    if (this.code === 403) return '没有权限执行该操作';
    if (this.code === 404) return '资源不存在或已被删除';
    if (this.code === 429) return '操作太频繁，请稍后再试';
    if (this.code >= 500) return '服务开小差了，请稍后重试';
    if (this.code === -2) return '请求已取消';
    if (this.code === -3) return '请求超时，请稍后重试';
    if (this.code === -4) return '网络异常，请检查网络连接';
    return this.message || '请求失败';
  }
}

export function isAuthError(error: unknown): error is AppError {
  return error instanceof AppError && error.code === 401;
}

export function isBizError(error: unknown): error is AppError {
  return error instanceof AppError && error.code > 0 && error.code < 500;
}

/** 把任意 throw 出来的东西归一成 AppError（请求层收口） */
export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  if (error instanceof Error) return new AppError(-1, error.message, { raw: error });
  return new AppError(-1, '未知错误', { raw: error });
}
