/**
 * The list of prints customers choose from: search, style filter, picture tiles, and pictures from their own device.
 * Used by /tu-thiet-ke and by the print swap box of the shirt detail page. Look: styles/print-studio.css.
 */
import { findStyleMeta, getStyleSlug } from '../data/styles';
import { applyMultiCdnToContainer } from './cdn-failover';
import { bilingualHtml, loadPrintImage } from './print-studio';
import { parsePrintCode } from './print-code.mjs';
import { getPrintImageCandidates, normalizePrintCode, type PrintLibraryItem } from './prints';
import { searchTextOf, smartSearch, type SearchDoc } from './smart-search';
import { loadVisualIndex } from './search-index';
import { correctSearch, flushSearch, trackHabit, trackSearch } from './track';
import { providerOfUrl, type StorageRuntimeConfig } from './url';

const OWN_CODE = 'OWN';
const TILE_WIDTH = 360;

/** A picture from the customer's device. It never leaves the browser. */
export interface OwnPicture {
  code: string;
  title: string;
  image: HTMLCanvasElement;
}

export const isOwnPicture = (code: string) => code.startsWith(OWN_CODE);

/** Lower case without Vietnamese accents, for searching */
export const plain = (s: string) =>
  String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().trim();
const isEn = () => document.documentElement.dataset.lang === 'en';

export function printDoc(print: PrintLibraryItem): SearchDoc<PrintLibraryItem> {
  const code = parsePrintCode(print.code);
  return {
    item: print,
    slugs: [...new Set(print.categories.map(getStyleSlug))],
    nums: code ? [code.mainNum, code.subIndex].filter(Boolean).map(String) : [],
    text: searchTextOf([print.code, print.parentCode, print.title, ...(print.keywords || [])], print.categories),
  };
}

function drawScaled(img: HTMLImageElement, maxSide: number): HTMLCanvasElement {
  const ratio = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.naturalWidth * ratio));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * ratio));
  canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function tile(code: string, name: string, img: HTMLImageElement, onPick: () => void): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'cps-print';
  btn.dataset.cpsPrint = code;
  btn.title = name;
  const pic = document.createElement('span');
  pic.className = 'cps-print-pic';
  img.alt = name;
  pic.append(img);
  const caption = document.createElement('span');
  caption.className = 'cps-print-name';
  caption.textContent = name;
  btn.append(pic, caption);
  btn.addEventListener('click', onPick);
  return btn;
}

