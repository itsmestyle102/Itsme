/**
 * Free pictures (CC0 / public domain) offered next to the shop's prints.
 * free-library.json is written by `Upload-Tools/kho-mien-phi.mjs`: every item records its source and license.
 * Loaded lazily from `/free-library.json` so initial bundles stay small as the library grows (~1200+ items).
 */
import type { PrintGraphicItem } from '../types';
import { normalizePrintCode } from '../utils/print-code.mjs';

export type FreeHdExt = 'webp' | 'png' | 'jpg';

export interface FreePrintItem extends PrintGraphicItem {
  free: true;
  /** "CC0 1.0" or "Public Domain" */
  license: string;
  /** Page the file came from */
  source: string;
  author?: string;
  /** 420px WebP thumbnail on R2, next to r2Key */
  thumbKey?: string;
  /** 4K original: not listed by address, staff ask Apps Script for it */
  hd: { id: string; ext: FreeHdExt };
}

let cached: FreePrintItem[] = [];
let pending: Promise<FreePrintItem[]> | null = null;

/** Free prints already loaded in this tab, or [] before the first fetch finishes. */
export function freePrintsNow(): FreePrintItem[] {
  return cached;
}

/** True for free-library codes (PRINT-9xxxx). */
export function isFreeCode(code: unknown): boolean {
  const norm = normalizePrintCode(code);
  return /^PRINT-9\d{4}$/.test(norm);
}

/** Fetches `/free-library.json` once and memoizes the promise; clears on error so callers can retry. */
export function loadFreePrints(): Promise<FreePrintItem[]> {
  if (pending) return pending;
  const req = fetch('/free-library.json')
    .then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!Array.isArray(data)) throw new Error('Invalid free-library.json');
      cached = data as FreePrintItem[];
      return cached;
    })
    .catch((err) => {
      if (pending === req) pending = null;
      throw err;
    });
  pending = req;
  return req;
}
