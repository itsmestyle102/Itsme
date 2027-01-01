/**
 * Lệnh xếp lịch của Admin ở /lich-lam-viec?mode=admin, dùng chung cho các khung xếp lịch, duyệt nghỉ, ngày Lễ, chốt công, quy tắc.
 * Khung đọc dữ liệu qua onSchedule() và ghi qua writeSchedule(). Riêng khóa AI: readAiKeys() và writeAiKey().
 * Xếp cả tuần: readScheduleInputs(), startAiRun(), readAiRun().
 *
 * - Mỗi lúc chỉ gửi 1 lệnh, kể cả khi 2 khung cùng bấm. Trong lúc chờ, state.busy là câu báo để hiện ra.
 * - Trả lời có phần vừa đổi (fresh) thì ghép ngay vào trang, không chờ gói R2.
 * - Máy chủ không trả lời nghĩa là CÓ THỂ đã lưu: đọc lại rồi so, không tự gửi lần hai.
 */
import { normalizeWebLevel, type WorkcalDataMap } from '../workcal-edge-client';
import type { CheckedSchedule, SchedulerInput } from './scheduler/engine'; // Chỉ lấy kiểu: động cơ xếp ca không được tải theo trang
import { activeStaffToken, canSchedule, getPage, manageData, mergeFresh, onPage, revokeAccess, syncWebLevel } from './page-store';
import { postToSheet } from './staff-identity';

export type AdminData = WorkcalDataMap['report'];
export type ScheduleAction =
  | 'adminDecideLeave'
  | 'adminSaveShiftCells'
  | 'adminSaveHolidays'
  | 'adminRecheckSchedule'
  | 'adminCloseAttendance'
  | 'adminSaveScheduleParams'
  | 'adminSaveAlertEmail'
  | 'adminSaveRules'
  | 'adminSaveFixedShifts'
  | 'adminSaveSchedule'
  | 'adminSaveScheduleMail'
  | 'adminAdjustAttendance'
  | 'adminClearOldMarks'
  | 'staffLeaveSaveWeek';

export interface ScheduleState {
  /** null khi trang khóa hoặc không ở chế độ Admin: khung nào cũng phải xóa dữ liệu và phần đang nhập dở. */
  data: AdminData | null;
  /** Câu báo đang chạy lệnh, rỗng khi rảnh. Đang chạy thì mọi nút ghi phải khóa. */
  busy: string;
}

export interface ScheduleReply {
  message: string;
  warnings: string[];
  /** Nội dung đã đúng sẵn, máy chủ không ghi thêm. */
  unchanged: boolean;
  /** false khi máy chủ không kịp trả dữ liệu mới: trang đang tự tải ở nền. */
  hasFresh: boolean;
  /** Chỉ lệnh duyệt nghỉ có. */
  emailSent?: boolean;
  /** Chỉ lệnh chốt công có. */
  nothingToClose?: boolean;
  /** Nguyên trả lời của máy chủ, rỗng khi phải đọc lại mới biết đã lưu. */
  data: Record<string, any>;
}

/** Lệnh không thành công. data là nguyên trả lời của máy chủ (code, conflicts, current...). maybeSaved: chưa rõ đã lưu chưa. */
export class ScheduleError extends Error {
  constructor(message: string, readonly data: Record<string, any> = {}) {
    super(message);
    this.name = 'ScheduleError';
  }
}

/** Website chờ hệ thống lịch khoảng 60 giây rồi trả maybeSaved, nên quá mức này là mất trả lời hẳn. */
const TIMEOUT_MS = 100_000;
const LOCKED = 'Màn hình vừa bị khóa nên không hiện được kết quả. Mở lại rồi kiểm tra bảng lịch.';
const UNSURE = 'Hệ thống trả lời quá lâu nên chưa rõ đã lưu hay chưa. Chờ khoảng 1 phút rồi bấm lại đúng nút này: trang sẽ kiểm tra trước, không ghi trùng.';
const UNSURE_RUN = 'Hệ thống trả lời quá lâu nên chưa rõ đã làm xong chưa. Chờ khoảng 1 phút rồi bấm lại, làm lại nhiều lần không ảnh hưởng gì.';

