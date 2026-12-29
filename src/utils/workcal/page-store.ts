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
  /** Tuần tới đang mở ở bảng lịch (khóa lichKey), rỗng là đang xem tuần này. Đọc qua isNextOpen(). */
  nextWeek: string;
}

export interface WorkcalPerson {
  staffId: string;
  ten: string;
  hoTen: string;
  viTri: string;
  phone: string;
  email: string;
}

let page: WorkcalPage = { mode: 'ql', token: '', result: null, me: null, pickedId: '', nextWeek: '' };
const listeners = new Set<(page: WorkcalPage) => void>();

export const getPage = () => page;

export function setPage(patch: Partial<WorkcalPage>): void {
  if (patch.result === null) newer.clear();
  page = { ...page, ...patch, ...(patch.result ? { result: withNewer(patch.result) } : {}) };
  listeners.forEach((fn) => fn(page));
}

/** Phần Admin vừa lưu, máy chủ trả kèm: cùng hình dạng với gói Admin nhưng chỉ có mục vừa đổi. */
export interface FreshPart {
  /** Giờ máy chủ đọc dữ liệu. Bỏ trống khi trang tự sửa tạm: coi như vừa mới hơn bản đang hiện. */
  generatedAt?: number;
  lich?: Record<string, any>;
  lichTuanNay?: Record<string, any> | null;
  quanLy?: Record<string, any>;
}

/** Gói R2 chậm hơn máy chủ 1 đến 2 phút: phần vừa lưu được đè lên mọi gói tạo trước nó. */
const newer = new Map<string, { at: number; value: any }>();
/** Các mục của quanLy.quyTac lưu riêng từng mục, mục này vừa lưu không kéo theo mục kia. */
const RULE_PARTS = ['ngayLe', 'thamSo', 'dongQuyTac', 'emailKhan'];

function withNewer(result: WorkcalResult<WorkcalKind>): WorkcalResult<WorkcalKind> {
  const old = result.data as WorkcalDataMap['admin'];
  const pick = (name: string, now: any) => {
    const mine = newer.get(name);
    return mine && mine.at > old.generatedAt ? mine.value : now;
  };
  if (!newer.size || !old.quanLy) return result;
  const { quanLy } = old;
  return {
    ...result,
    data: {
      ...old,
      lich: pick('lich', old.lich),
      lichTuanNay: pick('lichTuanNay', old.lichTuanNay),
      quanLy: {
        ...quanLy,
        tongQuan: pick('tongQuan', quanLy.tongQuan),
        dangKyNghi: pick('dangKyNghi', quanLy.dangKyNghi),
        quyTac: { ...quanLy.quyTac, ...Object.fromEntries(RULE_PARTS.map((name) => [name, pick(name, quanLy.quyTac?.[name])])) },
      },
    },
  };
}

/** Gói vừa tải về nhưng chưa đưa lên trang: xem trước nội dung sẽ hiện. */
export const previewOf = (result: WorkcalResult<WorkcalKind>) => withNewer(result).data as WorkcalDataMap['admin'];

/** Ghép phần vừa lưu vào dữ liệu đang hiện, rồi báo mọi khung vẽ lại. Trang đang khóa thì bỏ qua. */
export function mergeFresh(part: FreshPart): void {
  const data = adminData();
  if (!data) return;
  const { tongQuan, dangKyNghi, quyTac } = part.quanLy ?? {};
  const ruleParts = Object.fromEntries(RULE_PARTS.map((name) => [name, quyTac?.[name]]));
  for (const [name, value] of Object.entries({ lich: part.lich, lichTuanNay: part.lichTuanNay, tongQuan, dangKyNghi, ...ruleParts })) {
    if (value === undefined || value === null) continue;
    const shownAt = Math.max(newer.get(name)?.at ?? 0, data.generatedAt);
    const at = part.generatedAt ?? shownAt + 1;
    if (at >= shownAt) newer.set(name, { at, value });
  }
  setPage({ result: page.result });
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

/** dd/MM/yyyy thành số so sánh được. */
export const dayNumber = (dmy: string) => Number(dmy.split('/').reverse().join(''));

const weekDays = (lich: any) => String(lich?.kyLich ?? '').match(/\d{2}\/\d{2}\/\d{4}/g) ?? [];
export const lichKey = (lich: any) => weekDays(lich).slice(0, 2).join(' đến ');

/** Lịch tuần này khi bảng thật đã sang tuần tới, null khi chỉ có 1 tuần. Tính theo giờ hiện tại nên 0 giờ thứ Hai tự hết. */
export function thisWeekLich(p = page): Record<string, any> | null {
  const { lich, lichTuanNay } = p.result?.data ?? {};
  const [from, to] = weekDays(lichTuanNay);
  const [next] = weekDays(lich);
  const today = dayNumber(todayVn());
  return from && to && next && lichTuanNay!.bangCa?.length && dayNumber(from) <= today && today <= dayNumber(to) && dayNumber(next) > today ? lichTuanNay! : null;
}

/** Có 2 ngăn và đang mở ngăn Tuần tới. */
export const isNextOpen = (p = page) => Boolean(p.nextWeek && thisWeekLich(p) && p.nextWeek === lichKey(p.result?.data.lich));
