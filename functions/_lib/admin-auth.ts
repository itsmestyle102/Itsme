/**
 * Xác thực mật khẩu Admin nhanh trên hosting (D1 dòng id = 2 của staff_auth_store, mã hóa AES-GCM).
 * Apps Script là nơi gốc; bản chép ở đây chỉ đủ để kiểm mật khẩu đang dùng hằng ngày.
 * Khi không khớp hoặc chưa có bản chép mới (dưới 3 giờ), nhưng chưa vượt giới hạn lượt thử của IP / toàn cửa,
 * trả kèm vé 1 lần `pass` (hạn 2 phút) để trang hỏi tiếp Google mà không bị người khác khóa chung bộ đếm.
 */
import type { D1Database } from './env';
import {
  bump,
  ensureTables,
  fromB64,
  hmacHex,
  matchesHash,
  sameText,
  sha256Hex,
  storeKey,
  toB64,
} from './staff-auth';

const ADMIN_STORE_ID = 2;
const SESSION_TTL_SEC = 43200; // 12 giờ, khớp ADMIN_SESSION_TTL_SEC trong 00_config.gs
const STALE_AFTER_MS = 3 * 3600_000; // dưới 3 giờ mới coi là còn mới
const PUSH_SKEW_MS = 5 * 60_000; // at không quá 5 phút tới
const PASS_TTL_MS = 2 * 60_000; // vé hỏi tiếp Google sống 2 phút
const MAX_PER_IP = 10; // mỗi IP 10 lượt / 10 phút
const MAX_ALL = 60; // cả cửa 60 lượt / 10 phút
const ALL_KEY = 'a:all';

const enc = new TextEncoder();
const bytesToHex = (bytes: Uint8Array) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

export interface AdminSnapshot {
  kind: 'admin';
  at: number;
  pepper: string;
  tokenSalt: string;
  pwHash: string;
  sessionSig: string;
  heartEmail: string;
}

function isAdminSnapshot(v: unknown): v is AdminSnapshot {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false;
  const o = v as Record<string, unknown>;
  if (o.kind !== 'admin') return false;
  if (typeof o.at !== 'number' || !Number.isFinite(o.at) || o.at <= 0) return false;
  if (typeof o.pepper !== 'string' || o.pepper.length < 32 || o.pepper.length > 256) return false;
  if (typeof o.tokenSalt !== 'string' || o.tokenSalt.length < 1 || o.tokenSalt.length > 200) return false;
  if (typeof o.pwHash !== 'string' || o.pwHash.length > 300) return false;
  const pwParts = o.pwHash.split('$');
  if (pwParts.length !== 3 || pwParts[0] !== 's1' || !pwParts[1] || !pwParts[2]) return false;
  if (typeof o.sessionSig !== 'string' || o.sessionSig.length < 16 || o.sessionSig.length > 256) return false;
  if (typeof o.heartEmail !== 'string' || o.heartEmail.length > 200) return false;
  return true;
}

export function normalizeAdminPassword(pw: unknown): string {
  return String(pw ?? '').normalize('NFC').trim().toLowerCase();
}

async function readAdminSnapshot(
  db: D1Database,
  statsKey: string,
): Promise<{ saved: number; data: AdminSnapshot } | null> {
  try {
    const row = await db
      .prepare('SELECT saved, iv, data FROM staff_auth_store WHERE id = ?1')
      .bind(ADMIN_STORE_ID)
      .first<{ saved: number; iv: string; data: string }>();
    if (!row) return null;
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromB64(row.iv) },
      await storeKey(statsKey),
      fromB64(row.data),
    );
    const parsed: unknown = JSON.parse(new TextDecoder().decode(plain));
    if (!isAdminSnapshot(parsed)) return null;
    return { saved: Number(row.saved), data: parsed };
  } catch {
    return null;
  }
}

async function bumpAdmin(db: D1Database, key: string, now: number): Promise<number> {
  try {
    return await bump(db, key, now);
  } catch {
    await ensureTables(db);
    return bump(db, key, now);
  }
}

/** Phiên v2. còn hạn và đúng chữ ký của mật khẩu đang dùng. Bản chép cũ quá 3 giờ thì coi như không chắc. */
export async function verifyAdminToken(db: D1Database, statsKey: string, token: unknown): Promise<boolean> {
  const parts = typeof token === 'string' ? token.trim().split('.') : [];
  if (parts.length !== 4 || parts[0] !== 'v2' || !/^\d+$/.test(parts[1]!) || !parts[2] || Number(parts[1]) <= Date.now()) return false;
  const snap = await readAdminSnapshot(db, statsKey);
  if (!snap || Date.now() - snap.saved >= STALE_AFTER_MS) return false;
  return sameText(parts[3]!, await sha256Hex(`${parts[1]}|${parts[2]}|${snap.data.sessionSig}|${snap.data.tokenSalt}`));
}

