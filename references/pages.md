# 页面解剖（列表 / 表单 / 详情 / 看板）

> 四类页面覆盖 90% 的中后台需求。**先把壳定下来，再填业务。**

## 目录

- 1. 页面壳：PageContainer
- 2. 列表页
- 3. 表单页
- 4. 详情页
- 5. 看板页
- 6. 四态
- 7. 多标签与缓存（React 没有 keep-alive）

---

## 1. 页面壳：PageContainer

所有页面共用同一个壳，壳负责间距、标题、面包屑、操作区，页面只填内容。

```tsx
// shared/components/PageContainer.tsx
type Props = {
  title: string;
  subTitle?: string;
  extra?: React.ReactNode;       // 右上角操作
  tabs?: { key: string; label: string }[];
  activeTab?: string;
  onTabChange?: (key: string) => void;
  children: React.ReactNode;
};
```

**硬约束**：
- 页面**不自己写** `padding` / `margin-top` —— 壳负责，否则每个页面间距都不一样；
- 标题必须来自路由 `handle.title` 或 props，**不许写死在组件里**（多标签要用它）；
- `extra` 里的按钮顺序：主操作在最右，危险操作离开主操作。

---

## 2. 列表页

**文件构成**：`XxxListPage.tsx` + `api.ts` + `types.ts` + `hooks.ts`

### 必备要素（缺一即不合格）

| 要素 | 要求 | 判据 |
|---|---|---|
| 筛选 | 全部进 URL（`useQuerySync`） | 刷新后条件不丢；复制链接给别人打开一致 |
| 分页 | 页码/页大小进 URL；筛选变化重置到第 1 页 | 改筛选后仍停在第 3 页 = bug |
| 四态 | 载入 / 空 / 错误 / 正常 | 断网能看到错误态，不是白屏 |
| 列配置 | 关键列固定、超宽横向滚动、列宽不抖 | 数据加载前后表格不跳 |
| 行操作 | 按权限渲染；危险操作二次确认 | 无权限用户看不到删除按钮 |
| 批量操作 | 有选中态与"已选 N 项" | 翻页后选中态策略明确（保留 or 清空，二选一写死） |
| 刷新 | 变更后 `invalidateQueries` | 操作成功后列表自动更新，不靠手动 F5 |

### 反例清单（每条都是真实线上问题）

1. **筛选不进 URL** → 用户点进详情再返回，筛选全丢，一天骂三次。
2. **四态共用一段文案** → "暂无数据"和"加载失败"长得一样，用户以为系统坏了。
3. **分页不重置** → 从第 5 页筛出 2 条，页面空白，被当成 bug 报上来。
4. **`rowKey` 用 index** → 删除第二行，第三行的输入框内容留在原地。
5. **行操作按钮不做权限** → 后端 403，前端弹"系统错误"，用户以为坏了。
6. **表格 `scroll.x` 没设** → 列多时挤压换行，行高参差。

### 代码骨架

```tsx
export default function PolicyListPage() {
  const [params, setParams] = useQuerySync({ page: 1, size: 20, keyword: '', status: '' });
  const { data, isPending, isError, refetch } = usePolicyList(params);
  const del = useDeletePolicy();

  return (
    <PageContainer title="政策列表" extra={<Can perm="policy:create"><Button type="primary">新建</Button></Can>}>
      <FilterBar value={params} onChange={(next) => setParams({ ...next, page: 1 })} />
      {isError ? <ErrorState onRetry={refetch} />
        : (
          <Table
            rowKey="id"
            loading={isPending}
            dataSource={data?.records ?? []}
            columns={columns}
            locale={{ emptyText: <EmptyState title="暂无政策" /> }}
            pagination={{
              current: params.page, pageSize: params.size, total: data?.total,
              onChange: (page, size) => setParams({ ...params, page, size }),
              showSizeChanger: true,
            }}
            scroll={{ x: 1200 }}
          />
        )}
    </PageContainer>
  );
}
```

---

## 3. 表单页

**文件构成**：`XxxFormPage.tsx`（新建与编辑同一个组件，用 `id` 有无区分模式）

### 必备要素

| 要素 | 要求 |
|---|---|
| 校验时机 | 失焦校验 + 提交全量校验；不要"输入一个字就红" |
| 首个错误 | 提交失败后滚动并聚焦到第一个错误字段 |
| 离开确认 | 有改动时拦截路由跳转 + 关闭标签 + 浏览器刷新（`beforeunload`） |
| 提交幂等 | 按钮 `loading` + 请求层去重，双击只发一次 |
| 提交成功 | `invalidateQueries` + 提示 + 返回列表（保留来源筛选） |
| 失败还原 | 失败后表单值不丢，只展示错误 |
| 级联 | 父字段变化时清空子字段，且清空要显式（不许"看起来还在"） |

