# 状态与数据（归类 / 请求层 / 缓存 / 竞态）

> React 中后台 80% 的重渲染与数据不一致，根因都是"状态放错了地方"。
> 本分册先给归类表，再给落地写法。

## 目录

- 1. 状态四分类（先归类再动手）
- 2. TanStack Query 配置基线
- 3. Query Key 规范
- 4. 请求层与错误模型
- 5. 401 单飞续期
- 6. 竞态与取消
- 7. URL 同步
- 8. 乐观更新与失效策略
- 9. 常见错误对照表

---

## 1. 状态四分类

| 类别 | 例子 | 放哪 | 判据 |
|---|---|---|---|
| **服务端状态** | 列表数据、详情、字典、用户信息 | TanStack Query | 有"源头"，会过期，需要重取 |
| **URL 状态** | 分页、筛选、排序、tab、搜索词 | `useSearchParams` | 刷新应保留 / 应可分享 |
| **全局 UI 状态** | 主题、密度、侧栏折叠、多标签 | Zustand（persist） | 跨页面且低频变化 |
| **局部 UI 状态** | 弹窗开关、表单值、hover | `useState` / `useReducer` | 只有当前组件关心 |

**归错类的三个典型症状**：

| 症状 | 实际根因 |
|---|---|
| 刷新页面筛选没了 | URL 状态被塞进了 `useState` |
| 两个地方数据不一致 | 服务端状态被复制进了 Zustand |
| 打开一个弹窗整页重渲染 | 局部状态被提升到了页面顶层 |

**一条铁律**：**同一份数据只允许有一个"真相源"**。需要派生就 `useMemo` 算，不要复制。

---

## 2. TanStack Query 配置基线

```tsx
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,          // 30s 内认为新鲜，切页面不重取
      gcTime: 5 * 60_000,         // 5 分钟后回收
      retry: (count, err) => {
        if (isAuthError(err) || isBizError(err)) return false;  // 401/业务错不重试
        return count < 2;
      },
      refetchOnWindowFocus: false, // 中后台默认关（避免填表时被刷掉）
      refetchOnReconnect: true,
    },
    mutations: { retry: 0 },
  },
});
```

| 配置 | 取值 | 为什么 |
|---|---|---|
| `staleTime` | 列表 30s / 字典 10min / 详情 60s | 太短=每次切页都请求；太长=看到旧数据 |
| `retry` | 业务错不重试，网络错 2 次 | 业务错重试只会放大错误 |
| `placeholderData` | **只在列表 hook 里**设 `keepPreviousData` | 翻页时保持旧数据，避免表格闪空。**绝不能进全局 `defaultOptions`**：它的语义是"同一个 observer 换 key 时继续展示上一个 key 的 data"，详情/编辑页从 `/policy/1` 切到 `/policy/2` 时会渲染 1 号记录且 `isPending` 为 false，用户会对着 A 的数据点保存/删除 |
| `refetchOnWindowFocus` | `false` | 中后台表单多，焦点回来重取会打断填写 |

---

## 3. Query Key 规范

```ts
// features/policy/hooks.ts
export const policyKeys = {
  all: ['policy'] as const,
  list: (params: PolicyListParams) => [...policyKeys.all, 'list', params] as const,
  detail: (id: string) => [...policyKeys.all, 'detail', id] as const,
};

export function usePolicyList(params: PolicyListParams) {
  return useQuery({
    queryKey: policyKeys.list(params),
    queryFn: ({ signal }) => fetchPolicyList(params, signal),
  });
}
```

**三条规则**：
1. key 必须**包含全部入参**（漏一个参数 = 切筛选不重取，最常见的 bug）；
2. key 用数组层级，`['policy','list',params]` 便于按前缀失效（`invalidateQueries({queryKey:['policy']})`）；
3. key 不许写成字符串拼接（`'policy-' + id`），层级丢失后无法批量失效。

---

## 4. 请求层与错误模型

```ts
// api/http.ts
export class AppError extends Error {
  constructor(
    public code: number,
    message: string,
    public traceId?: string,
    public raw?: unknown,
  ) { super(message); }

  /** 给用户看的文案，唯一的"人话"出口 */
  get friendly(): string {
    if (this.code === 401) return '登录已过期，请重新登录';
    if (this.code === 403) return '没有权限执行该操作';
    if (this.code === 429) return '操作太频繁，请稍后再试';
    if (this.code >= 500) return '服务开小差了，请稍后重试';
    return this.message || '请求失败';
  }
}
```

拦截器职责（只做这四件事，别更多）：

| 职责 | 做法 |
|---|---|
| 注入令牌 | 从 `sessionStore` 内存取，**不从 localStorage 读** |
| 统一解包 | `code === 200` 返回 `data`，否则抛 `AppError` |
| 401 处理 | 走单飞刷新（见 §5）；刷新失败才跳登录 |
| 错误归一 | 网络错误/超时/HTTP 错都转成 `AppError`，页面只认 `AppError` |

