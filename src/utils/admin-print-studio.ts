/**
 * Section 2B of the storage tab in /admin and /admin1 (markup: components/AdminPrintStudioPanel.astro):
 * public switches, texts, cotton blanks, and the print library with quick upload.
 * The Sheet keeps only what the owner changed; everything else follows DEFAULT_CUSTOM_PRINT_STUDIO_CONFIG.
 */
import {
  DEFAULT_CUSTOM_PRINT_STUDIO_CONFIG,
  type BlankGarmentPreset,
  type BlankShapeType,
  type CustomPrintStudioConfig,
  type PrintOverrideMeta,
  type StudioPriceLine,
} from '../config/site';
import printsData from '../data/prints.json';
import { ALL_STYLES, findStyleMeta } from '../data/styles';
import type { PrintGraphicItem } from '../types';
import { BLANK_ORDER_KEY } from './blank-arrange';
import { blankToolsHtml, moveBlank, sortBlanks, type BlankMove } from './blank-order';
import { applyMultiCdnToContainer } from './cdn-failover';
import { parsePrintCode } from './print-code.mjs';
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
  'bgRemoveCustomerMode',
] as const;
const CATALOG = printsData as PrintGraphicItem[];
const CATALOG_BY_CODE = new Map(CATALOG.map((p) => [normalizePrintCode(p.code), p]));

/** Pictures without a code in their name are numbered from here, clear of C1, C2... that the owner types on the PC. */
const FIRST_FREE_NUMBER = 501;
const FIRST_FREE_NUMBER_OF_SHIRT = 51;

const PICTURE_MAX_SIDE = 1600;
const PICTURE_MAX_BYTES = 420 * 1024;
const PRINTS_PER_PAGE = 24;

const SHAPES: Array<[BlankShapeType, string]> = DEFAULTS.blanks.map((b) => [b.shapeType, b.nameVi]);

const esc = (value: unknown) =>
  String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const plain = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
const styleName = (raw: string) => findStyleMeta(raw)?.vi || raw;

