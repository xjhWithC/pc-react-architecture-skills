/**
 * 示例域的公开出口（跨域复用的唯一合法入口）。
 * 其它 feature 只允许 `import { ... } from '@/features/example'`，不许进内部文件。
 */
export { demoKeys, useCreateDemo, useDeleteDemo, useDemoList } from './hooks';
export type { DemoCreateForm, DemoListParams, DemoRow, DemoStatus, DemoStatusFilter } from './types';
