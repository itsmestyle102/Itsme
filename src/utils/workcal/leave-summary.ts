/**
 * Bảng tổng hợp đăng ký nghỉ của Admin: mỗi nhân sự 1 dòng, ghép dòng đăng ký với đúng hồ sơ, xuất Excel.
 * Dòng đăng ký từ Google không có mã nhân sự: chỉ khi khớp chắc chắn đúng 1 người thì mới có staffId, còn lại không cho sửa thay.
 * Gói R2 cũ có thể thiếu số ngày, định mức, dấu X: để undefined, không bao giờ coi là số 0.
 */
import { DAY_NAMES, weekKey, type AdminData } from './admin-schedule';
import type { StaffProfile } from './admin-staff';
import { describe, toSaved, type Saved } from './leave-editor';
import { plain } from './page-store';
import { downloadExcel, type ExcelCell } from './xlsx';

export type Raw = Record<string, any>;

/** Bấm ở bảng tổng hợp để mở đúng đơn trong khung duyệt. detail: { id, code }, id rỗng thì chỉ chuyển nhóm. */
export const OPEN_ORDER_EVENT = 'itsme-workcal-open-order';

export interface LeaveRow {
  name: string;
  hoTen: string;
  viTri: string;
  phone: string;
  email: string;
  /** Dòng gốc trong danhSach. null = người đang làm nhưng không có trong bảng đăng ký. */
  raw: Raw | null;
  /** Người không trực ca, không cần đăng ký. */
  offDuty: boolean;
  /** Có đủ 21 ca để hiện. */
  known: boolean;
  saved: Saved;
  count: number;
  days?: number;
  /** 0 = người này không áp dụng định mức. */
  quota?: number;
  over: boolean;
  registered: boolean;
  /** Trạng thái đơn của tuần tới, rỗng là không có đơn. */
  order: string;
  /** Dấu X trong Google Sheet thuộc tuần nào: TOI, CU (hết hạn, không tính vào saved), KHONG_RO, rỗng. undefined = gói cũ chưa có. */
  marks?: string;
  marksWeek: string;
  /** Rỗng = không chắc là ai, không được sửa thay. */
  staffId: string;
  /** Vì sao không sửa thay được. */
  why: string;
}

export const ORDER_LABELS: Record<string, string> = {
  CHO_DUYET: '⏳ Chờ duyệt',
  CO: '✅ Đã duyệt',
  KHONG: '✕ Đã từ chối',
  TRONG_DM: '✓ Trong định mức',
};

const phoneKey = (phone: unknown) => String(phone ?? '').replace(/\D/g, '').slice(-9);
const identity = (x: { hoTen?: unknown; bietDanh?: unknown; email?: unknown }, phone: unknown) =>
  [plain(x.hoTen), plain(x.bietDanh), String(x.email ?? '').trim().toLowerCase(), phoneKey(phone)].join('|');
const namesOf = (x: Raw | StaffProfile) => [x.tenHienThi, x.bietDanh, x.hoTen].map(plain).filter(Boolean);
const shareName = (a: Raw | StaffProfile, b: Raw | StaffProfile) => namesOf(a).some((n) => namesOf(b).includes(n));
const numberIn = (v: unknown) => (v === undefined || v === null || v === '' || !Number.isFinite(Number(v)) ? undefined : Number(v));

/** Tuần đang nhận đăng ký, 'dd/MM/yyyy đến dd/MM/yyyy'. */
export const leaveWeek = (data: AdminData | null) => {
  const ky = data?.quanLy?.dangKyNghi?.kyDangKy;
  return weekKey(ky?.khoaTuan) || weekKey(ky?.nhanTuan) || weekKey(data?.khungDangKy?.tuanToi?.khoaTuan);
};

