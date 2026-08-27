import { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router';
import { Result, Button, Spin, Card, Typography, message } from 'antd';
import { CheckCircleOutlined, CloseCircleOutlined, ExclamationCircleOutlined, WechatOutlined } from '@ant-design/icons';
import { getPaymentStatus, getSourceCodeZaloUrl } from '../api/payment';

export default function PaymentResult() {
  const [searchParams] = useSearchParams();
  const status = searchParams.get('status');
  const invoice = searchParams.get('invoice');
  const type = searchParams.get('type');
  const token = searchParams.get('token') || undefined;
  const [orderStatus, setOrderStatus] = useState<string | null>(null);
  const [zaloUrl, setZaloUrl] = useState<string>('');
  const [loading, setLoading] = useState(!!invoice);
  const isSourceCode = type === 'source-code';

  useEffect(() => {
    if (!invoice) return;

    getPaymentStatus(invoice, token)
      .then(async data => {
        setOrderStatus(data.status);
        if (isSourceCode && data.status === 'paid') {
          const zalo = await getSourceCodeZaloUrl(invoice, token);
          setZaloUrl(zalo.zaloUrl);
        }
      })
      .catch(() => setOrderStatus(null))
      .finally(() => setLoading(false));
  }, [invoice, isSourceCode, token]);

  const openZalo = () => {
    if (!zaloUrl) {
      message.info('Hệ thống đang chờ xác nhận thanh toán. Vui lòng tải lại sau vài giây.');
      return;
    }
    window.location.href = zaloUrl;
  };

  if (loading) return <Spin style={{ display: 'block', margin: '80px auto' }} />;

  // Success is driven ONLY by server-confirmed order status, never by the
  // untrusted `?status=` query param (which the user/gateway can set freely).
  const isSuccess = orderStatus === 'paid';
  const isPending = !isSuccess && status === 'success' && orderStatus !== null && orderStatus !== 'paid';
  const isCancel = status === 'cancel';

  return (
    <div style={{ maxWidth: 560, margin: '40px auto', padding: '0 16px' }}>
      <Card>
        {isSuccess ? (
          <Result
            status="success"
            icon={<CheckCircleOutlined style={{ color: '#52c41a' }} />}
            title={isSourceCode ? 'Thanh toán source code thành công!' : 'Thanh toán thành công!'}
            subTitle={isSourceCode ? 'Bấm nút bên dưới để tham gia nhóm Zalo nhận source code và hướng dẫn triển khai.' : 'Tài khoản của bạn đã được nâng cấp.'}
            extra={isSourceCode ? [
              <Button type="primary" icon={<WechatOutlined />} onClick={openZalo} key="zalo">Vào nhóm Zalo nhận source</Button>,
              <Typography.Text type="secondary" key="hint">Nếu SePay vừa xác nhận xong nhưng chưa thấy link, tải lại trang sau vài giây.</Typography.Text>,
            ] : <Link to="/dashboard"><Button type="primary">Về Dashboard</Button></Link>}
          />
        ) : isPending ? (
          <Result
            status="info"
            icon={<ExclamationCircleOutlined style={{ color: '#1677ff' }} />}
            title="Đang chờ xác nhận thanh toán"
            subTitle="Chúng tôi đã nhận yêu cầu và đang chờ ngân hàng/SePay xác nhận. Vui lòng tải lại trang sau vài giây."
            extra={<Button type="primary" onClick={() => window.location.reload()}>Tải lại</Button>}
          />
        ) : isCancel ? (
          <Result
            status="warning"
            icon={<ExclamationCircleOutlined />}
            title="Thanh toán đã hủy"
            extra={<Link to="/"><Button type="primary">Quay lại trang mua source</Button></Link>}
          />
        ) : (
          <Result
            status="error"
            icon={<CloseCircleOutlined />}
            title="Thanh toán thất bại hoặc chưa được xác nhận"
            subTitle="Vui lòng thử lại, hoặc tải lại trang nếu bạn vừa chuyển khoản xong."
            extra={<Link to="/"><Button type="primary">Thử lại</Button></Link>}
          />
        )}
      </Card>
    </div>
  );
}
