/**
 * Pure email copy builder & field metadata (no DOM, zero imports — runnable directly in Node).
 * Keeps 1-for-1 character parity with Google-Apps-Script/29_email_copy.gs and renderEmailImagesHtml_ in 04_email_service.gs.
 */

export type EmailKind = 'surveyVi' | 'regVi' | 'regEn' | 'winVi' | 'birthdayVi' | 'orderDepositVi';

export type EmailFieldGroupColor =
  | 'amber'
  | 'emerald'
  | 'sky'
  | 'purple'
  | 'rose'
  | 'cyan'
  | 'indigo'
  | 'gold';

export interface EmailFieldDef {
  key: string;
  label: string;
  hint?: string;
  rows: number;
}

export interface EmailFieldGroup {
  title: string;
  color: EmailFieldGroupColor;
  fields: EmailFieldDef[];
}

export interface EmailTokenDef {
  token: string;
  label: string;
}

export interface ResolvedEmailCopy {
  values: Record<string, string>;
  edited: Record<string, boolean>;
}

export type EmailCopyInput =
  | { values: Record<string, string>; edited?: Record<string, boolean> }
  | Record<string, string>
  | null
  | undefined;

export interface EmailBuiltResult {
  subject: string;
  htmlBody: string;
  plainBody: string;
}

export interface SurveyEmailContext {
  name?: string;
  code?: string;
  phone?: string;
  phoneLast4?: string;
  campaignName?: string;
  replyMessage?: string;
  answerKind?: string;
  giftValidUntil?: string;
  voucherValidUntil?: string;
  giftDuration?: string;
  campaignStart?: string;
  giftValidityText?: string;
  voucherValidityText?: string;
  returningCustomer?: boolean;
  crossEnrolledLuckyDraw?: boolean;
  luckyValidUntil?: string;
  validUntil?: string;
  storeAddress?: string;
  zalo?: string;
  website?: string;
  companyEmail?: string;
  validYears?: number | string;
  claimMonths?: number | string;
}

export interface RegistrationEmailContext {
  name?: string;
  code?: string;
  validUntil?: string;
  validUntilStr?: string;
  validYears?: number | string;
  claimMonths?: number | string;
  prize1?: string;
  prize2?: string;
  prize3?: string;
  storeAddress?: string;
  zalo?: string;
  website?: string;
  companyEmail?: string;
}

export interface WinnerEmailContext {
  name?: string;
  code?: string;
  rank?: string;
  rankLabel?: string;
  prize?: string;
  prizeValue?: string;
  drawDate?: string;
  drawDateStr?: string;
  deadline?: string;
  deadlineStr?: string;
  claimMonths?: number | string;
  storeAddress?: string;
  zalo?: string;
  website?: string;
  companyEmail?: string;
}

const DEFAULT_COMPANY_EMAIL = 'itsmestyle102@gmail.com';
const DEFAULT_STORE_ADDRESS = 'Cửa hàng ITSME — 80 Bà Triệu, TP. Huế';
const DEFAULT_WEBSITE_URL = 'https://itsme.style';
const DEFAULT_STORE_ZALO = '0777 444 902';
const DEFAULT_SURVEY_CAMPAIGN_NAME = 'Chiến dịch Khai trương 230K';

export const EMAIL_COPY_BASE_KEYS = ['subject', 'intro', 'rulesOrGuide', 'footer', 'imageUrl'] as const;

export const EMAIL_BASE_DEFAULTS: Record<
  EmailKind,
  { subject: string; intro: string; rulesOrGuide: string; footer: string; imageUrl: string }
