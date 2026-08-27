import { useState } from 'react';
import { Card, Table, Tag, Empty, Spin } from 'antd';
import { CreditCardOutlined } from '@ant-design/icons';
import { getPaymentHistory } from '../../api/admin';
import { useQuery } from '@tanstack/react-query';

interface Order {
  id: string;
  invoice_number: string;
  plan: string;
  amount: number;
  status: string;
  created_at: string;
}

function formatVND(amount: number): string {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
}

export default function PaymentHistory() {
  const [page, setPage] = useState(1);

  const { data, isLoading: loading } = useQuery({
    queryKey: ['paymentHistory', page],
    queryFn: () => getPaymentHistory(page, 5),
  });

  const orders = (data?.data ?? []) as unknown as Order[];
  const total = data?.total ?? 0;

  const columns = [
    {
      title: 'Mã đơn', dataIndex: 'invoice_number', key: 'invoice',
      render: (v: string) => <span style={{ fontFamily: 'monospace', fontSize: 12 }}>{v}</span>,
    },
    {
      title: 'Gói', dataIndex: 'plan', key: 'plan',
      render: (v: string) => <Tag color={v === 'business' ? 'gold' : 'blue'}>{v?.toUpperCase()}</Tag>,
    },
    {
      title: 'Số tiền', dataIndex: 'amount', key: 'amount',
      render: (v: number) => <span style={{ fontWeight: 600 }}>{formatVND(v)}</span>,
    },
    {
      title: 'Trạng thái', dataIndex: 'status', key: 'status',
      render: (v: string) => (
        <Tag color={v === 'paid' ? 'success' : v === 'pending' ? 'processing' : 'error'}>
          {v === 'paid' ? '✅ Đã thanh toán' : v === 'pending' ? '⏳ Chờ xử lý' : v}
        </Tag>
      ),
    },
    {
      title: 'Ngày', dataIndex: 'created_at', key: 'date',
      render: (v: string) => v ? new Date(v).toLocaleDateString('vi-VN') : '—',
    },
  ];

  return (
    <Card
      title={<><CreditCardOutlined /> Lịch sử thanh toán</>}
      style={{ marginTop: 24 }}
      size="small"
    >
      {loading ? (
        <Spin style={{ display: 'block', margin: '20px auto' }} />
      ) : orders.length === 0 ? (
        <Empty description="Chưa có đơn hàng nào" image={Empty.PRESENTED_IMAGE_SIMPLE} />
      ) : (
        <Table
          dataSource={orders}
          columns={columns}
          rowKey="id"
          size="small"
          pagination={{
            current: page,
            total,
            pageSize: 5,
            onChange: setPage,
            showSizeChanger: false,
            size: 'small',
          }}
        />
      )}
    </Card>
  );
}
