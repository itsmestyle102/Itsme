/**
 * Bản chép số liệu /admin gần nhất, để đăng nhập xong thấy ngay trong lúc chờ Google (D1 dòng id = 3 của staff_auth_store).
 * Có tên, SĐT, email khách: mã hóa AES-GCM, chỉ trả cho phiên admin đúng (verifyAdminToken), trang chỉ cho xem, không cho lưu từ bản này.
 * Google đẩy sang (pushAdminStateCopy_, file 28); nội dung là gzip + base64, hosting không mở ra đọc.
 */
import type { D1Database } from './env';
import { ensureTables, fromB64, storeKey, toB64 } from './staff-auth';

const STATE_STORE_ID = 3;
const KEEP_MS = 3 * 24 * 3600_000; // quá 3 ngày không ai mở /admin thì bỏ bản chép
const SKEW_MS = 5 * 60_000;
const MAX_CHARS = 1_000_000; // mã hóa xong khoảng 1,35 MB, D1 giới hạn 2 MB mỗi dòng

export async function acceptAdminState(
  db: D1Database,
  statsKey: string,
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
    .bind(STATE_STORE_ID, Math.floor(at), now, toB64(iv), toB64(new Uint8Array(sealed)))
    .run();
  return { status: 200, applied: Boolean(res.meta.changes) };
}

/** Gọi sau khi đã kiểm phiên admin. Trả { at, data } (data = gzip + base64) hoặc null. */
export async function readAdminState(db: D1Database, statsKey: string): Promise<{ at: number; data: string } | null> {
  const row = await db
    .prepare('SELECT at, iv, data FROM staff_auth_store WHERE id = ?1')
    .bind(STATE_STORE_ID)
    .first<{ at: number; iv: string; data: string }>();
  if (!row) return null;
  if (Date.now() - Number(row.at) > KEEP_MS) {
    await db.prepare('DELETE FROM staff_auth_store WHERE id = ?1 AND at = ?2').bind(STATE_STORE_ID, row.at).run();
    return null;
  }
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(row.iv) }, await storeKey(statsKey), fromB64(row.data));
  return { at: Number(row.at), data: new TextDecoder().decode(plain) };
}
