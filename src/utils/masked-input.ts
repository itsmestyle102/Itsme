/**
 * Ô dán khóa (khóa AI, khóa gửi Email): che bằng CSS thay vì type="password".
 * Ô type="password" làm trình duyệt tự điền mật khẩu đã lưu vào đó, rồi trang tưởng người dùng vừa nhập khóa mới.
 * Thẻ dùng: <input type="text" autocomplete="off" spellcheck="false" data-1p-ignore data-lpignore="true" class={maskedClass}>
 */
export const maskedClass = '[-webkit-text-security:disc] placeholder:[-webkit-text-security:none]';

/** Nội dung do chính người dùng gõ, dán hoặc xóa. */
const typed = new WeakMap<HTMLInputElement, string>();

/** Gọi 1 lần cho mỗi ô: thứ trình duyệt hay tiện ích tự điền bị trả lại như cũ. */
export function guardMaskedInput(input: HTMLInputElement | null): void {
  if (!input || typed.has(input)) return;
  input.value = '';
  typed.set(input, '');
  input.addEventListener('input', (e) => {
    // Gõ, dán, kéo thả luôn có inputType. Trình duyệt tự điền thì không có, hoặc là insertReplacementText
    const how = e.isTrusted ? (e as InputEvent).inputType : '';
    if (how && how !== 'insertReplacementText') typed.set(input, input.value);
    else input.value = typed.get(input)!;
  });
}

/** Khóa người dùng vừa nhập. Không đọc thẳng input.value vì trong đó có thể là phần tự điền. */
export const maskedValue = (input: HTMLInputElement | null): string => ((input && typed.get(input)) || '').trim();

export function clearMasked(input: HTMLInputElement): void {
  input.value = '';
  if (typed.has(input)) typed.set(input, '');
}