let busy = '';
/** Tăng khi trang khóa: trả lời tới sau đó bị bỏ. */
let epoch = 0;
/** Lệnh gần nhất chưa rõ kết quả: bấm lại đúng lệnh đó thì kiểm tra trước khi gửi. */
let unsureKey = '';
/** Mọi lệnh ghi (và đọc đầu vào xếp lịch) đi qua 1 làn chung để không chạy chồng lên nhau. */
let lane: Promise<void> = Promise.resolve();
const listeners = new Set<(s: ScheduleState) => void>();

function runInLane<T>(fn: () => Promise<T>): Promise<T> {
  const mine = epoch;
  let release!: () => void;
  const hold = new Promise<void>((done) => (release = done));
  const prev = lane;
  lane = prev.then(() => hold);
  return prev.then(async () => {
    try {
      if (mine !== epoch || !manageData()) throw new ScheduleError(LOCKED);
      return await fn();
    } finally {
      release();
    }
  });
}

export const scheduleState = (): ScheduleState => ({ data: manageData(), busy });

/** Gọi ngay 1 lần, rồi gọi lại khi dữ liệu đổi hoặc khi bắt đầu / xong 1 lệnh. */
export function onSchedule(fn: (s: ScheduleState) => void): void {
  listeners.add(fn);
  fn(scheduleState());
}

function tell(): void {
  const state = scheduleState();
  listeners.forEach((fn) => fn(state));
}

function setBusy(text: string): void {
  busy = text;
  tell();
}

let lastData: unknown = null;
let lastTab = '';
let lastLevel = '';
let lastActor = '';
onPage((page) => {
  const nextData = manageData(page);
  const nextActor = `${page.mode}|${page.staffAuth?.token || ''}`;
  if (nextData === lastData && page.tab === lastTab && page.webLevel === lastLevel && nextActor === lastActor) return;
  const actorChanged = nextActor !== lastActor;
  const lostAccess = !nextData || (lastLevel === 'SUA_LICH' && !canSchedule(page));
  lastData = nextData;
  lastTab = page.tab;
  lastLevel = page.webLevel;
  lastActor = nextActor;
  if (lostAccess || actorChanged) {
    epoch++;
    busy = '';
    unsureKey = '';
  }
  tell();
});

/** Trả null khi máy chủ không trả lời. */
async function send(action: string, data: Record<string, unknown>): Promise<any> {
  const mine = epoch;
  const p = getPage();
  const staffToken = activeStaffToken(p);
  const body: Record<string, unknown> = { action, token: p.token, data };
  if (staffToken) body.staffToken = staffToken;
  let timer = 0;
  const late = new Promise<null>((done) => (timer = window.setTimeout(() => done(null), TIMEOUT_MS)));
  const res = await Promise.race([postToSheet(body).catch(() => null), late]);
  clearTimeout(timer);
  if (mine !== epoch || !manageData()) throw new ScheduleError(LOCKED);
  if (res?.code === 'NO_PERMISSION') {
    const nextLevel = res.webLevel ? normalizeWebLevel(res.webLevel) : 'DANG_KY';
    const message = String(res.error || 'Tài khoản của bạn chưa được cấp quyền cho thao tác này.');
    revokeAccess({ code: 'NO_PERMISSION', webLevel: nextLevel, message });
    throw new ScheduleError(message, res);
  }
  if (res?.needStaff) {
    const message = String(res.error || 'Vui lòng nhập Tên và Mật khẩu riêng của bạn để tiếp tục.');
    revokeAccess({ code: 'NEED_STAFF', message });
    throw new ScheduleError(message, res);
  }
  if (res?.authError) {
    const message =
      p.mode === 'admin'
        ? 'Phiên Admin trên máy này đã hết hạn nên lần bấm này chưa lưu. Đăng nhập lại ở trang quản trị rồi bấm lại, phần đang sửa vẫn còn ở đây.'
        : 'Phiên đăng nhập trên máy này đã hết hạn nên lần bấm này chưa lưu. Đăng nhập lại rồi bấm lại.';
    throw new ScheduleError(message, res);
  }
  return res;
}

/** Đọc thẳng lịch, đơn nghỉ và ngày Lễ từ Google, không qua R2. Mất 10 đến 40 giây. */
export async function rereadSchedule(): Promise<void> {
  const kind = getPage().mode === 'admin' ? 'admin' : 'report';
  const res = await send('workcalGetBundle', { kind });
  if (!res?.ok || !res.data) throw new ScheduleError('Chưa đọc lại được bảng lịch từ Google. Kiểm tra mạng, chờ một lát rồi bấm lại.');
  if (kind === 'report' && res.webLevel && normalizeWebLevel(res.webLevel) !== getPage().webLevel) syncWebLevel(res.webLevel);
  mergeFresh(res.data);
}

