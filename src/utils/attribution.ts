/**
 * Nhận diện nguồn khách (first/last touch), dấu KOL riêng, mã khách ghé (visitor ID),
 * và lọc bỏ lượt truy cập nội bộ / nhân sự / bot / ?notrack=1.
 *
 * Tuân thủ Bảng quy ước mục A, B, C (plan_goi_nhiem_vu.md):
 * - Không đặt cookie từ trình duyệt (cookie itsme_kol do máy chủ đặt ở gói sau; ở đây chỉ đọc dự phòng nếu có).
 * - Không dùng tham số `ref` (dành riêng cho khách giới thiệu bạn ở gói 24).
 * - Mọi thao tác localStorage / JSON đều bọc an toàn; bị chặn vẫn chạy êm trên RAM, không hiện thông báo.
 */
import { rule, type PublicBizRulesMap } from './biz-rules';

export const VISITOR_STORAGE_KEY = 'itsme-visitor-v1';
export const TOUCH_STORAGE_KEY = 'itsme-touch-v1';
export const KOL_STORAGE_KEY = 'itsme-kol-v1';
export const KOL_COOKIE_NAME = 'itsme_kol';
export const NOTRACK_STORAGE_KEY = 'itsme-notrack';
export const ADMIN_TOKEN_STORAGE_KEY = 'itsme-admin-token-v1';
export const QL_TOKEN_STORAGE_KEY = 'itsme-ql-token-v1';

const SITE_CONFIG_CACHE_KEY = 'itsme-site-config-v6';
const TRACK_DAY_STORAGE_KEY = 'itsme-track-day-v1';
const TRACK_NEW_VISITOR_KEY = 'itsme-track-new-v1';
const DAY_MS = 86_400_000;
const VN_OFFSET_MS = 7 * 3_600_000;
const TRACK_ENDPOINT = '/api/track';
const TRACK_FLUSH_INTERVAL_MS = 8_000;
const TRACK_MAX_BATCH_EVENTS = 40;
const TRACK_NEAR_BATCH_EVENTS = 36;
const TRACK_MAX_BATCH_BYTES = 16_384;
const TRACK_NEAR_BATCH_BYTES = 14_000;
const VISITOR_ID_RE = /^v_[a-zA-Z0-9]{16}$/;
const VISITOR_ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyz';
const EXCLUDED_PATH_RE = /^\/(admin[^/]*|ql|kol)(\/|\.html|$)/i;
const BOT_UA_RE =
  /bot\b|crawler|crawl\b|spider|slurp|headless|phantomjs|playwright|puppeteer|selenium|lighthouse|pagespeed|gtmetrix|pingdom|facebookexternalhit|facebot|prerender|curl\/|wget\/|python-requests|go-http-client|scrapy/i;
const BOT_FALSE_POSITIVE_RE = /\bcubot\b/i;

const ALLOWED_TRACK_EVENTS = new Set<string>([
  'page_view',
  'area_visit',
  'menu_main_click',
  'menu_sub_click',
  'style_pick',
  'search',
  'search_miss',
  'design_view',
  'design_like',
  'print_view',
  'print_try',
  'studio_pick',
  'zalo_click',
  'promo_click',
  'survey_submit',
  'messenger_click',
  'maps_click',
  'design_share',
  'design_copy',
  'design_zoom',
  'ar_try',
  'flash_sale_click',
  'survey_open',
  'lucky_open',
  'lucky_submit',
  'lucky_check',
  'booking_open',
  'booking_submit',
  'market_click',
  'promo_view',
]);

const LEGACY_FALLBACK_EVENTS = new Set<string>(['zalo_click', 'booking_submit']);

export interface TouchPoint {
  src: string;
  med: string;
  camp: string;
  at: number;
  path: string;
}

export interface TouchAttributionState {
  first: TouchPoint;
  last: TouchPoint;
}

export interface KolTouchEntry {
  code: string;
  at: number;
  path: string;
}

export interface KolAttributionState {
  code: string;
  name: string;
  perkVi: string;
  perkEn: string;
  at: number;
  first: KolTouchEntry;
  last: KolTouchEntry;
  manualCode?: string;
  manualAt?: number;
}

export interface TrackEventMeta {
  targetId?: string;
  label?: string;
  source?: string;
  path?: string;
}

interface QueuedTrackItem {
  eventType: string;
  meta?: TrackEventMeta;
  path?: string;
  at?: number;
}

interface TrackWireEvent {
  t: string;
  i: string;
  l: string;
  s: string;
  p: string;
  at: number;
}

interface ItsmeTrackingWindow extends Window {
  __ITSME_LIVE_CONFIG__?: {
    bizRules?: Record<string, unknown>;
  };
  __ITSME_TRACK_INIT__?: boolean;
  __ITSME_TRACK_READY__?: boolean;
  __ITSME_TRACK_WEBHOOK__?: string;
  __ITSME_TRACK_BOUND_LOAD__?: boolean;
  __ITSME_TRACK_BOUND_FLUSH__?: boolean;
  __ITSME_TRACK_QUEUE__?: QueuedTrackItem[];
  __ITSME_TRACK__?: (eventType: string, meta?: TrackEventMeta) => void;
}

