import type { ReactNode } from 'react';

import { usePermission } from '@/shared/hooks/usePermission';

type CanProps = {
  /** 权限码（来自 @/api/permissions 的 PERMS），不传表示公开元素 */
  perm?: string;
  fallback?: ReactNode;
  children: ReactNode;
};

/** 元素级权限闸（第二闸）：无权限不渲染；它只解决"看不见"，安全边界在后端 */
export function Can({ perm, fallback = null, children }: CanProps) {
  const allowed = usePermission(perm);
  return allowed ? <>{children}</> : <>{fallback}</>;
}
