import { DEFAULT_STORAGE_CONFIG, SITE_CONFIG } from '../config/site';
import { getKolCode } from './attribution';
import { rule } from './biz-rules';
import { normalizeDesignCode, sanitizePublicR2Url } from './url';

export type ShopPlatform = 'shopee' | 'tiktok';

export interface ShopDesignLinks {
  shopee?: string;
  tiktok?: string;
}

export interface ShopKolVoucher {
  voucher: string;
  expires: string; // yyyy-MM-dd
}

export interface ShopLinksPayload {
  v: number;
  updatedAt: string;
  links: Record<string, ShopDesignLinks>;
  kol: Record<string, ShopKolVoucher>;
}

export interface ParsedBulkShopLinkEntry {
  code: string;
  shopee?: string;
  tiktok?: string;
}

export interface ParsedBulkShopLinkError {
  lineNo: number;
  message: string;
}

export interface ParsedBulkShopLinksResult {
  entries: ParsedBulkShopLinkEntry[];
  errors: ParsedBulkShopLinkError[];
}

const VN_OFFSET_MS = 7 * 3_600_000;
const DAY_MS = 86_400_000;
const SESSION_CACHE_KEY = 'itsme-shop-links-v1';

interface ShopLinksSessionCache {
  url: string;
  data: ShopLinksPayload | null;
  at: number;
}

const SHOP_CACHE_TTL_MS = 5 * 60_000;

let memoryCache: ShopLinksSessionCache | null = null;
let inFlightUrl = '';
let inFlightPromise: Promise<ShopLinksPayload | null> | null = null;

export function normalizeShopKey(raw: unknown): string {
  return String(raw ?? '').trim().toUpperCase();
}

export function classifyShopLink(rawUrl: unknown): { platform: ShopPlatform; url: string } | null {
  const trimmed = String(rawUrl ?? '').trim();
  if (!trimmed || !trimmed.toLowerCase().startsWith('https://')) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:') return null;
  const host = parsed.hostname.toLowerCase();
  if (!host) return null;

  if (
    host === 'shopee.vn' ||
    host.endsWith('.shopee.vn') ||
    host === 'shope.ee' ||
    host.endsWith('.shope.ee')
  ) {
    return { platform: 'shopee', url: parsed.toString() };
  }
  if (host === 'tiktok.com' || host.endsWith('.tiktok.com')) {
    return { platform: 'tiktok', url: parsed.toString() };
  }
  return null;
}

export function sanitizeShopLink(rawUrl: unknown, expectedPlatform?: ShopPlatform): string {
  const hit = classifyShopLink(rawUrl);
  if (!hit) return '';
  if (expectedPlatform && hit.platform !== expectedPlatform) return '';
  return hit.url;
}

export function getVnTodayYmd(nowMs = Date.now()): string {
  return new Date(nowMs + VN_OFFSET_MS).toISOString().slice(0, 10);
}

export function isValidYmd(raw: unknown): boolean {
  const s = String(raw ?? '').trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

/**
 * Số ngày còn lại tính theo lịch Việt Nam (UTC+7).
 * - > 0: còn N ngày
 * - 0: hết hạn vào cuối ngày hôm nay (vẫn còn hiệu lực trong ngày)
 * - < 0: đã hết hạn
 * - null: ngày hết hạn trống hoặc sai định dạng
 */
export function daysUntilVnExpiry(expiresYmd: unknown, nowMs = Date.now()): number | null {
  const s = String(expiresYmd ?? '').trim();
  if (!isValidYmd(s)) return null;
  const [ey, em, ed] = s.split('-').map(Number);
  const [ty, tm, td] = getVnTodayYmd(nowMs).split('-').map(Number);
  const expUtc = Date.UTC(ey, em - 1, ed);
  const todayUtc = Date.UTC(ty, tm - 1, td);
  return Math.round((expUtc - todayUtc) / DAY_MS);
}

export function isKolVoucherActive(
  entry: ShopKolVoucher | null | undefined,
  nowMs = Date.now(),
): boolean {
  if (!entry || !String(entry.voucher || '').trim()) return false;
  const days = daysUntilVnExpiry(entry.expires, nowMs);
  return days !== null && days >= 0;
}

export function normalizeShopLinksPayload(raw: unknown): ShopLinksPayload | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const rawLinks = obj.links && typeof obj.links === 'object' && !Array.isArray(obj.links)
    ? (obj.links as Record<string, unknown>)
    : {};
  const rawKol = obj.kol && typeof obj.kol === 'object' && !Array.isArray(obj.kol)
    ? (obj.kol as Record<string, unknown>)
    : {};

  const links: Record<string, ShopDesignLinks> = {};
  for (const [k, v] of Object.entries(rawLinks)) {
    const code = normalizeShopKey(k);
    if (!code || !v || typeof v !== 'object') continue;
    const item = v as Record<string, unknown>;
    const shopee = sanitizeShopLink(item.shopee, 'shopee');
    const tiktok = sanitizeShopLink(item.tiktok, 'tiktok');
    if (shopee || tiktok) {
      links[code] = {
        ...(shopee ? { shopee } : {}),
        ...(tiktok ? { tiktok } : {}),
      };
    }
  }

  const kol: Record<string, ShopKolVoucher> = {};
  for (const [k, v] of Object.entries(rawKol)) {
    const code = normalizeShopKey(k);
    if (!code || !v || typeof v !== 'object') continue;
    const item = v as Record<string, unknown>;
    const voucher = String(item.voucher ?? '').trim();
    const expires = String(item.expires ?? '').trim();
    if (voucher) {
      kol[code] = { voucher, expires };
    }
  }

  return {
    v: Number(obj.v) || 1,
    updatedAt: String(obj.updatedAt ?? ''),
    links,
    kol,
  };
}