const memStorage = new Map<string, string>();
let storageWriteBlocked = false;
let lastAutoCapturedHref = '';
let hasCompletedInitialCapture = false;

function safeStorageGet(key: string): string | null {
  try {
    if (typeof localStorage !== 'undefined') {
      const val = localStorage.getItem(key);
      if (val !== null) return val;
      return storageWriteBlocked ? (memStorage.get(key) ?? null) : null;
    }
  } catch {
    return memStorage.get(key) ?? null;
  }
  return memStorage.get(key) ?? null;
}

function safeStorageSet(key: string, value: string): void {
  memStorage.set(key, value);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, value);
      storageWriteBlocked = false;
      return;
    }
  } catch {}
  storageWriteBlocked = true;
}

function safeStorageRemove(key: string): void {
  memStorage.delete(key);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(key);
    }
  } catch {}
}

function getLiveBizRules(): Record<string, unknown> | null {
  if (typeof window !== 'undefined') {
    const winCfg = (window as unknown as ItsmeTrackingWindow).__ITSME_LIVE_CONFIG__;
    if (winCfg && winCfg.bizRules && typeof winCfg.bizRules === 'object') {
      return winCfg.bizRules;
    }
  }
  const rawCached = safeStorageGet(SITE_CONFIG_CACHE_KEY);
  if (rawCached) {
    try {
      const parsed = JSON.parse(rawCached) as { bizRules?: unknown };
      if (parsed && parsed.bizRules && typeof parsed.bizRules === 'object') {
        return parsed.bizRules as Record<string, unknown>;
      }
    } catch {}
  }
  return null;
}

function cleanPlainText(raw: unknown, maxLen: number): string {
  return String(raw ?? '')
    .replace(/[\u0000-\u001F<>"]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function cleanSourceToken(raw: unknown, maxLen = 50): string {
  return cleanPlainText(raw, maxLen).replace(/\s+/g, '_');
}

function cleanCustomSrc(raw: unknown): string {
  return String(raw ?? '')
    .trim()
    .replace(/[^a-zA-Z0-9._:-]/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60);
}

export function cleanKolCode(raw: unknown): string {
  const code = String(raw ?? '').trim().toUpperCase();
  if (!code || !/^[A-Z0-9][A-Z0-9_-]{0,23}$/.test(code)) return '';
  return code;
}

function generateVisitorId(): string {
  let out = 'v_';
  const cryptoObj =
    typeof globalThis !== 'undefined' ? (globalThis as { crypto?: Crypto }).crypto : undefined;
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    cryptoObj.getRandomValues(bytes);
    for (let i = 0; i < 16; i++) {
      out += VISITOR_ALPHABET[bytes[i] % VISITOR_ALPHABET.length];
    }
    return out;
  }
  for (let i = 0; i < 16; i++) {
    out += VISITOR_ALPHABET[Math.floor(Math.random() * VISITOR_ALPHABET.length)];
  }
  return out;
}

export function getVisitorId(): string {
  const existing = safeStorageGet(VISITOR_STORAGE_KEY);
  if (existing && VISITOR_ID_RE.test(existing)) {
    return existing;
  }
  const fresh = generateVisitorId();
  safeStorageSet(VISITOR_STORAGE_KEY, fresh);
  safeStorageSet(TRACK_NEW_VISITOR_KEY, '1');
  return fresh;
}

function syncNoTrackFromSearch(search: string): boolean {
  if (search) {
    try {
      const params = new URLSearchParams(search);
      const nt = params.get('notrack');
      if (nt === '1') {
        safeStorageSet(NOTRACK_STORAGE_KEY, '1');
        return true;
      }
      if (nt === '0') {
        safeStorageRemove(NOTRACK_STORAGE_KEY);
        return false;
      }
    } catch {}
  }
  return safeStorageGet(NOTRACK_STORAGE_KEY) === '1';
}

export function isNoTrackEnabled(): boolean {
  const search = typeof window !== 'undefined' ? window.location?.search || '' : '';
  return syncNoTrackFromSearch(search);
}

export function isExcludedTrackingPath(pathname?: string): boolean {
  const p =
    pathname ?? (typeof window !== 'undefined' ? window.location?.pathname || '/' : '/');
  return EXCLUDED_PATH_RE.test(p);
}

export function hasStaffSessionToken(): boolean {
  const adminToken = (safeStorageGet(ADMIN_TOKEN_STORAGE_KEY) || '').trim();
  const qlToken = (safeStorageGet(QL_TOKEN_STORAGE_KEY) || '').trim();
  return Boolean(adminToken || qlToken);
}

export function isBotBrowser(userAgent?: string, webdriver?: boolean): boolean {
  const isWd =
    webdriver ?? (typeof navigator !== 'undefined' ? Boolean(navigator.webdriver) : false);
  if (isWd) return true;
  const ua =
    userAgent ?? (typeof navigator !== 'undefined' ? String(navigator.userAgent || '') : '');
  if (!ua) return false;
  if (BOT_FALSE_POSITIVE_RE.test(ua)) return false;
  return BOT_UA_RE.test(ua);
}

export function shouldSkipTracking(pathname?: string): boolean {
  ensureAttributionCaptured();
  if (isExcludedTrackingPath(pathname)) return true;
  if (isNoTrackEnabled()) return true;
  if (rule('stats.excludeStaff', getLiveBizRules()) && hasStaffSessionToken()) return true;
  if (isBotBrowser()) return true;
  return false;
}

function isInternalHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (!h) return true;
  if (h === 'localhost' || h === '127.0.0.1' || h === '[::1]') return true;
  if (h === 'itsme.style' || h.endsWith('.itsme.style')) return true;
  if (h === 'itsme102.pages.dev' || h.endsWith('.itsme102.pages.dev')) return true;
  if (typeof window !== 'undefined') {
    const cur = String(window.location?.hostname || '').toLowerCase();
    if (cur && h === cur) return true;
  }
  return false;
}

