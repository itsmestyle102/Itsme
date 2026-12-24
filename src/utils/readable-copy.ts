/**
 * Formats Vietnamese / English marketing & UI copy into clean, grammatically natural lines:
 * - Breaks lines strictly AFTER a complete sentence or grammatical clause separator (" – ", " — ", " + ")
 * - Protects Vietnamese compound words (từ ghép 2–3 âm tiết), phone numbers, addresses, prices,
 *   and trailing short words with non-breaking spaces (&nbsp;) so CSS wrapping NEVER cuts a
 *   Vietnamese compound word in half (e.g., "trải / nghiệm", "hỗ / trợ", "tháng / sinh nhật",
 *   "Rinh / ngay", "chưa có / nhu cầu", "80 Bà / Triệu").
 */

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Common Vietnamese multi-syllable compound words & tight semantic phrases that MUST NEVER
 * be split across two lines in popups, forms, headers, buttons, or tables.
 * Ordered longer-first so 3-word phrases glue before 2-word substrings.
 */
const VN_PROTECTED_PHRASES: string[] = [
  // Addresses, brands, campaigns, time
  '80 Bà Triệu',
  '80 Ba Trieu',
  'TP. Huế',
  'Hue City',
  'ITSME 80 Bà Triệu',
  'tại ITSME',
  'cửa hàng ITSME',
  'tháng sinh nhật',
  'ngày sinh nhật',
  'ưu đãi tháng sinh nhật',
  'Thứ 6 hàng tuần',
  'hàng tuần',
  'trong ngày',
  '30 giây',
  '1 chạm',
  // Offers, gifts, lucky draw
  'bộ quà bí mật',
  'Bộ 2 món quà bí mật',
  '2 món quà bí mật',
  'món quà bí mật',
  'quà bí mật',
  'quà tặng',
  'sử dụng quà tặng',
  'thời hạn sử dụng',
  'hạn sử dụng',
  'giá trị sử dụng',
  'bí mật',
  'phần quà',
  'bộ quà',
  'nhận quà',
  'trao quà',
  'rinh ngay',
  'đặc quyền',
  'ưu đãi',
  'miễn phí',
  'hoàn toàn miễn phí',
  'giảm giá',
  'bốc thăm',
  'trúng quà',
  'trúng thưởng',
  'trúng giải',
  'dự thưởng',
  'mã dự thưởng',
  'mã khách hàng',
  'mã số dự thưởng',
  'khách hàng',
  'khách tham gia',
  'tham gia',
  'chương trình',
  'chiến dịch',
  'khai trương',
  'kết quả',
  'đối chiếu',
  'xác nhận',
  'thông báo',
  'chính thức',
  'hiệu lực',
  'thời hạn',
  'nhận thưởng',
  'nhận giải',
  'địa điểm',
  // Product / survey / DTG vocabulary (especially the exact phrases from customer popups!)
  'trải nghiệm',
  'chất vải',
  'mẫu in DTG',
  'mẫu in',
  'in DTG',
  'in áo',
  'áo quần',
  'áo thun',
  'áo đôi',
  'áo lớp',
  'đồng phục',
  'dấu ấn cá nhân',
  'dấu ấn',
  'cá nhân',
  'cá tính',
  'hỗ trợ',
  'thiết kế',
  'giá cả',
  'thị trường',
  'trên thị trường',
  'chưa có nhu cầu',
  'có nhu cầu',
  'nhu cầu',
  'rất thích',
  'rất ưng ý',
  'ưng ý',
  'chỉnh sửa',
  'theo yêu cầu',
  'ý tưởng',
  'kỷ niệm',
  'yêu thích',
  'sắc nét',
  'màu sắc',
  'mềm mịn',
  'bền màu',
  'lấy nhanh',
  'tư vấn',
  'báo giá',
  'khảo sát',
  'thao tác',
  'tự động',
  'kích hoạt',
  'đăng ký',
  'số điện thoại',
  'điện thoại',
  'địa chỉ',
  'không bắt buộc',
  'bắt buộc',
  'trực tiếp',
  'áp dụng',
  'liên hệ',
  'cửa hàng',
  'nhắn Zalo',
  'nhận ngay',
  'xem ngay',
  'đến ngay',
  'ghé ngay',
  'chúc mừng',
  'may mắn',
  'cảm ơn',
  'vui lòng',
  'giây lát',
  'đội ngũ',
  'con người bạn',
  'tổng hóa đơn',
  'hóa đơn',
  'đơn hàng riêng biệt',
  'đơn hàng',
  'riêng biệt',
  'khuyến mãi',
  'nhân viên',
  'hạn quy đổi',
  'quy đổi',
  'thời hạn quy đổi',
  'giá trị quy đổi',
  'ngày bắt đầu',
  'ngày hết hạn',
  'hết hạn',
  'ngày cuối',
  'đếm ngược',
  'hôm nay',
  'tiếp nối',
  'cổ đại',
  'giả tưởng',
  'khám phá',
  // Print studio
  'tự thiết kế',
  'hình in ấn',
  'hình in',
  'áo phôi',
  'phôi áo',
  'đổi màu',
  'màu vải',
  'màu áo',
  'mặt trước',
  'lưng áo',
  'tay áo',
  'ảnh áo',
  'tay dài',
  'cổ tròn',
  'bo gấu',
  'túi trước',
  'gọn gàng',
  'hàng ngày',
  'lịch sự',
  'kho mẫu',
  'quay lại',
  'nâng cấp',
];

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const VN_PHRASE_REGEXES: Array<{ re: RegExp; glue: (match: string) => string }> =
  VN_PROTECTED_PHRASES.map((phrase) => ({
    // Case-insensitive match respecting word boundaries around Unicode letters/digits
    re: new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegex(phrase).replace(/\s+/g, '\\s+')}(?![\\p{L}\\p{N}])`, 'giu'),
    glue: (m: string) => m.replace(/\s+/g, '&nbsp;'),
  }));

/**
 * Splits a block of prose into natural complete-thought lines without breaking
 * abbreviations ("TP. Huế", "vd.", "Tp."), URLs ("itsme.style"), or numbers ("10.000.000đ").
 */
export function splitReadableSentences(raw: string): string[] {
  const normalized = String(raw || '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
  if (!normalized) return [];

  // Protect common Vietnamese/English abbreviations & domain/price dots before splitting
  const protectedText = normalized
    .replace(/\b(TP|Tp|tp|Mr|Mrs|Ms|Dr|vd|VD|St)\.\s+/g, '$1.__NBSP__')
    .replace(/(\d)\.(\d)/g, '$1__DOT__$2');

  const lines: string[] = [];
  for (const para of protectedText.split(/\n+/)) {
    const cleanPara = para.trim();
    if (!cleanPara) continue;

    // Split on em/en dash clause separators (" — " or " – "), "+" benefit splits, AND sentence endings (". ", "! ", "? ")
    const parts = cleanPara
      .split(/(?:\s+[—–]\s+|(?=\s+\+\s+)|(?<=[.!?])\s+(?=[A-ZÀ-Ỹ0-9🎁✨🎉🎊📩🏆📍🎨🕺+]))/u)
      .map((s) =>
        s
          .replace(/__NBSP__/g, ' ')
          .replace(/__DOT__/g, '.')
          .trim(),
      )
      .filter(Boolean);

    for (const part of parts) {
      lines.push(part);
    }
  }

  return lines;
}

/**
 * Protects Vietnamese compound words, phone numbers, quantities, and trailing orphan words
 * inside an HTML-escaped string using strategic `&nbsp;`.
 */
export function preventOrphansHtml(escapedLine: string): string {
  let out = escapedLine
    // Keep phone numbers intact AND guarantee a clean space if a word immediately follows a phone number
    .replace(/(\d{3})\s+(\d{3})\s+(\d{4})/g, '$1&nbsp;$2&nbsp;$3')
    .replace(/(\d{3}&nbsp;\d{3}&nbsp;\d{4})([\p{L}])/gu, '$1 $2')
    // Only join standalone price/unit tokens (e.g. "230 k", "20 %", "230.000 đ") — NEVER eat the space before Vietnamese words like "để", "đến", "khách"!
    .replace(/(\d+(?:[.,]\d+)?)\s*(k|K|đ|₫|VND|%)(?![\p{L}\p{N}])/gu, '$1$2')
    .replace(/(100%|1|2|3|4|30)\s+([\p{L}]+)/gu, '$1&nbsp;$2')
    .replace(/từ\s+(\d+)\s+(áo|chiếc|cái)/giu, 'từ&nbsp;$1&nbsp;$2')
    .replace(/(\d+)\s+(tháng|năm|giây|phút|món|số|chạm|months?|years?)/giu, '$1&nbsp;$2');

  // Glue Vietnamese compound words & tight grammatical phrases so they NEVER break mid-word
  for (const { re, glue } of VN_PHRASE_REGEXES) {
    out = out.replace(re, glue);
  }

  // Glue the last 2 short tokens of the line together so no single orphan word wraps alone
  const lastSpaceIdx = out.lastIndexOf(' ');
  if (lastSpaceIdx > 0) {
    const tail = out.slice(lastSpaceIdx + 1);
    if (tail.length <= 16 && !tail.includes('&nbsp;')) {
      out = out.slice(0, lastSpaceIdx) + '&nbsp;' + tail;
    }
  }
  return out;
}

/**
 * Formats an inline heading, question, or choice label with Vietnamese compound-word protection
 * (without forcing sentence-level block splits unless explicit `\n` or ` – ` / ` — ` exists).
 */
export function formatVietnameseInlineHtml(raw: string): string {
  const normalized = String(raw || '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
  if (!normalized) return '';
  return normalized
    .split(/\n+/)
    .map((line) => preventOrphansHtml(escapeHtml(line.trim())))
    .filter(Boolean)
    .join('<br />');
}

/**
 * Formats a Vietnamese heading/title cleanly: splits on ` – ` / ` — ` / `\n` into balanced
 * semantic lines AND protects compound phrases so "Rinh ngay" never splits!
 */
export function formatVietnameseTitleHtml(raw: string): string {
  const normalized = String(raw || '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
  if (!normalized) return '';
  const clauses = normalized
    .split(/(?:\n+|\s+[—–]\s+)/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (clauses.length <= 1) {
    return preventOrphansHtml(escapeHtml(normalized));
  }
  return clauses
    .map((clause) => `<span class="block">${preventOrphansHtml(escapeHtml(clause))}</span>`)
    .join('');
}

/**
 * Converts plain copy into clean multi-line HTML `<span class="block">...</span>` blocks,
 * one complete Vietnamese/English thought per line, with full compound-word protection.
 */
export function formatReadableCopyHtml(raw: string, lineClass = 'block'): string {
  const sentences = splitReadableSentences(raw);
  if (sentences.length === 0) return '';
  return sentences
    .map((line) => `<span class="${lineClass}">${preventOrphansHtml(escapeHtml(line))}</span>`)
    .join('');
}

/**
 * Error text a customer may read. Form hints written for customers ("Vui lòng nhập...") are kept;
 * technical reasons (network, HTTP codes, script errors) are replaced by the calm fallback.
 */
export function customerSafeMessage(raw: unknown, fallback: string): string {
  const text = String(raw ?? '').trim();
  return /^(Vui lòng|Địa chỉ Email|Số điện thoại)/i.test(text) ? text : fallback;
}
