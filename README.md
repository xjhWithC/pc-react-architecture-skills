# PC 后台 / 门户 · React 架构 · pc-react-architecture

> PC 浏览器端的 **React 18 中后台架构规则库**：六层分层、状态四分类、权限双闸、性能预算，外加一套能 `pnpm dev` 跑起来的骨架。

<p align="center">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue.svg"></a>
  <img alt="Skill" src="https://img.shields.io/badge/format-AI%20Skill-6f42c1">
  <img alt="Version" src="https://img.shields.io/badge/version-2.0.0-informational">
  <img alt="React" src="https://img.shields.io/badge/React-18.3-61DAFB">
  <img alt="Vite" src="https://img.shields.io/badge/Vite-6-646CFF">
</p>

## 这是什么

一个可直接被 AI 编程助手加载的 **Skill**，也是一份可执行的架构规范。只覆盖两种形态：**PC 后台**（登录后管理端）与 **PC 门户**（公开页 + 登录后工作台），只有一端：桌面浏览器。

它**不是把 Vue 规则翻译一遍**——React 把「依赖声明」交给开发者，所以规则重心从"怎么写响应式"变成"**怎么声明依赖、怎么划分状态归属**"。分册里专门有一张 Vue → React 的直译对照表，逐条写清直译会出什么事（`<Outlet>` 不缓存、StrictMode 下 effect 跑两次、Context 值每次新建导致全树重渲染……）。

v2.0 自带可执行层：`scaffold.mjs` 生成一个默认 mock、不依赖后端、`pnpm check` 全绿的六层工程。

## 技术栈（已验证基线）

| 层 | 固定 | 禁止 |
|---|---|---|
| 框架 | **React 18.3+**，函数组件 + Hooks | class 组件、`React.FC` 泛滥 |
| 语言 | **TypeScript 5 strict** | `any`、`@ts-ignore`、`as unknown as` |
| 构建 | **Vite 6** | CRA、手配 webpack |
| 路由 | **react-router 6.28+**（`createBrowserRouter`） | 手写 `window.location` 跳转 |
| 服务端状态 | **TanStack Query 5** | 用 Zustand 存接口数据 |
| 全局 UI 状态 | **Zustand 5** | Context 存高频状态 |
| UI 库 | **Ant Design 5** | 自研组件库、混用两套组件库 |
| 样式 | CSS 变量（token）+ CSS Modules | `!important` 堆叠 |
| 测试 | **Vitest + Testing Library + MSW + Playwright** | 只写 E2E 或只写单测 |
| 体积 | 首屏预算 + depcruise 依赖图 | 首屏同步引入全量图表库 |

依赖纪律：每加一个包都要回答「只服务 PC 吗 / 版本能锁吗 / 失败模式是什么 / 不用它能不能 50 行覆盖 80%」，答不出就别加。

## 架构

### 六层与依赖方向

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

**硬约束**：下层不许 import 上层，用 `dependency-cruiser` 机器判定。

### 状态四分类（动手前先归类）

任何一段状态，先回答它属于 **服务端状态 / 全局 UI 状态 / 局部 UI 状态 / URL 状态** 中的哪一类，再决定放 TanStack Query、Zustand、`useState` 还是 `searchParams`。归错类的返工率最高。

## 特点

- **六层 + 单向依赖**：每层职责与禁止写死，`depcruise` 兜住反向依赖。
- **四类页面解剖**：列表 / 详情 / 表单 / 看板各自的取数、四态（加载/空/错/正常）、分页与 URL 同步套路。
- **44 个 React 特有坑**：并发渲染、闭包陷阱、`useEffect` 依赖、StrictMode 双执行、Context 重渲染、受控与非受控、竞态请求等，每条含症状与判据。
- **权限双闸**：路由守卫（能不能进）+ 组件级 `Can`（能不能点），权限码从后端下发，菜单与路由同源。
- **性能预算**：首屏体积、路由 lazy、图表动态 import、大表虚拟滚动，超预算门禁直接红。
- **三层测试**：单元（Vitest）→ 组件（RTL + MSW）→ E2E（Playwright），mock 与真后端一键切换。
- **开箱即跑**：默认 MSW mock 登录/列表/表单，不依赖后端就能看到完整闭环。
- **可移植**：脚本只用 Node 标准库，不写死盘符 / 用户名 / 绝对路径。

## 快速开始

