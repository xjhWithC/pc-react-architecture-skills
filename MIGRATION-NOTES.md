# 与 Vue3 版（pc_skills v1.6.6）的差异说明

> 供评审用。不是"翻译"，而是**按 React 的渲染模型重建**。
> 状态说明：**保留**（规则原样成立）/ **改写**（意图保留，做法换成 React 的）/ **废弃**（React 里不存在或反向）/ **新增**（Vue 版没有、React 必须有）。

## 一、总纲层面

| Vue 版规则 | 状态 | React 版做法 | 为什么 |
|---|---|---|---|
| 六层架构与依赖方向 | **保留** | 同一张图，层名不变 | 分层与框架无关 |
| 三条铁律 | **改写** | 第三条（不带病交付）保留；前两条换成"状态先归类""一次只做一层" | Vue 靠响应式自动追踪，React 要人声明依赖 |
| 技术栈基线 | **改写** | Vue3→React18、Pinia→Zustand+Query、Element Plus→AntD5、vue-router→react-router | — |
| 20 条硬规则 | **改写 11 条** | 新增：服务端数据只走 Query、deps 穷尽、异步可取消、Context 不放高频值 | Vue 有响应式与 `onUnmounted`，这些坑不存在 |
| 门禁 8 条 | **保留** | 判据换成 `pnpm` 命令 | — |

## 二、逐条对照（关键差异）

| # | Vue 版 | React 版 | 状态 |
|---|---|---|---|
| 1 | `<KeepAlive include>` 缓存页面 | **废弃**。React 无 keep-alive，改"数据缓存 + 路由 lazy"，多标签必须设 LRU 上限 | 废弃 |
| 2 | `defineOptions({name})` 与路由名一致 | **废弃**（无 keep-alive include 机制）；改为标签标题取 `handle.title` | 废弃 |
| 3 | `reactive` 解构丢响应性 | **改写** 为"不可变更新"，坑变成"直接 mutate 不刷新" | 改写 |
| 4 | `route.query.x` 是 `string\|string[]\|null` | **保留**（`useSearchParams` 同样返回 `string\|null`，要归一） | 保留 |
| 5 | Element Plus 暗色挂 `html.dark` | **反向**：AntD 5 用 `theme.darkAlgorithm`，不是类名 | 改写（易错点） |
| 6 | `v-permission` 指令 | **改写** 为 `<Can perm>` 组件 + 动态路由 | 改写 |
| 7 | 动态路由 `router.addRoute` | **改写** 为"按权限过滤路由表后 `createBrowserRouter`" | 改写 |
| 8 | `useTable` composable | **改写** 为 `useTableQuery`（包 TanStack Query）+ `useQuerySync`（URL） | 改写 |
| 9 | axios 拦截器 401 单飞 | **保留** | 保留 |
| 10 | `nextTick` 后取 DOM | **改写** 为 `useEffect` + `ref`，或 `flushSync`（慎用） | 改写 |
| 11 | `watch(obj, fn)` 浅层/深层 | **改写** 为 `useEffect` 依赖数组；深比较需自己实现 | 改写 |
| 12 | `provide/inject` | **保留** 为 Context，但补"value 不许每次新建" | 改写 |
| 13 | `scoped` 样式隔离 | **改写** 为 CSS Modules / AntD cssinjs | 改写 |
| 14 | Vue Devtools 时间旅行（Pinia） | **降级**：Zustand 调试能力弱，复杂状态要靠日志 | 新增说明 |
| 15 | — | **新增**：StrictMode 双跑副作用 | 新增 |
| 16 | — | **新增**：`useMemo/useCallback` 的"何时是负担" | 新增 |
| 17 | — | **新增**：服务端状态与全局状态的边界（Query vs Zustand） | 新增 |
| 18 | — | **新增**：`rowKey`/`queryKey` 两类 key 的纪律 | 新增 |
| 19 | — | **新增**：Suspense + ErrorBoundary 必须成对 | 新增 |
| 20 | — | **新增**：多标签内存上限与 BroadcastChannel 登出同步 | 新增 |

## 三、边界（明确不做）

| 项 | 说明 |
|---|---|
| 移动端 | 不做。断点只到 1024px，更窄显示"请使用桌面端" |
| 桌面客户端 / 小程序 | 不做 |
| SSR / SSG | 后台不做；公开门户若需要另开分册 |
| 微前端 | 不做（理由见 `references/architecture.md` §6） |
| 自研组件库 | 不做（用 AntD + 适配层） |

## 四、评审建议关注点

1. **§〇 的"根本差别"表**是否认同 —— 这张表决定了后面所有规则的走向；
2. **多标签方案三选一**（数据缓存 / 激活库 / 单页 Tab）是否选对；
3. **20 条硬规则里"改写"的 11 条**是否有遗漏或过度；
4. **44 个坑**里有没有你踩过但这里没写的 —— 补进来比什么都值钱；
5. **决策卡 5（loader vs Query）** 是否与你们团队习惯冲突。
