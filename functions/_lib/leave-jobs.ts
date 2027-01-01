/**
 * Hàng đợi lưu/hủy phiếu đăng ký nghỉ trên hosting (bảng D1 staff_leave_jobs, mã hóa AES-GCM).
 * Trang web cất việc vào đây để trả lời ngay; Apps Script lấy việc lần lượt theo từng nhân sự, ghi vào File 2 rồi báo kết quả lại.
 * Khóa mã hóa dùng chung storeKey(statsKey) như staff_leave_store; không ghi log nội dung phiếu hay lý do nghỉ.
 */
import type { D1Database, D1PreparedStatement } from './env';
import { fromB64, storeKey, toB64 } from './staff-auth';

export type LeaveJobAction = 'staffLeaveSaveWeek' | 'staffLeaveSaveFuture' | 'staffLeaveCancelFuture';

export interface LeaveBase {
  shifts: boolean[];
  note: string;
}

export interface LeaveJobData {
  week?: string;
  shifts?: boolean[];
  note?: string;
  requestId?: string;
  base?: LeaveBase;
}

export interface LeaveJob {
  id: string;
  staffId: string;
  by: string;
  action: LeaveJobAction;
  data: LeaveJobData;
  savedAt: number;
}

export interface FailedLeaveJob {
  id: string;
  action: LeaveJobAction;
  week: string;
  error: string;
  code: string;
  savedAt: number;
}

export interface LeaveJobStatusResult {
  status: 'pending' | 'done' | 'failed';
  result?: Record<string, unknown>;
}

export interface SavedLeaveJobRef {
  id: string;
  savedAt: number;
}

export interface ExistingLeaveJobRef {
  id: string;
  staffId: string;
  savedAt: number;
  status: string;
}

export interface TakeLeaveJobsResult {
  jobs: LeaveJob[];
  busy: boolean;
}

export const LEAVE_SAVE_MAX_CHARS = 6000;
export const LEAVE_RESULT_MAX_CHARS = 100_000;

const STAFF_ID_RE = /^NV-[A-Z0-9]{6}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const WEEK_RE = /^\d{2}\/\d{2}\/\d{4}( đến \d{2}\/\d{2}\/\d{4})?$/;
const NOTE_MAX_CHARS = 300;
const REQUEST_ID_MAX_CHARS = 120;
const MAX_PENDING_PER_STAFF = 5;
const MAX_TAKE_JOBS = 10;
const HOLD_MS = 7 * 60_000;
const RETRY_DELAY_MS = 60_000;
const MAX_RETRY_AGE_MS = 24 * 3600_000;
const DONE_KEEP_MS = 24 * 3600_000;
const FAILED_KEEP_MS = 7 * 24 * 3600_000;
const VN_OFFSET_MS = 7 * 3600_000;
const EXPIRED_RETRY_ERROR = 'Chưa đưa được đăng ký này vào lịch sau 24 giờ. Vui lòng đăng ký lại.';

const enc = new TextEncoder();
const dec = new TextDecoder();

function isPlainObject(v: unknown): v is Record<string, any> {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

function isNoSuchTableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /no such table:\s*staff_leave_jobs/i.test(msg);
}

export function isStaffId(v: unknown): v is string {
  return typeof v === 'string' && STAFF_ID_RE.test(v);
}

export function isUuid(v: unknown): v is string {
  return typeof v === 'string' && UUID_RE.test(v);
}

export function isShiftList(v: unknown): v is boolean[] {
  return Array.isArray(v) && v.length === 21 && v.every((x) => typeof x === 'boolean');
}

export function isLeaveJobAction(v: unknown): v is LeaveJobAction {
  return v === 'staffLeaveSaveWeek' || v === 'staffLeaveSaveFuture' || v === 'staffLeaveCancelFuture';
}

