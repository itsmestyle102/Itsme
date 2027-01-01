import type { CustomPrintStudioConfig } from '../config/site';
import { isFreeCode } from '../data/free-library';
import overrideThumbs from '../data/override-thumbs.json';
import type { PrintGraphicItem } from '../types';
import { normalizePrintCode, parsePrintCode } from './print-code.mjs';
import { normalizePinCode } from './pins';
import { slugify } from './slug';
import {
  buildStorageCandidates,
  normalizeDesignCode,
  providerOfUrl,
  type StorageCandidate,
  type StorageRuntimeConfig,
} from './url';

export { normalizePrintCode };

const OVERRIDE_THUMBS = overrideThumbs as Record<string, string>;

export function overrideThumbKey(r2Key?: string): string {
  const clean = String(r2Key || '').trim().replace(/^\/+/, '').split(/[?#]/)[0];
  if (!clean) return '';
  const stem = clean.slice(clean.lastIndexOf('/') + 1).replace(/\.[^./]+$/, '');
  const hash = stem && Object.prototype.hasOwnProperty.call(OVERRIDE_THUMBS, stem) ? OVERRIDE_THUMBS[stem] : '';
  return typeof hash === 'string' && hash ? `designs/print-thumb/${stem}_${hash}.webp` : '';
}

/** A print as shown to customers: catalog entry + what the admin changed. */
export interface PrintLibraryItem extends PrintGraphicItem {
  /** Small 420px thumbnail on R2 (used by free-library items) */
  thumbKey?: string;
  pinned?: boolean;
  /** Order given by the admin: pinned prints first (0, 1, 2...), then all others, then those moved to the end */
  place: number;
}

/** The shirt being viewed: its own prints come first, then prints of the same style. */
export interface PrintSortContext {
  parentCode?: string;
  categories?: string[];
  /** Live settings with the codes pinned to the top and moved to the end (hearts of the admin) */
  live?: { pinnedDesigns?: string[]; demotedDesigns?: string[] } | null;
  /** Set false when merging only free-library prints so shop uploads from /admin are not duplicated there. */
  includeAdminUploads?: boolean;
}

/**
 * Ordered image URLs of a print (R2 -> Cloudinary -> Drive, following the live storage settings).
 * The media map is not consulted: prints.json and the admin overrides are the only source for prints.
 */
export function getPrintImageCandidates(
  print: Pick<PrintGraphicItem, 'src' | 'r2Key' | 'driveId'>,
  storage?: StorageRuntimeConfig | null,
  width?: number,
): StorageCandidate[] {
  const src = String(print.src || '').trim();
  const provider = providerOfUrl(src, storage?.r2PublicUrl);
  const candidates = buildStorageCandidates({
    cloudinaryUrl: provider === 'cloudinary' ? src : '',
    r2Key: print.r2Key,
    driveId: print.driveId,
    width,
    storage,
  });
  if (/^https?:\/\//i.test(src) && provider !== 'cloudinary' && !candidates.some((c) => c.url === src)) {
    candidates.push({ provider, url: src });
  }
  return candidates;
}

/**
 * Catalog (prints.json) + live admin settings: applies edits, adds prints uploaded straight from /admin,
 * drops hidden ones, then sorts. Order: prints of the viewed shirt, same style, pinned, then catalog order.
 */
export function mergePrintsWithLiveOverrides(
  staticPrints: PrintGraphicItem[],
  config?: Partial<CustomPrintStudioConfig> | null,
  context: PrintSortContext = {},
): PrintLibraryItem[] {
  const overrides = new Map(
    Object.entries(config?.printOverrides || {}).map(([key, meta]) => [normalizePrintCode(meta?.code || key), meta]),
  );
  overrides.delete('');

  const known = new Set(staticPrints.map((p) => normalizePrintCode(p.code)));
  const uploadedFromAdmin: PrintGraphicItem[] = [];
  if (context.includeAdminUploads !== false) {
    for (const [code, meta] of overrides) {
      if (known.has(code) || isFreeCode(code) || !(meta?.r2Key || meta?.src || meta?.driveId)) continue;
      const parsed = parsePrintCode(code)!;
      uploadedFromAdmin.push({
        id: code.toLowerCase(),
        code,
        parentCode: parsed.parentCode,
        subIndex: parsed.subIndex,
        title: code,
        categories: [],
        src: '',
      });
    }
  }

  const pins = (context.live?.pinnedDesigns || []).map(normalizePinCode);
  const demoted = (context.live?.demotedDesigns || []).map(normalizePinCode);
  const placeOf = (code: string) => {
    if (pins.includes(code)) return pins.indexOf(code);
    return demoted.includes(code) ? pins.length + 1 + demoted.indexOf(code) : pins.length;
  };

  const merged: PrintLibraryItem[] = [];
  for (const print of [...uploadedFromAdmin, ...staticPrints]) {
    const meta = overrides.get(normalizePrintCode(print.code));
    if (meta?.hidden) continue;
    // The newest upload wins, wherever it came from. All three addresses change together: a fallback must not show the old picture.
    const uploaded = meta?.r2Key || meta?.src || meta?.driveId;
    const hasOverridePic = Boolean(uploaded && (meta!.uploadedAt || '') >= (print.uploadedAt || ''));
    const picture = hasOverridePic ? meta! : print;
    const item: PrintLibraryItem = {
      ...print,
      title: meta?.title || print.title,
      categories: meta?.categories?.length ? meta.categories : print.categories,
      parentCode: meta?.parentCode ? normalizeDesignCode(meta.parentCode) : print.parentCode,
      src: picture.src || '',
      r2Key: picture.r2Key || '',
      driveId: picture.driveId || '',
      hdKey: picture.hdKey || (!hasOverridePic ? meta?.hdKey : '') || '',
      hdDriveId: picture.hdDriveId || (!hasOverridePic ? meta?.hdDriveId : '') || '',
      uploadedAt: picture.uploadedAt || print.uploadedAt || '',
      pinned: pins.includes(normalizePrintCode(print.code)),
      place: placeOf(normalizePrintCode(print.code)),
    };
    if (hasOverridePic) {
      const thumb = overrideThumbKey(item.r2Key);
      if (thumb) item.thumbKey = thumb;
      else delete item.thumbKey;
    }
    merged.push(item);
  }

  const parentCode = normalizeDesignCode(context.parentCode);
  const styles = new Set((context.categories || []).map(slugify));
  const rank = (p: PrintLibraryItem) =>
    (parentCode && p.parentCode === parentCode ? 4 : 0) +
    (p.categories.some((c) => styles.has(slugify(c))) ? 2 : 0);
  return merged.sort((a, b) => rank(b) - rank(a) || a.place - b.place);
}