**校验三问**（写校验前先答）：
1. 这条规则前端能单独判定吗？（能 → 前端校验；不能 → 只做格式校验，语义交给后端）
2. 后端会不会也校验？（会 → 前端文案必须与后端一致，否则用户看到两套说法）
3. 失败后用户要改哪个字段？（答不出 → 错误提示没写清）

### 反例

- **取消后脏数据还在**：点取消没重置表单，再次进入还是旧值。
- **双击重复提交**：只加 `disabled` 不加 `loading`，网络慢时第二次点击已发出。
- **报错字段在屏幕外**：`scrollToField` 没做，用户只看到"提交失败"。
- **校验规则散落**：同一字段在 3 个地方各写一遍正则。

---

## 4. 详情页

| 要素 | 要求 | 反例 |
|---|---|---|
| 只读分组 | 按业务分组（基本信息 / 金额 / 附件 / 日志） | 一个大表单堆 40 个字段 |
| 空值占位 | 统一 `--`，不是空白 | 空字段让用户以为漏加载 |
| 关联区块 | 懒加载（`useQuery` + `enabled`） | 首屏一次拉 6 个关联接口 |
| 返回 | 保留来源（`navigate(-1)` 或带 `from` 参数） | 详情返回后筛选丢失 |
| 操作 | 编辑/删除/导出按权限 | 无权限也点得动 |

**禁止**：直接复用表单页做只读展示（可编辑态与只读态混在一起，迟早出"只读页能改"的事故）。

---

## 5. 看板页

| 要素 | 要求 |
|---|---|
| 时间范围 | 必须显式（默认近 7 天），且进 URL |
| 图表加载 | `React.lazy` + `Suspense`，不许首屏同步引入 ECharts 全量 |
| 空数据 | 图表区显示"该时间段无数据"，不是空白坐标轴 |
| 尺寸变化 | `ResizeObserver` 触发 `chart.resize()`，窗口缩放不重排错位 |
| 导出 | 有导出按钮时，导出的是**当前筛选**的数据 |

---

## 6. 四态（统一定义，不许各写各的）

| 态 | 触发 | 组件 | 文案要求 |
|---|---|---|---|
| Loading | 首次加载 / 切换筛选 | `<Skeleton/>` 或表格自带 loading | 不要转圈占满屏 |
| Empty | 请求成功但 0 条 | `<EmptyState/>` | 说明"为什么空"+"能做什么" |
| Error | 请求失败 | `<ErrorState onRetry/>` | 展示可读原因 + 重试按钮 |
| Success | 有数据 | 正常渲染 | — |

**判据**：任取一个列表页，评审时能当场把四种态都点出来。点不出来 = 没做。

---

## 7. 多标签与缓存（React 特有的坑）

Vue 的 `<KeepAlive>` 在 React 里**没有等价物**。三条可选路线，选一条写进 ADR：

| 方案 | 做法 | 代价 | 适用 |
|---|---|---|---|
| **A. 数据缓存（推荐）** | 不缓存组件，靠 TanStack Query 的 `staleTime` 让切回时不重新请求 | 组件内局部状态（滚动位置、未提交表单）会丢 | 绝大多数列表/详情 |
| B. 激活库 | `react-activation` / `keepalive-for-react` | 多一个依赖；被缓存组件仍持有副作用，容易泄漏 | 有复杂未保存表单的工作台 |
| C. 单页内 Tab | 不切路由，用 `Tabs` 承载多个面板 | 深链不可用；刷新回到第一个 tab | 强关联的多视图对比 |

**无论选哪个，都必须有上限**：最多缓存 10 个标签，超出按 LRU 关闭最久未用的；
没有上限的多标签 = 内存单调增长，开一天浏览器就卡死。

**标签栏与路由的映射**：标签 key = **`location.pathname`**，一个路由一个标签；
标题取路由 `handle.title`，图标取 `handle.icon`。

> **key 为什么不含 search**：筛选变化按 §7 用 `replace`（为了不污染历史），
> 如果 key 含 search，`replace` 一改 search 就变成一个新标签 —— 等于把"不污染历史"抵消掉，
> 而且 10 条上限一到就把用户正在用的标签挤掉。翻页 `push` 同理会制造标签。
> 正确做法：**每个标签记住自己最后的 `search`**，切回标签时用它还原筛选。
> 这样"筛选进 URL / 用 replace"与"标签只按路由"两套规则才不打架。
