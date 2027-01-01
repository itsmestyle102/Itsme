/**
 * Số liệu /admin gần nhất chép trên hosting (functions/api/auth/admin-state.ts): hiện ngay trong lúc chờ Google trả số mới.
 * Chỉ để XEM: trang phải khóa các bảng cho tới khi adminGetAll về, để số cũ không bao giờ được lưu đè lên số mới.
 */
export async function loadAdminStateCopy(token: string): Promise<{ at: number; state: any } | null> {
  if (!token.startsWith('v2.') || typeof DecompressionStream === 'undefined') return null;
  try {
    const res = await fetch('/api/auth/admin-state', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
      cache: 'no-store',
      signal: AbortSignal.timeout(6000),
    }).then((r) => r.json());
    if (!res?.ok || typeof res.data !== 'string') return null;
    const bytes = Uint8Array.from(atob(res.data), (c) => c.charCodeAt(0));
    const state = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
    return state?.ok === true ? { at: Number(res.at), state } : null;
  } catch {
    return null;
  }
}
