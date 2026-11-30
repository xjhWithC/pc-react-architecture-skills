# __TITLE__（`__NAME__`）

React 18 PC 中后台骨架，由 `pc-react-architecture` 技能的脚手架生成。
六层架构 + 真实可跑的最小闭环：登录/权限双闸 → 外壳（侧栏/顶栏/多标签）→ 列表页（四态/URL 同步/分页）→ 表单页（校验/离开确认/幂等提交）。
规则本身（为什么这样分层、每条判据的理由）在技能包的 `SKILL.md` 与 `references/`，本文件只讲**怎么跑**。

## 1. 五分钟启动

前置：Node **>=20.19**、pnpm **>=9**、git。

```bash
pnpm install        # 首次安装会生成 pnpm-lock.yaml —— 必须提交
pnpm typecheck      # 类型先绿，否则后面的"绿"都没有意义
pnpm dev            # http://127.0.0.1:5173，默认 mock 模式，不需要后端
```

演示账号（mock 模式内置，权限不同；登录页不会预填，安全红线）：

| 账号 | 密码 | 权限 |
|---|---|---|
| `admin` | `admin123` | 全量（example:read / create / delete） |
| `operator` | `operator123` | 只读（example:read） |
| `viewer` | `viewer123` | 无业务权限（能看到菜单外的 403 行为） |

验证四件事：改筛选/翻页后刷新页面条件不丢；无权限账号看不到删除按钮、手敲 `/example` 也能被 403 拦；新建表单有未保存改动时切路由会弹确认；改完数据列表自动刷新（`invalidateQueries`）。

## 2. 目录

```text
__NAME__/
├─ package.json / tsconfig*.json / vite.config.ts / vitest.config.ts
├─ eslint.config.js / .dependency-cruiser.cjs / playwright.config.ts
├─ index.html / .env.development / .env.production / .env.example
├─ public/mockServiceWorker.js        # MSW 生成物（pnpm exec msw init public 可重建）
├─ src/
│  ├─ main.tsx                        # 装配层：mock 动态 import → bootstrap 会话 → createRoot
│  ├─ App.tsx                         # ConfigProvider + QueryClientProvider + RouterProvider
│  ├─ router/                         # 路由层：routes(静态注册) / guards(双闸) / ErrorBoundary
│  ├─ layouts/                        # 外壳层：AppShell / SideMenu / TopBar / TabsBar
│  ├─ stores/                         # 状态层：session(内存令牌) / ui(主题密度) / tabs(LRU)
│  ├─ theme/                          # token 三层 + AntD5 theme（亮/暗/紧凑）
│  ├─ api/                            # 基础层：http(拦截器/401 单飞) / endpoints / errors / perms
│  ├─ shared/                         # 能力层：PageContainer / 四态组件 / Can / hooks / utils
│  ├─ features/<域>/                  # 业务域：pages(只编排) / api / hooks / types / index
│  └─ mocks/                          # MSW：handlers 严格按 BaseResult + PageResult 契约
├─ tests/unit / tests/component / tests/e2e
└─ scripts/gates/                     # 门禁（Node 标准库，可直接 node 跑）
```

依赖方向（`pnpm depcruise` 机器判）：装配 → 路由 → 外壳 → 页面 → 能力 → 基础，**下层不许 import 上层**；
跨 feature 只能走路由跳转；页面之间不许互相 import。

## 3. 与后端的契约

只依赖三样东西（其余都是实现细节）：

1. **统一返回体**：`{ code, msg, data }`。`code === 200` 为成功；HTTP 状态不作判断依据。
   `code !== 200` 一律由 `src/api/http.ts` 转成 `AppError`，页面只认 `AppError.friendly`。
2. **分页约定**：请求 `{ page, size }`（page 从 **1** 开始，size ≤ 100），
   返回 `{ records, total, page, size }`；筛选参数与分页参数一起进 URL（`useQuerySync`）。
3. **时间与金额**：时间一律 `yyyy-MM-dd HH:mm:ss` 字符串（展示用 `shared/utils/datetime.ts`）；
   金额一律字符串（避免 JS 浮点），格式化为 `money.ts`。

