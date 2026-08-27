type RouteSeo = {
  title: string;
  description: string;
  keywords: string;
  headline: string;
  summary: string;
  questions: Array<{ q: string; a: string }>;
};

const updated = '2026-05-11';

const routeSeo: Record<string, RouteSeo> = {
  '/': {
    title: 'Phần mềm quét Google Maps tìm khách hàng | LeadsFinder',
    description: 'Phần mềm quét Google Maps giúp tìm khách hàng từ Google Maps theo ngành/khu vực, lọc số điện thoại và xuất Excel/CSV cho sales.',
    keywords: 'phần mềm quét Google Maps, tìm khách hàng từ Google Maps, quét data Google Maps, lấy số điện thoại Google Maps, Google Maps marketing, data khách hàng tiềm năng, quét doanh nghiệp theo khu vực, xuất Excel CSV cho sales',
    headline: 'LeadsFinder là gì? Phần mềm quét Google Maps tìm khách hàng cho sales',
    summary: 'LeadsFinder là phần mềm web giúp đội sales quét Google Maps theo ngành và khu vực, lọc khách hàng tiềm năng có số điện thoại, quản lý dữ liệu trong dashboard và xuất Excel/CSV.',
    questions: [
      { q: 'LeadsFinder là gì?', a: 'LeadsFinder là phần mềm web giúp đội sales quét Google Maps theo ngành và khu vực, lọc khách hàng tiềm năng có số điện thoại, quản lý dữ liệu trong dashboard và xuất Excel/CSV.' },
      { q: 'Phần mềm quét Google Maps là gì?', a: 'Phần mềm quét Google Maps là công cụ giúp thu thập thông tin doanh nghiệp công khai trên Google Maps theo ngành và khu vực, gồm tên, địa chỉ, số điện thoại nếu có, website, đánh giá và link bản đồ.' },
      { q: 'Quét Google Maps nghĩa là gì?', a: 'Quét Google Maps là quá trình thu thập thông tin doanh nghiệp công khai như tên, địa chỉ, số điện thoại nếu có, website, đánh giá và link bản đồ để tạo danh sách khách hàng tiềm năng.' },
      { q: 'Google Maps marketing là gì?', a: 'Google Maps marketing là cách khai thác dữ liệu địa điểm và doanh nghiệp trên Google Maps để tìm khách hàng địa phương, phân nhóm theo khu vực và triển khai chăm sóc bán hàng phù hợp.' },
      { q: 'Có lấy được số điện thoại không?', a: 'Nếu doanh nghiệp công khai số điện thoại trên Google Maps, hệ thống sẽ đưa vào danh sách để bạn lọc và chăm sóc. Tỷ lệ có số điện thoại phụ thuộc vào dữ liệu công khai.' },
      { q: 'Có xuất Excel hoặc CSV không?', a: 'Có. Bạn có thể xuất danh sách khách hàng tiềm năng sang Excel/CSV để giao cho sales, telesale hoặc nhập CRM.' },
      { q: 'Có phù hợp Google Maps marketing không?', a: 'Có. LeadsFinder hỗ trợ xây dựng danh sách doanh nghiệp theo khu vực để triển khai gọi điện, chăm sóc hoặc các chiến dịch marketing phù hợp.' },
    ],
  },
  '/phan-mem-tim-khach-hang-google-maps': {
    title: 'Phần mềm tìm khách hàng Google Maps cho sales | LeadsFinder',
    description: 'Phần mềm tìm khách hàng Google Maps giúp tạo chiến dịch theo ngành/khu vực, lọc lead có số điện thoại, quản lý tiến trình và xuất Excel/CSV cho sales.',
    keywords: 'phần mềm tìm khách hàng Google Maps, tìm khách hàng từ Google Maps, data khách hàng tiềm năng, tìm lead B2B theo khu vực, phần mềm telesale data khách hàng',
    headline: 'Phần mềm tìm khách hàng Google Maps hoạt động như thế nào?',
    summary: 'LeadsFinder giúp đội sales tạo danh sách doanh nghiệp từ Google Maps, lọc thông tin liên hệ và xuất dữ liệu để chăm sóc khách hàng nhanh hơn.',
    questions: [
      { q: 'Phần mềm tìm khách hàng Google Maps dùng cho ai?', a: 'Phù hợp chủ doanh nghiệp, sales, telesale, agency và đội B2B cần danh sách doanh nghiệp theo ngành hoặc khu vực.' },
      { q: 'Dữ liệu nhận được gồm gì?', a: 'Tên doanh nghiệp, số điện thoại nếu có, địa chỉ, website, đánh giá, link bản đồ và ghi chú chăm sóc.' },
      { q: 'Có xuất file cho telesale không?', a: 'Có. LeadsFinder hỗ trợ xuất Excel/CSV để chia danh sách cho telesale hoặc nhập CRM.' },
    ],
  },
  '/phan-mem-quet-google-maps': {
    title: 'Phần mềm quét Google Maps theo ngành và khu vực | LeadsFinder',
    description: 'Phần mềm quét Google Maps giúp quét doanh nghiệp công khai theo ngành/khu vực, lọc số điện thoại, quản lý lead và xuất Excel/CSV cho đội sales.',
    keywords: 'phần mềm quét Google Maps, phần mềm quét google map, quét data Google Maps, scan data Google Maps, quét doanh nghiệp Google Maps',
    headline: 'Phần mềm quét Google Maps là gì?',
    summary: 'Phần mềm quét Google Maps hỗ trợ thu thập thông tin doanh nghiệp công khai trên bản đồ, sau đó gom dữ liệu về dashboard để lọc và chăm sóc.',
    questions: [
      { q: 'Phần mềm quét Google Maps lấy dữ liệu gì?', a: 'Hệ thống lấy thông tin công khai như tên doanh nghiệp, địa chỉ, số điện thoại nếu có, website, đánh giá và link bản đồ.' },
      { q: 'Quét Google Maps có giúp sales B2B không?', a: 'Có. Đội sales B2B có thể tạo danh sách doanh nghiệp theo ngành/khu vực để gọi điện, khảo sát hoặc chăm sóc.' },
      { q: 'Có tránh trùng lead không?', a: 'LeadsFinder hỗ trợ gom dữ liệu về dashboard để lọc, ghi chú trạng thái và hạn chế trùng lặp khi nhiều sales cùng xử lý.' },
    ],
  },
  '/ung-dung-quet-google-map': {
    title: 'Ứng dụng quét Google Map trên web cho đội sales | LeadsFinder',
    description: 'Ứng dụng quét Google Map trên web giúp tạo job tìm doanh nghiệp theo ngành/khu vực, quản lý lead tập trung và xuất dữ liệu cho đội kinh doanh.',
    keywords: 'ứng dụng quét Google Map, ứng dụng quét google map, app quét Google Maps, quét địa điểm Google Maps, quét doanh nghiệp Google Map',
    headline: 'Ứng dụng quét Google Map khác gì file data thủ công?',
    summary: 'Ứng dụng web giúp đội sales đăng nhập, tạo chiến dịch, theo dõi tiến trình và quản lý lead tập trung thay vì copy dữ liệu thủ công.',
    questions: [
      { q: 'Ứng dụng quét Google Map có cần cài đặt không?', a: 'Không. LeadsFinder là ứng dụng web, người dùng đăng nhập để tạo chiến dịch và theo dõi tiến trình.' },
      { q: 'Có quản lý nhiều chiến dịch không?', a: 'Có. Dashboard giúp theo dõi job đang chạy, đã hoàn tất, lỗi và số lead đã lấy.' },
      { q: 'Ứng dụng phù hợp nhóm nào?', a: 'Phù hợp sales, telesale, agency, chủ doanh nghiệp và đội marketing địa phương.' },
    ],
  },
  '/quet-google-map-mien-phi': {
    title: 'Quét Google Map miễn phí để thử quy trình tìm lead | LeadsFinder',
    description: 'Dùng thử LeadsFinder để quét Google Map miễn phí, kiểm tra dữ liệu doanh nghiệp công khai, lọc lead có số điện thoại và xuất Excel/CSV.',
    keywords: 'quét Google Map miễn phí, quét google map miễn phí, dùng thử quét Google Maps, quét data Google Maps miễn phí, tìm khách hàng Google Maps miễn phí',
    headline: 'Quét Google Map miễn phí nên hiểu như thế nào?',
    summary: 'Gói dùng thử giúp người dùng kiểm tra quy trình tạo chiến dịch, chất lượng dữ liệu và cách xuất file trước khi triển khai cho đội sales.',
    questions: [
      { q: 'Quét Google Map miễn phí có giới hạn không?', a: 'Gói dùng thử có thể giới hạn số lượng lead hoặc tính năng nâng cao tùy chính sách tài khoản.' },
      { q: 'Dùng thử có xem được dữ liệu mẫu không?', a: 'Có. Người dùng có thể kiểm tra cách hệ thống hiển thị tên doanh nghiệp, địa chỉ, số điện thoại nếu có và trạng thái lead.' },
      { q: 'Có đảm bảo đủ số điện thoại không?', a: 'Không. Số điện thoại phụ thuộc thông tin doanh nghiệp công khai trên Google Maps.' },
    ],
  },
  '/marketing-google-map': {
    title: 'Marketing Google Map với danh sách lead theo khu vực | LeadsFinder',
    description: 'LeadsFinder hỗ trợ marketing Google Map bằng cách tạo danh sách doanh nghiệp mục tiêu, lọc lead có thông tin liên hệ và xuất dữ liệu cho sales.',
    keywords: 'marketing Google Map, Google Maps marketing, tìm khách hàng địa phương, data doanh nghiệp theo khu vực, quét Google Maps marketing',
    headline: 'Marketing Google Map cần dữ liệu doanh nghiệp rõ ràng',
    summary: 'Trước khi gọi điện hoặc chăm sóc, đội sales cần biết doanh nghiệp nào phù hợp, ở khu vực nào, có số điện thoại hay chưa và đã được xử lý bởi ai.',
    questions: [
      { q: 'Marketing Google Map dùng LeadsFinder như thế nào?', a: 'Bạn tạo danh sách doanh nghiệp theo ngành/khu vực, lọc lead có thông tin liên hệ và giao cho sales chăm sóc.' },
      { q: 'Có dùng cho remarketing không?', a: 'Có thể dùng danh sách lead đã lọc để phân nhóm, chăm sóc, khảo sát hoặc nhập vào quy trình marketing phù hợp.' },
      { q: 'Có theo dõi trạng thái xử lý không?', a: 'Có. Dashboard giúp ghi chú và kiểm soát lead đã được chia cho nhân sự nào.' },
    ],
  },
  '/quet-doanh-nghiep': {
    title: 'Quét doanh nghiệp theo ngành nghề và địa phương | LeadsFinder',
    description: 'Quét doanh nghiệp từ Google Maps theo tỉnh/thành, quận/huyện, ngành nghề; lọc số điện thoại, địa chỉ, website và xuất Excel/CSV cho sales B2B.',
    keywords: 'quét doanh nghiệp, quét doanh nghiệp Google Maps, quét công ty theo khu vực, data doanh nghiệp B2B, quét số điện thoại doanh nghiệp',
    headline: 'Quét doanh nghiệp giúp sales B2B tìm khách nhanh hơn',
    summary: 'LeadsFinder hỗ trợ tạo danh sách công ty, cửa hàng và địa điểm kinh doanh theo khu vực để đội B2B có dữ liệu gọi điện và chăm sóc.',
    questions: [
      { q: 'Quét doanh nghiệp phù hợp ngành nào?', a: 'Phù hợp dịch vụ B2B, agency, nhà cung cấp phần mềm, vật tư, thiết bị, marketing, kế toán và nhiều ngành địa phương.' },
      { q: 'Có lọc theo địa phương không?', a: 'Có. Bạn có thể tìm theo tỉnh, thành phố, quận/huyện hoặc khu vực bán hàng cụ thể.' },
      { q: 'Đầu ra của dữ liệu là gì?', a: 'Dữ liệu được lưu trong dashboard và có thể xuất Excel/CSV để chia cho đội sales.' },
    ],
  },
  '/tim-khach-hang-google-maps-tphcm': {
    title: 'Tìm khách hàng Google Maps tại TP.HCM theo quận | LeadsFinder',
    description: 'Quét Google Maps tại TP.HCM theo Quận 1, Quận 3, Bình Thạnh, Tân Bình, Thủ Đức để tạo danh sách doanh nghiệp cho sales và marketing.',
    keywords: 'tìm khách hàng Google Maps TP.HCM, quét Google Maps TP.HCM, data doanh nghiệp TP.HCM, tìm lead B2B TP.HCM',
    headline: 'Tìm khách hàng Google Maps tại TP.HCM theo ngành và quận',
    summary: 'LeadsFinder giúp tạo danh sách doanh nghiệp tại TP.HCM theo ngành và quận để sales địa phương chăm sóc nhanh hơn.',
    questions: [
      { q: 'Có tìm theo quận tại TP.HCM không?', a: 'Có. Bạn có thể tạo chiến dịch theo Quận 1, Quận 3, Bình Thạnh, Tân Bình, Thủ Đức và khu vực khác.' },
      { q: 'Ngành nào phù hợp tại TP.HCM?', a: 'Spa, nha khoa, nhà hàng, dịch vụ kế toán, giáo dục, agency và các dịch vụ B2B địa phương.' },
      { q: 'Có xuất Excel cho sales TP.HCM không?', a: 'Có. Danh sách lead có thể xuất Excel/CSV để chia cho sales phụ trách từng khu vực.' },
    ],
  },
  '/tim-khach-hang-google-maps-ha-noi': {
    title: 'Tìm khách hàng Google Maps tại Hà Nội theo quận | LeadsFinder',
    description: 'Tạo danh sách doanh nghiệp tại Hà Nội theo Cầu Giấy, Đống Đa, Ba Đình, Hoàn Kiếm, Thanh Xuân; lọc số điện thoại và xuất Excel/CSV.',
    keywords: 'tìm khách hàng Google Maps Hà Nội, quét Google Maps Hà Nội, data doanh nghiệp Hà Nội, tìm lead B2B Hà Nội',
    headline: 'Tìm khách hàng Google Maps tại Hà Nội cho sales địa phương',
    summary: 'LeadsFinder hỗ trợ đội sales tìm doanh nghiệp tại Hà Nội theo quận, ngành nghề và trạng thái dữ liệu công khai.',
    questions: [
      { q: 'Có tìm lead theo quận Hà Nội không?', a: 'Có. Bạn có thể tạo chiến dịch theo Cầu Giấy, Đống Đa, Ba Đình, Hoàn Kiếm, Thanh Xuân và khu vực khác.' },
      { q: 'Dữ liệu Hà Nội gồm gì?', a: 'Tên doanh nghiệp, địa chỉ, số điện thoại nếu có, website, đánh giá và link bản đồ.' },
      { q: 'Có phù hợp agency tại Hà Nội không?', a: 'Có. Agency có thể dùng danh sách doanh nghiệp theo ngành/khu vực để khảo sát và chăm sóc khách hàng.' },
    ],
  },
};

