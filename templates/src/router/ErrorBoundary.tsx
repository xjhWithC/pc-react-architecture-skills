import { Button, Result } from 'antd';
import { isRouteErrorResponse, useRevalidator, useRouteError } from 'react-router-dom';

import { toAppError } from '@/api/errors';

/**
 * 路由级错误兜底（errorElement）：Suspense 必须配 ErrorBoundary，
 * 否则 lazy chunk 加载失败会整页白屏。
 */
export function RouteErrorBoundary() {
  const error = useRouteError();
  const revalidator = useRevalidator();
  const detail = isRouteErrorResponse(error) ? `${error.status} ${error.statusText}` : toAppError(error).friendly;

  return (
    <Result
      status="error"
      title="页面出错了"
      subTitle={detail}
      extra={
        <Button
          type="primary"
          loading={revalidator.state === 'loading'}
          onClick={() => {
            void revalidator.revalidate();
          }}
        >
          重试
        </Button>
      }
    />
  );
}
