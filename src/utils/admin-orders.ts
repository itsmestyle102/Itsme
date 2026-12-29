/**
 * Sổ Đơn đặt hàng & Tiền đặt cọc trong /admin & /admin1 (markup: components/AdminOrdersPanel.astro).
 * - Lọc, tìm, chốt thu đủ, gửi lại Email xác nhận cọc, xóa đơn, xuất Excel.
 * - Lên đơn / sửa đơn dùng form chung với /ql (CustomerCounterScreen.astro), panel này chỉ gọi mở form.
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

export interface OrderRecord {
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

export function formatVndOrder(amount: unknown): string {
  const n = Math.round(Number(amount) || 0);
  return `${n.toLocaleString('vi-VN')}đ`;
}

/** Đơn mới nhận, khách chưa trả đồng nào (Sheet 16 vẫn ghi trạng thái "Đã đặt cọc" với tiền cọc 0đ). */
export const isUnpaidOrder = (o: { status?: string; depositAmount?: number }) =>
  o.status === 'Đã đặt cọc' && !(Number(o.depositAmount) > 0);

function statusPillHtml(o: OrderRecord): string {
  const { status } = o;
  if (isUnpaidOrder(o)) {
    return '<span class="inline-flex items-center rounded-full border border-rule bg-paper px-2 py-0.5 text-[10px] font-bold text-ink">⏳ Chưa trả tiền</span>';
  }
  if (status === 'Đã thanh toán đủ & Giao') {
    return '<span class="inline-flex items-center rounded-full border border-emerald-500/50 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">✅ Đã thanh toán đủ &amp; Giao</span>';
  }
  if (status === 'Đã xong — Chờ giao') {
    return '<span class="inline-flex items-center rounded-full border border-sky-400/50 bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-300">📦 Đã xong — Chờ giao</span>';
  }
  if (status === 'Đang thiết kế / In') {
    return '<span class="inline-flex items-center rounded-full border border-purple-400/50 bg-purple-500/15 px-2 py-0.5 text-[10px] font-bold text-purple-200">🎨 Đang thiết kế / In</span>';
  }
  if (status === 'Chờ xác nhận') {
    return '<span class="inline-flex items-center rounded-full border border-orange-400/55 bg-orange-500/15 px-2 py-0.5 text-[10px] font-bold text-orange-300">🔔 Chờ xác nhận</span>';
  }
  if (status === 'Đã hủy') {
    return '<span class="inline-flex items-center rounded-full border border-red-500/45 bg-red-500/12 px-2 py-0.5 text-[10px] font-bold text-red-300">❌ Đã hủy</span>';
  }
  return '<span class="inline-flex items-center rounded-full border border-amber-400/55 bg-amber-400/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">💰 Đã đặt cọc</span>';
}