> = {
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

export const EMAIL_COPY_DEFAULTS: Record<EmailKind, Record<string, string>> = {
  surveyVi: {
    headerTitle: 'ITSME DTG Studio',
    headerSub: '{campaignName} • {storeAddress}',
    greeting: 'Chào **{name}**,',
    returningNote:
      '**Chào mừng khách hàng thân thiết quay trở lại:** Hệ thống nhận diện SĐT/Email của bạn và tự động duy trì nguyên Mã Khách Hàng cũ để chăm sóc lâu dài.',
    codeLabel: 'Mã khách hàng duy nhất (Quà tặng • Bốc thăm • Tích lũy nhiều năm)',
    counterNote: 'Khi ghé cửa hàng, bạn chỉ cần báo **Số điện thoại**, **Họ tên** hoặc **Mã KH {code}**.',
    validityLabel: 'Thời hạn sử dụng quà tặng:',
    validityText: '{giftDuration} kể từ ngày bắt đầu chiến dịch {campaignStart} (hạn sử dụng quà tặng: {giftValidUntil})',
    luckyNote:
      '**Quyền lợi Bốc Thăm May Mắn:** Mã **{code}** của bạn đồng thời đã được kích hoạt tham gia quay số Thứ 6 hàng tuần tại ITSME (hiệu lực chu kỳ năm nay đến {validUntil}).',
    replyYes: '',
    replyNo: '',
    buttonText: '',
    buttonUrl: '',
  },
  regVi: {
    headerTitle: 'ITSME DTG Studio',
    headerSub: 'Nuông chiều mọi cá tính • {storeAddress}',
    greeting: 'Chào **{name}**,',
    codeLabel: 'Mã khách hàng & dự thưởng của bạn',
    codeNote: 'Hiệu lực quay số năm nay đến hết ngày **{validUntil}**',
    prizesTitle: 'Cơ cấu giải thưởng hàng tuần:',
    prizesList: '**Giải Nhất:** {prize1}\n**Giải Nhì:** {prize2}\n**Giải Ba:** {prize3}',
    buttonText: '',
    buttonUrl: '',
  },
  regEn: {
    headerTitle: 'ITSME DTG Studio',
    headerSub: 'Pampering every personality • {storeAddress}',
    greeting: 'Hello **{name}**,',
    codeLabel: 'Customer & Lucky Draw Code',
    codeNote: 'Valid for weekly Friday draws until **{validUntil}**',
    prizesTitle: 'Weekly Prizes:',
    prizesList: '**1st Prize:** {prize1}\n**2nd Prize:** {prize2}\n**3rd Prize:** {prize3}',
    buttonText: '',
    buttonUrl: '',
  },
  winVi: {
    headerTitle: 'Thông báo trúng thưởng — ITSME DTG Studio',
    headerSub: 'ITSME — Nuông chiều mọi cá tính • Kỳ quay {drawDate}',
    rankLine: '{rank}',
    prizeLine: '{prize}',
    guideTitle: 'Hướng dẫn nhận giải:',
    buttonText: '',
    buttonUrl: '',
  },
  birthdayVi: {
    headerTitle: 'Chúc mừng sinh nhật từ ITSME DTG Studio',
    headerSub: 'Quà tặng đặc quyền {birthMonth} • {storeAddress}',
    codeLabel: 'Mã khách hàng nhận quà tháng sinh nhật',
    counterNote: 'Khi ghé cửa hàng, bạn chỉ cần báo **Số điện thoại**, **Họ tên** hoặc **Mã KH {code}**.',
    buttonText: '',
    buttonUrl: '',
  },
  orderDepositVi: {
    headerTitle: 'ITSME DTG Studio — Xác nhận đặt cọc đơn hàng',
    headerSub: 'Mã đơn: **{orderId}** • Mã KH: **{code}** • {storeAddress}',
    orderInfo:
      '**Mã đơn hàng:** {orderId} \u00a0|\u00a0 **Mã KH:** {code}\n**Khách hàng:** {name} • SĐT: {phone}\n**Trạng thái:** {status} • **Ngày tạo:** {orderDate}',
    colProduct: 'Sản phẩm / Mã SP',
    colAttr: 'Màu & Size',
    colQty: 'SL',
    colPrice: 'Đơn giá',
    colTotal: 'Thành tiền',
    colorLabel: 'Màu:',
    sizeLabel: 'Size:',
    noteLabel: 'Ghi chú:',
    itemFallback: 'Sản phẩm đặt in',
    itemsLabel: 'Sản phẩm đặt:',
    totalLabel: 'Tổng giá trị đơn hàng:',
    depositLabel: 'Số tiền đã đặt cọc:',
    paidLabel: 'Số tiền đã thanh toán:',
    remainLabel: 'Số tiền còn lại thanh toán khi nhận hàng:',
    remainPaidLabel: 'Số tiền còn lại (Đã thanh toán đủ):',
    payNote:
      '**Hình thức thanh toán:** {depositMethod}\n**Ghi chú đơn / cọc:** {depositNote}\n**Ngày hẹn lấy / giao dự kiến:** {dueDate}\n**Địa chỉ nhận hàng:** {address}',
    buttonText: '',
    buttonUrl: '',
  },
};

export const EMAIL_COPY_VALID_KEYS: Record<EmailKind, readonly string[]> = {
  surveyVi: [
    ...EMAIL_COPY_BASE_KEYS,
    'headerTitle',
    'headerSub',
    'greeting',
    'returningNote',
    'codeLabel',
    'counterNote',
    'validityLabel',
    'validityText',
    'luckyNote',
    'replyYes',
    'replyNo',
    'buttonText',
    'buttonUrl',
  ],
  regVi: [
    ...EMAIL_COPY_BASE_KEYS,
    'headerTitle',
    'headerSub',
    'greeting',
    'codeLabel',
    'codeNote',
    'prizesTitle',
    'prizesList',
    'buttonText',
    'buttonUrl',
  ],
  regEn: [
    ...EMAIL_COPY_BASE_KEYS,
    'headerTitle',
    'headerSub',
    'greeting',
    'codeLabel',
    'codeNote',
    'prizesTitle',
    'prizesList',
    'buttonText',
    'buttonUrl',
  ],
  winVi: [
    ...EMAIL_COPY_BASE_KEYS,
    'headerTitle',
    'headerSub',
    'rankLine',
    'prizeLine',
    'guideTitle',
    'buttonText',
    'buttonUrl',
  ],
  birthdayVi: [...EMAIL_COPY_BASE_KEYS, ...Object.keys(EMAIL_COPY_DEFAULTS.birthdayVi)],
  orderDepositVi: [...EMAIL_COPY_BASE_KEYS, ...Object.keys(EMAIL_COPY_DEFAULTS.orderDepositVi)],
};

export const EMAIL_FIELDS: Record<EmailKind, EmailFieldGroup[]> = {
  surveyVi: [
    {
      title: '🎁 Câu quà',
      color: 'emerald',
      fields: [
        {
          key: 'replyYes',
          label: 'Câu gửi khách chọn CÓ',
          hint: 'Chỉ đổi trong Email. Màn hình cảm ơn trên web sửa ở phần Form khảo sát',
          rows: 3,
        },
        {
          key: 'replyNo',
          label: 'Câu gửi khách chọn KHÔNG',
          hint: 'Chỉ đổi trong Email. Màn hình cảm ơn trên web sửa ở phần Form khảo sát',
          rows: 3,
        },
      ],
    },
    {
      title: '✉️ Tiêu đề và đầu thư',
      color: 'sky',
      fields: [
        { key: 'subject', label: 'Tiêu đề thư', rows: 1 },
        { key: 'headerTitle', label: 'Tên cửa hàng ở đầu thư', rows: 1 },
        { key: 'headerSub', label: 'Dòng nhỏ dưới tên cửa hàng', rows: 1 },
        { key: 'greeting', label: 'Lời chào khách', rows: 1 },
        {
          key: 'returningNote',
          label: 'Lời chào khi khách cũ quay lại',
          hint: 'Chỉ hiện khi khách đã từng có mã trước đó',
          rows: 2,
        },
        {
          key: 'intro',
          label: 'Lời mở đầu',
          hint: 'Mỗi lần bấm Enter xuống dòng sẽ thành một đoạn riêng',
          rows: 3,
        },
      ],
    },
    {
      title: '🔖 Khung mã khách và hạn quà',
      color: 'amber',
      fields: [
        { key: 'codeLabel', label: 'Nhãn phía trên mã khách hàng', rows: 1 },
        { key: 'counterNote', label: 'Dòng nhắc cách đọc mã tại quầy', rows: 2 },
        { key: 'validityLabel', label: 'Nhãn hạn dùng quà', rows: 1 },
        { key: 'validityText', label: 'Nội dung hạn dùng quà', rows: 2 },
        {
          key: 'luckyNote',
          label: 'Dòng báo tham gia bốc thăm',
          hint: 'Chỉ hiện khi bật liên kết Khảo sát và Bốc thăm',
          rows: 2,
        },
      ],
    },
    {
      title: '📋 Hướng dẫn và chân thư',
      color: 'purple',
      fields: [
        {
          key: 'rulesOrGuide',
          label: 'Hướng dẫn nhận quà và lưu ý',
          hint: 'Mỗi dòng tự thành một gạch đầu dòng rõ ràng',
          rows: 4,
        },
        { key: 'footer', label: 'Chữ ký cuối thư', rows: 2 },
      ],
    },
    {
      title: '🔘 Nút bấm (không bắt buộc)',
      color: 'rose',
      fields: [
        {
          key: 'buttonText',
          label: 'Chữ hiện trên nút bấm',
          hint: 'Để trống nếu không muốn hiện nút bấm trong thư',
          rows: 1,
        },
        {
          key: 'buttonUrl',
          label: 'Đường dẫn khi khách bấm nút',
          hint: 'Dán đường link bắt đầu bằng https:// hoặc tel: hoặc mailto:',
          rows: 1,
        },
      ],
    },
  ],
  regVi: [
    {
      title: '✉️ Tiêu đề và đầu thư',
      color: 'sky',
      fields: [
        { key: 'subject', label: 'Tiêu đề thư', rows: 1 },
        { key: 'headerTitle', label: 'Tên cửa hàng ở đầu thư', rows: 1 },
        { key: 'headerSub', label: 'Dòng nhỏ dưới tên cửa hàng', rows: 1 },
        { key: 'greeting', label: 'Lời chào khách', rows: 1 },
        {
          key: 'intro',
          label: 'Lời mở đầu',
          hint: 'Mỗi lần bấm Enter xuống dòng sẽ thành một đoạn riêng',
          rows: 3,
        },
      ],
    },
    {
      title: '🔖 Khung mã dự thưởng',
      color: 'amber',
      fields: [
        { key: 'codeLabel', label: 'Nhãn phía trên mã dự thưởng', rows: 1 },
        { key: 'codeNote', label: 'Dòng hạn quay số dưới mã', rows: 1 },
      ],
    },
    {
      title: '🏆 Khung giải thưởng hàng tuần',
      color: 'emerald',
      fields: [
        { key: 'prizesTitle', label: 'Tiêu đề khung giải thưởng', rows: 1 },
        {
          key: 'prizesList',
          label: 'Danh sách giải thưởng',
          hint: 'Mỗi dòng là một giải thưởng',
          rows: 3,
        },
      ],
    },
    {
      title: '📋 Thể lệ và chân thư',
      color: 'purple',
      fields: [
        {
          key: 'rulesOrGuide',
          label: 'Nội dung thể lệ và lưu ý',
          hint: 'Mỗi dòng tự thành một gạch đầu dòng rõ ràng',
          rows: 4,
        },
        { key: 'footer', label: 'Chữ ký cuối thư', rows: 2 },
      ],
    },
    {
      title: '🔘 Nút bấm (không bắt buộc)',
      color: 'rose',
      fields: [
        {
          key: 'buttonText',
          label: 'Chữ hiện trên nút bấm',
          hint: 'Để trống nếu không muốn hiện nút bấm trong thư',
          rows: 1,
        },
        {
          key: 'buttonUrl',
          label: 'Đường dẫn khi khách bấm nút',
          hint: 'Dán đường link bắt đầu bằng https:// hoặc tel: hoặc mailto:',
          rows: 1,
        },
      ],
    },
  ],
  regEn: [
    {
      title: '✉️ Tiêu đề và đầu thư (Tiếng Anh)',
      color: 'sky',
      fields: [
        { key: 'subject', label: 'Tiêu đề thư', rows: 1 },
        { key: 'headerTitle', label: 'Tên cửa hàng ở đầu thư', rows: 1 },
        { key: 'headerSub', label: 'Dòng nhỏ dưới tên cửa hàng', rows: 1 },
        { key: 'greeting', label: 'Lời chào khách', rows: 1 },
        {
          key: 'intro',
          label: 'Lời mở đầu',
          hint: 'Mỗi lần bấm Enter xuống dòng sẽ thành một đoạn riêng',
          rows: 3,
        },
      ],
    },
    {
      title: '🔖 Khung mã dự thưởng',
      color: 'amber',
      fields: [
        { key: 'codeLabel', label: 'Nhãn phía trên mã dự thưởng', rows: 1 },
        { key: 'codeNote', label: 'Dòng hạn quay số dưới mã', rows: 1 },
      ],
    },
    {
      title: '🏆 Khung giải thưởng hàng tuần',
      color: 'emerald',
      fields: [
        { key: 'prizesTitle', label: 'Tiêu đề khung giải thưởng', rows: 1 },
        {
          key: 'prizesList',
          label: 'Danh sách giải thưởng',
          hint: 'Mỗi dòng là một giải thưởng',
          rows: 3,
        },
      ],
    },
    {
      title: '📋 Thể lệ và chân thư',
      color: 'purple',
      fields: [
        {
          key: 'rulesOrGuide',
          label: 'Nội dung thể lệ và lưu ý',
          hint: 'Mỗi dòng tự thành một gạch đầu dòng rõ ràng',
          rows: 4,
        },
        { key: 'footer', label: 'Chữ ký cuối thư', rows: 2 },
      ],
    },
    {
      title: '🔘 Nút bấm (không bắt buộc)',
      color: 'rose',
      fields: [
        {
          key: 'buttonText',
          label: 'Chữ hiện trên nút bấm',
          hint: 'Để trống nếu không muốn hiện nút bấm trong thư',
          rows: 1,
        },
        {
          key: 'buttonUrl',
          label: 'Đường dẫn khi khách bấm nút',
          hint: 'Dán đường link bắt đầu bằng https:// hoặc tel: hoặc mailto:',
          rows: 1,
        },
      ],
    },
  ],
  winVi: [
    {
      title: '✉️ Tiêu đề và đầu thư',
      color: 'sky',
      fields: [
        { key: 'subject', label: 'Tiêu đề thư', rows: 1 },
        { key: 'headerTitle', label: 'Dòng chính ở đầu thư', rows: 1 },
        { key: 'headerSub', label: 'Dòng nhỏ dưới đầu thư', rows: 1 },
        {
          key: 'intro',
          label: 'Lời chúc mừng mở đầu',
          hint: 'Mỗi lần bấm Enter xuống dòng sẽ thành một đoạn riêng',
          rows: 3,
        },
      ],
    },
    {
      title: '🏆 Khung giải thưởng và mã trúng',
      color: 'amber',
      fields: [
        { key: 'rankLine', label: 'Dòng hạng giải', rows: 1 },
        { key: 'prizeLine', label: 'Dòng tên giải thưởng', rows: 1 },
      ],
    },
    {
      title: '📋 Hướng dẫn nhận giải và chân thư',
      color: 'purple',
      fields: [
        { key: 'guideTitle', label: 'Tiêu đề khung hướng dẫn', rows: 1 },
        {
          key: 'rulesOrGuide',
          label: 'Các bước nhận giải',
          hint: 'Mỗi dòng tự thành một gạch đầu dòng rõ ràng',
          rows: 4,
        },
        { key: 'footer', label: 'Chữ ký cuối thư', rows: 2 },
      ],
    },
    {
      title: '🔘 Nút bấm (không bắt buộc)',
      color: 'rose',
      fields: [
        {
          key: 'buttonText',
          label: 'Chữ hiện trên nút bấm',
          hint: 'Để trống nếu không muốn hiện nút bấm trong thư',
          rows: 1,
        },
        {
          key: 'buttonUrl',
          label: 'Đường dẫn khi khách bấm nút',
          hint: 'Dán đường link bắt đầu bằng https:// hoặc tel: hoặc mailto:',
          rows: 1,
        },
      ],
    },
  ],
  birthdayVi: [
    {
      title: '✉️ Tiêu đề và lời chúc mở đầu',
      color: 'sky',
      fields: [
        { key: 'subject', label: 'Tiêu đề thư', rows: 1 },
        { key: 'headerTitle', label: 'Dòng chính ở đầu thư', rows: 1 },
        { key: 'headerSub', label: 'Dòng nhỏ dưới đầu thư', rows: 1 },
        { key: 'intro', label: 'Lời chúc mừng sinh nhật', hint: 'Mỗi lần bấm Enter xuống dòng sẽ thành một đoạn riêng', rows: 3 },
      ],
    },
    {
      title: '🔖 Khung mã khách',
      color: 'amber',
      fields: [
        { key: 'codeLabel', label: 'Nhãn phía trên mã khách hàng', rows: 1 },
        { key: 'counterNote', label: 'Dòng nhắc cách đọc mã tại quầy', rows: 2 },
      ],
    },
    {
      title: '📋 Quà tháng sinh nhật và chân thư',
      color: 'purple',
      fields: [
        { key: 'rulesOrGuide', label: 'Quà tặng và cách nhận tại cửa hàng', hint: 'Mỗi dòng tự thành một gạch đầu dòng rõ ràng', rows: 4 },
        { key: 'footer', label: 'Chữ ký cuối thư', rows: 2 },
      ],
    },
    {
      title: '🔘 Nút bấm (không bắt buộc)',
      color: 'rose',
      fields: [
        {
          key: 'buttonText',
          label: 'Chữ hiện trên nút bấm',
          hint: 'Để trống nếu không muốn hiện nút bấm trong thư',
          rows: 1,
        },
        {
          key: 'buttonUrl',
          label: 'Đường dẫn khi khách bấm nút',
          hint: 'Dán đường link bắt đầu bằng https:// hoặc tel: hoặc mailto:',
          rows: 1,
        },
      ],
    },
  ],
  orderDepositVi: [
    {
      title: '✉️ Tiêu đề và lời mở đầu',
      color: 'sky',
      fields: [
        { key: 'subject', label: 'Tiêu đề thư', hint: 'Khách đã trả đủ hoặc chưa trả tiền: chữ "đặt cọc" tự đổi cho đúng. Bấm các nút ở phần xem trước để xem', rows: 1 },
        { key: 'headerTitle', label: 'Dòng chính ở đầu thư', rows: 1 },
        { key: 'headerSub', label: 'Dòng nhỏ dưới đầu thư', rows: 1 },
        { key: 'intro', label: 'Lời mở đầu xác nhận đặt cọc', hint: 'Mỗi lần bấm Enter xuống dòng sẽ thành một đoạn riêng', rows: 3 },
      ],
    },
    {
      title: '🔖 Khung mã đơn và khách',
      color: 'amber',
      fields: [
        { key: 'orderInfo', label: 'Các dòng thông tin đơn', hint: 'Phần nào không có dữ liệu (ví dụ khách không cho số điện thoại) thì thư tự bỏ', rows: 3 },
      ],
    },
    {
      title: '🧾 Bảng sản phẩm',
      color: 'emerald',
      fields: [
        { key: 'colProduct', label: 'Cột 1: sản phẩm', rows: 1 },
        { key: 'colAttr', label: 'Cột 2: màu và size', rows: 1 },
        { key: 'colQty', label: 'Cột 3: số lượng', rows: 1 },
        { key: 'colPrice', label: 'Cột 4: đơn giá', rows: 1 },
        { key: 'colTotal', label: 'Cột 5: thành tiền', rows: 1 },
        { key: 'colorLabel', label: 'Chữ trước tên màu', rows: 1 },
        { key: 'sizeLabel', label: 'Chữ trước size', rows: 1 },
        { key: 'noteLabel', label: 'Chữ trước ghi chú của sản phẩm', rows: 1 },
        { key: 'itemFallback', label: 'Tên hiện khi sản phẩm chưa có mã và tên', rows: 1 },
        { key: 'itemsLabel', label: 'Chữ hiện khi đơn không có bảng sản phẩm', rows: 1 },
      ],
    },
    {
      title: '💰 Phần tiền và ghi chú đơn',
      color: 'indigo',
      fields: [
        { key: 'totalLabel', label: 'Dòng tổng tiền', rows: 1 },
        { key: 'depositLabel', label: 'Dòng tiền đã cọc', rows: 1 },
        { key: 'paidLabel', label: 'Dòng tiền đã trả (khách trả đủ hoặc chưa trả)', rows: 1 },
        { key: 'remainLabel', label: 'Dòng tiền còn lại', rows: 1 },
        { key: 'remainPaidLabel', label: 'Dòng tiền còn lại khi khách đã trả đủ', rows: 1 },
        { key: 'payNote', label: 'Khung cách trả tiền, ghi chú, ngày hẹn, địa chỉ', hint: 'Dòng nào không có dữ liệu thì thư tự bỏ', rows: 4 },
      ],
    },
    {
      title: '📋 Lưu ý thanh toán và chân thư',
      color: 'purple',
      fields: [
        { key: 'rulesOrGuide', label: 'Lưu ý phần tiền còn lại và nhận hàng', hint: 'Mỗi dòng tự thành một gạch đầu dòng rõ ràng', rows: 4 },
        { key: 'footer', label: 'Chữ ký cuối thư', rows: 2 },
      ],
    },
    {
      title: '🔘 Nút bấm (không bắt buộc)',
      color: 'rose',
      fields: [
        {
          key: 'buttonText',
          label: 'Chữ hiện trên nút bấm',
          hint: 'Để trống nếu không muốn hiện nút bấm trong thư',
          rows: 1,
        },
        {
          key: 'buttonUrl',
          label: 'Đường dẫn khi khách bấm nút',
          hint: 'Dán đường link bắt đầu bằng https:// hoặc tel: hoặc mailto:',
          rows: 1,
        },
      ],
    },
  ],
};

export const EMAIL_TOKENS: Record<EmailKind, EmailTokenDef[]> = {
  surveyVi: [
    { token: '{name}', label: 'Tên khách' },
    { token: '{code}', label: 'Mã khách' },
    { token: '{campaignName}', label: 'Tên chiến dịch' },
    { token: '{replyMessage}', label: 'Câu quà' },
    { token: '{giftValidityText}', label: 'Hạn dùng quà' },
    { token: '{giftValidUntil}', label: 'Ngày hết hạn quà' },
    { token: '{giftDuration}', label: 'Thời lượng quà' },
    { token: '{campaignStart}', label: 'Ngày bắt đầu chiến dịch' },
    { token: '{validUntil}', label: 'Hạn quay số năm nay' },
    { token: '{claimMonths}', label: 'Số tháng nhận giải' },
    { token: '{storeAddress}', label: 'Địa chỉ shop' },
    { token: '{zalo}', label: 'Số Zalo' },
    { token: '{website}', label: 'Trang web' },
    { token: '{companyEmail}', label: 'Email shop' },
  ],
  regVi: [
    { token: '{name}', label: 'Tên khách' },
    { token: '{code}', label: 'Mã khách' },
    { token: '{validUntil}', label: 'Ngày hết hạn quay số' },
    { token: '{validYears}', label: 'Số năm hiệu lực' },
    { token: '{claimMonths}', label: 'Số tháng nhận giải' },
    { token: '{prize1}', label: 'Giải Nhất' },
    { token: '{prize2}', label: 'Giải Nhì' },
    { token: '{prize3}', label: 'Giải Ba' },
    { token: '{storeAddress}', label: 'Địa chỉ shop' },
    { token: '{zalo}', label: 'Số Zalo' },
    { token: '{website}', label: 'Trang web' },
    { token: '{companyEmail}', label: 'Email shop' },
  ],
  regEn: [
    { token: '{name}', label: 'Tên khách' },
    { token: '{code}', label: 'Mã khách' },
    { token: '{validUntil}', label: 'Ngày hết hạn quay số' },
    { token: '{validYears}', label: 'Số năm hiệu lực' },
    { token: '{claimMonths}', label: 'Số tháng nhận giải' },
    { token: '{prize1}', label: 'Giải Nhất' },
    { token: '{prize2}', label: 'Giải Nhì' },
    { token: '{prize3}', label: 'Giải Ba' },
    { token: '{storeAddress}', label: 'Địa chỉ shop' },
    { token: '{zalo}', label: 'Số Zalo' },
    { token: '{website}', label: 'Trang web' },
    { token: '{companyEmail}', label: 'Email shop' },
  ],
  winVi: [
    { token: '{name}', label: 'Tên khách' },
    { token: '{code}', label: 'Mã khách' },
    { token: '{rank}', label: 'Hạng giải' },
    { token: '{prize}', label: 'Tên giải thưởng' },
    { token: '{drawDate}', label: 'Ngày quay số' },
    { token: '{deadline}', label: 'Hạn chót nhận giải' },
    { token: '{claimMonths}', label: 'Số tháng nhận giải' },
    { token: '{storeAddress}', label: 'Địa chỉ shop' },
    { token: '{zalo}', label: 'Số Zalo' },
    { token: '{website}', label: 'Trang web' },
    { token: '{companyEmail}', label: 'Email shop' },
  ],
  birthdayVi: [
    { token: '{name}', label: 'Tên khách' },
    { token: '{code}', label: 'Mã khách' },
    { token: '{dob}', label: 'Ngày sinh' },
    { token: '{birthMonth}', label: 'Tháng sinh nhật' },
    { token: '{storeAddress}', label: 'Địa chỉ shop' },
    { token: '{zalo}', label: 'Số Zalo' },
    { token: '{website}', label: 'Trang web' },
    { token: '{companyEmail}', label: 'Email shop' },
  ],
  orderDepositVi: [
    { token: '{name}', label: 'Tên khách' },
    { token: '{code}', label: 'Mã khách' },
    { token: '{orderId}', label: 'Mã đơn hàng' },
    { token: '{totalAmount}', label: 'Tổng tiền đơn' },
    { token: '{depositAmount}', label: 'Tiền đã cọc' },
    { token: '{remainingAmount}', label: 'Tiền còn lại' },
    { token: '{dueDate}', label: 'Ngày hẹn nhận hàng' },
    { token: '{orderDate}', label: 'Ngày tạo đơn' },
    { token: '{status}', label: 'Trạng thái đơn' },
    { token: '{phone}', label: 'SĐT khách' },
    { token: '{depositMethod}', label: 'Cách trả tiền' },
    { token: '{depositNote}', label: 'Ghi chú đơn' },
    { token: '{address}', label: 'Địa chỉ nhận hàng' },
    { token: '{storeAddress}', label: 'Địa chỉ shop' },
    { token: '{zalo}', label: 'Số Zalo' },
    { token: '{website}', label: 'Trang web' },
    { token: '{companyEmail}', label: 'Email shop' },
  ],
};

function escapeHtml(str: unknown): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function normalizeEmailImageUrl(rawUrl: unknown): string {
  const s = String(rawUrl || '').trim();
  if (!s || !/^https?:\/\//i.test(s)) return '';
  const m1 = s.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]{10,})/i);
  if (m1) return 'https://lh3.googleusercontent.com/d/' + m1[1] + '=w1200';
  const m2 = s.match(/drive\.google\.com\/(?:open|uc|thumbnail)\?[^#]*\bid=([a-zA-Z0-9_-]{10,})/i);
  if (m2) return 'https://lh3.googleusercontent.com/d/' + m2[1] + '=w1200';
  const m3 = s.match(/lh3\.googleusercontent\.com\/d\/([a-zA-Z0-9_-]{10,})/i);
  if (m3) return 'https://lh3.googleusercontent.com/d/' + m3[1] + '=w1200';
  return s;
}

export function renderEmailImagesHtml(rawMultiUrls: unknown, websiteUrl?: unknown): string {
  const lines = String(rawMultiUrls || '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => normalizeEmailImageUrl(l))
    .filter((u) => Boolean(u));
  if (!lines.length) return '';
  const seen: Record<string, boolean> = {};
  const unique: string[] = [];
  for (let i = 0; i < lines.length && unique.length < 6; i++) {
    if (!seen[lines[i]]) {
      seen[lines[i]] = true;
      unique.push(lines[i]);
    }
  }
  const siteHref = escapeHtml(String(websiteUrl || DEFAULT_WEBSITE_URL));
  return unique
    .map(
      (imgUrl, idx) =>
        '<div style="margin:14px 0;text-align:center;">' +
        '<a href="' +
        siteHref +
        '" target="_blank" rel="noopener noreferrer" style="display:inline-block;text-decoration:none;max-width:100%;">' +
        '<img src="' +
        escapeHtml(imgUrl) +
        '" alt="ITSME Studio #' +
        (idx + 1) +
        '" style="width:100%;max-width:540px;height:auto;display:block;margin:0 auto;border-radius:12px;border:1px solid #e2e8f0;" />' +
        '</a></div>',
    )
    .join('');
}

export function isEmailCopyBaseKey(key: string): boolean {
  return (EMAIL_COPY_BASE_KEYS as readonly string[]).indexOf(key) !== -1;
}

export function getEmailCopyCodeDefault(kind: EmailKind, key: string): string {
  if (isEmailCopyBaseKey(key)) {
    const baseDef = EMAIL_BASE_DEFAULTS[kind] as Record<string, string> | undefined;
    const val = baseDef ? baseDef[key] : undefined;
    return String(val !== undefined && val !== null ? val : '');
  }
  const extraDef = (EMAIL_COPY_DEFAULTS as Record<string, Record<string, string>>)[kind] || {};
  const val = extraDef[key];
  return String(val !== undefined && val !== null ? val : '');
}

function hasOwnStr(obj: unknown, key: string): obj is Record<string, string> {
  return Boolean(
    obj &&
      typeof obj === 'object' &&
      !Array.isArray(obj) &&
      Object.prototype.hasOwnProperty.call(obj, key) &&
      typeof (obj as Record<string, unknown>)[key] === 'string',
  );
}

export function resolveEmailCopy(
  kind: EmailKind,
  settings?: { emailCopy?: Record<string, any>; emailTemplates?: Record<string, any> } | null,
  campaignCopy?: Record<string, string> | null,
  onlyCopy?: Record<string, string> | null,
): ResolvedEmailCopy {
  const validKeys = EMAIL_COPY_VALID_KEYS[kind] || EMAIL_COPY_BASE_KEYS;
  const values: Record<string, string> = {};
  const edited: Record<string, boolean> = {};

  if (onlyCopy && typeof onlyCopy === 'object' && !Array.isArray(onlyCopy)) {
    for (let o = 0; o < validKeys.length; o++) {
      const okKey = validKeys[o];
      if (hasOwnStr(onlyCopy, okKey)) {
        values[okKey] = onlyCopy[okKey];
        edited[okKey] = true;
      } else {
        values[okKey] = getEmailCopyCodeDefault(kind, okKey);
        edited[okKey] = false;
      }
    }
    return { values, edited };
  }

  const campObj = campaignCopy && typeof campaignCopy === 'object' && !Array.isArray(campaignCopy) ? campaignCopy : null;
  const globalCopy =
    settings && settings.emailCopy && settings.emailCopy[kind] && typeof settings.emailCopy[kind] === 'object'
      ? settings.emailCopy[kind]
      : null;
  const globalTpl =
    settings &&
    settings.emailTemplates &&
    settings.emailTemplates[kind] &&
    typeof settings.emailTemplates[kind] === 'object'
      ? settings.emailTemplates[kind]
      : null;

  for (let i = 0; i < validKeys.length; i++) {
    const key = validKeys[i];
    if (hasOwnStr(campObj, key)) {
      values[key] = campObj[key];
      edited[key] = true;
      continue;
    }
    if (isEmailCopyBaseKey(key)) {
      if (hasOwnStr(globalTpl, key)) {
        values[key] = globalTpl[key];
        edited[key] = hasOwnStr(globalCopy, key);
      } else if (hasOwnStr(globalCopy, key)) {
        values[key] = globalCopy[key];
        edited[key] = true;
      } else {
        values[key] = getEmailCopyCodeDefault(kind, key);
        edited[key] = false;
      }
    } else {
      if (hasOwnStr(globalCopy, key)) {
        values[key] = globalCopy[key];
        edited[key] = true;
      } else {
        values[key] = getEmailCopyCodeDefault(kind, key);
        edited[key] = false;
      }
    }
  }
  return { values, edited };
}

function unpackEmailCopyInput(kind: EmailKind, copy: EmailCopyInput): ResolvedEmailCopy {
  if (
    copy &&
    typeof copy === 'object' &&
    'values' in copy &&
    copy.values &&
    typeof copy.values === 'object' &&
    !Array.isArray(copy.values)
  ) {
    return {
      values: copy.values as Record<string, string>,
      edited:
        'edited' in copy && copy.edited && typeof copy.edited === 'object'
          ? (copy.edited as Record<string, boolean>)
          : {},
    };
  }
  return resolveEmailCopy(
    kind,
    null,
    null,
    copy && typeof copy === 'object' && !Array.isArray(copy) ? (copy as Record<string, string>) : null,
  );
}

function cleanEmailVarVal(val: unknown): string {
  if (val === undefined || val === null) return '';
  return String(val).replace(/[\x00-\x1F\x7F]+/g, ' ');
}

function buildEmailVarsMap(vars: Record<string, unknown>): Record<string, string> {
  const map: Record<string, string> = {};
  for (const key in vars) {
    if (Object.prototype.hasOwnProperty.call(vars, key)) {
      map[String(key).toLowerCase()] = cleanEmailVarVal(vars[key]);
    }
  }
  return map;
}

function cloneEmailVarsWith(
  baseMap: Record<string, string>,
  overrides: Record<string, unknown>,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k in baseMap) {
    if (Object.prototype.hasOwnProperty.call(baseMap, k)) out[k] = baseMap[k];
  }
  for (const k in overrides) {
    if (Object.prototype.hasOwnProperty.call(overrides, k)) {
      out[String(k).toLowerCase()] = cleanEmailVarVal(overrides[k]);
    }
  }
  return out;
}

interface EmptyDrops {
  replyMessage?: boolean;
  giftValidityText?: boolean;
}

function shouldDropEmailLine(rawLine: string, emptyDrops: EmptyDrops | null): boolean {
  if (!emptyDrops) return false;
  if (emptyDrops.replyMessage && /\{replyMessage\}/i.test(rawLine)) return true;
  if (emptyDrops.giftValidityText && /\{(?:giftValidityText|voucherValidityText)\}/i.test(rawLine)) return true;
  return false;
}

function renderEmailLineHtml(
  rawLine: string,
  lowerVars: Record<string, string> | null,
  richHtmlVars: Record<string, string> | null,
): string {
  const escaped = escapeHtml(rawLine);
  const withBold = escaped.replace(/\*\*([^\n]+?)\*\*/g, (_, inner) => '<strong>' + inner + '</strong>');
  return withBold.replace(/\{([a-z0-9_]+)\}/gi, (match, keyName) => {
    const lk = String(keyName || '').toLowerCase();
    if (richHtmlVars && Object.prototype.hasOwnProperty.call(richHtmlVars, lk)) {
      return richHtmlVars[lk];
    }
    if (lowerVars && Object.prototype.hasOwnProperty.call(lowerVars, lk)) {
      return escapeHtml(lowerVars[lk]);
    }
    return match;
  });
}

function renderEmailLinePlain(
  rawLine: string,
  lowerVars: Record<string, string> | null,
  richPlainVars: Record<string, string> | null,
): string {
  const noBold = String(rawLine || '').replace(/\*\*([^\n]+?)\*\*/g, (_, inner) => inner);
  return noBold.replace(/\{([a-z0-9_]+)\}/gi, (match, keyName) => {
    const lk = String(keyName || '').toLowerCase();
    if (richPlainVars && Object.prototype.hasOwnProperty.call(richPlainVars, lk)) {
      return richPlainVars[lk];
    }
    if (lowerVars && Object.prototype.hasOwnProperty.call(lowerVars, lk)) {
      return lowerVars[lk];
    }
    return match;
  });
}

function splitEmailRawLines(rawText: unknown, emptyDrops: EmptyDrops | null): string[] {
  const lines = String(rawText || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n');
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed) continue;
    if (shouldDropEmailLine(trimmed, emptyDrops)) continue;
    out.push(trimmed);
  }
  return out;
}

