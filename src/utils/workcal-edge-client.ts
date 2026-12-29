/**
 * Đọc dữ liệu lịch làm việc & nhân sự trên trình duyệt.
 * Đường đi: bản lưu trên máy (hiện ngay) → gói mã hóa trên R2 → Google Apps Script khi R2 lỗi.
 *
 * Cách dùng:
 *   const cached = await readCachedWorkcal('ql');   // vẽ ngay nếu có
 *   const fresh = await loadWorkcal('ql');          // vẽ lại nếu publishedAt khác
 *
 * Trên máy chỉ lưu gói CÒN mã hóa và khóa đọc, không lưu dữ liệu nhân sự đã giải mã.
 */
import { SITE_CONFIG } from '../config/site';

export type WorkcalKind = 'ql' | 'admin';

/** Nhân sự trong gói ql: 7 thông tin cơ bản. staffId dùng khi xác nhận mật khẩu riêng. */
export interface WorkcalStaffBasic {
  staffId: string;
  ten: string;
  hoTen: string;
  dob: string;
  phone: string;
  email: string;
  viTri: string;
  hardNote: string;
  extraNote: string;
  /** Đang có đề xuất sửa hồ sơ chờ Admin phê duyệt */
  pendingEdit?: boolean;
}

interface WorkcalCommon {
  generatedAt: number;
  /** kyLich, capNhat, tieuDeCot, bangCa, dsTenNhanSu, mapChucDanh */
  lich: Record<string, any>;
  /** Bản chỉ xem của tuần này, chỉ có khi `lich` đã sang tuần tới. Đọc qua thisWeekLich() ở page-store. */
  lichTuanNay?: Record<string, any> | null;
  /** tuanToi, tuanTuongLai, hanDangKy, canhBaoTreHan */
  khungDangKy: Record<string, any>;
}

export interface WorkcalDataMap {
  ql: WorkcalCommon & { staff: WorkcalStaffBasic[] };
  admin: WorkcalCommon & {
    active: Record<string, any>[];
    former: Record<string, any>[];
    pendingEdits: Record<string, any>[];
    recentAudit: Record<string, any>[];
    quanLy: Record<string, any>;
  };
}

export interface WorkcalResult<K extends WorkcalKind> {
  data: WorkcalDataMap[K];
  /** device = bản lưu trên máy, edge = Cloudflare R2, google = dự phòng Apps Script */
  source: 'device' | 'edge' | 'google';
  publishedAt: string;
  /** true khi cả R2 lẫn Google đều lỗi và phải dùng tạm bản lưu trên máy */
  stale?: boolean;
}

/** Máy chưa đăng nhập, hoặc phiên đã hết hạn: trang gọi phải mời đăng nhập lại. */
export class WorkcalAuthError extends Error {
  constructor(message = 'Vui lòng đăng nhập để xem lịch làm việc.') {
    super(message);
    this.name = 'WorkcalAuthError';
  }
}

interface Envelope {
  v: number;
  kid: string;
  publishedAt: string;
  iv: string;
  data: string;
}

const QL_TOKEN_KEY = 'itsme-ql-token-v1';
const ADMIN_TOKEN_KEY = 'itsme-admin-token-v1';
const KINDS: WorkcalKind[] = ['ql', 'admin'];
const readKeyName = (kind: WorkcalKind) => `itsme-workcal-key-${kind}-v1`;
const packName = (kind: WorkcalKind) => `itsme-workcal-pack-${kind}-v1`;
/** Khóa Admin chỉ dùng được bằng một phiên Admin (12 giờ), sau đó phải xin lại bằng token còn hạn. */
const READ_KEY_TTL_MS = { ql: 365 * 86400_000, admin: 12 * 3600_000 };
const EDGE_TIMEOUT_MS = 5000;
const GOOGLE_TIMEOUT_MS = 45_000;
/** Trong lúc R2 lỗi, không gọi Google liên tục. */
const GOOGLE_REUSE_MS = 60_000;

const inflight = new Map<WorkcalKind, Promise<WorkcalResult<any>>>();
const googleMemo = new Map<WorkcalKind, { at: number; result: WorkcalResult<any> }>();
/** Tăng mỗi lần đăng xuất, để lượt tải đang dở không ghi khóa trở lại máy. */
let session = 0;

/* ---------- Bộ nhớ trên máy ---------- */

function readStore(name: string): string {
  try {
    return localStorage.getItem(name) || '';
  } catch {
    return '';
  }
}

