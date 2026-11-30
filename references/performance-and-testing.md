# 性能预算与测试三层

## 目录

- 1. 性能预算（写死在 CI 里）
- 2. 首屏关键路径
- 3. 拆包策略
- 4. 渲染治理（React 特有）
- 5. 大表格与长列表
- 6. 测试三层分工
- 7. E2E 的视口与选择器纪律
- 8. 视觉基线

---

## 1. 性能预算

| 指标 | 预算 | 测量点 | 超了怎么办 |
|---|---|---|---|
| 首屏 JS（gzip） | ≤ 250 KB | `rollup-plugin-visualizer` | 拆路由 / 换轻量依赖 |
| 首屏 LCP | ≤ 2.0s（内网） | Playwright + PerformanceObserver | 查关键路径上的同步请求 |
| 路由切换 | ≤ 300ms 出可交互 | 手动 + RUM | 查 lazy 与数据预取 |
| 表格 1000 行首屏 | ≤ 1.5s | 压测页 | 虚拟滚动 / 服务端分页 |
| 输入到响应 | ≤ 100ms | React DevTools Profiler | 查受控组件与重渲染 |
| 内存（开 10 个标签） | 不单调增长 | DevTools Memory 快照 | 查未清理的订阅/定时器 |

**纪律**：预算写进 `scripts/check-size.mjs` 并在 CI 卡阈值；口头约定等于没有。

---

## 2. 首屏关键路径

```
index.html → main.tsx → AppShell → 登录态 bootstrap → 当前路由 chunk → 首屏数据
```

**允许放在首屏**：React、react-router、AntD 基础组件、主题、请求层。
**不允许放在首屏**：ECharts 全量、富文本编辑器、Excel 导出库、大图标集、非首屏业务页面。

```tsx
// 路由级 lazy（必须配 Suspense + ErrorBoundary）
const PolicyList = lazy(() => import('@/features/policy/pages/PolicyListPage'));
```

**AntD 按需**：Vite 下 `import { Button } from 'antd'` 已经是 ESM 按需；
如果你用了 `babel-plugin-import`，那是 webpack 时代的产物，Vite 下要移除。

---

## 3. 拆包策略

| 包 | 策略 |
|---|---|
| 业务页面 | 路由级 `lazy`，一个页面一个 chunk |
| 低频重依赖（导出/图表/编辑器） | 事件触发时 `await import()` |
| 第三方大库 | `manualChunks` 单独分组（利于长期缓存） |
| 公共组件 | 不单独拆（会被打进多个 chunk，反而变大） |

```ts
build: {
  target: 'chrome100',
  rollupOptions: {
    output: {
      manualChunks: {
        react: ['react', 'react-dom', 'react-router-dom'],
        antd: ['antd', '@ant-design/icons'],
        query: ['@tanstack/react-query'],
      },
    },
  },
}
```

> 上面是 **RR6** 的写法。RR7 起 `react-router-dom` 并入 `react-router`：chunk 里改成 `'react-router'`，
> 且 `RouterProvider` 要从 `react-router/dom` 深导入（见 `pitfalls.md §I`）。

**陷阱**：`manualChunks` 把 `antd` 单独分组后，首屏仍要加载它（因为壳用到）——
真正省首屏的是"页面懒加载"，不是"库分组"。库分组省的是**缓存命中率**。

---

## 4. 渲染治理（React 特有）

| 手段 | 何时用 | 何时是负担 |
|---|---|---|
| `React.memo` | 组件 props 稳定、渲染昂贵（表格行、图表） | 组件很轻时，比较成本 > 渲染成本 |
| `useMemo` | 计算量大（>1ms）或引用稳定性影响下游 memo | 依赖每次变化时，等于白算 |
| `useCallback` | 传给 memo 子组件，或作为 effect 依赖 | 普通事件处理函数，加了也是噪音 |
| 状态下沉 | 输入框状态留在输入框组件内 | 提到页面顶层 = 每次输入全页重渲染 |
| 虚拟滚动 | >200 行 / >100 卡片 | 数据量小时增加复杂度 |
| `useDeferredValue` | 搜索过滤大列表 | 数据小时感知不到 |

