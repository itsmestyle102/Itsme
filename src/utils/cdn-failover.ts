import { DEFAULT_STORAGE_CONFIG, SITE_CONFIG } from '../config/site';
import { checkPlatform, isOwnConnectionAlive } from './cdn-health';
import {
  ALL_STORAGE_PROVIDERS,
  buildStorageCandidates,
  cloudinaryMirrorUrl,
  isValidProvider,
  normalizeFallbackOrder,
  PROVIDER_LABELS,
  sanitizePublicR2Url,
  type StorageCandidate,
  type StorageProvider,
  type StorageRuntimeConfig,
} from './url';

/*
 * How pictures survive an outage (Cloudflare R2 -> Cloudinary -> Google Drive):
 * - Every picture has an ordered list of sources and tries each URL at most once.
 * - A platform is declared "down" only after a real load failure AND a failed health check, while the visitor's own
 *   connection works. One missing file, or a recolored picture stored elsewhere, is never an outage.
 * - Once a platform is down, all pictures still waiting for it move to the next platform at once.
 * - Customers never get a message. Only the admin's screen, /admin, /admin1 and the Google Sheet report the outage.
 */

/** After this silence we ask the platform whether it is alive (the picture keeps loading meanwhile). */
const CDN_STALL_CHECK_MS = 2_500;

/**
 * Slow-network limit (12s) before one picture moves on although its platform is alive.
 * NEVER use 2-3s: slow 4G connections can take 5-8s for a first load.
 */
export const CDN_STALL_TIMEOUT_MS = 12_000;
/** A picture still on its way over a weak connection is left alone this long before another copy is tried. */
const SLOW_NETWORK_MAX_MS = 45_000;
const SLOW_NETWORK_RECHECK_MS = 4_000;

/** How long a dead platform is skipped before it is checked again. */
const OUTAGE_MS = 120_000;
const RECHECK_LEAD_MS = 10_000;
/** Nothing is reported to the admin until a second check, after this pause, has failed too. */
const REPORT_CONFIRM_MS = 3_000;
const REPORT_THROTTLE_MS = 300_000;
const HEALTH_CACHE_MS = 15_000;
const RETRY_HEALTH_CACHE_MS = 5_000;
const SILENT_RETRY_DELAYS_MS = [6_000, 15_000, 40_000, 90_000, 180_000, 300_000];

const OUTAGE_KEY = 'itsme-cdn-outage-v1';
const REPORT_KEY = 'itsme-cdn-failover-reported-v2';

