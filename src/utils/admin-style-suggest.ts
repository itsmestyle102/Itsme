/**
 * Controller cho khung "Duyệt phân loại do AI gợi ý" trong /admin & /admin1 Tab 6 (pcsync).
 * Markup: components/AdminStyleSuggestPanel.astro.
 */
import { findStyleMeta, getStyleSlug } from '../data/styles';
import { applyMultiCdnToContainer } from './cdn-failover';
import { getPrintImageCandidates, normalizePrintCode, type PrintLibraryItem } from './prints';
import { normalizeDesignCode, providerOfUrl, type StorageRuntimeConfig } from './url';

export interface AdminStyleSuggestDesign {
  code: string;
  thumb: string;
  categories: string[];
  source: 'catalog' | 'quick';
}

export interface AdminStyleSuggestOptions {
  apiPost: (body: Record<string, any>) => Promise<any>;
  toast: (message: string) => void;
  getDesigns: () => AdminStyleSuggestDesign[];
  getPrints: () => PrintLibraryItem[];
  findPrint: (code: string) => PrintLibraryItem | undefined;
  getStorage: () => StorageRuntimeConfig | null;
  onApplied: (res: any) => Promise<void>;
}

interface RawSuggestion {
  kind?: string;
  cur?: string[];
  add?: string[];
  rem?: string[];
  conf?: string;
  why?: string;
}

interface ChipSelection {
  add: Set<string>;
  rem: Set<string>;
}

interface LiveCatEntry {
  slug: string;
  en: string;
  vi: string;
}

interface SuggestRow {
  code: string;
  kind: 'shirt' | 'print';
  thumb: string;
  cldSrc: string;
  driveId: string;
  r2Key: string;
  conf: string;
  why: string;
  liveCats: LiveCatEntry[];
  liveEn: string[];
  effectiveAdd: string[];
  effectiveRem: string[];
  checkedAdd: Set<string>;
  checkedRem: Set<string>;
  nextSlugs: string[];
  nextEn: string[];
  hasChange: boolean;
  dismissed: boolean;
}

interface UndoPayload {
  items: Array<{ code: string; categories: string[] }>;
  count: number;
  expiresAt: number;
}

const DISMISSED_STORAGE_KEY = 'itsme-style-suggest-dismissed-v1';
const PAGE_SIZE = 30;
const MAX_BATCH = 200;
const UNDO_SECONDS = 10;

const esc = (v: unknown) =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const normSearch = (s: string) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .trim();

const styleVi = (slugOrRaw: string) => findStyleMeta(slugOrRaw)?.vi || slugOrRaw;
const styleEn = (slugOrRaw: string) => findStyleMeta(slugOrRaw)?.en || slugOrRaw;

function loadDismissedSet(): Set<string> {
  try {
    const raw = localStorage.getItem(DISMISSED_STORAGE_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return new Set();
    return new Set(arr.map((x) => String(x || '').trim().toUpperCase()).filter(Boolean));
  } catch {
    return new Set();
  }
}

function saveDismissedSet(set: Set<string>) {
  try {
    localStorage.setItem(DISMISSED_STORAGE_KEY, JSON.stringify(Array.from(set)));
  } catch {
    // Bỏ qua nếu trình duyệt chặn localStorage
  }
}

function parseRawSuggestionsMap(json: unknown): Record<string, RawSuggestion> {
  if (!json || typeof json !== 'object') return {};
  const obj = json as Record<string, any>;
  const source =
    obj.items && typeof obj.items === 'object' && !Array.isArray(obj.items) ? obj.items : obj;
  const out: Record<string, RawSuggestion> = {};
  for (const [k, v] of Object.entries(source)) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) continue;
    out[k] = v as RawSuggestion;
  }
  return out;
}

function formatServerError(err: any): string {
  const raw = String(err?.message || err || 'Không lưu được phân loại.');
  if (/unknown action/i.test(raw) && /adminApplyStyleSuggestions/i.test(raw)) {
    return 'Máy chủ Google Sheet đang chạy bản cũ nên chưa có lệnh lưu duyệt phân loại AI (adminApplyStyleSuggestions). Các lựa chọn của bạn vẫn được giữ nguyên — hãy cập nhật Apps Script rồi bấm Áp dụng lại.';
  }
  if (/unknown action/i.test(raw)) {
    return 'Máy chủ chưa hỗ trợ lệnh này. Các lựa chọn của bạn vẫn được giữ nguyên — hãy cập nhật Apps Script rồi thử lại.';
  }
  return raw;
}

