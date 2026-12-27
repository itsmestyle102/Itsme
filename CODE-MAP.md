# ITSME DTG Studio — CODE MAP (Đọc bản đồ này trước để nhảy thẳng đúng file & dòng)

> **Lưu ý đường dẫn:** Nếu đang mở AI ở thư mục `Website-Itsme/` thì đường dẫn bắt đầu bằng `Itsme/src/...`. Nếu đang mở trực tiếp trong `Itsme/` thì bắt đầu bằng `src/...`.
> **Stack (`Itsme/package.json`):** Chỉ cài `astro@^7`, `tailwindcss@^4.3`, `@tailwindcss/vite`, `tsx`, `typescript` (**KHÔNG** có Playwright/Puppeteer trong `node_modules` — không cần `ls node_modules`).

## 0. BẢNG ĐỊNH TUYẾN TRỌNG TÂM 3 HOSTING + PC TOOL (CHỐNG ĐỌC LAN MAN / TỐN TOKEN)

| Nhóm công việc cần sửa | Nơi lưu / Chạy code | **CHỈ ĐỌC ĐÚNG ĐỊA CHỈ NÀY** | **BỎ QUA HOÀN TOÀN (KHÔNG QUÉT)** |
| :--- | :--- | :--- | :--- |
| Giao diện Web, màu sắc, nút, chữ, 2D/3D/AR, giao diện `/admin` & `/ql` | **1. GitHub + Cloudflare Pages** (`itsme.style`) | Tra mục 1–2 bên dưới → mở đúng file trong `src/...` | `../Google-Apps-Script/`, `../Cloudflare-CDN/`, `../Upload-Tools/` |
| Proxy ảnh Drive/R2, tốc độ `/config`, API đẩy R2, Email Relay Edge | **2. Cloudflare Worker + R2 + Cloudinary** (`img.itsme.style`) | `../Cloudflare-CDN/worker-gdrive-cache.js` & `wrangler.toml` | `src/...`, `../Google-Apps-Script/`, `../Upload-Tools/` |
| Google Sheet (cột/tab), Bốc thăm, Khảo sát 230K, CRM, Đơn cọc, Drive, Email backend | **3. Google Apps Script + Sheet + Drive** | Đọc **`../Google-Apps-Script/GAS_MAP.md`** → mở đúng 1 file `.gs` (`00`→`13`) | `../Cloudflare-CDN/`, `../Upload-Tools/`, `src/...` *(trừ khi cần đồng bộ UI `/admin`)* |
| Tool upload ảnh PC, tách nền, đồng bộ 3 kho ảnh, script deploy | **Công cụ máy tính (Local PC)** | Mục Upload PC bên dưới → đúng file trong `../Upload-Tools/` | `src/...`, `../Google-Apps-Script/`, `../Cloudflare-CDN/` |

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
- `Itsme/src/components/HeaderBrand.astro` (6 KB) — **Logo Itsme động + slogan đổi màu mỗi 5 giây** ở góc trên bên trái Header, bấm vào ra trang chủ.
- `Itsme/src/components/SideArrow.astro` (180 dòng, 6 KB) — **Mũi tên mép trái** (luôn chỉ sang trái, nền trong suốt, mặc định cỡ mini 50% diện tích, bấm dấu cộng mới to) sang `/kho-hinh-in-2d` và quay về kho mẫu áo. Bật bằng prop `sideArrow="prints" | "shirts"` của `Layout.astro`; tự né các hộp nổi góc dưới trái.

