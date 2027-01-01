/**
 * Đăng nhập nhân sự ngay trên hosting. Google Sheet vẫn là nơi gốc: Google-Apps-Script/28_hosting_auth.gs đẩy bản chép sang.
 * D1 chỉ giữ 1 khối đã mã hóa (khóa suy ra từ bí mật STATS_KEY). Đăng nhập Admin nằm riêng ở admin-auth.ts.
 * Mọi trường hợp không chắc chắn đều trả { ok: false }: trang tự hỏi Google như cũ, nên ở đây không lộ gì về tên hay mật khẩu.
 * Cách băm và token phải giống hệt file 14 (hashStaffPassword_, createSignedStaffToken_, findActiveStaff_).
 */
import type { D1Database } from './env';
import { acceptAdmin, adminStatus } from './admin-auth';
import { acceptAdminState, acceptQlWorkspace } from './admin-state';
import { countPendingJobs, listFailedJobs } from './leave-jobs';
import { acceptLeave, readLeave } from './staff-leave';

const SESSION_TTL_SEC = 43200; // bằng QL_SESSION_TTL_SEC trong 00_config.gs
const STALE_AFTER_MS = 3 * 3600_000; // Google đẩy ít nhất mỗi giờ: cũ hơn 3 giờ thì không tin nữa
const PUSH_SKEW_MS = 5 * 60_000;
const PUSH_MAX_CHARS = 1_100_000; // gói số liệu /admin (admin-state.ts) là lớn nhất
const WINDOW_MS = 10 * 60_000;
/** Chỉ là đường tắt: hết lượt thì Google tự đếm tiếp (khóa sau 6 lần sai). */
const MAX_PER_PERSON = 4;
const MAX_PER_IP = 30;

export interface StoredStaff {
  nameKeys: string[];
  pwHash: string;
  profile: Record<string, any> & { staffId: string };
  leaveOwner?: string;
}

export interface StaffSnapshot {
  at: number;
  pepper: string;
  qlReadKey: string;
  reportReadKey: string;
  staff: StoredStaff[];
}

const enc = new TextEncoder();
const hex = (buf: ArrayBuffer) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
export const toB64 = (bytes: Uint8Array) => {
  let out = '';
  for (let i = 0; i < bytes.length; i += 8192) out += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(out);
};
export const fromB64 = (text: string) => {
  const raw = atob(text);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
};

async function hmacRaw(secret: string, text: string): Promise<ArrayBuffer> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return crypto.subtle.sign('HMAC', key, enc.encode(text));
}
export const hmacHex = async (secret: string, text: string) => hex(await hmacRaw(secret, text));
export const sha256Hex = async (text: string) => hex(await crypto.subtle.digest('SHA-256', enc.encode(text)));

export function sameText(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

/* ---------- Kho ---------- */

export async function ensureTables(db: D1Database): Promise<void> {
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS staff_auth_store (id INTEGER PRIMARY KEY, at INTEGER NOT NULL, saved INTEGER NOT NULL, iv TEXT NOT NULL, data TEXT NOT NULL)'),
    db.prepare('CREATE TABLE IF NOT EXISTS staff_auth_fails (k TEXT PRIMARY KEY, n INTEGER NOT NULL, until INTEGER NOT NULL)'),
  ]);
}

export async function storeKey(statsKey: string): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', await hmacRaw(statsKey, 'itsme-staff-store-v1'), 'AES-GCM', false, ['encrypt', 'decrypt']);
}

export async function readFreshSnapshot(db: D1Database, statsKey: string): Promise<StaffSnapshot | null> {
  const snap = await readSnapshot(db, statsKey);
  return snap && Date.now() - snap.saved < STALE_AFTER_MS ? snap.data : null;
}

export function staffBadge(staff: StoredStaff) {
  const p = staff.profile;
  return { staffId: p.staffId, tenHienThi: p.tenHienThi, viTri: p.viTri, quyen: p.quyen, quyenWeb: p.quyenWeb };
}

async function readSnapshot(db: D1Database, statsKey: string): Promise<{ saved: number; data: StaffSnapshot } | null> {
  try {
    const row = await db.prepare('SELECT saved, iv, data FROM staff_auth_store WHERE id = 1').first<{ saved: number; iv: string; data: string }>();
    if (!row) return null;
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(row.iv) }, await storeKey(statsKey), fromB64(row.data));
    return { saved: Number(row.saved), data: JSON.parse(new TextDecoder().decode(plain)) };
  } catch {
    return null; // Chưa có lượt đẩy nào, hoặc khóa đã đổi: lượt đẩy sau tự sửa
  }
}

export async function statusOf(db: D1Database, statsKey: string): Promise<{ ready: boolean; fresh: boolean; adminReady: boolean; adminFresh: boolean }> {
  const snap = await readSnapshot(db, statsKey);
  return { ready: Boolean(snap), fresh: Boolean(snap && Date.now() - snap.saved < STALE_AFTER_MS), ...(await adminStatus(db, statsKey)) };
}