export function mountAdminStyleSuggest(options: AdminStyleSuggestOptions) {
  const root = document.getElementById('adm-style-suggest-box');
  if (!root) {
    return { refresh() {} };
  }

  const suggestUrl = root.dataset.suggestUrl || '/data/style-suggestions.json';
  const toggleBtn = document.getElementById('ass-toggle-btn') as HTMLButtonElement | null;
  const summaryPill = document.getElementById('ass-summary-pill');
  const bodyEl = document.getElementById('ass-body');
  const loadingEl = document.getElementById('ass-loading');
  const workspaceEl = document.getElementById('ass-workspace');
  const errorStrip = document.getElementById('ass-error-strip');
  const errorText = document.getElementById('ass-error-text');
  const errorCloseBtn = document.getElementById('ass-error-close');
  const undoStrip = document.getElementById('ass-undo-strip');
  const undoText = document.getElementById('ass-undo-text');
  const undoBtn = document.getElementById('ass-undo-btn') as HTMLButtonElement | null;
  const filtersEl = document.getElementById('ass-filters');
  const searchInput = document.getElementById('ass-search') as HTMLInputElement | null;
  const reloadBtn = document.getElementById('ass-reload-btn') as HTMLButtonElement | null;
  const selectPageBtn = document.getElementById('ass-select-page-btn') as HTMLButtonElement | null;
  const clearSelBtn = document.getElementById('ass-clear-sel-btn') as HTMLButtonElement | null;
  const applyBtn = document.getElementById('ass-apply-btn') as HTMLButtonElement | null;
  const emptyEl = document.getElementById('ass-empty');
  const listEl = document.getElementById('ass-list');
  const pagerEl = document.getElementById('ass-pager');
  const prevBtn = document.getElementById('ass-prev-btn') as HTMLButtonElement | null;
  const nextBtn = document.getElementById('ass-next-btn') as HTMLButtonElement | null;
  const pageInfoEl = document.getElementById('ass-page-info');

  let isOpen = false;
  let loaded = false;
  let loading = false;
  let busy = false;
  let rawMap: Record<string, RawSuggestion> = {};
  let dismissed = loadDismissedSet();

  // Trạng thái bộ lọc
  let onlyPending = true;
  let onlyAdd = false;
  let onlyRem = false;
  let kindFilter: 'all' | 'shirt' | 'print' = 'all';
  let searchQuery = '';
  let currentPage = 1;

  // Trạng thái chip & dòng được người dùng chọn
  const chipStates = new Map<string, ChipSelection>();
  const selectedCodes = new Set<string>();

  // Cache danh sách đã đối chiếu dữ liệu sống của lần vẽ hiện tại
  let allRows: SuggestRow[] = [];
  let filteredRows: SuggestRow[] = [];
  let pageRows: SuggestRow[] = [];

  // Trạng thái Hoàn tác 10 giây
  let undoState: UndoPayload | null = null;
  let undoTimer: number | null = null;

  function showError(msg: string) {
    if (!errorStrip || !errorText) return;
    if (!msg) {
      errorStrip.classList.add('hidden');
      errorStrip.classList.remove('flex');
      errorText.textContent = '';
      return;
    }
    errorText.textContent = `❌ ${msg}`;
    errorStrip.classList.remove('hidden');
    errorStrip.classList.add('flex');
  }

  function clearUndo() {
    if (undoTimer !== null) {
      window.clearInterval(undoTimer);
      undoTimer = null;
    }
    undoState = null;
    if (undoStrip) {
      undoStrip.classList.add('hidden');
      undoStrip.classList.remove('flex');
    }
  }

  function renderUndoStrip() {
    if (!undoStrip || !undoText || !undoBtn) return;
    if (!undoState) {
      undoStrip.classList.add('hidden');
      undoStrip.classList.remove('flex');
      return;
    }
    const leftSec = Math.max(0, Math.ceil((undoState.expiresAt - Date.now()) / 1000));
    if (leftSec <= 0) {
      clearUndo();
      return;
    }
    undoText.textContent = `✅ Đã lưu phân loại cho ${undoState.count} mẫu. Nhầm lẫn? Bạn có thể hoàn tác ngay:`;
    undoBtn.textContent = busy ? '⏳ Đang hoàn tác...' : `↩️ Hoàn tác (${leftSec}s)`;
    undoBtn.disabled = busy;
    undoStrip.classList.remove('hidden');
    undoStrip.classList.add('flex');
  }

  function startUndo(items: Array<{ code: string; categories: string[] }>) {
    clearUndo();
    if (!items.length) return;
    undoState = {
      items,
      count: items.length,
      expiresAt: Date.now() + UNDO_SECONDS * 1000,
    };
    renderUndoStrip();
    undoTimer = window.setInterval(() => {
      if (!undoState) return clearUndo();
      if (Date.now() >= undoState.expiresAt) {
        if (!busy) clearUndo();
        return;
      }
      renderUndoStrip();
    }, 500);
  }

  function getRuntimeStorage(): StorageRuntimeConfig {
    const st: any = options.getStorage() || {};
    return {
      ...st,
      mediaMap: { ...(st.compactMap || {}), ...(st.overrideMap || {}), ...(st.mediaMap || {}) },
    };
  }

  /** Đối chiếu file gợi ý với dữ liệu sống (KHÔNG tin trường `cur` trong file). */
  function buildLiveRows(): SuggestRow[] {
    const designs = options.getDesigns();
    const designByCode = new Map<string, AdminStyleSuggestDesign>();
    for (const d of designs) {
      const norm = normalizeDesignCode(d.code);
      if (norm && !designByCode.has(norm)) designByCode.set(norm, d);
    }

    const prints = options.getPrints();
    const printByCode = new Map<string, PrintLibraryItem>();
    for (const p of prints) {
      const norm = normalizePrintCode(p.code);
      if (norm && !printByCode.has(norm)) printByCode.set(norm, p);
    }

    const runtimeStorage = getRuntimeStorage();
    const out: SuggestRow[] = [];
    const seenCodes = new Set<string>();

    for (const [rawCode, sug] of Object.entries(rawMap)) {
      const normPrint = normalizePrintCode(rawCode);
      const isPrint = Boolean(normPrint) || sug.kind === 'print';
      const code = isPrint ? normPrint : normalizeDesignCode(rawCode);
      if (!code || seenCodes.has(code)) continue;

      let liveRawCats: string[] = [];
      let thumb = '';
      let cldSrc = '';
      let driveId = '';
      let r2Key = '';

      if (isPrint) {
        const print = printByCode.get(code) || options.findPrint(code);
        if (!print) continue; // Mã hình in không còn tồn tại → ẩn
        liveRawCats = Array.isArray(print.categories) ? print.categories : [];
        const cands = getPrintImageCandidates(print, runtimeStorage, 200);
        thumb = cands[0]?.url || print.src || '';
        cldSrc = providerOfUrl(print.src) === 'cloudinary' ? print.src : '';
        driveId = print.driveId || '';
        r2Key = print.r2Key || '';
      } else {
        const design = designByCode.get(code);
        if (!design) continue; // Mã áo không còn tồn tại → ẩn
        liveRawCats = Array.isArray(design.categories) ? design.categories : [];
        thumb = design.thumb || '';
      }

      // Chuẩn hóa phân loại đang có từ dữ liệu sống
      const liveCats: LiveCatEntry[] = [];
      const liveSlugSet = new Set<string>();
      for (const rawC of liveRawCats) {
        const trimmed = String(rawC || '').trim();
        if (!trimmed) continue;
        const meta = findStyleMeta(trimmed);
        const slug = meta ? meta.slug : getStyleSlug(trimmed);
        if (!slug || liveSlugSet.has(slug)) continue;
        liveSlugSet.add(slug);
        liveCats.push({
          slug,
          en: meta ? meta.en : trimmed,
          vi: meta ? meta.vi : trimmed,
        });
      }

      // Lọc gợi ý thêm (chỉ giữ slug hợp lệ và CHƯA có ở dữ liệu sống)
      const effectiveAdd: string[] = [];
      const addSeen = new Set<string>();
      for (const rawAdd of Array.isArray(sug.add) ? sug.add : []) {
        const meta = findStyleMeta(String(rawAdd || ''));
        if (!meta || liveSlugSet.has(meta.slug) || addSeen.has(meta.slug)) continue;
        addSeen.add(meta.slug);
        effectiveAdd.push(meta.slug);
      }

      // Lọc nghi sai (chỉ giữ slug hợp lệ và ĐANG CÓ ở dữ liệu sống)
      const effectiveRem: string[] = [];
      const remSeen = new Set<string>();
      for (const rawRem of Array.isArray(sug.rem) ? sug.rem : []) {
        const meta = findStyleMeta(String(rawRem || ''));
        if (!meta || !liveSlugSet.has(meta.slug) || remSeen.has(meta.slug)) continue;
        remSeen.add(meta.slug);
        effectiveRem.push(meta.slug);
      }

      // Không còn gì để đổi → ẩn dòng
      if (effectiveAdd.length === 0 && effectiveRem.length === 0) {
        selectedCodes.delete(code);
        chipStates.delete(code);
        continue;
      }

      const conf = String(sug.conf || '').trim().toLowerCase();
      let st = chipStates.get(code);
      if (!st) {
        st = {
          add: conf === 'high' ? new Set(effectiveAdd) : new Set(),
          rem: new Set(), // Nghi sai mặc định bỏ tích
        };
        chipStates.set(code, st);
      } else {
        // Cắt bớt các slug không còn hiệu lực sau khi dữ liệu sống thay đổi
        for (const s of Array.from(st.add)) {
          if (!addSeen.has(s)) st.add.delete(s);
        }
        for (const s of Array.from(st.rem)) {
          if (!remSeen.has(s)) st.rem.delete(s);
        }
      }

      // Mới = (hiện có + gợi ý thêm đang tích) − nghi sai đang tích
      const nextSlugs: string[] = [];
      const nextEn: string[] = [];
      const nextSeen = new Set<string>();
      for (const c of liveCats) {
        if (st.rem.has(c.slug)) continue;
        nextSeen.add(c.slug);
        nextSlugs.push(c.slug);
        nextEn.push(c.en);
      }
      for (const slug of effectiveAdd) {
        if (!st.add.has(slug) || nextSeen.has(slug)) continue;
        nextSeen.add(slug);
        nextSlugs.push(slug);
        nextEn.push(styleEn(slug));
      }

      const hasChange = st.add.size > 0 || st.rem.size > 0;
      if (!hasChange) {
        selectedCodes.delete(code);
      }

      seenCodes.add(code);
      out.push({
        code,
        kind: isPrint ? 'print' : 'shirt',
        thumb,
        cldSrc,
        driveId,
        r2Key,
        conf,
        why: String(sug.why || '').trim(),
        liveCats,
        liveEn: liveCats.map((c) => c.en),
        effectiveAdd,
        effectiveRem,
        checkedAdd: st.add,
        checkedRem: st.rem,
        nextSlugs,
        nextEn,
        hasChange,
        dismissed: dismissed.has(code),
      });
    }

    // Dọn mã đã biến mất khỏi danh sách chọn
    for (const c of Array.from(selectedCodes)) {
      if (!seenCodes.has(c)) selectedCodes.delete(c);
    }

    return out;
  }

  function updateFilterPills() {
    if (!filtersEl) return;
    const pendingRows = allRows.filter((r) => !r.dismissed);
    const baseForCounts = onlyPending ? pendingRows : allRows;

    const counts: Record<string, number> = {
      pending: pendingRows.length,
      add: baseForCounts.filter((r) => r.effectiveAdd.length > 0).length,
      rem: baseForCounts.filter((r) => r.effectiveRem.length > 0).length,
      shirt: baseForCounts.filter((r) => r.kind === 'shirt').length,
      print: baseForCounts.filter((r) => r.kind === 'print').length,
    };

    const activeState: Record<string, boolean> = {
      pending: onlyPending,
      add: onlyAdd,
      rem: onlyRem,
      shirt: kindFilter === 'shirt',
      print: kindFilter === 'print',
    };

    filtersEl.querySelectorAll<HTMLButtonElement>('[data-ass-filter]').forEach((btn) => {
      const key = btn.dataset.assFilter || '';
      const active = Boolean(activeState[key]);
      btn.setAttribute('aria-pressed', String(active));
      btn.classList.toggle('border-indigo-400', active);
      btn.classList.toggle('bg-indigo-500/20', active);
      btn.classList.toggle('text-ink', active);
      btn.classList.toggle('border-rule', !active);
      btn.classList.toggle('bg-paper', !active);
      btn.classList.toggle('text-muted', !active);
      const countEl = btn.querySelector<HTMLElement>(`[data-ass-count="${key}"]`);
      if (countEl) countEl.textContent = `(${counts[key] ?? 0})`;
    });

    if (summaryPill) {
      summaryPill.textContent = `${pendingRows.length} mẫu chờ duyệt`;
    }
  }

  function updateSelectionButtons() {
    const actionableSelected = allRows.filter(
      (r) => selectedCodes.has(r.code) && r.hasChange && !r.dismissed,
    );
    const n = actionableSelected.length;

    if (applyBtn) {
      applyBtn.disabled = busy || n === 0;
      applyBtn.textContent = busy
        ? '⏳ Đang lưu phân loại...'
        : `💾 Áp dụng đã chọn (${n})`;
    }
    if (clearSelBtn) {
      clearSelBtn.classList.toggle('hidden', n === 0);
      clearSelBtn.disabled = busy;
    }

    if (selectPageBtn) {
      const selectableOnPage = pageRows.filter((r) => r.hasChange && r.nextEn.length > 0 && !r.dismissed);
      const allPageSelected =
        selectableOnPage.length > 0 && selectableOnPage.every((r) => selectedCodes.has(r.code));
      selectPageBtn.disabled = busy || pageRows.length === 0;
      selectPageBtn.textContent = allPageSelected ? '⬜ Bỏ chọn cả trang' : '☑️ Chọn cả trang';
    }
  }

  function renderRowHtml(row: SuggestRow): string {
    const isSel = selectedCodes.has(row.code);
    const emptyResult = row.nextEn.length === 0;
    const kindBadge =
      row.kind === 'print'
        ? '<span class="rounded-full border border-sky-400/45 bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold text-sky-300">Hình in</span>'
        : '<span class="rounded-full border border-indigo-400/40 bg-indigo-500/15 px-2 py-0.5 text-[10px] font-semibold text-indigo-300">Áo</span>';
    const dismissedBadge = row.dismissed
      ? '<span class="rounded-full border border-rule bg-paper-2 px-2 py-0.5 text-[10px] text-muted">Đã bỏ qua</span>'
      : '';
    const confBadge =
      row.conf && row.conf !== 'high'
        ? `<span class="rounded-full border border-amber-400/40 bg-amber-500/10 px-2 py-0.5 text-[10px] text-amber-300">Độ chắc: ${esc(row.conf)}</span>`
        : '';

    const currentPills = row.liveCats.length
      ? row.liveCats
          .map((c) => {
            const removed = row.checkedRem.has(c.slug);
            return `<span class="inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] ${
              removed
                ? 'border-amber-400/40 bg-amber-500/10 text-muted line-through opacity-65'
                : 'border-rule bg-paper-2/80 text-ink/90'
            }">${esc(c.vi)}</span>`;
          })
          .join('')
      : '<span class="text-[11px] italic text-muted">Chưa có</span>';

    const addChips = row.effectiveAdd
      .map((slug) => {
        const on = row.checkedAdd.has(slug);
        return `<button
          type="button"
          data-ass-chip="add"
          data-code="${esc(row.code)}"
          data-slug="${esc(slug)}"
          aria-pressed="${String(on)}"
          class="cursor-pointer rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
            on
              ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200'
              : 'border-dashed border-emerald-500/45 bg-paper text-muted hover:border-emerald-400 hover:text-emerald-300'
          }"
        >${on ? '✓ +' : '+'} ${esc(styleVi(slug))}</button>`;
      })
      .join('');

    const remChips = row.effectiveRem
      .map((slug) => {
        const on = row.checkedRem.has(slug);
        return `<button
          type="button"
          data-ass-chip="rem"
          data-code="${esc(row.code)}"
          data-slug="${esc(slug)}"
          aria-pressed="${String(on)}"
          class="cursor-pointer rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
            on
              ? 'border-amber-400 bg-amber-500/25 text-amber-200'
              : 'border-dashed border-amber-400/45 bg-paper text-muted hover:border-amber-400 hover:text-amber-300'
          }"
        >${on ? '✕ Bỏ:' : '?'} ${esc(styleVi(slug))}</button>`;
      })
      .join('');

    const imgAttrs =
      row.kind === 'print'
        ? `data-multi-cdn-img data-cld-src="${esc(row.cldSrc)}" data-drive-id="${esc(row.driveId)}" data-r2-key="${esc(row.r2Key)}" data-width="200"`
        : '';
    const thumbStageClass =
      row.kind === 'print'
        ? 'border-rule/70 bg-[#a9b2bf]'
        : 'border-rule/70 bg-paper-2/70';

    return `
      <div
        data-ass-row="${esc(row.code)}"
        class="rounded-xl border p-2.5 sm:p-3 transition-colors ${
          isSel
            ? 'border-indigo-400 bg-indigo-500/10'
            : row.dismissed
              ? 'border-rule/60 bg-paper/55 opacity-75'
              : 'border-rule bg-paper/90'
        }"
      >
        <div class="flex items-start gap-2.5 sm:gap-3">
          <label class="mt-1 flex shrink-0 cursor-pointer items-center" title="Chọn dòng này để áp dụng">
            <input
              type="checkbox"
              data-ass-select="${esc(row.code)}"
              class="h-4 w-4 cursor-pointer accent-indigo-500"
              ${isSel ? 'checked' : ''}
              ${busy || row.dismissed ? 'disabled' : ''}
            />
          </label>

          <div class="h-12 w-12 shrink-0 overflow-hidden rounded-lg border p-0.5 sm:h-14 sm:w-14 ${thumbStageClass}">
            ${
              row.thumb
                ? `<img
                    src="${esc(row.thumb)}"
                    alt="${esc(row.code)}"
                    loading="lazy"
                    decoding="async"
                    ${imgAttrs}
                    class="h-full w-full object-contain"
                  />`
                : `<div class="flex h-full w-full items-center justify-center font-mono text-[10px] text-muted">${esc(row.code)}</div>`
            }
          </div>

          <div class="min-w-0 flex-1 space-y-1.5">
            <div class="flex flex-wrap items-center justify-between gap-1.5">
              <div class="flex min-w-0 flex-wrap items-center gap-1.5">
                <strong class="font-mono text-xs font-bold text-ink sm:text-sm">${esc(row.code)}</strong>
                ${kindBadge}
                ${confBadge}
                ${dismissedBadge}
              </div>

              <button
                type="button"
                data-ass-dismiss="${esc(row.code)}"
                class="shrink-0 cursor-pointer rounded-lg border border-rule bg-paper-2 px-2.5 py-1 text-[11px] font-medium text-muted hover:border-amber-400/60 hover:text-ink"
              >
                ${row.dismissed ? '↩️ Hiện lại' : 'Bỏ qua'}
              </button>
            </div>

            ${
              row.why
                ? `<p class="text-[11px] leading-snug text-muted">${esc(row.why)}</p>`
                : ''
            }

            <div class="flex flex-wrap items-center gap-1">
              <span class="mr-0.5 text-[11px] font-medium text-muted">Đang có:</span>
              ${currentPills}
            </div>

            ${
              row.effectiveAdd.length > 0
                ? `<div class="flex flex-wrap items-center gap-1">
                    <span class="mr-0.5 text-[11px] font-semibold text-emerald-400">AI gợi ý thêm:</span>
                    ${addChips}
                  </div>`
                : ''
            }

            ${
              row.effectiveRem.length > 0
                ? `<div class="flex flex-wrap items-center gap-1">
                    <span class="mr-0.5 text-[11px] font-semibold text-amber-400">AI nghi sai:</span>
                    ${remChips}
                  </div>`
                : ''
            }

            ${
              emptyResult
                ? '<p class="text-[11px] font-semibold text-rose-400">⚠️ Cần giữ lại ít nhất 1 phân loại để lưu.</p>'
                : ''
            }
          </div>
        </div>
      </div>
    `;
  }

  function renderView() {
    if (!loaded || !listEl) return;

    allRows = buildLiveRows();
    updateFilterPills();

    const q = normSearch(searchQuery);
    filteredRows = allRows.filter((r) => {
      if (onlyPending && r.dismissed) return false;
      if (onlyAdd && r.effectiveAdd.length === 0) return false;
      if (onlyRem && r.effectiveRem.length === 0) return false;
      if (kindFilter !== 'all' && r.kind !== kindFilter) return false;
      if (q) {
        const hay = normSearch(
          [
            r.code,
            ...r.liveCats.map((c) => `${c.vi} ${c.en}`),
            ...r.effectiveAdd.map((s) => `${styleVi(s)} ${styleEn(s)}`),
            ...r.effectiveRem.map((s) => `${styleVi(s)} ${styleEn(s)}`),
            r.why,
          ].join(' '),
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
    if (currentPage > totalPages) currentPage = totalPages;
    if (currentPage < 1) currentPage = 1;

    const startIdx = (currentPage - 1) * PAGE_SIZE;
    pageRows = filteredRows.slice(startIdx, startIdx + PAGE_SIZE);

    if (emptyEl) {
      emptyEl.classList.toggle('hidden', filteredRows.length > 0);
      if (filteredRows.length === 0) {
        emptyEl.textContent =
          allRows.length === 0
            ? '✅ Toàn bộ gợi ý AI đã được xử lý xong hoặc đã khớp phân loại hiện tại.'
            : 'Không có mẫu nào khớp bộ lọc hiện tại.';
      }
    }

    listEl.innerHTML = pageRows.map(renderRowHtml).join('');
    applyMultiCdnToContainer(listEl, getRuntimeStorage());

    if (pagerEl && pageInfoEl && prevBtn && nextBtn) {
      const showPager = filteredRows.length > PAGE_SIZE;
      pagerEl.classList.toggle('hidden', !showPager);
      pagerEl.classList.toggle('flex', showPager);
      pageInfoEl.textContent = `Trang ${currentPage} / ${totalPages} (${filteredRows.length} mẫu)`;
      prevBtn.disabled = currentPage <= 1;
      nextBtn.disabled = currentPage >= totalPages;
    }

    updateSelectionButtons();
    renderUndoStrip();
  }

  async function loadSuggestions(force = false) {
    if (loading) return;
    if (loaded && !force) {
      renderView();
      return;
    }
    loading = true;
    showError('');
    loadingEl?.classList.remove('hidden');
    if (!loaded) workspaceEl?.classList.add('hidden');
    if (reloadBtn) reloadBtn.disabled = true;

    try {
      const sep = suggestUrl.includes('?') ? '&' : '?';
      const res = await fetch(`${suggestUrl}${sep}v=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) {
        throw new Error(
          res.status === 404
            ? 'Chưa có file gợi ý phân loại AI (/data/style-suggestions.json). Hãy chạy công cụ gắn nhãn AI trên máy tính trước.'
            : `Không tải được file gợi ý (HTTP ${res.status}).`,
        );
      }
      const data = await res.json();
      rawMap = parseRawSuggestionsMap(data);
      loaded = true;
      workspaceEl?.classList.remove('hidden');
      renderView();
    } catch (err: any) {
      showError(err?.message || 'Không tải được file gợi ý phân loại AI.');
      if (summaryPill && !loaded) summaryPill.textContent = 'Lỗi tải file';
    } finally {
      loading = false;
      loadingEl?.classList.add('hidden');
      if (reloadBtn) reloadBtn.disabled = false;
    }
  }

  async function sendBatches(items: Array<{ code: string; categories: string[] }>) {
    let lastRes: any = null;
    let totalUpdated = 0;
    for (let i = 0; i < items.length; i += MAX_BATCH) {
      const chunk = items.slice(i, i + MAX_BATCH);
      const res = await options.apiPost({
        action: 'adminApplyStyleSuggestions',
        items: chunk,
      });
      lastRes = res;
      totalUpdated += Number(res?.updatedCount || chunk.length);
    }
    return { lastRes, totalUpdated };
  }

  async function applySelected() {
    if (busy || !loaded) return;
    const chosen = allRows.filter((r) => selectedCodes.has(r.code) && r.hasChange && !r.dismissed);
    if (chosen.length === 0) {
      options.toast('⚠️ Hãy tích chọn ít nhất 1 dòng có thay đổi để áp dụng.');
      return;
    }
    const emptyRow = chosen.find((r) => r.nextEn.length === 0);
    if (emptyRow) {
      options.toast(`⚠️ Mẫu ${emptyRow.code} đang bị bỏ hết phân loại. Cần giữ ít nhất 1 phân loại.`);
      return;
    }
    if (chosen.length > MAX_BATCH) {
      options.toast(`⚠️ Mỗi lần chỉ lưu tối đa ${MAX_BATCH} mẫu. Hãy bỏ bớt trước khi áp dụng.`);
      return;
    }

    const itemsToSend = chosen.map((r) => ({
      code: r.code,
      categories: r.nextEn,
    }));
    const prevSnapshot = chosen.map((r) => ({
      code: r.code,
      categories: r.liveEn.length > 0 ? r.liveEn : ['Unisex'],
    }));

    busy = true;
    showError('');
    clearUndo();
    updateSelectionButtons();

    try {
      const { lastRes, totalUpdated } = await sendBatches(itemsToSend);
      for (const r of chosen) {
        selectedCodes.delete(r.code);
        chipStates.delete(r.code);
      }
      if (lastRes) {
        await options.onApplied(lastRes);
      }
      startUndo(prevSnapshot);
      renderView();
      options.toast(
        `✅ Đã lưu phân loại mới cho ${totalUpdated} mẫu! (Có 10 giây để bấm Hoàn tác)`,
      );
    } catch (err: any) {
      const msg = formatServerError(err);
      showError(msg);
      options.toast(`❌ ${msg}`);
    } finally {
      busy = false;
      updateSelectionButtons();
      renderUndoStrip();
    }
  }

  async function runUndo() {
    if (busy || !undoState || !undoState.items.length) return;
    const snapshot = undoState.items.slice();
    busy = true;
    showError('');
    renderUndoStrip();
    updateSelectionButtons();

    try {
      const { lastRes, totalUpdated } = await sendBatches(snapshot);
      clearUndo();
      for (const it of snapshot) {
        selectedCodes.delete(it.code);
        chipStates.delete(it.code);
      }
      if (lastRes) {
        await options.onApplied(lastRes);
      }
      renderView();
      options.toast(`↩️ Đã hoàn tác phân loại cũ cho ${totalUpdated} mẫu!`);
    } catch (err: any) {
      const msg = formatServerError(err);
      showError(msg);
      options.toast(`❌ Hoàn tác thất bại: ${msg}`);
    } finally {
      busy = false;
      updateSelectionButtons();
      renderUndoStrip();
    }
  }

  // ==================== GẮN SỰ KIỆN ====================
  toggleBtn?.addEventListener('click', () => {
    isOpen = !isOpen;
    bodyEl?.classList.toggle('hidden', !isOpen);
    toggleBtn.setAttribute('aria-expanded', String(isOpen));
    toggleBtn.textContent = isOpen ? '▲ Thu gọn' : '📂 Mở khung duyệt';
    if (isOpen) {
      void loadSuggestions(false);
    }
  });

  errorCloseBtn?.addEventListener('click', () => showError(''));
  reloadBtn?.addEventListener('click', () => void loadSuggestions(true));
  applyBtn?.addEventListener('click', () => void applySelected());
  undoBtn?.addEventListener('click', () => void runUndo());

  clearSelBtn?.addEventListener('click', () => {
    selectedCodes.clear();
    renderView();
  });

  selectPageBtn?.addEventListener('click', () => {
    if (busy) return;
    const selectableOnPage = pageRows.filter((r) => r.hasChange && r.nextEn.length > 0 && !r.dismissed);
    if (selectableOnPage.length === 0) {
      options.toast('ℹ️ Các dòng trang này chưa có chip xanh/vàng nào đang bật — hãy bấm chọn chip trước.');
      return;
    }
    const allSelected = selectableOnPage.every((r) => selectedCodes.has(r.code));
    if (allSelected) {
      for (const r of selectableOnPage) selectedCodes.delete(r.code);
    } else {
      let capped = false;
      for (const r of selectableOnPage) {
        if (selectedCodes.has(r.code)) continue;
        if (selectedCodes.size >= MAX_BATCH) {
          capped = true;
          break;
        }
        selectedCodes.add(r.code);
      }
      if (capped) {
        options.toast(`⚠️ Đã chọn tối đa ${MAX_BATCH} mẫu cho 1 lần lưu. Hãy bấm Áp dụng trước rồi chọn tiếp.`);
      }
    }
    renderView();
  });

  filtersEl?.addEventListener('click', (ev) => {
    const btn = (ev.target as HTMLElement).closest<HTMLButtonElement>('[data-ass-filter]');
    if (!btn) return;
    const key = btn.dataset.assFilter;
    if (key === 'pending') {
      onlyPending = !onlyPending;
    } else if (key === 'add') {
      onlyAdd = !onlyAdd;
    } else if (key === 'rem') {
      onlyRem = !onlyRem;
    } else if (key === 'shirt') {
      kindFilter = kindFilter === 'shirt' ? 'all' : 'shirt';
    } else if (key === 'print') {
      kindFilter = kindFilter === 'print' ? 'all' : 'print';
    }
    currentPage = 1;
    renderView();
  });

  searchInput?.addEventListener('input', () => {
    searchQuery = searchInput.value;
    currentPage = 1;
    renderView();
  });

  prevBtn?.addEventListener('click', () => {
    if (currentPage > 1) {
      currentPage--;
      renderView();
    }
  });

  nextBtn?.addEventListener('click', () => {
    currentPage++;
    renderView();
  });

  listEl?.addEventListener('change', (ev) => {
    const chk = (ev.target as HTMLElement).closest<HTMLInputElement>('[data-ass-select]');
    if (!chk || busy) return;
    const code = chk.dataset.assSelect || '';
    const row = allRows.find((r) => r.code === code);
    if (!row) return;

    if (chk.checked) {
      if (!row.hasChange) {
        chk.checked = false;
        options.toast('ℹ️ Hãy bấm bật ít nhất 1 chip xanh (thêm) hoặc chip vàng (bỏ) ở dòng này trước.');
        return;
      }
      if (row.nextEn.length === 0) {
        chk.checked = false;
        options.toast(`⚠️ Mẫu ${row.code} cần giữ ít nhất 1 phân loại để lưu.`);
        return;
      }
      if (selectedCodes.size >= MAX_BATCH) {
        chk.checked = false;
        options.toast(`⚠️ Mỗi lần áp dụng tối đa ${MAX_BATCH} mẫu. Hãy bấm Áp dụng trước rồi chọn tiếp.`);
        return;
      }
      selectedCodes.add(code);
    } else {
      selectedCodes.delete(code);
    }
    renderView();
  });

  listEl?.addEventListener('click', (ev) => {
    if (busy) return;
    const target = ev.target as HTMLElement;

    const chipBtn = target.closest<HTMLButtonElement>('[data-ass-chip]');
    if (chipBtn) {
      const mode = chipBtn.dataset.assChip;
      const code = chipBtn.dataset.code || '';
      const slug = chipBtn.dataset.slug || '';
      const st = chipStates.get(code);
      if (!st || !slug) return;
      const set = mode === 'rem' ? st.rem : st.add;
      if (set.has(slug)) set.delete(slug);
      else set.add(slug);
      // Bấm chip là đã chọn dòng đó, khỏi phải tích thêm ô bên trái; tắt hết chip thì bỏ chọn
      if (!st.add.size && !st.rem.size) selectedCodes.delete(code);
      else if (!dismissed.has(code) && selectedCodes.size < MAX_BATCH) selectedCodes.add(code);
      renderView();
      return;
    }

    const dismissBtn = target.closest<HTMLButtonElement>('[data-ass-dismiss]');
    if (dismissBtn) {
      const code = dismissBtn.dataset.assDismiss || '';
      if (!code) return;
      if (dismissed.has(code)) {
        dismissed.delete(code);
      } else {
        dismissed.add(code);
        selectedCodes.delete(code);
      }
      saveDismissedSet(dismissed);
      renderView();
    }
  });

  document.addEventListener(
    'astro:before-swap',
    () => {
      clearUndo();
    },
    { once: true },
  );

  return {
    refresh() {
      if (loaded) renderView();
    },
  };
}