export function parseShopLinksBulkText(rawText: string): ParsedBulkShopLinksResult {
  const lines = String(rawText ?? '').split(/\r?\n/);
  const map = new Map<string, ParsedBulkShopLinkEntry>();
  const errors: ParsedBulkShopLinkError[] = [];

  for (let i = 0; i < lines.length; i++) {
    const lineNo = i + 1;
    const trimmed = lines[i].trim();
    if (!trimmed) continue;

    const tokens = trimmed.split(/[\s,]+/).filter(Boolean);
    if (tokens.length < 2) {
      errors.push({ lineNo, message: 'Thiếu link Shopee hoặc TikTok.' });
      continue;
    }

    const rawCode = tokens[0];
    if (/^https?:\/\//i.test(rawCode)) {
      errors.push({ lineNo, message: 'Thiếu mã mẫu ở đầu dòng.' });
      continue;
    }

    const code = normalizeShopKey(rawCode);
    if (!code) {
      errors.push({ lineNo, message: 'Mã mẫu không hợp lệ.' });
      continue;
    }

    let shopee = '';
    let tiktok = '';
    let lineError = '';

    for (let j = 1; j < tokens.length; j++) {
      const hit = classifyShopLink(tokens[j]);
      if (!hit) {
        lineError = 'Link không hợp lệ (chỉ nhận https:// thuộc shopee.vn, shope.ee hoặc tiktok.com).';
        break;
      }
      if (hit.platform === 'shopee') {
        if (shopee) {
          lineError = 'Có nhiều hơn 1 link Shopee trên cùng một dòng.';
          break;
        }
        shopee = hit.url;
      } else {
        if (tiktok) {
          lineError = 'Có nhiều hơn 1 link TikTok trên cùng một dòng.';
          break;
        }
        tiktok = hit.url;
      }
    }

    if (lineError) {
      errors.push({ lineNo, message: lineError });
      continue;
    }

    const prev = map.get(code) || { code };
    map.set(code, {
      code,
      ...(shopee ? { shopee } : prev.shopee ? { shopee: prev.shopee } : {}),
      ...(tiktok ? { tiktok } : prev.tiktok ? { tiktok: prev.tiktok } : {}),
    });
  }

  return {
    entries: Array.from(map.values()),
    errors,
  };
}

export function resolveShopLinksUrl(): string {
  let rawR2 = '';
  if (typeof window !== 'undefined') {
    const liveCfg = (window as unknown as { __ITSME_LIVE_CONFIG__?: { storage?: { r2PublicUrl?: string } } })
      .__ITSME_LIVE_CONFIG__;
    if (liveCfg?.storage?.r2PublicUrl) {
      rawR2 = String(liveCfg.storage.r2PublicUrl);
    } else {
      try {
        const cached = localStorage.getItem(SITE_CONFIG.cacheKey);
        if (cached) {
          const parsed = JSON.parse(cached) as { storage?: { r2PublicUrl?: string } };
          if (parsed?.storage?.r2PublicUrl) {
            rawR2 = String(parsed.storage.r2PublicUrl);
          }
        }
      } catch {}
    }
  }
  const base = sanitizePublicR2Url(rawR2 || DEFAULT_STORAGE_CONFIG.r2PublicUrl);
  return `${base}/config/shop-links.json`;
}

