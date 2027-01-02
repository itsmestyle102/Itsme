/**
 * Client-side search for every list of pictures: shirts (GalleryMasonry), 2D prints (/kho-hinh-in-2d) and the 3D
 * studio print library. Combines:
 * 1) Code lookup (`51`, `itsme-51`, `c12`, `print 12`),
 * 2) Tiered visual/content scoring from `search-index.json` (`t` printed text > `s` main subject > `k`/`c`/`o` > style `slugs`),
 * 3) Style menu names (`styles.ts`), initials (`tg`), 2-table synonyms (style slugs + content terms),
 * 4) Natural phone typing (stuck-word split/join like `trasua <-> tra sua`, typos up to 3 closest words incl. `kafe -> cafe`).
 * Falls back transparently to legacy text/style search whenever `search-index.json` is absent or fails to load.
 */
import { DEFAULT_MARKETING_CONFIG, type SynonymRule } from '../config/site';
import { ALL_STYLES, getStyleKeywords } from '../data/styles';
import {
  getCachedVisualIndex,
  normalizeVisualCode,
  type VisualSearchEntry,
  type VisualSearchIndex,
} from './search-index';

export interface SearchDoc<T> {
  item: T;
  slugs: string[];
  /** Numbers of the code: ["51"], or ["51", "1"] for PRINT-051-1 */
  nums: string[];
  /** Result of searchTextOf */
  text: string;
  /** Optional canonical code (e.g. "ITSME-051", "PRINT-012") to resolve visual fields from search-index.json */
  code?: string;
  /** Optional pre-attached visual/content fields (t/s/c/o/k) */
  visual?: VisualSearchEntry;
}

export interface SearchResult<T> {
  items: T[];
  /** Menu styles named by the search */
  slugs: string[];
  /** Nothing fits the whole search: these fit a part of it */
  near: boolean;
}

export interface SmartSearchOptions {
  /** Explicit visual index override; defaults to the RAM-cached `/data/search-index.json` when loaded */
  visualIndex?: VisualSearchIndex | Record<string, VisualSearchEntry> | null;
}

/** Lower case, no Vietnamese accents, words separated by one space */
export const words = (raw: unknown): string =>
  String(raw ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** In the text of every design (shop name, address, service): searching "Huế" must not find all of them */
const SHOP_TEXT =
  /\b(?:mau (?:thiet ke )?in(?: ao)? dtg(?: sac net)?|tai itsme(?: hue)?|80 ba trieu(?: tp hue)?|mien phi chinh sua(?: chu mau sac)?(?: theo yeu cau)?|in ao dtg(?: hue)?|in ao theo yeu cau(?: hue)?|custom dtg t shirt printing(?: hue vietnam)?)\b/g;

export function searchTextOf(parts: unknown[], categories: string[]): string {
  // Joined by "|" first, so the end of one part and the start of the next never form a phrase
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of [...parts, ...getStyleKeywords(categories)]) {
    const clean = words(raw).replace(SHOP_TEXT, ' ').replace(/\s+/g, ' ').trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
  }
  return out.join(' | ');
}

// ==================== Style names, aliases, hints & initials ====================

type Meaning = Map<string, Set<string>>;

function learn(into: Meaning, phrase: string, slug: string) {
  if (!phrase) return;
  const add = (key: string) => {
    let set = into.get(key);
    if (!set) {
      set = new Set();
      into.set(key, set);
    }
    set.add(slug);
  };
  add(phrase);
  const joined = phrase.replace(/ /g, '');
  if (joined.length >= 4) add(joined); // "kpop", "aodoi"
}

function addValue(into: Meaning, key: string, val: string) {
  if (!key || !val) return;
  let set = into.get(key);
  if (!set) {
    set = new Set();
    into.set(key, set);
  }
  set.add(val);
}

const nameParts = (name: string) => [name, ...name.split(/[/&(),–]/)].map(words).filter(Boolean);

/** Exact full names of each style (`slug`, `vi`, `en`) — used to tell style synonym rules from content rules */
const FULL_STYLE_NAMES: Meaning = new Map();
/** Primary menu style names (`slug`, `vi`, `en` and their `/` `&` parts): always include the full style set */
const PRIMARY_NAMES: Meaning = new Map();
/** Secondary aliases (`cat`, `dog`, `samurai`, `basic`, ...): scored via content fields when visual index exists */
const ALIAS_NAMES: Meaning = new Map();
/** Combined names for suggestion dropdown & vocabulary */
const ALL_NAMES: Meaning = new Map();
/** Looser words around a style: "luffy", "đi biển" */
const HINTS: Meaning = new Map();
const INITIALS: Meaning = new Map();
const SINGLE_KNOWN_WORDS = new Set<string>();

for (const style of ALL_STYLES) {
  for (const full of [words(style.slug), words(style.vi), words(style.en)]) {
    if (!full) continue;
    learn(FULL_STYLE_NAMES, full, style.slug);
    if (!full.includes(' ')) SINGLE_KNOWN_WORDS.add(full);
  }
  for (const name of [style.slug, style.vi, style.en]) {
    for (const part of nameParts(name)) {
      learn(PRIMARY_NAMES, part, style.slug);
      learn(ALL_NAMES, part, style.slug);
      if (!part.includes(' ')) SINGLE_KNOWN_WORDS.add(part);
    }
  }
  for (const alias of style.aliases || []) {
    for (const part of nameParts(alias)) {
      learn(ALL_NAMES, part, style.slug);
      if (!PRIMARY_NAMES.has(part)) learn(ALIAS_NAMES, part, style.slug);
      if (!part.includes(' ')) SINGLE_KNOWN_WORDS.add(part);
    }
  }
  for (const hint of style.keywords || []) learn(HINTS, words(hint), style.slug);
  for (const part of [...nameParts(style.vi), ...nameParts(style.en)]) {
    const letters = part
      .split(' ')
      .map((w) => w[0])
      .join('');
    if (letters.length >= 2) addValue(INITIALS, letters, style.slug);
  }
}

// ==================== Phone stuck-word splits & stopwords ====================