function isInternalReferrer(referrer: string): boolean {
  const clean = String(referrer || '').trim();
  if (!clean) return false;
  try {
    const url = new URL(clean);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
    return isInternalHost(url.hostname);
  } catch {
    return false;
  }
}

function parseExternalReferrer(referrer: string): { src: string; med: 'organic' | 'referral' } | null {
  const clean = String(referrer || '').trim();
  if (!clean) return null;
  try {
    const url = new URL(clean);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    const host = url.hostname.toLowerCase();
    if (!host || isInternalHost(host)) return null;

    if (/(^|\.)facebook\.com$|(^|\.)fb\.com$|(^|\.)messenger\.com$|^m\.me$/i.test(host)) {
      return { src: 'facebook', med: 'referral' };
    }
    if (/(^|\.)instagram\.com$/i.test(host)) {
      return { src: 'instagram', med: 'referral' };
    }
    if (/(^|\.)tiktok\.com$/i.test(host)) {
      return { src: 'tiktok', med: 'referral' };
    }
    if (/(^|\.)zalo\.me$|(^|\.)zaloapp\.com$/i.test(host)) {
      return { src: 'zalo', med: 'referral' };
    }
    if (/(^|\.)google\.[a-z.]+$/i.test(host)) {
      return { src: 'google', med: 'organic' };
    }
    if (/(^|\.)bing\.com$/i.test(host)) {
      return { src: 'bing', med: 'organic' };
    }
    if (/(^|\.)coccoc\.com$/i.test(host)) {
      return { src: 'coccoc', med: 'organic' };
    }
    if (/(^|\.)yahoo\.com$/i.test(host)) {
      return { src: 'yahoo', med: 'organic' };
    }
    if (/(^|\.)duckduckgo\.com$/i.test(host)) {
      return { src: 'duckduckgo', med: 'organic' };
    }
    if (/(^|\.)youtube\.com$|^youtu\.be$/i.test(host)) {
      return { src: 'youtube', med: 'referral' };
    }
    if (/(^|\.)threads\.net$/i.test(host)) {
      return { src: 'threads', med: 'referral' };
    }
    if (/(^|\.)shopee\.vn$/i.test(host)) {
      return { src: 'shopee', med: 'referral' };
    }

    const stripped = host.replace(/^(www|m|l|lm)\./, '').slice(0, 60);
    return stripped ? { src: stripped, med: 'referral' } : null;
  } catch {
    return null;
  }
}

function detectInAppBrowser(userAgent: string): string {
  const ua = String(userAgent || '');
  if (!ua) return '';
  // Kiểm tra Instagram trước Facebook vì một số WebView Instagram có kèm chuỗi FB_IAB / FBAV
  if (/Instagram/i.test(ua)) return 'instagram';
  if (/\bZalo/i.test(ua)) return 'zalo';
  if (/BytedanceWebview|musical_ly|TikTok|\baweme\b/i.test(ua)) return 'tiktok';
  if (/FBAN|FBAV|FB_IAB|FBIOS|FB4A|FBDV|FBSS|MessengerForiOS|\bMessenger\b/i.test(ua)) {
    return 'facebook';
  }
  return '';
}

function parseValidTouchPoint(raw: unknown): TouchPoint | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const src = cleanPlainText(obj.src, 60);
  const at = Number(obj.at);
  if (!src || !Number.isFinite(at) || at <= 0) return null;
  return {
    src,
    med: cleanPlainText(obj.med, 30) || 'none',
    camp: cleanPlainText(obj.camp, 50),
    at,
    path: cleanPlainText(obj.path, 120) || '/',
  };
}

function readStoredTouchState(now = Date.now()): TouchAttributionState | null {
  const raw = safeStorageGet(TOUCH_STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { first?: unknown; last?: unknown };
    if (!parsed || typeof parsed !== 'object') {
      safeStorageRemove(TOUCH_STORAGE_KEY);
      return null;
    }
    const first = parseValidTouchPoint(parsed.first);
    const last = parseValidTouchPoint(parsed.last);
    if (!first && !last) {
      safeStorageRemove(TOUCH_STORAGE_KEY);
      return null;
    }
    const touchDays = rule('stats.touchDays', getLiveBizRules());
    const ttlMs = touchDays * DAY_MS;

    const firstValid = Boolean(first && now - first.at <= ttlMs);
    const lastValid = Boolean(last && now - last.at <= ttlMs);
    if (!firstValid && !lastValid) {
      safeStorageRemove(TOUCH_STORAGE_KEY);
      return null;
    }
    const effLast = (lastValid ? last : first)!;
    const effFirst = (firstValid ? first : effLast)!;
    return { first: effFirst, last: effLast };
  } catch {
    safeStorageRemove(TOUCH_STORAGE_KEY);
    return null;
  }
}

