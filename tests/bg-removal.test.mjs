/**
 * Unit tests for client-side solid, dark & uneven-dark-gradient background removal.
 * Run with: node --test Itsme/tests/bg-removal.test.mjs  (or from Itsme/: node --test tests/bg-removal.test.mjs)
 */
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import * as nodeModule from 'node:module';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

// Support extensionless relative `.ts` imports inside src/utils/*.ts under plain `node --test`
if (typeof nodeModule.registerHooks === 'function' && process.features?.typescript) {
  nodeModule.registerHooks({
    resolve(specifier, context, nextResolve) {
      try {
        return nextResolve(specifier, context);
      } catch (err) {
        if (
          (specifier.startsWith('./') || specifier.startsWith('../')) &&
          !/\.[a-z0-9]+$/i.test(specifier) &&
          context.parentURL?.startsWith('file:')
        ) {
          const candidate = new URL(`${specifier}.ts`, context.parentURL);
          if (existsSync(fileURLToPath(candidate))) {
            return nextResolve(`${specifier}.ts`, context);
          }
        }
        throw err;
      }
    },
  });
} else {
  try {
    const { register } = await import('tsx/esm/api');
    register();
  } catch {
    // Caller already preloaded a TypeScript loader (e.g. `tsx --test`)
  }
}

const {
  analyzeTransparency,
  fillEnclosedHoles,
  removeSolidBackground,
  removeSolidBackgroundAsync,
} = await import('../src/utils/bg-removal-solid.ts');

const {
  createBgRemovalSession,
  removeBackground,
} = await import('../src/utils/bg-removal.ts');

function clampByte(v) {
  return v <= 0 ? 0 : v >= 255 ? 255 : Math.round(v);
}

/** Deterministic PRNG so synthetic noise tests are 100% reproducible. */
function makeRng(seed = 123456789) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeImage(width, height, paint) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [r, g, b, a = 255] = paint(x, y, width, height);
      const o = (y * width + x) * 4;
      data[o] = clampByte(r);
      data[o + 1] = clampByte(g);
      data[o + 2] = clampByte(b);
      data[o + 3] = clampByte(a);
    }
  }
  return { data, width, height };
}

function measureRegion(img, predicate) {
  let total = 0;
  let removed = 0;
  let kept = 0;
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      if (!predicate(x, y)) continue;
      total++;
      const a = img.data[(y * img.width + x) * 4 + 3];
      if (a < 128) removed++;
      else kept++;
    }
  }
  return {
    total,
    removed,
    kept,
    removedRatio: total > 0 ? removed / total : 0,
    keptRatio: total > 0 ? kept / total : 0,
  };
}

describe('analyzeTransparency', () => {
  test('phân biệt ảnh đục hoàn toàn và ảnh đã tách nền sẵn (Canva/PNG)', () => {
    const opaque = makeImage(40, 40, () => [255, 255, 255, 255]);
    const opaqueInfo = analyzeTransparency(opaque);
    assert.equal(opaqueInfo.hasTransparency, false);
    assert.equal(opaqueInfo.alreadyCutout, false);
    assert.equal(opaqueInfo.transparentRatio, 0);

    const cutout = makeImage(40, 40, (x, y) => {
      const inside = x >= 10 && x < 30 && y >= 10 && y < 30;
      return inside ? [210, 40, 50, 255] : [0, 0, 0, 0];
    });
    const cutoutInfo = analyzeTransparency(cutout);
    assert.equal(cutoutInfo.hasTransparency, true);
    assert.equal(cutoutInfo.alreadyCutout, true);
    assert.equal(cutoutInfo.borderTransparentRatio, 1);
  });
});

