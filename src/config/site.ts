import { STORE_ZALO_PHONE, STORE_ZALO_URL } from '../utils/store-contact.mjs';
import type {
  DiscountType,
  FitPreference,
  QuantityDiscountTier,
  SizeChartRow,
  StudioPriceLine,
} from '../utils/studio-size-price';

export type {
  DiscountType,
  FitPreference,
  QuantityDiscountTier,
  SizeChartRow,
  StudioPriceLine,
};

export interface SynonymRule {
  triggers: string[];
  expandsTo: string;
}

export interface SeoKeywordTiers {
  tier1: string[];
  tier2: string[];
  tier3: string[];
}

export interface WebsiteDisplayCopyConfig {
  promoToastCtaVi: string;
  promoToastCtaEn: string;
  promoToastCtaUrl: string;
  promoToastTabVi: string;
  promoToastTabEn: string;
  brandSloganVi: string;
  brandSloganEn: string;
  headerTaglineVi: string;
  headerTaglineEn: string;
  footerStoryVi: string;
  footerStoryEn: string;
  luckyDockBtnVi: string;
  luckyDockBtnEn: string;
  luckyDockWinnersVi: string;
  luckyDockWinnersEn: string;
  luckyModalTitleVi: string;
  luckyModalTitleEn: string;
  luckyModalSubtitleVi: string;
  luckyModalSubtitleEn: string;
  luckySubmitBtnVi: string;
  luckySubmitBtnEn: string;
  luckyThankYouBadgeVi: string;
  luckyThankYouBadgeEn: string;
  luckyThankYouNoteVi: string;
  luckyThankYouNoteEn: string;
}

export const DEFAULT_WEBSITE_COPY: WebsiteDisplayCopyConfig = {
  promoToastCtaVi: 'Nhắn Zalo nhận ưu đãi →',
  promoToastCtaEn: 'Claim on Zalo →',
  promoToastCtaUrl: '',
  promoToastTabVi: 'Ưu đãi',
  promoToastTabEn: 'Promo',
  brandSloganVi: 'Nuông chiều mọi cá tính - in ấn áo quần theo yêu cầu',
  brandSloganEn: 'Pampering every personality - custom apparel printing',
  headerTaglineVi: 'In áo DTG theo yêu cầu',
  headerTaglineEn: 'Custom DTG Printing',
  footerStoryVi:
    'Tại Itsme, chúng mình tin rằng chiếc áo đẹp nhất là chiếc áo nói lên đúng con người bạn.\nChỉ cần chia sẻ ý tưởng — từ câu nói tâm đắc, nhân vật yêu thích đến bức ảnh kỷ niệm.\nĐội ngũ Itsme sẽ thiết kế miễn phí cho đến khi bạn thật sự ưng ý.\nCông nghệ in DTG trực tiếp lên vải cho hình in sắc nét, mềm mịn và bền màu.\nNhận in từ 1 chiếc đến đồng phục nhóm tại 80 Bà Triệu, TP. Huế.',
  footerStoryEn:
    'At Itsme, we believe the best shirt is one that truly expresses who you are.\nShare your idea — a quote, favorite character, or cherished photo — and we design it free until you love every detail.\nDirect-to-Garment (DTG) printing delivers sharp, soft, breathable prints from 1 tee to full group sets.\nVisit our studio at 80 Ba Trieu, Hue City.',
  luckyDockBtnVi: 'Bốc thăm trúng quà',
  luckyDockBtnEn: 'Lucky Draw',
  luckyDockWinnersVi: 'Kết quả tuần',
  luckyDockWinnersEn: 'Weekly Results',
  luckyModalTitleVi: 'Bốc Thăm Trúng Quà ITSME',
  luckyModalTitleEn: 'ITSME Weekly Lucky Draw',
  luckyModalSubtitleVi:
    'Quay số tự động vào Thứ 6 hàng tuần.\nMã dự thưởng có giá trị suốt {validYears} năm!',
  luckyModalSubtitleEn:
    'Automatic weekly draw every Friday.\nYour lucky code stays valid for {validYears} full year!',
  luckySubmitBtnVi: '🎉 Bốc thăm & Nhận mã số qua Email!',
  luckySubmitBtnEn: '🎉 Register & Get My Lucky Code via Email!',
  luckyThankYouBadgeVi: '🎊 Đăng ký tham gia bốc thăm thành công!',
  luckyThankYouBadgeEn: '🎊 Registration Confirmed!',
  luckyThankYouNoteVi:
    'Mã dự thưởng đã được gửi về email {email}{validUntilText}.\nHãy ghé website Thứ 6 hàng tuần để đối chiếu kết quả nhé!',
  luckyThankYouNoteEn:
    'Your lucky code has been sent to {email}.\nKeep this code and revisit every Friday to check winning numbers!',
};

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
    companyEmail?: string;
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
  webCopy?: Partial<WebsiteDisplayCopyConfig>;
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

/**
 * Cloudinary mirror of the R2 `designs/` folder (tier 2).
 * An auto-upload mapping in the Cloudinary account (folder `itsme-r2` -> https://img.itsme.style/designs/)
 * lets Cloudinary copy a file from R2 on its first request and keep it, so recolored / replaced / quick-uploaded
 * pictures also exist on tier 2. Public names only: no API key is needed here.
 */
