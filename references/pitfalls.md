# 44 个坑（症状 → 根因 → 改法 → 怎么判）

> 每条都按同一结构写：**你能看到的现象**、**为什么会这样**、**怎么修**、**下次怎么在评审里逮到它**。
> 分 8 个根因簇。按"最常踩"排序，不是按严重度。

## A. 渲染与依赖（8）

| # | 症状 | 根因 | 改法 | 怎么判 |
|---|---|---|---|---|
| A1 | 接口被调用两次 | StrictMode 下 effect 跑两遍 | 取数交给 TanStack Query；effect 里只做可清理的订阅 | 网络面板首屏同 URL 出现 2 次 |
| A2 | 切页面后 setState 警告 / 结果覆盖新页面数据 | 异步 effect 没取消 | `AbortController` + cleanup，或用 Query | 快速来回切 3 次，最后一次数据正确 |
| A3 | 改了对象属性界面不刷新 | 直接 mutate state | 不可变更新 `setX({...x, k:v})` | 有 `obj.k = v` 直接赋值 |
| A4 | 输入一个字整页重渲染 | 输入状态提到页面顶层 | 状态下沉到输入组件 | Profiler 里每次按键高亮整页 |
| A5 | `useEffect` 里拿到旧值 | 闭包捕获旧 state | 函数式更新 / `useRef` / 补依赖 | 依赖数组缺项被 eslint 警告 |
| A6 | 死循环请求 | effect 依赖里有每次新建的对象/函数 | 依赖用原始值；`useMemo` 稳定引用 | 网络面板同 URL 无限重复 |
| A7 | `useMemo` 加了反而更慢 | 依赖每次变化，memo 白算 | 先测再 memo | 去掉 memo 后 Profiler 时间不变 |
| A8 | 控制台 "Cannot update a component while rendering" | 渲染期调 setState | 移到事件/effect | 渲染函数体里有 setState 调用 |

## B. 状态归属（6）

| # | 症状 | 根因 | 改法 | 怎么判 |
|---|---|---|---|---|
| B1 | 刷新后筛选丢失 | URL 状态塞进 useState | `useSearchParams` | 刷新后条件还在 |
| B2 | 两处数据不一致 | 服务端数据复制进 Zustand | 单一真相源，只留 Query 缓存 | store 里有 `list/detail` 字段 |
| B3 | 弹窗开关导致全树渲染 | 全局 store 放局部状态 | 状态下沉 | 打开弹窗时 Profiler 高亮整页 |
| B4 | Context 一改全树重渲染 | value 每次新建对象 | 拆分 context / `useMemo` value | Context.Provider 的 value 是字面量对象 |
| B5 | 表单填一半被刷掉 | `refetchOnWindowFocus: true` | 关掉或表单页禁用 | 切窗口回来输入框清空 |
| B6 | 登出后还能看到上个用户数据 | 只清了 token 没清缓存 | `queryClient.clear()` | 换账号登录，列表还是上个人的 |

## C. 列表与表格（6）

| # | 症状 | 根因 | 改法 | 怎么判 |
|---|---|---|---|---|
| C1 | 删第二条，第三条输入框内容串了 | `key={index}` | 用业务 id | 代码里 `rowKey="index"` |
| C2 | 筛选后空白页 | 没重置页码 | 筛选变更时 `page=1` | 第 5 页筛选后仍请求 page=5 |
| C3 | 翻页表格闪白 | 没保留旧数据 | `placeholderData: keepPreviousData` | 翻页瞬间表格为空 |
| C4 | 数据加载后列宽跳动 | 没设 `scroll.x` / 列宽 | 固定列宽 + 横向滚动 | 加载前后表头位置变化 |
| C5 | 批量选中翻页后混乱 | 选中策略未定义 | 明确"跨页保留"或"翻页清空" | UI 上写明策略；代码里有 clear 逻辑 |
| C6 | 表格 1000 行卡死 | 全量渲染 | 服务端分页 / 虚拟滚动 | 行数 > 200 且未虚拟化 |

## D. 表单（5）

| # | 症状 | 根因 | 改法 | 怎么判 |
|---|---|---|---|---|
| D1 | 双击提交两条数据 | 只有 disabled 没有 loading + 去重 | 按钮 loading + 请求层幂等键 | 慢网下双击只产生 1 条 |
| D2 | 报错但看不到哪错了 | 没滚动到首个错误字段 | `form.scrollToField(errors[0].name)` | 提交失败后焦点在错误字段 |
| D3 | 取消后再次进入还是旧值 | 没 reset | 打开时 `form.resetFields()` / `setFieldsValue(initial)` | 取消再进，值为空 |
| D4 | 切路由丢未保存内容 | 没做离开确认 | 路由拦截 + `beforeunload` | 改一个字段后返回，弹确认 |
| D5 | 校验文案前后端两套 | 前端自己编文案 | 文案与后端错误码对齐 | 同一错误两种说法 |

## E. 路由与权限（6）

