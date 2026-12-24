export type VoucherValidityUnit = 'days' | 'months' | 'years';

export const DEFAULT_SURVEY_DISPLAY_COPY = {
  dockCountdownTodayLabel: 'Hôm nay • {hms}',
  dockCountdownDaysLabel: 'Còn {days} ngày • {hms}',
  dockCountdownLastDayLabel: 'Ngày cuối • {hms}',
  modalCountdownPrefix: '⏱️ Đếm ngược hôm nay',
  modalCountdownTodayTemplate: '⏱️ Đếm ngược 24h hôm nay ({today}): {hms}',
  modalCountdownDaysTemplate: '⏱️ Còn {days} ngày (đến hết {endDate}) • Đếm ngược hôm nay: {hms}',
  modalCountdownLastDayTemplate: '🔥 Ngày cuối chiến dịch ({endDate}) • Đếm ngược hôm nay: {hms}',
  giftValidityTextTemplate: '🎁 Quà tặng có giá trị sử dụng trong {duration} (hạn đến {validUntil})',
  showGiftValidityNote: true,
  successBadgeText: '🎉 HOÀN TẤT KHẢO SÁT THÀNH CÔNG!',
  successDuplicateBadgeText: '💎 THÔNG TIN CỦA BẠN ĐÃ ĐƯỢC GHI NHẬN TRƯỚC ĐÓ!',
  successGiftNoteText:
    '🎁 Quà tặng của bạn đã được lưu theo Mã Khách Hàng.\nThời hạn sử dụng quà tặng: {duration} (hạn đến {validUntil}).',
} as const;

export interface SurveyScheduleLike {
  enabled?: boolean;
  startDate?: string;
  endDate?: string;
  campaignStartedAt?: string;
  dailyCountdownEnabled?: boolean;
  resumedAfterExpiry?: boolean;
  resumedAt?: string;
  voucherValidityValue?: number;
  voucherValidityUnit?: VoucherValidityUnit | string;
  dockCountdownTodayLabel?: string;
  dockCountdownDaysLabel?: string;
  dockCountdownLastDayLabel?: string;
  modalCountdownPrefix?: string;
  modalCountdownTodayTemplate?: string;
  modalCountdownDaysTemplate?: string;
  modalCountdownLastDayTemplate?: string;
  giftValidityTextTemplate?: string;
  showGiftValidityNote?: boolean;
}

export interface VnNowParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  isoDate: string;
  displayDate: string;
  secondsLeftToday: number;
  hmsLeftToday: string;
}

export interface VoucherValidityComputed {
  anchorIso: string;
  anchorDisplay: string;
  value: number;
  unit: VoucherValidityUnit;
  unitLabelVi: string;
  durationLabelVi: string;
  validUntilIso: string;
  validUntilDisplay: string;
  summaryVi: string;
  shortBadgeVi: string;
  customerNoticeVi: string;
  isExpired: boolean;
}

export interface SurveyScheduleEvaluation {
  vnNow: VnNowParts;
  startIso: string;
  startDisplay: string;
  endIso: string;
  endDisplay: string;
  isManuallyDisabled: boolean;
  isNotStartedYet: boolean;
  isPastEndDate: boolean;
  isResumedContinuation: boolean;
  isAutoHiddenExpired: boolean;
  shouldShowDock: boolean;
  daysRemaining: number | null;
  dailyCountdownEnabled: boolean;
  hmsLeftToday: string;
  dockCountdownText: string;
  modalCountdownText: string;
  adminStatus: 'active' | 'resumed' | 'scheduled' | 'expired_hidden' | 'disabled';
  adminStatusPillText: string;
}

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/**
 * Replaces `{key}` placeholders case-insensitively inside Admin-editable copy templates.
 */
export function interpolateCopyTemplate(
  template: string,
  vars: Record<string, string | number | undefined | null>,
): string {
  let out = String(template || '');
  for (const [k, v] of Object.entries(vars)) {
    const val = v === undefined || v === null ? '' : String(v);
    out = out.replace(new RegExp(`\\{${k}\\}`, 'gi'), val);
  }
  return out;
}

/**
 * Returns Vietnam local wall-clock parts (UTC+7) regardless of user's OS/browser timezone.
 */
