/**
 * Chẩn đoán từ khóa khách tìm không ra cho Tab Thống kê (/admin & /admin1, #an-missed-list).
 * - Gộp từ khóa giống nhau (bỏ dấu, không phân biệt hoa/thường bằng `words()`), cộng lượt, xếp nhiều nhất trước.
 * - Tải lười `search-index.json` CHỈ khi Admin mở tab Thống kê (không tải ở trang khách hay tab khác).
 * - Chạy thử từng từ (tối đa 50 từ, chia nhịp nhỏ chống treo trang) bằng `smartSearch` trên cả mẫu áo & hình in 2D,
 *   tính luôn bảng từ đồng nghĩa đang lưu ở /admin.
 */
import type { SynonymRule } from '../config/site';
import { getStyleSlug } from '../data/styles';
import { hiddenSetOf, isHidden } from './design-display';
import { printDoc } from './print-doc';
import type { PrintLibraryItem } from './prints';
import { getCachedVisualIndex, loadVisualIndex, type VisualSearchIndex } from './search-index';
import { searchTextOf, smartSearch, words, type SearchDoc } from './smart-search';
import { normalizeDesignCode } from './url';

export const MAX_MISSED_DIAGNOSE = 50;

export interface RawMissedSearchItem {
  keyword?: unknown;
  count?: unknown;
}

export interface MergedMissedSearchItem {
  /** Khóa chuẩn hóa bỏ dấu từ `words()` */
  key: string;
  /** Nhãn đại diện giữ dấu tiếng Việt (ưu tiên bản khách gõ nhiều lượt nhất) */
  keyword: string;
  /** Tổng số lượt khách gõ */
  count: number;
}

export type MissedDiagnosisStatus = 'matched' | 'near' | 'missing';

export interface DiagnosedMissedSearchItem extends MergedMissedSearchItem {
  status: MissedDiagnosisStatus;
  matchCount: number;
}

export interface MissedSearchDesignInput {
  code: string;
  categories?: string[];
  alt?: string;
  description?: string;
  keywords?: string[];
  extraSearch?: string;
}

export interface CatalogSearchItem {
  kind: 'shirt' | 'print';
  code: string;
}

export interface RawSynonymLike {
  triggers?: string[] | string;
  expandsTo?: string;
  note?: string;
}

export interface AdminMissedSearchOptions {
  /** Base URL để tải `/data/search-index.json` (mặc định `'/'`) */
  baseUrl?: string;
  /** Danh sách mẫu áo hiện có (từ `getAllKnownDesigns()`) */
  getDesigns: () => readonly MissedSearchDesignInput[];
  /** Danh sách hình in 2D hiện có (từ `printStudio.listPrints()`) */
  getPrints: () => readonly PrintLibraryItem[];
  /** Danh sách mã mẫu đang ẩn với khách (nếu có) */
  getHiddenDesigns?: () => readonly string[] | null | undefined;
  /** Danh sách từ đồng nghĩa đã lưu ở /admin (`state.marketing.synonyms`) */
  getSynonyms: () => readonly RawSynonymLike[] | null | undefined;
  /** Gọi khi Admin bấm nút "Thêm từ đồng nghĩa" */
  onAddSynonym: (keyword: string) => void;
}

const HAS_DIACRITICS = /[^\x00-\x7F]/;

const esc = (v: unknown): string =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const nextTick = (): Promise<void> => new Promise((resolve) => window.setTimeout(resolve, 0));

