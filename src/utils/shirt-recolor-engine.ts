/**
 * ITSME Studio-Grade On-Site Shirt Fabric Recolor Engine
 * - Stored strictly on GitHub + Cloudflare (zero heavy code in Google Sheet!)
 * - 2-Pass Exterior-Seeded Flood-Fill + Perceptual Chromaticity Segmentation:
 *   1) Samples outer garment fabric (sleeves, hem, shoulders, collar) outside chest print zone
 *   2) Runs connected BFS flood-fill from garment exterior so dark outlines / white highlights
 *      trapped INSIDE artwork stay 100% protected!
 *   3) Optional conservative interior-gap rescue for open letters/logos (e.g. inside "O", "E", "A")
 *   4) Anti-aliased 3x3 mask feathering + cached Float32Array mask (<15ms color switching!)
 *   5) Photorealistic cotton DTG fold shading across Black <-> White <-> Pastel <-> Dark colors.
 */

export interface ShirtSourceAnalysis {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  data: Uint8ClampedArray;
  baseR: number;
  baseG: number;
  baseB: number;
  baseL: number;
  baseChroma: number;
  baseStd: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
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

/**
 * Analyzes a transparent-cutout T-shirt image once and extracts robust cotton fabric statistics.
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

  let minX = width;
  let maxX = 0;
  let minY = height;
  let maxY = 0;
  for (let y = 0; y < height; y += 2) {
    const rowOff = y * width;
    for (let x = 0; x < width; x += 2) {
      if (data[(rowOff + x) * 4 + 3] > 160) {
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

  // Sample outer garment regions (sleeves, hem, side seams, shoulders) strictly outside central artwork area
  const rVals: number[] = [];
  const gVals: number[] = [];
  const bVals: number[] = [];
  const lVals: number[] = [];

  for (let y = minY; y <= maxY; y += 3) {
    const ny = (y - minY) / bh;
    const rowOff = y * width;
    for (let x = minX; x <= maxX; x += 3) {
      const nx = (x - minX) / bw;
      const inChestArtwork = nx > 0.22 && nx < 0.78 && ny > 0.16 && ny < 0.76;
      if (inChestArtwork) continue;
      const idx = (rowOff + x) * 4;
      if (data[idx + 3] < 220) continue;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      rVals.push(r);
      gVals.push(g);
      bVals.push(b);
      lVals.push(0.299 * r + 0.587 * g + 0.114 * b);
    }
  }

  const median = (arr: number[], fb: number) => {
    if (arr.length === 0) return fb;
    const sorted = [...arr].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)];
  };

  const baseR = median(rVals, 30);
  const baseG = median(gVals, 30);
  const baseB = median(bVals, 30);
  const baseL = 0.299 * baseR + 0.587 * baseG + 0.114 * baseB;
  const baseChroma = Math.max(baseR, baseG, baseB) - Math.min(baseR, baseG, baseB);

  let variance = 0;
  for (let i = 0; i < lVals.length; i++) {
    const d = lVals[i] - baseL;
    variance += d * d;
  }
  const baseStd = lVals.length > 0 ? Math.sqrt(variance / lVals.length) : 18;

  return {
    canvas,
    width,
    height,
    data,
    baseR,
    baseG,
    baseB,
    baseL,
    baseChroma,
    baseStd,
    minX,
    maxX,
    minY,
    maxY,
  };
}

/**
 * Computes a smooth [0..1] fabric segmentation mask using:
 * 1) Chromaticity-aware fabric likelihood (tolerates deep fabric folds, rejects print pigments)
 * 2) Exterior-seeded 4-connected BFS flood-fill (protects dark outlines / white highlights inside artwork)
 * 3) Optional inner-letter fabric gap rescue
 * 4) 3x3 edge feathering to remove jagged print halos
 */
export function buildFabricMask(
  an: ShirtSourceAnalysis,
  sensitivity: number,
  fillInnerGaps = true,
): Float32Array {
  const { width: w, height: h, data: sData } = an;
  const total = w * h;
  const rawScore = new Float32Array(total);
  const bw = Math.max(1, an.maxX - an.minX);
  const bh = Math.max(1, an.maxY - an.minY);

  // Normalized chromaticity of base fabric (invariant to cotton fold brightness!)
  const baseSum = Math.max(18, an.baseR + an.baseG + an.baseB);
  const baseCR = an.baseR / baseSum;
  const baseCG = an.baseG / baseSum;
  const baseCB = an.baseB / baseSum;
  const isNeutralFabric = an.baseChroma < 26;

  // Higher `sensitivity` slider = MORE protection for artwork (stricter fabric match inside chest)
  // Invert intuitively for users: slider 18..68 where 40 is balanced
  const chestTol = Math.max(14, 82 - sensitivity);

  // Pass 1: Compute per-pixel fabric similarity score [0..1]
  for (let y = 0; y < h; y++) {
    const ny = (y - an.minY) / bh;
    const rowOff = y * w;
    for (let x = 0; x < w; x++) {
      const pIdx = rowOff + x;
      const idx = pIdx * 4;
      const alpha = sData[idx + 3];
      if (alpha < 10) continue;

      const r = sData[idx];
      const g = sData[idx + 1];
      const b = sData[idx + 2];
      const nx = (x - an.minX) / bw;

      const pixL = 0.299 * r + 0.587 * g + 0.114 * b;
      const pixChroma = Math.max(r, g, b) - Math.min(r, g, b);
      const dL = Math.abs(pixL - an.baseL);
      const chromaDiff = Math.abs(pixChroma - an.baseChroma);

      // Pure hue/chromaticity distance (tiny for wrinkles of the same cloth, huge for colored prints!)
      const pSum = Math.max(18, r + g + b);
      const hueDist =
        (Math.abs(r / pSum - baseCR) + Math.abs(g / pSum - baseCG) + Math.abs(b / pSum - baseCB)) *
        220;

      // For neutral shirts (Black/White/Cream/Gray), any noticeable saturation is almost certainly print ink
      const satPenalty = isNeutralFabric ? Math.max(0, pixChroma - (an.baseChroma + 10)) * 1.45 : chromaDiff * 0.9;

      // Combined perceptual fabric distance: prioritizes hue/chroma strongly, tolerates fold shadows
      const foldForgiveness = Math.max(1.0, Math.min(1.65, an.baseStd / 16));
      const fabricDist = dL / (1.35 * foldForgiveness) + hueDist * 0.95 + satPenalty;

      const inChest = nx > 0.20 && nx < 0.80 && ny > 0.14 && ny < 0.79;
      const low = inChest ? chestTol * 0.62 : chestTol * 1.35;
      const high = inChest ? chestTol * 1.15 : chestTol * 2.45;

      if (fabricDist <= low) {
        rawScore[pIdx] = 1;
      } else if (fabricDist < high) {
        const t = (fabricDist - low) / Math.max(1, high - low);
        rawScore[pIdx] = 1 - t * t * (3 - 2 * t);
      } else {
        rawScore[pIdx] = 0;
      }
    }
  }

  // Pass 2: Exterior-Seeded Connected Flood-Fill (BFS)
  // Prevents black outlines / white highlights sealed INSIDE artwork from turning into shirt fabric!
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let qHead = 0;
  let qTail = 0;

  for (let y = an.minY; y <= an.maxY; y++) {
    const ny = (y - an.minY) / bh;
    const rowOff = y * w;
    for (let x = an.minX; x <= an.maxX; x++) {
      const nx = (x - an.minX) / bw;
      // Seed from sleeves, collar outer rim, side body & lower hem outside chest print core
      const outsidePrintCore = nx <= 0.21 || nx >= 0.79 || ny <= 0.15 || ny >= 0.79;
      if (!outsidePrintCore) continue;
      const pIdx = rowOff + x;
      if (rawScore[pIdx] >= 0.35 && !visited[pIdx]) {
        visited[pIdx] = 1;
        queue[qTail++] = pIdx;
      }
    }
  }

  // BFS expansion across connected fabric pixels
  while (qHead < qTail) {
    const cur = queue[qHead++];
    const cx = cur % w;
    const cy = (cur - cx) / w;

    if (cx > 0) {
      const n = cur - 1;
      if (!visited[n] && rawScore[n] >= 0.24) {
        visited[n] = 1;
        queue[qTail++] = n;
      }
    }
    if (cx + 1 < w) {
      const n = cur + 1;
      if (!visited[n] && rawScore[n] >= 0.24) {
        visited[n] = 1;
        queue[qTail++] = n;
      }
    }
    if (cy > 0) {
      const n = cur - w;
      if (!visited[n] && rawScore[n] >= 0.24) {
        visited[n] = 1;
        queue[qTail++] = n;
      }
    }
    if (cy + 1 < h) {
      const n = cur + w;
      if (!visited[n] && rawScore[n] >= 0.24) {
        visited[n] = 1;
        queue[qTail++] = n;
      }
    }
  }

  // Combine BFS connected fabric + optional tight inner-gap rescue (for enclosed holes in letters like O/A/E)
  const mask = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    if (visited[i]) {
      mask[i] = rawScore[i];
    } else if (fillInnerGaps && rawScore[i] >= 0.92) {
      // Very tight match to true fabric color -> likely enclosed letter hole (e.g. inside 'O' or 'E')
      mask[i] = rawScore[i] * 0.95;
    } else {
      mask[i] = 0;
    }
  }

