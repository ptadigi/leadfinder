import { Link } from 'react-router';
import {
  ArrowRightOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloudSyncOutlined,
  DatabaseOutlined,
  EnvironmentOutlined,
  FileExcelOutlined,
  FilterOutlined,
  SearchOutlined,
  TeamOutlined,
} from '@ant-design/icons';

const steps = [
  ['01', 'Chọn ngành/khu vực', 'Nhập nhóm khách hàng cần tìm, chọn tỉnh, quận hoặc khu vực muốn mở rộng.'],
  ['02', 'Tạo chiến dịch', 'Cấu hình số lượng khách hàng mong muốn, bán kính tìm kiếm và để hệ thống tự xử lý.'],
  ['03', 'Lọc khách hàng tiềm năng', 'Ưu tiên doanh nghiệp có số điện thoại, đánh giá tốt, địa chỉ rõ ràng.'],
  ['04', 'Xuất file hoặc chuyển CRM', 'Tải Excel/CSV cho telesale hoặc đồng bộ về hệ thống đang dùng.'],
];

const features = [
  { icon: <SearchOutlined />, title: 'Tạo chiến dịch tìm kiếm', text: 'Nhập ngành, địa điểm, bán kính và số lượng khách hàng mong muốn. Phù hợp khi cần mở rộng data theo từng khu vực.' },
  { icon: <DatabaseOutlined />, title: 'Quản lý khách hàng tiềm năng', text: 'Lưu tên doanh nghiệp, số điện thoại, địa chỉ, đánh giá, link bản đồ, website và ghi chú chăm sóc.' },
  { icon: <FilterOutlined />, title: 'Lọc dữ liệu chất lượng', text: 'Ưu tiên khách hàng có số điện thoại, rating tốt, trạng thái hoạt động rõ và thông tin đủ để sales gọi ngay.' },
  { icon: <ClockCircleOutlined />, title: 'Theo dõi tiến trình', text: 'Biết chiến dịch nào đang chạy, đã hoàn tất, bị lỗi hoặc đã lấy được bao nhiêu khách hàng tiềm năng.' },
  { icon: <FileExcelOutlined />, title: 'Xuất Excel/CSV', text: 'Tải danh sách sạch, dễ chia cho telesale, marketing hoặc nhập vào hệ thống nội bộ.' },
  { icon: <CloudSyncOutlined />, title: 'Đồng bộ CRM/webhook', text: 'Chuyển khách hàng mới về CRM, sheet hoặc quy trình chăm sóc khách hàng hiện có của đội sales.' },
];

const gallery = [
  { title: 'Form tạo chiến dịch', desc: 'Chọn ngành, địa điểm, bán kính, số lượng khách hàng.', image: '/landing-saas/saas-campaign-form.jpg' },
  { title: 'Bảng quản lý khách hàng', desc: 'Theo dõi SĐT, địa chỉ, rating, trạng thái chăm sóc.', image: '/landing-saas/saas-leads-table.jpg' },
  { title: 'Tiến trình xử lý', desc: 'Nắm rõ chiến dịch đang chạy, hoàn tất hoặc cần kiểm tra.', image: '/landing-saas/saas-job-progress.jpg' },
  { title: 'Xuất dữ liệu & CRM', desc: 'Tải Excel/CSV hoặc chuyển sang hệ thống đang dùng.', image: '/landing-saas/saas-export-crm.jpg' },
];

