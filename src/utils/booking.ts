/**
 * Ngăn kéo Đặt áo nhanh (tải chậm chỉ khi công tắc `book.enabled` đang BẬT).
 * - Khớp 100% hợp đồng API `handleSubmitBooking_` trong `Google-Apps-Script/20_kol_commission.gs`.
 * - Đọc toàn bộ quy tắc công khai từ `rule(...)` (`biz-rules.ts`):
 *   `book.enabled`, `book.places`, `book.sizes`, `book.maxQty`, `book.delivery`,
 *   `book.askEmail`, `book.waitSeconds`, `kol.conflict`.
 * - Giữ nguyên `bookingId` (8–60 ký tự) khi gửi lại sau lỗi mạng / quá thời gian để chống trùng đơn.
 * - Quá `book.waitSeconds` hoặc lỗi ngoài lỗi ô nhập (`field`): mở Zalo với tin soạn sẵn (có `withKolTag`).
 * - Hỗ trợ 1 hoặc nhiều mẫu (tương thích sẵn cho Chi tiết SP, `/xem`, Xưởng 3D, Kho 2D, Yêu thích).
 */
import { SITE_CONFIG } from '../config/site';
import {
  cleanKolCode,
  getKolAttribution,
  setManualKolCode,
  type KolAttributionState,
} from './attribution';
import { rule } from './biz-rules';
import { getLiveMapsUrl } from './maps-link';
import { formatReadableCopyHtml, formatVietnameseInlineHtml } from './readable-copy';
import { STORE_ZALO_PHONE, STORE_ZALO_URL, withCurrentStoreZalo } from './store-contact.mjs';
import { trackHabit, trackSessionOnce } from './track';
import { withKolTag } from './zalo-message';

export type BookingPlace = 'Trang chi tiết' | 'Xưởng 3D' | 'Kho 2D' | 'Yêu thích';

export interface BookingItemDraft {
  code: string;
  name?: string;
  color?: string;
  size?: string;
  qty?: number;
  note?: string;
  thumb?: string;
  /** Khách có tải ảnh riêng từ máy: không tải lên kho công khai, tự gắn ghi chú gửi qua Zalo */
  hasCustomImage?: boolean;
}

export interface BookingOpenRequest {
  place?: BookingPlace | string;
  items: BookingItemDraft[];
  pageUrl?: string;
  note?: string;
}

interface NormalizedBookingItem {
  code: string;
  name: string;
  color: string;
  size: string;
  qty: number;
  note: string;
  thumb: string;
  hasCustomImage: boolean;
}

interface BookingServerResponse {
  ok?: boolean;
  orderId?: string;
  duplicate?: boolean;
  kolCode?: string;
  kolInvalid?: boolean;
  field?: string;
  limited?: boolean;
  disabled?: boolean;
  busy?: boolean;
  error?: string;
}

interface HostConfig {
  webhook: string;
  zaloUrl: string;
  zaloPhone: string;
  privacyUrl: string;
}

const DRAWER_ID = 'itsme-booking-drawer';
const BOOKING_MAX_LINES = 20;
const CUSTOM_IMAGE_NOTE = 'Có ảnh riêng — gửi qua Zalo';
const CONSULT_SIZE_VALUE = 'Tư vấn size';
const DRAFT_ID_ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function cleanClientText(raw: unknown, max: number): string {
  if (raw === null || raw === undefined || typeof raw === 'object') return '';
  return String(raw)
    .replace(/[\s\u0000-\u001f]+/g, ' ')
    .trim()
    .slice(0, max);
}

function sanitizeThumbUrl(raw?: string): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/^(\/(?!\/)|https?:\/\/)/i.test(s) && !/["'<>\s]/.test(s)) return s;
  return '';
}

export function normalizeBookingPhone(raw: string): string {
  let digits = String(raw || '').replace(/\D/g, '');
  if (digits.startsWith('84') && digits.length >= 10 && digits.length <= 12) {
    digits = '0' + digits.slice(2);
  }
  return digits;
}

function isValidBookingPhone(raw: string): boolean {
  return /^(0\d{9,10}|[1-9]\d{7,14})$/.test(normalizeBookingPhone(raw));
}

function isValidBookingEmail(raw: string): boolean {
  const clean = String(raw || '').trim().toLowerCase();
  return /^[a-z0-9][^\s@<>"']*@[^\s@<>"']+\.[^\s@<>"']+$/.test(clean);
}

/** Sinh mã chống trùng 8–60 ký tự khớp /^[A-Za-z0-9_-]{8,60}$/ của handleSubmitBooking_. */
export function generateBookingDraftId(): string {
  const ts = Date.now().toString(36);
  let rand = '';
  const cryptoObj =
    typeof globalThis !== 'undefined' ? (globalThis as { crypto?: Crypto }).crypto : undefined;
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    const bytes = new Uint8Array(10);
    cryptoObj.getRandomValues(bytes);
    for (let i = 0; i < bytes.length; i++) {
      rand += DRAFT_ID_ALPHABET[bytes[i] % DRAFT_ID_ALPHABET.length];
    }
  } else {
    for (let i = 0; i < 10; i++) {
      rand += DRAFT_ID_ALPHABET[Math.floor(Math.random() * DRAFT_ID_ALPHABET.length)];
    }
  }
  return `bk_${ts}_${rand}`.slice(0, 48);
}

export function isBookingEnabledForPlace(place?: string): boolean {
  if (!rule('book.enabled')) return false;
  if (!place) return true;
  return rule('book.places').includes(place);
}

function readHostConfig(): HostConfig {
  const host = typeof document !== 'undefined' ? document.getElementById('itsme-booking-host') : null;
  const liveCfg =
    typeof window !== 'undefined'
      ? (window as unknown as { __ITSME_LIVE_CONFIG__?: { marketing?: { contact?: { zaloUrl?: string; zaloPhone?: string } } } })
          .__ITSME_LIVE_CONFIG__
      : undefined;

  const liveZaloUrl = liveCfg?.marketing?.contact?.zaloUrl
    ? withCurrentStoreZalo(String(liveCfg.marketing.contact.zaloUrl))
    : '';
  const hostZaloUrl = host?.dataset.zaloUrl ? withCurrentStoreZalo(host.dataset.zaloUrl) : '';
  const livePhone = liveCfg?.marketing?.contact?.zaloPhone
    ? withCurrentStoreZalo(String(liveCfg.marketing.contact.zaloPhone))
    : '';

  return {
    webhook: (host?.dataset.webhook || SITE_CONFIG.googleSheetWebhookUrl || '').trim(),
    zaloUrl: liveZaloUrl || hostZaloUrl || STORE_ZALO_URL,
    zaloPhone: livePhone || host?.dataset.zaloPhone || STORE_ZALO_PHONE,
    privacyUrl: host?.dataset.privacyUrl || '/chinh-sach-bao-mat',
  };
}

function showGlobalToast(msg: string): void {
  const fn = (window as unknown as { __ITSME_SHOW_TOAST__?: (m: string) => void }).__ITSME_SHOW_TOAST__;
  if (typeof fn === 'function') fn(msg);
}

function hasGenuineKolLink(kolAttr: KolAttributionState | null): boolean {
  if (!kolAttr) return false;
  const firstCode = kolAttr.first?.code || '';
  const lastCode = kolAttr.last?.code || '';
  if (!firstCode && !lastCode) return false;
  if (!kolAttr.manualCode) return true;
  if (firstCode !== kolAttr.manualCode || lastCode !== kolAttr.manualCode) return true;
  if (
    typeof kolAttr.manualAt === 'number' &&
    ((kolAttr.first && kolAttr.first.at !== kolAttr.manualAt) ||
      (kolAttr.last && kolAttr.last.at !== kolAttr.manualAt))
  ) {
    return true;
  }
  return false;
}

function resolveWinningLinkKol(kolAttr: KolAttributionState | null): string {
  if (!hasGenuineKolLink(kolAttr) || !kolAttr) return '';
  if (rule('kol.conflict') === 'Link bấm đầu tiên') {
    return kolAttr.first?.code || kolAttr.last?.code || '';
  }
  return kolAttr.last?.code || kolAttr.first?.code || '';
}

function resolveKolCodeForZalo(typedRaw: string, kolAttr: KolAttributionState | null): string {
  const typedClean = cleanKolCode(typedRaw);
  const genuineLink = hasGenuineKolLink(kolAttr);
  if (!typedClean) {
    return genuineLink ? resolveWinningLinkKol(kolAttr) : '';
  }
  if (!genuineLink || !kolAttr) return typedClean;
  const conflict = rule('kol.conflict');
  if (conflict === 'Link bấm đầu tiên' && kolAttr.first?.code) {
    return kolAttr.first.code;
  }
  if (conflict === 'Link bấm sau cùng' && kolAttr.last?.code) {
    return kolAttr.last.code;
  }
  return typedClean;
}

