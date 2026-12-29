/**
 * Trình vẽ tự động & xử lý lưu cho Tab "⚙️ Cài đặt quy tắc" (/admin & /admin1).
 * - Tự vẽ 10 nhóm gập mở và đủ 10 loại ô từ bizRulesAdmin máy chủ gửi về.
 * - Chỉ gửi các ô thật sự đã đổi qua action 'adminSaveBizRules': { changes: [{ key, old, value }] }.
 * - Ô bí mật chỉ nhận cờ hasValue từ máy chủ, dùng masked-input (không dùng type="password"), để trống = giữ nguyên.
 * - Nhóm có tiền / áp dụng cho đơn mới: hiện hộp xác nhận "Cũ → Mới, áp dụng cho đơn tạo từ bây giờ" trước khi lưu.
 */

import { adIdError } from './pixels';
import { clearMasked, guardMaskedInput, maskedClass, maskedValue } from './masked-input';
import {
  buildKolCommissionExample,
  renderInlineTipHtml,
  RULE_EXTRA_TIPS,
  RULE_GROUP_WHEN_USE,
} from './admin-help';

export type BizRuleFieldType =
  | 'number'
  | 'percent'
  | 'money'
  | 'toggle'
  | 'select'
  | 'multiselect'
  | 'list'
  | 'tiers'
  | 'text'
  | 'secret';

export interface BizRuleTierRow {
  from: number;
  mode: 'percent' | 'money';
  value: number;
}

export interface BizRuleGroupMeta {
  id: string;
  num: number;
  title: string;
  subtitle?: string;
  color?: string;
  hasMoney?: boolean;
  note?: string;
}

export interface BizRuleAdminItem {
  key: string;
  group: string;
  label: string;
  help: string;
  type: BizRuleFieldType;
  def: unknown;
  min?: number | null;
  max?: number | null;
  unit?: string;
  quick?: number[];
  options?: string[];
  pub?: boolean;
  applies?: string;
  goi?: string;
  allowEmpty?: boolean;
  value?: unknown;
  hasValue?: boolean;
  sheetWarning?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface BizRulesAdminPayload {
  sheetName?: string;
  groups: BizRuleGroupMeta[];
  items: BizRuleAdminItem[];
}

export interface BizRuleChangeEntry {
  key: string;
  old: unknown;
  value: unknown;
}

export interface MountAdminRulesDeps {
  apiPost: (body: Record<string, unknown>) => Promise<any>;
  toast: (msg: string) => void;
  onRulesSynced: (
    nextRulesAdmin: BizRulesAdminPayload,
    pubChanged: boolean,
    edgePublished?: boolean,
    changedKeys?: string[],
  ) => Promise<void> | void;
  onStale: () => Promise<void>;
  getCustomerProfiles?: () => any[];
}

export interface CrmTierPreviewResult {
  total: number;
  vip: number;
  vipSleeping: number;
  sleeping: number;
  rising: number;
  hotLead: number;
  openComplaint: number;
  valid: boolean;
}

function toVnIsoDateRule(raw: unknown): string {
  if (raw === null || raw === undefined || raw === '') return '';
  const s = String(raw).trim().replace(/^'+/, '');
  if (!s) return '';
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:\b|T|\s|$)/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const vn = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})(?:\b|\s|$)/);
  if (vn) return `${vn[3]}-${vn[2].padStart(2, '0')}-${vn[1].padStart(2, '0')}`;
  return '';
}

function diffIsoDaysRule(fromIso: string, toIso: string): number | null {
  if (!fromIso || !toIso) return null;
  const a = fromIso.split('-').map(Number);
  const b = toIso.split('-').map(Number);
  if (a.length !== 3 || b.length !== 3) return null;
  const fromMs = Date.UTC(a[0], a[1] - 1, a[2]);
  const toMs = Date.UTC(b[0], b[1] - 1, b[2]);
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs)) return null;
  return Math.max(0, Math.round((toMs - fromMs) / 86400000));
}

function subtractIsoDaysRule(isoDay: string, days: number): string {
  const p = isoDay.split('-').map(Number);
  if (p.length !== 3) return '';
  const d = new Date(Date.UTC(p[0], p[1] - 1, p[2] - days));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

/**
 * Xem trước số lượng VIP / VIP ngủ đông / Ngủ đông / Đang lên / Lead nóng theo đúng luật customerTier_ trên máy chủ.
 * Chỉ tính đơn đã thanh toán đủ & giao (khớp Sheet 15 + Sheet 16, loại trùng KIOT-).
 */
export function evaluateCustomerTierPreview(
  profiles: any[],
  cfg: {
    vipOrders: unknown;
    vipSpent: unknown;
    vipMode: unknown;
    vipWindow: unknown;
    sleepDays: unknown;
    leadDays: unknown;
  },
  todayIsoOpt?: string,
): CrmTierPreviewResult {
  const list = Array.isArray(profiles) ? profiles : [];
  const vipOrdersMin = parseVnRuleNumber(cfg.vipOrders);
  const vipSpentMin = parseVnRuleNumber(cfg.vipSpent);
  const sleepDays = parseVnRuleNumber(cfg.sleepDays);
  const leadDays = parseVnRuleNumber(cfg.leadDays);
  const valid =
    Number.isFinite(vipOrdersMin) &&
    vipOrdersMin >= 1 &&
    Number.isFinite(vipSpentMin) &&
    vipSpentMin >= 0 &&
    Number.isFinite(sleepDays) &&
    sleepDays >= 14 &&
    Number.isFinite(leadDays) &&
    leadDays >= 1;

  const out: CrmTierPreviewResult = {
    total: list.length,
    vip: 0,
    vipSleeping: 0,
    sleeping: 0,
    rising: 0,
    hotLead: 0,
    openComplaint: 0,
    valid,
  };
  if (!valid || list.length === 0) return out;

  const todayIso =
    toVnIsoDateRule(todayIsoOpt) ||
    new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
  const vipMode = String(cfg.vipMode || 'Đạt một trong hai');
  const vipWindow = String(cfg.vipWindow || 'Tất cả thời gian');
  const windowStartIso = vipWindow === '12 tháng gần nhất' ? subtractIsoDaysRule(todayIso, 365) : '';

  for (const pr of list) {
    if (!pr || typeof pr !== 'object') continue;
    if (pr.hasOpenComplaint) out.openComplaint++;

    let purchases: Array<{ d: string; a: number }> = [];
    if (Array.isArray(pr.tierMetrics?.purchases)) {
      purchases = pr.tierMetrics.purchases;
    } else {
      const sheet16Ids = new Set<string>();
      for (const o of Array.isArray(pr.orders) ? pr.orders : []) {
        if (!o) continue;
        const dId = String(o.draftId || '').trim().toUpperCase();
        if (dId) sheet16Ids.add(dId);
        if (o.status !== 'Đã thanh toán đủ & Giao') continue;
        purchases.push({
          d: toVnIsoDateRule(o.updatedAt) || toVnIsoDateRule(o.createdAt),
          a: Math.max(0, Math.round(Number(o.totalAmount) || 0)),
        });
      }
      const hist = Array.isArray(pr.purchaseHistory) ? pr.purchaseHistory : [];
      let rawHistSpent = 0;
      const fallbackDay = toVnIsoDateRule(pr.crmUpdatedAt) || toVnIsoDateRule(pr.registeredAt);
      for (const ph of hist) {
        if (!ph) continue;
        const amt = Math.max(0, Math.round(Number(ph.amount) || 0));
        const items = Math.max(0, Number(ph.items) || 0);
        if (amt <= 0 && items <= 0) continue;
        rawHistSpent += amt;
        const phId = String(ph.id || ph.receipt || ph.draftId || '').trim().toUpperCase();
        if (phId && (sheet16Ids.has(phId) || (!phId.startsWith('KIOT-') && sheet16Ids.has(`KIOT-${phId}`)))) continue;
        purchases.push({ d: toVnIsoDateRule(ph.date) || toVnIsoDateRule(ph.updatedAt) || fallbackDay, a: amt });
      }
      const residual = Math.max(0, Math.round(Number(pr.totalAmountSpent) || 0) - rawHistSpent);
      if (residual > 0 || (hist.length === 0 && Number(pr.totalItemsPurchased || 0) > 0)) {
        purchases.push({ d: fallbackDay, a: residual });
      }
    }

    let windowOrders = 0;
    let windowSpent = 0;
    let lastPurchaseDay = '';
    for (const p of purchases) {
      const day = toVnIsoDateRule(p.d);
      const amt = Math.max(0, Math.round(Number(p.a) || 0));
      if (day && (!lastPurchaseDay || day > lastPurchaseDay)) lastPurchaseDay = day;
      if (!windowStartIso || (day && day >= windowStartIso)) {
        windowOrders++;
        windowSpent += amt;
      }
    }

    const completedOrders = purchases.length;
    let lastActivityDay = toVnIsoDateRule(pr.tierMetrics?.lastActivityDay);
    if (!lastActivityDay) {
      const cands = [
        pr.registeredAt,
        pr.crmUpdatedAt,
        pr.luckyDraw?.registeredIso,
        ...(Array.isArray(pr.campaigns) ? pr.campaigns.map((c: any) => c?.registeredAt) : []),
        ...(Array.isArray(pr.orders) ? pr.orders.map((o: any) => o?.createdAt) : []),
      ];
      for (const raw of cands) {
        const d = toVnIsoDateRule(raw);
        if (d && (!lastActivityDay || d > lastActivityDay)) lastActivityDay = d;
      }
    }

    const daysSinceLastPurchase = lastPurchaseDay ? diffIsoDaysRule(lastPurchaseDay, todayIso) : null;
    const daysSinceLastActivity = lastActivityDay ? diffIsoDaysRule(lastActivityDay, todayIso) : null;

    const meetsOrders = windowOrders >= vipOrdersMin;
    const meetsSpent = vipSpentMin > 0 ? windowSpent >= vipSpentMin : windowOrders > 0;
    const isVip = windowOrders > 0 && (vipMode === 'Phải đạt cả hai' ? meetsOrders && meetsSpent : meetsOrders || meetsSpent);
    const isSleeping = completedOrders > 0 && daysSinceLastPurchase !== null && daysSinceLastPurchase >= sleepDays;

    if (isVip && isSleeping) out.vipSleeping++;
    else if (isVip) out.vip++;
    else if (isSleeping) out.sleeping++;
    else if (completedOrders > 0) out.rising++;
    else if (daysSinceLastActivity !== null && daysSinceLastActivity <= leadDays) out.hotLead++;
  }

  return out;
}

/** Dãy màu xen kẽ cho 10 nhóm (khung đầu tab là indigo -> không có 2 khung liền kề trùng hoặc gần màu). */
const GROUP_BAR_COLORS = [
  'amber',
  'emerald',
  'sky',
  'purple',
  'rose',
  'cyan',
  'gold',
  'indigo',
  'emerald',
  'rose',
] as const;

const esc = (v: unknown): string =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const normVn = (s: string): string =>
  String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .trim();

export function formatVnRuleNumber(n: unknown): string {
  if (n === null || n === undefined || n === '') return '';
  const num = Number(n);
  if (!Number.isFinite(num)) return String(n);
  const sign = num < 0 ? '-' : '';
  const abs = Math.abs(num);
  const [intPart, decPart] = String(abs).split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return sign + formattedInt + (decPart ? `,${decPart}` : '');
}

/** Đọc số kiểu Việt ("1.500.000", "35.000", "7,5") và số chuẩn JS. Sai trả về NaN. */
export function parseVnRuleNumber(raw: unknown): number {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : NaN;
  if (raw === null || raw === undefined || typeof raw === 'boolean') return NaN;
  let s = String(raw).trim();
  if (!s) return NaN;
  s = s
    .replace(/\s*(?:vnđ|vnd|đ|₫|%|ngày|phút|giây|giờ|áo|đơn\/giờ|đơn|lần\/tuần|lần|dòng|lượt|ký\s*tự|email\/ngày|email|quà\/tháng|quà)\s*$/i, '')
    .replace(/\s+/g, '');
  if (!s) return NaN;

  const hasDot = s.includes('.');
  const hasComma = s.includes(',');

  if (hasDot && hasComma) {
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
      if (!/^[+-]?\d{1,3}(\.\d{3})+,\d+$/.test(s)) return NaN;
      s = s.replace(/\./g, '').replace(',', '.');
    } else {
      if (!/^[+-]?\d{1,3}(,\d{3})+\.\d+$/.test(s)) return NaN;
      s = s.replace(/,/g, '');
    }
  } else if (hasComma) {
    if (/^[+-]?\d{1,3}(,\d{3}){2,}$/.test(s)) {
      s = s.replace(/,/g, '');
    } else if (/^[+-]?\d+,\d+$/.test(s)) {
      s = s.replace(',', '.');
    } else {
      return NaN;
    }
  } else if (hasDot) {
    const dotParts = s.replace(/^[+-]/, '').split('.');
    if (dotParts.length > 2) {
      if (!/^[+-]?\d{1,3}(\.\d{3})+$/.test(s)) return NaN;
      s = s.replace(/\./g, '');
    } else if (/^[+-]?[1-9]\d{0,2}\.\d{3}$/.test(s)) {
      s = s.replace(/\./g, '');
    } else if (!/^[+-]?\d+\.\d+$/.test(s)) {
      return NaN;
    }
  } else if (!/^[+-]?\d+$/.test(s)) {
    return NaN;
  }

  const parsed = Number(s);
  return Number.isFinite(parsed) ? parsed : NaN;
}

