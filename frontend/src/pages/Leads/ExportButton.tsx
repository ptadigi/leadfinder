import { useState } from 'react';
import type { Key } from 'react';
import { Button, Dropdown, message } from 'antd';
import { DownloadOutlined } from '@ant-design/icons';
import { exportLeads, exportSelectedLeads, type LeadsParams } from '../../api/leads';
import { downloadBlob } from '../../utils/download';

interface Props {
  selectedIds: Key[];
  filters: LeadsParams;
  viewLabel?: string;
}

export default function ExportButton({ selectedIds, filters, viewLabel }: Props) {
  const [loading, setLoading] = useState(false);

  const handleExport = async (mode: 'current' | 'selected' | 'all' | 'hot' | 'zalo' | 'review') => {
    setLoading(true);
    try {
      let blob: Blob;
      if (mode === 'selected' && selectedIds.length > 0) {
        blob = await exportSelectedLeads(selectedIds);
      } else if (mode === 'all') {
        blob = await exportLeads({});
      } else if (mode === 'hot') {
        blob = await exportLeads({ ...filters, qualityLabel: 'Hot Lead', preset: 'call' });
      } else if (mode === 'zalo') {
        blob = await exportLeads({ ...filters, hasPhone: true, phoneType: 'mobile', preset: 'zalo' });
      } else if (mode === 'review') {
        blob = await exportLeads({ ...filters, qualityLabel: 'Need Review', preset: 'review' });
      } else {
        blob = await exportLeads({ ...filters, preset: 'full' });
      }
      downloadBlob(blob, `leads_${mode}_${Date.now()}.xlsx`);
      message.success('Xuất file thành công!');
    } catch (err: any) {
      message.error(err.message || 'Lỗi xuất file');
    } finally {
      setLoading(false);
    }
  };

  const items = [
    { key: 'current', label: `Xuất view hiện tại${viewLabel ? ` (${viewLabel})` : ''}`, onClick: () => handleExport('current') },
    ...(selectedIds.length > 0 ? [{
      key: 'selected',
      label: `Xuất ${selectedIds.length} đã chọn`,
      onClick: () => handleExport('selected'),
    }] : []),
    { key: 'hot', label: 'Preset: Hot Lead Call List', onClick: () => handleExport('hot') },
    { key: 'zalo', label: 'Preset: Zalo Outreach List', onClick: () => handleExport('zalo') },
    { key: 'review', label: 'Preset: Need Review Cleanup', onClick: () => handleExport('review') },
    { key: 'all', label: 'Xuất tất cả dữ liệu', onClick: () => handleExport('all') },
  ];

  return (
    <Dropdown menu={{ items }} placement="bottomRight">
      <Button icon={<DownloadOutlined />} loading={loading}>
        Xuất Excel
      </Button>
    </Dropdown>
  );
}
