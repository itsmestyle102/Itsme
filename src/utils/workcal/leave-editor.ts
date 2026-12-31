/**
 * Ô tích 21 ca + ghi chú của phiếu đăng ký nghỉ (WorkCalStaffView), dùng cho cả tuần tới lẫn nghỉ xa.
 * Đăng ký thật đổi ở nơi khác khi đang tích dở: conflict() hiện bản mới để người dùng tự chọn, không tự ghi đè bên nào.
 */
import { button, el, mainClass, pillClass, type Tone } from './ui';

export interface Draft {
  shifts: boolean[];
  note: string;
}
/** Bản trên máy chủ. raw giữ đúng từng ký tự ghi chú để máy chủ so sánh (data.base). */
export interface Saved extends Draft {
  raw: string;
}

export const NOTE_MAX = 300;
const DAYS = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ Nhật'];
const SHIFTS = [
  ['Sáng', '8h–12h'],
  ['Chiều', '14h–18h'],
  ['Tối', '18h–22h'],
];
const TONES: Record<Tone, string> = {
  ok: 'border-emerald-500/60 bg-emerald-500/15',
  warn: 'border-amber-500/60 bg-amber-400/15',
  error: 'border-red-500/60 bg-red-500/15',
  info: 'border-rule bg-paper',
};

export const num = (n: unknown) => (Number(n) || 0).toLocaleString('vi-VN', { maximumFractionDigits: 2 });

export function sayIn(box: HTMLElement, text: string, tone: Tone = 'error') {
  box.className = text ? `my-3 whitespace-pre-line rounded-xl border px-3 py-2 text-sm text-ink ${TONES[tone]}` : 'hidden';
  box.textContent = text;
}

export const toSaved = (shifts?: unknown, note?: unknown): Saved => {
  const raw = String(note ?? '');
  return {
    shifts: Array.from({ length: 21 }, (_, i) => Boolean(Array.isArray(shifts) && shifts[i])),
    note: raw.replace(/\r\n?/g, '\n').trim(),
    raw,
  };
};
export const same = (a: Draft, b: Draft) => a.note === b.note && a.shifts.every((v, i) => v === b.shifts[i]);

/** 7 ngày của tuần "dd/MM/yyyy đến dd/MM/yyyy". */
function weekDays(week: string): string[] {
  const [d, m, y] = week.slice(0, 10).split('/').map(Number);
  return DAYS.map((_, i) => {
    const day = new Date(Date.UTC(y, m - 1, d + i)).toISOString().slice(0, 10);
    return day.split('-').reverse().join('/');
  });
}

/** "Thứ 2: Sáng, Tối • Thứ 5: cả ngày • Ghi chú: ..." */
export function describe({ shifts, note }: Draft): string {
  const days = DAYS.flatMap((day, d) => {
    const off = SHIFTS.filter((_, s) => shifts[d * 3 + s]).map(([name]) => name);
    return off.length ? [`${day}: ${off.length === 3 ? 'cả ngày' : off.join(', ')}`] : [];
  });
  return [days.length ? days.join(' • ') : 'không nghỉ ca nào', note && `Ghi chú: ${note}`].filter(Boolean).join(' • ');
}

/** Đã qua hạn đăng ký tuần tới chưa. Tính theo giờ Việt Nam, không phụ thuộc giờ cài trên máy. */
export function pastDeadline(han: { isoThu?: unknown; gio?: unknown } = {}): boolean {
  const vn = new Date(Date.now() + 7 * 3600_000);
  const day = vn.getUTCDay() || 7;
  return day * 24 + vn.getUTCHours() >= Number(han.isoThu ?? 6) * 24 + Number(han.gio ?? 12);
}