function renderEmailParagraphsHtml(
  rawText: unknown,
  styleAttr: string,
  lowerVars: Record<string, string> | null,
  richHtmlVars: Record<string, string> | null,
  emptyDrops: EmptyDrops | null,
): string {
  const lines = splitEmailRawLines(rawText, emptyDrops);
  const parts: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const html = renderEmailLineHtml(lines[i], lowerVars, richHtmlVars);
    if (html) parts.push('<p style="' + styleAttr + '">' + html + '</p>');
  }
  return parts.join('');
}

function renderEmailBulletsHtml(
  rawText: unknown,
  lowerVars: Record<string, string> | null,
  richHtmlVars: Record<string, string> | null,
  emptyDrops: EmptyDrops | null,
): string {
  const lines = splitEmailRawLines(rawText, emptyDrops);
  const parts: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const clean = lines[i].replace(/^(?:[•\-]|\*(?!\*))\s*/, '').trim();
    if (!clean) continue;
    const html = renderEmailLineHtml(clean, lowerVars, richHtmlVars);
    if (html) parts.push('<div style="margin:0 0 6px;color:#334155;">• ' + html + '</div>');
  }
  return parts.join('');
}

function renderEmailPrizesHtml(
  rawText: unknown,
  lowerVars: Record<string, string> | null,
  richHtmlVars: Record<string, string> | null,
  emptyDrops: EmptyDrops | null,
): string {
  const lines = splitEmailRawLines(rawText, emptyDrops);
  const parts: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const html = renderEmailLineHtml(lines[i], lowerVars, richHtmlVars);
    if (html) parts.push('<div>• ' + html + '</div>');
  }
  return parts.join('');
}

