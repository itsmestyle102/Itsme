import { getVnNowParts, type VnNowParts } from './survey-schedule';

export interface DayMonth {
  day: number;
  month: number;
}

/** Accepts 24/12, 24/12/1999, 24-12-1999 or 1999-12-24. */
export function parseDayMonth(raw: unknown): DayMonth | null {
  const s = String(raw || '').trim().replace(/^'/, '');
  const iso = s.match(/^\d{4}[-/.](\d{1,2})[-/.](\d{1,2})/);
  const vn = s.match(/^(\d{1,2})[-/.](\d{1,2})(?:[-/.]\d{2,4})?$/);
  const day = Number(iso ? iso[2] : vn?.[1]);
  const month = Number(iso ? iso[1] : vn?.[2]);
  return day >= 1 && day <= 31 && month >= 1 && month <= 12 ? { day, month } : null;
}

/** Next birthday from today (today counts). Born on 29/02: 28/02 in ordinary years, same rule as Code.gs. */
export function nextBirthday(dob: unknown, now: VnNowParts = getVnNowParts()): { year: number; daysLeft: number } | null {
  const dm = parseDayMonth(dob);
  if (!dm) return null;
  const today = Date.UTC(now.year, now.month - 1, now.day);
  for (const year of [now.year, now.year + 1]) {
    const lastDay = new Date(Date.UTC(year, dm.month, 0)).getUTCDate();
    const at = Date.UTC(year, dm.month - 1, Math.min(dm.day, lastDay));
    if (at >= today) return { year, daysLeft: Math.round((at - today) / 86_400_000) };
  }
  return null;
}

export function isBirthdayToday(dob: unknown, now?: VnNowParts): boolean {
  return nextBirthday(dob, now)?.daysLeft === 0;
}
