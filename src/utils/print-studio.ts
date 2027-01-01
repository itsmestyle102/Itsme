/**
 * Shared by everything that belongs to the print studio (page /tu-thiet-ke, card #1 of the home page, shirt detail page):
 * live settings, admin preview, texts edited in /admin, the way back, and loading a print for a canvas.
 */
import {
  DEFAULT_CUSTOM_PRINT_STUDIO_CONFIG,
  DEFAULT_SHIRT_COLORS,
  type BlankGarmentPreset,
  type CustomGlbColorMode,
  type CustomPrintStudioConfig,
  type PrintZoneId,
  type ShirtColorOption,
} from '../config/site';
import type { PrintGraphicItem } from '../types';
import { sortBlanks } from './blank-order';
import { loadImageWithCorsFailover } from './cdn-failover';
import { getPrintImageCandidates } from './prints';
import { formatVietnameseInlineHtml } from './readable-copy';
import { sanitizePriceTable } from './studio-size-price';
import { designerToken } from './staff-print-save';
import type { StorageRuntimeConfig } from './url';

export const STUDIO_PATH = '/tu-thiet-ke';
export const PREVIEW_PARAM = 'previewStudio';

const ADMIN_TOKEN_KEY = 'itsme-admin-token-v1';
const RETURN_STATE_KEY = 'itsme-gallery-return-state-v1';
const LAST_GALLERY_URL_KEY = 'itsme-last-gallery-url-v1';
const ALL_ZONES: PrintZoneId[] = ['front', 'back', 'left-sleeve', 'right-sleeve'];
const REMOVED_BLANK_IDS = new Set(['tote-bag']);
const PANTS_BLANK_IDS = new Set(['jogger-pants', 'cotton-shorts', 'wide-pants', 'cargo-pants']);

/**
 * Removes retired blanks (tote-bag) from saved live/admin configs and merges in built-in 3D pants
 * when an older saved config doesn't have any pants presets yet.
 */
export function migrateBlankGarments(list: BlankGarmentPreset[]): BlankGarmentPreset[] {
  const cleaned = list.filter(
    (b) => b && !REMOVED_BLANK_IDS.has(String(b.id || '')) && !REMOVED_BLANK_IDS.has(String(b.shapeType || '')),
  );
  const hasAnyPants = cleaned.some(
    (b) => PANTS_BLANK_IDS.has(String(b.id || '')) || PANTS_BLANK_IDS.has(String(b.shapeType || '')),
  );
  if (!hasAnyPants) {
    const builtinPants = DEFAULT_CUSTOM_PRINT_STUDIO_CONFIG.blanks.filter((b) => PANTS_BLANK_IDS.has(b.id));
    for (const p of builtinPants) {
      if (!cleaned.some((b) => b.id === p.id)) cleaned.push(structuredClone(p));
    }
  }
  return cleaned;
}

/** How a custom .glb garment handles fabric colors: recolorable by default. */
export function normalizeCustomGlbColorMode(raw: unknown): CustomGlbColorMode {
  return raw === 'keep-file' ? 'keep-file' : 'recolor';
}

/** Keeps a valid https:// .glb URL untouched (never passed through image rewriting). Invalid or Drive links return ''. */
export function sanitizeCustomGlbUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const url = raw.trim();
  if (!url || !/^https:\/\//i.test(url)) return '';
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'drive.google.com' ||
      host === 'docs.google.com' ||
      host.endsWith('.googleusercontent.com') ||
      host === 'googleusercontent.com'
    ) {
      return '';
    }
    return parsed.pathname.toLowerCase().endsWith('.glb') ? url : '';
  } catch {
    return '';
  }
}

