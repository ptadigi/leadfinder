import { useState } from 'react';
import { Table, Button, Popconfirm, Progress, Space, Tag, message } from 'antd';
import {
  PauseCircleOutlined, PlayCircleOutlined,
  StopOutlined, DeleteOutlined, ReloadOutlined,
} from '@ant-design/icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useJobs } from '../../hooks/queries/useJobs';
import { pauseJob, resumeJob, stopJob, deleteJob, retryJob } from '../../api/jobs';
import StatusBadge from '../../components/StatusBadge';
import type { ScrapeJob } from '../../types/job';
import { formatRelativeTime } from '../../utils/format';
import JobDetailDrawer from './JobDetailDrawer';

export default function JobTable() {
  const { data, isLoading } = useJobs();
  const queryClient = useQueryClient();
  const [selectedJob, setSelectedJob] = useState<ScrapeJob | null>(null);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['jobs'] });

  const pauseMut = useMutation({ mutationFn: pauseJob, onSuccess: invalidate });
  const resumeMut = useMutation({ mutationFn: resumeJob, onSuccess: invalidate });
  const stopMut = useMutation({ mutationFn: stopJob, onSuccess: () => { invalidate(); message.success('Job đã dừng và xóa dữ liệu'); } });
  const retryMut = useMutation({ mutationFn: retryJob, onSuccess: (result) => { invalidate(); message.success(result.message || 'Job đã được đưa lại hàng đợi'); } });
  const deleteMut = useMutation({ mutationFn: deleteJob, onSuccess: () => { invalidate(); message.success('Job đã xóa vĩnh viễn'); } });

  const columns = [
    {
      title: 'Từ khóa',
      dataIndex: 'keyword',
      key: 'keyword',
      render: (text: string) => <strong>{text}</strong>,
    },
    {
      title: 'Địa điểm',
      dataIndex: 'location',
      key: 'location',
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      render: (status: ScrapeJob['status']) => <StatusBadge status={status} />,
    },
    {
      title: 'Tiến độ',
      key: 'progress',
      render: (_: any, record: ScrapeJob) => (
        <span>{record.leads_found || record.total_found || 0}/{record.limit_count}</span>
      ),
    },
    {
      title: 'Độ phủ',
      key: 'coverage',
      width: 190,
      render: (_: any, record: ScrapeJob) => {
        const summary = record.coverage_summary;
        if (!summary?.total) return <Tag>Chưa có</Tag>;
        const percent = Math.round(((summary.completed || 0) / summary.total) * 100);
        return (
          <Space direction="vertical" size={2} style={{ minWidth: 150 }}>
            <Progress percent={percent} size="small" showInfo={false} />
            <span>{summary.completed || 0}/{summary.total} nhánh · {summary.unique_count || 0} unique</span>
          </Space>
        );
      },
    },
    {
      title: 'Thời gian',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (date: string) => formatRelativeTime(date),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      render: (_: any, record: ScrapeJob) => (
        <Space>
          {record.status === 'running' && (
            <Button size="small" icon={<PauseCircleOutlined />} onClick={(event) => { event.stopPropagation(); pauseMut.mutate(record.id); }}>
              Tạm dừng
            </Button>
          )}
          {record.status === 'paused' && (
            <Button size="small" icon={<PlayCircleOutlined />} onClick={(event) => { event.stopPropagation(); resumeMut.mutate(record.id); }}>
              Tiếp tục
            </Button>
          )}
          {(record.status === 'running' || record.status === 'paused') && (
            <Popconfirm title="Dừng job và xóa dữ liệu?" onConfirm={() => stopMut.mutate(record.id)}>
              <Button size="small" danger icon={<StopOutlined />} onClick={(event) => event.stopPropagation()}>Dừng</Button>
            </Popconfirm>
          )}
          {['interrupted', 'failed', 'cancelled'].includes(record.status) && (
            <Button size="small" icon={<ReloadOutlined />} loading={retryMut.isPending} onClick={(event) => { event.stopPropagation(); retryMut.mutate(record.id); }}>
              Chạy tiếp
            </Button>
          )}
          {['completed', 'failed', 'cancelled', 'interrupted'].includes(record.status) && (
            <Popconfirm title="Xóa job vĩnh viễn?" onConfirm={() => deleteMut.mutate(record.id)}>
              <Button size="small" danger icon={<DeleteOutlined />} onClick={(event) => event.stopPropagation()}>Xóa</Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <>
    <Table
      columns={columns}
      dataSource={data?.data || []}
      loading={isLoading}
      rowKey="id"
      pagination={{ pageSize: 20, showSizeChanger: false }}
      scroll={{ x: 980 }}
      size="middle"
      onRow={(record) => ({
        onClick: () => setSelectedJob(record),
        style: { cursor: 'pointer' },
      })}
    />
    <JobDetailDrawer
      job={selectedJob}
      open={!!selectedJob}
      onClose={() => setSelectedJob(null)}
    />
    </>
  );
}
