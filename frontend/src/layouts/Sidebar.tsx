import { Link, useLocation } from 'react-router';
import { Menu } from 'antd';
import {
  DashboardOutlined, SearchOutlined, ThunderboltOutlined,
  HistoryOutlined, TeamOutlined, SettingOutlined,
  CrownOutlined, ApiOutlined, ControlOutlined, ApartmentOutlined, FileSearchOutlined,
} from '@ant-design/icons';
import { useAuth } from '../contexts/AuthContext';

const allItems = [
  { key: '/dashboard', icon: <DashboardOutlined />, label: 'Dashboard' },
  { key: '/scrape', icon: <SearchOutlined />, label: 'Quét dữ liệu' },
  { key: '/leads', icon: <TeamOutlined />, label: 'Leads' },
  { key: '/jobs', icon: <HistoryOutlined />, label: 'Jobs' },
  { key: '/integrations', icon: <ApartmentOutlined />, label: 'Integrations' },
  { key: '/pricing', icon: <CrownOutlined />, label: 'Bảng giá' },
  { key: '/settings', icon: <SettingOutlined />, label: 'Cài đặt' },
  { key: '/audit-logs', icon: <FileSearchOutlined />, label: 'Nhật ký' },
  { key: '/api-docs', icon: <ApiOutlined />, label: 'API Docs' },
];

const adminItem = { key: '/admin', icon: <ControlOutlined />, label: 'Admin' };

export default function Sidebar({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const location = useLocation();
  const { profile } = useAuth();

  const navItems = profile?.tier === 'admin' ? [...allItems, adminItem] : allItems;
  const items = navItems.map((item) => ({
    ...item,
    label: <Link to={item.key}>{item.label}</Link>,
  }));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{
        height: 64,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '0 16px',
        borderBottom: '1px solid rgba(255,255,255,0.06)',
      }}>
        {collapsed ? (
          <ThunderboltOutlined style={{ fontSize: 24, color: '#E53935' }} />
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ThunderboltOutlined style={{ fontSize: 22, color: '#E53935' }} />
            <span style={{ fontSize: 18, fontWeight: 700, color: '#E53935' }}>Lead Hunter</span>
          </div>
        )}
      </div>
      <Menu
        mode="inline"
        selectedKeys={[location.pathname]}
        items={items}
        onClick={() => onNavigate?.()}
        style={{ borderInlineEnd: 'none', flex: 1 }}
      />
    </div>
  );
}
