/**
 * Unified client-side background removal entrypoint (100% local, zero server/AI calls).
 * - Decodes File/Blob with correct EXIF orientation (`createImageBitmap` + `HTMLImageElement` fallback)
 *   and scales down to at most 1200px on the longest side to protect mobile Safari/Android memory.
 * - Reuses a cached `PreparedBgSource` so changing `nguong` always recomputes cleanly from the
 *   untouched original pixels without compounding previous edits.
 * - Runs chunked async processing so the main thread never freezes.
 * - Strictly fail-open: every error returns the original image (when available) + 1 Vietnamese message.
 */
import {
  analyzeSolidBackgroundAsync,
  analyzeTransparency,
  DEFAULT_BG_THRESHOLD,
  fillEnclosedHoles,
  removeSolidBackground,
  removeSolidBackgroundAsync,
} from './bg-removal-solid';
import type {
  RgbaImage,
  SolidBackgroundModel,
  SolidBgReason,
  TransparencyAnalysis,
} from './bg-removal-solid';

export {
  analyzeTransparency,
  DEFAULT_BG_THRESHOLD,
  fillEnclosedHoles,
  removeSolidBackground,
};
export type { RgbaImage, SolidBgReason, TransparencyAnalysis };

export const DEFAULT_MAX_SIDE = 1200;

export interface PreparedBgSource {
  readonly kind: 'prepared-bg-source';
  readonly original: RgbaImage;
  readonly width: number;
  readonly height: number;
  readonly transparency: TransparencyAnalysis;
  readonly model: SolidBackgroundModel;
}

export type BgRemovalInput =
  | File
  | Blob
  | HTMLCanvasElement
  | HTMLImageElement
  | ImageBitmap
  | RgbaImage
  | PreparedBgSource;

export interface BgRemovalOptions {
  /** Độ mạnh xóa nền 0..100 (mặc định 40, càng cao xóa càng mạnh). */
  nguong?: number;
  /** Giới hạn cạnh dài tối đa (mặc định 1200px). */
  maxSide?: number;
  /** Vá lỗ trong suốt kín bên trong hình (mặc định false để giữ ruột chữ O, A). */
  fillEnclosedHoles?: boolean;
  /** Tự giữ nguyên ảnh nếu phát hiện đã tách nền sẵn (mặc định true). */
  preserveTransparent?: boolean;
  /** Tín hiệu hủy lượt chạy cũ khi người dùng đang kéo thanh trượt. */
  signal?: AbortSignal;
}

export interface BgRemovalResult {
  /** `true` khi chạy xong không gặp lỗi kỹ thuật. */
  ok: boolean;
  /** Ảnh RGBA đầu ra (nếu lỗi hoặc giữ nguyên thì chính là ảnh gốc). */
  image: RgbaImage | null;
  /** Canvas sẵn dùng trên trình duyệt (`null` trong môi trường không có DOM như Node). */
  canvas: HTMLCanvasElement | null;
  /** Nguồn gốc đã chuẩn hóa (<=1200px, đúng EXIF) — truyền lại khi đổi `nguong` để tính từ ảnh gốc. */
  source: PreparedBgSource | null;
  /** Nền đủ đơn giản để tin kết quả (nền dốc sáng mượt = true; nền nhiều màu / xóa >97% / ~0% = false). */
  solid: boolean;
  /** Ảnh vốn đã có nền trong suốt sẵn nên được giữ nguyên. */
  alreadyTransparent: boolean;
  /** Phần trăm diện tích đã xóa (0..100). */
  removedPercent: number;
  /** Ngưỡng thực tế đã áp dụng (0..100). */
  nguong: number;
  /** Lý do chi tiết cho tầng UI nếu cần phân nhánh. */
  reason: SolidBgReason | 'error' | 'aborted';
  /** Một câu thông báo ngắn gọn bằng tiếng Việt cho người dùng. */
  message: string;
}

