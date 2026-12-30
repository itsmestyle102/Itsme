/**
 * 2D print-on-fabric engine: puts a cut-out print on a shirt photo (or on a drawn blank shirt) so it looks
 * like DTG ink. The ink bends with the folds, takes their light and shadow, shows the cotton weave and never
 * leaves the garment silhouette. Browser only; no part of this belongs in the Google Sheet.
 *
 * Usual flow: analyzeShirtImage -> buildFabricMask -> synthesizeCleanShirtCanvas -> renderRealisticPrintOnShirt.
 * Pictures must be loaded with CORS (loadImageWithCorsFailover), otherwise the canvas cannot be read.
 */
import type { BlankShapeType } from '../config/site';
import { expectedFabricAB, hexToRgb, renderRecoloredShirt, rgbToLab, type ShirtSourceAnalysis } from './shirt-recolor-engine';

/** Everything is relative to the garment bounding box, so a preview and a 1200px export look the same. */
export interface PrintPlacement2D {
  /** Center of the print, 0..1 */
  x: number;
  y: number;
  /** Print width / garment width */
  scale: number;
  rotationDeg: number;
  opacity: number;
  /** 0 = flat sticker, 1 = ink fully soaked into the fabric */
  blendStrength: number;
}

export interface FabricReliefMap {
  width: number;
  height: number;
  /** Smoothed L* (0..100): bright = raised, dark = inside a fold */
  foldHeight: Float32Array;
  /** Fold light around the base fabric tone, -0.5..0.5 */
  shadeRatio: Float32Array;
  /** Fine cotton texture, L* units */
  microWeave: Float32Array;
}

export interface GarmentBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

/** A shirt without any print, ready for renderRealisticPrintOnShirt. */
export interface CleanShirtBase {
  canvas: HTMLCanvasElement;
  imageData: ImageData;
  reliefMap: FabricReliefMap;
  bbox: GarmentBox;
  /** Fabric luminance 0..255 */
  fabricLum: number;
  /** False when this photo cannot give a clean shirt; a blank in the same color looks better then. */
  trusted: boolean;
}

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const luminance = (r: number, g: number, b: number) => 0.299 * r + 0.587 * g + 0.114 * b;

function newCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return [canvas, canvas.getContext('2d', { willReadFrequently: true })!];
}

/** Mean over a (2r+1)² window, cut off at the picture edges. Cost does not depend on the radius. */
function boxBlur(src: Float32Array, w: number, h: number, radius: number): Float32Array {
  const r = Math.max(1, Math.round(radius));
  const tmp = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sum = 0;
    for (let x = 0; x < Math.min(r, w); x++) sum += src[row + x];
    for (let x = 0; x < w; x++) {
      if (x + r < w) sum += src[row + x + r];
      if (x - r - 1 >= 0) sum -= src[row + x - r - 1];
      tmp[row + x] = sum / (Math.min(w - 1, x + r) - Math.max(0, x - r) + 1);
    }
  }
  const sums = new Float64Array(w);
  for (let y = 0; y < Math.min(r, h); y++) {
    for (let x = 0; x < w; x++) sums[x] += tmp[y * w + x];
  }
  for (let y = 0; y < h; y++) {
    const add = y + r < h ? (y + r) * w : -1;
    const drop = y - r - 1 >= 0 ? (y - r - 1) * w : -1;
    const count = Math.min(h - 1, y + r) - Math.max(0, y - r) + 1;
    for (let x = 0; x < w; x++) {
      if (add >= 0) sums[x] += tmp[add + x];
      if (drop >= 0) sums[x] -= tmp[drop + x];
      out[y * w + x] = sums[x] / count;
    }
  }
  return out;
}

const garmentWidth = (box: GarmentBox) => Math.max(1, box.maxX - box.minX);
const garmentHeight = (box: GarmentBox) => Math.max(1, box.maxY - box.minY);

const reliefCache = new WeakMap<ShirtSourceAnalysis, FabricReliefMap>();

/** Splits the fabric light into folds and weave. Computed once per analysis. */
export function buildFabricReliefMap(an: ShirtSourceAnalysis): FabricReliefMap {
  const cached = reliefCache.get(an);
  if (cached) return cached;

  const { width: w, height: h, data, labL } = an;
  const total = w * h;
  // Blurring value and weight together keeps the transparent background out of the folds.
  let value: Float32Array = new Float32Array(total);
  let weight: Float32Array = new Float32Array(total);
  for (let p = 0; p < total; p++) {
    if (data[p * 4 + 3] < 200) continue;
    value[p] = labL[p];
    weight[p] = 1;
  }
  const solid = weight;
  const radius = Math.max(2, (garmentWidth(an) / 720) * 5);
  for (let pass = 0; pass < 2; pass++) {
    value = boxBlur(value, w, h, radius);
    weight = boxBlur(weight, w, h, radius);
  }

  const foldHeight = new Float32Array(total);
  const shadeRatio = new Float32Array(total);
  const microWeave = new Float32Array(total);
  const span = Math.max(an.baseStdL * 3.1, 16);
  for (let p = 0; p < total; p++) {
    const fold = weight[p] > 1e-3 ? value[p] / weight[p] : an.baseLabL;
    foldHeight[p] = fold;
    shadeRatio[p] = clamp((fold - an.baseLabL) / span, -0.5, 0.5);
    if (solid[p]) microWeave[p] = clamp(labL[p] - fold, -9, 9);
  }

  const relief = { width: w, height: h, foldHeight, shadeRatio, microWeave };
  reliefCache.set(an, relief);
  return relief;
}

// ==================== REMOVE THE OLD PRINT ====================

interface CleanSource {
  an: ShirtSourceAnalysis;
  mask: Float32Array;
  trusted: boolean;
}

interface OldPrint {
  /** 1 = replace with fabric */
  area: Float32Array;
  trusted: boolean;
}

type Rgb = [Float32Array, Float32Array, Float32Array];

/** Inside an ellipse around the middle of the chest? Sizes are parts of the garment; 0.3 wide ends where the sides begin. */
const onChest = (an: ShirtSourceAnalysis, x: number, y: number, wide: number, tall: number) =>
  Math.hypot(((x - an.minX) / garmentWidth(an) - 0.5) / wide, ((y - an.minY) / garmentHeight(an) - 0.47) / tall) < 1;

/**
 * Small gray lettering under or beside the artwork has the color of the fabric, but far more detail than its weave.
 * Searched only close to the artwork, so seams and hems elsewhere stay as they are.
 */
function addSmallLettering(an: ShirtSourceAnalysis, hole: Float32Array, solid: Float32Array): void {
  const { width: w, height: h, labL } = an;
  const bw = garmentWidth(an);
  const density = boxBlur(hole, w, h, bw * 0.02);
  let [left, right, top, bottom] = [w, -1, h, -1];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      if (!hole[p] || density[p] < 0.15) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  if (right < 0) return;
  left = Math.max(an.minX, Math.floor(left - bw * 0.03));
  right = Math.min(an.maxX, Math.ceil(right + bw * 0.03));
  top = Math.max(an.minY, Math.floor(top - bw * 0.05));
  bottom = Math.min(Math.floor(an.minY + garmentHeight(an) * 0.93), Math.ceil(bottom + bw * 0.12));

  const smooth = boxBlur(labL, w, h, Math.max(2, bw * 0.008));
  const fine = new Float32Array(labL.length);
  for (let p = 0; p < fine.length; p++) fine[p] = solid[p] ? Math.abs(labL[p] - smooth[p]) : 0;
  const detail = boxBlur(fine, w, h, Math.max(2, bw * 0.008));

  const weave: number[] = [];
  const weaveStep = Math.max(2, Math.round(Math.max(w, h) / 480));
  for (let y = top; y <= bottom; y += weaveStep) {
    for (let x = an.minX; x <= an.maxX; x += weaveStep) {
      const p = y * w + x;
      if ((x < left || x > right) && solid[p] && !hole[p]) weave.push(detail[p]);
    }
  }
  if (weave.length < 50) return;
  weave.sort((a, b) => a - b);
  const limit = weave[Math.floor(weave.length * 0.5)] * 2.2 + 1.2;
  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      const p = y * w + x;
      if (!solid[p] || detail[p] <= limit) continue;
      // Towards the corners there are folds and seams: only the hard outlines of letters count there.
      const corner = detail[p] > limit * 2.5 && x > an.minX + bw * 0.22 && x < an.maxX - bw * 0.22;
      if (corner || onChest(an, x, y, 0.3, 0.42)) hole[p] = 1;
    }
  }
}

/** The whole area of the old print including its glow and soft edge. Null when the chest is already plain. */
function findOldPrint(an: ShirtSourceAnalysis, mask: Float32Array): OldPrint | null {
  const { width: w, height: h, data } = an;
  const total = w * h;
  const bw = garmentWidth(an);
  const bh = garmentHeight(an);
  const x0 = Math.ceil(an.minX + bw * 0.12);
  const x1 = Math.floor(an.minX + bw * 0.88);
  const y0 = Math.ceil(an.minY + bh * 0.12);
  const y1 = Math.floor(an.minY + bh * 0.93);

  // Faint glows and dark fringes pass the mask as fabric, but their averaged color is off.
  const offA = new Float32Array(total);
  const offB = new Float32Array(total);
  const solid = new Float32Array(total);
  for (let p = 0; p < total; p++) {
    if (data[p * 4 + 3] < 200) continue;
    const [a, b] = expectedFabricAB(an.labL[p], an.profDark, an.profMid, an.profLight);
    offA[p] = an.labA[p] - a;
    offB[p] = an.labB[p] - b;
    solid[p] = 1;
  }
  const colorRadius = Math.max(2, bw * 0.01);
  const meanA = boxBlur(offA, w, h, colorRadius);
  const meanB = boxBlur(offB, w, h, colorRadius);
  const meanSolid = boxBlur(solid, w, h, colorRadius);
  const tolerance = 3 + 0.8 * an.baseStdAB;

  const hole = new Float32Array(total);
  let count = 0;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const p = y * w + x;
      if (data[p * 4 + 3] < 10) continue;
      if (mask[p] < 0.85) count++;
      else if (Math.hypot(meanA[p], meanB[p]) < tolerance * meanSolid[p] || !onChest(an, x, y, 0.3, 0.4)) continue;
      hole[p] = 1;
    }
  }
  if (count < 40) return null;
  addSmallLettering(an, hole, solid);

  return coverArtwork(an, mask, hole, y0);
}

