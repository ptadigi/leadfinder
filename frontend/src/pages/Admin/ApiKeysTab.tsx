import { useState, useEffect } from 'react';
import { Table } from 'antd';
import { getAdminKeys } from '../../api/admin';
import { formatDate } from '../../utils/format';

export default function ApiKeysTab() {
  const [keys, setKeys] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getAdminKeys()
      .then(res => setKeys(res.data || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const columns = [
    { title: 'Tên', dataIndex: 'name', key: 'name' },
    { title: 'Key prefix', dataIndex: 'key_prefix', key: 'key_prefix', render: (p: string) => <code>{p}...</code> },
    { title: 'Tier', dataIndex: 'tier', key: 'tier' },
    { title: 'User ID', dataIndex: 'user_id', key: 'user_id', ellipsis: true },
    { title: 'Ngày tạo', dataIndex: 'created_at', key: 'created_at', render: (d: string) => formatDate(d) },
  ];

  return <Table columns={columns} dataSource={keys} loading={loading} rowKey="id" pagination={{ pageSize: 20 }} size="small" />;
}