export function formatTouchSource(touch: TouchPoint | null | undefined): string {
  if (!touch || !touch.src) return 'direct';
  if (touch.camp && !touch.src.startsWith('kol:') && touch.camp !== touch.src) {
    return `${touch.src} / ${touch.camp}`.slice(0, 80);
  }
  return touch.src.slice(0, 80);
}

function detectCurrentTouch(
  search: string,
  referrer: string,
  userAgent: string,
  path: string,
  now: number,
  isInternalNav: boolean,
): { touch: TouchPoint; isExplicit: boolean; isInternalMove: boolean } {
  let params: URLSearchParams;
  try {
    params = new URLSearchParams(search || '');
  } catch {
    params = new URLSearchParams();
  }

  const utmCamp = cleanPlainText(params.get('utm_campaign'), 50);
  const utmMed = cleanSourceToken(params.get('utm_medium'), 30);

  // 1. kol (lưu dấu KOL riêng; đồng thời đứng đầu thứ tự ưu tiên nguồn)
  const kolCode = cleanKolCode(params.get('kol'));
  if (kolCode) {
    return {
      touch: { src: `kol:${kolCode}`, med: utmMed || 'kol', camp: utmCamp, at: now, path },
      isExplicit: true,
      isInternalMove: false,
    };
  }

  // 2. utm_source (+ utm_campaign)
  const utmSrc = cleanSourceToken(params.get('utm_source'), 50);
  if (utmSrc) {
    return {
      touch: { src: utmSrc, med: utmMed || 'utm', camp: utmCamp, at: now, path },
      isExplicit: true,
      isInternalMove: false,
    };
  }

  // 3. src / source (không dùng ref)
  const customSrc = cleanCustomSrc(params.get('src') || params.get('source'));
  if (customSrc) {
    return {
      touch: { src: customSrc, med: utmMed || 'custom', camp: utmCamp, at: now, path },
      isExplicit: true,
      isInternalMove: false,
    };
  }

  // 4. gclid / fbclid / ttclid
  if ((params.get('gclid') || '').trim()) {
    return {
      touch: { src: 'google_ads', med: 'cpc', camp: utmCamp, at: now, path },
      isExplicit: true,
      isInternalMove: false,
    };
  }
  if ((params.get('fbclid') || '').trim()) {
    return {
      touch: { src: 'facebook_ads', med: 'cpc', camp: utmCamp, at: now, path },
      isExplicit: true,
      isInternalMove: false,
    };
  }
  if ((params.get('ttclid') || '').trim()) {
    return {
      touch: { src: 'tiktok_ads', med: 'cpc', camp: utmCamp, at: now, path },
      isExplicit: true,
      isInternalMove: false,
    };
  }

  const refIsInternal = isInternalReferrer(referrer);
  const isInternalMove = Boolean(isInternalNav || refIsInternal);

  // 5. Trình duyệt trong app (Facebook, TikTok, Zalo, Instagram)
  if (!isInternalMove) {
    const inApp = detectInAppBrowser(userAgent);
    if (inApp) {
      return {
        touch: { src: inApp, med: 'inapp', camp: '', at: now, path },
        isExplicit: false,
        isInternalMove: false,
      };
    }

    // 6. document.referrer (ngoài tên miền nội bộ)
    const extRef = parseExternalReferrer(referrer);
    if (extRef) {
      return {
        touch: { src: extRef.src, med: extRef.med, camp: '', at: now, path },
        isExplicit: false,
        isInternalMove: false,
      };
    }
  } else {
    // Trường hợp lần đầu mở trang qua chuyển hướng nội bộ mà chưa có nguồn nào: vẫn nhận diện in-app nếu có
    const inAppFallback = detectInAppBrowser(userAgent);
    if (inAppFallback) {
      return {
        touch: { src: inAppFallback, med: 'inapp', camp: '', at: now, path },
        isExplicit: false,
        isInternalMove: true,
      };
    }
  }

  // 7. direct
  return {
    touch: { src: 'direct', med: 'none', camp: '', at: now, path },
    isExplicit: false,
    isInternalMove,
  };
}

function parseValidKolTouchEntry(raw: unknown): KolTouchEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const code = cleanKolCode(obj.code);
  const at = Number(obj.at);
  if (!code || !Number.isFinite(at) || at <= 0) return null;
  return {
    code,
    at,
    path: cleanPlainText(obj.path, 120) || '/',
  };
}

function resolveWinningKol(
  first: KolTouchEntry,
  last: KolTouchEntry,
  manualCode: string | undefined,
  manualAt: number | undefined,
  conflictRule: PublicBizRulesMap['kol.conflict'],
): { code: string; at: number } {
  if (conflictRule === 'Link bấm đầu tiên') {
    return { code: first.code, at: first.at };
  }
  if (conflictRule === 'Mã khách tự gõ' && manualCode) {
    return { code: manualCode, at: manualAt || last.at };
  }
  // "Link bấm sau cùng", hoặc "Mã khách tự gõ" khi khách chưa gõ mã nào
  return { code: last.code, at: last.at };
}

