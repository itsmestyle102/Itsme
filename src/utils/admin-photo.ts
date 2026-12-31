import { SITE_CONFIG } from '../config/site';
import { attachSafeCdnFailover, mirrorToCloudinary } from './cdn-failover';
import { sanitizeDesignMoves, sanitizeHiddenDesigns } from './design-display';
import { normalizePinCode } from './pins';
import { normalizePrintCode } from './print-code.mjs';
import { getPrintImageCandidates } from './prints';
import { clearSecret, maskedClass, secretValue, setupSecret } from './pw-field';
import { isSubPicCode } from './sub-pics.mjs';
import { normalizeDesignCode } from './url';

export const ADMIN_TOKEN_KEY = 'itsme-admin-token-v1';
export const ADMIN_EMAIL_KEY = 'itsme-admin-email-v1';
export const ADMIN_MEDIA_OVERRIDES_KEY = 'itsme-admin-media-overrides-v1';
export const ADMIN_STATE_CACHE_KEY = 'itsme-admin-state-cache-v1';
export const PENDING_DELETE_UNDO_KEY = 'itsme-pending-delete-undo-v1';

const MAX_DIM = 1200;
const MAX_UPLOAD_BYTES = 1_650_000;
const UNDO_DURATION_MS = 10_000;

export interface EncodedReplacePhoto {
  base64: string;
  mimeType: string;
  kb: number;
  hasBackground: boolean;
}

export interface ReplacePhotoResult {
  code: string;
  overrideUrl: string;
  hasBackground: boolean;
  r2Updated: boolean;
  edgePublished: boolean;
  kb: number;
}

export interface DisplayMutationResult {
  code: string;
  hiddenDesigns: string[];
  designMoves: ReturnType<typeof sanitizeDesignMoves>;
  customPrintStudio?: any;
  edgePublished: boolean;
}

const displayQueues = new Map<string, Promise<unknown>>();
let displayUnlockTimer: number | null = null;
let undoToastTimer: number | null = null;

/** Trả về nhãn gọn để hiện trên thông báo (vd: ITSME-051 -> 051, PRINT-015 -> PRINT-015). */
export function shortDesignLabel(raw: string): string {
  const printCode = normalizePrintCode(raw);
  if (printCode) return printCode;
  const norm = normalizeDesignCode(raw);
  if (!norm) return String(raw || '').trim();
  return norm.replace(/^ITSME-/i, '') || norm;
}

/** Chỉ áp dụng cho mẫu áo chính — loại trừ hình in 2D (C1/PRINT-*) và ảnh phụ (-P1). */
export function isEligibleShirtCode(raw: unknown): boolean {
  const s = String(raw ?? '').trim();
  if (!s) return false;
  if (normalizePrintCode(s)) return false;
  if (isSubPicCode(s)) return false;
  const norm = normalizeDesignCode(s);
  if (!norm || norm.startsWith('PRINT-') || isSubPicCode(norm)) return false;
  return true;
}

