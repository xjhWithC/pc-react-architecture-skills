import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { QueryFunction, QueryKey, UseQueryResult } from '@tanstack/react-query';

export type TableQueryOptions<TData> = {
  /** 必须包含全部入参（漏一个参数 = 切筛选不重取，最常见的 bug） */
  queryKey: QueryKey;
  /** queryFn 必须把 signal 传给 axios，否则"取消"是假的 */
  queryFn: QueryFunction<TData>;
  enabled?: boolean;
};

/**
 * 列表取数基线（服务端状态只走 TanStack Query，页面禁止手写 loading/error 三元组）。
 * staleTime / retry / refetchOnWindowFocus 在 App.tsx 的 QueryClient defaultOptions 统一配置；
 * 这里只固定 keepPreviousData：翻页/改筛选时保留上一页数据，表格不闪白。
 */
export function useTableQuery<TData>({ queryKey, queryFn, enabled = true }: TableQueryOptions<TData>): UseQueryResult<TData> {
  return useQuery<TData>({
    queryKey,
    queryFn,
    enabled,
    placeholderData: keepPreviousData,
  });
}
