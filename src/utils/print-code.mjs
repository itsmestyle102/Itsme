// @ts-check
/**
 * Print graphics ("hình in"), written with the letter C in file names:
 *   C1, C-1          -> PRINT-001    stands alone in the print library
 *   51-C1, C-51-1    -> PRINT-051-1  print 1 of shirt ITSME-051 (also C1 inside a folder named "51")
 * Sub-pictures of a shirt use the letter P instead (see sub-pics.mjs).
 * Plain JS because the PC tool (Upload-Tools/lib/print-graphics.mjs) imports it too.
 */
import { shirtCodeOfFolder } from './sub-pics.mjs';

const ALONE = /^c[-_\s]*0*(\d{1,4})$/i;
const SHIRT_FIRST = /^(?:itsme)?[-_\s#]*0*(\d{1,5})[-_\s]*c[-_\s]*0*(\d{1,3})$/i;
const SHIRT_AFTER_C = /^c[-_\s]*0*(\d{1,5})[-_\s]+0*(\d{1,3})$/i;
/** Official code, also with the hash that uploaded files carry: "print-051-1_a1b2c3d4" */
const OFFICIAL = /^print[-_\s]*0*(\d{1,5})(?:[-_\s]+0*(\d{1,3}))?(?:_[a-f0-9]{8})?$/i;

/**
 * @param {unknown} raw file name without extension, or any spelling of a print code
 * @param {string} [folderMain] shirt code of the folder holding the file, e.g. "ITSME-051"
 * @returns {{ standalone: boolean, mainNum: number, subIndex: number, parentCode: string, code: string } | null} null = not a print
 */
export function parsePrintCode(raw, folderMain = '') {
  const stem = String(raw || '').trim().replace(/^#/, '');
  const alone = stem.match(ALONE);
  const official = stem.match(OFFICIAL);
  const attached = stem.match(SHIRT_FIRST) || stem.match(SHIRT_AFTER_C) || (official?.[2] ? official : null);

  let mainNum = 0;
  let subIndex = 0;
  if (attached) {
    mainNum = Number(attached[1]);
    subIndex = Number(attached[2]);
  } else if (alone) {
    mainNum = Number(shirtCodeOfFolder(folderMain).replace('ITSME-', ''));
    subIndex = Number(alone[1]);
  } else if (official) {
    subIndex = Number(official[1]);
  }
  if (!subIndex) return null;

  const pad = (/** @type {number} */ n) => String(n).padStart(3, '0');
  return mainNum
    ? { standalone: false, mainNum, subIndex, parentCode: `ITSME-${pad(mainNum)}`, code: `PRINT-${pad(mainNum)}-${subIndex}` }
    : { standalone: true, mainNum: 0, subIndex, parentCode: '', code: `PRINT-${pad(subIndex)}` };
}

/** @param {unknown} raw @returns {string} "PRINT-001" or "PRINT-051-1", '' when raw is not a print code */
export function normalizePrintCode(raw) {
  return parsePrintCode(raw)?.code || '';
}
