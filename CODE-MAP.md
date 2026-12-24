# ITSME DTG Studio — CODE MAP (Đọc bản đồ này trước để nhảy thẳng đúng file & dòng)

> **Lưu ý đường dẫn:** Nếu đang mở AI ở thư mục `Website-Itsme/` thì đường dẫn bắt đầu bằng `Itsme/src/...`. Nếu đang mở trực tiếp trong `Itsme/` thì bắt đầu bằng `src/...`.
> **Stack (`Itsme/package.json`):** Chỉ cài `astro@^7`, `tailwindcss@^4.3`, `@tailwindcss/vite`, `tsx`, `typescript` (**KHÔNG** có Playwright/Puppeteer trong `node_modules` — không cần `ls node_modules`).

---

## 1. FILE CODE NHỎ & VỪA (< 100 KB — ĐỌC THOẢI MÁI TOÀN BỘ FILE KHI CẦN RÀ SOÁT KẾ HOẠCH)

### Giao diện, Màu sắc, Theme, Nút bấm & Thanh nổi (Floating Docks)
- `Itsme/src/styles/global.css` (243 dòng, 7 KB) — **Màu giao diện (`data-tone`), CSS variables `--paper`, `--ink`, `--accent`, `--rule`, button & utility classes** (các bảng màu `data-tone` tập trung quanh dòng 60–150).
- `Itsme/src/components/ThemeDots.astro` (77 dòng, 3 KB) — **Bảng/nút tròn chọn màu giao diện `#itsme-tone-dots`**.
- `Itsme/src/components/ThemeToggle.astro` (45 dòng, 2 KB) — Nút chuyển chế độ Sáng/Tối `#theme-toggle`.
- `Itsme/src/components/AmbientWaves.astro` (284 dòng, 8 KB) — Hiệu ứng sóng nền động SVG (`#itsmeWaveGradA/B`) ăn theo màu giao diện.
- `Itsme/src/components/FloatingPromoDock.astro` (491 dòng, 17 KB) — Thanh nổi Affiliate / KOL / Shopee / TikTok bên cạnh màn hình.
- `Itsme/src/components/LuckyDraw.astro` (1,506 dòng, 66 KB) — Nút nổi + Modal Quay số trúng thưởng & tra cứu mã.
- `Itsme/src/components/SurveyPopup.astro` (1,349 dòng, 55 KB) — Nút nổi `#itsme-survey-dock` + Popup Khảo sát khách hàng `#itsme-survey-modal`.
- `Itsme/src/components/HeaderCategoryNav.astro` (335 dòng, 12 KB) — Thanh menu danh mục trên Header.

### Thư viện sản phẩm, Trang chi tiết & Trang công cụ
- `Itsme/src/pages/index.astro` (1 KB) — Trang chủ (gọi `Layout` + `GalleryMasonry` + `CategoryFilters`).
- `Itsme/src/components/GalleryMasonry.astro` (1,341 dòng, 56 KB) — Lưới sản phẩm masonry, tìm kiếm, sắp xếp, ghim đầu trang.
- `Itsme/src/components/CategoryFilters.astro` (291 dòng, 10 KB) — Bộ lọc danh mục & style.
- `Itsme/src/pages/image/[title].astro` (722 dòng, 28 KB) — Trang chi tiết 1 mẫu áo (gọi `ShirtInteractiveStudio`, `SubPicGallery`, `ImageZoom`).
- `Itsme/src/components/SubPicGallery.astro` (9 KB) & `ImageZoom.astro` (10 KB) — Thư viện ảnh phụ & zoom ảnh.
- `Itsme/src/pages/bo-suu-tap.astro` (283 dòng, 13 KB) — Trang bộ sưu tập theo chủ đề.
- `Itsme/src/pages/xem.astro` (368 dòng, 16 KB) — Trang xem nhanh theo mã / link ngắn.
- `Itsme/src/pages/ql.astro` (325 dòng, 13 KB) — Trang quầy `/ql` (gọi `SurveyManagerSection` + `CounterCrmInlineForm`).
- `Itsme/src/components/CounterCrmInlineForm.astro` (406 dòng, 23 KB) — Form CRM nhập khách mua hàng trực tiếp tại quầy.
- `Itsme/src/pages/admin.astro` & `admin1.astro` (0.1 KB) — Cổng Admin chính & phụ (cùng render `AdminDashboard.astro`).