describe('removeSolidBackground — nền một màu, ruột kín và nền hai màu', () => {
  test('tách sạch nền trắng và giữ nguyên hình màu ở giữa', () => {
    const rng = makeRng(101);
    const isFg = (x, y) => x >= 26 && x < 74 && y >= 24 && y < 76;
    const img = makeImage(100, 100, (x, y) => {
      if (isFg(x, y)) return x < 50 ? [28, 52, 132, 255] : [235, 115, 35, 255];
      const n = (rng() - 0.5) * 4;
      return [253 + n, 253 + n, 253 + n, 255];
    });

    const res = removeSolidBackground(img);
    const bgStats = measureRegion(res.image, (x, y) => !isFg(x, y));
    const fgStats = measureRegion(res.image, isFg);

    assert.equal(res.solid, true);
    assert.equal(res.reason, 'ok');
    assert.ok(bgStats.removedRatio >= 0.98, `nền trắng chỉ xóa ${(bgStats.removedRatio * 100).toFixed(1)}%`);
    assert.ok(fgStats.keptRatio >= 0.98, `hình chính chỉ còn ${(fgStats.keptRatio * 100).toFixed(1)}%`);
  });

  test('tách sạch nền xanh và giữ nguyên hình sáng ở giữa', () => {
    const isFg = (x, y) => Math.hypot(x - 50, y - 50) <= 24;
    const img = makeImage(100, 100, (x, y) => {
      if (isFg(x, y)) return [245, 215, 60, 255];
      return [26, 118, 224, 255];
    });

    const res = removeSolidBackground(img);
    const bgStats = measureRegion(res.image, (x, y) => !isFg(x, y));
    const fgStats = measureRegion(res.image, isFg);

    assert.equal(res.solid, true);
    assert.ok(bgStats.removedRatio >= 0.98, `nền xanh chỉ xóa ${(bgStats.removedRatio * 100).toFixed(1)}%`);
    assert.ok(fgStats.keptRatio >= 0.98, `hình chính chỉ còn ${(fgStats.keptRatio * 100).toFixed(1)}%`);
  });

  test('hình tròn rỗng ruột: xóa nền ngoài, giữ vòng tròn và giữ phần kín bên trong; kiểm tra fillEnclosedHoles', () => {
    const cx = 60;
    const cy = 60;
    const rOf = (x, y) => Math.hypot(x - cx, y - cy);
    const img = makeImage(120, 120, (x, y) => {
      const r = rOf(x, y);
      if (r >= 20 && r <= 38) return [24, 48, 138, 255];
      return [255, 255, 255, 255];
    });

    const res = removeSolidBackground(img);
    const outerBg = measureRegion(res.image, (x, y) => rOf(x, y) > 40);
    const ring = measureRegion(res.image, (x, y) => rOf(x, y) >= 21 && rOf(x, y) <= 37);
    const innerHole = measureRegion(res.image, (x, y) => rOf(x, y) <= 18);

    assert.equal(res.solid, true);
    assert.ok(outerBg.removedRatio >= 0.98, 'nền trắng bên ngoài vòng tròn phải bị xóa');
    assert.ok(ring.keptRatio >= 0.98, 'vòng tròn phải còn nguyên');
    assert.equal(innerHole.keptRatio, 1, 'ruột kín bên trong vòng tròn không được bị ăn thủng');

    // Khi ảnh vốn có lỗ trong suốt ở giữa (kiểu chữ O hoặc áo bị thủng sau tách):
    // fillEnclosedHoles mặc định tắt -> giữ lỗ chữ O; bật -> vá lỗ kín (dùng cho áo trắng)
    const cutoutWithHole = makeImage(80, 80, (x, y) => {
      const r = Math.hypot(x - 40, y - 40);
      if (r >= 14 && r <= 28) return [245, 245, 245, 255];
      return [0, 0, 0, 0];
    });
    const filled = fillEnclosedHoles(cutoutWithHole);
    const extAfter = measureRegion(filled, (x, y) => Math.hypot(x - 40, y - 40) > 30);
    const holeAfter = measureRegion(filled, (x, y) => Math.hypot(x - 40, y - 40) <= 12);
    assert.equal(extAfter.removedRatio, 1, 'nền trong suốt bên ngoài vẫn giữ trong suốt');
    assert.equal(holeAfter.keptRatio, 1, 'lỗ kín bên trong phải được vá kín khi bật fillEnclosedHoles');
  });

  test('nền hai màu khác hẳn phải báo không tin được (solid = false)', () => {
    const verticalSplit = makeImage(100, 100, (x, y) => {
      if (x >= 35 && x < 65 && y >= 35 && y < 65) return [240, 150, 35, 255];
      return x < 50 ? [250, 250, 250, 255] : [30, 110, 220, 255];
    });
    const resV = removeSolidBackground(verticalSplit);
    assert.equal(resV.solid, false);
    assert.equal(resV.borderSimple, false);
    assert.equal(resV.reason, 'complex_background');

    const diagonalSplit = makeImage(100, 100, (x, y) => {
      if (Math.hypot(x - 50, y - 50) <= 18) return [245, 225, 50, 255];
      return x + y < 100 ? [40, 185, 85, 255] : [215, 55, 55, 255];
    });
    const resD = removeSolidBackground(diagonalSplit);
    assert.equal(resD.solid, false);
    assert.equal(resD.reason, 'complex_background');
  });
});

