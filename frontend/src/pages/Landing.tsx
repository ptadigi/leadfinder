import { useState } from 'react';
import { Button, Card, Col, Row, Space, Tag, Typography, message } from 'antd';
import {
  ArrowRightOutlined,
  BarChartOutlined,
  CheckCircleOutlined,
  CloudServerOutlined,
  CodeOutlined,
  DatabaseOutlined,
  ExportOutlined,
  EnvironmentOutlined,
  ThunderboltOutlined,
  WechatOutlined,
} from '@ant-design/icons';
import { Link } from 'react-router';
import { createSourceCodePayment } from '../api/payment';

const metrics = [
  { value: 'Google Maps', label: 'Nguồn dữ liệu địa điểm, cửa hàng và doanh nghiệp địa phương' },
  { value: 'Theo khu vực', label: 'Tìm lead theo tỉnh, quận, bán kính hoặc nhóm ngành' },
  { value: 'Xuất Excel/CSV', label: 'Sẵn sàng cho telesale, CRM và chiến dịch marketing' },
];

const features = [
  {
    icon: <EnvironmentOutlined />,
    title: 'Tìm khách hàng trên Google Maps',
    text: 'Quét dữ liệu doanh nghiệp, cửa hàng, spa, nhà hàng, phòng khám, trung tâm giáo dục hoặc dịch vụ địa phương theo từ khóa và khu vực.',
  },
  {
    icon: <ThunderboltOutlined />,
    title: 'Tạo chiến dịch theo ngành nghề',
    text: 'Nhập các từ khóa như spa Quận 1, nha khoa Hà Nội, nhà hàng Đà Nẵng để gom danh sách khách hàng tiềm năng đúng mục tiêu.',
  },
  {
    icon: <CloudServerOutlined />,
    title: 'Theo dõi tiến trình xử lý',
    text: 'Xem trạng thái từng job, biết chiến dịch nào đang chạy, chiến dịch nào đã xong và dữ liệu nào đã sẵn sàng để xử lý tiếp.',
  },
  {
    icon: <DatabaseOutlined />,
    title: 'Quản lý data khách hàng',
    text: 'Lưu tên doanh nghiệp, địa chỉ, số điện thoại, website, đánh giá và nguồn dữ liệu vào một dashboard dễ lọc, dễ kiểm tra.',
  },
  {
    icon: <ExportOutlined />,
    title: 'Xuất dữ liệu cho telesale và CRM',
    text: 'Tải danh sách lead ra file để đội sales gọi điện, chăm sóc, remarketing hoặc nhập vào CRM mà không phải copy thủ công.',
  },
  {
    icon: <BarChartOutlined />,
    title: 'Đo hiệu quả từng chiến dịch',
    text: 'Theo dõi số lượng lead, lịch sử job và nhóm từ khóa hiệu quả để biết ngành nghề hoặc khu vực nào đáng đầu tư thêm.',
  },
];

const sourceBenefits = [
  'Nhận toàn bộ source code LeadFinder để tự triển khai, chỉnh sửa và phát triển tiếp',
  'Có sẵn frontend React/Vite, backend API, auth, dashboard, lead management và payment flow',
  'Phù hợp cho dev, agency, người bán tool marketing hoặc team muốn build SaaS riêng',
  'Thanh toán tự động qua SePay: quét QR/chuyển khoản, hệ thống xác nhận và mở link tham gia nhóm Zalo',
];

const salesSections = [
  {
    title: 'Mua để triển khai nhanh',
    text: 'Không cần bắt đầu từ file trắng. Bạn có nền source đã có đăng nhập, dashboard, API, thanh toán và luồng quản lý lead để chỉnh lại theo thương hiệu của mình.',
  },
  {
    title: 'Mua để học cách build SaaS',
    text: 'Source phù hợp để đọc, sửa và học cách một sản phẩm tìm lead được chia thành các phần: quét dữ liệu, xử lý job, lưu lead, xuất file và thanh toán.',
  },
  {
    title: 'Mua để bán dịch vụ',
    text: 'Bạn có thể tùy biến giao diện, thêm tính năng, đổi gói giá và đóng gói thành dịch vụ tìm khách hàng cho spa, nha khoa, nhà hàng, bất động sản hoặc agency.',
  },
];

