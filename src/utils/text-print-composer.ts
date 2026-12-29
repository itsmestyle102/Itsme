/**
 * Vietnamese text-to-transparent-PNG canvas composer for ITSME 2D & 3D print studios.
 *
 * Rules:
 * - Zero runtime imports and zero DOM/network side effects at import time so `node --test`
 *   runs directly and storefront pages add 0 B until the customer opens text printing.
 * - Google Fonts CSS (with native Vietnamese `unicode-range` subsets) is injected strictly on demand
 *   when `ensureTextFontLoaded()`, `preloadTextFonts()`, or `composeTextPrintCanvas()` is called.
 * - Always waits for the exact font weight AND Vietnamese diacritic subset before drawing so
 *   stacked marks ("Huế yêu thương", "Đặng Nguyễn Ỷ Ỵ") never fall back or clip.
 * - Produces a fresh transparent `HTMLCanvasElement` (longest side up to 1600px) that plugs
 *   directly into `ItsmeGarment3DStudio.placePrint()` (`garment-3d-studio.ts`) and `wear()`
 *   (`DetailPrintSwapDock.astro`) without shader changes.
 */

export type TextPrintFontId =
  | 'be-vietnam'
  | 'anton'
  | 'oswald'
  | 'paytone'
  | 'quicksand'
  | 'playfair'
  | 'dancing'
  | 'pacifico'
  | 'lobster'
  | 'space-mono';

export type TextPrintFontCategory = 'sans' | 'display' | 'serif' | 'script' | 'mono';
export type TextPrintAlign = 'center' | 'left' | 'right';
export type TextPrintLang = 'vi' | 'en';

export interface TextPrintFontDef {
  /** Fixed id stored in plain JSON specs and share links */
  readonly id: TextPrintFontId;
  /** Exact Google Font family name (also printed in Zalo messages for 300 DPI vector export) */
  readonly family: string;
  /** Font weight requested from Google Fonts CSS2 */
  readonly weight: number;
  readonly fallback: 'sans-serif' | 'serif' | 'cursive' | 'monospace';
  /** Exact `family=` value for `https://fonts.googleapis.com/css2` */
  readonly googleSpec: string;
  /** Short customer-friendly Vietnamese label (fits 360px buttons) */
  readonly labelVi: string;
  /** Short customer-friendly English label (fits 360px buttons) */
  readonly labelEn: string;
  readonly category: TextPrintFontCategory;
  /** Line-height multiplier tuned to keep Vietnamese stacked diacritics separated across lines */
  readonly lineHeight: number;
}

export interface TextPrintColorPreset {
  readonly id: string;
  /** Lowercase `#rrggbb` ink color */
  readonly hex: string;
  readonly nameVi: string;
  readonly nameEn: string;
}

/**
 * Plain JSON-serializable text print specification.
 * Shared across 2D/3D editing, Zalo summaries, and compact `#d=...` share links (`utils/studio-share.ts`).
 */
export interface TextPrintSpec {
  /** Multi-line NFC-normalized text (`\n` line breaks) */
  text: string;
  /** Fixed font id from `TEXT_PRINT_FONTS` */
  fontId: TextPrintFontId;
  /** Lowercase `#rrggbb` text fill color */
  color: string;
  /** Lowercase `#rrggbb` outline color, or `''` when outline is disabled */
  outlineColor: string;
  /** Integer 0..10 (0 = no outline; proportional to font size when active) */
  outlineWidth: number;
  /** Integer -100..100 (0 = straight, >0 = arch up ⌒, <0 = arch down ⌣) */
  curve: number;
  /** Horizontal alignment for straight multi-line text */
  align: TextPrintAlign;
}

export interface TextPrintValidationResult {
  /** True when the normalized spec contains renderable non-empty text */
  ok: boolean;
  /** Strictly validated, safe plain JSON specification */
  spec: TextPrintSpec;
  /** Short Vietnamese validation error when `ok === false`, otherwise `''` */
  errorVi: string;
  /** Short English validation error when `ok === false`, otherwise `''` */
  errorEn: string;
  /** True when input text exceeded length or line limits and was truncated */
  truncated: boolean;
  /** True when `fontId` was not in `TEXT_PRINT_FONTS` and fell back to the default font */
  invalidFont: boolean;
}

export interface FontLoadResult {
  /** True when the requested Google Font (including Vietnamese subset) finished loading */
  loaded: boolean;
  font: TextPrintFontDef;
}

export interface ComposeTextPrintOptions {
  /** Maximum canvas side in pixels (default 1600, clamped 256..2048) */
  maxSize?: number;
  /** Skip waiting for Google Font download (default false) */
  skipFontLoad?: boolean;
  /**
   * Optional target canvas to redraw into (useful for live UI preview).
   * Omit when creating a print for `ItsmeGarment3DStudio.placePrint()`, because the 3D engine
   * caches WebGL textures by `HTMLCanvasElement` object identity.
   */
  targetCanvas?: HTMLCanvasElement;
  /** Network timeout in ms when loading a Google Font (default 5000) */
  fontTimeoutMs?: number;
}

export interface ComposedTextPrint {
  /** Transparent PNG-ready canvas (longest side <= maxSize, default 1600px) */
  canvas: HTMLCanvasElement;
  /** Normalized plain JSON spec used for rendering */
  spec: TextPrintSpec;
  /** Resolved font definition */
  font: TextPrintFontDef;
  width: number;
  height: number;
  /** True when the exact Google Font loaded before drawing; false if fallback font was used */
  fontLoaded: boolean;
}

export interface DescribeTextOptions {
  lang?: TextPrintLang;
  /** Include `#RRGGBB` hex alongside named colors (default true, useful for shop 300 DPI vector export) */
  includeHex?: boolean;
}

export const TEXT_PRINT_CANVAS_SIZE = 1600;
export const TEXT_PRINT_MIN_CANVAS_SIZE = 256;
export const TEXT_PRINT_MAX_CANVAS_SIZE = 2048;
export const TEXT_PRINT_MAX_LENGTH = 140;
export const TEXT_PRINT_MAX_LINES = 6;
export const TEXT_PRINT_MIN_CURVE = -100;
export const TEXT_PRINT_MAX_CURVE = 100;
export const TEXT_PRINT_MIN_OUTLINE = 0;
export const TEXT_PRINT_MAX_OUTLINE = 10;
export const TEXT_PRINT_DEFAULT_OUTLINE = 4;
export const TEXT_PRINT_DEFAULT_COLOR = '#111827';
export const TEXT_PRINT_DEFAULT_FONT_ID: TextPrintFontId = 'be-vietnam';
export const TEXT_PRINT_DEFAULT_ALIGN: TextPrintAlign = 'center';
export const TEXT_PRINT_CODE_PREFIX = 'TXT';

/**
 * Probe string covering every Vietnamese Unicode block (`U+0102-0111`, `U+01A0-01B0`, `U+1EA0-1EF9`)
 * so `document.fonts.load(fontSpec, probe)` always triggers the `vietnamese` `.woff2` subset in addition to `latin`.
 */
export const VIETNAMESE_FONT_PROBE =
  'Huế yêu thương Đặng Nguyễn Ỷ Ỵ AaBbĐđĂăÂâÊêÔôƠơƯưÁáÀàẢảÃãẠạẮắẰằẲẳẴẵẶặẤấẦầẨẩẪẫẬậẾếỀềỂểỄễỆệỐốỒồỔổỖỗỘộỚớỜờỞởỠỡỢợỨứỪừỬửỮữỰựÝýỲỳỶỷỸỹỴỵ0123456789';

/**
 * 10 curated Google Fonts with verified native Vietnamese (`vietnamese` subset) coverage
 * across modern sans, bold streetwear, varsity, rounded, classic serif, brush script, and typewriter styles.
 */
export const TEXT_PRINT_FONTS: readonly TextPrintFontDef[] = Object.freeze([
  Object.freeze({
    id: 'be-vietnam',
    family: 'Be Vietnam Pro',
    weight: 700,
    fallback: 'sans-serif',
    googleSpec: 'Be+Vietnam+Pro:wght@700',
    labelVi: 'Hiện đại',
    labelEn: 'Modern',
    category: 'sans',
    lineHeight: 1.28,
  }),
  Object.freeze({
    id: 'anton',
    family: 'Anton',
    weight: 400,
    fallback: 'sans-serif',
    googleSpec: 'Anton',
    labelVi: 'Chữ đậm',
    labelEn: 'Bold',
    category: 'display',
    lineHeight: 1.24,
  }),
  Object.freeze({
    id: 'oswald',
    family: 'Oswald',
    weight: 700,
    fallback: 'sans-serif',
    googleSpec: 'Oswald:wght@700',
    labelVi: 'Thể thao',
    labelEn: 'Athletic',
    category: 'display',
    lineHeight: 1.26,
  }),
  Object.freeze({
    id: 'paytone',
    family: 'Paytone One',
    weight: 400,
    fallback: 'sans-serif',
    googleSpec: 'Paytone+One',
    labelVi: 'Tròn đậm',
    labelEn: 'Chunky',
    category: 'display',
    lineHeight: 1.3,
  }),
  Object.freeze({
    id: 'quicksand',
    family: 'Quicksand',
    weight: 700,
    fallback: 'sans-serif',
    googleSpec: 'Quicksand:wght@700',
    labelVi: 'Bo tròn',
    labelEn: 'Rounded',
    category: 'sans',
    lineHeight: 1.3,
  }),
  Object.freeze({
    id: 'playfair',
    family: 'Playfair Display',
    weight: 700,
    fallback: 'serif',
    googleSpec: 'Playfair+Display:wght@700',
    labelVi: 'Cổ điển',
    labelEn: 'Classic',
    category: 'serif',
    lineHeight: 1.32,
  }),
  Object.freeze({
    id: 'dancing',
    family: 'Dancing Script',
    weight: 700,
    fallback: 'cursive',
    googleSpec: 'Dancing+Script:wght@700',
    labelVi: 'Viết tay',
    labelEn: 'Script',
    category: 'script',
    lineHeight: 1.36,
  }),
  Object.freeze({
    id: 'pacifico',
    family: 'Pacifico',
    weight: 400,
    fallback: 'cursive',
    googleSpec: 'Pacifico',
    labelVi: 'Cọ retro',
    labelEn: 'Retro Brush',
    category: 'script',
    lineHeight: 1.4,
  }),
  Object.freeze({
    id: 'lobster',
    family: 'Lobster',
    weight: 400,
    fallback: 'cursive',
    googleSpec: 'Lobster',
    labelVi: 'Nét cọ đậm',
    labelEn: 'Bold Script',
    category: 'script',
    lineHeight: 1.34,
  }),
  Object.freeze({
    id: 'space-mono',
    family: 'Space Mono',
    weight: 700,
    fallback: 'monospace',
    googleSpec: 'Space+Mono:wght@700',
    labelVi: 'Đánh máy',
    labelEn: 'Typewriter',
    category: 'mono',
    lineHeight: 1.34,
  }),
]);