function readSessionCache(url: string): ShopLinksSessionCache | null {
  if (memoryCache && memoryCache.url === url && Date.now() - memoryCache.at < SHOP_CACHE_TTL_MS) return memoryCache;
  try {
    if (typeof sessionStorage === 'undefined') return null;
    const raw = sessionStorage.getItem(SESSION_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ShopLinksSessionCache;
    if (!parsed || parsed.url !== url || !(Date.now() - parsed.at < SHOP_CACHE_TTL_MS)) return null;
    const normalized = parsed.data ? normalizeShopLinksPayload(parsed.data) : null;
    memoryCache = { url, data: normalized, at: parsed.at };
    return memoryCache;
  } catch {
    return null;
  }
}

function writeSessionCache(url: string, data: ShopLinksPayload | null): void {
  memoryCache = { url, data, at: Date.now() };
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(SESSION_CACHE_KEY, JSON.stringify(memoryCache));
    }
  } catch {}
}

export async function loadShopLinks(): Promise<ShopLinksPayload | null> {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return null;
  const url = resolveShopLinksUrl();
  const cached = readSessionCache(url);
  if (cached) return cached.data;

  if (inFlightPromise && inFlightUrl === url) {
    return inFlightPromise;
  }

  inFlightUrl = url;
  inFlightPromise = fetch(url, { method: 'GET', cache: 'default' })
    .then(async (res) => {
      if (!res.ok) {
        writeSessionCache(url, null);
        return null;
      }
      const json = await res.json();
      const normalized = normalizeShopLinksPayload(json);
      writeSessionCache(url, normalized);
      return normalized;
    })
    .catch(() => {
      writeSessionCache(url, null);
      return null;
    })
    .finally(() => {
      if (inFlightUrl === url) {
        inFlightPromise = null;
      }
    });

  return inFlightPromise;
}

export function lookupDesignShopLinks(
  payload: ShopLinksPayload | null | undefined,
  code: string,
): ShopDesignLinks | null {
  if (!payload || !payload.links) return null;
  const key = normalizeShopKey(code);
  if (!key) return null;

  const direct = payload.links[key];
  if (direct && (direct.shopee || direct.tiktok)) return direct;

  const norm = normalizeDesignCode(key);
  if (norm && norm !== key) {
    const normHit = payload.links[norm];
    if (normHit && (normHit.shopee || normHit.tiktok)) return normHit;
  }

  const baseFromSub = key.replace(/-P\d+$/i, '');
  if (baseFromSub && baseFromSub !== key) {
    const baseHit = payload.links[baseFromSub] || payload.links[normalizeDesignCode(baseFromSub)];
    if (baseHit && (baseHit.shopee || baseHit.tiktok)) return baseHit;
  }

  return null;
}

export function lookupActiveKolVoucher(
  payload: ShopLinksPayload | null | undefined,
  kolCode: string,
  nowMs = Date.now(),
): ShopKolVoucher | null {
  if (!payload || !payload.kol) return null;
  const key = normalizeShopKey(kolCode);
  if (!key) return null;
  const entry = payload.kol[key];
  if (!isKolVoucherActive(entry, nowMs)) return null;
  return entry;
}

function showShopToast(msg: string): void {
  const fn = (window as unknown as { __ITSME_SHOW_TOAST__?: (m: string) => void }).__ITSME_SHOW_TOAST__;
  if (typeof fn === 'function') fn(msg);
}

function trackMarketClick(code: string, platform: ShopPlatform): void {
  try {
    const trackFn = (
      window as unknown as {
        __ITSME_TRACK__?: (eventType: string, meta?: { targetId?: string; label?: string }) => void;
      }
    ).__ITSME_TRACK__;
    trackFn?.('market_click', { targetId: code, label: platform });
  } catch {}
}

