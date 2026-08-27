import { Typography } from 'antd';
import PageHeader from '../../components/PageHeader';
import StatsCards from './StatsCards';
import KeywordTable from './KeywordTable';
import AnalyticsPanel from './AnalyticsPanel';

export default function Dashboard() {
  return (
    <div>
      <PageHeader title="Tổng quan" description="Tổng quan hoạt động thu thập lead" />
      <StatsCards />
      <Typography.Title level={5} style={{ marginBottom: 16 }}>
        Từ khóa đã quét
      </Typography.Title>
      <KeywordTable />
      <AnalyticsPanel />
    </div>
  );
}
