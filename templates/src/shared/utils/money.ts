/**
 * 金额工具（基础层，纯函数，必测）。
 * 契约：后端金额一律字符串（避免 JS 浮点误差），展示层用这里格式化。
 * 规则：null/undefined/非法值统一显示 '--'（不要空白，空字段会让用户以为漏加载）。
 */

export type MoneyInput = string | number | null | undefined;

const DEFAULT_PLACEHOLDER = '--';

function toFiniteNumber(value: MoneyInput): number | null {
  if (value === null || value === undefined || value === '') return null;
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/** 千分位 + 固定小数位（默认 2 位）；非法值返回 '--' */
export function formatMoney(value: MoneyInput, fractionDigits = 2, placeholder = DEFAULT_PLACEHOLDER): string {
  const parsed = toFiniteNumber(value);
  if (parsed === null) return placeholder;
  return parsed.toLocaleString('zh-CN', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
}

/** 带币种符号（默认 ¥），用于表格列与详情页 */
export function formatCurrency(value: MoneyInput, symbol = '¥', fractionDigits = 2): string {
  const formatted = formatMoney(value, fractionDigits, DEFAULT_PLACEHOLDER);
  return formatted === DEFAULT_PLACEHOLDER ? formatted : `${symbol}${formatted}`;
}

/** 千分位串 → 数字（表单回填用）；非法返回 null */
export function parseMoney(value: MoneyInput): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string') return null;
  const normalized = value.replace(/[¥,\s]/g, '');
  return toFiniteNumber(normalized);
}

/** 精确到分（做展示前的归一；不要用它做后端金额计算） */
export function roundMoney(value: MoneyInput, fractionDigits = 2): number | null {
  const parsed = toFiniteNumber(value);
  if (parsed === null) return null;
  const factor = 10 ** fractionDigits;
  return Math.round(parsed * factor) / factor;
}
