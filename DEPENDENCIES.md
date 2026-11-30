# DEPENDENCIES · 依赖与版本决策（精确锁定，逐条可解释）

> 本文件是"为什么是这些包、为什么是这个版本"的唯一说明。
> **纪律**：版本一律精确锁定（`"5.108.0"`），不写 `^`、不写 `latest`；
> 新加包必须回答 SKILL.md 的"依赖四问"并同步本表 + `scripts/gates/check_deps.mjs` 的禁止名单。

## 0. 工具链（不是 npm 包，但决定能不能跑）

| 组件 | 最低版本 | 为什么 | 怎么装 / 自证 |
|---|---|---|---|
| Node.js | **>= 20.19** | Vite 6 / Vitest 3 的运行时要求；也是本骨架的 `engines.node`。低于它 `pnpm install` 会直接失败 | `fnm use 20` 或 `nvm install 20.19`；`node -v` 自证 |
| pnpm | **>= 9** | 严格 node_modules 布局 + 锁文件纪律；模板实测于 pnpm **11.21.0** 与 **9.15.4**（`pnpm-workspace.yaml` 里 `packages: ['.']` 让 pnpm 9 也能识别；`allowBuilds`/`onlyBuiltDependencies` 兼容 10/11 的安装脚本拦截） | `corepack enable pnpm` 或 `npm i -g pnpm`；`pnpm -v` |
| git | 任意近版 | `pnpm-lock.yaml`、模板、生成工程必须入库 | `git --version` |
| Playwright 浏览器 | 可选 | 只有跑 `pnpm e2e` 才需要；不装不影响 dev/单测/构建 | `pnpm exec playwright install chromium` |

**不写 `packageManager` 字段**：它会触发 corepack 强制下载指定 pnpm 版本，在离线/内网机器上直接卡死安装。
版本约束交给 `engines.node` + RUNBOOK 说明；锁文件锁依赖，不锁包管理器。

## 1. dependencies（运行时，精确版本）

所有版本均用 `pnpm view <pkg>@<大版本范围> version` 解析出"该大版本内当前最新"后**精确固定**，
并用 `pnpm install` + `pnpm typecheck/lint/test/build/check` 实测该组合可用。

| 包@版本 | 用途（一句话） | 被谁用 | 为什么选它 | 移除影响 |
|---|---|---|---|---|
| `react@18.3.1` | UI 运行时 | 全部组件 | 技能基线：函数组件 + Hooks；18 的并发能力与 `useSyncExternalStore` 生态成熟 | 工程不存在 |
| `react-dom@18.3.1` | 浏览器渲染 | `main.tsx` | 与 react 同版本，避免双 React 实例 | 白屏 |
| `react-router-dom@6.30.6` | 路由（`createBrowserRouter` 数据路由） | `router/`、`layouts/` | 技能基线 6.28+：loader/守卫/lazy/errorElement 齐全；6 是稳定线（7 是 breaking 大改） | 无路由/守卫/多标签 |
| `@tanstack/react-query@5.108.0` | 服务端状态（缓存/重试/竞态/失效） | `App.tsx`、`features/*/hooks.ts`、`useTableQuery` | 技能基线：服务端状态只走 Query，禁止复制进 store。注：5.108.1 发布不足 24h，被 pnpm 11 供应链策略拒绝，故降到同线上一补丁版（见 §7） | 每个页面手写 loading/error/竞态 |
| `zustand@5.1.0` | 全局 UI 状态（主题/密度/会话/多标签） | `stores/` | 样板少、selector 订阅粒度细，替代 Redux | 全局状态回到 Context（全树重渲染风险） |
| `antd@5.29.3` | UI 组件库（表格/表单/弹窗/壳） | 全部页面与外壳 | 技能基线 AntD 5：cssinjs 主题、暗色 algorithm、密度 algorithm 开箱可用 | 无组件库，骨架失去意义 |
| `@ant-design/icons@5.6.1` | 图标（按需 ESM） | 菜单/顶栏/按钮 | antd 官方配套；与 antd 5 同大版本，避免图标 API 漂移 | 图标退化为文本，可用但丑 |
| `axios@1.21.1` | HTTP 客户端 + 拦截器 | `api/http.ts` 及其上层 | 技能基线：拦截器统一解包 BaseResult、401 单飞续期、错误归一 | 请求层要重写（fetch 需自造超时/取消/拦截） |
| `dayjs@1.11.23` | 时间格式化/解析 | `shared/utils/datetime.ts` | 体积小、API 与后端 `yyyy-MM-dd HH:mm:ss` 契约贴合；禁止 moment | 时间格式化需手写，多时区坑重现 |

## 2. devDependencies（构建/测试/门禁，精确版本）

