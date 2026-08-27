import { useEffect, useState } from 'react';
import { Avatar, Button, Card, Col, Form, Input, Modal, Row, Select, Space, Table, Tag, Typography, message, notification } from 'antd';
import { ApiOutlined, CloudServerOutlined, DeleteOutlined, ExportOutlined, FolderOpenOutlined, GoogleOutlined, LinkOutlined, PlusOutlined } from '@ant-design/icons';
import { createGoogleFolder, deleteIntegration, disconnectGoogle, getGoogleAuthUrl, getGoogleStatus, getIntegrations, listGoogleFolders, retryIntegrationRun, saveIntegration, syncIntegration, testIntegration, type ExportPreset, type GoogleAccount, type Integration, type IntegrationProvider, type IntegrationRun } from '../../api/integrations';

const { Title, Text } = Typography;

const providerMeta: Record<IntegrationProvider, { label: string; color: string; description: string }> = {
  google_sheets: { label: 'Google Sheets', color: 'green', description: 'Đẩy lead sạch vào bảng tính để team sale dùng ngay.' },
  webhook: { label: 'Webhook', color: 'blue', description: 'Gửi lead sang công cụ tự động hóa như n8n, Make, Zapier.' },
  crm: { label: 'Kết nối CRM', color: 'orange', description: 'Đồng bộ lead sang Getfly hoặc MISA AMIS CRM.' },
};

