/**
 * Hàng chờ lưu từng ô ca trên bảng xếp lịch. TypeScript thuần, không dùng DOM để thử trực tiếp bằng Node.
 * - Mỗi bảng (bảng chính hoặc 1 tuần đã qua) là 1 `week`.
 * - Gửi ngay khi có ô mới, mỗi lúc 1 lệnh; ô thêm trong lúc chờ gộp vào lệnh kế (tối đa 28 ô cùng `week`).
 * - Ô đang gửi mà bị sửa lại: giữ bản mới, gửi tiếp với `from` = giá trị vừa lưu.
 * - Sửa trả về đúng giá trị gốc khi chưa gửi: bỏ khỏi hàng. Không bao giờ gửi 1 ô 2 lần trong 1 lệnh.
 */

export type CellStatus = 'queued' | 'saving' | 'saved' | 'error' | 'conflict';

export interface CellItem {
  key: string;
  from: string;
  to: string;
  lines: string[];
}

export interface CellConflict {
  key?: string;
  shift?: number;
  day?: number;
  from?: string;
  current: string;
  to?: string;
}

export interface CellAdjustment {
  name: string;
  month: string;
  total: number;
}

export interface CellSendResult {
  ok: boolean;
  code?: string;
  error?: string;
  message?: string;
  warnings?: string[];
  unchanged?: boolean;
  savedAt?: number;
  recalc?: boolean;
  adjustments?: CellAdjustment[];
  conflicts?: CellConflict[];
  maybeSaved?: boolean;
  authError?: boolean;
}

export type RecheckSnapshot = Record<string, string> | Map<string, string>;

export interface CellEntryView {
  week: string;
  key: string;
  from: string;
  lines: string[];
  to: string;
  status: CellStatus;
  error: string;
  errorCode: string;
  current: string;
}

export interface CellSavedInfo {
  week: string;
  cells: CellItem[];
  result: CellSendResult;
}

export interface CellQueueOptions {
  send(week: string, cells: CellItem[]): Promise<CellSendResult | null | undefined>;
  recheck?(week: string): Promise<RecheckSnapshot | null | undefined>;
  sleep?(ms: number): Promise<void>;
  onChange?(): void;
  onSaved?(info: CellSavedInfo): void;
  /** Thời gian giữ trạng thái 'saved' trước khi tự biến mất (mặc định 6000ms). */
  savedMs?: number;
}

export interface CellQueue {
  put(week: string, key: string, from: string, lines: string[]): void;
  putBatch(week: string, items: Array<{ key: string; from: string; lines: string[] }>): void;
  retry(key: string): void;
  retry(week: string, key: string): void;
  retryAll(week?: string): void;
  resolve(week: string, key: string, choice: 'mine' | 'theirs'): void;
  drop(week: string, key: string): void;
  get(week: string, key: string): CellEntryView | undefined;
  entries(week?: string): CellEntryView[];
  pending(week?: string): number;
  active(week?: string): number;
  drain(): Promise<void>;
  clear(): void;
}

interface Entry {
  id: string;
  week: string;
  key: string;
  from: string;
  lines: string[];
  to: string;
  status: CellStatus;
  error: string;
  errorCode: string;
  current: string;
  /** Bản sửa mới hơn khi ô đang ở trạng thái 'saving'. */
  nextLines: string[] | null;
  nextTo: string;
  busyTries: number;
  recheckTries: number;
  savedTimer: ReturnType<typeof setTimeout> | null;
}

interface DrainWaiter {
  resolve: () => void;
  reject: (err: Error) => void;
}

const MAX_BATCH = 28;
const BUSY_DELAYS_MS = [3000, 6000, 10000, 15000, 21000, 28000, 36000, 45000];
const MAX_RECHECK_RETRIES = 3;
const DEFAULT_SAVED_MS = 6000;

/** Chuẩn hóa nội dung ô giống máy chủ: bỏ khoảng trắng thừa, bỏ dòng trống. */
export function normCellText(text: string): string {
  return String(text ?? '')
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
}

const makeId = (week: string, key: string) => `${week}\0${key}`;

const defaultSleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

