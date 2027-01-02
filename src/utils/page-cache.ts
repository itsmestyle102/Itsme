import { normalizeDesignCode } from './url';

/**
 * Keeps customer pages in memory so that going from one to another does not wait for the network.
 * - the /xem shell + design table (on a gallery) and the page behind the side arrow are fetched while the visitor looks around
 * - any other link is fetched at the first touch / mouse over; a tap upgrades a slow background request to high priority
 * - a thin bar at the top shows that the tap was noticed when the page is not there yet
 * All customer pages are static files: the query string only matters to the scripts, never to the HTML.
 */
const TTL_MS = 10 * 60_000;
const MAX_PAGES = 8;
/** When /xem and the design table are already in memory, wait briefly for the shirt's own page before using /xem */
const READY_XEM_WAIT_MS = 250;
const COLD_EARLY_START_MS = 300;
const COLD_XEM_WAIT_MS = 900;
const WARM_LOAD_MAX_WAIT_MS = 4000;
const HOLD_MAX_MS = 15_000;
const LAST_GALLERY_URL_KEY = 'itsme-last-gallery-url-v1';
const PRIVATE_PATH = /^\/(admin|ql|kol|go|r|api|lich-lam-viec)([\d/.]|$)/i;
const SHIRT_PAGE_PATH = /^\/image\/([^/]+)\/$/i;

interface Entry {
  at: number;
  background: boolean;
  done: boolean;
  value: string | null;
  html: Promise<string | null>;
  promote?: (second: Promise<string | null>) => void;
}

const pages = new Map<string, Entry>();
const warmedScripts = new Set<string>();
let designDetailsData: Record<string, any> | null = null;
let heldThumb: { path: string; src: string } | null = null;
let pickedPrint = '';
let clearActiveHold: (() => void) | null = null;

/** Same-origin customer page with its final address (the host redirects /a to /a/), null for anything else */
function customerPage(raw: string | URL | null | undefined): URL | null {
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(String(raw), location.href);
  } catch {
    return null;
  }
  if (url.origin !== location.origin || PRIVATE_PATH.test(url.pathname)) return null;
  if (/\.[a-z\d]+$/i.test(url.pathname)) return null;
  if (!url.pathname.endsWith('/')) url.pathname += '/';
  return url;
}

function shirtTargetKey(raw: string | URL | null | undefined): string {
  const url = customerPage(raw);
  if (!url) return '';
  if (SHIRT_PAGE_PATH.test(url.pathname)) return url.pathname.toLowerCase();
  if (url.pathname.toLowerCase() === '/xem/') {
    const code = normalizeDesignCode(url.searchParams.get('code') || '');
    return code ? `/xem/?code=${code}` : '';
  }
  return '';
}

function fetchHtml(path: string, priority: 'low' | 'high'): Promise<string | null> {
  return fetch(path, { priority } as RequestInit)
    .then((res) => (res.ok && /text\/html/i.test(res.headers.get('content-type') || '') ? res.text() : null))
    .catch(() => null);
}

/** Resolves with the first non-empty HTML; if one request fails, waits for the other */
function firstGood(a: Promise<string | null>, b: Promise<string | null>): Promise<string | null> {
  return new Promise((resolve) => {
    let pending = 2;
    let settled = false;
    const onOne = (html: string | null) => {
      if (settled) return;
      if (html) {
        settled = true;
        resolve(html);
        return;
      }
      pending -= 1;
      if (pending === 0) resolve(null);
    };
    void a.then(onOne);
    void b.then(onOne);
  });
}

function cachedHtml(pathname: string): string | null {
  const known = pages.get(pathname);
  if (!known || !known.done || Date.now() - known.at >= TTL_MS) return null;
  return known.value;
}