export function buildBookingZaloMessage(opts: {
  orderId?: string;
  items: Array<{
    code?: string;
    name?: string;
    color?: string;
    size?: string;
    qty?: number;
    note?: string;
  }>;
  name?: string;
  phone?: string;
  delivery?: string;
  address?: string;
  note?: string;
  pageUrl?: string;
  explicitKolCode?: string;
}): string {
  const lines: string[] = [];
  if (opts.orderId) {
    lines.push(`Chào ITSME! Mình vừa gửi đơn đặt áo ${opts.orderId}:`);
  } else {
    lines.push('Chào ITSME! Mình muốn đặt in áo:');
  }

  for (const it of opts.items) {
    const code = cleanClientText(it.code, 60);
    const name = cleanClientText(it.name, 120);
    const title = [code, name && name.toUpperCase() !== code.toUpperCase() ? name : '']
      .filter(Boolean)
      .join(' - ') || 'Mẫu áo ITSME';
    const attrs: string[] = [];
    const color = cleanClientText(it.color, 40);
    const size = cleanClientText(it.size, 20);
    const qty = Math.max(1, Math.floor(Number(it.qty) || 1));
    if (color) attrs.push(`Màu: ${color}`);
    if (size) attrs.push(`Size: ${size}`);
    attrs.push(`SL: ${qty}`);
    const itemNote = cleanClientText(it.note, 200);
    lines.push(`- ${title} (${attrs.join(' • ')})${itemNote ? ` [${itemNote}]` : ''}`);
  }

  const delivery = cleanClientText(opts.delivery, 40);
  const address = cleanClientText(opts.address, 250);
  if (delivery) {
    lines.push(`Nhận hàng: ${delivery}${delivery === 'Giao tận nơi' && address ? ` — ${address}` : ''}`);
  }

  const customerName = cleanClientText(opts.name, 80);
  const customerPhone = cleanClientText(opts.phone, 30);
  if (customerName || customerPhone) {
    lines.push(`Liên hệ: ${[customerName, customerPhone].filter(Boolean).join(' • ')}`);
  }

  const extraNote = cleanClientText(opts.note, 500);
  if (extraNote) {
    lines.push(`Ghi chú: ${extraNote}`);
  }

  const pageUrl = String(opts.pageUrl || '').trim();
  if (pageUrl) {
    lines.push(`Link: ${pageUrl}`);
  }

  lines.push('Shop báo giá & tư vấn giúp mình nhé!');
  const body = lines.join('\n');
  return withKolTag(body, opts.explicitKolCode);
}

/** Khi mở ngăn kéo đặt áo: thu gọn Khảo sát, Flash Sale và Khung nổi để không bị chồng lấp. */
function tuckFloatingWidgets(): void {
  try {
    const surveyDock = document.getElementById('itsme-survey-dock');
    const surveyExpanded = document.getElementById('survey-dock-expanded');
    if (
      surveyDock &&
      !surveyDock.classList.contains('hidden') &&
      surveyExpanded &&
      !surveyExpanded.classList.contains('hidden')
    ) {
      (document.getElementById('survey-tuck-btn') as HTMLButtonElement | null)?.click();
    }

    const surveyModal = document.getElementById('itsme-survey-modal');
    if (surveyModal && !surveyModal.classList.contains('hidden')) {
      (document.getElementById('survey-modal-close') as HTMLButtonElement | null)?.click();
    }

    const promoToast = document.getElementById('itsme-promo-toast');
    if (promoToast && !promoToast.classList.contains('hidden')) {
      (document.getElementById('itsme-promo-toast-close') as HTMLButtonElement | null)?.click();
    }

    const promoDock = document.getElementById('itsme-promo-dock');
    const promoCard = document.getElementById('promo-dock-card');
    if (
      promoDock &&
      !promoDock.classList.contains('hidden') &&
      promoCard &&
      !promoCard.classList.contains('hidden')
    ) {
      (document.getElementById('promo-dock-minimize') as HTMLButtonElement | null)?.click();
    }

    window.dispatchEvent(new CustomEvent('itsme:floating-layout-sync'));
  } catch {}
}

function normalizeIncomingItems(rawItems: BookingItemDraft[], allowedSizes: string[]): NormalizedBookingItem[] {
  const list = Array.isArray(rawItems) ? rawItems : [];
  const out: NormalizedBookingItem[] = [];
  for (const raw of list) {
    if (!raw || typeof raw !== 'object') continue;
    const code = cleanClientText(raw.code, 60);
    const nameRaw = cleanClientText(raw.name, 120);
    const name = nameRaw && nameRaw.toUpperCase() !== code.toUpperCase() ? nameRaw : '';
    const color = cleanClientText(raw.color, 40);
    if (!code && !name && !color) continue;

    let note = cleanClientText(raw.note, 200);
    const mentionsOwnImg = /ảnh riêng của mình(?:\s*\(gửi kèm\))?/i.test(note);
    const hasCustomImage = Boolean(raw.hasCustomImage || mentionsOwnImg);
    if (mentionsOwnImg) {
      note = note.replace(/ảnh riêng của mình(?:\s*\(gửi kèm\))?/gi, 'ảnh riêng').trim();
    }
    if (hasCustomImage && !note.includes(CUSTOM_IMAGE_NOTE)) {
      const sep = ' • ';
      const maxPrefix = Math.max(0, 200 - CUSTOM_IMAGE_NOTE.length - sep.length);
      const prefix = note.slice(0, maxPrefix).replace(/[•\s,-]+$/g, '').trim();
      note = prefix ? `${prefix}${sep}${CUSTOM_IMAGE_NOTE}` : CUSTOM_IMAGE_NOTE;
    }

    const rawSize = cleanClientText(raw.size, 20);
    const size = rawSize || (allowedSizes.length > 0 ? CONSULT_SIZE_VALUE : '');
    const qtyNum = Number(raw.qty);
    const qty = Number.isFinite(qtyNum) && qtyNum >= 1 ? Math.floor(qtyNum) : 1;

    out.push({
      code,
      name,
      color,
      size,
      qty,
      note,
      thumb: sanitizeThumbUrl(raw.thumb),
      hasCustomImage,
    });
    if (out.length >= 200) break;
  }
  return out;
}

function makeDraftSignature(items: NormalizedBookingItem[], place: string): string {
  return `${place}|${items.map((it) => `${it.code}:${it.name}:${it.color}:${it.note}`).join('|')}`;
}

interface DrawerRuntime {
  root: HTMLDivElement | null;
  isOpen: boolean;
  submitting: boolean;
  abortController: AbortController | null;
  bookingId: string;
  draftSignature: string;
  lastSucceeded: boolean;
  place: string;
  pageUrl: string;
  items: NormalizedBookingItem[];
  overflowItems: NormalizedBookingItem[];
  sizes: string[];
  maxQty: number;
  deliveryOptions: string[];
  askEmail: 'Không hỏi' | 'Không bắt buộc' | 'Bắt buộc';
  selectedDelivery: string;
  extraNote: string;
  qtyOverAttempted: boolean;
  listenersBound: boolean;
  lastFocusedEl: HTMLElement | null;
}

const rt: DrawerRuntime = {
  root: null,
  isOpen: false,
  submitting: false,
  abortController: null,
  bookingId: '',
  draftSignature: '',
  lastSucceeded: false,
  place: 'Trang chi tiết',
  pageUrl: '',
  items: [],
  overflowItems: [],
  sizes: ['S', 'M', 'L', 'XL', '2XL'],
  maxQty: 20,
  deliveryOptions: ['Ghé shop', 'Giao tận nơi'],
  askEmail: 'Không bắt buộc',
  selectedDelivery: 'Ghé shop',
  extraNote: '',
  qtyOverAttempted: false,
  listenersBound: false,
  lastFocusedEl: null,
};

function getTotalQty(): number {
  return rt.items.reduce((sum, it) => sum + Math.max(1, Math.floor(Number(it.qty) || 1)), 0);
}

function getAllItemsForZalo(): NormalizedBookingItem[] {
  return rt.overflowItems.length > 0 ? [...rt.items, ...rt.overflowItems] : rt.items;
}

function hasAnyCustomImage(): boolean {
  return rt.items.some((it) => it.hasCustomImage) || rt.overflowItems.some((it) => it.hasCustomImage);
}

function getPrimaryCode(): string {
  const first = rt.items[0];
  return first?.code || first?.name || '';
}

function trackDrawerZaloClick(labelSuffix = ''): void {
  const code = getPrimaryCode();
  const label = [code || 'Đặt áo nhanh', labelSuffix].filter(Boolean).join(' • ').slice(0, 140);
  if (code) {
    trackSessionOnce('zalo_click', code, label);
    return;
  }
  try {
    (window as unknown as { __ITSME_TRACK__?: (ev: string, meta?: Record<string, string>) => void }).__ITSME_TRACK__?.(
      'zalo_click',
      { targetId: 'nut:booking', label },
    );
  } catch {}
}

function collectCurrentFormValues(): {
  name: string;
  phone: string;
  email: string;
  delivery: string;
  address: string;
  note: string;
  kolCode: string;
  marketingOk: boolean;
  website: string;
} {
  const root = rt.root;
  const val = (id: string) =>
    ((root?.querySelector<HTMLInputElement | HTMLTextAreaElement>(`#${id}`)?.value) || '').trim();
  const checked = (id: string) =>
    Boolean(root?.querySelector<HTMLInputElement>(`#${id}`)?.checked);

  return {
    name: val('bk-name'),
    phone: val('bk-phone'),
    email: rt.askEmail === 'Không hỏi' ? '' : val('bk-email'),
    delivery: rt.selectedDelivery,
    address: rt.selectedDelivery === 'Giao tận nơi' ? val('bk-address') : '',
    note: val('bk-note'),
    kolCode: val('bk-kol-code'),
    marketingOk: checked('bk-marketing-ok'),
    website: val('bk-website'),
  };
}

