/**
 * Lets the admin arrange the cotton blanks right in the list customers use (/tu-thiet-ke and the print swap box).
 * Needs the login of /admin on this browser; the Sheet checks it again on every save. Saves by itself.
 */
import { DEFAULT_BLANK_GARMENTS, type BlankGarmentPreset } from '../config/site';
import { blankToolsHtml, moveBlank, sortBlanks, type BlankMove, type BlankOrder } from './blank-order';
import { bilingualHtml } from './print-studio';

const ADMIN_TOKEN_KEY = 'itsme-admin-token-v1';
/** Tells an /admin tab that is already open about the new order */
export const BLANK_ORDER_KEY = 'itsme-blank-order-v1';
const SAVE_AFTER_MS = 1200;

const adminToken = () => {
  try {
    return localStorage.getItem(ADMIN_TOKEN_KEY) || '';
  } catch {
    return '';
  }
};
const toast = (message: string) => (window as any).__ITSME_SHOW_TOAST__?.(message);
const shop = () => document.getElementById('wishlist-modal')?.dataset;
const liveStudio = () => (window as any).__ITSME_LIVE_CONFIG__?.customPrintStudio;

/* ---------- Saving: outlives a page change, one save at a time ---------- */

let wanted: BlankOrder | null = null;
/** Settings before the first unsaved move, to go back to when the Sheet refuses */
let before: any;
let timer = 0;
let saving = false;
let showStatus: (html: string) => void = () => {};

function showEverywhere(studio: any) {
  const live = ((window as any).__ITSME_LIVE_CONFIG__ ||= {});
  live.customPrintStudio = studio;
  try {
    const key = shop()?.cacheKey || '';
    const cached = JSON.parse(localStorage.getItem(key) || 'null');
    if (cached) localStorage.setItem(key, JSON.stringify({ ...cached, customPrintStudio: studio }));
  } catch {}
  window.dispatchEvent(new CustomEvent('itsme:config-updated', { detail: live }));
}

const askBeforeLeaving = (ev: BeforeUnloadEvent) => ev.preventDefault();

function queue(order: BlankOrder) {
  if (!wanted && !saving) {
    before = liveStudio();
    window.addEventListener('beforeunload', askBeforeLeaving);
  }
  wanted = order;
  // Read by LuckyDraw.astro: settings arriving meanwhile must not bring the old order back
  (window as any).__ITSME_BLANK_SYNC_LOCK__ = true;
  showEverywhere({ ...liveStudio(), ...order });
  showStatus(bilingualHtml('⏳ Đang lưu…', '⏳ Saving…'));
  window.clearTimeout(timer);
  timer = window.setTimeout(save, SAVE_AFTER_MS);
}

async function post(body: Record<string, unknown>): Promise<any> {
  const res = await fetch(shop()?.webhook || '', {
    method: 'POST',
    redirect: 'follow',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ ...body, token: adminToken() }),
  });
  const data = await res.json();
  if (data?.authError) throw new Error('Phiên Admin đã hết hạn, bạn đăng nhập lại trong /admin rồi sắp xếp lại nhé!');
  if (!data?.ok) throw new Error(data?.error || 'Chưa lưu được thứ tự áo phôi, bạn thử lại nhé!');
  return data;
}

async function save() {
  if (saving || !wanted) return;
  saving = true;
  const order = wanted;
  wanted = null;
  let done = false;
  try {
    // The Sheet stores the whole section at once, so the order goes on top of what it holds right now
    const res = await fetch(`${shop()?.webhook}?action=getConfig&fresh=1&_t=${Date.now()}`, { redirect: 'follow' });
    const now = await res.json();
    if (!now?.ok || !now.customPrintStudio) throw new Error('Chưa đọc được Google Sheet, bạn thử lại sau giây lát nhé!');
    const saved = await post({ action: 'adminSaveCustomPrintStudio', data: { ...now.customPrintStudio, ...order } });
    before = saved.customPrintStudio;
    done = true;
    try {
      localStorage.setItem(BLANK_ORDER_KEY, JSON.stringify(order));
    } catch {}
    if (!saved.edgePublished) await post({ action: 'adminPublishEdgeConfig' });
    if (!wanted) showStatus(bilingualHtml('✅ Đã lưu, khách thấy thứ tự mới', '✅ Saved for customers'));
  } catch (err: any) {
    const known = err instanceof Error && !(err instanceof TypeError) && !(err instanceof SyntaxError);
    toast(done ? '⚠️ Đã lưu vào Google Sheet, khách sẽ thấy thứ tự mới chậm hơn vài phút.' : `❌ ${known ? err.message : 'Mạng chập chờn, chưa lưu được thứ tự áo phôi. Bạn thử lại nhé!'}`);
    if (!done && !wanted) showEverywhere(before);
    if (!wanted) showStatus(done ? '' : bilingualHtml('❌ Chưa lưu được', '❌ Not saved'));
  } finally {
    saving = false;
    if (wanted) {
      window.clearTimeout(timer);
      void save();
    } else {
      window.removeEventListener('beforeunload', askBeforeLeaving);
      window.setTimeout(() => {
        if (!saving && !wanted) (window as any).__ITSME_BLANK_SYNC_LOCK__ = false;
      }, 4000);
    }
  }
}