const screenshotSections = [
  {
    title: 'Danh sách lead có điểm ưu tiên',
    text: 'Xem lead đã thu thập trong bảng rõ ràng: tên doanh nghiệp, số điện thoại, email, địa chỉ, đánh giá, từ khóa và ngày tạo. Điểm Lead Quality giúp biết lead nào nên gọi trước.',
    bullets: ['Lọc Hot Leads, Có SĐT, Có Email', 'Xem nhanh rating và ngành nghề', 'Xuất Excel cho đội sales'],
    variant: 'leads',
  },
  {
    title: 'Tạo chiến dịch quét Google Maps',
    text: 'Người dùng chỉ cần nhập ngành nghề, địa điểm và số lượng lead muốn lấy. Form đơn giản để đội sales hoặc marketing tự chạy mà không cần biết kỹ thuật.',
    bullets: ['Nhập từ khóa + khu vực', 'Chọn số lượng lead', 'Theo dõi live feed khi job chạy'],
    variant: 'scrape',
  },
  {
    title: 'Theo dõi job và coverage',
    text: 'Mỗi job có trạng thái, tiến độ, số lead realtime và thống kê độ phủ. Nếu job bị gián đoạn có thể chạy tiếp thay vì làm lại từ đầu.',
    bullets: ['Biết job hoàn thành hay bị gián đoạn', 'Xem số lead unique', 'Theo dõi nhánh tìm kiếm theo khu vực'],
    variant: 'jobs',
  },
  {
    title: 'Đồng bộ sang Google Sheets, webhook và CRM',
    text: 'Source đã có hướng mở rộng để đẩy lead sạch sang Google Sheets, webhook, n8n, Make, Zapier hoặc CRM nội bộ. Phù hợp nếu bạn muốn bán như một tool vận hành lead.',
    bullets: ['Kết nối Google Sheets', 'Webhook cho automation', 'Nền tảng để tích hợp CRM'],
    variant: 'sync',
  },
];

const detailedFeatures = [
  {
    title: 'Lead Quality',
    text: 'Lead được chấm điểm dựa trên thông tin liên hệ, độ khớp ngành/từ khóa, địa chỉ, Google Place ID, email/website, rating và độ trùng lặp. Mục tiêu là giúp người dùng gọi lead tốt trước.',
  },
  {
    title: 'Quản lý job quét',
    text: 'Có màn hình theo dõi worker, job đang chờ, job đang chạy, job stale và tiến độ từng chiến dịch. Khi bán source cho người khác, đây là phần giúp họ thấy sản phẩm có thể vận hành thật.',
  },
  {
    title: 'API cho người muốn mở rộng',
    text: 'Có tài liệu API để tạo job scrape, xem danh sách job, lấy lead và xuất dữ liệu. Người mua source có thể dùng phần này để nối vào app khác hoặc bán thêm gói API.',
  },
  {
    title: 'Thanh toán tự động',
    text: 'Luồng SePay tạo đơn, nhận IPN, xác nhận đơn đã thanh toán và mở quyền truy cập. Anh có thể dùng để bán source code, bán gói SaaS hoặc bán quyền tham gia nhóm hỗ trợ.',
  },
];

const trustPoints = [
  'Tìm khách hàng tiềm năng theo từ khóa, ngành nghề và vị trí địa lý cụ thể',
  'Tiết kiệm thời gian so với việc mở Google Maps rồi copy từng số điện thoại thủ công',
  'Phù hợp cho telesale, agency marketing, B2B sales, bất động sản, spa, giáo dục, y tế và dịch vụ địa phương',
  'Dữ liệu được gom về dashboard để lọc, kiểm tra, xuất file và bàn giao cho đội bán hàng',
  'Có thể dùng để khảo sát thị trường, tìm đối tác, mở rộng khu vực bán hàng hoặc xây danh sách prospect',
  'Bắt đầu đơn giản với tài khoản miễn phí, nâng cấp khi cần tìm nhiều lead hơn',
];