**禁止**：在拦截器里弹 `message.error`。弹提示是页面的决定（有些错误要内联展示，有些要静默）。

---

## 5. 401 单飞续期

并发 3 个请求同时 401，只能发 1 次 `/refresh`，其余请求等这次结果。

```ts
let refreshing: Promise<string> | null = null;

async function refreshToken(): Promise<string> {
  if (!refreshing) {
    refreshing = rawPost('/api/auth/refresh')
      .then((r) => r.accessToken)
      .finally(() => { refreshing = null; });
  }
  return refreshing;
}

// 响应拦截器
if (res.status === 200 && res.data.code === 401 && !config.__retried) {
  const token = await refreshToken();       // 并发请求共享同一个 Promise
  config.__retried = true;                  // 标记，防死循环
  config.headers.Authorization = `Bearer ${token}`;
  return http(config);
}
```

**判据**（必须自测）：登录后手动把 accessToken 改坏，同时触发 3 个接口 → 网络面板只出现 1 次 `/refresh`。

**死循环防护**：`__retried` 标记 + 刷新接口本身 401 时直接登出，绝不重试。

---

## 6. 竞态与取消

| 场景 | 正确做法 | 错误做法 |
|---|---|---|
| 连续改筛选 | TanStack Query 按 key 区分，旧结果自动丢弃 | 手写 `useState` + 后到的覆盖先到的 |
| 搜索输入 | `useDebouncedValue` 300ms | 每键一次请求 |
| 组件卸载后请求返回 | `queryFn` 用 `signal` 传入 axios，卸载即 abort | `setState` on unmounted（React 18 不报错但会更新已卸载树） |
| 手动请求 | `AbortController` + effect cleanup | 什么都不做 |

```ts
// queryFn 拿到 signal 后必须传给 axios，否则取消是假的
queryFn: ({ signal }) => axios.get('/api/x', { signal })
```

---

## 7. URL 同步

```ts
// shared/hooks/useQuerySync.ts
export function useQuerySync<T extends Record<string, string | number>>(defaults: T) {
  const [sp, setSp] = useSearchParams();
  const value = useMemo(() => {
    const out: any = { ...defaults };
    for (const k of Object.keys(defaults)) {
      const raw = sp.get(k);
      if (raw !== null) out[k] = typeof defaults[k] === 'number' ? Number(raw) : raw;
    }
    return out as T;
  }, [sp, defaults]);

  const setValue = useCallback((next: Partial<T>) => {
    const merged = { ...value, ...next };
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(merged)) {
      if (v !== '' && v !== null && v !== undefined) params.set(k, String(v));
    }
    setSp(params, { replace: true });   // 筛选变化用 replace，不污染历史
  }, [value, setSp]);

  return [value, setValue] as const;
}
```

**注意**：`replace: true` 用于筛选（避免历史记录爆炸）；分页跳转用 `push`（用户要能"后退"）。

---

## 8. 乐观更新与失效策略

| 场景 | 策略 |
|---|---|
| 开关类（启停、置顶） | 乐观更新 + 失败回滚 |
| 新增/编辑 | 不乐观，成功后 `invalidateQueries` |
| 删除 | 乐观移除 + 失败回滚，或成功后失效（二选一，别混用） |
| 批量操作 | 成功后失效整个列表前缀 |

```ts
const toggle = useMutation({
  mutationFn: (v: { id: string; enabled: boolean }) => api.toggle(v),
  onMutate: async (v) => {
    await queryClient.cancelQueries({ queryKey: policyKeys.detail(v.id) });
    const prev = queryClient.getQueryData(policyKeys.detail(v.id));
    queryClient.setQueryData(policyKeys.detail(v.id), (old: any) => ({ ...old, enabled: v.enabled }));
    return { prev };
  },
  onError: (_e, v, ctx) => queryClient.setQueryData(policyKeys.detail(v.id), ctx?.prev),
  onSettled: (_r, _e, v) => queryClient.invalidateQueries({ queryKey: policyKeys.detail(v.id) }),
});
```

---

## 9. 常见错误对照表

| 现象 | 根因 | 改法 |
|---|---|---|
| 切页面数据重新加载、闪一下 | `staleTime` 默认 0 | 调 `staleTime` 或 `placeholderData` |
| 改了筛选列表不刷新 | queryKey 漏参数 | key 包含全部入参 |
| 提交成功后列表还是旧的 | 只 `setState` 没失效缓存 | `invalidateQueries` |
| 连续搜索，结果显示的是早先的关键词 | 手写请求无取消 | 交给 TanStack Query / AbortController |
| 弹窗一开整页卡 | 全局 store 高频更新 | 拆 selector / 局部状态 |
| 表单填一半被刷掉 | `refetchOnWindowFocus: true` | 关掉，或在表单页显式禁用 |