function clearAllFieldErrors(): void {
  const root = rt.root;
  if (!root) return;
  root.querySelectorAll<HTMLElement>('[data-bk-err]').forEach((el) => {
    el.textContent = '';
    el.classList.add('hidden');
  });
  root.querySelectorAll<HTMLElement>('[data-bk-field-input]').forEach((el) => {
    el.classList.remove('border-rose-500', 'ring-1', 'ring-rose-500/40');
    el.removeAttribute('aria-invalid');
  });
}

function showFieldError(field: string, message: string): boolean {
  const root = rt.root;
  if (!root) return false;
  const normField = field === 'qty' ? 'items' : field;
  if (normField === 'email') {
    root.querySelector<HTMLElement>('#bk-email-wrap')?.classList.remove('hidden');
  } else if (normField === 'address') {
    root.querySelector<HTMLElement>('#bk-address-wrap')?.classList.remove('hidden');
  }
  const errEl = root.querySelector<HTMLElement>(`[data-bk-err="${normField}"]`);
  if (!errEl) return false;
  errEl.textContent = message;
  errEl.classList.remove('hidden');

  const inputMap: Record<string, string> = {
    name: '#bk-name',
    phone: '#bk-phone',
    email: '#bk-email',
    address: '#bk-address',
    delivery: '#bk-delivery-wrap',
    items: '#bk-items-wrap',
  };
  const target = inputMap[normField] ? root.querySelector<HTMLElement>(inputMap[normField]) : null;
  if (target) {
    if (target.matches('input, textarea, select')) {
      target.classList.add('border-rose-500', 'ring-1', 'ring-rose-500/40');
      target.setAttribute('aria-invalid', 'true');
    }
    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (typeof (target as HTMLInputElement).focus === 'function' && target.matches('input, textarea, select')) {
      (target as HTMLInputElement).focus({ preventScroll: true });
    }
  }

  if (field === 'qty') {
    rt.qtyOverAttempted = true;
    syncQtyBanner();
  }
  return true;
}

function openZaloWithPrefilledMessage(msg: string, trackSuffix: string): void {
  const cfg = readHostConfig();
  trackDrawerZaloClick(trackSuffix);
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      void navigator.clipboard.writeText(msg).catch(() => {});
    }
  } catch {}
  showGlobalToast('✓ Đã chép sẵn nội dung đặt áo — bạn dán vào Zalo nhé!');
  window.open(cfg.zaloUrl, '_blank', 'noopener,noreferrer');
}

function syncQtyBanner(): void {
  const root = rt.root;
  if (!root) return;
  const total = getTotalQty();
  const hasOverflow = rt.overflowItems.length > 0;
  const over = total > rt.maxQty || hasOverflow;
  const totalEl = root.querySelector<HTMLElement>('#bk-total-qty-pill');
  if (totalEl) {
    totalEl.textContent = hasOverflow
      ? `Đã chọn ${rt.items.length + rt.overflowItems.length} mẫu (tối đa ${BOOKING_MAX_LINES} mẫu / ${rt.maxQty} áo)`
      : `Tổng: ${total} áo (tối đa ${rt.maxQty} áo/đơn web)`;
    totalEl.classList.toggle('text-amber-500', over);
    totalEl.classList.toggle('font-semibold', over);
  }
  const overTextEl = root.querySelector<HTMLElement>('#bk-qty-over-text');
  if (overTextEl) {
    const msg = hasOverflow
      ? `Bạn đang chọn ${rt.items.length + rt.overflowItems.length} mẫu (mỗi đơn trên web tối đa ${BOOKING_MAX_LINES} mẫu / ${rt.maxQty} áo). Bạn nhắn Zalo để gửi trọn danh sách & nhận báo giá tốt nhé!`
      : `Mỗi đơn trên web tối đa ${rt.maxQty} áo. Cần đặt số lượng lớn hơn, bạn nhắn Zalo để shop báo giá tốt & hỗ trợ nhanh nhé!`;
    overTextEl.innerHTML = formatReadableCopyHtml(msg);
  }
  const overBox = root.querySelector<HTMLElement>('#bk-qty-over-box');
  if (overBox) {
    overBox.classList.toggle('hidden', !(over || rt.qtyOverAttempted));
  }
  const customNoteEl = root.querySelector<HTMLElement>('#bk-custom-img-note');
  if (customNoteEl) {
    customNoteEl.classList.toggle('hidden', !hasAnyCustomImage());
  }
}

function renderItemsSection(): void {
  const root = rt.root;
  if (!root) return;
  const listEl = root.querySelector<HTMLElement>('#bk-items-list');
  if (!listEl) return;

  const sizeOptions = [...rt.sizes, CONSULT_SIZE_VALUE];
  const canRemove = rt.items.length > 1;

  listEl.innerHTML = rt.items
    .map((it, idx) => {
      const displayTitle = it.code || it.name || `Mẫu ${idx + 1}`;
      const subName = it.code && it.name ? it.name : '';
      const thumbHtml = it.thumb
        ? `<img src="${escapeHtml(it.thumb)}" alt="${escapeHtml(displayTitle)}" data-bk-thumb class="h-14 w-14 shrink-0 rounded-xl border border-rule bg-paper object-contain p-1" />`
        : `<div class="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-rule bg-paper text-lg" aria-hidden="true">👕</div>`;

      const sizeBtnsHtml = sizeOptions
        .map((sz) => {
          const active = it.size === sz;
          const cls = active
            ? 'border-accent bg-accent text-[var(--color-on-accent)] font-semibold'
            : 'border-rule bg-paper text-ink hover:border-accent';
          return `<button type="button" data-bk-size-idx="${idx}" data-bk-size-val="${escapeHtml(sz)}" class="cursor-pointer rounded-lg border px-2.5 py-1 text-xs transition-colors ${cls}">${escapeHtml(sz)}</button>`;
        })
        .join('');

      return `
        <div class="rounded-xl border border-rule bg-paper-2/75 p-3 space-y-2.5" data-bk-item-row="${idx}">
          <div class="flex items-start gap-2.5">
            ${thumbHtml}
            <div class="min-w-0 flex-1 space-y-1">
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <p class="truncate font-mono text-xs font-bold text-ink sm:text-sm">${escapeHtml(displayTitle)}</p>
                  ${subName ? `<p class="truncate text-[11px] text-muted">${escapeHtml(subName)}</p>` : ''}
                </div>
                ${
                  canRemove
                    ? `<button type="button" data-bk-remove-idx="${idx}" aria-label="Bỏ mẫu này" class="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full border border-rule bg-paper text-xs text-muted hover:border-rose-400 hover:text-rose-400">✕</button>`
                    : ''
                }
              </div>

              <div class="flex items-center gap-1.5">
                <label for="bk-item-color-${idx}" class="shrink-0 text-[11px] font-medium text-muted">Màu&nbsp;áo:</label>
                <input
                  id="bk-item-color-${idx}"
                  type="text"
                  maxlength="40"
                  data-bk-color-idx="${idx}"
                  value="${escapeHtml(it.color)}"
                  placeholder="Màu gốc (hoặc ghi màu muốn đổi)"
                  class="min-w-0 flex-1 rounded-lg border border-rule bg-paper px-2 py-1 text-xs text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none"
                />
              </div>

              ${
                it.note
                  ? `<p class="rounded-lg border border-rule/70 bg-paper/75 px-2 py-1 text-[11px] leading-snug text-muted">${formatVietnameseInlineHtml(it.note)}</p>`
                  : ''
              }
            </div>
          </div>

          <div class="space-y-1.5">
            <span class="block text-[11px] font-medium text-muted">Chọn size:</span>
            <div class="flex flex-wrap gap-1.5">${sizeBtnsHtml}</div>
          </div>

          <div class="flex items-center justify-between gap-2 border-t border-rule/50 pt-2">
            <span class="text-[11px] font-medium text-muted">Số&nbsp;lượng:</span>
            <div class="inline-flex items-center gap-1">
              <button
                type="button"
                data-bk-qty-dec="${idx}"
                aria-label="Giảm số lượng"
                class="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-rule bg-paper text-sm font-bold text-ink hover:border-accent"
              >−</button>
              <input
                type="number"
                inputmode="numeric"
                min="1"
                max="500"
                data-bk-qty-input="${idx}"
                value="${it.qty}"
                aria-label="Số lượng áo"
                class="h-8 w-14 rounded-lg border border-rule bg-paper text-center font-mono text-xs font-bold text-ink focus:border-accent focus:outline-none"
              />
              <button
                type="button"
                data-bk-qty-inc="${idx}"
                aria-label="Tăng số lượng"
                class="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-rule bg-paper text-sm font-bold text-ink hover:border-accent"
              >+</button>
            </div>
          </div>
        </div>
      `;
    })
    .join('');

  listEl.querySelectorAll<HTMLImageElement>('img[data-bk-thumb]').forEach((img) => {
    img.addEventListener('error', () => img.classList.add('hidden'), { once: true });
  });

  syncQtyBanner();
}

