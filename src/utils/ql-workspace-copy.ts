/**
 * Danh sách khách /ql gần nhất chép trên hosting (functions/api/auth/workspace.ts):
 * hiện ngay khi máy chưa có bản tạm trong lúc chờ máy chủ trả dữ liệu mới nhất.
 */
export async function loadQlWorkspaceCopy(token: string): Promise<{ at: number; ws: any } | null> {
  if (typeof token !== 'string' || (!token.startsWith('v2.') && !token.startsWith('stv1.')) || typeof DecompressionStream === 'undefined') {
    return null;
  }
  try {
    const res = await fetch('/api/auth/workspace', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
      cache: 'no-store',
      signal: AbortSignal.timeout(4000),
    }).then((r) => r.json());
    if (!res?.ok || typeof res.data !== 'string') return null;
    const at = Number(res.at);
    if (!Number.isFinite(at)) return null;
    const bytes = Uint8Array.from(atob(res.data), (c) => c.charCodeAt(0));
    const ws = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
    return ws?.ok === true ? { at, ws } : null;
  } catch {
    return null;
  }
}
