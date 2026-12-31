/**
 * Giữ phiên cho trang ĐANG MỞ: token 12 giờ được đổi token mới trước khi hết hạn, để yên bao lâu cũng không tự thoát.
 * - Không lưu mật khẩu, không đổi quyền: máy chủ (renewSession, file 28) chỉ cấp lại cho đúng người khi mật khẩu chưa đổi và còn làm việc.
 * - Đóng trình duyệt vẫn phải đăng nhập lại: cần cookie phiên, và trang mở ra khi token đã hết hạn thì không bao giờ tự hồi.
 */
import { SITE_CONFIG } from '../config/site';

/** detail: { slot, token }. Nơi nào đang giữ token trong biến thì thay bằng token này nếu sameSession. */
export const TOKEN_RENEWED_EVENT = 'itsme:token-renewed';
export const ADMIN_TOKEN_SLOT = 'itsme-admin-token-v1';
export const QL_TOKEN_SLOT = 'itsme-ql-token-v1';

const ALIVE_COOKIE: Record<string, string> = {
  [ADMIN_TOKEN_SLOT]: 'itsme_admin_alive',
  [QL_TOKEN_SLOT]: 'itsme_ql_alive', // đặt bởi startQlSession (ql-session.ts)
};
/** Token 12 giờ: còn dưới 11 giờ thì đổi (khoảng mỗi giờ 1 lần), máy ngủ qua đêm vẫn còn hạn. */
const RENEW_WHEN_LEFT_MS = 11 * 3600_000;
const TICK_MS = 60_000;

const seenAlive = new Set<string>();
const refused = new Set<string>();
const replaced = new Map<string, string>();
const inflight = new Map<string, Promise<void>>();

function read(store: 'localStorage' | 'sessionStorage', key: string): string {
  try {
    return window[store].getItem(key) || '';
  } catch {
    return '';
  }
}

function hasCookie(name: string): boolean {
  try {
    return (document.cookie || '').split(';').some((c) => c.trim() === `${name}=1`);
  } catch {
    return false;
  }
}

function expiryOf(token: string): number {
  const p = token.split('.');
  if (p[0] === 'stv1' && p.length === 5) return Number(p[2]) || 0;
  if (p[0] === 'v2' && p.length === 4) return Number(p[1]) || 0;
  return 0;
}

const identityOf = (token: string) => (token.startsWith('v2.') ? 'v2' : token.startsWith('stv1.') ? `stv1:${token.split('.')[1]}` : '');

/** Cùng một người (hoặc cùng là Admin). */
export const sameSession = (a: string, b: string): boolean => Boolean(identityOf(a)) && identityOf(a) === identityOf(b);

/** Token mới nhất thay cho token đang cầm trong biến. */
export function latestToken(token: string): string {
  let current = token;
  while (replaced.has(current)) current = replaced.get(current)!;
  return current;
}

function announce(slot: string, old: string, fresh: string): void {
  replaced.set(old, fresh);
  window.dispatchEvent(new CustomEvent(TOKEN_RENEWED_EVENT, { detail: { slot, token: fresh } }));
}

async function renew(slot: string, token: string): Promise<void> {
  try {
    const res = await fetch(SITE_CONFIG.googleSheetWebhookUrl, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'renewSession', token }),
      signal: AbortSignal.timeout(30_000),
    }).then((r) => r.json());
    if (res?.authError) refused.add(token);
    if (!res?.ok || !res.token) return;
    // Trong lúc chờ đã đăng xuất hoặc đổi người: không ghi đè
    if (read('localStorage', slot) !== token) return;
    localStorage.setItem(slot, res.token);
    if (read('sessionStorage', slot)) sessionStorage.setItem(slot, res.token);
    announce(slot, token, res.token);
  } catch {
    // Mất mạng: lượt kiểm tra sau thử lại
  }
}

/** expiredOnly: chỉ chờ những phiên đã hết hạn (gọi ngay trước một lệnh, không làm lệnh đó chậm thêm khi phiên còn hạn). */
function check(slot: string, expiredOnly: boolean): Promise<void> {
  const token = read('localStorage', slot);
  const expires = expiryOf(token);
  if (!expires) return Promise.resolve();
  const left = expires - Date.now();
  const who = `${slot}|${identityOf(token)}`;
  if (left > 0) seenAlive.add(who);
  if (left > (expiredOnly ? 0 : RENEW_WHEN_LEFT_MS)) return Promise.resolve();
  if (refused.has(token) || !seenAlive.has(who) || !hasCookie(ALIVE_COOKIE[slot]!)) return Promise.resolve();
  let job = inflight.get(slot);
  if (!job) {
    job = renew(slot, token).finally(() => inflight.delete(slot));
    inflight.set(slot, job);
  }
  return job;
}

/** Tab đã đăng nhập Admin (có token trong sessionStorage) đánh dấu phiên trình duyệt này còn sống. */
function markAdminAlive(): void {
  if (!read('sessionStorage', ADMIN_TOKEN_SLOT)) return;
  try {
    document.cookie = `${ALIVE_COOKIE[ADMIN_TOKEN_SLOT]}=1; path=/; SameSite=Strict`;
  } catch {}
}

function tick(): void {
  markAdminAlive();
  void check(ADMIN_TOKEN_SLOT, false);
  void check(QL_TOKEN_SLOT, false);
}

/** Máy vừa thức dậy sau khi ngủ quá hạn phiên: đợi đổi token xong rồi hãy gọi máy chủ. */
export async function ensureSessionAlive(): Promise<void> {
  if (typeof window === 'undefined') return;
  await Promise.all([check(ADMIN_TOKEN_SLOT, true), check(QL_TOKEN_SLOT, true)]);
}

if (typeof window !== 'undefined') {
  window.setInterval(tick, TICK_MS);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) tick();
  });
  window.addEventListener('pageshow', tick);
  window.addEventListener('online', tick);
  window.addEventListener('itsme:admin-session-changed', markAdminAlive);
  // Cửa sổ khác vừa đổi token của cùng người này: cửa sổ này dùng theo
  window.addEventListener('storage', (e) => {
    if ((e.key === ADMIN_TOKEN_SLOT || e.key === QL_TOKEN_SLOT) && e.oldValue && e.newValue && sameSession(e.oldValue, e.newValue)) {
      announce(e.key, e.oldValue, e.newValue);
    }
  });
  tick();
}