function renderDeliverySection(): void {
  const root = rt.root;
  if (!root) return;
  const optsWrap = root.querySelector<HTMLElement>('#bk-delivery-options');
  const addrWrap = root.querySelector<HTMLElement>('#bk-address-wrap');
  const addrInput = root.querySelector<HTMLInputElement>('#bk-address');
  const shopNote = root.querySelector<HTMLElement>('#bk-shop-pickup-note');
  if (!optsWrap) return;

  if (rt.deliveryOptions.length <= 1) {
    const only = rt.deliveryOptions[0] || 'Ghé shop';
    rt.selectedDelivery = only;
    optsWrap.innerHTML = `<div class="rounded-xl border border-accent bg-accent/10 px-3 py-2 text-xs font-semibold text-ink">✓ ${formatVietnameseInlineHtml(only)}</div>`;
  } else {
    optsWrap.innerHTML = `<div class="grid grid-cols-2 gap-2">${rt.deliveryOptions
      .map((way) => {
        const active = rt.selectedDelivery === way;
        const cls = active
          ? 'border-accent bg-accent/14 text-ink font-semibold'
          : 'border-rule bg-paper-2/70 text-muted hover:border-accent hover:text-ink';
        const ico = way === 'Giao tận nơi' ? '🚚' : '🏪';
        return `
          <button
            type="button"
            data-bk-delivery-val="${escapeHtml(way)}"
            aria-pressed="${active ? 'true' : 'false'}"
            class="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs transition-colors ${cls}"
          >
            <span aria-hidden="true">${ico}</span>
            <span>${formatVietnameseInlineHtml(way)}</span>
          </button>
        `;
      })
      .join('')}</div>`;
  }

  const needsAddr = rt.selectedDelivery === 'Giao tận nơi';
  addrWrap?.classList.toggle('hidden', !needsAddr);
  if (addrInput) addrInput.required = needsAddr;
  shopNote?.classList.toggle('hidden', rt.selectedDelivery !== 'Ghé shop');
}

function showView(mode: 'form' | 'success' | 'fallback'): void {
  const root = rt.root;
  if (!root) return;
  root.querySelector<HTMLElement>('#bk-form-view')?.classList.toggle('hidden', mode !== 'form');
  root.querySelector<HTMLElement>('#bk-footer-bar')?.classList.toggle('hidden', mode !== 'form');
  root.querySelector<HTMLElement>('#bk-success-view')?.classList.toggle('hidden', mode !== 'success');
  root.querySelector<HTMLElement>('#bk-fallback-view')?.classList.toggle('hidden', mode !== 'fallback');
}

function renderSuccessView(res: BookingServerResponse, formVals: ReturnType<typeof collectCurrentFormValues>): void {
  const root = rt.root;
  if (!root) return;
  const orderId = String(res.orderId || '').trim();
  const codeEl = root.querySelector<HTMLElement>('#bk-ok-order-id');
  if (codeEl) codeEl.textContent = orderId || 'BOOK';

  const summaryEl = root.querySelector<HTMLElement>('#bk-ok-summary');
  if (summaryEl) {
    const qty = getTotalQty();
    const names = rt.items.map((it) => it.code || it.name).filter(Boolean).join(', ');
    summaryEl.textContent = `${names || 'Đơn đặt áo'} • ${qty} áo • ${formVals.delivery}`;
  }

  const kolOkEl = root.querySelector<HTMLElement>('#bk-ok-kol-applied');
  if (kolOkEl) {
    if (res.kolCode) {
      kolOkEl.innerHTML = formatVietnameseInlineHtml(`🎁 Đã áp dụng mã ưu đãi KOL: ${res.kolCode}`);
      kolOkEl.classList.remove('hidden');
    } else {
      kolOkEl.classList.add('hidden');
    }
  }

  const kolWarnEl = root.querySelector<HTMLElement>('#bk-ok-kol-invalid');
  if (kolWarnEl) {
    if (res.kolInvalid) {
      kolWarnEl.innerHTML = formatReadableCopyHtml(
        'Mã KOL bạn nhập chưa đúng hoặc đã hết hạn, nhưng đơn đặt áo của bạn vẫn đã được shop ghi nhận bình thường nhé.',
      );
      kolWarnEl.classList.remove('hidden');
    } else {
      kolWarnEl.classList.add('hidden');
    }
  }

  const customImgOkEl = root.querySelector<HTMLElement>('#bk-ok-custom-img');
  if (customImgOkEl) {
    customImgOkEl.classList.toggle('hidden', !hasAnyCustomImage());
  }

  const copyBtn = root.querySelector<HTMLButtonElement>('#bk-ok-copy-btn');
  if (copyBtn) {
    copyBtn.textContent = 'Chép mã';
    copyBtn.onclick = async () => {
      if (!orderId) return;
      try {
        await navigator.clipboard.writeText(orderId);
        copyBtn.textContent = '✓ Đã chép';
        showGlobalToast(`✓ Đã chép mã đơn ${orderId}`);
        window.setTimeout(() => {
          copyBtn.textContent = 'Chép mã';
        }, 1800);
      } catch {}
    };
  }

  const zaloBtn = root.querySelector<HTMLButtonElement>('#bk-ok-zalo-btn');
  if (zaloBtn) {
    zaloBtn.onclick = () => {
      const msg = buildBookingZaloMessage({
        orderId,
        items: rt.items,
        name: formVals.name,
        phone: formVals.phone,
        delivery: formVals.delivery,
        address: formVals.address,
        note: formVals.note,
        pageUrl: rt.pageUrl,
        explicitKolCode: res.kolCode ? res.kolCode : res.kolInvalid ? '' : undefined,
      });
      openZaloWithPrefilledMessage(msg, `Đơn ${orderId}`);
    };
  }

  showView('success');
}

function renderFallbackView(opts: {
  reasonText: string;
  zaloMessage: string;
  canRetry: boolean;
  autoOpenZalo: boolean;
}): void {
  const root = rt.root;
  if (!root) return;

  const reasonEl = root.querySelector<HTMLElement>('#bk-fb-reason');
  if (reasonEl) {
    reasonEl.innerHTML = formatReadableCopyHtml(opts.reasonText);
  }

  const previewEl = root.querySelector<HTMLTextAreaElement>('#bk-fb-message');
  if (previewEl) {
    previewEl.value = opts.zaloMessage;
  }

  const openBtn = root.querySelector<HTMLButtonElement>('#bk-fb-open-zalo-btn');
  if (openBtn) {
    openBtn.onclick = () => {
      const msg = previewEl?.value || opts.zaloMessage;
      openZaloWithPrefilledMessage(msg, 'Chuyển Zalo');
    };
  }

  const copyBtn = root.querySelector<HTMLButtonElement>('#bk-fb-copy-btn');
  if (copyBtn) {
    copyBtn.textContent = 'Chép tin nhắn';
    copyBtn.onclick = async () => {
      const msg = previewEl?.value || opts.zaloMessage;
      try {
        await navigator.clipboard.writeText(msg);
        copyBtn.textContent = '✓ Đã chép tin';
        showGlobalToast('✓ Đã chép sẵn tin nhắn đặt áo');
        window.setTimeout(() => {
          copyBtn.textContent = 'Chép tin nhắn';
        }, 1800);
      } catch {}
    };
  }

  const retryBtn = root.querySelector<HTMLButtonElement>('#bk-fb-retry-btn');
  if (retryBtn) {
    retryBtn.classList.toggle('hidden', !opts.canRetry);
    retryBtn.onclick = () => {
      showView('form');
      void handleSubmitForm();
    };
  }

  const editBtn = root.querySelector<HTMLButtonElement>('#bk-fb-edit-btn');
  if (editBtn) {
    editBtn.onclick = () => {
      showView('form');
    };
  }

  showView('fallback');

  if (opts.autoOpenZalo) {
    const cfg = readHostConfig();
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        void navigator.clipboard.writeText(opts.zaloMessage).catch(() => {});
      }
    } catch {}
    window.open(cfg.zaloUrl, '_blank', 'noopener,noreferrer');
  }
}

function setSubmittingState(busy: boolean): void {
  rt.submitting = busy;
  const root = rt.root;
  if (!root) return;
  const btn = root.querySelector<HTMLButtonElement>('#bk-submit-btn');
  if (!btn) return;
  btn.disabled = busy;
  btn.textContent = busy ? '⏳ Đang gửi đơn cho shop...' : 'Gửi thông tin đặt áo';
}