/** Curated DTG text ink palette for light and dark fabrics. */
export const TEXT_PRINT_COLORS: readonly TextPrintColorPreset[] = Object.freeze([
  Object.freeze({ id: 'black', hex: '#111827', nameVi: 'Đen', nameEn: 'Black' }),
  Object.freeze({ id: 'white', hex: '#ffffff', nameVi: 'Trắng', nameEn: 'White' }),
  Object.freeze({ id: 'red', hex: '#dc2626', nameVi: 'Đỏ', nameEn: 'Red' }),
  Object.freeze({ id: 'gold', hex: '#eab308', nameVi: 'Vàng', nameEn: 'Gold' }),
  Object.freeze({ id: 'navy', hex: '#1e3a8a', nameVi: 'Xanh đậm', nameEn: 'Navy' }),
  Object.freeze({ id: 'royal', hex: '#2563eb', nameVi: 'Xanh dương', nameEn: 'Blue' }),
  Object.freeze({ id: 'green', hex: '#15803d', nameVi: 'Xanh lá', nameEn: 'Green' }),
  Object.freeze({ id: 'orange', hex: '#ea580c', nameVi: 'Cam', nameEn: 'Orange' }),
  Object.freeze({ id: 'pink', hex: '#ec4899', nameVi: 'Hồng', nameEn: 'Pink' }),
  Object.freeze({ id: 'purple', hex: '#7c3aed', nameVi: 'Tím Huế', nameEn: 'Hue Purple' }),
  Object.freeze({ id: 'cream', hex: '#f5ebd6', nameVi: 'Kem', nameEn: 'Cream' }),
  Object.freeze({ id: 'brown', hex: '#78350f', nameVi: 'Nâu', nameEn: 'Brown' }),
]);

export const DEFAULT_TEXT_PRINT_SPEC: Readonly<TextPrintSpec> = Object.freeze({
  text: '',
  fontId: TEXT_PRINT_DEFAULT_FONT_ID,
  color: TEXT_PRINT_DEFAULT_COLOR,
  outlineColor: '',
  outlineWidth: 0,
  curve: 0,
  align: TEXT_PRINT_DEFAULT_ALIGN,
});

const FONT_BY_ID = new Map<string, TextPrintFontDef>(TEXT_PRINT_FONTS.map((f) => [f.id, f]));
const COLOR_BY_HEX = new Map<string, TextPrintColorPreset>(TEXT_PRINT_COLORS.map((c) => [c.hex, c]));
const EXTRA_COLOR_ALIASES: Readonly<Record<string, { nameVi: string; nameEn: string }>> = Object.freeze({
  '#000000': { nameVi: 'Đen', nameEn: 'Black' },
  '#18191d': { nameVi: 'Đen', nameEn: 'Black' },
  '#f4f5f7': { nameVi: 'Trắng', nameEn: 'White' },
  '#f8fafc': { nameVi: 'Trắng', nameEn: 'White' },
});

const HEX6_RE = /^#?([0-9a-f]{6})$/i;
const HEX3_RE = /^#?([0-9a-f]{3})$/i;
const CONTROL_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069\uFEFF]/g;
const COMBINING_MARK_RE = /[\u0300-\u036f\u1ab0-\u1aff\u1dc0-\u1dff\u20d0-\u20ff\ufe00-\ufe0f\ufe20-\ufe2f]/;

const GOOGLE_FONTS_BASE = 'https://fonts.googleapis.com/css2';
const ALL_FONTS_LINK_ID = 'itsme-text-fonts-all';
const SINGLE_FONT_LINK_PREFIX = 'itsme-text-font-';
const DEFAULT_FONT_TIMEOUT_MS = 5000;

const REF_FONT_SIZE = 200;
const MIN_FONT_SIZE = 8;
const MAX_FONT_SIZE = 720;
const MAX_SCRATCH_DIM = 2400;
/** Max angular sweep along an arc (~169°), keeping start/end glyphs readable and inner lines collision-free. */
const MAX_ARC_SWEEP = Math.PI * 0.94;
/** Outer stroke halo ratio per unit of `outlineWidth` (1..10). */
const OUTLINE_UNIT_RATIO = 0.018;

interface GraphemeSegmenter {
  segment(input: string): Iterable<{ segment: string }>;
}

let cachedSegmenter: GraphemeSegmenter | null | undefined;

function getGraphemeSegmenter(): GraphemeSegmenter | null {
  if (cachedSegmenter !== undefined) return cachedSegmenter;
  try {
    const Seg = (Intl as unknown as { Segmenter?: new (locale: string, opts: { granularity: string }) => GraphemeSegmenter }).Segmenter;
    cachedSegmenter = typeof Seg === 'function' ? new Seg('vi', { granularity: 'grapheme' }) : null;
  } catch {
    cachedSegmenter = null;
  }
  return cachedSegmenter;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function cleanZero(v: number): number {
  return Object.is(v, -0) ? 0 : v;
}

/**
 * Splits an NFC string into visual grapheme clusters so Vietnamese diacritics and emoji
 * never detach when truncating text or curving glyphs along an arc.
 */
export function splitGraphemes(text: string): string[] {
  const nfc = String(text || '').normalize('NFC');
  if (!nfc) return [];
  const segmenter = getGraphemeSegmenter();
  if (segmenter) {
    const out: string[] = [];
    for (const part of segmenter.segment(nfc)) out.push(part.segment);
    return out;
  }
  const chars = Array.from(nfc);
  const clusters: string[] = [];
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (clusters.length > 0 && (COMBINING_MARK_RE.test(ch) || ch === '\u200d')) {
      clusters[clusters.length - 1] += ch;
      if (ch === '\u200d' && i + 1 < chars.length) {
        clusters[clusters.length - 1] += chars[++i];
      }
    } else {
      clusters.push(ch);
    }
  }
  return clusters;
}

/** True when `value` is a valid fixed font id from `TEXT_PRINT_FONTS`. */
export function isTextPrintFontId(value: unknown): value is TextPrintFontId {
  return typeof value === 'string' && FONT_BY_ID.has(value);
}

/** Returns the fixed font definition for `fontId`, falling back safely to `TEXT_PRINT_DEFAULT_FONT_ID`. */
export function getTextPrintFont(fontId: unknown): TextPrintFontDef {
  if (typeof fontId === 'string') {
    const found = FONT_BY_ID.get(fontId.trim());
    if (found) return found;
  }
  return FONT_BY_ID.get(TEXT_PRINT_DEFAULT_FONT_ID)!;
}

/** Formats a CSS `ctx.font` string for the given fixed font and pixel size. */
export function getFontCssString(font: TextPrintFontDef, sizePx: number): string {
  const safeSize = Math.max(1, Math.round(sizePx * 100) / 100);
  return `${font.weight} ${safeSize}px "${font.family}", ${font.fallback}`;
}

/** True when a print code belongs to a customer text layer (`TXT-*`). */
export function isTextPrintCode(code: unknown): boolean {
  if (typeof code !== 'string') return false;
  return code.trim().toUpperCase().startsWith(TEXT_PRINT_CODE_PREFIX);
}

