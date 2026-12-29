/**
 * Pure reference price calculation, size recommendation and strict JSON sanitization
 * for the ITSME 3D print studio and product-line price/size tables.
 *
 * Rules:
 * - Zero runtime imports so `node --test` runs directly and storefront pages add 0 B until used.
 * - Never fabricate prices: missing or invalid data always returns `null`.
 * - Every returned monetary value is a safe non-negative integer in VND.
 */

export type DiscountType = 'percent' | 'amount';
export type FitPreference = 'fitted' | 'regular' | 'loose';

export interface QuantityDiscountTier {
  /** Minimum garment quantity to activate this tier (integer >= 2) */
  minQty: number;
  /** 'percent' (1..99) or 'amount' (integer VND off per garment) */
  type: DiscountType;
  /** Percentage (1..99) or integer VND off per garment */
  value: number;
}

export interface SizeChartRow {
  /** Size label, e.g. 'S', 'M', 'L', 'XL', '2XL', '3XL' */
  size: string;
  /** Min height in cm (integer 50..250), null if unset / open-ended */
  heightMin: number | null;
  /** Max height in cm (integer 50..250), null if unset / open-ended */
  heightMax: number | null;
  /** Min weight in kg (integer 10..250), null if unset / open-ended */
  weightMin: number | null;
  /** Max weight in kg (integer 10..250), null if unset / open-ended */
  weightMax: number | null;
}

export interface StudioPriceLine {
  id: string;
  enabled: boolean;
  nameVi: string;
  nameEn: string;
  /** Optional 3D blank ids linked to this garment line (e.g. ['oversize-tee', 'boxy-tee']) */
  blankIds: string[];
  /** Plain blank price in integer VND; null = not set (hidden from customers) */
  blankPrice: number | null;
  /** Garment + 1-side print price in integer VND; null = not set */
  print1SidePrice: number | null;
  /** Garment + 2-side print price in integer VND; null = not set */
  print2SidesPrice: number | null;
  /** Optional surcharge per extra side from 3rd side onward (sleeve / hood) in integer VND */
  extraSidePrice: number | null;
  /** Optional surcharge per side for oversized print (widthCm >= largePrintMinWidthCm) in integer VND */
  largePrintSurcharge: number | null;
  /** Width threshold in cm for largePrintSurcharge (integer 1..100); defaults to 30 when surcharge is set */
  largePrintMinWidthCm: number | null;
  /** Bulk quantity discount tiers sorted ascending by minQty */
  bulkDiscounts: QuantityDiscountTier[];
  /** Short customer note (Vietnamese) */
  noteVi: string;
  /** Short customer note (English) */
  noteEn: string;
  /** Size chart rows (height cm & weight kg per size) */
  sizes: SizeChartRow[];
}

export interface PrintLayerMeasure {
  /** Garment area / side id, e.g. 'front', 'back', 'left-sleeve', 'right-sleeve', 'hood' */
  area: string;
  /** Print width in cm (takes precedence over widthM when valid) */
  widthCm?: number | null;
  /** Print width in meters (from 3D PrintLayer3D.width, e.g. 0.28 = 28 cm) */
  widthM?: number | null;
}

export interface EstimatePriceInput {
  line: StudioPriceLine | null | undefined;
  /** Explicit printed side count (0, 1, 2, 3...) when `prints` is not supplied */
  printSides?: number | null;
  /** Placed print layers; distinct non-empty areas are counted as printed sides */
  prints?: ReadonlyArray<PrintLayerMeasure> | null;
  /** Order quantity (integer >= 1; defaults to 1 when omitted) */
  quantity?: number | null;
}