export const CLOUDINARY_MIRROR = {
  cloudName: 'pot7fxry',
  folder: 'itsme-r2',
  r2Prefix: 'designs/',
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

export interface CustomerEmailTemplateItem {
  subject: string;
  intro: string;
  rulesOrGuide: string;
  footer: string;
  imageUrl?: string;
}

export interface CustomerEmailTemplatesConfig {
  regVi: CustomerEmailTemplateItem;
  regEn: CustomerEmailTemplateItem;
  winVi: CustomerEmailTemplateItem;
  surveyVi?: CustomerEmailTemplateItem;
  birthdayVi?: CustomerEmailTemplateItem;
  orderDepositVi?: CustomerEmailTemplateItem;
}

export interface SurveyQuestionItem {
  id: string;
  label?: string;
  text: string;
  type: 'choice' | 'text';
  required?: boolean;
  options?: Array<{ value: string; label: string }>;
}

export interface SurveyInternalGiftItem {
  id: string;
  name: string;
  criteria: string;
  quantity: number;
}

export interface SurveyCampaignRecord {
  id: string;
  name: string;
  shareUrl: string;
  status: 'active' | 'ended';
  startedAt: string;
  endedAt: string;
  sheetName: string;
  fileId: string;
  fileUrl: string;
  fileName?: string;
  overflowFiles?: Array<{
    part: number;
    fileId: string;
    fileUrl: string;
    fileName: string;
    sheetName: string;
    rows: number;
    createdAt: string;
  }>;
  r2Shards?: Array<{
    part: number;
    key: string;
    rows: number;
    bytes?: number;
    updatedAt?: string;
  }>;
  totalResponses?: number;
  claimedCount?: number;
  configSnapshot?: Partial<SurveyConfig> | null;
}

export interface SurveyConfig {
  enabled: boolean;
  campaignId?: string;
  campaignName?: string;
  campaignTag?: string;
  campaignStartedAt?: string;
  startDate?: string;
  endDate?: string;
  dailyCountdownEnabled?: boolean;
  resumedAfterExpiry?: boolean;
  resumedAt?: string;
  voucherValidityValue?: number;
  voucherValidityUnit?: 'days' | 'months' | 'years';
  dockCountdownTodayLabel?: string;
  dockCountdownDaysLabel?: string;
  dockCountdownLastDayLabel?: string;
  modalCountdownPrefix?: string;
  modalCountdownTodayTemplate?: string;
  modalCountdownDaysTemplate?: string;
  modalCountdownLastDayTemplate?: string;
  giftValidityTextTemplate?: string;
  showGiftValidityNote?: boolean;
  successBadgeText?: string;
  successDuplicateBadgeText?: string;
  successGiftNoteText?: string;
  discountPercent?: number;
  offerLabel?: string;
  offerRule?: string;
  internalGifts?: SurveyInternalGiftItem[];
  autoOpenByLink: boolean;
  preventDuplicatePhone: boolean;
  requirePhone: boolean;
  requireEmail: boolean;
  requireBirthday: boolean;
  crossEnrollLuckyDraw: boolean;
  luckyCrossEnrollSurvey?: boolean;
  badgeText: string;
  floatingTitle: string;
  floatingSub: string;
  title: string;
  subtitle: string;
  giftHighlight?: string;
  questionHeading?: string;
  question: string;
  yesLabel: string;
  noLabel: string;
  questions?: SurveyQuestionItem[];
  replyYes: string;
  replyNo: string;
  submitBtnText: string;
  footerNote: string;
  storeAddress: string;
  showFacebookField: boolean;
  showTiktokField: boolean;
  cacheMinutes: number;
  maxRowsPerFile?: number;
  updatedAt?: string;
}

export const SURVEY_PRESET_SOURCES = [
  { key: 'fb_11h', label: 'Facebook 11h–13h (Khung trưa)', note: 'Bài đăng Fanpage khung giờ nghỉ trưa 11h–13h' },
  { key: 'fb_19h', label: 'Facebook 19h–22h (Khung tối)', note: 'Bài đăng Fanpage khung giờ thư giãn tối 19h–22h' },
  { key: 'qr_cuahang', label: 'QR tại cửa hàng 80 Bà Triệu', note: 'Khách quét mã QR trực tiếp tại quầy/biển cửa hàng' },
  { key: 'tiktok', label: 'TikTok / Bio', note: 'Khách vào từ kênh TikTok hoặc link Bio' },
  { key: 'zalo', label: 'Zalo / Khách quen', note: 'Khách nhấn link gửi qua Zalo' },
  { key: 'web_icon', label: 'Icon nổi trên Website', note: 'Khách tự bấm nút khảo sát nổi góc dưới trái web' },
] as const;

export const DEFAULT_SURVEY_CONFIG: SurveyConfig = {
  enabled: true,
  campaignId: 'CAMP-001',
  campaignName: 'Chiến dịch Khai trương 230K',
  campaignTag: 'CHIẾN DỊCH KHAI TRƯƠNG • 80 BÀ TRIỆU',
  startDate: '',
  endDate: '',
  dailyCountdownEnabled: true,
  resumedAfterExpiry: false,
  voucherValidityValue: 1,
  voucherValidityUnit: 'years',
  dockCountdownTodayLabel: 'Hôm nay • {hms}',
  dockCountdownDaysLabel: 'Còn {days} ngày • {hms}',
  dockCountdownLastDayLabel: 'Ngày cuối • {hms}',
  modalCountdownPrefix: '⏱️ Đếm ngược hôm nay',
  modalCountdownTodayTemplate: '⏱️ Đếm ngược 24h hôm nay ({today}): {hms}',
  modalCountdownDaysTemplate: '⏱️ Còn {days} ngày (đến hết {endDate}) • Đếm ngược hôm nay: {hms}',
  modalCountdownLastDayTemplate: '🔥 Ngày cuối chiến dịch ({endDate}) • Đếm ngược hôm nay: {hms}',
  giftValidityTextTemplate: '🎁 Quà tặng có giá trị sử dụng trong {duration} (hạn đến {validUntil})',
  showGiftValidityNote: true,
  successBadgeText: '🎉 HOÀN TẤT KHẢO SÁT THÀNH CÔNG!',
  successDuplicateBadgeText: '💎 THÔNG TIN CỦA BẠN ĐÃ ĐƯỢC GHI NHẬN TRƯỚC ĐÓ!',
  successGiftNoteText:
    '🎁 Quà tặng của bạn đã được lưu theo Mã Khách Hàng.\nThời hạn sử dụng quà tặng: {duration} (hạn đến {validUntil}).',
  discountPercent: 20,
  offerLabel: 'Giảm 20% trên tổng hóa đơn',
  offerRule: 'Áp dụng cho mỗi đơn hàng riêng biệt',
  internalGifts: [],
  autoOpenByLink: true,
  preventDuplicatePhone: true,
  requirePhone: true,
  requireEmail: false,
  requireBirthday: true,
  crossEnrollLuckyDraw: true,
  luckyCrossEnrollSurvey: false,
  badgeText: 'Quà 230K',
  floatingTitle: 'Khảo sát 30s • Nhận quà 230K',
  floatingSub: '100% nhận quà bí mật tại 80 Bà Triệu',
  title: 'Khảo sát 30 giây – Rinh ngay bộ quà bí mật 230K',
  subtitle:
    'Áp dụng trực tiếp cho 100% khách tham gia.\nGhé trải nghiệm chất vải & mẫu in DTG tại ITSME 80 Bà Triệu.',
  giftHighlight:
    '100% nhận Bộ 2 món quà bí mật 230.000đ\n+ đặc quyền ưu đãi tháng sinh nhật!',
  questionHeading: 'CÂU HỎI KHẢO SÁT DUY NHẤT (1 CHẠM)',
  question:
    'Bạn có muốn áo quần mình mặc mang dấu ấn cá nhân, được hỗ trợ thiết kế miễn phí, giá cả vẫn như trên thị trường không?',
  yesLabel: 'Có, mình rất thích!',
  noLabel: 'Không, mình chưa có nhu cầu',
  questions: [
    {
      id: 'q1',
      text: 'Bạn có muốn áo quần mình mặc mang dấu ấn cá nhân, được hỗ trợ thiết kế miễn phí, giá cả vẫn như trên thị trường không?',
      type: 'choice',
      required: true,
      options: [
        { value: 'Có', label: 'Có, mình rất thích!' },
        { value: 'Không', label: 'Không, mình chưa có nhu cầu' },
      ],
    },
  ],
  replyYes:
    'Itsme đã chuẩn bị cho bạn 2 món quà bí mật trị giá 230k.\nHãy đến ngay 80 Bà Triệu để nhận hoàn toàn miễn phí!',
  replyNo:
    'Không sao, Itsme đã chuẩn bị cho bạn 2 món quà bí mật trị giá 230k.\nHãy đến ngay 80 Bà Triệu để nhận hoàn toàn miễn phí!',
  submitBtnText: '🎁 Gửi khảo sát – Nhận quà bí mật 230K',
  footerNote:
    'Thao tác chỉ 30 giây • Tự động kích hoạt ưu đãi tháng sinh nhật • 1 SĐT = 1 phần quà',
  storeAddress: '80 Bà Triệu, TP. Huế',
  showFacebookField: true,
  showTiktokField: true,
  cacheMinutes: 3,
  maxRowsPerFile: 10000,
};

export const DEFAULT_EMAIL_TEMPLATES: CustomerEmailTemplatesConfig = {
  regVi: {
    subject: 'ITSME — Mã khách hàng & dự thưởng của bạn: {code}',
    intro:
      'Cảm ơn bạn đã đăng ký tham gia chương trình Bốc Thăm May Mắn Hàng Tuần tại ITSME.\nMã số dưới đây là Mã Khách Hàng duy nhất của bạn (dùng chung cho bốc thăm, khảo sát và tích lũy ưu đãi nhiều năm):',
    rulesOrGuide:
      'ITSME quay số tự động vào Thứ 6 hàng tuần. Hãy ghé website {website} mỗi tuần để đối chiếu kết quả.\nNếu mã số của bạn trúng thưởng trong kỳ quay đã công bố, ITSME sẽ gửi Email thông báo chính thức.\nThời hạn nhận giải là {claimMonths} tháng kể từ ngày nhận Email tại {storeAddress}.\nKhi ghé cửa hàng, bạn chỉ cần báo Số điện thoại, Họ tên hoặc Mã KH {code} là nhân viên hỗ trợ ngay.',
    footer: 'Zalo / Hotline: {zalo} • Email: {companyEmail} • {storeAddress}',
    imageUrl: '',
  },
  regEn: {
    subject: 'ITSME — Your Official Customer & Lucky Draw Code: {code}',
    intro:
      'Thank you for joining the ITSME Weekly Lucky Draw.\nHere is your official lifelong customer & lucky ticket code:',
    rulesOrGuide:
      'Automatic weekly draws run every Friday. Visit {website} each week to check the latest results.\nOfficial winners receive a confirmation email directly from ITSME.\nPrizes can be claimed within {claimMonths} months at {storeAddress}.',
    footer: 'Zalo / Hotline: {zalo} • Email: {companyEmail} • {storeAddress}',
    imageUrl: '',
  },
  winVi: {
    subject: 'Thông báo trúng giải {rank} tại ITSME (Mã KH: {code})',
    intro:
      'Xin chúc mừng {name}!\nMã số dự thưởng của bạn đã chính thức trúng giải trong kỳ quay thưởng ngày {drawDate} tại ITSME:',
    rulesOrGuide:
      'Thời hạn nhận giải: Trong vòng {claimMonths} tháng kể từ ngày nhận Email này (hạn chót: {deadline}).\nĐịa điểm nhận giải: Mang theo Email này, Số điện thoại hoặc Mã KH {code} đến trực tiếp {storeAddress}.\nCần hỗ trợ nhanh, hãy nhắn Zalo / Hotline: {zalo} hoặc Email: {companyEmail}.',
    footer: 'Cảm ơn bạn đã đồng hành cùng ITSME — Nuông chiều mọi cá tính!',
    imageUrl: '',
  },
  surveyVi: {
    subject: 'ITSME — Xác nhận {campaignName} & Mã khách hàng của bạn: {code}',
    intro:
      'Cảm ơn bạn đã hoàn thành {campaignName} tại ITSME.\nMã {code} dưới đây vừa là mã nhận quà tặng, vừa là mã Bốc Thăm May Mắn và Mã Khách Hàng thân thiết được ITSME lưu giữ nhiều năm:',
    rulesOrGuide:
      '{replyMessage}\nThời hạn sử dụng quà tặng: {giftValidityText}.\nKhi ghé {storeAddress} nhận quà tặng, bạn chỉ cần báo Số điện thoại, Họ tên hoặc Mã Khách Hàng {code}.\nMã {code} đồng thời được kích hoạt cho các chương trình quà tặng & Bốc Thăm May Mắn tại {website}.',
    footer: 'Zalo / Hotline: {zalo} • Email: {companyEmail} • {storeAddress}',
    imageUrl: '',
  },
  birthdayVi: {
    subject: 'Chúc mừng sinh nhật {name} — Quà tặng tháng sinh nhật từ ITSME!',
    intro:
      'Chúc mừng sinh nhật {name}!\nITSME chúc bạn một tuổi mới thật nhiều niềm vui, năng lượng rực rỡ và luôn tự tin thể hiện chất riêng.\nNhân dịp sinh nhật ({dob}), ITSME đã chuẩn bị riêng phần quà tặng sinh nhật đặc biệt dành cho bạn:',
    rulesOrGuide:
      'Ưu đãi & quà tặng tháng sinh nhật dành riêng cho khách hàng thân thiết ITSME trong suốt {birthMonth}.\nKhi ghé {storeAddress}, bạn chỉ cần báo Số điện thoại, Họ tên hoặc Mã Khách Hàng {code} để nhân viên trao quà ngay.\nHỗ trợ thiết kế hình in DTG miễn phí 100% — nhắn Zalo {zalo} hoặc ghé {website} để xem thêm mẫu mới nhé!',
    footer: 'Thương mến từ ITSME DTG Studio • Zalo: {zalo} • Email: {companyEmail} • {storeAddress}',
    imageUrl: '',
  },
  orderDepositVi: {
    subject: 'ITSME — Xác nhận đặt cọc đơn hàng {orderId} ({code})',
    intro:
      'Cảm ơn {name} đã tin tưởng đặt hàng tại ITSME DTG Studio.\nITSME xin xác nhận đã nhận tiền đặt cọc cho đơn hàng {orderId} của quý khách với thông tin chi tiết bên dưới:',
    rulesOrGuide:
      'Số tiền còn lại ({remainingAmount}) quý khách sẽ thanh toán khi nhận hàng tại {storeAddress} hoặc khi nhận giao hàng.\nKhi đến nhận hàng, quý khách chỉ cần báo Số điện thoại, Họ tên, Mã đơn {orderId} hoặc Mã KH {code}.\nNếu cần chỉnh sửa mẫu thiết kế, màu áo, size hoặc lịch hẹn nhận hàng, vui lòng nhắn Zalo {zalo} hoặc phản hồi trực tiếp Email {companyEmail}.',
    footer: 'Cảm ơn quý khách đã đồng hành cùng ITSME • Zalo: {zalo} • Email: {companyEmail} • {storeAddress}',
    imageUrl: '',
  },
};

export const SITE_CONFIG = {
  brand: 'ITSME',
  siteUrl: 'https://itsme.style',
  defaultOgImage: 'https://itsme.style/og-itsme.jpg?v=2',
  defaultOgImageWidth: 1200,
  defaultOgImageHeight: 675,
  email: 'itsmestyle102@gmail.com',
  adminHeartEmail: 'itsmestyle102@gmail.com',
  zaloPhone: STORE_ZALO_PHONE,
  zaloUrl: STORE_ZALO_URL,
  addressVi: '80 Bà Triệu, TP. Huế',
  addressEn: '80 Ba Trieu, Hue City',
  mapsUrl: 'https://maps.google.com/?q=80+Ba+Trieu+Hue+Vietnam',
  openHours: '08:30 – 21:30 hàng ngày',
  edgeConfigUrl: 'https://img.itsme.style/config/site-config.json',
  googleSheetWebhookUrl:
    'https://script.google.com/macros/s/AKfycbxu0AMSvr1fcV2hPxk9NoFP62vqo1O4bzJuUp_cawTwyAyuabs8jhuVkNWCEW1HOWY/exec',
  workCalendarAdminUrl:
    'https://script.google.com/macros/s/AKfycbyDXs-HriUwlJYQ6RctX6-jebQO90Z4hMYOS_ZduTmUdXHLZicOw6kWFWi98ytZTaw/exec',
  workCalendarStaffUrl:
    'https://script.google.com/macros/s/AKfycbyDXs-HriUwlJYQ6RctX6-jebQO90Z4hMYOS_ZduTmUdXHLZicOw6kWFWi98ytZTaw/exec?view=staff',
  cacheKey: 'itsme-site-config-v6',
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
    companyEmail: SITE_CONFIG.email,
    messengerUrl: '',
    mapsUrl: SITE_CONFIG.mapsUrl,
    openHours: SITE_CONFIG.openHours,
    orderTemplateVi:
      'Chào ITSME! Mình muốn đặt in mẫu {code} ({link}) — tư vấn giúp mình size áo & giá nhé!',
  },
  promoToast: {
    enabled: false,
    vi: `🎁 Giảm 10% khi in từ 2 áo trở lên.\nNhắn Zalo ${STORE_ZALO_PHONE} để nhận ưu đãi ngay!`,
    en: `🎁 10% OFF on 2+ custom tees.\nMessage Zalo ${STORE_ZALO_PHONE} to claim now!`,
  },
  webCopy: { ...DEFAULT_WEBSITE_COPY },
  synonyms: [
    { triggers: ['hue', 'co do', 'dai noi', 'song huong', 'trang tien', 'bun bo', 'luu niem'], expandsTo: 'huế việt nam local pride hue vietnam' },
    { triggers: ['cafe', 'coffee', 'ca phe muoi', 'tra sua', 'matcha', 'do an', 'pho', 'banh mi'], expandsTo: 'ẩm thực cà phê food coffee' },
    { triggers: ['du lich', 'cam trai', 'camping', 'phuot', 'bien', 'nui', 'chill'], expandsTo: 'du lịch travel thiên nhiên nature' },
    { triggers: ['meo', 'cho', 'cun', 'boss', 'sen', 'capybara', 'gau', 'dong vat', 'thu cung'], expandsTo: 'thú cưng pets animals' },
    { triggers: ['ao doi', 'ao cap', 'nguoi yeu', 'tinh yeu', 'ny', 'couple'], expandsTo: 'áo đôi couple' },
    { triggers: ['ao lop', 'dong phuc', 'clb', 'cau lac bo', 'team building', 'cong ty', 'nhom'], expandsTo: 'áo lớp nhóm team class' },
    { triggers: ['in anh', 'anh that', 'anh ca nhan', 'in hinh nguoi yeu', 'custom'], expandsTo: 'in ảnh cá nhân custom photo bootleg' },
    { triggers: ['anime', 'manga', 'otaku', 'one piece', 'luffy', 'naruto', 'goku', 'jujutsu'], expandsTo: 'anime manga' },
    { triggers: ['fan art', 'fanart', 'phac hoa', 'hoat hinh tq', 'hoat hinh trung quoc', 'nhan vat noi tieng'], expandsTo: 'fan art fanart hoạt hình trung quốc donghua' },
    { triggers: ['co dai', 'trung co', 'di tich', 'lich su', 'hoa van co', 'ky tu co', 'ai cap', 'hy lap', 'la ma', 'viking', 'dong son'], expandsTo: 'cổ đại ancient historical trung cổ di tích lịch sử' },
    { triggers: ['kham pha', 'gia tuong', 'vu tru', 'tri tuong tuong', 'hy vong', 'nhiem mau', 'ky ao', 'thien ha', 'hanh tinh', 'fantasy', 'cosmos'], expandsTo: 'khám phá giả tưởng exploration fantasy vũ trụ' },
    { triggers: ['kpop', 'idol', 'blackpink', 'bts', 'son tung', 'concert', 'fanclub', 'vpop'], expandsTo: 'idol k-pop fandom' },
    { triggers: ['meme', 'hai', 'bua', 'lay', 'ca khia', 'troll', 'cheems', 'doc la'], expandsTo: 'hài hước meme funny' },
    { triggers: ['de thuong', 'cute', 'kawaii', 'dang yeu', 'chibi', 'xinh'], expandsTo: 'chibi cute pastel' },
    { triggers: ['nhat ban', 'ukiyo', 'song kanagawa', 'ca chep koi', 'samurai', 'oni', 'hoa anh dao'], expandsTo: 'nhật bản ukiyo-e japanese' },
    { triggers: ['xe', 'oto', 'sieu xe', 'f1', 'jdm', 'porsche', 'moto', 'xe may', 'dua xe', 'racing'], expandsTo: 'xe cộ racing cars motorsport' },
    { triggers: ['den', 'toi mau', 'gothic', 'grunge', 'rock', 'metal', 'dau lau', 'ngau'], expandsTo: 'darkwear gothic streetwear' },
    { triggers: ['tet', 'noel', 'giang sinh', 'halloween', 'valentine', 'trung thu', '8/3', '20/10', 'le hoi'], expandsTo: 'lễ tết sự kiện holidays events' },
    { triggers: ['tre em', 'be trai', 'be gai', 'ao be', 'kids', 'thieu nhi'], expandsTo: 'trẻ em kids gia đình family' },
    // Đồng nghĩa màu sắc & chủ thể nội dung (dùng cho bảng từ nội dung trong smart-search)
    { triggers: ['cun', 'cho', 'dog', 'puppy'], expandsTo: 'chó cún dog' },
    { triggers: ['meo', 'cat', 'kitty'], expandsTo: 'mèo cat' },
    { triggers: ['cf', 'ca phe', 'cafe', 'coffee', 'kafe'], expandsTo: 'cà phê cafe coffee' },
    { triggers: ['tra sua', 'trasua', 'milk tea', 'boba'], expandsTo: 'trà sữa milk tea' },
    { triggers: ['den', 'black'], expandsTo: 'đen black' },
    { triggers: ['trang', 'white'], expandsTo: 'trắng white' },
    { triggers: ['do', 'red'], expandsTo: 'đỏ red' },
    { triggers: ['xanh duong', 'xanh bien', 'navy', 'blue'], expandsTo: 'xanh dương navy blue' },
    { triggers: ['xanh la', 'xanh reu', 'green'], expandsTo: 'xanh lá xanh rêu green' },
    { triggers: ['vang', 'yellow', 'gold'], expandsTo: 'vàng yellow gold' },
    { triggers: ['hong', 'pink'], expandsTo: 'hồng pink' },
    { triggers: ['nau', 'brown'], expandsTo: 'nâu brown' },
    { triggers: ['xam', 'ghi', 'gray', 'grey'], expandsTo: 'xám gray' },
    { triggers: ['kem', 'mau be', 'cream', 'beige'], expandsTo: 'kem be cream beige' },
    { triggers: ['mau tim', 'purple', 'violet'], expandsTo: 'tím purple' },
    { triggers: ['rong', 'dragon'], expandsTo: 'rồng dragon' },
    { triggers: ['con ho', 'cop', 'tiger'], expandsTo: 'hổ cọp tiger' },
    { triggers: ['gau', 'bear'], expandsTo: 'gấu bear' },
    { triggers: ['con cao', 'fox'], expandsTo: 'cáo fox' },
    { triggers: ['soi', 'wolf'], expandsTo: 'sói wolf' },
    { triggers: ['buom', 'butterfly'], expandsTo: 'bướm butterfly' },
    { triggers: ['phi hanh gia', 'astronaut'], expandsTo: 'phi hành gia astronaut' },
    { triggers: ['hoa', 'flower', 'floral'], expandsTo: 'hoa flower' },
    { triggers: ['dau lau', 'skull'], expandsTo: 'đầu lâu skull' },
  ],
};