const industries = ['Spa & thẩm mỹ', 'Nha khoa & phòng khám', 'Nhà hàng / cafe', 'Bất động sản', 'Giáo dục', 'Dịch vụ địa phương', 'B2B suppliers', 'Agency marketing'];
const benefits = ['Tiết kiệm thời gian tìm data thủ công', 'Giảm nhập liệu lặp lại cho đội sales', 'Có dữ liệu để gọi và chăm sóc ngay', 'Dễ chia danh sách cho từng nhân sự', 'Kiểm soát tiến trình từng chiến dịch'];
const trustSignals = [
  ['Dữ liệu công khai', 'LeadsFinder chỉ xử lý thông tin doanh nghiệp công khai trên Google Maps như tên, địa chỉ, website, rating và số điện thoại nếu có.'],
  ['Không cam kết 100% số điện thoại', 'Tỷ lệ có số điện thoại phụ thuộc vào dữ liệu mà từng doanh nghiệp công khai, giúp kỳ vọng minh bạch hơn khi dùng thử.'],
  ['Phù hợp quy trình sales thật', 'Dữ liệu được đưa về dashboard để lọc trùng, phân công, ghi chú trạng thái và xuất file cho telesale hoặc CRM.'],
];
const useCases = [
  ['Sales B2B', 'Tìm công ty, cửa hàng, nhà cung cấp hoặc địa điểm kinh doanh theo ngành và khu vực phụ trách.'],
  ['Telesale', 'Có danh sách khách hàng tiềm năng rõ tên, địa chỉ, số điện thoại nếu có để gọi và cập nhật trạng thái.'],
  ['Agency marketing', 'Khảo sát thị trường địa phương, lập danh sách doanh nghiệp mục tiêu và chia data cho từng chiến dịch.'],
  ['Chủ doanh nghiệp địa phương', 'Tìm khách hàng quanh khu vực bán hàng thay vì mở từng địa điểm trên bản đồ và copy thủ công.'],
];
const qualityChecks = ['Lọc trùng tên doanh nghiệp và địa chỉ', 'Ưu tiên bản ghi có số điện thoại hoặc website', 'Giữ link bản đồ để kiểm tra lại nguồn', 'Ghi chú trạng thái chăm sóc sau khi gọi', 'Xuất Excel/CSV để bàn giao rõ ràng'];
const dataFields = ['Tên doanh nghiệp', 'Số điện thoại nếu có', 'Địa chỉ chi tiết', 'Đánh giá và rating', 'Website / link bản đồ', 'Ghi chú chăm sóc'];
const snippetAnswers = [
  ['Phần mềm quét Google Maps là gì?', 'Phần mềm quét Google Maps là công cụ giúp thu thập thông tin doanh nghiệp công khai trên Google Maps theo ngành và khu vực. Dữ liệu thường gồm tên, địa chỉ, số điện thoại nếu có, website, đánh giá và link bản đồ để tạo danh sách khách hàng tiềm năng cho sales.'],
  ['Google Maps marketing là gì?', 'Google Maps marketing là cách khai thác dữ liệu địa điểm và doanh nghiệp trên Google Maps để tìm khách hàng địa phương, phân nhóm theo khu vực, gọi điện chăm sóc và triển khai chiến dịch bán hàng phù hợp.'],
  ['LeadsFinder có lấy được số điện thoại không?', 'LeadsFinder đưa số điện thoại vào danh sách nếu doanh nghiệp công khai thông tin này trên Google Maps. Tỷ lệ có số điện thoại phụ thuộc vào dữ liệu công khai của từng doanh nghiệp và không được cam kết đủ 100%.'],
];
const howToSteps = [
  'Nhập ngành nghề hoặc nhóm khách hàng cần tìm.',
  'Chọn tỉnh, quận, phường hoặc khu vực bán hàng.',
  'Cấu hình số lượng khách hàng và bán kính tìm kiếm.',
  'Tạo chiến dịch để hệ thống quét dữ liệu công khai.',
  'Lọc khách hàng có số điện thoại, website hoặc rating tốt.',
  'Xuất Excel/CSV hoặc chuyển dữ liệu sang CRM để chăm sóc.',
];
const jumpLinks = [
  ['#answer', 'LeadsFinder là gì?'],
  ['#snippet', 'Câu trả lời nhanh'],
  ['#howto', 'Cách quét Google Maps'],
  ['#steps', 'Quy trình 4 bước'],
  ['#features', 'Tính năng'],
  ['#data', 'Dữ liệu nhận được'],
  ['#topics', 'Chủ đề liên quan'],
  ['#usecases', 'Ứng dụng thực tế'],
  ['#trust', 'Tín hiệu tin cậy'],
  ['#faq', 'FAQ'],
];
const topicLinks = [
  ['/phan-mem-quet-google-maps', 'Phần mềm quét Google Maps', 'Tìm hiểu cách quét doanh nghiệp theo ngành và khu vực.'],
  ['/ung-dung-quet-google-map', 'Ứng dụng quét Google Map', 'Dùng trên web để tạo chiến dịch và quản lý dữ liệu tập trung.'],
  ['/quet-google-map-mien-phi', 'Quét Google Map miễn phí', 'Thử quy trình tìm khách hàng trước khi triển khai cho đội sales.'],
  ['/marketing-google-map', 'Google Maps marketing', 'Xây dựng danh sách doanh nghiệp mục tiêu cho chiến dịch địa phương.'],
  ['/quet-doanh-nghiep', 'Quét doanh nghiệp', 'Tạo data doanh nghiệp B2B theo ngành nghề, tỉnh/thành hoặc quận/huyện.'],
];
const comparisons = [
  ['Mục tiêu', 'Tạo danh sách doanh nghiệp theo ngành/khu vực để sales chăm sóc'],
  ['Dữ liệu', 'Tên, địa chỉ, số điện thoại nếu có, website, rating, link bản đồ'],
  ['Đầu ra', 'Dashboard quản lý khách hàng tiềm năng, Excel/CSV, CRM/webhook'],
  ['Phù hợp', 'Sales B2B, telesale, agency, chủ doanh nghiệp, marketing địa phương'],
];
const painPoints = ['Tìm từng doanh nghiệp trên bản đồ mất nhiều thời gian', 'Copy số điện thoại thủ công dễ sai và dễ trùng', 'Khó chia danh sách cho nhiều sales cùng xử lý', 'Không biết chiến dịch đã lấy được bao nhiêu khách hàng tiềm năng'];
const faqs = [
  ['Có cần biết kỹ thuật không?', 'Không. Bạn chỉ cần nhập ngành, chọn khu vực và tạo chiến dịch.'],
  ['Dữ liệu gồm những gì?', 'Tên doanh nghiệp, số điện thoại nếu có, địa chỉ, đánh giá, website, link bản đồ và ghi chú.'],
  ['Có xuất Excel được không?', 'Có. Bạn có thể tải Excel/CSV để gọi điện, phân nhóm hoặc nhập CRM.'],
  ['Có lấy được số điện thoại không?', 'Nếu doanh nghiệp công khai số điện thoại trên Google Maps, hệ thống sẽ đưa vào danh sách để bạn lọc và chăm sóc.'],
  ['Có phù hợp Google Maps marketing không?', 'Có. Bạn có thể xây dựng danh sách doanh nghiệp theo ngành/khu vực để gọi điện, chăm sóc hoặc triển khai chiến dịch marketing phù hợp.'],
  ['Phần mềm quét Google Maps là gì?', 'Đây là công cụ giúp thu thập thông tin doanh nghiệp công khai trên Google Maps theo ngành và khu vực, sau đó gom về dashboard để lọc, quản lý và xuất dữ liệu cho sales.'],
  ['Làm sao xuất data Google Maps ra Excel?', 'Sau khi chiến dịch hoàn tất, bạn lọc danh sách khách hàng tiềm năng trong dashboard rồi tải Excel/CSV để chia cho đội sales hoặc nhập CRM.'],
  ['Có dùng cho nhiều ngành không?', 'Có. Phù hợp spa, nha khoa, nhà hàng, dịch vụ địa phương, B2B và agency.'],
  ['Bắt đầu thế nào?', 'Tạo tài khoản, đăng nhập và tạo chiến dịch đầu tiên trong vài phút.'],
];

