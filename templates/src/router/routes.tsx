import { lazy } from 'react';
import type { ComponentType, LazyExoticComponent } from 'react';

import { PERMS } from '@/api/permissions';

/**
 * 路由表（组件注册表，不含守卫逻辑）：
 * - 每条业务路由必须有 handle.title（标签页/面包屑/文档标题的唯一来源）与 handle.perm（第一闸）；
 * - 页面全部路由级 lazy（首屏不含非首屏页面）；
 * - 菜单是"按权限过滤后的路由子集"，隐藏菜单不等于安全。
 * 门禁 check_routes.mjs 会核对 handle 齐全、权限码存在、兜底在最后、lazy 文件存在。
 */

const LoginPage = lazy(() => import('@/features/auth/pages/LoginPage'));
const ExampleListPage = lazy(() => import('@/features/example/pages/ExampleListPage'));
const ExampleFormPage = lazy(() => import('@/features/example/pages/ExampleFormPage'));
const ForbiddenPage = lazy(() => import('@/features/common/pages/ForbiddenPage'));
const NotFoundPage = lazy(() => import('@/features/common/pages/NotFoundPage'));

export type RouteHandle = {
  /** 标签页 / Breadcrumb / document.title 的唯一来源 */
  title: string;
  /** 路由级权限码（来自 PERMS）；无权限时渲染 403 */
  perm?: string;
  /** 是否进入侧栏菜单（菜单按权限动态过滤） */
  menu?: boolean;
  /** 菜单图标 key（映射表在 layouts/SideMenu.tsx） */
  icon?: string;
};

export type AppRoute = {
  path: string;
  handle: RouteHandle;
  Component: LazyExoticComponent<ComponentType>;
  /** 公开路由（登录页 / 403 / 404）不要求业务权限码 */
  public?: boolean;
};

/** 不需要登录态就能判断的路由（登录页） */
export const publicRoutes: AppRoute[] = [
  {
    path: '/login',
    handle: { title: '登录' },
    Component: LoginPage,
    public: true,
  },
];

/** 登录后可访问的业务路由 */
export const appRoutes: AppRoute[] = [
  {
    path: '/example',
    handle: { title: '示例列表', perm: PERMS.exampleRead, menu: true, icon: 'example' },
    Component: ExampleListPage,
  },
  {
    path: '/example/new',
    handle: { title: '新建示例', perm: PERMS.exampleCreate },
    Component: ExampleFormPage,
  },
  {
    path: '/403',
    handle: { title: '无权限' },
    Component: ForbiddenPage,
    public: true,
  },
];

/** 兜底路由：必须最后一条（不存在的地址给 404 出口，而不是白屏） */
export const fallbackRoute: AppRoute = {
  path: '*',
  handle: { title: '页面不存在' },
  Component: NotFoundPage,
  public: true,
};