export interface PriceEstimateResult {
  lineId: string;
  lineNameVi: string;
  lineNameEn: string;
  quantity: number;
  printSides: number;
  largePrintSides: number;
  /** Base garment + print price per unit before large-print surcharge and bulk discount (integer VND) */
  baseUnitPrice: number;
  /** Large-print surcharge per unit (integer VND) */
  surchargePerUnit: number;
  /** Unit price before bulk discount = baseUnitPrice + surchargePerUnit (integer VND) */
  unitPriceBeforeDiscount: number;
  /** Bulk discount per unit (integer VND) */
  discountPerUnit: number;
  /** Final reference unit price (integer VND) */
  unitPrice: number;
  /** Total before bulk discount = unitPriceBeforeDiscount * quantity (integer VND) */
  subtotal: number;
  /** Total bulk discount = discountPerUnit * quantity (integer VND) */
  totalDiscount: number;
  /** Final reference total = unitPrice * quantity (integer VND) */
  totalPrice: number;
  appliedTier: QuantityDiscountTier | null;
  nextTier: QuantityDiscountTier | null;
}

export interface RecommendSizeInput {
  sizes: ReadonlyArray<SizeChartRow> | null | undefined;
  /** Customer height in cm (50..250) */
  heightCm: number | null | undefined;
  /** Customer weight in kg (10..250) */
  weightKg: number | null | undefined;
  /** Fit preference: 'fitted' | 'regular' | 'loose' (default 'regular') */
  fit?: FitPreference | null;
}

export interface SizeRecommendation {
  size: string;
  row: SizeChartRow;
  alternativeSize: string | null;
  rangeStatus: 'in-range' | 'below-min' | 'above-max';
  noteVi: string;
  noteEn: string;
}

export const DEFAULT_LARGE_PRINT_MIN_WIDTH_CM = 30;
export const COMMON_SIZE_LABELS: readonly string[] = ['S', 'M', 'L', 'XL', '2XL', '3XL'];

const MAX_PRICE_VND = 100_000_000;
const MAX_QTY = 100_000;
const MIN_HEIGHT_CM = 50;
const MAX_HEIGHT_CM = 250;
const MIN_WEIGHT_KG = 10;
const MAX_WEIGHT_KG = 250;

function cleanText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, maxLen);
}

/** Parses an integer within [min, max], supporting VN/US thousand separators in strings; invalid -> null. */
export function parseIntInRange(raw: unknown, min: number, max: number): number | null {
  if (raw === null || raw === undefined || raw === '' || typeof raw === 'boolean') return null;
  let value: number;
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) return null;
    value = Math.round(raw);
  } else if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (/^\d+$/.test(trimmed)) {
      value = Number(trimmed);
    } else if (/^\d{1,3}([.,\s]\d{3})+$/.test(trimmed)) {
      value = Number(trimmed.replace(/[.,\s]/g, ''));
    } else {
      return null;
    }
  } else {
    return null;
  }
  if (!Number.isSafeInteger(value) || value < min || value > max) return null;
  return value;
}

function normalizeMinMax(min: number | null, max: number | null): [number | null, number | null] {
  if (min !== null && max !== null && min > max) return [max, min];
  return [min, max];
}

export function sanitizeBulkDiscounts(raw: unknown): QuantityDiscountTier[] {
  if (!Array.isArray(raw)) return [];
  const byQty = new Map<number, QuantityDiscountTier>();
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const obj = item as Record<string, unknown>;
    const minQty = parseIntInRange(obj.minQty, 2, MAX_QTY);
    const type = obj.type === 'percent' || obj.type === 'amount' ? obj.type : null;
    if (minQty === null || !type) continue;
    const value = parseIntInRange(obj.value, 1, type === 'percent' ? 99 : MAX_PRICE_VND);
    if (value === null) continue;
    byQty.set(minQty, { minQty, type, value });
  }
  return Array.from(byQty.values()).sort((a, b) => a.minQty - b.minQty);
}

export function sanitizeSizeRow(raw: unknown): SizeChartRow | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const size = cleanText(obj.size, 24);
  if (!size) return null;
  const [heightMin, heightMax] = normalizeMinMax(
    parseIntInRange(obj.heightMin, MIN_HEIGHT_CM, MAX_HEIGHT_CM),
    parseIntInRange(obj.heightMax, MIN_HEIGHT_CM, MAX_HEIGHT_CM),
  );
  const [weightMin, weightMax] = normalizeMinMax(
    parseIntInRange(obj.weightMin, MIN_WEIGHT_KG, MAX_WEIGHT_KG),
    parseIntInRange(obj.weightMax, MIN_WEIGHT_KG, MAX_WEIGHT_KG),
  );
  return { size, heightMin, heightMax, weightMin, weightMax };
}

