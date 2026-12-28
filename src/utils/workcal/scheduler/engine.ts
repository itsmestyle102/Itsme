/**
 * Cửa vào của động cơ xếp ca. Hàm thuần: không đụng màn hình, mạng, giờ hiện tại hay số ngẫu nhiên thật,
 * cùng dữ liệu vào thì luôn ra cùng một lịch. Màn hình nên gọi qua run.ts để không bị đứng hình.
 */
import { hauKiemVaChuanHoaLich_ } from './check';
import { xepLichThuatToanThongMinh_ } from './solve';
import { setSortRunFrom } from './sort-v8';

/** 1 người, đúng tên trường của docDuLieuDauVao_ ở File 2. Không cần gửi Email hay SĐT cho động cơ. */
export interface SchedulerStaff {
  ten_hien_thi: string;
  ho_ten_day_du: string;
  biet_danh?: string;
  gioi_tinh?: string;
  vi_tri?: string;
  vi_tri_tat?: string;
  nhom_vai_tro: 'QL' | 'NV' | 'IN_AN' | 'TTS';
  che_do_truc_ca?: string;
  la_ql_dac_biet?: boolean;
  ghi_chu_rieng?: string;
  /** Ca xin nghỉ, khóa "ngày_ca": ngày 0–6 = Thứ 2 → Chủ nhật, ca 0–3 = Sáng, Trưa, Chiều, Tối. */
  _ma_nghi: Record<string, boolean>;
  la_uu_tien_nghi_som?: boolean;
  la_tre_han?: boolean;
  duoc_duyet_nghi_vuot_dinh_muc?: boolean;
  dang_cho_duyet_vuot_dinh_muc?: boolean;
}

export interface SchedulerInput {
  nhanSu: SchedulerStaff[];
  dsDongQuyTac: { ma?: string; nhom?: string; noiDung: string; ghiChuQL?: string }[];
  /** 12 tham số xếp lịch. Thiếu cả cụm thì dùng bộ mặc định của bản gốc. */
  cfgCung?: Record<string, number | string | boolean>;
  canhBaoDonNghi?: string[];
  /** Cách sắp xếp của máy chủ Google, có sẵn trong dữ liệu đầu vào: nhờ vậy lịch ra giống hệt nút trên Google Sheet. */
  sortRunFrom?: number;
}

export interface CheckedSchedule {
  /** 4 ca × 7 ngày, mỗi ô là chữ "• Tên (Vị trí)", nhiều người thì xuống dòng. */
  lich: string[][];
  /** Mỗi người 1 dòng: tên, vị trí, số ca (công), chi tiết. */
  thong_ke: string[][];
  canh_bao: string;
  coCanhBaoNang: boolean;
  coLuuYNhe: boolean;
  mauNenCa: string[][];
}

/** Xếp cả tuần: 120 kịch bản rồi hậu kiểm, cùng các bước với nút "Thuật toán" trên Google Sheet. */
export function smartSchedule(input: SchedulerInput): CheckedSchedule {
  setSortRunFrom(input.sortRunFrom);
  return hauKiemVaChuanHoaLich_(xepLichThuatToanThongMinh_(input), input, true, false);
}

/** Chỉ rà soát một bảng lịch có sẵn (Admin vừa sửa tay), không tự đổi người. */
export function reviewSchedule(lich: string[][], input: SchedulerInput): CheckedSchedule {
  return hauKiemVaChuanHoaLich_({ lich, canh_bao: '' }, input, false, false);
}
