import {
  jsonResponse,
  toVnDay,
  type Env,
  type PagesFunction,
  type StoredBatchPayload,
  type TrackBatchEvent,
} from '../_lib/env';

const ALLOWED_ORIGINS = new Set(['https://itsme.style', 'https://www.itsme.style']);
const MAX_EVENTS_PER_BATCH = 40;
const MAX_BODY_BYTES = 16_384;
const PAST_WINDOW_MS = 48 * 3_600_000;
const FUTURE_WINDOW_MS = 5 * 60_000;
const VISITOR_ID_RE = /^v_[a-zA-Z0-9]{16}$/;

const BOT_UA_RE =
  /bot\b|crawler|crawl\b|spider|slurp|headless|phantomjs|playwright|puppeteer|selenium|lighthouse|pagespeed|gtmetrix|pingdom|facebookexternalhit|facebot|prerender|curl\/|wget\/|python-requests|go-http-client|scrapy/i;
const BOT_FALSE_POSITIVE_RE = /\bcubot\b/i;

// Đủ 30 tên sự kiện thuộc mục C (15 tên cũ + 15 tên mới)
const ALLOWED_EVENTS = new Set<string>([
  // Tên đang có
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
  // Tên mới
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

function isBotUserAgent(ua: string): boolean {
  const trimmed = ua.trim();
  if (!trimmed) return true;
  if (BOT_FALSE_POSITIVE_RE.test(trimmed)) return false;
  return BOT_UA_RE.test(trimmed);
}

function cleanField(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string' && typeof raw !== 'number') return '';
  return String(raw)
    .replace(/[\u0000-\u001F]/g, ' ')
    .trim()
    .slice(0, maxLen);
}

async function readBodyWithinLimit(request: Request, maxBytes: number): Promise<string | null> {
  const contentLength = request.headers.get('Content-Length');
  if (contentLength !== null) {
    const parsedLen = Number(contentLength);
    if (!Number.isFinite(parsedLen) || parsedLen < 0 || parsedLen > maxBytes) {
      return null;
    }
  }
  if (!request.body) return '';

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        if (total > maxBytes) {
          try {
            await reader.cancel();
          } catch {}
          return null;
        }
        chunks.push(value);
      }
    }
  } finally {
    try {
      reader.releaseLock();
    } catch {}
  }

  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(merged);
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const origin = (request.headers.get('Origin') || '').trim().toLowerCase();
  if (!ALLOWED_ORIGINS.has(origin)) {
    return jsonResponse({ ok: false }, 403);
  }

  const ua = request.headers.get('User-Agent') || '';
  if (isBotUserAgent(ua)) {
    return jsonResponse({ ok: true }, 200);
  }

  if (!env.STATS_DB) {
    return jsonResponse({ ok: false }, 503);
  }

  let rawBody: string | null;
  try {
    rawBody = await readBodyWithinLimit(request, MAX_BODY_BYTES);
  } catch {
    return jsonResponse({ ok: false }, 400);
  }
  if (rawBody === null) {
    return jsonResponse({ ok: false }, 413);
  }
  if (!rawBody) {
    return jsonResponse({ ok: false }, 400);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    return jsonResponse({ ok: false }, 400);
  }

  if (!parsed || typeof parsed !== 'object') {
    return jsonResponse({ ok: false }, 400);
  }

  const body = parsed as Record<string, unknown>;
  const visitor = typeof body.v === 'string' ? body.v.trim() : '';
  if (!VISITOR_ID_RE.test(visitor)) {
    return jsonResponse({ ok: false }, 400);
  }

  const rawEvents = body.e;
  if (
    !Array.isArray(rawEvents) ||
    rawEvents.length === 0 ||
    rawEvents.length > MAX_EVENTS_PER_BATCH
  ) {
    return jsonResponse({ ok: false }, 400);
  }

  const now = Date.now();
  const minAt = now - PAST_WINDOW_MS;
  const maxAt = now + FUTURE_WINDOW_MS;

  const events: TrackBatchEvent[] = [];
  for (const item of rawEvents) {
    if (!item || typeof item !== 'object') {
      return jsonResponse({ ok: false }, 400);
    }
    const ev = item as Record<string, unknown>;
    const t = cleanField(ev.t, 30);
    if (!ALLOWED_EVENTS.has(t)) {
      return jsonResponse({ ok: false }, 400);
    }
    const i = cleanField(ev.i, 80);
    const l = cleanField(ev.l, 140);
    const s = cleanField(ev.s, 80);
    const p = cleanField(ev.p, 120);
    const rawAt = Number(ev.at);
    const at =
      Number.isFinite(rawAt) && rawAt >= minAt && rawAt <= maxAt ? Math.trunc(rawAt) : now;

    events.push({ t, i, l, s, p, at });
  }

  const d: 0 | 1 = body.d === 1 ? 1 : 0;
  const n: 0 | 1 = body.n === 1 ? 1 : 0;
  const storedPayload: StoredBatchPayload = { d, n, e: events };
  const day = toVnDay(now);

  try {
    await env.STATS_DB.prepare(
      'INSERT INTO batches (at, day, visitor, payload) VALUES (?, ?, ?, ?)',
    )
      .bind(now, day, visitor, JSON.stringify(storedPayload))
      .run();
    return jsonResponse({ ok: true }, 200);
  } catch {
    return jsonResponse({ ok: false }, 503);
  }
};
