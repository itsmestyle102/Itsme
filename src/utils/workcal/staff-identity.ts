/**
 * Ai đang thao tác ở quầy /ql?
 * - Đăng nhập cá nhân (token stv1.) hoặc Admin (v2.): máy chủ tự biết, không hỏi gì thêm.
 * - Quầy chung (token qlv1.): gửi kèm staffToken của người đang trực. Máy chủ đáp needStaff thì mở hộp xác nhận rồi gửi lại.
 *
 * Trên máy chỉ lưu mã nhân sự, tên, vị trí và token. Không bao giờ lưu mật khẩu, SĐT hay email.
 */
import { SITE_CONFIG } from '../../config/site';

const QL_TOKEN_KEY = 'itsme-ql-token-v1';
const ADMIN_TOKEN_KEY = 'itsme-admin-token-v1';
const DUTY_KEY = 'itsme-ql-staff-on-duty-v1';
const PERSONAL_KEY = 'itsme-ql-staff-personal-v1';
/** Bằng thời hạn token xác nhận ở quầy (handleStaffVerifyPassword_). */
export const DUTY_TTL_MS = 12 * 3600_000;
/** Phát mỗi khi người đang trực / tài khoản cá nhân trên máy này thay đổi. */
export const STAFF_EVENT = 'itsme:staff-identity';
/** Phát khi 1 nhân sự vừa đổi mật khẩu: token cũ của người đó đã hết hiệu lực. */
export const STAFF_PASSWORD_EVENT = 'itsme:staff-password-changed';

/** Hai lệnh này máy chủ không cần biết ai làm. */
const OPEN_ACTIONS = new Set(['surveyGetAll', 'adminSyncSurveyNow']);
/** Hai lệnh của bảng "Danh sách nhân sự" luôn cần đích danh người gửi, kể cả khi quầy chung vẫn được lưu không cần tên. */
const DIRECTORY_ACTIONS = new Set(['staffSaveExtraNote', 'staffProposeEdit']);

export interface StaffBadge {
  staffId: string;
  name: string;
  viTri: string;
}

export interface StaffOnDuty extends StaffBadge {
  token: string;
  expiresAt: number;
}

/** Chủ của 1 việc riêng (phiếu nghỉ, ghi chú): chỉ mật khẩu của đúng người này mới dùng được. */
export type StaffOwner = Pick<StaffBadge, 'staffId' | 'name'>;

type DialogOpener = (reason: string, owner?: StaffOwner) => Promise<StaffOnDuty | null>;

/** Lệnh CHƯA được máy chủ thực hiện vì chưa rõ ai thao tác. Nơi gọi phải giữ nguyên dữ liệu đang có. */
export class NeedStaffError extends Error {
  readonly needStaff = true;
  constructor(message = 'Chưa lưu: cần Tên và Mật khẩu riêng của người đang thao tác.') {
    super(message);
    this.name = 'NeedStaffError';
  }
}

/** Máy chủ đã báo thiếu người thao tác: các lượt tự lưu ngầm dừng gọi mạng cho tới khi có người xác nhận. */
let waiting = false;
let openDialog: DialogOpener | null = null;

function readJson(key: string): any {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null');
  } catch {
    return null;
  }
}

function store(key: string, value: unknown): void {
  try {
    if (value) localStorage.setItem(key, JSON.stringify(value));
    else localStorage.removeItem(key);
  } catch {}
}

const announce = () => window.dispatchEvent(new CustomEvent(STAFF_EVENT));