/** Không nhận lưu nhanh trong 15 phút trước 0h mỗi ngày và Thứ 7 từ 11:45 đến 12:00 (giờ VN). */
export function isInSaveBlackout(nowMs = Date.now()): boolean {
  const vn = new Date(nowMs + VN_OFFSET_MS);
  const dow = vn.getUTCDay();
  const h = vn.getUTCHours();
  const m = vn.getUTCMinutes();
  const s = vn.getUTCSeconds();
  if (h === 23 && m >= 45) return true;
  if (dow === 6 && ((h === 11 && m >= 45) || (h === 12 && m === 0 && s === 0))) return true;
  return false;
}

/** Kiểm và làm sạch dữ liệu gửi lên. Chuỗi mở đầu bằng = + - @ giữ nguyên (Apps Script tự xử lý). */
export function cleanLeaveJobData(action: LeaveJobAction, raw: unknown): LeaveJobData | null {
  if (!isPlainObject(raw)) return null;

  let base: LeaveBase | undefined;
  if (raw.base !== undefined && raw.base !== null) {
    if (!isPlainObject(raw.base) || !isShiftList(raw.base.shifts)) return null;
    if (raw.base.note !== undefined && raw.base.note !== null && typeof raw.base.note !== 'string') return null;
    base = {
      shifts: [...raw.base.shifts],
      note: String(raw.base.note ?? '').trim(),
    };
  }

  if (action === 'staffLeaveCancelFuture') {
    if (typeof raw.requestId !== 'string') return null;
    const requestId = raw.requestId.trim();
    if (!requestId || requestId.length > REQUEST_ID_MAX_CHARS) return null;
    let week: string | undefined;
    if (raw.week !== undefined && raw.week !== null && raw.week !== '') {
      if (typeof raw.week !== 'string') return null;
      const w = raw.week.trim();
      if (!WEEK_RE.test(w)) return null;
      week = w;
    }
    return {
      requestId,
      ...(week ? { week } : {}),
      ...(base ? { base } : {}),
    };
  }

  if (!isShiftList(raw.shifts)) return null;
  if (typeof raw.week !== 'string') return null;
  const week = raw.week.trim();
  if (!WEEK_RE.test(week)) return null;
  if (raw.note !== undefined && raw.note !== null && typeof raw.note !== 'string') return null;
  const note = String(raw.note ?? '').trim();
  if (note.length > NOTE_MAX_CHARS) return null;

  return {
    week,
    shifts: [...raw.shifts],
    note,
    ...(base ? { base } : {}),
  };
}

function sameShiftsAndNote(base: LeaveBase, curShifts: unknown, curNote: unknown): boolean {
  const shifts = Array.isArray(curShifts) && curShifts.length === 21 ? curShifts : Array(21).fill(false);
  for (let i = 0; i < 21; i++) {
    if (Boolean(shifts[i]) !== base.shifts[i]) return false;
  }
  return String(curNote ?? '').trim() === base.note;
}

/** So base với nội dung đang có hiệu lực (bản chép + việc đang chờ), giống kiemTraBanGoc_. */
export function matchesLeaveBase(
  effectiveLeave: Record<string, any>,
  action: LeaveJobAction,
  data: LeaveJobData,
): boolean {
  if (!isPlainObject(effectiveLeave)) return true;

  if (action === 'staffLeaveSaveWeek') {
    const activeWeek = isPlainObject(effectiveLeave.kyDangKy) ? effectiveLeave.kyDangKy.khoaTuan : undefined;
    if (typeof activeWeek === 'string' && activeWeek && activeWeek !== data.week) return false;
    if (!data.base) return true;
    const cur = isPlainObject(effectiveLeave.dangKyHienTai) ? effectiveLeave.dangKyHienTai : {};
    return sameShiftsAndNote(data.base, cur.mangNghi21, cur.ghiChuNguyenVong);
  }

  const list = Array.isArray(effectiveLeave.dsDangKyTuongLai) ? effectiveLeave.dsDangKyTuongLai : [];

  if (action === 'staffLeaveSaveFuture') {
    if (!data.base) return true;
    const order = list.find((d) => isPlainObject(d) && d.khoaTuan === data.week);
    return sameShiftsAndNote(data.base, order?.mangNghi21, order?.lyDo);
  }

  // staffLeaveCancelFuture: đơn không còn trong danh sách thì trả false để trang hỏi Google
  const order = list.find((d) => isPlainObject(d) && d.id === data.requestId);
  if (!order) return false;
  if (!data.base) return true;
  return sameShiftsAndNote(data.base, order.mangNghi21, order.lyDo);
}

