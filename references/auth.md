# 登录与权限（六环 / 双闸 / 越权红线）

> 目标：**未登录进不去、无权限看不到、越权改不动、刷新不踢人、多标签不互相踩**。

## 目录

- 1. 登录六环
- 2. 令牌放哪（React 特有）
- 3. 守卫时序
- 4. 权限双闸
- 5. 菜单 → 路由映射
- 6. 刷新与登出
- 7. 跨系统单点跳转
- 8. 安全红线

---

## 1. 登录六环

```
① 取验证码（可选）      GET  /auth/captcha        → { uuid, img }
② 提交凭据              POST /auth/login          → { accessToken, user }
③ 建立会话              sessionStore.set(...)     内存 + 用户信息
④ 拉取权限              GET  /auth/me             → { roles, perms, menus }
⑤ 生成可访问路由        filterRoutes(routes, perms)
⑥ 跳转来源              navigate(from || '/')
```

**六环缺一即不合格**：

| 环 | 常见缺失 | 后果 |
|---|---|---|
| ① | 密码错误 3 次才要验证码，前端却一直不显示 | 用户被锁死，不知道要输验证码 |
| ② | 密码明文传输（RSA 没做） | 抓包即得 |
| ③ | 令牌写 localStorage | XSS 直接拿走长效令牌 |
| ④ | 权限从登录返回值里取一次，不刷新 | 改了角色要重新登录才生效 |
| ⑤ | 路由全注册，只在菜单里隐藏 | 手敲 URL 就能进 |
| ⑥ | 登录后永远跳首页 | 从深链被踢出去，再登录回不到原页 |

**验证码的交互要求**：输错一次自动刷新；点击图片可刷新；提交成功后立即作废（后端已删缓存）。

---

## 2. 令牌放哪（React 特有）

| 方案 | 安全性 | 体验 | 结论 |
|---|---|---|---|
| `localStorage` | ❌ XSS 可读，长效令牌等于送 | 刷新不掉线 | 不采用 |
| 内存（`useState`/模块变量） | ✅ XSS 读不到持久副本 | 刷新会掉，需静默续期 | ✅ **accessToken 用这个** |
| `HttpOnly` Cookie | ✅ JS 读不到 | 需处理 CSRF 与跨域 | ✅ **refreshToken 用这个** |

**标准组合**：
- `accessToken`：内存（`sessionStore`），**不落盘**，有效期 30 分钟；
- `refreshToken`：后端 `Set-Cookie`，`HttpOnly` + `SameSite=Lax` + `path=/api`；
  **path 必须覆盖真实的刷新地址**：模板的 `VITE_API_BASE_URL=/api/v1` + `/auth/refresh` 实际落在
  `/api/v1/auth/refresh`，写成 `path=/api/auth` 浏览器根本不回传 Cookie，表现为"每次刷新页面都掉登录"；
- 刷新页面时：内存清空 → 先调 `/auth/refresh`（凭 Cookie）拿新 access → 再渲染路由；
- 这个"续期"过程要有**全屏 loading**，不要闪登录页（否则用户以为掉线了）。

```tsx
// router/guards.tsx
export function RequireAuth({ children }: { children: ReactNode }) {
  const { status, bootstrap } = useSessionStore();
  if (status === 'booting') return <FullPageLoading />;
  if (status === 'anonymous') return <Navigate to="/login" state={{ from: location }} replace />;
  return <>{children}</>;
}
```

**禁止**：在 `useEffect` 里判断登录状态再 `navigate('/login')` —— 会先渲染一次受保护页面（闪烁 + 触发接口）。

---

## 3. 守卫时序

```
应用启动
  → status = 'booting'
  → 有 refresh cookie? 调 /auth/refresh
       ├─ 成功 → 拿 access → 调 /auth/me → status='authenticated'
       └─ 失败 → status='anonymous'
  → RouterProvider 渲染
       ├─ 公开路由：直接渲染
       └─ 受保护路由：RequireAuth 决定放行/跳登录
```

**关键点**：守卫必须在**路由渲染之前**完成，用 `loader` 或顶层 bootstrap，不要放在页面组件的 effect 里。
react-router 的正确做法是 `loader` 里做鉴权，失败 `throw redirect('/login')`。