export function sanitizeSizeChart(raw: unknown): SizeChartRow[] {
  if (!Array.isArray(raw)) return [];
  const out: SizeChartRow[] = [];
  for (const item of raw) {
    const row = sanitizeSizeRow(item);
    if (row) out.push(row);
  }
  return out;
}

export function sanitizePriceLine(raw: unknown, fallbackIndex = 0): StudioPriceLine | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const nameVi = cleanText(obj.nameVi, 120);
  const nameEn = cleanText(obj.nameEn, 120);
  if (!nameVi && !nameEn) return null;

  const id = cleanText(obj.id, 64) || `line-${fallbackIndex + 1}`;
  const enabled = typeof obj.enabled === 'boolean' ? obj.enabled : true;

  const blankIds: string[] = [];
  if (Array.isArray(obj.blankIds)) {
    const seen = new Set<string>();
    for (const b of obj.blankIds) {
      const cleanId = cleanText(b, 64);
      if (cleanId && !seen.has(cleanId)) {
        seen.add(cleanId);
        blankIds.push(cleanId);
      }
    }
  }

  return {
    id,
    enabled,
    nameVi,
    nameEn,
    blankIds,
    blankPrice: parseIntInRange(obj.blankPrice, 1, MAX_PRICE_VND),
    print1SidePrice: parseIntInRange(obj.print1SidePrice, 1, MAX_PRICE_VND),
    print2SidesPrice: parseIntInRange(obj.print2SidesPrice, 1, MAX_PRICE_VND),
    extraSidePrice: parseIntInRange(obj.extraSidePrice, 0, MAX_PRICE_VND),
    largePrintSurcharge: parseIntInRange(obj.largePrintSurcharge, 0, MAX_PRICE_VND),
    largePrintMinWidthCm: parseIntInRange(obj.largePrintMinWidthCm, 1, 100),
    bulkDiscounts: sanitizeBulkDiscounts(obj.bulkDiscounts),
    noteVi: cleanText(obj.noteVi, 300),
    noteEn: cleanText(obj.noteEn, 300),
    sizes: sanitizeSizeChart(obj.sizes),
  };
}

/** Validates and cleans the raw JSON price table read from Google Sheet / R2 `/config`. */
export function sanitizePriceTable(raw: unknown): StudioPriceLine[] {
  if (!Array.isArray(raw)) return [];
  const usedIds = new Set<string>();
  const out: StudioPriceLine[] = [];
  for (let i = 0; i < raw.length; i++) {
    const line = sanitizePriceLine(raw[i], i);
    if (!line) continue;
    let uniqueId = line.id;
    let suffix = 2;
    while (usedIds.has(uniqueId)) {
      uniqueId = `${line.id}-${suffix++}`;
    }
    usedIds.add(uniqueId);
    line.id = uniqueId;
    out.push(line);
  }
  return out;
}

/** True when the row has at least one configured price (rows without prices stay hidden from customers). */
export function hasAnyPrice(line: StudioPriceLine | null | undefined): boolean {
  return Boolean(
    line &&
      (line.blankPrice !== null || line.print1SidePrice !== null || line.print2SidesPrice !== null),
  );
}

/** True when a size row has at least one height or weight bound. */
export function hasSizeMeasurements(row: SizeChartRow | null | undefined): boolean {
  return Boolean(
    row &&
      row.size.trim() &&
      (row.heightMin !== null ||
        row.heightMax !== null ||
        row.weightMin !== null ||
        row.weightMax !== null),
  );
}

export function getUsableSizeRows(sizes: ReadonlyArray<SizeChartRow> | null | undefined): SizeChartRow[] {
  if (!Array.isArray(sizes)) return [];
  return sanitizeSizeChart(sizes).filter(hasSizeMeasurements);
}

export function hasAnySizeChart(line: StudioPriceLine | null | undefined): boolean {
  return Boolean(line && getUsableSizeRows(line.sizes).length > 0);
}

