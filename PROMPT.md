> **DSH 用户可跳过本文件。** 本文件面向"没有技能机制"的宿主：把指令卡整段粘进上下文即可。
> DeepSeek Harness 会直接加载技能，不需要本文件；正文保留，供其他宿主使用。

# 可直接粘贴给任意 AI 模型的指令卡（模型无关）

> 场景：你（人或 AI）要让一个 AI 在一个空目录/半成品目录里，按 `pc-react-architecture` 生成并跑通一个 React 18 PC 中后台骨架。
> 这张卡不重复规则内容，只规定**执行顺序、必读文件、自证方式与交付口径** —— 规则在 `SKILL.md` + `references/`。

## 0. 怎么用这张卡

1. 把 §1 方框内**全部内容**粘给 AI（一次粘完，不要拆）。
2. 把 `<技能目录>`、`<目标目录>`、`<包名>`、`<标题>` 替换成真实值。
3. 按任务从 §2 追加一段（例如"接真后端"或"新增业务域"）。
4. AI 交付后，你自己跑一遍 §1 里的"验收命令清单"核对，**不要只看它的总结**。

## 1. 指令卡（复制方框内全部内容）

```text
你是本次 React PC 中后台落地的执行者。严格按下面顺序做，每一步都要贴出命令、退出码与关键输出。

【必读（按顺序，别跳）】
1. <技能目录>/SKILL.md —— 总纲：三铁律、技术栈基线、六层、20 条硬规则、门禁。
2. <技能目录>/references/{architecture,pages,state-and-data,ui-and-tokens,auth,performance-and-testing}.md
   —— 本次要动哪块就读哪本；出 bug 先查 pitfalls.md。
3. <技能目录>/RUNBOOK.md §§1-6 —— 命令与小节按它执行。
4. <技能目录>/DEPENDENCIES.md —— 版本与依赖纪律（精确版本，不加 ^）。
5. 若目标目录已有代码：先 grep 同类页面/域 api 的既有写法，禁止重复发明。

【执行顺序（不可跳步）】
1) 体检：node <技能目录>/scripts/doctor.mjs（必需项缺 → 先装，装完重跑）
2) 生成：node <技能目录>/scripts/scaffold.mjs --dir <目标目录> --name <包名> --title "<标题>" --dry
   —— 先看清单，再删掉 --dry 真生成。**不要手写模板里已有的文件**；默认已存在文件会跳过，--force 才覆盖。
3) 安装：cd <目标目录> && pnpm install（生成 pnpm-lock.yaml，必须提交）
4) 跑起来：pnpm dev（默认 mock 模式，无需后端）→ 用 admin/admin123 登录，确认列表可见
5) 补业务：按 SKILL.md 的六层与 20 条硬规则，在 src/features/<域>/ 下增删页面；
   新路由必须带 handle.title 与 handle.perm；权限码先加 src/api/permissions.ts；
   页面只编排：取数走域 hooks（TanStack Query），筛选/分页进 URL，四态齐全。
6) 自证：pnpm typecheck → pnpm lint → pnpm depcruise → pnpm test → pnpm build
7) 全量门禁：pnpm check（必须 11 项 ✅；其中 check_size 依赖 dist，先 build）
8) 判据自证：node scripts/gates/selftest.mjs（必须证明每条门禁会红）

【硬约束（违反即返工）】
- 分层：装配→路由→外壳→页面→能力→基础，下层不许 import 上层；跨 feature 只能路由跳转；页面之间不互相 import。
- 状态先归类：服务端数据只进 TanStack Query；分页/筛选/排序进 URL；主题/密度/多标签进 Zustand；弹窗/表单值留在组件。
- 页面不直连 axios/fetch；URL 只写 src/api/endpoints.ts；错误文案只来自 AppError.friendly。
- 权限双闸：路由 handle.perm（无权限→403）+ <Can perm>（按钮级）；权限码只写 permissions.ts。
- 令牌：accessToken 只在内存；refreshToken 走后端 HttpOnly Cookie；401 并发只刷新一次（__retried 防死循环）。
- 样式：页面只用 L2 token（var(--color-*)），禁止裸 hex/rgb；暗色 = AntD darkAlgorithm + html[data-theme] 两件事。
- 表单：失焦校验 + 提交校验；首个错误滚动聚焦；离开确认（路由/标签/刷新）；双击只提交一次。
- 列表：rowKey 用业务 id；queryKey 含全部入参；变更后 invalidateQueries，不手动刷新。
- 不修改 SKILL.md / CHECKLIST.md / CONDENSED.md / MIGRATION-NOTES.md / VERSION / references/（需要改规则时在结论里挂账）。

【失败处理】
- typecheck/lint 红：修代码，不许用 any / @ts-ignore / eslint-disable 掩盖。
- 门禁红：先看规则号（S2 页面>400 行、T1 裸色值、R3 缺权限闸门、D1 禁止依赖、B1 首屏>250KB），按提示改代码。
- selftest 红：说明门禁被改宽或空转 —— 修门禁/夹具，不许改断言让它变绿。
- 环境问题（端口、镜像、MSW、Playwright 内核）：按 RUNBOOK.md §5 处置；换镜像后重试，仍失败如实记录。
- 任何一步 3 次尝试仍失败：停下，在结论里写"卡在哪 + 已试什么 + 需要什么"，不要伪造成功。

【交付口径（缺一不可）】
1. 生成命令（含 --dry 与真生成）与生成文件数；
2. package.json 精确版本表（包@版本 + 一句用途）；
3. 验收命令输出：pnpm install / typecheck / lint / test / build / check / selftest 的退出码与关键输出；
4. dev server 证据：端口 + curl 返回 200 的响应片段（含 <div id="root">）；
5. 幂等证据：同目录再 scaffold 一次，全部跳过、已改文件不被覆盖；
6. 未完成项与风险（mock 边界、Playwright 未装浏览器、e2e 未跑等）—— 如实写，不许省略；
7. 挂账项：位置 + 触发条件 + 到期（没有就写"无"）。
```

