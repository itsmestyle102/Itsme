/**
 * Sale tags ("Đang giảm giá" / "On sale") synced with Sheet 27 (Google-Apps-Script/23_sale_tags.gs)
 * and public bizRules['sale.pct2'..'sale.pct5'].
 * - Level 1 = not on sale (omitted from saleTags).
 * - Levels 2..5 = on sale; optional percentage from bizRules['sale.pct<level>'] (0..90, 0 hides %).
 * - All config values are strictly type-checked; DOM badges are built with textContent (never innerHTML).
 */
import { SITE_CONFIG } from '../config/site';
import { normalizePinCode } from './pins';

export type SaleLevel = 1 | 2 | 3 | 4 | 5;
export type ActiveSaleLevel = 2 | 3 | 4 | 5;
export type SaleTagsMap = Record<string, ActiveSaleLevel>;

export interface SaleConfigLike {
  saleTags?: unknown;
  bizRules?: unknown;
}

export interface SetSaleLevelResult {
  ok: boolean;
  code: string;
  level: SaleLevel;
  saleTags: SaleTagsMap;
  edgePublished?: boolean;
  authError?: boolean;
  error?: string;
}

export interface RenderSaleLevelButtonsOptions {
  code: string;
  layout?: 'row' | 'menu';
  disabled?: boolean;
  onPick: (level: SaleLevel) => void;
}

export const SALE_LEVELS: readonly SaleLevel[] = [1, 2, 3, 4, 5];
export const SALE_TAGS_UPDATED_EVENT = 'itsme:sale-tags-updated';

const ADMIN_TOKEN_KEY = 'itsme-admin-token-v1';
const ADMIN_STATE_CACHE_KEY = 'itsme-admin-state-cache-v1';
const FORBIDDEN_KEYS = new Set(['__PROTO__', 'CONSTRUCTOR', 'PROTOTYPE']);

const pendingDesired = new Map<string, SaleLevel>();
const confirmedBeforePending = new Map<string, SaleLevel>();
const codeSeq = new Map<string, number>();
let mutationQueue: Promise<unknown> = Promise.resolve();
let saleUnlockTimer: number | null = null;

/** Accepts only integer 1..5 (or digit string '1'..'5'); anything else returns 0. */
export function parseSaleLevel(raw: unknown): SaleLevel | 0 {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && Math.floor(raw) === raw && raw >= 1 && raw <= 5 ? (raw as SaleLevel) : 0;
  }
  if (typeof raw === 'string') {
    const s = raw.trim();
    return /^[1-5]$/.test(s) ? (Number.parseInt(s, 10) as SaleLevel) : 0;
  }
  return 0;
}

/** Sanitizes a saleTags object into a clean `{ [normalizedCode]: 2..5 }` map. */
export function sanitizeSaleTags(raw: unknown): SaleTagsMap {
  const out: SaleTagsMap = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [rawKey, rawVal] of Object.entries(raw as Record<string, unknown>)) {
    const code = normalizePinCode(rawKey);
    if (!code || FORBIDDEN_KEYS.has(code.toUpperCase())) continue;
    const lvl = parseSaleLevel(rawVal);
    if (lvl >= 2 && lvl <= 5) {
      out[code] = lvl as ActiveSaleLevel;
    } else if (lvl === 1) {
      delete out[code];
    }
  }
  return out;
}

function readLiveConfig(): Record<string, unknown> | null {
  if (typeof window === 'undefined') return null;
  const live = (window as any).__ITSME_LIVE_CONFIG__;
  if (live && typeof live === 'object' && !Array.isArray(live)) {
    return live as Record<string, unknown>;
  }
  try {
    const raw = localStorage.getItem(SITE_CONFIG.cacheKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    }
  } catch {}
  return null;
}

function readRawSaleTags(cfg?: SaleConfigLike | null): Record<string, unknown> | null {
  const source = cfg && typeof cfg === 'object' ? cfg.saleTags : readLiveConfig()?.saleTags;
  if (!source || typeof source !== 'object' || Array.isArray(source)) return null;
  return source as Record<string, unknown>;
}

