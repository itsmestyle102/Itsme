# ITSME DTG Studio — CODE MAP (Bản trong `Itsme/` — đường dẫn tính từ `Itsme/`)

> **Lưu ý đường dẫn (`cwd = Itsme/`):** Mọi file web bắt đầu bằng **`src/...`** (KHÔNG thêm `Itsme/` ở đầu!). Các thư mục ngang hàng ở ngoài dùng `../Google-Apps-Script/...`, `../Cloudflare-CDN/...`, `../Upload-Tools/...`.
> **Stack (`package.json`):** Chỉ cài `astro@^7`, `tailwindcss@^4.3`, `@tailwindcss/vite`, `tsx`, `typescript` (**KHÔNG** có Playwright, Puppeteer hay `@cloudflare/workers-types` trong `node_modules` — không `ls node_modules`).

## 0. BẢNG ĐỊNH TUYẾN TRỌNG TÂM 3 HOSTING + PC TOOL (CHỐNG ĐỌC LAN MAN / TỐN TOKEN)

| Nhóm công việc cần sửa / rà soát | Nơi lưu / Chạy code | **CHỈ ĐỌC ĐÚNG ĐỊA CHỈ NÀY** | **BỎ QUA HOÀN TOÀN (KHÔNG QUÉT)** |
| :--- | :--- | :--- | :--- |
| Giao diện Web, màu sắc, nút, chữ, 2D/3D/AR, UI `/admin` & `/ql`, Pages Functions | **1. GitHub + Cloudflare Pages** (`itsme.style`) | File nhỏ: Mục 1 bên dưới.<br>File lớn (>100 KB): tra **`FRONTEND-MAP.md`** để lấy đúng dòng hàm/Tab rồi `Read` (`limit<=350`) | `../Google-Apps-Script/`, `../Cloudflare-CDN/`, `../Upload-Tools/` |
| Proxy ảnh Drive/R2, tốc độ `/config`, API đẩy R2, Email Relay Edge | **2. Cloudflare Worker + R2 + Cloudinary** (`img.itsme.style`) | `../Cloudflare-CDN/worker-gdrive-cache.js` (454 dòng, 19 KB) & `../Cloudflare-CDN/wrangler.toml` | `src/...`, `../Google-Apps-Script/`, `../Upload-Tools/` |
| Google Sheet (17 tab `00`→`16`), Bốc thăm, Khảo sát 230K, CRM, Đơn cọc, Drive, Email backend | **3. Google Apps Script + Sheet + Drive** (18 file `.gs`, **không còn `Code.gs`**) | Đọc **`../Google-Apps-Script/GAS_MAP.md` dòng `1–188`** (toàn cảnh 18 file + `doPost` + 20 Sheet) → `Grep` tên hàm trong `GAS_MAP.md` → mở **đúng 1 file `.gs`** | `../Cloudflare-CDN/`, `../Upload-Tools/`, `../Google-Apps-Script/backup_original/`, `src/...` *(trừ khi đồng bộ UI)* |
| Lịch làm việc, xếp ca, chấm công, nhân sự (Google Sheet File 1 & File 2) | **4. Google Apps Script `Work-Calendar`** (dự án riêng, 18 file `.gs`) | Đọc `../../Work-Calendar/CLAUDE.md` → `Grep` tên hàm trong **`../../Work-Calendar/WORKCAL_MAP.md`** → mở **đúng 1 file** trong `../../Work-Calendar/File2-Apps-Script/` | Mọi thư mục khác; 2 thư mục `Work-Calendar` bị khóa ở Mục 4 |
| Tool upload ảnh PC, tách nền, đồng bộ 3 kho ảnh, script deploy & bản đồ code | **Công cụ máy tính (Local PC)** | Mục Upload PC bên dưới → đúng file trong `../Upload-Tools/` | `src/...`, `../Google-Apps-Script/`, `../Cloudflare-CDN/` |

> **Cập nhật bản đồ tự động (0 lệch dòng):** Sau khi thêm/sửa hàm hoặc Tab trong 4 file `.astro` lớn, chạy `node ../Upload-Tools/update-code-maps.mjs` (0.5 giây) để làm mới `FRONTEND-MAP.md`.

---

## 1. FILE CODE NHỎ & VỪA (< 100 KB — ĐỌC TRỌN VẸN KHI CẦN)

