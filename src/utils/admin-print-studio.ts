/**
 * Section 2B of the storage tab in /admin and /admin1 (markup: components/AdminPrintStudioPanel.astro):
 * public switches, texts, cotton blanks, and the print library with quick upload.
 * The Sheet keeps only what the owner changed; everything else follows DEFAULT_CUSTOM_PRINT_STUDIO_CONFIG.
 */
import {
  DEFAULT_CUSTOM_PRINT_STUDIO_CONFIG,
  type BlankGarmentPreset,
  type BlankShapeType,
  type CustomGlbColorMode,
  type CustomPrintStudioConfig,
  type PrintOverrideMeta,
  type StudioPriceLine,
} from '../config/site';
import printsData from '../data/prints.json';
import { freePrintsNow, loadFreePrints, type FreePrintItem } from '../data/free-library';
import { ALL_STYLES, findStyleMeta } from '../data/styles';
import type { PrintGraphicItem } from '../types';
import { BLANK_ORDER_KEY } from './blank-arrange';
import {
  createAdminBgQueueController,
  isBgItemEligible,
  renderAdminBgControlsHtml,
  syncAdminBgBatchButton,
  type AdminBgItemState,
} from './admin-bg-removal';
import { blankToolsHtml, moveBlank, sortBlanks, type BlankMove } from './blank-order';
import { applyMultiCdnToContainer } from './cdn-failover';
import type { ItsmeGarment3DStudio } from './garment-3d-studio';
import {
  checkCustomGlbUrlSyntax,
  CUSTOM_GLB_RECOMMENDED_BYTES,
  CustomGlbError,
  fetchCustomGlb,
  formatGlbSizeMb,
  type CustomGlbInspection,
} from './garment-models';
import { parsePrintCode } from './print-code.mjs';
import { fabricPalette, migrateBlankGarments, normalizeCustomGlbColorMode } from './print-studio';
import { getPrintImageCandidates, mergePrintsWithLiveOverrides, normalizePrintCode, type PrintLibraryItem } from './prints';
import {
  COMMON_SIZE_LABELS,
  formatDiscountTier,
  formatVnd,
  hasAnyPrice,
  moveArrayItem,
  sanitizePriceTable,
  type DiscountType,
  type RowMoveDirection,
} from './studio-size-price';
import { shirtCodeOfFolder } from './sub-pics.mjs';
import { normalizeDesignCode, providerOfUrl, type StorageRuntimeConfig } from './url';

const DEFAULTS = DEFAULT_CUSTOM_PRINT_STUDIO_CONFIG;
const SWITCHES = [
  'galleryCardEnabled',
  'studioPageEnabled',
  'detailPrintSwapEnabled',
  'showCardOnCategoryPages',
  'showSizeGuide',
  'showPriceEstimate',
  'allowCustomerTextPrint',
  'aiPrintEnabled',
  'bgRemoveCustomerMode',
] as const;
const SHOP_CATALOG = printsData as PrintGraphicItem[];
const SHOP_BY_CODE = new Map(SHOP_CATALOG.map((p) => [normalizePrintCode(p.code), p]));
let freeCatalog: FreePrintItem[] = freePrintsNow();
let freeByCode = new Map(freeCatalog.map((p) => [normalizePrintCode(p.code), p]));

function setFreeCatalog(list: FreePrintItem[]) {
  freeCatalog = list;
  freeByCode = new Map(list.map((p) => [normalizePrintCode(p.code), p]));
}
const catalogList = (): PrintGraphicItem[] =>
  freeCatalog.length ? [...SHOP_CATALOG, ...freeCatalog] : SHOP_CATALOG;
const findInCatalog = (code: string): PrintGraphicItem | undefined =>
  SHOP_BY_CODE.get(code) || freeByCode.get(code);
const catalogCodes = (): string[] => [...SHOP_BY_CODE.keys(), ...freeByCode.keys()];
const asFreePrint = (p: PrintLibraryItem): FreePrintItem | null =>
  (p as Partial<FreePrintItem>).free === true ? (p as unknown as FreePrintItem) : null;
const safeSourceUrl = (raw: unknown): string => {
  const url = String(raw || '').trim();
  return /^https?:\/\//i.test(url) ? url : '';
};

/** Pictures without a code in their name are numbered from here, clear of C1, C2... that the owner types on the PC. */
const FIRST_FREE_NUMBER = 501;
const FIRST_FREE_NUMBER_OF_SHIRT = 51;

const PICTURE_MAX_SIDE = 1600;
const PICTURE_MAX_BYTES = 420 * 1024;
const PICTURE_HD_MAX_SIDE = 4096;
const PICTURE_HD_MAX_BYTES = 13.5 * 1024 * 1024;
const PRINTS_PER_PAGE = 24;

const SHAPES: Array<[BlankShapeType, string]> = DEFAULTS.blanks.map((b) => [b.shapeType, b.nameVi]);

const esc = (value: unknown) =>
  String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const plain = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
const styleName = (raw: string) => findStyleMeta(raw)?.vi || raw;

function clampInt(raw: unknown, fallback: number, min: number, max: number): number {
  if (raw === '' || raw === null || raw === undefined || typeof raw === 'boolean') return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

/** Stored settings on top of the defaults. Unlike resolveStudioConfig, blanks that are turned off stay in the list. */
function toEditable(stored: any): CustomPrintStudioConfig {
  const merged: any = structuredClone({ ...DEFAULTS, ...(stored || {}) });
  if (!Array.isArray(merged.blanks) || !merged.blanks.length) merged.blanks = structuredClone(DEFAULTS.blanks);
  merged.blanks = migrateBlankGarments(merged.blanks);
  merged.blankOrder = (Array.isArray(merged.blankOrder) ? merged.blankOrder : []).filter(
    (id: string) => id !== 'tote-bag',
  );
  merged.pinnedBlanks = (Array.isArray(merged.pinnedBlanks) ? merged.pinnedBlanks : []).filter(
    (id: string) => id !== 'tote-bag',
  );
  if (merged.defaultBlankId === 'tote-bag') merged.defaultBlankId = DEFAULTS.defaultBlankId;
  merged.printOverrides ||= {};
  merged.showSizeGuide = stored?.showSizeGuide === true;
  merged.showPriceEstimate = stored?.showPriceEstimate === true;
  merged.allowCustomerTextPrint = stored?.allowCustomerTextPrint === true;
  merged.aiPrintEnabled = stored?.aiPrintEnabled === true;
  merged.aiPrintShopDailyLimit = clampInt(
    stored?.aiPrintShopDailyLimit,
    DEFAULTS.aiPrintShopDailyLimit,
    1,
    10000,
  );
  merged.aiPrintVisitorDailyLimit = clampInt(
    stored?.aiPrintVisitorDailyLimit,
    DEFAULTS.aiPrintVisitorDailyLimit,
    1,
    50,
  );
  merged.bgRemoveCustomerMode = stored?.bgRemoveCustomerMode === 'solid' ? 'solid' : 'off';
  merged.priceTable = sanitizePriceTable(stored?.priceTable);
  return merged;
}

/** Only what differs from the defaults; the public switches and price table are always written out. */
function toStored(cfg: CustomPrintStudioConfig): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(cfg)) {
    const isSwitch = (SWITCHES as readonly string[]).includes(key);
    if (
      isSwitch ||
      key === 'printOverrides' ||
      key === 'priceTable' ||
      (value !== '' && !same(value, (DEFAULTS as any)[key]))
    ) {
      out[key] = value;
    }
  }
  return out;
}

/** A Google Drive share link opens a web page, not a picture: turn it into the address of the picture. */
function toPictureUrl(raw: string): string {
  const id = raw.match(/drive\.google\.com\/(?:file\/d\/|(?:open|uc|thumbnail)\?(?:.*&)?id=)([\w-]{15,})/i)?.[1];
  return id ? `https://lh3.googleusercontent.com/d/${id}=w720` : raw;
}

/** Light WebP for fast web viewing + optional true 4K master copy (up to 4096px) for sharp 4K downloads. */
export async function encodePrintFile(file: File): Promise<{
  base64: string;
  mimeType: string;
  hasBackground: boolean;
  kb: number;
  hdBase64?: string;
  hdMimeType?: string;
  hdKb?: number;
}> {
  const url = URL.createObjectURL(file);
  let canvas: HTMLCanvasElement | null = null;
  let hdCanvas: HTMLCanvasElement | null = null;
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const natW = img.naturalWidth || 1;
    const natH = img.naturalHeight || 1;
    const ratio = Math.min(1, PICTURE_MAX_SIDE / Math.max(natW, natH));
    canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(natW * ratio));
    canvas.height = Math.max(1, Math.round(natH * ratio));
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    let hasBackground = true;
    for (let i = 3; i < data.length && hasBackground; i += 4) hasBackground = data[i] > 250;

    let dataUrl = '';
    for (const quality of [0.9, 0.86, 0.82]) {
      dataUrl = canvas.toDataURL('image/webp', quality);
      if (!dataUrl.startsWith('data:image/webp') || dataUrl.length * 0.75 <= PICTURE_MAX_BYTES) break;
    }
    if (!dataUrl.startsWith('data:image/webp') && !dataUrl.startsWith('data:image/png')) {
      dataUrl = canvas.toDataURL('image/png');
    }
    const [head, base64] = dataUrl.split(',');

    // Preserve true 4K master (up to 4096px) whenever original exceeds web size OR is lossless PNG
    let hdBase64: string | undefined;
    let hdMimeType: string | undefined;
    let hdKb: number | undefined;
    const maxNat = Math.max(natW, natH);
    const isPngFile = file.type === 'image/png' || /\.png$/i.test(file.name);
    if (maxNat > PICTURE_MAX_SIDE || isPngFile) {
      const hdRatio = Math.min(1, PICTURE_HD_MAX_SIDE / maxNat);
      hdCanvas = document.createElement('canvas');
      hdCanvas.width = Math.max(1, Math.round(natW * hdRatio));
      hdCanvas.height = Math.max(1, Math.round(natH * hdRatio));
      const hCtx = hdCanvas.getContext('2d')!;
      hCtx.clearRect(0, 0, hdCanvas.width, hdCanvas.height);
      hCtx.imageSmoothingEnabled = true;
      hCtx.imageSmoothingQuality = 'high';
      hCtx.drawImage(img, 0, 0, hdCanvas.width, hdCanvas.height);

      let hdUrl = hdCanvas.toDataURL('image/png');
      let hdMime = 'image/png';
      if (hdUrl.length * 0.75 > PICTURE_HD_MAX_BYTES) {
        const wUrl = hdCanvas.toDataURL('image/webp', 0.95);
        if (wUrl.startsWith('data:image/webp') && wUrl.length * 0.75 <= PICTURE_HD_MAX_BYTES) {
          hdUrl = wUrl;
          hdMime = 'image/webp';
        }
      }
      if (hdUrl.length * 0.75 <= PICTURE_HD_MAX_BYTES) {
        const b64Hd = hdUrl.split(',')[1] || '';
        if (b64Hd) {
          hdBase64 = b64Hd;
          hdMimeType = hdMime;
          hdKb = Math.max(1, Math.round((b64Hd.length * 0.75) / 1024));
        }
      }
    }

    return {
      base64,
      mimeType: head.includes('image/webp') ? 'image/webp' : 'image/png',
      hasBackground,
      kb: Math.max(1, Math.round((base64.length * 0.75) / 1024)),
      hdBase64,
      hdMimeType,
      hdKb,
    };
  } finally {
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
    if (hdCanvas) {
      hdCanvas.width = 0;
      hdCanvas.height = 0;
    }
    URL.revokeObjectURL(url);
  }
}

function detectStyleFromRelPath(relPath: string): string {
  const parts = String(relPath || '').split(/[\\/]+/).filter(Boolean);
  for (let i = parts.length - 2; i >= 0; i--) {
    const bracket = parts[i].match(/\[([^\]]+)\]/);
    if (bracket) {
      const bySlug = findStyleMeta(bracket[1]);
      if (bySlug) return bySlug.en;
    }
    const seg = parts[i].replace(/\[([^\]]+)\]/g, ' $1 ').trim();
    const byName = findStyleMeta(seg);
    if (byName) return byName.en;
  }
  return '';
}

