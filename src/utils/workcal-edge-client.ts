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
import { TOKEN_RENEWED_EVENT, ensureSessionAlive, latestToken } from './session-keepalive';

export type WorkcalKind = 'ql' | 'report' | 'admin';
export type WebLevel = 'DANG_KY' | 'XEM_BAO_CAO' | 'SUA_LICH';

export function normalizeWebLevel(value: unknown): WebLevel {
  const v = String(value ?? '').trim();
  return v === 'XEM_BAO_CAO' || v === 'SUA_LICH' ? v : 'DANG_KY';
}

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
  /** Quyền trên web (gợi ý mở ngăn, máy chủ luôn kiểm tra lại). */
  quyenWeb?: WebLevel | string;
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

export type FixedShiftGroup = '' | 'SANG' | 'CHIEU' | 'TOI';

export interface WorkcalFixedShift {
  bit21: string;
  chuyenCa: FixedShiftGroup;
}

export interface WorkcalFixedShiftEntry extends WorkcalFixedShift {
  maNV: string;
  ten: string;
  hoTen: string;
  bietDanh: string;
  sdt: string;
  email: string;
  viTri: string;
}

/** Gói báo cáo (report) và phần quản lý chung mà cả gói report lẫn gói admin đều có. */
export interface WorkcalReportData extends WorkcalCommon {
  active: Record<string, any>[];
  quanLy: Record<string, any> & {
    quyTac?: Record<string, any> & {
      coDinh?: WorkcalFixedShiftEntry[];
    };
  };
}

export interface WorkcalDataMap {
  ql: WorkcalCommon & { staff: WorkcalStaffBasic[] };
  report: WorkcalReportData;
  admin: WorkcalReportData & {
    former: Record<string, any>[];
    pendingEdits: Record<string, any>[];
    recentAudit: Record<string, any>[];
  };
}

export interface WorkcalResult<K extends WorkcalKind> {
  data: WorkcalDataMap[K];
  /** device = bản lưu trên máy, edge = Cloudflare R2, google = dự phòng Apps Script */
  source: 'device' | 'edge' | 'google';
  publishedAt: string;
  /** true khi cả R2 lẫn Google đều lỗi và phải dùng tạm bản lưu trên máy */
  stale?: boolean;
  /** Mức quyền trên web máy chủ đọc trực tiếp từ Sheet 19 (khi lượt tải có hỏi máy chủ). */
  webLevel?: WebLevel;
}

export interface WorkcalLoadOptions {
  /** Token phiên cụ thể cần gửi (nếu bỏ trống thì tự đọc trong bộ nhớ máy). */
  token?: string;
  /** Token nhân sự ngắn hạn khi ở quầy chung (qlv1.). */
  staffToken?: string;
  /** false (quầy chung): giữ khóa trong bộ nhớ tạm của cửa sổ, không lưu gói/khóa vào localStorage. */
  persistCache?: boolean;
}

/** Máy chưa đăng nhập, hoặc phiên đã hết hạn: trang gọi phải mời đăng nhập lại. */
export class WorkcalAuthError extends Error {
  constructor(message = 'Vui lòng đăng nhập để xem lịch làm việc.') {
    super(message);
    this.name = 'WorkcalAuthError';
  }
}

