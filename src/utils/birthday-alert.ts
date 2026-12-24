/**
 * Birthday notice at the bottom-left corner of the counter screens (/ql, /admin, /admin1).
 * It stays until staff close it or move on to another customer, and never comes back for a customer they closed.
 */
export interface BirthdayAlertItem {
  key: string;
  html: string;
  onOpen: () => void;
  /** Left out when the customer already has a birthday gift this year. */
  onGift?: () => void;
}

export function createBirthdayAlert() {
  const slots = new Map<string, BirthdayAlertItem[]>();
  const dismissed = new Set<string>();
  let lastHtml = '';

  const box = document.createElement('aside');
  box.id = 'svm-bday-alert';
  box.className = 'svm-bday-alert';
  box.setAttribute('role', 'status');
  box.setAttribute('aria-live', 'polite');
  box.hidden = true;
  document.querySelectorAll('#svm-bday-alert').forEach((stale) => stale.remove());
  document.body.appendChild(box);

  function visibleItems(): BirthdayAlertItem[] {
    const byKey = new Map<string, BirthdayAlertItem>();
    // Same customer in both places: the form wins, it already holds gifts that are not saved yet
    for (const slot of ['search', 'form']) slots.get(slot)?.forEach((it) => byKey.set(it.key, it));
    return [...byKey.values()].filter((it) => !dismissed.has(it.key)).slice(0, 3);
  }

  function render() {
    const items = visibleItems();
    const html = items
      .map(
        (it, i) => `
          <div class="svm-bday-alert-item">
            ${it.html}
            <div class="svm-bday-alert-actions">
              <button type="button" data-bday-open="${i}">👁️ Xem hồ&nbsp;sơ</button>
              ${it.onGift ? `<button type="button" data-bday-gift="${i}" class="is-main">🎁 Tặng quà sinh&nbsp;nhật</button>` : ''}
            </div>
          </div>`,
      )
      .join('');
    box.hidden = items.length === 0;
    // Background refreshes re-render often: leave the box alone while nothing changed, so it does not restart or lose focus
    if (html === lastHtml) return;
    lastHtml = html;
    box.innerHTML = html
      ? `<div class="svm-bday-alert-head"><strong>🎂 HÔM NAY SINH&nbsp;NHẬT KHÁCH!</strong><button type="button" data-bday-close aria-label="Đóng thông báo sinh nhật">✕</button></div>${html}`
      : '';
  }

  box.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!btn) return;
    const items = visibleItems();
    if (btn.dataset.bdayClose !== undefined) {
      items.forEach((it) => dismissed.add(it.key));
      render();
    } else if (btn.dataset.bdayGift) {
      items[Number(btn.dataset.bdayGift)]?.onGift?.();
    } else if (btn.dataset.bdayOpen) {
      items[Number(btn.dataset.bdayOpen)]?.onOpen();
    }
  });

  return {
    set(slot: 'search' | 'form', items: BirthdayAlertItem[]) {
      slots.set(slot, items);
      if ([...slots.values()].every((list) => list.length === 0)) dismissed.clear();
      render();
    },
    destroy() {
      box.remove();
    },
  };
}
