import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_LARGE_PRINT_MIN_WIDTH_CM,
  estimateGarmentPrice,
  estimateStudioPrice,
  findPriceLineForBlank,
  formatDiscountTier,
  formatSizeRange,
  formatVnd,
  getPublicPriceLines,
  getPublicSizeLines,
  hasAnyPrice,
  moveArrayItem,
  parseIntInRange,
  recommendSize,
  sanitizePriceTable,
} from '../src/utils/studio-size-price.ts';

const SAMPLE_SIZES = [
  { size: 'S', heightMin: 155, heightMax: 163, weightMin: 45, weightMax: 54 },
  { size: 'M', heightMin: 163, heightMax: 170, weightMin: 54, weightMax: 63 },
  { size: 'L', heightMin: 170, heightMax: 176, weightMin: 63, weightMax: 72 },
  { size: 'XL', heightMin: 176, heightMax: 182, weightMin: 72, weightMax: 82 },
  { size: '2XL', heightMin: 182, heightMax: 190, weightMin: 82, weightMax: 95 },
];

const SAMPLE_LINE = {
  id: 'oversize-250',
  enabled: true,
  nameVi: 'Áo thun Oversize 250gsm',
  nameEn: 'Oversize Tee 250gsm',
  blankIds: ['oversize-tee', 'boxy-tee'],
  blankPrice: 150_000,
  print1SidePrice: 220_000,
  print2SidesPrice: 260_000,
  extraSidePrice: 30_000,
  largePrintSurcharge: 20_000,
  largePrintMinWidthCm: 30,
  bulkDiscounts: [
    { minQty: 5, type: 'percent', value: 10 },
    { minQty: 10, type: 'amount', value: 35_000 },
  ],
  noteVi: 'Cotton 100% 250gsm',
  noteEn: '100% cotton 250gsm',
  sizes: SAMPLE_SIZES,
};

describe('sanitizePriceTable & visibility guards', () => {
  it('returns empty array for missing or mistyped input (never fabricates prices)', () => {
    assert.deepEqual(sanitizePriceTable(null), []);
    assert.deepEqual(sanitizePriceTable(undefined), []);
    assert.deepEqual(sanitizePriceTable('invalid'), []);
    assert.deepEqual(sanitizePriceTable({ bad: true }), []);
  });

  it('strictly validates fields, parses formatted VND strings, and swaps inverted size bounds', () => {
    const cleaned = sanitizePriceTable([
      null,
      { nameVi: '', nameEn: '' },
      {
        id: 'dup',
        enabled: true,
        nameVi: '  Áo Oversize  ',
        nameEn: 'Oversize',
        blankIds: ['oversize-tee', 'oversize-tee', ''],
        blankPrice: '150.000',
        print1SidePrice: 220_000,
        print2SidesPrice: -500,
        extraSidePrice: '0',
        largePrintSurcharge: 'abc',
        bulkDiscounts: [
          { minQty: 1, type: 'percent', value: 10 },
          { minQty: 10, type: 'amount', value: 25_000 },
          { minQty: 5, type: 'percent', value: 10 },
          { minQty: 20, type: 'percent', value: 100 },
        ],
        sizes: [
          { size: 'M', heightMin: 172, heightMax: 164, weightMin: 65, weightMax: 55 },
          { size: '', heightMin: 160, heightMax: 170 },
        ],
      },
      {
        id: 'dup',
        enabled: false,
        nameVi: 'Áo Hoodie chưa có giá',
        nameEn: '',
        blankPrice: 0,
        print1SidePrice: null,
        print2SidesPrice: null,
      },
    ]);

    assert.equal(cleaned.length, 2);
    assert.equal(cleaned[0].id, 'dup');
    assert.equal(cleaned[0].nameVi, 'Áo Oversize');
    assert.deepEqual(cleaned[0].blankIds, ['oversize-tee']);
    assert.equal(cleaned[0].blankPrice, 150_000);
    assert.equal(cleaned[0].print1SidePrice, 220_000);
    assert.equal(cleaned[0].print2SidesPrice, null);
    assert.equal(cleaned[0].extraSidePrice, 0);
    assert.equal(cleaned[0].largePrintSurcharge, null);
    assert.deepEqual(cleaned[0].bulkDiscounts, [
      { minQty: 5, type: 'percent', value: 10 },
      { minQty: 10, type: 'amount', value: 25_000 },
    ]);
    assert.deepEqual(cleaned[0].sizes, [
      { size: 'M', heightMin: 164, heightMax: 172, weightMin: 55, weightMax: 65 },
    ]);

    assert.equal(cleaned[1].id, 'dup-2');
    assert.equal(cleaned[1].enabled, false);
    assert.equal(hasAnyPrice(cleaned[1]), false);
    assert.equal(getPublicPriceLines(cleaned).length, 1);
    assert.equal(getPublicSizeLines(cleaned).length, 1);
  });

  it('hides enabled rows that have no prices yet from public price list', () => {
    const table = sanitizePriceTable([
      {
        id: 'no-price',
        enabled: true,
        nameVi: 'Áo Polo mới',
        blankPrice: null,
        print1SidePrice: null,
        print2SidesPrice: null,
        sizes: SAMPLE_SIZES,
      },
    ]);
    assert.deepEqual(getPublicPriceLines(table), []);
    assert.equal(getPublicSizeLines(table).length, 1);
  });
});

