/**
 * Trang Admin hoặc nhân sự có quyền báo cáo / xếp lịch đang mở thì tự thấy dữ liệu mới: mỗi phút hỏi gói R2 1 lần, chỉ khi cửa sổ đang hiện, không gọi Google.
 * Có gói mới: Admin báo số và tên ngay; việc vẽ lại trang chờ lúc người dùng không gõ, không mở hộp, không lưu dở.
 */
import { peekWorkcal, type WorkcalResult } from '../workcal-edge-client';
import { scheduleState } from './admin-schedule';
import { isStaffBusy } from './admin-staff';
import { announce } from './leave-news';
import { getPage, manageResult } from './page-store';

type Bundle = WorkcalResult<'admin' | 'report'>;

const EVERY_MS = 60_000;
/** Vừa bấm, cuộn hay gõ thì chờ chừng này mới vẽ lại. */
const CALM_MS = 3000;
/** Con trỏ còn nằm trong ô chữ thì chờ lâu hơn: có thể đang nghĩ dở câu. */
const TYPING_MS = 60_000;

let touchedAt = 0;
let waiting: Bundle | null = null;
let known = '';
let askedAt = Date.now();
let asking = false;

function isTyping(): boolean {
  const at = document.activeElement;
  return document.hasFocus() && (at instanceof HTMLTextAreaElement || at instanceof HTMLSelectElement || (at instanceof HTMLInputElement && !['checkbox', 'radio', 'button'].includes(at.type)));
}
const isCalm = () =>
  !document.querySelector('dialog[open]') && !scheduleState().busy && !isStaffBusy() && Date.now() - touchedAt >= (isTyping() ? TYPING_MS : CALM_MS);

const later = (a: string, b: string) => ((Date.parse(a) || 0) >= (Date.parse(b) || 0) ? a : b);
const activeKind = (): 'admin' | 'report' => (getPage().mode === 'admin' ? 'admin' : 'report');
const shown = () => manageResult();
const content = ({ data }: Bundle) => JSON.stringify({ ...data, generatedAt: 0 });

/** Vẽ lại mà chỗ đang xem đứng yên, dù khung phía trên cao hơn hay thấp đi. Ô đang chọn bị vẽ lại thì chọn lại. */
function steady(draw: () => void): void {
  const root = document.documentElement;
  const anchor = document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest<HTMLElement>('.adm-box, .adm-strip');
  const top = anchor?.getBoundingClientRect().top;
  const active = document.activeElement as HTMLElement | null;
  root.style.overflowAnchor = 'none'; // Trình duyệt cũng tự bù thì thành bù 2 lần
  draw();
  if (anchor?.isConnected && top !== undefined) scrollBy({ top: anchor.getBoundingClientRect().top - top, behavior: 'instant' });
  if (active?.id && !active.isConnected) document.getElementById(active.id)?.focus({ preventScroll: true });
  requestAnimationFrame(() => (root.style.overflowAnchor = ''));
}

/** draw: đưa gói mới lên trang. sameContent = nội dung y như đang hiện, chỉ cần đổi giờ cập nhật. */
export function startLive(draw: (result: Bundle, sameContent: boolean) => void): void {
  const put = () => {
    const now = shown();
    if (!now) {
      waiting = null;
      known = '';
      return;
    }
    if (!waiting) return;
    if (Date.parse(now.publishedAt) >= Date.parse(waiting.publishedAt)) return void (waiting = null);
    if (document.hidden || !isCalm()) return;
    const next = waiting;
    waiting = null;
    steady(() => draw(next, false));
  };

  const ask = async () => {
    const now = shown();
    const kind = activeKind();
    if (asking || document.hidden || !now) return;
    asking = true;
    askedAt = Date.now();
    try {
      known = later(known, now.publishedAt);
      const next = await peekWorkcal(kind, known);
      const latest = shown();
      if (!next || !latest || activeKind() !== kind) return;
      known = next.publishedAt;
      if (next.data.generatedAt < latest.data.generatedAt) return; // Trang đã có bản mới hơn đọc thẳng từ Google
      if (content(next) === content(latest)) return draw(next, true); // File 2 đẩy định kỳ, không có gì đổi: không vẽ lại
      waiting = next;
      if (kind === 'admin') announce(next as WorkcalResult<'admin'>);
      put();
    } finally {
      asking = false;
    }
  };

  for (const type of ['pointerdown', 'keydown', 'input', 'wheel', 'touchmove']) window.addEventListener(type, () => (touchedAt = Date.now()), { capture: true, passive: true });
  window.setInterval(() => {
    if (document.hidden) return;
    put();
    if (Date.now() - askedAt >= EVERY_MS) void ask();
  }, 1000);
}
