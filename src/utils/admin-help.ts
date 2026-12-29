/**
 * Nội dung hướng dẫn cho người không rành IT / marketing ở 3 tab quản trị:
 * - Thống kê (insights)
 * - Link KOL / Shopee (promos)
 * - Cài đặt quy tắc (rules)
 *
 * Nguyên tắc:
 * - Mỗi "?" trả lời đủ 3 ý, tối đa 3 câu: đây là gì, số cao hay thấp nghĩa là gì, nên làm gì.
 * - Dịch rõ các từ khó: phễu, tỷ lệ chuyển đổi, UTM, KOL, hoa hồng tạm tính, SEO.
 * - Không lặp lại giải thích có sẵn của máy chủ (18_biz_rules.gs), chỉ bổ sung chỗ khó hiểu.
 */

export interface AdminTipCopy {
  vi: string;
  en: string;
}

export interface HelpJumpTarget {
  labelVi: string;
  labelEn: string;
  tab?: 'insights' | 'promos' | 'rules' | 'marketing' | 'pcsync';
  group?: string;
  rule?: string;
  target?: string;
}

export interface HelpGuideStep {
  vi: string;
  en: string;
  jumps?: HelpJumpTarget[];
}

export interface HelpGuideTask {
  icon: string;
  titleVi: string;
  titleEn: string;
  answerVi?: string;
  answerEn?: string;
  steps: HelpGuideStep[];
}

export type HelpTabId = 'insights' | 'promos' | 'rules';

const escHtml = (v: unknown): string =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const formatVnMoney = (n: number): string =>
  `${Math.max(0, Math.round(Number(n) || 0)).toLocaleString('vi-VN')}đ`;

const formatVnNum = (n: number): string => {
  if (!Number.isFinite(n)) return '0';
  const sign = n < 0 ? '-' : '';
  const abs = Math.abs(n);
  const [i, d] = String(abs).split('.');
  return sign + i.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (d ? `,${d}` : '');
};

const parseLooseNum = (raw: unknown, fallback: number): number => {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : fallback;
  if (raw === null || raw === undefined || raw === '') return fallback;
  let s = String(raw)
    .trim()
    .replace(/\s*(?:vnđ|vnd|đ|₫|%|ngày)\s*$/i, '')
    .replace(/\s+/g, '');
  if (!s) return fallback;
  if (s.includes('.') && s.includes(',')) {
    s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  } else if (s.includes(',')) {
    s = /^\d{1,3}(,\d{3}){2,}$/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.');
  } else if (/^[+-]?[1-9]\d{0,2}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, '');
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : fallback;
};

/**
 * Vẽ nút "?" dùng chung cơ chế click/hover/chống tràn 360px của AdminTooltip.astro
 * cho các khối DOM được tạo bằng JavaScript (bảng, thẻ KOL, thẻ Quy tắc, khung nổi).
 */
export function renderInlineTipHtml(
  tip: AdminTipCopy,
  opts?: { align?: 'center' | 'left' | 'right'; pos?: 'top' | 'bottom' },
): string {
  const align = opts?.align || 'center';
  const pos = opts?.pos || 'top';
  const alignClass =
    align === 'left'
      ? 'left-0 sm:left-0'
      : align === 'right'
        ? 'right-0 sm:right-0'
        : 'left-0 sm:left-1/2 sm:-translate-x-1/2';
  const posClass = pos === 'bottom' ? 'top-full mt-2' : 'bottom-full mb-2';
  return `<span class="admin-tip group relative inline-flex items-center align-middle ml-1" data-admin-tip>` +
    `<button type="button" tabindex="0" aria-label="Hướng dẫn / Help" aria-expanded="false" data-admin-tip-btn ` +
    `class="inline-flex h-4 w-4 shrink-0 cursor-help items-center justify-center rounded-full border border-accent/55 bg-accent/12 text-[10px] font-bold text-accent transition-colors hover:bg-accent hover:text-paper focus:bg-accent focus:text-paper focus:outline-none">?</button>` +
    `<span role="tooltip" data-admin-tip-box ` +
    `class="admin-tip-box pointer-events-none invisible absolute ${posClass} z-[70] w-64 max-w-[84vw] rounded-xl border border-accent/55 bg-paper px-3 py-2 text-left text-[11px] font-normal normal-case tracking-normal leading-relaxed text-ink opacity-0 shadow-2xl transition-all duration-150 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100 sm:w-72 ${alignClass}">` +
    `<span class="lang-vi block">${escHtml(tip.vi)}</span>` +
    `<span class="lang-en block">${escHtml(tip.en)}</span>` +
    `</span></span>`;
}