### Cấu hình, Logic & Tiện ích (`Itsme/src/config/`, `data/`, `utils/`)
- `Itsme/src/config/site.ts` (26 KB) — Cấu hình trung tâm website (URL webhook Apps Script, R2 CDN, email `itsmestyle102@gmail.com`, Zalo, địa chỉ).
- `Itsme/src/data/styles.ts` (19 KB) — Danh sách style / danh mục sản phẩm.
- `Itsme/src/utils/readable-copy.ts` (9 KB) — **Chuẩn hóa xuống dòng tiếng Việt** (`formatReadableCopyHtml`, `formatVietnameseInlineHtml`, `protectVietnamesePhrasesHtml`).
- `Itsme/src/utils/shirt-recolor-engine.ts` (36 KB) — Engine đổi màu vải áo trên Canvas (CHỈ GitHub + Cloudflare).
- `Itsme/src/utils/cdn-failover.ts` (28 KB) & `cdn-health.ts` (4 KB) — Tự chuyển nguồn ảnh 3 nền tảng (R2 / Cloudinary / Drive).
- `Itsme/src/utils/survey-schedule.ts` (14 KB) — Lịch bật/tắt chiến dịch khảo sát.
- `Itsme/src/utils/birthday.ts` & `birthday-alert.ts` — So ngày sinh khách với hôm nay + thông báo sinh nhật góc dưới trái (`/ql`, `/admin`). Thẻ xanh nhấp nháy: `.svm-bday-card` trong `SurveyManagerSection.astro`.
- `Itsme/src/utils/qr-print.ts` (21 KB), `email-media.ts` (11 KB), `url.ts` (12 KB), `seo-keywords.ts` (5 KB), `categories.ts`, `slug.ts`, `sort.ts`, `sub-pics.mjs`.

### Cloudflare Worker & Công cụ Upload PC
- `Cloudflare-CDN/worker-gdrive-cache.js` (19 KB) & `wrangler.toml` — Cloudflare Worker proxy Drive/Edge API.
- `Upload-Tools/sync-storage-providers.mjs` (29 KB) — Đồng bộ 3 kho ảnh & `--publish-edge-config` lên Cloudflare R2.
- `Upload-Tools/upload-and-publish.mjs` (50 KB), `sync-folders.mjs` (7 KB), `process-images.py` (13 KB), `app/ItsmeManager.cs` (48 KB).

---

## 2. SÁU FILE LỚN (> 100 KB — ĐỌC THEO VÙNG <= 350 DÒNG/LẦN, TRA ĐÚNG DÒNG BÊN DƯỚI)

### A. `Itsme/src/layouts/Layout.astro` (~2,532 dòng, 115 KB)
- `1–196`: Frontmatter, SEO/JSON-LD, `<html data-tone="sunny">`.
- `197–351`: Inline `<script>` khởi tạo theme/tone sớm chống nháy sáng (chỉnh logic màu giao diện ở đây + `global.css`).
- `352–561`: `<style is:global>` (keyframes Zalo/ticker, layout CSS chung).
- `570–727`: `#itsme-announcement-bar` (Flash Sale bar) + `<header>` + `HeaderCategoryNav` + nút Theme.
- `734–857`: `<footer>` `#itsme-site-footer` (email `itsmestyle102@gmail.com`, Zalo, địa chỉ — giữ hiển thị mọi màn hình).
- `990–1105`: `#itsme-promo-toast` (Flash Sale toast nổi) + `#itsme-trust-ticker` (dòng thông báo tin cậy).
- `1108–2532`: `<script>` xử lý live Edge Config, Flash Sale countdown, promo toast auto-tuck trên mobile, tracking, đổi theme/ngôn ngữ.

### B. `Itsme/src/components/AdminDashboard.astro` (~10,835 dòng, 612 KB) — Dùng chung cho `/admin` & `/admin1`
- `83–218`: Màn hình khóa mật khẩu (`#admin-login-screen`).
- `219–676`: Khung Dashboard + **Tab 1: Tổng quan**.
- `677–884`: **Tab 1A** (Khảo sát 230K & check-in) + **Tab 1B** (Ghim mẫu đầu trang & Tim Admin).
- `885–1311`: **Tab 1C** (Công tắc 3 kho ảnh R2/Cloudinary/Drive + Studio 3D/AR & Màu vải).
- `1312–1524`: **Tab 1D** (Upload nhanh từ web lên Drive).
- `1525–2145`: **Tab 2** (Quay số Lucky Draw, khóa `allowWinPublished`, bảng mẫu Email khách).
- `2146–2750`: **Tab 3** (Marketing, SEO 3 tầng, từ đồng nghĩa) + **Tab 3B** (Link nổi Affiliate/KOL/Shopee/TikTok).
- `2751–3022`: **Tab 3C** (Thống kê thông minh, AI Marketing Coach, UTM Builder).
- `3023–3257`: **Tab 4** (Khách hàng & Archive) + **Tab 5** (Lịch sử quay số & Danh sách trúng thưởng).
- `3258–3915`: **Tab 6** (Change-Pic, thay ảnh trên web, sửa style hàng loạt) + **Tab 7** (Sổ tay chủ shop).
- `3916–4209`: Modals (Re-auth an toàn, Thêm/Sửa khách) + `<style>`.
- `4210–10835`: `<script>` (`4712` Login, `4745` Render, `4884` Quick Upload, `5448` Pinned, `5755` 3-CDN/Studio, `5823` Health Check, `6302` Recolor History, `7823` Promo Links, `8225` Analytics/UTM, `8628` SEO, `8875` Customers, `9705` Save Handlers, `10064` Web Replace Image, `10359` Sub-Pics, `10547` Batch Style, `10712` Customer Modal).

