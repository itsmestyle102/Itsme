/**
 * Staff & Admin 4K print design exporter & library uploader.
 * Invisible to customers (mounts nothing when designerToken() is empty).
 * Never imports utils/admin-*.
 */
import { SITE_CONFIG } from '../config/site';
import { ALL_STYLES } from '../data/styles';
import { formatVietnameseInlineHtml } from './readable-copy';

const ADMIN_TOKEN_KEY = 'itsme-admin-token-v1';
const QL_TOKEN_KEY = 'itsme-ql-token-v1';
const TARGET_4K_SIDE = 4096;
const WEB_TARGET_SIDE = 1600;
const WEB_PNG_FALLBACK_SIDE = 1200;
const WEB_MAX_BYTES = Math.floor(1.4 * 1024 * 1024);
const PREVIEW_MAX_SIDE = 720;
/** Server refuses a 4K copy above 15 MB; photo designs can exceed that at 4096 px. */
const HD_MAX_BYTES = 14 * 1024 * 1024;
const MODAL_STYLE_ID = 'itsme-staff-save-style';
const MODAL_ATTR = 'data-staff-save-modal';
const BTN_ATTR = 'data-staff-save-btn';

export interface StaffPrintLayer {
  image: HTMLImageElement | HTMLCanvasElement | ImageBitmap;
  x: number;
  y: number;
  width: number;
  rotationDeg?: number;
  opacity?: number;
}

function readStorageToken(kind: 'local' | 'session', key: string): string {
  try {
    const store = kind === 'local' ? globalThis.localStorage : globalThis.sessionStorage;
    if (!store) return '';
    return String(store.getItem(key) || '').trim();
  } catch {
    return '';
  }
}

/**
 * Returns the active Admin (`v2.`) or Staff (`/ql`, `stv1.` / `v2.`) session token, or `''` for customers.
 */
