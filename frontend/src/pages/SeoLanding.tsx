import { Button, Card, Tag, Typography } from 'antd';
import { ArrowRightOutlined, CheckCircleOutlined } from '@ant-design/icons';
import { Link, useLocation } from 'react-router';

const isSaas = import.meta.env.VITE_LANDING_MODE === 'saas';

type SeoPage = {
  tag: string;
  title: string;
  description: string;
  bullets: string[];
  examples: string[];
  sections?: { title: string; text: string }[];
};

const saasTopicLinks = [
  ['/phan-mem-tim-khach-hang-google-maps', 'Phần mềm tìm khách hàng Google Maps'],
  ['/phan-mem-quet-google-maps', 'Phần mềm quét Google Maps'],
  ['/ung-dung-quet-google-map', 'Ứng dụng quét Google Map'],
  ['/quet-google-map-mien-phi', 'Quét Google Map miễn phí'],
  ['/marketing-google-map', 'Google Maps marketing'],
  ['/quet-doanh-nghiep', 'Quét doanh nghiệp'],
  ['/tim-khach-hang-google-maps-tphcm', 'TP.HCM'],
  ['/tim-khach-hang-google-maps-ha-noi', 'Hà Nội'],
];

const saasQualityChecks = [
  'Kiểm tra tên doanh nghiệp và địa chỉ để hạn chế trùng lặp.',
  'Ưu tiên bản ghi có số điện thoại, website hoặc rating rõ ràng.',
  'Giữ link Google Maps để sales kiểm tra lại nguồn khi cần.',
  'Ghi chú trạng thái chăm sóc sau mỗi cuộc gọi hoặc lần liên hệ.',
  'Xuất Excel/CSV để chia danh sách cho telesale hoặc nhập CRM.',
];

const saasTrustNotes = [
  ['Nguồn dữ liệu', 'LeadsFinder xử lý thông tin doanh nghiệp công khai trên Google Maps như tên, địa chỉ, website, rating và số điện thoại nếu có.'],
  ['Giới hạn dữ liệu', 'Không phải doanh nghiệp nào cũng công khai số điện thoại, vì vậy tỷ lệ có số phụ thuộc vào dữ liệu thực tế trên Google Maps.'],
  ['Quy trình sử dụng', 'Dữ liệu sau khi quét nên được lọc, ghi chú, phân công và chăm sóc theo quy trình sales rõ ràng.'],
];

function buildSaasSnippet(page: SeoPage, pathname: string) {
  const topic = page.tag.toLowerCase();
  const definition = `${page.tag} giúp đội sales tạo danh sách khách hàng tiềm năng từ Google Maps theo ngành và khu vực. Dữ liệu được gom về dashboard để lọc số điện thoại nếu có, kiểm tra địa chỉ, ghi chú trạng thái và xuất Excel/CSV cho telesale hoặc CRM.`;
  const how = pathname.includes('mien-phi')
    ? 'Bạn có thể dùng thử quy trình bằng cách tạo tài khoản, chọn ngành/khu vực, tạo chiến dịch mẫu, xem dữ liệu công khai và kiểm tra cách xuất Excel/CSV trước khi triển khai rộng hơn.'
    : `Để dùng ${topic}, hãy chọn nhóm khách hàng cần tìm, nhập khu vực bán hàng, tạo chiến dịch, lọc dữ liệu có thông tin liên hệ và chia danh sách cho người phụ trách chăm sóc.`;
  const fit = `${page.tag} phù hợp với sales B2B, telesale, agency marketing và chủ doanh nghiệp cần tìm khách hàng địa phương dựa trên dữ liệu doanh nghiệp công khai.`;
  return [
    [`${page.tag} là gì?`, definition],
    [`Cách dùng ${page.tag} như thế nào?`, how],
    [`${page.tag} phù hợp với ai?`, fit],
  ];
}