/** Neutral shirt outline shown when no source answers: no words and no warning sign, it reads as "still loading". */
export const CDN_PLACEHOLDER_SVG =
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400">
      <path d="M130 96l36-16c12 16 56 16 68 0l36 16 42 48-34 32-24-22v160H146V154l-24 22-34-32 42-48z" fill="#94a3b8" fill-opacity="0.1" stroke="#94a3b8" stroke-opacity="0.35" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`,
  );

export interface LiveCdnStatusSnapshot {
  configuredProvider: StorageProvider;
  activeProvider: StorageProvider | 'placeholder';
  mode: 'manual' | 'auto-failover' | 'all-failed';
  failedProviders: StorageProvider[];
  /** Fallback order in use; the position is the tier number the shop owner knows ("vòng 1, 2, 3"). */
  order: StorageProvider[];
  updatedAt: string;
}

/** Status of the 3 platforms, given which of them do not work right now. */
export function buildCdnStatus(
  storage: StorageRuntimeConfig,
  isFailed: (provider: StorageProvider) => boolean,
): LiveCdnStatusSnapshot {
  const configuredProvider = configuredProviderOf(storage);
  const order = normalizeFallbackOrder(storage.fallbackOrder, configuredProvider);
  const activeProvider = order.find((p) => !isFailed(p)) || 'placeholder';
  return {
    configuredProvider,
    activeProvider,
    mode:
      activeProvider === 'placeholder'
        ? 'all-failed'
        : activeProvider === configuredProvider
          ? 'manual'
          : 'auto-failover',
    failedProviders: order.filter(isFailed),
    order,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Platforms whose failure deserves an alarm. Google Drive is only the last resort and throttles busy visitors by itself,
 * so it counts only when the shop depends on it.
 */
export function seriousOutages(status?: LiveCdnStatusSnapshot | null): StorageProvider[] {
  if (!status) return [];
  const needsDrive = status.configuredProvider === 'gdrive' || status.mode === 'all-failed';
  return status.failedProviders.filter((p) => p !== 'gdrive' || needsDrive);
}

/** "Cloudflare R2 (vòng 1)": a platform with its tier number. */
export function tierLabel(status: LiveCdnStatusSnapshot, provider: StorageProvider): string {
  return `${PROVIDER_LABELS[provider].short} (vòng ${status.order.indexOf(provider) + 1})`;
}

/** Report of a real outage for the admin's screen, null when nothing serious is wrong. Never show it to customers. */
export function describeOutage(status?: LiveCdnStatusSnapshot | null): { title: string; detail: string } | null {
  const failed = seriousOutages(status);
  if (!status || failed.length === 0) return null;
  if (status.activeProvider === 'placeholder') {
    return {
      title: 'CẢ 3 KHO ẢNH ĐANG LỖI',
      detail:
        'Khách đang thấy khung áo trống, không có chữ báo lỗi nào. Web tự thử lại liên tục và tự hiện ảnh khi có kho chạy lại.',
    };
  }
  const names = failed.map((p) => tierLabel(status, p)).join(' và ').toUpperCase();
  const active = tierLabel(status, status.activeProvider);
  return status.mode === 'auto-failover'
    ? {
        title: `KHO ẢNH ${names} ĐANG LỖI`,
        detail: `Web đã tự chuyển sang ${active}. Khách vẫn xem ảnh bình thường và không thấy thông báo nào.`,
      }
    : {
        title: `KHO ẢNH DỰ PHÒNG ${names} ĐANG LỖI`,
        detail: `Web vẫn chạy tốt bằng ${active}, khách không bị ảnh hưởng.`,
      };
}

/* ============================== Platform health (one per browser tab) ============================== */

interface PlatformHealth {
  /** Later than now = the platform is skipped. 0 = no known outage. */
  downUntil: number;
  checkedAt: number;
  lastUp: boolean;
  checking: Promise<boolean> | null;
}

const freshHealth = (): PlatformHealth => ({ downUntil: 0, checkedAt: 0, lastUp: true, checking: null });
const health: Record<StorageProvider, PlatformHealth> = {
  r2: freshHealth(),
  cloudinary: freshHealth(),
  gdrive: freshHealth(),
};
const failedUrls = new Set<string>();
const sampleUrls: Record<StorageProvider, string[]> = { r2: [], cloudinary: [], gdrive: [] };
let currentStorage: StorageRuntimeConfig = DEFAULT_STORAGE_CONFIG;
let recheckTimer = 0;

function isDown(provider: StorageProvider): boolean {
  return health[provider].downUntil > Date.now();
}

function rememberOutages() {
  try {
    const open = ALL_STORAGE_PROVIDERS.filter(isDown).map((p) => [p, health[p].downUntil]);
    if (open.length > 0) sessionStorage.setItem(OUTAGE_KEY, JSON.stringify(Object.fromEntries(open)));
    else sessionStorage.removeItem(OUTAGE_KEY);
  } catch {
    // storage may be blocked: the outage is simply detected again on the next page
  }
}

/** The next page must not wait again for a platform that was found dead a moment ago. */
function restoreOutages() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(OUTAGE_KEY) || '{}');
    for (const p of ALL_STORAGE_PROVIDERS) {
      const until = Number(saved[p] || 0);
      if (until > Date.now()) health[p].downUntil = Math.min(until, Date.now() + OUTAGE_MS);
    }
  } catch {
    // ignore unreadable data
  }
}

function configuredProviderOf(storage: StorageRuntimeConfig): StorageProvider {
  return isValidProvider(storage.activeProvider) ? storage.activeProvider : DEFAULT_STORAGE_CONFIG.activeProvider;
}

function publishStatus() {
  const snapshot = buildCdnStatus(currentStorage, isDown);
  const keyOf = (s?: LiveCdnStatusSnapshot) =>
    s ? `${s.configuredProvider}|${s.activeProvider}|${s.failedProviders.join(',')}` : '';
  if (keyOf((window as any).__ITSME_CDN_STATUS__) === keyOf(snapshot)) return;
  (window as any).__ITSME_CDN_STATUS__ = snapshot;
  window.dispatchEvent(new CustomEvent('itsme:cdn-status-change', { detail: snapshot }));
}

async function askPlatform(provider: StorageProvider): Promise<boolean> {
  const samples = sampleUrls[provider];
  const res = await checkPlatform(provider, {
    r2Base: sanitizePublicR2Url(currentStorage.r2PublicUrl),
    sampleUrl: samples.find((u) => !failedUrls.has(u)) || samples[0],
  });
  return res.up;
}

/**
 * Resolves to false only when the platform is really down for a visitor whose own connection works.
 * All pictures share one check; a fresh answer (maxAgeMs) is reused.
 */
function verifyPlatform(provider: StorageProvider, maxAgeMs = HEALTH_CACHE_MS): Promise<boolean> {
  const h = health[provider];
  if (h.checking) return h.checking;
  if (Date.now() - h.checkedAt < maxAgeMs) return Promise.resolve(h.lastUp);
  h.checking = (async () => {
    const [up, online] = await Promise.all([askPlatform(provider), isOwnConnectionAlive()]);
    if (up) markUp(provider);
    else if (online) markDown(provider);
    h.lastUp = up || !online;
    return h.lastUp;
  })().finally(() => {
    h.checkedAt = Date.now();
    h.checking = null;
  });
  return h.checking;
}

function markUp(provider: StorageProvider) {
  if (!health[provider].downUntil) return;
  health[provider].downUntil = 0;
  rememberOutages();
  publishStatus();
}

function markDown(provider: StorageProvider) {
  const wasDown = isDown(provider);
  health[provider].downUntil = Date.now() + OUTAGE_MS;
  rememberOutages();
  publishStatus();
  scheduleRecheck();
  if (wasDown) return;
  document.querySelectorAll<HTMLImageElement>('img[data-multi-cdn-img]').forEach((img) => {
    const state = states.get(img);
    if (state?.current?.provider !== provider || isLoaded(img)) return;
    if (pendingStallCallbacks.has(img)) {
      // Off-screen picture that is not needed yet: point it to a living platform, nothing has failed for it so far.
      const next = nextCandidate(state);
      if (next && !isDown(next.provider)) load(img, state, next);
      return;
    }
    state.failed.add(state.current.url);
    advance(img, state);
  });
  window.setTimeout(() => void reportOutage(), REPORT_CONFIRM_MS);
}

/** Checks dead platforms again just before their pause ends, so the website returns to R2 by itself. */
function scheduleRecheck() {
  if (recheckTimer) return;
  recheckTimer = window.setTimeout(async () => {
    recheckTimer = 0;
    const down = ALL_STORAGE_PROVIDERS.filter((p) => health[p].downUntil > 0);
    if (document.visibilityState === 'visible') {
      await Promise.all(down.map((p) => verifyPlatform(p, 0)));
    }
    if (ALL_STORAGE_PROVIDERS.some((p) => health[p].downUntil > 0)) scheduleRecheck();
    publishStatus();
  }, OUTAGE_MS - RECHECK_LEAD_MS);
}

/** Tells the Google Sheet about an outage that two checks in a row have confirmed. Never shown to the customer. */
async function reportOutage() {
  if (window.location.pathname.startsWith('/admin')) return;
  const webhook = SITE_CONFIG.googleSheetWebhookUrl;
  if (!webhook) return;

  const suspects = ALL_STORAGE_PROVIDERS.filter(isDown);
  const [online, ...answers] = await Promise.all([isOwnConnectionAlive(), ...suspects.map(askPlatform)]);
  if (!online) return;
  suspects.forEach((p, i) => {
    if (answers[i]) markUp(p);
  });
  const status: LiveCdnStatusSnapshot = (window as any).__ITSME_CDN_STATUS__;
  const failedProviders = seriousOutages(status);
  if (failedProviders.length === 0) return;

  const key = `${status.configuredProvider}|${failedProviders.join(',')}`;
  try {
    const prev = JSON.parse(sessionStorage.getItem(REPORT_KEY) || 'null');
    if (prev?.key === key && Date.now() - (prev.at || 0) < REPORT_THROTTLE_MS) return;
    sessionStorage.setItem(REPORT_KEY, JSON.stringify({ key, at: Date.now() }));
  } catch {
    // continue even if sessionStorage is restricted
  }

  const payload = JSON.stringify({
    action: 'reportCdnFailover',
    configuredProvider: status.configuredProvider,
    activeProvider: status.activeProvider,
    failedProviders,
    mode: status.mode,
    confirmed: true,
    path: window.location.pathname,
  });
  try {
    if (navigator.sendBeacon) {
      navigator.sendBeacon(webhook, new Blob([payload], { type: 'text/plain;charset=UTF-8' }));
    } else {
      fetch(webhook, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: payload,
      }).catch(() => {});
    }
  } catch {
    // reporting must never disturb the page
  }
}

/* ============================== One state per <img> ============================== */

interface ImgState {
  signature: string;
  candidates: StorageCandidate[];
  /** URLs that did not work for this picture. */
  failed: Set<string>;
  /** Source being shown or loaded; null while the neutral placeholder is shown. */
  current: StorageCandidate | null;
  timer: number;
  retries: number;
}

const states = new WeakMap<HTMLImageElement, ImgState>();
/** When a picture last arrived from each platform: pictures still coming in mean a weak connection, not a fault. */
const lastArrival = new Map<string, number>();
const waitingImages = new Set<HTMLImageElement>();
const pendingStallCallbacks = new WeakMap<Element, () => void>();
let viewportObserver: IntersectionObserver | null = null;

function isLoaded(img: HTMLImageElement): boolean {
  return img.complete && img.naturalWidth > 0;
}

/** A broken picture stays invisible while its next source loads, so customers never see a broken-image icon. */
function setPending(img: HTMLImageElement, pending: boolean) {
  if (pending) img.setAttribute('data-cdn-pending', '');
  else img.removeAttribute('data-cdn-pending');
}

function clearTimer(state: ImgState) {
  window.clearTimeout(state.timer);
  state.timer = 0;
}

function whenVisible(img: HTMLImageElement, run: () => void) {
  if (img.loading !== 'lazy' || !('IntersectionObserver' in window)) {
    run();
    return;
  }
  // Never start a clock for off-screen lazy pictures that have not begun loading.
  viewportObserver ||= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const callback = pendingStallCallbacks.get(entry.target);
        pendingStallCallbacks.delete(entry.target);
        viewportObserver?.unobserve(entry.target);
        callback?.();
      }
    },
    { rootMargin: '120px' },
  );
  pendingStallCallbacks.set(img, run);
  viewportObserver.observe(img);
}

function nextCandidate(state: ImgState): StorageCandidate | null {
  const left = state.candidates.filter((c) => !state.failed.has(c.url));
  return left.find((c) => !isDown(c.provider)) || left[0] || null;
}

function noteFailure(cand: StorageCandidate) {
  failedUrls.add(cand.url);
  if (navigator.onLine !== false) void verifyPlatform(cand.provider);
}

/** Follows one source of one picture: success, failure, or a silence that is too long. */
function watch(img: HTMLImageElement, state: ImgState, cand: StorageCandidate) {
  clearTimer(state);
  state.current = cand;
  img.dataset.cdnProvider = cand.provider;

  const isCurrent = () => states.get(img) === state && state.current === cand;
  img.onload = () => {
    if (!isCurrent()) return;
    clearTimer(state);
    state.retries = 0;
    lastArrival.set(cand.provider, Date.now());
    setPending(img, false);
    // A picture came through from a platform we believed dead: check whether the outage is over.
    if (isDown(cand.provider)) void verifyPlatform(cand.provider);
  };
  img.onerror = () => {
    if (!isCurrent() || !img.isConnected || !img.getAttribute('src')) return;
    state.failed.add(cand.url);
    if (!cand.isThumb) noteFailure(cand);
    advance(img, state);
  };
  if (isLoaded(img)) return;

  const stillWaiting = () => isCurrent() && img.isConnected && !isLoaded(img);
  whenVisible(img, () => {
    if (!stillWaiting()) return;
    const startedAt = Date.now();
    clearTimer(state);
    state.timer = window.setTimeout(async () => {
      if (!stillWaiting()) return;
      // A dead platform moves this picture on by itself (see markDown).
      await verifyPlatform(cand.provider);
      if (!stillWaiting()) return;
      const giveUp = () => {
        if (!stillWaiting()) return;
        // Starting a second (often much bigger) copy on a crowded weak connection only makes every picture later.
        const moving = img.naturalWidth > 0 || Date.now() - (lastArrival.get(cand.provider) || 0) < SLOW_NETWORK_RECHECK_MS + 1_000;
        if (moving && !isDown(cand.provider) && Date.now() - startedAt < SLOW_NETWORK_MAX_MS) {
          state.timer = window.setTimeout(giveUp, SLOW_NETWORK_RECHECK_MS);
          return;
        }
        // Alive but very slow: try another copy. The last source is never interrupted.
        if (state.candidates.some((c) => c !== cand && !state.failed.has(c.url))) {
          state.failed.add(cand.url);
          advance(img, state);
        }
      };
      state.timer = window.setTimeout(giveUp, Math.max(0, CDN_STALL_TIMEOUT_MS - (Date.now() - startedAt)));
    }, CDN_STALL_CHECK_MS);
  });
}

function load(img: HTMLImageElement, state: ImgState, cand: StorageCandidate) {
  // A leftover srcset would make the browser pick another picture than the one we ask for.
  img.removeAttribute('srcset');
  // With decoding="async" the browser paints an empty frame between the visible picture and its replacement.
  if (isLoaded(img)) img.decoding = 'sync';
  img.src = cand.url;
  watch(img, state, cand);
}

function advance(img: HTMLImageElement, state: ImgState) {
  clearTimer(state);
  const next = navigator.onLine === false ? null : nextCandidate(state);
  if (next) {
    setPending(img, true);
    load(img, state, next);
  } else {
    showPlaceholder(img, state);
  }
}

function showPlaceholder(img: HTMLImageElement, state: ImgState) {
  state.current = null;
  img.dataset.cdnProvider = 'placeholder';
  img.onerror = null;
  img.onload = () => setPending(img, false);
  img.removeAttribute('srcset');
  img.src = CDN_PLACEHOLDER_SVG;
  waitingImages.add(img);
  scheduleSilentRetry(img, state);
}

function scheduleSilentRetry(img: HTMLImageElement, state: ImgState) {
  clearTimer(state);
  const delay = SILENT_RETRY_DELAYS_MS[state.retries];
  if (delay === undefined) return;
  state.retries += 1;
  state.timer = window.setTimeout(() => void retryQuietly(img, state), delay);
}

function preload(url: string, crossOrigin: string | null): Promise<boolean> {
  return new Promise((resolve) => {
    const pic = new Image();
    if (crossOrigin !== null) pic.crossOrigin = crossOrigin;
    const timer = window.setTimeout(() => resolve(false), CDN_STALL_TIMEOUT_MS);
    const done = (ok: boolean) => {
      window.clearTimeout(timer);
      resolve(ok);
    };
    pic.onload = () => done(pic.naturalWidth > 0);
    pic.onerror = () => done(false);
    pic.src = url;
  });
}

/** Looks for a working source in the background; only a picture that has really loaded replaces the placeholder. */
async function retryQuietly(img: HTMLImageElement, state: ImgState) {
  clearTimer(state);
  const stillWaiting = () => states.get(img) === state && !state.current && img.isConnected;
  if (navigator.onLine !== false && stillWaiting()) {
    // One shared check per dead platform instead of every waiting picture knocking on every door.
    const dead = ALL_STORAGE_PROVIDERS.filter((p) => isDown(p) && state.candidates.some((c) => c.provider === p));
    await Promise.all(dead.map((p) => verifyPlatform(p, RETRY_HEALTH_CACHE_MS)));
    for (const cand of state.candidates.filter((c) => !isDown(c.provider))) {
      if (!stillWaiting()) break;
      if (!(await preload(cand.url, img.crossOrigin)) || !stillWaiting()) continue;
      waitingImages.delete(img);
      state.failed.clear();
      load(img, state, cand);
      return;
    }
  }
  if (stillWaiting()) scheduleSilentRetry(img, state);
  else waitingImages.delete(img);
}

function retryAllWaiting() {
  for (const img of [...waitingImages]) {
    const state = states.get(img);
    if (!state) continue;
    state.retries = 0;
    void retryQuietly(img, state);
  }
}

if (typeof window !== 'undefined') {
  restoreOutages();
  if (ALL_STORAGE_PROVIDERS.some(isDown)) {
    scheduleRecheck();
    // The previous page may have been left before its report was confirmed (repeats are throttled).
    window.setTimeout(() => void reportOutage(), REPORT_CONFIRM_MS);
  }
  window.addEventListener('online', retryAllWaiting);
}

/**
 * Attaches quiet failover to a single <img>. Safe to call again whenever the storage config changes:
 * nothing happens while the picture already follows the same list of sources.
 */
export function attachSafeCdnFailover(img: HTMLImageElement, storage?: StorageRuntimeConfig | null) {
  if (img.hasAttribute('data-cdn-wait')) return; // starts later, after the main picture (SubPicGallery.astro)
  const effectiveStorage: StorageRuntimeConfig = { ...DEFAULT_STORAGE_CONFIG, ...(storage || {}) };
  effectiveStorage.activeProvider = configuredProviderOf(effectiveStorage);
  if (storage) currentStorage = effectiveStorage;

  const candidates = buildStorageCandidates({
    code: img.dataset.code || '',
    cloudinaryUrl: img.dataset.cldSrc || '',
    driveId: img.dataset.driveId || '',
    r2Key: img.dataset.r2Key || '',
    thumbKey: img.dataset.thumbKey || '',
    width: Number(img.dataset.width || 720),
    storage: effectiveStorage,
  });
  if (candidates.length === 0) return;
  for (const c of candidates) {
    if (c.isThumb) continue;
    const known = sampleUrls[c.provider];
    if (known.length < 6 && !known.includes(c.url)) known.push(c.url);
  }

  const src = img.getAttribute('src') || '';
  const signature = candidates.map((c) => c.url).join('|');
  const loaded = isLoaded(img);
  const previous = states.get(img);
  if (previous) {
    // Same sources: keep what is shown (also a recolor preview drawn by the studio) or what is still loading.
    if (previous.signature === signature && (loaded || src === previous.current?.url)) return;
    clearTimer(previous);
    waitingImages.delete(img);
  }

  const state: ImgState = { signature, candidates, failed: new Set(), current: null, timer: 0, retries: 0 };
  states.set(img, state);

  const earlyErrors: WeakSet<HTMLImageElement> | undefined = (window as any).__ITSME_EARLY_IMG_ERRORS__;
  // The early list covers the time before this script took over; later failures are tracked in the state of the picture.
  const failedAlready = !loaded && Boolean(src) && (img.complete || (!previous && Boolean(earlyErrors?.has(img))));
  earlyErrors?.delete(img);

  const shown = candidates.find((c) => c.url === src || c.url === img.currentSrc) || null;
  if (shown && failedAlready) {
    // The picture failed before this script ran (for example R2 blocked at the very first moment).
    state.failed.add(shown.url);
    if (!shown.isThumb) noteFailure(shown);
  }
  if (failedAlready) {
    advance(img, state);
    return;
  }

  const wanted = nextCandidate(state)!;
  if (shown && (shown === wanted || (loaded && candidates.indexOf(shown) < candidates.indexOf(wanted)))) {
    // Right picture already there, or still loading from the right place: only listen, never restart the download.
    if (loaded) setPending(img, false);
    watch(img, state, shown);
    return;
  }
  load(img, state, wanted);
}

/**
 * Applies quiet CDN failover across all `img[data-multi-cdn-img]` inside a container (or entire document).
 */
export function applyMultiCdnToContainer(
  container: ParentNode = document,
  storage?: StorageRuntimeConfig | null,
) {
  const imgs = container.querySelectorAll<HTMLImageElement>('img[data-multi-cdn-img]');
  imgs.forEach((img) => attachSafeCdnFailover(img, storage));
  publishStatus();
}

const MIRRORED_KEY = 'itsme-cloudinary-mirrored-v1';

/**
 * Cloudinary copies an R2 picture on its first request. Asking for it once, right after the admin saved it, gives
 * tier 2 its own copy before any outage. Each picture is asked for once per admin browser.
 */
export function mirrorToCloudinary(r2KeysOrUrls: string[], r2Base?: string) {
  let done: string[] = [];
  try {
    done = JSON.parse(localStorage.getItem(MIRRORED_KEY) || '[]');
  } catch {
    // unreadable list: simply ask again
  }
  for (const url of new Set(r2KeysOrUrls.map((src) => cloudinaryMirrorUrl(src, r2Base, 720)))) {
    if (!url || done.includes(url)) continue;
    const pic = new Image();
    pic.onload = () => {
      done.push(url);
      try {
        localStorage.setItem(MIRRORED_KEY, JSON.stringify(done.slice(-500)));
      } catch {
        // storage may be blocked: asked again next time
      }
    };
    pic.src = url;
  }
}

/* ============================== Canvas pictures (color changer, 3D, AR) ============================== */

function withCorsCacheIsolation(rawUrl: string): string {
  try {
    const u = new URL(rawUrl, window.location.origin);
    // Isolate CORS cache entry from non-CORS gallery <img> cache entries so Chrome never raises false CORS errors!
    if (!u.searchParams.has('_cors')) {
      u.searchParams.set('_cors', '1');
    }
    return u.toString();
  } catch {
    return rawUrl.includes('?') ? `${rawUrl}&_cors=1` : `${rawUrl}?_cors=1`;
  }
}

async function loadImageViaFetchBlob(url: string): Promise<HTMLImageElement> {
  const ctrl = new AbortController();
  const tid = window.setTimeout(() => ctrl.abort(), CDN_STALL_TIMEOUT_MS);
  try {
    const res = await fetch(url, { mode: 'cors', credentials: 'omit', signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(objUrl);
        if (img.naturalWidth > 0) resolve(img);
        else reject(new Error('Empty blob image'));
      };
      img.onerror = () => {
        URL.revokeObjectURL(objUrl);
        reject(new Error('Failed to decode blob image'));
      };
      img.src = objUrl;
    });
  } finally {
    window.clearTimeout(tid);
  }
}

function loadCorsImage(cand: StorageCandidate, corsUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const finish = (problem?: string) => {
      window.clearTimeout(checkTimer);
      window.clearTimeout(limitTimer);
      img.onload = null;
      img.onerror = null;
      if (problem) reject(new Error(`${cand.provider}: ${problem}`));
      else resolve(img);
    };
    const checkTimer = window.setTimeout(async () => {
      if (!(await verifyPlatform(cand.provider))) finish('platform is down');
    }, CDN_STALL_CHECK_MS);
    const limitTimer = window.setTimeout(() => finish('timeout'), CDN_STALL_TIMEOUT_MS);
    img.onload = () => finish(img.naturalWidth > 0 ? undefined : 'empty image');
    img.onerror = () => finish('load error');
    img.src = corsUrl;
  });
}

/**
 * Loads an HTMLImageElement with `crossOrigin="anonymous"` across the full failover chain
 * (R2 -> Cloudinary -> Google Drive), trying each source at most once.
 * Used by Canvas Fabric Color Changer & 3D/AR Studio so CORS matches Cloudflare R2 & never breaks!
 */
export async function loadImageWithCorsFailover(opts: {
  code?: string;
  cloudinaryUrl?: string;
  driveId?: string;
  r2Key?: string;
  width?: number;
  preferredUrl?: string;
  storage?: StorageRuntimeConfig | null;
}): Promise<{ img: HTMLImageElement; provider: StorageProvider; url: string }> {
  const candidates = buildStorageCandidates({
    code: opts.code,
    cloudinaryUrl: opts.cloudinaryUrl,
    driveId: opts.driveId,
    r2Key: opts.r2Key,
    width: opts.width || 1200,
    storage: opts.storage,
  });

  // If the visible detail image already resolved to a fallback URL, try that exact working candidate first
  const preferred = String(opts.preferredUrl || '').replace(/[?&]_cors=1\b/, '');
  const others = candidates.filter((c) => c.url !== preferred);
  const ordered = [
    ...candidates.filter((c) => c.url === preferred),
    ...others.filter((c) => !isDown(c.provider)),
    ...others.filter((c) => isDown(c.provider)),
  ];

  for (const cand of ordered) {
    const corsUrl = withCorsCacheIsolation(cand.url);
    try {
      return { img: await loadCorsImage(cand, corsUrl), provider: cand.provider, url: cand.url };
    } catch {
      if (isDown(cand.provider)) continue;
    }
    // CORS fetch -> Blob URL (bypasses stubborn browser image-cache CORS mismatches!)
    try {
      return { img: await loadImageViaFetchBlob(corsUrl), provider: cand.provider, url: cand.url };
    } catch {
      noteFailure(cand);
    }
  }

  throw new Error('Ảnh mẫu áo đang tải hơi lâu, bạn thử lại sau ít phút nhé!');
}