/** Hàm thuần: phủ 1 việc đang chờ lên phiếu nghỉ, không sửa đối tượng đầu vào. */
export function applyLeaveJob(leave: Record<string, any>, job: LeaveJob): Record<string, any> {
  if (!isPlainObject(leave)) return leave;

  if (job.action === 'staffLeaveSaveWeek') {
    const activeWeek = isPlainObject(leave.kyDangKy) ? leave.kyDangKy.khoaTuan : undefined;
    if (activeWeek !== job.data.week || !isShiftList(job.data.shifts)) return { ...leave };
    const prev = isPlainObject(leave.dangKyHienTai) ? leave.dangKyHienTai : {};
    return {
      ...leave,
      dangKyHienTai: {
        ...prev,
        mangNghi21: [...job.data.shifts],
        ghiChuNguyenVong: String(job.data.note ?? ''),
        dauXHetHan: false,
      },
    };
  }

  if (job.action === 'staffLeaveSaveFuture') {
    const week = job.data.week;
    if (typeof week !== 'string' || !isShiftList(job.data.shifts)) return { ...leave };
    const prevList = Array.isArray(leave.dsDangKyTuongLai) ? leave.dsDangKyTuongLai : [];
    const nextList = prevList.slice();
    const idx = nextList.findIndex((d) => isPlainObject(d) && d.khoaTuan === week);
    if (idx >= 0) {
      const nextItem: Record<string, any> = {
        ...(nextList[idx] as Record<string, any>),
        khoaTuan: week,
        mangNghi21: [...job.data.shifts],
        lyDo: String(job.data.note ?? ''),
        dangGui: true,
      };
      delete nextItem.tomTatCa;
      delete nextItem.soNgayText;
      delete nextItem.duyetCode;
      delete nextItem.duyetNhan;
      delete nextItem.ghiChuQL;
      delete nextItem.uuTienCao;
      nextList[idx] = nextItem;
    } else {
      const weeks = Array.isArray(leave.dsTuanTuongLai) ? leave.dsTuanTuongLai : [];
      const foundWeek = weeks.find((w) => isPlainObject(w) && w.khoaTuan === week);
      const rawOffset = Number(foundWeek?.offsetTuan);
      const offsetTuan = Number.isFinite(rawOffset) && rawOffset > 0 ? rawOffset : 2;
      nextList.push({
        id: '',
        khoaTuan: week,
        offsetTuan,
        mangNghi21: [...job.data.shifts],
        lyDo: String(job.data.note ?? ''),
        dangGui: true,
      });
    }
    return { ...leave, dsDangKyTuongLai: nextList };
  }

  if (job.action === 'staffLeaveCancelFuture') {
    const reqId = job.data.requestId;
    if (typeof reqId !== 'string' || !reqId) return { ...leave };
    const prevList = Array.isArray(leave.dsDangKyTuongLai) ? leave.dsDangKyTuongLai : [];
    const nextList = prevList.filter((d) => !(isPlainObject(d) && d.id === reqId));
    return { ...leave, dsDangKyTuongLai: nextList };
  }

  return { ...leave };
}

/* ---------- Bảng D1 & mã hóa ---------- */

async function sealJson(key: CryptoKey, value: unknown): Promise<{ iv: string; data: string }> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const sealed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(value)));
  return { iv: toB64(iv), data: toB64(new Uint8Array(sealed)) };
}

async function openJson<T>(key: CryptoKey, iv: string, data: string): Promise<T> {
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(iv) }, key, fromB64(data));
  return JSON.parse(dec.decode(plain)) as T;
}