function conflictKey(c: CellConflict): string {
  if (typeof c.key === 'string' && c.key) return c.key;
  if (typeof c.shift === 'number' && typeof c.day === 'number') return `${c.shift}_${c.day}`;
  return '';
}

function readSnapCell(snap: RecheckSnapshot, key: string): string {
  if (snap instanceof Map) return String(snap.get(key) ?? '');
  return String(snap[key] ?? '');
}

function extractErrorResult(err: unknown): CellSendResult {
  if (err && typeof err === 'object') {
    const e = err as { message?: string; data?: Record<string, any> };
    const data = e.data && typeof e.data === 'object' ? e.data : null;
    if (data && !data.maybeSaved && (data.code || data.authError || data.needStaff)) {
      return {
        ok: false,
        code: typeof data.code === 'string' ? data.code : undefined,
        error: String(e.message || data.error || 'Chưa lưu được. Bấm để thử lại.'),
        conflicts: Array.isArray(data.conflicts) ? data.conflicts : undefined,
        authError: Boolean(data.authError || data.needStaff),
      };
    }
    if (data?.maybeSaved) {
      return { ok: false, maybeSaved: true, error: String(e.message || data.error || '') };
    }
  }
  return { ok: false, maybeSaved: true, error: err instanceof Error ? err.message : '' };
}

