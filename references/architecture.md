# 架构蓝图（选型 / 分层 / 目录 / 边界判据）

> 回答："从 0 建一个 React PC 中后台，骨架长什么样、每层能做什么、边界靠什么判。"

## 目录

- 1. 选型基线与"为什么不选它"
- 2. 第 0 天：12 件必做
- 3. 六层落成目录
- 4. 组件三层与"抽不抽"
- 5. 模块边界的可执行判据
- 6. 什么时候才上 monorepo
- 7. 与后端的契约面

---

## 1. 选型基线与否决理由

| 关注点 | 选择 | 否决的常见方案 | 否决理由（写给自己看的） |
|---|---|---|---|
| 路由 | react-router 6 `createBrowserRouter` | 手写路由表 + `useEffect` 取数 | 取数前置、错误边界、pending 态都要自己造 |
| 服务端状态 | TanStack Query | Redux + thunk 存接口数据 | 缓存失效/重试/竞态/分页全要手写 |
| 全局状态 | Zustand | Context 存主题+用户+菜单+标签 | 任一项变化全树重渲染 |
| 表单 | AntD `Form`（CRUD）/ react-hook-form + zod（复杂联动） | 受控 `useState` 手写 | 校验时机、错误聚焦、字段联动会各写一套 |
| 表格 | AntD `Table`（常规）/ TanStack Table（列拖拽、虚拟滚动、复杂分组） | 一上来就 TanStack Table | 常规 CRUD 用它是负收益 |
| 请求 | axios 实例 + 拦截器 | 裸 `fetch` | 401 单飞、超时、错误归一没有落点 |
| 样式 | CSS 变量 + CSS Modules + AntD token | styled-components 新引入 | 与 AntD cssinjs 双运行时，主题切换打架 |
| 图标 | `@ant-design/icons` 按需 | 整包引入 | 首屏体积 |

**版本锁定策略**：`dependencies` 用 `^` 锁小版本，`devDependencies` 允许 `^`；
CI 用 `pnpm install --frozen-lockfile`；禁止 `npm install <pkg>` 直接改 `package.json`（会跳过锁文件）。

---

## 2. 第 0 天：12 件必做（顺序不能倒）

| # | 产出 | 判据 |
|---|---|---|
| 1 | 目录骨架 + `@` 别名 | 新人 1 分钟内能说出 `features/x/pages/Y.tsx` 的归属 |
| 2 | `tsconfig` strict + 别名 + `noUnusedLocals` | `pnpm typecheck` 0 error |
| 3 | ESLint flat config + `react-hooks` 全开 + `boundaries` | `pnpm lint` 0 warning |
| 4 | token 三件套 + AntD 主题装配 | `check-tokens` 绿 |
| 5 | 统一请求层 + 错误模型 | 页面里 grep 不到 `axios` |
| 6 | 会话 store + 401 单飞续期 | 人造 3 个并发 401，只发 1 次刷新 |
| 7 | 路由表 + 守卫 + 权限码常量 | `check-routes` 绿 |
| 8 | 布局壳 + 多标签（有上限） | 开 15 个标签，内存不单调增长 |
| 9 | `PageContainer` + 四态组件 | 任一页面四态可人为触发 |
| 10 | `useTableQuery` + `useQuerySync` | 连点两次筛选，只展示最后一次结果 |
| 11 | 门禁 8 条 + 自证 + CI | `pnpm check` 全绿且 selftest 能红 |
| 12 | 环境变量 + 部署说明（含 fallback 与缓存头） | 刷新深链不 404 |

---

## 3. 六层落成目录

