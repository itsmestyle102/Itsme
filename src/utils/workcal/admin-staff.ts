/**
 * Dữ liệu và lệnh quản trị nhân sự ở /lich-lam-viec?mode=admin. Các khung chỉ đọc staffState() qua onStaff() và ghi qua writeStaff().
 *
 * - Gói R2 chậm hơn máy chủ khoảng 1 phút: hồ sơ vừa lưu được giữ đè lên gói cũ, so theo updatedAt.
 * - Mỗi lúc chỉ gửi 1 lệnh ghi. Nút hoặc fieldset có data-staff-write tự khóa trong lúc chờ.
 * - Máy chủ không trả lời nghĩa là CÓ THỂ đã lưu: đọc lại rồi so, không tự gửi lần hai.
 */
import { adminData, getPage, onPage, plain } from './page-store';
import { postToSheet } from './staff-identity';

export interface StaffProfile {
  staffId: string;
  status: string;
  tenHienThi: string;
  hoTen: string;
  bietDanh: string;
  dob: string;
  phone: string;
  email: string;
  viTri: string;
  cheDoTrucCa: string;
  quyen: string;
  quyenWeb?: string;
  hardNote: string;
  extraNote: string;
  leftAt: string;
  leftReason: string;
  updatedAt: string;
  hasPassword: boolean;
  pwUpdatedAt: string;
}

export interface StaffEdit {
  reqId: string;
  staffId: string;
  requestedBy: string;
  requestedAt: string;
  changes: Record<string, { from: string; to: string }>;
}

export interface UnconfirmedWrite {
  staffId: string;
  kind: string;
  name: string;
  reqId: string;
  at: string;
}

export interface StaffState {
  /** false khi trang đang khóa hoặc không ở chế độ Admin: khung nào cũng phải xóa dữ liệu đang hiện. */
  ready: boolean;
  active: StaffProfile[];
  former: StaffProfile[];
  pending: StaffEdit[];
  unconfirmed: UnconfirmedWrite[];
}

export type WebLevel = 'DANG_KY' | 'XEM_BAO_CAO' | 'SUA_LICH';
export const WEB_LEVELS: readonly WebLevel[] = ['DANG_KY', 'XEM_BAO_CAO', 'SUA_LICH'];
export const WEB_LEVEL_LABELS: Record<WebLevel, string> = {
  DANG_KY: 'Đăng ký nghỉ & xem lịch',
  XEM_BAO_CAO: 'Xem báo cáo',
  SUA_LICH: 'Sửa & xếp lịch',
};
export function normalizeWebLevel(value: unknown): WebLevel {
  const v = String(value ?? '').trim();
  return v === 'XEM_BAO_CAO' || v === 'SUA_LICH' ? v : 'DANG_KY';
}

export const FIELD_LABELS: Record<string, string> = {
  hoTen: 'Họ tên',
  bietDanh: 'Biệt danh',
  dob: 'Ngày sinh',
  phone: 'SĐT',
  email: 'Email',
  viTri: 'Vị trí',
  cheDoTrucCa: 'Chế độ trực ca',
  quyenWeb: 'Quyền trên web',
  quyen: 'Quyền ở công cụ Google cũ',
  hardNote: 'Ghi chú cứng',
  extraNote: 'Ghi chú phụ',
};
export const ROLE_LABELS: Record<string, string> = { STAFF: 'Nhân viên', QL: 'Quản lý quầy', SENIOR_ADMIN: 'Quản lý cao cấp' };

/** Lệnh không thành công. data là nguyên trả lời của máy chủ (code, field, staffId, conflicts...). */
export class StaffWriteError extends Error {
  constructor(message: string, readonly data: Record<string, any> = {}) {
    super(message);
    this.name = 'StaffWriteError';
  }
}

const EMPTY: StaffState = { ready: false, active: [], former: [], pending: [], unconfirmed: [] };
const LOCKED = 'Màn hình vừa bị khóa nên không hiện được kết quả. Mở lại rồi kiểm tra danh sách.';
const UNSURE = 'Hệ thống trả lời quá lâu nên chưa rõ đã lưu hay chưa. Chờ khoảng 1 phút rồi bấm lại đúng nút này: trang sẽ kiểm tra trước, không ghi trùng.';

