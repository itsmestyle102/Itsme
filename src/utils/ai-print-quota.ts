/**
 * Lightweight quota storage & button badge helper for "✨ AI vẽ hình in".
 * Kept tiny with zero heavy imports so normal visitors never load `ai-print-client.ts` or
 * background-removal code until they actually open the AI panel.
 */
import { withBase } from './url';

export type StoredLimitKind = 'limit-you' | 'limit-shop' | null;

export interface StoredQuotaState {
  remaining: number | null;
  limitKind: StoredLimitKind;
}

export interface AiQuotaEventDetail {
  remaining: number;
  isAdmin: boolean;
  limitKind: StoredLimitKind;
}

export interface AiQuotaButtonHandle {
  dispose: () => void;
}

export const AI_QUOTA_EVENT = 'itsme:ai-quota';
export const ADMIN_TOKEN_KEY = 'itsme-admin-token-v1';
const REMAINING_STORAGE_KEY = 'itsme-ai-print-rem-v1';

export function aiPrintEndpoint(): string {
  const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL || '/';
  return withBase(base, 'api/ai-print');
}

export function readAdminToken(): string {
  try {
    return (
      localStorage.getItem(ADMIN_TOKEN_KEY) ||
      sessionStorage.getItem(ADMIN_TOKEN_KEY) ||
      ''
    ).trim();
  } catch {
    return '';
  }
}

function currentVnDay(): string {
  return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function currentUtcDay(): string {
  return new Date().toISOString().slice(0, 10);
}

export function readStoredQuota(isAdmin = Boolean(readAdminToken())): StoredQuotaState {
  try {
    const raw = sessionStorage.getItem(REMAINING_STORAGE_KEY);
    if (!raw) return { remaining: null, limitKind: null };
    const parsed = JSON.parse(raw) as {
      day?: unknown;
      utcDay?: unknown;
      remaining?: unknown;
      isAdmin?: unknown;
      limitKind?: unknown;
    };
    if (
      parsed &&
      parsed.day === currentVnDay() &&
      Boolean(parsed.isAdmin) === isAdmin &&
      typeof parsed.remaining === 'number' &&
      Number.isFinite(parsed.remaining) &&
      parsed.remaining >= 0
    ) {
      const rem = Math.floor(parsed.remaining);
      if (rem === 0 && typeof parsed.utcDay === 'string' && parsed.utcDay !== currentUtcDay()) {
        return { remaining: null, limitKind: null };
      }
      const limitKind: StoredLimitKind =
        parsed.limitKind === 'limit-you' || parsed.limitKind === 'limit-shop'
          ? parsed.limitKind
          : null;
      return { remaining: rem, limitKind };
    }
  } catch {}
  return { remaining: null, limitKind: null };
}

export function writeStoredQuota(
  remaining: number,
  isAdmin = Boolean(readAdminToken()),
  limitKind: StoredLimitKind = null,
): void {
  const safeRem = Math.max(0, Math.floor(remaining));
  try {
    sessionStorage.setItem(
      REMAINING_STORAGE_KEY,
      JSON.stringify({
        day: currentVnDay(),
        utcDay: currentUtcDay(),
        remaining: safeRem,
        isAdmin,
        limitKind,
      }),
    );
  } catch {}
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<AiQuotaEventDetail>(AI_QUOTA_EVENT, {
        detail: { remaining: safeRem, isAdmin, limitKind },
      }),
    );
  }
}

function quotaBadgeHtml(remaining: number): string {
  if (remaining > 0) {
    return `<span class="lang-vi">(còn&nbsp;${remaining}&nbsp;lượt)</span><span class="lang-en">(${remaining}&nbsp;left)</span>`;
  }
  return '<span class="lang-vi">(hết&nbsp;lượt)</span><span class="lang-en">(used&nbsp;up)</span>';
}

