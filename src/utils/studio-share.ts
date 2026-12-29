/**
 * Compact, self-contained 3D design share link encoder & strict validator (`#d=...`).
 *
 * Rules:
 * - Zero runtime imports so `node --test` runs directly and storefront pages add 0 B until used.
 * - Own/personal pictures (`OWN-*`) are NEVER encoded into share links; callers receive `skippedOwnCount`
 *   to remind customers to attach their personal image when sharing.
 * - All link payloads are treated as untrusted input: strict type checks, finite numeric bounds,
 *   length caps, catalog-only blank/print whitelists, and zero raw HTML injection.
 */

export type ShareGarmentArea = 'front' | 'back' | 'left-sleeve' | 'right-sleeve' | 'hood';

export type SharePrintSpot =
  | 'center'
  | 'left-chest'
  | 'right-chest'
  | 'belly'
  | 'full-front'
  | 'nape'
  | 'full-back'
  | 'sleeve-top'
  | 'sleeve-center'
  | 'sleeve-cuff'
  | 'hood-left'
  | 'hood-right'
  | 'hood-back';

export type ShareVec3 = [number, number, number];

export interface StudioSharePrintInput {
  code: string;
  area: ShareGarmentArea;
  spot?: SharePrintSpot | '' | null;
  point?: Readonly<ShareVec3> | null;
  facing?: Readonly<ShareVec3> | null;
  width: number;
  rotationDeg?: number;
  blendStrength?: number;
}

export interface StudioShareInput {
  blankId: string;
  colorHex: string;
  prints: ReadonlyArray<StudioSharePrintInput>;
}

export interface StudioShareEncodeResult {
  /** Base64url token without `#d=` */
  encoded: string;
  /** Hash string `#d=<encoded>` */
  hash: string;
  /** Number of catalog prints encoded */
  includedPrints: number;
  /** Number of own/personal pictures excluded from the link */
  skippedOwnCount: number;
  /** True when the encoded payload fits safely under the length limit */
  withinLimit: boolean;
}

export interface StudioShareUrlResult extends StudioShareEncodeResult {
  url: string;
}

export interface DecodedStudioSharePrint {
  /** Canonical print code owned by the studio catalog */
  code: string;
  area: ShareGarmentArea;
  /** Valid preset spot for this area, or '' when custom dragged point/facing is used */
  spot: SharePrintSpot | '';
  /** 3D point on cloth (meters), present when `spot === ''` */
  point: ShareVec3 | null;
  /** Outward cloth unit normal, present when `spot === ''` */
  facing: ShareVec3 | null;
  /** Clamped width in meters [0.03, 0.6] */
  width: number;
  /** Clamped integer rotation [-180, 180] */
  rotationDeg: number;
  /** Clamped blend strength [0, 1], or null to use studio default */
  blendStrength: number | null;
}

export interface DecodedStudioShare {
  /** Canonical blank id owned by the studio config, or '' when omitted/unknown */
  blankId: string;
  /** True when the link contained a blank id that is no longer in the catalog */
  invalidBlank: boolean;
  /** Lowercase `#rrggbb` color, or '' when omitted/invalid */
  colorHex: string;
  /** Validated catalog prints in placement order (at most MAX_SHARE_PRINTS) */
  prints: DecodedStudioSharePrint[];
  /** Number of prints dropped because code/area was invalid or not in the catalog */
  droppedPrints: number;
}

export interface StudioShareValidationContext {
  /** Enabled blank IDs currently in studio config */
  validBlankIds: ReadonlySet<string> | ReadonlyArray<string>;
  /** Optional allowed garment areas per blank ID */
  blankAreasById?:
    | ReadonlyMap<string, ReadonlyArray<ShareGarmentArea>>
    | Record<string, ReadonlyArray<ShareGarmentArea>>;
  /** Catalog print codes currently available in the print library */
  validPrintCodes: ReadonlySet<string> | ReadonlyArray<string>;
  /** Optional print code normalizer (defaults to safe uppercase trim) */
  normalizePrintCode?: (raw: string) => string;
}

export const SHARE_HASH_KEY = 'd';
export const MAX_SHARE_PRINTS = 8;
export const MAX_SHARE_ENCODED_LEN = 1850;
export const MAX_SHARE_URL_LEN = 2000;

