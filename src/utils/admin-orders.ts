/**
 * Sổ Đơn hàng trong /admin & /admin1 (markup: components/AdminOrdersPanel.astro).
 * - Đơn Chờ xác nhận luôn lên đầu; lọc Kênh, KOL, Trạng thái HH, tìm cả số HĐ KiotViet.
 * - Nạp đầy đủ cột V..AG (Kênh, KOL, Thực thu, Hoa hồng, Lý do hủy) từ lệnh ordersList.
 * - Chốt "Đã thanh toán đủ & Giao" qua hộp nhập Thực thu (điền sẵn tiền đơn) + nhắc quy tắc cộng dồn N2, 1 click xong (không confirm).
 * - Hủy đơn / Trả hàng chọn nhanh từ book.cancelReasons; tự làm mới theo book.refreshMinutes khi tab đang mở.
 */
import { SHOW_ORDER_ENTRY } from '../config/counter-features';

export interface OrderItemInput {
  code: string;
  name: string;
  color: string;
  size: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
  note: string;
}

export interface OrderMoneyMeta {
  channel?: string;
  kolCode?: string;
  kolSource?: string;
  netAmount?: number | null | '';
  commission?: number | null | '';
  commissionStatus?: string;
  completedAt?: string;
  approvedAt?: string;
  payPeriod?: string;
  cancelReason?: string;
  rules?: Record<string, any> | null;
  log?: Array<{ at?: string; by?: string; text?: string }>;
}

export interface OrderRecord extends OrderMoneyMeta {
  rowIndex: number;
  stt: number;
  orderId: string;
  createdAt: string;
  customerCode: string;
  name: string;
  phone: string;
  phoneNorm: string;
  phoneLast4: string;
  email: string;
  address: string;
  itemsSummary: string;
  items: OrderItemInput[];
  totalQty: number;
  totalAmount: number;
  depositAmount: number;
  remainingAmount: number;
  status: string;
  depositMethod: string;
  depositNote: string;
  dueDate: string;
  emailStatus: string;
  updatedAt: string;
  updatedBy: string;
  draftId?: string;
}

export interface OrderStats {
  totalRows: number;
  activeCount: number;
  pendingBalanceCount: number;
  completedCount: number;
  cancelledCount: number;
  awaitingCount?: number;
  totalValue: number;
  totalDeposited: number;
  totalRemaining: number;
}

interface MountAdminOrdersDeps {
  apiPost: (body: Record<string, any>) => Promise<any>;
  toast: (msg: string) => void;
  onOrdersSynced: (res: {
    orders?: OrderRecord[];
    orderStats?: OrderStats;
    survey?: any;
    customerProfiles?: any[];
  }) => void;
  /** Lên ô tìm khách để lên đơn mới. */
  onNewOrder: () => void;
  onEditOrder: (order: OrderRecord) => void;
  onOpenCustomer: (order: OrderRecord) => void;
  /** Đơn vừa đổi trạng thái (status) hoặc bị xóa (null) ở bảng này. */
  onOrderChanged: (orderId: string, status: string | null) => void;
  onOpenEmailTemplate: () => void;
  /** Đơn đã bị người khác sửa / xóa: tải lại danh sách từ Sheet. */
  onStale: () => Promise<void>;
}

const ADMIN_STATE_CACHE_KEY = 'itsme-admin-state-cache-v1';
const PAID_STATUS = 'Đã thanh toán đủ & Giao';
const DEFAULT_CANCEL_REASONS = ['Khách đổi ý', 'Không nghe máy', 'Hết phôi', 'Trả hàng'];
const DEFAULT_PERK_RULES = {
  'perk.withSurvey': 'Không cộng dồn',
  'perk.withBirthday': 'Không cộng dồn',
  'perk.withFlashSale': 'Không cộng dồn',
  'perk.withGift': 'Nhân viên quyết định',
  'perk.pick': 'Cái lợi hơn cho khách',
  'perk.maxPercent': 0,
};

const esc = (v: unknown) =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const normVn = (s: string) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .trim();

const onlyDigits = (s: string) => String(s || '').replace(/\D/g, '');

export function formatVndOrder(amount: unknown): string {
  const n = Math.round(Number(amount) || 0);
  return `${n.toLocaleString('vi-VN')}đ`;
}

function parseMoneyNullable(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(val);
  return Number.isFinite(n) ? Math.max(0, Math.round(n)) : null;
}

