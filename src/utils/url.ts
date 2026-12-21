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
  // Strip any leading transform segment (e.g. f_auto,q_auto) so we never double-apply transforms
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

export interface StorageRuntimeConfig {
  activeProvider?: 'cloudinary' | 'gdrive' | 'r2';
  gdriveWorkerUrl?: string;
  r2PublicUrl?: string;
  fallbackOrder?: string[];
  mediaMap?: Record<string, { d?: string; r?: string; p?: string; c?: string }>;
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

/**
 * Builds an ordered candidate URL chain [primary, fallback1, fallback2] across
 * Cloudinary, Google Drive (+ Cloudflare Worker), and Cloudflare R2.
 */
export function buildStorageCandidateUrls(opts: {
  code?: string;
  cloudinaryUrl?: string;
  driveId?: string;
  r2Key?: string;
  width?: number;
  storage?: StorageRuntimeConfig | null;
}): string[] {
  const st = opts.storage || {};
  const active = st.activeProvider || 'cloudinary';
  const normCode = normalizeDesignCode(opts.code);
  const mapped = normCode && st.mediaMap ? st.mediaMap[normCode] : undefined;

  const cld = opts.cloudinaryUrl || mapped?.c || '';
  const dId = opts.driveId || mapped?.d || '';
  const rKey = opts.r2Key || mapped?.r || '';
  const w = opts.width || 720;

  const urlFor = (prov: string): string => {
    if (prov === 'cloudinary' && cld) {
      return optimizeCloudinaryUrl(cld, opts.width);
    }
    if (prov === 'gdrive' && dId) {
      const workerBase = String(st.gdriveWorkerUrl || '').trim().replace(/\/+$/, '');
      return workerBase
        ? `${workerBase}/d/${encodeURIComponent(dId)}?w=${w}`
        : `https://lh3.googleusercontent.com/d/${encodeURIComponent(dId)}=w${w}`;
    }
    if (prov === 'r2' && rKey) {
      const r2Base = String(st.r2PublicUrl || '').trim().replace(/\/+$/, '');
      if (r2Base) return `${r2Base}/${rKey.replace(/^\/+/, '')}`;
    }
    return '';
  };

  const order = Array.from(
    new Set([active, ...(Array.isArray(st.fallbackOrder) ? st.fallbackOrder : ['cloudinary', 'gdrive', 'r2'])]),
  );
  const out: string[] = [];
  for (const prov of order) {
    const u = urlFor(prov);
    if (u && !out.includes(u)) out.push(u);
  }
  if (out.length === 0 && cld) out.push(optimizeCloudinaryUrl(cld, opts.width));
  return out;
}
