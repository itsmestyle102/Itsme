/**
 * The list of prints customers choose from: search, style filter, picture tiles, and pictures from their own device.
 * Used by /tu-thiet-ke and by the print swap box of the shirt detail page. Look: styles/print-studio.css.
 */
import { findStyleMeta, getStyleSlug } from '../data/styles';
import type { BgRemovalSession, SolidBgReason } from './bg-removal';
import { applyMultiCdnToContainer } from './cdn-failover';
import { bindSliderDoubleClickReset } from './dblclick-reset';
import { bilingualHtml, loadPrintImage } from './print-studio';
import { printDoc } from './print-doc';
import { parsePrintCode } from './print-code.mjs';
import { getPrintImageCandidates, normalizePrintCode, type PrintLibraryItem } from './prints';
import { smartSearch, type SearchDoc } from './smart-search';
import { loadVisualIndex } from './search-index';
import { correctSearch, flushSearch, trackHabit, trackSearch } from './track';
import { providerOfUrl, type StorageRuntimeConfig } from './url';

const OWN_CODE = 'OWN';
const TILE_WIDTH = 360;
const OWN_MAX_SIDE = 1200;
const OWN_THUMB_SIDE = 240;
const OWN_MAX_ITEMS = 12;
const OWN_STUDIO_HANDOFF_KEY = 'itsme-own-studio-handoff-v1';
const OWN_STUDIO_HANDOFF_TTL_MS = 30 * 60 * 1000;
/** Matches DEFAULT_BG_THRESHOLD in bg-removal-solid.ts without statically importing it. */
export const OWN_BG_DEFAULT_THRESHOLD = 40;

export interface OwnBgNotice {
  vi: string;
  en: string;
}

/** A picture from the customer's device. It never leaves the browser. */
export interface OwnPicture {
  code: string;
  title: string;
  /** Currently active canvas shown on the garment (original or background-removed). */
  image: HTMLCanvasElement;
  /** Untouched original canvas (<= 1200px, EXIF-oriented) for instant undo and clean re-runs. */
  rawImage: HTMLCanvasElement;
  /** True when the picture already has a transparent background (cut-out button stays hidden). */
  alreadyTransparent: boolean;
  /** True while `image` is the background-removed canvas. */
  bgRemoved: boolean;
  /** Last applied threshold 0..100 (default 40). */
  bgThreshold: number;
  /** True when the last cut-out detected a busy/multi-color background. */
  bgComplex: boolean;
  /** Short notice from the last background removal run, if any. */
  bgNotice: OwnBgNotice | null;
}

export interface OwnBgRemoveOutcome {
  ok: boolean;
  picture: OwnPicture | null;
  aborted?: boolean;
  alreadyTransparent?: boolean;
  reason: SolidBgReason | 'error' | 'aborted';
  notice: OwnBgNotice | null;
}

interface OwnPictureEntry extends OwnPicture {
  rawThumb: string;
  thumb: string;
  cutoutImage: HTMLCanvasElement | null;
  cutoutThumb: string;
  lastCutoutComplex: boolean;
  lastCutoutNotice: OwnBgNotice | null;
  lastCutoutReason: SolidBgReason;
  session: BgRemovalSession | null;
}

export const isOwnPicture = (code: string) => code.startsWith(OWN_CODE);

/** Lower case without Vietnamese accents, for searching */
export const plain = (s: string) =>
  String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().trim();
export { printDoc };

const isEn = () => document.documentElement.dataset.lang === 'en';

function drawScaledSource(
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  maxSide: number,
  willReadFrequently = false,
): HTMLCanvasElement {
  const w = Math.max(1, srcW);
  const h = Math.max(1, srcH);
  const ratio = Math.min(1, maxSide / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * ratio));
  canvas.height = Math.max(1, Math.round(h * ratio));
  const ctx = canvas.getContext('2d', willReadFrequently ? { willReadFrequently: true } : undefined)!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/**
 * Lightweight alpha check on a small preview canvas so already-transparent PNG/WebP cutouts
 * hide the background-removal button without loading `bg-removal.ts` upfront.
 * Thresholds match `analyzeTransparency` in `bg-removal-solid.ts`.
 */
function isCanvasAlreadyTransparent(canvas: HTMLCanvasElement): boolean {
  const w = canvas.width;
  const h = canvas.height;
  if (w < 1 || h < 1) return false;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return false;
  const { data } = ctx.getImageData(0, 0, w, h);
  const total = w * h;
  let transparentPixels = 0;
  let borderTotal = 0;
  let borderTransparent = 0;
  for (let y = 0; y < h; y++) {
    const isRowBorder = y === 0 || y === h - 1;
    const rowOff = y * w;
    for (let x = 0; x < w; x++) {
      const isTrans = data[(rowOff + x) * 4 + 3] < 240;
      if (isTrans) transparentPixels++;
      if (isRowBorder || x === 0 || x === w - 1) {
        borderTotal++;
        if (isTrans) borderTransparent++;
      }
    }
  }
  return borderTotal > 0 && (borderTransparent / borderTotal >= 0.2 || transparentPixels / total >= 0.05);
}