export type PrintZoneId = 'front' | 'back' | 'left-sleeve' | 'right-sleeve';
export type BlankShapeType =
  | 'oversize-tee'
  | 'regular-tee'
  | 'long-sleeve'
  | 'polo'
  | 'hoodie'
  | 'sweater'
  | 'boxy-tee'
  | 'athletic-tee'
  | 'relaxed-tee'
  | 'slim-tee'
  | 'raglan-tee'
  | 'tank-top'
  | 'pocket-tank'
  | 'midi-dress'
  | 'baseball-jersey'
  | 'street-hoodie'
  | 'heavy-hoodie'
  | 'hood-up-hoodie'
  | 'crewneck-relaxed'
  | 'woman-sweater'
  | 'crop-top'
  | 'sweater-vest'
  | 'half-zip'
  | 'mock-neck'
  | 'polo-pro'
  | 'polo-long'
  | 'varsity-jacket'
  | 'bomber-jacket'
  | 'denim-jacket'
  | 'shirt-short'
  | 'shirt-long'
  | 'jogger-pants'
  | 'cotton-shorts'
  | 'wide-pants'
  | 'cargo-pants';

/** How a custom .glb garment handles fabric color: recolorable by default, or keep the file's own color/texture. */
export type CustomGlbColorMode = 'recolor' | 'keep-file';