export interface BgRemovalSession {
  run: (
    nguong?: number,
    extra?: Pick<BgRemovalOptions, 'fillEnclosedHoles' | 'signal'>,
  ) => Promise<BgRemovalResult>;
  original: () => RgbaImage | null;
  dispose: () => void;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function normalizeNguong(raw?: number): number {
  return clamp(typeof raw === 'number' && Number.isFinite(raw) ? raw : DEFAULT_BG_THRESHOLD, 0, 100);
}

function normalizeMaxSide(raw?: number): number {
  const n = typeof raw === 'number' && Number.isFinite(raw) ? Math.round(raw) : DEFAULT_MAX_SIDE;
  return clamp(n, 16, 4096);
}

function cloneRgba(image: RgbaImage): RgbaImage {
  return {
    data: new Uint8ClampedArray(image.data),
    width: image.width,
    height: image.height,
  };
}

function isPreparedBgSource(input: unknown): input is PreparedBgSource {
  return Boolean(input && typeof input === 'object' && (input as PreparedBgSource).kind === 'prepared-bg-source');
}

function isRgbaImageLike(input: unknown): input is RgbaImage {
  if (!input || typeof input !== 'object') return false;
  const candidate = input as Partial<RgbaImage>;
  return (
    candidate.data instanceof Uint8ClampedArray &&
    typeof candidate.width === 'number' &&
    typeof candidate.height === 'number' &&
    Number.isFinite(candidate.width) &&
    Number.isFinite(candidate.height) &&
    candidate.width >= 1 &&
    candidate.height >= 1 &&
    candidate.data.length >= candidate.width * candidate.height * 4
  );
}

function isBlobLike(input: unknown): input is Blob {
  return typeof Blob !== 'undefined' && input instanceof Blob;
}

function isCanvasElement(input: unknown): input is HTMLCanvasElement {
  return typeof HTMLCanvasElement !== 'undefined' && input instanceof HTMLCanvasElement;
}

function isImageElement(input: unknown): input is HTMLImageElement {
  return typeof HTMLImageElement !== 'undefined' && input instanceof HTMLImageElement;
}

function isImageBitmapLike(input: unknown): input is ImageBitmap {
  return typeof ImageBitmap !== 'undefined' && input instanceof ImageBitmap;
}

/**
 * Pure-JS area-averaging downscaler for RGBA buffers (used in Node or when Canvas is unavailable).
 * Preserves aspect ratio and premultiplies RGB by alpha so transparent edges stay clean.
 */
export function scaleRgbaImage(image: RgbaImage, maxSide = DEFAULT_MAX_SIDE): RgbaImage {
  const limit = normalizeMaxSide(maxSide);
  const { width: sw, height: sh, data: src } = image;
  const longest = Math.max(sw, sh);
  if (longest <= limit) {
    return cloneRgba({
      data: src.subarray(0, sw * sh * 4),
      width: sw,
      height: sh,
    });
  }

  const ratio = limit / longest;
  const dw = Math.max(1, Math.round(sw * ratio));
  const dh = Math.max(1, Math.round(sh * ratio));
  const dst = new Uint8ClampedArray(dw * dh * 4);
  const scaleX = sw / dw;
  const scaleY = sh / dh;

  for (let dy = 0; dy < dh; dy++) {
    const sy0 = dy * scaleY;
    const sy1 = (dy + 1) * scaleY;
    const iy0 = Math.floor(sy0);
    const iy1 = Math.min(sh - 1, Math.ceil(sy1) - 1);

    for (let dx = 0; dx < dw; dx++) {
      const sx0 = dx * scaleX;
      const sx1 = (dx + 1) * scaleX;
      const ix0 = Math.floor(sx0);
      const ix1 = Math.min(sw - 1, Math.ceil(sx1) - 1);

      let wTotal = 0;
      let aSum = 0;
      let rSum = 0;
      let gSum = 0;
      let bSum = 0;

      for (let sy = iy0; sy <= iy1; sy++) {
        const wy = Math.min(sy + 1, sy1) - Math.max(sy, sy0);
        if (wy <= 0) continue;
        const rowOff = sy * sw;
        for (let sx = ix0; sx <= ix1; sx++) {
          const wx = Math.min(sx + 1, sx1) - Math.max(sx, sx0);
          if (wx <= 0) continue;
          const wt = wx * wy;
          const o = (rowOff + sx) * 4;
          const a = src[o + 3];
          wTotal += wt;
          aSum += a * wt;
          const aw = a * wt;
          rSum += src[o] * aw;
          gSum += src[o + 1] * aw;
          bSum += src[o + 2] * aw;
        }
      }

      const outOff = (dy * dw + dx) * 4;
      if (wTotal > 0) {
        const avgA = aSum / wTotal;
        dst[outOff + 3] = Math.round(avgA);
        if (aSum > 0) {
          dst[outOff] = Math.round(rSum / aSum);
          dst[outOff + 1] = Math.round(gSum / aSum);
          dst[outOff + 2] = Math.round(bSum / aSum);
        }
      }
    }
  }

  return { data: dst, width: dw, height: dh };
}

/**
 * Converts an `RgbaImage` into an `HTMLCanvasElement` in browser environments (`null` in Node).
 */
export function rgbaToCanvas(image: RgbaImage | null): HTMLCanvasElement | null {
  if (!image || typeof document === 'undefined') return null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const imgData = ctx.createImageData(image.width, image.height);
    imgData.data.set(image.data.subarray(0, image.width * image.height * 4));
    ctx.putImageData(imgData, 0, 0);
    return canvas;
  } catch {
    return null;
  }
}

