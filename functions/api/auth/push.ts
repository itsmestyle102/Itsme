/**
 * POST: Apps Script đẩy bản chép nhân sự sang (có chữ ký). GET: chỉ trả đã nhận hay chưa và còn mới hay không.
 */
import { jsonResponse, type Env, type PagesFunction } from '../../_lib/env';
import { acceptPush, statusOf } from '../../_lib/staff-auth';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!env.STATS_DB || !env.STATS_KEY) return jsonResponse({ ok: false }, 503);
  const res = await acceptPush(
    env.STATS_DB,
    env.STATS_KEY.trim(),
    request.headers.get('X-ITSME-Ts') || '',
    request.headers.get('X-ITSME-Sig') || '',
    await request.text(),
  );
  return jsonResponse({ ok: res.status === 200, applied: res.applied }, res.status);
};

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  if (!env.STATS_DB || !env.STATS_KEY) return jsonResponse({ ok: false }, 503);
  return jsonResponse({ ok: true, ...(await statusOf(env.STATS_DB, env.STATS_KEY.trim())) });
};
