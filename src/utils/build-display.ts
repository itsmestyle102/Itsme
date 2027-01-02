import { SITE_CONFIG } from '../config/site';
import {
  applyMoves,
  hiddenSetOf,
  isHidden,
  sanitizeDesignMoves,
  sanitizeHiddenDesigns,
  type DesignMove,
} from './design-display';
import { normalizePinCode } from './pins';

export interface BuildDisplayConfig {
  pinnedDesigns: string[];
  demotedDesigns: string[];
  designMoves: DesignMove[];
  hiddenDesigns: string[];
  /** The print studio card is switched on in /admin: its place is kept from the first paint, so the grid does not jump */
  studioCard: boolean;
  studioCardOnCategories: boolean;
  /** Prints replaced in /admin: known from the first paint, so phones do not download the old picture first */
  printOverrides: Record<string, Record<string, unknown>>;
}

export interface OrderedDisplayItem<T> {
  item: T;
  baseIndex: number;
  hidden: boolean;
}

const FETCH_TIMEOUT_MS = 4000;

const emptyBuildDisplay = (): BuildDisplayConfig => ({
  pinnedDesigns: [],
  demotedDesigns: [],
  designMoves: [],
  hiddenDesigns: [],
  studioCard: false,
  studioCardOnCategories: false,
  printOverrides: {},
});

const OVERRIDE_FIELDS = ['title', 'categories', 'parentCode', 'src', 'r2Key', 'driveId', 'uploadedAt', 'hidden'];

/** Same content as the live list, without the empty fields */
function compactOverrides(raw: unknown): Record<string, Record<string, unknown>> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, Record<string, unknown>> = {};
  for (const [key, meta] of Object.entries(raw as Record<string, Record<string, unknown> | null>)) {
    if (!meta || typeof meta !== 'object') continue;
    const code = String(meta.code || key);
    out[code] = Object.fromEntries(
      OVERRIDE_FIELDS.filter((f) => (Array.isArray(meta[f]) ? (meta[f] as unknown[]).length : meta[f])).map((f) => [f, meta[f]]),
    );
  }
  return out;
}

const toStringArray = (raw: unknown): string[] =>
  Array.isArray(raw) ? raw.map((v) => String(v ?? '').trim()).filter(Boolean) : [];

let buildDisplayPromise: Promise<BuildDisplayConfig> | null = null;

/**
 * Reads SITE_CONFIG.edgeConfigUrl once per build (4s timeout).
 * Always resolves to valid arrays and never fails the build.
 */
export function getBuildDisplay(): Promise<BuildDisplayConfig> {
  if (buildDisplayPromise) return buildDisplayPromise;
  buildDisplayPromise = (async (): Promise<BuildDisplayConfig> => {
    const url = SITE_CONFIG.edgeConfigUrl;
    if (!url || typeof fetch !== 'function') return emptyBuildDisplay();

    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS) : null;

    try {
      const res = await fetch(url, {
        signal: controller?.signal,
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) return emptyBuildDisplay();
      const data = (await res.json()) as Record<string, unknown> | null;
      if (!data || typeof data !== 'object') return emptyBuildDisplay();
      const studio = data.customPrintStudio as Record<string, unknown> | undefined;
      return {
        pinnedDesigns: toStringArray(data.pinnedDesigns),
        demotedDesigns: toStringArray(data.demotedDesigns),
        designMoves: sanitizeDesignMoves(data.designMoves),
        hiddenDesigns: sanitizeHiddenDesigns(data.hiddenDesigns),
        studioCard: studio?.galleryCardEnabled === true,
        studioCardOnCategories: studio?.showCardOnCategoryPages === true,
        printOverrides: compactOverrides(studio?.printOverrides),
      };
    } catch {
      return emptyBuildDisplay();
    } finally {
      if (timer !== null) clearTimeout(timer);
    }
  })();
  return buildDisplayPromise;
}

/**
 * Pure ordering matching applyDisplayOrder in GalleryMasonry.astro:
 * [0] pinned -> [1] middle (input order + applyMoves) -> [2] demoted -> [3] hidden.
 * Preserves every input item without dropping or duplicating any.
 */
export function orderLikeLive<T>(
  items: readonly T[],
  codeOf: (item: T) => unknown,
  display?: Partial<BuildDisplayConfig> | null,
): OrderedDisplayItem<T>[] {
  if (!Array.isArray(items) || items.length === 0) return [];

  const pinnedCodes = Array.isArray(display?.pinnedDesigns) ? display.pinnedDesigns : [];
  const demotedCodes = Array.isArray(display?.demotedDesigns) ? display.demotedDesigns : [];
  const designMoves = sanitizeDesignMoves(display?.designMoves);
  const hiddenSet = hiddenSetOf(display?.hiddenDesigns);

  const pinRankMap = new Map<string, number>();
  pinnedCodes.forEach((raw, idx) => {
    const norm = normalizePinCode(raw);
    if (norm && !pinRankMap.has(norm)) pinRankMap.set(norm, idx);
  });

  const demoteRankMap = new Map<string, number>();
  demotedCodes.forEach((raw, idx) => {
    const norm = normalizePinCode(raw);
    if (norm && !pinRankMap.has(norm) && !demoteRankMap.has(norm)) {
      demoteRankMap.set(norm, idx);
    }
  });

  interface Entry {
    item: T;
    baseIndex: number;
    code: string;
  }

  const tierPinned: Entry[] = [];
  const tierMiddle: Entry[] = [];
  const tierDemoted: Entry[] = [];
  const tierHidden: Entry[] = [];

  for (let baseIndex = 0; baseIndex < items.length; baseIndex++) {
    const item = items[baseIndex];
    const code = normalizePinCode(codeOf(item));
    const entry: Entry = { item, baseIndex, code };
    if (code && isHidden(code, hiddenSet)) {
      tierHidden.push(entry);
    } else if (code && pinRankMap.has(code)) {
      tierPinned.push(entry);
    } else if (code && demoteRankMap.has(code)) {
      tierDemoted.push(entry);
    } else {
      tierMiddle.push(entry);
    }
  }

  tierPinned.sort(
    (a, b) => pinRankMap.get(a.code)! - pinRankMap.get(b.code)! || a.baseIndex - b.baseIndex,
  );
  tierDemoted.sort(
    (a, b) => demoteRankMap.get(a.code)! - demoteRankMap.get(b.code)! || a.baseIndex - b.baseIndex,
  );

  const middleByCode = new Map<string, Entry>();
  const middleNoCode: Entry[] = [];
  const middleBaseCodes: string[] = [];
  for (const entry of tierMiddle) {
    if (entry.code && !middleByCode.has(entry.code)) {
      middleByCode.set(entry.code, entry);
      middleBaseCodes.push(entry.code);
    } else {
      middleNoCode.push(entry);
    }
  }

  const middleOrderedCodes = applyMoves(middleBaseCodes, designMoves);
  const orderedMiddle: Entry[] = [];
  for (const code of middleOrderedCodes) {
    const entry = middleByCode.get(code);
    if (entry) orderedMiddle.push(entry);
  }
  for (const entry of middleNoCode) orderedMiddle.push(entry);

  return [
    ...tierPinned.map(({ item, baseIndex }) => ({ item, baseIndex, hidden: false })),
    ...orderedMiddle.map(({ item, baseIndex }) => ({ item, baseIndex, hidden: false })),
    ...tierDemoted.map(({ item, baseIndex }) => ({ item, baseIndex, hidden: false })),
    ...tierHidden.map(({ item, baseIndex }) => ({ item, baseIndex, hidden: true })),
  ];
}
