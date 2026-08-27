import { useEffect, useState } from 'react';
import { Alert, Button, Card, Col, Empty, Progress, Row, Select, Spin, Table, Tag, Typography } from 'antd';
import { AimOutlined, CheckCircleOutlined, ClockCircleOutlined, DownloadOutlined, FireOutlined } from '@ant-design/icons';
import { getAnalyticsOverview } from '../../api/stats';
import type { AnalyticsPayload, PerformanceRow, TrendBucket } from '../../types/analytics';
import { formatNumber } from '../../utils/format';
import { downloadBlob } from '../../utils/download';
import { csvDocument } from '../../utils/csv';

const rangeOptions = [
  { value: '7d', label: '7 ngày' },
  { value: '30d', label: '30 ngày' },
  { value: '90d', label: '90 ngày' },
] as const;

function MiniTrend({ data }: { data: TrendBucket[] }) {
  const max = Math.max(...data.map((item) => Math.max(item.leads, item.jobs)), 1);
  return (
    <div style={{ display: 'flex', alignItems: 'end', gap: 6, height: 120, paddingTop: 12 }}>
      {data.map((item) => {
        const leadHeight = Math.max((item.leads / max) * 100, item.leads ? 8 : 2);
        const jobHeight = Math.max((item.jobs / max) * 100, item.jobs ? 8 : 2);
        return (
          <div key={item.date} title={`${item.date}: ${item.leads} lead, ${item.jobs} job`} style={{ flex: 1, display: 'flex', alignItems: 'end', gap: 2 }}>
            <div style={{ width: '55%', height: `${leadHeight}%`, background: '#E53935', borderRadius: '6px 6px 0 0', opacity: item.leads ? 1 : 0.12 }} />
            <div style={{ width: '35%', height: `${jobHeight}%`, background: '#1677ff', borderRadius: '6px 6px 0 0', opacity: item.jobs ? 1 : 0.12 }} />
          </div>
        );
      })}
    </div>
  );
}

function DeltaText({ value, inverse = false }: { value: number; inverse?: boolean }) {
  const good = inverse ? value <= 0 : value >= 0;
  return <span style={{ color: good ? '#3f8600' : '#cf1322', fontSize: 12 }}>{value >= 0 ? '+' : ''}{value}% vs kỳ trước</span>;
}

function exportAnalyticsCsv(data: AnalyticsPayload) {
  // csvDocument handles RFC 4180 quoting + neutralizes spreadsheet formula
  // injection from scraped keyword/location values.
  const csv = csvDocument([
    ['section', 'name', 'value', 'extra'],
    ['overview', 'totalLeads', data.overview.totalLeads, ''],
    ['overview', 'contactRate', data.overview.contactRate, '%'],
    ['overview', 'completionRate', data.overview.completionRate, '%'],
    ['overview', 'failureRate', data.overview.failureRate, '%'],
    ...data.insights.map((item) => ['insight', item, '', '']),
    ...data.keywordPerformance.map((item) => ['keyword', item.keyword || '', item.total, `${item.contactRate}% contact`]),
    ...data.locationPerformance.map((item) => ['location', item.location || '', item.total, `${item.phoneRate}% phone`]),
    ...data.trend.map((item) => ['trend', item.date, item.leads, `${item.jobs} jobs`]),
  ]);
  downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `analytics-${data.range}.csv`);
}

function BreakdownTags({ data, color = 'blue' }: { data: Record<string, number>; color?: string }) {
  const entries = Object.entries(data).sort((a, b) => b[1] - a[1]);
  if (!entries.length) return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có dữ liệu" />;
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
      {entries.map(([key, value]) => <Tag key={key} color={color}>{key}: {formatNumber(value)}</Tag>)}
    </div>
  );
}

