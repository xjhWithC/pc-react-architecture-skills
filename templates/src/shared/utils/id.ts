/**
 * ID 工具（基础层，纯函数）。
 * 用于前端临时行 key / 表单幂等键；业务主键一律由后端下发，前端不生成业务 id。
 */

/** 生成带前缀的短 id（优先用原生 crypto.randomUUID，降级给可复现的伪随机） */
export function createId(prefix = 'id'): string {
  const globalCrypto = typeof globalThis.crypto !== 'undefined' ? globalThis.crypto : undefined;
  if (globalCrypto && typeof globalCrypto.randomUUID === 'function') {
    return `${prefix}-${globalCrypto.randomUUID()}`;
  }
  const random = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${random}`;
}

/** 幂等键：一次提交生成一次，重试时复用（防止双击产生两条数据） */
export function createIdempotencyKey(scope = 'submit'): string {
  return createId(`${scope}-${Date.now().toString(36)}`);
}

/** 把后端可能返回的 number 主键归一成 string（表格 rowKey 统一用 string） */
export function toRowKey(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  return String(value);
}
