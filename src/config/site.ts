export interface SynonymRule {
  triggers: string[];
  expandsTo: string;
}

export interface SeoKeywordTiers {
  tier1: string[];
  tier2: string[];
  tier3: string[];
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
  seoKeywordTiers?: SeoKeywordTiers;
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

export type StorageProviderId = 'r2' | 'cloudinary' | 'gdrive';

export interface DefaultStorageConfig {
  activeProvider: StorageProviderId;
  r2PublicUrl: string;
  gdriveWorkerUrl: string;
  fallbackOrder: StorageProviderId[];
}

/**
 * Frontend public CDN defaults (Mode 3: Cloudflare R2 primary).
 * SECURITY: Frontend ONLY ever uses Public Custom Domain (https://img.itsme.style).
 * NEVER put *.r2.cloudflarestorage.com, Access Keys, Secret Keys, or cfat_ tokens here.
 */
export const DEFAULT_STORAGE_CONFIG: DefaultStorageConfig = {
  activeProvider: 'r2',
  r2PublicUrl: 'https://img.itsme.style',
  gdriveWorkerUrl: '', // Optional Cloudflare Worker for Drive Cache (e.g. https://cdn.itsme.style)
  fallbackOrder: ['r2', 'cloudinary', 'gdrive'],
};

export interface ShirtColorOption {
  id: string;
  nameVi: string;
  nameEn: string;
  hex: string;
  mockupUrl?: string;
}

export interface SeoCollectionItem {
  slug: string;
  titleVi: string;
  titleEn: string;
  descVi: string;
  descEn: string;
  keywords: string;
  badge?: string;
}

export const DEFAULT_SHIRT_COLORS: ShirtColorOption[] = [
  { id: 'black', nameVi: 'Đen', nameEn: 'Black', hex: '#18191d' },
  { id: 'white', nameVi: 'Trắng', nameEn: 'White', hex: '#f4f5f7' },
  { id: 'cream', nameVi: 'Kem / Be', nameEn: 'Cream', hex: '#ece2cf' },
  { id: 'heather-gray', nameVi: 'Xám Tiêu', nameEn: 'Heather Gray', hex: '#9ca3af' },
  { id: 'navy', nameVi: 'Xanh Navy', nameEn: 'Navy Blue', hex: '#1e2f4d' },
  { id: 'forest', nameVi: 'Xanh Rêu', nameEn: 'Forest Green', hex: '#2e4738' },
  { id: 'burgundy', nameVi: 'Đỏ Đô', nameEn: 'Burgundy', hex: '#6e1d2a' },
  { id: 'coffee', nameVi: 'Nâu Café', nameEn: 'Coffee Brown', hex: '#5b4032' },
  { id: 'pastel-pink', nameVi: 'Hồng Pastel', nameEn: 'Pastel Pink', hex: '#f2c2cf' },
  { id: 'cobalt', nameVi: 'Xanh Dương', nameEn: 'Cobalt Blue', hex: '#2a5ea1' },
];

export const DEFAULT_SEO_COLLECTIONS: SeoCollectionItem[] = [
  {
    slug: 'in-ao-lop-hue',
    titleVi: 'In Áo Lớp & Đồng Phục Nhóm Huế Lấy Nhanh',
    titleEn: 'Fast Class & Group Custom Tees in Hue',
    descVi:
      'Thiết kế áo lớp, áo CLB, đồng phục team building miễn phí 100% tại 80 Bà Triệu, TP. Huế. In DTG sắc nét, bền màu, nhận in từ 1 chiếc.',
    descEn:
      '100% free custom artwork for school classes, clubs & team outings in Hue. Crisp breathable DTG printing with no minimum order.',
    keywords: 'áo lớp, đồng phục, nhóm, team, club',
    badge: 'Hot',
  },
  {
    slug: 'ao-qua-luu-niem-hue',
    titleVi: 'Áo Thun Quà Lưu Niệm Huế — Local Pride Độc Bản',
    titleEn: 'Hue Souvenir & Local Pride Graphic Tees',
    descVi:
      'Bộ sưu tập áo in hình Cố Đô Huế, cà phê muối, sông Hương, Đại Nội mang đậm dấu ấn xứ Huế — món quà cực chất cho khách du lịch.',
    descEn:
      'Original Hue Imperial City, Salt Coffee & Perfume River artwork tees — memorable wearable souvenirs printed fresh in Hue.',
    keywords: 'huế, cố đô, du lịch, cà phê, việt nam',
    badge: 'Huế',
  },
  {
    slug: 'in-ao-doi-theo-yeu-cau',
    titleVi: 'In Áo Đôi & In Ảnh Cá Nhân Từ 1 Cái',
    titleEn: 'Couple Tees & Custom Photo Printing from 1 Shirt',
    descVi:
      'Biến ảnh kỷ niệm, thú cưng hoặc câu nói riêng của 2 bạn thành áo thun DTG mềm mịn — lấy ngay trong ngày tại ITSME Huế.',
    descEn:
      'Turn favorite memories, pet photos, or custom quotes into soft DTG graphic tees with same-day pickup at ITSME Hue.',
    keywords: 'áo đôi, couple, in ảnh cá nhân, thú cưng',
    badge: 'Couple',
  },
];

export const SITE_CONFIG = {
  brand: 'ITSME',
  siteUrl: 'https://itsme.style',
  defaultOgImage: 'https://itsme.style/og-itsme.jpg?v=2',
  defaultOgImageWidth: 1200,
  defaultOgImageHeight: 675,
  email: 'Itsmestyle102@gmail.com',
  adminHeartEmail: 'itsmestyle102@gmail.com',
  zaloPhone: '039 235 0929',
  zaloUrl: 'https://zalo.me/0392350929',
  addressVi: '80 Bà Triệu, TP. Huế',
  addressEn: '80 Ba Trieu, Hue City',
  mapsUrl: 'https://maps.google.com/?q=80+Ba+Trieu+Hue+Vietnam',
  openHours: '08:30 – 21:30 hàng ngày',
  edgeConfigUrl: 'https://img.itsme.style/config/site-config.json',
  googleSheetWebhookUrl:
    'https://script.google.com/macros/s/AKfycbxu0AMSvr1fcV2hPxk9NoFP62vqo1O4bzJuUp_cawTwyAyuabs8jhuVkNWCEW1HOWY/exec',
  cacheKey: 'itsme-site-config-v5',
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
    'custom DTG t-shirt printing Hue Vietnam',
  ],
  seoKeywordTiers: {
    tier1: [
      'in áo DTG Huế',
      'in áo theo yêu cầu Huế',
      'thiết kế áo miễn phí',
      'ITSME Huế',
      'custom DTG t-shirt printing Hue Vietnam',
      'in áo thun Huế',
    ],
    tier2: [
      'in áo lẻ 1 cái',
      'áo đôi Huế',
      'in áo lớp Huế',
      'áo đồng phục nhóm Huế',
      'áo quà lưu niệm Huế',
      'in ảnh cá nhân lên áo',
      'áo thun cotton oversize',
    ],
    tier3: [
      'ITSME 80 Bà Triệu',
      'in áo lấy nhanh trong ngày Huế',
      'itsme.style',
      'Hue souvenir graphic tee',
      'free custom tee design Hue',
    ],
  },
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