/** Common Vietnamese multi-word terms frequently typed stuck together on mobile keyboards */
const BASE_STUCK_SPLITS: Record<string, string> = {
  caphe: 'ca phe',
  caphemuoi: 'ca phe muoi',
  trasua: 'tra sua',
  aodoi: 'ao doi',
  aocap: 'ao cap',
  banhmi: 'banh mi',
  bunbo: 'bun bo',
  thucung: 'thu cung',
  toigian: 'toi gian',
  duongpho: 'duong pho',
  codien: 'co dien',
  codo: 'co do',
  dainoi: 'dai noi',
  songhuong: 'song huong',
  trangtien: 'trang tien',
  hoathinh: 'hoat hinh',
  dethuong: 'de thuong',
  sinhnhat: 'sinh nhat',
  quasinhnhat: 'qua sinh nhat',
  banthan: 'ban than',
  giadinh: 'gia dinh',
  aolop: 'ao lop',
  aonhom: 'ao nhom',
  dongphuc: 'dong phuc',
  hinhxam: 'hinh xam',
  daulau: 'dau lau',
  xemay: 'xe may',
  sieuxe: 'sieu xe',
  thethao: 'the thao',
  bongda: 'bong da',
  amnhac: 'am nhac',
  dulich: 'du lich',
  camtrai: 'cam trai',
  thiennhien: 'thien nhien',
  vutru: 'vu tru',
  phihanhgia: 'phi hanh gia',
  sieuanhhung: 'sieu anh hung',
  nhatban: 'nhat ban',
  cotrang: 'co trang',
  codai: 'co dai',
  giatuong: 'gia tuong',
  khampha: 'kham pha',
  vietnam: 'viet nam',
  aothun: 'ao thun',
  aoden: 'ao den',
  aotrang: 'ao trang',
  nguoiyeu: 'nguoi yeu',
  cuncon: 'cun con',
  meocon: 'meo con',
  gaucon: 'gau con',
  inanh: 'in anh',
};

/** Built-in occasion & subject synonyms that complement site.ts DEFAULT_MARKETING_CONFIG.synonyms */
const EXTRA_CONTENT_SYNONYMS: SynonymRule[] = [
  { triggers: ['cun', 'cho', 'dog', 'puppy'], expandsTo: 'chó, cún, dog, puppy' },
  { triggers: ['ca phe muoi', 'cafe muoi', 'salt coffee'], expandsTo: 'cà phê muối, cafe muối, salt coffee' },
  { triggers: ['qua sinh nhat', 'sinh nhat', 'birthday'], expandsTo: 'quà sinh nhật, sinh nhật, birthday' },
  { triggers: ['ban than', 'besties', 'bff'], expandsTo: 'bạn thân, besties, bff' },
  { triggers: ['vu tru', 'space', 'cosmos', 'galaxy'], expandsTo: 'vũ trụ, space, cosmos, galaxy' },
];

const MAX_PHRASE = 6;
/** Words that say nothing about the design unless inside a known phrase ("áo đôi", "in ảnh cá nhân", "màu tím") */
const EMPTY_WORDS = new Set(
  'ao in hinh mau thun co cua va the kieu ngoai shirt tshirt tee print design a an of for'.split(' '),
);
/** Audience words after unaccented "cho" meaning "for" ("áo cho nam", "quà cho bạn thân") */
const AUDIENCE_AFTER_CHO = new Set(
  'nam nu be tre ban nguoi cap gia nhom lop me bo anh chi em khach doi minh toi cong cty'.split(' '),
);

interface Phrase {
  text: string;
  primarySlugs?: Set<string>;
  aliasSlugs?: Set<string>;
  synSlugs?: Set<string>;
  synTerms?: Set<string>;
}

/** Longest known phrases first, so "việt nam" is Huế & Việt Nam and not the style "Nam" */
function splitByMaps(query: string, known: Meaning[]): Array<{ text: string; hit: boolean }> {
  const list = query.split(' ').filter(Boolean);
  const out: Array<{ text: string; hit: boolean }> = [];
  for (let i = 0; i < list.length; ) {
    let size = Math.min(MAX_PHRASE, list.length - i);
    let hit = false;
    for (; size > 0; size--) {
      const text = list.slice(i, i + size).join(' ');
      const joined = size > 1 && text.length >= 5 ? text.replace(/ /g, '') : '';
      for (const map of known) {
        if (map.has(text) || (joined && map.has(joined))) {
          hit = true;
          break;
        }
      }
      if (hit) break;
    }
    size = Math.max(1, size);
    out.push({ text: list.slice(i, i + size).join(' '), hit });
    i += size;
  }
  return out;
}

function mapLookup(map: Meaning, text: string): Set<string> | undefined {
  const direct = map.get(text);
  if (direct) return direct;
  if (text.includes(' ')) {
    const joined = text.replace(/ /g, '');
    if (joined.length >= 4) return map.get(joined);
  }
  return undefined;
}

// ==================== 2-table Synonyms (style slugs + content terms) ====================

interface SynonymTables {
  synonymSlugs: Meaning;
  synonymTerms: Meaning;
  stuckSplits: Map<string, string>;
}

const BASE_MULTIWORD_PHRASES = new Set<string>(Object.values(BASE_STUCK_SPLITS));
for (const style of ALL_STYLES) {
  for (const s of [style.vi, style.en, ...(style.aliases || []), ...(style.keywords || [])]) {
    const w = words(s);
    if (w.includes(' ')) BASE_MULTIWORD_PHRASES.add(w);
  }
}

function tokenizeExpandsTo(rawExpands: string, ruleTriggers: string[]): string[] {
  const str = String(rawExpands || '').trim();
  if (!str) return [];

  // Explicit separators (",", ";", "|", "\n"): keep each phrase intact
  if (/[,;|\n]/.test(str)) {
    return str
      .split(/[,;|\n]+/)
      .map(words)
      .filter(Boolean);
  }

  // Space-separated (as stored in site.ts / Sheet 05): match known multi-word phrases greedily so "ca phe" never splits into "ca" + "phe"
  const norm = words(str);
  if (!norm) return [];
  const multiSet = new Set<string>(BASE_MULTIWORD_PHRASES);
  for (const t of ruleTriggers) {
    if (t.includes(' ')) multiSet.add(t);
  }

  const tokens = norm.split(' ');
  const out: string[] = [];
  for (let i = 0; i < tokens.length; ) {
    let matched = '';
    const maxLen = Math.min(4, tokens.length - i);
    for (let len = maxLen; len >= 2; len--) {
      const cand = tokens.slice(i, i + len).join(' ');
      if (multiSet.has(cand)) {
        matched = cand;
        i += len;
        break;
      }
    }
    if (matched) {
      out.push(matched);
    } else {
      out.push(tokens[i]);
      i += 1;
    }
  }
  return out;
}