/** Live settings on top of the defaults. A missing, empty or mistyped value never replaces its default, so switches stay off. */
export function resolveStudioConfig(liveConfig: any): CustomPrintStudioConfig {
  const live = liveConfig?.customPrintStudio;
  const merged: any = { ...DEFAULT_CUSTOM_PRINT_STUDIO_CONFIG };
  if (live && typeof live === 'object') {
    for (const [key, fallback] of Object.entries(DEFAULT_CUSTOM_PRINT_STUDIO_CONFIG)) {
      const value = live[key];
      if (value && typeof value === typeof fallback) merged[key] = value;
      else if (value === false && typeof fallback === 'boolean') merged[key] = false;
    }
  }
  const usable = (list: unknown): BlankGarmentPreset[] =>
    (Array.isArray(list) ? list : [])
      .filter((b) => b?.id && b.shapeType && b.enabled !== false)
      .map((b) => {
        const customGlbUrl = sanitizeCustomGlbUrl(b.customGlbUrl);
        const next: BlankGarmentPreset = { ...b, zones: b.zones?.length ? b.zones : ALL_ZONES };
        if (customGlbUrl) {
          next.customGlbUrl = customGlbUrl;
          next.customGlbColorMode = normalizeCustomGlbColorMode(b.customGlbColorMode);
        } else {
          delete next.customGlbUrl;
          delete next.customGlbColorMode;
        }
        return next;
      });
  const blanks = migrateBlankGarments(usable(merged.blanks));
  merged.blankOrder = (Array.isArray(merged.blankOrder) ? merged.blankOrder : []).filter(
    (id: string) => !REMOVED_BLANK_IDS.has(String(id || '')),
  );
  merged.pinnedBlanks = (Array.isArray(merged.pinnedBlanks) ? merged.pinnedBlanks : []).filter(
    (id: string) => !REMOVED_BLANK_IDS.has(String(id || '')),
  );
  if (REMOVED_BLANK_IDS.has(String(merged.defaultBlankId || ''))) {
    merged.defaultBlankId = DEFAULT_CUSTOM_PRINT_STUDIO_CONFIG.defaultBlankId;
  }
  merged.blanks = sortBlanks(blanks.length ? blanks : usable(DEFAULT_CUSTOM_PRINT_STUDIO_CONFIG.blanks), merged);
  merged.showSizeGuide = live?.showSizeGuide === true;
  merged.showPriceEstimate = live?.showPriceEstimate === true;
  merged.allowCustomerTextPrint = live?.allowCustomerTextPrint === true;
  merged.aiPrintEnabled = live?.aiPrintEnabled === true;
  merged.bgRemoveCustomerMode = live?.bgRemoveCustomerMode === 'solid' ? 'solid' : 'off';
  merged.priceTable = sanitizePriceTable(live?.priceTable).filter((line) => line.enabled);
  return merged;
}