async function decodeOwnFile(file: File, maxSide: number): Promise<HTMLCanvasElement> {
  if (file.size <= 0) throw new Error('Empty image file');
  if (typeof createImageBitmap === 'function') {
    let bitmap: ImageBitmap | null = null;
    try {
      try {
        bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      } catch {
        bitmap = await createImageBitmap(file);
      }
      return drawScaledSource(bitmap, bitmap.width, bitmap.height, maxSide);
    } catch {
      // Fall back to Object URL + HTMLImageElement below
    } finally {
      bitmap?.close();
    }
  }
  const url = URL.createObjectURL(file);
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
    return drawScaledSource(img, img.naturalWidth || img.width, img.naturalHeight || img.height, maxSide);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function renderThumbFromCanvas(
  source: HTMLCanvasElement,
  checkAlpha: boolean,
): { thumb: string; alreadyTransparent: boolean } {
  const thumbCanvas = drawScaledSource(source, source.width, source.height, OWN_THUMB_SIDE, checkAlpha);
  try {
    const alreadyTransparent = checkAlpha ? isCanvasAlreadyTransparent(thumbCanvas) : false;
    return { thumb: thumbCanvas.toDataURL('image/png'), alreadyTransparent };
  } finally {
    thumbCanvas.width = 0;
    thumbCanvas.height = 0;
  }
}

function bgNoticeForReason(reason: SolidBgReason | 'error' | 'aborted'): OwnBgNotice | null {
  switch (reason) {
    case 'complex_background':
      return {
        vi: 'Nền nhiều màu, gửi Zalo shop tách giúp miễn phí nhé',
        en: 'Busy background — send it on Zalo and ITSME will cut it out for free!',
      };
    case 'removed_too_much':
      return {
        vi: 'Tách hơi mạnh — kéo giảm độ mạnh hoặc bấm Ảnh gốc nhé',
        en: 'Too strong — lower the strength or tap Original',
      };
    case 'removed_too_little':
      return {
        vi: 'Chưa tách rõ — thử tăng độ mạnh hoặc gửi Zalo shop tách miễn phí nhé',
        en: 'Barely changed — raise strength or send on Zalo for free cutout',
      };
    case 'error':
      return {
        vi: 'Chưa tách được nền ảnh này, đã giữ nguyên ảnh gốc',
        en: 'Could not remove background — kept original photo',
      };
    default:
      return null;
  }
}

function tile(code: string, name: string, img: HTMLImageElement, onPick: () => void): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'cps-print';
  btn.dataset.cpsPrint = code;
  btn.title = name;
  const pic = document.createElement('span');
  pic.className = 'cps-print-pic';
  img.alt = name;
  pic.append(img);
  const caption = document.createElement('span');
  caption.className = 'cps-print-name';
  caption.textContent = name;
  btn.append(pic, caption);
  btn.addEventListener('click', onPick);
  return btn;
}

interface StagedOwnPayload {
  title: string;
  alreadyTransparent: boolean;
  bgRemoved: boolean;
  bgThreshold: number;
  bgComplex: boolean;
  bgNotice: OwnBgNotice | null;
  imageDataUrl: string;
  rawDataUrl?: string;
  savedAt: number;
}

type OwnStoreListener = (kind: 'list' | 'thumb', entry?: OwnPictureEntry) => void;

const sharedOwn: OwnPictureEntry[] = [];
const ownListeners = new Set<OwnStoreListener>();
let ownSeq = 0;
let stagedStudioOwnCode: string | null = null;

const findOwnEntry = (code: string) => sharedOwn.find((p) => p.code === code);

function notifyOwnListeners(kind: 'list' | 'thumb', entry?: OwnPictureEntry) {
  for (const listener of ownListeners) listener(kind, entry);
}

function pushOwnEntry(entry: OwnPictureEntry) {
  sharedOwn.unshift(entry);
  while (sharedOwn.length > OWN_MAX_ITEMS) {
    const dropped = sharedOwn.pop();
    if (!dropped) break;
    dropped.session?.dispose();
    dropped.session = null;
    if (dropped.cutoutImage && dropped.cutoutImage !== dropped.rawImage) {
      dropped.cutoutImage.width = 0;
      dropped.cutoutImage.height = 0;
    }
    dropped.rawImage.width = 0;
    dropped.rawImage.height = 0;
  }
  notifyOwnListeners('list', entry);
}

