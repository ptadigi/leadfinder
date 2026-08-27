import { useState, useEffect } from 'react';
import { Card, Table, Button, Input, Modal, message, Typography, Space } from 'antd';
import { PlusOutlined, DeleteOutlined, CopyOutlined, KeyOutlined } from '@ant-design/icons';
import { getApiKeys, createApiKey, deleteApiKey } from '../../api/keys';
import type { ApiKey } from '../../types/user';
import { formatDate } from '../../utils/format';

export default function ApiKeysTable() {
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [newKeyName, setNewKeyName] = useState('');
  const [newKey, setNewKey] = useState('');
  const [creating, setCreating] = useState(false);

  const fetchKeys = async () => {
    setLoading(true);
    try {
      const res = await getApiKeys();
      setKeys(res.data || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchKeys(); }, []);

  const handleCreate = async () => {
    if (!newKeyName.trim()) return;
    setCreating(true);
    try {
      const res = await createApiKey(newKeyName);
      setNewKey(res.data.key);
      message.success('Tạo API key thành công!');
      fetchKeys();
    } catch (err: any) {
      message.error(err.message || 'Lỗi tạo key');
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await deleteApiKey(id);
      message.success('Đã xóa API key');
      fetchKeys();
    } catch {
      message.error('Lỗi xóa key');
    }
  };

  const columns = [
    { title: 'Tên', dataIndex: 'name', key: 'name' },
    { title: 'Key prefix', dataIndex: 'key_prefix', key: 'key_prefix', render: (p: string) => <code>{p}...</code> },
    { title: 'Tier', dataIndex: 'tier', key: 'tier' },
    { title: 'Lần cuối dùng', dataIndex: 'last_used_at', key: 'last_used_at', render: (d: string) => formatDate(d) },
    { title: 'Ngày tạo', dataIndex: 'created_at', key: 'created_at', render: (d: string) => formatDate(d) },
    {
      title: '',
      key: 'actions',
      render: (_: any, record: ApiKey) => (
        <Button danger size="small" icon={<DeleteOutlined />} onClick={() => handleDelete(record.id)}>Xóa</Button>
      ),
    },
  ];

  return (
    <Card title={<><KeyOutlined /> API Keys</>} extra={
      <Button type="primary" icon={<PlusOutlined />} onClick={() => { setNewKeyName(''); setNewKey(''); setModalOpen(true); }}>
        Tạo key mới
      </Button>
    }>
      <Table columns={columns} dataSource={keys} loading={loading} rowKey="id" pagination={false} size="small" />

      <Modal
        open={modalOpen}
        title="Tạo API Key"
        onCancel={() => setModalOpen(false)}
        footer={newKey ? [
          <Button key="close" onClick={() => setModalOpen(false)}>
            Đóng
          </Button>
        ] : [
          <Button key="cancel" onClick={() => setModalOpen(false)}>Hủy</Button>,
          <Button key="create" type="primary" loading={creating} onClick={handleCreate}>Tạo</Button>,
        ]}
      >
        {newKey ? (
          <div>
            <Typography.Paragraph type="warning">
              Sao chép key này ngay! Nó sẽ không hiển thị lại.
            </Typography.Paragraph>
            <Space.Compact style={{ width: '100%' }}>
              <Input value={newKey} readOnly />
              <Button icon={<CopyOutlined />} onClick={() => { navigator.clipboard.writeText(newKey); message.success('Đã copy!'); }}>
                Copy
              </Button>
            </Space.Compact>
          </div>
        ) : (
          <Input placeholder="Tên key (VD: Production)" value={newKeyName} onChange={e => setNewKeyName(e.target.value)} />
        )}
      </Modal>
    </Card>
  );
}
