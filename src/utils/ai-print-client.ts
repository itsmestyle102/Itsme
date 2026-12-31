/**
 * On-demand client panel for customer AI print drawing (`POST /api/ai-print`).
 * Loaded strictly via dynamic `await import('../utils/ai-print-client')` when the customer clicks
 * "✨ AI vẽ hình in" inside `/tu-thiet-ke` or `DetailPrintSwapDock.astro`.
 *
 * Rules:
 * - Zero prompt/image storage on the server; local white-background removal runs immediately
 *   on the customer's device via `removeBackground()` (`fillEnclosedHoles: false`).
 * - When signed in as Admin (`itsme-admin-token-v1`), requests a short-lived HMAC ticket from
 *   Apps Script (`{ action: 'adminEdgeTicket', token }`) and sends `X-ITSME-Ticket`; if unavailable,
 *   sends the request without a ticket.
 * - "Dùng hình này" feeds `ai-ve.png` into `addOwnPicture()` (`utils/print-library.ts`) with the
 *   original prompt attached so order messages include "Hình AI vẽ: <mô tả>, mình gửi kèm ảnh đã lưu".
 */
import { SITE_CONFIG } from '../config/site';
import {
  AI_QUOTA_EVENT,
  aiPrintEndpoint,
  readAdminToken,
  readStoredQuota,
  writeStoredQuota,
  type AiQuotaEventDetail,
} from './ai-print-quota';
import { removeBackground } from './bg-removal';
import { printDoc } from './print-doc';
import { addOwnPicture, type OwnPicture } from './print-library';
import { bilingualHtml } from './print-studio';
import type { PrintLibraryItem } from './prints';
import { formatReadableCopyHtml } from './readable-copy';
import { smartSearch, words } from './smart-search';
import { withKolTag } from './zalo-message';

export interface AiPrintPanelOptions {
  container: HTMLElement;
  onUse: (own: OwnPicture, prompt: string) => void;
  onFindSimilar?: (prompt: string) => void;
  onClose?: () => void;
  onToast?: (vi: string, en: string) => void;
}

export interface AiPrintPanelHandle {
  open: () => void;
  close: (opts?: { silent?: boolean }) => void;
  isOpen: () => boolean;
  refreshLang: () => void;
  dispose: () => void;
}

interface CachedEdgeTicket {
  ticket: string;
  expiresAtMs: number;
  adminToken: string;
}

interface GeneratedAiArt {
  prompt: string;
  rawBlob: Blob;
  originalUrl: string;
  cutoutBlob: Blob | null;
  cutoutUrl: string;
  removeBgOn: boolean;
  bgAvailable: boolean;
  bgNoteVi: string;
  bgNoteEn: string;
}

interface AiErrorView {
  vi: string;
  en: string;
  showZalo: boolean;
  showFindSimilar: boolean;
  clearOnEdit: boolean;
}

const STYLES_ID = 'itsme-ai-print-styles';
const AI_OUTPUT_FILENAME = 'ai-ve.png';
const MIN_PROMPT_LEN = 3;
const MAX_PROMPT_LEN = 200;
const DEFAULT_VISITOR_DAILY_LIMIT = 3;
const DEFAULT_SHOP_DAILY_LIMIT = 120;
const TICKET_REFRESH_MARGIN_MS = 60_000;
const TICKET_TIMEOUT_MS = 8_000;