function loadPage(url: URL, background = false): Promise<string | null> {
  const key = url.pathname;
  const known = pages.get(key);
  if (known && Date.now() - known.at < TTL_MS) {
    // A tap while a low-priority background fetch is still queued sends one high-priority request and races both
    if (!background && known.background && !known.done) {
      known.background = false;
      known.promote?.(fetchHtml(key, 'high'));
    }
    return known.html;
  }

  const first = fetchHtml(key, background ? 'low' : 'high');
  let promote: ((second: Promise<string | null>) => void) | undefined;
  const entry: Entry = {
    at: Date.now(),
    background,
    done: false,
    value: null,
    html: Promise.resolve(null),
  };
  entry.html = new Promise<string | null>((resolve) => {
    let pending = 1;
    const onResult = (res: string | null) => {
      if (entry.done) return;
      if (res) {
        entry.done = true;
        entry.value = res;
        resolve(res);
        return;
      }
      pending -= 1;
      if (pending === 0) {
        entry.done = true;
        entry.value = null;
        if (pages.get(key) === entry) pages.delete(key);
        resolve(null);
      }
    };
    promote = (second) => {
      if (entry.done) return;
      pending += 1;
      void second.then(onResult);
    };
    void first.then(onResult);
  });
  entry.promote = promote;

  pages.delete(key);
  pages.set(key, entry);
  if (pages.size > MAX_PAGES) pages.delete(pages.keys().next().value!);
  return entry.html;
}

/** Synchronous peek when the design table has already been downloaded */
export function peekDesignDetails(): Record<string, any> | null {
  return designDetailsData;
}

/** All shirts of the gallery, read by /xem too (one download per visit) */
export function loadDesignDetails(): Promise<Record<string, any> | null> {
  if (designDetailsData) return Promise.resolve(designDetailsData);
  const w = window as any;
  w.__ITSME_DESIGN_DETAILS__ ||= fetch('/design-details.json')
    .then((res) => (res.ok ? res.json() : null))
    .catch(() => null)
    .then((all) => {
      if (all && typeof all === 'object') designDetailsData = all;
      else w.__ITSME_DESIGN_DETAILS__ = null;
      return designDetailsData;
    });
  return w.__ITSME_DESIGN_DETAILS__;
}

/** In-flight or cached HTML of a shirt's own static page, kept alive so /xem can append #detail-related */
export function ownPageHtml(pathname = location.pathname): Promise<string | null> {
  const url = customerPage(pathname);
  if (!url || !SHIRT_PAGE_PATH.test(url.pathname)) return Promise.resolve(null);
  return pages.get(url.pathname)?.html || loadPage(url, true);
}

async function pageOrShared(to: URL): Promise<string | null> {
  const readyOwn = cachedHtml(to.pathname);
  if (readyOwn) return readyOwn;

  const own = loadPage(to);
  const rawId = to.pathname.match(SHIRT_PAGE_PATH)?.[1];
  if (!rawId) return own;

  let decodedId = rawId;
  try {
    decodedId = decodeURIComponent(rawId);
  } catch {}
  const code = normalizeDesignCode(decodedId);
  const xemUrl = new URL('/xem/', location.href);
  const readyXem = cachedHtml('/xem/');
  const hasInTable = Boolean(designDetailsData && (designDetailsData[code] || designDetailsData[decodedId.toUpperCase()]));

  if (readyXem && hasInTable) {
    const fast = await Promise.race([
      own,
      new Promise<null>((done) => window.setTimeout(() => done(null), READY_XEM_WAIT_MS)),
    ]);
    if (fast) return fast;
    const xemEntry = pages.get('/xem/');
    if (xemEntry) {
      pages.delete('/xem/');
      pages.set('/xem/', xemEntry);
    }
    return readyXem;
  }

  const early = window.setTimeout(() => {
    void loadDesignDetails();
    void loadPage(xemUrl);
  }, COLD_EARLY_START_MS);
  const first = await Promise.race([
    own,
    new Promise<null>((done) => window.setTimeout(() => done(null), COLD_XEM_WAIT_MS)),
  ]);
  window.clearTimeout(early);
  if (first) return first;

  void loadDesignDetails();
  return firstGood(own, loadPage(xemUrl));
}