function isStyleExpansionRule(rawExpands: string): { isStyle: boolean; slugs: string[] } {
  const norm = words(rawExpands);
  if (!norm) return { isStyle: false, slugs: [] };

  // Full style name match (e.g. "thú cưng pets animals", "ẩm thực cà phê food coffee", "darkwear gothic streetwear")
  const fullChunks = splitByMaps(norm, [FULL_STYLE_NAMES]);
  const hasFullStyle = fullChunks.some((c) => c.hit);

  const primaryChunks = splitByMaps(norm, [PRIMARY_NAMES, ALIAS_NAMES]);
  const slugs = new Set<string>();
  let primaryMatched = false;
  let allCovered = true;

  for (const chunk of primaryChunks) {
    const pSlugs = mapLookup(PRIMARY_NAMES, chunk.text);
    const aSlugs = mapLookup(ALIAS_NAMES, chunk.text);
    if (pSlugs) {
      primaryMatched = true;
      pSlugs.forEach((s) => slugs.add(s));
    } else if (aSlugs) {
      aSlugs.forEach((s) => slugs.add(s));
    } else {
      allCovered = false;
    }
  }

  // Style rule: names a full style (all 19 style rules in site.ts), OR every part of expandsTo is a primary style name
  const isStyle = slugs.size > 0 && (hasFullStyle || (primaryMatched && allCovered));
  return { isStyle, slugs: [...slugs] };
}

function registerStuck(stuckSplits: Map<string, string>, phrase: string) {
  if (!phrase.includes(' ')) return;
  const joined = phrase.replace(/ /g, '');
  if (joined.length < 5) return;
  // Never overwrite a valid single-word style/term like "streetwear"
  if (SINGLE_KNOWN_WORDS.has(joined) || stuckSplits.has(joined)) return;
  stuckSplits.set(joined, phrase);
}

function ingestContentRules(
  rules: SynonymRule[],
  synonymTerms: Meaning,
  stuckSplits: Map<string, string>,
  skipStyleRules = true,
) {
  for (const rule of rules) {
    const cleanTriggers = (rule.triggers || []).map(words).filter(Boolean);
    if (!cleanTriggers.length) continue;
    if (skipStyleRules && isStyleExpansionRule(rule.expandsTo).isStyle) continue;

    const terms = tokenizeExpandsTo(rule.expandsTo, cleanTriggers);
    if (!terms.length) continue;

    for (const term of terms) registerStuck(stuckSplits, term);
    for (const trigger of cleanTriggers) {
      registerStuck(stuckSplits, trigger);
      for (const term of terms) {
        addValue(synonymTerms, trigger, term);
        const joinedTrigger = trigger.replace(/ /g, '');
        if (joinedTrigger.length >= 4 && joinedTrigger !== trigger) addValue(synonymTerms, joinedTrigger, term);
      }
      addValue(synonymTerms, trigger, trigger);
    }
  }
}

function ingestStyleRules(
  rules: SynonymRule[],
  synonymSlugs: Meaning,
  synonymTerms: Meaning,
  stuckSplits: Map<string, string>,
) {
  for (const rule of rules) {
    const cleanTriggers = (rule.triggers || []).map(words).filter(Boolean);
    if (!cleanTriggers.length) continue;
    const { isStyle, slugs } = isStyleExpansionRule(rule.expandsTo);

    if (isStyle) {
      for (const trigger of cleanTriggers) {
        registerStuck(stuckSplits, trigger);
        for (const slug of slugs) learn(synonymSlugs, trigger, slug);
      }
      continue;
    }

    const terms = tokenizeExpandsTo(rule.expandsTo, cleanTriggers);
    if (!terms.length) continue;
    for (const term of terms) registerStuck(stuckSplits, term);
    for (const trigger of cleanTriggers) {
      registerStuck(stuckSplits, trigger);
      for (const term of terms) {
        addValue(synonymTerms, trigger, term);
        const joinedTrigger = trigger.replace(/ /g, '');
        if (joinedTrigger.length >= 4 && joinedTrigger !== trigger) addValue(synonymTerms, joinedTrigger, term);
      }
      addValue(synonymTerms, trigger, trigger);
    }
  }
}

let cachedLiveRules: SynonymRule[] | null | undefined = undefined;
let cachedTables: SynonymTables | null = null;

/** Reads /admin live synonyms (or site.ts defaults) into 2 separate tables: style slugs + content terms. */
function readSynonyms(): SynonymTables {
  const live = (globalThis as { __ITSME_LIVE_CONFIG__?: { marketing?: { synonyms?: SynonymRule[] } } })
    .__ITSME_LIVE_CONFIG__?.marketing?.synonyms;
  const activeLive = Array.isArray(live) && live.length ? live : null;
  if (cachedTables && activeLive === cachedLiveRules) return cachedTables;

  cachedLiveRules = activeLive;
  const synonymSlugs: Meaning = new Map();
  const synonymTerms: Meaning = new Map();
  const stuckSplits = new Map<string, string>(Object.entries(BASE_STUCK_SPLITS));

  for (const phrase of BASE_MULTIWORD_PHRASES) registerStuck(stuckSplits, phrase);

  // Always keep built-in content synonyms active (even when live site-config.json only stores older style rules)
  ingestContentRules(DEFAULT_MARKETING_CONFIG.synonyms, synonymTerms, stuckSplits, true);
  ingestContentRules(EXTRA_CONTENT_SYNONYMS, synonymTerms, stuckSplits, false);

  const rules: SynonymRule[] = activeLive || DEFAULT_MARKETING_CONFIG.synonyms;
  ingestStyleRules(rules, synonymSlugs, synonymTerms, stuckSplits);

  cachedTables = { synonymSlugs, synonymTerms, stuckSplits };
  return cachedTables;
}

function expandStuckQuery(query: string, stuckSplits: Map<string, string>): string {
  return query
    .split(' ')
    .map((w) => stuckSplits.get(w) || w)
    .join(' ');
}

