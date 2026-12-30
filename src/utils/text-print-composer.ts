/**
 * Vietnamese text-to-transparent-PNG canvas composer for ITSME 2D & 3D print studios.
 *
 * Rules:
 * - Zero DOM/network side effects at import time so `node --test` runs directly and storefront
 *   pages add 0 B until the customer opens text printing.
 * - Google Fonts CSS (with native Vietnamese `unicode-range` subsets) is injected strictly on demand
 *   when a font is rendered or scrolled into view.
 * - Always waits for the exact font weight AND Vietnamese diacritic subset before drawing so
 *   stacked marks ("Huế yêu thương", "Đặng Nguyễn Ỷ Ỵ") never fall back or clip.
 * - Produces a fresh transparent `HTMLCanvasElement` (longest side up to 1600px) that plugs
 *   directly into `ItsmeGarment3DStudio.placePrint()` (`garment-3d-studio.ts`) and `wear()`
 *   (`DetailPrintSwapDock.astro`) without shader changes.
 */

import {
  TEXT_PRINT_FONTS,
  TEXT_PRINT_FONT_CATEGORIES,
  type TextPrintFontCategory,
  type TextPrintFontDef,
  type TextPrintFontId,
} from './text-print-fonts';
import {
  TEXT_EFFECT_GROUPS,
  TEXT_EFFECTS,
  getTextEffect,
  isTextEffectId,
  renderTextEffect,
  type TextEffectColorAt,
  type TextEffectDef,
  type TextEffectGroupDef,
  type TextEffectGroupId,
} from './text-print-effects';

export {
  TEXT_PRINT_FONTS,
  TEXT_PRINT_FONT_CATEGORIES,
  TEXT_EFFECT_GROUPS,
  TEXT_EFFECTS,
  getTextEffect,
  isTextEffectId,
  type TextPrintFontCategory,
  type TextPrintFontDef,
  type TextPrintFontId,
  type TextEffectDef,
  type TextEffectGroupDef,
  type TextEffectGroupId,
};

export type TextPrintAlign = 'center' | 'left' | 'right';
export type TextPrintVertical = '' | 'stack' | 'turn';
export type TextPrintLang = 'vi' | 'en';

export interface TextPrintFontPair {
  readonly id: string;
  readonly fontId: TextPrintFontId;
  readonly mixFontId: TextPrintFontId;
  readonly labelVi: string;
  readonly labelEn: string;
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
  /** Horizontal alignment for straight multi-line text, or vertical alignment for `'stack'` */
  align: TextPrintAlign;
  /** Optional vertical orientation (`'stack'` = stacked graphemes, `'turn'` = 90° clockwise) */
  vertical?: TextPrintVertical;
  /** Optional artistic color/effect id from `TEXT_EFFECTS` */
  effect?: string;
  /** Optional secondary font id for 2-font mixing (alternating lines or alternating words) */
  mixFontId?: TextPrintFontId;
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
  /** Maximum canvas side in pixels (default 1600, clamped 256..4096) */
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
  /** Resolved primary font definition */
  font: TextPrintFontDef;
  width: number;
  height: number;
  /** True when all required Google Fonts loaded before drawing; false if fallback font was used */
  fontLoaded: boolean;
}

export interface DescribeTextOptions {
  lang?: TextPrintLang;
  /** Include `#RRGGBB` hex alongside named colors (default true, useful for shop 300 DPI vector export) */
  includeHex?: boolean;
}

export const TEXT_PRINT_CANVAS_SIZE = 1600;
export const TEXT_PRINT_MIN_CANVAS_SIZE = 256;
export const TEXT_PRINT_MAX_CANVAS_SIZE = 4096;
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