### Giao diện, Màu sắc, Theme, Nút bấm & Thanh nổi (Floating Docks)
- `src/styles/global.css` (766 dòng, 25.1 KB) — Màu giao diện (`data-tone`), CSS variables `--paper`, `--ink`, `--accent`, `--rule`, khung `.adm-box` / `.adm-sub`, thanh tiêu đề `.adm-sec-bar` / `.adm-bar-*` cho `/admin` & `/ql` (nguyên tắc bắt buộc: `ADMIN-UI-RULES.md`).
- `src/components/ThemeDots.astro` (162 dòng, 5.2 KB) — Bảng nút tròn chọn màu giao diện `#itsme-tone-dots`.
- `src/components/ThemeToggle.astro` (42 dòng, 1.9 KB) — Nút chuyển Sáng/Tối `#theme-toggle`.
- `src/components/AmbientWaves.astro` (330 dòng, 10.3 KB) — Hiệu ứng sóng nền động SVG ăn theo màu giao diện.
- `src/components/FloatingPromoDock.astro` (443 dòng, 17 KB) — Thanh nổi Affiliate / KOL / Shopee / TikTok bên cạnh màn hình.
- `functions/go/[id].ts` — `/go/<mã thẻ>`: đếm bấm khung nổi vào D1 rồi chuyển sang Shopee/TikTok (đích chỉ lấy từ cấu hình công khai).
- `src/utils/shop-links.ts` — Nút Shopee/TikTok Shop theo mẫu + mã giảm KOL ở trang chi tiết (đọc `config/shop-links.json` trên R2; máy chủ: `21_shop_links.gs`, Sheet 25).
- `functions/r/[[path]].ts`, `functions/api/kol-perk.ts`, `functions/api/kol-sync.ts` — link KOL `/r/<mã>[/<mã áo>]` (đếm vào D1, đặt cookie `itsme_kol`, chỉ chuyển trong tên miền), ưu đãi công khai, nhận danh sách KOL từ Google và trả số click (khóa `X-ITSME-Key`).
- `src/components/KolWelcomeBar.astro`, `src/utils/zalo-message.ts` — thanh ưu đãi KOL thay chỗ thanh thông báo; `withKolTag()` cho mọi tin Zalo soạn sẵn.
- `src/components/LuckyDraw.astro` (1,389 dòng, 66.3 KB) — Nút nổi + Modal Quay số trúng thưởng & tra cứu mã dự thưởng.
- `src/components/SurveyPopup.astro` (1,248 dòng, 55.9 KB) — Nút nổi `#itsme-survey-dock` + Popup Khảo sát `#itsme-survey-modal`.
- `src/components/HeaderCategoryNav.astro` (313 dòng, 12.3 KB) — Thanh menu danh mục trên Header.
- `src/components/HeaderBrand.astro` (184 dòng, 8.2 KB) — Logo Itsme động + slogan đổi màu mỗi 5 giây góc trên trái Header.
- `src/components/SideArrow.astro` (208 dòng, 7 KB) — Mũi tên mép trái sang `/kho-hinh-in-2d` và quay về kho mẫu áo (`sideArrow="prints" | "shirts"`).
- `src/components/WorkCalendarFooterDock.astro` — Thanh nút dưới footer góc dưới bên trái (`QL xếp lịch làm việc` ở `/admin`, `/admin1`; `Đăng ký & Xem lịch làm việc` + `Danh sách nhân sự` ở `/ql`) mở cửa sổ mới toàn màn hình để làm việc song song.

