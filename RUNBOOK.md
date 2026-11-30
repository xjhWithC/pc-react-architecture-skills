# RUNBOOK · 让 AI（或人）把 React 中后台骨架真正跑起来

> 本文件只回答"怎么执行、怎么自证"。规则本身（为什么这样分层、每条判据的理由）在 `SKILL.md` 与 `references/`。
> 目标：**任意一台干净电脑 → 一条 scaffold 命令 → `pnpm install && pnpm dev` 能跑、`pnpm check` 全绿。**

## 0. 三条执行纪律（先读，否则后面每条命令都会用错）

1. **以命令输出为准**：说"装好了/跑通了"之前，必须贴出命令与退出码；没跑过就是没做。
2. **按顺序，不跳步**：typecheck → lint → depcruise → test → build → check。跳过的"绿"会掩盖真正的问题。
3. **门禁不是提示词**：`node scripts/gates/selftest.mjs` 必须能证明每条门禁**会红**；改门禁让它变宽 = 关掉门禁。

## 0.1 路径基准（最容易第一步就错的地方）

| 名称 | 含义 | 本技能实测值 |
|---|---|---|
| **技能目录** | 本技能包所在目录（`scaffold.mjs` / `doctor.mjs` / `templates/` 在这里） | `~/.agents/skills/pc-react-architecture`（或 `~/.agents/skills/pc-react-architecture`） |
| **生成工程目录** | scaffold 的 `--dir` 目标（真正的 React 工程） | 例：`~/work/demo-console` |
| 相对路径基准 | `--dir` 相对**当前工作目录**，不是相对技能目录 | 在工程根执行 `node skills/pc-react-architecture/scripts/scaffold.mjs --dir .scratch/demo` |

**禁令**：不要把生成工程放进技能包目录里（技能包会被 `skills/verify.mjs` 拒绝；也避免模板被生成物污染）。

## 1. 从零跑通（Windows / macOS / Linux，10 分钟）

### 1.1 装工具链

```bash
# Node >= 20.19（Windows 可用 winget；macOS/Linux 用 fnm/nvm 更省事）
node -v
# pnpm >= 9（corepack 或全局安装，二选一）
corepack enable pnpm    # 或: npm i -g pnpm
pnpm -v
# git（生成工程的 pnpm-lock.yaml 必须入库）
git --version
```

### 1.2 把技能放到 AI 能读到的位置（可选但推荐）

```bash
# macOS / Linux
mkdir -p ~/.agents/skills && cp -R pc-react-architecture ~/.agents/skills/
# Windows PowerShell
New-Item -ItemType Directory -Force "$env:USERPROFILE\.agents\skills" | Out-Null
Copy-Item -Recurse pc-react-architecture "$env:USERPROFILE\.agents\skills\"
```

### 1.3 体检（先知道缺什么，不猜）

```bash
node <技能目录>/scripts/doctor.mjs
# 可选：只在要跑 e2e 时安装浏览器内核
node <技能目录>/scripts/doctor.mjs --json    # 机器可读
```

必需项（node / pnpm / git）缺一项 → 进程非零退出。装完**重跑**，以输出为准。

### 1.4 生成工程（默认不覆盖已有文件）

```bash
# 先看清单，不写盘
node <技能目录>/scripts/scaffold.mjs --dir <目标目录> --name my-console --title "运营控制台" --dry
# 真生成
node <技能目录>/scripts/scaffold.mjs --dir <目标目录> --name my-console --title "运营控制台"
```

- `--name`：包名（只保留字母数字 `-_`）；`--title`：中文产品名（浏览器标题/登录页/README）。
- 默认**跳过**已存在的文件并逐个打印；要覆盖用 `--force`（会重写全部 73 个文件，改过的代码会丢，先 commit）。
- 生成 73 个文件（模板与 manifest 一一对应，可用 `node <技能目录>/scripts/templates-selfcheck.mjs` 自检）。

### 1.5 安装依赖（会生成 pnpm-lock.yaml，必须提交）

```bash
cd <目标目录>
pnpm install
git add pnpm-lock.yaml package.json   # 锁文件入库，CI 才能用 --frozen-lockfile
```

