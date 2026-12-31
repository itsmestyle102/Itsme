/**
 * Quản lý phiên đăng nhập trang quầy /ql trên máy dùng chung.
 * - Đóng trình duyệt (mất cookie phiên) hoặc để yên quá 15 phút: tự khóa và xóa sạch khóa/bộ nhớ tạm của /ql.
 * - Token quầy chung cũ (qlv1.) coi như đã hết hạn để chuyển hẳn sang đăng nhập từng người.
 * - Không chạm tới token Admin của trang /admin ('itsme-admin-token-v1').
 */
import { clearWorkcalAccess } from '../workcal-edge-client';
import { clearStaffIdentity } from './staff-identity';

export const QL_IDLE_MS = 15 * 60_000;
export const QL_TOKEN_KEY = 'itsme-ql-token-v1';
export const QL_ROLE_KEY = 'itsme-ql-role-v1';
export const QL_CACHE_KEY = 'itsme-ql-workspace-cache-v1';
export const QL_LOGIN_TAB_KEY = 'itsme-ql-login-tab-v1';
export const QL_LAST_ACTIVE_KEY = 'itsme-ql-last-active-v1';

const QL_ALIVE_COOKIE = 'itsme_ql_alive';
const CHECK_INTERVAL_MS = 30_000;
const SCROLL_TOUCH_THROTTLE_MS = 1_000;

function readStore(key: string): string {
  try {
    return localStorage.getItem(key) || '';
  } catch {
    return '';
  }
}

function writeStore(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

function removeStore(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {}
}

function hasAliveCookie(): boolean {
  try {
    return /(?:^|;\s*)itsme_ql_alive=1(?:;|$)/.test(document.cookie || '');
  } catch {
    return false;
  }
}

function touchQlSession(now = Date.now()): void {
  writeStore(QL_LAST_ACTIVE_KEY, String(now));
}

/** Đánh dấu phiên /ql vừa bắt đầu: đặt cookie phiên (mất khi đóng trình duyệt) và ghi mốc hoạt động. */
export function startQlSession(): void {
  try {
    document.cookie = `${QL_ALIVE_COOKIE}=1; path=/; SameSite=Strict`;
  } catch {}
  touchQlSession();
}

/** Phiên /ql hiện có trên máy đã hết hạn (mất cookie phiên, quá 15 phút không thao tác, hoặc là token qlv1. cũ). */
export function isQlSessionExpired(now = Date.now()): boolean {
  const token = readStore(QL_TOKEN_KEY);
  if (!token) return false;
  if (token.startsWith('qlv1.')) return true;
  if (!hasAliveCookie()) return true;
  const last = Number(readStore(QL_LAST_ACTIVE_KEY));
  if (!Number.isFinite(last) || last <= 0 || now - last >= QL_IDLE_MS) return true;
  return false;
}

/** Xóa sạch phiên /ql trên máy (không đụng phiên /admin). */
export function endQlSession(): void {
  removeStore(QL_TOKEN_KEY);
  removeStore(QL_ROLE_KEY);
  removeStore(QL_CACHE_KEY);
  removeStore(QL_LOGIN_TAB_KEY);
  removeStore(QL_LAST_ACTIVE_KEY);
  try {
    document.cookie = `${QL_ALIVE_COOKIE}=; path=/; max-age=0; SameSite=Strict`;
  } catch {}
  clearStaffIdentity();
  clearWorkcalAccess();
}

/** Nếu phiên /ql đã hết hạn thì dọn sạch ngay và trả true. */
export function expireStaleQlSession(): boolean {
  if (!isQlSessionExpired()) return false;
  endQlSession();
  return true;
}

/**
 * Theo dõi hoạt động của phiên /ql.
 * Mọi sự kiện đều kiểm hết hạn TRƯỚC để tránh máy ngủ dậy / tab cũ hồi sinh phiên đã hết;
 * nếu đang lưu dở (isBusy() === true) thì hoãn khóa tới lượt kiểm tra sau.
 */
export function watchQlSession(onExpire: () => void, isBusy?: () => boolean): () => void {
  let stopped = false;
  let lastScrollTouch = 0;

  const check = (touchMode: 'none' | 'activity' | 'scroll') => {
    if (stopped) return;
    if (!readStore(QL_TOKEN_KEY)) return;
    if (isQlSessionExpired()) {
      if (isBusy?.()) return;
      endQlSession();
      onExpire();
      return;
    }
    if (touchMode === 'activity') {
      const now = Date.now();
      lastScrollTouch = now;
      touchQlSession(now);
    } else if (touchMode === 'scroll') {
      const now = Date.now();
      if (now - lastScrollTouch >= SCROLL_TOUCH_THROTTLE_MS) {
        lastScrollTouch = now;
        touchQlSession(now);
      }
    }
  };

  const onActivity = () => check('activity');
  const onScroll = () => check('scroll');
  const onVisibility = () => check('none');
  const onPageShow = () => check('none');

  const activityEvents = ['pointerdown', 'keydown', 'input'] as const;
  for (const ev of activityEvents) window.addEventListener(ev, onActivity, { capture: true, passive: true });
  window.addEventListener('scroll', onScroll, { capture: true, passive: true });
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pageshow', onPageShow);
  const timer = window.setInterval(() => check('none'), CHECK_INTERVAL_MS);

  return () => {
    if (stopped) return;
    stopped = true;
    for (const ev of activityEvents) window.removeEventListener(ev, onActivity, { capture: true });
    window.removeEventListener('scroll', onScroll, { capture: true });
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pageshow', onPageShow);
    window.clearInterval(timer);
  };
}
