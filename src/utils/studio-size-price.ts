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
  /** Layer kind ('graphic' | 'text'); text layers count as prints in reference pricing */
  kind?: 'graphic' | 'text';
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

export interface SaleDiscountResult {
  /** Original reference price before sale discount (integer VND) */
  originalPrice: number;
  /** Validated sale discount percentage strictly in (0, 90] (0.1% step) */
  percent: number;
  /** Discount off originalPrice (integer VND) */
  discountAmount: number;
  /** Final discounted price rounded to nearest integer VND */
  salePrice: number;
}

/**
 * Applies a sale percentage (0 < percent <= 90, matching `salePercentOf`) to an integer VND price.
 * Rounds to whole VND (`Math.round`) using integer tenths of percent to prevent float drift.
 * Returns `null` when price or percent is invalid/disabled.
 */
export function applySalePercent(
  originalPrice: number | null | undefined,
  salePercent: number | null | undefined,
): SaleDiscountResult | null {
  if (
    typeof originalPrice !== 'number' ||
    !Number.isFinite(originalPrice) ||
    originalPrice < 1 ||
    originalPrice > MAX_PRICE_VND
  ) {
    return null;
  }
  if (
    typeof salePercent !== 'number' ||
    !Number.isFinite(salePercent) ||
    salePercent <= 0 ||
    salePercent > 90
  ) {
    return null;
  }
  const pctTenths = Math.round(salePercent * 10);
  if (pctTenths <= 0 || pctTenths > 900) return null;
  const price = Math.round(originalPrice);
  const salePrice = Math.max(0, Math.round((price * (1000 - pctTenths)) / 1000));
  const discountAmount = Math.max(0, price - salePrice);
  if (!Number.isSafeInteger(salePrice) || !Number.isSafeInteger(discountAmount)) return null;
  return {
    originalPrice: price,
    percent: pctTenths / 10,
    discountAmount,
    salePrice,
  };
}

/** Formats a validated sale discount percentage as `-x%`, or `''` when disabled/invalid. */
export function formatSalePercent(percent: number | null | undefined): string {
  if (typeof percent !== 'number' || !Number.isFinite(percent) || percent <= 0 || percent > 90) {
    return '';
  }
  const clean = Math.round(percent * 10) / 10;
  return clean > 0 ? `-${clean}%` : '';
}

export interface SizePriceVisibility {
  showPrices: boolean;
  showSizes: boolean;
  visible: boolean;
  priceLines: StudioPriceLine[];
  sizeLines: StudioPriceLine[];
}

/**
 * Resolves whether the customer-facing "Size & giá" trigger and each section should be shown.
 * Respects admin switches and hides any section that has no real configured rows.
 */
export function resolveSizePriceVisibility(params: {
  showPriceEstimate?: boolean | null;
  showSizeGuide?: boolean | null;
  priceTable?: ReadonlyArray<StudioPriceLine> | null;
}): SizePriceVisibility {
  const cleanTable = sanitizePriceTable(params?.priceTable);
  const priceLines = params?.showPriceEstimate === true ? getPublicPriceLines(cleanTable) : [];
  const sizeLines = params?.showSizeGuide === true ? getPublicSizeLines(cleanTable) : [];
  const showPrices = priceLines.length > 0;
  const showSizes = sizeLines.length > 0;
  return {
    showPrices,
    showSizes,
    visible: showPrices || showSizes,
    priceLines,
    sizeLines,
  };
}

// ==================== SHARED CUSTOMER MODAL (360px-SAFE, PURE DOM, PORTALED TO BODY) ====================

export const SIZE_PRICE_MODAL_ID = 'itsme-size-price-modal';

export interface SizePriceModalSaleInfo {
  /** Product code shown in the detail-page sale banner */
  code?: string;
  /** Sale discount percentage strictly in (0, 90] */
  percent: number;
}

export interface SizePriceModalStudioContext {
  /** Active 3D blank id to highlight & preselect */
  blankId?: string;
  blankNameVi?: string;
  blankNameEn?: string;
  /** Placed print layers on the 3D garment for live reference estimate */
  prints?: ReadonlyArray<PrintLayerMeasure>;
}

export interface SizePriceModalOptions {
  priceTable: ReadonlyArray<StudioPriceLine> | null | undefined;
  showPriceEstimate: boolean;
  showSizeGuide: boolean;
  studio?: SizePriceModalStudioContext | null;
  sale?: SizePriceModalSaleInfo | null;
  initialTab?: 'price' | 'size';
}

export interface SizePriceModalHandle {
  close: () => void;
}

const SIZE_PRICE_STYLE_ID = 'itsme-sp-modal-style';
const SIZE_CALC_SESSION_KEY = 'itsme-size-calc-v1';

interface SavedSizeCalc {
  h: string;
  w: string;
  fit: FitPreference;
}

let activeModalClose: (() => void) | null = null;