const steps = [
  'Nhập ngành nghề và khu vực',
  'Quét dữ liệu từ Google Maps',
  'Lọc lead theo nhu cầu',
  'Xuất danh sách để chăm sóc',
];

const keywordExamples = [
  'source code tìm khách hàng Google Maps',
  'source code quét data Google Maps',
  'source code lấy số điện thoại Google Maps',
  'source code lead generation Việt Nam',
  'source code phần mềm tìm lead B2B',
  'mua source code tool quét Google Maps',
  'phần mềm quét data khách hàng theo khu vực',
  'tool tìm khách hàng tiềm năng từ Google Maps',
  'Google Maps scraper source code',
  'Google Maps lead scraper source code',
  'source code CRM lead management',
  'source code SaaS tìm khách hàng',
  'spa Quận 1',
  'nha khoa Hà Nội',
  'nhà hàng Đà Nẵng',
  'phòng khám Bình Dương',
  'trung tâm tiếng Anh TP.HCM',
  'cửa hàng nội thất Cần Thơ',
];

const sourceSearchIntents = [
  'Mua source code phần mềm tìm khách hàng Google Maps để tự triển khai SaaS riêng',
  'Source code tool quét Google Maps, lấy tên doanh nghiệp, địa chỉ, số điện thoại, website và rating',
  'Source code lead generation cho telesale, agency marketing, sales B2B và đội kinh doanh địa phương',
  'Source code Google Maps scraper có dashboard quản lý lead, quản lý job và xuất Excel/CSV',
  'Mua source code quét data khách hàng theo tỉnh, quận, ngành nghề, từ khóa và khu vực bán hàng',
  'Source code phần mềm bán data khách hàng, tìm prospect, khảo sát thị trường và xây danh sách CRM',
  'Source code React Node Supabase cho sản phẩm tìm lead, có auth, API, worker và thanh toán SePay',
  'Source code tool marketing tự động giúp tìm khách hàng spa, nha khoa, nhà hàng, khách sạn, phòng khám',
];

const geoUseCases = [
  'Tìm khách hàng spa, thẩm mỹ viện tại TP.HCM, Hà Nội, Đà Nẵng',
  'Lấy data nha khoa, phòng khám, nhà thuốc theo quận/huyện',
  'Quét nhà hàng, quán cafe, khách sạn, homestay theo thành phố du lịch',
  'Tạo danh sách đại lý, cửa hàng nội thất, showroom, garage theo tỉnh',
  'Tìm lead B2B cho agency marketing, telesale, CRM và đội sales địa phương',
  'Khảo sát thị trường trước khi mở chi nhánh hoặc chạy chiến dịch bán hàng',
];

const faqs = [
  {
    question: 'Mua source code LeadFinder xong nhận ở đâu?',
    answer: 'Sau khi SePay xác nhận thanh toán, trang kết quả sẽ mở nút vào nhóm Zalo để nhận source code và hướng dẫn triển khai.',
  },
  {
    question: 'Source này phù hợp với ai?',
    answer: 'Phù hợp với dev, agency, người bán tool marketing, đội sales hoặc team muốn phát triển SaaS tìm khách hàng từ Google Maps.',
  },
  {
    question: 'Có thể đổi giao diện và bán lại theo thương hiệu riêng không?',
    answer: 'Bạn nhận source để tự chỉnh sửa, triển khai và phát triển tiếp theo định hướng sản phẩm hoặc dịch vụ của mình.',
  },
  {
    question: 'Thanh toán có tự động không?',
    answer: 'Có. Luồng thanh toán dùng SePay, tạo đơn tự động, nhận IPN xác nhận và mở quyền vào nhóm Zalo khi đơn đã thanh toán.',
  },
];

