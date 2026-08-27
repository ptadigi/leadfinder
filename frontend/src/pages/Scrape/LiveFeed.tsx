import { Card, Timeline, Tag, Progress, Empty, Typography } from 'antd';
import {
  CheckCircleOutlined, InfoCircleOutlined, UserOutlined,
  ThunderboltOutlined, CloseCircleOutlined,
} from '@ant-design/icons';
import type { FeedEntry } from '../../hooks/useSSE';

interface Props {
  entries: FeedEntry[];
  status: string;
}

function getColor(type: string) {
  switch (type) {
    case 'start': return 'blue';
    case 'lead_found': return 'green';
    case 'complete': return 'green';
    case 'error': return 'red';
    default: return 'gray';
  }
}

function getIcon(type: string) {
  switch (type) {
    case 'start': return <ThunderboltOutlined />;
    case 'lead_found': return <UserOutlined />;
    case 'complete': return <CheckCircleOutlined />;
    case 'error': return <CloseCircleOutlined />;
    default: return <InfoCircleOutlined />;
  }
}

export default function LiveFeed({ entries, status }: Props) {
  const latestProgress = [...entries].reverse().find(e => e.progress)?.progress;

  return (
    <Card title="Live Feed" style={{ marginBottom: 24 }}>
      {latestProgress && status === 'running' && (
        <Progress
          percent={Math.round((latestProgress.current / latestProgress.total) * 100)}
          status="active"
          format={() => `${latestProgress.current}/${latestProgress.total}`}
          style={{ marginBottom: 16 }}
        />
      )}

      {entries.length === 0 ? (
        <Empty description="Chưa có dữ liệu. Bắt đầu quét để xem kết quả trực tiếp." />
      ) : (
        <div style={{ maxHeight: 500, overflowY: 'auto' }}>
          <Timeline
            items={entries.map((entry, i) => ({
              color: getColor(entry.type),
              dot: getIcon(entry.type),
              children: (
                <div key={i}>
                  {entry.type === 'start' && (
                    <Typography.Text>
                      <Tag color="blue">Bắt đầu</Tag> Quét <strong>{entry.keyword}</strong> tại <strong>{entry.location}</strong>
                    </Typography.Text>
                  )}
                  {entry.type === 'log' && (
                    <Typography.Text type="secondary">{entry.message}</Typography.Text>
                  )}
                  {entry.type === 'lead_found' && entry.lead && (
                    <div>
                      <Tag color="green">Lead</Tag>
                      <strong>{entry.lead.name}</strong>
                      {entry.lead.phone && <Tag style={{ marginLeft: 8 }}>{entry.lead.phone}</Tag>}
                      {entry.lead.email && <Tag color="blue" style={{ marginLeft: 4 }}>{entry.lead.email}</Tag>}
                    </div>
                  )}
                  {entry.type === 'complete' && (
                    <Typography.Text type="success">
                      <Tag color="green">Hoàn thành</Tag>
                      {entry.totalLeads} leads ({entry.withPhone} SĐT, {entry.withEmail} email)
                    </Typography.Text>
                  )}
                  {entry.type === 'error' && (
                    <Typography.Text type="danger">
                      <Tag color="red">Lỗi</Tag> {entry.message}
                    </Typography.Text>
                  )}
                </div>
              ),
            }))}
          />
        </div>
      )}
    </Card>
  );
}
