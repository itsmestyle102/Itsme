/**
 * Admin-only manual background removal for /admin and /admin1.
 * - Strictly manual: only runs when staff clicks "✂️ Tách nền" or "✂️ Tách tất cả".
 * - Tries server AI (`POST /api/remove-bg` with short-lived HMAC ticket from `adminEdgeTicket`) first.
 *   - Keeps ticket in memory and refreshes when < 60s remain.
 *   - Retries once with a fresh ticket on HTTP 401.
 *   - Downscales with correct EXIF orientation to <= 1400px before uploading.
 * - Falls back to local solid-background removal (`removeBackground()` in `bg-removal.ts`) on 429/503/404/network/unknown-action/error.
 *   - Treats `solid === false` as unsuccessful and keeps the original file untouched.
 * - Applies `fillEnclosedHoles()` ONLY for garments/sub-pics (never for prints like C1, 51-C1, or Section 2B).
 * - Always returns a PNG `File` (keeping original filename stem with `.png` extension) on success so existing upload encoders keep transparency.
 */
import type { RgbaImage } from './bg-removal';
import { parsePrintCode } from './print-code.mjs';
import { withBase } from './url';

export const ADMIN_BG_MAX_SIDE = 1400;
const ALPHA_CHECK_MAX_SIDE = 320;
const TICKET_REFRESH_MARGIN_MS = 60_000;
const MAX_UPLOAD_BYTES = 11_500_000;

export type AdminApiPost = (body: Record<string, any>) => Promise<any>;

export interface AdminBgRemovalOptions {
  apiPost: AdminApiPost;
  /** True for shirts & sub-pics (fills white shirt holes); false for prints (C1, 51-C1, Section 2B). */
  fillEnclosedHoles: boolean;
  endpoint?: string;
  signal?: AbortSignal;
}

export interface AdminBgRemovalResult {
  ok: boolean;
  /** PNG File (same stem + `.png`) when removed; untouched original File otherwise. */
  file: File;
  source: 'server' | 'local' | 'already-transparent' | 'original';
  removed: boolean;
  alreadyTransparent: boolean;
  /** One plain Vietnamese sentence for non-IT staff (never contains HTTP/error codes). */
  message: string;
}

export interface AdminBgItemState {
  originalFile: File;
  /** Active file to upload: cutout PNG when removed, otherwise originalFile. */
  file: File;
  originalPreviewUrl: string;
  cutoutFile: File | null;
  cutoutPreviewUrl: string | null;
  /** 'checking' = scanning alpha, 'opaque' = button shown, 'transparent' = button hidden. */
  alphaState: 'checking' | 'opaque' | 'transparent';
  bgStatus: 'idle' | 'removing' | 'removed' | 'error';
  bgMessage: string;
  fillEnclosedHoles: boolean;
  disposed: boolean;
}

export interface AdminBgBatchProgress {
  running: boolean;
  done: number;
  total: number;
}

export interface AdminBgQueueController {
  createItem: (file: File, fillEnclosedHoles: boolean, onAlphaChecked: () => void) => AdminBgItemState;
  disposeItem: (item: AdminBgItemState) => void;
  disposeMany: (items: AdminBgItemState[]) => void;
  removeOne: (item: AdminBgItemState, onChange: () => void) => Promise<AdminBgRemovalResult | null>;
  restoreOne: (item: AdminBgItemState, onChange: () => void) => void;
  removeAllSequential: (items: AdminBgItemState[], onChange: () => void) => Promise<void>;
  getBatchProgress: () => AdminBgBatchProgress;
  isBusy: () => boolean;
  waitForAll: () => Promise<void>;
  /** Chờ kiểm nền xong; true khi mọi ảnh đều đã trong suốt (không có gì để tách, đăng thẳng như trước). */
  allTransparent: (items: AdminBgItemState[]) => Promise<boolean>;
  cancelBatch: () => void;
}

type ServerFailureReason = 'quota' | 'not-configured' | 'error';

interface CachedEdgeTicket {
  ticket: string;
  expiresAtMs: number;
}

