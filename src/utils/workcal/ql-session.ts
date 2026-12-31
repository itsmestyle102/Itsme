/**
 * Quản lý phiên đăng nhập trang quầy /ql trên máy dùng chung.
 * - Đóng trình duyệt (mất cookie phiên): khóa và xóa sạch khóa/bộ nhớ tạm của /ql (không tự khóa khi để yên).
 * - Token quầy chung cũ (qlv1.) coi như đã hết hạn để chuyển hẳn sang đăng nhập từng người.
 * - Không chạm tới token Admin của trang /admin ('itsme-admin-token-v1').
 */
import { clearWorkcalAccess } from '../workcal-edge-client';
import { clearStaffIdentity } from './staff-identity';

export const QL_TOKEN_KEY = 'itsme-ql-token-v1';
export const QL_ROLE_KEY = 'itsme-ql-role-v1';
export const QL_CACHE_KEY = 'itsme-ql-workspace-cache-v1';
export const QL_LOGIN_TAB_KEY = 'itsme-ql-login-tab-v1';

const QL_ALIVE_COOKIE = 'itsme_ql_alive';
const CHECK_INTERVAL_MS = 30_000;

function readStore(key: string): string {
  try {
    return localStorage.getItem(key) || '';
  } catch {
    return '';
  }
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

/** Đánh dấu phiên /ql vừa bắt đầu: đặt cookie phiên (mất khi đóng trình duyệt). */
export function startQlSession(): void {
  try {
    document.cookie = `${QL_ALIVE_COOKIE}=1; path=/; SameSite=Strict`;
  } catch {}
}

/** Phiên /ql hiện có trên máy đã hết hạn (mất cookie phiên hoặc là token qlv1. cũ). */
export function isQlSessionExpired(): boolean {
  const token = readStore(QL_TOKEN_KEY);
  if (!token) return false;
  if (token.startsWith('qlv1.')) return true;
  if (!hasAliveCookie()) return true;
  return false;
}

/** Xóa sạch phiên /ql trên máy (không đụng phiên /admin). */
export function endQlSession(): void {
  removeStore(QL_TOKEN_KEY);
  removeStore(QL_ROLE_KEY);
  removeStore(QL_CACHE_KEY);
  removeStore(QL_LOGIN_TAB_KEY);
  removeStore('itsme-ql-last-active-v1');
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
 * Theo dõi phiên /ql: kiểm tra lại khi mở lại tab, pageshow hoặc theo chu kỳ;
 * nếu đang lưu dở (isBusy() === true) thì hoãn khóa tới lượt kiểm tra sau.
 */
export function watchQlSession(onExpire: () => void, isBusy?: () => boolean): () => void {
  let stopped = false;

  const check = () => {
    if (stopped) return;
    if (!readStore(QL_TOKEN_KEY)) return;
    if (isQlSessionExpired()) {
      if (isBusy?.()) return;
      endQlSession();
      onExpire();
    }
  };

  document.addEventListener('visibilitychange', check);
  window.addEventListener('pageshow', check);
  const timer = window.setInterval(check, CHECK_INTERVAL_MS);

  return () => {
    if (stopped) return;
    stopped = true;
    document.removeEventListener('visibilitychange', check);
    window.removeEventListener('pageshow', check);
    window.clearInterval(timer);
  };
}
