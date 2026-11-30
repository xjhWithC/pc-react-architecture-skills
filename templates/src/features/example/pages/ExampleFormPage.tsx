import { App as AntdApp, Button, Card, Form, Input, Radio, Space } from 'antd';
import type { FormProps } from 'antd';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useBlocker, useNavigate } from 'react-router-dom';

import { AppError } from '@/api/errors';
import { PageContainer } from '@/shared/components/PageContainer';

import { useCreateDemo } from '../hooks';
import { DEMO_STATUS_OPTIONS } from '../types';
import type { DemoCreateForm } from '../types';

/**
 * 表单页参考实现：
 * 失焦校验 + 提交全量校验、首个错误滚动聚焦、离开确认（路由/关闭标签/刷新三处）、
 * 提交幂等（loading + 请求层单飞语义）、成功后 invalidateQueries 并返回列表。
 */
export default function ExampleFormPage() {
  const navigate = useNavigate();
  const { message, modal } = AntdApp.useApp();
  const [form] = Form.useForm<DemoCreateForm>();
  const createMutation = useCreateDemo();
  const dirtyRef = useRef(false);
  const [, setDirty] = useState(false);
  const promptShownRef = useRef(false);

  const markDirty = useCallback((next: boolean) => {
    dirtyRef.current = next;
    setDirty(next);
  }, []);

  // R11：离开确认之一 —— 路由跳转（含浏览器的前进/后退）
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => dirtyRef.current && currentLocation.pathname !== nextLocation.pathname,
  );
  const blockerState = blocker.state;
  const proceed = blocker.proceed;
  const reset = blocker.reset;

  useEffect(() => {
    if (blockerState !== 'blocked') {
      promptShownRef.current = false;
      return;
    }
    if (promptShownRef.current) return;
    promptShownRef.current = true;
    modal.confirm({
      title: '离开当前页面？',
      content: '有未保存的内容，离开后将丢失。',
      okText: '离开',
      cancelText: '留下',
      onOk: () => {
        markDirty(false);
        proceed?.();
      },
      onCancel: () => {
        reset?.();
      },
    });
  }, [blockerState, markDirty, modal, proceed, reset]);

  // R11：离开确认之二 —— 刷新/关闭浏览器标签
  // 依赖必须为空，且**不能在 effect 里提前 return**：首次挂载时 dirtyRef 还是 false，
  // 提前 return 会让监听器永远注册不上（真实缺陷）。脏不脏在 handler 里读。
  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent): void => {
      if (!dirtyRef.current) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, []);

  const handleFinish: FormProps<DemoCreateForm>['onFinish'] = async (values) => {
    try {
      await createMutation.mutateAsync({
        name: values.name.trim(),
        amount: values.amount.trim(),
        status: values.status,
        description: values.description?.trim(),
      });
      markDirty(false);
      message.success('创建成功');
      navigate('/example', { replace: true });
    } catch (submitError) {
      // 失败后表单值不丢，只展示错误（R10 的配套：失败可重试，不用重填）
      message.error(submitError instanceof AppError ? submitError.friendly : '提交失败，请稍后重试');
    }
  };

  // R9：提交失败后滚动并聚焦到第一个错误字段
  const handleFinishFailed: FormProps<DemoCreateForm>['onFinishFailed'] = ({ errorFields }) => {
    const firstField = errorFields[0]?.name;
    if (firstField) {
      form.scrollToField(firstField, { behavior: 'smooth', block: 'center' });
      const instance = form.getFieldInstance(firstField) as { focus?: () => void } | undefined;
      instance?.focus?.();
    }
    message.error('请先修正表单中的错误');
  };

  const handleCancel = (): void => {
    if (!dirtyRef.current) {
      navigate('/example');
      return;
    }
    modal.confirm({
      title: '放弃未保存的修改？',
      content: '取消后本次填写的内容将丢失。',
      okText: '放弃',
      cancelText: '继续编辑',
      onOk: () => {
        markDirty(false);
        navigate('/example');
      },
    });
  };

  return (
    <PageContainer subTitle="校验 / 首个错误聚焦 / 离开确认 / 幂等提交 的参考实现" narrow>
      <Card>
        <Form<DemoCreateForm>
          form={form}
          layout="vertical"
          initialValues={{ status: 'enabled' }}
          onFinish={handleFinish}
          onFinishFailed={handleFinishFailed}
          onValuesChange={() => {
            markDirty(true);
          }}
        >
          <Form.Item
            label="名称"
            name="name"
            rules={[{ required: true, message: '请输入名称' }, { max: 50, message: '名称不超过 50 个字符' }]}
          >
            <Input placeholder="例如：示例数据 A" allowClear />
          </Form.Item>
          <Form.Item
            label="金额"
            name="amount"
            rules={[
              { required: true, message: '请输入金额' },
              { pattern: /^\d+(\.\d{1,2})?$/, message: '金额最多两位小数（例如 1999.00）' },
            ]}
          >
            <Input placeholder="例如：1999.00" inputMode="decimal" />
          </Form.Item>
          <Form.Item label="状态" name="status" rules={[{ required: true, message: '请选择状态' }]}>
            <Radio.Group>
              {DEMO_STATUS_OPTIONS.map((option) => (
                <Radio.Button key={option.value} value={option.value}>
                  {option.label}
                </Radio.Button>
              ))}
            </Radio.Group>
          </Form.Item>
          <Form.Item label="描述" name="description" rules={[{ max: 200, message: '描述不超过 200 个字符' }]}>
            <Input.TextArea rows={3} placeholder="可选" showCount maxLength={200} />
          </Form.Item>
          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit" loading={createMutation.isPending}>
                提交
              </Button>
              <Button onClick={handleCancel}>取消</Button>
            </Space>
          </Form.Item>
        </Form>
      </Card>
    </PageContainer>
  );
}