async function handleSubmitForm(): Promise<void> {
  if (rt.submitting || !rt.root) return;
  clearAllFieldErrors();

  const vals = collectCurrentFormValues();

  // Kiểm tra nhanh phía trình duyệt (khớp đúng parseBooking_ ở máy chủ)
  if (rt.items.length === 0) {
    showFieldError('items', 'Bạn chọn mẫu áo trước nhé.');
    return;
  }
  if (rt.items.length > BOOKING_MAX_LINES || rt.overflowItems.length > 0) {
    const totalLines = rt.items.length + rt.overflowItems.length;
    showFieldError(
      'items',
      `Mỗi đơn trên web tối đa ${BOOKING_MAX_LINES} mẫu (bạn đang chọn ${totalLines} mẫu). Bạn nhắn Zalo để shop nhận trọn bộ nhé.`,
    );
    return;
  }
  const totalQty = getTotalQty();
  if (totalQty > rt.maxQty) {
    showFieldError('qty', `Mỗi đơn trên web tối đa ${rt.maxQty} áo. Bạn nhắn Zalo để shop làm đơn lớn nhé.`);
    return;
  }
  if (!vals.name) {
    showFieldError('name', 'Bạn cho shop xin tên nhé.');
    return;
  }
  if (!isValidBookingPhone(vals.phone)) {
    showFieldError('phone', 'Số điện thoại chưa đúng, bạn xem lại nhé.');
    return;
  }
  if (rt.askEmail !== 'Không hỏi') {
    if (!vals.email && rt.askEmail === 'Bắt buộc') {
      showFieldError('email', 'Bạn cho shop xin email nhé.');
      return;
    }
    if (vals.email && !isValidBookingEmail(vals.email)) {
      showFieldError('email', 'Email chưa đúng, bạn xem lại nhé.');
      return;
    }
  }
  if (rt.deliveryOptions.length > 1 && !rt.deliveryOptions.includes(vals.delivery)) {
    showFieldError('delivery', 'Bạn chọn cách nhận hàng nhé.');
    return;
  }
  if (vals.delivery === 'Giao tận nơi' && !vals.address) {
    showFieldError('address', 'Bạn cho shop xin địa chỉ giao hàng nhé.');
    return;
  }

  // Chụp dấu link KOL thật TRƯỚC khi ghi mã tự gõ để không làm mất kolLast/kolFirst
  const kolBefore = getKolAttribution();
  const genuineLink = hasGenuineKolLink(kolBefore);
  const kolLast = genuineLink ? kolBefore?.last?.code || '' : '';
  const kolFirst = genuineLink ? kolBefore?.first?.code || '' : '';
  const rawTypedKol = vals.kolCode.slice(0, 30);
  const cleanTypedKol = cleanKolCode(rawTypedKol);
  if (cleanTypedKol) {
    setManualKolCode(cleanTypedKol);
  }

  if (!rt.bookingId || !/^[A-Za-z0-9_-]{8,60}$/.test(rt.bookingId)) {
    rt.bookingId = generateBookingDraftId();
  }

  const hostCfg = readHostConfig();
  const zaloFallbackMsg = buildBookingZaloMessage({
    items: getAllItemsForZalo(),
    name: vals.name,
    phone: vals.phone,
    delivery: vals.delivery,
    address: vals.address,
    note: vals.note,
    pageUrl: rt.pageUrl,
    explicitKolCode: resolveKolCodeForZalo(rawTypedKol, kolBefore),
  });

  if (!hostCfg.webhook) {
    renderFallbackView({
      reasonText: 'Chưa kết nối được máy chủ nhận đơn. Shop đã soạn sẵn tin nhắn Zalo để bạn gửi ngay nhé!',
      zaloMessage: zaloFallbackMsg,
      canRetry: false,
      autoOpenZalo: true,
    });
    return;
  }

  const waitSec = rule('book.waitSeconds');
  const controller = new AbortController();
  rt.abortController = controller;
  let timedOut = false;
  const timeoutId = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, waitSec * 1000);

  setSubmittingState(true);

  try {
    const payload = {
      action: 'submitBooking',
      data: {
        bookingId: rt.bookingId,
        name: cleanClientText(vals.name, 80),
        phone: cleanClientText(vals.phone, 30),
        email: rt.askEmail === 'Không hỏi' ? '' : vals.email.toLowerCase().slice(0, 120),
        delivery: cleanClientText(vals.delivery, 40),
        address: vals.delivery === 'Giao tận nơi' ? cleanClientText(vals.address, 250) : '',
        note: cleanClientText(vals.note, 500),
        items: rt.items.map((it) => ({
          code: cleanClientText(it.code, 60),
          name: cleanClientText(it.name, 120),
          color: cleanClientText(it.color, 40),
          size: cleanClientText(it.size, 20),
          qty: Math.max(1, Math.floor(Number(it.qty) || 1)),
          note: cleanClientText(it.note, 200),
        })),
        kolCode: rawTypedKol,
        kolLast,
        kolFirst,
        marketingOk: Boolean(vals.marketingOk),
        website: vals.website,
      },
    };

    const res = await fetch(hostCfg.webhook, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error('HTTP_ERROR');
    }

    const data = (await res.json()) as BookingServerResponse;
    if (!rt.isOpen || !rt.root) return;

    if (data && data.ok === true && data.orderId) {
      rt.lastSucceeded = true;
      rt.bookingId = '';
      if (!data.duplicate) {
        try {
          const primaryCode = getPrimaryCode() || 'web';
          (window as unknown as { __ITSME_TRACK__?: (ev: string, meta?: Record<string, string>) => void }).__ITSME_TRACK__?.(
            'booking_submit',
            {
              targetId: primaryCode.slice(0, 80),
              label: `${data.orderId} • ${totalQty} áo`.slice(0, 140),
            },
          );
        } catch {}
      }
      renderSuccessView(data, vals);
      return;
    }

    if (data && data.ok === false && data.field && data.field !== 'bookingId') {
      if (showFieldError(data.field, data.error || 'Bạn kiểm tra lại thông tin ô này nhé.')) {
        return;
      }
    }

    const reasonText = data?.limited
      ? data.error || 'Shop đã nhận đơn của số này rồi. Cần thêm hoặc sửa, bạn nhắn Zalo giúp shop nhé.'
      : data?.disabled
        ? 'Đặt áo nhanh trên web đang tạm tắt. Shop đã soạn sẵn tin nhắn Zalo để bạn gửi ngay nhé!'
        : 'Shop chưa nhận được đơn qua web lúc này. Shop đã soạn sẵn tin nhắn Zalo để bạn gửi ngay nhé!';

    renderFallbackView({
      reasonText,
      zaloMessage: zaloFallbackMsg,
      canRetry: !data?.limited && !data?.disabled,
      autoOpenZalo: true,
    });
  } catch {
    if (!rt.isOpen || !rt.root) return;
    const reasonText = timedOut
      ? `Hệ thống phản hồi chậm quá ${waitSec} giây. Shop đã soạn sẵn tin nhắn Zalo để bạn gửi ngay (hoặc thử gửi lại mà không lo trùng đơn) nhé!`
      : 'Mạng đang chập chờn nên chưa gửi được đơn. Shop đã soạn sẵn tin nhắn Zalo để bạn gửi ngay nhé!';
    renderFallbackView({
      reasonText,
      zaloMessage: zaloFallbackMsg,
      canRetry: true,
      autoOpenZalo: true,
    });
  } finally {
    window.clearTimeout(timeoutId);
    if (rt.abortController === controller) {
      rt.abortController = null;
    }
    setSubmittingState(false);
  }
}

