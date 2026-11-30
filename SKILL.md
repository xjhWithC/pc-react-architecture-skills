---
name: pc-react-architecture
description: PC 后台/门户的 React 18 架构设计规则库（浏览器端）。提供六层架构与依赖方向、四类页面解剖、Ant Design 5 主题与外壳尺度、服务端状态与全局状态的分工、登录与权限双闸、性能预算、测试三层、部署四段，以及 44 条 React 特有的坑与判据。不是把 Vue 规则翻译一遍，而是按 React 的渲染模型重建。v2.0 自带可生成可运行工程骨架的模板与脚手架。用于设计或改造 PC 后台与门户的 React 工程、定状态方案与外壳尺度、做权限与性能预算、生成可运行骨架。
whenToUse: 用户要设计/改造/评审一个 PC 后台或门户的 React 工程（React 18 + TS + Vite + AntD 5），需要目录分层、状态选型、外壳与多标签、表格表单契约、权限、性能、测试、部署，或需要从零生成可运行的工程骨架（scripts/scaffold.mjs）时。
version: 2.0.0
---

# PC 后台 / 门户 · React 架构设计（通用规则库 + 可执行判据）

**是什么**：与具体工程无关的 React 中后台架构规则库。只有一端：**桌面浏览器**。
只覆盖两种形态：**PC 后台**（登录后管理端）与 **PC 门户**（公开页 + 登录后工作台）。

**怎么用**：本文件 = 总纲（每次加载）；细节在 `references/` 分册（用到再读）。
审查别人代码时，用 `CHECKLIST.md` 做共同判据；结论必须指到文件与行号。

## 什么时候不要用

- **Vue 工程**：本包按 React 的渲染模型重建，不是把 Vue 规则翻译一遍；跨栈先走 `arch-router`。
- **桌面客户端 / 移动端 / 小程序**：只覆盖 PC 浏览器（登录后后台 + 门户），其它端单独立项。
- **需要 SSR / 流式渲染**：模板与门禁按 Vite + SPA 组织（`index.html` + `vite.config.ts`）；上 SSR 前先确认 `references/architecture.md` 是否覆盖，未覆盖的部分不要套本包判据。
- **不用 Ant Design 5 的设计体系**：主题、外壳尺度与 token 判据都基于 AntD5，换体系要先换 `references/ui-and-tokens.md` 的取值来源。

## v2.0 可执行层（跨机器可复现）

规则之外，本包自带**模板 + 脚手架 + 门禁 + 动作手册**，复制到任意电脑即可从零生成一个能 `pnpm dev` 跑起来、`pnpm check` 全绿的工程（默认 mock 模式，不依赖后端）：

```bash
node scripts/scaffold.mjs --dir ../my-console --name my-console --title "我的控制台" --dry   # 先看清单
node scripts/scaffold.mjs --dir ../my-console --name my-console --title "我的控制台"          # 生成
cd ../my-console
pnpm install
pnpm dev          # http://127.0.0.1:5173，内置 MSW mock 登录/列表/表单
pnpm check        # typecheck + lint + test + 静态门禁 + 体积
node scripts/gates/selftest.mjs   # 反例自证：证明每条门禁会红
```

| 文件 | 用途 |
|---|---|
| `templates/` + `scripts/scaffold.mjs` | 六层前端工程模板与生成器（manifest 驱动、`--dry`、默认不覆盖、占位符替换） |
| `scripts/doctor.mjs` | 新电脑体检：Node≥20 / pnpm / git / 网络 / 可选 Playwright |
| `RUNBOOK.md` | **动作顺序**：Windows/macOS/Linux 从零到跑通 + mock/真后端切换 + 故障排查 |
| `DEPENDENCIES.md` | 依赖清单：包、精确版本、用途、可选依赖、升级策略 |
| `PROMPT.md` | 目标模型没有技能机制时，整段粘给任意 AI 的开工指令卡 |

> 生成物是**骨架**：外壳、登录、四态、列表/表单示例、token、门禁、mock 都在；接真后端时改 `vite` 代理与 `.env.*`，删 mock；新增业务域按 `features/<域>/` 复制。

---

## 〇、与 Vue 版的根本差别（先读这段，避免直译）

