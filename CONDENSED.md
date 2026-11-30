# 一页速查（上下文紧张时只读这一页）

## 三铁律
1. 状态先归类（服务端/URL/全局/局部），再决定放哪。
2. 一次只做一层（外壳/页面壳/区块/组件）。
3. 发现的坑，要么本轮补，要么挂账（位置+条件+到期）。

## 技术栈（不可协商）
React 18 + TS strict + Vite 6 + react-router 6 + TanStack Query 5 + Zustand 5 + AntD 5 + dayjs。

## 六层
装配 → 路由 → 外壳 → 页面 → 能力 → 基础。**下层不许 import 上层。**

## 20 条硬规则（速记）
页面≤400行 · 页面不直连请求 · URL 只写 endpoints · 服务端数据只走 Query · 筛选进 URL ·
分页变更重置 · 四态可触发 · rowKey 用 id · 首个错误聚焦 · 提交幂等 ·
离开确认 · 权限码集中 · 401 单飞 · 渲染期无副作用 · deps 穷尽 ·
异步可取消 · Context 不放高频值 · 只改 token · 路由级分割 · 深链不 404。

## 状态归类
| 例子 | 放哪 |
|---|---|
| 列表/详情/字典/用户 | TanStack Query |
| 分页/筛选/排序 | URL |
| 主题/密度/标签 | Zustand（persist） |
| 弹窗/表单值/hover | useState |

## 401 单飞
并发 N 个 401 → 共享同一个 refresh Promise → 重放原请求（带 `__retried` 防循环）。

## 令牌
accessToken 放**内存**；refreshToken 放 **HttpOnly Cookie**。localStorage 一律不行。

## 四态
Loading（骨架）· Empty（说明为什么空）· Error（原因+重试）· Success。

## 最坑 12 条
1 StrictMode effect 双跑 ｜ 2 `key={index}` ｜ 3 queryKey 漏参数 ｜ 4 `setState` 后立即读 state
5 筛选不重置页码 ｜ 6 多标签无上限 ｜ 7 Context value 新建对象 ｜ 8 令牌进 localStorage
9 守卫写在 effect 里 ｜ 10 拦截器也弹 toast ｜ 11 裸色值 ｜ 12 index.html 被强缓存

## 三条 React 特有
- **没有 keep-alive**：靠数据缓存，不靠组件缓存。
- **StrictMode 双跑**：副作用必须可清理、可重入。
- **依赖数组即契约**：写错 = 闭包过期；漏写 = 死循环。

## 评审六问
归哪类？刷新还在吗？失败长什么样？换个无权限账号能看到什么？首屏多大？怎么回滚？

## 门禁
typecheck · lint · depcruise · check-tokens · check-routes · test · e2e · check-size。
**每个门禁都要有反例证明它会红。**

## v2.0 可执行层
`node scripts/scaffold.mjs --dir .. --name x --title "X" [--dry]` 生成可运行六层工程（默认 MSW mock，不依赖后端）；
`pnpm install && pnpm dev`、`pnpm check`、`node scripts/gates/selftest.mjs`。
细节：`RUNBOOK.md`（动作顺序）· `DEPENDENCIES.md`（版本与用途）· `PROMPT.md`（模型无关指令卡）。