export default function SaaSLanding() {
  return (
    <main className="saas-landing">
      <header className="saas-nav">
        <Link to="/" className="saas-brand"><span>LF</span><b>LeadsFinder</b></Link>
        <nav><a href="#features">Tính năng</a><a href="#steps">Cách dùng</a><a href="#industries">Ngành phù hợp</a><a href="#faq">Câu hỏi</a></nav>
        <div className="saas-nav-cta"><Link to="/login">Đăng nhập</Link><Link to="/register" className="saas-btn saas-btn-primary">Dùng thử miễn phí</Link></div>
      </header>

      <nav className="saas-jump-nav" aria-label="Mục lục nội dung">{jumpLinks.map(item => <a key={item[0]} href={item[0]}>{item[1]}</a>)}</nav>

      <section className="saas-hero">
        <div className="saas-hero-copy">
          <div className="saas-kicker"><EnvironmentOutlined /> Phần mềm quét Google Maps cho sales</div>
          <h1>Phần mềm tìm khách hàng và quét Google Maps cho đội sales</h1>
          <p>LeadsFinder giúp đội sales tạo chiến dịch quét Google Maps theo ngành/khu vực, thu thập thông tin doanh nghiệp công khai, lọc khách hàng tiềm năng có số điện thoại và xuất Excel/CSV để chăm sóc nhanh hơn.</p>
          <div className="saas-pills"><span><CheckCircleOutlined /> Có số điện thoại</span><span><CheckCircleOutlined /> Theo khu vực</span><span><CheckCircleOutlined /> Xuất Excel/CSV</span><span><CheckCircleOutlined /> Theo dõi tiến trình</span></div>
          <div className="saas-actions"><Link to="/register" className="saas-btn saas-btn-primary">Dùng thử miễn phí <ArrowRightOutlined /></Link><Link to="/login" className="saas-btn saas-btn-ghost">Đăng nhập</Link></div>
        </div>

        <div className="saas-dashboard saas-image-frame" aria-label="Ảnh dashboard LeadsFinder">
          <picture>
            <source media="(max-width: 760px)" srcSet="/landing-saas/saas-hero-dashboard-640.jpg" />
            <source media="(max-width: 1200px)" srcSet="/landing-saas/saas-hero-dashboard-960.jpg" />
            <img src="/landing-saas/saas-hero-dashboard.jpg" alt="Dashboard LeadsFinder quản lý chiến dịch quét Google Maps và danh sách khách hàng có số điện thoại" loading="eager" fetchPriority="high" decoding="async" width="1536" height="1024" />
          </picture>
        </div>
      </section>

      <section id="answer" className="saas-section saas-geo-answer"><div className="saas-section-head"><span>Cập nhật 11/05/2026 • LeadsFinder Team</span><h2>LeadsFinder là gì?</h2><p><strong>LeadsFinder</strong> là phần mềm web giúp đội sales tìm khách hàng từ Google Maps. Người dùng tạo chiến dịch theo ngành và khu vực, hệ thống thu thập thông tin doanh nghiệp công khai, lọc khách hàng tiềm năng có số điện thoại, quản lý tiến trình và xuất Excel/CSV để chăm sóc khách hàng.</p></div><div className="saas-compare-table">{comparisons.map(row => <div key={row[0]}><b>{row[0]}</b><span>{row[1]}</span></div>)}</div></section>

      <section className="saas-section saas-geo-answer"><div className="saas-section-head"><span>Giải thích nhanh</span><h2>Phần mềm quét Google Maps dùng để làm gì?</h2><p>Phần mềm quét Google Maps giúp thu thập dữ liệu doanh nghiệp công khai như tên, địa chỉ, số điện thoại nếu có, website, rating và link bản đồ. Dữ liệu được gom về dashboard để lọc trùng, phân công sales, ghi chú trạng thái và xuất file khách hàng tiềm năng.</p></div></section>

      <section id="snippet" className="saas-section saas-snippets"><div className="saas-section-head"><span>Câu trả lời nhanh</span><h2>Các câu hỏi thường gặp về quét Google Maps</h2><p>Những câu trả lời ngắn dưới đây giúp bạn hiểu nhanh LeadsFinder phù hợp với quy trình tìm khách hàng như thế nào.</p></div><div className="saas-snippet-grid">{snippetAnswers.map(item => <article key={item[0]}><h3>{item[0]}</h3><p>{item[1]}</p></article>)}</div></section>

      <section id="howto" className="saas-section saas-howto"><div className="saas-section-head"><span>Cách thực hiện</span><h2>Cách quét Google Maps để tìm khách hàng</h2><p>Bạn có thể tạo danh sách khách hàng tiềm năng từ Google Maps theo 6 bước đơn giản.</p></div><ol>{howToSteps.map(step => <li key={step}>{step}</li>)}</ol></section>

      <section className="saas-section saas-pain"><div className="saas-section-head"><span>Vấn đề thường gặp</span><h2>Đội sales không nên mất cả ngày chỉ để gom data thủ công</h2><p>Nhiều doanh nghiệp đang dùng Google Maps marketing nhưng vẫn phải mở từng địa điểm, copy từng số điện thoại và tự kiểm tra trùng lặp.</p></div><div className="saas-problem-grid">{painPoints.map(p => <article key={p}><CheckCircleOutlined /><p>{p}</p></article>)}</div></section>

      <section id="steps" className="saas-section"><div className="saas-section-head"><span>Quy trình</span><h2>4 bước để có danh sách khách hàng sẵn sàng chăm sóc</h2></div><div className="saas-step-grid">{steps.map(s => <article key={s[0]}><b>{s[0]}</b><h3>{s[1]}</h3><p>{s[2]}</p></article>)}</div></section>

      <section id="features" className="saas-section saas-soft"><div className="saas-section-head"><span>Tính năng</span><h2>Một dashboard cho toàn bộ quy trình tìm và quản lý khách hàng</h2><p>Dành cho chủ doanh nghiệp, sales, telesale và agency cần dữ liệu rõ ràng để hành động ngay.</p></div><div className="saas-feature-grid">{features.map(f => <article key={f.title}><div>{f.icon}</div><h3>{f.title}</h3><p>{f.text}</p></article>)}</div></section>

      <section className="saas-section"><div className="saas-section-head"><span>Ảnh màn hình</span><h2>Các màn hình chính trong quá trình làm việc</h2></div><div className="saas-gallery">{gallery.map(g => <article key={g.title}><img src={g.image} alt={`${g.title} LeadsFinder`} loading="lazy" width="1536" height="1024" /><h3>{g.title}</h3><p>{g.desc}</p></article>)}</div></section>

      <section id="data" className="saas-section saas-data"><div className="saas-section-head"><span>Dữ liệu nhận được</span><h2>Thông tin rõ ràng để sales gọi và chăm sóc ngay</h2><p>LeadsFinder hỗ trợ quét data Google Maps công khai, gom dữ liệu về dashboard để lọc, ghi chú và xuất danh sách khách hàng tiềm năng.</p></div><div className="saas-data-grid">{dataFields.map(d => <span key={d}><CheckCircleOutlined /> {d}</span>)}</div></section>

      <section id="topics" className="saas-section saas-topics"><div className="saas-section-head"><span>Chủ đề liên quan</span><h2>Tìm hiểu thêm về quét Google Maps và data khách hàng</h2><p>Các hướng dẫn này giúp bạn chọn đúng quy trình cho sales, telesale, agency và đội kinh doanh địa phương.</p></div><div className="saas-topic-grid">{topicLinks.map(t => <Link key={t[0]} to={t[0]}><b>{t[1]}</b><span>{t[2]}</span></Link>)}</div></section>

      <section id="industries" className="saas-section saas-split"><div><span className="saas-label">Ngành phù hợp</span><h2>Dùng tốt cho nhiều đội sales địa phương và B2B</h2><p>Tìm theo phường, quận, tỉnh hoặc thành phố. Có thể mở rộng từng khu vực, tránh trùng khách hàng và chia data cho từng nhân sự phụ trách.</p></div><div className="saas-industry-grid">{industries.map(i => <span key={i}><TeamOutlined /> {i}</span>)}</div></section>

      <section className="saas-section saas-benefits"><div className="saas-section-head"><span>Lợi ích thực tế</span><h2>Ít thao tác hơn, nhiều dữ liệu hữu ích hơn cho đội sales</h2></div><div>{benefits.map(b => <p key={b}><CheckCircleOutlined /> {b}</p>)}</div></section>

      <section id="usecases" className="saas-section saas-usecases"><div className="saas-section-head"><span>Ứng dụng thực tế</span><h2>Ai nên dùng LeadsFinder để tìm khách hàng?</h2><p>LeadsFinder phù hợp khi bạn cần danh sách doanh nghiệp theo ngành, địa phương và trạng thái dữ liệu rõ ràng để đội kinh doanh hành động ngay.</p></div><div className="saas-usecase-grid">{useCases.map(item => <article key={item[0]}><h3>{item[0]}</h3><p>{item[1]}</p></article>)}</div></section>

      <section className="saas-section saas-quality"><div className="saas-section-head"><span>Kiểm soát chất lượng</span><h2>Làm sao để danh sách khách hàng dễ dùng hơn?</h2><p>Sau khi quét Google Maps, đội sales nên kiểm tra và làm sạch dữ liệu trước khi gọi để tránh trùng lặp, thiếu ngữ cảnh hoặc chia sai khu vực.</p></div><div>{qualityChecks.map(item => <p key={item}><CheckCircleOutlined /> {item}</p>)}</div></section>

      <section id="trust" className="saas-section saas-trust"><div className="saas-section-head"><span>Tín hiệu tin cậy</span><h2>Minh bạch về dữ liệu, nguồn và kỳ vọng sử dụng</h2><p>LeadsFinder được trình bày rõ giới hạn dữ liệu để người dùng hiểu đúng vai trò của phần mềm trước khi triển khai cho sales.</p></div><div className="saas-trust-grid">{trustSignals.map(item => <article key={item[0]}><h3>{item[0]}</h3><p>{item[1]}</p></article>)}</div></section>

      <section className="saas-section saas-geo-answer"><div className="saas-section-head"><span>Ghi chú minh bạch</span><h2>LeadsFinder xử lý dữ liệu công khai, không hứa có đủ 100% số điện thoại</h2><p>Số điện thoại, website và đánh giá phụ thuộc vào thông tin mà doanh nghiệp công khai trên Google Maps. Vai trò của LeadsFinder là giúp đội sales tiết kiệm thời gian thu thập, lọc trùng, quản lý trạng thái và xuất dữ liệu để chăm sóc có kiểm soát.</p></div></section>

      <section className="saas-section saas-author"><div className="saas-section-head"><span>Biên tập nội dung</span><h2>Nội dung được cập nhật bởi LeadsFinder Team</h2><p>Trang này được cập nhật ngày 13/05/2026 dựa trên quy trình vận hành sản phẩm LeadsFinder: tạo chiến dịch, quét dữ liệu công khai, lọc khách hàng tiềm năng, quản lý trạng thái và xuất dữ liệu cho đội sales.</p></div></section>

      <section id="faq" className="saas-section saas-faq"><div className="saas-section-head"><span>Câu hỏi thường gặp</span><h2>Những điều bạn cần biết trước khi dùng</h2></div><div>{faqs.map(f => <article key={f[0]}><h3>{f[0]}</h3><p>{f[1]}</p></article>)}</div></section>

      <section className="saas-final"><h2>Bắt đầu tìm khách hàng hôm nay</h2><p>Tạo chiến dịch đầu tiên, lọc khách hàng có thông tin rõ ràng và xuất dữ liệu cho đội sales trong vài phút.</p><div><Link to="/register" className="saas-btn saas-btn-primary">Dùng thử miễn phí</Link><Link to="/login" className="saas-btn saas-btn-ghost">Đăng nhập</Link></div></section>
    </main>
  );
}