export function mountPrintLibrary(options: {
  grid: HTMLElement;
  /** Says why nothing is listed */
  empty: HTMLElement;
  count: HTMLElement;
  /** Placeholder per language in data-placeholder-vi and data-placeholder-en */
  search: HTMLInputElement;
  style: HTMLSelectElement;
  storage: () => StorageRuntimeConfig | null;
  onPick: (print: PrintLibraryItem) => void;
  onPickOwn: (own: OwnPicture) => void;
}) {
  const { grid, empty, count, search, style, storage } = options;
  let prints: PrintLibraryItem[] = [];
  let docs: SearchDoc<PrintLibraryItem>[] = [];
  let active = new Set<string>();
  const own: Array<OwnPicture & { thumb: string }> = [];
  const images = new Map<string, HTMLImageElement>();

  const tiles = () => Array.from(grid.querySelectorAll<HTMLElement>('[data-cps-print]'));

  function markActive() {
    for (const btn of tiles()) {
      const on = active.has(btn.dataset.cpsPrint!);
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', String(on));
    }
  }

  function renderStyles() {
    const chosen = style.value;
    const styles = new Map(prints.flatMap((p) => p.categories).map((c) => [getStyleSlug(c), c]));
    const label = (raw: string) => (isEn() ? findStyleMeta(raw)?.en : findStyleMeta(raw)?.vi) || raw;
    style.replaceChildren(
      new Option(isEn() ? 'All styles' : 'Mọi phong cách', ''),
      ...[...styles].map(([slug, raw]) => new Option(label(raw), slug)),
    );
    style.value = styles.has(chosen) ? chosen : '';
    style.classList.toggle('hidden', styles.size < 2);
    search.placeholder = (isEn() ? search.dataset.placeholderEn : search.dataset.placeholderVi) || '';
  }

  function renderTiles() {
    const result = smartSearch(search.value, docs.filter((d) => !style.value || d.slugs.includes(style.value)));
    const found = result.items;

    const ownTiles = own.map((picture) => {
      const img = new Image();
      img.src = picture.thumb;
      return tile(picture.code, isEn() ? 'Your picture' : 'Ảnh của bạn', img, () => options.onPickOwn(picture));
    });
    const printTiles = found.map((p) => {
      const first = getPrintImageCandidates(p, storage(), TILE_WIDTH)[0];
      const img = new Image();
      img.loading = 'lazy';
      img.decoding = 'async';
      img.dataset.multiCdnImg = '';
      img.dataset.width = String(TILE_WIDTH);
      img.dataset.cldSrc = providerOfUrl(p.src) === 'cloudinary' ? p.src : '';
      img.dataset.driveId = p.driveId || '';
      img.dataset.r2Key = p.r2Key || '';
      if (first) img.src = first.url;
      return tile(p.code, p.code, img, () => options.onPick(p));
    });
    grid.replaceChildren(...ownTiles, ...printTiles);
    applyMultiCdnToContainer(grid, storage());
    markActive();

    count.innerHTML = !found.length
      ? ''
      : result.near
        ? bilingualHtml(`${found.length} hình gần giống`, `${found.length} similar prints`)
        : bilingualHtml(`${found.length} hình`, `${found.length} prints`);
    empty.classList.toggle('hidden', found.length > 0 || (own.length > 0 && !prints.length));
    empty.innerHTML = prints.length
      ? bilingualHtml('Chưa có hình khớp, bạn thử từ khóa khác nhé!', 'No match yet, please try another keyword!')
      : bilingualHtml('Kho hình in đang được ITSME cập nhật, bạn ghé lại sau ít hôm nhé!', 'ITSME is filling the print library, please check back soon!');
    return result;
  }

  search.addEventListener('input', () => trackSearch(search.value, renderTiles()));
  search.addEventListener(
    'focus',
    async () => {
      if ((await loadVisualIndex()) && search.isConnected && search.value.trim()) correctSearch(search.value, renderTiles());
    },
    { once: true },
  );
  search.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') flushSearch();
  });
  style.addEventListener('change', () => {
    renderTiles();
    if (style.value) trackHabit('style_pick', style.value);
  });

  return {
    setPrints(list: PrintLibraryItem[]) {
      prints = list.filter((p) => p.r2Key || p.src || p.driveId);
      docs = prints.map(printDoc);
      renderStyles();
      renderTiles();
    },
    /** Draws everything again, e.g. after a language change */
    render() {
      renderStyles();
      renderTiles();
    },
    /** Storage settings changed: same tiles, maybe other addresses */
    refreshPictures: () => applyMultiCdnToContainer(grid, storage()),
    find: (code: string) => prints.find((p) => normalizePrintCode(p.code) === code),
    setActive(codes: string[]) {
      active = new Set(codes);
      markActive();
    },
    /** Full-size picture of a print, ready for canvas. Its tile looks busy meanwhile. */
    async load(print: PrintLibraryItem): Promise<HTMLImageElement> {
      const loaded = images.get(print.code);
      if (loaded) return loaded;
      const btn = tiles().find((b) => b.dataset.cpsPrint === print.code);
      btn?.setAttribute('aria-busy', 'true');
      try {
        const image = await loadPrintImage(print, storage());
        images.set(print.code, image);
        return image;
      } finally {
        btn?.removeAttribute('aria-busy');
      }
    },
    /** Rejects when the file is not a picture the browser can open. */
    async addOwn(file: File): Promise<OwnPicture> {
      const url = URL.createObjectURL(file);
      try {
        const img = new Image();
        img.src = url;
        await img.decode();
        const picture = {
          code: `${OWN_CODE}-${own.length + 1}`,
          title: file.name,
          image: drawScaled(img, 1600),
          thumb: drawScaled(img, 240).toDataURL('image/png'),
        };
        own.unshift(picture);
        renderTiles();
        return picture;
      } finally {
        URL.revokeObjectURL(url);
      }
    },
  };
}