/** Normalizes `#rgb`, `rgb`, `#rrggbb`, or `rrggbb` to lowercase `#rrggbb`, or `''` if invalid. */
export function normalizeHexColor(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  const m6 = HEX6_RE.exec(trimmed);
  if (m6) return `#${m6[1].toLowerCase()}`;
  const m3 = HEX3_RE.exec(trimmed);
  if (m3) {
    const [r, g, b] = m3[1].toLowerCase();
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return '';
}

function sanitizeTextValue(raw: unknown): { text: string; truncated: boolean } {
  if (typeof raw !== 'string') return { text: '', truncated: false };
  const cleaned = raw
    .replace(/\r\n?/g, '\n')
    .replace(/[\t\u00A0]+/g, ' ')
    .replace(CONTROL_CHARS_RE, '')
    .normalize('NFC');

  const rawLines = cleaned.split('\n').map((line) => line.replace(/[ ]+$/g, '').replace(/^[ ]+/g, ''));

  // Drop empty leading and trailing lines while preserving intentional internal blank lines
  let start = 0;
  let end = rawLines.length - 1;
  while (start <= end && rawLines[start] === '') start++;
  while (end >= start && rawLines[end] === '') end--;
  if (start > end) return { text: '', truncated: false };

  let lines = rawLines.slice(start, end + 1);
  let truncated = false;
  if (lines.length > TEXT_PRINT_MAX_LINES) {
    lines = lines.slice(0, TEXT_PRINT_MAX_LINES);
    truncated = true;
  }

  let joined = lines.join('\n').replace(/\n+$/g, '');
  const graphemes = splitGraphemes(joined);
  if (graphemes.length > TEXT_PRINT_MAX_LENGTH) {
    joined = graphemes.slice(0, TEXT_PRINT_MAX_LENGTH).join('').replace(/[ \n]+$/g, '');
    truncated = true;
  }
  return { text: joined, truncated };
}

function parseAlign(raw: unknown): TextPrintAlign {
  return raw === 'left' || raw === 'right' || raw === 'center' ? raw : TEXT_PRINT_DEFAULT_ALIGN;
}

/**
 * Validates and strictly normalizes an untrusted object (from UI inputs or `#d=...` share links)
 * into a canonical plain JSON `TextPrintSpec`.
 */
export function validateTextPrintSpec(raw: unknown): TextPrintValidationResult {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const { text, truncated } = sanitizeTextValue(src.text);

  const rawFont = typeof src.fontId === 'string' ? src.fontId.trim() : '';
  const hasExplicitFont = src.fontId !== undefined && src.fontId !== null && rawFont !== '';
  const invalidFont = hasExplicitFont && !FONT_BY_ID.has(rawFont);
  const fontId: TextPrintFontId = FONT_BY_ID.has(rawFont)
    ? (rawFont as TextPrintFontId)
    : TEXT_PRINT_DEFAULT_FONT_ID;

  const color = normalizeHexColor(src.color) || TEXT_PRINT_DEFAULT_COLOR;

  const parsedOutlineColor = normalizeHexColor(src.outlineColor);
  const hasWidth = typeof src.outlineWidth === 'number' && Number.isFinite(src.outlineWidth);
  let outlineWidth = hasWidth
    ? Math.round(clamp(src.outlineWidth as number, TEXT_PRINT_MIN_OUTLINE, TEXT_PRINT_MAX_OUTLINE))
    : parsedOutlineColor
      ? TEXT_PRINT_DEFAULT_OUTLINE
      : 0;
  let outlineColor = parsedOutlineColor;
  if (!outlineColor || outlineWidth <= 0) {
    outlineColor = '';
    outlineWidth = 0;
  }

  const rawCurve = typeof src.curve === 'number' && Number.isFinite(src.curve) ? src.curve : 0;
  const curve = cleanZero(Math.round(clamp(rawCurve, TEXT_PRINT_MIN_CURVE, TEXT_PRINT_MAX_CURVE)));
  const align = parseAlign(src.align);

  const spec: TextPrintSpec = {
    text,
    fontId,
    color,
    outlineColor,
    outlineWidth,
    curve,
    align,
  };

  if (!text) {
    return {
      ok: false,
      spec,
      errorVi: 'Bạn nhập chữ muốn in lên áo nhé.',
      errorEn: 'Please enter text to print.',
      truncated,
      invalidFont,
    };
  }

  return {
    ok: true,
    spec,
    errorVi: '',
    errorEn: '',
    truncated,
    invalidFont,
  };
}

/** Returns a strictly normalized plain JSON `TextPrintSpec` from any partial or untrusted input. */
export function normalizeTextPrintSpec(raw?: unknown): TextPrintSpec {
  return validateTextPrintSpec(raw).spec;
}

/** True when two specs represent the exact same normalized text design. */
export function areTextPrintSpecsEqual(a: unknown, b: unknown): boolean {
  const sa = normalizeTextPrintSpec(a);
  const sb = normalizeTextPrintSpec(b);
  return (
    sa.text === sb.text &&
    sa.fontId === sb.fontId &&
    sa.color === sb.color &&
    sa.outlineColor === sb.outlineColor &&
    sa.outlineWidth === sb.outlineWidth &&
    sa.curve === sb.curve &&
    sa.align === sb.align
  );
}

/** Human-readable color label for Zalo messages and UI summaries, e.g. `Trắng #FFFFFF`. */
export function describeTextColor(hex: string, lang: TextPrintLang = 'vi', includeHex = true): string {
  const norm = normalizeHexColor(hex);
  if (!norm) return '';
  const upper = norm.toUpperCase();
  const preset = COLOR_BY_HEX.get(norm);
  const alias = Object.prototype.hasOwnProperty.call(EXTRA_COLOR_ALIASES, norm)
    ? EXTRA_COLOR_ALIASES[norm]
    : undefined;
  const name = preset ? (lang === 'en' ? preset.nameEn : preset.nameVi) : alias ? (lang === 'en' ? alias.nameEn : alias.nameVi) : '';
  if (!name) return upper;
  return includeHex ? `${name} ${upper}` : name;
}

/**
 * Formats a concise, single-line summary of the text, font family, color, outline, and curve
 * for Zalo order messages so staff can recreate crisp 300 DPI vector lettering before printing.
 */
export function describeText(
  rawSpec: unknown,
  langOrOptions: TextPrintLang | DescribeTextOptions = 'vi',
): string {
  const { ok, spec } = validateTextPrintSpec(rawSpec);
  if (!ok) return '';

  const opts: DescribeTextOptions =
    typeof langOrOptions === 'string' ? { lang: langOrOptions } : langOrOptions || {};
  const lang: TextPrintLang = opts.lang === 'en' ? 'en' : 'vi';
  const includeHex = opts.includeHex !== false;

  const font = getTextPrintFont(spec.fontId);
  const safeText = spec.text
    .split('\n')
    .filter((line) => line.length > 0)
    .join(' / ')
    .replace(/"/g, "'");

  const details: string[] = [
    `Font: ${font.family}`,
    `${lang === 'en' ? 'color' : 'màu'} ${describeTextColor(spec.color, lang, includeHex)}`,
  ];

  if (spec.outlineColor && spec.outlineWidth > 0) {
    const outColor = describeTextColor(spec.outlineColor, lang, includeHex);
    details.push(
      lang === 'en'
        ? `outline ${outColor} size ${spec.outlineWidth}`
        : `viền ${outColor} cỡ ${spec.outlineWidth}`,
    );
  }

  if (spec.curve !== 0) {
    const sign = spec.curve > 0 ? `+${spec.curve}%` : `${spec.curve}%`;
    details.push(
      lang === 'en'
        ? spec.curve > 0
          ? `curved up ${sign}`
          : `curved down ${sign}`
        : spec.curve > 0
          ? `cong lên ${sign}`
          : `cong xuống ${sign}`,
    );
  } else if (spec.text.includes('\n') && spec.align !== 'center') {
    details.push(
      lang === 'en'
        ? spec.align === 'left'
          ? 'left-aligned'
          : 'right-aligned'
        : spec.align === 'left'
          ? 'căn trái'
          : 'căn phải',
    );
  }

  const prefix = lang === 'en' ? 'Text' : 'Chữ';
  return `${prefix} "${safeText}" (${details.join(', ')})`;
}

/**
 * Builds an on-demand Google Fonts CSS2 stylesheet URL for the specified fixed font ids
 * (or all 10 Vietnamese fonts when omitted). Never accepts arbitrary font names.
 */
export function buildGoogleFontsCssUrl(fontIds?: ReadonlyArray<TextPrintFontId>): string {
  const seen = new Set<TextPrintFontId>();
  const specs: string[] = [];
  const source = fontIds && fontIds.length > 0 ? fontIds : TEXT_PRINT_FONTS.map((f) => f.id);
  for (const id of source) {
    const def = FONT_BY_ID.get(id);
    if (!def || seen.has(def.id)) continue;
    seen.add(def.id);
    specs.push(`family=${def.googleSpec}`);
  }
  if (!specs.length) {
    const fallback = getTextPrintFont(TEXT_PRINT_DEFAULT_FONT_ID);
    specs.push(`family=${fallback.googleSpec}`);
  }
  return `${GOOGLE_FONTS_BASE}?${specs.join('&')}&display=swap`;
}

// ==================== ON-DEMAND GOOGLE FONT LOADING ====================

const pendingStylesheets = new Map<string, Promise<boolean>>();

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  if (ms <= 0) return promise;
  return new Promise<T>((resolve) => {
    let settled = false;
    const timer = globalThis.setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve(fallback);
    }, ms);
    promise.then(
      (value) => {
        if (settled) return;
        settled = true;
        globalThis.clearTimeout(timer);
        resolve(value);
      },
      () => {
        if (settled) return;
        settled = true;
        globalThis.clearTimeout(timer);
        resolve(fallback);
      },
    );
  });
}

function fontWeightMatches(faceWeight: string, wanted: number): boolean {
  const w = String(faceWeight || '').trim().toLowerCase();
  if (!w) return wanted === 400;
  if (w === 'normal') return wanted === 400;
  if (w === 'bold') return wanted === 700;
  const parts = w.split(/\s+/).map(Number).filter(Number.isFinite);
  if (parts.length === 1) return parts[0] === wanted;
  if (parts.length >= 2) return wanted >= parts[0] && wanted <= parts[1];
  return false;
}

function buildProbeText(sampleText?: string): string {
  if (!sampleText) return VIETNAMESE_FONT_PROBE;
  const extra = new Set<string>();
  for (const ch of String(sampleText).normalize('NFC')) {
    if (ch > ' ' && !VIETNAMESE_FONT_PROBE.includes(ch)) extra.add(ch);
  }
  return extra.size > 0 ? VIETNAMESE_FONT_PROBE + Array.from(extra).join('') : VIETNAMESE_FONT_PROBE;
}

function isFontFaceReady(font: TextPrintFontDef, probeText: string): boolean {
  if (typeof document === 'undefined' || !document.fonts) return false;
  const spec = `${font.weight} 64px "${font.family}"`;
  try {
    if (!document.fonts.check(spec, probeText)) return false;
  } catch {
    return false;
  }
  const targetFamily = font.family.toLowerCase();
  let matchedLoaded = false;
  document.fonts.forEach((face) => {
    if (face.status !== 'loaded') return;
    const fam = face.family.replace(/^["']+|["']+$/g, '').trim().toLowerCase();
    if (fam !== targetFamily) return;
    if (fontWeightMatches(face.weight, font.weight)) matchedLoaded = true;
  });
  return matchedLoaded;
}

function ensureStylesheetLink(linkId: string, href: string, timeoutMs: number): Promise<boolean> {
  if (typeof document === 'undefined' || !document.head) return Promise.resolve(false);

  const existing = document.getElementById(linkId) as HTMLLinkElement | null;
  if (existing && existing.isConnected) {
    if (existing.dataset.loaded === '1' || existing.sheet) return Promise.resolve(true);
    const inFlight = pendingStylesheets.get(linkId);
    if (inFlight) return withTimeout(inFlight, timeoutMs, false);
  } else {
    // Link was removed (for example after an Astro ClientRouter head swap): allow fresh injection
    pendingStylesheets.delete(linkId);
  }

  const loadPromise = new Promise<boolean>((resolve) => {
    const link = document.createElement('link');
    link.id = linkId;
    link.rel = 'stylesheet';
    link.href = href;
    let settled = false;
    let hardTimeout: ReturnType<typeof globalThis.setTimeout> | undefined;
    const done = (ok: boolean) => {
      if (settled) return;
      settled = true;
      if (hardTimeout !== undefined) globalThis.clearTimeout(hardTimeout);
      if (ok) link.dataset.loaded = '1';
      else {
        pendingStylesheets.delete(linkId);
        if (link.isConnected) link.remove();
      }
      resolve(ok);
    };
    hardTimeout = globalThis.setTimeout(() => done(false), Math.max(timeoutMs * 2, 12000));
    link.addEventListener('load', () => done(true), { once: true });
    link.addEventListener('error', () => done(false), { once: true });
    document.head.appendChild(link);
  });

  pendingStylesheets.set(linkId, loadPromise);
  return withTimeout(loadPromise, timeoutMs, false);
}

function nextAnimationTick(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => resolve());
    } else {
      globalThis.setTimeout(resolve, 16);
    }
  });
}

async function loadFontFaces(font: TextPrintFontDef, probeText: string, timeoutMs: number): Promise<boolean> {
  if (typeof document === 'undefined' || !document.fonts) return false;
  if (isFontFaceReady(font, probeText)) return true;

  const fontSpec = `${font.weight} 96px "${font.family}"`;
  try {
    let faces = await withTimeout(document.fonts.load(fontSpec, probeText), timeoutMs, [] as FontFace[]);
    // Some browsers register @font-face rules one frame after stylesheet load
    if (!faces.length) {
      await nextAnimationTick();
      faces = await withTimeout(document.fonts.load(fontSpec, probeText), timeoutMs, [] as FontFace[]);
    }
    await withTimeout(document.fonts.ready, timeoutMs, document.fonts);
    return (
      isFontFaceReady(font, probeText) ||
      (faces.length > 0 && faces.every((f) => f.status === 'loaded'))
    );
  } catch {
    return isFontFaceReady(font, probeText);
  }
}

/**
 * Loads a single Google Font stylesheet on demand and waits until both Latin and Vietnamese
 * `.woff2` subsets are decoded and ready for Canvas 2D drawing.
 * Never throws on offline/blocked networks; returns `{ loaded: false, font }` so fallback rendering still works.
 */
export async function ensureTextFontLoaded(
  fontId: TextPrintFontId | string,
  sampleText = '',
  timeoutMs = DEFAULT_FONT_TIMEOUT_MS,
): Promise<FontLoadResult> {
  const font = getTextPrintFont(fontId);
  if (typeof document === 'undefined' || !document.head) {
    return { loaded: false, font };
  }

  const probeText = buildProbeText(sampleText);
  if (isFontFaceReady(font, probeText)) {
    return { loaded: true, font };
  }

  // Reuse the combined stylesheet if `preloadTextFonts()` already injected it in the current <head>
  const allLink = document.getElementById(ALL_FONTS_LINK_ID) as HTMLLinkElement | null;
  let cssOk = false;
  if (allLink && allLink.isConnected) {
    cssOk = await ensureStylesheetLink(ALL_FONTS_LINK_ID, allLink.href, timeoutMs);
  }
  if (!cssOk) {
    const singleId = `${SINGLE_FONT_LINK_PREFIX}${font.id}`;
    cssOk = await ensureStylesheetLink(singleId, buildGoogleFontsCssUrl([font.id]), timeoutMs);
  }
  if (!cssOk) {
    return { loaded: false, font };
  }

  const loaded = await loadFontFaces(font, probeText, timeoutMs);
  return { loaded, font };
}

/**
 * Batch-loads multiple (or all 10) Vietnamese Google Fonts in 1 stylesheet request.
 * Call strictly on demand when the customer opens the "Thêm chữ" / "Add text" tool.
 */
