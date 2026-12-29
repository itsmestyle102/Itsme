import { toVnDay, type Env, type PagesFunction } from '../_lib/env';

// Giữ khớp DEFAULT_STORAGE_CONFIG.r2PublicUrl trong src/config/site.ts và functions/go/[id].ts
const R2_PUBLIC_URL = 'https://img.itsme.style';
const SITE_CONFIG_URL = `${R2_PUBLIC_URL}/config/site-config.json`;

const KOL_COOKIE_NAME = 'itsme_kol';
const DEFAULT_KOL_TRACK_DAYS = 30;
const MIN_KOL_TRACK_DAYS = 1;
const MAX_KOL_TRACK_DAYS = 365;

const KOL_CODE_RE = /^[A-Z0-9][A-Z0-9_-]{0,23}$/;
const SAFE_DESIGN_SLUG_RE = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/;

const BOT_OR_PREVIEW_UA_RE =
  /bot\b|crawler|crawl\b|spider|slurp|headless|phantomjs|playwright|puppeteer|selenium|lighthouse|pagespeed|gtmetrix|pingdom|facebookexternalhit|facebookcatalog|facebot|meta-externalagent|meta-externalfetcher|whatsapp|telegrambot|twitterbot|discordbot|slackbot|linkedinbot|pinterestbot|skypeuripreview|vkshare|viber|embedly|iframely|linkpreview|link-preview|zalo[-_ ]?link[-_ ]?preview|zalobot|prerender|curl\/|wget\/|python-requests|python-urllib|go-http-client|okhttp|apache-httpclient|java\/|axios\/|node-fetch|undici|scrapy/i;
const BOT_FALSE_POSITIVE_RE = /\bcubot\b/i;

interface AssetsBinding {
  fetch(input: Request | string | URL, init?: RequestInit): Promise<Response>;
}

interface KolRedirectEnv extends Env {
  ASSETS?: AssetsBinding;
}

interface KolDbRow {
  code: string;
  active: number;
  expires_at: string | null;
}

function cleanKolCode(raw: unknown): string {
  const code = String(raw ?? '').trim().toUpperCase();
  if (!code || !KOL_CODE_RE.test(code)) return '';
  return code;
}

function isPrefetchRequest(request: Request): boolean {
  const purposeHeaders = [
    request.headers.get('Sec-Purpose'),
    request.headers.get('Purpose'),
    request.headers.get('X-Purpose'),
    request.headers.get('X-Moz'),
  ];
  return purposeHeaders.some((val) => typeof val === 'string' && /prefetch/i.test(val));
}

function isBotOrLinkPreview(request: Request): boolean {
  const ua = (request.headers.get('User-Agent') || '').trim();
  if (!ua) return true;
  if (!BOT_FALSE_POSITIVE_RE.test(ua)) {
    if (BOT_OR_PREVIEW_UA_RE.test(ua)) return true;
    // Zalo / trình thu thập xem trước gửi UA không phải trình duyệt hoặc "(compatible; ...)"
    if (/^zalo\b/i.test(ua)) return true;
    if (/\(\s*compatible\s*;/i.test(ua) && !/\b(?:MSIE|Trident)\b/i.test(ua)) return true;
  }
  const secFetchMode = (request.headers.get('Sec-Fetch-Mode') || '').trim().toLowerCase();
  if (secFetchMode && secFetchMode !== 'navigate' && secFetchMode !== 'nested-navigate') {
    return true;
  }
  return false;
}

function normalizeExpiryYmd(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null;
  const s = String(raw).trim();
  if (!s) return null;
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  }
  const dmyMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (dmyMatch) {
    return `${dmyMatch[3]}-${dmyMatch[2]!.padStart(2, '0')}-${dmyMatch[1]!.padStart(2, '0')}`;
  }
  const parsed = Date.parse(s);
  if (Number.isFinite(parsed)) {
    return toVnDay(parsed);
  }
  return '0000-00-00';
}

function isKolExpired(expiresAt: unknown, todayVn: string): boolean {
  const ymd = normalizeExpiryYmd(expiresAt);
  if (ymd === null) return false;
  return ymd < todayVn;
}

