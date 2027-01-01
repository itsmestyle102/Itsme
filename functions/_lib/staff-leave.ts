/**
 * Bản chép phiếu đăng ký nghỉ trên hosting (D1). Google (File 2) vẫn là nơi ghi duy nhất.
 * Mỗi nhân sự 1 dòng mã hóa AES-GCM riêng; dòng 'ALL' chỉ giữ mốc hết hạn chung (mark).
 * Không chắc chắn thì luôn trả null để trang tự hỏi Google như cũ.
 */
import type { D1Database, D1PreparedStatement } from './env';
import { verifyAdminToken } from './admin-auth';
import { applyLeaveJob, listPendingJobs } from './leave-jobs';
import { fromB64, readFreshSnapshot, storeKey, toB64, verifyStaffToken, type StoredStaff } from './staff-auth';

const STAFF_ID_RE = /^NV-[A-Z0-9]{6}$/;
const AT_FUTURE_MS = 5 * 60_000;
const MARK_FUTURE_MS = 15 * 60_000;
const MAX_ITEMS = 200;
const LEAVE_TTL_MS = 6 * 3600_000; // giống LEAVE_COPY_TTL_SEC_ trong 17_staff_leave.gs
const PRUNE_AGE_MS = 2 * 24 * 3600_000;
const VN_OFFSET_MS = 7 * 3600_000;

const enc = new TextEncoder();

export interface LeaveReadResult {
  leave: Record<string, unknown>;
  leaveFrom: 'copy';
  leaveAt: number;
  pending: number;
}

export interface LeaveCallerAuth {
  staff: StoredStaff;
  by: string;
}

/**
 * Kiểm quyền xem/sửa phiếu nghỉ giống requireLeaveOwner_ (file 17):
 * token phải đúng; và là Admin (v2.), hoặc token stv1. của đúng staffId, hoặc staffToken stv1. của đúng staffId.
 */
export async function authorizeLeaveCaller(
  db: D1Database,
  statsKey: string,
  input: Record<string, unknown>,
  requireStaffId = false,
): Promise<LeaveCallerAuth | null> {
  if (typeof input.token !== 'string' || !input.token.trim()) return null;
  if (input.staffId !== undefined && (typeof input.staffId !== 'string' || !STAFF_ID_RE.test(input.staffId))) {
    return null;
  }
  if (requireStaffId && typeof input.staffId !== 'string') return null;

  const snap = await readFreshSnapshot(db, statsKey);
  if (!snap) return null;

  const token = input.token.trim();
  if (token.startsWith('v2.')) {
    if (typeof input.staffId !== 'string') return null;
    if (!(await verifyAdminToken(db, statsKey, token))) return null;
    const target = snap.staff.find((s) => s.profile.staffId === input.staffId);
    if (!target) return null;
    return { staff: target, by: 'admin' };
  }

  if (token.startsWith('stv1.')) {
    const caller = await verifyStaffToken(token, snap);
    if (!caller) return null;
    const targetId = typeof input.staffId === 'string' ? input.staffId : caller.profile.staffId;
    const target = snap.staff.find((s) => s.profile.staffId === targetId);
    if (!target) return null;
    if (caller.profile.staffId === target.profile.staffId) {
      return { staff: target, by: caller.profile.staffId };
    }
    const confirmed = await verifyStaffToken(input.staffToken, snap);
    if (!confirmed || confirmed.profile.staffId !== target.profile.staffId) return null;
    return { staff: target, by: caller.profile.staffId };
  }

  return null;
}

interface LeaveRow {
  k: string;
  at: number;
  mark: number;
  iv: string | null;
  data: string | null;
}