function drawSourceToRgba(
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  maxSide: number,
): RgbaImage {
  if (typeof document === 'undefined') {
    throw new Error('Canvas DOM is unavailable');
  }
  if (!Number.isFinite(srcW) || !Number.isFinite(srcH) || srcW < 1 || srcH < 1) {
    throw new Error('Invalid source dimensions');
  }

  const ratio = Math.min(1, maxSide / Math.max(srcW, srcH));
  const dw = Math.max(1, Math.round(srcW * ratio));
  const dh = Math.max(1, Math.round(srcH * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = dw;
  canvas.height = dh;
  try {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('2D context unavailable');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.clearRect(0, 0, dw, dh);
    ctx.drawImage(source, 0, 0, dw, dh);
    const imgData = ctx.getImageData(0, 0, dw, dh);
    return {
      data: new Uint8ClampedArray(imgData.data),
      width: dw,
      height: dh,
    };
  } finally {
    // Release backing store immediately for Safari iOS / low-RAM Android devices
    canvas.width = 0;
    canvas.height = 0;
  }
}

async function decodeBlobToRgba(blob: Blob, maxSide: number): Promise<RgbaImage> {
  if (blob.size <= 0) {
    throw new Error('Empty image file');
  }

  // Preferred path: createImageBitmap with EXIF orientation applied natively
  if (typeof createImageBitmap === 'function') {
    let bitmap: ImageBitmap | null = null;
    try {
      try {
        bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
      } catch {
        bitmap = await createImageBitmap(blob);
      }
      return drawSourceToRgba(bitmap, bitmap.width, bitmap.height, maxSide);
    } catch {
      // Fall through to HTMLImageElement decoder below
    } finally {
      bitmap?.close();
    }
  }

  // Fallback path: Object URL -> HTMLImageElement (always revokes URL in finally)
  if (typeof URL === 'undefined' || typeof Image === 'undefined') {
    throw new Error('Browser image decoder is unavailable');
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
        img.onerror = () => reject(new Error('Image load failed'));
      });
    }
    return drawSourceToRgba(img, img.naturalWidth || img.width, img.naturalHeight || img.height, maxSide);
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function decodeInputToRgba(input: BgRemovalInput, maxSide: number): Promise<RgbaImage> {
  if (isPreparedBgSource(input)) {
    return scaleRgbaImage(input.original, maxSide);
  }
  if (isRgbaImageLike(input)) {
    return scaleRgbaImage(input, maxSide);
  }
  if (isBlobLike(input)) {
    return decodeBlobToRgba(input, maxSide);
  }
  if (isCanvasElement(input)) {
    const sw = input.width;
    const sh = input.height;
    if (sw < 1 || sh < 1) throw new Error('Empty canvas');
    if (Math.max(sw, sh) <= maxSide) {
      const ctx = input.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        const imgData = ctx.getImageData(0, 0, sw, sh);
        return { data: new Uint8ClampedArray(imgData.data), width: sw, height: sh };
      }
    }
    return drawSourceToRgba(input, sw, sh, maxSide);
  }
  if (isImageElement(input)) {
    if (!input.complete && typeof input.decode === 'function') {
      await input.decode();
    }
    return drawSourceToRgba(
      input,
      input.naturalWidth || input.width,
      input.naturalHeight || input.height,
      maxSide,
    );
  }
  if (isImageBitmapLike(input)) {
    return drawSourceToRgba(input, input.width, input.height, maxSide);
  }
  throw new Error('Unsupported image input');
}