function buildDrawerDom(): HTMLDivElement {
  const hostCfg = readHostConfig();
  const kolAttr = getKolAttribution();
  const hasKolLink = hasGenuineKolLink(kolAttr);
  const linkKolCode = resolveWinningLinkKol(kolAttr);
  const manualKolPrefill = kolAttr?.manualCode || '';
  const kolBadgePerk = kolAttr?.perkVi && kolAttr.code === linkKolCode ? ` — ${kolAttr.perkVi}` : '';

  const showEmail = rt.askEmail !== 'Không hỏi';
  const emailRequired = rt.askEmail === 'Bắt buộc';

  const overlay = document.createElement('div');
  overlay.id = DRAWER_ID;
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-labelledby', 'bk-drawer-title');
  overlay.className = 'fixed inset-0 z-[200] flex justify-end bg-black/72 backdrop-blur-[2px]';

  overlay.innerHTML = `
    <div class="itsme-booking-panel relative flex h-[100dvh] w-full max-w-full flex-col overflow-x-hidden border-l border-rule bg-paper text-ink shadow-2xl sm:max-w-[27.5rem]">
      <!-- Sticky Header -->
      <div class="flex items-start justify-between gap-3 border-b border-rule/80 bg-paper px-3.5 py-3 sm:px-5 sm:py-3.5">
        <div class="min-w-0">
          <h2 id="bk-drawer-title" class="font-display text-lg font-semibold leading-tight text-ink sm:text-xl">
            📝 Đặt&nbsp;áo nhanh
          </h2>
          <p class="copy-balance mt-0.5 text-[11.5px] leading-snug text-muted">
            ${formatVietnameseInlineHtml('Shop báo giá qua Zalo — không cần thanh toán trước.')}
          </p>
        </div>
        <button
          id="bk-close-btn"
          type="button"
          aria-label="Đóng ngăn kéo đặt áo"
          class="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-rule bg-paper-2 text-sm text-muted transition-colors hover:border-accent hover:text-ink"
        >✕</button>
      </div>

      <!-- Scrollable Body -->
      <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3.5 py-3.5 sm:px-5 sm:py-4">
        <!-- 1. FORM VIEW -->
        <form id="bk-form-view" novalidate class="space-y-3.5">
          <!-- Selected Items -->
          <section id="bk-items-wrap" class="space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-1.5">
              <span class="text-xs font-semibold text-ink">Mẫu áo đã chọn</span>
              <span id="bk-total-qty-pill" class="text-[11px] text-muted"></span>
            </div>
            <div id="bk-items-list" class="space-y-2.5"></div>
            <p data-bk-err="items" role="alert" class="hidden text-xs font-medium text-rose-400"></p>

            <!-- Custom image privacy note (no public upload) -->
            <div id="bk-custom-img-note" class="hidden rounded-xl border border-sky-400/40 bg-sky-500/10 px-3 py-2 text-[11.5px] leading-relaxed text-ink">
              ${formatReadableCopyHtml(
                '📎 Ảnh riêng bạn chọn không tải lên kho công khai. Sau khi gửi đơn, bạn gửi ảnh gốc qua Zalo để shop in sắc nét nhất nhé!',
              )}
            </div>

            <!-- Over maxQty Zalo Invite -->
            <div id="bk-qty-over-box" class="hidden rounded-xl border border-amber-400/50 bg-amber-400/12 p-3 text-xs space-y-2">
              <div id="bk-qty-over-text" class="copy-readable leading-relaxed text-ink">
                ${formatReadableCopyHtml(
                  `Mỗi đơn trên web tối đa ${rt.maxQty} áo. Cần đặt số lượng lớn hơn, bạn nhắn Zalo để shop báo giá tốt & hỗ trợ nhanh nhé!`,
                )}
              </div>
              <button
                id="bk-bulk-zalo-btn"
                type="button"
                class="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full bg-accent px-3.5 py-2 text-xs font-semibold text-[var(--color-on-accent)] transition-opacity hover:opacity-90"
              >
                💬 Nhắn&nbsp;Zalo đặt số&nbsp;lượng lớn
              </button>
            </div>
          </section>

          <!-- Customer Contact -->
          <section class="space-y-2.5 border-t border-rule/60 pt-3">
            <div>
              <label for="bk-name" class="mb-1 block text-xs font-medium text-ink">
                Họ và tên <span class="text-rose-400">*</span>
              </label>
              <input
                id="bk-name"
                name="name"
                type="text"
                required
                maxlength="80"
                autocomplete="name"
                data-bk-field-input
                placeholder="VD: Minh Anh"
                class="w-full min-w-0 rounded-xl border border-rule bg-paper-2/80 px-3 py-2 text-sm text-ink placeholder:text-muted/55 focus:border-accent focus:outline-none"
              />
              <p data-bk-err="name" role="alert" class="mt-1 hidden text-xs font-medium text-rose-400"></p>
            </div>

            <div>
              <label for="bk-phone" class="mb-1 block text-xs font-medium text-ink">
                Số điện thoại / Zalo <span class="text-rose-400">*</span>
              </label>
              <input
                id="bk-phone"
                name="phone"
                type="tel"
                inputmode="tel"
                required
                maxlength="30"
                autocomplete="tel"
                data-bk-field-input
                placeholder="VD: 0905 123 456"
                class="w-full min-w-0 rounded-xl border border-rule bg-paper-2/80 px-3 py-2 text-sm text-ink placeholder:text-muted/55 focus:border-accent focus:outline-none"
              />
              <p class="mt-0.5 text-[11px] text-muted">Shop sẽ nhắn&nbsp;Zalo số này để báo&nbsp;giá.</p>
              <p data-bk-err="phone" role="alert" class="mt-1 hidden text-xs font-medium text-rose-400"></p>
            </div>

            <div id="bk-email-wrap" class="${showEmail ? '' : 'hidden'}">
              <label for="bk-email" class="mb-1 block text-xs font-medium text-ink">
                Email ${
                  emailRequired
                    ? '<span class="text-rose-400">*</span>'
                    : '<span class="font-normal text-muted">(không&nbsp;bắt&nbsp;buộc)</span>'
                }
              </label>
              <input
                id="bk-email"
                name="email"
                type="email"
                maxlength="120"
                autocomplete="email"
                ${emailRequired ? 'required' : ''}
                data-bk-field-input
                placeholder="tenban@gmail.com"
                class="w-full min-w-0 rounded-xl border border-rule bg-paper-2/80 px-3 py-2 text-sm text-ink placeholder:text-muted/55 focus:border-accent focus:outline-none"
              />
              <p data-bk-err="email" role="alert" class="mt-1 hidden text-xs font-medium text-rose-400"></p>
            </div>
          </section>

          <!-- Delivery -->
          <section id="bk-delivery-wrap" class="space-y-2 border-t border-rule/60 pt-3">
            <span class="block text-xs font-medium text-ink">Cách nhận hàng</span>
            <div id="bk-delivery-options"></div>
            <p data-bk-err="delivery" role="alert" class="hidden text-xs font-medium text-rose-400"></p>

            <p id="bk-shop-pickup-note" class="rounded-xl border border-rule/70 bg-paper-2/60 px-3 py-2 text-[11.5px] leading-snug text-muted">
              📍 ${formatVietnameseInlineHtml('Nhận trực tiếp tại')} <a href="${escapeHtml(getLiveMapsUrl())}" data-maps-link data-track-place="booking" target="_blank" rel="noopener noreferrer" class="font-medium text-ink underline decoration-rule underline-offset-2 transition-colors hover:text-accent">${formatVietnameseInlineHtml(`cửa hàng ITSME — ${SITE_CONFIG.addressVi}`)}</a>.
            </p>

            <div id="bk-address-wrap" class="hidden space-y-1">
              <label for="bk-address" class="block text-xs font-medium text-ink">
                Địa chỉ giao hàng <span class="text-rose-400">*</span>
              </label>
              <input
                id="bk-address"
                name="address"
                type="text"
                maxlength="250"
                autocomplete="street-address"
                data-bk-field-input
                placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành..."
                class="w-full min-w-0 rounded-xl border border-rule bg-paper-2/80 px-3 py-2 text-sm text-ink placeholder:text-muted/55 focus:border-accent focus:outline-none"
              />
              <p data-bk-err="address" role="alert" class="hidden text-xs font-medium text-rose-400"></p>
            </div>
          </section>

          <!-- Note & KOL Code -->
          <section class="space-y-2.5 border-t border-rule/60 pt-3">
            <div>
              <label for="bk-note" class="mb-1 block text-xs font-medium text-ink">
                Ghi chú thêm <span class="font-normal text-muted">(không&nbsp;bắt&nbsp;buộc)</span>
              </label>
              <textarea
                id="bk-note"
                name="note"
                rows="2"
                maxlength="500"
                placeholder="VD: chiều cao/cân nặng để shop tư vấn size, ngày cần nhận áo..."
                class="w-full min-w-0 rounded-xl border border-rule bg-paper-2/80 px-3 py-2 text-xs text-ink placeholder:text-muted/55 focus:border-accent focus:outline-none sm:text-sm"
              >${escapeHtml(rt.extraNote)}</textarea>
            </div>

            <div>
              <label for="bk-kol-code" class="mb-1 block text-xs font-medium text-ink">
                Mã ưu&nbsp;đãi / KOL <span class="font-normal text-muted">(không&nbsp;bắt&nbsp;buộc)</span>
              </label>
              ${
                hasKolLink && linkKolCode
                  ? `<p class="mb-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-medium text-emerald-400">
                      🎁 ${formatVietnameseInlineHtml(`Đã tự động ghi nhận ưu đãi từ link KOL: ${linkKolCode}${kolBadgePerk}`)}
                    </p>`
                  : ''
              }
              <input
                id="bk-kol-code"
                name="kolCode"
                type="text"
                maxlength="30"
                autocomplete="off"
                value="${escapeHtml(manualKolPrefill)}"
                placeholder="${hasKolLink ? 'Nhập mã khác nếu có (để trống vẫn giữ ưu đãi trên)' : 'Nhập mã KOL nếu có'}"
                class="w-full min-w-0 rounded-xl border border-rule bg-paper-2/80 px-3 py-2 text-xs uppercase text-ink placeholder:normal-case placeholder:text-muted/55 focus:border-accent focus:outline-none sm:text-sm"
              />
            </div>

            <!-- Honeypot (ẩn với khách thật, chặn bot tự điền) -->
            <input
              id="bk-website"
              name="website"
              type="text"
              tabindex="-1"
              autocomplete="off"
              aria-hidden="true"
              value=""
              style="position:absolute;left:-9999px;width:1px;height:1px;opacity:0;pointer-events:none;"
            />
          </section>

          <!-- Consent & Policy (không tích sẵn) -->
          <section class="space-y-2 border-t border-rule/60 pt-3">
            <label for="bk-marketing-ok" class="flex cursor-pointer items-start gap-2 text-xs leading-snug text-muted hover:text-ink">
              <input
                id="bk-marketing-ok"
                name="marketingOk"
                type="checkbox"
                class="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-rule accent-accent"
              />
              <span>${formatVietnameseInlineHtml('Nhận ưu đãi qua email, Zalo (không bắt buộc)')}</span>
            </label>
            <p class="copy-balance text-[11px] leading-relaxed text-muted">
              Khi gửi đơn, bạn đồng&nbsp;ý với
              <a
                href="${escapeHtml(hostCfg.privacyUrl)}"
                target="_blank"
                rel="noopener noreferrer"
                class="font-medium text-ink underline decoration-rule underline-offset-2 hover:text-accent"
              >Chính&nbsp;sách bảo&nbsp;mật</a>
              của&nbsp;ITSME.
            </p>
          </section>
        </form>

        <!-- 2. SUCCESS VIEW -->
        <div id="bk-success-view" class="hidden space-y-4 py-3 text-center">
          <div class="rounded-2xl border border-emerald-500/45 bg-emerald-500/10 p-4 space-y-3">
            <div class="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/20 text-2xl" aria-hidden="true">✓</div>
            <h3 class="font-display text-lg font-semibold text-ink">Đã gửi đơn thành&nbsp;công!</h3>
            <div class="copy-readable space-y-1 text-xs leading-relaxed text-muted">
              ${formatReadableCopyHtml(
                'Shop đã nhận thông tin đặt áo của bạn (trạng thái: Chờ xác nhận). Shop báo giá qua Zalo và xác nhận size/màu với bạn sớm nhất nhé!',
              )}
            </div>

            <div class="rounded-xl border border-dashed border-accent/60 bg-paper px-3 py-2.5">
              <p class="text-[11px] text-muted">Mã đơn của&nbsp;bạn:</p>
              <div class="mt-1 flex items-center justify-center gap-2">
                <span id="bk-ok-order-id" class="font-mono text-base font-extrabold tracking-wide text-accent">BOOK</span>
                <button
                  id="bk-ok-copy-btn"
                  type="button"
                  class="cursor-pointer rounded-md border border-rule bg-paper-2 px-2 py-0.5 text-[11px] font-semibold text-ink hover:border-accent hover:text-accent"
                >Chép mã</button>
              </div>
              <p id="bk-ok-summary" class="mt-1.5 text-[11px] text-muted"></p>
            </div>

            <p id="bk-ok-kol-applied" class="hidden rounded-xl border border-emerald-500/35 bg-emerald-500/12 px-3 py-1.5 text-xs font-medium text-emerald-400"></p>
            <div id="bk-ok-kol-invalid" class="hidden rounded-xl border border-amber-400/45 bg-amber-400/10 px-3 py-2 text-left text-[11.5px] leading-relaxed text-ink"></div>
            <div id="bk-ok-custom-img" class="hidden rounded-xl border border-sky-400/40 bg-sky-500/10 px-3 py-2 text-left text-[11.5px] leading-relaxed text-ink">
              ${formatReadableCopyHtml('📎 Đơn của bạn có ảnh riêng — bạn bấm nút Zalo bên dưới để gửi kèm ảnh gốc cho shop in nét nhất nhé!')}
            </div>
          </div>

          <div class="flex flex-col gap-2">
            <button
              id="bk-ok-zalo-btn"
              type="button"
              class="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-accent px-4 py-2.5 text-xs font-semibold text-[var(--color-on-accent)] shadow-md transition-opacity hover:opacity-90 sm:text-sm"
            >
              💬 Nhắn thêm qua&nbsp;Zalo (${escapeHtml(hostCfg.zaloPhone)})
            </button>
            <button
              id="bk-ok-close-btn"
              type="button"
              class="inline-flex w-full cursor-pointer items-center justify-center rounded-full border border-rule bg-paper-2 px-4 py-2 text-xs font-medium text-ink hover:border-accent"
            >
              Đóng
            </button>
          </div>
        </div>

        <!-- 3. ZALO FALLBACK VIEW -->
        <div id="bk-fallback-view" class="hidden space-y-3.5 py-2">
          <div class="rounded-2xl border border-amber-400/50 bg-amber-400/10 p-3.5 space-y-2">
            <p class="text-xs font-bold text-ink">💬 Chuyển nhanh sang Zalo để gửi đơn</p>
            <div id="bk-fb-reason" class="copy-readable text-xs leading-relaxed text-ink/90"></div>
          </div>

          <div class="space-y-1">
            <label for="bk-fb-message" class="block text-[11px] font-medium text-muted">
              Nội dung tin&nbsp;nhắn đã soạn&nbsp;sẵn (bạn có thể sửa trước khi chép):
            </label>
            <textarea
              id="bk-fb-message"
              rows="6"
              class="w-full min-w-0 rounded-xl border border-rule bg-paper-2/80 p-2.5 text-xs leading-relaxed text-ink focus:border-accent focus:outline-none"
            ></textarea>
          </div>

          <div class="flex flex-col gap-2">
            <button
              id="bk-fb-open-zalo-btn"
              type="button"
              class="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-accent px-4 py-2.5 text-xs font-semibold text-[var(--color-on-accent)] shadow-md transition-opacity hover:opacity-90 sm:text-sm"
            >
              💬 Mở Zalo &amp; Gửi tin đã soạn&nbsp;sẵn
            </button>
            <div class="grid grid-cols-2 gap-2">
              <button
                id="bk-fb-copy-btn"
                type="button"
                class="inline-flex cursor-pointer items-center justify-center rounded-full border border-rule bg-paper-2 px-3 py-2 text-xs font-medium text-ink hover:border-accent"
              >
                Chép tin nhắn
              </button>
              <button
                id="bk-fb-retry-btn"
                type="button"
                class="inline-flex cursor-pointer items-center justify-center rounded-full border border-accent/60 bg-paper px-3 py-2 text-xs font-semibold text-accent hover:bg-accent/10"
              >
                ↻ Thử gửi lại
              </button>
            </div>
            <button
              id="bk-fb-edit-btn"
              type="button"
              class="cursor-pointer py-1 text-center text-[11.5px] text-muted underline decoration-rule underline-offset-2 hover:text-ink"
            >
              ← Quay lại sửa thông tin
            </button>
          </div>
        </div>
      </div>

      <!-- Sticky Footer (Form View only) -->
      <div id="bk-footer-bar" class="border-t border-rule/80 bg-paper px-3.5 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] space-y-2 sm:px-5 sm:pt-3">
        <div class="rounded-xl border border-accent/35 bg-accent/10 px-3 py-1.5 text-center text-[11.5px] font-medium text-ink">
          💬 ${formatVietnameseInlineHtml('Shop báo giá qua Zalo — không thu tiền trên web.')}
        </div>
        <button
          id="bk-submit-btn"
          type="submit"
          form="bk-form-view"
          class="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-accent px-4 py-2.5 text-sm font-semibold text-[var(--color-on-accent)] shadow-md transition-opacity hover:opacity-92 disabled:cursor-not-allowed disabled:opacity-60"
        >
          Gửi thông tin đặt áo
        </button>
        <button
          id="bk-direct-zalo-btn"
          type="button"
          class="block w-full cursor-pointer py-0.5 text-center text-[11.5px] text-muted transition-colors hover:text-accent"
        >
          Hoặc nhắn trực tiếp qua&nbsp;Zalo (${escapeHtml(hostCfg.zaloPhone)}) →
        </button>
      </div>
    </div>
  `;

  // Bind interactions
  overlay.addEventListener('click', (ev) => {
    if (ev.target === overlay) closeQuickBookingDrawer();
  });

  overlay.querySelector<HTMLButtonElement>('#bk-close-btn')?.addEventListener('click', closeQuickBookingDrawer);
  overlay.querySelector<HTMLButtonElement>('#bk-ok-close-btn')?.addEventListener('click', closeQuickBookingDrawer);

  const form = overlay.querySelector<HTMLFormElement>('#bk-form-view');
  form?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    void handleSubmitForm();
  });

  overlay.querySelector<HTMLButtonElement>('#bk-direct-zalo-btn')?.addEventListener('click', () => {
    const vals = collectCurrentFormValues();
    const kolAttrCur = getKolAttribution();
    const msg = buildBookingZaloMessage({
      items: getAllItemsForZalo(),
      name: vals.name,
      phone: vals.phone,
      delivery: vals.delivery,
      address: vals.address,
      note: vals.note,
      pageUrl: rt.pageUrl,
      explicitKolCode: resolveKolCodeForZalo(vals.kolCode, kolAttrCur),
    });
    openZaloWithPrefilledMessage(msg, 'Nhắn Zalo trực tiếp');
  });

  overlay.querySelector<HTMLButtonElement>('#bk-bulk-zalo-btn')?.addEventListener('click', () => {
    const vals = collectCurrentFormValues();
    const kolAttrCur = getKolAttribution();
    const msg = buildBookingZaloMessage({
      items: getAllItemsForZalo(),
      name: vals.name,
      phone: vals.phone,
      delivery: vals.delivery,
      address: vals.address,
      note: vals.note,
      pageUrl: rt.pageUrl,
      explicitKolCode: resolveKolCodeForZalo(vals.kolCode, kolAttrCur),
    });
    openZaloWithPrefilledMessage(msg, 'Đơn số lượng lớn');
  });

  const clearItemsErr = () => {
    const errEl = overlay.querySelector<HTMLElement>('[data-bk-err="items"]');
    if (errEl) {
      errEl.textContent = '';
      errEl.classList.add('hidden');
    }
  };

  // Delegated events inside items list (size pills, qty stepper, color, remove)
  const itemsList = overlay.querySelector<HTMLElement>('#bk-items-list');
  itemsList?.addEventListener('click', (ev) => {
    const target = ev.target as HTMLElement | null;
    if (!target) return;

    const sizeBtn = target.closest<HTMLButtonElement>('[data-bk-size-idx]');
    if (sizeBtn) {
      const idx = Number(sizeBtn.dataset.bkSizeIdx);
      const val = sizeBtn.dataset.bkSizeVal || '';
      if (rt.items[idx]) {
        rt.items[idx].size = val;
        clearItemsErr();
        renderItemsSection();
      }
      return;
    }

    const decBtn = target.closest<HTMLButtonElement>('[data-bk-qty-dec]');
    if (decBtn) {
      const idx = Number(decBtn.dataset.bkQtyDec);
      if (rt.items[idx]) {
        rt.items[idx].qty = Math.max(1, rt.items[idx].qty - 1);
        if (getTotalQty() <= rt.maxQty) rt.qtyOverAttempted = false;
        clearItemsErr();
        renderItemsSection();
      }
      return;
    }

    const incBtn = target.closest<HTMLButtonElement>('[data-bk-qty-inc]');
    if (incBtn) {
      const idx = Number(incBtn.dataset.bkQtyInc);
      if (rt.items[idx]) {
        if (getTotalQty() >= rt.maxQty) {
          rt.qtyOverAttempted = true;
          syncQtyBanner();
          overlay.querySelector<HTMLElement>('#bk-qty-over-box')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          return;
        }
        rt.items[idx].qty += 1;
        clearItemsErr();
        renderItemsSection();
      }
      return;
    }

    const remBtn = target.closest<HTMLButtonElement>('[data-bk-remove-idx]');
    if (remBtn && rt.items.length > 1) {
      const idx = Number(remBtn.dataset.bkRemoveIdx);
      if (idx >= 0 && idx < rt.items.length) {
        rt.items.splice(idx, 1);
        if (getTotalQty() <= rt.maxQty) rt.qtyOverAttempted = false;
        clearItemsErr();
        renderItemsSection();
      }
    }
  });

  itemsList?.addEventListener('input', (ev) => {
    const target = ev.target as HTMLInputElement | null;
    if (!target) return;

    if (target.dataset.bkColorIdx !== undefined) {
      const idx = Number(target.dataset.bkColorIdx);
      if (rt.items[idx]) {
        rt.items[idx].color = target.value.slice(0, 40);
      }
      return;
    }

    if (target.dataset.bkQtyInput !== undefined) {
      const idx = Number(target.dataset.bkQtyInput);
      if (rt.items[idx]) {
        const parsed = parseInt(target.value, 10);
        if (Number.isFinite(parsed) && parsed >= 1) {
          rt.items[idx].qty = Math.min(500, parsed);
          rt.qtyOverAttempted = getTotalQty() > rt.maxQty;
          clearItemsErr();
          syncQtyBanner();
        }
      }
    }
  });

  itemsList?.addEventListener('change', (ev) => {
    const target = ev.target as HTMLInputElement | null;
    if (!target || target.dataset.bkQtyInput === undefined) return;
    const idx = Number(target.dataset.bkQtyInput);
    if (rt.items[idx]) {
      const parsed = parseInt(target.value, 10);
      const safe = Number.isFinite(parsed) && parsed >= 1 ? Math.min(500, parsed) : 1;
      rt.items[idx].qty = safe;
      target.value = String(safe);
      rt.qtyOverAttempted = getTotalQty() > rt.maxQty;
      clearItemsErr();
      syncQtyBanner();
    }
  });

  // Delegated events inside delivery selector
  overlay.querySelector<HTMLElement>('#bk-delivery-options')?.addEventListener('click', (ev) => {
    const btn = (ev.target as HTMLElement | null)?.closest<HTMLButtonElement>('[data-bk-delivery-val]');
    if (!btn) return;
    const nextWay = btn.dataset.bkDeliveryVal || '';
    if (!nextWay || nextWay === rt.selectedDelivery) return;
    rt.selectedDelivery = nextWay;
    renderDeliverySection();
    const errEl = overlay.querySelector<HTMLElement>('[data-bk-err="delivery"]');
    if (errEl) {
      errEl.textContent = '';
      errEl.classList.add('hidden');
    }
  });

  // Clear field error immediately when user edits that field
  overlay.addEventListener('input', (ev) => {
    const inp = ev.target as HTMLElement | null;
    if (!inp || !inp.hasAttribute('data-bk-field-input')) return;
    inp.classList.remove('border-rose-500', 'ring-1', 'ring-rose-500/40');
    inp.removeAttribute('aria-invalid');
    const nameAttr = (inp as HTMLInputElement).name;
    if (nameAttr) {
      const errEl = overlay.querySelector<HTMLElement>(`[data-bk-err="${nameAttr}"]`);
      if (errEl) {
        errEl.textContent = '';
        errEl.classList.add('hidden');
      }
    }
  });

  return overlay;
}

