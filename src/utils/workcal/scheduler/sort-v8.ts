/**
 * Sắp xếp đúng từng bước so sánh như Array.sort của V8 (Node, Chrome; Google Apps Script cũng chạy V8).
 * Động cơ xếp ca phá hòa bằng số ngẫu nhiên ngay trong hàm so sánh, nên số lần và thứ tự so sánh cũng ảnh hưởng
 * kết quả. Safari, Firefox sắp xếp theo cách khác: dùng .sort thường ở đó sẽ ra lịch khác bản gốc.
 */

/** V8 đời mới chỉ dò đoạn đã có thứ tự khi danh sách dài từ mức này; V8 đời cũ dò với mọi độ dài (đặt 2). */
const RUN_FROM = 8;

export function sapXepNhuV8_(list: any[], compare: (a: any, b: any) => number): any[] {
  const n = list.length;
  // V8 chia đoạn rồi trộn khi có từ 64 phần tử; cửa hàng không có danh sách dài tới mức đó.
  if (n < 2 || n >= 64) return list.sort(compare);
  const order = (a: any, b: any) => compare(a, b) || 0;

  let run = 1;
  if (n >= RUN_FROM) {
    const descending = order(list[1], list[0]) < 0;
    for (run = 2; run < n; run++) {
      const o = order(list[run], list[run - 1]);
      if (descending ? o >= 0 : o < 0) break;
    }
    if (descending) for (let i = 0, j = run - 1; i < j; i++, j--) [list[i], list[j]] = [list[j], list[i]];
  }

  for (let start = run; start < n; start++) {
    const pivot = list[start];
    let left = 0;
    let right = start;
    while (left < right) {
      const mid = left + ((right - left) >> 1);
      if (order(pivot, list[mid]) < 0) right = mid;
      else left = mid + 1;
    }
    list.copyWithin(left + 1, left, start);
    list[left] = pivot;
  }
  return list;
}
