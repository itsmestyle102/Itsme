/**
 * Trạng thái chung của trang /lich-lam-viec. Trang lo đăng nhập và tải dữ liệu, các khung chỉ đọc qua onPage().
 *   onPage((page) => { if (!page.result) return; ... vẽ lại ... });
 */
import type { WorkcalDataMap, WorkcalKind, WorkcalResult } from '../workcal-edge-client';
import type { StaffBadge } from './staff-identity';

export interface WorkcalPage {
  mode: WorkcalKind;
  /** Phiên đang dùng của trang (Admin, cá nhân hoặc quầy chung). Khung nào gửi lệnh thì lấy ở đây. */
  token: string;
  /** null khi đang khóa hoặc chưa tải xong: khung nào cũng phải xóa dữ liệu nhân sự đang hiện. */
  result: WorkcalResult<WorkcalKind> | null;
  /** Nhân sự đăng nhập bằng tài khoản cá nhân. Quầy chung và Admin là null. */
  me: StaffBadge | null;
  /** staffId của người đang chọn xem / đăng ký, rỗng là chưa chọn ai. */
  pickedId: string;
}

export interface WorkcalPerson {
  staffId: string;
  ten: string;
  hoTen: string;
  viTri: string;
  phone: string;
  email: string;
}

let page: WorkcalPage = { mode: 'ql', token: '', result: null, me: null, pickedId: '' };
const listeners = new Set<(page: WorkcalPage) => void>();

export const getPage = () => page;

export function setPage(patch: Partial<WorkcalPage>): void {
  page = { ...page, ...patch };
  listeners.forEach((fn) => fn(page));
}

/** Gọi ngay 1 lần, rồi gọi lại mỗi khi có thay đổi. */
export function onPage(fn: (page: WorkcalPage) => void): void {
  listeners.add(fn);
  fn(page);
}

/** Dữ liệu gói Admin, null nếu trang đang ở chế độ /ql. */
export const adminData = (p = page) => (p.mode === 'admin' && p.result ? (p.result.data as WorkcalDataMap['admin']) : null);

/** Nhân sự đang làm việc. Hai gói ql / admin đặt tên trường khác nhau nên gom về một dạng. */
export function peopleOf(p = page): WorkcalPerson[] {
  if (!p.result) return [];
  const data = p.result.data as Partial<WorkcalDataMap['ql'] & WorkcalDataMap['admin']>;
  return (data.staff ?? data.active ?? []).map((s: Record<string, any>) => ({
    staffId: String(s.staffId || ''),
    ten: String(s.ten || s.tenHienThi || s.hoTen || ''),
    hoTen: String(s.hoTen || ''),
    viTri: String(s.viTri || ''),
    phone: String(s.phone || ''),
    email: String(s.email || ''),
  }));
}

export const pickedPerson = (p = page) => peopleOf(p).find((s) => s.staffId === p.pickedId) || null;

/** Bỏ dấu, chữ thường: dùng để so tên và tìm kiếm. */
export const plain = (text: unknown) =>
  String(text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

/** Tên trong ô lịch có thể kèm dấu đầu dòng và ghi chú trong ngoặc, ví dụ "• Lan (QL)". */
export const nameInCell = (line: string) => plain(line.replace(/^[\s•*+-]+/, '').replace(/\s*[([][^)\]]*[)\]]\s*/g, ' '));

/** Ngày hôm nay ở Việt Nam, dạng dd/MM/yyyy như trên bảng lịch. */
export const todayVn = () => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