export function mountAdminOrders(deps: MountAdminOrdersDeps) {
  let orders: OrderRecord[] = [];
  let stats: OrderStats | null = null;

  const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T | null;

  const searchInput = $<HTMLInputElement>('ord-search-input');
  const filterStatusEl = $<HTMLSelectElement>('ord-filter-status');
  const listCountEl = $('ord-list-count');
  const tableBodyEl = $('ord-table-body');
  const exportCsvBtn = $<HTMLButtonElement>('ord-export-csv-btn');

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
      if (o.status === 'Đã thanh toán đủ & Giao') {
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
    const qDigits = qRaw.replace(/\D/g, '');
    const stFilter = filterStatusEl?.value || 'all';

    return orders.filter((o) => {
      if (stFilter === 'has_remaining') {
        if (o.status === 'Đã hủy' || o.status === 'Chờ xác nhận' || o.status === 'Đã thanh toán đủ & Giao' || o.remainingAmount <= 0) return false;
      } else if (stFilter === 'unpaid') {
        if (!isUnpaidOrder(o)) return false;
      } else if (stFilter !== 'all' && (o.status !== stFilter || isUnpaidOrder(o))) {
        return false;
      }
      if (!qRaw) return true;
      const itemsText = (o.items || []).map((it) => `${it.code} ${it.name} ${it.color} ${it.size} ${it.note}`).join(' ');
      const hay = normVn(`${o.orderId} ${o.customerCode} ${o.name} ${o.phone} ${o.email} ${o.address} ${o.itemsSummary} ${itemsText} ${o.depositMethod} ${o.depositNote} ${o.status}`);
      if (hay.includes(qNorm)) return true;
      if (qDigits.length >= 3 && (o.phoneNorm.includes(qDigits) || o.orderId.replace(/\D/g, '').includes(qDigits))) return true;
      const tokens = qNorm.split(/\s+/).filter(Boolean);
      return tokens.length > 1 && tokens.every((t) => hay.includes(t));
    });
  }

  function renderKpisAndTable() {
    const st = stats || computeLocalStats(orders);
    const setTxt = (id: string, v: string) => {
      const el = $(id);
      if (el) el.textContent = v;
    };
    setTxt('ord-kpi-active', String(st.activeCount));
    setTxt('ord-kpi-completed', `Hoàn thành: ${st.completedCount}${st.awaitingCount ? ` • Chờ xác nhận: ${st.awaitingCount}` : ''}${st.cancelledCount ? ` • Đã hủy: ${st.cancelledCount}` : ''}`);
    setTxt('ord-kpi-pending', String(st.pendingBalanceCount));
    setTxt('ord-kpi-deposited', formatVndOrder(st.totalDeposited));
    setTxt('ord-kpi-total-val', `Tổng giá trị: ${formatVndOrder(st.totalValue)}`);
    setTxt('ord-kpi-remaining', formatVndOrder(st.totalRemaining));

    const tabBadge = $('adm-tab-orders-count');
    if (tabBadge) {
      tabBadge.textContent = String(st.pendingBalanceCount > 0 ? st.pendingBalanceCount : st.activeCount);
      tabBadge.title = `${st.activeCount} đơn hàng • ${st.pendingBalanceCount} đơn còn tiền phải thu`;
    }

    const filtered = getFilteredOrders();
    if (listCountEl) listCountEl.textContent = `${filtered.length}/${orders.length} đơn`;
    if (!tableBodyEl) return;

    if (filtered.length === 0) {
      tableBodyEl.innerHTML = SHOW_ORDER_ENTRY
        ? '<tr><td colspan="6" class="px-4 py-8 text-center text-muted">Chưa có đơn đặt hàng nào khớp bộ lọc. Bấm “Lên đơn mới” để lên bảng nhập phía trên!</td></tr>'
        : '<tr><td colspan="6" class="px-4 py-8 text-center text-muted">Chưa có đơn hàng nào khớp bộ lọc. Đơn bán tại quầy tính bằng máy KiotViet.</td></tr>';
      return;
    }

    tableBodyEl.innerHTML = filtered
      .map((o) => {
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

        const canMarkPaid = o.status !== 'Đã thanh toán đủ & Giao' && o.status !== 'Đã hủy';
        const dueLabel = o.dueDate
          ? `<div class="text-[10.5px] text-sky-300">📅 Hẹn: ${esc(o.dueDate.includes('-') ? o.dueDate.split('-').reverse().join('/') : o.dueDate)}</div>`
          : '';
        const emailBadge = o.emailStatus
          ? `<div class="text-[10.5px] ${o.emailStatus.includes('Đã gửi') ? 'text-emerald-300' : o.emailStatus.includes('Lỗi') ? 'text-rose-300' : 'text-muted'}">✉️ ${esc(o.emailStatus)}</div>`
          : o.email
            ? '<div class="text-[10.5px] text-muted">✉️ Chưa gửi xác nhận</div>'
            : '<div class="text-[10.5px] text-muted/70">Không có Email</div>';

        return `
        <tr class="hover:bg-paper/50 align-top">
          <td class="px-3 py-2.5 whitespace-nowrap space-y-1">
            <div class="font-mono font-bold text-sky-300">${esc(o.orderId)}</div>
            <div>${statusPillHtml(o)}</div>
            <div class="text-[10px] text-muted">${esc(o.createdAt)}</div>
            ${dueLabel}
          </td>
          <td class="px-3 py-2.5 space-y-0.5">
            <div class="font-semibold text-ink">${esc(o.name)}</div>
            ${o.customerCode ? `<div class="font-mono text-[10.5px] font-bold text-accent">🪪 ${esc(o.customerCode)}</div>` : ''}
            ${o.phone ? `<div class="font-mono text-[11px] text-amber-300">${esc(o.phone)}</div>` : ''}
            ${o.email ? `<div class="text-[11px] text-muted break-all">${esc(o.email)}</div>` : ''}
            ${o.address ? `<div class="text-[10.5px] text-muted">📍 ${esc(o.address)}</div>` : ''}
          </td>
          <td class="px-3 py-2.5 max-w-[300px] space-y-1">${itemsHtml}</td>
          <td class="px-3 py-2.5 whitespace-nowrap font-mono space-y-0.5">
            <div class="text-[11px] text-muted">Tổng: <strong class="text-ink">${esc(formatVndOrder(o.totalAmount))}</strong></div>
            <div class="text-[11px] text-emerald-300">${SHOW_ORDER_ENTRY ? (o.remainingAmount > 0 || o.status === 'Đã hủy' ? 'Đã cọc' : 'Đã trả') : 'Đã thu'}: <strong>${esc(formatVndOrder(o.status === 'Đã thanh toán đủ & Giao' ? o.totalAmount : o.depositAmount))}</strong></div>
            <div class="text-xs font-extrabold ${o.remainingAmount > 0 ? 'text-amber-300' : 'text-emerald-400'}">
              ${o.remainingAmount > 0 ? `Còn thu: ${esc(formatVndOrder(o.remainingAmount))}` : o.status === 'Đã hủy' ? 'Đã hủy' : '✅ Đã thu đủ (0đ)'}
            </div>
          </td>
          <td class="px-3 py-2.5 max-w-[240px] space-y-1">
            ${o.depositMethod ? `<div class="text-[11px] font-medium text-ink">🏦 ${esc(o.depositMethod)}</div>` : ''}
            ${o.depositNote ? `<div class="text-[11px] text-muted whitespace-pre-line">${esc(o.depositNote)}</div>` : ''}
            ${emailBadge}
          </td>
          <td class="px-3 py-2.5 text-right whitespace-nowrap">
            <div class="flex flex-col items-end gap-1">
              <div class="flex flex-wrap justify-end gap-1">
                ${
                  canMarkPaid
                    ? `<button type="button" data-ord-paid="${esc(o.orderId)}" data-ord-row="${o.rowIndex}" title="Đánh dấu khách đã thanh toán đủ phần còn lại & nhận hàng" class="cursor-pointer rounded-lg border border-emerald-500/50 bg-emerald-500/15 px-2 py-1 text-[10.5px] font-bold text-emerald-300 hover:bg-emerald-500/30">✅ Thu đủ &amp; Giao</button>`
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
                <button type="button" data-ord-jump-cust="${esc(o.orderId)}" title="Mở hồ sơ khách này ở bảng nhập phía trên" class="cursor-pointer rounded-lg border border-purple-400/45 bg-purple-500/12 px-2 py-1 text-[10.5px] font-semibold text-purple-200 hover:bg-purple-500/25">👤 Hồ sơ KH</button>
                <button type="button" data-ord-del="${esc(o.orderId)}" data-ord-row="${o.rowIndex}" class="cursor-pointer rounded-lg border border-red-500/40 bg-red-500/10 px-2 py-1 text-[10.5px] text-red-400 hover:bg-red-500/20">🗑️</button>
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

    tableBodyEl.querySelectorAll<HTMLButtonElement>('[data-ord-paid]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const orderId = btn.dataset.ordPaid || '';
        const rowIndex = Number(btn.dataset.ordRow || '0');
        const ord = orders.find((x) => x.orderId === orderId);
        if (!ord) return;
        if (!confirm(`Xác nhận đơn ${orderId} (${ord.name}) đã thu đủ ${formatVndOrder(ord.remainingAmount)} còn lại & giao hàng?`)) return;
        btn.disabled = true;
        try {
          const res = await deps.apiPost({
            action: 'adminUpdateOrderStatus',
            data: { orderId, rowIndex, status: 'Đã thanh toán đủ & Giao' },
          });
          deps.onOrderChanged(orderId, 'Đã thanh toán đủ & Giao');
          applyServerResponse(res);
          deps.toast(`✅ Đã chốt đơn ${orderId} — Thanh toán đủ & Giao hàng!`);
        } catch (err: any) {
          await reportOrderError(err, 'Không cập nhật được trạng thái đơn');
          btn.disabled = false;
        }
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

  function applyServerResponse(res: any) {
    if (Array.isArray(res?.orders)) orders = res.orders;
    if (res?.orderStats) stats = res.orderStats;
    else stats = computeLocalStats(orders);
    deps.onOrdersSynced({
      orders,
      orderStats: stats,
      survey: res?.survey,
      customerProfiles: res?.customerProfiles,
    });
    renderKpisAndTable();
  }

  // Event bindings
  $('ord-new-btn')?.addEventListener('click', () => deps.onNewOrder());
  $('ord-open-email-tpl-btn')?.addEventListener('click', () => deps.onOpenEmailTemplate());
  searchInput?.addEventListener('input', renderKpisAndTable);
  filterStatusEl?.addEventListener('change', renderKpisAndTable);

  exportCsvBtn?.addEventListener('click', () => {
    const list = getFilteredOrders();
    const headers = [
      'MaDon',
      'NgayTao',
      'MaKH',
      'KhachHang',
      'SDT',
      'Email',
      'DiaChi',
      'SanPham',
      'TongTien',
      'DaDatCoc',
      'ConThanhToan',
      'TrangThai',
      'HinhThucCoc',
      'GhiChuCoc',
      'NgayHen',
      'TrangThaiEmail',
    ];
    const rows = list.map((o) =>
      [
        o.orderId,
        o.createdAt,
        o.customerCode,
        o.name,
        o.phone,
        o.email,
        o.address,
        o.itemsSummary,
        o.totalAmount,
        o.depositAmount,
        o.remainingAmount,
        o.status,
        o.depositMethod,
        o.depositNote,
        o.dueDate,
        o.emailStatus,
      ]
        .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`)
        .join(','),
    );
    const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `ITSME-Orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  });

  return {
    render(nextOrders?: OrderRecord[], nextStats?: OrderStats | null) {
      if (Array.isArray(nextOrders)) orders = nextOrders;
      stats = nextStats || computeLocalStats(orders);
      renderKpisAndTable();
    },
    getOrders() {
      return orders;
    },
  };
}