function readKolCookieFallback(now: number, ttlMs: number): KolAttributionState | null {
  if (typeof document === 'undefined') return null;
  try {
    const rawCookie = String(document.cookie || '');
    if (!rawCookie) return null;
    const pairs = rawCookie.split(';');
    for (const pair of pairs) {
      const eqIdx = pair.indexOf('=');
      if (eqIdx <= 0) continue;
      const name = pair.slice(0, eqIdx).trim();
      if (name !== KOL_COOKIE_NAME) continue;
      const val = decodeURIComponent(pair.slice(eqIdx + 1).trim());
      const dotIdx = val.indexOf('.');
      const rawCode = dotIdx > 0 ? val.slice(0, dotIdx) : val;
      const rawTs = dotIdx > 0 ? Number(val.slice(dotIdx + 1)) : now;
      const code = cleanKolCode(rawCode);
      if (!code || !Number.isFinite(rawTs) || rawTs <= 0) return null;
      const at = rawTs < 1_000_000_000_000 ? rawTs * 1000 : rawTs;
      if (now - at > ttlMs) return null;
      const entry: KolTouchEntry = { code, at, path: '/' };
      return {
        code,
        name: '',
        perkVi: '',
        perkEn: '',
        at,
        first: entry,
        last: entry,
      };
    }
  } catch {}
  return null;
}

function readStoredKolState(now = Date.now()): KolAttributionState | null {
  const liveRules = getLiveBizRules();
  const trackDays = rule('kol.trackDays', liveRules);
  const conflictRule = rule('kol.conflict', liveRules);
  const ttlMs = trackDays * DAY_MS;

  const raw = safeStorageGet(KOL_STORAGE_KEY);
  if (!raw) {
    return readKolCookieFallback(now, ttlMs);
  }

  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') {
      safeStorageRemove(KOL_STORAGE_KEY);
      return readKolCookieFallback(now, ttlMs);
    }

    const legacyCode = cleanKolCode(parsed.code);
    const legacyAt = Number(parsed.at);
    const legacyEntry: KolTouchEntry | null =
      legacyCode && Number.isFinite(legacyAt) && legacyAt > 0
        ? { code: legacyCode, at: legacyAt, path: '/' }
        : null;

    const rawFirst = parseValidKolTouchEntry(parsed.first) || legacyEntry;
    const rawLast = parseValidKolTouchEntry(parsed.last) || legacyEntry;
    const rawManualCode = cleanKolCode(parsed.manualCode);
    const rawManualAt = Number(parsed.manualAt);

    const firstValid = Boolean(rawFirst && now - rawFirst.at <= ttlMs);
    const lastValid = Boolean(rawLast && now - rawLast.at <= ttlMs);
    const manualValid = Boolean(
      rawManualCode && Number.isFinite(rawManualAt) && rawManualAt > 0 && now - rawManualAt <= ttlMs,
    );

    if (!firstValid && !lastValid && !manualValid) {
      safeStorageRemove(KOL_STORAGE_KEY);
      return readKolCookieFallback(now, ttlMs);
    }

    const fallbackManualEntry: KolTouchEntry | null = manualValid
      ? { code: rawManualCode, at: rawManualAt, path: '/' }
      : null;
    const effLast = (lastValid ? rawLast : firstValid ? rawFirst : fallbackManualEntry)!;
    const effFirst = (firstValid ? rawFirst : effLast)!;
    const manualCode = manualValid ? rawManualCode : undefined;
    const manualAt = manualValid ? rawManualAt : undefined;

    const winner = resolveWinningKol(effFirst, effLast, manualCode, manualAt, conflictRule);
    const sameWinner = legacyCode === winner.code;

    const normalized: KolAttributionState = {
      code: winner.code,
      name: sameWinner ? cleanPlainText(parsed.name, 80) : '',
      perkVi: sameWinner ? cleanPlainText(parsed.perkVi, 160) : '',
      perkEn: sameWinner ? cleanPlainText(parsed.perkEn, 160) : '',
      at: winner.at,
      first: effFirst,
      last: effLast,
      ...(manualCode ? { manualCode, manualAt } : {}),
    };
    return normalized;
  } catch {
    safeStorageRemove(KOL_STORAGE_KEY);
    return readKolCookieFallback(now, ttlMs);
  }
}

function writeKolLinkTouch(kolCode: string, path: string, now: number): KolAttributionState | null {
  const clean = cleanKolCode(kolCode);
  if (!clean) return readStoredKolState(now);

  const liveRules = getLiveBizRules();
  const conflictRule = rule('kol.conflict', liveRules);
  const existing = readStoredKolState(now);
  const nextTouch: KolTouchEntry = { code: clean, at: now, path: path || '/' };

  const first = existing ? existing.first : nextTouch;
  const last = nextTouch;
  const winner = resolveWinningKol(
    first,
    last,
    existing?.manualCode,
    existing?.manualAt,
    conflictRule,
  );
  const keepMeta = Boolean(existing && existing.code === winner.code);

  const nextState: KolAttributionState = {
    code: winner.code,
    name: keepMeta ? existing!.name : '',
    perkVi: keepMeta ? existing!.perkVi : '',
    perkEn: keepMeta ? existing!.perkEn : '',
    at: winner.at,
    first,
    last,
    ...(existing?.manualCode
      ? { manualCode: existing.manualCode, manualAt: existing.manualAt }
      : {}),
  };

  safeStorageSet(KOL_STORAGE_KEY, JSON.stringify(nextState));
  return nextState;
}