/** Left (side 1) or right (side -1) edge of the convex shape around all rows; rows without artwork are bridged. */
function convexEdge(edge: Float32Array, side: 1 | -1): Float32Array {
  const chain: number[] = [];
  const bulge = (a: number, b: number, c: number) => ((edge[b] - edge[a]) * (c - a) - (edge[c] - edge[a]) * (b - a)) * side;
  for (let y = 0; y < edge.length; y++) {
    if (!Number.isFinite(edge[y])) continue;
    while (chain.length > 1 && bulge(chain[chain.length - 2], chain[chain.length - 1], y) >= 0) chain.pop();
    chain.push(y);
  }
  const out = new Float32Array(edge.length).fill(NaN);
  for (let i = 0; i < chain.length; i++) {
    const from = chain[i];
    const to = chain[Math.min(i + 1, chain.length - 1)];
    for (let y = from; y <= to; y++) out[y] = edge[from] + ((edge[to] - edge[from]) * (y - from)) / Math.max(1, to - from);
  }
  return out;
}

/**
 * One closed shape around all parts of the artwork. Fabric between the parts is replaced too: it is full of ink dust.
 * Folds along the sides and sleeves can look like ink; they are separate from the artwork and stay as they are.
 */
function coverArtwork(an: ShirtSourceAnalysis, mask: Float32Array, hole: Float32Array, topRow: number): OldPrint | null {
  const { width: w, height: h } = an;
  const bw = garmentWidth(an);
  const bh = garmentHeight(an);
  const density = boxBlur(hole, w, h, bw * 0.012);
  const seen = new Uint8Array(hole.length);
  const queue = new Int32Array(hole.length);
  const minArea = Math.max(24, bw * bh * 0.0004);
  type Part = { pixels: Int32Array; area: number; core: boolean; ink: number; x0: number; x1: number; y0: number; y1: number };
  let parts: Part[] = [];
  for (let start = 0; start < hole.length; start++) {
    if (seen[start] || density[start] < 0.08) continue;
    let head = 0;
    let tail = 0;
    let [area, ink, core] = [0, 0, 0];
    let [px0, px1, py0, py1] = [w, -1, h, -1];
    seen[start] = 1;
    queue[tail++] = start;
    while (head < tail) {
      const p = queue[head++];
      const x = p % w;
      const y = (p - x) / w;
      if (hole[p]) {
        area++;
        px0 = Math.min(px0, x);
        px1 = Math.max(px1, x);
        py0 = Math.min(py0, y);
        py1 = Math.max(py1, y);
        if (mask[p] < 0.5) ink++;
        if (onChest(an, x, y, 0.26, 0.37)) core++;
      }
      for (const n of [x > 0 ? p - 1 : -1, x + 1 < w ? p + 1 : -1, p - w, p + w]) {
        if (n < 0 || n >= seen.length || seen[n] || density[n] < 0.08) continue;
        seen[n] = 1;
        queue[tail++] = n;
      }
    }
    if (area < minArea) continue;
    parts.push({ pixels: queue.slice(0, tail), area, core: core > area * 0.1, ink: ink / area, x0: px0, x1: px1, y0: py0, y1: py1 });
  }

  const left = new Float32Array(h).fill(NaN);
  const right = new Float32Array(h).fill(NaN);
  let [x0, x1, y0, y1] = [w, -1, h, -1];
  const take = (part: Part) => {
    for (const p of part.pixels) {
      if (!hole[p]) continue;
      const x = p % w;
      const y = (p - x) / w;
      if (!(left[y] <= x)) left[y] = x;
      if (!(right[y] >= x)) right[y] = x;
    }
    x0 = Math.min(x0, part.x0);
    x1 = Math.max(x1, part.x1);
    y0 = Math.min(y0, part.y0);
    y1 = Math.max(y1, part.y1);
  };
  parts.filter((part) => part.core).forEach(take);
  if (x1 < 0) return null;
  // A hanger or a neck in the collar looks like artwork that comes in from above.
  const plainCollar = !parts.some((part) => part.y0 <= topRow && part.core && part.area > bw * bh * 0.003);
  // The outline of the garment is no artwork either
  const [side0, side1] = [an.minX + bw * 0.18, an.maxX - bw * 0.18];
  parts = parts.filter((part) => !part.core && part.ink > 0.25 && part.x0 > side0 && part.x1 < side1);
  // Letters and sparks around the artwork: real ink, close to it. Each one can lead to the next.
  const near = bw * 0.06;
  for (let grew = true; grew; ) {
    const close = parts.filter(
      (part) => part.x1 > x0 - near && part.x0 < x1 + near && part.y1 > y0 - near && part.y0 < y1 + near,
    );
    close.forEach(take);
    parts = parts.filter((part) => !close.includes(part));
    grew = close.length > 0;
  }

  const from = convexEdge(left, 1);
  const to = convexEdge(right, -1);
  const shape = new Float32Array(hole.length);
  for (let y = y0; y <= y1; y++) shape.fill(1, y * w + Math.floor(from[y]), y * w + Math.ceil(to[y]) + 1);
  // Lone specks farther away are wiped one by one
  for (let p = 0; p < hole.length; p++) {
    if (hole[p] && mask[p] < 0.5 && onChest(an, p % w, Math.floor(p / w), 0.3, 0.46)) shape[p] = 1;
  }
  const grown = boxBlur(shape, w, h, Math.max(3, bw * 0.02));
  let covered = 0;
  for (let p = 0; p < shape.length; p++) {
    shape[p] = grown[p] > 0.002 ? 1 : 0;
    covered += shape[p];
  }
  // With a print from side to side there is no fabric left to learn from.
  return { area: shape, trusted: plainCollar && covered < bw * bh * 0.45 && x1 - x0 < bw * 0.68 };
}

/** Fills every pixel with weight 0 from its surroundings, smoothly at any hole size (pull-push pyramid). */
function fillFromSurroundings(channels: Rgb, weight: Float32Array, w: number, h: number): void {
  if (w <= 2 && h <= 2) {
    // Coarsest level: spread the mean over whatever is still empty.
    let sum = 0;
    const mean = [0, 0, 0];
    for (let p = 0; p < weight.length; p++) {
      sum += weight[p];
      for (let c = 0; c < 3; c++) mean[c] += channels[c][p] * weight[p];
    }
    if (sum <= 0) return;
    for (let p = 0; p < weight.length; p++) {
      for (let c = 0; c < 3; c++) channels[c][p] = channels[c][p] * weight[p] + (mean[c] / sum) * (1 - weight[p]);
    }
    return;
  }

  const cw = Math.ceil(w / 2);
  const ch = Math.ceil(h / 2);
  const coarse: Rgb = [new Float32Array(cw * ch), new Float32Array(cw * ch), new Float32Array(cw * ch)];
  const coarseWeight = new Float32Array(cw * ch);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      if (weight[p] <= 0) continue;
      const q = (y >> 1) * cw + (x >> 1);
      coarseWeight[q] += weight[p];
      for (let c = 0; c < 3; c++) coarse[c][q] += channels[c][p] * weight[p];
    }
  }
  for (let q = 0; q < coarseWeight.length; q++) {
    if (coarseWeight[q] <= 0) continue;
    for (let c = 0; c < 3; c++) coarse[c][q] /= coarseWeight[q];
    coarseWeight[q] = Math.min(1, coarseWeight[q]);
  }
  fillFromSurroundings(coarse, coarseWeight, cw, ch);

  for (let y = 0; y < h; y++) {
    const sy = clamp((y + 0.5) / 2 - 0.5, 0, ch - 1);
    const y0 = Math.floor(sy);
    const y1 = Math.min(ch - 1, y0 + 1);
    const fy = sy - y0;
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      const known = weight[p];
      if (known >= 1) continue;
      const sx = clamp((x + 0.5) / 2 - 0.5, 0, cw - 1);
      const x0 = Math.floor(sx);
      const x1 = Math.min(cw - 1, x0 + 1);
      const fx = sx - x0;
      for (let c = 0; c < 3; c++) {
        const src = coarse[c];
        const top = src[y0 * cw + x0] * (1 - fx) + src[y0 * cw + x1] * fx;
        const bottom = src[y1 * cw + x0] * (1 - fx) + src[y1 * cw + x1] * fx;
        channels[c][p] = channels[c][p] * known + (top * (1 - fy) + bottom * fy) * (1 - known);
      }
    }
  }
}

/** An ordinary, flat square of real fabric: no fold, seam or hem in it. */
function findWeavePatch(
  an: ShirtSourceAnalysis,
  known: Float32Array,
  smooth: Rgb,
): { x: number; y: number; size: number } | null {
  const { width: w, data } = an;
  const bw = garmentWidth(an);
  for (let size = Math.min(TILE / 2, Math.floor(bw * 0.15)); size >= 10; size = Math.floor(size * 0.7)) {
    const step = Math.max(2, size >> 2);
    const found: { x: number; y: number; fold: number; rough: number }[] = [];
    for (let y = an.minY; y + size <= an.maxY; y += step) {
      for (let x = an.minX; x + size <= an.maxX; x += step) {
        let n = 0;
        let sum = 0;
        let sumSq = 0;
        let rough = 0;
        let clean = true;
        for (let py = 0; py < size && clean; py += 3) {
          for (let px = 0; px < size; px += 3) {
            const p = (y + py) * w + x + px;
            if (!known[p]) {
              clean = false;
              break;
            }
            const g = smooth[1][p];
            const fine = data[p * 4 + 1] - g;
            n++;
            sum += g;
            sumSq += g * g;
            rough += fine * fine;
          }
        }
        if (clean) found.push({ x, y, fold: sumSq / n - (sum / n) ** 2, rough: rough / n });
      }
    }
    if (found.length < 3) continue;
    const at = (values: number[], share: number) => values.sort((a, b) => a - b)[Math.floor(values.length * share)];
    const usual = at(found.map((f) => f.rough), 0.3) + 0.2;
    const calm = at(found.map((f) => f.fold), 0.3) + 0.2;
    const score = (f: (typeof found)[number]) => Math.abs(Math.log((f.rough + 0.2) / usual)) + (0.5 * f.fold) / calm;
    const best = found.reduce((a, b) => (score(b) < score(a) ? b : a));
    return { x: best.x, y: best.y, size };
  }
  return null;
}

