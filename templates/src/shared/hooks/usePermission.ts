import { useSessionStore } from '@/stores/session';

/**
 * 权限判断（元素级闸门的底层）。
 * perm 为空 = 公开元素，返回 true；权限集合来自 /auth/me（不复制进组件 state）。
 */
export function usePermission(perm?: string): boolean {
  return useSessionStore((state) => !perm || state.perms.includes(perm));
}