/** Ảnh do nút Tách nền tạo ra: bước đăng phải nén lại WebP như ảnh thường, không giữ nguyên PNG nặng. */
const cutoutFiles = new WeakSet<File>();
export function isAdminCutout(file: File): boolean {
  return cutoutFiles.has(file);
}

let cachedTicket: CachedEdgeTicket | null = null;
let inflightTicket: Promise<string> | null = null;

function defaultEndpoint(): string {
  const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL || '/';
  return withBase(base, 'api/remove-bg');
}

function escHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Keeps the original filename stem and switches the extension to `.png`. */
export function toPngFileName(originalName: string): string {
  const clean = String(originalName || 'image').trim() || 'image';
  if (/\.[^./\\]+$/.test(clean)) {
    return clean.replace(/\.[^./\\]+$/, '.png');
  }
  return `${clean}.png`;
}

/**
 * Garments & sub-pics fill enclosed holes (protects white shirts);
 * print graphics (C1, 51-C1, PRINT-...) and Section 2B NEVER fill enclosed holes (preserves O, A, B counters).
 */
export function shouldFillHolesForAdminFile(
  kind: 'main' | 'design' | 'sub-pic' | 'print' | 'invalid',
  fileName: string,
): boolean {
  if (kind === 'print' || kind === 'invalid') return false;
  const stem = String(fileName || '').trim().replace(/\.[^.]+$/, '').trim();
  if (parsePrintCode(stem)) return false;
  return true;
}

/** Clears the cached edge ticket (call on admin logout). */
export function clearAdminBgTicket(): void {
  cachedTicket = null;
  inflightTicket = null;
}

function parseExpiresAtMs(rawExpires: unknown, ticket: string): number {
  if (typeof rawExpires === 'number' && Number.isFinite(rawExpires) && rawExpires > 0) {
    return rawExpires < 1e12 ? rawExpires * 1000 : rawExpires;
  }
  if (typeof rawExpires === 'string' && rawExpires.trim()) {
    const trimmed = rawExpires.trim();
    if (/^\d+$/.test(trimmed)) {
      const n = Number(trimmed);
      if (Number.isFinite(n) && n > 0) return n < 1e12 ? n * 1000 : n;
    }
    const parsed = Date.parse(trimmed);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  const fromTicket = Number(String(ticket || '').split('.')[1]);
  if (Number.isFinite(fromTicket) && fromTicket > 0) {
    return fromTicket < 1e12 ? fromTicket * 1000 : fromTicket;
  }
  return Date.now() + 5 * 60_000;
}

function isNotConfiguredError(err: unknown): boolean {
  const msg = String((err as { message?: unknown })?.message || err || '');
  return /unknown\s*action|not[\s-]*configured|chưa\s*(?:bật|hỗ\s*trợ|cấu\s*hình)|không\s*hỗ\s*trợ|failed\s*to\s*fetch|networkerror|load\s*failed/i.test(
    msg,
  );
}

async function getEdgeTicket(apiPost: AdminApiPost, forceRefresh = false): Promise<string> {
  if (!forceRefresh && cachedTicket && cachedTicket.expiresAtMs - Date.now() >= TICKET_REFRESH_MARGIN_MS) {
    return cachedTicket.ticket;
  }
  if (forceRefresh) {
    cachedTicket = null;
    inflightTicket = null;
  }
  if (inflightTicket) return inflightTicket;

  const req = (async () => {
    const res = await apiPost({ action: 'adminEdgeTicket' });
    const ticket = typeof res?.ticket === 'string' ? res.ticket.trim() : '';
    if (!res?.ok || !ticket) {
      throw new Error(typeof res?.error === 'string' && res.error ? res.error : 'not-configured');
    }
    cachedTicket = {
      ticket,
      expiresAtMs: parseExpiresAtMs(res.expiresAt, ticket),
    };
    return ticket;
  })();

  inflightTicket = req;
  try {
    return await req;
  } finally {
    if (inflightTicket === req) inflightTicket = null;
  }
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), type, quality);
    } catch {
      resolve(null);
    }
  });
}

