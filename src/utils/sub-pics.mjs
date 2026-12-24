// @ts-check
/**
 * Sub-pictures ("ảnh phụ"): each one has its own code "<main code>-P<number>", e.g. ITSME-051-P1, and is a normal
 * row of the media map (Sheet 09). Everything keyed by code (CDN failover, recolor, statistics) therefore works as is.
 * Plain JS because the PC tool (Upload-Tools/lib/sub-pics.mjs) imports it too.
 */

const SUB_CODE = /^(.+)-P(\d{1,2})$/;

/** Same rules as normalizeDesignCode in url.ts. @param {string} raw */
export function normalizeCode(raw) {
  const s = String(raw || '').trim().toUpperCase().replace(/^#/, '');
  const m = s.match(/^(?:ITSME[-_\s]*)?0*(\d+)$/);
  return m && Number(m[1]) > 0 ? `ITSME-${m[1].padStart(3, '0')}` : s;
}

/** @param {string} code */
export function isSubPicCode(code) {
  return SUB_CODE.test(normalizeCode(code));
}

/** @param {string} code @returns {{ main: string, index: number } | null} */
export function splitSubPicCode(code) {
  const m = normalizeCode(code).match(SUB_CODE);
  return m ? { main: normalizeCode(m[1]), index: Number(m[2]) } : null;
}

/**
 * Sub-pictures of one main picture, in order.
 * @param {string} mainCode
 * @param {Record<string, { d?: string, r?: string, o?: string }> | null | undefined} mediaMap
 */
export function listSubPics(mainCode, mediaMap) {
  const main = normalizeCode(mainCode);
  /** @type {Array<{ code: string, index: number, r2Key: string, driveId: string, override: string }>} */
  const out = [];
  if (!main) return out;
  for (const [key, entry] of Object.entries(mediaMap || {})) {
    const sub = splitSubPicCode(key);
    if (!sub || sub.main !== main || !entry || !(entry.r || entry.d || entry.o)) continue;
    out.push({
      code: normalizeCode(key),
      index: sub.index,
      r2Key: entry.r || '',
      driveId: entry.d || '',
      override: entry.o || '',
    });
  }
  return out.sort((a, b) => a.index - b.index);
}

/**
 * Reads the code from a file name: "51-1", "51 (1)", "51-P1", "51-P-1", "51P1" -> sub-picture 1 of ITSME-051.
 * Inside a folder named after the main picture ("51") any file name works, "P1", "P-1" and "1" give the number.
 * index 0 = number not given.
 * MUST behave like parseSubPicName_ in Google-Apps-Script/Code.gs.
 * @param {string} fileName @param {string} [folderMain]
 */
export function parseSubPicName(fileName, folderMain = '') {
  const raw = String(fileName || '').replace(/\.[^.]+$/, '').normalize('NFC').trim();
  const stem = raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const m =
    stem.match(/^(?:itsme)?[-_\s#]*0*(\d{1,5})[-_.\s]+(?:p|sub|phu|anh[-_\s]*phu)?[-_\s]*0*(\d{1,2})$/i) ||
    stem.match(/^(?:itsme)?[-_\s#]*0*(\d{1,5})\s*(?:p[-_\s]*0*|\(\s*0*)(\d{1,2})\s*\)?$/i) ||
    raw.match(/^(.+?)[-_\s]+p0*(\d{1,2})$/i);
  const main = m ? normalizeCode(m[1].replace(/\s+/g, '-')) : '';
  if (folderMain) {
    const only = stem.match(/^(?:p[-_\s]*)?\(?0*(\d{1,2})\)?$/i);
    const index = m && main === folderMain ? Number(m[2]) : only ? Number(only[1]) : 0;
    return { main: folderMain, index };
  }
  return m ? { main, index: Number(m[2]) } : { main: normalizeCode(raw.replace(/\s+/g, '-')), index: 0 };
}

/** Shirt code of a folder named after a shirt ("51", "ITSME-051"), '' for any other folder. @param {string} [folderName] */
export function shirtCodeOfFolder(folderName) {
  const code = normalizeCode(folderName || '');
  return /^ITSME-\d+$/.test(code) ? code : '';
}

/**
 * For folders that hold main pictures too: only a name that clearly gives a shirt number and a sub-picture number counts.
 * @param {string} fileName @param {string} [folderMain]
 * @returns {{ main: string, index: number } | null} null = not a sub-picture ("51.png" stays a main picture, even in folder "51")
 */
export function parseExplicitSubPicName(fileName, folderMain = '') {
  const stem = String(fileName || '').replace(/\.[^.]+$/, '');
  if (folderMain && normalizeCode(stem) === folderMain) return null;
  for (const folder of folderMain ? [folderMain, ''] : ['']) {
    const sub = parseSubPicName(fileName, folder);
    if (sub.index > 0 && shirtCodeOfFolder(sub.main)) return sub;
  }
  return null;
}
