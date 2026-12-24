/**
 * What visitors look for and like, for the statistics in /admin (sheets 08 and 14; Code.gs handleTrackEvent_).
 * The sender itself is window.__ITSME_TRACK__ in Layout.astro; Code.gs reads the page (shirts, 2D prints, 3D studio...)
 * from the path. Events: search, search_miss, style_pick, print_view, print_try, studio_pick, area_visit.
 */
import type { SearchResult } from './smart-search';
import { words } from './smart-search';

const SENT_KEY = 'itsme-habits-v1';
const SEARCH_PAUSE_MS = 1600;

/** Once per visit for the same thing on the same page: the numbers mean interested visitors, not repeated clicks. */
export function trackHabit(event: string, targetId: string, label = '', path = window.location.pathname): void {
  const key = [event, targetId, path].join('|');
  try {
    const sent: string[] = JSON.parse(sessionStorage.getItem(SENT_KEY) || '[]');
    if (sent.includes(key)) return;
    sessionStorage.setItem(SENT_KEY, JSON.stringify([...sent.slice(-300), key]));
  } catch {}
  (window as any).__ITSME_TRACK__?.(event, { targetId, label, path });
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

document.addEventListener('astro:before-swap', flushSearch);
window.addEventListener('pagehide', flushSearch);
