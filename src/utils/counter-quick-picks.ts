/**
 * Các nút bấm nhanh ở form khu quầy (số SP, tổng tiền, % cọc, tiền cọc, quà tay).
 * Nhân viên tự thêm / sửa / xóa ngay tại chỗ; mỗi máy (trình duyệt) giữ bộ số riêng, /ql và /admin trên cùng máy dùng chung.
 * Chỗ hiện nút: [data-crm-quick="<loại>"], chỗ hiện khung sửa: [data-crm-quick-edit="<loại>"] trong CounterCrmInlineForm.astro.
 */

export interface GiftPick {
  name: string;
  /** % giảm giá, 0 = quà không tính theo %. */
  pct: number;
  totalUses: number;
  criteria: string;
  isComplaint: boolean;
}

type NumberKind = 'items' | 'amount' | 'depPct' | 'depAmt';
type Kind = NumberKind | 'gift';
type Picks = Record<NumberKind, number[]> & { gift: GiftPick[] };

interface MountOptions {
  scope: ParentNode;
  onNumber: (kind: NumberKind, value: number) => void;
  onGift: (gift: { name: string; totalUses: number; criteria: string; isComplaint: boolean }) => void;
  toast: (msg: string) => void;
}

const STORAGE_KEY = 'itsme-counter-quick-picks-v1';
const NUMBER_KINDS: NumberKind[] = ['items', 'amount', 'depPct', 'depAmt'];
const MAX_BUTTONS = 12;

const DEFAULTS: Picks = {
  items: [1, 2, 3],
  amount: [200000, 300000, 500000],
  depPct: [30, 50],
  depAmt: [50000, 100000],
  gift: [
    { name: 'Voucher giảm', pct: 100, totalUses: 1, criteria: 'Áp dụng 1 sản phẩm tại 80 Bà Triệu', isComplaint: false },
    { name: 'Voucher giảm', pct: 100, totalUses: 2, criteria: 'Áp dụng 2 lần mua hàng tại 80 Bà Triệu', isComplaint: false },
    { name: 'Voucher giảm', pct: 50, totalUses: 1, criteria: 'Áp dụng trên tổng hóa đơn', isComplaint: false },
    { name: 'Tặng 1 áo thun miễn phí', pct: 0, totalUses: 1, criteria: 'Quà tặng tri ân khách hàng thân thiết', isComplaint: false },
    { name: 'Voucher đền bù', pct: 100, totalUses: 1, criteria: 'Quà xin lỗi & đền bù khiếu nại', isComplaint: true },
  ],
};

const EDIT_TITLE: Record<Kind, string> = {
  items: 'Sửa các nút số lượng',
  amount: 'Sửa các nút mức tiền',
  depPct: 'Sửa các nút % cọc',
  depAmt: 'Sửa các nút tiền cọc',
  gift: 'Sửa các nút quà nhanh',
};

const CHIP =
  'cursor-pointer rounded-lg border border-rule bg-paper px-2.5 py-1 text-xs font-bold text-ink hover:border-amber-400';
const SMALL_BTN =
  'cursor-pointer rounded-lg border border-dashed border-rule bg-paper px-2.5 py-1 text-xs font-semibold text-muted hover:border-amber-400 hover:text-ink';
const FIELD =
  'rounded-lg border border-rule bg-paper px-2 py-1.5 text-xs text-ink placeholder:text-muted/60 focus:border-amber-400 focus:outline-none';

const esc = (v: unknown) =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const clampInt = (v: unknown, min: number, max: number) => Math.min(max, Math.max(min, Math.round(Number(v) || 0)));

/** "150", "150K", "150.000", "1,5tr" đều hiểu đúng; số dưới 1.000 không kèm đơn vị được hiểu là nghìn đồng. */
export function parseMoney(raw: string): number {
  const m = raw.toLowerCase().replace(/\s|đ|vnd/g, '').match(/^(\d[\d.,]*)(k|tr)?$/);
  if (!m) return 0;
  const grouped = /^\d{1,3}([.,]\d{3})+$/.test(m[1]);
  const n = Number(grouped ? m[1].replace(/[.,]/g, '') : m[1].replace(',', '.'));
  if (!Number.isFinite(n)) return 0;
  const unit = m[2] === 'tr' ? 1e6 : m[2] === 'k' || n < 1000 ? 1000 : 1;
  return clampInt(n * unit, 0, 1e9);
}