| 机制 | Vue 3 的做法 | React 的等价物 | 直译会出什么事 |
|---|---|---|---|
| 页面缓存 | `<KeepAlive>` + `include` | **没有内置 keep-alive**：靠数据缓存（TanStack Query）+ 路由级 `Suspense`，或显式引入激活库 | 以为 `<Outlet>` 会缓存，切回来整页重取、表单清空 |
| 响应式 | `ref/reactive` 自动追踪 | 显式订阅 + 不可变更新 | 直接改对象属性，界面不刷新；或到处 `useState` 导致重渲染风暴 |
| 逻辑复用 | composable 函数任意调用 | Hook 只能在组件顶层调用，靠依赖数组声明 | 把 Hook 写进 `if`/循环，运行时报错 |
| 生命周期 | `onMounted/onUnmounted` | `useEffect` 一个 API 承担三种语义 | 把"取数"写成 effect，出现重复请求与竞态 |
| 开发期副作用 | 挂载一次 | **StrictMode 下 effect 执行两次** | 把"下单/埋点"写进 effect，开发环境重复提交 |
| 依赖注入 | `provide/inject` | Context + 自定义 Hook | Context 值每次新建对象，全树重渲染 |
| 样式隔离 | `scoped` | CSS Modules / cssinjs（AntD 5 自带） | 全局类名互撞，暗色覆盖不掉 |
| 请求 | axios 实例 + 拦截器 | 同左，但**服务端状态交给 TanStack Query** | 手写 `useEffect + setState`，每个页面一套 loading/error |

> **一句话**：Vue 把"依赖追踪"交给框架，React 把"依赖声明"交给开发者。
> 所以 React 版规则的重心从"怎么写响应式"变成"**怎么声明依赖、怎么划分状态归属**"。

---

## 一、三条铁律（违反必返工）

1. **先归类再动手**：任何一段状态，先回答"它属于服务端 / 全局 UI / 局部 UI / URL"四类中的哪一类，
   再决定放 TanStack Query、Zustand、`useState` 还是 `searchParams`。归错类的返工率最高。
2. **最小充分上下文**：一次只做一层（外壳 / 页面壳 / 区块 / 组件）。禁止把整个 `src/` 灌进上下文。
3. **不带病交付**：发现的规则缺口，要么本轮补规则，要么在结论里挂账（位置 + 触发条件 + 到期）。

---

## 二、技术栈基线（本包已验证的组合；更新线见 pitfalls §I）

| 层 | 固定 | 禁止 | 理由 |
|---|---|---|---|
| 框架 | **React 18.3+**，函数组件 + Hooks | class 组件、`React.FC` 泛滥 | 18 的并发特性与 `useSyncExternalStore` 生态已成熟 |
| 语言 | **TypeScript 5.x strict** | `any`、`@ts-ignore`、`as unknown as` | strict 是能不能安全重构的分水岭 |
| 构建 | **Vite 6** | CRA、手配 webpack | CRA 已停维护；webpack 配置成本高 |
| 路由 | **react-router 6.28+**（`createBrowserRouter`） | 手写 `window.location` 跳转 | 数据路由的 loader/action 能承载"取数前置" |
| 服务端状态 | **TanStack Query 5** | 用 Zustand 存接口数据 | 缓存/重试/失效/竞态由它统一处理 |
| 全局 UI 状态 | **Zustand 5** | Redux Toolkit（除非已有）、Context 存高频状态 | 样板少；selector 订阅粒度细 |
| UI 库 | **Ant Design 5** | 自研组件库、混用两套组件库 | 表单/表格/弹窗覆盖度最高；cssinjs 主题可运行时切换 |
| 样式 | CSS 变量（token）+ CSS Modules | CSS-in-JS 新引入（AntD 已自带）、`!important` 堆叠 | token 才能运行时切主题与密度 |
| 时间 | dayjs | moment | 体积与维护状态 |
| 图表 | ECharts（按需 + 动态 import） | 首屏同步引入全量图表库 | 首屏体积 |
| 测试 | Vitest + Testing Library + MSW + Playwright | 只写 E2E 或只写单测 | 三层分工见 `references/performance-and-testing.md` |

**依赖纪律**（每加一个包都要回答，答不出就别加）：
1. 它只服务 PC 吗？（移动端专用库会把构建目标拖回去）
2. 版本能锁吗？最近一次发布是什么时候？维护者是谁？
3. 它的**失败模式**是什么？（抛异常 / 静默返回空 / 阻塞主线程）
4. 不用它，现有依赖 + 50 行能不能覆盖 80% 场景？

> 版本写**精确或小范围**（`^5.2.0` 可接受，`latest` 不可接受）；`pnpm-lock.yaml` 必须入库。

---