  // Pass 3: Soft 3x3 anti-aliasing feather ONLY along mask boundary pixels (preserves crisp interior artwork)
  const feathered = new Float32Array(total);
  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const i = row + x;
      const c = mask[i];
      // Fast skip uniform interior fabric or solid interior print
      const sumNeighbors =
        mask[i - 1] + mask[i + 1] + mask[i - w] + mask[i + w];
      if (c === 1 && sumNeighbors === 4) {
        feathered[i] = 1;
      } else if (c === 0 && sumNeighbors === 0) {
        feathered[i] = 0;
      } else {
        const diag =
          mask[i - w - 1] + mask[i - w + 1] + mask[i + w - 1] + mask[i + w + 1];
        feathered[i] = (c * 4 + sumNeighbors * 2 + diag) / 16;
      }
    }
  }

  return feathered;
}

/**
 * Renders the recolored shirt using a precomputed fabric mask (<15ms!).
 * Preserves authentic cotton folds across dark-to-light and light-to-dark transitions.
 */
export function renderRecoloredShirt(
  an: ShirtSourceAnalysis,
  mask: Float32Array,
  targetHex: string,
  targetCanvas?: HTMLCanvasElement,
): HTMLCanvasElement {
  const { width: w, height: h, data: sData } = an;
  const outCanvas = targetCanvas || document.createElement('canvas');
  if (outCanvas.width !== w) outCanvas.width = w;
  if (outCanvas.height !== h) outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d')!;
  const outImgData = outCtx.createImageData(w, h);
  const dData = outImgData.data;

  const [tR, tG, tB] = hexToRgb(targetHex);
  const targetL = 0.299 * tR + 0.587 * tG + 0.114 * tB;
  const shadeScale = Math.max(an.baseStd * 3.2, 34);

  const total = w * h;
  for (let p = 0; p < total; p++) {
    const idx = p * 4;
    const alpha = sData[idx + 3];
    if (alpha < 10) {
      dData[idx + 3] = 0;
      continue;
    }

    const r = sData[idx];
    const g = sData[idx + 1];
    const b = sData[idx + 2];
    const fw = mask[p];

    if (fw <= 0.005) {
      dData[idx] = r;
      dData[idx + 1] = g;
      dData[idx + 2] = b;
      dData[idx + 3] = alpha;
      continue;
    }

    const pixL = 0.299 * r + 0.587 * g + 0.114 * b;
    const rel = Math.max(-0.46, Math.min(0.46, (pixL - an.baseL) / shadeScale));

    let nR: number;
    let nG: number;
    let nB: number;

    if (targetL > 190) {
      // Bright cotton (White / Cream): clean luminous highlights & crisp soft folds
      const factor = 1 + rel * 0.20;
      const lift = rel * 14;
      nR = clampByte(tR * factor + lift);
      nG = clampByte(tG * factor + lift);
      nB = clampByte(tB * factor + lift);
    } else if (targetL < 55) {
      // Deep dark cotton (Black / Navy / Burgundy): preserve subtle light sheen on folds
      const factor = 1 + rel * 0.52;
      const hi = rel > 0 ? rel * 36 : rel * 10;
      nR = clampByte(tR * factor + hi);
      nG = clampByte(tG * factor + hi);
      nB = clampByte(tB * factor + hi);
    } else {
      // Mid-tone & pastel cotton (Gray, Forest, Coffee, Pink, Cobalt)
      const factor = 1 + rel * 0.34;
      const hi = rel * 20;
      nR = clampByte(tR * factor + hi);
      nG = clampByte(tG * factor + hi);
      nB = clampByte(tB * factor + hi);
    }

    dData[idx] = clampByte(r * (1 - fw) + nR * fw);
    dData[idx + 1] = clampByte(g * (1 - fw) + nG * fw);
    dData[idx + 2] = clampByte(b * (1 - fw) + nB * fw);
    dData[idx + 3] = alpha;
  }

  outCtx.putImageData(outImgData, 0, 0);
  return outCanvas;
}
