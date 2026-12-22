import {
  DEFAULT_STORAGE_CONFIG,
  type StorageProviderId,
} from '../config/site';

export type StorageProvider = StorageProviderId;

export interface StorageCandidate {
  provider: StorageProvider;
  url: string;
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

/**
 * Builds an ordered list of `{ provider, url }` candidates across Cloudflare R2,
 * Cloudinary, and Google Drive (+ optional Cloudflare Worker Cache).
 * Default priority: r2 -> cloudinary -> gdrive.
 */
export function buildStorageCandidates(opts: {
  code?: string;
  cloudinaryUrl?: string;
  driveId?: string;
  r2Key?: string;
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
    if (prov === 'cloudinary' && cld) {
      return optimizeCloudinaryUrl(cld, opts.width);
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

  // Nếu ảnh vừa được Thay thế trực tiếp (Web Change-Pic hoặc Sheet 09 cột H), ưu tiên hiển thị bản mới nhất #0 ngay lập tức!
  if (ovUrl && /^https?:\/\//i.test(ovUrl) && !isPrivateR2S3Endpoint(ovUrl)) {
    const ovProv: StorageProvider =
      r2Base && ovUrl.toLowerCase().startsWith(r2Base.toLowerCase())
        ? 'r2'
        : ovUrl.includes('cloudinary.com')
          ? 'cloudinary'
          : 'gdrive';
    seenUrls.add(ovUrl);
    out.push({ provider: ovProv, url: ovUrl });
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
  driveId?: string;
  width?: number;
}): { src: string; srcset?: string; provider: StorageProvider } {
  const candidates = buildStorageCandidates({
    cloudinaryUrl: opts.src,
    r2Key: opts.r2Key,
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
