import type { ReactNode } from 'react';

import { useMatches } from 'react-router-dom';

type RouteHandle = {
  title?: string;
  perm?: string;
  menu?: boolean;
};

type PageContainerProps = {
  /** 缺省取路由 handle.title（多标签/Breadcrumb 用同一份来源，避免标题对不上） */
  title?: string;
  subTitle?: string;
  /** 右上角操作区：主操作在最右，危险操作离开主操作 */
  extra?: ReactNode;
  /** 表单/详情页收藏宽度，表格页铺满 */
  narrow?: boolean;
  children: ReactNode;
};

/** 页面壳：统一间距/标题/操作区。页面不自己写 padding/margin，标题不写死 */
export function PageContainer({ title, subTitle, extra, narrow = false, children }: PageContainerProps) {
  const matches = useMatches();
  const handle = (matches[matches.length - 1]?.handle ?? {}) as RouteHandle;
  const resolvedTitle = title ?? handle.title ?? '';

  return (
    <section className={narrow ? 'page-container page-container--narrow' : 'page-container'}>
      <header className="page-container__header">
        <div>
          <h1 className="page-container__title">{resolvedTitle}</h1>
          {subTitle ? <p className="page-container__subtitle">{subTitle}</p> : null}
        </div>
        {extra ? <div className="page-container__extra">{extra}</div> : null}
      </header>
      {children}
    </section>
  );
}
