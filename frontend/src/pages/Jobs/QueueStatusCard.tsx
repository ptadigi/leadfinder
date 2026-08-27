import { Alert, Card, Space, Statistic, Tag, Typography } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { getQueueStatus } from '../../api/jobs';
import { formatRelativeTime } from '../../utils/format';

export default function QueueStatusCard() {
  const { data, isLoading } = useQuery({
    queryKey: ['queue-status'],
    queryFn: getQueueStatus,
    refetchInterval: 5000,
  });

  const hasWorker = (data?.workers.online || 0) > 0;
  const hasQueued = (data?.queue.queued || 0) > 0;
  const hasStale = (data?.queue.stale || 0) > 0 || (data?.tasks.expiredLeases || 0) > 0;

  return (
    <Card size="small" loading={isLoading} style={{ marginBottom: 16 }}>
      <Space direction="vertical" size={12} style={{ width: '100%' }}>
        <Space wrap size={18}>
          <Statistic title="Worker online" value={data?.workers.online || 0} />
          <Statistic title="Job đang chờ" value={data?.queue.queued || 0} />
          <Statistic title="Job đang chạy" value={data?.queue.running || 0} />
          <Statistic title="Job stale" value={data?.queue.stale || 0} />
          <Statistic title="Task pending" value={data?.tasks.pending || 0} />
          <Statistic title="Task hết lease" value={data?.tasks.expiredLeases || 0} />
        </Space>

        <Space wrap>
          <Tag color={hasWorker ? 'green' : 'red'}>{hasWorker ? 'Worker sẵn sàng' : 'Chưa thấy worker online'}</Tag>
          <Tag>Version yêu cầu: {data?.workers.expectedVersion || 'coverage-v1'}</Tag>
          {data?.workers.ids?.slice(0, 3).map((id) => <Tag key={id} color="blue">{id}</Tag>)}
        </Space>

        {data?.workers.rows?.length ? (
          <Space direction="vertical" size={4}>
            {data.workers.rows.slice(0, 3).map((worker) => (
              <Typography.Text key={worker.worker_id} type="secondary">
                {worker.worker_id} · {worker.version} · {worker.active_jobs}/{worker.max_concurrent} job · {worker.browser_slots} slot · {worker.has_available_slot ? 'còn slot' : 'hết slot'} · {formatRelativeTime(worker.last_seen_at)}
              </Typography.Text>
            ))}
          </Space>
        ) : null}

        {!hasWorker && hasQueued ? (
          <Alert type="warning" showIcon message="Có job đang chờ nhưng chưa thấy worker online. Hãy chạy npm run worker hoặc restart PM2." />
        ) : null}
        {hasStale ? (
          <Alert type="error" showIcon message="Có job/task stale. Nên chạy repair hoặc restart worker để tránh kẹt queue." />
        ) : null}
        {!hasQueued && !data?.queue.running ? (
          <Typography.Text type="secondary">Queue đang rảnh. Khi tạo job mới, worker coverage-v1 sẽ claim từ trạng thái Đang xếp hàng.</Typography.Text>
        ) : null}
      </Space>
    </Card>
  );
}
