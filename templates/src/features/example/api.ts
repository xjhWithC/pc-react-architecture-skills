import { ENDPOINTS } from '@/api/endpoints';
import { request } from '@/api/http';
import type { PageResult } from '@/api/types';

import type { DemoCreateForm, DemoListParams, DemoRow } from './types';

/** 示例域接口（能力层）：URL 只来自 endpoints.ts；signal 必须透传（取消是真的） */

export function fetchDemoList(params: DemoListParams, signal: AbortSignal): Promise<PageResult<DemoRow>> {
  return request<PageResult<DemoRow>>({
    url: ENDPOINTS.demos.list,
    method: 'GET',
    params: {
      page: params.page,
      size: params.size,
      keyword: params.keyword,
      status: params.status,
    },
    signal,
  });
}

export function createDemo(payload: DemoCreateForm): Promise<DemoRow> {
  return request<DemoRow>({ url: ENDPOINTS.demos.create, method: 'POST', data: payload });
}

export function deleteDemo(id: string): Promise<null> {
  return request<null>({ url: ENDPOINTS.demos.remove(id), method: 'DELETE' });
}
