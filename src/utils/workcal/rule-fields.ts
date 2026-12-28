/**
 * Danh mục tham số và cài đặt Email khẩn ở /lich-lam-viec?mode=admin, phần "Quy tắc & tham số".
 * Tên trường và khoảng cho phép phải khớp THAM_SO_WEBSITE_ / EMAIL_KHAN_WEBSITE_ ở File 2 (15_website_schedule.gs).
 */
export interface NumberField {
  name: string;
  label: string;
  unit: string;
  min: number;
  max: number;
  /** 1 = chỉ nhận số nguyên, 0.5 = được lẻ nửa đơn vị. */
  step: 0.5 | 1;
}

const hours = (name: string, label: string, min = 1, max = 12): NumberField => ({ name, label, unit: 'giờ', min, max, step: 0.5 });

export const NUMBER_FIELDS: NumberField[] = [
  hours('gioSang', 'Ca Sáng dài mấy giờ'),
  hours('gioTrua', 'Ca Trưa dài mấy giờ', 0, 8),
  hours('gioChieu', 'Ca Chiều dài mấy giờ'),
  hours('gioToi', 'Ca Tối dài mấy giờ'),
  hours('soGio1Cong', 'Mấy giờ thì tính 1 ngày công', 1, 16),
  hours('gioLam1NgayQL', 'Quản lý làm mấy giờ một ngày', 4, 12),
  { name: 'ngayNghiTuanQL', label: 'Quản lý nghỉ mấy ngày một tuần', unit: 'ngày', min: 0, max: 6, step: 0.5 },
  { name: 'ngayNghiTuanNV', label: 'Nhân viên nghỉ mấy ngày một tuần', unit: 'ngày', min: 0, max: 6, step: 0.5 },
  { name: 'soCaTuanTTS', label: 'Thực tập sinh làm mấy ca một tuần', unit: 'ca', min: 0, max: 14, step: 1 },
  { name: 'batCaTruaTuSoQL', label: 'Đủ mấy Quản lý mới xếp ca Trưa', unit: 'người', min: 0, max: 10, step: 1 },
];
export const NIGHT_FIELD = { name: 'uuTienCaToiQL', label: 'Ca Tối ưu tiên Quản lý nào', options: ['Nữ', 'Nam', 'Cân bằng'] };
export const PAIR_FIELD = { name: 'uuTienChieuToiQL', label: 'Quản lý làm liền ca Chiều và ca Tối' };

export const MAIL_FIELDS = [
  { name: 'guiKhiVuotDinhMuc', label: 'Báo khi có người xin nghỉ vượt định mức' },
  { name: 'guiKhiDaiHan', label: 'Báo khi có người đăng ký nghỉ xa' },
  { name: 'tuDongGuiKetQuaNV', label: 'Gửi Email kết quả duyệt cho nhân sự' },
];
export const EMAILS_LABEL = 'Email nhận thông báo';
export const MAX_EMAILS = 10;

export const FIELD_LABELS: Record<string, string> = Object.fromEntries(
  [...NUMBER_FIELDS, NIGHT_FIELD, PAIR_FIELD, ...MAIL_FIELDS, { name: 'emails', label: EMAILS_LABEL }].map((f) => [f.name, f.label]),
);

/** Đọc số gõ tay, nhận cả dấu phẩy. Trả câu báo khi chưa đúng khoảng cho phép. */
export function readNumber(field: NumberField, text: string): number | string {
  const typed = text.trim().replace(',', '.');
  const value = Number(typed);
  if (!typed || !Number.isFinite(value) || value < field.min || value > field.max || value % field.step !== 0) {
    return `Nhập số từ ${field.min} đến ${field.max}${field.step === 1 ? ', không lẻ' : ', lẻ thì chỉ dùng .5'}.`;
  }
  return value;
}

/** Số ca chuẩn mỗi tuần suy ra từ tham số, cùng công thức với động cơ xếp ca ở File 2. */
export function weeklyShifts(p: Record<string, any>): { who: string; shifts: number }[] {
  const count = (off: number, perDay: number) => Math.max(1, Math.round(((7 - off) * perDay) / (p.gioSang || 4)));
  return [
    { who: 'Quản lý', shifts: count(p.ngayNghiTuanQL, p.gioLam1NgayQL) },
    { who: 'Nhân viên', shifts: count(p.ngayNghiTuanNV, p.soGio1Cong) },
    { who: 'Thực tập sinh', shifts: p.soCaTuanTTS },
  ].filter((x) => Number.isFinite(x.shifts));
}