/** The styles must be there before the new page is shown, as the router itself does it */
async function loadStyles(doc: Document): Promise<void> {
  const have = new Set(Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]'), (l) => l.href));
  const waits: Promise<unknown>[] = [];
  doc.querySelectorAll('head link[rel="stylesheet"]').forEach((el) => {
    const href = new URL(el.getAttribute('href') || '', location.href).href;
    if (have.has(href)) return;
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'style';
    link.href = href;
    waits.push(new Promise((done) => ['load', 'error'].forEach((ev) => link.addEventListener(ev, done, { once: true }))));
    document.head.append(link);
  });
  if (waits.length) await Promise.race([Promise.all(waits), new Promise((done) => setTimeout(done, 4000))]);
}

/** Downloads and parses a script and the scripts it imports, without running them */
async function warmScript(src: string): Promise<void> {
  if (warmedScripts.has(src)) return;
  warmedScripts.add(src);
  const link = document.createElement('link');
  link.rel = 'modulepreload';
  link.href = src;
  document.head.append(link);
  try {
    const code = await (await fetch(src, { priority: 'low' } as RequestInit)).text();
    const imports = Array.from(code.matchAll(/(?:from|import)\s*["'](\.{1,2}\/[^"']+\.js)["']/g), (m) => new URL(m[1], src).href);
    await Promise.all(imports.map(warmScript));
  } catch {
    warmedScripts.delete(src);
  }
}

async function warmPage(raw: string | null | undefined): Promise<void> {
  const url = customerPage(raw);
  if (!url || url.pathname === customerPage(location.href)?.pathname) return;
  const html = await loadPage(url, true);
  if (!html) return;
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const scripts = Array.from(doc.querySelectorAll('script[type="module"][src]'), (el) =>
    warmScript(new URL(el.getAttribute('src') || '', location.href).href),
  );
  await Promise.all([loadStyles(doc), ...scripts]);
}

function saveData(): boolean {
  const net = (navigator as any).connection;
  return Boolean(net?.saveData || /2g/.test(net?.effectiveType || ''));
}

/** Where a visitor most likely goes next: a shirt (/xem + table first), the other gallery, or back to the gallery */
async function warmNext(): Promise<void> {
  if (saveData()) return;
  const arrow = document.querySelector<HTMLAnchorElement>('#itsme-side-arrow');
  if (document.getElementById('gallery-grid')) {
    await Promise.all([warmPage('/xem/'), loadDesignDetails()]);
    if (arrow) void warmPage(arrow.href);
    return;
  }
  if (arrow) {
    await warmPage(arrow.href);
    // A tap on a print opens the 3D design page
    if (document.getElementById('p2d-grid')) void warmPage('/tu-thiet-ke/');
    return;
  }
  if (/^\/(image|xem|tu-thiet-ke)(\/|$)/.test(location.pathname)) {
    let last = '';
    try {
      last = sessionStorage.getItem(LAST_GALLERY_URL_KEY) || '';
    } catch {}
    void warmPage(last || '/');
  }
}

let warmTimer = 0;
let warmLoadCleanup: (() => void) | null = null;
function scheduleWarm(): void {
  window.clearTimeout(warmTimer);
  warmLoadCleanup?.();
  warmLoadCleanup = null;
  if (saveData()) return;

  let scheduled = false;
  const later = (delayMs: number) => {
    if (scheduled) return;
    scheduled = true;
    warmLoadCleanup?.();
    warmLoadCleanup = null;
    warmTimer = window.setTimeout(() => {
      if (typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(() => void warmNext(), { timeout: 3000 });
      } else {
        void warmNext();
      }
    }, delayMs);
  };

  if (document.readyState === 'complete') {
    later(1200);
    return;
  }
  const onLoad = () => later(1200);
  const maxWait = window.setTimeout(() => later(0), WARM_LOAD_MAX_WAIT_MS);
  window.addEventListener('load', onLoad, { once: true });
  warmLoadCleanup = () => {
    window.clearTimeout(maxWait);
    window.removeEventListener('load', onLoad);
  };
}