function parseNumber(kind: NumberKind, raw: string): number {
  if (kind === 'amount' || kind === 'depAmt') return parseMoney(raw);
  return clampInt(raw.replace(/\D/g, ''), 0, kind === 'depPct' ? 100 : 999);
}

function shortMoney(n: number): string {
  if (n >= 1e6 && n % 1e5 === 0) return `${(n / 1e6).toLocaleString('vi-VN')}tr`;
  return n % 1000 === 0 ? `${(n / 1000).toLocaleString('vi-VN')}K` : `${n.toLocaleString('vi-VN')}đ`;
}

function chipLabel(kind: NumberKind, n: number): string {
  if (kind === 'items') return `+${n} SP`;
  if (kind === 'depPct') return `Cọc ${n}%`;
  return `+${shortMoney(n)}`;
}

const giftName = (g: GiftPick) => `${g.name.trim()}${g.pct > 0 ? ` ${g.pct}%` : ''}`.trim();

const cleanNumbers = (list: number[], max = 1e9) =>
  Array.from(new Set(list.map((n) => clampInt(n, 0, max)).filter((n) => n > 0))).slice(0, MAX_BUTTONS);

function cleanGift(g: any): GiftPick {
  return {
    name: String(g?.name || '').slice(0, 80),
    pct: clampInt(g?.pct, 0, 100),
    totalUses: clampInt(g?.totalUses, 1, 99),
    criteria: String(g?.criteria || '').slice(0, 200),
    isComplaint: Boolean(g?.isComplaint),
  };
}

function readPicks(): Picks {
  const picks = structuredClone(DEFAULTS);
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {};
    for (const kind of NUMBER_KINDS) {
      if (Array.isArray(saved[kind])) picks[kind] = cleanNumbers(saved[kind], kind === 'depPct' ? 100 : 1e9);
    }
    if (Array.isArray(saved.gift)) picks.gift = saved.gift.slice(0, MAX_BUTTONS).map(cleanGift).filter(giftName);
  } catch {}
  return picks;
}

