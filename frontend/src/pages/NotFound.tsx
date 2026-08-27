import { Result, Button } from 'antd';
import { useNavigate } from 'react-router';

export default function NotFound() {
  const navigate = useNavigate();

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: '80vh',
    }}>
      <Result
        status="404"
        title={<span style={{ fontWeight: 700, fontSize: 32 }}>404</span>}
        subTitle={<span style={{ fontSize: 16 }}>Đường dẫn không tồn tại hoặc bạn không có quyền truy cập.</span>}
        extra={
          <Button type="primary" size="large" onClick={() => navigate('/dashboard')} style={{ borderRadius: 8 }}>
            Về trang chủ
          </Button>
        }
      />
    </div>
  );
}