function encodeCanvasForStorage(canvas: HTMLCanvasElement, preserveAlpha: boolean, maxSide = OWN_MAX_SIDE): string {
  const needsScale = Math.max(canvas.width, canvas.height) > maxSide;
  const target = needsScale ? drawScaledSource(canvas, canvas.width, canvas.height, maxSide) : canvas;
  try {
    if (preserveAlpha) {
      const webp = target.toDataURL('image/webp', 0.9);
      if (webp.startsWith('data:image/webp')) return webp;
      return target.toDataURL('image/png');
    }
    return target.toDataURL('image/jpeg', 0.88);
  } finally {
    if (needsScale) {
      target.width = 0;
      target.height = 0;
    }
  }
}

async function decodeDataUrlToCanvas(dataUrl: string, maxSide: number): Promise<HTMLCanvasElement> {
  if (!/^data:image\/(?:png|jpeg|webp);base64,/i.test(dataUrl)) {
    throw new Error('Invalid staged image');
  }
  const img = new Image();
  img.src = dataUrl;
  if (typeof img.decode === 'function') {
    await img.decode();
  } else {
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Image load failed'));
    });
  }
  return drawScaledSource(img, img.naturalWidth || img.width, img.naturalHeight || img.height, maxSide);
}

export function getOwnPicture(code: string): OwnPicture | undefined {
  return findOwnEntry(code);
}

/** Decodes a local picture from the customer's device and stores it only in browser memory. */
export async function addOwnPicture(file: File): Promise<OwnPicture> {
  const rawImage = await decodeOwnFile(file, OWN_MAX_SIDE);
  const checkAlpha = !/^image\/jpe?g$/i.test(file.type || '');
  const { thumb: rawThumb, alreadyTransparent } = renderThumbFromCanvas(rawImage, checkAlpha);
  const picture: OwnPictureEntry = {
    code: `${OWN_CODE}-${++ownSeq}`,
    title: file.name,
    image: rawImage,
    rawImage,
    rawThumb,
    thumb: rawThumb,
    alreadyTransparent,
    bgRemoved: false,
    bgThreshold: OWN_BG_DEFAULT_THRESHOLD,
    bgComplex: false,
    bgNotice: null,
    cutoutImage: null,
    cutoutThumb: '',
    lastCutoutComplex: false,
    lastCutoutNotice: null,
    lastCutoutReason: 'ok',
    session: null,
  };
  pushOwnEntry(picture);
  return picture;
}

/**
 * Removes solid/dark background locally on the customer's device.
 * Dynamically imports `bg-removal.ts` ONLY when invoked (0 bytes until clicked).
 */
export async function removeOwnPictureBg(
  code: string,
  threshold?: number,
  signal?: AbortSignal,
): Promise<OwnBgRemoveOutcome> {
  const entry = findOwnEntry(code);
  if (!entry) {
    return { ok: false, picture: null, reason: 'error', notice: bgNoticeForReason('error') };
  }
  if (entry.alreadyTransparent) {
    return { ok: true, picture: entry, alreadyTransparent: true, reason: 'already_transparent', notice: null };
  }
  const nextThreshold =
    typeof threshold === 'number' && Number.isFinite(threshold)
      ? Math.max(0, Math.min(100, Math.round(threshold)))
      : entry.bgThreshold;

  // Instant re-apply if the customer clicked "Ảnh gốc" then clicked "Tách nền" again at the same strength
  if (threshold === undefined && !entry.bgRemoved && entry.cutoutImage && entry.bgThreshold === nextThreshold) {
    entry.image = entry.cutoutImage;
    entry.thumb = entry.cutoutThumb || entry.rawThumb;
    entry.bgRemoved = true;
    entry.bgComplex = entry.lastCutoutComplex;
    entry.bgNotice = entry.lastCutoutNotice;
    notifyOwnListeners('thumb', entry);
    return { ok: true, picture: entry, reason: entry.lastCutoutReason, notice: entry.bgNotice };
  }

  try {
    const { createBgRemovalSession } = await import('./bg-removal');
    if (signal?.aborted) {
      return { ok: false, picture: entry, aborted: true, reason: 'aborted', notice: null };
    }
    entry.session ??= createBgRemovalSession(entry.rawImage, {
      maxSide: OWN_MAX_SIDE,
      fillEnclosedHoles: false,
      preserveTransparent: true,
    });
    const res = await entry.session.run(nextThreshold, {
      fillEnclosedHoles: false,
      signal,
    });
    if (res.reason === 'aborted' || signal?.aborted) {
      return { ok: false, picture: entry, aborted: true, reason: 'aborted', notice: null };
    }
    if (res.alreadyTransparent) {
      entry.alreadyTransparent = true;
      entry.bgRemoved = false;
      entry.bgComplex = false;
      entry.bgNotice = null;
      entry.image = entry.rawImage;
      entry.thumb = entry.rawThumb;
      notifyOwnListeners('thumb', entry);
      return { ok: true, picture: entry, alreadyTransparent: true, reason: 'already_transparent', notice: null };
    }
    if (!res.ok || !res.canvas) {
      const notice = bgNoticeForReason('error');
      entry.bgNotice = notice;
      return { ok: false, picture: entry, reason: 'error', notice };
    }
    const { thumb: cutoutThumb } = renderThumbFromCanvas(res.canvas, false);
    const notice = bgNoticeForReason(res.reason);
    entry.cutoutImage = res.canvas;
    entry.cutoutThumb = cutoutThumb;
    entry.image = res.canvas;
    entry.thumb = cutoutThumb;
    entry.bgRemoved = true;
    entry.bgThreshold = res.nguong;
    entry.bgComplex = res.reason === 'complex_background';
    entry.bgNotice = notice;
    entry.lastCutoutComplex = entry.bgComplex;
    entry.lastCutoutNotice = notice;
    entry.lastCutoutReason = res.reason;
    notifyOwnListeners('thumb', entry);
    return { ok: true, picture: entry, reason: res.reason, notice };
  } catch {
    const notice = bgNoticeForReason('error');
    entry.bgNotice = notice;
    return { ok: false, picture: entry, reason: 'error', notice };
  }
}

