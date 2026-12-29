import { jsonResponse, toVnDay, type Env, type PagesFunction } from '../_lib/env';

// Giữ khớp DEFAULT_STORAGE_CONFIG.r2PublicUrl trong src/config/site.ts và functions/go/[id].ts
const R2_PUBLIC_URL = 'https://img.itsme.style';
const SITE_CONFIG_URL = `${R2_PUBLIC_URL}/config/site-config.json`;

const KOL_COOKIE_NAME = 'itsme_kol';
const DEFAULT_KOL_TRACK_DAYS = 30;
const MIN_KOL_TRACK_DAYS = 1;
const MAX_KOL_TRACK_DAYS = 365;
const KOL_CODE_RE = /^[A-Z0-9][A-Z0-9_-]{0,23}$/;

interface KolPerkRow {
  code: string;
  name: string;
  perk_vi: string;
  perk_en: string;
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

/**
 * Cookie giữ mốc lúc khách bấm link, không phải lúc ghé lại: hạn nhớ KOL không bị kéo dài mãi.
 * Trả '' khi cookie đang có đã đủ (cùng mã, mốc không cũ hơn) hoặc mốc của khách đã quá hạn.
 */
function buildKolCookieHeader(
  request: Request,
  code: string,
  clientAt: number,
  nowMs: number,
  trackDays: number,
): string {
  const ttlMs = trackDays * 86_400_000;
  const old = /(?:^|;\s*)itsme_kol=([A-Z0-9_-]+)\.(\d+)/.exec(request.headers.get('Cookie') || '');
  const oldAt = old && old[1] === code ? Math.min(Number(old[2]), nowMs) : 0;
  const hasClientAt = Number.isFinite(clientAt) && clientAt > 0;
  const at = hasClientAt ? Math.min(clientAt, nowMs) : oldAt || nowMs;
  if (at <= oldAt || at + ttlMs <= nowMs) return '';
  const maxAgeSec = Math.max(1, Math.round((at + ttlMs - nowMs) / 1000));
  const expiresUtc = new Date(at + ttlMs).toUTCString();
  return `${KOL_COOKIE_NAME}=${code}.${at}; Max-Age=${maxAgeSec}; Expires=${expiresUtc}; Path=/; Secure; SameSite=Lax`;
}

function cleanText(raw: unknown, maxLen: number): string {
  return String(raw ?? '')
    .replace(/[\u0000-\u001F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  if (!env.STATS_DB) {
    return jsonResponse({ ok: false }, 200);
  }

  let rawCode = '';
  try {
    rawCode = new URL(request.url).searchParams.get('code') || '';
  } catch {
    return jsonResponse({ ok: false }, 200);
  }

  const kolCode = cleanKolCode(rawCode);
  if (!kolCode) {
    return jsonResponse({ ok: false }, 200);
  }

  const now = Date.now();
  const todayVn = toVnDay(now);

  let row: KolPerkRow | null = null;
  try {
    row = await env.STATS_DB.prepare(
      'SELECT code, name, perk_vi, perk_en, active, expires_at FROM kols WHERE code = ? LIMIT 1',
    )
      .bind(kolCode)
      .first<KolPerkRow>();
  } catch {
    return jsonResponse({ ok: false }, 200);
  }

  if (!row || Number(row.active) !== 1 || isKolExpired(row.expires_at, todayVn)) {
    return jsonResponse({ ok: false }, 200);
  }

  const canonicalCode = cleanKolCode(row.code) || kolCode;
  const isPrefetch = isPrefetchRequest(request);
  const trackDays = isPrefetch ? DEFAULT_KOL_TRACK_DAYS : await fetchKolTrackDays();
  const clientAt = Number(new URL(request.url).searchParams.get('at'));
  const cookie = isPrefetch
    ? ''
    : buildKolCookieHeader(request, canonicalCode, clientAt, now, trackDays);
  const extraHeaders: Record<string, string> | undefined = cookie ? { 'Set-Cookie': cookie } : undefined;

  return jsonResponse(
    {
      ok: true,
      code: canonicalCode,
      name: cleanText(row.name, 80),
      perkVi: cleanText(row.perk_vi, 160),
      perkEn: cleanText(row.perk_en, 160),
    },
    200,
    extraHeaders,
  );
};