### Thư viện sản phẩm, Trang chi tiết, SEO & Quản trị Quầy / Đơn cọc
- `src/pages/index.astro` (33 dòng, 1.1 KB) — Trang chủ (`Layout` + `GalleryMasonry` + `CategoryFilters`).
- `src/pages/category/[category].astro` (146 dòng, 5.1 KB) — Trang danh mục mẫu áo theo từng chủ đề menu.
- `src/components/GalleryMasonry.astro` (1,113 dòng, 53.1 KB) — Lưới sản phẩm masonry, tìm kiếm, sắp xếp, ghim đầu trang, nền thẻ đổi 12 màu êm.
- `src/components/CategoryFilters.astro` (266 dòng, 10.2 KB) — Bộ lọc danh mục & style.
- `src/pages/image/[title].astro` (654 dòng, 28 KB) — Trang chi tiết 1 mẫu áo (`ShirtInteractiveStudio`, `SubPicGallery`, `ImageZoom`).
- `src/components/SubPicGallery.astro` (206 dòng, 8 KB) & `src/components/ImageZoom.astro` (314 dòng, 9.7 KB) — Thư viện ảnh phụ & zoom ảnh.
- `src/pages/bo-suu-tap.astro` (267 dòng, 12.6 KB) — Trang bộ sưu tập theo chủ đề SEO.
- `src/pages/chinh-sach-bao-mat.astro` — Trang Chính sách bảo mật (VI/EN), link ở chân trang.
- `src/pages/kho-hinh-in-2d.astro` (597 dòng, 29.5 KB) — Trang Kho hình in 2D tách riêng (`prints.json` + Mục 2B `/admin`), mở thẳng bằng `?print=PRINT-015`.
- `src/pages/xem.astro` (339 dòng, 17.1 KB) — Trang xem nhanh mẫu mới đăng theo mã `?code=...`.
- `src/pages/sitemap.xml.ts` (57 dòng, 2.7 KB) & `src/pages/404.astro` (29 dòng, 1.5 KB) — Sitemap XML động & trang 404.
- `src/pages/ql.astro` (~510 dòng, 23 KB) — Trang quầy `/ql` (`SurveyManagerSection` + `CounterCrmInlineForm`): 2 kiểu đăng nhập (nhân sự cá nhân / quầy chung), nút "người đang trực" trên thanh đầu trang.
- `src/components/workcal/StaffIdentityDialog.astro` (~320 dòng, 15 KB) — Hộp nhân sự của `/ql` và `/lich-lam-viec`: xác nhận người thao tác, đổi / quên mật khẩu. Xác nhận bằng `staffLeaveOpen` với `leave: false`. Nút bất kỳ mở hộp bằng `data-staff-open="verify | change | forgot"`, thêm `data-staff-name` để điền sẵn tên.
- `src/components/workcal/QlStaffDirectoryModal.astro` (25 KB) — Bảng **Danh sách nhân sự** toàn màn hình ở `/ql`: 7 thông tin cơ bản, ghi chú phụ, đề xuất sửa chờ Admin duyệt. Nút bất kỳ mở bằng `data-staff-directory-open`.
- `src/components/WorkCalendarFooterDock.astro` (8 KB) — Các nút dưới footer: lịch làm việc (`/admin`, `/admin1`, `/ql`), Danh sách nhân sự (`/ql`), chấm đỏ số đề xuất chờ duyệt (`/admin`).
- `src/pages/lich-lam-viec.astro` (23 KB) — Cửa sổ lịch làm việc `/lich-lam-viec?mode=admin | ql`, mở từ các nút dưới footer. Trang đứng riêng, **không dùng `Layout.astro`**. Lo phiên đăng nhập (vào thẳng, hỏi mật khẩu Admin khi máy lạ, tự khóa theo quầy), tải dữ liệu, báo `workcalMarkSeen` khi hiện lịch tuần tới và nút dự phòng Google. Chế độ Admin chia 4 phần bằng `data-wc-tab` / `data-wc-view`: `lich`, `xep-lich`, `quy-tac` và `nhan-su`.
- `src/components/workcal/WorkCalScheduleBoard.astro` — Bảng lịch 4 ca × 7 ngày (chỉ xem); điện thoại xem theo ngày + dòng "Ca của tôi" (`drawSchedule(lich)`, `drawDayView`, `drawTable`), ô tìm tên / Email / SĐT, tô ca của người đang chọn, 2 ngăn Tuần này / Tuần tới (`drawWeekTabs`, `openWeek`, chỉ hiện khi có cả 2 tuần). Dùng chung cho quầy, nhân sự và Admin.
- `src/components/workcal/WorkCalAdminAutoSchedule.astro` (44 KB) — **Xếp lịch cả tuần** ở `/lich-lam-viec?mode=admin`, khung đầu của phần "Xếp lịch & duyệt nghỉ": nút xếp lịch cho TUẦN NÀY / TUẦN TỚI (`runSmart`) và Đa AI (`startAi`, hỏi thăm bằng `poll`, mở kết quả bằng `openAi`). Cả hai ra cùng 1 bản xem trước `view` (tô ô khác lịch đang có, cảnh báo, số ca từng người, sửa tay ở hộp `wz-cell`), lưu đúng bản đang hiện (`save` hỏi lại 1 lần, `push` gửi). File gần đầy 45 KB: thêm chức năng thì tách file.
- `src/components/workcal/WorkCalAdminSchedulePanel.astro` (32 KB) — **Bảng xếp lịch sửa trực tiếp** ở `/lich-lam-viec?mode=admin`, phần "Xếp lịch & duyệt nghỉ": bấm ô để đổi người (hộp `wx-cell`), dấu ai đã xin nghỉ, ngày Lễ, lưu nhiều ô 1 lần (`save`), nút rà soát (`recheck`). Phần sửa dở nằm ở `edits`, trùng ô với người khác thì hiện 2 nội dung (`drawClashes`), lịch sang tuần khác thì `drawMoved`.
- `src/components/workcal/WorkCalAdminLeaveSummary.astro` (30 KB) — **Tổng hợp đăng ký nghỉ** (id `ws-`), khung ngay trên khung duyệt: mỗi nhân sự 1 dòng, 21 ca tuần tới (máy tính là bảng `drawTable`, điện thoại là thẻ `card`), lọc `FILTERS`, tải Excel, nghỉ xa các tuần sau, nhãn Mới (`newMark`). Admin sửa thay (`openEdit`, `save`, `syncEdit`) và từ chối đăng ký không có đơn (`reject`), cùng lưu qua `push` (`staffLeaveSaveWeek` kèm `base`).
- `src/components/workcal/WorkCalAdminLeaveClean.astro` (9 KB) — **Dọn dấu X tuần cũ** (id `wq-`), nằm cuối khung trên: `ask` hỏi 1 lần, kể tên và số ca, nhóm không rõ tuần mặc định giữ, gửi `adminClearOldMarks`.
- `src/components/workcal/WorkCalAdminLeavePanel.astro` (21 KB) — **Duyệt đơn nghỉ** (id `wl-`): 4 nhóm chờ duyệt / đã xử lý / trong định mức / tuần đã qua, duyệt 1 chạm, từ chối và đổi ý thì hỏi lại (`ask`), gửi lệnh ở `decide`. `willMail` cho biết có gửi Email không, `unsure` giữ nguyên nội dung lần gửi chưa rõ kết quả. `drawAuto` kể tên người đã đăng ký trong định mức (không sinh đơn), nút Tải lại đọc thẳng Google (`readLeaves`).
- `src/components/workcal/WorkCalAdminTimesheetPanel.astro` (24 KB) — **Bảng công** (id `wt-`): công tuần / tháng, công ngày Lễ, danh sách ngày Lễ (phần sửa dở ở `edits`, lưu ở `saveDays`), chốt công (`askClose`), tải Excel (`exportExcel`).
- `src/components/workcal/WorkCalAdminRulesPanel.astro` (29 KB) — **Quy tắc & tham số** (id `wr-`), phần `quy-tac` của `/lich-lam-viec?mode=admin`: 12 tham số xếp lịch và Email khẩn, cùng dùng `fieldGroup` (sửa dở, xung đột, lưu mục vừa đổi). Lời Tooltip từng tham số ở `TIPS`, dòng xem trước số ca ở `drawLoad`.
- `functions/api/` (`track.ts`, `stats-export.ts`, `stats-ack.ts`, `_lib/`) + `wrangler.toml` — trạm số liệu Cloudflare Pages (kho D1 `STATS_DB`, khóa `STATS_KEY`); Google kéo về bằng `19_web_stats.gs`. Hồ sơ KOL (Sheet 21) ở `20_kol_commission.gs`, gửi danh sách công khai tới `/api/kol-sync`. Đơn khách gửi từ web (`submitBooking`) và danh sách đơn gọn (`ordersList`) cũng ở file này; form trên web làm ở gói 12.
- `src/components/workcal/WorkCalAdminRuleLines.astro` (19 KB) — **Dòng quy tắc điều phối** nằm trong khung trên: sửa, thêm, bỏ (`askRemove` hỏi lại), lưu ở `saveRules`; `syncRules` dò xung đột và dòng bị dời, `clashCard` cho chọn 1 trong 2 bản.
- `src/components/workcal/WorkCalAdminAiKeys.astro` (12 KB) — **Khóa AI** (id `wk-`) nằm trong khung trên: đọc danh sách đã che khi mở phần này, thêm khóa (`add`, ô nhập xóa trống ngay khi gửi, không tính là phần chưa lưu khi thoát), bật / tắt (`toggle`).
- `src/components/workcal/WorkCalStaffView.astro` (~850 dòng, 43 KB) — Phiếu đăng ký nghỉ ở `/lich-lam-viec`: 21 ca tuần tới, nghỉ xa 2–12 tuần, ngày công. `openForm` = vẽ khung ngay rồi 1 lượt `staffLeaveOpen` (vừa xác nhận mật khẩu vừa lấy phiếu; `ticket` bỏ câu trả lời về muộn), `refreshLeave` = đọc lại bản thật ở nền, `submit` = lưu kèm `base` (chưa rõ kết quả thì đọc lại để so, không gửi trùng), `call` = gửi lệnh kèm mật khẩu của đúng người, `sync` = khớp phiếu với người đang chọn.
- `src/components/workcal/WorkCalStaffUnlock.astro` (2 KB) — Khung ô mật khẩu riêng ngay dưới dãy tên (id `wu-`), nằm trong `WorkCalScheduleBoard`. Ẩn, hiện, gửi đều ở `WorkCalStaffView`.
- `src/components/workcal/WorkCalAdminHrPanel.astro` (28 KB) — **Quản lý nhân sự** ở `/lich-lam-viec?mode=admin`, phần "Nhân sự & nhật ký": danh sách đang làm, form thêm / sửa (chỉ gửi mục vừa đổi), phân quyền, cho nghỉ, danh sách nhân sự cũ & khôi phục.
- `src/components/workcal/WorkCalStaffPasswordDialog.astro` (11 KB) — Hộp Admin cấp mật khẩu riêng: hiện 1 lần, kết quả gửi Email, nút Zalo, nút chép tin. Mở bằng sự kiện `PASSWORD_EVENT`. Đóng hộp là xóa, không lưu ở đâu.
- `src/components/workcal/WorkCalStaffPendingPanel.astro` (8 KB) — Hộp đề xuất sửa hồ sơ chờ duyệt (phê duyệt, từ chối, bảng 3 cột khi hồ sơ đã đổi). Không có đề xuất thì tự ẩn.
- `src/components/workcal/WorkCalStaffAuditPanel.astro` (8 KB) — Nhật ký làm việc của từng người, có lọc và xem thêm. Mở sẵn 1 người bằng sự kiện `AUDIT_EVENT`.
- `src/components/CustomerCounterScreen.astro` — **Khu quầy dùng chung** cho `/ql` và Tab Khách hàng `/admin`, `/admin1` (ô tìm khách `#svm-ql-search-box` + `CounterCrmInlineForm`). Sửa 1 nơi là cả 3 trang đổi theo; script nằm ở `SurveyManagerSection.astro`.
- `src/components/CounterCrmInlineForm.astro` — Form CRM khu quầy: khách, sản phẩm, 3 kiểu trả tiền (trả đủ / đặt cọc / chưa trả), quà tay & Email xác nhận đơn. **Phần đơn, tính tiền, đặt cọc đang ẨN (shop dùng KiotViet): công tắc `src/config/counter-features.ts`.**
- `src/utils/admin-login.ts` — Đăng nhập Admin dùng chung cho mọi trang: hỏi hosting (`functions/_lib/admin-auth.ts`) trước, không chắc thì hỏi Google (`30_admin_password.gs`). Cờ lui: `HOSTING_ADMIN_AUTH`.
- `src/components/AdminPasswordDialog.astro` + `src/utils/admin-password.ts` — Khung Đổi / Quên mật khẩu Admin (mã 6 số qua email, danh sách email nhận mã). Nút mở: thuộc tính `data-apw-open`.
- `src/utils/admin-state-copy.ts` + `functions/api/auth/admin-state.ts` + `functions/_lib/admin-state.ts` — Bản chép số liệu /admin (mã hóa, chỉ phiên admin đúng đọc được) để hiện ngay sau đăng nhập, chỉ cho xem tới khi số mới về (`setViewOnly` trong `AdminDashboard.astro`).
- `src/utils/counter-quick-picks.ts` — Các nút bấm nhanh tự sửa được (số SP, mức tiền, % cọc, tiền cọc, quà), lưu riêng từng máy.
- `src/components/AdminOrdersPanel.astro` + `src/utils/admin-orders.ts` — Sổ **Đơn hàng & Đặt cọc** trong Tab Khách hàng `/admin` & `/admin1` (lọc, chốt thu đủ, gửi lại Email, xóa, xuất Excel; **Sheet 16**). Lên đơn / sửa đơn mở ở form khu quầy, không có form riêng. Đơn `Chờ xác nhận` hiện huy hiệu cam, không cộng vào tiền.
- `src/components/AdminRulesPanel.astro` + `src/utils/admin-rules.ts` — Tab **⚙️ Cài đặt quy tắc** `/admin` (tự vẽ từ máy chủ, Sheet 20). `src/utils/biz-rules.ts`: web đọc cài đặt công khai `rule(khóa)`. `src/utils/attribution.ts`: nguồn khách, dấu KOL, bỏ lượt nội bộ. `src/utils/pixels.ts`: GA4 (qua GTM), Meta, TikTok, Clarity nhận sự kiện `itsme:track`, mã và công tắc ở Cài đặt quy tắc.
- `src/components/AdminTooltip.astro` (103 dòng, 4 KB) — Tooltip hướng dẫn song ngữ trong `/admin`.
- `src/pages/admin.astro` & `src/pages/admin1.astro` (5 dòng, 0.1 KB) — Cổng Admin chính & dự phòng (cùng gọi `AdminDashboard.astro`).

