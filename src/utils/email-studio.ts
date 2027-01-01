/**
 * Full-screen Email Studio controller (`#email-preview-modal`) for /admin & /admin1.
 * Handles all 6 customer email templates, per-campaign survey copy overrides,
 * live sandboxed iframe preview via email-copy.ts, token insertion, image picker,
 * sequential saving via adminSaveEmailCopy, and live test sending.
 */

import { DEFAULT_STORAGE_CONFIG, DEFAULT_SURVEY_CONFIG } from '../config/site';
import { STORE_ZALO_PHONE } from './store-contact.mjs';
import { computeVoucherValidity } from './survey-schedule';
import { parseEmailImageUrls } from './email-media';
import { sanitizePublicR2Url } from './url';
import {
  EMAIL_COPY_BASE_KEYS,
  EMAIL_COPY_VALID_KEYS,
  EMAIL_FIELDS,
  EMAIL_RICH_KINDS,
  EMAIL_TOKENS,
  buildRegistrationEmail,
  buildSurveyEmail,
  buildWinnerEmail,
  getEmailCopyCodeDefault,
  renderEmailImagesHtml,
  resolveEmailCopy,
  type EmailKind,
} from './email-copy';

export interface EmailStudioCatalogItem {
  title: string;
  id: string;
  thumb: string;
  cldSrc?: string;
  driveId?: string;
  r2Key?: string;
}

export interface EmailStudioDeps {
  getState: () => any;
  apiPost: (body: Record<string, any>) => Promise<any>;
  saveAdminStateCache: (fullState: any) => void;
  toast: (msg: string) => void;
  esc: (val: unknown) => string;
  getCatalog: () => EmailStudioCatalogItem[];
  defaultCompanyEmail: string;
  readEmailDelivery: () => {
    customFromEmail: string;
    resendApiKey: string;
    brevoApiKey: string;
    useWorkerRelay: boolean;
  };
}

export interface EmailStudioHandle {
  open: (kind?: EmailKind, opts?: { campaignId?: string }) => void;
  close: () => void;
  syncState: () => void;
  renderSummary: () => void;
  getActiveKind: () => EmailKind;
  sendTest: (kind: EmailKind, targetEmail: string) => Promise<void>;
  reset: () => void;
}

const ALL_EMAIL_KINDS: EmailKind[] = [
  'regVi',
  'regEn',
  'winVi',
  'surveyVi',
  'birthdayVi',
  'orderDepositVi',
];

const KIND_TITLES: Record<EmailKind, string> = {
  regVi: '📧 Sửa thư — Đăng ký bốc thăm (Tiếng Việt)',
  regEn: '📧 Sửa thư — Đăng ký bốc thăm (Tiếng Anh)',
  winVi: '🏆 Sửa thư — Thông báo trúng thưởng',
  surveyVi: '🎁 Sửa thư — Xác nhận khảo sát & quà tặng',
  birthdayVi: '🎂 Sửa thư — Chúc mừng sinh nhật khách',
  orderDepositVi: '📦 Sửa thư — Xác nhận đặt cọc đơn hàng',
};