function readLiveBizRules(): Record<string, unknown> | null {
  const rules = readLiveConfig()?.bizRules;
  if (!rules || typeof rules !== 'object' || Array.isArray(rules)) return null;
  return rules as Record<string, unknown>;
}

function readSaleTagsMap(): SaleTagsMap {
  return sanitizeSaleTags(readLiveConfig()?.saleTags);
}

/** Returns the active sale level (1 = not on sale, 2..5 = on sale) matched via normalizePinCode. */
export function saleLevelOf(code: unknown, cfg?: SaleConfigLike | null): SaleLevel {
  const norm = normalizePinCode(code);
  if (!norm) return 1;
  const rawTags = readRawSaleTags(cfg);
  if (!rawTags) return 1;
  if (Object.prototype.hasOwnProperty.call(rawTags, norm)) {
    const lvl = parseSaleLevel(rawTags[norm]);
    return lvl >= 2 && lvl <= 5 ? lvl : 1;
  }
  let matched: SaleLevel = 1;
  for (const [rawKey, rawVal] of Object.entries(rawTags)) {
    if (normalizePinCode(rawKey) === norm) {
      const lvl = parseSaleLevel(rawVal);
      matched = lvl >= 2 && lvl <= 5 ? lvl : 1;
    }
  }
  return matched;
}

/** Returns percentage (> 0..90) from bizRules['sale.pct2'..'sale.pct5'], or 0 when disabled/invalid. */
export function salePercentOf(level: unknown, liveBizRules?: Record<string, unknown> | null): number {
  const lvl = parseSaleLevel(level);
  if (lvl < 2 || lvl > 5) return 0;
  const source =
    liveBizRules && typeof liveBizRules === 'object' && !Array.isArray(liveBizRules)
      ? liveBizRules
      : readLiveBizRules();
  if (!source) return 0;
  const key = `sale.pct${lvl}`;
  if (!Object.prototype.hasOwnProperty.call(source, key)) return 0;
  const raw = source[key];
  let num = Number.NaN;
  if (typeof raw === 'number') {
    num = raw;
  } else if (typeof raw === 'string') {
    const s = raw.trim();
    if (/^\d+(?:[.,]\d+)?$/.test(s)) {
      num = Number(s.replace(',', '.'));
    }
  }
  if (!Number.isFinite(num) || num <= 0 || num > 90) return 0;
  return Math.round(num * 10) / 10;
}

/** Adds, updates, or removes one `[data-sale-badge]` element inside `el` (never uses innerHTML). */
export function decorateSale(
  el: HTMLElement | null,
  code: unknown,
  cfg?: SaleConfigLike | null,
): HTMLElement | null {
  if (!el || typeof document === 'undefined') return null;
  const existing = el.querySelector<HTMLElement>(':scope > [data-sale-badge]');
  const level = saleLevelOf(code, cfg);
  if (level < 2) {
    existing?.remove();
    return null;
  }

  const pct = salePercentOf(
    level,
    cfg?.bizRules && typeof cfg.bizRules === 'object' && !Array.isArray(cfg.bizRules)
      ? (cfg.bizRules as Record<string, unknown>)
      : undefined,
  );
  const isEn = document.documentElement.dataset.lang === 'en';
  const base = isEn ? 'On sale' : 'Đang giảm giá';
  const label = pct > 0 ? `${base} -${pct}%` : base;

  const badge = existing || document.createElement('span');
  const lvlStr = String(level);
  if (badge.getAttribute('data-sale-badge') !== lvlStr) {
    badge.setAttribute('data-sale-badge', lvlStr);
  }
  if (badge.textContent !== label) {
    badge.textContent = label;
  }
  if (!existing) {
    el.appendChild(badge);
  }
  return badge;
}

/** Compact label for one button in the admin 1..5 level picker. */
export function saleLevelButtonText(level: SaleLevel, liveBizRules?: Record<string, unknown> | null): string {
  if (level === 1) return '1 · Không giảm';
  const pct = salePercentOf(level, liveBizRules);
  return pct > 0 ? `${level} -${pct}%` : String(level);
}