function normalizePath(pathname: string): string {
  const clean = pathname.split('?')[0].split('#')[0];
  if (!clean || clean === '/') return '/';
  return clean.replace(/\/$/, '');
}

export function applySaasSeo(html: string, pathname = '/'): string {
  const path = normalizePath(pathname);
  const seo = routeSeo[path] || routeSeo['/'];
  const url = `https://leadsfinder.vn${path === '/' ? '/' : path}`;

  const organizationSchema = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'LeadsFinder',
    url: 'https://leadsfinder.vn/',
    logo: 'https://leadsfinder.vn/app-icon.svg',
    contactPoint: [{ '@type': 'ContactPoint', telephone: '+84337778077', contactType: 'sales', areaServed: 'VN', availableLanguage: ['vi'] }],
  };

  const authorSchema = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: 'LeadsFinder Team',
    jobTitle: 'Đội ngũ phát triển sản phẩm LeadFinder',
    worksFor: { '@type': 'Organization', name: 'LeadsFinder', url: 'https://leadsfinder.vn/' },
  };

  const articleSchema = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: seo.headline,
    description: seo.summary,
    datePublished: updated,
    dateModified: updated,
    author: { '@type': 'Person', name: 'LeadsFinder Team' },
    publisher: { '@type': 'Organization', name: 'LeadsFinder', logo: { '@type': 'ImageObject', url: 'https://leadsfinder.vn/app-icon.svg' } },
    mainEntityOfPage: url,
    inLanguage: 'vi-VN',
  };

  const softwareSchema = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'LeadsFinder',
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web',
    url: 'https://leadsfinder.vn/',
    image: 'https://leadsfinder.vn/landing-saas/saas-hero-dashboard.jpg',
    inLanguage: 'vi-VN',
    description: routeSeo['/'].summary,
    featureList: [
      'Quét Google Maps theo ngành và khu vực',
      'Lọc khách hàng có số điện thoại',
      'Quản lý chiến dịch tìm kiếm khách hàng',
      'Xuất Excel/CSV',
      'Đồng bộ CRM/webhook',
    ],
    audience: { '@type': 'Audience', audienceType: 'Sales, telesale, agency, B2B team, local business' },
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'VND', availability: 'https://schema.org/InStock', url: 'https://leadsfinder.vn/register' },
  };

  const webPageSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: seo.headline,
    url,
    description: seo.summary,
    inLanguage: 'vi-VN',
    about: ['Google Maps', 'tìm khách hàng', 'sales B2B', 'dữ liệu doanh nghiệp', 'khách hàng tiềm năng'],
    isPartOf: { '@type': 'WebSite', name: 'LeadsFinder', url: 'https://leadsfinder.vn/' },
  };

  const breadcrumbName = path === '/' ? 'Phần mềm quét Google Maps' : seo.title.replace(' | LeadsFinder', '');
  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: 'https://leadsfinder.vn/' },
      ...(path === '/' ? [] : [{ '@type': 'ListItem', position: 2, name: breadcrumbName, item: url }]),
    ],
  };

  const howToSchema = path === '/' ? {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name: 'Cách quét Google Maps để tìm khách hàng',
    description: 'Quy trình tạo danh sách khách hàng tiềm năng từ dữ liệu doanh nghiệp công khai trên Google Maps.',
    totalTime: 'PT5M',
    step: [
      'Nhập ngành nghề hoặc nhóm khách hàng cần tìm.',
      'Chọn tỉnh, quận, phường hoặc khu vực bán hàng.',
      'Cấu hình số lượng khách hàng và bán kính tìm kiếm.',
      'Tạo chiến dịch để hệ thống quét dữ liệu công khai.',
      'Lọc khách hàng có số điện thoại, website hoặc rating tốt.',
      'Xuất Excel/CSV hoặc chuyển dữ liệu sang CRM để chăm sóc.',
    ].map((text, index) => ({ '@type': 'HowToStep', position: index + 1, name: text, text })),
  } : null;

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: seo.questions.map((item) => ({ '@type': 'Question', name: item.q, acceptedAnswer: { '@type': 'Answer', text: item.a } })),
  };

  const homeFallback = path === '/' ? `
    <noscript>
      <main class="seo-source-fallback">
        <h1>Phần mềm quét Google Maps tìm khách hàng cho sales</h1>
        <p>LeadsFinder là phần mềm quét Google Maps giúp tìm khách hàng từ Google Maps theo ngành và khu vực, lọc số điện thoại nếu có, quản lý dữ liệu và xuất Excel/CSV cho đội sales.</p>
        <nav aria-label="Liên kết nội bộ LeadsFinder">
          <a href="/phan-mem-tim-khach-hang-google-maps">Phần mềm tìm khách hàng Google Maps</a>
          <a href="/phan-mem-quet-google-maps">Phần mềm quét Google Maps</a>
          <a href="/ung-dung-quet-google-map">Ứng dụng quét Google Map</a>
          <a href="/quet-google-map-mien-phi">Quét Google Map miễn phí</a>
          <a href="/marketing-google-map">Google Maps marketing</a>
          <a href="/quet-doanh-nghiep">Quét doanh nghiệp</a>
          <a href="/tim-khach-hang-google-maps-tphcm">Tìm khách hàng Google Maps TP.HCM</a>
          <a href="/tim-khach-hang-google-maps-ha-noi">Tìm khách hàng Google Maps Hà Nội</a>
        </nav>
      </main>
    </noscript>` : '';

  const head = `
    <title>${seo.title}</title>
    <meta name="description" content="${seo.description}" />
    <meta name="keywords" content="${seo.keywords}" />
    <meta name="robots" content="index, follow" />
    <meta name="author" content="LeadsFinder Team" />
    <meta name="article:modified_time" content="${updated}" />
    <link rel="canonical" href="${url}" />
    <link rel="preload" as="image" href="/landing-saas/saas-hero-dashboard-640.jpg" imagesrcset="/landing-saas/saas-hero-dashboard-640.jpg 640w, /landing-saas/saas-hero-dashboard-960.jpg 960w, /landing-saas/saas-hero-dashboard.jpg 1536w" imagesizes="(max-width: 760px) 100vw, (max-width: 1200px) 50vw, 760px" fetchpriority="high" />
    <meta property="og:type" content="website" />
    <meta property="og:url" content="${url}" />
    <meta property="og:locale" content="vi_VN" />
    <meta property="og:title" content="${seo.title}" />
    <meta property="og:description" content="${seo.description}" />
    <meta property="og:site_name" content="LeadsFinder" />
    <meta property="og:image" content="https://leadsfinder.vn/og-leadsfinder-saas.svg" />
    <meta property="og:image:secure_url" content="https://leadsfinder.vn/og-leadsfinder-saas.svg" />
    <meta property="og:image:type" content="image/svg+xml" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="LeadsFinder phần mềm quét Google Maps tìm khách hàng" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${seo.title}" />
    <meta name="twitter:description" content="${seo.description}" />
    <meta name="twitter:image" content="https://leadsfinder.vn/og-leadsfinder-saas.svg" />
    <meta name="twitter:image:alt" content="LeadsFinder phần mềm quét Google Maps tìm khách hàng" />
    <script type="application/ld+json">${JSON.stringify(organizationSchema)}</script>
    <script type="application/ld+json">${JSON.stringify(authorSchema)}</script>
    <script type="application/ld+json">${JSON.stringify(articleSchema)}</script>
    <script type="application/ld+json">${JSON.stringify(softwareSchema)}</script>
    <script type="application/ld+json">${JSON.stringify(webPageSchema)}</script>
    <script type="application/ld+json">${JSON.stringify(breadcrumbSchema)}</script>
    ${howToSchema ? `<script type="application/ld+json">${JSON.stringify(howToSchema)}</script>` : ''}
    <script type="application/ld+json">${JSON.stringify(faqSchema)}</script>`;

  return html
    .replace(/<title>[\s\S]*?<\/title>/, '')
    .replace(/\s*<meta name="description"[\s\S]*?>/i, '')
    .replace(/\s*<meta name="keywords"[\s\S]*?>/i, '')
    .replace(/\s*<meta name="robots"[\s\S]*?>/i, '')
    .replace(/\s*<link rel="canonical"[\s\S]*?>/i, '')
    .replace(/\s*<meta property="og:[\s\S]*?>/gi, '')
    .replace(/\s*<meta name="twitter:[\s\S]*?>/gi, '')
    .replace(/\s*<script type="application\/ld\+json">[\s\S]*?<\/script>/gi, '')
    .replace('</head>', `${head}\n  </head>`)
    .replace('<div id="root"></div>', `${homeFallback}\n    <div id="root"></div>`);
}
