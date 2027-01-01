/**
 * Đăng nhập Admin, dùng chung cho mọi trang: hỏi hosting trước (khoảng 0,3 giây), không chắc thì hỏi Google như cũ.
 * Hosting chỉ trả "được" hoặc "không chắc"; câu báo lỗi và khóa khi sai nhiều lần đều do Google trả lời.
 */
import { SITE_CONFIG } from '../config/site';

/** Đường lui: đặt false rồi đẩy web là mọi lần đăng nhập Admin hỏi Google như trước. */
const HOSTING_ADMIN_AUTH = true;
const TIMEOUT_MS = 4000;

/** Vừa vào bằng phiên của hosting mà phải đăng nhập lại ngay: Google không nhận phiên đó (mật khẩu mới đổi), lần này hỏi thẳng Google. */
const RETRY_MS = 2 * 60_000;
let fastAt = 0;

async function askHosting(body: Record<string, unknown>): Promise<any | null> {
  if (!HOSTING_ADMIN_AUTH) return null;
  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, mode: 'admin' }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return await res.json();
  } catch {
    return null;
  }
}

/**
 * Kết quả cùng hình dạng với lệnh adminLogin lightweight: { ok, token, adminHeartEmail, adminReadKey?, error? }.
 * email: chỉ truyền khi phải khớp email Admin được thả tim. googleOnly: bỏ qua phiên của hosting.
 * pass là vé hosting phát sau khi đã đếm lượt thử của máy này, nên người lạ gõ sai nhiều lần không làm chủ shop bị khóa theo.
 */
export async function adminLogin(password: string, opts: { email?: string; webhook?: string; googleOnly?: boolean } = {}): Promise<any> {
  const body = { password, ...(opts.email === undefined ? {} : { email: opts.email, requireHeartEmail: true }) };
  const fast = await askHosting(body);
  if (fast?.ok && fast.token && !opts.googleOnly && Date.now() - fastAt > RETRY_MS) {
    fastAt = Date.now();
    return fast;
  }
  const res = await fetch(opts.webhook || SITE_CONFIG.googleSheetWebhookUrl, {
    method: 'POST',
    redirect: 'follow',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action: 'adminLogin', ...body, lightweight: true, hosted: Boolean(fast), pass: fast?.pass }),
  });
  return res.json();
}