### Thư viện sản phẩm, Trang chi tiết & Trang công cụ
- `Itsme/src/pages/index.astro` (1 KB) — Trang chủ (gọi `Layout` + `GalleryMasonry` + `CategoryFilters`).
- `Itsme/src/components/GalleryMasonry.astro` (1,459 dòng, 64 KB) — Lưới sản phẩm masonry, tìm kiếm, sắp xếp, ghim đầu trang.
- `Itsme/src/components/CategoryFilters.astro` (291 dòng, 10 KB) — Bộ lọc danh mục & style.
- `Itsme/src/pages/image/[title].astro` (724 dòng, 29 KB) — Trang chi tiết 1 mẫu áo (gọi `ShirtInteractiveStudio`, `SubPicGallery`, `ImageZoom`).
- `Itsme/src/components/SubPicGallery.astro` (9 KB) & `ImageZoom.astro` (10 KB) — Thư viện ảnh phụ & zoom ảnh.
- `Itsme/src/pages/bo-suu-tap.astro` (283 dòng, 13 KB) — Trang bộ sưu tập theo chủ đề.
- `Itsme/src/pages/kho-hinh-in-2d.astro` (560 dòng, 23 KB) — **Trang Kho hình in 2D**: chỉ hình in tách riêng (`prints.json` + hình tải ở `/admin` Mục 2B), KHÔNG hiện ảnh áo; thẻ đầu tiên là `StudioCard`. Tim ghim / lùi cuối dùng chung danh sách ô B32 với trang chủ (`src/utils/pins.ts`), mở thẳng 1 hình bằng `?print=PRINT-015`.
- `Itsme/src/pages/xem.astro` (371 dòng, 17 KB) — Trang xem nhanh theo mã / link ngắn.
- `Itsme/src/pages/ql.astro` (325 dòng, 13 KB) — Trang quầy `/ql` (gọi `SurveyManagerSection` + `CounterCrmInlineForm`).
- `Itsme/src/components/CounterCrmInlineForm.astro` (406 dòng, 23 KB) — Form CRM nhập khách mua hàng trực tiếp tại quầy.
- `Itsme/src/pages/admin.astro` & `admin1.astro` (0.1 KB) — Cổng Admin chính & phụ (cùng render `AdminDashboard.astro`).

### Xưởng hình in & Áo phôi 3D (mặc định ẨN, bật trong `/admin` → tab Kho 3 CDN → Mục 2B)
- `Itsme/src/pages/tu-thiet-ke.astro` (987 dòng, 44 KB) — Trang `/tu-thiet-ke` toàn màn hình: chọn phôi, màu vải, vùng in (trước, lưng, 2 tay, mũ hoodie), tối đa 8 hình dán tự do, lưu ảnh, gửi Zalo, nút quay lại + `ESC`.
- `Itsme/src/components/DetailPrintSwapDock.astro` (898 dòng, 38 KB) — Hộp Đổi hình in / Áo phôi (mở ra mặc định là áo phôi cùng màu áo trong ảnh) trong trang chi tiết áo & `/xem`.
- `Itsme/src/components/StudioCard.astro` — Thẻ "Tự chọn hình in ấn" `#gallery-custom-studio-card`, dùng chung cho trang chủ (`syncCustomStudioCard` trong `GalleryMasonry.astro`) và `/kho-hinh-in-2d`; chữ/ảnh/link do `updateStudioCard` trong `print-studio.ts`.
- `Itsme/src/components/StudioPin.astro` — Bản thu nhỏ `#itsme-studio-pin` của thẻ trên, ghim góc trên bên trái khi khách lướt qua thẻ (trang kho áo + `/kho-hinh-in-2d`). Hình áo vẽ sẵn dùng chung: `StudioTeeArt.astro`.
- `Itsme/src/components/AdminPrintStudioPanel.astro` (368 dòng) + `Itsme/src/utils/admin-print-studio.ts` (492 dòng, 24 KB) — Mục 2B của `/admin` & `/admin1`.
- `Itsme/src/utils/garment-3d-studio.ts` (1368 dòng, 55 KB) — Bộ máy áo 3D (Three.js): đọc mẫu áo từ dòng `244`, shader chiếu hình in lên mọi mảnh vải từ dòng `357`, class `ItsmeGarment3DStudio` từ dòng `465`.
- `Itsme/src/utils/garment-models.ts` — 32 mẫu phôi 3D (6 phôi gốc + 26 mẫu mở rộng: áo thun, hoodie, sweater, áo khoác, sơ mi, polo, ba lỗ, váy, túi tote): file, tác giả & giấy phép CC, vị trí ngực / lưng / đường may tay. File `.glb` + `CREDITS.md` nằm ở `Itsme/src/assets/garments/`.
- `Itsme/src/utils/blank-order.ts` (thứ tự & ghim áo phôi, dùng chung 2D / 3D / admin) + `blank-arrange.ts` (nút "Sắp xếp phôi (Admin)" ngay trên danh sách, tự lưu bằng `adminSaveCustomPrintStudio`).
- `Itsme/src/utils/print-fabric-blender.ts` (1,537 dòng, 60 KB) — Hòa hình in vào vải 2D, làm sạch hình in cũ, vẽ áo phôi 2D.
- `Itsme/src/utils/print-studio.ts` (đọc cấu hình live, xem thử Admin, link quay lại), `print-library.ts` (kho hình in dùng chung), `prints.ts` (gộp `prints.json` + chỉnh sửa Admin), `print-swap-bridge.ts` (nối `ShirtInteractiveStudio` với hộp đổi hình), `print-code.mjs` (đọc mã `C1`, `51-C1`), `styles/print-studio.css`, `components/BlankGarmentIcons.astro`.
- **Tìm kiếm & thói quen khách:** `Itsme/src/utils/smart-search.ts` (bộ tìm kiếm chung cho kho áo, hình in 2D, xưởng 3D; hiểu tên phong cách trong `data/styles.ts`), `style-suggest.ts` (hộp gợi ý phong cách dưới ô tìm), `track.ts` (gửi `search`, `style_pick`, `print_view`, `print_try`, `studio_pick`). `Code.gs`: `statsCounterHits_` (7041) + `saveTrackEvents_` (7201, gồm hàng chờ khi Sheet bận) cộng vào Sheet 14, `buildAnalyticsSummary_` (7270); Admin: khối `an-areas` ở Tab 3C.
- Dữ liệu: `Itsme/src/data/prints.json`; mặc định `DEFAULT_CUSTOM_PRINT_STUDIO_CONFIG` trong `site.ts` (dòng `748`).
- PC: `Upload-Tools/lib/print-graphics.mjs` — phân loại ảnh chính / ảnh phụ `P` / ảnh in `C`.

