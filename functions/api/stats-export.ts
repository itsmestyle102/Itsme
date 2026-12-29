import {
  jsonResponse,
  verifyInternalStatsAccess,
  type Env,
  type PagesFunction,
  type StoredBatchPayload,
  type TrackBatchEvent,
} from '../_lib/env';

const MAX_EXPORT_BATCHES = 200;

interface BatchRow {
  id: number;
  at: number;
  day: string;
  visitor: string;
  payload: string;
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const denied = verifyInternalStatsAccess(request, env);
  if (denied) return denied;

  const db = env.STATS_DB!;
  try {
    const result = await db
      .prepare(
        `SELECT id, at, day, visitor, payload FROM batches ORDER BY id ASC LIMIT ${MAX_EXPORT_BATCHES}`,
      )
      .all<BatchRow>();

    const rows = Array.isArray(result?.results) ? result.results : [];
    const batches = rows.map((row) => {
      let payload: StoredBatchPayload = { d: 0, n: 0, e: [] };
      try {
        const parsed = JSON.parse(String(row.payload || '{}')) as Record<string, unknown>;
        if (parsed && typeof parsed === 'object') {
          payload = {
            d: parsed.d === 1 ? 1 : 0,
            n: parsed.n === 1 ? 1 : 0,
            e: Array.isArray(parsed.e) ? (parsed.e as TrackBatchEvent[]) : [],
          };
        }
      } catch {}

      return {
        id: Number(row.id),
        at: Number(row.at),
        day: String(row.day || ''),
        visitor: String(row.visitor || ''),
        payload,
      };
    });

    return jsonResponse({ ok: true, batches }, 200);
  } catch {
    return jsonResponse({ ok: false }, 503);
  }
};