export async function preloadTextFonts(
  fontIds?: ReadonlyArray<TextPrintFontId>,
  sampleText = '',
  timeoutMs = DEFAULT_FONT_TIMEOUT_MS,
): Promise<Record<TextPrintFontId, boolean>> {
  const result = {} as Record<TextPrintFontId, boolean>;
  for (const f of TEXT_PRINT_FONTS) result[f.id] = false;

  if (typeof document === 'undefined' || !document.head) return result;

  const list: TextPrintFontDef[] =
    fontIds && fontIds.length > 0
      ? Array.from(new Set(fontIds)).map((id) => getTextPrintFont(id))
      : [...TEXT_PRINT_FONTS];

  const isAll = !fontIds || fontIds.length === 0 || list.length === TEXT_PRINT_FONTS.length;
  const linkId = isAll ? ALL_FONTS_LINK_ID : `${SINGLE_FONT_LINK_PREFIX}batch-${list.map((f) => f.id).join('-')}`;
  const cssOk = await ensureStylesheetLink(
    linkId,
    buildGoogleFontsCssUrl(list.map((f) => f.id)),
    timeoutMs,
  );
  if (!cssOk) return result;

  const probeText = buildProbeText(sampleText);
  await Promise.all(
    list.map(async (font) => {
      result[font.id] = await loadFontFaces(font, probeText, timeoutMs);
    }),
  );
  return result;
}

// ==================== CANVAS LAYOUT & RENDERING ENGINE ====================

interface StraightLineLayout {
  text: string;
  leftOverhang: number;
  rightExtent: number;
  visualWidth: number;
  ascent: number;
  descent: number;
}

interface StraightLayout {
  kind: 'straight';
  fontSize: number;
  outlinePx: number;
  lines: StraightLineLayout[];
  maxVisualWidth: number;
  firstAscent: number;
  lineStep: number;
  boxMinX: number;
  boxMinY: number;
  boxMaxX: number;
  boxMaxY: number;
}

interface CurvedGlyphLayout {
  glyph: string;
  centerX: number;
  advance: number;
  whitespace: boolean;
}

interface CurvedLineLayout {
  glyphs: CurvedGlyphLayout[];
  width: number;
  radius: number;
}

interface CurvedLayout {
  kind: 'curved';
  fontSize: number;
  outlinePx: number;
  dir: 1 | -1;
  baselineShift: number;
  lines: CurvedLineLayout[];
  boxMinX: number;
  boxMinY: number;
  boxMaxX: number;
  boxMaxY: number;
}

type TextLayout = StraightLayout | CurvedLayout;

function computeOutlinePx(spec: TextPrintSpec, fontSize: number): number {
  if (!spec.outlineColor || spec.outlineWidth <= 0) return 0;
  return Math.max(1.5, fontSize * spec.outlineWidth * OUTLINE_UNIT_RATIO);
}

function measureMetricsBox(
  ctx: CanvasRenderingContext2D,
  line: string,
  fontSize: number,
): { width: number; leftOverhang: number; rightExtent: number; ascent: number; descent: number } {
  const m = ctx.measureText(line || ' ');
  const width = Number.isFinite(m.width) ? m.width : 0;
  const leftRaw = Number.isFinite(m.actualBoundingBoxLeft) ? m.actualBoundingBoxLeft : 0;
  const rightRaw = Number.isFinite(m.actualBoundingBoxRight) ? m.actualBoundingBoxRight : width;
  const ascentRaw = Number.isFinite(m.actualBoundingBoxAscent) ? m.actualBoundingBoxAscent : 0;
  const descentRaw = Number.isFinite(m.actualBoundingBoxDescent) ? m.actualBoundingBoxDescent : 0;

  // Floor ascent/descent so empty lines and tall Vietnamese stacked accents never collide
  const ascent = Math.max(ascentRaw, fontSize * 0.92);
  const descent = Math.max(descentRaw, fontSize * 0.28);
  const leftOverhang = Math.max(0, leftRaw);
  const rightExtent = Math.max(width, rightRaw);
  return { width, leftOverhang, rightExtent, ascent, descent };
}

function computeStraightLayout(
  ctx: CanvasRenderingContext2D,
  spec: TextPrintSpec,
  font: TextPrintFontDef,
  fontSize: number,
): StraightLayout {
  ctx.font = getFontCssString(font, fontSize);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  const outlinePx = computeOutlinePx(spec, fontSize);
  const rawLines = spec.text.split('\n');
  const lines: StraightLineLayout[] = [];

  let maxVisualWidth = 0;
  let maxAscent = fontSize * 0.92;
  let maxDescent = fontSize * 0.28;

  for (const text of rawLines) {
    const m = measureMetricsBox(ctx, text, fontSize);
    const visualWidth = text ? m.leftOverhang + m.rightExtent : 0;
    if (visualWidth > maxVisualWidth) maxVisualWidth = visualWidth;
    if (m.ascent > maxAscent) maxAscent = m.ascent;
    if (m.descent > maxDescent) maxDescent = m.descent;
    lines.push({
      text,
      leftOverhang: m.leftOverhang,
      rightExtent: m.rightExtent,
      visualWidth,
      ascent: m.ascent,
      descent: m.descent,
    });
  }

  const lineStep = Math.max(
    fontSize * font.lineHeight,
    (maxAscent + maxDescent + outlinePx * 1.8) * 1.08,
  );
  const firstAscent = lines[0]?.ascent ?? maxAscent;
  const lastDescent = lines[lines.length - 1]?.descent ?? maxDescent;
  const totalHeight = firstAscent + Math.max(0, lines.length - 1) * lineStep + lastDescent;

  return {
    kind: 'straight',
    fontSize,
    outlinePx,
    lines,
    maxVisualWidth: Math.max(1, maxVisualWidth),
    firstAscent,
    lineStep,
    boxMinX: -outlinePx,
    boxMinY: -outlinePx,
    boxMaxX: Math.max(1, maxVisualWidth) + outlinePx,
    boxMaxY: Math.max(1, totalHeight) + outlinePx,
  };
}

function computeCurvedLayout(
  ctx: CanvasRenderingContext2D,
  spec: TextPrintSpec,
  font: TextPrintFontDef,
  fontSize: number,
): CurvedLayout {
  ctx.font = getFontCssString(font, fontSize);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  const outlinePx = computeOutlinePx(spec, fontSize);
  const dir: 1 | -1 = spec.curve > 0 ? 1 : -1;
  const strength = Math.abs(spec.curve) / 100;
  const baseSweep = Math.max(0.03, strength * MAX_ARC_SWEEP);

  const rawLines = spec.text.split('\n');
  let maxAscent = fontSize * 0.95;
  let maxDescent = fontSize * 0.3;
  let maxLineWidth = 0;

  const parsedLines: Array<{ glyphs: CurvedGlyphLayout[]; width: number }> = [];
  for (const line of rawLines) {
    const mLine = measureMetricsBox(ctx, line, fontSize);
    if (mLine.ascent > maxAscent) maxAscent = mLine.ascent;
    if (mLine.descent > maxDescent) maxDescent = mLine.descent;

    const clusters = splitGraphemes(line);
    const glyphs: CurvedGlyphLayout[] = [];
    let prevPrefixW = 0;
    let prefixStr = '';
    for (let i = 0; i < clusters.length; i++) {
      const glyph = clusters[i];
      prefixStr += glyph;
      const prefixW = ctx.measureText(prefixStr).width;
      const advance = Math.max(0, prefixW - prevPrefixW);
      glyphs.push({
        glyph,
        centerX: prevPrefixW + advance / 2,
        advance,
        whitespace: glyph.trim() === '',
      });
      prevPrefixW = prefixW;
    }
    if (prevPrefixW > maxLineWidth) maxLineWidth = prevPrefixW;
    parsedLines.push({ glyphs, width: prevPrefixW });
  }

  const capMetrics = ctx.measureText('H');
  const capHeight =
    Number.isFinite(capMetrics.actualBoundingBoxAscent) && capMetrics.actualBoundingBoxAscent > fontSize * 0.4
      ? capMetrics.actualBoundingBoxAscent
      : fontSize * 0.72;
  const baselineShift = capHeight * 0.5;
  const topExt = Math.max(maxAscent - baselineShift, fontSize * 0.65) + outlinePx;
  const botExt = Math.max(baselineShift + maxDescent, fontSize * 0.45) + outlinePx;

  const lineStep = Math.max(
    fontSize * font.lineHeight,
    (maxAscent + maxDescent + outlinePx * 1.8) * 1.1,
  );
  // Keep inner radius spacious enough that Vietnamese stacked marks never pinch on tight curves
  const minInnerRadius = Math.max(fontSize * 1.85, topExt * 1.65, botExt * 1.65);

  const count = parsedLines.length;
  const sweepRadius = maxLineWidth > 0 ? maxLineWidth / baseSweep : minInnerRadius;
  let outerRadius = sweepRadius;
  for (let i = 0; i < count; i++) {
    const lineMinR = Math.max(minInnerRadius, parsedLines[i].width / MAX_ARC_SWEEP);
    const stepsInward = dir > 0 ? i : count - 1 - i;
    const neededOuter = lineMinR + stepsInward * lineStep;
    if (neededOuter > outerRadius) outerRadius = neededOuter;
  }

  const lines: CurvedLineLayout[] = parsedLines.map((pl, i) => {
    const stepsInward = dir > 0 ? i : count - 1 - i;
    return {
      glyphs: pl.glyphs,
      width: pl.width,
      radius: Math.max(minInnerRadius, outerRadius - stepsInward * lineStep),
    };
  });

  // Compute exact analytical bounds across all curved glyph corners relative to arc center (0, 0)
  let boxMinX = Infinity;
  let boxMinY = Infinity;
  let boxMaxX = -Infinity;
  let boxMaxY = -Infinity;
  const overhangPad = outlinePx + fontSize * 0.25;

  for (const line of lines) {
    const halfLineW = line.width / 2;
    for (const g of line.glyphs) {
      if (g.whitespace) continue;
      const theta = (g.centerX - halfLineW) / line.radius;
      const gx = line.radius * Math.sin(theta);
      const gy = dir > 0 ? -line.radius * Math.cos(theta) : line.radius * Math.cos(theta);
      const rot = dir > 0 ? theta : -theta;
      const cos = Math.cos(rot);
      const sin = Math.sin(rot);
      const hw = g.advance / 2 + overhangPad;

      const corners: ReadonlyArray<[number, number]> = [
        [-hw, -topExt],
        [hw, -topExt],
        [hw, botExt],
        [-hw, botExt],
      ];
      for (const [lx, ly] of corners) {
        const px = gx + lx * cos - ly * sin;
        const py = gy + lx * sin + ly * cos;
        if (px < boxMinX) boxMinX = px;
        if (px > boxMaxX) boxMaxX = px;
        if (py < boxMinY) boxMinY = py;
        if (py > boxMaxY) boxMaxY = py;
      }
    }
  }

  if (!Number.isFinite(boxMinX)) {
    boxMinX = -fontSize;
    boxMaxX = fontSize;
    boxMinY = -fontSize;
    boxMaxY = fontSize;
  }

  return {
    kind: 'curved',
    fontSize,
    outlinePx,
    dir,
    baselineShift,
    lines,
    boxMinX,
    boxMinY,
    boxMaxX,
    boxMaxY,
  };
}

function computeTextLayout(
  ctx: CanvasRenderingContext2D,
  spec: TextPrintSpec,
  font: TextPrintFontDef,
  fontSize: number,
): TextLayout {
  return spec.curve === 0
    ? computeStraightLayout(ctx, spec, font, fontSize)
    : computeCurvedLayout(ctx, spec, font, fontSize);
}

