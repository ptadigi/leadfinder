import { useEffect, useState } from 'react';
import { Alert, Button, Card, Col, Empty, Progress, Row, Select, Spin, Table, Tag, Typography } from 'antd';
import { ApiOutlined, ClusterOutlined, DownloadOutlined, TeamOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { getAdminAnalytics } from '../../api/admin';
import type { AdminAnalyticsPayload, PerformanceRow } from '../../types/analytics';
import { formatNumber } from '../../utils/format';
import { downloadBlob } from '../../utils/download';
import { csvDocument } from '../../utils/csv';

const rangeOptions = [
  { value: '7d', label: '7 ngày' },
  { value: '30d', label: '30 ngày' },
  { value: '90d', label: '90 ngày' },
] as const;

function DeltaText({ value, inverse = false }: { value: number; inverse?: boolean }) {
  const good = inverse ? value <= 0 : value >= 0;
  return <span style={{ color: good ? '#3f8600' : '#cf1322', fontSize: 12 }}>{value >= 0 ? '+' : ''}{value}% vs kỳ trước</span>;
}

function exportAdminAnalyticsCsv(data: AdminAnalyticsPayload) {
  // csvDocument handles RFC 4180 quoting + neutralizes spreadsheet formula
  // injection from scraped keyword / user-supplied values.
  const csv = csvDocument([
    ['section', 'name', 'value', 'extra'],
    ['users', 'totalUsers', data.userOverview.totalUsers, ''],
    ['users', 'activeUsers', data.userOverview.activeUsers, `${data.userOverview.activationRate}% activation`],
    ['ops', 'runningJobs', data.overview.runningJobs, ''],
    ['ops', 'failureRate', data.overview.failureRate, '%'],
    ...data.insights.map((item) => ['insight', item, '', '']),
    ...data.topUsers.map((item) => ['user', item.email || item.userId, item.leads, `${item.jobs} jobs`]),
    ...data.keywordPerformance.map((item) => ['keyword', item.keyword || '', item.total, `${item.contactRate}% contact`]),
  ]);
  downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `admin-analytics-${data.range}.csv`);
}

function Breakdown({ data, color }: { data: Record<string, number>; color: string }) {
  const entries = Object.entries(data).sort((a, b) => b[1] - a[1]);
  if (!entries.length) return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có dữ liệu" />;
  return <>{entries.map(([k, v]) => <Tag key={k} color={color} style={{ marginBottom: 8 }}>{k}: {formatNumber(v)}</Tag>)}</>;
}

