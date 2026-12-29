/**
 * Core client-side solid, dark, and uneven-dark-gradient background removal engine.
 * - Runs 100% locally in the browser (or Node tests with synthetic pixel arrays); zero server/AI calls.
 * - Reuses perceptual CIELAB conversion (`rgbToLab`) from `shirt-recolor-engine.ts`.
 * - Estimates a spatially-varying smooth background field (Coons patch + robust 2D IRLS surface)
 *   from the 4 outer borders after rejecting border outliers (objects touching the edge).
 * - Flood-fills from the 4 borders with both background proximity and edge-stopping neighbor gradient,
 *   using dark-region chroma attenuation so noisy dark gradients rely primarily on lightness while
 *   still protecting saturated dark foreground colors.
 * - Soft-feathers anti-aliased boundaries and unmixes background color halos (including black halos)
 *   while preserving enclosed letter counters and dark interior details.
 */
import { rgbToLab } from './shirt-recolor-engine';

export interface RgbaImage {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

export interface TransparencyAnalysis {
  hasTransparency: boolean;
  alreadyCutout: boolean;
  transparentRatio: number;
  borderTransparentRatio: number;
  transparentPixels: number;
  totalPixels: number;
}

export interface SolidBgRemovalOptions {
  /** Độ mạnh xóa nền 0..100 (mặc định 40, càng cao xóa càng mạnh). */
  nguong?: number;
  /** Vá lỗ trong suốt kín bên trong vật thể (mặc định false để giữ ruột chữ O, A). */
  fillEnclosedHoles?: boolean;
}

export interface SolidBgRemovalAsyncOptions extends SolidBgRemovalOptions {
  /** Tín hiệu hủy để dừng lượt tính cũ khi kéo thanh trượt. */
  signal?: AbortSignal;
  /** Thời gian tối đa mỗi nhịp xử lý (ms, mặc định 12ms) trước khi nhường luồng chính. */
  chunkBudgetMs?: number;
}

export interface FillEnclosedHolesOptions {
  /** Ngưỡng alpha dưới mức này được xem là trong suốt (mặc định 128). */
  alphaThreshold?: number;
  /** Ảnh gốc trước khi tách nền (nếu có) để khôi phục đúng màu điểm ảnh trong lỗ vá. */
  original?: RgbaImage;
}

export type SolidBgReason =
  | 'ok'
  | 'complex_background'
  | 'removed_too_much'
  | 'removed_too_little'
  | 'already_transparent';

export interface SolidBgRemovalResult {
  image: RgbaImage;
  /** Nền đủ đơn giản để tin kết quả (false nếu nền nhiều màu, xóa >97%, hoặc gần như không xóa gì). */
  solid: boolean;
  /** Alias rõ nghĩa cùng giá trị với `solid`. */
  confident: boolean;
  /** Đánh giá riêng độ mượt/đơn giản của viền nền (chưa tính tỷ lệ xóa). */
  borderSimple: boolean;
  /** Phần trăm diện tích đã xóa (0..100). */
  removedPercent: number;
  /** Tỷ lệ diện tích đã xóa (0..1). */
  removedRatio: number;
  /** Số điểm ảnh đã bị xóa thành trong suốt (alpha < 128). */
  removedPixels: number;
  totalPixels: number;
  nguong: number;
  alreadyTransparent: boolean;
  reason: SolidBgReason;
}

interface EdgeChannels {
  L: Float32Array;
  a: Float32Array;
  b: Float32Array;
  r: Float32Array;
  g: Float32Array;
  bRgb: Float32Array;
}

interface CornerValues {
  L: number;
  a: number;
  b: number;
  r: number;
  g: number;
  bRgb: number;
}

interface CoonsField {
  n: number;
  top: EdgeChannels;
  bottom: EdgeChannels;
  left: EdgeChannels;
  right: EdgeChannels;
  c00: CornerValues;
  c10: CornerValues;
  c01: CornerValues;
  c11: CornerValues;
}

export interface SolidBackgroundModel {
  readonly kind: 'solid-bg-model';
  readonly width: number;
  readonly height: number;
  readonly data: Uint8ClampedArray;
  readonly labL: Float32Array;
  readonly labA: Float32Array;
  readonly labB: Float32Array;
  readonly bgDistMap: Float32Array;
  readonly field: CoonsField;
  readonly borderSimple: boolean;
  readonly borderNoiseLab: number;
  readonly alreadyTransparent: boolean;
  readonly transparency: TransparencyAnalysis;
}

export const DEFAULT_BG_THRESHOLD = 40;

const MIN_CONFIDENT_REMOVED_PERCENT = 1.0;
const MAX_CONFIDENT_REMOVED_PERCENT = 97.0;
const DEFAULT_CHUNK_MS = 12;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function clampByte(v: number): number {
  return v <= 0 ? 0 : v >= 255 ? 255 : Math.round(v);
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / Math.max(1e-6, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function nowMs(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

function yieldToMain(): Promise<void> {
  const sched = (globalThis as unknown as { scheduler?: { yield?: () => Promise<void> } }).scheduler;
  if (sched && typeof sched.yield === 'function') {
    return sched.yield();
  }
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function createAbortError(): Error {
  const err = new Error('Background removal aborted');
  err.name = 'AbortError';
  return err;
}

function medianOf(arr: number[], fallback = 0): number {
  const len = arr.length;
  if (len === 0) return fallback;
  const sorted = arr.slice().sort((a, b) => a - b);
  const mid = len >> 1;
  return len % 2 === 1 ? sorted[mid] : 0.5 * (sorted[mid - 1] + sorted[mid]);
}

function percentileOf(arr: number[], p: number, fallback = 0): number {
  const len = arr.length;
  if (len === 0) return fallback;
  const sorted = arr.slice().sort((a, b) => a - b);
  const idx = clamp(Math.floor((len - 1) * p), 0, len - 1);
  return sorted[idx];
}

/**
 * Dark-aware perceptual CIELAB distance.
 * In very dark regions (L* < 36), sensor/JPEG noise creates exaggerated (a*, b*) jumps,
 * so small chromatic differences are attenuated and lightness drives the distance.
 * Genuine saturated dark colors (large dAB > 20, e.g. dark navy or deep red) stay protected.
 */
function darkAwareLabDist(
  L1: number,
  a1: number,
  b1: number,
  L2: number,
  a2: number,
  b2: number,
): number {
  const dL = L1 - L2;
  const da = a1 - a2;
  const db = b1 - b2;
  const dAB = Math.hypot(da, db);
  const lMax = L1 > L2 ? L1 : L2;
  if (lMax >= 36) {
    return Math.hypot(dL, dAB);
  }
  const baseW = 0.16 + 0.84 * smoothstep(5, 36, lMax);
  const chromaBoost = dAB > 20 ? smoothstep(20, 38, dAB) * 0.45 : 0;
  const wAB = baseW + chromaBoost > 1 ? 1 : baseW + chromaBoost;
  return Math.hypot(dL, wAB * dAB);
}

function validateRgbaImage(image: RgbaImage): void {
  if (
    !image ||
    !(image.data instanceof Uint8ClampedArray) ||
    !Number.isFinite(image.width) ||
    !Number.isFinite(image.height) ||
    image.width < 1 ||
    image.height < 1 ||
    image.data.length < image.width * image.height * 4
  ) {
    throw new Error('Invalid RGBA image data');
  }
}

/**
 * Checks whether an image already has meaningful transparency (e.g. Canva / PNG cutout).
 */
export function analyzeTransparency(image: RgbaImage): TransparencyAnalysis {
  validateRgbaImage(image);
  const { data, width: w, height: h } = image;
  const totalPixels = w * h;

  let transparentPixels = 0;
  let borderTotal = 0;
  let borderTransparent = 0;

  for (let y = 0; y < h; y++) {
    const isRowBorder = y === 0 || y === h - 1;
    const rowOff = y * w;
    for (let x = 0; x < w; x++) {
      const alpha = data[(rowOff + x) * 4 + 3];
      const isTrans = alpha < 240;
      if (isTrans) transparentPixels++;
      if (isRowBorder || x === 0 || x === w - 1) {
        borderTotal++;
        if (isTrans) borderTransparent++;
      }
    }
  }

  const transparentRatio = totalPixels > 0 ? transparentPixels / totalPixels : 0;
  const borderTransparentRatio = borderTotal > 0 ? borderTransparent / borderTotal : 0;
  const hasTransparency = transparentRatio >= 0.01 || borderTransparentRatio >= 0.1;
  const alreadyCutout = borderTransparentRatio >= 0.2 || transparentRatio >= 0.05;

  return {
    hasTransparency,
    alreadyCutout,
    transparentRatio,
    borderTransparentRatio,
    transparentPixels,
    totalPixels,
  };
}

interface BorderBin {
  edge: 0 | 1 | 2 | 3; // 0=top, 1=right, 2=bottom, 3=left
  idx: number; // 0..n-1 in edge native order (left->right or top->bottom)
  u: number;
  v: number;
  L: number;
  a: number;
  b: number;
  r: number;
  g: number;
  bRgb: number;
  valid: boolean;
  internalMad: number;
}

function sampleRegionBin(
  data: Uint8ClampedArray,
  labL: Float32Array,
  labA: Float32Array,
  labB: Float32Array,
  w: number,
  h: number,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  edge: 0 | 1 | 2 | 3,
  idx: number,
  u: number,
  v: number,
): BorderBin {
  const ls: number[] = [];
  const as: number[] = [];
  const bs: number[] = [];
  const rs: number[] = [];
  const gs: number[] = [];
  const bRs: number[] = [];

  const sx0 = clamp(x0, 0, w - 1);
  const sx1 = clamp(x1, sx0, w - 1);
  const sy0 = clamp(y0, 0, h - 1);
  const sy1 = clamp(y1, sy0, h - 1);

  for (let y = sy0; y <= sy1; y++) {
    const rowOff = y * w;
    for (let x = sx0; x <= sx1; x++) {
      const p = rowOff + x;
      const o = p * 4;
      if (data[o + 3] < 200) continue;
      ls.push(labL[p]);
      as.push(labA[p]);
      bs.push(labB[p]);
      rs.push(data[o]);
      gs.push(data[o + 1]);
      bRs.push(data[o + 2]);
    }
  }

  if (ls.length === 0) {
    return { edge, idx, u, v, L: 0, a: 0, b: 0, r: 0, g: 0, bRgb: 0, valid: false, internalMad: 0 };
  }

  const mL = medianOf(ls);
  const mA = medianOf(as);
  const mB = medianOf(bs);
  const mR = medianOf(rs);
  const mG = medianOf(gs);
  const mBR = medianOf(bRs);

  const devs: number[] = [];
  for (let i = 0; i < ls.length; i++) {
    devs.push(darkAwareLabDist(ls[i], as[i], bs[i], mL, mA, mB));
  }

  return {
    edge,
    idx,
    u,
    v,
    L: mL,
    a: mA,
    b: mB,
    r: mR,
    g: mG,
    bRgb: mBR,
    valid: true,
    internalMad: medianOf(devs, 0),
  };
}

/**
 * Solves a 5x5 linear system Ax = y using Gaussian elimination with partial pivoting.
 */
function solve5x5(A: Float64Array, y: Float64Array, fallbackConst: number): Float64Array {
  const M = new Float64Array(30); // 5 rows x 6 cols (augmented)
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      M[r * 6 + c] = A[r * 5 + c];
    }
    M[r * 6 + 5] = y[r];
  }

  for (let col = 0; col < 5; col++) {
    let pivotRow = col;
    let maxAbs = Math.abs(M[col * 6 + col]);
    for (let r = col + 1; r < 5; r++) {
      const v = Math.abs(M[r * 6 + col]);
      if (v > maxAbs) {
        maxAbs = v;
        pivotRow = r;
      }
    }
    if (maxAbs < 1e-11) {
      return new Float64Array([fallbackConst, 0, 0, 0, 0]);
    }
    if (pivotRow !== col) {
      for (let c = col; c < 6; c++) {
        const tmp = M[col * 6 + c];
        M[col * 6 + c] = M[pivotRow * 6 + c];
        M[pivotRow * 6 + c] = tmp;
      }
    }
    const piv = M[col * 6 + col];
    for (let r = col + 1; r < 5; r++) {
      const factor = M[r * 6 + col] / piv;
      if (factor === 0) continue;
      for (let c = col; c < 6; c++) {
        M[r * 6 + c] -= factor * M[col * 6 + c];
      }
    }
  }

  const x = new Float64Array(5);
  for (let r = 4; r >= 0; r--) {
    let sum = M[r * 6 + 5];
    for (let c = r + 1; c < 5; c++) {
      sum -= M[r * 6 + c] * x[c];
    }
    const diag = M[r * 6 + r];
    if (Math.abs(diag) < 1e-11) {
      return new Float64Array([fallbackConst, 0, 0, 0, 0]);
    }
    x[r] = sum / diag;
  }
  return x;
}

function fitWeightedSurfaceChannel(
  bins: BorderBin[],
  weights: Float64Array,
  getter: (b: BorderBin) => number,
): Float64Array {
  const A = new Float64Array(25);
  const rhs = new Float64Array(5);
  let wSum = 0;
  let valSum = 0;

  for (let i = 0; i < bins.length; i++) {
    const wt = weights[i];
    if (wt <= 0 || !bins[i].valid) continue;
    const cu = bins[i].u - 0.5;
    const cv = bins[i].v - 0.5;
    const val = getter(bins[i]);
    wSum += wt;
    valSum += wt * val;

    const phi0 = 1;
    const phi1 = cu;
    const phi2 = cv;
    const phi3 = cu * cu;
    const phi4 = cv * cv;
    const phi = [phi0, phi1, phi2, phi3, phi4];

    for (let r = 0; r < 5; r++) {
      const wp = wt * phi[r];
      rhs[r] += wp * val;
      for (let c = 0; c < 5; c++) {
        A[r * 5 + c] += wp * phi[c];
      }
    }
  }

  const mean = wSum > 0 ? valSum / wSum : 0;
  // Mild ridge regularization keeps linear/quadratic terms stable even if an entire edge is occluded
  A[0] += 1e-9;
  A[6] += 1e-3 * Math.max(1, wSum * 0.01);
  A[12] += 1e-3 * Math.max(1, wSum * 0.01);
  A[18] += 8e-3 * Math.max(1, wSum * 0.01);
  A[24] += 8e-3 * Math.max(1, wSum * 0.01);

  return solve5x5(A, rhs, mean);
}

function evalSurface(coef: Float64Array, u: number, v: number): number {
  const cu = u - 0.5;
  const cv = v - 0.5;
  return coef[0] + coef[1] * cu + coef[2] * cv + coef[3] * cu * cu + coef[4] * cv * cv;
}

function createEdgeChannels(n: number): EdgeChannels {
  return {
    L: new Float32Array(n),
    a: new Float32Array(n),
    b: new Float32Array(n),
    r: new Float32Array(n),
    g: new Float32Array(n),
    bRgb: new Float32Array(n),
  };
}

function smoothEdgeArray(arr: Float32Array): void {
  const n = arr.length;
  if (n < 3) return;
  const copy = new Float32Array(arr);
  // Smooth interior entries only so corner values on linear gradients have zero inward bias
  for (let i = 1; i < n - 1; i++) {
    arr[i] = 0.25 * copy[i - 1] + 0.5 * copy[i] + 0.25 * copy[i + 1];
  }
}

function smoothEdgeChannels(edge: EdgeChannels): void {
  smoothEdgeArray(edge.L);
  smoothEdgeArray(edge.a);
  smoothEdgeArray(edge.b);
  smoothEdgeArray(edge.r);
  smoothEdgeArray(edge.g);
  smoothEdgeArray(edge.bRgb);
}

function interpEdge(arr: Float32Array, pos: number): number {
  const n = arr.length;
  const i0 = Math.floor(pos);
  if (i0 <= 0) return arr[0];
  if (i0 >= n - 1) return arr[n - 1];
  const f = pos - i0;
  return arr[i0] * (1 - f) + arr[i0 + 1] * f;
}

function evalCoonsChannel(
  top: Float32Array,
  bottom: Float32Array,
  left: Float32Array,
  right: Float32Array,
  c00: number,
  c10: number,
  c01: number,
  c11: number,
  u: number,
  v: number,
  nMinus1: number,
): number {
  const uPos = u * nMinus1;
  const vPos = v * nMinus1;
  const tu = interpEdge(top, uPos);
  const bu = interpEdge(bottom, uPos);
  const lv = interpEdge(left, vPos);
  const rv = interpEdge(right, vPos);
  const omU = 1 - u;
  const omV = 1 - v;
  const corners = omU * omV * c00 + u * omV * c10 + omU * v * c01 + u * v * c11;
  return omV * tu + v * bu + omU * lv + u * rv - corners;
}

function evalCoonsLab(field: CoonsField, u: number, v: number): [number, number, number] {
  const nm1 = field.n - 1;
  const L = clamp(
    evalCoonsChannel(
      field.top.L,
      field.bottom.L,
      field.left.L,
      field.right.L,
      field.c00.L,
      field.c10.L,
      field.c01.L,
      field.c11.L,
      u,
      v,
      nm1,
    ),
    0,
    100,
  );
  const a = clamp(
    evalCoonsChannel(
      field.top.a,
      field.bottom.a,
      field.left.a,
      field.right.a,
      field.c00.a,
      field.c10.a,
      field.c01.a,
      field.c11.a,
      u,
      v,
      nm1,
    ),
    -128,
    128,
  );
  const b = clamp(
    evalCoonsChannel(
      field.top.b,
      field.bottom.b,
      field.left.b,
      field.right.b,
      field.c00.b,
      field.c10.b,
      field.c01.b,
      field.c11.b,
      u,
      v,
      nm1,
    ),
    -128,
    128,
  );
  return [L, a, b];
}

function evalCoonsRgb(field: CoonsField, u: number, v: number): [number, number, number] {
  const nm1 = field.n - 1;
  const r = clamp(
    evalCoonsChannel(
      field.top.r,
      field.bottom.r,
      field.left.r,
      field.right.r,
      field.c00.r,
      field.c10.r,
      field.c01.r,
      field.c11.r,
      u,
      v,
      nm1,
    ),
    0,
    255,
  );
  const g = clamp(
    evalCoonsChannel(
      field.top.g,
      field.bottom.g,
      field.left.g,
      field.right.g,
      field.c00.g,
      field.c10.g,
      field.c01.g,
      field.c11.g,
      u,
      v,
      nm1,
    ),
    0,
    255,
  );
  const b = clamp(
    evalCoonsChannel(
      field.top.bRgb,
      field.bottom.bRgb,
      field.left.bRgb,
      field.right.bRgb,
      field.c00.bRgb,
      field.c10.bRgb,
      field.c01.bRgb,
      field.c11.bRgb,
      u,
      v,
      nm1,
    ),
    0,
    255,
  );
  return [r, g, b];
}

interface BorderFitResult {
  field: CoonsField;
  borderSimple: boolean;
  borderNoiseLab: number;
  alreadyTransparent: boolean;
}

function buildBorderBackgroundField(
  data: Uint8ClampedArray,
  labL: Float32Array,
  labA: Float32Array,
  labB: Float32Array,
  w: number,
  h: number,
): BorderFitResult {
  const minSide = Math.min(w, h);
  const n = clamp(Math.floor(minSide / 3), 4, 28);
  const depth = clamp(Math.floor(minSide / 50), 1, 3);

  // Sample 4 borders in clockwise perimeter order: Top (L->R), Right (T->B), Bottom (R->L), Left (B->T)
  const loop: BorderBin[] = [];
  const halfStepX = n > 1 ? Math.max(1, Math.round((w - 1) / (2 * (n - 1)))) : Math.max(1, w >> 1);
  const halfStepY = n > 1 ? Math.max(1, Math.round((h - 1) / (2 * (n - 1)))) : Math.max(1, h >> 1);

  for (let i = 0; i < n; i++) {
    const u = n > 1 ? i / (n - 1) : 0.5;
    const cx = Math.round(u * (w - 1));
    loop.push(
      sampleRegionBin(data, labL, labA, labB, w, h, cx - halfStepX, cx + halfStepX, 0, depth - 1, 0, i, u, 0),
    );
  }
  for (let i = 0; i < n; i++) {
    const v = n > 1 ? i / (n - 1) : 0.5;
    const cy = Math.round(v * (h - 1));
    loop.push(
      sampleRegionBin(data, labL, labA, labB, w, h, w - depth, w - 1, cy - halfStepY, cy + halfStepY, 1, i, 1, v),
    );
  }
  for (let k = 0; k < n; k++) {
    const i = n - 1 - k;
    const u = n > 1 ? i / (n - 1) : 0.5;
    const cx = Math.round(u * (w - 1));
    loop.push(
      sampleRegionBin(data, labL, labA, labB, w, h, cx - halfStepX, cx + halfStepX, h - depth, h - 1, 2, i, u, 1),
    );
  }
  for (let k = 0; k < n; k++) {
    const i = n - 1 - k;
    const v = n > 1 ? i / (n - 1) : 0.5;
    const cy = Math.round(v * (h - 1));
    loop.push(
      sampleRegionBin(data, labL, labA, labB, w, h, 0, depth - 1, cy - halfStepY, cy + halfStepY, 3, i, 0, v),
    );
  }

  const m = loop.length;
  const validBins = loop.filter((b) => b.valid);
  if (validBins.length < Math.max(4, Math.floor(m * 0.1))) {
    // Border is almost entirely transparent already
    const zeroCorner: CornerValues = { L: 0, a: 0, b: 0, r: 0, g: 0, bRgb: 0 };
    return {
      field: {
        n,
        top: createEdgeChannels(n),
        bottom: createEdgeChannels(n),
        left: createEdgeChannels(n),
        right: createEdgeChannels(n),
        c00: zeroCorner,
        c10: zeroCorner,
        c01: zeroCorner,
        c11: zeroCorner,
      },
      borderSimple: false,
      borderNoiseLab: 0,
      alreadyTransparent: true,
    };
  }

  const borderNoiseLab = medianOf(
    validBins.map((b) => b.internalMad),
    0,
  );

  // 1) Closed-perimeter smooth-cluster segmentation (detects multi-color split borders vs smooth gradients)
  const clusterStepTol = clamp(4.0 * borderNoiseLab + 4.5, 9.5, 14.0);
  const clusterId = new Int32Array(m).fill(-1);
  let nextCluster = 0;

  for (let i = 0; i < m; i++) {
    if (!loop[i].valid) continue;
    const prev = i - 1;
    if (
      prev >= 0 &&
      loop[prev].valid &&
      darkAwareLabDist(loop[prev].L, loop[prev].a, loop[prev].b, loop[i].L, loop[i].a, loop[i].b) <= clusterStepTol
    ) {
      clusterId[i] = clusterId[prev];
    } else {
      clusterId[i] = nextCluster++;
    }
  }

  // Wrap-around merge between last and first perimeter bins if they connect smoothly
  if (
    nextCluster > 1 &&
    loop[0].valid &&
    loop[m - 1].valid &&
    clusterId[0] !== clusterId[m - 1] &&
    darkAwareLabDist(loop[m - 1].L, loop[m - 1].a, loop[m - 1].b, loop[0].L, loop[0].a, loop[0].b) <= clusterStepTol
  ) {
    const oldId = clusterId[m - 1];
    const keepId = clusterId[0];
    for (let i = 0; i < m; i++) {
      if (clusterId[i] === oldId) clusterId[i] = keepId;
    }
  }

  // Compute cluster sizes and median colors
  const clusterBins = new Map<number, BorderBin[]>();
  for (let i = 0; i < m; i++) {
    const cid = clusterId[i];
    if (cid < 0) continue;
    let list = clusterBins.get(cid);
    if (!list) {
      list = [];
      clusterBins.set(cid, list);
    }
    list.push(loop[i]);
  }

  let mainClusterId = -1;
  let mainClusterSize = 0;
  for (const [cid, list] of clusterBins) {
    if (list.length > mainClusterSize) {
      mainClusterSize = list.length;
      mainClusterId = cid;
    }
  }

  const mainList = clusterBins.get(mainClusterId) || validBins;
  const mainMedL = medianOf(mainList.map((b) => b.L));
  const mainMedA = medianOf(mainList.map((b) => b.a));
  const mainMedB = medianOf(mainList.map((b) => b.b));

  // Merge non-adjacent clusters that share essentially the same background color
  // (e.g., an object touching both left & right edges of a solid background)
  const inMainGroup = new Uint8Array(m);
  let mainGroupCount = 0;
  for (const [cid, list] of clusterBins) {
    let belong = cid === mainClusterId;
    if (!belong) {
      const cL = medianOf(list.map((b) => b.L));
      const cA = medianOf(list.map((b) => b.a));
      const cB = medianOf(list.map((b) => b.b));
      if (darkAwareLabDist(cL, cA, cB, mainMedL, mainMedA, mainMedB) <= 10.0) {
        belong = true;
      }
    }
    if (belong) {
      for (let i = 0; i < m; i++) {
        if (clusterId[i] === cid) {
          inMainGroup[i] = 1;
          mainGroupCount++;
        }
      }
    }
  }

  // 2) Fit robust 5-parameter 2D smooth surface S(u, v) using IRLS on the main background group
  const weights = new Float64Array(m);
  const groupLs: number[] = [];
  const groupChromaDevs: number[] = [];
  for (let i = 0; i < m; i++) {
    if (inMainGroup[i]) {
      groupLs.push(loop[i].L);
      groupChromaDevs.push(Math.hypot(loop[i].a - mainMedA, loop[i].b - mainMedB));
    }
  }
  const groupMedL = medianOf(groupLs, mainMedL);
  const groupMadL = medianOf(
    groupLs.map((v) => Math.abs(v - groupMedL)),
    2,
  );
  const groupMadC = medianOf(groupChromaDevs, 2);

  for (let i = 0; i < m; i++) {
    if (!inMainGroup[i]) continue;
    const dL = Math.abs(loop[i].L - groupMedL);
    const dC = Math.hypot(loop[i].a - mainMedA, loop[i].b - mainMedB);
    weights[i] = dL <= Math.max(28, 3.2 * groupMadL) && dC <= Math.max(14, 3.0 * groupMadC) ? 1 : 0.1;
  }

  let coefL = fitWeightedSurfaceChannel(loop, weights, (b) => b.L);
  let coefA = fitWeightedSurfaceChannel(loop, weights, (b) => b.a);
  let coefB = fitWeightedSurfaceChannel(loop, weights, (b) => b.b);

  const residuals = new Float64Array(m);
  let madRes = 2.0;

  for (let iter = 0; iter < 5; iter++) {
    const groupRes: number[] = [];
    for (let i = 0; i < m; i++) {
      if (!loop[i].valid) continue;
      const pL = evalSurface(coefL, loop[i].u, loop[i].v);
      const pA = evalSurface(coefA, loop[i].u, loop[i].v);
      const pB = evalSurface(coefB, loop[i].u, loop[i].v);
      const r = darkAwareLabDist(loop[i].L, loop[i].a, loop[i].b, pL, pA, pB);
      residuals[i] = r;
      if (inMainGroup[i]) groupRes.push(r);
    }
    madRes = Math.max(0.8, medianOf(groupRes, 2.0));
    const cutoff = Math.max(9.0, 4.5 * madRes);

    let activeWeightSum = 0;
    for (let i = 0; i < m; i++) {
      if (!inMainGroup[i]) {
        weights[i] = 0;
        continue;
      }
      const ratio = residuals[i] / cutoff;
      if (ratio >= 1) {
        weights[i] = 0;
      } else {
        const tmp = 1 - ratio * ratio;
        weights[i] = tmp * tmp;
        activeWeightSum += weights[i];
      }
    }
    if (activeWeightSum < 3) break;
    coefL = fitWeightedSurfaceChannel(loop, weights, (b) => b.L);
    coefA = fitWeightedSurfaceChannel(loop, weights, (b) => b.a);
    coefB = fitWeightedSurfaceChannel(loop, weights, (b) => b.b);
  }

  // Fit matching smooth RGB surfaces with the final robust weights (for local halo decontamination)
  const coefR = fitWeightedSurfaceChannel(loop, weights, (b) => b.r);
  const coefG = fitWeightedSurfaceChannel(loop, weights, (b) => b.g);
  const coefBR = fitWeightedSurfaceChannel(loop, weights, (b) => b.bRgb);

  // 3) Evaluate border smoothness / solidness verdict
  const mainResiduals: number[] = [];
  const mainSteps: number[] = [];
  const mainChromaSpreadList: number[] = [];

  for (let i = 0; i < m; i++) {
    if (!inMainGroup[i]) continue;
    const pL = evalSurface(coefL, loop[i].u, loop[i].v);
    const pA = evalSurface(coefA, loop[i].u, loop[i].v);
    const pB = evalSurface(coefB, loop[i].u, loop[i].v);
    const r = darkAwareLabDist(loop[i].L, loop[i].a, loop[i].b, pL, pA, pB);
    residuals[i] = r;
    mainResiduals.push(r);
    mainChromaSpreadList.push(Math.hypot(loop[i].a - mainMedA, loop[i].b - mainMedB));

    const next = (i + 1) % m;
    if (inMainGroup[next] && clusterId[next] === clusterId[i]) {
      mainSteps.push(darkAwareLabDist(loop[i].L, loop[i].a, loop[i].b, loop[next].L, loop[next].a, loop[next].b));
    }
  }

  const mainGroupRatio = mainGroupCount / Math.max(1, validBins.length);
  const inlierFitP85 = percentileOf(mainResiduals, 0.85, 99);
  const inlierChromaP90 = percentileOf(mainChromaSpreadList, 0.9, 99);
  const inlierStepP90 = percentileOf(mainSteps, 0.9, 0);

  const borderSimple =
    mainGroupRatio >= 0.65 &&
    inlierFitP85 <= 11.5 &&
    inlierChromaP90 <= 22.0 &&
    inlierStepP90 <= 8.5;

  // 4) Build the 4 cleaned edge curves (replace outlier border bins with robust 2D surface predictions)
  const top = createEdgeChannels(n);
  const bottom = createEdgeChannels(n);
  const left = createEdgeChannels(n);
  const right = createEdgeChannels(n);
  const edges = [top, right, bottom, left] as const;
  const outlierTol = Math.max(9.5, 3.8 * madRes);

  for (let i = 0; i < m; i++) {
    const bin = loop[i];
    const target = edges[bin.edge];
    const idx = bin.idx;
    const isInlier = bin.valid && inMainGroup[i] === 1 && residuals[i] <= outlierTol;
    if (isInlier) {
      target.L[idx] = bin.L;
      target.a[idx] = bin.a;
      target.b[idx] = bin.b;
      target.r[idx] = bin.r;
      target.g[idx] = bin.g;
      target.bRgb[idx] = bin.bRgb;
    } else {
      target.L[idx] = clamp(evalSurface(coefL, bin.u, bin.v), 0, 100);
      target.a[idx] = clamp(evalSurface(coefA, bin.u, bin.v), -128, 128);
      target.b[idx] = clamp(evalSurface(coefB, bin.u, bin.v), -128, 128);
      target.r[idx] = clamp(evalSurface(coefR, bin.u, bin.v), 0, 255);
      target.g[idx] = clamp(evalSurface(coefG, bin.u, bin.v), 0, 255);
      target.bRgb[idx] = clamp(evalSurface(coefBR, bin.u, bin.v), 0, 255);
    }
  }

  smoothEdgeChannels(top);
  smoothEdgeChannels(bottom);
  smoothEdgeChannels(left);
  smoothEdgeChannels(right);

  const avgCorner = (e1: EdgeChannels, i1: number, e2: EdgeChannels, i2: number): CornerValues => ({
    L: 0.5 * (e1.L[i1] + e2.L[i2]),
    a: 0.5 * (e1.a[i1] + e2.a[i2]),
    b: 0.5 * (e1.b[i1] + e2.b[i2]),
    r: 0.5 * (e1.r[i1] + e2.r[i2]),
    g: 0.5 * (e1.g[i1] + e2.g[i2]),
    bRgb: 0.5 * (e1.bRgb[i1] + e2.bRgb[i2]),
  });

  const field: CoonsField = {
    n,
    top,
    bottom,
    left,
    right,
    c00: avgCorner(top, 0, left, 0),
    c10: avgCorner(top, n - 1, right, 0),
    c01: avgCorner(bottom, 0, left, n - 1),
    c11: avgCorner(bottom, n - 1, right, n - 1),
  };

  return {
    field,
    borderSimple,
    borderNoiseLab,
    alreadyTransparent: false,
  };
}

/**
 * Precomputes CIELAB buffers, border background model, and per-pixel background distance map.
 * Independent of `nguong`, so slider adjustments recompute fast from the original image.
 */
export function analyzeSolidBackground(image: RgbaImage): SolidBackgroundModel {
  validateRgbaImage(image);
  const { width: w, height: h } = image;
  const total = w * h;
  const data = new Uint8ClampedArray(image.data.subarray(0, total * 4));
  const transparency = analyzeTransparency({ data, width: w, height: h });

  const labL = new Float32Array(total);
  const labA = new Float32Array(total);
  const labB = new Float32Array(total);

  for (let p = 0; p < total; p++) {
    const o = p * 4;
    if (data[o + 3] < 16) continue;
    const [L, a, b] = rgbToLab(data[o], data[o + 1], data[o + 2]);
    labL[p] = L;
    labA[p] = a;
    labB[p] = b;
  }

  const fit = buildBorderBackgroundField(data, labL, labA, labB, w, h);
  const bgDistMap = new Float32Array(total);

  if (!fit.alreadyTransparent) {
    const invW = w > 1 ? 1 / (w - 1) : 0;
    const invH = h > 1 ? 1 / (h - 1) : 0;
    for (let y = 0; y < h; y++) {
      const v = y * invH;
      const rowOff = y * w;
      for (let x = 0; x < w; x++) {
        const p = rowOff + x;
        if (data[p * 4 + 3] < 16) {
          bgDistMap[p] = 0;
          continue;
        }
        const [bgL, bgA, bgB] = evalCoonsLab(fit.field, x * invW, v);
        bgDistMap[p] = darkAwareLabDist(labL[p], labA[p], labB[p], bgL, bgA, bgB);
      }
    }
  }

  return {
    kind: 'solid-bg-model',
    width: w,
    height: h,
    data,
    labL,
    labA,
    labB,
    bgDistMap,
    field: fit.field,
    borderSimple: fit.borderSimple,
    borderNoiseLab: fit.borderNoiseLab,
    alreadyTransparent: fit.alreadyTransparent,
    transparency,
  };
}

/**
 * Chunked async version of `analyzeSolidBackground` that yields periodically so the UI stays smooth.
 */
export async function analyzeSolidBackgroundAsync(
  image: RgbaImage,
  signal?: AbortSignal,
  chunkBudgetMs = DEFAULT_CHUNK_MS,
): Promise<SolidBackgroundModel> {
  validateRgbaImage(image);
  if (signal?.aborted) throw createAbortError();

  const { width: w, height: h } = image;
  const total = w * h;
  const data = new Uint8ClampedArray(image.data.subarray(0, total * 4));
  const transparency = analyzeTransparency({ data, width: w, height: h });

  const labL = new Float32Array(total);
  const labA = new Float32Array(total);
  const labB = new Float32Array(total);

  let sliceStart = nowMs();
  for (let y = 0; y < h; y++) {
    const rowOff = y * w;
    for (let x = 0; x < w; x++) {
      const p = rowOff + x;
      const o = p * 4;
      if (data[o + 3] < 16) continue;
      const [L, a, b] = rgbToLab(data[o], data[o + 1], data[o + 2]);
      labL[p] = L;
      labA[p] = a;
      labB[p] = b;
    }
    if ((y & 31) === 31 && nowMs() - sliceStart >= chunkBudgetMs) {
      await yieldToMain();
      if (signal?.aborted) throw createAbortError();
      sliceStart = nowMs();
    }
  }

  const fit = buildBorderBackgroundField(data, labL, labA, labB, w, h);
  const bgDistMap = new Float32Array(total);

  if (!fit.alreadyTransparent) {
    const invW = w > 1 ? 1 / (w - 1) : 0;
    const invH = h > 1 ? 1 / (h - 1) : 0;
    for (let y = 0; y < h; y++) {
      const v = y * invH;
      const rowOff = y * w;
      for (let x = 0; x < w; x++) {
        const p = rowOff + x;
        if (data[p * 4 + 3] < 16) {
          bgDistMap[p] = 0;
          continue;
        }
        const [bgL, bgA, bgB] = evalCoonsLab(fit.field, x * invW, v);
        bgDistMap[p] = darkAwareLabDist(labL[p], labA[p], labB[p], bgL, bgA, bgB);
      }
      if ((y & 31) === 31 && nowMs() - sliceStart >= chunkBudgetMs) {
        await yieldToMain();
        if (signal?.aborted) throw createAbortError();
        sliceStart = nowMs();
      }
    }
  }

  return {
    kind: 'solid-bg-model',
    width: w,
    height: h,
    data,
    labL,
    labA,
    labB,
    bgDistMap,
    field: fit.field,
    borderSimple: fit.borderSimple,
    borderNoiseLab: fit.borderNoiseLab,
    alreadyTransparent: fit.alreadyTransparent,
    transparency,
  };
}

/**
 * Flat near-black backdrop (studio black): the field barely varies, so a tighter tolerance keeps
 * dark objects (navy, charcoal) that would otherwise be eaten at the default strength.
 */
function flatDarkScale(field: CoonsField): number {
  let lo = Infinity;
  let hi = -Infinity;
  for (const edge of [field.top, field.bottom, field.left, field.right]) {
    for (let i = 0; i < edge.L.length; i++) {
      if (edge.L[i] < lo) lo = edge.L[i];
      if (edge.L[i] > hi) hi = edge.L[i];
    }
  }
  return hi < 8 && hi - lo < 4 ? 0.7 : 1;
}

function computeThresholds(nguongRaw: number, borderNoiseLab: number, scale: number): {
  nguong: number;
  tolBg: number;
  tolStep: number;
  softHi: number;
} {
  const nguong = clamp(Number.isFinite(nguongRaw) ? nguongRaw : DEFAULT_BG_THRESHOLD, 0, 100);
  const t = nguong / 100;
  const noisePad = clamp(borderNoiseLab * 1.4, 0, 5.5) * smoothstep(0, 15, nguong);
  const tolBg = (1.0 + 35.0 * t + 12.0 * t * t) * scale + noisePad;
  const tolStep = (1.0 + 25.0 * t + 10.0 * t * t) * scale + noisePad * 0.9;
  const softHi = tolBg * 1.55 + 3.5;
  return { nguong, tolBg, tolStep, softHi };
}

function seedBorderBfs(
  model: SolidBackgroundModel,
  tolBg: number,
  bgMask: Uint8Array,
  queue: Int32Array,
): number {
  const { width: w, height: h, data, bgDistMap } = model;
  let qTail = 0;

  const trySeed = (p: number) => {
    if (bgMask[p]) return;
    if (data[p * 4 + 3] >= 16 && bgDistMap[p] <= tolBg) {
      bgMask[p] = 1;
      queue[qTail++] = p;
    }
  };

  for (let x = 0; x < w; x++) {
    trySeed(x);
    if (h > 1) trySeed((h - 1) * w + x);
  }
  for (let y = 1; y < h - 1; y++) {
    trySeed(y * w);
    if (w > 1) trySeed(y * w + (w - 1));
  }
  return qTail;
}

function expandBfsStep(
  model: SolidBackgroundModel,
  cur: number,
  tolBg: number,
  tolStep: number,
  bgMask: Uint8Array,
  queue: Int32Array,
  qTail: number,
): number {
  const { width: w, height: h, data, labL, labA, labB, bgDistMap } = model;
  const cx = cur % w;
  const cy = (cur - cx) / w;
  const cL = labL[cur];
  const cA = labA[cur];
  const cB = labB[cur];

  const tryPush = (n: number) => {
    if (bgMask[n]) return;
    if (data[n * 4 + 3] < 16) return;
    if (bgDistMap[n] > tolBg) return;
    if (darkAwareLabDist(cL, cA, cB, labL[n], labA[n], labB[n]) <= tolStep) {
      bgMask[n] = 1;
      queue[qTail++] = n;
    }
  };

  if (cx > 0) tryPush(cur - 1);
  if (cx + 1 < w) tryPush(cur + 1);
  if (cy > 0) tryPush(cur - w);
  if (cy + 1 < h) tryPush(cur + w);
  return qTail;
}

function absorbIsolatedBgSpecks(model: SolidBackgroundModel, bgMask: Uint8Array, tolBg: number): void {
  const { width: w, height: h, bgDistMap, data } = model;
  for (let y = 1; y < h - 1; y++) {
    const rowOff = y * w;
    for (let x = 1; x < w - 1; x++) {
      const p = rowOff + x;
      if (bgMask[p] || data[p * 4 + 3] < 16 || bgDistMap[p] > tolBg) continue;
      if (bgMask[p - 1] && bgMask[p + 1] && bgMask[p - w] && bgMask[p + w]) {
        bgMask[p] = 1;
      }
    }
  }
}

function hasBgNeighbor8(bgMask: Uint8Array, w: number, h: number, x: number, y: number, p: number): boolean {
  const left = x > 0;
  const right = x + 1 < w;
  const up = y > 0;
  const down = y + 1 < h;
  if (left && bgMask[p - 1]) return true;
  if (right && bgMask[p + 1]) return true;
  if (up && bgMask[p - w]) return true;
  if (down && bgMask[p + w]) return true;
  if (up && left && bgMask[p - w - 1]) return true;
  if (up && right && bgMask[p - w + 1]) return true;
  if (down && left && bgMask[p + w - 1]) return true;
  if (down && right && bgMask[p + w + 1]) return true;
  return false;
}

/**
 * Finds the strongest foreground neighbor in a 3x3 window using `bgDistMap` alone
 * (100% independent of `nguong` so rim alpha stays strictly monotone in `nguong`).
 */
function findStrongestFgNeighbor(
  bgDistMap: Float32Array,
  data: Uint8ClampedArray,
  w: number,
  h: number,
  x: number,
  y: number,
): number {
  let bestP = -1;
  let bestDist = -1;
  const y0 = y > 0 ? y - 1 : 0;
  const y1 = y + 1 < h ? y + 1 : h - 1;
  const x0 = x > 0 ? x - 1 : 0;
  const x1 = x + 1 < w ? x + 1 : w - 1;

  for (let ny = y0; ny <= y1; ny++) {
    const rowOff = ny * w;
    for (let nx = x0; nx <= x1; nx++) {
      if (nx === x && ny === y) continue;
      const np = rowOff + nx;
      if (data[np * 4 + 3] < 200) continue;
      const d = bgDistMap[np];
      if (d > bestDist) {
        bestDist = d;
        bestP = np;
      }
    }
  }
  return bestP;
}

function renderRowFeatherAndHalo(
  model: SolidBackgroundModel,
  bgMask: Uint8Array,
  out: Uint8ClampedArray,
  y: number,
  tolBg: number,
  softHi: number,
): number {
  const { width: w, height: h, data, bgDistMap, field } = model;
  const invW = w > 1 ? 1 / (w - 1) : 0;
  const v = h > 1 ? y / (h - 1) : 0;
  const rowOff = y * w;
  let rowRemoved = 0;

  for (let x = 0; x < w; x++) {
    const p = rowOff + x;
    const o = p * 4;
    const srcA = data[o + 3];

    if (bgMask[p]) {
      out[o] = 0;
      out[o + 1] = 0;
      out[o + 2] = 0;
      out[o + 3] = 0;
      if (srcA >= 128) rowRemoved++;
      continue;
    }

    if (srcA < 16 || !hasBgNeighbor8(bgMask, w, h, x, y, p)) {
      out[o] = data[o];
      out[o + 1] = data[o + 1];
      out[o + 2] = data[o + 2];
      out[o + 3] = srcA;
      continue;
    }

    // Rim pixel adjacent to removed background: compute soft alpha and unmix background halo
    const r = data[o];
    const g = data[o + 1];
    const b = data[o + 2];
    const dBg = bgDistMap[p];
    const distAlpha = smoothstep(tolBg, softHi, dBg);

    const [bgR, bgG, bgB] = evalCoonsRgb(field, x * invW, v);
    const fgP = findStrongestFgNeighbor(bgDistMap, data, w, h, x, y);

    let collinearAlpha = 1;
    let hasFgRef = false;
    let fR = r;
    let fG = g;
    let fB = b;

    if (fgP >= 0 && bgDistMap[fgP] >= Math.max(24, dBg * 1.15)) {
      const fo = fgP * 4;
      fR = data[fo];
      fG = data[fo + 1];
      fB = data[fo + 2];
      hasFgRef = true;

      const sR = fR - bgR;
      const sG = fG - bgG;
      const sB = fB - bgB;
      const segSq = sR * sR + sG * sG + sB * sB;
      if (segSq >= 900) {
        const cR = r - bgR;
        const cG = g - bgG;
        const cB = b - bgB;
        const tProj = (cR * sR + cG * sG + cB * sB) / segSq;
        if (tProj > 0.05 && tProj < 0.94) {
          const pR = cR - tProj * sR;
          const pG = cG - tProj * sG;
          const pB = cB - tProj * sB;
          const perpSq = pR * pR + pG * pG + pB * pB;
          // Collinear anti-aliased transition pixel between local background B and foreground F
          if (perpSq <= 0.04 * segSq) {
            collinearAlpha = tProj;
          }
        }
      }
    }

    const alphaScale = distAlpha < collinearAlpha ? distAlpha : collinearAlpha;
    const newA = Math.round(srcA * alphaScale);

    if (newA <= 4) {
      out[o] = 0;
      out[o + 1] = 0;
      out[o + 2] = 0;
      out[o + 3] = 0;
      if (srcA >= 128) rowRemoved++;
      continue;
    }

    if (alphaScale < 0.98) {
      // Unmix background pigment: C = a*F + (1-a)*B  =>  F = B + (C - B) / a
      // Works identically for white, colored, and pure black/dark-gradient halos!
      const safeA = alphaScale > 0.22 ? alphaScale : 0.22;
      let uR = clamp(bgR + (r - bgR) / safeA, 0, 255);
      let uG = clamp(bgG + (g - bgG) / safeA, 0, 255);
      let uB = clamp(bgB + (b - bgB) / safeA, 0, 255);

      if (hasFgRef && alphaScale < 0.65) {
        const refBlend = (1 - smoothstep(0.15, 0.65, alphaScale)) * 0.65;
        uR = uR * (1 - refBlend) + fR * refBlend;
        uG = uG * (1 - refBlend) + fG * refBlend;
        uB = uB * (1 - refBlend) + fB * refBlend;
      }

      out[o] = clampByte(uR);
      out[o + 1] = clampByte(uG);
      out[o + 2] = clampByte(uB);
      out[o + 3] = newA;
    } else {
      out[o] = r;
      out[o + 1] = g;
      out[o + 2] = b;
      out[o + 3] = newA;
    }

    if (srcA >= 128 && newA < 128) rowRemoved++;
  }

  return rowRemoved;
}

/**
 * Fills enclosed transparent holes (alpha < threshold not connected to the 4 outer borders)
 * back to opaque. Useful for garment cutouts (prevents holes in white shirts),
 * and OFF by default for prints/text so letter counters (O, A, B) stay transparent if cut out.
 */
export function fillEnclosedHoles(image: RgbaImage, options?: FillEnclosedHolesOptions): RgbaImage {
  validateRgbaImage(image);
  const { width: w, height: h } = image;
  const total = w * h;
  const out = new Uint8ClampedArray(image.data.subarray(0, total * 4));
  const thresh = clamp(options?.alphaThreshold ?? 128, 1, 255);
  const original =
    options?.original &&
    options.original.width === w &&
    options.original.height === h &&
    options.original.data.length >= total * 4
      ? options.original.data
      : null;

  const exterior = new Uint8Array(total);
  const queue = new Int32Array(total);
  let qHead = 0;
  let qTail = 0;

  const trySeed = (p: number) => {
    if (exterior[p]) return;
    if (out[p * 4 + 3] < thresh) {
      exterior[p] = 1;
      queue[qTail++] = p;
    }
  };

  for (let x = 0; x < w; x++) {
    trySeed(x);
    if (h > 1) trySeed((h - 1) * w + x);
  }
  for (let y = 1; y < h - 1; y++) {
    trySeed(y * w);
    if (w > 1) trySeed(y * w + (w - 1));
  }

  while (qHead < qTail) {
    const cur = queue[qHead++];
    const cx = cur % w;
    const cy = (cur - cx) / w;
    if (cx > 0) trySeed(cur - 1);
    if (cx + 1 < w) trySeed(cur + 1);
    if (cy > 0) trySeed(cur - w);
    if (cy + 1 < h) trySeed(cur + w);
  }

  // Collect enclosed hole pixels needing color inpainting (if no original RGB is available)
  const needsInpaint: number[] = [];
  const filledMask = new Uint8Array(total);

  for (let p = 0; p < total; p++) {
    const o = p * 4;
    if (out[o + 3] >= thresh) {
      filledMask[p] = 1;
      continue;
    }
    if (exterior[p]) continue;

    if (original && original[o + 3] >= thresh) {
      out[o] = original[o];
      out[o + 1] = original[o + 1];
      out[o + 2] = original[o + 2];
      out[o + 3] = 255;
      filledMask[p] = 1;
    } else if (out[o] !== 0 || out[o + 1] !== 0 || out[o + 2] !== 0) {
      out[o + 3] = 255;
      filledMask[p] = 1;
    } else {
      needsInpaint.push(p);
    }
  }

  // Propagate RGB inward from surrounding opaque pixels for zeroed enclosed holes
  if (needsInpaint.length > 0) {
    let remaining = needsInpaint;
    let safety = Math.max(w, h);
    while (remaining.length > 0 && safety-- > 0) {
      const nextRemaining: number[] = [];
      const newlyFilled: Array<{ p: number; r: number; g: number; b: number }> = [];

      for (let i = 0; i < remaining.length; i++) {
        const p = remaining[i];
        const x = p % w;
        const y = (p - x) / w;
        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let cnt = 0;

        if (x > 0 && filledMask[p - 1]) {
          const no = (p - 1) * 4;
          rSum += out[no];
          gSum += out[no + 1];
          bSum += out[no + 2];
          cnt++;
        }
        if (x + 1 < w && filledMask[p + 1]) {
          const no = (p + 1) * 4;
          rSum += out[no];
          gSum += out[no + 1];
          bSum += out[no + 2];
          cnt++;
        }
        if (y > 0 && filledMask[p - w]) {
          const no = (p - w) * 4;
          rSum += out[no];
          gSum += out[no + 1];
          bSum += out[no + 2];
          cnt++;
        }
        if (y + 1 < h && filledMask[p + w]) {
          const no = (p + w) * 4;
          rSum += out[no];
          gSum += out[no + 1];
          bSum += out[no + 2];
          cnt++;
        }

        if (cnt > 0) {
          newlyFilled.push({ p, r: Math.round(rSum / cnt), g: Math.round(gSum / cnt), b: Math.round(bSum / cnt) });
        } else {
          nextRemaining.push(p);
        }
      }

      if (newlyFilled.length === 0) {
        // Fallback if no opaque neighbors exist at all
        for (let i = 0; i < nextRemaining.length; i++) {
          out[nextRemaining[i] * 4 + 3] = 255;
        }
        break;
      }

      for (let i = 0; i < newlyFilled.length; i++) {
        const item = newlyFilled[i];
        const o = item.p * 4;
        out[o] = item.r;
        out[o + 1] = item.g;
        out[o + 2] = item.b;
        out[o + 3] = 255;
        filledMask[item.p] = 1;
      }
      remaining = nextRemaining;
    }
  }

  return { data: out, width: w, height: h };
}

function finalizeResult(
  model: SolidBackgroundModel,
  outData: Uint8ClampedArray,
  removedPixels: number,
  nguong: number,
  shouldFillHoles: boolean,
): SolidBgRemovalResult {
  const { width: w, height: h } = model;
  const totalPixels = w * h;
  let finalImage: RgbaImage = { data: outData, width: w, height: h };

  if (shouldFillHoles) {
    finalImage = fillEnclosedHoles(finalImage, {
      original: { data: model.data, width: w, height: h },
    });
    // Recount removed pixels after hole filling
    let recount = 0;
    for (let p = 0; p < totalPixels; p++) {
      const o = p * 4;
      if (model.data[o + 3] >= 128 && finalImage.data[o + 3] < 128) recount++;
    }
    removedPixels = recount;
  }

  const removedRatio = totalPixels > 0 ? removedPixels / totalPixels : 0;
  const removedPercent = Math.round(removedRatio * 10000) / 100;

  let reason: SolidBgReason = 'ok';
  if (!model.borderSimple) {
    reason = 'complex_background';
  } else if (removedPercent > MAX_CONFIDENT_REMOVED_PERCENT) {
    reason = 'removed_too_much';
  } else if (removedPercent < MIN_CONFIDENT_REMOVED_PERCENT) {
    reason = 'removed_too_little';
  }

  const solid = reason === 'ok';

  return {
    image: finalImage,
    solid,
    confident: solid,
    borderSimple: model.borderSimple,
    removedPercent,
    removedRatio,
    removedPixels,
    totalPixels,
    nguong,
    alreadyTransparent: false,
    reason,
  };
}

function isModel(input: RgbaImage | SolidBackgroundModel): input is SolidBackgroundModel {
  return (input as SolidBackgroundModel)?.kind === 'solid-bg-model';
}

/**
 * Removes solid, dark, or uneven-dark-gradient background from an RGBA image synchronously.
 * Does not mutate the input pixel array.
 */
export function removeSolidBackground(
  input: RgbaImage | SolidBackgroundModel,
  options?: SolidBgRemovalOptions,
): SolidBgRemovalResult {
  const model = isModel(input) ? input : analyzeSolidBackground(input);
  const { width: w, height: h } = model;
  const totalPixels = w * h;
  const { nguong, tolBg, tolStep, softHi } = computeThresholds(
    options?.nguong ?? DEFAULT_BG_THRESHOLD,
    model.borderNoiseLab,
    flatDarkScale(model.field),
  );

  if (model.alreadyTransparent) {
    return {
      image: { data: new Uint8ClampedArray(model.data), width: w, height: h },
      solid: true,
      confident: true,
      borderSimple: true,
      removedPercent: 0,
      removedRatio: 0,
      removedPixels: 0,
      totalPixels,
      nguong,
      alreadyTransparent: true,
      reason: 'already_transparent',
    };
  }

  const bgMask = new Uint8Array(totalPixels);
  const queue = new Int32Array(totalPixels);
  let qHead = 0;
  let qTail = seedBorderBfs(model, tolBg, bgMask, queue);

  while (qHead < qTail) {
    qTail = expandBfsStep(model, queue[qHead++], tolBg, tolStep, bgMask, queue, qTail);
  }

  absorbIsolatedBgSpecks(model, bgMask, tolBg);

  const out = new Uint8ClampedArray(totalPixels * 4);
  let removedPixels = 0;
  for (let y = 0; y < h; y++) {
    removedPixels += renderRowFeatherAndHalo(model, bgMask, out, y, tolBg, softHi);
  }

  return finalizeResult(model, out, removedPixels, nguong, options?.fillEnclosedHoles === true);
}

/**
 * Non-blocking chunked async version of `removeSolidBackground`.
 * Produces bit-for-bit identical pixels to `removeSolidBackground` while yielding
 * every ~12ms so mobile/desktop UI stays responsive and supports cancellation via `signal`.
 */
export async function removeSolidBackgroundAsync(
  input: RgbaImage | SolidBackgroundModel,
  options?: SolidBgRemovalAsyncOptions,
): Promise<SolidBgRemovalResult> {
  const signal = options?.signal;
  const chunkBudgetMs = clamp(options?.chunkBudgetMs ?? DEFAULT_CHUNK_MS, 4, 50);
  if (signal?.aborted) throw createAbortError();

  const model = isModel(input) ? input : await analyzeSolidBackgroundAsync(input, signal, chunkBudgetMs);
  if (signal?.aborted) throw createAbortError();

  const { width: w, height: h } = model;
  const totalPixels = w * h;
  const { nguong, tolBg, tolStep, softHi } = computeThresholds(
    options?.nguong ?? DEFAULT_BG_THRESHOLD,
    model.borderNoiseLab,
    flatDarkScale(model.field),
  );

  if (model.alreadyTransparent) {
    return {
      image: { data: new Uint8ClampedArray(model.data), width: w, height: h },
      solid: true,
      confident: true,
      borderSimple: true,
      removedPercent: 0,
      removedRatio: 0,
      removedPixels: 0,
      totalPixels,
      nguong,
      alreadyTransparent: true,
      reason: 'already_transparent',
    };
  }

  const bgMask = new Uint8Array(totalPixels);
  const queue = new Int32Array(totalPixels);
  let qHead = 0;
  let qTail = seedBorderBfs(model, tolBg, bgMask, queue);

  let sliceStart = nowMs();
  let ops = 0;
  while (qHead < qTail) {
    qTail = expandBfsStep(model, queue[qHead++], tolBg, tolStep, bgMask, queue, qTail);
    ops++;
    if ((ops & 32767) === 0 && nowMs() - sliceStart >= chunkBudgetMs) {
      await yieldToMain();
      if (signal?.aborted) throw createAbortError();
      sliceStart = nowMs();
    }
  }

  absorbIsolatedBgSpecks(model, bgMask, tolBg);

  const out = new Uint8ClampedArray(totalPixels * 4);
  let removedPixels = 0;
  for (let y = 0; y < h; y++) {
    removedPixels += renderRowFeatherAndHalo(model, bgMask, out, y, tolBg, softHi);
    if ((y & 31) === 31 && nowMs() - sliceStart >= chunkBudgetMs) {
      await yieldToMain();
      if (signal?.aborted) throw createAbortError();
      sliceStart = nowMs();
    }
  }

  return finalizeResult(model, out, removedPixels, nguong, options?.fillEnclosedHoles === true);
}
