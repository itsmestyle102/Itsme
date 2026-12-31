/** Đọc bản chép phiếu đăng ký nghỉ trên hosting bằng token nhân sự (stv1.). Không có / không chắc thì trả { ok: false } để trang hỏi Google như cũ. */
import { jsonResponse, type Env, type PagesFunction } from '../../_lib/env';
import { readFreshSnapshot, staffBadge, verifyStaffToken } from '../../_lib/staff-auth';
import { readLeave } from '../../_lib/staff-leave';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  // Bắt buộc application/json: trang web khác muốn gọi phải qua bước hỏi trước (CORS) và bị chặn
  if (!env.STATS_DB || !env.STATS_KEY || !(request.headers.get('Content-Type') || '').startsWith('application/json')) {
    return jsonResponse({ ok: false });
  }
  try {
    const text = await request.text();
    if (text.length > 2000) return jsonResponse({ ok: false });
    const input = JSON.parse(text);
    if (!input || typeof input !== 'object' || Array.isArray(input) || typeof input.token !== 'string') {
      return jsonResponse({ ok: false });
    }
    const statsKey = env.STATS_KEY.trim();
    const snap = await readFreshSnapshot(env.STATS_DB, statsKey);
    if (!snap) return jsonResponse({ ok: false });
    const staff = await verifyStaffToken(input.token, snap);
    if (!staff) return jsonResponse({ ok: false });
    if (input.staffId !== undefined && input.staffId !== staff.profile.staffId) return jsonResponse({ ok: false });
    const found = await readLeave(env.STATS_DB, statsKey, staff);
    if (!found) return jsonResponse({ ok: false });
    return jsonResponse({
      ok: true,
      staffId: staff.profile.staffId,
      staff: staffBadge(staff),
      ...found,
    });
  } catch {
    return jsonResponse({ ok: false });
  }
};
