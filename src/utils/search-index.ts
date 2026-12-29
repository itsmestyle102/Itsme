/**
 * Lazy loader & RAM cache for the compact visual/content search index (`/data/search-index.json?v=<build>`).
 * - Zero KB added to initial HTML / SSR pages.
 * - Loaded at most once per page session (focus/pointerdown on search, `/?q=...`, or fast-network idle).
 * - If the file does not exist yet or fails to load, settles silently to `null` with zero errors shown to customers.
 */
import { normalizePrintCode } from './print-code.mjs';
import { normalizeDesignCode, withBase } from './url';

/** Compact per-item search fields from `search-index.json` (already lowercase accent-free in the JSON). */
export interface VisualSearchEntry {
  /** Printed text on the shirt/print */
  t?: string;
  /** Main visual subject(s) */
  s?: string;
  /** Main colors */
  c?: string;
  /** Occasions / recipients / uses */
  o?: string;
  /** Extra keywords (Vietnamese / accentless / English) */
  k?: string;
}

export interface VisualSearchIndex {
  v: string;
  items: Record<string, VisualSearchEntry>;
}

export interface LoadVisualIndexOptions {
  /** Site base path, defaults to `'/'` */
  base?: string;
  /** Explicit cache-busting query value for `?v=` */
  version?: string;
  /** Explicit URL override (primarily for tests) */
  url?: string;
  /** Retry loading even if a previous attempt already settled */
  force?: boolean;
}

export interface VisualIndexPreloadOptions extends LoadVisualIndexOptions {
  /** Fallback idle delay in milliseconds when `requestIdleCallback` is unavailable (default 2500) */
  delayMs?: number;
  /** Called once when the index is ready */
  onReady?: (index: VisualSearchIndex) => void;
}

export interface BindVisualIndexOptions extends VisualIndexPreloadOptions {
  /** Load immediately instead of waiting for interaction/idle (e.g. URL has `/?q=...`) */
  immediate?: boolean;
  /** Whether to schedule background idle preload on fast networks (default true) */
  idlePreload?: boolean;
}

const DEFAULT_BUILD_VERSION = '20261229a';
const ALREADY_CLEAN = /^[a-z0-9]+(?: [a-z0-9]+)*$/;
const SHOP_BOILERPLATE_HINT = /itsme|ba trieu|dtg|mien phi/;
const SHOP_BOILERPLATE =
  /\b(?:mau (?:thiet ke )?in(?: ao)? dtg(?: sac net)?|tai itsme(?: hue)?|80 ba trieu(?: tp hue)?|mien phi chinh sua(?: chu mau sac)?(?: theo yeu cau)?|in ao dtg(?: hue)?|in ao theo yeu cau(?: hue)?|custom dtg t shirt printing(?: hue vietnam)?)\b/g;

let cachedIndex: VisualSearchIndex | null = null;
let loadSettled = false;
let inFlight: Promise<VisualSearchIndex | null> | null = null;
const readyListeners = new Set<(index: VisualSearchIndex) => void>();

/** Normalizes any shirt or print code to canonical uppercase (`ITSME-051`, `PRINT-012`, `PRINT-051-1`). */
export function normalizeVisualCode(raw: unknown): string {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  return normalizePrintCode(s) || normalizeDesignCode(s) || s.toUpperCase();
}

function cleanField(raw: unknown): string {
  if (raw === undefined || raw === null) return '';
  const text = Array.isArray(raw) ? raw.map((x) => String(x ?? '')).join(' ') : String(raw);
  const trimmed = text.trim();
  if (!trimmed) return '';
  let plain = ALREADY_CLEAN.test(trimmed)
    ? trimmed
    : trimmed
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/gi, 'd')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
  if (plain && SHOP_BOILERPLATE_HINT.test(plain)) {
    plain = plain.replace(SHOP_BOILERPLATE, ' ').replace(/\s+/g, ' ').trim();
  }
  return plain;
}

/** Validates and normalizes a raw JSON object matching `{ v, items }` into a `VisualSearchIndex`. */
export function parseVisualIndex(raw: unknown): VisualSearchIndex | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (!obj.items || typeof obj.items !== 'object' || Array.isArray(obj.items)) return null;

  const items: Record<string, VisualSearchEntry> = {};
  for (const [rawCode, rawEntry] of Object.entries(obj.items as Record<string, unknown>)) {
    if (!rawEntry || typeof rawEntry !== 'object' || Array.isArray(rawEntry)) continue;
    const code = normalizeVisualCode(rawCode);
    if (!code) continue;
    const src = rawEntry as Record<string, unknown>;
    const entry: VisualSearchEntry = {};
    const t = cleanField(src.t);
    const s = cleanField(src.s);
    const c = cleanField(src.c);
    const o = cleanField(src.o);
    const k = cleanField(src.k);
    if (t) entry.t = t;
    if (s) entry.s = s;
    if (c) entry.c = c;
    if (o) entry.o = o;
    if (k) entry.k = k;
    if (t || s || c || o || k) items[code] = entry;
  }

  return { v: String(obj.v ?? ''), items };
}