| # | 症状 | 根因 | 改法 | 怎么判 |
|---|---|---|---|---|
| E1 | 手敲 URL 能进无权限页 | 路由全量注册 | 动态路由过滤 | 用无权限账号直接访问 URL |
| E2 | 登录后回不到原页 | 没记 `from` | `state.from` + 登录后跳回 | 深链进登录，登录后回到原页 |
| E3 | 刷新深链 404 | 部署没做 fallback | nginx `try_files ... /index.html` | 直接访问 `/policy/123` |
| E4 | 页面先闪一下再跳登录 | 守卫在 effect 里 | loader/顶层 bootstrap | 未登录访问受保护页，无内容闪现 |
| E5 | 菜单有、页面 404 | 前后端菜单/路由不同步 | 兜底 404 + 监控上报 | 点每个菜单都能打开 |
| E6 | 打开 15 个标签后卡死 | 多标签无上限 | LRU 上限 10 | 开 15 个，内存不单调增长 |

## F. 请求与并发（5）

| # | 症状 | 根因 | 改法 | 怎么判 |
|---|---|---|---|---|
| F1 | 并发 3 个 401 发了 3 次刷新 | 没做单飞 | 共享 Promise | 网络面板只有 1 次 `/refresh` |
| F2 | 刷新失败后无限循环 | 没标记重试 | `__retried` + 刷新接口不重试 | 故意让刷新 401，不出现死循环 |
| F3 | 搜索显示的是上一次关键词的结果 | 请求无取消 | Query key / AbortController | 快速输入，结果与当前输入一致 |
| F4 | 业务错误也重试 3 次 | retry 没区分错误类型 | 401/业务错不重试 | 故意的 400 只请求 1 次 |
| F5 | 错误提示重复弹 3 次 | 拦截器弹提示 + 页面也弹 | 只在页面弹 | 一个失败只出现 1 个 toast |

## G. 样式与主题（4）

| # | 症状 | 根因 | 改法 | 怎么判 |
|---|---|---|---|---|
| G1 | 暗色下白块 | 裸色值 / 未用 token | 全部走 L2 变量 | 切暗色随机看 3 页 |
| G2 | 主题切换样式不生效 | AntD 5 用类名而非 algorithm | `ConfigProvider theme` | 切暗色后组件底色变化 |
| G3 | 表格行高参差 | 单元格内用了不同行高 | 统一 `cellPaddingBlock` | 抽查 3 行高度一致 |
| G4 | 打印出来一片黑 | 没做打印样式 | `@media print` 覆盖背景 | 打印预览可读 |

## H. 构建与部署（4）

| # | 症状 | 根因 | 改法 | 怎么判 |
|---|---|---|---|---|
| H1 | `process.env.XXX` 是 undefined | Vite 用 `import.meta.env` | 改写法 + `vite-env.d.ts` 声明 | grep `process.env` 为空 |
| H2 | 部署到子路径后资源 404 | `base` 没配 | `vite.config.ts` 的 `base` | 子路径下刷新正常 |
| H3 | 发版后用户看到旧页面 | index.html 被强缓存 | index.html `no-cache`，静态资源 hash 长缓存 | 改标题后刷新立即生效 |
| H4 | 首屏 1.5MB | 全量引入图表/编辑器 | 路由 lazy + 动态 import | 构建产物首屏 chunk ≤250KB |

---

## I. 版本线（React 19 / React Router 7 / Vite 7）

> 本包的模板与门禁是在 **React 18 + RR6 + Vite 6** 上验证的（见 `SKILL.md` 技术栈基线）。
> 下面这些是 2024-11～2025-06 已发布的更新线：生态可用，但**本包未覆盖**。
> 要上就自己重跑模板 + 全套门禁，别指望本包的判据替你兜底。

| 变更 | 事实 | 迁移动作 |
|---|---|---|
| React 19 | 2024-12-05 发布（[CHANGELOG](https://github.com/facebook/react/releases/tag/v19.0.0)） | `ref` 可直接当 prop，不再需要 `forwardRef`；`use()` 可读 Promise/Context；`element.ref` 已废弃（读它会告警） |
| React Router v7 | 2024-11-21 发布：`react-router-dom` / `@remix-run/react` / `@remix-run/router` 全部并入 `react-router`（v7 仍发布 `react-router-dom` 作为再导出，便于迁移） | 依赖只留 `react-router`；`RouterProvider` / `HydratedRouter` 改从 `react-router/dom` 深导入；本包模板仍是 RR6 的 `react-router-dom` 写法 |
| Vite 7 | 2025-06-24 发布（[公告](https://vite.dev/blog/announcing-vite7)） | 默认 browser target 改为 baseline-widely-available；Node 版本要求提高，升级前先看 `engines` |

**判据（要说清，否则容易误以为有兜底）**：本包**没有**版本门禁——`check_stack` 是 Vue 包的东西。
所以升大版本不会被拦：既意味着自由，也意味着没有安全网。
唯一相关的是 `check_deps` 的 D3，它只要求"路由器依赖存在"，**RR6 的 `react-router-dom` 与 RR7 的 `react-router` 都认**
（写死其中一个会把另一条线的工程误判成缺依赖，所以做成了二选一）。
升级之后请自己重跑模板 + 全套门禁，不要为了变绿去改判据。

## 兜底三问（评审时挨个问）

1. **这个状态刷新后该不该还在？** 该 → 进 URL。
2. **这个请求失败时用户看到什么？** 答不出 → 四态没做。
3. **换个人登录还能看到吗？** 能 → 权限漏了。