function renderEmailBlockHtml(
  rawText: unknown,
  lowerVars: Record<string, string> | null,
  richHtmlVars: Record<string, string> | null,
  emptyDrops: EmptyDrops | null,
): string {
  const lines = splitEmailRawLines(rawText, emptyDrops);
  const parts: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const html = renderEmailLineHtml(lines[i], lowerVars, richHtmlVars);
    if (html) parts.push(html);
  }
  return parts.join('<br/>');
}

function renderEmailBlockPlain(
  rawText: unknown,
  lowerVars: Record<string, string> | null,
  richPlainVars: Record<string, string> | null,
  emptyDrops: EmptyDrops | null,
): string {
  const lines = splitEmailRawLines(rawText, emptyDrops);
  const parts: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const plain = renderEmailLinePlain(lines[i], lowerVars, richPlainVars);
    if (plain) parts.push(plain);
  }
  return parts.join('\n');
}

function renderEmailShopInline(
  rawText: unknown,
  lowerVars: Record<string, string> | null,
): { htmlInline: string; plainInline: string; htmlMultiline: string; plainMultiline: string } {
  const lines = splitEmailRawLines(rawText, null);
  const htmlParts: string[] = [];
  const plainParts: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const h = renderEmailLineHtml(lines[i], lowerVars, null);
    const p = renderEmailLinePlain(lines[i], lowerVars, null);
    if (h) htmlParts.push(h);
    if (p) plainParts.push(p);
  }
  return {
    htmlInline: htmlParts.join(' '),
    plainInline: plainParts.join(' '),
    htmlMultiline: htmlParts.join('<br/>'),
    plainMultiline: plainParts.join('\n'),
  };
}

function renderEmailSubject(
  tplStr: unknown,
  defaultTplStr: string,
  lowerVars: Record<string, string> | null,
  richPlainVars: Record<string, string> | null,
  emptyDrops: EmptyDrops | null,
): string {
  const renderOne = (raw: unknown): string => {
    const lines = splitEmailRawLines(raw, emptyDrops);
    const parts: string[] = [];
    for (let i = 0; i < lines.length; i++) {
      const p = renderEmailLinePlain(lines[i], lowerVars, richPlainVars)
        .replace(/[\x00-\x1F\x7F]+/g, ' ')
        .trim();
      if (p) parts.push(p);
    }
    return parts.join(' ').trim();
  };
  let sub = renderOne(tplStr);
  if (!sub && defaultTplStr) {
    sub = renderOne(defaultTplStr);
  }
  return sub;
}

function renderEmailButton(
  rawText: unknown,
  rawUrl: unknown,
  lowerVars: Record<string, string> | null,
  richPlainVars: Record<string, string> | null,
): { html: string; plain: string } {
  const btnText = renderEmailBlockPlain(rawText, lowerVars, richPlainVars, null)
    .replace(/[\x00-\x1F\x7F]+/g, ' ')
    .trim();
  const btnUrl = renderEmailBlockPlain(rawUrl, lowerVars, richPlainVars, null)
    .replace(/[\x00-\x1F\x7F]+/g, ' ')
    .trim();
  if (!btnText || !/^(https?:\/\/|tel:|mailto:)\S+$/i.test(btnUrl)) {
    return { html: '', plain: '' };
  }
  return {
    html:
      '<div style="margin:18px 0 4px;text-align:center;">' +
      '<a href="' +
      escapeHtml(btnUrl) +
      '" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 26px;border-radius:10px;background:#0284c7;color:#ffffff;font-size:14.5px;font-weight:bold;text-decoration:none;">' +
      escapeHtml(btnText) +
      '</a></div>',
    plain: btnText + ': ' + btnUrl,
  };
}

function formatPlainLabelPrefix(label: string): string {
  const s = String(label || '').trim();
  if (!s) return '';
  return /:$/.test(s) ? s + ' ' : s + ': ';
}