function readClampedLimit(raw: unknown, fallback: number, min: number, max: number): number {
  if (raw === '' || raw === null || raw === undefined || typeof raw === 'boolean') return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function getLiveAiPrintLimits(): { shopLimit: number; visitorLimit: number } {
  const studio =
    typeof window !== 'undefined'
      ? (window as any).__ITSME_LIVE_CONFIG__?.customPrintStudio
      : undefined;
  return {
    shopLimit: readClampedLimit(studio?.aiPrintShopDailyLimit, DEFAULT_SHOP_DAILY_LIMIT, 1, 10000),
    visitorLimit: readClampedLimit(studio?.aiPrintVisitorDailyLimit, DEFAULT_VISITOR_DAILY_LIMIT, 1, 50),
  };
}

const SUGGESTIONS: ReadonlyArray<{
  labelVi: string;
  labelEn: string;
  promptVi: string;
  promptEn: string;
}> = [
  {
    labelVi: '🏮 Cố\u00A0đô Huế',
    labelEn: '🏮 Hue City',
    promptVi: 'Cầu Trường Tiền và sông Hương Huế phong cách vẽ màu nước tối giản',
    promptEn: 'Minimalist watercolor illustration of Trang Tien Bridge and Perfume River in Hue',
  },
  {
    labelVi: '🐱 Thú\u00A0cưng',
    labelEn: '🐱 Cute pet',
    promptVi: 'Chú mèo mướp dễ thương đội nón lá ôm ly cà phê muối',
    promptEn: 'Cute tabby cat wearing a conical hat holding a cup of iced salt coffee',
  },
  {
    labelVi: '💐 Biểu\u00A0tượng kỷ\u00A0niệm',
    labelEn: '💐 Keepsake emblem',
    promptVi: 'Vòng hoa sen và trái tim kỷ niệm phong cách vẽ tay tinh tế',
    promptEn: 'Delicate hand-drawn lotus wreath and heart emblem for a special memory',
  },
];

let cachedTicket: CachedEdgeTicket | null = null;
let inflightTicket: Promise<string> | null = null;

const isEnLang = () =>
  typeof document !== 'undefined' && document.documentElement.dataset.lang === 'en';

function getWebhookUrl(): string {
  const domUrl =
    typeof document !== 'undefined'
      ? document.getElementById('wishlist-modal')?.dataset?.webhook || ''
      : '';
  return domUrl || SITE_CONFIG.googleSheetWebhookUrl;
}

function getLiveZaloContact(): { url: string; phone: string } {
  const contact = (window as any).__ITSME_LIVE_CONFIG__?.marketing?.contact;
  const url =
    (typeof contact?.zaloUrl === 'string' && contact.zaloUrl.trim()) || SITE_CONFIG.zaloUrl;
  const phone =
    (typeof contact?.zaloPhone === 'string' && contact.zaloPhone.trim()) || SITE_CONFIG.zaloPhone;
  return { url, phone };
}

function cleanPromptText(raw: string): string {
  return String(raw || '')
    .normalize('NFC')
    .replace(/[\u00AD\u200B-\u200D\uFEFF]/g, '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseExpiresAtMs(rawExpires: unknown, ticket: string): number {
  if (typeof rawExpires === 'number' && Number.isFinite(rawExpires) && rawExpires > 0) {
    return rawExpires < 1e12 ? rawExpires * 1000 : rawExpires;
  }
  if (typeof rawExpires === 'string' && rawExpires.trim()) {
    const trimmed = rawExpires.trim();
    if (/^\d+$/.test(trimmed)) {
      const n = Number(trimmed);
      if (Number.isFinite(n) && n > 0) return n < 1e12 ? n * 1000 : n;
    }
    const parsed = Date.parse(trimmed);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  const fromTicket = Number(String(ticket || '').split('.')[1]);
  if (Number.isFinite(fromTicket) && fromTicket > 0) {
    return fromTicket < 1e12 ? fromTicket * 1000 : fromTicket;
  }
  return Date.now() + 5 * 60_000;
}

export async function fetchAdminEdgeTicket(
  token: string,
  forceRefresh: boolean,
  outerSignal?: AbortSignal,
): Promise<string> {
  if (!token || outerSignal?.aborted) return '';
  if (
    !forceRefresh &&
    cachedTicket &&
    cachedTicket.adminToken === token &&
    cachedTicket.expiresAtMs - Date.now() >= TICKET_REFRESH_MARGIN_MS
  ) {
    return cachedTicket.ticket;
  }
  if (forceRefresh) {
    cachedTicket = null;
    inflightTicket = null;
  }
  if (inflightTicket) {
    try {
      return await inflightTicket;
    } catch {
      return '';
    }
  }

  const webhookUrl = getWebhookUrl();
  if (!webhookUrl) return '';

  const req = (async (): Promise<string> => {
    const ac = new AbortController();
    const timer = window.setTimeout(() => ac.abort(), TICKET_TIMEOUT_MS);
    const onOuterAbort = () => ac.abort();
    outerSignal?.addEventListener('abort', onOuterAbort, { once: true });
    try {
      const res = await fetch(webhookUrl, {
        method: 'POST',
        redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'adminEdgeTicket', token }),
        signal: ac.signal,
      });
      if (!res.ok) return '';
      const data = (await res.json()) as { ok?: unknown; ticket?: unknown; expiresAt?: unknown };
      const ticket = typeof data?.ticket === 'string' ? data.ticket.trim() : '';
      if (!data?.ok || !ticket) return '';
      cachedTicket = {
        ticket,
        expiresAtMs: parseExpiresAtMs(data.expiresAt, ticket),
        adminToken: token,
      };
      return ticket;
    } catch {
      return '';
    } finally {
      window.clearTimeout(timer);
      outerSignal?.removeEventListener('abort', onOuterAbort);
    }
  })();

  inflightTicket = req;
  try {
    return await req;
  } finally {
    if (inflightTicket === req) inflightTicket = null;
  }
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const clean = base64.replace(/^data:image\/[a-z+.-]+;base64,/i, '').replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType || 'image/jpeg' });
}

function disposeCanvas(canvas: HTMLCanvasElement | null | undefined): void {
  if (!canvas) return;
  canvas.width = 0;
  canvas.height = 0;
}

async function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  const blob = await new Promise<Blob | null>((resolve) => {
    try {
      canvas.toBlob((out) => resolve(out), 'image/png');
    } catch {
      resolve(null);
    }
  });
  if (blob && blob.size > 0) return blob;
  try {
    const dataUrl = canvas.toDataURL('image/png');
    const res = await fetch(dataUrl);
    const fallback = await res.blob();
    return fallback.size > 0 ? fallback : null;
  } catch {
    return null;
  }
}

async function blobToPngBlob(rawBlob: Blob): Promise<Blob> {
  if (rawBlob.type === 'image/png') return rawBlob;
  const url = URL.createObjectURL(rawBlob);
  const canvas = document.createElement('canvas');
  try {
    const img = new Image();
    img.src = url;
    if (typeof img.decode === 'function') {
      await img.decode();
    } else {
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Image decode failed'));
      });
    }
    canvas.width = Math.max(1, img.naturalWidth || img.width);
    canvas.height = Math.max(1, img.naturalHeight || img.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) return rawBlob;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return (await canvasToPngBlob(canvas)) || rawBlob;
  } catch {
    return rawBlob;
  } finally {
    disposeCanvas(canvas);
    URL.revokeObjectURL(url);
  }
}

const PROMPT_FILLER_PHRASES: readonly string[] = [
  'phong cách', 'phong cach', 'kiểu vẽ', 'kieu ve', 'tranh vẽ', 'tranh ve',
  'hình vẽ', 'hinh ve', 'minh họa', 'minh hoa', 'nền trắng', 'nen trang',
  'không kèm chữ', 'khong kem chu', 'không chữ', 'khong chu', 'vẽ màu nước',
  've mau nuoc', 'màu nước', 'mau nuoc', 'vẽ tay', 've tay', 'tinh tế', 'tinh te',
  'cho mình', 'cho minh', 'giúp mình', 'giup minh', 'tạo hình', 'tao hinh',
  'thiết kế', 'thiet ke', 'in lên áo', 'in len ao', 'trên áo', 'tren ao',
  'rất đẹp', 'rat dep', 'siêu đẹp', 'sieu dep', 'sắc nét', 'sac net',
  'in the style of', 'style of', 'illustration of', 'drawing of',
  'picture of', 'image of', 'white background', 'no text',
  'holding a', 'wearing a', 'with a', 'for a',
];

const VN_ACCENTED_FILLER_WORDS = new Set(
  (
    'vẽ tạo làm kiểu dạng ảnh hình tranh mẫu áo in và với của cho một những các ' +
    'con chú chiếc cái bức đang đội cầm ôm mặc ngồi đứng nhìn rất thật đẹp xinh ' +
    'nhỏ lớn to trên dưới trong ngoài bên cạnh như có là ở tại này đó nền màu ' +
    'nét tay giúp mình tinh tế kèm không phong cách'
  ).split(' '),
);

