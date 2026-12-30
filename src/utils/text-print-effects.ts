/**
 * Data-driven artistic text effects engine for ITSME 2D & 3D print studios.
 *
 * Rules:
 * - Zero runtime imports and zero DOM side effects at import time (`node --test` safe).
 * - Zero `ctx.filter` usage (Safari compatibility): all blurs use off-canvas `shadowBlur`
 *   with exact `shadowOffset` compensation.
 * - All procedural randomness uses a fixed deterministic seed and `fontSize`-proportional
 *   dimensions so 256px thumbnails and 1600px print PNGs match identically.
 * - Every offscreen canvas sets `width = 0; height = 0` inside `finally`.
 */

export type TextEffectGroupId =
  | 'gradient'
  | 'per-letter'
  | 'metallic'
  | 'neon'
  | 'blur'
  | 'scifi'
  | '3d'
  | 'outline'
  | 'retro'
  | 'art';

export interface TextEffectGroupDef {
  readonly id: TextEffectGroupId;
  readonly nameVi: string;
  readonly nameEn: string;
}

export interface TextEffectDef {
  /** Fixed id `[a-z0-9-]{2,24}` stored in plain JSON specs and share links */
  readonly id: string;
  readonly nameVi: string;
  readonly nameEn: string;
  readonly group: TextEffectGroupId;
  /** True when the customer's chosen ink color drives the main color of this effect */
  readonly usesColor: boolean;
  /** Extra padding margin around text bounds as a ratio of `fontSize` */
  readonly pad: number;
}

export type TextEffectDrawMode = 'fill' | 'stroke';
export type TextEffectColorAt = (glyphIndex: number, totalGlyphs: number) => string;

export interface TextEffectRenderContext {
  ctx: CanvasRenderingContext2D;
  scratchWidth: number;
  scratchHeight: number;
  offsetX: number;
  offsetY: number;
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
  fontSize: number;
  color: string;
  outlineColor: string;
  outlinePx: number;
  draw: (
    targetCtx: CanvasRenderingContext2D,
    mode: TextEffectDrawMode,
    colorAt?: TextEffectColorAt,
  ) => void;
}

export const TEXT_EFFECT_GROUPS: readonly TextEffectGroupDef[] = Object.freeze([
  Object.freeze({ id: 'gradient', nameVi: 'Chuyển màu', nameEn: 'Gradient' }),
  Object.freeze({ id: 'per-letter', nameVi: 'Từng chữ', nameEn: 'Per-letter' }),
  Object.freeze({ id: 'metallic', nameVi: 'Kim loại', nameEn: 'Metallic' }),
  Object.freeze({ id: 'neon', nameVi: 'Neon', nameEn: 'Neon' }),
  Object.freeze({ id: 'blur', nameVi: 'Mờ nhòe', nameEn: 'Blur' }),
  Object.freeze({ id: 'scifi', nameVi: 'Sci-fi', nameEn: 'Sci-Fi' }),
  Object.freeze({ id: '3d', nameVi: 'Bóng 3D', nameEn: '3D Block' }),
  Object.freeze({ id: 'outline', nameVi: 'Viền nổi', nameEn: 'Outline' }),
  Object.freeze({ id: 'retro', nameVi: 'Retro', nameEn: 'Retro' }),
  Object.freeze({ id: 'art', nameVi: 'Nghệ thuật', nameEn: 'Art' }),
]);

// ==================== INTERNAL DATA-DRIVEN RECIPE TYPES ====================

type StopSpec = readonly [number, string];

type FillSpec =
  | { readonly kind: 'solid'; readonly color: string; readonly alpha?: number }
  | { readonly kind: 'linear'; readonly angle: number; readonly stops: readonly StopSpec[]; readonly alpha?: number }
  | { readonly kind: 'radial'; readonly stops: readonly StopSpec[]; readonly cx?: number; readonly cy?: number; readonly alpha?: number }
  | { readonly kind: 'per-letter'; readonly palette: readonly string[]; readonly alpha?: number }
  | { readonly kind: 'hollow'; readonly strokeColor: string; readonly strokeWidth: number; readonly innerColor?: string; readonly innerAlpha?: number }
  | { readonly kind: 'soft-fill'; readonly color: string; readonly blur: number; readonly coreAlpha?: number; readonly stops?: readonly StopSpec[] };

type UnderlaySpec =
  | { readonly kind: 'glow'; readonly color: string; readonly blur: number; readonly alpha?: number; readonly passes?: number; readonly dx?: number; readonly dy?: number; readonly spread?: number }
  | { readonly kind: 'shadow'; readonly color: string; readonly blur: number; readonly dx: number; readonly dy: number; readonly alpha?: number }
  | {
      readonly kind: 'extrude';
      readonly steps: number;
      readonly dx: number;
      readonly dy: number;
      readonly fromColor: string;
      readonly toColor: string;
      readonly palette?: readonly string[];
      readonly strokeWidth?: number;
      readonly shadow?: { readonly blur: number; readonly dx: number; readonly dy: number; readonly color: string; readonly alpha?: number };
    }
  | { readonly kind: 'strokes'; readonly layers: ReadonlyArray<{ readonly color: string; readonly width: number; readonly dx?: number; readonly dy?: number; readonly alpha?: number }> }
  | { readonly kind: 'echo'; readonly layers: ReadonlyArray<{ readonly color: string; readonly dx: number; readonly dy: number; readonly alpha?: number; readonly blur?: number; readonly mode?: TextEffectDrawMode; readonly width?: number }> }
  | { readonly kind: 'motion'; readonly color: string; readonly dx: number; readonly dy: number; readonly count: number; readonly blur: number; readonly alpha: number };

type OverlaySpec =
  | { readonly kind: 'sheen'; readonly angle?: number; readonly color?: string; readonly alpha?: number; readonly pos?: number; readonly band?: number }
  | { readonly kind: 'horizon'; readonly sky: readonly string[]; readonly ground: readonly string[]; readonly split?: number; readonly lineColor?: string }
  | { readonly kind: 'inner-core'; readonly color: string; readonly width: number; readonly blur?: number; readonly alpha?: number }
  | { readonly kind: 'bevel'; readonly topColor: string; readonly bottomColor: string; readonly size: number; readonly alpha?: number }
  | { readonly kind: 'scanlines'; readonly color: string; readonly pitch: number; readonly thickness: number; readonly alpha: number; readonly glitchSeed?: number }
  | { readonly kind: 'stripes'; readonly colors: readonly string[]; readonly angle: number; readonly pitch: number; readonly alpha?: number }
  | { readonly kind: 'halftone'; readonly color: string; readonly pitch: number; readonly minR: number; readonly maxR: number; readonly alpha?: number; readonly dir?: 'bottom' | 'top' | 'diag' | 'uniform' }
  | { readonly kind: 'checker'; readonly colorA: string; readonly colorB: string; readonly size: number; readonly alpha?: number; readonly angle?: number }
  | { readonly kind: 'watercolor'; readonly colors: readonly string[]; readonly blobs: number; readonly seed: number; readonly alpha?: number }
  | { readonly kind: 'spray'; readonly color: string; readonly count: number; readonly seed: number; readonly alpha?: number }
  | { readonly kind: 'grunge'; readonly color: string; readonly count: number; readonly seed: number; readonly alpha?: number; readonly scratches?: number }
  | { readonly kind: 'camo'; readonly colors: readonly string[]; readonly blobs: number; readonly seed: number }
  | { readonly kind: 'galaxy'; readonly nebula: readonly string[]; readonly stars: number; readonly seed: number }
  | { readonly kind: 'fire'; readonly seed: number }
  | { readonly kind: 'ice'; readonly seed: number }
  | { readonly kind: 'splatter'; readonly colors: readonly string[]; readonly drops: number; readonly seed: number; readonly alpha?: number }
  | { readonly kind: 'circuit'; readonly color: string; readonly seed: number; readonly alpha?: number }
  | { readonly kind: 'matrix'; readonly color: string; readonly seed: number; readonly alpha?: number }
  | { readonly kind: 'holo'; readonly seed: number; readonly alpha?: number }
  | { readonly kind: 'grain'; readonly color: string; readonly count: number; readonly seed: number; readonly alpha?: number };

interface EffectRecipe extends TextEffectDef {
  readonly fill: FillSpec;
  readonly underlays?: readonly UnderlaySpec[];
  readonly overlays?: readonly OverlaySpec[];
}

// ==================== PURE COLOR & DETERMINISTIC RNG HELPERS ====================

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.startsWith('#') ? hex.slice(1) : hex;
  if (clean.length === 6) {
    const n = parseInt(clean, 16);
    if (Number.isFinite(n)) return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  return [17, 24, 39];
}

