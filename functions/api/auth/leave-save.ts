/**
 * POST /api/auth/leave-save — cất lệnh lưu/hủy phiếu nghỉ trên hosting, xem trạng thái, hoặc đánh dấu đã xem việc hỏng.
 * Mọi trường hợp không chắc chắn đều trả { ok: false } mà không cất để trang gửi thẳng Google như cũ.
 */
import { jsonResponse, type Env, type PagesFunction } from '../../_lib/env';
import {
  LEAVE_SAVE_MAX_CHARS,
  cleanLeaveJobData,
  findExistingJob,
  getJobStatus,
  isInSaveBlackout,
  isLeaveJobAction,
  isUuid,
  markJobSeen,
  matchesLeaveBase,
  saveLeaveJob,
} from '../../_lib/leave-jobs';
import { authorizeLeaveCaller, readLeave } from '../../_lib/staff-leave';

// Giữ khớp SITE_CONFIG.googleSheetWebhookUrl trong src/config/site.ts
const APPS_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbxu0AMSvr1fcV2hPxk9NoFP62vqo1O4bzJuUp_cawTwyAyuabs8jhuVkNWCEW1HOWY/exec';

function wakeAppsScript(waitUntil: (promise: Promise<unknown>) => void): void {
  const task = fetch(APPS_SCRIPT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action: 'leaveJobsRun' }),
    redirect: 'follow',
  })
    .then((res) => res.body?.cancel?.())
    .catch(() => {});
  waitUntil(task);
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const { request, env } = context;
  if (!env.STATS_DB || !env.STATS_KEY || !(request.headers.get('Content-Type') || '').startsWith('application/json')) {
    return jsonResponse({ ok: false });
  }
  try {
    const text = await request.text();
    if (text.length > LEAVE_SAVE_MAX_CHARS) return jsonResponse({ ok: false });
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return jsonResponse({ ok: false });
    }
    const input = parsed as Record<string, unknown>;
    const statsKey = env.STATS_KEY.trim();

    // Kiểm quyền trước, dữ liệu sau: token hỏng, người đã nghỉ hay người khác đều trả { ok: false } không nêu lý do
    const auth = await authorizeLeaveCaller(env.STATS_DB, statsKey, input, true);
    if (!auth) return jsonResponse({ ok: false });

    const { staff, by } = auth;
    const staffId = staff.profile.staffId;
    const mode = input.mode;
    if (!isUuid(input.id)) return jsonResponse({ ok: false });
    const id = input.id;

    if (mode === 'status') {
      const status = await getJobStatus(env.STATS_DB, statsKey, staffId, id);
      if (!status) return jsonResponse({ ok: false });
      return jsonResponse({ ok: true, ...status });
    }

    if (mode === 'seen') {
      await markJobSeen(env.STATS_DB, staffId, id);
      return jsonResponse({ ok: true });
    }

    if (mode !== 'save') return jsonResponse({ ok: false });
    if (!isLeaveJobAction(input.action)) return jsonResponse({ ok: false });
    const data = cleanLeaveJobData(input.action, input.data);
    if (!data) return jsonResponse({ ok: false });

    // Gửi lại cùng id của đúng người thì trả lại như cũ, không tạo việc thứ hai
    const existing = await findExistingJob(env.STATS_DB, id);
    if (existing) {
      if (existing.staffId !== staffId) return jsonResponse({ ok: false });
      if (existing.status === 'pending') wakeAppsScript((p) => context.waitUntil(p));
      return jsonResponse({ ok: true, id: existing.id, savedAt: existing.savedAt });
    }

    if (isInSaveBlackout()) return jsonResponse({ ok: false });

    // Nếu đang có bản chép phiếu hợp lệ thì so base với nội dung đang có hiệu lực (bản chép + việc đang chờ)
    const effective = await readLeave(env.STATS_DB, statsKey, staff);
    if (effective && !matchesLeaveBase(effective.leave, input.action, data)) {
      return jsonResponse({ ok: false });
    }

    const saved = await saveLeaveJob(env.STATS_DB, statsKey, {
      id,
      staffId,
      by,
      action: input.action,
      data,
    });
    if (!saved) return jsonResponse({ ok: false });

    wakeAppsScript((p) => context.waitUntil(p));
    return jsonResponse({ ok: true, id: saved.id, savedAt: saved.savedAt });
  } catch {
    return jsonResponse({ ok: false });
  }
};
