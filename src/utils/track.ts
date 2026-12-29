/**
 * What visitors look for and like, for the statistics in /admin (sheets 08 and 14; Code.gs handleTrackEvent_).
 * The sender itself is window.__ITSME_TRACK__ in Layout.astro; Code.gs reads the page (shirts, 2D prints, 3D studio...)
 * from the path. Events: search, search_miss, style_pick, print_view, print_try, studio_pick, area_visit.
 */
import type { SearchResult } from './smart-search';
import { words } from './smart-search';

const SENT_KEY = 'itsme-habits-v1';
const ONCE_KEY = 'itsme-once-v1';
const SEARCH_PAUSE_MS = 1600;
const PRIVATE_PATH_RE = /^\/(admin[^/]*|ql|kol)(\/|\.html|$)/i;
const memOnce = new Set<string>();

/** Once per visit for the same thing on the same page: the numbers mean interested visitors, not repeated clicks. */
export function trackHabit(event: string, targetId: string, label = '', path = window.location.pathname): void {
  if (PRIVATE_PATH_RE.test(path || '')) return;
  const key = [event, targetId, path].join('|');
  try {
    const sent: string[] = JSON.parse(sessionStorage.getItem(SENT_KEY) || '[]');
    if (sent.includes(key)) return;
    sessionStorage.setItem(SENT_KEY, JSON.stringify([...sent.slice(-300), key]));
  } catch {}
  try {
    (window as any).__ITSME_TRACK__?.(event, { targetId, label, path });
  } catch {}
}

/**
 * Once per browser session for (event + normalized code/dedupId), independent of pathname.
 * Keeps design_view and zalo_click symmetric across /image/*, /xem, sub-pics, and /kho-hinh-in-2d.
 */
export function trackSessionOnce(
  event: string,
  targetId: string,
  label = '',
  path = typeof window !== 'undefined' ? window.location.pathname : '/',
  dedupId?: string,
): boolean {
  const curPath = path || (typeof window !== 'undefined' ? window.location.pathname : '/');
  if (PRIVATE_PATH_RE.test(curPath)) return false;
  const normEvent = String(event || '').trim().slice(0, 30);
  const cleanTarget = String(targetId || '').trim().slice(0, 80);
  const normDedup = String(dedupId !== undefined ? dedupId : cleanTarget).trim().toUpperCase();
  if (!normEvent || !normDedup) return false;
  const key = `${normEvent}|${normDedup}`;
  if (memOnce.has(key)) return false;
  try {
    const raw = sessionStorage.getItem(ONCE_KEY);
    const sent: string[] = raw ? JSON.parse(raw) : [];
    if (Array.isArray(sent) && sent.includes(key)) {
      memOnce.add(key);
      return false;
    }
    memOnce.add(key);
    const next = Array.isArray(sent) ? [...sent.slice(-399), key] : [key];
    sessionStorage.setItem(ONCE_KEY, JSON.stringify(next));
  } catch {
    memOnce.add(key);
  }
  try {
    (window as any).__ITSME_TRACK__?.(normEvent, {
      targetId: cleanTarget,
      label: String(label || cleanTarget).trim().slice(0, 140),
      path: curPath,
    });
  } catch {}
  return true;
}

let waiting: (() => void) | null = null;
let timer = 0;

/** Sends the search that is still waiting for the visitor to stop typing */
export function flushSearch(): void {
  window.clearTimeout(timer);
  waiting?.();
  waiting = null;
}

/** Call on every change of the search box: only the search the visitor settles on is counted. */
export function trackSearch(rawQuery: string, result: SearchResult<unknown>): void {
  window.clearTimeout(timer);
  waiting = null;
  const query = rawQuery.trim().slice(0, 60);
  const key = words(query);
  // Phone numbers and e-mail addresses are none of our business
  if (key.length < 2 || query.includes('@') || query.replace(/\D/g, '').length >= 8) return;
  const path = window.location.pathname;
  const count = result.near ? 0 : result.items.length;
  waiting = () => {
    trackHabit('search', key, [query, count, result.slugs.slice(0, 3).join(',')].join('||'), path);
    if (!count) trackHabit('search_miss', key, query, path);
  };
  timer = window.setTimeout(flushSearch, SEARCH_PAUSE_MS);
}

/** Same words, better result (search-index.json arrived): corrects the search still waiting, never counts it twice. */
export function correctSearch(rawQuery: string, result: SearchResult<unknown>): void {
  if (waiting) trackSearch(rawQuery, result);
}

document.addEventListener('astro:before-swap', flushSearch);
window.addEventListener('pagehide', flushSearch);