function filterEmptyPhrases(rawQuery: string, phrases: Phrase[]): Phrase[] {
  const nfc = rawQuery.normalize('NFC');
  const rawHasAccentedCho = /(?:^|[^\p{L}\p{N}])chó(?=$|[^\p{L}\p{N}])/iu.test(nfc);
  const rawHasAccentedTim = /(?:^|[^\p{L}\p{N}])tím(?=$|[^\p{L}\p{N}])/iu.test(nfc);
  const rawHasAccentedSearchTim = /(?:^|[^\p{L}\p{N}])tìm(?=$|[^\p{L}\p{N}])/iu.test(nfc);

  const keep = phrases.filter((p, idx) => {
    const t = p.text;
    if (EMPTY_WORDS.has(t)) return false;

    if (t === 'cho') {
      // "chó" (accented) or standalone "áo hình chó" means dog; "áo cho nam" / "quà cho bạn thân" is preposition "for"
      if (rawHasAccentedCho) return true;
      const nextFirst = phrases[idx + 1]?.text.split(' ')[0] || '';
      if (nextFirst && AUDIENCE_AFTER_CHO.has(nextFirst)) return false;
      return true;
    }

    if (t === 'tim') {
      if (rawHasAccentedTim) return true;
      if (rawHasAccentedSearchTim) return false;
      // Unaccented "tim" at start before other words ("tim ao meo") is "search"; after another word ("ao tim") is purple/heart
      if (idx === 0 && phrases.length > 1) return false;
      return true;
    }

    return true;
  });

  return keep;
}

// ==================== Typing mistakes (up to 3 closest words, allows k<->c etc.) ====================

const PHONETIC_FIRST_PAIRS = new Set(['ck', 'kc', 'sx', 'xs', 'dz', 'zd', 'iy', 'yi', 'fp', 'pf', 'qk', 'kq', 'gk', 'kg']);

/** Number of typing mistakes between two words (swapped neighbours count as one), or `max + 1` */
export function mistakes(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let before: number[] = [];
  let last = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        row[j] = Math.min(row[j], before[j - 2] + 1);
      }
    }
    before = last;
    last = row;
  }
  return last[b.length];
}

/**
 * Returns up to `limit` (default 3) closest words from `vocabulary`:
 * - Distance <= 1 for length >= 4, distance <= 2 for length >= 7.
 * - Allows a different first character when the remaining tail matches >= 75% (e.g. `kafe -> cafe`).
 */
export function closestWords(word: string, vocabulary: Iterable<string>, limit = 3): string[] {
  if (word.length < 4 || /\d/.test(word)) return [];
  const maxDist = word.length >= 7 ? 2 : 1;
  const wordTail = word.slice(1);
  const scored: Array<{ word: string; dist: number; firstPenalty: number; lenDiff: number }> = [];
  const seen = new Set<string>();

  for (const candidate of vocabulary) {
    if (!candidate || candidate.length < 4 || candidate === word || seen.has(candidate)) continue;
    if (Math.abs(candidate.length - word.length) > maxDist) continue;
    seen.add(candidate);

    const sameFirst = candidate[0] === word[0];
    if (!sameFirst) {
      const candTail = candidate.slice(1);
      const maxTail = Math.max(wordTail.length, candTail.length);
      const tailBudget = maxDist - 1;
      const tailDist = mistakes(wordTail, candTail, tailBudget);
      if (tailDist > tailBudget) continue;
      if ((maxTail - tailDist) / maxTail < 0.75) continue;
    }

    const dist = mistakes(word, candidate, maxDist);
    if (dist > maxDist) continue;

    const firstPenalty = sameFirst ? 0 : PHONETIC_FIRST_PAIRS.has(word[0] + candidate[0]) ? 1 : 2;
    scored.push({ word: candidate, dist, firstPenalty, lenDiff: Math.abs(candidate.length - word.length) });
  }

  scored.sort((a, b) => a.dist - b.dist || a.firstPenalty - b.firstPenalty || a.lenDiff - b.lenDiff);
  return scored.slice(0, limit).map((x) => x.word);
}

export function closestWord(word: string, vocabulary: Iterable<string>): string {
  return closestWords(word, vocabulary, 1)[0] || '';
}

// ==================== Visual field preparation & scoring ====================

interface PaddedVisual {
  t: string;
  s: string;
  c: string;
  o: string;
  k: string;
}

const ALREADY_CLEAN = /^[a-z0-9]+(?: [a-z0-9]+)*$/;
const paddedVisualCache = new WeakMap<VisualSearchEntry, PaddedVisual | null>();
const indexVocabCache = new WeakMap<object, Set<string>>();

function padField(raw: unknown): string {
  if (!raw) return '';
  const text = Array.isArray(raw) ? raw.map((x) => String(x ?? '')).join(' ') : String(raw);
  const trimmed = text.trim();
  if (!trimmed) return '';
  const clean = ALREADY_CLEAN.test(trimmed)
    ? trimmed
    : words(trimmed).replace(SHOP_TEXT, ' ').replace(/\s+/g, ' ').trim();
  return clean ? ` ${clean} ` : '';
}

function getPaddedVisual(entry: VisualSearchEntry | undefined): PaddedVisual | null {
  if (!entry) return null;
  if (paddedVisualCache.has(entry)) return paddedVisualCache.get(entry) || null;
  const padded: PaddedVisual = {
    t: padField(entry.t),
    s: padField(entry.s),
    c: padField(entry.c),
    o: padField(entry.o),
    k: padField(entry.k),
  };
  const valid = padded.t || padded.s || padded.c || padded.o || padded.k ? padded : null;
  paddedVisualCache.set(entry, valid);
  return valid;
}

function inferCodeFromText(text: string): string {
  if (!text) return '';
  const head = text.split(' | ', 1)[0].trim();
  const shirt = head.match(/^itsme 0*(\d{1,5})$/);
  if (shirt) return `ITSME-${shirt[1].padStart(3, '0')}`;
  const print = head.match(/^print 0*(\d{1,5})(?: 0*(\d{1,3}))?$/);
  if (print) {
    return print[2] ? `PRINT-${print[1].padStart(3, '0')}-${Number(print[2])}` : `PRINT-${print[1].padStart(3, '0')}`;
  }
  return '';
}

function resolveVisualMap(
  explicit?: VisualSearchIndex | Record<string, VisualSearchEntry> | null,
): Record<string, VisualSearchEntry> | null {
  if (explicit === null) return null;
  const source = explicit === undefined ? getCachedVisualIndex() : explicit;
  if (!source) return null;
  const maybe = source as { items?: unknown };
  if (maybe.items && typeof maybe.items === 'object' && !Array.isArray(maybe.items)) {
    return maybe.items as Record<string, VisualSearchEntry>;
  }
  return source as Record<string, VisualSearchEntry>;
}