需要 Node ≥ 20、pnpm ≥ 9、Git。

```bash
# 1. 体检
node scripts/doctor.mjs

# 2. 看清单 → 生成六层工程
node scripts/scaffold.mjs --dir ../my-console --name my-console --title "我的控制台" --dry
node scripts/scaffold.mjs --dir ../my-console --name my-console --title "我的控制台"

cd ../my-console
pnpm install
pnpm dev            # http://127.0.0.1:5173，内置 mock 登录/列表/表单
pnpm check          # typecheck + lint + test + 静态门禁 + 体积
node scripts/gates/selftest.mjs   # 反例自证：证明每条门禁会红
```

接真后端：改 `vite` 代理与 `.env.*`，删 mock；新增业务域按 `features/<域>/` 复制。

## 仓库结构

| 路径 | 作用 |
|---|---|
| `SKILL.md` | 总纲：Vue→React 对照、三铁律、技术栈基线、六层、页面解剖、硬规则、门禁 |
| `references/` | 8 个分册：架构 / 页面 / 状态与数据 / UI 与 token / 鉴权 / 性能与测试 / 踩坑 / 决策 |
| `templates/` | 六层工程模板（外壳、路由守卫、四态、列表/表单示例、token、门禁、MSW） |
| `scripts/scaffold.mjs` | 生成器：manifest 驱动、`--dry`、默认不覆盖 |
| `scripts/templates-selfcheck.mjs` | 模板自检（占位符、路径、门禁接线） |
| `verify.mjs` | 技能包自检 |
| `RUNBOOK.md` | 动作顺序：从零到跑通 + mock/真后端切换 + 故障排查 |
| `DEPENDENCIES.md` | 依赖清单：包、精确版本、用途、可选依赖、升级策略 |
| `MIGRATION-NOTES.md` | 从 Vue 迁过来、或从旧 React 工程改造的差异说明 |
| `CHECKLIST.md` / `CONDENSED.md` / `PROMPT.md` | 评审清单 / 一页速查 / 无技能机制时的指令卡 |

## 作为 AI Skill 安装

```bash
git clone https://github.com/xjhWithC/pc-react-architecture-skills.git \
  ~/.agents/skills/pc-react-architecture

# 或放进具体工程：<项目>/.claude/skills/ 、<项目>/.agents/skills/
node ~/.agents/skills/pc-react-architecture/verify.mjs   # 装完先自检
```

技能没出现，先跑 `node verify.mjs`（多数是 frontmatter 解析失败）。没有技能机制时贴 `PROMPT.md` 或 `CONDENSED.md`。

## 适用与边界

**适用**：PC 后台 / 门户的 React 工程设计与改造、状态选型、外壳与多标签、表格表单契约、权限与性能预算、评审别人写的 React 工程。

**不适用**：Vue 工程（规则按 React 渲染模型重建，跨栈先换包）；桌面客户端 / 移动端 / 小程序；需要 SSR 或流式渲染（模板按 Vite + SPA 组织）；不用 Ant Design 5 的设计体系（主题与外壳尺度取值来自 AntD5）。

## 相关技能（同系列）

| Skill | 技术栈 | 解决什么 |
|---|---|---|
| [java-backend-architecture-skills](https://github.com/xjhWithC/java-backend-architecture-skills) | Spring Boot 3 · MyBatis · MySQL · Redis | 服务端分层、事务边界、鉴权与多模块骨架 |
| [kotlin-kmp-android-skills](https://github.com/xjhWithC/kotlin-kmp-android-skills) | Kotlin · Compose · KMP | 纯 Kotlin 安卓 0→1、共享层与设备门禁 |
| [pc-vue-architecture-skills](https://github.com/xjhWithC/pc-vue-architecture-skills) | Vue 3 · Pinia · Vite · Element Plus | 同一套 PC 端架构的 Vue3 版本 |
| [rn-android-app-skills](https://github.com/xjhWithC/rn-android-app-skills) | React Native 0.81 | RN 安卓 0→1 与 release 交付 |
| [vue-flutter-translate-skills](https://github.com/xjhWithC/vue-flutter-translate-skills) | Vue3 → Flutter · 四端 | 逐页翻译成 Flutter（H5/Android/iOS/鸿蒙） |

## 许可证

[MIT](LICENSE) —— 可商用、可修改、可再分发，保留版权声明即可。