/** Side of the fabric texture tile. A power of two for the Fourier transform. */
const TILE = 256;

/** In-place 2D Fourier transform of a TILE x TILE complex picture. The inverse is not divided by its size. */
function fourier2D(re: Float32Array, im: Float32Array, inverse = false): void {
  const line = (start: number, stride: number) => {
    for (let i = 1, j = 0; i < TILE; i++) {
      let bit = TILE >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i >= j) continue;
      const a = start + i * stride;
      const b = start + j * stride;
      [re[a], re[b]] = [re[b], re[a]];
      [im[a], im[b]] = [im[b], im[a]];
    }
    for (let len = 2; len <= TILE; len <<= 1) {
      const angle = ((inverse ? 2 : -2) * Math.PI) / len;
      for (let k = 0; k < len / 2; k++) {
        const wr = Math.cos(angle * k);
        const wi = Math.sin(angle * k);
        for (let i = k; i < TILE; i += len) {
          const a = start + i * stride;
          const b = a + (len / 2) * stride;
          const tr = re[b] * wr - im[b] * wi;
          const ti = re[b] * wi + im[b] * wr;
          re[b] = re[a] - tr;
          im[b] = im[a] - ti;
          re[a] += tr;
          im[a] += ti;
        }
      }
    }
  };
  for (let y = 0; y < TILE; y++) line(y * TILE, 1);
  for (let x = 0; x < TILE; x++) line(x, TILE);
}

/**
 * Endless fabric grown from one small patch: same grain, same direction, same strength, but shuffled (random phases),
 * so no thread, crease or tile edge ever repeats as a visible pattern.
 */
function growWeave(an: ShirtSourceAnalysis, patch: { x: number; y: number; size: number }, smooth: Rgb): Rgb {
  const { width: w, data } = an;
  const { size } = patch;
  const total = TILE * TILE;
  const channels = [0, 1, 2, 3].map(() => new Float32Array(total)); // the fourth stays empty
  const fade = (i: number) => smoothstep(0, size * 0.25, Math.min(i, size - 1 - i) + 0.5);
  let energy = 0;
  let weights = 0;
  const mean = [0, 0, 0];
  for (const pass of ['mean', 'copy'] as const) {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const p = (patch.y + y) * w + patch.x + x;
        const k = fade(x) * fade(y);
        if (pass === 'mean') {
          weights += k;
          energy += k * k;
        }
        for (let c = 0; c < 3; c++) {
          const fine = data[p * 4 + c] - smooth[c][p];
          if (pass === 'mean') mean[c] += fine * k;
          else channels[c][y * TILE + x] = (fine - mean[c] / weights) * k;
        }
      }
    }
  }

  const noise = new Float32Array(total);
  const noiseIm = new Float32Array(total);
  let seed = 20261;
  for (let p = 0; p < total; p++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    noise[p] = seed / 0x7fffffff - 0.5;
  }
  fourier2D(noise, noiseIm);
  // Undoes the unscaled inverse transform and spreads the energy of the patch over the whole tile
  const gain = 1 / (TILE * Math.sqrt(energy));
  for (const [re, im] of [[channels[0], channels[1]], [channels[2], channels[3]]]) {
    fourier2D(re, im);
    for (let p = 0; p < total; p++) {
      const length = Math.hypot(noise[p], noiseIm[p]) || 1;
      const [pr, pi] = [(noise[p] / length) * gain, (noiseIm[p] / length) * gain];
      [re[p], im[p]] = [re[p] * pr - im[p] * pi, re[p] * pi + im[p] * pr];
    }
    fourier2D(re, im, true);
  }
  return [channels[0], channels[1], channels[2]];
}

/**
 * Fabric light around the old print, carried on across it like a stretched skin: no spots, no edge.
 * Stretched more up and down than sideways, because folds rise from the hem.
 */
function stretchTone(low: Rgb, weight: Float32Array, w: number, h: number, bw: number): (x: number, y: number, c: number) => number {
  const step = Math.max(2, Math.round(bw / 170));
  const gw = Math.ceil(w / step);
  const gh = Math.ceil(h / step);
  const grid: Rgb = [new Float32Array(gw * gh), new Float32Array(gw * gh), new Float32Array(gw * gh)];
  const fixed = new Float32Array(gw * gh);
  const free: number[] = [];
  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      const q = y * gw + x;
      const p = Math.min(h - 1, y * step + (step >> 1)) * w + Math.min(w - 1, x * step + (step >> 1));
      fixed[q] = weight[p];
      if (weight[p]) for (let c = 0; c < 3; c++) grid[c][q] = low[c][p];
      else if (x > 0 && y > 0 && x < gw - 1 && y < gh - 1) free.push(q);
    }
  }
  fillFromSurroundings(grid, fixed, gw, gh);
  for (const values of grid) {
    for (let round = 0; round < 140; round++) {
      for (const q of free) values[q] += 1.8 * ((values[q - 1] + values[q + 1]) * 0.1 + (values[q - gw] + values[q + gw]) * 0.4 - values[q]);
    }
  }
  return (x, y, c) => {
    const sx = clamp((x - (step >> 1)) / step, 0, gw - 1.001);
    const sy = clamp((y - (step >> 1)) / step, 0, gh - 1.001);
    const q = Math.floor(sy) * gw + Math.floor(sx);
    const fx = sx % 1;
    const fy = sy % 1;
    const g = grid[c];
    return (g[q] * (1 - fx) + g[q + 1] * fx) * (1 - fy) + (g[q + gw] * (1 - fx) + g[q + gw + 1] * fx) * fy;
  };
}

const cleanCache = new WeakMap<ShirtSourceAnalysis, { mask: Float32Array; result: CleanSource }>();

function removeOldPrint(an: ShirtSourceAnalysis, mask: Float32Array): CleanSource {
  const cached = cleanCache.get(an);
  if (cached?.mask === mask) return cached.result;

  const old = findOldPrint(an, mask);
  const result = old ? { ...paintFabricOver(an, mask, old.area), trusted: old.trusted } : { an, mask, trusted: true };
  cleanCache.set(an, { mask, result });
  return result;
}

/** 1 = well inside the outline. Cutting out the photo sometimes leaves see-through holes in the artwork; those count too. */
function insideGarment(an: ShirtSourceAnalysis): Uint8Array {
  const { width: w, height: h, data } = an;
  const outside = new Float32Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;
  const visit = (p: number) => {
    if (outside[p] || data[p * 4 + 3] >= 200) return;
    outside[p] = 1;
    queue[tail++] = p;
  };
  for (let x = 0; x < w; x++) {
    visit(x);
    visit((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    visit(y * w);
    visit(y * w + w - 1);
  }
  while (head < tail) {
    const p = queue[head++];
    const x = p % w;
    if (x > 0) visit(p - 1);
    if (x + 1 < w) visit(p + 1);
    if (p >= w) visit(p - w);
    if (p + w < w * h) visit(p + w);
  }
  const nearOutside = boxBlur(outside, w, h, 3);
  return Uint8Array.from(nearOutside, (v) => (v < 1e-4 ? 1 : 0));
}

function paintFabricOver(an: ShirtSourceAnalysis, mask: Float32Array, hole: Float32Array): Omit<CleanSource, 'trusted'> {
  const { width: w, height: h, data } = an;
  const total = w * h;
  const bw = garmentWidth(an);

  const known = new Float32Array(total);
  for (let p = 0; p < total; p++) known[p] = data[p * 4 + 3] >= 235 && !hole[p] && mask[p] >= 0.85 ? 1 : 0;

  const weight = new Float32Array(total);
  const averageOfKnown = (radius: number): Rgb => {
    const knownBlur = boxBlur(known, w, h, radius);
    for (let p = 0; p < total; p++) weight[p] = knownBlur[p] > 0.2 ? 1 : 0;
    return [0, 1, 2].map((c) => {
      const channel = new Float32Array(total);
      for (let p = 0; p < total; p++) channel[p] = data[p * 4 + c] * known[p];
      const blurred = boxBlur(channel, w, h, radius);
      for (let p = 0; p < total; p++) blurred[p] = weight[p] ? blurred[p] / knownBlur[p] : 0;
      return blurred;
    }) as Rgb;
  };

  // 1. Grain of the fabric, from a flat spot elsewhere on this shirt. A tight average keeps creases out of it.
  const smooth = averageOfKnown(Math.max(1, bw * 0.004));
  const patch = findWeavePatch(an, known, smooth);
  const weave = patch && growWeave(an, patch, smooth);
  // 2. Light and folds around the print
  const toneAt = stretchTone(averageOfKnown(Math.max(2, bw * 0.012)), weight, w, h, bw);

  const edge = boxBlur(hole, w, h, Math.max(1, bw * 0.008));
  const inside = insideGarment(an);
  const [canvas, ctx] = newCanvas(w, h);
  const out = ctx.createImageData(w, h);
  out.data.set(data);
  const labL = new Float32Array(an.labL);
  const labA = new Float32Array(an.labA);
  const labB = new Float32Array(an.labB);
  const cleanMask = new Float32Array(mask);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      const cover = edge[p];
      if (cover <= 0.004 || (data[p * 4 + 3] < 10 && !inside[p])) continue;
      if (inside[p] && hole[p]) out.data[p * 4 + 3] = 255;
      // Two layers of the tile, slowly changing places
      const phase = 0.5 + 0.5 * Math.sin(x / 61 + 1.3 * Math.sin(y / 83));
      const norm = Math.hypot(phase, 1 - phase);
      const t1 = (y % TILE) * TILE + (x % TILE);
      const t2 = ((y + 151) % TILE) * TILE + ((x + 97) % TILE);
      const idx = p * 4;
      for (let c = 0; c < 3; c++) {
        const grain = weave ? (weave[c][t1] * phase + weave[c][t2] * (1 - phase)) / norm : 0;
        out.data[idx + c] = data[idx + c] * (1 - cover) + (toneAt(x, y, c) + grain) * cover;
      }
      [labL[p], labA[p], labB[p]] = rgbToLab(out.data[idx], out.data[idx + 1], out.data[idx + 2]);
      cleanMask[p] = Math.max(mask[p], cover);
    }
  }
  ctx.putImageData(out, 0, 0);
  return { an: { ...an, canvas, data: out.data, labL, labA, labB }, mask: cleanMask };
}