export default function IntegrationsPage() {
  const [items, setItems] = useState<Integration[]>([]);
  const [runs, setRuns] = useState<IntegrationRun[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [googleAccount, setGoogleAccount] = useState<GoogleAccount | null>(null);
  const [googleConnected, setGoogleConnected] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [folderOpen, setFolderOpen] = useState(false);
  const [folders, setFolders] = useState<Array<{ id: string; name: string }>>([]);
  const [folderLoading, setFolderLoading] = useState(false);
  const [quickPreset, setQuickPreset] = useState<ExportPreset>('full');
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [retryingRunId, setRetryingRunId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Integration | null>(null);
  const [modalProvider, setModalProvider] = useState<IntegrationProvider>('google_sheets');
  const [form] = Form.useForm();

  const load = async () => {
    setLoading(true);
    try {
      const [data, google] = await Promise.all([getIntegrations(), getGoogleStatus().catch(() => ({ connected: false, account: null }))]);
      setItems(data.integrations);
      setRuns(data.runs);
      setGoogleConnected(google.connected);
      setGoogleAccount(google.account);
    } catch (error: any) {
      message.error(error.message || 'Không tải được danh sách kết nối');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    const onMessage = (event: MessageEvent) => {
      if (event.origin === window.location.origin && event.data?.type === 'leadfinder_google_connected') {
        message.success('Đã kết nối Google');
        load();
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const connectGoogle = async () => {
    setGoogleLoading(true);
    try {
      const { url } = await getGoogleAuthUrl();
      const popup = window.open(url, 'leadfinder-google-oauth', 'width=520,height=680,menubar=no,toolbar=no');
      if (!popup) message.warning('Trình duyệt đang chặn popup. Hãy cho phép popup để kết nối Google.');
    } catch (error: any) {
      message.error(error.message || 'Không tạo được Google OAuth URL');
    } finally {
      setGoogleLoading(false);
    }
  };

  const onDisconnectGoogle = async () => {
    await disconnectGoogle();
    message.success('Đã ngắt kết nối Google');
    load();
  };

  const openModal = (item?: Integration) => {
    const provider = item?.provider || 'google_sheets';
    setModalProvider(provider);
    setEditing(item || null);
    form.setFieldsValue(item ? { ...item, ...item.config } : { provider, name: providerMeta[provider].label, mode: 'manual' });
    setOpen(true);
  };

  const saveDefaultGoogleSheets = async () => {
    await saveIntegration({
      provider: 'google_sheets',
      name: 'Đồng bộ Google Sheets',
      status: 'draft',
      config: { sheetName: 'Leads', folderName: 'LeadFinder Exports', mode: 'manual' },
    });
    message.success('Đã tạo cấu hình đồng bộ Google Sheets');
    load();
  };

  const googleSheetIntegration = items.find((item) => item.provider === 'google_sheets');
  const webhookIntegration = items.find((item) => item.provider === 'webhook');
  const crmIntegration = items.find((item) => item.provider === 'crm');

  const loadFolders = async (q = '') => {
    setFolderLoading(true);
    try {
      const data = await listGoogleFolders(q);
      setFolders(data.folders);
    } catch (error: any) {
      message.error(error.message || 'Không tải được thư mục Drive');
    } finally {
      setFolderLoading(false);
    }
  };

  const openFolderPicker = () => {
    setFolderOpen(true);
    loadFolders();
  };

  const saveFolder = async (folder: { id: string; name: string }) => {
    const target = googleSheetIntegration;
    if (!target) {
      await saveIntegration({
        provider: 'google_sheets',
        name: 'Đồng bộ Google Sheets',
        status: 'draft',
        config: { sheetName: 'Leads', folderId: folder.id, folderName: folder.name, mode: 'manual' },
      });
    } else {
      await saveIntegration({
        id: target.id,
        provider: target.provider,
        name: target.name,
        status: target.status,
        config: { ...target.config, folderId: folder.id, folderName: folder.name },
      });
    }
    message.success(`Đã chọn thư mục ${folder.name}`);
    setFolderOpen(false);
    load();
  };

  const createDefaultFolder = async () => {
    setFolderLoading(true);
    try {
      const { folder } = await createGoogleFolder('LeadFinder Exports');
      await saveFolder(folder);
    } finally {
      setFolderLoading(false);
    }
  };

  const onSave = async () => {
    const values = await form.validateFields();
    await saveIntegration({
      id: editing?.id,
      provider: modalProvider,
      name: values.name,
      status: 'draft',
      config: {
        sheetName: values.sheetName || 'Leads',
        folderName: values.folderName || 'LeadFinder Exports',
        webhookUrl: values.webhookUrl,
        crmProvider: values.crmProvider,
        target: values.target,
        baseUrl: values.baseUrl,
        apiBaseUrl: values.apiBaseUrl,
        apiKey: values.apiKey,
        clientId: values.clientId,
        clientSecret: values.clientSecret,
        mode: values.mode || 'manual',
      },
    });
    message.success('Đã lưu kết nối');
    setOpen(false);
    load();
  };

  const onSync = async (item: Integration, preset: ExportPreset = 'full') => {
    setSyncingId(item.id);
    try {
      const result = await syncIntegration(item.id, { preset });
      if (result.run.status === 'completed') {
        const url = result.syncResult?.spreadsheetUrl || item.config.spreadsheetUrl;
        notification.success({
          message: `Đã đồng bộ ${result.leadCount} lead`,
          description: url ? 'Bảng tính đã được tạo/cập nhật thành công.' : 'Lượt đồng bộ đã hoàn tất.',
          btn: url ? <Button type="primary" size="small" icon={<ExportOutlined />} onClick={() => window.open(url, '_blank')}>Mở bảng tính</Button> : undefined,
        });
      } else {
        message.warning(result.run.error_message || 'Kết nối chưa đủ cấu hình');
      }
      load();
    } catch (error: any) {
      message.error(error.message || 'Đồng bộ thất bại');
    } finally {
      setSyncingId(null);
    }
  };

  const onTest = async (item: Integration) => {
    setTestingId(item.id);
    try {
      const result = await testIntegration(item.id);
      result.ok ? message.success(result.message) : message.warning(result.message);
    } catch (error: any) {
      message.error(error.message || 'Kiểm tra kết nối thất bại');
    } finally {
      setTestingId(null);
    }
  };

  const onRetryRun = async (run: IntegrationRun) => {
    setRetryingRunId(run.id);
    try {
      const result = await retryIntegrationRun(run.id);
      message.success(result.message || 'Đã đưa lượt đồng bộ vào hàng đợi retry');
      load();
    } catch (error: any) {
      message.error(error.message || 'Không retry được lượt đồng bộ');
    } finally {
      setRetryingRunId(null);
    }
  };

  const renderRunStatus = (status: IntegrationRun['status']) => {
    const meta: Record<IntegrationRun['status'], { color: string; label: string }> = {
      queued: { color: 'blue', label: 'Đang chờ' },
      running: { color: 'processing', label: 'Đang chạy' },
      completed: { color: 'green', label: 'Thành công' },
      failed: { color: 'red', label: 'Thất bại' },
      retrying: { color: 'orange', label: 'Chờ retry' },
    };
    return <Tag color={meta[status]?.color || 'default'}>{meta[status]?.label || status}</Tag>;
  };

  const openProviderModal = (provider: IntegrationProvider) => {
    const existing = items.find((item) => item.provider === provider);
    if (existing) {
      openModal(existing);
      return;
    }
    const defaults: Record<IntegrationProvider, any> = {
      google_sheets: { provider, name: 'Đồng bộ Google Sheets', sheetName: 'Leads', folderName: 'LeadFinder Exports', mode: 'manual' },
      webhook: { provider, name: 'Đồng bộ Webhook', mode: 'manual' },
      crm: { provider, name: 'Đồng bộ CRM', crmProvider: 'getfly', target: 'customers', mode: 'manual' },
    };
    setModalProvider(provider);
    setEditing(null);
    form.setFieldsValue(defaults[provider]);
    setOpen(true);
  };

  const syncOrConfigure = async (provider: IntegrationProvider, preset: ExportPreset = quickPreset) => {
    const target = items.find((item) => item.provider === provider);
    if (!target) {
      openProviderModal(provider);
      return;
    }
    await onSync(target, preset);
  };

  const quickSync = async () => {
    let target = googleSheetIntegration;
    if (!target) {
      const created = await saveIntegration({
        provider: 'google_sheets',
        name: 'Đồng bộ Google Sheets',
        status: 'draft',
        config: { sheetName: 'Leads', folderName: 'LeadFinder Exports', mode: 'manual' },
      });
      target = created.integration;
      await load();
    }
    await onSync(target, quickPreset);
  };

  const columns = [
    {
      title: 'Kết nối',
      render: (_: unknown, item: Integration) => (
        <Space direction="vertical" size={2}>
          <Space><Tag color={providerMeta[item.provider].color}>{providerMeta[item.provider].label}</Tag><Text strong>{item.name}</Text></Space>
          <Text type="secondary">{providerMeta[item.provider].description}</Text>
          {item.provider === 'google_sheets' ? (
            <Space wrap size={6}>
              <Tag icon={<FolderOpenOutlined />}>{item.config.folderName || 'LeadFinder Exports'}</Tag>
              {item.config.spreadsheetUrl ? <Button size="small" type="link" icon={<ExportOutlined />} onClick={() => window.open(item.config.spreadsheetUrl, '_blank')}>Mở bảng tính</Button> : <Text type="secondary">Bảng tính sẽ tự tạo khi đồng bộ</Text>}
            </Space>
          ) : null}
        </Space>
      ),
    },
    { title: 'Trạng thái', dataIndex: 'status', render: (status: string) => <Tag color={status === 'active' ? 'green' : status === 'error' ? 'red' : 'default'}>{status === 'active' ? 'Đang bật' : status === 'error' ? 'Lỗi' : 'Nháp'}</Tag> },
    { title: 'Lần đồng bộ cuối', dataIndex: 'last_sync_at', render: (v?: string) => v ? new Date(v).toLocaleString('vi-VN') : 'Chưa đồng bộ' },
    {
      title: 'Thao tác',
      align: 'right' as const,
      render: (_: unknown, item: Integration) => (
        <Space>
          <Select size="small" defaultValue="full" style={{ width: 150 }} disabled={syncingId === item.id} onChange={(preset: ExportPreset) => onSync(item, preset)} options={[
            { value: 'full', label: 'Đầy đủ' },
            { value: 'call', label: 'Danh sách gọi' },
            { value: 'zalo', label: 'Danh sách Zalo' },
            { value: 'review', label: 'Cần rà soát' },
          ]} />
          <Button size="small" loading={testingId === item.id} onClick={() => onTest(item)}>Kiểm tra</Button>
          <Button size="small" icon={<LinkOutlined />} onClick={() => openModal(item)}>Cấu hình</Button>
          <Button size="small" danger icon={<DeleteOutlined />} onClick={async () => { await deleteIntegration(item.id); message.success('Đã xóa'); load(); }} />
        </Space>
      ),
    },
  ];

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <div>
        <Title level={2} style={{ marginBottom: 4 }}>Trung tâm đồng bộ</Title>
        <Text type="secondary">Đồng bộ lead sạch sang Google Sheets, webhook và CRM.</Text>
      </div>

      <Card
        styles={{ body: { padding: 20 } }}
        style={{ border: googleConnected ? '1px solid #8fd694' : '1px solid #f0d08a' }}
      >
        <Row gutter={[16, 16]} align="middle" justify="space-between">
          <Col xs={24} lg={14}>
            <Space size="middle" align="start">
              <Avatar size={48} src={googleAccount?.avatar_url} icon={<GoogleOutlined />} style={{ background: googleConnected ? '#e8f8ef' : '#fff7e6', color: googleConnected ? '#1f8f4d' : '#ad6800' }} />
              <Space direction="vertical" size={2}>
                <Space wrap>
                  <Text strong>Đồng bộ Google Sheets</Text>
                  <Tag color={googleConnected ? 'green' : 'gold'}>{googleConnected ? 'Đã kết nối' : 'Chưa kết nối'}</Tag>
                </Space>
                <Text type="secondary">
                  {googleConnected ? `Đang kết nối với ${googleAccount?.provider_email || 'tài khoản Google'}` : 'Kết nối Google để chọn thư mục Drive và tự tạo bảng tính theo mẫu xuất.'}
                </Text>

                {googleSheetIntegration ? (
                  <Space direction="vertical" size={0}>
                    <Space wrap size={6}>
                      <Text type="secondary"><FolderOpenOutlined /> Thư mục: {googleSheetIntegration.config.folderName || 'LeadFinder Exports'}</Text>
                      {googleConnected ? <Button size="small" onClick={openFolderPicker}>Đổi</Button> : null}
                    </Space>
                    {googleSheetIntegration.config.spreadsheetUrl ? (
                      <Button size="small" type="link" icon={<ExportOutlined />} onClick={() => window.open(googleSheetIntegration.config.spreadsheetUrl, '_blank')}>Mở bảng tính hiện tại</Button>
                    ) : null}
                  </Space>
                ) : null}
              </Space>
            </Space>
          </Col>
          <Col xs={24} lg={10} style={{ textAlign: 'right' }}>
            {googleConnected ? (
              <Space direction="vertical" align="end" style={{ width: '100%' }}>
                <Space.Compact>
                  <Select value={quickPreset} onChange={setQuickPreset} style={{ width: 150 }} options={[
                    { value: 'full', label: 'Đầy đủ' },
                    { value: 'call', label: 'Danh sách gọi' },
                    { value: 'zalo', label: 'Danh sách Zalo' },
                    { value: 'review', label: 'Cần rà soát' },
                  ]} />
                  <Button type="primary" icon={<ExportOutlined />} loading={Boolean(syncingId)} onClick={quickSync}>Đồng bộ ngay</Button>
                </Space.Compact>
                <Space wrap>
                  {!googleSheetIntegration ? <Button size="small" icon={<FolderOpenOutlined />} onClick={saveDefaultGoogleSheets}>Tạo đồng bộ Sheets</Button> : null}
                  <Button size="small" icon={<FolderOpenOutlined />} onClick={openFolderPicker}>Thư mục</Button>
                  <Button size="small" onClick={connectGoogle}>Kết nối lại</Button>
                  <Button size="small" type="link" onClick={onDisconnectGoogle}>Ngắt kết nối</Button>
                </Space>
              </Space>
            ) : (
              <Button type="primary" icon={<GoogleOutlined />} loading={googleLoading} onClick={connectGoogle}>Kết nối Google</Button>
            )}
          </Col>
        </Row>
      </Card>


      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <Card
            title={<Space><Tag color="blue">Webhook</Tag><span>Tự động hóa</span></Space>}
            extra={<Tag color={webhookIntegration ? 'green' : 'default'}>{webhookIntegration ? 'Đã cấu hình' : 'Chưa cấu hình'}</Tag>}
          >
            <Space direction="vertical" size="middle" style={{ width: '100%' }}>
              <Text type="secondary">Gửi lead sang n8n, Make, Zapier hoặc hệ thống nội bộ.</Text>
              <Text ellipsis>{webhookIntegration?.config.webhookUrl ? `URL: ${webhookIntegration.config.webhookUrl}` : 'Chưa có Webhook URL'}</Text>
              <Space wrap>
                <Button type="primary" onClick={() => syncOrConfigure('webhook')}>Đồng bộ ngay</Button>
                {webhookIntegration ? <Button loading={testingId === webhookIntegration.id} onClick={() => onTest(webhookIntegration)}>Kiểm tra</Button> : null}
                <Button icon={<LinkOutlined />} onClick={() => openProviderModal('webhook')}>Cấu hình</Button>
              </Space>
            </Space>
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card
            title={<Space><Tag color="orange">CRM</Tag><span>Getfly / MISA AMIS</span></Space>}
            extra={<Tag color={crmIntegration ? 'green' : 'default'}>{crmIntegration ? 'Đã cấu hình' : 'Chưa cấu hình'}</Tag>}
          >
            <Space direction="vertical" size="middle" style={{ width: '100%' }}>
              <Text type="secondary">Đẩy lead vào Getfly CRM hoặc MISA AMIS CRM.</Text>
              <Text>{crmIntegration?.config.crmProvider === 'misa_amis' ? 'MISA AMIS CRM' : crmIntegration?.config.crmProvider === 'getfly' ? 'Getfly CRM' : 'Chưa chọn CRM'}</Text>
              <Space wrap>
                <Button type="primary" onClick={() => syncOrConfigure('crm')}>Đồng bộ ngay</Button>
                {crmIntegration ? <Button loading={testingId === crmIntegration.id} onClick={() => onTest(crmIntegration)}>Kiểm tra</Button> : null}
                <Button icon={<LinkOutlined />} onClick={() => openProviderModal('crm')}>Cấu hình</Button>
              </Space>
            </Space>
          </Card>
        </Col>
      </Row>

      {items.length > 0 ? (
        <Card title="Cấu hình hiện có">
          <Table rowKey="id" loading={loading} dataSource={items} columns={columns} pagination={false} />
        </Card>
      ) : null}

      <Card title="Lịch sử đồng bộ gần đây">
        <Table rowKey="id" dataSource={runs} pagination={{ pageSize: 5 }} columns={[
          { title: 'Thời gian', dataIndex: 'created_at', render: (v: string) => new Date(v).toLocaleString('vi-VN') },
          { title: 'Trạng thái', dataIndex: 'status', render: renderRunStatus },
          { title: 'Mẫu xuất', dataIndex: 'preset' },
          { title: 'Số lead', dataIndex: 'lead_count' },
          { title: 'Lần thử', render: (_: unknown, run: IntegrationRun) => `${run.attempt_count || 1}/${run.max_attempts || 3}` },
          { title: 'Retry kế tiếp', dataIndex: 'next_retry_at', render: (v?: string | null) => v ? new Date(v).toLocaleString('vi-VN') : '-' },
          { title: 'Thông báo', dataIndex: 'error_message', render: (v?: string) => v || 'OK' },
          {
            title: 'Thao tác',
            align: 'right' as const,
            render: (_: unknown, run: IntegrationRun) => ['failed', 'retrying'].includes(run.status) ? (
              <Button size="small" loading={retryingRunId === run.id} onClick={() => onRetryRun(run)}>Thử lại</Button>
            ) : null,
          },
        ]} />
      </Card>

      <Modal title="Chọn thư mục Drive" open={folderOpen} onCancel={() => setFolderOpen(false)} footer={[
        <Button key="create" loading={folderLoading} icon={<PlusOutlined />} onClick={createDefaultFolder}>Tạo thư mục LeadFinder Exports</Button>,
        <Button key="close" onClick={() => setFolderOpen(false)}>Đóng</Button>,
      ]}>
        <Space direction="vertical" style={{ width: '100%' }}>
          <Input.Search placeholder="Tìm thư mục" allowClear onSearch={loadFolders} loading={folderLoading} />
          <Table
            size="small"
            rowKey="id"
            loading={folderLoading}
            dataSource={folders}
            pagination={false}
            columns={[
              { title: 'Thư mục', dataIndex: 'name', render: (name: string) => <Space><FolderOpenOutlined />{name}</Space> },
              { title: '', align: 'right' as const, render: (_: unknown, folder: { id: string; name: string }) => <Button size="small" type="primary" onClick={() => saveFolder(folder)}>Chọn</Button> },
            ]}
          />
          {!folders.length && !folderLoading ? <Text type="secondary">Không thấy thư mục nào. Bấm tạo thư mục mặc định để tiếp tục.</Text> : null}
        </Space>
      </Modal>

      <Modal
        title={(
          <Space>
            {modalProvider === 'google_sheets' ? <GoogleOutlined /> : modalProvider === 'webhook' ? <ApiOutlined /> : <CloudServerOutlined />}
            <span>{editing ? 'Cấu hình' : 'Kết nối'} {providerMeta[modalProvider].label}</span>
          </Space>
        )}
        open={open}
        onOk={onSave}
        onCancel={() => setOpen(false)}
        okText="Lưu"
        cancelText="Đóng"
      >
        <Form form={form} layout="vertical">
          <Form.Item name="provider" hidden>
            <Input />
          </Form.Item>
          <Form.Item name="name" label="Tên kết nối" rules={[{ required: true }]}> <Input /> </Form.Item>

          {modalProvider === 'google_sheets' ? (
            <>
              <Form.Item name="folderName" label="Thư mục Drive"> <Input prefix={<FolderOpenOutlined />} placeholder="LeadFinder Exports" /> </Form.Item>
              <Form.Item name="sheetName" label="Tab bảng tính"> <Input placeholder="Leads" /> </Form.Item>
            </>
          ) : null}

          {modalProvider === 'crm' ? (
          <Form.Item noStyle shouldUpdate={(prev, next) => prev.crmProvider !== next.crmProvider}>
            {({ getFieldValue }) => (
              <>
                <Form.Item name="crmProvider" label="CRM" rules={[{ required: true, message: 'Chọn CRM cần đồng bộ' }]}>
                  <Select options={[{ value: 'getfly', label: 'Getfly CRM' }, { value: 'misa_amis', label: 'MISA AMIS CRM' }]} />
                </Form.Item>
                {getFieldValue('crmProvider') === 'getfly' ? (
                  <>
                    <Form.Item name="baseUrl" label="Domain Getfly"> <Input placeholder="https://tencongty.getflycrm.com" /> </Form.Item>
                    <Form.Item name="apiKey" label="API key Getfly"> <Input.Password placeholder="Dán API key Getfly" /> </Form.Item>
                    <Form.Item name="target" label="Đẩy vào"> <Select options={[{ value: 'customers', label: 'Khách hàng' }, { value: 'leads', label: 'Cơ hội' }]} /> </Form.Item>
                  </>
                ) : null}
                {getFieldValue('crmProvider') === 'misa_amis' ? (
                  <>
                    <Form.Item name="apiBaseUrl" label="API URL MISA"> <Input placeholder="https://amisapp.misa.vn/crm/gc/api/public/api/v2" /> </Form.Item>
                    <Form.Item name="clientId" label="AppID"> <Input placeholder="AppID trong AMIS CRM" /> </Form.Item>
                    <Form.Item name="clientSecret" label="Mã bảo mật"> <Input.Password placeholder="Mã bảo mật trong AMIS CRM" /> </Form.Item>
                  </>
                ) : null}
              </>
            )}
          </Form.Item>
          ) : null}

          {modalProvider === 'webhook' ? (
            <Form.Item name="webhookUrl" label="Webhook URL" rules={[{ required: true, message: 'Nhập Webhook URL' }]}> <Input placeholder="https://..." /> </Form.Item>
          ) : null}

          <Form.Item name="mode" label="Chế độ đồng bộ"> <Select options={[{ value: 'manual', label: 'Thủ công' }, { value: 'after_job_completed', label: 'Sau khi job hoàn thành' }]} /> </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
