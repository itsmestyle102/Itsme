/**
 * Bản chép dữ liệu gần nhất trên hosting (bảng staff_auth_store trong D1, mã hóa AES-GCM):
 * - id = 3 (`adminState`): số liệu /admin, giữ tối đa 3 ngày, chỉ trả cho phiên Admin (verifyAdminToken).
 * - id = 4 (`qlWorkspace`): danh sách khách /ql, giữ tối đa 24 giờ, trả cho phiên Admin (v2.) hoặc nhân sự (stv1.).
 * Apps Script đẩy sang (file 28); nội dung là gzip + base64, hosting không mở ra đọc.
 */
import type { D1Database } from './env';
import { ensureTables, fromB64, storeKey, toB64 } from './staff-auth';

const ADMIN_STATE_ID = 3;
const ADMIN_KEEP_MS = 3 * 24 * 3600_000; // quá 3 ngày không ai mở /admin thì bỏ bản chép
const QL_WORKSPACE_ID = 4;
const QL_KEEP_MS = 24 * 3600_000; // quá 24 giờ thì bỏ bản chép /ql
const SKEW_MS = 5 * 60_000;
const MAX_CHARS = 1_000_000; // mã hóa xong khoảng 1,35 MB, D1 giới hạn 2 MB mỗi dòng

async function acceptStateRow(
  db: D1Database,
  statsKey: string,
  rowId: number,
  snap: { at?: unknown; data?: unknown },
): Promise<{ status: number; applied?: boolean }> {
  const now = Date.now();
  const { at, data } = snap;
  if (typeof at !== 'number' || !Number.isFinite(at) || at <= 0 || at > now + SKEW_MS) return { status: 400 };
  if (typeof data !== 'string' || !data || data.length > MAX_CHARS || !/^[A-Za-z0-9+/]+=*$/.test(data)) return { status: 400 };

  await ensureTables(db);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const sealed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await storeKey(statsKey), new TextEncoder().encode(data));
  // Bản cũ tới trễ không bao giờ đè bản mới
  const res = await db
    .prepare(
      'INSERT INTO staff_auth_store (id, at, saved, iv, data) VALUES (?1, ?2, ?3, ?4, ?5) ' +
        'ON CONFLICT(id) DO UPDATE SET at = ?2, saved = ?3, iv = ?4, data = ?5 WHERE ?2 >= staff_auth_store.at',
    )
    .bind(rowId, Math.floor(at), now, toB64(iv), toB64(new Uint8Array(sealed)))
    .run();
  return { status: 200, applied: Boolean(res.meta.changes) };
}

async function readStateRow(
  db: D1Database,
  statsKey: string,
  rowId: number,
  keepMs: number,
): Promise<{ at: number; data: string } | null> {
  const row = await db
    .prepare('SELECT at, iv, data FROM staff_auth_store WHERE id = ?1')
    .bind(rowId)
    .first<{ at: number; iv: string; data: string }>();
  if (!row) return null;
  if (Date.now() - Number(row.at) > keepMs) {
    await db.prepare('DELETE FROM staff_auth_store WHERE id = ?1 AND at = ?2').bind(rowId, row.at).run();
    return null;
  }
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(row.iv) }, await storeKey(statsKey), fromB64(row.data));
  return { at: Number(row.at), data: new TextDecoder().decode(plain) };
}

export async function acceptAdminState(
  db: D1Database,
  statsKey: string,
  snap: { at?: unknown; data?: unknown },
): Promise<{ status: number; applied?: boolean }> {
  return acceptStateRow(db, statsKey, ADMIN_STATE_ID, snap);
}

/** Gọi sau khi đã kiểm phiên admin. Trả { at, data } (data = gzip + base64) hoặc null. */
export async function readAdminState(db: D1Database, statsKey: string): Promise<{ at: number; data: string } | null> {
  return readStateRow(db, statsKey, ADMIN_STATE_ID, ADMIN_KEEP_MS);
}

export async function acceptQlWorkspace(
  db: D1Database,
  statsKey: string,
  snap: { at?: unknown; data?: unknown },
): Promise<{ status: number; applied?: boolean }> {
  return acceptStateRow(db, statsKey, QL_WORKSPACE_ID, snap);
}

/** Gọi sau khi đã kiểm phiên Admin hoặc nhân sự. Trả { at, data } (data = gzip + base64) hoặc null. */
export async function readQlWorkspace(db: D1Database, statsKey: string): Promise<{ at: number; data: string } | null> {
  return readStateRow(db, statsKey, QL_WORKSPACE_ID, QL_KEEP_MS);
}
