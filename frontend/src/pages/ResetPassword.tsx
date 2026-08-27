import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Card, Form, Input, Button, Alert, theme } from 'antd';
import { LockOutlined } from '@ant-design/icons';
import { useAuth } from '../contexts/AuthContext';

export default function ResetPassword() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const { updatePassword } = useAuth();
  const navigate = useNavigate();
  const { token } = theme.useToken();

  const handleSubmit = async (values: { password: string }) => {
    setLoading(true);
    setError('');
    try {
      await updatePassword(values.password);
      setSuccess('Mật khẩu đã được đặt lại! Đang chuyển hướng...');
      setTimeout(() => navigate('/dashboard'), 1500);
    } catch (err: any) {
      setError(err.message || 'Không thể đặt lại mật khẩu');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card style={{ borderRadius: 12 }}>
      <h2 style={{ textAlign: 'center', marginBottom: 4, color: token.colorText }}>Đặt lại mật khẩu</h2>
      <p style={{ textAlign: 'center', color: token.colorTextSecondary, marginBottom: 24 }}>
        Nhập mật khẩu mới của bạn
      </p>

      {error && <Alert message={error} type="error" showIcon style={{ marginBottom: 16 }} />}
      {success && <Alert message={success} type="success" showIcon style={{ marginBottom: 16 }} />}

      <Form onFinish={handleSubmit} layout="vertical" size="large">
        <Form.Item name="password" rules={[{ required: true, message: 'Nhập mật khẩu mới' }, { min: 6, message: 'Tối thiểu 6 ký tự' }]}>
          <Input.Password prefix={<LockOutlined />} placeholder="Mật khẩu mới" />
        </Form.Item>
        <Form.Item name="confirm" dependencies={['password']} rules={[
          { required: true, message: 'Xác nhận mật khẩu' },
          ({ getFieldValue }) => ({
            validator(_, value) {
              if (!value || getFieldValue('password') === value) return Promise.resolve();
              return Promise.reject(new Error('Mật khẩu không khớp'));
            },
          }),
        ]}>
          <Input.Password prefix={<LockOutlined />} placeholder="Xác nhận mật khẩu" />
        </Form.Item>
        <Button type="primary" htmlType="submit" block loading={loading}>
          Đặt lại mật khẩu
        </Button>
      </Form>
    </Card>
  );
}