describe('removeSolidBackground — NỀN ĐEN và NỀN TỐI LOANG', () => {
  test('nền đen: giữ hình sáng, giữ hình màu (kể cả xanh đậm), và giữ 100% chi tiết đen kín bên trong', () => {
    const rng = makeRng(2026);
    const inWhiteShape = (x, y) => x >= 16 && x < 56 && y >= 24 && y < 96;
    const inWhiteBlackDetail = (x, y) => x >= 28 && x < 44 && y >= 48 && y < 70;
    const inColorShape = (x, y) => x >= 64 && x < 104 && y >= 24 && y < 96;
    const inColorBlackDetail = (x, y) => x >= 78 && x < 90 && y >= 44 && y < 58;

    const img = makeImage(120, 120, (x, y) => {
      if (inWhiteBlackDetail(x, y)) return [4, 4, 4, 255];
      if (inWhiteShape(x, y)) return [242, 242, 242, 255];
      if (inColorBlackDetail(x, y)) return [2, 2, 2, 255];
      if (inColorShape(x, y)) return y < 60 ? [215, 45, 45, 255] : [18, 35, 115, 255];
      const n = (rng() - 0.5) * 6;
      return [6 + n, 6 + n, 6 + n, 255];
    });

    const res = removeSolidBackground(img);
    const bgStats = measureRegion(res.image, (x, y) => !inWhiteShape(x, y) && !inColorShape(x, y));
    const whiteStats = measureRegion(res.image, (x, y) => inWhiteShape(x, y) && !inWhiteBlackDetail(x, y));
    const colorStats = measureRegion(res.image, (x, y) => inColorShape(x, y) && !inColorBlackDetail(x, y));
    const darkDetail1 = measureRegion(res.image, inWhiteBlackDetail);
    const darkDetail2 = measureRegion(res.image, inColorBlackDetail);

    assert.equal(res.solid, true);
    assert.ok(bgStats.removedRatio >= 0.98, `nền đen chỉ xóa ${(bgStats.removedRatio * 100).toFixed(1)}%`);
    assert.ok(whiteStats.keptRatio >= 0.98, 'hình sáng trên nền đen phải còn nguyên');
    assert.ok(colorStats.keptRatio >= 0.98, 'hình màu (đỏ + xanh đậm) trên nền đen phải còn nguyên');
    assert.equal(darkDetail1.keptRatio, 1, 'chi tiết đen nằm kín trong hình sáng phải còn 100%');
    assert.equal(darkDetail2.keptRatio, 1, 'chi tiết đen nằm kín trong hình màu phải còn 100%');
  });

  test('khử quầng đen dính ở viền chống răng cưa trên nền đen', () => {
    const img = makeImage(80, 80, (x, y) => {
      if (x >= 22 && x < 58 && y >= 22 && y < 58) return [250, 220, 40, 255];
      if (x >= 21 && x < 59 && y >= 21 && y < 59) return [125, 110, 20, 255]; // viền pha 50% nền đen
      return [0, 0, 0, 255];
    });

    const res = removeSolidBackground(img);
    const o = (40 * 80 + 21) * 4;
    const r = res.image.data[o];
    const g = res.image.data[o + 1];
    const a = res.image.data[o + 3];

    assert.ok(a >= 60 && a <= 200, `viền phải mềm bán trong suốt, nhận alpha=${a}`);
    assert.ok(r >= 210 && g >= 180, `quầng đen ở viền phải được khử về màu vàng sáng, nhận RGB=(${r},${g})`);
  });

  test('nền tối loang dốc sáng 8 -> 70 theo chéo có nhiễu nhẹ: nền xóa >= 95%, hình còn >= 95%', () => {
    const rng = makeRng(2912);
    const w = 140;
    const h = 140;
    const cx = 70;
    const cy = 70;
    const isFg = (x, y) => Math.hypot(x - cx, y - cy) <= 34;
    const isInnerDark = (x, y) => Math.hypot(x - cx, y - cy) <= 8;

    const img = makeImage(w, h, (x, y) => {
      if (isInnerDark(x, y)) return [12, 12, 12, 255];
      if (isFg(x, y)) {
        if (y < cy) return [235, 195, 65, 255];
        return x < cx ? [55, 185, 220, 255] : [245, 245, 245, 255];
      }
      const diag = (x / (w - 1) + y / (h - 1)) * 0.5;
      const base = 8 + 62 * diag; // dốc sáng 8 -> 70 theo đường chéo
      const nr = (rng() - 0.5) * 10;
      const ng = (rng() - 0.5) * 10;
      const nb = (rng() - 0.5) * 10;
      return [base + nr, base + ng, base + nb, 255];
    });

    const res = removeSolidBackground(img);
    const bgStats = measureRegion(res.image, (x, y) => !isFg(x, y));
    const fgStats = measureRegion(res.image, isFg);
    const darkCenter = measureRegion(res.image, isInnerDark);

    assert.equal(res.solid, true, `nền tối loang mượt phải tính là solid (reason=${res.reason})`);
    assert.ok(bgStats.removedRatio >= 0.95, `nền tối loang chỉ xóa ${(bgStats.removedRatio * 100).toFixed(2)}%`);
    assert.ok(fgStats.keptRatio >= 0.95, `hình trên nền tối loang chỉ còn ${(fgStats.keptRatio * 100).toFixed(2)}%`);
    assert.equal(darkCenter.keptRatio, 1, 'chi tiết tối nằm kín giữa hình phải còn nguyên');
  });

  test('nền tối dần về 4 góc (vignette) và vật thể chạm mép dưới vẫn tách sạch', () => {
    const rng = makeRng(8080);
    const w = 120;
    const h = 120;
    // Vật thể chạm thẳng xuống mép dưới (khoảng 23% cạnh dưới)
    const isFg = (x, y) => x >= 46 && x < 74 && y >= 38;

    const img = makeImage(w, h, (x, y) => {
      if (isFg(x, y)) return [235, 95, 75, 255];
      const u = x / (w - 1);
      const v = y / (h - 1);
      const rad = ((2 * u - 1) ** 2 + (2 * v - 1) ** 2) * 0.5; // 0 ở giữa -> 1 ở 4 góc
      const base = 64 - 54 * rad; // giữa ~64, tối dần về 4 góc ~10
      const n = (rng() - 0.5) * 8;
      return [base + n, base + n, base + n, 255];
    });

    const res = removeSolidBackground(img);
    const bgStats = measureRegion(res.image, (x, y) => !isFg(x, y));
    const fgStats = measureRegion(res.image, isFg);

    assert.equal(res.solid, true, `vignette chạm mép dưới phải solid (reason=${res.reason})`);
    assert.ok(bgStats.removedRatio >= 0.95, `nền vignette chỉ xóa ${(bgStats.removedRatio * 100).toFixed(2)}%`);
    assert.ok(fgStats.keptRatio >= 0.95, `vật thể chạm mép chỉ còn ${(fgStats.keptRatio * 100).toFixed(2)}%`);
  });
});