### Cấu hình, Logic & Tiện ích (`Itsme/src/config/`, `data/`, `utils/`)
- `Itsme/src/config/site.ts` (33 KB) — Cấu hình trung tâm website (URL webhook Apps Script, R2 CDN, email `itsmestyle102@gmail.com`, Zalo, địa chỉ).
- `Itsme/src/data/styles.ts` (19 KB) — Danh sách style / danh mục sản phẩm.
- `Itsme/src/utils/readable-copy.ts` (9 KB) — **Chuẩn hóa xuống dòng tiếng Việt** (`formatReadableCopyHtml`, `formatVietnameseInlineHtml`, `protectVietnamesePhrasesHtml`).
- `Itsme/src/utils/shirt-recolor-engine.ts` (36 KB) — Engine đổi màu vải áo trên Canvas (CHỈ GitHub + Cloudflare).
- `Itsme/src/utils/cdn-failover.ts` (28 KB) & `cdn-health.ts` (4 KB) — Tự chuyển nguồn ảnh 3 nền tảng (R2 / Cloudinary / Drive).
- `Itsme/src/utils/survey-schedule.ts` (14 KB) — Lịch bật/tắt chiến dịch khảo sát.
- `Itsme/src/utils/birthday.ts` & `birthday-alert.ts` — So ngày sinh khách với hôm nay + thông báo sinh nhật góc dưới trái (`/ql`, `/admin`). Thẻ xanh nhấp nháy: `.svm-bday-card` trong `SurveyManagerSection.astro`.
- `Itsme/src/utils/qr-print.ts` (21 KB), `email-media.ts` (11 KB), `url.ts` (12 KB), `seo-keywords.ts` (5 KB), `categories.ts`, `slug.ts`, `sort.ts`, `sub-pics.mjs`.

### Cloudflare Worker & Công cụ Upload PC
- `Cloudflare-CDN/worker-gdrive-cache.js` (19 KB) & `wrangler.toml` — Cloudflare Worker proxy Drive/Edge API.
- `Upload-Tools/sync-storage-providers.mjs` (34 KB) — Đồng bộ 3 kho ảnh & `--publish-edge-config` lên Cloudflare R2.
- `Upload-Tools/deploy-apps-script.mjs` — Tự kiểm tra cú pháp `Google-Apps-Script/Code.gs`, đẩy qua `clasp` (`Google-Apps-Script/.clasp.json` + `clasp-deploy.json`), cập nhật đúng URL Web App cũ và tự test API sống (`--check-only`, `--test-only`, `--pull-check`).
- `Upload-Tools/upload-and-publish.mjs` (65 KB), `sync-folders.mjs` (7 KB), `process-images.py` (14 KB), `app/ItsmeManager.cs` (48 KB).