/** Enabled lines that have at least one valid price, in the exact order set in /admin. */
export function getPublicPriceLines(
  priceTable: ReadonlyArray<StudioPriceLine> | null | undefined,
): StudioPriceLine[] {
  if (!Array.isArray(priceTable)) return [];
  return sanitizePriceTable(priceTable).filter((line) => line.enabled && hasAnyPrice(line));
}

/** Enabled lines that have at least one usable size row. */
export function getPublicSizeLines(
  priceTable: ReadonlyArray<StudioPriceLine> | null | undefined,
): StudioPriceLine[] {
  if (!Array.isArray(priceTable)) return [];
  return sanitizePriceTable(priceTable).filter((line) => line.enabled && hasAnySizeChart(line));
}

/** Finds the enabled product line explicitly mapped to a 3D blank id (never guesses another garment). */
export function findPriceLineForBlank(
  priceTable: ReadonlyArray<StudioPriceLine> | null | undefined,
  blankId: string | null | undefined,
): StudioPriceLine | null {
  const cleanId = cleanText(blankId, 64);
  if (!cleanId || !Array.isArray(priceTable)) return null;
  for (const line of priceTable) {
    if (!line || !line.enabled) continue;
    if (line.id === cleanId || (Array.isArray(line.blankIds) && line.blankIds.includes(cleanId))) {
      return line;
    }
  }
  return null;
}

/** Computes a reference price in integer VND; returns null if required price or input data is missing. */
export function estimateGarmentPrice(input: EstimatePriceInput): PriceEstimateResult | null {
  const line = input?.line;
  if (!line || line.enabled === false) return null;

  let quantity = 1;
  if (input.quantity !== undefined) {
    if (
      typeof input.quantity !== 'number' ||
      !Number.isInteger(input.quantity) ||
      input.quantity < 1 ||
      input.quantity > MAX_QTY
    ) {
      return null;
    }
    quantity = input.quantity;
  }

  let printSides = 0;
  let largePrintSides = 0;

  if (input.prints !== undefined && input.prints !== null) {
    if (!Array.isArray(input.prints)) return null;
    const areaMaxCm = new Map<string, number>();
    for (const layer of input.prints) {
      if (!layer || typeof layer !== 'object') continue;
      const area = typeof layer.area === 'string' ? layer.area.trim().toLowerCase() : '';
      if (!area) continue;
      let widthCm = 0;
      if (typeof layer.widthCm === 'number' && Number.isFinite(layer.widthCm) && layer.widthCm > 0) {
        widthCm = layer.widthCm;
      } else if (typeof layer.widthM === 'number' && Number.isFinite(layer.widthM) && layer.widthM > 0) {
        widthCm = Math.round(layer.widthM * 10_000) / 100;
      }
      areaMaxCm.set(area, Math.max(areaMaxCm.get(area) ?? 0, widthCm));
    }
    printSides = areaMaxCm.size;

    const thresholdCm = line.largePrintMinWidthCm ?? DEFAULT_LARGE_PRINT_MIN_WIDTH_CM;
    if (line.largePrintSurcharge !== null && line.largePrintSurcharge > 0) {
      for (const maxCm of areaMaxCm.values()) {
        if (maxCm >= thresholdCm) largePrintSides++;
      }
    }
  } else {
    if (
      typeof input.printSides !== 'number' ||
      !Number.isInteger(input.printSides) ||
      input.printSides < 0 ||
      input.printSides > 10
    ) {
      return null;
    }
    printSides = input.printSides;
  }

  let baseUnitPrice: number | null = null;
  if (printSides === 0) {
    baseUnitPrice = line.blankPrice;
  } else if (printSides === 1) {
    baseUnitPrice = line.print1SidePrice;
  } else if (printSides === 2) {
    baseUnitPrice = line.print2SidesPrice;
  } else if (line.print2SidesPrice !== null && line.extraSidePrice !== null) {
    baseUnitPrice = line.print2SidesPrice + (printSides - 2) * line.extraSidePrice;
  }

  if (baseUnitPrice === null || !Number.isSafeInteger(baseUnitPrice) || baseUnitPrice < 1) {
    return null;
  }

  const surchargePerUnit =
    largePrintSides > 0 && line.largePrintSurcharge !== null && Number.isSafeInteger(line.largePrintSurcharge)
      ? largePrintSides * Math.max(0, line.largePrintSurcharge)
      : 0;

  const unitPriceBeforeDiscount = baseUnitPrice + surchargePerUnit;
  const tiers = sanitizeBulkDiscounts(line.bulkDiscounts);

  let appliedTier: QuantityDiscountTier | null = null;
  let nextTier: QuantityDiscountTier | null = null;
  for (const tier of tiers) {
    if (tier.minQty <= quantity) appliedTier = tier;
    else if (!nextTier) nextTier = tier;
  }

  let discountPerUnit = 0;
  if (appliedTier) {
    if (appliedTier.type === 'percent') {
      discountPerUnit = Math.round((unitPriceBeforeDiscount * appliedTier.value) / 100);
    } else {
      discountPerUnit = Math.round(appliedTier.value);
    }
    discountPerUnit = Math.min(unitPriceBeforeDiscount, Math.max(0, discountPerUnit));
  }

  const unitPrice = unitPriceBeforeDiscount - discountPerUnit;
  const subtotal = unitPriceBeforeDiscount * quantity;
  const totalDiscount = discountPerUnit * quantity;
  const totalPrice = unitPrice * quantity;

  if (
    !Number.isSafeInteger(unitPrice) ||
    !Number.isSafeInteger(subtotal) ||
    !Number.isSafeInteger(totalDiscount) ||
    !Number.isSafeInteger(totalPrice)
  ) {
    return null;
  }

  return {
    lineId: line.id,
    lineNameVi: line.nameVi,
    lineNameEn: line.nameEn || line.nameVi,
    quantity,
    printSides,
    largePrintSides,
    baseUnitPrice,
    surchargePerUnit,
    unitPriceBeforeDiscount,
    discountPerUnit,
    unitPrice,
    subtotal,
    totalDiscount,
    totalPrice,
    appliedTier,
    nextTier,
  };
}

