/**
 * Shared admin-only controls for storefront cards on both the home/category gallery (GalleryMasonry.astro)
 * and the 2D print library (/kho-hinh-in-2d):
 *   - Left-corner ▲ ▼ ⋯ button cluster HTML
 *   - 3-tier move rules (pinned -> middle -> demoted, crossing pinned <-> middle boundaries)
 *   - Move highlight flash + smooth keep-in-view scrolling
 *   - Floating ⋯ menu ("Thay ảnh" / "Xóa ảnh"), hidden file picker, and "⏳ Đang thay ảnh..." card badge
 *
 * `utils/admin-photo.ts` is dynamically imported ONLY when Admin clicks "Thay ảnh" or "Xóa ảnh".
 */
import type { ReplacePhotoResult } from './admin-photo';
import { planMoves, type DesignMove } from './design-display';
import { normalizePinCode, swapPins } from './pins';
import { normalizePrintCode } from './print-code.mjs';
import { renderSaleLevelButtons, SALE_TAGS_UPDATED_EVENT, setSaleLevel } from './sale-tags';

export type DisplayTier = 'pinned' | 'middle' | 'demoted';

export interface AdminCardToolsOptions {
  /** Grid container holding the cards; ▲ ▼ ⋯ clicks are delegated here. */
  grid: HTMLElement;
  /** Ordered normalized codes currently shown in the active list (after filters & tiers). */
  getVisibleCodes: () => string[];
  /** Display tier for a normalized code. */
  getTier: (code: string) => DisplayTier;
  /** Base order of all codes in the middle tier (before applying designMoves). */
  getMiddleBaseCodes: () => string[];
  /** Current order of all codes in the middle tier (after applying designMoves). */
  getMiddleOrderedCodes: () => string[];
  /** Finds the DOM card element for a normalized code (or null if not currently mounted). */
  findCard: (code: string) => HTMLElement | null;
  /** When true, disables ▲ ▼ buttons and ignores move clicks (e.g. when sorted "Theo mã"). */
  isMoveLocked?: () => boolean;
  /** Optional guard deciding whether a code may open the ⋯ menu. Defaults to any non-empty code. */
  canOpenPhotoMenu?: (code: string) => boolean;
  /** Optional hook run before flashing a moved card (e.g. switch page / render batch). Returns true if view shifted. */
  ensureCardVisible?: (code: string) => boolean;
  /** Optional callbacks after replace / hide / undo actions. */
  onPhotoReplaced?: (code: string, result: ReplacePhotoResult) => void;
  onPhotoHidden?: (code: string) => void;
  onPhotoRestored?: (code: string) => void;
}

export interface AdminCardToolsController {
  syncMoveButtons: (cards?: Iterable<HTMLElement>) => void;
  closePhotoMenu: () => void;
  setReplacing: (code: string, active: boolean) => void;
  pickReplaceFile: (code: string) => void;
  focusMovedCard: (code: string) => void;
  destroy: () => void;
}

const escAttr = (raw: unknown) =>
  String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const moveFlashTimers = new WeakMap<HTMLElement, number>();

function showToast(msg: string) {
  if (typeof (window as any).__ITSME_SHOW_TOAST__ === 'function') {
    (window as any).__ITSME_SHOW_TOAST__(msg);
  }
}

export function isAdminModeActive(): boolean {
  const api = (window as any).__ITSME_ADMIN_DISPLAY__;
  if (typeof api?.getAdminHeartSession === 'function') {
    return Boolean(api.getAdminHeartSession().active);
  }
  try {
    return Boolean(localStorage.getItem('itsme-admin-token-v1') || sessionStorage.getItem('itsme-admin-token-v1'));
  } catch {
    return false;
  }
}

