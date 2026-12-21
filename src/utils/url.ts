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
