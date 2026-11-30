import type { ReactNode } from 'react';

import { Empty } from 'antd';

type EmptyStateProps = {
  /** 说明"为什么空"（例如：当前筛选条件下没有数据） */
  title?: string;
  /** 说明"能做什么"（例如：换个关键词或清空筛选） */
  description?: string;
  extra?: ReactNode;
};

/** 空态：必须回答"为什么空 + 能做什么"，不要只显示"暂无数据" */
export function EmptyState({ title = '暂无数据', description, extra }: EmptyStateProps) {
  return (
    <Empty
      image={Empty.PRESENTED_IMAGE_SIMPLE}
      description={
        <span>
          {title}
          {description ? `：${description}` : ''}
        </span>
      }
    >
      {extra}
    </Empty>
  );
}
