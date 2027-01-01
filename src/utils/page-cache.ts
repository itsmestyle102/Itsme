/**
 * Keeps customer pages in memory so that going from one to another does not wait for the network.
 * - the page behind the side arrow (or the gallery, on a product page) is fetched while the visitor looks around
 * - any other link is fetched at the first touch / mouse over; the tap then joins that same request
 * - a thin bar at the top shows that the tap was noticed when the page is not there yet
 * All customer pages are static files: the query string only matters to the scripts, never to the HTML.
 */
const TTL_MS = 10 * 60_000;
const MAX_PAGES = 8;
/** A product page nobody opened since the last publish can be stuck at the host for 10-40 s: then /xem shows the shirt */
const STUCK_MS = 1500;
const LAST_GALLERY_URL_KEY = 'itsme-last-gallery-url-v1';
const PRIVATE_PATH = /^\/(admin|ql|kol|go|r|api|lich-lam-viec)([\d/.]|$)/i;

interface Entry {
  at: number;
  html: Promise<string | null>;
}

const pages = new Map<string, Entry>();
const warmedScripts = new Set<string>();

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

function loadPage(url: URL, background = false): Promise<string | null> {
  const key = url.pathname;
  const known = pages.get(key);
  if (known && Date.now() - known.at < TTL_MS) return known.html;
  const entry: Entry = {
    at: Date.now(),
    html: fetch(key, { priority: background ? 'low' : 'high' } as RequestInit)
      .then((res) => (res.ok && /text\/html/i.test(res.headers.get('content-type') || '') ? res.text() : null))
      .catch(() => null)
      .then((html) => {
        if (!html && pages.get(key) === entry) pages.delete(key);
        return html;
      }),
  };
  pages.delete(key);
  pages.set(key, entry);
  if (pages.size > MAX_PAGES) pages.delete(pages.keys().next().value!);
  return entry.html;
}

/** All shirts of the gallery, read by /xem too (one download per visit) */
export function loadDesignDetails(): Promise<Record<string, any> | null> {
  const w = window as any;
  w.__ITSME_DESIGN_DETAILS__ ||= fetch('/design-details.json')
    .then((res) => (res.ok ? res.json() : null))
    .catch(() => null)
    .then((all) => {
      if (!all) w.__ITSME_DESIGN_DETAILS__ = null;
      return all;
    });
  return w.__ITSME_DESIGN_DETAILS__;
}

async function pageOrShared(to: URL, mayReplace: boolean): Promise<{ to: URL; html: string | null }> {
  const own = loadPage(to).then((html) => ({ to, html }));
  const id = to.pathname.match(/^\/image\/(itsme-[\w-]+)\/$/i)?.[1];
  if (!id || !mayReplace) return own;
  const early = window.setTimeout(() => void loadDesignDetails(), STUCK_MS / 3);
  const first = await Promise.race([own, new Promise<null>((done) => setTimeout(() => done(null), STUCK_MS))]);
  if (first) {
    window.clearTimeout(early);
    return first;
  }
  const shared = new URL(`/xem/?code=${encodeURIComponent(id.toUpperCase())}`, location.href);
  return Promise.race([own, loadPage(shared).then((html) => (html ? { to: shared, html } : own))]);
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
  void loadStyles(doc);
  doc.querySelectorAll('script[type="module"][src]').forEach((el) => {
    void warmScript(new URL(el.getAttribute('src') || '', location.href).href);
  });
}

function saveData(): boolean {
  const net = (navigator as any).connection;
  return Boolean(net?.saveData || /2g/.test(net?.effectiveType || ''));
}

/** Where a visitor most likely goes next: the other gallery, or back to the gallery from a product page */
function warmNext(): void {
  if (saveData()) return;
  const arrow = document.querySelector<HTMLAnchorElement>('#itsme-side-arrow');
  if (arrow) void warmPage(arrow.href);
  if (document.getElementById('gallery-grid')) void warmPage('/xem/'); // its scripts are those of every product page
  if (!arrow && /^\/(image|xem|tu-thiet-ke)(\/|$)/.test(location.pathname)) {
    let last = '';
    try {
      last = sessionStorage.getItem(LAST_GALLERY_URL_KEY) || '';
    } catch {}
    void warmPage(last || '/');
  }
}

let warmTimer = 0;
function scheduleWarm(): void {
  window.clearTimeout(warmTimer);
  const later = () => {
    warmTimer = window.setTimeout(() => {
      if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(warmNext, { timeout: 3000 });
      else warmNext();
    }, 1200);
  };
  if (document.readyState === 'complete') later();
  else window.addEventListener('load', later, { once: true });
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
  document.addEventListener('touchstart', early, { passive: true });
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
    ev.loader = async () => {
      const { to, html } = await pageOrShared(wanted, ev.navigationType !== 'traverse');
      if (ev.signal?.aborted) return;
      const doc = html ? new DOMParser().parseFromString(html, 'text/html') : null;
      if (!doc?.querySelector('[name="astro-view-transitions-enabled"]')) return original();
      doc.querySelectorAll('noscript').forEach((el) => el.remove());
      await loadStyles(doc);
      if (ev.signal?.aborted) return;
      ev.to = to;
      ev.newDocument = doc;
    };
  });

  // Phones: show the new page at once. Photographing two long galleries for a fade can leave a blank screen.
  document.addEventListener('astro:before-swap', (ev: any) => {
    if (!window.matchMedia('(pointer: coarse)').matches) return;
    try {
      ev.viewTransition?.ready?.catch?.(() => {});
      ev.viewTransition?.skipTransition?.();
    } catch {}
  });
  document.addEventListener('astro:after-swap', () => showBar(false));
  document.addEventListener('astro:page-load', () => {
    showBar(false);
    scheduleWarm();
  });
  window.addEventListener('pageshow', () => showBar(false));
  scheduleWarm();
}
