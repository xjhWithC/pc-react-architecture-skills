import { Button, Result } from 'antd';

import { toAppError } from '@/api/errors';

type ErrorStateProps = {
  /** 任意 throw 出来的错误：内部统一归一成 AppError，文案只用 friendly */
  error?: unknown;
  title?: string;
  onRetry?: () => void;
};

/** 错误态：展示可读原因 + 重试按钮，绝不允许白屏 */
export function ErrorState({ error, title = '加载失败', onRetry }: ErrorStateProps) {
  const appError = error === undefined ? null : toAppError(error);
  return (
    <Result
      status="error"
      title={title}
      subTitle={appError ? appError.friendly : '请稍后重试'}
      extra={
        onRetry ? (
          <Button type="primary" onClick={onRetry}>
            重试
          </Button>
        ) : null
      }
    />
  );
}