---

## 2. SÁU FILE LỚN (> 100 KB — ĐỌC THEO VÙNG <= 350 DÒNG/LẦN, TRA ĐÚNG DÒNG BÊN DƯỚI)

### A. `Itsme/src/layouts/Layout.astro` (~2,511 dòng, 117 KB)
- `1–197`: Frontmatter, SEO/JSON-LD, `<html data-tone="sunny">`.
- `198–352`: Inline `<script>` khởi tạo theme/tone sớm chống nháy sáng (chỉnh logic màu giao diện ở đây + `global.css`).
- `353–543`: `<style is:global>` (keyframes Zalo/ticker, layout CSS chung).
- `552–709`: `#itsme-announcement-bar` (Flash Sale bar) + `<header>` + `HeaderCategoryNav` + nút Theme.
- `716–839`: `<footer>` `#itsme-site-footer` (email `itsmestyle102@gmail.com`, Zalo, địa chỉ — giữ hiển thị mọi màn hình).
- `972–1087`: `#itsme-promo-toast` (Flash Sale toast nổi) + `#itsme-trust-ticker` (dòng thông báo tin cậy).
- `1090–2511`: `<script>` xử lý live Edge Config, Flash Sale countdown, promo toast auto-tuck trên mobile, tracking, đổi theme/ngôn ngữ.

### B. `Itsme/src/components/AdminDashboard.astro` (~10,860 dòng, 629 KB) — Dùng chung cho `/admin` & `/admin1`
- `84–219`: Màn hình khóa mật khẩu (`#admin-login-screen`).
- `220–677`: Khung Dashboard + **Tab 1: Tổng quan**.
- `678–885`: **Tab 1A** (Khảo sát 230K & check-in) + **Tab 1B** (Ghim & Lùi cuối: 2 nút chọn trang `data-pin-page` = Trang chủ | Kho hình in 2D, vẽ bởi `renderPinPage`).
- `886–1315`: **Tab 1C** (Công tắc 3 kho ảnh R2/Cloudinary/Drive + Studio 3D/AR & Màu vải). Mục 2B "Xưởng hình in & Áo phôi 3D" nằm ở file riêng `AdminPrintStudioPanel.astro` + `utils/admin-print-studio.ts`.
- `1316–1528`: **Tab 1D** (Upload nhanh từ web lên Drive).
- `1529–2149`: **Tab 2** (Quay số Lucky Draw, khóa `allowWinPublished`, bảng mẫu Email khách).
- `2150–2754`: **Tab 3** (Marketing, SEO 3 tầng, từ đồng nghĩa) + **Tab 3B** (Link nổi Affiliate/KOL/Shopee/TikTok).
- `2755–3026`: **Tab 3C** (Thống kê thông minh, AI Marketing Coach, UTM Builder).
- `3027–3261`: **Tab 4** (Khách hàng & Archive) + **Tab 5** (Lịch sử quay số & Danh sách trúng thưởng).
- `3262–3919`: **Tab 6** (Change-Pic, thay ảnh trên web, sửa style hàng loạt) + **Tab 7** (Sổ tay chủ shop).
- `3920–4213`: Modals (Re-auth an toàn, Thêm/Sửa khách) + `<style>`.
- `4214–10860`: `<script>` (`4719` Login, `4752` Render, `4892` Quick Upload, `5456` Pinned, `5763` 3-CDN/Studio, `5831` Health Check, `6326` Recolor History, `7848` Promo Links, `8250` Analytics/UTM, `8653` SEO, `8900` Customers, `9730` Save Handlers, `10089` Web Replace Image, `10384` Sub-Pics, `10572` Batch Style, `10737` Customer Modal).