describe('estimateGarmentPrice & estimateStudioPrice', () => {
  it('computes exact integer VND for blank, 1 side, 2 sides and 3+ sides', () => {
    const plain = estimateGarmentPrice({ line: SAMPLE_LINE, printSides: 0 });
    assert.equal(plain?.unitPrice, 150_000);
    assert.equal(plain?.totalPrice, 150_000);

    const oneSide = estimateGarmentPrice({ line: SAMPLE_LINE, printSides: 1 });
    assert.equal(oneSide?.unitPrice, 220_000);

    const twoSides = estimateGarmentPrice({ line: SAMPLE_LINE, printSides: 2 });
    assert.equal(twoSides?.unitPrice, 260_000);

    const threeSides = estimateGarmentPrice({ line: SAMPLE_LINE, printSides: 3, quantity: 2 });
    assert.equal(threeSides?.baseUnitPrice, 290_000);
    assert.equal(threeSides?.totalPrice, 580_000);
    assert.equal(threeSides?.nextTier?.minQty, 5);
  });

  it('deduplicates multiple prints on the same area and applies large-print width surcharge per oversized side', () => {
    const res = estimateGarmentPrice({
      line: SAMPLE_LINE,
      prints: [
        { area: 'front', widthM: 0.12 },
        { area: 'front', widthM: 0.34 },
        { area: 'back', widthCm: 28 },
      ],
      quantity: 1,
    });
    assert.ok(res);
    assert.equal(res.printSides, 2);
    assert.equal(res.largePrintSides, 1);
    assert.equal(res.baseUnitPrice, 260_000);
    assert.equal(res.surchargePerUnit, 20_000);
    assert.equal(res.unitPrice, 280_000);
    assert.equal(Number.isInteger(res.totalPrice), true);
  });

  it('applies percentage and fixed-amount bulk discounts with exact integer VND totals', () => {
    const pct = estimateGarmentPrice({ line: SAMPLE_LINE, printSides: 1, quantity: 5 });
    assert.ok(pct);
    assert.equal(pct.appliedTier?.minQty, 5);
    assert.equal(pct.discountPerUnit, 22_000);
    assert.equal(pct.unitPrice, 198_000);
    assert.equal(pct.totalDiscount, 110_000);
    assert.equal(pct.totalPrice, 990_000);
    assert.equal(pct.subtotal, pct.totalPrice + pct.totalDiscount);

    const amt = estimateGarmentPrice({ line: SAMPLE_LINE, printSides: 2, quantity: 12 });
    assert.ok(amt);
    assert.equal(amt.appliedTier?.minQty, 10);
    assert.equal(amt.discountPerUnit, 35_000);
    assert.equal(amt.unitPrice, 225_000);
    assert.equal(amt.totalDiscount, 420_000);
    assert.equal(amt.totalPrice, 2_700_000);
    assert.equal(amt.nextTier, null);
  });

  it('returns null when required price, side pricing, line or quantity is missing or invalid', () => {
    const noExtraSide = { ...SAMPLE_LINE, extraSidePrice: null };
    assert.equal(estimateGarmentPrice({ line: noExtraSide, printSides: 3 }), null);

    const noBlankPrice = { ...SAMPLE_LINE, blankPrice: null };
    assert.equal(estimateGarmentPrice({ line: noBlankPrice, printSides: 0 }), null);
    assert.equal(estimateGarmentPrice({ line: noBlankPrice, printSides: 1 })?.unitPrice, 220_000);

    assert.equal(estimateGarmentPrice({ line: { ...SAMPLE_LINE, enabled: false }, printSides: 1 }), null);
    assert.equal(estimateGarmentPrice({ line: SAMPLE_LINE, printSides: 1, quantity: 0 }), null);
    assert.equal(estimateGarmentPrice({ line: SAMPLE_LINE, printSides: 1, quantity: 1.5 }), null);
    assert.equal(estimateGarmentPrice({ line: SAMPLE_LINE, printSides: -1 }), null);
    assert.equal(estimateGarmentPrice({ line: null, printSides: 1 }), null);
  });

  it('matches blank id explicitly without guessing unrelated garments', () => {
    assert.equal(findPriceLineForBlank([SAMPLE_LINE], 'boxy-tee')?.id, 'oversize-250');
    assert.equal(findPriceLineForBlank([SAMPLE_LINE], 'hoodie'), null);

    const est = estimateStudioPrice({
      priceTable: [SAMPLE_LINE],
      blankId: 'oversize-tee',
      prints: [{ area: 'front', widthCm: DEFAULT_LARGE_PRINT_MIN_WIDTH_CM }],
      quantity: 1,
    });
    assert.equal(est?.unitPrice, 240_000);

    assert.equal(
      estimateStudioPrice({ priceTable: [SAMPLE_LINE], blankId: 'hoodie', printSides: 1 }),
      null,
    );
  });
});

