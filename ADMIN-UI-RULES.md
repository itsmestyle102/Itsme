# Nguyên tắc giao diện quản trị (BẮT BUỘC)

Áp dụng cho `/admin`, `/admin1`, `/ql`, cửa sổ Quản lý và **mọi tab / bảng mới sau này**. Chủ shop không rành IT: mở tab ra phải thấy ngay có mấy khu vực và mỗi khu làm việc gì.
Kiểu dáng nằm trong `src/styles/global.css` (mục ADMIN & MANAGEMENT). Không tự viết màu, viền, khoảng cách riêng cho từng bảng.

## 1. Ba loại khung

| Loại | Dùng khi | Class |
| :--- | :--- | :--- |
| Bảng chính | Một chức năng của tab | `adm-box adm-bar-<màu>` |
| Bảng phụ | Một chức năng khác nằm bên trong bảng chính | `adm-sub adm-bar-<màu>` |
| Dải thông báo | Một dòng tóm tắt kèm nút | `adm-strip adm-bar-<màu>` |

```html
<div class="adm-box adm-bar-amber space-y-4">
  <div class="adm-sec-bar">
    <div>
      <h2 class="adm-sec-bar-title">🏆 1. Tên chức năng</h2>
      <p class="text-xs text-muted">Một câu mô tả ngắn.</p>
    </div>
    <button>Nút của riêng bảng này</button>
  </div>
  <!-- nội dung -->
  <div class="adm-sub adm-bar-sky space-y-3">
    <h3 class="adm-sec-bar adm-sec-bar-title">📋 Tên bảng phụ</h3>
    <!-- nội dung -->
  </div>
</div>
```

Đặt màu ở khung ngoài; viền, thanh tiêu đề và chữ tự theo màu đó.

## 2. Màu

- Có 8 màu: `amber`, `emerald`, `sky`, `purple`, `rose`, `cyan`, `indigo`, `gold`.
- Hai khung đứng cạnh nhau (trên dưới hoặc trái phải) **không trùng màu**. Bảng phụ không trùng màu với bảng chính chứa nó.
- Tránh đặt cạnh nhau các cặp gần giống: `amber` với `gold`, `sky` với `cyan`, `purple` với `indigo`.
- Khung đổi màu theo trạng thái (vd. khóa Publish đỏ / xanh) giữ nguyên, không gắn màu nhóm.

## 3. Khoảng cách

- Giữa các bảng chính: khoảng 48px trên máy tính, 40px trên điện thoại. Tự có khi bảng là con trực tiếp của `data-adm-panel` / `data-svm-panel`.
- Giữa các bảng phụ: khoảng 28px, tự có khi nằm trực tiếp trong `adm-box`.
- Chức năng khác hẳn nhau thì phải tách khung riêng. Không ngăn chúng bằng một đường kẻ mỏng (`border-t`).
- Các ô thuộc cùng một chức năng thì để gần nhau, không tách khung.

## 4. Tiêu đề

- Bảng nào cũng có thanh tiêu đề: 1 biểu tượng + tên ngắn, nói rõ bảng dùng làm gì. Có thứ tự thì đánh số.
- Không viết HOA cả câu. Nút chính của bảng nằm bên phải thanh tiêu đề hoặc cuối bảng.

## 5. Khu quầy dùng chung (tìm khách + nhập liệu)

- `/ql` và tab Khách hàng của `/admin`, `/admin1` dùng **một khối duy nhất**: `CustomerCounterScreen.astro` (bên trong là `CounterCrmInlineForm.astro`). Sửa một nơi là cả 3 trang đổi theo.
- Không viết ô tìm khách, form đơn hàng / đặt cọc / khiếu nại riêng cho trang nào. Nút "Sửa đơn", "+Đơn", "Mở hồ sơ" ở các bảng chỉ gọi mở form chung (`__ITSME_SURVEY_MGR__`).

## 6. Tự kiểm tra trước khi đẩy lên web

1. Mọi chức năng đều có thanh màu, không có hai khung cạnh nhau trùng màu.
2. Đọc rõ ở cả nền sáng và nền tối, trên máy tính và điện thoại.
3. `/admin` và `/admin1` dùng chung `AdminDashboard.astro` nên sửa một nơi là đủ; kiểm tra thêm `/ql` nếu sửa `SurveyManagerSection.astro`, `CustomerCounterScreen.astro` hoặc `CounterCrmInlineForm.astro`.

## 7. Trang chủ và Kho hình in 2D luôn sửa cùng nhau (BẮT BUỘC)

- Trang chủ (kho áo) và trang "Kho hình in 2D" phải giống nhau về giao diện và cách dùng: nút ▲ ▼ ⋯ của Admin, thay ảnh, xóa ảnh, hoàn tác, chọn 50 / 100 / tất cả, ô tìm kiếm, kiểu thẻ ảnh.
- Sửa giao diện trang này thì sửa luôn trang kia trong cùng một lần, dùng chung một đoạn code, không chép thành hai bản.