function buildSaasHowTo(page: SeoPage) {
  return [
    `Xác định mục tiêu: ${page.tag.toLowerCase()} để tìm nhóm khách hàng nào.`,
    'Chọn ngành nghề, tỉnh/thành, quận/huyện hoặc khu vực bán hàng.',
    'Tạo chiến dịch và đặt số lượng khách hàng cần thu thập.',
    'Theo dõi tiến trình xử lý trong dashboard LeadsFinder.',
    'Lọc bản ghi có số điện thoại, website, rating hoặc địa chỉ rõ ràng.',
    'Xuất Excel/CSV hoặc chuyển dữ liệu sang CRM để đội sales chăm sóc.',
  ];
}

const sourcePages: Record<string, SeoPage> = {
  '/phan-mem-tim-khach-hang-google-maps': {
    tag: 'Phần mềm tìm khách hàng',
    title: 'Phần mềm tìm khách hàng Google Maps cho sales, telesale và agency.',
    description: 'LeadFinder giúp tạo danh sách khách hàng tiềm năng từ Google Maps theo ngành nghề, tỉnh/thành, quận/huyện và khu vực bán hàng. Phù hợp cho đội sales cần data để gọi điện, chăm sóc hoặc nhập CRM.',
    bullets: ['Tìm doanh nghiệp theo từ khóa và địa phương', 'Lưu tên, địa chỉ, số điện thoại, website, rating', 'Xuất Excel/CSV cho telesale và CRM', 'Có thể dùng thử phần mềm hoặc mua source code để phát triển tiếp'],
    examples: ['spa Quận 1', 'nha khoa Hà Nội', 'nhà hàng Đà Nẵng', 'phòng khám Bình Dương'],
  },
  '/source-code-quet-google-maps': {
    tag: 'Source code Google Maps scraper',
    title: 'Source code quét Google Maps, tìm lead và quản lý data khách hàng.',
    description: 'Mua source code LeadFinder để phát triển tool Google Maps scraper, lead generation, quản lý job quét, dashboard lead, xuất dữ liệu và thanh toán tự động qua SePay.',
    bullets: ['Frontend React/Vite và backend API', 'Dashboard quản lý lead và job quét', 'Luồng thanh toán SePay, IPN, payment result', 'Phù hợp dev, agency và team muốn build SaaS riêng'],
    examples: ['source code quét data Google Maps', 'Google Maps lead scraper source code', 'source code lead generation', 'source code SaaS tìm khách hàng'],
  },
  '/tim-khach-hang-google-maps-tphcm': {
    tag: 'GEO TP.HCM',
    title: 'Tìm khách hàng Google Maps tại TP.HCM theo ngành nghề và quận.',
    description: 'Dùng LeadFinder để tìm lead tại TP.HCM theo khu vực như Quận 1, Quận 3, Bình Thạnh, Tân Bình, Thủ Đức và các nhóm ngành spa, nha khoa, nhà hàng, showroom, phòng khám.',
    bullets: ['Tìm lead theo quận/huyện tại TP.HCM', 'Phù hợp sales địa phương và agency marketing', 'Xuất danh sách để gọi điện hoặc chạy remarketing', 'Có thể tùy biến source cho thị trường TP.HCM'],
    examples: ['spa Quận 1', 'nha khoa Bình Thạnh', 'nhà hàng Thủ Đức', 'showroom Tân Bình'],
  },
  '/tim-khach-hang-google-maps-ha-noi': {
    tag: 'GEO Hà Nội',
    title: 'Tìm khách hàng Google Maps tại Hà Nội cho đội sales và marketing.',
    description: 'Tạo danh sách doanh nghiệp tại Hà Nội theo từ khóa và quận như Cầu Giấy, Đống Đa, Ba Đình, Hoàn Kiếm, Thanh Xuân. Phù hợp tìm khách hàng B2B, spa, nha khoa, phòng khám, trung tâm giáo dục.',
    bullets: ['Tìm data doanh nghiệp theo quận tại Hà Nội', 'Gom số điện thoại, website, địa chỉ, rating', 'Xuất Excel/CSV để chăm sóc khách hàng', 'Dùng thử phần mềm hoặc mua source code để mở rộng'],
    examples: ['nha khoa Cầu Giấy', 'spa Đống Đa', 'trung tâm tiếng Anh Thanh Xuân', 'phòng khám Ba Đình'],
  },
  '/source-code-tim-khach-hang-spa': {
    tag: 'Ngành spa/thẩm mỹ',
    title: 'Source code và phần mềm tìm khách hàng spa, thẩm mỹ viện từ Google Maps.',
    description: 'LeadFinder phù hợp để tìm danh sách spa, thẩm mỹ viện, clinic làm đẹp theo khu vực. Người mua source có thể phát triển thành tool bán data hoặc SaaS cho ngành làm đẹp.',
    bullets: ['Tìm spa theo quận, thành phố, khu vực', 'Ưu tiên lead có số điện thoại, website, rating', 'Xuất danh sách cho telesale hoặc CRM', 'Tùy biến source để bán dịch vụ data ngành spa'],
    examples: ['spa Quận 1', 'thẩm mỹ viện Hà Nội', 'clinic làm đẹp Đà Nẵng', 'spa Bình Dương'],
  },
  '/source-code-tim-khach-hang-nha-khoa': {
    tag: 'Ngành nha khoa/phòng khám',
    title: 'Source code tìm khách hàng nha khoa, phòng khám và dịch vụ y tế.',
    description: 'Dùng LeadFinder để quét danh sách nha khoa, phòng khám, nhà thuốc, trung tâm y tế theo địa phương. Source phù hợp để phát triển tool lead generation cho ngành healthcare.',
    bullets: ['Tìm nha khoa và phòng khám theo tỉnh/thành', 'Lấy địa chỉ, điện thoại, website, rating', 'Phù hợp agency chạy marketing ngành y tế', 'Có thể mở rộng thành sản phẩm SaaS ngách'],
    examples: ['nha khoa Hà Nội', 'phòng khám TP.HCM', 'nhà thuốc Đà Nẵng', 'nha khoa Cần Thơ'],
  },
  '/phan-mem-tim-khach-hang-nha-hang': {
    tag: 'Ngành nhà hàng/khách sạn',
    title: 'Phần mềm tìm khách hàng nhà hàng, khách sạn, homestay từ Google Maps.',
    description: 'Tìm danh sách nhà hàng, quán cafe, khách sạn, homestay, resort theo địa phương để bán dịch vụ, phần mềm, nguyên liệu, thiết bị hoặc giải pháp marketing.',
    bullets: ['Quét nhà hàng, cafe, khách sạn theo khu vực', 'Lọc lead có số điện thoại và website', 'Xuất file cho sales B2B', 'Phù hợp khảo sát thị trường du lịch/dịch vụ'],
    examples: ['nhà hàng Đà Nẵng', 'khách sạn Nha Trang', 'homestay Đà Lạt', 'quán cafe TP.HCM'],
  },
};

