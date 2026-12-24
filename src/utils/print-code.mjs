// @ts-check
/**
 * Print graphics ("hình in"): code "PRINT-<main shirt number>-<print number>", e.g. PRINT-051-1 = print 1 of ITSME-051.
 * The PRINT- prefix keeps them apart from shirts (ITSME-051) and sub-pictures (ITSME-051-P1).
 * Plain JS because the PC tool (Upload-Tools/lib/print-graphics.mjs) imports it too.
 */

/**
 * Accepts "P-51-1", "p_051_2", "PRINT-051-1", "print-051-1_a1b2c3d4" (name of an uploaded file).
 * A missing print number means 1. Shirt number 0 means the print belongs to no shirt.
 */
const PRINT_NAME = /^p(?:rint)?[-_\s]*0*(\d{1,5})(?:[-_\s]+0*(\d{1,3}))?(?:_[a-f0-9]{8})?$/i;

/**
 * @param {unknown} raw file name without extension, or any spelling of a print code
 * @returns {{ mainNum: number, subIndex: number, parentCode: string, code: string } | null} null = not a print graphic
 */
export function parsePrintCode(raw) {
  const m = String(raw || '').trim().replace(/^#/, '').match(PRINT_NAME);
  if (!m) return null;
  const mainNum = Number(m[1]);
  const subIndex = Number(m[2]) || 1;
  const main = String(mainNum).padStart(3, '0');
  return {
    mainNum,
    subIndex,
    parentCode: mainNum > 0 ? `ITSME-${main}` : '',
    code: `PRINT-${main}-${subIndex}`,
  };
}

/** @param {unknown} raw @returns {string} "PRINT-051-1", or '' when raw is not a print code */
export function normalizePrintCode(raw) {
  return parsePrintCode(raw)?.code || '';
}
