import { normalizePinCode } from './pins';

export type DesignMove =
  | { c: string; b: string; a?: undefined }
  | { c: string; a: string; b?: undefined };

export interface DesignMoveInput {
  code: string;
  before?: string;
  after?: string;
}

export interface DesignDisplayConfigLike {
  designMoves?: unknown;
  hiddenDesigns?: unknown;
}

function readAnchor(raw: unknown): string {
  if (raw === undefined || raw === null) return '';
  const s = String(raw).trim();
  return s ? normalizePinCode(s) : '';
}

/** Normalizes and deduplicates designMoves (last entry per code wins, matching Sheet 26 order). */
export function sanitizeDesignMoves(raw: unknown): DesignMove[] {
  if (!Array.isArray(raw)) return [];
  const out: DesignMove[] = [];
  const idxByCode = new Map<string, number>();

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const m = item as Record<string, unknown>;
    const c = readAnchor(m.c);
    const b = readAnchor(m.b);
    const a = readAnchor(m.a);
    if (!c || Boolean(b) === Boolean(a)) continue;
    const target = b || a;
    if (!target || c === target) continue;

    const prevIdx = idxByCode.get(c);
    if (prevIdx !== undefined) {
      out.splice(prevIdx, 1);
      idxByCode.clear();
      out.forEach((entry, idx) => idxByCode.set(entry.c, idx));
    }

    const entry: DesignMove = b ? { c, b: target } : { c, a: target };
    idxByCode.set(c, out.length);
    out.push(entry);
  }
  return out;
}

/** Normalizes and deduplicates hiddenDesigns into full codes (e.g. ITSME-051). */
export function sanitizeHiddenDesigns(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const code = readAnchor(item);
    if (code && !seen.has(code)) {
      seen.add(code);
      out.push(code);
    }
  }
  return out;
}

/** Builds a normalized Set of hidden design codes from a config object or array. */
export function hiddenSetOf(
  cfg?: DesignDisplayConfigLike | readonly string[] | ReadonlySet<string> | null,
): Set<string> {
  const out = new Set<string>();
  if (!cfg) return out;
  if (cfg instanceof Set) {
    for (const item of cfg) {
      const code = readAnchor(item);
      if (code) out.add(code);
    }
    return out;
  }
  const list = Array.isArray(cfg) ? cfg : (cfg as DesignDisplayConfigLike).hiddenDesigns;
  for (const code of sanitizeHiddenDesigns(list)) out.add(code);
  return out;
}

/** Checks whether a design code is listed in hiddenDesigns. */
export function isHidden(
  code: unknown,
  cfg?: DesignDisplayConfigLike | readonly string[] | ReadonlySet<string> | null,
): boolean {
  const norm = readAnchor(code);
  if (!norm || !cfg) return false;
  if (cfg instanceof Set) {
    if (cfg.has(norm)) return true;
    for (const item of cfg) {
      if (readAnchor(item) === norm) return true;
    }
    return false;
  }
  const list = Array.isArray(cfg) ? cfg : (cfg as DesignDisplayConfigLike).hiddenDesigns;
  if (!Array.isArray(list) || list.length === 0) return false;
  return list.some((item) => readAnchor(item) === norm);
}

/**
 * Applies relative moves sequentially to a list of design codes without mutating inputs.
 * Moves whose code or anchor is not present in `codes` are safely skipped.
 */
export function applyMoves(
  codes: readonly string[],
  moves?: readonly DesignMove[] | null,
): string[] {
  const list = Array.isArray(codes) ? [...codes] : [];
  if (list.length < 2 || !Array.isArray(moves) || moves.length === 0) return list;

  const normList = list.map((x) => normalizePinCode(x));
  for (const raw of moves) {
    if (!raw || typeof raw !== 'object') continue;
    const c = readAnchor(raw.c);
    const b = readAnchor(raw.b);
    const a = readAnchor(raw.a);
    if (!c || Boolean(b) === Boolean(a)) continue;
    const target = b || a;
    if (!target || c === target) continue;

    const fromIdx = normList.indexOf(c);
    if (fromIdx === -1) continue;
    const targetIdx0 = normList.indexOf(target);
    if (targetIdx0 === -1) continue;

    const [item] = list.splice(fromIdx, 1);
    const [normItem] = normList.splice(fromIdx, 1);
    const targetIdx = fromIdx < targetIdx0 ? targetIdx0 - 1 : targetIdx0;
    const insertIdx = b ? targetIdx : targetIdx + 1;
    list.splice(insertIdx, 0, item);
    normList.splice(insertIdx, 0, normItem);
  }
  return list;
}

/**
 * Produces the next moves array after placing `step.code` before `step.before` or after `step.after`.
 * Mirrors Sheet 26 semantics: replaces any previous move for `step.code` and appends at the end.
 */
export function nextMoves(
  moves: readonly DesignMove[] | null | undefined,
  step: DesignMoveInput,
): DesignMove[] {
  const clean = sanitizeDesignMoves(moves);
  if (!step || typeof step !== 'object') return clean;
  const code = readAnchor(step.code);
  const before = readAnchor(step.before);
  const after = readAnchor(step.after);
  if (!code || Boolean(before) === Boolean(after)) return clean;
  const target = before || after;
  if (!target || code === target) return clean;

  const out = clean.filter((m) => m.c !== code);
  out.push(before ? { c: code, b: target } : { c: code, a: target });
  return out;
}

/**
 * Steps that put `code` right before (up) or after (down) `neighbor` in the order shown now.
 * One code keeps only its latest move, so replacing it can shift other designs: extra steps repair that.
 */
export function planMoves(
  base: readonly string[],
  moves: readonly DesignMove[],
  code: string,
  neighbor: string,
  dir: 'up' | 'down',
): DesignMoveInput[] {
  const primary: DesignMoveInput = dir === 'up' ? { code, before: neighbor } : { code, after: neighbor };
  const want = applyMoves(base, moves).filter((x) => x !== code);
  const at = want.indexOf(neighbor);
  if (at === -1) return [primary];
  want.splice(dir === 'up' ? at : at + 1, 0, code);

  const same = (list: readonly string[]) => list.length === want.length && list.every((x, i) => x === want[i]);
  if (same(applyMoves(base, nextMoves(moves, primary)))) return [primary];
  const alt: DesignMoveInput = dir === 'up' ? { code: neighbor, after: code } : { code: neighbor, before: code };
  if (same(applyMoves(base, nextMoves(moves, alt)))) return [alt];

  const steps = [primary];
  let cur = nextMoves(moves, primary);
  for (let guard = 0; guard < 30; guard++) {
    const now = applyMoves(base, cur);
    const i = now.findIndex((x, idx) => x !== want[idx]);
    if (i === -1) break;
    const step: DesignMoveInput = i === 0 ? { code: want[0], before: now[0] } : { code: want[i], after: want[i - 1] };
    steps.push(step);
    cur = nextMoves(cur, step);
  }
  return steps;
}
