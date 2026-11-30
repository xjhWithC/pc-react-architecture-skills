/**
 * 权限收敛：权限码只在这里定义（`域:动作`，小写）。
 * 路由 handle.perm、<Can perm>、菜单过滤全部引用 PERMS；组件里硬编码 "example:delete" 即违规。
 */
export const PERMS = {
  exampleRead: 'example:read',
  exampleCreate: 'example:create',
  exampleDelete: 'example:delete',
} as const;

export type PermCode = (typeof PERMS)[keyof typeof PERMS];
