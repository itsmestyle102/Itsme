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
} from '../config/site';
import printsData from '../data/prints.json';
import { ALL_STYLES, findStyleMeta } from '../data/styles';
import type { PrintGraphicItem } from '../types';
import { BLANK_ORDER_KEY } from './blank-arrange';
import { blankToolsHtml, moveBlank, sortBlanks, type BlankMove } from './blank-order';
import { applyMultiCdnToContainer } from './cdn-failover';
import { parsePrintCode } from './print-code.mjs';
import { getPrintImageCandidates, mergePrintsWithLiveOverrides, normalizePrintCode, type PrintLibraryItem } from './prints';
import { shirtCodeOfFolder } from './sub-pics.mjs';
import { normalizeDesignCode, providerOfUrl, type StorageRuntimeConfig } from './url';

const DEFAULTS = DEFAULT_CUSTOM_PRINT_STUDIO_CONFIG;
const SWITCHES = ['galleryCardEnabled', 'studioPageEnabled', 'detailPrintSwapEnabled', 'showCardOnCategoryPages'] as const;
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
  return merged;
}

/** Only what differs from the defaults; the public switches are always written out. */
function toStored(cfg: CustomPrintStudioConfig): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(cfg)) {
    const isSwitch = (SWITCHES as readonly string[]).includes(key);
    if (isSwitch || key === 'printOverrides' || (value !== '' && !same(value, (DEFAULTS as any)[key]))) out[key] = value;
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

  const fields = Array.from(root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[data-aps]'));
  const isCheckbox = (el: Element) => el instanceof HTMLInputElement && el.type === 'checkbox';

  function markUnsaved(on = true) {
    unsaved = on;
    $('aps-unsaved').classList.toggle('hidden', !on);
  }

  function syncButtons() {
    const ready = stored !== undefined && !busy;
    saveBtn.disabled = !ready;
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
    ].filter(Boolean);
    const status = $('aps-status');
    status.textContent = on.length ? `🟢 Khách đang thấy: ${on.join(', ')}` : '🔒 Đang ẨN với khách, chỉ bạn xem thử được';
    status.classList.toggle('border-emerald-500/50', on.length > 0);
    status.classList.toggle('text-emerald-300', on.length > 0);
    status.classList.toggle('border-amber-400/50', !on.length);
    status.classList.toggle('text-amber-300', !on.length);
  }

  /* ---------- Switches and texts ---------- */

  function renderFields() {
    for (const el of fields) {
      const value = (cfg as any)[el.dataset.aps!];
      if (isCheckbox(el)) (el as HTMLInputElement).checked = value === true;
      else el.value = String(value);
    }
    $('aps-blend-value').textContent = `${Math.round(cfg.realisticBlendStrength * 100)}%`;
  }

  for (const el of fields) {
    el.addEventListener('input', () => {
      const key = el.dataset.aps!;
      (cfg as any)[key] = isCheckbox(el) ? (el as HTMLInputElement).checked : el.type === 'range' ? Number(el.value) : el.value;
      if (key === 'realisticBlendStrength') $('aps-blend-value').textContent = `${Math.round(Number(el.value) * 100)}%`;
      markUnsaved();
    });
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
    markUnsaved();
  });
  // Arranged on the website in another tab: a later save here must not bring the old order back
  window.addEventListener('storage', (ev) => {
    if (ev.key !== BLANK_ORDER_KEY || !ev.newValue || stored === undefined) return;
    const order = JSON.parse(ev.newValue);
    Object.assign(stored, order);
    Object.assign(cfg, structuredClone(order));
    renderBlanks();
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
    return bad ? `Link này phải bắt đầu bằng https:// — ${bad}` : '';
  }

  saveBtn.addEventListener('click', async () => {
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
    if (!cfg.blanks.some((b) => b.enabled && b.id === cfg.defaultBlankId)) cfg.defaultBlankId = cfg.blanks.find((b) => b.enabled)!.id;

    setBusy(true);
    markUnsaved(false); // from here on, "unsaved" means typed while this save was on its way
    try {
      const res = await api({ action: 'adminSaveCustomPrintStudio', data: { ...toStored(cfg), removedPrints } });
      render(res.customPrintStudio);
      await options.onStored(stored, Boolean(res.edgePublished));
      toast('✅ Đã lưu Xưởng Hình In & Áo Phôi 3D lên Website!');
    } catch (err: any) {
      markUnsaved();
      toast(`❌ ${err?.message || 'Chưa lưu được, hãy thử lại.'}`);
    } finally {
      setBusy(false);
    }
  });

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
