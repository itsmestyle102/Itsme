/**
 * Ô mật khẩu không dùng type="password" để Chrome/trình duyệt không hiện gợi ý lưu hoặc tự điền.
 * Dùng lại guardMaskedInput / maskedValue / clearMasked của utils/masked-input.ts.
 *
 * Thẻ dùng:
 * <input type="text" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" data-1p-ignore data-lpignore="true" data-secret class={maskedClass} />
 */
import { clearMasked, guardMaskedInput, maskedClass, maskedValue } from './masked-input';

export { maskedClass };

const DISC_CLASS = '[-webkit-text-security:disc]';
const bound = new WeakSet<HTMLInputElement>();

let cachedSupport: boolean | null = null;
function supportsTextSecurity(): boolean {
  if (cachedSupport !== null) return cachedSupport;
  cachedSupport =
    typeof CSS !== 'undefined' &&
    typeof CSS.supports === 'function' &&
    CSS.supports('-webkit-text-security', 'disc');
  return cachedSupport;
}

/** Gọi 1 lần cho mỗi ô mật khẩu: chặn trình duyệt tự điền; trình duyệt không hỗ trợ CSS che thì lùi về type="password". */
export function setupSecret(input: HTMLInputElement | null): void {
  if (!input || bound.has(input)) return;
  bound.add(input);
  guardMaskedInput(input);
  if (supportsTextSecurity()) {
    input.classList.add(DISC_CLASS);
  } else {
    input.type = 'password';
  }
  input.form?.addEventListener('reset', () => {
    clearSecret(input);
    showSecret(input, false);
  });
}

/** Bật / tắt hiện chữ trong ô mật khẩu (không đổi sang type="password" khi trình duyệt hỗ trợ CSS che). */
export function showSecret(input: HTMLInputElement | null, visible: boolean): void {
  if (!input) return;
  if (supportsTextSecurity()) {
    input.classList.toggle(DISC_CLASS, !visible);
  } else {
    input.type = visible ? 'text' : 'password';
  }
}

/** Kiểm tra ô mật khẩu hiện đang hiển thị chữ rõ hay đang che dấu chấm. */
export function isSecretVisible(input: HTMLInputElement | null): boolean {
  if (!input) return false;
  return supportsTextSecurity() ? !input.classList.contains(DISC_CLASS) : input.type !== 'password';
}

/** Giá trị mật khẩu do chính người dùng nhập (bỏ qua phần trình duyệt tự điền). */
export const secretValue = maskedValue;

/** Xóa sạch ô mật khẩu lẫn bộ nhớ riêng của masked-input. */
export function clearSecret(input: HTMLInputElement | null): void {
  if (input) clearMasked(input);
}