### Xưởng hình in & Áo phôi 3D (mặc định ẨN, bật ở `/admin` → Tab 1C → Mục 2B)
- `src/pages/tu-thiet-ke.astro` (1,024 dòng, 49.8 KB) — Trang `/tu-thiet-ke` toàn màn hình: chọn phôi, màu vải, vùng in, tối đa 8 hình dán, lưu ảnh, gửi Zalo.
- `src/components/DetailPrintSwapDock.astro` (874 dòng, 38.4 KB) — Hộp Đổi hình in / Áo phôi trong trang chi tiết áo & `/xem`.
- `src/components/StudioCard.astro` (67 dòng), `StudioPin.astro` (169 dòng), `StudioTeeArt.astro` (328 dòng), `StudioBackdrop.astro` (89 dòng), `BlankGarmentIcons.astro` (63 dòng), `src/styles/print-studio.css` (178 dòng).
- `src/components/AdminPrintStudioPanel.astro` (378 dòng, 18.3 KB) + `src/utils/admin-print-studio.ts` (573 dòng, 29.3 KB) — Mục 2B quản trị kho hình in & phôi 3D.
- `src/utils/garment-3d-studio.ts` (1,269 dòng, 56.1 KB) & `src/utils/garment-models.ts` (549 dòng, 16.9 KB) — Engine Three.js chiếu hình in lên 32 mẫu phôi `.glb` (`src/assets/garments/` — file nhị phân `.glb`, không đọc dạng text).
- `src/utils/print-fabric-blender.ts` (1,429 dòng, 58.6 KB) — Hòa hình in vào vải 2D & làm sạch hình in cũ.
- `src/utils/blank-order.ts` (63 dòng), `blank-arrange.ts` (196 dòng), `print-studio.ts` (169 dòng), `print-library.ts` (195 dòng), `prints.ts` (110 dòng), `print-swap-bridge.ts` (61 dòng), `print-code.mjs` (45 dòng), `src/data/prints.json` (643 dòng, 15.9 KB).