export function setManualKolCode(rawCode: string): KolAttributionState | null {
  const clean = cleanKolCode(rawCode);
  const now = Date.now();
  if (!clean) return readStoredKolState(now);

  const liveRules = getLiveBizRules();
  const conflictRule = rule('kol.conflict', liveRules);
  const existing = readStoredKolState(now);
  const path =
    typeof window !== 'undefined' ? cleanPlainText(window.location?.pathname, 120) || '/' : '/';
  const fallbackEntry: KolTouchEntry = { code: clean, at: now, path };

  const first = existing ? existing.first : fallbackEntry;
  const last = existing ? existing.last : fallbackEntry;
  const winner = resolveWinningKol(first, last, clean, now, conflictRule);
  const keepMeta = Boolean(existing && existing.code === winner.code);

  const nextState: KolAttributionState = {
    code: winner.code,
    name: keepMeta ? existing!.name : '',
    perkVi: keepMeta ? existing!.perkVi : '',
    perkEn: keepMeta ? existing!.perkEn : '',
    at: winner.at,
    first,
    last,
    manualCode: clean,
    manualAt: now,
  };

  safeStorageSet(KOL_STORAGE_KEY, JSON.stringify(nextState));
  return nextState;
}

export function updateKolPerkMeta(meta: {
  code: string;
  name?: string;
  perkVi?: string;
  perkEn?: string;
}): void {
  const targetCode = cleanKolCode(meta.code);
  if (!targetCode) return;
  const existing = readStoredKolState();
  if (!existing || existing.code !== targetCode) return;
  const updated: KolAttributionState = {
    ...existing,
    name: meta.name !== undefined ? cleanPlainText(meta.name, 80) : existing.name,
    perkVi: meta.perkVi !== undefined ? cleanPlainText(meta.perkVi, 160) : existing.perkVi,
    perkEn: meta.perkEn !== undefined ? cleanPlainText(meta.perkEn, 160) : existing.perkEn,
  };
  safeStorageSet(KOL_STORAGE_KEY, JSON.stringify(updated));
}

export function captureAttribution(options?: { isInternalNav?: boolean }): {
  visitorId: string;
  touch: TouchAttributionState | null;
  kol: KolAttributionState | null;
  source: string;
  noTrack: boolean;
} {
  const now = Date.now();
  const isInternalNav = Boolean(options?.isInternalNav);
  const visitorId = getVisitorId();

  if (typeof window === 'undefined') {
    return { visitorId, touch: null, kol: null, source: 'direct', noTrack: false };
  }

  const href = String(window.location?.href || '');
  if (href) {
    lastAutoCapturedHref = href;
    hasCompletedInitialCapture = true;
  }

  const search = String(window.location?.search || '');
  const path = cleanPlainText(window.location?.pathname, 120) || '/';
  const referrer = typeof document !== 'undefined' ? String(document.referrer || '') : '';
  const ua = typeof navigator !== 'undefined' ? String(navigator.userAgent || '') : '';

  const noTrack = syncNoTrackFromSearch(search);

  // Không ghi nhận các trang nội bộ (/admin*, /ql, /kol) vào lịch sử chạm nguồn khách
  if (isExcludedTrackingPath(path)) {
    const touch = readStoredTouchState(now);
    const kol = readStoredKolState(now);
    return {
      visitorId,
      touch,
      kol,
      source: touch ? formatTouchSource(touch.last) : 'direct',
      noTrack,
    };
  }

  // Cập nhật dấu KOL riêng nếu URL có ?kol=... (các nguồn khác như ?src=qr_cuahang không bao giờ xóa dấu KOL)
  let kolParam = '';
  try {
    kolParam = cleanKolCode(new URLSearchParams(search).get('kol'));
  } catch {}
  const kol = kolParam ? writeKolLinkTouch(kolParam, path, now) : readStoredKolState(now);

  // Cập nhật nguồn khách (first / last); direct và link nội bộ không bao giờ ghi đè nguồn đã có
  const existingTouch = readStoredTouchState(now);
  const detected = detectCurrentTouch(search, referrer, ua, path, now, isInternalNav);

  let nextTouch: TouchAttributionState;
  if (!existingTouch) {
    nextTouch = { first: detected.touch, last: detected.touch };
    safeStorageSet(TOUCH_STORAGE_KEY, JSON.stringify(nextTouch));
  } else if (
    detected.touch.src === 'direct' ||
    (detected.isInternalMove && !detected.isExplicit)
  ) {
    nextTouch = existingTouch;
  } else {
    nextTouch = { first: existingTouch.first, last: detected.touch };
    safeStorageSet(TOUCH_STORAGE_KEY, JSON.stringify(nextTouch));
  }

  return {
    visitorId,
    touch: nextTouch,
    kol,
    source: formatTouchSource(nextTouch.last),
    noTrack,
  };
}

