import { Alert, Button, Card, Form, Input } from 'antd';
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import { AppError } from '@/api/errors';
import { useSessionStore } from '@/stores/session';

type LoginFormValues = {
  username: string;
  password: string;
};

type LocationState = {
  from?: { pathname?: string; search?: string };
};

/** 登录页：六环里的 ①②③⑥（取验证码按需、提交凭据、建立会话、跳转来源） */
export default function LoginPage() {
  const login = useSessionStore((state) => state.login);
  const navigate = useNavigate();
  const location = useLocation();
  const [submitting, setSubmitting] = useState(false);
  const [errorText, setErrorText] = useState('');
  const isMock = import.meta.env.VITE_USE_MOCK === 'true';

  const handleFinish = async (values: LoginFormValues): Promise<void> => {
    setSubmitting(true);
    setErrorText('');
    try {
      await login(values.username.trim(), values.password);
      const state = location.state as LocationState | null;
      navigate(state?.from?.pathname ?? '/', { replace: true });
    } catch (error) {
      setErrorText(error instanceof AppError ? error.friendly : '登录失败，请稍后重试');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login-page">
      <Card className="login-card">
        <h1 className="login-title">{import.meta.env.VITE_APP_TITLE}</h1>
        <p className="login-subtitle">请使用企业账号登录</p>
        {isMock ? (
          <Alert
            type="info"
            showIcon
            message="mock 演示账号"
            description="admin / admin123（全量）· operator / operator123（只读）· viewer / viewer123（无业务权限）"
          />
        ) : null}
        {errorText ? <Alert type="error" showIcon message={errorText} /> : null}
        <Form<LoginFormValues>
          layout="vertical"
          requiredMark={false}
          style={{ marginTop: 'var(--space-4)' }}
          onFinish={handleFinish}
        >
          <Form.Item label="账号" name="username" rules={[{ required: true, message: '请输入账号' }]}>
            <Input autoComplete="username" placeholder="请输入账号" allowClear />
          </Form.Item>
          <Form.Item label="密码" name="password" rules={[{ required: true, message: '请输入密码' }]}>
            <Input.Password autoComplete="current-password" placeholder="请输入密码" />
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit" block loading={submitting}>
              登录
            </Button>
          </Form.Item>
        </Form>
      </Card>
    </div>
  );
}