export function buildSurveyEmail(copy: EmailCopyInput, ctx?: SurveyEmailContext): EmailBuiltResult {
  const unpacked = unpackEmailCopyInput('surveyVi', copy);
  const vals = unpacked.values;
  const edited = unpacked.edited;
  const c = ctx || {};

  const rawName = String(c.name || '').trim();
  const customerCode = cleanEmailVarVal(c.code || '');
  const rawCampaignName = String(c.campaignName || '').trim();
  const companyEmail = String(c.companyEmail || DEFAULT_COMPANY_EMAIL).trim();
  const storeAddress = String(c.storeAddress || DEFAULT_STORE_ADDRESS).trim();
  const websiteUrl = String(c.website || DEFAULT_WEBSITE_URL).trim();
  const giftValidUntil = String(c.giftValidUntil || c.voucherValidUntil || '').trim();
  const luckyValidUntil = String(c.luckyValidUntil !== undefined ? c.luckyValidUntil : c.validUntil || '').trim();

  const baseVars = buildEmailVarsMap({
    name: rawName || 'Quý khách',
    code: customerCode,
    phone: c.phone || '',
    phoneLast4: c.phoneLast4 || '----',
    campaignName: rawCampaignName || DEFAULT_SURVEY_CAMPAIGN_NAME,
    offerText: '',
    discountPercent: '',
    giftValidUntil,
    voucherValidUntil: giftValidUntil,
    giftDuration: c.giftDuration || '',
    campaignStart: c.campaignStart || '',
    storeAddress,
    zalo: c.zalo || DEFAULT_STORE_ZALO,
    website: websiteUrl,
    companyEmail,
    validUntil: luckyValidUntil,
    validYears: c.validYears !== undefined && c.validYears !== null ? c.validYears : 1,
    claimMonths: c.claimMonths !== undefined && c.claimMonths !== null ? c.claimMonths : 3,
  });

  const greetingVars = cloneEmailVarsWith(baseVars, { name: rawName || 'bạn' });
  const headerSubVars = cloneEmailVarsWith(baseVars, {
    campaignName: rawCampaignName || 'Chương trình tri ân khách hàng',
  });

  const ansKind = String(c.answerKind || '').trim().toLowerCase();
  let replySource = String(c.replyMessage || '');
  if (ansKind === 'yes' && edited.replyYes) {
    replySource = vals.replyYes;
  } else if (ansKind === 'no' && edited.replyNo) {
    replySource = vals.replyNo;
  }
  const replyRendered = renderEmailShopInline(replySource, baseVars);

  const passedValidity = String(c.giftValidityText || c.voucherValidityText || '').trim();
  const validitySource = edited.validityText
    ? vals.validityText
    : passedValidity
      ? passedValidity
      : vals.validityText;
  const validityRendered = renderEmailShopInline(validitySource, baseVars);

  const emptyDrops: EmptyDrops = {
    replyMessage: !replyRendered.plainInline.trim(),
    giftValidityText: !validityRendered.plainInline.trim(),
  };
  const richHtmlVars = {
    replymessage: replyRendered.htmlInline,
    giftvaliditytext: validityRendered.htmlInline,
    vouchervaliditytext: validityRendered.htmlInline,
  };
  const richPlainVars = {
    replymessage: replyRendered.plainInline,
    giftvaliditytext: validityRendered.plainInline,
    vouchervaliditytext: validityRendered.plainInline,
  };

  const subject = renderEmailSubject(
    vals.subject,
    EMAIL_BASE_DEFAULTS.surveyVi.subject,
    baseVars,
    richPlainVars,
    emptyDrops,
  );

  const headerTitleHtml = renderEmailBlockHtml(vals.headerTitle, baseVars, richHtmlVars, emptyDrops);
  const headerSubHtml = renderEmailBlockHtml(vals.headerSub, headerSubVars, richHtmlVars, emptyDrops);
  const headerBlockHtml =
    headerTitleHtml || headerSubHtml
      ? '<div style="border-bottom:2px solid #d97706;padding-bottom:12px;margin-bottom:16px;">' +
        (headerTitleHtml ? '<div style="font-size:20px;font-weight:bold;color:#0f172a;">' + headerTitleHtml + '</div>' : '') +
        (headerSubHtml ? '<div style="font-size:12.5px;color:#64748b;margin-top:3px;">' + headerSubHtml + '</div>' : '') +
        '</div>'
      : '';

  const imagesHtml = renderEmailImagesHtml(vals.imageUrl || '', websiteUrl);

  const greetingHtml = renderEmailBlockHtml(vals.greeting, greetingVars, richHtmlVars, emptyDrops);
  const greetingPlain = renderEmailBlockPlain(vals.greeting, greetingVars, richPlainVars, emptyDrops);
  const greetingBlockHtml = greetingHtml
    ? '<p style="font-size:14.5px;margin:0 0 10px;color:#0f172a;">' + greetingHtml + '</p>'
    : '';

  let returningNoteHtml = '';
  if (c.returningCustomer) {
    const retInner = renderEmailBlockHtml(vals.returningNote, baseVars, richHtmlVars, emptyDrops);
    if (retInner) {
      returningNoteHtml =
        '<div style="margin:0 0 14px;padding:10px 14px;background:#f0f9ff;border-left:4px solid #0284c7;border-radius:6px;font-size:13px;color:#0c4a6e;">' +
        retInner +
        '</div>';
    }
  }

  const introHtml = renderEmailParagraphsHtml(
    vals.intro,
    'font-size:14px;line-height:1.65;color:#334155;margin:0 0 8px;',
    baseVars,
    richHtmlVars,
    emptyDrops,
  );
  const introPlain = renderEmailBlockPlain(vals.intro, baseVars, richPlainVars, emptyDrops);

  const codeLabelHtml = renderEmailBlockHtml(vals.codeLabel, baseVars, richHtmlVars, emptyDrops);
  const codeLabelPlain = renderEmailBlockPlain(vals.codeLabel, baseVars, richPlainVars, emptyDrops);
  const counterNoteHtml = renderEmailBlockHtml(vals.counterNote, baseVars, richHtmlVars, emptyDrops);
  const codeBoxHtml =
    '<div style="margin:18px 0;padding:18px;text-align:center;background:#fffbeb;border:1.5px dashed #d97706;border-radius:12px;">' +
    (codeLabelHtml
      ? '<div style="font-size:11.5px;color:#64748b;text-transform:uppercase;letter-spacing:0.8px;">' + codeLabelHtml + '</div>'
      : '') +
    '<div style="font-size:26px;font-weight:bold;letter-spacing:2.5px;color:#b45309;margin-top:6px;font-family:monospace;">' +
    escapeHtml(customerCode) +
    '</div>' +
    (counterNoteHtml
      ? '<div style="font-size:12.5px;color:#475569;margin-top:6px;">' + counterNoteHtml + '</div>'
      : '') +
    '</div>';

  const validityLabelHtml = renderEmailBlockHtml(vals.validityLabel, baseVars, richHtmlVars, emptyDrops);
  const validityLabelPlain = renderEmailBlockPlain(vals.validityLabel, baseVars, richPlainVars, emptyDrops);
  const giftValidityBoxHtml = validityRendered.htmlMultiline
    ? '<div style="margin:14px 0;padding:12px 14px;background:#f0fdf4;border:1px solid #86efac;border-radius:10px;font-size:13px;color:#166534;line-height:1.6;">' +
      (validityLabelHtml ? '<strong>' + validityLabelHtml + '</strong> ' : '') +
      validityRendered.htmlMultiline +
      '</div>'
    : '';

  let luckyBannerHtml = '';
  if (c.crossEnrolledLuckyDraw) {
    let rawLuckyNote = String(vals.luckyNote || '');
    if (!luckyValidUntil) {
      rawLuckyNote = rawLuckyNote.replace(/[ \t]*\([^()\n]*\{validUntil\}[^()\n]*\)/gi, '');
    }
    const luckyInner = renderEmailBlockHtml(rawLuckyNote, baseVars, richHtmlVars, emptyDrops);
    if (luckyInner) {
      luckyBannerHtml =
        '<div style="margin:14px 0;padding:12px 14px;background:#f0f9ff;border:1px solid #bae6fd;border-radius:10px;font-size:13px;color:#0c4a6e;line-height:1.6;">' +
        luckyInner +
        '</div>';
    }
  }

  const rulesBulletsHtml = renderEmailBulletsHtml(vals.rulesOrGuide, baseVars, richHtmlVars, emptyDrops);
  const rulesPlain = renderEmailBlockPlain(vals.rulesOrGuide, baseVars, richPlainVars, emptyDrops);
  const rulesBoxHtml = rulesBulletsHtml
    ? '<div style="margin-top:14px;background:#f8fafc;border:1px solid #e2e8f0;padding:14px 16px;border-radius:10px;font-size:13px;line-height:1.7;color:#1e293b;">' +
      rulesBulletsHtml +
      '</div>'
    : '';

  const button = renderEmailButton(vals.buttonText, vals.buttonUrl, baseVars, richPlainVars);

  const footerHtml = renderEmailBlockHtml(vals.footer, baseVars, richHtmlVars, emptyDrops);
  const footerPlain = renderEmailBlockPlain(vals.footer, baseVars, richPlainVars, emptyDrops);
  const footerBlockHtml = footerHtml
    ? '<hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0;"/>' +
      '<p style="font-size:12px;color:#64748b;margin:0;line-height:1.6;">' +
      footerHtml +
      '</p>'
    : '';

  const htmlBody =
    '<div style="background:#f8fafc;padding:24px 12px;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">' +
    '<div style="max-width:580px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:14px;padding:26px;">' +
    headerBlockHtml +
    imagesHtml +
    greetingBlockHtml +
    returningNoteHtml +
    introHtml +
    codeBoxHtml +
    giftValidityBoxHtml +
    luckyBannerHtml +
    rulesBoxHtml +
    button.html +
    footerBlockHtml +
    '</div></div>';

  const middleLines: string[] = [];
  if (introPlain) middleLines.push(introPlain);
  const plainCodePrefix = edited.codeLabel ? formatPlainLabelPrefix(codeLabelPlain) : 'Mã khách hàng của bạn: ';
  middleLines.push(plainCodePrefix + customerCode);
  if (validityRendered.plainMultiline) {
    const plainValPrefix = edited.validityLabel ? formatPlainLabelPrefix(validityLabelPlain) : 'Thời hạn sử dụng quà tặng: ';
    middleLines.push(plainValPrefix + validityRendered.plainMultiline);
  }

  const plainParts: string[] = [];
  if (greetingPlain) plainParts.push(greetingPlain);
  if (middleLines.length) plainParts.push(middleLines.join('\n'));
  if (rulesPlain) plainParts.push(rulesPlain);
  if (button.plain) plainParts.push(button.plain);
  if (footerPlain) plainParts.push(footerPlain);

  return {
    subject,
    htmlBody,
    plainBody: plainParts.join('\n\n'),
  };
}

