/**
 * Thoát cửa sổ lịch làm việc.
 * - Chưa sửa gì: ESC hoặc nút Đóng là đóng ngay, không hỏi.
 * - Đang sửa dở: hỏi "Lưu rồi thoát?". Lưu lỗi thì ở lại, không mất nội dung.
 *
 * Mỗi khung có ô nhập liệu tự khai báo 1 lần:
 *   const stop = trackChanges({ label: 'đăng ký nghỉ của Lan', isDirty: () => ..., save: async () => ... });
 * Khung bị gỡ khỏi trang thì gọi stop().
 */
export interface ChangeSource {
  /** Tên phần đang sửa dở, hiện trong hộp hỏi. Dùng getter nếu tên thay đổi theo người đang chọn. */
  label: string;
  /** Khung này sửa thứ mà việc xếp lịch cả tuần dùng tới: 'table' = chính bảng lịch, 'input' = đơn nghỉ, nhân sự, quy tắc. */
  feeds?: 'table' | 'input';
  isDirty(): boolean;
  /**
   * Lưu phần đang sửa. Chưa lưu được thì ném Error có câu báo cho người dùng (NeedStaffError của postAsStaff dùng được luôn).
   * Quầy chung thiếu mật khẩu riêng: postAsStaff tự mở hộp nhân sự nổi trên hộp hỏi này.
   */
  save(): Promise<void>;
}

const sources = new Set<ChangeSource>();
const dirtySources = () => [...sources].filter((s) => s.isDirty());

export function trackChanges(source: ChangeSource): () => void {
  sources.add(source);
  return () => void sources.delete(source);
}

export const hasUnsavedChanges = () => dirtySources().length > 0;
/** Tên các phần sửa dở có ảnh hưởng tới việc xếp lịch. */
export const unsavedFeeds = (kind?: ChangeSource['feeds']) => dirtySources().filter((s) => s.feeds && (!kind || s.feeds === kind)).map((s) => s.label);

let leaving = false;
let saving = false;
let fallbackUrl = '/';
let ask: HTMLDialogElement | null = null;

function leave(): void {
  leaving = true; // beforeunload không hỏi lại lần nữa
  window.close();
  // Trình duyệt không cho tự đóng tab do người dùng tự mở: quay về trang quầy / quản trị
  window.setTimeout(() => {
    if (!window.closed) window.location.href = fallbackUrl;
  }, 300);
}

function buildDialog(): HTMLDialogElement {
  const dialog = document.createElement('dialog');
  dialog.setAttribute('aria-labelledby', 'wc-exit-title');
  dialog.className =
    'm-auto w-[min(28rem,calc(100vw-1.5rem))] rounded-2xl border-2 border-amber-400/60 bg-paper p-5 text-ink shadow-2xl backdrop:bg-black/65';
  dialog.innerHTML = `
    <h2 id="wc-exit-title" class="font-display text-lg font-semibold">Bạn có thay&nbsp;đổi chưa&nbsp;lưu. Lưu rồi thoát?</h2>
    <p data-exit-what class="mt-1 text-sm text-muted"></p>
    <p data-exit-error role="alert" class="mt-3 hidden rounded-xl border border-red-500/60 bg-red-500/15 px-3 py-2 text-sm"></p>
    <div class="mt-4 flex flex-wrap items-center gap-2">
      <button type="button" data-exit="yes" class="cursor-pointer rounded-full bg-amber-400 px-4 py-2 text-sm font-bold text-stone-950 hover:opacity-90 disabled:cursor-wait disabled:opacity-60"></button>
      <button type="button" data-exit="no" class="cursor-pointer rounded-full border border-rule px-4 py-2 text-sm font-semibold hover:border-accent">Không, ở&nbsp;lại làm&nbsp;tiếp</button>
      <button type="button" data-exit="drop" class="cursor-pointer px-2 py-2 text-xs text-muted underline-offset-2 hover:underline disabled:cursor-wait disabled:opacity-60">Thoát không&nbsp;lưu</button>
    </div>`;
  dialog.addEventListener('click', (e) => {
    const choice = (e.target as Element).closest<HTMLElement>('[data-exit]')?.dataset.exit;
    if (choice === 'yes') void saveAndLeave();
    else if (choice === 'no') dialog.close();
    else if (choice === 'drop') leave();
  });
  document.body.append(dialog);
  return dialog;
}

function paint(error = ''): void {
  const pick = <T extends HTMLElement>(sel: string) => ask!.querySelector<T>(sel)!;
  const yes = pick<HTMLButtonElement>('[data-exit="yes"]');
  yes.disabled = saving;
  yes.textContent = saving ? '⏳ Đang lưu...' : 'Có, lưu & thoát';
  pick<HTMLButtonElement>('[data-exit="drop"]').disabled = saving;
  pick('[data-exit-what]').textContent = `Đang sửa: ${dirtySources().map((s) => s.label).join(', ')}.`;
  const box = pick('[data-exit-error]');
  box.textContent = error;
  box.classList.toggle('hidden', !error);
}

async function saveAndLeave(): Promise<void> {
  if (saving) return;
  saving = true;
  paint();
  let error = '';
  try {
    for (const source of dirtySources()) await source.save();
    if (hasUnsavedChanges()) error = 'Vẫn còn phần chưa lưu được. Bạn kiểm tra lại giúp nhé.';
  } catch (err) {
    error = (err instanceof Error && err.message) || 'Chưa lưu được. Nội dung vẫn còn, hãy thử lại.';
  }
  saving = false;
  if (!error && ask!.open) return leave(); // Hộp đã đóng trong lúc lưu nghĩa là người dùng chọn ở lại
  if (ask!.open) paint(error);
}

/** Nút Đóng và phím ESC cùng đi qua đây. */
export function requestExit(): void {
  if (!hasUnsavedChanges()) return leave();
  ask ??= buildDialog();
  paint();
  if (!ask.open) ask.showModal();
  ask.querySelector<HTMLElement>('[data-exit="yes"]')!.focus();
}

/** Gọi 1 lần cho cả trang. exitUrl: nơi quay về khi trình duyệt không cho tự đóng cửa sổ. */
export function setupWindowGuard(exitUrl: string): void {
  fallbackUrl = exitUrl;
  // Bắt ở pha capture để thấy hộp <dialog> còn mở trước khi ESC đóng nó: ESC đó chỉ đóng hộp, không đóng cửa sổ
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Escape' || e.repeat || e.isComposing || document.querySelector('dialog[open]')) return;
      e.preventDefault();
      requestExit();
    },
    true,
  );
  window.addEventListener('beforeunload', (e) => {
    if (!leaving && hasUnsavedChanges()) e.preventDefault();
  });
  window.addEventListener('pageshow', () => (leaving = false));
}