### Cấu hình, Tìm kiếm, Tracking & Tiện ích (`src/config/`, `data/`, `utils/`)
- `src/config/site.ts` (1,117 dòng, 42.8 KB — đã có chỉ mục đầy đủ 31 `export` trong `FRONTEND-MAP.md`) — URL Apps Script, R2 CDN, email `itsmestyle102@gmail.com`, Zalo, cấu hình mặc định.
- `src/data/styles.ts` (461 dòng, 18.5 KB), `src/types.ts` (38 dòng), `src/content.config.ts` (33 dòng).
- **Tìm kiếm & Tracking hành vi:** `src/utils/smart-search.ts` (241 dòng, 11.7 KB), `style-suggest.ts` (95 dòng, 3.7 KB), `track.ts` (45 dòng, 2.2 KB). Backend tương ứng nằm ở **`../Google-Apps-Script/07_marketing_and_analytics.gs`**: `statsCounterHits_` (dòng `344`), `saveTrackEvents_` (dòng `500`), `buildAnalyticsSummary_` (dòng `569`).
- `src/utils/readable-copy.ts` (320 dòng, 9.6 KB) — Chuẩn hóa chống ngắt đôi từ ghép tiếng Việt.
- `src/utils/shirt-recolor-engine.ts` (964 dòng, 36.2 KB) — Engine đổi màu vải áo trên Canvas.
- `src/utils/workcal-edge-client.ts` (10 KB) — Đọc gói lịch làm việc & nhân sự mã hóa từ R2, giải mã trong trình duyệt, tự chuyển sang Apps Script khi R2 lỗi. `readCachedWorkcal` (hiện ngay) → `loadWorkcal` (bản mới); `peekWorkcal` = chỉ hỏi R2 xem có gói mới; `saveWorkcalKeys` sau khi đăng nhập, `clearWorkcalAccess` khi đăng xuất.
- `src/utils/workcal/staff-identity.ts` (~180 dòng, 7 KB) — Ai đang thao tác ở quầy: `confirmOwner` (hỏi mật khẩu của đúng 1 người cho việc riêng của họ, không đổi người đang trực), `tokenStaffId`, `postAsStaff` (tự đính `staffToken`, gặp `needStaff` thì mở hộp rồi gửi lại; `silent` = tự lưu ngầm, không hỏi), `readStaffOnDuty`, `qlSessionKind`, `clearStaffIdentity`. Chỉ gắn ở `callApi` của `SurveyManagerSection.astro`.
- `src/utils/workcal/page-store.ts` (4 KB) — Trạng thái chung của `/lich-lam-viec`: `onPage` / `setPage` (dữ liệu, nhân sự đăng nhập, người đang chọn), `mergeFresh` (ghép phần Admin vừa lưu, đè lên gói R2 cũ hơn), `peopleOf`, `adminData`, `plain` (bỏ dấu), `todayVn`, `thisWeekLich` / `isNextOpen` (2 ngăn tuần).
- `src/utils/workcal/leave-editor.ts` (11 KB) — Ô tích 21 ca + ghi chú của phiếu nghỉ: `makeEditor` (`frame` = khung chờ còn khóa, `load`, `rebase`, `conflict` = bản mới hơn, để người dùng chọn), `toSaved`, `same`, `describe` (21 ca thành câu chữ), `pastDeadline` (đã quá hạn đăng ký chưa).
- `src/utils/workcal/leave-summary.ts` (10 KB) — Dữ liệu bảng tổng hợp nghỉ: `leaveRows` (mỗi nhân sự 1 dòng), `findOwner` (ghép với hồ sơ theo họ tên, biệt danh, SĐT, Email; trùng tên hoặc không khớp thì không có `staffId`), `laterOrders`, `leaveWeek`, `statusOf`, `exportLeaves`, sự kiện `OPEN_ORDER_EVENT` (mở đúng đơn trong khung duyệt).
- `src/utils/workcal/leave-news.ts` (6 KB) — Đăng ký nghỉ mới Admin chưa xem: `onLeaveNews` (số đỏ trên tab), `markSeen`, `announce` (báo nổi tên người vừa đăng ký). Nhớ đã xem bằng mã băm trong `localStorage`, không lưu tên.
- `src/utils/workcal/live-bundle.ts` (4 KB) — `startLive`: trang Admin đang hiện thì mỗi phút hỏi gói R2 1 lần (`peekWorkcal`), không gọi Google; Admin đang gõ hoặc mở hộp thì chờ rồi mới vẽ, giữ chỗ đang xem.
- `src/utils/workcal/leave-attendance.ts` (2 KB) — `attendanceView`: bảng ngày công từng ngày trong phiếu nghỉ.
- `src/utils/workcal/admin-staff.ts` (10 KB) — Dữ liệu và lệnh quản trị nhân sự: `onStaff` / `staffState` (gói R2 + phần vừa lưu), `writeStaff` (mỗi lúc 1 lệnh, mất trả lời thì đọc lại để so, không gửi trùng), `readFromServer`, `refreshStaff`. Nút có `data-staff-write` tự khóa khi đang lưu.
- `src/utils/workcal/admin-schedule.ts` (17 KB) — Lệnh xếp lịch của Admin, **dùng chung cho mọi khung xếp lịch**: `onSchedule` (dữ liệu + câu báo đang chạy), `readScheduleInputs` / `startAiRun` / `readAiRun` (xếp cả tuần), `writeSchedule` (10 lệnh ghi ở `16_workcal_schedule_admin.gs` và `staffLeaveSaveWeek`; mỗi lúc 1 lệnh, mất trả lời thì đọc lại để so), `readAiKeys` / `writeAiKey` (3 lệnh khóa AI, không giữ lại khóa), `rereadSchedule`, `readLeaves` (chỉ đăng ký nghỉ, thẳng từ Google), `ScheduleError`, `weekKey`, `leaveOfWeek`.
- `src/utils/workcal/rule-fields.ts` (3 KB) — Danh mục tham số xếp lịch và Email khẩn: tên trường, nhãn, đơn vị, khoảng cho phép (phải khớp File 2), `readNumber`, `weeklyShifts` (số ca chuẩn mỗi tuần).
- `src/utils/workcal/scheduler/run.ts` (1 KB) — **Chỗ màn hình gọi động cơ xếp ca**: `runSmartSchedule(dữ liệu)` chạy ở luồng riêng để trang không đứng, không mở được luồng riêng thì tự tính trên trang. Động cơ chỉ tải khi gọi. Nút gọi: `WorkCalAdminAutoSchedule.astro`.
- `src/utils/workcal/scheduler/engine.ts` (3 KB) — Kiểu dữ liệu vào / ra của động cơ, `smartSchedule` (xếp cả tuần), `reviewSchedule` (chỉ rà soát bảng vừa sửa tay). `worker.ts` là luồng riêng, `sort-v8.ts` sắp xếp giống hệt máy chủ Google (mức dò 16, đo thật; máy chủ gửi kèm `sortRunFrom` nếu đổi) nên mọi trình duyệt ra cùng một lịch.
- `src/utils/workcal/scheduler/notes.ts`, `profile.ts`, `solve.ts`, `check.ts` (10–28 KB) — Thuật toán xếp ca, **tạo tự động từ File 2, KHÔNG sửa tay**. Sửa `06_smart_scheduler_algo.gs` rồi chạy `node ../Work-Calendar/tools/convert-scheduler.mjs` và `compare-scheduler.mjs` (từ `Website-Itsme/`).
- `src/utils/workcal/ui.ts` (6 KB) — Mảnh giao diện dùng chung của các khung quản trị lịch: `el`, `button`, `notice` (khung thông báo), `askAgain` (hộp hỏi lại trước việc khó lùi), `copyText`, `savedNote`, `showDay`, `showTime`.
- `src/utils/workcal/xlsx.ts` (7 KB) — Tạo file Excel `.xlsx` thật trong trình duyệt, không cần thư viện: `downloadExcel(tên file, [trang])`. Chữ luôn là chữ (không thành công thức, giữ số 0 đầu SĐT), số truyền kiểu `number`.
- `src/utils/masked-input.ts` (2 KB) — Ô dán khóa bí mật (khóa AI, khóa Resend / Brevo ở `/admin`): che bằng CSS, bỏ phần trình duyệt tự điền. Dùng `maskedClass`, `guardMaskedInput`, `maskedValue`, `clearMasked`; **không** dùng `type="password"` cho ô khóa.
- `src/utils/workcal-dirty-guard.ts` (7 KB) — ESC / nút Đóng của `/lich-lam-viec`: chưa sửa gì thì đóng ngay, đang sửa dở mới hỏi lưu. Khung có ô nhập liệu khai báo bằng `trackChanges({ label, isDirty, save })`; phần ảnh hưởng việc xếp lịch thêm `feeds`, xem `unsavedFeeds()`.
- `src/utils/cdn-failover.ts` (667 dòng, 27.9 KB) & `cdn-health.ts` (92 dòng, 3.5 KB) — Tự chuyển nguồn ảnh 3 CDN (R2 / Cloudinary / Drive).
- `src/utils/survey-schedule.ts` (393 dòng, 15.2 KB), `birthday.ts` (29 dòng), `birthday-alert.ts` (75 dòng).
- `src/utils/dblclick-reset.ts` (116 dòng, 3.9 KB — double-click/double-tap reset thanh trượt), `pins.ts` (29 dòng), `store-contact.mjs` (28 dòng), `qr-print.ts` (611 dòng, 21 KB), `email-media.ts` (271 dòng, 10.8 KB), `url.ts` (300 dòng, 11.9 KB), `seo-keywords.ts` (149 dòng, 5.2 KB), `categories.ts`, `slug.ts`, `sort.ts`, `sub-pics.mjs`.