## 三、六层架构与依赖方向

```
┌──────────────────────────────────────────────┐
│ 装配层  main.tsx（createRoot / Provider / 主题）│
└───────────────────┬──────────────────────────┘
                    ▼
┌──────────────────────────────────────────────┐
│ 路由层  router.tsx（数据路由 / lazy / 守卫 / 404）│
└───────────────────┬──────────────────────────┘
                    ▼
┌──────────────────────────────────────────────┐
│ 外壳层  layouts（侧栏 / 顶栏 / 标签 / 内容区）  │
└───────────────────┬──────────────────────────┘
                    ▼
┌──────────────────────────────────────────────┐
│ 页面层  features/<域>/pages（只做编排 + 渲染）  │
└───────────────────┬──────────────────────────┘
                    ▼
┌──────────────────────────────────────────────┐
│ 能力层  features/<域>/{api,hooks,components}   │
└───────────────────┬──────────────────────────┘
                    ▼
┌──────────────────────────────────────────────┐
│ 基础层  token / 请求 / 错误 / 权限 / 工具       │
└──────────────────────────────────────────────┘
```

**硬约束**：**下层不许 import 上层**。基础层 import 页面层、能力层 import 外壳层，都是架构违规 ——
它会让"这一层能不能单独测"这个判据永久失效。用 `eslint-plugin-boundaries` 或 `dependency-cruiser` 机器化。

| 层 | 职责 | 禁止 |
|---|---|---|
| 装配 | 建应用、装 Provider、装配主题与 i18n | 任何业务逻辑、任何路由守卫 |
| 路由 | 路由表、lazy、loader、守卫、404/错误边界 | 页面里 `window.location.href` 硬跳 |
| 外壳 | 布局、导航、标签、主题/密度切换 | 直接调业务接口（除会话相关） |
| 页面 | 编排（取数 / 校验 / 跳转）+ 渲染 | 直连 axios、写裸色值、单文件 >400 行 |
| 能力 | 可复用逻辑（域 api、域 hooks、域组件） | 依赖具体页面的 props 形状 |
| 基础 | token、请求封装、错误模型、权限常量、工具 | 反向依赖任何上层 |

**三条收敛原则**：
1. **端点收敛**：URL 只写在 `api/endpoints.ts`；后端拼写错误也照抄（"修正"它等于对不上）。
2. **文案收敛**：错误文案只在 `AppError.friendly` 一处；页面不自己拼"网络错误"。
3. **权限收敛**：权限码只在 `api/permissions.ts` 定义；路由 `handle.perm` 与 `<Can perm>` 都引用它。

---

## 四、目录与命名

```
src/
  main.tsx / App.tsx / vite-env.d.ts
  router/        index.tsx  routes.tsx  guards.tsx  ErrorBoundary.tsx
  stores/        ui.ts（主题/密度/侧栏）  session.ts（会话）  tabs.ts（多标签）
  layouts/       AppShell.tsx  SideMenu.tsx  TopBar.tsx  TabsBar.tsx
  theme/         tokens.css  antd-theme.ts  base.css
  api/           http.ts  endpoints.ts  errors.ts  permissions.ts  types.ts
  shared/
    components/  PageContainer.tsx  EmptyState.tsx  ErrorState.tsx  Can.tsx
    hooks/       useTableQuery.ts  useQuerySync.ts  usePermission.ts
    utils/       money.ts  datetime.ts  id.ts
  features/
    <域>/
      pages/     XxxListPage.tsx  XxxFormPage.tsx  XxxDetailPage.tsx
      api.ts     域内接口（只被本域引用）
      hooks.ts   域内 hook（只被本域引用）
      types.ts   域内模型（字段逐个对齐后端）
      components/（可选）只在本域复用的组件
```

**v2.0 生成物对应**：`templates/` 按此树生成（示例域 `example`，内置 mock 与门禁），`scripts/scaffold.mjs` 一条命令落地后再按业务域扩展。

| 对象 | 约定 | 反例 |
|---|---|---|
| 页面文件 | `XxxListPage.tsx` / `XxxFormPage.tsx` / `XxxDetailPage.tsx` | 三个目录三个 `index.tsx`，跳转时看不出是哪页 |
| 组件名 | 与路由 `handle.title` 一致 | `MyPage` 对「工作台」，标签页标题与组件对不上 |
| Hook | `useXxx.ts`，返回**对象**而非数组 | 返回 `[a,b,c]`，加字段就破坏调用方 |
| Store | `useXxxStore`，按域命名 | `useGlobalStore`（所有东西都往里塞） |
| 类型 | 后端模型 `Xxx`，列表行 `XxxRow`，详情 `XxxDetail`，表单 `XxxForm` | 全叫 `Data` / `Info`（三个月后没人分得清） |
| 常量 | `UPPER_SNAKE`；权限码小写 `域:动作` | `perm1`（谁也不知道它控制什么） |

