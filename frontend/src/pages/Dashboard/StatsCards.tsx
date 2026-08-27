import { Row, Col, Card, Statistic, Spin } from 'antd';
import { TeamOutlined, PhoneOutlined, MailOutlined, SearchOutlined } from '@ant-design/icons';
import { useStats } from '../../hooks/queries/useStats';
import { formatNumber } from '../../utils/format';

export default function StatsCards() {
  const { data, isLoading } = useStats();

  if (isLoading) return <Spin style={{ display: 'block', margin: '40px auto' }} />;

  const stats = data;
  return (
    <>
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={12} sm={6}>
          <Card>
            <Statistic
              title="Tổng leads"
              value={stats?.total || 0}
              prefix={<TeamOutlined />}
              formatter={(val) => formatNumber(Number(val))}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card>
            <Statistic
              title="Có sĐT"
              value={stats?.withPhone || 0}
              prefix={<PhoneOutlined />}
              valueStyle={{ color: '#52c41a' }}
              formatter={(val) => formatNumber(Number(val))}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card>
            <Statistic
              title="Có Email"
              value={stats?.withEmail || 0}
              prefix={<MailOutlined />}
              valueStyle={{ color: '#1890ff' }}
              formatter={(val) => formatNumber(Number(val))}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card>
            <Statistic
              title="Từ khóa"
              value={stats?.keywords?.length || 0}
              prefix={<SearchOutlined />}
              valueStyle={{ color: '#E53935' }}
            />
          </Card>
        </Col>
      </Row>
    </>
  );
}
