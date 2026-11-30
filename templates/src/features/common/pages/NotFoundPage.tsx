import { Button, Result } from 'antd';
import { useNavigate } from 'react-router-dom';

/** 404：路由兜底（深链写错时给出回首页的出口，不白屏） */
export default function NotFoundPage() {
  const navigate = useNavigate();
  return (
    <Result
      status="404"
      title="404"
      subTitle="页面不存在，或链接已失效"
      extra={
        <Button type="primary" onClick={() => navigate('/', { replace: true })}>
          回到首页
        </Button>
      }
    />
  );
}
