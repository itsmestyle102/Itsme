import {
  jsonResponse,
  verifyInternalStatsAccess,
  type D1PreparedStatement,
  type Env,
  type PagesFunction,
} from '../_lib/env';

// D1 giới hạn tối đa 100 tham số bind mỗi câu SQL
const D1_PARAM_CHUNK_SIZE = 80;
const MAX_ACK_IDS = 2_000;

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const denied = verifyInternalStatsAccess(request, env);
  if (denied) return denied;

  let parsed: unknown;
  try {
    parsed = await request.json();
  } catch {
    return jsonResponse({ ok: false }, 400);
  }

  if (!parsed || typeof parsed !== 'object') {
    return jsonResponse({ ok: false }, 400);
  }

  const rawIds = (parsed as { ids?: unknown }).ids;
  if (!Array.isArray(rawIds) || rawIds.length > MAX_ACK_IDS) {
    return jsonResponse({ ok: false }, 400);
  }

  const ids: number[] = [];
  const seen = new Set<number>();
  for (const item of rawIds) {
    const id = typeof item === 'number' ? item : Number(item);
    if (Number.isInteger(id) && id > 0 && !seen.has(id)) {
      seen.add(id);
      ids.push(id);
    }
  }

  if (ids.length === 0) {
    return jsonResponse({ ok: true, deleted: 0 }, 200);
  }

  const db = env.STATS_DB!;
  try {
    const statements: D1PreparedStatement[] = [];
    for (let i = 0; i < ids.length; i += D1_PARAM_CHUNK_SIZE) {
      const group = ids.slice(i, i + D1_PARAM_CHUNK_SIZE);
      const placeholders = group.map(() => '?').join(',');
      statements.push(
        db.prepare(`DELETE FROM batches WHERE id IN (${placeholders})`).bind(...group),
      );
    }

    const results = await db.batch(statements);
    let deleted = 0;
    for (const res of results) {
      deleted += Number(res?.meta?.changes ?? 0);
    }

    return jsonResponse({ ok: true, deleted }, 200);
  } catch {
    return jsonResponse({ ok: false }, 503);
  }
};
