import { DEFAULT_STORAGE_CONFIG } from '../config/site';
import type { StorageProvider } from './url';

/** One quick answer is enough to know that a platform is alive; a dead one must not keep a customer waiting. */
export const PROBE_TIMEOUT_MS = 3_500;

export interface PlatformCheck {
  up: boolean;
  /** Last HTTP status seen, 0 = the platform did not answer at all. */
  status: number;
  ms: number;
  /** The picture opens, but the browser may not read the file (CORS rule missing): color studio and fast config suffer. */
  corsBlocked?: boolean;
}

function bust(url: string): string {
  return `${url}${url.includes('?') ? '&' : '?'}hc=${Date.now()}`;
}

async function head(
  url: string,
  timeoutMs: number,
): Promise<{ status: number; cldError: string; timedOut: boolean }> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(bust(url), {
      method: 'HEAD',
      mode: 'cors',
      cache: 'no-store',
      credentials: 'omit',
      signal: ctrl.signal,
    });
    return { status: res.status, cldError: res.headers.get('x-cld-error') || '', timedOut: false };
  } catch {
    return { status: 0, cldError: '', timedOut: ctrl.signal.aborted };
  } finally {
    clearTimeout(timer);
  }
}

function opensAsPicture(url: string, timeoutMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    const pic = new Image();
    const done = (ok: boolean) => {
      clearTimeout(timer);
      pic.onload = null;
      pic.onerror = null;
      resolve(ok);
    };
    const timer = setTimeout(() => done(false), timeoutMs);
    pic.onload = () => done(pic.naturalWidth > 0);
    pic.onerror = () => done(false);
    pic.src = bust(url);
  });
}

/**
 * Asks a storage platform whether it really works. A single missing picture never counts as an outage:
 * the platform is "down" only when neither its small test file nor a real sample picture can be opened.
 */
export async function checkPlatform(
  provider: StorageProvider,
  opts: { r2Base?: string; sampleUrl?: string; timeoutMs?: number } = {},
): Promise<PlatformCheck> {
  const timeoutMs = opts.timeoutMs || PROBE_TIMEOUT_MS;
  const startedAt = Date.now();
  const result = (up: boolean, status: number, corsBlocked = false): PlatformCheck => ({
    up,
    status,
    ms: Date.now() - startedAt,
    ...(corsBlocked ? { corsBlocked } : {}),
  });

  const testFile =
    provider === 'r2'
      ? `${opts.r2Base || DEFAULT_STORAGE_CONFIG.r2PublicUrl}/config/site-config.json`
      : provider === 'cloudinary'
        ? opts.sampleUrl || ''
        : '';

  let status = 0;
  if (testFile) {
    const res = await head(testFile, timeoutMs);
    status = res.status;
    if (status >= 200 && status < 300) return result(true, status);
    // Cloudinary says "Resource not found" only when the service itself is healthy.
    if (provider === 'cloudinary' && status === 404 && /not found/i.test(res.cldError)) return result(true, status);
    if (res.timedOut) return result(false, status);
  }

  if (opts.sampleUrl && (await opensAsPicture(opts.sampleUrl, timeoutMs))) {
    return result(true, status || 200, Boolean(testFile) && status === 0);
  }
  return result(false, status);
}

/** True when this device can reach the website itself, so a failing platform is not just a lost connection. */
export async function isOwnConnectionAlive(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
  return (await head(`${window.location.origin}/favicon.svg`, PROBE_TIMEOUT_MS)).status > 0;
}
