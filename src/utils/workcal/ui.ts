/** Mảnh giao diện dùng chung của các khung quản trị ở /lich-lam-viec: tạo thẻ, khung thông báo, hộp hỏi lại, định dạng ngày giờ. */
export type Tone = 'ok' | 'warn' | 'error' | 'info';

const TONES: Record<Tone, string> = {
  ok: 'border-emerald-500/60 bg-emerald-500/15',
  warn: 'border-amber-500/60 bg-amber-400/15',
  error: 'border-red-500/60 bg-red-500/15',
  info: 'border-rule bg-paper',
};
export const pillClass =
  'inline-flex cursor-pointer items-center gap-1 rounded-full border border-rule bg-paper px-3 py-1.5 text-xs font-semibold text-ink hover:border-accent disabled:cursor-wait disabled:opacity-60';
export const mainClass =
  'inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full bg-amber-400 px-4 py-2 text-sm font-bold text-stone-950 hover:opacity-90 disabled:cursor-wait disabled:opacity-60';
export const inputClass =
  'w-full rounded-xl border border-rule bg-paper px-3 py-2 text-base text-ink placeholder:text-muted/70 focus:border-amber-400 focus:outline-none disabled:opacity-60 sm:text-sm';

export const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
export const errorText = (err: unknown) => (err instanceof Error && err.message) || 'Chưa làm được. Vui lòng thử lại.';
export const toast = (text: string) => (window as any).__ITSME_SHOW_TOAST__?.(text);

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  node.append(...children);
  return node;
}

export function button(label: string, run: () => void, className = pillClass): HTMLButtonElement {
  const node = el('button', className, label);
  node.type = 'button';
  node.addEventListener('click', run);
  return node;
}

/** Khung thông báo ngay tại chỗ, kèm nút làm tiếp nếu có. Chữ rỗng là ẩn. Class viết sẵn trên thẻ (vd. mb-4) được giữ. */
export function notice(box: HTMLElement, text: string, tone: Tone = 'error', ...actions: HTMLElement[]): void {
  box.hidden = !text;
  box.dataset.base ??= box.className;
  box.className = `${box.dataset.base} rounded-xl border px-3 py-2 text-sm text-ink ${TONES[tone]}`;
  box.replaceChildren(el('p', 'whitespace-pre-line break-words', text));
  if (actions.length) box.append(el('div', 'mt-2 flex flex-wrap gap-2', ...actions));
}

/** Câu báo đã lưu kèm lời nhắc của máy chủ: notice(box, ...savedNote(message, warnings)). */
export const savedNote = (message: string, warnings: string[]): [text: string, tone: Tone] => [
  [`✅ ${message}`, ...warnings.map((w) => `⚠️ ${w}`)].join('\n'),
  warnings.length ? 'warn' : 'ok',
];

/** 'yyyy-MM-dd' thành 'dd/MM/yyyy'. Dạng khác thì giữ nguyên. */
export const showDay = (day: unknown) => String(day ?? '').replace(/^(\d{4})-(\d{2})-(\d{2})$/, '$3/$2/$1');

/** 'yyyy-MM-dd HH:mm:ss' (giờ Việt Nam) hoặc chuỗi ISO thành 'HH:mm dd/MM/yyyy'. */
export function showTime(time: unknown): string {
  const text = String(time ?? '');
  if (/T.*Z$/.test(text)) {
    return new Date(text).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' });
  }
  return text.replace(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}:\d{2}).*$/, '$4 $3/$2/$1');
}

/** Hôm nay ở Việt Nam, dạng yyyy-MM-dd cho ô chọn ngày. */
export const todayIso = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());

/** Chép vào bộ nhớ tạm. Trả false khi trình duyệt không cho: nơi gọi phải để người dùng tự bôi đen chép. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export interface Question {
  title: string;
  /** Hậu quả, viết bằng lời thường. */
  text: string;
  /** Ô nhập hoặc bảng đối chiếu nằm dưới câu hỏi. */
  body?: HTMLElement;
  yes: string;
  no?: string;
  /** Chữ trên nút trong lúc chờ, khi việc này lâu hơn thường lệ. */
  doing?: string;
  /** Ném Error thì hộp ở lại và hiện câu báo. */
  run(): Promise<void>;
  /** Lỗi xảy ra khi hộp đã đóng. */
  onError(message: string): void;
}

let box: HTMLDialogElement | null = null;
let running = false;

/** Hỏi lại 1 lần trước việc khó lùi. Đang gửi lệnh thì không cho đóng và không cho bấm lần hai. */
export function askAgain(q: Question): void {
  if (running) return;
  if (!box) {
    box = el('dialog', 'm-auto max-h-[90dvh] w-[min(34rem,calc(100vw-1.5rem))] overflow-y-auto rounded-2xl border-2 border-amber-400/60 bg-paper p-5 text-ink shadow-2xl backdrop:bg-black/65');
    box.id = 'wc-ask';
    box.setAttribute('aria-labelledby', 'wc-ask-title');
    box.addEventListener('cancel', (e) => running && e.preventDefault());
    box.addEventListener('close', () => {
      running = false; // Trang bị khóa giữa lúc gửi thì hộp cũng bị đóng
      box!.replaceChildren();
    });
    document.body.append(box);
  }
  const dialog = box;
  const title = el('h2', 'font-display text-lg font-semibold', q.title);
  title.id = 'wc-ask-title';
  const error = el('div');
  error.setAttribute('role', 'alert');
  error.hidden = true;
  const no = button(q.no || 'Không, quay lại', () => dialog.close(), pillClass + ' !px-4 !py-2 !text-sm');
  const yes = button(q.yes, () => void press(), mainClass);
  yes.dataset.askYes = '';
  const wrap = el('div', 'space-y-3', title, el('p', 'whitespace-pre-line text-sm', q.text), ...(q.body ? [q.body] : []), error, el('div', 'flex flex-wrap gap-2 pt-1', yes, no));

  async function press() {
    if (running) return;
    running = true;
    yes.disabled = no.disabled = true;
    yes.textContent = q.doing || '⏳ Đang lưu, có thể mất 5 đến 15 giây...';
    error.hidden = true;
    let failed = '';
    try {
      await q.run();
    } catch (err) {
      failed = errorText(err);
    }
    if (!wrap.isConnected) return failed ? q.onError(failed) : undefined;
    running = false;
    if (!failed) return dialog.close();
    yes.disabled = no.disabled = false;
    yes.textContent = q.yes;
    notice(error, failed);
  }

  dialog.replaceChildren(wrap);
  dialog.showModal();
}