let barTimer = 0;
function showBar(on: boolean): void {
  window.clearTimeout(barTimer);
  if (on) {
    barTimer = window.setTimeout(() => {
      if (document.getElementById('itsme-nav-bar')) return;
      const bar = document.createElement('div');
      bar.id = 'itsme-nav-bar';
      bar.setAttribute('aria-hidden', 'true');
      document.documentElement.append(bar);
    }, 120);
  } else document.getElementById('itsme-nav-bar')?.remove();
}

function linkOf(ev: Event): HTMLAnchorElement | null {
  const el = ev.target instanceof Element ? ev.target : (ev.target as Node | null)?.parentElement;
  const a = el?.closest<HTMLAnchorElement>('a[href]');
  if (!a || a.hasAttribute('download') || a.target === '_blank') return null;
  if (a.getAttribute('data-astro-prefetch') === 'false' || (a.getAttribute('href') || '').startsWith('#')) return null;
  return a;
}

function rememberShirtThumb(ev: Event): void {
  const a = linkOf(ev);
  if (!a) return;
  const path = shirtTargetKey(a.href);
  if (!path) {
    if (ev.type === 'click') heldThumb = null;
    return;
  }
  const img =
    a.querySelector('img') || a.closest('[data-gallery-item], [data-related-code]')?.querySelector('img') || null;
  const rawSrc = img && img.complete && img.naturalWidth > 0 ? img.currentSrc || img.src : '';
  const src = rawSrc && !rawSrc.startsWith('data:') ? rawSrc : '';
  heldThumb = { path, src };
}

/** Keeps .detail-stage height steady and overlays the tapped card picture (or a soft spinner) until #detail-main-img loads */
export function holdDetailStage(): void {
  const stage = document.querySelector<HTMLElement>('.detail-stage');
  const mainImg = document.getElementById('detail-main-img') as HTMLImageElement | null;
  if (!stage || !mainImg || stage.closest('.hidden')) return;

  const isReady = () => Boolean(mainImg.getAttribute('src')) && mainImg.complete && mainImg.naturalWidth > 0;
  if (isReady()) {
    clearActiveHold?.();
    stage.querySelectorAll('.detail-hold').forEach((el) => el.remove());
    delete stage.dataset.hold;
    return;
  }
  if (stage.dataset.hold) return;

  clearActiveHold?.();
  const currentKey = shirtTargetKey(location.href);
  const thumbSrc = heldThumb && currentKey && heldThumb.path === currentKey ? heldThumb.src : '';

  let holdImg: HTMLImageElement | null = null;
  if (thumbSrc) {
    holdImg = document.createElement('img');
    holdImg.className = 'detail-hold';
    holdImg.alt = '';
    holdImg.decoding = 'sync';
    holdImg.setAttribute('aria-hidden', 'true');
    holdImg.src = thumbSrc;
    stage.append(holdImg);
    stage.dataset.hold = 'img';
  } else {
    stage.dataset.hold = 'spin';
  }

  const initialCode = mainImg.dataset.code || '';
  const canvas = document.getElementById('detail-recolor-canvas');
  let cleared = false;

  const clear = () => {
    if (cleared) return;
    cleared = true;
    if (clearActiveHold === clear) clearActiveHold = null;
    window.clearTimeout(timer);
    observer.disconnect();
    mainImg.removeEventListener('load', onLoad);
    window.removeEventListener('itsme:studio-source-updated', onSourceChange);
    window.removeEventListener('itsme-swap-print-active', onPrintSwap);
    document.removeEventListener('astro:before-swap', clear);
    holdImg?.remove();
    stage.querySelectorAll('.detail-hold').forEach((el) => el.remove());
    delete stage.dataset.hold;
  };

  // "load" comes before the picture can be painted: dropping the placeholder then left an empty frame on slow phones
  const onLoad = () => {
    if (mainImg.naturalWidth > 0) mainImg.decode().then(clear, clear);
  };
  const onSourceChange = (ev: Event) => {
    const nextCode = (ev as CustomEvent)?.detail?.code;
    if (nextCode && initialCode && nextCode !== initialCode) clear();
  };
  const onPrintSwap = (ev: Event) => {
    if ((ev as CustomEvent)?.detail?.code) clear();
  };
  const observer = new MutationObserver(() => {
    if (initialCode && (mainImg.dataset.code || '') !== initialCode) clear();
    else if (canvas && !canvas.classList.contains('hidden')) clear();
  });
  observer.observe(mainImg, { attributes: true, attributeFilter: ['data-code'] });
  if (canvas) observer.observe(canvas, { attributes: true, attributeFilter: ['class'] });

  const timer = window.setTimeout(clear, HOLD_MAX_MS);
  mainImg.addEventListener('load', onLoad);
  window.addEventListener('itsme:studio-source-updated', onSourceChange);
  window.addEventListener('itsme-swap-print-active', onPrintSwap);
  document.addEventListener('astro:before-swap', clear, { once: true });
  clearActiveHold = clear;

  if (isReady()) onLoad();
}