/** Renders the 5 compact level buttons (1..5) using pure DOM APIs (zero innerHTML). */
export function renderSaleLevelButtons(container: HTMLElement, opts: RenderSaleLevelButtonsOptions): void {
  const current = saleLevelOf(opts.code);
  const isMenu = opts.layout === 'menu';
  const makeBtn = (lvl: SaleLevel): HTMLButtonElement => {
    const active = current === lvl;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.saleLevel = String(lvl);
    btn.disabled = Boolean(opts.disabled);
    if (isMenu) {
      btn.setAttribute('role', 'menuitemradio');
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
    } else {
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
    const activeCls = active ? (lvl === 1 ? ' is-active-off' : ' is-active') : '';
    const fullCls = isMenu && lvl === 1 ? ' w-full' : '';
    btn.className = `sale-lvl-btn${activeCls}${fullCls}`;
    const pct = salePercentOf(lvl);
    btn.textContent = saleLevelButtonText(lvl);
    btn.title =
      lvl === 1
        ? 'Mức 1: Không giảm giá'
        : pct > 0
          ? `Mức ${lvl}: Đang giảm giá -${pct}%`
          : `Mức ${lvl}: Đang giảm giá`;
    btn.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      opts.onPick(lvl);
    });
    return btn;
  };

  if (isMenu) {
    const grid = document.createElement('div');
    grid.className = 'grid grid-cols-2 gap-1';
    for (const lvl of SALE_LEVELS) {
      if (lvl === 1) continue;
      grid.appendChild(makeBtn(lvl));
    }
    container.replaceChildren(makeBtn(1), grid);
    return;
  }

  container.replaceChildren(...SALE_LEVELS.map(makeBtn));
}

function showToast(msg: string) {
  if (typeof window !== 'undefined' && typeof (window as any).__ITSME_SHOW_TOAST__ === 'function') {
    (window as any).__ITSME_SHOW_TOAST__(msg);
  }
}