function cloneRuleVal<T>(val: T): T {
  if (Array.isArray(val)) {
    return val.map((it) => (it && typeof it === 'object' ? { ...it } : it)) as unknown as T;
  }
  if (val && typeof val === 'object') return { ...(val as Record<string, unknown>) } as unknown as T;
  return val;
}

function normalizeTiersForCompare(val: unknown): BizRuleTierRow[] {
  if (!Array.isArray(val)) return [];
  return val
    .map((r: any) => ({
      from: Number(r?.from),
      mode: (r?.mode === 'money' ? 'money' : 'percent') as 'percent' | 'money',
      value: Number(r?.value),
    }))
    .sort((a, b) => a.from - b.from);
}

function isSameRuleValue(type: BizRuleFieldType, a: unknown, b: unknown): boolean {
  if (type === 'tiers') {
    return JSON.stringify(normalizeTiersForCompare(a)) === JSON.stringify(normalizeTiersForCompare(b));
  }
  if (type === 'multiselect') {
    const arrA = Array.isArray(a) ? a.map(String).slice().sort() : [];
    const arrB = Array.isArray(b) ? b.map(String).slice().sort() : [];
    return JSON.stringify(arrA) === JSON.stringify(arrB);
  }
  if (type === 'list') {
    const arrA = Array.isArray(a) ? a.map((x) => String(x).trim()).filter(Boolean) : [];
    const arrB = Array.isArray(b) ? b.map((x) => String(x).trim()).filter(Boolean) : [];
    return JSON.stringify(arrA) === JSON.stringify(arrB);
  }
  if (type === 'number' || type === 'percent' || type === 'money') {
    if ((a === null || a === '' || a === undefined) && (b === null || b === '' || b === undefined)) return true;
    const na = parseVnRuleNumber(a);
    const nb = parseVnRuleNumber(b);
    return Number.isFinite(na) && Number.isFinite(nb) && na === nb;
  }
  if (type === 'toggle') return Boolean(a) === Boolean(b);
  return String(a ?? '').trim() === String(b ?? '').trim();
}

function formatQuickButtonLabel(item: BizRuleAdminItem, q: number): string {
  if (item.key === 'book.refreshMinutes' && q === 0) return 'Chỉ khi bấm';
  if (q === 0 && (item.key === 'kol.minOrder' || item.key === 'pay.min')) return '0 (Không cần)';
  if (q === 0 && (item.key === 'kol.maxPerOrder' || item.key === 'perk.maxPercent' || item.key === 'ref.maxPerMonth')) {
    return '0 (Không giới hạn)';
  }
  if (item.type === 'money') return `${formatVnRuleNumber(q)}đ`;
  if (item.type === 'percent') return `${formatVnRuleNumber(q)}%`;
  return item.unit ? `${formatVnRuleNumber(q)} ${item.unit}` : formatVnRuleNumber(q);
}

export function formatRuleDisplayValue(item: BizRuleAdminItem, val: unknown): string {
  if (item.type === 'secret') {
    return val ? '•••••• (mã mới)' : item.hasValue ? 'Đã có mã' : 'Trống';
  }
  if (item.type === 'toggle') return val ? 'Bật' : 'Tắt';
  if (item.type === 'money') {
    if (val === null || val === undefined || val === '') return 'Trống (hỏi kế toán)';
    const n = parseVnRuleNumber(val);
    return Number.isFinite(n) ? `${formatVnRuleNumber(n)}đ` : String(val);
  }
  if (item.type === 'percent') {
    const n = parseVnRuleNumber(val);
    return Number.isFinite(n) ? `${formatVnRuleNumber(n)}%` : String(val ?? '');
  }
  if (item.type === 'number') {
    const n = parseVnRuleNumber(val);
    if (!Number.isFinite(n)) return String(val ?? '');
    if (item.key === 'book.refreshMinutes' && n === 0) return '0 (Chỉ khi bấm)';
    return item.unit ? `${formatVnRuleNumber(n)} ${item.unit}` : formatVnRuleNumber(n);
  }
  if (item.type === 'multiselect' || item.type === 'list') {
    const arr = Array.isArray(val) ? val : [];
    return arr.length > 0 ? arr.join(', ') : 'Trống';
  }
  if (item.type === 'tiers') {
    const arr = Array.isArray(val) ? (val as any[]) : [];
    if (arr.length === 0) return 'Chưa có bậc';
    return arr
      .map((t) => `${t.from}: ${formatVnRuleNumber(t.value)}${t.mode === 'money' ? 'đ' : '%'}`)
      .join(', ');
  }
  const s = String(val ?? '').trim();
  return s || 'Trống';
}

function isFutureRule(item: { goi?: string }): boolean {
  return Boolean(String(item.goi || '').trim());
}

function validateRuleDraft(
  item: BizRuleAdminItem,
  draft: unknown,
  allDrafts: Map<string, unknown>,
): { ok: boolean; value: unknown; error: string } {
  const { type } = item;

  if (type === 'secret') {
    return { ok: true, value: String(draft ?? '').trim(), error: '' };
  }

  if (type === 'number' || type === 'percent' || type === 'money') {
    const isBlank = draft === null || draft === undefined || (typeof draft === 'string' && draft.trim() === '');
    if (isBlank) {
      if (item.key === 'pay.taxFrom') {
        const taxMode = String(allDrafts.get('pay.taxMode') ?? 'Tắt');
        if (taxMode !== 'Tắt') {
          return {
            ok: false,
            value: null,
            error: 'Khi bật Khấu trừ thuế, bắt buộc điền mức tiền bắt đầu khấu trừ (hỏi kế toán).',
          };
        }
        return { ok: true, value: null, error: '' };
      }
      if (item.allowEmpty && item.def === null) return { ok: true, value: null, error: '' };
      return { ok: false, value: null, error: `Vui lòng nhập con số cho "${item.label}".` };
    }

    const num = parseVnRuleNumber(draft);
    if (!Number.isFinite(num)) {
      return {
        ok: false,
        value: null,
        error: `Ô "${item.label}" chỉ nhận con số hợp lệ (ví dụ: ${item.type === 'money' ? '35.000' : '10'}).`,
      };
    }

    if (type === 'money' && Math.floor(num) !== num) {
      return { ok: false, value: null, error: `Số tiền ở "${item.label}" phải là số nguyên VNĐ.` };
    }

    const coerced = type === 'money' ? Math.round(num) : Math.round(num * 1000) / 1000;
    if (typeof item.min === 'number' && coerced < item.min) {
      return {
        ok: false,
        value: null,
        error: `Số quá nhỏ — "${item.label}" thấp nhất là ${formatVnRuleNumber(item.min)}${item.unit ? ' ' + item.unit : ''}.`,
      };
    }
    if (typeof item.max === 'number' && coerced > item.max) {
      return {
        ok: false,
        value: null,
        error: `Số vượt giới hạn — "${item.label}" tối đa là ${formatVnRuleNumber(item.max)}${item.unit ? ' ' + item.unit : ''}.`,
      };
    }
    return { ok: true, value: coerced, error: '' };
  }

  if (type === 'toggle') {
    return { ok: true, value: Boolean(draft), error: '' };
  }

  if (type === 'select') {
    const s = String(draft ?? '').trim();
    if (Array.isArray(item.options) && item.options.length > 0 && !item.options.includes(s)) {
      return { ok: false, value: s, error: `Vui lòng chọn một mục hợp lệ cho "${item.label}".` };
    }
    return { ok: true, value: s, error: '' };
  }

  if (type === 'multiselect') {
    const arr = Array.isArray(draft) ? draft.map((x) => String(x).trim()).filter(Boolean) : [];
    const allowed = item.options || [];
    const valid = allowed.length > 0 ? arr.filter((x) => allowed.includes(x)) : arr;
    if (valid.length === 0) {
      return { ok: false, value: [], error: `Cần chọn ít nhất 1 mục cho "${item.label}".` };
    }
    return { ok: true, value: valid, error: '' };
  }

  if (type === 'list') {
    const arr = Array.isArray(draft) ? draft.map((x) => String(x).trim()).filter(Boolean) : [];
    if (arr.length === 0) {
      return { ok: false, value: [], error: `Danh sách "${item.label}" cần có ít nhất 1 mục.` };
    }
    const deduped: string[] = [];
    const seen = new Set<string>();
    for (const rawEntry of arr) {
      let entry = rawEntry;
      if (item.key === 'book.notifyEmails') {
        const lower = entry.toLowerCase();
        if (lower.includes('itsmestyle') && lower.includes('101@gmail.com')) {
          return {
            ok: false,
            value: arr,
            error: 'Email chính thức của ITSME là itsmestyle102@gmail.com (không dùng 101).',
          };
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(entry)) {
          return { ok: false, value: arr, error: `Địa chỉ email chưa đúng định dạng: "${entry}".` };
        }
        entry = lower;
      }
      const keyLower = entry.toLowerCase();
      if (!seen.has(keyLower)) {
        seen.add(keyLower);
        deduped.push(entry);
      }
    }
    return { ok: true, value: deduped, error: '' };
  }

  if (type === 'tiers') {
    const rows = Array.isArray(draft) ? (draft as any[]) : [];
    if (rows.length === 0) {
      return { ok: false, value: [], error: 'Bảng bậc thang cần ít nhất 1 dòng.' };
    }
    if (rows.length > 20) {
      return { ok: false, value: rows, error: 'Bảng bậc thang tối đa 20 dòng.' };
    }
    const seenFrom = new Set<number>();
    const normalized: BizRuleTierRow[] = [];
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i] || {};
      const fromNum = parseVnRuleNumber(r.from);
      if (!Number.isFinite(fromNum) || fromNum < 1 || Math.floor(fromNum) !== fromNum) {
        return {
          ok: false,
          value: rows,
          error: `Bậc thứ ${i + 1}: ô "Từ áo thứ" phải là số nguyên từ 1 trở lên.`,
        };
      }
      if (seenFrom.has(fromNum)) {
        return {
          ok: false,
          value: rows,
          error: `Bảng bậc thang đang bị trùng hai dòng cùng "Từ áo thứ ${fromNum}".`,
        };
      }
      seenFrom.add(fromNum);

      const mode: 'percent' | 'money' = r.mode === 'money' ? 'money' : 'percent';
      const valNum = parseVnRuleNumber(r.value);
      if (!Number.isFinite(valNum) || valNum < 0) {
        return {
          ok: false,
          value: rows,
          error: `Bậc từ áo thứ ${fromNum}: vui lòng nhập mức hưởng hợp lệ.`,
        };
      }
      if (mode === 'percent' && valNum > 50) {
        return {
          ok: false,
          value: rows,
          error: `Bậc từ áo thứ ${fromNum}: mức phần trăm tối đa là 50%.`,
        };
      }
      if (mode === 'money' && valNum > 500000) {
        return {
          ok: false,
          value: rows,
          error: `Bậc từ áo thứ ${fromNum}: tiền mỗi áo tối đa là 500.000đ.`,
        };
      }
      normalized.push({
        from: fromNum,
        mode,
        value: mode === 'money' ? Math.round(valNum) : Math.round(valNum * 100) / 100,
      });
    }
    normalized.sort((a, b) => a.from - b.from);
    return { ok: true, value: normalized, error: '' };
  }

  // type === 'text'
  const str = String(draft ?? '').trim();
  const adError = adIdError(item.key, str);
  if (adError) return { ok: false, value: str, error: adError };
  if (!str && item.def !== '' && !item.allowEmpty) {
    return { ok: false, value: str, error: `Ô "${item.label}" không được để trống.` };
  }
  if (str.length > 500) {
    return { ok: false, value: str, error: `Ô "${item.label}" tối đa 500 ký tự.` };
  }
  return { ok: true, value: str, error: '' };
}