/** Tapped print of "Kho hình in 2D": shown above the spinner of /tu-thiet-ke while its 3D garment is on the way */
export function rememberPickedPrint(src: string): void {
  pickedPrint = src;
}

function showPickedPrint(): void {
  const src = pickedPrint;
  pickedPrint = '';
  if (!src || !new URLSearchParams(location.search).has('print')) return;
  document.querySelectorAll('#cps-root :is(.cps-loading-only, .cps-stage-loading)').forEach((box) => {
    const img = document.createElement('img');
    img.className = 'cps-picked';
    img.alt = '';
    img.decoding = 'sync';
    img.src = src;
    box.prepend(img);
  });
}

/** What the visitor came for: the shirt picture, or the 3D garment of /tu-thiet-ke */
function mainOfPage(): HTMLElement | null {
  return document.getElementById('detail-main-img') || document.getElementById('cps-root');
}
function isMainThere(main: HTMLElement): boolean {
  return main instanceof HTMLImageElement ? main.complete && main.naturalWidth > 0 : main.dataset.stage !== 'loading';
}

/** Runs once the main picture is there (or after maxMs), so nothing competes with it on a slow phone connection */
function afterMainPicture(run: () => void, maxMs = 6000): void {
  const main = mainOfPage();
  let over = false;
  const go = () => {
    if (over || (main && !isMainThere(main) && performance.now() < end)) return;
    over = true;
    window.clearTimeout(timer);
    main?.removeEventListener('load', go);
    stage?.disconnect();
    run();
  };
  const end = performance.now() + maxMs - 50;
  const timer = window.setTimeout(go, maxMs);
  const stage = main && !(main instanceof HTMLImageElement) ? new MutationObserver(go) : null;
  stage?.observe(main!, { attributes: true, attributeFilter: ['data-stage'] });
  main?.addEventListener('load', go);
  go();
}

const openPages = new WeakSet<HTMLElement>();
let waiting: { main: HTMLElement; items: [HTMLImageElement, (late: boolean) => void][] } | null = null;

/** Small pictures around a shirt (suggested prints) start when the shirt itself is visible; elsewhere they start at once */
export function startAfterMainPicture(img: HTMLImageElement, start: (late: boolean) => void): void {
  const main = mainOfPage();
  if (!main || openPages.has(main) || isMainThere(main)) {
    start(false);
    return;
  }
  img.setAttribute('data-cdn-wait', ''); // read by attachSafeCdnFailover
  if (waiting?.main !== main) {
    const mine = { main, items: [] as [HTMLImageElement, (late: boolean) => void][] };
    waiting = mine;
    window.setTimeout(() =>
      afterMainPicture(() => {
        openPages.add(main);
        if (waiting === mine) waiting = null;
        for (const [pic, run] of mine.items) {
          pic.removeAttribute('data-cdn-wait');
          if (pic.isConnected) run(true);
        }
      }),
    );
  }
  waiting!.items.push([img, start]);
}