### Cloudflare Worker & Công cụ PC (`../Cloudflare-CDN/`, `../Upload-Tools/`)
- `../Cloudflare-CDN/worker-gdrive-cache.js` (454 dòng, 19 KB — đã có chỉ mục route trong `FRONTEND-MAP.md`) & `../Cloudflare-CDN/wrangler.toml`.
- `../Upload-Tools/sync-storage-providers.mjs` (32.8 KB) — Đồng bộ 3 kho ảnh & `--publish-edge-config` lên Cloudflare R2.
- `../Upload-Tools/deploy-apps-script.mjs` (16.1 KB) — Kiểm tra cú pháp V8 toàn bộ 18 file `../Google-Apps-Script/*.gs`, đẩy qua `clasp push` + `clasp redeploy` (giữ nguyên Deployment ID & URL Web App) và chạy smoke-test API sống.
- `../Google-Apps-Script/tests/orders.test.mjs` — Thử sổ đơn Sheet 16 trên dữ liệu giả (`node`, không đụng Sheet thật).
- `../Upload-Tools/update-code-maps.mjs` — Tự quét và cập nhật chỉ mục dòng chính xác ra `FRONTEND-MAP.md` & `../FRONTEND-MAP.md`, kèm `../../Work-Calendar/WORKCAL_MAP.md`.
- `../Upload-Tools/backup-project-to-drive.mjs` (8.3 KB), `upload-and-publish.mjs` (64.5 KB), `sync-folders.mjs` (6.7 KB), `process-images.py` (13.5 KB), `lib/print-graphics.mjs` (3 KB), `app/ItsmeManager.cs` (49.1 KB).