export async function ensureLeaveJobsTable(db: D1Database): Promise<void> {
  await db.batch([
    db.prepare(
      "CREATE TABLE IF NOT EXISTS staff_leave_jobs (id TEXT PRIMARY KEY, staff_id TEXT NOT NULL, saved INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending', hold INTEGER NOT NULL DEFAULT 0, seen INTEGER NOT NULL DEFAULT 0, iv TEXT NOT NULL, data TEXT NOT NULL, riv TEXT, result TEXT)",
    ),
    db.prepare('CREATE INDEX IF NOT EXISTS idx_staff_leave_jobs_staff_status ON staff_leave_jobs (staff_id, status, saved)'),
    db.prepare('CREATE INDEX IF NOT EXISTS idx_staff_leave_jobs_status_saved ON staff_leave_jobs (status, saved)'),
  ]);
}

function pruneStmt(db: D1Database, now: number): D1PreparedStatement {
  return db
    .prepare("DELETE FROM staff_leave_jobs WHERE (status = 'done' AND saved < ?1) OR (status = 'failed' AND saved < ?2)")
    .bind(now - DONE_KEEP_MS, now - FAILED_KEEP_MS);
}

interface JobDataRow {
  id: string;
  staff_id: string;
  saved: number;
  iv: string;
  data: string;
}

async function decodeJobRow(key: CryptoKey, row: JobDataRow): Promise<LeaveJob> {
  const parsed = await openJson<Record<string, any>>(key, row.iv, row.data);
  if (
    !isPlainObject(parsed) ||
    parsed.id !== row.id ||
    parsed.staffId !== row.staff_id ||
    typeof parsed.by !== 'string' ||
    !isLeaveJobAction(parsed.action) ||
    !isPlainObject(parsed.data)
  ) {
    throw new Error('Dữ liệu việc nghỉ không hợp lệ');
  }
  return {
    id: row.id,
    staffId: row.staff_id,
    by: parsed.by,
    action: parsed.action,
    data: parsed.data as LeaveJobData,
    savedAt: Number(row.saved),
  };
}

/** Tìm việc đã có theo id (phục vụ gửi lại cùng id không tạo việc thứ hai). */
export async function findExistingJob(db: D1Database, id: string): Promise<ExistingLeaveJobRef | null> {
  try {
    const row = await db
      .prepare('SELECT id, staff_id, saved, status FROM staff_leave_jobs WHERE id = ?1')
      .bind(id)
      .first<{ id: string; staff_id: string; saved: number; status: string }>();
    if (!row) return null;
    return { id: row.id, staffId: row.staff_id, savedAt: Number(row.saved), status: row.status };
  } catch (err) {
    if (isNoSuchTableError(err)) return null;
    throw err;
  }
}

/**
 * Cất 1 việc mới trong đúng 1 câu lệnh SQL kiểm điều kiện tối đa 5 việc đang chờ và giữ savedAt tăng chặt theo từng người.
 * Gửi lại cùng id + cùng người trả lại savedAt cũ; quá 5 việc hoặc trùng id của người khác trả null.
 */