/**
 * Decodes, EXIF-orients, scales to <= `maxSide` (default 1200px), and pre-analyzes the border model once.
 * Pass the returned `PreparedBgSource` back into `removeBackground` whenever the user moves the `nguong` slider.
 */
export async function prepareBgSource(
  input: BgRemovalInput,
  maxSide = DEFAULT_MAX_SIDE,
  signal?: AbortSignal,
): Promise<PreparedBgSource> {
  const limit = normalizeMaxSide(maxSide);
  if (isPreparedBgSource(input) && Math.max(input.width, input.height) <= limit) {
    return input;
  }

  const original = await decodeInputToRgba(input, limit);
  const model = await analyzeSolidBackgroundAsync(original, signal);
  return {
    kind: 'prepared-bg-source',
    original,
    width: original.width,
    height: original.height,
    transparency: model.transparency,
    model,
  };
}

function messageForReason(reason: SolidBgReason): string {
  switch (reason) {
    case 'already_transparent':
      return 'Ảnh đã có nền trong suốt sẵn nên được giữ nguyên.';
    case 'complex_background':
      return 'Nền ảnh có nhiều mảng màu khác nhau nên khó tách sạch, bạn thử chỉnh độ mạnh hoặc dùng ảnh gốc.';
    case 'removed_too_much':
      return 'Mức tách hiện tại xóa gần hết hình, bạn giảm độ mạnh hoặc quay về ảnh gốc nhé.';
    case 'removed_too_little':
      return 'Chưa tách được nền rõ rệt, bạn tăng độ mạnh thử nhé.';
    default:
      return 'Đã tách nền xong.';
  }
}

function isAbortError(err: unknown): boolean {
  return Boolean(err && typeof err === 'object' && (err as { name?: string }).name === 'AbortError');
}

function fallbackOriginalFromInput(input: unknown): { image: RgbaImage | null; canvas: HTMLCanvasElement | null } {
  if (isPreparedBgSource(input)) {
    const img = cloneRgba(input.original);
    return { image: img, canvas: rgbaToCanvas(img) };
  }
  if (isRgbaImageLike(input)) {
    const img = cloneRgba(input);
    return { image: img, canvas: rgbaToCanvas(img) };
  }
  if (isCanvasElement(input)) {
    return { image: null, canvas: input };
  }
  return { image: null, canvas: null };
}

/**
 * Main client-side background removal function (fail-open).
 * - Scales images to <= 1200px with EXIF orientation applied.
 * - Yields periodically so the page stays responsive.
 * - Always recomputes from the original image when given the returned `source` and a new `nguong`.
 * - Never throws: on any error, returns the original image + 1 short Vietnamese message.
 */