---

## 五、20 条硬规则（可机器判定的写死了判据）

| # | 规则 | 判据 |
|---|---|---|
| R1 | 页面文件 ≤400 行 | `wc -l`，超了说明"这一页有 3 件事"，先拆再谈复用 |
| R2 | 页面不直连 `axios`/`fetch` | `grep -rE "axios\|fetch\(" src/features/*/pages` 为空 |
| R3 | 所有接口 URL 来自 `api/endpoints.ts` | 页面里出现字符串字面量 URL 即违规 |
| R4 | 服务端数据只用 TanStack Query | 页面出现 `useState` + 手动 `loading/error` 三元组即违规 |
| R5 | 列表筛选条件进 URL | 刷新页面筛选条件不丢；分享链接可复现 |
| R6 | 分页变更必须重置到第 1 页 | 筛选后仍停在第 5 页 = bug |
| R7 | 四态（载/空/错/正常）都可人为触发 | 每个列表页都能构造出空态与错误态 |
| R8 | 表格行 key 用业务 id | `key={index}` 出现在可增删列表即违规 |
| R9 | 表单错误必须能聚焦到首个错误字段 | 报错字段在屏幕外 = 不合格 |
| R10 | 提交必须幂等 | 双击只产生一次请求（按钮 loading + 请求去重） |
| R11 | 离开未保存表单要确认 | 路由跳转/关标签/刷新三处都拦 |
| R12 | 权限码只在 `permissions.ts` 定义 | 组件里硬编码 `"order:delete"` 即违规 |
| R13 | 401 只能触发一次刷新 | 并发 3 个 401，只发 1 次 `/refresh` |
| R14 | 不在渲染期产生副作用 | `render` 里出现请求/写 localStorage 即违规 |
| R15 | `useEffect` 依赖必须是穷尽的 | `eslint-plugin-react-hooks` 无 warning |
| R16 | 异步 effect 必须可取消 | `AbortController` 或 TanStack Query；旧请求不许覆盖新结果 |
| R17 | 全局 Context 不许放高频变化值 | Context value 每次渲染新建对象即违规（用 selector/拆分） |
| R18 | 主题与密度只改 token | 组件里出现 `#1677ff` 之类裸色值即违规 |
| R19 | 路由级代码分割 | 首屏 chunk 不含非首屏页面（构建产物体积表可查） |
| R20 | 深链刷新不 404 | 直接访问 `/policy/123` 能打开（部署兜底见分册） |

---

## 六、分册索引（按需读取）

| 分册 | 何时读 | 一句话 |
|---|---|---|
| `references/architecture.md` | 起新工程 / 判断该不该抽 | 六层、目录、模块边界判据、monorepo 决策 |
| `references/pages.md` | 写列表/表单/详情/看板 | 四类页面的必备要素与常见错误 |
| `references/state-and-data.md` | 定状态归属 / 接接口 | Query vs Zustand vs URL 的归类表、401 单飞、缓存键 |
| `references/ui-and-tokens.md` | 动颜色/间距/外壳尺寸 | token 三层、AntD 5 主题、密度、暗色、a11y |
| `references/auth.md` | 接登录 / 权限 | 登录六环、守卫时序、权限双闸、菜单→路由 |
| `references/performance-and-testing.md` | 慢 / 卡 / 加测试 | 性能预算、拆包、渲染治理、三层测试分工 |
| `references/pitfalls.md` | 出 bug / 评审 | 44 个 React 特有坑：症状→根因→改法→怎么判 |
| `references/decisions.md` | 定结构 / 上重架构 | 8 张决策卡 + ADR 写法 + 规模分档 + 反模式 |
| `RUNBOOK.md` | 要在新电脑真正跑起来 | 体检→生成→装依赖→dev→门禁→排障 |
| `DEPENDENCIES.md` | 加依赖/升级 | 包、精确版本、用途、可选依赖、升级策略 |
| `PROMPT.md` | 目标模型没有技能机制 | 整段粘给任意 AI 的开工指令卡 |
| `templates/` · `scripts/scaffold.mjs` | 从 0 建工程 | 六层模板 + 生成器；`--dry` 先看清单 |
| `CHECKLIST.md` | 每个任务开始 | 可复制勾选清单（父级须等子级全绿） |
| `CONDENSED.md` | 上下文短 / 小改动 | 一页速查：三铁律 + 20 条 + 最坑 12 条 |
| `MIGRATION-NOTES.md` | 从 Vue 版迁移 / 评审差异 | 每条规则"保留/改写/废弃"的对照 |