export function buildRegistrationEmail(
  copy: EmailCopyInput,
  ctx?: RegistrationEmailContext,
  isEn = false,
): EmailBuiltResult {
  const kind: EmailKind = isEn ? 'regEn' : 'regVi';
  const unpacked = unpackEmailCopyInput(kind, copy);
  const vals = unpacked.values;
  const edited = unpacked.edited;
  const c = ctx || {};

  const code = cleanEmailVarVal(c.code || '');
  const validUntilStr = cleanEmailVarVal(c.validUntil !== undefined ? c.validUntil : c.validUntilStr || '');
  const p1 = cleanEmailVarVal(c.prize1 || '');
  const p2 = cleanEmailVarVal(c.prize2 || '');
  const p3 = cleanEmailVarVal(c.prize3 || '');
  const websiteUrl = String(c.website || DEFAULT_WEBSITE_URL).trim();

  const baseVars = buildEmailVarsMap({
    name: c.name || '',
    code,
    validUntil: validUntilStr,
    validYears: c.validYears !== undefined && c.validYears !== null ? c.validYears : 1,
    claimMonths: c.claimMonths !== undefined && c.claimMonths !== null ? c.claimMonths : 3,
    prize1: p1,
    prize2: p2,
    prize3: p3,
    storeAddress: c.storeAddress || DEFAULT_STORE_ADDRESS,
    zalo: c.zalo || DEFAULT_STORE_ZALO,
    website: websiteUrl,
    companyEmail: c.companyEmail || DEFAULT_COMPANY_EMAIL,
  });

  const subject = renderEmailSubject(vals.subject, EMAIL_BASE_DEFAULTS[kind].subject, baseVars, null, null);

  const headerTitleHtml = renderEmailBlockHtml(vals.headerTitle, baseVars, null, null);
  const headerSubHtml = renderEmailBlockHtml(vals.headerSub, baseVars, null, null);
  const headerBlockHtml =
    headerTitleHtml || headerSubHtml
      ? '<div style="border-bottom:2px solid #0284c7;padding-bottom:12px;margin-bottom:16px;">' +
        (headerTitleHtml ? '<div style="font-size:20px;font-weight:bold;color:#0f172a;">' + headerTitleHtml + '</div>' : '') +
        (headerSubHtml ? '<div style="font-size:12.5px;color:#64748b;margin-top:3px;">' + headerSubHtml + '</div>' : '') +
        '</div>'
      : '';

  const imagesHtml = renderEmailImagesHtml(vals.imageUrl || '', websiteUrl);

  const greetingHtml = renderEmailBlockHtml(vals.greeting, baseVars, null, null);
  const greetingPlain = renderEmailBlockPlain(vals.greeting, baseVars, null, null);
  const greetingBlockHtml = greetingHtml
    ? '<p style="font-size:14.5px;margin:0 0 10px;color:#0f172a;">' + greetingHtml + '</p>'
    : '';

  const introHtml = renderEmailParagraphsHtml(
    vals.intro,
    'font-size:14px;line-height:1.65;color:#334155;margin:0 0 8px;',
    baseVars,
    null,
    null,
  );
  const introPlain = renderEmailBlockPlain(vals.intro, baseVars, null, null);

  const codeLabelHtml = renderEmailBlockHtml(vals.codeLabel, baseVars, null, null);
  const codeLabelPlain = renderEmailBlockPlain(vals.codeLabel, baseVars, null, null);
  const codeNoteHtml = renderEmailBlockHtml(vals.codeNote, baseVars, null, null);
  const codeNotePlain = renderEmailBlockPlain(vals.codeNote, baseVars, null, null);
  const codeBoxHtml =
    '<div style="margin:18px 0;padding:18px;text-align:center;background:#f0f9ff;border:1.5px dashed #0284c7;border-radius:12px;">' +
    (codeLabelHtml
      ? '<div style="font-size:11.5px;color:#475569;text-transform:uppercase;letter-spacing:0.8px;">' + codeLabelHtml + '</div>'
      : '') +
    '<div style="font-size:26px;font-weight:bold;letter-spacing:2.5px;color:#0369a1;margin-top:6px;font-family:monospace;">' +
    escapeHtml(code) +
    '</div>' +
    (codeNoteHtml
      ? '<div style="font-size:12.5px;color:#475569;margin-top:6px;">' + codeNoteHtml + '</div>'
      : '') +
    '</div>';

  const prizesTitleHtml = renderEmailBlockHtml(vals.prizesTitle, baseVars, null, null);
  const prizesTitlePlain = renderEmailBlockPlain(vals.prizesTitle, baseVars, null, null);
  const prizesListHtml = renderEmailPrizesHtml(vals.prizesList, baseVars, null, null);
  const prizesBoxHtml =
    prizesTitleHtml || prizesListHtml
      ? '<div style="background:#f8fafc;border:1px solid #e2e8f0;padding:14px 16px;border-radius:10px;font-size:13px;line-height:1.7;color:#1e293b;">' +
        (prizesTitleHtml ? '<div style="font-weight:bold;color:#b45309;margin-bottom:6px;">' + prizesTitleHtml + '</div>' : '') +
        prizesListHtml +
        '</div>'
      : '';

  const rulesBulletsHtml = renderEmailBulletsHtml(vals.rulesOrGuide, baseVars, null, null);
  const rulesPlain = renderEmailBlockPlain(vals.rulesOrGuide, baseVars, null, null);
  const rulesBlockHtml = rulesBulletsHtml
    ? '<div style="margin-top:16px;font-size:13px;line-height:1.65;color:#334155;">' + rulesBulletsHtml + '</div>'
    : '';

  const button = renderEmailButton(vals.buttonText, vals.buttonUrl, baseVars, null);

  const footerHtml = renderEmailBlockHtml(vals.footer, baseVars, null, null);
  const footerPlain = renderEmailBlockPlain(vals.footer, baseVars, null, null);
  const footerBlockHtml = footerHtml
    ? '<hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0;"/>' +
      '<p style="font-size:12px;color:#64748b;margin:0;line-height:1.6;">' +
      footerHtml +
      '</p>'
    : '';

  const htmlBody =
    '<div style="background:#f8fafc;padding:24px 12px;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">' +
    '<div style="max-width:580px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:14px;padding:26px;">' +
    headerBlockHtml +
    imagesHtml +
    greetingBlockHtml +
    introHtml +
    codeBoxHtml +
    prizesBoxHtml +
    rulesBlockHtml +
    button.html +
    footerBlockHtml +
    '</div></div>';

  const introAndCode: string[] = [];
  if (introPlain) introAndCode.push(introPlain);
  const plainCodePrefix = edited.codeLabel
    ? formatPlainLabelPrefix(codeLabelPlain)
    : isEn
      ? 'Customer & Lucky Code: '
      : 'Mã khách hàng & dự thưởng: ';
  const plainCodeSuffix = edited.codeNote
    ? codeNotePlain
      ? ' (' + codeNotePlain.replace(/\n+/g, ' ') + ')'
      : ''
    : ' (' + (isEn ? 'Valid until ' : 'Hiệu lực đến ') + validUntilStr + ')';
  introAndCode.push(plainCodePrefix + code + plainCodeSuffix);

  const plainPrizesLines: string[] = [];
  const plainPrizesHeading = edited.prizesTitle ? prizesTitlePlain : isEn ? 'Prizes:' : 'Cơ cấu giải thưởng:';
  if (plainPrizesHeading) plainPrizesLines.push(plainPrizesHeading);
  if (edited.prizesList) {
    const rawPrizeLines = splitEmailRawLines(vals.prizesList, null);
    for (let pi = 0; pi < rawPrizeLines.length; pi++) {
      const pClean = rawPrizeLines[pi].replace(/^(?:[•\-]|\*(?!\*))\s*/, '').trim();
      const pText = renderEmailLinePlain(pClean, baseVars, null);
      if (pText) plainPrizesLines.push('- ' + pText);
    }
  } else {
    plainPrizesLines.push((isEn ? '- 1st: ' : '- Giải Nhất: ') + p1);
    plainPrizesLines.push((isEn ? '- 2nd: ' : '- Giải Nhì: ') + p2);
    plainPrizesLines.push((isEn ? '- 3rd: ' : '- Giải Ba: ') + p3);
  }

  const plainParts: string[] = [];
  if (greetingPlain) plainParts.push(greetingPlain);
  if (introAndCode.length) plainParts.push(introAndCode.join('\n'));
  if (plainPrizesLines.length) plainParts.push(plainPrizesLines.join('\n'));
  if (rulesPlain) plainParts.push(rulesPlain);
  if (button.plain) plainParts.push(button.plain);
  if (footerPlain) plainParts.push(footerPlain);

  return {
    subject,
    htmlBody,
    plainBody: plainParts.join('\n\n'),
  };
}

export function buildWinnerEmail(copy: EmailCopyInput, ctx?: WinnerEmailContext): EmailBuiltResult {
  const unpacked = unpackEmailCopyInput('winVi', copy);
  const vals = unpacked.values;
  const edited = unpacked.edited;
  const c = ctx || {};

  const code = cleanEmailVarVal(c.code || '');
  const rankLabel = cleanEmailVarVal(c.rank !== undefined ? c.rank : c.rankLabel || '');
  const prizeValue = cleanEmailVarVal(c.prize !== undefined ? c.prize : c.prizeValue || '');
  const drawDateStr = cleanEmailVarVal(c.drawDate !== undefined ? c.drawDate : c.drawDateStr || '');
  const deadlineStr = cleanEmailVarVal(c.deadline !== undefined ? c.deadline : c.deadlineStr || '');
  const websiteUrl = String(c.website || DEFAULT_WEBSITE_URL).trim();

  const baseVars = buildEmailVarsMap({
    name: c.name || '',
    code,
    rank: rankLabel,
    prize: prizeValue,
    drawDate: drawDateStr,
    deadline: deadlineStr,
    claimMonths: c.claimMonths !== undefined && c.claimMonths !== null ? c.claimMonths : 3,
    storeAddress: c.storeAddress || DEFAULT_STORE_ADDRESS,
    zalo: c.zalo || DEFAULT_STORE_ZALO,
    website: websiteUrl,
    companyEmail: c.companyEmail || DEFAULT_COMPANY_EMAIL,
  });

  const subject = renderEmailSubject(vals.subject, EMAIL_BASE_DEFAULTS.winVi.subject, baseVars, null, null);

  const headerTitleHtml = renderEmailBlockHtml(vals.headerTitle, baseVars, null, null);
  const headerSubHtml = renderEmailBlockHtml(vals.headerSub, baseVars, null, null);
  const headerBlockHtml =
    headerTitleHtml || headerSubHtml
      ? '<div style="border-bottom:2px solid #d97706;padding-bottom:12px;margin-bottom:16px;">' +
        (headerTitleHtml ? '<div style="font-size:20px;font-weight:bold;color:#b45309;">' + headerTitleHtml + '</div>' : '') +
        (headerSubHtml ? '<div style="font-size:12.5px;color:#64748b;margin-top:3px;">' + headerSubHtml + '</div>' : '') +
        '</div>'
      : '';

  const imagesHtml = renderEmailImagesHtml(vals.imageUrl || '', websiteUrl);

  const introHtml = renderEmailParagraphsHtml(
    vals.intro,
    'font-size:14.5px;line-height:1.65;color:#1e293b;margin:0 0 8px;',
    baseVars,
    null,
    null,
  );
  const introPlain = renderEmailBlockPlain(vals.intro, baseVars, null, null);

  const rankLineHtml = renderEmailBlockHtml(vals.rankLine, baseVars, null, null);
  const rankLinePlain = renderEmailBlockPlain(vals.rankLine, baseVars, null, null).replace(/\n+/g, ' ');
  const prizeLineHtml = renderEmailBlockHtml(vals.prizeLine, baseVars, null, null);
  const prizeLinePlain = renderEmailBlockPlain(vals.prizeLine, baseVars, null, null).replace(/\n+/g, ' ');

  const winBoxHtml =
    '<div style="margin:18px 0;padding:18px;text-align:center;background:#fffbeb;border:2px solid #f59e0b;border-radius:12px;">' +
    (rankLineHtml
      ? '<div style="font-size:12.5px;color:#b45309;font-weight:bold;letter-spacing:0.8px;">' + rankLineHtml + '</div>'
      : '') +
    (prizeLineHtml
      ? '<div style="font-size:19px;font-weight:bold;color:#0f172a;margin-top:6px;">' + prizeLineHtml + '</div>'
      : '') +
    '<div style="margin-top:10px;display:inline-block;padding:8px 18px;background:#ffffff;border:1.5px dashed #0284c7;border-radius:8px;font-family:monospace;font-size:22px;font-weight:bold;color:#0369a1;">' +
    escapeHtml(code) +
    '</div>' +
    '</div>';

  const guideTitleHtml = renderEmailBlockHtml(vals.guideTitle, baseVars, null, null);
  const guideTitlePlain = renderEmailBlockPlain(vals.guideTitle, baseVars, null, null);
  const guideBulletsHtml = renderEmailBulletsHtml(vals.rulesOrGuide, baseVars, null, null);
  const guidePlain = renderEmailBlockPlain(vals.rulesOrGuide, baseVars, null, null);
  const guideBoxHtml =
    guideTitleHtml || guideBulletsHtml
      ? '<div style="background:#f8fafc;border:1px solid #e2e8f0;padding:14px 16px;border-radius:10px;font-size:13px;line-height:1.7;color:#1e293b;">' +
        (guideTitleHtml ? '<div style="font-weight:bold;color:#0369a1;margin-bottom:8px;">' + guideTitleHtml + '</div>' : '') +
        guideBulletsHtml +
        '</div>'
      : '';

  const button = renderEmailButton(vals.buttonText, vals.buttonUrl, baseVars, null);

  const footerHtml = renderEmailBlockHtml(vals.footer, baseVars, null, null);
  const footerPlain = renderEmailBlockPlain(vals.footer, baseVars, null, null);
  const footerBlockHtml = footerHtml
    ? '<hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0;"/>' +
      '<p style="font-size:12px;color:#64748b;margin:0;line-height:1.6;">' +
      footerHtml +
      '</p>'
    : '';

  const htmlBody =
    '<div style="background:#f8fafc;padding:24px 12px;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">' +
    '<div style="max-width:580px;margin:0 auto;background:#ffffff;border:1px solid #fde68a;border-radius:14px;padding:26px;">' +
    headerBlockHtml +
    imagesHtml +
    introHtml +
    winBoxHtml +
    guideBoxHtml +
    button.html +
    footerBlockHtml +
    '</div></div>';

  let prizeSummaryPlain = '';
  if (rankLinePlain && prizeLinePlain) {
    prizeSummaryPlain = rankLinePlain + ': ' + prizeLinePlain + ' (Mã KH: ' + code + ')';
  } else if (rankLinePlain) {
    prizeSummaryPlain = rankLinePlain + ' (Mã KH: ' + code + ')';
  } else if (prizeLinePlain) {
    prizeSummaryPlain = prizeLinePlain + ' (Mã KH: ' + code + ')';
  } else {
    prizeSummaryPlain = 'Mã KH: ' + code;
  }

  let guidePlainBlock = '';
  if (edited.guideTitle && guideTitlePlain) {
    guidePlainBlock = guidePlain ? guideTitlePlain + '\n' + guidePlain : guideTitlePlain;
  } else {
    guidePlainBlock = guidePlain;
  }

  const plainParts: string[] = [];
  if (introPlain) plainParts.push(introPlain);
  plainParts.push(prizeSummaryPlain);
  if (guidePlainBlock) plainParts.push(guidePlainBlock);
  if (button.plain) plainParts.push(button.plain);
  if (footerPlain) plainParts.push(footerPlain);

  return {
    subject,
    htmlBody,
    plainBody: plainParts.join('\n\n'),
  };
}