---

## 2. NĂM FILE LỚN (> 100 KB — TRA `FRONTEND-MAP.md` TRƯỚC, ĐỌC `limit <= 350` DÒNG/LẦN)

> **Mẹo chống tốn token:** Toàn bộ **309 hàm JS/TS**, các Panel/Modal và danh sách `action` API của 4 file `.astro` bên dưới đã được liệt kê kèm **số dòng chính xác 100%** trong **`FRONTEND-MAP.md`** (ngay cùng thư mục này, chỉ 18.6 KB). Hãy đọc hoặc `Grep` trong `FRONTEND-MAP.md` trước khi `Read` file lớn!

### A. `src/layouts/Layout.astro` (2,619 dòng, 120.5 KB)
- `1–223`: Frontmatter, SEO/JSON-LD, `<head>`, `GTM-5QNN3HFS` + `gtag` inline (`163–168`).
- `224–378`: Inline `<script>` khởi tạo theme/tone sớm chống nháy sáng.
- `379–604`: `<style is:inline>` & `<style is:global>` (keyframes, layout CSS chung).
- `605–741`: `#itsme-announcement-bar` (`605`) + `<header>` (`638`, `HeaderBrand`, `HeaderCategoryNav`, nút Theme).
- `742–1001`: `<footer id="itsme-site-footer">` (`742`, email `itsmestyle102@gmail.com`, Zalo, địa chỉ) + Wishlist Modal.
- `1002–1117`: `#itsme-promo-toast` (`1002`, Flash Sale toast nổi) + `#itsme-trust-ticker` (`1054`).
- `1118–1188`: `<script define:vars>` khởi tạo `__ITSME_TRACK_INIT__` & `getUtmSource`.
- `1189–2619`: `<script>` xử lý Edge Config, ghim/lùi mẫu Admin (`1300–1535`), auto-tuck hộp nổi (`1577`), Wishlist/Zalo (`1692–1919`), Marketing live (`1920`), nút thẻ & điều khiển (`2126–2619`).

