/** Search document of one 2D print. Shared by the print library and /kho-hinh-in-2d, small on purpose. */
import { getStyleSlug } from '../data/styles';
import { parsePrintCode } from './print-code.mjs';
import type { PrintLibraryItem } from './prints';
import { searchTextOf, type SearchDoc } from './smart-search';

export function printDoc(print: PrintLibraryItem): SearchDoc<PrintLibraryItem> {
  const code = parsePrintCode(print.code);
  return {
    item: print,
    slugs: [...new Set(print.categories.map(getStyleSlug))],
    nums: code ? [code.mainNum, code.subIndex].filter(Boolean).map(String) : [],
    text: searchTextOf([print.code, print.parentCode, print.title, ...(print.keywords || [])], print.categories),
  };
}