export function getVnNowParts(nowMs: number = Date.now()): VnNowParts {
  const vn = new Date(nowMs + VN_OFFSET_MS);
  const year = vn.getUTCFullYear();
  const month = vn.getUTCMonth() + 1;
  const day = vn.getUTCDate();
  const hour = vn.getUTCHours();
  const minute = vn.getUTCMinutes();
  const second = vn.getUTCSeconds();

  const elapsedSec = hour * 3600 + minute * 60 + second;
  const secondsLeftToday = Math.max(0, 86400 - elapsedSec - 1);
  const lh = Math.floor(secondsLeftToday / 3600);
  const lm = Math.floor((secondsLeftToday % 3600) / 60);
  const ls = secondsLeftToday % 60;

  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    isoDate: `${year}-${pad2(month)}-${pad2(day)}`,
    displayDate: `${pad2(day)}/${pad2(month)}/${year}`,
    secondsLeftToday,
    hmsLeftToday: `${pad2(lh)}:${pad2(lm)}:${pad2(ls)}`,
  };
}

/**
 * Accepts YYYY-MM-DD, dd/MM/yyyy, dd/MM/yyyy HH:mm:ss, or ISO timestamps -> returns YYYY-MM-DD or ''.
 */
export function parseFlexibleIsoDate(raw: unknown): string {
  const s = String(raw || '').trim();
  if (!s) return '';

  const isoMatch = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    if (y >= 2000 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${y}-${pad2(m)}-${pad2(d)}`;
    }
  }

  const vnMatch = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (vnMatch) {
    const d = Number(vnMatch[1]);
    const m = Number(vnMatch[2]);
    const y = Number(vnMatch[3]);
    if (y >= 2000 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${y}-${pad2(m)}-${pad2(d)}`;
    }
  }

  return '';
}

export function formatIsoToVnDate(iso: string): string {
  const clean = parseFlexibleIsoDate(iso);
  if (!clean) return '';
  const [y, m, d] = clean.split('-');
  return `${d}/${m}/${y}`;
}

export function diffCalendarDays(isoFrom: string, isoTo: string): number {
  const a = parseFlexibleIsoDate(isoFrom);
  const b = parseFlexibleIsoDate(isoTo);
  if (!a || !b) return 0;
  const [y1, m1, d1] = a.split('-').map(Number);
  const [y2, m2, d2] = b.split('-').map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t2 - t1) / 86_400_000);
}

export function normalizeVoucherUnit(raw: unknown): VoucherValidityUnit {
  const s = String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .toLowerCase()
    .trim();
  if (s === 'days' || s === 'day' || s === 'ngay') return 'days';
  if (s === 'months' || s === 'month' || s === 'thang') return 'months';
  return 'years';
}

export function voucherUnitLabelVi(unit: VoucherValidityUnit): string {
  if (unit === 'days') return 'ngày';
  if (unit === 'months') return 'tháng';
  return 'năm';
}

function addDurationToIsoDate(anchorIso: string, value: number, unit: VoucherValidityUnit): string {
  const [y, m, d] = anchorIso.split('-').map(Number);
  if (unit === 'days') {
    const dt = new Date(Date.UTC(y, m - 1, d + value));
    return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
  }
  const addMonthsTotal = unit === 'years' ? value * 12 : value;
  const targetZeroMonth = m - 1 + addMonthsTotal;
  const targetYear = y + Math.floor(targetZeroMonth / 12);
  const targetMonthIdx = ((targetZeroMonth % 12) + 12) % 12;
  // Clamp day to end of target month (e.g. Jan 31 + 1 month => Feb 28/29)
  const lastDayOfTargetMonth = new Date(Date.UTC(targetYear, targetMonthIdx + 1, 0)).getUTCDate();
  const clampedDay = Math.min(d, lastDayOfTargetMonth);
  return `${targetYear}-${pad2(targetMonthIdx + 1)}-${pad2(clampedDay)}`;
}

/**
 * Computes gift validity deadline based on campaign start date + flexible days/months/years.
 * Default: 1 năm kể từ ngày bắt đầu chiến dịch (customer-facing copy uses "quà tặng", never "voucher").
 */
