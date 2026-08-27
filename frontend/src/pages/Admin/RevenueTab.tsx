import { useState, useEffect } from 'react';
import { Card, Row, Col, Statistic, Table, Tag, Spin, Empty } from 'antd';
import {
  DollarOutlined,
  RiseOutlined,
  ShoppingCartOutlined,
  BarChartOutlined,
} from '@ant-design/icons';
import { getAdminRevenue } from '../../api/admin';

function formatVND(amount: number): string {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
}

function formatMonth(monthStr: string): string {
  const [year, month] = monthStr.split('-');
  return `T${month}/${year}`;
}

export default function RevenueTab() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getAdminRevenue()
      .then(setData)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Spin style={{ display: 'block', margin: '40px auto' }} />;
  if (!data) return <Empty description="Không có dữ liệu doanh thu" />;

  const { overview, revenueByPlan, revenueByMonth, recentOrders } = data;

  const orderColumns = [
    {
      title: 'Mã đơn', dataIndex: 'invoice_number', key: 'invoice',
      render: (v: string) => <span style={{ fontFamily: 'monospace', fontSize: 12 }}>{v}</span>,
    },
    {
      title: 'User', dataIndex: 'user_id', key: 'user',
      render: (v: string) => v?.substring(0, 8) + '...',
    },
    {
      title: 'Gói', dataIndex: 'plan', key: 'plan',
      render: (v: string) => <Tag color={v === 'business' ? 'gold' : 'blue'}>{v?.toUpperCase()}</Tag>,
    },
    {
      title: 'Số tiền', dataIndex: 'amount', key: 'amount',
      render: (v: number) => <span style={{ fontWeight: 600, color: '#52c41a' }}>{formatVND(v)}</span>,
    },
    {
      title: 'Trạng thái', dataIndex: 'status', key: 'status',
      render: (v: string) => (
        <Tag color={v === 'paid' ? 'success' : v === 'pending' ? 'processing' : 'error'}>
          {v === 'paid' ? '✅ Đã thanh toán' : v === 'pending' ? '⏳ Chờ xử lý' : '❌ ' + v}
        </Tag>
      ),
    },
    {
      title: 'Ngày', dataIndex: 'created_at', key: 'date',
      render: (v: string) => v ? new Date(v).toLocaleDateString('vi-VN') : '—',
    },
  ];

  return (
    <div>
      {/* KPI Cards */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={12} sm={6}>
          <Card>
            <Statistic
              title="Tổng doanh thu"
              value={overview.totalRevenue}
              prefix={<DollarOutlined />}
              suffix="₫"
              formatter={(value) => formatVND(value as number).replace('₫', '')}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card>
            <Statistic
              title="Doanh thu tháng này"
              value={overview.monthlyRevenue}
              prefix={<BarChartOutlined />}
              suffix="₫"
              formatter={(value) => formatVND(value as number).replace('₫', '')}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card>
            <Statistic
              title="Tổng đơn hàng"
              value={overview.totalOrders}
              prefix={<ShoppingCartOutlined />}
              suffix={`(${overview.monthlyOrders} tháng này)`}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card>
            <Statistic
              title="Tăng trưởng"
              value={overview.growthPercent}
              prefix={<RiseOutlined />}
              suffix="%"
              valueStyle={{ color: overview.growthPercent >= 0 ? '#3f8600' : '#cf1322' }}
            />
          </Card>
        </Col>
      </Row>

      {/* Revenue by Plan */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} md={12}>
          <Card title="Doanh thu theo gói" size="small">
            {Object.entries(revenueByPlan).length === 0 ? (
              <Empty description="Chưa có dữ liệu" image={Empty.PRESENTED_IMAGE_SIMPLE} />
            ) : (
              Object.entries(revenueByPlan).map(([plan, stats]: [string, any]) => (
                <div key={plan} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #f0f0f0' }}>
                  <span>
                    <Tag color={plan === 'business' ? 'gold' : 'blue'}>{plan.toUpperCase()}</Tag>
                    <span style={{ color: '#888' }}>{stats.count} đơn</span>
                  </span>
                  <span style={{ fontWeight: 600 }}>{formatVND(stats.total)}</span>
                </div>
              ))
            )}
          </Card>
        </Col>
        <Col xs={24} md={12}>
          <Card title="Doanh thu 12 tháng gần nhất" size="small">
            {revenueByMonth.length === 0 ? (
              <Empty description="Chưa có dữ liệu" image={Empty.PRESENTED_IMAGE_SIMPLE} />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {revenueByMonth.map((m: any) => {
                  const maxRevenue = Math.max(...revenueByMonth.map((x: any) => x.revenue), 1);
                  const width = Math.max((m.revenue / maxRevenue) * 100, 2);
                  return (
                    <div key={m.month} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ width: 60, fontSize: 12, color: '#888' }}>{formatMonth(m.month)}</span>
                      <div style={{ flex: 1, background: '#f0f0f0', borderRadius: 4, height: 20 }}>
                        <div style={{ width: `${width}%`, background: m.revenue > 0 ? '#1890ff' : 'transparent', borderRadius: 4, height: 20, display: 'flex', alignItems: 'center', paddingLeft: 6 }}>
                          {m.revenue > 0 && <span style={{ fontSize: 10, color: '#fff' }}>{formatVND(m.revenue)}</span>}
                        </div>
                      </div>
                      <span style={{ width: 30, fontSize: 11, color: '#888', textAlign: 'right' }}>{m.orders}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </Col>
      </Row>

      {/* Recent Orders Table */}
      <Card title="Đơn hàng gần đây" size="small">
        <Table
          dataSource={recentOrders}
          columns={orderColumns}
          rowKey="id"
          size="small"
          pagination={{ pageSize: 10, showSizeChanger: false }}
          locale={{ emptyText: 'Chưa có đơn hàng nào' }}
        />
      </Card>
    </div>
  );
}
