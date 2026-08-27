import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Alert, Button, Divider, Form, Input } from 'antd';
import { GoogleOutlined, LockOutlined, MailOutlined, ThunderboltOutlined, UserOutlined } from '@ant-design/icons';
import { useAuth } from '../contexts/AuthContext';

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export default function Register() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const { signUp, signInWithGoogle } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (values: { name: string; email: string; password: string }) => {
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      const { needsConfirmation } = await signUp(values.email, values.password, values.name);
      if (needsConfirmation) {
        setSuccess('Đăng ký thành công! Vui lòng kiểm tra email để xác nhận tài khoản.');
      } else {
        navigate('/dashboard');
      }
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Đăng ký thất bại'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="login-shell" aria-label="Tạo tài khoản Lead Hunter">
      <aside className="login-brand-panel">
        <div className="login-brand-mark">
          <span className="login-logo-box" aria-hidden="true">
            <ThunderboltOutlined />
          </span>
          <span className="login-brand-name">Lead Hunter</span>
        </div>

        <div className="login-brand-copy">
          <h1>Tìm kiếm khách hàng tiềm năng dễ dàng</h1>
          <p>
            Quét dữ liệu doanh nghiệp từ Google Maps, tự động trích xuất thông tin liên hệ,
            xuất Excel chuyên nghiệp.
          </p>
        </div>

        <dl className="login-metrics" aria-label="Chỉ số Lead Hunter">
          <div>
            <dt>10K+</dt>
            <dd>Leads đã quét</dd>
          </div>
          <div>
            <dt>99%</dt>
            <dd>Uptime</dd>
          </div>
          <div>
            <dt>5</dt>
            <dd>Tốc độ quét</dd>
          </div>
        </dl>
      </aside>

      <main className="login-form-panel">
        <div className="login-form-inner">
          <div className="login-heading">
            <h2>Tạo tài khoản</h2>
            <p>Bắt đầu sử dụng Lead Hunter miễn phí</p>
          </div>

          <nav className="login-switcher" aria-label="Chuyển chế độ tài khoản">
            <Link to="/login">Đăng nhập</Link>
            <span className="login-switcher-active">Tạo tài khoản</span>
          </nav>

          {error && <Alert message={error} type="error" showIcon className="login-alert" />}
          {success && <Alert message={success} type="success" showIcon className="login-alert" />}

          <Form onFinish={handleSubmit} layout="vertical" size="large" requiredMark={false} className="login-form">
            <Form.Item label="Họ và tên" name="name" rules={[{ required: true, message: 'Nhập tên' }]}>
              <Input prefix={<UserOutlined />} placeholder="Nguyễn Văn A" autoComplete="name" />
            </Form.Item>

            <Form.Item
              label="Email"
              name="email"
              rules={[
                { required: true, message: 'Nhập email' },
                { type: 'email', message: 'Email không hợp lệ' },
              ]}
            >
              <Input prefix={<MailOutlined />} placeholder="admin@leadhunter.com" autoComplete="email" />
            </Form.Item>

            <Form.Item
              label="Mật khẩu"
              name="password"
              rules={[
                { required: true, message: 'Nhập mật khẩu' },
                { min: 6, message: 'Tối thiểu 6 ký tự' },
              ]}
            >
              <Input.Password
                prefix={<LockOutlined />}
                placeholder="Tối thiểu 6 ký tự"
                autoComplete="new-password"
              />
            </Form.Item>

            <Button type="primary" htmlType="submit" block loading={loading} className="login-submit">
              Đăng ký
            </Button>
          </Form>

          <Divider className="login-divider">HOẶC</Divider>

          <Button icon={<GoogleOutlined />} block size="large" onClick={signInWithGoogle} className="login-google">
            Đăng ký bằng Google
          </Button>
        </div>
      </main>
    </section>
  );
}