function formatVnd(amount: unknown): string {
  const n = Math.round(Number(amount) || 0);
  return (n < 0 ? '-' : '') + String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + 'đ';
}

/* ---------- Thư sinh nhật & thư đơn hàng (đặt cọc / trả đủ / chưa trả) ---------- */

/** Khung đầu thư: dòng chính + dòng nhỏ. Cả hai đều trống thì bỏ khung. */
function renderEmailHeader(titleText: string, subText: string, lineColor: string, titleColor: string, baseVars: Record<string, string>): string {
  const titleHtml = renderEmailBlockHtml(titleText, baseVars, null, null);
  const subHtml = renderEmailBlockHtml(subText, baseVars, null, null);
  if (!titleHtml && !subHtml) return '';
  return (
    '<div style="border-bottom:2px solid ' + lineColor + ';padding-bottom:12px;margin-bottom:16px;">' +
    (titleHtml ? '<div style="font-size:20px;font-weight:bold;color:' + titleColor + ';">' + titleHtml + '</div>' : '') +
    (subHtml ? '<div style="font-size:12.5px;color:#64748b;margin-top:3px;">' + subHtml + '</div>' : '') +
    '</div>'
  );
}

function renderEmailFooter(footerText: string, baseVars: Record<string, string>): string {
  const footerHtml = renderEmailBlockHtml(footerText, baseVars, null, null);
  return footerHtml
    ? '<hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0;"/>' +
        '<p style="font-size:12px;color:#64748b;margin:0;line-height:1.6;">' + footerHtml + '</p>'
    : '';
}

export function buildBirthdayEmail(copy: EmailCopyInput, ctx?: Record<string, any>): EmailBuiltResult {
  const unpacked = unpackEmailCopyInput('birthdayVi', copy);
  const vals = unpacked.values;
  const c = ctx || {};
  const code = cleanEmailVarVal(c.code || 'ITSME-VIP');
  const websiteUrl = String(c.website || DEFAULT_WEBSITE_URL).trim();
  const baseVars = buildEmailVarsMap({
    name: c.name || 'Quý khách',
    code: code,
    dob: c.dob || '',
    birthMonth: c.birthMonth || '',
    phone: c.phone || '',
    storeAddress: c.storeAddress || DEFAULT_STORE_ADDRESS,
    zalo: c.zalo || DEFAULT_STORE_ZALO,
    website: websiteUrl,
    companyEmail: c.companyEmail || DEFAULT_COMPANY_EMAIL,
    claimMonths: c.claimMonths || 3,
    validYears: c.validYears || 1,
  });

  const codeLabelHtml = renderEmailBlockHtml(vals.codeLabel, baseVars, null, null);
  const counterNoteHtml = renderEmailBlockHtml(vals.counterNote, baseVars, null, null);
  const rulesHtml = renderEmailBulletsHtml(vals.rulesOrGuide, baseVars, null, null);
  const button = renderEmailButton(vals.buttonText, vals.buttonUrl, baseVars, null);

  const htmlBody =
    '<div style="background:#f8fafc;padding:24px 12px;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">' +
    '<div style="max-width:580px;margin:0 auto;background:#ffffff;border:1px solid #e9d5ff;border-radius:14px;padding:26px;">' +
    renderEmailHeader(vals.headerTitle, vals.headerSub, '#9333ea', '#7e22ce', baseVars) +
    renderEmailImagesHtml(vals.imageUrl || '', websiteUrl) +
    renderEmailParagraphsHtml(vals.intro, 'font-size:14.5px;line-height:1.65;color:#1e293b;margin:0 0 8px;', baseVars, null, null) +
    '<div style="margin:18px 0;padding:18px;text-align:center;background:#faf5ff;border:1.5px dashed #9333ea;border-radius:12px;">' +
    (codeLabelHtml
      ? '<div style="font-size:11.5px;color:#6b21a8;text-transform:uppercase;letter-spacing:0.8px;font-weight:bold;">' + codeLabelHtml + '</div>'
      : '') +
    '<div style="font-size:26px;font-weight:bold;letter-spacing:2.5px;color:#7e22ce;margin-top:6px;font-family:monospace;">' + escapeHtml(code) + '</div>' +
    (counterNoteHtml ? '<div style="font-size:12.5px;color:#475569;margin-top:6px;">' + counterNoteHtml + '</div>' : '') +
    '</div>' +
    (rulesHtml
      ? '<div style="background:#f8fafc;border:1px solid #e2e8f0;padding:14px 16px;border-radius:10px;font-size:13px;line-height:1.7;color:#1e293b;">' + rulesHtml + '</div>'
      : '') +
    button.html +
    renderEmailFooter(vals.footer, baseVars) +
    '</div></div>';

  const codePrefix = unpacked.edited.codeLabel
    ? formatPlainLabelPrefix(renderEmailBlockPlain(vals.codeLabel, baseVars, null, null))
    : 'Mã khách hàng của bạn: ';
  const plainParts = [
    renderEmailBlockPlain(vals.intro, baseVars, null, null),
    codePrefix + code + (baseVars.birthmonth ? ' (' + baseVars.birthmonth + ')' : ''),
    renderEmailBlockPlain(vals.rulesOrGuide, baseVars, null, null),
    button.plain,
    renderEmailBlockPlain(vals.footer, baseVars, null, null),
  ];
  return {
    subject: renderEmailSubject(vals.subject, EMAIL_BASE_DEFAULTS.birthdayVi.subject, baseVars, null, null),
    htmlBody: htmlBody,
    plainBody: plainParts.filter(Boolean).join('\n\n'),
  };
}

/** Chữ viết cho khách đặt cọc: đổi lời khi khách đã trả đủ ('paid') hoặc chưa trả ('unpaid'). */
function orderEmailWording(text: string, payKind: string): string {
  const s = String(text || '');
  if (payKind === 'paid') {
    return s
      .split('\n')
      .filter((line) => { return line.indexOf('{remainingAmount}') === -1; })
      .join('\n')
      .replace(/tiền đặt cọc/g, 'thanh toán đủ')
      .replace(/đặt cọc/g, 'thanh toán');
  }
  if (payKind === 'unpaid') {
    return s
      .replace(/đã nhận tiền đặt cọc cho đơn hàng/g, 'đã nhận đơn hàng')
      .replace(/đặt cọc đơn hàng/g, 'đơn hàng')
      .replace(/(tiền )?đặt cọc/g, 'đặt hàng')
      .replace(/Số tiền còn lại/g, 'Số tiền');
  }
  return s;
}

/** Bỏ phần (ngăn bởi " • ") có chỗ tự điền đang trống; cả dòng trống thì bỏ dòng. */
function dropEmptyEmailParts(rawText: string, isEmpty: Record<string, boolean>): string {
  return String(rawText || '')
    .split('\n')
    .map((line) => {
      return line
        .split(' • ')
        .filter((part) => {
          return !(part.match(/\{[a-z0-9_]+\}/gi) || []).some((t) => { return isEmpty[t.slice(1, -1).toLowerCase()]; });
        })
        .join(' • ');
    })
    .join('\n');
}

