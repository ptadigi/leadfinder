import { useState, useEffect } from 'react';
import { Card, Form, InputNumber, Input, Button, message, Spin, Row, Col, Divider } from 'antd';
import { getAdminPlans, updateAdminPlans } from '../../api/admin';
import type { Plans } from '../../types/plan';

export default function PlansTab() {
  const [plans, setPlans] = useState<Plans | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();

  useEffect(() => {
    getAdminPlans()
      .then(p => { setPlans(p); form.setFieldsValue(p); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      const values = form.getFieldsValue();
      await updateAdminPlans(values);
      message.success('Cập nhật plans thành công!');
    } catch (err: any) {
      message.error(err.message || 'Lỗi cập nhật');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Spin />;

  const planKeys = ['free', 'pro', 'business'];

  return (
    <Form form={form} layout="vertical" initialValues={plans || {}}>
      <Row gutter={24}>
        {planKeys.map(key => (
          <Col xs={24} md={8} key={key}>
            <Card title={key.toUpperCase()} size="small">
              <Form.Item label="Tên" name={[key, 'name']}>
                <Input />
              </Form.Item>
              <Form.Item label="Giá (đ)" name={[key, 'price']}>
                <InputNumber style={{ width: '100%' }} />
              </Form.Item>
              <Form.Item label="Jobs/ngày" name={[key, 'daily_jobs']}>
                <InputNumber style={{ width: '100%' }} />
              </Form.Item>
              <Form.Item label="Concurrent jobs" name={[key, 'concurrent_jobs']}>
                <InputNumber style={{ width: '100%' }} />
              </Form.Item>
              <Form.Item label="Max leads" name={[key, 'max_leads']}>
                <InputNumber style={{ width: '100%' }} />
              </Form.Item>
            </Card>
          </Col>
        ))}
      </Row>
      <Divider />
      <Button type="primary" onClick={handleSave} loading={saving}>Lưu cấu hình Plans</Button>
    </Form>
  );
}