function resolveBuildVersion(explicit?: string): string {
  const cleanExplicit = String(explicit || '').trim();
  if (cleanExplicit) return cleanExplicit;

  const live = (globalThis as { __ITSME_LIVE_CONFIG__?: { searchIndexVersion?: unknown } }).__ITSME_LIVE_CONFIG__;
  const liveVer = String(live?.searchIndexVersion || '').trim();
  if (liveVer) return liveVer;

  if (typeof document !== 'undefined') {
    const domVer = String(document.documentElement?.dataset?.buildVersion || '').trim();
    if (domVer) return domVer;
  }

  try {
    const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    const envVer = String(env?.PUBLIC_BUILD_VERSION || env?.PUBLIC_BUILD_ID || '').trim();
    if (envVer) return envVer;
  } catch {}

  try {
    // Astro/Vite production chunks carry a per-build content hash (e.g. /_astro/search-index.Bg3x9K1m.js)
    const hash = import.meta.url.match(/\/_astro\/[^/?#]+\.([a-zA-Z0-9_-]{6,16})\.js(?:[?#]|$)/)?.[1];
    if (hash) return hash;
  } catch {}

  return DEFAULT_BUILD_VERSION;
}

/** Builds `/data/search-index.json?v=<build>` respecting base URL and cache-busting build version. */
export function getSearchIndexUrl(options?: Pick<LoadVisualIndexOptions, 'base' | 'version' | 'url'>): string {
  if (options?.url) return options.url;
  const base =
    options?.base ||
    (typeof document !== 'undefined' ? document.getElementById('gallery-root')?.dataset.baseUrl || '/' : '/');
  const path = withBase(base, 'data/search-index.json');
  const v = resolveBuildVersion(options?.version);
  return `${path}?v=${encodeURIComponent(v)}`;
}

/** Synchronously returns the cached visual index if already loaded, or `null`. */
export function getCachedVisualIndex(): VisualSearchIndex | null {
  return cachedIndex;
}

/** Looks up one design/print's visual fields by code in the given index (or the RAM cache). */
export function getVisualEntry(
  code: string,
  index?: VisualSearchIndex | Record<string, VisualSearchEntry> | null,
): VisualSearchEntry | undefined {
  const source = index === undefined ? cachedIndex : index;
  if (!source) return undefined;
  const maybe = source as { items?: unknown };
  const map: Record<string, VisualSearchEntry> =
    maybe.items && typeof maybe.items === 'object' && !Array.isArray(maybe.items)
      ? (maybe.items as Record<string, VisualSearchEntry>)
      : (source as Record<string, VisualSearchEntry>);
  if (!code) return undefined;
  return map[code] || map[normalizeVisualCode(code)];
}

function notifyReady(index: VisualSearchIndex): void {
  for (const cb of [...readyListeners]) {
    readyListeners.delete(cb);
    try {
      cb(index);
    } catch {}
  }
  if (typeof window !== 'undefined' && typeof CustomEvent === 'function') {
    try {
      window.dispatchEvent(new CustomEvent('itsme:search-index-ready', { detail: index }));
    } catch {}
  }
}

/** Injects a parsed visual index into RAM cache (handy for tests or preloaded data). Pass `null` to clear. */
export function setVisualIndex(raw: unknown): VisualSearchIndex | null {
  if (raw === null || raw === undefined) {
    cachedIndex = null;
    loadSettled = false;
    inFlight = null;
    return null;
  }
  const parsed = parseVisualIndex(raw);
  cachedIndex = parsed;
  loadSettled = true;
  inFlight = null;
  if (parsed) notifyReady(parsed);
  return parsed;
}

/** Clears the in-memory visual index cache so the next `loadVisualIndex()` fetches again. */
export function resetVisualIndexCache(): void {
  cachedIndex = null;
  loadSettled = false;
  inFlight = null;
  readyListeners.clear();
}

/**
 * Fetches `/data/search-index.json?v=<build>` at most once per session and caches it in RAM.
 * Silently returns `null` when missing (404), offline, or malformed so customers never see an error.
 */
export function loadVisualIndex(options?: LoadVisualIndexOptions): Promise<VisualSearchIndex | null> {
  if (!options?.force) {
    if (cachedIndex) return Promise.resolve(cachedIndex);
    if (loadSettled) return Promise.resolve(null);
    if (inFlight) return inFlight;
  }
  if (typeof fetch !== 'function') return Promise.resolve(null);

  const url = getSearchIndexUrl(options);
  const req = fetch(url, { method: 'GET', cache: 'default' })
    .then(async (res) => {
      if (!res.ok) return null;
      const json = await res.json();
      return parseVisualIndex(json);
    })
    .catch(() => null)
    .then((parsed) => {
      loadSettled = true;
      if (parsed) {
        cachedIndex = parsed;
        notifyReady(parsed);
      }
      return parsed;
    })
    .finally(() => {
      if (inFlight === req) inFlight = null;
    });

  inFlight = req;
  return req;
}

/** Runs `cb` immediately if the visual index is already loaded, otherwise once when it finishes loading. */
export function onVisualIndexReady(cb: (index: VisualSearchIndex) => void): () => void {
  if (cachedIndex) {
    cb(cachedIndex);
    return () => {};
  }
  readyListeners.add(cb);
  return () => {
    readyListeners.delete(cb);
  };
}

/** False on Save-Data or slow 2g/3g links (same network guard as `preloadShownPictures`). */
export function canPreloadVisualIndexOnIdle(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const net = (navigator as { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (net?.saveData || /(?:^|[^0-9])(?:slow-2g|2g|3g)/i.test(net?.effectiveType || '')) return false;
  return true;
}

/**
 * Schedules a one-time background preload during browser idle (`requestIdleCallback` / `setTimeout 2500ms`)
 * on fast connections only. Returns a cleanup function suitable for `astro:before-swap`.
 */
export function scheduleVisualIndexPreload(options?: VisualIndexPreloadOptions): () => void {
  if (cachedIndex) {
    options?.onReady?.(cachedIndex);
    return () => {};
  }
  const unsub = options?.onReady ? onVisualIndexReady(options.onReady) : () => {};
  if (loadSettled || !canPreloadVisualIndexOnIdle()) return unsub;

  const delayMs = options?.delayMs ?? 2500;
  let timer = 0;
  let idleId = 0;
  const win = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    cancelIdleCallback?: (id: number) => void;
  };

  const trigger = () => {
    timer = 0;
    idleId = 0;
    void loadVisualIndex(options);
  };

  if (typeof win.requestIdleCallback === 'function') {
    idleId = win.requestIdleCallback(trigger, { timeout: delayMs });
  } else {
    timer = window.setTimeout(trigger, delayMs);
  }

  return () => {
    unsub();
    if (idleId && typeof win.cancelIdleCallback === 'function') win.cancelIdleCallback(idleId);
    if (timer) window.clearTimeout(timer);
  };
}

/**
 * Wires all 3 lazy-load timings onto a search field:
 * 1) `focus` / `pointerdown` on the input, 2) `immediate` (e.g. `/?q=...`), 3) fast-network idle preload.
 * Returns a cleanup function suitable for `astro:before-swap`.
 */
export function bindVisualIndexTriggers(
  input: HTMLInputElement | null,
  options?: BindVisualIndexOptions,
): () => void {
  const cleanups: Array<() => void> = [];
  if (cachedIndex) {
    options?.onReady?.(cachedIndex);
    return () => {};
  }

  let notified = false;
  const notifyOnce = (index: VisualSearchIndex) => {
    if (notified) return;
    notified = true;
    options?.onReady?.(index);
  };

  if (options?.onReady) {
    cleanups.push(onVisualIndexReady(notifyOnce));
  }

  const startNow = () => {
    void loadVisualIndex(options);
  };

  if (options?.immediate || input?.value.trim()) {
    startNow();
  } else {
    if (input) {
      const onTouch = () => startNow();
      input.addEventListener('focus', onTouch, { once: true, passive: true });
      input.addEventListener('pointerdown', onTouch, { once: true, passive: true });
      cleanups.push(() => {
        input.removeEventListener('focus', onTouch);
        input.removeEventListener('pointerdown', onTouch);
      });
    }
    if (options?.idlePreload !== false) {
      cleanups.push(scheduleVisualIndexPreload({ ...options, onReady: undefined }));
    }
  }

  return () => {
    for (const fn of cleanups) fn();
  };
}