/** Phiên của máy vẫn còn hiệu lực, nhưng thiếu quyền (NO_PERMISSION) hoặc quầy chung cần xác nhận Tên & Mật khẩu riêng (NEED_STAFF). KHÔNG được đăng xuất. */
export class WorkcalAccessError extends Error {
  constructor(
    readonly code: 'NO_PERMISSION' | 'NEED_STAFF',
    message: string,
    readonly webLevel?: WebLevel,
  ) {
    super(message);
    this.name = 'WorkcalAccessError';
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
const KINDS: WorkcalKind[] = ['ql', 'report', 'admin'];
const readKeyName = (kind: WorkcalKind) => `itsme-workcal-key-${kind}-v1`;
const packName = (kind: WorkcalKind) => `itsme-workcal-pack-${kind}-v1`;
/** Khóa Admin và Report chỉ dùng tối đa 12 giờ, sau đó phải xin lại bằng token còn hạn. */
const READ_KEY_TTL_MS: Record<WorkcalKind, number> = {
  ql: 365 * 86400_000,
  report: 12 * 3600_000,
  admin: 12 * 3600_000,
};
const EDGE_TIMEOUT_MS = 5000;
const GOOGLE_TIMEOUT_MS = 45_000;
/** Trong lúc R2 lỗi, không gọi Google liên tục. */
const GOOGLE_REUSE_MS = 60_000;

const inflight = new Map<WorkcalKind, Promise<WorkcalResult<any>>>();
const googleMemo = new Map<WorkcalKind, { at: number; result: WorkcalResult<any> }>();
/** Khóa đang giữ trong bộ nhớ cửa sổ (dùng cho cả quầy chung không ghi localStorage). */
const memoryKeys = new Map<WorkcalKind, { key: string; at: number; persist: boolean }>();
/** Tăng khi xóa bộ nhớ đệm riêng của 1 gói (hạ quyền / khóa quầy), để lượt tải đang dở không ghi lại. */
const kindEpoch: Record<WorkcalKind, number> = { ql: 0, report: 0, admin: 0 };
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

function removeStore(name: string): void {
  try {
    localStorage.removeItem(name);
  } catch {}
}

function tokensFor(kind: WorkcalKind, explicit?: string): string[] {
  if (explicit) return [explicit];
  const ql = readStore(QL_TOKEN_KEY);
  const admin = readStore(ADMIN_TOKEN_KEY);
  // Đăng nhập /ql bằng mật khẩu Admin thì token Admin (v2.) nằm ở ô của /ql
  const list = kind === 'admin' ? [admin, ql.startsWith('v2.') ? ql : ''] : [ql, admin];
  return [...new Set(list.filter(Boolean))];
}

function getReadKey(kind: WorkcalKind, allowStored = true): string {
  const ttl = READ_KEY_TTL_MS[kind];
  if (allowStored) {
    try {
      const saved = JSON.parse(readStore(readKeyName(kind)) || 'null');
      if (saved?.key && Date.now() - saved.at < ttl) return String(saved.key);
    } catch {}
  }
  const mem = memoryKeys.get(kind);
  return mem?.key && Date.now() - mem.at < ttl ? mem.key : '';
}

function setReadKey(kind: WorkcalKind, key: unknown, persist = true): void {
  if (typeof key !== 'string' || !key.includes('.')) return;
  const entry = { key, at: Date.now(), persist };
  memoryKeys.set(kind, entry);
  if (persist) {
    writeStore(readKeyName(kind), JSON.stringify({ key, at: entry.at }));
  } else {
    removeStore(readKeyName(kind));
    removeStore(packName(kind));
  }
}

/** Gọi ngay sau khi đăng nhập thành công, truyền nguyên kết quả của qlLogin / staffLogin / adminLogin. */
export function saveWorkcalKeys(loginResult: { qlReadKey?: unknown; reportReadKey?: unknown; adminReadKey?: unknown } | null | undefined): void {
  setReadKey('ql', loginResult?.qlReadKey);
  setReadKey('report', loginResult?.reportReadKey);
  setReadKey('admin', loginResult?.adminReadKey);
}

/** Xóa khóa đọc và gói mã hóa của riêng 1 loại gói (dùng khi hạ quyền báo cáo hoặc khóa quầy chung). */
export function clearWorkcalKind(kind: WorkcalKind): void {
  kindEpoch[kind]++;
  inflight.delete(kind);
  googleMemo.delete(kind);
  memoryKeys.delete(kind);
  removeStore(readKeyName(kind));
  removeStore(packName(kind));
}

/** Gọi khi đăng xuất. Nơi khác trên máy còn đăng nhập thì lần xem sau tự xin lại khóa. */
export function clearWorkcalAccess(): void {
  session++;
  for (const kind of KINDS) clearWorkcalKind(kind);
}

/** Phiên vừa được máy chủ gia hạn: khóa đọc đang giữ được dùng tiếp 12 giờ nữa (hạ quyền thì máy chủ đã đổi khóa). */
function extendReadKeys(token: string): void {
  for (const kind of KINDS) {
    if (kind === 'admin' && !token.startsWith('v2.')) continue;
    const mem = memoryKeys.get(kind);
    if (mem) mem.at = Date.now();
    try {
      const saved = JSON.parse(readStore(readKeyName(kind)) || 'null');
      if (saved?.key) writeStore(readKeyName(kind), JSON.stringify({ key: saved.key, at: Date.now() }));
    } catch {}
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener(TOKEN_RENEWED_EVENT, (e) => extendReadKeys(String((e as CustomEvent).detail?.token || '')));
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

async function askGoogle(kind: WorkcalKind, keyOnly: boolean, opts: WorkcalLoadOptions = {}): Promise<any> {
  const startedIn = session;
  const startedKind = kindEpoch[kind];
  const persist = opts.persistCache !== false;
  let authMessage: string | undefined;
  await ensureSessionAlive(); // Máy vừa ngủ dậy quá hạn phiên: đổi token xong rồi mới hỏi
  for (const token of tokensFor(kind, opts.token).map(latestToken)) {
    const payload: Record<string, unknown> = { action: 'workcalGetBundle', token, data: { kind, keyOnly } };
    if (opts.staffToken) payload.staffToken = opts.staffToken;
    const res = JSON.parse(
      await fetchText(SITE_CONFIG.googleSheetWebhookUrl, GOOGLE_TIMEOUT_MS, {
        method: 'POST',
        redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload),
      }),
    );
    if (session !== startedIn) throw new WorkcalAuthError();
    if (kindEpoch[kind] !== startedKind) throw new WorkcalAccessError('NEED_STAFF', 'Phiên xem báo cáo vừa thay đổi.');
    if (res?.ok) {
      setReadKey(kind, res.readKey, persist);
      return res;
    }
    if (res?.code === 'NO_PERMISSION') {
      clearWorkcalKind(kind);
      throw new WorkcalAccessError(
        'NO_PERMISSION',
        String(res.error || 'Tài khoản của bạn chưa được cấp quyền xem phần này.'),
        res.webLevel ? normalizeWebLevel(res.webLevel) : undefined,
      );
    }
    if (res?.needStaff) {
      clearWorkcalKind(kind);
      throw new WorkcalAccessError('NEED_STAFF', String(res.error || 'Vui lòng nhập Tên và Mật khẩu riêng của bạn để tiếp tục.'));
    }
    if (!res?.authError) throw new Error(res?.error || 'Google chưa trả được dữ liệu lịch làm việc.');
    authMessage = res.error;
  }
  // Mọi token trên máy đều bị từ chối: xóa khóa và bản lưu của gói này
  clearWorkcalKind(kind);
  throw new WorkcalAuthError(authMessage);
}

async function loadFromEdge<K extends WorkcalKind>(kind: K, opts: WorkcalLoadOptions = {}): Promise<WorkcalResult<K> | null> {
  const startedIn = session;
  const startedKind = kindEpoch[kind];
  const persist = opts.persistCache !== false;
  const savedKey = getReadKey(kind, persist);
  // Chưa có khóa thì xin khóa song song với tải gói, đỡ phải chờ 2 lượt nối tiếp
  const askedKey = savedKey ? null : askGoogle(kind, true, opts);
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
  let webLevel: WebLevel | undefined;
  if (!savedKey || kidOf(savedKey) !== env.kid) {
    const reply = await (askedKey ?? askGoogle(kind, true, opts));
    readKey = String(reply.readKey || '');
    if (reply.webLevel) webLevel = normalizeWebLevel(reply.webLevel);
  }
  const data = await decrypt<K>(env, readKey);
  if (session !== startedIn) throw new WorkcalAuthError();
  if (kindEpoch[kind] !== startedKind) throw new WorkcalAccessError('NEED_STAFF', 'Phiên xem báo cáo vừa thay đổi.');
  if (!data) return null; // Gói hỏng, hoặc khóa vừa đổi mà gói mới chưa lên kịp
  if (persist) writeStore(packName(kind), text);
  return { data, source: 'edge', publishedAt: env.publishedAt, ...(webLevel ? { webLevel } : {}) };
}

async function loadFresh<K extends WorkcalKind>(kind: K, opts: WorkcalLoadOptions = {}): Promise<WorkcalResult<K>> {
  if (!tokensFor(kind, opts.token).length) throw new WorkcalAuthError();
  const persist = opts.persistCache !== false;
  try {
    const edge = await loadFromEdge(kind, opts).catch((err) => {
      if (err instanceof WorkcalAuthError || err instanceof WorkcalAccessError) throw err;
      return null;
    });
    if (edge) return edge;

    const memo = persist ? googleMemo.get(kind) : undefined;
    if (memo && Date.now() - memo.at < GOOGLE_REUSE_MS) return memo.result;
    const res = await askGoogle(kind, false, opts);
    if (!res.data) throw new Error('Google chưa trả được dữ liệu lịch làm việc.');
    const result: WorkcalResult<K> = {
      data: res.data,
      source: 'google',
      publishedAt: new Date(Number(res.data.generatedAt) || Date.now()).toISOString(),
      ...(res.webLevel ? { webLevel: normalizeWebLevel(res.webLevel) } : {}),
    };
    if (persist) googleMemo.set(kind, { at: Date.now(), result });
    return result;
  } catch (err) {
    if (err instanceof WorkcalAuthError || err instanceof WorkcalAccessError) throw err;
    if (!persist) throw err;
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
  const startedKind = kindEpoch[kind];
  const readKey = getReadKey(kind, true);
  if (!readKey || !tokensFor(kind).length) return null;
  try {
    const text = await fetchText(packUrl(kind), EDGE_TIMEOUT_MS);
    const env = parseEnvelope(text);
    if (Date.parse(env.publishedAt) <= Date.parse(knownPublishedAt)) return null;
    const data = await decrypt<K>(env, readKey);
    if (!data || session !== startedIn || kindEpoch[kind] !== startedKind) return null;
    if (memoryKeys.get(kind)?.persist !== false) writeStore(packName(kind), text);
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
    const data = await decrypt<K>(env, getReadKey(kind, true));
    return data && { data, source: 'device', publishedAt: env.publishedAt };
  } catch {
    return null;
  }
}

/** Bản mới nhất. Nhiều nơi gọi cùng lúc chỉ tải 1 lần. Ném WorkcalAuthError khi hết phiên, WorkcalAccessError khi thiếu quyền / cần xác nhận ở quầy chung. */
export function loadWorkcal<K extends WorkcalKind>(kind: K, opts: WorkcalLoadOptions = {}): Promise<WorkcalResult<K>> {
  const running = inflight.get(kind);
  if (running) return running;
  const job = loadFresh(kind, opts).finally(() => {
    if (inflight.get(kind) === job) inflight.delete(kind);
  });
  inflight.set(kind, job);
  return job;
}