/** Gộp các từ khóa tìm thiếu trùng nhau theo `words()`, cộng tổng lượt, xếp giảm dần. */
export function mergeMissedSearches(
  rawList: readonly RawMissedSearchItem[] | null | undefined,
  maxItems?: number,
): MergedMissedSearchItem[] {
  if (!Array.isArray(rawList) || rawList.length === 0) return [];
  const grouped = new Map<
    string,
    { key: string; keyword: string; count: number; bestVariantCount: number; bestHasAccent: boolean }
  >();

  for (const raw of rawList) {
    if (!raw || typeof raw !== 'object') continue;
    const display = String(raw.keyword ?? '').replace(/\s+/g, ' ').trim();
    if (!display) continue;
    const key = words(display);
    if (!key) continue;

    const parsedCount =
      raw.count === undefined || raw.count === null || raw.count === '' ? 1 : Math.round(Number(raw.count) || 0);
    if (parsedCount <= 0) continue;

    const hasAccent = HAS_DIACRITICS.test(display);
    const cur = grouped.get(key);
    if (!cur) {
      grouped.set(key, {
        key,
        keyword: display,
        count: parsedCount,
        bestVariantCount: parsedCount,
        bestHasAccent: hasAccent,
      });
    } else {
      cur.count += parsedCount;
      const preferThis =
        parsedCount > cur.bestVariantCount ||
        (parsedCount === cur.bestVariantCount && hasAccent && !cur.bestHasAccent) ||
        (parsedCount === cur.bestVariantCount &&
          hasAccent === cur.bestHasAccent &&
          display.length > cur.keyword.length);
      if (preferThis) {
        cur.keyword = display;
        cur.bestVariantCount = parsedCount;
        cur.bestHasAccent = hasAccent;
      }
    }
  }

  const sorted = [...grouped.values()]
    .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key))
    .map(({ key, keyword, count }) => ({ key, keyword, count }));

  return typeof maxItems === 'number' && maxItems > 0 ? sorted.slice(0, maxItems) : sorted;
}

/** Chuẩn hóa bảng từ đồng nghĩa đang lưu ở `/admin` (ô nhập có thể là chuỗi hoặc mảng). */
export function normalizeAdminSynonyms(
  rawSynonyms: readonly RawSynonymLike[] | null | undefined,
): SynonymRule[] | null {
  if (!Array.isArray(rawSynonyms)) return null;
  const normalized: SynonymRule[] = [];
  for (const rule of rawSynonyms) {
    if (!rule || typeof rule !== 'object') continue;
    const triggers = Array.isArray(rule.triggers)
      ? rule.triggers.map((t) => String(t ?? '').trim()).filter(Boolean)
      : String(rule.triggers ?? '')
          .split(/[,;\n]+/)
          .map((t) => t.trim())
          .filter(Boolean);
    const expandsTo = String(rule.expandsTo ?? '').trim();
    if (!triggers.length || !expandsTo) continue;
    normalized.push(
      rule.note ? { triggers, expandsTo, note: String(rule.note) } : { triggers, expandsTo },
    );
  }

  return normalized;
}

/**
 * Cho `readSynonyms()` của `smart-search.ts` thấy bảng đồng nghĩa của /admin trong đúng 1 lần gọi rồi trả lại như cũ:
 * các khung khác của /admin coi `__ITSME_LIVE_CONFIG__` có mặt là cấu hình web đầy đủ.
 */
function withAdminSynonyms<T>(rules: SynonymRule[] | null, run: () => T): T {
  if (!rules) return run();
  const g = globalThis as { __ITSME_LIVE_CONFIG__?: Record<string, any> };
  const prev = g.__ITSME_LIVE_CONFIG__;
  g.__ITSME_LIVE_CONFIG__ = { ...prev, marketing: { ...prev?.marketing, synonyms: rules } };
  try {
    return run();
  } finally {
    g.__ITSME_LIVE_CONFIG__ = prev;
  }
}

/**
 * Dựng danh sách tài liệu tìm kiếm gồm cả mẫu áo (`getAllKnownDesigns()`) và hình in 2D (`printStudio.listPrints()`),
 * theo đúng cách `GalleryMasonry.astro` và `kho-hinh-in-2d.astro` dựng để kết quả khớp web khách.
 */