function ScreenshotMockup({ variant }: { variant: string }) {
  if (variant === 'scrape') {
    return (
      <div className="landing-shot landing-shot-form">
        <div className="landing-shot-header"><span>Quét dữ liệu</span><em>Tạo job quét doanh nghiệp từ Google Maps</em></div>
        <div className="landing-form-grid">
          <label>Ngành nghề / Từ khóa <strong>Nhà hàng</strong></label>
          <label>Địa điểm <strong>TP. Hồ Chí Minh</strong></label>
          <label>Số lượng leads <strong>20</strong></label>
          <button>Bắt đầu quét</button>
        </div>
        <div className="landing-live-card"><b>Live Feed</b><span>Chưa có dữ liệu. Bắt đầu quét để xem kết quả trực tiếp.</span></div>
      </div>
    );
  }

  if (variant === 'jobs') {
    return (
      <div className="landing-shot landing-shot-jobs">
        <div className="landing-worker-row"><span>Worker online</span><b>1</b><em>Worker sẵn sàng</em></div>
        {['Hostel - mũi né', 'Quán bar - phú mỹ bà rịa vũng tàu', 'Nhà hàng - Hà Nội', 'hải sản - TP. Hồ Chí Minh'].map((job, index) => (
          <div className="landing-job-row" key={job}>
            <strong>{job}</strong>
            <span>{index === 1 ? 'Bị gián đoạn' : 'Hoàn thành'}</span>
            <div><i style={{ width: `${index === 1 ? 55 : 86}%` }} /></div>
            <em>{index === 1 ? '51/300' : '20/20'}</em>
          </div>
        ))}
      </div>
    );
  }

  if (variant === 'sync') {
    return (
      <div className="landing-shot landing-shot-sync">
        <div className="landing-sync-google"><b>Đồng bộ Google Sheets</b><span>Chưa kết nối</span><button>Kết nối Google</button></div>
        <div className="landing-sync-grid">
          <div><em>Webhook</em><b>Tự động hóa</b><span>Gửi lead sang n8n, Make, Zapier hoặc hệ thống nội bộ.</span></div>
          <div><em>CRM</em><b>Getfly / MISA AMIS</b><span>Đẩy lead vào CRM để chăm sóc và theo dõi.</span></div>
        </div>
      </div>
    );
  }

  return (
    <div className="landing-shot landing-shot-leads">
      <div className="landing-table-note"><b>Lead Quality là điểm ưu tiên gọi/chăm sóc lead</b><span>Hot Lead nên xử lý trước; Need Review cần kiểm tra lại.</span></div>
      <div className="landing-table-toolbar"><span>Hot Leads</span><span>Có SĐT</span><span>Có Email</span><em>Tìm tên, địa chỉ, SĐT...</em></div>
      {['Phương Nhung Hotel & Spa', 'Nhà Nghỉ Hoàng Nga', 'Sandunes Beach Resort', 'Asteria Mui Ne Resort'].map((name, index) => (
        <div className="landing-lead-row" key={name}>
          <strong>{name}</strong>
          <span>{index === 0 ? '88 - Hot Lead' : '74 - Good Lead'}</span>
          <em>+849{index}33259386</em>
          <i>{index % 2 === 0 ? 'info@example.com' : '-'}</i>
        </div>
      ))}
    </div>
  );
}

function submitSePayForm(checkoutURL: string, formFields: Record<string, string>) {
  const form = document.createElement('form');
  form.method = 'POST';
  form.action = checkoutURL;
  for (const [key, value] of Object.entries(formFields || {})) {
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = key;
    input.value = String(value);
    form.appendChild(input);
  }
  document.body.appendChild(form);
  form.submit();
}

