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
 * Injects Cloudinary responsive optimization transforms (f_auto, q_auto, c_limit)
 * so thousands of designs build in seconds without downloading/re-encoding at build time
 * and preserve original aspect ratios cleanly.
 */
export function optimizeCloudinaryUrl(src: string, width?: number): string {
  if (!src || !src.includes('res.cloudinary.com') || !src.includes('/image/upload/')) {
    return src;
  }
  const parts = src.split('/image/upload/');
  if (parts.length !== 2) return src;
  // Avoid double-transforming if transforms are already present
  if (/^(f_|q_|w_|c_)/.test(parts[1])) {
    return src;
  }
  const transform = width
    ? `f_auto,q_auto,w_${width},c_limit`
    : 'f_auto,q_auto';
  return `${parts[0]}/image/upload/${transform}/${parts[1]}`;
}

export function buildCloudinarySrcSet(src: string, widths: number[] = [420, 720, 1080]): string | undefined {
  if (!src || !src.includes('res.cloudinary.com') || !src.includes('/image/upload/')) {
    return undefined;
  }
  return widths.map((w) => `${optimizeCloudinaryUrl(src, w)} ${w}w`).join(', ');
}