/** Resolves a product line by `lineId` or `blankId` and computes its reference price estimate. */
export function estimateStudioPrice(params: {
  priceTable: ReadonlyArray<StudioPriceLine> | null | undefined;
  lineId?: string | null;
  blankId?: string | null;
  printSides?: number | null;
  prints?: ReadonlyArray<PrintLayerMeasure> | null;
  quantity?: number | null;
}): PriceEstimateResult | null {
  if (!Array.isArray(params?.priceTable)) return null;
  let line: StudioPriceLine | null = null;
  const cleanLineId = cleanText(params.lineId, 64);
  if (cleanLineId) {
    line = params.priceTable.find((item) => item && item.enabled && item.id === cleanLineId) || null;
  } else {
    line = findPriceLineForBlank(params.priceTable, params.blankId);
  }
  return estimateGarmentPrice({
    line,
    printSides: params.printSides,
    prints: params.prints,
    quantity: params.quantity,
  });
}

interface DimensionMatch {
  index: number;
  status: 'in-range' | 'below-min' | 'above-max';
  matches: number[];
}

function matchDimension(
  rows: ReadonlyArray<SizeChartRow>,
  value: number,
  minKey: 'heightMin' | 'weightMin',
  maxKey: 'heightMax' | 'weightMax',
  preferSmallerOnTie: boolean,
): DimensionMatch | null {
  const validIndices: number[] = [];
  const matches: number[] = [];

  for (let i = 0; i < rows.length; i++) {
    const min = rows[i][minKey];
    const max = rows[i][maxKey];
    if (min === null && max === null) continue;
    validIndices.push(i);
    const lo = min ?? -Infinity;
    const hi = max ?? Infinity;
    if (value >= lo && value <= hi) matches.push(i);
  }

  if (!validIndices.length) return null;

  if (matches.length) {
    const index = preferSmallerOnTie ? matches[0] : matches[matches.length - 1];
    return { index, status: 'in-range', matches };
  }

  const firstIdx = validIndices[0];
  const lastIdx = validIndices[validIndices.length - 1];
  const firstMin = rows[firstIdx][minKey];
  const lastMax = rows[lastIdx][maxKey];

  if (firstMin !== null && value < firstMin) {
    return { index: firstIdx, status: 'below-min', matches: [] };
  }
  if (lastMax !== null && value > lastMax) {
    return { index: lastIdx, status: 'above-max', matches: [] };
  }

  // Value falls in a gap between two size rows: pick the nearest row
  let bestIdx = firstIdx;
  let bestDist = Infinity;
  for (const idx of validIndices) {
    const lo = rows[idx][minKey] ?? -Infinity;
    const hi = rows[idx][maxKey] ?? Infinity;
    const dist = value < lo ? lo - value : value > hi ? value - hi : 0;
    if (dist < bestDist || (dist === bestDist && !preferSmallerOnTie)) {
      bestDist = dist;
      bestIdx = idx;
    }
  }
  return { index: bestIdx, status: 'in-range', matches: [] };
}