function getAdminToken(): string {
  try {
    return localStorage.getItem(ADMIN_TOKEN_KEY) || sessionStorage.getItem(ADMIN_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

function clearAdminToken() {
  try {
    localStorage.removeItem(ADMIN_TOKEN_KEY);
    sessionStorage.removeItem(ADMIN_TOKEN_KEY);
  } catch {}
}

function clearStaleSiteCaches() {
  try {
    sessionStorage.removeItem('itsme-last-gas-sync-at');
    sessionStorage.removeItem(ADMIN_STATE_CACHE_KEY);
  } catch {}
}

function holdSaleSyncLock() {
  if (saleUnlockTimer !== null) {
    window.clearTimeout(saleUnlockTimer);
    saleUnlockTimer = null;
  }
  (window as any).__ITSME_SALE_SYNC_LOCK__ = true;
}

function releaseSaleSyncLockLater() {
  if (saleUnlockTimer !== null) window.clearTimeout(saleUnlockTimer);
  saleUnlockTimer = window.setTimeout(() => {
    saleUnlockTimer = null;
    if (pendingDesired.size === 0) {
      (window as any).__ITSME_SALE_SYNC_LOCK__ = false;
    }
  }, 4000);
}

function applyLocalSaleTags(nextSaleTags: SaleTagsMap) {
  const cleanTags = sanitizeSaleTags(nextSaleTags);
  const api = (window as any).__ITSME_ADMIN_DISPLAY__;
  if (typeof api?.updateLocalSaleTagsCache === 'function') {
    api.updateLocalSaleTagsCache(cleanTags);
    return;
  }

  const liveCfg: Record<string, any> =
    (window as any).__ITSME_LIVE_CONFIG__ && typeof (window as any).__ITSME_LIVE_CONFIG__ === 'object'
      ? (window as any).__ITSME_LIVE_CONFIG__
      : readLiveConfig() || {};
  liveCfg.saleTags = cleanTags;
  (window as any).__ITSME_LIVE_CONFIG__ = liveCfg;

  const wlModalEl = typeof document !== 'undefined' ? document.getElementById('wishlist-modal') : null;
  const cacheKey = wlModalEl?.dataset.cacheKey || SITE_CONFIG.cacheKey;
  try {
    const rawCache = localStorage.getItem(cacheKey);
    if (rawCache) {
      const parsed = JSON.parse(rawCache);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        parsed.saleTags = cleanTags;
        localStorage.setItem(cacheKey, JSON.stringify(parsed));
      }
    } else if (liveCfg?.prizes?.first) {
      localStorage.setItem(cacheKey, JSON.stringify(liveCfg));
    }
  } catch {}

  window.dispatchEvent(
    new CustomEvent(SALE_TAGS_UPDATED_EVENT, {
      detail: { saleTags: cleanTags },
    }),
  );
}

function rollbackIfLatest(normCode: string, seq: number, fallbackLevel: SaleLevel): SaleLevel {
  if (codeSeq.get(normCode) !== seq) {
    return pendingDesired.get(normCode) ?? saleLevelOf(normCode);
  }
  const restoreLvl = confirmedBeforePending.get(normCode) ?? fallbackLevel;
  pendingDesired.delete(normCode);
  confirmedBeforePending.delete(normCode);
  const next = { ...readSaleTagsMap() };
  if (restoreLvl === 1) delete next[normCode];
  else next[normCode] = restoreLvl as ActiveSaleLevel;
  applyLocalSaleTags(next);
  return restoreLvl;
}

/**
 * Sets sale level (1..5) for a shirt or 2D print via Admin session (`adminSetSaleTags`).
 * Updates `__ITSME_LIVE_CONFIG__.saleTags` + localStorage optimistically and dispatches
 * `itsme:sale-tags-updated`. On failure, rolls back cleanly and shows a toast.
 */
export function setSaleLevel(code: unknown, level: unknown): Promise<SetSaleLevelResult> {
  const normCode = normalizePinCode(code);
  const lvl = parseSaleLevel(level);
  if (!normCode || !lvl) {
    const error = 'Mã mẫu hoặc mức giảm giá không hợp lệ.';
    showToast(`❌ ${error}`);
    return Promise.resolve({
      ok: false,
      code: normCode,
      level: normCode ? saleLevelOf(normCode) : 1,
      saleTags: readSaleTagsMap(),
      error,
    });
  }

  const token = getAdminToken();
  if (!token) {
    const error = 'Phiên Admin đã hết hạn — vui lòng đăng nhập lại trong ♥ Đã lưu hoặc /admin!';
    window.dispatchEvent(new CustomEvent('itsme:admin-session-changed', { detail: { active: false } }));
    showToast(`🔐 ${error}`);
    return Promise.resolve({
      ok: false,
      authError: true,
      code: normCode,
      level: saleLevelOf(normCode),
      saleTags: readSaleTagsMap(),
      error,
    });
  }

  const webhook = SITE_CONFIG.googleSheetWebhookUrl;
  if (!webhook) {
    const error = 'Chưa có đường dẫn máy chủ để lưu mức giảm giá.';
    showToast(`❌ ${error}`);
    return Promise.resolve({
      ok: false,
      code: normCode,
      level: saleLevelOf(normCode),
      saleTags: readSaleTagsMap(),
      error,
    });
  }

  const currentLevel = saleLevelOf(normCode);
  if (currentLevel === lvl && !pendingDesired.has(normCode)) {
    return Promise.resolve({
      ok: true,
      code: normCode,
      level: lvl,
      saleTags: readSaleTagsMap(),
    });
  }

  if (!confirmedBeforePending.has(normCode)) {
    confirmedBeforePending.set(normCode, currentLevel);
  }
  const seq = (codeSeq.get(normCode) || 0) + 1;
  codeSeq.set(normCode, seq);
  pendingDesired.set(normCode, lvl);
  holdSaleSyncLock();

  const optimistic: SaleTagsMap = { ...readSaleTagsMap() };
  if (lvl === 1) delete optimistic[normCode];
  else optimistic[normCode] = lvl as ActiveSaleLevel;
  applyLocalSaleTags(optimistic);

  const run = async (): Promise<SetSaleLevelResult> => {
    if (codeSeq.get(normCode) !== seq) {
      return {
        ok: true,
        code: normCode,
        level: pendingDesired.get(normCode) ?? saleLevelOf(normCode),
        saleTags: readSaleTagsMap(),
      };
    }

    try {
      const activeToken = getAdminToken();
      if (!activeToken) {
        const error = 'Phiên Admin đã hết hạn — vui lòng đăng nhập lại trong ♥ Đã lưu hoặc /admin!';
        const restored = rollbackIfLatest(normCode, seq, currentLevel);
        showToast(`🔐 ${error}`);
        return {
          ok: false,
          authError: true,
          code: normCode,
          level: restored,
          saleTags: readSaleTagsMap(),
          error,
        };
      }
      const res = await fetch(webhook, {
        method: 'POST',
        redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'adminSetSaleTags',
          token: activeToken,
          data: { set: { [normCode]: lvl } },
        }),
      });
      const txt = await res.text();
      let data: any = null;
      try {
        data = JSON.parse(txt);
      } catch {
        throw new Error(`Máy chủ trả về dữ liệu không hợp lệ (${res.status}).`);
      }

      if (data?.authError) {
        clearAdminToken();
        window.dispatchEvent(new CustomEvent('itsme:admin-session-changed', { detail: { active: false } }));
        const error = 'Phiên Admin đã hết hạn — vui lòng đăng nhập lại trong ♥ Đã lưu hoặc /admin!';
        const restored = rollbackIfLatest(normCode, seq, currentLevel);
        showToast(`🔐 ${error}`);
        return {
          ok: false,
          authError: true,
          code: normCode,
          level: restored,
          saleTags: readSaleTagsMap(),
          error,
        };
      }

      if (!data?.ok) {
        const error =
          typeof data?.error === 'string' && data.error.trim()
            ? data.error.trim()
            : 'Chưa lưu được mức giảm giá — đã trả về như cũ.';
        const restored = rollbackIfLatest(normCode, seq, currentLevel);
        showToast(`❌ ${error}`);
        return {
          ok: false,
          code: normCode,
          level: restored,
          saleTags: readSaleTagsMap(),
          error,
        };
      }

      const isLatestForCode = codeSeq.get(normCode) === seq;
      if (isLatestForCode) {
        pendingDesired.delete(normCode);
        confirmedBeforePending.delete(normCode);
      } else {
        confirmedBeforePending.set(normCode, lvl);
      }

      const serverTags: SaleTagsMap =
        data.saleTags && typeof data.saleTags === 'object' && !Array.isArray(data.saleTags)
          ? sanitizeSaleTags(data.saleTags)
          : readSaleTagsMap();

      for (const [pCode, pLvl] of pendingDesired.entries()) {
        if (pLvl === 1) delete serverTags[pCode];
        else serverTags[pCode] = pLvl as ActiveSaleLevel;
      }

      applyLocalSaleTags(serverTags);
      clearStaleSiteCaches();

      if (isLatestForCode) {
        const pct = salePercentOf(lvl);
        showToast(
          lvl === 1
            ? `🏷️ Đã tắt giảm giá cho ${normCode}`
            : pct > 0
              ? `🏷️ Đã đặt ${normCode}: Đang giảm giá -${pct}% (mức ${lvl})`
              : `🏷️ Đã đặt ${normCode}: Đang giảm giá (mức ${lvl})`,
        );
      }
      return {
        ok: true,
        code: normCode,
        level: lvl,
        saleTags: serverTags,
        edgePublished: Boolean(data.edgePublished),
      };
    } catch (err: any) {
      const error = err?.message || 'Lỗi kết nối khi lưu mức giảm giá — đã trả về như cũ.';
      const restored = rollbackIfLatest(normCode, seq, currentLevel);
      showToast(`❌ ${error}`);
      return {
        ok: false,
        code: normCode,
        level: restored,
        saleTags: readSaleTagsMap(),
        error,
      };
    } finally {
      if (pendingDesired.size === 0) {
        releaseSaleSyncLockLater();
      }
    }
  };

  const chained = mutationQueue.catch(() => {}).then(run);
  mutationQueue = chained;
  return chained;
}
