/**
 * Zero-dependency, ISO/IEC 18004 standard Print-Grade QR Code Engine (Versions 1–40, ECC Level H).
 * Produces:
 *  - Infinitely scalable Vector SVG (300mm artboard, merged crisp path, zero hairline gaps)
 *  - Ultra-HD zero-blur PNG (integer pixels per module + injected PNG pHYs 300 DPI metadata)
 * Ready for Standee (80x180cm), Banner, and Backdrop (1x2m / 2x4m) commercial printing.
 */

export type PrintQrPresetSize = 2048 | 4096 | 6000;

export interface PrintQrRenderResult {
  blob: Blob;
  actualWidth: number;
  actualHeight: number;
  moduleCount: number;
  dpi: number;
  printSizeCm300Dpi: number;
  printSizeCm150Dpi: number;
}

export interface QrMatrix {
  version: number;
  size: number;
  modules: Uint8Array; // 1 = dark, 0 = light, row-major [row * size + col]
}

// ISO/IEC 18004 Table 9 — Error Correction Level H (30% recovery) for Versions 1..40
const ECC_CODEWORDS_PER_BLOCK_H = [
  0,
  17, 28, 22, 16, 22, 28, 26, 26, 24, 28,
  24, 28, 22, 24, 24, 30, 28, 28, 26, 28,
  30, 24, 30, 30, 30, 30, 30, 30, 30, 30,
  30, 30, 30, 30, 30, 30, 30, 30, 30, 30,
];

const NUM_ERROR_CORRECTION_BLOCKS_H = [
  0,
  1, 1, 2, 4, 4, 4, 5, 6, 8, 8,
  11, 11, 16, 16, 18, 16, 19, 21, 25, 25,
  25, 34, 30, 32, 35, 37, 40, 42, 45, 48,
  51, 54, 57, 60, 63, 66, 70, 74, 77, 81,
];

function getNumRawDataModules(ver: number): number {
  let result = (16 * ver + 128) * ver + 64;
  if (ver >= 2) {
    const numAlign = Math.floor(ver / 7) + 2;
    result -= (25 * numAlign - 10) * numAlign - 55;
    if (ver >= 7) result -= 36;
  }
  return result;
}

function getNumDataCodewordsH(ver: number): number {
  return (
    Math.floor(getNumRawDataModules(ver) / 8) -
    ECC_CODEWORDS_PER_BLOCK_H[ver] * NUM_ERROR_CORRECTION_BLOCKS_H[ver]
  );
}

function getAlignmentPatternPositions(ver: number): number[] {
  if (ver === 1) return [];
  const numAlign = Math.floor(ver / 7) + 2;
  const step =
    ver === 32 ? 26 : Math.ceil((ver * 4 + 4) / (numAlign * 2 - 2)) * 2;
  const result = [6];
  for (let pos = ver * 4 + 10; result.length < numAlign; pos -= step) {
    result.splice(1, 0, pos);
  }
  return result;
}

function gfMultiply(x: number, y: number): number {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z;
}

function rsComputeDivisor(degree: number): Uint8Array {
  const result = new Uint8Array(degree);
  result[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < degree; j++) {
      result[j] = gfMultiply(result[j], root);
      if (j + 1 < degree) result[j] ^= result[j + 1];
    }
    root = gfMultiply(root, 0x02);
  }
  return result;
}

function rsComputeRemainder(data: Uint8Array, divisor: Uint8Array): Uint8Array {
  const result = new Uint8Array(divisor.length);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ result[0];
    result.copyWithin(0, 1);
    result[result.length - 1] = 0;
    for (let j = 0; j < divisor.length; j++) {
      result[j] ^= gfMultiply(divisor[j], factor);
    }
  }
  return result;
}

function appendBits(val: number, len: number, bb: number[]): void {
  for (let i = len - 1; i >= 0; i--) {
    bb.push((val >>> i) & 1);
  }
}

function utf8ToBytes(str: string): Uint8Array {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str);
  }
  const encoded = unescape(encodeURIComponent(str));
  const out = new Uint8Array(encoded.length);
  for (let i = 0; i < encoded.length; i++) out[i] = encoded.charCodeAt(i);
  return out;
}