export async function saveLeaveJob(
  db: D1Database,
  statsKey: string,
  job: Omit<LeaveJob, 'savedAt'>,
): Promise<SavedLeaveJobRef | null> {
  await ensureLeaveJobsTable(db);
  const existing = await findExistingJob(db, job.id);
  if (existing) {
    return existing.staffId === job.staffId ? { id: existing.id, savedAt: existing.savedAt } : null;
  }

  const now = Date.now();
  const key = await storeKey(statsKey);
  const sealed = await sealJson(key, {
    id: job.id,
    staffId: job.staffId,
    by: job.by,
    action: job.action,
    data: job.data,
  });

  const inserted = await db
    .prepare(
      "INSERT OR IGNORE INTO staff_leave_jobs (id, staff_id, saved, status, hold, seen, iv, data) " +
        "SELECT ?1, ?2, MAX(?3, COALESCE((SELECT MAX(saved) + 1 FROM staff_leave_jobs WHERE staff_id = ?2), ?3)), 'pending', 0, 0, ?4, ?5 " +
        "FROM (SELECT 1) " +
        "WHERE (SELECT COUNT(*) FROM staff_leave_jobs WHERE staff_id = ?2 AND status = 'pending') < ?6 " +
        'RETURNING id, saved',
    )
    .bind(job.id, job.staffId, now, sealed.iv, sealed.data, MAX_PENDING_PER_STAFF)
    .first<{ id: string; saved: number }>();

  if (inserted) {
    return { id: inserted.id, savedAt: Number(inserted.saved) };
  }

  // Hai lượt gửi trùng id cùng lúc: lượt sau không chèn được nhưng cùng người thì vẫn trả như cũ
  const after = await findExistingJob(db, job.id);
  if (after && after.staffId === job.staffId) {
    return { id: after.id, savedAt: after.savedAt };
  }
  return null;
}

/** Danh sách việc đang chờ của 1 nhân sự theo thứ tự saved tăng dần. Chưa có bảng -> []; lỗi thật -> ném lỗi. */
export async function listPendingJobs(db: D1Database, statsKey: string, staffId: string): Promise<LeaveJob[]> {
  let rows: JobDataRow[];
  try {
    const res = await db
      .prepare("SELECT id, staff_id, saved, iv, data FROM staff_leave_jobs WHERE staff_id = ?1 AND status = 'pending' ORDER BY saved ASC")
      .bind(staffId)
      .all<JobDataRow>();
    rows = res.results || [];
  } catch (err) {
    if (isNoSuchTableError(err)) return [];
    throw err;
  }
  if (!rows.length) return [];
  const key = await storeKey(statsKey);
  const out: LeaveJob[] = [];
  for (const row of rows) {
    out.push(await decodeJobRow(key, row));
  }
  return out;
}

/** Đếm số việc đang chờ của 1 nhân sự. Chưa có bảng -> 0. */
export async function countPendingJobs(db: D1Database, staffId: string): Promise<number> {
  try {
    const row = await db
      .prepare("SELECT COUNT(*) AS n FROM staff_leave_jobs WHERE staff_id = ?1 AND status = 'pending'")
      .bind(staffId)
      .first<{ n: number }>();
    return Number(row?.n) || 0;
  } catch (err) {
    if (isNoSuchTableError(err)) return 0;
    throw err;
  }
}

/** Danh sách việc hỏng chưa xem trong 7 ngày của 1 nhân sự. Chưa có bảng -> []. */
export async function listFailedJobs(db: D1Database, statsKey: string, staffId: string): Promise<FailedLeaveJob[]> {
  interface FailedRow extends JobDataRow {
    riv: string | null;
    result: string | null;
  }
  let rows: FailedRow[];
  try {
    const cutoff = Date.now() - FAILED_KEEP_MS;
    const res = await db
      .prepare(
        "SELECT id, staff_id, saved, iv, data, riv, result FROM staff_leave_jobs " +
          "WHERE staff_id = ?1 AND status = 'failed' AND seen = 0 AND saved >= ?2 ORDER BY saved ASC",
      )
      .bind(staffId, cutoff)
      .all<FailedRow>();
    rows = res.results || [];
  } catch (err) {
    if (isNoSuchTableError(err)) return [];
    throw err;
  }
  if (!rows.length) return [];
  const key = await storeKey(statsKey);
  const out: FailedLeaveJob[] = [];
  for (const row of rows) {
    try {
      const job = await decodeJobRow(key, row);
      let resObj: Record<string, any> = {};
      if (row.riv && row.result) {
        const opened = await openJson<unknown>(key, row.riv, row.result);
        if (isPlainObject(opened)) resObj = opened;
      }
      out.push({
        id: job.id,
        action: job.action,
        week: typeof job.data.week === 'string' ? job.data.week : '',
        error: typeof resObj.error === 'string' ? resObj.error : '',
        code: typeof resObj.code === 'string' ? resObj.code : '',
        savedAt: job.savedAt,
      });
    } catch {
      // Bỏ qua dòng không giải mã được (ví dụ sau khi đổi khóa)
    }
  }
  return out;
}

