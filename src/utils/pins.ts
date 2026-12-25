/**
 * One list of pinned codes (Sheet 05, cell B32) serves two pages: shirts (ITSME-051) stand first on the home page,
 * 2D prints (PRINT-015) on /kho-hinh-in-2d. Each kind is numbered and arranged on its own.
 */
import { normalizePrintCode } from './print-code.mjs';
import { normalizeDesignCode, withBase } from './url';

export const isPrintPin = (code: string) => code.startsWith('PRINT-');

/** "51" -> ITSME-051, "C15" -> PRINT-015 */
export const normalizePinCode = (raw: unknown): string => normalizePrintCode(raw) || normalizeDesignCode(String(raw ?? ''));

/** The two pages whose order the admin arranges in the tab "Ghim & Lùi cuối" */
export type PinPage = 'shirts' | 'prints';

export const pinPageOf = (code: string): PinPage => (isPrintPin(code) ? 'prints' : 'shirts');

/** Codes typed while arranging one page: on the print page a bare "15" means PRINT-015 and "51-1" means PRINT-051-1 */
export const readTypedPin = (raw: string, page: PinPage): string =>
  (page === 'prints' && normalizePrintCode(`C${raw.trim()}`)) || normalizePinCode(raw);

/** Codes as stored in the Sheet, where the owner may have typed "C15" */
export const readStoredPins = (codes: unknown): string[] =>
  Array.isArray(codes) ? [...new Set(codes.map(normalizePinCode).filter(Boolean))] : [];

export function groupPins(codes: string[]) {
  return [
    { vi: '👕 Áo ở trang chủ', en: '👕 Shirts on the home page', codes: codes.filter((c) => !isPrintPin(c)) },
    { vi: '🖼️ Hình in ở Kho hình in 2D', en: '🖼️ Prints in the 2D library', codes: codes.filter(isPrintPin) },
  ].filter((group) => group.codes.length > 0);
}

export const swapPins = (codes: string[], a: string, b: string): string[] =>
  codes.map((c) => (c === a ? b : c === b ? a : c));

/** Opens the print page with the large picture of this print */
export const printPageUrl = (base: string, code: string): string =>
  `${withBase(base, 'kho-hinh-in-2d')}?print=${encodeURIComponent(code)}`;
