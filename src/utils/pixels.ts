/**
 * Công cụ quảng cáo (gói 07): GA4 (có sẵn qua GTM), Meta, TikTok, Clarity chạy âm thầm trên trang khách.
 * - Sự kiện lấy từ cùng bộ đếm của web (CustomEvent `itsme:track` do attribution.ts phát, đã bỏ lượt nội bộ).
 * - Không gửi SĐT, email, mã khách, từ khóa tìm kiếm: chỉ tên sự kiện và mã mẫu áo.
 * - Không chạy ở /admin, /admin1, /ql, /kol.
 */
import { rule } from './biz-rules';

export type AdTool = 'meta' | 'tiktok' | 'clarity';

export const AD_ID_PATTERNS: Record<AdTool, RegExp> = {
  meta: /^\d{10,20}$/,
  tiktok: /^[A-Z0-9]{15,30}$/,
  clarity: /^[a-z0-9]{8,16}$/,
};

/** Trả câu báo lỗi cho /admin; chuỗi rỗng là hợp lệ (để trống = tắt). */
export function adIdError(ruleKey: string, value: string): string {
  const tool = ruleKey.replace(/^ads\./, '') as AdTool;
  const pattern = ruleKey.startsWith('ads.') ? AD_ID_PATTERNS[tool] : undefined;
  if (!pattern || !value || pattern.test(value)) return '';
  const hint = {
    meta: 'Mã Meta chỉ gồm chữ số (10 đến 20 số)',
    tiktok: 'Mã TikTok gồm chữ IN HOA và số (khoảng 20 ký tự)',
    clarity: 'Mã Clarity gồm chữ thường và số (khoảng 10 ký tự)',
  }[tool];
  return `${hint}. Chỉ dán riêng mã, không dán cả đoạn code.`;
}

const GA4_ID = 'G-VSVJQ3TL14';
const PRIVATE_PATH_RE = /^\/(admin1?|ql|kol)(\/|\.html|$)/i;
/** Chỉ các sự kiện này được kèm mã mẫu áo; sự kiện gửi form không kèm gì. */
const DESIGN_EVENTS = new Set([
  'design_view', 'design_like', 'design_share', 'design_copy', 'design_zoom', 'print_view', 'print_try',
  'studio_pick', 'ar_try', 'zalo_click', 'messenger_click', 'booking_open',
]);
const META_EVENTS: Record<string, string> = {
  design_view: 'ViewContent',
  design_like: 'AddToWishlist',
  studio_pick: 'CustomizeProduct',
  ar_try: 'CustomizeProduct',
  zalo_click: 'Contact',
  messenger_click: 'Contact',
  booking_open: 'InitiateCheckout',
  booking_submit: 'Lead',
  survey_submit: 'Lead',
  lucky_submit: 'Lead',
};
const TIKTOK_EVENTS: Record<string, string> = {
  design_view: 'ViewContent',
  design_like: 'AddToWishlist',
  zalo_click: 'Contact',
  messenger_click: 'Contact',
  booking_open: 'InitiateCheckout',
  booking_submit: 'SubmitForm',
  survey_submit: 'SubmitForm',
  lucky_submit: 'SubmitForm',
};

type Tool = AdTool | 'ga4';
interface AdEvent { t: string; i: string }

const BACKLOG_MAX = 50;
const backlog: AdEvent[] = [];
const started = new Set<Tool>();
const lastPagePath: Partial<Record<Tool, string>> = {};
let skipCheck: (path?: string) => boolean = () => false;
let bound = false;
let pageReady = false;

const w = () => window as any;

function isAllowedHere(): boolean {
  return !PRIVATE_PATH_RE.test(window.location.pathname) && !skipCheck(window.location.pathname);
}

function adId(tool: AdTool): string {
  if (!rule(`ads.${tool}On`)) return '';
  const id = String(rule(`ads.${tool}`) || '').trim();
  return AD_ID_PATTERNS[tool].test(id) ? id : '';
}

function addScript(src: string): void {
  const s = document.createElement('script');
  s.async = true;
  s.src = src;
  document.head.appendChild(s);
}

function maskForClarity(): void {
  document
    .querySelectorAll('form, input, textarea, select, [role="dialog"], [aria-modal="true"]')
    .forEach((el) => el.setAttribute('data-clarity-mask', 'true'));
}

function loadMeta(id: string): void {
  if (!w().fbq) {
    const fbq: any = function (...args: unknown[]) {
      fbq.callMethod ? fbq.callMethod(...args) : fbq.queue.push(args);
    };
    fbq.push = fbq;
    fbq.loaded = true;
    fbq.version = '2.0';
    fbq.queue = [];
    fbq.disablePushState = true; // tự gửi PageView ở astro:page-load, tránh đếm đôi
    w().fbq = fbq;
    w()._fbq = fbq;
    addScript('https://connect.facebook.net/en_US/fbevents.js');
  }
  w().fbq('set', 'autoConfig', false, id); // không tự đọc nút bấm, ô nhập
  w().fbq('init', id);
}

