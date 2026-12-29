/**
 * Màn hình quản lý đối tác KOL trong /admin & /admin1 (markup: components/AdminKolPanel.astro).
 * - Danh sách KOL (Sheet 21), thêm, sửa, tạm dừng / chạy lại (không có nút xóa).
 * - Ô mức riêng để trống hiển thị mức chung lấy từ state.bizRulesAdmin (dùng lại hàm từ utils/admin-rules.ts).
 * - Gom số đơn & hoa hồng tách tạm tính / đã duyệt / đã trả từ ordersList (500 đơn gần nhất).
 * - Nút chép 1 chạm: link chung, link theo mẫu, mã ưu đãi, mã Shopee, link báo cáo (không lưu token), tin nhắn mẫu.
 */

import {
  formatRuleDisplayValue,
  formatVnRuleNumber,
  parseVnRuleNumber,
  type BizRuleAdminItem,
  type BizRulesAdminPayload,
  type BizRuleTierRow,
} from './admin-rules';
import { KOL_TIPS, renderInlineTipHtml } from './admin-help';

export interface KolRecord {
  code: string;
  name: string;
  channel: string;
  phone: string;
  email: string;
  bank: string;
  note: string;
  status: 'Đang chạy' | 'Tạm dừng' | string;
  expiresAt: string;
  type: string;
  percent: number | null;
  perShirt: number | null;
  tiers: BizRuleTierRow[] | null;
  holdDays: number | null;
  kolMethod: string | null;
  perkVi: string;
  perkEn: string;
  shopeeCode: string;
  hasToken: boolean;
  updatedAt: string;
}

export type KolClickValue = number | { total?: number; d30?: number } | null | undefined;
export type KolClicksMap = Record<string, KolClickValue>;

interface KolOrderSummary {
  orders: number;
  pending: number;
  approved: number;
  paid: number;
}

interface MountAdminKolDeps {
  apiPost: (body: Record<string, any>) => Promise<any>;
  toast: (msg: string) => void;
  onKolsSynced: (nextKols: KolRecord[]) => void;
}

const SITE_ORIGIN = 'https://itsme.style';
const KOL_CODE_RE = /^[A-Z0-9]{3,15}$/;
const SHOPEE_CODE_RE = /^[A-Z0-9]+$/;

const FALLBACK_RULES: Record<string, BizRuleAdminItem> = {
  'kol.type': {
    key: 'kol.type',
    group: 'kol',
    label: 'Kiểu hoa hồng',
    help: '',
    type: 'select',
    def: 'Theo %',
    value: 'Theo %',
    options: ['Theo %', 'Tiền mỗi áo', 'Bậc thang'],
  },
  'kol.percent': {
    key: 'kol.percent',
    group: 'kol',
    label: 'Mức %',
    help: '',
    type: 'percent',
    def: 10,
    value: 10,
    min: 0,
    max: 50,
    unit: '%',
  },
  'kol.perShirt': {
    key: 'kol.perShirt',
    group: 'kol',
    label: 'Tiền mỗi áo',
    help: '',
    type: 'money',
    def: 35000,
    value: 35000,
    min: 0,
    max: 500000,
    unit: 'đ',
  },
  'kol.tiers': {
    key: 'kol.tiers',
    group: 'kol',
    label: 'Bảng bậc thang',
    help: '',
    type: 'tiers',
    def: [
      { from: 1, mode: 'percent', value: 10 },
      { from: 11, mode: 'percent', value: 15 },
      { from: 31, mode: 'percent', value: 20 },
    ],
    value: [
      { from: 1, mode: 'percent', value: 10 },
      { from: 11, mode: 'percent', value: 15 },
      { from: 31, mode: 'percent', value: 20 },
    ],
  },
  'kol.holdDays': {
    key: 'kol.holdDays',
    group: 'kol',
    label: 'Số ngày chờ duyệt',
    help: '',
    type: 'number',
    def: 7,
    value: 7,
    min: 0,
    max: 90,
    unit: 'ngày',
  },
  'kol.perkVi': {
    key: 'kol.perkVi',
    group: 'kol',
    label: 'Ưu đãi cho fan (VI)',
    help: '',
    type: 'text',
    def: 'Giảm 10% đơn in áo',
    value: 'Giảm 10% đơn in áo',
  },
  'kol.perkEn': {
    key: 'kol.perkEn',
    group: 'kol',
    label: 'Ưu đãi cho fan (EN)',
    help: '',
    type: 'text',
    def: '10% off custom print order',
    value: '10% off custom print order',
  },
  'kol.shopeeCodeMax': {
    key: 'kol.shopeeCodeMax',
    group: 'kol',
    label: 'Số ký tự tối đa của mã Shopee',
    help: '',
    type: 'number',
    def: 5,
    value: 5,
    min: 1,
    max: 20,
  },
  'market.kolMethod': {
    key: 'market.kolMethod',
    group: 'market',
    label: 'Tính đơn sàn cho KOL bằng',
    help: '',
    type: 'select',
    def: 'Mã giảm giá',
    value: 'Mã giảm giá',
    options: ['Mã giảm giá', 'Link Affiliate'],
  },
};

const esc = (v: unknown): string =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const normVn = (s: string): string =>
  String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .trim();

function formatVnd(amount: number): string {
  return `${Math.round(Number(amount) || 0).toLocaleString('vi-VN')}đ`;
}

function getVnTodayYmd(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function formatYmdToVn(ymd: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd || '').trim());
  return m ? `${m[3]}/${m[2]}/${m[1]}` : String(ymd || '');
}