/** Xem trạng thái và kết quả (nếu xong/hỏng) của đúng 1 việc thuộc đúng staffId. */
export async function getJobStatus(
  db: D1Database,
  statsKey: string,
  staffId: string,
  id: string,
): Promise<LeaveJobStatusResult | null> {
  try {
    const row = await db
      .prepare('SELECT status, riv, result FROM staff_leave_jobs WHERE id = ?1 AND staff_id = ?2')
      .bind(id, staffId)
      .first<{ status: string; riv: string | null; result: string | null }>();
    if (!row) return null;
    if (row.status !== 'pending' && row.status !== 'done' && row.status !== 'failed') return null;
    if (row.status === 'pending') return { status: 'pending' };
    if (row.riv && row.result) {
      const key = await storeKey(statsKey);
      const opened = await openJson<unknown>(key, row.riv, row.result);
      if (isPlainObject(opened)) return { status: row.status, result: opened };
    }
    return { status: row.status };
  } catch (err) {
    if (isNoSuchTableError(err)) return null;
    throw err;
  }
}

/** Đánh dấu đã hiện thông báo cho 1 việc hỏng của đúng staffId. */
export async function markJobSeen(db: D1Database, staffId: string, id: string): Promise<void> {
  try {
    await db
      .prepare("UPDATE staff_leave_jobs SET seen = 1 WHERE id = ?1 AND staff_id = ?2 AND status = 'failed'")
      .bind(id, staffId)
      .run();
  } catch (err) {
    if (isNoSuchTableError(err)) return;
    throw err;
  }
}

/**
 * Apps Script lấy việc cần xử lý: mỗi người tối đa 1 việc cũ nhất chưa có ai giữ, giữ chỗ 7 phút trong đúng 1 câu UPDATE.
 * busy = true khi còn việc đang chờ (của staffId nếu có) mà lượt khác đang giữ chỗ.
 */