function rgbToHex(r: number, g: number, b: number): string {
  const to2 = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${to2(r)}${to2(g)}${to2(b)}`;
}

function toRgba(hex: string, alpha: number): string {
  const [r, g, b] = parseHexRgb(hex);
  const a = Math.round(clamp01(alpha) * 1000) / 1000;
  return `rgba(${r},${g},${b},${a})`;
}

function mixHex(a: string, b: string, t: number): string {
  const k = clamp01(t);
  const [r1, g1, b1] = parseHexRgb(a);
  const [r2, g2, b2] = parseHexRgb(b);
  return rgbToHex(r1 + (r2 - r1) * k, g1 + (g2 - g1) * k, b1 + (b2 - b1) * k);
}

function shadeHex(hex: string, amount: number): string {
  return amount >= 0 ? mixHex(hex, '#ffffff', amount) : mixHex(hex, '#000000', -amount);
}

function isLightHex(hex: string): boolean {
  const [r, g, b] = parseHexRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.58;
}

function hueShiftHex(hex: string, deg: number): string {
  const [r0, g0, b0] = parseHexRgb(hex);
  const r = r0 / 255;
  const g = g0 / 255;
  const b = b0 / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (max === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
  } else {
    // Low-saturation neutrals (black/white/gray) pick a lively accent hue when shifted
    h = 0.58;
    s = 0.78;
  }
  const h2 = (((h * 360 + deg) % 360) + 360) % 360 / 360;
  const l2 = s === 0.78 && (l < 0.18 || l > 0.85) ? 0.52 : l;
  const hue2rgb = (p: number, q: number, t0: number) => {
    let t = t0;
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  const q = l2 < 0.5 ? l2 * (1 + s) : l2 + s - l2 * s;
  const p = 2 * l2 - q;
  return rgbToHex(hue2rgb(p, q, h2 + 1 / 3) * 255, hue2rgb(p, q, h2) * 255, hue2rgb(p, q, h2 - 1 / 3) * 255);
}

function resolveColor(token: string, baseColor: string): string {
  switch (token) {
    case '@':
      return baseColor;
    case '@light':
      return shadeHex(baseColor, 0.42);
    case '@bright':
      return shadeHex(baseColor, 0.74);
    case '@dark':
      return shadeHex(baseColor, -0.42);
    case '@deep':
      return shadeHex(baseColor, -0.72);
    case '@comp':
      return hueShiftHex(baseColor, 180);
    case '@shift1':
      return hueShiftHex(baseColor, 48);
    case '@shift2':
      return hueShiftHex(baseColor, -48);
    case '@contrast':
      return isLightHex(baseColor) ? '#111827' : '#ffffff';
    case '@contrastSoft':
      return isLightHex(baseColor) ? '#374151' : '#f3f4f6';
    default:
      return token;
  }
}

function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ==================== 104 DATA-DRIVEN ARTISTIC EFFECTS ====================

const RECIPES: readonly EffectRecipe[] = [
  // ---------- 1. CHUYỂN MÀU (14) ----------
  {
    id: 'grad-sunset',
    nameVi: 'Hoàng hôn',
    nameEn: 'Sunset',
    group: 'gradient',
    usesColor: false,
    pad: 0.06,
    fill: { kind: 'linear', angle: 135, stops: [[0, '#ff4d4d'], [0.5, '#f97316'], [1, '#ec4899']] },
  },
  {
    id: 'grad-ocean',
    nameVi: 'Biển sâu',
    nameEn: 'Ocean',
    group: 'gradient',
    usesColor: false,
    pad: 0.06,
    fill: { kind: 'linear', angle: 135, stops: [[0, '#22d3ee'], [0.5, '#2563eb'], [1, '#1e3a8a']] },
  },
  {
    id: 'grad-pastel',
    nameVi: 'Kẹo pastel',
    nameEn: 'Pastel',
    group: 'gradient',
    usesColor: false,
    pad: 0.06,
    fill: { kind: 'linear', angle: 45, stops: [[0, '#f9a8d4'], [0.5, '#a5b4fc'], [1, '#6ee7b7']] },
  },
  {
    id: 'grad-rainbow',
    nameVi: 'Cầu vồng',
    nameEn: 'Rainbow',
    group: 'gradient',
    usesColor: false,
    pad: 0.06,
    fill: {
      kind: 'linear',
      angle: 0,
      stops: [
        [0, '#ef4444'],
        [0.2, '#f97316'],
        [0.4, '#facc15'],
        [0.6, '#22c55e'],
        [0.8, '#3b82f6'],
        [1, '#a855f7'],
      ],
    },
  },
  {
    id: 'grad-aurora',
    nameVi: 'Cực quang',
    nameEn: 'Aurora',
    group: 'gradient',
    usesColor: false,
    pad: 0.06,
    fill: { kind: 'linear', angle: 120, stops: [[0, '#34d399'], [0.48, '#06b6d4'], [1, '#8b5cf6']] },
  },
  {
    id: 'grad-sakura',
    nameVi: 'Anh đào',
    nameEn: 'Sakura',
    group: 'gradient',
    usesColor: false,
    pad: 0.06,
    fill: { kind: 'linear', angle: 90, stops: [[0, '#fbcfe8'], [0.55, '#f472b6'], [1, '#e11d48']] },
  },
  {
    id: 'grad-lava',
    nameVi: 'Dung nham',
    nameEn: 'Lava',
    group: 'gradient',
    usesColor: false,
    pad: 0.06,
    fill: { kind: 'linear', angle: 90, stops: [[0, '#fde047'], [0.45, '#f97316'], [1, '#991b1b']] },
  },
  {
    id: 'grad-forest',
    nameVi: 'Rừng xanh',
    nameEn: 'Forest',
    group: 'gradient',
    usesColor: false,
    pad: 0.06,
    fill: { kind: 'linear', angle: 135, stops: [[0, '#bef264'], [0.5, '#10b981'], [1, '#064e3b']] },
  },
  {
    id: 'grad-hue',
    nameVi: 'Tím Huế',
    nameEn: 'Hue Purple',
    group: 'gradient',
    usesColor: false,
    pad: 0.06,
    fill: { kind: 'linear', angle: 135, stops: [[0, '#f472b6'], [0.5, '#9333ea'], [1, '#3b0764']] },
  },
  {
    id: 'grad-citrus',
    nameVi: 'Cam chanh',
    nameEn: 'Citrus',
    group: 'gradient',
    usesColor: false,
    pad: 0.06,
    fill: { kind: 'linear', angle: 45, stops: [[0, '#fef08a'], [0.5, '#fb923c'], [1, '#ea580c']] },
  },
  {
    id: 'grad-midnight',
    nameVi: 'Đêm sao',
    nameEn: 'Midnight',
    group: 'gradient',
    usesColor: false,
    pad: 0.06,
    fill: { kind: 'linear', angle: 90, stops: [[0, '#38bdf8'], [0.5, '#4338ca'], [1, '#0f172a']] },
  },
  {
    id: 'grad-tropical',
    nameVi: 'Nhiệt đới',
    nameEn: 'Tropical',
    group: 'gradient',
    usesColor: false,
    pad: 0.06,
    fill: { kind: 'linear', angle: 25, stops: [[0, '#facc15'], [0.5, '#22c55e'], [1, '#0ea5e9']] },
  },
  {
    id: 'grad-berry',
    nameVi: 'Dâu tằm',
    nameEn: 'Berry',
    group: 'gradient',
    usesColor: false,
    pad: 0.06,
    fill: { kind: 'linear', angle: 135, stops: [[0, '#fb7185'], [0.5, '#be185d'], [1, '#4c1d95']] },
  },
  {
    id: 'grad-tone',
    nameVi: 'Chuyển sắc',
    nameEn: 'Tone Shift',
    group: 'gradient',
    usesColor: true,
    pad: 0.06,
    fill: { kind: 'linear', angle: 90, stops: [[0, '@bright'], [0.52, '@'], [1, '@dark']] },
  },

  // ---------- 2. TỪNG CHỮ MỘT MÀU (10) ----------
  {
    id: 'pl-rainbow',
    nameVi: 'Cầu vồng',
    nameEn: 'Rainbow',
    group: 'per-letter',
    usesColor: false,
    pad: 0.06,
    fill: { kind: 'per-letter', palette: ['#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6', '#a855f7'] },
  },
  {
    id: 'pl-pastel',
    nameVi: 'Pastel',
    nameEn: 'Pastel',
    group: 'per-letter',
    usesColor: false,
    pad: 0.06,
    fill: { kind: 'per-letter', palette: ['#f472b6', '#fb923c', '#facc15', '#34d399', '#60a5fa', '#c084fc'] },
  },
  {
    id: 'pl-pop',
    nameVi: 'Pop Art',
    nameEn: 'Pop Art',
    group: 'per-letter',
    usesColor: false,
    pad: 0.14,
    underlays: [{ kind: 'strokes', layers: [{ color: '#111827', width: 0.09, dx: 0.03, dy: 0.03 }] }],
    fill: { kind: 'per-letter', palette: ['#ff0054', '#ffbe0b', '#3a86ff', '#06d6a0', '#8338ec'] },
  },
  {
    id: 'pl-neon',
    nameVi: 'Neon màu',
    nameEn: 'Neon Pop',
    group: 'per-letter',
    usesColor: false,
    pad: 0.22,
    underlays: [{ kind: 'glow', color: '#0f172a', blur: 0.16, alpha: 0.65, passes: 2 }],
    fill: { kind: 'per-letter', palette: ['#ff2a85', '#00f0ff', '#ffdd00', '#39ff14', '#c084fc'] },
  },
  {
    id: 'pl-tropical',
    nameVi: 'Biển hè',
    nameEn: 'Tropical',
    group: 'per-letter',
    usesColor: false,
    pad: 0.06,
    fill: { kind: 'per-letter', palette: ['#ff6b6b', '#ffd93d', '#6bcb77', '#4d96ff', '#ff922b'] },
  },
  {
    id: 'pl-candy',
    nameVi: 'Kẹo ngọt',
    nameEn: 'Candy',
    group: 'per-letter',
    usesColor: false,
    pad: 0.14,
    underlays: [{ kind: 'strokes', layers: [{ color: '#ffffff', width: 0.1 }] }],
    fill: { kind: 'per-letter', palette: ['#ff70a6', '#ff9770', '#ffd670', '#70d6ff', '#c77dff'] },
  },
  {
    id: 'pl-vintage',
    nameVi: 'Cổ điển',
    nameEn: 'Vintage',
    group: 'per-letter',
    usesColor: false,
    pad: 0.06,
    fill: { kind: 'per-letter', palette: ['#d62828', '#f77f00', '#eab308', '#2a9d8f', '#264653'] },
  },
  {
    id: 'pl-duo',
    nameVi: 'Xen kẽ',
    nameEn: 'Alternating',
    group: 'per-letter',
    usesColor: true,
    pad: 0.06,
    fill: { kind: 'per-letter', palette: ['@', '@comp'] },
  },
  {
    id: 'pl-hue-wave',
    nameVi: 'Loang sắc',
    nameEn: 'Hue Wave',
    group: 'per-letter',
    usesColor: true,
    pad: 0.06,
    fill: { kind: 'per-letter', palette: ['@', '@shift1', '@light', '@shift2'] },
  },
  {
    id: 'pl-comic',
    nameVi: 'Truyện tranh',
    nameEn: 'Comic',
    group: 'per-letter',
    usesColor: false,
    pad: 0.16,
    underlays: [
      { kind: 'strokes', layers: [{ color: '#111827', width: 0.12 }, { color: '#ffffff', width: 0.18 }] },
    ],
    fill: { kind: 'per-letter', palette: ['#ef4444', '#facc15', '#2563eb', '#22c55e'] },
  },

  // ---------- 3. KIM LOẠI (10) ----------
  {
    id: 'met-gold',
    nameVi: 'Vàng 24K',
    nameEn: '24K Gold',
    group: 'metallic',
    usesColor: false,
    pad: 0.14,
    underlays: [
      { kind: 'shadow', color: '#451a03', blur: 0.08, dx: 0.025, dy: 0.04, alpha: 0.55 },
      { kind: 'strokes', layers: [{ color: '#78350f', width: 0.04 }] },
    ],
    fill: {
      kind: 'linear',
      angle: 90,
      stops: [[0, '#fef9c3'], [0.22, '#facc15'], [0.48, '#a16207'], [0.65, '#fef08a'], [0.85, '#ca8a04'], [1, '#713f12']],
    },
    overlays: [
      { kind: 'bevel', topColor: '#ffffff', bottomColor: '#451a03', size: 0.03, alpha: 0.55 },
      { kind: 'sheen', angle: 28, color: '#ffffff', alpha: 0.45, pos: 0.36, band: 0.18 },
    ],
  },
  {
    id: 'met-rosegold',
    nameVi: 'Vàng hồng',
    nameEn: 'Rose Gold',
    group: 'metallic',
    usesColor: false,
    pad: 0.12,
    underlays: [{ kind: 'shadow', color: '#4c0519', blur: 0.07, dx: 0.02, dy: 0.035, alpha: 0.45 }],
    fill: {
      kind: 'linear',
      angle: 90,
      stops: [[0, '#ffe4e6'], [0.25, '#fda4af'], [0.5, '#9f1239'], [0.7, '#fecdd3'], [1, '#881337']],
    },
    overlays: [
      { kind: 'bevel', topColor: '#fff1f2', bottomColor: '#4c0519', size: 0.028, alpha: 0.5 },
      { kind: 'sheen', angle: 32, color: '#ffffff', alpha: 0.42, pos: 0.42, band: 0.16 },
    ],
  },
  {
    id: 'met-silver',
    nameVi: 'Bạc sáng',
    nameEn: 'Silver',
    group: 'metallic',
    usesColor: false,
    pad: 0.14,
    underlays: [
      { kind: 'shadow', color: '#0f172a', blur: 0.08, dx: 0.025, dy: 0.04, alpha: 0.5 },
      { kind: 'strokes', layers: [{ color: '#475569', width: 0.035 }] },
    ],
    fill: {
      kind: 'linear',
      angle: 90,
      stops: [[0, '#ffffff'], [0.26, '#cbd5e1'], [0.5, '#475569'], [0.68, '#f8fafc'], [0.88, '#94a3b8'], [1, '#334155']],
    },
    overlays: [
      { kind: 'bevel', topColor: '#ffffff', bottomColor: '#1e293b', size: 0.028, alpha: 0.55 },
      { kind: 'sheen', angle: 24, color: '#ffffff', alpha: 0.5, pos: 0.34, band: 0.15 },
    ],
  },
  {
    id: 'met-bronze',
    nameVi: 'Đồng cổ',
    nameEn: 'Bronze',
    group: 'metallic',
    usesColor: false,
    pad: 0.12,
    underlays: [{ kind: 'shadow', color: '#291509', blur: 0.08, dx: 0.025, dy: 0.04, alpha: 0.55 }],
    fill: {
      kind: 'linear',
      angle: 90,
      stops: [[0, '#fed7aa'], [0.26, '#d97706'], [0.52, '#7c2d12'], [0.74, '#f59e0b'], [1, '#431407']],
    },
    overlays: [{ kind: 'bevel', topColor: '#ffedd5', bottomColor: '#291509', size: 0.03, alpha: 0.55 }],
  },
  {
    id: 'met-chrome',
    nameVi: 'Chrome 80s',
    nameEn: '80s Chrome',
    group: 'metallic',
    usesColor: false,
    pad: 0.16,
    underlays: [
      { kind: 'strokes', layers: [{ color: '#f8fafc', width: 0.04 }, { color: '#1e293b', width: 0.08 }] },
      { kind: 'shadow', color: '#0f172a', blur: 0.1, dx: 0.03, dy: 0.045, alpha: 0.55 },
    ],
    fill: { kind: 'solid', color: '#94a3b8' },
    overlays: [
      { kind: 'horizon', sky: ['#0f172a', '#38bdf8', '#f8fafc'], ground: ['#3b0764', '#db2777', '#fde047'], split: 0.52, lineColor: '#ffffff' },
      { kind: 'sheen', angle: 25, color: '#ffffff', alpha: 0.36, pos: 0.28, band: 0.14 },
    ],
  },
  {
    id: 'met-holo',
    nameVi: 'Hologram bạc',
    nameEn: 'Holo Foil',
    group: 'metallic',
    usesColor: false,
    pad: 0.12,
    underlays: [{ kind: 'shadow', color: '#312e81', blur: 0.08, dx: 0.02, dy: 0.035, alpha: 0.4 }],
    fill: {
      kind: 'linear',
      angle: 135,
      stops: [[0, '#e2e8f0'], [0.25, '#a5f3fc'], [0.5, '#f5d0fe'], [0.75, '#fef08a'], [1, '#cbd5e1']],
    },
    overlays: [
      { kind: 'holo', seed: 306, alpha: 0.65 },
      { kind: 'bevel', topColor: '#ffffff', bottomColor: '#4338ca', size: 0.025, alpha: 0.4 },
    ],
  },
  {
    id: 'met-titanium',
    nameVi: 'Titan tối',
    nameEn: 'Titanium',
    group: 'metallic',
    usesColor: false,
    pad: 0.12,
    underlays: [{ kind: 'strokes', layers: [{ color: '#94a3b8', width: 0.03 }] }],
    fill: {
      kind: 'linear',
      angle: 90,
      stops: [[0, '#94a3b8'], [0.25, '#334155'], [0.48, '#0f172a'], [0.65, '#cbd5e1'], [1, '#020617']],
    },
    overlays: [{ kind: 'sheen', angle: 22, color: '#e2e8f0', alpha: 0.42, pos: 0.5, band: 0.14 }],
  },
  {
    id: 'met-emerald',
    nameVi: 'Ngọc lục',
    nameEn: 'Emerald Metal',
    group: 'metallic',
    usesColor: false,
    pad: 0.12,
    underlays: [{ kind: 'shadow', color: '#022c22', blur: 0.08, dx: 0.02, dy: 0.035, alpha: 0.5 }],
    fill: {
      kind: 'linear',
      angle: 90,
      stops: [[0, '#d1fae5'], [0.28, '#10b981'], [0.52, '#064e3b'], [0.72, '#6ee7b7'], [1, '#022c22']],
    },
    overlays: [{ kind: 'sheen', angle: 30, color: '#ffffff', alpha: 0.4, pos: 0.35, band: 0.15 }],
  },
  {
    id: 'met-ruby',
    nameVi: 'Hồng ngọc',
    nameEn: 'Ruby Metal',
    group: 'metallic',
    usesColor: false,
    pad: 0.12,
    underlays: [{ kind: 'shadow', color: '#450a0a', blur: 0.08, dx: 0.02, dy: 0.035, alpha: 0.5 }],
    fill: {
      kind: 'linear',
      angle: 90,
      stops: [[0, '#fecdd3'], [0.28, '#e11d48'], [0.52, '#7f1d1d'], [0.72, '#fb7185'], [1, '#450a0a']],
    },
    overlays: [{ kind: 'sheen', angle: 30, color: '#ffffff', alpha: 0.4, pos: 0.4, band: 0.15 }],
  },
  {
    id: 'met-tinted',
    nameVi: 'Ánh kim màu',
    nameEn: 'Tinted Metal',
    group: 'metallic',
    usesColor: true,
    pad: 0.14,
    underlays: [{ kind: 'shadow', color: '@deep', blur: 0.08, dx: 0.025, dy: 0.04, alpha: 0.5 }],
    fill: {
      kind: 'linear',
      angle: 90,
      stops: [[0, '@bright'], [0.28, '@'], [0.5, '@deep'], [0.68, '@light'], [1, '@dark']],
    },
    overlays: [
      { kind: 'bevel', topColor: '#ffffff', bottomColor: '@deep', size: 0.028, alpha: 0.45 },
      { kind: 'sheen', angle: 28, color: '#ffffff', alpha: 0.45, pos: 0.36, band: 0.16 },
    ],
  },

  // ---------- 4. NEON PHÁT SÁNG (10) ----------
  {
    id: 'neon-pink',
    nameVi: 'Neon hồng',
    nameEn: 'Pink Neon',
    group: 'neon',
    usesColor: false,
    pad: 0.42,
    underlays: [
      { kind: 'glow', color: '#ff1a75', blur: 0.34, alpha: 0.95, passes: 3, spread: 0.06 },
      { kind: 'glow', color: '#ff70b8', blur: 0.12, alpha: 0.95, passes: 2 },
    ],
    fill: { kind: 'solid', color: '#ff4da6' },
    overlays: [{ kind: 'inner-core', color: '#fff0f7', width: 0.04, blur: 0.05, alpha: 0.95 }],
  },
  {
    id: 'neon-cyan',
    nameVi: 'Neon xanh',
    nameEn: 'Cyan Neon',
    group: 'neon',
    usesColor: false,
    pad: 0.42,
    underlays: [
      { kind: 'glow', color: '#00d9ff', blur: 0.34, alpha: 0.95, passes: 3, spread: 0.06 },
      { kind: 'glow', color: '#67e8f9', blur: 0.12, alpha: 0.95, passes: 2 },
    ],
    fill: { kind: 'solid', color: '#06b6d4' },
    overlays: [{ kind: 'inner-core', color: '#ecfeff', width: 0.04, blur: 0.05, alpha: 0.95 }],
  },
  {
    id: 'neon-gold',
    nameVi: 'Neon vàng',
    nameEn: 'Gold Neon',
    group: 'neon',
    usesColor: false,
    pad: 0.42,
    underlays: [
      { kind: 'glow', color: '#f59e0b', blur: 0.34, alpha: 0.95, passes: 3, spread: 0.06 },
      { kind: 'glow', color: '#fde047', blur: 0.12, alpha: 0.95, passes: 2 },
    ],
    fill: { kind: 'solid', color: '#facc15' },
    overlays: [{ kind: 'inner-core', color: '#fefce8', width: 0.04, blur: 0.05, alpha: 0.95 }],
  },
  {
    id: 'neon-red',
    nameVi: 'Neon đỏ',
    nameEn: 'Red Neon',
    group: 'neon',
    usesColor: false,
    pad: 0.42,
    underlays: [
      { kind: 'glow', color: '#ff1122', blur: 0.34, alpha: 0.95, passes: 3, spread: 0.06 },
      { kind: 'glow', color: '#ff6b6b', blur: 0.12, alpha: 0.95, passes: 2 },
    ],
    fill: { kind: 'solid', color: '#ef4444' },
    overlays: [{ kind: 'inner-core', color: '#fff1f2', width: 0.04, blur: 0.05, alpha: 0.92 }],
  },
  {
    id: 'neon-purple',
    nameVi: 'Neon tím',
    nameEn: 'Purple Neon',
    group: 'neon',
    usesColor: false,
    pad: 0.42,
    underlays: [
      { kind: 'glow', color: '#9333ea', blur: 0.34, alpha: 0.95, passes: 3, spread: 0.06 },
      { kind: 'glow', color: '#d8b4fe', blur: 0.12, alpha: 0.95, passes: 2 },
    ],
    fill: { kind: 'solid', color: '#a855f7' },
    overlays: [{ kind: 'inner-core', color: '#faf5ff', width: 0.04, blur: 0.05, alpha: 0.95 }],
  },
  {
    id: 'neon-lime',
    nameVi: 'Neon lá',
    nameEn: 'Lime Neon',
    group: 'neon',
    usesColor: false,
    pad: 0.42,
    underlays: [
      { kind: 'glow', color: '#22c55e', blur: 0.34, alpha: 0.95, passes: 3, spread: 0.06 },
      { kind: 'glow', color: '#86efac', blur: 0.12, alpha: 0.95, passes: 2 },
    ],
    fill: { kind: 'solid', color: '#4ade80' },
    overlays: [{ kind: 'inner-core', color: '#f0fdf4', width: 0.04, blur: 0.05, alpha: 0.95 }],
  },
  {
    id: 'neon-orange',
    nameVi: 'Neon cam',
    nameEn: 'Orange Neon',
    group: 'neon',
    usesColor: false,
    pad: 0.42,
    underlays: [
      { kind: 'glow', color: '#ea580c', blur: 0.34, alpha: 0.95, passes: 3, spread: 0.06 },
      { kind: 'glow', color: '#fdba74', blur: 0.12, alpha: 0.95, passes: 2 },
    ],
    fill: { kind: 'solid', color: '#fb923c' },
    overlays: [{ kind: 'inner-core', color: '#fff7ed', width: 0.04, blur: 0.05, alpha: 0.95 }],
  },
  {
    id: 'neon-custom',
    nameVi: 'Neon tự chọn',
    nameEn: 'Custom Neon',
    group: 'neon',
    usesColor: true,
    pad: 0.42,
    underlays: [
      { kind: 'glow', color: '@', blur: 0.34, alpha: 0.95, passes: 3, spread: 0.06 },
      { kind: 'glow', color: '@light', blur: 0.12, alpha: 0.95, passes: 2 },
    ],
    fill: { kind: 'solid', color: '@' },
    overlays: [{ kind: 'inner-core', color: '#ffffff', width: 0.04, blur: 0.05, alpha: 0.92 }],
  },
  {
    id: 'neon-dual',
    nameVi: 'Neon đôi',
    nameEn: 'Dual Neon',
    group: 'neon',
    usesColor: false,
    pad: 0.44,
    underlays: [
      { kind: 'glow', color: '#ff2a85', blur: 0.32, alpha: 0.9, passes: 2, dx: -0.04, dy: -0.02 },
      { kind: 'glow', color: '#00f0ff', blur: 0.32, alpha: 0.9, passes: 2, dx: 0.04, dy: 0.02 },
    ],
    fill: { kind: 'linear', angle: 30, stops: [[0, '#ff4da6'], [0.5, '#f8fafc'], [1, '#22d3ee']] },
    overlays: [{ kind: 'inner-core', color: '#ffffff', width: 0.035, blur: 0.04, alpha: 0.85 }],
  },
  {
    id: 'neon-tube',
    nameVi: 'Ống đèn',
    nameEn: 'Tube Sign',
    group: 'neon',
    usesColor: true,
    pad: 0.42,
    underlays: [
      { kind: 'glow', color: '@', blur: 0.34, alpha: 0.95, passes: 3, spread: 0.08 },
      { kind: 'strokes', layers: [{ color: '@', width: 0.09 }] },
    ],
    fill: { kind: 'hollow', strokeColor: '#ffffff', strokeWidth: 0.038, innerColor: '@', innerAlpha: 0.16 },
  },

  // ---------- 5. MỜ NHÒE (10) ----------
  {
    id: 'blur-soft-glow',
    nameVi: 'Glow mềm',
    nameEn: 'Soft Glow',
    group: 'blur',
    usesColor: true,
    pad: 0.38,
    underlays: [
      { kind: 'glow', color: '@light', blur: 0.32, alpha: 0.85, passes: 2 },
      { kind: 'glow', color: '@', blur: 0.14, alpha: 0.7, passes: 1 },
    ],
    fill: { kind: 'solid', color: '@' },
  },
  {
    id: 'blur-mist',
    nameVi: 'Sương mờ',
    nameEn: 'Misty Fog',
    group: 'blur',
    usesColor: true,
    pad: 0.34,
    underlays: [{ kind: 'glow', color: '@', blur: 0.24, alpha: 0.75, passes: 2 }],
    fill: { kind: 'soft-fill', color: '@', blur: 0.1, coreAlpha: 0.52 },
  },
  {
    id: 'blur-speed',
    nameVi: 'Vệt tốc độ',
    nameEn: 'Motion Blur',
    group: 'blur',
    usesColor: true,
    pad: 0.42,
    underlays: [{ kind: 'motion', color: '@', dx: -0.055, dy: 0, count: 6, blur: 0.08, alpha: 0.58 }],
    fill: { kind: 'solid', color: '@' },
  },
  {
    id: 'blur-rise',
    nameVi: 'Bay lên',
    nameEn: 'Vertical Trail',
    group: 'blur',
    usesColor: true,
    pad: 0.42,
    underlays: [{ kind: 'motion', color: '@light', dx: 0, dy: 0.05, count: 6, blur: 0.09, alpha: 0.55 }],
    fill: { kind: 'solid', color: '@' },
  },
  {
    id: 'blur-drop',
    nameVi: 'Bóng nhòe',
    nameEn: 'Soft Drop',
    group: 'blur',
    usesColor: true,
    pad: 0.32,
    underlays: [
      { kind: 'shadow', color: '#000000', blur: 0.2, dx: 0.06, dy: 0.09, alpha: 0.58 },
      { kind: 'shadow', color: '#000000', blur: 0.08, dx: 0.03, dy: 0.045, alpha: 0.38 },
    ],
    fill: { kind: 'solid', color: '@' },
  },
  {
    id: 'blur-aura',
    nameVi: 'Hào quang',
    nameEn: 'Aura',
    group: 'blur',
    usesColor: true,
    pad: 0.4,
    underlays: [
      { kind: 'glow', color: '@contrast', blur: 0.28, alpha: 0.9, passes: 3, spread: 0.05 },
      { kind: 'glow', color: '@shift1', blur: 0.16, alpha: 0.7, passes: 1 },
    ],
    fill: { kind: 'solid', color: '@' },
  },
  {
    id: 'blur-dream',
    nameVi: 'Mơ màng',
    nameEn: 'Dreamy Haze',
    group: 'blur',
    usesColor: false,
    pad: 0.36,
    underlays: [
      { kind: 'glow', color: '#f472b6', blur: 0.26, alpha: 0.85, passes: 2, dx: -0.025, dy: 0 },
      { kind: 'glow', color: '#818cf8', blur: 0.26, alpha: 0.85, passes: 2, dx: 0.025, dy: 0 },
    ],
    fill: {
      kind: 'soft-fill',
      color: '#fbcfe8',
      blur: 0.07,
      coreAlpha: 0.8,
      stops: [[0, '#fbcfe8'], [0.5, '#e9d5ff'], [1, '#bae6fd']],
    },
  },
  {
    id: 'blur-smoke',
    nameVi: 'Khói tím',
    nameEn: 'Purple Smoke',
    group: 'blur',
    usesColor: false,
    pad: 0.4,
    underlays: [
      { kind: 'glow', color: '#581c87', blur: 0.32, alpha: 0.9, passes: 3, dy: -0.04 },
      { kind: 'glow', color: '#c084fc', blur: 0.14, alpha: 0.75, passes: 1, dy: -0.02 },
    ],
    fill: { kind: 'linear', angle: 90, stops: [[0, '#faf5ff'], [0.6, '#d8b4fe'], [1, '#7e22ce']] },
  },
  {
    id: 'blur-moon',
    nameVi: 'Ánh trăng',
    nameEn: 'Moonlight',
    group: 'blur',
    usesColor: false,
    pad: 0.4,
    underlays: [
      { kind: 'glow', color: '#93c5fd', blur: 0.34, alpha: 0.9, passes: 3 },
      { kind: 'glow', color: '#ffffff', blur: 0.12, alpha: 0.9, passes: 2 },
    ],
    fill: { kind: 'linear', angle: 90, stops: [[0, '#ffffff'], [0.6, '#e0f2fe'], [1, '#bae6fd']] },
  },
  {
    id: 'blur-sun',
    nameVi: 'Nắng ấm',
    nameEn: 'Sunbeam',
    group: 'blur',
    usesColor: false,
    pad: 0.4,
    underlays: [
      { kind: 'glow', color: '#f97316', blur: 0.34, alpha: 0.9, passes: 3 },
      { kind: 'glow', color: '#fde047', blur: 0.14, alpha: 0.9, passes: 2 },
    ],
    fill: { kind: 'linear', angle: 90, stops: [[0, '#fef9c3'], [0.5, '#facc15'], [1, '#f97316']] },
  },

  // ---------- 6. SCI-FI (10) ----------
  {
    id: 'sf-glitch',
    nameVi: 'Glitch RGB',
    nameEn: 'RGB Glitch',
    group: 'scifi',
    usesColor: false,
    pad: 0.24,
    underlays: [
      {
        kind: 'echo',
        layers: [
          { color: '#00f0ff', dx: -0.055, dy: -0.015, alpha: 0.9 },
          { color: '#ff0055', dx: 0.055, dy: 0.015, alpha: 0.9 },
        ],
      },
    ],
    fill: { kind: 'solid', color: '#ffffff' },
    overlays: [{ kind: 'scanlines', color: '#0f172a', pitch: 0.075, thickness: 0.025, alpha: 0.52, glitchSeed: 601 }],
  },
  {
    id: 'sf-holo',
    nameVi: 'Hologram',
    nameEn: 'Hologram',
    group: 'scifi',
    usesColor: false,
    pad: 0.3,
    underlays: [
      { kind: 'glow', color: '#00f0ff', blur: 0.24, alpha: 0.85, passes: 2 },
      { kind: 'echo', layers: [{ color: '#38bdf8', dx: 0, dy: -0.035, alpha: 0.35 }] },
    ],
    fill: { kind: 'linear', angle: 90, stops: [[0, '#e0f2fe'], [0.5, '#22d3ee'], [1, '#0284c7']], alpha: 0.9 },
    overlays: [
      { kind: 'scanlines', color: '#082f49', pitch: 0.065, thickness: 0.024, alpha: 0.55 },
      { kind: 'sheen', angle: 15, color: '#ffffff', alpha: 0.45, pos: 0.45, band: 0.16 },
    ],
  },
  {
    id: 'sf-cyber',
    nameVi: 'Cyberpunk',
    nameEn: 'Cyberpunk',
    group: 'scifi',
    usesColor: false,
    pad: 0.26,
    underlays: [
      { kind: 'glow', color: '#ec4899', blur: 0.2, alpha: 0.8, passes: 2, dx: 0.04, dy: 0.04 },
      {
        kind: 'echo',
        layers: [
          { color: '#ec4899', dx: 0.055, dy: 0.045, alpha: 0.95 },
          { color: '#06b6d4', dx: -0.035, dy: -0.02, alpha: 0.9 },
        ],
      },
    ],
    fill: { kind: 'linear', angle: 90, stops: [[0, '#fef08a'], [0.6, '#facc15'], [1, '#eab308']] },
    overlays: [{ kind: 'scanlines', color: '#713f12', pitch: 0.09, thickness: 0.02, alpha: 0.28, glitchSeed: 603 }],
  },
  {
    id: 'sf-matrix',
    nameVi: 'Ma trận',
    nameEn: 'Matrix',
    group: 'scifi',
    usesColor: false,
    pad: 0.3,
    underlays: [
      { kind: 'glow', color: '#22c55e', blur: 0.24, alpha: 0.85, passes: 2 },
      { kind: 'strokes', layers: [{ color: '#052e16', width: 0.04 }] },
    ],
    fill: { kind: 'linear', angle: 90, stops: [[0, '#052e16'], [0.5, '#14532d'], [1, '#052e16']] },
    overlays: [{ kind: 'matrix', color: '#4ade80', seed: 604, alpha: 0.95 }],
  },
  {
    id: 'sf-laser',
    nameVi: 'Tia laser',
    nameEn: 'Red Laser',
    group: 'scifi',
    usesColor: false,
    pad: 0.36,
    underlays: [
      { kind: 'glow', color: '#ff0033', blur: 0.3, alpha: 0.95, passes: 3, spread: 0.04 },
      { kind: 'motion', color: '#ff0033', dx: 0.04, dy: 0, count: 4, blur: 0.06, alpha: 0.45 },
    ],
    fill: { kind: 'linear', angle: 90, stops: [[0, '#ff1a40'], [0.5, '#ffffff'], [1, '#ff1a40']] },
    overlays: [{ kind: 'scanlines', color: '#ffffff', pitch: 0.14, thickness: 0.025, alpha: 0.4 }],
  },
  {
    id: 'sf-plasma',
    nameVi: 'Plasma',
    nameEn: 'Plasma',
    group: 'scifi',
    usesColor: false,
    pad: 0.36,
    underlays: [
      { kind: 'glow', color: '#7c3aed', blur: 0.32, alpha: 0.95, passes: 3 },
      { kind: 'glow', color: '#38bdf8', blur: 0.14, alpha: 0.9, passes: 2 },
    ],
    fill: { kind: 'radial', stops: [[0, '#ffffff'], [0.35, '#e879f9'], [0.7, '#6366f1'], [1, '#1e1b4b']] },
  },
  {
    id: 'sf-radar',
    nameVi: 'Radar',
    nameEn: 'Radar',
    group: 'scifi',
    usesColor: false,
    pad: 0.26,
    underlays: [{ kind: 'glow', color: '#10b981', blur: 0.22, alpha: 0.85, passes: 2 }],
    fill: { kind: 'linear', angle: 0, stops: [[0, '#065f46'], [0.5, '#34d399'], [1, '#a7f3d0']] },
    overlays: [{ kind: 'scanlines', color: '#022c22', pitch: 0.065, thickness: 0.024, alpha: 0.55 }],
  },
  {
    id: 'sf-signal',
    nameVi: 'Nhiễu sóng',
    nameEn: 'Bad Signal',
    group: 'scifi',
    usesColor: true,
    pad: 0.22,
    underlays: [
      {
        kind: 'echo',
        layers: [
          { color: '@comp', dx: -0.05, dy: 0, alpha: 0.85 },
          { color: '@shift1', dx: 0.05, dy: 0.02, alpha: 0.85 },
        ],
      },
    ],
    fill: { kind: 'solid', color: '@' },
    overlays: [{ kind: 'scanlines', color: '@contrast', pitch: 0.08, thickness: 0.025, alpha: 0.45, glitchSeed: 608 }],
  },
  {
    id: 'sf-circuit',
    nameVi: 'Mạch điện',
    nameEn: 'Circuit',
    group: 'scifi',
    usesColor: false,
    pad: 0.22,
    underlays: [
      { kind: 'glow', color: '#06b6d4', blur: 0.16, alpha: 0.75, passes: 2 },
      { kind: 'strokes', layers: [{ color: '#083344', width: 0.045 }] },
    ],
    fill: { kind: 'linear', angle: 135, stops: [[0, '#0f172a'], [0.5, '#155e75'], [1, '#082f49']] },
    overlays: [{ kind: 'circuit', color: '#22d3ee', seed: 609, alpha: 0.95 }],
  },
  {
    id: 'sf-warp',
    nameVi: 'Bước nhảy',
    nameEn: 'Hyperwarp',
    group: 'scifi',
    usesColor: false,
    pad: 0.34,
    underlays: [
      {
        kind: 'echo',
        layers: [
          { color: '#1d4ed8', dx: -0.14, dy: 0.06, alpha: 0.32, blur: 0.06 },
          { color: '#3b82f6', dx: -0.09, dy: 0.04, alpha: 0.55, blur: 0.04 },
          { color: '#38bdf8', dx: -0.045, dy: 0.02, alpha: 0.8 },
        ],
      },
    ],
    fill: { kind: 'linear', angle: 90, stops: [[0, '#ffffff'], [0.55, '#bae6fd'], [1, '#38bdf8']] },
  },

  // ---------- 7. BÓNG 3D (10) ----------
  {
    id: 'd3-solid',
    nameVi: 'Khối 3D',
    nameEn: '3D Block',
    group: '3d',
    usesColor: true,
    pad: 0.24,
    underlays: [
      {
        kind: 'extrude',
        steps: 14,
        dx: 0.09,
        dy: 0.1,
        fromColor: '@deep',
        toColor: '@dark',
        shadow: { blur: 0.08, dx: 0.12, dy: 0.14, color: '#000000', alpha: 0.35 },
      },
    ],
    fill: { kind: 'solid', color: '@' },
    overlays: [{ kind: 'bevel', topColor: '#ffffff', bottomColor: '@deep', size: 0.025, alpha: 0.32 }],
  },
  {
    id: 'd3-long',
    nameVi: 'Đổ dài',
    nameEn: 'Long 3D',
    group: '3d',
    usesColor: true,
    pad: 0.34,
    underlays: [
      {
        kind: 'extrude',
        steps: 24,
        dx: 0.18,
        dy: 0.18,
        fromColor: '@deep',
        toColor: '@dark',
        shadow: { blur: 0.09, dx: 0.21, dy: 0.21, color: '#000000', alpha: 0.32 },
      },
    ],
    fill: { kind: 'solid', color: '@' },
  },
  {
    id: 'd3-gold',
    nameVi: 'Khối vàng',
    nameEn: 'Gold 3D',
    group: '3d',
    usesColor: false,
    pad: 0.24,
    underlays: [
      {
        kind: 'extrude',
        steps: 16,
        dx: 0.09,
        dy: 0.11,
        fromColor: '#451a03',
        toColor: '#b45309',
        strokeWidth: 0.025,
        shadow: { blur: 0.09, dx: 0.12, dy: 0.15, color: '#000000', alpha: 0.42 },
      },
    ],
    fill: { kind: 'linear', angle: 90, stops: [[0, '#fef9c3'], [0.45, '#facc15'], [1, '#eab308']] },
    overlays: [{ kind: 'sheen', angle: 25, color: '#ffffff', alpha: 0.42, pos: 0.35, band: 0.18 }],
  },
  {
    id: 'd3-red',
    nameVi: 'Khối đỏ',
    nameEn: 'Fire 3D',
    group: '3d',
    usesColor: false,
    pad: 0.24,
    underlays: [
      {
        kind: 'extrude',
        steps: 16,
        dx: 0.085,
        dy: 0.105,
        fromColor: '#450a0a',
        toColor: '#dc2626',
        strokeWidth: 0.03,
      },
    ],
    fill: { kind: 'linear', angle: 90, stops: [[0, '#fef08a'], [0.55, '#fb923c'], [1, '#ef4444']] },
  },
  {
    id: 'd3-cyber',
    nameVi: 'Khối cyber',
    nameEn: 'Cyber 3D',
    group: '3d',
    usesColor: false,
    pad: 0.28,
    underlays: [
      {
        kind: 'extrude',
        steps: 18,
        dx: -0.1,
        dy: 0.11,
        fromColor: '#312e81',
        toColor: '#ec4899',
        strokeWidth: 0.025,
      },
    ],
    fill: { kind: 'linear', angle: 90, stops: [[0, '#ecfeff'], [0.5, '#22d3ee'], [1, '#0284c7']] },
  },
  {
    id: 'd3-rainbow',
    nameVi: '3D cầu vồng',
    nameEn: 'Rainbow 3D',
    group: '3d',
    usesColor: false,
    pad: 0.3,
    underlays: [
      {
        kind: 'extrude',
        steps: 18,
        dx: 0.13,
        dy: 0.13,
        fromColor: '#a855f7',
        toColor: '#ef4444',
        palette: ['#a855f7', '#3b82f6', '#22c55e', '#facc15', '#f97316', '#ef4444'],
      },
      { kind: 'strokes', layers: [{ color: '#111827', width: 0.035 }] },
    ],
    fill: { kind: 'solid', color: '#ffffff' },
  },
  {
    id: 'd3-pop',
    nameVi: '3D nổi bật',
    nameEn: 'Pop 3D',
    group: '3d',
    usesColor: true,
    pad: 0.26,
    underlays: [
      {
        kind: 'extrude',
        steps: 16,
        dx: 0.1,
        dy: 0.1,
        fromColor: '@comp',
        toColor: '@comp',
        strokeWidth: 0.04,
      },
      { kind: 'strokes', layers: [{ color: '@contrast', width: 0.045 }] },
    ],
    fill: { kind: 'solid', color: '@' },
  },
  {
    id: 'd3-steel',
    nameVi: '3D thép',
    nameEn: 'Steel 3D',
    group: '3d',
    usesColor: false,
    pad: 0.24,
    underlays: [
      {
        kind: 'extrude',
        steps: 16,
        dx: 0.08,
        dy: 0.11,
        fromColor: '#020617',
        toColor: '#475569',
        shadow: { blur: 0.09, dx: 0.12, dy: 0.15, color: '#000000', alpha: 0.45 },
      },
    ],
    fill: { kind: 'linear', angle: 90, stops: [[0, '#ffffff'], [0.45, '#cbd5e1'], [1, '#64748b']] },
    overlays: [{ kind: 'bevel', topColor: '#ffffff', bottomColor: '#1e293b', size: 0.03, alpha: 0.5 }],
  },
  {
    id: 'd3-retro',
    nameVi: '3D cổ điển',
    nameEn: 'Retro 3D',
    group: '3d',
    usesColor: false,
    pad: 0.28,
    underlays: [
      {
        kind: 'extrude',
        steps: 18,
        dx: 0.12,
        dy: 0.12,
        fromColor: '#431407',
        toColor: '#c2410c',
        palette: ['#431407', '#9a3412', '#c2410c', '#ea580c'],
        strokeWidth: 0.035,
      },
      { kind: 'strokes', layers: [{ color: '#431407', width: 0.045 }] },
    ],
    fill: { kind: 'solid', color: '#fef3c7' },
  },
  {
    id: 'd3-double',
    nameVi: '3D 2 tầng',
    nameEn: 'Layered 3D',
    group: '3d',
    usesColor: true,
    pad: 0.26,
    underlays: [
      {
        kind: 'echo',
        layers: [
          { color: '@deep', dx: 0.11, dy: 0.11, alpha: 0.95 },
          { color: '@contrast', dx: 0.055, dy: 0.055, alpha: 0.95 },
        ],
      },
    ],
    fill: { kind: 'solid', color: '@' },
  },

  // ---------- 8. VIỀN NHIỀU LỚP / STICKER (10) ----------
  {
    id: 'out-sticker-w',
    nameVi: 'Sticker trắng',
    nameEn: 'White Sticker',
    group: 'outline',
    usesColor: true,
    pad: 0.28,
    underlays: [
      { kind: 'shadow', color: '#000000', blur: 0.12, dx: 0.02, dy: 0.05, alpha: 0.38 },
      { kind: 'strokes', layers: [{ color: '#ffffff', width: 0.22 }] },
    ],
    fill: { kind: 'solid', color: '@' },
  },
  {
    id: 'out-sticker-b',
    nameVi: 'Sticker đen',
    nameEn: 'Black Sticker',
    group: 'outline',
    usesColor: true,
    pad: 0.28,
    underlays: [
      { kind: 'strokes', layers: [{ color: '#111827', width: 0.22 }, { color: '#ffffff', width: 0.06 }] },
    ],
    fill: { kind: 'solid', color: '@' },
  },
  {
    id: 'out-double',
    nameVi: 'Viền 2 lớp',
    nameEn: 'Double Border',
    group: 'outline',
    usesColor: true,
    pad: 0.24,
    underlays: [
      {
        kind: 'strokes',
        layers: [
          { color: '@', width: 0.2 },
          { color: '@contrast', width: 0.1 },
        ],
      },
    ],
    fill: { kind: 'solid', color: '@' },
  },
  {
    id: 'out-varsity',
    nameVi: 'Thể thao',
    nameEn: 'Varsity',
    group: 'outline',
    usesColor: true,
    pad: 0.28,
    underlays: [
      {
        kind: 'strokes',
        layers: [
          { color: '@', width: 0.24 },
          { color: '#ffffff', width: 0.15 },
          { color: '@dark', width: 0.07 },
        ],
      },
    ],
    fill: { kind: 'solid', color: '@' },
  },
  {
    id: 'out-rainbow',
    nameVi: 'Viền cầu vồng',
    nameEn: 'Rainbow Ring',
    group: 'outline',
    usesColor: false,
    pad: 0.32,
    underlays: [
      {
        kind: 'strokes',
        layers: [
          { color: '#3b82f6', width: 0.3 },
          { color: '#facc15', width: 0.2 },
          { color: '#ef4444', width: 0.1 },
        ],
      },
    ],
    fill: { kind: 'solid', color: '#ffffff' },
  },
  {
    id: 'out-candy',
    nameVi: 'Viền kẹo',
    nameEn: 'Candy Pop',
    group: 'outline',
    usesColor: false,
    pad: 0.28,
    underlays: [
      { kind: 'shadow', color: '#0284c7', blur: 0.08, dx: 0.04, dy: 0.055, alpha: 0.45 },
      {
        kind: 'strokes',
        layers: [
          { color: '#38bdf8', width: 0.22 },
          { color: '#ffffff', width: 0.12 },
        ],
      },
    ],
    fill: { kind: 'linear', angle: 90, stops: [[0, '#f9a8d4'], [1, '#ec4899']] },
  },
  {
    id: 'out-gold',
    nameVi: 'Viền vàng',
    nameEn: 'Gold Trim',
    group: 'outline',
    usesColor: true,
    pad: 0.22,
    underlays: [
      {
        kind: 'strokes',
        layers: [
          { color: '#a16207', width: 0.18 },
          { color: '#fde047', width: 0.13 },
          { color: '#451a03', width: 0.045 },
        ],
      },
    ],
    fill: { kind: 'solid', color: '@' },
  },
  {
    id: 'out-hollow',
    nameVi: 'Chữ rỗng',
    nameEn: 'Hollow',
    group: 'outline',
    usesColor: true,
    pad: 0.12,
    fill: { kind: 'hollow', strokeColor: '@', strokeWidth: 0.075 },
  },
  {
    id: 'out-hollow2',
    nameVi: 'Rỗng 2 viền',
    nameEn: 'Double Hollow',
    group: 'outline',
    usesColor: true,
    pad: 0.22,
    underlays: [
      {
        kind: 'strokes',
        layers: [
          { color: '@', width: 0.17 },
          { color: '@contrast', width: 0.11 },
        ],
      },
    ],
    fill: { kind: 'hollow', strokeColor: '@', strokeWidth: 0.045 },
  },
  {
    id: 'out-stamp',
    nameVi: 'Tem dán',
    nameEn: 'Badge Stamp',
    group: 'outline',
    usesColor: true,
    pad: 0.28,
    underlays: [
      { kind: 'echo', layers: [{ color: '#111827', dx: 0.05, dy: 0.06, alpha: 0.85, mode: 'stroke', width: 0.2 }] },
      {
        kind: 'strokes',
        layers: [
          { color: '#111827', width: 0.22 },
          { color: '#fef3c7', width: 0.16 },
        ],
      },
    ],
    fill: { kind: 'solid', color: '@' },
  },

  // ---------- 9. RETRO (10) ----------
  {
    id: 'ret-70s',
    nameVi: 'Sọc 70s',
    nameEn: '70s Stripes',
    group: 'retro',
    usesColor: false,
    pad: 0.22,
    underlays: [
      { kind: 'echo', layers: [{ color: '#451a03', dx: 0.055, dy: 0.065, alpha: 0.92 }] },
      { kind: 'strokes', layers: [{ color: '#fef3c7', width: 0.09 }] },
    ],
    fill: { kind: 'solid', color: '#f59e0b' },
    overlays: [{ kind: 'stripes', colors: ['#dc2626', '#f97316', '#facc15', '#fef3c7', '#0d9488'], angle: 90, pitch: 0.16 }],
  },
  {
    id: 'ret-offset',
    nameVi: 'Bóng lệch',
    nameEn: 'Offset Pop',
    group: 'retro',
    usesColor: true,
    pad: 0.2,
    underlays: [
      { kind: 'echo', layers: [{ color: '@comp', dx: 0.075, dy: 0.075, alpha: 1 }] },
      { kind: 'strokes', layers: [{ color: '@contrast', width: 0.04 }] },
    ],
    fill: { kind: 'solid', color: '@' },
  },
  {
    id: 'ret-halftone',
    nameVi: 'Chấm bi',
    nameEn: 'Halftone',
    group: 'retro',
    usesColor: true,
    pad: 0.14,
    underlays: [{ kind: 'strokes', layers: [{ color: '@deep', width: 0.05 }] }],
    fill: { kind: 'solid', color: '@' },
    overlays: [{ kind: 'halftone', color: '@deep', pitch: 0.11, minR: 0.008, maxR: 0.052, alpha: 0.85, dir: 'bottom' }],
  },
  {
    id: 'ret-arcade',
    nameVi: 'Arcade 80s',
    nameEn: '80s Arcade',
    group: 'retro',
    usesColor: false,
    pad: 0.22,
    underlays: [
      { kind: 'echo', layers: [{ color: '#581c87', dx: 0.06, dy: 0.07, alpha: 0.95 }] },
      { kind: 'strokes', layers: [{ color: '#0f172a', width: 0.08 }] },
    ],
    fill: { kind: 'linear', angle: 90, stops: [[0, '#fef08a'], [0.45, '#fb923c'], [0.75, '#ef4444'], [1, '#a21caf']] },
    overlays: [{ kind: 'scanlines', color: '#000000', pitch: 0.085, thickness: 0.02, alpha: 0.24 }],
  },
  {
    id: 'ret-synth',
    nameVi: 'Synthwave',
    nameEn: 'Synthwave',
    group: 'retro',
    usesColor: false,
    pad: 0.28,
    underlays: [
      { kind: 'glow', color: '#ec4899', blur: 0.22, alpha: 0.85, passes: 2 },
      { kind: 'strokes', layers: [{ color: '#f472b6', width: 0.06 }] },
    ],
    fill: { kind: 'solid', color: '#3b0764' },
    overlays: [
      { kind: 'horizon', sky: ['#1e1b4b', '#ec4899', '#fde047'], ground: ['#090d24', '#06b6d4', '#e0f2fe'], split: 0.54, lineColor: '#ffffff' },
    ],
  },
  {
    id: 'ret-vinyl',
    nameVi: 'Đĩa than',
    nameEn: 'Vintage Cream',
    group: 'retro',
    usesColor: false,
    pad: 0.18,
    underlays: [
      { kind: 'echo', layers: [{ color: '#451a03', dx: 0.045, dy: 0.055, alpha: 0.85 }] },
      { kind: 'strokes', layers: [{ color: '#78350f', width: 0.06 }] },
    ],
    fill: { kind: 'linear', angle: 90, stops: [[0, '#fef9e7'], [1, '#f3d5a5']] },
    overlays: [{ kind: 'grain', color: '#78350f', count: 280, seed: 906, alpha: 0.34 }],
  },
  {
    id: 'ret-comic',
    nameVi: 'Báo cũ',
    nameEn: 'Comic Dots',
    group: 'retro',
    usesColor: false,
    pad: 0.22,
    underlays: [
      { kind: 'echo', layers: [{ color: '#111827', dx: 0.065, dy: 0.07, alpha: 0.95 }] },
      { kind: 'strokes', layers: [{ color: '#111827', width: 0.09 }] },
    ],
    fill: { kind: 'solid', color: '#fde047' },
    overlays: [{ kind: 'halftone', color: '#dc2626', pitch: 0.105, minR: 0.01, maxR: 0.05, alpha: 0.9, dir: 'bottom' }],
  },
  {
    id: 'ret-diner',
    nameVi: 'Quán Mỹ',
    nameEn: 'Diner Sign',
    group: 'retro',
    usesColor: false,
    pad: 0.24,
    underlays: [
      { kind: 'echo', layers: [{ color: '#0d9488', dx: 0.065, dy: 0.065, alpha: 0.95 }] },
      { kind: 'strokes', layers: [{ color: '#fef3c7', width: 0.11 }] },
    ],
    fill: { kind: 'solid', color: '#dc2626' },
    overlays: [{ kind: 'bevel', topColor: '#fecaca', bottomColor: '#7f1d1d', size: 0.025, alpha: 0.45 }],
  },
  {
    id: 'ret-groovy',
    nameVi: 'Groovy',
    nameEn: 'Groovy',
    group: 'retro',
    usesColor: false,
    pad: 0.24,
    underlays: [
      { kind: 'strokes', layers: [{ color: '#451a03', width: 0.16 }, { color: '#fef3c7', width: 0.09 }] },
    ],
    fill: { kind: 'solid', color: '#f97316' },
    overlays: [{ kind: 'stripes', colors: ['#b45309', '#f59e0b', '#fb923c', '#fde68a'], angle: 35, pitch: 0.15 }],
  },
  {
    id: 'ret-film',
    nameVi: 'Phim cũ',
    nameEn: 'Old Film',
    group: 'retro',
    usesColor: false,
    pad: 0.16,
    underlays: [{ kind: 'shadow', color: '#292524', blur: 0.06, dx: 0.035, dy: 0.04, alpha: 0.5 }],
    fill: { kind: 'linear', angle: 90, stops: [[0, '#e7e5e4'], [0.5, '#d6b892'], [1, '#78716c']] },
    overlays: [{ kind: 'grunge', color: '#292524', count: 240, seed: 910, alpha: 0.42, scratches: 14 }],
  },

  // ---------- 10. NGHỆ THUẬT (10) ----------
  {
    id: 'art-watercolor',
    nameVi: 'Màu nước',
    nameEn: 'Watercolor',
    group: 'art',
    usesColor: false,
    pad: 0.14,
    underlays: [{ kind: 'glow', color: '#f472b6', blur: 0.09, alpha: 0.35, passes: 1 }],
    fill: { kind: 'linear', angle: 30, stops: [[0, '#fbcfe8'], [0.5, '#c4b5fd'], [1, '#99f6e4']] },
    overlays: [
      { kind: 'watercolor', colors: ['#ec4899', '#8b5cf6', '#06b6d4', '#f59e0b', '#14b8a6'], blobs: 28, seed: 1001, alpha: 0.58 },
    ],
  },
  {
    id: 'art-spray',
    nameVi: 'Phun sơn',
    nameEn: 'Spray Paint',
    group: 'art',
    usesColor: true,
    pad: 0.28,
    underlays: [
      { kind: 'glow', color: '@', blur: 0.18, alpha: 0.6, passes: 1, dx: 0.02, dy: 0.03 },
      { kind: 'shadow', color: '@deep', blur: 0.09, dx: 0.03, dy: 0.06, alpha: 0.45 },
    ],
    fill: { kind: 'solid', color: '@' },
    overlays: [
      { kind: 'spray', color: '@bright', count: 380, seed: 1002, alpha: 0.55 },
      { kind: 'spray', color: '@deep', count: 240, seed: 1012, alpha: 0.42 },
    ],
  },
  {
    id: 'art-grunge',
    nameVi: 'Bụi grunge',
    nameEn: 'Grunge',
    group: 'art',
    usesColor: true,
    pad: 0.08,
    fill: { kind: 'solid', color: '@' },
    overlays: [{ kind: 'grunge', color: '@contrast', count: 340, seed: 1003, alpha: 0.58, scratches: 18 }],
  },
  {
    id: 'art-fire',
    nameVi: 'Lửa cháy',
    nameEn: 'Fire',
    group: 'art',
    usesColor: false,
    pad: 0.28,
    underlays: [
      { kind: 'glow', color: '#ea580c', blur: 0.26, alpha: 0.9, passes: 2, dy: -0.04 },
      { kind: 'glow', color: '#dc2626', blur: 0.14, alpha: 0.85, passes: 1, dy: -0.02 },
    ],
    fill: { kind: 'linear', angle: 90, stops: [[0, '#b91c1c'], [0.42, '#f97316'], [0.76, '#facc15'], [1, '#fef9c3']] },
    overlays: [{ kind: 'fire', seed: 1004 }],
  },
  {
    id: 'art-ice',
    nameVi: 'Băng giá',
    nameEn: 'Frozen Ice',
    group: 'art',
    usesColor: false,
    pad: 0.26,
    underlays: [
      { kind: 'glow', color: '#38bdf8', blur: 0.22, alpha: 0.85, passes: 2 },
      { kind: 'strokes', layers: [{ color: '#0369a1', width: 0.045 }] },
    ],
    fill: { kind: 'linear', angle: 90, stops: [[0, '#f0f9ff'], [0.45, '#7dd3fc'], [1, '#0284c7']] },
    overlays: [{ kind: 'ice', seed: 1005 }],
  },
  {
    id: 'art-stripes',
    nameVi: 'Sọc chéo',
    nameEn: 'Diagonal Stripes',
    group: 'art',
    usesColor: true,
    pad: 0.14,
    underlays: [{ kind: 'strokes', layers: [{ color: '@dark', width: 0.05 }] }],
    fill: { kind: 'solid', color: '@' },
    overlays: [{ kind: 'stripes', colors: ['@', '@bright'], angle: 45, pitch: 0.16, alpha: 0.95 }],
  },
  {
    id: 'art-checker',
    nameVi: 'Caro',
    nameEn: 'Checkerboard',
    group: 'art',
    usesColor: false,
    pad: 0.14,
    underlays: [{ kind: 'strokes', layers: [{ color: '#111827', width: 0.06 }] }],
    fill: { kind: 'solid', color: '#ffffff' },
    overlays: [{ kind: 'checker', colorA: '#111827', colorB: '#ffffff', size: 0.15, angle: 0 }],
  },
  {
    id: 'art-camo',
    nameVi: 'Rằn ri',
    nameEn: 'Camo',
    group: 'art',
    usesColor: false,
    pad: 0.14,
    underlays: [{ kind: 'strokes', layers: [{ color: '#1c1917', width: 0.05 }] }],
    fill: { kind: 'solid', color: '#4d5d3b' },
    overlays: [{ kind: 'camo', colors: ['#2f3b26', '#7a8450', '#b5a27a', '#26241f'], blobs: 26, seed: 1008 }],
  },
  {
    id: 'art-galaxy',
    nameVi: 'Ngân hà',
    nameEn: 'Galaxy',
    group: 'art',
    usesColor: false,
    pad: 0.24,
    underlays: [{ kind: 'glow', color: '#6366f1', blur: 0.22, alpha: 0.8, passes: 2 }],
    fill: { kind: 'linear', angle: 135, stops: [[0, '#0f0728'], [0.5, '#1e1b4b'], [1, '#0c1635']] },
    overlays: [{ kind: 'galaxy', nebula: ['#c026d3', '#3b82f6', '#06b6d4', '#f472b6'], stars: 64, seed: 1009 }],
  },
  {
    id: 'art-splatter',
    nameVi: 'Sơn vẩy',
    nameEn: 'Paint Splatter',
    group: 'art',
    usesColor: true,
    pad: 0.12,
    fill: { kind: 'solid', color: '@' },
    overlays: [
      { kind: 'splatter', colors: ['#ffffff', '#facc15', '#ec4899', '#22d3ee', '@comp'], drops: 42, seed: 1010, alpha: 0.9 },
    ],
  },
];

export const TEXT_EFFECTS: readonly TextEffectDef[] = Object.freeze(
  RECIPES.map((r) =>
    Object.freeze({
      id: r.id,
      nameVi: r.nameVi,
      nameEn: r.nameEn,
      group: r.group,
      usesColor: r.usesColor,
      pad: r.pad,
    }),
  ),
);

const RECIPE_BY_ID = new Map<string, EffectRecipe>(RECIPES.map((r) => [r.id, r]));
const DEF_BY_ID = new Map<string, TextEffectDef>(TEXT_EFFECTS.map((d) => [d.id, d]));

export function isTextEffectId(value: unknown): value is string {
  return typeof value === 'string' && DEF_BY_ID.has(value);
}

export function getTextEffect(id: unknown): TextEffectDef | undefined {
  if (typeof id !== 'string') return undefined;
  return DEF_BY_ID.get(id.trim());
}

// ==================== SAFARI-SAFE CANVAS RENDERING ENGINE ====================

function makeLinearGradient(
  ctx: CanvasRenderingContext2D,
  bounds: TextEffectRenderContext['bounds'],
  angleDeg: number,
  stops: readonly StopSpec[],
  baseColor: string,
): CanvasGradient {
  const cx = (bounds.minX + bounds.maxX) / 2;
  const cy = (bounds.minY + bounds.maxY) / 2;
  const w = Math.max(1, bounds.maxX - bounds.minX);
  const h = Math.max(1, bounds.maxY - bounds.minY);
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const halfLen = (Math.abs(w * cos) + Math.abs(h * sin)) / 2;
  const grad = ctx.createLinearGradient(cx - cos * halfLen, cy - sin * halfLen, cx + cos * halfLen, cy + sin * halfLen);
  for (const [pos, col] of stops) {
    grad.addColorStop(clamp01(pos), resolveColor(col, baseColor));
  }
  return grad;
}

function makeRadialGradient(
  ctx: CanvasRenderingContext2D,
  bounds: TextEffectRenderContext['bounds'],
  stops: readonly StopSpec[],
  baseColor: string,
  cxRatio = 0.5,
  cyRatio = 0.5,
): CanvasGradient {
  const w = Math.max(1, bounds.maxX - bounds.minX);
  const h = Math.max(1, bounds.maxY - bounds.minY);
  const cx = bounds.minX + w * cxRatio;
  const cy = bounds.minY + h * cyRatio;
  const radius = Math.max(1, Math.hypot(w, h) * 0.55);
  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  for (const [pos, col] of stops) {
    grad.addColorStop(clamp01(pos), resolveColor(col, baseColor));
  }
  return grad;
}

/**
 * Safari-safe blur using off-canvas shadow casting (zero `ctx.filter`).
 * Draws the caster outside the canvas to the left and compensates with `shadowOffsetX`.
 */
function drawBlurredPass(
  rc: TextEffectRenderContext,
  targetCtx: CanvasRenderingContext2D,
  color: string,
  blurPx: number,
  dxPx: number,
  dyPx: number,
  alpha: number,
  mode: TextEffectDrawMode = 'fill',
  strokePx = 0,
): void {
  if (alpha <= 0) return;
  targetCtx.save();
  if (blurPx <= 0.4) {
    targetCtx.globalAlpha *= clamp01(alpha);
    targetCtx.translate(dxPx, dyPx);
    if (mode === 'stroke' && strokePx > 0) {
      targetCtx.strokeStyle = color;
      targetCtx.lineWidth = strokePx;
      rc.draw(targetCtx, 'stroke');
    } else {
      targetCtx.fillStyle = color;
      rc.draw(targetCtx, 'fill');
    }
    targetCtx.restore();
    return;
  }

  const far = rc.scratchWidth + Math.ceil(blurPx * 3) + 128;
  targetCtx.shadowColor = toRgba(color, alpha);
  targetCtx.shadowBlur = blurPx;
  targetCtx.shadowOffsetX = far + dxPx;
  targetCtx.shadowOffsetY = dyPx;
  targetCtx.translate(-far, 0);
  if (mode === 'stroke' && strokePx > 0) {
    targetCtx.strokeStyle = '#000000';
    targetCtx.lineWidth = strokePx;
    rc.draw(targetCtx, 'stroke');
  } else {
    targetCtx.fillStyle = '#000000';
    rc.draw(targetCtx, 'fill');
  }
  targetCtx.restore();
}

function drawUnderlay(rc: TextEffectRenderContext, u: UnderlaySpec): void {
  const { ctx, fontSize, color } = rc;
  if (u.kind === 'glow') {
    const col = resolveColor(u.color, color);
    const blurPx = Math.max(1, u.blur * fontSize);
    const dx = (u.dx || 0) * fontSize;
    const dy = (u.dy || 0) * fontSize;
    const alpha = u.alpha ?? 0.9;
    const passes = Math.max(1, u.passes ?? 1);
    const spreadPx = (u.spread || 0) * fontSize;
    for (let i = 0; i < passes; i++) {
      drawBlurredPass(rc, ctx, col, blurPx, dx, dy, alpha, 'fill');
      if (spreadPx > 0 && i === 0) {
        drawBlurredPass(rc, ctx, col, blurPx, dx, dy, alpha * 0.85, 'stroke', spreadPx * 2);
      }
    }
    return;
  }

  if (u.kind === 'shadow') {
    const col = resolveColor(u.color, color);
    drawBlurredPass(rc, ctx, col, Math.max(0, u.blur * fontSize), u.dx * fontSize, u.dy * fontSize, u.alpha ?? 0.5);
    return;
  }

  if (u.kind === 'strokes') {
    const sorted = [...u.layers].sort((a, b) => b.width - a.width);
    for (const layer of sorted) {
      ctx.save();
      if (layer.alpha !== undefined) ctx.globalAlpha *= clamp01(layer.alpha);
      if (layer.dx || layer.dy) ctx.translate((layer.dx || 0) * fontSize, (layer.dy || 0) * fontSize);
      ctx.strokeStyle = resolveColor(layer.color, color);
      ctx.lineWidth = Math.max(1, layer.width * fontSize * 2);
      rc.draw(ctx, 'stroke');
      ctx.restore();
    }
    return;
  }

  if (u.kind === 'echo') {
    for (const layer of u.layers) {
      const col = resolveColor(layer.color, color);
      const dx = layer.dx * fontSize;
      const dy = layer.dy * fontSize;
      const alpha = layer.alpha ?? 0.9;
      const blurPx = (layer.blur || 0) * fontSize;
      const mode = layer.mode || 'fill';
      const strokePx = (layer.width || 0.08) * fontSize * 2;
      drawBlurredPass(rc, ctx, col, blurPx, dx, dy, alpha, mode, strokePx);
    }
    return;
  }

  if (u.kind === 'motion') {
    const col = resolveColor(u.color, color);
    const count = Math.max(2, u.count);
    for (let i = count; i >= 1; i--) {
      const t = i / count;
      const alpha = u.alpha * (1 - t * 0.72);
      const blurPx = u.blur * fontSize * (0.5 + t * 0.9);
      drawBlurredPass(rc, ctx, col, blurPx, u.dx * fontSize * i, u.dy * fontSize * i, alpha);
    }
    return;
  }

  if (u.kind === 'extrude') {
    const steps = Math.max(2, u.steps);
    if (u.shadow) {
      drawBlurredPass(
        rc,
        ctx,
        resolveColor(u.shadow.color, color),
        u.shadow.blur * fontSize,
        u.shadow.dx * fontSize,
        u.shadow.dy * fontSize,
        u.shadow.alpha ?? 0.4,
      );
    }
    const fromHex = resolveColor(u.fromColor, color);
    const toHex = resolveColor(u.toColor, color);
    const resolvedPal = u.palette ? u.palette.map((c) => resolveColor(c, color)) : null;
    const strokePx = (u.strokeWidth || 0) * fontSize * 2;

    for (let i = steps; i >= 1; i--) {
      const frac = i / steps; // 1 = furthest back, -> 0 = closest to face
      const layerColor = resolvedPal
        ? resolvedPal[Math.min(resolvedPal.length - 1, Math.floor((1 - frac) * resolvedPal.length))]
        : mixHex(toHex, fromHex, frac);
      ctx.save();
      ctx.translate(u.dx * fontSize * frac, u.dy * fontSize * frac);
      if (strokePx > 0) {
        ctx.strokeStyle = layerColor;
        ctx.lineWidth = strokePx;
        rc.draw(ctx, 'stroke');
      }
      ctx.fillStyle = layerColor;
      rc.draw(ctx, 'fill');
      ctx.restore();
    }
  }
}

function drawFillSpec(rc: TextEffectRenderContext, targetCtx: CanvasRenderingContext2D, fill: FillSpec): void {
  const { bounds, fontSize, color } = rc;
  targetCtx.save();

  if (fill.kind === 'solid') {
    if (fill.alpha !== undefined) targetCtx.globalAlpha *= clamp01(fill.alpha);
    targetCtx.fillStyle = resolveColor(fill.color, color);
    rc.draw(targetCtx, 'fill');
    targetCtx.restore();
    return;
  }

  if (fill.kind === 'linear') {
    if (fill.alpha !== undefined) targetCtx.globalAlpha *= clamp01(fill.alpha);
    targetCtx.fillStyle = makeLinearGradient(targetCtx, bounds, fill.angle, fill.stops, color);
    rc.draw(targetCtx, 'fill');
    targetCtx.restore();
    return;
  }

  if (fill.kind === 'radial') {
    if (fill.alpha !== undefined) targetCtx.globalAlpha *= clamp01(fill.alpha);
    targetCtx.fillStyle = makeRadialGradient(targetCtx, bounds, fill.stops, color, fill.cx, fill.cy);
    rc.draw(targetCtx, 'fill');
    targetCtx.restore();
    return;
  }

  if (fill.kind === 'per-letter') {
    if (fill.alpha !== undefined) targetCtx.globalAlpha *= clamp01(fill.alpha);
    const resolved = fill.palette.map((c) => resolveColor(c, color));
    const len = Math.max(1, resolved.length);
    rc.draw(targetCtx, 'fill', (idx) => resolved[idx % len]);
    targetCtx.restore();
    return;
  }

  if (fill.kind === 'hollow') {
    if (fill.innerColor && (fill.innerAlpha ?? 0) > 0) {
      targetCtx.save();
      targetCtx.globalAlpha *= clamp01(fill.innerAlpha ?? 0.15);
      targetCtx.fillStyle = resolveColor(fill.innerColor, color);
      rc.draw(targetCtx, 'fill');
      targetCtx.restore();
    }
    targetCtx.strokeStyle = resolveColor(fill.strokeColor, color);
    targetCtx.lineWidth = Math.max(1.5, fill.strokeWidth * fontSize);
    rc.draw(targetCtx, 'stroke');
    targetCtx.restore();
    return;
  }

  if (fill.kind === 'soft-fill') {
    const col = resolveColor(fill.color, color);
    drawBlurredPass(rc, targetCtx, col, Math.max(1, fill.blur * fontSize), 0, 0, 0.92);
    const coreAlpha = fill.coreAlpha ?? 0.6;
    if (coreAlpha > 0) {
      targetCtx.globalAlpha *= clamp01(coreAlpha);
      targetCtx.fillStyle = fill.stops
        ? makeLinearGradient(targetCtx, bounds, 90, fill.stops, color)
        : col;
      rc.draw(targetCtx, 'fill');
    }
    targetCtx.restore();
  }
}

function drawOverlaySpec(rc: TextEffectRenderContext, tctx: CanvasRenderingContext2D, ov: OverlaySpec): void {
  const { bounds, fontSize, color } = rc;
  const x0 = bounds.minX;
  const y0 = bounds.minY;
  const w = Math.max(1, bounds.maxX - bounds.minX);
  const h = Math.max(1, bounds.maxY - bounds.minY);

  tctx.save();
  tctx.globalCompositeOperation = 'source-atop';

  if (ov.kind === 'sheen') {
    const col = resolveColor(ov.color || '#ffffff', color);
    const pos = ov.pos ?? 0.38;
    const band = ov.band ?? 0.16;
    const stops: StopSpec[] = [
      [Math.max(0, pos - band), toRgba(col, 0)],
      [pos, toRgba(col, ov.alpha ?? 0.45)],
      [Math.min(1, pos + band), toRgba(col, 0)],
    ];
    tctx.fillStyle = makeLinearGradient(tctx, bounds, ov.angle ?? 25, stops, color);
    tctx.fillRect(x0 - fontSize, y0 - fontSize, w + fontSize * 2, h + fontSize * 2);
    tctx.restore();
    return;
  }

  if (ov.kind === 'horizon') {
    const split = clamp01(ov.split ?? 0.52);
    const splitY = y0 + h * split;
    const skyGrad = tctx.createLinearGradient(0, y0, 0, splitY);
    ov.sky.forEach((c, idx) => {
      skyGrad.addColorStop(ov.sky.length > 1 ? idx / (ov.sky.length - 1) : 0, resolveColor(c, color));
    });
    tctx.fillStyle = skyGrad;
    tctx.fillRect(x0 - fontSize, y0 - fontSize, w + fontSize * 2, splitY - y0 + fontSize);

    const gGrad = tctx.createLinearGradient(0, splitY, 0, y0 + h);
    ov.ground.forEach((c, idx) => {
      gGrad.addColorStop(ov.ground.length > 1 ? idx / (ov.ground.length - 1) : 0, resolveColor(c, color));
    });
    tctx.fillStyle = gGrad;
    tctx.fillRect(x0 - fontSize, splitY, w + fontSize * 2, y0 + h - splitY + fontSize);

    if (ov.lineColor) {
      tctx.fillStyle = resolveColor(ov.lineColor, color);
      const lh = Math.max(1.5, fontSize * 0.025);
      tctx.fillRect(x0 - fontSize, splitY - lh / 2, w + fontSize * 2, lh);
    }
    tctx.restore();
    return;
  }

  if (ov.kind === 'inner-core') {
    const col = resolveColor(ov.color, color);
    const blurPx = (ov.blur || 0.04) * fontSize;
    const alpha = ov.alpha ?? 0.92;
    drawBlurredPass(rc, tctx, col, blurPx, 0, 0, alpha * 0.58, 'fill');
    if (ov.width > 0) {
      tctx.save();
      tctx.translate(0, -fontSize * 0.012);
      tctx.strokeStyle = toRgba(col, alpha * 0.42);
      tctx.lineWidth = Math.max(1, ov.width * fontSize);
      rc.draw(tctx, 'stroke');
      tctx.restore();
    }
    tctx.restore();
    return;
  }

  if (ov.kind === 'bevel') {
    const sz = Math.max(1, ov.size * fontSize);
    const alpha = ov.alpha ?? 0.45;
    tctx.globalAlpha = clamp01(alpha);
    tctx.save();
    tctx.translate(0, sz);
    tctx.strokeStyle = resolveColor(ov.topColor, color);
    tctx.lineWidth = sz * 1.4;
    rc.draw(tctx, 'stroke');
    tctx.restore();

    tctx.save();
    tctx.translate(0, -sz);
    tctx.strokeStyle = resolveColor(ov.bottomColor, color);
    tctx.lineWidth = sz * 1.4;
    rc.draw(tctx, 'stroke');
    tctx.restore();
    tctx.restore();
    return;
  }

  if (ov.kind === 'scanlines') {
    const col = resolveColor(ov.color, color);
    const pitch = Math.max(2, ov.pitch * fontSize);
    const thick = Math.max(1, ov.thickness * fontSize);
    tctx.fillStyle = toRgba(col, ov.alpha);
    for (let y = y0 - fontSize * 0.3; y < y0 + h + fontSize * 0.3; y += pitch) {
      tctx.fillRect(x0 - fontSize * 0.5, y, w + fontSize, thick);
    }
    if (ov.glitchSeed !== undefined) {
      const rng = createRng(ov.glitchSeed);
      for (let i = 0; i < 6; i++) {
        const gy = y0 + rng() * h;
        const gh = Math.max(2, (0.02 + rng() * 0.045) * fontSize);
        tctx.fillStyle = i % 2 === 0 ? 'rgba(0,240,255,0.45)' : 'rgba(255,0,85,0.42)';
        tctx.fillRect(x0 - fontSize * 0.3, gy, w + fontSize * 0.6, gh);
      }
    }
    tctx.restore();
    return;
  }

  if (ov.kind === 'stripes') {
    const cols = ov.colors.map((c) => resolveColor(c, color));
    const pitch = Math.max(3, ov.pitch * fontSize);
    const cx = x0 + w / 2;
    const cy = y0 + h / 2;
    const span = Math.hypot(w, h) + fontSize;
    tctx.globalAlpha = clamp01(ov.alpha ?? 1);
    tctx.translate(cx, cy);
    tctx.rotate(((ov.angle - 90) * Math.PI) / 180);
    let idx = 0;
    for (let y = -span / 2; y < span / 2; y += pitch) {
      tctx.fillStyle = cols[idx % cols.length];
      tctx.fillRect(-span / 2, y, span, pitch + 0.5);
      idx++;
    }
    tctx.restore();
    return;
  }

  if (ov.kind === 'halftone') {
    const col = resolveColor(ov.color, color);
    const pitch = Math.max(3, ov.pitch * fontSize);
    const minR = ov.minR * fontSize;
    const maxR = ov.maxR * fontSize;
    tctx.fillStyle = toRgba(col, ov.alpha ?? 0.85);
    let row = 0;
    for (let y = y0 - pitch; y <= y0 + h + pitch; y += pitch) {
      const stagger = (row++ % 2) * (pitch * 0.5);
      for (let x = x0 - pitch; x <= x0 + w + pitch; x += pitch) {
        let t = 0.5;
        if (ov.dir === 'bottom') t = clamp01((y - y0) / h);
        else if (ov.dir === 'top') t = clamp01(1 - (y - y0) / h);
        else if (ov.dir === 'diag') t = clamp01(((x - x0) / w + (y - y0) / h) * 0.5);
        const r = minR + (maxR - minR) * t;
        if (r < 0.6) continue;
        tctx.beginPath();
        tctx.arc(x + stagger, y, r, 0, Math.PI * 2);
        tctx.fill();
      }
    }
    tctx.restore();
    return;
  }

  if (ov.kind === 'checker') {
    const sz = Math.max(3, ov.size * fontSize);
    const colA = resolveColor(ov.colorA, color);
    const colB = resolveColor(ov.colorB, color);
    const cx = x0 + w / 2;
    const cy = y0 + h / 2;
    const span = Math.hypot(w, h) + fontSize;
    tctx.globalAlpha = clamp01(ov.alpha ?? 1);
    tctx.translate(cx, cy);
    if (ov.angle) tctx.rotate((ov.angle * Math.PI) / 180);
    const half = Math.ceil(span / 2 / sz);
    for (let ry = -half; ry <= half; ry++) {
      for (let rx = -half; rx <= half; rx++) {
        tctx.fillStyle = (rx + ry) % 2 === 0 ? colA : colB;
        tctx.fillRect(rx * sz, ry * sz, sz + 0.5, sz + 0.5);
      }
    }
    tctx.restore();
    return;
  }

  if (ov.kind === 'watercolor') {
    const rng = createRng(ov.seed);
    const cols = ov.colors.map((c) => resolveColor(c, color));
    const alpha = ov.alpha ?? 0.55;
    for (let i = 0; i < ov.blobs; i++) {
      const bx = x0 + rng() * w;
      const by = y0 + rng() * h;
      const r = (0.28 + rng() * 0.62) * fontSize;
      const col = cols[i % cols.length];
      const g = tctx.createRadialGradient(bx, by, r * 0.1, bx, by, r);
      g.addColorStop(0, toRgba(col, alpha));
      g.addColorStop(0.68, toRgba(col, alpha * 0.65));
      g.addColorStop(1, toRgba(col, 0));
      tctx.fillStyle = g;
      tctx.beginPath();
      tctx.arc(bx, by, r, 0, Math.PI * 2);
      tctx.fill();
    }
    tctx.restore();
    return;
  }

  if (ov.kind === 'spray' || ov.kind === 'grain') {
    const rng = createRng(ov.seed);
    const col = resolveColor(ov.color, color);
    const baseAlpha = ov.alpha ?? 0.5;
    for (let i = 0; i < ov.count; i++) {
      const px = x0 + rng() * w;
      const py = y0 + rng() * h;
      const r = Math.max(0.7, (0.005 + rng() * 0.018) * fontSize);
      tctx.fillStyle = toRgba(col, baseAlpha * (0.35 + rng() * 0.65));
      tctx.beginPath();
      tctx.arc(px, py, r, 0, Math.PI * 2);
      tctx.fill();
    }
    tctx.restore();
    return;
  }

  if (ov.kind === 'grunge') {
    const rng = createRng(ov.seed);
    const col = resolveColor(ov.color, color);
    const baseAlpha = ov.alpha ?? 0.5;
    for (let i = 0; i < ov.count; i++) {
      const px = x0 + rng() * w;
      const py = y0 + rng() * h;
      const rw = Math.max(1, (0.008 + rng() * 0.032) * fontSize);
      const rh = Math.max(1, (0.006 + rng() * 0.022) * fontSize);
      tctx.fillStyle = toRgba(col, baseAlpha * (0.3 + rng() * 0.7));
      tctx.fillRect(px, py, rw, rh);
    }
    const scratches = ov.scratches ?? 12;
    tctx.strokeStyle = toRgba(col, baseAlpha * 0.7);
    for (let i = 0; i < scratches; i++) {
      const sx = x0 + rng() * w;
      const sy = y0 + rng() * h;
      const len = (0.18 + rng() * 0.65) * fontSize;
      const ang = (rng() - 0.5) * 0.8;
      tctx.lineWidth = Math.max(0.8, (0.005 + rng() * 0.012) * fontSize);
      tctx.beginPath();
      tctx.moveTo(sx, sy);
      tctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
      tctx.stroke();
    }
    tctx.restore();
    return;
  }

  if (ov.kind === 'camo') {
    const rng = createRng(ov.seed);
    const cols = ov.colors.map((c) => resolveColor(c, color));
    for (let i = 0; i < ov.blobs; i++) {
      const cx = x0 + rng() * w;
      const cy = y0 + rng() * h;
      const rx = (0.16 + rng() * 0.34) * fontSize;
      const ry = (0.1 + rng() * 0.22) * fontSize;
      const ang = rng() * Math.PI;
      tctx.save();
      tctx.translate(cx, cy);
      tctx.rotate(ang);
      tctx.fillStyle = cols[i % cols.length];
      tctx.beginPath();
      tctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      tctx.ellipse(rx * 0.55, ry * 0.25, rx * 0.55, ry * 0.65, 0.4, 0, Math.PI * 2);
      tctx.fill();
      tctx.restore();
    }
    tctx.restore();
    return;
  }

  if (ov.kind === 'galaxy') {
    const rng = createRng(ov.seed);
    const cols = ov.nebula.map((c) => resolveColor(c, color));
    for (let i = 0; i < 14; i++) {
      const nx = x0 + rng() * w;
      const ny = y0 + rng() * h;
      const nr = (0.25 + rng() * 0.55) * fontSize;
      const col = cols[i % cols.length];
      const g = tctx.createRadialGradient(nx, ny, 0, nx, ny, nr);
      g.addColorStop(0, toRgba(col, 0.52));
      g.addColorStop(0.6, toRgba(col, 0.2));
      g.addColorStop(1, toRgba(col, 0));
      tctx.fillStyle = g;
      tctx.beginPath();
      tctx.arc(nx, ny, nr, 0, Math.PI * 2);
      tctx.fill();
    }
    for (let i = 0; i < ov.stars; i++) {
      const sx = x0 + rng() * w;
      const sy = y0 + rng() * h;
      const sr = Math.max(0.9, (0.008 + rng() * 0.022) * fontSize);
      tctx.fillStyle = i % 5 === 0 ? '#bae6fd' : '#ffffff';
      tctx.beginPath();
      tctx.arc(sx, sy, sr, 0, Math.PI * 2);
      tctx.fill();
      if (i % 7 === 0) {
        tctx.strokeStyle = 'rgba(255,255,255,0.85)';
        tctx.lineWidth = Math.max(0.8, sr * 0.45);
        tctx.beginPath();
        tctx.moveTo(sx - sr * 3, sy);
        tctx.lineTo(sx + sr * 3, sy);
        tctx.moveTo(sx, sy - sr * 3);
        tctx.lineTo(sx, sy + sr * 3);
        tctx.stroke();
      }
    }
    tctx.restore();
    return;
  }

  if (ov.kind === 'fire') {
    const rng = createRng(ov.seed);
    for (let i = 0; i < 24; i++) {
      const fx = x0 + (i / 23) * w + (rng() - 0.5) * fontSize * 0.15;
      const fh = (0.35 + rng() * 0.65) * h;
      const fw = (0.08 + rng() * 0.16) * fontSize;
      const g = tctx.createLinearGradient(fx, y0 + h, fx, y0 + h - fh);
      g.addColorStop(0, 'rgba(255,253,200,0.92)');
      g.addColorStop(0.35, 'rgba(250,204,21,0.85)');
      g.addColorStop(0.7, 'rgba(249,115,22,0.75)');
      g.addColorStop(1, 'rgba(185,28,28,0)');
      tctx.fillStyle = g;
      tctx.beginPath();
      tctx.moveTo(fx - fw, y0 + h + fontSize * 0.1);
      tctx.quadraticCurveTo(fx - fw * 0.4, y0 + h - fh * 0.55, fx, y0 + h - fh);
      tctx.quadraticCurveTo(fx + fw * 0.4, y0 + h - fh * 0.55, fx + fw, y0 + h + fontSize * 0.1);
      tctx.closePath();
      tctx.fill();
    }
    for (let i = 0; i < 28; i++) {
      const ex = x0 + rng() * w;
      const ey = y0 + rng() * h * 0.65;
      const er = Math.max(1, (0.008 + rng() * 0.018) * fontSize);
      tctx.fillStyle = 'rgba(254,240,138,0.9)';
      tctx.beginPath();
      tctx.arc(ex, ey, er, 0, Math.PI * 2);
      tctx.fill();
    }
    tctx.restore();
    return;
  }

  if (ov.kind === 'ice') {
    const rng = createRng(ov.seed);
    for (let i = 0; i < 26; i++) {
      const ix = x0 + rng() * w;
      const iy = y0 + rng() * h;
      const s = (0.12 + rng() * 0.28) * fontSize;
      const ang = rng() * Math.PI * 2;
      tctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.42)' : 'rgba(125,211,252,0.36)';
      tctx.beginPath();
      tctx.moveTo(ix + Math.cos(ang) * s, iy + Math.sin(ang) * s);
      tctx.lineTo(ix + Math.cos(ang + 2.1) * s * 0.7, iy + Math.sin(ang + 2.1) * s * 0.7);
      tctx.lineTo(ix + Math.cos(ang + 4.2) * s * 0.9, iy + Math.sin(ang + 4.2) * s * 0.9);
      tctx.closePath();
      tctx.fill();
    }
    tctx.strokeStyle = 'rgba(255,255,255,0.75)';
    tctx.lineWidth = Math.max(1, fontSize * 0.012);
    for (let i = 0; i < 12; i++) {
      const sx = x0 + rng() * w;
      const sy = y0 + rng() * h;
      const len = (0.15 + rng() * 0.3) * fontSize;
      tctx.beginPath();
      tctx.moveTo(sx, sy);
      tctx.lineTo(sx + len * 0.7, sy - len * 0.7);
      tctx.stroke();
    }
    tctx.restore();
    return;
  }

  if (ov.kind === 'splatter') {
    const rng = createRng(ov.seed);
    const cols = ov.colors.map((c) => resolveColor(c, color));
    const alpha = ov.alpha ?? 0.9;
    for (let i = 0; i < ov.drops; i++) {
      const dx = x0 + rng() * w;
      const dy = y0 + rng() * h;
      const r = Math.max(1.2, (0.018 + rng() * 0.065) * fontSize);
      const col = cols[i % cols.length];
      tctx.fillStyle = toRgba(col, alpha);
      tctx.beginPath();
      tctx.arc(dx, dy, r, 0, Math.PI * 2);
      tctx.fill();
      for (let j = 0; j < 3; j++) {
        const a = rng() * Math.PI * 2;
        const dist = r * (1.2 + rng() * 1.4);
        tctx.beginPath();
        tctx.arc(dx + Math.cos(a) * dist, dy + Math.sin(a) * dist, Math.max(0.8, r * 0.28), 0, Math.PI * 2);
        tctx.fill();
      }
    }
    tctx.restore();
    return;
  }

  if (ov.kind === 'circuit') {
    const rng = createRng(ov.seed);
    const col = resolveColor(ov.color, color);
    tctx.strokeStyle = toRgba(col, ov.alpha ?? 0.9);
    tctx.fillStyle = toRgba(col, ov.alpha ?? 0.95);
    tctx.lineWidth = Math.max(1.2, fontSize * 0.016);
    const nodeR = Math.max(2, fontSize * 0.024);
    for (let i = 0; i < 18; i++) {
      const sx = x0 + rng() * w;
      const sy = y0 + rng() * h;
      const midX = sx + (rng() - 0.5) * fontSize * 0.55;
      const ey = sy + (rng() - 0.5) * fontSize * 0.45;
      tctx.beginPath();
      tctx.moveTo(sx, sy);
      tctx.lineTo(midX, sy);
      tctx.lineTo(midX, ey);
      tctx.stroke();
      tctx.beginPath();
      tctx.arc(sx, sy, nodeR, 0, Math.PI * 2);
      tctx.arc(midX, ey, nodeR * 0.85, 0, Math.PI * 2);
      tctx.fill();
    }
    tctx.restore();
    return;
  }

  if (ov.kind === 'matrix') {
    const rng = createRng(ov.seed);
    const col = resolveColor(ov.color, color);
    const colStep = Math.max(3, fontSize * 0.075);
    for (let x = x0; x < x0 + w; x += colStep) {
      const segY = y0 + rng() * h;
      const segH = (0.22 + rng() * 0.6) * fontSize;
      const g = tctx.createLinearGradient(x, segY - segH, x, segY);
      g.addColorStop(0, toRgba(col, 0));
      g.addColorStop(0.7, toRgba(col, (ov.alpha ?? 0.9) * 0.85));
      g.addColorStop(1, '#ffffff');
      tctx.fillStyle = g;
      tctx.fillRect(x, segY - segH, Math.max(1.5, colStep * 0.48), segH);
    }
    tctx.restore();
    return;
  }

  if (ov.kind === 'holo') {
    const rng = createRng(ov.seed);
    const g = makeLinearGradient(
      tctx,
      bounds,
      125,
      [
        [0, toRgba('#22d3ee', 0.45)],
        [0.33, toRgba('#f472b6', 0.45)],
        [0.66, toRgba('#fde047', 0.45)],
        [1, toRgba('#a78bfa', 0.45)],
      ],
      color,
    );
    tctx.globalAlpha = clamp01(ov.alpha ?? 0.65);
    tctx.fillStyle = g;
    tctx.fillRect(x0 - fontSize, y0 - fontSize, w + fontSize * 2, h + fontSize * 2);
    tctx.fillStyle = 'rgba(255,255,255,0.88)';
    for (let i = 0; i < 24; i++) {
      const sx = x0 + rng() * w;
      const sy = y0 + rng() * h;
      const r = Math.max(1, (0.008 + rng() * 0.018) * fontSize);
      tctx.beginPath();
      tctx.arc(sx, sy, r, 0, Math.PI * 2);
      tctx.fill();
    }
    tctx.restore();
  }
}

/**
 * Renders a registered text effect onto `rc.ctx` in the required layer order:
 * 1. Effect underlays (shadows, glow, 3D extrusion, stickers/multi-outlines, echoes)
 * 2. Customer outline (if enabled)
 * 3. Text fill + 4. Effect overlays (clipped to the text fill via an offscreen `source-atop`
 *    canvas so overlays never bleed onto the background or underlays)
 */
export function renderTextEffect(effectId: string, rc: TextEffectRenderContext): void {
  const recipe = RECIPE_BY_ID.get(effectId);
  if (!recipe) {
    if (rc.outlineColor && rc.outlinePx > 0) {
      rc.ctx.strokeStyle = rc.outlineColor;
      rc.ctx.lineWidth = rc.outlinePx * 2;
      rc.draw(rc.ctx, 'stroke');
    }
    rc.ctx.fillStyle = rc.color;
    rc.draw(rc.ctx, 'fill');
    return;
  }

  // 1. Underlays
  if (recipe.underlays) {
    for (const u of recipe.underlays) {
      drawUnderlay(rc, u);
    }
  }

  // 2. Customer outline
  if (rc.outlineColor && rc.outlinePx > 0) {
    rc.ctx.save();
    rc.ctx.strokeStyle = rc.outlineColor;
    rc.ctx.lineWidth = rc.outlinePx * 2;
    rc.draw(rc.ctx, 'stroke');
    rc.ctx.restore();
  }

  // 3 & 4. Fill + clipped overlays
  const hasOverlays = Boolean(recipe.overlays && recipe.overlays.length > 0);
  if (!hasOverlays) {
    drawFillSpec(rc, rc.ctx, recipe.fill);
    return;
  }

  const tmp = document.createElement('canvas');
  tmp.width = rc.scratchWidth;
  tmp.height = rc.scratchHeight;
  try {
    const tctx = tmp.getContext('2d');
    if (!tctx) {
      drawFillSpec(rc, rc.ctx, recipe.fill);
      return;
    }
    tctx.save();
    tctx.translate(rc.offsetX, rc.offsetY);
    tctx.lineJoin = 'round';
    tctx.lineCap = 'round';
    tctx.miterLimit = 2;

    drawFillSpec(rc, tctx, recipe.fill);
    for (const ov of recipe.overlays!) {
      drawOverlaySpec(rc, tctx, ov);
    }
    tctx.restore();

    rc.ctx.save();
    rc.ctx.setTransform(1, 0, 0, 1, 0, 0);
    rc.ctx.drawImage(tmp, 0, 0);
    rc.ctx.restore();
  } finally {
    tmp.width = 0;
    tmp.height = 0;
  }
}
