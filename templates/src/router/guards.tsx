import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';

import { Loading } from '@/shared/components/Loading';
import { usePermission } from '@/shared/hooks/usePermission';
import { useSessionStore } from '@/stores/session';

import { appRoutes } from './routes';

/**
 * 守卫时序：bootstrap 必须在渲染前完成（main.tsx 里 await session.bootstrap()），
 * 所以这里只需要按 status 决定渲染/跳转；绝不在 useEffect 里 navigate（会先闪一次受保护页面）。
 */

type GuardProps = { children: ReactNode };

export function RequireAuth({ children }: GuardProps) {
  const status = useSessionStore((state) => state.status);
  const location = useLocation();
  if (status === 'booting') return <Loading tip="正在恢复会话…" minHeight="100vh" />;
  if (status === 'anonymous') return <Navigate to="/login" state={{ from: location }} replace />;
  return <>{children}</>;
}

/** 已登录用户访问登录页：回首页（避免"登录后还能看到登录页"） */
export function PublicOnly({ children }: GuardProps) {
  const status = useSessionStore((state) => state.status);
  if (status === 'booting') return <Loading tip="正在恢复会话…" minHeight="100vh" />;
  if (status === 'authenticated') return <Navigate to="/" replace />;
  return <>{children}</>;
}

/** 第一闸：路由级权限。无权限渲染 403 页，而不是"菜单里藏起来、手敲 URL 能进" */
export function RequirePerm({ perm, children }: { perm?: string; children: ReactNode }) {
  const allowed = usePermission(perm);
  if (!allowed) return <Navigate to="/403" replace />;
  return <>{children}</>;
}

/** 首页重定向：跳到当前账号第一个有权限的菜单路由；一个都没有就去 403 */
export function IndexRedirect() {
  const perms = useSessionStore((state) => state.perms);
  const target = useMemo(
    () =>
      appRoutes.find((route) => route.handle.menu && route.handle.perm && perms.includes(route.handle.perm))?.path ??
      '/403',
    [perms],
  );
  return <Navigate to={target} replace />;
}