export async function removeBackground(
  input: BgRemovalInput,
  options?: BgRemovalOptions,
): Promise<BgRemovalResult> {
  const nguong = normalizeNguong(options?.nguong);
  const maxSide = normalizeMaxSide(options?.maxSide);
  const preserveTransparent = options?.preserveTransparent !== false;
  const shouldFillHoles = options?.fillEnclosedHoles === true;
  const signal = options?.signal;

  let prepared: PreparedBgSource | null = isPreparedBgSource(input) ? input : null;

  try {
    prepared = await prepareBgSource(input, maxSide, signal);

    if (preserveTransparent && prepared.transparency.alreadyCutout) {
      const intact = cloneRgba(prepared.original);
      return {
        ok: true,
        image: intact,
        canvas: rgbaToCanvas(intact),
        source: prepared,
        solid: true,
        alreadyTransparent: true,
        removedPercent: 0,
        nguong,
        reason: 'already_transparent',
        message: messageForReason('already_transparent'),
      };
    }

    const res = await removeSolidBackgroundAsync(prepared.model, {
      nguong,
      fillEnclosedHoles: shouldFillHoles,
      signal,
    });

    return {
      ok: true,
      image: res.image,
      canvas: rgbaToCanvas(res.image),
      source: prepared,
      solid: res.solid,
      alreadyTransparent: res.alreadyTransparent,
      removedPercent: res.removedPercent,
      nguong: res.nguong,
      reason: res.reason,
      message: messageForReason(res.reason),
    };
  } catch (err) {
    if (isAbortError(err)) {
      const fallback = prepared
        ? { image: cloneRgba(prepared.original), canvas: rgbaToCanvas(prepared.original) }
        : fallbackOriginalFromInput(input);
      return {
        ok: false,
        image: fallback.image,
        canvas: fallback.canvas,
        source: prepared,
        solid: false,
        alreadyTransparent: false,
        removedPercent: 0,
        nguong,
        reason: 'aborted',
        message: 'Đã hủy lượt tách nền trước để áp dụng mức mới.',
      };
    }

    const fallback = prepared
      ? { image: cloneRgba(prepared.original), canvas: rgbaToCanvas(prepared.original) }
      : fallbackOriginalFromInput(input);
    return {
      ok: false,
      image: fallback.image,
      canvas: fallback.canvas,
      source: prepared,
      solid: false,
      alreadyTransparent: false,
      removedPercent: 0,
      nguong,
      reason: 'error',
      message: fallback.image || fallback.canvas
        ? 'Không tách được nền ảnh này, đã giữ nguyên ảnh gốc.'
        : 'Không đọc được ảnh để tách nền, bạn thử chọn lại ảnh khác nhé.',
    };
  }
}

/**
 * Stateful helper for slider UIs: caches the decoded original image (<= 1200px) so every
 * `nguong` change recomputes cleanly from the original without losing quality or re-decoding.
 */
export function createBgRemovalSession(
  input: BgRemovalInput,
  baseOptions?: Pick<BgRemovalOptions, 'maxSide' | 'preserveTransparent' | 'fillEnclosedHoles'>,
): BgRemovalSession {
  let cached: PreparedBgSource | null = isPreparedBgSource(input) ? input : null;
  let disposed = false;

  return {
    async run(nguong = DEFAULT_BG_THRESHOLD, extra) {
      if (disposed) {
        return {
          ok: false,
          image: null,
          canvas: null,
          source: null,
          solid: false,
          alreadyTransparent: false,
          removedPercent: 0,
          nguong: normalizeNguong(nguong),
          reason: 'error',
          message: 'Phiên tách nền đã đóng, bạn chọn lại ảnh để thử lại nhé.',
        };
      }
      const res = await removeBackground(cached ?? input, {
        ...baseOptions,
        ...extra,
        nguong,
      });
      if (res.source) cached = res.source;
      return res;
    },
    original() {
      if (disposed) return null;
      if (cached) return cloneRgba(cached.original);
      if (isRgbaImageLike(input)) return cloneRgba(input);
      return null;
    },
    dispose() {
      disposed = true;
      cached = null;
    },
  };
}