describe('đơn điệu theo nguong và ngưỡng tin cậy hai cực', () => {
  test('nguong cao xóa không ít hơn nguong thấp trên nhiều loại nền', () => {
    const rng = makeRng(42);
    // Ảnh nền tối có các vòng xám tăng dần độ sáng quanh tâm để đo rõ hiệu lực thanh nguong
    const concentric = makeImage(100, 100, (x, y) => {
      const r = Math.hypot(x - 50, y - 50);
      if (r < 12) return [245, 245, 245, 255];
      if (r < 20) return [120, 120, 120, 255];
      if (r < 28) return [72, 72, 72, 255];
      if (r < 36) return [42, 42, 42, 255];
      if (r < 42) return [24, 24, 24, 255];
      const n = (rng() - 0.5) * 4;
      return [10 + n, 10 + n, 10 + n, 255];
    });

    const levels = [0, 15, 30, 40, 60, 80, 100];
    let prevPixels = -1;
    let prevPercent = -1;
    const counts = [];

    for (const nguong of levels) {
      const res = removeSolidBackground(concentric, { nguong });
      assert.ok(
        res.removedPixels >= prevPixels,
        `nguong=${nguong} xóa ${res.removedPixels}px < mức trước ${prevPixels}px`,
      );
      assert.ok(res.removedPercent >= prevPercent);
      prevPixels = res.removedPixels;
      prevPercent = res.removedPercent;
      counts.push(res.removedPixels);
    }

    assert.ok(counts[5] > counts[1], 'nguong 80 phải xóa mạnh hơn rõ rệt so với nguong 15');
  });

  test('xóa >97% hoặc gần như không xóa gì (<1%) đều bị đánh dấu không chắc (solid = false)', () => {
    const blankWhite = makeImage(60, 60, () => [255, 255, 255, 255]);
    const resAll = removeSolidBackground(blankWhite);
    assert.ok(resAll.removedPercent > 97);
    assert.equal(resAll.solid, false);
    assert.equal(resAll.reason, 'removed_too_much');

    // Viền 2px gồm 2 sắc xám (10 ở mép ngoài, 38 ở vòng kế) nên trung vị bin ~8.9 L*,
    // ở nguong = 0 hầu như không điểm ảnh nào đủ sát trung vị (< 1% bị xóa)
    const barelyRemovable = makeImage(100, 100, (x, y) => {
      if (x === 0 || y === 0 || x === 99 || y === 99) return [10, 10, 10, 255];
      if (x === 1 || y === 1 || x === 98 || y === 98) return [38, 38, 38, 255];
      return [220, 180, 60, 255];
    });
    const resTiny = removeSolidBackground(barelyRemovable, { nguong: 0 });
    assert.ok(resTiny.removedPercent < 1, `kỳ vọng xóa <1%, nhận ${resTiny.removedPercent}%`);
    assert.equal(resTiny.solid, false);
    assert.equal(resTiny.reason, 'removed_too_little');
  });

  test('bản bất đồng bộ chia nhịp cho ra kết quả khớp từng byte với bản đồng bộ', async () => {
    const img = makeImage(90, 90, (x, y) => {
      if (Math.hypot(x - 45, y - 45) <= 22) return [230, 80, 50, 255];
      const base = 10 + 55 * ((x + y) / 178);
      return [base, base, base, 255];
    });

    const syncRes = removeSolidBackground(img, { nguong: 45 });
    const asyncRes = await removeSolidBackgroundAsync(img, { nguong: 45, chunkBudgetMs: 4 });

    assert.equal(asyncRes.solid, syncRes.solid);
    assert.equal(asyncRes.removedPixels, syncRes.removedPixels);
    assert.deepEqual(asyncRes.image.data, syncRes.image.data);
  });
});

