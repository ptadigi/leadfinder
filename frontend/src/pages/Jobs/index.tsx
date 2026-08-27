import PageHeader from '../../components/PageHeader';
import JobTable from './JobTable';
import QueueStatusCard from './QueueStatusCard';

export default function Jobs() {
  return (
    <div>
      <PageHeader title="Lịch sử Jobs" description="Tự động làm mới mỗi 3 giây" />
      <QueueStatusCard />
      <JobTable />
    </div>
  );
}