function isPlainObject(v: unknown): v is Record<string, any> {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

/** Giống hệt leaveCopyDay_ (17_staff_leave.gs): giờ VN UTC+7, Thứ 7 từ 12 giờ trưa là khác. */
function leaveCopyDay(ms: number): string {
  const d = new Date(ms + VN_OFFSET_MS);
  const day = d.toISOString().slice(0, 10);
  return d.getUTCDay() === 6 && d.getUTCHours() >= 12 ? `${day} sau hạn` : day;
}

async function ensureLeaveTable(db: D1Database): Promise<void> {
  await db
    .prepare(
      'CREATE TABLE IF NOT EXISTS staff_leave_store (k TEXT PRIMARY KEY, at INTEGER NOT NULL DEFAULT 0, mark INTEGER NOT NULL DEFAULT 0, iv TEXT, data TEXT)',
    )
    .run();
}

/** Nhận dấu hết hạn (marks) và/hoặc bản chép phiếu nghỉ (copies) từ Apps Script (đã kiểm chữ ký). */
export async function acceptLeave(
  db: D1Database,
  statsKey: string,
  body: unknown,
): Promise<{ status: number; applied?: boolean }> {
  if (!isPlainObject(body) || body.kind !== 'leave') return { status: 400 };
  if (body.marks === undefined && body.copies === undefined) return { status: 400 };
  if (body.marks !== undefined && !isPlainObject(body.marks)) return { status: 400 };
  if (body.copies !== undefined && !isPlainObject(body.copies)) return { status: 400 };

  const now = Date.now();
  const markEntries = body.marks ? Object.entries(body.marks) : [];
  const copyEntries = body.copies ? Object.entries(body.copies) : [];
  if (markEntries.length + copyEntries.length > MAX_ITEMS) return { status: 400 };

  const marks: Array<[string, number]> = [];
  for (const [k, raw] of markEntries) {
    if (k !== 'ALL' && !STAFF_ID_RE.test(k)) return { status: 400 };
    if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0 || raw > now + MARK_FUTURE_MS) return { status: 400 };
    marks.push([k, Math.floor(raw)]);
  }

  const copies: Array<{ staffId: string; at: number; owner: string; leave: Record<string, unknown> }> = [];
  for (const [id, item] of copyEntries) {
    if (!STAFF_ID_RE.test(id) || !isPlainObject(item)) return { status: 400 };
    if (typeof item.at !== 'number' || !Number.isFinite(item.at) || item.at <= 0 || item.at > now + AT_FUTURE_MS) return { status: 400 };
    if (typeof item.owner !== 'string' || !item.owner || item.owner.length > 2000) return { status: 400 };
    if (!isPlainObject(item.leave)) return { status: 400 };
    copies.push({ staffId: id, at: Math.floor(item.at), owner: item.owner, leave: item.leave });
  }

  if (!marks.length && !copies.length) return { status: 200, applied: false };

  await ensureLeaveTable(db);
  const stmts: D1PreparedStatement[] = [];

  // Ghi mark trước để không mất dấu hết hạn nếu cùng gói có cả copy
  for (const [k, ms] of marks) {
    stmts.push(
      db
        .prepare(
          'INSERT INTO staff_leave_store (k, mark) VALUES (?1, ?2) ' +
            'ON CONFLICT(k) DO UPDATE SET mark = MAX(staff_leave_store.mark, excluded.mark)',
        )
        .bind(k, ms),
    );
  }

  if (copies.length) {
    const key = await storeKey(statsKey);
    for (const c of copies) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const plain = JSON.stringify({ staffId: c.staffId, owner: c.owner, at: c.at, leave: c.leave });
      const sealed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(plain));
      stmts.push(
        db
          .prepare(
            'INSERT INTO staff_leave_store (k, at, iv, data) VALUES (?1, ?2, ?3, ?4) ' +
              'ON CONFLICT(k) DO UPDATE SET at = excluded.at, iv = excluded.iv, data = excluded.data ' +
              'WHERE excluded.at >= staff_leave_store.at',
          )
          .bind(c.staffId, c.at, toB64(iv), toB64(new Uint8Array(sealed))),
      );
    }
  }

  // Dọn dòng cũ hơn 2 ngày (giữ lại dòng ALL)
  const writeCount = stmts.length;
  stmts.push(db.prepare("DELETE FROM staff_leave_store WHERE k <> 'ALL' AND at < ?1 AND mark < ?1").bind(now - PRUNE_AGE_MS));

  const results = await db.batch(stmts);
  return { status: 200, applied: results.slice(0, writeCount).some((r) => Boolean(r.meta.changes)) };
}

/** Đọc bản chép phiếu nghỉ còn hợp lệ của đúng 1 nhân sự. Mọi lỗi hoặc không chắc đều trả null. */
export async function readLeave(db: D1Database, statsKey: string, staff: StoredStaff): Promise<LeaveReadResult | null> {
  try {
    const staffId = staff?.profile?.staffId;
    const expectedOwner = staff?.leaveOwner;
    if (typeof staffId !== 'string' || !STAFF_ID_RE.test(staffId)) return null;
    if (typeof expectedOwner !== 'string' || !expectedOwner) return null;

    // Đọc việc đang chờ TRƯỚC bản chép: việc vừa xong giữa chừng thì phủ thừa một lần (vô hại), không bao giờ thiếu. Lỗi thì trả null
    const pendingJobs = await listPendingJobs(db, statsKey, staffId);

    const { results } = await db
      .prepare("SELECT k, at, mark, iv, data FROM staff_leave_store WHERE k IN (?1, 'ALL')")
      .bind(staffId)
      .all<LeaveRow>();
    const mine = results.find((r) => r.k === staffId);
    const all = results.find((r) => r.k === 'ALL');
    if (!mine || !mine.iv || !mine.data) return null;

    const maxMark = Math.max(Number(mine.mark) || 0, Number(all?.mark) || 0);
    const now = Date.now();
    const rowAt = Number(mine.at) || 0;
    if (!(rowAt > maxMark) || now - rowAt >= LEAVE_TTL_MS || leaveCopyDay(rowAt) !== leaveCopyDay(now)) return null;

    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromB64(mine.iv) },
      await storeKey(statsKey),
      fromB64(mine.data),
    );
    const box = JSON.parse(new TextDecoder().decode(plain));
    if (!isPlainObject(box)) return null;
    if (box.staffId !== staffId) return null;
    if (typeof box.owner !== 'string' || !box.owner || box.owner !== expectedOwner) return null;
    if (typeof box.at !== 'number' || !Number.isFinite(box.at)) return null;
    if (!(box.at > maxMark) || now - box.at >= LEAVE_TTL_MS || box.at > now + AT_FUTURE_MS) return null;
    if (leaveCopyDay(box.at) !== leaveCopyDay(now)) return null;
    if (!isPlainObject(box.leave)) return null;

    let merged: Record<string, unknown> = box.leave;
    for (const job of pendingJobs) {
      merged = applyLeaveJob(merged, job);
    }

    return { leave: merged, leaveFrom: 'copy', leaveAt: box.at, pending: pendingJobs.length };
  } catch {
    return null;
  }
}
