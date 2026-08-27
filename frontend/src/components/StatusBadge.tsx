import { Tag } from 'antd';
import {
  ClockCircleOutlined, SyncOutlined, PauseCircleOutlined,
  CheckCircleOutlined, CloseCircleOutlined, StopOutlined,
} from '@ant-design/icons';
import type { JobStatus } from '../types/job';

const statusMap: Record<JobStatus, { color: string; icon: React.ReactNode; label: string }> = {
  queued: { color: 'default', icon: <ClockCircleOutlined />, label: 'Đang xếp hàng' },
  pending: { color: 'default', icon: <ClockCircleOutlined />, label: 'Chờ' },
  running: { color: 'processing', icon: <SyncOutlined spin />, label: 'Đang chạy' },
  paused: { color: 'warning', icon: <PauseCircleOutlined />, label: 'Tạm dừng' },
  completed: { color: 'success', icon: <CheckCircleOutlined />, label: 'Hoàn thành' },
  failed: { color: 'error', icon: <CloseCircleOutlined />, label: 'Thất bại' },
  cancelled: { color: 'default', icon: <StopOutlined />, label: 'Đã hủy' },
  interrupted: { color: 'warning', icon: <StopOutlined />, label: 'Bị gián đoạn' },
};

export default function StatusBadge({ status }: { status: JobStatus }) {
  const s = statusMap[status] || statusMap.pending;
  return <Tag icon={s.icon} color={s.color}>{s.label}</Tag>;
}