/** Chỉ đọc đăng ký nghỉ của mọi người, thẳng từ Google, không qua R2. Không chiếm `busy`. */
export async function readLeaves(): Promise<void> {
  const res = await send('adminGetLeaves', {});
  if (!res?.ok || !res.fresh) throw new ScheduleError(res?.error || 'Chưa đọc được đăng ký nghỉ từ Google. Kiểm tra mạng, chờ một lát rồi bấm lại.', res ?? {});
  mergeFresh(res.fresh);
}

export interface WriteOptions {
  /** Câu báo trong lúc chờ. */
  doing: string;
  /** Nhìn dữ liệu mới đọc xem thay đổi đã vào chưa. Bỏ trống với việc làm lại nhiều lần không sao (rà soát, chốt công). */
  landed?(data: AdminData): boolean;
}

/** Gửi 1 lệnh ghi. Chưa lưu, hoặc chưa rõ đã lưu, thì ném ScheduleError có câu báo cho người dùng. */
export async function writeSchedule(action: ScheduleAction, data: Record<string, unknown>, { doing, landed }: WriteOptions): Promise<ScheduleReply> {
  if (busy) throw new ScheduleError('Đang lưu một thay đổi khác. Vui lòng chờ xong rồi bấm lại.');
  const mine = epoch;
  const key = JSON.stringify([action, data]);
  const check = async (): Promise<ScheduleReply | null> => {
    await rereadSchedule();
    const now = manageData();
    if (!now || !landed?.(now)) return null;
    unsureKey = '';
    return { message: 'Đã kiểm tra lại: thay đổi đã được lưu.', warnings: [], unchanged: false, hasFresh: true, data: {} };
  };
  setBusy(unsureKey === key ? 'Đang kiểm tra xem lần bấm trước đã lưu chưa...' : doing);
  try {
    return await runInLane(async () => {
      if (unsureKey === key && landed) {
        const done = await check();
        if (done) return done;
        setBusy(doing);
      }
      unsureKey = '';
      const res = await send(action, data);
      if (!res || res.maybeSaved) {
        unsureKey = key;
        setBusy('Hệ thống trả lời chậm. Đang đọc lại bảng lịch để kiểm tra, không gửi lần hai...');
        const done = await check().catch((err) => {
          if (mine !== epoch) throw err;
          return null;
        });
        if (done) return done;
        throw new ScheduleError(landed ? UNSURE : UNSURE_RUN, { maybeSaved: true });
      }
      if (res.fresh) mergeFresh(res.fresh);
      if (!res.ok) throw new ScheduleError(res.error || 'Chưa lưu được. Vui lòng thử lại.', res);
      if (!res.fresh) void rereadSchedule().catch(() => {}); // Đã lưu xong, chỉ thiếu bản mới để vẽ
      return {
        message: String(res.message || ''),
        warnings: res.warnings ?? [],
        unchanged: Boolean(res.unchanged),
        hasFresh: Boolean(res.fresh),
        emailSent: res.emailSent,
        nothingToClose: res.nothingToClose,
        data: res,
      };
    });
  } finally {
    if (mine === epoch) setBusy('');
  }
}

/* ---------- Lưu nhanh từng ô ca, đọc tuần đã qua, tính lại công ---------- */

export interface AdjustmentWarning {
  name: string;
  month: string;
  total: number;
}

export interface ShiftCellChange {
  shift: number;
  day: number;
  from: string;
  to: string;
}

export interface SaveCellsRequest {
  /** true = tuần đã qua (adminSavePastShiftCells), false/bỏ trống = bảng chính (adminSaveShiftCells với fast: true). */
  past?: boolean;
  /** kyLich của bảng chính hoặc khoaTuan của tuần đã qua. */
  week: string;
  cells: ShiftCellChange[];
}

export interface SaveCellsReply {
  ok: boolean;
  message: string;
  warnings: string[];
  unchanged: boolean;
  savedAt?: number;
  recalc: boolean;
  adjustments: AdjustmentWarning[];
  code?: string;
  error?: string;
  conflicts?: Array<{ shift: number; day: number; from?: string; current: string; to?: string }>;
  maybeSaved?: boolean;
}

