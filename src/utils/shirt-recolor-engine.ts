/**
 * ITSME Studio-Grade On-Site Shirt Fabric Recolor, Admin Retouch & Artwork Extraction Engine (v2)
 * - Stored strictly on GitHub + Cloudflare (zero heavy code in Google Sheet!)
 * - Upgrades over v1:
 *   1) Perceptual CIELAB (L*, a*, b*) color space with 3-band luminance-adapted fabric curve
 *      (shadow folds, midtones, sunlit highlights) so colored heather shirts (coral/red/lavender)
 *      recolor cleanly with ZERO leftover red/black streaks on sleeves, armpits, or folds!
 *   2) Smooth elliptical spatial chest prior (eliminates hard rectangular cutoff lines at nx=0.20)
 *   3) Silhouette-perimeter exterior BFS flood-fill (protects identical colors trapped inside artwork,
 *      e.g. a pink shirt worn by a cartoon character on a coral-pink tee!)
 *   4) Morphological speck cleanup + boundary edge color-spill decontamination (removes old-color halos)
 *   5) Admin interactive Retouch Layer:
 *      - Erase Old Color brush (force fabric)
 *      - Protect Artwork brush (force keep print)
 *      - Old-Color Blur / Neutralize brush (softens mask + desaturates & neutralizes stubborn old tint!)
 *      - Bilinear upscaling from preview to 1200px high-res export for 100% WYSIWYG permanent saving!
 *   6) Transparent Artwork Extractor (`extractArtworkCanvas`) for clean DTG print projection on 3D models.
 */

export interface LabTriple {
  L: number;
  a: number;
  b: number;
}

