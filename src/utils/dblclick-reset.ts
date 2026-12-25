/**
 * Double-click (mouse) & double-tap (touch) reset helper for range sliders and interactive controls.
 * Lets customers return any accidentally dragged slider or control to its default / 0 baseline in one double-tap.
 */

const DOUBLE_TAP_MS = 340;
const DOUBLE_TAP_DIST_PX = 24;
const MAX_TAP_TRAVEL_PX = 18;

const isEn = () => document.documentElement.dataset.lang === 'en';

function notifyReset(label?: string) {
  const toast = (window as any).__ITSME_SHOW_TOAST__;
  if (typeof toast !== 'function') return;
  if (label) {
    toast(isEn() ? `↺ Reset ${label} to default` : `↺ Đã trả ${label} về mặc định`);
  } else {
    toast(isEn() ? '↺ Reset to default' : '↺ Đã trả về mặc định');
  }
}

/** Attaches mouse dblclick + touch double-tap detection without interfering with normal drags. */
export function onDoubleActivate(el: HTMLElement | null | undefined, handler: () => void): void {
  if (!el || el.dataset.dblResetBound === 'true') return;
  el.dataset.dblResetBound = 'true';

  el.addEventListener('dblclick', (ev) => {
    ev.preventDefault();
    handler();
  });

  // Mobile browsers often skip `dblclick` on <input type="range"> or buttons: detect clean double-tap safely.
  let downX = 0;
  let downY = 0;
  let moved = false;
  let lastTapAt = 0;
  let lastTapX = 0;
  let lastTapY = 0;

  el.addEventListener(
    'pointerdown',
    (ev: PointerEvent) => {
      if (ev.pointerType !== 'touch') return;
      downX = ev.clientX;
      downY = ev.clientY;
      moved = false;
    },
    { passive: true },
  );

  el.addEventListener(
    'pointermove',
    (ev: PointerEvent) => {
      if (ev.pointerType !== 'touch' || moved) return;
      if (Math.hypot(ev.clientX - downX, ev.clientY - downY) > MAX_TAP_TRAVEL_PX) {
        moved = true;
      }
    },
    { passive: true },
  );

  el.addEventListener(
    'pointerup',
    (ev: PointerEvent) => {
      if (ev.pointerType !== 'touch' || moved) return;
      const now = Date.now();
      if (
        now - lastTapAt <= DOUBLE_TAP_MS &&
        Math.hypot(ev.clientX - lastTapX, ev.clientY - lastTapY) <= DOUBLE_TAP_DIST_PX
      ) {
        lastTapAt = 0;
        handler();
        return;
      }
      lastTapAt = now;
      lastTapX = ev.clientX;
      lastTapY = ev.clientY;
    },
    { passive: true },
  );
}

/**
 * Binds double-click / double-tap reset to a range slider (and its wrapping <label> so tapping the label or value works too).
 */
export function bindSliderDoubleClickReset(
  input: HTMLInputElement | null | undefined,
  getDefault: () => string | number,
  options?: { labelVi?: string; labelEn?: string; onReset?: () => void },
): void {
  if (!input) return;
  if (!input.title) {
    input.title = 'Nhấp đúp để trả về mặc định / Double-click to reset';
  }

  const doReset = () => {
    if (input.disabled || input.closest('fieldset')?.disabled) return;
    if (options?.onReset) {
      options.onReset();
    } else {
      const next = String(getDefault());
      input.value = next;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }
    notifyReset(isEn() ? options?.labelEn : options?.labelVi);
  };

  onDoubleActivate(input, doReset);
  const label = input.closest('label');
  if (label) {
    if (!label.title) label.title = 'Nhấp đúp để trả về mặc định / Double-click to reset';
    onDoubleActivate(label, doReset);
  }
}

/** Binds double-click / double-tap reset to any action button (e.g. Drag print / Rotate 3D). */
export function bindButtonDoubleClickReset(
  btn: HTMLElement | null | undefined,
  onReset: () => void,
  options?: { labelVi?: string; labelEn?: string },
): void {
  if (!btn) return;
  onDoubleActivate(btn, () => {
    if ((btn as HTMLButtonElement).disabled || btn.closest('fieldset')?.disabled) return;
    onReset();
    notifyReset(isEn() ? options?.labelEn : options?.labelVi);
  });
}