export function computeVoucherValidity(
  cfg: SurveyScheduleLike | null | undefined,
  fallbackAnchorIso?: string,
  nowMs: number = Date.now(),
): VoucherValidityComputed {
  const vn = getVnNowParts(nowMs);
  const anchorIso =
    parseFlexibleIsoDate(cfg?.startDate) ||
    parseFlexibleIsoDate(cfg?.campaignStartedAt) ||
    parseFlexibleIsoDate(fallbackAnchorIso) ||
    vn.isoDate;
  const anchorDisplay = formatIsoToVnDate(anchorIso);

  const rawVal = Number(cfg?.voucherValidityValue);
  const value = Number.isFinite(rawVal) && rawVal >= 1 ? Math.floor(rawVal) : 1;
  const unit: VoucherValidityUnit = cfg?.voucherValidityUnit
    ? normalizeVoucherUnit(cfg.voucherValidityUnit)
    : 'years';
  const unitLabelVi = voucherUnitLabelVi(unit);
  const durationLabelVi = `${value} ${unitLabelVi}`;

  const validUntilIso = addDurationToIsoDate(anchorIso, value, unit);
  const validUntilDisplay = formatIsoToVnDate(validUntilIso);
  const isExpired = vn.isoDate > validUntilIso;

  const summaryVi = `${durationLabelVi} kể từ ngày bắt đầu chiến dịch ${anchorDisplay} (hạn sử dụng quà tặng: ${validUntilDisplay})`;
  const rawTemplate =
    typeof cfg?.giftValidityTextTemplate === 'string' && cfg.giftValidityTextTemplate.trim()
      ? cfg.giftValidityTextTemplate.trim()
      : DEFAULT_SURVEY_DISPLAY_COPY.giftValidityTextTemplate;
  const customerNoticeVi = interpolateCopyTemplate(rawTemplate, {
    duration: durationLabelVi,
    validUntil: validUntilDisplay,
    startDate: anchorDisplay,
    value,
    unit: unitLabelVi,
    summary: summaryVi,
  });

  return {
    anchorIso,
    anchorDisplay,
    value,
    unit,
    unitLabelVi,
    durationLabelVi,
    validUntilIso,
    validUntilDisplay,
    summaryVi,
    shortBadgeVi: `Hạn sử dụng quà tặng: ${validUntilDisplay} (${durationLabelVi})`,
    customerNoticeVi,
    isExpired,
  };
}

/**
 * A customer keeps the gift deadline fixed at sign-up. When the shop changes the validity later, this gives the
 * duration text that matches the customer's own deadline (same rule as lockedVoucherInfoGs_ in Code.gs).
 */
export function describeLockedValidity(
  current: VoucherValidityComputed,
  savedUntil: unknown,
): { durationLabelVi: string; validUntilDisplay: string } {
  const savedIso = parseFlexibleIsoDate(savedUntil);
  if (!savedIso || savedIso === current.validUntilIso) return current;
  const [y1, m1] = current.anchorIso.split('-').map(Number);
  const [y2, m2] = savedIso.split('-').map(Number);
  const months = (y2 - y1) * 12 + m2 - m1;
  const days = diffCalendarDays(current.anchorIso, savedIso);
  let durationLabelVi = days >= 1 ? `${days} ngày` : current.durationLabelVi;
  if (months >= 1 && addDurationToIsoDate(current.anchorIso, months, 'months') === savedIso) {
    durationLabelVi = months % 12 === 0 ? `${months / 12} năm` : `${months} tháng`;
  }
  return { durationLabelVi, validUntilDisplay: formatIsoToVnDate(savedIso) };
}

/**
 * Evaluates whether the Survey bar should be visible, auto-hidden on expiry,
 * or running in continuation mode (tiếp nối chiến dịch) with live 24h daily countdown.
 * All countdown labels can be customized directly from /admin & /admin1.
 */