/** Stored settings on top of the defaults. Unlike resolveStudioConfig, blanks that are turned off stay in the list. */
function toEditable(stored: any): CustomPrintStudioConfig {
  const merged: any = structuredClone({ ...DEFAULTS, ...(stored || {}) });
  if (!Array.isArray(merged.blanks) || !merged.blanks.length) merged.blanks = structuredClone(DEFAULTS.blanks);
  merged.printOverrides ||= {};
  merged.showSizeGuide = stored?.showSizeGuide === true;
  merged.showPriceEstimate = stored?.showPriceEstimate === true;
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

/** Light WebP with its transparency untouched (PNG where the browser cannot write WebP). */
export async function encodePrintFile(file: File): Promise<{ base64: string; mimeType: string; hasBackground: boolean; kb: number }> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const ratio = Math.min(1, PICTURE_MAX_SIDE / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round((img.naturalWidth || 1) * ratio));
    canvas.height = Math.max(1, Math.round((img.naturalHeight || 1) * ratio));
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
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
    return {
      base64,
      mimeType: head.includes('image/webp') ? 'image/webp' : 'image/png',
      hasBackground,
      kb: Math.max(1, Math.round((base64.length * 0.75) / 1024)),
    };
  } finally {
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
  const searchInput = $<HTMLInputElement>('aps-print-search');

  let stored: any;
  let cfg = toEditable(null);
  let removedPrints: string[] = [];
  let shownPrints = PRINTS_PER_PAGE;
  let unsaved = false;
  let busy = false;
  const openPriceAdvanced = new Set<string>();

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
    const ready = stored !== undefined && !busy;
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
      .map(
        (b, at) => `
        <div class="aps-item space-y-3 ${b.enabled ? '' : 'is-off'}" data-blank="${cfg.blanks.indexOf(b)}">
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
            ${text(b, 'previewImageUrl', 'Link ảnh nhỏ (không bắt buộc)', 'url')}
            ${text(b, 'customGlbUrl', 'Link file 3D .glb riêng (không bắt buộc)', 'url')}
          </div>
        </div>`,
      )
      .join('');
  }

  $('aps-blanks').addEventListener('input', (ev) => {
    const el = ev.target as HTMLInputElement;
    const card = el.closest<HTMLElement>('[data-blank]')!;
    const blank = cfg.blanks[Number(card.dataset.blank)];
    if ('defaultBlank' in el.dataset) cfg.defaultBlankId = blank.id;
    else (blank as any)[el.dataset.key!] = isCheckbox(el) ? el.checked : el.value;
    if (el.dataset.key === 'enabled') renderBlanks();
    markUnsaved();
  });
  $('aps-blanks').addEventListener('click', (ev) => {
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
    cfg.blanks.splice(Number(btn.closest<HTMLElement>('[data-blank]')!.dataset.blank), 1);
    renderBlanks();
    renderPriceTable();
    markUnsaved();
  });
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

  /** Every print, hidden ones included. */
  function allPrints(): PrintLibraryItem[] {
    const shown = Object.entries(cfg.printOverrides).map(([code, meta]) => [code, { ...meta, hidden: false }]);
    const { codes, demotedCodes } = options.pins();
    const live = { pinnedDesigns: codes, demotedDesigns: demotedCodes };
    return mergePrintsWithLiveOverrides(CATALOG, { printOverrides: Object.fromEntries(shown) }, { live });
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
    const original = CATALOG_BY_CODE.get(code);
    if (!meta.title || meta.title === original?.title) delete meta.title;
    if (!meta.categories?.length || same(meta.categories, original?.categories)) delete meta.categories;
    if (!meta.hidden) delete meta.hidden;
    if (Object.keys(meta).length > 1) cfg.printOverrides[code] = meta;
    else delete cfg.printOverrides[code];
    markUnsaved();
  }

  const styleOptions = ALL_STYLES.map((s) => `<option value="${esc(s.en)}">${esc(s.vi)}</option>`).join('');

  function printCard(p: PrintLibraryItem): string {
    const meta = cfg.printOverrides[p.code];
    const picture = getPrintImageCandidates(p, storage(), 360)[0];
    const styles = p.categories
      .map((c) => `<button type="button" data-drop-style="${esc(c)}" title="Bỏ phong cách này" class="rounded-full border border-rule px-2 py-0.5 text-[11px] text-muted hover:text-red-400">${esc(styleName(c))} ✕</button>`)
      .join('');
    return `
      <div class="aps-item flex gap-3 ${meta?.hidden ? 'is-off' : ''}" data-print="${esc(p.code)}">
        <div class="cps-print-pic h-24 w-24 shrink-0 self-start overflow-hidden rounded-xl">
          <img alt="${esc(p.code)}" loading="lazy" decoding="async" data-multi-cdn-img data-width="360" src="${esc(picture?.url)}"
            data-cld-src="${esc(providerOfUrl(p.src) === 'cloudinary' ? p.src : '')}" data-drive-id="${esc(p.driveId)}" data-r2-key="${esc(p.r2Key)}" />
        </div>
        <div class="min-w-0 flex-1 space-y-2">
          <p class="text-xs font-semibold text-ink">${esc(p.code)}${p.parentCode ? ` <span class="font-normal text-muted">của ${esc(p.parentCode)}</span>` : ''}</p>
          <input type="text" data-print-title aria-label="Tên hình in ${esc(p.code)}" class="aps-input" value="${esc(p.title)}" />
          <div class="flex flex-wrap gap-1">${styles}
            <select data-add-style aria-label="Thêm phong cách cho ${esc(p.code)}" class="max-w-full rounded-full border border-rule bg-paper px-2 py-0.5 text-[11px] text-muted"><option value="">+ Phong cách</option>${styleOptions}</select>
          </div>
          <div class="flex flex-wrap gap-1.5">
            <button type="button" data-pin class="aps-btn ${p.pinned ? 'is-on' : ''}" aria-pressed="${Boolean(p.pinned)}">⭐ ${p.pinned ? 'Đang ghim' : 'Ghim đầu'}</button>
            <button type="button" data-hide class="aps-btn">${meta?.hidden ? '🚫 Đang ẩn' : '👁️ Đang hiện'}</button>
            ${isUpload(meta) ? '<button type="button" data-delete-print class="aps-btn text-red-400">🗑️ Xóa</button>' : ''}
          </div>
        </div>
      </div>`;
  }

  function renderPrints() {
    const all = allPrints();
    const words = plain(searchInput.value).split(/\s+/).filter(Boolean);
    const found = all.filter((p) => {
      const text = plain([p.code, p.parentCode, p.title, ...p.categories, ...p.categories.map(styleName)].join(' '));
      return words.every((w) => text.includes(w));
    });
    const hidden = all.filter((p) => cfg.printOverrides[p.code]?.hidden).length;
    $('aps-print-count').textContent = `(${all.length} hình${hidden ? `, ${hidden} đang ẩn` : ''})`;
    $('aps-print-empty').textContent = found.length
      ? ''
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
      const back = CATALOG_BY_CODE.has(code) ? ' Hình cũ tải từ máy tính sẽ hiện lại.' : '';
      if (!window.confirm(`Xóa ${code} tải từ web khỏi kho hình in?${back}`)) return;
      delete cfg.printOverrides[code];
      removedPrints.push(code);
      markUnsaved();
    }
    renderPrints();
  });

  function nextFreeCode(shirt: string): string {
    const taken = new Set([...CATALOG_BY_CODE.keys(), ...Object.keys(cfg.printOverrides), ...Object.keys(stored?.printOverrides || {})]);
    for (let n = shirt ? FIRST_FREE_NUMBER_OF_SHIRT : FIRST_FREE_NUMBER; ; n++) {
      const code = shirt ? `${shirt.replace('ITSME-', 'PRINT-')}-${n}` : `PRINT-${n}`;
      if (!taken.has(code)) return code;
    }
  }

  async function uploadFiles(rawFiles: File[]) {
    const log = $('aps-up-log');
    const lines: string[] = [];
    const say = (line: string) => {
      lines.push(line);
      log.textContent = lines.join('\n');
    };
    if (stored === undefined) {
      return say('⚠️ Chưa tải xong cấu hình Xưởng hình in từ Google Sheet. Hãy bấm "Tải lại Sheet" rồi thử lại.');
    }
    const files = rawFiles
      .filter((f) => f.type.startsWith('image/') || /\.(png|webp|jpe?g|avif|gif)$/i.test(f.name))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    if (!files.length) return say('⚠️ Không tìm thấy file ảnh hợp lệ (PNG / WebP).');

    const typedShirt = normalizeDesignCode($<HTMLInputElement>('aps-up-shirt').value);
    if (typedShirt && !/^ITSME-\d+$/.test(typedShirt)) return say('⚠️ Số áo chưa đúng, hãy nhập số như 51 hoặc để trống.');
    const typedStyle = $<HTMLSelectElement>('aps-up-style').value;

    setBusy(true);
    let done = 0;
    for (const [i, file] of files.entries()) {
      const step = `(${i + 1}/${files.length}) ${file.name}`;
      try {
        const relPath = String((file as any).webkitRelativePath || file.name);
        const relParts = relPath.split(/[\\/]+/).filter(Boolean);
        const folderShirt = relParts.length >= 2 ? shirtCodeOfFolder(relParts[relParts.length - 2]) : '';
        const folderStyle = detectStyleFromRelPath(relPath);
        const effectiveShirt = typedShirt || folderShirt;
        const stem = file.name.replace(/\.[^.]+$/, '');
        const named = parsePrintCode(stem, effectiveShirt);
        const code = named?.code || nextFreeCode(effectiveShirt);
        const parentCode = named ? named.parentCode : effectiveShirt;
        const replace = CATALOG_BY_CODE.has(code) || isUpload(cfg.printOverrides[code]);
        if (replace && !window.confirm(`${code} đã có hình. Thay bằng "${file.name}"?`)) {
          say(`⏭️ ${step}: giữ hình cũ.`);
          continue;
        }
        const picture = await encodePrintFile(file);
        if (picture.hasBackground && !window.confirm(`"${file.name}" chưa tách nền: khách sẽ thấy cả khung nền quanh hình. Vẫn tải lên?`)) {
          say(`⏭️ ${step}: bỏ qua vì chưa tách nền.`);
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
        });
        // Edits of other prints that are not saved yet stay as they are
        cfg.printOverrides[code] = res.print;
        stored.printOverrides = { ...(stored.printOverrides || {}), [code]: res.print };
        removedPrints = removedPrints.filter((c) => c !== code);
        lines.pop();
        say(`✅ ${step}: đã lên Kho hình in 2D với mã ${code} (${picture.kb} KB)${res.r2Updated ? ' + R2 ⚡' : ' (Google Drive)'}.`);
        done++;
        renderPrints();
      } catch (err: any) {
        if (lines.at(-1)?.startsWith('⏳')) lines.pop();
        say(`❌ ${step}: ${err?.message || 'không tải được'}`);
      }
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

  filesInput.addEventListener('change', () => {
    const files = Array.from(filesInput.files || []);
    filesInput.value = '';
    if (files.length) void uploadFiles(files);
  });
  folderInput?.addEventListener('change', () => {
    const files = Array.from(folderInput.files || []);
    folderInput.value = '';
    if (files.length) void uploadFiles(files);
  });
  if (dropzone) {
    dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      if (stored !== undefined && !busy) dropzone.classList.add('border-emerald-300', 'bg-emerald-500/10');
    });
    dropzone.addEventListener('dragleave', () => {
      dropzone.classList.remove('border-emerald-300', 'bg-emerald-500/10');
    });
    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('border-emerald-300', 'bg-emerald-500/10');
      if (stored === undefined || busy) return;
      const files = Array.from(e.dataTransfer?.files || []);
      if (files.length) void uploadFiles(files);
    });
  }

  /* ---------- Save ---------- */

  /** What is wrong with the settings in plain words, '' when they can be saved. */
  function findProblem(): string {
    const on = cfg.blanks.filter((b) => b.enabled);
    if (!on.length) return 'Hãy bật ít nhất 1 mẫu áo phôi.';
    if (cfg.blanks.some((b) => !b.nameVi.trim())) return 'Có mẫu áo phôi chưa đặt tên Tiếng Việt.';
    const links = [cfg.cardPreviewImageUrl, ...cfg.blanks.flatMap((b) => [b.previewImageUrl, b.customGlbUrl])];
    const bad = links.find((url) => url && !/^https:\/\//i.test(url));
    if (bad) return `Link này phải bắt đầu bằng https:// — ${bad}`;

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
      for (const key of ['previewImageUrl', 'customGlbUrl'] as const) {
        const url = toPictureUrl((b[key] || '').trim());
        if (url) b[key] = url;
        else delete b[key];
      }
    }
    const problem = findProblem();
    if (problem) return toast(`❌ ${problem}`);
    cfg.priceTable = sanitizePriceTable(cfg.priceTable);
    if (!cfg.blanks.some((b) => b.enabled && b.id === cfg.defaultBlankId)) cfg.defaultBlankId = cfg.blanks.find((b) => b.enabled)!.id;

    setBusy(true);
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
      return Boolean(c && (CATALOG_BY_CODE.has(c) || isUpload(cfg.printOverrides[c]) || isUpload(stored?.printOverrides?.[c])));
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
