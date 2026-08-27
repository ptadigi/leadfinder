import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router';
import AppLayout from './layouts/AppLayout';
import AuthLayout from './layouts/AuthLayout';
import ProtectedRoute from './components/ProtectedRoute';
import AdminRoute from './components/AdminRoute';
import LoadingScreen from './components/LoadingScreen';

// Lazy-loaded pages for code-splitting
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Leads = lazy(() => import('./pages/Leads'));
const Scrape = lazy(() => import('./pages/Scrape'));
const Jobs = lazy(() => import('./pages/Jobs'));
const Settings = lazy(() => import('./pages/Settings'));
const Pricing = lazy(() => import('./pages/Pricing'));
const PaymentResult = lazy(() => import('./pages/PaymentResult'));
const ApiDocs = lazy(() => import('./pages/ApiDocs'));
const Integrations = lazy(() => import('./pages/Integrations'));
const Admin = lazy(() => import('./pages/Admin'));
const AuditLogs = lazy(() => import('./pages/AuditLogs'));
const Landing = lazy(() => import('./pages/Landing'));
const SaaSLanding = lazy(() => import('./pages/SaaSLanding'));
const SeoLanding = lazy(() => import('./pages/SeoLanding'));

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<LoadingScreen />}>
        <Routes>
          {/* Public landing */}
          <Route path="/" element={import.meta.env.VITE_LANDING_MODE === 'saas' ? <SaaSLanding /> : <Landing />} />
          <Route path="/phan-mem-tim-khach-hang-google-maps" element={<SeoLanding />} />
          <Route path="/phan-mem-quet-google-maps" element={<SeoLanding />} />
          <Route path="/ung-dung-quet-google-map" element={<SeoLanding />} />
          <Route path="/quet-google-map-mien-phi" element={<SeoLanding />} />
          <Route path="/marketing-google-map" element={<SeoLanding />} />
          <Route path="/quet-doanh-nghiep" element={<SeoLanding />} />
          <Route path="/source-code-quet-google-maps" element={<SeoLanding />} />
          <Route path="/tim-khach-hang-google-maps-tphcm" element={<SeoLanding />} />
          <Route path="/tim-khach-hang-google-maps-ha-noi" element={<SeoLanding />} />
          <Route path="/source-code-tim-khach-hang-spa" element={<SeoLanding />} />
          <Route path="/source-code-tim-khach-hang-nha-khoa" element={<SeoLanding />} />
          <Route path="/phan-mem-tim-khach-hang-nha-hang" element={<SeoLanding />} />

          {/* Auth routes */}
          <Route element={<AuthLayout />}>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
          </Route>

          {/* Payment result is public so SePay can return guest buyers to Zalo access. */}
          <Route path="/payment-result" element={<PaymentResult />} />

          {/* Protected routes */}
          <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/leads" element={<Leads />} />
            <Route path="/scrape" element={<Scrape />} />
            <Route path="/jobs" element={<Jobs />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/pricing" element={<Pricing />} />
            <Route path="/api-docs" element={<ApiDocs />} />
            <Route path="/integrations" element={<Integrations />} />
            <Route path="/audit-logs" element={<AuditLogs />} />
            <Route path="/admin" element={<AdminRoute><Admin /></AdminRoute>} />
          </Route>

          {/* Redirects */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
