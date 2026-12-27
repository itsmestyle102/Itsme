/**
 * Quản lý Đơn đặt hàng & Tiền đặt cọc trong /admin & /admin1 (markup: components/AdminOrdersPanel.astro).
 * - Hỗ trợ nhiều sản phẩm / đơn (mã SP, tên SP, màu sắc, size, SL, đơn giá, ghi chú in).
 * - Tự động tìm & liên kết hồ sơ khách cũ (SĐT / Email / Mã KH) và đồng bộ ngược vào hồ sơ tổng hợp.
 * - Tự động gửi Email xác nhận đặt cọc khi khách có Email.
 */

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
  totalValue: number;
  totalDeposited: number;
  totalRemaining: number;
}

interface MountAdminOrdersDeps {
  apiPost: (body: Record<string, any>) => Promise<any>;
  toast: (msg: string) => void;
  getCatalog: () => Array<{ id: string; title: string }>;
  getAllProfiles: () => any[];
  onOrdersSynced: (res: {
    orders?: OrderRecord[];
    orderStats?: OrderStats;
    survey?: any;
    customerProfiles?: any[];
  }) => void;
  onJumpToCustomer: (query: string) => void;
  onOpenEmailTemplate: () => void;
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

const normPhone = (raw: string) => {
  let d = String(raw || '').replace(/\D/g, '');
  if (d.startsWith('84') && d.length >= 10 && d.length <= 12) d = '0' + d.slice(2);
  return d;
};

export function formatVndOrder(amount: unknown): string {
  const n = Math.round(Number(amount) || 0);
  return `${n.toLocaleString('vi-VN')}đ`;
}

function statusPillHtml(status: string): string {
  if (status === 'Đã thanh toán đủ & Giao') {
    return '<span class="inline-flex items-center rounded-full border border-emerald-500/50 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">✅ Đã thanh toán đủ &amp; Giao</span>';
  }
  if (status === 'Đã xong — Chờ giao') {
    return '<span class="inline-flex items-center rounded-full border border-sky-400/50 bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-300">📦 Đã xong — Chờ giao</span>';
  }
  if (status === 'Đang thiết kế / In') {
    return '<span class="inline-flex items-center rounded-full border border-purple-400/50 bg-purple-500/15 px-2 py-0.5 text-[10px] font-bold text-purple-200">🎨 Đang thiết kế / In</span>';
  }
  if (status === 'Đã hủy') {
    return '<span class="inline-flex items-center rounded-full border border-red-500/45 bg-red-500/12 px-2 py-0.5 text-[10px] font-bold text-red-300">❌ Đã hủy</span>';
  }
  return '<span class="inline-flex items-center rounded-full border border-amber-400/55 bg-amber-400/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">💰 Đã đặt cọc</span>';
}

export function mountAdminOrders(deps: MountAdminOrdersDeps) {
  let orders: OrderRecord[] = [];
  let stats: OrderStats | null = null;
  let itemsState: OrderItemInput[] = [createEmptyItem()];
  let totalManuallyEdited = false;
  let matchedCustomer: any = null;

  const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T | null;

  const formEl = $<HTMLFormElement>('ord-form');
  const formTitleEl = $('ord-form-title');
  const editingBadgeEl = $('ord-editing-badge');
  const custCodePillEl = $('ord-cust-code-pill');
  const editRowEl = $<HTMLInputElement>('ord-edit-row');
  const editIdEl = $<HTMLInputElement>('ord-edit-id');
  const custCodeEl = $<HTMLInputElement>('ord-cust-code');

  const nameEl = $<HTMLInputElement>('ord-cust-name');
  const phoneEl = $<HTMLInputElement>('ord-cust-phone');
  const emailEl = $<HTMLInputElement>('ord-cust-email');
  const addressEl = $<HTMLInputElement>('ord-cust-address');

  const quickPickInput = $<HTMLInputElement>('ord-quick-pick-customer');
  const quickPickResults = $('ord-quick-pick-results');
  const matchBannerEl = $('ord-match-banner');
  const matchTextEl = $('ord-match-text');
  const matchFillBtn = $<HTMLButtonElement>('ord-match-fill-btn');

  const itemsListEl = $('ord-items-list');
  const addItemBtn = $<HTMLButtonElement>('ord-add-item-btn');
  const totalEl = $<HTMLInputElement>('ord-total-amount');
  const depositEl = $<HTMLInputElement>('ord-deposit-amount');
  const statusEl = $<HTMLSelectElement>('ord-status');
  const depositMethodEl = $<HTMLSelectElement>('ord-deposit-method');
  const dueDateEl = $<HTMLInputElement>('ord-due-date');
  const depositNoteEl = $<HTMLTextAreaElement>('ord-deposit-note');
  const autoEmailEl = $<HTMLInputElement>('ord-auto-email');
  const emailLiveHintEl = $('ord-email-live-hint');
  const saveBtn = $<HTMLButtonElement>('ord-save-btn');
  const resetBtn = $<HTMLButtonElement>('ord-reset-form-btn');
  const recalcTotalBtn = $<HTMLButtonElement>('ord-recalc-total-btn');
  const openEmailTplBtn = $<HTMLButtonElement>('ord-open-email-tpl-btn');

  const searchInput = $<HTMLInputElement>('ord-search-input');
  const filterStatusEl = $<HTMLSelectElement>('ord-filter-status');
  const listCountEl = $('ord-list-count');
  const tableBodyEl = $('ord-table-body');
  const exportCsvBtn = $<HTMLButtonElement>('ord-export-csv-btn');

  function createEmptyItem(seed?: Partial<OrderItemInput>): OrderItemInput {
    const qty = Math.max(1, Number(seed?.qty) || 1);
    const unitPrice = Math.max(0, Math.round(Number(seed?.unitPrice) || 0));
    return {
      code: String(seed?.code || ''),
      name: String(seed?.name || ''),
      color: String(seed?.color || ''),
      size: String(seed?.size || ''),
      qty,
      unitPrice,
      lineTotal: qty * unitPrice,
      note: String(seed?.note || ''),
    };
  }

  function populateCatalogDatalist() {
    const dl = $('ord-catalog-codes-datalist');
    if (!dl || dl.childElementCount > 0) return;
    const cat = deps.getCatalog() || [];
    dl.innerHTML = cat
      .slice(0, 600)
      .map((item) => `<option value="${esc(item.title || item.id)}">${esc(item.id)}</option>`)
      .join('');
  }

  function itemsSubtotal(): number {
    return itemsState.reduce((sum, it) => sum + Math.max(1, Number(it.qty) || 1) * Math.max(0, Number(it.unitPrice) || 0), 0);
  }

  function refreshMoneyDisplay(syncTotalFromItems = false) {
    const sub = itemsSubtotal();
    if (totalEl && (syncTotalFromItems || (!totalManuallyEdited && sub > 0))) {
      totalEl.value = String(sub);
    }
    const total = Math.max(0, Math.round(Number(totalEl?.value || 0) || 0));
    const deposit = Math.max(0, Math.round(Number(depositEl?.value || 0) || 0));
    const st = statusEl?.value || 'Đã đặt cọc';
    const remaining = st === 'Đã thanh toán đủ & Giao' || st === 'Đã hủy' ? 0 : Math.max(0, total - deposit);

    const totalFmt = $('ord-total-fmt');
    const depFmt = $('ord-deposit-fmt');
    const remFmt = $('ord-remaining-fmt');
    const remBox = $('ord-remaining-box');
    const remHint = $('ord-remaining-hint');

    if (totalFmt) totalFmt.textContent = formatVndOrder(total);
    if (depFmt) depFmt.textContent = formatVndOrder(deposit);
    if (remFmt) remFmt.textContent = formatVndOrder(remaining);
    if (remBox) {
      remBox.className =
        remaining <= 0 && total > 0
          ? 'flex min-h-[42px] items-center justify-between rounded-xl border-2 border-emerald-500/60 bg-emerald-500/12 px-3 py-2 font-mono text-base font-extrabold text-emerald-300'
          : 'flex min-h-[42px] items-center justify-between rounded-xl border-2 border-amber-400/55 bg-paper px-3 py-2 font-mono text-base font-extrabold text-amber-300';
    }
    if (remHint) {
      remHint.textContent =
        st === 'Đã hủy'
          ? 'Đơn đã hủy'
          : remaining <= 0 && total > 0
            ? '✅ Đã thanh toán đủ 100%'
            : 'Khách thanh toán số này khi nhận hàng';
    }
    updateEmailHint();
  }

  function updateEmailHint() {
    const em = (emailEl?.value || '').trim();
    const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em);
    const wantSend = Boolean(autoEmailEl?.checked);
    const isEditing = Boolean(editIdEl?.value);

    if (emailLiveHintEl) {
      if (valid && wantSend) {
        emailLiveHintEl.className = 'mt-1 text-[11px] font-semibold leading-relaxed text-emerald-300';
        emailLiveHintEl.textContent = `✅ Sẽ tự động gửi Email xác nhận chi tiết sản phẩm, tổng tiền, tiền đã cọc & số tiền còn lại tới ${em}`;
      } else if (valid && !wantSend) {
        emailLiveHintEl.className = 'mt-1 text-[11px] leading-relaxed text-amber-300';
        emailLiveHintEl.textContent = `⏸️ Đang tắt gửi Email tự động — chỉ lưu đơn (bạn vẫn có thể bấm "📧 Gửi Email" sau).`;
      } else if (em) {
        emailLiveHintEl.className = 'mt-1 text-[11px] leading-relaxed text-rose-300';
        emailLiveHintEl.textContent = '⚠️ Email chưa đúng định dạng — kiểm tra lại để hệ thống gửi xác nhận được nhé!';
      } else {
        emailLiveHintEl.className = 'mt-1 text-[11px] leading-relaxed text-muted';
        emailLiveHintEl.textContent = 'ℹ️ Khách chưa có Email — đơn vẫn lưu & tổng hợp vào hồ sơ khách hàng bình thường.';
      }
    }

    if (saveBtn) {
      if (isEditing) {
        saveBtn.textContent =
          valid && wantSend
            ? '💾 Cập nhật đơn & Gửi lại Email xác nhận'
            : '💾 Cập nhật đơn đặt hàng';
      } else {
        saveBtn.textContent =
          valid && wantSend
            ? '💾 Lưu đơn & Gửi Email xác nhận cọc'
            : '💾 Lưu đơn đặt hàng & Đặt cọc';
      }
    }
  }

