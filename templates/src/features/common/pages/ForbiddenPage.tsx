import { Button, Result, Space } from 'antd';
import { useNavigate } from 'react-router-dom';

import { useSessionStore } from '@/stores/session';

/** 403：登录了但没权限（第二道闸渲染它，而不是"菜单隐藏"） */
export default function ForbiddenPage() {
  const navigate = useNavigate();
  const user = useSessionStore((state) => state.user);
  return (
    <Result
      status="403"
      title="403"
      subTitle={user ? `账号「${user.name}」没有访问该页面的权限，请联系管理员调整角色` : '没有访问该页面的权限'}
      extra={
        <Space>
          <Button type="primary" onClick={() => navigate('/', { replace: true })}>
            回到首页
          </Button>
          <Button onClick={() => navigate('/login', { replace: true })}>切换账号</Button>
        </Space>
      }
    />
  );
}