## 2. 追加指令（按任务挑一条，跟在 §1 后面）

**A. 接真后端**
```text
把 .env.development 的 VITE_USE_MOCK 改为 false，vite.config.ts 的 proxy /api 指向 <后端地址:端口>。
按 README §3 契约核对：BaseResult{code,msg,data}、分页 {page,size}↔{records,total,page,size}、
时间 yyyy-MM-dd HH:mm:ss、金额字符串。refreshToken 必须是 HttpOnly Cookie；accessToken 只放内存。
自证：并发 3 个 401 只出现 1 次 /auth/refresh；关闭后端时列表页显示错误态与重试按钮。
```

**B. 新增一个业务域**
```text
新增 src/features/<域>/{api.ts,hooks.ts,types.ts,index.ts,pages/XxxListPage.tsx,pages/XxxFormPage.tsx}，
在 src/api/permissions.ts 加权限码，在 src/router/routes.tsx 注册（handle.title + handle.perm），
需要菜单就加 menu: true 与 icon key。列表页：筛选/分页进 URL、四态、rowKey=id、行操作按权限；
表单页：校验 + 首个错误聚焦 + 离开确认 + 幂等提交 + 成功后 invalidateQueries 并返回列表。
最后 pnpm check 必须绿。
```

**C. 排障（现有工程跑不起来/报错）**
```text
先 node scripts/doctor.mjs 看环境；再按 RUNBOOK.md §5 的故障表逐项排除；不要先改代码。
门禁红按规则号定位；给出现象→根因→改法→自证命令四段。
```

**D. 评审**
```text
用 CHECKLIST.md 逐项核对，结论必须指到 文件:行号；重点查：分层是否被绕过、queryKey 是否漏参、
权限是否只有菜单隐藏、是否有裸色值、四态能否人为触发、令牌是否落盘、门禁是否被改宽。
```

## 3. 为什么这张卡能跨模型通用

- **不依赖模型记忆**：所有技术事实都能在技能包文件里查到（SKILL.md / references / RUNBOOK），卡里只写"去哪读、按什么顺序做"。
- **每条要求都可执行/可判**：命令、退出码、规则号、文件路径 —— 不写"优雅""合理"这类无法验收的词。
- **自证机制防止假绿**：`pnpm check` + `scripts/gates/selftest.mjs` 能证明门禁会红，AI 无法用"改检查"蒙混。
- **有失败处理与交付口径**：要求如实报告卡点与风险，而不是编造"全部通过"。