/** Lưu 1 hoặc nhiều ô ca ngay, KHÔNG đặt `busy` để người dùng sửa tiếp ô khác. Không tự gọi rereadSchedule khi thiếu fresh. */
export async function saveCells(req: SaveCellsRequest): Promise<SaveCellsReply> {
  return runInLane(async () => {
    const action = req.past ? 'adminSavePastShiftCells' : 'adminSaveShiftCells';
    const payload = req.past ? { weekKey: req.week, cells: req.cells } : { week: req.week, fast: true, cells: req.cells };
    const res = await send(action, payload);
    if (!res || res.maybeSaved) {
      return {
        ok: false,
        message: '',
        warnings: [],
        unchanged: false,
        recalc: false,
        adjustments: [],
        maybeSaved: true,
        error: String(res?.error || UNSURE),
      };
    }
    if (res.fresh) mergeFresh(res.fresh);
    if (!res.ok) {
      return {
        ok: false,
        message: '',
        warnings: res.warnings ?? [],
        unchanged: false,
        recalc: false,
        adjustments: [],
        code: res.code ? String(res.code) : undefined,
        error: String(res.error || 'Chưa lưu được. Vui lòng thử lại.'),
        conflicts: Array.isArray(res.conflicts) ? res.conflicts : undefined,
      };
    }
    return {
      ok: true,
      message: String(res.message || ''),
      warnings: res.warnings ?? [],
      unchanged: Boolean(res.unchanged),
      savedAt: typeof res.savedAt === 'number' ? res.savedAt : undefined,
      recalc: Boolean(res.recalc),
      adjustments: Array.isArray(res.adjustments)
        ? res.adjustments.map((a: Record<string, any>) => ({
            name: String(a?.name ?? ''),
            month: String(a?.month ?? ''),
            total: Number(a?.total) || 0,
          }))
        : [],
    };
  });
}

export interface WeekTable {
  key: string;
  onSheet: boolean;
  lich: Record<string, any>;
  savedAt?: number;
}

/** Đọc bảng lịch tuần này (back = 0) hoặc 1..4 tuần trước. Không đặt `busy`. */
export async function readWeekTable(back: number): Promise<WeekTable> {
  const res = await send('adminGetWeekTable', { back });
  if (!res?.ok || !res.weekTable) {
    throw new ScheduleError(res?.error || 'Chưa đọc được bảng lịch tuần này. Kiểm tra mạng rồi thử lại.', res ?? {});
  }
  const wt = res.weekTable;
  return {
    key: String(wt.key ?? ''),
    onSheet: Boolean(wt.onSheet),
    lich: wt.lich ?? {},
    savedAt: typeof wt.savedAt === 'number' ? wt.savedAt : typeof res.savedAt === 'number' ? res.savedAt : undefined,
  };
}

export interface RecalcReply {
  message: string;
  warnings: string[];
  hasFresh: boolean;
}

/** Tính lại số ca và ngày công sau khi sửa ô ca. Đi qua làn chung, KHÔNG đặt `busy`. */
export async function recalcAttendance(): Promise<RecalcReply> {
  return runInLane(async () => {
    const res = await send('adminRecalcAttendance', {});
    if (!res || res.maybeSaved) {
      throw new ScheduleError(String(res?.error || 'Hệ thống đang tự tính lại công.'), { maybeSaved: true });
    }
    if (res.fresh) mergeFresh(res.fresh);
    if (!res.ok) {
      throw new ScheduleError(res.error || 'Chưa tính lại được ngày công. Bấm "Tính lại ngay" để thử lại.', res);
    }
    if (!res.fresh) void rereadSchedule().catch(() => {});
    return {
      message: String(res.message || ''),
      warnings: res.warnings ?? [],
      hasFresh: Boolean(res.fresh),
    };
  });
}

export interface DropAdjustmentReply {
  message: string;
  warnings: string[];
  hasFresh: boolean;
}