/** Restores the untouched original canvas immediately without recomputing. */
export function restoreOwnPictureOriginal(code: string): OwnPicture | null {
  const entry = findOwnEntry(code);
  if (!entry) return null;
  entry.image = entry.rawImage;
  entry.thumb = entry.rawThumb;
  entry.bgRemoved = false;
  entry.bgComplex = false;
  entry.bgNotice = null;
  notifyOwnListeners('thumb', entry);
  return entry;
}

/** Releases cached RGBA buffers for background-removal sessions while keeping the own pictures usable. */
export function disposeOwnBgSessions(): void {
  for (const entry of sharedOwn) {
    entry.session?.dispose();
    entry.session = null;
  }
}

/**
 * Hands off a local customer picture from /kho-hinh-in-2d to /tu-thiet-ke without ever leaving the device.
 * Primary path: in-memory store (instant & lossless across Astro ClientRouter transitions).
 * Fallback path: sessionStorage snapshot in case the browser performs a full page reload.
 */
export function stageOwnForStudio(code: string): boolean {
  const entry = findOwnEntry(code);
  if (!entry) return false;
  stagedStudioOwnCode = entry.code;

  try {
    const preserveAlpha = entry.bgRemoved || entry.alreadyTransparent;
    const base: Omit<StagedOwnPayload, 'imageDataUrl' | 'rawDataUrl'> = {
      title: entry.title,
      alreadyTransparent: entry.alreadyTransparent,
      bgRemoved: entry.bgRemoved,
      bgThreshold: entry.bgThreshold,
      bgComplex: entry.bgComplex,
      bgNotice: entry.bgNotice,
      savedAt: Date.now(),
    };
    const imageDataUrl = encodeCanvasForStorage(entry.image, preserveAlpha, OWN_MAX_SIDE);
    const rawDataUrl = entry.bgRemoved ? encodeCanvasForStorage(entry.rawImage, false, OWN_MAX_SIDE) : undefined;
    try {
      sessionStorage.setItem(OWN_STUDIO_HANDOFF_KEY, JSON.stringify({ ...base, imageDataUrl, rawDataUrl }));
    } catch {
      try {
        sessionStorage.setItem(
          OWN_STUDIO_HANDOFF_KEY,
          JSON.stringify({
            ...base,
            alreadyTransparent: entry.bgRemoved ? true : entry.alreadyTransparent,
            bgRemoved: false,
            imageDataUrl,
          }),
        );
      } catch {
        const smaller = encodeCanvasForStorage(entry.image, preserveAlpha, 800);
        sessionStorage.setItem(
          OWN_STUDIO_HANDOFF_KEY,
          JSON.stringify({
            ...base,
            alreadyTransparent: entry.bgRemoved ? true : entry.alreadyTransparent,
            bgRemoved: false,
            imageDataUrl: smaller,
          }),
        );
      }
    }
  } catch {
    // sessionStorage unavailable or full; in-memory handoff still works on ClientRouter transitions
  }
  return true;
}

