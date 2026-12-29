/**
 * Vé ngắn hạn cho việc chỉ Admin được dùng ở Pages Functions.
 * Apps Script (adminEdgeTicket) ký "e1.<hạn ms>.<số ngẫu nhiên>" bằng HMAC-SHA256 với STATS_KEY, hai bên đều có khóa này.
 */
const MAX_TICKET_LIFETIME_MS = 60 * 60_000;

function base64Url(bytes: ArrayBuffer): string {
  let text = '';
  for (const byte of new Uint8Array(bytes)) text += String.fromCharCode(byte);
  return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function verifyEdgeTicket(ticket: string, secret: string, now = Date.now()): Promise<boolean> {
  const key = String(secret || '').trim();
  const parts = String(ticket || '').trim().split('.');
  if (!key || parts.length !== 4 || parts[0] !== 'e1') return false;
  const [version, expiresText, nonce, mac] = parts as [string, string, string, string];
  const expires = Number(expiresText);
  if (!Number.isFinite(expires) || expires <= now || expires > now + MAX_TICKET_LIFETIME_MS) return false;
  if (!nonce || !mac) return false;

  const encoder = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey('raw', encoder.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const expected = base64Url(await crypto.subtle.sign('HMAC', cryptoKey, encoder.encode(`${version}.${expiresText}.${nonce}`)));
  if (expected.length !== mac.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i += 1) diff |= expected.charCodeAt(i) ^ mac.charCodeAt(i);
  return diff === 0;
}