> pnpm 11 起项目级设置放在 `pnpm-workspace.yaml`（模板已带）：`allowBuilds` / `onlyBuiltDependencies` 允许
> esbuild、msw 跑安装脚本；`packages: ['.']` 让 pnpm 9 也能正常安装（模板已同时实测 pnpm 9.15.4 / 11.21.0）。
> 同时默认开启"新版本 24h 禁装"的供应链策略。升级依赖遇到
> `ERR_PNPM_MINIMUM_RELEASE_AGE_VIOLATION` 时，等一天或把**精确版本**加进 `minimumReleaseAgeExclude`，
> 不要整体关掉策略。

### 1.6 跑起来（mock 模式，无需后端）

```bash
pnpm dev        # http://127.0.0.1:5173
```

预期：登录页 → 用演示账号登录 → 进入外壳与列表页。

| 账号 | 密码 | 权限 | 用来验证 |
|---|---|---|---|
| `admin` | `admin123` | example:read/create/delete | 全量按钮可见 |
| `operator` | `operator123` | example:read | 删除按钮不可见；手敲 `/example/new` 被 403 拦 |
| `viewer` | `viewer123` | 无 | 菜单为空，首页重定向到 /403 |

手工验四件事：① 改筛选/翻页后刷新页面，条件不丢；② 无权限账号看不到删除按钮；③ 新建表单有改动时切路由/刷新会弹确认；④ 删除后列表自动刷新（不按 F5）。

### 1.7 全套门禁（提交前必须绿）

```bash
pnpm typecheck          # 0 error（TS strict + noUnusedLocals/Parameters）
pnpm lint               # 0 warning（--max-warnings=0）
pnpm depcruise          # 分层：禁上行 / 禁跨 feature / 禁 page→page
pnpm test               # Vitest + jsdom（单测 + 组件测试，MSW 拦截）
pnpm build              # 构建（同时产出 dist，供体积门禁）
pnpm check              # 一条命令：上面全部 + 体积 + 5 条静态门禁 + 判据自证
node scripts/gates/selftest.mjs   # 单独跑判据自证（证明每条门禁会红）
```

`check` 通过的标准输出：11 行 ✅ 合计 + "✅ 全部通过"。没有 `node_modules` 时它会终止并提示先 `pnpm install`。

## 2. 切真后端（与本技能配套的 Java 模板对接）

1. 后端端口默认 `8088`；改 `vite.config.ts` 的 `server.proxy['/api'].target` 到实际地址。
2. `.env.development` 里 `VITE_USE_MOCK=false`（或写进不入库的 `.env.local`）；**重启 dev server**（env 是启动期读取）。
3. 接口契约（前端只依赖这三样，细节见生成工程 README §3）：
   - 统一返回体 `{code,msg,data}`，`code===200` 成功；分页 `{page,size}`（1 基，size≤100）↔ `{records,total,page,size}`；
   - 时间 `yyyy-MM-dd HH:mm:ss`；金额字符串；
   - `/api/v1/auth/login`、`/api/v1/auth/me`、`/api/v1/auth/refresh`、`/api/v1/auth/logout`、`/api/v1/demos*`。
4. refreshToken 必须由后端下发 **HttpOnly + SameSite=Lax + path=/api/v1/auth** 的 Cookie；
   `accessToken` 只放内存（本骨架已如此），刷新页面靠 `/auth/refresh` 静默续期。
5. 抓包自证：并发触发 3 个 401，Network 里只应出现 **1 次** `/auth/refresh`（单飞 + `__retried` 防死循环）。

### 2.1 与 Java 模板（java-backend-architecture v2.0 生成物）的差异清单

Java 模板与 React 模板**信封/分页/时间/端点路径一致**，但示例域与认证细节默认不同。全栈联调按这张表改 4 处（不改也能跑通"登录"本身，但列表/权限/续期会对不上）：