**判断顺序**：先用 Profiler 找出**哪次渲染慢**，再选手段。禁止"预防性 memo"。

**最常见的三个重渲染源**：
1. Context value 每次渲染新建对象（`value={{a,b}}`）→ 拆 context 或用 selector；
2. 表格 `columns` 每次渲染重新定义 → `useMemo`；
3. 父组件把内联箭头函数传给 memo 子组件 → `useCallback`。

---

## 5. 大表格与长列表

| 数据量 | 方案 |
|---|---|
| ≤ 100 行 | 普通 `Table` + 服务端分页 |
| 100–1000 行 | 服务端分页 + `scroll.y` 固定表头 |
| > 1000 行 | 虚拟滚动（`rc-virtual-list` / TanStack Virtual） |
| 无限加载 | `useInfiniteQuery` + 底部哨兵 |

**纪律**：前端不做全量排序/筛选（数据量不可控），一律走服务端；
只有"当前页内筛选"才在前端做，且必须在 UI 上说明"仅筛选当前页"。

---

## 6. 测试三层分工

| 层 | 工具 | 测什么 | 不测什么 | 覆盖率目标 |
|---|---|---|---|---|
| 单元 | Vitest | 纯函数、hook、工具、错误映射 | 组件样式、路由 | 基础层/能力层 ≥70% |
| 组件 | Vitest + Testing Library + MSW | 一个组件的交互与四态 | 整页跳转 | 关键组件 |
| E2E | Playwright | 登录、列表→表单→保存、权限、深链刷新 | 每个字段的校验细节 | 4 条主链路 |

**为什么不用 E2E 覆盖一切**：E2E 慢且脆，一条用例 10s，100 条就是 15 分钟。
分工原则：**逻辑下沉到单测，交互留给组件测，只把"跨页流程"交给 E2E**。

### 组件测试的写法纪律

```tsx
// 测行为，不测实现
it('筛选后回到第一页', async () => {
  render(<PolicyListPage />, { wrapper });
  await userEvent.selectOptions(screen.getByLabelText('状态'), 'enabled');
  expect(screen.getByRole('spinbutton', { name: '页码' })).toHaveValue(1);
});
```

- 用 `getByRole` / `getByLabelText`，不用 `data-testid`（除非无可用语义）；
- 断言"用户看到什么"，不断言 state 变量；
- MSW 拦截网络，**不 mock 自己的 api 模块**（mock 了等于没测请求层）。

---

## 7. E2E 的视口与选择器纪律

| 项 | 约定 |
|---|---|
| 视口 | 固定 `1440×900`（不测移动端，边界见 MIGRATION-NOTES） |
| 语言 | 固定 `zh-CN`，避免文案断言随语言漂移 |
| 选择器 | 优先 `getByRole`，其次 `getByLabel`，最后才 `data-testid` |
| 登录 | 用 `storageState` 复用登录态，**每条用例不重复登录**（除非测登录本身） |
| 数据 | 用固定测试账号 + 固定种子数据；禁止依赖"线上随便一条数据" |
| 截图 | 只在失败时截图，成功不存（否则仓库爆炸） |

---

## 8. 视觉基线

- 只对**壳与关键页面**做截图比对（登录页、列表页、表单页、详情页），共 4 张；
- 比对阈值：像素差异 ≤ 0.1%（抗锯齿抖动）；
- 字体必须固定：CI 里装同一套中文字体，否则每次都是"假红"；
- 视觉基线更新必须**人工确认**后提交，不许 `--update-snapshots` 一把梭。

---

## 9. 性能排查三板斧

| 症状 | 先看 | 再看 |
|---|---|---|
| 首屏慢 | 构建产物体积表 | Network 里哪个 chunk 大 / 哪个接口慢 |
| 操作卡 | React Profiler：哪次渲染 >16ms | 是不是 Context 或大列表 |
| 内存涨 | Memory 快照对比 | 未解绑的事件、未清理的定时器、未取消的订阅 |
