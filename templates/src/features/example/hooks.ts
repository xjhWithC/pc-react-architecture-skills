import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useTableQuery } from '@/shared/hooks/useTableQuery';

import { createDemo, deleteDemo, fetchDemoList } from './api';
import type { DemoCreateForm, DemoListParams } from './types';

/** queryKey：包含全部入参（漏一个 = 切筛选不重取）；数组层级便于按前缀失效 */
export const demoKeys = {
  all: ['demo'] as const,
  list: (params: DemoListParams) => [...demoKeys.all, 'list', params] as const,
};

export function useDemoList(params: DemoListParams) {
  return useTableQuery({
    queryKey: demoKeys.list(params),
    queryFn: ({ signal }) => fetchDemoList(params, signal),
  });
}

export function useCreateDemo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: DemoCreateForm) => createDemo(payload),
    onSuccess: async () => {
      // 变更后失效，不手动刷新列表（否则两处数据不一致）
      await queryClient.invalidateQueries({ queryKey: demoKeys.all });
    },
  });
}

export function useDeleteDemo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteDemo(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: demoKeys.all });
    },
  });
}
