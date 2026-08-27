import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Alert, Button, Divider, Form, Input } from 'antd';
import { GoogleOutlined, LockOutlined, MailOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { useAuth } from '../contexts/AuthContext';

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export default function Login() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { signIn, signInWithGoogle } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (values: { email: string; password: string }) => {
    setLoading(true);
    setError('');
    try {
      await signIn(values.email, values.password);
      navigate('/dashboard');
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Đăng nhập thất bại'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="login-shell" aria-label="Đăng nhập Lead Hunter">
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
            <h2>Chào mừng trở lại</h2>
            <p>Đăng nhập để tiếp tục sử dụng Lead Hunter</p>
          </div>

          <nav className="login-switcher" aria-label="Chuyển chế độ tài khoản">
            <span className="login-switcher-active">Đăng nhập</span>
            <Link to="/register">Tạo tài khoản</Link>
          </nav>

          {error && <Alert message={error} type="error" showIcon className="login-alert" />}

          <Form onFinish={handleSubmit} layout="vertical" size="large" requiredMark={false} className="login-form">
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
              rules={[{ required: true, message: 'Nhập mật khẩu' }]}
            >
              <Input.Password
                prefix={<LockOutlined />}
                placeholder="Nhập mật khẩu"
                autoComplete="current-password"
              />
            </Form.Item>

            <div className="login-form-meta">
              <Link to="/forgot-password">Quên mật khẩu?</Link>
            </div>

            <Button type="primary" htmlType="submit" block loading={loading} className="login-submit">
              Đăng nhập
            </Button>
          </Form>

          <Divider className="login-divider">HOẶC</Divider>

          <Button icon={<GoogleOutlined />} block size="large" onClick={signInWithGoogle} className="login-google">
            Đăng nhập bằng Google
          </Button>
        </div>
      </main>
    </section>
  );
}