export function getAdminToken(): string {
  try {
    return localStorage.getItem(ADMIN_TOKEN_KEY) || sessionStorage.getItem(ADMIN_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function isAdminSessionActive(): boolean {
  const api = (window as any).__ITSME_ADMIN_DISPLAY__;
  if (typeof api?.getAdminHeartSession === 'function') {
    return Boolean(api.getAdminHeartSession().active);
  }
  return Boolean(getAdminToken());
}

function showSiteToast(msg: string) {
  if (typeof (window as any).__ITSME_SHOW_TOAST__ === 'function') {
    (window as any).__ITSME_SHOW_TOAST__(msg);
  }
}

function readSiteConfig(): Record<string, any> {
  const live = (window as any).__ITSME_LIVE_CONFIG__;
  if (live && typeof live === 'object') return live;
  try {
    const raw = localStorage.getItem(SITE_CONFIG.cacheKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {}
  return {};
}

function clearStaleSiteCaches() {
  try {
    localStorage.removeItem('itsme-site-config-v3');
    localStorage.removeItem('itsme-site-config-v4');
    localStorage.removeItem('itsme-site-config-v5');
    sessionStorage.removeItem('itsme-last-gas-sync-at');
    sessionStorage.removeItem(ADMIN_STATE_CACHE_KEY);
  } catch {}
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Không đọc được file ảnh đã chọn.'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const im = new Image();
    im.onload = () => {
      if (im.naturalWidth > 0) resolve(im);
      else reject(new Error('File ảnh bị trống hoặc không hợp lệ.'));
    };
    im.onerror = () => reject(new Error('Không mở được file ảnh này.'));
    im.src = src;
  });
}

function detectCanvasHasBackground(ctx: CanvasRenderingContext2D, w: number, h: number): boolean {
  try {
    const { data } = ctx.getImageData(0, 0, w, h);
    let transparentCount = 0;
    // Quét bước 4 pixel (~0.5ms ở 1200px): ảnh tách nền luôn có nhiều pixel alpha <= 245
    for (let i = 3; i < data.length; i += 16) {
      if (data[i] <= 245) {
        transparentCount += 1;
        if (transparentCount >= 16) return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

function encodeCanvasUnderLimit(canvas: HTMLCanvasElement): { base64: string; mimeType: string; bytes: number } | null {
  const tryEncode = (target: HTMLCanvasElement, mime: string, q?: number) => {
    try {
      const url = q !== undefined ? target.toDataURL(mime, q) : target.toDataURL(mime);
      const m = url.match(/^data:([^;]+);base64,(.+)$/);
      if (!m || !m[2]) return null;
      return { mimeType: m[1], base64: m[2], bytes: Math.floor((m[2].length * 3) / 4) };
    } catch {
      return null;
    }
  };

  for (const q of [0.9, 0.84, 0.76]) {
    const res = tryEncode(canvas, 'image/webp', q);
    if (res && res.mimeType === 'image/webp' && res.bytes <= MAX_UPLOAD_BYTES) {
      return res;
    }
  }

  const pngFull = tryEncode(canvas, 'image/png');
  if (pngFull && pngFull.bytes <= MAX_UPLOAD_BYTES) return pngFull;

  const scale = Math.min(1, 900 / Math.max(canvas.width, canvas.height));
  const small = document.createElement('canvas');
  small.width = Math.max(1, Math.round(canvas.width * scale));
  small.height = Math.max(1, Math.round(canvas.height * scale));
  const sCtx = small.getContext('2d');
  if (!sCtx) return pngFull;
  sCtx.clearRect(0, 0, small.width, small.height);
  sCtx.drawImage(canvas, 0, 0, small.width, small.height);
  return tryEncode(small, 'image/webp', 0.84) || tryEncode(small, 'image/png') || pngFull;
}

/** Nén ảnh (tối đa 1200px, WebP gọn dưới ngưỡng GAS) và kiểm tra ảnh còn nền hay đã tách nền. */
export async function compressPhotoForReplace(file: File): Promise<EncodedReplacePhoto> {
  const dataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(dataUrl);
  const natW = img.naturalWidth || 800;
  const natH = img.naturalHeight || 800;
  const scale = Math.min(1, MAX_DIM / Math.max(natW, natH));
  const w = Math.max(1, Math.round(natW * scale));
  const h = Math.max(1, Math.round(natH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Trình duyệt không hỗ trợ xử lý ảnh.');
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);

  const hasBackground = detectCanvasHasBackground(ctx, w, h);

  // Giữ nguyên file gốc Canva nếu đã là WebP/PNG gọn và không vượt kích thước 1200px
  const isCleanOriginal =
    (file.type === 'image/webp' || file.type === 'image/png' || /\.(webp|png)$/i.test(file.name)) &&
    file.size <= 1_500_000 &&
    natW <= MAX_DIM &&
    natH <= MAX_DIM;
  if (isCleanOriginal) {
    const rawB64 = dataUrl.split(',')[1] || '';
    const rawMime = file.type || (/\.png$/i.test(file.name) ? 'image/png' : 'image/webp');
    if (rawB64) {
      return {
        base64: rawB64,
        mimeType: rawMime,
        kb: Math.max(1, Math.round(file.size / 1024)),
        hasBackground,
      };
    }
  }

  const encoded = encodeCanvasUnderLimit(canvas);
  if (!encoded || !encoded.base64) {
    throw new Error('Không nén được ảnh — vui lòng chọn file ảnh khác.');
  }
  return {
    base64: encoded.base64,
    mimeType: encoded.mimeType,
    kb: Math.max(1, Math.round(encoded.bytes / 1024)),
    hasBackground,
  };
}

/** Hộp đăng nhập lại gọn nhẹ ngay tại chỗ khi phiên Admin hết hạn — giữ nguyên file ảnh đang chọn. */
function promptAdminPhotoReauth(reasonText?: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const existing = document.getElementById('itsme-photo-reauth-modal');
    existing?.remove();

    const webhook = SITE_CONFIG.googleSheetWebhookUrl;
    if (!webhook) {
      reject(new Error('Chưa cấu hình đường dẫn máy chủ Admin.'));
      return;
    }

    const overlay = document.createElement('div');
    overlay.id = 'itsme-photo-reauth-modal';
    overlay.setAttribute('data-detail-keep-open', '');
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.className =
      'fixed inset-0 z-[210] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm';

    overlay.innerHTML = `
      <div class="w-full max-w-sm rounded-2xl border border-rule bg-paper p-5 text-ink shadow-2xl space-y-3.5">
        <div class="space-y-1">
          <h3 class="text-sm font-bold text-ink">🔐 Phiên Admin đã hết hạn</h3>
          <p class="text-xs leading-relaxed text-muted">${
            reasonText || 'Nhập lại mật khẩu Admin để tiếp tục — ảnh bạn vừa chọn vẫn được giữ nguyên.'
          }</p>
        </div>
        <form data-reauth-form class="space-y-3">
          <input
            type="text"
            required
            autocomplete="off"
            autocapitalize="none"
            autocorrect="off"
            spellcheck="false"
            data-1p-ignore
            data-lpignore="true"
            data-secret
            placeholder="Mật khẩu Admin..."
            data-reauth-input
            class="w-full rounded-xl border border-rule bg-paper-2 px-3.5 py-2 text-sm text-ink focus:border-accent focus:outline-none ${maskedClass}"
          />
          <p data-reauth-err class="hidden text-xs text-rose-400"></p>
          <div class="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              data-reauth-cancel
              class="cursor-pointer rounded-full border border-rule bg-paper-2 px-3.5 py-1.5 text-xs font-medium text-muted hover:text-ink"
            >
              Hủy
            </button>
            <button
              type="submit"
              data-reauth-submit
              class="cursor-pointer rounded-full bg-accent px-4 py-1.5 text-xs font-bold text-paper shadow hover:opacity-90 disabled:opacity-50"
            >
              Xác nhận &amp; Tiếp tục
            </button>
          </div>
        </form>
      </div>
    `;

    const openDialog = document.querySelector<HTMLDialogElement>('dialog[open]');
    (openDialog || document.body).appendChild(overlay);
    const form = overlay.querySelector<HTMLFormElement>('[data-reauth-form]')!;
    const input = overlay.querySelector<HTMLInputElement>('[data-reauth-input]')!;
    setupSecret(input);
    const errEl = overlay.querySelector<HTMLElement>('[data-reauth-err]')!;
    const cancelBtn = overlay.querySelector<HTMLButtonElement>('[data-reauth-cancel]')!;
    const submitBtn = overlay.querySelector<HTMLButtonElement>('[data-reauth-submit]')!;

    const cleanup = () => {
      clearSecret(input);
      window.removeEventListener('keydown', onKey, true);
      overlay.remove();
    };
    const cancel = () => {
      cleanup();
      const err: any = new Error('Đã hủy đăng nhập lại.');
      err.authCancelled = true;
      reject(err);
    };
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        ev.stopPropagation();
        ev.stopImmediatePropagation();
        cancel();
      }
    };

    window.addEventListener('keydown', onKey, true);
    cancelBtn.addEventListener('click', cancel);
    overlay.addEventListener('click', (ev) => {
      if (ev.target === overlay) cancel();
    });

    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const pw = secretValue(input);
      if (!pw) return;
      errEl.classList.add('hidden');
      submitBtn.disabled = true;
      try {
        const res = await fetch(webhook, {
          method: 'POST',
          redirect: 'follow',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ action: 'adminLogin', password: pw, lightweight: true }),
        });
        const data = await res.json();
        if (!data?.ok || !data.token) {
          throw new Error(data?.error || 'Mật khẩu Admin chưa đúng.');
        }
        try {
          localStorage.setItem(ADMIN_TOKEN_KEY, data.token);
          sessionStorage.setItem(ADMIN_TOKEN_KEY, data.token);
          if (data.adminHeartEmail) localStorage.setItem(ADMIN_EMAIL_KEY, data.adminHeartEmail);
        } catch {}
        window.dispatchEvent(new CustomEvent('itsme:admin-session-changed', { detail: { active: true } }));
        cleanup();
        resolve(String(data.token));
      } catch (e: any) {
        errEl.textContent = e?.message || 'Đăng nhập lại thất bại.';
        errEl.classList.remove('hidden');
      } finally {
        submitBtn.disabled = false;
      }
    });

    window.setTimeout(() => input.focus(), 40);
  });
}