export function renderDetailShopLinks(
  container: HTMLElement,
  payload: ShopLinksPayload | null,
  designCode: string,
): void {
  if (!rule('market.showButtons')) {
    container.replaceChildren();
    container.classList.add('hidden');
    return;
  }

  const code = normalizeShopKey(designCode);
  const links = lookupDesignShopLinks(payload, code);
  const shopeeUrl = sanitizeShopLink(links?.shopee, 'shopee');
  const tiktokUrl = sanitizeShopLink(links?.tiktok, 'tiktok');

  if (!shopeeUrl && !tiktokUrl) {
    container.replaceChildren();
    container.classList.add('hidden');
    return;
  }

  const frag = document.createDocumentFragment();
  const btnRow = document.createElement('div');
  btnRow.className = 'flex flex-wrap items-center gap-1.5';

  const makeLinkBtn = (platform: ShopPlatform, href: string, label: string, cls: string) => {
    const a = document.createElement('a');
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener noreferrer sponsored';
    a.className = cls;
    a.textContent = label;
    a.addEventListener('click', () => {
      trackMarketClick(code, platform);
    });
    return a;
  };

  if (shopeeUrl) {
    btnRow.appendChild(
      makeLinkBtn(
        'shopee',
        shopeeUrl,
        'Shopee',
        'inline-flex flex-1 min-w-[6.5rem] items-center justify-center gap-1 rounded-full border border-[#ee4d2d]/45 bg-[#ee4d2d]/12 px-3 py-1.5 text-xs font-semibold text-[#ee4d2d] transition-colors hover:bg-[#ee4d2d] hover:text-white',
      ),
    );
  }

  if (tiktokUrl) {
    btnRow.appendChild(
      makeLinkBtn(
        'tiktok',
        tiktokUrl,
        'TikTok Shop',
        'inline-flex flex-1 min-w-[6.5rem] items-center justify-center gap-1 rounded-full border border-rule bg-paper px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-accent hover:text-accent',
      ),
    );
  }

  frag.appendChild(btnRow);

  // Chỉ hiện mã giảm Shopee khi có nút Shopee và khách có dấu KOL còn hạn
  if (shopeeUrl) {
    const kolCode = getKolCode();
    const activeVoucher = kolCode ? lookupActiveKolVoucher(payload, kolCode) : null;
    if (activeVoucher) {
      const voucherBtn = document.createElement('button');
      voucherBtn.type = 'button';
      voucherBtn.className =
        'inline-flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-dashed border-[#ee4d2d]/45 bg-[#ee4d2d]/8 px-3 py-1 text-left text-[11px] text-ink transition-colors hover:border-[#ee4d2d]';

      const leftSpan = document.createElement('span');
      leftSpan.className = 'truncate';
      leftSpan.append(document.createTextNode('Mã giảm Shopee: '));
      const codeStrong = document.createElement('strong');
      codeStrong.className = 'font-mono font-bold text-[#ee4d2d]';
      codeStrong.textContent = activeVoucher.voucher;
      leftSpan.append(codeStrong);

      const hintSpan = document.createElement('span');
      hintSpan.className = 'shrink-0 text-[10px] text-muted';
      hintSpan.textContent = 'Chạm để chép';

      voucherBtn.append(leftSpan, hintSpan);
      voucherBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(activeVoucher.voucher);
          hintSpan.textContent = '✓ Đã chép';
          showShopToast(`✓ Đã chép mã giảm Shopee: ${activeVoucher.voucher}`);
          window.setTimeout(() => {
            hintSpan.textContent = 'Chạm để chép';
          }, 2000);
        } catch {}
      });

      frag.appendChild(voucherBtn);
    }
  }

  container.replaceChildren(frag);
  container.classList.remove('hidden');
}

export function mountDetailShopLinks(
  container: HTMLElement | null,
  initialCode: string,
): void {
  if (!container) return;
  let currentCode = normalizeShopKey(initialCode);
  let latestPayload: ShopLinksPayload | null = null;
  let disposed = false;

  const paint = () => {
    if (disposed || !container.isConnected) return;
    renderDetailShopLinks(container, latestPayload, currentCode);
  };

  const refreshAndPaint = () => {
    void loadShopLinks().then((data) => {
      latestPayload = data;
      paint();
    });
  };

  if (container.dataset.shopLinksBound === 'true') {
    container.dataset.shopLinksCode = currentCode;
    container.dispatchEvent(new CustomEvent('itsme:shop-links-code', { detail: { code: currentCode } }));
    return;
  }

  container.dataset.shopLinksBound = 'true';
  container.dataset.shopLinksCode = currentCode;

  const onConfigUpdated = () => {
    refreshAndPaint();
  };

  const onStudioSourceUpdated = (ev: Event) => {
    const nextCode = normalizeShopKey((ev as CustomEvent<{ code?: string }>).detail?.code || '');
    if (nextCode) {
      currentCode = nextCode;
      container.dataset.shopLinksCode = currentCode;
      paint();
    }
  };

  const onCodeUpdate = (ev: Event) => {
    const nextCode = normalizeShopKey((ev as CustomEvent<{ code?: string }>).detail?.code || '');
    if (nextCode) {
      currentCode = nextCode;
      paint();
    }
  };

  window.addEventListener('itsme:config-updated', onConfigUpdated);
  window.addEventListener('itsme:studio-source-updated', onStudioSourceUpdated);
  container.addEventListener('itsme:shop-links-code', onCodeUpdate);

  document.addEventListener(
    'astro:before-swap',
    () => {
      disposed = true;
      window.removeEventListener('itsme:config-updated', onConfigUpdated);
      window.removeEventListener('itsme:studio-source-updated', onStudioSourceUpdated);
      container.removeEventListener('itsme:shop-links-code', onCodeUpdate);
    },
    { once: true },
  );

  refreshAndPaint();
}
