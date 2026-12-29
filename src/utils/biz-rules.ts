/**
 * Đọc cài đặt quy tắc công khai (chỉ các khóa pub: true) cho Website & Cloudflare Pages Functions.
 * - Đọc từ window.__ITSME_LIVE_CONFIG__?.bizRules (hoặc bản truyền vào ở Functions).
 * - Chưa tải được hoặc dữ liệu sai kiểu thì dùng PUBLIC_BIZ_RULE_DEFAULTS (khớp 100% def trong 18_biz_rules.gs).
 * - Tuyệt đối KHÔNG chứa bất kỳ khóa pub: false nào (hoa hồng, thuế, Telegram, email nhận báo...).
 */

export interface PublicBizRulesMap {
  'kol.trackDays': number;
  'kol.conflict': 'Mã khách tự gõ' | 'Link bấm sau cùng' | 'Link bấm đầu tiên';
  'book.enabled': boolean;
  'book.places': string[];
  'book.sizes': string[];
  'book.maxQty': number;
  'book.delivery': string[];
  'book.askEmail': 'Không hỏi' | 'Không bắt buộc' | 'Bắt buộc';
  'book.waitSeconds': number;
  'stats.touchDays': number;
  'stats.excludeStaff': boolean;
  'ads.meta': string;
  'ads.metaOn': boolean;
  'ads.tiktok': string;
  'ads.tiktokOn': boolean;
  'ads.clarity': string;
  'ads.clarityOn': boolean;
  'market.showButtons': boolean;
  'ref.enabled': boolean;
  'ref.friendPerk': string;
}

export type PublicBizRuleKey = keyof PublicBizRulesMap;

export const PUBLIC_BIZ_RULE_DEFAULTS: PublicBizRulesMap = {
  'kol.trackDays': 30,
  'kol.conflict': 'Mã khách tự gõ',
  'book.enabled': false,
  'book.places': ['Trang chi tiết', 'Xưởng 3D', 'Kho 2D', 'Yêu thích'],
  'book.sizes': ['S', 'M', 'L', 'XL', '2XL'],
  'book.maxQty': 20,
  'book.delivery': ['Ghé shop', 'Giao tận nơi'],
  'book.askEmail': 'Không bắt buộc',
  'book.waitSeconds': 12,
  'stats.touchDays': 30,
  'stats.excludeStaff': true,
  'ads.meta': '',
  'ads.metaOn': false,
  'ads.tiktok': '',
  'ads.tiktokOn': false,
  'ads.clarity': '',
  'ads.clarityOn': false,
  'market.showButtons': true,
  'ref.enabled': false,
  'ref.friendPerk': 'Giảm 10%',
};

const PUBLIC_SELECT_OPTIONS: Partial<Record<PublicBizRuleKey, readonly string[]>> = {
  'kol.conflict': ['Mã khách tự gõ', 'Link bấm sau cùng', 'Link bấm đầu tiên'],
  'book.askEmail': ['Không hỏi', 'Không bắt buộc', 'Bắt buộc'],
};

const PUBLIC_NUMBER_BOUNDS: Partial<Record<PublicBizRuleKey, readonly [number, number]>> = {
  'kol.trackDays': [1, 365],
  'book.maxQty': [1, 500],
  'book.waitSeconds': [5, 25],
  'stats.touchDays': [1, 365],
};

function clonePublicValue<T>(val: T): T {
  if (Array.isArray(val)) return val.slice() as unknown as T;
  return val;
}

function readWindowBizRules(): Record<string, unknown> | null {
  if (typeof window === 'undefined') return null;
  const cfg = (window as unknown as { __ITSME_LIVE_CONFIG__?: { bizRules?: unknown } }).__ITSME_LIVE_CONFIG__;
  if (cfg && cfg.bizRules && typeof cfg.bizRules === 'object') {
    return cfg.bizRules as Record<string, unknown>;
  }
  return null;
}

function coercePublicValue<K extends PublicBizRuleKey>(key: K, raw: unknown): PublicBizRulesMap[K] {
  const fallback = PUBLIC_BIZ_RULE_DEFAULTS[key];
  if (raw === undefined || raw === null) {
    return clonePublicValue(fallback);
  }

  if (typeof fallback === 'boolean') {
    if (typeof raw === 'boolean') return raw as PublicBizRulesMap[K];
    if (raw === 1 || raw === '1' || raw === 'true' || raw === 'Bật') return true as PublicBizRulesMap[K];
    if (raw === 0 || raw === '0' || raw === 'false' || raw === 'Tắt') return false as PublicBizRulesMap[K];
    return fallback;
  }

  if (typeof fallback === 'number') {
    const num = typeof raw === 'number' ? raw : Number(raw);
    if (!Number.isFinite(num)) return fallback;
    const bounds = PUBLIC_NUMBER_BOUNDS[key];
    if (bounds && (num < bounds[0] || num > bounds[1])) return fallback;
    return num as PublicBizRulesMap[K];
  }

  if (Array.isArray(fallback)) {
    if (!Array.isArray(raw)) return clonePublicValue(fallback);
    const cleaned = raw.map((x) => String(x ?? '').trim()).filter(Boolean);
    return (cleaned.length > 0 ? cleaned : clonePublicValue(fallback)) as PublicBizRulesMap[K];
  }

  if (typeof raw !== 'string') return fallback;
  const str = raw.trim();
  const allowed = PUBLIC_SELECT_OPTIONS[key];
  if (allowed) {
    return (allowed.includes(str) ? str : fallback) as PublicBizRulesMap[K];
  }
  return str as PublicBizRulesMap[K];
}

export function isPublicBizRuleKey(key: string): key is PublicBizRuleKey {
  return Object.prototype.hasOwnProperty.call(PUBLIC_BIZ_RULE_DEFAULTS, key);
}

export function rule<K extends PublicBizRuleKey>(
  key: K,
  liveBizRules?: Record<string, unknown> | null,
): PublicBizRulesMap[K];
export function rule(key: string, liveBizRules?: Record<string, unknown> | null): unknown;
export function rule(key: string, liveBizRules?: Record<string, unknown> | null): unknown {
  if (!isPublicBizRuleKey(key)) return undefined;
  const source = liveBizRules ?? readWindowBizRules();
  const raw = source && Object.prototype.hasOwnProperty.call(source, key) ? source[key] : undefined;
  return coercePublicValue(key, raw);
}

/**
 * Rút trích phần bizRules an toàn (chỉ khóa pub: true, không bao giờ lọt khóa pub: false hay secret)
 * để AdminDashboard.astro đẩy lên Cloudflare R2 site-config.json.
 */
export function buildPublicBizRulesForEdge(
  bizRulesAdmin?: {
    items?: Array<{ key?: string; pub?: boolean; type?: string; value?: unknown }>;
  } | null,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(PUBLIC_BIZ_RULE_DEFAULTS) as PublicBizRuleKey[]) {
    out[key] = clonePublicValue(PUBLIC_BIZ_RULE_DEFAULTS[key]);
  }
  const items = bizRulesAdmin?.items;
  if (!Array.isArray(items)) return out;

  for (const item of items) {
    if (!item || item.pub !== true || item.type === 'secret') continue;
    const k = String(item.key || '').trim();
    if (!k) continue;
    if (isPublicBizRuleKey(k)) {
      out[k] = coercePublicValue(k, item.value);
    } else if (item.value !== undefined) {
      out[k] = Array.isArray(item.value) ? item.value.slice() : item.value;
    }
  }
  return out;
}