export function buildCatalogSearchDocs(
  designs: readonly MissedSearchDesignInput[],
  prints: readonly PrintLibraryItem[],
  hiddenDesigns?: readonly string[] | null,
): SearchDoc<CatalogSearchItem>[] {
  const docs: SearchDoc<CatalogSearchItem>[] = [];
  const hiddenSet = hiddenDesigns && hiddenDesigns.length > 0 ? hiddenSetOf(hiddenDesigns) : null;
  const seenShirts = new Set<string>();

  for (const d of designs || []) {
    const code = normalizeDesignCode(d?.code || '') || String(d?.code || '').trim().toUpperCase();
    if (!code || seenShirts.has(code)) continue;
    if (hiddenSet && isHidden(code, hiddenSet)) continue;
    seenShirts.add(code);

    const cats = Array.isArray(d.categories) && d.categories.length > 0 ? d.categories : ['Unisex'];
    const numMatch = code.match(/(\d+)/);
    const nums = numMatch ? [String(Number.parseInt(numMatch[1], 10))] : [];
    const slugs = [...new Set(cats.map(getStyleSlug).filter(Boolean))];
    const parts: unknown[] = [code];
    if (d.alt) parts.push(d.alt);
    if (d.description) parts.push(d.description);
    if (Array.isArray(d.keywords) && d.keywords.length > 0) parts.push(...d.keywords);
    const baseText = searchTextOf(parts, cats);
    const text = d.extraSearch ? `${baseText} | ${d.extraSearch}` : baseText;

    docs.push({
      item: { kind: 'shirt', code },
      code,
      slugs,
      nums,
      text,
    });
  }

  const seenPrints = new Set<string>();
  for (const p of prints || []) {
    if (!p?.code) continue;
    const code = String(p.code).trim().toUpperCase();
    if (!code || seenPrints.has(code)) continue;
    seenPrints.add(code);

    const pd = printDoc(p);
    docs.push({
      item: { kind: 'print', code },
      code,
      slugs: pd.slugs,
      nums: pd.nums,
      text: pd.text,
    });
  }

  return docs;
}

/** Chạy thử 1 từ khóa và phân đúng 3 nhãn theo kết quả `smartSearch`. */
export function diagnoseMissedKeyword(
  item: MergedMissedSearchItem,
  docs: SearchDoc<CatalogSearchItem>[],
  visualIndex: VisualSearchIndex | null,
): DiagnosedMissedSearchItem {
  const result = smartSearch(item.keyword, docs, { visualIndex });
  const matchCount = result.items.length;
  const status: MissedDiagnosisStatus =
    matchCount === 0 ? 'missing' : result.near ? 'near' : 'matched';
  return {
    ...item,
    status,
    matchCount,
  };
}

export function labelOfDiagnosis(row: DiagnosedMissedSearchItem): string {
  if (row.status === 'matched') return `Đã khớp ${row.matchCount} mẫu`;
  if (row.status === 'near') return 'Chỉ gần đúng — thiếu từ đồng nghĩa';
  return 'Chưa có mẫu — nên làm thêm';
}