### C. `Itsme/src/components/SurveyManagerSection.astro` (~6,300 dòng, 303 KB)
- `30–119`: Giao diện quầy `/ql` mặc định (bảo mật thông tin khách).
- `120–387`: Khung cửa sổ Quản trị & Thống kê toàn màn hình (inline trên `/admin`, portal ra `document.body` trên `/ql`).
- `388–530`: **Subtab 1** (Check-in quầy 1 chạm & bộ lọc).
- `531–1232`: **Subtab 2** (Trình sửa chiến dịch & câu hỏi khảo sát 2 chiều).
- `1233–1506`: **Subtab 3** (Lịch sử chiến dịch), **Subtab 4** (Nguồn tracking & sinh nhật), **Subtab 5** (Link & QR).
- `1630–6300`: `<script>` (`1738` open/close Management Modal, `2727` Dòng quà + nút xác nhận từng món / tất cả, `3204` Thẻ khách, `4142` Dynamic Questions Editor, `5266` Phase 4 Inline Counter CRM & Auto-Save).

### D. `Itsme/src/components/ShirtInteractiveStudio.astro` (~2,687 dòng, 123 KB)
- `19–166`: Thanh chọn màu vải & nút mở Studio + nút Đổi hình in (`#studio-open-print-swap-btn`).
- `167–264`: Bộ 3 bút chỉnh tay / Blur / Giữ hình in.
- `265–364`: Thanh lưu/khôi phục màu vĩnh viễn (Admin) + gọi `<DetailPrintSwapDock />`.
- `365–634`: Modal 3D Catwalk + Live Camera AR.
- `635–2687`: `<script>` (`1258` Brush/Blur Studio, `1512` Admin Recolor Save, `1628` cầu nối `printSwapBridge` với hộp Đổi hình in, `1916` Three.js 3D Runway, `2398` MediaPipe Camera AR).

### E. `../Google-Apps-Script/` (Đã tách thành 14 file `.gs` nhỏ gọn `< 87 KB` — Đọc `../Google-Apps-Script/GAS_MAP.md` đầu tiên!)
- **Khi chỉ sửa giao diện Web / Cloudflare / Cloudinary (không đụng Sheet/Drive):** BỎ QUA hoàn toàn thư mục `../Google-Apps-Script/`.
- **Khi cần sửa Sheet / Drive / Apps Script:** Đọc **`../Google-Apps-Script/GAS_MAP.md`** đầu tiên để nhảy thẳng vào đúng 1 trong 14 file (`00_config.gs` → `13_utils.gs`) và đúng hàm (tuyệt đối không đọc `backup_original/`). Sửa hàm hoặc cột Sheet xong phải cập nhật lại `GAS_MAP.md`, đồng bộ qua `node ../Upload-Tools/deploy-apps-script.mjs` (giữ nguyên Deployment ID & URL Web App).

### F. `Itsme/src/data/gallery.json` (6,464 dòng, 196 KB)
- Dữ liệu danh sách sản phẩm JSON. Tra cứu nhanh bằng 1 dòng `node -e` hoặc `Grep` (`head_limit<=30`), hoặc đọc từng đoạn `<= 120` dòng.

---

## 3. THƯ MỤC / FILE RÁC & BÍ MẬT BỊ KHÓA (KHÔNG ĐỌC / KHÔNG QUÉT)
- Ảnh gốc/tạm: `Image-upload/`, `Change-pic/`, `Sub-Pic/`, `Sub-Pic-Change-pic/`, `Processed-WebP-Temp/`, `Add-Link-pic-video/`
- Build/Thư viện/Cache: `Itsme/dist/`, `Itsme/.astro/`, `Itsme/node_modules/`, `Itsme/yarn.lock`, `Upload-Tools/upload-manifest.json`, `Upload-Tools/sheet-seo-cache.json`, `Upload-Tools/__pycache__/`, `ITSME-Manager.exe`
- Bí mật: `Upload-Tools/cloudinary.env`, `Upload-Tools/storage.env`, `Upload-Tools/pc-bridge.dat`
- *(Ảnh chụp màn hình để debug giao diện ở ngoài thư mục ảnh sản phẩm hoặc thư mục tạm luôn được phép đọc bình thường.)*
