# ITSME DTG Studio — Website Kho Mẫu In Áo Theo Yêu Cầu (TP. Huế)

Website trưng bày kho mẫu thiết kế in áo kỹ thuật số DTG của **ITSME** (`80 Bà Triệu, TP. Huế`) — triển khai tĩnh tốc độ cao trên Cloudflare Pages (`https://itsme102.pages.dev`).

## Tính năng chính
- **48 danh mục tinh gọn** chia 4 nhóm (1 nguồn chuẩn duy nhất tại `src/data/styles.ts`).
- **Hàng "Có sẵn" thông minh**: tự ưu tiên danh mục có nhiều mẫu nhất lên đầu, luôn hiển thị gọn trên **1 hàng duy nhất** ở trạng thái mặc định kèm nút `+N mục / Ẩn bớt`.
- **Tìm kiếm thông minh không dấu + từ đồng nghĩa + từ khóa gợi ý nhanh** (đồng bộ trực tiếp từ Google Sheet `Data-Boc-Tham-ITSME` → Sheet `Từ khóa & Tiếp cận`).
- **Tối ưu chuyển đổi & SEO**: Thanh khuyến mãi đầu trang, thanh cam kết uy tín, lưu mẫu yêu thích (Wishlist) gửi nhiều mã qua Zalo 1 chạm, mẫu tin nhắn chốt đơn tự động, Open Graph, JSON-LD `ClothingStore` & `Product`, `sitemap.xml`, `robots.txt`.
- **Hệ thống Bốc Thăm Trúng Quà Thứ 6 hàng tuần** kết nối Google Sheets + Apps Script.
- **Tối ưu ảnh Cloudinary CDN (`f_auto,q_auto`)**: thời gian build < 5 giây kể cả khi kho mẫu lên tới hàng nghìn thiết kế.

## Lệnh phát triển
```bash
npm install
npm run dev          # Chạy local tại http://localhost:4321
npm run check:images # Kiểm tra toàn bộ link ảnh & danh mục
npm run build        # Kiểm tra ảnh và build production vào ./dist
```

Xem hướng dẫn vận hành & bàn giao tại thư mục gốc: `HUONG-DAN-SU-DUNG.md` và `BAN-GIAO-DU-AN.md`.