export function mountAdminPrintStudio(options: {
  api: (body: Record<string, any>) => Promise<any>;
  toast: (message: string) => void;
  storage: () => StorageRuntimeConfig | null;
  /** Styles of a shirt on the website, [] when there is no such shirt */
  shirtStyles: (code: string) => string[];
  /** The one list of pinned codes, shared with the heart buttons on the website */
  pins: () => { codes?: string[]; demotedCodes?: string[] };
  togglePin: (code: string) => Promise<void>;
  /** The Sheet holds new settings: pass them on to the website */
  onStored: (stored: any, edgePublished: boolean) => Promise<boolean | void>;
}) {
  const { api, toast, storage } = options;
  const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
  const root = $('adm-print-studio');
  const saveBtn = $<HTMLButtonElement>('aps-save');
  const priceSaveBtn = document.getElementById('aps-price-save') as HTMLButtonElement | null;
  const addPriceBtn = document.getElementById('aps-add-price-line') as HTMLButtonElement | null;
  const addPriceFromBlank = document.getElementById('aps-add-price-from-blank') as HTMLSelectElement | null;
  const priceLinesEl = document.getElementById('aps-price-lines');
  const filesInput = $<HTMLInputElement>('aps-up-files');
  const folderInput = document.getElementById('aps-up-folder') as HTMLInputElement | null;
  const dropzone = document.getElementById('aps-up-dropzone');
  const upShirtInput = document.getElementById('aps-up-shirt') as HTMLInputElement | null;
  const upStyleSelect = document.getElementById('aps-up-style') as HTMLSelectElement | null;
  const upQueueWrap = document.getElementById('aps-up-queue-wrap');
  const upQueueList = document.getElementById('aps-up-queue-list');
  const upQueueSummary = document.getElementById('aps-up-queue-summary');
  const upBgAllBtn = document.getElementById('aps-up-bg-all-btn') as HTMLButtonElement | null;
  const upClearBtn = document.getElementById('aps-up-clear-btn') as HTMLButtonElement | null;
  const upStartBtn = document.getElementById('aps-up-start-btn') as HTMLButtonElement | null;
  const searchInput = $<HTMLInputElement>('aps-print-search');

  interface PrintUploadQueueItem {
    id: string;
    relPath: string;
    fileName: string;
    bg: AdminBgItemState;
    status: 'ready' | 'uploading' | 'done' | 'skipped' | 'error';
    note: string;
    uploadedCode?: string;
  }

  let stored: any;
  let cfg = toEditable(null);
  let removedPrints: string[] = [];
  let shownPrints = PRINTS_PER_PAGE;
  let unsaved = false;
  let busy = false;
  let disposed = false;
  let freeLoaded = freeCatalog.length > 0;
  let freeLoading = false;
  let upQueue: PrintUploadQueueItem[] = [];
  let upWaitingBg = false;
  const upBgCtrl = createAdminBgQueueController(api);
  const openPriceAdvanced = new Set<string>();
  const glbFeedback = new Map<string, { kind: 'ok' | 'warn' | 'err'; text: string }>();
  const verifiedGlbUrls = new Set<string>();

  const isEnLang = () => document.documentElement.dataset.lang === 'en';
  const formatStatusClass = (kind: 'ok' | 'warn' | 'err') =>
    kind === 'ok' ? 'text-emerald-300' : kind === 'warn' ? 'text-amber-300' : 'text-red-400';

  function setBlankGlbStatus(
    card: HTMLElement | null,
    blankId: string,
    feedback: { kind: 'ok' | 'warn' | 'err'; text: string } | null,
  ) {
    if (feedback) glbFeedback.set(blankId, feedback);
    else glbFeedback.delete(blankId);
    const statusEl = card?.querySelector<HTMLElement>('[data-glb-status]');
    if (!statusEl) return;
    statusEl.className = `text-[11px] leading-relaxed empty:hidden ${feedback ? formatStatusClass(feedback.kind) : ''}`;
    statusEl.textContent = feedback ? feedback.text : '';
  }

  const fields = Array.from(
    root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('[data-aps]'),
  );
  const unsavedBadges = Array.from(root.querySelectorAll<HTMLElement>('[data-aps-unsaved]'));
  const isCheckbox = (el: Element) => el instanceof HTMLInputElement && el.type === 'checkbox';

  function markUnsaved(on = true) {
    unsaved = on;
    for (const badge of unsavedBadges) badge.classList.toggle('hidden', !on);
  }

  function syncButtons() {
    const ready = stored !== undefined && !busy && !upWaitingBg;
    saveBtn.disabled = !ready;
    if (priceSaveBtn) priceSaveBtn.disabled = !ready;
    if (addPriceBtn) addPriceBtn.disabled = !ready;
    if (addPriceFromBlank) addPriceFromBlank.disabled = !ready;
    filesInput.disabled = !ready;
    filesInput.closest('label')!.setAttribute('aria-disabled', String(!ready));
    if (folderInput) {
      folderInput.disabled = !ready;
      folderInput.closest('label')?.setAttribute('aria-disabled', String(!ready));
    }
    if (upQueue.length > 0) renderUploadQueue();
  }

  function setBusy(on: boolean) {
    busy = on;
    syncButtons();
  }

  /** What customers see right now, not what is being edited. */
  function renderStatus() {
    const live = toEditable(stored);
    const on = [
      live.galleryCardEnabled && 'Thẻ #1',
      live.studioPageEnabled && 'Trang Xưởng 3D',
      live.detailPrintSwapEnabled && 'Nút đổi hình in',
      live.allowCustomerTextPrint && 'Thêm chữ lên áo',
      live.aiPrintEnabled && 'AI vẽ hình in',
      live.bgRemoveCustomerMode === 'solid' && 'Tách nền ảnh khách',
      live.showPriceEstimate && 'Bảng giá tham khảo',
      live.showSizeGuide && 'Bảng size',
    ].filter(Boolean);
    const status = $('aps-status');
    status.textContent = on.length ? `🟢 Khách đang thấy: ${on.join(', ')}` : '🔒 Đang ẨN với khách, chỉ bạn xem thử được';
    status.classList.toggle('border-emerald-500/50', on.length > 0);
    status.classList.toggle('text-emerald-300', on.length > 0);
    status.classList.toggle('border-amber-400/50', !on.length);
    status.classList.toggle('text-amber-300', !on.length);

    const priceBadge = document.getElementById('aps-price-live-badge');
    if (priceBadge) {
      const pricedCount = live.priceTable.filter((line) => line.enabled && hasAnyPrice(line)).length;
      const priceParts = [
        live.showPriceEstimate && (pricedCount ? `Bảng giá (${pricedCount} dòng)` : 'Bảng giá (chưa có dòng nhập giá)'),
        live.showSizeGuide && 'Bảng size',
      ].filter(Boolean);
      const isLive = priceParts.length > 0;
      const warnEmpty = live.showPriceEstimate && pricedCount === 0;
      priceBadge.textContent = isLive
        ? `${warnEmpty ? '⚠️' : '🟢'} Khách đang thấy: ${priceParts.join(', ')}`
        : '🔒 Đang ẩn bảng giá & size với khách';
      priceBadge.classList.toggle('border-emerald-500/50', isLive && !warnEmpty);
      priceBadge.classList.toggle('text-emerald-300', isLive && !warnEmpty);
      priceBadge.classList.toggle('border-amber-400/50', !isLive || warnEmpty);
      priceBadge.classList.toggle('text-amber-300', !isLive || warnEmpty);
    }
  }

  /* ---------- Switches and texts ---------- */

  function renderFields() {
    for (const el of fields) {
      const value = (cfg as any)[el.dataset.aps!];
      if (isCheckbox(el)) (el as HTMLInputElement).checked = value === true;
      else el.value = String(value ?? '');
    }
    $('aps-blend-value').textContent = `${Math.round(cfg.realisticBlendStrength * 100)}%`;
  }

  for (const el of fields) {
    const syncField = () => {
      const key = el.dataset.aps!;
      if (key === 'bgRemoveCustomerMode') {
        cfg.bgRemoveCustomerMode = el.value === 'solid' ? 'solid' : 'off';
      } else if (key === 'aiPrintShopDailyLimit') {
        cfg.aiPrintShopDailyLimit =
          el.value.trim() === ''
            ? DEFAULTS.aiPrintShopDailyLimit
            : clampInt(el.value, DEFAULTS.aiPrintShopDailyLimit, 1, 10000);
      } else if (key === 'aiPrintVisitorDailyLimit') {
        cfg.aiPrintVisitorDailyLimit =
          el.value.trim() === ''
            ? DEFAULTS.aiPrintVisitorDailyLimit
            : clampInt(el.value, DEFAULTS.aiPrintVisitorDailyLimit, 1, 50);
      } else {
        (cfg as any)[key] = isCheckbox(el)
          ? (el as HTMLInputElement).checked
          : el.type === 'range'
            ? Number(el.value)
            : el.value;
      }
      if (key === 'realisticBlendStrength') $('aps-blend-value').textContent = `${Math.round(Number(el.value) * 100)}%`;
      markUnsaved();
    };
    el.addEventListener(el instanceof HTMLSelectElement ? 'change' : 'input', syncField);
  }

  /* ---------- Cotton blanks ---------- */

  function renderBlanks() {
    $('aps-blank-count').textContent = `(${cfg.blanks.filter((b) => b.enabled).length}/${cfg.blanks.length} đang bật)`;
    const text = (blank: BlankGarmentPreset, key: keyof BlankGarmentPreset, label: string, type = 'text') =>
      `<label class="min-w-0"><span class="aps-label">${label}</span><input type="${type}" data-key="${key}" class="aps-input" value="${esc(blank[key])}" /></label>`;
    const sorted = sortBlanks(cfg.blanks, cfg);
    const order = sorted.map((b) => b.id);
    $('aps-blanks').innerHTML = sorted
      .map((b, at) => {
        const idx = cfg.blanks.indexOf(b);
        const glbUrl = String(b.customGlbUrl || '').trim();
        const colorMode: CustomGlbColorMode = normalizeCustomGlbColorMode(b.customGlbColorMode);
        const syntaxErr = glbUrl ? checkCustomGlbUrlSyntax(glbUrl) : null;
        const status =
          glbFeedback.get(b.id) || (syntaxErr ? { kind: 'err' as const, text: `⚠️ ${syntaxErr.messageVi}` } : null);
        return `
        <div class="aps-item space-y-3 ${b.enabled ? '' : 'is-off'}" data-blank="${idx}">
          <div class="flex items-center gap-2 text-xs font-semibold text-muted"><span class="w-7 shrink-0">#${at + 1}</span>${blankToolsHtml(order, cfg.pinnedBlanks, b.id)}</div>
          <div class="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-semibold text-ink">
            <label class="flex cursor-pointer items-center gap-2"><input type="checkbox" data-key="enabled" class="h-4 w-4 accent-emerald-400" ${b.enabled ? 'checked' : ''} /> Đang bán</label>
            <label class="flex cursor-pointer items-center gap-2"><input type="radio" name="aps-default-blank" data-default-blank class="h-4 w-4 accent-emerald-400" ${b.id === cfg.defaultBlankId ? 'checked' : ''} /> Mở sẵn đầu tiên</label>
            <button type="button" data-remove-blank class="aps-btn ml-auto text-red-400" aria-label="Xóa ${esc(b.nameVi)}">✕ Xóa</button>
          </div>
          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            ${text(b, 'nameVi', 'Tên phôi (Tiếng Việt)')}
            ${text(b, 'nameEn', 'Tên phôi (English)')}
            ${text(b, 'fabricNoteVi', 'Mô tả vải (Tiếng Việt)')}
            ${text(b, 'fabricNoteEn', 'Mô tả vải (English)')}
            <label class="min-w-0"><span class="aps-label">Kiểu dáng 3D</span><select data-key="shapeType" class="aps-input">${SHAPES.map(
              ([shape, name]) => `<option value="${shape}" ${shape === b.shapeType ? 'selected' : ''}>${esc(name)}</option>`,
            ).join('')}</select></label>
            <label class="min-w-0"><span class="aps-label">Màu vải ban đầu</span><input type="color" data-key="defaultColorHex" class="h-9 w-full cursor-pointer rounded-xl border border-rule bg-transparent" value="${esc(b.defaultColorHex)}" /></label>
            <div class="min-w-0 sm:col-span-2">
              ${text(b, 'previewImageUrl', 'Link ảnh nhỏ (không bắt buộc)', 'url')}
            </div>
            <div class="min-w-0 space-y-2 rounded-xl border border-rule/80 bg-paper-2/40 p-2.5 sm:col-span-2">
              <div class="flex flex-col gap-2 sm:flex-row sm:items-end">
                <label class="min-w-0 flex-1">
                  <span class="aps-label">Link file 3D .glb riêng (không bắt buộc)</span>
                  <input type="url" data-key="customGlbUrl" class="aps-input aps-touch" value="${esc(b.customGlbUrl)}" placeholder="https://img.itsme.style/.../ao-phoi.glb" />
                </label>
                <button type="button" data-preview-glb class="aps-btn aps-touch shrink-0 justify-center" ${glbUrl ? '' : 'disabled'}>
                  👁️ Xem thử
                </button>
              </div>
              <label class="block min-w-0">
                <span class="aps-label">Màu vải của file 3D riêng (nếu file có màu / ảnh vải sẵn)</span>
                <select data-key="customGlbColorMode" class="aps-input aps-touch">
                  <option value="recolor" ${colorMode === 'recolor' ? 'selected' : ''}>🎨 Đổi được màu vải (mặc định)</option>
                  <option value="keep-file" ${colorMode === 'keep-file' ? 'selected' : ''}>🖼️ Giữ màu của file</option>
                </select>
              </label>
              <p class="text-[11px] leading-relaxed text-muted">
                Yêu cầu: đuôi <code>.glb</code> • gấu áo chạm đất • mặt trước quay ra trước • dưới 3 MB là tốt nhất (tối đa 8 MB).
              </p>
              <p data-glb-status class="text-[11px] leading-relaxed empty:hidden ${status ? formatStatusClass(status.kind) : ''}">${status ? esc(status.text) : ''}</p>
            </div>
          </div>
        </div>`;
      })
      .join('');
  }

  function handleBlankFieldChange(ev: Event) {
    const el = ev.target as HTMLInputElement | HTMLSelectElement;
    const card = el.closest<HTMLElement>('[data-blank]');
    if (!card) return;
    const blank = cfg.blanks[Number(card.dataset.blank)];
    if (!blank) return;
    if ('defaultBlank' in el.dataset) {
      cfg.defaultBlankId = blank.id;
    } else if (el.dataset.key === 'customGlbColorMode') {
      const mode = normalizeCustomGlbColorMode(el.value);
      if (mode === 'keep-file') blank.customGlbColorMode = 'keep-file';
      else delete blank.customGlbColorMode;
    } else if (el.dataset.key) {
      (blank as any)[el.dataset.key] = isCheckbox(el) ? (el as HTMLInputElement).checked : el.value;
    }
    if (el.dataset.key === 'customGlbUrl') {
      const trimmed = el.value.trim();
      const previewBtn = card.querySelector<HTMLButtonElement>('[data-preview-glb]');
      if (previewBtn) previewBtn.disabled = !trimmed;
      const syntaxErr = trimmed ? checkCustomGlbUrlSyntax(trimmed) : null;
      setBlankGlbStatus(card, blank.id, syntaxErr ? { kind: 'err', text: `⚠️ ${syntaxErr.messageVi}` } : null);
    }
    if (el.dataset.key === 'enabled') renderBlanks();
    markUnsaved();
  }

  $('aps-blanks').addEventListener('input', handleBlankFieldChange);
  $('aps-blanks').addEventListener('change', (ev) => {
    if (ev.target instanceof HTMLSelectElement) handleBlankFieldChange(ev);
  });
  $('aps-blanks').addEventListener('click', (ev) => {
    const previewBtn = (ev.target as HTMLElement).closest<HTMLButtonElement>('[data-preview-glb]');
    if (previewBtn) {
      const idx = Number(previewBtn.closest<HTMLElement>('[data-blank]')?.dataset.blank);
      if (Number.isInteger(idx) && idx >= 0) void openGlbPreview(idx);
      return;
    }
    const tool = (ev.target as HTMLElement).closest<HTMLElement>('[data-blank-move]');
    if (tool) {
      const { id } = cfg.blanks[Number(tool.closest<HTMLElement>('[data-blank]')!.dataset.blank)];
      const all = sortBlanks(cfg.blanks, cfg).map((b) => b.id);
      Object.assign(cfg, moveBlank(all, cfg.pinnedBlanks, id, tool.dataset.blankMove as BlankMove));
      renderBlanks();
      markUnsaved();
      return;
    }
    const btn = (ev.target as HTMLElement).closest('[data-remove-blank]');
    if (!btn) return;
    const removedIdx = Number(btn.closest<HTMLElement>('[data-blank]')!.dataset.blank);
    const removedBlank = cfg.blanks[removedIdx];
    if (removedBlank) glbFeedback.delete(removedBlank.id);
    cfg.blanks.splice(removedIdx, 1);
    renderBlanks();
    renderPriceTable();
    markUnsaved();
  });

  /* ---------- Custom 3D .glb preview modal ---------- */

  const glbModal = document.getElementById('aps-glb-preview-modal');
  const glbTitleEl = document.getElementById('aps-glb-preview-title');
  const glbUrlEl = document.getElementById('aps-glb-preview-url');
  const glbStageEl = document.getElementById('aps-glb-preview-stage');
  const glbLoadingEl = document.getElementById('aps-glb-preview-loading');
  const glbErrorEl = document.getElementById('aps-glb-preview-error');
  const glbErrorTextEl = document.getElementById('aps-glb-preview-error-text');
  const glbMetaEl = document.getElementById('aps-glb-preview-meta');
  const glbWarningsEl = document.getElementById('aps-glb-preview-warnings');
  const glbControlsEl = document.getElementById('aps-glb-preview-controls');
  const glbColorsEl = document.getElementById('aps-glb-preview-colors');
  const glbColorInput = document.getElementById('aps-glb-color-input') as HTMLInputElement | null;
  const glbKeepNoteEl = document.getElementById('aps-glb-keep-note');
  const glbSpinBtn = document.getElementById('aps-glb-view-spin') as HTMLButtonElement | null;

  let previewStudio: ItsmeGarment3DStudio | null = null;
  let previewBlankIndex: number | null = null;
  let previewRunSeq = 0;
  let previewHex = '#f4f5f7';
  let previewSpin = false;

  const findBlankCard = (idx: number) =>
    $('aps-blanks').querySelector<HTMLElement>(`[data-blank="${idx}"]`);

  function setPreviewOverlay(state: 'loading' | 'ready' | 'error', errorMessage = '') {
    glbLoadingEl?.classList.toggle('hidden', state !== 'loading');
    glbLoadingEl?.classList.toggle('flex', state === 'loading');
    glbErrorEl?.classList.toggle('hidden', state !== 'error');
    glbErrorEl?.classList.toggle('flex', state === 'error');
    if (glbErrorTextEl) glbErrorTextEl.textContent = errorMessage;
    glbControlsEl?.classList.toggle('hidden', state === 'error');
  }

  function renderPreviewColors() {
    if (!glbColorsEl) return;
    const hexNow = previewHex.toLowerCase();
    const palette = fabricPalette((window as any).__ITSME_LIVE_CONFIG__);
    glbColorsEl.innerHTML = palette
      .map(
        (c) => `
      <button type="button" data-aps-glb-hex="${esc(c.hex)}" class="aps-btn aps-touch px-2.5 ${c.hex.toLowerCase() === hexNow ? 'is-on' : ''}">
        <span class="cps-swatch" style="background-color:${esc(c.hex)}"></span>
        <span>${esc(isEnLang() ? c.nameEn || c.nameVi : c.nameVi)}</span>
      </button>`,
      )
      .join('');
    if (glbColorInput) glbColorInput.value = /^#[0-9a-f]{6}$/i.test(previewHex) ? previewHex : '#f4f5f7';
  }

  function syncPreviewColorModeUi(mode: CustomGlbColorMode) {
    glbModal?.querySelectorAll<HTMLButtonElement>('[data-aps-glb-mode]').forEach((btn) => {
      const active = btn.dataset.apsGlbMode === mode;
      btn.classList.toggle('is-on', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    glbKeepNoteEl?.classList.toggle('hidden', mode !== 'keep-file');
    glbColorsEl?.classList.toggle('opacity-50', mode === 'keep-file');
  }

  function renderPreviewInspection(info: CustomGlbInspection | undefined) {
    if (!glbMetaEl || !glbWarningsEl) return;
    if (!info) {
      glbMetaEl.classList.add('hidden');
      glbMetaEl.classList.remove('flex');
      glbWarningsEl.classList.add('hidden');
      return;
    }
    const en = isEnLang();
    const sizeText = formatGlbSizeMb(info.bytes, en ? 'en' : 'vi');
    const triK = Math.max(1, Math.round(info.triangleCount / 1000));
    const hasOwnColor = info.hasColorMap || info.hasMaterialColor || info.hasVertexColor;
    const colorHint = hasOwnColor
      ? en
        ? 'File has color/texture — test both modes below'
        : 'File có sẵn màu/ảnh vải — thử chuyển 2 chế độ bên dưới'
      : en
        ? 'Plain mesh — best with Recolorable mode'
        : 'Phôi trơn — hợp nhất với chế độ Đổi được màu vải';
    glbMetaEl.innerHTML = [
      `<span>✅ <strong>${esc(sizeText)}</strong></span>`,
      `<span>• ${esc(en ? info.compressionLabelEn : info.compressionLabelVi)}</span>`,
      `<span>• ~${triK}k ${en ? 'triangles' : 'mặt'} (${info.meshCount} mesh)</span>`,
      `<span>• ${esc(colorHint)}</span>`,
    ].join('');
    glbMetaEl.classList.remove('hidden');
    glbMetaEl.classList.add('flex');

    const warnings = en ? info.warningsEn : info.warningsVi;
    if (warnings.length) {
      glbWarningsEl.innerHTML = warnings.map((w) => `<p>⚠️ ${esc(w)}</p>`).join('');
      glbWarningsEl.classList.remove('hidden');
    } else {
      glbWarningsEl.classList.add('hidden');
      glbWarningsEl.innerHTML = '';
    }
  }

  function closeGlbPreview() {
    previewRunSeq++;
    previewBlankIndex = null;
    previewSpin = false;
    if (glbSpinBtn) {
      glbSpinBtn.classList.remove('is-on');
      glbSpinBtn.setAttribute('aria-pressed', 'false');
    }
    previewStudio?.dispose();
    previewStudio = null;
    if (glbModal) {
      glbModal.classList.add('hidden');
      glbModal.classList.remove('flex');
    }
  }

  async function openGlbPreview(idx: number) {
    const blank = cfg.blanks[idx];
    if (!blank || !glbModal || !glbStageEl) return;
    const url = String(blank.customGlbUrl || '').trim();
    if (!url) {
      toast('⚠️ Hãy dán link file 3D .glb trước khi bấm Xem thử.');
      return;
    }

    if (glbModal.parentElement !== document.body) document.body.appendChild(glbModal);
    previewBlankIndex = idx;
    const myRun = ++previewRunSeq;
    const colorMode = normalizeCustomGlbColorMode(blank.customGlbColorMode);
    previewHex = /^#[0-9a-f]{6}$/i.test(blank.defaultColorHex || '') ? blank.defaultColorHex : '#f4f5f7';
    previewSpin = false;
    if (glbSpinBtn) {
      glbSpinBtn.classList.remove('is-on');
      glbSpinBtn.setAttribute('aria-pressed', 'false');
    }

    if (glbTitleEl) {
      glbTitleEl.textContent = isEnLang()
        ? `👁️ Preview 3D: ${blank.nameEn || blank.nameVi || blank.id}`
        : `👁️ Xem thử phôi 3D: ${blank.nameVi || blank.id}`;
    }
    if (glbUrlEl) glbUrlEl.textContent = url;
    renderPreviewInspection(undefined);
    renderPreviewColors();
    syncPreviewColorModeUi(colorMode);
    glbModal.classList.remove('hidden');
    glbModal.classList.add('flex');

    previewStudio?.dispose();
    previewStudio = null;
    glbStageEl.replaceChildren();

    const syntaxErr = checkCustomGlbUrlSyntax(url);
    if (syntaxErr) {
      const msg = isEnLang() ? syntaxErr.messageEn : syntaxErr.messageVi;
      setPreviewOverlay('error', msg);
      setBlankGlbStatus(findBlankCard(idx), blank.id, { kind: 'err', text: `❌ ${syntaxErr.messageVi}` });
      return;
    }

    setPreviewOverlay('loading');
    try {
      const { ItsmeGarment3DStudio } = await import('./garment-3d-studio');
      if (myRun !== previewRunSeq) return;
      let loadedInfo: CustomGlbInspection | undefined;
      const studio = new ItsmeGarment3DStudio(glbStageEl, {
        strictCustomGlb: true,
        onCustomGlbStatus(status) {
          if (status.ok && status.inspection) loadedInfo = status.inspection;
        },
      });
      previewStudio = studio;
      studio.setFabricColor(previewHex);
      await studio.setBlankType({
        ...blank,
        customGlbUrl: url,
        customGlbColorMode: colorMode,
      });
      await studio.init();
      if (myRun !== previewRunSeq) {
        studio.dispose();
        return;
      }
      verifiedGlbUrls.add(url);
      const info = loadedInfo || studio.getCustomGlbInspection() || undefined;
      setPreviewOverlay('ready');
      renderPreviewInspection(info);
      const warnCard = info && info.warningsVi.length > 0;
      setBlankGlbStatus(
        findBlankCard(idx),
        blank.id,
        info
          ? warnCard
            ? {
                kind: 'warn',
                text: `⚠️ Đã xem thử OK (${formatGlbSizeMb(info.bytes, 'vi')}) — ${info.warningsVi[0]}`,
              }
            : {
                kind: 'ok',
                text: `✅ Đã xem thử OK (${formatGlbSizeMb(info.bytes, 'vi')}, ${info.compressionLabelVi}).`,
              }
          : { kind: 'ok', text: '✅ Đã xem thử file 3D thành công.' },
      );
    } catch (err: any) {
      if (myRun !== previewRunSeq) return;
      previewStudio?.dispose();
      previewStudio = null;
      const viMsg =
        err instanceof CustomGlbError
          ? err.messageVi
          : 'Không mở được file 3D này (file hỏng, bị chặn CORS hoặc máy chưa hỗ trợ WebGL).';
      const msg = err instanceof CustomGlbError && isEnLang() ? err.messageEn : viMsg;
      setPreviewOverlay('error', msg);
      setBlankGlbStatus(findBlankCard(idx), blank.id, { kind: 'err', text: `❌ ${viMsg}` });
    }
  }

  document.getElementById('aps-glb-preview-close')?.addEventListener('click', closeGlbPreview);
  glbModal?.addEventListener('click', (ev) => {
    if (ev.target === glbModal) closeGlbPreview();
  });
  const onGlbModalKeyDown = (ev: KeyboardEvent) => {
    if (ev.key === 'Escape' && glbModal && !glbModal.classList.contains('hidden')) {
      ev.preventDefault();
      closeGlbPreview();
    }
  };
  window.addEventListener('keydown', onGlbModalKeyDown);

  glbModal?.querySelectorAll<HTMLButtonElement>('[data-aps-glb-mode]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const mode = normalizeCustomGlbColorMode(btn.dataset.apsGlbMode);
      syncPreviewColorModeUi(mode);
      if (previewBlankIndex === null) return;
      const blank = cfg.blanks[previewBlankIndex];
      if (!blank) return;
      const prevMode = normalizeCustomGlbColorMode(blank.customGlbColorMode);
      if (mode === 'keep-file') blank.customGlbColorMode = 'keep-file';
      else delete blank.customGlbColorMode;
      const cardSelect = findBlankCard(previewBlankIndex)?.querySelector<HTMLSelectElement>(
        '[data-key="customGlbColorMode"]',
      );
      if (cardSelect) cardSelect.value = mode;
      if (mode !== prevMode) markUnsaved();
      if (previewStudio) {
        try {
          await previewStudio.setBlankType({
            ...blank,
            customGlbUrl: String(blank.customGlbUrl || '').trim(),
            customGlbColorMode: mode,
          });
          previewStudio.setFabricColor(previewHex);
        } catch (err: any) {
          if (err instanceof CustomGlbError) toast(`❌ ${err.messageVi}`);
        }
      }
    });
  });

  glbColorsEl?.addEventListener('click', (ev) => {
    const btn = (ev.target as HTMLElement).closest<HTMLButtonElement>('[data-aps-glb-hex]');
    if (!btn?.dataset.apsGlbHex) return;
    previewHex = btn.dataset.apsGlbHex;
    renderPreviewColors();
    previewStudio?.setFabricColor(previewHex);
  });
  glbColorInput?.addEventListener('input', () => {
    previewHex = glbColorInput.value;
    renderPreviewColors();
    previewStudio?.setFabricColor(previewHex);
  });
  document.getElementById('aps-glb-view-front')?.addEventListener('click', () => {
    previewSpin = false;
    glbSpinBtn?.classList.remove('is-on');
    glbSpinBtn?.setAttribute('aria-pressed', 'false');
    previewStudio?.setAutoSpin(false);
    previewStudio?.focusArea('front');
  });
  document.getElementById('aps-glb-view-back')?.addEventListener('click', () => {
    previewSpin = false;
    glbSpinBtn?.classList.remove('is-on');
    glbSpinBtn?.setAttribute('aria-pressed', 'false');
    previewStudio?.setAutoSpin(false);
    previewStudio?.focusArea('back');
  });
  glbSpinBtn?.addEventListener('click', () => {
    previewSpin = !previewSpin;
    glbSpinBtn.classList.toggle('is-on', previewSpin);
    glbSpinBtn.setAttribute('aria-pressed', String(previewSpin));
    previewStudio?.setAutoSpin(previewSpin);
  });

  document.addEventListener(
    'astro:before-swap',
    () => {
      disposed = true;
      closeGlbPreview();
      window.removeEventListener('keydown', onGlbModalKeyDown);
      if (glbModal?.parentElement === document.body) glbModal.remove();
      upBgCtrl.cancelBatch();
      upBgCtrl.disposeMany(upQueue.map((item) => item.bg));
      upQueue = [];
    },
    { once: true },
  );
  $('aps-add-blank').addEventListener('click', () => {
    cfg.blanks.push({
      ...structuredClone(DEFAULTS.blanks[0]),
      id: `custom-${Date.now().toString(36)}`,
      nameVi: 'Mẫu phôi mới',
      nameEn: '',
      fabricNoteVi: '',
      fabricNoteEn: '',
    });
    renderBlanks();
    renderPriceTable();
    markUnsaved();
    $('aps-blanks').lastElementChild?.querySelector<HTMLInputElement>('[data-key="nameVi"]')?.select();
  });
  $('aps-reset-blanks').addEventListener('click', () => {
    if (!window.confirm(`Bỏ mọi chỉnh sửa về áo phôi và trở lại ${DEFAULTS.blanks.length} phôi gốc?`)) return;
    cfg.blanks = structuredClone(DEFAULTS.blanks);
    cfg.defaultBlankId = DEFAULTS.defaultBlankId;
    cfg.blankOrder = [];
    cfg.pinnedBlanks = [];
    renderBlanks();
    renderPriceTable();
    markUnsaved();
  });
  // Arranged on the website in another tab: a later save here must not bring the old order back
  window.addEventListener('storage', (ev) => {
    if (ev.key !== BLANK_ORDER_KEY || !ev.newValue || stored === undefined) return;
    const order = JSON.parse(ev.newValue);
    Object.assign(stored, order);
    Object.assign(cfg, structuredClone(order));
    renderBlanks();
    renderPriceTable();
  });

  /* ---------- Reference price & size table ---------- */

  function makeEmptyPriceLine(preset?: BlankGarmentPreset): StudioPriceLine {
    return {
      id: `line-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      enabled: true,
      nameVi: preset?.nameVi || '',
      nameEn: preset?.nameEn || '',
      blankIds: preset ? [preset.id] : [],
      blankPrice: null,
      print1SidePrice: null,
      print2SidesPrice: null,
      extraSidePrice: null,
      largePrintSurcharge: null,
      largePrintMinWidthCm: null,
      bulkDiscounts: [],
      noteVi: '',
      noteEn: '',
      sizes: [],
    };
  }

  function priceLineSummaryText(line: StudioPriceLine): string {
    const parts: string[] = [];
    if (line.blankPrice !== null && line.blankPrice > 0) parts.push(`Áo trơn ${formatVnd(line.blankPrice)}`);
    if (line.print1SidePrice !== null && line.print1SidePrice > 0) parts.push(`In 1 mặt ${formatVnd(line.print1SidePrice)}`);
    if (line.print2SidesPrice !== null && line.print2SidesPrice > 0) parts.push(`In 2 mặt ${formatVnd(line.print2SidesPrice)}`);
    const validTiers = line.bulkDiscounts.filter(
      (t) => t.minQty >= 2 && t.value >= 1 && (t.type === 'amount' || t.value < 100),
    );
    if (validTiers.length) parts.push(validTiers.map((t) => formatDiscountTier(t)).join(', '));
    return parts.length
      ? `💡 Xem nhanh: ${parts.join(' • ')}`
      : 'ℹ️ Chưa nhập giá — dòng này sẽ không hiện giá với khách.';
  }

  function parseDraftNumber(raw: string): number | null {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const n = Number(trimmed);
    return Number.isFinite(n) ? Math.round(n) : null;
  }

  function renderBlankQuickPicker() {
    if (!addPriceFromBlank) return;
    const sorted = sortBlanks(cfg.blanks, cfg);
    addPriceFromBlank.innerHTML =
      '<option value="">+ Tạo dòng nhanh từ phôi có sẵn...</option>' +
      sorted.map((b) => `<option value="${esc(b.id)}">${esc(b.nameVi)}</option>`).join('');
  }

  function renderPriceLineCard(line: StudioPriceLine, idx: number, total: number, sortedBlanks: BlankGarmentPreset[]): string {
    const first = idx === 0;
    const last = idx === total - 1;
    const moveBtn = (dir: RowMoveDirection, icon: string, label: string, off: boolean) =>
      `<button type="button" data-price-move="${dir}" title="${label}" aria-label="${label}" ${off ? 'disabled' : ''} class="aps-btn aps-touch min-w-11 justify-center px-2">${icon}</button>`;

    const tiersHtml = line.bulkDiscounts.length
      ? line.bulkDiscounts
          .map(
            (tier, tIdx) => `
          <div class="flex flex-wrap items-center gap-2 rounded-lg border border-rule/70 bg-paper-2/50 p-2 text-xs" data-tier-idx="${tIdx}">
            <span class="text-muted">Từ</span>
            <input type="number" inputmode="numeric" min="2" step="1" data-tier-field="minQty" aria-label="Số lượng áo tối thiểu" class="aps-input aps-touch w-20" value="${tier.minQty || ''}" placeholder="5" />
            <span class="text-muted">áo, giảm</span>
            <input type="number" inputmode="numeric" min="1" step="1" data-tier-field="value" aria-label="Mức giảm" class="aps-input aps-touch w-24" value="${tier.value || ''}" placeholder="${tier.type === 'percent' ? '10' : '20000'}" />
            <select data-tier-field="type" aria-label="Đơn vị giảm" class="aps-input aps-touch w-24">
              <option value="percent" ${tier.type === 'percent' ? 'selected' : ''}>%</option>
              <option value="amount" ${tier.type === 'amount' ? 'selected' : ''}>đ/áo</option>
            </select>
            <button type="button" data-price-remove-tier aria-label="Xóa mức giảm" class="aps-btn aps-touch ml-auto min-w-11 justify-center px-2 text-red-400">✕</button>
          </div>`,
          )
          .join('')
      : '<p class="text-[11px] text-muted">Chưa có mức giảm theo số lượng.</p>';

    const sizesHtml = line.sizes.length
      ? `<div class="hidden gap-2 px-2 text-[11px] font-medium text-muted sm:grid sm:grid-cols-[5.5rem_repeat(4,minmax(0,1fr))_2.75rem]">
          <span>Size</span><span>Cao từ (cm)</span><span>Cao đến (cm)</span><span>Nặng từ (kg)</span><span>Nặng đến (kg)</span><span></span>
        </div>` +
        line.sizes
          .map(
            (s, sIdx) => `
          <div class="aps-price-size-grid rounded-lg border border-rule/70 bg-paper-2/50 p-2" data-size-idx="${sIdx}">
            <div class="aps-price-size-top">
              <label class="min-w-0 flex-1">
                <span class="aps-label sm:hidden">Size</span>
                <input type="text" data-size-field="size" aria-label="Tên size" class="aps-input aps-touch" value="${esc(s.size)}" placeholder="S, M, L..." />
              </label>
              <button type="button" data-price-remove-size aria-label="Xóa size ${esc(s.size)}" class="aps-btn aps-touch aps-price-size-del min-w-11 shrink-0 justify-center px-2 text-red-400">✕</button>
            </div>
            <label class="min-w-0">
              <span class="aps-label sm:hidden">Cao từ (cm)</span>
              <input type="number" inputmode="numeric" min="50" max="250" step="1" data-size-num="heightMin" aria-label="Chiều cao tối thiểu (cm)" class="aps-input aps-touch" value="${s.heightMin ?? ''}" placeholder="cm" />
            </label>
            <label class="min-w-0">
              <span class="aps-label sm:hidden">Cao đến (cm)</span>
              <input type="number" inputmode="numeric" min="50" max="250" step="1" data-size-num="heightMax" aria-label="Chiều cao tối đa (cm)" class="aps-input aps-touch" value="${s.heightMax ?? ''}" placeholder="cm" />
            </label>
            <label class="min-w-0">
              <span class="aps-label sm:hidden">Nặng từ (kg)</span>
              <input type="number" inputmode="numeric" min="10" max="250" step="1" data-size-num="weightMin" aria-label="Cân nặng tối thiểu (kg)" class="aps-input aps-touch" value="${s.weightMin ?? ''}" placeholder="kg" />
            </label>
            <label class="min-w-0">
              <span class="aps-label sm:hidden">Nặng đến (kg)</span>
              <input type="number" inputmode="numeric" min="10" max="250" step="1" data-size-num="weightMax" aria-label="Cân nặng tối đa (kg)" class="aps-input aps-touch" value="${s.weightMax ?? ''}" placeholder="kg" />
            </label>
          </div>`,
          )
          .join('')
      : '<p class="text-[11px] text-muted">Chưa có dòng size. Bấm "+ Thêm size" hoặc "+ Tạo nhanh S → 2XL" để nhập chiều cao và cân nặng.</p>';

    const blankChecks = sortedBlanks
      .map(
        (b) => `
        <label class="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-rule/70 bg-paper px-2.5 py-1.5 text-xs text-ink">
          <input type="checkbox" data-price-blank-id="${esc(b.id)}" class="h-4 w-4 shrink-0 accent-emerald-400" ${line.blankIds.includes(b.id) ? 'checked' : ''} />
          <span class="truncate">${esc(b.nameVi)}</span>
        </label>`,
      )
      .join('');

    return `
      <div class="aps-item space-y-3 ${line.enabled ? '' : 'is-off'}" data-price-row="${idx}" data-price-id="${esc(line.id)}">
        <div class="flex flex-wrap items-center gap-2 text-xs font-semibold text-ink">
          <span class="rounded-full border border-rule px-2.5 py-1 text-muted">#${idx + 1}</span>
          <div class="flex flex-wrap gap-1.5">
            ${moveBtn('top', '⤒', 'Đưa lên đầu', first)}
            ${moveBtn('up', '↑', 'Lên 1 dòng', first)}
            ${moveBtn('down', '↓', 'Xuống 1 dòng', last)}
            ${moveBtn('bottom', '⤓', 'Đưa xuống cuối', last)}
          </div>
          <label class="flex min-h-11 cursor-pointer items-center gap-2 px-1">
            <input type="checkbox" data-price-field="enabled" class="h-5 w-5 accent-emerald-400" ${line.enabled ? 'checked' : ''} />
            <span>Đang bật</span>
          </label>
          <button type="button" data-price-remove class="aps-btn aps-touch ml-auto text-red-400" aria-label="Xóa dòng ${esc(line.nameVi || `#${idx + 1}`)}">✕ Xóa</button>
        </div>

        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label class="min-w-0">
            <span class="aps-label">Tên dòng áo (Tiếng Việt) *</span>
            <input type="text" data-price-field="nameVi" class="aps-input aps-touch" value="${esc(line.nameVi)}" placeholder="Vd: Áo thun Oversize 250gsm" />
          </label>
          <label class="min-w-0">
            <span class="aps-label">Tên dòng áo (English)</span>
            <input type="text" data-price-field="nameEn" class="aps-input aps-touch" value="${esc(line.nameEn)}" placeholder="e.g. Oversize Tee 250gsm" />
          </label>
        </div>

        <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label class="min-w-0">
            <span class="aps-label">Giá áo trơn (đ)</span>
            <input type="number" inputmode="numeric" min="0" step="1000" data-price-num="blankPrice" class="aps-input aps-touch" value="${line.blankPrice ?? ''}" placeholder="Trống = không hiện" />
          </label>
          <label class="min-w-0">
            <span class="aps-label">Áo + in 1 mặt (đ)</span>
            <input type="number" inputmode="numeric" min="0" step="1000" data-price-num="print1SidePrice" class="aps-input aps-touch" value="${line.print1SidePrice ?? ''}" placeholder="Trống = không hiện" />
          </label>
          <label class="min-w-0">
            <span class="aps-label">Áo + in 2 mặt (đ)</span>
            <input type="number" inputmode="numeric" min="0" step="1000" data-price-num="print2SidesPrice" class="aps-input aps-touch" value="${line.print2SidesPrice ?? ''}" placeholder="Trống = không hiện" />
          </label>
        </div>

        <p data-price-preview class="rounded-lg bg-paper-2/60 px-3 py-2 text-[11px] leading-relaxed text-muted">${esc(priceLineSummaryText(line))}</p>

        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label class="min-w-0">
            <span class="aps-label">Ghi chú cho khách (Tiếng Việt)</span>
            <input type="text" data-price-field="noteVi" class="aps-input aps-touch" value="${esc(line.noteVi)}" placeholder="Vd: Cotton 100% 250gsm • Giá tham khảo" />
          </label>
          <label class="min-w-0">
            <span class="aps-label">Ghi chú cho khách (English)</span>
            <input type="text" data-price-field="noteEn" class="aps-input aps-touch" value="${esc(line.noteEn)}" placeholder="e.g. 100% cotton 250gsm • Reference price" />
          </label>
        </div>

        <div class="space-y-2 rounded-xl border border-rule/80 bg-paper-2/30 p-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="text-xs font-semibold text-ink">🏷️ Giảm theo số lượng</span>
            <button type="button" data-price-add-tier class="aps-btn aps-touch">+ Thêm mức giảm</button>
          </div>
          <div class="space-y-2">${tiersHtml}</div>
        </div>

        <div class="space-y-2 rounded-xl border border-rule/80 bg-paper-2/30 p-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="text-xs font-semibold text-ink">📏 Bảng size (chiều cao &amp; cân nặng)</span>
            <div class="flex flex-wrap gap-2">
              <button type="button" data-price-add-size class="aps-btn aps-touch">+ Thêm size</button>
              <button type="button" data-price-fill-sizes class="aps-btn aps-touch">+ Tạo nhanh S → 2XL</button>
            </div>
          </div>
          <div class="space-y-2">${sizesHtml}</div>
        </div>

        <details class="aps-price-adv rounded-xl border border-rule/80 bg-paper-2/30 px-3 py-1" data-price-adv ${openPriceAdvanced.has(line.id) ? 'open' : ''}>
          <summary class="flex min-h-11 cursor-pointer items-center gap-2 text-xs font-semibold text-muted">
            <span class="min-w-0 flex-1">⚙️ Gắn phôi 3D &amp; tùy chọn thêm (mặt thứ 3+, hình lớn)</span>
            <span data-price-adv-count class="shrink-0 text-[11px] text-accent">${line.blankIds.length ? `(${line.blankIds.length} phôi)` : ''}</span>
          </summary>
          <div class="space-y-3 pb-3 pt-2">
            <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label class="min-w-0">
                <span class="aps-label">Phụ thu mặt thứ 3+ (tay/mũ, đ)</span>
                <input type="number" inputmode="numeric" min="0" step="1000" data-price-num="extraSidePrice" class="aps-input aps-touch" value="${line.extraSidePrice ?? ''}" placeholder="Không bắt buộc" />
              </label>
              <label class="min-w-0">
                <span class="aps-label">Phụ thu hình lớn (đ/mặt)</span>
                <input type="number" inputmode="numeric" min="0" step="1000" data-price-num="largePrintSurcharge" class="aps-input aps-touch" value="${line.largePrintSurcharge ?? ''}" placeholder="Không bắt buộc" />
              </label>
              <label class="min-w-0">
                <span class="aps-label">Tính hình lớn từ (cm)</span>
                <input type="number" inputmode="numeric" min="1" max="100" step="1" data-price-num="largePrintMinWidthCm" class="aps-input aps-touch" value="${line.largePrintMinWidthCm ?? ''}" placeholder="Mặc định 30" />
              </label>
            </div>
            <div class="space-y-2">
              <p class="text-[11px] font-medium text-muted">Áp dụng dòng giá &amp; bảng size này khi khách chọn phôi 3D:</p>
              <div class="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">${blankChecks}</div>
            </div>
          </div>
        </details>
      </div>`;
  }

  function renderPriceTable() {
    renderBlankQuickPicker();
    const countEl = document.getElementById('aps-price-count');
    const emptyEl = document.getElementById('aps-price-empty');
    const enabledCount = cfg.priceTable.filter((line) => line.enabled).length;
    if (countEl) {
      countEl.textContent = cfg.priceTable.length
        ? `(${enabledCount}/${cfg.priceTable.length} dòng đang bật)`
        : '(chưa có dòng nào)';
    }
    if (emptyEl) {
      emptyEl.textContent = cfg.priceTable.length
        ? ''
        : 'Bảng giá đang để trống (web không tự bịa giá). Bấm "+ Thêm dòng áo" hoặc chọn phôi có sẵn bên dưới để nhập giá và bảng size thật của shop.';
    }
    if (!priceLinesEl) return;
    const sortedBlanks = sortBlanks(cfg.blanks, cfg);
    priceLinesEl.innerHTML = cfg.priceTable
      .map((line, idx) => renderPriceLineCard(line, idx, cfg.priceTable.length, sortedBlanks))
      .join('');
  }

  addPriceBtn?.addEventListener('click', () => {
    cfg.priceTable.push(makeEmptyPriceLine());
    renderPriceTable();
    markUnsaved();
    priceLinesEl?.lastElementChild?.querySelector<HTMLInputElement>('[data-price-field="nameVi"]')?.focus();
  });

  addPriceFromBlank?.addEventListener('change', () => {
    const blankId = addPriceFromBlank.value;
    addPriceFromBlank.value = '';
    if (!blankId) return;
    const preset = cfg.blanks.find((b) => b.id === blankId);
    if (!preset) return;
    cfg.priceTable.push(makeEmptyPriceLine(preset));
    renderPriceTable();
    markUnsaved();
    priceLinesEl?.lastElementChild?.querySelector<HTMLInputElement>('[data-price-num="blankPrice"]')?.focus();
  });

  priceLinesEl?.addEventListener('toggle', (ev) => {
    const details = ev.target as HTMLDetailsElement;
    if (!details.matches('[data-price-adv]')) return;
    const id = details.closest<HTMLElement>('[data-price-id]')?.dataset.priceId;
    if (!id) return;
    if (details.open) openPriceAdvanced.add(id);
    else openPriceAdvanced.delete(id);
  }, true);

  priceLinesEl?.addEventListener('input', (ev) => {
    const el = ev.target as HTMLInputElement | HTMLSelectElement;
    const card = el.closest<HTMLElement>('[data-price-row]');
    if (!card) return;
    const line = cfg.priceTable[Number(card.dataset.priceRow)];
    if (!line) return;

    if (el.dataset.priceField) {
      const key = el.dataset.priceField as 'enabled' | 'nameVi' | 'nameEn' | 'noteVi' | 'noteEn';
      if (key === 'enabled') {
        line.enabled = (el as HTMLInputElement).checked;
        card.classList.toggle('is-off', !line.enabled);
        const countEl = document.getElementById('aps-price-count');
        if (countEl) countEl.textContent = `(${cfg.priceTable.filter((x) => x.enabled).length}/${cfg.priceTable.length} dòng đang bật)`;
      } else {
        line[key] = el.value;
      }
      markUnsaved();
      return;
    }

    if (el.dataset.priceNum) {
      const key = el.dataset.priceNum as
        | 'blankPrice'
        | 'print1SidePrice'
        | 'print2SidesPrice'
        | 'extraSidePrice'
        | 'largePrintSurcharge'
        | 'largePrintMinWidthCm';
      line[key] = parseDraftNumber(el.value);
      const preview = card.querySelector<HTMLElement>('[data-price-preview]');
      if (preview) preview.textContent = priceLineSummaryText(line);
      markUnsaved();
      return;
    }

    if (el.dataset.tierField) {
      const tierEl = el.closest<HTMLElement>('[data-tier-idx]');
      const tier = tierEl ? line.bulkDiscounts[Number(tierEl.dataset.tierIdx)] : undefined;
      if (!tier) return;
      const key = el.dataset.tierField;
      if (key === 'type') {
        tier.type = (el.value === 'amount' ? 'amount' : 'percent') as DiscountType;
        const valInput = tierEl?.querySelector<HTMLInputElement>('[data-tier-field="value"]');
        if (valInput) valInput.placeholder = tier.type === 'percent' ? '10' : '20000';
      } else if (key === 'minQty') {
        tier.minQty = parseDraftNumber(el.value) ?? 0;
      } else if (key === 'value') {
        tier.value = parseDraftNumber(el.value) ?? 0;
      }
      const preview = card.querySelector<HTMLElement>('[data-price-preview]');
      if (preview) preview.textContent = priceLineSummaryText(line);
      markUnsaved();
      return;
    }

    if (el.dataset.sizeField === 'size') {
      const sizeEl = el.closest<HTMLElement>('[data-size-idx]');
      const row = sizeEl ? line.sizes[Number(sizeEl.dataset.sizeIdx)] : undefined;
      if (!row) return;
      row.size = el.value;
      markUnsaved();
      return;
    }

    if (el.dataset.sizeNum) {
      const sizeEl = el.closest<HTMLElement>('[data-size-idx]');
      const row = sizeEl ? line.sizes[Number(sizeEl.dataset.sizeIdx)] : undefined;
      if (!row) return;
      const key = el.dataset.sizeNum as 'heightMin' | 'heightMax' | 'weightMin' | 'weightMax';
      row[key] = parseDraftNumber(el.value);
      markUnsaved();
      return;
    }

    if (el.dataset.priceBlankId) {
      const blankId = el.dataset.priceBlankId;
      const checked = (el as HTMLInputElement).checked;
      line.blankIds = checked
        ? [...new Set([...line.blankIds, blankId])]
        : line.blankIds.filter((id) => id !== blankId);
      const countSpan = card.querySelector<HTMLElement>('[data-price-adv-count]');
      if (countSpan) countSpan.textContent = line.blankIds.length ? `(${line.blankIds.length} phôi)` : '';
      markUnsaved();
    }
  });

  priceLinesEl?.addEventListener('click', (ev) => {
    const btn = (ev.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!btn) return;
    const card = btn.closest<HTMLElement>('[data-price-row]');
    if (!card) return;
    const idx = Number(card.dataset.priceRow);
    const line = cfg.priceTable[idx];
    if (!line) return;

    if (btn.dataset.priceMove) {
      cfg.priceTable = moveArrayItem(cfg.priceTable, idx, btn.dataset.priceMove as RowMoveDirection);
      renderPriceTable();
      markUnsaved();
      return;
    }

    if ('priceRemove' in btn.dataset) {
      const hasData = Boolean(
        line.nameVi.trim() || hasAnyPrice(line) || line.bulkDiscounts.length || line.sizes.length,
      );
      if (hasData && !window.confirm(`Xóa dòng "${line.nameVi.trim() || `#${idx + 1}`}" khỏi bảng giá?`)) return;
      openPriceAdvanced.delete(line.id);
      cfg.priceTable.splice(idx, 1);
      renderPriceTable();
      markUnsaved();
      return;
    }

    if ('priceAddTier' in btn.dataset) {
      line.bulkDiscounts.push({ minQty: 0, type: 'percent', value: 0 });
      renderPriceTable();
      markUnsaved();
      const updatedCard = priceLinesEl.querySelector<HTMLElement>(`[data-price-row="${idx}"]`);
      updatedCard?.querySelector<HTMLInputElement>('[data-tier-idx]:last-child [data-tier-field="minQty"]')?.focus();
      return;
    }

    if ('priceRemoveTier' in btn.dataset) {
      const tierIdx = Number(btn.closest<HTMLElement>('[data-tier-idx]')?.dataset.tierIdx);
      if (Number.isInteger(tierIdx) && tierIdx >= 0) {
        line.bulkDiscounts.splice(tierIdx, 1);
        renderPriceTable();
        markUnsaved();
      }
      return;
    }

    if ('priceAddSize' in btn.dataset) {
      line.sizes.push({ size: '', heightMin: null, heightMax: null, weightMin: null, weightMax: null });
      renderPriceTable();
      markUnsaved();
      const updatedCard = priceLinesEl.querySelector<HTMLElement>(`[data-price-row="${idx}"]`);
      updatedCard?.querySelector<HTMLInputElement>('[data-size-idx]:last-child [data-size-field="size"]')?.focus();
      return;
    }

    if ('priceFillSizes' in btn.dataset) {
      const existing = new Set(line.sizes.map((s) => s.size.trim().toUpperCase()));
      let added = 0;
      for (const label of COMMON_SIZE_LABELS.slice(0, 5)) {
        if (existing.has(label)) continue;
        line.sizes.push({ size: label, heightMin: null, heightMax: null, weightMin: null, weightMax: null });
        added++;
      }
      if (!added) {
        toast('ℹ️ Dòng này đã có đủ các size S → 2XL.');
        return;
      }
      renderPriceTable();
      markUnsaved();
      return;
    }

    if ('priceRemoveSize' in btn.dataset) {
      const sizeIdx = Number(btn.closest<HTMLElement>('[data-size-idx]')?.dataset.sizeIdx);
      if (Number.isInteger(sizeIdx) && sizeIdx >= 0) {
        line.sizes.splice(sizeIdx, 1);
        renderPriceTable();
        markUnsaved();
      }
    }
  });

  /* ---------- Print library ---------- */

  const isUpload = (meta?: PrintOverrideMeta) => Boolean(meta?.r2Key || meta?.driveId || meta?.src);

  function ensureFreeCatalog() {
    if (freeLoaded || freeLoading) return;
    const readyNow = freePrintsNow();
    if (readyNow.length) {
      setFreeCatalog(readyNow);
      freeLoaded = true;
      if (!disposed) renderPrints();
      return;
    }
    freeLoading = true;
    void loadFreePrints()
      .then((list) => {
        setFreeCatalog(list);
        freeLoaded = true;
        if (!disposed) renderPrints();
      })
      .catch(() => {})
      .finally(() => {
        freeLoading = false;
      });
  }

  /** Every print, hidden ones included. */
  function allPrints(): PrintLibraryItem[] {
    const shown = Object.entries(cfg.printOverrides).map(([code, meta]) => [code, { ...meta, hidden: false }]);
    const { codes, demotedCodes } = options.pins();
    const live = { pinnedDesigns: codes, demotedDesigns: demotedCodes };
    return mergePrintsWithLiveOverrides(catalogList(), { printOverrides: Object.fromEntries(shown) }, { live });
  }

  /** The prints customers see, in the order of /kho-hinh-in-2d */
  function listPrints(): PrintLibraryItem[] {
    const time = (p: PrintLibraryItem) => Date.parse(p.uploadedAt || p.date || '') || 0;
    return allPrints()
      .filter((p) => !cfg.printOverrides[p.code]?.hidden && (p.r2Key || p.src || p.driveId))
      .sort((a, b) => a.place - b.place || time(b) - time(a));
  }

  /** Records a change of one print and forgets whatever equals the original again. */
  function editPrint(code: string, patch: Partial<PrintOverrideMeta>) {
    const meta: PrintOverrideMeta = { ...cfg.printOverrides[code], ...patch, code };
    const original = findInCatalog(code);
    if (!meta.title || meta.title === original?.title) delete meta.title;
    if (!meta.categories?.length || same(meta.categories, original?.categories)) delete meta.categories;
    if (!meta.hidden) delete meta.hidden;
    if (Object.keys(meta).length > 1) cfg.printOverrides[code] = meta;
    else delete cfg.printOverrides[code];
    markUnsaved();
  }

  const styleOptions = ALL_STYLES.map((s) => `<option value="${esc(s.en)}">${esc(s.vi)}</option>`).join('');

  let onlyFreePrints = false;
  if (searchInput.parentElement) {
    let row = searchInput.parentElement.hasAttribute('data-aps-search-row')
      ? searchInput.parentElement
      : null;
    if (!row) {
      row = document.createElement('div');
      row.dataset.apsSearchRow = '';
      row.className = 'flex flex-wrap items-center gap-2';
      searchInput.before(row);
      row.append(searchInput);
    }
    searchInput.style.flex = '1 1 12rem';
    searchInput.style.width = 'auto';
    row.querySelectorAll('[data-aps-free-filter]').forEach((el) => el.remove());
    const freeFilterBtn = document.createElement('button');
    freeFilterBtn.type = 'button';
    freeFilterBtn.dataset.apsFreeFilter = '';
    freeFilterBtn.className = 'aps-btn aps-touch shrink-0';
    freeFilterBtn.setAttribute('aria-pressed', 'false');
    freeFilterBtn.textContent = '🎁 Chỉ hình miễn phí';
    freeFilterBtn.addEventListener('click', () => {
      onlyFreePrints = !onlyFreePrints;
      freeFilterBtn.classList.toggle('is-on', onlyFreePrints);
      freeFilterBtn.setAttribute('aria-pressed', String(onlyFreePrints));
      shownPrints = PRINTS_PER_PAGE;
      if (onlyFreePrints && !freeLoaded) ensureFreeCatalog();
      renderPrints();
    });
    row.append(freeFilterBtn);
  }

  ensureFreeCatalog();

  function printCard(p: PrintLibraryItem): string {
    const meta = cfg.printOverrides[p.code];
    const free = asFreePrint(p);
    const freeSource = free ? safeSourceUrl(free.source) : '';
    const freeBadgeHtml = free
      ? `<p class="text-[11px] leading-snug text-muted">🎁 Miễn phí${free.license ? ` · ${esc(free.license)}` : ''}${
          freeSource
            ? ` · <a href="${esc(freeSource)}" target="_blank" rel="noopener noreferrer" class="underline hover:text-accent">Nguồn</a>`
            : ''
        }</p>`
      : '';
    const hideLabel = free
      ? meta?.hidden
        ? '↩️ Lấy lại'
        : '🗑️ Xóa khỏi kho'
      : meta?.hidden
        ? '🚫 Đang ẩn'
        : '👁️ Đang hiện';
    const thumbKey = String(free?.thumbKey || p.thumbKey || '').trim();
    const picSrc = thumbKey ? '' : p.src;
    const picR2Key = thumbKey || p.r2Key || '';
    const picture = getPrintImageCandidates({ src: picSrc, r2Key: picR2Key, driveId: p.driveId }, storage(), 360)[0];
    const styles = p.categories
      .map((c) => `<button type="button" data-drop-style="${esc(c)}" title="Bỏ phong cách này" class="rounded-full border border-rule px-2 py-0.5 text-[11px] text-muted hover:text-red-400">${esc(styleName(c))} ✕</button>`)
      .join('');
    return `
      <div class="aps-item flex gap-3 ${meta?.hidden ? 'is-off' : ''}" data-print="${esc(p.code)}">
        <div class="cps-print-pic h-24 w-24 shrink-0 self-start overflow-hidden rounded-xl">
          <img alt="${esc(p.code)}" loading="lazy" decoding="async" data-multi-cdn-img data-width="360" src="${esc(picture?.url)}"
            data-cld-src="${esc(providerOfUrl(picSrc) === 'cloudinary' ? picSrc : '')}" data-drive-id="${esc(p.driveId)}" data-r2-key="${esc(picR2Key)}" />
        </div>
        <div class="min-w-0 flex-1 space-y-2">
          <p class="text-xs font-semibold text-ink">${esc(p.code)}${p.parentCode ? ` <span class="font-normal text-muted">của ${esc(p.parentCode)}</span>` : ''}</p>
          ${freeBadgeHtml}
          <input type="text" data-print-title aria-label="Tên hình in ${esc(p.code)}" class="aps-input" value="${esc(p.title)}" />
          <div class="flex flex-wrap gap-1">${styles}
            <select data-add-style aria-label="Thêm phong cách cho ${esc(p.code)}" class="max-w-full rounded-full border border-rule bg-paper px-2 py-0.5 text-[11px] text-muted"><option value="">+ Phong cách</option>${styleOptions}</select>
          </div>
          <div class="flex flex-wrap gap-1.5">
            <button type="button" data-pin class="aps-btn ${p.pinned ? 'is-on' : ''}" aria-pressed="${Boolean(p.pinned)}">⭐ ${p.pinned ? 'Đang ghim' : 'Ghim đầu'}</button>
            <button type="button" data-hide class="aps-btn">${hideLabel}</button>
            ${isUpload(meta) ? '<button type="button" data-delete-print class="aps-btn text-red-400">🗑️ Xóa</button>' : ''}
          </div>
        </div>
      </div>`;
  }

  function renderPrints() {
    const all = allPrints();
    const words = plain(searchInput.value).split(/\s+/).filter(Boolean);
    const found = all.filter((p) => {
      const free = asFreePrint(p);
      if (onlyFreePrints && !free) return false;
      const text = plain(
        [
          p.code,
          p.parentCode,
          p.title,
          free ? `mien phi ${free.license || ''} ${free.author || ''}` : '',
          ...p.categories,
          ...p.categories.map(styleName),
        ].join(' '),
      );
      return words.every((w) => text.includes(w));
    });
    const hidden = all.filter((p) => cfg.printOverrides[p.code]?.hidden).length;
    $('aps-print-count').textContent = `(${all.length} hình${hidden ? `, ${hidden} đang ẩn` : ''})`;
    $('aps-print-empty').textContent = found.length
      ? ''
      : onlyFreePrints && freeLoading
        ? '⏳ Đang tải kho hình miễn phí…'
        : all.length
          ? 'Không có hình nào khớp.'
          : 'Chưa có hình in nào. Tải lên ở khung trên, hoặc thả file C1, C2, 51-C1... vào Image-upload trên máy tính.';
    const list = $('aps-prints');
    list.innerHTML = found.slice(0, shownPrints).map(printCard).join('');
    applyMultiCdnToContainer(list, storage());
    $('aps-print-more').classList.toggle('hidden', found.length <= shownPrints);
  }

  searchInput.addEventListener('input', () => {
    shownPrints = PRINTS_PER_PAGE;
    renderPrints();
  });
  $('aps-print-more').addEventListener('click', () => {
    shownPrints += PRINTS_PER_PAGE;
    renderPrints();
  });
  $('aps-prints').addEventListener('change', (ev) => {
    const el = ev.target as HTMLInputElement | HTMLSelectElement;
    const code = el.closest<HTMLElement>('[data-print]')!.dataset.print!;
    if ('printTitle' in el.dataset) {
      editPrint(code, { title: el.value.trim() });
    } else if (el.value) {
      const now = allPrints().find((p) => p.code === code)!.categories;
      editPrint(code, { categories: [...new Set([...now, el.value])] });
    }
    renderPrints();
  });
  $('aps-prints').addEventListener('click', async (ev) => {
    const btn = (ev.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!btn) return;
    const code = btn.closest<HTMLElement>('[data-print]')!.dataset.print!;
    const meta = cfg.printOverrides[code];
    if ('pin' in btn.dataset) {
      btn.disabled = true; // saved at once, unlike the other edits
      try {
        await options.togglePin(code);
      } catch (err: any) {
        toast(`❌ ${err?.message || 'Chưa ghim được, hãy thử lại.'}`);
      }
    } else if ('hide' in btn.dataset) {
      editPrint(code, { hidden: !meta?.hidden });
    } else if (btn.dataset.dropStyle) {
      const now = allPrints().find((p) => p.code === code)!.categories;
      if (now.length === 1) return toast('⚠️ Mỗi hình cần ít nhất 1 phong cách. Hãy thêm phong cách mới trước khi bỏ cái này.');
      editPrint(code, { categories: now.filter((c) => c !== btn.dataset.dropStyle) });
    } else if ('deletePrint' in btn.dataset) {
      const back = findInCatalog(code) ? ' Hình cũ tải từ máy tính sẽ hiện lại.' : '';
      if (!window.confirm(`Xóa ${code} tải từ web khỏi kho hình in?${back}`)) return;
      delete cfg.printOverrides[code];
      removedPrints.push(code);
      markUnsaved();
    }
    renderPrints();
  });

  function nextFreeCode(shirt: string, extraTaken?: Set<string>): string {
    const taken = new Set([
      ...catalogCodes(),
      ...Object.keys(cfg.printOverrides),
      ...Object.keys(stored?.printOverrides || {}),
      ...(extraTaken ? Array.from(extraTaken) : []),
    ]);
    for (let n = shirt ? FIRST_FREE_NUMBER_OF_SHIRT : FIRST_FREE_NUMBER; ; n++) {
      const code = shirt ? `${shirt.replace('ITSME-', 'PRINT-')}-${n}` : `PRINT-${n}`;
      if (!taken.has(code)) return code;
    }
  }

  function resolveUploadQueueTargets() {
    const typedShirtRaw = normalizeDesignCode(upShirtInput?.value || '');
    const typedShirt = /^ITSME-\d+$/.test(typedShirtRaw) ? typedShirtRaw : '';
    const claimed = new Set<string>();
    const map = new Map<string, { code: string; parentCode: string; replace: boolean; named: ReturnType<typeof parsePrintCode> }>();
    for (const item of upQueue) {
      if (item.uploadedCode) {
        map.set(item.id, { code: item.uploadedCode, parentCode: '', replace: false, named: null });
        claimed.add(item.uploadedCode);
        continue;
      }
      const relParts = item.relPath.split(/[\\/]+/).filter(Boolean);
      const folderShirt = relParts.length >= 2 ? shirtCodeOfFolder(relParts[relParts.length - 2]) : '';
      const effectiveShirt = typedShirt || folderShirt;
      const stem = item.fileName.replace(/\.[^.]+$/, '');
      const named = parsePrintCode(stem, effectiveShirt);
      const code = named?.code || nextFreeCode(effectiveShirt, claimed);
      const parentCode = named ? named.parentCode : effectiveShirt;
      const replace = Boolean(findInCatalog(code)) || isUpload(cfg.printOverrides[code]);
      claimed.add(code);
      map.set(item.id, { code, parentCode, replace, named });
    }
    return map;
  }

  function renderUploadQueue() {
    if (!upQueueWrap || !upQueueList || !upQueueSummary) return;
    upQueueWrap.classList.toggle('hidden', upQueue.length === 0);
    if (upQueue.length === 0) return;

    const locked = busy || upWaitingBg;
    const targets = resolveUploadQueueTargets();
    const readyItems = upQueue.filter((x) => x.status === 'ready');
    const actionable = upQueue.filter((x) => x.status === 'ready' || x.status === 'error');
    const eligibleCount = actionable.filter((x) => isBgItemEligible(x.bg)).length;
    const doneCount = upQueue.filter((x) => x.status === 'done').length;

    upQueueSummary.textContent =
      `Đã chọn ${upQueue.length} hình in: ${readyItems.length} sẵn sàng` +
      `${doneCount > 0 ? ` • ${doneCount} đã đăng` : ''}`;

    syncAdminBgBatchButton(upBgAllBtn, actionable.length, eligibleCount, upBgCtrl.getBatchProgress(), locked);
    if (upClearBtn) upClearBtn.disabled = locked;
    if (upStartBtn) {
      upStartBtn.disabled = locked || stored === undefined || readyItems.length === 0;
      upStartBtn.textContent = upWaitingBg
        ? '⏳ Đang chờ tách nền xong…'
        : busy
          ? '⏳ Đang đăng hình in…'
          : `⬆️ Đăng ${readyItems.length} hình in lên Kho 2D`;
    }

    upQueueList.innerHTML = upQueue
      .map((item) => {
        const info = targets.get(item.id);
        const code = info?.code || item.fileName;
        const activeSrc =
          item.bg.bgStatus === 'removed' && item.bg.cutoutPreviewUrl
            ? item.bg.cutoutPreviewUrl
            : item.bg.originalPreviewUrl;
        const statusBadge =
          item.status === 'done'
            ? '<span class="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">✅ Đã lên Kho 2D</span>'
            : item.status === 'uploading'
              ? '<span class="rounded bg-cyan-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-700 dark:text-cyan-300">⏳ Đang tải…</span>'
              : item.status === 'skipped'
                ? '<span class="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">⏭️ Đã bỏ qua</span>'
                : item.status === 'error'
                  ? '<span class="rounded bg-red-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-red-600 dark:text-red-300">❌ Lỗi</span>'
                  : info?.replace
                    ? '<span class="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">🔄 Sẽ thay mã cũ</span>'
                    : '<span class="rounded bg-accent/18 px-1.5 py-0.5 text-[10px] font-semibold text-accent">🆕 Sẵn sàng</span>';
        const allowBg = item.status === 'ready' || item.status === 'error';
        const bgControls = renderAdminBgControlsHtml({
          itemId: item.id,
          bg: item.bg,
          prefix: 'aps',
          allowAction: allowBg,
          locked,
        });
        return `
          <div class="min-w-0 rounded-xl border border-rule bg-paper p-2.5 text-xs space-y-1.5">
            <div class="flex items-start gap-2">
              <div class="adm-bg-checker flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-rule p-0.5">
                <img src="${esc(activeSrc)}" alt="${esc(code)}" class="h-full w-full object-contain" />
              </div>
              <div class="min-w-0 flex-1">
                <p class="truncate font-mono font-bold text-ink" title="${esc(item.relPath)}">${esc(code)}</p>
                <p class="truncate text-[10px] text-muted" title="${esc(item.note || item.fileName)}">${esc(item.note || item.fileName)}</p>
                <div class="mt-0.5 flex flex-wrap items-center gap-1">${statusBadge}</div>
              </div>
              ${!locked ? `<button type="button" data-aps-q-rem="${esc(item.id)}" aria-label="Bỏ ${esc(item.fileName)}" class="cursor-pointer px-1 text-xs text-muted hover:text-red-400">✕</button>` : ''}
            </div>
            ${bgControls}
          </div>`;
      })
      .join('');
  }

  function addFilesToUploadQueue(rawFiles: File[]) {
    const log = $('aps-up-log');
    const files = rawFiles
      .filter((f) => f.type.startsWith('image/') || /\.(png|webp|jpe?g|avif|gif)$/i.test(f.name))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    if (!files.length) {
      log.textContent = '⚠️ Không tìm thấy file ảnh hợp lệ (PNG / WebP / JPG).';
      return;
    }

    const existingPaths = new Set(
      upQueue.filter((x) => x.status !== 'done').map((x) => x.relPath.toLowerCase()),
    );
    for (const file of files) {
      const relPath = String((file as any).webkitRelativePath || file.name);
      if (existingPaths.has(relPath.toLowerCase())) continue;
      existingPaths.add(relPath.toLowerCase());
      upQueue.push({
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        relPath,
        fileName: file.name,
        // Mục 2B là hình in 2D: KHÔNG vá lỗ thủng (giữ ruột chữ O, A, B)
        bg: upBgCtrl.createItem(file, false, renderUploadQueue),
        status: 'ready',
        note: '',
      });
    }
    log.textContent = '';
    renderUploadQueue();
    // Hình nào cũng đã trong suốt thì không có gì để tách: đăng luôn, khỏi bấm thêm
    const added = upQueue.filter((x) => x.status === 'ready');
    void upBgCtrl.allTransparent(added.map((x) => x.bg)).then((ok) => {
      const stillClean = upQueue.every((x) => x.status === 'done' || x.status === 'skipped' || (x.status === 'ready' && x.bg.alphaState === 'transparent'));
      if (ok && stillClean) void startUploadQueue();
    });
  }

  async function startUploadQueue() {
    if (busy || upWaitingBg) return;
    const log = $('aps-up-log');
    const lines: string[] = [];
    const say = (line: string) => {
      lines.push(line);
      log.textContent = lines.join('\n');
    };
    if (stored === undefined) {
      return say('⚠️ Chưa tải xong cấu hình Xưởng hình in từ Google Sheet. Hãy bấm "Tải lại Sheet" rồi thử lại.');
    }

    const typedShirt = normalizeDesignCode(upShirtInput?.value || '');
    if (typedShirt && !/^ITSME-\d+$/.test(typedShirt)) {
      return say('⚠️ Số áo chưa đúng, hãy nhập số như 51 hoặc để trống.');
    }
    const typedStyle = upStyleSelect?.value || '';

    if (upBgCtrl.isBusy()) {
      upWaitingBg = true;
      syncButtons();
      say('⏳ Đang chờ tách nền xong rồi tự động tải lên Kho hình in 2D…');
      await upBgCtrl.waitForAll();
      upWaitingBg = false;
    }

    const readyItems = upQueue.filter((x) => x.status === 'ready');
    if (!readyItems.length) {
      syncButtons();
      return;
    }

    setBusy(true);
    let done = 0;
    for (const [i, item] of readyItems.entries()) {
      const activeFile = item.bg.file;
      const step = `(${i + 1}/${readyItems.length}) ${activeFile.name}`;
      item.status = 'uploading';
      renderUploadQueue();
      try {
        const relParts = item.relPath.split(/[\\/]+/).filter(Boolean);
        const folderShirt = relParts.length >= 2 ? shirtCodeOfFolder(relParts[relParts.length - 2]) : '';
        const folderStyle = detectStyleFromRelPath(item.relPath);
        const effectiveShirt = typedShirt || folderShirt;
        const stem = item.fileName.replace(/\.[^.]+$/, '');
        const named = parsePrintCode(stem, effectiveShirt);
        const code = named?.code || nextFreeCode(effectiveShirt);
        const parentCode = named ? named.parentCode : effectiveShirt;
        const replace = Boolean(findInCatalog(code)) || isUpload(cfg.printOverrides[code]);
        if (replace && !window.confirm(`${code} đã có hình. Thay bằng "${activeFile.name}"?`)) {
          item.status = 'skipped';
          item.note = 'Giữ hình cũ';
          say(`⏭️ ${step}: giữ hình cũ.`);
          renderUploadQueue();
          continue;
        }
        const picture = await encodePrintFile(activeFile);
        if (picture.hasBackground && !window.confirm(`"${activeFile.name}" chưa tách nền: khách sẽ thấy cả khung nền quanh hình. Vẫn tải lên?`)) {
          item.status = 'skipped';
          item.note = 'Bỏ qua vì chưa tách nền';
          say(`⏭️ ${step}: bỏ qua vì chưa tách nền.`);
          renderUploadQueue();
          continue;
        }
        say(`⏳ ${step}: đang tải lên Kho hình in 2D thành ${code}...`);
        const stylePick = typedStyle || folderStyle;
        const inherited = stylePick ? [stylePick] : options.shirtStyles(parentCode);
        const res = await api({
          action: 'adminQuickUploadPrint',
          code,
          replace,
          parentCode,
          categories: inherited.length || replace ? inherited : ['Unisex'],
          title: replace ? '' : named ? `Hình in ${code.replace('PRINT-', '')}` : stem,
          base64: picture.base64,
          mimeType: picture.mimeType,
          ...(picture.hdBase64 ? { hdBase64: picture.hdBase64, hdMimeType: picture.hdMimeType } : {}),
        });
        // Edits of other prints that are not saved yet stay as they are
        cfg.printOverrides[code] = res.print;
        stored.printOverrides = { ...(stored.printOverrides || {}), [code]: res.print };
        removedPrints = removedPrints.filter((c) => c !== code);
        item.status = 'done';
        item.uploadedCode = code;
        const hdTag = res.hdSaved ? ' + bản 4K 💎' : '';
        item.note = `Đã lên Kho 2D (${picture.kb} KB)${res.r2Updated ? ' + R2 ⚡' : ' (Drive)'}${hdTag}`;
        lines.pop();
        say(`✅ ${step}: đã lên Kho hình in 2D với mã ${code} (${picture.kb} KB)${res.r2Updated ? ' + R2 ⚡' : ' (Google Drive)'}${hdTag}.`);
        done++;
        renderPrints();
      } catch (err: any) {
        if (lines.at(-1)?.startsWith('⏳')) lines.pop();
        item.status = 'error';
        item.note = err?.message || 'không tải được';
        say(`❌ ${step}: ${item.note}`);
      }
      renderUploadQueue();
    }
    try {
      if (done) {
        const edgePushed = await options.onStored(stored, false);
        say(`🚀 Hoàn tất ${done} hình in 2D đã lên trang /kho-hinh-in-2d${edgePushed ? ' (⚡ đã đồng bộ Cloudflare Edge tức thì!)' : '!'}`);
      }
    } finally {
      setBusy(false);
    }
  }

  upShirtInput?.addEventListener('input', () => {
    if (upQueue.length > 0) renderUploadQueue();
  });
  upStyleSelect?.addEventListener('change', () => {
    if (upQueue.length > 0) renderUploadQueue();
  });
  upQueueList?.addEventListener('click', (ev) => {
    const btn = (ev.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!btn || busy || upWaitingBg) return;
    if (btn.dataset.apsBgCut) {
      const found = upQueue.find((x) => x.id === btn.dataset.apsBgCut);
      if (found) void upBgCtrl.removeOne(found.bg, renderUploadQueue);
    } else if (btn.dataset.apsBgOrig) {
      const found = upQueue.find((x) => x.id === btn.dataset.apsBgOrig);
      if (found) upBgCtrl.restoreOne(found.bg, renderUploadQueue);
    } else if (btn.dataset.apsQRem) {
      const id = btn.dataset.apsQRem;
      const found = upQueue.find((x) => x.id === id);
      if (found) upBgCtrl.disposeItem(found.bg);
      upQueue = upQueue.filter((x) => x.id !== id);
      renderUploadQueue();
    }
  });
  upBgAllBtn?.addEventListener('click', () => {
    if (busy || upWaitingBg) return;
    const targets = upQueue
      .filter((x) => x.status === 'ready' || x.status === 'error')
      .map((x) => x.bg);
    void upBgCtrl.removeAllSequential(targets, renderUploadQueue);
  });
  upClearBtn?.addEventListener('click', () => {
    if (busy || upWaitingBg) return;
    upBgCtrl.cancelBatch();
    upBgCtrl.disposeMany(upQueue.map((x) => x.bg));
    upQueue = [];
    renderUploadQueue();
  });
  upStartBtn?.addEventListener('click', () => {
    void startUploadQueue();
  });

  filesInput.addEventListener('change', () => {
    const files = Array.from(filesInput.files || []);
    filesInput.value = '';
    if (files.length) addFilesToUploadQueue(files);
  });
  folderInput?.addEventListener('change', () => {
    const files = Array.from(folderInput.files || []);
    folderInput.value = '';
    if (files.length) addFilesToUploadQueue(files);
  });
  if (dropzone) {
    dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      if (stored !== undefined && !busy && !upWaitingBg) dropzone.classList.add('border-emerald-300', 'bg-emerald-500/10');
    });
    dropzone.addEventListener('dragleave', () => {
      dropzone.classList.remove('border-emerald-300', 'bg-emerald-500/10');
    });
    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('border-emerald-300', 'bg-emerald-500/10');
      if (stored === undefined || busy || upWaitingBg) return;
      const files = Array.from(e.dataTransfer?.files || []);
      if (files.length) addFilesToUploadQueue(files);
    });
  }

  /* ---------- Save ---------- */

  /** What is wrong with the settings in plain words, '' when they can be saved. */
  function findProblem(): string {
    const on = cfg.blanks.filter((b) => b.enabled);
    if (!on.length) return 'Hãy bật ít nhất 1 mẫu áo phôi.';
    if (cfg.blanks.some((b) => !b.nameVi.trim())) return 'Có mẫu áo phôi chưa đặt tên Tiếng Việt.';
    const pictureLinks = [cfg.cardPreviewImageUrl, ...cfg.blanks.map((b) => b.previewImageUrl)];
    const bad = pictureLinks.find((url) => url && !/^https:\/\//i.test(url));
    if (bad) return `Link ảnh này phải bắt đầu bằng https:// — ${bad}`;

    for (let i = 0; i < cfg.blanks.length; i++) {
      const b = cfg.blanks[i];
      if (!b.customGlbUrl) continue;
      const glbErr = checkCustomGlbUrlSyntax(b.customGlbUrl);
      if (glbErr) {
        setBlankGlbStatus(findBlankCard(i), b.id, { kind: 'err', text: `❌ ${glbErr.messageVi}` });
        return `Phôi "${b.nameVi.trim() || b.id}": ${glbErr.messageVi}`;
      }
    }

    for (let i = 0; i < cfg.priceTable.length; i++) {
      const line = cfg.priceTable[i];
      const label = line.nameVi.trim() || `Dòng #${i + 1}`;
      if (!line.nameVi.trim()) return `Bảng giá tham khảo: Dòng #${i + 1} chưa đặt tên Tiếng Việt.`;
      const moneyFields = [
        line.blankPrice,
        line.print1SidePrice,
        line.print2SidesPrice,
        line.extraSidePrice,
        line.largePrintSurcharge,
      ];
      if (moneyFields.some((v) => v !== null && v < 0)) {
        return `Bảng giá "${label}": số tiền không được âm.`;
      }
      if (
        line.largePrintMinWidthCm !== null &&
        (line.largePrintMinWidthCm < 1 || line.largePrintMinWidthCm > 100)
      ) {
        return `Bảng giá "${label}": bề ngang tính hình lớn phải từ 1 đến 100 cm.`;
      }
      for (const tier of line.bulkDiscounts) {
        if (!tier.minQty && !tier.value) continue;
        if (tier.minQty < 2) return `Bảng giá "${label}": mức giảm theo số lượng phải từ 2 áo trở lên.`;
        if (tier.value < 1) return `Bảng giá "${label}": giá trị giảm theo số lượng phải lớn hơn 0.`;
        if (tier.type === 'percent' && tier.value >= 100) {
          return `Bảng giá "${label}": giảm theo % phải từ 1 đến 99%.`;
        }
      }
      for (const s of line.sizes) {
        const hasMeasure =
          s.heightMin !== null || s.heightMax !== null || s.weightMin !== null || s.weightMax !== null;
        if (!s.size.trim() && !hasMeasure) continue;
        if (!s.size.trim()) return `Bảng size "${label}": có dòng đã nhập số đo nhưng chưa nhập tên size.`;
        if (
          (s.heightMin !== null && (s.heightMin < 50 || s.heightMin > 250)) ||
          (s.heightMax !== null && (s.heightMax < 50 || s.heightMax > 250))
        ) {
          return `Bảng size "${label}" (${s.size.trim()}): chiều cao phải từ 50 đến 250 cm.`;
        }
        if (
          (s.weightMin !== null && (s.weightMin < 10 || s.weightMin > 250)) ||
          (s.weightMax !== null && (s.weightMax < 10 || s.weightMax > 250))
        ) {
          return `Bảng size "${label}" (${s.size.trim()}): cân nặng phải từ 10 đến 250 kg.`;
        }
        if (s.heightMin !== null && s.heightMax !== null && s.heightMin > s.heightMax) {
          return `Bảng size "${label}" (${s.size.trim()}): chiều cao "từ" đang lớn hơn "đến".`;
        }
        if (s.weightMin !== null && s.weightMax !== null && s.weightMin > s.weightMax) {
          return `Bảng size "${label}" (${s.size.trim()}): cân nặng "từ" đang lớn hơn "đến".`;
        }
      }
    }
    return '';
  }

  async function saveAll() {
    cfg.cardPreviewImageUrl = toPictureUrl(cfg.cardPreviewImageUrl.trim());
    for (const [key, value] of Object.entries(cfg)) if (typeof value === 'string') (cfg as any)[key] = value.trim();
    for (const b of cfg.blanks) {
      const previewUrl = toPictureUrl((b.previewImageUrl || '').trim());
      if (previewUrl) b.previewImageUrl = previewUrl;
      else delete b.previewImageUrl;

      // Custom 3D .glb URL MUST never go through toPictureUrl() (image rewriter breaks binary 3D files).
      const glbUrl = (b.customGlbUrl || '').trim();
      if (glbUrl) {
        b.customGlbUrl = glbUrl;
        if (b.customGlbColorMode === 'keep-file') b.customGlbColorMode = 'keep-file';
        else delete b.customGlbColorMode;
      } else {
        delete b.customGlbUrl;
        delete b.customGlbColorMode;
      }
    }
    const problem = findProblem();
    if (problem) return toast(`❌ ${problem}`);
    cfg.priceTable = sanitizePriceTable(cfg.priceTable);
    if (!cfg.blanks.some((b) => b.enabled && b.id === cfg.defaultBlankId)) cfg.defaultBlankId = cfg.blanks.find((b) => b.enabled)!.id;

    // Validate any newly added or edited custom .glb URL (size <= 8 MB, valid binary header, supported compression) before saving.
    const storedGlbById = new Map<string, string>(
      (Array.isArray(stored?.blanks) ? stored.blanks : []).map((b: any) => [String(b?.id || ''), String(b?.customGlbUrl || '').trim()]),
    );
    const toVerify = cfg.blanks
      .map((b, idx) => ({ blank: b, idx, url: b.customGlbUrl || '' }))
      .filter(({ blank, url }) => url && url !== storedGlbById.get(blank.id) && !verifiedGlbUrls.has(url));

    setBusy(true);
    if (toVerify.length) {
      let currentCheck = toVerify[0];
      try {
        for (const item of toVerify) {
          currentCheck = item;
          const { blank, idx, url } = item;
          const { header } = await fetchCustomGlb(url);
          verifiedGlbUrls.add(url);
          const warnHeavy = header.bytes > CUSTOM_GLB_RECOMMENDED_BYTES;
          setBlankGlbStatus(
            findBlankCard(idx),
            blank.id,
            warnHeavy
              ? {
                  kind: 'warn',
                  text: `⚠️ File ${formatGlbSizeMb(header.bytes, 'vi')} (${header.compressionLabelVi}) — vẫn dùng được, nhưng dưới 3 MB sẽ mở nhanh hơn cho khách.`,
                }
              : {
                  kind: 'ok',
                  text: `✅ File .glb hợp lệ (${formatGlbSizeMb(header.bytes, 'vi')}, ${header.compressionLabelVi}).`,
                },
          );
        }
      } catch (err: any) {
        setBusy(false);
        const msg =
          err instanceof CustomGlbError
            ? err.messageVi
            : 'Không kiểm tra được file 3D .glb này. Hãy bấm "👁️ Xem thử" để kiểm tra trước khi lưu.';
        if (currentCheck) {
          setBlankGlbStatus(findBlankCard(currentCheck.idx), currentCheck.blank.id, { kind: 'err', text: `❌ ${msg}` });
        }
        toast(`❌ Phôi "${currentCheck.blank.nameVi || currentCheck.blank.id}": ${msg}`);
        return;
      }
    }

    markUnsaved(false); // from here on, "unsaved" means typed while this save was on its way
    try {
      const res = await api({ action: 'adminSaveCustomPrintStudio', data: { ...toStored(cfg), removedPrints } });
      render(res.customPrintStudio);
      await options.onStored(stored, Boolean(res.edgePublished));
      toast('✅ Đã lưu Xưởng Hình In, Bảng Giá & Áo Phôi 3D lên Website!');
    } catch (err: any) {
      markUnsaved();
      toast(`❌ ${err?.message || 'Chưa lưu được, hãy thử lại.'}`);
    } finally {
      setBusy(false);
    }
  }

  saveBtn.addEventListener('click', saveAll);
  priceSaveBtn?.addEventListener('click', saveAll);

  /** Shows the settings of the Sheet; undefined = the Sheet runs a Code.gs without this section. */
  function render(fromSheet: any) {
    stored = fromSheet ? structuredClone(fromSheet) : undefined;
    $('aps-old-script').classList.toggle('hidden', stored !== undefined);
    syncButtons();
    renderStatus();
    // The dashboard refreshes by itself now and then: never throw away what the owner is typing
    if (unsaved) return;
    cfg = toEditable(stored);
    removedPrints = [];
    renderFields();
    renderBlanks();
    renderPriceTable();
    renderPrints();
  }

  return {
    render,
    renderPrints,
    listPrints,
    findPrint: (code: string) => allPrints().find((p) => p.code === normalizePrintCode(code)),
    hasPrint: (code: string) => {
      const c = normalizePrintCode(code);
      return Boolean(c && (findInCatalog(c) || isUpload(cfg.printOverrides[c]) || isUpload(stored?.printOverrides?.[c])));
    },
    isReady: () => stored !== undefined,
    syncUploadedPrint(code: string, print: PrintOverrideMeta) {
      cfg.printOverrides[code] = print;
      if (stored) stored.printOverrides = { ...(stored.printOverrides || {}), [code]: print };
      removedPrints = removedPrints.filter((c) => c !== code);
      renderPrints();
    },
  };
}