function ensureAttributionCaptured(): void {
  if (typeof window === 'undefined') return;
  const href = String(window.location?.href || '');
  if (!href || href === lastAutoCapturedHref) return;
  captureAttribution({ isInternalNav: hasCompletedInitialCapture });
}

export function getTouchAttribution(): TouchAttributionState | null {
  ensureAttributionCaptured();
  return readStoredTouchState();
}

export function getAttributionSource(): string {
  ensureAttributionCaptured();
  const touch = readStoredTouchState();
  return touch ? formatTouchSource(touch.last) : 'direct';
}

export function getSurveyAttributionSource(fallback = 'web_icon'): string {
  const src = getAttributionSource();
  if (src && src !== 'direct') return src;
  return fallback;
}

export function getKolAttribution(): KolAttributionState | null {
  ensureAttributionCaptured();
  return readStoredKolState();
}

export function getKolCode(): string {
  return getKolAttribution()?.code || '';
}

const pendingTrackEvents: TrackWireEvent[] = [];
let pendingTrackApproxBytes = 64;
let trackFlushTimer: ReturnType<typeof setTimeout> | null = null;
const utf8Encoder = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;

function utf8ByteLength(str: string): number {
  if (utf8Encoder) return utf8Encoder.encode(str).byteLength;
  try {
    return encodeURIComponent(str).replace(/%[A-F\d]{2}/gi, 'U').length;
  } catch {
    return str.length * 3;
  }
}

function formatVnDay(epochMs: number): string {
  return new Date(epochMs + VN_OFFSET_MS).toISOString().slice(0, 10);
}

function cleanTrackField(raw: unknown, maxLen: number): string {
  if (raw === null || raw === undefined) return '';
  return String(raw)
    .replace(/[\u0000-\u001F]/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function clearTrackFlushTimer(): void {
  if (trackFlushTimer !== null) {
    clearTimeout(trackFlushTimer);
    trackFlushTimer = null;
  }
}

function scheduleTrackFlush(): void {
  if (trackFlushTimer !== null || pendingTrackEvents.length === 0) return;
  trackFlushTimer = setTimeout(() => {
    trackFlushTimer = null;
    flushTrackQueue();
  }, TRACK_FLUSH_INTERVAL_MS);
}

function consumeOneTimeBatchFlags(nowMs: number): { d: 0 | 1; n: 0 | 1 } {
  const todayVn = formatVnDay(nowMs);
  let d: 0 | 1 = 0;
  if (safeStorageGet(TRACK_DAY_STORAGE_KEY) !== todayVn) {
    d = 1;
    safeStorageSet(TRACK_DAY_STORAGE_KEY, todayVn);
  }

  let n: 0 | 1 = 0;
  if (safeStorageGet(TRACK_NEW_VISITOR_KEY) === '1') {
    n = 1;
    safeStorageRemove(TRACK_NEW_VISITOR_KEY);
  }

  return { d, n };
}

function fallbackCriticalEventsToAppsScript(events: TrackWireEvent[]): void {
  if (typeof window === 'undefined') return;
  const win = window as unknown as ItsmeTrackingWindow;
  const webhook = String(win.__ITSME_TRACK_WEBHOOK__ || '').trim();
  if (!webhook) return;

  for (const ev of events) {
    if (!LEGACY_FALLBACK_EVENTS.has(ev.t)) continue;
    try {
      const payload = JSON.stringify({
        action: 'trackEvent',
        eventType: ev.t,
        targetId: ev.i,
        label: ev.l,
        source: ev.s,
        path: ev.p,
      });

      let sentByBeacon = false;
      if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
        const blob = new Blob([payload], { type: 'text/plain;charset=UTF-8' });
        sentByBeacon = navigator.sendBeacon(webhook, blob);
      }
      if (!sentByBeacon && typeof fetch === 'function') {
        fetch(webhook, {
          method: 'POST',
          mode: 'no-cors',
          keepalive: true,
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: payload,
        }).catch(() => {});
      }
    } catch {}
  }
}

function dispatchSingleTrackBatch(visitorId: string): boolean {
  if (pendingTrackEvents.length === 0) return false;

  const chunk: TrackWireEvent[] = [];
  let runningBytes = 64;

  while (pendingTrackEvents.length > 0 && chunk.length < TRACK_MAX_BATCH_EVENTS) {
    const next = pendingTrackEvents[0]!;
    const itemBytes = utf8ByteLength(JSON.stringify(next)) + 1;
    if (chunk.length > 0 && runningBytes + itemBytes > TRACK_MAX_BATCH_BYTES) {
      break;
    }
    pendingTrackEvents.shift();
    chunk.push(next);
    runningBytes += itemBytes;
  }

  if (chunk.length === 0) return false;

  const { d, n } = consumeOneTimeBatchFlags(Date.now());
  let bodyJson = JSON.stringify({ v: visitorId, d, n, e: chunk });

  while (utf8ByteLength(bodyJson) > TRACK_MAX_BATCH_BYTES && chunk.length > 1) {
    const overflow = chunk.pop()!;
    pendingTrackEvents.unshift(overflow);
    bodyJson = JSON.stringify({ v: visitorId, d, n, e: chunk });
  }

  if (typeof fetch !== 'function') {
    fallbackCriticalEventsToAppsScript(chunk);
    return pendingTrackEvents.length > 0;
  }

  try {
    fetch(TRACK_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: bodyJson,
      keepalive: true,
    })
      .then((res) => {
        if (!res || !res.ok) {
          fallbackCriticalEventsToAppsScript(chunk);
        }
      })
      .catch(() => {
        fallbackCriticalEventsToAppsScript(chunk);
      });
  } catch {
    fallbackCriticalEventsToAppsScript(chunk);
  }

  return pendingTrackEvents.length > 0;
}