/** Bỏ 1 khoản sửa công bằng tay (chỉ Admin). Đi qua làn chung, KHÔNG đặt `busy`. */
export async function dropAdjustment(name: string, month: string, id: string): Promise<DropAdjustmentReply> {
  return runInLane(async () => {
    const res = await send('adminDropAdjustment', { name, month, id });
    if (!res || res.maybeSaved) {
      throw new ScheduleError(UNSURE, { maybeSaved: true });
    }
    if (res.fresh) mergeFresh(res.fresh);
    if (!res.ok) {
      throw new ScheduleError(res.error || 'Chưa bỏ được khoản sửa công. Vui lòng thử lại.', res);
    }
    if (!res.fresh) void rereadSchedule().catch(() => {});
    return {
      message: String(res.message || 'Đã bỏ khoản sửa công.'),
      warnings: res.warnings ?? [],
      hasFresh: Boolean(res.fresh),
    };
  });
}

/* ---------- Khóa AI ---------- */

export interface AiKey {
  id: string;
  tenHang: string;
  /** 4 ký tự cuối. Máy chủ không bao giờ trả nguyên khóa. */
  duoi: string;
  tinhTrang: 'ON' | 'OFF' | 'PAUSED';
  models: string;
  ketQua: string;
  ghiChu: string;
}
export interface AiKeyList {
  /** false khi bảng khóa AI trên File 2 không còn. */
  coBang: boolean;
  ds: AiKey[];
  hangHoTro: { ma: string; ten: string }[];
}

/** Danh sách khóa đã che. Không nằm trong gói R2 nên phải đọc thẳng từ Google. */
export async function readAiKeys(): Promise<AiKeyList> {
  const res = await send('adminGetAiKeys', {});
  if (!res?.ok || !res.aiKeys) throw new ScheduleError(res?.error || 'Chưa đọc được danh sách khóa AI. Kiểm tra mạng rồi thử lại.', res ?? {});
  return res.aiKeys;
}

export interface AiKeyReply {
  message: string;
  warnings: string[];
  /** null khi máy chủ đã lưu nhưng không kịp trả danh sách mới. */
  keys: AiKeyList | null;
}

/**
 * Thêm khóa AI, hoặc bật / tắt 1 khóa. Tách khỏi writeSchedule vì data có nguyên khóa:
 * không giữ lại data để so hay gửi lại, mất trả lời thì đọc danh sách rồi nhìn 4 ký tự cuối (landed).
 */
export async function writeAiKey(
  action: 'adminAddAiKey' | 'adminToggleAiKey',
  data: Record<string, unknown>,
  { doing, landed }: { doing: string; landed(keys: AiKeyList): boolean },
): Promise<AiKeyReply> {
  if (busy) throw new ScheduleError('Đang lưu một thay đổi khác. Vui lòng chờ xong rồi bấm lại.');
  const mine = epoch;
  setBusy(doing);
  try {
    return await runInLane(async () => {
      const res = await send(action, data);
      if (!res || res.maybeSaved) {
        setBusy('Hệ thống trả lời chậm. Đang đọc lại danh sách khóa AI để kiểm tra, không gửi lần hai...');
        const keys = await readAiKeys().catch((err) => {
          if (mine !== epoch) throw err;
          return null;
        });
        if (keys && landed(keys)) return { message: 'Đã kiểm tra lại: thay đổi đã được lưu.', warnings: [], keys };
        throw new ScheduleError('Hệ thống trả lời quá lâu nên chưa rõ đã lưu hay chưa. Chờ khoảng 1 phút rồi bấm "Đọc lại danh sách" để xem.', { maybeSaved: true, aiKeys: keys });
      }
      if (!res.ok) throw new ScheduleError(res.error || 'Chưa lưu được khóa AI. Vui lòng thử lại.', res);
      return { message: String(res.message || ''), warnings: res.warnings ?? [], keys: res.aiKeys ?? null };
    });
  } finally {
    if (mine === epoch) setBusy('');
  }
}

/* ---------- Email báo lịch ---------- */

export interface ScheduleMail {
  auto: boolean;
  subject: string;
  body: string;
}

export interface ScheduleMailReply {
  message: string;
  warnings: string[];
  /** null khi máy chủ đã lưu nhưng không kịp trả mẫu mới. */
  mail: ScheduleMail | null;
}

const normMailText = (text: unknown) => String(text ?? '').replace(/\r\n?/g, '\n').trim();
const parseScheduleMail = (raw: Record<string, any>): ScheduleMail => ({
  auto: raw.auto === true,
  subject: String(raw.subject ?? ''),
  body: String(raw.body ?? ''),
});
const sameScheduleMail = (a: ScheduleMail, b: ScheduleMail) =>
  Boolean(a.auto) === Boolean(b.auto) && normMailText(a.subject) === normMailText(b.subject) && normMailText(a.body) === normMailText(b.body);

