import { Empty } from 'antd';

interface Props {
  description?: string;
}

export default function EmptyState({ description = 'Không có dữ liệu' }: Props) {
  return (
    <div style={{ padding: 48, textAlign: 'center' }}>
      <Empty description={description} />
    </div>
  );
}