async function callAdminPhotoApi(payload: Record<string, any>, reauthReason?: string): Promise<any> {
  const webhook = SITE_CONFIG.googleSheetWebhookUrl;
  if (!webhook) throw new Error('Chưa cấu hình đường dẫn máy chủ.');

  const postOnce = async (token: string) => {
    const res = await fetch(webhook, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...payload, token }),
    });
    const txt = await res.text();
    try {
      return JSON.parse(txt);
    } catch {
      throw new Error(`Máy chủ trả về dữ liệu không hợp lệ (${res.status}).`);
    }
  };

  let token = getAdminToken();
  if (!token) {
    token = await promptAdminPhotoReauth(reauthReason);
  }

  let data = await postOnce(token);
  if (data?.authError) {
    try {
      localStorage.removeItem(ADMIN_TOKEN_KEY);
      sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    } catch {}
    window.dispatchEvent(new CustomEvent('itsme:admin-session-changed', { detail: { active: false } }));
    const freshToken = await promptAdminPhotoReauth(reauthReason);
    data = await postOnce(freshToken);
  }

  if (!data?.ok) {
    throw new Error(data?.error || 'Máy chủ xử lý thất bại.');
  }
  return data;
}

/** Ghi đè overrideUrl vào mediaMap trên máy & làm mới ảnh đang hiển thị ngay lập tức. */
function persistReplacedPhotoLocally(
  normCode: string,
  overrideUrl: string,
  serverStorage?: any,
  serverUpdatedAt?: string,
) {
  const nowMs = Date.now();
  const nowIso = serverUpdatedAt || new Date().toISOString();

  // 1. Lưu dấu cục bộ 45 phút để Edge cache cũ không bao giờ đè ngược lại ảnh vừa thay
  try {
    const rawOv = localStorage.getItem(ADMIN_MEDIA_OVERRIDES_KEY);
    const ovMap = rawOv ? JSON.parse(rawOv) : {};
    ovMap[normCode] = { o: overrideUrl, savedAt: nowMs };
    localStorage.setItem(ADMIN_MEDIA_OVERRIDES_KEY, JSON.stringify(ovMap));
  } catch {}

  // 2. Cập nhật mediaMap trong cấu hình trên máy (window + localStorage)
  const cfg = readSiteConfig();
  const prevStorage = cfg.storage && typeof cfg.storage === 'object' ? cfg.storage : {};
  const prevMediaMap = prevStorage.mediaMap && typeof prevStorage.mediaMap === 'object' ? prevStorage.mediaMap : {};
  const serverEntry =
    serverStorage?.mediaMap?.[normCode] ||
    serverStorage?.overrideMap?.[normCode] ||
    serverStorage?.compactMap?.[normCode] ||
    {};

  const nextMediaMap: Record<string, any> = {
    ...prevMediaMap,
    ...(serverStorage?.mediaMap && typeof serverStorage.mediaMap === 'object' ? serverStorage.mediaMap : {}),
    ...(serverStorage?.overrideMap && typeof serverStorage.overrideMap === 'object' ? serverStorage.overrideMap : {}),
  };
  nextMediaMap[normCode] = {
    ...(nextMediaMap[normCode] || {}),
    ...(serverEntry && typeof serverEntry === 'object' ? serverEntry : {}),
    o: overrideUrl,
  };

  const nextStorage: Record<string, any> = {
    ...prevStorage,
    ...(serverStorage?.activeProvider ? { activeProvider: serverStorage.activeProvider } : {}),
    ...(serverStorage?.r2PublicUrl ? { r2PublicUrl: serverStorage.r2PublicUrl } : {}),
    ...(serverStorage?.gdriveWorkerUrl !== undefined ? { gdriveWorkerUrl: serverStorage.gdriveWorkerUrl } : {}),
    ...(Array.isArray(serverStorage?.fallbackOrder) ? { fallbackOrder: serverStorage.fallbackOrder } : {}),
    mediaMap: nextMediaMap,
  };
  delete nextStorage.compactMap;

  cfg.storage = nextStorage;
  cfg.updatedAt = nowIso;
  cfg.fetchedAt = nowMs;
  (window as any).__ITSME_LIVE_CONFIG__ = cfg;

  try {
    localStorage.setItem(SITE_CONFIG.cacheKey, JSON.stringify(cfg));
  } catch {}
  clearStaleSiteCaches();

  // 3. Ấm bản sao Cloudinary vòng 2 cho ảnh R2 vừa thay
  try {
    mirrorToCloudinary([overrideUrl], nextStorage.r2PublicUrl);
  } catch {}

  // 4. Đổi ngay mọi thẻ <img> của mã áo này trên trang hiện tại + báo Studio cập nhật
  document.querySelectorAll<HTMLImageElement>('img[data-multi-cdn-img]').forEach((img) => {
    if (normalizeDesignCode(img.dataset.code || '') !== normCode) return;
    img.removeAttribute('srcset');
    img.src = overrideUrl;
    attachSafeCdnFailover(img, nextStorage);
  });

  const mainImg = document.getElementById('detail-main-img') as HTMLImageElement | null;
  if (mainImg && normalizeDesignCode(mainImg.dataset.code || '') === normCode) {
    const zoomImg = document.querySelector<HTMLImageElement>('#image-zoom img');
    if (zoomImg) {
      zoomImg.removeAttribute('srcset');
      zoomImg.src = overrideUrl;
    }
    const studioRoot = document.getElementById('shirt-studio-root');
    if (studioRoot && normalizeDesignCode(studioRoot.dataset.code || '') === normCode) {
      studioRoot.dataset.imageSrc = overrideUrl;
      window.dispatchEvent(
        new CustomEvent('itsme:studio-source-updated', { detail: { code: normCode, src: overrideUrl } }),
      );
    }
  }

  window.dispatchEvent(new CustomEvent('itsme:config-updated', { detail: cfg }));
}