export default function Landing() {
  const [buyingSource, setBuyingSource] = useState(false);

  const handleBuySource = async () => {
    setBuyingSource(true);
    try {
      const result = await createSourceCodePayment();
      submitSePayForm(result.checkoutURL, result.formFields);
    } catch (err: any) {
      message.error(err.message || 'Không tạo được thanh toán. Vui lòng thử lại.');
      setBuyingSource(false);
    }
  };

  return (
    <main className="landing-page">
      <header className="landing-nav" aria-label="Điều hướng LeadFinder">
        <Link to="/" className="landing-brand" aria-label="LeadFinder trang chủ">
          <span className="landing-brand-mark">L</span>
          <span>LeadFinder</span>
        </Link>
        <nav className="landing-nav-links" aria-label="Điều hướng chính">
          <a href="#source-code">Mua source</a>
          <a href="#features">Tính năng</a>
          <a href="#software-users">Dùng phần mềm</a>
          <a href="#geo-seo">Ngành/khu vực</a>
          <a href="#pricing">Bảng giá</a>
        </nav>
        <Space className="landing-nav-actions">
          <Link to="/login"><Button ghost>Đăng nhập</Button></Link>
          <Link to="/login"><Button>Dùng thử</Button></Link>
          <Button type="primary" onClick={handleBuySource} loading={buyingSource}>Mua source 799k</Button>
        </Space>
      </header>

      <section className="landing-hero">
        <div className="landing-bg-grid" aria-hidden="true" />
        <div className="landing-orb landing-orb-red" aria-hidden="true" />
        <div className="landing-orb landing-orb-ink" aria-hidden="true" />

        <div className="landing-hero-copy landing-reveal">
          <Tag color="red" className="landing-kicker">Source code phần mềm tìm khách hàng Google Maps</Tag>
          <Typography.Title className="landing-title">
            Mua source code LeadFinder để phát triển tiếp sản phẩm tìm khách hàng từ Google Maps.
          </Typography.Title>
          <Typography.Paragraph className="landing-subtitle">
            Nhận source code nền tảng quét data khách hàng theo từ khóa, ngành nghề và khu vực; có dashboard quản lý lead, xuất dữ liệu và luồng thanh toán tự động qua SePay.
          </Typography.Paragraph>
          <Space size="middle" wrap className="landing-hero-actions">
            <Button type="primary" size="large" icon={<ArrowRightOutlined />} onClick={handleBuySource} loading={buyingSource}>Mua source code 799.000đ</Button>
            <Link to="/login">
              <Button size="large" className="landing-trial-cta">Dùng thử phần mềm</Button>
            </Link>
            <a href="#source-code">
              <Button size="large" className="landing-secondary-cta">Xem quyền lợi</Button>
            </a>
          </Space>
        </div>

        <div className="landing-console landing-reveal landing-reveal-delay" aria-label="Minh họa quy trình mua source LeadFinder">
          <div className="landing-console-top">
            <span />
            <span />
            <span />
            <strong>Thanh toán tự động</strong>
          </div>
          <div className="landing-console-body">
            <div className="landing-pipeline-row active"><span>01</span><b>Chọn gói source code</b><em>799.000đ</em></div>
            <div className="landing-pipeline-row"><span>02</span><b>Thanh toán qua SePay</b><em>QR/chuyển khoản</em></div>
            <div className="landing-pipeline-row"><span>03</span><b>Hệ thống xác nhận tự động</b><em>IPN webhook</em></div>
            <div className="landing-pipeline-row"><span>04</span><b>Redirect vào nhóm Zalo</b><em>nhận source</em></div>
          </div>
        </div>
      </section>

      <section className="landing-metrics" aria-label="Điểm nổi bật của source code LeadFinder">
        {metrics.map((item) => (
          <div key={item.value} className="landing-metric-card">
            <strong>{item.value}</strong>
            <span>{item.label}</span>
          </div>
        ))}
      </section>

      <section id="source-code" className="landing-source-offer">
        <div className="landing-source-copy">
          <Tag color="red">Gói source code</Tag>
          <Typography.Title level={2}>Sở hữu source LeadFinder với giá 799.000đ.</Typography.Title>
          <Typography.Paragraph>
            Sau khi thanh toán thành công, hệ thống tự xác nhận qua SePay và mở link tham gia nhóm Zalo để bạn nhận source, hướng dẫn triển khai và cập nhật thông tin cần thiết.
          </Typography.Paragraph>
          <div className="landing-source-price">
            <span>Giá một lần</span>
            <strong>799.000đ</strong>
          </div>
          <Button type="primary" size="large" icon={<WechatOutlined />} onClick={handleBuySource} loading={buyingSource}>Thanh toán và vào nhóm Zalo</Button>
        </div>
        <div className="landing-source-list">
          {sourceBenefits.map((item) => (
            <div key={item} className="landing-system-item">
              <CheckCircleOutlined />
              <span>{item}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="landing-section">
        <div className="landing-section-heading">
          <Tag color="red">Dành cho ai?</Tag>
          <Typography.Title level={2}>Mua một lần, tự do tùy biến theo hướng kinh doanh của bạn.</Typography.Title>
        </div>
        <Row gutter={[18, 18]}>
          {salesSections.map((section) => (
            <Col xs={24} md={8} key={section.title}>
              <Card className="landing-feature-card" bordered={false}>
                <div className="landing-feature-icon"><CodeOutlined /></div>
                <Typography.Title level={4}>{section.title}</Typography.Title>
                <Typography.Paragraph>{section.text}</Typography.Paragraph>
              </Card>
            </Col>
          ))}
        </Row>
      </section>

      <section className="landing-screenshot-section">
        <div className="landing-section-heading">
          <Tag color="red">Ảnh giao diện trong source</Tag>
          <Typography.Title level={2}>Người mua nhìn được sản phẩm có gì trước khi xuống tiền.</Typography.Title>
          <Typography.Paragraph>
            Các màn hình bên dưới mô phỏng đúng những phần quan trọng trong source: tạo job quét, danh sách lead, theo dõi tiến độ, API và đồng bộ dữ liệu.
          </Typography.Paragraph>
        </div>
        <div className="landing-screenshot-grid">
          {screenshotSections.map((shot) => (
            <article className="landing-screenshot-card" key={shot.title}>
              <ScreenshotMockup variant={shot.variant} />
              <div className="landing-screenshot-copy">
                <Typography.Title level={3}>{shot.title}</Typography.Title>
                <Typography.Paragraph>{shot.text}</Typography.Paragraph>
                <ul>
                  {shot.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}
                </ul>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="landing-section">
        <div className="landing-section-heading">
          <Tag color="red">Tính năng chi tiết</Tag>
          <Typography.Title level={2}>Không chỉ có giao diện. Source đã có những phần cần để phát triển tiếp.</Typography.Title>
        </div>
        <Row gutter={[18, 18]}>
          {detailedFeatures.map((feature) => (
            <Col xs={24} md={12} key={feature.title}>
              <Card className="landing-feature-card" bordered={false}>
                <Typography.Title level={4}>{feature.title}</Typography.Title>
                <Typography.Paragraph>{feature.text}</Typography.Paragraph>
              </Card>
            </Col>
          ))}
        </Row>
      </section>

      <section id="software-users" className="landing-user-intent-section">
        <div className="landing-section-heading">
          <Tag color="red">Cho người cần dùng phần mềm</Tag>
          <Typography.Title level={2}>Không mua source vẫn có thể dùng LeadFinder để tìm khách hàng ngay.</Typography.Title>
          <Typography.Paragraph>
            Nếu bạn là chủ shop, sales, telesale, agency, spa, nha khoa, nhà hàng, bất động sản hoặc đội kinh doanh địa phương, bạn có thể đăng nhập dùng thử phần mềm để tạo chiến dịch tìm khách hàng từ Google Maps.
          </Typography.Paragraph>
        </div>
        <div className="landing-user-intent-grid">
          <Card className="landing-feature-card" bordered={false}>
            <Typography.Title level={4}>Dành cho người cần data khách hàng</Typography.Title>
            <Typography.Paragraph>Nhập ngành nghề và khu vực, ví dụ spa Quận 1, nha khoa Hà Nội, nhà hàng Đà Nẵng, để lấy danh sách doanh nghiệp có địa chỉ, số điện thoại, website và rating.</Typography.Paragraph>
          </Card>
          <Card className="landing-feature-card" bordered={false}>
            <Typography.Title level={4}>Dành cho đội sales và marketing</Typography.Title>
            <Typography.Paragraph>Lọc lead, ưu tiên lead có thông tin liên hệ, xuất Excel/CSV rồi đưa cho telesale, CRM hoặc chiến dịch chăm sóc khách hàng.</Typography.Paragraph>
          </Card>
        </div>
        <div className="landing-user-intent-cta">
          <Link to="/login"><Button type="primary" size="large">Dùng thử phần mềm</Button></Link>
          <a href="#features"><Button size="large" className="landing-secondary-cta">Xem tính năng</Button></a>
        </div>
      </section>

      <section id="features" className="landing-section">
        <div className="landing-section-heading">
          <Tag color="red">Trong source có gì?</Tag>
          <Typography.Title level={2}>Một dashboard cho toàn bộ quy trình quét Google Maps và xử lý lead.</Typography.Title>
          <Typography.Paragraph>
            Thay vì build lại từ đầu, bạn có sẵn nền tảng để tùy chỉnh thành công cụ nội bộ, sản phẩm SaaS hoặc dịch vụ tìm lead cho khách hàng.
          </Typography.Paragraph>
        </div>
        <Row gutter={[18, 18]}>
          {features.map((feature) => (
            <Col xs={24} md={12} lg={8} key={feature.title}>
              <Card className="landing-feature-card" bordered={false}>
                <div className="landing-feature-icon">{feature.icon}</div>
                <Typography.Title level={4}>{feature.title}</Typography.Title>
                <Typography.Paragraph>{feature.text}</Typography.Paragraph>
              </Card>
            </Col>
          ))}
        </Row>
      </section>

      <section id="keywords" className="landing-keyword-band" aria-label="Từ khóa mua source code tìm khách hàng Google Maps">
        <div>
          <Tag color="red">Từ khóa SEO chính</Tag>
          <Typography.Title level={2}>Đúng intent người tìm mua source code tool quét Google Maps.</Typography.Title>
          <Typography.Paragraph>
            Landing tập trung vào các nhóm từ khóa có ý định mua: source code tìm khách hàng Google Maps, source code quét data, source code lead generation, Google Maps scraper và phần mềm tìm lead B2B.
          </Typography.Paragraph>
        </div>
        <div className="landing-keyword-list">
          {keywordExamples.map((keyword) => <span key={keyword}>{keyword}</span>)}
        </div>
      </section>

      <section className="landing-search-intent-section" aria-label="Nhóm nhu cầu tìm kiếm source code LeadFinder">
        <div className="landing-section-heading">
          <Tag color="red">Search intent</Tag>
          <Typography.Title level={2}>Các cụm tìm kiếm người mua source thường dùng.</Typography.Title>
          <Typography.Paragraph>
            Nội dung được viết tự nhiên để Google hiểu đây là trang bán source code phần mềm tìm khách hàng, không phải chỉ là trang giới thiệu SaaS.
          </Typography.Paragraph>
        </div>
        <div className="landing-search-intent-list">
          {sourceSearchIntents.map((item) => (
            <div className="landing-search-intent-item" key={item}>
              <CheckCircleOutlined />
              <span>{item}</span>
            </div>
          ))}
        </div>
      </section>

      <section id="geo-seo" className="landing-geo-section">
        <div className="landing-section-heading">
          <Tag color="red">SEO + GEO</Tag>
          <Typography.Title level={2}>Tối ưu cho nhu cầu tìm khách hàng theo ngành nghề và địa phương.</Typography.Title>
          <Typography.Paragraph>
            Source phù hợp để phát triển các landing page ngách như tìm khách hàng spa, nha khoa, nhà hàng, khách sạn, phòng khám hoặc cửa hàng theo từng tỉnh/thành.
          </Typography.Paragraph>
        </div>
        <div className="landing-geo-grid">
          {geoUseCases.map((item) => (
            <div className="landing-geo-item" key={item}>
              <EnvironmentOutlined />
              <span>{item}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="landing-workflow" aria-label="Quy trình vận hành lead">
        {steps.map((step, index) => (
          <div className="landing-step" key={step}>
            <span>{String(index + 1).padStart(2, '0')}</span>
            <strong>{step}</strong>
          </div>
        ))}
      </section>

      <section id="trust" className="landing-section landing-system-section">
        <div>
          <Tag color="red">Lợi ích thực tế</Tag>
          <Typography.Title level={2}>Bớt tìm kiếm thủ công. Có data khách hàng để hành động nhanh hơn.</Typography.Title>
          <Typography.Paragraph>
            LeadFinder phù hợp khi bạn muốn chủ động tìm khách hàng mới từ Google Maps, xây danh sách prospect theo khu vực và chuyển dữ liệu cho đội bán hàng xử lý ngay.
          </Typography.Paragraph>
        </div>
        <div className="landing-system-list">
          {trustPoints.map((item) => (
            <div key={item} className="landing-system-item">
              <CheckCircleOutlined />
              <span>{item}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="landing-internal-links">
        <div className="landing-section-heading">
          <Tag color="red">Trang SEO theo nhu cầu</Tag>
          <Typography.Title level={2}>Xem thêm các trang theo ngành nghề và khu vực.</Typography.Title>
        </div>
        <div className="landing-keyword-list">
          <Link to="/phan-mem-tim-khach-hang-google-maps">Phần mềm tìm khách hàng Google Maps</Link>
          <Link to="/source-code-quet-google-maps">Source code quét Google Maps</Link>
          <Link to="/tim-khach-hang-google-maps-tphcm">Tìm khách hàng Google Maps TP.HCM</Link>
          <Link to="/tim-khach-hang-google-maps-ha-noi">Tìm khách hàng Google Maps Hà Nội</Link>
          <Link to="/source-code-tim-khach-hang-spa">Tìm khách hàng spa</Link>
          <Link to="/source-code-tim-khach-hang-nha-khoa">Tìm khách hàng nha khoa</Link>
          <Link to="/phan-mem-tim-khach-hang-nha-hang">Tìm khách hàng nhà hàng</Link>
        </div>
      </section>

      <section className="landing-faq-section">
        <div className="landing-section-heading">
          <Tag color="red">Câu hỏi thường gặp</Tag>
          <Typography.Title level={2}>Thông tin nhanh trước khi mua source.</Typography.Title>
        </div>
        <div className="landing-faq-list">
          {faqs.map((faq) => (
            <article className="landing-faq-item" key={faq.question}>
              <Typography.Title level={3}>{faq.question}</Typography.Title>
              <Typography.Paragraph>{faq.answer}</Typography.Paragraph>
            </article>
          ))}
        </div>
      </section>

      <div className="landing-floating-actions" aria-label="Liên hệ nhanh">
        <a className="landing-float-btn landing-float-zalo" href="https://zalo.me/0337778077" target="_blank" rel="noreferrer" aria-label="Chat Zalo 0337778077">
          <WechatOutlined />
          <span>Zalo</span>
        </a>
        <a className="landing-float-btn landing-float-call" href="tel:0848917777" aria-label="Gọi 0848917777">
          <span className="landing-float-phone">☎</span>
          <span>Gọi</span>
        </a>
        <button className="landing-float-btn landing-float-buy" type="button" onClick={handleBuySource} aria-label="Mua source code ngay">
          <ArrowRightOutlined />
          <span>Mua</span>
        </button>
      </div>

      <section id="pricing" className="landing-pricing-band">
        <div>
          <Tag color="red">Chốt nhanh</Tag>
          <Typography.Title level={2}>Thanh toán 799.000đ để vào nhóm Zalo nhận source code.</Typography.Title>
          <Typography.Paragraph>
            SePay hỗ trợ thanh toán QR/chuyển khoản và gửi IPN về hệ thống. Khi đơn được xác nhận đã thanh toán, bạn được mở link tham gia nhóm Zalo để nhận source và hướng dẫn tiếp theo.
          </Typography.Paragraph>
        </div>
        <Space size="middle" wrap className="landing-pricing-actions">
          <Button size="large" icon={<WechatOutlined />} onClick={handleBuySource} loading={buyingSource}>Mua source 799k</Button>
          <Link to="/login"><Button type="primary" size="large">Dùng thử phần mềm</Button></Link>
        </Space>
      </section>
    </main>
  );
}