/** A plain cotton garment customers can place prints on in the 3D studio. */
export interface BlankGarmentPreset {
  /** One of the built-in ids, or a custom id added in /admin */
  id: string;
  enabled: boolean;
  nameVi: string;
  nameEn: string;
  fabricNoteVi: string;
  fabricNoteEn: string;
  shapeType: BlankShapeType;
  defaultColorHex: string;
  /** Optional .glb model used instead of the built-in shape */
  customGlbUrl?: string;
  /** Fabric color handling for customGlbUrl: 'recolor' (default) or 'keep-file' */
  customGlbColorMode?: CustomGlbColorMode;
  previewImageUrl?: string;
  zones: PrintZoneId[];
}

/** What the admin changed on one print, or a print uploaded straight from /admin. */
export interface PrintOverrideMeta {
  code: string;
  hidden?: boolean;
  title?: string;
  categories?: string[];
  r2Key?: string;
  driveId?: string;
  src?: string;
  /** True 4K master copy on R2 / Drive for lossless downloads */
  hdKey?: string;
  hdDriveId?: string;
  parentCode?: string;
  /** When the picture was uploaded from /admin */
  uploadedAt?: string;
}

/** Customer-side local background removal mode for uploaded pictures. */
export type BgRemoveCustomerMode = 'off' | 'solid';

