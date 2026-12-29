/**
 * POST /api/remove-bg — tách nền 1 ảnh cho nhân viên ở /admin.
 * Header X-ITSME-Ticket (vé từ Apps Script), thân là file ảnh, trả PNG nền trong.
 * Chưa nối trạm tách nền (BG_REMOVER) thì trả 503, web tự dùng cách tách trên máy.
 */
import { verifyEdgeTicket } from '../_lib/edge-ticket';
import { jsonResponse, type Env, type PagesFunction } from '../_lib/env';

interface BgEnv extends Env {
  BG_REMOVER?: { fetch(input: string, init?: RequestInit): Promise<Response> };
  BG_REMOVE_ENABLED?: string;
}

const MAX_BYTES = 12 * 1024 * 1024;
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export const onRequestPost: PagesFunction<BgEnv> = async ({ request, env }) => {
  if (!env.BG_REMOVER || !env.STATS_KEY || env.BG_REMOVE_ENABLED === 'false') {
    return jsonResponse({ ok: false, code: 'not-configured' }, 503);
  }
  const ticket = request.headers.get('X-ITSME-Ticket') || '';
  if (!(await verifyEdgeTicket(ticket, env.STATS_KEY))) {
    return jsonResponse({ ok: false, code: 'ticket' }, 401);
  }
  const type = (request.headers.get('Content-Type') || '').split(';')[0]!.trim().toLowerCase();
  if (!ACCEPTED_TYPES.includes(type)) return jsonResponse({ ok: false, code: 'type' }, 415);
  if (Number(request.headers.get('Content-Length') || 0) > MAX_BYTES) return jsonResponse({ ok: false, code: 'too-big' }, 413);

  const bytes = await request.arrayBuffer();
  if (!bytes.byteLength) return jsonResponse({ ok: false, code: 'empty' }, 400);
  if (bytes.byteLength > MAX_BYTES) return jsonResponse({ ok: false, code: 'too-big' }, 413);

  try {
    const res = await env.BG_REMOVER.fetch('https://itsme-bg.internal/remove', {
      method: 'POST',
      headers: { 'Content-Type': type },
      body: bytes,
    });
    if (!res.ok) return jsonResponse({ ok: false, code: res.status === 429 ? 'quota' : 'failed' }, res.status === 429 ? 429 : 502);
    return new Response(res.body, { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'no-store' } });
  } catch {
    return jsonResponse({ ok: false, code: 'failed' }, 502);
  }
};
