/** Bản chép danh sách khách /ql gần nhất, chỉ trả cho phiên Admin (v2.) hoặc nhân sự (stv1.) đúng. Không có / không chắc thì { ok: false }: trang chờ máy chủ gốc như cũ. */
import { jsonResponse, type D1Database, type Env, type PagesFunction } from '../../_lib/env';
import { verifyAdminToken } from '../../_lib/admin-auth';
import { readQlWorkspace } from '../../_lib/admin-state';
import { readFreshSnapshot, verifyStaffToken } from '../../_lib/staff-auth';

async function isAllowedWorkspaceToken(db: D1Database, statsKey: string, token: unknown): Promise<boolean> {
  if (typeof token !== 'string') return false;
  const raw = token.trim();
  if (raw.startsWith('v2.')) {
    return verifyAdminToken(db, statsKey, raw);
  }
  if (raw.startsWith('stv1.')) {
    const snap = await readFreshSnapshot(db, statsKey);
    if (!snap) return false;
    return Boolean(await verifyStaffToken(raw, snap));
  }
  return false;
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  // Bắt buộc application/json: trang web khác muốn gọi phải qua bước hỏi trước (CORS) và bị chặn
  if (!env.STATS_DB || !env.STATS_KEY || !(request.headers.get('Content-Type') || '').toLowerCase().startsWith('application/json')) {
    return jsonResponse({ ok: false });
  }
  try {
    const text = await request.text();
    if (text.length > 2000) return jsonResponse({ ok: false });
    const statsKey = env.STATS_KEY.trim();
    if (!statsKey) return jsonResponse({ ok: false });
    const parsed = JSON.parse(text);
    if (!(await isAllowedWorkspaceToken(env.STATS_DB, statsKey, parsed?.token))) return jsonResponse({ ok: false });
    const copy = await readQlWorkspace(env.STATS_DB, statsKey);
    return jsonResponse(copy ? { ok: true, at: copy.at, data: copy.data } : { ok: false });
  } catch {
    return jsonResponse({ ok: false });
  }
};