function drawSourceOnCanvas(source: CanvasImageSource, srcW: number, srcH: number, maxSide: number): HTMLCanvasElement {
  const w = Math.max(1, srcW);
  const h = Math.max(1, srcH);
  const ratio = Math.min(1, maxSide / Math.max(w, h));
  const dw = Math.max(1, Math.round(w * ratio));
  const dh = Math.max(1, Math.round(h * ratio));
  const canvas = document.createElement('canvas');
  canvas.width = dw;
  canvas.height = dh;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    canvas.width = 0;
    canvas.height = 0;
    throw new Error('Canvas 2D unavailable');
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.clearRect(0, 0, dw, dh);
  ctx.drawImage(source, 0, 0, dw, dh);
  return canvas;
}

/**
 * Decodes a File/Blob with EXIF orientation applied and scales its longest side to `<= maxSide`.
 * Always releases temporary ImageBitmap / ObjectURL handles.
 */
async function decodeBlobToCanvas(blob: Blob, maxSide: number): Promise<HTMLCanvasElement> {
  if (blob.size <= 0) throw new Error('Empty image');

  if (typeof createImageBitmap === 'function') {
    let bitmap: ImageBitmap | null = null;
    try {
      try {
        bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
      } catch {
        bitmap = await createImageBitmap(blob);
      }
      return drawSourceOnCanvas(bitmap, bitmap.width, bitmap.height, maxSide);
    } catch {
      // Fall back to ObjectURL + HTMLImageElement below
    } finally {
      bitmap?.close();
    }
  }

  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    if (typeof img.decode === 'function') {
      await img.decode();
    } else {
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Image decode failed'));
      });
    }
    return drawSourceOnCanvas(img, img.naturalWidth || img.width, img.naturalHeight || img.height, maxSide);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function readCanvasRgba(canvas: HTMLCanvasElement): RgbaImage {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D unavailable');
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return {
    data: new Uint8ClampedArray(imgData.data),
    width: canvas.width,
    height: canvas.height,
  };
}