const saasPages: Record<string, SeoPage> = {
  '/phan-mem-tim-khach-hang-google-maps': {
    tag: 'Phần mềm tìm khách hàng',
    title: 'Phần mềm tìm khách hàng Google Maps cho đội sales và telesale.',
    description: 'LeadsFinder giúp tạo chiến dịch tìm khách hàng từ Google Maps, quét dữ liệu doanh nghiệp theo ngành/khu vực, lọc lead có số điện thoại và xuất Excel/CSV để chăm sóc khách hàng nhanh hơn.',
    bullets: ['Tạo chiến dịch theo ngành nghề, tỉnh/thành, quận/huyện', 'Lọc lead có số điện thoại, địa chỉ, đánh giá và website', 'Quản lý tiến trình quét Google Maps trong dashboard', 'Xuất Excel/CSV cho sales, telesale hoặc CRM'],
    examples: ['spa Quận 1', 'nha khoa Hà Nội', 'dịch vụ kế toán TP.HCM', 'nhà hàng Đà Nẵng'],
    sections: [
      { title: 'Khi nào nên dùng phần mềm tìm khách hàng Google Maps?', text: 'Khi đội sales cần danh sách doanh nghiệp theo khu vực nhưng không muốn mất thời gian mở từng địa điểm, copy từng số điện thoại và tự kiểm tra trùng lặp.' },
      { title: 'LeadsFinder hỗ trợ gì cho sales?', text: 'Hệ thống gom dữ liệu công khai về một dashboard, giúp lọc lead có thông tin liên hệ, theo dõi job đang chạy và xuất file cho người phụ trách chăm sóc.' },
    ],
  },
  '/phan-mem-quet-google-maps': {
    tag: 'Phần mềm quét Google Maps',
    title: 'Phần mềm quét Google Maps để tìm danh sách doanh nghiệp theo khu vực.',
    description: 'Ứng dụng quét Google Maps giúp lấy danh sách doanh nghiệp công khai theo ngành nghề, địa điểm, bán kính; phù hợp cho sales B2B, telesale và đội marketing địa phương.',
    bullets: ['Quét doanh nghiệp theo ngành và khu vực cụ thể', 'Ưu tiên lead có số điện thoại để gọi ngay', 'Theo dõi số lead đã lấy và trạng thái chiến dịch', 'Tải dữ liệu ra Excel/CSV để phân chia cho sales'],
    examples: ['phần mềm quét Google Maps', 'ứng dụng quét Google Map', 'quét doanh nghiệp quanh khu vực', 'quét data Google Maps'],
    sections: [
      { title: 'Quét Google Maps là gì?', text: 'Đây là cách thu thập thông tin doanh nghiệp đang công khai trên Google Maps, ví dụ tên cửa hàng, địa chỉ, số điện thoại nếu có, website, đánh giá và link bản đồ.' },
      { title: 'Dùng để làm gì?', text: 'Doanh nghiệp có thể xây danh sách khách hàng tiềm năng theo ngành, chia cho sales gọi điện, khảo sát thị trường hoặc triển khai Google Maps marketing có kiểm soát.' },
    ],
  },
  '/ung-dung-quet-google-map': {
    tag: 'Ứng dụng quét Google Map',
    title: 'Ứng dụng quét Google Map cho doanh nghiệp cần data khách hàng tiềm năng.',
    description: 'LeadsFinder là ứng dụng quét Google Map trên nền web, giúp tạo job tìm doanh nghiệp theo ngành/khu vực, quản lý lead tập trung và xuất dữ liệu cho đội kinh doanh.',
    bullets: ['Không cần cài đặt phần mềm trên máy cá nhân', 'Tạo job quét theo ngành, địa phương và số lượng mong muốn', 'Lưu lead về dashboard để lọc, ghi chú và kiểm tra', 'Phù hợp chủ doanh nghiệp, agency, sales và telesale'],
    examples: ['ứng dụng quét Google Map', 'app quét Google Maps', 'quét địa điểm Google Maps', 'quét doanh nghiệp Google Map'],
    sections: [
      { title: 'Vì sao nên dùng ứng dụng web?', text: 'Đội sales có thể đăng nhập, tạo chiến dịch và theo dõi tiến trình ở cùng một nơi thay vì gửi file qua lại hoặc phụ thuộc vào một máy tính cố định.' },
      { title: 'Dữ liệu cần được kiểm soát', text: 'Danh sách lead nên được lọc theo trạng thái, tránh trùng lặp và có thể xuất file khi cần bàn giao cho người chăm sóc.' },
    ],
  },
  '/quet-google-map-mien-phi': {
    tag: 'Quét Google Map miễn phí',
    title: 'Quét Google Map miễn phí để thử cách tìm khách hàng theo khu vực.',
    description: 'Dùng thử LeadsFinder để tạo chiến dịch quét Google Maps, kiểm tra dữ liệu doanh nghiệp công khai và đánh giá quy trình trước khi dùng cho đội sales.',
    bullets: ['Tạo tài khoản để trải nghiệm quy trình quét Google Maps', 'Xem dữ liệu mẫu gồm tên doanh nghiệp, địa chỉ, số điện thoại nếu có', 'Kiểm tra cách lọc lead và xuất Excel/CSV', 'Phù hợp trước khi triển khai cho đội sales lớn hơn'],
    examples: ['quét Google Map miễn phí', 'dùng thử quét Google Maps', 'quét data Google Maps miễn phí', 'tìm khách hàng Google Maps miễn phí'],
    sections: [
      { title: 'Miễn phí nên hiểu như thế nào?', text: 'Gói dùng thử giúp bạn kiểm tra quy trình và chất lượng dữ liệu trước. Số lượng lead hoặc tính năng nâng cao có thể phụ thuộc chính sách tài khoản.' },
      { title: 'Không hứa dữ liệu tuyệt đối', text: 'Số điện thoại và website phụ thuộc vào thông tin doanh nghiệp công khai trên Google Maps. LeadsFinder giúp tiết kiệm thời gian thu thập, lọc và quản lý.' },
    ],
  },
  '/marketing-google-map': {
    tag: 'Marketing Google Map',
    title: 'Marketing Google Map hiệu quả hơn với danh sách lead theo ngành và khu vực.',
    description: 'LeadsFinder hỗ trợ Google Maps marketing bằng cách tạo danh sách doanh nghiệp mục tiêu, lọc lead có thông tin liên hệ và xuất dữ liệu cho đội sales hoặc chiến dịch chăm sóc.',
    bullets: ['Xây danh sách doanh nghiệp theo vị trí địa lý', 'Phân nhóm lead theo ngành, quận, tỉnh hoặc khu vực bán hàng', 'Dùng cho telesale, khảo sát, chăm sóc hoặc remarketing', 'Theo dõi chiến dịch để tránh trùng dữ liệu giữa nhiều nhân sự'],
    examples: ['marketing Google Map', 'Google Maps marketing', 'tìm khách hàng địa phương', 'data doanh nghiệp theo khu vực'],
    sections: [
      { title: 'Google Maps marketing cần dữ liệu rõ ràng', text: 'Trước khi gọi điện hoặc chăm sóc, đội sales cần biết doanh nghiệp nào phù hợp, ở khu vực nào, có số điện thoại hay chưa và đã được xử lý bởi ai.' },
      { title: 'Từ bản đồ đến pipeline sales', text: 'LeadsFinder biến quá trình tìm kiếm trên bản đồ thành danh sách lead có thể lọc, ghi chú, xuất file và đồng bộ sang quy trình bán hàng.' },
    ],
  },
  '/quet-doanh-nghiep': {
    tag: 'Quét doanh nghiệp',
    title: 'Quét doanh nghiệp theo ngành nghề và địa phương từ Google Maps.',
    description: 'Tạo danh sách doanh nghiệp theo khu vực, lọc số điện thoại, địa chỉ, website, đánh giá và xuất Excel/CSV để sales B2B chăm sóc nhanh hơn.',
    bullets: ['Quét doanh nghiệp theo tỉnh, thành phố, quận/huyện', 'Phù hợp B2B, agency, nhà cung cấp dịch vụ và telesale', 'Giảm nhập liệu thủ công và hạn chế trùng data', 'Có dashboard quản lý trạng thái lead và chiến dịch'],
    examples: ['quét doanh nghiệp TP.HCM', 'quét doanh nghiệp Hà Nội', 'quét công ty dịch vụ kế toán', 'quét nhà hàng khách sạn'],
    sections: [
      { title: 'Quét doanh nghiệp giúp gì cho B2B?', text: 'Đội B2B thường cần tìm công ty, cửa hàng hoặc địa điểm kinh doanh trong một khu vực cụ thể. LeadsFinder giúp gom dữ liệu để sales có danh sách gọi nhanh hơn.' },
      { title: 'Tập trung vào lead có thể hành động', text: 'Thay vì chỉ có tên doanh nghiệp, hệ thống ưu tiên thông tin liên hệ, địa chỉ, website, đánh giá và trạng thái chăm sóc.' },
    ],
  },
  '/tim-khach-hang-google-maps-tphcm': {
    tag: 'TP.HCM',
    title: 'Tìm khách hàng Google Maps tại TP.HCM theo ngành và quận.',
    description: 'Quét Google Maps tại TP.HCM theo khu vực như Quận 1, Quận 3, Bình Thạnh, Tân Bình, Thủ Đức để có danh sách doanh nghiệp cho sales và marketing.',
    bullets: ['Tìm lead theo quận/huyện tại TP.HCM', 'Lọc doanh nghiệp có số điện thoại và địa chỉ rõ ràng', 'Xuất danh sách cho telesale hoặc CRM', 'Phù hợp spa, nha khoa, nhà hàng, dịch vụ B2B'],
    examples: ['spa Quận 1', 'dịch vụ kế toán TP.HCM', 'nha khoa Bình Thạnh', 'nhà hàng Thủ Đức'],
  },
  '/tim-khach-hang-google-maps-ha-noi': {
    tag: 'Hà Nội',
    title: 'Tìm khách hàng Google Maps tại Hà Nội cho sales và marketing địa phương.',
    description: 'Tạo danh sách doanh nghiệp tại Hà Nội theo quận như Cầu Giấy, Đống Đa, Ba Đình, Hoàn Kiếm, Thanh Xuân; lọc lead có số điện thoại và xuất Excel/CSV.',
    bullets: ['Tìm data doanh nghiệp theo quận tại Hà Nội', 'Gom số điện thoại, website, địa chỉ và đánh giá', 'Theo dõi tiến trình chiến dịch trong dashboard', 'Dùng cho sales B2B, telesale và agency'],
    examples: ['nha khoa Cầu Giấy', 'spa Đống Đa', 'trung tâm tiếng Anh Thanh Xuân', 'phòng khám Ba Đình'],
  },
};