| # | 差异 | Java 模板现状 | React 模板现状 | 改法（二选一，建议以前端适配后端为准） |
|---|---|---|---|---|
| 1 | `/auth/me` 字段 | `{userId, username, authorities}` | 期望 `{id, name, username, roles, perms}` | 在 `src/features/auth/api.ts` 的 `fetchMe` 里做映射：`id=userId`、`name=username`、`perms=authorities`、`roles=[]`；或改 Java `LoginResponse.UserInfo` |
| 2 | `/auth/refresh`、`/auth/logout` | **未实现**（accessToken 30 分钟） | `bootstrap()` 先调 refresh；登出调 logout | 后端补两个接口（HttpOnly Cookie 轮换 + 黑名单）；或前端在 `session.ts` 把 bootstrap 改为"直接匿名 + 登录后不再依赖 refresh"，登出只清内存 |
| 3 | 权限码 | `demo:view / demo:create / demo:delete` | `example:read / example:create / example:delete` | 改 `src/api/permissions.ts` 为后端码（路由 `handle.perm`、`<Can>` 自动跟随），同步改 `mocks/handlers.ts` 与测试断言 |
| 4 | 示例域字段 | `DemoVO{id,name,description,status(0/1),createTime,updateTime}` | `DemoRow{id,name,amount,status('enabled'/'disabled'),createdAt}` | 改前端 `features/example/types.ts` + 列表列 + 表单；或把前端示例域整体替换成 `demo` 域（后端字段为准） |

> 验证顺序：先在 demo profile 起 Java 后端（`java -jar ...`）→ 前端 `.env.development` 关 mock → `pnpm dev` → 登录 → 列表出现 3 条种子数据 → 再补 refresh/权限/字段适配。
> 反向只改后端也可以（把 `demo` 域改名 `example`、权限码改 `example:read/create/delete`），但改动面更大。

## 3. 测试与 e2e（可选）

```bash
pnpm test               # 单测 + 组件测试（MSW，无网络依赖）
pnpm exec playwright install chromium   # 只跑 e2e 才需要（约 150MB）
pnpm e2e                # 一条 smoke：登录 → 列表 → 刷新不掉线
```

e2e 默认不装浏览器、也不在 `pnpm check` 里跑（慢且脆）。CI 可单开一个 job。

## 4. 构建与部署

```bash
pnpm build              # 产物在 dist/（index.html + assets/*.js/css）
pnpm preview            # 本地预览 http://127.0.0.1:4173
```

Nginx 最小配置（深链 404 的根治）：

```nginx
location / {
  try_files $uri $uri/ /index.html;     # SPA fallback：刷新 /example/123 也能打开
  add_header Cache-Control "no-cache";  # index.html 不缓存，避免发版后白屏
}
location /assets/ {
  expires 1y;
  add_header Cache-Control "public, immutable";  # 带 hash 的静态资源长缓存
}
```

- 子路径部署只在 `vite.config.ts` 的 `base` 写一处，构建命令不要再传 `--base`。
- `.env.production` 固定 `VITE_USE_MOCK=false`：mock 是构建期变量，生产包无法打开。
- 首屏体积预算由 `node scripts/gates/check_size.mjs` 卡 250KB（gzip，dist/index.html 静态入口图）。

## 5. 常见故障与处置（按出现频率排序）

