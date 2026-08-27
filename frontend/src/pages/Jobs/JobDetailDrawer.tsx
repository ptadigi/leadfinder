import { useMemo } from 'react';
import { Alert, Button, Card, Drawer, Empty, Progress, Space, Spin, Statistic, Table, Tag, Tooltip, Typography, message } from 'antd';
import { EnvironmentOutlined, GlobalOutlined, MailOutlined, PhoneOutlined, ReloadOutlined, StarFilled } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getJob, retryCoverageTask, retryFailedCoverageTasks, retryJob, skipCoverageTask } from '../../api/jobs';
import StatusBadge from '../../components/StatusBadge';
import type { ScrapeJob } from '../../types/job';
import type { Lead } from '../../types/lead';
import { formatDate, formatRelativeTime, truncate } from '../../utils/format';
import { normalizeEmailList } from '../../utils/email';

interface Props {
  job: ScrapeJob | null;
  open: boolean;
  onClose: () => void;
}

export default function JobDetailDrawer({ job, open, onClose }: Props) {
  const queryClient = useQueryClient();
  const retryMut = useMutation({
    mutationFn: retryJob,
    onSuccess: (result) => {
      message.success(result.message || 'Job đã được đưa lại hàng đợi');
      queryClient.invalidateQueries({ queryKey: ['jobs'] });
      queryClient.invalidateQueries({ queryKey: ['job-detail', job?.id] });
    },
  });
  const refreshDetail = () => {
    queryClient.invalidateQueries({ queryKey: ['jobs'] });
    queryClient.invalidateQueries({ queryKey: ['job-detail', job?.id] });
  };
  const retryTaskMut = useMutation({ mutationFn: ({ jobId, taskId }: { jobId: string; taskId: string }) => retryCoverageTask(jobId, taskId), onSuccess: (result) => { message.success(result.message); refreshDetail(); } });
  const skipTaskMut = useMutation({ mutationFn: ({ jobId, taskId }: { jobId: string; taskId: string }) => skipCoverageTask(jobId, taskId), onSuccess: (result) => { message.success(result.message); refreshDetail(); } });
  const retryFailedTasksMut = useMutation({ mutationFn: retryFailedCoverageTasks, onSuccess: (result) => { message.success(result.message); refreshDetail(); } });
  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['job-detail', job?.id],
    queryFn: () => getJob(job!.id),
    enabled: open && !!job?.id,
    refetchInterval: (query) => {
      const status = query.state.data?.job.status || job?.status;
      return status === 'running' || status === 'pending' || status === 'paused' ? 2000 : false;
    },
  });

  const currentJob = data?.job || job;
  const leads = data?.leads || [];
  const coverage = data?.coverage;
  const cleaning = data?.cleaning || [];
  const latestCleaning = cleaning[0];
  const progressText = currentJob ? `${currentJob.leads_found || currentJob.total_found || leads.length}/${currentJob.limit_count}` : '0/0';
  const progressPercent = currentJob?.limit_count
    ? Math.min(100, Math.round(((currentJob.leads_found || currentJob.total_found || leads.length) / currentJob.limit_count) * 100))
    : 0;

  const coverageColumns = useMemo(() => [
    {
      title: 'Nhánh tìm kiếm',
      dataIndex: 'location',
      key: 'location',
      width: 280,
      render: (location: string, record: any) => (
        <Space direction="vertical" size={0}>
          <Typography.Text strong>{record.keyword || currentJob?.keyword}</Typography.Text>
          <Typography.Text>{location}</Typography.Text>
          <Typography.Text type="secondary">{record.source || 'exact'} · ưu tiên {record.priority}</Typography.Text>
        </Space>
      ),
    },
    { title: 'Trạng thái', dataIndex: 'status', key: 'status', width: 110, render: (status: string) => <Tag color={status === 'completed' ? 'green' : status === 'running' ? 'processing' : status === 'failed' ? 'red' : 'default'}>{status}</Tag> },
    { title: 'Raw', dataIndex: 'raw_count', key: 'raw_count', width: 80 },
    { title: 'Unique', dataIndex: 'unique_count', key: 'unique_count', width: 90 },
    { title: 'Trùng', dataIndex: 'duplicate_count', key: 'duplicate_count', width: 90 },
    { title: 'Có SĐT', dataIndex: 'with_phone', key: 'with_phone', width: 90 },
    { title: 'Có email', dataIndex: 'with_email', key: 'with_email', width: 90 },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 150,
      render: (_: unknown, record: any) => (
        <Space>
          {['failed', 'skipped', 'running'].includes(record.status) ? (
            <Button size="small" icon={<ReloadOutlined />} loading={retryTaskMut.isPending} onClick={() => currentJob && retryTaskMut.mutate({ jobId: currentJob.id, taskId: record.id })}>Retry</Button>
          ) : null}
          {['pending', 'failed', 'running'].includes(record.status) ? (
            <Button size="small" danger loading={skipTaskMut.isPending} onClick={() => currentJob && skipTaskMut.mutate({ jobId: currentJob.id, taskId: record.id })}>Bỏ qua</Button>
          ) : null}
        </Space>
      ),
    },
  ], [currentJob, retryTaskMut, skipTaskMut]);

  const reportColumns = useMemo(() => [
    {
      title: 'Tên',
      dataIndex: 'name',
      key: 'name',
      width: 220,
      render: (name: string) => <Typography.Text strong>{truncate(name, 42)}</Typography.Text>,
    },
    { title: 'Task', dataIndex: 'total', key: 'total', width: 70 },
    { title: 'Unique', dataIndex: 'unique_count', key: 'unique_count', width: 80 },
    { title: 'Trùng', dataIndex: 'duplicate_rate', key: 'duplicate_rate', width: 90, render: (value: number) => `${value || 0}%` },
    { title: 'Có SĐT', dataIndex: 'phone_rate', key: 'phone_rate', width: 90, render: (value: number) => `${value || 0}%` },
  ], []);

  const columns = useMemo(() => [
    {
      title: 'Lead',
      dataIndex: 'name',
      key: 'name',
      width: 240,
      sorter: (a: Lead, b: Lead) => (a.name || '').localeCompare(b.name || ''),
      render: (name: string, record: Lead) => (
        <Space direction="vertical" size={2}>
          <Typography.Text strong>{truncate(name, 36)}</Typography.Text>
          {record.category ? <Typography.Text type="secondary">{truncate(record.category, 32)}</Typography.Text> : null}
        </Space>
      ),
    },
    {
      title: 'SĐT',
      dataIndex: 'phone',
      key: 'phone',
      width: 150,
      sorter: (a: Lead, b: Lead) => (a.phone || '').localeCompare(b.phone || ''),
      render: (phone: string | null) => phone ? <Space><PhoneOutlined style={{ color: '#52c41a' }} />{phone}</Space> : '-',
    },
    {
      title: 'Email',
      dataIndex: 'email',
      key: 'email',
      width: 240,
      sorter: (a: Lead, b: Lead) => (a.email || '').localeCompare(b.email || ''),
      render: (email: string | null) => {
        const emails = email ? normalizeEmailList(email, 2) : [];
        if (!emails.length) return '-';
        return (
          <Tooltip title={emails.join(', ')}>
            <Space direction="vertical" size={2}>
              {emails.map((item) => <Space key={item}><MailOutlined style={{ color: '#1890ff' }} />{truncate(item, 30)}</Space>)}
            </Space>
          </Tooltip>
        );
      },
    },
    {
      title: 'Địa chỉ',
      dataIndex: 'address',
      key: 'address',
      width: 300,
      sorter: (a: Lead, b: Lead) => (a.address || '').localeCompare(b.address || ''),
      render: (address: string | null, record: Lead) => {
        if (!address) return '-';
        const mapsUrl = record.latitude && record.longitude
          ? `https://www.google.com/maps?q=${record.latitude},${record.longitude}`
          : `https://www.google.com/maps/search/${encodeURIComponent((record.name || '') + ' ' + address)}`;
        return <a href={mapsUrl} target="_blank" rel="noopener noreferrer"><EnvironmentOutlined /> {truncate(address, 42)}</a>;
      },
    },
    {
      title: 'Đánh giá',
      dataIndex: 'rating',
      key: 'rating',
      width: 120,
      sorter: (a: Lead, b: Lead) => (a.rating || 0) - (b.rating || 0),
      render: (rating: number | null) => rating ? <Space><StarFilled style={{ color: '#faad14' }} />{rating.toFixed(1)}</Space> : '-',
    },
    {
      title: 'Web',
      dataIndex: 'website',
      key: 'website',
      width: 80,
      render: (website: string | null) => website ? <a href={website} target="_blank" rel="noopener noreferrer"><GlobalOutlined /></a> : '-',
    },
    {
      title: 'Ngày tạo',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 160,
      sorter: (a: Lead, b: Lead) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
      render: (date: string) => formatDate(date),
    },
  ], []);

  return (
    <Drawer
      title={currentJob ? `Job: ${currentJob.keyword}` : 'Chi tiết job'}
      open={open}
      onClose={onClose}
      size="large"
      destroyOnHidden
    >
      {!currentJob ? (
        <Empty description="Chưa chọn job" />
      ) : (
        <Spin spinning={isLoading}>
          <Space direction="vertical" size={20} style={{ width: '100%' }}>
            <Space wrap size={16}>
              <Statistic title="Từ khóa" value={currentJob.keyword} />
              <Statistic title="Địa điểm" value={currentJob.location} />
              <Statistic title="Tiến độ" value={progressText} />
              <Statistic title="Leads realtime" value={leads.length} />
            </Space>

            <Space wrap size={12}>
              <StatusBadge status={currentJob.status} />
              {['interrupted', 'failed', 'cancelled'].includes(currentJob.status) ? (
                <Button size="small" type="primary" icon={<ReloadOutlined />} loading={retryMut.isPending} onClick={() => retryMut.mutate(currentJob.id)}>
                  Chạy tiếp
                </Button>
              ) : null}
              <Tag color="blue">Concurrency: {currentJob.concurrency || '-'}</Tag>
              <Tag>Worker: {currentJob.worker_id || 'chưa claim'}</Tag>
              <Tag>Created: {formatRelativeTime(currentJob.created_at)}</Tag>
              {isFetching ? <Tag color="processing">Đang cập nhật realtime...</Tag> : null}
            </Space>

            <Progress percent={progressPercent} status={currentJob.status === 'failed' ? 'exception' : currentJob.status === 'completed' ? 'success' : 'active'} />

            {coverage && coverage.summary.total > 0 ? (
              <Card size="small" title="Độ phủ tìm kiếm">
                <Space direction="vertical" size={12} style={{ width: '100%' }}>
                  <Space wrap size={16}>
                    <Statistic title="Nhánh đã tạo" value={coverage.summary.total || 0} />
                    <Statistic title="Hoàn tất" value={coverage.summary.completed || 0} />
                    <Statistic title="Lead unique" value={coverage.summary.unique_count || 0} />
                    <Statistic title="Bị trùng" value={coverage.summary.duplicate_count || 0} />
                    <Statistic title="Có SĐT" value={coverage.summary.with_phone || 0} />
                    <Statistic title="Thiếu target" value={coverage.report?.targetGap || 0} />
                  </Space>
                  {(coverage.summary.failed || coverage.summary.skipped) ? (
                    <Button size="small" icon={<ReloadOutlined />} loading={retryFailedTasksMut.isPending} onClick={() => currentJob && retryFailedTasksMut.mutate(currentJob.id)}>
                      Retry tất cả task lỗi
                    </Button>
                  ) : null}
                  {coverage.report?.insights?.length ? (
                    <Alert
                      type={coverage.report.targetGap > 0 ? 'warning' : 'success'}
                      showIcon
                      message="Nhận định coverage"
                      description={coverage.report.insights.join(' ')}
                    />
                  ) : null}
                  <Space wrap align="start" size={12} style={{ width: '100%' }}>
                    <Card size="small" title="Hiệu quả theo từ khóa" style={{ flex: '1 1 360px' }} styles={{ body: { padding: 8 } }}>
                      <Table
                        columns={reportColumns}
                        dataSource={coverage.report?.byKeyword || []}
                        rowKey="name"
                        size="small"
                        pagination={false}
                        scroll={{ x: 540 }}
                      />
                    </Card>
                    <Card size="small" title="Hiệu quả theo khu vực" style={{ flex: '1 1 360px' }} styles={{ body: { padding: 8 } }}>
                      <Table
                        columns={reportColumns}
                        dataSource={coverage.report?.byLocation || []}
                        rowKey="name"
                        size="small"
                        pagination={false}
                        scroll={{ x: 540 }}
                      />
                    </Card>
                  </Space>
                  <Table
                    columns={coverageColumns}
                    dataSource={coverage.tasks}
                    rowKey="id"
                    size="small"
                    pagination={{ pageSize: 5 }}
                    scroll={{ x: 860 }}
                  />
                </Space>
              </Card>
            ) : null}

            {latestCleaning ? (
              <Card size="small" title="Làm sạch dữ liệu">
                <Space wrap size={16}>
                  <Tag color={latestCleaning.status === 'completed' ? 'green' : latestCleaning.status === 'running' ? 'processing' : latestCleaning.status === 'failed' ? 'red' : 'default'}>
                    {latestCleaning.status === 'completed' ? 'Đã làm sạch' : latestCleaning.status === 'running' ? 'Đang làm sạch' : latestCleaning.status === 'failed' ? 'Lỗi làm sạch' : 'Chờ làm sạch'}
                  </Tag>
                  <Statistic title="Lead quét" value={latestCleaning.result_summary?.scanned || 0} />
                  <Statistic title="Lead cập nhật" value={latestCleaning.result_summary?.updated || 0} />
                  <Statistic title="Trùng đã gộp" value={latestCleaning.result_summary?.duplicatesMerged || 0} />
                  <Statistic title="Thumbnail lỗi" value={latestCleaning.result_summary?.badThumbnails || 0} />
                </Space>
                {latestCleaning.error_message ? <Typography.Text type="danger">{latestCleaning.error_message}</Typography.Text> : null}
              </Card>
            ) : null}

            {currentJob.error_message ? (
              <Typography.Text type="danger">Lỗi: {currentJob.error_message}</Typography.Text>
            ) : null}

            <Table
              columns={columns}
              dataSource={leads}
              rowKey="id"
              pagination={{ pageSize: 10, showSizeChanger: true }}
              scroll={{ x: 1300, y: 480 }}
              size="small"
              locale={{ emptyText: 'Chưa có lead nào cho job này' }}
            />
          </Space>
        </Spin>
      )}
    </Drawer>
  );
}
