/**
 * Staff & Admin 4K print loader (free library via Apps Script + shop 4K copies on R2/Drive).
 * Never imports utils/admin-*.
 */
import { SITE_CONFIG } from '../config/site';
import { isFreeCode, loadFreePrints, type FreeHdExt, type FreePrintItem } from '../data/free-library';
import { normalizePrintCode } from './prints';
import { designerToken } from './staff-print-save';
import { sanitizePublicR2Url } from './url';

const HD_LOAD_TIMEOUT_MS = 45_000;

export interface FreeHdRef {
  id: string;
  ext: FreeHdExt;
}

export interface HdFallbackKeys {
  hdKey?: string;
  hdDriveId?: string;
  src?: string;
  driveId?: string;
  r2Key?: string;
}

export const isValidFreeHdExt = (ext: unknown): ext is FreeHdExt =>
  ext === 'webp' || ext === 'png' || ext === 'jpg';

let freeMapSource: FreePrintItem[] | null = null;
let freePrintByCode = new Map<string, FreePrintItem>();

async function findFreePrint(normCode: string): Promise<FreePrintItem | undefined> {
  let list: FreePrintItem[];
  try {
    list = await loadFreePrints();
  } catch {
    return undefined;
  }
  if (list !== freeMapSource) {
    freeMapSource = list;
    freePrintByCode = new Map(list.map((item) => [normalizePrintCode(item.code) || item.code, item]));
  }
  return freePrintByCode.get(normCode) || (await findRetiredPrint(normCode));
}

/** Pictures taken off the shelf: not listed anywhere, but old designs can still load their 4K. */
let retiredPrints: Promise<FreePrintItem[]> | null = null;

async function findRetiredPrint(normCode: string): Promise<FreePrintItem | undefined> {
  retiredPrints ??= fetch('/free-library-cu.json')
    .then((res) => (res.ok ? (res.json() as Promise<FreePrintItem[]>) : []))
    .catch(() => []);
  return (await retiredPrints).find((item) => (normalizePrintCode(item.code) || item.code) === normCode);
}

interface StaffFreeHdResponse {
  ok?: boolean;
  url?: string;
  authError?: boolean;
  error?: string;
}

/**
 * Requests the 4K R2 URL for a free-library item from Apps Script (Admin or Staff token required).
 */
export async function fetchFreeHdUrl(hd: FreeHdRef): Promise<string> {
  const token = designerToken();
  if (!token) {
    throw new Error('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại ở /ql hoặc /admin.');
  }

  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), HD_LOAD_TIMEOUT_MS) : null;
  try {
    const resp = await fetch(SITE_CONFIG.googleSheetWebhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({
        action: 'staffFreeHd',
        token,
        data: { id: hd.id, ext: hd.ext },
      }),
      signal: controller?.signal,
    });
    const text = await resp.text();
    let parsed: StaffFreeHdResponse | null = null;
    try {
      parsed = JSON.parse(text) as StaffFreeHdResponse;
    } catch {
      parsed = null;
    }
    if (!parsed || typeof parsed !== 'object') {
      throw new Error('Máy chủ phản hồi không hợp lệ, vui lòng thử lại.');
    }
    if (!parsed.ok || typeof parsed.url !== 'string' || !/^https?:\/\//i.test(parsed.url)) {
      throw new Error(parsed.error || 'Không lấy được địa chỉ ảnh 4K, vui lòng thử lại.');
    }
    return parsed.url;
  } finally {
    if (timer !== null) clearTimeout(timer);
  }
}

function loadImageWithTimeout(url: string, timeoutMs = HD_LOAD_TIMEOUT_MS): Promise<HTMLImageElement | null> {
  return new Promise<HTMLImageElement | null>((resolve) => {
    let settled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';

    const finish = (result: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      img.onload = null;
      img.onerror = null;
      if (!result) {
        try {
          img.src = '';
        } catch {}
      }
      resolve(result);
    };

    const timer = setTimeout(() => finish(null), timeoutMs);
    img.src = url;

    if (typeof img.decode === 'function') {
      img.decode().then(
        () => finish(img.naturalWidth > 0 && img.naturalHeight > 0 ? img : null),
        () => finish(null),
      );
    } else {
      img.onload = () => finish(img.naturalWidth > 0 && img.naturalHeight > 0 ? img : null);
      img.onerror = () => finish(null);
    }
  });
}

function stripCloudinaryResize(url: string): string {
  const raw = String(url || '').trim();
  if (!raw.includes('res.cloudinary.com') || !raw.includes('/image/upload/')) return '';
  return raw.replace(/\/image\/upload\/([^/]+)\//, (_m, tx) => {
    const cleaned = String(tx)
      .split(',')
      .filter((part) => !/^(w|h|c|dpr)_/i.test(part.trim()))
      .join(',');
    return cleaned ? `/image/upload/${cleaned}/` : '/image/upload/';
  });
}

