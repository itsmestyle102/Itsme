/** Bảng ngày công từng ngày trong phiếu đăng ký nghỉ (WorkCalStaffView). res = kết quả lệnh staffAttendance. */
import { num } from './leave-editor';
import { el } from './ui';

/** headers: tiêu đề cột của bảng lịch tuần, để nhận thêm ngày được ghi chữ "Lễ" ngay trên bảng. */
export function attendanceView(res: Record<string, any>, headers: string[]): (Node | string)[] {
  const rows: any[] = res.chiTiet ?? [];
  const isHoliday = (r: any) => Boolean(r.laLe) || headers.some((h) => h.includes(r.ngay) && /lễ/i.test(h));
  const holidays = rows.filter(isHoliday);
  const sum = (list: any[], key: string) => num(list.reduce((t, r) => t + (Number(r[key]) || 0), 0));
  const cellClass = 'border-t border-rule px-2.5 py-1.5';
  const table = el('table', 'w-full min-w-[26rem] text-left text-sm');
  table.append(
    el('thead', 'text-xs', el('tr', '', ...['Ngày', 'Ca đã làm', 'Số ca', 'Giờ', 'Công'].map((t) => el('th', 'px-2.5 py-1.5 font-bold', t)))),
    el(
      'tbody',
      '',
      ...rows.map((r) =>
        el(
          'tr',
          isHoliday(r) ? 'bg-amber-400/20' : '',
          el('td', cellClass, `${r.thu} ${String(r.ngay).slice(0, 5)}${isHoliday(r) ? ' 🎌 Lễ' : ''}`),
          el('td', cellClass, String(r.cacCa || '')),
          ...['soCa', 'soGio', 'ngayCong'].map((k) => el('td', cellClass, num(r[k]))),
        ),
      ),
    ),
  );
  const adjusts: any[] = Array.isArray(res.dieuChinh) ? res.dieuChinh : [];
  const adjustText = adjusts
    .map((a) => {
      const diff = Number(a?.chenh) || 0;
      const signed = `${diff > 0 ? '+' : ''}${num(diff)} công`;
      const reason = String(a?.lyDo || '').trim();
      return reason ? `${signed} (${reason})` : signed;
    })
    .join('; ');
  return [
    el('p', 'font-semibold', `Tháng ${res.thang}: ${num(res.tongNgayCong)} ngày công • ${num(res.tongCa)} ca • ${num(res.tongGio)} giờ`),
    ...(adjusts.length ? [el('p', '', `✏️ Quản lý đã điều chỉnh: ${adjustText} (đã tính trong tổng).`)] : []),
    el('p', '', holidays.length ? `🎌 Ngày Lễ: đi làm ${holidays.length} ngày, ${sum(holidays, 'ngayCong')} công (đã nằm trong tổng trên).` : '🎌 Ngày Lễ: chưa đi làm ngày Lễ nào trong tháng này.'),
    rows.length ? el('div', 'overflow-x-auto rounded-xl border border-rule bg-paper', table) : 'Chưa có ca nào đã làm trong tháng này.',
  ];
}