function isSnapshot(v: any): v is StaffSnapshot {
  return (
    Number.isFinite(v?.at) &&
    typeof v.pepper === 'string' && v.pepper.length >= 32 &&
    typeof v.qlReadKey === 'string' && typeof v.reportReadKey === 'string' &&
    Array.isArray(v.staff) &&
    v.staff.every(
      (s: any) =>
        Array.isArray(s?.nameKeys) &&
        typeof s.pwHash === 'string' &&
        typeof s.profile?.staffId === 'string' &&
        (s.leaveOwner === undefined || typeof s.leaveOwner === 'string'),
    )
  );
}

/** Kiểm chữ ký yêu cầu từ Apps Script: HMAC(khóa suy từ STATS_KEY, ts + "." + nội dung). */
export async function verifyPushSignature(
  statsKey: string,
  ts: string,
  sig: string,
  body: string,
  maxChars = PUSH_MAX_CHARS,
): Promise<boolean> {
  if (!statsKey || !sig || !/^\d{13}$/.test(ts) || Math.abs(Date.now() - Number(ts)) > PUSH_SKEW_MS || body.length > maxChars) {
    return false;
  }
  const key = await hmacHex(statsKey, 'itsme-staff-auth-v1');
  return sameText(sig, await hmacHex(key, `${ts}.${body}`));
}

/** Nhận bản chép từ Apps Script. Chữ ký = HMAC(khóa suy từ STATS_KEY, ts + "." + nội dung). */
export async function acceptPush(db: D1Database, statsKey: string, ts: string, sig: string, body: string): Promise<{ status: number; applied?: boolean }> {
  if (!(await verifyPushSignature(statsKey, ts, sig, body))) return { status: 401 };
  const now = Date.now();

  let snap: any;
  try {
    snap = JSON.parse(body);
  } catch {
    return { status: 400 };
  }
  if (snap && typeof snap === 'object' && !Array.isArray(snap) && snap.kind === 'leave') {
    return acceptLeave(db, statsKey, snap);
  }
  if (snap && typeof snap === 'object' && !Array.isArray(snap) && snap.kind === 'admin') {
    return acceptAdmin(db, statsKey, snap);
  }
  if (snap && typeof snap === 'object' && !Array.isArray(snap) && snap.kind === 'adminState') {
    return acceptAdminState(db, statsKey, snap);
  }
  if (snap && typeof snap === 'object' && !Array.isArray(snap) && snap.kind === 'qlWorkspace') {
    return acceptQlWorkspace(db, statsKey, snap);
  }
  if (!isSnapshot(snap) || snap.at > now + PUSH_SKEW_MS) return { status: 400 };

  await ensureTables(db);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const sealed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await storeKey(statsKey), enc.encode(body));
  // Bản chụp cũ tới trễ thì bỏ, trừ khi bản đang cất không đọc được nữa (đổi STATS_KEY)
  const readable = await readSnapshot(db, statsKey);
  const res = await db
    .prepare(
      'INSERT INTO staff_auth_store (id, at, saved, iv, data) VALUES (1, ?1, ?2, ?3, ?4) ' +
        'ON CONFLICT(id) DO UPDATE SET at = ?1, saved = ?2, iv = ?3, data = ?4 WHERE ?1 >= staff_auth_store.at OR ?5 = 1',
    )
    .bind(snap.at, now, toB64(iv), toB64(new Uint8Array(sealed)), readable ? 0 : 1)
    .run();
  return { status: 200, applied: Boolean(res.meta.changes) };
}

/* ---------- Tìm người (giống findActiveStaff_) ---------- */

