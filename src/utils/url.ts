import {
  CLOUDINARY_MIRROR,
  DEFAULT_STORAGE_CONFIG,
  SITE_CONFIG,
  type StorageProviderId,
} from '../config/site';
import shirtOverrideThumbs from '../data/shirt-override-thumbs.json';

const SHIRT_OVERRIDE_THUMBS = shirtOverrideThumbs as Record<string, string>;

export type StorageProvider = StorageProviderId;

export interface StorageCandidate {
  provider: StorageProvider;
  url: string;
  /** The recolored / replaced picture chosen by the admin (Sheet 09 column H). Where it is stored is a choice, never an outage. */
  isOverride?: boolean;
  /** Small grid thumbnail on R2; 404 silently falls back to the full picture without triggering outage checks. */
  isThumb?: boolean;
}

export interface StorageRuntimeStatus {
  mode?: 'manual' | 'auto-failover' | 'all-failed';
  configuredProvider?: StorageProvider;
  activeProvider?: StorageProvider | 'placeholder';
  failedProvider?: string;
  message?: string;
  updatedAt?: string;
}

export interface StorageRuntimeConfig {
  activeProvider?: StorageProvider;
  gdriveWorkerUrl?: string;
  r2PublicUrl?: string;
  fallbackOrder?: string[];
  mediaMap?: Record<string, { d?: string; r?: string; p?: string; c?: string; o?: string }>;
  runtimeStatus?: StorageRuntimeStatus;
}

export const ALL_STORAGE_PROVIDERS: StorageProvider[] = ['r2', 'cloudinary', 'gdrive'];

export const PROVIDER_LABELS: Record<StorageProvider, { vi: string; en: string; short: string }> = {
  r2: { vi: 'Cloudflare R2 (Mode 3)', en: 'Cloudflare R2 (Mode 3)', short: 'Cloudflare R2' },
  cloudinary: { vi: 'Cloudinary (Mode 1)', en: 'Cloudinary (Mode 1)', short: 'Cloudinary' },
  gdrive: { vi: 'Google Drive (Mode 2)', en: 'Google Drive (Mode 2)', short: 'Google Drive' },
};

/**
 * Always joins URL segments using POSIX forward slashes (fixes Windows path.join backslashes).
 */
export function withBase(base: string, ...segments: string[]): string {
  const cleanBase = (base || '/').replace(/\\/g, '/').replace(/\/+$/, '');
  const cleanParts = segments
    .map((s) => String(s || '').replace(/\\/g, '/').replace(/^\/+|\/+$/g, ''))
    .filter(Boolean);
  if (cleanParts.length === 0) {
    return cleanBase ? `${cleanBase}/` : '/';
  }
  return `${cleanBase}/${cleanParts.join('/')}`;
}

/**
 * Injects or updates Cloudinary responsive optimization transforms (f_auto, q_auto, c_limit)
 * cleanly without duplicating transforms when the stored URL already carries f_auto,q_auto.
 */
export function optimizeCloudinaryUrl(src: string, width?: number): string {
  if (!src || !src.includes('res.cloudinary.com') || !src.includes('/image/upload/')) {
    return src;
  }
  const parts = src.split('/image/upload/');
  if (parts.length !== 2) return src;

  let tail = parts[1];
  const segments = tail.split('/');
  if (segments.length > 1 && /^(f_|q_|w_|h_|c_)/.test(segments[0])) {
    segments.shift();
    tail = segments.join('/');
  }

  const transform = width
    ? `f_auto,q_auto,w_${width},c_limit`
    : 'f_auto,q_auto';
  return `${parts[0]}/image/upload/${transform}/${tail}`;
}

export function buildCloudinarySrcSet(src: string, widths: number[] = [420, 720, 1080]): string | undefined {
  if (!src || !src.includes('res.cloudinary.com') || !src.includes('/image/upload/')) {
    return undefined;
  }
  return widths.map((w) => `${optimizeCloudinaryUrl(src, w)} ${w}w`).join(', ');
}

/**
 * Normalizes any product code ("51", "051", "itsme51", "ITSME-051") -> "ITSME-051".
 */