/** Consumes the staged local picture when /tu-thiet-ke opens with ?own=1. */
export async function consumeStagedOwnForStudio(): Promise<OwnPicture | null> {
  const memCode = stagedStudioOwnCode;
  stagedStudioOwnCode = null;
  let rawJson: string | null = null;
  try {
    rawJson = sessionStorage.getItem(OWN_STUDIO_HANDOFF_KEY);
    sessionStorage.removeItem(OWN_STUDIO_HANDOFF_KEY);
  } catch {}

  if (memCode) {
    const inMem = findOwnEntry(memCode);
    if (inMem) return inMem;
  }
  if (!rawJson) return null;

  try {
    const parsed = JSON.parse(rawJson) as Partial<StagedOwnPayload>;
    if (
      !parsed ||
      typeof parsed.imageDataUrl !== 'string' ||
      typeof parsed.savedAt !== 'number' ||
      Date.now() - parsed.savedAt > OWN_STUDIO_HANDOFF_TTL_MS
    ) {
      return null;
    }
    const activeImage = await decodeDataUrlToCanvas(parsed.imageDataUrl, OWN_MAX_SIDE);
    let rawImage = activeImage;
    let bgRemoved = Boolean(parsed.bgRemoved);
    let alreadyTransparent = Boolean(parsed.alreadyTransparent);
    if (bgRemoved && typeof parsed.rawDataUrl === 'string') {
      try {
        rawImage = await decodeDataUrlToCanvas(parsed.rawDataUrl, OWN_MAX_SIDE);
      } catch {
        rawImage = activeImage;
        bgRemoved = false;
        alreadyTransparent = true;
      }
    } else if (bgRemoved) {
      bgRemoved = false;
      alreadyTransparent = true;
    }

    const { thumb: rawThumb } = renderThumbFromCanvas(rawImage, false);
    const cutoutThumb = bgRemoved ? renderThumbFromCanvas(activeImage, false).thumb : '';
    const notice =
      parsed.bgNotice && typeof parsed.bgNotice.vi === 'string' && typeof parsed.bgNotice.en === 'string'
        ? { vi: parsed.bgNotice.vi, en: parsed.bgNotice.en }
        : null;
    const threshold =
      typeof parsed.bgThreshold === 'number' && Number.isFinite(parsed.bgThreshold)
        ? Math.max(0, Math.min(100, Math.round(parsed.bgThreshold)))
        : OWN_BG_DEFAULT_THRESHOLD;
    const bgComplex = Boolean(parsed.bgComplex);

    const entry: OwnPictureEntry = {
      code: `${OWN_CODE}-${++ownSeq}`,
      title: typeof parsed.title === 'string' && parsed.title.trim() ? parsed.title : 'own-picture.png',
      image: activeImage,
      rawImage,
      rawThumb,
      thumb: bgRemoved ? cutoutThumb : rawThumb,
      alreadyTransparent,
      bgRemoved,
      bgThreshold: threshold,
      bgComplex,
      bgNotice: notice,
      cutoutImage: bgRemoved ? activeImage : null,
      cutoutThumb,
      lastCutoutComplex: bgComplex,
      lastCutoutNotice: notice,
      lastCutoutReason: bgComplex ? 'complex_background' : 'ok',
      session: null,
    };
    pushOwnEntry(entry);
    return entry;
  } catch {
    return null;
  }
}