function drawStraightPass(
  ctx: CanvasRenderingContext2D,
  layout: StraightLayout,
  align: TextPrintAlign,
  pass: 'stroke' | 'fill',
): void {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  for (let i = 0; i < layout.lines.length; i++) {
    const line = layout.lines[i];
    if (!line.text) continue;

    let x = line.leftOverhang;
    if (align === 'center') {
      x = (layout.maxVisualWidth - line.visualWidth) / 2 + line.leftOverhang;
    } else if (align === 'right') {
      x = layout.maxVisualWidth - line.rightExtent;
    }
    const y = layout.firstAscent + i * layout.lineStep;

    if (pass === 'stroke') ctx.strokeText(line.text, x, y);
    else ctx.fillText(line.text, x, y);
  }
}

function drawCurvedPass(
  ctx: CanvasRenderingContext2D,
  layout: CurvedLayout,
  pass: 'stroke' | 'fill',
): void {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  for (const line of layout.lines) {
    const halfLineW = line.width / 2;
    for (const g of line.glyphs) {
      if (g.whitespace) continue;
      const theta = (g.centerX - halfLineW) / line.radius;
      const gx = line.radius * Math.sin(theta);
      const gy = layout.dir > 0 ? -line.radius * Math.cos(theta) : line.radius * Math.cos(theta);
      const rot = layout.dir > 0 ? theta : -theta;

      ctx.save();
      ctx.translate(gx, gy);
      ctx.rotate(rot);
      if (pass === 'stroke') ctx.strokeText(g.glyph, 0, layout.baselineShift);
      else ctx.fillText(g.glyph, 0, layout.baselineShift);
      ctx.restore();
    }
  }
}

function scanAlphaBounds(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
): { minX: number; minY: number; maxX: number; maxY: number } | null {
  const { data } = ctx.getImageData(0, 0, w, h);
  const alphaThreshold = 2;

  let minY = -1;
  topLoop: for (let y = 0; y < h; y++) {
    const rowStart = y * w * 4 + 3;
    const rowEnd = rowStart + w * 4;
    for (let i = rowStart; i < rowEnd; i += 4) {
      if (data[i] > alphaThreshold) {
        minY = y;
        break topLoop;
      }
    }
  }
  if (minY < 0) return null;

  let maxY = minY;
  bottomLoop: for (let y = h - 1; y >= minY; y--) {
    const rowStart = y * w * 4 + 3;
    const rowEnd = rowStart + w * 4;
    for (let i = rowStart; i < rowEnd; i += 4) {
      if (data[i] > alphaThreshold) {
        maxY = y;
        break bottomLoop;
      }
    }
  }

  let minX = w - 1;
  leftLoop: for (let x = 0; x < w; x++) {
    for (let y = minY; y <= maxY; y++) {
      if (data[(y * w + x) * 4 + 3] > alphaThreshold) {
        minX = x;
        break leftLoop;
      }
    }
  }

  let maxX = minX;
  rightLoop: for (let x = w - 1; x >= minX; x--) {
    for (let y = minY; y <= maxY; y++) {
      if (data[(y * w + x) * 4 + 3] > alphaThreshold) {
        maxX = x;
        break rightLoop;
      }
    }
  }

  return { minX, minY, maxX, maxY };
}

/**
 * Renders Vietnamese multi-line text onto a crisp transparent `HTMLCanvasElement` (up to 1600px)
 * after waiting for the exact Google Font and Vietnamese diacritic subset to load.
 *
 * The returned `canvas` is a transparent `HTMLCanvasElement` tightly cropped around the actual
 * rendered glyphs + outline so 2D/3D selection frames hug the text and auto-sizing works naturally.
 */
export async function composeTextPrintCanvas(
  input: Partial<TextPrintSpec> | TextPrintSpec,
  options: ComposeTextPrintOptions = {},
): Promise<ComposedTextPrint> {
  if (typeof document === 'undefined') {
    throw new Error('Canvas rendering requires a browser environment.');
  }

  const validation = validateTextPrintSpec(input);
  if (!validation.ok) {
    throw new Error(validation.errorEn || 'Text is empty.');
  }
  const { spec } = validation;
  const font = getTextPrintFont(spec.fontId);

  const maxSize = Math.round(
    clamp(
      typeof options.maxSize === 'number' && Number.isFinite(options.maxSize)
        ? options.maxSize
        : TEXT_PRINT_CANVAS_SIZE,
      TEXT_PRINT_MIN_CANVAS_SIZE,
      TEXT_PRINT_MAX_CANVAS_SIZE,
    ),
  );
  const timeoutMs =
    typeof options.fontTimeoutMs === 'number' && Number.isFinite(options.fontTimeoutMs)
      ? Math.max(500, options.fontTimeoutMs)
      : DEFAULT_FONT_TIMEOUT_MS;

  let fontLoaded = false;
  if (options.skipFontLoad) {
    fontLoaded = isFontFaceReady(font, buildProbeText(spec.text));
  } else {
    const loadRes = await ensureTextFontLoaded(font.id, spec.text, timeoutMs);
    fontLoaded = loadRes.loaded;
  }

  const scratch = document.createElement('canvas');
  scratch.width = 16;
  scratch.height = 16;
  const sctx = scratch.getContext('2d', { willReadFrequently: true });
  if (!sctx) {
    throw new Error('Could not acquire 2D canvas context.');
  }

  try {
    // Phase 1: measure at reference size, then solve optimal font size so long text shrinks cleanly to fit
    const refLayout = computeTextLayout(sctx, spec, font, REF_FONT_SIZE);
    const refW = Math.max(1, refLayout.boxMaxX - refLayout.boxMinX);
    const refH = Math.max(1, refLayout.boxMaxY - refLayout.boxMinY);
    const targetPad = Math.round(clamp(maxSize * 0.025, 16, 40));
    const usable = Math.max(64, maxSize - targetPad * 2);

    let fontSize = clamp((REF_FONT_SIZE * usable) / Math.max(refW, refH), MIN_FONT_SIZE, MAX_FONT_SIZE);
    let layout = computeTextLayout(sctx, spec, font, fontSize);
    let boxW = Math.max(1, layout.boxMaxX - layout.boxMinX);
    let boxH = Math.max(1, layout.boxMaxY - layout.boxMinY);

    // Second pass if font hinting/metrics shifted size notably at the target fontSize
    if (Math.max(boxW, boxH) > usable * 1.03 && fontSize > MIN_FONT_SIZE) {
      fontSize = clamp((fontSize * usable) / Math.max(boxW, boxH), MIN_FONT_SIZE, MAX_FONT_SIZE);
      layout = computeTextLayout(sctx, spec, font, fontSize);
      boxW = Math.max(1, layout.boxMaxX - layout.boxMinX);
      boxH = Math.max(1, layout.boxMaxY - layout.boxMinY);
    }

    // Phase 2: draw onto generously padded scratch canvas so script swashes & Vietnamese accents never clip
    const scratchLimit = Math.max(MAX_SCRATCH_DIM, maxSize + 400);
    const wantedSafety = Math.ceil(Math.max(fontSize * 0.65, layout.outlinePx * 2.5, 48));
    const maxSafetyX = Math.max(16, Math.floor((scratchLimit - boxW) / 2));
    const maxSafetyY = Math.max(16, Math.floor((scratchLimit - boxH) / 2));
    const safetyX = Math.min(wantedSafety, maxSafetyX);
    const safetyY = Math.min(wantedSafety, maxSafetyY);

    const scratchW = Math.min(scratchLimit, Math.max(32, Math.ceil(boxW + safetyX * 2)));
    const scratchH = Math.min(scratchLimit, Math.max(32, Math.ceil(boxH + safetyY * 2)));
    scratch.width = scratchW;
    scratch.height = scratchH;

    sctx.clearRect(0, 0, scratchW, scratchH);
    sctx.font = getFontCssString(font, layout.fontSize);
    sctx.lineJoin = 'round';
    sctx.lineCap = 'round';
    sctx.miterLimit = 2;

    const offsetX = (scratchW - boxW) / 2 - layout.boxMinX;
    const offsetY = (scratchH - boxH) / 2 - layout.boxMinY;

    sctx.save();
    sctx.translate(offsetX, offsetY);

    // Pass 1: stroke ALL lines behind fill at 2x outer halo thickness so outlines never eat into accents
    if (spec.outlineColor && layout.outlinePx > 0) {
      sctx.strokeStyle = spec.outlineColor;
      sctx.lineWidth = layout.outlinePx * 2;
      if (layout.kind === 'straight') drawStraightPass(sctx, layout, spec.align, 'stroke');
      else drawCurvedPass(sctx, layout, 'stroke');
    }

    // Pass 2: fill ALL lines cleanly on top of outlines
    sctx.fillStyle = spec.color;
    if (layout.kind === 'straight') drawStraightPass(sctx, layout, spec.align, 'fill');
    else drawCurvedPass(sctx, layout, 'fill');

    sctx.restore();

    // Phase 3: pixel-exact tight crop around rendered ink + clean transparent padding
    const bounds = scanAlphaBounds(sctx, scratchW, scratchH);
    const inkMinX = bounds ? bounds.minX : Math.max(0, Math.floor(safetyX));
    const inkMinY = bounds ? bounds.minY : Math.max(0, Math.floor(safetyY));
    const inkW = bounds ? bounds.maxX - bounds.minX + 1 : Math.max(1, Math.ceil(boxW));
    const inkH = bounds ? bounds.maxY - bounds.minY + 1 : Math.max(1, Math.ceil(boxH));

    const pad = Math.round(clamp(Math.max(inkW, inkH) * 0.025, 14, 40));
    const croppedW = inkW + pad * 2;
    const croppedH = inkH + pad * 2;
    const scaleDown = Math.max(croppedW, croppedH) > maxSize ? maxSize / Math.max(croppedW, croppedH) : 1;

    const outW = Math.max(1, Math.round(croppedW * scaleDown));
    const outH = Math.max(1, Math.round(croppedH * scaleDown));
    const outPadX = (outW - inkW * scaleDown) / 2;
    const outPadY = (outH - inkH * scaleDown) / 2;

    const outCanvas = options.targetCanvas || document.createElement('canvas');
    outCanvas.width = outW;
    outCanvas.height = outH;
    const octx = outCanvas.getContext('2d');
    if (!octx) {
      throw new Error('Could not acquire output 2D canvas context.');
    }
    octx.clearRect(0, 0, outW, outH);
    octx.imageSmoothingEnabled = true;
    octx.imageSmoothingQuality = 'high';
    octx.drawImage(
      scratch,
      inkMinX,
      inkMinY,
      inkW,
      inkH,
      outPadX,
      outPadY,
      inkW * scaleDown,
      inkH * scaleDown,
    );

    return {
      canvas: outCanvas,
      spec,
      font,
      width: outW,
      height: outH,
      fontLoaded,
    };
  } finally {
    // Release temporary scratch bitmap immediately on mobile devices
    scratch.width = 0;
    scratch.height = 0;
  }
}

// ==================== SHARED INLINE TEXT COMPOSER UI (LAZY-LOADED ON DEMAND) ====================

/**
 * Picks a readable default text ink color (`#ffffff` on dark fabric, `#111827` on light fabric).
 * Pure helper with zero DOM dependencies so Node tests run safely.
 */