export function currentQlToken(): string {
  try {
    return localStorage.getItem(QL_TOKEN_KEY) || localStorage.getItem(ADMIN_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function qlSessionKind(token = currentQlToken()): 'none' | 'admin' | 'personal' | 'shared' {
  if (!token) return 'none';
  if (token.startsWith('v2.')) return 'admin';
  return token.startsWith('stv1.') ? 'personal' : 'shared';
}

/** Mã nhân sự nằm trong token cá nhân, rỗng nếu là token quầy chung hoặc Admin. */
export const tokenStaffId = (token = currentQlToken()) => (token.startsWith('stv1.') ? token.split('.')[1] || '' : '');

export function readStaffOnDuty(): StaffOnDuty | null {
  const duty = readJson(DUTY_KEY);
  return duty?.token && duty.expiresAt > Date.now() ? duty : null;
}

export function setStaffOnDuty(duty: StaffOnDuty | null): void {
  store(DUTY_KEY, duty);
  if (duty) waiting = false;
  announce();
}

export function readPersonalStaff(): StaffBadge | null {
  return readJson(PERSONAL_KEY);
}

/** Rút gọn hồ sơ máy chủ trả về, bỏ SĐT / email trước khi lưu trên máy. */
export function toStaffBadge(profile: any): StaffBadge {
  return {
    staffId: String(profile?.staffId || ''),
    name: String(profile?.tenHienThi || 'Nhân sự'),
    viTri: String(profile?.viTri || ''),
  };
}

export function setPersonalStaff(profile: any): void {
  store(PERSONAL_KEY, profile ? toStaffBadge(profile) : null);
  announce();
}

/** Gọi khi khóa màn hình quầy hoặc ngay trước khi vào phiên khác. */
export function clearStaffIdentity(): void {
  waiting = false;
  store(DUTY_KEY, null);
  store(PERSONAL_KEY, null);
  announce();
}

export function isWaitingForStaff(): boolean {
  return waiting && !readStaffOnDuty();
}

export function registerStaffDialog(open: DialogOpener | null): void {
  openDialog = open;
}

/** Mở hộp Tên + Mật khẩu riêng. Trả null nếu người dùng đóng hộp. */
export async function askStaff(reason: string, owner?: StaffOwner): Promise<StaffOnDuty | null> {
  return openDialog ? openDialog(reason, owner) : null;
}

/**
 * Hỏi mật khẩu riêng của đúng 1 người cho 1 việc của họ. Người đang trực trên máy giữ nguyên.
 * Trả token để gửi kèm lệnh (staffToken); đóng hộp thì ném NeedStaffError.
 */
export async function confirmOwner(owner: StaffOwner, reason: string): Promise<string> {
  const who = await askStaff(reason, owner);
  if (who?.staffId !== owner.staffId) throw new NeedStaffError(`Chưa thực hiện: cần Mật khẩu riêng của ${owner.name}.`);
  return who.token;
}

export async function postToSheet(body: Record<string, any>, url: string = SITE_CONFIG.googleSheetWebhookUrl): Promise<any> {
  const res = await fetch(url, {
    method: 'POST',
    redirect: 'follow',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(body),
  });
  return res.json();
}

/**
 * Gửi 1 lệnh của quầy kèm người thao tác. Máy chủ từ chối needStaff TRƯỚC khi ghi gì, nên gửi lại không bị trùng.
 * silent = lượt tự lưu ngầm: không mở hộp hỏi, chỉ ném NeedStaffError để nơi gọi giữ bản nháp.
 */
export async function postAsStaff(url: string, body: Record<string, any>, silent = false): Promise<any> {
  if (qlSessionKind(String(body.token || '')) !== 'shared' || OPEN_ACTIONS.has(body.action)) return postToSheet(body, url);
  if (silent && isWaitingForStaff()) throw new NeedStaffError();
  // Biết chắc máy chủ sẽ đòi người thao tác: hỏi luôn, đỡ 1 lượt chờ
  if (!silent && !readStaffOnDuty() && (waiting || DIRECTORY_ACTIONS.has(body.action)) && !(await askStaff(''))) throw new NeedStaffError();

  for (;;) {
    const duty = readStaffOnDuty();
    const data = await postToSheet(duty ? { ...body, staffToken: duty.token } : body, url);
    if (!data?.needStaff) {
      if (data?.ok) waiting = false;
      return data;
    }
    const now = readStaffOnDuty();
    if (now && now.token !== duty?.token) continue; // Vừa có người xác nhận trong lúc chờ máy chủ
    // Hủy hộp hỏi ở bảng nhân sự không được làm form khách ngừng tự lưu
    if (!DIRECTORY_ACTIONS.has(body.action)) waiting = true;
    setStaffOnDuty(null); // Báo cho thanh "người đang trực" biết là đang chờ xác nhận
    if (silent) throw new NeedStaffError(data.error);
    const confirmed = await askStaff(String(data.error || ''));
    if (!confirmed) throw new NeedStaffError();
  }
}