export function evaluateSurveyCampaignSchedule(
  cfg: SurveyScheduleLike | null | undefined,
  nowMs: number = Date.now(),
): SurveyScheduleEvaluation {
  const vnNow = getVnNowParts(nowMs);
  const startIso = parseFlexibleIsoDate(cfg?.startDate);
  const endIso = parseFlexibleIsoDate(cfg?.endDate);
  const startDisplay = formatIsoToVnDate(startIso);
  const endDisplay = formatIsoToVnDate(endIso);

  const isManuallyDisabled = cfg?.enabled === false;
  const isNotStartedYet = Boolean(!isManuallyDisabled && startIso && vnNow.isoDate < startIso);
  const isPastEndDate = Boolean(endIso && vnNow.isoDate > endIso);
  const isResumedContinuation = Boolean(
    !isManuallyDisabled && isPastEndDate && cfg?.resumedAfterExpiry === true,
  );
  const isAutoHiddenExpired = Boolean(
    !isManuallyDisabled && isPastEndDate && !isResumedContinuation,
  );
  const shouldShowDock = !isManuallyDisabled && !isNotStartedYet && !isAutoHiddenExpired;

  const daysRemaining =
    endIso && !isPastEndDate ? Math.max(0, diffCalendarDays(vnNow.isoDate, endIso)) : null;

  const dailyCountdownEnabled = cfg?.dailyCountdownEnabled !== false;
  const hmsLeftToday = vnNow.hmsLeftToday;

  const dockTodayTpl =
    (typeof cfg?.dockCountdownTodayLabel === 'string' && cfg.dockCountdownTodayLabel.trim()) ||
    DEFAULT_SURVEY_DISPLAY_COPY.dockCountdownTodayLabel;
  const dockDaysTpl =
    (typeof cfg?.dockCountdownDaysLabel === 'string' && cfg.dockCountdownDaysLabel.trim()) ||
    DEFAULT_SURVEY_DISPLAY_COPY.dockCountdownDaysLabel;
  const dockLastTpl =
    (typeof cfg?.dockCountdownLastDayLabel === 'string' && cfg.dockCountdownLastDayLabel.trim()) ||
    DEFAULT_SURVEY_DISPLAY_COPY.dockCountdownLastDayLabel;

  const customPrefix =
    typeof cfg?.modalCountdownPrefix === 'string' ? cfg.modalCountdownPrefix.trim() : '';
  const modalTodayTpl =
    (typeof cfg?.modalCountdownTodayTemplate === 'string' && cfg.modalCountdownTodayTemplate.trim()) ||
    (customPrefix
      ? `${customPrefix} ({today}): {hms}`
      : DEFAULT_SURVEY_DISPLAY_COPY.modalCountdownTodayTemplate);
  const modalDaysTpl =
    (typeof cfg?.modalCountdownDaysTemplate === 'string' && cfg.modalCountdownDaysTemplate.trim()) ||
    (customPrefix
      ? `${customPrefix} • Còn {days} ngày (đến hết {endDate}): {hms}`
      : DEFAULT_SURVEY_DISPLAY_COPY.modalCountdownDaysTemplate);
  const modalLastTpl =
    (typeof cfg?.modalCountdownLastDayTemplate === 'string' && cfg.modalCountdownLastDayTemplate.trim()) ||
    DEFAULT_SURVEY_DISPLAY_COPY.modalCountdownLastDayTemplate;

  const vars = {
    hms: hmsLeftToday,
    days: daysRemaining !== null ? daysRemaining : 0,
    endDate: endDisplay,
    startDate: startDisplay,
    today: vnNow.displayDate,
  };

  let dockCountdownText = '';
  let modalCountdownText = '';
  if (dailyCountdownEnabled) {
    if (daysRemaining !== null) {
      if (daysRemaining === 0) {
        dockCountdownText = interpolateCopyTemplate(dockLastTpl, vars);
        modalCountdownText = interpolateCopyTemplate(modalLastTpl, vars);
      } else {
        dockCountdownText = interpolateCopyTemplate(dockDaysTpl, vars);
        modalCountdownText = interpolateCopyTemplate(modalDaysTpl, vars);
      }
    } else {
      dockCountdownText = interpolateCopyTemplate(dockTodayTpl, vars);
      modalCountdownText = interpolateCopyTemplate(modalTodayTpl, vars);
    }
  }

  let adminStatus: SurveyScheduleEvaluation['adminStatus'] = 'active';
  let adminStatusPillText = '🟢 Form đang BẬT trên Web';
  if (isManuallyDisabled) {
    adminStatus = 'disabled';
    adminStatusPillText = '⏸️ Form đang TẮT trên Web';
  } else if (isNotStartedYet) {
    adminStatus = 'scheduled';
    adminStatusPillText = `⏳ Chờ ngày bắt đầu (${startDisplay})`;
  } else if (isAutoHiddenExpired) {
    adminStatus = 'expired_hidden';
    adminStatusPillText = `⌛ Đã hết hạn (${endDisplay}) • Tự ẩn trên Web`;
  } else if (isResumedContinuation) {
    adminStatus = 'resumed';
    adminStatusPillText = '🟢 Đang BẬT (Tiếp nối chiến dịch)';
  } else if (daysRemaining !== null) {
    adminStatus = 'active';
    adminStatusPillText =
      daysRemaining === 0
        ? `🟢 Đang BẬT • Ngày cuối (${hmsLeftToday})`
        : `🟢 Đang BẬT • Còn ${daysRemaining} ngày (hết ${endDisplay})`;
  }

  return {
    vnNow,
    startIso,
    startDisplay,
    endIso,
    endDisplay,
    isManuallyDisabled,
    isNotStartedYet,
    isPastEndDate,
    isResumedContinuation,
    isAutoHiddenExpired,
    shouldShowDock,
    daysRemaining,
    dailyCountdownEnabled,
    hmsLeftToday,
    dockCountdownText,
    modalCountdownText,
    adminStatus,
    adminStatusPillText,
  };
}