function onCaptureKeyDown(ev: KeyboardEvent): void {
  if (ev.key !== 'Escape' || !rt.isOpen) return;
  ev.preventDefault();
  ev.stopPropagation();
  ev.stopImmediatePropagation();
  closeQuickBookingDrawer();
}

function cleanupOnPageSwap(): void {
  closeQuickBookingDrawer();
  rt.bookingId = '';
  rt.draftSignature = '';
  rt.lastSucceeded = false;
  rt.overflowItems = [];
}

function bindGlobalDrawerListeners(): void {
  if (rt.listenersBound || typeof window === 'undefined') return;
  rt.listenersBound = true;
  window.addEventListener('keydown', onCaptureKeyDown, true);
  document.addEventListener('astro:before-swap', cleanupOnPageSwap);
}

export function closeQuickBookingDrawer(): void {
  if (rt.abortController) {
    try {
      rt.abortController.abort();
    } catch {}
    rt.abortController = null;
  }
  rt.submitting = false;
  rt.isOpen = false;
  if (rt.root) {
    rt.root.remove();
    rt.root = null;
  }
  if (typeof document !== 'undefined') {
    document.body.style.overflow = '';
  }
  if (rt.lastFocusedEl && rt.lastFocusedEl.isConnected && typeof rt.lastFocusedEl.focus === 'function') {
    try {
      rt.lastFocusedEl.focus({ preventScroll: true });
    } catch {}
  }
  rt.lastFocusedEl = null;
}