/** HTML for the top-left ▲ ▼ ⋯ cluster — identical across the home gallery and /kho-hinh-in-2d. */
export function adminCardToolsHtml(
  code: string,
  opts?: { visible?: boolean; kind?: 'mẫu' | 'hình in' },
): string {
  const safe = escAttr(code);
  const kind = opts?.kind || (normalizePrintCode(code) ? 'hình in' : 'mẫu');
  const displayClass = opts?.visible ? 'flex' : 'hidden';
  return `<div
  data-admin-move-wrap="${safe}"
  class="${displayClass} absolute top-2 left-2 z-10 flex-col gap-1"
>
  <button
    type="button"
    data-move-design="${safe}"
    data-move-dir="up"
    aria-label="Đưa ${kind} ${safe} lên trước 1 vị trí"
    title="Admin: Đưa ${safe} lên trước 1 vị trí"
    class="on-dark move-design-btn inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-black/60 text-[10px] leading-none text-white/90 backdrop-blur-sm transition-all duration-200 hover:scale-110 hover:border-sky-300 hover:text-sky-300 disabled:cursor-not-allowed disabled:opacity-35"
  >
    ▲
  </button>
  <button
    type="button"
    data-move-design="${safe}"
    data-move-dir="down"
    aria-label="Đưa ${kind} ${safe} xuống sau 1 vị trí"
    title="Admin: Đưa ${safe} xuống sau 1 vị trí"
    class="on-dark move-design-btn inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-black/60 text-[10px] leading-none text-white/90 backdrop-blur-sm transition-all duration-200 hover:scale-110 hover:border-sky-300 hover:text-sky-300 disabled:cursor-not-allowed disabled:opacity-35"
  >
    ▼
  </button>
  <button
    type="button"
    data-admin-photo-menu-btn="${safe}"
    aria-label="Thay ảnh, xóa hoặc chọn mức giảm giá ${kind} ${safe}"
    aria-haspopup="menu"
    aria-expanded="false"
    title="Admin: Thay ảnh / Xóa / Giảm giá ${kind} ${safe}"
    class="on-dark admin-photo-more-btn inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-black/60 text-xs font-bold leading-none text-white/90 backdrop-blur-sm transition-all duration-200 hover:scale-110 hover:border-amber-300 hover:text-amber-300"
  >
    ⋯
  </button>
</div>`;
}

