/**
 * The search of every list of pictures: shirts (GalleryMasonry), 2D prints (/kho-hinh-in-2d) and the print library of
 * the 3D studio. It knows the style menu (data/styles.ts): "Huế", "hue" or "local pride" mean the menu style, so the
 * result is the same set as a click in the menu. Also: first letters ("tg" = Tối giản), typing mistakes, and the
 * synonyms of /admin. Suggestion box: style-suggest.ts. Statistics: track.ts.
 */
import { DEFAULT_MARKETING_CONFIG, type SynonymRule } from '../config/site';
import { ALL_STYLES, getStyleKeywords } from '../data/styles';

export interface SearchDoc<T> {
  item: T;
  slugs: string[];
  /** Numbers of the code: ["51"], or ["51", "1"] for PRINT-051-1 */
  nums: string[];
  /** Result of searchTextOf */
  text: string;
}

export interface SearchResult<T> {
  items: T[];
  /** Menu styles named by the search */
  slugs: string[];
  /** Nothing fits the whole search: these fit a part of it */
  near: boolean;
}

/** Lower case, no Vietnamese accents, words separated by one space */
export const words = (raw: unknown): string =>
  String(raw ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** In the text of every design (shop name, address, service): searching "Huế" must not find all of them */
const SHOP_TEXT =
  /\b(?:mau (?:thiet ke )?in(?: ao)? dtg(?: sac net)?|tai itsme(?: hue)?|80 ba trieu(?: tp hue)?|mien phi chinh sua(?: chu mau sac)?(?: theo yeu cau)?|in ao dtg(?: hue)?|in ao theo yeu cau(?: hue)?|custom dtg t shirt printing(?: hue vietnam)?)\b/g;

export function searchTextOf(parts: unknown[], categories: string[]): string {
  // Joined by "|" first, so the end of one part and the start of the next never form a phrase
  return [...parts, ...getStyleKeywords(categories)]
    .map((p) => words(p).replace(SHOP_TEXT, ' ').replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join(' | ');
}

// ==================== What the words of the menu mean ====================

type Meaning = Map<string, Set<string>>;

function learn(into: Meaning, phrase: string, slug: string) {
  const add = (key: string) => into.set(key, (into.get(key) || new Set()).add(slug));
  if (!phrase) return;
  add(phrase);
  const joined = phrase.replace(/ /g, '');
  if (joined.length >= 4) add(joined); // "kpop", "aodoi"
}

const nameParts = (name: string) => [name, ...name.split(/[/&(),–]/)].map(words);

/** Names of the styles, and each part of a name */
const NAMES: Meaning = new Map();
/** Looser words around a style: "luffy", "đi biển" */
const HINTS: Meaning = new Map();
const INITIALS: Meaning = new Map();
for (const style of ALL_STYLES) {
  for (const name of [style.slug, style.vi, style.en, ...(style.aliases || [])]) {
    for (const part of nameParts(name)) learn(NAMES, part, style.slug);
  }
  for (const hint of style.keywords || []) learn(HINTS, words(hint), style.slug);
  for (const part of [...nameParts(style.vi), ...nameParts(style.en)]) {
    const letters = part.split(' ').map((w) => w[0]).join('');
    if (letters.length >= 2) INITIALS.set(letters, (INITIALS.get(letters) || new Set()).add(style.slug));
  }
}

const MAX_PHRASE = 6;
/** Words that say nothing about the design, unless they belong to a known phrase ("áo đôi", "in ảnh cá nhân") */
const EMPTY_WORDS = new Set('ao in hinh mau thun cho co cua va the kieu tim shirt tshirt tee print design a an of for'.split(' '));

interface Phrase {
  text: string;
  slugs?: Set<string>;
}

/** Longest known phrases first, so "việt nam" is Huế & Việt Nam and not the style "Nam" */
function split(query: string, ...known: Meaning[]): Phrase[] {
  const list = query.split(' ').filter(Boolean);
  const out: Phrase[] = [];
  for (let i = 0; i < list.length; ) {
    let size = Math.min(MAX_PHRASE, list.length - i);
    let slugs: Set<string> | undefined;
    for (; size > 0; size--) {
      const text = list.slice(i, i + size).join(' ');
      const joined = size > 1 && text.length >= 5 ? text.replace(/ /g, '') : '';
      for (const map of known) slugs ||= map.get(text) || (joined ? map.get(joined) : undefined);
      if (slugs) break;
    }
    size = Math.max(1, size);
    out.push({ text: list.slice(i, i + size).join(' '), slugs });
    i += size;
  }
  return out;
}

let rulesRead: SynonymRule[] | null = null;
let synonyms: Meaning = new Map();
/** Synonyms as edited in /admin: trigger -> styles named in "expandsTo" */
function readSynonyms(): Meaning {
  const live = (globalThis as any).__ITSME_LIVE_CONFIG__?.marketing?.synonyms;
  const rules: SynonymRule[] = Array.isArray(live) && live.length ? live : DEFAULT_MARKETING_CONFIG.synonyms;
  if (rules === rulesRead) return synonyms;
  rulesRead = rules;
  synonyms = new Map();
  for (const rule of rules) {
    const slugs = split(words(rule.expandsTo), NAMES).flatMap((p) => [...(p.slugs || [])]);
    for (const trigger of rule.triggers || []) {
      for (const slug of slugs) learn(synonyms, words(trigger), slug);
    }
  }
  return synonyms;
}

// ==================== Typing mistakes ====================

/** Number of typing mistakes between two words (swapped neighbours count as one), or `max + 1` */
function mistakes(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let before: number[] = [];
  let last = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    before = last;
    last = row;
  }
  return last[b.length];
}

function closestWord(word: string, vocabulary: Iterable<string>): string {
  if (word.length < 4 || /\d/.test(word)) return '';
  let best = '';
  let bestCount = word.length >= 7 ? 2 : 1;
  for (const candidate of vocabulary) {
    if (candidate.length < 4 || candidate[0] !== word[0]) continue;
    const count = mistakes(word, candidate, bestCount);
    if (count < bestCount || (count === bestCount && !best)) {
      best = candidate;
      bestCount = count;
    }
  }
  return best;
}

// ==================== Search ====================

const has = (doc: SearchDoc<unknown>, slugs: Set<string>) => doc.slugs.some((s) => slugs.has(s));

/** 0 = does not fit. The order of the docs is kept between equal fits, so pinned designs stay first. */
type Fit = (doc: SearchDoc<unknown>) => number;

const textFit = (text: string, prefix: boolean): Fit => (doc) => {
  const hay = ` ${doc.text} `;
  if (hay.includes(` ${text} `)) return 3;
  return prefix && hay.includes(` ${text}`) ? 2 : 0;
};

export function smartSearch<T>(rawQuery: string, docs: SearchDoc<T>[]): SearchResult<T> {
  const query = words(rawQuery);
  const everything = { items: docs.map((d) => d.item), slugs: [], near: false };
  if (!query) return everything;

  // A design code: 51, 051, itsme-51, c3, print 3
  const code = query.match(/^(?:itsme|ma|so|mau|ao|hinh|print|c)? ?0*(\d{1,5})$/)?.[1];
  if (code) {
    const exact = docs.filter((d) => d.nums.includes(code));
    const partly = docs.filter((d) => !exact.includes(d) && d.nums.some((n) => n.includes(code)));
    if (exact.length || partly.length) return { items: [...exact, ...partly].map((d) => d.item), slugs: [], near: false };
  }

  const synonymMap = readSynonyms();
  let phrases = split(query, NAMES, synonymMap);
  const telling = phrases.filter((p) => !EMPTY_WORDS.has(p.text));
  if (!telling.length) return everything; // only "áo", "mẫu in"...
  phrases = telling;

  const slugs = new Set<string>();
  let vocabulary: Set<string> | undefined;
  const fits = phrases.map((phrase): Fit => {
    const { text } = phrase;
    let named = phrase.slugs && (NAMES.get(text) || NAMES.get(text.replace(/ /g, '')));
    const isShort = text.length === 1;

    if (!phrase.slugs) {
      const fit = textFit(text, !isShort);
      if (!isShort && docs.some((d) => fit(d))) {
        const hinted = HINTS.get(text);
        if (hinted && hinted.size <= 2) hinted.forEach((s) => slugs.add(s));
        return fit;
      }
      if (isShort) {
        // One letter: styles with a word that starts with it
        named = new Set(ALL_STYLES.filter((s) => ` ${words(s.vi)} ${words(s.en)}`.includes(` ${text}`)).map((s) => s.slug));
        return (doc) => (has(doc, named!) ? 2 : fit(doc));
      }
      named = INITIALS.get(text);
      if (!named) {
        vocabulary ||= new Set([...NAMES.keys(), ...synonymMap.keys(), ...docs.flatMap((d) => d.text.split(/[ |]+/))]);
        const fixed = closestWord(text, vocabulary);
        named = NAMES.get(fixed) || synonymMap.get(fixed);
        if (!named) return fixed ? textFit(fixed, false) : () => 0;
      }
    }

    const wanted = (named || phrase.slugs)!;
    wanted.forEach((s) => slugs.add(s));
    if (named) {
      // The name of a style: exactly the designs of that style, like the menu
      return docs.some((d) => has(d, wanted)) ? (doc) => (has(doc, wanted) ? 3 : 0) : textFit(text, false);
    }
    const fit = textFit(text, false);
    return (doc) => fit(doc) + (has(doc, wanted) ? 2 : 0);
  });

  const rated = docs.map((doc) => ({ doc, points: fits.map((fit) => fit(doc)) }));
  const sum = (points: number[]) => points.reduce((a, b) => a + b, 0);
  const best = (list: typeof rated) => list.sort((a, b) => sum(b.points) - sum(a.points)).map((r) => r.doc.item);

  const full = rated.filter((r) => r.points.every(Boolean));
  if (full.length) return { items: best(full), slugs: [...slugs], near: false };
  const some = rated.filter((r) => r.points.some(Boolean));
  return { items: best(some), slugs: [...slugs], near: some.length > 0 };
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
  const synonymMap = readSynonyms();
  const starts = (map: Meaning, typed: string, slug: string) => {
    for (const [phrase, slugs] of map) if (slugs.has(slug) && phrase.startsWith(typed)) return true;
    return false;
  };
  const rate = (typed: string) => (slug: string) => {
    const style = ALL_STYLES.find((s) => s.slug === slug);
    const names = style ? [words(style.vi), words(style.en)] : [words(slug)];
    if (names.some((n) => n.startsWith(typed))) return 6;
    if (names.some((n) => ` ${n}`.includes(` ${typed}`))) return 5;
    if (starts(NAMES, typed, slug)) return 4;
    if (typed.length >= 2 && INITIALS.get(typed)?.has(slug)) return 3;
    if (typed.length >= 2 && (starts(HINTS, typed, slug) || starts(synonymMap, typed, slug))) return 2;
    return 0;
  };
  const bySize = [...counts.keys()].sort((a, b) => counts.get(b)! - counts.get(a)!);
  if (!query) return bySize.slice(0, limit);

  const pick = (typed: string) => {
    const rated = bySize.map((slug) => [slug, rate(typed)(slug)] as const).filter(([, points]) => points);
    return rated.sort((a, b) => b[1] - a[1]).map(([slug]) => slug).slice(0, limit);
  };
  const found = pick(query);
  if (found.length) return found;
  const last = query.split(' ').pop()!;
  const byLast = last === query || EMPTY_WORDS.has(last) ? [] : pick(last);
  if (byLast.length) return byLast;
  const fixed = NAMES.get(closestWord(query.replace(/ /g, ''), NAMES.keys()));
  return bySize.filter((slug) => fixed?.has(slug)).slice(0, limit);
}