function normText(v: unknown): string {
  return String(v ?? '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .trim();
}

function isEmailKind(raw: unknown): raw is EmailKind {
  return ALL_EMAIL_KINDS.includes(String(raw || '') as EmailKind);
}

function formatVnDate(d: Date): string {
  const vn = new Date(d.getTime() + 7 * 60 * 60 * 1000);
  const dd = String(vn.getUTCDate()).padStart(2, '0');
  const mm = String(vn.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = vn.getUTCFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function shallowEqualStringMap(a: Record<string, string>, b: Record<string, string>): boolean {
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  for (let i = 0; i < keysA.length; i++) {
    const k = keysA[i];
    if (!Object.prototype.hasOwnProperty.call(b, k) || a[k] !== b[k]) return false;
  }
  return true;
}

export function mountEmailStudio(deps: EmailStudioDeps): EmailStudioHandle {
  const modalEl = document.getElementById('email-preview-modal');
  const cleanups: Array<() => void> = [];

  if (modalEl && modalEl.parentElement !== document.body) {
    document.body.appendChild(modalEl);
  }

  let activeKind: EmailKind = 'regVi';
  let activeCampaignId = '';
  let surveyCampaignInitialized = false;
  let mobilePane: 'edit' | 'preview' = 'edit';
  let previewAnswer: 'yes' | 'no' = 'yes';
  let previewReturning = false;
  let previewLucky = true;
  let previewTimer: number | null = null;
  let lastFocusedField: HTMLInputElement | HTMLTextAreaElement | null = null;
  let lastSelectionStart = 0;
  let lastSelectionEnd = 0;

  // Draft storage persists across modal close/reopen until save or page reload.
  // Key format: '<kind>' for global, 'surveyVi::<campaignId>' for a specific survey campaign.
  const drafts = new Map<string, Record<string, string>>();

  function draftKeyOf(kind: EmailKind, campaignId: string): string {
    return kind === 'surveyVi' && campaignId ? `surveyVi::${campaignId}` : kind;
  }

  function parseDraftKey(dk: string): { kind: EmailKind; campaignId: string } {
    if (dk.startsWith('surveyVi::')) {
      return { kind: 'surveyVi', campaignId: dk.slice('surveyVi::'.length) };
    }
    return { kind: isEmailKind(dk) ? dk : 'regVi', campaignId: '' };
  }

  function getSurveyCampaigns(): any[] {
    const list = deps.getState()?.survey?.campaigns;
    return Array.isArray(list) ? list : [];
  }

  function getActiveSurveyCampaignId(): string {
    const sv = deps.getState()?.survey;
    if (sv?.activeCampaignId) return String(sv.activeCampaignId);
    const camps = getSurveyCampaigns();
    const active = camps.find((c) => c?.status === 'active');
    return active ? String(active.id || '') : '';
  }

  function getCampaignById(campId: string): any | null {
    if (!campId) return null;
    return getSurveyCampaigns().find((c) => String(c?.id || '') === campId) || null;
  }

  function getCampaignConfig(campId: string): any {
    const svCfg = deps.getState()?.survey?.config || DEFAULT_SURVEY_CONFIG;
    const activeId = getActiveSurveyCampaignId();
    if (!campId || campId === activeId) return svCfg;
    const camp = getCampaignById(campId);
    if (camp?.configSnapshot && typeof camp.configSnapshot === 'object') {
      return camp.configSnapshot;
    }
    return svCfg;
  }

  function getFormReplyDefault(campId: string, key: 'replyYes' | 'replyNo'): string {
    const activeId = getActiveSurveyCampaignId();
    const svCfg = deps.getState()?.survey?.config;
    if (!campId || campId === activeId) {
      if (svCfg && typeof svCfg[key] === 'string' && svCfg[key].trim()) return svCfg[key];
      return String(DEFAULT_SURVEY_CONFIG[key] || '');
    }
    const camp = getCampaignById(campId);
    const snap = camp?.configSnapshot;
    if (snap && typeof snap[key] === 'string' && snap[key].trim()) return snap[key];
    if (svCfg && typeof svCfg[key] === 'string' && svCfg[key].trim()) return svCfg[key];
    return String(DEFAULT_SURVEY_CONFIG[key] || '');
  }

  function getCodeDefaultForScope(kind: EmailKind, key: string, campId: string): string {
    if (kind === 'surveyVi' && (key === 'replyYes' || key === 'replyNo')) {
      return getFormReplyDefault(campId, key);
    }
    return getEmailCopyCodeDefault(kind, key);
  }

  function getSavedGlobalResolved(kind: EmailKind): {
    values: Record<string, string>;
    explicitExtra: Record<string, boolean>;
  } {
    const lucky = deps.getState()?.lucky || null;
    const res = resolveEmailCopy(kind, lucky, null, null);
    const values: Record<string, string> = { ...res.values };
    const explicitExtra: Record<string, boolean> = {};
    const validKeys = EMAIL_COPY_VALID_KEYS[kind];
    for (let i = 0; i < validKeys.length; i++) {
      const k = validKeys[i];
      explicitExtra[k] = Boolean(res.edited[k]);
      if (kind === 'surveyVi' && (k === 'replyYes' || k === 'replyNo') && !res.edited[k]) {
        values[k] = getFormReplyDefault('', k);
      }
    }
    return { values, explicitExtra };
  }

  function getEffectiveGlobal(kind: EmailKind): {
    values: Record<string, string>;
    explicitExtra: Record<string, boolean>;
  } {
    const saved = getSavedGlobalResolved(kind);
    const globalDraft = drafts.get(kind);
    if (!globalDraft) return saved;
    const values: Record<string, string> = { ...saved.values, ...globalDraft };
    const explicitExtra: Record<string, boolean> = { ...saved.explicitExtra };
    if (kind === 'surveyVi') {
      explicitExtra.replyYes = normText(values.replyYes) !== normText(getFormReplyDefault('', 'replyYes'));
      explicitExtra.replyNo = normText(values.replyNo) !== normText(getFormReplyDefault('', 'replyNo'));
    }
    return { values, explicitExtra };
  }

  function getBaselineValues(kind: EmailKind, campaignId: string, useGlobalDraft: boolean): Record<string, string> {
    const validKeys = EMAIL_COPY_VALID_KEYS[kind];
    const out: Record<string, string> = {};
    if (kind === 'surveyVi' && campaignId) {
      const globalRef = useGlobalDraft ? getEffectiveGlobal('surveyVi') : getSavedGlobalResolved('surveyVi');
      for (let i = 0; i < validKeys.length; i++) {
        const k = validKeys[i];
        if ((k === 'replyYes' || k === 'replyNo') && !globalRef.explicitExtra[k]) {
          out[k] = getFormReplyDefault(campaignId, k);
        } else {
          out[k] = globalRef.values[k] ?? '';
        }
      }
      return out;
    }
    for (let i = 0; i < validKeys.length; i++) {
      const k = validKeys[i];
      out[k] = getCodeDefaultForScope(kind, k, '');
    }
    return out;
  }

  function getSavedEffectiveValues(kind: EmailKind, campaignId: string): Record<string, string> {
    if (kind === 'surveyVi' && campaignId) {
      const baseline = getBaselineValues('surveyVi', campaignId, false);
      const camp = getCampaignById(campaignId);
      const campCopy = camp?.emailCopy && typeof camp.emailCopy === 'object' ? camp.emailCopy : null;
      const out: Record<string, string> = { ...baseline };
      if (campCopy) {
        for (const k of EMAIL_COPY_VALID_KEYS.surveyVi) {
          if (Object.prototype.hasOwnProperty.call(campCopy, k) && typeof campCopy[k] === 'string') {
            out[k] = campCopy[k];
          }
        }
      }
      return out;
    }
    return getSavedGlobalResolved(kind).values;
  }

  function getEffectiveValues(kind: EmailKind, campaignId: string): Record<string, string> {
    const dk = draftKeyOf(kind, campaignId);
    const existingDraft = drafts.get(dk);
    if (existingDraft) return { ...existingDraft };
    if (kind === 'surveyVi' && campaignId) {
      const baseline = getBaselineValues('surveyVi', campaignId, true);
      const camp = getCampaignById(campaignId);
      const campCopy = camp?.emailCopy && typeof camp.emailCopy === 'object' ? camp.emailCopy : null;
      const out: Record<string, string> = { ...baseline };
      if (campCopy) {
        for (const k of EMAIL_COPY_VALID_KEYS.surveyVi) {
          if (Object.prototype.hasOwnProperty.call(campCopy, k) && typeof campCopy[k] === 'string') {
            out[k] = campCopy[k];
          }
        }
      }
      return out;
    }
    return getEffectiveGlobal(kind).values;
  }

  function buildSavePayload(
    kind: EmailKind,
    campaignId: string,
    values: Record<string, string>,
    useGlobalDraftForBaseline: boolean,
  ): Record<string, string> {
    const copy: Record<string, string> = {};
    const validKeys = EMAIL_COPY_VALID_KEYS[kind];
    if (kind === 'surveyVi' && campaignId) {
      const baseline = getBaselineValues('surveyVi', campaignId, useGlobalDraftForBaseline);
      for (let i = 0; i < validKeys.length; i++) {
        const k = validKeys[i];
        const v = normText(values[k]);
        const baseVal = normText(baseline[k]);
        if (v !== baseVal) {
          copy[k] = v;
        }
      }
      return copy;
    }
    // Global save: always include all 5 base keys + any extra key differing from code default.
    const isRich = Boolean(EMAIL_RICH_KINDS[kind]);
    for (let i = 0; i < EMAIL_COPY_BASE_KEYS.length; i++) {
      const bk = EMAIL_COPY_BASE_KEYS[i];
      copy[bk] = normText(values[bk]);
    }
    if (isRich) {
      for (let i = 0; i < validKeys.length; i++) {
        const k = validKeys[i];
        if ((EMAIL_COPY_BASE_KEYS as readonly string[]).includes(k)) continue;
        const v = normText(values[k]);
        const defVal = normText(getCodeDefaultForScope(kind, k, ''));
        if (v !== defVal) {
          copy[k] = v;
        }
      }
    }
    return copy;
  }

  function isDraftEntryDirty(kind: EmailKind, campaignId: string, draftValues: Record<string, string>): boolean {
    if (kind === 'surveyVi' && campaignId) {
      const savedCamp = getCampaignById(campaignId);
      const savedCopy: Record<string, string> = {};
      if (savedCamp?.emailCopy && typeof savedCamp.emailCopy === 'object') {
        for (const k of EMAIL_COPY_VALID_KEYS.surveyVi) {
          if (Object.prototype.hasOwnProperty.call(savedCamp.emailCopy, k) && typeof savedCamp.emailCopy[k] === 'string') {
            savedCopy[k] = normText(savedCamp.emailCopy[k]);
          }
        }
      }
      const nextCopy = buildSavePayload('surveyVi', campaignId, draftValues, true);
      return !shallowEqualStringMap(nextCopy, savedCopy);
    }
    const savedVals = getSavedEffectiveValues(kind, '');
    const savedPayload = buildSavePayload(kind, '', savedVals, false);
    const nextPayload = buildSavePayload(kind, '', draftValues, false);
    return !shallowEqualStringMap(nextPayload, savedPayload);
  }

  function getDirtyDraftEntries(): Array<{ draftKey: string; kind: EmailKind; campaignId: string; values: Record<string, string> }> {
    const out: Array<{ draftKey: string; kind: EmailKind; campaignId: string; values: Record<string, string> }> = [];
    for (const [dk, vals] of drafts.entries()) {
      const { kind, campaignId } = parseDraftKey(dk);
      if (isDraftEntryDirty(kind, campaignId, vals)) {
        out.push({ draftKey: dk, kind, campaignId, values: vals });
      }
    }
    // Always save global surveyVi before any campaign-specific surveyVi draft.
    out.sort((a, b) => {
      const aScore = a.campaignId ? 1 : 0;
      const bScore = b.campaignId ? 1 : 0;
      return aScore - bScore;
    });
    return out;
  }

  function setFieldValueInDraft(kind: EmailKind, campaignId: string, fieldKey: string, nextVal: string) {
    const dk = draftKeyOf(kind, campaignId);
    const cur = drafts.get(dk) ? { ...drafts.get(dk)! } : getEffectiveValues(kind, campaignId);
    cur[fieldKey] = nextVal;
    if (isDraftEntryDirty(kind, campaignId, cur)) {
      drafts.set(dk, cur);
    } else {
      drafts.delete(dk);
    }
  }

  function buildCopyForPreview(kind: EmailKind, campaignId: string): {
    values: Record<string, string>;
    edited: Record<string, boolean>;
  } {
    const values = getEffectiveValues(kind, campaignId);
    const edited: Record<string, boolean> = {};
    const validKeys = EMAIL_COPY_VALID_KEYS[kind];
    for (let i = 0; i < validKeys.length; i++) {
      const k = validKeys[i];
      const defVal = getCodeDefaultForScope(kind, k, campaignId);
      edited[k] = normText(values[k]) !== normText(defVal);
    }
    return { values, edited };
  }

  function buildTestEmailCopyPayload(kind: EmailKind, campaignId: string): Record<string, string> {
    const values = getEffectiveValues(kind, campaignId);
    const validKeys = EMAIL_COPY_VALID_KEYS[kind];
    const out: Record<string, string> = {};
    if (!EMAIL_RICH_KINDS[kind]) {
      for (let i = 0; i < EMAIL_COPY_BASE_KEYS.length; i++) {
        const bk = EMAIL_COPY_BASE_KEYS[i];
        out[bk] = normText(values[bk]);
      }
      return out;
    }
    for (let i = 0; i < validKeys.length; i++) {
      const k = validKeys[i];
      const v = normText(values[k]);
      const defVal = normText(getCodeDefaultForScope(kind, k, campaignId));
      if (v !== defVal) {
        out[k] = v;
      }
    }
    return out;
  }

  function readLiveFormContext() {
    const state = deps.getState() || {};
    const lk = state.lucky || {};
    const readInput = (id: string) => (document.getElementById(id) as HTMLInputElement | null)?.value?.trim() || '';

    const p1Vi = readInput('lk-p1-vi') || lk.prizes?.first?.vi || '1 chuyến du lịch trị giá 10.000.000đ của Itsme';
    const p1En = readInput('lk-p1-en') || lk.prizes?.first?.en || '1 Travel Trip worth 10,000,000 VND from Itsme';
    const p2Vi = readInput('lk-p2-vi') || lk.prizes?.second?.vi || '3.000.000đ tiền mặt';
    const p2En = readInput('lk-p2-en') || lk.prizes?.second?.en || '3,000,000 VND Cash';
    const p3Vi = readInput('lk-p3-vi') || lk.prizes?.third?.vi || '500.000đ tiền mặt';
    const p3En = readInput('lk-p3-en') || lk.prizes?.third?.en || '500,000 VND Cash';

    const claimMonthsNum = Math.max(1, parseInt(readInput('lk-claim-months') || String(lk.claimMonths || 3), 10) || 3);
    const validYearsNum = Math.max(1, parseInt(readInput('lk-valid-years') || String(lk.validYears || 1), 10) || 1);
    const storeAddress =
      readInput('lk-store-address') || lk.storeAddress || 'Cửa hàng ITSME — 80 Bà Triệu, TP. Huế';
    const companyEmail = readInput('lk-company-email') || lk.companyEmail || deps.defaultCompanyEmail;
    const customFrom = readInput('em-custom-from') || lk.emailDelivery?.customFromEmail || '';

    const now = new Date();
    const drawDate = formatVnDate(now);
    const expiry = new Date(now.getTime());
    expiry.setFullYear(expiry.getFullYear() + validYearsNum);
    const validUntil = formatVnDate(expiry);
    const deadlineDate = new Date(now.getTime());
    deadlineDate.setMonth(deadlineDate.getMonth() + claimMonthsNum);
    const deadline = formatVnDate(deadlineDate);

    return {
      p1Vi,
      p1En,
      p2Vi,
      p2En,
      p3Vi,
      p3En,
      claimMonths: claimMonthsNum,
      validYears: validYearsNum,
      storeAddress,
      companyEmail,
      customFrom,
      drawDate,
      validUntil,
      deadline,
      zalo: STORE_ZALO_PHONE,
      website: 'https://itsme.style',
    };
  }

  function buildLegacySimplePreview(kind: 'birthdayVi' | 'orderDepositVi'): { subject: string; htmlBody: string } {
    const vals = getEffectiveValues(kind, '');
    const live = readLiveFormContext();
    const now = new Date();
    const mNum = new Date(now.getTime() + 7 * 60 * 60 * 1000).getUTCMonth() + 1;
    const birthMonth = `Tháng ${mNum < 10 ? `0${mNum}` : mNum}`;
    const vars: Record<string, string> = {
      name: 'Nguyễn Minh Anh',
      code: 'ITSME-886699',
      phone: live.zalo,
      dob: live.drawDate,
      birthMonth,
      orderId: 'DH-261227-001',
      orderDate: live.drawDate,
      dueDate: live.drawDate,
      status: 'Đã đặt cọc',
      totalAmount: '500.000đ',
      depositAmount: '200.000đ',
      remainingAmount: '300.000đ',
      depositMethod: 'Chuyển khoản ngân hàng',
      depositNote: 'Đã nhận cọc 200.000đ — Hẹn lấy tại 80 Bà Triệu',
      address: live.storeAddress,
      storeAddress: live.storeAddress,
      zalo: live.zalo,
      website: live.website,
      companyEmail: live.companyEmail,
    };
    const fill = (s: string) => {
      let out = String(s || '');
      for (const [k, v] of Object.entries(vars)) {
        out = out.replace(new RegExp(`\\{${k}\\}`, 'gi'), () => v);
      }
      return out;
    };
    const paras = (txt: string, style: string) =>
      fill(txt)
        .replace(/\r\n/g, '\n')
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .map((l) => `<p style="${style}">${deps.esc(l)}</p>`)
        .join('');
    const bullets = (txt: string) =>
      fill(txt)
        .replace(/\r\n/g, '\n')
        .split('\n')
        .map((l) => l.trim().replace(/^[•\-*]\s*/, ''))
        .filter(Boolean)
        .map((l) => `<div style="margin:0 0 6px;color:#334155;">• ${deps.esc(l)}</div>`)
        .join('');

    const imagesHtml = renderEmailImagesHtml(vals.imageUrl || '', live.website);
    const subject = fill(vals.subject || getEmailCopyCodeDefault(kind, 'subject'));
    const introStr = vals.intro || getEmailCopyCodeDefault(kind, 'intro');
    const rulesStr = vals.rulesOrGuide || getEmailCopyCodeDefault(kind, 'rulesOrGuide');
    const footerStr = vals.footer || getEmailCopyCodeDefault(kind, 'footer');

    if (kind === 'orderDepositVi') {
      const htmlBody =
        '<div style="background:#f8fafc;padding:24px 12px;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">' +
        '<div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #bae6fd;border-radius:14px;padding:24px;">' +
        '<div style="border-bottom:2px solid #0284c7;padding-bottom:12px;margin-bottom:14px;">' +
        '<div style="font-size:19px;font-weight:bold;color:#0369a1;">ITSME DTG Studio — Xác nhận đặt cọc đơn hàng</div>' +
        `<div style="font-size:12px;color:#64748b;margin-top:3px;">Mã đơn: <strong>${deps.esc(vars.orderId)}</strong> • Mã KH: <strong>${deps.esc(vars.code)}</strong> • ${deps.esc(live.storeAddress)}</div>` +
        '</div>' +
        imagesHtml +
        paras(introStr, 'font-size:14px;line-height:1.65;color:#334155;margin:0 0 8px;') +
        '<div style="margin:12px 0;padding:10px 14px;background:#f0f9ff;border:1px solid #bae6fd;border-radius:10px;font-size:12.5px;color:#0c4a6e;line-height:1.6;">' +
        `<div><strong>Mã đơn hàng:</strong> <span style="font-family:monospace;font-weight:bold;">${deps.esc(vars.orderId)}</span> | <strong>Mã KH:</strong> <span style="font-family:monospace;font-weight:bold;">${deps.esc(vars.code)}</span></div>` +
        `<div><strong>Khách hàng:</strong> ${deps.esc(vars.name)} • SĐT: ${deps.esc(vars.phone)}</div>` +
        '</div>' +
        '<table style="width:100%;border-collapse:collapse;margin:12px 0;border:1px solid #cbd5e1;font-size:12.5px;">' +
        '<thead><tr style="background:#f1f5f9;border-bottom:1px solid #cbd5e1;">' +
        '<th style="padding:7px;text-align:left;">Sản phẩm / Mã SP</th>' +
        '<th style="padding:7px;text-align:left;">Màu &amp; Size</th>' +
        '<th style="padding:7px;text-align:center;">SL</th>' +
        '<th style="padding:7px;text-align:right;">Thành tiền</th>' +
        '</tr></thead><tbody>' +
        '<tr style="border-bottom:1px solid #e2e8f0;"><td style="padding:7px;"><strong style="color:#0369a1;">ITSME-051</strong> — Áo thun DTG</td><td style="padding:7px;">Màu: Đen • Size: L</td><td style="padding:7px;text-align:center;">1</td><td style="padding:7px;text-align:right;font-weight:bold;">250.000đ</td></tr>' +
        '<tr><td style="padding:7px;"><strong style="color:#0369a1;">ITSME-012</strong> — Áo thun Oversize</td><td style="padding:7px;">Màu: Trắng • Size: M</td><td style="padding:7px;text-align:center;">1</td><td style="padding:7px;text-align:right;font-weight:bold;">250.000đ</td></tr>' +
        '</tbody></table>' +
        '<div style="margin:14px 0;padding:14px 16px;background:#f8fafc;border:1.5px solid #0284c7;border-radius:12px;">' +
        `<div style="display:flex;justify-content:space-between;font-size:13px;padding:3px 0;"><span>Tổng giá trị đơn hàng:</span><strong style="font-family:monospace;">${deps.esc(vars.totalAmount)}</strong></div>` +
        `<div style="display:flex;justify-content:space-between;font-size:13.5px;padding:3px 0;color:#15803d;font-weight:bold;"><span>Số tiền đã đặt cọc:</span><strong style="font-family:monospace;">${deps.esc(vars.depositAmount)}</strong></div>` +
        '<hr style="border:none;border-top:1px dashed #cbd5e1;margin:6px 0;"/>' +
        `<div style="display:flex;justify-content:space-between;font-size:15px;padding:4px 0;color:#b45309;font-weight:bold;"><span>Còn thanh toán khi nhận hàng:</span><strong style="font-family:monospace;font-size:18px;color:#d97706;">${deps.esc(vars.remainingAmount)}</strong></div>` +
        '</div>' +
        `<div style="margin-top:12px;background:#f8fafc;border:1px solid #e2e8f0;padding:12px 14px;border-radius:10px;font-size:13px;line-height:1.7;">${bullets(rulesStr)}</div>` +
        '<hr style="border:none;border-top:1px solid #e2e8f0;margin:18px 0;"/>' +
        `<p style="font-size:12px;color:#64748b;margin:0;line-height:1.6;">${deps.esc(fill(footerStr))}</p>` +
        '</div></div>';
      return { subject, htmlBody };
    }

    const htmlBody =
      '<div style="background:#f8fafc;padding:24px 12px;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">' +
      '<div style="max-width:580px;margin:0 auto;background:#ffffff;border:1px solid #e9d5ff;border-radius:14px;padding:26px;">' +
      '<div style="border-bottom:2px solid #9333ea;padding-bottom:12px;margin-bottom:16px;">' +
      '<div style="font-size:20px;font-weight:bold;color:#7e22ce;">Chúc mừng sinh nhật từ ITSME DTG Studio</div>' +
      `<div style="font-size:12.5px;color:#64748b;margin-top:3px;">Quà tặng đặc quyền ${deps.esc(vars.birthMonth)} • ${deps.esc(live.storeAddress)}</div>` +
      '</div>' +
      imagesHtml +
      paras(introStr, 'font-size:14.5px;line-height:1.65;color:#1e293b;margin:0 0 8px;') +
      '<div style="margin:18px 0;padding:18px;text-align:center;background:#faf5ff;border:1.5px dashed #9333ea;border-radius:12px;">' +
      '<div style="font-size:11.5px;color:#6b21a8;text-transform:uppercase;letter-spacing:0.8px;font-weight:bold;">Mã khách hàng nhận quà tháng sinh nhật</div>' +
      `<div style="font-size:26px;font-weight:bold;letter-spacing:2.5px;color:#7e22ce;margin-top:6px;font-family:monospace;">${deps.esc(vars.code)}</div>` +
      `<div style="font-size:12.5px;color:#475569;margin-top:6px;">Khi ghé cửa hàng, bạn chỉ cần báo <strong>Số điện thoại</strong>, <strong>Họ tên</strong> hoặc <strong>Mã KH ${deps.esc(vars.code)}</strong>.</div>` +
      '</div>' +
      `<div style="background:#f8fafc;border:1px solid #e2e8f0;padding:14px 16px;border-radius:10px;font-size:13px;line-height:1.7;color:#1e293b;">${bullets(rulesStr)}</div>` +
      '<hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0;"/>' +
      `<p style="font-size:12px;color:#64748b;margin:0;line-height:1.6;">${deps.esc(fill(footerStr))}</p>` +
      '</div></div>';
    return { subject, htmlBody };
  }

  function resizeIframe(iframe: HTMLIFrameElement, secondPass = false) {
    try {
      const doc = iframe.contentDocument;
      if (!doc || !doc.body) return;
      const root = doc.body.firstElementChild as HTMLElement | null;
      const contentH = root ? Math.ceil(root.getBoundingClientRect().height) : doc.body.scrollHeight;
      const h = Math.max(contentH, 320);
      iframe.style.height = `${h + 16}px`;
      // The pane's scrollbar may appear after the first pass and re-wrap the letter: measure once more.
      if (!secondPass) window.setTimeout(() => resizeIframe(iframe, true), 60);
    } catch {}
  }

  function renderPreviewNow() {
    const iframe = document.getElementById('em-preview-iframe') as HTMLIFrameElement | null;
    const subEl = document.getElementById('em-modal-subject');
    const metaEl = document.getElementById('em-m-preview-meta');
    const live = readLiveFormContext();

    let builtSubject = '';
    let builtHtml = '';

    if (activeKind === 'surveyVi') {
      const copyForBuild = buildCopyForPreview('surveyVi', activeCampaignId);
      const camp = getCampaignById(activeCampaignId);
      const campCfg = getCampaignConfig(activeCampaignId);
      const campName =
        (activeCampaignId && camp?.name) ||
        campCfg?.campaignName ||
        deps.getState()?.survey?.config?.campaignName ||
        DEFAULT_SURVEY_CONFIG.campaignName ||
        'Chiến dịch Khai trương 230K';
      const voucher = computeVoucherValidity(campCfg, camp?.startedAt);
      const replyDefault = getFormReplyDefault(
        activeCampaignId,
        previewAnswer === 'no' ? 'replyNo' : 'replyYes',
      );
      const built = buildSurveyEmail(copyForBuild, {
        name: 'Nguyễn Minh Anh',
        code: 'ITSME-886699',
        phone: live.zalo,
        phoneLast4: '4902',
        campaignName: campName,
        replyMessage: replyDefault,
        answerKind: previewAnswer,
        giftValidUntil: voucher.validUntilDisplay,
        giftDuration: voucher.durationLabelVi,
        campaignStart: voucher.anchorDisplay,
        voucherValidityText: voucher.summaryVi,
        returningCustomer: previewReturning,
        crossEnrolledLuckyDraw: previewLucky,
        luckyValidUntil: previewLucky ? live.validUntil : '',
        storeAddress: live.storeAddress,
        zalo: live.zalo,
        website: live.website,
        companyEmail: live.companyEmail,
        validYears: live.validYears,
        claimMonths: live.claimMonths,
      });
      builtSubject = built.subject;
      builtHtml = built.htmlBody;
    } else if (activeKind === 'regVi' || activeKind === 'regEn') {
      const isEn = activeKind === 'regEn';
      const copyForBuild = buildCopyForPreview(activeKind, '');
      const built = buildRegistrationEmail(
        copyForBuild,
        {
          name: isEn ? 'Alex Nguyen' : 'Nguyễn Minh Anh',
          code: 'ITSME-886699',
          validUntil: live.validUntil,
          validYears: live.validYears,
          claimMonths: live.claimMonths,
          prize1: isEn ? live.p1En : live.p1Vi,
          prize2: isEn ? live.p2En : live.p2Vi,
          prize3: isEn ? live.p3En : live.p3Vi,
          storeAddress: live.storeAddress,
          zalo: live.zalo,
          website: live.website,
          companyEmail: live.companyEmail,
        },
        isEn,
      );
      builtSubject = built.subject;
      builtHtml = built.htmlBody;
    } else if (activeKind === 'winVi') {
      const copyForBuild = buildCopyForPreview('winVi', '');
      const built = buildWinnerEmail(copyForBuild, {
        name: 'Nguyễn Minh Anh',
        code: 'ITSME-886699',
        rank: 'GIẢI NHẤT',
        prize: live.p1Vi,
        drawDate: live.drawDate,
        deadline: live.deadline,
        claimMonths: live.claimMonths,
        storeAddress: live.storeAddress,
        zalo: live.zalo,
        website: live.website,
        companyEmail: live.companyEmail,
      });
      builtSubject = built.subject;
      builtHtml = built.htmlBody;
    } else {
      const simple = buildLegacySimplePreview(activeKind);
      builtSubject = simple.subject;
      builtHtml = simple.htmlBody;
    }

    if (subEl) subEl.textContent = `Tiêu đề: ${builtSubject}`;
    if (metaEl) {
      metaEl.textContent = `Người gửi: ${live.customFrom || live.companyEmail} • Khách trả lời về: ${live.companyEmail}`;
    }

    if (iframe) {
      const lang = activeKind === 'regEn' ? 'en' : 'vi';
      iframe.srcdoc =
        `<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">` +
        `<style>html,body{margin:0;padding:0;background:#f8fafc;overflow-x:hidden;}</style></head><body>${builtHtml}</body></html>`;
    }
  }

  function schedulePreviewRender() {
    if (previewTimer !== null) window.clearTimeout(previewTimer);
    previewTimer = window.setTimeout(() => {
      previewTimer = null;
      renderPreviewNow();
    }, 55);
  }

  function updateDirtyIndicators() {
    const dirtyEntries = getDirtyDraftEntries();
    const badge = document.getElementById('em-modal-dirty-badge');
    if (badge) {
      if (dirtyEntries.length > 0) {
        badge.textContent = dirtyEntries.length > 1 ? `● Chưa lưu (${dirtyEntries.length})` : '● Chưa lưu';
        badge.classList.remove('hidden');
        badge.classList.add('inline-flex');
      } else {
        badge.classList.add('hidden');
        badge.classList.remove('inline-flex');
      }
    }
    const dirtyKinds = new Set(dirtyEntries.map((d) => d.kind));
    modalEl?.querySelectorAll<HTMLButtonElement>('[data-em-modal-tab]').forEach((btn) => {
      const k = btn.dataset.emModalTab as EmailKind;
      const dot = btn.querySelector<HTMLElement>('[data-em-tab-dot]');
      if (dot) {
        dot.classList.toggle('hidden', !dirtyKinds.has(k));
        dot.classList.toggle('inline-block', dirtyKinds.has(k));
      }
    });
  }

  function updateCampaignBarStatus() {
    const bar = document.getElementById('em-m-campaign-bar');
    if (!bar) return;
    const isSurvey = activeKind === 'surveyVi';
    bar.classList.toggle('hidden', !isSurvey);
    if (!isSurvey) return;

    const statusEl = document.getElementById('em-m-campaign-status');
    const useGlobalBtn = document.getElementById('em-m-use-global-btn') as HTMLButtonElement | null;
    if (!activeCampaignId) {
      if (statusEl) {
        statusEl.textContent = 'Mẫu chung cho chiến dịch chưa sửa riêng';
        statusEl.className =
          'inline-flex items-center rounded-full border border-rule bg-paper px-2.5 py-0.5 text-[11px] font-semibold text-muted';
      }
      if (useGlobalBtn) useGlobalBtn.classList.add('hidden');
      return;
    }

    const eff = getEffectiveValues('surveyVi', activeCampaignId);
    const campDiff = buildSavePayload('surveyVi', activeCampaignId, eff, true);
    const hasCustom = Object.keys(campDiff).length > 0;
    if (statusEl) {
      if (hasCustom) {
        statusEl.textContent = 'Có chữ riêng';
        statusEl.className =
          'inline-flex items-center rounded-full border border-emerald-500/50 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300 light:text-emerald-800';
      } else {
        statusEl.textContent = 'Chưa sửa riêng, đang dùng mẫu chung';
        statusEl.className =
          'inline-flex items-center rounded-full border border-rule bg-paper px-2.5 py-0.5 text-[11px] font-medium text-muted';
      }
    }
    if (useGlobalBtn) {
      useGlobalBtn.classList.toggle('hidden', !hasCustom);
    }
  }

  function renderCampaignSelector() {
    const sel = document.getElementById('em-m-campaign-select') as HTMLSelectElement | null;
    if (!sel) return;
    const camps = getSurveyCampaigns();
    const activeId = getActiveSurveyCampaignId();
    const optsHtml: string[] = [];
    for (let i = 0; i < camps.length; i++) {
      const c = camps[i];
      if (!c?.id) continue;
      const isRunning = c.status === 'active' || String(c.id) === activeId;
      const label = isRunning ? `${c.name || c.id} (đang chạy)` : String(c.name || c.id);
      optsHtml.push(`<option value="${deps.esc(c.id)}">${deps.esc(label)}</option>`);
    }
    optsHtml.push('<option value="">Mẫu chung (cho chiến dịch chưa sửa riêng)</option>');
    sel.innerHTML = optsHtml.join('');

    const validIds = new Set(camps.map((c) => String(c?.id || '')));
    if (activeCampaignId && !validIds.has(activeCampaignId)) {
      activeCampaignId = activeId && validIds.has(activeId) ? activeId : '';
    }
    sel.value = activeCampaignId;
    updateCampaignBarStatus();
  }

  function renderTokensBar() {
    const boldHint = document.getElementById('em-m-bold-hint');
    if (boldHint) {
      boldHint.classList.toggle('hidden', !EMAIL_RICH_KINDS[activeKind]);
    }
    const listEl = document.getElementById('em-m-tokens-list');
    if (!listEl) return;
    const tokens = EMAIL_TOKENS[activeKind] || [];
    listEl.innerHTML = tokens
      .map(
        (t) =>
          `<button type="button" data-em-insert-token="${deps.esc(t.token)}" class="shrink-0 cursor-pointer whitespace-nowrap rounded-full border border-rule bg-paper px-2.5 py-1 text-[11px] font-medium text-ink transition-colors hover:border-accent hover:text-accent">` +
          `${deps.esc(t.label)} <span class="font-mono text-[10.5px] text-accent">${deps.esc(t.token)}</span>` +
          `</button>`,
      )
      .join('');
  }

  function updateFieldResetButton(fieldKey: string) {
    const btn = modalEl?.querySelector<HTMLButtonElement>(`[data-em-reset-field="${fieldKey}"]`);
    if (!btn) return;
    const campScope = activeKind === 'surveyVi' ? activeCampaignId : '';
    const eff = getEffectiveValues(activeKind, campScope);
    const origin = getBaselineValues(activeKind, campScope, true);
    const isDiff = normText(eff[fieldKey]) !== normText(origin[fieldKey]);
    btn.classList.toggle('hidden', !isDiff);
  }

  function renderFields() {
    const container = document.getElementById('em-m-fields');
    if (!container) return;
    const campScope = activeKind === 'surveyVi' ? activeCampaignId : '';
    const groups = EMAIL_FIELDS[activeKind] || [];
    const values = getEffectiveValues(activeKind, campScope);
    const origins = getBaselineValues(activeKind, campScope, true);

    container.innerHTML = groups
      .map((grp) => {
        const fieldsHtml = grp.fields
          .map((f) => {
            const val = values[f.key] ?? '';
            const isDiff = normText(val) !== normText(origins[f.key]);
            const placeholder =
              f.key === 'subject'
                ? 'Để trống: dùng tiêu đề gốc'
                : EMAIL_RICH_KINDS[activeKind]
                  ? 'Để trống: thư bỏ dòng này'
                  : 'Để trống: dùng chữ mẫu chuẩn';
            const inputId = `em-f-${f.key}`;
            const controlHtml =
              f.rows <= 1
                ? `<input id="${inputId}" data-em-field="${deps.esc(f.key)}" type="text" class="adm-input text-xs sm:text-sm" placeholder="${deps.esc(placeholder)}" value="${deps.esc(val)}" />`
                : `<textarea id="${inputId}" data-em-field="${deps.esc(f.key)}" rows="${f.rows}" class="adm-input text-xs leading-relaxed sm:text-sm" placeholder="${deps.esc(placeholder)}">${deps.esc(val)}</textarea>`;
            return `
              <div class="space-y-1">
                <div class="flex flex-wrap items-center justify-between gap-1.5">
                  <label for="${inputId}" class="text-xs font-semibold text-ink">${deps.esc(f.label)}</label>
                  <button
                    type="button"
                    data-em-reset-field="${deps.esc(f.key)}"
                    class="${isDiff ? '' : 'hidden '}cursor-pointer rounded-full border border-rule bg-paper px-2 py-0.5 text-[10.5px] font-semibold text-muted transition-colors hover:border-accent hover:text-accent"
                  >↺ chữ gốc</button>
                </div>
                ${controlHtml}
                ${f.hint ? `<p class="text-[11px] leading-snug text-muted">${deps.esc(f.hint)}</p>` : ''}
              </div>
            `;
          })
          .join('');

        return `
          <div class="adm-sub adm-bar-${grp.color} space-y-3">
            <h3 class="adm-sec-bar adm-sec-bar-title">${deps.esc(grp.title)}</h3>
            <div class="space-y-3">${fieldsHtml}</div>
          </div>
        `;
      })
      .join('');

    lastFocusedField = null;
  }

  function renderModalImageThumbs(rawImages: string) {
    const wrap = document.getElementById('em-m-images-thumbs');
    if (!wrap) return;
    const imgs = parseEmailImageUrls(rawImages);
    if (!imgs.length) {
      wrap.innerHTML = '';
      return;
    }
    wrap.innerHTML = imgs
      .map(
        (im, idx) => `
        <div class="flex items-center gap-2 rounded-lg border border-rule bg-paper p-1.5">
          <img src="${deps.esc(im.embedUrl)}" alt="Ảnh #${idx + 1}" class="h-12 w-12 shrink-0 rounded-md border border-rule bg-paper-2 object-cover" onerror="this.style.opacity='0.3';this.nextElementSibling?.querySelector('[data-img-err]')?.classList.remove('hidden')" />
          <div class="min-w-0 flex-1">
            <p class="truncate text-[11px] font-semibold text-ink">Ảnh #${idx + 1} • ${deps.esc(im.providerLabel)}</p>
            <p class="truncate font-mono text-[10px] text-muted">${deps.esc(im.rawUrl)}</p>
            <p data-img-err class="hidden text-[10px] font-semibold text-red-400">⚠️ Không tải được ảnh — kiểm tra lại quyền xem công khai!</p>
          </div>
          <button type="button" data-em-m-del-img="${idx}" class="shrink-0 cursor-pointer rounded-lg border border-red-500/40 bg-red-500/10 px-2 py-1 text-[10.5px] font-semibold text-red-400 hover:bg-red-500/25" title="Gỡ ảnh này">✕</button>
        </div>
      `,
      )
      .join('');
  }

  function syncImageControls() {
    const campScope = activeKind === 'surveyVi' ? activeCampaignId : '';
    const vals = getEffectiveValues(activeKind, campScope);
    const origins = getBaselineValues(activeKind, campScope, true);
    const ta = document.getElementById('em-m-images') as HTMLTextAreaElement | null;
    if (ta) ta.value = vals.imageUrl || '';
    const resetImgBtn = modalEl?.querySelector<HTMLButtonElement>('[data-em-reset-field="imageUrl"]');
    if (resetImgBtn) {
      resetImgBtn.classList.toggle('hidden', normText(vals.imageUrl) === normText(origins.imageUrl));
    }
    renderModalImageThumbs(vals.imageUrl || '');
  }

  function buildCatalogImageUrlForEmail(item: EmailStudioCatalogItem): string {
    const r2Base = sanitizePublicR2Url(
      deps.getState()?.storage?.r2PublicUrl || DEFAULT_STORAGE_CONFIG.r2PublicUrl,
    );
    if (item.r2Key) return `${r2Base}/${String(item.r2Key).replace(/^\/+/, '')}`;
    if (item.cldSrc && /^https?:\/\//i.test(item.cldSrc)) return item.cldSrc;
    if (item.driveId) return `https://lh3.googleusercontent.com/d/${item.driveId}=w1200`;
    return item.thumb || '';
  }

  function renderCatalogPicker(query = '') {
    const grid = document.getElementById('em-m-picker-grid');
    if (!grid) return;
    const q = query.trim().toLowerCase();
    const list = deps
      .getCatalog()
      .filter((item) => !q || `${item.id} ${item.title}`.toLowerCase().includes(q))
      .slice(0, 36);
    grid.innerHTML = list
      .map((item) => {
        const emailUrl = buildCatalogImageUrlForEmail(item);
        const srcLabel = item.r2Key ? 'R2' : item.cldSrc ? 'CLD' : 'Drive';
        return `
          <button type="button" data-pick-email-img="${deps.esc(emailUrl)}" class="group cursor-pointer overflow-hidden rounded-lg border border-rule bg-paper-2 text-left hover:border-accent">
            <img src="${deps.esc(item.thumb)}" alt="${deps.esc(item.title)}" loading="lazy" class="aspect-square w-full object-cover" />
            <div class="px-1.5 py-1">
              <p class="truncate text-[10px] font-semibold text-ink">${deps.esc(item.id)}</p>
              <span class="text-[9px] text-accent">${srcLabel}</span>
            </div>
          </button>
        `;
      })
      .join('');
  }

  function syncPreviewToggleButtons() {
    const wrap = document.getElementById('em-m-preview-toggles');
    if (!wrap) return;
    wrap.classList.toggle('hidden', activeKind !== 'surveyVi');
    if (activeKind !== 'surveyVi') return;

    wrap.querySelectorAll<HTMLButtonElement>('[data-em-prev-answer]').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.emPrevAnswer === previewAnswer);
    });
    wrap.querySelectorAll<HTMLButtonElement>('[data-em-prev-returning]').forEach((b) => {
      b.classList.toggle('is-active', (b.dataset.emPrevReturning === '1') === previewReturning);
    });
    wrap.querySelectorAll<HTMLButtonElement>('[data-em-prev-lucky]').forEach((b) => {
      b.classList.toggle('is-active', (b.dataset.emPrevLucky === '1') === previewLucky);
    });
  }

  function syncMobilePane() {
    const editPane = document.getElementById('em-pane-edit');
    const prevPane = document.getElementById('em-pane-preview');
    if (editPane) {
      editPane.classList.toggle('hidden', mobilePane !== 'edit');
      editPane.classList.add('lg:block');
    }
    if (prevPane) {
      prevPane.classList.toggle('hidden', mobilePane !== 'preview');
      prevPane.classList.toggle('flex', mobilePane === 'preview');
      prevPane.classList.add('lg:flex');
    }
    modalEl?.querySelectorAll<HTMLButtonElement>('[data-em-mobile-pane]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.emMobilePane === mobilePane);
    });
    if (mobilePane === 'preview') {
      const iframe = document.getElementById('em-preview-iframe') as HTMLIFrameElement | null;
      if (iframe) window.setTimeout(() => resizeIframe(iframe), 40);
    }
  }

  function renderModalWorkspace() {
    const titleEl = document.getElementById('em-modal-kind');
    if (titleEl) titleEl.textContent = KIND_TITLES[activeKind];

    modalEl?.querySelectorAll<HTMLButtonElement>('[data-em-modal-tab]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.emModalTab === activeKind);
    });

    renderCampaignSelector();
    renderTokensBar();
    renderFields();
    syncImageControls();
    syncPreviewToggleButtons();
    updateDirtyIndicators();
    syncMobilePane();
    renderPreviewNow();
  }

  function renderSummary() {
    const activeSurveyCampId = getActiveSurveyCampaignId();
    for (let i = 0; i < ALL_EMAIL_KINDS.length; i++) {
      const k = ALL_EMAIL_KINDS[i];
      const campScope = k === 'surveyVi' ? activeSurveyCampId : '';
      const vals = getEffectiveValues(k, campScope);
      const td = document.getElementById(`em-sum-${k}`);
      if (td) {
        td.textContent = vals.subject || getEmailCopyCodeDefault(k, 'subject') || '--';
      }
      const imgBadge = document.getElementById(`em-img-badge-${k}`);
      if (imgBadge) {
        const imgs = parseEmailImageUrls(vals.imageUrl || '');
        const parts: string[] = [];
        if (imgs.length > 0) {
          const sources = Array.from(
            new Set(
              imgs.map((x) =>
                x.provider === 'r2'
                  ? 'Cloudflare'
                  : x.provider === 'gdrive'
                    ? 'Google Drive'
                    : x.provider === 'cloudinary'
                      ? 'Cloudinary'
                      : 'HTTPS',
              ),
            ),
          ).join(', ');
          parts.push(
            `<span class="inline-flex items-center gap-1 rounded-full border border-emerald-500/45 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300 light:text-emerald-800">🖼️ Đính kèm ${imgs.length} ảnh (${deps.esc(sources)})</span>`,
          );
        } else {
          parts.push('<span class="text-[10px] text-muted">Chưa gắn ảnh</span>');
        }
        if (k === 'surveyVi' && activeSurveyCampId) {
          const campDiff = buildSavePayload('surveyVi', activeSurveyCampId, vals, true);
          if (Object.keys(campDiff).length > 0) {
            parts.push(
              '<span class="ml-1 inline-flex items-center rounded-full border border-amber-500/45 bg-amber-500/12 px-2 py-0.5 text-[10px] font-semibold text-amber-300 light:text-amber-800">Có chữ riêng chiến dịch</span>',
            );
          }
        }
        imgBadge.innerHTML = parts.join(' ');
      }
    }
    const replyEl = document.getElementById('em-replyto-display');
    const emailInput = document.getElementById('lk-company-email') as HTMLInputElement | null;
    if (replyEl) {
      replyEl.textContent = (
        emailInput?.value ||
        deps.getState()?.lucky?.companyEmail ||
        deps.defaultCompanyEmail
      ).trim();
    }
  }

  function isOpen(): boolean {
    return Boolean(modalEl && !modalEl.classList.contains('hidden'));
  }

  function open(kind: EmailKind = 'regVi', opts?: { campaignId?: string }) {
    if (!modalEl) return;
    activeKind = isEmailKind(kind) ? kind : 'regVi';
    if (activeKind === 'surveyVi') {
      if (opts?.campaignId !== undefined) {
        activeCampaignId = opts.campaignId;
      } else {
        activeCampaignId = getActiveSurveyCampaignId();
      }
      surveyCampaignInitialized = true;
      previewLucky = deps.getState()?.lucky?.crossEnrollEnabled !== false;
    }
    mobilePane = 'edit';

    const mainTo =
      (document.getElementById('em-test-to') as HTMLInputElement | null)?.value?.trim() ||
      deps.getState()?.lucky?.companyEmail ||
      deps.defaultCompanyEmail;
    const modalTo = document.getElementById('em-modal-test-to') as HTMLInputElement | null;
    if (modalTo && mainTo) modalTo.value = mainTo;

    modalEl.classList.remove('hidden');
    modalEl.classList.add('flex');
    document.body.style.overflow = 'hidden';
    renderModalWorkspace();
  }

  function close() {
    if (!modalEl) return;
    modalEl.classList.add('hidden');
    modalEl.classList.remove('flex');
    document.body.style.overflow = '';
    renderSummary();
  }

  async function saveAllDirtyDrafts() {
    const dirtyList = getDirtyDraftEntries();
    if (!dirtyList.length) {
      deps.toast('✅ Chưa có thay đổi nào cần lưu.');
      return;
    }

    const saveBtn = document.getElementById('em-modal-save-btn') as HTMLButtonElement | null;
    const prevText = saveBtn?.textContent || '💾 Lưu';
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.textContent = '⏳ Đang lưu...';
    }

    let savedAny = false;
    try {
      const state = deps.getState();
      for (let i = 0; i < dirtyList.length; i++) {
        const item = dirtyList[i];
        const copyPayload = buildSavePayload(item.kind, item.campaignId, item.values, true);
        const res = await deps.apiPost({
          action: 'adminSaveEmailCopy',
          data: {
            kind: item.kind,
            campaignId: item.campaignId,
            copy: copyPayload,
          },
        });
        savedAny = true;
        if (state && res?.lucky) {
          state.lucky = res.lucky;
        }
        if (item.campaignId && state?.survey && Array.isArray(state.survey.campaigns)) {
          const idx = state.survey.campaigns.findIndex(
            (c: any) => String(c?.id || '') === item.campaignId,
          );
          if (idx !== -1) {
            state.survey.campaigns[idx].emailCopy = res?.emailCopy ?? null;
          }
        }
        if (state?.survey && res?.lucky?.emailTemplates?.surveyVi) {
          state.survey.surveyEmailTemplate = res.lucky.emailTemplates.surveyVi;
        }
        // Keep anything typed while this save was still running.
        if (drafts.get(item.draftKey) === item.values) drafts.delete(item.draftKey);
      }

      if (state) deps.saveAdminStateCache(state);
      window.dispatchEvent(
        new CustomEvent('itsme:email-templates-updated', {
          detail: {
            emailTemplates: state?.lucky?.emailTemplates,
            emailCopy: state?.lucky?.emailCopy,
            campaigns: state?.survey?.campaigns,
          },
        }),
      );
      renderSummary();
      if (isOpen()) renderModalWorkspace();
      deps.toast('✅ Đã lưu nội dung và ảnh Email thành công!');
    } catch (err: any) {
      if (savedAny) {
        const state = deps.getState();
        if (state) deps.saveAdminStateCache(state);
        window.dispatchEvent(
          new CustomEvent('itsme:email-templates-updated', {
            detail: {
              emailTemplates: state?.lucky?.emailTemplates,
              emailCopy: state?.lucky?.emailCopy,
              campaigns: state?.survey?.campaigns,
            },
          }),
        );
        renderSummary();
      }
      updateDirtyIndicators();
      deps.toast(`❌ ${err?.message || 'Chưa lưu được chữ Email — bản nháp vẫn đang được giữ lại.'}`);
    } finally {
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.textContent = prevText;
      }
    }
  }

  async function sendTest(kind: EmailKind, targetEmail: string) {
    const to = targetEmail.trim();
    if (!to || !to.includes('@')) {
      deps.toast('❌ Vui lòng nhập địa chỉ Email nhận bản thử hợp lệ.');
      return;
    }
    const useModalScope = isOpen() && kind === activeKind;
    const campId =
      kind === 'surveyVi' ? (useModalScope ? activeCampaignId : getActiveSurveyCampaignId()) : '';
    const ansKind = kind === 'surveyVi' ? (useModalScope ? previewAnswer : 'yes') : 'yes';
    const returning = kind === 'surveyVi' ? (useModalScope ? previewReturning : false) : false;
    const lucky =
      kind === 'surveyVi'
        ? useModalScope
          ? previewLucky
          : deps.getState()?.lucky?.crossEnrollEnabled !== false
        : true;

    const emailCopy = buildTestEmailCopyPayload(kind, campId);
    const res = await deps.apiPost({
      action: 'adminSendTestEmail',
      data: {
        kind,
        to,
        campaignId: campId,
        answerKind: ansKind,
        returning,
        lucky,
        emailCopy,
        emailDelivery: deps.readEmailDelivery(),
      },
    });
    deps.toast(`✅ Đã gửi thư thử tới ${to} (${res?.detail || res?.provider || 'Gmail'}).`);
  }

  // ==================== EVENT BINDINGS ====================
  if (modalEl) {
    const iframe = document.getElementById('em-preview-iframe') as HTMLIFrameElement | null;
    if (iframe) {
      const onIframeLoad = () => {
        resizeIframe(iframe);
        try {
          const imgs = iframe.contentDocument?.querySelectorAll('img') || [];
          imgs.forEach((im) => {
            if (!im.complete) {
              im.addEventListener('load', () => resizeIframe(iframe), { once: true });
              im.addEventListener('error', () => resizeIframe(iframe), { once: true });
            }
          });
        } catch {}
      };
      iframe.addEventListener('load', onIframeLoad);
    }

    // Track focused field & cursor position for token insertion
    const fieldsRoot = document.getElementById('em-m-fields');
    if (fieldsRoot) {
      const rememberCursor = (ev: Event) => {
        const target = ev.target as HTMLElement | null;
        if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
          if (target.dataset.emField) {
            lastFocusedField = target;
            lastSelectionStart = target.selectionStart ?? target.value.length;
            lastSelectionEnd = target.selectionEnd ?? target.value.length;
          }
        }
      };
      fieldsRoot.addEventListener('focusin', rememberCursor);
      fieldsRoot.addEventListener('keyup', rememberCursor);
      fieldsRoot.addEventListener('mouseup', rememberCursor);
      fieldsRoot.addEventListener('select', rememberCursor);

      fieldsRoot.addEventListener('input', (ev) => {
        const target = ev.target as HTMLInputElement | HTMLTextAreaElement | null;
        const fieldKey = target?.dataset?.emField;
        if (!target || !fieldKey) return;
        lastFocusedField = target;
        lastSelectionStart = target.selectionStart ?? target.value.length;
        lastSelectionEnd = target.selectionEnd ?? target.value.length;
        const campScope = activeKind === 'surveyVi' ? activeCampaignId : '';
        setFieldValueInDraft(activeKind, campScope, fieldKey, target.value);
        updateFieldResetButton(fieldKey);
        updateCampaignBarStatus();
        updateDirtyIndicators();
        renderSummary();
        schedulePreviewRender();
      });

      fieldsRoot.addEventListener('click', (ev) => {
        const btn = (ev.target as HTMLElement | null)?.closest<HTMLButtonElement>('[data-em-reset-field]');
        const fieldKey = btn?.dataset.emResetField;
        if (!btn || !fieldKey) return;
        const campScope = activeKind === 'surveyVi' ? activeCampaignId : '';
        const originVal = getBaselineValues(activeKind, campScope, true)[fieldKey] ?? '';
        const inputEl = document.getElementById(`em-f-${fieldKey}`) as HTMLInputElement | HTMLTextAreaElement | null;
        if (inputEl) inputEl.value = originVal;
        setFieldValueInDraft(activeKind, campScope, fieldKey, originVal);
        updateFieldResetButton(fieldKey);
        updateCampaignBarStatus();
        updateDirtyIndicators();
        renderSummary();
        renderPreviewNow();
      });
    }

    // Token insertion buttons
    const tokensList = document.getElementById('em-m-tokens-list');
    tokensList?.addEventListener('click', (ev) => {
      const btn = (ev.target as HTMLElement | null)?.closest<HTMLButtonElement>('[data-em-insert-token]');
      const token = btn?.dataset.emInsertToken;
      if (!btn || !token) return;
      let target = lastFocusedField && lastFocusedField.isConnected ? lastFocusedField : null;
      if (!target) {
        target =
          (document.getElementById('em-f-intro') as HTMLTextAreaElement | null) ||
          (document.getElementById('em-f-subject') as HTMLInputElement | null) ||
          (modalEl.querySelector<HTMLInputElement | HTMLTextAreaElement>('[data-em-field]') || null);
      }
      if (!target) return;
      const start =
        target === lastFocusedField ? Math.min(lastSelectionStart, target.value.length) : target.value.length;
      const end =
        target === lastFocusedField ? Math.min(lastSelectionEnd, target.value.length) : target.value.length;
      const nextVal = target.value.slice(0, start) + token + target.value.slice(end);
      target.value = nextVal;
      const nextPos = start + token.length;
      target.focus();
      try {
        target.setSelectionRange(nextPos, nextPos);
      } catch {}
      lastFocusedField = target;
      lastSelectionStart = nextPos;
      lastSelectionEnd = nextPos;

      const fieldKey = target.dataset.emField || '';
      if (fieldKey) {
        const campScope = activeKind === 'surveyVi' ? activeCampaignId : '';
        setFieldValueInDraft(activeKind, campScope, fieldKey, nextVal);
        updateFieldResetButton(fieldKey);
        updateCampaignBarStatus();
        updateDirtyIndicators();
        renderSummary();
        renderPreviewNow();
      }
    });

    // Template tab switchers
    modalEl.querySelectorAll<HTMLButtonElement>('[data-em-modal-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextKind = btn.dataset.emModalTab;
        if (!isEmailKind(nextKind)) return;
        activeKind = nextKind;
        if (activeKind === 'surveyVi' && !surveyCampaignInitialized) {
          activeCampaignId = getActiveSurveyCampaignId();
          surveyCampaignInitialized = true;
          previewLucky = deps.getState()?.lucky?.crossEnrollEnabled !== false;
        }
        renderModalWorkspace();
      });
    });

    // Mobile Edit / Preview toggle
    modalEl.querySelectorAll<HTMLButtonElement>('[data-em-mobile-pane]').forEach((btn) => {
      btn.addEventListener('click', () => {
        mobilePane = btn.dataset.emMobilePane === 'preview' ? 'preview' : 'edit';
        syncMobilePane();
      });
    });

    // Survey campaign selector
    const campSel = document.getElementById('em-m-campaign-select') as HTMLSelectElement | null;
    campSel?.addEventListener('change', () => {
      activeCampaignId = campSel.value || '';
      surveyCampaignInitialized = true;
      renderFields();
      syncImageControls();
      updateCampaignBarStatus();
      updateDirtyIndicators();
      renderPreviewNow();
    });

    // "↺ Dùng lại mẫu chung" for current survey campaign
    document.getElementById('em-m-use-global-btn')?.addEventListener('click', () => {
      if (activeKind !== 'surveyVi' || !activeCampaignId) return;
      const baseline = getBaselineValues('surveyVi', activeCampaignId, true);
      const dk = draftKeyOf('surveyVi', activeCampaignId);
      if (isDraftEntryDirty('surveyVi', activeCampaignId, baseline)) {
        drafts.set(dk, { ...baseline });
      } else {
        drafts.delete(dk);
      }
      renderFields();
      syncImageControls();
      updateCampaignBarStatus();
      updateDirtyIndicators();
      renderSummary();
      renderPreviewNow();
      deps.toast('↺ Đã đưa bản nháp chiến dịch này về mẫu chung — bấm "💾 Lưu" để áp dụng.');
    });

    // "↺ Về chữ mẫu chuẩn" inside modal toolbar
    document.getElementById('em-modal-reset-btn')?.addEventListener('click', () => {
      if (
        !confirm(
          'Đưa toàn bộ chữ của mẫu thư đang mở về chữ mẫu chuẩn ban đầu?\n(Ảnh đính kèm vẫn giữ nguyên. Nhớ bấm "💾 Lưu" để áp dụng!)',
        )
      ) {
        return;
      }
      const campScope = activeKind === 'surveyVi' ? activeCampaignId : '';
      const curVals = getEffectiveValues(activeKind, campScope);
      const nextVals: Record<string, string> = { ...curVals };
      const validKeys = EMAIL_COPY_VALID_KEYS[activeKind];
      for (let i = 0; i < validKeys.length; i++) {
        const k = validKeys[i];
        if (k === 'imageUrl') continue;
        nextVals[k] = getCodeDefaultForScope(activeKind, k, campScope);
      }
      const dk = draftKeyOf(activeKind, campScope);
      if (isDraftEntryDirty(activeKind, campScope, nextVals)) {
        drafts.set(dk, nextVals);
      } else {
        drafts.delete(dk);
      }
      renderFields();
      updateCampaignBarStatus();
      updateDirtyIndicators();
      renderSummary();
      renderPreviewNow();
      deps.toast('↺ Đã nạp lại chữ mẫu chuẩn — bấm "💾 Lưu" để lưu lên hệ thống.');
    });

    // Image attachment controls
    const imgTa = document.getElementById('em-m-images') as HTMLTextAreaElement | null;
    const onImageValueChanged = (val: string) => {
      const campScope = activeKind === 'surveyVi' ? activeCampaignId : '';
      setFieldValueInDraft(activeKind, campScope, 'imageUrl', val);
      const resetImgBtn = modalEl.querySelector<HTMLButtonElement>('[data-em-reset-field="imageUrl"]');
      if (resetImgBtn) {
        const originImg = getBaselineValues(activeKind, campScope, true).imageUrl || '';
        resetImgBtn.classList.toggle('hidden', normText(val) === normText(originImg));
      }
      renderModalImageThumbs(val);
      updateCampaignBarStatus();
      updateDirtyIndicators();
      renderSummary();
      schedulePreviewRender();
    };

    imgTa?.addEventListener('input', () => onImageValueChanged(imgTa.value));

    modalEl.querySelector<HTMLButtonElement>('[data-em-reset-field="imageUrl"]')?.addEventListener('click', () => {
      const campScope = activeKind === 'surveyVi' ? activeCampaignId : '';
      const originImg = getBaselineValues(activeKind, campScope, true).imageUrl || '';
      if (imgTa) imgTa.value = originImg;
      onImageValueChanged(originImg);
    });

    document.getElementById('em-m-images-thumbs')?.addEventListener('click', (ev) => {
      const btn = (ev.target as HTMLElement | null)?.closest<HTMLButtonElement>('[data-em-m-del-img]');
      if (!btn || !imgTa) return;
      const removeIdx = Number(btn.dataset.emMDelImg);
      const imgs = parseEmailImageUrls(imgTa.value);
      const targetEmbed = imgs[removeIdx]?.embedUrl;
      if (!targetEmbed) return;
      const kept = imgTa.value
        .replace(/\r\n/g, '\n')
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => {
          if (!l) return false;
          const parsed = parseEmailImageUrls(l);
          return !parsed.length || parsed[0].embedUrl !== targetEmbed;
        });
      imgTa.value = kept.join('\n');
      onImageValueChanged(imgTa.value);
    });

    document.getElementById('em-m-quick-add')?.addEventListener('click', () => {
      const inp = document.getElementById('em-m-quick-url') as HTMLInputElement | null;
      if (!inp || !imgTa) return;
      const u = inp.value.trim();
      if (!/^https?:\/\//i.test(u)) {
        deps.toast('⚠️ Hãy dán đường dẫn ảnh bắt đầu bằng https://');
        return;
      }
      imgTa.value = imgTa.value.trim() ? `${imgTa.value.trim()}\n${u}` : u;
      inp.value = '';
      onImageValueChanged(imgTa.value);
      deps.toast('🖼️ Đã thêm ảnh vào mẫu thư.');
    });

    document.getElementById('em-m-picker-toggle')?.addEventListener('click', () => {
      const panel = document.getElementById('em-m-picker-panel');
      if (!panel) return;
      const opening = panel.classList.contains('hidden');
      panel.classList.toggle('hidden', !opening);
      if (opening) {
        renderCatalogPicker((document.getElementById('em-m-picker-search') as HTMLInputElement)?.value || '');
      }
    });

    document.getElementById('em-m-picker-search')?.addEventListener('input', (ev) => {
      renderCatalogPicker((ev.target as HTMLInputElement).value || '');
    });

    document.getElementById('em-m-picker-grid')?.addEventListener('click', (ev) => {
      const btn = (ev.target as HTMLElement | null)?.closest<HTMLButtonElement>('[data-pick-email-img]');
      const url = btn?.dataset.pickEmailImg || '';
      if (!url || !imgTa) return;
      imgTa.value = imgTa.value.trim() ? `${imgTa.value.trim()}\n${url}` : url;
      onImageValueChanged(imgTa.value);
      deps.toast('🖼️ Đã gắn ảnh từ kho ITSME vào thư.');
    });

    // Survey preview toggles
    document.getElementById('em-m-preview-toggles')?.addEventListener('click', (ev) => {
      const btn = (ev.target as HTMLElement | null)?.closest<HTMLButtonElement>('button');
      if (!btn) return;
      if (btn.dataset.emPrevAnswer) {
        previewAnswer = btn.dataset.emPrevAnswer === 'no' ? 'no' : 'yes';
      } else if (btn.dataset.emPrevReturning !== undefined) {
        previewReturning = btn.dataset.emPrevReturning === '1';
      } else if (btn.dataset.emPrevLucky !== undefined) {
        previewLucky = btn.dataset.emPrevLucky === '1';
      } else {
        return;
      }
      syncPreviewToggleButtons();
      renderPreviewNow();
    });

    // Save / Test / Close buttons
    document.getElementById('em-modal-save-btn')?.addEventListener('click', () => {
      void saveAllDirtyDrafts();
    });

    document.getElementById('em-modal-test-btn')?.addEventListener('click', async () => {
      const btn = document.getElementById('em-modal-test-btn') as HTMLButtonElement | null;
      const to =
        (document.getElementById('em-modal-test-to') as HTMLInputElement | null)?.value ||
        deps.defaultCompanyEmail;
      if (btn) btn.disabled = true;
      try {
        await sendTest(activeKind, to);
      } catch (err: any) {
        deps.toast(`❌ ${err?.message || 'Chưa gửi được thư thử.'}`);
      } finally {
        if (btn) btn.disabled = false;
      }
    });

    document.getElementById('em-modal-close')?.addEventListener('click', close);
  }

  // Global window listeners (cleaned up on astro:before-swap)
  const onKeydown = (ev: KeyboardEvent) => {
    if (ev.key === 'Escape' && isOpen()) {
      close();
    }
  };
  window.addEventListener('keydown', onKeydown);
  cleanups.push(() => window.removeEventListener('keydown', onKeydown));

  const onOpenEvent = (ev: Event) => {
    const detail = (ev as CustomEvent)?.detail || {};
    const k = isEmailKind(detail.kind) ? detail.kind : 'surveyVi';
    open(k, detail.campaignId !== undefined ? { campaignId: String(detail.campaignId) } : undefined);
  };
  window.addEventListener('itsme:open-email-editor', onOpenEvent);
  cleanups.push(() => window.removeEventListener('itsme:open-email-editor', onOpenEvent));

  const onBeforeSwap = () => {
    if (previewTimer !== null) {
      window.clearTimeout(previewTimer);
      previewTimer = null;
    }
    if (isOpen()) {
      document.body.style.overflow = '';
    }
    for (let i = 0; i < cleanups.length; i++) cleanups[i]();
    if (modalEl && modalEl.parentElement === document.body) {
      modalEl.remove();
    }
  };
  document.addEventListener('astro:before-swap', onBeforeSwap, { once: true });

  return {
    open,
    close,
    syncState() {
      renderSummary();
      if (isOpen()) {
        renderCampaignSelector();
        updateDirtyIndicators();
        renderPreviewNow();
      }
    },
    renderSummary,
    getActiveKind: () => activeKind,
    sendTest,
    reset() {
      drafts.clear();
      activeCampaignId = '';
      surveyCampaignInitialized = false;
      if (isOpen()) close();
    },
  };
}