/** 1. Khung "🧭 Bắt đầu từ đâu?" ở đầu 3 tab */
export const HELP_START_TASKS: Record<HelpTabId, HelpGuideTask[]> = {
  insights: [
    {
      icon: '🔥',
      titleVi: 'Tuần này khách quan tâm mẫu nào?',
      titleEn: 'Which shirts got attention this week?',
      steps: [
        {
          vi: 'Chọn ô 7 ngày ở khung đầu tiên để xem đúng lượt khách của tuần này.',
          en: 'Pick 7 days in the first panel to inspect this week.',
          jumps: [{ labelVi: '↓ Tới chọn 7 ngày', labelEn: '↓ Date range', target: '#an-range-dashboard' }],
        },
        {
          vi: 'Kéo xuống 2 bảng Top mẫu được XEM nhiều nhất và LƯU / LIKE nhiều nhất — mẫu đứng đầu là mẫu khách thích nhất.',
          en: 'Check Top Viewed and Most Liked tables — top items are shopper favorites.',
          jumps: [{ labelVi: '↓ Tới Top mẫu áo', labelEn: '↓ Top designs', target: '#an-top-viewed-box' }],
        },
        {
          vi: 'Mẫu nhiều lượt xem và tim thì đem chụp thêm ảnh hoặc quay video đăng mạng xã hội.',
          en: 'Feature the top viewed and liked shirts in your next posts or short videos.',
        },
      ],
    },
    {
      icon: '🌐',
      titleVi: 'Khách đến từ đâu?',
      titleEn: 'Where do visitors come from?',
      steps: [
        {
          vi: 'Chọn khoảng thời gian muốn xem (7 ngày, 30 ngày hoặc Tháng này).',
          en: 'Pick a time range (7 days, 30 days, or This month).',
        },
        {
          vi: 'Nhìn Bảng Nguồn khách bên phải: thấy ngay Facebook, TikTok, Zalo, Google hay mã KOL nào kéo nhiều khách và nhiều lượt bấm đặt nhất.',
          en: 'Read the Traffic Sources table to see which channel or KOL brings the most visits and purchase clicks.',
          jumps: [{ labelVi: '↓ Tới Bảng nguồn khách', labelEn: '↓ Traffic sources', target: '#an-range-sources-box' }],
        },
        {
          vi: 'Kênh nào đem nhiều ý định mua nhất thì ưu tiên đăng bài đều ở kênh đó.',
          en: 'Focus your regular posting on the channel driving the most purchase intent.',
        },
      ],
    },
    {
      icon: '🔎',
      titleVi: 'Khách tìm gì mà không có?',
      titleEn: 'What did shoppers search without results?',
      steps: [
        {
          vi: 'Mở bảng Từ khóa khách tìm nhiều nhất — các dòng tô màu đỏ là chữ khách gõ mà web chưa ra mẫu.',
          en: 'Check Top Searches — red rows are keywords that returned zero shirts.',
          jumps: [{ labelVi: '↓ Tới Từ khóa tìm thiếu', labelEn: '↓ Unmet searches', target: '#an-top-searches-box' }],
        },
        {
          vi: 'Nếu shop chưa có mẫu đó, đây là gợi ý vẽ mẫu mới dễ bán ngay.',
          en: 'If you do not carry that design yet, treat it as your next product idea.',
        },
        {
          vi: 'Nếu shop đã có áo nhưng đặt tên khác, sang mục Từ đồng nghĩa ở tab Marketing để ghép lại cho khách gõ là ra.',
          en: 'If you already have matching shirts under another name, add a synonym in the Marketing tab.',
          jumps: [{ labelVi: '↗ Mở tab Marketing', labelEn: '↗ Open Marketing', tab: 'marketing', target: '#mk-synonyms-list' }],
        },
      ],
    },
    {
      icon: '📣',
      titleVi: 'Đăng bài Facebook rồi, muốn biết có ai bấm không?',
      titleEn: 'Check if a Facebook post brought clicks',
      steps: [
        {
          vi: 'Xuống cuối tab này tới Công cụ tạo Link đo hiệu quả đăng bài.',
          en: 'Scroll to the Campaign Tracking Link Builder at the bottom.',
          jumps: [{ labelVi: '↓ Tới tạo link đăng bài', labelEn: '↓ Link builder', target: '#an-utm-builder-box' }],
        },
        {
          vi: 'Chọn kênh Facebook, gõ tên ngắn cho bài viết (ví dụ: bai-ao-tet), bấm Chép link rồi dán vào bài đăng Facebook.',
          en: 'Choose Facebook, type a short post name (e.g. tet-tee), click Copy, and paste it into your post.',
        },
        {
          vi: 'Vài hôm sau quay lại Bảng Nguồn khách sẽ thấy đúng dòng facebook / bai-ao-tet báo bao nhiêu lượt vào và bao nhiêu lượt bấm đặt.',
          en: 'A few days later, check Traffic Sources for facebook / tet-tee to see visits and purchase clicks.',
          jumps: [{ labelVi: '↑ Lên Bảng nguồn khách', labelEn: '↑ Traffic sources', target: '#an-range-sources-box' }],
        },
      ],
    },
  ],

  promos: [
    {
      icon: '➕',
      titleVi: 'Thêm một KOL mới và gửi link cho họ',
      titleEn: 'Add a new KOL and send their link',
      steps: [
        {
          vi: 'Bấm nút + Thêm KOL mới ở góc phải khung số 1 bên dưới.',
          en: 'Click + Add KOL in the top-right corner of Section 1 below.',
          jumps: [{ labelVi: '↓ Tới nút Thêm KOL', labelEn: '↓ Add KOL button', target: '#kol-add-btn' }],
        },
        {
          vi: 'Điền Mã KOL gọn không dấu (ví dụ MINHANH), Tên KOL và kênh hoạt động rồi bấm Lưu hồ sơ KOL.',
          en: 'Enter a short KOL code (e.g. MINHANH), name, and channel, then click Save.',
        },
        {
          vi: 'Trên thẻ KOL vừa hiện ra, bấm 💬 Tin nhắn gửi KOL (có sẵn link và ưu đãi cho fan) rồi dán gửi qua Zalo cho họ.',
          en: 'On their new card, click Copy KOL Message (link + fan perk included) and send it via Zalo.',
        },
      ],
    },
    {
      icon: '💰',
      titleVi: 'KOL được trả bao nhiêu, khi nào?',
      titleEn: 'How much and when is a KOL paid?',
      steps: [
        {
          vi: 'Xem ô Hoa hồng trên thẻ từng KOL: Tạm tính (đang chờ qua hạn đổi trả), Đã duyệt (sẵn sàng trả), Đã trả (đã chuyển tiền).',
          en: 'Check each card’s Commission box: Pending (waiting period), Approved (ready to pay), Paid (settled).',
          jumps: [{ labelVi: '↓ Tới danh sách KOL', labelEn: '↓ KOL list', target: '#kol-list-wrap' }],
        },
        {
          vi: 'Sau khi đơn giao xong và qua đủ số ngày chờ duyệt (mặc định 7 ngày), máy tự chuyển sang Đã duyệt lúc 5 giờ sáng.',
          en: 'Once an order is delivered and passes the hold days (default 7), it auto-approves at 5 AM.',
        },
        {
          vi: 'Muốn đổi mức phần trăm chung hoặc ngày chốt trả tiền hằng tháng thì mở tab Cài đặt quy tắc.',
          en: 'To change default commission rates or monthly payout day, jump to Business Rules.',
          jumps: [
            { labelVi: '↗ Nhóm 1. Hoa hồng KOL', labelEn: '↗ Group 1: KOL rates', tab: 'rules', group: 'kol' },
            { labelVi: '↗ Nhóm 6. Kỳ trả tiền', labelEn: '↗ Group 6: Payout cycle', tab: 'rules', group: 'pay' },
          ],
        },
      ],
    },
    {
      icon: '⏸️',
      titleVi: 'Tạm dừng một KOL',
      titleEn: 'Pause a KOL partner',
      steps: [
        {
          vi: 'Gõ tên hoặc mã KOL vào ô tìm kiếm trong Danh sách KOL bên dưới.',
          en: 'Find the partner using the search box in the KOL list below.',
          jumps: [{ labelVi: '↓ Tới ô tìm KOL', labelEn: '↓ KOL search', target: '#kol-search-input' }],
        },
        {
          vi: 'Bấm nút ⏸️ Tạm dừng ở góc phải thẻ — toàn bộ lịch sử đơn cũ vẫn giữ nguyên, không bị mất.',
          en: 'Click Pause on the right of their card — past orders and history stay safely intact.',
        },
        {
          vi: 'Khi nào hợp tác tiếp, bấm ▶️ Chạy lại là link hoạt động ngay.',
          en: 'Whenever you resume partnering, click Resume to reactivate immediately.',
        },
      ],
    },
  ],

  rules: [
    {
      icon: '💸',
      titleVi: 'Đổi phần trăm hoa hồng',
      titleEn: 'Change commission percentage',
      steps: [
        {
          vi: 'Mở Nhóm 1. Hoa hồng KOL và chọn ô Mức % (bấm sẵn nút 5%, 10%, 15%... hoặc gõ số khác).',
          en: 'Open Group 1 (KOL Commission) and pick a preset % or type your own.',
          jumps: [{ labelVi: '↓ Tới ô Mức %', labelEn: '↓ Go to % setting', tab: 'rules', group: 'kol', rule: 'kol.percent' }],
        },
        {
          vi: 'Xem khung Ví dụ tiền thật ngay đầu nhóm 1 — số tiền KOL nhận tự tính lại ngay khi bạn đổi số.',
          en: 'Check the live real-money example at the top of Group 1 to verify the payout.',
        },
        {
          vi: 'Bấm 💾 Lưu thay đổi (đơn cũ vẫn giữ mức cũ, mức mới chỉ áp cho đơn tạo từ bây giờ).',
          en: 'Click Save changes (past orders keep old rates; new rates apply to new orders).',
        },
      ],
    },
    {
      icon: '👑',
      titleVi: 'Đổi mức khách VIP',
      titleEn: 'Adjust VIP customer thresholds',
      steps: [
        {
          vi: 'Mở Nhóm 8. Phân hạng khách.',
          en: 'Open Group 8 (Customer Tiers).',
          jumps: [{ labelVi: '↓ Tới Nhóm 8. Phân hạng', labelEn: '↓ Group 8: VIP tiers', tab: 'rules', group: 'crm' }],
        },
        {
          vi: 'Chỉnh VIP từ mấy đơn, VIP từ tổng chi và chọn chỉ cần đạt 1 trong 2 hay phải đạt cả 2.',
          en: 'Edit minimum orders, total spend, and whether customers need either or both.',
        },
        {
          vi: 'Bấm 💾 Lưu thay đổi ở góc trên hoặc thanh xanh cuối màn hình.',
          en: 'Click Save changes at the top or on the bottom bar.',
        },
      ],
    },
    {
      icon: '🛍️',
      titleVi: 'Bật nút Đặt áo',
      titleEn: 'Turn on the Order Shirt button',
      steps: [
        {
          vi: 'Mở Nhóm 3. Đặt áo trên web.',
          en: 'Open Group 3 (Web Ordering).',
          jumps: [{ labelVi: '↓ Tới Nhóm 3. Đặt áo', labelEn: '↓ Group 3: Web order', tab: 'rules', group: 'book', rule: 'book.enabled' }],
        },
        {
          vi: 'Bấm công tắc Nút Đặt áo nhanh sang Đang Bật, kiểm tra lại Các size và Email nhận báo đơn mới.',
          en: 'Switch Quick Order Button ON and verify Sizes and Notification Emails.',
        },
        {
          vi: 'Bấm 💾 Lưu thay đổi — nút Đặt áo sẽ hiện ngay trên trang khách.',
          en: 'Click Save changes — the order button goes live on the storefront immediately.',
        },
      ],
    },
    {
      icon: '📡',
      titleVi: 'Mã Meta, TikTok, Clarity là gì, có cần không?',
      titleEn: 'What are Meta, TikTok & Clarity IDs — do I need them?',
      answerVi: 'Chưa cần, để trống không sao — web vẫn bán bình thường và Tab Thống kê vẫn đếm đủ lượt khách.',
      answerEn: 'Not needed yet — leaving them blank is completely fine and your store stats still work.',
      steps: [
        {
          vi: 'Meta và TikTok chỉ cần khi shop chạy quảng cáo trả tiền; Clarity dùng để xem lại thao tác bấm của khách.',
          en: 'Meta & TikTok IDs are only for paid ads; Clarity shows heatmaps of where visitors tap.',
        },
        {
          vi: 'Khi nào chạy quảng cáo, mở Nhóm 5. Công cụ quảng cáo, dán riêng dãy mã rồi bật công tắc và bấm Lưu.',
          en: 'When ready to run ads, open Group 5, paste only the ID, toggle ON, and Save.',
          jumps: [{ labelVi: '↓ Tới Nhóm 5. Quảng cáo', labelEn: '↓ Group 5: Ad tools', tab: 'rules', group: 'ads' }],
        },
      ],
    },
  ],
};