const ASCII_FILLER_WORDS = new Set(
  (
    've tao lam phong cach kieu dang anh hinh tranh mau ao in va voi cua mot nhung cac ' +
    'con chiec cai buc dang doi cam om mac ngoi dung nhin rat that dep xinh ' +
    'nho lon tren duoi trong ngoai ben canh nhu o tai nay nen net tay giup minh ' +
    'tinh te kem khong draw drawing paint painting illustrate illustration sketch ' +
    'render design style styled graphic art artwork sticker image picture photo ' +
    'shirt tshirt tee print background white isolated centered simple delicate ' +
    'hand drawn watercolor a an the of on at to for with and or by from very ' +
    'wearing holding sitting standing looking'
  ).split(' '),
);

function extractMeaningfulPromptTokens(rawPrompt: string): string[] {
  const nfc = cleanPromptText(rawPrompt);
  if (!nfc) return [];
  const hasVnAccents = /[à-ỹ]/i.test(nfc);

  let stripped = nfc;
  for (const phrase of PROMPT_FILLER_PHRASES) {
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
    stripped = stripped.replace(new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'giu'), ' ');
  }

  const rawTokens = stripped
    .split(/[\s,.;:!?/()[\]{}"'–—|+-]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  return rawTokens.filter((tok) => {
    const low = tok.toLowerCase();
    const norm = words(low);
    if (!norm) return false;
    if (hasVnAccents) {
      if (VN_ACCENTED_FILLER_WORDS.has(low)) return false;
    } else if (ASCII_FILLER_WORDS.has(norm)) {
      return false;
    }
    return ASCII_FILLER_WORDS.has(low) ? false : norm.length >= 2 || /\d/.test(norm);
  });
}

/**
 * Picks the best search query for ready-made prints when AI quota runs out:
 * tries the full prompt via `smartSearch` first (same as `print-library.ts`), then meaningful
 * phrases/words after dropping prompt filler like "phong cách" / "vẽ", and returns `''` if
 * nothing matches so the caller clears the search box to show the whole library.
 */
export function findBestSimilarPrintQuery(
  rawPrompt: string,
  prints: ReadonlyArray<PrintLibraryItem>,
): string {
  const cleaned = cleanPromptText(rawPrompt);
  if (!cleaned) return '';

  const docs = prints.filter((p) => p.r2Key || p.src || p.driveId).map(printDoc);
  if (!docs.length) return '';

  // Kết quả "gần đúng" của cả câu thường lạc đề: chỉ dùng khi không từ nào khớp thật
  const full = smartSearch(cleaned, docs);
  if (full.items.length > 0 && !full.near) return cleaned;
  let nearFallback = full.items.length > 0 ? cleaned : '';

  const tokens = extractMeaningfulPromptTokens(cleaned);
  if (!tokens.length) return nearFallback;

  const seen = new Set<string>([words(cleaned)]);
  const pickFromTier = (candidates: string[]): string => {
    for (const cand of candidates) {
      const norm = words(cand);
      if (!norm || seen.has(norm)) continue;
      seen.add(norm);
      const res = smartSearch(cand, docs);
      if (res.items.length > 0) {
        if (!res.near) return cand;
        if (!nearFallback) nearFallback = cand;
      }
    }
    return '';
  };

  if (tokens.length >= 2) {
    const joined = pickFromTier([tokens.join(' ')]);
    if (joined) return joined;
  }

  for (const size of [3, 2]) {
    if (tokens.length < size) continue;
    const phrases: string[] = [];
    for (let i = 0; i <= tokens.length - size; i += 1) {
      phrases.push(tokens.slice(i, i + size).join(' '));
    }
    const found = pickFromTier(phrases);
    if (found) return found;
  }

  return pickFromTier(tokens) || nearFallback;
}

function mapServerError(code: string): AiErrorView {
  switch (code) {
    case 'limit-you':
    case 'limit-shop':
      return {
        vi: 'Lượt dùng đã hết, vì lượng khách sử dụng quá nhiều trong 1 ngày. Vui lòng quay lại sau',
        en: 'Daily draws have run out due to high demand today. Please check back later',
        showZalo: true,
        showFindSimilar: true,
        clearOnEdit: false,
      };
    case 'blocked':
      return {
        vi: 'Mô\u00A0tả này chưa vẽ được — bạn thử ý tưởng khác, không dùng tên thương\u00A0hiệu hay nhân\u00A0vật nhé!',
        en: "This description can't be drawn — please try another idea without brands or copyrighted characters!",
        showZalo: false,
        showFindSimilar: false,
        clearOnEdit: true,
      };
    case 'prompt':
      return {
        vi: 'Bạn gõ mô\u00A0tả ngắn từ 3 đến 200 ký tự để AI dễ vẽ nhé!',
        en: 'Please enter a short description (3 to 200 characters) so AI can draw it!',
        showZalo: false,
        showFindSimilar: false,
        clearOnEdit: true,
      };
    default:
      return {
        vi: 'Tạm chưa vẽ được lúc này — bạn thử lại sau ít phút nhé!',
        en: "AI drawing isn't available right now — please try again in a few minutes!",
        showZalo: false,
        showFindSimilar: false,
        clearOnEdit: true,
      };
  }
}

function formatReadableBilingual(vi: string, en: string): string {
  return `<span class="lang-vi">${formatReadableCopyHtml(vi)}</span><span class="lang-en">${formatReadableCopyHtml(en)}</span>`;
}

