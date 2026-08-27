import { Card, Button, List, Tag, Typography, theme } from 'antd';
import { CheckOutlined, CrownOutlined } from '@ant-design/icons';
import type { PlanConfig } from '../../types/plan';
import { formatVND } from '../../utils/format';
import { useAuth } from '../../contexts/AuthContext';

interface Props {
  planKey: string;
  plan: PlanConfig;
  onUpgrade: (planKey: string) => void;
  loading: boolean;
}

export default function PlanCard({ planKey, plan, onUpgrade, loading }: Props) {
  const { profile } = useAuth();
  const { token } = theme.useToken();
  const isCurrentPlan = profile?.tier === planKey;
  const isFree = planKey === 'free';

  return (
    <Card
      hoverable={!isCurrentPlan}
      style={{
        borderColor: isCurrentPlan ? '#E53935' : token.colorBorder,
        borderWidth: isCurrentPlan ? 2 : 1,
        height: '100%',
      }}
    >
      <div style={{ textAlign: 'center', marginBottom: 24 }}>
        <Typography.Title level={4} style={{ margin: 0 }}>
          <CrownOutlined /> {plan.name}
        </Typography.Title>
        <Typography.Title level={2} style={{ margin: '8px 0', color: '#E53935' }}>
          {isFree ? 'Miễn phí' : `${formatVND(plan.price)}/tháng`}
        </Typography.Title>
        {isCurrentPlan && <Tag color="red">Gói hiện tại</Tag>}
      </div>

      <List
        size="small"
        dataSource={plan.features}
        renderItem={(feature) => (
          <List.Item style={{ border: 'none', padding: '4px 0' }}>
            <CheckOutlined style={{ color: '#52c41a', marginRight: 8 }} />
            {feature}
          </List.Item>
        )}
      />

      <div style={{ marginTop: 24 }}>
        {isCurrentPlan ? (
          <Button block disabled>Gói hiện tại</Button>
        ) : isFree ? null : (
          <Button type="primary" block loading={loading} onClick={() => onUpgrade(planKey)}>
            Nâng cấp
          </Button>
        )}
      </div>
    </Card>
  );
}
