import { useState, useEffect } from 'react';
import { Row, Col, Spin, message } from 'antd';
import { getPlans } from '../../api/plans';
import { createPayment } from '../../api/payment';
import type { Plans } from '../../types/plan';
import PageHeader from '../../components/PageHeader';
import PlanCard from './PlanCard';

export default function Pricing() {
  const [plans, setPlans] = useState<Plans | null>(null);
  const [loading, setLoading] = useState(true);
  const [upgrading, setUpgrading] = useState('');

  useEffect(() => {
    getPlans().then(p => { setPlans(p); setLoading(false); }).catch(() => setLoading(false));
  }, []);

  const handleUpgrade = async (planKey: string) => {
    setUpgrading(planKey);
    try {
      const result = await createPayment(planKey);
      // Redirect to SePay checkout
      if (result.checkoutURL) {
        const form = document.createElement('form');
        form.method = 'POST';
        form.action = result.checkoutURL;
        for (const [key, value] of Object.entries(result.formFields || {})) {
          const input = document.createElement('input');
          input.type = 'hidden';
          input.name = key;
          input.value = String(value);
          form.appendChild(input);
        }
        document.body.appendChild(form);
        form.submit();
      }
    } catch (err: any) {
      message.error(err.message || 'Lỗi tạo thanh toán');
    } finally {
      setUpgrading('');
    }
  };

  if (loading) return <Spin style={{ display: 'block', margin: '40px auto' }} />;

  const planOrder = ['free', 'pro', 'business'];

  return (
    <div>
      <PageHeader title="Bảng giá" description="Chọn gói phù hợp với nhu cầu của bạn" />
      <Row gutter={[24, 24]} justify="center">
        {planOrder.map(key => plans?.[key] ? (
          <Col xs={24} sm={12} md={8} key={key}>
            <PlanCard
              planKey={key}
              plan={plans[key]}
              onUpgrade={handleUpgrade}
              loading={upgrading === key}
            />
          </Col>
        ) : null)}
      </Row>
    </div>
  );
}