function encodeByteDataCodewordsH(bytes: Uint8Array): { version: number; dataCodewords: Uint8Array } {
  let version = 0;
  for (let ver = 1; ver <= 40; ver++) {
    const ccBits = ver <= 9 ? 8 : 16;
    const neededBits = 4 + ccBits + bytes.length * 8;
    const capacityBits = getNumDataCodewordsH(ver) * 8;
    if (neededBits <= capacityBits) {
      version = ver;
      break;
    }
  }
  if (version === 0) {
    throw new Error('Nội dung link quá dài để tạo mã QR chuẩn Level H.');
  }

  const dataCapacityBits = getNumDataCodewordsH(version) * 8;
  const bb: number[] = [];
  // Mode indicator: 0100 (Byte mode)
  appendBits(0x4, 4, bb);
  // Character count indicator
  appendBits(bytes.length, version <= 9 ? 8 : 16, bb);
  // Byte payload
  for (let i = 0; i < bytes.length; i++) {
    appendBits(bytes[i], 8, bb);
  }
  // Terminator (up to 4 zero bits)
  appendBits(0, Math.min(4, dataCapacityBits - bb.length), bb);
  // Pad to byte boundary
  appendBits(0, (8 - (bb.length % 8)) % 8, bb);
  // Alternating pad codewords 0xEC, 0x11
  for (let padByte = 0xec; bb.length < dataCapacityBits; padByte ^= 0xec ^ 0x11) {
    appendBits(padByte, 8, bb);
  }

  const dataCodewords = new Uint8Array(bb.length / 8);
  for (let i = 0; i < bb.length; i++) {
    dataCodewords[i >>> 3] |= bb[i] << (7 - (i & 7));
  }
  return { version, dataCodewords };
}

function addEccAndInterleaveH(version: number, data: Uint8Array): Uint8Array {
  const numBlocks = NUM_ERROR_CORRECTION_BLOCKS_H[version];
  const blockEccLen = ECC_CODEWORDS_PER_BLOCK_H[version];
  const rawCodewords = Math.floor(getNumRawDataModules(version) / 8);
  const numShortBlocks = numBlocks - (rawCodewords % numBlocks);
  const shortBlockLen = Math.floor(rawCodewords / numBlocks);

  const blocks: Uint8Array[] = [];
  const rsDiv = rsComputeDivisor(blockEccLen);
  let k = 0;
  for (let i = 0; i < numBlocks; i++) {
    const datLen = shortBlockLen - blockEccLen + (i < numShortBlocks ? 0 : 1);
    const dat = data.subarray(k, k + datLen);
    k += datLen;
    const ecc = rsComputeRemainder(dat, rsDiv);
    const block = new Uint8Array(shortBlockLen + 1);
    block.set(dat, 0);
    if (i < numShortBlocks) {
      // Pad placeholder at index datLen so ECC aligns across all blocks
      block.set(ecc, datLen + 1);
    } else {
      block.set(ecc, datLen);
    }
    blocks.push(block);
  }

  const result = new Uint8Array(rawCodewords);
  let outIdx = 0;
  const maxBlockLen = blocks[0].length;
  for (let i = 0; i < maxBlockLen; i++) {
    for (let j = 0; j < blocks.length; j++) {
      if (i !== shortBlockLen - blockEccLen || j >= numShortBlocks) {
        result[outIdx++] = blocks[j][i];
      }
    }
  }
  return result;
}

