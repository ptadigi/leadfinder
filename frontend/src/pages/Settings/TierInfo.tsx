import { Card, Tag, Descriptions } from 'antd';
import { CrownOutlined } from '@ant-design/icons';
import { useAuth } from '../../contexts/AuthContext';
import { TIER_LABELS } from '../../config/constants';

const tierColors: Record<string, string> = {
  free: 'default',
  pro: 'blue',
  business: 'gold',
  admin: 'red',
};

export default function TierInfo() {
  const { profile } = useAuth();
  const tier = profile?.tier || 'free';

  return (
    <Card title={<><CrownOutlined /> Gói hiện tại</>} style={{ marginBottom: 24 }}>
      <Descriptions column={1}>
        <Descriptions.Item label="Gói">
          <Tag color={tierColors[tier]}>{TIER_LABELS[tier] || tier}</Tag>
        </Descriptions.Item>
      </Descriptions>
    </Card>
  );
}
