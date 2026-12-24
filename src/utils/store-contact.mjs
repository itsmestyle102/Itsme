// Dùng chung cho Website và Upload-Tools. Đổi số Zalo thì sửa ở đây và CONFIG.STORE_ZALO trong Code.gs.
export const STORE_ZALO_PHONE = '0777 444 902';
export const STORE_ZALO_URL = 'https://zalo.me/0777444902';
export const STORE_ZALO_INTL = '+84777444902';

/** @param {string} text */
const replaceOldStoreZalo = (text) =>
  text
    .replace(/(^|\D)(84|0)392350929(?!\d)/g, (_, before, prefix) => `${before}${prefix}777444902`)
    .replace(/(^|\D)039[ .-]235[ .-]0929(?!\d)/g, (_, before) => before + STORE_ZALO_PHONE);

/**
 * Google Sheet, Cloudflare Edge và bộ nhớ trình duyệt của khách có thể còn giữ số Zalo cũ:
 * trả về bản sao với mọi ô chữ đã dùng số mới, phần chữ xung quanh giữ nguyên.
 * @template T
 * @param {T} value
 * @returns {T}
 */
export function withCurrentStoreZalo(value) {
  /** @param {any} v @returns {any} */
  const convert = (v) => {
    if (typeof v === 'string') return replaceOldStoreZalo(v);
    if (Array.isArray(v)) return v.map(convert);
    if (v && typeof v === 'object') {
      return Object.fromEntries(Object.entries(v).map(([key, val]) => [key, convert(val)]));
    }
    return v;
  };
  return convert(value);
}