/** Fabric colors set in /admin, or the built-in ones. */
export function fabricPalette(liveConfig: any): ShirtColorOption[] {
  const live = liveConfig?.studio?.colors;
  const colors = (Array.isArray(live) ? live : []).filter((c: any) => /^#[0-9a-f]{6}$/i.test(c?.hex) && c.nameVi);
  return colors.length ? colors : DEFAULT_SHIRT_COLORS;
}

/** The owner or staff tests the hidden studio: logged in to /admin or /ql on this browser, or ?previewStudio=1 in the address. */
export function isStudioPreview(): boolean {
  if (new URLSearchParams(window.location.search).get(PREVIEW_PARAM) === '1') return true;
  if (designerToken()) return true;
  try {
    return Boolean(localStorage.getItem(ADMIN_TOKEN_KEY) || sessionStorage.getItem(ADMIN_TOKEN_KEY));
  } catch {
    return false;
  }
}

/** Local background removal for customer uploads: on when set to 'solid' in /admin, or while previewing (?previewStudio=1 / admin). */
export function isCustomerBgRemoveEnabled(cfg: Pick<CustomPrintStudioConfig, 'bgRemoveCustomerMode'>): boolean {
  return cfg.bgRemoveCustomerMode === 'solid' || isStudioPreview();
}

/** Customer text printing: on when enabled in /admin, or while previewing (?previewStudio=1 / admin). */
export function isCustomerTextPrintEnabled(cfg: Pick<CustomPrintStudioConfig, 'allowCustomerTextPrint'>): boolean {
  return cfg.allowCustomerTextPrint === true || isStudioPreview();
}

/** AI print generator: on when enabled in /admin, or while previewing (?previewStudio=1 / admin). */
export function isAiPrintEnabled(cfg: Pick<CustomPrintStudioConfig, 'aiPrintEnabled'>): boolean {
  return cfg.aiPrintEnabled === true || isStudioPreview();
}

/** Both languages as safe HTML; the page shows the one in use. Vietnamese compound words never break across lines. */
export function bilingualHtml(vi: string, en: string): string {
  return `<span class="lang-vi">${formatVietnameseInlineHtml(vi)}</span><span class="lang-en">${formatVietnameseInlineHtml(en || vi)}</span>`;
}

/** Fills every [data-cps-copy="cardTitle"] with cardTitleVi / cardTitleEn of the settings. */
export function applyStudioCopy(container: ParentNode, cfg: CustomPrintStudioConfig): void {
  container.querySelectorAll<HTMLElement>('[data-cps-copy]').forEach((el) => {
    const key = el.dataset.cpsCopy;
    const { [`${key}Vi`]: vi, [`${key}En`]: en } = cfg as any;
    const html = bilingualHtml(vi, en);
    if (vi && el.innerHTML !== html) el.innerHTML = html;
  });
}

/** The card is already in the page as the owner last set it, and the live settings have not arrived yet (only defaults, no fetchedAt). */
export function isStudioCardBuilt(card: HTMLElement): boolean {
  return card.dataset.built === '1' && !(window as any).__ITSME_LIVE_CONFIG__?.fetchedAt;
}

/**
 * Texts, picture and link of the studio card (StudioCard.astro) and of its pinned copy (StudioPin.astro).
 * from: page the studio leads back to. Returns false while the card is closed to this visitor.
 */
export function updateStudioCard(card: HTMLElement, cfg: CustomPrintStudioConfig, from = ''): boolean {
  if (isStudioCardBuilt(card)) return true;
  fillStudioCard(card, cfg, from);
  const pin = document.getElementById('itsme-studio-pin');
  if (pin) fillStudioCard(pin, cfg, from);
  return cfg.galleryCardEnabled || isStudioPreview();
}

function fillStudioCard(card: HTMLElement, cfg: CustomPrintStudioConfig, from: string): void {
  applyStudioCopy(card, cfg);

  const picture = card.querySelector<HTMLImageElement>('[data-studio-picture]')!;
  const showPicture = (on: boolean) => {
    picture.classList.toggle('hidden', !on);
    card.querySelector('[data-studio-art]')?.classList.toggle('hidden', on);
  };
  const url = cfg.cardPreviewImageUrl;
  if (picture.getAttribute('src') !== (url || null)) {
    showPicture(false); // the drawn shirt stays until the picture is really there
    picture.onload = () => showPicture(true);
    if (url) picture.src = url;
    else picture.removeAttribute('src');
  }

  card.querySelector('[data-studio-draft]')?.classList.toggle('hidden', cfg.galleryCardEnabled);
  const params = new URLSearchParams();
  if (new URLSearchParams(window.location.search).get(PREVIEW_PARAM) === '1') params.set(PREVIEW_PARAM, '1');
  if (from) params.set('from', from);
  card.querySelector('a')!.search = params.toString();
}

/** Address on this site as a path, or '' for anything that leads elsewhere (or back to the studio itself). */
function safeLocalPath(raw: unknown): string {
  if (typeof raw !== 'string' || !raw.startsWith('/')) return '';
  try {
    const url = new URL(raw, window.location.origin);
    if (url.origin !== window.location.origin || url.pathname.startsWith(STUDIO_PATH)) return '';
    return url.pathname + url.search + url.hash;
  } catch {
    return '';
  }
}

/** Where "back" leads: ?from= first, then the gallery page the visitor came from, then the home page. */
export function resolveStudioReturnUrl(home = '/'): string {
  const from = safeLocalPath(new URLSearchParams(window.location.search).get('from'));
  if (from) return from;
  try {
    const state = JSON.parse(sessionStorage.getItem(RETURN_STATE_KEY) || 'null');
    return safeLocalPath(state?.returnUrl) || safeLocalPath(sessionStorage.getItem(LAST_GALLERY_URL_KEY)) || home;
  } catch {
    return home;
  }
}

/** Clean a label shown on the UI menu so it stays readable and valid in Windows/macOS/iOS/Android filenames. */
export function sanitizeDownloadPart(raw: string): string {
  return String(raw || '')
    .normalize('NFC')
    .replace(/\s*\/\s*/g, '-')
    .replace(/[\\:*?"<>|#\x00-\x1f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[.\s-]+|[.\s-]+$/g, '');
}

/** Joins visible menu labels into a clean, cross-platform download filename without exceeding OS path limits. */
export function buildDownloadFileName(
  parts: Array<string | null | undefined>,
  ext = 'jpg',
  maxBaseLen = 140,
): string {
  const clean = parts.map((p) => sanitizeDownloadPart(p || '')).filter(Boolean);
  let base = clean.join(' - ') || 'ITSME';
  if (base.length > maxBaseLen) base = base.slice(0, maxBaseLen).replace(/[.\s,-]+$/g, '');
  return `${base}.${ext.replace(/^\./, '')}`;
}

/** A print ready for canvas and WebGL (CORS), from the first storage that answers. */
export async function loadPrintImage(
  print: Pick<PrintGraphicItem, 'src' | 'r2Key' | 'driveId'>,
  storage?: StorageRuntimeConfig | null,
): Promise<HTMLImageElement> {
  const candidates = getPrintImageCandidates(print, storage, 1600);
  // Only an address the storage failover cannot build by itself (no key, not Cloudinary)
  const plainUrl = candidates.find((c) => c.url === print.src && c.provider !== 'cloudinary')?.url;
  try {
    const { img } = await loadImageWithCorsFailover({
      cloudinaryUrl: plainUrl ? '' : print.src,
      driveId: print.driveId,
      r2Key: print.r2Key,
      width: 1600,
      storage,
    });
    return img;
  } catch (err) {
    if (!plainUrl) throw err;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = plainUrl;
    await img.decode();
    return img;
  }
}
