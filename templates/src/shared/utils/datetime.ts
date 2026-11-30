/**
 * 时间工具（基础层，纯函数）。
 * 契约：后端时间一律 yyyy-MM-dd HH:mm:ss 字符串；不带时区后缀时按 Asia/Shanghai 解释。
 * 禁止把 Date 直接渲染到页面上（会随浏览器时区/语言漂移）。
 */
import dayjs from 'dayjs';
import 'dayjs/locale/zh-cn';

dayjs.locale('zh-cn');

/** 契约格式：与后端一致，不要改 */
export const CONTRACT_DATETIME_FORMAT = 'YYYY-MM-DD HH:mm:ss';
export const DATE_FORMAT = 'YYYY-MM-DD';
export const MINUTE_FORMAT = 'YYYY-MM-DD HH:mm';

export type DateInput = string | number | Date | null | undefined;

/** 解析契约时间串；空值/非法值返回 null（页面用 '--' 占位） */
export function parseDateTime(value: DateInput): dayjs.Dayjs | null {
  if (value === null || value === undefined || value === '') return null;
  const parsed = dayjs(value);
  return parsed.isValid() ? parsed : null;
}

/** 默认按契约格式输出；非法值返回 '--' */
export function formatDateTime(value: DateInput, format = CONTRACT_DATETIME_FORMAT, placeholder = '--'): string {
  const parsed = parseDateTime(value);
  return parsed ? parsed.format(format) : placeholder;
}

/** 后端要求的时间串（表单提交时用） */
export function toContractDateTime(value: DateInput): string {
  return formatDateTime(value, CONTRACT_DATETIME_FORMAT, '');
}

/** 列表页常见的"多久以前"，用于日志/操作时间列（缺省也返回 '--'） */
export function fromNow(value: DateInput, placeholder = '--'): string {
  const parsed = parseDateTime(value);
  if (!parsed) return placeholder;
  const diffMinutes = dayjs().diff(parsed, 'minute');
  if (diffMinutes < 1) return '刚刚';
  if (diffMinutes < 60) return `${diffMinutes} 分钟前`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} 小时前`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays} 天前`;
  return parsed.format(DATE_FORMAT);
}