const MAX_DECODED_JSON_LEN = 2500;
const PRINT_WIDTH_MIN = 0.03;
const PRINT_WIDTH_MAX = 0.6;
const ROTATION_MIN = -180;
const ROTATION_MAX = 180;

const SAFE_ID_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
const SAFE_CODE_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,47}$/;
const HEX6_RE = /^#?([0-9a-f]{6})$/i;
const BASE64URL_RE = /^[A-Za-z0-9_-]+$/;

const AREA_TO_SHORT: Readonly<Record<ShareGarmentArea, string>> = Object.freeze({
  front: 'f',
  back: 'b',
  'left-sleeve': 'ls',
  'right-sleeve': 'rs',
  hood: 'h',
});

const SHORT_TO_AREA: Readonly<Record<string, ShareGarmentArea>> = Object.freeze({
  f: 'front',
  b: 'back',
  ls: 'left-sleeve',
  rs: 'right-sleeve',
  h: 'hood',
  front: 'front',
  back: 'back',
  'left-sleeve': 'left-sleeve',
  'right-sleeve': 'right-sleeve',
  hood: 'hood',
});

const SPOT_TO_SHORT: Readonly<Record<SharePrintSpot, string>> = Object.freeze({
  center: 'c',
  'left-chest': 'lc',
  'right-chest': 'rc',
  belly: 'be',
  'full-front': 'ff',
  nape: 'na',
  'full-back': 'fb',
  'sleeve-top': 'st',
  'sleeve-center': 'sc',
  'sleeve-cuff': 'su',
  'hood-left': 'hl',
  'hood-right': 'hr',
  'hood-back': 'hb',
});

const SHORT_TO_SPOT: Readonly<Record<string, SharePrintSpot>> = Object.freeze({
  c: 'center',
  lc: 'left-chest',
  rc: 'right-chest',
  be: 'belly',
  ff: 'full-front',
  na: 'nape',
  fb: 'full-back',
  st: 'sleeve-top',
  sc: 'sleeve-center',
  su: 'sleeve-cuff',
  hl: 'hood-left',
  hr: 'hood-right',
  hb: 'hood-back',
  center: 'center',
  'left-chest': 'left-chest',
  'right-chest': 'right-chest',
  belly: 'belly',
  'full-front': 'full-front',
  nape: 'nape',
  'full-back': 'full-back',
  'sleeve-top': 'sleeve-top',
  'sleeve-center': 'sleeve-center',
  'sleeve-cuff': 'sleeve-cuff',
  'hood-left': 'hood-left',
  'hood-right': 'hood-right',
  'hood-back': 'hood-back',
});

const SPOTS_BY_AREA: Readonly<Record<ShareGarmentArea, ReadonlySet<SharePrintSpot>>> = Object.freeze({
  front: new Set<SharePrintSpot>(['center', 'left-chest', 'right-chest', 'belly', 'full-front']),
  back: new Set<SharePrintSpot>(['center', 'nape', 'full-back']),
  'left-sleeve': new Set<SharePrintSpot>(['sleeve-top', 'sleeve-center', 'sleeve-cuff']),
  'right-sleeve': new Set<SharePrintSpot>(['sleeve-top', 'sleeve-center', 'sleeve-cuff']),
  hood: new Set<SharePrintSpot>(['hood-left', 'hood-right', 'hood-back']),
});

const DEFAULT_SPOT_BY_AREA: Readonly<Record<ShareGarmentArea, SharePrintSpot>> = Object.freeze({
  front: 'center',
  back: 'center',
  'left-sleeve': 'sleeve-center',
  'right-sleeve': 'sleeve-center',
  hood: 'hood-left',
});

interface WirePrintEntry {
  k: string;
  a: string;
  s?: string;
  pt?: ShareVec3;
  fc?: ShareVec3;
  w: number;
  r?: number;
  bl?: number;
}

interface WirePayloadV1 {
  v: 1;
  b?: string;
  c?: string;
  p?: WirePrintEntry[];
}