/** Tìm hồ sơ của 1 dòng đăng ký. Phải khớp đủ họ tên, biệt danh, SĐT, Email với đúng 1 người và không ai khác trùng tên. */
function findOwner(raw: Raw, list: Raw[], active: StaffProfile[]): { staffId: string; why: string } {
  if (raw.bietDanh === undefined || raw.sdt === undefined) {
    return { staffId: '', why: 'Dữ liệu đang hiện là bản cũ, chưa đủ để chắc đúng người. Bấm "Tải lại" ở đầu bảng rồi sửa.' };
  }
  const key = identity(raw, raw.sdt);
  const found = active.filter((s) => identity(s, s.phone) === key);
  if (key === '|||' || found.length !== 1 || list.some((x) => x !== raw && identity(x, x.sdt) === key)) {
    return { staffId: '', why: 'Họ tên, biệt danh, SĐT hoặc Email ở đây chưa khớp với đúng 1 hồ sơ trong bảng nhân sự nên không sửa thay được. Bấm "Tải lại", vẫn vậy thì kiểm tra hồ sơ người này.' };
  }
  const [owner] = found;
  if (active.some((s) => s !== owner && shareName(s, owner)) || list.some((x) => x !== raw && shareName(x, raw))) {
    return { staffId: '', why: 'Có người khác trùng tên nên không sửa thay ở đây để tránh lưu nhầm. Mở phần "Lịch & đăng ký nghỉ" và chọn đúng người, hoặc đặt họ tên, biệt danh khác nhau.' };
  }
  return { staffId: owner.staffId, why: '' };
}

/** Mỗi nhân sự đang làm 1 dòng, kể cả người chưa đăng ký và người không trực ca. */
export function leaveRows(data: AdminData, active: StaffProfile[]): LeaveRow[] {
  const list: Raw[] = data.quanLy?.dangKyNghi?.danhSach ?? [];
  const rows = list.map((raw): LeaveRow => {
    const saved = toSaved(raw.mangNghi21, raw.ghiChuNguyenVong);
    const known = Array.isArray(raw.mangNghi21) && raw.mangNghi21.length === 21;
    const count = saved.shifts.filter(Boolean).length;
    return {
      name: String(raw.tenHienThi || raw.hoTen || ''),
      hoTen: String(raw.hoTen || ''),
      viTri: String(raw.viTri || ''),
      phone: String(raw.sdt || ''),
      email: String(raw.email || ''),
      raw,
      offDuty: false,
      known,
      saved,
      count,
      days: numberIn(raw.soNgayNghi),
      quota: numberIn(raw.dinhMucNgay),
      over: Boolean(raw.vuotTheoSoCa ?? raw.vuotDinhMuc),
      registered: count > 0 || (Boolean(saved.note) && raw.dauX?.tinhTrang !== 'CU'),
      order: String(raw.duyetCode || ''),
      marks: raw.dauX ? String(raw.dauX.tinhTrang || '') : undefined,
      marksWeek: String(raw.dauX?.tuan || ''),
      ...findOwner(raw, list, active),
    };
  });

  // Người đang làm nhưng không có dòng đăng ký: ghép 1 với 1, khớp đủ thông tin trước rồi mới tới tên
  const left = new Set(list);
  const missing = active
    .filter((s) => {
      const hit = [...left].find((x) => identity(x, x.sdt) === identity(s, s.phone));
      return !(hit && left.delete(hit));
    })
    .filter((s) => {
      const hit = [...left].find((x) => shareName(x, s));
      return !(hit && left.delete(hit));
    });
  for (const s of missing) {
    const offDuty = plain(s.cheDoTrucCa).replace(/_/g, ' ').startsWith('khong truc');
    rows.push({
      name: s.tenHienThi || s.hoTen,
      hoTen: s.hoTen,
      viTri: s.viTri,
      phone: s.phone,
      email: s.email,
      raw: null,
      offDuty,
      known: false,
      saved: toSaved(),
      count: 0,
      over: false,
      registered: false,
      order: '',
      marksWeek: '',
      staffId: '',
      why: offDuty ? '' : 'Chưa có trong bảng đăng ký nghỉ. Bấm "Tải lại", hoặc mở phần "Lịch & đăng ký nghỉ" để đăng ký thay.',
    });
  }
  return rows;
}

