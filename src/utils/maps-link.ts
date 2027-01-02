import { SITE_CONFIG } from '../config/site';

export const DEFAULT_MAPS_URL = SITE_CONFIG.mapsUrl;
export const LEGACY_MAPS_URL_RE = /^https?:\/\/maps\.google\.com\/\?q=80\+Ba\+Trieu\+Hue\+Vietnam\/?$/i;

function escAttr(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function normalizeMapsUrl(raw?: unknown, fallback = DEFAULT_MAPS_URL): string {
  const s = String(raw || '').trim();
  if (!s || !/^https?:\/\//i.test(s) || LEGACY_MAPS_URL_RE.test(s)) {
    return fallback;
  }
  return s;
}

export function getLiveMapsUrl(fallback = DEFAULT_MAPS_URL): string {
  if (typeof window !== 'undefined') {
    const live = (window as any).__ITSME_LIVE_CONFIG__?.marketing?.contact?.mapsUrl;
    if (live) return normalizeMapsUrl(live, fallback);
    try {
      const raw = localStorage.getItem(SITE_CONFIG.cacheKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.marketing?.contact?.mapsUrl) {
          return normalizeMapsUrl(parsed.marketing.contact.mapsUrl, fallback);
        }
      }
    } catch {}
  }
  return normalizeMapsUrl(fallback, DEFAULT_MAPS_URL);
}

const SP = '(?:\\s|&nbsp;|\\u00a0)+';
const OPT_SP = '(?:\\s|&nbsp;|\\u00a0)*';
const DASH = `${OPT_SP}[-–—]${OPT_SP}`;

// Matches Vietnamese & English mentions of ITSME's 80 Bà Triệu store address inside plain HTML text nodes.
const STORE_ADDRESS_RE = new RegExp(
  `(?:(?:(?:Cửa${SP}hàng|Store)${SP})?(?:ITSME|Itsme)(?:${SP}Store)?(?:${DASH}|${SP}))?` +
    `80${SP}(?:Bà${SP}Triệu|Ba${SP}Trieu)` +
    `(?:,${OPT_SP}(?:TP\\.${OPT_SP}Huế|TP${SP}Huế|Huế|Hue${SP}City|Hue))?`,
  'gi',
);

const HTML_TAG_OR_ANCHOR_RE = /(<a\b[^>]*>[\s\S]*?<\/a>|<[^>]+>)/gi;

export interface LinkStoreAddressOptions {
  url?: string;
  place?: string;
  className?: string;
}

export function linkStoreAddressHtml(
  html: string,
  opts: LinkStoreAddressOptions = {},
): string {
  if (!html) return '';
  const safeUrl = escAttr(normalizeMapsUrl(opts.url));
  const safePlace = opts.place ? ` data-track-place="${escAttr(opts.place)}"` : '';
  const safeClass = escAttr(
    opts.className ||
      'underline decoration-current/45 underline-offset-2 transition-colors hover:text-accent',
  );

  return html
    .split(HTML_TAG_OR_ANCHOR_RE)
    .map((part) => {
      if (!part) return part;
      if (part.startsWith('<')) return part;
      return part.replace(
        STORE_ADDRESS_RE,
        (match) =>
          `<a href="${safeUrl}" data-maps-link${safePlace} target="_blank" rel="noopener noreferrer" class="${safeClass}">${match}</a>`,
      );
    })
    .join('');
}
