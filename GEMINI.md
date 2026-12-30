# ITSME Website Repo — Quy Tắc Tự Động Cho Gemini / Antigravity (`GEMINI.md`, kế thừa `../GEMINI.md`)

- **All permissions already granted (owner decision 2026-12-30):** never ask or wait for approval to build, commit, push or deploy planned work. Ship it, one bare command per call, then report. Ask only for a password, link, key or sign-in.
- **Định tuyến 3 Hosting (chỉ đọc đúng 1 nơi, bỏ qua các khu vực khác):**
  + Giao diện Web / 2D-3D-AR / `/admin` & `/ql` UI (GitHub + Cloudflare Pages): đọc `CODE-MAP.md` + `FRONTEND-MAP.md` → chỉ mở đúng file trong `src/...` (bỏ qua `../Google-Apps-Script/`, `../Cloudflare-CDN/`, `../Upload-Tools/`). Sửa xong hàm/Tab trong file lớn nhớ chạy `node ../Upload-Tools/update-code-maps.mjs`.
  + Cloudflare Worker / R2 / Cloudinary Edge: chỉ mở `../Cloudflare-CDN/worker-gdrive-cache.js` & `wrangler.toml`.
  + Tool PC / đồng bộ 3 kho ảnh / backup: chỉ mở đúng file trong `../Upload-Tools/`.
- **Quy tắc bắt buộc cho Google Apps Script, Google Sheet & Google Drive:**
  1. Khi chỉ sửa giao diện web, Cloudflare hoặc Cloudinary mà không liên quan đến dữ liệu Sheet/Drive: bỏ qua, không quét hay đọc thư mục `../Google-Apps-Script/`.
  2. Khi cần sửa tính năng liên quan đến Google Sheet, Google Drive hoặc Apps Script: đọc file `../Google-Apps-Script/GAS_MAP.md` đầu tiên để xác định đúng file `.gs` (`00_config.gs` → `15_workcal_bundles.gs`) và đúng hàm cần sửa; chỉ mở đúng file đó thay vì đọc toàn bộ thư mục.
  3. Không tự ý xóa các file `.gs` ở máy tính để tránh làm mất code trên Google khi đồng bộ.
  4. Mỗi khi thêm, sửa, xóa hàm hoặc thay đổi cột trong Google Sheet: phải tự động cập nhật lại file `../Google-Apps-Script/GAS_MAP.md`.
  5. Khi đẩy code lên Google Apps Script: chỉ cập nhật code (`clasp push`) hoặc cập nhật trên đúng Deployment ID hiện có (`node ../Upload-Tools/deploy-apps-script.mjs`), không tự tạo Deployment mới làm đổi đường link Web App đang gắn với website.
- **Triển khai live:** Build kiểm tra 1 lần (`npm.cmd run build:skip-checks 2>&1 | Select-Object -Last 25`) → commit & `git push origin main` → đồng bộ cấu hình live. Báo cáo tiếng Việt ngắn gọn 2–4 dòng cho chủ shop.