/** Recommends a size from height (cm), weight (kg), and fit preference; returns null when data is missing. */
export function recommendSize(input: RecommendSizeInput): SizeRecommendation | null {
  if (
    !input ||
    typeof input.heightCm !== 'number' ||
    !Number.isFinite(input.heightCm) ||
    input.heightCm < MIN_HEIGHT_CM ||
    input.heightCm > MAX_HEIGHT_CM ||
    typeof input.weightKg !== 'number' ||
    !Number.isFinite(input.weightKg) ||
    input.weightKg < MIN_WEIGHT_KG ||
    input.weightKg > MAX_WEIGHT_KG
  ) {
    return null;
  }

  const rows = getUsableSizeRows(input.sizes);
  if (!rows.length) return null;

  const fit: FitPreference = input.fit === 'fitted' || input.fit === 'loose' ? input.fit : 'regular';
  const preferSmallerOnTie = fit === 'fitted';

  const hMatch = matchDimension(rows, input.heightCm, 'heightMin', 'heightMax', preferSmallerOnTie);
  const wMatch = matchDimension(rows, input.weightKg, 'weightMin', 'weightMax', preferSmallerOnTie);
  if (!hMatch && !wMatch) return null;

  let baseIdx: number;
  if (hMatch && wMatch) {
    // Weight is always a floor so the garment never feels tight across chest/belly
    baseIdx = Math.max(wMatch.index, Math.ceil((hMatch.index + wMatch.index) / 2));
  } else if (wMatch) {
    baseIdx = wMatch.index;
  } else {
    baseIdx = hMatch!.index;
  }

  let rangeStatus: 'in-range' | 'below-min' | 'above-max' = 'in-range';
  if (wMatch?.status === 'above-max' || hMatch?.status === 'above-max') {
    rangeStatus = 'above-max';
  } else if (
    (wMatch?.status === 'below-min' && (!hMatch || hMatch.status === 'below-min')) ||
    (hMatch?.status === 'below-min' && !wMatch)
  ) {
    rangeStatus = 'below-min';
  }

  let finalIdx = baseIdx;
  if (fit === 'loose') {
    finalIdx = Math.min(rows.length - 1, baseIdx + 1);
  } else if (fit === 'fitted' && hMatch && wMatch && baseIdx > wMatch.index) {
    finalIdx = Math.max(wMatch.index, baseIdx - 1);
  }

  let altIdx: number | null = null;
  if (fit === 'loose' && finalIdx > baseIdx) {
    altIdx = baseIdx;
  } else if (fit === 'fitted') {
    if (hMatch && wMatch && hMatch.index > finalIdx && finalIdx < rows.length - 1) {
      altIdx = finalIdx + 1;
    } else if (wMatch && wMatch.matches.length > 1) {
      const other = wMatch.matches.find((idx) => idx !== finalIdx);
      if (other !== undefined) altIdx = other;
    }
  } else {
    if (hMatch && wMatch && hMatch.index !== wMatch.index) {
      if (hMatch.index > finalIdx && finalIdx < rows.length - 1) altIdx = finalIdx + 1;
      else if (wMatch.index < finalIdx && finalIdx > 0) altIdx = finalIdx - 1;
    } else if (wMatch && wMatch.matches.length > 1) {
      const other = wMatch.matches.find((idx) => idx !== finalIdx);
      if (other !== undefined) altIdx = other;
    } else if (hMatch && hMatch.matches.length > 1) {
      const other = hMatch.matches.find((idx) => idx !== finalIdx);
      if (other !== undefined) altIdx = other;
    }
  }

  const row = rows[finalIdx];
  const alternativeSize = altIdx !== null && altIdx !== finalIdx ? rows[altIdx].size : null;

  let noteVi: string;
  let noteEn: string;
  if (rangeStatus === 'below-min') {
    noteVi = 'Hơi nhỏ so với bảng size — nhắn Zalo để shop tư vấn thêm';
    noteEn = 'Slightly below chart — message Zalo for sizing help';
  } else if (rangeStatus === 'above-max') {
    noteVi = 'Vượt bảng size chuẩn — nhắn Zalo để shop tư vấn size phù hợp';
    noteEn = 'Above standard chart — message Zalo for custom sizing help';
  } else if (alternativeSize && altIdx !== null && altIdx < finalIdx) {
    noteVi = `Mặc thoải mái; thích gọn hơn chọn size ${alternativeSize}`;
    noteEn = `Relaxed fit; pick ${alternativeSize} for a snugger look`;
  } else if (alternativeSize && altIdx !== null && altIdx > finalIdx) {
    noteVi = `Vừa vặn; thích rộng hơn chọn size ${alternativeSize}`;
    noteEn = `Balanced fit; pick ${alternativeSize} for a looser look`;
  } else {
    noteVi = 'Vừa đẹp theo số đo của bạn';
    noteEn = 'Great match for your measurements';
  }

  return {
    size: row.size,
    row,
    alternativeSize,
    rangeStatus,
    noteVi,
    noteEn,
  };
}