function cloneObj<T>(val: T): T {
  try {
    return structuredClone(val);
  } catch {
    return JSON.parse(JSON.stringify(val));
  }
}

function getLocalCustomPrintStudio(): Record<string, any> {
  const cfg = readSiteConfig();
  return cfg.customPrintStudio && typeof cfg.customPrintStudio === 'object'
    ? cloneObj(cfg.customPrintStudio)
    : {};
}

function setPrintHiddenInStudio(studio: any, printCode: string, hidden: boolean): Record<string, any> {
  const next = studio && typeof studio === 'object' ? cloneObj(studio) : {};
  const overrides =
    next.printOverrides && typeof next.printOverrides === 'object' ? { ...next.printOverrides } : {};
  const cur =
    overrides[printCode] && typeof overrides[printCode] === 'object'
      ? { ...overrides[printCode] }
      : { code: printCode };
  if (hidden) {
    cur.code = printCode;
    cur.hidden = true;
    overrides[printCode] = cur;
  } else {
    delete cur.hidden;
    const keys = Object.keys(cur).filter((k) => k !== 'code');
    if (keys.length > 0) {
      cur.code = printCode;
      overrides[printCode] = cur;
    } else {
      delete overrides[printCode];
    }
  }
  next.printOverrides = overrides;
  return next;
}

function restorePrintOverrideInStudio(currentStudio: any, printCode: string, prevOverride: any): Record<string, any> {
  const next = currentStudio && typeof currentStudio === 'object' ? cloneObj(currentStudio) : {};
  const overrides =
    next.printOverrides && typeof next.printOverrides === 'object' ? { ...next.printOverrides } : {};
  if (prevOverride !== undefined) {
    overrides[printCode] = cloneObj(prevOverride);
  } else {
    delete overrides[printCode];
  }
  next.printOverrides = overrides;
  return next;
}

