import { Typography, Card, Table, Tag, Divider, theme } from 'antd';
import PageHeader from '../components/PageHeader';

const { Paragraph, Text } = Typography;

const endpoints = [
  { method: 'POST', path: '/api/v1/scrape', description: 'Tạo scrape job mới', auth: 'API Key' },
  { method: 'GET', path: '/api/v1/jobs', description: 'Danh sách jobs', auth: 'API Key' },
  { method: 'GET', path: '/api/v1/jobs/:id', description: 'Chi tiết job + leads', auth: 'API Key' },
  { method: 'GET', path: '/api/v1/jobs/:id/stream', description: 'SSE stream cho job', auth: 'API Key' },
  { method: 'PUT', path: '/api/v1/jobs/:id/pause', description: 'Tạm dừng job', auth: 'API Key' },
  { method: 'PUT', path: '/api/v1/jobs/:id/resume', description: 'Tiếp tục job', auth: 'API Key' },
  { method: 'PUT', path: '/api/v1/jobs/:id/cancel', description: 'Hủy job', auth: 'API Key' },
  { method: 'GET', path: '/api/v1/leads', description: 'Danh sách leads (paginated)', auth: 'API Key' },
  { method: 'POST', path: '/api/v1/leads/search', description: 'Tìm kiếm leads', auth: 'API Key' },
  { method: 'POST', path: '/api/v1/leads/export', description: 'Xuất leads ra Excel', auth: 'API Key' },
];

const methodColors: Record<string, string> = {
  GET: 'green', POST: 'blue', PUT: 'orange', DELETE: 'red',
};

export default function ApiDocs() {
  const { token } = theme.useToken();

  const columns = [
    {
      title: 'Phương thức',
      dataIndex: 'method',
      key: 'method',
      width: 80,
      render: (m: string) => <Tag color={methodColors[m]}>{m}</Tag>,
    },
    { title: 'Đường dẫn', dataIndex: 'path', key: 'path', render: (p: string) => <code>{p}</code> },
    { title: 'Mô tả', dataIndex: 'description', key: 'description' },
    { title: 'Xác thực', dataIndex: 'auth', key: 'auth' },
  ];

  return (
    <div style={{ maxWidth: 900 }}>
      <PageHeader title="Tài liệu API" description="Sử dụng API key để tương tác với Lead Hunter. Tạo key tại trang Cài đặt > API Keys." />

      <Card title="Xác thực" style={{ marginBottom: 24 }}>
        <Paragraph>
          Thêm header <code>Authorization: Bearer YOUR_API_KEY</code> vào mọi request API.
        </Paragraph>
        <Card type="inner" style={{ background: token.colorBgElevated }}>
          <pre style={{ margin: 0 }}>
{`curl -X POST /api/v1/scrape \\
  -H "Authorization: Bearer lh_xxxxxxxx" \\
  -H "Content-Type: application/json" \\
  -d '{"keyword": "Spa", "location": "Ha Noi", "limit": 20}'`}
          </pre>
        </Card>
      </Card>

      <Card title="Danh sách đường dẫn">
        <Table columns={columns} dataSource={endpoints} rowKey="path" pagination={false} size="small" />
      </Card>

      <Divider />

      <Card title="Luồng dữ liệu SSE" style={{ marginBottom: 24 }}>
        <Paragraph>
          Kết nối <code>GET /api/v1/jobs/:id/stream</code> để nhận kết quả trực tiếp.
        </Paragraph>
        <Paragraph>
          Sự kiện: <Tag>start</Tag> <Tag>log</Tag> <Tag color="green">lead_found</Tag>
          <Tag color="blue">complete</Tag> <Tag color="red">error</Tag>
        </Paragraph>
      </Card>

      <Card title="Giới hạn tần suất">
        <Paragraph>
          <Text strong>120 request/phút</Text> cho mỗi API key. Vượt quá sẽ trả về <Tag color="red">429</Tag>.
        </Paragraph>
      </Card>
    </div>
  );
}
