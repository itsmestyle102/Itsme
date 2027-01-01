/**
 * Khóa chờ số mới của /admin, /admin1. Trong lúc chờ: các bảng chỉ xem (để số cũ không bao giờ lưu đè số mới),
 * dải báo luôn nằm trên màn hình, bấm vào nút nào cũng có trả lời. Nút chỉ để mở khung (OPEN_LATER) thì nhớ lại,
 * có số mới là tự mở. Lấy số mới bị lỗi thì tự thử lại, không khóa luôn.
 */
const OPEN_LATER = '[data-em-modal], #em-open-fullscreen-btn, #svcfg-open-email-modal-btn, #svm-open-bday-email-btn';
const RETRY_SECONDS = [5, 10, 20, 40, 60];
const SLOW_SECONDS = 15;

export interface AdminWait {
  /** Khóa cả trang: chưa có số liệu nào để xem */
  begin: () => void;
  /** Đang hiện bản chép lúc `at`, chờ số mới */
  viewing: (at: number) => void;
  /** Chưa lấy được số mới: báo và tự thử lại */
  failed: () => void;
  /** Đang hiện bản chép thì tải lại ngay và trả về true */
  reloadNow: () => boolean;
  done: () => void;
  /** Giờ của bản chép đang hiện, 0 = không phải bản chép */
  copyAt: () => number;
}

export function mountAdminWait(deps: {
  dashboard: HTMLElement;
  isEn: () => boolean;
  toast: (msg: string) => void;
  /** Lấy số mới. Xong phải gọi done() hoặc failed() */
  reload: () => void;
}): AdminWait {
  const { dashboard, isEn, toast } = deps;
  const strip = document.getElementById('adm-view-only')!;
  const text = document.getElementById('adm-view-only-text')!;
  const clock = document.getElementById('adm-view-only-clock')!;
  const retryBtn = document.getElementById('adm-view-only-retry')!;
  const t = (vi: string, en: string) => (isEn() ? en : vi);

  let at = 0;
  let state: 'open' | 'loading' | 'failed' = 'open';
  let since = 0;
  let tries = 0;
  let retryAt = 0;
  let timer = 0;
  let wanted: { btn: HTMLElement; html: string } | null = null;

  function forget(): HTMLElement | null {
    const btn = wanted?.btn ?? null;
    if (wanted) wanted.btn.innerHTML = wanted.html;
    wanted = null;
    return btn;
  }

  function paint() {
    const now = Date.now();
    if (state === 'failed') {
      const left = Math.max(0, Math.ceil((retryAt - now) / 1000));
      if (!left) return reload();
      clock.textContent = t(`Tự thử lại sau ${left} giây.`, `Trying again in ${left}s.`);
      return;
    }
    const waited = Math.round((now - since) / 1000);
    clock.textContent =
      waited < SLOW_SECONDS
        ? t(`(${waited} giây)`, `(${waited}s)`)
        : t(`(${waited} giây, máy chủ đang chậm hơn mọi khi)`, `(${waited}s, the server is slower than usual)`);
  }

  function show(next: 'loading' | 'failed') {
    if (next !== state) since = Date.now();
    state = next;
    dashboard.inert = !at;
    dashboard.classList.add('adm-waiting');
    dashboard.querySelectorAll<HTMLElement>('[data-adm-panel]').forEach((p) => (p.inert = true));
    strip.style.top = `${(document.querySelector('header')?.offsetHeight || 0) + 6}px`;
    strip.classList.remove('hidden');
    retryBtn.classList.toggle('hidden', next !== 'failed');
    const when = at ? new Date(at).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : '';
    text.textContent = !at
      ? t('⏳ Đang tải số liệu, xong là bấm được ngay.', '⏳ Loading data, buttons open as soon as it is done.')
      : next === 'failed'
        ? t(`⚠️ Chưa lấy được số mới nên chưa sửa được. Đang xem số liệu lúc ${when}.`, `⚠️ Could not get the latest data, editing is still closed. Showing data from ${when}.`)
        : t(`⏳ Đang lấy số mới, xong là sửa được ngay. Đang xem số liệu lúc ${when}.`, `⏳ Getting the latest data, editing opens right after. Showing data from ${when}.`);
    window.clearInterval(timer);
    timer = window.setInterval(() => (dashboard.isConnected ? paint() : stop()), 1000);
    paint();
  }

  function stop() {
    window.clearInterval(timer);
    state = 'open';
  }

  function reload() {
    show('loading');
    deps.reload();
  }

  function reloadNow() {
    if (!at || state === 'open') return false;
    if (state === 'failed') reload();
    else toast(t('⏳ Đang lấy số mới rồi, bạn đợi thêm vài giây nhé.', '⏳ Already getting the latest data, please wait a few seconds.'));
    return true;
  }

  /** Bảng đang khóa (inert) thì trình duyệt đưa cú bấm cho khung bọc ngoài: tự dò xem bấm trúng nút nào. */
  function onClick(ev: MouseEvent) {
    if (state === 'open' || !(ev.target instanceof Node) || !ev.target.contains(dashboard)) return;
    const hit = [...dashboard.querySelectorAll<HTMLElement>('button, a, input, select, textarea, label, summary')].find((el) => {
      if (!el.closest('[inert]') || !el.offsetParent) return false;
      const r = el.getBoundingClientRect();
      return ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom;
    });
    if (!hit) return;
    if (state === 'failed') reload();
    if (!hit.matches(OPEN_LATER)) {
      toast(t('⏳ Đang lấy số mới, chưa bấm được. Dải màu vàng phía trên tắt là bấm được.', '⏳ Getting the latest data. You can use this once the yellow bar above is gone.'));
      return;
    }
    forget();
    wanted = { btn: hit, html: hit.innerHTML };
    hit.textContent = t('⏳ Đang mở...', '⏳ Opening...');
    toast(t('⏳ Đang lấy số mới, khung sửa sẽ tự mở khi xong.', '⏳ Getting the latest data, the editor opens by itself when done.'));
  }
  document.addEventListener('click', onClick);
  document.addEventListener(
    'astro:before-swap',
    () => {
      stop();
      document.removeEventListener('click', onClick);
    },
    { once: true },
  );
  retryBtn.addEventListener('click', () => void reloadNow());

  return {
    begin() {
      at = 0;
      tries = 0;
      show('loading');
    },
    viewing(copyAt) {
      at = copyAt;
      show('loading');
    },
    failed() {
      retryAt = Date.now() + RETRY_SECONDS[Math.min(tries++, RETRY_SECONDS.length - 1)] * 1000;
      show('failed');
    },
    reloadNow,
    done() {
      stop();
      at = 0;
      tries = 0;
      dashboard.inert = false;
      dashboard.classList.remove('adm-waiting');
      dashboard.querySelectorAll<HTMLElement>('[data-adm-panel]').forEach((p) => (p.inert = false));
      strip.classList.add('hidden');
      const btn = forget();
      if (btn?.offsetParent) btn.click();
    },
    copyAt: () => at,
  };
}