/** Đọc giá trị quy tắc mới nhất từ bộ nhớ phiên /admin (đồng bộ khi Admin vừa lưu Tab Cài đặt). */
function readCachedBizRule<T>(key: string, fallback: T): T {
  try {
    const raw = sessionStorage.getItem(ADMIN_STATE_CACHE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    const items = parsed?.state?.bizRulesAdmin?.items;
    if (!Array.isArray(items)) return fallback;
    const found = items.find((it: any) => it && it.key === key);
    if (!found) return fallback;
    const val = found.value !== undefined && found.value !== null && found.value !== '' ? found.value : found.def;
    return val !== undefined && val !== null ? (val as T) : fallback;
  } catch {
    return fallback;
  }
}

function getCancelReasons(): string[] {
  const raw = readCachedBizRule<unknown>('book.cancelReasons', DEFAULT_CANCEL_REASONS);
  if (Array.isArray(raw)) {
    const list = raw.map((x) => String(x || '').trim()).filter(Boolean);
    if (list.length > 0) return list;
  }
  return DEFAULT_CANCEL_REASONS;
}

function getRefreshMinutes(): number {
  const raw = Number(readCachedBizRule<unknown>('book.refreshMinutes', 2));
  if (!Number.isFinite(raw) || raw < 0) return 2;
  return Math.min(60, Math.round(raw));
}

function getPerkRules(order?: OrderRecord | null) {
  const snap = order?.rules && typeof order.rules === 'object' ? order.rules : null;
  const pick = <K extends keyof typeof DEFAULT_PERK_RULES>(k: K) => {
    if (snap && snap[k] !== undefined && snap[k] !== null && snap[k] !== '') return snap[k];
    return readCachedBizRule(k, DEFAULT_PERK_RULES[k]);
  };
  return {
    withSurvey: String(pick('perk.withSurvey')),
    withBirthday: String(pick('perk.withBirthday')),
    withFlashSale: String(pick('perk.withFlashSale')),
    withGift: String(pick('perk.withGift')),
    pick: String(pick('perk.pick')),
    maxPercent: Number(pick('perk.maxPercent')) || 0,
  };
}

/** Rút số hóa đơn KiotViet hoặc mã đơn sàn (KIOT-/SHP-/TTK-) từ draftId hoặc nội dung đơn. */
function extractExternalReceipt(o: OrderRecord): { kind: 'kiot' | 'shopee' | 'tiktok' | ''; code: string } {
  const draft = String(o.draftId || '').trim();
  const itemCode = Array.isArray(o.items) && o.items[0]?.code ? String(o.items[0].code).trim() : '';
  for (const src of [draft, itemCode]) {
    if (/^KIOT-(.+)$/i.test(src)) return { kind: 'kiot', code: src.replace(/^KIOT-/i, '').trim() };
    if (/^SHP-(.+)$/i.test(src)) return { kind: 'shopee', code: src.replace(/^SHP-/i, '').trim() };
    if (/^TTK-(.+)$/i.test(src)) return { kind: 'tiktok', code: src.replace(/^TTK-/i, '').trim() };
  }
  const noteMatch = /HĐ\s*KiotViet\s+([^\s()]+)/i.exec(`${o.depositNote || ''} ${o.itemsSummary || ''}`);
  if (noteMatch) return { kind: 'kiot', code: noteMatch[1].trim() };
  return { kind: '', code: '' };
}

function getEffectiveChannel(o: OrderRecord): string {
  const ch = String(o.channel || '').trim();
  if (ch) return ch;
  const ext = extractExternalReceipt(o);
  if (ext.kind === 'shopee') return 'Shopee';
  if (ext.kind === 'tiktok') return 'TikTok';
  if (/^BOOK-/i.test(o.orderId)) return 'Web';
  return 'Quầy';
}

function getEffectiveNet(o: OrderRecord): number | null {
  const net = parseMoneyNullable(o.netAmount);
  if (net !== null) return net;
  if (o.status === PAID_STATUS) return Math.max(0, Math.round(Number(o.totalAmount) || 0));
  return null;
}

/** Đơn mới nhận, khách chưa trả đồng nào (Sheet 16 vẫn ghi trạng thái "Đã đặt cọc" với tiền cọc 0đ). */
export const isUnpaidOrder = (o: { status?: string; depositAmount?: number }) =>
  o.status === 'Đã đặt cọc' && !(Number(o.depositAmount) > 0);

function statusPillHtml(o: OrderRecord): string {
  const { status } = o;
  if (SHOW_ORDER_ENTRY && isUnpaidOrder(o)) {
    return '<span class="inline-flex items-center rounded-full border border-rule bg-paper px-2 py-0.5 text-[10px] font-bold text-ink">⏳ Chưa trả tiền</span>';
  }
  if (status === PAID_STATUS) {
    return '<span class="inline-flex items-center rounded-full border border-emerald-500/50 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">✅ Đã thanh toán đủ &amp; Giao</span>';
  }
  if (status === 'Đã xong — Chờ giao') {
    return '<span class="inline-flex items-center rounded-full border border-sky-400/50 bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-300">📦 Đã xong — Chờ giao</span>';
  }
  if (status === 'Đang thiết kế / In') {
    return '<span class="inline-flex items-center rounded-full border border-purple-400/50 bg-purple-500/15 px-2 py-0.5 text-[10px] font-bold text-purple-200">🎨 Đang thiết kế / In</span>';
  }
  if (status === 'Chờ xác nhận') {
    return '<span class="inline-flex items-center rounded-full border border-orange-400/60 bg-orange-500/18 px-2 py-0.5 text-[10px] font-extrabold text-orange-300">🔔 Chờ xác nhận</span>';
  }
  if (status === 'Đã hủy') {
    return '<span class="inline-flex items-center rounded-full border border-red-500/45 bg-red-500/12 px-2 py-0.5 text-[10px] font-bold text-red-300">❌ Đã hủy</span>';
  }
  return '<span class="inline-flex items-center rounded-full border border-amber-400/55 bg-amber-400/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">💰 Đã đặt cọc</span>';
}

function channelBadgeHtml(channel: string): string {
  if (channel === 'Web') {
    return '<span class="inline-flex items-center rounded-full border border-emerald-400/50 bg-emerald-500/12 px-2 py-0.5 text-[10px] font-bold text-emerald-300">🌐 Web</span>';
  }
  if (channel === 'Zalo') {
    return '<span class="inline-flex items-center rounded-full border border-sky-400/50 bg-sky-500/12 px-2 py-0.5 text-[10px] font-bold text-sky-300">💬 Zalo</span>';
  }
  if (channel === 'Shopee') {
    return '<span class="inline-flex items-center rounded-full border border-orange-400/50 bg-orange-500/12 px-2 py-0.5 text-[10px] font-bold text-orange-300">🛒 Shopee</span>';
  }
  if (channel === 'TikTok') {
    return '<span class="inline-flex items-center rounded-full border border-pink-400/50 bg-pink-500/12 px-2 py-0.5 text-[10px] font-bold text-pink-300">🎵 TikTok</span>';
  }
  return '<span class="inline-flex items-center rounded-full border border-indigo-400/50 bg-indigo-500/12 px-2 py-0.5 text-[10px] font-bold text-indigo-300">🏪 Quầy (KiotViet)</span>';
}

function commStatusPillHtml(status: string): string {
  if (!status) return '';
  if (status === 'Đã duyệt') {
    return '<span class="inline-flex items-center rounded-full border border-emerald-500/50 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">✅ Đã duyệt</span>';
  }
  if (status === 'Đã trả') {
    return '<span class="inline-flex items-center rounded-full border border-sky-400/50 bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-300">💸 Đã trả</span>';
  }
  if (status === 'Cần trừ lại') {
    return '<span class="inline-flex items-center rounded-full border border-rose-500/60 bg-rose-500/18 px-2 py-0.5 text-[10px] font-extrabold text-rose-300">⚠️ Cần trừ lại</span>';
  }
  if (status === 'Không tính') {
    return '<span class="inline-flex items-center rounded-full border border-rule bg-paper px-2 py-0.5 text-[10px] font-semibold text-muted">⛔ Không tính</span>';
  }
  return '<span class="inline-flex items-center rounded-full border border-amber-400/55 bg-amber-400/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">⏳ Tạm tính</span>';
}

function sortOrdersAwaitingFirst(list: OrderRecord[]): OrderRecord[] {
  const awaiting: OrderRecord[] = [];
  const rest: OrderRecord[] = [];
  for (const o of list) {
    if (o.status === 'Chờ xác nhận') awaiting.push(o);
    else rest.push(o);
  }
  return awaiting.concat(rest);
}

export function mountAdminOrders(deps: MountAdminOrdersDeps) {
  let orders: OrderRecord[] = [];
  let stats: OrderStats | null = null;
  const draftIdByOrderId = new Map<string, string>();
  const moneyByOrderId = new Map<string, OrderMoneyMeta>();

  let moneyLoaded = false;
  let fetchingOrdersList = false;
  let lastOrdersListAt = 0;
  let activeCompleteOrder: OrderRecord | null = null;
  let activeCancelOrder: OrderRecord | null = null;
  let refreshTimer: number | null = null;
  let lastTimerMinutes = -1;

  const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T | null;

  // Mở khung ngoài nếu AdminDashboard.astro đang gắn hidden={!SHOW_ORDER_ENTRY}
  const sectionEl = $('adm-orders-section');
  const hostWrap = sectionEl?.parentElement;
  if (hostWrap && hostWrap.tagName === 'DIV' && (hostWrap.hidden || hostWrap.classList.contains('hidden'))) {
    hostWrap.hidden = false;
    hostWrap.classList.remove('hidden');
  }

  const searchInput = $<HTMLInputElement>('ord-search-input');
  const filterStatusEl = $<HTMLSelectElement>('ord-filter-status');
  const filterChannelEl = $<HTMLSelectElement>('ord-filter-channel');
  const filterKolEl = $<HTMLSelectElement>('ord-filter-kol');
  const filterCommEl = $<HTMLSelectElement>('ord-filter-comm');
  const filterResetBtn = $<HTMLButtonElement>('ord-filter-reset-btn');
  const listCountEl = $('ord-list-count');
  const awaitingBadgeEl = $('ord-awaiting-badge');
  const refreshBtn = $<HTMLButtonElement>('ord-refresh-btn');
  const autoRefreshNoteEl = $('ord-auto-refresh-note');
  const tableBodyEl = $('ord-table-body');
  const exportCsvBtn = $<HTMLButtonElement>('ord-export-csv-btn');

  // Modals (portal ra document.body z-[200] để header/footer không che)
  const completeModal = $('ord-complete-modal');
  const completeForm = $<HTMLFormElement>('ord-complete-form');
  const completeMeta = $('ord-complete-meta');
  const completePerkBox = $('ord-complete-perk-box');
  const completePerkTitle = $('ord-complete-perk-title');
  const completePerkList = $('ord-complete-perk-list');
  const completeNetInput = $<HTMLInputElement>('ord-complete-net-input');
  const completeHint = $('ord-complete-hint');
  const completeErr = $('ord-complete-err');
  const completeSubmit = $<HTMLButtonElement>('ord-complete-submit');

  const cancelModal = $('ord-cancel-modal');
  const cancelForm = $<HTMLFormElement>('ord-cancel-form');
  const cancelTitle = $('ord-cancel-title');
  const cancelMeta = $('ord-cancel-meta');
  const cancelPaidWarn = $('ord-cancel-paid-warn');
  const cancelChips = $('ord-cancel-chips');
  const cancelReasonInput = $<HTMLInputElement>('ord-cancel-reason-input');
  const cancelErr = $('ord-cancel-err');
  const cancelSubmit = $<HTMLButtonElement>('ord-cancel-submit');

  for (const m of [completeModal, cancelModal]) {
    if (m && m.parentElement !== document.body) document.body.appendChild(m);
  }

  function rememberMoney(orderId: string, src: OrderMoneyMeta | null | undefined) {
    if (!orderId || !src) return;
    const prev = moneyByOrderId.get(orderId) || {};
    const next: OrderMoneyMeta = { ...prev };
    if (src.channel !== undefined && src.channel !== '') next.channel = String(src.channel);
    if (src.kolCode !== undefined) next.kolCode = String(src.kolCode || '');
    if (src.kolSource !== undefined) next.kolSource = String(src.kolSource || '');
    if (src.netAmount !== undefined) next.netAmount = parseMoneyNullable(src.netAmount);
    if (src.commission !== undefined) next.commission = parseMoneyNullable(src.commission);
    if (src.commissionStatus !== undefined) next.commissionStatus = String(src.commissionStatus || '');
    if (src.completedAt !== undefined) next.completedAt = String(src.completedAt || '');
    if (src.approvedAt !== undefined) next.approvedAt = String(src.approvedAt || '');
    if (src.payPeriod !== undefined) next.payPeriod = String(src.payPeriod || '');
    if (src.cancelReason !== undefined) next.cancelReason = String(src.cancelReason || '');
    if (src.rules !== undefined) next.rules = src.rules;
    if (src.log !== undefined) next.log = src.log;
    moneyByOrderId.set(orderId, next);
  }

  function mergeKnownMeta(list: OrderRecord[]): OrderRecord[] {
    return sortOrdersAwaitingFirst(
      list.map((o) => {
        if (o.draftId) draftIdByOrderId.set(o.orderId, o.draftId);
        if (o.channel || o.kolCode || o.commissionStatus || o.netAmount !== undefined) {
          rememberMoney(o.orderId, o);
        }
        const savedMoney = moneyByOrderId.get(o.orderId);
        const savedDraft = o.draftId || draftIdByOrderId.get(o.orderId) || '';
        return {
          ...o,
          ...(savedMoney || {}),
          draftId: savedDraft,
        };
      }),
    );
  }

  function syncKolFilterOptions() {
    if (!filterKolEl) return;
    const prev = filterKolEl.value || 'all';
    const codes = Array.from(
      new Set(orders.map((o) => String(o.kolCode || '').trim().toUpperCase()).filter(Boolean)),
    ).sort();
    filterKolEl.innerHTML = [
      '<option value="all">Tất cả KOL</option>',
      '<option value="__has_kol__">🤝 Chỉ đơn có KOL</option>',
      '<option value="__no_kol__">Không có KOL</option>',
      ...codes.map((c) => `<option value="${esc(c)}">KOL: ${esc(c)}</option>`),
    ].join('');
    if (prev === 'all' || prev === '__has_kol__' || prev === '__no_kol__' || codes.includes(prev)) {
      filterKolEl.value = prev;
    } else {
      filterKolEl.value = 'all';
    }
  }

  function hasActiveFilter(): boolean {
    return Boolean(
      (searchInput?.value || '').trim() ||
        (filterStatusEl?.value && filterStatusEl.value !== 'all') ||
        (filterChannelEl?.value && filterChannelEl.value !== 'all') ||
        (filterKolEl?.value && filterKolEl.value !== 'all') ||
        (filterCommEl?.value && filterCommEl.value !== 'all'),
    );
  }

  /** Báo lỗi thao tác; đơn đã đổi ở máy khác thì tải lại danh sách ngay. */
  async function reportOrderError(err: any, fallback: string) {
    deps.toast(`${err?.conflict ? '⚠️' : '❌'} ${err?.message || fallback}`);
    if (err?.conflict) await deps.onStale();
  }

  function computeLocalStats(list: OrderRecord[]): OrderStats {
    let activeCount = 0;
    let pendingBalanceCount = 0;
    let completedCount = 0;
    let cancelledCount = 0;
    let awaitingCount = 0;
    let totalValue = 0;
    let totalDeposited = 0;
    let totalRemaining = 0;
    for (const o of list) {
      if (o.status === 'Đã hủy') {
        cancelledCount++;
        continue;
      }
      if (o.status === 'Chờ xác nhận') {
        awaitingCount++;
        continue;
      }
      activeCount++;
      totalValue += o.totalAmount;
      if (o.status === PAID_STATUS) {
        completedCount++;
        totalDeposited += o.totalAmount;
      } else {
        totalDeposited += o.depositAmount;
        totalRemaining += o.remainingAmount;
        if (o.remainingAmount > 0) pendingBalanceCount++;
      }
    }
    return {
      totalRows: list.length,
      activeCount,
      pendingBalanceCount,
      completedCount,
      cancelledCount,
      awaitingCount,
      totalValue,
      totalDeposited,
      totalRemaining,
    };
  }

  function getFilteredOrders(): OrderRecord[] {
    const qRaw = (searchInput?.value || '').trim();
    const qNorm = normVn(qRaw);
    const qDigits = onlyDigits(qRaw);
    const stFilter = filterStatusEl?.value || 'all';
    const chFilter = filterChannelEl?.value || 'all';
    const kolFilter = filterKolEl?.value || 'all';
    const commFilter = filterCommEl?.value || 'all';

    return sortOrdersAwaitingFirst(
      orders.filter((o) => {
        if (stFilter === 'open') {
          if (o.status === PAID_STATUS || o.status === 'Đã hủy') return false;
        } else if (stFilter === 'has_remaining') {
          if (o.status === 'Đã hủy' || o.status === 'Chờ xác nhận' || o.status === PAID_STATUS || o.remainingAmount <= 0) {
            return false;
          }
        } else if (stFilter === 'unpaid') {
          if (!isUnpaidOrder(o)) return false;
        } else if (stFilter !== 'all') {
          if (SHOW_ORDER_ENTRY && stFilter === 'Đã đặt cọc' && isUnpaidOrder(o)) return false;
          if (o.status !== stFilter) return false;
        }

        const ch = getEffectiveChannel(o);
        if (chFilter !== 'all' && ch !== chFilter) return false;

        const kolCode = String(o.kolCode || '').trim().toUpperCase();
        if (kolFilter === '__has_kol__' && !kolCode) return false;
        if (kolFilter === '__no_kol__' && kolCode) return false;
        if (kolFilter !== 'all' && kolFilter !== '__has_kol__' && kolFilter !== '__no_kol__' && kolCode !== kolFilter) {
          return false;
        }

        const commSt = String(o.commissionStatus || '').trim();
        if (commFilter !== 'all' && commSt !== commFilter) return false;

        if (!qRaw) return true;
        const ext = extractExternalReceipt(o);
        const itemsText = (o.items || []).map((it) => `${it.code} ${it.name} ${it.color} ${it.size} ${it.note}`).join(' ');
        const hay = normVn(
          `${o.orderId} ${o.draftId || ''} ${ext.code} ${ch} ${kolCode} ${o.kolSource || ''} ${commSt} ${o.cancelReason || ''} ${o.customerCode} ${o.name} ${o.phone} ${o.email} ${o.address} ${o.itemsSummary} ${itemsText} ${o.depositMethod} ${o.depositNote} ${o.status}`,
        );
        if (hay.includes(qNorm)) return true;
        if (
          qDigits.length >= 3 &&
          (o.phoneNorm.includes(qDigits) ||
            onlyDigits(o.orderId).includes(qDigits) ||
            onlyDigits(ext.code).includes(qDigits) ||
            onlyDigits(o.draftId || '').includes(qDigits))
        ) {
          return true;
        }
        const tokens = qNorm.split(/\s+/).filter(Boolean);
        return tokens.length > 1 && tokens.every((t) => hay.includes(t));
      }),
    );
  }

  function closeCompleteModal() {
    activeCompleteOrder = null;
    completeModal?.classList.add('hidden');
    completeModal?.classList.remove('flex');
    if (completeErr) {
      completeErr.textContent = '';
      completeErr.classList.add('hidden');
    }
    if (!activeCancelOrder) document.body.style.overflow = '';
  }

  function openCompleteModal(o: OrderRecord) {
    activeCompleteOrder = o;
    const ch = getEffectiveChannel(o);
    if (completeMeta) {
      completeMeta.textContent = `${o.orderId} • ${ch} • ${o.name}${o.phone ? ` (${o.phone})` : ''}`;
    }
    const existingNet = parseMoneyNullable(o.netAmount);
    const defaultNum = existingNet !== null ? existingNet : o.totalAmount > 0 ? o.totalAmount : null;
    if (completeNetInput) {
      completeNetInput.value = defaultNum !== null ? defaultNum.toLocaleString('vi-VN') : '';
    }
    if (completeHint) {
      completeHint.textContent =
        o.totalAmount > 0
          ? `Đã điền sẵn tiền đơn ${formatVndOrder(o.totalAmount)}. Sửa lại nếu có giảm giá, rồi bấm 1 chạm để chốt.`
          : 'Đơn đặt Web chưa có giá — nhập đúng số tiền khách thanh toán sau giảm giá (không gồm ship).';
    }
    if (completePerkBox && completePerkTitle && completePerkList) {
      const kolCode = String(o.kolCode || '').trim();
      if (kolCode) {
        const p = getPerkRules(o);
        completePerkTitle.textContent = `💡 Nhắc cộng dồn ưu đãi (đơn có KOL ${kolCode}):`;
        const lines = [
          `• KOL + voucher khảo sát: <strong class="text-ink">${esc(p.withSurvey)}</strong>`,
          `• KOL + quà sinh nhật: <strong class="text-ink">${esc(p.withBirthday)}</strong>`,
          `• KOL + Flash Sale: <strong class="text-ink">${esc(p.withFlashSale)}</strong>`,
          `• KOL + quà tặng tay: <strong class="text-ink">${esc(p.withGift)}</strong>`,
          `• Khi không cộng dồn: <strong class="text-ink">${esc(p.pick)}</strong>`,
        ];
        if (p.maxPercent > 0) {
          lines.push(`• Tổng giảm tối đa: <strong class="text-amber-300">${esc(p.maxPercent)}%</strong>`);
        }
        completePerkList.innerHTML = lines.map((l) => `<li>${l}</li>`).join('');
        completePerkBox.classList.remove('hidden');
      } else {
        completePerkBox.classList.add('hidden');
      }
    }
    if (completeErr) {
      completeErr.textContent = '';
      completeErr.classList.add('hidden');
    }
    completeModal?.classList.remove('hidden');
    completeModal?.classList.add('flex');
    document.body.style.overflow = 'hidden';
    window.setTimeout(() => {
      completeNetInput?.focus();
      completeNetInput?.select();
    }, 30);
  }

  function closeCancelModal() {
    activeCancelOrder = null;
    cancelModal?.classList.add('hidden');
    cancelModal?.classList.remove('flex');
    if (cancelErr) {
      cancelErr.textContent = '';
      cancelErr.classList.add('hidden');
    }
    if (!activeCompleteOrder) document.body.style.overflow = '';
  }

  function syncCancelChipHighlight() {
    if (!cancelChips || !cancelReasonInput) return;
    const cur = cancelReasonInput.value.trim();
    cancelChips.querySelectorAll<HTMLButtonElement>('[data-ord-reason]').forEach((btn) => {
      const active = btn.dataset.ordReason === cur;
      btn.className = `cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
        active
          ? 'border-rose-400 bg-rose-500/25 text-rose-200 font-bold'
          : 'border-rule bg-paper text-ink hover:border-rose-400/60'
      }`;
    });
  }

  function openCancelModal(o: OrderRecord) {
    activeCancelOrder = o;
    const isCompleted = o.status === PAID_STATUS;
    if (cancelTitle) {
      cancelTitle.textContent = isCompleted ? '↩️ Trả hàng / Hủy đơn đã giao' : '❌ Hủy đơn hàng';
    }
    if (cancelMeta) {
      cancelMeta.textContent = `${o.orderId} • ${o.name}${o.phone ? ` (${o.phone})` : ''}`;
    }
    if (cancelPaidWarn) {
      if (o.commissionStatus === 'Đã trả' && o.kolCode) {
        cancelPaidWarn.textContent = `⚠️ Hoa hồng đơn này đã trả cho KOL ${o.kolCode}. Khi hủy/trả hàng, máy sẽ tự chuyển hoa hồng sang "Cần trừ lại" ở kỳ thanh toán sau (không xóa đơn).`;
        cancelPaidWarn.classList.remove('hidden');
      } else {
        cancelPaidWarn.textContent = '';
        cancelPaidWarn.classList.add('hidden');
      }
    }
    const reasons = getCancelReasons();
    const defaultReason =
      isCompleted && reasons.includes('Trả hàng') ? 'Trả hàng' : reasons[0] || 'Khách đổi ý';
    if (cancelReasonInput) cancelReasonInput.value = defaultReason;
    if (cancelChips) {
      cancelChips.innerHTML = reasons
        .map((r) => `<button type="button" data-ord-reason="${esc(r)}">${esc(r)}</button>`)
        .join('');
      cancelChips.querySelectorAll<HTMLButtonElement>('[data-ord-reason]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (cancelReasonInput) cancelReasonInput.value = btn.dataset.ordReason || '';
          syncCancelChipHighlight();
        });
      });
      syncCancelChipHighlight();
    }
    if (cancelErr) {
      cancelErr.textContent = '';
      cancelErr.classList.add('hidden');
    }
    cancelModal?.classList.remove('hidden');
    cancelModal?.classList.add('flex');
    document.body.style.overflow = 'hidden';
  }

  function renderKpisAndTable() {
    syncKolFilterOptions();
    filterResetBtn?.classList.toggle('hidden', !hasActiveFilter());

    const st = computeLocalStats(orders);
    const awaitingCount = st.awaitingCount || 0;
    const openCount = orders.filter((o) => o.status !== PAID_STATUS && o.status !== 'Đã hủy').length;

    let completedNetTotal = 0;
    let commPendingTotal = 0;
    let commApprovedTotal = 0;
    for (const o of orders) {
      if (o.status === PAID_STATUS) {
        completedNetTotal += getEffectiveNet(o) || 0;
      }
      const cAmt = parseMoneyNullable(o.commission) || 0;
      if (o.commissionStatus === 'Tạm tính') commPendingTotal += cAmt;
      else if (o.commissionStatus === 'Đã duyệt') commApprovedTotal += cAmt;
    }

    const setTxt = (id: string, v: string) => {
      const el = $(id);
      if (el) el.textContent = v;
    };

    if (SHOW_ORDER_ENTRY) {
      setTxt('ord-kpi-active', String(st.activeCount));
      setTxt(
        'ord-kpi-completed',
        `Hoàn thành: ${st.completedCount}${awaitingCount ? ` • Chờ xác nhận: ${awaitingCount}` : ''}${st.cancelledCount ? ` • Đã hủy: ${st.cancelledCount}` : ''}`,
      );
      setTxt('ord-kpi-pending', String(st.pendingBalanceCount));
      setTxt('ord-kpi-deposited', formatVndOrder(st.totalDeposited));
      setTxt('ord-kpi-total-val', `Tổng giá trị: ${formatVndOrder(st.totalValue)}`);
      setTxt('ord-kpi-remaining', formatVndOrder(st.totalRemaining));
    } else {
      setTxt('ord-kpi-awaiting', String(awaitingCount));
      setTxt('ord-kpi-open', `Đơn đang mở: ${openCount}`);
      setTxt('ord-kpi-completed-num', String(st.completedCount));
      setTxt('ord-kpi-completed', `Tổng: ${orders.length} đơn${st.cancelledCount ? ` • Đã hủy: ${st.cancelledCount}` : ''}`);
      setTxt('ord-kpi-net', formatVndOrder(completedNetTotal));
      setTxt('ord-kpi-total-val', st.totalValue > 0 ? `Tổng giá trị đơn: ${formatVndOrder(st.totalValue)}` : 'KiotViet quầy xem ở máy KV');
      setTxt('ord-kpi-kol-comm', formatVndOrder(commPendingTotal + commApprovedTotal));
      setTxt(
        'ord-kpi-kol-sub',
        `Tạm tính: ${formatVndOrder(commPendingTotal)} • Đã duyệt: ${formatVndOrder(commApprovedTotal)}`,
      );
    }

    if (awaitingBadgeEl) {
      awaitingBadgeEl.textContent = `🔔 ${awaitingCount} chờ xác nhận`;
      awaitingBadgeEl.classList.toggle('hidden', awaitingCount === 0);
    }

    const tabBadge = $('adm-tab-orders-count');
    if (tabBadge) {
      const badgeNum = SHOW_ORDER_ENTRY
        ? st.pendingBalanceCount > 0
          ? st.pendingBalanceCount
          : st.activeCount
        : awaitingCount;
      tabBadge.textContent = String(badgeNum);
      tabBadge.title = `${orders.length} đơn hàng • ${awaitingCount} chờ xác nhận`;
    }

    const filtered = getFilteredOrders();
    if (listCountEl) listCountEl.textContent = `${filtered.length}/${orders.length} đơn`;
    if (!tableBodyEl) return;

    if (filtered.length === 0) {
      tableBodyEl.innerHTML = hasActiveFilter()
        ? '<tr><td colspan="6" class="px-4 py-8 text-center text-muted">Không có đơn hàng nào khớp bộ lọc hiện tại. Bấm “Xóa lọc” để xem lại tất cả.</td></tr>'
        : SHOW_ORDER_ENTRY
          ? '<tr><td colspan="6" class="px-4 py-8 text-center text-muted">Chưa có đơn đặt hàng nào. Bấm “Lên đơn mới” để lên bảng nhập phía trên!</td></tr>'
          : '<tr><td colspan="6" class="px-4 py-8 text-center text-muted">Chưa có đơn Web, hóa đơn KOL hay đơn sàn nào. Đơn bán lẻ tại quầy không có KOL tính trên KiotViet.</td></tr>';
      return;
    }

    tableBodyEl.innerHTML = filtered
      .map((o) => {
        const ch = getEffectiveChannel(o);
        const ext = extractExternalReceipt(o);
        const extBadge =
          ext.kind === 'kiot'
            ? `<div class="inline-flex items-center rounded-md border border-indigo-400/50 bg-indigo-500/15 px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-indigo-200">🧾 HĐ KV: ${esc(ext.code)}</div>`
            : ext.kind === 'shopee'
              ? `<div class="inline-flex items-center rounded-md border border-orange-400/50 bg-orange-500/12 px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-orange-200">🛒 ${esc(ext.code)}</div>`
              : ext.kind === 'tiktok'
                ? `<div class="inline-flex items-center rounded-md border border-pink-400/50 bg-pink-500/12 px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-pink-200">🎵 ${esc(ext.code)}</div>`
                : '';

        const itemsHtml =
          Array.isArray(o.items) && o.items.length > 0
            ? o.items
                .map(
                  (it) => `<div class="rounded-lg border border-rule/60 bg-paper/70 px-2 py-1 text-[11px]">
                    <span class="font-mono font-bold text-accent">${esc(it.code || 'SP')}</span>
                    ${it.name ? ` <span class="text-ink">${esc(it.name)}</span>` : ''}
                    <span class="text-muted">${[it.color ? `Màu: ${it.color}` : '', it.size ? `Size: ${it.size}` : '', `SL: ${it.qty}`].filter(Boolean).join(' • ')}</span>
                    ${it.unitPrice > 0 ? ` <span class="font-mono font-semibold text-ink">= ${esc(formatVndOrder(it.lineTotal))}</span>` : ''}
                    ${it.note ? `<div class="text-[10px] text-amber-300/90">📝 ${esc(it.note)}</div>` : ''}
                  </div>`,
                )
                .join('')
            : `<div class="text-[11px] text-ink">${esc(o.itemsSummary || '—')}</div>`;

        const isAwaiting = o.status === 'Chờ xác nhận';
        const isMaking = o.status === 'Đang thiết kế / In';
        const isCompleted = o.status === PAID_STATUS;
        const isCancelled = o.status === 'Đã hủy';
        const canComplete = !isCompleted && !isCancelled;
        const hasCustomerContact = Boolean(o.customerCode || o.phone || o.email);
        const canDelete = !o.commissionStatus;

        const dueLabel = o.dueDate
          ? `<div class="text-[10.5px] text-sky-300">📅 Hẹn: ${esc(o.dueDate.includes('-') ? o.dueDate.split('-').reverse().join('/') : o.dueDate)}</div>`
          : '';

        const netVal = getEffectiveNet(o);
        const moneyCellHtml = SHOW_ORDER_ENTRY
          ? `<div class="text-[11px] text-muted">Tổng: <strong class="text-ink">${esc(formatVndOrder(o.totalAmount))}</strong></div>
             <div class="text-[11px] text-emerald-300">${o.remainingAmount > 0 || isCancelled ? 'Đã cọc' : 'Đã trả'}: <strong>${esc(formatVndOrder(isCompleted ? o.totalAmount : o.depositAmount))}</strong></div>
             ${netVal !== null ? `<div class="text-[11px] text-sky-300">Thực thu: <strong>${esc(formatVndOrder(netVal))}</strong></div>` : ''}
             <div class="text-xs font-extrabold ${o.remainingAmount > 0 ? 'text-amber-300' : 'text-emerald-400'}">
               ${o.remainingAmount > 0 ? `Còn thu: ${esc(formatVndOrder(o.remainingAmount))}` : isCancelled ? 'Đã hủy' : '✅ Đã thu đủ (0đ)'}
             </div>`
          : `${
              netVal !== null
                ? `<div class="text-xs font-extrabold text-emerald-300">Thực thu: ${esc(formatVndOrder(netVal))}</div>`
                : isCancelled
                  ? '<div class="text-[11px] font-semibold text-red-300">Đã hủy</div>'
                  : '<div class="text-[11px] text-muted">Chưa chốt Thực thu</div>'
            }
             ${
               o.totalAmount > 0 && (netVal === null || netVal !== o.totalAmount)
                 ? `<div class="text-[11px] text-muted">Tiền đơn: <strong class="text-ink">${esc(formatVndOrder(o.totalAmount))}</strong></div>`
                 : o.totalAmount === 0 && !isCompleted && !isCancelled
                   ? '<div class="text-[10.5px] text-muted/80">Báo giá qua Zalo</div>'
                   : ''
             }
             ${
               !isCompleted && !isCancelled && o.depositAmount > 0
                 ? `<div class="text-[10.5px] text-amber-300/90">Cũ: đã thu ${esc(formatVndOrder(o.depositAmount))}</div>`
                 : ''
             }`;

        const commVal = parseMoneyNullable(o.commission);
        const kolBlockHtml = o.kolCode
          ? `<div class="rounded-lg border border-amber-400/35 bg-amber-400/8 px-2 py-1.5 space-y-1">
               <div class="flex flex-wrap items-center gap-1.5">
                 <span class="font-mono text-[11px] font-extrabold text-amber-300">🤝 ${esc(o.kolCode)}</span>
                 ${commStatusPillHtml(o.commissionStatus || '')}
               </div>
               ${commVal !== null ? `<div class="font-mono text-[11px] font-bold text-ink">HH: ${esc(formatVndOrder(commVal))}${o.payPeriod ? ` <span class="font-normal text-muted">(${esc(o.payPeriod)})</span>` : ''}</div>` : ''}
               ${o.kolSource ? `<div class="text-[10px] text-muted">${esc(o.kolSource)}</div>` : ''}
             </div>`
          : '';

        const cancelNoteHtml =
          isCancelled && o.cancelReason
            ? `<div class="text-[11px] font-semibold text-rose-300">❌ Lý do: ${esc(o.cancelReason)}</div>`
            : '';

        const emailBadge =
          SHOW_ORDER_ENTRY || o.emailStatus
            ? o.emailStatus
              ? `<div class="text-[10.5px] ${o.emailStatus.includes('Đã gửi') ? 'text-emerald-300' : o.emailStatus.includes('Lỗi') ? 'text-rose-300' : 'text-muted'}">✉️ ${esc(o.emailStatus)}</div>`
              : o.email
                ? '<div class="text-[10.5px] text-muted">✉️ Chưa gửi xác nhận</div>'
                : ''
            : '';

        return `
        <tr class="hover:bg-paper/50 align-top ${isAwaiting ? 'bg-orange-500/6' : ''}">
          <td class="px-3 py-2.5 whitespace-nowrap space-y-1">
            <div class="font-mono font-bold text-sky-300">${esc(o.orderId)}</div>
            <div class="flex flex-wrap items-center gap-1">${channelBadgeHtml(ch)}</div>
            ${extBadge}
            <div>${statusPillHtml(o)}</div>
            <div class="text-[10px] text-muted">${esc(o.createdAt)}</div>
            ${dueLabel}
          </td>
          <td class="px-3 py-2.5 space-y-0.5">
            <div class="font-semibold text-ink">${esc(o.name)}</div>
            ${o.customerCode ? `<div class="font-mono text-[10.5px] font-bold text-accent">🪪 ${esc(o.customerCode)}</div>` : ''}
            ${o.phone ? `<div class="font-mono text-[11px] text-amber-300">${esc(o.phone)}</div>` : ''}
            ${o.email ? `<div class="text-[11px] text-muted break-all">${esc(o.email)}</div>` : ''}
            ${o.address ? `<div class="text-[10px] text-muted">📍 ${esc(o.address)}</div>` : ''}
          </td>
          <td class="px-3 py-2.5 max-w-[280px] space-y-1">${itemsHtml}</td>
          <td class="px-3 py-2.5 whitespace-nowrap font-mono space-y-0.5">${moneyCellHtml}</td>
          <td class="px-3 py-2.5 max-w-[250px] space-y-1.5">
            ${kolBlockHtml}
            ${cancelNoteHtml}
            ${o.depositNote ? `<div class="text-[11px] text-muted whitespace-pre-line">${esc(o.depositNote)}</div>` : ''}
            ${emailBadge}
          </td>
          <td class="px-3 py-2.5 text-right whitespace-nowrap">
            <div class="flex flex-col items-end gap-1">
              <div class="flex flex-wrap justify-end gap-1">
                ${
                  isAwaiting
                    ? `<button type="button" data-ord-confirm="${esc(o.orderId)}" data-ord-row="${o.rowIndex}" title="Nhận đơn và chuyển sang Đang thiết kế / In" class="cursor-pointer rounded-lg border border-sky-400/60 bg-sky-500/18 px-2 py-1 text-[10.5px] font-bold text-sky-200 hover:bg-sky-500/30">👍 Nhận đơn</button>`
                    : ''
                }
                ${
                  isMaking
                    ? `<button type="button" data-ord-ready="${esc(o.orderId)}" data-ord-row="${o.rowIndex}" title="Chuyển sang Đã xong — Chờ giao" class="cursor-pointer rounded-lg border border-purple-400/55 bg-purple-500/15 px-2 py-1 text-[10.5px] font-semibold text-purple-200 hover:bg-purple-500/25">📦 Chờ giao</button>`
                    : ''
                }
                ${
                  canComplete
                    ? `<button type="button" data-ord-paid="${esc(o.orderId)}" data-ord-row="${o.rowIndex}" title="Mở hộp nhập Thực thu & chốt Đã thanh toán đủ & Giao" class="cursor-pointer rounded-lg border border-emerald-500/55 bg-emerald-500/18 px-2 py-1 text-[10.5px] font-extrabold text-emerald-300 hover:bg-emerald-500/30">✅ Chốt xong</button>`
                    : ''
                }
                ${
                  SHOW_ORDER_ENTRY && o.email
                    ? `<button type="button" data-ord-mail="${esc(o.orderId)}" data-ord-row="${o.rowIndex}" title="Gửi lại Email xác nhận đặt cọc cho ${esc(o.email)}" class="cursor-pointer rounded-lg border border-sky-400/50 bg-sky-500/12 px-2 py-1 text-[10.5px] font-semibold text-sky-300 hover:bg-sky-500/25">📧 Gửi Email</button>`
                    : ''
                }
              </div>
              <div class="flex flex-wrap justify-end gap-1">
                ${SHOW_ORDER_ENTRY ? `<button type="button" data-ord-edit="${esc(o.orderId)}" class="cursor-pointer rounded-lg border border-rule bg-paper px-2 py-1 text-[10.5px] text-ink hover:border-accent">✏️ Sửa</button>` : ''}
                ${
                  hasCustomerContact
                    ? `<button type="button" data-ord-jump-cust="${esc(o.orderId)}" title="Mở hồ sơ khách này ở bảng nhập phía trên" class="cursor-pointer rounded-lg border border-purple-400/45 bg-purple-500/12 px-2 py-1 text-[10.5px] font-semibold text-purple-200 hover:bg-purple-500/25">👤 Hồ sơ KH</button>`
                    : ''
                }
                ${
                  !isCancelled
                    ? `<button type="button" data-ord-cancel="${esc(o.orderId)}" class="cursor-pointer rounded-lg border border-rose-500/45 bg-rose-500/12 px-2 py-1 text-[10.5px] font-semibold text-rose-300 hover:bg-rose-500/25">${isCompleted ? '↩️ Trả hàng' : '❌ Hủy'}</button>`
                    : ''
                }
                ${
                  canDelete
                    ? `<button type="button" data-ord-del="${esc(o.orderId)}" data-ord-row="${o.rowIndex}" title="Xóa vĩnh viễn đơn (chỉ đơn chưa có hoa hồng)" class="cursor-pointer rounded-lg border border-red-500/40 bg-red-500/10 px-2 py-1 text-[10.5px] text-red-400 hover:bg-red-500/20">🗑️</button>`
                    : ''
                }
              </div>
            </div>
          </td>
        </tr>
      `;
      })
      .join('');

    tableBodyEl.querySelectorAll<HTMLButtonElement>('[data-ord-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const found = orders.find((x) => x.orderId === btn.dataset.ordEdit);
        if (found) deps.onEditOrder(found);
      });
    });

    tableBodyEl.querySelectorAll<HTMLButtonElement>('[data-ord-jump-cust]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const found = orders.find((x) => x.orderId === btn.dataset.ordJumpCust);
        if (found) deps.onOpenCustomer(found);
      });
    });

    tableBodyEl.querySelectorAll<HTMLButtonElement>('[data-ord-confirm]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const orderId = btn.dataset.ordConfirm || '';
        const rowIndex = Number(btn.dataset.ordRow || '0');
        btn.disabled = true;
        try {
          const res = await deps.apiPost({
            action: 'adminUpdateOrderStatus',
            data: { orderId, rowIndex, status: 'Đang thiết kế / In' },
          });
          deps.onOrderChanged(orderId, 'Đang thiết kế / In');
          applyServerResponse(res, orderId);
          deps.toast(`👍 Đã nhận đơn ${orderId} — Đang thiết kế / In`);
        } catch (err: any) {
          await reportOrderError(err, 'Không cập nhật được trạng thái đơn');
          btn.disabled = false;
        }
      });
    });

    tableBodyEl.querySelectorAll<HTMLButtonElement>('[data-ord-ready]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const orderId = btn.dataset.ordReady || '';
        const rowIndex = Number(btn.dataset.ordRow || '0');
        btn.disabled = true;
        try {
          const res = await deps.apiPost({
            action: 'adminUpdateOrderStatus',
            data: { orderId, rowIndex, status: 'Đã xong — Chờ giao' },
          });
          deps.onOrderChanged(orderId, 'Đã xong — Chờ giao');
          applyServerResponse(res, orderId);
          deps.toast(`📦 Đơn ${orderId} — Đã xong, chờ giao`);
        } catch (err: any) {
          await reportOrderError(err, 'Không cập nhật được trạng thái đơn');
          btn.disabled = false;
        }
      });
    });

    tableBodyEl.querySelectorAll<HTMLButtonElement>('[data-ord-paid]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const found = orders.find((x) => x.orderId === btn.dataset.ordPaid);
        if (found) openCompleteModal(found);
      });
    });

    tableBodyEl.querySelectorAll<HTMLButtonElement>('[data-ord-cancel]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const found = orders.find((x) => x.orderId === btn.dataset.ordCancel);
        if (found) openCancelModal(found);
      });
    });

    tableBodyEl.querySelectorAll<HTMLButtonElement>('[data-ord-mail]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const orderId = btn.dataset.ordMail || '';
        const rowIndex = Number(btn.dataset.ordRow || '0');
        const ord = orders.find((x) => x.orderId === orderId);
        if (!ord || !ord.email) return;
        if (!confirm(`Gửi Email xác nhận đặt cọc đơn ${orderId} tới ${ord.email}?`)) return;
        btn.disabled = true;
        const orig = btn.textContent;
        btn.textContent = '⏳ Đang gửi...';
        try {
          const res = await deps.apiPost({
            action: 'adminSendOrderEmail',
            data: { orderId, rowIndex },
          });
          applyServerResponse(res);
          deps.toast(`📧 Đã gửi Email xác nhận đơn ${orderId} tới ${ord.email} (${res.detail || res.provider || 'OK'})!`);
        } catch (err: any) {
          await reportOrderError(err, 'Không gửi được Email');
          btn.disabled = false;
          btn.textContent = orig;
        }
      });
    });

    tableBodyEl.querySelectorAll<HTMLButtonElement>('[data-ord-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const orderId = btn.dataset.ordDel || '';
        const rowIndex = Number(btn.dataset.ordRow || '0');
        if (!confirm(`Xóa vĩnh viễn đơn đặt hàng ${orderId} khỏi Google Sheet?`)) return;
        btn.disabled = true;
        try {
          const res = await deps.apiPost({
            action: 'adminDeleteOrder',
            data: { orderId, rowIndex },
          });
          moneyByOrderId.delete(orderId);
          draftIdByOrderId.delete(orderId);
          applyServerResponse(res);
          deps.onOrderChanged(orderId, null);
          deps.toast(`🗑️ Đã xóa đơn ${orderId}`);
        } catch (err: any) {
          await reportOrderError(err, 'Không xóa được đơn');
          btn.disabled = false;
        }
      });
    });
  }

  function applyServerResponse(res: any, updatedOrderId?: string) {
    if (updatedOrderId && res?.orderMoney) {
      rememberMoney(updatedOrderId, res.orderMoney);
    }
    if (Array.isArray(res?.orders)) {
      orders = mergeKnownMeta(res.orders);
    }
    stats = res?.orderStats || computeLocalStats(orders);
    deps.onOrdersSynced({
      orders,
      orderStats: stats,
      survey: res?.survey,
      customerProfiles: res?.customerProfiles,
    });
    renderKpisAndTable();
    if (Array.isArray(res?.warnings) && res.warnings.length > 0) {
      deps.toast(`⚠️ ${res.warnings.join(' • ')}`);
    }
  }

  async function refreshOrdersList(silent = true) {
    if (fetchingOrdersList) return;
    fetchingOrdersList = true;
    if (refreshBtn && !silent) refreshBtn.disabled = true;
    try {
      const res = await deps.apiPost({ action: 'ordersList', data: { limit: 500 } });
      if (res?.ok && Array.isArray(res.orders)) {
        moneyLoaded = true;
        lastOrdersListAt = Date.now();
        orders = mergeKnownMeta(res.orders);
        stats = computeLocalStats(orders);
        renderKpisAndTable();
        if (!silent) deps.toast(`🔄 Đã cập nhật ${orders.length} đơn hàng mới nhất`);
      }
    } catch (err: any) {
      if (!silent) deps.toast(`⚠️ ${err?.message || 'Chưa tải được danh sách đơn'}`);
    } finally {
      fetchingOrdersList = false;
      if (refreshBtn) refreshBtn.disabled = false;
    }
  }

  function isOrdersTabVisible(): boolean {
    if (document.visibilityState !== 'visible') return false;
    const dash = document.getElementById('admin-dashboard');
    if (dash && dash.classList.contains('hidden')) return false;
    const panel = sectionEl?.closest<HTMLElement>('[data-adm-panel]');
    if (panel && panel.classList.contains('hidden')) return false;
    return true;
  }

  function syncAutoRefreshTimer() {
    const mins = getRefreshMinutes();
    if (autoRefreshNoteEl) {
      autoRefreshNoteEl.textContent = mins > 0 ? `• Tự tải ${mins}p` : '';
    }
    if (mins === lastTimerMinutes) return;
    lastTimerMinutes = mins;
    if (refreshTimer !== null) {
      window.clearInterval(refreshTimer);
      refreshTimer = null;
    }
    if (mins <= 0) return;
    refreshTimer = window.setInterval(() => {
      const liveMins = getRefreshMinutes();
      if (liveMins !== lastTimerMinutes) {
        syncAutoRefreshTimer();
        return;
      }
      if (!isOrdersTabVisible()) return;
      if (activeCompleteOrder || activeCancelOrder) return;
      void refreshOrdersList(true);
    }, mins * 60 * 1000);
  }

  // Modal Thực thu: 1 click xong, không hỏi lại
  completeNetInput?.addEventListener('input', () => {
    const raw = onlyDigits(completeNetInput.value).slice(0, 9);
    completeNetInput.value = raw ? Number(raw).toLocaleString('vi-VN') : '';
    if (completeErr) {
      completeErr.textContent = '';
      completeErr.classList.add('hidden');
    }
  });

  completeForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!activeCompleteOrder || !completeNetInput || !completeSubmit) return;
    const rawStr = completeNetInput.value.trim();
    const rawDigits = onlyDigits(rawStr);
    if (!rawStr || !rawDigits) {
      if (completeErr) {
        completeErr.textContent = 'Vui lòng nhập số tiền Thực thu khách đã thanh toán.';
        completeErr.classList.remove('hidden');
      }
      completeNetInput.focus();
      return;
    }
    const netAmount = Number(rawDigits);
    const ord = activeCompleteOrder;
    completeSubmit.disabled = true;
    try {
      const res = await deps.apiPost({
        action: 'adminUpdateOrderStatus',
        data: {
          orderId: ord.orderId,
          rowIndex: ord.rowIndex,
          status: PAID_STATUS,
          netAmount,
        },
      });
      deps.onOrderChanged(ord.orderId, PAID_STATUS);
      closeCompleteModal();
      applyServerResponse(res, ord.orderId);
      const m = res?.orderMoney;
      const commNote =
        m && m.kolCode
          ? ` • HH ${m.kolCode}: ${formatVndOrder(m.commission || 0)} (${m.commissionStatus || 'Đã tính'})`
          : '';
      deps.toast(`✅ Đã chốt đơn ${ord.orderId} • Thực thu ${formatVndOrder(netAmount)}${commNote}`);
    } catch (err: any) {
      if (completeErr) {
        completeErr.textContent = err?.message || 'Không chốt được đơn, vui lòng thử lại.';
        completeErr.classList.remove('hidden');
      }
      if (err?.conflict) {
        closeCompleteModal();
        await deps.onStale();
      }
    } finally {
      completeSubmit.disabled = false;
    }
  });

  cancelReasonInput?.addEventListener('input', syncCancelChipHighlight);
  cancelForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!activeCancelOrder || !cancelReasonInput || !cancelSubmit) return;
    const reason = cancelReasonInput.value.trim();
    if (!reason) {
      if (cancelErr) {
        cancelErr.textContent = 'Vui lòng chọn hoặc nhập lý do hủy đơn.';
        cancelErr.classList.remove('hidden');
      }
      cancelReasonInput.focus();
      return;
    }
    const ord = activeCancelOrder;
    cancelSubmit.disabled = true;
    try {
      const res = await deps.apiPost({
        action: 'adminUpdateOrderStatus',
        data: {
          orderId: ord.orderId,
          rowIndex: ord.rowIndex,
          status: 'Đã hủy',
          cancelReason: reason,
        },
      });
      deps.onOrderChanged(ord.orderId, 'Đã hủy');
      closeCancelModal();
      applyServerResponse(res, ord.orderId);
      deps.toast(`❌ Đã hủy đơn ${ord.orderId} (${reason})`);
    } catch (err: any) {
      if (cancelErr) {
        cancelErr.textContent = err?.message || 'Không hủy được đơn, vui lòng thử lại.';
        cancelErr.classList.remove('hidden');
      }
      if (err?.conflict) {
        closeCancelModal();
        await deps.onStale();
      }
    } finally {
      cancelSubmit.disabled = false;
    }
  });

  $('ord-complete-cancel')?.addEventListener('click', closeCompleteModal);
  $('ord-complete-close-x')?.addEventListener('click', closeCompleteModal);
  completeModal?.addEventListener('click', (e) => {
    if (e.target === completeModal) closeCompleteModal();
  });
  $('ord-cancel-close')?.addEventListener('click', closeCancelModal);
  $('ord-cancel-close-x')?.addEventListener('click', closeCancelModal);
  cancelModal?.addEventListener('click', (e) => {
    if (e.target === cancelModal) closeCancelModal();
  });
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    if (activeCompleteOrder) closeCompleteModal();
    else if (activeCancelOrder) closeCancelModal();
  };
  document.addEventListener('keydown', onKeyDown);

  const onCrmTabOpened = () => {
    syncAutoRefreshTimer();
    if (!moneyLoaded || Date.now() - lastOrdersListAt > 20_000) {
      void refreshOrdersList(true);
    }
  };
  window.addEventListener('itsme:crm-tab-opened', onCrmTabOpened);

  const panelHost = sectionEl?.closest<HTMLElement>('[data-adm-panel]') || null;
  let wasPanelOpen = Boolean(panelHost && !panelHost.classList.contains('hidden'));
  const panelObserver = panelHost
    ? new MutationObserver(() => {
        const isOpen = !panelHost.classList.contains('hidden');
        if (isOpen && !wasPanelOpen) onCrmTabOpened();
        wasPanelOpen = isOpen;
      })
    : null;
  if (panelObserver && panelHost) {
    panelObserver.observe(panelHost, { attributes: true, attributeFilter: ['class'] });
  }

  document.addEventListener(
    'astro:before-swap',
    () => {
      if (refreshTimer !== null) {
        window.clearInterval(refreshTimer);
        refreshTimer = null;
      }
      panelObserver?.disconnect();
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('itsme:crm-tab-opened', onCrmTabOpened);
      closeCompleteModal();
      closeCancelModal();
      completeModal?.remove();
      cancelModal?.remove();
    },
    { once: true },
  );

  // Event bindings
  $('ord-new-btn')?.addEventListener('click', () => deps.onNewOrder());
  $('ord-open-email-tpl-btn')?.addEventListener('click', () => deps.onOpenEmailTemplate());
  refreshBtn?.addEventListener('click', () => void refreshOrdersList(false));
  searchInput?.addEventListener('input', renderKpisAndTable);
  filterStatusEl?.addEventListener('change', renderKpisAndTable);
  filterChannelEl?.addEventListener('change', renderKpisAndTable);
  filterKolEl?.addEventListener('change', renderKpisAndTable);
  filterCommEl?.addEventListener('change', renderKpisAndTable);
  filterResetBtn?.addEventListener('click', () => {
    if (searchInput) searchInput.value = '';
    if (filterStatusEl) filterStatusEl.value = 'all';
    if (filterChannelEl) filterChannelEl.value = 'all';
    if (filterKolEl) filterKolEl.value = 'all';
    if (filterCommEl) filterCommEl.value = 'all';
    renderKpisAndTable();
  });

  exportCsvBtn?.addEventListener('click', () => {
    const list = getFilteredOrders();
    const headers = [
      'MaDon',
      'Kenh',
      'SoHD_KiotViet',
      'NgayTao',
      'MaKH',
      'KhachHang',
      'SDT',
      'Email',
      'DiaChi',
      'SanPham',
      'TongTien',
      'ThucThu',
      'DaDatCoc',
      'ConThanhToan',
      'TrangThai',
      'MaKOL',
      'HoaHong',
      'TrangThaiHH',
      'LyDoHuy',
      'GhiChu',
      'NgayHen',
      'TrangThaiEmail',
    ];
    const rows = list.map((o) => {
      const ext = extractExternalReceipt(o);
      const net = getEffectiveNet(o);
      const comm = parseMoneyNullable(o.commission);
      return [
        o.orderId,
        getEffectiveChannel(o),
        ext.code,
        o.createdAt,
        o.customerCode,
        o.name,
        o.phone,
        o.email,
        o.address,
        o.itemsSummary,
        o.totalAmount,
        net === null ? '' : net,
        o.depositAmount,
        o.remainingAmount,
        o.status,
        o.kolCode || '',
        comm === null ? '' : comm,
        o.commissionStatus || '',
        o.cancelReason || '',
        o.depositNote,
        o.dueDate,
        o.emailStatus,
      ]
        .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`)
        .join(',');
    });
    const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `ITSME-Orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  });

  syncAutoRefreshTimer();

  return {
    render(nextOrders?: OrderRecord[], nextStats?: OrderStats | null) {
      if (Array.isArray(nextOrders)) orders = mergeKnownMeta(nextOrders);
      stats = nextStats || computeLocalStats(orders);
      syncAutoRefreshTimer();
      renderKpisAndTable();
      if (!moneyLoaded && orders.length >= 0) {
        void refreshOrdersList(true);
      }
    },
    getOrders() {
      return orders;
    },
  };
}