/** Briefly highlights a card after moving and nudges scroll only if it left the visible viewport. */
export function flashCard(card: HTMLElement, opts?: { scroll?: boolean; forceCenter?: boolean }) {
  if (!card || card.classList.contains('hidden')) return;

  const stage = card.querySelector<HTMLElement>('.product-card-stage') || card;
  const prevTid = moveFlashTimers.get(stage);
  if (prevTid !== undefined) window.clearTimeout(prevTid);
  stage.classList.remove('gallery-card-move-flash');
  void stage.offsetWidth;
  stage.classList.add('gallery-card-move-flash');
  moveFlashTimers.set(
    stage,
    window.setTimeout(() => {
      stage.classList.remove('gallery-card-move-flash');
      moveFlashTimers.delete(stage);
    }, 780),
  );

  if (opts?.scroll === false) return;

  requestAnimationFrame(() => {
    if (!card.isConnected || card.classList.contains('hidden')) return;
    const rect = card.getBoundingClientRect();
    const headerH = (document.querySelector('header')?.getBoundingClientRect().height || 64) + 12;
    const vh = window.innerHeight || document.documentElement.clientHeight;
    if (opts?.forceCenter || rect.bottom < headerH || rect.top > vh) {
      card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else if (rect.top < headerH) {
      window.scrollBy({ top: rect.top - headerH - 8, behavior: 'smooth' });
    } else if (rect.bottom > vh - 16) {
      window.scrollBy({ top: rect.bottom - vh + 24, behavior: 'smooth' });
    }
  });
}

/** Shows or removes the "⏳ Đang thay ảnh..." status pill on a single card. */
export function setCardReplacingBadge(card: HTMLElement | null, active: boolean) {
  if (!card) return;
  const prev = card.querySelector('[data-admin-replacing-badge]');
  if (!active) {
    prev?.remove();
    return;
  }
  if (prev) return;
  const badge = document.createElement('div');
  badge.setAttribute('data-admin-replacing-badge', '');
  badge.className =
    'pointer-events-none absolute inset-x-2 bottom-12 z-20 rounded-full border border-amber-400/60 bg-black/80 px-2.5 py-1 text-center text-[11px] font-semibold text-amber-200 backdrop-blur-sm';
  badge.textContent = '⏳ Đang thay ảnh...';
  card.appendChild(badge);
}

/** Mounts shared ▲ ▼ ⋯ behavior on a grid (shirts or 2D prints). */
export function mountAdminCardTools(opts: AdminCardToolsOptions): AdminCardToolsController {
  const { grid } = opts;

  let photoMenuEl: HTMLDivElement | null = null;
  let photoMenuSaleWrap: HTMLDivElement | null = null;
  let photoMenuInput: HTMLInputElement | null = null;
  let photoMenuTrigger: HTMLButtonElement | null = null;
  let photoMenuCode = '';
  let photoPickCode = '';

  function focusMovedCard(code: string) {
    const norm = normalizePinCode(code);
    if (!norm) return;
    const viewChanged = Boolean(opts.ensureCardVisible?.(norm));
    const card = opts.findCard(norm);
    if (!card || card.classList.contains('hidden')) return;
    flashCard(card, { scroll: true, forceCenter: viewChanged });
  }

  function handleAdminMoveClick(code: string, dir: 'up' | 'down') {
    if (opts.isMoveLocked?.()) return;
    const api = (window as any).__ITSME_ADMIN_DISPLAY__;
    if (!api?.getAdminHeartSession?.().active) return;

    if (!Array.isArray((window as any).__ITSME_LIVE_CONFIG__?.pinnedDesigns)) {
      showToast('⏳ Đang tải danh sách ghim, bạn bấm lại sau vài giây nhé!');
      return;
    }

    const visibleCodes = opts.getVisibleCodes().map((c) => normalizePinCode(c));
    const idx = visibleCodes.indexOf(code);
    if (idx === -1) return;

    const tier = opts.getTier(code);
    const neighborIdx = dir === 'up' ? idx - 1 : idx + 1;
    const neighborCode = neighborIdx >= 0 && neighborIdx < visibleCodes.length ? visibleCodes[neighborIdx] : '';
    const neighborTier = neighborCode ? opts.getTier(neighborCode) : null;

    // 1. Hai mục cùng ở nhóm ghim: đổi chỗ trong danh sách ghim
    if (tier === 'pinned' && neighborTier === 'pinned' && neighborCode) {
      const curPinned: string[] = api.getLivePinnedList();
      api.commitAdminPinnedList(swapPins(curPinned, code, neighborCode));
      focusMovedCard(code);
      return;
    }

    // 2. Mục cuối nhóm ghim bấm ▼: ra khỏi ghim và đứng đầu tầng thường
    if (tier === 'pinned' && dir === 'down') {
      const curPinned: string[] = api.getLivePinnedList();
      const nextPinned = curPinned.filter((x) => x !== code);
      const middleOrdered = opts.getMiddleOrderedCodes();
      const firstMiddle =
        neighborTier === 'middle' && neighborCode
          ? neighborCode
          : middleOrdered.find((c) => c !== code) || '';
      if (firstMiddle) {
        api.commitAdminDesignMove({ code, before: firstMiddle });
      }
      api.commitAdminPinnedList(nextPinned, `Đã bỏ ghim ${code} và đặt đầu nhóm thường`);
      focusMovedCard(code);
      return;
    }

    // 3. Mục đầu tầng thường bấm ▲: vào cuối nhóm ghim (cùng loại áo / hình in)
    if (tier === 'middle' && dir === 'up' && (!neighborCode || neighborTier === 'pinned')) {
      const curPinned: string[] = api.getLivePinnedList();
      const nextPinned = [...curPinned.filter((x) => x !== code), code];
      api.commitAdminPinnedList(nextPinned, `👑 Đã đưa ${code} vào cuối nhóm ghim`);
      focusMovedCard(code);
      return;
    }

    // 4. Tầng thường: đặt trước/sau mục kề bên đang nhìn thấy
    if (tier === 'middle' && neighborTier === 'middle' && neighborCode) {
      const curMoves: DesignMove[] = api.getLiveDesignMoves();
      const steps = planMoves(opts.getMiddleBaseCodes(), curMoves, code, neighborCode, dir);
      for (const step of steps) api.commitAdminDesignMove(step);
      focusMovedCard(code);
      return;
    }

    // 5. Mục cuối tầng thường bấm ▼: không tự nhảy sang nhóm lùi cuối
    if (tier === 'middle' && dir === 'down') {
      return;
    }

    // 6. Hai mục cùng ở nhóm lùi cuối: đổi chỗ trong danh sách lùi
    if (tier === 'demoted' && neighborTier === 'demoted' && neighborCode) {
      const curDemoted: string[] = api.getLiveDemotedList();
      api.commitAdminDemotedList(swapPins(curDemoted, code, neighborCode));
      focusMovedCard(code);
    }
  }

  function syncMoveButtons(cards?: Iterable<HTMLElement>) {
    if (!isAdminModeActive()) return;
    const visibleCodes = opts.getVisibleCodes().map((c) => normalizePinCode(c));
    const idxByCode = new Map<string, number>();
    for (let i = 0; i < visibleCodes.length; i++) {
      const c = visibleCodes[i];
      if (c && !idxByCode.has(c)) idxByCode.set(c, i);
    }
    const locked = Boolean(opts.isMoveLocked?.());

    const wraps: HTMLElement[] = [];
    if (cards) {
      for (const card of cards) {
        const w = card.querySelector<HTMLElement>('[data-admin-move-wrap]');
        if (w) wraps.push(w);
      }
    } else {
      grid.querySelectorAll<HTMLElement>('[data-admin-move-wrap]').forEach((w) => wraps.push(w));
    }

    for (const wrap of wraps) {
      const rawCode = wrap.dataset.adminMoveWrap || '';
      const code = normalizePinCode(rawCode);
      const globalIdx = idxByCode.get(code);
      if (globalIdx === undefined) continue;

      const tier = opts.getTier(code);
      const prevCode = globalIdx > 0 ? visibleCodes[globalIdx - 1] : '';
      const nextCode = globalIdx < visibleCodes.length - 1 ? visibleCodes[globalIdx + 1] : '';
      const prevTier = prevCode ? opts.getTier(prevCode) : null;
      const nextTier = nextCode ? opts.getTier(nextCode) : null;

      const canUp =
        !locked &&
        (tier === 'pinned' ? prevTier === 'pinned' : tier === 'middle' ? true : prevTier === 'demoted');
      const canDown =
        !locked &&
        (tier === 'pinned' ? true : tier === 'middle' ? nextTier === 'middle' : nextTier === 'demoted');

      const upBtn = wrap.querySelector<HTMLButtonElement>('[data-move-design][data-move-dir="up"]');
      const downBtn = wrap.querySelector<HTMLButtonElement>('[data-move-design][data-move-dir="down"]');
      if (upBtn) {
        upBtn.disabled = !canUp;
        upBtn.title = locked
          ? 'Đang xếp theo mã — chuyển về "Mới nhất" để dời vị trí'
          : `Admin: Đưa ${rawCode || code} lên trước 1 vị trí`;
      }
      if (downBtn) {
        downBtn.disabled = !canDown;
        downBtn.title = locked
          ? 'Đang xếp theo mã — chuyển về "Mới nhất" để dời vị trí'
          : `Admin: Đưa ${rawCode || code} xuống sau 1 vị trí`;
      }
    }
  }

  function closePhotoMenu() {
    if (photoMenuTrigger) {
      photoMenuTrigger.setAttribute('aria-expanded', 'false');
      photoMenuTrigger = null;
    }
    photoMenuCode = '';
    photoMenuSaleWrap = null;
    photoMenuEl?.remove();
    photoMenuEl = null;
  }

  function setReplacing(code: string, active: boolean) {
    const norm = normalizePinCode(code);
    if (!norm) return;
    setCardReplacingBadge(opts.findCard(norm), active);
  }

  function ensurePhotoFileInput(): HTMLInputElement {
    if (photoMenuInput && photoMenuInput.isConnected) return photoMenuInput;
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/*';
    inp.className = 'hidden';
    inp.addEventListener('change', async () => {
      const file = inp.files?.[0];
      const targetCode = photoPickCode;
      inp.value = '';
      photoPickCode = '';
      if (!file || !targetCode) return;

      setReplacing(targetCode, true);
      showToast('⏳ Đang thay ảnh...');
      try {
        const mod = await import('./admin-photo');
        const res = await mod.replaceDesignPhoto(targetCode, file);
        const label = mod.shortDesignLabel(res.code);
        const isPrint = Boolean(normalizePrintCode(res.code));
        showToast(
          isPrint
            ? res.hasBackground
              ? `✅ Đã thay hình in ${label} (lưu ý: hình còn nền — khách sẽ thấy khung nền quanh hình)`
              : `✅ Đã thay hình in ${label}`
            : res.hasBackground
              ? `✅ Đã thay ảnh mẫu ${label} (lưu ý: ảnh còn nền — cần tách nền dùng App PC trong /admin)`
              : `✅ Đã thay ảnh mẫu ${label}`,
        );
        opts.onPhotoReplaced?.(res.code, res);
      } catch (err: any) {
        if (!err?.authCancelled) {
          showToast(`❌ ${err?.message || 'Thay ảnh thất bại'}`);
        }
      } finally {
        setReplacing(targetCode, false);
      }
    });
    document.body.appendChild(inp);
    photoMenuInput = inp;
    return inp;
  }

  function pickReplaceFile(code: string) {
    const norm = normalizePinCode(code);
    if (!norm) return;
    closePhotoMenu();
    photoPickCode = norm;
    ensurePhotoFileInput().click();
  }

  function renderOpenMenuSaleButtons() {
    if (!photoMenuSaleWrap || !photoMenuCode) return;
    const targetCode = photoMenuCode;
    renderSaleLevelButtons(photoMenuSaleWrap, {
      code: targetCode,
      layout: 'menu',
      onPick: (level) => {
        closePhotoMenu();
        void setSaleLevel(targetCode, level);
      },
    });
  }

  function openPhotoMenuFor(btn: HTMLButtonElement, code: string) {
    const same = photoMenuTrigger === btn && photoMenuEl;
    closePhotoMenu();
    if (same) return;

    const menu = document.createElement('div');
    menu.id = 'gallery-admin-photo-menu';
    menu.setAttribute('role', 'menu');
    menu.className =
      'fixed z-[120] min-w-[11.5rem] max-w-[min(14.5rem,calc(100vw-16px))] max-h-[calc(100dvh-16px)] overflow-y-auto rounded-xl border border-rule bg-paper p-1.5 text-xs text-ink shadow-2xl space-y-1';

    const repBtn = document.createElement('button');
    repBtn.type = 'button';
    repBtn.setAttribute('role', 'menuitem');
    repBtn.className =
      'flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left font-medium text-ink transition-colors hover:bg-amber-400/15 hover:text-amber-300';
    const repIcon = document.createElement('span');
    repIcon.setAttribute('aria-hidden', 'true');
    repIcon.textContent = '🔄';
    const repText = document.createElement('span');
    repText.textContent = 'Thay ảnh';
    repBtn.append(repIcon, repText);
    repBtn.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const picked = photoMenuCode || code;
      pickReplaceFile(picked);
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.setAttribute('role', 'menuitem');
    delBtn.className =
      'flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left font-medium text-rose-300 transition-colors hover:bg-rose-500/15';
    const delIcon = document.createElement('span');
    delIcon.setAttribute('aria-hidden', 'true');
    delIcon.textContent = '🗑️';
    const delText = document.createElement('span');
    delText.textContent = 'Xóa ảnh';
    delBtn.append(delIcon, delText);
    delBtn.addEventListener('click', async (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const targetCode = photoMenuCode || code;
      closePhotoMenu();
      try {
        const mod = await import('./admin-photo');
        const pending = mod.hideDesign(targetCode, { optimistic: true });
        opts.onPhotoHidden?.(targetCode);
        mod.showDeleteUndoToast(targetCode, () => opts.onPhotoRestored?.(targetCode));
        await pending;
      } catch (err: any) {
        try {
          const mod = await import('./admin-photo');
          mod.dismissDeleteUndoToast();
        } catch {}
        if (!err?.authCancelled) {
          showToast(`❌ ${err?.message || 'Xóa ảnh thất bại'}`);
        }
      }
    });

    const saleSec = document.createElement('div');
    saleSec.className = 'mt-1 space-y-1.5 border-t border-rule/70 px-1.5 pt-1.5 pb-0.5';
    const saleTitle = document.createElement('p');
    saleTitle.className = 'text-[11px] font-semibold text-ink/90';
    saleTitle.textContent = '🏷️ Mức giảm giá';
    const saleBtnsWrap = document.createElement('div');
    saleBtnsWrap.className = 'space-y-1';
    saleSec.append(saleTitle, saleBtnsWrap);

    photoMenuEl = menu;
    photoMenuSaleWrap = saleBtnsWrap;
    photoMenuTrigger = btn;
    photoMenuCode = code;
    renderOpenMenuSaleButtons();

    menu.append(repBtn, delBtn, saleSec);
    document.body.appendChild(menu);

    const rect = btn.getBoundingClientRect();
    const menuRect = menu.getBoundingClientRect();
    const vw = window.innerWidth || document.documentElement.clientWidth;
    const vh = window.innerHeight || document.documentElement.clientHeight;
    let left = rect.right + 6;
    if (left + menuRect.width > vw - 8) {
      left = rect.left - menuRect.width - 6;
    }
    left = Math.min(Math.max(8, left), Math.max(8, vw - menuRect.width - 8));
    let top = rect.top;
    if (top + menuRect.height > vh - 8) {
      top = vh - menuRect.height - 8;
    }
    top = Math.min(Math.max(8, top), Math.max(8, vh - menuRect.height - 8));
    menu.style.left = `${Math.round(left)}px`;
    menu.style.top = `${Math.round(top)}px`;

    btn.setAttribute('aria-expanded', 'true');
  }

  const onGridClick = (ev: MouseEvent) => {
    const target = ev.target as HTMLElement | null;
    if (!target) return;

    const moveBtn = target.closest<HTMLButtonElement>('[data-move-design]');
    if (moveBtn) {
      ev.preventDefault();
      ev.stopPropagation();
      if (moveBtn.disabled || opts.isMoveLocked?.()) return;
      const code = normalizePinCode(moveBtn.dataset.moveDesign || '');
      const dir = moveBtn.dataset.moveDir === 'up' ? 'up' : moveBtn.dataset.moveDir === 'down' ? 'down' : '';
      if (!code || !dir) return;
      handleAdminMoveClick(code, dir);
      return;
    }

    const menuBtn = target.closest<HTMLButtonElement>('[data-admin-photo-menu-btn]');
    if (menuBtn) {
      if (!isAdminModeActive()) return;
      ev.preventDefault();
      ev.stopPropagation();
      const code = normalizePinCode(menuBtn.dataset.adminPhotoMenuBtn || '');
      if (!code) return;
      if (opts.canOpenPhotoMenu && !opts.canOpenPhotoMenu(code)) return;
      openPhotoMenuFor(menuBtn, code);
    }
  };

  const onDocClickClosePhotoMenu = (ev: MouseEvent) => {
    if (!photoMenuEl) return;
    const t = ev.target as HTMLElement | null;
    if (t && (photoMenuEl.contains(t) || photoMenuTrigger?.contains(t))) return;
    closePhotoMenu();
  };
  const onKeyClosePhotoMenu = (ev: KeyboardEvent) => {
    if (ev.key === 'Escape' && photoMenuEl) closePhotoMenu();
  };
  const onScrollClosePhotoMenu = () => {
    if (photoMenuEl) closePhotoMenu();
  };
  const onSaleMenuRefresh = () => {
    if (photoMenuEl) renderOpenMenuSaleButtons();
  };

  grid.addEventListener('click', onGridClick);
  document.addEventListener('click', onDocClickClosePhotoMenu);
  window.addEventListener('keydown', onKeyClosePhotoMenu);
  window.addEventListener('scroll', onScrollClosePhotoMenu, { passive: true });
  window.addEventListener(SALE_TAGS_UPDATED_EVENT, onSaleMenuRefresh);
  window.addEventListener('itsme:config-updated', onSaleMenuRefresh);

  return {
    syncMoveButtons,
    closePhotoMenu,
    setReplacing,
    pickReplaceFile,
    focusMovedCard,
    destroy() {
      grid.removeEventListener('click', onGridClick);
      document.removeEventListener('click', onDocClickClosePhotoMenu);
      window.removeEventListener('keydown', onKeyClosePhotoMenu);
      window.removeEventListener('scroll', onScrollClosePhotoMenu);
      window.removeEventListener(SALE_TAGS_UPDATED_EVENT, onSaleMenuRefresh);
      window.removeEventListener('itsme:config-updated', onSaleMenuRefresh);
      closePhotoMenu();
      photoMenuInput?.remove();
      photoMenuInput = null;
    },
  };
}
