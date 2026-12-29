import {
  jsonResponse,
  toVnDay,
  verifyInternalStatsAccess,
  type Env,
  type PagesFunction,
} from '../_lib/env';

const MAX_KOLS = 500;
const MAX_BODY_CHARS = 256_000;
const KOL_CODE_RE = /^[A-Z0-9][A-Z0-9_-]{0,23}$/;

function cleanText(raw: unknown, maxLen: number): string {
  return String(raw ?? '')
    .replace(/[\u0000-\u001F]/g, ' ')
    .trim()
    .slice(0, maxLen);
}

/** Apps Script đẩy cả danh sách KOL: thay toàn bộ bảng `kols`. Chỉ nhận đúng 6 trường công khai. */
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const denied = verifyInternalStatsAccess(request, env);
  if (denied) return denied;

  let list: unknown;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_CHARS) return jsonResponse({ ok: false }, 413);
    list = (JSON.parse(text) as { kols?: unknown })?.kols;
  } catch {
    return jsonResponse({ ok: false }, 400);
  }
  // Thiếu danh sách thì từ chối, không xóa bảng đang chạy
  if (!Array.isArray(list) || list.length > MAX_KOLS) return jsonResponse({ ok: false }, 400);

  const db = env.STATS_DB!;
  try {
    const insert = db.prepare(
      'INSERT OR REPLACE INTO kols (code, name, perk_vi, perk_en, active, expires_at) VALUES (?, ?, ?, ?, ?, ?)',
    );
    const rows = [];
    for (const item of list) {
      const k = (item || {}) as Record<string, unknown>;
      const code = String(k.code ?? '').trim().toUpperCase();
      if (!KOL_CODE_RE.test(code)) continue;
      rows.push(
        insert.bind(
          code,
          cleanText(k.name, 80),
          cleanText(k.perkVi, 160),
          cleanText(k.perkEn, 160),
          k.active === true ? 1 : 0,
          cleanText(k.expiresAt, 10) || null,
        ),
      );
    }
    // batch của D1 chạy trong một giao dịch: lỗi giữa chừng thì bảng cũ còn nguyên
    await db.batch([db.prepare('DELETE FROM kols'), ...rows]);
    return jsonResponse({ ok: true, count: rows.length }, 200);
  } catch {
    return jsonResponse({ ok: false }, 503);
  }
};

/** Số lượt bấm link theo KOL (mỗi khách tính 1 lần mỗi ngày): tổng và 30 ngày gần nhất. */
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const denied = verifyInternalStatsAccess(request, env);
  if (denied) return denied;

  try {
    const since = toVnDay(Date.now() - 29 * 86_400_000);
    const result = await env
      .STATS_DB!.prepare(
        'SELECT kol, COUNT(*) AS total, SUM(CASE WHEN day >= ? THEN 1 ELSE 0 END) AS d30 FROM kol_clicks GROUP BY kol',
      )
      .bind(since)
      .all<{ kol: string; total: number; d30: number }>();
    const clicks: Record<string, { total: number; d30: number }> = {};
    for (const row of result.results || []) {
      clicks[String(row.kol)] = { total: Number(row.total) || 0, d30: Number(row.d30) || 0 };
    }
    return jsonResponse({ ok: true, clicks }, 200);
  } catch {
    return jsonResponse({ ok: false }, 503);
  }
};