---

## 4. 权限双闸

| 闸 | 作用 | 实现 | 缺了会怎样 |
|---|---|---|---|
| **第一闸：路由** | 未授权用户根本进不去该页面 | 动态路由表（按 perm 过滤） | 手敲 URL 能进，接口 403，页面半残 |
| **第二闸：元素** | 页面内按钮级控制 | `<Can perm="order:delete">` | 无权限用户看到按钮，点了报错 |

```tsx
// shared/components/Can.tsx
export function Can({ perm, children, fallback = null }: { perm: string; children: ReactNode; fallback?: ReactNode }) {
  const has = usePermission(perm);
  return has ? <>{children}</> : <>{fallback}</>;
}
```

**第三闸（必须有，但不在前端）**：后端接口鉴权。
前端两闸只解决"看不见、点不到"，**不解决安全**。评审时如果只改了前端权限就宣称"做完了"，直接打回。

**权限码规范**：`域:动作`，小写，动词用 `create/update/delete/export/view/approve`。
禁止 `order:btn1` 这种无语义命名。

---

## 5. 菜单 → 路由映射

| 原则 | 做法 |
|---|---|
| 单一来源 | 菜单树是后端下发的**唯一**导航来源；前端路由表只是"组件注册表" |
| 映射方式 | 路由 `path` 与菜单 `path` 一致；`handle.title` 与菜单名一致 |
| 兜底 | 菜单里有、前端路由表里没有 → 渲染 404 并**上报监控**（说明前后端不同步） |
| 多标签 | 标签标题取 `handle.title`，不取菜单名（避免菜单改名后标签对不上） |

```tsx
// 动态路由：只注册有权限的
const routes = useMemo(() => buildRoutes(menuTree), [menuTree]);
```

**反例**：把菜单渲染成 `<a href>` 直接跳转 —— 失去 SPA 能力，且无法做加载态。

---

## 6. 刷新与登出

| 事件 | 行为 |
|---|---|
| access 过期（401） | 单飞刷新（见 `state-and-data.md` §5），失败才登出 |
| 主动登出 | 调 `/auth/logout` → 清 store → 清 Query 缓存 → 跳登录 |
| 多标签同时登出 | 用 `BroadcastChannel('auth')` 通知其他标签，避免一个登出另一个还能用 |
| 修改密码 | 后端使旧令牌失效（version+1 或黑名单），前端强制重新登录 |
| 页面隐藏过久 | 不做自动登出（中后台常见需求是"填表不被打断"），靠令牌过期兜底 |

```ts
const channel = new BroadcastChannel('auth');
channel.onmessage = (e) => {
  if (e.data === 'logout') { sessionStore.getState().clear(); queryClient.clear(); }
};
```

---

## 7. 跨系统单点跳转（多系统共存时）

当平台与主系统（如 ERP）共用账号体系时，推荐**同构令牌**方案：

| 做法 | 说明 |
|---|---|
| 同密钥 | 两个系统用同一 `jwt secret` 与 `version`，签出的票互相可验 |
| 同载荷 | `userId`、`version`、`type` 字段名一致，便于互认 |
| 跳转 | 主系统带 `?sso=<accessToken>` 跳到本系统 → 本系统验签 → 换发本系统令牌 |
| 安全 | sso 参数**一次性**（用后即失效），且必须校验来源域名白名单 |

**反面方案**：把 token 放 URL 明文长期有效、或让前端把 token 写进 localStorage 共享域 —— 两者都会泄。

---

## 8. 安全红线（发现即阻断发布）

1. 令牌进 `localStorage` / `sessionStorage`；
2. 刷新接口自身 401 还继续重试（死循环）；
3. 前端权限当安全边界（后端不校验）；
4. 密码/验证码明文进日志；
5. `dangerouslySetInnerHTML` 渲染用户输入（除非经 DOMPurify）；
6. 跳转 URL 直接取 `location.search` 的 `redirect` 参数（开放重定向）；
7. 生产包开 `sourcemap` 且公开可访问；
8. 登录页预填演示账号密码。