export function mountAdminRules(deps: MountAdminRulesDeps) {
  let payload: BizRulesAdminPayload | null = null;
  let itemsByKey = new Map<string, BizRuleAdminItem>();
  let groupsById = new Map<string, BizRuleGroupMeta>();
  const drafts = new Map<string, unknown>();
  const customNumKeys = new Set<string>();
  const openGroups = new Set<string>(['kol', 'stats']);
  const secretInputs = new Map<string, HTMLInputElement>();

  let onlyDirty = false;
  let saving = false;
  let pendingConfirmChanges: BizRuleChangeEntry[] | null = null;

  const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T | null;

  const groupsWrap = $('biz-rules-groups-wrap');
  const emptyNotice = $('biz-rules-empty-notice');
  const summaryPill = $('biz-rules-summary-pill');
  const searchInput = $<HTMLInputElement>('biz-rules-search');
  const searchClearBtn = $<HTMLButtonElement>('biz-rules-search-clear');
  const filterDirtyBtn = $<HTMLButtonElement>('biz-rules-filter-dirty-btn');
  const dirtyCountEl = $('biz-rules-dirty-count');
  const expandAllBtn = $<HTMLButtonElement>('biz-rules-expand-all-btn');
  const collapseAllBtn = $<HTMLButtonElement>('biz-rules-collapse-all-btn');
  const saveTopBtn = $<HTMLButtonElement>('biz-rules-save-top-btn');
  const discardTopBtn = $<HTMLButtonElement>('biz-rules-discard-top-btn');
  const stickyBar = $('biz-rules-sticky-bar');
  const stickyText = $('biz-rules-sticky-text');
  const saveBottomBtn = $<HTMLButtonElement>('biz-rules-save-bottom-btn');
  const discardBottomBtn = $<HTMLButtonElement>('biz-rules-discard-bottom-btn');
  const conflictStrip = $('biz-rules-conflict-strip');
  const conflictMsg = $('biz-rules-conflict-msg');
  const reloadBtn = $<HTMLButtonElement>('biz-rules-reload-btn');
  const confirmModal = $('biz-rules-confirm-modal');
  const confirmList = $('biz-rules-confirm-list');
  const confirmCancelBtn = $<HTMLButtonElement>('biz-rules-confirm-cancel');
  const confirmOkBtn = $<HTMLButtonElement>('biz-rules-confirm-ok');

  // Portal modal xác nhận ra document.body (z-[200]) để không bị header/footer cắt khuất
  const originalModalParent = confirmModal?.parentElement || null;
  if (confirmModal && confirmModal.parentElement !== document.body) {
    document.body.appendChild(confirmModal);
  }
  const cleanupPortal = () => {
    if (confirmModal) {
      confirmModal.classList.add('hidden');
      confirmModal.classList.remove('flex');
      document.body.style.overflow = '';
      if (originalModalParent && confirmModal.parentElement === document.body) {
        confirmModal.remove();
      }
    }
  };
  document.addEventListener('astro:before-swap', cleanupPortal, { once: true });

  function isItemDirty(item: BizRuleAdminItem): boolean {
    if (item.type === 'secret') {
      const inp = secretInputs.get(item.key);
      return Boolean(inp && maskedValue(inp));
    }
    return !isSameRuleValue(item.type, drafts.get(item.key), item.value);
  }

  function isItemAtDefault(item: BizRuleAdminItem): boolean {
    if (item.type === 'secret') {
      const inp = secretInputs.get(item.key);
      return !inp || !maskedValue(inp);
    }
    return isSameRuleValue(item.type, drafts.get(item.key), item.def);
  }

  function getDirtyKeys(): string[] {
    if (!payload) return [];
    const out: string[] = [];
    for (const item of payload.items) {
      if (isItemDirty(item)) out.push(item.key);
    }
    return out;
  }

  function hideConflict() {
    conflictStrip?.classList.add('hidden');
    conflictStrip?.classList.remove('flex');
  }

  function showConflict(msg: string) {
    if (conflictMsg) {
      conflictMsg.textContent =
        msg || 'Giá trị cũ không khớp với Google Sheet (có người khác vừa sửa). Hãy bấm Tải lại để lấy bản mới nhất.';
    }
    conflictStrip?.classList.remove('hidden');
    conflictStrip?.classList.add('flex');
    conflictStrip?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function syncGlobalDirtyCounters() {
    const dirtyKeys = getDirtyKeys();
    const count = dirtyKeys.length;

    if (dirtyCountEl) dirtyCountEl.textContent = String(count);
    if (saveTopBtn) saveTopBtn.disabled = saving || count === 0;
    if (saveBottomBtn) saveBottomBtn.disabled = saving || count === 0;
    discardTopBtn?.classList.toggle('hidden', count === 0);

    if (stickyBar && stickyText) {
      stickyBar.classList.toggle('hidden', count === 0);
      stickyText.textContent = `✏️ Đang sửa ${count} cài đặt chưa lưu vào Sheet 20`;
    }

    const tabBadge = document.getElementById('adm-tab-rules-badge');
    if (tabBadge) {
      tabBadge.textContent = String(count);
      tabBadge.classList.toggle('hidden', count === 0);
    }

    if (!payload || !groupsWrap) return;
    for (const g of payload.groups) {
      const gDirty = payload.items.filter((it) => it.group === g.id && isItemDirty(it)).length;
      const badgeEl = groupsWrap.querySelector<HTMLElement>(`[data-group-dirty="${CSS.escape(g.id)}"]`);
      if (badgeEl) {
        badgeEl.textContent = `• ${gDirty} đang sửa`;
        badgeEl.classList.toggle('hidden', gDirty === 0);
      }
    }
  }

  function syncCardMetaDom(item: BizRuleAdminItem) {
    if (!groupsWrap) return;
    const card = groupsWrap.querySelector<HTMLElement>(`[data-rule-card="${CSS.escape(item.key)}"]`);
    if (!card) return;

    const dirty = isItemDirty(item);
    const atDef = isItemAtDefault(item);
    const check = validateRuleDraft(item, item.type === 'secret' ? maskedValue(secretInputs.get(item.key) || null) : drafts.get(item.key), drafts);

    const dirtyPill = card.querySelector<HTMLElement>('[data-rule-dirty-pill]');
    if (dirtyPill) dirtyPill.classList.toggle('hidden', !dirty);

    const resetBtn = card.querySelector<HTMLButtonElement>('[data-rule-reset]');
    if (resetBtn) {
      resetBtn.disabled = atDef;
      resetBtn.classList.toggle('opacity-40', atDef);
    }

    const errEl = card.querySelector<HTMLElement>('[data-rule-err]');
    if (errEl) {
      errEl.textContent = check.ok ? '' : `⚠️ ${check.error}`;
      errEl.classList.toggle('hidden', check.ok);
    }

    card.classList.toggle('border-rose-500/70', !check.ok);
    card.classList.toggle('border-amber-400/60', check.ok && dirty);

    if (item.key === 'pay.taxMode') {
      const taxFromItem = itemsByKey.get('pay.taxFrom');
      if (taxFromItem) syncCardMetaDom(taxFromItem);
    }

    if (item.group === 'kol') {
      updateKolExampleDom();
    }
    if (item.group === 'crm') {
      updateCrmPreviewDom();
    }

    syncGlobalDirtyCounters();
  }

  function getLiveRuleDraft(key: string): unknown {
    if (drafts.has(key)) return drafts.get(key);
    const meta = itemsByKey.get(key);
    if (!meta) return undefined;
    return meta.value !== undefined && meta.value !== null && meta.value !== '' ? meta.value : meta.def;
  }

  function getSavedRuleValue(key: string): unknown {
    const meta = itemsByKey.get(key);
    if (!meta) return undefined;
    return meta.value !== undefined && meta.value !== null && meta.value !== '' ? meta.value : meta.def;
  }

  function renderCrmPreviewInnerHtml(): string {
    const profiles = typeof deps.getCustomerProfiles === 'function' ? deps.getCustomerProfiles() : [];
    const live = evaluateCustomerTierPreview(profiles, {
      vipOrders: getLiveRuleDraft('crm.vipOrders'),
      vipSpent: getLiveRuleDraft('crm.vipSpent'),
      vipMode: getLiveRuleDraft('crm.vipMode'),
      vipWindow: getLiveRuleDraft('crm.vipWindow'),
      sleepDays: getLiveRuleDraft('crm.sleepDays'),
      leadDays: getLiveRuleDraft('crm.leadDays'),
    });
    const saved = evaluateCustomerTierPreview(profiles, {
      vipOrders: getSavedRuleValue('crm.vipOrders'),
      vipSpent: getSavedRuleValue('crm.vipSpent'),
      vipMode: getSavedRuleValue('crm.vipMode'),
      vipWindow: getSavedRuleValue('crm.vipWindow'),
      sleepDays: getSavedRuleValue('crm.sleepDays'),
      leadDays: getSavedRuleValue('crm.leadDays'),
    });
    const tip = renderInlineTipHtml(
      {
        vi: 'Hệ thống tính thử ngay trên danh sách khách đang có khi bạn đổi các mức bên dưới (chưa cần bấm Lưu). Chỉ tính đơn đã thanh toán đủ & giao — đơn đặt cọc hoặc chưa xong không lên VIP.',
        en: 'Live preview calculated against your current customer profiles as you adjust thresholds below. Only completed paid orders count toward VIP.',
      },
      { align: 'left' },
    );

    if (!live.valid) {
      return `
        <p class="font-bold text-indigo-200">📊 Xem trước phân&nbsp;hạng khách: ${tip}</p>
        <p class="text-[11px] text-rose-300">⚠️ Vui lòng nhập con số hợp lệ ở các ô bên dưới để xem trước số khách VIP và Ngủ đông.</p>
      `;
    }

    const fmtDiff = (oldN: number, newN: number) =>
      oldN !== newN
        ? `<span class="text-muted line-through">${oldN}</span> <span class="text-amber-300">→</span> <strong class="font-mono text-ink">${newN}</strong>`
        : `<strong class="font-mono">${newN}</strong>`;

    const pill = (cls: string, icon: string, label: string, oldN: number, newN: number) =>
      `<span class="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${cls}">${icon} ${label}: ${fmtDiff(oldN, newN)}</span>`;

    const totalVipSaved = saved.vip + saved.vipSleeping;
    const totalVipLive = live.vip + live.vipSleeping;
    const totalSleepSaved = saved.sleeping + saved.vipSleeping;
    const totalSleepLive = live.sleeping + live.vipSleeping;

    return `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <p class="font-bold text-indigo-200">
          📊 Xem trước số khách theo ngưỡng đang chọn (nhảy ngay khi đổi số): ${tip}
        </p>
        <span class="font-mono text-[11px] text-muted">${live.total} hồ&nbsp;sơ khách</span>
      </div>
      <div class="flex flex-wrap gap-1.5">
        ${pill('border-amber-400/60 bg-amber-400/15 text-amber-200', '👑', 'VIP', saved.vip, live.vip)}
        ${pill('border-orange-400/60 bg-orange-500/15 text-orange-200', '💤', 'VIP ngủ đông', saved.vipSleeping, live.vipSleeping)}
        ${pill('border-purple-400/55 bg-purple-500/15 text-purple-200', '😴', 'Ngủ đông', saved.sleeping, live.sleeping)}
        ${pill('border-emerald-400/55 bg-emerald-500/15 text-emerald-200', '🌱', 'Đang lên', saved.rising, live.rising)}
        ${pill('border-sky-400/55 bg-sky-500/15 text-sky-200', '🔥', 'Lead nóng', saved.hotLead, live.hotLead)}
        ${live.openComplaint > 0 ? `<span class="inline-flex items-center gap-1 rounded-full border border-rose-400/60 bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-bold text-rose-200">🚨 Khiếu nại đang mở: <strong class="font-mono">${live.openComplaint}</strong></span>` : ''}
      </div>
      <p class="text-[11px] text-muted">
        Tổng khách VIP: ${fmtDiff(totalVipSaved, totalVipLive)} • Tổng Ngủ đông: ${fmtDiff(totalSleepSaved, totalSleepLive)} •
        <em>Tính từ đơn đã có (đủ hơn sau khi nhập Excel KiotViet). Đơn chưa xong không lên VIP.</em>
      </p>
    `;
  }

  function updateCrmPreviewDom() {
    const box = document.getElementById('biz-rules-crm-preview');
    if (box) box.innerHTML = renderCrmPreviewInnerHtml();
  }

  function renderKolExampleInnerHtml(): string {
    const ex = buildKolCommissionExample({
      type: getLiveRuleDraft('kol.type'),
      percent: getLiveRuleDraft('kol.percent'),
      perShirt: getLiveRuleDraft('kol.perShirt'),
      tiers: getLiveRuleDraft('kol.tiers'),
      tierMode: getLiveRuleDraft('kol.tierMode'),
      minOrder: getLiveRuleDraft('kol.minOrder'),
      maxPerOrder: getLiveRuleDraft('kol.maxPerOrder'),
      holdDays: getLiveRuleDraft('kol.holdDays'),
    });
    const exTip = renderInlineTipHtml(
      {
        vi: 'Ví dụ tính tự động theo đúng con số bạn đang chọn bên dưới (đổi số là đổi theo ngay, chưa cần bấm Lưu). Giúp bạn ước chừng tiền trả KOL trước khi chốt. Thấy hợp túi tiền thì bấm Lưu thay đổi.',
        en: 'Live payout preview using your current edits below (updates instantly before saving). Helps check KOL costs before committing. Click Save changes once satisfied.',
      },
      { align: 'left' },
    );
    return `
      <p class="font-bold text-amber-200">
        🧮 Ví dụ tiền thật (tính theo số đang chọn): ${exTip}
      </p>
      <p class="font-semibold text-ink">${esc(ex.headline)}</p>
      <p class="text-[11px] text-muted">${esc(ex.detail)}</p>
    `;
  }

  function updateKolExampleDom() {
    const box = document.getElementById('biz-rules-kol-example');
    if (box) box.innerHTML = renderKolExampleInnerHtml();
  }

  function renderFieldControlHtml(item: BizRuleAdminItem): string {
    const cur = drafts.get(item.key);

    if (item.type === 'toggle') {
      const on = Boolean(cur);
      return `
        <button
          type="button"
          role="switch"
          aria-checked="${on ? 'true' : 'false'}"
          data-rule-toggle="${esc(item.key)}"
          class="inline-flex min-h-[2.4rem] cursor-pointer items-center gap-2.5 rounded-full border px-3.5 py-1.5 text-xs font-extrabold transition-colors ${
            on
              ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200'
              : 'border-rule bg-paper text-muted hover:border-accent hover:text-ink'
          }"
        >
          <span class="inline-block h-3 w-3 rounded-full ${on ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-stone-500'}"></span>
          <span>${on ? 'Đang Bật' : 'Đang Tắt'}</span>
        </button>
      `;
    }

    if (item.type === 'select') {
      const opts = item.options || [];
      return `
        <div class="flex flex-wrap gap-1.5" role="radiogroup" aria-label="${esc(item.label)}">
          ${opts
            .map((opt) => {
              const active = String(cur ?? '') === opt;
              return `<button
                type="button"
                role="radio"
                aria-checked="${active ? 'true' : 'false'}"
                data-rule-select="${esc(item.key)}"
                data-rule-opt="${esc(opt)}"
                class="cursor-pointer rounded-xl border px-3 py-1.5 text-left text-xs font-semibold transition-all ${
                  active
                    ? 'border-accent bg-accent text-paper font-extrabold shadow'
                    : 'border-rule bg-paper text-ink hover:border-accent/60'
                }"
              >${esc(opt)}</button>`;
            })
            .join('')}
        </div>
      `;
    }

    if (item.type === 'multiselect') {
      const opts = item.options || [];
      const selected = new Set(Array.isArray(cur) ? cur.map(String) : []);
      return `
        <div class="flex flex-wrap gap-1.5" role="group" aria-label="${esc(item.label)}">
          ${opts
            .map((opt) => {
              const active = selected.has(opt);
              return `<button
                type="button"
                aria-pressed="${active ? 'true' : 'false'}"
                data-rule-multi="${esc(item.key)}"
                data-rule-opt="${esc(opt)}"
                class="cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all ${
                  active
                    ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200 font-bold'
                    : 'border-rule bg-paper text-muted hover:border-accent/60 hover:text-ink'
                }"
              >${active ? '✓ ' : ''}${esc(opt)}</button>`;
            })
            .join('')}
        </div>
      `;
    }

    if (item.type === 'number' || item.type === 'percent' || item.type === 'money') {
      const quicks = Array.isArray(item.quick) ? item.quick : [];
      const curNum = parseVnRuleNumber(cur);
      const isBlank = cur === null || cur === undefined || String(cur).trim() === '';
      const matchedQuick = !isBlank && Number.isFinite(curNum) && quicks.includes(curNum);
      const showCustom = quicks.length === 0 || customNumKeys.has(item.key) || (!matchedQuick && !isBlank) || (isBlank && item.allowEmpty);
      const displayInputVal = isBlank
        ? ''
        : Number.isFinite(curNum)
          ? formatVnRuleNumber(curNum)
          : String(cur ?? '');
      const rangeHint =
        typeof item.min === 'number' && typeof item.max === 'number'
          ? `Cho phép: ${formatVnRuleNumber(item.min)} đến ${formatVnRuleNumber(item.max)}${item.unit ? ' ' + item.unit : ''}`
          : '';

      return `
        <div class="space-y-2">
          ${
            quicks.length > 0
              ? `<div class="flex flex-wrap gap-1.5">
                  ${quicks
                    .map((q) => {
                      const active = !showCustom && matchedQuick && curNum === q;
                      return `<button
                        type="button"
                        data-rule-quick="${esc(item.key)}"
                        data-rule-qval="${q}"
                        class="cursor-pointer rounded-full border px-2.5 py-1 font-mono text-xs font-semibold transition-all ${
                          active
                            ? 'border-accent bg-accent text-paper font-extrabold shadow'
                            : 'border-rule bg-paper text-ink hover:border-accent/60'
                        }"
                      >${esc(formatQuickButtonLabel(item, q))}</button>`;
                    })
                    .join('')}
                  <button
                    type="button"
                    data-rule-custom-toggle="${esc(item.key)}"
                    class="cursor-pointer rounded-full border px-2.5 py-1 text-xs font-semibold transition-all ${
                      showCustom
                        ? 'border-sky-400 bg-sky-500/20 text-sky-200 font-bold'
                        : 'border-rule bg-paper text-muted hover:border-accent/60 hover:text-ink'
                    }"
                  >⌨️ Số khác</button>
                </div>`
              : ''
          }
          <div class="${showCustom ? 'flex' : 'hidden'} flex-wrap items-center gap-2" data-rule-custom-wrap="${esc(item.key)}">
            <div class="flex min-w-0 flex-1 items-center rounded-xl border border-rule bg-paper px-3 py-1.5 focus-within:border-accent sm:max-w-[240px]">
              <input
                type="text"
                inputmode="decimal"
                data-rule-num-input="${esc(item.key)}"
                value="${esc(displayInputVal)}"
                placeholder="${item.allowEmpty ? 'Trống — hỏi kế toán' : 'Nhập số...'}"
                class="w-full min-w-0 bg-transparent font-mono text-xs font-bold text-ink placeholder:font-sans placeholder:font-normal placeholder:text-muted/70 focus:outline-none sm:text-sm"
              />
              ${item.unit ? `<span class="ml-1.5 shrink-0 font-mono text-xs text-muted">${esc(item.unit)}</span>` : ''}
            </div>
            ${rangeHint ? `<span class="text-[11px] text-muted">${esc(rangeHint)}</span>` : ''}
          </div>
        </div>
      `;
    }

    if (item.type === 'list') {
      const list = Array.isArray(cur) ? cur.map(String) : [];
      const placeholder =
        item.key === 'book.notifyEmails'
          ? 'Nhập email mới rồi bấm Thêm...'
          : item.key === 'book.sizes'
            ? 'Nhập size mới (vd: 3XL)...'
            : 'Nhập mục mới rồi bấm Thêm...';
      return `
        <div class="space-y-2">
          <div class="flex flex-wrap gap-1.5">
            ${
              list.length > 0
                ? list
                    .map(
                      (entry, idx) => `
                      <span class="inline-flex max-w-full items-center gap-1 rounded-xl border border-rule bg-paper px-2.5 py-1 text-xs font-semibold text-ink">
                        <span class="truncate">${esc(entry)}</span>
                        ${
                          idx > 0
                            ? `<button type="button" data-rule-list-move="${esc(item.key)}" data-idx="${idx}" data-dir="-1" title="Đưa lên trước" class="cursor-pointer px-1 text-[11px] text-muted hover:text-accent">←</button>`
                            : ''
                        }
                        ${
                          idx < list.length - 1
                            ? `<button type="button" data-rule-list-move="${esc(item.key)}" data-idx="${idx}" data-dir="1" title="Đưa ra sau" class="cursor-pointer px-1 text-[11px] text-muted hover:text-accent">→</button>`
                            : ''
                        }
                        <button type="button" data-rule-list-del="${esc(item.key)}" data-idx="${idx}" title="Xóa mục này" class="cursor-pointer pl-0.5 text-xs text-rose-400 hover:text-rose-300">✕</button>
                      </span>`,
                    )
                    .join('')
                : '<span class="text-xs text-rose-300">Danh sách đang trống — hãy thêm ít nhất 1 mục.</span>'
            }
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            <input
              type="text"
              data-rule-list-add-input="${esc(item.key)}"
              placeholder="${esc(placeholder)}"
              class="min-w-0 flex-1 rounded-xl border border-rule bg-paper px-3 py-1.5 text-xs text-ink placeholder:text-muted/70 focus:border-accent focus:outline-none sm:max-w-xs"
            />
            <button
              type="button"
              data-rule-list-add-btn="${esc(item.key)}"
              class="cursor-pointer rounded-xl border border-accent/60 bg-accent/15 px-3 py-1.5 text-xs font-bold text-accent hover:bg-accent hover:text-paper"
            >
              + Thêm
            </button>
          </div>
        </div>
      `;
    }

    if (item.type === 'tiers') {
      const rows = Array.isArray(cur) ? (cur as any[]) : [];
      return `
        <div class="space-y-2">
          <div class="space-y-1.5">
            ${rows
              .map((r, idx) => {
                const mode = r?.mode === 'money' ? 'money' : 'percent';
                const valDisp =
                  r?.value === '' || r?.value === null || r?.value === undefined
                    ? ''
                    : Number.isFinite(parseVnRuleNumber(r.value))
                      ? formatVnRuleNumber(parseVnRuleNumber(r.value))
                      : String(r.value);
                return `
                  <div class="flex flex-wrap items-center gap-1.5 rounded-xl border border-rule/80 bg-paper p-2 text-xs">
                    <span class="text-muted">Từ áo thứ</span>
                    <input
                      type="text"
                      inputmode="numeric"
                      data-rule-tier-from="${esc(item.key)}"
                      data-idx="${idx}"
                      value="${esc(r?.from ?? '')}"
                      class="w-14 rounded-lg border border-rule bg-paper-2 px-2 py-1 text-center font-mono text-xs font-bold text-ink focus:border-accent focus:outline-none"
                    />
                    <span class="text-muted">hưởng</span>
                    <input
                      type="text"
                      inputmode="decimal"
                      data-rule-tier-val="${esc(item.key)}"
                      data-idx="${idx}"
                      value="${esc(valDisp)}"
                      class="w-24 rounded-lg border border-rule bg-paper-2 px-2 py-1 font-mono text-xs font-bold text-ink focus:border-accent focus:outline-none"
                    />
                    <select
                      data-rule-tier-mode="${esc(item.key)}"
                      data-idx="${idx}"
                      class="rounded-lg border border-rule bg-paper-2 px-2 py-1 text-xs font-semibold text-ink focus:border-accent focus:outline-none"
                    >
                      <option value="percent" ${mode === 'percent' ? 'selected' : ''}>% đơn</option>
                      <option value="money" ${mode === 'money' ? 'selected' : ''}>đ / áo</option>
                    </select>
                    ${
                      rows.length > 1
                        ? `<button
                            type="button"
                            data-rule-tier-del="${esc(item.key)}"
                            data-idx="${idx}"
                            title="Xóa bậc này"
                            class="ml-auto cursor-pointer rounded-lg border border-rose-500/40 bg-rose-500/10 px-2 py-1 text-[11px] font-bold text-rose-300 hover:bg-rose-500/25"
                          >✕</button>`
                        : ''
                    }
                  </div>
                `;
              })
              .join('')}
          </div>
          <button
            type="button"
            data-rule-tier-add="${esc(item.key)}"
            class="cursor-pointer rounded-full border border-accent/60 bg-accent/15 px-3 py-1.5 text-xs font-bold text-accent hover:bg-accent hover:text-paper"
          >
            + Thêm bậc thang
          </button>
        </div>
      `;
    }

    if (item.type === 'secret') {
      const hasSaved = Boolean(item.hasValue);
      return `
        <div class="space-y-1.5">
          <div class="flex flex-wrap items-center gap-2">
            <span class="inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
              hasSaved
                ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-300'
                : 'border-rule bg-paper text-muted'
            }">
              ${hasSaved ? '🔐 Đã có mã trên Sheet (không hiện ra web)' : '⚪ Chưa lưu mã nào'}
            </span>
          </div>
          <input
            type="text"
            autocomplete="off"
            spellcheck="false"
            data-1p-ignore
            data-lpignore="true"
            data-rule-secret-input="${esc(item.key)}"
            placeholder="${
              hasSaved
                ? 'Đã có mã — để trống nếu giữ nguyên, dán mã mới nếu muốn thay...'
                : 'Dán mã bí mật vào đây (để trống = chưa dùng)...'
            }"
            class="w-full min-w-0 rounded-xl border border-rule bg-paper px-3 py-2 font-mono text-xs text-ink placeholder:font-sans placeholder:text-muted/70 focus:border-accent focus:outline-none ${maskedClass}"
          />
        </div>
      `;
    }

    // type === 'text'
    return `
      <input
        type="text"
        data-rule-text-input="${esc(item.key)}"
        value="${esc(cur ?? '')}"
        placeholder="${item.def === '' ? 'Để trống là tắt...' : 'Nhập nội dung...'}"
        class="w-full min-w-0 rounded-xl border border-rule bg-paper px-3 py-2 text-xs text-ink placeholder:text-muted/70 focus:border-accent focus:outline-none sm:text-sm"
      />
    `;
  }

  function renderRuleCardHtml(item: BizRuleAdminItem): string {
    const isFuture = isFutureRule(item);
    const dirty = isItemDirty(item);
    const atDef = isItemAtDefault(item);
    const check = validateRuleDraft(item, item.type === 'secret' ? '' : drafts.get(item.key), drafts);
    const wideCard = item.type === 'tiers' || item.type === 'list' || item.type === 'multiselect';
    const defText = item.type === 'secret' ? 'Trống' : formatRuleDisplayValue(item, item.def);
    const extraTip = RULE_EXTRA_TIPS[item.key];
    const extraTipHtml = extraTip ? renderInlineTipHtml(extraTip, { align: 'left' }) : '';

    const appliesTone =
      item.applies === 'Đơn mới'
        ? 'border-amber-400/50 bg-amber-400/12 text-amber-200'
        : item.applies === 'Kỳ sau'
          ? 'border-cyan-400/50 bg-cyan-500/12 text-cyan-200'
          : 'border-emerald-400/45 bg-emerald-500/10 text-emerald-300';

    return `
      <div
        data-rule-card="${esc(item.key)}"
        class="${wideCard ? 'lg:col-span-2' : ''} min-w-0 flex flex-col justify-between gap-3 rounded-2xl border p-3.5 transition-opacity sm:p-4 ${
          !check.ok
            ? 'border-rose-500/70 bg-paper-2/90'
            : dirty
              ? 'border-amber-400/60 bg-paper-2/90'
              : 'border-rule/85 bg-paper-2/60'
        } ${isFuture ? 'opacity-75 hover:opacity-100' : ''}"
      >
        <div class="space-y-2.5 min-w-0">
          <div class="flex flex-wrap items-start justify-between gap-1.5">
            <div class="min-w-0 space-y-0.5">
              <div class="flex flex-wrap items-center gap-1.5">
                <h3 class="text-xs font-extrabold text-ink sm:text-sm">${esc(item.label)}${extraTipHtml}</h3>
                <span data-rule-dirty-pill class="${dirty ? '' : 'hidden'} rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold text-stone-950">Đang sửa</span>
              </div>
            </div>

            <div class="flex flex-wrap items-center gap-1">
              <span class="rounded-full border px-2 py-0.5 text-[10.5px] font-semibold ${appliesTone}">
                Áp dụng: ${esc(item.applies || 'Ngay')}
              </span>
              ${
                isFuture
                  ? '<span class="rounded-full border border-rule bg-paper px-2 py-0.5 text-[10.5px] font-semibold text-muted">⏳ Sắp hoạt động</span>'
                  : '<span class="rounded-full border border-emerald-400/50 bg-emerald-500/15 px-2 py-0.5 text-[10.5px] font-bold text-emerald-300">🟢 Đang hoạt động</span>'
              }
            </div>
          </div>

          <div data-rule-control-slot="${esc(item.key)}" class="min-w-0">
            ${renderFieldControlHtml(item)}
          </div>

          <p data-rule-err class="${check.ok ? 'hidden' : ''} rounded-lg border border-rose-500/45 bg-rose-500/12 px-2.5 py-1.5 text-xs font-semibold text-rose-200">
            ${check.ok ? '' : `⚠️ ${esc(check.error)}`}
          </p>

          ${
            item.sheetWarning
              ? `<p class="rounded-lg border border-amber-400/45 bg-amber-400/10 px-2.5 py-1 text-[11px] text-amber-200">⚠️ Ô trên Sheet đang ngoài giới hạn (${esc(item.sheetWarning)}) — hệ thống tạm lấy giá trị ban đầu.</p>`
              : ''
          }

          <p class="text-xs leading-relaxed text-muted">${esc(item.help)}</p>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 border-t border-rule/50 pt-2 text-[11px] text-muted">
          <div class="min-w-0">
            <span>Ban đầu: <strong class="font-mono text-ink/90">${esc(defText)}</strong></span>
            ${
              item.updatedAt
                ? `<span class="ml-1.5 text-muted/80">• Sửa: ${esc(item.updatedAt)}${item.updatedBy ? ` (${esc(item.updatedBy)})` : ''}</span>`
                : ''
            }
          </div>
          <button
            type="button"
            data-rule-reset="${esc(item.key)}"
            ${atDef ? 'disabled' : ''}
            class="cursor-pointer rounded-full border border-rule bg-paper px-2.5 py-1 text-[11px] font-semibold text-ink transition-opacity hover:border-accent ${atDef ? 'opacity-40 cursor-not-allowed' : ''}"
          >
            ↺ Về ban đầu
          </button>
        </div>
      </div>
    `;
  }

  function bindCardControls(container: HTMLElement) {
    // Ô bí mật: gắn bộ chắn tự điền mật khẩu
    container.querySelectorAll<HTMLInputElement>('[data-rule-secret-input]').forEach((inp) => {
      const key = inp.dataset.ruleSecretInput || '';
      const item = itemsByKey.get(key);
      if (!item) return;
      secretInputs.set(key, inp);
      guardMaskedInput(inp);
      inp.addEventListener('input', () => {
        drafts.set(key, maskedValue(inp));
        syncCardMetaDom(item);
      });
    });

    container.querySelectorAll<HTMLButtonElement>('[data-rule-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.ruleToggle || '';
        const item = itemsByKey.get(key);
        if (!item) return;
        drafts.set(key, !Boolean(drafts.get(key)));
        rerenderSingleControl(item);
      });
    });

    container.querySelectorAll<HTMLButtonElement>('[data-rule-select]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.ruleSelect || '';
        const opt = btn.dataset.ruleOpt || '';
        const item = itemsByKey.get(key);
        if (!item) return;
        drafts.set(key, opt);
        rerenderSingleControl(item);
      });
    });

    container.querySelectorAll<HTMLButtonElement>('[data-rule-multi]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.ruleMulti || '';
        const opt = btn.dataset.ruleOpt || '';
        const item = itemsByKey.get(key);
        if (!item) return;
        const cur = Array.isArray(drafts.get(key)) ? (drafts.get(key) as string[]).slice() : [];
        const idx = cur.indexOf(opt);
        if (idx >= 0) {
          if (cur.length <= 1) {
            deps.toast(`⚠️ "${item.label}" cần giữ ít nhất 1 lựa chọn.`);
            return;
          }
          cur.splice(idx, 1);
        } else {
          const ordered = (item.options || []).filter((o) => o === opt || cur.includes(o));
          cur.splice(0, cur.length, ...ordered);
        }
        drafts.set(key, cur);
        rerenderSingleControl(item);
      });
    });

    container.querySelectorAll<HTMLButtonElement>('[data-rule-quick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.ruleQuick || '';
        const qVal = Number(btn.dataset.ruleQval);
        const item = itemsByKey.get(key);
        if (!item || !Number.isFinite(qVal)) return;
        customNumKeys.delete(key);
        drafts.set(key, qVal);
        rerenderSingleControl(item);
      });
    });

    container.querySelectorAll<HTMLButtonElement>('[data-rule-custom-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.ruleCustomToggle || '';
        const item = itemsByKey.get(key);
        if (!item) return;
        customNumKeys.add(key);
        rerenderSingleControl(item);
        const inp = groupsWrap?.querySelector<HTMLInputElement>(`[data-rule-num-input="${CSS.escape(key)}"]`);
        inp?.focus();
        inp?.select();
      });
    });

    container.querySelectorAll<HTMLInputElement>('[data-rule-num-input]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const key = inp.dataset.ruleNumInput || '';
        const item = itemsByKey.get(key);
        if (!item) return;
        const raw = inp.value.trim();
        if (!raw) {
          drafts.set(key, '');
        } else {
          const parsed = parseVnRuleNumber(raw);
          drafts.set(key, Number.isFinite(parsed) ? parsed : raw);
        }
        syncCardMetaDom(item);
      });
    });

    container.querySelectorAll<HTMLInputElement>('[data-rule-text-input]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const key = inp.dataset.ruleTextInput || '';
        const item = itemsByKey.get(key);
        if (!item) return;
        drafts.set(key, inp.value);
        syncCardMetaDom(item);
      });
    });

    // Danh sách (list): thêm, xóa, đổi thứ tự
    const addListEntry = (key: string) => {
      const item = itemsByKey.get(key);
      if (!item || !groupsWrap) return;
      const inp = groupsWrap.querySelector<HTMLInputElement>(`[data-rule-list-add-input="${CSS.escape(key)}"]`);
      const val = (inp?.value || '').trim();
      if (!val) return;
      const cur = Array.isArray(drafts.get(key)) ? (drafts.get(key) as string[]).slice() : [];
      const parts = val.split(/[,\n;]+/).map((x) => x.trim()).filter(Boolean);
      for (const p of parts) {
        if (!cur.some((c) => c.toLowerCase() === p.toLowerCase())) cur.push(p);
      }
      drafts.set(key, cur);
      rerenderSingleControl(item);
      groupsWrap.querySelector<HTMLInputElement>(`[data-rule-list-add-input="${CSS.escape(key)}"]`)?.focus();
    };

    container.querySelectorAll<HTMLButtonElement>('[data-rule-list-add-btn]').forEach((btn) => {
      btn.addEventListener('click', () => addListEntry(btn.dataset.ruleListAddBtn || ''));
    });

    container.querySelectorAll<HTMLInputElement>('[data-rule-list-add-input]').forEach((inp) => {
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          addListEntry(inp.dataset.ruleListAddInput || '');
        }
      });
    });

    container.querySelectorAll<HTMLButtonElement>('[data-rule-list-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.ruleListDel || '';
        const idx = Number(btn.dataset.idx);
        const item = itemsByKey.get(key);
        if (!item) return;
        const cur = Array.isArray(drafts.get(key)) ? (drafts.get(key) as string[]).slice() : [];
        if (cur.length <= 1) {
          deps.toast(`⚠️ Danh sách "${item.label}" cần giữ ít nhất 1 mục.`);
          return;
        }
        cur.splice(idx, 1);
        drafts.set(key, cur);
        rerenderSingleControl(item);
      });
    });

    container.querySelectorAll<HTMLButtonElement>('[data-rule-list-move]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.ruleListMove || '';
        const idx = Number(btn.dataset.idx);
        const dir = Number(btn.dataset.dir);
        const item = itemsByKey.get(key);
        if (!item) return;
        const cur = Array.isArray(drafts.get(key)) ? (drafts.get(key) as string[]).slice() : [];
        const target = idx + dir;
        if (target < 0 || target >= cur.length) return;
        const tmp = cur[idx];
        cur[idx] = cur[target];
        cur[target] = tmp;
        drafts.set(key, cur);
        rerenderSingleControl(item);
      });
    });

    // Bảng bậc thang (tiers): sửa ô không mất focus, thêm / xóa dòng
    container.querySelectorAll<HTMLInputElement>('[data-rule-tier-from]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const key = inp.dataset.ruleTierFrom || '';
        const idx = Number(inp.dataset.idx);
        const item = itemsByKey.get(key);
        if (!item) return;
        const cur = Array.isArray(drafts.get(key)) ? cloneRuleVal(drafts.get(key) as any[]) : [];
        if (cur[idx]) {
          const n = parseVnRuleNumber(inp.value);
          cur[idx].from = Number.isFinite(n) ? n : inp.value;
          drafts.set(key, cur);
          syncCardMetaDom(item);
        }
      });
    });

    container.querySelectorAll<HTMLInputElement>('[data-rule-tier-val]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const key = inp.dataset.ruleTierVal || '';
        const idx = Number(inp.dataset.idx);
        const item = itemsByKey.get(key);
        if (!item) return;
        const cur = Array.isArray(drafts.get(key)) ? cloneRuleVal(drafts.get(key) as any[]) : [];
        if (cur[idx]) {
          const n = parseVnRuleNumber(inp.value);
          cur[idx].value = Number.isFinite(n) ? n : inp.value;
          drafts.set(key, cur);
          syncCardMetaDom(item);
        }
      });
    });

    container.querySelectorAll<HTMLSelectElement>('[data-rule-tier-mode]').forEach((sel) => {
      sel.addEventListener('change', () => {
        const key = sel.dataset.ruleTierMode || '';
        const idx = Number(sel.dataset.idx);
        const item = itemsByKey.get(key);
        if (!item) return;
        const cur = Array.isArray(drafts.get(key)) ? cloneRuleVal(drafts.get(key) as any[]) : [];
        if (cur[idx]) {
          cur[idx].mode = sel.value === 'money' ? 'money' : 'percent';
          drafts.set(key, cur);
          syncCardMetaDom(item);
        }
      });
    });

    container.querySelectorAll<HTMLButtonElement>('[data-rule-tier-add]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.ruleTierAdd || '';
        const item = itemsByKey.get(key);
        if (!item) return;
        const cur = Array.isArray(drafts.get(key)) ? cloneRuleVal(drafts.get(key) as any[]) : [];
        const maxFrom = cur.reduce((m, r) => Math.max(m, Number(r?.from) || 0), 0);
        const lastRow = cur[cur.length - 1];
        const nextMode = lastRow?.mode === 'money' ? 'money' : 'percent';
        const nextVal =
          nextMode === 'money'
            ? Math.min(500000, (Number(lastRow?.value) || 35000) + 10000)
            : Math.min(50, (Number(lastRow?.value) || 10) + 5);
        cur.push({ from: maxFrom > 0 ? maxFrom + 10 : 1, mode: nextMode, value: nextVal });
        drafts.set(key, cur);
        rerenderSingleControl(item);
      });
    });

    container.querySelectorAll<HTMLButtonElement>('[data-rule-tier-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.ruleTierDel || '';
        const idx = Number(btn.dataset.idx);
        const item = itemsByKey.get(key);
        if (!item) return;
        const cur = Array.isArray(drafts.get(key)) ? cloneRuleVal(drafts.get(key) as any[]) : [];
        if (cur.length <= 1) return;
        cur.splice(idx, 1);
        drafts.set(key, cur);
        rerenderSingleControl(item);
      });
    });

    // Nút "Về ban đầu"
    container.querySelectorAll<HTMLButtonElement>('[data-rule-reset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.ruleReset || '';
        const item = itemsByKey.get(key);
        if (!item) return;
        if (item.type === 'secret') {
          const inp = secretInputs.get(key);
          if (inp) clearMasked(inp);
          drafts.set(key, '');
          syncCardMetaDom(item);
          return;
        }
        customNumKeys.delete(key);
        drafts.set(key, cloneRuleVal(item.def));
        rerenderSingleControl(item);
      });
    });
  }

  function rerenderSingleControl(item: BizRuleAdminItem) {
    if (!groupsWrap) return;
    const slot = groupsWrap.querySelector<HTMLElement>(`[data-rule-control-slot="${CSS.escape(item.key)}"]`);
    if (!slot) return;
    slot.innerHTML = renderFieldControlHtml(item);
    bindCardControls(slot);
    syncCardMetaDom(item);
  }

  function renderGroups() {
    if (!groupsWrap) return;
    if (!payload || !Array.isArray(payload.items) || payload.items.length === 0) {
      groupsWrap.innerHTML = '';
      emptyNotice?.classList.remove('hidden');
      if (summaryPill) summaryPill.textContent = 'Chưa tải';
      syncGlobalDirtyCounters();
      return;
    }

    emptyNotice?.classList.add('hidden');
    const qRaw = (searchInput?.value || '').trim();
    const qNorm = normVn(qRaw);
    searchClearBtn?.classList.toggle('hidden', !qRaw);

    const groupsList: BizRuleGroupMeta[] =
      Array.isArray(payload.groups) && payload.groups.length > 0
        ? payload.groups
        : Array.from(new Set(payload.items.map((x) => x.group))).map((gid, i) => ({
            id: gid,
            num: i + 1,
            title: `${i + 1}. ${gid}`,
          }));

    let matchedRulesTotal = 0;
    const groupBlocks: string[] = [];

    groupsList.forEach((grp, gIdx) => {
      const barColor = GROUP_BAR_COLORS[gIdx % GROUP_BAR_COLORS.length];
      const groupItems = payload!.items.filter((it) => it.group === grp.id);
      const visibleItems = groupItems.filter((it) => {
        if (onlyDirty && !isItemDirty(it)) return false;
        if (!qNorm) return true;
        const hay = normVn(`${grp.title} ${grp.subtitle || ''} ${it.label} ${it.help} ${it.key} ${(it.options || []).join(' ')}`);
        return hay.includes(qNorm);
      });

      if (visibleItems.length === 0 && (qNorm || onlyDirty)) return;
      matchedRulesTotal += visibleItems.length;

      const isExpanded = Boolean(qNorm || onlyDirty || openGroups.has(grp.id));
      const gDirtyCount = groupItems.filter((it) => isItemDirty(it)).length;
      const activeNowCount = groupItems.filter((it) => !isFutureRule(it)).length;
      const whenUse = RULE_GROUP_WHEN_USE[grp.id];

      groupBlocks.push(`
        <section class="adm-box adm-bar-${barColor} space-y-4" data-rule-group-box="${esc(grp.id)}">
          <div class="adm-sec-bar">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <h2 class="adm-sec-bar-title font-display">${esc(grp.title)}</h2>
                <span class="rounded-full border border-rule/80 bg-paper/80 px-2.5 py-0.5 font-mono text-[11px] font-bold text-ink">
                  ${visibleItems.length}${visibleItems.length !== groupItems.length ? `/${groupItems.length}` : ''} mục
                </span>
                ${
                  activeNowCount > 0
                    ? `<span class="rounded-full border border-emerald-400/50 bg-emerald-500/15 px-2 py-0.5 text-[10.5px] font-bold text-emerald-300">🟢 ${activeNowCount} đang chạy</span>`
                    : ''
                }
                <span
                  data-group-dirty="${esc(grp.id)}"
                  class="${gDirtyCount > 0 ? '' : 'hidden'} rounded-full bg-amber-400 px-2 py-0.5 text-[10.5px] font-extrabold text-stone-950"
                >• ${gDirtyCount} đang sửa</span>
              </div>
              ${grp.subtitle ? `<p class="mt-0.5 text-xs text-muted">${esc(grp.subtitle)}</p>` : ''}
            </div>

            <button
              type="button"
              data-group-toggle="${esc(grp.id)}"
              aria-expanded="${isExpanded ? 'true' : 'false'}"
              class="cursor-pointer rounded-full border border-rule bg-paper px-3.5 py-1.5 text-xs font-bold text-ink hover:border-accent"
            >
              ${isExpanded ? '▲ Thu gọn' : '▼ Mở nhóm'}
            </button>
          </div>

          <div data-group-body="${esc(grp.id)}" class="${isExpanded ? 'space-y-4' : 'hidden'}">
            ${
              whenUse
                ? `<p class="rounded-xl border border-accent/40 bg-accent/10 px-3 py-2 text-xs leading-relaxed text-ink">
                    <span class="lang-vi">🧭 <strong>${esc(whenUse.vi.slice(0, 17))}</strong>${esc(whenUse.vi.slice(17))}</span>
                    <span class="lang-en">🧭 ${esc(whenUse.en)}</span>
                  </p>`
                : ''
            }
            ${
              grp.id === 'kol'
                ? `<div id="biz-rules-kol-example" class="rounded-xl border border-amber-400/55 bg-amber-400/12 px-3.5 py-2.5 space-y-1 text-xs leading-relaxed">${renderKolExampleInnerHtml()}</div>`
                : ''
            }
            ${
              grp.id === 'crm'
                ? `<div id="biz-rules-crm-preview" class="rounded-xl border border-indigo-400/50 bg-indigo-500/10 px-3.5 py-2.5 space-y-2 text-xs leading-relaxed">${renderCrmPreviewInnerHtml()}</div>`
                : ''
            }
            ${
              grp.note
                ? `<p class="rounded-xl border border-rule/70 bg-paper/65 px-3 py-2 text-xs text-muted">💡 ${esc(grp.note)}</p>`
                : ''
            }
            ${
              grp.id === 'ads'
                ? '<p class="rounded-xl border border-amber-400/45 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">🗓️ <strong>Quảng cáo để sau Tết:</strong> Meta, TikTok và Clarity đang giữ <strong>Tắt</strong> đến sau Tết theo kế hoạch của shop (khi nào chạy mới dán mã và bật). Số trên Google Analytics sẽ khác số ở Tab Thống kê vì hai bên đếm theo cách riêng.</p>'
                : ''
            }
            ${
              grp.id === 'kol'
                ? '<p class="rounded-xl border border-rule/70 bg-paper/65 px-3 py-2 text-xs text-muted">🤝 Thêm hoặc sửa đối tác KOL, chép link giới thiệu <code>/r/&lt;mã&gt;</code> ở tab <strong>🤝 KOL &amp; Khung nổi</strong>.</p>'
                : ''
            }
            ${
              grp.id === 'market'
                ? '<p class="rounded-xl border border-rule/70 bg-paper/65 px-3 py-2 text-xs text-muted">🛍️ Link Shopee / TikTok theo từng mẫu áo nhập ở tab <strong>🖼️ Thay ảnh &amp; App PC</strong>; còn đối tác KOL và khung ảnh nổi góc web ở tab <strong>🤝 KOL &amp; Khung nổi</strong>.</p>'
                : ''
            }
            <div class="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
              ${visibleItems.map((it) => renderRuleCardHtml(it)).join('')}
            </div>
          </div>
        </section>
      `);
    });

    if (summaryPill) {
      summaryPill.textContent =
        qNorm || onlyDirty
          ? `${matchedRulesTotal}/${payload.items.length} mục`
          : `${groupsList.length} nhóm • ${payload.items.length} mục`;
    }

    if (groupBlocks.length === 0) {
      groupsWrap.innerHTML = `
        <div class="adm-strip adm-bar-sky">
          <p class="adm-sec-bar-title">🔍 Không có cài đặt nào khớp bộ lọc hiện tại</p>
          <p class="mt-1 text-xs text-muted">Hãy xóa từ khóa tìm kiếm hoặc tắt nút "Chỉ ô đang sửa" để xem đủ 10 nhóm.</p>
        </div>
      `;
      syncGlobalDirtyCounters();
      return;
    }

    secretInputs.clear();
    groupsWrap.innerHTML = groupBlocks.join('');
    bindCardControls(groupsWrap);

    groupsWrap.querySelectorAll<HTMLButtonElement>('[data-group-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const gid = btn.dataset.groupToggle || '';
        const body = groupsWrap.querySelector<HTMLElement>(`[data-group-body="${CSS.escape(gid)}"]`);
        if (!body) return;
        const willOpen = body.classList.contains('hidden');
        body.classList.toggle('hidden', !willOpen);
        btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
        btn.textContent = willOpen ? '▲ Thu gọn' : '▼ Mở nhóm';
        if (willOpen) openGroups.add(gid);
        else openGroups.delete(gid);
      });
    });

    syncGlobalDirtyCounters();
  }

  function applyServerPayload(next: BizRulesAdminPayload | null | undefined) {
    hideConflict();
    if (!next || !Array.isArray(next.items)) {
      payload = null;
      itemsByKey.clear();
      groupsById.clear();
      drafts.clear();
      customNumKeys.clear();
      secretInputs.clear();
      renderGroups();
      return;
    }

    payload = next;
    itemsByKey = new Map(next.items.map((it) => [it.key, it]));
    groupsById = new Map((next.groups || []).map((g) => [g.id, g]));
    drafts.clear();
    customNumKeys.clear();

    for (const item of next.items) {
      if (item.type === 'secret') {
        drafts.set(item.key, '');
      } else {
        drafts.set(item.key, cloneRuleVal(item.value));
      }
    }
    renderGroups();
  }

  function discardAllEdits() {
    if (!payload) return;
    customNumKeys.clear();
    for (const item of payload.items) {
      if (item.type === 'secret') {
        const inp = secretInputs.get(item.key);
        if (inp) clearMasked(inp);
        drafts.set(item.key, '');
      } else {
        drafts.set(item.key, cloneRuleVal(item.value));
      }
    }
    onlyDirty = false;
    filterDirtyBtn?.setAttribute('aria-pressed', 'false');
    renderGroups();
    deps.toast('↺ Đã hủy các thay đổi chưa lưu.');
  }

  function collectValidatedChanges(): { ok: boolean; changes: BizRuleChangeEntry[]; needsMoneyConfirm: boolean } {
    if (!payload) return { ok: false, changes: [], needsMoneyConfirm: false };

    const changes: BizRuleChangeEntry[] = [];
    let needsMoneyConfirm = false;

    // Kiểm tra chéo thuế ngay cả khi chỉ đổi pay.taxMode
    if (String(drafts.get('pay.taxMode') ?? 'Tắt') !== 'Tắt') {
      const taxFromItem = itemsByKey.get('pay.taxFrom');
      if (taxFromItem) {
        const taxCheck = validateRuleDraft(taxFromItem, drafts.get('pay.taxFrom'), drafts);
        if (!taxCheck.ok) {
          focusInvalidItem(taxFromItem, taxCheck.error);
          return { ok: false, changes: [], needsMoneyConfirm: false };
        }
      }
    }

    for (const item of payload.items) {
      if (!isItemDirty(item)) continue;
      const rawDraft = item.type === 'secret' ? maskedValue(secretInputs.get(item.key) || null) : drafts.get(item.key);
      const checked = validateRuleDraft(item, rawDraft, drafts);
      if (!checked.ok) {
        focusInvalidItem(item, checked.error);
        return { ok: false, changes: [], needsMoneyConfirm: false };
      }

      if (item.type === 'secret') {
        const secretVal = String(checked.value || '').trim();
        if (!secretVal) continue; // Ô bí mật để trống = giữ nguyên
        changes.push({
          key: item.key,
          old: Boolean(item.hasValue),
          value: secretVal,
        });
        continue;
      }

      if (isSameRuleValue(item.type, checked.value, item.value)) continue;

      changes.push({
        key: item.key,
        old: cloneRuleVal(item.value),
        value: cloneRuleVal(checked.value),
      });

      const grp = groupsById.get(item.group);
      // Giảm số dòng nhật ký là xóa dữ liệu cũ: cũng phải hỏi lại
      const cutsLog = item.key === 'stats.logRows' && Number(checked.value) < Number(item.value);
      if (cutsLog || grp?.hasMoney || item.type === 'money' || item.applies === 'Đơn mới' || item.applies === 'Kỳ sau') {
        needsMoneyConfirm = true;
      }
    }

    return { ok: true, changes, needsMoneyConfirm };
  }

  function focusInvalidItem(item: BizRuleAdminItem, errText: string) {
    openGroups.add(item.group);
    onlyDirty = false;
    if (searchInput && searchInput.value) searchInput.value = '';
    renderGroups();
    const card = groupsWrap?.querySelector<HTMLElement>(`[data-rule-card="${CSS.escape(item.key)}"]`);
    card?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    deps.toast(`⚠️ ${errText}`);
  }

  function appliesConfirmSentence(item: BizRuleAdminItem): string {
    if (item.applies === 'Kỳ sau') return 'áp dụng từ kỳ chốt hoa hồng kế tiếp';
    if (item.applies === 'Ngay') return 'áp dụng ngay sau khi lưu';
    return 'áp dụng cho đơn tạo từ bây giờ';
  }

  function openConfirmModal(changes: BizRuleChangeEntry[]) {
    if (!confirmModal || !confirmList) {
      void executeSave(changes);
      return;
    }
    pendingConfirmChanges = changes;
    confirmList.innerHTML = changes
      .map((ch) => {
        const item = itemsByKey.get(ch.key);
        if (!item) return '';
        const oldStr = item.type === 'secret' ? (item.hasValue ? 'Mã đang lưu' : 'Chưa có mã') : formatRuleDisplayValue(item, ch.old);
        const newStr = item.type === 'secret' ? 'Mã bí mật mới' : formatRuleDisplayValue(item, ch.value);
        return `
          <div class="rounded-xl border border-rule bg-paper-2/90 p-3 space-y-1">
            <p class="font-bold text-ink">${esc(item.label)}</p>
            <p class="font-mono text-xs">
              <span class="text-muted line-through">${esc(oldStr)}</span>
              <span class="mx-1.5 font-extrabold text-amber-300">→</span>
              <span class="font-extrabold text-emerald-300">${esc(newStr)}</span>
            </p>
            <p class="text-[11px] font-semibold text-amber-200/90">
              Cũ → Mới, ${esc(appliesConfirmSentence(item))}
            </p>
          </div>
        `;
      })
      .join('');
    confirmModal.classList.remove('hidden');
    confirmModal.classList.add('flex');
    document.body.style.overflow = 'hidden';
  }

  function closeConfirmModal() {
    pendingConfirmChanges = null;
    if (confirmModal) {
      confirmModal.classList.add('hidden');
      confirmModal.classList.remove('flex');
      document.body.style.overflow = '';
    }
  }

  async function executeSave(changes: BizRuleChangeEntry[]) {
    if (saving || changes.length === 0) return;
    saving = true;
    hideConflict();
    syncGlobalDirtyCounters();

    const origTop = saveTopBtn?.textContent || '💾 Lưu thay đổi';
    const origBottom = saveBottomBtn?.textContent || '💾 Lưu vào Sheet 20';
    if (saveTopBtn) saveTopBtn.textContent = '⏳ Đang lưu...';
    if (saveBottomBtn) saveBottomBtn.textContent = '⏳ Đang lưu...';

    try {
      const pubChanged = changes.some((c) => Boolean(itemsByKey.get(c.key)?.pub));
      const res = await deps.apiPost({
        action: 'adminSaveBizRules',
        data: { changes },
      });

      if (res && res.ok === false) {
        if (res.conflict) {
          showConflict(res.error);
          deps.toast(`⚠️ ${res.error || 'Dữ liệu trên Sheet vừa thay đổi, vui lòng tải lại!'}`);
          return;
        }
        throw new Error(res.error || 'Không lưu được cài đặt quy tắc.');
      }

      const nextRules: BizRulesAdminPayload = res?.bizRulesAdmin || payload!;
      const changedKeys = changes.map((c) => c.key);
      applyServerPayload(nextRules);
      await deps.onRulesSynced(nextRules, pubChanged, Boolean(res?.edgePublished), changedKeys);
      deps.toast(`✅ Đã lưu ${changes.length} cài đặt vào Sheet 20!`);
    } catch (err: any) {
      if (err?.conflict) {
        showConflict(err?.message);
        deps.toast(`⚠️ ${err?.message || 'Cài đặt vừa được sửa ở máy khác — hãy tải lại trước khi lưu!'}`);
      } else {
        deps.toast(`❌ ${err?.message || 'Không lưu được cài đặt quy tắc.'}`);
      }
    } finally {
      saving = false;
      if (saveTopBtn) saveTopBtn.textContent = origTop;
      if (saveBottomBtn) saveBottomBtn.textContent = origBottom;
      syncGlobalDirtyCounters();
    }
  }

  function requestSave() {
    const { ok, changes, needsMoneyConfirm } = collectValidatedChanges();
    if (!ok || changes.length === 0) return;
    if (needsMoneyConfirm) {
      openConfirmModal(changes);
      return;
    }
    void executeSave(changes);
  }

  // Gắn sự kiện thanh công cụ & hộp xác nhận
  searchInput?.addEventListener('input', renderGroups);
  searchClearBtn?.addEventListener('click', () => {
    if (searchInput) searchInput.value = '';
    renderGroups();
    searchInput?.focus();
  });

  filterDirtyBtn?.addEventListener('click', () => {
    onlyDirty = !onlyDirty;
    filterDirtyBtn.setAttribute('aria-pressed', onlyDirty ? 'true' : 'false');
    filterDirtyBtn.classList.toggle('border-amber-400', onlyDirty);
    filterDirtyBtn.classList.toggle('text-amber-300', onlyDirty);
    renderGroups();
  });

  expandAllBtn?.addEventListener('click', () => {
    if (!payload) return;
    payload.groups.forEach((g) => openGroups.add(g.id));
    renderGroups();
  });

  collapseAllBtn?.addEventListener('click', () => {
    openGroups.clear();
    renderGroups();
  });

  saveTopBtn?.addEventListener('click', requestSave);
  saveBottomBtn?.addEventListener('click', requestSave);
  discardTopBtn?.addEventListener('click', discardAllEdits);
  discardBottomBtn?.addEventListener('click', discardAllEdits);

  reloadBtn?.addEventListener('click', async () => {
    reloadBtn.disabled = true;
    try {
      await deps.onStale();
      hideConflict();
    } finally {
      reloadBtn.disabled = false;
    }
  });

  confirmCancelBtn?.addEventListener('click', closeConfirmModal);
  confirmModal?.addEventListener('click', (e) => {
    if (e.target === confirmModal) closeConfirmModal();
  });
  confirmOkBtn?.addEventListener('click', () => {
    const changes = pendingConfirmChanges;
    closeConfirmModal();
    if (changes && changes.length > 0) void executeSave(changes);
  });

  function focusTarget(opts: { groupId?: string; ruleKey?: string }) {
    const ruleKey = String(opts?.ruleKey || '').trim();
    const resolvedGroup = String(opts?.groupId || '').trim() || (ruleKey ? itemsByKey.get(ruleKey)?.group || '' : '');
    let needRender = false;
    if (onlyDirty) {
      onlyDirty = false;
      filterDirtyBtn?.setAttribute('aria-pressed', 'false');
      filterDirtyBtn?.classList.remove('border-amber-400', 'text-amber-300');
      needRender = true;
    }
    if (searchInput && searchInput.value.trim()) {
      searchInput.value = '';
      needRender = true;
    }
    if (resolvedGroup && !openGroups.has(resolvedGroup)) {
      openGroups.add(resolvedGroup);
      needRender = true;
    }
    if (needRender) renderGroups();

    window.setTimeout(() => {
      const escCss = (s: string) =>
        typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
          ? CSS.escape(s)
          : s.replace(/[^a-zA-Z0-9_.-]/g, '\\$&');
      const cardEl = ruleKey ? groupsWrap?.querySelector<HTMLElement>(`[data-rule-card="${escCss(ruleKey)}"]`) : null;
      const groupEl = resolvedGroup ? groupsWrap?.querySelector<HTMLElement>(`[data-rule-group-box="${escCss(resolvedGroup)}"]`) : null;
      const targetEl = cardEl || groupEl || document.getElementById('biz-rules-root');
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: cardEl ? 'center' : 'start' });
        targetEl.classList.add('adm-jump-flash');
        window.setTimeout(() => targetEl.classList.remove('adm-jump-flash'), 1800);
      }
    }, 50);
  }

  return {
    render(nextRulesAdmin?: BizRulesAdminPayload | null) {
      applyServerPayload(nextRulesAdmin);
    },
    refreshPreview() {
      updateKolExampleDom();
      updateCrmPreviewDom();
    },
    hasUnsavedChanges(): boolean {
      return getDirtyKeys().length > 0;
    },
    focusTarget,
  };
}
