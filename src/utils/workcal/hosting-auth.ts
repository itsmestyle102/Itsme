/**
 * Đăng nhập / xác nhận mật khẩu riêng: hỏi hosting trước (nhanh), không được thì hỏi Google như cũ.
 * Hosting chỉ trả "được" hoặc "không chắc": câu báo lỗi, khóa sai nhiều lần, mật khẩu tạm đều do Google trả lời.
 */
import { SITE_CONFIG } from '../../config/site';
import { postToSheet } from './staff-identity';

/** Đường lui: đặt false rồi đẩy web là mọi lần đăng nhập hỏi Google như trước. */
const HOSTING_AUTH = true;
const TIMEOUT_MS = 4000;

async function askHosting(body: Record<string, unknown>, path = '/api/auth/login'): Promise<any | null> {
  if (!HOSTING_AUTH) return null;
  try {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const data = await res.json();
    return data?.ok ? data : null;
  } catch {
    return null;
  }
}

/** Đăng nhập cá nhân. Kết quả cùng hình dạng với lệnh staffLeaveOpen login:true. */
export async function staffLogin(identifier: string, password: string, webhook: string = SITE_CONFIG.googleSheetWebhookUrl): Promise<any> {
  const fast = await askHosting({ identifier, password });
  if (!fast) return postToSheet({ action: 'staffLeaveOpen', data: { identifier, password, login: true, leave: false } }, webhook);
  // Google không thấy lượt đăng nhập này: báo lại ở nền để ghi nhật ký, không bắt người dùng chờ
  void fetch(webhook, {
    method: 'POST',
    keepalive: true,
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action: 'staffLoginNote', token: fast.token }),
  }).catch(() => {});
  return fast;
}

/** Xác nhận đúng người ở máy đã đăng nhập: trả staffToken. */
export async function staffConfirm(who: { staffId: string } | { identifier: string }, password: string, deviceToken: string): Promise<any> {
  const fast = await askHosting({ ...who, password, mode: 'confirm' });
  return fast ?? postToSheet({ action: 'staffLeaveOpen', token: deviceToken, data: { ...who, password, leave: false } });
}

/** Đọc bản chép phiếu đăng ký nghỉ trên hosting (nhanh). Không có hoặc sai người thì trả null để trang hỏi Google. */
export async function leaveFromHosting(
  person: { staffId: string },
  opts: { password?: string; token?: string },
): Promise<any | null> {
  if (!HOSTING_AUTH || !person?.staffId) return null;
  let data: any = null;
  if (opts.password) {
    data = await askHosting({ staffId: person.staffId, password: opts.password, mode: 'confirm', leave: true }, '/api/auth/login');
  } else if (opts.token && opts.token.startsWith('stv1.')) {
    data = await askHosting({ token: opts.token }, '/api/auth/leave');
  }
  return data && data.staffId === person.staffId ? data : null;
}