/** 2. Câu mở đầu "Nhóm này dùng khi…" cho đủ 10 nhóm trong Tab Cài đặt quy tắc */
export const RULE_GROUP_WHEN_USE: Record<string, AdminTipCopy> = {
  kol: {
    vi: 'Nhóm này dùng khi bạn muốn đặt mức hoa hồng chung, số ngày chờ duyệt và ưu đãi fan cho mọi KOL (KOL nào cần mức riêng thì chỉnh riêng ở tab KOL).',
    en: 'Use this group to set default KOL commission rates, hold days, and fan perks (individual KOL overrides live in the KOL tab).',
  },
  perk: {
    vi: 'Nhóm này dùng khi khách vừa có mã KOL vừa có voucher khảo sát, quà sinh nhật hay Flash Sale — để nhân viên biết có giảm gộp hay chỉ chọn 1 ưu đãi.',
    en: 'Use this group to guide staff when a customer combines a KOL code with survey vouchers, birthday gifts, or Flash Sales.',
  },
  book: {
    vi: 'Nhóm này dùng khi bạn muốn bật hoặc tắt nút Đặt áo trực tiếp trên web, chọn danh sách size, cách giao hàng và nơi nhận báo đơn mới.',
    en: 'Use this group to enable/disable direct web ordering, sizes, delivery options, and new-order alerts.',
  },
  stats: {
    vi: 'Nhóm này dùng khi bạn muốn chỉnh cách web nhớ nguồn khách, bỏ lượt bấm của máy nhân viên và đặt mốc để Tab Thống kê tự nhắc việc cần làm.',
    en: 'Use this group to configure attribution memory, exclude staff devices, and set thresholds for Insights suggestions.',
  },
  ads: {
    vi: 'Nhóm này dùng khi shop bắt đầu chạy quảng cáo trả tiền Facebook (Meta), TikTok hoặc xem bản đồ nhiệt Clarity — chưa chạy thì cứ để trống và tắt không sao.',
    en: 'Use this group only when running paid Meta/TikTok ads or Clarity heatmaps — leaving it blank and OFF is totally fine.',
  },
  pay: {
    vi: 'Nhóm này dùng khi bạn muốn mở trang /kol cho đối tác tự xem doanh số, chọn ngày chốt trả hoa hồng hằng tháng và cách tính thuế (nếu có).',
    en: 'Use this group to control the /kol partner portal, monthly payout cutoff day, minimum payout, and tax withholding.',
  },
  market: {
    vi: 'Nhóm này dùng khi shop bán kèm trên Shopee, TikTok Shop và cần bật nút mua sàn hoặc chọn 1 cách tính đơn sàn cho KOL để tránh trả trùng.',
    en: 'Use this group to toggle Shopee/TikTok Shop buttons and choose one KOL attribution method to avoid double-paying.',
  },
  crm: {
    vi: 'Nhóm này dùng khi bạn muốn đặt mốc số đơn hoặc tổng tiền để máy tự gắn nhãn Khách VIP, Khách ngủ đông (lâu chưa quay lại) và Khách tiềm năng mới.',
    en: 'Use this group to define VIP thresholds, dormant customer days, and hot lead windows.',
  },
  care: {
    vi: 'Nhóm này dùng khi bạn muốn bật email chăm sóc tự động nhắc voucher sắp hết hạn, hỏi thăm sau mua hoặc mời khách cũ quay lại (mặc định tắt).',
    en: 'Use this group to schedule automated care emails (voucher reminders, post-purchase check-ins, win-back — OFF by default).',
  },
  ref: {
    vi: 'Nhóm này dùng khi bạn muốn mở chương trình khách cũ giới thiệu bạn bè để cả hai bên cùng nhận quà ưu đãi.',
    en: 'Use this group to turn on the customer referral program (?ref=) and set rewards for both sides.',
  },
};

/**
 * 3. Giải thích bổ sung CHỈ cho các ô khó hiểu trong Tab Cài đặt quy tắc
 * (không lặp lại câu help có sẵn từ 18_biz_rules.gs; đủ 3 ý, tối đa 3 câu).
 */