async function fetchKolTrackDays(): Promise<number> {
  try {
    const res = await fetch(SITE_CONFIG_URL, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return DEFAULT_KOL_TRACK_DAYS;
    const config = (await res.json()) as { bizRules?: Record<string, unknown> };
    const raw = config?.bizRules?.['kol.trackDays'];
    const num = typeof raw === 'number' ? raw : Number(raw);
    if (
      Number.isFinite(num) &&
      num >= MIN_KOL_TRACK_DAYS &&
      num <= MAX_KOL_TRACK_DAYS
    ) {
      return Math.round(num);
    }
  } catch {}
  return DEFAULT_KOL_TRACK_DAYS;
}

function buildKolCookieHeader(code: string, nowMs: number, trackDays: number): string {
  const maxAgeSec = Math.max(1, Math.round(trackDays * 86_400));
  const expiresUtc = new Date(nowMs + maxAgeSec * 1000).toUTCString();
  return `${KOL_COOKIE_NAME}=${code}.${nowMs}; Max-Age=${maxAgeSec}; Expires=${expiresUtc}; Path=/; Secure; SameSite=Lax`;
}

function normalizeDesignCode(raw: string): string {
  const s = String(raw || '').trim().toUpperCase().replace(/^#/, '');
  if (!s) return '';
  const m = s.match(/^(?:ITSME[-_\s]*)?0*(\d+)$/i);
  if (m) {
    const num = Number.parseInt(m[1]!, 10);
    if (!Number.isNaN(num) && num > 0) {
      return `ITSME-${String(num).padStart(3, '0')}`;
    }
  }
  return s;
}

function slugifyDesignId(text: string): string {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w-]+/g, '')
    .replace(/--+/g, '-')
    .replace(/^-+/, '')
    .replace(/-+$/, '');
}

