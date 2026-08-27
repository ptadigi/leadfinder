import type { ReactNode } from 'react';
import { Typography, Space, theme } from 'antd';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

interface PageHeaderProps {
  title: string;
  description?: string;
  extra?: ReactNode;
}

/**
 * Consistent page header with document title, description, and optional actions.
 */
export default function PageHeader({ title, description, extra }: PageHeaderProps) {
  useDocumentTitle(title);
  const { token } = theme.useToken();

  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }}>
      <div>
        <Typography.Title level={4} style={{ margin: 0 }}>{title}</Typography.Title>
        {description && (
          <Typography.Text style={{ color: token.colorTextSecondary, fontSize: 14 }}>
            {description}
          </Typography.Text>
        )}
      </div>
      {extra && <Space>{extra}</Space>}
    </div>
  );
}