export const RULE_EXTRA_TIPS: Record<string, AdminTipCopy> = {
  'kol.type': {
    vi: 'Chọn cách chia tiền cho KOL (người giới thiệu sản phẩm): theo % đơn, cố định mỗi áo, hoặc bán càng nhiều thưởng càng cao (bậc thang). Kiểu % dễ hiểu khi giá áo khác nhau; kiểu tiền mỗi áo giúp bạn biết chắc lời bao nhiêu mỗi chiếc. Mới chạy nên giữ Theo % cho đơn giản.',
    en: 'Choose how KOLs earn: order percentage, flat fee per shirt, or tiered volume bonus. Percentage fits varied prices; per-shirt locks in fixed margin. Start with Percentage for simplicity.',
  },
  'kol.percent': {
    vi: 'Tính trên tiền Thực thu của đơn (sau giảm giá, không gồm tiền ship). Mức cao hút KOL nhiệt tình chia sẻ hơn; mức thấp giữ biên lợi nhuận cho shop. Xem khung Ví dụ tiền thật phía trên để chọn con số vừa túi tiền.',
    en: 'Calculated on net collected revenue (after discounts, excluding shipping). Higher rates attract KOLs; lower rates protect margin. Check the live example above to pick a balanced rate.',
  },
  'kol.perShirt': {
    vi: 'Tiền thưởng cố định cho mỗi chiếc áo khi chọn kiểu Tiền mỗi áo. Mức cao dễ mời KOL bán áo giá trị lớn; mức thấp an toàn cho các mẫu giá mềm. Thử đổi số rồi nhìn khung Ví dụ tiền thật phía trên.',
    en: 'Fixed commission per shirt when Per Shirt mode is active. Higher amounts incentivize volume; lower amounts protect lower-priced tees. Test numbers against the live example above.',
  },
  'kol.tiers': {
    vi: 'Bảng thưởng tăng dần theo số áo KOL bán được trong kỳ. Khoảng cách bậc thấp giúp KOL dễ lên mức thưởng; bậc cao giữ chi phí gọn khi đơn ít. Nhấn + Thêm bậc thang nếu muốn chia thêm mốc thưởng.',
    en: 'Volume bonus tiers based on shirts sold in a period. Lower tier jumps motivate KOLs faster; higher ones keep costs lean. Click Add Tier to customize milestones.',
  },
  'kol.tierMode': {
    vi: 'Quyết định khi KOL lên bậc mới thì chỉ các áo vượt ngưỡng hưởng mức cao, hay toàn bộ áo từ đầu kỳ đều được nâng lên mức cao. Chọn "Tất cả áo" thưởng rất đậm (tốn chi phí hơn); chọn "Chỉ phần vượt" giữ chi phí ổn định. Nên giữ "Chỉ phần vượt" để dễ kiểm soát lời.',
    en: 'Decides whether reaching a higher tier upgrades only extra shirts or all shirts in the period. Upgrading all shirts costs noticeably more; extra-only keeps payouts predictable. Keep extra-only for safer budgeting.',
  },
  'kol.holdDays': {
    vi: 'Trong những ngày này, tiền hiển thị là hoa hồng tạm tính (chưa chuyển khoản ngay); qua hạn máy tự chốt sang Đã duyệt lúc 5h sáng. Đặt cao (14–30 ngày) an toàn khi khách đổi trả; đặt thấp (3–7 ngày) giúp KOL vui vì nhận tiền nhanh. Nên đặt bằng đúng thời hạn đổi trả của shop.',
    en: 'During this window commission stays Pending; once passed it auto-approves at 5 AM. Longer holds protect against returns; shorter holds keep KOLs happy. Match your store return window.',
  },
  'kol.trackDays': {
    vi: 'Số ngày trình duyệt của khách còn nhớ họ đã bấm từ link KOL nào. Đặt dài (30–60 ngày) có lợi cho KOL vì khách suy nghĩ lâu vẫn tính đơn; đặt ngắn (7–14 ngày) chỉ tính khách mua nhanh. Mức 30 ngày là thông dụng và công bằng nhất.',
    en: 'How many days the visitor’s browser remembers a KOL referral link. Longer windows credit slow buyers to KOLs; shorter windows only credit quick buyers. 30 days is the fair standard.',
  },
  'kol.oldCustomer': {
    vi: 'Quy định khi khách từng mua áo tại shop nay bấm lại link KOL để mua tiếp. "Có tính" khuyến khích KOL kéo khách quay lại; "Không tính" chỉ trả tiền khi KOL mang về khách hoàn toàn mới. Chọn "Chỉ tính khi lâu chưa mua" nếu muốn dung hòa cả hai.',
    en: 'Controls commission when an existing customer buys again via a KOL link. Counting it rewards repeat reminders; excluding it pays strictly for new buyers. Use the dormant option to balance both.',
  },
  'kol.conflict': {
    vi: 'Khi một khách bấm link của 2 KOL khác nhau, mục này quyết định ai nhận hoa hồng. Chọn "Mã khách tự gõ" là công bằng nhất khi khách chủ động nhớ tên KOL; nếu khách không gõ mã thì tự tính cho link bấm sau cùng. Giữ mặc định để ít tranh cãi nhất.',
    en: 'Decides who gets credit if a shopper touches multiple KOLs. Customer-typed code honors intent and falls back to last click. Keep the default to avoid disputes.',
  },
  'kol.selfOrder': {
    vi: 'Xử lý khi SĐT đặt hàng trùng với SĐT của chính KOL đó. Chọn "Chỉ cảnh báo" vẫn ghi nhận nhưng báo cho bạn tự kiểm tra; chọn "Không tính hoa hồng" để chặn KOL tự mua ăn chiết khấu. Nếu không tặng suất mua riêng cho KOL, nên chọn "Không tính".',
    en: 'Handles orders where the buyer phone matches the KOL’s own phone. Warn-only flags it for review; Do not pay prevents self-commission. Pick Do not pay if KOLs shouldn’t earn on own orders.',
  },
  'kol.minOrder': {
    vi: 'Giá trị đơn nhỏ nhất để bắt đầu tính hoa hồng (0 là đơn bao nhiêu cũng tính). Đặt cao để tránh tốn phí đối soát cho đơn lẻ quá nhỏ; đặt 0 giúp KOL dễ có đơn đầu tiên. Thường nên để 0 hoặc bằng giá 1 chiếc áo.',
    en: 'Minimum order value required to earn commission (0 = no minimum). Raising it skips tiny orders; 0 helps KOLs get their first payout faster. Keep at 0 or one shirt’s price.',
  },
  'kol.maxPerOrder': {
    vi: 'Mức tiền trần tối đa một KOL nhận được trên một đơn (0 là không giới hạn). Đặt trần giúp đơn đồng phục số lượng lớn không bị đội chi phí hoa hồng; đặt 0 tạo động lực cho KOL kéo đơn sỉ. Cân nhắc đặt trần nếu shop hay có đơn đồng phục lớn.',
    en: 'Maximum commission paid on a single order (0 = uncapped). A cap protects margin on huge bulk orders; 0 motivates KOLs to bring group orders. Set a cap if you handle big uniforms.',
  },
  'kol.shopeeCodeMax': {
    vi: 'Độ dài phần đuôi mã bạn tự đặt trên Shopee (không tính 4 chữ đầu Shopee tự gắn cho shop). Số nhỏ giữ mã gọn dễ nhớ cho khách; số lớn dễ đặt theo tên KOL dài. Giữ đúng giới hạn hiện tại của Shopee (mặc định 5 ký tự).',
    en: 'Max length for your custom Shopee voucher suffix (excluding Shopee’s 4-character shop prefix). Shorter codes are easier to type; longer ones fit full names. Match Shopee’s current limit (default 5).',
  },
  'perk.maxPercent': {
    vi: 'Mức giảm tổng tối đa khi cho phép cộng gộp nhiều ưu đãi (0 là không giới hạn). Đặt mức trần như 20–30% giúp nhân viên không lỡ giảm quá sâu làm lỗ vốn; để 0 là tự quyết theo từng đơn. Nên đặt một mức trần an toàn nếu bạn bật cộng dồn.',
    en: 'Maximum combined discount allowed when stacking perks (0 = no cap). Setting 20–30% protects profit margins; 0 leaves it open. Set a safe ceiling whenever stacking is allowed.',
  },
  'book.enabled': {
    vi: 'Công tắc hiện hoặc ẩn nút Đặt áo nhanh trên trang khách. Bật giúp khách đặt được cả lúc đêm khuya không cần chờ trả lời Zalo; tắt thì mọi khách đều nhắn qua Zalo như cũ. Chỉ nên bật sau khi bạn đã kiểm tra kỹ size và email nhận báo.',
    en: 'Turns the storefront Quick Order button ON or OFF. Turning it ON captures orders 24/7; OFF keeps all inquiries on Zalo. Enable only after checking sizes and alert emails.',
  },
  'book.telegramToken': {
    vi: 'Mã kết nối riêng của Bot Telegram để báo đơn về nhóm chat (để trống hoàn toàn nếu shop chỉ nhận báo qua Email). Ô này luôn được che kín và không gửi ra web. Chỉ dán mã mới khi muốn bật hoặc đổi Bot Telegram.',
    en: 'Secret Telegram Bot token for instant order pings (leave blank if using Email only). Kept hidden and never exposed publicly. Paste only when setting up or rotating your bot.',
  },
  'book.telegramChat': {
    vi: 'Mã phòng chat Telegram nhận tin báo đơn mới (để trống nếu không dùng Telegram). Điền sai mã sẽ không nhận được tin báo. Dùng cùng với Mã Bot Telegram ở ô ngay bên cạnh.',
    en: 'Telegram chat or group ID for order alerts (leave blank if unused). A wrong ID prevents delivery. Pair with the Telegram Bot token next to it.',
  },
  'stats.touchDays': {
    vi: 'Thời gian web nhớ nguồn khách (từ Facebook, TikTok, Google hay link gắn đuôi đo nguồn UTM). Đặt dài giúp ghi nhận đúng công của bài đăng dù vài tuần sau khách mới đặt; đặt ngắn chỉ tính khách đặt liền. Mức 30 ngày phù hợp cho áo in thiết kế.',
    en: 'Days the site remembers a visitor’s source (Facebook, TikTok, Google, or UTM tracking link). Longer memory credits posts when buyers take time; shorter only credits fast buyers. 30 days fits custom apparel well.',
  },
  'stats.excludeStaff': {
    vi: 'Tự bỏ qua lượt xem của các máy đang đăng nhập /admin hoặc /ql. Bật giúp số liệu khách hàng sạch, không bị ảo do nhân viên mở xem mẫu nhiều lần; tắt chỉ dùng khi bạn muốn tự test đếm số. Luôn nên để Bật khi bán hàng thật.',
    en: 'Ignores visits from devices signed into /admin or /ql. Keeping it ON prevents staff browsing from inflating stats; turn OFF only when testing. Keep ON during live operations.',
  },
  'stats.logRows': {
    vi: 'Số dòng lịch sử chi tiết giữ lại trong Sheet 08 (còn bảng cộng dồn theo ngày Sheet 22 vẫn giữ riêng). Đặt quá cao dễ làm file Google Sheet nặng; đặt quá thấp sẽ mất bớt dòng cũ (giảm số này là xóa bớt dòng cũ). Giữ 20.000 dòng là vừa nhẹ vừa đủ tra.',
    en: 'Maximum raw event rows kept in Sheet 08 (daily rollups in Sheet 22 stay separate). Too high slows Sheets; lowering it trims older raw logs. 20,000 rows balances speed and history.',
  },
  'stats.pullMinutes': {
    vi: 'Cứ sau từng này phút, Google Sheet tự kéo số liệu mới từ web về 1 lần. Số nhỏ cập nhật nhanh hơn nhưng tốn lượt chạy của Google; số lớn nhẹ máy hơn. Muốn xem liền lúc vừa đăng bài chỉ cần bấm nút Lấy số liệu ngay ở Tab Thống kê.',
    en: 'How often Google Sheets pulls fresh web stats automatically. Shorter intervals update faster; longer ones save script quota. Use "Pull stats now" in Insights anytime you want instant numbers.',
  },
  'stats.minViews': {
    vi: 'Một mẫu áo phải có ít nhất từng này lượt xem thì Tab Thống kê mới đưa ra lời khuyên "xem nhiều ít đặt". Đặt thấp quá sẽ hay báo nhầm các mẫu mới đăng; đặt cao quá thì lâu mới có nhận xét. Giữ khoảng 30–50 lượt xem là hợp lý.',
    en: 'Minimum views before Insights flags a shirt as "high views, low orders". Too low causes noisy alerts on new uploads; too high delays feedback. 30–50 views works well.',
  },
  'stats.lowIntentPct': {
    vi: 'Tỷ lệ chuyển đổi (số lượt bấm đặt chia cho số lượt xem mẫu) thấp hơn mức này thì máy nhắc bạn xem lại ảnh mẫu. Đặt cao sẽ nhắc nhiều mẫu hơn để bạn tối ưu kỹ; đặt thấp chỉ báo các mẫu thật sự yếu. Mức 2% là mốc khởi đầu dễ theo.',
    en: 'Conversion rate (purchase clicks ÷ design views) below this triggers a review tip. Higher values flag more shirts to optimize; lower values flag only weak performers. 2% is a good starting point.',
  },
  'stats.lowSurveyPct': {
    vi: 'Nếu tỷ lệ khách mở bảng khảo sát rồi chịu bấm gửi thấp hơn mức này, máy sẽ nhắc rút gọn bớt câu hỏi. Đặt cao giúp bảng khảo sát luôn ngắn gọn; đặt thấp sẽ ít hiện nhắc. Giữ 40% để theo dõi độ thân thiện của khảo sát.',
    en: 'Alerts you to shorten the survey if completion rate drops below this percentage. Higher values enforce tighter forms; lower values reduce alerts. 40% is a healthy benchmark.',
  },
  'stats.missPerWeek': {
    vi: 'Khách gõ tìm một từ không có mẫu từ từng này lần mỗi tuần thì máy báo nổi lên ở Tab Thống kê. Đặt thấp giúp bắt sớm ý tưởng mẫu mới; đặt cao chỉ báo nhu cầu thật lớn. Mức 5 lần/tuần giúp bạn không bỏ lỡ mẫu dễ bán.',
    en: 'Weekly unmet search count needed before Insights highlights a missing keyword. Lower values spot trends early; higher values focus on big demand. 5/week is a practical default.',
  },
  'ads.meta': {
    vi: 'Mã theo dõi quảng cáo Facebook / Instagram (Meta Pixel). Chưa chạy quảng cáo thì cứ để trống không sao, web vẫn đếm số bình thường. Khi chạy chỉ dán riêng dãy 10–20 chữ số, không dán cả đoạn code dài.',
    en: 'Facebook/Instagram Ads tracking ID (Meta Pixel). Leave blank if not running ads — store stats still work. Paste only the 10–20 digit ID, never the full script snippet.',
  },
  'ads.metaOn': {
    vi: 'Công tắc bật/tắt gửi lượt xem mẫu và bấm Zalo về tài khoản quảng cáo Facebook (số trên Meta có thể khác nhẹ Tab Thống kê vì cách đếm riêng). Chưa chạy quảng cáo cứ để Tắt cho web nhẹ. Bật khi đã dán đúng Mã Meta và bắt đầu chạy ads.',
    en: 'Turns Meta Pixel event sending ON or OFF (Meta counts may differ slightly from Insights). Keep OFF when not running ads. Turn ON after pasting your Meta ID.',
  },
  'ads.tiktok': {
    vi: 'Mã theo dõi quảng cáo TikTok Ads (TikTok Pixel). Chưa chạy quảng cáo TikTok thì cứ để trống, không ảnh hưởng gì tới web. Khi chạy chỉ dán riêng dãy chữ IN HOA và số, không dán cả đoạn code.',
    en: 'TikTok Ads tracking ID (TikTok Pixel). Leave blank if not running TikTok ads. Paste only the uppercase alphanumeric ID, not the script tag.',
  },
  'ads.tiktokOn': {
    vi: 'Công tắc bật/tắt gửi hành động xem mẫu và đặt áo về TikTok Ads. Chưa chạy quảng cáo cứ để Tắt cho nhẹ trang. Bật lên sau khi dán mã và sẵn sàng chạy chiến dịch.',
    en: 'Turns TikTok Pixel event sending ON or OFF. Keep OFF until you run TikTok ads. Enable once your ID is saved.',
  },
  'ads.clarity': {
    vi: 'Mã Microsoft Clarity giúp xem bản đồ nhiệt chỗ khách hay chạm và cuộn trên web (tự che kín tên, SĐT, địa chỉ). Chưa cần phân tích sâu thì cứ để trống không sao. Dán riêng mã dự án 8–16 ký tự thường và số khi muốn xem.',
    en: 'Microsoft Clarity ID for click/scroll heatmaps (auto-masks names, phones, and addresses). Optional — leave blank if unneeded. Paste only the 8–16 character ID when ready.',
  },
  'ads.clarityOn': {
    vi: 'Công tắc bật/tắt Microsoft Clarity trên trang khách (tuyệt đối không chạy ở trang quản trị). Để Tắt khi chưa dùng để tiết kiệm tải trang. Bật khi cần xem khách có hay bấm nhầm nút nào không.',
    en: 'Turns Microsoft Clarity ON or OFF on customer pages (never runs on admin pages). Keep OFF when unused. Turn ON to inspect customer tap patterns.',
  },
  'pay.day': {
    vi: 'Ngày cố định mỗi tháng để tổng hợp các khoản hoa hồng Đã duyệt và trả cho KOL. Chọn ngày đầu tháng (như mùng 5) dễ đối chiếu gọn cả tháng trước; đổi ô này có hiệu lực từ kỳ kế tiếp. Báo trước cho KOL biết ngày chốt để họ yên tâm.',
    en: 'Monthly cutoff day to tally Approved commissions for payout. Early-month dates (like the 5th) wrap up the prior month cleanly; changes apply next cycle. Share this date with KOLs.',
  },
  'pay.min': {
    vi: 'Số tiền tối thiểu đủ để chuyển khoản trong kỳ (0 là bao nhiêu cũng trả). Đặt 100.000đ–200.000đ giúp đỡ lắt nhắt chuyển khoản nhiều lần nhỏ; tiền chưa đủ sẽ tự cộng dồn sang tháng sau. Đặt 0 nếu muốn chốt sạch từng tháng.',
    en: 'Minimum approved payout per cycle (0 = always pay). Setting 100k–200k avoids tiny transfers while carrying balances forward. Use 0 to clear balances monthly.',
  },
  'pay.taxMode': {
    vi: 'Chọn có tự điền sẵn khoản khấu trừ thuế khi lập phiếu trả tiền cho KOL hay không. Tắt là không trừ; bật thì máy tính sẵn nhưng bạn vẫn sửa tay được từng kỳ. Hỏi kế toán mức áp dụng trước khi bật.',
    en: 'Controls automatic tax withholding pre-fill on KOL payout sheets. Keep OFF unless required; when ON you can still adjust manually. Confirm thresholds with your accountant first.',
  },
  'market.kolMethod': {
    vi: 'Cách tính đơn từ Shopee/TikTok Shop cho KOL để không bị trả tiền hai lần. "Mã giảm giá" tính theo mã Shopee riêng của KOL; "Link Affiliate" là sàn tự trả qua tiếp thị liên kết. Mỗi KOL chỉ nên dùng một cách duy nhất.',
    en: 'How marketplace orders are credited to KOLs to prevent double payouts. Voucher mode tracks the KOL’s Shopee code; Affiliate mode lets the platform pay directly. Pick one method per KOL.',
  },
  'crm.leadDays': {
    vi: 'Lead nóng là khách vừa điền khảo sát, bốc thăm hoặc đặt web nhưng chưa mua xong. Đặt ngắn (7–14 ngày) giúp nhân viên tập trung nhắn lại đúng lúc khách còn đang thích áo; đặt quá dài danh sách sẽ loãng. Giữ 14 ngày để chăm sóc kịp thời.',
    en: 'Hot Leads are recent survey, draw, or web-booking contacts who haven’t bought yet. Shorter windows (7–14 days) keep follow-ups timely; longer windows dilute focus. 14 days is ideal.',
  },
  'crm.sleepDays': {
    vi: 'Khách ngủ đông là người từng mua áo nhưng lâu chưa quay lại. Đặt 60–90 ngày giúp nhắn hỏi thăm vừa đúng dịp khách muốn mua thêm áo mới; đặt quá ngắn dễ làm phiền khách. Giữ 90 ngày là hợp lý cho thời trang.',
    en: 'Dormant customers are past buyers who haven’t returned. 60–90 days catches the right moment to re-engage without spamming. 90 days fits apparel well.',
  },
  'care.dailyCap': {
    vi: 'Giới hạn số email chăm sóc gửi ra mỗi ngày để luôn chừa lượt cho email xác nhận cọc và chúc mừng sinh nhật. Đặt thấp hơn hạn mức gói Resend bên dưới để không bị kẹt thư quan trọng. Giữ khoảng 40 email/ngày khi dùng gói miễn phí 100 email.',
    en: 'Daily cap for automated care emails so deposit and birthday emails never run out of quota. Keep it well below your Resend daily limit. 40/day is safe on the 100/day free tier.',
  },
  'ref.withKol': {
    vi: 'Nếu một đơn vừa có mã bạn giới thiệu vừa có link KOL, máy chỉ thưởng đúng 1 bên để shop không lỗ. Chọn KOL nếu ưu tiên đối tác quảng bá; chọn Bạn giới thiệu nếu ưu tiên khách quen. Giữ cố định 1 lựa chọn để dễ giải thích khi cần.',
    en: 'If an order carries both a referral and a KOL code, only one side is rewarded. Choose KOL to prioritize creators, or Friend to prioritize loyal buyers. Keep one steady policy.',
  },
};