export function mountPrintLibrary(options: {
  grid: HTMLElement;
  /** Says why nothing is listed */
  empty: HTMLElement;
  count: HTMLElement;
  /** Placeholder per language in data-placeholder-vi and data-placeholder-en */
  search: HTMLInputElement;
  style: HTMLSelectElement;
  storage: () => StorageRuntimeConfig | null;
  onPick: (print: PrintLibraryItem) => void;
  onPickOwn: (own: OwnPicture) => void;
}) {
  const { grid, empty, count, search, style, storage } = options;
  let prints: PrintLibraryItem[] = [];
  let docs: SearchDoc<PrintLibraryItem>[] = [];
  let active = new Set<string>();
  const images = new Map<string, HTMLImageElement>();

  const tiles = () => Array.from(grid.querySelectorAll<HTMLElement>('[data-cps-print]'));

  function updateOwnTileThumb(entry: OwnPictureEntry) {
    const img = grid.querySelector<HTMLImageElement>(`[data-cps-print="${entry.code}"] img`);
    if (img) img.src = entry.thumb;
  }

  function markActive() {
    for (const btn of tiles()) {
      const on = active.has(btn.dataset.cpsPrint!);
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', String(on));
    }
  }

  function renderStyles() {
    const chosen = style.value;
    const styles = new Map(prints.flatMap((p) => p.categories).map((c) => [getStyleSlug(c), c]));
    const label = (raw: string) => (isEn() ? findStyleMeta(raw)?.en : findStyleMeta(raw)?.vi) || raw;
    style.replaceChildren(
      new Option(isEn() ? 'All styles' : 'Mọi phong cách', ''),
      ...[...styles].map(([slug, raw]) => new Option(label(raw), slug)),
    );
    style.value = styles.has(chosen) ? chosen : '';
    style.classList.toggle('hidden', styles.size < 2);
    search.placeholder = (isEn() ? search.dataset.placeholderEn : search.dataset.placeholderVi) || '';
  }

  function renderTiles() {
    const result = smartSearch(search.value, docs.filter((d) => !style.value || d.slugs.includes(style.value)));
    const found = result.items;

    const ownTiles = sharedOwn.map((picture) => {
      const img = new Image();
      img.src = picture.thumb;
      return tile(picture.code, isEn() ? 'Your picture' : 'Ảnh của bạn', img, () => options.onPickOwn(picture));
    });
    const printTiles = found.map((p) => {
      const first = getPrintImageCandidates(p, storage(), TILE_WIDTH)[0];
      const img = new Image();
      img.loading = 'lazy';
      img.decoding = 'async';
      img.dataset.multiCdnImg = '';
      img.dataset.width = String(TILE_WIDTH);
      img.dataset.cldSrc = providerOfUrl(p.src) === 'cloudinary' ? p.src : '';
      img.dataset.driveId = p.driveId || '';
      img.dataset.r2Key = p.r2Key || '';
      if (first) img.src = first.url;
      return tile(p.code, p.code, img, () => options.onPick(p));
    });
    grid.replaceChildren(...ownTiles, ...printTiles);
    applyMultiCdnToContainer(grid, storage());
    markActive();

    count.innerHTML = !found.length
      ? ''
      : result.near
        ? bilingualHtml(`${found.length} hình gần giống`, `${found.length} similar prints`)
        : bilingualHtml(`${found.length} hình`, `${found.length} prints`);
    empty.classList.toggle('hidden', found.length > 0 || (sharedOwn.length > 0 && !prints.length));
    empty.innerHTML = prints.length
      ? bilingualHtml('Chưa có hình khớp, bạn thử từ khóa khác nhé!', 'No match yet, please try another keyword!')
      : bilingualHtml('Kho hình in đang được ITSME cập nhật, bạn ghé lại sau ít hôm nhé!', 'ITSME is filling the print library, please check back soon!');
    return result;
  }

  const onOwnChange: OwnStoreListener = (kind, entry) => {
    if (kind === 'thumb' && entry) updateOwnTileThumb(entry);
    else renderTiles();
  };
  ownListeners.add(onOwnChange);

  search.addEventListener('input', () => trackSearch(search.value, renderTiles()));
  search.addEventListener(
    'focus',
    async () => {
      if ((await loadVisualIndex()) && search.isConnected && search.value.trim()) correctSearch(search.value, renderTiles());
    },
    { once: true },
  );
  search.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') flushSearch();
  });
  style.addEventListener('change', () => {
    renderTiles();
    if (style.value) trackHabit('style_pick', style.value);
  });

  return {
    setPrints(list: PrintLibraryItem[]) {
      prints = list.filter((p) => p.r2Key || p.src || p.driveId);
      docs = prints.map(printDoc);
      renderStyles();
      renderTiles();
    },
    /** Draws everything again, e.g. after a language change */
    render() {
      renderStyles();
      renderTiles();
    },
    /** Storage settings changed: same tiles, maybe other addresses */
    refreshPictures: () => applyMultiCdnToContainer(grid, storage()),
    find: (code: string) => prints.find((p) => normalizePrintCode(p.code) === code),
    getOwn: (code: string): OwnPicture | undefined => getOwnPicture(code),
    setActive(codes: string[]) {
      active = new Set(codes);
      markActive();
    },
    /** Full-size picture of a print, ready for canvas. Its tile looks busy meanwhile. */
    async load(print: PrintLibraryItem): Promise<HTMLImageElement> {
      const loaded = images.get(print.code);
      if (loaded) return loaded;
      const btn = tiles().find((b) => b.dataset.cpsPrint === print.code);
      btn?.setAttribute('aria-busy', 'true');
      try {
        const image = await loadPrintImage(print, storage());
        images.set(print.code, image);
        return image;
      } finally {
        btn?.removeAttribute('aria-busy');
      }
    },
    /** Rejects when the file is not a picture the browser can open. */
    addOwn: (file: File): Promise<OwnPicture> => addOwnPicture(file),
    /**
     * Removes solid/dark background locally on the customer's device.
     * Dynamically imports `bg-removal.ts` ONLY when invoked (0 bytes until clicked).
     */
    removeOwnBg: (code: string, threshold?: number, signal?: AbortSignal): Promise<OwnBgRemoveOutcome> =>
      removeOwnPictureBg(code, threshold, signal),
    /** Restores the untouched original canvas immediately without recomputing. */
    restoreOwnOriginal: (code: string): OwnPicture | null => restoreOwnPictureOriginal(code),
    dispose() {
      ownListeners.delete(onOwnChange);
      disposeOwnBgSessions();
    },
  };
}