/** Print library + 3D blank garment studio. Every public switch stays false until the owner turns it on in /admin. */
export interface CustomPrintStudioConfig {
  /** Blank garment card at position #1 of the home page grid */
  galleryCardEnabled: boolean;
  /** Customers may open /tu-thiet-ke */
  studioPageEnabled: boolean;
  /** Print swap button on the shirt detail page */
  detailPrintSwapEnabled: boolean;
  /** Also show the #1 card on category pages */
  showCardOnCategoryPages: boolean;
  /** Show height/weight size guide to customers (default false) */
  showSizeGuide: boolean;
  /** Show reference price table and estimate to customers (default false) */
  showPriceEstimate: boolean;

  cardBadgeVi: string;
  cardBadgeEn: string;
  cardTitleVi: string;
  cardTitleEn: string;
  cardSubVi: string;
  cardSubEn: string;
  /** Empty = built-in garment picture */
  cardPreviewImageUrl: string;

  pageTitleVi: string;
  pageTitleEn: string;
  pageSubtitleVi: string;
  pageSubtitleEn: string;
  backBtnVi: string;
  backBtnEn: string;
  /** Placeholders: {blank} {color} {front} {back} {leftSleeve} {rightSleeve} */
  zaloOrderTemplateVi: string;

  detailBtnTitleVi: string;
  detailBtnTitleEn: string;
  detailBtnSubVi: string;
  detailBtnSubEn: string;

  defaultBlankId: string;
  /** 0.35 to 1: how strongly folds and cotton texture show through the ink */
  realisticBlendStrength: number;
  /** Customers may try a picture from their own device (never uploaded) */
  allowCustomerUploadPreview: boolean;
  /** Customers may add custom Vietnamese text prints on 2D/3D garments (default false) */
  allowCustomerTextPrint: boolean;
  /** Customers may generate custom print graphics using AI (default false) */
  aiPrintEnabled: boolean;
  /** Daily shop-wide AI print generation cap (default 120, 1..10000) */
  aiPrintShopDailyLimit: number;
  /** Daily per-visitor AI print generation cap (default 3, 1..50) */
  aiPrintVisitorDailyLimit: number;
  /** Local on-device background removal for customer uploads ('off' | 'solid', default 'off') */
  bgRemoveCustomerMode: BgRemoveCustomerMode;