| 现象 | 根因 | 处置 |
|---|---|---|
| `pnpm install` 报 `ERR_PNPM_IGNORED_BUILDS` | pnpm 10/11 默认拦截依赖安装脚本，而 esbuild/msw 需要 | 模板已带 `pnpm-workspace.yaml` 的 `allowBuilds`；若被删，补回或 `pnpm approve-builds` |
| `ERR_PNPM_MINIMUM_RELEASE_AGE_VIOLATION` | pnpm 11 供应链策略：24h 内新发布的版本禁装 | 等一天，或把**精确版本**加进 `pnpm-workspace.yaml` 的 `minimumReleaseAgeExclude` |
| `pnpm dev` 端口被占用 | 5173/5199 已被别的进程 | `pnpm dev --port 5200 --strictPort`；`netstat -ano \| findstr :5199` 找进程 |
| 页面一直弹"账号或密码错误" | 未走 mock（`VITE_USE_MOCK` 不是 `true`）或改了 env 没重启 | 检查 `.env.development`；重启 dev server（env 启动期读取） |
| 登录后白屏 / 控制台 `Failed to register a Service Worker` | `public/mockServiceWorker.js` 丢失或 version 不匹配 | `pnpm exec msw init public --save` 重新生成；硬刷新浏览器 |
| mock 生效但接口报 `[MSW] Cannot bypass` | handler URL 与 axios baseURL 拼不上 | 接口路径统一走 `src/api/endpoints.ts`；baseURL 用 `VITE_API_BASE_URL`（默认 `/api/v1`） |
| 切暗色后局部白块 | 组件里写了裸色值（没用 L2 token） | `node scripts/gates/check_tokens.mjs` 找位置；在 `theme/tokens.css` 补语义变量 |
| 暗色不生效 | 只改了 `html[data-theme]`，没换 AntD algorithm | 两者都要：`buildTheme(mode)` + `document.documentElement.dataset.theme` |
| 刷新深链 404 | 部署端缺 SPA fallback | 见 §4 Nginx `try_files`；预览用 `pnpm preview` 验证 |
| `pnpm test` 假红超时 | 慢机器上 AntD+jsdom 首渲染 >5s | 模板已设 `testTimeout: 20000`；再慢就查是否有人 mock 了请求层 |
| `pnpm typecheck` 报 `TS6133` | 有未使用的变量/导入（strict 配置） | 删掉或用 `_` 前缀（eslint 已配 `argsIgnorePattern`） |
| `pnpm lint` 报 `react-hooks/exhaustive-deps` | 依赖数组漏项 | 补依赖或把逻辑移出 effect；**不要** eslint-disable 掩盖 |
| `pnpm check` 里 check_size 红 | 首屏 JS >250KB | 看输出里的 chunk 名：页面是否 lazy？重依赖是否事件触发动态 import？ |
| `node skills/verify.mjs` 报模板缺失 | templates 与 `_manifest.json` 不同步 | 跑 `node <技能目录>/scripts/templates-selfcheck.mjs` 定位，补 manifest 或删模板 |
| Windows 路径/中文乱码 | 用 PowerShell 的 `Get-Content/Set-Content` 改了 UTF-8 模板 | 模板统一 UTF-8（无 BOM），**用编辑器/AI 工具改**，不要用 shell 重写中文文件 |

## 6. 每步"做完了"的判据（不许含糊）

| 步骤 | 判据（可复制粘贴验证） |
|---|---|
| 环境就绪 | `node scripts/doctor.mjs` exit 0 |
| 模板自洽 | `node scripts/templates-selfcheck.mjs` exit 0（manifest 与模板双向一致） |
| 生成成功 | 目标目录 73 个文件；`pnpm install` exit 0 且生成 `pnpm-lock.yaml` |
| 能跑 | `pnpm dev` 后 `curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:5173/` = 200 |
| 门禁 | `pnpm check` exit 0（11 项 ✅ + 自证通过） |
| 判据会红 | `node scripts/gates/selftest.mjs` exit 0（5 条门禁各有阳性/阴性对照） |
| 幂等 | 同一目录再 scaffold 一次：exit 0、全部"跳过"、已改文件不被覆盖 |
| 体检 | `node skills/verify.mjs`（技能根）全绿：文件齐全 + manifest 对账 + 语法检查 |

## 7. 给 AI 的执行约束（把这段直接当指令用）

```text
你在执行 pc-react-architecture v2.0 的落地。必须遵守：
1. 先读 SKILL.md 与你实际要碰的 references/ 分册；不要凭记忆写 API。
2. 用 scripts/scaffold.mjs 生成工程，不要手写模板里已有的文件；--dry 先看清单。
3. 每条命令跑完贴出命令、退出码、关键输出；不许说"应该可以"。
4. 顺序：pnpm install → typecheck → lint → test → build → pnpm check；任何一步红，先修它。
5. 不许改门禁来变绿（check_* / selftest）；门禁红了要改代码或补规则文档。
6. 不许把令牌写 localStorage、不许在拦截器弹 toast、不许页面直连 axios、不许写裸色值。
7. 发现规则缺口：要么本轮补规则文档，要么在结论里挂账（位置 + 触发条件 + 到期）。
8. 交付时必须给：生成命令、版本表、pnpm check 输出、dev server curl 证据、未完成项与风险。
```
