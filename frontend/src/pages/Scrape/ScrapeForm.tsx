import { useState } from 'react';
import { Form, AutoComplete, InputNumber, Button, Card, Row, Col, message } from 'antd';
import { SearchOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { startScrape } from '../../api/scrape';
import { CATEGORIES, LOCATIONS } from '../../config/constants';
import { matchSearch } from '../../utils/search';

interface Props {
  onJobCreated: (jobId: string) => void;
}

export default function ScrapeForm({ onJobCreated }: Props) {
  const [loading, setLoading] = useState(false);
  const [form] = Form.useForm();

  const handleSubmit = async (values: { keyword: string; location: string; limit: number }) => {
    setLoading(true);
    try {
      const result = await startScrape(values);
      message.success(result.message || 'Job đã tạo!');
      onJobCreated(result.jobId);
      form.resetFields();
    } catch (err: any) {
      message.error(err.message || 'Lỗi tạo job');
    } finally {
      setLoading(false);
    }
  };

  const filterOption = (input: string, options: string[]) => {
    return options.filter(o => matchSearch(o, input)).map(o => ({ value: o }));
  };

  return (
    <Card title={<><SearchOutlined /> Tạo Scrape mới</>} style={{ marginBottom: 24 }}>
      <Form form={form} onFinish={handleSubmit} layout="vertical" initialValues={{ limit: 20 }}>
        <Row gutter={16}>
          <Col xs={24} sm={12}>
            <Form.Item name="keyword" label="Ngành nghề / Từ khóa" rules={[{ required: true, message: 'Nhập từ khóa' }]}>
              <AutoComplete
                options={filterOption(form.getFieldValue('keyword') || '', CATEGORIES)}
                placeholder="VD: Spa, Nhà hàng, Nha khoa..."
                filterOption={(input, option) => matchSearch(option?.value || '', input)}
              />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item name="location" label="Địa điểm" rules={[{ required: true, message: 'Nhập địa điểm' }]}>
              <AutoComplete
                options={LOCATIONS.map(l => ({ value: l }))}
                placeholder="VD: Hà Nội, Quận 1 TP.HCM..."
                filterOption={(input, option) => matchSearch(option?.value || '', input)}
              />
            </Form.Item>
          </Col>
        </Row>
        <Row gutter={16}>
          <Col xs={12} sm={6}>
            <Form.Item name="limit" label="Số lượng leads">
              <InputNumber min={1} max={10000} step={100} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={18} style={{ display: 'flex', alignItems: 'flex-end' }}>
            <Form.Item style={{ width: '100%' }}>
              <Button type="primary" htmlType="submit" block loading={loading} icon={<ThunderboltOutlined />} size="large">
                Bắt đầu quét
              </Button>
            </Form.Item>
          </Col>
        </Row>
      </Form>
    </Card>
  );
}
