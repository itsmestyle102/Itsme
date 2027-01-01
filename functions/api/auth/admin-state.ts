/** Bản chép số liệu /admin gần nhất, chỉ trả cho phiên admin đúng. Không có / không chắc thì { ok: false }: trang chờ Google như cũ. */
import { jsonResponse, type Env, type PagesFunction } from '../../_lib/env';
import { verifyAdminToken } from '../../_lib/admin-auth';
import { readAdminState } from '../../_lib/admin-state';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  // Bắt buộc application/json: trang web khác muốn gọi phải qua bước hỏi trước (CORS) và bị chặn
  if (!env.STATS_DB || !env.STATS_KEY || !(request.headers.get('Content-Type') || '').startsWith('application/json')) {
    return jsonResponse({ ok: false });
  }
  try {
    const text = await request.text();
    if (text.length > 2000) return jsonResponse({ ok: false });
    const statsKey = env.STATS_KEY.trim();
    if (!(await verifyAdminToken(env.STATS_DB, statsKey, JSON.parse(text)?.token))) return jsonResponse({ ok: false });
    const copy = await readAdminState(env.STATS_DB, statsKey);
    return jsonResponse(copy ? { ok: true, ...copy } : { ok: false });
  } catch {
    return jsonResponse({ ok: false });
  }
};