export default function AnalyticsPanel() {
  const [range, setRange] = useState<'7d' | '30d' | '90d'>('30d');
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    getAnalyticsOverview(range)
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [range]);

  if (loading) return <Spin style={{ display: 'block', margin: '32px auto' }} />;
  if (!data) return <Empty description="Không tải được analytics" />;

  const keywordColumns = [
    { title: 'Từ khóa', dataIndex: 'keyword', key: 'keyword', render: (v: string) => <Tag color="red">{v}</Tag> },
    { title: 'Lead', dataIndex: 'total', key: 'total', render: (v: number) => formatNumber(v) },
    { title: 'Liên hệ được', dataIndex: 'contactRate', key: 'contactRate', render: (v: number) => `${v}%` },
    { title: 'Hot', dataIndex: 'hot', key: 'hot', render: (v: number) => <Tag color="gold">{v}</Tag> },
    { title: 'Rating TB', dataIndex: 'avgRating', key: 'avgRating' },
  ];

  const locationColumns = [
    { title: 'Khu vực', dataIndex: 'location', key: 'location' },
    { title: 'Lead', dataIndex: 'total', key: 'total', render: (v: number) => formatNumber(v) },
    { title: 'SĐT', dataIndex: 'phoneRate', key: 'phoneRate', render: (v: number) => `${v}%` },
    { title: 'Email', dataIndex: 'emailRate', key: 'emailRate', render: (v: number) => `${v}%` },
    { title: 'Hot', dataIndex: 'hot', key: 'hot', render: (v: number) => <Tag color="gold">{v}</Tag> },
  ];

  return (
    <div style={{ marginTop: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Typography.Title level={5} style={{ margin: 0 }}>Analytics nâng cao</Typography.Title>
        <div style={{ display: 'flex', gap: 8 }}>
          <Button icon={<DownloadOutlined />} onClick={() => exportAnalyticsCsv(data)}>Export CSV</Button>
          <Select value={range} onChange={setRange} options={[...rangeOptions]} style={{ width: 120 }} />
        </div>
      </div>

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} md={8}>
          <Card title="Health score" size="small">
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
          <Card title="Gợi ý hành động" size="small">
            {data.insights.map((item) => <Alert key={item} message={item} type="info" showIcon style={{ marginBottom: 8 }} />)}
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} md={6}>
          <Card><Progress type="dashboard" percent={data.overview.contactRate} /><Typography.Text><AimOutlined /> Tỉ lệ lead liên hệ được</Typography.Text><br /><DeltaText value={data.comparison.contactRate.changePercent} /></Card>
        </Col>
        <Col xs={24} md={6}>
          <Card><Progress type="dashboard" percent={data.overview.completionRate} status="success" /><Typography.Text><CheckCircleOutlined /> Tỉ lệ job hoàn tất</Typography.Text><br /><DeltaText value={data.comparison.completionRate.changePercent} /></Card>
        </Col>
        <Col xs={24} md={6}>
          <Card><Progress type="dashboard" percent={data.overview.failureRate} status={data.overview.failureRate > 20 ? 'exception' : 'normal'} /><Typography.Text><FireOutlined /> Tỉ lệ lỗi job</Typography.Text><br /><DeltaText value={data.comparison.failureRate.changePercent} inverse /></Card>
        </Col>
        <Col xs={24} md={6}>
          <Card><Typography.Title level={2} style={{ margin: 0 }}>{data.overview.totalLeads}</Typography.Title><Typography.Text><ClockCircleOutlined /> Lead trong kỳ</Typography.Text><br /><DeltaText value={data.comparison.totalLeads.changePercent} /></Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} lg={14}>
          <Card title="Xu hướng lead/job" extra={<span><Tag color="red">Lead</Tag><Tag color="blue">Job</Tag></span>}>
            <MiniTrend data={data.trend} />
          </Card>
        </Col>
        <Col xs={24} lg={10}>
          <Card title="Chất lượng lead" style={{ marginBottom: 16 }}><BreakdownTags data={data.qualityBreakdown} color="gold" /></Card>
          <Card title="Loại số điện thoại"><BreakdownTags data={data.phoneTypeBreakdown} color="green" /></Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <Card title="Hiệu quả từ khóa" size="small">
            <Table<PerformanceRow> rowKey={(r) => r.keyword || ''} dataSource={data.keywordPerformance} columns={keywordColumns} size="small" pagination={{ pageSize: 8 }} />
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card title="Hiệu quả khu vực" size="small">
            <Table<PerformanceRow> rowKey={(r) => r.location || ''} dataSource={data.locationPerformance} columns={locationColumns} size="small" pagination={{ pageSize: 8 }} />
          </Card>
        </Col>
      </Row>
    </div>
  );
}