async function rgbaToPngBlob(image: RgbaImage): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  try {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unavailable');
    const imgData = ctx.createImageData(image.width, image.height);
    imgData.data.set(image.data.subarray(0, image.width * image.height * 4));
    ctx.putImageData(imgData, 0, 0);
    const blob = await canvasToBlob(canvas, 'image/png');
    if (blob && blob.size > 0) return blob;
    const dataUrl = canvas.toDataURL('image/png');
    const res = await fetch(dataUrl);
    return await res.blob();
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

async function canvasToServerUploadBlob(canvas: HTMLCanvasElement, hasAnyTransparency: boolean): Promise<Blob> {
  // Prefer WebP (small, fast upload on mobile, keeps alpha if any, accepted by /api/remove-bg)
  const webp = await canvasToBlob(canvas, 'image/webp', 0.92);
  if (webp && webp.type === 'image/webp' && webp.size > 0 && webp.size <= MAX_UPLOAD_BYTES) {
    return webp;
  }
  if (!hasAnyTransparency) {
    const jpg = await canvasToBlob(canvas, 'image/jpeg', 0.92);
    if (jpg && jpg.type === 'image/jpeg' && jpg.size > 0 && jpg.size <= MAX_UPLOAD_BYTES) {
      return jpg;
    }
  }
  const png = await canvasToBlob(canvas, 'image/png');
  if (png && png.type === 'image/png' && png.size > 0 && png.size <= MAX_UPLOAD_BYTES) {
    return png;
  }
  const fallbackJpg = await canvasToBlob(canvas, 'image/jpeg', 0.88);
  if (fallbackJpg && fallbackJpg.size > 0) return fallbackJpg;
  throw new Error('Could not encode image');
}

function isDefinitelyOpaqueJpeg(file: File): boolean {
  const mime = String(file.type || '').toLowerCase();
  return (mime === 'image/jpeg' || mime === 'image/jpg') && /\.jpe?g$/i.test(file.name);
}

/**
 * Checks whether an image file already has a transparent cutout background via `analyzeTransparency()`.
 * Used right after selecting files so the "✂️ Tách nền" button stays hidden on already-transparent cutouts.
 */
export async function inspectFileTransparency(file: File): Promise<boolean> {
  if (isDefinitelyOpaqueJpeg(file)) return false;
  let canvas: HTMLCanvasElement | null = null;
  try {
    const [{ analyzeTransparency }, decoded] = await Promise.all([
      import('./bg-removal'),
      decodeBlobToCanvas(file, ALPHA_CHECK_MAX_SIDE),
    ]);
    canvas = decoded;
    const rgba = readCanvasRgba(canvas);
    return analyzeTransparency(rgba).alreadyCutout;
  } catch {
    return false;
  } finally {
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
  }
}

async function tryServerRemoveBg(
  uploadBlob: Blob,
  apiPost: AdminApiPost,
  endpoint: string,
  signal?: AbortSignal,
): Promise<{ ok: true; blob: Blob } | { ok: false; reason: ServerFailureReason }> {
  let ticket: string;
  try {
    ticket = await getEdgeTicket(apiPost, false);
  } catch (err) {
    return { ok: false, reason: isNotConfiguredError(err) ? 'not-configured' : 'error' };
  }

  const postWithTicket = (tok: string) =>
    fetch(endpoint, {
      method: 'POST',
      headers: {
        'X-ITSME-Ticket': tok,
        'Content-Type': uploadBlob.type || 'image/webp',
      },
      body: uploadBlob,
      signal,
    });

  let res: Response;
  try {
    res = await postWithTicket(ticket);
    // 401 = stale/invalid ticket -> fetch a fresh ticket and retry strictly 1 time
    if (res.status === 401) {
      cachedTicket = null;
      try {
        const freshTicket = await getEdgeTicket(apiPost, true);
        res = await postWithTicket(freshTicket);
      } catch (err) {
        return { ok: false, reason: isNotConfiguredError(err) ? 'not-configured' : 'error' };
      }
    }
  } catch {
    return { ok: false, reason: 'not-configured' };
  }

  if (res.ok) {
    const contentType = (res.headers.get('Content-Type') || '').split(';')[0]!.trim().toLowerCase();
    try {
      const blob = await res.blob();
      if (blob.size > 0 && (contentType.startsWith('image/') || blob.type.startsWith('image/'))) {
        return { ok: true, blob };
      }
    } catch {
      return { ok: false, reason: 'error' };
    }
    return { ok: false, reason: 'error' };
  }

  if (res.status === 429) {
    return { ok: false, reason: 'quota' };
  }
  if (res.status === 503 || res.status === 404) {
    return { ok: false, reason: 'not-configured' };
  }
  return { ok: false, reason: 'error' };
}

function localFallbackSuccessMessage(serverReason: ServerFailureReason): string {
  switch (serverReason) {
    case 'quota':
      return 'Lượt tách nền AI miễn phí tháng này đã hết, đã tách nền một màu ngay trên máy.';
    case 'not-configured':
      return 'Đã tách nền một màu trên máy (tách nền AI trên máy chủ chưa bật).';
    default:
      return 'Tách nền AI đang tạm bận, đã tách nền một màu ngay trên máy.';
  }
}

function localFallbackFailedMessage(serverReason: ServerFailureReason): string {
  switch (serverReason) {
    case 'quota':
      return 'Hết lượt tách AI miễn phí và nền ảnh hơi nhiều màu nên tạm giữ ảnh gốc (bạn có thể tách bằng App PC).';
    case 'not-configured':
      return 'Nền ảnh nhiều màu nên chưa tách tự động được trên máy, đã giữ ảnh gốc (bạn có thể dùng App PC).';
    default:
      return 'Chưa tách được nền ảnh này vì nền hơi phức tạp, đã giữ ảnh gốc (bạn có thể dùng App PC).';
  }
}

/**
 * Main admin background-removal pipeline:
 * 1) Decode EXIF-oriented <= 1400px + check `analyzeTransparency`.
 * 2) Try server AI (`POST /api/remove-bg` with cached `adminEdgeTicket`, 1 retry on 401).
 * 3) On server 429/503/404/network/unknown-action/error, fall back to `removeBackground()` (`solid === false` => keep original).
 * 4) Apply `fillEnclosedHoles()` only when `options.fillEnclosedHoles === true`.
 * 5) Return a PNG `File` (same stem + `.png`) on success, or the untouched original `File` with 1 plain Vietnamese message.
 */
export async function removeAdminBackground(
  file: File,
  options: AdminBgRemovalOptions,
): Promise<AdminBgRemovalResult> {
  const endpoint = options.endpoint || defaultEndpoint();
  let preparedCanvas: HTMLCanvasElement | null = null;
  let originalRgba: RgbaImage;
  let uploadBlob: Blob;

  let bgMod: typeof import('./bg-removal');
  try {
    bgMod = await import('./bg-removal');
  } catch {
    return {
      ok: false,
      file,
      source: 'original',
      removed: false,
      alreadyTransparent: false,
      message: 'Chưa tải được công cụ tách nền, đã giữ nguyên ảnh gốc.',
    };
  }

  try {
    preparedCanvas = await decodeBlobToCanvas(file, ADMIN_BG_MAX_SIDE);
    originalRgba = readCanvasRgba(preparedCanvas);
    const alpha = bgMod.analyzeTransparency(originalRgba);
    if (alpha.alreadyCutout) {
      return {
        ok: true,
        file,
        source: 'already-transparent',
        removed: false,
        alreadyTransparent: true,
        message: 'Ảnh đã có nền trong suốt sẵn nên giữ nguyên.',
      };
    }
    uploadBlob = await canvasToServerUploadBlob(preparedCanvas, alpha.hasTransparency);
  } catch {
    return {
      ok: false,
      file,
      source: 'original',
      removed: false,
      alreadyTransparent: false,
      message: 'Không đọc được file ảnh để tách nền, đã giữ nguyên ảnh gốc.',
    };
  } finally {
    if (preparedCanvas) {
      preparedCanvas.width = 0;
      preparedCanvas.height = 0;
    }
  }

  // Step 1: Try server AI
  const serverRes = await tryServerRemoveBg(uploadBlob, options.apiPost, endpoint, options.signal);
  let serverFailureReason: ServerFailureReason = 'error';

  if (serverRes.ok) {
    try {
      let finalPngBlob: Blob;
      if (options.fillEnclosedHoles || serverRes.blob.type !== 'image/png') {
        const outCanvas = await decodeBlobToCanvas(serverRes.blob, ADMIN_BG_MAX_SIDE);
        try {
          let cutoutRgba = readCanvasRgba(outCanvas);
          if (options.fillEnclosedHoles) {
            const sameSize =
              cutoutRgba.width === originalRgba.width && cutoutRgba.height === originalRgba.height;
            cutoutRgba = bgMod.fillEnclosedHoles(
              cutoutRgba,
              sameSize ? { original: originalRgba } : undefined,
            );
          }
          finalPngBlob = await rgbaToPngBlob(cutoutRgba);
        } finally {
          outCanvas.width = 0;
          outCanvas.height = 0;
        }
      } else {
        finalPngBlob = serverRes.blob;
      }

      const outFile = new File([finalPngBlob], toPngFileName(file.name), {
        type: 'image/png',
        lastModified: Date.now(),
      });
      cutoutFiles.add(outFile);
      return {
        ok: true,
        file: outFile,
        source: 'server',
        removed: true,
        alreadyTransparent: false,
        message: 'Đã tách nền bằng AI trên máy chủ.',
      };
    } catch {
      serverFailureReason = 'error';
    }
  } else {
    serverFailureReason = serverRes.reason;
  }

  // Step 2: Local fallback (solid-background removal)
  try {
    const local = await bgMod.removeBackground(originalRgba, {
      maxSide: ADMIN_BG_MAX_SIDE,
      fillEnclosedHoles: options.fillEnclosedHoles,
      preserveTransparent: true,
      signal: options.signal,
    });
    if (local.canvas) {
      local.canvas.width = 0;
      local.canvas.height = 0;
    }

    if (local.alreadyTransparent) {
      return {
        ok: true,
        file,
        source: 'already-transparent',
        removed: false,
        alreadyTransparent: true,
        message: 'Ảnh đã có nền trong suốt sẵn nên giữ nguyên.',
      };
    }

    if (local.ok && local.solid && local.image) {
      const pngBlob = await rgbaToPngBlob(local.image);
      const outFile = new File([pngBlob], toPngFileName(file.name), {
        type: 'image/png',
        lastModified: Date.now(),
      });
      cutoutFiles.add(outFile);
      return {
        ok: true,
        file: outFile,
        source: 'local',
        removed: true,
        alreadyTransparent: false,
        message: localFallbackSuccessMessage(serverFailureReason),
      };
    }
  } catch {
    // Fall through to fail-open original file below
  }

  // Step 3: Fail-open — keep original untouched
  return {
    ok: false,
    file,
    source: 'original',
    removed: false,
    alreadyTransparent: false,
    message: localFallbackFailedMessage(serverFailureReason),
  };
}

/** True when an item still needs / can run background removal in a batch. */
export function isBgItemEligible(bg: AdminBgItemState): boolean {
  return !bg.disposed && bg.alphaState === 'opaque' && bg.bgStatus !== 'removed' && bg.bgStatus !== 'removing';
}

/**
 * Shared queue controller for Upload nhanh, Thay ảnh, Ảnh phụ, and Mục 2B.
 * Manages ObjectURL lifecycles, async transparency detection, sequential batch runs, and waiting before publish.
 */
export function createAdminBgQueueController(apiPost: AdminApiPost, endpoint?: string): AdminBgQueueController {
  const activeTasks = new Set<Promise<unknown>>();
  const alphaChecks = new WeakMap<AdminBgItemState, Promise<void>>();
  let batchRunId = 0;
  let batchProgress: AdminBgBatchProgress = { running: false, done: 0, total: 0 };

  function track<T>(promise: Promise<T>): Promise<T> {
    activeTasks.add(promise);
    const cleanup = () => {
      activeTasks.delete(promise);
    };
    promise.then(cleanup, cleanup);
    return promise;
  }

  function createItem(file: File, fillEnclosedHoles: boolean, onAlphaChecked: () => void): AdminBgItemState {
    const item: AdminBgItemState = {
      originalFile: file,
      file,
      originalPreviewUrl: URL.createObjectURL(file),
      cutoutFile: null,
      cutoutPreviewUrl: null,
      alphaState: isDefinitelyOpaqueJpeg(file) ? 'opaque' : 'checking',
      bgStatus: 'idle',
      bgMessage: '',
      fillEnclosedHoles,
      disposed: false,
    };

    if (item.alphaState === 'checking') {
      const checkPromise = inspectFileTransparency(file).then((transparent) => {
        if (item.disposed) return;
        item.alphaState = transparent ? 'transparent' : 'opaque';
        onAlphaChecked();
      });
      alphaChecks.set(item, checkPromise);
    }

    return item;
  }

  function disposeItem(item: AdminBgItemState): void {
    item.disposed = true;
    if (item.originalPreviewUrl) {
      URL.revokeObjectURL(item.originalPreviewUrl);
      item.originalPreviewUrl = '';
    }
    if (item.cutoutPreviewUrl) {
      URL.revokeObjectURL(item.cutoutPreviewUrl);
      item.cutoutPreviewUrl = null;
    }
    item.cutoutFile = null;
  }

  function disposeMany(items: AdminBgItemState[]): void {
    for (const item of items) disposeItem(item);
  }

  function removeOne(item: AdminBgItemState, onChange: () => void): Promise<AdminBgRemovalResult | null> {
    if (item.disposed || item.bgStatus === 'removing' || item.alphaState === 'transparent') {
      return Promise.resolve(null);
    }

    // Instant re-apply if the user previously removed bg, clicked "Ảnh gốc", and clicked "✂️ Tách nền" again
    if (item.cutoutFile && item.cutoutPreviewUrl && item.bgStatus !== 'removed') {
      item.file = item.cutoutFile;
      item.bgStatus = 'removed';
      item.bgMessage = 'Đã áp dụng lại ảnh đã tách nền.';
      onChange();
      return Promise.resolve({
        ok: true,
        file: item.cutoutFile,
        source: 'server',
        removed: true,
        alreadyTransparent: false,
        message: item.bgMessage,
      });
    }

    item.bgStatus = 'removing';
    item.bgMessage = '';
    onChange();

    const job = (async (): Promise<AdminBgRemovalResult | null> => {
      const res = await removeAdminBackground(item.originalFile, {
        apiPost,
        fillEnclosedHoles: item.fillEnclosedHoles,
        endpoint,
      });
      if (item.disposed) return null;

      if (res.alreadyTransparent) {
        item.alphaState = 'transparent';
        item.bgStatus = 'idle';
        item.bgMessage = '';
        item.file = item.originalFile;
      } else if (res.removed) {
        if (item.cutoutPreviewUrl) URL.revokeObjectURL(item.cutoutPreviewUrl);
        item.cutoutFile = res.file;
        item.cutoutPreviewUrl = URL.createObjectURL(res.file);
        item.file = res.file;
        item.bgStatus = 'removed';
        item.bgMessage = res.message;
      } else {
        item.file = item.originalFile;
        item.bgStatus = 'error';
        item.bgMessage = res.message;
      }
      onChange();
      return res;
    })();

    return track(job);
  }

  function restoreOne(item: AdminBgItemState, onChange: () => void): void {
    if (item.disposed || item.bgStatus === 'removing') return;
    item.file = item.originalFile;
    item.bgStatus = 'idle';
    item.bgMessage = '';
    onChange();
  }

  function removeAllSequential(items: AdminBgItemState[], onChange: () => void): Promise<void> {
    const myRun = ++batchRunId;
    const pendingChecks = items
      .map((item) => (item.alphaState === 'checking' ? alphaChecks.get(item) : undefined))
      .filter((p): p is Promise<void> => Boolean(p));

    const batchJob = (async () => {
      if (pendingChecks.length > 0) {
        await Promise.allSettled(pendingChecks);
      }
      if (myRun !== batchRunId) return;

      const targets = items.filter((item) => isBgItemEligible(item));
      if (targets.length === 0) return;

      batchProgress = { running: true, done: 0, total: targets.length };
      onChange();

      try {
        for (const item of targets) {
          if (myRun !== batchRunId) break;
          if (!item.disposed && isBgItemEligible(item)) {
            await removeOne(item, onChange);
          }
          if (myRun !== batchRunId) break;
          batchProgress = { running: true, done: batchProgress.done + 1, total: targets.length };
          onChange();
        }
      } finally {
        if (myRun === batchRunId) {
          batchProgress = { running: false, done: 0, total: 0 };
          onChange();
        }
      }
    })();

    return track(batchJob);
  }

  function cancelBatch(): void {
    batchRunId++;
    batchProgress = { running: false, done: 0, total: 0 };
  }

  async function waitForAll(): Promise<void> {
    while (activeTasks.size > 0) {
      await Promise.allSettled(Array.from(activeTasks));
    }
  }

  async function allTransparent(items: AdminBgItemState[]): Promise<boolean> {
    await Promise.all(items.map((item) => alphaChecks.get(item)));
    return items.length > 0 && items.every((item) => !item.disposed && item.alphaState === 'transparent');
  }

  return {
    createItem,
    disposeItem,
    disposeMany,
    removeOne,
    restoreOne,
    removeAllSequential,
    getBatchProgress: () => ({ ...batchProgress }),
    isBusy: () => activeTasks.size > 0 || batchProgress.running,
    waitForAll,
    allTransparent,
    cancelBatch,
  };
}

/**
 * Syncs the "✂️ Tách tất cả" button visibility, disabled state, and progress label.
 * Visible whenever the list has >= 2 actionable photos and at least 1 still needs background removal (or while running).
 */
export function syncAdminBgBatchButton(
  btn: HTMLButtonElement | null,
  actionableCount: number,
  eligibleCount: number,
  progress: AdminBgBatchProgress,
  lockedByUpload: boolean,
): void {
  if (!btn) return;
  const shouldShow = progress.running || (actionableCount >= 2 && eligibleCount >= 1);
  btn.classList.toggle('hidden', !shouldShow);
  if (!shouldShow) return;

  if (progress.running) {
    btn.disabled = true;
    const current = Math.min(progress.done + 1, progress.total);
    btn.textContent =
      progress.total > 0 ? `⏳ Đang tách… (${current}/${progress.total})` : '⏳ Đang tách…';
  } else {
    btn.disabled = lockedByUpload || eligibleCount < 1;
    btn.textContent = `✂️ Tách tất cả (${eligibleCount})`;
  }
}

/**
 * Renders the per-photo background removal UI block (compact at 360px, clear in both light & dark themes):
 * - Hidden when `alphaState === 'transparent'` (already cut out).
 * - Shows "✂️ Tách nền" (locked with "⏳ Đang tách…" while running).
 * - After removal: shows Before ➜ After preview on `.adm-bg-checker` checkerboard + "↺ Ảnh gốc" undo button.
 */
export function renderAdminBgControlsHtml(opts: {
  itemId: string;
  bg: AdminBgItemState;
  prefix: string;
  allowAction: boolean;
  locked: boolean;
  showCompare?: boolean;
}): string {
  const { itemId, bg, prefix, allowAction, locked, showCompare = true } = opts;
  const safeId = escHtml(itemId);

  if (bg.bgStatus === 'removed' && bg.cutoutPreviewUrl) {
    const compareHtml = showCompare
      ? `
        <div class="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-paper/80 p-1.5 text-center">
          <div class="min-w-0">
            <div class="adm-bg-checker flex h-14 w-full items-center justify-center overflow-hidden rounded-md border border-rule p-0.5">
              <img src="${escHtml(bg.originalPreviewUrl)}" alt="Trước khi tách" class="h-full w-full object-contain" />
            </div>
            <span class="mt-0.5 block text-[10px] text-muted">Trước</span>
          </div>
          <span class="text-xs font-bold text-emerald-500" aria-hidden="true">➜</span>
          <div class="min-w-0">
            <div class="adm-bg-checker flex h-14 w-full items-center justify-center overflow-hidden rounded-md border border-emerald-500/60 p-0.5">
              <img src="${escHtml(bg.cutoutPreviewUrl)}" alt="Sau khi tách" class="h-full w-full object-contain" />
            </div>
            <span class="mt-0.5 block text-[10px] font-semibold text-emerald-600 dark:text-emerald-300">Sau</span>
          </div>
        </div>`
      : '';
    const undoBtn = allowAction
      ? `<button type="button" data-${prefix}-bg-orig="${safeId}" ${locked ? 'disabled' : ''} class="cursor-pointer rounded-lg border border-rule bg-paper px-2.5 py-1 text-[11px] font-semibold text-ink hover:border-accent disabled:cursor-not-allowed disabled:opacity-50">↺ Ảnh gốc</button>`
      : '';
    const msgHtml = bg.bgMessage
      ? `<p class="text-[10px] leading-snug text-emerald-700 dark:text-emerald-300">${escHtml(bg.bgMessage)}</p>`
      : '';
    return `<div class="mt-1.5 space-y-1.5">${compareHtml}${undoBtn ? `<div class="flex flex-wrap items-center gap-1.5">${undoBtn}</div>` : ''}${msgHtml}</div>`;
  }

  if (!allowAction) return '';
  if (bg.alphaState === 'transparent' || bg.alphaState === 'checking') return '';

  const removing = bg.bgStatus === 'removing';
  const msgHtml =
    bg.bgStatus === 'error' && bg.bgMessage
      ? `<p class="text-[10px] leading-snug text-amber-700 dark:text-amber-300">${escHtml(bg.bgMessage)}</p>`
      : '';

  return `
    <div class="mt-1.5 space-y-1">
      <div class="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          data-${prefix}-bg-cut="${safeId}"
          ${locked || removing ? 'disabled' : ''}
          class="cursor-pointer rounded-lg border border-accent/60 bg-accent/12 px-2.5 py-1 text-[11px] font-semibold text-ink hover:bg-accent hover:text-paper disabled:cursor-not-allowed disabled:opacity-55"
        >${removing ? '⏳ Đang tách…' : '✂️ Tách nền'}</button>
      </div>
      ${msgHtml}
    </div>`;
}
