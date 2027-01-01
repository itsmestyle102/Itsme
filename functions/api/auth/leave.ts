/** Đọc bản chép phiếu đăng ký nghỉ trên hosting (đã phủ việc đang chờ + danh sách việc hỏng chưa xem). Không có / không chắc thì trả { ok: false } để trang hỏi Google như cũ. */
import { jsonResponse, type Env, type PagesFunction } from '../../_lib/env';
import { countPendingJobs, listFailedJobs } from '../../_lib/leave-jobs';
import { staffBadge } from '../../_lib/staff-auth';
import { authorizeLeaveCaller, readLeave } from '../../_lib/staff-leave';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  // Bắt buộc application/json: trang web khác muốn gọi phải qua bước hỏi trước (CORS) và bị chặn
  if (!env.STATS_DB || !env.STATS_KEY || !(request.headers.get('Content-Type') || '').startsWith('application/json')) {
    return jsonResponse({ ok: false });
  }
  try {
    const text = await request.text();
    if (text.length > 2000) return jsonResponse({ ok: false });
    const input = JSON.parse(text);
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      return jsonResponse({ ok: false });
    }
    const statsKey = env.STATS_KEY.trim();
    const auth = await authorizeLeaveCaller(env.STATS_DB, statsKey, input as Record<string, unknown>, false);
    if (!auth) return jsonResponse({ ok: false });

    const { staff } = auth;
    const staffId = staff.profile.staffId;
    const [found, failed] = await Promise.all([
      readLeave(env.STATS_DB, statsKey, staff),
      listFailedJobs(env.STATS_DB, statsKey, staffId).catch(() => []),
    ]);
    if (found) {
      return jsonResponse({
        ok: true,
        staffId,
        staff: staffBadge(staff),
        ...found,
        failed,
      });
    }
    const pending = await countPendingJobs(env.STATS_DB, staffId).catch(() => 0);
    return jsonResponse({
      ok: false,
      pending,
      failed,
    });
  } catch {
    return jsonResponse({ ok: false });
  }
};