export function createCellQueue(options: CellQueueOptions): CellQueue {
  const sleep = options.sleep ?? defaultSleep;
  const savedMs = options.savedMs ?? DEFAULT_SAVED_MS;
  const emit = () => options.onChange?.();

  const map = new Map<string, Entry>();
  const waiters: DrainWaiter[] = [];
  let running = false;
  let epoch = 0;

  function clearTimer(entry: Entry): void {
    if (entry.savedTimer !== null) {
      clearTimeout(entry.savedTimer);
      entry.savedTimer = null;
    }
  }

  function removeEntry(entry: Entry): void {
    clearTimer(entry);
    map.delete(entry.id);
  }

  function mergeNext(entry: Entry): void {
    if (entry.nextLines === null) return;
    entry.lines = entry.nextLines;
    entry.to = entry.nextTo;
    entry.nextLines = null;
    entry.nextTo = '';
  }

  function markSaved(entry: Entry, mine: number): void {
    clearTimer(entry);
    entry.from = entry.to; // Sửa tiếp thì so với bản vừa lưu, không phải bản trước đó
    entry.status = 'saved';
    entry.error = '';
    entry.errorCode = '';
    entry.current = '';
    entry.busyTries = 0;
    entry.recheckTries = 0;
    const timer = setTimeout(() => {
      if (mine !== epoch) return;
      if (map.get(entry.id) === entry && entry.status === 'saved') {
        entry.savedTimer = null;
        map.delete(entry.id);
        emit();
      }
    }, savedMs);
    if (typeof timer === 'object' && timer && 'unref' in timer) {
      (timer as { unref?: () => void }).unref?.();
    }
    entry.savedTimer = timer;
  }

  function hasWork(): boolean {
    for (const e of map.values()) {
      if (e.status === 'queued' || e.status === 'saving') return true;
    }
    return false;
  }

  function drainError(): Error | null {
    const errors: Entry[] = [];
    const conflicts: Entry[] = [];
    for (const e of map.values()) {
      if (e.status === 'error') errors.push(e);
      else if (e.status === 'conflict') conflicts.push(e);
    }
    if (errors.length) {
      const msg = errors.length === 1 && errors[0].error ? errors[0].error : `Còn ${errors.length} ô chưa lưu được. Kiểm tra lại rồi thử lại.`;
      return new Error(msg);
    }
    if (conflicts.length) {
      return new Error(`Còn ${conflicts.length} ô bị người khác sửa trùng. Chọn giữ phần của bạn hoặc lấy nội dung mới trước.`);
    }
    return null;
  }

  function flushWaiters(): void {
    if (running || hasWork() || !waiters.length) return;
    const list = waiters.splice(0, waiters.length);
    const err = drainError();
    for (const w of list) {
      if (err) w.reject(err);
      else w.resolve();
    }
  }

  function nextBatch(): { week: string; entries: Entry[] } | null {
    let targetWeek = '';
    const batch: Entry[] = [];
    for (const entry of map.values()) {
      if (entry.status !== 'queued') continue;
      if (!targetWeek) targetWeek = entry.week;
      if (entry.week !== targetWeek) continue;
      batch.push(entry);
      if (batch.length >= MAX_BATCH) break;
    }
    return batch.length ? { week: targetWeek, entries: batch } : null;
  }

  function failWeek(week: string, sentEntries: Entry[], message: string, code: string): void {
    const seen = new Set<Entry>(sentEntries);
    for (const entry of sentEntries) {
      mergeNext(entry);
      entry.status = 'error';
      entry.error = message;
      entry.errorCode = code;
      entry.current = '';
      entry.busyTries = 0;
      entry.recheckTries = 0;
    }
    for (const entry of map.values()) {
      if (seen.has(entry) || entry.week !== week) continue;
      if (entry.status !== 'queued') continue;
      entry.status = 'error';
      entry.error = message;
      entry.errorCode = code;
      entry.current = '';
      entry.busyTries = 0;
      entry.recheckTries = 0;
    }
  }

  function failAllQueued(sentEntries: Entry[], message: string, code: string): void {
    const seen = new Set<Entry>(sentEntries);
    for (const entry of sentEntries) {
      mergeNext(entry);
      entry.status = 'error';
      entry.error = message;
      entry.errorCode = code;
      entry.busyTries = 0;
      entry.recheckTries = 0;
    }
    for (const entry of map.values()) {
      if (seen.has(entry) || entry.status !== 'queued') continue;
      entry.status = 'error';
      entry.error = message;
      entry.errorCode = code;
      entry.busyTries = 0;
      entry.recheckTries = 0;
    }
  }

  function applySavedItem(entry: Entry, savedValue: string, mine: number): void {
    if (entry.nextLines !== null) {
      if (normCellText(entry.nextTo) === normCellText(savedValue)) {
        entry.lines = entry.nextLines;
        entry.to = entry.nextTo;
        entry.nextLines = null;
        entry.nextTo = '';
        markSaved(entry, mine);
      } else {
        entry.from = savedValue;
        entry.lines = entry.nextLines;
        entry.to = entry.nextTo;
        entry.nextLines = null;
        entry.nextTo = '';
        entry.status = 'queued';
        entry.error = '';
        entry.errorCode = '';
        entry.current = '';
        entry.busyTries = 0;
        entry.recheckTries = 0;
      }
    } else {
      markSaved(entry, mine);
    }
  }

  function upsert(week: string, key: string, from: string, lines: string[]): boolean {
    const id = makeId(week, key);
    const nextLines = [...lines];
    const nextTo = nextLines.join('\n');
    const existing = map.get(id);

    if (!existing) {
      if (normCellText(nextTo) === normCellText(from)) return false;
      map.set(id, {
        id,
        week,
        key,
        from,
        lines: nextLines,
        to: nextTo,
        status: 'queued',
        error: '',
        errorCode: '',
        current: '',
        nextLines: null,
        nextTo: '',
        busyTries: 0,
        recheckTries: 0,
        savedTimer: null,
      });
      return true;
    }

    if (existing.status === 'saving') {
      existing.nextLines = nextLines;
      existing.nextTo = nextTo;
      return true;
    }

    if (existing.status === 'saved') {
      clearTimer(existing);
      if (normCellText(nextTo) === normCellText(from)) {
        map.delete(id);
        return true;
      }
      existing.from = from;
      existing.lines = nextLines;
      existing.to = nextTo;
      existing.status = 'queued';
      existing.error = '';
      existing.errorCode = '';
      existing.current = '';
      existing.busyTries = 0;
      existing.recheckTries = 0;
      return true;
    }

    if (existing.status === 'conflict') {
      if (normCellText(from) === normCellText(existing.current)) {
        if (normCellText(nextTo) === normCellText(existing.current)) {
          removeEntry(existing);
          return true;
        }
        existing.from = existing.current;
        existing.lines = nextLines;
        existing.to = nextTo;
        existing.status = 'queued';
        existing.error = '';
        existing.errorCode = '';
        existing.current = '';
        existing.busyTries = 0;
        existing.recheckTries = 0;
        return true;
      }
      existing.lines = nextLines;
      existing.to = nextTo;
      return true;
    }

    // status === 'queued' hoặc 'error': giữ nguyên existing.from (giá trị thật trên bảng)
    // Chưa rõ lần gửi trước đã tới máy chủ chưa thì vẫn phải gửi, kể cả khi trả về nội dung gốc
    const unsure = existing.errorCode === 'RECHECK_FAILED' || existing.errorCode === 'MAYBE_SAVED';
    if (!unsure && normCellText(nextTo) === normCellText(existing.from)) {
      removeEntry(existing);
      return true;
    }
    existing.lines = nextLines;
    existing.to = nextTo;
    existing.status = 'queued';
    existing.error = '';
    existing.errorCode = '';
    existing.current = '';
    existing.busyTries = 0;
    existing.recheckTries = 0;
    return true;
  }

  async function pump(): Promise<void> {
    if (running) return;
    const mine = epoch;
    running = true;
    try {
      while (mine === epoch) {
        const picked = nextBatch();
        if (!picked) break;

        const { week, entries: batch } = picked;
        const sent = batch.map((entry) => {
          clearTimer(entry);
          entry.status = 'saving';
          entry.error = '';
          entry.errorCode = '';
          const item: CellItem = { key: entry.key, from: entry.from, to: entry.to, lines: [...entry.lines] };
          return { entry, item };
        });
        emit();

        let res: CellSendResult;
        try {
          const raw = await options.send(
            week,
            sent.map((s) => s.item),
          );
          res = raw ?? { ok: false, maybeSaved: true };
        } catch (err) {
          res = extractErrorResult(err);
        }

        if (mine !== epoch) return;

        if (res.ok) {
          for (const { entry, item } of sent) {
            applySavedItem(entry, item.to, mine);
          }
          options.onSaved?.({
            week,
            cells: sent.map((s) => s.item),
            result: res,
          });
          emit();
          continue;
        }

        const code = String(res.code || '');

        if (code === 'BUSY') {
          let maxRetryTry = 0;
          for (const { entry } of sent) {
            mergeNext(entry);
            if (normCellText(entry.to) === normCellText(entry.from)) {
              removeEntry(entry);
              continue;
            }
            entry.busyTries++;
            if (entry.busyTries > BUSY_DELAYS_MS.length) {
              entry.status = 'error';
              entry.error = res.error || 'Hệ thống đang bận quá lâu, chưa lưu được. Bấm để thử lại.';
              entry.errorCode = 'BUSY';
            } else {
              entry.status = 'queued';
              if (entry.busyTries > maxRetryTry) maxRetryTry = entry.busyTries;
            }
          }
          emit();
          if (maxRetryTry > 0) {
            const delay = BUSY_DELAYS_MS[Math.min(maxRetryTry - 1, BUSY_DELAYS_MS.length - 1)];
            await sleep(delay);
            if (mine !== epoch) return;
          }
          continue;
        }

        if (res.maybeSaved) {
          if (!options.recheck) {
            for (const { entry } of sent) {
              mergeNext(entry);
              entry.status = 'error';
              entry.error = res.error || 'Mất kết nối, chưa rõ đã lưu chưa. Bấm để thử lại.';
              entry.errorCode = 'MAYBE_SAVED';
            }
            emit();
            continue;
          }

          let snap: RecheckSnapshot | null | undefined;
          let recheckErr: CellSendResult | null = null;
          try {
            snap = await options.recheck(week);
          } catch (err) {
            recheckErr = extractErrorResult(err);
          }

          if (mine !== epoch) return;

          if (recheckErr && (recheckErr.code === 'WEEK_CHANGED' || recheckErr.code === 'WEEK_ON_SHEET')) {
            failWeek(
              week,
              sent.map((s) => s.entry),
              recheckErr.error || (recheckErr.code === 'WEEK_ON_SHEET' ? 'Tuần này nay đã nằm trên bảng chính.' : 'Bảng lịch đã chuyển sang tuần khác.'),
              recheckErr.code,
            );
            emit();
            continue;
          }

          if (!snap) {
            const msg = recheckErr?.error || 'Mất kết nối nên chưa kiểm tra lại được. Kiểm tra mạng rồi bấm thử lại.';
            for (const { entry } of sent) {
              mergeNext(entry);
              entry.status = 'error';
              entry.error = msg;
              entry.errorCode = 'RECHECK_FAILED';
            }
            emit();
            continue;
          }

          const landedItems: CellItem[] = [];
          for (const { entry, item } of sent) {
            const current = readSnapCell(snap, entry.key);
            if (normCellText(current) === normCellText(item.to)) {
              applySavedItem(entry, current, mine);
              landedItems.push(item);
            } else if (normCellText(current) === normCellText(item.from)) {
              mergeNext(entry);
              if (normCellText(entry.to) === normCellText(entry.from)) {
                removeEntry(entry);
                continue;
              }
              entry.recheckTries++;
              if (entry.recheckTries <= MAX_RECHECK_RETRIES) {
                entry.status = 'queued';
                entry.error = '';
                entry.errorCode = '';
              } else {
                entry.status = 'error';
                entry.error = 'Hệ thống trả lời quá lâu, chưa lưu được. Bấm để thử lại.';
                entry.errorCode = 'MAYBE_SAVED';
              }
            } else {
              mergeNext(entry);
              entry.status = 'conflict';
              entry.current = current;
              entry.error = '';
              entry.errorCode = 'CELL_CONFLICT';
              entry.busyTries = 0;
              entry.recheckTries = 0;
            }
          }
          if (landedItems.length) {
            options.onSaved?.({
              week,
              cells: landedItems,
              result: { ok: true, recalc: true },
            });
          }
          emit();
          continue;
        }

        if (code === 'CELL_CONFLICT') {
          const conflictMap = new Map<string, string>();
          for (const c of res.conflicts ?? []) {
            const ck = conflictKey(c);
            if (ck) conflictMap.set(ck, String(c.current ?? ''));
          }
          const matchedAny = sent.some(({ entry }) => conflictMap.has(entry.key));
          if (!matchedAny) {
            for (const { entry } of sent) {
              mergeNext(entry);
              entry.status = 'error';
              entry.error = res.error || 'Có ô vừa bị người khác sửa. Kiểm tra lại rồi thử lại.';
              entry.errorCode = 'CELL_CONFLICT';
            }
            emit();
            continue;
          }
          for (const { entry } of sent) {
            mergeNext(entry);
            if (conflictMap.has(entry.key)) {
              entry.status = 'conflict';
              entry.current = conflictMap.get(entry.key)!;
              entry.error = '';
              entry.errorCode = 'CELL_CONFLICT';
              entry.busyTries = 0;
              entry.recheckTries = 0;
            } else if (normCellText(entry.to) === normCellText(entry.from)) {
              removeEntry(entry);
            } else {
              entry.status = 'queued';
              entry.error = '';
              entry.errorCode = '';
            }
          }
          emit();
          continue;
        }

        if (code === 'WEEK_CHANGED' || code === 'WEEK_ON_SHEET') {
          failWeek(
            week,
            sent.map((s) => s.entry),
            res.error || (code === 'WEEK_ON_SHEET' ? 'Tuần này nay đã nằm trên bảng chính.' : 'Bảng lịch đã chuyển sang tuần khác.'),
            code,
          );
          emit();
          continue;
        }

        if (res.authError || code === 'NO_PERMISSION') {
          failAllQueued(
            sent.map((s) => s.entry),
            res.error || 'Phiên đăng nhập đã hết hạn hoặc không còn quyền sửa lịch.',
            code || 'AUTH',
          );
          emit();
          break;
        }

        // Lỗi khác: giữ nguyên nội dung, chuyển sang trạng thái error
        const errMsg = res.error || 'Chưa lưu được. Bấm để thử lại.';
        for (const { entry } of sent) {
          mergeNext(entry);
          entry.status = 'error';
          entry.error = errMsg;
          entry.errorCode = code;
          entry.busyTries = 0;
          entry.recheckTries = 0;
        }
        emit();
      }
    } finally {
      if (mine === epoch) {
        running = false;
        flushWaiters();
      }
    }
  }

  function viewOf(entry: Entry): CellEntryView {
    const useNext = entry.status === 'saving' && entry.nextLines !== null;
    return {
      week: entry.week,
      key: entry.key,
      from: entry.from,
      lines: useNext ? [...entry.nextLines!] : [...entry.lines],
      to: useNext ? entry.nextTo : entry.to,
      status: entry.status,
      error: entry.error,
      errorCode: entry.errorCode,
      current: entry.current,
    };
  }

  return {
    put(week, key, from, lines) {
      if (!upsert(week, key, from, lines)) return;
      emit();
      void pump();
    },

    putBatch(week, items) {
      let changed = false;
      for (const item of items) {
        if (upsert(week, item.key, item.from, item.lines)) changed = true;
      }
      if (!changed) return;
      emit();
      void pump();
    },

    retry(weekOrKey: string, maybeKey?: string) {
      let changed = false;
      if (maybeKey !== undefined) {
        const entry = map.get(makeId(weekOrKey, maybeKey));
        if (entry && entry.status === 'error') {
          entry.status = 'queued';
          entry.error = '';
          entry.errorCode = '';
          entry.busyTries = 0;
          entry.recheckTries = 0;
          changed = true;
        }
      } else {
        for (const entry of map.values()) {
          if (entry.status !== 'error') continue;
          if (entry.key === weekOrKey || entry.id === weekOrKey) {
            entry.status = 'queued';
            entry.error = '';
            entry.errorCode = '';
            entry.busyTries = 0;
            entry.recheckTries = 0;
            changed = true;
          }
        }
      }
      if (!changed) return;
      emit();
      void pump();
    },

    retryAll(week?: string) {
      let changed = false;
      for (const entry of map.values()) {
        if (entry.status !== 'error') continue;
        if (week !== undefined && entry.week !== week) continue;
        entry.status = 'queued';
        entry.error = '';
        entry.errorCode = '';
        entry.busyTries = 0;
        entry.recheckTries = 0;
        changed = true;
      }
      if (!changed) return;
      emit();
      void pump();
    },

    resolve(week, key, choice) {
      const entry = map.get(makeId(week, key));
      if (!entry || entry.status !== 'conflict') return;
      if (choice === 'theirs') {
        removeEntry(entry);
        emit();
        flushWaiters();
        return;
      }
      if (normCellText(entry.to) === normCellText(entry.current)) {
        removeEntry(entry);
        emit();
        flushWaiters();
        return;
      }
      entry.from = entry.current;
      entry.current = '';
      entry.error = '';
      entry.errorCode = '';
      entry.busyTries = 0;
      entry.recheckTries = 0;
      entry.status = 'queued';
      emit();
      void pump();
    },

    drop(week, key) {
      const entry = map.get(makeId(week, key));
      if (!entry || entry.status === 'saving') return;
      removeEntry(entry);
      emit();
      flushWaiters();
    },

    get(week, key) {
      const entry = map.get(makeId(week, key));
      return entry ? viewOf(entry) : undefined;
    },

    entries(week?: string) {
      const out: CellEntryView[] = [];
      for (const entry of map.values()) {
        if (week !== undefined && entry.week !== week) continue;
        out.push(viewOf(entry));
      }
      return out;
    },

    pending(week?: string) {
      let n = 0;
      for (const entry of map.values()) {
        if (week !== undefined && entry.week !== week) continue;
        if (entry.status !== 'saved') n++;
      }
      return n;
    },

    active(week?: string) {
      let n = 0;
      for (const entry of map.values()) {
        if (week !== undefined && entry.week !== week) continue;
        if (entry.status === 'queued' || entry.status === 'saving') n++;
      }
      return n;
    },

    drain() {
      if (!running && !hasWork()) {
        const err = drainError();
        return err ? Promise.reject(err) : Promise.resolve();
      }
      return new Promise<void>((resolve, reject) => {
        waiters.push({ resolve, reject });
      });
    },

    clear() {
      epoch++;
      for (const entry of map.values()) clearTimer(entry);
      map.clear();
      running = false;
      const list = waiters.splice(0, waiters.length);
      for (const w of list) w.reject(new Error('Đã hủy hàng chờ lưu.'));
      emit();
    },
  };
}