/** 4. Tooltip cho các phần vẽ bằng JS trong Tab Thống kê */
export const INSIGHTS_TIPS: Record<string, AdminTipCopy> = {
  funnelStep1: {
    vi: 'Tổng lượt khách thật mở trang web trong kỳ (đã loại bỏ máy nhân viên và công cụ quét tự động). Số cao nghĩa là nhiều người biết tới shop; số thấp là ít bài đăng kéo khách. Chia sẻ thêm link web lên Facebook, TikTok, Zalo để tăng lượt ghé.',
    en: 'Total real visitor page views (staff and bots excluded). High means strong reach; low means fewer inbound links. Share your store link more often across social channels.',
  },
  funnelStep2: {
    vi: 'Số lượt khách bấm mở xem chi tiết áo — mỗi mẫu chỉ tính tối đa 1 lần xem trong một lượt ghé. Tỷ lệ chuyển đổi cao so với lượt vào là ảnh bìa cuốn hút; thấp là khách lướt qua chưa bấm. Ghim mẫu đẹp và ảnh sắc nét lên đầu trang chủ.',
    en: 'Design detail opens — capped at 1 view per shirt per visit. High rate means eye-catching covers; low means visitors scroll past. Pin your strongest designs to the top.',
  },
  funnelStep3: {
    vi: 'Gộp lượt khách bấm Trái tim lưu mẫu và số lần mở thử áo 3D/AR. Số cao chứng tỏ khách thích thiết kế và chịu xem kỹ; số thấp là khách chỉ xem lướt nhanh. Ưu tiên đăng video các mẫu có nhiều lượt lưu tim và thử 3D.',
    en: 'Combined Heart saves and 3D/AR try-ons. High shows strong design interest; low means quick browsing. Promote the shirts with the highest saves and 3D tries.',
  },
  funnelStep4: {
    vi: 'Gộp lượt bấm nhắn Zalo (tối đa 1 lần mỗi mẫu/lượt ghé), bấm sang Shopee/TikTok, khung nổi và gửi form đặt áo. Số cao là khách muốn mua thật; thấp so với lượt xem mẫu nghĩa là khách còn phân vân giá hoặc chất vải. Ghi rõ chất áo, size và cách đặt dễ thấy hơn.',
    en: 'Combined Zalo clicks (1/design/visit), marketplace clicks, corner promo clicks, and booking submits. High signals real buying intent; low vs views hints at hesitation. Clarify fabric, sizing, and ordering steps.',
  },
  funnelStep5: {
    vi: 'Số đơn mua nhanh tại quầy cộng với đơn đặt đã thanh toán đủ và giao xong trong kỳ. Tỷ lệ chuyển đổi cao so với ý định mua là tư vấn chốt rất tốt; thấp là nhiều khách hỏi rồi dừng. Xem lại tin nhắn Zalo để gỡ điểm khách hay băn khoăn.',
    en: 'Completed counter purchases plus delivered, fully paid orders in this period. High vs intent means strong closing; low means drop-offs during chat. Review Zalo replies to resolve common doubts.',
  },
  revenue: {
    vi: 'Tổng tiền của các đơn đã mua xong tại quầy và đơn đã giao, thu đủ — không cộng tiền cọc của đơn chưa giao. Số tăng đều là kinh doanh ổn định; thấp dù nhiều lượt hỏi là đơn chưa chốt hoặc chưa cập nhật trạng thái xong. Kiểm tra sổ đơn ở tab Khách hàng để bấm hoàn thành đơn đã giao.',
    en: 'Total revenue from completed counter sales and fully paid delivered orders (excludes pending deposits). Steady growth shows healthy sales; low despite high intent means pending or unclosed orders. Update delivered orders in the Customers tab.',
  },
  colSource: {
    vi: 'Kênh đưa khách vào web (Facebook, TikTok, Google, link KOL `kol:MÃ`, link gắn đuôi đo nguồn UTM, hoặc `direct` là tự gõ/mở trực tiếp). Càng nhiều dòng rõ tên càng dễ biết bài nào hiệu quả; toàn `direct` là chưa dùng link đo nguồn. Dùng công cụ tạo link ở cuối tab cho mỗi bài đăng mới.',
    en: 'Where visitors came from (social, Google, KOL `kol:CODE`, UTM links, or `direct`). Named sources show which posts work; mostly `direct` means links lack tracking tags. Use the Link Builder below for new posts.',
  },
  colVisits: {
    vi: 'Số lượt khách mở trang đến từ nguồn đó trong khoảng ngày đang chọn. Số cao là bài đăng đang kéo được nhiều người bấm; số thấp là ít người thấy link. Đặt link ở vị trí dễ bấm nhất trong bài viết hoặc tiểu sử trang.',
    en: 'Page views brought in by that source during the selected period. High means strong traffic; low means low click-through. Place links prominently in captions or bios.',
  },
  colIntent: {
    vi: 'Số lượt bấm nhắn Zalo, sang sàn, khung nổi hoặc gửi đặt áo của khách từ nguồn đó, kèm tỷ lệ chuyển đổi (%). Tỷ lệ cao là nguồn kéo đúng khách muốn mua; thấp là khách chỉ vào xem cho biết. Tập trung công sức đăng bài vào nguồn có tỷ lệ cao nhất.',
    en: 'Purchase-intent clicks from that source with conversion %. High % means quality buyers; low % means casual browsers. Double down on sources with the best conversion %.',
  },
  changeThreshold: {
    vi: 'Nhảy thẳng sang tab Cài đặt quy tắc đúng ô ngưỡng của gợi ý này. Hạ ngưỡng để máy nhắc sớm hơn; nâng ngưỡng để chỉ nhắc khi số liệu thật rõ. Chỉnh xong bấm Lưu thì gợi ý tự tính lại ngay.',
    en: 'Jumps straight to this suggestion’s threshold in Business Rules. Lower it for earlier alerts; raise it for stricter alerts. Save to recalculate suggestions.',
  },
  areaCard: {
    vi: 'Số lượt ghé khu vực này trên website (mỗi lượt khách ghé chỉ tính 1 lần cho mỗi khu vực). Khu vực cao là nơi khách dừng lại nhiều nhất; thấp là ít khách mở tới. Đặt nút dẫn rõ hơn nếu muốn khách ghé thêm khu vực đang thấp.',
    en: 'Unique visits to this storefront section (1 per visit per area). Higher shows where shoppers spend attention; lower may need clearer navigation links.',
  },
  menuClickCol: {
    vi: 'Tổng số lần khách bấm vào mục menu này (tích lũy lâu dài ở Sheet 14). Số cao chứng tỏ phong cách này được khách tìm xem nhiều; số 0 là chưa ai bấm. Ưu tiên ra thêm mẫu mới cho các dòng nhiều click.',
    en: 'Total all-time clicks on this menu item (Sheet 14). High means strong shopper interest; 0 means unexplored. Prioritize new designs for top-clicked rows.',
  },
  menuPctCol: {
    vi: 'Phần trăm lượt bấm của mục này so với toàn bộ bảng menu. Tỷ lệ cao là phong cách chủ lực của shop; thấp là phong cách ngách. Dựa vào tỷ lệ này để chia ngân sách ra mẫu mới hợp lý.',
    en: 'Share of clicks within this menu table. High % marks your core style; low % marks niche tastes. Use this ratio to plan new design drops.',
  },
};