export function designerToken(): string {
  const adminLocal = readStorageToken('local', ADMIN_TOKEN_KEY);
  if (adminLocal.startsWith('v2.')) return adminLocal;
  const adminSession = readStorageToken('session', ADMIN_TOKEN_KEY);
  if (adminSession.startsWith('v2.')) return adminSession;
  const qlLocal = readStorageToken('local', QL_TOKEN_KEY);
  if (qlLocal.startsWith('stv1.') || qlLocal.startsWith('v2.')) return qlLocal;
  return '';
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function imageDimensions(img: StaffPrintLayer['image']): [number, number] {
  if ('naturalWidth' in img && typeof img.naturalWidth === 'number') {
    return [img.naturalWidth || img.width || 0, img.naturalHeight || img.height || 0];
  }
  return [img.width || 0, img.height || 0];
}

/**
 * Composites 1 or more print layers onto a transparent 4K canvas (longest side = 4096).
 * World coordinates have +Y pointing UP and `rotationDeg` turning CLOCKWISE.
 */
export function renderDesign4K(layers: ReadonlyArray<StaffPrintLayer>): HTMLCanvasElement {
  interface PreparedLayer {
    image: StaffPrintLayer['image'];
    x: number;
    y: number;
    w: number;
    h: number;
    rad: number;
    opacity: number;
  }

  const prepared: PreparedLayer[] = [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const layer of layers) {
    if (!layer || !layer.image) continue;
    const [iw, ih] = imageDimensions(layer.image);
    const w = Number(layer.width);
    if (iw <= 0 || ih <= 0 || !Number.isFinite(w) || w <= 0) continue;

    const h = (w * ih) / iw;
    const x = Number.isFinite(layer.x) ? layer.x : 0;
    const y = Number.isFinite(layer.y) ? layer.y : 0;
    const deg = Number.isFinite(layer.rotationDeg) ? (layer.rotationDeg as number) : 0;
    const rad = (deg * Math.PI) / 180;
    const opacity = clamp01(Number.isFinite(layer.opacity) ? (layer.opacity as number) : 1);

    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const hw = w / 2;
    const hh = h / 2;

    // Y-up coordinates, clockwise rotation by `rad`:
    // x' = lx * cos(rad) + ly * sin(rad)
    // y' = -lx * sin(rad) + ly * cos(rad)
    const corners: ReadonlyArray<[number, number]> = [
      [-hw, -hh],
      [hw, -hh],
      [hw, hh],
      [-hw, hh],
    ];
    for (const [lx, ly] of corners) {
      const wx = x + lx * cos + ly * sin;
      const wy = y - lx * sin + ly * cos;
      if (wx < minX) minX = wx;
      if (wx > maxX) maxX = wx;
      if (wy < minY) minY = wy;
      if (wy > maxY) maxY = wy;
    }

    prepared.push({ image: layer.image, x, y, w, h, rad, opacity });
  }

  const canvas = document.createElement('canvas');
  if (!prepared.length || !Number.isFinite(minX)) {
    canvas.width = 1;
    canvas.height = 1;
    return canvas;
  }

  const boxW = Math.max(1e-6, maxX - minX);
  const boxH = Math.max(1e-6, maxY - minY);
  const scale = TARGET_4K_SIDE / Math.max(boxW, boxH);
  const outW = boxW >= boxH ? TARGET_4K_SIDE : Math.max(1, Math.round(boxW * scale));
  const outH = boxH >= boxW ? TARGET_4K_SIDE : Math.max(1, Math.round(boxH * scale));

  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.clearRect(0, 0, outW, outH);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const offX = (outW - boxW * scale) / 2;
  const offY = (outH - boxH * scale) / 2;

  for (const item of prepared) {
    const px = (item.x - minX) * scale + offX;
    const py = (maxY - item.y) * scale + offY;
    const drawW = item.w * scale;
    const drawH = item.h * scale;

    ctx.save();
    ctx.globalAlpha = item.opacity;
    ctx.translate(px, py);
    if (item.rad) ctx.rotate(item.rad);
    ctx.drawImage(item.image, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();
  }

  return canvas;
}

function stripDataUrlPrefix(dataUrl: string): string {
  const idx = dataUrl.indexOf('base64,');
  return idx >= 0 ? dataUrl.slice(idx + 7) : dataUrl;
}

function base64ByteLength(b64: string): number {
  const pad = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((b64.length * 3) / 4) - pad);
}

function drawResizedCanvas(source: HTMLCanvasElement, maxSide: number): HTMLCanvasElement {
  const sw = Math.max(1, source.width);
  const sh = Math.max(1, source.height);
  const ratio = Math.min(1, maxSide / Math.max(sw, sh));
  const out = document.createElement('canvas');
  out.width = Math.max(1, Math.round(sw * ratio));
  out.height = Math.max(1, Math.round(sh * ratio));
  const ctx = out.getContext('2d')!;
  ctx.clearRect(0, 0, out.width, out.height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, out.width, out.height);
  return out;
}

/** Full 4K PNG, or the largest smaller PNG the server accepts. */
function encodeHdPrintBase64(source: HTMLCanvasElement): string {
  let b64 = stripDataUrlPrefix(source.toDataURL('image/png'));
  for (const side of [3200, 2560, 2048, 1600]) {
    if (base64ByteLength(b64) <= HD_MAX_BYTES) break;
    const tmp = drawResizedCanvas(source, side);
    b64 = stripDataUrlPrefix(tmp.toDataURL('image/png'));
    tmp.width = 0;
    tmp.height = 0;
  }
  return b64;
}

function encodeWebPrintBase64(source: HTMLCanvasElement): string {
  // Primary path: WebP max 1600 quality 0.9
  const probeCanvas = drawResizedCanvas(source, WEB_TARGET_SIDE);
  let supportsWebp = false;
  let webpUrl = '';
  try {
    webpUrl = probeCanvas.toDataURL('image/webp', 0.9);
    supportsWebp = webpUrl.startsWith('data:image/webp;base64,');
  } finally {
    probeCanvas.width = 0;
    probeCanvas.height = 0;
  }

  if (supportsWebp) {
    let b64 = stripDataUrlPrefix(webpUrl);
    if (base64ByteLength(b64) <= WEB_MAX_BYTES) return b64;

    const webpSteps: ReadonlyArray<[number, number]> = [
      [1600, 0.82],
      [1400, 0.82],
      [1200, 0.8],
      [1000, 0.78],
      [850, 0.75],
      [720, 0.72],
      [600, 0.68],
      [480, 0.65],
    ];
    for (const [side, quality] of webpSteps) {
      const tmp = drawResizedCanvas(source, side);
      try {
        b64 = stripDataUrlPrefix(tmp.toDataURL('image/webp', quality));
        if (base64ByteLength(b64) <= WEB_MAX_BYTES) return b64;
      } finally {
        tmp.width = 0;
        tmp.height = 0;
      }
    }
    return b64;
  }

  // Fallback when browser cannot encode WebP: PNG starting at 1200 and shrinking if > 1.4 MB
  const pngSteps = [WEB_PNG_FALLBACK_SIDE, 1000, 850, 720, 600, 480, 360];
  let pngB64 = '';
  for (const side of pngSteps) {
    const tmp = drawResizedCanvas(source, side);
    try {
      pngB64 = stripDataUrlPrefix(tmp.toDataURL('image/png'));
      if (base64ByteLength(pngB64) <= WEB_MAX_BYTES) return pngB64;
    } finally {
      tmp.width = 0;
      tmp.height = 0;
    }
  }
  return pngB64;
}

function sanitizePngFileName(rawName: string): string {
  const clean = String(rawName || '')
    .normalize('NFC')
    .replace(/[\\/:*?"<>|\x00-\x1f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const base = clean || 'hinh-in-4k';
  return /\.png$/i.test(base) ? base : `${base}.png`;
}

function downloadCanvasPng4K(canvas: HTMLCanvasElement, fileName: string): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const trigger = (href: string, revoke: boolean) => {
      const a = document.createElement('a');
      a.href = href;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      if (revoke) window.setTimeout(() => URL.revokeObjectURL(href), 10_000);
      resolve();
    };

    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob((blob) => {
        if (blob) {
          trigger(URL.createObjectURL(blob), true);
          return;
        }
        try {
          trigger(canvas.toDataURL('image/png'), false);
        } catch (err) {
          reject(err);
        }
      }, 'image/png');
      return;
    }
    try {
      trigger(canvas.toDataURL('image/png'), false);
    } catch (err) {
      reject(err);
    }
  });
}

