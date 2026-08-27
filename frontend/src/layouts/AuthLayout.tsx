import { Navigate, Outlet } from 'react-router';
import { Layout } from 'antd';
import { useAuth } from '../contexts/AuthContext';
import LoadingScreen from '../components/LoadingScreen';

export default function AuthLayout() {
  const { session, loading } = useAuth();

  if (loading) return <LoadingScreen />;
  if (session) return <Navigate to="/dashboard" replace />;

  return (
    <Layout className="auth-layout">
      <div className="auth-bg-grid" aria-hidden="true" />
      <div className="auth-bg-glow auth-bg-glow-red" aria-hidden="true" />
      <div className="auth-bg-glow auth-bg-glow-ink" aria-hidden="true" />

      <div className="auth-page-shell">
        <Outlet />
      </div>
    </Layout>
  );
}