function loadTikTok(id: string): void {
  if (!w().ttq) {
    w().TiktokAnalyticsObject = 'ttq';
    const ttq: any = (w().ttq = []);
    ttq.methods = ['page', 'track', 'identify', 'instances', 'debug', 'on', 'off', 'once', 'ready', 'alias', 'group', 'enableCookie', 'disableCookie', 'holdConsent', 'revokeConsent', 'grantConsent'];
    ttq.setAndDefer = (target: any, method: string) => {
      target[method] = (...args: unknown[]) => target.push([method, ...args]);
    };
    ttq.methods.forEach((m: string) => ttq.setAndDefer(ttq, m));
    ttq.instance = (name: string) => {
      const inst = ttq._i[name] || [];
      ttq.methods.forEach((m: string) => ttq.setAndDefer(inst, m));
      return inst;
    };
    ttq.load = (sdkid: string) => {
      const url = 'https://analytics.tiktok.com/i18n/pixel/events.js';
      ttq._i = ttq._i || {};
      ttq._i[sdkid] = [];
      ttq._i[sdkid]._u = url;
      ttq._t = ttq._t || {};
      ttq._t[sdkid] = Date.now();
      ttq._o = ttq._o || {};
      ttq._o[sdkid] = {};
      addScript(`${url}?sdkid=${encodeURIComponent(sdkid)}&lib=ttq`);
    };
  }
  w().ttq.load(id);
}

function loadClarity(id: string): void {
  maskForClarity();
  if (!w().clarity) {
    w().clarity = function (...args: unknown[]) {
      (w().clarity.q = w().clarity.q || []).push(args);
    };
  }
  addScript(`https://www.clarity.ms/tag/${encodeURIComponent(id)}`);
}

function sendEvent(tool: Tool, ev: AdEvent): void {
  const withId = DESIGN_EVENTS.has(ev.t) && ev.i && !ev.i.startsWith('nut:') ? ev.i : '';
  if (tool === 'ga4') {
    // page_view không gửi: GA4 đã tự đếm chuyển trang
    if (ev.t === 'page_view' || typeof w().gtag !== 'function') return;
    w().gtag('event', ev.t, { send_to: GA4_ID, ...(withId ? { target_id: withId } : {}) });
    return;
  }
  if (tool === 'clarity' || !adId(tool)) return;
  const name = (tool === 'meta' ? META_EVENTS : TIKTOK_EVENTS)[ev.t];
  if (!name) return;
  if (tool === 'meta') {
    w().fbq('track', name, withId ? { content_ids: [withId], content_type: 'product' } : {});
  } else {
    w().ttq.track(name, withId ? { content_id: withId, content_type: 'product' } : {});
  }
}

function sendPageView(tool: Tool): void {
  if (tool !== 'meta' && tool !== 'tiktok') return;
  const path = window.location.pathname + window.location.search;
  if (lastPagePath[tool] === path || !adId(tool) || !isAllowedHere()) return;
  lastPagePath[tool] = path;
  if (tool === 'meta') w().fbq('track', 'PageView');
  else w().ttq.page();
}

function startTools(): void {
  if (!pageReady || !isAllowedHere()) return;
  const wanted: Tool[] = ['ga4'];
  (['meta', 'tiktok', 'clarity'] as AdTool[]).forEach((tool) => {
    if (adId(tool)) wanted.push(tool);
  });
  for (const tool of wanted) {
    if (started.has(tool)) continue;
    started.add(tool);
    try {
      if (tool === 'meta') loadMeta(adId(tool));
      else if (tool === 'tiktok') loadTikTok(adId(tool));
      else if (tool === 'clarity') loadClarity(adId(tool));
      sendPageView(tool);
      backlog.forEach((ev) => sendEvent(tool, ev));
    } catch {}
  }
}

function whenIdle(fn: () => void): void {
  const run = () => (w().requestIdleCallback ? w().requestIdleCallback(fn, { timeout: 4000 }) : setTimeout(fn, 1500));
  if (document.readyState === 'complete') run();
  else window.addEventListener('load', run, { once: true });
}

export function initPixels(shouldSkip: (path?: string) => boolean): void {
  if (typeof window === 'undefined' || bound) return;
  bound = true;
  skipCheck = shouldSkip;

  window.addEventListener('itsme:track', (e) => {
    const detail = (e as CustomEvent).detail || {};
    const ev: AdEvent = { t: String(detail.t || ''), i: String(detail.i || '') };
    if (!ev.t) return;
    if (backlog.length < BACKLOG_MAX) backlog.push(ev);
    started.forEach((tool) => {
      try {
        sendEvent(tool, ev);
      } catch {}
    });
  });
  window.addEventListener('itsme:config-updated', startTools);
  document.addEventListener('astro:page-load', () => {
    startTools();
    started.forEach((tool) => {
      try {
        sendPageView(tool);
      } catch {}
    });
    if (started.has('clarity')) maskForClarity();
  });

  whenIdle(() => {
    pageReady = true;
    startTools();
  });
}
