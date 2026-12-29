/**
 * The box under a search field: menu styles that fit what is typed, with how many designs each has (smart-search.ts).
 * The field must sit in a `position: relative` parent. Closes by itself on Enter, Escape and when the field loses focus.
 * Also kicks off the silent one-time load of `/data/search-index.json` when the visitor focuses or taps the field.
 */
import { ALL_STYLES } from '../data/styles';
import { loadVisualIndex, onVisualIndexReady, type VisualSearchIndex } from './search-index';
import { suggestStyles } from './smart-search';

export function styleName(slug: string): string {
  const style = ALL_STYLES.find((s) => s.slug === slug);
  const isEn = typeof document !== 'undefined' && document.documentElement.dataset.lang === 'en';
  return (isEn ? style?.en : style?.vi) || slug;
}

export function mountStyleSuggest(options: {
  input: HTMLInputElement;
  counts: () => Map<string, number>;
  onPick: (slug: string) => void;
  /** Enter on what is typed, no suggestion chosen */
  onEnter: () => void;
  /** Optional: called once when `/data/search-index.json` finishes loading */
  onIndexReady?: (index: VisualSearchIndex) => void;
  /** Optional: disable triggering lazy load of `search-index.json` on focus/pointerdown */
  preloadIndex?: boolean;
}): { close: () => void } {
  const { input, counts, onPick, onEnter, onIndexReady, preloadIndex = true } = options;
  const id = `${input.id}-suggest`;
  const box = document.createElement('ul');
  box.id = id;
  box.role = 'listbox';
  box.className =
    'absolute left-0 top-full z-30 mt-1 hidden max-h-[60vh] w-max min-w-full max-w-[calc(100vw-1.5rem)] overflow-y-auto rounded-2xl border border-rule bg-paper p-1.5 shadow-xl';
  input.after(box);
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-controls', id);
  input.setAttribute('aria-expanded', 'false');

  let slugs: string[] = [];
  let at = -1;

  function mark(next: number) {
    at = next;
    Array.from(box.children).forEach((li, i) => {
      li.setAttribute('aria-selected', String(i === at));
      li.classList.toggle('bg-accent-soft', i === at);
    });
    if (at >= 0) input.setAttribute('aria-activedescendant', `${id}-${at}`);
    else input.removeAttribute('aria-activedescendant');
  }

  function close() {
    slugs = [];
    box.classList.add('hidden');
    input.setAttribute('aria-expanded', 'false');
    mark(-1);
  }

  function pick(slug: string) {
    close();
    onPick(slug);
  }

  function open() {
    const sizes = counts();
    slugs = suggestStyles(input.value, sizes);
    box.replaceChildren(
      ...slugs.map((slug, i) => {
        const li = document.createElement('li');
        li.id = `${id}-${i}`;
        li.role = 'option';
        li.className =
          'flex min-h-10 cursor-pointer items-center justify-between gap-4 rounded-xl px-3 text-sm text-ink hover:bg-accent-soft';
        const name = document.createElement('span');
        name.textContent = styleName(slug);
        const count = document.createElement('span');
        count.className = 'text-xs font-semibold tabular-nums text-accent';
        count.textContent = String(sizes.get(slug) ?? 0);
        li.append(name, count);
        li.addEventListener('pointerdown', (ev) => ev.preventDefault()); // keeps the focus in the field until the click
        li.addEventListener('click', () => pick(slug));
        return li;
      }),
    );
    box.classList.toggle('hidden', !slugs.length);
    input.setAttribute('aria-expanded', String(slugs.length > 0));
    mark(-1);
  }

  if (preloadIndex) {
    const startIndex = () => {
      void loadVisualIndex();
    };
    input.addEventListener('focus', startIndex, { once: true, passive: true });
    input.addEventListener('pointerdown', startIndex, { once: true, passive: true });
  }

  if (onIndexReady) {
    const unsub = onVisualIndexReady((index) => {
      if (input.isConnected) onIndexReady(index);
    });
    document.addEventListener('astro:before-swap', unsub, { once: true });
  }

  input.addEventListener('input', open);
  input.addEventListener('click', open);
  input.addEventListener('blur', close);
  input.addEventListener('keydown', (ev) => {
    if (ev.isComposing) return; // a Vietnamese keyboard is still building the letter
    if ((ev.key === 'ArrowDown' || ev.key === 'ArrowUp') && !slugs.length) open();
    if (ev.key === 'ArrowDown' && slugs.length) mark((at + 1) % slugs.length);
    else if (ev.key === 'ArrowUp' && slugs.length) mark((at <= 0 ? slugs.length : at) - 1);
    else if (ev.key === 'Escape' && slugs.length) close();
    else if (ev.key === 'Enter') {
      if (at >= 0) pick(slugs[at]);
      else {
        close();
        onEnter();
      }
    } else return;
    ev.preventDefault();
  });
  return { close };
}