export function pickContrastingTextColor(fabricHex?: string): string {
  const norm = normalizeHexColor(fabricHex);
  if (!norm) return TEXT_PRINT_DEFAULT_COLOR;
  const r = parseInt(norm.slice(1, 3), 16) / 255;
  const g = parseInt(norm.slice(3, 5), 16) / 255;
  const b = parseInt(norm.slice(5, 7), 16) / 255;
  const toLinear = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const lum = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  return lum < 0.3 ? '#ffffff' : '#111827';
}

export interface TextPrintEditorOpenOptions {
  mode: 'create' | 'edit';
  /** Existing spec when editing, or partial overrides when creating */
  initialSpec?: Partial<TextPrintSpec> | null;
  /** Current fabric hex so newly added text starts with high-contrast ink */
  fabricHex?: string;
  /** Show delete button in edit mode (default true in edit mode, false in create mode) */
  canDelete?: boolean;
}

export interface TextPrintEditorOptions {
  container: HTMLElement;
  /** Invoked whenever a crisp transparent canvas render is ready to place or update on the garment */
  onApply: (composed: ComposedTextPrint, meta: { isFirstCommit: boolean; isHighRes: boolean }) => void;
  /** Invoked when the customer taps Delete in edit mode */
  onDelete?: () => void;
  /** Invoked when the editor closes */
  onClose?: () => void;
}

export interface TextPrintEditorHandle {
  open: (opts: TextPrintEditorOpenOptions) => void;
  close: (opts?: { silent?: boolean }) => void;
  isOpen: () => boolean;
  getMode: () => 'create' | 'edit';
  refreshLang: () => void;
  dispose: () => void;
}

const TEXT_EDITOR_STYLE_ID = 'itsme-text-editor-style';
const LIVE_PREVIEW_MAX_SIZE = 1024;
const OUTLINE_QUICK_COLORS: readonly TextPrintColorPreset[] = Object.freeze([
  TEXT_PRINT_COLORS[1], // White
  TEXT_PRINT_COLORS[0], // Black
  TEXT_PRINT_COLORS[2], // Red
  TEXT_PRINT_COLORS[3], // Gold
  TEXT_PRINT_COLORS[4], // Navy
  TEXT_PRINT_COLORS[8], // Pink
]);