function cleanShirtCode(raw: string): string {
  return String(raw || '')
    .trim()
    .replace(/^#/, '')
    .replace(/[/?#\s]+/g, '')
    .toUpperCase();
}

function normalizeTiersList(val: unknown): BizRuleTierRow[] {
  if (!Array.isArray(val)) return [];
  return val
    .map((r: any) => ({
      from: Number(r?.from),
      mode: (r?.mode === 'money' ? 'money' : 'percent') as 'percent' | 'money',
      value: Number(r?.value),
    }))
    .filter((r) => Number.isFinite(r.from) && Number.isFinite(r.value))
    .sort((a, b) => a.from - b.from);
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {}
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    ta.style.top = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.value = '';
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

function parseClickEntry(entry: KolClickValue): { total: number | null; d30: number | null } {
  if (typeof entry === 'number' && Number.isFinite(entry)) {
    return { total: Math.max(0, Math.round(entry)), d30: null };
  }
  if (entry && typeof entry === 'object') {
    const totalNum = Number(entry.total);
    const d30Num = Number(entry.d30);
    return {
      total: Number.isFinite(totalNum) ? Math.max(0, Math.round(totalNum)) : null,
      d30: Number.isFinite(d30Num) ? Math.max(0, Math.round(d30Num)) : null,
    };
  }
  return { total: null, d30: null };
}

export function mountAdminKol(deps: MountAdminKolDeps) {
  let kols: KolRecord[] | null = null;
  let bizRulesAdmin: BizRulesAdminPayload | null = null;
  let kolClicks: KolClicksMap = {};

  let ordersStatus: 'idle' | 'loading' | 'ok' | 'error' = 'idle';
  let orderStatsByKol = new Map<string, KolOrderSummary>();
  let ordersFetchPromise: Promise<void> | null = null;

  let formMode: 'closed' | 'add' | 'edit' = 'closed';
  let editingKol: KolRecord | null = null;
  let customTiers: Array<{ from: string; mode: 'percent' | 'money'; value: string }> | null = null;
  let saving = false;

  const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T | null;

  const listCountEl = $('kol-list-count');
  const addBtn = $<HTMLButtonElement>('kol-add-btn');
  const refreshOrdersBtn = $<HTMLButtonElement>('kol-refresh-orders-btn');
  const searchInput = $<HTMLInputElement>('kol-search-input');
  const filterStatusEl = $<HTMLSelectElement>('kol-filter-status');
  const shirtCodeInput = $<HTMLInputElement>('kol-shirt-code-input');
  const listWrap = $('kol-list-wrap');
  const ordersNoteEl = $('kol-orders-note');

  const formBox = $('kol-form-box');
  const formEl = $<HTMLFormElement>('kol-form');
  const formTitleEl = $('kol-form-title');
  const formErrorEl = $('kol-form-error');
  const formCloseBtn = $<HTMLButtonElement>('kol-form-close-btn');
  const formCancelBtn = $<HTMLButtonElement>('kol-form-cancel-btn');
  const formSubmitBtn = $<HTMLButtonElement>('kol-form-submit-btn');

  const fCode = $<HTMLInputElement>('kol-f-code');
  const fCodeHint = $('kol-f-code-hint');
  const fName = $<HTMLInputElement>('kol-f-name');
  const fStatus = $<HTMLSelectElement>('kol-f-status');
  const fChannel = $<HTMLInputElement>('kol-f-channel');
  const fExpires = $<HTMLInputElement>('kol-f-expires');
  const fShopee = $<HTMLInputElement>('kol-f-shopee');
  const fShopeeHint = $('kol-f-shopee-hint');
  const fPhone = $<HTMLInputElement>('kol-f-phone');
  const fEmail = $<HTMLInputElement>('kol-f-email');
  const fBank = $<HTMLInputElement>('kol-f-bank');
  const fNote = $<HTMLTextAreaElement>('kol-f-note');

  const fType = $<HTMLSelectElement>('kol-f-type');
  const fPercent = $<HTMLInputElement>('kol-f-percent');
  const fPercentHint = $('kol-f-percent-hint');
  const fPerShirt = $<HTMLInputElement>('kol-f-pershirt');
  const fPerShirtHint = $('kol-f-pershirt-hint');
  const fHoldDays = $<HTMLInputElement>('kol-f-holddays');
  const fHoldDaysHint = $('kol-f-holddays-hint');
  const fKolMethod = $<HTMLSelectElement>('kol-f-kolmethod');
  const fPerkVi = $<HTMLInputElement>('kol-f-perkvi');
  const fPerkViHint = $('kol-f-perkvi-hint');
  const fPerkEn = $<HTMLInputElement>('kol-f-perken');
  const fPerkEnHint = $('kol-f-perken-hint');
  const fTiersWrap = $('kol-f-tiers-wrap');
  const fTiersAddBtn = $<HTMLButtonElement>('kol-f-tiers-add-btn');
  const fTiersClearBtn = $<HTMLButtonElement>('kol-f-tiers-clear-btn');

  const tokenStrip = $('kol-token-strip');
  const tokenStripTitle = $('kol-token-strip-title');
  const tokenStripInput = $<HTMLInputElement>('kol-token-strip-input');
  const tokenStripCopy = $<HTMLButtonElement>('kol-token-strip-copy');
  const tokenStripClose = $<HTMLButtonElement>('kol-token-strip-close');

  function clearTokenStrip() {
    if (tokenStripInput) tokenStripInput.value = '';
    tokenStrip?.classList.add('hidden');
    tokenStrip?.classList.remove('flex');
  }

  function showTokenFallbackStrip(code: string, reportUrl: string) {
    if (!tokenStrip || !tokenStripInput) return;
    if (tokenStripTitle) {
      tokenStripTitle.textContent = `🔑 Link báo cáo mới cho ${code} (chỉ hiện 1 lần, trang báo cáo sắp mở)`;
    }
    tokenStripInput.value = reportUrl;
    tokenStrip.classList.remove('hidden');
    tokenStrip.classList.add('flex');
    tokenStrip.scrollIntoView({ behavior: 'smooth', block: 'center' });
    tokenStripInput.focus();
    tokenStripInput.select();
  }

  document.addEventListener('astro:before-swap', clearTokenStrip);

  function getRuleItem(key: string): BizRuleAdminItem {
    const found = bizRulesAdmin?.items?.find((it) => it.key === key);
    return found || FALLBACK_RULES[key];
  }

  function getRuleValue(key: string): unknown {
    const item = getRuleItem(key);
    return item.value !== undefined && item.value !== null && item.value !== '' ? item.value : item.def;
  }

  function getRuleDisplay(key: string): string {
    const item = getRuleItem(key);
    return formatRuleDisplayValue(item, getRuleValue(key));
  }

  function getShopeeMax(): number {
    const n = parseVnRuleNumber(getRuleValue('kol.shopeeCodeMax'));
    return (Number.isFinite(n) && n >= 1 && n <= 20 ? Math.round(n) : 5) + 4; // 4 ký tự đầu Shopee tự gắn cho shop
  }

  function getDefaultPerkVi(): string {
    const val = String(getRuleValue('kol.perkVi') ?? '').trim();
    return val || 'Giảm 10% đơn in áo';
  }

  function isPromosTabVisible(): boolean {
    const section = $('adm-kol-section');
    const panel = section?.closest<HTMLElement>('[data-adm-panel]');
    return Boolean(panel && !panel.classList.contains('hidden'));
  }

  function syncInputHints() {
    const bindHint = (input: HTMLInputElement | null, hintEl: HTMLElement | null, ruleKey: string) => {
      const text = `Đang theo mức chung: ${getRuleDisplay(ruleKey)}`;
      if (input) input.placeholder = text;
      if (hintEl) {
        const isBlank = !input || !input.value.trim();
        hintEl.textContent = isBlank ? text : `Mức chung hiện tại: ${getRuleDisplay(ruleKey)}`;
      }
    };

    bindHint(fPercent, fPercentHint, 'kol.percent');
    bindHint(fPerShirt, fPerShirtHint, 'kol.perShirt');
    bindHint(fHoldDays, fHoldDaysHint, 'kol.holdDays');
    bindHint(fPerkVi, fPerkViHint, 'kol.perkVi');
    bindHint(fPerkEn, fPerkEnHint, 'kol.perkEn');
  }

  function syncRulePlaceholdersAndOptions(rerenderTiers = false) {
    const typeRule = getRuleItem('kol.type');
    const typeOptions =
      Array.isArray(typeRule.options) && typeRule.options.length > 0
        ? typeRule.options
        : ['Theo %', 'Tiền mỗi áo', 'Bậc thang'];
    const typeDefaultText = getRuleDisplay('kol.type');
    if (fType) {
      const prev = fType.value;
      fType.innerHTML = [
        `<option value="">Đang theo mức chung: ${esc(typeDefaultText)}</option>`,
        ...typeOptions.map((opt) => `<option value="${esc(opt)}">${esc(opt)}</option>`),
      ].join('');
      fType.value = prev;
    }

    const methodRule = getRuleItem('market.kolMethod');
    const methodOptions =
      Array.isArray(methodRule.options) && methodRule.options.length > 0
        ? methodRule.options
        : ['Mã giảm giá', 'Link Affiliate'];
    const methodDefaultText = getRuleDisplay('market.kolMethod');
    if (fKolMethod) {
      const prev = fKolMethod.value;
      fKolMethod.innerHTML = [
        `<option value="">Đang theo mức chung: ${esc(methodDefaultText)}</option>`,
        ...methodOptions.map((opt) => `<option value="${esc(opt)}">${esc(opt)}</option>`),
      ].join('');
      fKolMethod.value = prev;
    }

    const shopeeMax = getShopeeMax();
    if (fShopee) fShopee.maxLength = shopeeMax;
    if (fShopeeHint) {
      fShopeeHint.textContent = `Nhập đủ mã khách gõ trên Shopee, gồm cả 4 ký tự đầu của shop. Chữ không dấu và số, tối đa ${shopeeMax} ký tự.`;
    }

    syncInputHints();

    if (rerenderTiers || !customTiers || customTiers.length === 0) {
      renderFormTiersEditor();
    }
  }

  function renderFormTiersEditor() {
    if (!fTiersWrap) return;
    const defaultTiersText = getRuleDisplay('kol.tiers');

    if (!customTiers || customTiers.length === 0) {
      if (fTiersAddBtn) fTiersAddBtn.textContent = '+ Đặt bậc thang riêng';
      fTiersClearBtn?.classList.add('hidden');
      fTiersWrap.innerHTML = `
        <div class="rounded-xl border border-dashed border-rule bg-paper/70 px-3 py-2 text-xs text-muted">
          Đang theo mức chung: <strong class="font-mono text-ink/90">${esc(defaultTiersText)}</strong>
        </div>
      `;
      return;
    }

    if (fTiersAddBtn) fTiersAddBtn.textContent = '+ Thêm bậc';
    fTiersClearBtn?.classList.remove('hidden');

    fTiersWrap.innerHTML = customTiers
      .map(
        (r, idx) => `
          <div class="flex flex-wrap items-center gap-1.5 rounded-xl border border-rule/80 bg-paper p-2 text-xs">
            <span class="text-muted">Từ áo thứ</span>
            <input
              type="text"
              inputmode="numeric"
              data-kol-tier-from="${idx}"
              value="${esc(r.from)}"
              class="w-14 rounded-lg border border-rule bg-paper-2 px-2 py-1 text-center font-mono text-xs font-bold text-ink focus:border-accent focus:outline-none"
            />
            <span class="text-muted">hưởng</span>
            <input
              type="text"
              inputmode="decimal"
              data-kol-tier-val="${idx}"
              value="${esc(r.value)}"
              class="w-24 rounded-lg border border-rule bg-paper-2 px-2 py-1 font-mono text-xs font-bold text-ink focus:border-accent focus:outline-none"
            />
            <select
              data-kol-tier-mode="${idx}"
              class="rounded-lg border border-rule bg-paper-2 px-2 py-1 text-xs font-semibold text-ink focus:border-accent focus:outline-none"
            >
              <option value="percent" ${r.mode === 'percent' ? 'selected' : ''}>% đơn</option>
              <option value="money" ${r.mode === 'money' ? 'selected' : ''}>đ / áo</option>
            </select>
            <button
              type="button"
              data-kol-tier-del="${idx}"
              title="Xóa bậc này"
              class="ml-auto cursor-pointer rounded-lg border border-rose-500/40 bg-rose-500/10 px-2 py-1 text-[11px] font-bold text-rose-300 hover:bg-rose-500/25"
            >
              ✕
            </button>
          </div>
        `,
      )
      .join('');

    fTiersWrap.querySelectorAll<HTMLInputElement>('[data-kol-tier-from]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const idx = Number(inp.dataset.kolTierFrom);
        if (customTiers && customTiers[idx]) customTiers[idx].from = inp.value;
      });
    });

    fTiersWrap.querySelectorAll<HTMLInputElement>('[data-kol-tier-val]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const idx = Number(inp.dataset.kolTierVal);
        if (customTiers && customTiers[idx]) customTiers[idx].value = inp.value;
      });
    });

    fTiersWrap.querySelectorAll<HTMLSelectElement>('[data-kol-tier-mode]').forEach((sel) => {
      sel.addEventListener('change', () => {
        const idx = Number(sel.dataset.kolTierMode);
        if (customTiers && customTiers[idx]) {
          customTiers[idx].mode = sel.value === 'money' ? 'money' : 'percent';
        }
      });
    });

    fTiersWrap.querySelectorAll<HTMLButtonElement>('[data-kol-tier-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.kolTierDel);
        if (!customTiers) return;
        customTiers.splice(idx, 1);
        if (customTiers.length === 0) customTiers = null;
        renderFormTiersEditor();
      });
    });
  }

  function showFormError(msg: string) {
    if (!formErrorEl) return;
    if (!msg) {
      formErrorEl.textContent = '';
      formErrorEl.classList.add('hidden');
      return;
    }
    formErrorEl.textContent = msg;
    formErrorEl.classList.remove('hidden');
    formErrorEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function closeForm() {
    formMode = 'closed';
    editingKol = null;
    customTiers = null;
    showFormError('');
    formBox?.classList.add('hidden');
  }

  function openForm(mode: 'add' | 'edit', kol?: KolRecord) {
    formMode = mode;
    editingKol = mode === 'edit' && kol ? kol : null;
    showFormError('');

    if (formTitleEl) {
      formTitleEl.textContent =
        mode === 'edit' && kol ? `✏️ Sửa hồ sơ KOL: ${kol.code}` : '➕ Thêm KOL mới';
    }

    syncRulePlaceholdersAndOptions();

    if (fCode) {
      fCode.value = kol?.code || '';
      fCode.disabled = mode === 'edit';
      fCode.classList.toggle('opacity-65', mode === 'edit');
      fCode.classList.toggle('cursor-not-allowed', mode === 'edit');
    }
    if (fCodeHint) {
      fCodeHint.textContent =
        mode === 'edit'
          ? 'Đã khóa mã KOL để giữ lịch sử đơn và hoa hồng (không đổi mã).'
          : 'A–Z và 0–9, 3–15 ký tự, không bắt đầu ITSME.';
    }

    if (fName) fName.value = kol?.name || '';
    if (fStatus) fStatus.value = kol?.status === 'Tạm dừng' ? 'Tạm dừng' : 'Đang chạy';
    if (fChannel) fChannel.value = kol?.channel || '';
    if (fExpires) fExpires.value = kol?.expiresAt || '';
    if (fShopee) fShopee.value = kol?.shopeeCode || '';
    if (fPhone) fPhone.value = kol?.phone || '';
    if (fEmail) fEmail.value = kol?.email || '';
    if (fBank) fBank.value = kol?.bank || '';
    if (fNote) fNote.value = kol?.note || '';

    if (fType) fType.value = kol?.type || '';
    if (fPercent) {
      fPercent.value = kol && kol.percent !== null && kol.percent !== undefined ? formatVnRuleNumber(kol.percent) : '';
    }
    if (fPerShirt) {
      fPerShirt.value = kol && kol.perShirt !== null && kol.perShirt !== undefined ? formatVnRuleNumber(kol.perShirt) : '';
    }
    if (fHoldDays) {
      fHoldDays.value = kol && kol.holdDays !== null && kol.holdDays !== undefined ? formatVnRuleNumber(kol.holdDays) : '';
    }
    if (fKolMethod) fKolMethod.value = kol?.kolMethod || '';
    if (fPerkVi) fPerkVi.value = kol?.perkVi || '';
    if (fPerkEn) fPerkEn.value = kol?.perkEn || '';

    if (kol && Array.isArray(kol.tiers) && kol.tiers.length > 0) {
      customTiers = kol.tiers.map((t) => ({
        from: String(t.from ?? ''),
        mode: t.mode === 'money' ? 'money' : 'percent',
        value: Number.isFinite(Number(t.value)) ? formatVnRuleNumber(t.value) : String(t.value ?? ''),
      }));
    } else {
      customTiers = null;
    }

    syncRulePlaceholdersAndOptions(true);

    formBox?.classList.remove('hidden');
    formBox?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (mode === 'add') fCode?.focus();
    else fName?.focus();
  }

  function validateNumericOverride(
    raw: string,
    ruleKey: string,
    label: string,
    integerOnly: boolean,
  ): { ok: true; value: number | '' } | { ok: false; error: string } {
    const trimmed = raw.trim();
    if (!trimmed) return { ok: true, value: '' };
    const n = parseVnRuleNumber(trimmed);
    if (!Number.isFinite(n)) {
      return { ok: false, error: `Ô "${label}" chỉ nhận con số hợp lệ.` };
    }
    if (integerOnly && Math.floor(n) !== n) {
      return { ok: false, error: `Ô "${label}" phải là số nguyên.` };
    }
    const meta = getRuleItem(ruleKey);
    const val = integerOnly ? Math.round(n) : Math.round(n * 1000) / 1000;
    if (typeof meta.min === 'number' && val < meta.min) {
      return {
        ok: false,
        error: `Ô "${label}" thấp nhất là ${formatVnRuleNumber(meta.min)}${meta.unit ? ' ' + meta.unit : ''}.`,
      };
    }
    if (typeof meta.max === 'number' && val > meta.max) {
      return {
        ok: false,
        error: `Ô "${label}" tối đa là ${formatVnRuleNumber(meta.max)}${meta.unit ? ' ' + meta.unit : ''}.`,
      };
    }
    return { ok: true, value: val };
  }

  function validateCustomTiers(): { ok: true; value: BizRuleTierRow[] | '' } | { ok: false; error: string } {
    if (!customTiers || customTiers.length === 0) return { ok: true, value: '' };
    if (customTiers.length > 20) return { ok: false, error: 'Bảng bậc thang tối đa 20 dòng.' };
    const seenFrom = new Set<number>();
    const out: BizRuleTierRow[] = [];
    for (let i = 0; i < customTiers.length; i++) {
      const row = customTiers[i];
      const fromNum = parseVnRuleNumber(row.from);
      if (!Number.isFinite(fromNum) || fromNum < 1 || Math.floor(fromNum) !== fromNum) {
        return { ok: false, error: `Bậc thang dòng ${i + 1}: "Từ áo thứ" phải là số nguyên từ 1 trở lên.` };
      }
      if (seenFrom.has(fromNum)) {
        return { ok: false, error: `Bảng bậc thang bị trùng hai dòng cùng "Từ áo thứ ${fromNum}".` };
      }
      seenFrom.add(fromNum);
      const valNum = parseVnRuleNumber(row.value);
      if (!Number.isFinite(valNum) || valNum < 0) {
        return { ok: false, error: `Bậc từ áo thứ ${fromNum}: vui lòng nhập mức hưởng hợp lệ.` };
      }
      if (row.mode === 'percent' && valNum > 50) {
        return { ok: false, error: `Bậc từ áo thứ ${fromNum}: mức phần trăm tối đa 50%.` };
      }
      if (row.mode === 'money' && valNum > 500000) {
        return { ok: false, error: `Bậc từ áo thứ ${fromNum}: tiền mỗi áo tối đa 500.000đ.` };
      }
      out.push({
        from: fromNum,
        mode: row.mode,
        value: row.mode === 'money' ? Math.round(valNum) : Math.round(valNum * 100) / 100,
      });
    }
    out.sort((a, b) => a.from - b.from);
    return { ok: true, value: out };
  }

  async function handleFormSubmit(ev: Event) {
    ev.preventDefault();
    if (saving) return;
    showFormError('');

    const isNew = formMode === 'add';
    const orig = editingKol;
    const code = (isNew ? fCode?.value || '' : orig?.code || '').trim().toUpperCase();

    if (isNew) {
      if (!KOL_CODE_RE.test(code) || code.startsWith('ITSME')) {
        showFormError('Mã KOL gồm 3 đến 15 chữ không dấu hoặc số (A–Z, 0–9), không bắt đầu bằng ITSME.');
        fCode?.focus();
        return;
      }
    } else if (!code) {
      showFormError('Thiếu mã KOL đang sửa.');
      return;
    }

    const name = (fName?.value || '').trim();
    if (!name) {
      showFormError('Vui lòng nhập tên KOL.');
      fName?.focus();
      return;
    }

    const status = fStatus?.value === 'Tạm dừng' ? 'Tạm dừng' : 'Đang chạy';
    const channel = (fChannel?.value || '').trim();
    const expiresAt = (fExpires?.value || '').trim();
    const shopeeCode = (fShopee?.value || '').trim().toUpperCase();
    const phone = (fPhone?.value || '').trim();
    const email = (fEmail?.value || '').trim();
    const bank = (fBank?.value || '').trim();
    const note = (fNote?.value || '').trim();

    const shopeeChanged = isNew ? Boolean(shopeeCode) : shopeeCode !== (orig?.shopeeCode || '').toUpperCase();
    if (shopeeCode && shopeeChanged) {
      const maxShop = getShopeeMax();
      if (!SHOPEE_CODE_RE.test(shopeeCode) || shopeeCode.length > maxShop) {
        showFormError(`Mã Shopee chỉ gồm chữ không dấu và số, tối đa ${maxShop} ký tự.`);
        fShopee?.focus();
        return;
      }
    }

    const type = (fType?.value || '').trim();
    const kolMethod = (fKolMethod?.value || '').trim();
    const perkVi = (fPerkVi?.value || '').trim();
    const perkEn = (fPerkEn?.value || '').trim();

    const pctCheck = validateNumericOverride(fPercent?.value || '', 'kol.percent', 'Mức % riêng', false);
    if (!pctCheck.ok) {
      showFormError(pctCheck.error);
      fPercent?.focus();
      return;
    }
    const perShirtCheck = validateNumericOverride(fPerShirt?.value || '', 'kol.perShirt', 'Tiền mỗi áo riêng', true);
    if (!perShirtCheck.ok) {
      showFormError(perShirtCheck.error);
      fPerShirt?.focus();
      return;
    }
    const holdCheck = validateNumericOverride(fHoldDays?.value || '', 'kol.holdDays', 'Số ngày chờ duyệt riêng', true);
    if (!holdCheck.ok) {
      showFormError(holdCheck.error);
      fHoldDays?.focus();
      return;
    }
    const tiersCheck = validateCustomTiers();
    if (!tiersCheck.ok) {
      showFormError(tiersCheck.error);
      return;
    }

    // Chỉ gửi các ô đã đổi; gửi '' ở ô mức riêng = theo mức chung
    const delta: Record<string, any> = { code };
    let changedCount = 0;

    const putTextIfChanged = (key: string, nextVal: string, oldVal: string) => {
      if (isNew) {
        if (nextVal !== '') {
          delta[key] = nextVal;
          changedCount++;
        }
      } else if (nextVal !== oldVal) {
        delta[key] = nextVal;
        changedCount++;
      }
    };

    if (isNew || name !== (orig?.name || '')) {
      delta.name = name;
      changedCount++;
    }
    if (isNew) {
      if (status !== 'Đang chạy') {
        delta.status = status;
        changedCount++;
      }
    } else if (status !== (orig?.status || 'Đang chạy')) {
      delta.status = status;
      changedCount++;
    }

    putTextIfChanged('channel', channel, orig?.channel || '');
    putTextIfChanged('expiresAt', expiresAt, orig?.expiresAt || '');
    putTextIfChanged('shopeeCode', shopeeCode, (orig?.shopeeCode || '').toUpperCase());
    putTextIfChanged('phone', phone, orig?.phone || '');
    putTextIfChanged('email', email, orig?.email || '');
    putTextIfChanged('bank', bank, orig?.bank || '');
    putTextIfChanged('note', note, orig?.note || '');
    putTextIfChanged('type', type, orig?.type || '');
    putTextIfChanged('kolMethod', kolMethod, orig?.kolMethod || '');
    putTextIfChanged('perkVi', perkVi, orig?.perkVi || '');
    putTextIfChanged('perkEn', perkEn, orig?.perkEn || '');

    const putNumIfChanged = (key: string, nextVal: number | '', oldVal: number | null | undefined) => {
      const oldNorm: number | '' =
        oldVal === null || oldVal === undefined || !Number.isFinite(Number(oldVal)) ? '' : Number(oldVal);
      if (isNew) {
        if (nextVal !== '') {
          delta[key] = nextVal;
          changedCount++;
        }
      } else if (nextVal !== oldNorm) {
        delta[key] = nextVal;
        changedCount++;
      }
    };

    putNumIfChanged('percent', pctCheck.value, orig?.percent);
    putNumIfChanged('perShirt', perShirtCheck.value, orig?.perShirt);
    putNumIfChanged('holdDays', holdCheck.value, orig?.holdDays);

    const oldTiersNorm = normalizeTiersList(orig?.tiers);
    const nextTiersNorm = Array.isArray(tiersCheck.value) ? normalizeTiersList(tiersCheck.value) : [];
    const tiersChanged = JSON.stringify(oldTiersNorm) !== JSON.stringify(nextTiersNorm);
    if (isNew) {
      if (nextTiersNorm.length > 0) {
        delta.tiers = nextTiersNorm;
        changedCount++;
      }
    } else if (tiersChanged) {
      delta.tiers = nextTiersNorm.length > 0 ? nextTiersNorm : '';
      changedCount++;
    }

    if (!isNew && changedCount === 0) {
      closeForm();
      deps.toast('Không có thay đổi nào cần lưu.');
      return;
    }

    saving = true;
    const origBtnText = formSubmitBtn?.textContent || '💾 Lưu hồ sơ KOL';
    if (formSubmitBtn) {
      formSubmitBtn.disabled = true;
      formSubmitBtn.textContent = '⏳ Đang lưu...';
    }

    try {
      const res = await deps.apiPost({
        action: 'adminSaveKol',
        data: { isNew, kol: delta },
      });
      if (Array.isArray(res?.kols)) {
        kols = res.kols;
        deps.onKolsSynced(res.kols);
      }
      closeForm();
      renderKpisAndList();
      deps.toast(isNew ? `✅ Đã thêm KOL ${code}` : `✅ Đã cập nhật KOL ${code}`);
    } catch (err: any) {
      // Hiện nguyên văn lỗi máy chủ trả về
      const msg = String(err?.message || 'Không lưu được hồ sơ KOL.');
      showFormError(msg);
      deps.toast(`❌ ${msg}`);
    } finally {
      saving = false;
      if (formSubmitBtn) {
        formSubmitBtn.disabled = false;
        formSubmitBtn.textContent = origBtnText;
      }
    }
  }

  async function fetchKolOrderStats(force = false): Promise<void> {
    if (ordersFetchPromise && !force) return ordersFetchPromise;
    ordersStatus = 'loading';
    if (refreshOrdersBtn) refreshOrdersBtn.disabled = true;
    if (ordersNoteEl) ordersNoteEl.textContent = '⏳ Đang tải số đơn & hoa hồng (500 đơn gần nhất)...';
    renderKpisAndList();

    const run = (async () => {
      try {
        const res = await deps.apiPost({ action: 'ordersList', data: { limit: 500 } });
        if (!res || res.ok === false || !Array.isArray(res.orders)) {
          throw new Error(res?.error || 'Không đọc được danh sách đơn');
        }
        const map = new Map<string, KolOrderSummary>();
        for (const o of res.orders) {
          const code = String(o?.kolCode || '').trim().toUpperCase();
          if (!code) continue;
          const st = String(o?.status || '').trim();
          if (st === 'Đã hủy' || st === 'Chờ xác nhận') continue;

          let entry = map.get(code);
          if (!entry) {
            entry = { orders: 0, pending: 0, approved: 0, paid: 0 };
            map.set(code, entry);
          }
          entry.orders += 1;

          const comm = Math.max(0, Math.round(Number(o?.commission) || 0));
          const cst = String(o?.commissionStatus || '').trim();
          if (cst === 'Tạm tính') entry.pending += comm;
          else if (cst === 'Đã duyệt') entry.approved += comm;
          else if (cst === 'Đã trả') entry.paid += comm;
        }
        orderStatsByKol = map;
        ordersStatus = 'ok';
        if (ordersNoteEl) {
          ordersNoteEl.textContent = 'Số đơn và hoa hồng tính trên 500 đơn gần nhất (bỏ đơn Đã hủy và Chờ xác nhận).';
        }
      } catch {
        orderStatsByKol = new Map();
        ordersStatus = 'error';
        if (ordersNoteEl) {
          ordersNoteEl.textContent = 'Chưa tải được số đơn & hoa hồng (tính trên 500 đơn gần nhất) — bấm Cập nhật số đơn để thử lại.';
        }
      } finally {
        if (refreshOrdersBtn) refreshOrdersBtn.disabled = false;
        ordersFetchPromise = null;
        renderKpisAndList();
      }
    })();

    ordersFetchPromise = run;
    return run;
  }

  function describeEffectiveRate(k: KolRecord): string {
    const effType = k.type || String(getRuleValue('kol.type') || 'Theo %');
    const isDefaultType = !k.type;

    if (effType === 'Theo %') {
      const hasOwn = k.percent !== null && k.percent !== undefined;
      const val = hasOwn ? `${formatVnRuleNumber(k.percent)}%` : getRuleDisplay('kol.percent');
      return `${effType}: ${val}${!hasOwn && isDefaultType ? ' (chung)' : ''}`;
    }
    if (effType === 'Tiền mỗi áo') {
      const hasOwn = k.perShirt !== null && k.perShirt !== undefined;
      const val = hasOwn ? formatVnd(Number(k.perShirt)) : getRuleDisplay('kol.perShirt');
      return `${effType}: ${val}${!hasOwn && isDefaultType ? ' (chung)' : ''}`;
    }
    const hasOwnTiers = Array.isArray(k.tiers) && k.tiers.length > 0;
    const tiersText = hasOwnTiers
      ? formatRuleDisplayValue(getRuleItem('kol.tiers'), k.tiers)
      : getRuleDisplay('kol.tiers');
    return `${effType}: ${tiersText}${!hasOwnTiers && isDefaultType ? ' (chung)' : ''}`;
  }

  function buildKolShareMessage(k: KolRecord): string {
    const link = `${SITE_ORIGIN}/r/${encodeURIComponent(k.code)}`;
    const perk = k.perkVi || getDefaultPerkVi();
    const lines = [
      `Chào ${k.name}, gửi bạn thông tin hợp tác cùng ITSME DTG Studio:`,
      `• Link giới thiệu: ${link}`,
      `• Mã ưu đãi: ${k.code}`,
      `• Ưu đãi cho fan: ${perk}`,
    ];
    if (k.shopeeCode) {
      lines.push(`• Mã Shopee: ${k.shopeeCode}`);
    }
    lines.push('Cảm ơn bạn đã đồng hành cùng ITSME!');
    return lines.join('\n');
  }

  function getFilteredKols(): KolRecord[] {
    const list = kols || [];
    const qRaw = (searchInput?.value || '').trim();
    const qNorm = normVn(qRaw);
    const stFilter = filterStatusEl?.value || 'all';
    const today = getVnTodayYmd();

    return list.filter((k) => {
      const expired = Boolean(k.expiresAt && k.expiresAt < today);
      if (stFilter === 'active' && (k.status !== 'Đang chạy' || expired)) return false;
      if (stFilter === 'paused' && k.status !== 'Tạm dừng') return false;
      if (stFilter === 'expired' && !expired) return false;
      if (!qNorm) return true;
      const hay = normVn(`${k.code} ${k.name} ${k.channel} ${k.phone} ${k.email} ${k.shopeeCode} ${k.note}`);
      return hay.includes(qNorm);
    });
  }

  function renderKpisAndList() {
    const setTxt = (id: string, text: string) => {
      const el = $(id);
      if (el) el.textContent = text;
    };

    const today = getVnTodayYmd();
    const all = kols || [];

    let activeCount = 0;
    let pausedCount = 0;
    let expiredCount = 0;
    let totalClicks = 0;
    let totalClicks30d = 0;
    let hasAnyClicks = false;
    let hasAnyClicks30d = false;

    for (const k of all) {
      const expired = Boolean(k.expiresAt && k.expiresAt < today);
      if (expired) expiredCount++;
      if (k.status === 'Tạm dừng') pausedCount++;
      else if (!expired) activeCount++;

      const ck = parseClickEntry(kolClicks[k.code] ?? kolClicks[k.code.toUpperCase()]);
      if (ck.total !== null) {
        totalClicks += ck.total;
        hasAnyClicks = true;
      }
      if (ck.d30 !== null) {
        totalClicks30d += ck.d30;
        hasAnyClicks30d = true;
      }
    }

    setTxt('kol-kpi-active', String(activeCount));
    setTxt(
      'kol-kpi-paused',
      `Tạm dừng: ${pausedCount}${expiredCount > 0 ? ` • Hết hạn: ${expiredCount}` : ''}`,
    );
    setTxt('kol-kpi-clicks', hasAnyClicks ? formatVnRuleNumber(totalClicks) : '—');
    setTxt(
      'kol-kpi-clicks-30d',
      `30 ngày gần nhất: ${hasAnyClicks30d ? formatVnRuleNumber(totalClicks30d) : '—'}`,
    );

    if (ordersStatus === 'ok') {
      let sumOrders = 0;
      let sumPending = 0;
      let sumApproved = 0;
      let sumPaid = 0;
      for (const s of orderStatsByKol.values()) {
        sumOrders += s.orders;
        sumPending += s.pending;
        sumApproved += s.approved;
        sumPaid += s.paid;
      }
      setTxt('kol-kpi-orders', formatVnRuleNumber(sumOrders));
      setTxt('kol-kpi-commission', formatVnd(sumPending + sumApproved + sumPaid));
      setTxt(
        'kol-kpi-commission-sub',
        `Tạm: ${formatVnd(sumPending)} • Duyệt: ${formatVnd(sumApproved)} • Trả: ${formatVnd(sumPaid)}`,
      );
    } else if (ordersStatus === 'loading') {
      setTxt('kol-kpi-orders', '…');
      setTxt('kol-kpi-commission', '…');
      setTxt('kol-kpi-commission-sub', 'Đang tải 500 đơn gần nhất...');
    } else {
      setTxt('kol-kpi-orders', '—');
      setTxt('kol-kpi-commission', '—');
      setTxt('kol-kpi-commission-sub', 'Tạm tính / Đã duyệt / Đã trả');
    }

    const filtered = getFilteredKols();
    if (listCountEl) {
      listCountEl.textContent = kols === null ? 'Đang tải...' : `${filtered.length}/${all.length} KOL`;
    }

    if (!listWrap) return;

    if (kols === null) {
      listWrap.innerHTML =
        '<div class="rounded-xl border border-rule/70 bg-paper-2/50 px-4 py-6 text-center text-xs text-muted">⏳ Đang tải danh sách KOL từ Google Sheet...</div>';
      return;
    }

    if (all.length === 0) {
      listWrap.innerHTML =
        '<div class="rounded-xl border border-dashed border-rule bg-paper-2/40 px-4 py-8 text-center text-xs text-muted">Chưa có đối tác KOL nào. Bấm <strong>+ Thêm KOL mới</strong> ở góc trên để tạo mã và link giới thiệu!</div>';
      return;
    }

    if (filtered.length === 0) {
      listWrap.innerHTML =
        '<div class="rounded-xl border border-rule/70 bg-paper-2/40 px-4 py-6 text-center text-xs text-muted">Không có KOL nào khớp bộ lọc hiện tại.</div>';
      return;
    }

    const shirtCode = cleanShirtCode(shirtCodeInput?.value || '');
    const shirtBtnLabel = shirtCode ? `👕 Link /${shirtCode}` : '👕 Link theo mẫu';

    listWrap.innerHTML = filtered
      .map((k) => {
        const isPaused = k.status === 'Tạm dừng';
        const isExpired = Boolean(k.expiresAt && k.expiresAt < today);
        const ck = parseClickEntry(kolClicks[k.code] ?? kolClicks[k.code.toUpperCase()]);
        const ord = orderStatsByKol.get(k.code.toUpperCase());

        const statusBadge = isPaused
          ? '<span class="inline-flex items-center rounded-full border border-amber-400/50 bg-amber-400/15 px-2 py-0.5 text-[10.5px] font-bold text-amber-300">⏸️ Tạm dừng</span>'
          : '<span class="inline-flex items-center rounded-full border border-emerald-400/50 bg-emerald-500/15 px-2 py-0.5 text-[10.5px] font-bold text-emerald-300">🟢 Đang chạy</span>';

        const expiredBadge = isExpired
          ? '<span class="inline-flex items-center rounded-full border border-rose-400/50 bg-rose-500/15 px-2 py-0.5 text-[10.5px] font-bold text-rose-300">⏰ Hết hạn</span>'
          : '';

        const clicksHtml =
          ck.total !== null
            ? `<div class="font-mono text-sm font-extrabold text-sky-300">${esc(formatVnRuleNumber(ck.total))}</div>${
                ck.d30 !== null ? `<div class="text-[10.5px] text-muted">30 ngày: ${esc(formatVnRuleNumber(ck.d30))}</div>` : ''
              }`
            : '<div class="font-mono text-sm font-bold text-muted">—</div>';

        const ordersHtml =
          ordersStatus === 'ok'
            ? `<div class="font-mono text-sm font-extrabold text-amber-300">${esc(formatVnRuleNumber(ord?.orders || 0))}</div><div class="text-[10.5px] text-muted">500 đơn gần nhất</div>`
            : ordersStatus === 'loading'
              ? '<div class="font-mono text-sm text-muted">…</div>'
              : '<div class="font-mono text-sm font-bold text-muted">—</div>';

        const commHtml =
          ordersStatus === 'ok'
            ? `<div class="space-y-0.5 font-mono text-[11px]">
                <div class="text-amber-300">Tạm tính: <strong>${esc(formatVnd(ord?.pending || 0))}</strong></div>
                <div class="text-sky-300">Đã duyệt: <strong>${esc(formatVnd(ord?.approved || 0))}</strong></div>
                <div class="text-emerald-300">Đã trả: <strong>${esc(formatVnd(ord?.paid || 0))}</strong></div>
              </div>`
            : ordersStatus === 'loading'
              ? '<div class="font-mono text-sm text-muted">…</div>'
              : '<div class="font-mono text-sm font-bold text-muted">—</div>';

        const effectivePerk = k.perkVi || getDefaultPerkVi();
        const rateSummary = describeEffectiveRate(k);
        const expiryText = k.expiresAt ? formatYmdToVn(k.expiresAt) : 'Không giới hạn';

        return `
          <article class="rounded-2xl border ${isPaused ? 'border-rule/70 bg-paper-2/45 opacity-90' : 'border-rule bg-paper-2/85'} p-3.5 sm:p-4 space-y-3">
            <!-- Hàng đầu: Tên, mã, trạng thái, kênh, hạn & nút Sửa / Tạm dừng -->
            <div class="flex flex-wrap items-start justify-between gap-2.5">
              <div class="min-w-0 flex-1 space-y-1">
                <div class="flex flex-wrap items-center gap-1.5">
                  <h4 class="text-sm font-extrabold text-ink break-words">${esc(k.name)}</h4>
                  <span class="rounded-lg border border-emerald-400/50 bg-emerald-500/12 px-2 py-0.5 font-mono text-xs font-extrabold text-emerald-300">${esc(k.code)}</span>
                  ${statusBadge}
                  ${expiredBadge}
                  ${
                    k.shopeeCode
                      ? `<span class="rounded-lg border border-amber-400/45 bg-amber-400/12 px-2 py-0.5 font-mono text-[10.5px] font-bold text-amber-300">🛒 ${esc(k.shopeeCode)}</span>`
                      : ''
                  }
                </div>
                <div class="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted">
                  <span>📺 Kênh: <strong class="text-ink/90">${esc(k.channel || '—')}</strong></span>
                  <span>📅 Hết hạn: <strong class="${isExpired ? 'text-rose-300' : 'text-ink/90'}">${esc(expiryText)}</strong></span>
                  <span>💎 ${esc(rateSummary)}</span>
                </div>
              </div>

              <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                <span class="inline-flex items-center">
                  <button
                    type="button"
                    data-kol-edit="${esc(k.code)}"
                    class="cursor-pointer rounded-xl border border-rule bg-paper px-3 py-1.5 text-xs font-semibold text-ink hover:border-accent"
                  >
                    ✏️ Sửa
                  </button>
                  ${renderInlineTipHtml(KOL_TIPS.edit, { align: 'right' })}
                </span>
                <span class="inline-flex items-center">
                  <button
                    type="button"
                    data-kol-toggle="${esc(k.code)}"
                    class="cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-bold ${
                      isPaused
                        ? 'border-emerald-400/55 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/30'
                        : 'border-amber-400/55 bg-amber-400/15 text-amber-300 hover:bg-amber-400/30'
                    }"
                  >
                    ${isPaused ? '▶️ Chạy lại' : '⏸️ Tạm dừng'}
                  </button>
                  ${renderInlineTipHtml(KOL_TIPS.toggle, { align: 'right' })}
                </span>
              </div>
            </div>

            <!-- Số liệu: Click, Số đơn, Hoa hồng, Ưu đãi & Liên hệ -->
            <div class="grid grid-cols-2 gap-2 lg:grid-cols-4">
              <div class="min-w-0 rounded-xl border border-rule/70 bg-paper/75 p-2.5">
                <p class="text-[10.5px] text-muted">👆 Click ${renderInlineTipHtml(KOL_TIPS.clicks, { align: 'left' })}</p>
                ${clicksHtml}
              </div>
              <div class="min-w-0 rounded-xl border border-rule/70 bg-paper/75 p-2.5">
                <p class="text-[10.5px] text-muted">📦 Số đơn ${renderInlineTipHtml(KOL_TIPS.orders, { align: 'center' })}</p>
                ${ordersHtml}
              </div>
              <div class="col-span-2 lg:col-span-1 min-w-0 rounded-xl border border-rule/70 bg-paper/75 p-2.5">
                <p class="text-[10.5px] text-muted mb-0.5">💰 Hoa hồng ${renderInlineTipHtml(KOL_TIPS.commission, { align: 'center' })}</p>
                ${commHtml}
              </div>
              <div class="col-span-2 lg:col-span-1 min-w-0 rounded-xl border border-rule/70 bg-paper/75 p-2.5 space-y-0.5 text-[11px]">
                <p class="text-[10.5px] text-muted">🎁 Ưu đãi &amp; Liên hệ ${renderInlineTipHtml(KOL_TIPS.perkContact, { align: 'right' })}</p>
                <p class="text-ink/95 break-words">🎁 ${esc(effectivePerk)}${k.perkVi ? '' : ' <span class="text-muted">(chung)</span>'}</p>
                ${k.phone ? `<p class="font-mono text-amber-300 break-all">📞 ${esc(k.phone)}</p>` : ''}
                ${k.bank ? `<p class="text-muted break-words">🏦 ${esc(k.bank)}</p>` : ''}
                ${k.note ? `<p class="text-muted/90 italic break-words">📝 ${esc(k.note)}</p>` : ''}
              </div>
            </div>

            <!-- Thanh nút chép 1 chạm -->
            <div class="flex flex-wrap items-center gap-2 border-t border-rule/50 pt-2.5">
              <span class="inline-flex items-center">
                <button
                  type="button"
                  data-kol-copy-link="${esc(k.code)}"
                  title="Chép https://itsme.style/r/${esc(k.code)}"
                  class="cursor-pointer rounded-full border border-emerald-400/50 bg-emerald-500/12 px-2.5 py-1 text-[11px] font-bold text-emerald-300 hover:bg-emerald-500/25"
                >
                  🔗 Chép link chung
                </button>
                ${renderInlineTipHtml(KOL_TIPS.copyLink, { align: 'left' })}
              </span>
              <span class="inline-flex items-center">
                <button
                  type="button"
                  data-kol-copy-design="${esc(k.code)}"
                  title="Chép link theo mã áo đang gõ ở ô phía trên"
                  class="cursor-pointer rounded-full border border-sky-400/50 bg-sky-500/12 px-2.5 py-1 text-[11px] font-bold text-sky-300 hover:bg-sky-500/25"
                >
                  ${esc(shirtBtnLabel)}
                </button>
                ${renderInlineTipHtml(KOL_TIPS.copyDesign, { align: 'center' })}
              </span>
              <span class="inline-flex items-center">
                <button
                  type="button"
                  data-kol-copy-code="${esc(k.code)}"
                  title="Chép mã ưu đãi ${esc(k.code)}"
                  class="cursor-pointer rounded-full border border-amber-400/50 bg-amber-400/12 px-2.5 py-1 text-[11px] font-bold text-amber-300 hover:bg-amber-400/25"
                >
                  🏷️ Mã ưu đãi
                </button>
                ${renderInlineTipHtml(KOL_TIPS.copyCode, { align: 'center' })}
              </span>
              ${
                k.shopeeCode
                  ? `<span class="inline-flex items-center">
                      <button
                        type="button"
                        data-kol-copy-shopee="${esc(k.shopeeCode)}"
                        title="Chép mã Shopee ${esc(k.shopeeCode)}"
                        class="cursor-pointer rounded-full border border-orange-400/50 bg-orange-500/12 px-2.5 py-1 text-[11px] font-bold text-orange-300 hover:bg-orange-500/25"
                      >
                        🛒 Mã Shopee
                      </button>
                      ${renderInlineTipHtml(KOL_TIPS.copyShopee, { align: 'center' })}
                    </span>`
                  : ''
              }
              <span class="inline-flex items-center">
                <button
                  type="button"
                  data-kol-report-link="${esc(k.code)}"
                  title="Tạo & chép link báo cáo /kol (trang báo cáo sắp mở)"
                  class="cursor-pointer rounded-full border border-purple-400/50 bg-purple-500/12 px-2.5 py-1 text-[11px] font-bold text-purple-200 hover:bg-purple-500/25"
                >
                  📊 Link báo cáo
                </button>
                ${renderInlineTipHtml(KOL_TIPS.reportLink, { align: 'right' })}
              </span>
              <span class="inline-flex items-center">
                <button
                  type="button"
                  data-kol-copy-msg="${esc(k.code)}"
                  title="Chép tin nhắn mẫu có tên, link và ưu đãi gửi cho KOL"
                  class="cursor-pointer rounded-full border border-rule bg-paper px-2.5 py-1 text-[11px] font-semibold text-ink hover:border-accent"
                >
                  💬 Tin nhắn gửi KOL
                </button>
                ${renderInlineTipHtml(KOL_TIPS.copyMsg, { align: 'right' })}
              </span>
            </div>
          </article>
        `;
      })
      .join('');

    bindListButtons();
  }

  function findKol(code: string | undefined): KolRecord | undefined {
    if (!code || !kols) return undefined;
    const upper = code.toUpperCase();
    return kols.find((x) => x.code.toUpperCase() === upper);
  }

  function bindListButtons() {
    if (!listWrap) return;

    listWrap.querySelectorAll<HTMLButtonElement>('[data-kol-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const k = findKol(btn.dataset.kolEdit);
        if (k) openForm('edit', k);
      });
    });

    listWrap.querySelectorAll<HTMLButtonElement>('[data-kol-toggle]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const k = findKol(btn.dataset.kolToggle);
        if (!k) return;
        const nextStatus = k.status === 'Tạm dừng' ? 'Đang chạy' : 'Tạm dừng';
        btn.disabled = true;
        try {
          const res = await deps.apiPost({
            action: 'adminSaveKol',
            data: { isNew: false, kol: { code: k.code, status: nextStatus } },
          });
          if (Array.isArray(res?.kols)) {
            kols = res.kols;
            deps.onKolsSynced(res.kols);
          } else {
            k.status = nextStatus;
          }
          if (editingKol && editingKol.code === k.code && fStatus) {
            editingKol = findKol(k.code) || editingKol;
            fStatus.value = nextStatus;
          }
          renderKpisAndList();
          deps.toast(
            nextStatus === 'Tạm dừng'
              ? `⏸️ Đã tạm dừng KOL ${k.code}`
              : `▶️ Đã cho chạy lại KOL ${k.code}`,
          );
        } catch (err: any) {
          btn.disabled = false;
          deps.toast(`❌ ${err?.message || 'Không đổi được trạng thái KOL.'}`);
        }
      });
    });

    listWrap.querySelectorAll<HTMLButtonElement>('[data-kol-copy-link]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const code = btn.dataset.kolCopyLink || '';
        const url = `${SITE_ORIGIN}/r/${encodeURIComponent(code)}`;
        const ok = await copyTextToClipboard(url);
        deps.toast(ok ? `✅ Đã chép link chung: ${url}` : `⚠️ Không tự chép được: ${url}`);
      });
    });

    listWrap.querySelectorAll<HTMLButtonElement>('[data-kol-copy-design]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const code = btn.dataset.kolCopyDesign || '';
        const shirt = cleanShirtCode(shirtCodeInput?.value || '');
        if (!shirt) {
          shirtCodeInput?.focus();
          deps.toast('👕 Hãy gõ mã áo (vd: 51) vào ô "Mã áo gắn link" phía trên trước.');
          return;
        }
        const url = `${SITE_ORIGIN}/r/${encodeURIComponent(code)}/${encodeURIComponent(shirt)}`;
        const ok = await copyTextToClipboard(url);
        deps.toast(ok ? `✅ Đã chép link mẫu: ${url}` : `⚠️ Không tự chép được: ${url}`);
      });
    });

    listWrap.querySelectorAll<HTMLButtonElement>('[data-kol-copy-code]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const code = btn.dataset.kolCopyCode || '';
        const ok = await copyTextToClipboard(code);
        deps.toast(ok ? `✅ Đã chép mã ưu đãi: ${code}` : `⚠️ Không tự chép được: ${code}`);
      });
    });

    listWrap.querySelectorAll<HTMLButtonElement>('[data-kol-copy-shopee]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const sc = btn.dataset.kolCopyShopee || '';
        const ok = await copyTextToClipboard(sc);
        deps.toast(ok ? `✅ Đã chép mã Shopee: ${sc}` : `⚠️ Không tự chép được: ${sc}`);
      });
    });

    listWrap.querySelectorAll<HTMLButtonElement>('[data-kol-copy-msg]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const k = findKol(btn.dataset.kolCopyMsg);
        if (!k) return;
        const msg = buildKolShareMessage(k);
        const ok = await copyTextToClipboard(msg);
        deps.toast(ok ? `✅ Đã chép tin nhắn mẫu gửi ${k.name}` : '⚠️ Trình duyệt chặn tự chép tin nhắn.');
      });
    });

    listWrap.querySelectorAll<HTMLButtonElement>('[data-kol-report-link]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const k = findKol(btn.dataset.kolReportLink);
        if (!k) return;
        if (k.hasToken && !confirm('Tạo link mới, link cũ sẽ hết dùng?')) return;

        btn.disabled = true;
        const origLabel = btn.textContent;
        btn.textContent = '⏳ Đang tạo...';
        try {
          const res = await deps.apiPost({
            action: 'adminResetKolToken',
            data: { code: k.code },
          });
          const token = String(res?.token || '').trim();
          if (!token) throw new Error('Máy chủ không trả về mã link báo cáo.');

          if (Array.isArray(res?.kols)) {
            kols = res.kols;
            deps.onKolsSynced(res.kols);
          } else {
            k.hasToken = true;
          }
          renderKpisAndList();

          const reportUrl = `${SITE_ORIGIN}/kol#k=${encodeURIComponent(k.code)}&t=${encodeURIComponent(token)}`;
          const copied = await copyTextToClipboard(reportUrl);
          if (copied) {
            clearTokenStrip();
            deps.toast(`✅ Đã chép link báo cáo cho ${k.code} (trang báo cáo sắp mở)`);
          } else {
            showTokenFallbackStrip(k.code, reportUrl);
            deps.toast('🔑 Đã tạo link báo cáo mới — bấm "Chép ngay" ở khung phía trên (trang báo cáo sắp mở).');
          }
        } catch (err: any) {
          deps.toast(`❌ ${err?.message || 'Không tạo được link báo cáo.'}`);
        } finally {
          btn.disabled = false;
          if (origLabel) btn.textContent = origLabel;
        }
      });
    });
  }

  // Event bindings
  addBtn?.addEventListener('click', () => openForm('add'));
  formCloseBtn?.addEventListener('click', closeForm);
  formCancelBtn?.addEventListener('click', closeForm);
  formEl?.addEventListener('submit', handleFormSubmit);

  refreshOrdersBtn?.addEventListener('click', () => {
    void fetchKolOrderStats(true);
  });

  searchInput?.addEventListener('input', renderKpisAndList);
  filterStatusEl?.addEventListener('change', renderKpisAndList);
  shirtCodeInput?.addEventListener('input', renderKpisAndList);

  [fPercent, fPerShirt, fHoldDays, fPerkVi, fPerkEn].forEach((inp) => {
    inp?.addEventListener('input', () => {
      syncInputHints();
    });
  });

  fTiersAddBtn?.addEventListener('click', () => {
    if (!customTiers) {
      const defTiers = normalizeTiersList(getRuleValue('kol.tiers'));
      if (defTiers.length > 0) {
        customTiers = defTiers.map((t) => ({
          from: String(t.from),
          mode: t.mode,
          value: formatVnRuleNumber(t.value),
        }));
      } else {
        customTiers = [{ from: '1', mode: 'percent', value: '10' }];
      }
    } else {
      const lastFrom = customTiers.reduce((m, r) => Math.max(m, parseVnRuleNumber(r.from) || 0), 0);
      customTiers.push({ from: String(lastFrom + 10), mode: 'percent', value: '15' });
    }
    renderFormTiersEditor();
  });

  fTiersClearBtn?.addEventListener('click', () => {
    customTiers = null;
    renderFormTiersEditor();
  });

  tokenStripCopy?.addEventListener('click', async () => {
    const val = tokenStripInput?.value || '';
    if (!val) return;
    const ok = await copyTextToClipboard(val);
    if (ok) {
      clearTokenStrip();
      deps.toast('✅ Đã chép link báo cáo (trang báo cáo sắp mở)');
    } else {
      tokenStripInput?.focus();
      tokenStripInput?.select();
    }
  });

  tokenStripClose?.addEventListener('click', clearTokenStrip);

  return {
    render(
      nextKols?: KolRecord[] | null,
      nextBizRulesAdmin?: BizRulesAdminPayload | null,
      nextKolClicks?: KolClicksMap | null,
    ) {
      if (Array.isArray(nextKols)) kols = nextKols;
      if (nextBizRulesAdmin) bizRulesAdmin = nextBizRulesAdmin;
      if (nextKolClicks && typeof nextKolClicks === 'object') kolClicks = nextKolClicks;

      syncRulePlaceholdersAndOptions();
      renderKpisAndList();

      if (kols !== null && isPromosTabVisible() && ordersStatus === 'idle') {
        void fetchKolOrderStats(false);
      }
    },
    onTabOpen() {
      if (ordersStatus === 'idle' || ordersStatus === 'error') {
        void fetchKolOrderStats(false);
      }
    },
    reset() {
      kols = null;
      kolClicks = {};
      orderStatsByKol = new Map();
      ordersStatus = 'idle';
      ordersFetchPromise = null;
      closeForm();
      clearTokenStrip();
      if (listWrap) listWrap.innerHTML = '';
    },
  };
}