/** ctx: { order, itemsSummary, today, storeAddress, zalo, website, companyEmail }. Mọi con số lấy từ order. */
export function buildOrderDepositEmail(copy: EmailCopyInput, ctx?: Record<string, any>): EmailBuiltResult {
  const unpacked = unpackEmailCopyInput('orderDepositVi', copy);
  const vals = unpacked.values;
  const edited = unpacked.edited;
  const c = ctx || {};
  const order = c.order || {};
  const items = Array.isArray(order.items) ? order.items : [];
  const websiteUrl = String(c.website || DEFAULT_WEBSITE_URL).trim();
  const storeAddress = String(c.storeAddress || DEFAULT_STORE_ADDRESS);

  // Khách trả đủ / chưa trả thì Email không được ghi "đã nhận tiền đặt cọc"
  const isCancelled = order.status === 'Đã hủy';
  const paidFull = !isCancelled && Number(order.totalAmount) > 0 && Number(order.remainingAmount) <= 0;
  const unpaid = !isCancelled && !paidFull && !(Number(order.depositAmount) > 0);
  const payKind = paidFull ? 'paid' : unpaid ? 'unpaid' : 'deposit';
  const dueRaw = String(order.dueDate || '');
  const itemsSummary = String(c.itemsSummary || 'Đơn hàng đặt in tại ITSME');

  const baseVars = buildEmailVarsMap({
    name: String(order.name || 'Quý khách').trim(),
    code: String(order.customerCode || '').trim() || 'ITSME',
    orderId: String(order.orderId || '').trim(),
    orderDate: order.createdAt || c.today || '',
    dueDate: dueRaw ? (dueRaw.indexOf('-') !== -1 ? dueRaw.split('-').reverse().join('/') : dueRaw) : 'Theo lịch hẹn trao đổi trực tiếp',
    status: unpaid && (!order.status || order.status === 'Đã đặt cọc') ? 'Đã nhận đơn, chưa thanh toán' : order.status || 'Đã đặt cọc',
    itemsSummary: itemsSummary,
    totalAmount: formatVnd(order.totalAmount),
    depositAmount: formatVnd(paidFull ? order.totalAmount : order.depositAmount),
    remainingAmount: formatVnd(order.remainingAmount),
    depositMethod: order.depositMethod || 'Tại cửa hàng / Chuyển khoản',
    depositNote: order.depositNote || '',
    address: order.address || storeAddress,
    phone: order.phone || '',
    storeAddress: storeAddress,
    zalo: c.zalo || DEFAULT_STORE_ZALO,
    website: websiteUrl,
    companyEmail: c.companyEmail || DEFAULT_COMPANY_EMAIL,
  });
  const isEmpty: Record<string, boolean> = {
    phone: !order.phone,
    depositmethod: !order.depositMethod,
    depositnote: !order.depositNote,
    duedate: !order.dueDate,
    address: !order.address,
  };
  const mono = (v: unknown) => { return '<span style="font-family:monospace;font-weight:bold;">' + escapeHtml(v) + '</span>'; };
  const monoVars = { orderid: mono(baseVars.orderid), code: mono(baseVars.code) };
  const word = (key: string) => { return orderEmailWording(vals[key], payKind); };
  const labelHtml = (key: string) => { return renderEmailBlockHtml(vals[key], baseVars, null, null); };
  const labelPlain = (key: string) => { return renderEmailBlockPlain(vals[key], baseVars, null, null).replace(/\n+/g, ' '); };
  const withDash = (text: string) => {
    return renderEmailBlockPlain(text, baseVars, null, null)
      .split('\n')
      .filter(Boolean)
      .map((l) => { return '- ' + l + '\n'; })
      .join('');
  };

  // Bảng chi tiết từng sản phẩm
  const colorPrefix = formatPlainLabelPrefix(labelPlain('colorLabel'));
  const sizePrefix = formatPlainLabelPrefix(labelPlain('sizeLabel'));
  const notePrefix = formatPlainLabelPrefix(labelPlain('noteLabel'));
  let itemRowsHtml = '';
  const itemPlainLines: string[] = [];
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const titleCell =
      (it.code ? '<strong style="color:#0369a1;font-family:monospace;">' + escapeHtml(it.code) + '</strong>' : '') +
      (it.name ? (it.code ? ' — ' : '<strong>') + escapeHtml(it.name) + (it.code ? '' : '</strong>') : !it.code ? labelHtml('itemFallback') : '') +
      (it.note ? '<div style="font-size:11.5px;color:#64748b;margin-top:2px;">' + escapeHtml(notePrefix + it.note) + '</div>' : '');
    const attrParts: string[] = [];
    if (it.color) attrParts.push(colorPrefix + it.color);
    if (it.size) attrParts.push(sizePrefix + it.size);
    itemRowsHtml +=
      '<tr style="border-bottom:1px solid #e2e8f0;">' +
      '<td style="padding:9px 8px;font-size:13px;color:#0f172a;">' + titleCell + '</td>' +
      '<td style="padding:9px 8px;font-size:12.5px;color:#334155;">' + (attrParts.length ? escapeHtml(attrParts.join(' • ')) : '—') + '</td>' +
      '<td style="padding:9px 6px;font-size:13px;color:#0f172a;text-align:center;font-weight:bold;">' + it.qty + '</td>' +
      '<td style="padding:9px 8px;font-size:12.5px;color:#334155;text-align:right;white-space:nowrap;">' + (Number(it.unitPrice) > 0 ? escapeHtml(formatVnd(it.unitPrice)) : '—') + '</td>' +
      '<td style="padding:9px 8px;font-size:13px;color:#0f172a;text-align:right;font-weight:bold;white-space:nowrap;">' + (Number(it.lineTotal) > 0 ? escapeHtml(formatVnd(it.lineTotal)) : '—') + '</td>' +
      '</tr>';
    itemPlainLines.push(
      '  ' + (i + 1) + '. ' +
      [it.code, it.name].filter(Boolean).join(' - ') +
      (attrParts.length ? ' (' + attrParts.join(', ') + ')' : '') +
      ' | SL: ' + it.qty +
      (Number(it.unitPrice) > 0 ? ' x ' + formatVnd(it.unitPrice) + ' = ' + formatVnd(it.lineTotal) : '') +
      (it.note ? ' [' + notePrefix + it.note + ']' : '')
    );
  }
  const th = (key: string, align: string) => {
    return '<th style="padding:8px;text-align:' + align + ';font-size:11.5px;color:#475569;text-transform:uppercase;">' + labelHtml(key) + '</th>';
  };
  const itemsLabelHtml = labelHtml('itemsLabel');
  const itemsTableHtml = items.length > 0
    ? '<table style="width:100%;border-collapse:collapse;margin:14px 0;border:1px solid #cbd5e1;border-radius:10px;overflow:hidden;">' +
      '<thead><tr style="background:#f1f5f9;border-bottom:1.5px solid #cbd5e1;">' +
      th('colProduct', 'left') + th('colAttr', 'left') + th('colQty', 'center') + th('colPrice', 'right') + th('colTotal', 'right') +
      '</tr></thead><tbody>' + itemRowsHtml + '</tbody></table>'
    : '<div style="margin:14px 0;padding:12px 14px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;font-size:13px;color:#1e293b;">' +
      (itemsLabelHtml ? '<strong>' + itemsLabelHtml + '</strong> ' : '') + escapeHtml(itemsSummary) + '</div>';

  const infoHtml = splitEmailRawLines(dropEmptyEmailParts(vals.orderInfo, isEmpty), null)
    .map((l) => { return '<div>' + renderEmailLineHtml(l, baseVars, monoVars) + '</div>'; })
    .join('');
  const payNoteText = dropEmptyEmailParts(vals.payNote, isEmpty);
  const payNoteHtml = order.depositNote || order.depositMethod
    ? splitEmailRawLines(payNoteText, null)
        .map((l) => { return '<div>' + renderEmailLineHtml(l, baseVars, null) + '</div>'; })
        .join('')
    : '';

  const paidKey = paidFull || unpaid ? 'paidLabel' : 'depositLabel';
  const remainKey = paidFull ? 'remainPaidLabel' : 'remainLabel';
  const rulesHtml = renderEmailBulletsHtml(word('rulesOrGuide'), baseVars, null, null);
  const button = renderEmailButton(vals.buttonText, vals.buttonUrl, baseVars, null);

  const htmlBody =
    '<div style="background:#f8fafc;padding:24px 12px;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">' +
    '<div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #bae6fd;border-radius:14px;padding:26px;">' +
    renderEmailHeader(word('headerTitle'), vals.headerSub, '#0284c7', '#0369a1', baseVars) +
    renderEmailImagesHtml(vals.imageUrl || '', websiteUrl) +
    renderEmailParagraphsHtml(word('intro'), 'font-size:14px;line-height:1.65;color:#1e293b;margin:0 0 8px;', baseVars, null, null) +
    (infoHtml
      ? '<div style="margin:14px 0;padding:12px 14px;background:#f0f9ff;border:1px solid #bae6fd;border-radius:10px;font-size:12.5px;color:#0c4a6e;line-height:1.65;">' + infoHtml + '</div>'
      : '') +
    itemsTableHtml +
    '<div style="margin:16px 0;padding:16px 18px;background:#f8fafc;border:1.5px solid #0284c7;border-radius:12px;">' +
    '<table style="width:100%;border-collapse:collapse;">' +
    '<tr><td style="padding:5px 0;font-size:13.5px;color:#334155;">' + labelHtml('totalLabel') + '</td><td style="padding:5px 0;text-align:right;font-size:15px;font-weight:bold;color:#0f172a;font-family:monospace;">' + escapeHtml(baseVars.totalamount) + '</td></tr>' +
    '<tr><td style="padding:5px 0;font-size:13.5px;color:#15803d;font-weight:bold;">' + labelHtml(paidKey) + '</td><td style="padding:5px 0;text-align:right;font-size:16px;font-weight:bold;color:#15803d;font-family:monospace;">' + escapeHtml(baseVars.depositamount) + '</td></tr>' +
    '<tr><td colspan="2" style="padding:6px 0;"><hr style="border:none;border-top:1px dashed #cbd5e1;margin:0;"/></td></tr>' +
    '<tr><td style="padding:6px 0;font-size:14.5px;font-weight:bold;color:' + (paidFull ? '#15803d' : '#b45309') + ';">' + labelHtml(remainKey) + '</td>' +
    '<td style="padding:6px 0;text-align:right;font-size:20px;font-weight:bold;color:' + (paidFull ? '#15803d' : '#d97706') + ';font-family:monospace;">' + escapeHtml(baseVars.remainingamount) + '</td></tr>' +
    '</table></div>' +
    (payNoteHtml
      ? '<div style="margin:12px 0;padding:10px 14px;background:#fffbeb;border:1px solid #fde68a;border-radius:10px;font-size:12.5px;color:#92400e;line-height:1.6;">' + payNoteHtml + '</div>'
      : '') +
    (rulesHtml
      ? '<div style="margin-top:14px;background:#f8fafc;border:1px solid #e2e8f0;padding:14px 16px;border-radius:10px;font-size:13px;line-height:1.7;color:#334155;">' + rulesHtml + '</div>'
      : '') +
    button.html +
    renderEmailFooter(word('footer'), baseVars) +
    '</div></div>';

  const infoPlain = edited.orderInfo
    ? withDash(dropEmptyEmailParts(vals.orderInfo, isEmpty))
    : '- Mã đơn: ' + baseVars.orderid + ' | Mã KH: ' + baseVars.code + '\n' +
      '- Khách hàng: ' + baseVars.name + (order.phone ? ' | SĐT: ' + order.phone : '') + '\n' +
      '- Trạng thái: ' + baseVars.status + '\n';
  const payNotePlain = edited.payNote
    ? withDash(payNoteText)
    : (order.depositMethod ? '- Hình thức thanh toán: ' + order.depositMethod + '\n' : '') +
      (order.depositNote ? '- Ghi chú: ' + order.depositNote + '\n' : '') +
      (order.dueDate ? '- Ngày hẹn dự kiến: ' + baseVars.duedate + '\n' : '');
  const plainParts = [
    renderEmailBlockPlain(word('intro'), baseVars, null, null),
    ('THÔNG TIN ĐƠN HÀNG:\n' + infoPlain +
      (itemPlainLines.length ? '\nCHI TIẾT SẢN PHẨM:\n' + itemPlainLines.join('\n') + '\n' : '\nSản phẩm: ' + itemsSummary + '\n') +
      '\nTỔNG KẾT THANH TOÁN:\n' +
      '- ' + formatPlainLabelPrefix(labelPlain('totalLabel')) + baseVars.totalamount + '\n' +
      '- ' + formatPlainLabelPrefix(labelPlain(paidKey)) + baseVars.depositamount + '\n' +
      '- ' + formatPlainLabelPrefix(labelPlain(paidFull && edited.remainPaidLabel ? 'remainPaidLabel' : 'remainLabel')) + baseVars.remainingamount + '\n' +
      payNotePlain).replace(/\n$/, ''),
    renderEmailBlockPlain(word('rulesOrGuide'), baseVars, null, null),
    button.plain,
    renderEmailBlockPlain(word('footer'), baseVars, null, null),
  ];
  return {
    subject: renderEmailSubject(word('subject'), orderEmailWording(EMAIL_BASE_DEFAULTS.orderDepositVi.subject, payKind), baseVars, null, null),
    htmlBody: htmlBody,
    plainBody: plainParts.filter(Boolean).join('\n\n'),
  };
}
