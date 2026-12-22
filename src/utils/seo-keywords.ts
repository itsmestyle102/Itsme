import type { SeoKeywordTiers } from '../config/site';

function cleanList(list: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of list) {
    const k = String(raw || '').trim();
    if (!k) continue;
    const norm = k.toLowerCase();
    if (seen.has(norm)) continue;
    seen.add(norm);
    out.push(k);
  }
  return out;
}

function splitKeywords(raw: string): string[] {
  return String(raw || '')
    .split(/[,;\n\r|]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function normVi(s: string): string {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .trim();
}

/**
 * Intelligently classifies a flat list of keywords into 3 International SEO Priority Tiers:
 * - Tier 1 (Primary Core, target 5-10): Core brand + main DTG service + primary city/language terms
 * - Tier 2 (Secondary Category/Commercial, target 10-25): Product lines & buyer intent (áo đôi, áo lớp, in lẻ 1 cái, quà lưu niệm, streetwear...)
 * - Tier 3 (Long-tail & Discovery, unlimited): Niche, local variants, synonyms, international long-tail
 */
export function autoClassifySeoKeywords(rawKeywords: string[]): SeoKeywordTiers {
  const all = cleanList(rawKeywords);
  const tier1: string[] = [];
  const tier2: string[] = [];
  const tier3: string[] = [];

  const tier1Patterns = [
    /^in ao dtg/i,
    /^in ao theo yeu cau/i,
    /^in ao thun hue$/i,
    /^in ao hue$/i,
    /^thiet ke ao mien phi/i,
    /^custom dtg/i,
    /^itsme(\s+hue|\s+dtg|\s+80\s+ba\s+trieu)?$/i,
    /^ao thun in hinh hue$/i,
  ];

  const tier2Patterns = [
    /(ao doi|ao cap|couple|ao lop|dong phuc|ao nhom|team|clb)/i,
    /(in ao le|1 cai|1 chiec|in anh ca nhan|in hinh theo yeu cau)/i,
    /(qua luu niem|souvenir|local brand|streetwear|oversize|baby tee|hoodie|cotton)/i,
    /(ao nam|ao nu|ao unisex|ao gia dinh|ao tre em|anime|vintage|y2k|minimalist|bootleg)/i,
  ];

  for (const kw of all) {
    const n = normVi(kw);
    if (tier1.length < 10 && tier1Patterns.some((rx) => rx.test(n))) {
      tier1.push(kw);
    } else if (tier2.length < 25 && tier2Patterns.some((rx) => rx.test(n))) {
      tier2.push(kw);
    } else {
      tier3.push(kw);
    }
  }

  // Ensure Tier 1 is never empty if user supplied keywords
  if (tier1.length === 0 && all.length > 0) {
    tier1.push(...tier2.splice(0, Math.min(6, tier2.length)));
    if (tier1.length < 6) {
      tier1.push(...tier3.splice(0, Math.min(6 - tier1.length, tier3.length)));
    }
  }

  return {
    tier1: cleanList(tier1),
    tier2: cleanList(tier2),
    tier3: cleanList(tier3),
  };
}

/**
 * Parses either structured `[CAP1] ... [CAP2] ... [CAP3] ...` text (from Sheet 03 cell B13),
 * an explicit tiers object, or a legacy flat keyword list into clean 3-tier SEO keywords.
 */
export function parseSeoKeywordTiers(
  rawInput?: string | string[] | null,
  explicitTiers?: Partial<SeoKeywordTiers> | null,
): SeoKeywordTiers {
  if (
    explicitTiers &&
    ((explicitTiers.tier1 && explicitTiers.tier1.length > 0) ||
      (explicitTiers.tier2 && explicitTiers.tier2.length > 0) ||
      (explicitTiers.tier3 && explicitTiers.tier3.length > 0))
  ) {
    return {
      tier1: cleanList(explicitTiers.tier1 || []),
      tier2: cleanList(explicitTiers.tier2 || []),
      tier3: cleanList(explicitTiers.tier3 || []),
    };
  }

  if (typeof rawInput === 'string' && /\[CAP[123]\]/i.test(rawInput)) {
    const getBlock = (tag: string): string[] => {
      const rx = new RegExp(`\\[${tag}\\]([\\s\\S]*?)(?=\\[CAP[123]\\]|$)`, 'i');
      const m = rawInput.match(rx);
      return m ? splitKeywords(m[1]) : [];
    };
    const t1 = cleanList(getBlock('CAP1'));
    const t2 = cleanList(getBlock('CAP2'));
    const t3 = cleanList(getBlock('CAP3'));
    return { tier1: t1, tier2: t2, tier3: t3 };
  }

  const flat = Array.isArray(rawInput)
    ? cleanList(rawInput)
    : typeof rawInput === 'string'
      ? cleanList(splitKeywords(rawInput))
      : [];

  return autoClassifySeoKeywords(flat);
}

/**
 * Serializes 3-tier SEO keywords into a clean, human-readable string for Sheet 03 cell B13.
 */
export function serializeSeoKeywordTiers(tiers: SeoKeywordTiers): string {
  const t1 = cleanList(tiers.tier1 || []);
  const t2 = cleanList(tiers.tier2 || []);
  const t3 = cleanList(tiers.tier3 || []);
  const lines: string[] = [];
  if (t1.length > 0) lines.push(`[CAP1] ${t1.join(', ')}`);
  if (t2.length > 0) lines.push(`[CAP2] ${t2.join(', ')}`);
  if (t3.length > 0) lines.push(`[CAP3] ${t3.join(', ')}`);
  return lines.join('\n');
}

export function flattenSeoKeywordTiers(tiers: SeoKeywordTiers): string[] {
  return cleanList([...(tiers.tier1 || []), ...(tiers.tier2 || []), ...(tiers.tier3 || [])]);
}

/**
 * Builds an international-standard lean `<meta name="keywords">` value (max 15 terms):
 * prioritizes page-specific keywords + Tier 1 core terms (avoids keyword stuffing penalties!).
 */
export function buildMetaKeywordsValue(
  pageKeywords: string[],
  tiers: SeoKeywordTiers,
  maxItems = 15,
): string {
  const combined = cleanList([
    ...pageKeywords.slice(0, 8),
    ...(tiers.tier1 || []).slice(0, 8),
    'ITSME DTG Studio',
  ]);
  return combined.slice(0, maxItems).join(', ');
}