function ensureAiPanelStyles(): void {
  if (typeof document === 'undefined' || document.getElementById(STYLES_ID)) return;
  const style = document.createElement('style');
  style.id = STYLES_ID;
  style.textContent = `
.itsme-ai-box {
  width: 100%;
  max-width: 100%;
  min-width: 0;
  box-sizing: border-box;
  border: 1px solid color-mix(in srgb, var(--color-accent) 45%, var(--color-rule));
  border-radius: 1rem;
  background-color: var(--color-paper);
  padding: 0.7rem;
  color: var(--color-ink);
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}
.itsme-ai-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  min-width: 0;
}
.itsme-ai-title {
  margin: 0;
  font-size: 0.85rem;
  font-weight: 700;
  line-height: 1.3;
  min-width: 0;
}
.itsme-ai-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 2.75rem;
  min-height: 2.75rem;
  padding: 0 0.6rem;
  border: 1px solid var(--color-rule);
  border-radius: 0.75rem;
  background-color: var(--color-paper-2);
  color: var(--color-ink);
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
  flex-shrink: 0;
}
.itsme-ai-close:hover {
  border-color: var(--color-accent);
  color: var(--color-accent);
}
.itsme-ai-quota {
  margin: 0;
  font-size: 0.72rem;
  line-height: 1.35;
  color: var(--color-muted);
}
.itsme-ai-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  min-width: 0;
}
.itsme-ai-chip {
  display: inline-flex;
  align-items: center;
  min-height: 2.25rem;
  max-width: 100%;
  padding: 0.25rem 0.6rem;
  border: 1px solid var(--color-rule);
  border-radius: 999px;
  background-color: var(--color-paper-2);
  color: var(--color-ink);
  font-size: 0.72rem;
  font-weight: 600;
  line-height: 1.25;
  cursor: pointer;
  text-align: left;
  transition: border-color 150ms, color 150ms;
}
.itsme-ai-chip:hover:not(:disabled) {
  border-color: var(--color-accent);
  color: var(--color-accent);
}
.itsme-ai-chip:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.itsme-ai-label-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem;
  font-size: 0.74rem;
  font-weight: 600;
  color: var(--color-muted);
}
.itsme-ai-count {
  font-variant-numeric: tabular-nums;
  font-size: 0.7rem;
  font-weight: 500;
  flex-shrink: 0;
}
.itsme-ai-textarea {
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  border: 1px solid var(--color-rule);
  border-radius: 0.75rem;
  background-color: var(--color-paper-2);
  padding: 0.55rem 0.7rem;
  color: var(--color-ink);
  font-size: 0.92rem;
  line-height: 1.4;
  resize: vertical;
  min-height: 4.1rem;
}
.itsme-ai-textarea:focus {
  outline: none;
  border-color: var(--color-accent);
}
.itsme-ai-textarea:disabled {
  opacity: 0.65;
}
.itsme-ai-hint {
  margin: 0;
  font-size: 0.7rem;
  line-height: 1.35;
  color: var(--color-muted);
}
.itsme-ai-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  min-height: 2.75rem;
  min-width: 0;
  padding: 0.45rem 0.75rem;
  border: 1px solid var(--color-rule);
  border-radius: 0.75rem;
  background-color: var(--color-paper-2);
  color: var(--color-ink);
  font-size: 0.78rem;
  font-weight: 700;
  line-height: 1.25;
  text-align: center;
  cursor: pointer;
  transition: border-color 150ms, background-color 150ms, opacity 150ms;
}
.itsme-ai-btn:hover:not(:disabled) {
  border-color: var(--color-accent);
}
.itsme-ai-btn.is-primary {
  border-color: var(--color-accent);
  background-color: var(--color-accent);
  color: var(--color-on-accent);
}
.itsme-ai-btn.is-primary:hover:not(:disabled) {
  opacity: 0.92;
}
.itsme-ai-btn.is-active {
  border-color: var(--color-accent);
  background-color: color-mix(in srgb, var(--color-accent) 16%, var(--color-paper-2));
  color: var(--color-accent);
}
.itsme-ai-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.itsme-ai-busy {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  border: 1px solid color-mix(in srgb, var(--color-accent) 40%, var(--color-rule));
  border-radius: 0.75rem;
  background-color: var(--color-paper-2);
  padding: 0.55rem 0.7rem;
  font-size: 0.75rem;
  font-weight: 600;
  line-height: 1.35;
}
.itsme-ai-busy.hidden {
  display: none;
}
.itsme-ai-spin {
  width: 1.15rem;
  height: 1.15rem;
  flex-shrink: 0;
  border: 2.5px solid rgb(100 116 139 / 0.35);
  border-top-color: var(--color-accent);
  border-radius: 999px;
  animation: itsmeAiSpin 0.85s linear infinite;
}
@keyframes itsmeAiSpin {
  to {
    transform: rotate(360deg);
  }
}
.itsme-ai-error {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  border: 1px solid rgb(245 158 11 / 0.5);
  border-radius: 0.75rem;
  background-color: rgb(245 158 11 / 0.12);
  padding: 0.55rem 0.7rem;
  font-size: 0.75rem;
  line-height: 1.4;
  color: var(--color-ink);
}
.itsme-ai-error.hidden {
  display: none;
}
.itsme-ai-zalo {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  min-height: 2.75rem;
  padding: 0.45rem 0.8rem;
  border-radius: 0.75rem;
  background-color: var(--color-accent);
  color: var(--color-on-accent);
  font-size: 0.78rem;
  font-weight: 700;
  line-height: 1.25;
  text-align: center;
  text-decoration: none;
}
.itsme-ai-zalo.hidden {
  display: none;
}
.itsme-ai-zalo:hover {
  opacity: 0.92;
}
.itsme-ai-result {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  border-top: 1px solid var(--color-rule);
  padding-top: 0.6rem;
}
.itsme-ai-result.hidden {
  display: none;
}
.itsme-ai-preview {
  width: 100%;
  max-width: 15rem;
  aspect-ratio: 1;
  margin: 0 auto;
  overflow: hidden;
  border: 1px solid var(--color-rule);
  border-radius: 0.85rem;
  padding: 0.4rem;
  box-sizing: border-box;
  background: repeating-conic-gradient(#b3bac4 0% 25%, #c9ced6 0% 50%) 0 0 / 0.85rem 0.85rem;
}
.itsme-ai-preview img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.itsme-ai-actions-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.45rem;
}
.itsme-ai-bg-note {
  margin: 0;
  font-size: 0.7rem;
  line-height: 1.35;
  color: var(--color-muted);
  text-align: center;
}
.itsme-ai-bg-note.hidden {
  display: none;
}
.itsme-ai-disclaimer {
  margin: 0;
  border-top: 1px dashed var(--color-rule);
  padding-top: 0.45rem;
  font-size: 0.7rem;
  line-height: 1.4;
  color: var(--color-muted);
  text-align: center;
}
`;
  document.head.appendChild(style);
}