export function mountAdminMissedSearch(options: AdminMissedSearchOptions) {
  const listEl = document.getElementById('an-missed-list');
  const summaryEl = document.getElementById('an-missed-summary');
  const pillEl = document.getElementById('an-missed-status-pill');

  let mergedAll: MergedMissedSearchItem[] = [];
  let mergedTop: MergedMissedSearchItem[] = [];
  let lastSig = '';
  let diagnosed: DiagnosedMissedSearchItem[] | null = null;
  let tabOpened = false;
  let indexSettled = Boolean(getCachedVisualIndex());
  let indexLoading = false;
  let diagnosing = false;
  let dirty = false;
  let runSeq = 0;

  const isInsightsVisible = (): boolean => {
    const panel = document.querySelector<HTMLElement>('[data-adm-panel="insights"]');
    return Boolean(panel && !panel.classList.contains('hidden'));
  };

  const sigOf = (list: readonly MergedMissedSearchItem[]): string =>
    list.map((m) => `${m.key}\t${m.keyword}\t${m.count}`).join('\n');

  if (listEl && listEl.dataset.missedBound !== 'true') {
    listEl.dataset.missedBound = 'true';
    listEl.addEventListener('click', (ev) => {
      const btn = (ev.target as HTMLElement | null)?.closest<HTMLButtonElement>('[data-missed-add-syn]');
      if (!btn) return;
      const idx = Number(btn.dataset.missedAddSyn);
      const row = Number.isInteger(idx) && idx >= 0 ? diagnosed?.[idx] : undefined;
      if (!row) return;
      options.onAddSynonym(row.keyword);
    });
  }

  function renderHeaderState() {
    if (pillEl) {
      if (mergedAll.length === 0) {
        pillEl.textContent = '0 từ khóa';
      } else if (indexLoading) {
        pillEl.textContent = '⏳ Đang tải dữ liệu tìm...';
      } else if (diagnosing) {
        pillEl.textContent = `⏳ Đang chẩn đoán ${mergedTop.length} từ...`;
      } else if (diagnosed) {
        const needWork = diagnosed.filter((r) => r.status !== 'matched').length;
        pillEl.textContent = `${mergedAll.length} từ • ${needWork} cần xử lý`;
      } else {
        pillEl.textContent = `${mergedAll.length} từ khóa`;
      }
    }

    if (summaryEl) {
      if (mergedAll.length === 0) {
        summaryEl.textContent = 'Chưa có từ khóa tìm thiếu nào được ghi nhận.';
      } else if (indexLoading) {
        summaryEl.textContent = 'Đang tải dữ liệu tìm kiếm để kiểm tra từng từ — danh sách bên dưới vẫn hiện sẵn.';
      } else if (diagnosing) {
        summaryEl.textContent = `Đang chạy thử ${mergedTop.length} từ khóa trên kho mẫu áo & hình in 2D...`;
      } else if (diagnosed) {
        let matchedCnt = 0;
        let nearCnt = 0;
        let missingCnt = 0;
        for (const r of diagnosed) {
          if (r.status === 'matched') matchedCnt++;
          else if (r.status === 'near') nearCnt++;
          else missingCnt++;
        }
        summaryEl.textContent =
          `Đã kiểm tra ${diagnosed.length}${mergedAll.length > diagnosed.length ? `/${mergedAll.length}` : ''} từ: ` +
          `${matchedCnt} đã khớp • ${nearCnt} thiếu đồng nghĩa • ${missingCnt} chưa có mẫu.`;
      } else {
        summaryEl.textContent = 'Gộp từ giống nhau và kiểm tra ngay trên kho mẫu áo + hình in 2D hiện có.';
      }
    }
  }

  function renderDom() {
    renderHeaderState();
    if (!listEl) return;

    if (mergedTop.length === 0) {
      listEl.innerHTML = '<p class="text-muted">Chưa có từ khóa tìm thiếu nào.</p>';
      return;
    }

    const capNote =
      mergedAll.length > mergedTop.length
        ? `<p class="pt-1 text-[11px] text-muted">Đang hiện top ${mergedTop.length}/${mergedAll.length} từ khóa khách tìm nhiều nhất.</p>`
        : '';

    // Chưa tải xong dữ liệu tìm hoặc chưa chạy xong chẩn đoán: vẫn hiện danh sách gọn (từ + lượt)
    if (!diagnosed) {
      listEl.innerHTML =
        mergedTop
          .map(
            (m) => `
              <div class="flex items-center justify-between gap-2 rounded-xl border border-rose-500/30 bg-paper px-3 py-2">
                <span class="min-w-0 break-words font-semibold text-ink">"${esc(m.keyword)}"</span>
                <span class="shrink-0 rounded-full border border-rose-400/40 bg-rose-500/12 px-2 py-0.5 font-mono text-[10.5px] font-bold text-rose-400">${m.count} lượt</span>
              </div>
            `,
          )
          .join('') + capNote;
      return;
    }

    listEl.innerHTML =
      diagnosed
        .map((row, idx) => {
          const isMatched = row.status === 'matched';
          const isNear = row.status === 'near';
          const barCls = isMatched ? 'adm-bar-emerald' : isNear ? 'adm-bar-amber' : 'adm-bar-rose';
          const rowBorder = isMatched
            ? 'border-emerald-500/30'
            : isNear
              ? 'border-amber-400/40'
              : 'border-rose-500/35';
          const label = labelOfDiagnosis(row);

          return `
            <div class="flex flex-col gap-2 rounded-xl border ${rowBorder} bg-paper px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div class="min-w-0 flex-1 space-y-1">
                <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span class="min-w-0 break-words font-semibold text-ink">"${esc(row.keyword)}"</span>
                  <span class="shrink-0 rounded-full border border-rule bg-paper-2 px-2 py-0.5 font-mono text-[10.5px] font-bold text-muted">${row.count} lượt</span>
                </div>
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="${barCls} inline-flex items-center rounded-full border border-[var(--adm-bar-border)] bg-[var(--adm-bar-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--adm-bar-fg)]">${esc(label)}</span>
                </div>
              </div>
              ${
                !isMatched
                  ? `<button
                      type="button"
                      data-missed-add-syn="${idx}"
                      class="shrink-0 self-start sm:self-center cursor-pointer rounded-xl border border-accent/60 bg-accent/12 px-2.5 py-1.5 text-[11px] font-semibold text-accent transition-colors hover:bg-accent hover:text-paper"
                    >+ Thêm từ đồng nghĩa</button>`
                  : ''
              }
            </div>
          `;
        })
        .join('') + capNote;
  }

  async function ensureLoadedAndDiagnose() {
    const myRun = ++runSeq;
    dirty = false;

    if (mergedTop.length === 0) {
      diagnosed = [];
      indexLoading = false;
      diagnosing = false;
      renderDom();
      return;
    }

    let visualIndex = getCachedVisualIndex();
    if (!indexSettled && !visualIndex) {
      indexLoading = true;
      renderDom();
      visualIndex = await loadVisualIndex({ base: options.baseUrl || '/' });
      if (myRun !== runSeq) return;
      indexLoading = false;
      indexSettled = true;
    }

    diagnosing = true;
    renderDom();

    await nextTick();
    if (myRun !== runSeq) return;

    const synonyms = normalizeAdminSynonyms(options.getSynonyms());
    const docs = buildCatalogSearchDocs(
      options.getDesigns(),
      options.getPrints(),
      options.getHiddenDesigns?.(),
    );

    const results: DiagnosedMissedSearchItem[] = [];
    let sliceStart = performance.now();
    for (let i = 0; i < mergedTop.length; i++) {
      if (myRun !== runSeq) return;
      results.push(withAdminSynonyms(synonyms, () => diagnoseMissedKeyword(mergedTop[i], docs, visualIndex)));
      if ((i + 1) % 8 === 0 || performance.now() - sliceStart >= 12) {
        await nextTick();
        if (myRun !== runSeq) return;
        sliceStart = performance.now();
      }
    }

    if (myRun !== runSeq) return;
    diagnosing = false;
    diagnosed = results;
    renderDom();
  }

  return {
    /** Nhận danh sách thô từ `state.analytics`, gộp và hiển thị ngay; chỉ chạy chẩn đoán khi tab Thống kê đang mở. */
    render(rawList: readonly RawMissedSearchItem[] | null | undefined): number {
      const nextAll = mergeMissedSearches(rawList);
      const nextTop = nextAll.slice(0, MAX_MISSED_DIAGNOSE);
      const nextSig = sigOf(nextTop);

      // Không làm nhấp nháy hay chạy lại vô ích (vd: khi gõ lọc ở bảng khác cùng tab Thống kê)
      if (nextSig === lastSig && !dirty && (diagnosed !== null || indexLoading || diagnosing)) {
        mergedAll = nextAll;
        return mergedAll.length;
      }

      runSeq++;
      indexLoading = false;
      diagnosing = false;
      mergedAll = nextAll;
      mergedTop = nextTop;
      if (nextSig !== lastSig) {
        diagnosed = null;
      }
      lastSig = nextSig;
      renderDom();

      if (mergedTop.length > 0 && isInsightsVisible()) {
        tabOpened = true;
        void ensureLoadedAndDiagnose();
      } else if (mergedTop.length > 0) {
        dirty = true;
      }
      return mergedAll.length;
    },

    /** Gọi khi Admin mở Tab 3C (`insights`): bắt đầu tải `search-index.json` (1 lần) và chẩn đoán. */
    onTabOpen() {
      tabOpened = true;
      if (mergedTop.length === 0) return;
      if (!diagnosed || dirty) {
        void ensureLoadedAndDiagnose();
      }
    },

    /** Đánh dấu cần chẩn đoán lại (sau khi lưu từ đồng nghĩa, đổi phân loại hoặc cập nhật hình in). */
    refresh() {
      dirty = true;
      if (tabOpened && isInsightsVisible() && mergedTop.length > 0) {
        void ensureLoadedAndDiagnose();
      }
    },

    /** Dọn trạng thái khi đăng xuất. */
    reset() {
      runSeq++;
      mergedAll = [];
      mergedTop = [];
      lastSig = '';
      diagnosed = null;
      tabOpened = false;
      indexLoading = false;
      diagnosing = false;
      dirty = false;
      renderDom();
    },
  };
}