| 包@版本 | 用途 | 被谁用 | 为什么选它 | 移除影响 |
|---|---|---|---|---|
| `vite@6.4.6` | 构建/开发服务器 | `vite.config.ts`、`pnpm dev/build` | 技能基线 Vite 6；Vite 7 与部分插件版本矩阵尚未验证 | 无法 dev/build |
| `@vitejs/plugin-react@4.7.0` | React JSX/Fast Refresh | `vite.config.ts`、`vitest.config.ts` | 与 Vite 6 配套的 4.x 线 | 无法编译 JSX / 无 HMR |
| `typescript@5.9.3` | 类型检查 | `pnpm typecheck` | 技能基线 TS 5.x（strict）；5.9 为当前稳定线 | 类型门禁消失 |
| `vitest@3.2.7` | 单测/组件测试运行器 | `pnpm test` | 与 Vite 6 同构建链；vitest 4 依赖 Vite 7 线 | 无单测 |
| `jsdom@26.1.0` | 浏览器环境模拟 | Vitest `environment: 'jsdom'` | Testing Library 标准环境 | 组件测试无法跑 |
| `@testing-library/react@16.3.3` | 组件测试渲染/查询 | `tests/component` | 断言"用户看到什么"，不用实现细节 | 组件测试改写 |
| `@testing-library/user-event@14.6.13` | 真实交互模拟 | 组件测试 | 比 fireEvent 更接近浏览器行为（输入、点击、键盘） | 交互测试退化 |
| `@testing-library/jest-dom@6.10.0` | 断言扩展（toBeInTheDocument 等） | `tests/setup.ts` | 语义断言，比 `querySelector` 稳 | 断言需手写 |
| `msw@2.15.0` | 网络 mock（浏览器 + Node） | `src/mocks/*`、组件测试 | 同一批 handlers 同时服务 dev 与测试，契约不两份 | dev 需起真后端；组件测试无法拦截网络 |
| `eslint@9.39.4` + `@eslint/js@9.39.5` | Lint 引擎 + 推荐规则 | `eslint.config.js`、`pnpm lint` | ESLint 9 flat config 是当前线；0 warning 由 `--max-warnings=0` 保证 | 无 lint 门禁 |
| `typescript-eslint@8.73.0` | TS 规则/解析器 | `eslint.config.js` | flat config 官方包；与 TS 5.9 兼容 | TS 规则全丢 |
| `eslint-plugin-react-hooks@5.2.0` | Hooks 规则（deps 穷尽） | `eslint.config.js` | R15 的机器判据：依赖数组写错必报 | deps 错误只在运行时暴露 |
| `eslint-plugin-react-refresh@0.4.26` | Fast Refresh 边界 | `eslint.config.js` | 防止"文件同时导出组件与非组件"导致 HMR 失效 | 改代码全量刷新（体验问题） |
| `globals@16.5.0` | 环境全局变量声明 | `eslint.config.js` | 浏览器/Node 两套 globals，避免 `no-undef` 误报 | lint 误报或漏报 |
| `dependency-cruiser@16.10.4` | 分层/跨域/环依赖门禁 | `pnpm depcruise`、`check_all` | G3 的机器判据；比 eslint-plugin-boundaries 更适合"六层方向" | 分层规则退回口头约定 |
| `@playwright/test@1.65.1` | E2E 框架 | `tests/e2e/smoke.spec.ts` | 只留一条 smoke；浏览器内核按需安装 | `pnpm e2e` 不可用（不阻塞主流程） |
| `@types/react@18.3.31` / `@types/react-dom@18.3.7` | React 类型 | 全工程类型检查 | 与 React 18 运行时严格对齐 | tsc 无法检查 JSX |
| `@types/node@22.20.5` | Node 类型（配置/脚本） | `tsconfig.node.json`、Vite 配置 | 与运行时 Node 20+ API 对齐（22 为当前 LTS 类型线） | 配置文件类型检查失败 |

## 3. 为什么是"精确版本 + 不生成锁文件"

- **精确版本**：`^` 会让"今天能跑、明天装出另一个版本"；技能模板要跨机器复现，必须写死。
- **不生成 `pnpm-lock.yaml`**：模板要跨项目复用，锁文件必须由**目标项目第一次 `pnpm install`** 真实产生；
  在模板里预置锁文件等于"假锁定"（tarball/registry 一变就假）。
  → 生成工程后：`pnpm install` 产出 `pnpm-lock.yaml`，**提交进 git**；CI 用 `pnpm install --frozen-lockfile`。

## 4. 升级策略（不要一把梭）