/** 5. Tooltip cho các thành phần vẽ bằng JS trong Tab KOL (admin-kol.ts) */
export const KOL_TIPS: Record<string, AdminTipCopy> = {
  clicks: {
    vi: 'Số lần khách bấm vào đường link /r/<mã> của riêng KOL này (và 30 ngày gần nhất). Cao là bài đăng của KOL thu hút người bấm; thấp là KOL ít đăng hoặc link khó thấy. Nhắc KOL ghim link lên đầu bình luận hoặc trang cá nhân.',
    en: 'Total and 30-day clicks on this KOL’s /r/<code> link. High means engaging posts; low means low visibility. Ask the KOL to pin the link in comments or bio.',
  },
  orders: {
    vi: 'Số đơn hợp lệ của KOL này tính trên 500 đơn gần nhất (đã bỏ đơn Đã hủy và Chờ xác nhận). Cao là KOL kéo đúng khách mua; thấp dù nhiều click là khách vào xem chưa chốt. Gợi ý KOL giới thiệu mẫu đang hot hoặc nhắc rõ ưu đãi fan.',
    en: 'Valid orders for this KOL in the latest 500 orders (excluding Canceled & Pending). High means strong conversion; low vs clicks means shoppers hesitate. Share top-selling tees and fan perks with the KOL.',
  },
  commission: {
    vi: 'Tiền hoa hồng chia 3 trạng thái: Tạm tính (đơn mới xong đang chờ qua số ngày đổi trả), Đã duyệt (đã chốt lúc 5h sáng, sẵn sàng trả) và Đã trả. Số Đã duyệt là tiền shop cần chuyển kỳ tới. Đối chiếu số Đã duyệt vào ngày chốt kỳ hằng tháng.',
    en: 'Commission split into Pending (in return hold window), Approved (auto-locked at 5 AM, ready to pay), and Paid. Approved shows what you owe next payout. Settle Approved balances on your monthly cutoff day.',
  },
  perkContact: {
    vi: 'Ưu đãi hiển thị cho fan khi vào từ link KOL kèm SĐT, ngân hàng và ghi chú nội bộ (chỉ shop thấy). Ưu đãi hấp dẫn giúp fan dễ bấm mua hơn; để trống thì tự dùng ưu đãi chung. Kiểm tra đúng số tài khoản trước khi chuyển tiền.',
    en: 'Fan perk shown on the storefront plus private phone, bank, and notes (staff-only). Clear perks boost orders; blank uses the store default. Verify bank details before paying.',
  },
  edit: {
    vi: 'Mở khung sửa thông tin, mức hoa hồng riêng, mã Shopee hoặc hạn chạy của KOL này. Mã KOL được khóa để không làm mất lịch sử đơn cũ. Sửa xong nhớ bấm Lưu hồ sơ KOL.',
    en: 'Edit this KOL’s profile, custom rates, Shopee code, or expiry. The KOL code stays locked to protect order history. Click Save when done.',
  },
  toggle: {
    vi: 'Tạm dừng hoặc cho chạy lại KOL mà không xóa lịch sử đơn cũ. Đang tạm dừng thì link không tính ưu đãi và đơn mới cho KOL nữa. Dùng khi kết thúc đợt hợp tác hoặc cần tạm ngưng.',
    en: 'Pause or resume a KOL without deleting order history. While paused, new referrals won’t credit this KOL. Use when pausing a campaign.',
  },
  copyLink: {
    vi: 'Chép đường link chung https://itsme.style/r/<mã> đưa khách về trang chủ kèm ưu đãi của KOL. Khách bấm link này sẽ được tự động nhớ trong số ngày cài ở Quy tắc. Dán gửi KOL gắn lên bio hoặc bình luận.',
    en: 'Copies https://itsme.style/r/<code> pointing to the homepage with this KOL’s perk. Visitors are tracked automatically for your configured days. Send to the KOL for their bio or captions.',
  },
  copyDesign: {
    vi: 'Chép link dẫn thẳng vào đúng mẫu áo bạn gõ ở ô "Mã áo gắn link" phía trên. Khách xem video mẫu nào bấm vào thấy ngay áo đó nên dễ đặt hơn link trang chủ. Gõ mã áo (vd: 51) vào ô phía trên rồi bấm nút này.',
    en: 'Copies a link straight to the shirt code typed in the "Shirt code" box above. Direct product links convert better than homepage links. Type a shirt code (e.g. 51) first, then click.',
  },
  copyCode: {
    vi: 'Chép riêng mã chữ ngắn của KOL để khách đọc hoặc nhắn cho shop khi đặt áo. Dùng khi khách xem trên máy khác không bấm link được. Gửi kèm cho KOL nhắc fan đọc mã này để nhận ưu đãi.',
    en: 'Copies the short KOL code for fans to mention or type when ordering. Helpful when buyers don’t click the link directly. Ask the KOL to mention it in their posts.',
  },
  copyShopee: {
    vi: 'Chép mã giảm giá Shopee riêng đã gắn cho KOL này. Giúp shop nhận ra đơn trên Shopee thuộc về đúng KOL. Gửi cho KOL đăng kèm link sản phẩm Shopee.',
    en: 'Copies the dedicated Shopee voucher code linked to this KOL. Helps attribute Shopee orders accurately. Share with the KOL for Shopee posts.',
  },
  reportLink: {
    vi: 'Tạo và chép đường link riêng (/kol) để KOL tự xem lượt bấm, số đơn và hoa hồng của chính họ (ẩn sạch SĐT và tên khách). Tạo link mới sẽ hủy link cũ ngay để bảo mật. Chỉ gửi riêng link này cho đúng KOL đó.',
    en: 'Generates a private /kol report link so the KOL sees only their own clicks, orders, and commission (buyer info hidden). Creating a new link revokes the old one. Send privately to the KOL.',
  },
  copyMsg: {
    vi: 'Chép sẵn một tin nhắn lịch sự có đủ tên KOL, link giới thiệu, mã ưu đãi và quyền lợi cho fan. Tiết kiệm thời gian khỏi phải gõ lại từng dòng cho từng người. Bấm xong dán thẳng vào Zalo gửi KOL.',
    en: 'Copies a ready-to-send welcome message with the KOL’s name, link, code, and fan perk. Saves typing repetitive instructions. Paste directly into Zalo.',
  },
};