---

## 七、开工前的判定基准

### API 真伪优先级（高 → 低）
1. 工程**实际锁定版本**的依赖源码与类型定义（`node_modules` 里的 `.d.ts`）；
2. 工程内同用途代码的既有写法（先 `grep` 再写，禁止重复发明）；
3. 锁文件（`pnpm-lock.yaml`）实际解析到的版本文档；
4. 外部记忆 / 旧教程 / 别的工程代码 —— 一律可疑，验证后才可用。

### 版本敏感清单（照抄会出事）

| 写法 | 事实 |
|---|---|
| `useEffect(fn, [])` 取数 | StrictMode 下跑两次；且无法取消，切页后 setState 警告 |
| `<Suspense>` 包 `lazy` 但没 `ErrorBoundary` | 分包加载失败整页白屏 |
| `useMemo` 到处加 | 依赖数组每次都变时，memo 比不 memo 更慢 |
| `key={index}` | 插入/删除会错位复用 DOM，输入框内容串行 |
| `setState` 后立即读 state | 拿到旧值（批处理）；要读就 `useRef` 或函数式更新 |
| `router.loader` 里做鉴权跳转 | loader 抛 `redirect()` 才对，`navigate()` 无效 |
| AntD 5 暗色 | 用 `theme.darkAlgorithm`，不是 `html.dark` 类（与 Element Plus 相反） |
| `process.env` | Vite 下不存在，用 `import.meta.env` |
| `base` 写两处 | 只在 `vite.config.ts` 的 `base` 写，构建命令别再传 |
| `useQuery` 的 `queryKey` 写死 | 参数变了不会重取；key 必须含全部入参 |
| `mutate` 后手动刷新列表 | 用 `invalidateQueries`，否则两处数据不一致 |
| `StrictMode` 关掉求清净 | 等于放弃 React 18 的并发检查，问题留到线上 |

---

## 八、门禁（能执行的部分必须可执行）

| 门禁 | 命令（以 pnpm 工程为例） | 判据 |
|---|---|---|
| G1 类型 | `pnpm typecheck` | 0 error，且 `strict: true` |
| G2 Lint | `pnpm lint` | 0 warning；`react-hooks` 规则全开 |
| G3 分层 | `pnpm depcruise` | 无"下层依赖上层" |
| G4 token | `node scripts/check-tokens.mjs` | 组件里 0 处裸色值/裸间距 |
| G5 路由 | `node scripts/check-routes.mjs` | 每条路由有 `handle.title` 与 `handle.perm` |
| G6 单测 | `pnpm test`（覆盖率走 `pnpm test:coverage`，可选） | 全绿；覆盖率只卡**基础层/能力层**（`api`/`shared`/`stores`/`*/hooks.ts`）行覆盖 ≥70%，阈值在 `vitest.config.ts` 的 `coverage.thresholds`。默认 `pnpm test` 不带 `--coverage`——新工程测试少，一上来卡阈值只会逼人删门禁 |
| G7 E2E | `pnpm e2e` | 登录 → 列表 → 表单 → 权限 四条主链路绿 |
| G8 体积 | `node scripts/check-size.mjs` | 首屏 JS gzip ≤ 250KB |

> 门禁必须"能被证明会红"：每个脚本配一条 `selftest` 反例，否则它只是提示词。
> v2.0 生成工程自带 `scripts/gates/{check_tokens,check_routes,check_structure,check_deps,check_size,check_all,selftest}.mjs` 与 `.dependency-cruiser.cjs`；`pnpm check` 聚合 typecheck/lint/test/静态门禁，`node scripts/gates/selftest.mjs` 证明每条门禁会红。

## 与其他技能的关系

- 不确定该用哪个包：先走 `arch-router`，跨栈任务按它给的顺序加载，**不要并行读两本**。
- 从零生成骨架并跑到第一道门禁：`arch-scaffold`。
- 评审现有工程：`arch-review`——它把本包的分册并行分给子代理，比顺序读便宜。