  blanks: BlankGarmentPreset[];
  /** Ids of the blanks as arranged by the admin; empty = order of the list above. See utils/blank-order.ts */
  blankOrder: string[];
  /** Ids of the blanks that always stand first */
  pinnedBlanks: string[];
  /** Keyed by print code, e.g. PRINT-051-1 */
  printOverrides: Record<string, PrintOverrideMeta>;
  /** Reference price and size table per garment line edited in /admin Section 2B (empty by default) */
  priceTable: StudioPriceLine[];
}

const ALL_PRINT_ZONES: PrintZoneId[] = ['front', 'back', 'left-sleeve', 'right-sleeve'];
const BODY_ONLY_ZONES: PrintZoneId[] = ['front', 'back'];

export const DEFAULT_BLANK_GARMENTS: BlankGarmentPreset[] = [
  {
    id: 'oversize-tee',
    enabled: true,
    nameVi: 'Áo thun Oversize',
    nameEn: 'Oversize Tee',
    fabricNoteVi: 'Cotton 100% 250gsm • Form rộng streetwear',
    fabricNoteEn: '100% cotton 250gsm • Boxy streetwear fit',
    shapeType: 'oversize-tee',
    defaultColorHex: '#f4f5f7',
    zones: [...ALL_PRINT_ZONES],
  },
  {
    id: 'regular-tee',
    enabled: true,
    nameVi: 'Áo thun Regular',
    nameEn: 'Regular Tee',
    fabricNoteVi: 'Cotton 100% • Form vừa, dễ mặc hàng ngày',
    fabricNoteEn: '100% cotton • Classic everyday fit',
    shapeType: 'regular-tee',
    defaultColorHex: '#f4f5f7',
    zones: [...ALL_PRINT_ZONES],
  },
  {
    id: 'long-sleeve',
    enabled: true,
    nameVi: 'Áo thun tay dài',
    nameEn: 'Long-Sleeve Tee',
    fabricNoteVi: 'Cotton 100% • Bo cổ tay gọn gàng',
    fabricNoteEn: '100% cotton • Ribbed cuffs',
    shapeType: 'long-sleeve',
    defaultColorHex: '#f4f5f7',
    zones: [...ALL_PRINT_ZONES],
  },
  {
    id: 'polo',
    enabled: true,
    nameVi: 'Áo Polo',
    nameEn: 'Polo Shirt',
    fabricNoteVi: 'Cotton cá sấu • Cổ bẻ lịch sự',
    fabricNoteEn: 'Cotton piqué • Smart folded collar',
    shapeType: 'polo',
    defaultColorHex: '#f4f5f7',
    zones: [...ALL_PRINT_ZONES],
  },
  {
    id: 'hoodie',
    enabled: true,
    nameVi: 'Áo Hoodie',
    nameEn: 'Hoodie',
    fabricNoteVi: 'Nỉ cotton dày • Có mũ và túi trước',
    fabricNoteEn: 'Heavy cotton fleece • Hood and front pocket',
    shapeType: 'hoodie',
    defaultColorHex: '#f4f5f7',
    zones: [...ALL_PRINT_ZONES],
  },
  {
    id: 'sweater',
    enabled: true,
    nameVi: 'Áo Sweater',
    nameEn: 'Sweatshirt',
    fabricNoteVi: 'Nỉ cotton mềm • Cổ tròn, bo gấu',
    fabricNoteEn: 'Soft cotton fleece • Crew neck, ribbed hem',
    shapeType: 'sweater',
    defaultColorHex: '#f4f5f7',
    zones: [...ALL_PRINT_ZONES],
  },
  {
    id: 'boxy-tee',
    enabled: true,
    nameVi: 'Áo thun Boxy Streetwear',
    nameEn: 'Boxy Streetwear Tee',
    fabricNoteVi: 'Cotton dày 260gsm • Vai trễ, dáng boxy rộng',
    fabricNoteEn: 'Heavy 260gsm cotton • Drop-shoulder boxy cut',
    shapeType: 'boxy-tee',
    defaultColorHex: '#f4f5f7',
    zones: [...ALL_PRINT_ZONES],
  },
  {
    id: 'athletic-tee',
    enabled: true,
    nameVi: 'Áo thun Form Chuẩn Pro',
    nameEn: 'Fitted Pro Tee',
    fabricNoteVi: 'Cotton mịn 220gsm • Ôm vai gọn gàng',
    fabricNoteEn: 'Smooth 220gsm cotton • Tailored shoulder fit',
    shapeType: 'athletic-tee',
    defaultColorHex: '#f4f5f7',
    zones: [...ALL_PRINT_ZONES],
  },
  {
    id: 'relaxed-tee',
    enabled: true,
    nameVi: 'Áo thun Cổ tròn Rũ',
    nameEn: 'Draped Relaxed Tee',
    fabricNoteVi: 'Cotton rũ tự nhiên • Nếp vải mềm mại',
    fabricNoteEn: 'Soft draped cotton • Natural relaxed folds',
    shapeType: 'relaxed-tee',
    defaultColorHex: '#f4f5f7',
    zones: [...ALL_PRINT_ZONES],
  },
  {
    id: 'slim-tee',
    enabled: true,
    nameVi: 'Áo thun Slim Basic',
    nameEn: 'Slim Basic Tee',
    fabricNoteVi: 'Cotton co giãn nhẹ • Bo cổ tròn gọn',
    fabricNoteEn: 'Light stretch cotton • Clean ribbed crew neck',
    shapeType: 'slim-tee',
    defaultColorHex: '#f4f5f7',
    zones: [...ALL_PRINT_ZONES],
  },
  {
    id: 'raglan-tee',
    enabled: true,
    nameVi: 'Áo thun Tay lỡ',
    nameEn: 'Drop-Sleeve Tee',
    fabricNoteVi: 'Cotton 100% • Tay thoải mái, dễ phối đồ',
    fabricNoteEn: '100% cotton • Relaxed sleeves, everyday wear',
    shapeType: 'raglan-tee',
    defaultColorHex: '#f4f5f7',
    zones: [...ALL_PRINT_ZONES],
  },
  {
    id: 'street-hoodie',
    enabled: true,
    nameVi: 'Hoodie Streetwear Pro',
    nameEn: 'Streetwear Hoodie Pro',
    fabricNoteVi: 'Nỉ dày 400gsm • Mũ gấp sau, dây rút & bo gấu',
    fabricNoteEn: 'Heavy 400gsm fleece • Draped hood & ribbed hem',
    shapeType: 'street-hoodie',
    defaultColorHex: '#f4f5f7',
    zones: [...ALL_PRINT_ZONES],
  },
  {
    id: 'heavy-hoodie',
    enabled: true,
    nameVi: 'Hoodie Nỉ Dày Form Rộng',
    nameEn: 'Heavyweight Oversize Hoodie',
    fabricNoteVi: 'Nỉ bông dày • Túi kangaroo, dáng rộng streetwear',
    fabricNoteEn: 'Heavy fleece • Kangaroo pocket, boxy streetwear',
    shapeType: 'heavy-hoodie',
    defaultColorHex: '#f4f5f7',
    zones: [...ALL_PRINT_ZONES],
  },
  {
    id: 'hood-up-hoodie',
    enabled: true,
    nameVi: 'Hoodie Trùm Đầu',
    nameEn: 'Hood-Up Hoodie',
    fabricNoteVi: 'Nỉ mềm • Mũ dựng sẵn, dễ in hình 2 bên mũ',
    fabricNoteEn: 'Soft fleece • Raised hood for side & back prints',
    shapeType: 'hood-up-hoodie',
    defaultColorHex: '#f4f5f7',
    zones: [...ALL_PRINT_ZONES],
  },
  {
    id: 'crewneck-relaxed',
    enabled: true,
    nameVi: 'Sweater Cổ tròn Rộng',
    nameEn: 'Relaxed Crewneck',
    fabricNoteVi: 'Nỉ cotton rũ • Tay suông dài, nếp vải tự nhiên',
    fabricNoteEn: 'Draped cotton fleece • Relaxed long sleeves',
    shapeType: 'crewneck-relaxed',
    defaultColorHex: '#f4f5f7',
    zones: [...ALL_PRINT_ZONES],
  },
  {
    id: 'woman-sweater',
    enabled: true,
    nameVi: 'Sweater Form Nữ',
    nameEn: "Women's Crewneck",
    fabricNoteVi: 'Nỉ mềm nhẹ • Dáng gọn tôn form',
    fabricNoteEn: 'Soft lightweight fleece • Tailored women fit',
    shapeType: 'woman-sweater',
    defaultColorHex: '#f4f5f7',
    zones: [...ALL_PRINT_ZONES],
  },
  {
    id: 'crop-top',
    enabled: true,
    nameVi: 'Áo Crop Top Tay dài',
    nameEn: 'Long-Sleeve Crop Top',
    fabricNoteVi: 'Nỉ cotton mềm • Dáng lửng cá tính, bo gấu',
    fabricNoteEn: 'Soft cotton fleece • Boxy cropped fit',
    shapeType: 'crop-top',
    defaultColorHex: '#f4f5f7',
    zones: [...ALL_PRINT_ZONES],
  },
  {
    id: 'half-zip',
    enabled: true,
    nameVi: 'Áo Nỉ Cổ Khóa Kéo',
    nameEn: 'Half-Zip Pullover',
    fabricNoteVi: 'Nỉ dày • Cổ đứng kéo khóa thể thao',
    fabricNoteEn: 'Heavy fleece • Stand collar with half zipper',
    shapeType: 'half-zip',
    defaultColorHex: '#f4f5f7',
    zones: [...ALL_PRINT_ZONES],
  },
  {
    id: 'mock-neck',
    enabled: true,
    nameVi: 'Áo Cổ Lọ Có Túi',
    nameEn: 'Mock-Neck Pullover',
    fabricNoteVi: 'Cotton dày • Cổ cao bo gân, túi bụng tiện lợi',
    fabricNoteEn: 'Thick cotton • Ribbed mock neck & front pocket',
    shapeType: 'mock-neck',
    defaultColorHex: '#f4f5f7',
    zones: [...ALL_PRINT_ZONES],
  },
  {
    id: 'varsity-jacket',
    enabled: true,
    nameVi: 'Áo Khoác Varsity',
    nameEn: 'Varsity Jacket',
    fabricNoteVi: 'Nỉ dạ dày • Cúc bấm, bo cổ & tay bóng chày',
    fabricNoteEn: 'Heavy wool-fleece • Snap buttons & baseball rib',
    shapeType: 'varsity-jacket',
    defaultColorHex: '#f4f5f7',
    zones: [...ALL_PRINT_ZONES],
  },
  {
    id: 'bomber-jacket',
    enabled: true,
    nameVi: 'Áo Khoác Bomber',
    nameEn: 'Zip Bomber Jacket',
    fabricNoteVi: 'Vải dày đứng form • Khóa kéo giữa & túi chéo',
    fabricNoteEn: 'Structured jacket • Full zip & side pockets',
    shapeType: 'bomber-jacket',
    defaultColorHex: '#f4f5f7',
    zones: [...ALL_PRINT_ZONES],
  },
  {
    id: 'denim-jacket',
    enabled: true,
    nameVi: 'Áo Khoác Denim',
    nameEn: 'Denim Trucker Jacket',
    fabricNoteVi: 'Vải denim đứng form • Cổ bẻ, cúc kim loại',
    fabricNoteEn: 'Structured denim • Folded collar & metal buttons',
    shapeType: 'denim-jacket',
    defaultColorHex: '#f4f5f7',
    zones: [...ALL_PRINT_ZONES],
  },
  {
    id: 'baseball-jersey',
    enabled: true,
    nameVi: 'Áo Bóng Chày',
    nameEn: 'Baseball Jersey',
    fabricNoteVi: 'Vải thể thao thoáng khí • Cúc trước, vạt bầu',
    fabricNoteEn: 'Breathable athletic knit • Button front, curved hem',
    shapeType: 'baseball-jersey',
    defaultColorHex: '#f4f5f7',
    zones: [...ALL_PRINT_ZONES],
  },
  {
    id: 'polo-pro',
    enabled: true,
    nameVi: 'Áo Polo Form Chuẩn',
    nameEn: 'Classic Fit Polo',
    fabricNoteVi: 'Cotton cá sấu • Cổ bẻ 3 cúc, vai đứng đẹp',
    fabricNoteEn: 'Cotton piqué • 3-button folded collar, crisp fit',
    shapeType: 'polo-pro',
    defaultColorHex: '#f4f5f7',
    zones: [...ALL_PRINT_ZONES],
  },
  {
    id: 'polo-long',
    enabled: true,
    nameVi: 'Áo Polo Tay dài',
    nameEn: 'Long-Sleeve Polo',
    fabricNoteVi: 'Cotton cá sấu • Cổ bẻ lịch sự, tay dài bo gọn',
    fabricNoteEn: 'Cotton piqué • Folded collar & long cuffed sleeves',
    shapeType: 'polo-long',
    defaultColorHex: '#f4f5f7',
    zones: [...ALL_PRINT_ZONES],
  },
  {
    id: 'shirt-short',
    enabled: true,
    nameVi: 'Áo Sơ mi Tay ngắn',
    nameEn: 'Short-Sleeve Button Shirt',
    fabricNoteVi: 'Cotton thoáng mát • Cổ bẻ, cúc trước & túi ngực',
    fabricNoteEn: 'Breathable cotton • Button placket & chest pocket',
    shapeType: 'shirt-short',
    defaultColorHex: '#f4f5f7',
    zones: [...ALL_PRINT_ZONES],
  },
  {
    id: 'shirt-long',
    enabled: true,
    nameVi: 'Áo Sơ mi Tay dài',
    nameEn: 'Long-Sleeve Button Shirt',
    fabricNoteVi: 'Cotton đứng form • Cổ sơ mi & măng sét tay',
    fabricNoteEn: 'Crisp cotton • Structured collar & cuffed sleeves',
    shapeType: 'shirt-long',
    defaultColorHex: '#f4f5f7',
    zones: [...ALL_PRINT_ZONES],
  },
  {
    id: 'tank-top',
    enabled: true,
    nameVi: 'Áo Ba lỗ Cotton',
    nameEn: 'Classic Tank Top',
    fabricNoteVi: 'Cotton mềm thoáng • Viền cổ & nách bo gọn',
    fabricNoteEn: 'Breathable cotton • Ribbed neck & armholes',
    shapeType: 'tank-top',
    defaultColorHex: '#f4f5f7',
    zones: [...BODY_ONLY_ZONES],
  },
  {
    id: 'pocket-tank',
    enabled: true,
    nameVi: 'Áo Ba lỗ Có túi',
    nameEn: 'Pocket Tank Top',
    fabricNoteVi: 'Cotton 100% • Có túi ngực tiện lợi, mát mẻ',
    fabricNoteEn: '100% cotton • Casual sleeveless with chest pocket',
    shapeType: 'pocket-tank',
    defaultColorHex: '#f4f5f7',
    zones: [...BODY_ONLY_ZONES],
  },
  {
    id: 'sweater-vest',
    enabled: true,
    nameVi: 'Áo G-lê Len',
    nameEn: 'Knit Sweater Vest',
    fabricNoteVi: 'Len dệt gân • Cổ V sát nách phong cách Hàn',
    fabricNoteEn: 'Ribbed knit • Sleeveless V-neck layer',
    shapeType: 'sweater-vest',
    defaultColorHex: '#f4f5f7',
    zones: [...BODY_ONLY_ZONES],
  },
  {
    id: 'midi-dress',
    enabled: true,
    nameVi: 'Váy Sát nách Midi',
    nameEn: 'Sleeveless Midi Dress',
    fabricNoteVi: 'Cotton rũ mềm • Dáng váy dài thanh lịch',
    fabricNoteEn: 'Soft draped cotton • Sleeveless midi silhouette',
    shapeType: 'midi-dress',
    defaultColorHex: '#f4f5f7',
    zones: [...BODY_ONLY_ZONES],
  },
  {
    id: 'jogger-pants',
    enabled: true,
    nameVi: 'Quần Jogger Nỉ Cotton',
    nameEn: 'Cotton Fleece Joggers',
    fabricNoteVi: 'Nỉ cotton dày • Cạp chun dây rút, bo gấu gọn gàng',
    fabricNoteEn: 'Heavy cotton fleece • Drawstring waist & ribbed cuffs',
    shapeType: 'jogger-pants',
    defaultColorHex: '#f4f5f7',
    zones: [...ALL_PRINT_ZONES],
  },
  {
    id: 'cotton-shorts',
    enabled: true,
    nameVi: 'Quần Short Nỉ / Cotton',
    nameEn: 'Cotton Sweat Shorts',
    fabricNoteVi: 'Cotton dày đứng form • Dáng rộng streetwear, dây rút',
    fabricNoteEn: 'Heavyweight cotton • Relaxed streetwear fit',
    shapeType: 'cotton-shorts',
    defaultColorHex: '#f4f5f7',
    zones: [...ALL_PRINT_ZONES],
  },
  {
    id: 'wide-pants',
    enabled: true,
    nameVi: 'Quần Suông Ống Rộng (Baggy)',
    nameEn: 'Baggy Wide-Leg Pants',
    fabricNoteVi: 'Cotton dày rũ đẹp • Xếp ly trước, dáng suông rộng',
    fabricNoteEn: 'Heavy draped cotton • Front pleats, relaxed wide leg',
    shapeType: 'wide-pants',
    defaultColorHex: '#f4f5f7',
    zones: [...ALL_PRINT_ZONES],
  },
  {
    id: 'cargo-pants',
    enabled: true,
    nameVi: 'Quần Cargo Túi Hộp',
    nameEn: 'Utility Cargo Pants',
    fabricNoteVi: 'Kaki cotton đứng form • Túi hộp 2 bên đùi, phong cách đường phố',
    fabricNoteEn: 'Structured cotton twill • 3D cargo pockets, streetwear',
    shapeType: 'cargo-pants',
    defaultColorHex: '#f4f5f7',
    zones: [...ALL_PRINT_ZONES],
  },
];