/** 6. Tooltip cho thẻ Khung ảnh/video nổi góc web (Sheet 07 trong AdminDashboard.astro) */
export const PROMO_CARD_TIPS: Record<string, AdminTipCopy> = {
  enabled: {
    vi: 'Bật hoặc tắt hiển thị thẻ nổi này trên trang khách. Chỉ khi bật kèm có ảnh/video, link đích và đúng ngày thì thẻ mới hiện. Tắt khi hết đợt khuyến mãi để khỏi rối màn hình khách.',
    en: 'Show or hide this floating card on the store. Requires media, a target link, and valid schedule to appear. Uncheck when the promo ends.',
  },
  views: {
    vi: 'Số lần khung nổi này đã hiện ra trước mắt khách trên website. Số cao là nhiều khách đã nhìn thấy; số 0 là thẻ đang tắt hoặc ngoài lịch chạy. Nếu lượt hiện cao mà lượt bấm thấp, hãy đổi ảnh nổi bật hơn.',
    en: 'How many times this floating card appeared to visitors. High means good visibility; 0 means it is off or outside schedule. Refresh the visual if views are high but clicks are low.',
  },
  clicks: {
    vi: 'Số lần khách bấm vào khung nổi để mở link Shopee, TikTok hoặc ưu đãi. Số cao nghĩa là ưu đãi đúng ý khách; số thấp là tiêu đề hoặc ảnh chưa đủ hấp dẫn. Thử đổi câu mời ngắn gọn, nêu rõ mức giảm.',
    en: 'Total clicks opening your Shopee, TikTok, or promo link. High means strong appeal; low means the hook needs work. Try a clearer discount headline.',
  },
  ctr: {
    vi: 'Tỷ lệ chuyển đổi (số lượt bấm chia cho số lượt hiện). Tỷ lệ càng cao thì khung nổi càng hiệu quả; dưới 1% là khách lướt qua ít để ý. Đổi ảnh rõ đẹp hơn hoặc chuyển vị trí góc màn hình để thử tăng tỷ lệ.',
    en: 'Click-through conversion rate (clicks ÷ views). Higher means a stronger card; under 1% means visitors ignore it. Test a sharper image or different corner position.',
  },
  upload: {
    vi: 'Tải 1 ảnh hoặc video ngắn (dưới 6MB) từ máy để điền thẳng vào thẻ này. Ảnh rõ nét, ít chữ giúp khách bấm nhiều hơn. Tải xong dán link đích rồi bấm Lưu ở cuối khung.',
    en: 'Upload one image or short video (<6MB) straight into this card. Clean, bold visuals earn more clicks. Paste the destination link and Save below.',
  },
  del: {
    vi: 'Bỏ thẻ khung nổi này khỏi danh sách trên màn hình. Chỉ xóa thật trên Google Sheet sau khi bạn bấm Lưu tất cả ở cuối khung. Nếu chỉ muốn tạm ngưng nên bỏ tích Hiển thị nổi thay vì xóa.',
    en: 'Removes this card from the list (only saved to Sheet after clicking Save All). Uncheck Show instead of deleting if you may reuse it later.',
  },
  title: {
    vi: 'Dòng chữ ngắn hiện ngay dưới ảnh/video trên khung nổi của website. Ngắn gọn, có lợi ích rõ (ví dụ "Giảm 40% trên Shopee") giúp khách bấm nhiều hơn; dài quá dễ bị cắt chữ trên điện thoại. Viết gọn trong 1 dòng ngắn.',
    en: 'Short headline shown under the card image/video. Concise benefit-focused copy earns more clicks; long text wraps awkwardly on phones. Keep it to one short line.',
  },
  badge: {
    vi: 'Nhãn nhỏ nổi màu ở góc ảnh để khách nhận ra ngay kênh (gõ Shopee ra cam, TikTok ra đen-hồng, KOL ra tím, Hot/Sale ra đỏ). Nhãn rõ giúp khung nổi bắt mắt hơn. Gõ 1–2 chữ ngắn gọn.',
    en: 'Colored corner tag (Shopee = orange, TikTok = pink-dark, KOL = purple, Hot/Sale = red). Makes the card stand out quickly. Keep to 1–2 short words.',
  },
  partner: {
    vi: 'Tên KOL hoặc tên gian hàng để ghi chú đối chiếu hiệu quả. Ghi rõ giúp sau này dễ lọc xem khung của ai kéo nhiều bấm nhất. Để trống cũng không ảnh hưởng hiển thị.',
    en: 'Partner or store label for tracking performance. Clear names make later review easier. Optional for display.',
  },
  media: {
    vi: 'Đường link ảnh hoặc video của khung nổi (tự điền khi bấm Tải ảnh/video hoặc Quét Drive). Không có ảnh/video thì khung sẽ không hiện ra web. Có thể dán cả link chia sẻ Google Drive.',
    en: 'Image or video URL (auto-filled on upload or Drive scan). Cards without media will not appear live. Google Drive share links also work.',
  },
  target: {
    vi: 'Đường link mở ra khi khách bấm vào khung nổi (link Shopee, TikTok Shop hoặc trang ưu đãi). Thiếu ô này khung sẽ không hiện trên web. Mở thử link một lần để chắc không bị lỗi trang.',
    en: 'Destination URL opened on click (Shopee, TikTok, or promo page). Required for the card to go live. Test the link once before saving.',
  },
  type: {
    vi: 'Chọn Ảnh tĩnh (nhẹ, mở nhanh) hoặc Video ngắn tự phát không tiếng (bắt mắt hơn nhưng tải nặng hơn). Ảnh hợp với banner ưu đãi; video hợp với quay dáng áo. Chọn đúng loại file bạn vừa tải lên.',
    en: 'Choose static Image (fast load) or muted auto-play Video (eye-catching). Images fit promo banners; videos fit try-on clips. Match the uploaded file type.',
  },
  mode: {
    vi: 'Khung cửa sổ nhỏ hiện rõ cả ảnh/video; Icon bong bóng chỉ hiện 1 nút tròn nhỏ cho đỡ che màn hình. Cửa sổ dễ hút bấm hơn; bong bóng gọn hơn trên màn hình nhỏ. Nên dùng Khung cửa sổ nhỏ cho ưu đãi chính.',
    en: 'Mini window shows full media; Bubble shows a compact round icon. Windows get more clicks; bubbles save screen space. Use Mini window for main promos.',
  },
  position: {
    vi: 'Chọn đặt khung nổi ở góc trái (trên nút Khảo sát) hay góc phải (trên nút Bốc thăm). Nếu bật nhiều thẻ, nên chia đều trái/phải để đỡ chồng chéo. Chọn bên thoáng mắt nhất.',
    en: 'Place at bottom-left (above Survey) or bottom-right (above Lucky Draw). Split left/right if running multiple cards. Pick the less crowded side.',
  },
  kind: {
    vi: 'Nhãn nhỏ phân biệt thẻ của shop (sản phẩm/ưu đãi ITSME) hay của Đối tác (KOL / tiếp thị liên kết). Giúp khách hiểu rõ đang bấm vào chương trình nào. Chọn đúng mục đích của thẻ.',
    en: 'Label distinguishing Store promos from Partner/KOL links. Keeps messaging clear for visitors. Pick whichever matches the offer.',
  },
  startDate: {
    vi: 'Ngày bắt đầu tự hiện khung nổi (theo giờ Việt Nam); để trống là hiện ngay. Đặt sẵn ngày giúp bạn chuẩn bị trước đợt sale mà không cần canh giờ bật. Để trống nếu chạy liên tục.',
    en: 'Start date (Vietnam time); leave blank to show immediately. Schedule promos ahead without manual toggling. Leave empty for always-on.',
  },
  endDate: {
    vi: 'Ngày cuối cùng khung nổi còn hiện (hết ngày này tự ẩn); để trống là không hết hạn. Giúp ưu đãi hết hạn không còn hiện làm khách hiểu nhầm. Nên điền ngày kết thúc cho các đợt Flash Sale.',
    en: 'Last active day (auto-hides afterward); leave blank for no expiry. Prevents expired promos from confusing shoppers. Set an end date for time-limited sales.',
  },
  note: {
    vi: 'Ghi chú riêng cho chủ shop xem (ví dụ "Chạy tới cuối tháng"), khách bên ngoài không bao giờ thấy. Ghi rõ thỏa thuận để dễ nhớ khi kiểm tra lại. Có thể để trống.',
    en: 'Internal owner note (e.g. "Runs until month end"), never shown to customers. Helpful for remembering partner terms. Optional.',
  },
  pages: {
    vi: 'Chọn khung nổi chỉ hiện ở những trang nào; bỏ trống cả 4 ô nghĩa là hiện ở mọi trang. Giới hạn đúng trang giúp khách xem chi tiết áo đỡ bị rối mắt. Bỏ trống nếu muốn hiện toàn web.',
    en: 'Limit which pages show this card; leaving all 4 unchecked shows it everywhere. Limiting keeps product pages cleaner. Leave unchecked for site-wide display.',
  },
};