/** Mẫu Email báo lịch và công tắc tự gửi trưa Thứ Bảy. Không nằm trong gói R2 nên đọc thẳng từ Google. */
export async function readScheduleMail(): Promise<ScheduleMail> {
  const res = await send('adminGetScheduleMail', {});
  if (!res?.ok || !res.scheduleMail) throw new ScheduleError(res?.error || 'Chưa đọc được mẫu Email báo lịch. Kiểm tra mạng rồi thử lại.', res ?? {});
  return parseScheduleMail(res.scheduleMail);
}

/** Lưu mẫu Email báo lịch kèm bản đang đọc được (from) để máy chủ phát hiện nếu nơi khác vừa sửa (code CHANGED). */
export async function saveScheduleMail(next: ScheduleMail, from: ScheduleMail): Promise<ScheduleMailReply> {
  if (busy) throw new ScheduleError('Đang lưu một thay đổi khác. Vui lòng chờ xong rồi bấm lại.');
  const mine = epoch;
  const payload = {
    auto: next.auto === true,
    subject: next.subject,
    body: next.body,
    from: { auto: from.auto === true, subject: from.subject, body: from.body },
  };
  const key = JSON.stringify(['adminSaveScheduleMail' as ScheduleAction, payload]);
  const doing = 'Đang lưu mẫu Email báo lịch, có thể mất 5 đến 15 giây.';
  const check = async (): Promise<ScheduleMailReply | null> => {
    const current = await readScheduleMail();
    if (!sameScheduleMail(current, next)) return null;
    unsureKey = '';
    return { message: 'Đã kiểm tra lại: mẫu Email báo lịch đã được lưu.', warnings: [], mail: current };
  };
  setBusy(unsureKey === key ? 'Đang kiểm tra xem lần bấm trước đã lưu chưa...' : doing);
  try {
    return await runInLane(async () => {
      if (unsureKey === key) {
        const done = await check();
        if (done) return done;
        setBusy(doing);
      }
      unsureKey = '';
      const res = await send('adminSaveScheduleMail', payload);
      if (!res || res.maybeSaved) {
        unsureKey = key;
        setBusy('Hệ thống trả lời chậm. Đang đọc lại mẫu Email báo lịch để kiểm tra, không gửi lần hai...');
        const done = await check().catch((err) => {
          if (mine !== epoch) throw err;
          return null;
        });
        if (done) return done;
        throw new ScheduleError(UNSURE, { maybeSaved: true });
      }
      if (!res.ok) throw new ScheduleError(res.error || 'Chưa lưu được mẫu Email báo lịch. Vui lòng thử lại.', res);
      return {
        message: String(res.message || 'Đã lưu mẫu Email báo lịch.'),
        warnings: res.warnings ?? [],
        mail: res.scheduleMail ? parseScheduleMail(res.scheduleMail) : null,
      };
    });
  } finally {
    if (mine === epoch) setBusy('');
  }
}

/* ---------- Sửa ngày công ---------- */

export interface AttendanceHistoryItem {
  id: string;
  luc: string;
  nguoi: string;
  truoc: number;
  sau: number;
  chenh: number;
  lyDo: string;
  ngay: string;
}

export interface AttendanceRecord {
  ten: string;
  thang: string;
  cong: number;
  lichSu: AttendanceHistoryItem[];
}

/** Số công hiện tại và lịch sử điều chỉnh của 1 người trong 1 tháng. Không nằm trong gói R2 nên đọc thẳng từ Google. */
export async function readAttendance(name: string, month: string): Promise<AttendanceRecord> {
  const res = await send('adminGetAttendance', { name, month });
  if (!res?.ok || !res.attendance) throw new ScheduleError(res?.error || 'Chưa đọc được số công. Kiểm tra mạng rồi thử lại.', res ?? {});
  const a = res.attendance;
  return {
    ten: String(a.ten ?? name),
    thang: String(a.thang ?? month),
    cong: Number(a.cong) || 0,
    lichSu: Array.isArray(a.lichSu)
      ? a.lichSu.map((x: Record<string, any>) => ({
          id: String(x?.id ?? ''),
          luc: String(x?.luc ?? ''),
          nguoi: String(x?.nguoi ?? ''),
          truoc: Number(x?.truoc) || 0,
          sau: Number(x?.sau) || 0,
          chenh: Number(x?.chenh) || 0,
          lyDo: String(x?.lyDo ?? ''),
          ngay: String(x?.ngay ?? ''),
        }))
      : [],
  };
}