/** Ghi đè bản hình in mới vào customPrintStudio trên máy & phát sự kiện cập nhật ngay lập tức. */
function persistReplacedPrintLocally(printCode: string, nextPrint: Record<string, any>, serverUpdatedAt?: string): string {
  const nowMs = Date.now();
  const nowIso = String(serverUpdatedAt || nextPrint.uploadedAt || new Date().toISOString());

  const cfg = readSiteConfig();
  const prevStudio =
    cfg.customPrintStudio && typeof cfg.customPrintStudio === 'object' ? cfg.customPrintStudio : {};
  const prevOverrides =
    prevStudio.printOverrides && typeof prevStudio.printOverrides === 'object' ? prevStudio.printOverrides : {};

  const savedEntry = {
    ...nextPrint,
    code: printCode,
    uploadedAt: String(nextPrint.uploadedAt || nowIso),
  };
  const nextStudio = {
    ...prevStudio,
    printOverrides: {
      ...prevOverrides,
      [printCode]: savedEntry,
    },
  };

  cfg.customPrintStudio = nextStudio;
  cfg.updatedAt = nowIso;
  cfg.fetchedAt = nowMs;
  (window as any).__ITSME_LIVE_CONFIG__ = cfg;

  try {
    localStorage.setItem(SITE_CONFIG.cacheKey, JSON.stringify(cfg));
  } catch {}
  clearStaleSiteCaches();

  const cands = getPrintImageCandidates(
    {
      src: String(savedEntry.src || ''),
      r2Key: String(savedEntry.r2Key || ''),
      driveId: String(savedEntry.driveId || ''),
    },
    cfg.storage || null,
    720,
  );
  const overrideUrl = cands[0]?.url || String(savedEntry.src || '');

  try {
    if (overrideUrl) mirrorToCloudinary([overrideUrl], cfg.storage?.r2PublicUrl);
  } catch {}

  window.dispatchEvent(new CustomEvent('itsme:config-updated', { detail: cfg }));
  return overrideUrl;
}

async function replacePrintPhoto(printCode: string, file: File): Promise<ReplacePhotoResult> {
  const { encodePrintFile } = await import('./admin-print-studio');
  const encoded = await encodePrintFile(file);

  holdDisplaySyncLock();
  try {
    const data = await callAdminPhotoApi(
      {
        action: 'adminQuickUploadPrint',
        code: printCode,
        replace: true,
        base64: encoded.base64,
        mimeType: encoded.mimeType,
      },
      `Phiên Admin đã hết hạn — nhập lại mật khẩu để tiếp tục thay hình in ${printCode} (file bạn chọn vẫn được giữ nguyên).`,
    );

    const nextPrint = data?.print;
    if (!nextPrint || typeof nextPrint !== 'object') {
      throw new Error('Máy chủ chưa trả về thông tin hình in mới sau khi thay.');
    }

    const overrideUrl = persistReplacedPrintLocally(printCode, nextPrint, data.updatedAt);

    let edgePublished = Boolean(data.edgePublished);
    if (!edgePublished) {
      try {
        const pub = await callAdminPhotoApi(
          { action: 'adminPublishEdgeConfig' },
          'Phiên Admin đã hết hạn — nhập lại mật khẩu để đồng bộ hình in mới ra web khách.',
        );
        edgePublished = Boolean(pub?.published || pub?.ok);
      } catch {
        // Hình in đã lưu trên Google Sheet & kho ảnh; khách sẽ nhận ở đợt đồng bộ kế tiếp
      }
    }

    return {
      code: printCode,
      overrideUrl,
      hasBackground: encoded.hasBackground,
      r2Updated: Boolean(data.r2Updated),
      edgePublished,
      kb: encoded.kb,
    };
  } finally {
    releaseDisplaySyncLockLater();
  }
}

/** Thay ảnh trực tiếp cho 1 mẫu áo chính hoặc 1 hình in 2D (giữ nguyên phân loại & từ khóa, tự xử lý re-auth không mất file). */
export async function replaceDesignPhoto(rawCode: string, file: File): Promise<ReplacePhotoResult> {
  const printCode = normalizePrintCode(rawCode);
  if (printCode) {
    return replacePrintPhoto(printCode, file);
  }
  if (!isEligibleShirtCode(rawCode)) {
    throw new Error('Không áp dụng thay ảnh nhanh cho ảnh phụ hoặc mã không hợp lệ.');
  }
  const normCode = normalizeDesignCode(rawCode);
  const encoded = await compressPhotoForReplace(file);

  const data = await callAdminPhotoApi(
    {
      action: 'adminReplaceImage',
      targetCode: normCode,
      fileName: file.name || `${normCode.toLowerCase()}.webp`,
      mimeType: encoded.mimeType,
      base64: encoded.base64,
      preserveCanva: true,
    },
    'Phiên Admin đã hết hạn — nhập lại mật khẩu để tiếp tục thay ảnh (file bạn chọn vẫn được giữ nguyên).',
  );

  const overrideUrl = String(
    data.overrideUrl ||
      data.storage?.compactMap?.[normCode]?.o ||
      data.storage?.overrideMap?.[normCode]?.o ||
      data.storage?.mediaMap?.[normCode]?.o ||
      '',
  ).trim();
  if (!overrideUrl) {
    throw new Error('Máy chủ chưa trả về địa chỉ ảnh mới sau khi thay.');
  }

  persistReplacedPhotoLocally(normCode, overrideUrl, data.storage, data.updatedAt);

  return {
    code: normCode,
    overrideUrl,
    hasBackground: encoded.hasBackground,
    r2Updated: Boolean(data.r2Updated),
    edgePublished: Boolean(data.edgePublished),
    kb: encoded.kb,
  };
}

