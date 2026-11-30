/** 示例域模型：字段逐个对齐后端契约（列表行 XxxRow / 表单 XxxForm 分开命名） */

export type DemoStatus = 'enabled' | 'disabled';

/** 筛选用的状态：'' 表示全部（URL 里空字符串会被清掉） */
export type DemoStatusFilter = '' | DemoStatus;

export type DemoRow = {
  id: string;
  name: string;
  /** 金额一律字符串（后端契约，避免 JS 浮点；展示用 shared/utils/money.ts） */
  amount: string;
  status: DemoStatus;
  /** yyyy-MM-dd HH:mm:ss（后端契约） */
  createdAt: string;
};

export type DemoListParams = {
  page: number;
  size: number;
  keyword: string;
  status: DemoStatusFilter;
};

export type DemoCreateForm = {
  name: string;
  /** 金额字符串，最多两位小数 */
  amount: string;
  status: DemoStatus;
  description?: string;
};

export const DEMO_STATUS_OPTIONS: ReadonlyArray<{ value: DemoStatus; label: string }> = [
  { value: 'enabled', label: '启用' },
  { value: 'disabled', label: '停用' },
];

export function demoStatusLabel(status: DemoStatus): string {
  return DEMO_STATUS_OPTIONS.find((option) => option.value === status)?.label ?? status;
}