function toCleanBase(source: CleanSource, targetHex?: string): CleanShirtBase {
  const { an } = source;
  const canvas = targetHex ? renderRecoloredShirt(an, source.mask, targetHex) : an.canvas;
  return {
    canvas,
    imageData: canvas.getContext('2d')!.getImageData(0, 0, an.width, an.height),
    reliefMap: buildFabricReliefMap(an),
    bbox: { minX: an.minX, maxX: an.maxX, minY: an.minY, maxY: an.maxY },
    fabricLum: targetHex ? luminance(...hexToRgb(targetHex)) : an.baseL,
    trusted: source.trusted,
  };
}

/**
 * The same shirt without its current print, optionally in another fabric color.
 * The old print is removed once per (analysis, mask), so changing color afterwards is cheap.
 */
export function synthesizeCleanShirtCanvas(
  an: ShirtSourceAnalysis,
  mask: Float32Array,
  targetHex?: string,
): CleanShirtBase {
  return toCleanBase(removeOldPrint(an, mask), targetHex);
}

// ==================== PUT A PRINT ON THE SHIRT ====================

export type PrintImage = HTMLImageElement | HTMLCanvasElement;

const printSize = (img: PrintImage): [number, number] =>
  'naturalWidth' in img ? [img.naturalWidth || 1, img.naturalHeight || 1] : [img.width || 1, img.height || 1];

/** Corners of the print on the shirt canvas in pixels: top-left, top-right, bottom-right, bottom-left. */
export function getPrintCorners(box: GarmentBox, printImg: PrintImage, placement: PrintPlacement2D): [number, number][] {
  const [sw, sh] = printSize(printImg);
  const halfW = (placement.scale * garmentWidth(box)) / 2;
  const halfH = (halfW * sh) / sw;
  const cx = box.minX + placement.x * garmentWidth(box);
  const cy = box.minY + placement.y * garmentHeight(box);
  const rad = (placement.rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return [[-halfW, -halfH], [halfW, -halfH], [halfW, halfH], [-halfW, halfH]].map(([x, y]) => [
    cx + x * cos - y * sin,
    cy + x * sin + y * cos,
  ]);
}

const mipCache = new WeakMap<HTMLImageElement, ImageData[]>();

/** The print at full, half, quarter... size, so a small print stays smooth instead of flickering while dragged. */
function getPrintMips(img: PrintImage): ImageData[] {
  const cached = img instanceof HTMLImageElement ? mipCache.get(img) : undefined;
  if (cached) return cached;
  const [sw, sh] = printSize(img);
  const fit = Math.min(1, 1600 / Math.max(sw, sh));
  let w = Math.max(1, Math.round(sw * fit));
  let h = Math.max(1, Math.round(sh * fit));
  let source: PrintImage = img;
  const mips: ImageData[] = [];
  for (;;) {
    const [canvas, ctx] = newCanvas(w, h);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, 0, 0, w, h);
    mips.push(ctx.getImageData(0, 0, w, h));
    if (Math.min(w, h) < 48) break;
    source = canvas;
    w = Math.round(w / 2);
    h = Math.round(h / 2);
  }
  // A canvas can be redrawn by its owner, so only finished pictures are remembered.
  if (img instanceof HTMLImageElement) mipCache.set(img, mips);
  return mips;
}

/**
 * Draws the shirt with the print on it into targetCanvas (a new canvas when omitted).
 * Pass a CleanShirtBase; a raw ShirtSourceAnalysis also works when the shirt has no print yet.
 */
