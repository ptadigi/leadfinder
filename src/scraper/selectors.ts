/**
 * Tập trung tất cả CSS selectors cho Google Maps UI.
 * Khi Google đổi giao diện → chỉ cần cập nhật file này.
 */
export const SELECTORS = {
    // ========== Ô tìm kiếm ==========
    searchBox: 'input[name="q"], #searchboxinput',
    searchButton: '#searchbox-searchbutton, button[aria-label="Search"]',

    // ========== Danh sách kết quả (panel bên trái) ==========
    resultsList: 'div[role="feed"]',
    resultItem: 'div[role="feed"] > div > div > a[href*="/maps/place/"]',
    resultItemAlt: 'div.Nv2PK',

    // Scroll container cho danh sách
    scrollContainer: 'div[role="feed"]',

    // Marker "Bạn đã xem hết kết quả"
    endOfListText: 'span.HlvSq',
    endOfListAlt: 'p.fontBodyMedium span',

    // ========== Chi tiết doanh nghiệp ==========
    businessName: 'h1.DUwDvf',
    businessNameAlt: 'h1',

    // Rating & reviews
    rating: 'div.F7nice span[aria-hidden="true"]',
    ratingAlt: 'span.ceNzKf',
    reviewCount: 'span.UY7F9',
    reviewCountAlt: 'div.F7nice span:last-child',

    // Category
    category: 'button.DkEaL',
    categoryAlt: 'span.mgr77e button',

    // Address
    address: 'button[data-item-id="address"] div.fontBodyMedium',
    addressAlt: 'div.rogA2c div.Io6YTe',

    // Phone
    phone: 'button[data-item-id^="phone:"] div.fontBodyMedium',
    phoneAlt: 'span.UsdlK',

    // Website
    website: 'a[data-item-id="authority"] div.fontBodyMedium',
    websiteAlt: 'a[data-item-id="authority"]',

    // Opening Hours
    openingHours: 'table.eK4R0e',
    openingHoursAlt: 'div[aria-label*="giờ"], div[aria-label*="hour"]',

    // Back button (để quay lại danh sách)
    backButton: 'button[aria-label="Back"], button[jsaction*="back"]',
    backButtonAlt: 'button.hYBOP',

    // ========== Panel chi tiết — container ==========
    detailPanel: 'div.m6QErb.DxyBCb',
    detailPanelAlt: 'div[role="main"]',
};