/** Formats a non-negative integer VND amount cleanly without locale drift across runtimes. */
export function formatVnd(amount: number | null | undefined, lang: 'vi' | 'en' = 'vi'): string {
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0) return '';
  const rounded = Math.round(amount);
  const sep = lang === 'en' ? ',' : '.';
  const grouped = String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, sep);
  return lang === 'en' ? `${grouped} VND` : `${grouped}đ`;
}

/** Short customer-facing label for a single bulk discount tier. */
export function formatDiscountTier(tier: QuantityDiscountTier, lang: 'vi' | 'en' = 'vi'): string {
  if (tier.type === 'percent') {
    return lang === 'en' ? `${tier.minQty}+ pcs: -${tier.value}%` : `Từ ${tier.minQty} áo: -${tier.value}%`;
  }
  const off = formatVnd(tier.value, lang);
  return lang === 'en' ? `${tier.minQty}+ pcs: -${off}/pc` : `Từ ${tier.minQty} áo: -${off}/áo`;
}

/** Short customer-facing range label for height (cm) or weight (kg). */
export function formatSizeRange(
  min: number | null,
  max: number | null,
  unit: 'cm' | 'kg',
): string {
  if (min !== null && max !== null) return `${min}–${max} ${unit}`;
  if (max !== null) return `≤ ${max} ${unit}`;
  if (min !== null) return `≥ ${min} ${unit}`;
  return '';
}

export type RowMoveDirection = 'top' | 'up' | 'down' | 'bottom';

/** Returns a new array with the item at `index` moved in `direction` (non-mutating). */
export function moveArrayItem<T>(
  list: ReadonlyArray<T>,
  index: number,
  direction: RowMoveDirection,
): T[] {
  const copy = [...list];
  if (index < 0 || index >= copy.length) return copy;
  let target = index;
  if (direction === 'top') target = 0;
  else if (direction === 'up') target = Math.max(0, index - 1);
  else if (direction === 'down') target = Math.min(copy.length - 1, index + 1);
  else if (direction === 'bottom') target = copy.length - 1;
  if (target === index) return copy;
  const [item] = copy.splice(index, 1);
  copy.splice(target, 0, item);
  return copy;
}