1. 一个 PR 只升**一个主版本组**（例如 React 18→19 单独做，不和 antd 混）。
2. 先 `pnpm outdated` + `pnpm view <pkg>@<range> version` 确认目标版本真实存在。
3. 改 `package.json` 精确版本 → `pnpm install` → `pnpm check` 全绿 → `node scripts/gates/selftest.mjs` 仍全绿。
4. 读 changelog 的 breaking 段；`SKILL.md` 的"版本敏感清单"有对应项的，同步改文档。
5. 升级后把本表版本号与"为什么选它"一起更新（不更新 = 下一个人无法判断该不该再升）。
6. 大版本升级（React 19 / antd 6 / Vite 7 / vitest 4）需要先在本技能 `verify` 与一个真实工程上各跑一遍，
   再把技能基线抬版本；不要在业务工程里"顺手升"。

## 5. 可选依赖（默认不装，按需评估）

| 包 | 场景 | 备注 |
|---|---|---|
| `echarts` | 看板/图表 | 必须事件触发 `await import()`，禁止首屏同步引入全量 |
| `rollup-plugin-visualizer` | 体积分析（`pnpm analyze`） | 只 devDep，分析时用，不进产物 |
| `react-activation` / `keepalive-for-react` | 需要保留未提交表单的多标签 | 先读 `references/pages.md` §7，选 B 方案要写 ADR |
| `@tanstack/react-virtual` | 大列表虚拟滚动（>1000 行） | 服务端分页优先，虚拟滚动是最后手段 |
| `zod` | 复杂表单/接口响应校验 | 与 antd Form 规则会双份，先用 antd 内置校验 |

## 6. 禁止依赖（`check_deps` 会判红）

`moment`、`moment-timezone`、`redux`、`react-redux`、`@reduxjs/toolkit`、`mobx`、`mobx-react-lite`、
`styled-components`、`@emotion/styled`、`jquery`、`lodash`、`rxjs`、`antd-mobile`、`vant`、`element-plus`、`vue`。

理由统一写在 `scripts/gates/check_deps.mjs` 的 BANNED 表（每个包一句"为什么不用"）：
体积/维护状态、与既有状态方案重复、第二套 UI 库会与 AntD 主题切面打架、React 里不需要的旧范式。

## 7. 实测记录（本技能 v2.0 生成工程，2026-11-20）

生成命令：`node scripts/scaffold.mjs --dir .scratch/react-upgrade/demo-console --name demo-console --title "演示控制台"`
（模板 73 个文件，`templates/_manifest.json` 与 templates 双向一致），环境 Node 24.22.1 / pnpm 11.21.0 / registry npmmirror。

| 项 | 结果 |
|---|---|
| `pnpm install` | 成功（exit 0；`allowBuilds`/`onlyBuiltDependencies` 允许 esbuild/msw 脚本）；生成 `pnpm-lock.yaml` |
| `pnpm typecheck` | 0 error（strict + noUnusedLocals/Parameters） |
| `pnpm lint` | 0 warning（`--max-warnings=0`） |
| `pnpm depcruise` | 0 violation（禁上行/禁跨 feature/禁 page→page） |
| `pnpm test` | 2 个测试文件 / 10 个用例全绿（money 单测 + 列表页组件测试，MSW 拦截） |
| `pnpm build` | 成功；`dist/index.html` 静态入口图 1 个 JS = **203.5 KB gzip**（预算 250KB） |
| `pnpm check` | exit 0：11 项 ✅ 全部通过（约 41s） |
| `node scripts/gates/selftest.mjs` | exit 0：5 条门禁各有阴性/阳性对照；空目录 exit 2；缺 dist 跳过并提示 |
| `pnpm dev --port 5199` + curl `/` | HTTP 200，响应含 `<div id="root">`；`/mockServiceWorker.js` 200（9666B） |

**版本处置记录（组合冲突 → 降一个小版本）**：
`@tanstack/react-query@5.108.1`（2026-11-19 发布）被 pnpm 11 的 `minimumReleaseAge`（24h）供应链策略拒绝
（`ERR_PNPM_MINIMUM_RELEASE_AGE_VIOLATION`），降到同线 `5.108.0`（2026-11-17 发布）后安装与全部门禁通过。
其余版本均为该大版本范围内当前最新且已过 24h 策略线。这条记录同时说明：**精确版本要选"已被时间验证过"的**，
不要为了追最新去关掉供应链策略。

**跨 pnpm 大版本验证**：同一套模板在 pnpm **9.15.4** 下 `install`（38.2s，含 esbuild/msw 安装脚本）与 `typecheck` 均通过；
在 pnpm **11.21.0** 下 `install` + 全量 `pnpm check`（11 项）通过。差异只在安装脚本拦截策略，模板已双写兼容。
