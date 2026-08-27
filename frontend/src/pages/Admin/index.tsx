import { useState, useEffect } from 'react';
import { Tabs, Card, Row, Col, Statistic, Spin } from 'antd';
import { UserOutlined, TeamOutlined, ThunderboltOutlined, KeyOutlined } from '@ant-design/icons';
import { getAdminStats } from '../../api/admin';
import PageHeader from '../../components/PageHeader';
import UsersTab from './UsersTab';
import ApiKeysTab from './ApiKeysTab';
import PlansTab from './PlansTab';
import SePayTab from './SePayTab';
import RevenueTab from './RevenueTab';
import AnalyticsTab from './AnalyticsTab';

export default function Admin() {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getAdminStats()
      .then(setStats)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <PageHeader title="Quản trị hệ thống" description="Quản lý hệ thống Lead Hunter" />

      {loading ? <Spin /> : stats && (
        <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
          <Col xs={12} sm={6}>
            <Card><Statistic title="Người dùng" value={stats.users} prefix={<UserOutlined />} /></Card>
          </Col>
          <Col xs={12} sm={6}>
            <Card><Statistic title="Lead" value={stats.leads} prefix={<TeamOutlined />} /></Card>
          </Col>
          <Col xs={12} sm={6}>
            <Card><Statistic title="Job quét" value={stats.jobs} prefix={<ThunderboltOutlined />} /></Card>
          </Col>
          <Col xs={12} sm={6}>
            <Card>
              <Statistic
                title="Free/Pro/Biz"
                value={`${stats.tierBreakdown?.free || 0}/${stats.tierBreakdown?.pro || 0}/${stats.tierBreakdown?.business || 0}`}
                prefix={<KeyOutlined />}
              />
            </Card>
          </Col>
        </Row>
      )}

      <Tabs items={[
        { key: 'analytics', label: 'Analytics', children: <AnalyticsTab /> },
        { key: 'revenue', label: 'Doanh thu', children: <RevenueTab /> },
        { key: 'users', label: 'Người dùng', children: <UsersTab /> },
        { key: 'keys', label: 'API Key', children: <ApiKeysTab /> },
        { key: 'plans', label: 'Gói dịch vụ', children: <PlansTab /> },
        { key: 'sepay', label: 'SePay', children: <SePayTab /> },
      ]} />
    </div>
  );
}