function getVisualVocab(map: Record<string, VisualSearchEntry> | null): Set<string> {
  if (!map) return new Set();
  const cached = indexVocabCache.get(map);
  if (cached) return cached;
  const vocab = new Set<string>();
  for (const entry of Object.values(map)) {
    const pv = getPaddedVisual(entry);
    if (!pv) continue;
    for (const field of [pv.t, pv.s, pv.c, pv.o, pv.k]) {
      if (!field) continue;
      for (const tok of field.trim().split(' ')) {
        if (tok.length >= 4) vocab.add(tok);
      }
    }
  }
  indexVocabCache.set(map, vocab);
  return vocab;
}

interface PreparedDoc<T> {
  doc: SearchDoc<T>;
  hay: string;
  visual: PaddedVisual | null;
}

const hasSlug = (doc: SearchDoc<unknown>, slugs: Set<string>) => doc.slugs.some((s) => slugs.has(s));

/**
 * Scores a single term against padded visual fields according to the tiered weights:
 * - `t` (printed text): phrase +12, word +8, prefix +5
 * - `s` (main subject): phrase +9, word +6, prefix +4
 * - `k`/`c`/`o` (keywords/colors/occasions): word/phrase +4, prefix +2
 */
function scoreTermOnVisual(term: string, v: PaddedVisual, allowPrefix: boolean, treatAsPhrase: boolean): number {
  const exact = ` ${term} `;
  const pref = allowPrefix ? ` ${term}` : '';
  let best = 0;

  if (v.t) {
    if (v.t.includes(exact)) best = Math.max(best, treatAsPhrase ? 12 : 8);
    else if (pref && v.t.includes(pref)) best = Math.max(best, 5);
  }
  if (best < 12 && v.s) {
    if (v.s.includes(exact)) best = Math.max(best, treatAsPhrase ? 9 : 6);
    else if (pref && v.s.includes(pref)) best = Math.max(best, 4);
  }
  if (best < 4) {
    if ((v.k && v.k.includes(exact)) || (v.c && v.c.includes(exact)) || (v.o && v.o.includes(exact))) {
      best = Math.max(best, 4);
    } else if (pref && ((v.k && v.k.includes(pref)) || (v.c && v.c.includes(pref)) || (v.o && v.o.includes(pref)))) {
      best = Math.max(best, 2);
    }
  }
  return best;
}

/**
 * Scores a phrase's primary term + synonym expansions on a doc's visual fields.
 * Prefix matching is ONLY permitted on the exact typed term (`primary`), never on synonym expansions,
 * so e.g. `do` (red) never prefix-matches `dog` and `cho` (dog) never prefix-matches `choi` (`di choi`).
 */
function scoreTermsOnVisual(primary: string, terms: string[], v: PaddedVisual, allowPrefix: boolean): number {
  const isPhrase = primary.includes(' ');
  let best = 0;
  for (const term of terms) {
    const score = scoreTermOnVisual(term, v, allowPrefix && term === primary, isPhrase);
    if (score > best) best = score;
  }
  if (best > 0) return best;

  // Non-contiguous multi-word fallback (e.g. "ca phe muoi" matching "ly ca phe kem muoi")
  if (isPhrase) {
    const parts = primary.split(' ').filter((w) => w && !EMPTY_WORDS.has(w));
    if (parts.length >= 2) {
      let minPart = Infinity;
      for (const part of parts) {
        const ps = scoreTermOnVisual(part, v, false, false);
        if (!ps) return 0;
        if (ps < minPart) minPart = ps;
      }
      if (minPart < Infinity) return Math.min(6, minPart);
    }
  }
  return 0;
}

function scoreTermsOnLegacyText(primary: string, terms: string[], hay: string, allowPrefix: boolean): number {
  let best = 0;
  for (const term of terms) {
    if (hay.includes(` ${term} `)) {
      best = Math.max(best, 3);
    } else if (allowPrefix && term === primary && hay.includes(` ${term}`)) {
      best = Math.max(best, 2);
    }
  }
  if (best > 0) return best;
  if (primary.includes(' ')) {
    const parts = primary.split(' ').filter((w) => w && !EMPTY_WORDS.has(w));
    if (parts.length >= 2 && parts.every((part) => hay.includes(` ${part} `))) return 2;
  }
  return 0;
}

function buildExpansionTerms(text: string, synTerms?: Set<string>): string[] {
  const out = new Set<string>([text]);
  if (synTerms) synTerms.forEach((t) => out.add(t));
  if (text.includes(' ')) {
    const joined = text.replace(/ /g, '');
    if (joined.length >= 4) out.add(joined);
  }
  return [...out];
}

// ==================== Main Search ====================

interface PhrasePlan<T> {
  fit: (p: PreparedDoc<T>) => number;
  terms: string[];
  fuzzyOnly: boolean;
}