export function createQrMatrixH(text: string): QrMatrix {
  const bytes = utf8ToBytes(text);
  const { version, dataCodewords } = encodeByteDataCodewordsH(bytes);
  const allCodewords = addEccAndInterleaveH(version, dataCodewords);

  const size = version * 4 + 17;
  const modules = new Uint8Array(size * size);
  const isFunction = new Uint8Array(size * size);

  const setFn = (x: number, y: number, dark: boolean) => {
    const idx = y * size + x;
    modules[idx] = dark ? 1 : 0;
    isFunction[idx] = 1;
  };

  const drawFinder = (cx: number, cy: number) => {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const xx = cx + dx;
        const yy = cy + dy;
        if (xx >= 0 && xx < size && yy >= 0 && yy < size) {
          const dist = Math.max(Math.abs(dx), Math.abs(dy));
          setFn(xx, yy, dist !== 2 && dist !== 4);
        }
      }
    }
  };

  const drawAlignment = (cx: number, cy: number) => {
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        setFn(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      }
    }
  };

  const drawFormatBits = (mask: number) => {
    // Error correction Level H format indicator bits = 0b10 (2)
    const data = (2 << 3) | mask;
    let rem = data;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    const bits = ((data << 10) | rem) ^ 0x5412;

    for (let i = 0; i <= 5; i++) setFn(8, i, ((bits >>> i) & 1) !== 0);
    setFn(8, 7, ((bits >>> 6) & 1) !== 0);
    setFn(8, 8, ((bits >>> 7) & 1) !== 0);
    setFn(7, 8, ((bits >>> 8) & 1) !== 0);
    for (let i = 9; i < 15; i++) setFn(14 - i, 8, ((bits >>> i) & 1) !== 0);

    for (let i = 0; i < 8; i++) setFn(size - 1 - i, 8, ((bits >>> i) & 1) !== 0);
    for (let i = 8; i < 15; i++) setFn(8, size - 15 + i, ((bits >>> i) & 1) !== 0);
    setFn(8, size - 8, true); // Dark module
  };

  // 1. Timing patterns
  for (let i = 0; i < size; i++) {
    setFn(6, i, i % 2 === 0);
    setFn(i, 6, i % 2 === 0);
  }
  // 2. Finder patterns
  drawFinder(3, 3);
  drawFinder(size - 4, 3);
  drawFinder(3, size - 4);
  // 3. Alignment patterns
  const alignPos = getAlignmentPatternPositions(version);
  for (let i = 0; i < alignPos.length; i++) {
    for (let j = 0; j < alignPos.length; j++) {
      if (
        !(i === 0 && j === 0) &&
        !(i === 0 && j === alignPos.length - 1) &&
        !(i === alignPos.length - 1 && j === 0)
      ) {
        drawAlignment(alignPos[i], alignPos[j]);
      }
    }
  }
  // 4. Dummy format bits (reserves modules) & Version bits (v >= 7)
  drawFormatBits(0);
  if (version >= 7) {
    let rem = version;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    const bits = (version << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const dark = ((bits >>> i) & 1) !== 0;
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      setFn(a, b, dark);
      setFn(b, a, dark);
    }
  }

  // 5. Place codewords in ISO/IEC 18004 upward/downward zigzag
  let bitIdx = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - vert : vert;
        const idx = y * size + x;
        if (!isFunction[idx] && bitIdx < allCodewords.length * 8) {
          modules[idx] = ((allCodewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1);
          bitIdx++;
        }
      }
    }
  }

  // 6. Apply & evaluate all 8 ISO/IEC 18004 mask patterns; pick minimum penalty
  const applyMask = (mask: number) => {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const idx = y * size + x;
        if (isFunction[idx]) continue;
        let invert = false;
        switch (mask) {
          case 0: invert = (x + y) % 2 === 0; break;
          case 1: invert = y % 2 === 0; break;
          case 2: invert = x % 3 === 0; break;
          case 3: invert = (x + y) % 3 === 0; break;
          case 4: invert = (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0; break;
          case 5: invert = ((x * y) % 2) + ((x * y) % 3) === 0; break;
          case 6: invert = (((x * y) % 2) + ((x * y) % 3)) % 2 === 0; break;
          case 7: invert = (((x + y) % 2) + ((x * y) % 3)) % 2 === 0; break;
        }
        if (invert) modules[idx] ^= 1;
      }
    }
  };

  const countFinderPatterns = (runHistory: number[]): number => {
    const n = runHistory[1];
    const core =
      n > 0 &&
      runHistory[2] === n &&
      runHistory[3] === n * 3 &&
      runHistory[4] === n &&
      runHistory[5] === n;
    return (
      (core && runHistory[0] >= n * 4 && runHistory[6] >= n ? 1 : 0) +
      (core && runHistory[6] >= n * 4 && runHistory[0] >= n ? 1 : 0)
    );
  };

  const pushRun = (len: number, runHistory: number[]) => {
    if (runHistory[0] === 0) len += size;
    runHistory.pop();
    runHistory.unshift(len);
  };

  const calcPenalty = (): number => {
    let result = 0;
    // Rule 1 & 3: Horizontal runs
    for (let y = 0; y < size; y++) {
      let runColor = 0;
      let runX = 0;
      const runHistory = [0, 0, 0, 0, 0, 0, 0];
      for (let x = 0; x < size; x++) {
        const c = modules[y * size + x];
        if (c === runColor) {
          runX++;
          if (runX === 5) result += 3;
          else if (runX > 5) result += 1;
        } else {
          pushRun(runX, runHistory);
          if (!runColor) result += countFinderPatterns(runHistory) * 40;
          runColor = c;
          runX = 1;
        }
      }
      if (runColor) {
        pushRun(runX, runHistory);
        runX = 0;
      }
      runX += size;
      pushRun(runX, runHistory);
      result += countFinderPatterns(runHistory) * 40;
    }
    // Rule 1 & 3: Vertical runs
    for (let x = 0; x < size; x++) {
      let runColor = 0;
      let runY = 0;
      const runHistory = [0, 0, 0, 0, 0, 0, 0];
      for (let y = 0; y < size; y++) {
        const c = modules[y * size + x];
        if (c === runColor) {
          runY++;
          if (runY === 5) result += 3;
          else if (runY > 5) result += 1;
        } else {
          pushRun(runY, runHistory);
          if (!runColor) result += countFinderPatterns(runHistory) * 40;
          runColor = c;
          runY = 1;
        }
      }
      if (runColor) {
        pushRun(runY, runHistory);
        runY = 0;
      }
      runY += size;
      pushRun(runY, runHistory);
      result += countFinderPatterns(runHistory) * 40;
    }
    // Rule 2: 2x2 blocks
    for (let y = 0; y < size - 1; y++) {
      for (let x = 0; x < size - 1; x++) {
        const c = modules[y * size + x];
        if (
          c === modules[y * size + x + 1] &&
          c === modules[(y + 1) * size + x] &&
          c === modules[(y + 1) * size + x + 1]
        ) {
          result += 3;
        }
      }
    }
    // Rule 4: Dark/light balance
    let dark = 0;
    for (let i = 0; i < modules.length; i++) dark += modules[i];
    const total = size * size;
    const k = Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1;
    result += Math.max(0, k) * 10;
    return result;
  };

  let bestMask = 0;
  let minPenalty = Infinity;
  for (let m = 0; m < 8; m++) {
    applyMask(m);
    drawFormatBits(m);
    const p = calcPenalty();
    if (p < minPenalty) {
      minPenalty = p;
      bestMask = m;
    }
    applyMask(m); // Undo
  }
  applyMask(bestMask);
  drawFormatBits(bestMask);

  return { version, size, modules };
}

