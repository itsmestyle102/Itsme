/**
 * Order of the cotton blanks. One order serves the 3D studio, the 2D print swap box and /admin.
 * Pinned blanks always stand first; a blank the list does not know yet (new in the code or in /admin) goes last.
 */
import type { BlankGarmentPreset, CustomPrintStudioConfig } from '../config/site';

export type BlankOrder = Pick<CustomPrintStudioConfig, 'blankOrder' | 'pinnedBlanks'>;
export type BlankMove = 'pin' | 'top' | 'up' | 'down' | 'bottom';

const ids = (list: unknown): string[] => (Array.isArray(list) ? list : []);

export function sortBlanks(blanks: BlankGarmentPreset[], order: Partial<BlankOrder> | null | undefined): BlankGarmentPreset[] {
  const known = [...new Set([...ids(order?.pinnedBlanks), ...ids(order?.blankOrder)])];
  const rank = (b: BlankGarmentPreset) => (known.includes(b.id) ? known.indexOf(b.id) : known.length);
  return [...blanks].sort((a, b) => rank(a) - rank(b));
}

/**
 * all: every blank as sorted now. shown: the ones on screen, so a step never goes past a hidden blank unnoticed.
 * move: a button, or the blank this one was dropped on (it takes that place, pinned or not).
 */
export function moveBlank(all: string[], pinned: unknown, id: string, move: BlankMove | { onto: string }, shown = all): BlankOrder {
  const pins = new Set(ids(pinned).filter((p) => all.includes(p)));
  const rest = all.filter((x) => x !== id);
  const pinsAhead = rest.filter((x) => pins.has(x)).length;
  let at = all.indexOf(id);

  const takePlaceOf = (target: string | undefined) => {
    if (!target || target === id) return;
    const goingDown = all.indexOf(target) > all.indexOf(id);
    if (pins.has(target)) pins.add(id);
    else pins.delete(id);
    at = rest.indexOf(target) + (goingDown ? 1 : 0);
  };

  if (typeof move === 'object') {
    takePlaceOf(move.onto);
  } else if (move === 'pin') {
    if (!pins.delete(id)) pins.add(id);
    at = pinsAhead;
  } else if (move === 'top') {
    at = pins.has(id) ? 0 : pinsAhead;
  } else if (move === 'bottom') {
    pins.delete(id);
    at = rest.length;
  } else {
    const group = shown.filter((x) => pins.has(x) === pins.has(id));
    takePlaceOf(group[group.indexOf(id) + (move === 'up' ? -1 : 1)]);
  }

  rest.splice(at, 0, id);
  return { blankOrder: rest, pinnedBlanks: rest.filter((x) => pins.has(x)) };
}

/** The buttons of one blank; the click handler reads data-blank-move. */
export function blankToolsHtml(shown: string[], pinned: unknown, id: string): string {
  const pins = ids(pinned);
  const isPinned = pins.includes(id);
  const group = shown.filter((x) => pins.includes(x) === isPinned);
  const first = group[0] === id;
  const last = group[group.length - 1] === id;
  const button = (move: BlankMove, icon: string, title: string, off = false) =>
    `<button type="button" data-blank-move="${move}" title="${title}" aria-label="${title}" ${off ? 'disabled' : ''} class="cps-tool ${move === 'pin' && isPinned ? 'is-on' : ''}">${icon}</button>`;
  return `<span class="cps-tools">
    ${button('pin', '📌', isPinned ? 'Bỏ ghim / Unpin' : 'Ghim đầu danh sách / Pin first')}
    ${button('top', '⤒', 'Lên trên cùng / To the top', first)}
    ${button('up', '↑', 'Lên 1 bậc / Up', first)}
    ${button('down', '↓', 'Xuống 1 bậc / Down', last)}
    ${button('bottom', '⤓', 'Về sau cùng / To the end', shown[shown.length - 1] === id)}
  </span>`;
}