```
src/
├─ main.tsx                 装配：createRoot + StrictMode + QueryClientProvider + ConfigProvider
├─ App.tsx                  RouterProvider
├─ router/
│  ├─ index.tsx             createBrowserRouter(routes)
│  ├─ routes.tsx            路由表（懒加载 + handle）
│  ├─ guards.tsx            RequireAuth / RequirePerm
│  └─ ErrorBoundary.tsx     路由级错误兜底
├─ layouts/
│  ├─ AppShell.tsx          侧栏 + 顶栏 + 标签栏 + <Outlet/>
│  ├─ SideMenu.tsx          菜单 → 路由映射
│  ├─ TopBar.tsx            面包屑 / 用户 / 主题 / 密度
│  └─ TabsBar.tsx           多标签（LRU 上限）
├─ stores/
│  ├─ ui.ts                 侧栏折叠 / 主题 / 密度（持久化）
│  ├─ session.ts            令牌（内存）+ 用户信息 + 权限集合
│  └─ tabs.ts               打开过的标签
├─ theme/
│  ├─ tokens.css            L1 原始值 / L2 语义变量
│  ├─ antd-theme.ts         ConfigProvider theme（含暗色算法）
│  └─ base.css              reset + 滚动条 + 打印
├─ api/
│  ├─ http.ts               axios 实例 + 拦截器 + 单飞刷新
│  ├─ endpoints.ts          全部 URL
│  ├─ errors.ts             AppError + friendly
│  ├─ permissions.ts        权限码常量
│  └─ types.ts              BaseResult / PageResult
├─ shared/
│  ├─ components/           PageContainer / EmptyState / ErrorState / Loading / Can
│  ├─ hooks/                useTableQuery / useQuerySync / usePermission / useAbort
│  └─ utils/                money / datetime / id / file
└─ features/<域>/
   ├─ pages/                只编排
   ├─ api.ts                域内请求（返回类型化数据）
   ├─ hooks.ts              域内 query/mutation
   ├─ types.ts              域模型
   └─ components/           域组件
```

**别名**：`@` → `src`，`@/features/*` 不要额外设别名（会绕过边界检查）。

---

## 4. 组件三层与"抽不抽"

| 层 | 放哪 | 特征 | 能不能碰业务 |
|---|---|---|---|
| 基础组件 | `shared/components` | 受控、无业务语义、只有 props/回调 | 不能（不许 import `features/*`） |
| 业务组件 | `features/<域>/components` | 懂本域模型，可能自己取数 | 只能碰本域 |
| 页面 | `features/<域>/pages` | 编排 + 渲染 | 是业务终点 |

**抽不抽**（答"是"就抽，答"否"就内联）：

| 条件 | 决策 |
|---|---|
| 第二个调用点已经出现（不是"可能会出现"） | ✅ 抽 |
| 抽取后 props > 7 个 | ❌ 不抽，说明抽象错了 |
| 组件内需要 `useLocation` 才知道怎么渲染 | ❌ 不抽（它其实是页面） |
| 只是为了让页面文件短 50 行 | ❌ 不抽（拆错了地方） |
| 同一段 JSX 在两个域出现 | ⚠️ 先看是不是应该合并域 |

---

## 5. 模块边界的可执行判据

三条机器可判的规则（写进 `dependency-cruiser`）：

```js
// .dependency-cruiser.js 关键片段
{
  name: 'no-upward',
  severity: 'error',
  from: { path: '^src/(api|theme|shared)' },
  to: { path: '^src/(features|layouts|router)' }
},
{
  name: 'no-cross-feature',
  severity: 'error',
  from: { path: '^src/features/([^/]+)/' },
  to: { path: '^src/features/(?!$1)' }   // 禁止跨域直接 import
},
{
  name: 'no-page-to-page',
  severity: 'error',
  from: { path: '^src/features/.*/pages/' },
  to: { path: '^src/features/.*/pages/' }
}
```

跨域复用只有一种合法路径：**提升到 `shared/` 或抽成独立包**。
跨域跳转只有一种合法路径：**路由 `navigate('/other/path')`**，不许 import 对方页面组件。

---

## 6. 什么时候才上 monorepo

| 信号 | 结论 |
|---|---|
| 只有 1 个前端应用 | ❌ 不要 monorepo |
| 2 个应用共享 1 套组件/token | ✅ 可以（pnpm workspace + `packages/ui`） |
| 需要独立发版 npm 包给外部 | ✅ 必须 |
| "以后可能会拆" | ❌ 以后再说 |

**判断口径**：monorepo 的成本是"每个人都得懂 workspace 解析顺序"，
收益是"改组件不用发版联调"。收益没兑现前不要付成本。

---

## 7. 与后端的契约面

前端只依赖三样东西，其余都是实现细节：

1. **统一返回体**：`{code, msg, data}`；`code !== 200` 一律走 `AppError`，HTTP 状态不作为判断依据
   （后端可能用 200 包 401，见 `references/auth.md`）。
2. **分页约定**：请求 `{page, size}`（1 基），返回 `{records, total, page, size}`。
3. **时间与金额**：时间一律 `yyyy-MM-dd HH:mm:ss` 字符串（不带时区后缀时按 `Asia/Shanghai` 解释）；
   金额一律字符串（避免 JS 浮点），展示层用 `money.ts` 格式化。

**契约变更流程**：后端加字段 → 前端 `types.ts` 同步（可缺省的可选）；
后端改字段语义 → 必须双写期（旧字段保留一个版本），前端不得"猜"。
