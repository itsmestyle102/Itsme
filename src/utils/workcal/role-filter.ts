/**
 * Bộ lọc theo vị trí/chức danh dùng chung cho bảng lịch, bảng công và quản lý nhân sự ở /lich-lam-viec.
 * Gộp các vị trí bằng plain() (không phân biệt dấu, hoa/thường, khoảng trắng thừa).
 */
import { plain } from './page-store';

export const EMPTY_ROLE = '__EMPTY__';

export interface RoleOption {
  value: string;
  label: string;
}

/** Tạo danh sách lựa chọn từ mảng các mục có { viTri }. Luôn có "Tất cả vị trí" ở đầu. */
export function roleOptions(list: readonly { viTri?: unknown }[]): RoleOption[] {
  const byKey = new Map<string, string>();
  let hasEmpty = false;
  for (const item of list) {
    const raw = String(item?.viTri ?? '')
      .replace(/\s+/g, ' ')
      .trim();
    const key = plain(raw);
    if (!key) {
      hasEmpty = true;
      continue;
    }
    if (!byKey.has(key)) byKey.set(key, raw);
  }
  const sorted = [...byKey.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([value, label]) => ({ value, label }));
  const options: RoleOption[] = [{ value: '', label: 'Tất cả vị trí' }, ...sorted];
  if (hasEmpty) options.push({ value: EMPTY_ROLE, label: '(Chưa ghi vị trí)' });
  return options;
}

/** Đổ lại các option cho thẻ <select>, giữ nguyên lựa chọn đang chọn nếu vẫn còn. */
export function fill(select: HTMLSelectElement, list: readonly { viTri?: unknown }[]): string {
  const prev = select.value;
  const options = roleOptions(list);
  select.replaceChildren(
    ...options.map(({ value, label }) => {
      const opt = document.createElement('option');
      opt.value = value;
      opt.textContent = label;
      return opt;
    }),
  );
  select.value = options.some((o) => o.value === prev) ? prev : '';
  return select.value;
}

/** Kiểm tra 1 vị trí có khớp với giá trị đang chọn trong bộ lọc hay không. */
export function match(viTri: unknown, value: string): boolean {
  if (!value) return true;
  const key = plain(viTri);
  return value === EMPTY_ROLE ? !key : key === value;
}
