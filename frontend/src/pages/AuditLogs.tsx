import { Alert, Button, Card, Space, Table, Tag, Typography } from 'antd';
import { useQuery } from '@tanstack/react-query';
import PageHeader from '../components/PageHeader';
import { getAuditLogs, type AuditLog } from '../api/audit';
import { formatDate } from '../utils/format';

export default function AuditLogs() {
  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ['audit-logs'],
    queryFn: () => getAuditLogs({ limit: 100 }),
    refetchInterval: 30000,
    retry: false,
  });

  return (
    <div>
      <PageHeader title="Nhật ký hoạt động" description="Theo dõi các thao tác quan trọng như export, retry, sync và cập nhật kết nối" />
      {error ? (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
          message="Không tải được nhật ký"
          description={(error as Error).message || 'Phiên đăng nhập có thể đã hết hạn hoặc backend chưa sẵn sàng.'}
          action={<Button size="small" onClick={() => refetch()}>Tải lại</Button>}
        />
      ) : null}
      <Card>
        <Table<AuditLog>
          loading={isLoading || isFetching}
          dataSource={data?.logs || []}
          rowKey="id"
          size="small"
          pagination={{ pageSize: 20 }}
          scroll={{ x: 980 }}
          columns={[
            { title: 'Thời gian', dataIndex: 'created_at', key: 'created_at', width: 170, render: (value: string) => formatDate(value) },
            { title: 'Hành động', dataIndex: 'action', key: 'action', width: 220, render: (value: string) => <Tag color="blue">{value}</Tag> },
            { title: 'Resource', key: 'resource', width: 220, render: (_, record) => <Space direction="vertical" size={0}><Typography.Text>{record.resource_type}</Typography.Text><Typography.Text type="secondary">{record.resource_id || '-'}</Typography.Text></Space> },
            { title: 'IP', dataIndex: 'ip_address', key: 'ip_address', width: 140, render: (value: string | null) => value || '-' },
            { title: 'Metadata', dataIndex: 'metadata', key: 'metadata', render: (value: Record<string, unknown>) => <Typography.Text code>{JSON.stringify(value || {})}</Typography.Text> },
          ]}
        />
      </Card>
    </div>
  );
}
