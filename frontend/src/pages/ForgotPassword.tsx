import { useState } from 'react';
import { Link } from 'react-router';
import { Card, Form, Input, Button, Alert, theme } from 'antd';
import { MailOutlined } from '@ant-design/icons';
import { useAuth } from '../contexts/AuthContext';

export default function ForgotPassword() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const { resetPassword } = useAuth();
  const { token } = theme.useToken();

  const handleSubmit = async (values: { email: string }) => {
    setLoading(true);
    setError('');
    try {
      await resetPassword(values.email);
      setSuccess('Đã gửi email đặt lại mật khẩu! Kiểm tra hộp thư (cả Spam).');
    } catch (err: any) {
      setError(err.message || 'Không thể gửi email');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card style={{ borderRadius: 12 }}>
      <h2 style={{ textAlign: 'center', marginBottom: 4, color: token.colorText }}>Quên mật khẩu</h2>
      <p style={{ textAlign: 'center', color: token.colorTextSecondary, marginBottom: 24 }}>
        Nhập email để nhận liên kết đặt lại mật khẩu
      </p>

      {error && <Alert message={error} type="error" showIcon style={{ marginBottom: 16 }} />}
      {success && <Alert message={success} type="success" showIcon style={{ marginBottom: 16 }} />}

      <Form onFinish={handleSubmit} layout="vertical" size="large">
        <Form.Item name="email" rules={[{ required: true, message: 'Nhập email' }, { type: 'email' }]}>
          <Input prefix={<MailOutlined />} placeholder="Email" />
        </Form.Item>
        <Button type="primary" htmlType="submit" block loading={loading}>
          Gửi liên kết đặt lại
        </Button>
      </Form>

      <p style={{ textAlign: 'center', marginTop: 16, color: token.colorTextSecondary }}>
        <Link to="/login" style={{ color: '#E53935' }}>Quay lại đăng nhập</Link>
      </p>
    </Card>
  );
}
