import { PlusOutlined } from '@ant-design/icons';
import { App as AntdApp, Button, Form, Input, Popconfirm, Select, Space, Table, Tag } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useCallback, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';

import { AppError } from '@/api/errors';
import { PERMS } from '@/api/permissions';
import { Can } from '@/shared/components/Can';
import { EmptyState } from '@/shared/components/EmptyState';
import { ErrorState } from '@/shared/components/ErrorState';
import { Loading } from '@/shared/components/Loading';
import { PageContainer } from '@/shared/components/PageContainer';
import { useQuerySync } from '@/shared/hooks/useQuerySync';
import { formatDateTime } from '@/shared/utils/datetime';
import { formatCurrency } from '@/shared/utils/money';

import { useDeleteDemo, useDemoList } from '../hooks';
import { DEMO_STATUS_OPTIONS, demoStatusLabel } from '../types';
import type { DemoListParams, DemoRow, DemoStatus, DemoStatusFilter } from '../types';

type FilterValues = {
  keyword: string;
  status: DemoStatusFilter;
};

/**
 * 列表页参考实现：筛选/分页进 URL、四态齐全、rowKey 用业务 id、
 * 行操作按权限渲染、变更后 invalidateQueries（不手动 F5）。
 */
export default function ExampleListPage() {
  const navigate = useNavigate();
  const { message } = AntdApp.useApp();
  const [filterForm] = Form.useForm<FilterValues>();
  const [params, setParams] = useQuerySync<DemoListParams>({ page: 1, size: 20, keyword: '', status: '' });
  const { data, error, isError, isFetching, isPending, refetch } = useDemoList(params);
  const deleteMutation = useDeleteDemo();

  useEffect(() => {
    filterForm.setFieldsValue({ keyword: params.keyword, status: params.status });
  }, [filterForm, params.keyword, params.status]);

  const handleSearch = (values: FilterValues): void => {
    // 筛选变化必须重置到第 1 页（R6）；空字符串会被 useQuerySync 从 URL 里清掉
    setParams({ keyword: values.keyword.trim(), status: values.status ?? '', page: 1 });
  };

  const handleReset = (): void => {
    filterForm.setFieldsValue({ keyword: '', status: '' });
    setParams({ keyword: '', status: '', page: 1 });
  };

  const handleDelete = useCallback(
    async (row: DemoRow) => {
      try {
        await deleteMutation.mutateAsync(row.id);
        message.success(`已删除「${row.name}」`);
      } catch (deleteError) {
        message.error(deleteError instanceof AppError ? deleteError.friendly : '删除失败，请稍后重试');
      }
    },
    [deleteMutation, message],
  );

  const columns = useMemo<ColumnsType<DemoRow>>(
    () => [
      { title: '名称', dataIndex: 'name', key: 'name', width: 240, ellipsis: true },
      {
        title: '金额',
        dataIndex: 'amount',
        key: 'amount',
        width: 160,
        align: 'right',
        render: (value: string) => formatCurrency(value),
      },
      {
        title: '状态',
        dataIndex: 'status',
        key: 'status',
        width: 120,
        render: (value: DemoStatus) => (
          <Tag color={value === 'enabled' ? 'green' : 'default'}>{demoStatusLabel(value)}</Tag>
        ),
      },
      {
        title: '创建时间',
        dataIndex: 'createdAt',
        key: 'createdAt',
        width: 200,
        render: (value: string) => formatDateTime(value),
      },
      {
        title: '操作',
        key: 'actions',
        width: 120,
        fixed: 'right',
        render: (_value: unknown, row: DemoRow) => (
          <Can perm={PERMS.exampleDelete}>
            <Popconfirm
              title="确认删除这条示例数据？"
              description="删除后不可恢复"
              okText="删除"
              cancelText="取消"
              onConfirm={() => {
                void handleDelete(row);
              }}
            >
              <Button
                danger
                type="link"
                size="small"
                loading={deleteMutation.isPending && deleteMutation.variables === row.id}
              >
                删除
              </Button>
            </Popconfirm>
          </Can>
        ),
      },
    ],
    [deleteMutation.isPending, deleteMutation.variables, handleDelete],
  );

  const showInitialLoading = isPending && !data;
  const rows = data?.records ?? [];

  return (
    <PageContainer
      subTitle="四态 / URL 同步 / 分页 / 权限按钮 / 变更后自动失效"
      extra={
        <Can perm={PERMS.exampleCreate}>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate('/example/new')}>
            新建示例
          </Button>
        </Can>
      }
    >
      <Form<FilterValues> form={filterForm} layout="inline" initialValues={{ keyword: '', status: '' }} onFinish={handleSearch}>
        <Form.Item name="keyword" label="关键词">
          <Input allowClear placeholder="按名称搜索" style={{ width: 220 }} />
        </Form.Item>
        <Form.Item name="status" label="状态">
          <Select
            allowClear
            placeholder="全部"
            style={{ width: 140 }}
            options={DEMO_STATUS_OPTIONS.map((option) => ({ value: option.value, label: option.label }))}
          />
        </Form.Item>
        <Form.Item>
          <Space>
            <Button type="primary" htmlType="submit">
              查询
            </Button>
            <Button onClick={handleReset}>重置</Button>
          </Space>
        </Form.Item>
      </Form>

      {isError ? (
        <ErrorState
          error={error}
          onRetry={() => {
            void refetch();
          }}
        />
      ) : showInitialLoading ? (
        <Loading tip="正在加载示例数据…" />
      ) : (
        <Table<DemoRow>
          rowKey="id"
          columns={columns}
          dataSource={rows}
          loading={isFetching}
          scroll={{ x: 960 }}
          locale={{
            emptyText: <EmptyState title="当前筛选下没有示例数据" description="换个关键词，或点右上角新建一条" />,
          }}
          pagination={{
            current: params.page,
            pageSize: params.size,
            total: data?.total ?? 0,
            showSizeChanger: true,
            showTotal: (total) => `共 ${total} 条`,
            onChange: (page, size) => setParams({ page, size }),
          }}
        />
      )}
    </PageContainer>
  );
}