function nameKey(raw: unknown): string {
  return String(raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim()
    .replace(/\s+/g, ' ');
}

function phoneKey(raw: unknown): string {
  let d = String(raw || '').replace(/\D/g, '');
  if (d.startsWith('84') && d.length >= 10 && d.length <= 12) d = `0${d.slice(2)}`;
  return d.length === 9 && d[0] !== '0' ? `0${d}` : d;
}

export function findStaff(list: StoredStaff[], identifier: unknown): StoredStaff[] {
  const raw = String(identifier || '').trim();
  if (!raw) return [];
  if (/^NV-[A-Z0-9]{6}$/i.test(raw)) return list.filter((s) => s.profile.staffId === raw.toUpperCase());
  if (raw.includes('@')) return list.filter((s) => String(s.profile.email || '').toLowerCase() === raw.toLowerCase());
  if (/^[\d\s.+()-]{8,}$/.test(raw)) {
    const phone = phoneKey(raw);
    return list.filter((s) => s.profile.phone && s.profile.phone === phone);
  }
  const name = nameKey(raw);
  return list.filter((s) => s.nameKeys.includes(name));
}

/* ---------- Kiểm mật khẩu ---------- */

export async function matchesHash(password: string, stored: string, pepper: string): Promise<boolean> {
  const parts = String(stored || '').split('$');
  if (parts.length !== 3 || parts[0] !== 's1') return false;
  const salt = parts[1]!;
  const digest = await sha256Hex(salt + password);
  return sameText(`s1$${salt}$${await hmacHex(pepper, `PW|${salt}|${digest}`)}`, stored);
}

export async function signToken(staffId: string, pwHash: string, pepper: string): Promise<string> {
  const nonce = hex(crypto.getRandomValues(new Uint8Array(8)).buffer);
  const body = `${staffId}.${Date.now() + SESSION_TTL_SEC * 1000}.${nonce}`;
  return `stv1.${body}.${await hmacHex(pepper, `TK|${body}|${pwHash}`)}`;
}

/** Kiểm token nhân sự (stv1.) theo bản chụp đang có. Trả StoredStaff hoặc null. */
export async function verifyStaffToken(token: unknown, snap: StaffSnapshot): Promise<StoredStaff | null> {
  if (typeof token !== 'string') return null;
  const parts = token.trim().split('.');
  if (parts.length !== 5 || parts[0] !== 'stv1') return null;
  const [, id, expStr, nonce, sig] = parts;
  if (!id || !nonce || !sig || !/^\d+$/.test(expStr!)) return null;
  if (Number(expStr) <= Date.now()) return null;
  const staff = snap.staff.find((s) => s.profile.staffId === id);
  if (!staff || !staff.pwHash) return null;
  const expected = await hmacHex(snap.pepper, `TK|${id}.${expStr}.${nonce}|${staff.pwHash}`);
  return sameText(sig, expected) ? staff : null;
}

/** Đếm trước khi kiểm, nên gửi nhiều lượt cùng lúc cũng không vượt được giới hạn. */
export async function bump(db: D1Database, key: string, now: number): Promise<number> {
  const row = await db
    .prepare(
      'INSERT INTO staff_auth_fails (k, n, until) VALUES (?1, 1, ?2 + ?3) ON CONFLICT(k) DO UPDATE SET ' +
        'n = CASE WHEN until <= ?2 THEN 1 ELSE n + 1 END, until = CASE WHEN until <= ?2 THEN ?2 + ?3 ELSE until END RETURNING n',
    )
    .bind(key, now, WINDOW_MS)
    .first<{ n: number }>();
  return Number(row?.n) || 1;
}

export async function login(db: D1Database, statsKey: string, ip: string, input: any): Promise<Record<string, unknown>> {
  const no = { ok: false };
  const password = String(input?.password ?? '').normalize('NFC').trim();
  const who = String(input?.staffId || input?.identifier || '').trim();
  if (!password || password.length > 64 || !who || who.length > 120) return no;

  const snap = await readSnapshot(db, statsKey);
  if (!snap || Date.now() - snap.saved >= STALE_AFTER_MS) return no;
  const found = findStaff(snap.data.staff, who);
  const staff = found.length === 1 ? found[0]! : null;

  const now = Date.now();
  const ipKey = `i:${(await hmacHex(statsKey, `ip|${ip}`)).slice(0, 24)}`;
  if ((await bump(db, ipKey, now)) > MAX_PER_IP) return no;
  if (!staff || !staff.pwHash) return no;
  const personKey = `p:${staff.profile.staffId}`;
  if ((await bump(db, personKey, now)) > MAX_PER_PERSON) return no;
  if (!(await matchesHash(password, staff.pwHash, snap.data.pepper))) return no;

  await db.batch([
    db.prepare('DELETE FROM staff_auth_fails WHERE k = ?1 OR until <= ?2').bind(personKey, now),
    db.prepare('UPDATE staff_auth_fails SET n = n - 1 WHERE k = ?1 AND n > 0').bind(ipKey),
  ]);

  const p = staff.profile;
  const token = await signToken(p.staffId, staff.pwHash, snap.data.pepper);
  const badge = staffBadge(staff);
  let leavePart: Record<string, unknown> = {};
  if (input?.leave === true) {
    const [found, failed] = await Promise.all([
      readLeave(db, statsKey, staff),
      listFailedJobs(db, statsKey, p.staffId).catch(() => []),
    ]);
    if (found) {
      leavePart = { ...found, failed };
    } else {
      const pending = await countPendingJobs(db, p.staffId).catch(() => 0);
      leavePart = { pending, failed };
    }
  }
  if (input?.mode === 'confirm') return { ok: true, staffId: p.staffId, staff: badge, staffToken: token, expiresIn: SESSION_TTL_SEC, ...leavePart };
  const canReport = p.quyenWeb === 'XEM_BAO_CAO' || p.quyenWeb === 'SUA_LICH';
  return {
    ok: true,
    role: 'staff',
    token,
    expiresIn: SESSION_TTL_SEC,
    staffId: p.staffId,
    staff: badge,
    staffProfile: p,
    qlReadKey: snap.data.qlReadKey,
    ...(canReport ? { reportReadKey: snap.data.reportReadKey } : {}),
    ...leavePart,
  };
}
