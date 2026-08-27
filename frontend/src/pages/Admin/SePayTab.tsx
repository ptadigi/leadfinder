import { useState, useEffect } from 'react';
import { Form, Input, Select, Button, message, Spin, Card } from 'antd';
import { getSePayConfig, updateSePayConfig } from '../../api/admin';

export default function SePayTab() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();

  useEffect(() => {
    getSePayConfig()
      .then(config => {
        form.setFieldsValue({
          sepay_merchant_id: config.sepay_merchant_id,
          sepay_secret_key: '', // Don't pre-fill masked key
          sepay_env: config.sepay_env,
        });
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      const values = form.getFieldsValue();
      await updateSePayConfig(values);
      message.success('Cập nhật SePay thành công!');
    } catch (err: any) {
      message.error(err.message || 'Lỗi');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Spin />;

  return (
    <Card title="Cấu hình SePay" style={{ maxWidth: 500 }}>
      <Form form={form} layout="vertical">
        <Form.Item label="Merchant ID" name="sepay_merchant_id">
          <Input />
        </Form.Item>
        <Form.Item label="Secret Key" name="sepay_secret_key" extra="Để trống nếu không muốn thay đổi">
          <Input.Password />
        </Form.Item>
        <Form.Item label="Môi trường" name="sepay_env">
          <Select options={[{ label: 'Sandbox', value: 'sandbox' }, { label: 'Production', value: 'production' }]} />
        </Form.Item>
        <Button type="primary" onClick={handleSave} loading={saving}>Lưu</Button>
      </Form>
    </Card>
  );
}