  function renderItemsEditor() {
    if (!itemsListEl) return;
    if (itemsState.length === 0) itemsState = [createEmptyItem()];

    itemsListEl.innerHTML = itemsState
      .map((it, idx) => {
        const lineTotal = Math.max(1, Number(it.qty) || 1) * Math.max(0, Number(it.unitPrice) || 0);
        return `
        <div data-ord-item-row="${idx}" class="rounded-xl border border-rule/80 bg-paper-2/70 p-3 space-y-2">
          <div class="flex items-center justify-between gap-2">
            <span class="text-[11px] font-bold text-accent">Sản phẩm #${idx + 1}</span>
            <div class="flex items-center gap-2">
              <span data-ord-line-total="${idx}" class="font-mono text-xs font-extrabold text-ink">${esc(formatVndOrder(lineTotal))}</span>
              ${
                itemsState.length > 1
                  ? `<button type="button" data-ord-del-item="${idx}" class="cursor-pointer rounded-lg border border-red-500/40 bg-red-500/10 px-2 py-0.5 text-[10.5px] font-semibold text-red-300 hover:bg-red-500/25">✕ Xóa</button>`
                  : ''
              }
            </div>
          </div>
          <div class="grid grid-cols-2 gap-2 sm:grid-cols-12">
            <div class="col-span-1 sm:col-span-2">
              <label class="mb-0.5 block text-[10.5px] text-muted">Mã SP</label>
              <input type="text" list="ord-catalog-codes-datalist" data-ord-f="code" data-idx="${idx}" value="${esc(it.code)}" placeholder="VD: ITSME-051" class="adm-input py-1.5 font-mono text-xs font-bold text-accent" />
            </div>
            <div class="col-span-1 sm:col-span-3">
              <label class="mb-0.5 block text-[10.5px] text-muted">Tên / Kiểu áo</label>
              <input type="text" data-ord-f="name" data-idx="${idx}" value="${esc(it.name)}" placeholder="VD: Áo thun DTG Cotton" class="adm-input py-1.5 text-xs" />
            </div>
            <div class="col-span-1 sm:col-span-2">
              <label class="mb-0.5 block text-[10.5px] text-muted">Màu sắc</label>
              <input type="text" list="ord-fabric-colors-datalist" data-ord-f="color" data-idx="${idx}" value="${esc(it.color)}" placeholder="VD: Đen, Trắng..." class="adm-input py-1.5 text-xs" />
            </div>
            <div class="col-span-1 sm:col-span-1">
              <label class="mb-0.5 block text-[10.5px] text-muted">Size</label>
              <input type="text" data-ord-f="size" data-idx="${idx}" value="${esc(it.size)}" placeholder="L" class="adm-input py-1.5 text-xs" />
            </div>
            <div class="col-span-1 sm:col-span-1">
              <label class="mb-0.5 block text-[10.5px] text-muted">SL</label>
              <input type="number" min="1" max="999" step="1" data-ord-f="qty" data-idx="${idx}" value="${it.qty}" class="adm-input py-1.5 font-mono text-xs font-bold" />
            </div>
            <div class="col-span-1 sm:col-span-3">
              <label class="mb-0.5 block text-[10.5px] text-muted">Đơn giá (VNĐ)</label>
              <input type="number" min="0" step="1000" data-ord-f="unitPrice" data-idx="${idx}" value="${it.unitPrice || ''}" placeholder="VD: 250000" class="adm-input py-1.5 font-mono text-xs font-bold text-ink" />
            </div>
          </div>
          <div>
            <input type="text" data-ord-f="note" data-idx="${idx}" value="${esc(it.note)}" placeholder="Ghi chú in ấn riêng cho món này (tùy chọn: in lưng, thêm tên, kích thước hình in...)" class="adm-input py-1 text-[11px]" />
          </div>
        </div>
      `;
      })
      .join('');

    itemsListEl.querySelectorAll<HTMLInputElement>('[data-ord-f]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const idx = Number(inp.dataset.idx);
        const field = inp.dataset.ordF as keyof OrderItemInput;
        const item = itemsState[idx];
        if (!item) return;
        if (field === 'qty') {
          item.qty = Math.max(1, parseInt(inp.value, 10) || 1);
        } else if (field === 'unitPrice') {
          item.unitPrice = Math.max(0, Math.round(Number(inp.value) || 0));
        } else {
          (item as any)[field] = inp.value;
        }
        item.lineTotal = item.qty * item.unitPrice;
        const lineEl = itemsListEl.querySelector(`[data-ord-line-total="${idx}"]`);
        if (lineEl) lineEl.textContent = formatVndOrder(item.lineTotal);
        if (field === 'qty' || field === 'unitPrice') {
          refreshMoneyDisplay(!totalManuallyEdited);
        }
      });
    });

    itemsListEl.querySelectorAll<HTMLButtonElement>('[data-ord-del-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.ordDelItem);
        itemsState.splice(idx, 1);
        renderItemsEditor();
        refreshMoneyDisplay(!totalManuallyEdited);
      });
    });
  }

  function detectExistingCustomer() {
    if (!matchBannerEl || !matchTextEl) return;
    const ph = normPhone(phoneEl?.value || '');
    const em = (emailEl?.value || '').trim().toLowerCase();
    const curCode = (custCodeEl?.value || '').trim().toUpperCase();
    if (!ph && !em) {
      matchedCustomer = null;
      matchBannerEl.classList.add('hidden');
      matchBannerEl.classList.remove('flex');
      return;
    }
    const profs = deps.getAllProfiles() || [];
    const found = profs.find((p) => {
      if (ph && ph.length >= 9 && (p.phoneNorm === ph || (p.allPhones || []).includes(ph))) return true;
      if (em && em.includes('@') && (String(p.email || '').toLowerCase() === em || (p.allEmails || []).includes(em))) return true;
      return false;
    });
    if (found && (!curCode || found.customerCode !== curCode)) {
      matchedCustomer = found;
      const ordCnt = Number(found.orderCount || 0);
      matchTextEl.innerHTML = `🔍 Tìm thấy khách quen: <strong>${esc(found.name || 'Khách ITSME')}</strong> (<span class="font-mono font-bold text-accent">${esc(found.customerCode || 'Chưa có mã')}</span> • ${esc(found.phone || '—')}${found.email ? ` • ${esc(found.email)}` : ''}${ordCnt > 0 ? ` • Đã có ${ordCnt} đơn` : ''})`;
      matchBannerEl.classList.remove('hidden');
      matchBannerEl.classList.add('flex');
    } else {
      matchedCustomer = null;
      matchBannerEl.classList.add('hidden');
      matchBannerEl.classList.remove('flex');
    }
  }

  function fillCustomerFields(prof: any) {
    if (!prof) return;
    if (nameEl && prof.name) nameEl.value = prof.name;
    if (phoneEl && (prof.phoneNorm || prof.phone)) phoneEl.value = prof.phoneNorm || prof.phone;
    if (emailEl && prof.email) emailEl.value = prof.email;
    if (addressEl && prof.address) addressEl.value = prof.address;
    if (custCodeEl) custCodeEl.value = String(prof.customerCode || prof.code || '').toUpperCase();
    if (custCodePillEl) {
      const cd = String(prof.customerCode || prof.code || '').toUpperCase();
      custCodePillEl.textContent = cd ? `🪪 Mã KH: ${cd}` : '🪪 Mã KH tự động gắn';
    }
    matchBannerEl?.classList.add('hidden');
    matchBannerEl?.classList.remove('flex');
    updateEmailHint();
  }

  /** The order form stays closed inside the customers tab until an order is created or edited */
  function showForm() {
    const card = $('ord-form-card');
    card?.classList.remove('hidden');
    card?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function hideForm() {
    $('ord-form-card')?.classList.add('hidden');
    $('adm-orders-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function resetForm(prefillCustomer?: any) {
    if (editRowEl) editRowEl.value = '';
    if (editIdEl) editIdEl.value = '';
    if (custCodeEl) custCodeEl.value = '';
    if (nameEl) nameEl.value = '';
    if (phoneEl) phoneEl.value = '';
    if (emailEl) emailEl.value = '';
    if (addressEl) addressEl.value = '';
    if (totalEl) totalEl.value = '0';
    if (depositEl) depositEl.value = '0';
    if (statusEl) statusEl.value = 'Đã đặt cọc';
    if (depositMethodEl) depositMethodEl.value = 'Chuyển khoản ngân hàng';
    if (dueDateEl) dueDateEl.value = '';
    if (depositNoteEl) depositNoteEl.value = '';
    if (autoEmailEl) autoEmailEl.checked = true;
    totalManuallyEdited = false;
    itemsState = [createEmptyItem()];

    if (formTitleEl) formTitleEl.innerHTML = '➕ Tạo đơn đặt&nbsp;hàng &amp;&nbsp;Ghi nhận đặt&nbsp;cọc mới';
    if (editingBadgeEl) {
      editingBadgeEl.textContent = '';
      editingBadgeEl.classList.add('hidden');
    }
    if (custCodePillEl) custCodePillEl.textContent = '🪪 Mã KH tự động gắn';
    if (quickPickInput) quickPickInput.value = '';
    quickPickResults?.classList.add('hidden');

    if (prefillCustomer) fillCustomerFields(prefillCustomer);
    renderItemsEditor();
    refreshMoneyDisplay(false);
  }

  function loadOrderIntoForm(ord: OrderRecord) {
    if (editRowEl) editRowEl.value = String(ord.rowIndex || '');
    if (editIdEl) editIdEl.value = ord.orderId || '';
    if (custCodeEl) custCodeEl.value = ord.customerCode || '';
    if (nameEl) nameEl.value = ord.name || '';
    if (phoneEl) phoneEl.value = ord.phone || '';
    if (emailEl) emailEl.value = ord.email || '';
    if (addressEl) addressEl.value = ord.address || '';

    itemsState =
      Array.isArray(ord.items) && ord.items.length > 0
        ? ord.items.map((it) => createEmptyItem(it))
        : [createEmptyItem({ name: ord.itemsSummary || '' })];
    totalManuallyEdited = true;

    if (totalEl) totalEl.value = String(ord.totalAmount || 0);
    if (depositEl) depositEl.value = String(ord.depositAmount || 0);
    if (statusEl) statusEl.value = ord.status || 'Đã đặt cọc';
    if (depositMethodEl) {
      const m = ord.depositMethod || 'Chuyển khoản ngân hàng';
      const hasOpt = Array.from(depositMethodEl.options).some((o) => o.value === m);
      if (!hasOpt) {
        const opt = document.createElement('option');
        opt.value = m;
        opt.textContent = m;
        depositMethodEl.appendChild(opt);
      }
      depositMethodEl.value = m;
    }
    if (dueDateEl) dueDateEl.value = /^\d{4}-\d{2}-\d{2}$/.test(ord.dueDate || '') ? ord.dueDate : '';
    if (depositNoteEl) depositNoteEl.value = ord.depositNote || '';
    // Khi mở sửa đơn đã gửi email rồi -> mặc định bỏ tích để tránh gửi lặp ngoài ý muốn (admin tích lại nếu muốn gửi bản cập nhật!)
    if (autoEmailEl) autoEmailEl.checked = !ord.emailStatus || !ord.emailStatus.includes('Đã gửi');

    if (formTitleEl) formTitleEl.innerHTML = `✏️ Đang sửa đơn đặt&nbsp;hàng <span class="font-mono text-accent">${esc(ord.orderId)}</span>`;
    if (editingBadgeEl) {
      editingBadgeEl.textContent = `Đang sửa: ${ord.orderId}`;
      editingBadgeEl.classList.remove('hidden');
    }
    if (custCodePillEl) custCodePillEl.textContent = ord.customerCode ? `🪪 Mã KH: ${ord.customerCode}` : '🪪 Mã KH tự động gắn';

    renderItemsEditor();
    refreshMoneyDisplay(false);
    showForm();
  }

  function computeLocalStats(list: OrderRecord[]): OrderStats {
    let activeCount = 0;
    let pendingBalanceCount = 0;
    let completedCount = 0;
    let cancelledCount = 0;
    let totalValue = 0;
    let totalDeposited = 0;
    let totalRemaining = 0;
    for (const o of list) {
      if (o.status === 'Đã hủy') {
        cancelledCount++;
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
        if (o.status === 'Đã hủy' || o.status === 'Đã thanh toán đủ & Giao' || o.remainingAmount <= 0) return false;
      } else if (stFilter !== 'all' && o.status !== stFilter) {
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
    setTxt('ord-kpi-completed', `Hoàn thành: ${st.completedCount}${st.cancelledCount ? ` • Đã hủy: ${st.cancelledCount}` : ''}`);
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
      tableBodyEl.innerHTML =
        '<tr><td colspan="6" class="px-4 py-8 text-center text-muted">Chưa có đơn đặt hàng nào khớp bộ lọc. Bấm “Lên đơn cho khách cũ” hoặc nhập khách mới ở mục 2 phía trên!</td></tr>';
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
            <div>${statusPillHtml(o.status)}</div>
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
            <div class="text-[11px] text-emerald-300">Đã cọc: <strong>${esc(formatVndOrder(o.status === 'Đã thanh toán đủ & Giao' ? o.totalAmount : o.depositAmount))}</strong></div>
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
                  o.email
                    ? `<button type="button" data-ord-mail="${esc(o.orderId)}" data-ord-row="${o.rowIndex}" title="Gửi lại Email xác nhận đặt cọc cho ${esc(o.email)}" class="cursor-pointer rounded-lg border border-sky-400/50 bg-sky-500/12 px-2 py-1 text-[10.5px] font-semibold text-sky-300 hover:bg-sky-500/25">📧 Gửi Email</button>`
                    : ''
                }
              </div>
              <div class="flex flex-wrap justify-end gap-1">
                <button type="button" data-ord-edit="${esc(o.orderId)}" class="cursor-pointer rounded-lg border border-rule bg-paper px-2 py-1 text-[10.5px] text-ink hover:border-accent">✏️ Sửa</button>
                <button type="button" data-ord-jump-cust="${esc(o.customerCode || o.phone || o.name)}" title="Xem hồ sơ tổng hợp của khách hàng này" class="cursor-pointer rounded-lg border border-purple-400/45 bg-purple-500/12 px-2 py-1 text-[10.5px] font-semibold text-purple-200 hover:bg-purple-500/25">👤 Hồ sơ KH</button>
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
        if (found) loadOrderIntoForm(found);
      });
    });

    tableBodyEl.querySelectorAll<HTMLButtonElement>('[data-ord-jump-cust]').forEach((btn) => {
      btn.addEventListener('click', () => {
        deps.onJumpToCustomer(btn.dataset.ordJumpCust || '');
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
          applyServerResponse(res);
          deps.toast(`✅ Đã chốt đơn ${orderId} — Thanh toán đủ & Giao hàng!`);
        } catch (err: any) {
          deps.toast(`❌ ${err?.message || 'Không cập nhật được trạng thái đơn'}`);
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
          deps.toast(`❌ ${err?.message || 'Không gửi được Email'}`);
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
          if (editIdEl?.value === orderId) resetForm();
          deps.toast(`🗑️ Đã xóa đơn ${orderId}`);
        } catch (err: any) {
          deps.toast(`❌ ${err?.message || 'Không xóa được đơn'}`);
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
  addItemBtn?.addEventListener('click', () => {
    itemsState.push(createEmptyItem());
    renderItemsEditor();
  });

  recalcTotalBtn?.addEventListener('click', () => {
    totalManuallyEdited = false;
    refreshMoneyDisplay(true);
  });

  totalEl?.addEventListener('input', () => {
    totalManuallyEdited = true;
    refreshMoneyDisplay(false);
  });
  depositEl?.addEventListener('input', () => refreshMoneyDisplay(false));
  statusEl?.addEventListener('change', () => refreshMoneyDisplay(false));
  emailEl?.addEventListener('input', () => {
    updateEmailHint();
    detectExistingCustomer();
  });
  phoneEl?.addEventListener('input', detectExistingCustomer);
  autoEmailEl?.addEventListener('change', updateEmailHint);

  matchFillBtn?.addEventListener('click', () => {
    if (matchedCustomer) fillCustomerFields(matchedCustomer);
  });

  // Quick customer picker dropdown
  quickPickInput?.addEventListener('input', () => {
    if (!quickPickResults) return;
    const q = normVn(quickPickInput.value || '');
    const qDigits = (quickPickInput.value || '').replace(/\D/g, '');
    if (q.length < 2 && qDigits.length < 3) {
      quickPickResults.classList.add('hidden');
      return;
    }
    const profs = deps.getAllProfiles() || [];
    const hits = profs
      .filter((p) => {
        const hay = normVn(`${p.customerCode || ''} ${p.name || ''} ${p.phone || ''} ${p.email || ''}`);
        return hay.includes(q) || (qDigits.length >= 3 && String(p.phoneNorm || '').includes(qDigits));
      })
      .slice(0, 8);
    if (hits.length === 0) {
      quickPickResults.innerHTML = '<p class="px-2.5 py-2 text-[11px] text-muted">Không tìm thấy khách cũ — cứ nhập trực tiếp bên dưới.</p>';
    } else {
      quickPickResults.innerHTML = hits
        .map(
          (p, i) => `
          <button type="button" data-ord-pick-idx="${i}" class="w-full cursor-pointer rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-paper">
            <div class="flex items-center justify-between gap-2">
              <strong class="text-ink">${esc(p.name || 'Khách ITSME')}</strong>
              <span class="font-mono text-[10px] font-bold text-accent">${esc(p.customerCode || '')}</span>
            </div>
            <div class="text-[10.5px] text-muted">${esc(p.phone || '—')}${p.email ? ` • ${esc(p.email)}` : ''}${Number(p.orderCount || 0) > 0 ? ` • 📦 ${p.orderCount} đơn` : ''}</div>
          </button>
        `,
        )
        .join('');
      quickPickResults.querySelectorAll<HTMLButtonElement>('[data-ord-pick-idx]').forEach((b) => {
        b.addEventListener('click', () => {
          const picked = hits[Number(b.dataset.ordPickIdx)];
          if (picked) {
            fillCustomerFields(picked);
            quickPickInput.value = '';
            quickPickResults.classList.add('hidden');
          }
        });
      });
    }
    quickPickResults.classList.remove('hidden');
  });

  document.addEventListener('click', (ev) => {
    if (!quickPickResults || quickPickResults.classList.contains('hidden')) return;
    const target = ev.target as Node;
    if (!quickPickResults.contains(target) && target !== quickPickInput) {
      quickPickResults.classList.add('hidden');
    }
  });

  // Quick deposit preset buttons
  document.querySelectorAll<HTMLButtonElement>('[data-ord-dep-pct]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pct = Number(btn.dataset.ordDepPct || '0');
      const total = Math.max(0, Math.round(Number(totalEl?.value || 0) || 0));
      if (depositEl) depositEl.value = String(Math.round((total * pct) / 100));
      if (pct === 100 && statusEl && total > 0) statusEl.value = 'Đã thanh toán đủ & Giao';
      refreshMoneyDisplay(false);
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-ord-dep-add]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const add = Number(btn.dataset.ordDepAdd || '0');
      const cur = Math.max(0, Math.round(Number(depositEl?.value || 0) || 0));
      if (depositEl) depositEl.value = String(cur + add);
      refreshMoneyDisplay(false);
    });
  });

  resetBtn?.addEventListener('click', () => resetForm());
  openEmailTplBtn?.addEventListener('click', () => deps.onOpenEmailTemplate());
  $('ord-open-form-btn')?.addEventListener('click', () => {
    if (editIdEl?.value) resetForm(); // a new order must never overwrite the one last opened for editing
    showForm();
    quickPickInput?.focus({ preventScroll: true });
  });
  $('ord-close-form-btn')?.addEventListener('click', hideForm);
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

  formEl?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const name = (nameEl?.value || '').trim();
    const phone = (phoneEl?.value || '').trim();
    const email = (emailEl?.value || '').trim();
    if (!name && !phone && !email) {
      deps.toast('⚠️ Vui lòng nhập ít nhất Họ tên, SĐT hoặc Email khách hàng!');
      nameEl?.focus();
      return;
    }
    const cleanItems = itemsState.filter((it) => it.code.trim() || it.name.trim() || it.color.trim() || it.unitPrice > 0);
    const totalAmount = Math.max(0, Math.round(Number(totalEl?.value || 0) || 0));
    const depositAmount = Math.max(0, Math.round(Number(depositEl?.value || 0) || 0));

    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.textContent = '⏳ Đang lưu đơn & xử lý Email...';
    }
    try {
      const res = await deps.apiPost({
        action: 'adminSaveOrder',
        data: {
          rowIndex: Number(editRowEl?.value || '0') || 0,
          orderId: editIdEl?.value || '',
          customerCode: custCodeEl?.value || '',
          name,
          phone,
          email,
          address: (addressEl?.value || '').trim(),
          items: cleanItems,
          totalAmount,
          depositAmount,
          status: statusEl?.value || 'Đã đặt cọc',
          depositMethod: depositMethodEl?.value || '',
          depositNote: (depositNoteEl?.value || '').trim(),
          dueDate: dueDateEl?.value || '',
          sendEmail: Boolean(autoEmailEl?.checked),
        },
      });
      applyServerResponse(res);
      const oid = res?.order?.orderId || '';
      const mailMsg = res?.emailSent
        ? ` • 📧 Đã gửi Email xác nhận cọc tới ${res.order?.email}!`
        : email && autoEmailEl?.checked && res?.emailDetail
          ? ` • ⚠️ Lưu ý Email: ${res.emailDetail}`
          : '';
      deps.toast(`✅ Đã lưu đơn ${oid} (${formatVndOrder(res?.order?.depositAmount || depositAmount)} cọc • còn ${formatVndOrder(res?.order?.remainingAmount || 0)})${mailMsg}`);
      resetForm();
      hideForm();
    } catch (err: any) {
      deps.toast(`❌ ${err?.message || 'Không lưu được đơn hàng'}`);
    } finally {
      if (saveBtn) saveBtn.disabled = false;
      updateEmailHint();
    }
  });

  // Initial render of 1 blank item row
  renderItemsEditor();
  refreshMoneyDisplay(false);

  return {
    render(nextOrders?: OrderRecord[], nextStats?: OrderStats | null) {
      populateCatalogDatalist();
      if (Array.isArray(nextOrders)) orders = nextOrders;
      stats = nextStats || computeLocalStats(orders);
      renderKpisAndTable();
    },
    openNewOrderForCustomer(customer: any) {
      populateCatalogDatalist();
      resetForm(customer);
      showForm();
    },
    getOrders() {
      return orders;
    },
  };
}