// ==================== PNG 300 DPI METADATA INJECTOR ====================

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC32_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * Injects an exact PNG pHYs chunk (default 300 DPI = 11811 pixels/meter) right after IHDR
 * so print shops (CorelDRAW / Photoshop / Illustrator) read true 300 DPI print metadata.
 */
function injectPngDpi(pngBytes: Uint8Array, dpi = 300): Uint8Array {
  if (pngBytes.length < 33 || pngBytes[0] !== 0x89 || pngBytes[1] !== 0x50) {
    return pngBytes;
  }
  const ppm = Math.round(dpi / 0.0254); // 300 DPI => 11811 px/m
  const chunkData = new Uint8Array(4 + 9);
  chunkData[0] = 0x70; // p
  chunkData[1] = 0x48; // H
  chunkData[2] = 0x59; // Y
  chunkData[3] = 0x73; // s
  const view = new DataView(chunkData.buffer);
  view.setUint32(4, ppm, false);
  view.setUint32(8, ppm, false);
  chunkData[12] = 1; // unit = meter

  const chunkCrc = crc32(chunkData);
  const fullChunk = new Uint8Array(4 + 4 + 9 + 4);
  const fullView = new DataView(fullChunk.buffer);
  fullView.setUint32(0, 9, false);
  fullChunk.set(chunkData, 4);
  fullView.setUint32(17, chunkCrc, false);

  const insertPos = 33;
  const out = new Uint8Array(pngBytes.length + fullChunk.length);
  out.set(pngBytes.subarray(0, insertPos), 0);
  out.set(fullChunk, insertPos);
  out.set(pngBytes.subarray(insertPos), insertPos + fullChunk.length);
  return out;
}

// ==================== PUBLIC PRINT EXPORT APIs ====================

/**
 * Generates an ultra-sharp, zero-blur PNG Blob using exact integer pixels per QR module,
 * pure #FFFFFF quiet zone, #000000 modules, and embedded 300 DPI print metadata.
 */