/* ---------- Xếp lịch cả tuần ---------- */

export type WeekTarget = 'next' | 'this';

export interface ScheduleInputs {
  /** headers: cột tên ca rồi 7 ngày. */
  week: { key: string; label: string; headers: string[]; isNext: boolean };
  engine: SchedulerInput;
  /** Bảng đang nằm trên hệ thống, có thể là của tuần khác. */
  onSheet: { key: string; cells: string[][]; empty: boolean };
  /** Dấu vết dữ liệu, 4 phần cách nhau bằng dấu chấm theo thứ tự SEEN_PARTS. Gửi lại nguyên văn khi lưu. */
  seen: string;
  /** Hệ thống sẽ tự xếp lại tuần tới lúc 12:00 Thứ Bảy, đè lên lịch đã lưu. */
  autoRerunSaturday: boolean;
}
export type InputPart = 'schedule' | 'leave' | 'staff' | 'rules';
export const SEEN_PARTS: InputPart[] = ['schedule', 'leave', 'staff', 'rules'];

/** Đăng ký nghỉ, nhân sự, quy tắc và bảng lịch mới nhất, đọc thẳng từ Google. Giữ `busy` để trong lúc đọc không ai sửa. */
export async function readScheduleInputs(target: WeekTarget): Promise<ScheduleInputs> {
  if (busy) throw new ScheduleError('Đang làm một việc khác. Vui lòng chờ xong rồi bấm lại.');
  const mine = epoch;
  setBusy('Đang lấy đăng ký nghỉ, nhân sự và quy tắc mới nhất, có thể mất 10 đến 40 giây.');
  try {
    return await runInLane(async () => {
      const res = await send('adminGetScheduleInputs', { target });
      if (!res?.ok || !res.inputs) throw new ScheduleError(res?.error || 'Chưa lấy được dữ liệu để xếp lịch. Kiểm tra mạng rồi bấm lại.', res ?? {});
      return res.inputs;
    });
  } finally {
    if (mine === epoch) setBusy('');
  }
}

/** Lượt Đa AI gần nhất. Chạy ở máy chủ nên đóng trang vẫn chạy tiếp, kết quả chỉ là đề xuất. */
export interface AiRun {
  status: 'NONE' | 'QUEUED' | 'RUNNING' | 'DONE' | 'FAILED';
  id?: string;
  week?: { key: string; label: string };
  /** Giờ máy chủ, mili giây. */
  now?: number;
  queuedAt?: number;
  finishedAt?: number;
  error?: string;
  result?: CheckedSchedule;
  seen?: string;
  model?: string;
  /** false = máy chủ đã dùng thuật toán thay AI, lý do ở fallbackReason. */
  usedAi?: boolean;
  fallbackReason?: 'AI_BUSY' | 'NO_NOTES' | 'BAD_ANSWER';
  fallbackDetail?: string;
}
export const aiWorking = (run: AiRun | null) => run?.status === 'QUEUED' || run?.status === 'RUNNING';

/** Chỉ đọc, không chiếm `busy`: hỏi thăm lượt AI không được khóa các nút khác. */
export async function readAiRun(): Promise<AiRun> {
  const res = await send('adminGetAiSchedule', {});
  if (!res?.ok || !res.aiRun) throw new ScheduleError(res?.error || 'Chưa hỏi được tình hình Đa AI. Kiểm tra mạng rồi thử lại.', res ?? {});
  return res.aiRun;
}