export default function AnalyticsTab() {
  const [range, setRange] = useState<'7d' | '30d' | '90d'>('30d');
  const [data, setData] = useState<AdminAnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    getAdminAnalytics(range)
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [range]);

  if (loading) return <Spin style={{ display: 'block', margin: '40px auto' }} />;
  if (!data) return <Empty description="Không tải được analytics admin" />;

  const topUserColumns = [
    { title: 'User', dataIndex: 'email', key: 'email', render: (v: string, r: any) => v || `${r.userId.slice(0, 8)}...` },
    { title: 'Tier', dataIndex: 'tier', key: 'tier', render: (v: string) => <Tag color={v === 'admin' ? 'red' : v === 'business' ? 'gold' : 'blue'}>{v}</Tag> },
    { title: 'Leads', dataIndex: 'leads', key: 'leads', render: (v: number) => formatNumber(v) },
    { title: 'Jobs', dataIndex: 'jobs', key: 'jobs', render: (v: number) => formatNumber(v) },
    { title: 'Lỗi', dataIndex: 'failedJobs', key: 'failedJobs', render: (v: number) => <Tag color={v ? 'red' : 'green'}>{v}</Tag> },
  ];

  const keywordColumns = [
    { title: 'Từ khóa', dataIndex: 'keyword', key: 'keyword', render: (v: string) => <Tag color="red">{v}</Tag> },
    { title: 'Lead', dataIndex: 'total', key: 'total', render: (v: number) => formatNumber(v) },
    { title: 'Liên hệ', dataIndex: 'contactRate', key: 'contactRate', render: (v: number) => `${v}%` },
    { title: 'Hot', dataIndex: 'hot', key: 'hot', render: (v: number) => <Tag color="gold">{v}</Tag> },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Typography.Title level={5} style={{ margin: 0 }}>Analytics vận hành</Typography.Title>
        <div style={{ display: 'flex', gap: 8 }}>
          <Button icon={<DownloadOutlined />} onClick={() => exportAdminAnalyticsCsv(data)}>Export CSV</Button>
          <Select value={range} onChange={setRange} options={[...rangeOptions]} style={{ width: 120 }} />
        </div>
      </div>

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} md={8}>
          <Card title="System health" size="small">
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <Progress type="dashboard" percent={data.health.score} status={data.health.score < 50 ? 'exception' : 'normal'} />
              <div>
                <Typography.Title level={4} style={{ margin: 0 }}>{data.health.label}</Typography.Title>
                {data.health.reasons.map((item) => <Typography.Text key={item} type="secondary" style={{ display: 'block' }}>{item}</Typography.Text>)}
              </div>
            </div>
          </Card>
        </Col>
        <Col xs={24} md={16}>
          <Card title="Gợi ý vận hành" size="small">
            {data.insights.map((item) => <Alert key={item} message={item} type={item.includes('lỗi') || item.includes('cao') ? 'warning' : 'info'} showIcon style={{ marginBottom: 8 }} />)}
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={12} md={6}><Card><Typography.Title level={3}>{formatNumber(data.userOverview.activeUsers)}</Typography.Title><Typography.Text><TeamOutlined /> Active users / {formatNumber(data.userOverview.totalUsers)}</Typography.Text></Card></Col>
        <Col xs={12} md={6}><Card><Progress type="dashboard" percent={data.userOverview.activationRate} /><Typography.Text><ClusterOutlined /> Activation rate</Typography.Text></Card></Col>
        <Col xs={12} md={6}><Card><Typography.Title level={3}>{formatNumber(data.overview.runningJobs)}</Typography.Title><Typography.Text><ThunderboltOutlined /> Job đang chạy/đợi</Typography.Text></Card></Col>
        <Col xs={12} md={6}><Card><Typography.Title level={3}>{formatNumber(data.userOverview.apiRequestsToday)}</Typography.Title><Typography.Text><ApiOutlined /> API requests hôm nay</Typography.Text></Card></Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} md={8}><Card title="Tier breakdown"><Breakdown data={data.userOverview.tierBreakdown} color="blue" /></Card></Col>
        <Col xs={24} md={8}><Card title="Job status"><Breakdown data={data.jobsByStatus} color="purple" /></Card></Col>
        <Col xs={24} md={8}><Card title="Lead quality"><Breakdown data={data.qualityBreakdown} color="gold" /></Card></Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} md={8}><Card><Progress percent={data.overview.contactRate} status="active" /><Typography.Text>Tỉ lệ lead liên hệ được</Typography.Text><br /><DeltaText value={data.comparison.contactRate.changePercent} /></Card></Col>
        <Col xs={24} md={8}><Card><Progress percent={data.overview.completionRate} status="success" /><Typography.Text>Tỉ lệ job hoàn tất</Typography.Text><br /><DeltaText value={data.comparison.completionRate.changePercent} /></Card></Col>
        <Col xs={24} md={8}><Card><Progress percent={data.overview.failureRate} status={data.overview.failureRate > 20 ? 'exception' : 'normal'} /><Typography.Text>Tỉ lệ job lỗi</Typography.Text><br /><DeltaText value={data.comparison.failureRate.changePercent} inverse /></Card></Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <Card title="Top user theo usage" size="small">
            <Table rowKey="userId" dataSource={data.topUsers} columns={topUserColumns} size="small" pagination={{ pageSize: 8 }} />
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card title="Top keyword toàn hệ thống" size="small">
            <Table<PerformanceRow> rowKey={(r) => r.keyword || ''} dataSource={data.keywordPerformance} columns={keywordColumns} size="small" pagination={{ pageSize: 8 }} />
          </Card>
        </Col>
      </Row>
    </div>
  );
}
