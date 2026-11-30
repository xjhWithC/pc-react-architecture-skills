import { describe, expect, it } from 'vitest';

import { formatCurrency, formatMoney, parseMoney, roundMoney } from '@/shared/utils/money';

describe('money 格式化与解析（基础层纯函数，必须可测）', () => {
  it('空值统一占位，不显示空白（空白会让用户以为漏加载）', () => {
    expect(formatMoney(null)).toBe('--');
    expect(formatMoney(undefined)).toBe('--');
    expect(formatMoney('')).toBe('--');
    expect(formatCurrency(null)).toBe('--');
  });

  it('非法值不抛异常，走占位', () => {
    expect(formatMoney('abc')).toBe('--');
    expect(formatMoney(Number.NaN)).toBe('--');
    expect(formatMoney(Number.POSITIVE_INFINITY)).toBe('--');
  });

  it('千分位 + 固定两位小数', () => {
    expect(formatMoney(0)).toBe('0.00');
    expect(formatMoney('1234567.8')).toBe('1,234,567.80');
    expect(formatMoney(1999)).toBe('1,999.00');
  });

  it('币种符号只在合法值前出现', () => {
    expect(formatCurrency('1999.5')).toBe('¥1,999.50');
    expect(formatCurrency('1999.5', '$')).toBe('$1,999.50');
    expect(formatCurrency(null)).toBe('--');
  });

  it('parseMoney 去掉币种与千分位（表单回填用）', () => {
    expect(parseMoney('¥1,234.50')).toBe(1234.5);
    expect(parseMoney(' 88 ')).toBe(88);
    expect(parseMoney('abc')).toBeNull();
    expect(parseMoney(null)).toBeNull();
  });

  it('roundMoney 精确到分，避免展示浮点尾巴', () => {
    expect(roundMoney('1.006')).toBe(1.01);
    expect(roundMoney(2.344)).toBe(2.34);
    expect(roundMoney('abc')).toBeNull();
  });
});