/** Vé 1 lần gửi về Google Apps Script (adminPassOk_ ở file 30): p1.<hạn ms>.<nonce hex 32>.<mac hex>. */
export async function signAdminPass(statsKey: string, now = Date.now()): Promise<string> {
  const exp = now + PASS_TTL_MS;
  const nonce = bytesToHex(crypto.getRandomValues(new Uint8Array(16)));
  const key = await hmacHex(statsKey, 'itsme-admin-pass-v1');
  const mac = await hmacHex(key, `p1.${exp}.${nonce}`);
  return `p1.${exp}.${nonce}.${mac}`;
}

/** Nhận gói { kind: 'admin', ... } từ Apps Script (chữ ký HTTP đã kiểm ở acceptPush). */
export async function acceptAdmin(
  db: D1Database,
  statsKey: string,
  snap: unknown,
): Promise<{ status: number; applied?: boolean }> {
  const now = Date.now();
  if (!isAdminSnapshot(snap) || snap.at > now + PUSH_SKEW_MS) return { status: 400 };

  const clean: AdminSnapshot = {
    kind: 'admin',
    at: Math.floor(snap.at),
    pepper: snap.pepper,
    tokenSalt: snap.tokenSalt,
    pwHash: snap.pwHash,
    sessionSig: snap.sessionSig,
    heartEmail: snap.heartEmail.trim(),
  };
  const plain = JSON.stringify(clean);
  if (plain.length > 20_000) return { status: 400 };

  await ensureTables(db);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const sealed = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    await storeKey(statsKey),
    enc.encode(plain),
  );
  // Bản cũ tới trễ thì bỏ, trừ khi bản đang cất không giải mã được nữa (đổi STATS_KEY)
  const readable = await readAdminSnapshot(db, statsKey);
  const res = await db
    .prepare(
      'INSERT INTO staff_auth_store (id, at, saved, iv, data) VALUES (?1, ?2, ?3, ?4, ?5) ' +
        'ON CONFLICT(id) DO UPDATE SET at = ?2, saved = ?3, iv = ?4, data = ?5 WHERE ?2 >= staff_auth_store.at OR ?6 = 1',
    )
    .bind(ADMIN_STORE_ID, clean.at, now, toB64(iv), toB64(new Uint8Array(sealed)), readable ? 0 : 1)
    .run();
  return { status: 200, applied: Boolean(res.meta.changes) };
}

export async function adminStatus(
  db: D1Database,
  statsKey: string,
): Promise<{ adminReady: boolean; adminFresh: boolean }> {
  const snap = await readAdminSnapshot(db, statsKey);
  return {
    adminReady: Boolean(snap),
    adminFresh: Boolean(snap && Date.now() - snap.saved < STALE_AFTER_MS),
  };
}

export async function adminLogin(
  db: D1Database,
  statsKey: string,
  ip: string,
  input: any,
): Promise<Record<string, unknown>> {
  const now = Date.now();
  const ipKey = `ai:${(await hmacHex(statsKey, `ip|${ip || ''}`)).slice(0, 24)}`;
  if ((await bumpAdmin(db, ipKey, now)) > MAX_PER_IP) return { ok: false };
  if ((await bumpAdmin(db, ALL_KEY, now)) > MAX_ALL) return { ok: false };

  const failWithPass = async () => ({ ok: false, pass: await signAdminPass(statsKey, Date.now()) });

  const password = normalizeAdminPassword(input?.password);
  if (!password || password.length > 64) return failWithPass();

  const snap = await readAdminSnapshot(db, statsKey);
  if (!snap || Date.now() - snap.saved >= STALE_AFTER_MS) return failWithPass();

  if (!(await matchesHash(password, snap.data.pwHash, snap.data.pepper))) return failWithPass();

  if (input?.requireHeartEmail) {
    const reqEmail = String(input?.email ?? '').trim().toLowerCase();
    const heartEmail = String(snap.data.heartEmail || '').trim().toLowerCase();
    if (!reqEmail || !heartEmail || !sameText(reqEmail, heartEmail)) {
      return failWithPass();
    }
  }

  await db.batch([
    db.prepare('UPDATE staff_auth_fails SET n = n - 1 WHERE k = ?1 AND n > 0').bind(ipKey),
    db.prepare('UPDATE staff_auth_fails SET n = n - 1 WHERE k = ?1 AND n > 0').bind(ALL_KEY),
    db.prepare('DELETE FROM staff_auth_fails WHERE until <= ?1').bind(now),
  ]);

  const exp = Date.now() + SESSION_TTL_SEC * 1000;
  const nonce = bytesToHex(crypto.getRandomValues(new Uint8Array(8)));
  const mac = await sha256Hex(`${exp}|${nonce}|${snap.data.sessionSig}|${snap.data.tokenSalt}`);
  return {
    ok: true,
    token: `v2.${exp}.${nonce}.${mac}`,
    adminHeartEmail: snap.data.heartEmail,
    expiresIn: SESSION_TTL_SEC,
  };
}