function getLocalDisplayState(): { moves: ReturnType<typeof sanitizeDesignMoves>; hidden: string[] } {
  const cfg = readSiteConfig();
  return {
    moves: sanitizeDesignMoves(cfg.designMoves),
    hidden: sanitizeHiddenDesigns(cfg.hiddenDesigns),
  };
}

function applyLocalDesignDisplay(
  nextHidden: string[],
  nextMoves?: ReturnType<typeof sanitizeDesignMoves>,
  nextCustomPrintStudio?: any,
) {
  const cleanHidden = sanitizeHiddenDesigns(nextHidden);
  const cur = getLocalDisplayState();
  const cleanMoves = Array.isArray(nextMoves) ? sanitizeDesignMoves(nextMoves) : cur.moves;
  const hasStudio = Boolean(nextCustomPrintStudio && typeof nextCustomPrintStudio === 'object');

  const api = (window as any).__ITSME_ADMIN_DISPLAY__;
  if (typeof api?.updateLocalDesignDisplayCache === 'function') {
    api.updateLocalDesignDisplayCache(cleanMoves, cleanHidden, hasStudio ? nextCustomPrintStudio : undefined);
    return;
  }

  const cfg = readSiteConfig();
  cfg.designMoves = cleanMoves;
  cfg.hiddenDesigns = cleanHidden;
  if (hasStudio) {
    cfg.customPrintStudio = nextCustomPrintStudio;
  }
  (window as any).__ITSME_LIVE_CONFIG__ = cfg;
  try {
    const raw = localStorage.getItem(SITE_CONFIG.cacheKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      parsed.designMoves = cleanMoves;
      parsed.hiddenDesigns = cleanHidden;
      if (hasStudio) {
        parsed.customPrintStudio = nextCustomPrintStudio;
      }
      localStorage.setItem(SITE_CONFIG.cacheKey, JSON.stringify(parsed));
    } else if (cfg?.prizes?.first) {
      localStorage.setItem(SITE_CONFIG.cacheKey, JSON.stringify(cfg));
    }
  } catch {}
  window.dispatchEvent(
    new CustomEvent('itsme:design-display-updated', {
      detail: {
        designMoves: cleanMoves,
        hiddenDesigns: cleanHidden,
        ...(hasStudio ? { customPrintStudio: nextCustomPrintStudio } : {}),
      },
    }),
  );
}

function holdDisplaySyncLock() {
  if (displayUnlockTimer !== null) {
    window.clearTimeout(displayUnlockTimer);
    displayUnlockTimer = null;
  }
  (window as any).__ITSME_DISPLAY_SYNC_LOCK__ = true;
}

function releaseDisplaySyncLockLater() {
  if (displayUnlockTimer !== null) window.clearTimeout(displayUnlockTimer);
  displayUnlockTimer = window.setTimeout(() => {
    displayUnlockTimer = null;
    (window as any).__ITSME_DISPLAY_SYNC_LOCK__ = false;
  }, 4000);
}

function enqueueForCode<T>(code: string, task: () => Promise<T>): Promise<T> {
  const prev = displayQueues.get(code) || Promise.resolve();
  const next = prev.catch(() => {}).then(task);
  displayQueues.set(code, next);
  next.finally(() => {
    if (displayQueues.get(code) === next) displayQueues.delete(code);
  });
  return next;
}