/* ---------- The list ---------- */

/**
 * Puts the "arrange" button above the list, for the admin only.
 * render: draws the list again. It must pass every entry through the returned wrap(), which adds the tools while arranging.
 */
export function mountBlankArranger({ list, render }: { list: HTMLElement; render: () => void }) {
  let on = false;
  let dragged = '';
  if (adminToken()) mountBar();

  const state = () => {
    const studio = liveStudio();
    const all = sortBlanks(studio?.blanks?.length ? studio.blanks : DEFAULT_BLANK_GARMENTS, studio);
    return {
      all: all.map((b) => b.id),
      shown: all.filter((b) => b.enabled !== false).map((b) => b.id),
      pinned: studio?.pinnedBlanks,
    };
  };

  function move(id: string, how: BlankMove | { onto: string }) {
    const { all, shown, pinned } = state();
    if (!all.includes(id)) return;
    const { scrollTop, scrollLeft } = list;
    queue(moveBlank(all, pinned, id, how, shown)); // draws the list through itsme:config-updated
    list.scrollTo({ top: scrollTop, left: scrollLeft, behavior: 'instant' });
    // Pressing the arrow again and again: keep that blank in sight
    if (how === 'up' || how === 'down') {
      const item = list.querySelector<HTMLElement>(`[data-arrange="${CSS.escape(id)}"]`);
      item?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      item?.querySelector<HTMLElement>(`[data-blank-move="${how}"]`)?.focus({ preventScroll: true });
    }
  }

  function mountBar() {
    const bar = document.createElement('div');
    bar.className = 'cps-arrange-bar';
    bar.innerHTML = `
      <button type="button" aria-pressed="false" class="cps-btn px-2.5 py-1.5 text-xs font-semibold"></button>
      <span data-status role="status"></span>
      <p class="hidden">${bilingualHtml('📌 ghim luôn đứng đầu, ⤒ lên trên cùng, ⤓ về sau cùng. Trên máy tính có thể nắm ⠿ để kéo. Tự lưu cho cả 2D và 3D.', '📌 pin first, ⤒ to the top, ⤓ to the end. On a computer, drag by ⠿. Saved for both 2D and 3D.')}</p>`;
    const toggle = bar.querySelector('button')!;
    const label = () => {
      toggle.innerHTML = on ? bilingualHtml('✓ Xong', '✓ Done') : bilingualHtml('↕️ Sắp xếp phôi (Admin)', '↕️ Arrange blanks (Admin)');
      toggle.classList.toggle('is-active', on);
      toggle.setAttribute('aria-pressed', String(on));
      bar.querySelector('p')!.classList.toggle('hidden', !on);
      list.classList.toggle('is-arranging', on);
    };
    toggle.addEventListener('click', () => {
      on = !on;
      label();
      render();
    });
    label();
    showStatus = (html) => (bar.querySelector('[data-status]')!.innerHTML = html);
    list.before(bar);

    const itemOf = (ev: Event) => (ev.target as HTMLElement).closest<HTMLElement>('[data-arrange]');
    list.addEventListener('click', (ev) => {
      const how = (ev.target as HTMLElement).closest<HTMLElement>('[data-blank-move]')?.dataset.blankMove;
      if (how) move(itemOf(ev)!.dataset.arrange!, how as BlankMove);
    });
    list.addEventListener('dragstart', (ev) => {
      dragged = itemOf(ev)?.dataset.arrange || '';
      ev.dataTransfer?.setData('text/plain', dragged);
    });
    list.addEventListener('dragover', (ev) => {
      const item = itemOf(ev);
      if (!dragged || !item) return;
      ev.preventDefault();
      list.querySelectorAll('.is-drop').forEach((el) => el !== item && el.classList.remove('is-drop'));
      item.classList.toggle('is-drop', item.dataset.arrange !== dragged);
    });
    list.addEventListener('drop', (ev) => {
      const onto = itemOf(ev)?.dataset.arrange;
      if (!dragged || !onto) return;
      ev.preventDefault();
      if (onto !== dragged) move(dragged, { onto });
    });
    list.addEventListener('dragend', () => {
      dragged = '';
      list.querySelectorAll('.is-drop').forEach((el) => el.classList.remove('is-drop'));
    });
  }

  return {
    wrap(entry: HTMLElement, blank: BlankGarmentPreset): HTMLElement {
      if (!on) return entry;
      const { shown, pinned } = state();
      const item = document.createElement('div');
      item.className = 'cps-arrange-item';
      item.dataset.arrange = blank.id;
      item.draggable = true;
      item.innerHTML = `<div class="cps-arrange-tools"><span class="cps-grip" aria-hidden="true">⠿</span>${blankToolsHtml(shown, pinned, blank.id)}</div>`;
      item.prepend(entry);
      return item;
    },
  };
}