### C. `Itsme/src/components/SurveyManagerSection.astro` (~6,300 dòng, 303 KB)
- `30–119`: Giao diện quầy `/ql` mặc định (bảo mật thông tin khách).
- `120–387`: Khung cửa sổ Quản trị & Thống kê toàn màn hình (inline trên `/admin`, portal ra `document.body` trên `/ql`).
- `388–530`: **Subtab 1** (Check-in quầy 1 chạm & bộ lọc).
- `531–1232`: **Subtab 2** (Trình sửa chiến dịch & câu hỏi khảo sát 2 chiều).
- `1233–1506`: **Subtab 3** (Lịch sử chiến dịch), **Subtab 4** (Nguồn tracking & sinh nhật), **Subtab 5** (Link & QR).
- `1630–6300`: `<script>` (`1738` open/close Management Modal, `2727` Dòng quà + nút xác nhận từng món / tất cả, `3204` Thẻ khách, `4142` Dynamic Questions Editor, `5266` Phase 4 Inline Counter CRM & Auto-Save).

### D. `Itsme/src/components/ShirtInteractiveStudio.astro` (~2,603 dòng, 116 KB)
- `16–148`: Thanh chọn màu vải & nút mở Studio.
- `149–246`: Bộ 3 bút chỉnh tay / Blur / Giữ hình in.
- `247–344`: Thanh lưu/khôi phục màu vĩnh viễn (Admin).
- `345–614`: Modal 3D Catwalk + Live Camera AR.
- `615–2603`: `<script>` (`1213` Brush/Blur Studio, `1466` Admin Recolor Save, `1829` Three.js 3D Runway, `2313` MediaPipe Camera AR).

### E. `Google-Apps-Script/Code.gs` (~14,438 dòng, 639 KB) — Backend Google Sheets
- `1–618`: Hằng số, tên các Sheet, cấu hình mặc định.
- `619–1045`: Menu Google Sheets (`onOpen`) & hàm khởi tạo/nâng cấp hệ thống.
- `1046–1485`: **`doGet(e)` (`1050`) & `doPost(e)` (`1082`)** — bảng điều hướng mọi API!
- `1486–2543`: Xác thực Admin (`1537`) & Admin API handlers (`1634`).
- `2544–3132`: Cầu nối PC Change-Pic (`2544`), Đăng ký khách + mã (`2699`), Quay số hàng tuần (`2915`).
- `3133–3905`: Đọc cấu hình công khai (`3133`), Tự tách file chống nặng (`3558`), Quét khách đa file (`3632`).
- `3906–4836`: Gửi Email mã dự thưởng, sinh nhật, trúng thưởng, test email.
- `4837–6550`: Khởi tạo Sheet, Quick Upload Drive (`5196`), Replace Image (`5402`), Recolor (`5738`), Categories (`6018`).
- `6551–7527`: Promo/KOL Links (`6612`), Flash Sale (`6834`), Web Copy (`6884`), Analytics Tracking (`7011`).
- `7528–8363`: Ghim đầu trang (`8008`), 5 folder Drive, Sub-Pic (`7590–7900`), nút menu Sheet (`7906`).
- `8364–9181`: Đẩy Cloudflare R2 Edge Config (`8487`), Lưu Storage (`8585`), Health Check 3 CDN (`8624`), Studio Config (`9088`).
- `9182–9496`: Hàm tiện ích chung.
- `9497–13677`: Toàn bộ hệ thống **Khảo sát 230K**, đa chiến dịch, `/ql`, `handleSurveySubmission_` (`12399`), claim quà từng món / tất cả (`12913`), chốt quà theo khách (`10424`), lưu cấu hình khảo sát (`13550`).
- `13678–14438`: Giai đoạn 4 — CRM khách tại quầy, quà tặng tay nhiều lần & Auto-Save.

### F. `Itsme/src/data/gallery.json` (6,464 dòng, 196 KB)
- Dữ liệu danh sách sản phẩm JSON. Tra cứu nhanh bằng 1 dòng `node -e` hoặc `Grep` (`head_limit<=30`), hoặc đọc từng đoạn `<= 120` dòng.

---

## 3. THƯ MỤC / FILE RÁC & BÍ MẬT BỊ KHÓA (KHÔNG ĐỌC / KHÔNG QUÉT)
- Ảnh gốc/tạm: `Image-upload/`, `Change-pic/`, `Sub-Pic/`, `Sub-Pic-Change-pic/`, `Processed-WebP-Temp/`, `Add-Link-pic-video/`
- Build/Thư viện/Cache: `Itsme/dist/`, `Itsme/.astro/`, `Itsme/node_modules/`, `Itsme/yarn.lock`, `Upload-Tools/upload-manifest.json`, `Upload-Tools/sheet-seo-cache.json`, `Upload-Tools/__pycache__/`, `ITSME-Manager.exe`
- Bí mật: `Upload-Tools/cloudinary.env`, `Upload-Tools/storage.env`, `Upload-Tools/pc-bridge.dat`
- *(Ảnh chụp màn hình để debug giao diện ở ngoài thư mục ảnh sản phẩm hoặc thư mục tạm luôn được phép đọc bình thường.)*