export function openQuickBookingDrawer(req: BookingOpenRequest): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (!rule('book.enabled')) return;
  const place = cleanClientText(req?.place, 40) || 'Trang chi tiết';
  if (place && !rule('book.places').includes(place)) return;

  const sizes = rule('book.sizes');
  const maxQty = rule('book.maxQty');
  const deliveryOptions = rule('book.delivery');
  const askEmail = rule('book.askEmail');
  const allNormalized = normalizeIncomingItems(req?.items || [], sizes);
  if (allNormalized.length === 0) return;
  const normalizedItems = allNormalized.slice(0, BOOKING_MAX_LINES);
  const overflowItems = allNormalized.slice(BOOKING_MAX_LINES);

  const nextSig = makeDraftSignature(allNormalized, place);
  if (rt.lastSucceeded || !rt.bookingId || rt.draftSignature !== nextSig) {
    rt.bookingId = generateBookingDraftId();
    rt.draftSignature = nextSig;
    rt.lastSucceeded = false;
  }

  // Đóng ngăn kéo cũ nếu đang mở trước khi dựng lại
  if (rt.root) {
    rt.root.remove();
    rt.root = null;
  }

  rt.lastFocusedEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  rt.place = place;
  rt.pageUrl = String(req?.pageUrl || window.location.href || '').trim();
  rt.items = normalizedItems;
  rt.overflowItems = overflowItems;
  rt.sizes = sizes.length > 0 ? sizes : ['S', 'M', 'L', 'XL', '2XL'];
  rt.maxQty = maxQty;
  rt.deliveryOptions = deliveryOptions.length > 0 ? deliveryOptions : ['Ghé shop', 'Giao tận nơi'];
  rt.selectedDelivery = rt.deliveryOptions[0] || 'Ghé shop';
  rt.askEmail = askEmail;
  rt.extraNote = cleanClientText(req?.note, 500);
  rt.qtyOverAttempted = getTotalQty() > rt.maxQty || rt.overflowItems.length > 0;

  tuckFloatingWidgets();
  bindGlobalDrawerListeners();

  const overlay = buildDrawerDom();
  rt.root = overlay;
  rt.isOpen = true;
  document.body.appendChild(overlay);
  document.body.style.overflow = 'hidden';

  renderItemsSection();
  renderDeliverySection();
  showView('form');

  // Ghi nhận sự kiện mở form đặt áo (chống đếm lặp trong cùng phiên trên cùng trang)
  const primaryCode = getPrimaryCode();
  const trackTarget = primaryCode || place;
  const trackLabel = [place, primaryCode].filter(Boolean).join(': ').slice(0, 140);
  trackHabit('booking_open', trackTarget.slice(0, 80), trackLabel);

  // Chuyển focus vào nút đóng để người dùng bàn phím thao tác ngay mà không bật bàn phím ảo đột ngột trên điện thoại
  overlay.querySelector<HTMLButtonElement>('#bk-close-btn')?.focus({ preventScroll: true });
}