/** knownId: lượt gần nhất trang đã biết, để khi mất trả lời thì nhận ra lượt mới đã được nhận hay chưa. */
export async function startAiRun(target: WeekTarget, knownId = ''): Promise<{ run: AiRun; message: string }> {
  if (busy) throw new ScheduleError('Đang làm một việc khác. Vui lòng chờ xong rồi bấm lại.');
  const mine = epoch;
  setBusy('Đang giao việc cho Đa AI...');
  try {
    return await runInLane(async () => {
      const res = await send('adminStartAiSchedule', { target });
      if (!res || res.maybeSaved) {
        setBusy('Hệ thống trả lời chậm. Đang hỏi lại xem Đa AI đã nhận việc chưa, không gửi lần hai...');
        const run = await readAiRun().catch((err) => {
          if (mine !== epoch) throw err;
          return null;
        });
        if (run && (aiWorking(run) || (run.id && run.id !== knownId))) return { run, message: 'Đa AI đã nhận việc.' };
        throw new ScheduleError('Hệ thống trả lời quá lâu nên chưa rõ Đa AI đã nhận việc chưa. Chờ khoảng 1 phút rồi bấm lại: nếu đang chạy, hệ thống không chạy thêm lượt nữa.', { maybeSaved: true });
      }
      if (!res.ok || !res.aiRun) throw new ScheduleError(res.error || 'Đa AI chưa nhận được việc. Vui lòng thử lại.', res);
      return { run: res.aiRun, message: String(res.message || '') };
    });
  } finally {
    if (mine === epoch) setBusy('');
  }
}

/* ---------- Đọc bảng lịch ---------- */

/** Mỗi người 1 dòng trong ô ca. */
export const splitLines = (text: string) => text.split(/[\n,;]+/).map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
/** Cùng những người đó, không kể thứ tự. */
export const samePeople = (a: string[], b: string[]) => [...a].sort().join('\n') === [...b].sort().join('\n');
/** Chữ Admin tự gõ. Bỏ những ký tự máy chủ cũng bỏ: dấu < > và dấu = + ở đầu dòng (Google Sheet hiểu là công thức). */
export const typedLines = (text: string) =>
  splitLines(text.replace(/[<>]/g, ' '))
    .map((l) => l.replace(/^[=+\s•*-]+/, ''))
    .filter(Boolean)
    .map((l) => `• ${l}`);

export const SHIFT_NAMES = ['Sáng', 'Trưa', 'Chiều', 'Tối'];
export const DAY_NAMES = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ Nhật'];

/** 'dd/MM/yyyy đến dd/MM/yyyy' lấy từ kyLich hoặc khoaTuan, rỗng khi chưa có lịch. Dùng để so 2 tuần. */
export const weekKey = (text: unknown) => {
  const days = String(text ?? '').match(/\d{2}\/\d{2}\/\d{4}/g) ?? [];
  return days.length >= 2 ? `${days[0]} đến ${days[1]}` : '';
};

export interface LeaveMark {
  /** true = còn chờ duyệt. Đơn đã từ chối không nằm trong danh sách. */
  waiting: boolean;
  /** 21 ca: ngày * 3 + 0 / 1 / 2 = Sáng / Chiều / Tối. */
  shifts: boolean[];
}

/**
 * Ai xin nghỉ trong tuần đang hiện, theo tên trên lịch.
 * Đăng ký hằng tuần chỉ có cho tuần tới; tuần khác chỉ biết những người đã gửi đơn nghỉ xa hoặc nghỉ vượt định mức.
 */
export function leaveOfWeek(data: AdminData, plainName: (name: unknown) => string): Map<string, LeaveMark> {
  const week = weekKey(data.lich?.kyLich);
  const found = new Map<string, LeaveMark>();
  const { danhSach = [], dsDonNghiTruoc = [] } = data.quanLy?.dangKyNghi ?? {};
  const add = (person: Record<string, any>, shifts: boolean[]) => {
    if (person.duyetCode === 'KHONG' || !shifts.some(Boolean)) return;
    const name = plainName(person.tenHienThi);
    if (name) found.set(name, { waiting: person.duyetCode === 'CHO_DUYET', shifts });
  };
  if (!week) return found;
  for (const don of dsDonNghiTruoc) {
    if (weekKey(don.khoaTuan) === week) add(don, [...String(don.bit21 || '')].map((c) => c === '1'));
  }
  if (isNextWeek(data)) for (const person of danhSach) add(person, (person.mangNghi21 ?? []).map(Boolean));
  return found;
}

export const isNextWeek = (data: AdminData) => {
  const week = weekKey(data.lich?.kyLich);
  return Boolean(week) && week === weekKey(data.khungDangKy?.tuanToi?.khoaTuan);
};
/** Vị trí trong 21 ca nghỉ. Ca Trưa không có mục xin nghỉ riêng nên trả -1. */
export const leaveIndex = (shift: number, day: number) => (shift === 1 ? -1 : day * 3 + (shift ? shift - 1 : 0));