export async function generatePrintQrPng(
  text: string,
  targetPx: number = 4096,
  opts?: { marginModules?: number; dpi?: number; foreground?: string; background?: string },
): Promise<PrintQrRenderResult> {
  const margin = Math.max(2, opts?.marginModules ?? 4);
  const dpi = opts?.dpi ?? 300;
  const fg = opts?.foreground || '#000000';
  const bg = opts?.background || '#ffffff';

  const qr = createQrMatrixH(text);
  const size = qr.size;
  const data = qr.modules;
  const totalModules = size + margin * 2;

  const scale = Math.max(4, Math.ceil(targetPx / totalModules));
  const actualPx = totalModules * scale;

  const canvas = document.createElement('canvas');
  canvas.width = actualPx;
  canvas.height = actualPx;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Trình duyệt không hỗ trợ Canvas 2D để xuất ảnh QR.');

  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, actualPx, actualPx);

  ctx.fillStyle = fg;
  for (let row = 0; row < size; row++) {
    let runStart = -1;
    for (let col = 0; col <= size; col++) {
      const dark = col < size && data[row * size + col] === 1;
      if (dark && runStart === -1) {
        runStart = col;
      } else if (!dark && runStart !== -1) {
        ctx.fillRect(
          (runStart + margin) * scale,
          (row + margin) * scale,
          (col - runStart) * scale,
          scale,
        );
        runStart = -1;
      }
    }
  }

  const rawBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error('Không thể xuất ảnh PNG từ Canvas.'));
    }, 'image/png');
  });

  const rawBytes = new Uint8Array(await rawBlob.arrayBuffer());
  const dpiBytes = injectPngDpi(rawBytes, dpi);
  const finalBlob = new Blob([dpiBytes.buffer as ArrayBuffer], { type: 'image/png' });

  return {
    blob: finalBlob,
    actualWidth: actualPx,
    actualHeight: actualPx,
    moduleCount: size,
    dpi,
    printSizeCm300Dpi: Math.round((actualPx / 300) * 2.54 * 10) / 10,
    printSizeCm150Dpi: Math.round((actualPx / 150) * 2.54 * 10) / 10,
  };
}

/**
 * Generates an infinitely scalable Vector SVG string for print shops (CorelDRAW / Adobe Illustrator / Canva).
 * Merges horizontal module runs into a single clean vector <path> so there are zero hairline gaps at any scale.
 */
export function generatePrintQrSvg(
  text: string,
  opts?: { marginModules?: number; physicalMm?: number; foreground?: string; background?: string },
): string {
  const margin = Math.max(2, opts?.marginModules ?? 4);
  const physicalMm = opts?.physicalMm ?? 300;
  const fg = opts?.foreground || '#000000';
  const bg = opts?.background || '#ffffff';

  const qr = createQrMatrixH(text);
  const size = qr.size;
  const data = qr.modules;
  const totalModules = size + margin * 2;

  const segments: string[] = [];
  for (let row = 0; row < size; row++) {
    let runStart = -1;
    for (let col = 0; col <= size; col++) {
      const dark = col < size && data[row * size + col] === 1;
      if (dark && runStart === -1) {
        runStart = col;
      } else if (!dark && runStart !== -1) {
        const w = col - runStart;
        segments.push(`M${runStart + margin} ${row + margin}h${w}v1h-${w}z`);
        runStart = -1;
      }
    }
  }

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${physicalMm}mm" height="${physicalMm}mm" viewBox="0 0 ${totalModules} ${totalModules}" shape-rendering="crispEdges" role="img" aria-label="ITSME Print QR Code">`,
    `  <rect width="100%" height="100%" fill="${bg}"/>`,
    `  <path fill="${fg}" d="${segments.join('')}"/>`,
    `</svg>`,
  ].join('\n');
}

/**
 * Fast crisp local SVG data URL for live preview inside Admin (zero third-party API dependency).
 */
export function renderQrPreviewSvgDataUrl(text: string): string {
  const svg = generatePrintQrSvg(text, { marginModules: 4, physicalMm: 100 });
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function sanitizeQrFilePart(raw: string): string {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
}

export async function downloadPrintQrPng(
  url: string,
  filenameBase: string,
  targetPx: PrintQrPresetSize = 4096,
): Promise<PrintQrRenderResult> {
  const result = await generatePrintQrPng(url, targetPx, { marginModules: 4, dpi: 300 });
  const safeBase = sanitizeQrFilePart(filenameBase) || 'ITSME-QR-KhaoSat';
  const fileName = `${safeBase}-${result.actualWidth}px-300DPI.png`;
  triggerBlobDownload(result.blob, fileName);
  return result;
}

export function downloadPrintQrSvg(url: string, filenameBase: string): void {
  const svg = generatePrintQrSvg(url, { marginModules: 4, physicalMm: 300 });
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const safeBase = sanitizeQrFilePart(filenameBase) || 'ITSME-QR-KhaoSat';
  triggerBlobDownload(blob, `${safeBase}-Vector-InAn.svg`);
}
