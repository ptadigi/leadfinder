import { Card, Descriptions, Input, Button, message, Avatar, Space } from 'antd';
import { UserOutlined, EditOutlined, SaveOutlined } from '@ant-design/icons';
import { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { updateProfile } from '../../api/profile';

export default function ProfileCard() {
  const { user, profile, refreshProfile } = useAuth();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(profile?.name || '');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);
    try {
      await updateProfile(user.id, { name });
      await refreshProfile();
      message.success('Cập nhật thành công!');
      setEditing(false);
    } catch {
      message.error('Lỗi cập nhật');
    } finally {
      setSaving(false);
    }
  };

  const avatarUrl = user?.user_metadata?.avatar_url;

  return (
    <Card title="Thông tin cá nhân" style={{ marginBottom: 24 }}>
      <Space align="start" size={24}>
        <Avatar size={64} src={avatarUrl} icon={!avatarUrl ? <UserOutlined /> : undefined} />
        <Descriptions column={1} style={{ flex: 1 }}>
          <Descriptions.Item label="Tên">
            {editing ? (
              <Space>
                <Input value={name} onChange={e => setName(e.target.value)} style={{ width: 200 }} />
                <Button type="primary" icon={<SaveOutlined />} loading={saving} onClick={handleSave}>Lưu</Button>
                <Button onClick={() => setEditing(false)}>Hủy</Button>
              </Space>
            ) : (
              <Space>
                <span>{profile?.name || 'Chưa đặt tên'}</span>
                <Button type="link" icon={<EditOutlined />} onClick={() => { setName(profile?.name || ''); setEditing(true); }}>Sửa</Button>
              </Space>
            )}
          </Descriptions.Item>
          <Descriptions.Item label="Email">{user?.email}</Descriptions.Item>
          <Descriptions.Item label="Ngày tham gia">
            {user?.created_at ? new Date(user.created_at).toLocaleDateString('vi-VN') : '-'}
          </Descriptions.Item>
        </Descriptions>
      </Space>
    </Card>
  );
}
