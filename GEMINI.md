# ITSME Website Repo — Quy Tắc Tự Động Cho Gemini / Antigravity (`GEMINI.md`, kế thừa `../GEMINI.md`)

- **Điều hướng nhanh:** Đọc `CODE-MAP.md` đầu tiên khi sửa giao diện Website (`src/...`). Không đọc thư mục ảnh sản phẩm, `dist/`, `.astro/`, `node_modules/`, `yarn.lock`, `.env*`, hoặc `../Google-Apps-Script/backup_original/`.
- **Quy tắc bắt buộc cho Google Apps Script, Google Sheet & Google Drive:**
  1. Khi chỉ sửa giao diện web, Cloudflare hoặc Cloudinary mà không liên quan đến dữ liệu Sheet/Drive: bỏ qua, không quét hay đọc thư mục `../Google-Apps-Script/`.
  2. Khi cần sửa tính năng liên quan đến Google Sheet, Google Drive hoặc Apps Script: đọc file `../Google-Apps-Script/GAS_MAP.md` đầu tiên để xác định đúng file `.gs` (`00_config.gs` → `13_utils.gs`) và đúng hàm cần sửa; chỉ mở đúng file đó thay vì đọc toàn bộ thư mục.
  3. Không tự ý xóa các file `.gs` ở máy tính để tránh làm mất code trên Google khi đồng bộ.
  4. Mỗi khi thêm, sửa, xóa hàm hoặc thay đổi cột trong Google Sheet: phải tự động cập nhật lại file `../Google-Apps-Script/GAS_MAP.md`.
  5. Khi đẩy code lên Google Apps Script: chỉ cập nhật code (`clasp push`) hoặc cập nhật trên đúng Deployment ID hiện có (`node ../Upload-Tools/deploy-apps-script.mjs`), không tự tạo Deployment mới làm đổi đường link Web App đang gắn với website.
- **Triển khai live:** Build kiểm tra 1 lần (`npm.cmd run build:skip-checks 2>&1 | Select-Object -Last 25`) → commit & `git push origin main` → đồng bộ cấu hình live. Báo cáo tiếng Việt ngắn gọn 2–4 dòng cho chủ shop.