function recomputePendingApproxBytes(): void {
  let bytes = 64;
  for (const ev of pendingTrackEvents) {
    bytes += utf8ByteLength(JSON.stringify(ev)) + 1;
  }
  pendingTrackApproxBytes = bytes;
}

function flushTrackQueue(): void {
  clearTrackFlushTimer();
  if (typeof window === 'undefined' || pendingTrackEvents.length === 0) return;

  const visitorId = getVisitorId();
  while (pendingTrackEvents.length > 0) {
    const hasMore = dispatchSingleTrackBatch(visitorId);
    if (!hasMore) break;
  }
  recomputePendingApproxBytes();
}

function enqueueTrackEvent(eventType: string, meta?: TrackEventMeta, explicitAt?: number): void {
  if (typeof window === 'undefined') return;
  const rawPath = String(meta?.path || window.location?.pathname || '/');
  if (shouldSkipTracking(rawPath)) return;

  const t = cleanTrackField(eventType || 'page_view', 30);
  if (!ALLOWED_TRACK_EVENTS.has(t)) return;

  try {
    const now = Date.now();
    const clickAt =
      typeof explicitAt === 'number' && Number.isFinite(explicitAt) && explicitAt > 0
        ? Math.trunc(explicitAt)
        : now;
    const explicitSource = meta?.source ? String(meta.source).trim() : '';
    const resolvedSource = explicitSource || getAttributionSource() || 'direct';

    const wireEvent: TrackWireEvent = {
      t,
      i: cleanTrackField(meta?.targetId, 80),
      l: cleanTrackField(meta?.label, 140),
      s: cleanTrackField(resolvedSource, 80),
      p: cleanTrackField(rawPath, 120) || '/',
      at: clickAt,
    };

    // Cho công cụ quảng cáo (pixels.ts) dùng chung bộ sự kiện
    window.dispatchEvent(new CustomEvent('itsme:track', { detail: { t: wireEvent.t, i: wireEvent.i } }));

    pendingTrackEvents.push(wireEvent);
    pendingTrackApproxBytes += utf8ByteLength(JSON.stringify(wireEvent)) + 1;

    if (
      pendingTrackEvents.length >= TRACK_NEAR_BATCH_EVENTS ||
      pendingTrackApproxBytes >= TRACK_NEAR_BATCH_BYTES
    ) {
      flushTrackQueue();
    } else {
      scheduleTrackFlush();
    }
  } catch {}
}

export function initAttributionTracker(webhookOverride?: string): void {
  if (typeof window === 'undefined') return;
  const win = window as unknown as ItsmeTrackingWindow;
  const resolvedWebhook = String(webhookOverride || win.__ITSME_TRACK_WEBHOOK__ || '').trim();
  if (resolvedWebhook) {
    win.__ITSME_TRACK_WEBHOOK__ = resolvedWebhook;
  }

  ensureAttributionCaptured();

  const sendTrackEvent = (eventType: string, meta?: TrackEventMeta): void => {
    enqueueTrackEvent(eventType, meta);
  };

  win.__ITSME_TRACK_READY__ = true;
  win.__ITSME_TRACK__ = sendTrackEvent;

  if (Array.isArray(win.__ITSME_TRACK_QUEUE__) && win.__ITSME_TRACK_QUEUE__.length > 0) {
    const pending = win.__ITSME_TRACK_QUEUE__.splice(0, win.__ITSME_TRACK_QUEUE__.length);
    for (const item of pending) {
      if (!item) continue;
      enqueueTrackEvent(
        item.eventType,
        {
          ...(item.meta || {}),
          path: item.meta?.path || item.path || window.location?.pathname || '/',
        },
        item.at,
      );
    }
  }

  if (!win.__ITSME_TRACK_BOUND_LOAD__ && typeof document !== 'undefined') {
    win.__ITSME_TRACK_BOUND_LOAD__ = true;
    const initialHrefAtBind = String(window.location?.href || '');
    let firstLoadSkipped = false;
    document.addEventListener('astro:page-load', () => {
      if (!firstLoadSkipped && String(window.location?.href || '') === initialHrefAtBind) {
        firstLoadSkipped = true;
        return;
      }
      firstLoadSkipped = true;
      ensureAttributionCaptured();
    });
  }

  if (!win.__ITSME_TRACK_BOUND_FLUSH__) {
    win.__ITSME_TRACK_BOUND_FLUSH__ = true;
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') {
          flushTrackQueue();
        }
      });
    }
    window.addEventListener('pagehide', () => {
      flushTrackQueue();
    });
  }
}