export function normalizeDesignCode(raw?: string): string {
  const s = String(raw || '').trim().toUpperCase().replace(/^#/, '');
  if (!s) return '';
  const m = s.match(/^(?:ITSME[-_\s]*)?0*(\d+)$/i);
  if (m) {
    const num = Number.parseInt(m[1], 10);
    if (!Number.isNaN(num) && num > 0) {
      return `ITSME-${String(num).padStart(3, '0')}`;
    }
  }
  return s;
}

export function isValidProvider(val?: string): val is StorageProvider {
  return val === 'r2' || val === 'cloudinary' || val === 'gdrive';
}

/**
 * Checks if a URL is a forbidden private S3 R2 API endpoint (*.r2.cloudflarestorage.com).
 * Frontend MUST NEVER use S3 API endpoints!
 */
export function isPrivateR2S3Endpoint(url?: string): boolean {
  return /\.r2\.cloudflarestorage\.com/i.test(String(url || ''));
}

/**
 * Sanitizes the Public Custom Domain for Cloudflare R2.
 * - Rejects *.r2.cloudflarestorage.com (private S3 endpoint).
 * - Defaults to DEFAULT_STORAGE_CONFIG.r2PublicUrl (https://img.itsme.style).
 */
export function sanitizePublicR2Url(raw?: string): string {
  const clean = String(raw || '').trim().replace(/\/+$/, '');
  if (!clean) return DEFAULT_STORAGE_CONFIG.r2PublicUrl;
  if (!/^https?:\/\//i.test(clean) || isPrivateR2S3Endpoint(clean)) {
    return DEFAULT_STORAGE_CONFIG.r2PublicUrl;
  }
  return clean;
}

/**
 * Sanitizes the optional Cloudflare Worker URL caching Google Drive images.
 * - Rejects *.r2.cloudflarestorage.com.
 * - Guards against accidental domain swap where someone pastes the R2 Public Domain
 *   (e.g. https://img.itsme.style) into the Google Drive Worker field.
 */
export function sanitizeGdriveWorkerUrl(raw?: string, r2PublicUrl?: string): string {
  const clean = String(raw || '').trim().replace(/\/+$/, '');
  if (!clean || !/^https?:\/\//i.test(clean) || isPrivateR2S3Endpoint(clean)) {
    return '';
  }
  const r2Norm = sanitizePublicR2Url(r2PublicUrl).toLowerCase();
  if (clean.toLowerCase() === r2Norm) {
    return '';
  }
  return clean;
}

export function normalizeFallbackOrder(
  rawOrder?: string[] | string,
  activeProvider?: StorageProvider,
): StorageProvider[] {
  const active: StorageProvider = isValidProvider(activeProvider)
    ? activeProvider
    : DEFAULT_STORAGE_CONFIG.activeProvider;

  const parsed: StorageProvider[] = Array.isArray(rawOrder)
    ? rawOrder.map((s) => String(s || '').trim().toLowerCase()).filter(isValidProvider)
    : typeof rawOrder === 'string'
      ? rawOrder
          .split(/[,;\s]+/)
          .map((s) => s.trim().toLowerCase())
          .filter(isValidProvider)
      : [];

  const baseOrder = parsed.length > 0 ? parsed : DEFAULT_STORAGE_CONFIG.fallbackOrder;
  return Array.from(new Set<StorageProvider>([active, ...baseOrder, ...ALL_STORAGE_PROVIDERS]));
}

/** Tells which of the 3 platforms serves a full image URL. */
export function providerOfUrl(url: string, r2Base: string = DEFAULT_STORAGE_CONFIG.r2PublicUrl): StorageProvider {
  const u = String(url || '').toLowerCase();
  const isR2 =
    [r2Base, DEFAULT_STORAGE_CONFIG.r2PublicUrl].some((b) => b && u.startsWith(`${b.toLowerCase()}/`)) ||
    /^https?:\/\/[^/]+\.r2\.dev\//.test(u);
  if (isR2) return 'r2';
  return u.includes('res.cloudinary.com') ? 'cloudinary' : 'gdrive';
}

/**
 * Cloudinary copy of a picture stored on R2 (see CLOUDINARY_MIRROR). Accepts an R2 key or a full R2 URL.
 * Returns '' when the picture is not in the mirrored R2 folder.
 */
export function cloudinaryMirrorUrl(r2KeyOrUrl: string, r2Base?: string, width?: number): string {
  let key = String(r2KeyOrUrl || '').trim();
  if (/^https?:\/\//i.test(key)) {
    if (providerOfUrl(key, r2Base) !== 'r2') return '';
    key = key.replace(/^https?:\/\/[^/]+/i, '');
  }
  key = key.replace(/^\/+/, '').split(/[?#]/)[0];
  if (!key.startsWith(CLOUDINARY_MIRROR.r2Prefix)) return '';
  const path = key.slice(CLOUDINARY_MIRROR.r2Prefix.length);
  if (!path) return '';
  return optimizeCloudinaryUrl(
    `https://res.cloudinary.com/${CLOUDINARY_MIRROR.cloudName}/image/upload/${CLOUDINARY_MIRROR.folder}/${path}`,
    width,
  );
}

function r2FileStem(key?: string): string {
  const clean = String(key || '').trim().replace(/^\/+/, '').split(/[?#]/)[0];
  if (!clean) return '';
  return clean.slice(clean.lastIndexOf('/') + 1).replace(/\.webp$/i, '');
}

export function shirtOverrideThumbKey(r2KeyOrUrl?: string): string {
  let clean = String(r2KeyOrUrl || '').trim();
  if (/^https?:\/\//i.test(clean)) {
    clean = clean.replace(/^https?:\/\/[^/]+/i, '');
  }
  clean = clean.replace(/^\/+/, '').split(/[?#]/)[0];
  if (!clean) return '';
  const stem = clean.slice(clean.lastIndexOf('/') + 1).replace(/\.[^./]+$/, '');
  const hash =
    stem && Object.prototype.hasOwnProperty.call(SHIRT_OVERRIDE_THUMBS, stem) ? SHIRT_OVERRIDE_THUMBS[stem] : '';
  return typeof hash === 'string' && hash ? `designs/thumb/${stem}_${hash}.webp` : '';
}

/**
 * Builds an ordered list of `{ provider, url }` candidates across Cloudflare R2,
 * Cloudinary, and Google Drive (+ optional Cloudflare Worker Cache).
 * Default priority: r2 -> cloudinary -> gdrive.
 * A recolored / replaced picture comes first, followed by its Cloudinary mirror, then the original picture.
 */
export function buildStorageCandidates(opts: {
  code?: string;
  cloudinaryUrl?: string;
  driveId?: string;
  r2Key?: string;
  thumbKey?: string;
  width?: number;
  storage?: StorageRuntimeConfig | null;
}): StorageCandidate[] {
  const st = opts.storage || {};
  const active: StorageProvider = isValidProvider(st.activeProvider)
    ? st.activeProvider
    : DEFAULT_STORAGE_CONFIG.activeProvider;

  const normCode = normalizeDesignCode(opts.code);
  const mapped = normCode
    ? st.mediaMap?.[normCode] || (st as any).overrideMap?.[normCode]
    : undefined;

  const cld = mapped?.c || opts.cloudinaryUrl || '';
  const dId = mapped?.d || opts.driveId || '';
  const rKey = mapped?.r || opts.r2Key || '';
  const ovUrl = typeof mapped?.o === 'string' ? mapped.o.trim() : '';
  const w = opts.width || 720;

  const r2Base = sanitizePublicR2Url(st.r2PublicUrl);
  const workerBase = sanitizeGdriveWorkerUrl(st.gdriveWorkerUrl, r2Base);

  const urlFor = (prov: StorageProvider): string => {
    if (prov === 'r2' && rKey && r2Base) {
      return `${r2Base}/${rKey.replace(/^\/+/, '')}`;
    }
    if (prov === 'cloudinary') {
      // Designs uploaded straight from /admin have no Cloudinary URL of their own: use the mirror of their R2 file.
      return cld ? optimizeCloudinaryUrl(cld, opts.width) : cloudinaryMirrorUrl(rKey, r2Base, opts.width);
    }
    if (prov === 'gdrive' && dId) {
      return workerBase
        ? `${workerBase}/d/${encodeURIComponent(dId)}?w=${w}`
        : `https://lh3.googleusercontent.com/d/${encodeURIComponent(dId)}=w${w}`;
    }
    return '';
  };

  const order = normalizeFallbackOrder(st.fallbackOrder, active);
  const out: StorageCandidate[] = [];
  const seenUrls = new Set<string>();

  const cleanThumbKey = String(opts.thumbKey || '').trim().replace(/^\/+/, '');
  const mappedR = typeof mapped?.r === 'string' ? mapped.r.trim() : '';
  const optR2 = String(opts.r2Key || '').trim();
  if (cleanThumbKey && !ovUrl && (!mappedR || mappedR === optR2) && order[0] === 'r2' && r2Base) {
    const thumbStem = r2FileStem(cleanThumbKey);
    const fullStem = r2FileStem(rKey);
    const cleanFullKey = rKey.trim().replace(/^\/+/, '');
    if (
      thumbStem &&
      fullStem &&
      cleanThumbKey !== cleanFullKey &&
      (thumbStem === fullStem || thumbStem.startsWith(`${fullStem}_`))
    ) {
      const thumbUrl = `${r2Base}/${cleanThumbKey}`;
      seenUrls.add(thumbUrl);
      out.push({ provider: 'r2', url: thumbUrl, isThumb: true });
    }
  }

  // Nếu ảnh vừa được Thay thế trực tiếp (Web Change-Pic hoặc Sheet 09 cột H), ưu tiên hiển thị bản mới nhất #0 ngay lập tức!
  // Bản sao Cloudinary của chính ảnh đó đứng kế tiếp, để khi R2 lỗi khách vẫn thấy đúng màu áo đã đổi.
  if (ovUrl && /^https?:\/\//i.test(ovUrl) && !isPrivateR2S3Endpoint(ovUrl)) {
    const ovProvider = providerOfUrl(ovUrl, r2Base);
    if (
      ovProvider === 'r2' &&
      order[0] === 'r2' &&
      r2Base &&
      typeof opts.width === 'number' &&
      opts.width > 0 &&
      opts.width <= 720
    ) {
      const ovThumbKey = shirtOverrideThumbKey(ovUrl);
      if (ovThumbKey) {
        const thumbUrl = `${r2Base}/${ovThumbKey}`;
        seenUrls.add(thumbUrl);
        out.push({ provider: 'r2', url: thumbUrl, isThumb: true, isOverride: true });
      }
    }
    const variants: StorageCandidate[] = [{ provider: ovProvider, url: ovUrl, isOverride: true }];
    const mirror = cloudinaryMirrorUrl(ovUrl, r2Base, opts.width);
    if (mirror) variants.push({ provider: 'cloudinary', url: mirror, isOverride: true });
    variants.sort((a, b) => order.indexOf(a.provider) - order.indexOf(b.provider));
    for (const v of variants) {
      if (!seenUrls.has(v.url)) {
        seenUrls.add(v.url);
        out.push(v);
      }
    }
  }

  for (const prov of order) {
    const u = urlFor(prov);
    if (u && !seenUrls.has(u)) {
      seenUrls.add(u);
      out.push({ provider: prov, url: u });
    }
  }

  return out;
}

/**
 * Backward-compatible helper returning only the ordered URL strings.
 */
export function buildStorageCandidateUrls(opts: {
  code?: string;
  cloudinaryUrl?: string;
  driveId?: string;
  r2Key?: string;
  thumbKey?: string;
  width?: number;
  storage?: StorageRuntimeConfig | null;
}): string[] {
  return buildStorageCandidates(opts).map((c) => c.url);
}

/**
 * Resolves the SSR / initial primary image URL & provider (Cloudflare R2 Mode 3 first,
 * falling back to Cloudinary then Google Drive if r2Key is absent).
 */
export function resolveInitialImage(opts: {
  src?: string;
  r2Key?: string;
  thumbKey?: string;
  driveId?: string;
  width?: number;
}): { src: string; srcset?: string; provider: StorageProvider } {
  const candidates = buildStorageCandidates({
    cloudinaryUrl: opts.src,
    r2Key: opts.r2Key,
    thumbKey: opts.thumbKey,
    driveId: opts.driveId,
    width: opts.width,
    storage: DEFAULT_STORAGE_CONFIG,
  });

  if (candidates.length > 0) {
    const first = candidates[0];
    return {
      src: first.url,
      srcset:
        first.provider === 'cloudinary' && opts.src
          ? buildCloudinarySrcSet(opts.src, opts.width && opts.width >= 1000 ? [600, 1000, 1400] : [420, 720, 1080])
          : undefined,
      provider: first.provider,
    };
  }

  const fallback = optimizeCloudinaryUrl(opts.src || '', opts.width);
  return {
    src: fallback,
    srcset: opts.src ? buildCloudinarySrcSet(opts.src) : undefined,
    provider: 'cloudinary',
  };
}

/**
 * Public links (QR codes, survey, UTM) must always carry the shop domain. An address saved earlier in the Google
 * Sheet may still be the technical *.pages.dev (or www) one: only its host is replaced, path and query stay.
 */
export function toPublicSiteUrl(raw?: string): string {
  const clean = String(raw || '').trim() || SITE_CONFIG.siteUrl;
  return clean.replace(/^https?:\/\/(?:[a-z0-9-]+\.)*(?:pages\.dev|www\.itsme\.style)(?=[/?#]|$)/i, SITE_CONFIG.siteUrl);
}
