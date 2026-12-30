/**
 * Free pictures (CC0 / public domain) offered next to the shop's prints.
 * free-library.json is written by `Upload-Tools/kho-mien-phi.mjs`: every item records its source and license.
 * Items are ordinary prints (PRINT-90001+), so search, share links, order notes and the hide switch in /admin work.
 */
import type { PrintGraphicItem } from '../types';
import free from './free-library.json';
import prints from './prints.json';

export interface FreePrintItem extends PrintGraphicItem {
  free: true;
  /** "CC0 1.0" or "Public Domain" */
  license: string;
  /** Page the file came from */
  source: string;
  author?: string;
  /** 4K original: not listed by address, staff ask Apps Script for it */
  hd: { id: string; ext: 'png' | 'jpg' };
}

export const FREE_PRINTS = free as unknown as FreePrintItem[];

/** The shop's prints followed by the free ones. */
export const CATALOG_WITH_FREE: PrintGraphicItem[] = [...(prints as PrintGraphicItem[]), ...FREE_PRINTS];