export const DEFAULT_CUSTOM_PRINT_STUDIO_CONFIG: CustomPrintStudioConfig = {
  galleryCardEnabled: false,
  studioPageEnabled: false,
  detailPrintSwapEnabled: false,
  showCardOnCategoryPages: false,
  showSizeGuide: false,
  showPriceEstimate: false,

  cardBadgeVi: '✨ Tự thiết kế 3D',
  cardBadgeEn: '✨ 3D Custom Studio',
  cardTitleVi: 'Tự chọn hình in ấn',
  cardTitleEn: 'Custom Print Studio',
  cardSubVi: 'Áo phôi cotton • Đổi màu • Thả hình in 3D',
  cardSubEn: 'Cotton blanks • Recolor • 3D print placement',
  cardPreviewImageUrl: '',

  pageTitleVi: 'Xưởng Tự Chọn Hình In & Áo Phôi Cotton 3D',
  pageTitleEn: '3D Cotton Blank & Custom Print Studio',
  pageSubtitleVi: 'Chọn áo phôi, đổi màu vải rồi đặt hình in lên bất kỳ đâu trên áo.',
  pageSubtitleEn: 'Pick a blank, change the fabric color, then place prints anywhere on the garment.',
  backBtnVi: 'Quay lại kho mẫu ITSME',
  backBtnEn: 'Back to ITSME Gallery',
  zaloOrderTemplateVi:
    'Chào ITSME! Mình muốn đặt in mẫu tự thiết kế:\n• Áo phôi: {blank}\n• Màu vải: {color}\n• Mặt trước: {front}\n• Lưng áo: {back}\n• Tay trái: {leftSleeve}\n• Tay phải: {rightSleeve}\nTư vấn giúp mình size áo & giá nhé!',

  detailBtnTitleVi: 'Đổi hình in / Áo phôi',
  detailBtnTitleEn: 'Swap Print / Blank Tee',
  detailBtnSubVi: 'Thử kho hình in thật • Chuyển xưởng 3D',
  detailBtnSubEn: 'Try print library • Open 3D studio',

  defaultBlankId: 'oversize-tee',
  realisticBlendStrength: 0.82,
  allowCustomerUploadPreview: true,
  allowCustomerTextPrint: false,
  aiPrintEnabled: false,
  aiPrintShopDailyLimit: 120,
  aiPrintVisitorDailyLimit: 3,
  bgRemoveCustomerMode: 'off',

  blanks: DEFAULT_BLANK_GARMENTS,
  blankOrder: [],
  pinnedBlanks: [],
  printOverrides: {},
  priceTable: [],
};