describe('recommendSize', () => {
  it('recommends exact size and respects fit preference (fitted / regular / loose)', () => {
    const mid = recommendSize({ sizes: SAMPLE_SIZES, heightCm: 167, weightKg: 58, fit: 'regular' });
    assert.equal(mid?.size, 'M');
    assert.equal(mid?.rangeStatus, 'in-range');

    const loose = recommendSize({ sizes: SAMPLE_SIZES, heightCm: 167, weightKg: 58, fit: 'loose' });
    assert.equal(loose?.size, 'L');
    assert.equal(loose?.alternativeSize, 'M');

    const boundaryFitted = recommendSize({ sizes: SAMPLE_SIZES, heightCm: 163, weightKg: 54, fit: 'fitted' });
    const boundaryRegular = recommendSize({ sizes: SAMPLE_SIZES, heightCm: 163, weightKg: 54, fit: 'regular' });
    assert.equal(boundaryFitted?.size, 'S');
    assert.equal(boundaryRegular?.size, 'M');
  });

  it('protects against tight fit when weight size is larger than height size', () => {
    const sturdy = recommendSize({ sizes: SAMPLE_SIZES, heightCm: 160, weightKg: 70, fit: 'regular' });
    assert.equal(sturdy?.size, 'L');

    const tallSlim = recommendSize({ sizes: SAMPLE_SIZES, heightCm: 180, weightKg: 60, fit: 'regular' });
    assert.equal(tallSlim?.size, 'L');
    assert.equal(tallSlim?.alternativeSize, 'XL');
  });

  it('flags out-of-range measurements and returns null when data is missing', () => {
    const small = recommendSize({ sizes: SAMPLE_SIZES, heightCm: 145, weightKg: 38 });
    assert.equal(small?.size, 'S');
    assert.equal(small?.rangeStatus, 'below-min');

    const big = recommendSize({ sizes: SAMPLE_SIZES, heightCm: 196, weightKg: 105 });
    assert.equal(big?.size, '2XL');
    assert.equal(big?.rangeStatus, 'above-max');

    assert.equal(recommendSize({ sizes: [], heightCm: 170, weightKg: 65 }), null);
    assert.equal(recommendSize({ sizes: SAMPLE_SIZES, heightCm: null, weightKg: 65 }), null);
    assert.equal(recommendSize({ sizes: SAMPLE_SIZES, heightCm: 170, weightKg: 0 }), null);
    assert.equal(recommendSize({ sizes: SAMPLE_SIZES, heightCm: NaN, weightKg: 65 }), null);
  });
});

describe('formatters & pure list helpers', () => {
  it('formats VND, discount tiers, size ranges and reorders rows without mutation', () => {
    assert.equal(formatVnd(220_000, 'vi'), '220.000đ');
    assert.equal(formatVnd(220_000, 'en'), '220,000 VND');
    assert.equal(formatVnd(null, 'vi'), '');
    assert.equal(parseIntInRange('1.250.000', 1, 100_000_000), 1_250_000);
    assert.equal(formatDiscountTier({ minQty: 5, type: 'percent', value: 10 }, 'vi'), 'Từ 5 áo: -10%');
    assert.equal(formatDiscountTier({ minQty: 10, type: 'amount', value: 20_000 }, 'en'), '10+ pcs: -20,000 VND/pc');
    assert.equal(formatSizeRange(163, 170, 'cm'), '163–170 cm');
    assert.equal(formatSizeRange(null, 54, 'kg'), '≤ 54 kg');
    assert.equal(formatSizeRange(82, null, 'kg'), '≥ 82 kg');

    const rows = ['a', 'b', 'c'];
    assert.deepEqual(moveArrayItem(rows, 2, 'up'), ['a', 'c', 'b']);
    assert.deepEqual(moveArrayItem(rows, 2, 'top'), ['c', 'a', 'b']);
    assert.deepEqual(moveArrayItem(rows, 0, 'bottom'), ['b', 'c', 'a']);
    assert.deepEqual(rows, ['a', 'b', 'c']);
  });
});