/**
 * Mounts the shared customer AI print drawing panel inside `/tu-thiet-ke` or `DetailPrintSwapDock`.
 */
export function mountAiPrintPanel(options: AiPrintPanelOptions): AiPrintPanelHandle {
  ensureAiPanelStyles();
  const { container } = options;

  let openState = false;
  let disposed = false;
  let busy = false;
  let usingArt = false;
  let drawSeq = 0;
  let activeAbort: AbortController | null = null;
  const initialQuota = readStoredQuota(Boolean(readAdminToken()));
  let remaining: number | null = initialQuota.remaining;
  let currentError: AiErrorView | null =
    initialQuota.remaining === 0 ? mapServerError(initialQuota.limitKind || 'limit-shop') : null;
  let generated: GeneratedAiArt | null = null;

  const box = document.createElement('div');
  box.className = 'itsme-ai-box';
  box.setAttribute('role', 'region');

  // Header
  const head = document.createElement('div');
  head.className = 'itsme-ai-head';
  const titleEl = document.createElement('p');
  titleEl.className = 'itsme-ai-title';
  titleEl.innerHTML = bilingualHtml('✨ AI vẽ hình in', '✨ AI draw print');
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'itsme-ai-close';
  closeBtn.textContent = '✕';
  head.append(titleEl, closeBtn);

  // Remaining turns line
  const quotaEl = document.createElement('p');
  quotaEl.className = 'itsme-ai-quota';

  // Quick example chips (Hue, pet, keepsake without text)
  const chipsWrap = document.createElement('div');
  chipsWrap.className = 'itsme-ai-chips';
  const chipBtns: HTMLButtonElement[] = [];
  for (const item of SUGGESTIONS) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'itsme-ai-chip';
    chip.innerHTML = bilingualHtml(item.labelVi, item.labelEn);
    chip.addEventListener('click', () => {
      if (busy || disposed) return;
      textarea.value = isEnLang() ? item.promptEn : item.promptVi;
      if (currentError?.clearOnEdit) currentError = null;
      syncUi();
      try {
        textarea.focus({ preventScroll: true });
      } catch {}
    });
    chipBtns.push(chip);
    chipsWrap.append(chip);
  }

  // Prompt input
  const inputId = `itsme-ai-prompt-${Math.random().toString(36).slice(2, 7)}`;
  const labelRow = document.createElement('div');
  labelRow.className = 'itsme-ai-label-row';
  const promptLabel = document.createElement('label');
  promptLabel.htmlFor = inputId;
  promptLabel.innerHTML = bilingualHtml('Mô\u00A0tả hình muốn vẽ', 'Describe your graphic');
  const countEl = document.createElement('span');
  countEl.className = 'itsme-ai-count';
  labelRow.append(promptLabel, countEl);

  const textarea = document.createElement('textarea');
  textarea.id = inputId;
  textarea.className = 'itsme-ai-textarea';
  textarea.rows = 2;
  textarea.maxLength = MAX_PROMPT_LEN;
  textarea.setAttribute('autocomplete', 'off');

  const hintEl = document.createElement('p');
  hintEl.className = 'itsme-ai-hint';
  hintEl.innerHTML = bilingualHtml(
    'Gợi\u00A0ý: Huế, thú\u00A0cưng, biểu\u00A0tượng kỷ\u00A0niệm (không kèm chữ\u00A0viết để hình đẹp nhất).',
    'Ideas: Hue landmarks, pets, keepsake emblems (no text works best).',
  );

  // Draw CTA
  const drawBtn = document.createElement('button');
  drawBtn.type = 'button';
  drawBtn.className = 'itsme-ai-btn is-primary';
  drawBtn.innerHTML = bilingualHtml('✨ Vẽ', '✨ Draw');

  // Busy status
  const busyBox = document.createElement('div');
  busyBox.className = 'itsme-ai-busy hidden';
  busyBox.setAttribute('role', 'status');
  busyBox.setAttribute('aria-live', 'polite');
  const spinEl = document.createElement('span');
  spinEl.className = 'itsme-ai-spin';
  spinEl.setAttribute('aria-hidden', 'true');
  const busyText = document.createElement('span');
  busyBox.append(spinEl, busyText);

  // Error box + Zalo & free library fallback buttons when daily draws run out
  const errorBox = document.createElement('div');
  errorBox.className = 'itsme-ai-error hidden';
  errorBox.setAttribute('role', 'alert');
  const errorMsgEl = document.createElement('div');
  const zaloLink = document.createElement('a');
  zaloLink.className = 'itsme-ai-zalo hidden';
  zaloLink.target = '_blank';
  zaloLink.rel = 'noopener noreferrer';
  zaloLink.addEventListener('click', () => {
    const prompt = cleanPromptText(textarea.value);
    const baseMsg = prompt
      ? `Chào ITSME! Hôm nay web hết lượt AI vẽ hình, nhờ shop thiết kế giúp mình mẫu: ${prompt}`
      : 'Chào ITSME! Hôm nay web hết lượt AI vẽ hình, nhờ shop thiết kế giúp mình mẫu áo nhé!';
    try {
      void navigator.clipboard?.writeText(withKolTag(baseMsg));
    } catch {}
    try {
      (window as any).__ITSME_TRACK__?.('zalo_click', {
        targetId: 'nut:ai-limit',
        label: 'Hết lượt AI → Nhắn Zalo thiết kế miễn phí',
      });
    } catch {}
  });
  const findSimilarBtn = document.createElement('button');
  findSimilarBtn.type = 'button';
  findSimilarBtn.className = 'itsme-ai-btn hidden';
  findSimilarBtn.innerHTML = bilingualHtml(
    '🔎 Chọn tạm hình có\u00A0sẵn gần\u00A0giống',
    '🔎 Browse similar ready-made prints',
  );
  findSimilarBtn.addEventListener('click', () => {
    options.onFindSimilar?.(cleanPromptText(textarea.value));
  });
  errorBox.append(errorMsgEl, zaloLink, findSimilarBtn);

  // Generated preview + controls
  const resultWrap = document.createElement('div');
  resultWrap.className = 'itsme-ai-result hidden';

  const previewFrame = document.createElement('div');
  previewFrame.className = 'itsme-ai-preview';
  const previewImg = document.createElement('img');
  previewImg.alt = 'Hình AI vẽ xem trước / AI generated print preview';
  previewFrame.append(previewImg);

  const bgToggleBtn = document.createElement('button');
  bgToggleBtn.type = 'button';
  bgToggleBtn.className = 'itsme-ai-btn';

  const bgNoteEl = document.createElement('p');
  bgNoteEl.className = 'itsme-ai-bg-note hidden';

  const useBtn = document.createElement('button');
  useBtn.type = 'button';
  useBtn.className = 'itsme-ai-btn is-primary';
  useBtn.innerHTML = bilingualHtml('✓ Dùng hình này', '✓ Use this print');

  const actions2 = document.createElement('div');
  actions2.className = 'itsme-ai-actions-2';
  const saveBtn = document.createElement('button');
  saveBtn.type = 'button';
  saveBtn.className = 'itsme-ai-btn';
  saveBtn.innerHTML = bilingualHtml('⬇️ Lưu\u00A0ảnh', '⬇️ Save image');
  const redrawBtn = document.createElement('button');
  redrawBtn.type = 'button';
  redrawBtn.className = 'itsme-ai-btn';
  redrawBtn.innerHTML = bilingualHtml('🔄 Vẽ\u00A0lại', '🔄 Redraw');
  actions2.append(saveBtn, redrawBtn);

  resultWrap.append(previewFrame, bgToggleBtn, bgNoteEl, useBtn, actions2);

  // Always-visible disclaimer
  const disclaimerEl = document.createElement('p');
  disclaimerEl.className = 'itsme-ai-disclaimer';
  disclaimerEl.innerHTML = bilingualHtml(
    'Ảnh xem\u00A0trước. ITSME làm\u00A0nét miễn phí trước khi in.',
    'Preview image. ITSME sharpens it for free before printing.',
  );

  box.append(
    head,
    quotaEl,
    chipsWrap,
    labelRow,
    textarea,
    hintEl,
    drawBtn,
    busyBox,
    errorBox,
    resultWrap,
    disclaimerEl,
  );

  function revokeGeneratedArt(art: GeneratedAiArt | null): void {
    if (!art) return;
    if (art.originalUrl) URL.revokeObjectURL(art.originalUrl);
    if (art.cutoutUrl) URL.revokeObjectURL(art.cutoutUrl);
  }

  async function getActivePngBlob(art: GeneratedAiArt): Promise<Blob> {
    if (art.removeBgOn && art.cutoutBlob) return art.cutoutBlob;
    return blobToPngBlob(art.rawBlob);
  }

  function setBusyLabel(vi: string, en: string): void {
    busyText.innerHTML = bilingualHtml(vi, en);
  }

  function syncUi(): void {
    const en = isEnLang();
    const adminSignedIn = Boolean(readAdminToken());
    const cleanedLen = cleanPromptText(textarea.value).length;

    box.setAttribute('aria-label', en ? 'AI print generator' : 'AI vẽ hình in');
    closeBtn.setAttribute('aria-label', en ? 'Close AI drawing box' : 'Đóng hộp AI vẽ hình');
    closeBtn.title = en ? 'Close' : 'Đóng';

    textarea.placeholder = en
      ? 'e.g. Hue bridge watercolor, tabby cat with conical hat, keepsake floral heart (no text)…'
      : 'Ví dụ: cầu Trường Tiền Huế màu nước, chú mèo đội nón lá, vòng hoa kỷ niệm (không kèm chữ)…';
    countEl.textContent = `${Math.min(cleanedLen, MAX_PROMPT_LEN)}/${MAX_PROMPT_LEN}`;

    if (remaining !== null) {
      quotaEl.innerHTML =
        remaining > 0
          ? bilingualHtml(
              `Hôm nay còn ${remaining} lượt\u00A0vẽ miễn phí`,
              `${remaining} free draw${remaining === 1 ? '' : 's'} left today`,
            )
          : bilingualHtml('Hôm nay đã hết lượt\u00A0dùng', 'Daily draws used up');
    } else if (adminSignedIn) {
      const { shopLimit } = getLiveAiPrintLimits();
      quotaEl.innerHTML = bilingualHtml(
        `Chế\u00A0độ Admin • Tối\u00A0đa ${shopLimit} hình/ngày toàn shop`,
        `Admin mode • Up to ${shopLimit} draws/day shop-wide`,
      );
    } else {
      const { visitorLimit } = getLiveAiPrintLimits();
      quotaEl.innerHTML = bilingualHtml(
        `Tối\u00A0đa ${visitorLimit} lượt\u00A0vẽ miễn phí mỗi ngày`,
        `Up to ${visitorLimit} free draws per day`,
      );
    }

    const noTurnsLeft = remaining === 0;
    textarea.disabled = busy;
    for (const chip of chipBtns) chip.disabled = busy;

    drawBtn.disabled = busy || noTurnsLeft;
    drawBtn.setAttribute('aria-busy', String(busy));
    drawBtn.innerHTML = busy
      ? bilingualHtml('⏳ Đang vẽ…', '⏳ Drawing…')
      : bilingualHtml('✨ Vẽ', '✨ Draw');

    busyBox.classList.toggle('hidden', !busy);

    if (currentError) {
      errorMsgEl.innerHTML = formatReadableBilingual(currentError.vi, currentError.en);
      errorBox.classList.remove('hidden');
      if (currentError.showZalo) {
        const zalo = getLiveZaloContact();
        zaloLink.href = zalo.url;
        zaloLink.innerHTML = bilingualHtml(
          `💬 Nhắn Zalo thiết kế miễn phí (${zalo.phone})`,
          `💬 Message Zalo for free design (${zalo.phone})`,
        );
        zaloLink.classList.remove('hidden');
      } else {
        zaloLink.classList.add('hidden');
      }
      findSimilarBtn.classList.toggle(
        'hidden',
        !(currentError.showFindSimilar && Boolean(options.onFindSimilar)),
      );
    } else {
      errorBox.classList.add('hidden');
      zaloLink.classList.add('hidden');
      findSimilarBtn.classList.add('hidden');
    }

    if (generated) {
      resultWrap.classList.remove('hidden');
      const activeUrl =
        generated.removeBgOn && generated.cutoutUrl ? generated.cutoutUrl : generated.originalUrl;
      if (previewImg.src !== activeUrl) previewImg.src = activeUrl;

      bgToggleBtn.disabled = busy || usingArt || !generated.bgAvailable;
      bgToggleBtn.classList.toggle('is-active', generated.removeBgOn && generated.bgAvailable);
      bgToggleBtn.setAttribute('aria-pressed', String(generated.removeBgOn && generated.bgAvailable));
      bgToggleBtn.innerHTML =
        generated.removeBgOn && generated.bgAvailable
          ? bilingualHtml('✂️ Xóa\u00A0nền: Đang bật', '✂️ Remove bg: On')
          : bilingualHtml('✂️ Xóa\u00A0nền: Đang tắt', '✂️ Remove bg: Off');

      if (generated.bgNoteVi) {
        bgNoteEl.innerHTML = bilingualHtml(generated.bgNoteVi, generated.bgNoteEn);
        bgNoteEl.classList.remove('hidden');
      } else {
        bgNoteEl.classList.add('hidden');
      }

      useBtn.disabled = busy || usingArt;
      saveBtn.disabled = busy || usingArt;
      redrawBtn.disabled = busy || usingArt || noTurnsLeft;
    } else {
      resultWrap.classList.add('hidden');
    }
  }

  async function requestAiDraw(
    prompt: string,
    signal: AbortSignal,
  ): Promise<{ res: Response; data: any }> {
    const endpoint = aiPrintEndpoint();
    const adminToken = readAdminToken();
    const ticket = adminToken ? await fetchAdminEdgeTicket(adminToken, false, signal) : '';
    if (signal.aborted) throw new DOMException('Aborted', 'AbortError');

    const postOnce = async (tok: string): Promise<{ res: Response; data: any }> => {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      };
      if (tok) headers['X-ITSME-Ticket'] = tok;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({ prompt }),
        signal,
      });
      let data: any = null;
      try {
        data = await res.json();
      } catch {}
      return { res, data };
    };

    const first = await postOnce(ticket);
    if (
      first.res.status === 403 &&
      first.data?.code === 'off' &&
      ticket &&
      adminToken &&
      !signal.aborted
    ) {
      const freshTicket = await fetchAdminEdgeTicket(adminToken, true, signal);
      if (freshTicket && freshTicket !== ticket && !signal.aborted) {
        return postOnce(freshTicket);
      }
    }
    return first;
  }

  async function runDraw(): Promise<void> {
    if (busy || disposed) return;

    let prompt = cleanPromptText(textarea.value);
    if (!prompt && generated?.prompt) {
      prompt = generated.prompt;
      textarea.value = prompt;
    }
    if (prompt.length > MAX_PROMPT_LEN) {
      prompt = prompt.slice(0, MAX_PROMPT_LEN).trim();
      textarea.value = prompt;
    }
    if (prompt.length < MIN_PROMPT_LEN) {
      currentError = mapServerError('prompt');
      syncUi();
      try {
        textarea.focus({ preventScroll: true });
      } catch {}
      return;
    }

    activeAbort?.abort();
    const ac = new AbortController();
    activeAbort = ac;
    const mySeq = ++drawSeq;
    busy = true;
    currentError = null;
    setBusyLabel(
      'Đang vẽ hình in cho bạn… (chờ vài giây nhé)',
      'Drawing your print… (takes a few seconds)',
    );
    syncUi();

    try {
      const { res, data } = await requestAiDraw(prompt, ac.signal);
      if (disposed || mySeq !== drawSeq || ac.signal.aborted) return;

      const isAdmin = Boolean(readAdminToken());
      if (!res.ok || !data?.ok || typeof data?.image !== 'string' || !data.image.trim()) {
        const code = typeof data?.code === 'string' ? data.code : 'failed';
        if (code === 'limit-you' || code === 'limit-shop') {
          remaining = 0;
          writeStoredQuota(0, isAdmin, code);
        }
        currentError = mapServerError(code);
        return;
      }

      if (typeof data.remaining === 'number' && Number.isFinite(data.remaining)) {
        remaining = Math.max(0, Math.floor(data.remaining));
        writeStoredQuota(remaining, isAdmin, null);
      }

      const mimeType =
        typeof data.mimeType === 'string' && data.mimeType.startsWith('image/')
          ? data.mimeType
          : 'image/jpeg';
      const rawBlob = base64ToBlob(data.image, mimeType);
      const originalUrl = URL.createObjectURL(rawBlob);

      setBusyLabel(
        'Đang xóa\u00A0nền trắng ngay trên máy…',
        'Removing white background on your device…',
      );

      let bgRes: Awaited<ReturnType<typeof removeBackground>> | null = null;
      try {
        bgRes = await removeBackground(rawBlob, {
          fillEnclosedHoles: false,
          preserveTransparent: true,
          signal: ac.signal,
        });
      } catch {
        bgRes = null;
      }

      if (disposed || mySeq !== drawSeq || ac.signal.aborted) {
        URL.revokeObjectURL(originalUrl);
        disposeCanvas(bgRes?.canvas);
        return;
      }

      let cutoutBlob: Blob | null = null;
      let cutoutUrl = '';
      if (bgRes?.ok && bgRes.canvas) {
        cutoutBlob = await canvasToPngBlob(bgRes.canvas);
        disposeCanvas(bgRes.canvas);
        if (disposed || mySeq !== drawSeq || ac.signal.aborted) {
          URL.revokeObjectURL(originalUrl);
          return;
        }
        if (cutoutBlob && cutoutBlob.size > 0) {
          cutoutUrl = URL.createObjectURL(cutoutBlob);
        }
      } else {
        disposeCanvas(bgRes?.canvas);
      }

      const bgAvailable = Boolean(cutoutBlob && cutoutUrl);
      const removedTooMuch = bgRes?.reason === 'removed_too_much';
      const removeBgOn = bgAvailable && !removedTooMuch;
      const bgNoteVi = removedTooMuch
        ? 'Hình sáng gần màu nền nên tạm giữ ảnh gốc — bạn có thể bấm "Xóa\u00A0nền" để xem thử.'
        : !bgAvailable
          ? 'Tạm giữ nền gốc cho hình này.'
          : '';
      const bgNoteEn = removedTooMuch
        ? 'Light artwork blends with the background, so original is kept — tap "Remove bg" to preview.'
        : !bgAvailable
          ? 'Kept the original background for this drawing.'
          : '';

      revokeGeneratedArt(generated);
      generated = {
        prompt,
        rawBlob,
        originalUrl,
        cutoutBlob,
        cutoutUrl,
        removeBgOn,
        bgAvailable,
        bgNoteVi,
        bgNoteEn,
      };
    } catch (err: any) {
      if (disposed || mySeq !== drawSeq || err?.name === 'AbortError' || ac.signal.aborted) return;
      currentError = mapServerError('failed');
    } finally {
      if (activeAbort === ac) activeAbort = null;
      if (!disposed && mySeq === drawSeq) {
        busy = false;
        syncUi();
      }
    }
  }

  closeBtn.addEventListener('click', () => handle.close());

  textarea.addEventListener('input', () => {
    if (currentError?.clearOnEdit) currentError = null;
    syncUi();
  });

  textarea.addEventListener('keydown', (ev) => {
    if ((ev.ctrlKey || ev.metaKey) && ev.key === 'Enter' && !ev.isComposing) {
      ev.preventDefault();
      void runDraw();
    }
  });

  drawBtn.addEventListener('click', () => void runDraw());
  redrawBtn.addEventListener('click', () => void runDraw());

  bgToggleBtn.addEventListener('click', () => {
    if (!generated || !generated.bgAvailable || busy || usingArt) return;
    generated.removeBgOn = !generated.removeBgOn;
    syncUi();
  });

  saveBtn.addEventListener('click', async () => {
    if (!generated || busy || usingArt) return;
    usingArt = true;
    syncUi();
    try {
      const pngBlob = await getActivePngBlob(generated);
      const url = URL.createObjectURL(pngBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = AI_OUTPUT_FILENAME;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
      options.onToast?.(
        '✓ Đã lưu ảnh ai-ve.png — nhớ gửi kèm khi đặt áo nhé!',
        '✓ Saved ai-ve.png — attach it when ordering!',
      );
    } catch {
      options.onToast?.(
        'Chưa lưu được ảnh, bạn thử bấm lại nhé!',
        'Could not save the image, please try again!',
      );
    } finally {
      usingArt = false;
      if (!disposed) syncUi();
    }
  });

  useBtn.addEventListener('click', async () => {
    if (!generated || busy || usingArt) return;
    const art = generated;
    usingArt = true;
    syncUi();
    try {
      const pngBlob = await getActivePngBlob(art);
      const file = new File([pngBlob], AI_OUTPUT_FILENAME, {
        type: 'image/png',
        lastModified: Date.now(),
      });
      const own = await addOwnPicture(file, { aiPrompt: art.prompt });
      if (disposed) return;
      options.onUse(own, art.prompt);
    } catch {
      options.onToast?.(
        'Chưa đặt được hình lên áo, bạn thử bấm lại nhé!',
        'Could not place the print on the garment, please try again!',
      );
    } finally {
      usingArt = false;
      if (!disposed) syncUi();
    }
  });

  const onQuotaEvent = (ev: Event) => {
    if (disposed) return;
    const detail = (ev as CustomEvent<AiQuotaEventDetail>).detail;
    if (!detail || typeof detail.remaining !== 'number' || !Number.isFinite(detail.remaining)) return;
    if (Boolean(detail.isAdmin) !== Boolean(readAdminToken())) return;
    remaining = Math.max(0, Math.floor(detail.remaining));
    if (remaining === 0 && !busy) {
      currentError = mapServerError(detail.limitKind || 'limit-shop');
    } else if (remaining > 0 && currentError && !currentError.clearOnEdit) {
      currentError = null;
    }
    if (openState) syncUi();
  };
  window.addEventListener(AI_QUOTA_EVENT, onQuotaEvent);

  const handle: AiPrintPanelHandle = {
    open() {
      if (disposed) return;
      const stored = readStoredQuota(Boolean(readAdminToken()));
      if (stored.remaining !== null) {
        remaining = stored.remaining;
        if (stored.remaining === 0) {
          currentError = mapServerError(stored.limitKind || 'limit-shop');
        } else if (currentError && !currentError.clearOnEdit) {
          currentError = null;
        }
      }
      openState = true;
      if (box.parentElement !== container) {
        container.replaceChildren(box);
      }
      container.classList.remove('hidden');
      syncUi();
      try {
        textarea.focus({ preventScroll: true });
      } catch {}
    },

    close(opts) {
      if (!openState) return;
      if (activeAbort) {
        activeAbort.abort();
        activeAbort = null;
      }
      drawSeq += 1;
      busy = false;
      openState = false;
      container.classList.add('hidden');
      if (!opts?.silent) options.onClose?.();
    },

    isOpen: () => openState,

    refreshLang() {
      if (openState && !disposed) syncUi();
    },

    dispose() {
      disposed = true;
      window.removeEventListener(AI_QUOTA_EVENT, onQuotaEvent);
      if (activeAbort) {
        activeAbort.abort();
        activeAbort = null;
      }
      drawSeq += 1;
      busy = false;
      openState = false;
      revokeGeneratedArt(generated);
      generated = null;
      container.classList.add('hidden');
      box.remove();
    },
  };

  return handle;
}