function buildPublicHdPrintUrls(fallbackKeys?: HdFallbackKeys, r2Base?: string): string[] {
  const urls: string[] = [];
  const push = (u: string) => {
    const clean = String(u || '').trim();
    if (clean && /^https?:\/\//i.test(clean) && !urls.includes(clean)) urls.push(clean);
  };
  const hdKey = String(fallbackKeys?.hdKey || '').trim().replace(/^\/+/, '');
  if (hdKey) {
    push(`${sanitizePublicR2Url(r2Base)}/${hdKey}`);
  }
  const hdDriveId = String(fallbackKeys?.hdDriveId || '').trim();
  if (hdDriveId) {
    push(`https://lh3.googleusercontent.com/d/${encodeURIComponent(hdDriveId)}=s4096`);
  }
  // If original upload was preserved on Drive or full-res Cloudinary without width cap, try those before falling back to web copy.
  const driveId = String(fallbackKeys?.driveId || '').trim();
  if (driveId) {
    push(`https://lh3.googleusercontent.com/d/${encodeURIComponent(driveId)}=s4096`);
  }
  const fullCld = stripCloudinaryResize(fallbackKeys?.src || '');
  if (fullCld) push(fullCld);
  return urls;
}

/**
 * Loads the 4K image for a catalog print when staff/admin is logged in.
 * Returns null when there is no token, no 4K source, or on any error/timeout.
 */
export async function loadHdPrint(
  code: string,
  fallbackKeys?: HdFallbackKeys,
  r2Base?: string,
): Promise<HTMLImageElement | null> {
  if (!designerToken()) return null;

  const norm = normalizePrintCode(code) || String(code || '').trim();
  if (isFreeCode(norm)) {
    const freeItem = await findFreePrint(norm);
    if (freeItem?.hd?.id && isValidFreeHdExt(freeItem.hd.ext)) {
      try {
        const url = await fetchFreeHdUrl(freeItem.hd);
        return await loadImageWithTimeout(url, HD_LOAD_TIMEOUT_MS);
      } catch {
        return null;
      }
    }
  }

  for (const url of buildPublicHdPrintUrls(fallbackKeys, r2Base)) {
    const loaded = await loadImageWithTimeout(url, HD_LOAD_TIMEOUT_MS);
    if (loaded) return loaded;
  }
  return null;
}

/**
 * Loads the true 4K master of a print for BOTH customers AND staff when downloading a design.
 * - Shop prints (`PRINT-001`..`PRINT-500+`, `PRINT-051-1`...): loads `hdKey` (`designs/prints-4k/...`) on R2,
 *   then `hdDriveId` / full-res Drive / full-res Cloudinary so downloaded designs stay razor-sharp 4K.
 * - Free library prints (`PRINT-9xxxx`): loads 4K via `staffFreeHd` when staff/admin is logged in.
 */
export async function loadPublicHdPrint(
  code: string,
  fallbackKeys?: HdFallbackKeys,
  r2Base?: string,
): Promise<HTMLImageElement | null> {
  const norm = normalizePrintCode(code) || String(code || '').trim();
  if (isFreeCode(norm)) {
    if (!designerToken()) return null;
    const freeItem = await findFreePrint(norm);
    if (freeItem?.hd?.id && isValidFreeHdExt(freeItem.hd.ext)) {
      try {
        const url = await fetchFreeHdUrl(freeItem.hd);
        return await loadImageWithTimeout(url, HD_LOAD_TIMEOUT_MS);
      } catch {
        return null;
      }
    }
    return null;
  }

  for (const url of buildPublicHdPrintUrls(fallbackKeys, r2Base)) {
    const loaded = await loadImageWithTimeout(url, HD_LOAD_TIMEOUT_MS);
    if (loaded) return loaded;
  }
  return null;
}

/**
 * Loads the true 4K master of a shirt photo (`designs/shirts-4k/...` on R2 or `hdDriveId=s4096`)
 * for sharp 4K downloads on the product detail page. Returns null if no 4K master exists yet.
 */
export async function loadPublicHdShirt(
  opts: { hdKey?: string; hdDriveId?: string },
  r2Base?: string,
): Promise<HTMLImageElement | null> {
  const urls: string[] = [];
  const hdKey = String(opts.hdKey || '').trim().replace(/^\/+/, '');
  if (hdKey) urls.push(`${sanitizePublicR2Url(r2Base)}/${hdKey}`);
  const hdDriveId = String(opts.hdDriveId || '').trim();
  if (hdDriveId) urls.push(`https://lh3.googleusercontent.com/d/${encodeURIComponent(hdDriveId)}=s4096`);
  for (const url of urls) {
    const loaded = await loadImageWithTimeout(url, HD_LOAD_TIMEOUT_MS);
    if (loaded) return loaded;
  }
  return null;
}
