/**
 * Đăng nhập / xác nhận mật khẩu riêng và đọc/lưu phiếu nghỉ nhanh trên hosting.
 * Hosting chỉ trả "được" hoặc "không chắc": khi không chắc thì trả null để trang hỏi/gửi Google như cũ.
 */
import { SITE_CONFIG } from '../../config/site';
import { postToSheet } from './staff-identity';

/** Đường lui: đặt false rồi đẩy web là mọi lần đăng nhập và đọc phiếu hỏi Google như trước. */
const HOSTING_AUTH = true;
/** Đường lui riêng: đặt false rồi đẩy web là lưu/hủy phiếu nghỉ gửi thẳng Google như trước. */
const HOSTING_LEAVE_SAVE = true;
const TIMEOUT_MS = 4000;
const SAVE_TIMEOUT_MS = 6000;

export interface HostingLeaveAuth {
  token?: string;
  staffToken?: string;
}

export type HostingLeaveAction = 'staffLeaveSaveWeek' | 'staffLeaveSaveFuture' | 'staffLeaveCancelFuture';

export interface HostingLeaveSaved {
  id: string;
  savedAt: number;
}

export interface HostingLeaveJobStatus {
  status: 'pending' | 'done' | 'failed';
  result?: Record<string, any>;
}

export interface HostingFailedJob {
  id: string;
  action: string;
  week?: string;
  error?: string;
  code?: string;
  savedAt?: number;
}

async function postHosting(
  body: Record<string, unknown>,
  path: string,
  timeoutMs = TIMEOUT_MS,
): Promise<{ netErr: false; data: any } | { netErr: true; data: null }> {
  try {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return { netErr: true, data: null };
    return { netErr: false, data: await res.json() };
  } catch {
    return { netErr: true, data: null };
  }
}

async function askHosting(body: Record<string, unknown>, path = '/api/auth/login', timeoutMs = TIMEOUT_MS): Promise<any | null> {
  if (!HOSTING_AUTH) return null;
  const r = await postHosting(body, path, timeoutMs);
  return !r.netErr && r.data?.ok ? r.data : null;
}

/** Chuẩn hóa token gửi lên hosting: chỉ nhận Admin (v2.) và nhân sự (stv1.); quầy chung (qlv1.) dùng staffToken. */
function authBody(auth?: HostingLeaveAuth): { token: string; staffToken?: string } | null {
  const token = String(auth?.token || '');
  const staffToken = String(auth?.staffToken || '');
  if (token.startsWith('v2.')) return { token };
  if (token.startsWith('stv1.')) {
    return staffToken.startsWith('stv1.') && staffToken !== token ? { token, staffToken } : { token };
  }
  if (staffToken.startsWith('stv1.')) return { token: staffToken };
  return null;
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

/** Đọc bản chép phiếu đăng ký nghỉ trên hosting (nhanh). Có thể chỉ trả pending/failed khi chưa có bản chép; nơi gọi tự kiểm leaveIn. */
export async function leaveFromHosting(
  person: { staffId: string },
  opts: { password?: string; token?: string; staffToken?: string },
): Promise<any | null> {
  if (!HOSTING_AUTH || !person?.staffId) return null;
  if (opts.password) {
    const data = await askHosting({ staffId: person.staffId, password: opts.password, mode: 'confirm', leave: true }, '/api/auth/login');
    return data && data.staffId === person.staffId ? data : null;
  }
  const creds = authBody(opts);
  if (!creds) return null;
  const r = await postHosting({ ...creds, staffId: person.staffId }, '/api/auth/leave');
  if (r.netErr || !r.data || typeof r.data !== 'object') return null;
  const data = r.data;
  if (data.ok) return data.staffId === person.staffId ? data : null;
  if (
    (data.staffId === undefined || data.staffId === person.staffId) &&
    (typeof data.pending === 'number' || Array.isArray(data.failed))
  ) {
    return data;
  }
  return null;
}

/** Cất lệnh lưu/hủy phiếu nghỉ trên hosting trước (nhanh). Hết giờ hoặc mất mạng thử lại đúng id đó 1 lần; không được trả null để dùng đường cũ. */
export async function saveLeaveOnHosting(
  person: { staffId: string },
  auth: HostingLeaveAuth,
  action: HostingLeaveAction,
  data: Record<string, unknown>,
): Promise<HostingLeaveSaved | null> {
  if (!HOSTING_AUTH || !HOSTING_LEAVE_SAVE || !person?.staffId) return null;
  if (typeof crypto?.randomUUID !== 'function') return null;
  const creds = authBody(auth);
  if (!creds) return null;
  const id = crypto.randomUUID();
  const body = { mode: 'save', ...creds, staffId: person.staffId, id, action, data };
  for (let attempt = 0; attempt < 2; attempt++) {
    const r = await postHosting(body, '/api/auth/leave-save', SAVE_TIMEOUT_MS);
    if (!r.netErr) {
      if (r.data?.ok && r.data.id === id) {
        return { id, savedAt: Number(r.data.savedAt) || Date.now() };
      }
      return null;
    }
  }
  return null;
}

/** Hỏi kết quả xử lý của 1 việc lưu/hủy đã cất trên hosting. */
export async function leaveJobStatus(
  person: { staffId: string },
  auth: HostingLeaveAuth,
  id: string,
): Promise<HostingLeaveJobStatus | null> {
  if (!HOSTING_AUTH || !HOSTING_LEAVE_SAVE || !person?.staffId || !id) return null;
  const creds = authBody(auth);
  if (!creds) return null;
  const data = await askHosting({ mode: 'status', ...creds, staffId: person.staffId, id }, '/api/auth/leave-save');
  if (!data || (data.status !== 'pending' && data.status !== 'done' && data.status !== 'failed')) return null;
  return { status: data.status, ...(data.result !== undefined ? { result: data.result } : {}) };
}

/** Đánh dấu đã hiện thông báo cho 1 việc hỏng, không hiện lại ở lần mở phiếu sau. */
export async function leaveJobSeen(
  person: { staffId: string },
  auth: HostingLeaveAuth,
  id: string,
): Promise<boolean> {
  if (!HOSTING_AUTH || !person?.staffId || !id) return false;
  const creds = authBody(auth);
  if (!creds) return false;
  const data = await askHosting({ mode: 'seen', ...creds, staffId: person.staffId, id }, '/api/auth/leave-save');
  return Boolean(data?.ok);
}