export function smartSearch<T>(rawQuery: string, docs: SearchDoc<T>[], options?: SmartSearchOptions): SearchResult<T> {
  const rawClean = String(rawQuery ?? '').trim();
  const query = words(rawClean);
  const everything: SearchResult<T> = { items: docs.map((d) => d.item), slugs: [], near: false };
  if (!query) return everything;

  // 1. Design / print code priority branch: 51, 051, itsme-51, c12, print 12, print-51-1, 51-c1
  const code = query.match(/^(?:itsme|ma|so|mau|ao|hinh|print|c)? ?0*(\d{1,5})$/)?.[1];
  if (code) {
    const exactStandalone = docs.filter((d) => d.nums.length === 1 && d.nums[0] === code);
    const exactAttached = docs.filter((d) => d.nums.length > 1 && d.nums.includes(code));
    const exactSet = new Set([...exactStandalone, ...exactAttached]);
    const partly = docs.filter((d) => !exactSet.has(d) && d.nums.some((n) => n.includes(code)));
    if (exactSet.size || partly.length) {
      return { items: [...exactStandalone, ...exactAttached, ...partly].map((d) => d.item), slugs: [], near: false };
    }
  } else {
    const pair = query.match(/^(?:(?:itsme|print|c) ?)?0*(\d{1,5}) ?(?:c ?)?0*(\d{1,3})$/);
    if (pair) {
      const exactPair = docs.filter((d) => d.nums.length >= 2 && d.nums[0] === pair[1] && d.nums[1] === pair[2]);
      if (exactPair.length) return { items: exactPair.map((d) => d.item), slugs: [], near: false };
    }
  }

  // 2. Prepare visual fields + synonyms + stuck-word splits
  const visualMap = resolveVisualMap(options?.visualIndex);
  const prepared: PreparedDoc<T>[] = docs.map((doc) => {
    let visual = getPaddedVisual(doc.visual);
    if (!visual && visualMap) {
      const codeKey = doc.code ? normalizeVisualCode(doc.code) : inferCodeFromText(doc.text);
      if (codeKey) visual = getPaddedVisual(visualMap[codeKey]);
    }
    return { doc, hay: ` ${doc.text} `, visual };
  });

  const { synonymSlugs, synonymTerms, stuckSplits } = readSynonyms();
  const expandedQuery = expandStuckQuery(query, stuckSplits);

  const chunks = splitByMaps(expandedQuery, [PRIMARY_NAMES, ALIAS_NAMES, synonymSlugs, synonymTerms]);
  const rawPhrases: Phrase[] = chunks.map(({ text }) => ({
    text,
    primarySlugs: mapLookup(PRIMARY_NAMES, text),
    aliasSlugs: mapLookup(ALIAS_NAMES, text),
    synSlugs: mapLookup(synonymSlugs, text),
    synTerms: mapLookup(synonymTerms, text),
  }));

  const phrases = filterEmptyPhrases(rawClean, rawPhrases);
  if (!phrases.length) return everything; // only "áo", "mẫu in"...

  const slugs = new Set<string>();
  let vocabulary: Set<string> | undefined;

  const getVocabulary = (): Set<string> => {
    if (vocabulary) return vocabulary;
    const set = new Set<string>([
      ...ALL_NAMES.keys(),
      ...synonymSlugs.keys(),
      ...synonymTerms.keys(),
      ...getVisualVocab(visualMap),
    ]);
    for (const p of prepared) {
      if (p.visual) {
        for (const f of [p.visual.t, p.visual.s, p.visual.c, p.visual.o, p.visual.k]) {
          if (!f) continue;
          for (const tok of f.trim().split(' ')) if (tok.length >= 4) set.add(tok);
        }
      } else {
        for (const tok of p.doc.text.split(/[ |]+/)) if (tok.length >= 4) set.add(tok);
      }
    }
    vocabulary = set;
    return set;
  };

  // 3. Build per-phrase scorer
  const plans: PhrasePlan<T>[] = phrases.map((phrase, idx): PhrasePlan<T> => {
    const { text, primarySlugs, aliasSlugs, synSlugs, synTerms } = phrase;
    const isShort = text.length === 1;
    const isLast = idx === phrases.length - 1;
    const isCompleteKnown = Boolean(primarySlugs || aliasSlugs || synSlugs || synTerms);
    const terms = buildExpansionTerms(text, synTerms);

    // Avoid prefix noise on known complete words ("do" != "dog", "hoa" != "hoat hinh", "den" != "denim")
    const allowPrefixRaw = !isShort && (text.length >= 3 || (text.length === 2 && !isCompleteKnown && !INITIALS.has(text)));

    // Single-letter search: styles with a word starting with that letter, or whole-word match
    if (isShort) {
      const letterSlugs = new Set(
        ALL_STYLES.filter((s) => ` ${words(s.vi)} ${words(s.en)}`.includes(` ${text}`)).map((s) => s.slug),
      );
      return {
        terms,
        fuzzyOnly: false,
        fit: (p) => {
          if (hasSlug(p.doc, letterSlugs)) return 2;
          return p.visual ? scoreTermsOnVisual(text, terms, p.visual, false) : scoreTermsOnLegacyText(text, terms, p.hay, false);
        },
      };
    }

    // Check direct visual hits across catalog first (needed to decide content-first vs style fallback)
    let anyVisualExact = false;
    let anyVisualHit = false;
    let anyLegacyHit = false;
    for (const p of prepared) {
      if (p.visual) {
        const ex = scoreTermsOnVisual(text, terms, p.visual, false);
        if (ex > 0) {
          anyVisualExact = true;
          anyVisualHit = true;
        } else if (allowPrefixRaw && scoreTermsOnVisual(text, terms, p.visual, true) > 0) {
          anyVisualHit = true;
        }
      } else {
        if (scoreTermsOnLegacyText(text, terms, p.hay, allowPrefixRaw) > 0) anyLegacyHit = true;
      }
    }

    // Only use prefix on the primary term if it's unfinished (not a known complete word with exact hits, and either last word or no exact hits)
    const allowPrefix = allowPrefixRaw && !(isCompleteKnown && anyVisualExact) && (isLast || !anyVisualExact);

    // Case A: Primary style name (vi/en/slug, e.g. "Huế", "tối giản", "streetwear", "quà sinh nhật", "bạn thân")
    // Exception: narrow sub-parts that also belong to content synonyms (like "ca phe" / "coffee" inside "Food & Coffee")
    // stay content-first when visual matches exist, so "coffee" doesn't pull phở/bánh mì.
    const isFullStyle = Boolean(mapLookup(FULL_STYLE_NAMES, text));
    if (primarySlugs && (isFullStyle || !(synTerms && anyVisualHit))) {
      primarySlugs.forEach((s) => slugs.add(s));
      const anyStyleMatch = prepared.some((p) => hasSlug(p.doc, primarySlugs));
      return {
        terms,
        fuzzyOnly: false,
        fit: (p) => {
          const styleScore = hasSlug(p.doc, primarySlugs) ? 3 : 0;
          if (p.visual) {
            const vScore = scoreTermsOnVisual(text, terms, p.visual, allowPrefix);
            return styleScore + vScore;
          }
          if (anyStyleMatch) return styleScore;
          return scoreTermsOnLegacyText(text, terms, p.hay, false);
        },
      };
    }

    // Case B: Alias (`cat`, `dog`, `samurai`, `basic`), content-first primary (`coffee`, `ca phe`), or style synonym (`cún`, `đen`, `cà phê muối`)
    const secondarySlugs = new Set<string>([
      ...(primarySlugs || []),
      ...(aliasSlugs || []),
      ...(synSlugs || []),
    ]);
    if (secondarySlugs.size > 0) {
      secondarySlugs.forEach((s) => slugs.add(s));
      return {
        terms,
        fuzzyOnly: false,
        fit: (p) => {
          const inStyle = hasSlug(p.doc, secondarySlugs);
          if (p.visual) {
            const vScore = scoreTermsOnVisual(text, terms, p.visual, allowPrefix);
            // Content-first: when visual matches exist for this alias/synonym, visually-tagged non-matching items don't get broad category credit
            if (vScore > 0) return vScore + (inStyle ? 3 : 0);
            return !anyVisualHit && inStyle ? 3 : 0;
          }
          // Legacy fallback when doc has no visual metadata yet
          const legacyScore = scoreTermsOnLegacyText(text, terms, p.hay, allowPrefix);
          return legacyScore + (inStyle ? (aliasSlugs || primarySlugs ? 3 : 2) : 0);
        },
      };
    }

    // Case C: Content synonym with no style slug (e.g. "rồng", "phi hành gia", "trắng", "đỏ", "trà sữa")
    if (synTerms || anyVisualHit || anyLegacyHit) {
      if (anyVisualHit || anyLegacyHit) {
        const hinted = HINTS.get(text);
        if (hinted && hinted.size <= 2) hinted.forEach((s) => slugs.add(s));
        return {
          terms,
          fuzzyOnly: false,
          fit: (p) =>
            p.visual
              ? scoreTermsOnVisual(text, terms, p.visual, allowPrefix)
              : scoreTermsOnLegacyText(text, terms, p.hay, allowPrefix),
        };
      }
    }

    // Case D: Initials of a menu style (`tg` -> `minimalist`, `dp` -> `streetwear`, ...)
    const initSlugs = INITIALS.get(text);
    if (initSlugs) {
      initSlugs.forEach((s) => slugs.add(s));
      return {
        terms,
        fuzzyOnly: false,
        fit: (p) => {
          const styleScore = hasSlug(p.doc, initSlugs) ? 3 : 0;
          if (p.visual) return styleScore + scoreTermsOnVisual(text, terms, p.visual, false);
          return styleScore;
        },
      };
    }

    // Case E: Fuzzy typo recovery (up to 3 closest words, incl. `capybra -> capybara` and `kafe -> cafe`)
    const fixedList = closestWords(text, getVocabulary(), 3);
    if (!fixedList.length) {
      return { terms, fuzzyOnly: true, fit: () => 0 };
    }

    const fuzzyTermsSet = new Set<string>();
    const fuzzyPrimarySlugs = new Set<string>();
    const fuzzySecondarySlugs = new Set<string>();
    for (const fixed of fixedList) {
      fuzzyTermsSet.add(fixed);
      const st = mapLookup(synonymTerms, fixed);
      if (st) st.forEach((t) => fuzzyTermsSet.add(t));
      const ps = mapLookup(PRIMARY_NAMES, fixed);
      if (ps) ps.forEach((s) => fuzzyPrimarySlugs.add(s));
      const as = mapLookup(ALIAS_NAMES, fixed);
      if (as) as.forEach((s) => fuzzySecondarySlugs.add(s));
      const ss = mapLookup(synonymSlugs, fixed);
      if (ss) ss.forEach((s) => fuzzySecondarySlugs.add(s));
    }

    const fuzzyTerms = [...fuzzyTermsSet];
    const anyFuzzyVisual = prepared.some(
      (p) => p.visual && scoreTermsOnVisual(fuzzyTerms[0], fuzzyTerms, p.visual, false) > 0,
    );
    fuzzyPrimarySlugs.forEach((s) => slugs.add(s));
    fuzzySecondarySlugs.forEach((s) => slugs.add(s));

    return {
      terms: fuzzyTerms,
      fuzzyOnly: true,
      fit: (p) => {
        if (p.visual) {
          const vScore = scoreTermsOnVisual(fuzzyTerms[0], fuzzyTerms, p.visual, false);
          if (vScore > 0) {
            const styleHit = hasSlug(p.doc, fuzzyPrimarySlugs) || hasSlug(p.doc, fuzzySecondarySlugs);
            return vScore + (styleHit ? 3 : 0);
          }
          if (fuzzyPrimarySlugs.size && hasSlug(p.doc, fuzzyPrimarySlugs)) return 3;
          if (!anyFuzzyVisual && fuzzySecondarySlugs.size && hasSlug(p.doc, fuzzySecondarySlugs)) return 3;
          return 0;
        }
        const leg = scoreTermsOnLegacyText(fuzzyTerms[0], fuzzyTerms, p.hay, false);
        const styleScore = hasSlug(p.doc, fuzzyPrimarySlugs) ? 3 : hasSlug(p.doc, fuzzySecondarySlugs) ? 2 : 0;
        return leg + styleScore;
      },
    };
  });

  // 4. Whole-query & multi-word adjacent bonuses (+12 t / +9 s / +4 adjacent)
  const tellingQuery = phrases.map((p) => p.text).join(' ');
  const fullQueries = new Set<string>();
  if (phrases.length >= 2) {
    fullQueries.add(tellingQuery);
    if (expandedQuery !== tellingQuery) fullQueries.add(expandedQuery);
  }

  const adjacentPairs: string[][] = [];
  if (plans.length >= 2) {
    for (let i = 0; i < plans.length - 1; i++) {
      const left = plans[i].terms.slice(0, 3);
      const right = plans[i + 1].terms.slice(0, 3);
      const combos: string[] = [];
      for (const a of left) {
        for (const b of right) combos.push(`${a} ${b}`);
      }
      adjacentPairs.push(combos);
    }
  }

  function adjacencyBonus(p: PreparedDoc<T>): number {
    if (plans.length < 2) return 0;
    let bonus = 0;
    const v = p.visual;

    if (v) {
      let fullBonus = 0;
      for (const fq of fullQueries) {
        const padded = ` ${fq} `;
        if (v.t && v.t.includes(padded)) fullBonus = Math.max(fullBonus, 12);
        else if (v.s && v.s.includes(padded)) fullBonus = Math.max(fullBonus, 9);
        else if (
          (v.k && v.k.includes(padded)) ||
          (v.c && v.c.includes(padded)) ||
          (v.o && v.o.includes(padded))
        ) {
          fullBonus = Math.max(fullBonus, 4);
        }
      }
      bonus += fullBonus;

      // Adjacent pair bonus (+4 per matching adjacent pair; for 2-phrase queries skip duplicate if fullBonus already fired on k/c/o)
      for (const combos of adjacentPairs) {
        if (plans.length === 2 && fullBonus > 0) {
          if (fullBonus >= 9) bonus += 4;
          break;
        }
        const hit = combos.some((pair) => {
          const padded = ` ${pair} `;
          return (
            (v.t && v.t.includes(padded)) ||
            (v.s && v.s.includes(padded)) ||
            (v.k && v.k.includes(padded)) ||
            (v.c && v.c.includes(padded)) ||
            (v.o && v.o.includes(padded))
          );
        });
        if (hit) bonus += 4;
      }
    } else {
      for (const fq of fullQueries) {
        if (p.hay.includes(` ${fq} `)) {
          bonus += 4;
          break;
        }
      }
      if (!bonus) {
        for (const combos of adjacentPairs) {
          if (combos.some((pair) => p.hay.includes(` ${pair} `))) bonus += 4;
        }
      }
    }
    return bonus;
  }

  // 5. Rate and rank (stable sort preserves pinned/newest order on ties)
  const rated = prepared.map((p) => {
    const points = plans.map((plan) => plan.fit(p));
    let matched = 0;
    let realMatched = 0;
    let total = 0;
    for (let i = 0; i < points.length; i++) {
      const pt = points[i];
      if (pt > 0) {
        matched += 1;
        if (!plans[i].fuzzyOnly) realMatched += 1;
        total += pt;
      }
    }
    if (matched >= 2) total += adjacencyBonus(p);
    return { doc: p.doc, matched, realMatched, total };
  });

  const full = rated.filter((r) => r.matched === plans.length);
  if (full.length) {
    full.sort((a, b) => b.total - a.total);
    return { items: full.map((r) => r.doc.item), slugs: [...slugs], near: false };
  }

  // Partial matches (`near: true`): matched phrase count first, then score, then original order.
  // Guard: for 3+ phrase queries with ZERO non-fuzzy hits, drop low-confidence 1-word fuzzy guesses.
  const some = rated.filter((r) => {
    if (r.matched === 0) return false;
    if (r.realMatched === 0 && plans.length >= 3 && r.matched * 2 < plans.length) return false;
    return true;
  });
  some.sort((a, b) => b.matched - a.matched || b.total - a.total);
  return { items: some.map((r) => r.doc.item), slugs: [...slugs], near: some.length > 0 };
}