function ownProp<T>(obj: Readonly<Record<string, T>>, key: string): T | undefined {
  return Object.prototype.hasOwnProperty.call(obj, key) ? obj[key] : undefined;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function roundTo(v: number, decimals: number): number {
  const factor = 10 ** decimals;
  const rounded = Math.round(v * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function defaultNormalizeCode(raw: string): string {
  return String(raw || '').trim().toUpperCase();
}

/** True when a print code represents a customer's personal device picture (`OWN-*`), which must never enter links. */
export function isOwnShareCode(code: unknown): boolean {
  if (typeof code !== 'string') return false;
  return code.trim().toUpperCase().startsWith('OWN');
}

/** Default preset spot for a garment area (used as a safe fallback). */
export function defaultSpotForShareArea(area: ShareGarmentArea): SharePrintSpot {
  return DEFAULT_SPOT_BY_AREA[area];
}

function parseArea(raw: unknown): ShareGarmentArea | null {
  if (typeof raw !== 'string') return null;
  return ownProp(SHORT_TO_AREA, raw.trim()) ?? null;
}

function parseSpotForArea(raw: unknown, area: ShareGarmentArea): SharePrintSpot | '' {
  if (typeof raw !== 'string' || !raw.trim()) return '';
  const spot = ownProp(SHORT_TO_SPOT, raw.trim());
  if (!spot) return '';
  return SPOTS_BY_AREA[area].has(spot) ? spot : '';
}

function parseHexColor(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const match = HEX6_RE.exec(raw.trim());
  return match ? `#${match[1].toLowerCase()}` : '';
}

function parseBoundedPoint(raw: unknown): ShareVec3 | null {
  if (!Array.isArray(raw) || raw.length !== 3) return null;
  const [x, y, z] = raw;
  if (
    typeof x !== 'number' ||
    typeof y !== 'number' ||
    typeof z !== 'number' ||
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    !Number.isFinite(z)
  ) {
    return null;
  }
  if (x < -1 || x > 1 || y < -0.2 || y > 1.6 || z < -0.8 || z > 0.8) return null;
  return [roundTo(x, 3), roundTo(y, 3), roundTo(z, 3)];
}

function parseUnitFacing(raw: unknown): ShareVec3 | null {
  if (!Array.isArray(raw) || raw.length !== 3) return null;
  const [x, y, z] = raw;
  if (
    typeof x !== 'number' ||
    typeof y !== 'number' ||
    typeof z !== 'number' ||
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    !Number.isFinite(z)
  ) {
    return null;
  }
  if (Math.abs(x) > 1.05 || Math.abs(y) > 1.05 || Math.abs(z) > 1.05) return null;
  const len = Math.hypot(x, y, z);
  if (!Number.isFinite(len) || len < 0.05 || len > 2) return null;
  return [roundTo(x / len, 3), roundTo(y / len, 3), roundTo(z / len, 3)];
}

function encodeBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeBase64Url(token: string): string | null {
  if (!token || token.length > MAX_SHARE_ENCODED_LEN || !BASE64URL_RE.test(token)) return null;
  if (token.length % 4 === 1) return null;
  const pad = (4 - (token.length % 4)) % 4;
  const base64 = token.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(pad);
  try {
    const binary = atob(base64);
    if (binary.length > MAX_DECODED_JSON_LEN) return null;
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

/** Extracts the base64url token from a URL hash (`#d=...`), returning `''` when absent or invalid. */
export function extractShareTokenFromHash(rawHash: unknown): string {
  if (typeof rawHash !== 'string') return '';
  const stripped = rawHash.trim().replace(/^#/, '');
  if (!stripped) return '';
  for (const part of stripped.split('&')) {
    const eq = part.indexOf('=');
    if (eq <= 0) continue;
    const key = part.slice(0, eq);
    if (key !== SHARE_HASH_KEY) continue;
    const val = part.slice(eq + 1).trim();
    if (!val || val.length > MAX_SHARE_ENCODED_LEN || !BASE64URL_RE.test(val)) return '';
    return val;
  }
  return '';
}

/**
 * Encodes the current 3D studio state into a compact `#d=...` hash payload.
 * Own/personal pictures are excluded and counted in `skippedOwnCount`.
 */
export function encodeStudioShare(input: StudioShareInput): StudioShareEncodeResult {
  const payload: WirePayloadV1 = { v: 1 };

  const blankId = typeof input?.blankId === 'string' ? input.blankId.trim() : '';
  if (blankId && SAFE_ID_RE.test(blankId)) {
    payload.b = blankId;
  }

  const hex = parseHexColor(input?.colorHex);
  if (hex) {
    payload.c = hex.slice(1);
  }

  const wirePrints: WirePrintEntry[] = [];
  let skippedOwnCount = 0;

  if (Array.isArray(input?.prints)) {
    for (const layer of input.prints) {
      if (!layer || typeof layer !== 'object') continue;
      if (isOwnShareCode(layer.code)) {
        skippedOwnCount++;
        continue;
      }
      if (wirePrints.length >= MAX_SHARE_PRINTS) continue;

      const code = typeof layer.code === 'string' ? layer.code.trim().toUpperCase() : '';
      if (!code || !SAFE_CODE_RE.test(code)) continue;

      const area = parseArea(layer.area);
      if (!area) continue;

      const width =
        typeof layer.width === 'number' && Number.isFinite(layer.width)
          ? roundTo(clamp(layer.width, PRINT_WIDTH_MIN, PRINT_WIDTH_MAX), 3)
          : 0.28;

      const entry: WirePrintEntry = {
        k: code,
        a: AREA_TO_SHORT[area],
        w: width,
      };

      const spot = parseSpotForArea(layer.spot, area);
      if (spot) {
        entry.s = SPOT_TO_SHORT[spot];
      } else {
        const pt = parseBoundedPoint(layer.point);
        const fc = parseUnitFacing(layer.facing);
        if (pt && fc) {
          entry.pt = pt;
          entry.fc = fc;
        } else {
          entry.s = SPOT_TO_SHORT[DEFAULT_SPOT_BY_AREA[area]];
        }
      }

      if (typeof layer.rotationDeg === 'number' && Number.isFinite(layer.rotationDeg)) {
        const rot = Math.round(clamp(layer.rotationDeg, ROTATION_MIN, ROTATION_MAX));
        if (rot !== 0) entry.r = rot;
      }

      if (typeof layer.blendStrength === 'number' && Number.isFinite(layer.blendStrength)) {
        entry.bl = roundTo(clamp(layer.blendStrength, 0, 1), 2);
      }

      wirePrints.push(entry);
    }
  }

  if (wirePrints.length) {
    payload.p = wirePrints;
  }

  const encoded = encodeBase64Url(JSON.stringify(payload));
  const hash = `#${SHARE_HASH_KEY}=${encoded}`;
  return {
    encoded,
    hash,
    includedPrints: wirePrints.length,
    skippedOwnCount,
    withinLimit: encoded.length <= MAX_SHARE_ENCODED_LEN,
  };
}

/** Builds a clean shareable URL (`https://.../tu-thiet-ke#d=...`) under 2,000 chars. */
export function buildStudioShareUrl(
  baseUrl: string,
  input: StudioShareInput,
  options?: { preservePreviewParam?: boolean },
): StudioShareUrlResult {
  const result = encodeStudioShare(input);
  let url = result.hash;
  try {
    const parsed = new URL(baseUrl);
    const keepPreview =
      options?.preservePreviewParam === true && parsed.searchParams.get('previewStudio') === '1';
    parsed.search = keepPreview ? '?previewStudio=1' : '';
    parsed.hash = result.hash;
    url = parsed.toString();
  } catch {
    url = `${String(baseUrl || '').split(/[?#]/)[0]}${result.hash}`;
  }
  return {
    ...result,
    withinLimit: result.withinLimit && url.length <= MAX_SHARE_URL_LEN,
    url,
  };
}

function resolveAllowedAreas(
  blankId: string,
  source: StudioShareValidationContext['blankAreasById'],
): ReadonlySet<ShareGarmentArea> | null {
  if (!blankId || !source) return null;
  const list =
    source instanceof Map
      ? source.get(blankId)
      : Object.prototype.hasOwnProperty.call(source, blankId)
        ? (source as Record<string, ReadonlyArray<ShareGarmentArea>>)[blankId]
        : undefined;
  return Array.isArray(list) ? new Set(list) : null;
}

/**
 * Decodes and strictly validates an untrusted share hash (`#d=...`) or bare token against the live catalog.
 * Returns `null` if the payload is malformed, oversized, wrong version, or contains no valid data.
 */
export function decodeStudioShare(
  rawHashOrToken: unknown,
  ctx: StudioShareValidationContext,
): DecodedStudioShare | null {
  if (typeof rawHashOrToken !== 'string' || !ctx) return null;
  const trimmed = rawHashOrToken.trim();
  if (!trimmed) return null;

  const token =
    trimmed.startsWith('#') || trimmed.includes('=')
      ? extractShareTokenFromHash(trimmed)
      : trimmed;
  if (!token || token.length > MAX_SHARE_ENCODED_LEN || !BASE64URL_RE.test(token)) return null;

  const jsonText = decodeBase64Url(token);
  if (!jsonText || jsonText.length > MAX_DECODED_JSON_LEN) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;

  const obj = parsed as Record<string, unknown>;
  if (obj.v !== 1) return null;

  // Build trusted catalog lookup maps so returned strings always come from our catalog
  const validBlankMap = new Map<string, string>();
  for (const id of ctx.validBlankIds) {
    if (typeof id === 'string' && SAFE_ID_RE.test(id.trim())) {
      const clean = id.trim();
      validBlankMap.set(clean, clean);
    }
  }

  const normalize = ctx.normalizePrintCode || defaultNormalizeCode;
  const validPrintMap = new Map<string, string>();
  for (const code of ctx.validPrintCodes) {
    if (typeof code !== 'string') continue;
    const clean = code.trim();
    if (!clean || isOwnShareCode(clean)) continue;
    const norm = normalize(clean);
    if (norm && !isOwnShareCode(norm)) {
      validPrintMap.set(norm, clean);
    }
  }

  let blankId = '';
  let invalidBlank = false;
  if (obj.b !== undefined) {
    if (typeof obj.b === 'string' && SAFE_ID_RE.test(obj.b.trim())) {
      const matched = validBlankMap.get(obj.b.trim());
      if (matched) blankId = matched;
      else invalidBlank = true;
    } else if (obj.b !== '') {
      invalidBlank = true;
    }
  }

  const colorHex = parseHexColor(obj.c);
  const allowedAreas = resolveAllowedAreas(blankId, ctx.blankAreasById);

  const prints: DecodedStudioSharePrint[] = [];
  let droppedPrints = 0;

  if (obj.p !== undefined) {
    if (!Array.isArray(obj.p)) return null;
    if (obj.p.length > MAX_SHARE_PRINTS) {
      droppedPrints += obj.p.length - MAX_SHARE_PRINTS;
    }
    const limit = Math.min(obj.p.length, MAX_SHARE_PRINTS);
    for (let i = 0; i < limit; i++) {
      const item = obj.p[i];
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        droppedPrints++;
        continue;
      }
      const rec = item as Record<string, unknown>;

      if (typeof rec.k !== 'string') {
        droppedPrints++;
        continue;
      }
      const rawCode = rec.k.trim();
      if (!rawCode || !SAFE_CODE_RE.test(rawCode) || isOwnShareCode(rawCode)) {
        droppedPrints++;
        continue;
      }
      const canonicalCode = validPrintMap.get(normalize(rawCode));
      if (!canonicalCode) {
        droppedPrints++;
        continue;
      }

      const area = parseArea(rec.a);
      if (!area || (allowedAreas && !allowedAreas.has(area))) {
        droppedPrints++;
        continue;
      }

      let spot = parseSpotForArea(rec.s, area);
      let point: ShareVec3 | null = null;
      let facing: ShareVec3 | null = null;

      if (!spot) {
        const pt = parseBoundedPoint(rec.pt);
        const fc = parseUnitFacing(rec.fc);
        if (pt && fc) {
          point = pt;
          facing = fc;
        } else {
          spot = DEFAULT_SPOT_BY_AREA[area];
        }
      }

      const fallbackWidth = area === 'front' || area === 'back' ? 0.28 : 0.1;
      const width =
        typeof rec.w === 'number' && Number.isFinite(rec.w)
          ? roundTo(clamp(rec.w, PRINT_WIDTH_MIN, PRINT_WIDTH_MAX), 3)
          : fallbackWidth;

      const rotationDeg =
        typeof rec.r === 'number' && Number.isFinite(rec.r)
          ? Math.round(clamp(rec.r, ROTATION_MIN, ROTATION_MAX))
          : 0;

      const blendStrength =
        typeof rec.bl === 'number' && Number.isFinite(rec.bl)
          ? roundTo(clamp(rec.bl, 0, 1), 2)
          : null;

      prints.push({
        code: canonicalCode,
        area,
        spot,
        point,
        facing,
        width,
        rotationDeg,
        blendStrength,
      });
    }
  }

  if (!blankId && !colorHex && prints.length === 0) {
    return null;
  }

  return {
    blankId,
    invalidBlank,
    colorHex,
    prints,
    droppedPrints,
  };
}