/** Stops the unfinished pictures of the current page, so the tapped page gets the whole connection. Returns the undo. */
function pausePictures(): () => void {
  const paused: [HTMLImageElement, string, string | null][] = [];
  document.querySelectorAll<HTMLImageElement>('img[src]').forEach((img) => {
    if (img.complete || img.closest('[data-astro-transition-persist]')) return;
    const src = img.getAttribute('src') || '';
    if (!src) return;
    paused.push([img, src, img.getAttribute('srcset')]);
    img.removeAttribute('srcset');
    img.removeAttribute('src');
  });
  return () => {
    for (const [img, src, srcset] of paused) {
      if (!img.isConnected || img.getAttribute('src')) continue;
      if (srcset) img.setAttribute('srcset', srcset);
      img.setAttribute('src', src);
    }
  };
}

export function initPageCache(): void {
  const w = window as any;
  if (w.__ITSME_PAGE_CACHE__ || PRIVATE_PATH.test(location.pathname)) return;
  w.__ITSME_PAGE_CACHE__ = true;

  const early = (ev: Event) => {
    const url = customerPage(linkOf(ev)?.href);
    if (!url || url.pathname === customerPage(location.href)?.pathname) return;
    void loadPage(url).then((html) => {
      // The main picture starts together with the page instead of after it
      const tag = html?.match(/<img[^>]*id="detail-main-img"[^>]*>/)?.[0];
      const src = tag && !/\ssrcset=/.test(tag) ? tag.match(/\ssrc="(https:[^"]+)"/)?.[1] : '';
      if (!src) return;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = src.replace(/&amp;/g, '&');
    });
  };
  document.addEventListener(
    'touchstart',
    (ev) => {
      rememberShirtThumb(ev);
      early(ev);
    },
    { capture: true, passive: true },
  );
  document.addEventListener('click', rememberShirtThumb, { capture: true, passive: true });
  let hoverTimer = 0;
  document.addEventListener(
    'mouseover',
    (ev) => {
      window.clearTimeout(hoverTimer);
      hoverTimer = window.setTimeout(() => early(ev), 80);
    },
    { passive: true },
  );

  document.addEventListener('astro:before-preparation', (ev: any) => {
    if (ev.defaultPrevented || ev.formData) return;
    showBar(true);
    const wanted = customerPage(ev.to);
    if (!wanted) return;
    const original = ev.loader;
    const resume = wanted.pathname === customerPage(location.href)?.pathname ? () => {} : pausePictures();
    ev.signal?.addEventListener?.('abort', resume, { once: true });
    ev.loader = async () => {
      const html = await pageOrShared(wanted);
      if (ev.signal?.aborted) return;
      const doc = html ? new DOMParser().parseFromString(html, 'text/html') : null;
      if (!doc?.querySelector('[name="astro-view-transitions-enabled"]')) return original();
      doc.querySelectorAll('noscript').forEach((el) => el.remove());
      await loadStyles(doc);
      if (ev.signal?.aborted) return;
      ev.newDocument = doc;
    };
  });

  document.addEventListener('astro:before-swap', (ev: any) => {
    // Abort unfinished pictures of the old page so the new page gets the connection at once
    document.querySelectorAll('img').forEach((img) => {
      if (img.complete && img.naturalWidth > 0) return;
      if (img.closest('[data-astro-transition-persist]')) return;
      img.removeAttribute('srcset');
      img.removeAttribute('src');
    });
    // Phones: show the new page at once. Photographing two long galleries for a fade can leave a blank screen.
    if (!window.matchMedia('(pointer: coarse)').matches) return;
    try {
      ev.viewTransition?.ready?.catch?.(() => {});
      ev.viewTransition?.skipTransition?.();
    } catch {}
  });
  document.addEventListener('astro:after-swap', () => {
    showBar(false);
    holdDetailStage();
    showPickedPrint();
  });
  document.addEventListener('astro:page-load', () => {
    showBar(false);
    scheduleWarm();
  });
  window.addEventListener('pageshow', () => showBar(false));
  scheduleWarm();
}