/** Ẩn mẫu áo (Sheet 26 hiddenDesigns) hoặc hình in 2D (customPrintStudio.printOverrides[mã].hidden) khỏi web. */
export function hideDesign(rawCode: string, opts?: { optimistic?: boolean }): Promise<DisplayMutationResult> {
  const printCode = normalizePrintCode(rawCode);
  const optimistic = Boolean(opts?.optimistic);

  if (printCode) {
    const prevStudio = getLocalCustomPrintStudio();
    const hadOverride = Object.prototype.hasOwnProperty.call(prevStudio?.printOverrides || {}, printCode);
    const prevOverride = hadOverride ? cloneObj(prevStudio.printOverrides[printCode]) : undefined;

    if (optimistic) {
      holdDisplaySyncLock();
      applyLocalDesignDisplay(
        getLocalDisplayState().hidden,
        undefined,
        setPrintHiddenInStudio(prevStudio, printCode, true),
      );
    }

    return enqueueForCode('__PRINT_DISPLAY__', async () => {
      holdDisplaySyncLock();
      try {
        const data = await callAdminPhotoApi(
          {
            action: 'adminSetDesignDisplay',
            data: { hide: [printCode] },
          },
          `Phiên Admin đã hết hạn — nhập lại mật khẩu để xóa hình in ${shortDesignLabel(printCode)}.`,
        );
        const serverMoves = Array.isArray(data.designMoves)
          ? sanitizeDesignMoves(data.designMoves)
          : getLocalDisplayState().moves;
        const serverHidden = Array.isArray(data.hiddenDesigns)
          ? sanitizeHiddenDesigns(data.hiddenDesigns)
          : getLocalDisplayState().hidden;
        const serverStudio =
          data.customPrintStudio && typeof data.customPrintStudio === 'object'
            ? data.customPrintStudio
            : setPrintHiddenInStudio(getLocalCustomPrintStudio(), printCode, true);

        applyLocalDesignDisplay(serverHidden, serverMoves, serverStudio);
        clearStaleSiteCaches();
        return {
          code: printCode,
          hiddenDesigns: serverHidden,
          designMoves: serverMoves,
          customPrintStudio: serverStudio,
          edgePublished: Boolean(data.edgePublished),
        };
      } catch (err) {
        if (optimistic) {
          applyLocalDesignDisplay(
            getLocalDisplayState().hidden,
            undefined,
            restorePrintOverrideInStudio(getLocalCustomPrintStudio(), printCode, prevOverride),
          );
        }
        throw err;
      } finally {
        releaseDisplaySyncLockLater();
      }
    });
  }

  if (!isEligibleShirtCode(rawCode)) {
    return Promise.reject(new Error('Không áp dụng ẩn mẫu cho ảnh phụ hoặc mã không hợp lệ.'));
  }
  const normCode = normalizeDesignCode(rawCode);
  const prevHidden = getLocalDisplayState().hidden;

  if (optimistic) {
    holdDisplaySyncLock();
    applyLocalDesignDisplay([...prevHidden, normCode]);
  }

  return enqueueForCode(normCode, async () => {
    holdDisplaySyncLock();
    try {
      const data = await callAdminPhotoApi(
        {
          action: 'adminSetDesignDisplay',
          data: { hide: [normCode] },
        },
        `Phiên Admin đã hết hạn — nhập lại mật khẩu để xóa mẫu ${shortDesignLabel(normCode)}.`,
      );
      const serverMoves = Array.isArray(data.designMoves)
        ? sanitizeDesignMoves(data.designMoves)
        : getLocalDisplayState().moves;
      const serverHidden = Array.isArray(data.hiddenDesigns)
        ? sanitizeHiddenDesigns(data.hiddenDesigns)
        : sanitizeHiddenDesigns([...getLocalDisplayState().hidden, normCode]);

      applyLocalDesignDisplay(serverHidden, serverMoves);
      clearStaleSiteCaches();
      return {
        code: normCode,
        hiddenDesigns: serverHidden,
        designMoves: serverMoves,
        edgePublished: Boolean(data.edgePublished),
      };
    } catch (err) {
      if (optimistic) {
        applyLocalDesignDisplay(prevHidden);
      }
      throw err;
    } finally {
      releaseDisplaySyncLockLater();
    }
  });
}

/** Khôi phục mẫu áo hoặc hình in 2D đã ẩn trở lại web (adminSetDesignDisplay show). */
export function restoreDesign(rawCode: string, opts?: { optimistic?: boolean }): Promise<DisplayMutationResult> {
  const printCode = normalizePrintCode(rawCode);
  const optimistic = Boolean(opts?.optimistic);

  if (printCode) {
    const prevStudio = getLocalCustomPrintStudio();
    const hadOverride = Object.prototype.hasOwnProperty.call(prevStudio?.printOverrides || {}, printCode);
    const prevOverride = hadOverride ? cloneObj(prevStudio.printOverrides[printCode]) : undefined;

    if (optimistic) {
      holdDisplaySyncLock();
      applyLocalDesignDisplay(
        getLocalDisplayState().hidden,
        undefined,
        setPrintHiddenInStudio(prevStudio, printCode, false),
      );
    }

    return enqueueForCode('__PRINT_DISPLAY__', async () => {
      holdDisplaySyncLock();
      try {
        const data = await callAdminPhotoApi(
          {
            action: 'adminSetDesignDisplay',
            data: { show: [printCode] },
          },
          `Phiên Admin đã hết hạn — nhập lại mật khẩu để khôi phục hình in ${shortDesignLabel(printCode)}.`,
        );
        const serverMoves = Array.isArray(data.designMoves)
          ? sanitizeDesignMoves(data.designMoves)
          : getLocalDisplayState().moves;
        const serverHidden = Array.isArray(data.hiddenDesigns)
          ? sanitizeHiddenDesigns(data.hiddenDesigns)
          : getLocalDisplayState().hidden;
        const serverStudio =
          data.customPrintStudio && typeof data.customPrintStudio === 'object'
            ? data.customPrintStudio
            : setPrintHiddenInStudio(getLocalCustomPrintStudio(), printCode, false);

        applyLocalDesignDisplay(serverHidden, serverMoves, serverStudio);
        clearStaleSiteCaches();
        return {
          code: printCode,
          hiddenDesigns: serverHidden,
          designMoves: serverMoves,
          customPrintStudio: serverStudio,
          edgePublished: Boolean(data.edgePublished),
        };
      } catch (err) {
        if (optimistic) {
          applyLocalDesignDisplay(
            getLocalDisplayState().hidden,
            undefined,
            restorePrintOverrideInStudio(getLocalCustomPrintStudio(), printCode, prevOverride),
          );
        }
        throw err;
      } finally {
        releaseDisplaySyncLockLater();
      }
    });
  }

  if (!isEligibleShirtCode(rawCode)) {
    return Promise.reject(new Error('Mã mẫu không hợp lệ để khôi phục.'));
  }
  const normCode = normalizeDesignCode(rawCode);
  const prevHidden = getLocalDisplayState().hidden;

  if (optimistic) {
    holdDisplaySyncLock();
    applyLocalDesignDisplay(prevHidden.filter((c) => c !== normCode));
  }

  return enqueueForCode(normCode, async () => {
    holdDisplaySyncLock();
    try {
      const data = await callAdminPhotoApi(
        {
          action: 'adminSetDesignDisplay',
          data: { show: [normCode] },
        },
        `Phiên Admin đã hết hạn — nhập lại mật khẩu để khôi phục mẫu ${shortDesignLabel(normCode)}.`,
      );
      const serverMoves = Array.isArray(data.designMoves)
        ? sanitizeDesignMoves(data.designMoves)
        : getLocalDisplayState().moves;
      const serverHidden = Array.isArray(data.hiddenDesigns)
        ? sanitizeHiddenDesigns(data.hiddenDesigns)
        : getLocalDisplayState().hidden.filter((c) => c !== normCode);

      applyLocalDesignDisplay(serverHidden, serverMoves);
      clearStaleSiteCaches();
      return {
        code: normCode,
        hiddenDesigns: serverHidden,
        designMoves: serverMoves,
        edgePublished: Boolean(data.edgePublished),
      };
    } catch (err) {
      if (optimistic) {
        applyLocalDesignDisplay(prevHidden);
      }
      throw err;
    } finally {
      releaseDisplaySyncLockLater();
    }
  });
}

