import { useSSE } from '../../hooks/useSSE';
import PageHeader from '../../components/PageHeader';
import ScrapeForm from './ScrapeForm';
import LiveFeed from './LiveFeed';

export default function Scrape() {
  const { entries, status, connect, reset } = useSSE();

  const handleJobCreated = (_jobId: string) => {
    reset();
    connect();
  };

  return (
    <div>
      <PageHeader title="Quét dữ liệu" description="Tạo job quét doanh nghiệp từ Google Maps" />
      <ScrapeForm onJobCreated={handleJobCreated} />
      <LiveFeed entries={entries} status={status} />
    </div>
  );
}