function writeStore(name: string, value: string): void {
  try {
    localStorage.setItem(name, value);
  } catch {
    // Trình duyệt chặn hoặc đầy bộ nhớ: vẫn chạy, chỉ là lần sau phải tải lại
  }
}

function tokensFor(kind: WorkcalKind): string[] {
  const ql = readStore(QL_TOKEN_KEY);
  const admin = readStore(ADMIN_TOKEN_KEY);
  // Đăng nhập /ql bằng mật khẩu Admin thì token Admin (v2.) nằm ở ô của /ql
  const list = kind === 'ql' ? [ql, admin] : [admin, ql.startsWith('v2.') ? ql : ''];
  return [...new Set(list.filter(Boolean))];
}

function getReadKey(kind: WorkcalKind): string {
  try {
    const saved = JSON.parse(readStore(readKeyName(kind)) || 'null');
    return saved?.key && Date.now() - saved.at < READ_KEY_TTL_MS[kind] ? String(saved.key) : '';
  } catch {
    return '';
  }
}

function setReadKey(kind: WorkcalKind, key: unknown): void {
  if (typeof key === 'string' && key.includes('.')) {
    writeStore(readKeyName(kind), JSON.stringify({ key, at: Date.now() }));
  }
}

/** Gọi ngay sau khi đăng nhập thành công, truyền nguyên kết quả của qlLogin / staffLogin / adminLogin. */
export function saveWorkcalKeys(loginResult: { qlReadKey?: unknown; adminReadKey?: unknown } | null | undefined): void {
  setReadKey('ql', loginResult?.qlReadKey);
  setReadKey('admin', loginResult?.adminReadKey);
}

/** Gọi khi đăng xuất. Nơi khác trên máy còn đăng nhập thì lần xem sau tự xin lại khóa. */
export function clearWorkcalAccess(): void {
  session++;
  inflight.clear();
  googleMemo.clear();
  for (const kind of KINDS) {
    try {
      localStorage.removeItem(readKeyName(kind));
      localStorage.removeItem(packName(kind));
    } catch {}
  }
}

/* ---------- Giải mã ---------- */

const toBytes = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
const kidOf = (readKey: string) => readKey.split('.')[0];

function parseEnvelope(text: string): Envelope {
  const env = JSON.parse(text);
  if (env?.v !== 1 || !env.kid || !env.iv || !env.data) throw new Error('Gói lịch làm việc sai định dạng.');
  return env;
}

/** Trả null nếu khóa không khớp hoặc gói bị hỏng. */
async function decrypt<K extends WorkcalKind>(env: Envelope, readKey: string): Promise<WorkcalDataMap[K] | null> {
  if (!readKey || kidOf(readKey) !== env.kid) return null;
  try {
    const key = await crypto.subtle.importKey('raw', toBytes(readKey.split('.')[1]), 'AES-GCM', false, ['decrypt']);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: toBytes(env.iv) }, key, toBytes(env.data));
    return JSON.parse(new TextDecoder().decode(plain));
  } catch {
    return null;
  }
}

/* ---------- Tải dữ liệu ---------- */

const packUrl = (kind: WorkcalKind) => `${new URL(SITE_CONFIG.edgeConfigUrl).origin}/workcal/${kind}-bundle.enc.json`;

