/**
 * POST /api/auth/leave-jobs — Apps Script lấy việc phiếu nghỉ đang chờ (op: 'take') và báo kết quả (op: 'finish').
 * Xác thực bằng chữ ký X-ITSME-Ts + X-ITSME-Sig giống /api/auth/push.
 */
import { jsonResponse, type Env, type PagesFunction } from '../../_lib/env';
import {
  LEAVE_RESULT_MAX_CHARS,
  finishLeaveJob,
  isStaffId,
  isUuid,
  takeLeaveJobs,
} from '../../_lib/leave-jobs';
import { verifyPushSignature } from '../../_lib/staff-auth';

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!env.STATS_DB || !env.STATS_KEY) return jsonResponse({ ok: false }, 503);

  const statsKey = env.STATS_KEY.trim();
  const body = await request.text();
  const ts = request.headers.get('X-ITSME-Ts') || '';
  const sig = request.headers.get('X-ITSME-Sig') || '';
  if (!(await verifyPushSignature(statsKey, ts, sig, body))) {
    return jsonResponse({ ok: false }, 401);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    return jsonResponse({ ok: false }, 400);
  }
  if (!isPlainObject(parsed)) return jsonResponse({ ok: false }, 400);

  try {
    if (parsed.op === 'take') {
      let staffId: string | undefined;
      if (parsed.staffId !== undefined && parsed.staffId !== null && parsed.staffId !== '') {
        if (!isStaffId(parsed.staffId)) return jsonResponse({ ok: false }, 400);
        staffId = parsed.staffId;
      }
      const taken = await takeLeaveJobs(env.STATS_DB, statsKey, staffId);
      return jsonResponse({ ok: true, jobs: taken.jobs, busy: taken.busy }, 200);
    }

    if (parsed.op === 'finish') {
      if (!isUuid(parsed.id)) return jsonResponse({ ok: false }, 400);
      const status = parsed.status;
      if (status !== 'done' && status !== 'failed' && status !== 'retry') {
        return jsonResponse({ ok: false }, 400);
      }
      let result: Record<string, unknown> | null = null;
      if (parsed.result !== undefined && parsed.result !== null) {
        if (!isPlainObject(parsed.result)) return jsonResponse({ ok: false }, 400);
        if (JSON.stringify(parsed.result).length > LEAVE_RESULT_MAX_CHARS) {
          return jsonResponse({ ok: false }, 400);
        }
        result = parsed.result;
      }
      await finishLeaveJob(env.STATS_DB, statsKey, parsed.id, status, result);
      return jsonResponse({ ok: true }, 200);
    }

    return jsonResponse({ ok: false }, 400);
  } catch {
    return jsonResponse({ ok: false }, 500);
  }
};