/** Đơn nghỉ các tuần sau tuần tới, gần trước xa sau. */
export function laterOrders(data: AdminData): Raw[] {
  const next = leaveWeek(data);
  const sortKey = (d: Raw) => weekKey(d.khoaTuan).slice(0, 10).split('/').reverse().join('');
  return ((data.quanLy?.dangKyNghi?.dsDonNghiTruoc ?? []) as Raw[])
    .filter((d) => !d.daQuaTuan && weekKey(d.khoaTuan) !== next)
    .sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
}

/** Tình trạng bằng chữ, dùng chung cho bảng và Excel. */
export function statusOf(row: LeaveRow): string {
  if (row.offDuty) return 'Không trực ca, không cần đăng ký';
  if (!row.raw) return 'Chưa có trong bảng đăng ký';
  if (!row.known) return 'Chưa có số liệu';
  if (row.order) return ORDER_LABELS[row.order] ?? String(row.raw.duyetNhan || row.order);
  if (!row.registered) return row.marks === 'CU' ? '⚪ Chưa đăng ký (dấu X tuần cũ đã hết hạn)' : '⚪ Chưa đăng ký';
  if (row.over) return '⚠️ Vượt mà không có đơn';
  return row.count ? '✅ Tự nhận, không cần duyệt' : '📝 Chỉ có ghi chú';
}

export function exportLeaves(rows: LeaveRow[], orders: Raw[], week: string, filterText: string, readAt: string): void {
  const title = `Tuần ${week || 'chưa rõ'} • ${filterText} • Số liệu lúc ${readAt}`;
  const short = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
  downloadExcel(`ITSME-dang-ky-nghi-${week ? `tuan-${week.slice(0, 10).replace(/\//g, '-')}` : 'chua-ro-tuan'}.xlsx`, [
    {
      name: 'Đăng ký nghỉ tuần tới',
      title,
      head: ['Nhân sự', 'Họ tên', 'Vị trí', 'SĐT', 'Email', ...short.flatMap((d) => ['Sáng', 'Chiều', 'Tối'].map((s) => `${d} ${s}`)), 'Số ca nghỉ', 'Số ngày nghỉ', 'Định mức ngày', 'Vượt định mức', 'Các ca nghỉ', 'Ghi chú nguyện vọng', 'Đăng ký sớm', 'Trạng thái'],
      rows: rows.map((r): ExcelCell[] => [
        r.name,
        r.hoTen,
        r.viTri,
        r.phone,
        r.email,
        ...r.saved.shifts.map((off) => (off ? 'X' : '')),
        r.known ? r.count : '',
        r.days ?? '',
        r.quota === 0 ? 'Không áp dụng' : (r.quota ?? ''),
        r.over ? 'Vượt' : '',
        r.count ? describe({ shifts: r.saved.shifts, note: '' }) : '',
        r.saved.note,
        r.raw?.uuTienCao ? 'Có' : '',
        statusOf(r),
      ]),
      widths: [18, 24, 18, 14, 26, ...Array(21).fill(6), 10, 10, 12, 10, 36, 36, 10, 30],
    },
    {
      name: 'Nghỉ xa các tuần sau',
      title: `Đơn nghỉ các tuần sau • Số liệu lúc ${readAt}`,
      head: ['Nhân sự', 'Vị trí', 'Tuần', 'Loại', 'Các ca xin nghỉ', 'Định mức', 'Lý do', 'Trạng thái', 'Quản lý ghi'],
      rows: orders.map((d) => [d.tenHienThi, d.viTri, d.khoaTuan, d.loai, d.tomTatCa, d.soNgayText, d.lyDo, ORDER_LABELS[d.duyetCode] ?? d.duyetNhan, d.ghiChuQL].map((v) => String(v ?? ''))),
      widths: [20, 18, 26, 24, 40, 28, 36, 18, 30],
    },
  ]);
}

export const SHORT_DAYS = DAY_NAMES.map((d) => (d === 'Chủ Nhật' ? 'CN' : d.replace('Thứ ', 'T')));