/** 10 curated Vietnamese-ready 2-font pairing presets for instant artistic typography. */
export const TEXT_PRINT_FONT_PAIRS: readonly TextPrintFontPair[] = Object.freeze([
  Object.freeze({ id: 'dancing-anton', fontId: 'dancing', mixFontId: 'anton', labelVi: 'Dancing + Anton', labelEn: 'Dancing + Anton' }),
  Object.freeze({ id: 'playfair-montserrat', fontId: 'playfair', mixFontId: 'montserrat', labelVi: 'Playfair + Montserrat', labelEn: 'Playfair + Montserrat' }),
  Object.freeze({ id: 'pacifico-oswald', fontId: 'pacifico', mixFontId: 'oswald', labelVi: 'Pacifico + Oswald', labelEn: 'Pacifico + Oswald' }),
  Object.freeze({ id: 'lobster-bevietnam', fontId: 'lobster', mixFontId: 'be-vietnam', labelVi: 'Lobster + Be Vietnam', labelEn: 'Lobster + Be Vietnam' }),
  Object.freeze({ id: 'greatvibes-shoulders', fontId: 'great-vibes', mixFontId: 'big-shoulders', labelVi: 'Great Vibes + Shoulders', labelEn: 'Great Vibes + Shoulders' }),
  Object.freeze({ id: 'bangers-quicksand', fontId: 'bangers', mixFontId: 'quicksand', labelVi: 'Bangers + Quicksand', labelEn: 'Bangers + Quicksand' }),
  Object.freeze({ id: 'charm-lora', fontId: 'charm', mixFontId: 'lora', labelVi: 'Charm + Lora', labelEn: 'Charm + Lora' }),
  Object.freeze({ id: 'sriracha-paytone', fontId: 'sriracha', mixFontId: 'paytone', labelVi: 'Sriracha + Paytone', labelEn: 'Sriracha + Paytone' }),
  Object.freeze({ id: 'unbounded-spacemono', fontId: 'unbounded', mixFontId: 'space-mono', labelVi: 'Unbounded + Space Mono', labelEn: 'Unbounded + Space Mono' }),
  Object.freeze({ id: 'alexbrush-raleway', fontId: 'alex-brush', mixFontId: 'raleway', labelVi: 'Alex Brush + Raleway', labelEn: 'Alex Brush + Raleway' }),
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
 * never detach when truncating text, stacking vertically, or curving glyphs along an arc.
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

function parseVertical(raw: unknown): TextPrintVertical {
  return raw === 'stack' || raw === 'turn' ? raw : '';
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

  const vertical = parseVertical(src.vertical);
  const rawCurve = typeof src.curve === 'number' && Number.isFinite(src.curve) ? src.curve : 0;
  const curve =
    vertical === 'stack'
      ? 0
      : cleanZero(Math.round(clamp(rawCurve, TEXT_PRINT_MIN_CURVE, TEXT_PRINT_MAX_CURVE)));
  const align = parseAlign(src.align);

  const rawEffect = typeof src.effect === 'string' ? src.effect.trim() : '';
  const effect = isTextEffectId(rawEffect) ? rawEffect : '';

  const rawMixFont = typeof src.mixFontId === 'string' ? src.mixFontId.trim() : '';
  const mixFontId = FONT_BY_ID.has(rawMixFont) ? (rawMixFont as TextPrintFontId) : '';

  const spec: TextPrintSpec = {
    text,
    fontId,
    color,
    outlineColor,
    outlineWidth,
    curve,
    align,
  };
  if (vertical) spec.vertical = vertical;
  if (effect) spec.effect = effect;
  if (mixFontId) spec.mixFontId = mixFontId;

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
    sa.align === sb.align &&
    (sa.vertical || '') === (sb.vertical || '') &&
    (sa.effect || '') === (sb.effect || '') &&
    (sa.mixFontId || '') === (sb.mixFontId || '')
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
 * Formats a concise, single-line summary of the text, font family, color, outline, curve,
 * vertical mode, artistic effect, and font pairing for Zalo order messages.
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

  if (spec.mixFontId) {
    const mixFont = getTextPrintFont(spec.mixFontId);
    details.push(
      lang === 'en'
        ? `mix fonts ${font.family} + ${mixFont.family}`
        : `trộn font ${font.family} + ${mixFont.family}`,
    );
  }

  if (spec.effect) {
    const eff = getTextEffect(spec.effect);
    if (eff) {
      details.push(lang === 'en' ? `effect ${eff.nameEn}` : `hiệu ứng ${eff.nameVi}`);
    }
  }

  if (spec.vertical === 'stack') {
    details.push(lang === 'en' ? 'vertical stacked' : 'chữ dọc');
  } else if (spec.vertical === 'turn') {
    details.push(lang === 'en' ? 'rotated vertical' : 'chữ xoay dọc');
  }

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
    if (spec.vertical === 'stack') {
      details.push(
        lang === 'en'
          ? spec.align === 'left'
            ? 'top-aligned'
            : 'bottom-aligned'
          : spec.align === 'left'
            ? 'căn trên'
            : 'căn dưới',
      );
    } else {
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
  }

  const prefix = lang === 'en' ? 'Text' : 'Chữ';
  return `${prefix} "${safeText}" (${details.join(', ')})`;
}

/**
 * Builds an on-demand Google Fonts CSS2 stylesheet URL for the specified fixed font ids
 * (defaults to ONLY the default font when omitted so the full 82-font catalog is never downloaded at once).
 */
export function buildGoogleFontsCssUrl(fontIds?: ReadonlyArray<TextPrintFontId>): string {
  const seen = new Set<TextPrintFontId>();
  const specs: string[] = [];
  const source = fontIds && fontIds.length > 0 ? fontIds : [TEXT_PRINT_DEFAULT_FONT_ID];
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

  const singleId = `${SINGLE_FONT_LINK_PREFIX}${font.id}`;
  const cssOk = await ensureStylesheetLink(singleId, buildGoogleFontsCssUrl([font.id]), timeoutMs);
  if (!cssOk) {
    return { loaded: false, font };
  }

  const loaded = await loadFontFaces(font, probeText, timeoutMs);
  return { loaded, font };
}

/**
 * Batch-loads specific Vietnamese Google Fonts in 1 stylesheet request (defaults to ONLY the default font
 * when `fontIds` is omitted so the full 82-font catalog is never downloaded eagerly).
 */
export async function preloadTextFonts(
  fontIds?: ReadonlyArray<TextPrintFontId>,
  sampleText = '',
  timeoutMs = DEFAULT_FONT_TIMEOUT_MS,
): Promise<Record<TextPrintFontId, boolean>> {
  const result = {} as Record<TextPrintFontId, boolean>;
  if (typeof document === 'undefined' || !document.head) return result;

  const ids = fontIds && fontIds.length > 0 ? Array.from(new Set(fontIds)) : [TEXT_PRINT_DEFAULT_FONT_ID];
  const list: TextPrintFontDef[] = ids.map((id) => getTextPrintFont(id));
  for (const f of list) result[f.id] = false;

  const linkId =
    list.length === 1
      ? `${SINGLE_FONT_LINK_PREFIX}${list[0].id}`
      : `${SINGLE_FONT_LINK_PREFIX}batch-${list.map((f) => f.id).join('-')}`;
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

interface LineFontRunSpec {
  text: string;
  font: TextPrintFontDef;
}

interface StraightGraphemeSpan {
  startX: number;
  endX: number;
  whitespace: boolean;
}

interface StraightRunLayout {
  text: string;
  font: TextPrintFontDef;
  xOffset: number;
  width: number;
}

interface StraightLineLayout {
  text: string;
  runs: StraightRunLayout[];
  graphemes: StraightGraphemeSpan[];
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
  totalVisibleGlyphs: number;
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
  font: TextPrintFontDef;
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
  totalVisibleGlyphs: number;
  boxMinX: number;
  boxMinY: number;
  boxMaxX: number;
  boxMaxY: number;
}

interface StackCellLayout {
  glyph: string;
  font: TextPrintFontDef;
  whitespace: boolean;
  baselineY: number;
  leftExt: number;
  rightExt: number;
}

interface StackColumnLayout {
  cells: StackCellLayout[];
  width: number;
  height: number;
  centerX: number;
}

interface StackLayout {
  kind: 'stack';
  fontSize: number;
  outlinePx: number;
  columns: StackColumnLayout[];
  maxColumnHeight: number;
  totalVisibleGlyphs: number;
  boxMinX: number;
  boxMinY: number;
  boxMaxX: number;
  boxMaxY: number;
}

type TextLayout = StraightLayout | CurvedLayout | StackLayout;

function buildLineFontRuns(
  line: string,
  lineIdx: number,
  totalLines: number,
  primaryFont: TextPrintFontDef,
  mixFont: TextPrintFontDef | null,
): LineFontRunSpec[] {
  if (!line) return [];
  if (!mixFont) return [{ text: line, font: primaryFont }];
  if (totalLines > 1) {
    return [{ text: line, font: lineIdx % 2 === 0 ? primaryFont : mixFont }];
  }
  const parts = line.split(/(\s+)/);
  const runs: LineFontRunSpec[] = [];
  let wordIdx = 0;
  for (const part of parts) {
    if (!part) continue;
    const isSpace = /^\s+$/.test(part);
    const chosenFont = isSpace
      ? runs.length > 0
        ? runs[runs.length - 1].font
        : primaryFont
      : wordIdx++ % 2 === 0
        ? primaryFont
        : mixFont;
    if (runs.length > 0 && runs[runs.length - 1].font.id === chosenFont.id) {
      runs[runs.length - 1].text += part;
    } else {
      runs.push({ text: part, font: chosenFont });
    }
  }
  return runs;
}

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
  mixFont: TextPrintFontDef | null,
  fontSize: number,
): StraightLayout {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  const outlinePx = computeOutlinePx(spec, fontSize);
  const rawLines = spec.text.split('\n');
  const lines: StraightLineLayout[] = [];

  let maxVisualWidth = 0;
  let maxAscent = fontSize * 0.92;
  let maxDescent = fontSize * 0.28;
  let totalVisibleGlyphs = 0;
  const maxLineHeightRatio = mixFont ? Math.max(font.lineHeight, mixFont.lineHeight) : font.lineHeight;

  for (let li = 0; li < rawLines.length; li++) {
    const text = rawLines[li];
    const runSpecs = buildLineFontRuns(text, li, rawLines.length, font, mixFont);
    const runs: StraightRunLayout[] = [];
    const graphemes: StraightGraphemeSpan[] = [];

    let cursorX = 0;
    let leftOverhang = 0;
    let rightExtent = 0;
    let lineAscent = fontSize * 0.92;
    let lineDescent = fontSize * 0.28;

    for (let ri = 0; ri < runSpecs.length; ri++) {
      const rs = runSpecs[ri];
      ctx.font = getFontCssString(rs.font, fontSize);
      const m = measureMetricsBox(ctx, rs.text, fontSize);
      if (ri === 0) leftOverhang = m.leftOverhang;
      if (cursorX + m.rightExtent > rightExtent) rightExtent = cursorX + m.rightExtent;
      if (m.ascent > lineAscent) lineAscent = m.ascent;
      if (m.descent > lineDescent) lineDescent = m.descent;

      // Measure grapheme boundaries progressively within each run for hard-stop per-letter gradients
      const clusters = splitGraphemes(rs.text);
      let prevPrefixW = 0;
      let prefixStr = '';
      for (const g of clusters) {
        prefixStr += g;
        const prefixW = ctx.measureText(prefixStr).width;
        const ws = g.trim() === '';
        if (!ws) totalVisibleGlyphs++;
        graphemes.push({
          startX: cursorX + prevPrefixW,
          endX: cursorX + prefixW,
          whitespace: ws,
        });
        prevPrefixW = prefixW;
      }

      runs.push({ text: rs.text, font: rs.font, xOffset: cursorX, width: m.width });
      cursorX += m.width;
    }

    const visualWidth = text ? leftOverhang + rightExtent : 0;
    if (visualWidth > maxVisualWidth) maxVisualWidth = visualWidth;
    if (lineAscent > maxAscent) maxAscent = lineAscent;
    if (lineDescent > maxDescent) maxDescent = lineDescent;

    lines.push({
      text,
      runs,
      graphemes,
      leftOverhang,
      rightExtent,
      visualWidth,
      ascent: lineAscent,
      descent: lineDescent,
    });
  }

  const lineStep = Math.max(
    fontSize * maxLineHeightRatio,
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
    totalVisibleGlyphs: Math.max(1, totalVisibleGlyphs),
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
  mixFont: TextPrintFontDef | null,
  fontSize: number,
): CurvedLayout {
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
  let totalVisibleGlyphs = 0;
  const maxLineHeightRatio = mixFont ? Math.max(font.lineHeight, mixFont.lineHeight) : font.lineHeight;

  const parsedLines: Array<{ glyphs: CurvedGlyphLayout[]; width: number }> = [];
  for (let li = 0; li < rawLines.length; li++) {
    const line = rawLines[li];
    const runSpecs = buildLineFontRuns(line, li, rawLines.length, font, mixFont);
    const glyphs: CurvedGlyphLayout[] = [];
    let cursorX = 0;

    for (const rs of runSpecs) {
      ctx.font = getFontCssString(rs.font, fontSize);
      const mLine = measureMetricsBox(ctx, rs.text, fontSize);
      if (mLine.ascent > maxAscent) maxAscent = mLine.ascent;
      if (mLine.descent > maxDescent) maxDescent = mLine.descent;

      const clusters = splitGraphemes(rs.text);
      let prevPrefixW = 0;
      let prefixStr = '';
      for (const glyph of clusters) {
        prefixStr += glyph;
        const prefixW = ctx.measureText(prefixStr).width;
        const advance = Math.max(0, prefixW - prevPrefixW);
        const ws = glyph.trim() === '';
        if (!ws) totalVisibleGlyphs++;
        glyphs.push({
          glyph,
          font: rs.font,
          centerX: cursorX + prevPrefixW + advance / 2,
          advance,
          whitespace: ws,
        });
        prevPrefixW = prefixW;
      }
      cursorX += prevPrefixW;
    }

    if (cursorX > maxLineWidth) maxLineWidth = cursorX;
    parsedLines.push({ glyphs, width: cursorX });
  }

  ctx.font = getFontCssString(font, fontSize);
  const capMetrics = ctx.measureText('H');
  const capHeight =
    Number.isFinite(capMetrics.actualBoundingBoxAscent) && capMetrics.actualBoundingBoxAscent > fontSize * 0.4
      ? capMetrics.actualBoundingBoxAscent
      : fontSize * 0.72;
  const baselineShift = capHeight * 0.5;
  const topExt = Math.max(maxAscent - baselineShift, fontSize * 0.65) + outlinePx;
  const botExt = Math.max(baselineShift + maxDescent, fontSize * 0.45) + outlinePx;

  const lineStep = Math.max(
    fontSize * maxLineHeightRatio,
    (maxAscent + maxDescent + outlinePx * 1.8) * 1.1,
  );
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
    totalVisibleGlyphs: Math.max(1, totalVisibleGlyphs),
    boxMinX,
    boxMinY,
    boxMaxX,
    boxMaxY,
  };
}

function computeStackLayout(
  ctx: CanvasRenderingContext2D,
  spec: TextPrintSpec,
  font: TextPrintFontDef,
  mixFont: TextPrintFontDef | null,
  fontSize: number,
): StackLayout {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  const outlinePx = computeOutlinePx(spec, fontSize);
  const rawLines = spec.text.split('\n');

  interface RawCell {
    glyph: string;
    font: TextPrintFontDef;
    whitespace: boolean;
    leftExt: number;
    rightExt: number;
    visualW: number;
  }

  const rawColumns: RawCell[][] = [];
  let maxAscent = fontSize * 0.85;
  let maxDescent = fontSize * 0.22;
  let totalVisibleGlyphs = 0;

  for (let li = 0; li < rawLines.length; li++) {
    const line = rawLines[li];
    const runSpecs = buildLineFontRuns(line, li, rawLines.length, font, mixFont);
    const colCells: RawCell[] = [];
    for (const rs of runSpecs) {
      ctx.font = getFontCssString(rs.font, fontSize);
      const clusters = splitGraphemes(rs.text);
      for (const glyph of clusters) {
        const ws = glyph.trim() === '';
        if (ws) {
          colCells.push({ glyph, font: rs.font, whitespace: true, leftExt: 0, rightExt: 0, visualW: 0 });
          continue;
        }
        totalVisibleGlyphs++;
        const m = ctx.measureText(glyph);
        const w = Number.isFinite(m.width) ? m.width : fontSize * 0.6;
        const rawAsc = Number.isFinite(m.actualBoundingBoxAscent) ? m.actualBoundingBoxAscent : fontSize * 0.85;
        const rawDesc = Number.isFinite(m.actualBoundingBoxDescent) ? m.actualBoundingBoxDescent : fontSize * 0.22;
        const leftExt = Math.max(0, Number.isFinite(m.actualBoundingBoxLeft) ? m.actualBoundingBoxLeft : 0);
        const rightExt = Math.max(w, Number.isFinite(m.actualBoundingBoxRight) ? m.actualBoundingBoxRight : w);
        if (rawAsc > maxAscent) maxAscent = rawAsc;
        if (rawDesc > maxDescent) maxDescent = rawDesc;
        colCells.push({
          glyph,
          font: rs.font,
          whitespace: false,
          leftExt,
          rightExt,
          visualW: Math.max(1, leftExt + rightExt),
        });
      }
    }
    rawColumns.push(colCells);
  }

  const cellGap = Math.max(fontSize * 0.14, outlinePx * 1.9);
  const cellStep = Math.max(fontSize * 1.05, maxAscent + maxDescent + cellGap);
  const spaceStep = cellStep * 0.5;
  const colGap = Math.max(fontSize * 0.36, outlinePx * 2.4);

  const columns: StackColumnLayout[] = [];
  let cursorX = 0;
  let maxColumnHeight = 0;

  for (const rawCol of rawColumns) {
    let colWidth = fontSize * 0.55;
    let curY = 0;
    const cells: StackCellLayout[] = [];
    for (const c of rawCol) {
      if (c.whitespace) {
        cells.push({
          glyph: c.glyph,
          font: c.font,
          whitespace: true,
          baselineY: curY,
          leftExt: 0,
          rightExt: 0,
        });
        curY += spaceStep;
      } else {
        if (c.visualW > colWidth) colWidth = c.visualW;
        cells.push({
          glyph: c.glyph,
          font: c.font,
          whitespace: false,
          baselineY: curY + maxAscent,
          leftExt: c.leftExt,
          rightExt: c.rightExt,
        });
        curY += cellStep;
      }
    }
    const colHeight = rawCol.length > 0 ? Math.max(cellStep, curY - cellGap * 0.5) : cellStep;
    if (colHeight > maxColumnHeight) maxColumnHeight = colHeight;
    columns.push({
      cells,
      width: colWidth,
      height: colHeight,
      centerX: cursorX + colWidth / 2,
    });
    cursorX += colWidth + colGap;
  }

  const totalWidth = columns.length > 0 ? Math.max(1, cursorX - colGap) : fontSize;

  return {
    kind: 'stack',
    fontSize,
    outlinePx,
    columns,
    maxColumnHeight: Math.max(1, maxColumnHeight),
    totalVisibleGlyphs: Math.max(1, totalVisibleGlyphs),
    boxMinX: -outlinePx,
    boxMinY: -outlinePx,
    boxMaxX: totalWidth + outlinePx,
    boxMaxY: Math.max(1, maxColumnHeight) + outlinePx,
  };
}

function computeTextLayout(
  ctx: CanvasRenderingContext2D,
  spec: TextPrintSpec,
  font: TextPrintFontDef,
  mixFont: TextPrintFontDef | null,
  fontSize: number,
): TextLayout {
  if (spec.vertical === 'stack') return computeStackLayout(ctx, spec, font, mixFont, fontSize);
  return spec.curve === 0
    ? computeStraightLayout(ctx, spec, font, mixFont, fontSize)
    : computeCurvedLayout(ctx, spec, font, mixFont, fontSize);
}

function buildLinePerLetterGradient(
  ctx: CanvasRenderingContext2D,
  line: StraightLineLayout,
  lineX: number,
  startGlyphIdx: number,
  totalVisibleGlyphs: number,
  colorAt: TextEffectColorAt,
): { gradient: CanvasGradient; nextGlyphIdx: number } {
  const gradMinX = lineX - line.leftOverhang;
  const gradMaxX = Math.max(gradMinX + 1, lineX + line.rightExtent);
  const span = gradMaxX - gradMinX;
  const grad = ctx.createLinearGradient(gradMinX, 0, gradMaxX, 0);

  const visibleSpans: Array<{ t0: number; t1: number; color: string }> = [];
  let idx = startGlyphIdx;
  for (const g of line.graphemes) {
    if (g.whitespace) continue;
    const t0 = clamp((lineX + g.startX - gradMinX) / span, 0, 1);
    const t1 = clamp((lineX + g.endX - gradMinX) / span, 0, 1);
    visibleSpans.push({ t0, t1, color: colorAt(idx++, totalVisibleGlyphs) });
  }

  if (visibleSpans.length === 0) {
    grad.addColorStop(0, colorAt(startGlyphIdx, totalVisibleGlyphs));
    grad.addColorStop(1, colorAt(startGlyphIdx, totalVisibleGlyphs));
    return { gradient: grad, nextGlyphIdx: idx };
  }

  for (let i = 0; i < visibleSpans.length; i++) {
    const cur = visibleSpans[i];
    const startT = i === 0 ? 0 : (visibleSpans[i - 1].t1 + cur.t0) / 2;
    const endT = i === visibleSpans.length - 1 ? 1 : (cur.t1 + visibleSpans[i + 1].t0) / 2;
    grad.addColorStop(clamp(startT, 0, 1), cur.color);
    grad.addColorStop(clamp(endT, 0, 1), cur.color);
  }

  return { gradient: grad, nextGlyphIdx: idx };
}

function drawStraightPass(
  ctx: CanvasRenderingContext2D,
  layout: StraightLayout,
  align: TextPrintAlign,
  pass: 'stroke' | 'fill',
  colorAt?: TextEffectColorAt,
): void {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  let glyphIdx = 0;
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

    if (pass === 'fill' && colorAt) {
      const { gradient, nextGlyphIdx } = buildLinePerLetterGradient(
        ctx,
        line,
        x,
        glyphIdx,
        layout.totalVisibleGlyphs,
        colorAt,
      );
      glyphIdx = nextGlyphIdx;
      ctx.fillStyle = gradient;
    }

    for (const run of line.runs) {
      ctx.font = getFontCssString(run.font, layout.fontSize);
      if (pass === 'stroke') ctx.strokeText(run.text, x + run.xOffset, y);
      else ctx.fillText(run.text, x + run.xOffset, y);
    }
  }
}

function drawCurvedPass(
  ctx: CanvasRenderingContext2D,
  layout: CurvedLayout,
  pass: 'stroke' | 'fill',
  colorAt?: TextEffectColorAt,
): void {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  let glyphIdx = 0;
  for (const line of layout.lines) {
    const halfLineW = line.width / 2;
    for (const g of line.glyphs) {
      if (g.whitespace) continue;
      const theta = (g.centerX - halfLineW) / line.radius;
      const gx = line.radius * Math.sin(theta);
      const gy = layout.dir > 0 ? -line.radius * Math.cos(theta) : line.radius * Math.cos(theta);
      const rot = layout.dir > 0 ? theta : -theta;

      ctx.save();
      ctx.font = getFontCssString(g.font, layout.fontSize);
      if (pass === 'fill' && colorAt) {
        ctx.fillStyle = colorAt(glyphIdx++, layout.totalVisibleGlyphs);
      }
      ctx.translate(gx, gy);
      ctx.rotate(rot);
      if (pass === 'stroke') ctx.strokeText(g.glyph, 0, layout.baselineShift);
      else ctx.fillText(g.glyph, 0, layout.baselineShift);
      ctx.restore();
    }
  }
}

function drawStackPass(
  ctx: CanvasRenderingContext2D,
  layout: StackLayout,
  align: TextPrintAlign,
  pass: 'stroke' | 'fill',
  colorAt?: TextEffectColorAt,
): void {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  let glyphIdx = 0;
  for (const col of layout.columns) {
    let colOffsetY = 0;
    if (align === 'center') colOffsetY = (layout.maxColumnHeight - col.height) / 2;
    else if (align === 'right') colOffsetY = layout.maxColumnHeight - col.height;

    for (const cell of col.cells) {
      if (cell.whitespace) continue;
      ctx.font = getFontCssString(cell.font, layout.fontSize);
      if (pass === 'fill' && colorAt) {
        ctx.fillStyle = colorAt(glyphIdx++, layout.totalVisibleGlyphs);
      }
      const x = col.centerX - (cell.rightExt - cell.leftExt) / 2;
      const y = colOffsetY + cell.baselineY;
      if (pass === 'stroke') ctx.strokeText(cell.glyph, x, y);
      else ctx.fillText(cell.glyph, x, y);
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
 * Renders Vietnamese multi-line text (horizontal, curved, stacked vertical, rotated vertical,
 * 2-font mixed, and artistic effects) onto a crisp transparent `HTMLCanvasElement` (up to 1600px).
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
  const mixFont = spec.mixFontId ? getTextPrintFont(spec.mixFontId) : null;
  const effectDef = spec.effect ? getTextEffect(spec.effect) : undefined;
  const effectPadRatio = effectDef ? effectDef.pad : 0;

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
    const probe = buildProbeText(spec.text);
    fontLoaded = isFontFaceReady(font, probe) && (!mixFont || isFontFaceReady(mixFont, probe));
  } else if (mixFont && mixFont.id !== font.id) {
    const [r1, r2] = await Promise.all([
      ensureTextFontLoaded(font.id, spec.text, timeoutMs),
      ensureTextFontLoaded(mixFont.id, spec.text, timeoutMs),
    ]);
    fontLoaded = r1.loaded && r2.loaded;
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
    const isHiRes = maxSize > 2048;
    const maxFontSize = isHiRes ? Math.max(MAX_FONT_SIZE, Math.round(maxSize * 0.95)) : MAX_FONT_SIZE;
    const maxPad = isHiRes ? Math.round((40 * maxSize) / 1600) : 40;

    // Phase 1: measure at reference size (including effect pad so glows/3D/stickers fit cleanly)
    const refLayout = computeTextLayout(sctx, spec, font, mixFont, REF_FONT_SIZE);
    const refPad = REF_FONT_SIZE * effectPadRatio;
    const refW = Math.max(1, refLayout.boxMaxX - refLayout.boxMinX + refPad * 2);
    const refH = Math.max(1, refLayout.boxMaxY - refLayout.boxMinY + refPad * 2);
    const targetPad = Math.round(clamp(maxSize * 0.025, 16, maxPad));
    const usable = Math.max(64, maxSize - targetPad * 2);

    let fontSize = clamp((REF_FONT_SIZE * usable) / Math.max(refW, refH), MIN_FONT_SIZE, maxFontSize);
    let layout = computeTextLayout(sctx, spec, font, mixFont, fontSize);
    let effPadPx = fontSize * effectPadRatio;
    let boxW = Math.max(1, layout.boxMaxX - layout.boxMinX + effPadPx * 2);
    let boxH = Math.max(1, layout.boxMaxY - layout.boxMinY + effPadPx * 2);

    if (Math.max(boxW, boxH) > usable * 1.03 && fontSize > MIN_FONT_SIZE) {
      fontSize = clamp((fontSize * usable) / Math.max(boxW, boxH), MIN_FONT_SIZE, maxFontSize);
      layout = computeTextLayout(sctx, spec, font, mixFont, fontSize);
      effPadPx = fontSize * effectPadRatio;
      boxW = Math.max(1, layout.boxMaxX - layout.boxMinX + effPadPx * 2);
      boxH = Math.max(1, layout.boxMaxY - layout.boxMinY + effPadPx * 2);
    }

    // Phase 2: draw onto generously padded scratch canvas so swashes, accents, and glows never clip
    const scratchLimit = isHiRes
      ? Math.max(MAX_SCRATCH_DIM, Math.round(maxSize * 1.35))
      : Math.max(MAX_SCRATCH_DIM, maxSize + 400);

    const drawPass = (passLayout: TextLayout, passEffPadPx: number) => {
      const wantedSafety = Math.ceil(Math.max(passLayout.fontSize * 0.65, passLayout.outlinePx * 2.5, passEffPadPx * 1.45, 48));
      const rawBoxW = Math.max(1, passLayout.boxMaxX - passLayout.boxMinX);
      const rawBoxH = Math.max(1, passLayout.boxMaxY - passLayout.boxMinY);
      const maxSafetyX = Math.max(16, Math.floor((scratchLimit - rawBoxW) / 2));
      const maxSafetyY = Math.max(16, Math.floor((scratchLimit - rawBoxH) / 2));
      const safetyX = Math.min(wantedSafety, maxSafetyX);
      const safetyY = Math.min(wantedSafety, maxSafetyY);

      const scratchW = Math.min(scratchLimit, Math.max(32, Math.ceil(rawBoxW + safetyX * 2)));
      const scratchH = Math.min(scratchLimit, Math.max(32, Math.ceil(rawBoxH + safetyY * 2)));
      scratch.width = scratchW;
      scratch.height = scratchH;

      sctx.clearRect(0, 0, scratchW, scratchH);
      sctx.font = getFontCssString(font, passLayout.fontSize);
      sctx.lineJoin = 'round';
      sctx.lineCap = 'round';
      sctx.miterLimit = 2;

      const offsetX = (scratchW - rawBoxW) / 2 - passLayout.boxMinX;
      const offsetY = (scratchH - rawBoxH) / 2 - passLayout.boxMinY;

      const drawAll = (targetCtx: CanvasRenderingContext2D, mode: 'fill' | 'stroke', colorAt?: TextEffectColorAt) => {
        targetCtx.lineJoin = 'round';
        targetCtx.lineCap = 'round';
        targetCtx.miterLimit = 2;
        if (passLayout.kind === 'straight') drawStraightPass(targetCtx, passLayout, spec.align, mode, colorAt);
        else if (passLayout.kind === 'curved') drawCurvedPass(targetCtx, passLayout, mode, colorAt);
        else drawStackPass(targetCtx, passLayout, spec.align, mode, colorAt);
      };

      sctx.save();
      sctx.translate(offsetX, offsetY);

      if (effectDef) {
        const inkBounds = {
          minX: passLayout.boxMinX + passLayout.outlinePx,
          minY: passLayout.boxMinY + passLayout.outlinePx,
          maxX: Math.max(passLayout.boxMinX + passLayout.outlinePx + 1, passLayout.boxMaxX - passLayout.outlinePx),
          maxY: Math.max(passLayout.boxMinY + passLayout.outlinePx + 1, passLayout.boxMaxY - passLayout.outlinePx),
        };
        renderTextEffect(effectDef.id, {
          ctx: sctx,
          scratchWidth: scratchW,
          scratchHeight: scratchH,
          offsetX,
          offsetY,
          bounds: inkBounds,
          fontSize: passLayout.fontSize,
          color: spec.color,
          outlineColor: spec.outlineColor,
          outlinePx: passLayout.outlinePx,
          draw: drawAll,
        });
      } else {
        if (spec.outlineColor && passLayout.outlinePx > 0) {
          sctx.strokeStyle = spec.outlineColor;
          sctx.lineWidth = passLayout.outlinePx * 2;
          drawAll(sctx, 'stroke');
        }
        sctx.fillStyle = spec.color;
        drawAll(sctx, 'fill');
      }

      sctx.restore();

      const bounds = scanAlphaBounds(sctx, scratchW, scratchH);
      const inkMinX = bounds ? bounds.minX : Math.max(0, Math.floor(safetyX));
      const inkMinY = bounds ? bounds.minY : Math.max(0, Math.floor(safetyY));
      const inkW = bounds ? bounds.maxX - bounds.minX + 1 : Math.max(1, Math.ceil(rawBoxW));
      const inkH = bounds ? bounds.maxY - bounds.minY + 1 : Math.max(1, Math.ceil(rawBoxH));
      const pad = Math.round(clamp(Math.max(inkW, inkH) * 0.025, 14, maxPad));
      return { bounds, inkMinX, inkMinY, inkW, inkH, croppedW: inkW + pad * 2, croppedH: inkH + pad * 2, rawBoxW, rawBoxH, wantedSafety };
    };

    let pass = drawPass(layout, effPadPx);

    // For 4K exports, if metric headroom left actual ink noticeably under maxSize, re-render natively at larger vector fontSize
    if (isHiRes && pass.bounds && Math.max(pass.croppedW, pass.croppedH) < maxSize * 0.94) {
      const boost = maxSize / Math.max(1, Math.max(pass.croppedW, pass.croppedH));
      const safeCap = (fontSize * (scratchLimit - 96)) / Math.max(1, Math.max(pass.rawBoxW, pass.rawBoxH) + pass.wantedSafety * 1.2);
      const boostedFont = clamp(fontSize * boost, MIN_FONT_SIZE, Math.min(maxFontSize, Math.max(fontSize, safeCap)));
      if (boostedFont > fontSize * 1.03) {
        fontSize = boostedFont;
        layout = computeTextLayout(sctx, spec, font, mixFont, fontSize);
        effPadPx = fontSize * effectPadRatio;
        pass = drawPass(layout, effPadPx);
      }
    }

    // Phase 3: pixel-exact tight crop around rendered ink (+ 90° clockwise rotation for 'turn')
    const { inkMinX, inkMinY, inkW, inkH, croppedW, croppedH } = pass;
    const longestCropped = Math.max(croppedW, croppedH);
    const scaleDown = isHiRes
      ? maxSize / Math.max(1, longestCropped)
      : longestCropped > maxSize
        ? maxSize / longestCropped
        : 1;

    const isTurn = spec.vertical === 'turn';
    const rawOutW = isTurn ? croppedH : croppedW;
    const rawOutH = isTurn ? croppedW : croppedH;
    let outW = Math.max(1, Math.round(rawOutW * scaleDown));
    let outH = Math.max(1, Math.round(rawOutH * scaleDown));
    if (isHiRes) {
      if (rawOutW >= rawOutH) outW = maxSize;
      else outH = maxSize;
    }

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

    if (isTurn) {
      const destW = inkW * scaleDown;
      const destH = inkH * scaleDown;
      const padLocalX = (outH - destW) / 2;
      const padLocalY = (outW - destH) / 2;
      octx.save();
      octx.translate(outW, 0);
      octx.rotate(Math.PI / 2);
      octx.drawImage(scratch, inkMinX, inkMinY, inkW, inkH, padLocalX, padLocalY, destW, destH);
      octx.restore();
    } else {
      const outPadX = (outW - inkW * scaleDown) / 2;
      const outPadY = (outH - inkH * scaleDown) / 2;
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
    }

    return {
      canvas: outCanvas,
      spec,
      font,
      width: outW,
      height: outH,
      fontLoaded,
    };
  } finally {
    scratch.width = 0;
    scratch.height = 0;
  }
}

export const composeTextPrint = composeTextPrintCanvas;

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
const EFFECT_PREVIEW_MAX_SIZE = 256;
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
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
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
.itsme-tx-tabs {
  display: flex;
  align-items: center;
  gap: 0.3rem;
  width: 100%;
  min-width: 0;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
  touch-action: pan-x;
  padding-bottom: 0.15rem;
  scrollbar-width: thin;
}
.itsme-tx-tab {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 2.2rem;
  padding: 0.25rem 0.6rem;
  cursor: pointer;
  border: 1px solid var(--color-rule);
  border-radius: 999px;
  background-color: var(--color-paper-2);
  color: var(--color-ink);
  font-size: 0.74rem;
  font-weight: 600;
  line-height: 1.2;
  white-space: nowrap;
  transition: border-color 140ms, background-color 140ms, color 140ms;
}
.itsme-tx-tab:hover, .itsme-tx-tab:focus-visible {
  border-color: var(--color-accent);
  outline: none;
}
.itsme-tx-tab.is-active {
  border-color: var(--color-accent);
  background-color: var(--color-accent);
  color: var(--color-on-accent);
}
.itsme-tx-scroll-box {
  width: 100%;
  min-width: 0;
  max-height: 13rem;
  overflow-y: auto;
  overflow-x: hidden;
  -webkit-overflow-scrolling: touch;
  touch-action: pan-y;
  overscroll-behavior: contain;
  border: 1px solid var(--color-rule);
  border-radius: 0.75rem;
  background-color: var(--color-paper-2);
  padding: 0.35rem;
}
.itsme-tx-font-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(7.25rem, 1fr));
  gap: 0.35rem;
}
/* Phones: the editor panel is short, so fonts and styles swipe sideways instead of scrolling inside it */
@media (max-width: 639px) {
  .itsme-tx-scroll-box {
    max-height: none;
    overflow-x: auto;
    overflow-y: hidden;
    touch-action: pan-x pan-y;
    overscroll-behavior-x: contain;
    overscroll-behavior-y: auto;
  }
  .itsme-tx-box .itsme-tx-font-grid {
    grid-auto-flow: column;
    grid-template-rows: repeat(2, auto);
    grid-template-columns: none;
    grid-auto-columns: 7.5rem;
  }
  .itsme-tx-box .itsme-tx-effect-grid {
    grid-auto-flow: column;
    grid-template-columns: none;
    grid-auto-columns: 5.25rem;
  }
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
  border-radius: 0.65rem;
  background-color: var(--color-paper);
  color: var(--color-ink);
  font-size: 0.92rem;
  line-height: 1.25;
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
.itsme-tx-effect-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(5.5rem, 1fr));
  gap: 0.35rem;
}
.itsme-tx-effect-card {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 0.2rem;
  min-width: 0;
  padding: 0.22rem;
  cursor: pointer;
  border: 1.5px solid var(--color-rule);
  border-radius: 0.65rem;
  background-color: var(--color-paper);
  color: var(--color-ink);
  text-align: center;
  transition: border-color 140ms, box-shadow 140ms;
}
.itsme-tx-effect-card:hover, .itsme-tx-effect-card:focus-visible {
  border-color: var(--color-accent);
  outline: none;
}
.itsme-tx-effect-card.is-active {
  border-color: var(--color-accent);
  box-shadow: 0 0 0 2px var(--color-accent);
}
.itsme-tx-effect-stage {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 2.8rem;
  border-radius: 0.45rem;
  overflow: hidden;
  padding: 0.15rem;
}
.itsme-tx-effect-canvas {
  display: block;
  max-width: 100%;
  max-height: 100%;
  width: auto;
  height: auto;
  object-fit: contain;
}
.itsme-tx-effect-name {
  font-size: 0.68rem;
  font-weight: 600;
  line-height: 1.2;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.itsme-tx-mix-wrap {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  min-width: 0;
  margin-top: 0.15rem;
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

function getFontButtonSample(rawText: string): string {
  const firstLine = String(rawText || '').replace(/\r\n?/g, '\n').split('\n').find((l) => l.trim().length > 0)?.trim() || '';
  if (!firstLine) return 'Tiếng Việt';
  const clusters = splitGraphemes(firstLine);
  if (clusters.length <= 12) return firstLine;
  // Cut at a word boundary so a Vietnamese word is never shown half-written
  const head = clusters.slice(0, 13).join('');
  const lastSpace = head.lastIndexOf(' ');
  return lastSpace > 0 ? head.slice(0, lastSpace) : clusters.slice(0, 12).join('');
}

/**
 * Shared inline Text Composer mounted on demand inside `/tu-thiet-ke` and `DetailPrintSwapDock`.
 * Uses pure DOM APIs (`textContent` only), fits 360px phones with >= 44px touch targets,
 * loads fonts lazily via IntersectionObserver, renders real effect previews on demand,
 * and updates the garment live as the customer edits.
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
  let currentFabricHex = '#111827';
  let activeFontCategory: TextPrintFontCategory | 'all' = 'all';
  let activeEffectGroup: TextEffectGroupId = TEXT_EFFECT_GROUPS[0].id;
  let lastAppliedSpec: TextPrintSpec | null = null;
  let lastAppliedHighRes = false;
  let renderSeq = 0;
  let debounceTimer = 0;
  let hqTimer = 0;
  let fontHintTimer = 0;
  let effectRefreshTimer = 0;

  let fontObserver: IntersectionObserver | null = null;
  let effectObserver: IntersectionObserver | null = null;
  let effectQueueRunning = false;
  let effectQueueSeq = 0;
  const effectRenderQueue: Array<{
    eff: TextEffectDef;
    canvas: HTMLCanvasElement;
    sig: string;
    fontId: TextPrintFontId;
    color: string;
  }> = [];
  const visibleEffectCards = new Set<HTMLButtonElement>();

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
    if (effectRefreshTimer) {
      window.clearTimeout(effectRefreshTimer);
      effectRefreshTimer = 0;
    }
  };

  const disconnectObservers = () => {
    if (fontObserver) {
      fontObserver.disconnect();
      fontObserver = null;
    }
    if (effectObserver) {
      effectObserver.disconnect();
      effectObserver = null;
    }
    effectQueueSeq++;
    effectRenderQueue.length = 0;
    visibleEffectCards.clear();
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

  // Text input + Orientation row ("Ngang | Xếp dọc | Xoay dọc")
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

  const orientRow = document.createElement('div');
  orientRow.className = 'itsme-tx-grid3';
  const orientValues: readonly TextPrintVertical[] = ['', 'stack', 'turn'];
  const orientBtns = new Map<TextPrintVertical, HTMLButtonElement>();
  for (const val of orientValues) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'itsme-tx-btn';
    btn.dataset.txVertical = val || 'horizontal';
    btn.addEventListener('click', () => {
      if ((spec.vertical || '') === val) return;
      if (val) spec.vertical = val;
      else delete spec.vertical;
      if (val === 'stack') spec.curve = 0;
      syncUi();
      scheduleRender(true, true);
    });
    orientBtns.set(val, btn);
    orientRow.append(btn);
  }

  const statusEl = document.createElement('p');
  statusEl.className = 'itsme-tx-status hidden';
  statusEl.setAttribute('role', 'status');
  statusEl.setAttribute('aria-live', 'polite');

  textSec.append(textLblRow, textarea, orientRow, statusEl);

  // ==================== ARTISTIC EFFECTS SECTION (ABOVE FONTS) ====================
  const effectSec = document.createElement('div');
  effectSec.className = 'itsme-tx-sec';
  const effectLblRow = document.createElement('div');
  effectLblRow.className = 'itsme-tx-label-row';
  const effectLbl = document.createElement('span');
  const effectMeta = document.createElement('span');
  effectMeta.className = 'itsme-tx-meta';
  effectLblRow.append(effectLbl, effectMeta);

  const effectTabBar = document.createElement('div');
  effectTabBar.className = 'itsme-tx-tabs';
  const solidEffectBtn = document.createElement('button');
  solidEffectBtn.type = 'button';
  solidEffectBtn.className = 'itsme-tx-tab';
  solidEffectBtn.dataset.txEffect = '';
  solidEffectBtn.addEventListener('click', () => {
    if (!spec.effect) return;
    delete spec.effect;
    syncUi();
    scheduleRender(true, true);
  });
  effectTabBar.append(solidEffectBtn);

  const effectGroupBtns = new Map<TextEffectGroupId, HTMLButtonElement>();
  for (const grp of TEXT_EFFECT_GROUPS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'itsme-tx-tab';
    btn.dataset.txEffectGroup = grp.id;
    btn.addEventListener('click', () => {
      if (activeEffectGroup === grp.id) return;
      activeEffectGroup = grp.id;
      rebuildEffectGrid();
      syncUi();
    });
    effectGroupBtns.set(grp.id, btn);
    effectTabBar.append(btn);
  }

  const effectScrollBox = document.createElement('div');
  effectScrollBox.className = 'itsme-tx-scroll-box';
  const effectGrid = document.createElement('div');
  effectGrid.className = 'itsme-tx-effect-grid';
  effectScrollBox.append(effectGrid);
  effectSec.append(effectLblRow, effectTabBar, effectScrollBox);

  const effectCardRefs = new Map<string, { btn: HTMLButtonElement; stage: HTMLDivElement; canvas: HTMLCanvasElement; nameEl: HTMLSpanElement; eff: TextEffectDef }>();

  async function processEffectQueue(myQueueSeq: number): Promise<void> {
    if (effectQueueRunning) return;
    effectQueueRunning = true;
    try {
      let lastLoadedFont: TextPrintFontId | '' = '';
      while (effectRenderQueue.length > 0) {
        if (disposed || !openState || myQueueSeq !== effectQueueSeq) break;
        const job = effectRenderQueue.shift()!;
        if (!job.canvas.isConnected || job.canvas.dataset.sig === job.sig) continue;
        if (lastLoadedFont !== job.fontId) {
          await ensureTextFontLoaded(job.fontId, 'Đẹp');
          lastLoadedFont = job.fontId;
          if (disposed || !openState || myQueueSeq !== effectQueueSeq) break;
        }
        try {
          await composeTextPrintCanvas(
            {
              text: 'Đẹp',
              fontId: job.fontId,
              color: job.color,
              outlineColor: '',
              outlineWidth: 0,
              curve: 0,
              align: 'center',
              effect: job.eff.id,
            },
            {
              maxSize: EFFECT_PREVIEW_MAX_SIZE,
              skipFontLoad: true,
              targetCanvas: job.canvas,
            },
          );
          job.canvas.dataset.sig = job.sig;
        } catch {
          // Ignore individual preview error
        }
        await nextAnimationTick();
      }
    } finally {
      effectQueueRunning = false;
      if (effectRenderQueue.length > 0 && openState && !disposed) {
        void processEffectQueue(effectQueueSeq);
      }
    }
  }

  function queueEffectCardRender(eff: TextEffectDef, canvas: HTMLCanvasElement): void {
    const fontId = spec.fontId || TEXT_PRINT_DEFAULT_FONT_ID;
    const color = spec.color;
    const sig = `${eff.id}|${fontId}|${eff.usesColor ? color : ''}|${currentFabricHex}`;
    if (canvas.dataset.sig === sig) return;
    effectRenderQueue.push({ eff, canvas, sig, fontId, color });
    void processEffectQueue(effectQueueSeq);
  }

  function rebuildEffectGrid(): void {
    if (effectObserver) {
      effectObserver.disconnect();
      effectObserver = null;
    }
    effectQueueSeq++;
    effectRenderQueue.length = 0;
    visibleEffectCards.clear();
    effectCardRefs.clear();
    effectGrid.replaceChildren();

    const list = TEXT_EFFECTS.filter((e) => e.group === activeEffectGroup);
    const lang = getLang();
    const isEn = lang === 'en';

    const canObserve = typeof IntersectionObserver === 'function';
    if (canObserve) {
      effectObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            const btn = entry.target as HTMLButtonElement;
            if (entry.isIntersecting) {
              visibleEffectCards.add(btn);
              const ref = effectCardRefs.get(btn.dataset.txEffect || '');
              if (ref) queueEffectCardRender(ref.eff, ref.canvas);
            } else {
              visibleEffectCards.delete(btn);
            }
          }
        },
        { root: effectScrollBox, rootMargin: '60px 0px', threshold: 0.01 },
      );
    }

    for (const eff of list) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'itsme-tx-effect-card';
      btn.dataset.txEffect = eff.id;
      const stage = document.createElement('div');
      stage.className = 'itsme-tx-effect-stage';
      stage.style.backgroundColor = currentFabricHex;
      const canvas = document.createElement('canvas');
      canvas.className = 'itsme-tx-effect-canvas';
      canvas.width = 2;
      canvas.height = 2;
      stage.append(canvas);
      const nameEl = document.createElement('span');
      nameEl.className = 'itsme-tx-effect-name';
      nameEl.textContent = isEn ? eff.nameEn : eff.nameVi;
      btn.title = isEn ? eff.nameEn : eff.nameVi;
      btn.append(stage, nameEl);
      btn.addEventListener('click', () => {
        if (spec.effect === eff.id) return;
        spec.effect = eff.id;
        syncUi();
        scheduleRender(true, true);
      });
      effectCardRefs.set(eff.id, { btn, stage, canvas, nameEl, eff });
      effectGrid.append(btn);
      if (effectObserver) effectObserver.observe(btn);
      else if (openState) queueEffectCardRender(eff, canvas);
    }
    effectScrollBox.scrollTop = 0;
    effectScrollBox.scrollLeft = 0;
  }

  function scheduleVisibleEffectRefresh(onlyColorDependent: boolean): void {
    if (!openState || disposed) return;
    if (effectRefreshTimer) window.clearTimeout(effectRefreshTimer);
    effectRefreshTimer = window.setTimeout(() => {
      effectRefreshTimer = 0;
      if (!openState || disposed) return;
      for (const btn of visibleEffectCards) {
        const ref = effectCardRefs.get(btn.dataset.txEffect || '');
        if (!ref) continue;
        if (onlyColorDependent && !ref.eff.usesColor) continue;
        ref.stage.style.backgroundColor = currentFabricHex;
        queueEffectCardRender(ref.eff, ref.canvas);
      }
    }, 110);
  }

  // ==================== FONTS + MIX 2 FONTS SECTION ====================
  const fontSec = document.createElement('div');
  fontSec.className = 'itsme-tx-sec';
  const fontLblRow = document.createElement('div');
  fontLblRow.className = 'itsme-tx-label-row';
  const fontLbl = document.createElement('span');
  const fontNameMeta = document.createElement('span');
  fontNameMeta.className = 'itsme-tx-meta';
  fontLblRow.append(fontLbl, fontNameMeta);

  const fontTabBar = document.createElement('div');
  fontTabBar.className = 'itsme-tx-tabs';
  const fontCatBtns = new Map<TextPrintFontCategory | 'all', HTMLButtonElement>();
  const allFontTabBtn = document.createElement('button');
  allFontTabBtn.type = 'button';
  allFontTabBtn.className = 'itsme-tx-tab';
  allFontTabBtn.dataset.txFontCat = 'all';
  allFontTabBtn.addEventListener('click', () => {
    if (activeFontCategory === 'all') return;
    activeFontCategory = 'all';
    rebuildFontGrid();
    syncUi();
  });
  fontCatBtns.set('all', allFontTabBtn);
  fontTabBar.append(allFontTabBtn);

  for (const cat of TEXT_PRINT_FONT_CATEGORIES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'itsme-tx-tab';
    btn.dataset.txFontCat = cat.id;
    btn.addEventListener('click', () => {
      if (activeFontCategory === cat.id) return;
      activeFontCategory = cat.id;
      rebuildFontGrid();
      syncUi();
    });
    fontCatBtns.set(cat.id, btn);
    fontTabBar.append(btn);
  }

  const fontScrollBox = document.createElement('div');
  fontScrollBox.className = 'itsme-tx-scroll-box';
  const fontGrid = document.createElement('div');
  fontGrid.className = 'itsme-tx-font-grid';
  fontScrollBox.append(fontGrid);

  const fontButtons = new Map<TextPrintFontId, HTMLButtonElement>();

  function rebuildFontGrid(): void {
    if (fontObserver) {
      fontObserver.disconnect();
      fontObserver = null;
    }
    fontButtons.clear();
    fontGrid.replaceChildren();

    const list =
      activeFontCategory === 'all'
        ? TEXT_PRINT_FONTS
        : TEXT_PRINT_FONTS.filter((f) => f.category === activeFontCategory);
    const sample = getFontButtonSample(textarea.value);

    if (typeof IntersectionObserver === 'function') {
      fontObserver = new IntersectionObserver(
        (entries) => {
          const curSample = getFontButtonSample(textarea.value);
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            const btn = entry.target as HTMLButtonElement;
            const id = btn.dataset.txFont;
            if (id) void ensureTextFontLoaded(id, curSample);
            fontObserver?.unobserve(btn);
          }
        },
        { root: fontScrollBox, rootMargin: '80px 0px', threshold: 0.01 },
      );
    }

    for (const def of list) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'itsme-tx-font-btn';
      btn.style.fontFamily = `"${def.family}", ${def.fallback}`;
      btn.style.fontWeight = String(def.weight);
      btn.dataset.txFont = def.id;
      btn.title = def.family;
      btn.setAttribute('aria-label', def.family);
      btn.textContent = sample;
      btn.addEventListener('click', () => {
        if (spec.fontId === def.id) return;
        spec.fontId = def.id;
        syncUi();
        scheduleVisibleEffectRefresh(false);
        scheduleRender(true, true);
      });
      fontButtons.set(def.id, btn);
      fontGrid.append(btn);
      if (fontObserver) fontObserver.observe(btn);
    }
    fontScrollBox.scrollTop = 0;
  }

  // Mix 2 fonts chip row
  const mixWrap = document.createElement('div');
  mixWrap.className = 'itsme-tx-mix-wrap';
  const mixLblRow = document.createElement('div');
  mixLblRow.className = 'itsme-tx-label-row';
  const mixLbl = document.createElement('span');
  const mixMeta = document.createElement('span');
  mixMeta.className = 'itsme-tx-meta';
  mixLblRow.append(mixLbl, mixMeta);

  const mixChipBar = document.createElement('div');
  mixChipBar.className = 'itsme-tx-tabs';
  const mixOffBtn = document.createElement('button');
  mixOffBtn.type = 'button';
  mixOffBtn.className = 'itsme-tx-tab';
  mixOffBtn.dataset.txMixPair = '';
  mixOffBtn.addEventListener('click', () => {
    if (!spec.mixFontId) return;
    delete spec.mixFontId;
    syncUi();
    scheduleRender(true, true);
  });
  mixChipBar.append(mixOffBtn);

  const mixPairBtns = new Map<string, HTMLButtonElement>();
  for (const pair of TEXT_PRINT_FONT_PAIRS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'itsme-tx-tab';
    btn.dataset.txMixPair = pair.id;
    btn.addEventListener('click', () => {
      spec.fontId = pair.fontId;
      spec.mixFontId = pair.mixFontId;
      syncUi();
      scheduleVisibleEffectRefresh(false);
      scheduleRender(true, true);
    });
    mixPairBtns.set(pair.id, btn);
    mixChipBar.append(btn);
  }
  mixWrap.append(mixLblRow, mixChipBar);
  fontSec.append(fontLblRow, fontTabBar, fontScrollBox, mixWrap);

  // ==================== INK COLOR SECTION ====================
  const colorSec = document.createElement('div');
  colorSec.className = 'itsme-tx-sec';
  const colorLblRow = document.createElement('div');
  colorLblRow.className = 'itsme-tx-label-row';
  const colorLbl = document.createElement('span');
  const colorNameMeta = document.createElement('span');
  colorNameMeta.className = 'itsme-tx-meta';
  colorLblRow.append(colorLbl, colorNameMeta);

  const applySolidColor = (hex: string, immediate: boolean) => {
    spec.color = hex;
    if (spec.effect) {
      const activeEff = getTextEffect(spec.effect);
      if (activeEff && !activeEff.usesColor) {
        delete spec.effect;
      }
    }
    syncUi();
    scheduleVisibleEffectRefresh(true);
    scheduleRender(immediate, immediate);
  };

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
    btn.addEventListener('click', () => applySolidColor(preset.hex, true));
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
    applySolidColor(hex, false);
  });
  customColorInput.addEventListener('change', () => {
    const hex = normalizeHexColor(customColorInput.value);
    if (!hex) return;
    applySolidColor(hex, true);
  });
  customColorLabel.append(customColorText, customColorInput);
  colorRow.append(customColorLabel);
  colorSec.append(colorLblRow, colorRow);

  // ==================== OUTLINE SECTION ====================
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

  // ==================== CURVE SECTION ====================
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

  // ==================== ALIGNMENT SECTION ====================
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

  box.append(head, textSec, effectSec, fontSec, colorSec, outlineSec, curveSec, alignSec);

  function setStatusMessage(text: string, warn = false) {
    statusEl.textContent = text;
    statusEl.classList.toggle('is-warn', warn);
    statusEl.classList.toggle('hidden', !text);
  }

  function syncUi() {
    const lang = getLang();
    const isEn = lang === 'en';
    const font = getTextPrintFont(spec.fontId);
    const mixFont = spec.mixFontId ? getTextPrintFont(spec.mixFontId) : null;
    const activeEff = spec.effect ? getTextEffect(spec.effect) : undefined;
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

    const orientLabels: Record<TextPrintVertical, string> = isEn
      ? { '': 'Horizontal', stack: 'Stack', turn: 'Rotate 90°' }
      : { '': 'Ngang', stack: 'Xếp dọc', turn: 'Xoay dọc' };
    for (const val of orientValues) {
      const btn = orientBtns.get(val)!;
      btn.textContent = orientLabels[val];
      const active = (spec.vertical || '') === val;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }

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

    // Artistic effects UI
    effectLbl.textContent = isEn ? 'Color style' : 'Kiểu phối màu';
    effectMeta.textContent = activeEff
      ? isEn
        ? activeEff.nameEn
        : activeEff.nameVi
      : isEn
        ? 'Solid color'
        : 'Màu trơn';
    solidEffectBtn.textContent = isEn ? 'Solid' : 'Màu trơn';
    solidEffectBtn.classList.toggle('is-active', !spec.effect);
    solidEffectBtn.setAttribute('aria-pressed', String(!spec.effect));

    for (const grp of TEXT_EFFECT_GROUPS) {
      const btn = effectGroupBtns.get(grp.id)!;
      btn.textContent = isEn ? grp.nameEn : grp.nameVi;
      const active = activeEffectGroup === grp.id;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
    for (const ref of effectCardRefs.values()) {
      const label = isEn ? ref.eff.nameEn : ref.eff.nameVi;
      ref.nameEl.textContent = label;
      ref.btn.title = label;
      const active = spec.effect === ref.eff.id;
      ref.btn.classList.toggle('is-active', active);
      ref.btn.setAttribute('aria-pressed', String(active));
      ref.stage.style.backgroundColor = currentFabricHex;
    }

    // Fonts UI
    fontLbl.textContent = isEn ? 'Font' : 'Kiểu chữ';
    fontNameMeta.textContent = mixFont ? `${font.family} + ${mixFont.family}` : font.family;
    allFontTabBtn.textContent = isEn ? 'All' : 'Tất cả';
    allFontTabBtn.classList.toggle('is-active', activeFontCategory === 'all');
    allFontTabBtn.setAttribute('aria-pressed', String(activeFontCategory === 'all'));
    for (const cat of TEXT_PRINT_FONT_CATEGORIES) {
      const btn = fontCatBtns.get(cat.id)!;
      btn.textContent = isEn ? cat.nameEn : cat.nameVi;
      const active = activeFontCategory === cat.id;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }

    const fontSample = getFontButtonSample(textarea.value);
    for (const [id, btn] of fontButtons) {
      if (btn.textContent !== fontSample) btn.textContent = fontSample;
      const active = spec.fontId === id;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }

    // Mix 2 fonts UI
    mixLbl.textContent = isEn ? 'Mix 2 fonts' : 'Trộn 2 kiểu chữ';
    mixMeta.textContent = mixFont ? mixFont.family : isEn ? 'Off' : 'Tắt';
    mixOffBtn.textContent = isEn ? 'Off' : 'Tắt';
    mixOffBtn.classList.toggle('is-active', !spec.mixFontId);
    mixOffBtn.setAttribute('aria-pressed', String(!spec.mixFontId));
    for (const pair of TEXT_PRINT_FONT_PAIRS) {
      const btn = mixPairBtns.get(pair.id)!;
      btn.textContent = isEn ? pair.labelEn : pair.labelVi;
      const active = spec.fontId === pair.fontId && spec.mixFontId === pair.mixFontId;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }

    // Ink color UI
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

    // Outline UI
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

    // Curve UI (hidden when stacked vertical)
    const isStack = spec.vertical === 'stack';
    curveSec.classList.toggle('itsme-tx-hidden', isStack);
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

    // Alignment UI (multi-line straight OR stacked vertical)
    const showAlign = validation.spec.text.includes('\n') && (isStack || spec.curve === 0);
    alignSec.classList.toggle('itsme-tx-hidden', !showAlign);
    alignLbl.textContent = isEn ? 'Alignment' : 'Căn lề';
    const alignLabels: Record<TextPrintAlign, string> = isStack
      ? isEn
        ? { left: 'Top', center: 'Middle', right: 'Bottom' }
        : { left: 'Trên', center: 'Giữa', right: 'Dưới' }
      : isEn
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
    const mixFont = spec.mixFontId ? getTextPrintFont(spec.mixFontId) : null;
    const probe = buildProbeText(spec.text);
    const ready = isFontFaceReady(font, probe) && (!mixFont || isFontFaceReady(mixFont, probe));
    if (!ready) {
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
    disconnectObservers();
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
      disconnectObservers();
      renderSeq++;
      mode = opts.mode;
      canDelete = opts.canDelete ?? opts.mode === 'edit';
      hasCommitted = opts.mode === 'edit';
      lastAppliedSpec = null;
      lastAppliedHighRes = opts.mode === 'edit';
      currentFabricHex = normalizeHexColor(opts.fabricHex) || '#111827';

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

      if (spec.effect) {
        const eff = getTextEffect(spec.effect);
        if (eff) activeEffectGroup = eff.group;
      }

      textarea.value = spec.text;
      openState = true;
      if (!box.parentElement || box.parentElement !== container) {
        container.replaceChildren(box);
      }
      container.classList.remove('hidden');
      rebuildEffectGrid();
      rebuildFontGrid();
      syncUi();
      void ensureTextFontLoaded(spec.fontId, spec.text || 'Đẹp');
      if (spec.mixFontId) void ensureTextFontLoaded(spec.mixFontId, spec.text || 'Đẹp');
      try {
        textarea.focus({ preventScroll: true });
        textarea.setSelectionRange(textarea.value.length, textarea.value.length);
      } catch {}
    },

    close(opts) {
      if (!openState) return;
      clearTimers();
      disconnectObservers();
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
      disconnectObservers();
      renderSeq++;
      openState = false;
      container.classList.add('hidden');
      box.remove();
    },
  };

  return handle;
}
