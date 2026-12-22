import { DEFAULT_STORAGE_CONFIG, SITE_CONFIG } from '../config/site';
import {
  buildStorageCandidates,
  isValidProvider,
  PROVIDER_LABELS,
  type StorageCandidate,
  type StorageProvider,
  type StorageRuntimeConfig,
} from './url';

/**
 * Safe slow-network stall timeout (12s).
 * NEVER use 2-3s because slow 4G connections can take 5-8s for a first load.
 */
export const CDN_STALL_TIMEOUT_MS = 12_000;

/**
 * Self-contained inline SVG placeholder shown ONLY when all 3 storage providers fail.
 * Uses data URI so it NEVER triggers an extra network request or infinite loop.
 */
export const CDN_PLACEHOLDER_SVG =
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400">
      <rect width="400" height="400" rx="24" fill="#181b24"/>
      <g fill="none" stroke="#38bdf8" stroke-opacity="0.35" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">
        <path d="M130 96l36-16c12 16 56 16 68 0l36 16 42 48-34 32-24-22v160H146V154l-24 22-34-32 42-48z"/>
      </g>
      <circle cx="200" cy="200" r="24" fill="#f59e0b" fill-opacity="0.18" stroke="#f59e0b" stroke-width="3"/>
      <text x="200" y="209" text-anchor="middle" fill="#fbbf24" font-family="system-ui,sans-serif" font-size="26" font-weight="bold">!</text>
      <text x="200" y="346" text-anchor="middle" fill="#e2e8f0" font-family="system-ui,sans-serif" font-size="15" font-weight="600">Không tải được ảnh tạm thời</text>
      <text x="200" y="368" text-anchor="middle" fill="#94a3b8" font-family="system-ui,sans-serif" font-size="12">Image temporarily unavailable</text>
    </svg>`,
  );

export interface LiveCdnStatusSnapshot {
  configuredProvider: StorageProvider;
  activeProvider: StorageProvider | 'placeholder';
  mode: 'manual' | 'auto-failover' | 'all-failed';
  failedProviders: StorageProvider[];
  updatedAt: string;
}

const FAILOVER_REPORT_KEY = 'itsme-cdn-failover-reported-v1';
const timerByImg = new WeakMap<HTMLImageElement, number>();
let viewportObserver: IntersectionObserver | null = null;
const pendingStallCallbacks = new WeakMap<Element, () => void>();

function clearImgTimer(img: HTMLImageElement) {
  const id = timerByImg.get(img);
  if (id !== undefined) {
    window.clearTimeout(id);
    timerByImg.delete(img);
  }
}

function getViewportObserver(): IntersectionObserver | null {
  if (typeof window === 'undefined' || !('IntersectionObserver' in window)) return null;
  if (!viewportObserver) {
    viewportObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const cb = pendingStallCallbacks.get(entry.target);
            if (cb) {
              pendingStallCallbacks.delete(entry.target);
              viewportObserver?.unobserve(entry.target);
              cb();
            }
          }
        }
      },
      { rootMargin: '120px' },
    );
  }
  return viewportObserver;
}

function parseTriedList(img: HTMLImageElement): StorageProvider[] {
  return String(img.dataset.cdnTried || '')
    .split(',')
    .map((s) => s.trim())
    .filter(isValidProvider);
}

function addTriedProvider(img: HTMLImageElement, prov: StorageProvider): StorageProvider[] {
  const list = parseTriedList(img);
  if (!list.includes(prov)) {
    list.push(prov);
    img.dataset.cdnTried = list.join(',');
  }
  return list;
}

function getStorageSignature(storage?: StorageRuntimeConfig | null): string {
  const st = storage || DEFAULT_STORAGE_CONFIG;
  const prov = isValidProvider(st.activeProvider) ? st.activeProvider : DEFAULT_STORAGE_CONFIG.activeProvider;
  const r2 = String(st.r2PublicUrl || DEFAULT_STORAGE_CONFIG.r2PublicUrl).trim();
  const gd = String(st.gdriveWorkerUrl || '').trim();
  const fb = Array.isArray(st.fallbackOrder) ? st.fallbackOrder.join(',') : DEFAULT_STORAGE_CONFIG.fallbackOrder.join(',');
  return `${prov}|${r2}|${gd}|${fb}`;
}

function notifyUserToastOnce(key: string, message: string) {
  if (typeof window === 'undefined') return;
  const shownMap: Record<string, boolean> = ((window as any).__ITSME_CDN_TOASTS__ =
    (window as any).__ITSME_CDN_TOASTS__ || {});
  if (shownMap[key]) return;
  shownMap[key] = true;
  if (typeof (window as any).__ITSME_SHOW_TOAST__ === 'function') {
    (window as any).__ITSME_SHOW_TOAST__(message);
  }
}

function reportFailoverToSheet(snapshot: LiveCdnStatusSnapshot) {
  if (typeof window === 'undefined') return;
  if (window.location.pathname.startsWith('/admin')) return;
  const webhook = SITE_CONFIG.googleSheetWebhookUrl;
  if (!webhook) return;

  const transitionKey = `${snapshot.configuredProvider}->${snapshot.activeProvider}`;
  try {
    const raw = sessionStorage.getItem(FAILOVER_REPORT_KEY);
    if (raw) {
      const prev = JSON.parse(raw);
      // Throttle: at most 1 report per 5 minutes for the same transition per visitor
      if (prev.key === transitionKey && Date.now() - (prev.at || 0) < 300_000) {
        return;
      }
    }
    sessionStorage.setItem(FAILOVER_REPORT_KEY, JSON.stringify({ key: transitionKey, at: Date.now() }));
  } catch {
    // continue even if sessionStorage is restricted
  }

  const payload = JSON.stringify({
    action: 'reportCdnFailover',
    configuredProvider: snapshot.configuredProvider,
    activeProvider: snapshot.activeProvider,
    failedProviders: snapshot.failedProviders,
    mode: snapshot.mode,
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
    // silent
  }
}

function updateLiveCdnStatus(
  configuredProvider: StorageProvider,
  activeProvider: StorageProvider | 'placeholder',
  failedProviders: StorageProvider[],
) {
  if (typeof window === 'undefined') return;
  const prev: LiveCdnStatusSnapshot | undefined = (window as any).__ITSME_CDN_STATUS__;
  const mode: LiveCdnStatusSnapshot['mode'] =
    activeProvider === 'placeholder'
      ? 'all-failed'
      : activeProvider !== configuredProvider
        ? 'auto-failover'
        : 'manual';

  // Avoid downgrading an active failover alert back to 'manual' unless configuredProvider changed
  if (
    prev &&
    prev.configuredProvider === configuredProvider &&
    prev.mode === 'auto-failover' &&
    mode === 'manual'
  ) {
    return;
  }

  const mergedFailed = Array.from(
    new Set<StorageProvider>([
      ...(prev && prev.configuredProvider === configuredProvider ? prev.failedProviders : []),
      ...failedProviders,
    ]),
  );

  const changed =
    !prev ||
    prev.configuredProvider !== configuredProvider ||
    prev.activeProvider !== activeProvider ||
    prev.mode !== mode;

  const snapshot: LiveCdnStatusSnapshot = {
    configuredProvider,
    activeProvider,
    mode,
    failedProviders: mergedFailed,
    updatedAt: new Date().toISOString(),
  };
  (window as any).__ITSME_CDN_STATUS__ = snapshot;

  if (changed) {
    window.dispatchEvent(new CustomEvent('itsme:cdn-status-change', { detail: snapshot }));
    if (mode === 'auto-failover' && activeProvider !== 'placeholder') {
      const fromLabel = PROVIDER_LABELS[configuredProvider].short;
      const toLabel = PROVIDER_LABELS[activeProvider].short;
      notifyUserToastOnce(
        `failover:${configuredProvider}->${activeProvider}`,
        `🛡️ ${fromLabel} tạm gián đoạn — hệ thống tự chuyển mượt sang ${toLabel}!`,
      );
      reportFailoverToSheet(snapshot);
    } else if (mode === 'all-failed') {
      const isEn = document.documentElement.dataset.lang === 'en';
      notifyUserToastOnce(
        'all-failed',
        isEn
          ? '⚠️ Unable to load some images from all 3 servers. Please check your connection or reload.'
          : '⚠️ Không tải được ảnh từ cả 3 nguồn (R2, Cloudinary, Drive). Vui lòng kiểm tra mạng hoặc tải lại trang!',
      );
      reportFailoverToSheet(snapshot);
    }
  }
}

function renderCardErrorBadge(img: HTMLImageElement, show: boolean) {
  const host = img.parentElement;
  if (!host) return;
  let badge = host.querySelector<HTMLElement>('[data-cdn-error-notice]');
  if (!show) {
    badge?.remove();
    return;
  }
  if (!badge) {
    badge = document.createElement('div');
    badge.dataset.cdnErrorNotice = 'true';
    badge.className =
      'pointer-events-none absolute inset-x-2 top-2 z-20 rounded-lg border border-amber-400/50 bg-black/80 px-2 py-1 text-center text-[10px] font-medium text-amber-300 backdrop-blur-sm';
    badge.innerHTML =
      '<span class="lang-vi">⚠️ Lỗi tải ảnh (3/3 nguồn)</span><span class="lang-en">⚠️ Image load error</span>';
    host.appendChild(badge);
  }
}

/**
 * Attaches safe, non-jittery, infinite-loop-proof CDN failover to a single <img>.
 * - Triggers ONLY on genuine `onerror` (404 / 5xx / network / blocked) OR after >=12s stall while visible.
 * - Tries each provider AT MOST ONCE per <img> element (tracked in `data-cdn-tried`).
 * - Falls back to inline SVG placeholder + error notice if all 3 providers fail.
 */
export function attachSafeCdnFailover(
  img: HTMLImageElement,
  storage?: StorageRuntimeConfig | null,
) {
  const effectiveStorage: StorageRuntimeConfig = {
    ...DEFAULT_STORAGE_CONFIG,
    ...(storage || {}),
    activeProvider: isValidProvider(storage?.activeProvider)
      ? storage!.activeProvider
      : DEFAULT_STORAGE_CONFIG.activeProvider,
  };

  const configuredProvider = effectiveStorage.activeProvider!;

  const candidates = buildStorageCandidates({
    code: img.dataset.code || '',
    cloudinaryUrl: img.dataset.cldSrc || '',
    driveId: img.dataset.driveId || '',
    r2Key: img.dataset.r2Key || '',
    width: Number(img.dataset.width || 720),
    storage: effectiveStorage,
  });

  if (candidates.length === 0) return;

  const sig = `${getStorageSignature(effectiveStorage)}|${candidates[0].url}`;

  const prevSig = img.dataset.cdnConfigSig || '';
  const currentProvRaw = img.dataset.cdnProvider || '';
  const earlyErrors: WeakSet<HTMLImageElement> | undefined = (window as any).__ITSME_EARLY_IMG_ERRORS__;
  const failedEarly = Boolean(earlyErrors?.has(img));

  // If config didn't change and this element is already bound & healthy or exhausted, skip!
  if (prevSig === sig && img.dataset.cdnBound === 'true') {
    if (img.dataset.cdnExhausted === 'true') return;
    if (img.complete && img.naturalWidth > 0) return;
  }

  // If Storage config changed (e.g., Admin switched provider in Sheet), reset per-element state cleanly
  if (prevSig && prevSig !== sig) {
    clearImgTimer(img);
    delete img.dataset.cdnTried;
    delete img.dataset.cdnExhausted;
    renderCardErrorBadge(img, false);
  }

  img.dataset.cdnConfigSig = sig;
  img.dataset.cdnBound = 'true';

  const armStallSafetyTimer = (activeCand: StorageCandidate) => {
    clearImgTimer(img);
    const startClock = () => {
      if (img.dataset.cdnExhausted === 'true') return;
      if (img.complete && img.naturalWidth > 0) return;
      clearImgTimer(img);
      const tId = window.setTimeout(() => {
        if (img.dataset.cdnExhausted === 'true') return;
        if (img.complete && img.naturalWidth > 0) return;
        if (img.dataset.cdnProvider !== activeCand.provider) return;
        advanceToNext(activeCand.provider);
      }, CDN_STALL_TIMEOUT_MS);
      timerByImg.set(img, tId);
    };

    // Never start a timeout for off-screen lazy images that haven't begun loading!
    if (img.loading === 'lazy') {
      const obs = getViewportObserver();
      if (obs) {
        pendingStallCallbacks.set(img, startClock);
        obs.observe(img);
        return;
      }
    }
    startClock();
  };

  const applyCandidate = (cand: StorageCandidate) => {
    clearImgTimer(img);
    addTriedProvider(img, cand.provider);
    img.dataset.cdnProvider = cand.provider;
    img.dataset.cdnExhausted = 'false';
    renderCardErrorBadge(img, false);

    // Clear srcset whenever switching to avoid mixed-provider browser srcset picks
    if (img.hasAttribute('srcset') && cand.provider !== 'cloudinary') {
      img.removeAttribute('srcset');
    }

    img.onload = () => {
      clearImgTimer(img);
      renderCardErrorBadge(img, false);
      const tried = parseTriedList(img);
      const failed = tried.filter((p) => p !== cand.provider);
      updateLiveCdnStatus(configuredProvider, cand.provider, failed);
    };

    img.onerror = () => {
      clearImgTimer(img);
      advanceToNext(cand.provider);
    };

    if (img.getAttribute('src') !== cand.url) {
      img.src = cand.url;
    }

    if (img.complete && img.naturalWidth > 0) {
      clearImgTimer(img);
      const tried = parseTriedList(img);
      const failed = tried.filter((p) => p !== cand.provider);
      updateLiveCdnStatus(configuredProvider, cand.provider, failed);
    } else {
      armStallSafetyTimer(cand);
    }
  };

  const advanceToNext = (failedProvider?: StorageProvider) => {
    clearImgTimer(img);
    if (img.dataset.cdnExhausted === 'true') return;
    if (failedProvider) addTriedProvider(img, failedProvider);

    const tried = parseTriedList(img);
    const next = candidates.find((c) => !tried.includes(c.provider));

    if (next) {
      applyCandidate(next);
      return;
    }

    // All 3 sources failed -> show safe inline SVG placeholder + error badge and STOP retrying
    img.dataset.cdnExhausted = 'true';
    img.dataset.cdnProvider = 'placeholder';
    img.onerror = null;
    img.onload = null;
    img.removeAttribute('srcset');
    img.src = CDN_PLACEHOLDER_SVG;
    renderCardErrorBadge(img, true);
    updateLiveCdnStatus(configuredProvider, 'placeholder', tried);
  };

  const primary = candidates[0];
  const alreadyUsingPrimary =
    currentProvRaw === primary.provider &&
    (img.getAttribute('src') === primary.url || img.currentSrc === primary.url);

  // Case 1: SSR image already loaded cleanly from the desired primary provider -> attach passive onerror only!
  if (alreadyUsingPrimary && img.complete && img.naturalWidth > 0 && !failedEarly) {
    addTriedProvider(img, primary.provider);
    img.onerror = () => advanceToNext(primary.provider);
    updateLiveCdnStatus(configuredProvider, primary.provider, []);
    return;
  }

  // Case 2: SSR image ALREADY failed before JS ran (e.g. R2 blocked at t=0 in DevTools!) -> failover immediately!
  if (
    alreadyUsingPrimary &&
    (failedEarly || (img.complete && img.naturalWidth === 0 && Boolean(img.getAttribute('src'))))
  ) {
    earlyErrors?.delete(img);
    advanceToNext(primary.provider);
    return;
  }

  // Case 3: Still in-flight on primary URL -> attach handlers WITHOUT resetting img.src (zero abort/re-download!)
  if (alreadyUsingPrimary && !img.complete) {
    addTriedProvider(img, primary.provider);
    img.onload = () => {
      clearImgTimer(img);
      renderCardErrorBadge(img, false);
      updateLiveCdnStatus(configuredProvider, primary.provider, []);
    };
    img.onerror = () => {
      clearImgTimer(img);
      advanceToNext(primary.provider);
    };
    armStallSafetyTimer(primary);
    return;
  }

  // Case 4: Storage config requires switching to another primary provider (e.g., Admin chose Cloudinary or Drive)
  applyCandidate(primary);
}

/**
 * Applies safe CDN failover across all `img[data-multi-cdn-img]` inside a container (or entire document).
 */
export function applyMultiCdnToContainer(
  container: ParentNode = document,
  storage?: StorageRuntimeConfig | null,
) {
  const imgs = container.querySelectorAll<HTMLImageElement>('img[data-multi-cdn-img]');
  imgs.forEach((img) => attachSafeCdnFailover(img, storage));
}

/**
 * Loads an HTMLImageElement with `crossOrigin="anonymous"` across the full CDN failover chain
 * (R2 -> Cloudinary -> Google Drive), trying each provider at most once with a 12s safety timeout.
 * Used by Canvas Fabric Color Changer & 3D/AR Studio so CORS matches Cloudflare R2 & never breaks!
 */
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
  if (opts.preferredUrl) {
    const cleanPref = opts.preferredUrl.replace(/[?&]_cors=1\b/, '');
    const idx = candidates.findIndex((c) => c.url === cleanPref || c.url === opts.preferredUrl);
    if (idx > 0) {
      const [found] = candidates.splice(idx, 1);
      candidates.unshift(found);
    }
  }

  const tried = new Set<string>();
  let lastError: Error | null = null;

  for (const cand of candidates) {
    if (tried.has(cand.provider)) continue;
    tried.add(cand.provider);

    const corsUrl = withCorsCacheIsolation(cand.url);
    try {
      const loaded = await new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        const timer = window.setTimeout(() => {
          img.onload = null;
          img.onerror = null;
          reject(new Error(`Timeout loading ${cand.provider}`));
        }, CDN_STALL_TIMEOUT_MS);

        img.onload = () => {
          window.clearTimeout(timer);
          if (img.naturalWidth > 0) resolve(img);
          else reject(new Error(`Empty image from ${cand.provider}`));
        };
        img.onerror = () => {
          window.clearTimeout(timer);
          reject(new Error(`Failed to load ${cand.provider}`));
        };
        img.src = corsUrl;
      });
      return { img: loaded, provider: cand.provider, url: cand.url };
    } catch (err: any) {
      // Fallback: CORS fetch -> Blob URL (bypasses stubborn browser image-cache CORS mismatches!)
      try {
        const blobImg = await loadImageViaFetchBlob(corsUrl);
        return { img: blobImg, provider: cand.provider, url: cand.url };
      } catch (blobErr: any) {
        lastError = blobErr instanceof Error ? blobErr : err instanceof Error ? err : new Error(String(err));
      }
    }
  }

  throw lastError || new Error('Không thể tải ảnh từ cả 3 nguồn lưu trữ (R2, Cloudinary, Drive).');
}
