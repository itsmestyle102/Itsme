export interface SynonymRule {
  triggers: string[];
  expandsTo: string;
}

export interface SiteMarketingConfig {
  announcement: {
    enabled: boolean;
    vi: string;
    en: string;
    ctaVi: string;
    ctaEn: string;
    ctaUrl: string;
  };
  hotKeywords: string[];
  seoKeywords: string[];
  autoDescTemplate: string;
  trustBar: {
    enabled: boolean;
    vi: string[];
    en: string[];
  };
  contact: {
    zaloPhone: string;
    zaloUrl: string;
    messengerUrl: string;
    mapsUrl: string;
    openHours: string;
    orderTemplateVi: string;
  };
  promoToast: {
    enabled: boolean;
    vi: string;
    en: string;
  };
  synonyms: SynonymRule[];
}

export const SITE_CONFIG = {
  brand: 'ITSME',
  siteUrl: 'https://itsme102.pages.dev',
  defaultOgImage: 'https://itsme102.pages.dev/og-itsme.jpg?v=2',
  defaultOgImageWidth: 1200,
  defaultOgImageHeight: 675,
  email: 'Itsmestyle102@gmail.com',
  zaloPhone: '039 235 0929',
  zaloUrl: 'https://zalo.me/0392350929',
  addressVi: '80 Bà Triệu, TP. Huế',
  addressEn: '80 Ba Trieu, Hue City',
  mapsUrl: 'https://maps.google.com/?q=80+Ba+Trieu+Hue+Vietnam',
  openHours: '08:30 – 21:30 hàng ngày',
  googleSheetWebhookUrl:
    'https://script.google.com/macros/s/AKfycbxu0AMSvr1fcV2hPxk9NoFP62vqo1O4bzJuUp_cawTwyAyuabs8jhuVkNWCEW1HOWY/exec',
  cacheKey: 'itsme-site-config-v3',
};

export const DEFAULT_MARKETING_CONFIG: SiteMarketingConfig = {
  announcement: {
    enabled: true,
    vi: '✨ Thiết kế MIỄN PHÍ 100% theo ý tưởng riêng • In DTG sắc nét từ 1 áo • Lấy nhanh tại 80 Bà Triệu, TP. Huế',
    en: '✨ 100% FREE Custom Design • Sharp DTG Printing from 1 Tee • Same-day Pickup at 80 Ba Trieu, Hue',
    ctaVi: 'Nhắn Zalo ngay',
    ctaEn: 'Order on Zalo',
    ctaUrl: SITE_CONFIG.zaloUrl,
  },
  hotKeywords: [
    'Huế',
    'Cà phê',
    'Du lịch',
    'Streetwear',
    'Anime',
    'Áo đôi',
    'In ảnh cá nhân',
    'Tối giản',
  ],
  seoKeywords: [
    'in áo DTG Huế',
    'in áo theo yêu cầu Huế',
    'thiết kế áo miễn phí',
    'in áo lẻ 1 cái',
    'áo đôi Huế',
    'áo lớp Huế',
    'ITSME 80 Bà Triệu',
  ],
  autoDescTemplate:
    'Mẫu thiết kế in DTG sắc nét tại Itsme (80 Bà Triệu, TP. Huế). Miễn phí chỉnh sửa chữ & màu sắc theo yêu cầu.',
  trustBar: {
    enabled: true,
    vi: [
      '✨ Thiết kế miễn phí 100%',
      '🎨 In DTG sắc nét từ 1 áo',
      '⚡ Lấy nhanh trong ngày',
      '🔄 Chỉnh sửa đến khi ưng ý',
    ],
    en: [
      '✨ 100% Free Design',
      '🎨 Sharp DTG from 1 Tee',
      '⚡ Same-day Printing',
      '🔄 Free Revisions',
    ],
  },
  contact: {
    zaloPhone: SITE_CONFIG.zaloPhone,
    zaloUrl: SITE_CONFIG.zaloUrl,
    messengerUrl: '',
    mapsUrl: SITE_CONFIG.mapsUrl,
    openHours: SITE_CONFIG.openHours,
    orderTemplateVi:
      'Chào ITSME! Mình muốn đặt in mẫu {code} ({link}) — tư vấn giúp mình size áo & giá nhé!',
  },
  promoToast: {
    enabled: false,
    vi: '🎁 Giảm 10% khi in từ 2 áo trở lên — Nhắn Zalo 039 235 0929 để nhận ưu đãi ngay!',
    en: '🎁 10% OFF on 2+ custom tees — Message Zalo 039 235 0929 to claim!',
  },
  synonyms: [
    { triggers: ['hue', 'co do', 'dai noi', 'song huong', 'trang tien', 'bun bo', 'luu niem'], expandsTo: 'huế việt nam local pride hue vietnam' },
    { triggers: ['cafe', 'coffee', 'ca phe muoi', 'tra sua', 'matcha', 'do an', 'pho', 'banh mi'], expandsTo: 'ẩm thực cà phê food coffee' },
    { triggers: ['du lich', 'cam trai', 'camping', 'phuot', 'bien', 'nui', 'chill'], expandsTo: 'du lịch travel thiên nhiên nature' },
    { triggers: ['meo', 'cho', 'cun', 'boss', 'sen', 'capybara', 'gau', 'dong vat', 'thu cung'], expandsTo: 'thú cưng pets animals' },
    { triggers: ['ao doi', 'ao cap', 'nguoi yeu', 'tinh yeu', 'ny', 'couple'], expandsTo: 'áo đôi couple' },
    { triggers: ['ao lop', 'dong phuc', 'clb', 'cau lac bo', 'team building', 'cong ty', 'nhom'], expandsTo: 'áo lớp nhóm team class' },
    { triggers: ['in anh', 'anh that', 'anh ca nhan', 'in hinh nguoi yeu', 'custom'], expandsTo: 'in ảnh cá nhân custom photo bootleg' },
    { triggers: ['anime', 'manga', 'otaku', 'one piece', 'luffy', 'naruto', 'goku', 'jujutsu', 'fan art'], expandsTo: 'anime manga' },
    { triggers: ['kpop', 'idol', 'blackpink', 'bts', 'son tung', 'concert', 'fanclub', 'vpop'], expandsTo: 'idol k-pop fandom' },
    { triggers: ['meme', 'hai', 'bua', 'lay', 'ca khia', 'troll', 'cheems', 'doc la'], expandsTo: 'hài hước meme funny' },
    { triggers: ['de thuong', 'cute', 'kawaii', 'dang yeu', 'chibi', 'xinh'], expandsTo: 'chibi cute pastel' },
    { triggers: ['nhat ban', 'ukiyo', 'song kanagawa', 'ca chep koi', 'samurai', 'oni', 'hoa anh dao'], expandsTo: 'nhật bản ukiyo-e japanese' },
    { triggers: ['xe', 'oto', 'sieu xe', 'f1', 'jdm', 'porsche', 'moto', 'xe may', 'dua xe', 'racing'], expandsTo: 'xe cộ racing cars motorsport' },
    { triggers: ['den', 'toi mau', 'gothic', 'grunge', 'rock', 'metal', 'dau lau', 'ngau'], expandsTo: 'darkwear gothic streetwear' },
    { triggers: ['tet', 'noel', 'giang sinh', 'halloween', 'valentine', 'trung thu', '8/3', '20/10', 'le hoi'], expandsTo: 'lễ tết sự kiện holidays events' },
    { triggers: ['tre em', 'be trai', 'be gai', 'ao be', 'kids', 'thieu nhi'], expandsTo: 'trẻ em kids gia đình family' },
  ],
};