export async function takeLeaveJobs(
  db: D1Database,
  statsKey: string,
  staffId?: string,
): Promise<TakeLeaveJobsResult> {
  const now = Date.now();
  const holdUntil = now + HOLD_MS;
  let takenRows: JobDataRow[];
  try {
    const stmt = staffId
      ? db
          .prepare(
            "UPDATE staff_leave_jobs SET hold = ?1 " +
              "WHERE id IN (" +
              "  SELECT j.id FROM staff_leave_jobs j " +
              "  WHERE j.staff_id = ?2 AND j.status = 'pending' AND j.hold <= ?3 " +
              "    AND NOT EXISTS (" +
              "      SELECT 1 FROM staff_leave_jobs s " +
              "      WHERE s.staff_id = j.staff_id AND s.status = 'pending' " +
              "        AND (s.saved < j.saved OR (s.saved = j.saved AND s.id < j.id))" +
              "    ) " +
              "  ORDER BY j.saved ASC LIMIT 1" +
              ") AND status = 'pending' AND hold <= ?3 " +
              'RETURNING id, staff_id, saved, iv, data',
          )
          .bind(holdUntil, staffId, now)
      : db
          .prepare(
            "UPDATE staff_leave_jobs SET hold = ?1 " +
              "WHERE id IN (" +
              "  SELECT j.id FROM staff_leave_jobs j " +
              "  WHERE j.status = 'pending' AND j.hold <= ?2 " +
              "    AND NOT EXISTS (" +
              "      SELECT 1 FROM staff_leave_jobs s " +
              "      WHERE s.staff_id = j.staff_id AND s.status = 'pending' " +
              "        AND (s.saved < j.saved OR (s.saved = j.saved AND s.id < j.id))" +
              "    ) " +
              "  ORDER BY j.saved ASC LIMIT ?3" +
              ") AND status = 'pending' AND hold <= ?2 " +
              'RETURNING id, staff_id, saved, iv, data',
          )
          .bind(holdUntil, now, MAX_TAKE_JOBS);

    const res = await stmt.all<JobDataRow>();
    takenRows = res.results || [];
  } catch (err) {
    if (isNoSuchTableError(err)) return { jobs: [], busy: false };
    throw err;
  }

  // Kiểm xem còn việc đang chờ nào mà lượt khác đang giữ chỗ hay không
  const takenIds = takenRows.map((r) => r.id);
  const busyBinds: unknown[] = [now];
  let busySql = "SELECT 1 AS hit FROM staff_leave_jobs WHERE status = 'pending' AND hold > ?1";
  if (staffId) {
    busyBinds.push(staffId);
    busySql += ` AND staff_id = ?${busyBinds.length}`;
  }
  if (takenIds.length) {
    const ph = takenIds.map((id) => {
      busyBinds.push(id);
      return `?${busyBinds.length}`;
    });
    busySql += ` AND id NOT IN (${ph.join(', ')})`;
  }
  busySql += ' LIMIT 1';
  const busyRow = await db.prepare(busySql).bind(...busyBinds).first<{ hit: number }>();
  const busy = Boolean(busyRow?.hit);

  if (!takenRows.length) return { jobs: [], busy };

  const key = await storeKey(statsKey);
  const jobs: LeaveJob[] = [];
  for (const row of takenRows) {
    try {
      jobs.push(await decodeJobRow(key, row));
    } catch {
      // Không giải mã được (đổi khóa): cho hỏng luôn, không để chặn mọi lần lưu sau của người này
      await db.prepare("UPDATE staff_leave_jobs SET status = 'failed', hold = 0 WHERE id = ?1").bind(row.id).run();
    }
  }
  jobs.sort((a, b) => a.savedAt - b.savedAt);
  return { jobs, busy };
}

/**
 * Apps Script báo kết quả 1 việc: done | failed | retry.
 * retry trả về hàng chờ 60 giây sau mới lấy lại; quá 24 giờ kể từ lúc cất thì đổi thành failed.
 * Đồng thời dọn việc done quá 1 ngày và failed quá 7 ngày.
 */
export async function finishLeaveJob(
  db: D1Database,
  statsKey: string,
  id: string,
  status: 'done' | 'failed' | 'retry',
  result: Record<string, unknown> | null,
): Promise<void> {
  let row: { id: string; saved: number; status: string } | null;
  try {
    row = await db
      .prepare('SELECT id, saved, status FROM staff_leave_jobs WHERE id = ?1')
      .bind(id)
      .first<{ id: string; saved: number; status: string }>();
  } catch (err) {
    if (isNoSuchTableError(err)) return;
    throw err;
  }

  const now = Date.now();
  const stmts: D1PreparedStatement[] = [];

  if (row && row.status === 'pending') {
    if (status === 'retry' && now - Number(row.saved) < MAX_RETRY_AGE_MS) {
      stmts.push(
        db
          .prepare("UPDATE staff_leave_jobs SET hold = ?2 WHERE id = ?1 AND status = 'pending'")
          .bind(id, now + RETRY_DELAY_MS),
      );
    } else {
      const finalStatus: 'done' | 'failed' = status === 'retry' ? 'failed' : status;
      const payload = status === 'retry' ? { error: EXPIRED_RETRY_ERROR } : (result ?? {});
      const key = await storeKey(statsKey);
      const sealed = await sealJson(key, payload);
      stmts.push(
        db
          .prepare(
            "UPDATE staff_leave_jobs SET status = ?2, hold = 0, seen = 0, riv = ?3, result = ?4 WHERE id = ?1 AND status = 'pending'",
          )
          .bind(id, finalStatus, sealed.iv, sealed.data),
      );
    }
  }

  stmts.push(pruneStmt(db, now));
  await db.batch(stmts);
}