let state = EMPTY;
/** Tăng mỗi lần trang khóa: trả lời tới sau đó bị bỏ. */
let epoch = 0;
let busy = false;
/** Lệnh gần nhất chưa rõ kết quả: bấm lại đúng lệnh đó thì kiểm tra trước khi gửi. */
let unsureKey = '';
/** Thời điểm đọc thẳng máy chủ gần nhất. */
let readAt = 0;
const newer = new Map<string, StaffProfile>();
const deleted = new Set<string>();
const closedEdits = new Set<string>();
let serverPending: StaffEdit[] = [];
const listeners = new Set<(s: StaffState) => void>();

export const staffState = () => state;
export const isStaffBusy = () => busy;
export const findStaff = (id: string) => [...state.active, ...state.former].find((s) => s.staffId === id);

/** Gọi ngay 1 lần, rồi gọi lại mỗi khi danh sách thay đổi. */
export function onStaff(fn: (s: StaffState) => void): void {
  listeners.add(fn);
  fn(state);
  lockControls();
}

function lockControls(): void {
  document.querySelectorAll<HTMLButtonElement | HTMLFieldSetElement>('[data-staff-write]').forEach((b) => (b.disabled = busy));
}

function setBusy(on: boolean): void {
  busy = on;
  lockControls();
}

function rebuild(unconfirmed = state.unconfirmed): void {
  const data = adminData();
  if (!data) {
    if (state.ready) epoch++;
    state = EMPTY;
    newer.clear();
    deleted.clear();
    closedEdits.clear();
    serverPending = [];
    readAt = 0;
    unsureKey = '';
    busy = false;
  } else {
    const all = new Map(([...data.active, ...data.former] as StaffProfile[]).map((s) => [s.staffId, s]));
    for (const [id, mine] of newer) {
      const old = all.get(id);
      if (old && old.updatedAt > mine.updatedAt) newer.delete(id);
      else all.set(id, mine);
    }
    for (const id of deleted) {
      all.delete(id);
      newer.delete(id);
    }
    if (Date.parse(getPage().result!.publishedAt) > readAt) serverPending = [];
    const edits = new Map([...(data.pendingEdits as StaffEdit[]), ...serverPending].map((e) => [e.reqId, e]));
    const list = [...all.values()].sort((a, b) => plain(a.tenHienThi || a.hoTen).localeCompare(plain(b.tenHienThi || b.hoTen)));
    state = {
      ready: true,
      active: list.filter((s) => s.status === 'ACTIVE'),
      former: list.filter((s) => s.status !== 'ACTIVE'),
      pending: [...edits.values()].filter((e) => !closedEdits.has(e.reqId) && !deleted.has(e.staffId)),
      unconfirmed,
    };
  }
  listeners.forEach((fn) => fn(state));
  lockControls();
}

/** Trả null khi máy chủ không trả lời. */
async function send(action: string, data: Record<string, unknown>): Promise<any> {
  const mine = epoch;
  const res = await postToSheet({ action, token: getPage().token, data }).catch(() => null);
  if (mine !== epoch || !state.ready) throw new StaffWriteError(LOCKED);
  if (res?.authError) throw new StaffWriteError('Phiên Admin trên máy này đã hết hạn nên chưa lưu. Bấm "Tải mới" ở góc trên để đăng nhập lại.', res);
  return res;
}

/** Lệnh chỉ đọc. */
export async function readFromServer(action: string, data: Record<string, unknown> = {}): Promise<any> {
  const res = await send(action, data);
  if (!res) throw new StaffWriteError('Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.');
  if (!res.ok) throw new StaffWriteError(res.error || 'Chưa đọc được. Vui lòng thử lại.', res);
  return res;
}

function markDeleted(staffId: string): void {
  if (!staffId) return;
  newer.delete(staffId);
  deleted.add(staffId);
  state.pending.forEach((e) => e.staffId === staffId && closedEdits.add(e.reqId));
}

/** Đọc thẳng danh sách từ máy chủ. fresh: đọc lại cả bảng nhân sự Google, chậm hơn vài giây. */
export async function refreshStaff(fresh: boolean): Promise<{ syncOk: boolean }> {
  const res = await readFromServer('adminGetStaff', fresh ? { fresh: true } : {});
  const live = [...res.active, ...res.former] as StaffProfile[];
  const liveIds = new Set(live.map((s) => s.staffId));
  for (const s of live) {
    deleted.delete(s.staffId);
    const old = newer.get(s.staffId);
    if (!old || s.updatedAt >= old.updatedAt) newer.set(s.staffId, s);
  }
  const data = adminData();
  const knownIds = new Set<string>([
    ...state.active.map((s) => s.staffId),
    ...state.former.map((s) => s.staffId),
    ...newer.keys(),
    ...(data ? [...data.active, ...data.former].map((s: any) => String(s.staffId || '')) : []),
  ]);
  for (const id of knownIds) {
    if (id && !liveIds.has(id)) {
      newer.delete(id);
      deleted.add(id);
    }
  }
  const open = new Set((res.pendingEdits as StaffEdit[]).map((e) => e.reqId));
  state.pending.forEach((e) => !open.has(e.reqId) && closedEdits.add(e.reqId));
  serverPending = res.pendingEdits;
  readAt = Date.now();
  rebuild(res.unconfirmed ?? []);
  return { syncOk: res.sync?.ok !== false };
}