export interface OwnBgRemovalBar {
  setTarget: (code: string | null) => void;
  sync: () => void;
  dispose: () => void;
}

/**
 * Shared customer background-removal toolbar used by /tu-thiet-ke and DetailPrintSwapDock.
 * Hidden when disabled in /admin, when no customer picture is selected, or when the picture is already transparent.
 */
export function mountOwnBgRemovalBar(options: {
  container: HTMLElement;
  library: Pick<ReturnType<typeof mountPrintLibrary>, 'getOwn' | 'removeOwnBg' | 'restoreOwnOriginal'>;
  isEnabled: () => boolean;
  onUpdated: (own: OwnPicture) => void;
  onToast?: (vi: string, en: string) => void;
  /** Set false on pages where customer local actions must stay out of analytics. */
  track?: boolean;
}): OwnBgRemovalBar {
  const { container, library } = options;

  const idleCutHtml = bilingualHtml('✂️ Tách nền', '✂️ Remove bg');
  const busyCutHtml = bilingualHtml('⏳ Đang tách…', '⏳ Removing…');
  const origHtml = bilingualHtml('↺ Ảnh gốc', '↺ Original');
  const sliderLabelHtml = bilingualHtml('Độ mạnh tách nền', 'Cutout strength');

  container.innerHTML = `
    <div class="space-y-2 rounded-xl border border-rule bg-paper/90 p-2.5">
      <div class="flex flex-wrap items-center gap-2">
        <button type="button" data-bg-cut class="cps-btn min-h-11 flex-1 justify-center px-3 py-2 text-xs font-semibold" title="Tách nền trắng, một màu hoặc nền tối ngay trên máy / Remove solid or dark background on your device"></button>
        <button type="button" data-bg-orig class="cps-btn hidden min-h-11 flex-1 justify-center px-3 py-2 text-xs font-semibold"></button>
      </div>
      <div data-bg-slider-wrap class="hidden">
        <label class="block text-xs font-medium" title="Nhấp đúp để trả về mặc định (${OWN_BG_DEFAULT_THRESHOLD}) / Double-click to reset (${OWN_BG_DEFAULT_THRESHOLD})">
          <span class="flex items-center justify-between gap-2">
            <span data-bg-slider-label></span>
            <output data-bg-out class="tabular-nums text-muted">${OWN_BG_DEFAULT_THRESHOLD}</output>
          </span>
          <input data-bg-range type="range" min="0" max="100" step="1" value="${OWN_BG_DEFAULT_THRESHOLD}" aria-label="Độ mạnh tách nền / Cutout strength" class="cps-range min-h-11" />
        </label>
        <p class="text-[11px] leading-snug text-muted">${bilingualHtml('Mất một phần hình: kéo sang trái. Còn sót nền: kéo sang phải.', 'Part of the picture gone: drag left. Background left over: drag right.')}</p>
      </div>
      <p data-bg-note role="status" class="hidden rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-2 text-xs leading-snug text-ink"></p>
    </div>`;

  const cutBtn = container.querySelector<HTMLButtonElement>('[data-bg-cut]')!;
  const origBtn = container.querySelector<HTMLButtonElement>('[data-bg-orig]')!;
  const sliderWrap = container.querySelector<HTMLElement>('[data-bg-slider-wrap]')!;
  const sliderLabel = container.querySelector<HTMLElement>('[data-bg-slider-label]')!;
  const rangeInput = container.querySelector<HTMLInputElement>('[data-bg-range]')!;
  const outEl = container.querySelector<HTMLOutputElement>('[data-bg-out]')!;
  const noteEl = container.querySelector<HTMLElement>('[data-bg-note]')!;

  cutBtn.innerHTML = idleCutHtml;
  origBtn.innerHTML = origHtml;
  sliderLabel.innerHTML = sliderLabelHtml;

  let currentCode: string | null = null;
  let busy = false;
  let disposed = false;
  let runSeq = 0;
  let activeAbort: AbortController | null = null;
  let debounceTimer = 0;
  let lastStartedThreshold: number | null = null;

  function cancelPending() {
    window.clearTimeout(debounceTimer);
    debounceTimer = 0;
    activeAbort?.abort();
    activeAbort = null;
    runSeq += 1;
    busy = false;
  }

  function sync() {
    const own = currentCode ? library.getOwn(currentCode) : undefined;
    const show = !disposed && options.isEnabled() && Boolean(own) && !own!.alreadyTransparent;
    container.classList.toggle('hidden', !show);
    if (!show || !own) return;

    const activeCutout = own.bgRemoved;
    cutBtn.classList.toggle('is-active', activeCutout);
    cutBtn.setAttribute('aria-pressed', String(activeCutout));
    cutBtn.setAttribute('aria-busy', String(busy));
    cutBtn.disabled = busy;
    const nextCutHtml = busy ? busyCutHtml : idleCutHtml;
    if (cutBtn.innerHTML !== nextCutHtml) cutBtn.innerHTML = nextCutHtml;

    origBtn.classList.toggle('hidden', !activeCutout && !busy);
    sliderWrap.classList.toggle('hidden', !activeCutout);
    if (activeCutout && !debounceTimer && !busy) {
      const val = String(own.bgThreshold);
      if (rangeInput.value !== val) rangeInput.value = val;
      outEl.textContent = val;
    }

    if (own.bgNotice) {
      const html = `ℹ️ ${bilingualHtml(own.bgNotice.vi, own.bgNotice.en)}`;
      if (noteEl.innerHTML !== html) noteEl.innerHTML = html;
      noteEl.classList.remove('hidden');
    } else {
      noteEl.classList.add('hidden');
      noteEl.textContent = '';
    }
  }

  async function runCutout(code: string, threshold?: number) {
    if (disposed || !options.isEnabled() || code !== currentCode) return;
    window.clearTimeout(debounceTimer);
    debounceTimer = 0;
    activeAbort?.abort();
    const ac = new AbortController();
    activeAbort = ac;
    const seq = ++runSeq;
    lastStartedThreshold = threshold ?? null;
    busy = true;
    sync();

    const res = await library.removeOwnBg(code, threshold, ac.signal);
    if (disposed || seq !== runSeq || code !== currentCode || res.aborted) return;

    activeAbort = null;
    busy = false;
    if (res.picture) {
      if (res.alreadyTransparent) {
        options.onUpdated(res.picture);
        options.onToast?.('Ảnh đã có nền trong suốt sẵn nên không cần tách nền.', 'This picture already has a transparent background.');
      } else if (res.ok) {
        options.onUpdated(res.picture);
      }
    }
    sync();
  }

  cutBtn.addEventListener('click', () => {
    if (!currentCode || busy || !options.isEnabled()) return;
    const own = library.getOwn(currentCode);
    if (!own || own.alreadyTransparent) return;
    if (own.bgRemoved) return;
    if (options.track !== false) trackHabit('studio_pick', 'own-bg-remove', 'Tách nền ảnh riêng');
    void runCutout(currentCode);
  });

  origBtn.addEventListener('click', () => {
    if (!currentCode) return;
    cancelPending();
    lastStartedThreshold = null;
    const restored = library.restoreOwnOriginal(currentCode);
    if (restored) options.onUpdated(restored);
    sync();
  });

  rangeInput.addEventListener('input', () => {
    const val = Number(rangeInput.value);
    outEl.textContent = String(val);
    if (!currentCode || !options.isEnabled()) return;
    window.clearTimeout(debounceTimer);
    activeAbort?.abort();
    const code = currentCode;
    debounceTimer = window.setTimeout(() => {
      debounceTimer = 0;
      void runCutout(code, val);
    }, 90);
  });

  rangeInput.addEventListener('change', () => {
    const val = Number(rangeInput.value);
    outEl.textContent = String(val);
    if (!currentCode || !options.isEnabled()) return;
    const own = library.getOwn(currentCode);
    if (!own || own.alreadyTransparent) return;
    window.clearTimeout(debounceTimer);
    debounceTimer = 0;
    if (busy && lastStartedThreshold === val) return;
    if (!busy && own.bgRemoved && own.bgThreshold === val) return;
    void runCutout(currentCode, val);
  });

  bindSliderDoubleClickReset(rangeInput, () => OWN_BG_DEFAULT_THRESHOLD, {
    labelVi: 'Độ mạnh tách nền',
    labelEn: 'Cutout strength',
  });

  return {
    setTarget(code: string | null) {
      if (code === currentCode) {
        sync();
        return;
      }
      cancelPending();
      currentCode = code;
      lastStartedThreshold = null;
      const own = currentCode ? library.getOwn(currentCode) : undefined;
      const val = String(own?.bgThreshold ?? OWN_BG_DEFAULT_THRESHOLD);
      rangeInput.value = val;
      outEl.textContent = val;
      sync();
    },
    sync,
    dispose() {
      disposed = true;
      cancelPending();
      container.classList.add('hidden');
      container.replaceChildren();
    },
  };
}