// ==================== Styles to suggest while typing ====================

export function countStyles(docs: SearchDoc<unknown>[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const slug of docs.flatMap((d) => d.slugs)) counts.set(slug, (counts.get(slug) || 0) + 1);
  return counts;
}

/** Styles that have designs and fit what is typed so far, best first. Nothing typed: the largest styles. */
export function suggestStyles(rawQuery: string, counts: Map<string, number>, limit = 7): string[] {
  const query = words(rawQuery);
  const { synonymSlugs, synonymTerms, stuckSplits } = readSynonyms();
  const bySize = [...counts.keys()].sort((a, b) => (counts.get(b) || 0) - (counts.get(a) || 0));
  if (!query) return bySize.slice(0, limit);

  const expanded = expandStuckQuery(query, stuckSplits);
  const starts = (map: Meaning, typed: string, slug: string) => {
    for (const [phrase, slugs] of map) if (slugs.has(slug) && phrase.startsWith(typed)) return true;
    return false;
  };

  // Resolve content synonym expansions -> styles (e.g. "kafe" -> "cafe" -> food-drink, "cún" -> "cho" -> pets)
  const contentExpandedSlugs = (typed: string): Set<string> => {
    const out = new Set<string>();
    const terms = mapLookup(synonymTerms, typed);
    if (!terms) return out;
    for (const term of terms) {
      mapLookup(ALL_NAMES, term)?.forEach((s) => out.add(s));
      mapLookup(synonymSlugs, term)?.forEach((s) => out.add(s));
      mapLookup(HINTS, term)?.forEach((s) => out.add(s));
    }
    return out;
  };

  const rate = (typed: string) => {
    const synContentSlugs = contentExpandedSlugs(typed);
    return (slug: string) => {
      const style = ALL_STYLES.find((s) => s.slug === slug);
      const names = style ? [words(style.vi), words(style.en)] : [words(slug)];
      if (names.some((n) => n.startsWith(typed))) return 6;
      if (names.some((n) => ` ${n}`.includes(` ${typed}`))) return 5;
      if (starts(ALL_NAMES, typed, slug)) return 4;
      if (typed.length >= 2 && INITIALS.get(typed)?.has(slug)) return 3;
      if (
        typed.length >= 2 &&
        (starts(HINTS, typed, slug) || starts(synonymSlugs, typed, slug) || synContentSlugs.has(slug))
      ) {
        return 2;
      }
      return 0;
    };
  };

  const pick = (typed: string) => {
    const scorer = rate(typed);
    const rated = bySize.map((slug) => [slug, scorer(slug)] as const).filter(([, points]) => points > 0);
    return rated
      .sort((a, b) => b[1] - a[1])
      .map(([slug]) => slug)
      .slice(0, limit);
  };

  const found = pick(expanded);
  if (found.length) return found;

  const last = expanded.split(' ').pop() || '';
  const byLast = !last || last === expanded || EMPTY_WORDS.has(last) ? [] : pick(last);
  if (byLast.length) return byLast;

  const vocab = new Set<string>([...ALL_NAMES.keys(), ...synonymSlugs.keys(), ...synonymTerms.keys(), ...HINTS.keys()]);
  const fixedList = closestWords(expanded.replace(/ /g, ''), vocab, 3);
  const fuzzySlugs = new Set<string>();
  for (const fixed of fixedList) {
    ALL_NAMES.get(fixed)?.forEach((s) => fuzzySlugs.add(s));
    synonymSlugs.get(fixed)?.forEach((s) => fuzzySlugs.add(s));
    HINTS.get(fixed)?.forEach((s) => fuzzySlugs.add(s));
    contentExpandedSlugs(fixed).forEach((s) => fuzzySlugs.add(s));
  }
  return bySize.filter((slug) => fuzzySlugs.has(slug)).slice(0, limit);
}