export function renderRealisticPrintOnShirt(
  base: CleanShirtBase | ShirtSourceAnalysis,
  printImg: PrintImage,
  placement: PrintPlacement2D,
  targetCanvas?: HTMLCanvasElement,
): HTMLCanvasElement {
  const isClean = 'reliefMap' in base;
  const shirt = isClean ? base.imageData.data : base.data;
  const relief = isClean ? base.reliefMap : buildFabricReliefMap(base);
  const box = isClean ? base.bbox : base;
  const fabricLum = isClean ? base.fabricLum : base.baseL;
  const { width: w, height: h, foldHeight, shadeRatio, microWeave } = relief;

  const canvas = targetCanvas || document.createElement('canvas');
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(base.canvas, 0, 0);

  const corners = getPrintCorners(box, printImg, placement);
  const x0 = Math.max(0, Math.floor(Math.min(...corners.map((c) => c[0]))) - 1);
  const x1 = Math.min(w - 1, Math.ceil(Math.max(...corners.map((c) => c[0]))) + 1);
  const y0 = Math.max(0, Math.floor(Math.min(...corners.map((c) => c[1]))) - 1);
  const y1 = Math.min(h - 1, Math.ceil(Math.max(...corners.map((c) => c[1]))) + 1);
  if (x1 < x0 || y1 < y0) return canvas;

  const printW = Math.max(1, placement.scale * garmentWidth(box));
  const mips = getPrintMips(printImg);
  let level = 0;
  while (level + 1 < mips.length && mips[level].width / printW > 1.6) level++;
  const { data: ink, width: iw, height: ih } = mips[level];
  const printH = (printW * ih) / iw;

  const blend = clamp(placement.blendStrength, 0, 1);
  const opacity = clamp(placement.opacity, 0, 1);
  const rad = (placement.rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const cx = box.minX + placement.x * garmentWidth(box);
  const cy = box.minY + placement.y * garmentHeight(box);

  const sizeRatio = garmentWidth(box) / 720;
  const reach = Math.max(1, Math.round(2 * sizeRatio));
  const bend = 4.5 * sizeRatio * blend;
  // Light fabric: ink is multiplied by the folds. Dark fabric: DTG has a white base, so folds only tint its light.
  const lightFabric = smoothstep(140, 170, fabricLum);
  const foldBase = isClean ? medianFold(relief, box) : base.baseLabL;

  const region = ctx.createImageData(x1 - x0 + 1, y1 - y0 + 1);
  const out = region.data;
  for (let y = y0; y <= y1; y++) {
    const up = Math.max(0, y - reach) * w;
    const down = Math.min(h - 1, y + reach) * w;
    for (let x = x0; x <= x1; x++) {
      const p = y * w + x;
      const idx = p * 4;
      const o = ((y - y0) * region.width + x - x0) * 4;
      const fr = shirt[idx];
      const fg = shirt[idx + 1];
      const fb = shirt[idx + 2];
      const shirtAlpha = shirt[idx + 3];
      out[o] = fr;
      out[o + 1] = fg;
      out[o + 2] = fb;
      out[o + 3] = shirtAlpha;
      if (shirtAlpha < 4) continue;

      // Bend: slopes push the sampling point sideways, softly limited so steep seams do not tear the print
      const gx = (foldHeight[y * w + Math.min(w - 1, x + reach)] - foldHeight[y * w + Math.max(0, x - reach)]) * 0.2;
      const gy = (foldHeight[down + x] - foldHeight[up + x]) * 0.2;
      const soft = bend / Math.sqrt(1 + gx * gx + gy * gy);
      const dx = x + gx * soft - cx;
      const dy = y + gy * soft - cy;
      const u = ((dx * cos + dy * sin) / printW + 0.5) * iw - 0.5;
      const v = ((dy * cos - dx * sin) / printH + 0.5) * ih - 0.5;
      if (u <= -1 || v <= -1 || u >= iw || v >= ih) continue;

      const ix = Math.floor(u);
      const iy = Math.floor(v);
      const fx = u - ix;
      const fy = v - iy;
      let a = 0;
      let r = 0;
      let g = 0;
      let b = 0;
      for (let k = 0; k < 4; k++) {
        const sx = ix + (k & 1);
        const sy = iy + (k >> 1);
        if (sx < 0 || sy < 0 || sx >= iw || sy >= ih) continue;
        const s = (sy * iw + sx) * 4;
        const wt = (k & 1 ? fx : 1 - fx) * (k >> 1 ? fy : 1 - fy) * ink[s + 3];
        a += wt;
        r += ink[s] * wt;
        g += ink[s + 1] * wt;
        b += ink[s + 2] * wt;
      }
      if (a < 0.5) continue;
      r /= a;
      g /= a;
      b /= a;

      const foldLight = clamp(Math.pow(Math.max(0.01, foldHeight[p] / foldBase), 1.6), 0.45, 1.14);
      const onLight = 1 + (foldLight - 1) * 0.68 * blend;
      const onDark = 1 + shadeRatio[p] * 0.42 * blend;
      const shade = onDark + (onLight - onDark) * lightFabric;
      const ambient = 0.05 * blend * (1 - lightFabric);
      const weave = microWeave[p] * 0.22 * 2.55 * blend;
      r = r * shade * (1 - ambient) + fr * ambient + weave;
      g = g * shade * (1 - ambient) + fg * ambient + weave;
      b = b * shade * (1 - ambient) + fb * ambient + weave;

      const cover = (a / 255) * opacity * (shirtAlpha / 255);
      out[o] = fr + (clamp(r, 0, 255) - fr) * cover;
      out[o + 1] = fg + (clamp(g, 0, 255) - fg) * cover;
      out[o + 2] = fb + (clamp(b, 0, 255) - fb) * cover;
    }
  }
  ctx.putImageData(region, x0, y0);
  return canvas;
}

const foldBaseCache = new WeakMap<FabricReliefMap, number>();

/** Typical fold height of the chest: ink on flat fabric keeps its own color. */
function medianFold(relief: FabricReliefMap, box: GarmentBox): number {
  const cached = foldBaseCache.get(relief);
  if (cached !== undefined) return cached;
  const samples: number[] = [];
  const bw = garmentWidth(box);
  const bh = garmentHeight(box);
  for (let i = 0; i < 40; i++) {
    for (let j = 0; j < 40; j++) {
      const x = Math.round(box.minX + bw * (0.3 + (0.4 * i) / 39));
      const y = Math.round(box.minY + bh * (0.25 + (0.5 * j) / 39));
      samples.push(relief.foldHeight[y * relief.width + x]);
    }
  }
  const median = Math.max(1, samples.sort((a, b) => a - b)[800]);
  foldBaseCache.set(relief, median);
  return median;
}

// ==================== DRAWN BLANK SHIRTS ====================

type Point = [number, number];

/** Right half of a flat-lay garment on a 900x960 sheet. X is measured from the center line. */
interface FlatPattern {
  neck: Point;
  neckDrop: number;
  shoulder: Point;
  armpit: Point;
  hem: Point;
  cuffOuter: Point;
  cuffInner: Point;
  /** Where the outer and inner sleeve edges bend */
  outerBend: Point;
  innerBend: Point;
  ribbed: boolean;
  sleeveless?: boolean;
  hooded?: boolean;
  poloCollar?: boolean;
  pantsKind?: 'jogger' | 'shorts' | 'wide' | 'cargo';
}

const TEE_PATTERN: FlatPattern = {
  neck: [82, 100],
  neckDrop: 82,
  shoulder: [208, 148],
  armpit: [198, 326],
  hem: [206, 878],
  cuffOuter: [352, 338],
  cuffInner: [242, 406],
  outerBend: [286, 212],
  innerBend: [222, 366],
  ribbed: false,
};

const OVERSIZE_PATTERN: FlatPattern = {
  neck: [88, 92],
  neckDrop: 80,
  shoulder: [262, 152],
  armpit: [250, 356],
  hem: [256, 892],
  cuffOuter: [424, 402],
  cuffInner: [298, 470],
  outerBend: [348, 236],
  innerBend: [276, 412],
  ribbed: false,
};

const LONG_SLEEVE_PATTERN: FlatPattern = {
  ...TEE_PATTERN,
  cuffOuter: [380, 806],
  cuffInner: [306, 824],
  outerBend: [330, 420],
  innerBend: [272, 560],
};

const HOODIE_PATTERN: FlatPattern = {
  neck: [98, 172],
  neckDrop: 92,
  shoulder: [248, 222],
  armpit: [234, 412],
  hem: [238, 906],
  cuffOuter: [420, 836],
  cuffInner: [334, 858],
  outerBend: [370, 470],
  innerBend: [300, 620],
  ribbed: true,
  hooded: true,
};

const SWEATER_PATTERN: FlatPattern = {
  neck: [88, 100],
  neckDrop: 76,
  shoulder: [240, 152],
  armpit: [226, 350],
  hem: [230, 886],
  cuffOuter: [408, 814],
  cuffInner: [322, 836],
  outerBend: [358, 420],
  innerBend: [290, 590],
  ribbed: true,
};

const TANK_PATTERN: FlatPattern = {
  ...TEE_PATTERN,
  neck: [108, 108],
  neckDrop: 122,
  shoulder: [188, 118],
  armpit: [192, 356],
  hem: [204, 880],
  sleeveless: true,
};

const FLAT_PATTERNS: Record<BlankShapeType, FlatPattern> = {
  'oversize-tee': OVERSIZE_PATTERN,
  'regular-tee': TEE_PATTERN,
  polo: { ...TEE_PATTERN, poloCollar: true },
  'long-sleeve': LONG_SLEEVE_PATTERN,
  hoodie: HOODIE_PATTERN,
  sweater: SWEATER_PATTERN,

  'boxy-tee': OVERSIZE_PATTERN,
  'athletic-tee': TEE_PATTERN,
  'relaxed-tee': TEE_PATTERN,
  'slim-tee': TEE_PATTERN,
  'raglan-tee': OVERSIZE_PATTERN,
  'tank-top': TANK_PATTERN,
  'pocket-tank': TANK_PATTERN,
  'midi-dress': { ...TANK_PATTERN, shoulder: [164, 96], armpit: [168, 286], hem: [252, 926] },
  'baseball-jersey': TEE_PATTERN,
  'street-hoodie': HOODIE_PATTERN,
  'heavy-hoodie': HOODIE_PATTERN,
  'hood-up-hoodie': HOODIE_PATTERN,
  'crewneck-relaxed': SWEATER_PATTERN,
  'woman-sweater': { ...SWEATER_PATTERN, shoulder: [212, 150], armpit: [198, 340], hem: [204, 858] },
  'crop-top': { ...SWEATER_PATTERN, hem: [226, 650] },
  'sweater-vest': { ...TANK_PATTERN, ribbed: true },
  'half-zip': SWEATER_PATTERN,
  'mock-neck': { ...SWEATER_PATTERN, neckDrop: 46 },
  'polo-pro': { ...TEE_PATTERN, poloCollar: true },
  'polo-long': { ...LONG_SLEEVE_PATTERN, poloCollar: true },
  'varsity-jacket': SWEATER_PATTERN,
  'bomber-jacket': SWEATER_PATTERN,
  'denim-jacket': { ...SWEATER_PATTERN, poloCollar: true },
  'shirt-short': { ...TEE_PATTERN, poloCollar: true },
  'shirt-long': { ...LONG_SLEEVE_PATTERN, poloCollar: true },
  'jogger-pants': { ...TANK_PATTERN, ribbed: true, pantsKind: 'jogger' },
  'cotton-shorts': { ...TANK_PATTERN, ribbed: true, pantsKind: 'shorts' },
  'wide-pants': { ...TANK_PATTERN, pantsKind: 'wide' },
  'cargo-pants': { ...TANK_PATTERN, pantsKind: 'cargo' },
};

const CENTER_X = 450;
const FABRIC_L = 70;

function bodyPath(f: FlatPattern): Path2D {
  const path = new Path2D();
  path.moveTo(CENTER_X - f.neck[0], f.neck[1]);
  path.quadraticCurveTo(CENTER_X, f.neck[1] + 34, CENTER_X + f.neck[0], f.neck[1]);
  path.quadraticCurveTo(CENTER_X + (f.neck[0] + f.shoulder[0]) / 2, (f.neck[1] + f.shoulder[1]) / 2 - 5, CENTER_X + f.shoulder[0], f.shoulder[1]);
  path.quadraticCurveTo(CENTER_X + f.armpit[0] - 14, (f.shoulder[1] + f.armpit[1]) / 2, CENTER_X + f.armpit[0], f.armpit[1]);
  path.quadraticCurveTo(CENTER_X + f.armpit[0] - 6, (f.armpit[1] + f.hem[1]) / 2, CENTER_X + f.hem[0], f.hem[1]);
  path.quadraticCurveTo(CENTER_X, f.hem[1] + 16, CENTER_X - f.hem[0], f.hem[1]);
  path.quadraticCurveTo(CENTER_X - f.armpit[0] + 6, (f.armpit[1] + f.hem[1]) / 2, CENTER_X - f.armpit[0], f.armpit[1]);
  path.quadraticCurveTo(CENTER_X - f.armpit[0] + 14, (f.shoulder[1] + f.armpit[1]) / 2, CENTER_X - f.shoulder[0], f.shoulder[1]);
  path.quadraticCurveTo(CENTER_X - (f.neck[0] + f.shoulder[0]) / 2, (f.neck[1] + f.shoulder[1]) / 2 - 5, CENTER_X - f.neck[0], f.neck[1]);
  path.closePath();
  return path;
}

const mixPoint = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** Bezier points of the outer sleeve edge. It starts along the shoulder line, so the shoulder has no corner. */
function outerSleeve(f: FlatPattern): [Point, Point, Point, Point] {
  const slope = (f.shoulder[1] - f.neck[1]) / (f.shoulder[0] - f.neck[0]);
  return [f.shoulder, [f.shoulder[0] + 46, f.shoulder[1] + 46 * slope], mixPoint(f.cuffOuter, f.outerBend, 0.667), f.cuffOuter];
}

/** Point on the sleeve. t: 0 = armhole, 1 = cuff; across: 0 = outer edge, 1 = inner edge. */
function onSleeve(f: FlatPattern, t: number, across: number): Point {
  const [a, b, c, d] = outerSleeve(f);
  const s = 1 - t;
  const outer = (k: 0 | 1) => s ** 3 * a[k] + 3 * s * s * t * b[k] + 3 * s * t * t * c[k] + t ** 3 * d[k];
  const inner = (k: 0 | 1) => s * s * f.armpit[k] + 2 * s * t * f.innerBend[k] + t * t * f.cuffInner[k];
  return mixPoint([outer(0), outer(1)], [inner(0), inner(1)], across);
}

function sleevePath(f: FlatPattern, side: number): Path2D {
  const [, bend1, bend2] = outerSleeve(f);
  const x = (dx: number) => CENTER_X + side * dx;
  const path = new Path2D();
  path.moveTo(x(f.shoulder[0] - 1), f.shoulder[1]);
  path.bezierCurveTo(x(bend1[0]), bend1[1], x(bend2[0]), bend2[1], x(f.cuffOuter[0]), f.cuffOuter[1]);
  path.lineTo(x(f.cuffInner[0]), f.cuffInner[1]);
  path.quadraticCurveTo(x(f.innerBend[0]), f.innerBend[1], x(f.armpit[0] - 1), f.armpit[1]);
  path.quadraticCurveTo(x(f.armpit[0] - 16), (f.shoulder[1] + f.armpit[1]) / 2, x(f.shoulder[0] - 1), f.shoulder[1]);
  path.closePath();
  return path;
}

/** Neck opening seen from the front: back neckline above, front neckline below. */
function neckPath(f: FlatPattern, grow = 0): Path2D {
  const nx = f.neck[0] + grow;
  const y = f.neck[1];
  const path = new Path2D();
  path.moveTo(CENTER_X - nx, y);
  path.quadraticCurveTo(CENTER_X, y + 34 - grow * 0.3, CENTER_X + nx, y);
  path.bezierCurveTo(CENTER_X + nx * 0.86, y + (f.neckDrop + grow) * 1.25, CENTER_X - nx * 0.86, y + (f.neckDrop + grow) * 1.25, CENTER_X - nx, y);
  path.closePath();
  return path;
}

function hoodPath(f: FlatPattern): Path2D {
  const [nx, ny] = f.neck;
  const path = new Path2D();
  path.moveTo(CENTER_X - nx - 34, ny + 24);
  path.bezierCurveTo(CENTER_X - nx - 62, ny - 96, CENTER_X - 86, 34, CENTER_X, 34);
  path.bezierCurveTo(CENTER_X + 86, 34, CENTER_X + nx + 62, ny - 96, CENTER_X + nx + 34, ny + 24);
  path.quadraticCurveTo(CENTER_X + nx * 0.7, ny + f.neckDrop + 6, CENTER_X, ny + f.neckDrop + 34);
  path.quadraticCurveTo(CENTER_X - nx * 0.7, ny + f.neckDrop + 6, CENTER_X - nx - 34, ny + 24);
  path.closePath();
  return path;
}

function hoodOpeningPath(f: FlatPattern): Path2D {
  const [nx, ny] = f.neck;
  const path = new Path2D();
  path.moveTo(CENTER_X, ny + f.neckDrop + 6);
  path.bezierCurveTo(CENTER_X - nx * 0.95, ny + 40, CENTER_X - nx * 0.95, 74, CENTER_X, 70);
  path.bezierCurveTo(CENTER_X + nx * 0.95, 74, CENTER_X + nx * 0.95, ny + 40, CENTER_X, ny + f.neckDrop + 6);
  path.closePath();
  return path;
}

/** Soft light and folds. Mid gray = flat fabric; the whole layer is blurred afterwards. */
function drawFolds(ctx: CanvasRenderingContext2D, f: FlatPattern): void {
  const fold = (from: Point, bend: Point, to: Point, width: number, strength: number) => {
    // A shadow with a light beside it reads as one raised crease. Both thin out towards their ends.
    for (const [shift, color] of [[0, `rgba(0,0,0,${strength * 2})`], [width * 0.95, `rgba(255,255,255,${strength * 1.6})`]] as const) {
      const edge = (sideways: number) => {
        ctx.quadraticCurveTo(bend[0] + shift + sideways, bend[1] - shift * 0.5 + sideways * 0.6, ...(sideways > 0 ? to : from));
      };
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(...from);
      edge(width);
      edge(-width);
      ctx.fill();
    }
  };

  ctx.save();
  ctx.clip(bodyPath(f));
  const half = f.armpit[0];
  const round = ctx.createLinearGradient(CENTER_X - half, 0, CENTER_X + half, 0);
  round.addColorStop(0, 'rgba(0,0,0,0.34)');
  round.addColorStop(0.16, 'rgba(0,0,0,0.05)');
  round.addColorStop(0.34, 'rgba(255,255,255,0.08)');
  round.addColorStop(0.62, 'rgba(255,255,255,0.02)');
  round.addColorStop(0.84, 'rgba(0,0,0,0.10)');
  round.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = round;
  ctx.fillRect(0, 0, 900, 960);
  const chest = ctx.createRadialGradient(CENTER_X - 30, f.armpit[1] - 20, 20, CENTER_X, f.armpit[1], half * 1.15);
  chest.addColorStop(0, 'rgba(255,255,255,0.06)');
  chest.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = chest;
  ctx.fillRect(0, 0, 900, 960);

  const [ax, ay] = f.armpit;
  const hemY = f.hem[1];
  const L = CENTER_X - ax;
  const R = CENTER_X + ax;
  fold([L + 4, ay - 6], [L + 70, ay + 34], [L + 150, ay + 44], 15, 0.3);
  fold([L + 2, ay + 22], [L + 52, ay + 92], [L + 104, ay + 190], 16, 0.26);
  fold([L + 4, ay + 70], [L + 26, ay + 180], [L + 40, ay + 300], 14, 0.2);
  fold([R - 4, ay - 4], [R - 78, ay + 26], [R - 160, ay + 60], 15, 0.32);
  fold([R - 2, ay + 26], [R - 46, ay + 110], [R - 112, ay + 176], 16, 0.24);
  fold([R - 6, ay + 84], [R - 30, ay + 190], [R - 34, ay + 330], 14, 0.2);
  fold([CENTER_X - f.neck[0] - 26, f.neck[1] + 40], [L + 74, ay - 90], [L + 40, ay - 24], 13, 0.16);
  fold([CENTER_X + f.neck[0] + 26, f.neck[1] + 40], [R - 78, ay - 84], [R - 44, ay - 22], 13, 0.16);
  fold([CENTER_X - 96, hemY], [CENTER_X - 110, hemY - 130], [CENTER_X - 74, hemY - 250], 20, 0.17);
  fold([CENTER_X + 14, hemY], [CENTER_X + 34, hemY - 100], [CENTER_X + 8, hemY - 190], 22, 0.13);
  fold([CENTER_X + 120, hemY], [CENTER_X + 104, hemY - 150], [CENTER_X + 138, hemY - 280], 20, 0.18);
  ctx.restore();

  if (f.sleeveless) return;
  for (const side of [-1, 1]) {
    const at = (p: Point): Point => [CENTER_X + side * p[0], p[1]];
    ctx.save();
    ctx.clip(sleevePath(f, side));
    const along = (t: number, across: number) => at(onSleeve(f, t, across));
    // Roundness of the tube: stripes that follow the sleeve, light near the outer edge, dark at the inner one
    const stripes = 14;
    for (let k = 0; k < stripes; k++) {
      const across = (k + 0.5) / stripes;
      const light = 0.16 * Math.exp(-(((across - 0.3) / 0.22) ** 2)) - 0.12 * (1 - across) ** 6 - 0.4 * across ** 3;
      const gray = Math.round(128 + 127 * (side < 0 ? light : light - 0.05));
      ctx.strokeStyle = `rgb(${gray},${gray},${gray})`;
      ctx.lineWidth = 18;
      ctx.beginPath();
      for (let t = -0.02; t <= 1.03; t += 0.05) ctx.lineTo(...along(t, across));
      ctx.stroke();
    }
    fold(along(0.12, 1), along(0.2, 0.6), along(0.14, 0.2), 13, 0.26);
    fold(along(0.4, 1), along(0.42, 0.6), along(0.32, 0.25), 13, 0.2);
    if (f.cuffOuter[1] > 600) {
      fold(along(0.52, 1), along(0.56, 0.5), along(0.5, 0.1), 13, 0.26);
      fold(along(0.6, 0.95), along(0.64, 0.5), along(0.62, 0.15), 12, 0.2);
      fold(along(0.86, 0.9), along(0.88, 0.5), along(0.85, 0.1), 11, 0.24);
      fold(along(0.94, 0.95), along(0.95, 0.5), along(0.93, 0.1), 10, 0.22);
    }
    ctx.restore();
  }
}

/** Seams, ribs, collars, pockets: thin crisp lines, only slightly blurred. */
function drawDetails(ctx: CanvasRenderingContext2D, f: FlatPattern, shape: BlankShapeType): void {
  const body = bodyPath(f);
  const line = (path: Path2D, alpha: number, width = 2) => {
    ctx.lineWidth = width;
    ctx.strokeStyle = `rgba(0,0,0,${alpha})`;
    ctx.stroke(path);
    ctx.save();
    ctx.translate(0, width);
    ctx.strokeStyle = `rgba(255,255,255,${alpha * 0.5})`;
    ctx.stroke(path);
    ctx.restore();
  };
  const stitch = (path: Path2D) => {
    ctx.save();
    ctx.setLineDash([5, 3]);
    line(path, 0.26, 1.4);
    ctx.restore();
  };
  const ribs = (clip: Path2D, from: Point, to: Point, dx: number, dy: number) => {
    ctx.save();
    ctx.clip(clip);
    const steps = Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / 6);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(0,0,0,0.24)';
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const x = from[0] + ((to[0] - from[0]) * i) / steps;
      const y = from[1] + ((to[1] - from[1]) * i) / steps;
      ctx.moveTo(x, y);
      ctx.lineTo(x + dx, y + dy);
    }
    ctx.stroke();
    ctx.restore();
  };

  const isPolo = Boolean(f.poloCollar || shape === 'polo');
  const isHoodie = Boolean(f.hooded || shape === 'hoodie');

  if (!f.sleeveless) {
    for (const side of [-1, 1]) {
      const at = (p: Point): Point => [CENTER_X + side * p[0], p[1]];
      const sleeve = sleevePath(f, side);
      const armhole = new Path2D();
      armhole.moveTo(...at(f.shoulder));
      armhole.quadraticCurveTo(CENTER_X + side * (f.armpit[0] - 15), (f.shoulder[1] + f.armpit[1]) / 2, ...at(f.armpit));
      line(armhole, 0.4, 2.4);

      // Cuff: a ribbed band on long sleeves, a double stitch on short ones
      const outer = at(f.cuffOuter);
      const inner = at(f.cuffInner);
      const len = Math.hypot(f.cuffOuter[0] - f.outerBend[0], f.cuffOuter[1] - f.outerBend[1]);
      const back: Point = [(-side * (f.cuffOuter[0] - f.outerBend[0])) / len, (f.outerBend[1] - f.cuffOuter[1]) / len];
      const longSleeve = f.cuffOuter[1] > 600;
      const bands = longSleeve ? [f.ribbed ? 58 : 46] : isPolo ? [22] : [14, 19];
      ctx.save();
      ctx.clip(sleeve);
      for (const band of bands) {
        const seam = new Path2D();
        seam.moveTo(outer[0] + back[0] * band - side * -12, outer[1] + back[1] * band);
        seam.lineTo(inner[0] + back[0] * band - side * 12, inner[1] + back[1] * band);
        if (longSleeve || isPolo) line(seam, 0.4, 2.2);
        else stitch(seam);
      }
      ctx.restore();
      if (longSleeve || isPolo) ribs(sleeve, outer, inner, back[0] * bands[0], back[1] * bands[0]);
    }
  }

  ctx.save();
  ctx.clip(body);
  const hemLine = (lift: number) => {
    const path = new Path2D();
    path.moveTo(CENTER_X - f.hem[0] - 10, f.hem[1] - lift);
    path.quadraticCurveTo(CENTER_X, f.hem[1] + 16 - lift, CENTER_X + f.hem[0] + 10, f.hem[1] - lift);
    return path;
  };
  if (f.ribbed) {
    line(hemLine(56), 0.42, 2.4);
    ribs(body, [CENTER_X - f.hem[0], f.hem[1] - 50], [CENTER_X + f.hem[0], f.hem[1] - 50], 0, 80);
  } else {
    stitch(hemLine(18));
    stitch(hemLine(24));
  }
  ctx.restore();

  if (isHoodie) {
    line(hoodPath(f), 0.42, 2.6);
    ctx.fillStyle = 'rgba(0,0,0,0.72)';
    ctx.fill(hoodOpeningPath(f));
    line(hoodOpeningPath(f), 0.35, 3);
    const seam = new Path2D();
    seam.moveTo(CENTER_X, 34);
    seam.lineTo(CENTER_X, 70);
    line(seam, 0.3);
    for (const side of [-1, 1]) {
      const cord = new Path2D();
      cord.moveTo(CENTER_X + side * 24, f.neck[1] + f.neckDrop - 6);
      cord.quadraticCurveTo(CENTER_X + side * 40, f.neck[1] + f.neckDrop + 70, CENTER_X + side * 32, f.neck[1] + f.neckDrop + 150);
      ctx.lineCap = 'round';
      line(cord, 0.5, 9);
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.stroke(cord);
    }
    const pocket = new Path2D();
    const top = f.hem[1] - 236;
    pocket.moveTo(CENTER_X - 92, top);
    pocket.lineTo(CENTER_X + 92, top);
    pocket.quadraticCurveTo(CENTER_X + 120, top + 84, CENTER_X + 150, top + 104);
    pocket.lineTo(CENTER_X + 150, f.hem[1] - 50);
    pocket.lineTo(CENTER_X - 150, f.hem[1] - 50);
    pocket.lineTo(CENTER_X - 150, top + 104);
    pocket.quadraticCurveTo(CENTER_X - 120, top + 84, CENTER_X - 92, top);
    line(pocket, 0.46, 2.6);
    return;
  }

  // Neck opening with the inside of the back panel, then the collar around it
  const opening = neckPath(f);
  if (!isPolo) {
    const band = f.ribbed ? 24 : 19;
    const outerEdge = neckPath(f, band);
    ctx.save();
    ctx.clip(body);
    ctx.save();
    ctx.clip(outerEdge);
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = 'rgba(0,0,0,0.24)';
    ctx.beginPath();
    for (let i = 0; i <= 64; i++) {
      const angle = (Math.PI * i) / 64;
      ctx.moveTo(CENTER_X, f.neck[1] - 6);
      ctx.lineTo(CENTER_X + Math.cos(angle) * 240, f.neck[1] - 6 + Math.sin(angle) * 240);
    }
    ctx.stroke();
    ctx.restore();
    line(outerEdge, 0.4, 2.4);
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fill(opening);
  line(opening, 0.35, 2.4);
  if (!isPolo) return;

  const y = f.neck[1];
  const front = y + f.neckDrop * 0.94;
  const placket = new Path2D();
  placket.rect(CENTER_X - 15, front - 6, 30, 150);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fill(placket);
  line(placket, 0.4, 2.2);
  for (const by of [front + 40, front + 98]) {
    const button = new Path2D();
    button.arc(CENTER_X, by, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fill(button);
    line(button, 0.6, 1.8);
  }
  for (const side of [-1, 1]) {
    const leaf = new Path2D();
    const x = (dx: number) => CENTER_X + side * dx;
    leaf.moveTo(x(0), y + 6);
    leaf.quadraticCurveTo(x(f.neck[0] * 0.6), y - 12, x(f.neck[0] + 6), y - 8);
    leaf.quadraticCurveTo(x(f.neck[0] + 26), y + 24, x(f.neck[0] + 14), y + 62);
    leaf.lineTo(x(66), front + 52);
    leaf.lineTo(x(6), front - 4);
    leaf.quadraticCurveTo(x(f.neck[0] * 0.86), y + 58, x(f.neck[0] - 16), y + 12);
    leaf.quadraticCurveTo(x(f.neck[0] * 0.5), y + 22, x(0), y + 26);
    leaf.closePath();
    ctx.fillStyle = 'rgb(140,140,140)';
    ctx.fill(leaf);
    line(leaf, 0.44, 2.4);
  }
}

/** Reads the red channel of a gray layer as -1..1 around mid gray. */
function readGrayLayer(ctx: CanvasRenderingContext2D, w: number, h: number): Float32Array {
  const { data } = ctx.getImageData(0, 0, w, h);
  const out = new Float32Array(w * h);
  for (let p = 0; p < out.length; p++) out[p] = (data[p * 4] - 128) / 127;
  return out;
}

const blankCache = new Map<string, CleanSource>();

function pantsBodyPath(kind: 'jogger' | 'shorts' | 'wide' | 'cargo'): Path2D {
  const path = new Path2D();
  if (kind === 'shorts') {
    const topY = 175;
    const crotchY = 565;
    const hemY = 795;
    path.moveTo(CENTER_X - 210, topY);
    path.quadraticCurveTo(CENTER_X, topY + 14, CENTER_X + 210, topY);
    path.quadraticCurveTo(CENTER_X + 245, 370, CENTER_X + 275, hemY);
    path.lineTo(CENTER_X + 38, hemY - 6);
    path.quadraticCurveTo(CENTER_X + 12, crotchY + 34, CENTER_X, crotchY);
    path.quadraticCurveTo(CENTER_X - 12, crotchY + 34, CENTER_X - 38, hemY - 6);
    path.lineTo(CENTER_X - 275, hemY);
    path.quadraticCurveTo(CENTER_X - 245, 370, CENTER_X - 210, topY);
    path.closePath();
    return path;
  }
  const topY = 66;
  const crotchY = 345;
  const hemY = 900;
  const waistW = kind === 'wide' ? 205 : 196;
  const hipW = kind === 'wide' ? 242 : kind === 'cargo' ? 236 : 228;
  const hemOuter = kind === 'jogger' ? 168 : kind === 'wide' ? 250 : 228;
  const hemInner = kind === 'jogger' ? 62 : kind === 'wide' ? 38 : 44;
  path.moveTo(CENTER_X - waistW, topY);
  path.quadraticCurveTo(CENTER_X, topY + 12, CENTER_X + waistW, topY);
  path.bezierCurveTo(CENTER_X + hipW, 240, CENTER_X + hipW, 560, CENTER_X + hemOuter, hemY);
  path.lineTo(CENTER_X + hemInner, hemY);
  path.bezierCurveTo(CENTER_X + hemInner - 6, 620, CENTER_X + 20, crotchY + 50, CENTER_X, crotchY);
  path.bezierCurveTo(CENTER_X - 20, crotchY + 50, CENTER_X - hemInner + 6, 620, CENTER_X - hemInner, hemY);
  path.lineTo(CENTER_X - hemOuter, hemY);
  path.bezierCurveTo(CENTER_X - hipW, 560, CENTER_X - hipW, 240, CENTER_X - waistW, topY);
  path.closePath();
  return path;
}

function drawPantsFoldsAndDetails(
  foldsCtx: CanvasRenderingContext2D,
  detailsCtx: CanvasRenderingContext2D,
  kind: 'jogger' | 'shorts' | 'wide' | 'cargo',
): void {
  const body = pantsBodyPath(kind);
  const topY = kind === 'shorts' ? 175 : 66;
  const crotchY = kind === 'shorts' ? 565 : 345;
  const hemY = kind === 'shorts' ? 795 : 900;

  // Cylinder shading on each leg + subtle hip gradient
  foldsCtx.save();
  foldsCtx.clip(body);
  for (const side of [-1, 1]) {
    const legCx = CENTER_X + side * 124;
    const g = foldsCtx.createLinearGradient(legCx - 115, 0, legCx + 115, 0);
    g.addColorStop(0, 'rgba(0,0,0,0.34)');
    g.addColorStop(0.28, 'rgba(255,255,255,0.09)');
    g.addColorStop(0.65, 'rgba(255,255,255,0.03)');
    g.addColorStop(1, 'rgba(0,0,0,0.34)');
    foldsCtx.fillStyle = g;
    foldsCtx.fillRect(side < 0 ? 0 : CENTER_X, 0, CENTER_X, 960);
  }
  // Crotch shadow
  const cg = foldsCtx.createRadialGradient(CENTER_X, crotchY - 12, 8, CENTER_X, crotchY - 12, 95);
  cg.addColorStop(0, 'rgba(0,0,0,0.36)');
  cg.addColorStop(1, 'rgba(0,0,0,0)');
  foldsCtx.fillStyle = cg;
  foldsCtx.fillRect(0, 0, 900, 960);
  foldsCtx.restore();

  // Crisp seams, waistband, pockets, drawstrings / fly / cargo pockets
  const line = (path: Path2D, alpha: number, width = 2.4) => {
    detailsCtx.lineWidth = width;
    detailsCtx.strokeStyle = `rgba(0,0,0,${alpha})`;
    detailsCtx.stroke(path);
    detailsCtx.save();
    detailsCtx.translate(0, width * 0.8);
    detailsCtx.strokeStyle = `rgba(255,255,255,${alpha * 0.45})`;
    detailsCtx.stroke(path);
    detailsCtx.restore();
  };
  const stitch = (path: Path2D) => {
    detailsCtx.save();
    detailsCtx.setLineDash([5, 3]);
    line(path, 0.28, 1.5);
    detailsCtx.restore();
  };

  detailsCtx.save();
  detailsCtx.clip(body);

  // Waistband seam
  const wbH = kind === 'shorts' ? 60 : 54;
  const wb = new Path2D();
  wb.moveTo(CENTER_X - 240, topY + wbH);
  wb.quadraticCurveTo(CENTER_X, topY + wbH + 10, CENTER_X + 240, topY + wbH);
  line(wb, 0.42, 2.4);

  if (kind === 'jogger' || kind === 'shorts') {
    // Elastic vertical ribs on waistband + drawstring cords
    detailsCtx.lineWidth = 1.6;
    detailsCtx.strokeStyle = 'rgba(0,0,0,0.20)';
    detailsCtx.beginPath();
    for (let x = CENTER_X - 220; x <= CENTER_X + 220; x += 10) {
      detailsCtx.moveTo(x, topY);
      detailsCtx.lineTo(x, topY + wbH + 6);
    }
    detailsCtx.stroke();
    for (const side of [-1, 1]) {
      const cord = new Path2D();
      cord.moveTo(CENTER_X + side * 20, topY + wbH * 0.55);
      cord.quadraticCurveTo(CENTER_X + side * 34, topY + wbH + 75, CENTER_X + side * 24, topY + wbH + 135);
      detailsCtx.lineCap = 'round';
      line(cord, 0.5, 8);
      detailsCtx.lineWidth = 4.5;
      detailsCtx.strokeStyle = 'rgba(255,255,255,0.55)';
      detailsCtx.stroke(cord);
    }
  } else {
    // Structured fly seam + waist button
    const fly = new Path2D();
    fly.moveTo(CENTER_X, topY + wbH);
    fly.lineTo(CENTER_X, crotchY - 35);
    fly.quadraticCurveTo(CENTER_X + 26, crotchY - 40, CENTER_X + 26, topY + wbH);
    line(fly, 0.36, 2.2);
    const btn = new Path2D();
    btn.arc(CENTER_X, topY + wbH * 0.5, 9, 0, Math.PI * 2);
    detailsCtx.fillStyle = 'rgba(255,255,255,0.45)';
    detailsCtx.fill(btn);
    line(btn, 0.55, 2);
  }

  // Slanted side pockets
  for (const side of [-1, 1]) {
    const p = new Path2D();
    p.moveTo(CENTER_X + side * 145, topY + wbH + 10);
    p.quadraticCurveTo(CENTER_X + side * 188, topY + wbH + 70, CENTER_X + side * 218, topY + wbH + 148);
    line(p, 0.38, 2.4);
  }

  // Cargo pockets on outer thighs
  if (kind === 'cargo') {
    for (const side of [-1, 1]) {
      const px = side < 0 ? CENTER_X - 245 : CENTER_X + 165;
      const pkt = new Path2D();
      pkt.roundRect(px, 385, 80, 155, 8);
      detailsCtx.fillStyle = 'rgba(0,0,0,0.06)';
      detailsCtx.fill(pkt);
      line(pkt, 0.42, 2.4);
      const flap = new Path2D();
      flap.moveTo(px, 428);
      flap.lineTo(px + 80, 428);
      line(flap, 0.45, 2.2);
    }
  }

  // Ankle cuffs or twin-stitched hems
  if (kind === 'jogger') {
    const cuff = new Path2D();
    cuff.moveTo(CENTER_X - 260, hemY - 54);
    cuff.lineTo(CENTER_X + 260, hemY - 54);
    line(cuff, 0.42, 2.4);
    detailsCtx.lineWidth = 1.8;
    detailsCtx.strokeStyle = 'rgba(0,0,0,0.22)';
    detailsCtx.beginPath();
    for (let x = CENTER_X - 180; x <= CENTER_X + 180; x += 8) {
      detailsCtx.moveTo(x, hemY - 52);
      detailsCtx.lineTo(x, hemY);
    }
    detailsCtx.stroke();
  } else {
    for (const lift of [18, 25]) {
      const hLine = new Path2D();
      hLine.moveTo(CENTER_X - 290, hemY - lift);
      hLine.lineTo(CENTER_X + 290, hemY - lift);
      stitch(hLine);
    }
  }
  detailsCtx.restore();
}

function drawBlankSource(shape: BlankShapeType, w: number, h: number): CleanSource {
  const f = FLAT_PATTERNS[shape] || OVERSIZE_PATTERN;
  const layer = (fill?: string) => {
    const [canvas, ctx] = newCanvas(w, h);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.scale(w / 900, h / 960);
    ctx.lineJoin = 'round';
    return { canvas, ctx };
  };

  const { canvas, ctx } = layer();
  const folds = layer('rgb(128,128,128)');
  const details = layer('rgb(128,128,128)');

  if (f.pantsKind) {
    const pBody = pantsBodyPath(f.pantsKind);
    ctx.fill(pBody);
    ctx.lineWidth = 1.5;
    ctx.stroke(pBody);
    drawPantsFoldsAndDetails(folds.ctx, details.ctx, f.pantsKind);
  } else {
    const basePaths = f.sleeveless ? [bodyPath(f)] : [bodyPath(f), sleevePath(f, -1), sleevePath(f, 1)];
    for (const path of basePaths) {
      ctx.fill(path);
      // The hairline closes the anti-aliased gap between body and sleeve.
      ctx.lineWidth = 1.5;
      ctx.stroke(path);
    }
    if (f.hooded || shape === 'hoodie') ctx.fill(hoodPath(f));
    if (f.poloCollar || shape === 'polo') {
      ctx.lineWidth = 16;
      ctx.beginPath();
      ctx.moveTo(CENTER_X - f.neck[0] - 4, f.neck[1] + 2);
      ctx.quadraticCurveTo(CENTER_X, f.neck[1] + 14, CENTER_X + f.neck[0] + 4, f.neck[1] + 2);
      ctx.stroke();
    }
    drawFolds(folds.ctx, f);
    drawDetails(details.ctx, f, shape);
  }

  const total = w * h;
  const image = ctx.getImageData(0, 0, w, h);
  const { data } = image;
  const solid = new Float32Array(total);
  for (let p = 0; p < total; p++) solid[p] = data[p * 4 + 3] > 200 ? 1 : 0;
  let foldValue: Float32Array = readGrayLayer(folds.ctx, w, h);
  let foldWeight: Float32Array = solid;
  for (let p = 0; p < total; p++) foldValue[p] *= solid[p];
  for (let pass = 0; pass < 2; pass++) {
    foldValue = boxBlur(foldValue, w, h, (w / 900) * 8);
    foldWeight = boxBlur(foldWeight, w, h, (w / 900) * 8);
  }
  const detail = readGrayLayer(details.ctx, w, h);

  const labL = new Float32Array(total);
  const box: GarmentBox = { minX: w, maxX: 0, minY: h, maxY: 0 };
  let seed = 7;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      const idx = p * 4;
      if (data[idx + 3] < 10) continue;
      if (data[idx + 3] > 160) {
        box.minX = Math.min(box.minX, x);
        box.maxX = Math.max(box.maxX, x);
        box.minY = Math.min(box.minY, y);
        box.maxY = Math.max(box.maxY, y);
      }
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      const cotton = (seed / 0x7fffffff - 0.5) * 0.07 + 0.018 * Math.sin(x * 2.1) * Math.cos(y * 1.7 + x * 0.4);
      const foldLight = foldWeight[p] > 1e-3 ? foldValue[p] / foldWeight[p] : 0;
      const L = clamp(FABRIC_L + 24 * clamp(foldLight * 1.3 + detail[p] * 1.2 + cotton, -0.6, 0.5), 0, 100);
      labL[p] = L;
      data[idx] = data[idx + 1] = data[idx + 2] = L * 2.55;
    }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.putImageData(image, 0, 0);

  const flat = { L: FABRIC_L, a: 0, b: 0 };
  const gray = FABRIC_L * 2.55;
  const an: ShirtSourceAnalysis = {
    canvas,
    width: w,
    height: h,
    data,
    labL,
    labA: new Float32Array(total),
    labB: new Float32Array(total),
    baseR: gray,
    baseG: gray,
    baseB: gray,
    baseL: gray,
    baseLabL: FABRIC_L,
    baseLabA: 0,
    baseLabB: 0,
    baseChroma: 0,
    baseStd: 18,
    baseStdL: 24 / 3.1,
    baseStdAB: 0,
    minFabricL: FABRIC_L - 14,
    maxFabricL: FABRIC_L + 12,
    profDark: flat,
    profMid: flat,
    profLight: flat,
    ...box,
  };
  return { an, mask: new Float32Array(total).fill(1), trusted: true };
}

/** A blank cotton garment drawn from scratch: no picture to download. Shapes are kept, so recoloring is quick. */
export function createProceduralBlankShirt2D(
  shapeType: BlankShapeType,
  colorHex: string,
  width = 900,
  height = 960,
): CleanShirtBase {
  const cacheable = Math.max(width, height) <= 1600;
  const key = `${shapeType}|${width}|${height}`;
  let source = cacheable ? blankCache.get(key) : undefined;
  if (!source) {
    source = drawBlankSource(shapeType, width, height);
    if (cacheable) {
      // Preview + zoom of a few shapes; 4K export canvases are created fresh and GC'd immediately.
      if (blankCache.size >= 4) blankCache.delete(blankCache.keys().next().value!);
      blankCache.set(key, source);
    }
  }
  return toCleanBase(source, colorHex);
}
