/**
 * Kiểu dữ liệu gọn cho Cloudflare Pages Functions + D1 (không cài @cloudflare/workers-types).
 */

export interface D1Meta {
  changes?: number;
  duration?: number;
  last_row_id?: number;
  rows_read?: number;
  rows_written?: number;
}

export interface D1Result<T = Record<string, unknown>> {
  results: T[];
  success: boolean;
  meta: D1Meta;
}

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  run<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch<T = Record<string, unknown>>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]>;
}

export interface Env {
  STATS_DB?: D1Database;
  STATS_KEY?: string;
}

export interface PagesContext<
  E = Env,
  P extends string = string,
  Data extends Record<string, unknown> = Record<string, unknown>,
> {
  request: Request;
  env: E;
  params: Record<P, string | string[]>;
  data: Data;
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
  next(input?: Request | string, init?: RequestInit): Promise<Response>;
}

export type PagesFunction<
  E = Env,
  P extends string = string,
  Data extends Record<string, unknown> = Record<string, unknown>,
> = (context: PagesContext<E, P, Data>) => Response | Promise<Response>;

export interface TrackBatchEvent {
  t: string;
  i: string;
  l: string;
  s: string;
  p: string;
  at: number;
}

export interface StoredBatchPayload {
  d: 0 | 1;
  n: 0 | 1;
  e: TrackBatchEvent[];
}

const VN_OFFSET_MS = 7 * 3_600_000;

export function toVnDay(epochMs: number): string {
  return new Date(epochMs + VN_OFFSET_MS).toISOString().slice(0, 10);
}

export function jsonResponse(
  body: unknown,
  status = 200,
  extraHeaders?: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...(extraHeaders || {}),
    },
  });
}

function timingSafeEqualStr(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const bufA = enc.encode(a);
  const bufB = enc.encode(b);
  if (bufA.length !== bufB.length) return false;
  let diff = 0;
  for (let i = 0; i < bufA.length; i++) {
    diff |= (bufA[i] ?? 0) ^ (bufB[i] ?? 0);
  }
  return diff === 0;
}

/**
 * Kiểm tra khóa nội bộ X-ITSME-Key và kết nối D1 STATS_DB cho stats-export / stats-ack.
 * Trả Response lỗi (503 / 401, không lộ chi tiết) nếu không hợp lệ, hoặc null nếu đạt.
 */
export function verifyInternalStatsAccess(request: Request, env: Env): Response | null {
  const expectedKey = typeof env.STATS_KEY === 'string' ? env.STATS_KEY.trim() : '';
  if (!expectedKey) {
    return jsonResponse({ ok: false }, 503);
  }
  const providedKey = (request.headers.get('X-ITSME-Key') || '').trim();
  if (!providedKey || !timingSafeEqualStr(providedKey, expectedKey)) {
    return jsonResponse({ ok: false }, 401);
  }
  if (!env.STATS_DB) {
    return jsonResponse({ ok: false }, 503);
  }
  return null;
}