function readSavedSizeCalc(): SavedSizeCalc {
  const fallback: SavedSizeCalc = { h: '', w: '', fit: 'regular' };
  if (typeof sessionStorage === 'undefined') return fallback;
  try {
    const raw = sessionStorage.getItem(SIZE_CALC_SESSION_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const h = typeof parsed.h === 'string' && /^\d{0,3}(?:\.\d?)?$/.test(parsed.h) ? parsed.h : '';
    const w = typeof parsed.w === 'string' && /^\d{0,3}(?:\.\d?)?$/.test(parsed.w) ? parsed.w : '';
    const fit: FitPreference =
      parsed.fit === 'fitted' || parsed.fit === 'loose' ? parsed.fit : 'regular';
    return { h, w, fit };
  } catch {
    return fallback;
  }
}

function writeSavedSizeCalc(next: SavedSizeCalc): void {
  if (typeof sessionStorage === 'undefined') return;
  try {
    sessionStorage.setItem(SIZE_CALC_SESSION_KEY, JSON.stringify(next));
  } catch {}
}

function ensureSizePriceStyles(): void {
  if (typeof document === 'undefined' || document.getElementById(SIZE_PRICE_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = SIZE_PRICE_STYLE_ID;
  style.textContent = `
#${SIZE_PRICE_MODAL_ID} {
  position: fixed;
  inset: 0;
  z-index: 200;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding: 0.5rem;
  background-color: var(--color-overlay, rgba(8, 12, 24, 0.65));
  backdrop-filter: blur(4px);
  box-sizing: border-box;
}
@media (min-width: 640px) {
  #${SIZE_PRICE_MODAL_ID} {
    align-items: center;
    padding: 1rem;
  }
}
#${SIZE_PRICE_MODAL_ID} *, #${SIZE_PRICE_MODAL_ID} *::before, #${SIZE_PRICE_MODAL_ID} *::after {
  box-sizing: border-box;
}
.itsme-sp-dialog {
  width: 100%;
  max-width: 34rem;
  max-height: 90dvh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: 1.125rem;
  border: 1px solid var(--color-rule);
  background-color: var(--color-paper);
  color: var(--color-ink);
  box-shadow: 0 22px 54px rgba(0, 0, 0, 0.42);
}
.itsme-sp-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.625rem 0.75rem;
  border-bottom: 1px solid var(--color-rule);
  background-color: var(--color-paper-2);
}
.itsme-sp-title {
  margin: 0;
  min-width: 0;
  font-size: 0.95rem;
  font-weight: 700;
  line-height: 1.3;
  color: var(--color-ink);
}
.itsme-sp-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 2.75rem;
  min-height: 2.75rem;
  flex-shrink: 0;
  cursor: pointer;
  border-radius: 0.75rem;
  border: 1px solid var(--color-rule);
  background-color: var(--color-paper);
  color: var(--color-ink);
  font-size: 1rem;
  font-weight: 700;
}
.itsme-sp-close:hover {
  border-color: var(--color-accent);
  color: var(--color-accent);
}
.itsme-sp-tabs {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.375rem;
  padding: 0.5rem 0.75rem 0;
  background-color: var(--color-paper);
}
.itsme-sp-tab {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 2.75rem;
  padding: 0.35rem 0.625rem;
  cursor: pointer;
  border-radius: 0.75rem;
  border: 1px solid var(--color-rule);
  background-color: var(--color-paper-2);
  color: var(--color-ink);
  font-size: 0.8125rem;
  font-weight: 600;
}
.itsme-sp-tab.is-active {
  border-color: var(--color-accent);
  background-color: var(--color-accent);
  color: var(--color-on-accent);
}
.itsme-sp-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
}
.itsme-sp-note {
  margin: 0;
  padding: 0.5rem 0.7rem;
  border-radius: 0.75rem;
  border: 1px solid var(--color-rule);
  background-color: var(--color-paper-2);
  color: var(--color-muted);
  font-size: 0.75rem;
  line-height: 1.45;
}
.itsme-sp-sale-banner {
  margin: 0;
  padding: 0.5rem 0.75rem;
  border-radius: 0.75rem;
  border: 1px solid rgba(251, 113, 133, 0.55);
  background: linear-gradient(135deg, rgba(225, 29, 72, 0.16), rgba(194, 65, 12, 0.14));
  color: #fda4af;
  font-size: 0.8125rem;
  font-weight: 700;
  line-height: 1.35;
}
.light .itsme-sp-sale-banner {
  color: #be123c;
  background: linear-gradient(135deg, rgba(225, 29, 72, 0.11), rgba(194, 65, 12, 0.09));
}
.itsme-sp-card {
  border-radius: 0.9rem;
  border: 1px solid var(--color-rule);
  background-color: var(--color-paper-2);
  padding: 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  min-width: 0;
}
.itsme-sp-card.is-highlight {
  border-color: var(--color-accent);
  background-color: color-mix(in srgb, var(--color-accent) 9%, var(--color-paper-2));
}
.itsme-sp-card-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.35rem;
}
.itsme-sp-card-name {
  margin: 0;
  font-size: 0.875rem;
  font-weight: 700;
  color: var(--color-ink);
  min-width: 0;
}
.itsme-sp-ref-badge {
  display: inline-flex;
  align-items: center;
  padding: 0.16rem 0.5rem;
  border-radius: 999px;
  border: 1px solid var(--color-accent);
  background-color: var(--color-accent-soft);
  color: var(--color-accent);
  font-size: 0.6875rem;
  font-weight: 700;
  white-space: nowrap;
}
.itsme-sp-price-row {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.35rem 0.5rem;
  padding-top: 0.35rem;
  border-top: 1px dashed color-mix(in srgb, var(--color-rule) 75%, transparent);
  font-size: 0.8125rem;
}
.itsme-sp-price-row:first-of-type {
  border-top: 0;
  padding-top: 0.15rem;
}
.itsme-sp-price-lbl {
  color: var(--color-muted);
}
.itsme-sp-price-val {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: flex-end;
  gap: 0.35rem;
  font-variant-numeric: tabular-nums;
}
.itsme-sp-old-price {
  color: var(--color-muted);
  text-decoration: line-through;
  font-size: 0.75rem;
  opacity: 0.8;
}
.itsme-sp-sale-price {
  color: #fda4af;
  font-weight: 800;
  font-size: 0.875rem;
}
.light .itsme-sp-sale-price {
  color: #be123c;
}
.itsme-sp-sale-chip {
  display: inline-flex;
  align-items: center;
  padding: 0.12rem 0.42rem;
  border-radius: 999px;
  background: linear-gradient(135deg, #e11d48, #c2410c);
  color: #ffffff;
  font-size: 0.6875rem;
  font-weight: 700;
  line-height: 1.2;
}
.itsme-sp-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
}
.itsme-sp-pill {
  display: inline-flex;
  align-items: center;
  padding: 0.15rem 0.5rem;
  border-radius: 999px;
  border: 1px solid var(--color-rule);
  background-color: var(--color-paper);
  color: var(--color-ink);
  font-size: 0.72rem;
  font-weight: 600;
}
.itsme-sp-subnote {
  margin: 0;
  font-size: 0.74rem;
  line-height: 1.4;
  color: var(--color-muted);
}
.itsme-sp-qty-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}
.itsme-sp-qty-ctrl {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
}
.itsme-sp-qty-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 2.75rem;
  min-height: 2.75rem;
  cursor: pointer;
  border-radius: 0.65rem;
  border: 1px solid var(--color-rule);
  background-color: var(--color-paper);
  color: var(--color-ink);
  font-size: 1.05rem;
  font-weight: 700;
}
.itsme-sp-qty-btn:hover {
  border-color: var(--color-accent);
  color: var(--color-accent);
}
.itsme-sp-input, .itsme-sp-select {
  width: 100%;
  min-width: 0;
  min-height: 2.75rem;
  border-radius: 0.75rem;
  border: 1px solid var(--color-rule);
  background-color: var(--color-paper);
  color: var(--color-ink);
  padding: 0.45rem 0.7rem;
  font-size: 1rem;
}
.itsme-sp-input:focus, .itsme-sp-select:focus {
  outline: 2px solid var(--color-focus);
  outline-offset: 1px;
  border-color: var(--color-accent);
}
.itsme-sp-qty-input {
  width: 4.25rem;
  text-align: center;
  padding: 0.4rem 0.35rem;
}
.itsme-sp-grid2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.5rem;
}
.itsme-sp-field {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  min-width: 0;
}
.itsme-sp-label {
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--color-muted);
}
.itsme-sp-fit-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.375rem;
}
.itsme-sp-fit-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 2.75rem;
  padding: 0.3rem 0.35rem;
  cursor: pointer;
  border-radius: 0.75rem;
  border: 1px solid var(--color-rule);
  background-color: var(--color-paper);
  color: var(--color-ink);
  font-size: 0.78rem;
  font-weight: 600;
  text-align: center;
}
.itsme-sp-fit-btn.is-active {
  border-color: var(--color-accent);
  background-color: var(--color-accent);
  color: var(--color-on-accent);
}
.itsme-sp-result {
  border-radius: 0.85rem;
  border: 1px solid var(--color-rule);
  background-color: var(--color-paper);
  padding: 0.65rem 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}
.itsme-sp-result.has-match {
  border-color: var(--color-accent);
  background-color: var(--color-accent-soft);
}
.itsme-sp-result-size {
  font-size: 1rem;
  font-weight: 800;
  color: var(--color-ink);
}
.itsme-sp-table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  font-size: 0.78rem;
}
.itsme-sp-table th, .itsme-sp-table td {
  padding: 0.45rem 0.35rem;
  border-bottom: 1px solid color-mix(in srgb, var(--color-rule) 70%, transparent);
  text-align: left;
  word-break: break-word;
}
.itsme-sp-table th {
  color: var(--color-muted);
  font-weight: 700;
  font-size: 0.72rem;
}
.itsme-sp-table tr.is-match td {
  background-color: var(--color-accent-soft);
  font-weight: 700;
  color: var(--color-ink);
}
.itsme-sp-sec-heading {
  margin: 0.2rem 0 0;
  font-size: 0.76rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  color: var(--color-muted);
}
`;
  document.head.appendChild(style);
}

/** Closes the open Size & Price modal if present. */
export function closeSizePriceModal(): void {
  if (activeModalClose) {
    activeModalClose();
    activeModalClose = null;
  }
  if (typeof document !== 'undefined') {
    document.getElementById(SIZE_PRICE_MODAL_ID)?.remove();
  }
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function formatSidesText(sides: number, lang: 'vi' | 'en'): string {
  if (sides <= 0) return lang === 'en' ? 'Plain blank (no print)' : 'Áo\u00A0trơn (chưa đặt hình)';
  if (sides === 1) return lang === 'en' ? '1-side print' : 'In\u00A01\u00A0mặt';
  if (sides === 2) return lang === 'en' ? '2-side print' : 'In\u00A02\u00A0mặt';
  return lang === 'en' ? `${sides}-side print` : `In\u00A0${sides}\u00A0mặt`;
}

/**
 * Opens the responsive 360px-safe Size & Reference Price modal portaled to `document.body`.
 * Always labels prices as reference prices; shows strikethrough + discounted price + `-x%` when `sale.percent > 0`.
 * Uses pure DOM APIs (`textContent`, never `innerHTML`) and cleans up automatically on ESC or `astro:before-swap`.
 */
export function openSizePriceModal(options: SizePriceModalOptions): SizePriceModalHandle | null {
  if (typeof document === 'undefined' || typeof window === 'undefined') return null;

  const vis = resolveSizePriceVisibility(options);
  if (!vis.visible) return null;

  closeSizePriceModal();
  ensureSizePriceStyles();

  const validSalePct =
    options.sale && applySalePercent(1000, options.sale.percent)
      ? Math.round(options.sale.percent * 10) / 10
      : 0;
  const saleCode = cleanText(options.sale?.code, 48);

  const savedCalc = readSavedSizeCalc();
  let activeTab: 'price' | 'size' =
    options.initialTab === 'size' && vis.showSizes
      ? 'size'
      : vis.showPrices
        ? 'price'
        : 'size';
  let studioQty = 1;
  let heightStr = savedCalc.h;
  let weightStr = savedCalc.w;
  let fitPref: FitPreference = savedCalc.fit;

  const matchedSizeLine = options.studio?.blankId
    ? findPriceLineForBlank(vis.sizeLines, options.studio.blankId)
    : null;
  let selectedSizeLineId = matchedSizeLine?.id || vis.sizeLines[0]?.id || '';

  const overlay = el('div');
  overlay.id = SIZE_PRICE_MODAL_ID;
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-labelledby', `${SIZE_PRICE_MODAL_ID}-title`);

  const dialog = el('div', 'itsme-sp-dialog');
  const head = el('div', 'itsme-sp-head');
  const titleEl = el('h2', 'itsme-sp-title');
  titleEl.id = `${SIZE_PRICE_MODAL_ID}-title`;
  const closeBtn = el('button', 'itsme-sp-close', '✕');
  closeBtn.type = 'button';
  head.append(titleEl, closeBtn);

  const tabsBar = el('div', 'itsme-sp-tabs');
  tabsBar.setAttribute('role', 'tablist');
  const body = el('div', 'itsme-sp-body');

  dialog.append(head);
  if (vis.showPrices && vis.showSizes) dialog.append(tabsBar);
  dialog.append(body);
  overlay.append(dialog);

  const getLang = (): 'vi' | 'en' => (document.documentElement.dataset.lang === 'en' ? 'en' : 'vi');

  const buildPriceValueNode = (rawPrice: number, lang: 'vi' | 'en', salePct: number): HTMLElement => {
    const valWrap = el('span', 'itsme-sp-price-val');
    const saleRes = salePct > 0 ? applySalePercent(rawPrice, salePct) : null;
    if (saleRes) {
      valWrap.append(
        el('del', 'itsme-sp-old-price', formatVnd(saleRes.originalPrice, lang)),
        el('strong', 'itsme-sp-sale-price', formatVnd(saleRes.salePrice, lang)),
        el('span', 'itsme-sp-sale-chip', formatSalePercent(saleRes.percent)),
      );
    } else {
      valWrap.append(el('strong', undefined, formatVnd(rawPrice, lang)));
    }
    return valWrap;
  };

  const renderPriceView = (lang: 'vi' | 'en') => {
    const nodes: HTMLElement[] = [];

    nodes.push(
      el(
        'p',
        'itsme-sp-note',
        lang === 'en'
          ? '💡 Reference price — final quote confirmed on Zalo by design & qty.'
          : '💡 Giá\u00A0tham\u00A0khảo — shop báo\u00A0giá chuẩn theo mẫu & số\u00A0lượng qua\u00A0Zalo.',
      ),
    );

    if (validSalePct > 0) {
      const pctTxt = formatSalePercent(validSalePct);
      const bannerTxt =
        lang === 'en'
          ? saleCode
            ? `🏷️ ${saleCode} is on sale ${pctTxt}`
            : `🏷️ On sale ${pctTxt}`
          : saleCode
            ? `🏷️ Mẫu ${saleCode} đang\u00A0giảm\u00A0giá ${pctTxt}`
            : `🏷️ Đang\u00A0giảm\u00A0giá ${pctTxt}`;
      nodes.push(el('p', 'itsme-sp-sale-banner', bannerTxt));
    }

    const studioBlankId = options.studio?.blankId || '';
    const studioLine = studioBlankId ? findPriceLineForBlank(vis.priceLines, studioBlankId) : null;

    if (options.studio && studioLine) {
      const estCard = el('div', 'itsme-sp-card is-highlight');
      const estHead = el('div', 'itsme-sp-card-head');
      estHead.append(
        el(
          'h3',
          'itsme-sp-card-name',
          lang === 'en' ? '✨ Current 3D design' : '✨ Mẫu đang\u00A0thiết\u00A0kế',
        ),
        el('span', 'itsme-sp-ref-badge', lang === 'en' ? 'Reference price' : 'Giá\u00A0tham\u00A0khảo'),
      );

      const lineLabel = lang === 'en' ? studioLine.nameEn || studioLine.nameVi : studioLine.nameVi || studioLine.nameEn;
      const printLayers = options.studio.prints || [];
      const distinctAreas = new Set(
        printLayers.map((p) => (typeof p?.area === 'string' ? p.area.trim().toLowerCase() : '')).filter(Boolean),
      ).size;
      const hasTextLayer = printLayers.some((p) => p?.kind === 'text');
      const sidesLabel = hasTextLayer && distinctAreas > 0
        ? `${formatSidesText(distinctAreas, lang)} (${lang === 'en' ? 'incl. text' : 'gồm chữ\u00A0in'})`
        : formatSidesText(distinctAreas, lang);

      const metaLine = el('p', 'itsme-sp-subnote', `${lineLabel} • ${sidesLabel}`);

      const qtyRow = el('div', 'itsme-sp-qty-row');
      qtyRow.append(el('span', 'itsme-sp-label', lang === 'en' ? 'Quantity:' : 'Số\u00A0lượng:'));
      const qtyCtrl = el('div', 'itsme-sp-qty-ctrl');
      const minusBtn = el('button', 'itsme-sp-qty-btn', '−');
      minusBtn.type = 'button';
      minusBtn.setAttribute('aria-label', lang === 'en' ? 'Decrease quantity' : 'Giảm số lượng');
      const qtyInput = el('input', 'itsme-sp-input itsme-sp-qty-input');
      qtyInput.type = 'number';
      qtyInput.inputMode = 'numeric';
      qtyInput.min = '1';
      qtyInput.max = '999';
      qtyInput.value = String(studioQty);
      qtyInput.setAttribute('aria-label', lang === 'en' ? 'Quantity' : 'Số lượng áo');
      const plusBtn = el('button', 'itsme-sp-qty-btn', '+');
      plusBtn.type = 'button';
      plusBtn.setAttribute('aria-label', lang === 'en' ? 'Increase quantity' : 'Tăng số lượng');
      qtyCtrl.append(minusBtn, qtyInput, plusBtn);
      qtyRow.append(qtyCtrl);

      const estOut = el('div');
      estOut.style.display = 'flex';
      estOut.style.flexDirection = 'column';
      estOut.style.gap = '0.3rem';

      const paintEst = () => {
        estOut.replaceChildren();
        const est = estimateGarmentPrice({
          line: studioLine,
          prints: printLayers,
          quantity: studioQty,
        });
        if (!est) {
          estOut.append(
            el(
              'p',
              'itsme-sp-subnote',
              lang === 'en'
                ? 'Message Zalo for an exact quote on this print setup.'
                : 'Nhắn\u00A0Zalo để shop báo\u00A0giá chi\u00A0tiết cho kiểu in này nhé!',
            ),
          );
          return;
        }

        const unitRow = el('div', 'itsme-sp-price-row');
        unitRow.append(el('span', 'itsme-sp-price-lbl', lang === 'en' ? 'Est. per shirt' : 'Ước\u00A0lượng / áo'));
        const unitVal = el('span', 'itsme-sp-price-val');
        if (est.discountPerUnit > 0) {
          unitVal.append(
            el('del', 'itsme-sp-old-price', formatVnd(est.unitPriceBeforeDiscount, lang)),
            el('strong', 'itsme-sp-sale-price', formatVnd(est.unitPrice, lang)),
          );
          if (est.appliedTier) {
            const chipTxt =
              est.appliedTier.type === 'percent'
                ? `-${est.appliedTier.value}%`
                : `-${formatVnd(est.appliedTier.value, lang)}`;
            unitVal.append(el('span', 'itsme-sp-sale-chip', chipTxt));
          }
        } else {
          unitVal.append(el('strong', undefined, formatVnd(est.unitPrice, lang)));
        }
        unitRow.append(unitVal);
        estOut.append(unitRow);

        if (est.quantity > 1) {
          const totalRow = el('div', 'itsme-sp-price-row');
          totalRow.append(
            el(
              'span',
              'itsme-sp-price-lbl',
              lang === 'en' ? `Total (${est.quantity} pcs)` : `Tạm\u00A0tính (${est.quantity}\u00A0áo)`,
            ),
            el('strong', undefined, formatVnd(est.totalPrice, lang)),
          );
          estOut.append(totalRow);
        }

        if (est.largePrintSides > 0 && est.surchargePerUnit > 0) {
          estOut.append(
            el(
              'p',
              'itsme-sp-subnote',
              lang === 'en'
                ? `Includes large-print surcharge (${est.largePrintSides} side): +${formatVnd(est.surchargePerUnit, lang)}/pc`
                : `Gồm phụ\u00A0thu hình lớn (${est.largePrintSides}\u00A0mặt): +${formatVnd(est.surchargePerUnit, lang)}/áo`,
            ),
          );
        }

        if (est.nextTier) {
          estOut.append(
            el(
              'p',
              'itsme-sp-subnote',
              lang === 'en'
                ? `💡 ${formatDiscountTier(est.nextTier, lang)}`
                : `💡 Đặt nhiều rẻ hơn — ${formatDiscountTier(est.nextTier, lang)}`,
            ),
          );
        }
      };

      const setQty = (next: number) => {
        studioQty = Math.min(999, Math.max(1, Math.round(next) || 1));
        qtyInput.value = String(studioQty);
        paintEst();
      };
      minusBtn.addEventListener('click', () => setQty(studioQty - 1));
      plusBtn.addEventListener('click', () => setQty(studioQty + 1));
      qtyInput.addEventListener('input', () => {
        const n = Number(qtyInput.value);
        if (Number.isFinite(n) && n >= 1) {
          studioQty = Math.min(999, Math.round(n));
          paintEst();
        }
      });
      qtyInput.addEventListener('blur', () => setQty(Number(qtyInput.value)));

      paintEst();
      estCard.append(estHead, metaLine, qtyRow, estOut);
      nodes.push(estCard);
      nodes.push(
        el(
          'p',
          'itsme-sp-sec-heading',
          lang === 'en' ? 'Reference prices by garment line' : 'Bảng\u00A0giá tham\u00A0khảo các dòng áo',
        ),
      );
    }

    for (const line of vis.priceLines) {
      const isActiveBlank = Boolean(studioLine && studioLine.id === line.id);
      const card = el('div', 'itsme-sp-card');
      const cardHead = el('div', 'itsme-sp-card-head');
      cardHead.append(
        el(
          'h3',
          'itsme-sp-card-name',
          lang === 'en' ? line.nameEn || line.nameVi : line.nameVi || line.nameEn,
        ),
        el(
          'span',
          'itsme-sp-ref-badge',
          isActiveBlank
            ? lang === 'en'
              ? 'Selected • Ref.'
              : 'Đang\u00A0chọn • Tham\u00A0khảo'
            : lang === 'en'
              ? 'Reference'
              : 'Giá\u00A0tham\u00A0khảo',
        ),
      );
      card.append(cardHead);

      const priceEntries: Array<[string, number | null]> = [
        [lang === 'en' ? 'Plain blank' : 'Áo\u00A0trơn', line.blankPrice],
        [lang === 'en' ? 'Garment + 1-side print' : 'Áo + in\u00A01\u00A0mặt', line.print1SidePrice],
        [lang === 'en' ? 'Garment + 2-side print' : 'Áo + in\u00A02\u00A0mặt', line.print2SidesPrice],
      ];
      for (const [label, amount] of priceEntries) {
        if (amount === null) continue;
        const row = el('div', 'itsme-sp-price-row');
        row.append(el('span', 'itsme-sp-price-lbl', label), buildPriceValueNode(amount, lang, validSalePct));
        card.append(row);
      }

      const extras: string[] = [];
      if (line.extraSidePrice !== null && line.extraSidePrice > 0) {
        extras.push(
          lang === 'en'
            ? `Extra side (sleeve/hood): +${formatVnd(line.extraSidePrice, lang)}`
            : `Mặt thứ 3+ (tay/mũ): +${formatVnd(line.extraSidePrice, lang)}`,
        );
      }
      if (line.largePrintSurcharge !== null && line.largePrintSurcharge > 0) {
        const minCm = line.largePrintMinWidthCm ?? DEFAULT_LARGE_PRINT_MIN_WIDTH_CM;
        extras.push(
          lang === 'en'
            ? `Large print (≥ ${minCm} cm): +${formatVnd(line.largePrintSurcharge, lang)}/side`
            : `Hình lớn (≥ ${minCm}\u00A0cm): +${formatVnd(line.largePrintSurcharge, lang)}/mặt`,
        );
      }
      if (extras.length) {
        card.append(el('p', 'itsme-sp-subnote', extras.join(' • ')));
      }

      if (line.bulkDiscounts.length) {
        const pills = el('div', 'itsme-sp-pills');
        for (const tier of line.bulkDiscounts) {
          pills.append(el('span', 'itsme-sp-pill', formatDiscountTier(tier, lang)));
        }
        card.append(pills);
      }

      const note = lang === 'en' ? line.noteEn || line.noteVi : line.noteVi || line.noteEn;
      if (note) {
        card.append(el('p', 'itsme-sp-subnote', note));
      }

      nodes.push(card);
    }

    body.replaceChildren(...nodes);
  };

  const renderSizeView = (lang: 'vi' | 'en') => {
    const activeLine =
      vis.sizeLines.find((l) => l.id === selectedSizeLineId) || vis.sizeLines[0];
    if (!activeLine) return;
    selectedSizeLineId = activeLine.id;

    const nodes: HTMLElement[] = [];

    if (vis.sizeLines.length > 1) {
      const lineWrap = el('label', 'itsme-sp-field');
      lineWrap.append(el('span', 'itsme-sp-label', lang === 'en' ? 'Garment line' : 'Dòng\u00A0áo'));
      const select = el('select', 'itsme-sp-select');
      for (const line of vis.sizeLines) {
        const opt = document.createElement('option');
        opt.value = line.id;
        opt.textContent = lang === 'en' ? line.nameEn || line.nameVi : line.nameVi || line.nameEn;
        if (line.id === activeLine.id) opt.selected = true;
        select.append(opt);
      }
      select.addEventListener('change', () => {
        selectedSizeLineId = select.value;
        renderSizeView(getLang());
      });
      lineWrap.append(select);
      nodes.push(lineWrap);
    } else {
      nodes.push(
        el(
          'p',
          'itsme-sp-card-name',
          lang === 'en' ? activeLine.nameEn || activeLine.nameVi : activeLine.nameVi || activeLine.nameEn,
        ),
      );
    }

    const inputsGrid = el('div', 'itsme-sp-grid2');

    const hField = el('label', 'itsme-sp-field');
    hField.append(el('span', 'itsme-sp-label', lang === 'en' ? 'Height (cm)' : 'Chiều\u00A0cao (cm)'));
    const hInput = el('input', 'itsme-sp-input');
    hInput.type = 'number';
    hInput.inputMode = 'numeric';
    hInput.min = String(MIN_HEIGHT_CM);
    hInput.max = String(MAX_HEIGHT_CM);
    hInput.placeholder = '168';
    hInput.value = heightStr;
    hField.append(hInput);

    const wField = el('label', 'itsme-sp-field');
    wField.append(el('span', 'itsme-sp-label', lang === 'en' ? 'Weight (kg)' : 'Cân\u00A0nặng (kg)'));
    const wInput = el('input', 'itsme-sp-input');
    wInput.type = 'number';
    wInput.inputMode = 'decimal';
    wInput.step = '0.5';
    wInput.min = String(MIN_WEIGHT_KG);
    wInput.max = String(MAX_WEIGHT_KG);
    wInput.placeholder = '60';
    wInput.value = weightStr;
    wField.append(wInput);

    inputsGrid.append(hField, wField);
    nodes.push(inputsGrid);

    const fitWrap = el('div', 'itsme-sp-field');
    fitWrap.append(el('span', 'itsme-sp-label', lang === 'en' ? 'Preferred fit' : 'Kiểu\u00A0mặc'));
    const fitRow = el('div', 'itsme-sp-fit-row');
    const fitChoices: Array<[FitPreference, string, string]> = [
      ['fitted', 'Ôm\u00A0gọn', 'Fitted'],
      ['regular', 'Vừa\u00A0vặn', 'Regular'],
      ['loose', 'Rộng\u00A0rãi', 'Loose'],
    ];
    const fitButtons: HTMLButtonElement[] = [];
    for (const [val, viLbl, enLbl] of fitChoices) {
      const btn = el('button', `itsme-sp-fit-btn${fitPref === val ? ' is-active' : ''}`, lang === 'en' ? enLbl : viLbl);
      btn.type = 'button';
      btn.dataset.fit = val;
      btn.setAttribute('aria-pressed', String(fitPref === val));
      fitButtons.push(btn);
      fitRow.append(btn);
    }
    fitWrap.append(fitRow);
    nodes.push(fitWrap);

    const resultBox = el('div', 'itsme-sp-result');
    resultBox.setAttribute('aria-live', 'polite');
    nodes.push(resultBox);

    const rows = getUsableSizeRows(activeLine.sizes);
    const tableWrap = el('div', 'itsme-sp-card');
    const table = el('table', 'itsme-sp-table');
    const thead = document.createElement('thead');
    const hr = document.createElement('tr');
    const cols: Array<[string, string]> = [
      [lang === 'en' ? 'Size' : 'Size', '24%'],
      [lang === 'en' ? 'Height' : 'Chiều\u00A0cao', '38%'],
      [lang === 'en' ? 'Weight' : 'Cân\u00A0nặng', '38%'],
    ];
    for (const [label, width] of cols) {
      const th = document.createElement('th');
      th.style.width = width;
      th.textContent = label;
      hr.append(th);
    }
    thead.append(hr);
    const tbody = document.createElement('tbody');
    const rowEls: Array<{ size: string; tr: HTMLTableRowElement }> = [];
    for (const r of rows) {
      const tr = document.createElement('tr');
      const tdSize = document.createElement('td');
      tdSize.textContent = r.size;
      const tdH = document.createElement('td');
      tdH.textContent = formatSizeRange(r.heightMin, r.heightMax, 'cm') || '—';
      const tdW = document.createElement('td');
      tdW.textContent = formatSizeRange(r.weightMin, r.weightMax, 'kg') || '—';
      tr.append(tdSize, tdH, tdW);
      tbody.append(tr);
      rowEls.push({ size: r.size, tr });
    }
    table.append(thead, tbody);
    tableWrap.append(table);
    nodes.push(tableWrap);

    const updateCalc = () => {
      const hNum = heightStr.trim() ? Number(heightStr) : Number.NaN;
      const wNum = weightStr.trim() ? Number(weightStr) : Number.NaN;
      const rec =
        Number.isFinite(hNum) && Number.isFinite(wNum)
          ? recommendSize({ sizes: rows, heightCm: hNum, weightKg: wNum, fit: fitPref })
          : null;

      resultBox.replaceChildren();
      resultBox.classList.toggle('has-match', Boolean(rec));

      for (const item of rowEls) {
        item.tr.classList.toggle('is-match', Boolean(rec && item.size === rec.size));
      }

      if (rec) {
        resultBox.append(
          el(
            'div',
            'itsme-sp-result-size',
            lang === 'en' ? `Suggested size: ${rec.size}` : `Size\u00A0gợi\u00A0ý: ${rec.size}`,
          ),
          el('p', 'itsme-sp-subnote', lang === 'en' ? rec.noteEn : rec.noteVi),
        );
      } else if (heightStr.trim() || weightStr.trim()) {
        resultBox.append(
          el(
            'p',
            'itsme-sp-subnote',
            lang === 'en'
              ? `Enter height (${MIN_HEIGHT_CM}–${MAX_HEIGHT_CM} cm) and weight (${MIN_WEIGHT_KG}–${MAX_WEIGHT_KG} kg).`
              : `Nhập chiều\u00A0cao (${MIN_HEIGHT_CM}–${MAX_HEIGHT_CM}\u00A0cm) và cân\u00A0nặng (${MIN_WEIGHT_KG}–${MAX_WEIGHT_KG}\u00A0kg).`,
          ),
        );
      } else {
        resultBox.append(
          el(
            'p',
            'itsme-sp-subnote',
            lang === 'en'
              ? 'Enter your height & weight above for an instant size match.'
              : 'Nhập chiều\u00A0cao & cân\u00A0nặng để gợi\u00A0ý size ngay.',
          ),
        );
      }
    };

    const sanitizeDimInput = (raw: string): string => {
      const cleaned = raw.trim().replace(',', '.').replace(/[^0-9.]/g, '');
      const dotIdx = cleaned.indexOf('.');
      const singleDot =
        dotIdx >= 0 ? cleaned.slice(0, dotIdx + 1) + cleaned.slice(dotIdx + 1).replace(/\./g, '') : cleaned;
      return singleDot.slice(0, 5);
    };

    const persistCalc = () => {
      writeSavedSizeCalc({
        h: /^\d{0,3}(?:\.\d?)?$/.test(heightStr) ? heightStr : '',
        w: /^\d{0,3}(?:\.\d?)?$/.test(weightStr) ? weightStr : '',
        fit: fitPref,
      });
    };

    hInput.addEventListener('input', () => {
      heightStr = sanitizeDimInput(hInput.value);
      persistCalc();
      updateCalc();
    });
    wInput.addEventListener('input', () => {
      weightStr = sanitizeDimInput(wInput.value);
      persistCalc();
      updateCalc();
    });
    for (const btn of fitButtons) {
      btn.addEventListener('click', () => {
        fitPref = (btn.dataset.fit as FitPreference) || 'regular';
        for (const b of fitButtons) {
          const on = b.dataset.fit === fitPref;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-pressed', String(on));
        }
        persistCalc();
        updateCalc();
      });
    }

    updateCalc();
    body.replaceChildren(...nodes);
  };

  const renderAll = () => {
    const lang = getLang();
    closeBtn.setAttribute('aria-label', lang === 'en' ? 'Close' : 'Đóng');
    if (vis.showPrices && vis.showSizes) {
      titleEl.textContent =
        lang === 'en' ? '📏 Size & Reference Price' : '📏 Size\u00A0&\u00A0giá tham\u00A0khảo';
    } else if (vis.showPrices) {
      titleEl.textContent =
        lang === 'en' ? '💰 Reference Price Guide' : '💰 Bảng\u00A0giá tham\u00A0khảo';
    } else {
      titleEl.textContent = lang === 'en' ? '📏 Size Guide' : '📏 Hướng\u00A0dẫn chọn\u00A0size';
    }

    if (vis.showPrices && vis.showSizes) {
      const priceTab = el(
        'button',
        `itsme-sp-tab${activeTab === 'price' ? ' is-active' : ''}`,
        lang === 'en' ? '💰 Prices' : '💰 Bảng\u00A0giá',
      );
      priceTab.type = 'button';
      priceTab.setAttribute('role', 'tab');
      priceTab.setAttribute('aria-selected', String(activeTab === 'price'));
      priceTab.addEventListener('click', () => {
        if (activeTab === 'price') return;
        activeTab = 'price';
        renderAll();
      });

      const sizeTab = el(
        'button',
        `itsme-sp-tab${activeTab === 'size' ? ' is-active' : ''}`,
        lang === 'en' ? '📏 Find size' : '📏 Chọn\u00A0size',
      );
      sizeTab.type = 'button';
      sizeTab.setAttribute('role', 'tab');
      sizeTab.setAttribute('aria-selected', String(activeTab === 'size'));
      sizeTab.addEventListener('click', () => {
        if (activeTab === 'size') return;
        activeTab = 'size';
        renderAll();
      });
      tabsBar.replaceChildren(priceTab, sizeTab);
    }

    if (activeTab === 'size' && vis.showSizes) {
      renderSizeView(lang);
    } else {
      renderPriceView(lang);
    }
  };

  let closed = false;
  const onKeyDown = (ev: KeyboardEvent) => {
    if (ev.key !== 'Escape') return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
    ev.stopPropagation();
    close();
  };
  const onLangChange = () => {
    if (!closed) renderAll();
  };
  const onBeforeSwap = () => {
    close();
  };

  const close = () => {
    if (closed) return;
    closed = true;
    window.removeEventListener('keydown', onKeyDown, true);
    window.removeEventListener('itsme:lang-change', onLangChange);
    document.removeEventListener('astro:before-swap', onBeforeSwap);
    overlay.remove();
    if (activeModalClose === close) activeModalClose = null;
  };

  closeBtn.addEventListener('click', close);
  overlay.addEventListener('click', (ev) => {
    if (ev.target === overlay) close();
  });

  renderAll();
  document.body.appendChild(overlay);
  window.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('itsme:lang-change', onLangChange);
  document.addEventListener('astro:before-swap', onBeforeSwap, { once: true });
  activeModalClose = close;
  closeBtn.focus({ preventScroll: true });

  return { close };
}
