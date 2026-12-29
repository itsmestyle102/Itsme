/**
 * Đăng ký nghỉ mới Admin chưa xem: đếm cho số đỏ trên tab, báo nổi khi có người vừa đăng ký.
 * Đã xem gì thì nhớ ở máy của Admin bằng mã băm, không lưu tên hay ngày nghỉ của ai.
 */
import type { WorkcalResult } from '../workcal-edge-client';
import { weekKey, type AdminData } from './admin-schedule';
import { laterOrders, leaveWeek, type Raw } from './leave-summary';
import { adminData, onPage, plain, previewOf } from './page-store';
import { toast } from './ui';

const SEEN_KEY = 'itsme-workcal-leave-seen-v1';
const MAX_SEEN = 1000;

export interface LeaveNews {
  /** Số đơn đang chờ duyệt. */
  waiting: number;
  /** Số đăng ký mới chưa xem, không kể đơn chờ duyệt. */
  unseen: number;
}

let seen = readSeen();
/** Gói mới đã tải về nhưng chưa vẽ vì Admin đang gõ dở. */
let peeked: WorkcalResult<'admin'> | null = null;
const listeners = new Set<(news: LeaveNews) => void>();

function readSeen(): Set<string> {
  try {
    const list = JSON.parse(localStorage.getItem(SEEN_KEY) || '[]');
    return new Set(Array.isArray(list) ? list.map(String) : []);
  } catch {
    return new Set();
  }
}

/** Băm 53 bit, chỉ để nhận ra nội dung đã xem. */
function hash(text: string): string {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

const stamp = (week: string, name: unknown, bits: string, note: unknown) => hash(JSON.stringify([week, plain(name), bits, String(note ?? '').trim()]));
const bitsOf = (shifts: unknown) => (Array.isArray(shifts) ? shifts.map((v) => (v ? '1' : '0')).join('') : '');

/** Mã nhận ra 1 đăng ký tuần tới. Rỗng khi không phải đăng ký mới (chưa đăng ký, dấu X tuần cũ, đã hoặc đang chờ Admin quyết định). */
export function weekStamp(raw: Raw | null, week: string): string {
  if (!raw?.daDangKy || raw.dauX?.tinhTrang === 'CU' || ['CHO_DUYET', 'CO', 'KHONG'].includes(raw.duyetCode)) return '';
  return stamp(raw.dauX?.tinhTrang === 'KHONG_RO' ? '' : week, raw.tenHienThi, bitsOf(raw.mangNghi21), raw.ghiChuNguyenVong);
}
/** Mã nhận ra 1 đơn nghỉ xa trong định mức. Tới tuần của đơn thì mã vẫn như cũ nên không báo mới lần nữa. */
export const orderStamp = (d: Raw) => (d.duyetCode === 'TRONG_DM' ? stamp(weekKey(d.khoaTuan), d.tenHienThi, String(d.bit21 || ''), d.lyDo) : '');

const waitingOrders = (data: AdminData): Raw[] => (data.quanLy?.dangKyNghi?.dsDonNghiTruoc ?? []).filter((d: Raw) => d.duyetCode === 'CHO_DUYET' && !d.daQuaTuan);

/** Mã → tên của mọi đăng ký không cần duyệt. */
function autoLeaves(data: AdminData): Map<string, string> {
  const week = leaveWeek(data);
  const found = new Map<string, string>();
  for (const raw of data.quanLy?.dangKyNghi?.danhSach ?? []) found.set(weekStamp(raw, week), raw.tenHienThi);
  for (const d of laterOrders(data)) found.set(orderStamp(d), d.tenHienThi);
  found.delete('');
  return found;
}

export const isUnseen = (code: string) => Boolean(code) && !seen.has(code);

function news(): LeaveNews {
  const data = peeked ? previewOf(peeked) : adminData();
  if (!data) return { waiting: 0, unseen: 0 };
  return {
    waiting: waitingOrders(data).length || (data.quanLy?.dangKyNghi?.dsDonNghiTruoc ? 0 : Number(data.quanLy?.dangKyNghi?.soDonChoDuyet) || 0),
    unseen: [...autoLeaves(data).keys()].filter(isUnseen).length,
  };
}

function tell(): void {
  const now = news();
  listeners.forEach((fn) => fn(now));
}

/** Gọi ngay 1 lần, rồi gọi lại khi có đăng ký mới hoặc khi vừa xem. */
export function onLeaveNews(fn: (news: LeaveNews) => void): void {
  listeners.add(fn);
  fn(news());
}

export function markSeen(codes: string[]): void {
  const add = codes.filter(isUnseen);
  if (!add.length) return;
  seen = new Set([...readSeen(), ...seen, ...add]); // Cửa sổ khác có thể vừa ghi thêm
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify([...seen].slice(-MAX_SEEN)));
  } catch {
    // Trình duyệt chặn bộ nhớ: chỉ nhớ tới khi đóng trang
  }
  tell();
}

/** Gói mới vừa về từ R2, chưa vẽ lên trang: cập nhật số ngay và báo tên người vừa đăng ký. */
export function announce(result: WorkcalResult<'admin'>): void {
  const before = peeked ? previewOf(peeked) : adminData();
  if (!before) return;
  peeked = result;
  const now = previewOf(result);
  const known = autoLeaves(before);
  const auto = [...autoLeaves(now)].filter(([code]) => !known.has(code) && isUnseen(code)).map(([, name]) => name);
  const orderKey = (d: Raw) => `${d.id}|${d.bit21}`;
  const old = new Set(waitingOrders(before).map(orderKey));
  const orders = waitingOrders(now).filter((d) => !old.has(orderKey(d))).map((d) => d.tenHienThi);
  const lines = [auto.length && `🆕 Vừa đăng ký nghỉ: ${[...new Set(auto)].join(', ')}.`, orders.length && `⏳ Đơn nghỉ mới chờ duyệt: ${[...new Set(orders)].join(', ')}.`];
  if (lines.some(Boolean)) toast(lines.filter(Boolean).join(' '));
  tell();
}

let shown: unknown = null;
onPage((page) => {
  if (page.result === shown) return;
  shown = page.result;
  // Gói đang chờ đã được vẽ, hoặc trang vừa khóa
  if (!page.result || (peeked && Date.parse(page.result.publishedAt) >= Date.parse(peeked.publishedAt))) peeked = null;
  tell();
});
window.addEventListener('storage', (e) => {
  if (e.key !== SEEN_KEY) return;
  seen = new Set([...seen, ...readSeen()]);
  tell();
});