interface StaffUploadResponse {
  ok?: boolean;
  code?: string;
  suggested?: string;
  conflict?: boolean;
  hdSaved?: boolean;
  authError?: boolean;
  error?: string;
}

async function postStaffUpload(
  token: string,
  data: Record<string, unknown>,
): Promise<StaffUploadResponse> {
  const resp = await fetch(SITE_CONFIG.googleSheetWebhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'staffUploadPrint',
      token,
      data,
    }),
  });
  const text = await resp.text();
  let parsed: StaffUploadResponse | null = null;
  try {
    parsed = JSON.parse(text) as StaffUploadResponse;
  } catch {
    parsed = null;
  }
  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Máy chủ phản hồi không hợp lệ, vui lòng thử lại.' };
  }
  return parsed;
}

function ensureStaffSaveStyles(): void {
  if (typeof document === 'undefined' || document.getElementById(MODAL_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = MODAL_STYLE_ID;
  style.textContent = `
.itsme-sps-backdrop {
  position: fixed;
  inset: 0;
  z-index: 200;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0.6rem;
  background: rgba(15, 23, 42, 0.68);
  backdrop-filter: blur(3px);
}
.itsme-sps-dialog {
  box-sizing: border-box;
  width: 100%;
  max-width: 26rem;
  max-height: 90vh;
  overflow-y: auto;
  overflow-x: hidden;
  border-radius: 1rem;
  border: 1px solid var(--color-rule, #cbd5e1);
  background-color: var(--color-paper, #ffffff);
  color: var(--color-ink, #0f172a);
  padding: 0.9rem;
  box-shadow: 0 24px 48px rgba(0, 0, 0, 0.35);
}
.itsme-sps-dialog *, .itsme-sps-dialog *::before, .itsme-sps-dialog *::after {
  box-sizing: border-box;
}
.itsme-sps-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 0.65rem;
}
.itsme-sps-title {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 700;
  line-height: 1.3;
}
.itsme-sps-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.5rem;
  height: 2.5rem;
  flex-shrink: 0;
  cursor: pointer;
  border-radius: 0.7rem;
  border: 1px solid var(--color-rule, #cbd5e1);
  background: var(--color-paper-2, #f8fafc);
  color: var(--color-ink, #0f172a);
  font-size: 1.15rem;
  font-weight: 700;
  line-height: 1;
}
.itsme-sps-close:hover {
  border-color: var(--color-accent, #10b981);
}
.itsme-sps-preview {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 12.5rem;
  border-radius: 0.75rem;
  border: 1px solid var(--color-rule, #cbd5e1);
  padding: 0.5rem;
  background: repeating-conic-gradient(#b3bac4 0% 25%, #c9ced6 0% 50%) 0 0 / 16px 16px;
  overflow: hidden;
}
.itsme-sps-preview img {
  max-width: 100%;
  max-height: 100%;
  width: auto;
  height: auto;
  object-fit: contain;
  display: block;
}
.itsme-sps-dim {
  position: absolute;
  right: 0.45rem;
  bottom: 0.45rem;
  border-radius: 0.45rem;
  background: rgba(15, 23, 42, 0.75);
  color: #f8fafc;
  padding: 0.15rem 0.45rem;
  font-size: 0.68rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.itsme-sps-note {
  margin: 0.4rem 0 0;
  font-size: 0.72rem;
  line-height: 1.4;
  color: var(--color-muted, #64748b);
}
.itsme-sps-field {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  margin-top: 0.7rem;
}
.itsme-sps-label {
  font-size: 0.78rem;
  font-weight: 600;
  line-height: 1.3;
}
.itsme-sps-input, .itsme-sps-select {
  width: 100%;
  min-width: 0;
  min-height: 2.75rem;
  border-radius: 0.7rem;
  border: 1px solid var(--color-rule, #cbd5e1);
  background-color: var(--color-paper-2, #f8fafc);
  color: var(--color-ink, #0f172a);
  padding: 0.5rem 0.7rem;
  font-size: 0.95rem;
}
.itsme-sps-input:focus, .itsme-sps-select:focus {
  border-color: var(--color-accent, #10b981);
  outline: none;
}
.itsme-sps-actions {
  display: grid;
  grid-template-columns: 1fr;
  gap: 0.5rem;
  margin-top: 0.85rem;
}
@media (min-width: 420px) {
  .itsme-sps-actions {
    grid-template-columns: 1fr 1fr;
  }
}
.itsme-sps-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  min-height: 2.75rem;
  width: 100%;
  cursor: pointer;
  border-radius: 0.75rem;
  border: 1px solid var(--color-rule, #cbd5e1);
  background-color: var(--color-paper-2, #f8fafc);
  color: var(--color-ink, #0f172a);
  padding: 0.55rem 0.75rem;
  font-size: 0.82rem;
  font-weight: 700;
  line-height: 1.25;
  text-align: center;
}
.itsme-sps-btn:hover:not(:disabled) {
  border-color: var(--color-accent, #10b981);
}
.itsme-sps-btn.is-primary {
  border-color: var(--color-accent, #10b981);
  background-color: var(--color-accent, #10b981);
  color: var(--color-on-accent, #ffffff);
}
.itsme-sps-btn:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}
.itsme-sps-status {
  margin: 0.65rem 0 0;
  min-height: 1.25rem;
  font-size: 0.78rem;
  font-weight: 600;
  line-height: 1.4;
  color: var(--color-muted, #64748b);
}
.itsme-sps-status[data-tone='ok'] {
  color: #15803d;
}
.itsme-sps-status[data-tone='warn'] {
  color: #b45309;
}
.itsme-sps-status[data-tone='err'] {
  color: #dc2626;
}
`;
  document.head.appendChild(style);
}

let activeModalClose: (() => void) | null = null;

function openStaffSaveModal(canvas: HTMLCanvasElement): void {
  activeModalClose?.();
  ensureStaffSaveStyles();

  let closed = false;
  let busy = false;
  let uploaded = false;
  let userEditedName = false;

  const backdrop = document.createElement('div');
  backdrop.className = 'itsme-sps-backdrop z-[200]';
  backdrop.setAttribute(MODAL_ATTR, '1');
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');
  backdrop.setAttribute('aria-label', 'Lưu hình in 4K');

  const dialog = document.createElement('div');
  dialog.className = 'itsme-sps-dialog max-h-[90vh]';

  // Header
  const head = document.createElement('div');
  head.className = 'itsme-sps-head';
  const title = document.createElement('h3');
  title.className = 'itsme-sps-title';
  title.innerHTML = formatVietnameseInlineHtml('💾 Lưu hình in 4K');
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'itsme-sps-close';
  closeBtn.setAttribute('aria-label', 'Đóng');
  closeBtn.textContent = '×';
  head.append(title, closeBtn);

  // Checkerboard preview (scaled down for fast display; 4K canvas kept intact)
  const previewBox = document.createElement('div');
  previewBox.className = 'itsme-sps-preview';
  const previewImg = document.createElement('img');
  previewImg.alt = 'Xem trước hình in 4K';
  const thumbCanvas = drawResizedCanvas(canvas, PREVIEW_MAX_SIDE);
  try {
    previewImg.src = thumbCanvas.toDataURL('image/png');
  } finally {
    thumbCanvas.width = 0;
    thumbCanvas.height = 0;
  }
  const dimBadge = document.createElement('span');
  dimBadge.className = 'itsme-sps-dim';
  dimBadge.textContent = `${canvas.width} × ${canvas.height} px`;
  previewBox.append(previewImg, dimBadge);

  const previewNote = document.createElement('p');
  previewNote.className = 'itsme-sps-note';
  previewNote.innerHTML = formatVietnameseInlineHtml(
    'Chữ và hình kho miễn phí dùng bản 4K thật. Ảnh gốc nhỏ chỉ được phóng lớn, không nét hơn.',
  );

  // Name input (required)
  const nameField = document.createElement('div');
  nameField.className = 'itsme-sps-field';
  const nameLabel = document.createElement('label');
  nameLabel.className = 'itsme-sps-label';
  const nameId = `itsme-sps-name-${Math.random().toString(36).slice(2, 7)}`;
  nameLabel.htmlFor = nameId;
  nameLabel.innerHTML = formatVietnameseInlineHtml('Tên hình in (bắt buộc)');
  const nameInput = document.createElement('input');
  nameInput.id = nameId;
  nameInput.type = 'text';
  nameInput.required = true;
  nameInput.autocomplete = 'off';
  nameInput.className = 'itsme-sps-input';
  nameInput.placeholder = 'Đang lấy tên gợi ý…';
  nameInput.addEventListener('input', () => {
    userEditedName = true;
  });
  nameField.append(nameLabel, nameInput);

  // Category select (ALL_STYLES: value=en, label=vi, default Unisex)
  const catField = document.createElement('div');
  catField.className = 'itsme-sps-field';
  const catLabel = document.createElement('label');
  catLabel.className = 'itsme-sps-label';
  const catId = `itsme-sps-cat-${Math.random().toString(36).slice(2, 7)}`;
  catLabel.htmlFor = catId;
  catLabel.innerHTML = formatVietnameseInlineHtml('Phân loại');
  const catSelect = document.createElement('select');
  catSelect.id = catId;
  catSelect.className = 'itsme-sps-select';
  for (const style of ALL_STYLES) {
    catSelect.add(new Option(style.vi, style.en));
  }
  catSelect.value = 'Unisex';
  catField.append(catLabel, catSelect);

  // Actions
  const actions = document.createElement('div');
  actions.className = 'itsme-sps-actions';
  const downloadBtn = document.createElement('button');
  downloadBtn.type = 'button';
  downloadBtn.className = 'itsme-sps-btn';
  downloadBtn.innerHTML = formatVietnameseInlineHtml('⬇️ Tải về máy');

  const uploadBtn = document.createElement('button');
  uploadBtn.type = 'button';
  uploadBtn.className = 'itsme-sps-btn is-primary';
  uploadBtn.innerHTML = formatVietnameseInlineHtml('⬆️ Đưa vào kho hình in');
  actions.append(downloadBtn, uploadBtn);

  // Single status line
  const statusEl = document.createElement('p');
  statusEl.className = 'itsme-sps-status';
  statusEl.setAttribute('role', 'status');
  statusEl.setAttribute('aria-live', 'polite');

  const setStatus = (msg: string, tone: '' | 'ok' | 'warn' | 'err' = '') => {
    statusEl.dataset.tone = tone;
    statusEl.innerHTML = msg ? formatVietnameseInlineHtml(msg) : '';
  };

  const syncButtons = () => {
    downloadBtn.disabled = busy;
    uploadBtn.disabled = busy || uploaded;
    nameInput.disabled = busy;
    catSelect.disabled = busy;
  };

  const cleanup = () => {
    if (closed) return;
    closed = true;
    if (activeModalClose === cleanup) activeModalClose = null;
    window.removeEventListener('keydown', onEsc, true);
    document.removeEventListener('astro:before-swap', cleanup);
    backdrop.remove();
    canvas.width = 0;
    canvas.height = 0;
  };
  activeModalClose = cleanup;

  const onEsc = (ev: KeyboardEvent) => {
    if (ev.key !== 'Escape' || ev.isComposing) return;
    ev.preventDefault();
    ev.stopPropagation();
    ev.stopImmediatePropagation();
    cleanup();
  };

  closeBtn.addEventListener('click', cleanup);
  backdrop.addEventListener('click', (ev) => {
    if (ev.target === backdrop && !busy) cleanup();
  });
  window.addEventListener('keydown', onEsc, true);
  document.addEventListener('astro:before-swap', cleanup, { once: true });

  downloadBtn.addEventListener('click', async () => {
    if (busy || closed) return;
    const rawName = nameInput.value.trim();
    if (!rawName) {
      setStatus('Vui lòng nhập tên hình in trước khi tải về máy.', 'warn');
      nameInput.focus();
      return;
    }
    busy = true;
    syncButtons();
    setStatus('⏳ Đang tạo file PNG 4K…');
    try {
      const fileName = sanitizePngFileName(rawName);
      await downloadCanvasPng4K(canvas, fileName);
      if (!closed) setStatus(`✅ Đã tải về máy: ${fileName}`, 'ok');
    } catch {
      if (!closed) setStatus('Không tạo được file ảnh 4K, vui lòng thử lại.', 'err');
    } finally {
      busy = false;
      if (!closed) syncButtons();
    }
  });

  uploadBtn.addEventListener('click', async () => {
    if (busy || uploaded || closed) return;
    const rawCode = nameInput.value.trim();
    if (!rawCode) {
      setStatus('Vui lòng nhập tên hình in trước khi đưa vào kho.', 'warn');
      nameInput.focus();
      return;
    }
    const token = designerToken();
    if (!token) {
      setStatus('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại ở /ql hoặc /admin.', 'err');
      return;
    }

    busy = true;
    syncButtons();
    setStatus('⏳ Đang nén ảnh và gửi lên kho hình in…');
    try {
      // Yield one frame so the disabled state & status line paint before heavy PNG encoding
      await new Promise<void>((r) => requestAnimationFrame(() => r()));
      if (closed) return;

      const hdBase64 = encodeHdPrintBase64(canvas);
      const base64 = encodeWebPrintBase64(canvas);
      const res = await postStaffUpload(token, {
        code: rawCode,
        checkOnly: false,
        category: catSelect.value || 'Unisex',
        base64,
        hdBase64,
      });
      if (closed) return;

      if (res.authError) {
        setStatus('Phiên đăng nhập đã hết hạn — vui lòng đăng nhập lại ở /ql hoặc /admin rồi thử lại.', 'err');
        return;
      }
      if (res.conflict) {
        if (res.suggested) nameInput.value = res.suggested;
        setStatus('Tên đã có, đã gợi ý tên khác, bấm lại', 'warn');
        nameInput.focus();
        return;
      }
      if (res.ok) {
        uploaded = true;
        const savedCode = res.code || rawCode;
        if (res.hdSaved === false) {
          setStatus(`✅ Đã vào kho hình in: ${savedCode}. Bản 4K chưa lưu được trên kho, bạn bấm "Tải về máy" để giữ.`, 'warn');
        } else {
          setStatus(`✅ Đã vào kho hình in: ${savedCode}`, 'ok');
        }
        return;
      }
      setStatus(res.error || 'Chưa đưa được vào kho hình in, vui lòng thử lại.', 'err');
    } catch {
      if (!closed) setStatus('Không kết nối được máy chủ, vui lòng thử lại.', 'err');
    } finally {
      busy = false;
      if (!closed) syncButtons();
    }
  });

  dialog.append(head, previewBox, previewNote, nameField, catField, actions, statusEl);
  backdrop.append(dialog);
  document.body.appendChild(backdrop);

  // Fetch server-suggested next free print code in background
  const initToken = designerToken();
  if (initToken) {
    void postStaffUpload(initToken, { code: '', checkOnly: true })
      .then((res) => {
        if (closed) return;
        nameInput.placeholder = res.suggested || 'PRINT-501';
        if (res.authError) {
          setStatus('Phiên đăng nhập đã hết hạn — vui lòng đăng nhập lại ở /ql hoặc /admin.', 'err');
          return;
        }
        if (res.suggested && !userEditedName && !nameInput.value.trim()) {
          nameInput.value = res.suggested;
        }
      })
      .catch(() => {
        if (!closed) nameInput.placeholder = 'PRINT-501';
      });
  } else {
    nameInput.placeholder = 'PRINT-501';
  }
}

/**
 * Mounts the staff-only "💾 Lưu hình in 4K" button inside `container`.
 * Does nothing when `designerToken()` is empty (customers see zero changes) and prevents duplicate mounts.
 */
export function mountStaffSave(
  container: HTMLElement | null | undefined,
  build: () => Promise<HTMLCanvasElement | null>,
): void {
  if (!container || !designerToken()) return;
  if (container.querySelector(`[${BTN_ATTR}]`)) return;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.setAttribute(BTN_ATTR, '1');
  btn.className =
    'cps-btn min-h-11 min-w-0 flex-[1_1_10rem] justify-center border-emerald-500/70 px-3 py-2 text-center text-xs font-semibold';
  const idleHtml = formatVietnameseInlineHtml('💾 Lưu hình in 4K');
  const busyHtml = formatVietnameseInlineHtml('⏳ Đang chuẩn bị 4K…');
  btn.innerHTML = idleHtml;

  let building = false;
  btn.addEventListener('click', async () => {
    if (building) return;
    building = true;
    btn.disabled = true;
    btn.innerHTML = busyHtml;
    try {
      const canvas = await build();
      if (canvas) openStaffSaveModal(canvas);
    } catch {
      (window as any).__ITSME_SHOW_TOAST__?.('Không xuất được hình in 4K, vui lòng thử lại.');
    } finally {
      building = false;
      btn.disabled = false;
      btn.innerHTML = idleHtml;
    }
  });

  container.appendChild(btn);
}
