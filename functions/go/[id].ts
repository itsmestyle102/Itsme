import {
  toVnDay,
  type Env,
  type PagesFunction,
  type StoredBatchPayload,
} from '../_lib/env';

// Giữ khớp DEFAULT_STORAGE_CONFIG.r2PublicUrl trong src/config/site.ts
const R2_PUBLIC_URL = 'https://img.itsme.style';
const SITE_CONFIG_URL = `${R2_PUBLIC_URL}/config/site-config.json`;

const VISITOR_ID_RE = /^v_[a-zA-Z0-9]{16}$/;
const BOT_UA_RE =
  /bot\b|crawler|crawl\b|spider|slurp|headless|phantomjs|playwright|puppeteer|selenium|lighthouse|pagespeed|gtmetrix|pingdom|facebookexternalhit|facebot|prerender|curl\/|wget\/|python-requests|go-http-client|scrapy/i;
const BOT_FALSE_POSITIVE_RE = /\bcubot\b/i;

interface PublicPromoItem {
  id?: unknown;
  enabled?: unknown;
  title?: unknown;
  partner?: unknown;
  targetUrl?: unknown;
}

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

function parseSafeHttpUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

/** Trình duyệt tải trước trang khi khách mới lướt qua nút: không phải lượt bấm. */
function isPrefetch(request: Request): boolean {
  const purpose = `${request.headers.get('Sec-Purpose') || ''} ${request.headers.get('Purpose') || ''} ${request.headers.get('X-Moz') || ''}`;
  return /prefetch|prerender|preview/i.test(purpose);
}

function redirect302(location: string): Response {
  return new Response(null, {
    status: 302,
    headers: {
      Location: location,
      'Cache-Control': 'no-store',
    },
  });
}

export const onRequestGet: PagesFunction<Env, 'id'> = async ({
  request,
  env,
  params,
  waitUntil,
}) => {
  const rawParam = Array.isArray(params.id) ? params.id[0] || '' : params.id || '';
  let promoId = '';
  try {
    promoId = decodeURIComponent(String(rawParam)).trim();
  } catch {
    promoId = String(rawParam).trim();
  }
  if (!promoId) {
    return redirect302('/');
  }

  let matched: PublicPromoItem | null = null;
  try {
    const res = await fetch(SITE_CONFIG_URL, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      return redirect302('/');
    }
    const config = (await res.json()) as { promoLinks?: unknown };
    if (Array.isArray(config?.promoLinks)) {
      for (const entry of config.promoLinks) {
        if (!entry || typeof entry !== 'object') continue;
        const item = entry as PublicPromoItem;
        if (item.enabled === false) continue;
        if (String(item.id || '').trim() === promoId) {
          matched = item;
          break;
        }
      }
    }
  } catch {
    return redirect302('/');
  }

  if (!matched) {
    return redirect302('/');
  }

  const targetUrl = parseSafeHttpUrl(matched.targetUrl);
  if (!targetUrl) {
    return redirect302('/');
  }

  let visitor = '';
  try {
    visitor = (new URL(request.url).searchParams.get('v') || '').trim();
  } catch {}

  const ua = request.headers.get('User-Agent') || '';
  if (env.STATS_DB && VISITOR_ID_RE.test(visitor) && !isBotUserAgent(ua) && !isPrefetch(request)) {
    const now = Date.now();
    const day = toVnDay(now);
    const title = cleanField(matched.title, 140);
    const partner = cleanField(matched.partner, 140);
    const combinedLabel =
      title && partner && title.toLowerCase() !== partner.toLowerCase()
        ? `${title} • ${partner}`
        : title || partner;

    const storedPayload: StoredBatchPayload = {
      d: 0,
      n: 0,
      e: [
        {
          t: 'promo_click',
          i: cleanField(promoId, 80),
          l: cleanField(combinedLabel, 140),
          s: '',
          p: cleanField(`/go/${promoId}`, 120),
          at: now,
        },
      ],
    };

    try {
      waitUntil(
        env.STATS_DB.prepare(
          'INSERT INTO batches (at, day, visitor, payload) VALUES (?, ?, ?, ?)',
        )
          .bind(now, day, visitor, JSON.stringify(storedPayload))
          .run()
          .catch(() => {}),
      );
    } catch {
      // Thiếu D1 hay lỗi D1 vẫn chuyển trang
    }
  }

  return redirect302(targetUrl);
};