接口（`src/api/endpoints.ts` 是唯一来源；`baseURL=/api/v1`）：

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/auth/login` | `{username,password}` → `{accessToken}`；refreshToken 由后端 HttpOnly Cookie 承担 |
| POST | `/auth/refresh` | 凭 Cookie 续期 → `{accessToken}`；失败返回 `code=401` |
| POST | `/auth/logout` | 清会话（后端删 Cookie） |
| GET | `/auth/me` | → `{id,name,username,roles,perms}` |
| GET | `/demos?page&size&keyword&status` | → `PageResult<DemoRow>` |
| POST | `/demos` | 创建，返回创建后的行 |
| DELETE | `/demos/:id` | 删除 |

mock 模式（`src/mocks/handlers.ts`）逐字段实现同一契约，所以"关掉 mock 换真后端"不需要改页面代码。

## 4. 门禁

| 命令 | 判据 | 说明 |
|---|---|---|
| `pnpm typecheck` | 0 error | TS strict + noUnusedLocals/Parameters |
| `pnpm lint` | 0 warning | ESLint 9 flat + react-hooks 全开 |
| `pnpm depcruise` | 0 violation | 禁上行 / 禁跨 feature / 禁 page→page |
| `pnpm test` | 全绿 | Vitest + jsdom + Testing Library |
| `pnpm gates` | 全绿 | token / 路由 / 结构 / 依赖名单 / 体积 五条红线 |
| `node scripts/gates/selftest.mjs` | 全绿 | 给每条门禁造违规夹具，证明它**会红** |
| `pnpm check` | 全绿 | 类型 → lint → 分层 → 单测 → 构建 → 体积 → 静态门禁 → 自证 |

> 门禁必须"能被证明会红"。改门禁让它变宽 = 关掉门禁；`selftest` 会当场报红。

体积门禁口径：`dist/index.html` 静态入口图（script + modulepreload）gzip 后 ≤ **250KB**；
路由级 lazy 的页面与登录后的外壳（AppShell）都不在静态入口图内（这正是要求 lazy 的原因）。
没有 `dist` 时跳过并提示"先 build"。

## 5. mock / 真后端切换

- **mock（默认）**：`.env.development` 里 `VITE_USE_MOCK=true`。`main.tsx` 动态 `import` MSW 的 `enableMocking()`，
  worker 起好后才会渲染应用；未匹配的请求 `bypass` 给真实网络。
  `public/mockServiceWorker.js` 丢失时执行 `pnpm exec msw init public --save` 重建。
- **真后端**：把 `.env.development` 改为 `VITE_USE_MOCK=false`（或写进 `.env.local`），
  `vite.config.ts` 的 `server.proxy` 把 `/api` 代理到 `http://127.0.0.1:8088`（按实际端口改）。
- **生产**：`.env.production` 固定 `VITE_USE_MOCK=false`；构建期变量，运行时无法打开 mock。
  部署用 Nginx `try_files $uri $uri/ /index.html` 兜底深链，`index.html` 不缓存、带 hash 的静态资源长缓存。

## 6. 权限与主题

- 权限码只在 `src/api/permissions.ts`；路由 `handle.perm` 与 `<Can perm>` 都引用它。
- 路由双闸：`RequireAuth`（未登录进不去）+ `RequirePerm`（无权限渲染 403）；菜单按权限过滤（隐藏 ≠ 安全）。
- accessToken **只在内存**（`stores/session.ts`），刷新页面靠 `/auth/refresh`（Cookie）静默续期；
  401 并发只发一次刷新（`src/api/http.ts` 的 `refreshing` 单飞 + `__retried` 防死循环）。
- 主题：`ui` store 切亮/暗与紧凑（`theme.darkAlgorithm` / `compactAlgorithm`），同时改 `html[data-theme]`；
  token 三层（L1 原始值 / L2 语义 / L3 AntD），页面只用 L2，裸色值由 `check_tokens` 判红；L3 的 seed token 必须在运行时解析成真实色值（不能直接写 `var()`）。

## 7. 下一步

1. 按业务域复制 `src/features/example/` 为 `src/features/<域>/`，在 `router/routes.tsx` 注册路由（带 `handle.title/perm`）。
2. 在 `api/permissions.ts` 增权限码 → 后端 `/auth/me` 下发 → 菜单/路由/按钮自动生效。
3. 接真实后端后删掉 `src/mocks/` 并在 `main.tsx` 去掉 mock 分支（或保留，靠环境变量控制）。
4. 可选：`pnpm exec playwright install chromium` 后 `pnpm e2e`；埋点/监控/ADR 按 `docs/` 补齐（技能包 references 有模板）。