async function fetchLiveRemaining(signal: AbortSignal): Promise<{ remaining: number; isAdmin: boolean } | null> {
  const endpoint = aiPrintEndpoint();
  const adminToken = readAdminToken();
  const isAdmin = Boolean(adminToken);

  let ticket = '';
  if (adminToken) {
    try {
      const mod = await import('./ai-print-client');
      if (signal.aborted) return null;
      ticket = await mod.fetchAdminEdgeTicket(adminToken, false, signal);
    } catch {
      ticket = '';
    }
  }
  if (signal.aborted) return null;

  const getOnce = async (tok: string): Promise<{ res: Response; data: any }> => {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (tok) headers['X-ITSME-Ticket'] = tok;
    const res = await fetch(endpoint, { method: 'GET', headers, signal });
    let data: any = null;
    try {
      data = await res.json();
    } catch {}
    return { res, data };
  };

  let result = await getOnce(ticket);
  if (
    result.res.status === 403 &&
    result.data?.code === 'off' &&
    ticket &&
    adminToken &&
    !signal.aborted
  ) {
    try {
      const mod = await import('./ai-print-client');
      const freshTicket = await mod.fetchAdminEdgeTicket(adminToken, true, signal);
      if (freshTicket && freshTicket !== ticket && !signal.aborted) {
        result = await getOnce(freshTicket);
      }
    } catch {}
  }

  if (
    signal.aborted ||
    !result.res.ok ||
    result.data?.ok !== true ||
    typeof result.data.remaining !== 'number' ||
    !Number.isFinite(result.data.remaining) ||
    result.data.remaining < 0
  ) {
    return null;
  }

  return { remaining: Math.floor(result.data.remaining), isAdmin };
}

/**
 * Binds an "✨ AI vẽ hình in" button to show "(còn N lượt)" / "(hết lượt)" ("(N left)" / "(used up)").
 * Fetches GET /api/ai-print once on bind, listens for `itsme:ai-quota` updates, and leaves the button
 * clickable even when remaining is 0. On GET error, displays nothing (never fakes a number).
 */
export function bindAiQuotaButton(btn: HTMLButtonElement): AiQuotaButtonHandle {
  let badge = btn.querySelector<HTMLSpanElement>('[data-ai-quota-badge]');
  if (!badge) {
    badge = document.createElement('span');
    badge.dataset.aiQuotaBadge = '';
    badge.className = 'hidden max-w-full whitespace-nowrap text-[10.5px] font-medium leading-tight opacity-85';
    btn.append(badge);
  }

  let disposed = false;
  let eventSeq = 0;
  const ac = new AbortController();

  const renderBadge = (rem: number | null) => {
    if (disposed || !badge) return;
    if (rem === null) {
      badge.classList.add('hidden');
      badge.innerHTML = '';
      return;
    }
    badge.innerHTML = quotaBadgeHtml(Math.max(0, Math.floor(rem)));
    badge.classList.remove('hidden');
  };

  const initialAdmin = Boolean(readAdminToken());
  const cached = readStoredQuota(initialAdmin);
  if (cached.remaining !== null) {
    renderBadge(cached.remaining);
  }

  const onQuotaEvent = (ev: Event) => {
    if (disposed) return;
    const detail = (ev as CustomEvent<AiQuotaEventDetail>).detail;
    if (!detail || typeof detail.remaining !== 'number' || !Number.isFinite(detail.remaining)) return;
    if (Boolean(detail.isAdmin) !== Boolean(readAdminToken())) return;
    eventSeq += 1;
    renderBadge(detail.remaining);
  };

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    ac.abort();
    window.removeEventListener(AI_QUOTA_EVENT, onQuotaEvent);
    document.removeEventListener('astro:before-swap', dispose);
  };

  window.addEventListener(AI_QUOTA_EVENT, onQuotaEvent);
  document.addEventListener('astro:before-swap', dispose, { once: true });

  const seqAtStart = eventSeq;
  void fetchLiveRemaining(ac.signal)
    .then((live) => {
      if (disposed || ac.signal.aborted || eventSeq !== seqAtStart) return;
      if (!live) {
        renderBadge(null);
        return;
      }
      const prev = readStoredQuota(live.isAdmin);
      const nextLimitKind: StoredLimitKind = live.remaining === 0 ? prev.limitKind ?? 'limit-shop' : null;
      writeStoredQuota(live.remaining, live.isAdmin, nextLimitKind);
    })
    .catch(() => {
      if (disposed || ac.signal.aborted || eventSeq !== seqAtStart) return;
      renderBadge(null);
    });

  return { dispose };
}