/** Ghi nhớ mã vừa xóa trước khi chuyển về trang danh sách để hiện nút Hoàn tác 10 giây. */
export function queuePendingDeleteUndo(rawCode: string) {
  const normCode = normalizePinCode(rawCode);
  if (!normCode) return;
  try {
    sessionStorage.setItem(PENDING_DELETE_UNDO_KEY, JSON.stringify({ code: normCode, at: Date.now() }));
  } catch {}
}

export function dismissDeleteUndoToast() {
  if (undoToastTimer !== null) {
    window.clearTimeout(undoToastTimer);
    undoToastTimer = null;
  }
  document.getElementById('itsme-delete-undo-toast')?.remove();
}

/** Hiện thông báo "Đã xóa mẫu 051" / "Đã xóa hình in PRINT-015" kèm nút Hoàn tác bấm được trong 10 giây. */
export function showDeleteUndoToast(rawCode: string, onRestored?: () => void) {
  const normCode = normalizePinCode(rawCode);
  if (!normCode) return;
  const isPrint = Boolean(normalizePrintCode(normCode));
  const label = shortDesignLabel(normCode);

  dismissDeleteUndoToast();

  const wrap = document.createElement('div');
  wrap.id = 'itsme-delete-undo-toast';
  wrap.setAttribute('role', 'status');
  wrap.setAttribute('aria-live', 'polite');
  wrap.className =
    'fixed left-1/2 bottom-20 z-[130] flex max-w-[calc(100vw-1.5rem)] -translate-x-1/2 items-center gap-3 rounded-full border border-accent bg-paper-2 px-4 py-2 text-xs font-medium text-ink shadow-2xl';

  const text = document.createElement('span');
  text.className = 'truncate';
  text.textContent = isPrint ? `🗑️ Đã xóa hình in ${label}` : `🗑️ Đã xóa mẫu ${label}`;

  const undoBtn = document.createElement('button');
  undoBtn.type = 'button';
  undoBtn.className =
    'shrink-0 cursor-pointer rounded-full bg-accent px-3 py-1 text-xs font-bold text-paper transition-opacity hover:opacity-90 disabled:opacity-50';
  undoBtn.textContent = 'Hoàn tác';

  undoBtn.addEventListener('click', async () => {
    if (undoToastTimer !== null) {
      window.clearTimeout(undoToastTimer);
      undoToastTimer = null;
    }
    undoBtn.disabled = true;
    undoBtn.textContent = 'Đang hoàn tác...';
    try {
      await restoreDesign(normCode, { optimistic: true });
      dismissDeleteUndoToast();
      showSiteToast(isPrint ? `↩️ Đã khôi phục hình in ${label}` : `↩️ Đã khôi phục mẫu ${label}`);
      onRestored?.();
    } catch (err: any) {
      dismissDeleteUndoToast();
      if (!err?.authCancelled) {
        showSiteToast(`❌ ${err?.message || 'Chưa hoàn tác được — bạn có thể khôi phục trong /admin'}`);
      }
    }
  });

  wrap.append(text, undoBtn);
  document.body.appendChild(wrap);

  undoToastTimer = window.setTimeout(() => {
    dismissDeleteUndoToast();
  }, UNDO_DURATION_MS);
}

/** Đọc và hiển thị thông báo Hoàn tác nếu Admin vừa xóa mẫu từ trang xem chi tiết. */
export function consumePendingDeleteUndoToast() {
  try {
    const raw = sessionStorage.getItem(PENDING_DELETE_UNDO_KEY);
    if (!raw) return;
    sessionStorage.removeItem(PENDING_DELETE_UNDO_KEY);
    const parsed = JSON.parse(raw);
    const code = normalizePinCode(parsed?.code || '');
    const age = Date.now() - Number(parsed?.at || 0);
    if (!code || age > 15_000) return;
    showDeleteUndoToast(code);
  } catch {}
}