export function mountCounterQuickPicks({ scope, onNumber, onGift, toast }: MountOptions): () => void {
  let picks = readPicks();
  const editing = new Set<Kind>();
  const chipsEl = (kind: Kind) => scope.querySelector<HTMLElement>(`[data-crm-quick="${kind}"]`);
  const editEl = (kind: Kind) => scope.querySelector<HTMLElement>(`[data-crm-quick-edit="${kind}"]`);

  /** Chỉ ghi loại vừa sửa, để loại chưa sửa vẫn theo số mặc định và không đè thay đổi của tab khác. */
  function save(kind: Kind, value: number[] | GiftPick[] | null) {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {};
      if (value) saved[kind] = value;
      else delete saved[kind];
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    } catch {
      toast('⚠️ Trình duyệt này không cho lưu, các nút vừa sửa sẽ mất khi tải lại trang.');
    }
  }

  function renderChips(kind: Kind) {
    const el = chipsEl(kind);
    if (!el) return;
    const chips =
      kind === 'gift'
        ? picks.gift
            .map(
              (g, i) =>
                `<button type="button" data-qp="${i}" title="${esc(g.criteria)}" class="cursor-pointer rounded-full border ${
                  g.isComplaint ? 'border-rose-400/45 text-rose-300 hover:bg-rose-500/20' : 'border-purple-400/40 text-purple-200 hover:bg-purple-500/20'
                } bg-paper px-2.5 py-1 text-[11px] font-semibold">+ ${g.isComplaint ? '⚠️ ' : ''}${esc(giftName(g))} (×${g.totalUses})</button>`,
            )
            .join('')
        : picks[kind].map((n, i) => `<button type="button" data-qp="${i}" class="${CHIP}">${esc(chipLabel(kind, n))}</button>`).join('');
    el.innerHTML = `${chips}<button type="button" data-qp-edit aria-expanded="${editing.has(kind)}" title="${EDIT_TITLE[kind]}" class="${SMALL_BTN}">⚙️ Sửa nút</button>`;

    el.querySelectorAll<HTMLButtonElement>('[data-qp]').forEach((b) => {
      b.addEventListener('click', () => {
        const i = Number(b.dataset.qp);
        if (kind === 'gift') {
          const g = picks.gift[i];
          onGift({ name: giftName(g), totalUses: g.totalUses, criteria: g.criteria, isComplaint: g.isComplaint });
        } else {
          onNumber(kind, picks[kind][i]);
        }
      });
    });
    el.querySelector('[data-qp-edit]')?.addEventListener('click', () => {
      if (editing.has(kind)) closeEditor(kind);
      else {
        editing.add(kind);
        renderChips(kind);
        renderEditor(kind);
      }
    });
  }

  function closeEditor(kind: Kind) {
    editing.delete(kind);
    renderChips(kind);
    renderEditor(kind);
  }

  function numberRow(kind: NumberKind, value: string): string {
    const unit = kind === 'items' ? 'SP' : kind === 'depPct' ? '%' : 'đ';
    const money = kind === 'amount' || kind === 'depAmt';
    return `<span data-qp-row class="inline-flex items-center gap-1 rounded-lg border border-rule bg-paper-2 p-1">
      <input type="text" inputmode="${money ? 'text' : 'numeric'}" data-qp-f="n" value="${esc(value)}" aria-label="${EDIT_TITLE[kind]}" placeholder="${money ? '150K' : ''}" class="${FIELD} ${money ? 'w-24' : 'w-14'} font-mono font-bold" />
      <span class="text-[11px] text-muted">${unit}</span>
      <button type="button" data-qp-del aria-label="Xóa nút này" class="cursor-pointer rounded-md px-1.5 py-1 text-xs font-bold text-rose-300 hover:bg-rose-500/20">✕</button>
    </span>`;
  }

  function giftRow(g: GiftPick): string {
    const cell = (label: string, cls: string, input: string) =>
      `<label class="block text-[11px] text-muted ${cls}"><span class="mb-0.5 block">${label}</span>${input}</label>`;
    return `<div data-qp-row class="grid grid-cols-6 items-end gap-2 rounded-lg border border-rule bg-paper-2 p-2">
      ${cell('Tên quà', 'col-span-6 sm:col-span-3', `<input type="text" data-qp-f="name" value="${esc(g.name)}" placeholder="VD: Voucher giảm" class="${FIELD} w-full font-bold" />`)}
      ${cell('% giảm', 'col-span-3 sm:col-span-1', `<input type="number" min="0" max="100" data-qp-f="pct" value="${g.pct || ''}" placeholder="Không" class="${FIELD} w-full font-mono font-bold" />`)}
      ${cell('Số lần dùng', 'col-span-3 sm:col-span-2', `<input type="number" min="1" max="99" data-qp-f="totalUses" value="${g.totalUses}" class="${FIELD} w-full font-mono font-bold" />`)}
      ${cell('Điều kiện', 'col-span-6', `<input type="text" data-qp-f="criteria" value="${esc(g.criteria)}" placeholder="VD: Áp dụng 1 sản phẩm" class="${FIELD} w-full" />`)}
      <label class="col-span-4 inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-rose-300"><input type="checkbox" data-qp-f="isComplaint" ${g.isComplaint ? 'checked' : ''} class="h-4 w-4 accent-rose-400" /> Quà đền&nbsp;bù khiếu&nbsp;nại</label>
      <button type="button" data-qp-del class="col-span-2 cursor-pointer justify-self-end rounded-md px-2 py-1 text-xs font-bold text-rose-300 hover:bg-rose-500/20">✕ Xóa</button>
    </div>`;
  }

  function renderEditor(kind: Kind) {
    const el = editEl(kind);
    if (!el) return;
    const open = editing.has(kind);
    el.classList.toggle('hidden', !open);
    if (!open) {
      el.innerHTML = '';
      return;
    }
    const isGift = kind === 'gift';
    const rowHtml = (seed?: number | GiftPick) =>
      isGift
        ? giftRow((seed as GiftPick) || { name: '', pct: 0, totalUses: 1, criteria: '', isComplaint: false })
        : numberRow(kind as NumberKind, seed ? (seed as number).toLocaleString('vi-VN') : '');
    const rows = (picks[kind] as Array<number | GiftPick>).map((x) => rowHtml(x)).join('');
    el.innerHTML = `
      <p class="text-xs font-bold text-ink">⚙️ ${EDIT_TITLE[kind]}</p>
      <div data-qp-rows class="${isGift ? 'space-y-2' : 'flex flex-wrap gap-1.5'}">${rows}</div>
      <div class="flex flex-wrap gap-1.5">
        <button type="button" data-qp-add class="${SMALL_BTN}">➕ Thêm nút</button>
        <button type="button" data-qp-reset class="${SMALL_BTN}">↺ Về mặc&nbsp;định</button>
        <button type="button" data-qp-done class="cursor-pointer rounded-lg bg-emerald-400 px-3 py-1 text-xs font-extrabold text-stone-950 hover:opacity-90">Xong</button>
      </div>
      <p class="copy-readable text-[11px] text-muted">${
        kind === 'amount' || kind === 'depAmt' ? 'Gõ 150 hoặc 150K đều là 150.000&nbsp;đ. ' : ''
      }Tự lưu, chỉ áp&nbsp;dụng trên máy&nbsp;này.</p>`;

    const rowsEl = el.querySelector<HTMLElement>('[data-qp-rows]')!;
    const field = (row: Element, f: string) => row.querySelector<HTMLInputElement>(`[data-qp-f="${f}"]`);

    const commit = () => {
      const rowEls = Array.from(rowsEl.querySelectorAll('[data-qp-row]'));
      if (kind === 'gift') {
        picks.gift = rowEls
          .map((r) =>
            cleanGift({
              name: field(r, 'name')?.value,
              pct: field(r, 'pct')?.value,
              totalUses: field(r, 'totalUses')?.value,
              criteria: field(r, 'criteria')?.value,
              isComplaint: field(r, 'isComplaint')?.checked,
            }),
          )
          .filter(giftName);
      } else {
        picks[kind] = cleanNumbers(rowEls.map((r) => parseNumber(kind, field(r, 'n')?.value || ''))).sort((a, b) => a - b);
      }
      save(kind, picks[kind]);
      renderChips(kind);
    };

    rowsEl.addEventListener('input', commit);
    rowsEl.addEventListener('change', (e) => {
      const inp = e.target as HTMLInputElement;
      if (kind === 'gift' || inp.dataset.qpF !== 'n') return;
      const n = parseNumber(kind, inp.value);
      inp.value = n ? n.toLocaleString('vi-VN') : '';
    });
    // Các ô này nằm trong form đơn hàng: Enter không được phép bấm lưu đơn / gửi Email
    rowsEl.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      (e.target as HTMLElement).blur();
    });
    rowsEl.addEventListener('click', (e) => {
      const del = (e.target as HTMLElement).closest('[data-qp-del]');
      if (!del) return;
      del.closest('[data-qp-row]')?.remove();
      commit();
    });
    el.querySelector('[data-qp-add]')?.addEventListener('click', () => {
      if (rowsEl.children.length >= MAX_BUTTONS) {
        toast(`⚠️ Tối đa ${MAX_BUTTONS} nút mỗi loại.`);
        return;
      }
      rowsEl.insertAdjacentHTML('beforeend', rowHtml());
      rowsEl.lastElementChild?.querySelector<HTMLInputElement>('input')?.focus();
    });
    el.querySelector('[data-qp-reset]')?.addEventListener('click', () => {
      save(kind, null);
      picks = readPicks();
      renderChips(kind);
      renderEditor(kind);
    });
    el.querySelector('[data-qp-done]')?.addEventListener('click', () => closeEditor(kind));
  }

  const kinds: Kind[] = [...NUMBER_KINDS, 'gift'];
  kinds.forEach(renderChips);

  const onStorage = (e: StorageEvent) => {
    if (e.key !== STORAGE_KEY) return;
    const next = readPicks();
    kinds.filter((k) => !editing.has(k)).forEach((k) => {
      (picks as any)[k] = next[k];
      renderChips(k);
    });
  };
  window.addEventListener('storage', onStorage);
  return () => window.removeEventListener('storage', onStorage);
}
