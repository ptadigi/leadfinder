import { useState, useEffect } from 'react';
import { Table, Select, message } from 'antd';
import { getAdminUsers, updateUserTier } from '../../api/admin';
import type { UserProfile } from '../../types/user';
import { formatDate } from '../../utils/format';

const tiers = ['free', 'pro', 'business', 'admin'];

export default function UsersTab() {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const res = await getAdminUsers();
      setUsers(res.data || []);
    } catch { /* ignore */ } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchUsers(); }, []);

  const handleTierChange = async (userId: string, tier: string) => {
    try {
      await updateUserTier(userId, tier);
      message.success('Cập nhật tier thành công');
      fetchUsers();
    } catch (err: any) {
      message.error(err.message || 'Lỗi');
    }
  };

  const columns = [
    { title: 'Email', dataIndex: 'email', key: 'email' },
    { title: 'Tên', dataIndex: 'name', key: 'name', render: (n: string) => n || '-' },
    {
      title: 'Tier',
      dataIndex: 'tier',
      key: 'tier',
      render: (tier: string, record: UserProfile) => (
        <Select
          value={tier}
          onChange={(val) => handleTierChange(record.id, val)}
          style={{ width: 120 }}
          options={tiers.map(t => ({ label: t.toUpperCase(), value: t }))}
          size="small"
        />
      ),
    },
    { title: 'Ngày tạo', dataIndex: 'created_at', key: 'created_at', render: (d: string) => formatDate(d) },
  ];

  return <Table columns={columns} dataSource={users} loading={loading} rowKey="id" pagination={{ pageSize: 20 }} size="small" />;
}