export interface WriteResult {
  staff?: StaffProfile;
  warnings: string[];
  /** Trả lời của máy chủ. null khi trả lời bị mất và kết quả được xác nhận bằng cách đọc lại. */
  reply: any;
}

/**
 * Gửi 1 lệnh ghi. landed: tìm trong danh sách mới đọc xem thay đổi đã vào chưa, trả hồ sơ liên quan hoặc true / false.
 * Chưa lưu, hoặc chưa rõ đã lưu, thì ném StaffWriteError có câu báo cho người dùng.
 */
export async function writeStaff(action: string, data: Record<string, unknown>, landed: (s: StaffState) => StaffProfile | boolean | undefined): Promise<WriteResult> {
  if (busy) throw new StaffWriteError('Đang lưu một thay đổi khác. Vui lòng chờ xong rồi bấm lại.');
  const mine = epoch;
  const key = JSON.stringify([action, data]);
  const check = async (): Promise<WriteResult | null> => {
    await refreshStaff(true);
    const found = landed(state);
    if (!found) return null;
    unsureKey = '';
    return { staff: found === true ? undefined : found, warnings: [], reply: null };
  };
  setBusy(true);
  try {
    if (unsureKey === key) {
      const done = await check();
      if (done) return done;
    }
    unsureKey = '';
    const res = await send(action, data);
    if (!res || res.maybeSaved) {
      unsureKey = key;
      const done = await check().catch((err) => {
        if (mine !== epoch) throw err;
        return null;
      });
      if (done) return done;
      throw new StaffWriteError(UNSURE, { maybeSaved: true });
    }
    if (!res.ok) {
      if (action === 'adminStaffDelete' && res.code === 'NOT_FOUND') {
        markDeleted(String(data.staffId || ''));
        rebuild();
        await refreshStaff(true).catch((err) => {
          if (mine !== epoch) throw err;
        });
        return { staff: undefined, warnings: res.warnings ?? [], reply: { ...res, deleted: true } };
      }
      throw new StaffWriteError(res.error || 'Chưa lưu được. Vui lòng thử lại.', res);
    }
    const staff: StaffProfile | undefined = res.staff ?? res.staffProfile;
    if (res.deleted || (staff as any)?.deleted) {
      markDeleted(String(staff?.staffId || data.staffId || ''));
      rebuild();
      return { staff: undefined, warnings: res.warnings ?? [], reply: res };
    }
    if (staff?.updatedAt) {
      deleted.delete(staff.staffId);
      newer.set(staff.staffId, staff);
    }
    if (action === 'adminDecideStaffEdit') closedEdits.add(String(data.reqId));
    rebuild();
    return { staff, warnings: res.warnings ?? [], reply: res };
  } finally {
    if (mine === epoch) setBusy(false);
  }
}

/** Quên lệnh chưa rõ kết quả, dùng khi đóng hộp mật khẩu để không giữ lại mật khẩu trong bộ nhớ trang. */
export const forgetUnsure = () => void (unsureKey = '');

/** Đề xuất đã được xử lý ở máy khác. */
export function dropEdit(reqId: string): void {
  closedEdits.add(reqId);
  rebuild();
}

/** So 1 mục hồ sơ, bỏ qua khác biệt do máy chủ tự chuẩn hóa. */
export function sameField(field: string, a: unknown, b: unknown): boolean {
  const norm = (v: unknown) => {
    if (field === 'quyenWeb') return normalizeWebLevel(v);
    const text = String(v ?? '').replace(/\s+/g, ' ').trim();
    if (field === 'phone') return text.replace(/\D/g, '').replace(/^84/, '0');
    return field === 'email' ? text.toLowerCase() : text;
  };
  return norm(a) === norm(b);
}

/** Khung danh sách nhờ khung nhật ký lọc sẵn 1 người. */
export const AUDIT_EVENT = 'itsme:staff-audit';
/** Mở hộp cấp mật khẩu, detail là staffId. */
export const PASSWORD_EVENT = 'itsme:staff-issue-password';

onPage(() => rebuild());