function ensureTextEditorStyles(): void {
  if (typeof document === 'undefined' || document.getElementById(TEXT_EDITOR_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = TEXT_EDITOR_STYLE_ID;
  style.textContent = `
.itsme-tx-box {
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
  width: 100%;
  min-width: 0;
  max-width: 100%;
  box-sizing: border-box;
  border: 1.5px solid var(--color-accent);
  border-radius: 0.9rem;
  background-color: var(--color-paper);
  padding: 0.625rem;
  color: var(--color-ink);
}
.itsme-tx-box *, .itsme-tx-box *::before, .itsme-tx-box *::after {
  box-sizing: border-box;
}
.itsme-tx-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.375rem;
  min-width: 0;
}
.itsme-tx-title {
  margin: 0;
  min-width: 0;
  flex: 1 1 auto;
  font-size: 0.875rem;
  font-weight: 700;
  line-height: 1.25;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.itsme-tx-head-actions {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  flex-shrink: 0;
}
.itsme-tx-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.3rem;
  min-height: 2.75rem;
  padding: 0.35rem 0.65rem;
  cursor: pointer;
  border: 1px solid var(--color-rule);
  border-radius: 0.7rem;
  background-color: var(--color-paper-2);
  color: var(--color-ink);
  font-size: 0.78rem;
  font-weight: 600;
  line-height: 1.2;
  transition: border-color 140ms, background-color 140ms, color 140ms;
}
.itsme-tx-btn:hover, .itsme-tx-btn:focus-visible {
  border-color: var(--color-accent);
  outline: none;
}
.itsme-tx-btn.is-active, .itsme-tx-btn.is-primary {
  border-color: var(--color-accent);
  background-color: var(--color-accent);
  color: var(--color-on-accent);
}
.itsme-tx-btn.is-danger {
  color: #fb7185;
  min-width: 2.75rem;
  padding-inline: 0.55rem;
}
.light .itsme-tx-btn.is-danger {
  color: #be123c;
}
.itsme-tx-btn.hidden {
  display: none;
}
.itsme-tx-sec {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  min-width: 0;
}
.itsme-tx-label-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--color-muted);
}
.itsme-tx-meta {
  font-size: 0.72rem;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  color: var(--color-muted);
}
.itsme-tx-textarea {
  width: 100%;
  min-width: 0;
  min-height: 4.5rem;
  max-height: 8.5rem;
  resize: vertical;
  border: 1.5px solid var(--color-rule);
  border-radius: 0.75rem;
  background-color: var(--color-paper-2);
  color: var(--color-ink);
  padding: 0.55rem 0.7rem;
  font-size: 1rem;
  line-height: 1.35;
}
.itsme-tx-textarea:focus {
  border-color: var(--color-accent);
  outline: none;
}
.itsme-tx-status {
  margin: 0;
  font-size: 0.72rem;
  line-height: 1.35;
  color: var(--color-muted);
}
.itsme-tx-status.is-warn {
  color: #f59e0b;
  font-weight: 600;
}
.itsme-tx-status.hidden {
  display: none;
}
.itsme-tx-font-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.35rem;
}
.itsme-tx-font-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 0;
  min-height: 2.75rem;
  padding: 0.3rem 0.45rem;
  cursor: pointer;
  border: 1px solid var(--color-rule);
  border-radius: 0.7rem;
  background-color: var(--color-paper-2);
  color: var(--color-ink);
  font-size: 0.875rem;
  line-height: 1.2;
  text-align: center;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.itsme-tx-font-btn:hover, .itsme-tx-font-btn:focus-visible {
  border-color: var(--color-accent);
  outline: none;
}
.itsme-tx-font-btn.is-active {
  border-color: var(--color-accent);
  background-color: var(--color-accent);
  color: var(--color-on-accent);
}
.itsme-tx-swatch-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem;
}
.itsme-tx-swatch-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 2.75rem;
  min-height: 2.75rem;
  padding: 0.25rem;
  cursor: pointer;
  border: 1.5px solid var(--color-rule);
  border-radius: 0.7rem;
  background-color: var(--color-paper-2);
}
.itsme-tx-swatch-btn:hover, .itsme-tx-swatch-btn:focus-visible {
  border-color: var(--color-accent);
  outline: none;
}
.itsme-tx-swatch-btn.is-active {
  border-color: var(--color-accent);
  box-shadow: 0 0 0 2px var(--color-accent);
}
.itsme-tx-dot {
  display: block;
  width: 1.45rem;
  height: 1.45rem;
  border-radius: 999px;
  border: 1.5px solid rgba(120, 130, 145, 0.7);
}
.itsme-tx-color-pick {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  min-height: 2.75rem;
  padding: 0.25rem 0.55rem;
  cursor: pointer;
  border: 1px solid var(--color-rule);
  border-radius: 0.7rem;
  background-color: var(--color-paper-2);
  color: var(--color-ink);
  font-size: 0.75rem;
  font-weight: 600;
}
.itsme-tx-color-pick:hover {
  border-color: var(--color-accent);
}
.itsme-tx-color-pick input[type='color'] {
  width: 1.65rem;
  height: 1.65rem;
  padding: 0;
  border: 1px solid var(--color-rule);
  border-radius: 0.35rem;
  background: transparent;
  cursor: pointer;
}
.itsme-tx-grid3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.35rem;
}
.itsme-tx-range {
  width: 100%;
  min-height: 2.75rem;
  margin: 0;
  cursor: pointer;
  accent-color: var(--color-accent);
}
.itsme-tx-hidden {
  display: none !important;
}
`;
  document.head.appendChild(style);
}

function bindTouchDoubleReset(input: HTMLInputElement, resetTo: number, onReset: () => void): void {
  const trigger = () => {
    input.value = String(resetTo);
    onReset();
  };
  input.addEventListener('dblclick', (ev) => {
    ev.preventDefault();
    trigger();
  });
  let lastTapAt = 0;
  let downX = 0;
  let downY = 0;
  input.addEventListener(
    'pointerdown',
    (ev) => {
      if (ev.pointerType !== 'touch') return;
      downX = ev.clientX;
      downY = ev.clientY;
    },
    { passive: true },
  );
  input.addEventListener(
    'pointerup',
    (ev) => {
      if (ev.pointerType !== 'touch') return;
      if (Math.hypot(ev.clientX - downX, ev.clientY - downY) > 16) {
        lastTapAt = 0;
        return;
      }
      const now = Date.now();
      if (now - lastTapAt <= 340) {
        lastTapAt = 0;
        trigger();
      } else {
        lastTapAt = now;
      }
    },
    { passive: true },
  );
}

/**
 * Shared inline Text Composer mounted on demand inside `/tu-thiet-ke` and `DetailPrintSwapDock`.
 * Uses pure DOM APIs (`textContent` only), fits 360px phones with >= 44px touch targets,
 * preloads Google Fonts only when opened, and updates the garment live as the customer edits.
 */
export function mountTextPrintEditor(options: TextPrintEditorOptions): TextPrintEditorHandle {
  ensureTextEditorStyles();

  const { container } = options;
  const getLang = (): TextPrintLang =>
    typeof document !== 'undefined' && document.documentElement.dataset.lang === 'en' ? 'en' : 'vi';

  let openState = false;
  let mode: 'create' | 'edit' = 'create';
  let canDelete = false;
  let hasCommitted = false;
  let disposed = false;
  let spec: TextPrintSpec = { ...DEFAULT_TEXT_PRINT_SPEC };
  let lastAppliedSpec: TextPrintSpec | null = null;
  let lastAppliedHighRes = false;
  let renderSeq = 0;
  let debounceTimer = 0;
  let hqTimer = 0;
  let fontHintTimer = 0;

  const clearTimers = () => {
    if (debounceTimer) {
      window.clearTimeout(debounceTimer);
      debounceTimer = 0;
    }
    if (hqTimer) {
      window.clearTimeout(hqTimer);
      hqTimer = 0;
    }
    if (fontHintTimer) {
      window.clearTimeout(fontHintTimer);
      fontHintTimer = 0;
    }
  };

  // Build reusable DOM structure once
  const box = document.createElement('div');
  box.className = 'itsme-tx-box';
  box.setAttribute('role', 'region');

  // Header
  const head = document.createElement('div');
  head.className = 'itsme-tx-head';
  const titleEl = document.createElement('p');
  titleEl.className = 'itsme-tx-title';
  const headActions = document.createElement('div');
  headActions.className = 'itsme-tx-head-actions';
  const delBtn = document.createElement('button');
  delBtn.type = 'button';
  delBtn.className = 'itsme-tx-btn is-danger hidden';
  delBtn.textContent = '🗑️';
  const doneBtn = document.createElement('button');
  doneBtn.type = 'button';
  doneBtn.className = 'itsme-tx-btn is-primary';
  headActions.append(delBtn, doneBtn);
  head.append(titleEl, headActions);

  // Text input
  const textSec = document.createElement('div');
  textSec.className = 'itsme-tx-sec';
  const textLblRow = document.createElement('div');
  textLblRow.className = 'itsme-tx-label-row';
  const textLbl = document.createElement('label');
  textLbl.htmlFor = `itsme-tx-input-${Math.random().toString(36).slice(2, 7)}`;
  const countEl = document.createElement('span');
  countEl.className = 'itsme-tx-meta';
  textLblRow.append(textLbl, countEl);

  const textarea = document.createElement('textarea');
  textarea.id = textLbl.htmlFor;
  textarea.className = 'itsme-tx-textarea';
  textarea.rows = 2;
  textarea.setAttribute('autocomplete', 'off');
  textarea.setAttribute('spellcheck', 'false');

  const statusEl = document.createElement('p');
  statusEl.className = 'itsme-tx-status hidden';
  statusEl.setAttribute('role', 'status');
  statusEl.setAttribute('aria-live', 'polite');

  textSec.append(textLblRow, textarea, statusEl);

  // Fonts
  const fontSec = document.createElement('div');
  fontSec.className = 'itsme-tx-sec';
  const fontLblRow = document.createElement('div');
  fontLblRow.className = 'itsme-tx-label-row';
  const fontLbl = document.createElement('span');
  const fontNameMeta = document.createElement('span');
  fontNameMeta.className = 'itsme-tx-meta';
  fontLblRow.append(fontLbl, fontNameMeta);

  const fontGrid = document.createElement('div');
  fontGrid.className = 'itsme-tx-font-grid';
  const fontButtons = new Map<TextPrintFontId, HTMLButtonElement>();
  for (const def of TEXT_PRINT_FONTS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'itsme-tx-font-btn';
    btn.style.fontFamily = `"${def.family}", ${def.fallback}`;
    btn.style.fontWeight = String(def.weight);
    btn.dataset.txFont = def.id;
    btn.title = def.family;
    btn.addEventListener('click', () => {
      if (spec.fontId === def.id) return;
      spec.fontId = def.id;
      syncUi();
      scheduleRender(true, true);
    });
    fontButtons.set(def.id, btn);
    fontGrid.append(btn);
  }
  fontSec.append(fontLblRow, fontGrid);

  // Ink color
  const colorSec = document.createElement('div');
  colorSec.className = 'itsme-tx-sec';
  const colorLblRow = document.createElement('div');
  colorLblRow.className = 'itsme-tx-label-row';
  const colorLbl = document.createElement('span');
  const colorNameMeta = document.createElement('span');
  colorNameMeta.className = 'itsme-tx-meta';
  colorLblRow.append(colorLbl, colorNameMeta);

  const colorRow = document.createElement('div');
  colorRow.className = 'itsme-tx-swatch-row';
  const colorButtons = new Map<string, HTMLButtonElement>();
  for (const preset of TEXT_PRINT_COLORS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'itsme-tx-swatch-btn';
    btn.dataset.txColor = preset.hex;
    const dot = document.createElement('span');
    dot.className = 'itsme-tx-dot';
    dot.style.backgroundColor = preset.hex;
    btn.append(dot);
    btn.addEventListener('click', () => {
      spec.color = preset.hex;
      syncUi();
      scheduleRender(true, true);
    });
    colorButtons.set(preset.hex, btn);
    colorRow.append(btn);
  }

  const customColorLabel = document.createElement('label');
  customColorLabel.className = 'itsme-tx-color-pick';
  const customColorText = document.createElement('span');
  const customColorInput = document.createElement('input');
  customColorInput.type = 'color';
  customColorInput.value = TEXT_PRINT_DEFAULT_COLOR;
  customColorInput.addEventListener('input', () => {
    const hex = normalizeHexColor(customColorInput.value);
    if (!hex) return;
    spec.color = hex;
    syncUi();
    scheduleRender(false, false);
  });
  customColorInput.addEventListener('change', () => {
    const hex = normalizeHexColor(customColorInput.value);
    if (!hex) return;
    spec.color = hex;
    syncUi();
    scheduleRender(true, true);
  });
  customColorLabel.append(customColorText, customColorInput);
  colorRow.append(customColorLabel);
  colorSec.append(colorLblRow, colorRow);

  // Outline
  const outlineSec = document.createElement('div');
  outlineSec.className = 'itsme-tx-sec';
  const outlineLblRow = document.createElement('div');
  outlineLblRow.className = 'itsme-tx-label-row';
  const outlineLbl = document.createElement('span');
  const outlineMeta = document.createElement('span');
  outlineMeta.className = 'itsme-tx-meta';
  outlineLblRow.append(outlineLbl, outlineMeta);

  const outlineRow = document.createElement('div');
  outlineRow.className = 'itsme-tx-swatch-row';
  const noOutlineBtn = document.createElement('button');
  noOutlineBtn.type = 'button';
  noOutlineBtn.className = 'itsme-tx-btn';
  noOutlineBtn.addEventListener('click', () => {
    spec.outlineColor = '';
    spec.outlineWidth = 0;
    syncUi();
    scheduleRender(true, true);
  });
  outlineRow.append(noOutlineBtn);

  const outlineButtons = new Map<string, HTMLButtonElement>();
  for (const preset of OUTLINE_QUICK_COLORS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'itsme-tx-swatch-btn';
    btn.dataset.txOutline = preset.hex;
    const dot = document.createElement('span');
    dot.className = 'itsme-tx-dot';
    dot.style.backgroundColor = preset.hex;
    btn.append(dot);
    btn.addEventListener('click', () => {
      spec.outlineColor = preset.hex;
      if (spec.outlineWidth <= 0) spec.outlineWidth = TEXT_PRINT_DEFAULT_OUTLINE;
      syncUi();
      scheduleRender(true, true);
    });
    outlineButtons.set(preset.hex, btn);
    outlineRow.append(btn);
  }

  const customOutlineLabel = document.createElement('label');
  customOutlineLabel.className = 'itsme-tx-color-pick';
  const customOutlineText = document.createElement('span');
  const customOutlineInput = document.createElement('input');
  customOutlineInput.type = 'color';
  customOutlineInput.value = '#ffffff';
  customOutlineInput.addEventListener('input', () => {
    const hex = normalizeHexColor(customOutlineInput.value);
    if (!hex) return;
    spec.outlineColor = hex;
    if (spec.outlineWidth <= 0) spec.outlineWidth = TEXT_PRINT_DEFAULT_OUTLINE;
    syncUi();
    scheduleRender(false, false);
  });
  customOutlineInput.addEventListener('change', () => {
    const hex = normalizeHexColor(customOutlineInput.value);
    if (!hex) return;
    spec.outlineColor = hex;
    if (spec.outlineWidth <= 0) spec.outlineWidth = TEXT_PRINT_DEFAULT_OUTLINE;
    syncUi();
    scheduleRender(true, true);
  });
  customOutlineLabel.append(customOutlineText, customOutlineInput);
  outlineRow.append(customOutlineLabel);

  const outlineWidthWrap = document.createElement('div');
  outlineWidthWrap.className = 'itsme-tx-sec itsme-tx-hidden';
  const outlineWidthRow = document.createElement('div');
  outlineWidthRow.className = 'itsme-tx-label-row';
  const outlineWidthLbl = document.createElement('span');
  const outlineWidthOut = document.createElement('output');
  outlineWidthOut.className = 'itsme-tx-meta';
  outlineWidthRow.append(outlineWidthLbl, outlineWidthOut);
  const outlineWidthInput = document.createElement('input');
  outlineWidthInput.type = 'range';
  outlineWidthInput.min = '1';
  outlineWidthInput.max = String(TEXT_PRINT_MAX_OUTLINE);
  outlineWidthInput.step = '1';
  outlineWidthInput.className = 'itsme-tx-range';
  outlineWidthInput.addEventListener('input', () => {
    spec.outlineWidth = Math.round(clamp(Number(outlineWidthInput.value) || TEXT_PRINT_DEFAULT_OUTLINE, 1, TEXT_PRINT_MAX_OUTLINE));
    syncUi();
    scheduleRender(false, false);
  });
  outlineWidthInput.addEventListener('change', () => {
    scheduleRender(true, true);
  });
  bindTouchDoubleReset(outlineWidthInput, TEXT_PRINT_DEFAULT_OUTLINE, () => {
    spec.outlineWidth = TEXT_PRINT_DEFAULT_OUTLINE;
    syncUi();
    scheduleRender(true, true);
  });
  outlineWidthWrap.append(outlineWidthRow, outlineWidthInput);
  outlineSec.append(outlineLblRow, outlineRow, outlineWidthWrap);

  // Curve
  const curveSec = document.createElement('div');
  curveSec.className = 'itsme-tx-sec';
  const curveLblRow = document.createElement('div');
  curveLblRow.className = 'itsme-tx-label-row';
  const curveLbl = document.createElement('span');
  const curveOut = document.createElement('output');
  curveOut.className = 'itsme-tx-meta';
  curveLblRow.append(curveLbl, curveOut);

  const curvePresetsRow = document.createElement('div');
  curvePresetsRow.className = 'itsme-tx-grid3';
  const curvePresetValues: readonly number[] = [40, 0, -40];
  const curvePresetBtns: HTMLButtonElement[] = [];
  for (const val of curvePresetValues) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'itsme-tx-btn';
    btn.dataset.txCurve = String(val);
    btn.addEventListener('click', () => {
      spec.curve = val;
      syncUi();
      scheduleRender(true, true);
    });
    curvePresetBtns.push(btn);
    curvePresetsRow.append(btn);
  }

  const curveInput = document.createElement('input');
  curveInput.type = 'range';
  curveInput.min = String(TEXT_PRINT_MIN_CURVE);
  curveInput.max = String(TEXT_PRINT_MAX_CURVE);
  curveInput.step = '5';
  curveInput.className = 'itsme-tx-range';
  curveInput.addEventListener('input', () => {
    spec.curve = cleanZero(Math.round(clamp(Number(curveInput.value) || 0, TEXT_PRINT_MIN_CURVE, TEXT_PRINT_MAX_CURVE)));
    syncUi();
    scheduleRender(false, false);
  });
  curveInput.addEventListener('change', () => {
    scheduleRender(true, true);
  });
  bindTouchDoubleReset(curveInput, 0, () => {
    spec.curve = 0;
    syncUi();
    scheduleRender(true, true);
  });
  curveSec.append(curveLblRow, curvePresetsRow, curveInput);

  // Alignment (shown when straight + multi-line)
  const alignSec = document.createElement('div');
  alignSec.className = 'itsme-tx-sec itsme-tx-hidden';
  const alignLblRow = document.createElement('div');
  alignLblRow.className = 'itsme-tx-label-row';
  const alignLbl = document.createElement('span');
  alignLblRow.append(alignLbl);
  const alignRow = document.createElement('div');
  alignRow.className = 'itsme-tx-grid3';
  const alignValues: readonly TextPrintAlign[] = ['left', 'center', 'right'];
  const alignBtns = new Map<TextPrintAlign, HTMLButtonElement>();
  for (const val of alignValues) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'itsme-tx-btn';
    btn.dataset.txAlign = val;
    btn.addEventListener('click', () => {
      spec.align = val;
      syncUi();
      scheduleRender(true, true);
    });
    alignBtns.set(val, btn);
    alignRow.append(btn);
  }
  alignSec.append(alignLblRow, alignRow);

  box.append(head, textSec, fontSec, colorSec, outlineSec, curveSec, alignSec);

  function setStatusMessage(text: string, warn = false) {
    statusEl.textContent = text;
    statusEl.classList.toggle('is-warn', warn);
    statusEl.classList.toggle('hidden', !text);
  }

  function syncUi() {
    const lang = getLang();
    const isEn = lang === 'en';
    const font = getTextPrintFont(spec.fontId);
    const validation = validateTextPrintSpec({ ...spec, text: textarea.value });
    const graphemeCount = splitGraphemes(validation.spec.text).length;

    box.setAttribute('aria-label', isEn ? 'Text print editor' : 'Trình thêm chữ lên áo');
    titleEl.textContent =
      mode === 'edit'
        ? isEn
          ? '✏️ Edit text'
          : '✏️ Sửa chữ trên áo'
        : isEn
          ? '🔤 Add text'
          : '🔤 Thêm chữ lên áo';
    doneBtn.textContent = isEn ? '✓ Done' : '✓ Xong';
    delBtn.classList.toggle('hidden', !((mode === 'edit' || hasCommitted) && canDelete && options.onDelete));
    delBtn.setAttribute('aria-label', isEn ? 'Remove text' : 'Xóa chữ này');
    delBtn.title = isEn ? 'Remove text' : 'Xóa chữ này';

    textLbl.textContent = isEn ? 'Your text' : 'Nội dung chữ';
    textarea.placeholder = isEn
      ? 'Type text to print… (Enter for new line)'
      : 'Gõ chữ muốn in… (Enter để xuống dòng)';
    countEl.textContent = `${graphemeCount}/${TEXT_PRINT_MAX_LENGTH}`;

    if (validation.truncated) {
      setStatusMessage(
        isEn
          ? `Max ${TEXT_PRINT_MAX_LENGTH} characters and ${TEXT_PRINT_MAX_LINES} lines.`
          : `Tối đa ${TEXT_PRINT_MAX_LENGTH} ký tự và ${TEXT_PRINT_MAX_LINES} dòng.`,
        true,
      );
    } else if (!validation.ok && textarea.value.trim().length === 0 && !fontHintTimer) {
      setStatusMessage('');
    }

    fontLbl.textContent = isEn ? 'Font' : 'Kiểu chữ';
    fontNameMeta.textContent = font.family;
    for (const def of TEXT_PRINT_FONTS) {
      const btn = fontButtons.get(def.id)!;
      btn.textContent = isEn ? def.labelEn : def.labelVi;
      const active = spec.fontId === def.id;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }

    colorLbl.textContent = isEn ? 'Text color' : 'Màu chữ';
    colorNameMeta.textContent = describeTextColor(spec.color, lang, false);
    customColorText.textContent = isEn ? 'Custom' : 'Khác';
    customColorInput.value = spec.color;
    customColorInput.setAttribute('aria-label', isEn ? 'Pick custom text color' : 'Tự chọn màu chữ');
    for (const preset of TEXT_PRINT_COLORS) {
      const btn = colorButtons.get(preset.hex)!;
      const active = spec.color === preset.hex;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
      const label = isEn ? preset.nameEn : preset.nameVi;
      btn.title = label;
      btn.setAttribute('aria-label', label);
    }

    const hasOutline = Boolean(spec.outlineColor && spec.outlineWidth > 0);
    outlineLbl.textContent = isEn ? 'Outline' : 'Viền chữ';
    outlineMeta.textContent = hasOutline
      ? `${describeTextColor(spec.outlineColor, lang, false)} • ${spec.outlineWidth}`
      : isEn
        ? 'None'
        : 'Không viền';
    noOutlineBtn.textContent = isEn ? 'None' : 'Không viền';
    noOutlineBtn.classList.toggle('is-active', !hasOutline);
    noOutlineBtn.setAttribute('aria-pressed', String(!hasOutline));
    customOutlineText.textContent = isEn ? 'Custom' : 'Khác';
    if (hasOutline) customOutlineInput.value = spec.outlineColor;
    customOutlineInput.setAttribute('aria-label', isEn ? 'Pick custom outline color' : 'Tự chọn màu viền');
    for (const preset of OUTLINE_QUICK_COLORS) {
      const btn = outlineButtons.get(preset.hex)!;
      const active = hasOutline && spec.outlineColor === preset.hex;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
      const label = isEn ? `${preset.nameEn} outline` : `Viền ${preset.nameVi}`;
      btn.title = label;
      btn.setAttribute('aria-label', label);
    }
    outlineWidthWrap.classList.toggle('itsme-tx-hidden', !hasOutline);
    outlineWidthLbl.textContent = isEn ? 'Outline thickness' : 'Độ dày viền';
    outlineWidthOut.textContent = `${spec.outlineWidth || TEXT_PRINT_DEFAULT_OUTLINE}/10`;
    outlineWidthInput.value = String(spec.outlineWidth || TEXT_PRINT_DEFAULT_OUTLINE);
    outlineWidthInput.title = isEn ? 'Double-click to reset' : 'Nhấp đúp để trả về mặc định';

    curveLbl.textContent = isEn ? 'Curve' : 'Độ cong';
    curveOut.textContent =
      spec.curve === 0
        ? isEn
          ? 'Straight'
          : 'Thẳng'
        : spec.curve > 0
          ? isEn
            ? `Arch up +${spec.curve}%`
            : `Cong lên +${spec.curve}%`
          : isEn
            ? `Arch down ${spec.curve}%`
            : `Cong xuống ${spec.curve}%`;
    curveInput.value = String(spec.curve);
    curveInput.title = isEn ? 'Double-click to reset to 0' : 'Nhấp đúp để trả về thẳng (0)';
    const curveLabels = isEn
      ? ['⌒ Arch up', '— Straight', '⌣ Arch down']
      : ['⌒ Cong lên', '— Thẳng', '⌣ Cong xuống'];
    curvePresetBtns.forEach((btn, i) => {
      btn.textContent = curveLabels[i];
      const active =
        curvePresetValues[i] === 0
          ? spec.curve === 0
          : curvePresetValues[i] > 0
            ? spec.curve > 0
            : spec.curve < 0;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    const showAlign = spec.curve === 0 && validation.spec.text.includes('\n');
    alignSec.classList.toggle('itsme-tx-hidden', !showAlign);
    alignLbl.textContent = isEn ? 'Alignment' : 'Căn lề';
    const alignLabels: Record<TextPrintAlign, string> = isEn
      ? { left: 'Left', center: 'Center', right: 'Right' }
      : { left: 'Trái', center: 'Giữa', right: 'Phải' };
    for (const val of alignValues) {
      const btn = alignBtns.get(val)!;
      btn.textContent = alignLabels[val];
      const active = spec.align === val;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
  }

  async function runRender(maxSize: number, mySeq: number): Promise<boolean> {
    const validation = validateTextPrintSpec({ ...spec, text: textarea.value });
    if (!validation.ok) return false;
    spec = { ...validation.spec };

    const lang = getLang();
    const font = getTextPrintFont(spec.fontId);
    if (!isFontFaceReady(font, buildProbeText(spec.text))) {
      if (fontHintTimer) window.clearTimeout(fontHintTimer);
      fontHintTimer = window.setTimeout(() => {
        fontHintTimer = 0;
        if (openState && !disposed && mySeq === renderSeq) {
          setStatusMessage(lang === 'en' ? 'Loading font…' : 'Đang tải kiểu chữ…', false);
        }
      }, 140);
    }

    try {
      const composed = await composeTextPrintCanvas(spec, { maxSize });
      if (fontHintTimer) {
        window.clearTimeout(fontHintTimer);
        fontHintTimer = 0;
      }
      if (disposed || !openState || mySeq !== renderSeq) return false;
      if (!validation.truncated) setStatusMessage('');
      const isFirstCommit = !hasCommitted;
      hasCommitted = true;
      lastAppliedSpec = { ...composed.spec };
      lastAppliedHighRes = maxSize >= TEXT_PRINT_CANVAS_SIZE;
      if (isFirstCommit) syncUi();
      options.onApply(composed, { isFirstCommit, isHighRes: lastAppliedHighRes });
      return true;
    } catch {
      if (fontHintTimer) {
        window.clearTimeout(fontHintTimer);
        fontHintTimer = 0;
      }
      return false;
    }
  }

  function scheduleRender(immediate: boolean, highRes: boolean) {
    clearTimers();
    const validation = validateTextPrintSpec({ ...spec, text: textarea.value });
    if (!validation.ok) return;

    const mySeq = ++renderSeq;
    const size = highRes ? TEXT_PRINT_CANVAS_SIZE : LIVE_PREVIEW_MAX_SIZE;
    const run = async () => {
      const ok = await runRender(size, mySeq);
      if (ok && !highRes && openState && !disposed && mySeq === renderSeq) {
        hqTimer = window.setTimeout(() => {
          hqTimer = 0;
          if (!openState || disposed || mySeq !== renderSeq) return;
          void runRender(TEXT_PRINT_CANVAS_SIZE, mySeq);
        }, 220);
      }
    };

    if (immediate) {
      void run();
    } else {
      debounceTimer = window.setTimeout(() => {
        debounceTimer = 0;
        void run();
      }, 95);
    }
  }

  textarea.addEventListener('input', () => {
    spec.text = textarea.value;
    syncUi();
    scheduleRender(false, false);
  });

  delBtn.addEventListener('click', () => {
    if (!openState || disposed) return;
    clearTimers();
    renderSeq++;
    openState = false;
    container.classList.add('hidden');
    options.onDelete?.();
    options.onClose?.();
  });

  doneBtn.addEventListener('click', async () => {
    if (!openState || disposed) return;
    const validation = validateTextPrintSpec({ ...spec, text: textarea.value });
    if (
      validation.ok &&
      (!hasCommitted || !lastAppliedHighRes || !lastAppliedSpec || !areTextPrintSpecsEqual(validation.spec, lastAppliedSpec))
    ) {
      clearTimers();
      const mySeq = ++renderSeq;
      doneBtn.disabled = true;
      try {
        await runRender(TEXT_PRINT_CANVAS_SIZE, mySeq);
      } finally {
        doneBtn.disabled = false;
      }
    }
    handle.close();
  });

  const handle: TextPrintEditorHandle = {
    open(opts) {
      if (disposed) return;
      clearTimers();
      renderSeq++;
      mode = opts.mode;
      canDelete = opts.canDelete ?? opts.mode === 'edit';
      hasCommitted = opts.mode === 'edit';
      lastAppliedSpec = null;
      lastAppliedHighRes = opts.mode === 'edit';

      if (opts.mode === 'edit' && opts.initialSpec) {
        spec = normalizeTextPrintSpec(opts.initialSpec);
        lastAppliedSpec = { ...spec };
      } else {
        spec = normalizeTextPrintSpec({
          text: '',
          fontId: TEXT_PRINT_DEFAULT_FONT_ID,
          color: pickContrastingTextColor(opts.fabricHex),
          outlineColor: '',
          outlineWidth: 0,
          curve: 0,
          align: TEXT_PRINT_DEFAULT_ALIGN,
          ...(opts.initialSpec || {}),
        });
      }

      textarea.value = spec.text;
      openState = true;
      if (!box.parentElement || box.parentElement !== container) {
        container.replaceChildren(box);
      }
      container.classList.remove('hidden');
      syncUi();
      void preloadTextFonts();
      try {
        textarea.focus({ preventScroll: true });
        textarea.setSelectionRange(textarea.value.length, textarea.value.length);
      } catch {}
    },

    close(opts) {
      if (!openState) return;
      clearTimers();
      renderSeq++;
      openState = false;
      container.classList.add('hidden');
      if (!opts?.silent) options.onClose?.();
    },

    isOpen: () => openState,
    getMode: () => mode,

    refreshLang() {
      if (openState && !disposed) syncUi();
    },

    dispose() {
      disposed = true;
      clearTimers();
      renderSeq++;
      openState = false;
      container.classList.add('hidden');
      box.remove();
    },
  };

  return handle;
}