export interface ShirtSourceAnalysis {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  data: Uint8ClampedArray;
  labL: Float32Array;
  labA: Float32Array;
  labB: Float32Array;
  baseR: number;
  baseG: number;
  baseB: number;
  baseL: number; // 0..255 sRGB luminance (kept for backward compatibility)
  baseLabL: number; // 0..100 CIELAB L*
  baseLabA: number;
  baseLabB: number;
  baseChroma: number; // CIELAB C* = sqrt(a^2 + b^2)
  baseStd: number; // sRGB L std (backward compat)
  baseStdL: number; // CIELAB L* std
  baseStdAB: number; // CIELAB chromatic spread (heather cotton texture)
  minFabricL: number; // 2nd percentile outer fabric L*
  maxFabricL: number; // 98th percentile outer fabric L*
  profDark: LabTriple;
  profMid: LabTriple;
  profLight: LabTriple;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface ShirtRetouchLayer {
  width: number;
  height: number;
  /** -1 = force protect artwork, 0 = auto mask, +1 = force erase old color (fabric) */
  overrideMask: Float32Array;
  /** 0..1 = local old-color blur & chromatic neutralization strength */
  blurMap: Float32Array;
  hasOverride: boolean;
  hasBlur: boolean;
}

export type RetouchBrushMode = 'erase-old' | 'blur-old' | 'protect-print';

// Precomputed sRGB [0..255] -> linear RGB lookup table (zero Math.pow per pixel!)
const SRGB_TO_LIN = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const c = i / 255;
  SRGB_TO_LIN[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function labF(t: number): number {
  return t > 0.008856451679035631 ? Math.cbrt(t) : 7.787037037037037 * t + 0.13793103448275862;
}

export function rgbToLab(r: number, g: number, b: number): [number, number, number] {
  const rl = SRGB_TO_LIN[r < 0 ? 0 : r > 255 ? 255 : r | 0];
  const gl = SRGB_TO_LIN[g < 0 ? 0 : g > 255 ? 255 : g | 0];
  const bl = SRGB_TO_LIN[b < 0 ? 0 : b > 255 ? 255 : b | 0];

  // D65 reference white normalized XYZ
  const x = (0.4124564 * rl + 0.3575761 * gl + 0.1804375 * bl) / 0.95047;
  const y = 0.2126729 * rl + 0.7151522 * gl + 0.0721750 * bl;
  const z = (0.0193339 * rl + 0.1191920 * gl + 0.9503041 * bl) / 1.08883;

  const fx = labF(x);
  const fy = labF(y);
  const fz = labF(z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = String(hex || '').replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const n = Number.parseInt(full, 16);
  if (Number.isNaN(n)) return [24, 25, 29];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-5, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function medianOf(arr: number[], fb: number): number {
  if (arr.length === 0) return fb;
  const sorted = [...arr].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

function percentileOf(sorted: number[], p: number, fb: number): number {
  if (sorted.length === 0) return fb;
  const idx = Math.max(0, Math.min(sorted.length - 1, Math.floor(sorted.length * p)));
  return sorted[idx];
}

export function createRetouchLayer(width: number, height: number): ShirtRetouchLayer {
  return {
    width,
    height,
    overrideMask: new Float32Array(width * height),
    blurMap: new Float32Array(width * height),
    hasOverride: false,
    hasBlur: false,
  };
}

export function cloneRetouchLayer(layer: ShirtRetouchLayer): ShirtRetouchLayer {
  return {
    width: layer.width,
    height: layer.height,
    overrideMask: new Float32Array(layer.overrideMask),
    blurMap: new Float32Array(layer.blurMap),
    hasOverride: layer.hasOverride,
    hasBlur: layer.hasBlur,
  };
}

/**
 * Paints a continuous soft circular stroke between (x0, y0) and (x1, y1) onto the Admin RetouchLayer.
 */
export function paintRetouchStroke(
  layer: ShirtRetouchLayer,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  radius: number,
  mode: RetouchBrushMode,
  strength = 0.85,
): void {
  const { width: w, height: h, overrideMask, blurMap } = layer;
  const r = Math.max(3, radius);
  const r2 = r * r;
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const step = Math.max(1.5, r * 0.25);
  const steps = Math.max(1, Math.ceil(dist / step));
  const str = Math.max(0.15, Math.min(1, strength));

  for (let s = 0; s <= steps; s++) {
    const t = steps === 0 ? 0 : s / steps;
    const cx = x0 + (x1 - x0) * t;
    const cy = y0 + (y1 - y0) * t;
    const minX = Math.max(0, Math.floor(cx - r));
    const maxX = Math.min(w - 1, Math.ceil(cx + r));
    const minY = Math.max(0, Math.floor(cy - r));
    const maxY = Math.min(h - 1, Math.ceil(cy + r));

    for (let y = minY; y <= maxY; y++) {
      const dy = y - cy;
      const dy2 = dy * dy;
      const row = y * w;
      for (let x = minX; x <= maxX; x++) {
        const dx = x - cx;
        const d2 = dx * dx + dy2;
        if (d2 > r2) continue;
        const nd = Math.sqrt(d2) / r;
        // Soft center-weighted brush falloff
        const falloff = 1 - smoothstep(0.32, 1.0, nd);
        const amt = falloff * str;
        if (amt <= 0.005) continue;
        const p = row + x;

        if (mode === 'erase-old') {
          // Push smoothly toward +1 (force fabric)
          const cur = overrideMask[p];
          overrideMask[p] = Math.min(1, cur + (1 - Math.max(0, cur)) * Math.min(1, amt * 1.25));
          layer.hasOverride = true;
        } else if (mode === 'protect-print') {
          // Push smoothly toward -1 (force protect artwork) and reduce blur there
          const cur = overrideMask[p];
          overrideMask[p] = Math.max(-1, cur - (1 + Math.min(0, cur)) * Math.min(1, amt * 1.25));
          if (blurMap[p] > 0) blurMap[p] = Math.max(0, blurMap[p] - amt);
          layer.hasOverride = true;
        } else if (mode === 'blur-old') {
          // Increase old-color blur & chromatic neutralization strength (0..1)
          const curB = blurMap[p];
          blurMap[p] = Math.min(1, curB + (1 - curB) * Math.min(1, amt * 0.92));
          layer.hasBlur = true;
        }
      }
    }
  }
}

/**
 * Bilinearly scales a Float32Array map from (sw, sh) to (dw, dh) so preview brush strokes
 * transfer 100% seamlessly to 1200px high-res permanent exports!
 */
export function resampleFloatMap(
  src: Float32Array,
  sw: number,
  sh: number,
  dw: number,
  dh: number,
): Float32Array {
  if (sw === dw && sh === dh) return new Float32Array(src);
  const dst = new Float32Array(dw * dh);
  const scaleX = sw / Math.max(1, dw);
  const scaleY = sh / Math.max(1, dh);
  for (let y = 0; y < dh; y++) {
    const sy = Math.min(sh - 1, Math.max(0, (y + 0.5) * scaleY - 0.5));
    const y0 = Math.floor(sy);
    const y1 = Math.min(sh - 1, y0 + 1);
    const fy = sy - y0;
    const row0 = y0 * sw;
    const row1 = y1 * sw;
    const dRow = y * dw;
    for (let x = 0; x < dw; x++) {
      const sx = Math.min(sw - 1, Math.max(0, (x + 0.5) * scaleX - 0.5));
      const x0 = Math.floor(sx);
      const x1 = Math.min(sw - 1, x0 + 1);
      const fx = sx - x0;
      const v00 = src[row0 + x0];
      const v10 = src[row0 + x1];
      const v01 = src[row1 + x0];
      const v11 = src[row1 + x1];
      dst[dRow + x] = (v00 * (1 - fx) + v10 * fx) * (1 - fy) + (v01 * (1 - fx) + v11 * fx) * fy;
    }
  }
  return dst;
}

export function resampleRetouchLayer(
  layer: ShirtRetouchLayer | null | undefined,
  dw: number,
  dh: number,
): ShirtRetouchLayer | null {
  if (!layer || (!layer.hasOverride && !layer.hasBlur)) return null;
  return {
    width: dw,
    height: dh,
    overrideMask: layer.hasOverride
      ? resampleFloatMap(layer.overrideMask, layer.width, layer.height, dw, dh)
      : new Float32Array(dw * dh),
    blurMap: layer.hasBlur
      ? resampleFloatMap(layer.blurMap, layer.width, layer.height, dw, dh)
      : new Float32Array(dw * dh),
    hasOverride: layer.hasOverride,
    hasBlur: layer.hasBlur,
  };
}

/**
 * Analyzes a transparent-cutout T-shirt image once and extracts a robust CIELAB cotton fabric model.
 */
export function analyzeShirtImage(img: HTMLImageElement, maxDim = 960): ShirtSourceAnalysis {
  const ratio = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const width = Math.max(1, Math.round((img.naturalWidth || 720) * ratio));
  const height = Math.max(1, Math.round((img.naturalHeight || 720) * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, width, height);

  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;
  const total = width * height;
  const labL = new Float32Array(total);
  const labA = new Float32Array(total);
  const labB = new Float32Array(total);

  let minX = width;
  let maxX = 0;
  let minY = height;
  let maxY = 0;

  for (let y = 0; y < height; y++) {
    const rowOff = y * width;
    for (let x = 0; x < width; x++) {
      const p = rowOff + x;
      const idx = p * 4;
      const a = data[idx + 3];
      if (a < 10) continue;
      const [L, la, lb] = rgbToLab(data[idx], data[idx + 1], data[idx + 2]);
      labL[p] = L;
      labA[p] = la;
      labB[p] = lb;
      if (a > 160) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX) {
    minX = 0;
    maxX = width - 1;
    minY = 0;
    maxY = height - 1;
  }

  const bw = Math.max(1, maxX - minX);
  const bh = Math.max(1, maxY - minY);

  // Sample outer garment fabric (sleeves, collar rib, shoulders, flanks, lower hem) strictly outside chest artwork zone
  const rVals: number[] = [];
  const gVals: number[] = [];
  const bVals: number[] = [];
  const srgbLVals: number[] = [];
  const outerSamples: LabTriple[] = [];

  const sampleStep = Math.max(2, Math.round(Math.max(width, height) / 480));
  for (let y = minY; y <= maxY; y += sampleStep) {
    const ny = (y - minY) / bh;
    const rowOff = y * width;
    for (let x = minX; x <= maxX; x += sampleStep) {
      const nx = (x - minX) / bw;
      // Exclude central chest graphic ellipse
      const dChest = Math.hypot((nx - 0.5) / 0.30, (ny - 0.46) / 0.33);
      if (dChest < 1.0) continue;
      const p = rowOff + x;
      const idx = p * 4;
      if (data[idx + 3] < 235) continue;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      rVals.push(r);
      gVals.push(g);
      bVals.push(b);
      srgbLVals.push(0.299 * r + 0.587 * g + 0.114 * b);
      outerSamples.push({ L: labL[p], a: labA[p], b: labB[p] });
    }
  }

  const baseR = medianOf(rVals, 30);
  const baseG = medianOf(gVals, 30);
  const baseB = medianOf(bVals, 30);
  const baseL = 0.299 * baseR + 0.587 * baseG + 0.114 * baseB;

  let srgbVar = 0;
  for (let i = 0; i < srgbLVals.length; i++) {
    const d = srgbLVals[i] - baseL;
    srgbVar += d * d;
  }
  const baseStd = srgbLVals.length > 0 ? Math.sqrt(srgbVar / srgbLVals.length) : 18;

  // Build 3-band luminance-adapted Lab fabric profile (dark folds, midtones, bright highlights)
  const sortedByL = [...outerSamples].sort((p, q) => p.L - q.L);
  const nS = sortedByL.length;

  const bandMedian = (loFrac: number, hiFrac: number, fb: LabTriple): LabTriple => {
    if (nS === 0) return fb;
    const i0 = Math.floor(nS * loFrac);
    const i1 = Math.max(i0 + 1, Math.floor(nS * hiFrac));
    const ls: number[] = [];
    const as: number[] = [];
    const bs: number[] = [];
    for (let i = i0; i < i1 && i < nS; i++) {
      ls.push(sortedByL[i].L);
      as.push(sortedByL[i].a);
      bs.push(sortedByL[i].b);
    }
    return {
      L: medianOf(ls, fb.L),
      a: medianOf(as, fb.a),
      b: medianOf(bs, fb.b),
    };
  };

  const [fbL, fbA, fbB] = rgbToLab(baseR, baseG, baseB);
  const fbTriple: LabTriple = { L: fbL, a: fbA, b: fbB };
  const profMid = bandMedian(0.32, 0.68, fbTriple);
  const profDark = bandMedian(0.05, 0.28, profMid);
  const profLight = bandMedian(0.72, 0.95, profMid);

  const lOnly = sortedByL.map((s) => s.L);
  const minFabricL = percentileOf(lOnly, 0.02, Math.max(0, profMid.L - 18));
  const maxFabricL = percentileOf(lOnly, 0.98, Math.min(100, profMid.L + 16));

  let varL = 0;
  let varAB = 0;
  for (let i = 0; i < nS; i++) {
    const s = sortedByL[i];
    const dL = s.L - profMid.L;
    varL += dL * dL;
    const [ea, eb] = expectedFabricAB(s.L, profDark, profMid, profLight);
    const da = s.a - ea;
    const db = s.b - eb;
    varAB += da * da + db * db;
  }
  const baseStdL = nS > 0 ? Math.sqrt(varL / nS) : 7;
  const baseStdAB = nS > 0 ? Math.sqrt(varAB / nS) : 3.2;
  const baseChroma = Math.hypot(profMid.a, profMid.b);

  return {
    canvas,
    width,
    height,
    data,
    labL,
    labA,
    labB,
    baseR,
    baseG,
    baseB,
    baseL,
    baseLabL: profMid.L,
    baseLabA: profMid.a,
    baseLabB: profMid.b,
    baseChroma,
    baseStd,
    baseStdL,
    baseStdAB,
    minFabricL,
    maxFabricL,
    profDark,
    profMid,
    profLight,
    minX,
    maxX,
    minY,
    maxY,
  };
}

/** Expected fabric a*, b* at a given lightness */
export function expectedFabricAB(
  L: number,
  dark: LabTriple,
  mid: LabTriple,
  light: LabTriple,
): [number, number] {
  if (L <= mid.L) {
    const span = Math.max(2, mid.L - dark.L);
    const t = Math.max(-0.5, Math.min(1, (mid.L - L) / span));
    return [mid.a + (dark.a - mid.a) * t, mid.b + (dark.b - mid.b) * t];
  }
  const span = Math.max(2, light.L - mid.L);
  const t = Math.max(-0.5, Math.min(1, (L - mid.L) / span));
  return [mid.a + (light.a - mid.a) * t, mid.b + (light.b - mid.b) * t];
}

/**
 * Computes a studio-grade smooth [0..1] fabric segmentation mask using:
 * 1) Perceptual CIELAB lightness-adapted chromaticity model (tolerates deep folds & heather weave!)
 * 2) Smooth elliptical spatial chest prior (zero sharp vertical cutoff streaks!)
 * 3) Silhouette-perimeter & sleeve exterior-seeded 4-connected BFS flood-fill (protects identical colors inside artwork!)
 * 4) Morphological speck closing on outer creases + 3x3 boundary anti-aliasing feather
 */
export function buildFabricMask(
  an: ShirtSourceAnalysis,
  sensitivity: number,
  fillInnerGaps = true,
): Float32Array {
  const { width: w, height: h, data: sData, labL, labA, labB } = an;
  const total = w * h;
  const rawScore = new Float32Array(total);
  const bw = Math.max(1, an.maxX - an.minX);
  const bh = Math.max(1, an.maxY - an.minY);

  const isNeutralFabric = an.baseChroma < 11;
  const baseHue = Math.atan2(an.baseLabB, an.baseLabA);

  // Slider 18..66 (default 40): higher = stricter protection for print inside chest
  // Adaptive tolerance scales gently with natural cotton heather spread (baseStdAB)
  const heatherPad = Math.min(8, Math.max(1.5, an.baseStdAB * 1.45));
  const sensNorm = Math.max(0, Math.min(1, (sensitivity - 18) / 48)); // 0 (loose) -> 1 (strict)
  const chestTol = (isNeutralFabric ? 15.5 : 19.0) * (1.28 - sensNorm * 0.62) + heatherPad;

  // Pass 1: Per-pixel perceptual CIELAB fabric likelihood [0..1]
  for (let y = 0; y < h; y++) {
    const ny = (y - an.minY) / bh;
    const rowOff = y * w;
    for (let x = 0; x < w; x++) {
      const pIdx = rowOff + x;
      const alpha = sData[pIdx * 4 + 3];
      if (alpha < 10) continue;

      const nx = (x - an.minX) / bw;
      const pL = labL[pIdx];
      const pA = labA[pIdx];
      const pB = labB[pIdx];

      const [expA, expB] = expectedFabricAB(pL, an.profDark, an.profMid, an.profLight);
      const dAB = Math.hypot(pA - expA, pB - expB);
      const pChroma = Math.hypot(pA, pB);

      // Luminance outlier penalty: ONLY penalize strongly if L* falls OUTSIDE the observed real cotton fold range!
      const lUnder = Math.max(0, an.minFabricL - 6.5 - pL);
      const lOver = Math.max(0, pL - (an.maxFabricL + 6.5));
      const lOutlier = lUnder + lOver;
      const dLSoft = Math.abs(pL - an.baseLabL) * 0.14;

      let fabricDist: number;
      if (isNeutralFabric) {
        // Black / White / Cream / Gray cotton: chroma is the #1 indicator of colorful DTG print ink!
        const chromaExcess = Math.max(0, pChroma - (an.baseChroma + 4.5 + an.baseStdAB * 0.8));
        fabricDist = dAB * 1.15 + chromaExcess * 1.65 + lOutlier * 1.55 + dLSoft * 1.45;
      } else {
        // Colored cotton (Coral, Red, Lavender, Navy, Forest, Pink, etc.):
        // Hue angle + lightness-adapted (a*,b*) stay super tight across deep shadow folds & specular highlights!
        let huePenalty = 0;
        if (pChroma > 5) {
          let dH = Math.abs(Math.atan2(pB, pA) - baseHue);
          if (dH > Math.PI) dH = 2 * Math.PI - dH;
          huePenalty = dH * Math.min(an.baseChroma, pChroma) * 0.72;
        } else {
          // Near-achromatic pixel (white/gray/black inside cartoon) on a colorful shirt -> strong penalty!
          huePenalty = (an.baseChroma - pChroma) * 0.85;
        }
        fabricDist = dAB * 0.92 + huePenalty + lOutlier * 1.35 + dLSoft * 0.55;
      }

      // Smooth elliptical chest prior (ZERO hard vertical cutoff cliff!)
      const dEllipse = Math.hypot((nx - 0.5) / 0.27, (ny - 0.46) / 0.30);
      const chestWeight = 1 - smoothstep(0.68, 1.28, dEllipse);
      const localTol = chestTol * (2.25 - 1.25 * chestWeight);

      const low = localTol * 0.72;
      const high = localTol * 1.34;

      if (fabricDist <= low) {
        rawScore[pIdx] = 1;
      } else if (fabricDist < high) {
        rawScore[pIdx] = 1 - smoothstep(low, high, fabricDist);
      } else {
        rawScore[pIdx] = 0;
      }
    }
  }

  // Pass 2: Exterior-Seeded Connected Flood-Fill (BFS) from sleeves, hem, collar & silhouette perimeter
  // Protects artwork colors (even if a cartoon character wears the exact same color as the outer T-shirt!)
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let qHead = 0;
  let qTail = 0;

  for (let y = an.minY; y <= an.maxY; y++) {
    const ny = (y - an.minY) / bh;
    const rowOff = y * w;
    for (let x = an.minX; x <= an.maxX; x++) {
      const pIdx = rowOff + x;
      if (sData[pIdx * 4 + 3] < 10) continue;
      const nx = (x - an.minX) / bw;
      const dEllipse = Math.hypot((nx - 0.5) / 0.29, (ny - 0.46) / 0.32);
      const isOuterGarment = dEllipse >= 1.02;

      // Also treat garment outer silhouette rim (within 6px of transparency) as exterior fabric seed
      let nearCutoutEdge = false;
      if (!isOuterGarment) {
        const checkOff = 6;
        if (
          (x >= checkOff && sData[(pIdx - checkOff) * 4 + 3] < 80) ||
          (x + checkOff < w && sData[(pIdx + checkOff) * 4 + 3] < 80) ||
          (y >= checkOff && sData[(pIdx - checkOff * w) * 4 + 3] < 80) ||
          (y + checkOff < h && sData[(pIdx + checkOff * w) * 4 + 3] < 80)
        ) {
          nearCutoutEdge = true;
        }
      }

      if (!isOuterGarment && !nearCutoutEdge) continue;
      if (rawScore[pIdx] >= 0.25 && !visited[pIdx]) {
        visited[pIdx] = 1;
        queue[qTail++] = pIdx;
      }
    }
  }

  while (qHead < qTail) {
    const cur = queue[qHead++];
    const cx = cur % w;
    const cy = (cur - cx) / w;

    if (cx > 0) {
      const n = cur - 1;
      if (!visited[n] && rawScore[n] >= 0.20) {
        visited[n] = 1;
        queue[qTail++] = n;
      }
    }
    if (cx + 1 < w) {
      const n = cur + 1;
      if (!visited[n] && rawScore[n] >= 0.20) {
        visited[n] = 1;
        queue[qTail++] = n;
      }
    }
    if (cy > 0) {
      const n = cur - w;
      if (!visited[n] && rawScore[n] >= 0.20) {
        visited[n] = 1;
        queue[qTail++] = n;
      }
    }
    if (cy + 1 < h) {
      const n = cur + w;
      if (!visited[n] && rawScore[n] >= 0.20) {
        visited[n] = 1;
        queue[qTail++] = n;
      }
    }
  }

  // Combine BFS connected fabric + area-gated enclosed letter-hole rescue (inside 'O', 'A', 'E', 'B')
  // Only rescues SMALL enclosed holes (<= 1.2% of garment area) so large same-color fills inside artwork
  // (e.g. a cartoon character wearing a shirt the same color as the tee!) stay 100% protected!
  const mask = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    if (visited[i]) {
      mask[i] = rawScore[i];
    }
  }

  if (fillInnerGaps) {
    const maxHolePixels = Math.max(48, Math.round(bw * bh * 0.012));
    const holeVisited = new Uint8Array(total);
    const compBuf = new Int32Array(total);
    for (let y = an.minY + 1; y < an.maxY; y++) {
      const row = y * w;
      for (let x = an.minX + 1; x < an.maxX; x++) {
        const start = row + x;
        if (visited[start] || holeVisited[start] || rawScore[start] < 0.94) continue;
        // Flood-fill this unvisited high-confidence interior candidate component
        let head = 0;
        let tail = 0;
        holeVisited[start] = 1;
        compBuf[tail++] = start;
        while (head < tail) {
          const cur = compBuf[head++];
          const cx = cur % w;
          const cy = (cur - cx) / w;
          if (cx > 0) {
            const n = cur - 1;
            if (!visited[n] && !holeVisited[n] && rawScore[n] >= 0.90) {
              holeVisited[n] = 1;
              compBuf[tail++] = n;
            }
          }
          if (cx + 1 < w) {
            const n = cur + 1;
            if (!visited[n] && !holeVisited[n] && rawScore[n] >= 0.90) {
              holeVisited[n] = 1;
              compBuf[tail++] = n;
            }
          }
          if (cy > 0) {
            const n = cur - w;
            if (!visited[n] && !holeVisited[n] && rawScore[n] >= 0.90) {
              holeVisited[n] = 1;
              compBuf[tail++] = n;
            }
          }
          if (cy + 1 < h) {
            const n = cur + w;
            if (!visited[n] && !holeVisited[n] && rawScore[n] >= 0.90) {
              holeVisited[n] = 1;
              compBuf[tail++] = n;
            }
          }
        }
        // Only rescue genuinely small enclosed letter/arm gaps, NEVER large artwork regions!
        if (tail <= maxHolePixels) {
          for (let k = 0; k < tail; k++) {
            const idx = compBuf[k];
            mask[idx] = rawScore[idx] * 0.96;
          }
        }
      }
    }
  }

  // Pass 3: Morphological speck closing on outer garment creases (eliminates tiny dark armpit/collar seam dots)
  const cleaned = new Float32Array(mask);
  for (let y = 2; y < h - 2; y++) {
    const ny = (y - an.minY) / bh;
    const row = y * w;
    for (let x = 2; x < w - 2; x++) {
      const i = row + x;
      if (mask[i] >= 0.85 || sData[i * 4 + 3] < 10) continue;
      const nx = (x - an.minX) / bw;
      const dEllipse = Math.hypot((nx - 0.5) / 0.27, (ny - 0.46) / 0.30);
      // Outside the main print core, absorb isolated fabric crease specks surrounded by fabric
      if (dEllipse > 0.98) {
        const ring =
          (mask[i - 2] > 0.75 ? 1 : 0) +
          (mask[i + 2] > 0.75 ? 1 : 0) +
          (mask[i - 2 * w] > 0.75 ? 1 : 0) +
          (mask[i + 2 * w] > 0.75 ? 1 : 0) +
          (mask[i - w - 1] > 0.75 ? 1 : 0) +
          (mask[i - w + 1] > 0.75 ? 1 : 0) +
          (mask[i + w - 1] > 0.75 ? 1 : 0) +
          (mask[i + w + 1] > 0.75 ? 1 : 0);
        if (ring >= 6) {
          cleaned[i] = Math.max(mask[i], 0.96);
        }
      }
    }
  }

  // Pass 4: Fast 3x3 boundary anti-aliasing feather (preserves crisp interior artwork & pure fabric)
  const feathered = new Float32Array(total);
  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const i = row + x;
      const c = cleaned[i];
      const sum4 = cleaned[i - 1] + cleaned[i + 1] + cleaned[i - w] + cleaned[i + w];
      if (c === 1 && sum4 === 4) {
        feathered[i] = 1;
      } else if (c === 0 && sum4 === 0) {
        feathered[i] = 0;
      } else {
        const diag =
          cleaned[i - w - 1] + cleaned[i - w + 1] + cleaned[i + w - 1] + cleaned[i + w + 1];
        feathered[i] = (c * 4 + sum4 * 2 + diag) / 16;
      }
    }
  }

  // Preserve image outer 1px border pixels
  for (let x = 0; x < w; x++) {
    feathered[x] = cleaned[x];
    feathered[(h - 1) * w + x] = cleaned[(h - 1) * w + x];
  }
  for (let y = 0; y < h; y++) {
    feathered[y * w] = cleaned[y * w];
    feathered[y * w + (w - 1)] = cleaned[y * w + (w - 1)];
  }

  return feathered;
}

/**
 * Merges the automatic fabric mask with Admin's custom RetouchLayer (override brush + local blur).
 */
export function composeEffectiveMask(
  autoMask: Float32Array,
  retouch: ShirtRetouchLayer | null | undefined,
  w: number,
  h: number,
): Float32Array {
  if (!retouch || (!retouch.hasOverride && !retouch.hasBlur)) {
    return autoMask;
  }

  const total = w * h;
  const ov = retouch.overrideMask;
  const bl = retouch.blurMap;
  const merged = new Float32Array(total);

  for (let i = 0; i < total; i++) {
    let m = autoMask[i];
    if (retouch.hasOverride) {
      const o = ov[i];
      if (o > 0.005) {
        // Erase old color -> push mask toward 1 (fabric)
        m = m + (1 - m) * Math.min(1, o);
      } else if (o < -0.005) {
        // Protect artwork -> push mask toward 0 (print)
        m = m * (1 - Math.min(1, -o));
      }
    }
    merged[i] = m;
  }

  if (!retouch.hasBlur) {
    return merged;
  }

  // Apply localized multi-tap soft blur to the mask wherever Admin brushed with Blur tool!
  const blurred = new Float32Array(merged);
  const rad = 3;
  for (let y = rad; y < h - rad; y++) {
    const row = y * w;
    for (let x = rad; x < w - rad; x++) {
      const i = row + x;
      const bAmt = bl[i];
      if (bAmt <= 0.02) continue;
      let sum = 0;
      let wt = 0;
      for (let dy = -rad; dy <= rad; dy++) {
        const wy = rad + 1 - Math.abs(dy);
        const rOff = (y + dy) * w;
        for (let dx = -rad; dx <= rad; dx++) {
          const weight = wy * (rad + 1 - Math.abs(dx));
          sum += merged[rOff + x + dx] * weight;
          wt += weight;
        }
      }
      const avg = sum / wt;
      // Blend softly & gently push residual fringe pixels toward fabric when blurred!
      const nudged = Math.min(1, avg * 1.12 + 0.08 * bAmt);
      blurred[i] = merged[i] * (1 - bAmt) + nudged * bAmt;
    }
  }

  return blurred;
}

/**
 * Renders the recolored shirt with authentic cotton folds, boundary halo decontamination,
 * exact target HEX color fidelity, and optional Admin Blur-neutralization & mask debug overlay!
 */
export function renderRecoloredShirt(
  an: ShirtSourceAnalysis,
  mask: Float32Array,
  targetHex: string,
  targetCanvas?: HTMLCanvasElement,
  retouch?: ShirtRetouchLayer | null,
  showMaskOverlay = false,
): HTMLCanvasElement {
  const { width: w, height: h, data: sData, labL, labA, labB } = an;
  const outCanvas = targetCanvas || document.createElement('canvas');
  if (outCanvas.width !== w) outCanvas.width = w;
  if (outCanvas.height !== h) outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d')!;
  const outImgData = outCtx.createImageData(w, h);
  const dData = outImgData.data;

  const effMask = composeEffectiveMask(mask, retouch, w, h);
  const blurMap = retouch?.hasBlur ? retouch.blurMap : null;

  const [tR, tG, tB] = hexToRgb(targetHex);
  const targetL = 0.299 * tR + 0.587 * tG + 0.114 * tB;
  const lSpan = Math.max(an.baseStdL * 3.1, 16);
  const isColoredSource = an.baseChroma >= 11;
  const baseHue = Math.atan2(an.baseLabB, an.baseLabA);

  const total = w * h;
  for (let p = 0; p < total; p++) {
    const idx = p * 4;
    const alpha = sData[idx + 3];
    if (alpha < 10) {
      dData[idx + 3] = 0;
      continue;
    }

    let r = sData[idx];
    let g = sData[idx + 1];
    let b = sData[idx + 2];

    const rawFw = effMask[p];
    const bAmt = blurMap ? blurMap[p] : 0;

    // Snap confirmed fabric (>= 0.84) smoothly to 1.0 so heather weave NEVER leaks old fabric pigment!
    const fw = rawFw >= 0.84 ? 1 : rawFw <= 0.01 ? 0 : smoothstep(0.01, 0.84, rawFw);

    // Compute natural cotton fold luminance relative to base fabric (pure L* -> exact target HEX color!)
    const rel = Math.max(-0.48, Math.min(0.48, (labL[p] - an.baseLabL) / lSpan));

    let nR: number;
    let nG: number;
    let nB: number;

    if (targetL > 195) {
      // Bright cotton (White / Cream): clean luminous highlights & crisp soft folds
      const factor = 1 + rel * 0.18;
      const lift = rel * 12;
      nR = clampByte(tR * factor + lift);
      nG = clampByte(tG * factor + lift);
      nB = clampByte(tB * factor + lift);
    } else if (targetL < 55) {
      // Deep dark cotton (Black / Navy / Burgundy): preserve subtle light sheen on folds without graying out!
      const factor = 1 + rel * 0.46;
      const hi = rel > 0 ? rel * 28 : rel * 8;
      nR = clampByte(tR * factor + hi);
      nG = clampByte(tG * factor + hi);
      nB = clampByte(tB * factor + hi);
    } else {
      // Mid-tone & pastel cotton (Gray, Forest, Coffee, Pink, Cobalt, Custom)
      const factor = 1 + rel * 0.32;
      const hi = rel * 16;
      nR = clampByte(tR * factor + hi);
      nG = clampByte(tG * factor + hi);
      nB = clampByte(tB * factor + hi);
    }

    // Old-Color Spill Decontamination along soft print boundary (removes salmon/red/purple halo!)
    // AND Admin Blur Brush chromatic neutralization (tô mờ khử ám màu sắc cũ!)
    if ((fw > 0.03 && fw < 0.99 && isColoredSource) || bAmt > 0.02) {
      const pChroma = Math.hypot(labA[p], labB[p]);
      let oldHueMatch = 1;
      if (isColoredSource && pChroma > 3) {
        let dH = Math.abs(Math.atan2(labB[p], labA[p]) - baseHue);
        if (dH > Math.PI) dH = 2 * Math.PI - dH;
        // 1.0 when pixel shares old fabric's hue, 0.0 when totally different hue (protecting vibrant print colors!)
        oldHueMatch = 1 - smoothstep(0.35, 1.15, dH);
      }

      const haloStrength = fw > 0.03 && fw < 0.99 && isColoredSource ? Math.sin(fw * Math.PI) * 0.65 * oldHueMatch : 0;
      const blurNeutralize = bAmt > 0.02 ? bAmt * (isColoredSource ? 0.35 + 0.65 * oldHueMatch : 0.72) : 0;
      const decontam = Math.min(0.95, Math.max(haloStrength, blurNeutralize));

      if (decontam > 0.01) {
        // Pull residual old fabric pigment cleanly toward the new target cotton tone at matching luminance!
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        // Mix neutral gray of same luminance + new fabric shaded color to annihilate old tint cleanly
        const neutralR = luma * 0.32 + nR * 0.68;
        const neutralG = luma * 0.32 + nG * 0.68;
        const neutralB = luma * 0.32 + nB * 0.68;
        r = clampByte(r * (1 - decontam) + neutralR * decontam);
        g = clampByte(g * (1 - decontam) + neutralG * decontam);
        b = clampByte(b * (1 - decontam) + neutralB * decontam);
      }
    }

    let outR = clampByte(r * (1 - fw) + nR * fw);
    let outG = clampByte(g * (1 - fw) + nG * fw);
    let outB = clampByte(b * (1 - fw) + nB * fw);

    // Optional Admin Mask Overlay visualization (cyan = fabric, magenta = protected print, amber = blur zone)
    if (showMaskOverlay) {
      if (bAmt > 0.08) {
        outR = clampByte(outR * 0.65 + 245 * 0.35);
        outG = clampByte(outG * 0.65 + 158 * 0.35);
        outB = clampByte(outB * 0.65 + 11 * 0.35);
      } else if (fw < 0.35) {
        outR = clampByte(outR * 0.72 + 236 * 0.28);
        outG = clampByte(outG * 0.72 + 72 * 0.28);
        outB = clampByte(outB * 0.72 + 153 * 0.28);
      }
    }

    dData[idx] = outR;
    dData[idx + 1] = outG;
    dData[idx + 2] = outB;
    dData[idx + 3] = alpha;
  }

  outCtx.putImageData(outImgData, 0, 0);
  return outCanvas;
}

/**
 * Extracts ONLY the transparent graphic artwork (hoa văn tách nền 100% không còn vải áo cũ!)
 * so the 3D Runway Model & 3D T-Shirt can print the clean cutout design onto moving 3D fabric!
 */
export function extractArtworkCanvas(
  an: ShirtSourceAnalysis,
  mask: Float32Array,
  retouch?: ShirtRetouchLayer | null,
  outSize = 512,
): HTMLCanvasElement {
  const { width: w, height: h, data: sData } = an;
  const effMask = composeEffectiveMask(mask, retouch, w, h);
  const bw = Math.max(1, an.maxX - an.minX);
  const bh = Math.max(1, an.maxY - an.minY);

  // Restrict automatic extraction bounding box to the central torso print area (ignore tiny collar tag artifacts)
  const roiMinX = Math.max(0, Math.floor(an.minX + bw * 0.14));
  const roiMaxX = Math.min(w - 1, Math.ceil(an.minX + bw * 0.86));
  const roiMinY = Math.max(0, Math.floor(an.minY + bh * 0.12));
  const roiMaxY = Math.min(h - 1, Math.ceil(an.minY + bh * 0.86));

  let artMinX = roiMaxX;
  let artMaxX = roiMinX;
  let artMinY = roiMaxY;
  let artMaxY = roiMinY;
  let artPixelCount = 0;

  for (let y = roiMinY; y <= roiMaxY; y++) {
    const row = y * w;
    for (let x = roiMinX; x <= roiMaxX; x++) {
      const p = row + x;
      if (sData[p * 4 + 3] < 40) continue;
      const artW = 1 - effMask[p];
      if (artW > 0.35) {
        artPixelCount++;
        if (x < artMinX) artMinX = x;
        if (x > artMaxX) artMaxX = x;
        if (y < artMinY) artMinY = y;
        if (y > artMaxY) artMaxY = y;
      }
    }
  }

  // Fallback if design is super minimal / nearly identical to fabric
  if (artPixelCount < 80 || artMaxX - artMinX < 16 || artMaxY - artMinY < 16) {
    artMinX = Math.floor(an.minX + bw * 0.24);
    artMaxX = Math.ceil(an.minX + bw * 0.76);
    artMinY = Math.floor(an.minY + bh * 0.20);
    artMaxY = Math.ceil(an.minY + bh * 0.74);
  }

  const pad = 8;
  artMinX = Math.max(0, artMinX - pad);
  artMinY = Math.max(0, artMinY - pad);
  artMaxX = Math.min(w - 1, artMaxX + pad);
  artMaxY = Math.min(h - 1, artMaxY + pad);

  const cropW = Math.max(1, artMaxX - artMinX + 1);
  const cropH = Math.max(1, artMaxY - artMinY + 1);

  const rawCanvas = document.createElement('canvas');
  rawCanvas.width = cropW;
  rawCanvas.height = cropH;
  const rawCtx = rawCanvas.getContext('2d')!;
  const imgData = rawCtx.createImageData(cropW, cropH);
  const dst = imgData.data;

  for (let y = 0; y < cropH; y++) {
    const sy = artMinY + y;
    const sRow = sy * w;
    const dRow = y * cropW;
    for (let x = 0; x < cropW; x++) {
      const sx = artMinX + x;
      const sp = sRow + sx;
      const sIdx = sp * 4;
      const dIdx = (dRow + x) * 4;
      const srcAlpha = sData[sIdx + 3];
      if (srcAlpha < 20) continue;

      const artWeight = 1 - effMask[sp];
      // Clean crisp alpha curve so ZERO old fabric dust floats around the print!
      const cleanAlpha = artWeight < 0.16 ? 0 : artWeight > 0.72 ? 1 : smoothstep(0.16, 0.72, artWeight);
      if (cleanAlpha <= 0.01) continue;

      dst[dIdx] = sData[sIdx];
      dst[dIdx + 1] = sData[sIdx + 1];
      dst[dIdx + 2] = sData[sIdx + 2];
      dst[dIdx + 3] = Math.round(srcAlpha * cleanAlpha);
    }
  }
  rawCtx.putImageData(imgData, 0, 0);

  // Center cleanly onto square transparent output canvas keeping original aspect ratio
  const out = document.createElement('canvas');
  out.width = outSize;
  out.height = outSize;
  const oCtx = out.getContext('2d')!;
  const margin = Math.round(outSize * 0.06);
  const avail = outSize - margin * 2;
  const scale = Math.min(avail / cropW, avail / cropH);
  const drawW = Math.round(cropW * scale);
  const drawH = Math.round(cropH * scale);
  oCtx.drawImage(rawCanvas, Math.round((outSize - drawW) / 2), Math.round((outSize - drawH) / 2), drawW, drawH);
  return out;
}
