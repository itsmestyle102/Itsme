import { cleanKolCode, getKolCode } from './attribution';

const EXISTING_KOL_TAG_RE = /\[Ưu đãi KOL:\s*[A-Z0-9][A-Z0-9_-]{0,23}\s*\]/i;

/**
 * Gắn thẻ `[Ưu đãi KOL: MÃ]` vào tin nhắn Zalo soạn sẵn.
 * - Không có mã KOL: trả nguyên chuỗi gốc.
 * - Đã có thẻ `[Ưu đãi KOL: ...]`: không thêm lần hai.
 */
export function withKolTag(message: string, explicitCode?: string): string {
  const msg = String(message ?? '');
  const code =
    explicitCode !== undefined ? cleanKolCode(explicitCode) : cleanKolCode(getKolCode());
  if (!code) return msg;
  if (EXISTING_KOL_TAG_RE.test(msg)) return msg;

  const tag = `[Ưu đãi KOL: ${code}]`;
  const trimmedEnd = msg.replace(/[ \t]+$/, '');
  if (!trimmedEnd) return tag;

  const hasNewline = trimmedEnd.includes('\n');
  const cleanBody = hasNewline ? trimmedEnd.replace(/\n+$/, '') : trimmedEnd;
  return `${cleanBody}${hasNewline ? '\n' : ' '}${tag}`;
}