/** Cùng cách tính với máy chủ, để báo vượt định mức ngay khi đang tích. */
function quotaOf(shifts: boolean[], rule: any = {}, fixed: boolean[] = []) {
  let days = 0;
  let canWork = 0;
  let count = 0;
  for (let d = 0; d < 7; d++) {
    let off = 0;
    for (let s = 0; s < 3; s++) {
      const idx = d * 3 + s;
      if (!fixed[idx] && shifts[idx]) off++;
    }
    count += off;
    days += off === 3 ? 1 : off === 2 ? 0.5 : 0;
    canWork += Math.min(2, 3 - off);
  }
  const limit = Number(rule.dinhMucNgay ?? 1);
  const over = !rule.khongApDung && (days > limit + 0.001 || (rule.nhomVaiTro === 'TTS' && canWork < Number(rule.soCaChuan || 0)));
  return { days, limit, over, count };
}

const GROUP_TEXT: Record<string, string> = {
  SANG: 'Bạn được ưu tiên xếp ca sáng.',
  CHIEU: 'Bạn được ưu tiên xếp ca chiều.',
  TOI: 'Bạn được ưu tiên xếp ca tối.',
};

export interface EditorHooks {
  onSave(): void;
  /** Định mức nghỉ của người trên phiếu. */
  rule(): any;
  /** Sau mỗi lần đổi ô tích hoặc ghi chú. */
  onEdit(): void;
  /** 21 ca nghỉ cố định do quản lý đặt (tích đỏ, không đổi được, không đưa vào shifts và không tính định mức). */
  fixed?(): boolean[];
  /** Chuyên ca ưu tiên: '' | 'SANG' | 'CHIEU' | 'TOI'. */
  shiftGroup?(): string;
}

const actionBars = new Set<HTMLElement>();
let keyboardBound = false;

function syncKeyboardBars(): void {
  if (typeof document === 'undefined') return;
  const active = document.activeElement;
  const typing = Boolean(
    active && active.matches('textarea, input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"])'),
  );
  const shrunk = Boolean(typeof window !== 'undefined' && window.visualViewport && window.visualViewport.height < window.innerHeight * 0.78);
  const kbOpen = typing || shrunk;
  actionBars.forEach((bar) => {
    bar.classList.toggle('max-sm:!static', kbOpen);
    bar.classList.toggle('max-sm:!shadow-none', kbOpen);
  });
}

function watchKeyboardBar(bar: HTMLElement): void {
  actionBars.add(bar);
  if (keyboardBound || typeof window === 'undefined') return;
  keyboardBound = true;
  document.addEventListener('focusin', syncKeyboardBars);
  document.addEventListener('focusout', () => window.setTimeout(syncKeyboardBars, 60));
  window.visualViewport?.addEventListener('resize', syncKeyboardBars);
}

