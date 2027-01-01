/** Đăng nhập / xác nhận mật khẩu riêng của nhân sự, và đăng nhập Admin (mode: 'admin'). Trả { ok: false } thì trang hỏi Google như cũ. */
import { jsonResponse, type Env, type PagesFunction } from '../../_lib/env';
import { adminLogin } from '../../_lib/admin-auth';
import { login } from '../../_lib/staff-auth';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  // Bắt buộc application/json: trang web khác muốn gọi phải qua bước hỏi trước (CORS) và bị chặn
  if (!env.STATS_DB || !env.STATS_KEY || !(request.headers.get('Content-Type') || '').startsWith('application/json')) {
    return jsonResponse({ ok: false });
  }
  try {
    const text = await request.text();
    if (text.length > 2000) return jsonResponse({ ok: false });
    const ip = request.headers.get('CF-Connecting-IP') || '';
    const input = JSON.parse(text);
    const run = input?.mode === 'admin' ? adminLogin : login;
    return jsonResponse(await run(env.STATS_DB, env.STATS_KEY.trim(), ip, input));
  } catch {
    return jsonResponse({ ok: false });
  }
};
