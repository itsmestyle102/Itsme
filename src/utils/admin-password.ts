/**
 * Khung đổi mật khẩu Admin (AdminPasswordDialog.astro). Máy chủ quyết định mọi thứ: adminPwInfo, adminPwSendCode, adminPwApply, adminPwRootReset (file 30).
 * Câu chữ ở đây không nói mật khẩu gốc hay dữ liệu cất ở đâu, vì admin phụ cũng thấy.
 */
import { clearSecret, isSecretVisible, secretValue, setupSecret, showSecret } from './pw-field';

const MAX_EMAILS = 5;

export interface AdminPasswordOptions {
  webhook: string;
  /** Phiên admin đang dùng, rỗng khi đang ở màn đăng nhập. */
  getToken: () => string;
  /** Vừa vào bằng mật khẩu gốc. */
  byRoot: () => boolean;
  isEn: () => boolean;
  /** Mật khẩu đã đổi: res = { token, adminReadKey, expiresIn }. wasIn: trước đó đã ở trong trang. */
  onChanged: (res: any, wasIn: boolean) => void;
}

export function mountAdminPassword(opts: AdminPasswordOptions): { open: () => void; close: () => void } {
  const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
  const dialog = $<HTMLDivElement>('apw-dialog');
  const msg = $('apw-msg');
  const rootForm = $<HTMLFormElement>('apw-root');
  const sendBtn = $<HTMLButtonElement>('apw-send');
  const codeForm = $<HTMLFormElement>('apw-code');
  const codeNote = $('apw-code-note');
  const mailBox = $('apw-mails');
  const mailList = $('apw-mail-list');
  const mailForm = $<HTMLFormElement>('apw-mail-form');
  const mailAdd = $<HTMLInputElement>('apw-mail-add');
  const mailCode = $<HTMLFormElement>('apw-mail-code');
  const secrets = ['apw-root-old', 'apw-root-new', 'apw-code-new'].map((id) => $<HTMLInputElement>(id));
  const numbers = ['apw-code-num', 'apw-mail-num'].map((id) => $<HTMLInputElement>(id));
  const noteHtml = codeNote.innerHTML;
  const t = (vi: string, en: string) => (opts.isEn() ? en : vi);

  let ticket = '';
  let mailTicket = '';
  let emails: string[] = [];
  let opened = 0; // tăng mỗi lần mở / đóng: câu trả lời tới trễ của lần trước bị bỏ

  // Đưa ra ngoài cùng để không bị khung nào của trang che; rời trang thì gỡ
  document.body.appendChild(dialog);
  document.addEventListener('astro:before-swap', () => dialog.remove(), { once: true });
  secrets.forEach(setupSecret);

  function say(text: string, kind: 'ok' | 'err' = 'err') {
    msg.textContent = text;
    msg.className = `rounded-xl border px-3.5 py-2.5 text-sm leading-relaxed ${
      !text ? 'hidden' : kind === 'ok' ? 'border-emerald-500/45 bg-emerald-500/12 text-emerald-400' : 'border-red-500/45 bg-red-500/12 text-red-400'
    }`;
    if (text) msg.scrollIntoView({ block: 'nearest' });
  }

  async function ask(action: string, data: Record<string, unknown> = {}): Promise<any> {
    const res = await fetch(opts.webhook, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, token: opts.getToken() || undefined, data }),
    })
      .then((r) => r.json())
      .catch(() => null);
    if (!res) throw new Error(t('Mạng đang chập chờn, bạn bấm lại giúp nhé.', 'Connection problem, please try again.'));
    if (!res.ok) throw new Error(res.error || t('Chưa làm được, bạn thử lại sau ít phút.', 'Could not finish, please try again shortly.'));
    return res;
  }

  /** Khóa nút, hiện "đang...", báo lỗi trong khung. Đóng khung giữa chừng thì bỏ kết quả. */
  async function run(btn: HTMLButtonElement, busy: string, job: () => Promise<any>, done: (res: any) => void) {
    if (btn.disabled) return;
    const mine = opened;
    const label = btn.innerHTML;
    btn.disabled = true;
    btn.textContent = `⏳ ${busy}`;
    say('');
    try {
      const res = await job();
      // Mật khẩu đã đổi thật thì phiên mới vẫn phải được nhận, dù khung đã đóng
      if (mine === opened || res?.token) done(res);
    } catch (err: any) {
      if (mine === opened) say(err?.message || 'Lỗi');
    } finally {
      btn.disabled = false;
      btn.innerHTML = label;
    }
  }

  const submitOf = (form: HTMLFormElement) => form.querySelector<HTMLButtonElement>('[type="submit"]')!;

  function sentNote(sentTo: unknown): string {
    const to = Array.isArray(sentTo) ? sentTo.join(', ') : '';
    return t(
      `Đã gửi mã tới ${to}. Mã dùng được 10 phút, không thấy thì tìm trong mục Spam.`,
      `Code sent to ${to}. It works for 10 minutes; check Spam if you can't see it.`,
    );
  }

  function changed(res: any) {
    const wasIn = Boolean(opts.getToken());
    close();
    opts.onChanged(res, wasIn);
  }

  function renderMails() {
    mailList.replaceChildren(
      ...emails.map((email, i) => {
        const li = document.createElement('li');
        li.className = 'flex items-center justify-between gap-2 rounded-xl border border-rule bg-paper px-3 py-2';
        const name = document.createElement('span');
        name.className = 'min-w-0 text-[13px] [overflow-wrap:anywhere]';
        name.textContent = email;
        li.append(name);
        if (i === 0) {
          const tag = document.createElement('span');
          tag.className = 'shrink-0 text-xs text-muted';
          tag.textContent = t('Chính', 'Main');
          li.append(tag);
        } else {
          const del = document.createElement('button');
          del.type = 'button';
          del.className = 'shrink-0 cursor-pointer rounded-full px-2 py-1 text-xs text-red-400 hover:bg-red-500/15';
          del.textContent = t('Bỏ', 'Remove');
          del.addEventListener('click', () => {
            emails.splice(i, 1);
            resetMailCode();
            renderMails();
          });
          li.append(del);
        }
        return li;
      }),
    );
  }

  /** Danh sách vừa đổi thì mã đã gửi cho danh sách trước không dùng được nữa. */
  function resetMailCode() {
    mailTicket = '';
    mailCode.classList.add('hidden');
  }

  async function loadInfo() {
    const mine = opened;
    try {
      const info = await ask('adminPwInfo');
      if (mine !== opened) return;
      emails = Array.isArray(info.emails) ? info.emails.slice() : [];
      renderMails();
      mailForm.classList.remove('hidden');
      rootForm.classList.toggle('hidden', !(info.rootResetOpen && (!info.hasDaily || opts.byRoot())));
    } catch (err: any) {
      if (mine === opened) mailList.textContent = err?.message || '';
    }
  }

  function open() {
    opened++;
    ticket = '';
    emails = [];
    say('');
    resetMailCode();
    secrets.forEach((el) => {
      clearSecret(el);
      showSecret(el, false);
    });
    [...numbers, mailAdd].forEach((el) => (el.value = ''));
    codeNote.innerHTML = noteHtml;
    codeForm.classList.add('hidden');
    sendBtn.classList.remove('hidden');
    rootForm.classList.add('hidden');
    mailForm.classList.add('hidden');
    mailList.textContent = '⏳';
    const inside = Boolean(opts.getToken());
    mailBox.classList.toggle('hidden', !inside);
    dialog.classList.remove('hidden');
    document.documentElement.style.overflow = 'hidden';
    dialog.scrollTop = 0;
    sendBtn.focus({ preventScroll: true });
    if (inside) void loadInfo();
  }

  function close() {
    opened++;
    dialog.classList.add('hidden');
    document.documentElement.style.overflow = '';
    secrets.forEach(clearSecret);
  }

  dialog.querySelector('[data-apw-close]')?.addEventListener('click', close);
  dialog.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      close();
    }
  });
  dialog.querySelectorAll<HTMLButtonElement>('[data-apw-eye]').forEach((btn) => {
    const input = $<HTMLInputElement>(btn.dataset.apwEye!);
    btn.addEventListener('click', () => {
      const show = !isSecretVisible(input);
      showSecret(input, show);
      btn.textContent = show ? t('Ẩn', 'Hide') : t('Hiện', 'Show');
    });
  });
  numbers.forEach((el) => el.addEventListener('input', () => (el.value = el.value.replace(/\D/g, '').slice(0, 6))));

  sendBtn.addEventListener('click', () =>
    run(sendBtn, t('Đang gửi mã...', 'Sending...'), () => ask('adminPwSendCode', { purpose: 'daily' }), (res) => {
      ticket = res.ticket;
      codeNote.textContent = sentNote(res.sentTo);
      sendBtn.classList.add('hidden');
      codeForm.classList.remove('hidden');
      numbers[0]!.focus();
    }),
  );

  codeForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const newPassword = secretValue(secrets[2]!);
    if (!newPassword) return say(t('Bạn gõ mật khẩu mới giúp nhé.', 'Please type the new password.'));
    void run(
      submitOf(codeForm),
      t('Đang đổi...', 'Saving...'),
      () =>
        ask('adminPwApply', { ticket, code: numbers[0]!.value, newPassword }).catch((err) => {
          // Mã hỏng hoặc hết hạn: mở lại nút gửi mã mới ngay tại chỗ
          sendBtn.classList.remove('hidden');
          throw err;
        }),
      changed,
    );
  });

  rootForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const rootPassword = secretValue(secrets[0]!);
    const newPassword = secretValue(secrets[1]!);
    if (!rootPassword || !newPassword) return say(t('Bạn gõ đủ 2 ô mật khẩu giúp nhé.', 'Please fill in both passwords.'));
    void run(submitOf(rootForm), t('Đang đặt...', 'Saving...'), () => ask('adminPwRootReset', { rootPassword, newPassword }), changed);
  });

  mailForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const extra = mailAdd.value.trim().toLowerCase();
    if (extra && !emails.includes(extra)) {
      if (emails.length >= MAX_EMAILS) return say(t(`Tối đa ${MAX_EMAILS} email.`, `Up to ${MAX_EMAILS} emails.`));
      emails.push(extra);
    }
    mailAdd.value = '';
    resetMailCode();
    renderMails();
    void run(submitOf(mailForm), t('Đang gửi mã...', 'Sending...'), () => ask('adminPwSendCode', { purpose: 'emails', emails }), (res) => {
      mailTicket = res.ticket;
      mailCode.classList.remove('hidden');
      say(sentNote(res.sentTo), 'ok');
      numbers[1]!.value = '';
      numbers[1]!.focus();
    });
  });

  mailCode.addEventListener('submit', (e) => {
    e.preventDefault();
    void run(submitOf(mailCode), t('Đang lưu...', 'Saving...'), () => ask('adminPwApply', { ticket: mailTicket, code: numbers[1]!.value }), (res) => {
      emails = Array.isArray(res.emails) ? res.emails.slice() : emails;
      resetMailCode();
      renderMails();
      say(t('✅ Đã lưu danh sách email nhận mã.', '✅ Email list saved.'), 'ok');
    });
  });

  return { open, close };
}