/** Băm kèm khóa bí mật để không dò ngược ra IP; không nhận mã khách từ URL (chống bơm lượt bấm). */
async function computeHashedVisitorId(request: Request, day: string, salt: string): Promise<string> {
  const ip =
    (request.headers.get('CF-Connecting-IP') || '').trim() ||
    (request.headers.get('X-Forwarded-For') || '').split(',')[0]?.trim() ||
    '';
  const ua = (request.headers.get('User-Agent') || '').trim();
  const data = new TextEncoder().encode(`${salt}|${ip}|${ua}|${day}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  const bytes = new Uint8Array(digest);
  let hex = '';
  for (let i = 0; i < 8 && i < bytes.length; i++) {
    hex += (bytes[i] ?? 0).toString(16).padStart(2, '0');
  }
  return `h_${hex}`;
}

async function probeStaticDesignPage(
  slug: string,
  requestOrigin: string,
  env: KolRedirectEnv,
): Promise<boolean> {
  if (!slug || !SAFE_DESIGN_SLUG_RE.test(slug)) return false;
  const targetUrl = new URL(`/image/${encodeURIComponent(slug)}`, requestOrigin);
  if (targetUrl.origin !== requestOrigin) return false;

  const fetchAsset = (u: URL): Promise<Response> =>
    env.ASSETS && typeof env.ASSETS.fetch === 'function'
      ? env.ASSETS.fetch(new Request(u.toString(), { method: 'GET' }))
      : fetch(u.toString(), { method: 'GET', redirect: 'manual' });

  try {
    const res = await fetchAsset(targetUrl);
    if (res.status === 200) return true;
    if (res.status === 301 || res.status === 302 || res.status === 307 || res.status === 308) {
      const loc = (res.headers.get('Location') || '').trim();
      if (!loc) return false;
      const nextUrl = new URL(loc, requestOrigin);
      if (nextUrl.origin !== requestOrigin || !nextUrl.pathname.startsWith('/image/')) {
        return false;
      }
      const res2 = await fetchAsset(nextUrl);
      return res2.status === 200;
    }
  } catch {}
  return false;
}

async function resolveDesignDestination(
  rawDesign: string,
  kolCode: string,
  requestOrigin: string,
  env: KolRedirectEnv,
): Promise<string> {
  const cleaned = rawDesign.replace(/[\u0000-\u001F]/g, '').trim();
  const encodedKol = encodeURIComponent(kolCode);
  if (!cleaned || cleaned === '.' || cleaned === '..') {
    return `/?kol=${encodedKol}`;
  }

  const normCode = normalizeDesignCode(cleaned);
  const normSlug = slugifyDesignId(normCode);

  if (normSlug && (await probeStaticDesignPage(normSlug, requestOrigin, env))) {
    return `/image/${encodeURIComponent(normSlug)}?kol=${encodedKol}`;
  }

  if (
    cleaned !== normSlug &&
    SAFE_DESIGN_SLUG_RE.test(cleaned) &&
    (await probeStaticDesignPage(cleaned, requestOrigin, env))
  ) {
    return `/image/${encodeURIComponent(cleaned)}?kol=${encodedKol}`;
  }

  return `/xem?code=${encodeURIComponent(cleaned)}&kol=${encodedKol}`;
}

function ensureSameOriginLocation(location: string, requestOrigin: string): string {
  if (!location.startsWith('/') || location.startsWith('//') || location.startsWith('/\\')) {
    return '/';
  }
  try {
    const parsed = new URL(location, requestOrigin);
    if (parsed.origin !== requestOrigin) return '/';
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return '/';
  }
}

function redirect302(location: string, cookieHeader?: string): Response {
  const headers = new Headers({
    Location: location,
    'Cache-Control': 'no-store',
  });
  if (cookieHeader) {
    headers.set('Set-Cookie', cookieHeader);
  }
  return new Response(null, {
    status: 302,
    headers,
  });
}

export const onRequestGet: PagesFunction<KolRedirectEnv, 'path'> = async ({
  request,
  env,
  params,
  waitUntil,
}) => {
  if (!env.STATS_DB) {
    return redirect302('/');
  }

  let requestOrigin = 'https://itsme.style';
  try {
    requestOrigin = new URL(request.url).origin;
  } catch {}

  const rawPath = params.path;
  const rawParts = Array.isArray(rawPath)
    ? rawPath
    : typeof rawPath === 'string'
      ? rawPath.split('/')
      : [];

  const segments: string[] = [];
  for (const part of rawParts) {
    const trimmed = String(part ?? '').trim();
    if (!trimmed) continue;
    try {
      segments.push(decodeURIComponent(trimmed).trim());
    } catch {
      segments.push(trimmed);
    }
  }

  if (segments.length === 0) {
    return redirect302('/');
  }

  const kolCode = cleanKolCode(segments[0]);
  if (!kolCode) {
    return redirect302('/');
  }

  const now = Date.now();
  const todayVn = toVnDay(now);

  let row: KolDbRow | null = null;
  try {
    row = await env.STATS_DB.prepare(
      'SELECT code, active, expires_at FROM kols WHERE code = ? LIMIT 1',
    )
      .bind(kolCode)
      .first<KolDbRow>();
  } catch {
    return redirect302('/');
  }

  if (!row || Number(row.active) !== 1 || isKolExpired(row.expires_at, todayVn)) {
    return redirect302('/');
  }

  const canonicalCode = cleanKolCode(row.code) || kolCode;
  const isPrefetch = isPrefetchRequest(request);
  const rawDesignSegment = segments.length === 2 ? segments[1] || '' : '';

  const [trackDays, targetPath] = await Promise.all([
    isPrefetch ? Promise.resolve(DEFAULT_KOL_TRACK_DAYS) : fetchKolTrackDays(),
    rawDesignSegment
      ? resolveDesignDestination(rawDesignSegment, canonicalCode, requestOrigin, env)
      : Promise.resolve(`/?kol=${encodeURIComponent(canonicalCode)}`),
  ]);

  if (request.method === 'GET' && !isPrefetch && !isBotOrLinkPreview(request)) {
    try {
      const visitor = await computeHashedVisitorId(request, todayVn, env.STATS_KEY || '');
      waitUntil(
        env.STATS_DB.prepare(
          'INSERT OR IGNORE INTO kol_clicks (kol, day, visitor) VALUES (?, ?, ?)',
        )
          .bind(canonicalCode, todayVn, visitor)
          .run()
          .catch(() => {}),
      );
    } catch {
      // Lỗi ghi D1 không bao giờ chặn chuyển trang của khách
    }
  }

  const safeLocation = ensureSameOriginLocation(targetPath, requestOrigin);
  const cookieHeader = isPrefetch
    ? undefined
    : buildKolCookieHeader(canonicalCode, now, trackDays);

  return redirect302(safeLocation, cookieHeader);
};

export const onRequestHead: PagesFunction<KolRedirectEnv, 'path'> = onRequestGet;