describe('bg-removal.ts — hàm gọi chung, thu gọn 1200px, đổi nguong từ gốc, fail-open', () => {
  test('đổi nguong luôn tính lại từ ảnh gốc, không bị cộng dồn lần xóa trước', async () => {
    const img = makeImage(90, 90, (x, y) => {
      const r = Math.hypot(x - 45, y - 45);
      if (r < 14) return [245, 245, 245, 255];
      if (r < 28) return [55, 55, 55, 255];
      return [12, 12, 12, 255];
    });

    const session = createBgRemovalSession(img);
    const high = await session.run(85);
    const lowAfterHigh = await session.run(20);
    const freshLow = await removeBackground(img, { nguong: 20 });

    assert.equal(high.ok, true);
    assert.equal(lowAfterHigh.ok, true);
    assert.ok(high.removedPercent > lowAfterHigh.removedPercent);
    assert.deepEqual(lowAfterHigh.image.data, freshLow.image.data);
    assert.deepEqual(session.original().data, img.data);
    session.dispose();
  });

  test('tự thu nhỏ ảnh vượt quá 1200px giữ đúng tỉ lệ khung hình', async () => {
    const big = makeImage(1600, 800, (x, y) => {
      const fg = x >= 500 && x < 1100 && y >= 200 && y < 600;
      return fg ? [220, 60, 40, 255] : [255, 255, 255, 255];
    });

    const res = await removeBackground(big);
    assert.equal(res.ok, true);
    assert.equal(res.solid, true);
    assert.equal(res.image.width, 1200);
    assert.equal(res.image.height, 600);
  });

  test('ảnh đã có nền trong suốt sẵn được giữ nguyên khi preserveTransparent bật', async () => {
    const cutout = makeImage(60, 60, (x, y) => {
      const inside = x >= 15 && x < 45 && y >= 15 && y < 45;
      return inside ? [20, 140, 210, 255] : [0, 0, 0, 0];
    });

    const res = await removeBackground(cutout);
    assert.equal(res.ok, true);
    assert.equal(res.alreadyTransparent, true);
    assert.equal(res.removedPercent, 0);
    assert.deepEqual(res.image.data, cutout.data);
  });

  test('mọi lỗi đầu vào đều fail-open: không ném ngoại lệ và trả kèm 1 câu báo tiếng Việt', async () => {
    const badNull = await removeBackground(null);
    assert.equal(badNull.ok, false);
    assert.equal(badNull.solid, false);
    assert.equal(badNull.reason, 'error');
    assert.ok(typeof badNull.message === 'string' && badNull.message.length > 5);

    const badBuffer = await removeBackground({ data: new Uint8ClampedArray(4), width: 20, height: 20 });
    assert.equal(badBuffer.ok, false);
    assert.equal(badBuffer.reason, 'error');
    assert.ok(badBuffer.message.length > 5);
  });
});