/**
 * 7. Tính ví dụ tiền thật cho Nhóm 1 (Hoa hồng KOL) từ đúng các con số đang cài / đang sửa.
 * Khớp logic computeKolCommission_ ở 20_kol_commission.gs.
 */
export interface KolExampleInput {
  type: unknown;
  percent: unknown;
  perShirt: unknown;
  tiers: unknown;
  tierMode?: unknown;
  minOrder: unknown;
  maxPerOrder: unknown;
  holdDays: unknown;
}

export interface KolExampleOutput {
  headline: string;
  detail: string;
}

export function buildKolCommissionExample(input: KolExampleInput): KolExampleOutput {
  const type = String(input.type || 'Theo %').trim() || 'Theo %';
  const pct = Math.max(0, parseLooseNum(input.percent, 10));
  const perShirt = Math.max(0, Math.round(parseLooseNum(input.perShirt, 35000)));
  const minOrder = Math.max(0, Math.round(parseLooseNum(input.minOrder, 0)));
  const maxPerOrder = Math.max(0, Math.round(parseLooseNum(input.maxPerOrder, 0)));
  const holdDays = Math.max(0, Math.round(parseLooseNum(input.holdDays, 7)));

  const baseOrder = 500000;
  const baseShirts = 2;
  const holdText =
    holdDays === 0
      ? 'Đơn giao xong là duyệt hoa hồng ngay.'
      : `Tiền ở mức hoa hồng tạm tính trong ${formatVnNum(holdDays)} ngày sau khi giao xong, rồi tự chuyển sang Đã duyệt lúc 5h sáng.`;

  const applyCap = (raw: number): { amount: number; capped: boolean } => {
    const rounded = Math.max(0, Math.round(raw));
    if (maxPerOrder > 0 && rounded > maxPerOrder) {
      return { amount: maxPerOrder, capped: true };
    }
    return { amount: rounded, capped: false };
  };

  if (type === 'Tiền mỗi áo') {
    if (minOrder > baseOrder) {
      const sampleOrder = Math.max(minOrder, 500000);
      const sampleShirts = Math.max(2, Math.round(sampleOrder / 250000));
      const { amount, capped } = applyCap(sampleShirts * perShirt);
      return {
        headline: `Đơn ${formatVnMoney(baseOrder)} chưa đạt mức tối thiểu ${formatVnMoney(minOrder)} nên KOL nhận 0đ. Với đơn ${sampleShirts} áo (${formatVnMoney(sampleOrder)}), mức ${formatVnMoney(perShirt)}/áo, KOL nhận ${formatVnMoney(amount)}.`,
        detail: `${capped ? `Đã chạm trần tối đa ${formatVnMoney(maxPerOrder)}/đơn. ` : ''}${holdText}`,
      };
    }
    const { amount, capped } = applyCap(baseShirts * perShirt);
    return {
      headline: `Đơn ${baseShirts} áo (${formatVnMoney(baseOrder)}), mức ${formatVnMoney(perShirt)}/áo, KOL nhận ${formatVnMoney(amount)}.`,
      detail: `${capped ? `Đã chạm trần tối đa ${formatVnMoney(maxPerOrder)}/đơn. ` : ''}${holdText}`,
    };
  }

  if (type === 'Bậc thang') {
    const rawTiers = Array.isArray(input.tiers) ? input.tiers : [];
    const tiers = rawTiers
      .map((t: any) => ({
        from: Math.max(1, Math.round(parseLooseNum(t?.from, 1))),
        mode: (t?.mode === 'money' ? 'money' : 'percent') as 'percent' | 'money',
        value: Math.max(0, parseLooseNum(t?.value, 10)),
      }))
      .sort((a, b) => a.from - b.from);

    if (tiers.length === 0) {
      return {
        headline: 'Chưa có bậc thang nào — hãy thêm ít nhất 1 dòng ở Bảng bậc thang bên dưới để tính ví dụ.',
        detail: holdText,
      };
    }

    const first = tiers[0];
    const calcTier = (t: { mode: 'percent' | 'money'; value: number }, orderAmt: number, shirts: number) => {
      const raw = t.mode === 'money' ? shirts * t.value : (orderAmt * t.value) / 100;
      return applyCap(raw);
    };
    const rateLabel = (t: { mode: 'percent' | 'money'; value: number }) =>
      t.mode === 'money' ? `${formatVnMoney(t.value)}/áo` : `${formatVnNum(t.value)}%`;

    const orderToShow = minOrder > baseOrder ? minOrder : baseOrder;
    const shirtsToShow = minOrder > baseOrder ? Math.max(2, Math.round(minOrder / 250000)) : baseShirts;
    const res1 = calcTier(first, orderToShow, shirtsToShow);
    const second = tiers.length > 1 ? tiers[1] : null;
    const res2 = second ? calcTier(second, orderToShow, shirtsToShow) : null;

    const minPrefix =
      minOrder > baseOrder
        ? `Đơn ${formatVnMoney(baseOrder)} dưới mức tối thiểu ${formatVnMoney(minOrder)} (nhận 0đ). Với đơn ${formatVnMoney(orderToShow)} (${shirtsToShow} áo): `
        : `Đơn ${formatVnMoney(baseOrder)} (${baseShirts} áo): `;

    const headline = second && res2
      ? `${minPrefix}ở bậc đầu (từ áo thứ ${formatVnNum(first.from)}, mức ${rateLabel(first)}) KOL nhận ${formatVnMoney(res1.amount)}; lên bậc kế (từ áo thứ ${formatVnNum(second.from)}, mức ${rateLabel(second)}) nhận ${formatVnMoney(res2.amount)}.`
      : `${minPrefix}bậc từ áo thứ ${formatVnNum(first.from)} (mức ${rateLabel(first)}), KOL nhận ${formatVnMoney(res1.amount)}.`;

    const modeNote = String(input.tierMode || '').startsWith('Tất cả')
      ? 'Đang chọn: khi lên bậc, tất cả áo trong kỳ hưởng mức mới. '
      : 'Đang chọn: khi lên bậc, chỉ phần áo vượt ngưỡng hưởng mức mới. ';
    return {
      headline,
      detail: `${res1.capped || res2?.capped ? `Áp trần tối đa ${formatVnMoney(maxPerOrder)}/đơn. ` : ''}${modeNote}${holdText}`,
    };
  }

  // Mặc định: Theo %
  if (minOrder > baseOrder) {
    const { amount, capped } = applyCap((minOrder * pct) / 100);
    return {
      headline: `Đơn ${formatVnMoney(baseOrder)} chưa đạt mức tối thiểu ${formatVnMoney(minOrder)} nên KOL nhận 0đ. Với đơn ${formatVnMoney(minOrder)}, mức ${formatVnNum(pct)}%, KOL nhận ${formatVnMoney(amount)}.`,
      detail: `${capped ? `Đã chạm trần tối đa ${formatVnMoney(maxPerOrder)}/đơn. ` : ''}${holdText}`,
    };
  }
  const { amount, capped } = applyCap((baseOrder * pct) / 100);
  return {
    headline: `Đơn ${formatVnMoney(baseOrder)}, mức ${formatVnNum(pct)}%, KOL nhận ${formatVnMoney(amount)}.`,
    detail: `${capped ? `Đã chạm trần tối đa ${formatVnMoney(maxPerOrder)}/đơn. ` : ''}${holdText}`,
  };
}
