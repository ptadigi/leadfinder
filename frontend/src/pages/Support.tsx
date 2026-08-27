import { Card, Typography, Row, Col, Space, Button, Divider, Alert } from 'antd';
import { MailOutlined, PhoneOutlined, MessageOutlined, FileTextOutlined, GlobalOutlined } from '@ant-design/icons';
import { useAuth } from '../contexts/AuthContext';

const { Title, Text, Paragraph } = Typography;

export default function Support() {
  const { profile } = useAuth();

  return (
    <div style={{ padding: '0 0 24px 0', maxWidth: 1000, margin: '0 auto' }}>
      <div className="page-header" style={{ marginBottom: 24 }}>
        <Title level={2} style={{ margin: 0, fontWeight: 700 }}>Trung tÃ¢m há»— trá»£</Title>
        <Text type="secondary">ChÃºng tÃ´i luÃ´n sáºµn sÃ ng há»— trá»£ báº¡n 24/7</Text>
      </div>

      <Alert
        message={`Xin chÃ o ${profile?.name || 'báº¡n'}, báº¡n Ä‘ang sá»­ dá»¥ng gÃ³i dá»‹ch vá»¥ ${profile?.tier?.toUpperCase() || 'FREE'}.`}
        description="Náº¿u báº¡n gáº·p váº¥n Ä‘á» ká»¹ thuáº­t hoáº·c cÃ³ cÃ¢u há»i vá» thanh toÃ¡n, vui lÃ²ng liÃªn há»‡ qua cÃ¡c kÃªnh Æ°u tiÃªn dÆ°á»›i Ä‘Ã¢y."
        type={profile?.tier !== 'free' ? 'info' : 'warning'}
        showIcon
        style={{ marginBottom: 24, borderRadius: 8 }}
      />

      <Row gutter={[24, 24]}>
        <Col xs={24} md={8}>
          <Card
            hoverable
            style={{ height: '100%', borderRadius: 12, border: '1px solid #f0f0f0' }}
            bodyStyle={{ padding: 24, textAlign: 'center' }}
          >
            <div style={{
              width: 56, height: 56, borderRadius: '50%', background: 'rgba(229, 57, 53, 0.1)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px'
            }}>
              <MessageOutlined style={{ fontSize: 24, color: '#E53935' }} />
            </div>
            <Title level={4}>Zalo Há»— Trá»£ Nhanh</Title>
            <Paragraph type="secondary" style={{ minHeight: 44 }}>
              Nháº¯n tin trá»±c tiáº¿p vá»›i Ä‘á»™i ngÅ© ká»¹ thuáº­t. Pháº£n há»“i trong vÃ²ng 5-10 phÃºt.
            </Paragraph>
            <Button type="primary" size="large" style={{ width: '100%', borderRadius: 8 }} href="https://zalo.me/0337778077" target="_blank">
              Chat Zalo Ngay
            </Button>
          </Card>
        </Col>

        <Col xs={24} md={8}>
          <Card
            hoverable
            style={{ height: '100%', borderRadius: 12, border: '1px solid #f0f0f0' }}
            bodyStyle={{ padding: 24, textAlign: 'center' }}
          >
            <div style={{
              width: 56, height: 56, borderRadius: '50%', background: 'rgba(255, 152, 0, 0.1)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px'
            }}>
              <PhoneOutlined style={{ fontSize: 24, color: '#FF9800' }} />
            </div>
            <Title level={4}>ÄÆ°á»ng DÃ¢y NÃ³ng</Title>
            <Paragraph type="secondary" style={{ minHeight: 44 }}>
              DÃ nh cho cÃ¡c trÆ°á»ng há»£p kháº©n cáº¥p hoáº·c cáº§n nÃ¢ng cáº¥p gÃ³i Enterprise.
            </Paragraph>
            <div style={{ fontSize: 18, fontWeight: 700, color: '#1f1f1f', marginBottom: 16 }}>
              0848.91.7777
            </div>
            <Button size="large" style={{ width: '100%', borderRadius: 8 }} href="tel:08489177777">
              Gá»i Ä‘iá»‡n thoáº¡i
            </Button>
          </Card>
        </Col>

        <Col xs={24} md={8}>
          <Card
            hoverable
            style={{ height: '100%', borderRadius: 12, border: '1px solid #f0f0f0' }}
            bodyStyle={{ padding: 24, textAlign: 'center' }}
          >
            <div style={{
              width: 56, height: 56, borderRadius: '50%', background: 'rgba(33, 150, 243, 0.1)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px'
            }}>
              <MailOutlined style={{ fontSize: 24, color: '#2196F3' }} />
            </div>
            <Title level={4}>Email Há»— Trá»£</Title>
            <Paragraph type="secondary" style={{ minHeight: 44 }}>
              Gá»­i yÃªu cáº§u há»— trá»£ chi tiáº¿t kÃ¨m hÃ¬nh áº£nh qua email cho chÃºng tÃ´i.
            </Paragraph>
            <div style={{ fontSize: 16, fontWeight: 500, color: '#1f1f1f', marginBottom: 16 }}>
              pta.digi@gmail.com
            </div>
            <Button size="large" style={{ width: '100%', borderRadius: 8 }} href="mailto:pta.digi@gmail.com">
              Gá»­i Email
            </Button>
          </Card>
        </Col>
      </Row>

      <Divider style={{ margin: '32px 0' }} />

      <Row gutter={[24, 24]} align="middle">
        <Col xs={24} md={16}>
          <Title level={3} style={{ marginBottom: 8 }}>TÃ i liá»‡u tham kháº£o</Title>
          <Paragraph type="secondary" style={{ marginBottom: 0 }}>
            Báº¡n cÃ³ thá»ƒ tá»± tÃ¬m hiá»ƒu cÃ¡ch thiáº¿t láº­p há»‡ thá»‘ng vÃ  sá»­ dá»¥ng cÃ¡c cÃ´ng cá»¥ nÃ¢ng cao.
          </Paragraph>
        </Col>
        <Col xs={24} md={8} style={{ textAlign: 'right' }}>
          <Space>
            <Button icon={<FileTextOutlined />} href="/api-docs">API Docs</Button>
            <Button icon={<GlobalOutlined />} type="dashed">HÆ°á»›ng dáº«n sá»­ dá»¥ng</Button>
          </Space>
        </Col>
      </Row>
    </div>
  );
}