async function fetchText(url: string, timeoutMs: number, init: RequestInit = {}): Promise<string> {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

async function askGoogle(kind: WorkcalKind, keyOnly: boolean): Promise<any> {
  const startedIn = session;
  let authMessage: string | undefined;
  for (const token of tokensFor(kind)) {
    const body = JSON.stringify({ action: 'workcalGetBundle', token, data: { kind, keyOnly } });
    const res = JSON.parse(
      await fetchText(SITE_CONFIG.googleSheetWebhookUrl, GOOGLE_TIMEOUT_MS, {
        method: 'POST',
        redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body,
      }),
    );
    if (session !== startedIn) throw new WorkcalAuthError();
    if (res?.ok) {
      setReadKey(kind, res.readKey);
      return res;
    }
    if (!res?.authError) throw new Error(res?.error || 'Google chưa trả được dữ liệu lịch làm việc.');
    authMessage = res.error;
  }
  // Mọi token trên máy đều bị từ chối: xóa khóa và bản lưu của gói này
  try {
    localStorage.removeItem(readKeyName(kind));
    localStorage.removeItem(packName(kind));
  } catch {}
  throw new WorkcalAuthError(authMessage);
}

async function loadFromEdge<K extends WorkcalKind>(kind: K): Promise<WorkcalResult<K> | null> {
  const startedIn = session;
  const savedKey = getReadKey(kind);
  // Chưa có khóa thì xin khóa song song với tải gói, đỡ phải chờ 2 lượt nối tiếp
  const askedKey = savedKey ? null : askGoogle(kind, true);
  askedKey?.catch(() => {});

  let text: string;
  let env: Envelope;
  try {
    text = await fetchText(packUrl(kind), EDGE_TIMEOUT_MS);
    env = parseEnvelope(text);
  } catch {
    return null;
  }

  let readKey = savedKey;
  if (!savedKey || kidOf(savedKey) !== env.kid) {
    readKey = String((await (askedKey ?? askGoogle(kind, true))).readKey || '');
  }
  const data = await decrypt<K>(env, readKey);
  if (session !== startedIn) throw new WorkcalAuthError();
  if (!data) return null; // Gói hỏng, hoặc khóa vừa đổi mà gói mới chưa lên kịp
  writeStore(packName(kind), text);
  return { data, source: 'edge', publishedAt: env.publishedAt };
}

async function loadFresh<K extends WorkcalKind>(kind: K): Promise<WorkcalResult<K>> {
  if (!tokensFor(kind).length) throw new WorkcalAuthError();
  try {
    const edge = await loadFromEdge(kind).catch((err) => {
      if (err instanceof WorkcalAuthError) throw err;
      return null;
    });
    if (edge) return edge;

    const memo = googleMemo.get(kind);
    if (memo && Date.now() - memo.at < GOOGLE_REUSE_MS) return memo.result;
    const res = await askGoogle(kind, false);
    if (!res.data) throw new Error('Google chưa trả được dữ liệu lịch làm việc.');
    const result: WorkcalResult<K> = {
      data: res.data,
      source: 'google',
      publishedAt: new Date(Number(res.data.generatedAt) || Date.now()).toISOString(),
    };
    googleMemo.set(kind, { at: Date.now(), result });
    return result;
  } catch (err) {
    if (err instanceof WorkcalAuthError) throw err;
    const cached = await readCachedWorkcal(kind);
    if (cached) return { ...cached, stale: true };
    throw err;
  }
}

/**
 * Hỏi R2 xem có gói mới hơn không, KHÔNG BAO GIỜ gọi Google: dùng để hỏi thăm định kỳ khi trang đang mở.
 * Trả null khi chưa có gì mới, R2 lỗi hoặc khóa đọc trên máy không còn dùng được.
 */
export async function peekWorkcal<K extends WorkcalKind>(kind: K, knownPublishedAt: string): Promise<WorkcalResult<K> | null> {
  const startedIn = session;
  const readKey = getReadKey(kind);
  if (!readKey || !tokensFor(kind).length) return null;
  try {
    const text = await fetchText(packUrl(kind), EDGE_TIMEOUT_MS);
    const env = parseEnvelope(text);
    if (Date.parse(env.publishedAt) <= Date.parse(knownPublishedAt)) return null;
    const data = await decrypt<K>(env, readKey);
    if (!data || session !== startedIn) return null;
    writeStore(packName(kind), text);
    return { data, source: 'edge', publishedAt: env.publishedAt };
  } catch {
    return null;
  }
}

/** Bản lưu trên máy, không gọi mạng. Trả null nếu chưa đăng nhập hoặc chưa từng tải. */
export async function readCachedWorkcal<K extends WorkcalKind>(kind: K): Promise<WorkcalResult<K> | null> {
  const pack = readStore(packName(kind));
  if (!pack || !tokensFor(kind).length) return null;
  try {
    const env = parseEnvelope(pack);
    const data = await decrypt<K>(env, getReadKey(kind));
    return data && { data, source: 'device', publishedAt: env.publishedAt };
  } catch {
    return null;
  }
}

/** Bản mới nhất. Nhiều nơi gọi cùng lúc chỉ tải 1 lần. Ném WorkcalAuthError khi cần đăng nhập lại. */
export function loadWorkcal<K extends WorkcalKind>(kind: K): Promise<WorkcalResult<K>> {
  const running = inflight.get(kind);
  if (running) return running;
  const job = loadFresh(kind).finally(() => {
    if (inflight.get(kind) === job) inflight.delete(kind);
  });
  inflight.set(kind, job);
  return job;
}