export default function SeoLanding() {
  const { pathname } = useLocation();
  const pages = isSaas ? saasPages : sourcePages;
  const page = pages[pathname] || pages['/phan-mem-tim-khach-hang-google-maps'];
  const snippetAnswers = isSaas ? buildSaasSnippet(page, pathname) : [];
  const howToSteps = isSaas ? buildSaasHowTo(page) : [];
  const relatedLinks = isSaas ? saasTopicLinks.filter(([href]) => href !== pathname).slice(0, 5) : [];

  return (
    <main className="seo-page">
      <header className="seo-nav">
        <Link to="/" className="landing-brand"><span className="landing-brand-mark">L</span><span>LeadFinder</span></Link>
        <div className="seo-nav-actions">
          <Link to="/register"><Button>Dùng thử miễn phí</Button></Link>
          {!isSaas && <Link to="/#source-code"><Button type="primary">Mua source 799k</Button></Link>}
        </div>
      </header>

      <nav className="seo-breadcrumb" aria-label="Breadcrumb"><Link to="/">Trang chủ</Link><span>/</span><span>{page.tag}</span></nav>

      {isSaas && <nav className="seo-jump-nav" aria-label="Mục lục"><a href="#answer">Tổng quan</a><a href="#snippet">Câu trả lời nhanh</a><a href="#howto">Cách làm</a><a href="#quality">Chất lượng dữ liệu</a><a href="#trust">Tin cậy</a><a href="#related">Chủ đề liên quan</a></nav>}

      <section id="answer" className="seo-hero">
        <Tag color="red">{page.tag}</Tag>
        <Typography.Title>{page.title}</Typography.Title>
        <Typography.Paragraph>{page.description}</Typography.Paragraph>
        <div className="seo-actions">
          <Link to="/register"><Button type="primary" size="large" icon={<ArrowRightOutlined />}>Dùng thử phần mềm</Button></Link>
          <Link to="/"><Button size="large">Xem tổng quan</Button></Link>
        </div>
      </section>

      <section className="seo-grid">
        <Card className="landing-feature-card" bordered={false}>
          <Typography.Title level={2}>Phù hợp khi bạn cần tìm lead thật để hành động.</Typography.Title>
          <div className="seo-list">
            {page.bullets.map((item) => <p key={item}><CheckCircleOutlined /> <span>{item}</span></p>)}
          </div>
        </Card>
        <Card className="landing-feature-card" bordered={false}>
          <Typography.Title level={2}>Ví dụ nhu cầu thường gặp.</Typography.Title>
          <div className="landing-keyword-list seo-keywords">
            {page.examples.map((item) => <span key={item}>{item}</span>)}
          </div>
        </Card>
      </section>

      {isSaas && <section id="snippet" className="seo-copy-block seo-snippet-block"><Typography.Title level={2}>Câu trả lời nhanh về {page.tag}</Typography.Title><div className="seo-answer-grid">{snippetAnswers.map((item) => <article key={item[0]}><Typography.Title level={3}>{item[0]}</Typography.Title><Typography.Paragraph>{item[1]}</Typography.Paragraph></article>)}</div></section>}

      {isSaas && <section id="howto" className="seo-copy-block seo-howto-block"><Typography.Title level={2}>Cách triển khai {page.tag} với LeadsFinder</Typography.Title><ol>{howToSteps.map((step) => <li key={step}>{step}</li>)}</ol></section>}

      <section className="seo-copy-block">
        {(page.sections || []).map((section) => (
          <div key={section.title} className="seo-copy-section">
            <Typography.Title level={2}>{section.title}</Typography.Title>
            <Typography.Paragraph>{section.text}</Typography.Paragraph>
          </div>
        ))}
        <Typography.Title level={2}>{isSaas ? 'LeadsFinder tập trung vào quy trình sales thực tế.' : 'LeadFinder kết hợp nhu cầu dùng phần mềm và mua source code.'}</Typography.Title>
        <Typography.Paragraph>
          {isSaas
            ? 'Người dùng có thể đăng nhập để tạo chiến dịch quét Google Maps theo ngành nghề và khu vực, lọc lead có số điện thoại, ghi chú trạng thái chăm sóc và xuất dữ liệu cho telesale hoặc CRM.'
            : 'Người dùng cuối có thể đăng nhập để dùng thử phần mềm tìm khách hàng Google Maps, tạo chiến dịch theo ngành nghề và khu vực, sau đó xuất dữ liệu cho telesale hoặc CRM. Người muốn phát triển sản phẩm có thể mua source code để tùy biến giao diện, thêm tính năng, đổi mô hình giá và triển khai thành SaaS riêng.'}
        </Typography.Paragraph>
        <Typography.Paragraph>
          {isSaas
            ? 'Các trang nội dung theo nhu cầu giúp giải thích rõ hơn về phần mềm quét Google Maps, ứng dụng quét Google Map, quét Google Map miễn phí, marketing Google Map và quét doanh nghiệp theo địa phương.'
            : 'Các trang SEO theo ngành và địa phương giúp Google hiểu rõ LeadFinder liên quan đến tìm khách hàng Google Maps, quét data doanh nghiệp, Google Maps scraper, lead generation, tìm lead B2B, tìm khách hàng theo tỉnh/thành và phần mềm hỗ trợ sales địa phương.'}
        </Typography.Paragraph>
      </section>

      {isSaas && <section id="quality" className="seo-copy-block seo-quality-block"><Typography.Title level={2}>Cách kiểm soát chất lượng dữ liệu sau khi quét</Typography.Title><div className="seo-list">{saasQualityChecks.map((item) => <p key={item}><CheckCircleOutlined /> <span>{item}</span></p>)}</div></section>}

      {isSaas && <section id="trust" className="seo-copy-block seo-trust-block"><Typography.Title level={2}>Tín hiệu tin cậy và giới hạn dữ liệu</Typography.Title><div className="seo-answer-grid">{saasTrustNotes.map((item) => <article key={item[0]}><Typography.Title level={3}>{item[0]}</Typography.Title><Typography.Paragraph>{item[1]}</Typography.Paragraph></article>)}</div><Typography.Paragraph className="seo-author-note">Nội dung được cập nhật bởi LeadsFinder Team ngày 13/05/2026 dựa trên quy trình vận hành sản phẩm: tạo chiến dịch, xử lý dữ liệu công khai, lọc khách hàng tiềm năng và xuất dữ liệu cho sales.</Typography.Paragraph></section>}

      {isSaas && <section id="related" className="seo-copy-block seo-related-block"><Typography.Title level={2}>Chủ đề liên quan trong cụm quét Google Maps</Typography.Title><div className="seo-related-links">{relatedLinks.map(([href, label]) => <Link key={href} to={href}>{label}</Link>)}</div></section>}
    </main>
  );
}