### B. `src/components/AdminDashboard.astro` (11,947 dòng, 673.9 KB) — Dùng chung cho `/admin` & `/admin1`
- `1–221`: Frontmatter + Màn hình khóa mật khẩu (`#admin-login-screen` dòng `88`).
- `222–683`: Khung Dashboard + **Tab 1: Tổng quan** (`data-adm-panel="overview"` dòng `465`).
- `684–918`: **Tab 1A** Khảo sát 230K (`685`, đã ẩn form nhập khách trùng) + **Tab 1B** Ghim đầu & Lùi cuối (`690`, section Lùi cuối `823`).
- `919–1348`: **Tab 1C** Công tắc 3 kho ảnh + Studio 3D/AR & Màu vải (`920`) + nhúng `AdminPrintStudioPanel` (Mục 2B).
- `1349–1577`: **Tab 1D** Upload nhanh từ web lên Drive (`1350`).
- `1578–2216`: **Tab 2** Quay số Lucky Draw, khóa `allowWinPublished`, bảng mẫu Email khách (`1579`).
- `2217–2825`: **Tab 3** Marketing, SEO 3 tầng, từ đồng nghĩa (`2218`) + **Tab 3B** Link nổi Affiliate/KOL/Shopee/TikTok (`2720`).
- `2826–3137`: **Tab 3C** Thống kê thông minh, AI Marketing Coach, UTM Builder (`2827`).
- `3138–3332`: **Tab 3D** Đơn hàng & Đặt cọc (`3138`, gọi `AdminOrdersPanel` / Sheet 16) + **Tab 4** Khách hàng CRM (`3142`, Tra cứu 1 chạm & Thêm khách mới ở đầu Tab + bảng CRM tổng hợp).
- `3333–4135`: **Tab 5** Lịch sử quay & Trúng thưởng (`3334`) + **Tab 6** Change-Pic, Thay ảnh web, Sửa style hàng loạt (`3479`) + **Tab 7** Sổ tay chủ shop (`3952`).
- `4136–4430`: Modal Re-auth an toàn (`4138`, `#reauth-pw-input` dòng `4155`) + Modal Thêm/Sửa khách (`4170`) + `<style>` (`4394`).
- `4431–11947`: `<script>` (tra đủ 139 hàm trong `FRONTEND-MAP.md`).

### C. `src/components/SurveyManagerSection.astro` (6,903 dòng, 366.3 KB)
- `30–123`: Giao diện quầy `/ql` mặc định (bảo mật thông tin khách + nhúng `CounterCrmInlineForm`).
- `124–393`: Khung cửa sổ Quản trị & Thống kê toàn màn hình (inline trên `/admin`, portal ra `document.body` trên `/ql`).
- `394–543`: **Subtab 1** Check-in quầy 1 chạm & bộ lọc (`data-svm-panel="checkin"`).
- `544–1245`: **Subtab 2** Trình sửa chiến dịch & câu hỏi khảo sát 2 chiều (`data-svm-panel="config"`).
- `1246–1525`: **Subtab 3** Lịch sử chiến dịch (`1247`), **Subtab 4** Nguồn tracking & sinh nhật (`1280`), **Subtab 5** Link & QR (`1402`).
- `1526–1648`: `<style>` & `<style is:global>`.
- `1649–6903`: `<script>` (tra đủ 97 hàm trong `FRONTEND-MAP.md`).

### D. `src/components/ShirtInteractiveStudio.astro` (2,717 dòng, 120.7 KB)
- `1–155`: Thanh chọn màu vải, nút mở Studio & nút Đổi hình in (`#studio-open-print-swap-btn`).
- `156–349`: Bộ 3 bút chỉnh tay / Blur / Giữ hình in (`156`) + Thanh Admin lưu/khôi phục màu vĩnh viễn (`250`) + `<DetailPrintSwapDock />`.
- `350–623`: Modal 3D Catwalk + Live Camera AR (`350`) + `<style>` (`548`).
- `624–2717`: `<script>` (tra đủ 44 hàm trong `FRONTEND-MAP.md`).

### E. `src/data/gallery.json` (6,464 dòng, 195.8 KB)
- Dữ liệu danh sách sản phẩm JSON. Tra cứu nhanh bằng 1 dòng `node -e`, `Grep` (`head_limit<=30`), hoặc `Read` từng đoạn `limit <= 120` dòng.

---

## 3. BACKEND GOOGLE APPS SCRIPT (`../Google-Apps-Script/` — 17 FILE NHỎ `< 90 KB`)
- **Không còn file `Code.gs` gộp chung!** Đọc `../Google-Apps-Script/GAS_MAP.md` dòng `1–188` (~4 nghìn token) để xem đủ 18 file, bảng `doPost` action và 20 Google Sheets (`00` → `19`, trong đó **Sheet 16 đã là `16. Orders & Deposits`**); dùng `Grep` tên hàm ngay trên `GAS_MAP.md` để nhảy thẳng vào đúng 1 file `.gs` (không đọc `backup_original/`).

---

## 4. THƯ MỤC / FILE RÁC, NHỊ PHÂN & BÍ MẬT BỊ KHÓA (KHÔNG ĐỌC / KHÔNG QUÉT)
- Ảnh gốc/tạm & 3D binary: `../Image-upload/`, `../Change-pic/`, `../Sub-Pic/`, `../Sub-Pic-Change-pic/`, `../Processed-WebP-Temp/`, `../Add-Link-pic-video/`, `src/assets/garments/*.glb`, `*.mp4`, `*.mov`, `*.avi`, `*.mkv`, `*.webm`, `*.zip`, `*.exe`.
- Build/Thư viện/Cache/Backup: `dist/`, `.astro/`, `node_modules/`, `yarn.lock`, `../Upload-Tools/upload-manifest.json`, `../Upload-Tools/sheet-seo-cache.json`, `../Upload-Tools/__pycache__/`, `../Google-Apps-Script/backup_original/`, `../ITSME-Manager.exe`, `../../Work-Calendar/Work-Calendar-AI-PC/`, `../../Work-Calendar/backup_original/`.
- Bí mật: `../Upload-Tools/cloudinary.env`, `../Upload-Tools/storage.env`, `../Upload-Tools/pc-bridge.dat`, mọi file `.env`.