export function makeEditor(host: HTMLElement, text: { save: string; note: string; hint: string }, hooks: EditorHooks) {
  let base = toSaved();
  let shifts = base.shifts.slice();
  let ready = false;
  let locked = false;
  let saving = false;
  /** Đang vẽ khung trống chờ dữ liệu. */
  let loading = '';
  /** Bản mới hơn ở máy chủ, khác với bản lúc bắt đầu sửa. */
  let newer: Saved | null = null;

  const readFixed = (): boolean[] => {
    const raw = hooks.fixed?.();
    return Array.from({ length: 21 }, (_, i) => Boolean(raw && raw[i]));
  };
  const cleanShifts = (list: boolean[], fx = readFixed()): boolean[] =>
    Array.from({ length: 21 }, (_, i) => !fx[i] && Boolean(list[i]));

  const grid = el('div', 'grid gap-2 lg:grid-cols-7');
  const fixedNote = el('p', 'hidden');
  const count = el('p', 'my-3 text-sm font-semibold');
  count.setAttribute('role', 'status');
  const note = el(
    'textarea',
    'w-full rounded-xl border border-rule bg-paper px-3 py-2 text-base text-ink placeholder:text-muted/70 focus:border-amber-400 focus:outline-none disabled:opacity-60 max-sm:min-h-[44px] sm:text-sm',
  );
  note.rows = 2;
  note.maxLength = NOTE_MAX;
  note.placeholder = text.hint;
  const mobileBrief = el('span', 'w-full text-xs font-semibold text-ink empty:hidden sm:hidden');
  const save = button(text.save, () => hooks.onSave(), `${mainClass} !px-5 !py-2.5 max-sm:min-h-[44px] max-sm:flex-1 max-sm:!px-3.5 [&[hidden]]:hidden`);
  const undo = button('↩️ Hoàn tác', () => editor.load(editor.week, base), `${pillClass} max-sm:min-h-[44px] [&[hidden]]:hidden`);
  const msg = el('p', 'hidden');
  msg.setAttribute('role', 'status');
  const clash = el('div', 'my-3 space-y-2 rounded-xl border border-amber-500/60 bg-amber-400/15 px-3 py-2 text-sm');
  clash.setAttribute('role', 'alert');
  const actionBar = el(
    'div',
    'mt-3 flex flex-wrap items-center gap-2 [&[hidden]]:hidden max-sm:sticky max-sm:bottom-0 max-sm:z-20 max-sm:rounded-xl max-sm:border max-sm:border-amber-500/55 max-sm:bg-paper max-sm:px-2.5 max-sm:pt-2 max-sm:pb-[max(0.5rem,env(safe-area-inset-bottom))] max-sm:shadow-[0_-6px_20px_rgba(0,0,0,0.18)]',
    mobileBrief,
    save,
    undo,
  );
  watchKeyboardBar(actionBar);
  host.replaceChildren(
    grid,
    fixedNote,
    count,
    el('label', 'block text-sm font-semibold', el('span', 'mb-1.5 block', text.note), note),
    msg,
    clash,
    actionBar,
  );

  /** Điện thoại: chỉ tự cuộn tới câu báo khi người dùng đang đứng ở phiếu, không kéo họ rời bảng lịch. */
  const onPhoneForm = () => {
    const box = host.getBoundingClientRect();
    return window.matchMedia('(max-width: 639px)').matches && box.top < window.innerHeight && box.bottom > 0;
  };

  const editor = {
    week: '',
    /** Lần gửi trước chưa rõ kết quả: lần bấm Lưu kế tiếp phải đọc lại để so trước. */
    unsure: false,
    draft: () => toSaved(cleanShifts(shifts), note.value),
    base: () => base,
    hasConflict: () => Boolean(newer),
    isDirty: () => {
      if (!ready) return false;
      if (editor.unsure) return true;
      const fx = readFixed();
      return !same(toSaved(cleanShifts(shifts, fx), note.value), { ...base, shifts: cleanShifts(base.shifts, fx) });
    },
    load(week: string, saved: Saved) {
      base = saved;
      shifts = cleanShifts(saved.shifts);
      note.value = saved.note;
      ready = Boolean(week);
      loading = '';
      newer = null;
      editor.week = week;
      editor.unsure = false;
      editor.say('');
      paint();
    },
    /** Cập nhật lại ô cố định khi dữ liệu lịch cố định đổi ở nền. */
    syncFixed() {
      shifts = cleanShifts(shifts);
      if (editor.week) paint();
    },
    /** Khung 21 ca trống trong lúc chờ đăng ký cũ: xem được ngày, chưa tích và chưa lưu được. */
    frame(week: string, why: string) {
      editor.load(week, toSaved());
      ready = false;
      loading = why;
      paint();
    },
    /** Bản trên máy chủ vừa đổi, phần đang tích trên màn hình giữ nguyên. */
    rebase(saved: Saved) {
      base = saved;
      newer = null;
      paint();
    },
    /** Đang tích dở mà đăng ký thật đã khác: giữ phần đang tích, chờ người dùng chọn. */
    conflict(saved: Saved) {
      newer = saved;
      const follow = onPhoneForm();
      paint();
      if (follow) clash.scrollIntoView({ block: 'nearest' });
    },
    lock(on: boolean, isSaving = false) {
      locked = on;
      saving = isSaving;
      paintLock();
    },
    say: (message: string, tone?: Tone) => {
      sayIn(msg, message, tone);
      if (message && onPhoneForm()) msg.scrollIntoView({ block: 'nearest' });
    },
  };

  function paintLock() {
    const off = locked || Boolean(loading);
    host.querySelectorAll<HTMLButtonElement | HTMLTextAreaElement>('button, textarea').forEach((b) => {
      b.disabled = off || b.dataset.fixed === '1';
    });
    save.textContent = loading ? '⏳ Đang tải...' : saving ? '⏳ Đang lưu, thường mất 5 đến 15 giây...' : text.save;
  }

  function paintClash() {
    const hasNewer = Boolean(newer);
    save.hidden = hasNewer;
    actionBar.hidden = hasNewer;
    clash.hidden = !newer;
    if (!newer) return clash.replaceChildren();
    const latest = newer;
    clash.replaceChildren(
      el('p', 'font-semibold', '⚠️ Đăng ký tuần này vừa được đổi ở nơi\u00a0khác.'),
      el('p', 'break-words', `Bản mới nhất: ${describe(latest)}`),
      el('p', '', 'Phần bạn đang tích vẫn còn ở trên, chưa lưu. Bạn muốn giữ bản nào?'),
      el(
        'div',
        'flex flex-wrap gap-2',
        button(
          '💾 Lưu phần tôi đang tích',
          () => {
            editor.rebase(latest);
            if (same(editor.draft(), { ...latest, shifts: cleanShifts(latest.shifts) })) {
              editor.load(editor.week, latest);
              editor.say('✅ Bản mới nhất đã giống phần bạn tích, không cần lưu nữa.', 'ok');
            } else hooks.onSave();
          },
          `${mainClass} max-sm:min-h-[44px]`,
        ),
        button('Dùng bản mới nhất', () => editor.load(editor.week, latest), `${pillClass} max-sm:min-h-[44px]`),
      ),
    );
  }

  function paint() {
    const days = editor.week ? weekDays(editor.week) : [];
    const fx = loading ? Array<boolean>(21).fill(false) : readFixed();
    const focused = grid.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.i : undefined;
    const cell = (key: string, on: boolean, label: string, extraClass: string, isFixed: boolean, ...children: (Node | string)[]) => {
      const tone = isFixed
        ? 'cursor-not-allowed border-red-600 bg-red-600 text-white disabled:cursor-not-allowed disabled:opacity-95'
        : on
          ? 'cursor-pointer border-red-600 bg-red-600 text-white disabled:cursor-wait disabled:opacity-60'
          : 'cursor-pointer border-rule bg-paper text-ink hover:border-amber-400 disabled:cursor-wait disabled:opacity-60';
      const btn = el(
        'button',
        `rounded-lg border px-1.5 py-2 text-center text-sm font-semibold leading-tight max-sm:flex max-sm:min-h-[44px] max-sm:flex-col max-sm:items-center max-sm:justify-center max-sm:py-1.5 max-sm:text-xs ${extraClass} ${tone}`,
        ...children,
      );
      btn.type = 'button';
      btn.dataset.i = key;
      if (isFixed) {
        btn.dataset.fixed = '1';
        btn.disabled = true;
        btn.title = 'Buổi nghỉ cố định do quản lý đặt, không thể đổi.';
      }
      btn.setAttribute('aria-pressed', String(isFixed || on));
      btn.setAttribute('aria-label', label);
      return btn;
    };
    grid.replaceChildren(
      ...days.map((date, d) => {
        const free = [0, 1, 2].map((s) => d * 3 + s).filter((idx) => !fx[idx]);
        const allFixed = free.length === 0;
        const all = !allFixed && free.every((idx) => shifts[idx]);
        return el(
          'div',
          'rounded-xl border border-rule bg-paper-2 p-2 max-sm:scroll-mb-24',
          el(
            'div',
            'mb-2 flex items-center justify-between gap-2 lg:flex-col lg:items-stretch lg:text-center',
            el('p', 'text-sm font-bold', DAYS[d], el('span', 'ml-1.5 text-xs font-normal text-muted', date.slice(0, 5))),
            cell(
              `d${d}`,
              all,
              allFixed ? `Nghỉ cố định cả ngày ${DAYS[d]} ${date}` : `Nghỉ cả ngày ${DAYS[d]} ${date}`,
              'max-sm:px-2.5',
              allFixed,
              allFixed ? '✕ Nghỉ cố\u00a0định' : all ? '✕ Nghỉ cả\u00a0ngày' : 'Nghỉ cả\u00a0ngày',
            ),
          ),
          el(
            'div',
            'grid grid-cols-3 gap-1.5 lg:grid-cols-1',
            ...SHIFTS.map(([name, hours], s) => {
              const idx = d * 3 + s;
              if (fx[idx]) {
                return cell(
                  String(idx),
                  true,
                  `Nghỉ cố định ca ${name} ${DAYS[d]} ${date}`,
                  'max-sm:px-1',
                  true,
                  el('span', 'block text-[11px] font-semibold opacity-95', name),
                  el('span', 'hidden text-xs leading-snug sm:block', '✕ Xin nghỉ làm (cố\u00a0định)'),
                  el('span', 'block sm:hidden', '✕ Nghỉ cố\u00a0định'),
                  el('span', 'block text-[11px] font-normal opacity-80', hours),
                );
              }
              const off = shifts[idx];
              return cell(
                String(idx),
                off,
                `Nghỉ ca ${name} ${DAYS[d]} ${date}`,
                'max-sm:px-1',
                false,
                off ? `✕ Nghỉ ${name}` : name,
                el('span', 'block text-[11px] font-normal opacity-80', hours),
              );
            }),
          ),
        );
      }),
    );
    const hasFixed = !loading && Boolean(editor.week) && fx.some(Boolean);
    const pref = !loading && Boolean(editor.week) ? GROUP_TEXT[String(hooks.shiftGroup?.() || '')] || '' : '';
    const noteParts = [
      hasFixed ? '🔴 Ca tích đỏ là buổi nghỉ cố định do quản lý đặt, tuần nào cũng giữ, không tính định mức.' : '',
      pref,
    ].filter(Boolean);
    fixedNote.className = noteParts.length
      ? `mt-2.5 rounded-xl border px-3 py-2 text-xs font-medium text-ink ${hasFixed ? 'border-red-500/40 bg-red-500/10' : 'border-rule bg-paper'}`
      : 'hidden';
    fixedNote.textContent = noteParts.join(' ');
    grid.setAttribute('aria-busy', String(Boolean(loading)));
    refresh();
    paintClash();
    paintLock();
    if (focused) grid.querySelector<HTMLElement>(`[data-i="${focused}"]`)?.focus();
  }

  function refresh() {
    const q = quotaOf(shifts, hooks.rule(), loading ? [] : readFixed());
    count.textContent = loading
      ? loading
      : !q.count
        ? 'Chưa chọn ca nghỉ nào.'
        : `Đã chọn nghỉ ${q.count} ca${q.days ? `, tính ${num(q.days)} ngày` : ''}.${q.over ? ` ⚠️ Vượt định mức ${num(q.limit)} ngày/tuần: vẫn lưu được nhưng phải chờ quản lý duyệt.` : ''}`;
    mobileBrief.textContent = loading
      ? ''
      : q.count
        ? `${q.over ? '⚠️ ' : ''}Nghỉ ${q.count} ca${q.days ? ` (${num(q.days)} ngày)` : ''}${q.over ? ' • vượt ĐM, chờ duyệt' : ''}`
        : editor.isDirty()
          ? 'Đã đổi đăng ký • bấm Lưu để cập nhật'
          : '';
    undo.hidden = !editor.isDirty() || editor.unsure || Boolean(newer);
    hooks.onEdit();
  }

  grid.addEventListener('click', (e) => {
    const btn = (e.target as Element).closest<HTMLElement>('[data-i]');
    const key = btn?.dataset.i;
    if (!key || btn?.dataset.fixed === '1' || locked || loading) return;
    const fx = readFixed();
    if (key.startsWith('d')) {
      const from = Number(key.slice(1)) * 3;
      const free = [from, from + 1, from + 2].filter((idx) => !fx[idx]);
      if (!free.length) return;
      const on = !free.every((idx) => shifts[idx]);
      for (const idx of free) shifts[idx] = on;
    } else {
      const idx = Number(key);
      if (fx[idx]) return;
      shifts[idx] = !shifts[idx];
    }
    editor.say('');
    paint();
  });
  note.addEventListener('input', refresh);
  return editor;
}

export type LeaveEditor = ReturnType<typeof makeEditor>;
