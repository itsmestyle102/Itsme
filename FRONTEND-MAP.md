# ITSME DTG Studio — FRONTEND & EDGE EXACT LINE MAP (`FRONTEND-MAP.md`)

> **Tự động sinh bởi `node ../Upload-Tools/update-code-maps.mjs`** — Chỉ số dòng chính xác 100% cho 4 file `.astro` lớn (>100 KB), `site.ts` và Cloudflare Worker.
> **Cách đọc tiết kiệm token nhất:** Tra bảng mục lục & danh sách `dòng:tênHàm` bên dưới (hoặc `Grep` tên hàm ngay trong file này) → sau đó chỉ `Read` đúng `offset` + `limit <= 350` trên file lớn. Xem thêm `CODE-MAP.md` (danh sách toàn bộ file nhỏ <100 KB) và `../Google-Apps-Script/GAS_MAP.md` (dòng `1–185` cho toàn cảnh 14 file `.gs` & 17 Google Sheets).

## `src/layouts/Layout.astro` (2619 dòng, 120.5 KB)
_Khung trang chung, SEO/GTM, Header/Footer, Promo Toast, Wishlist & Tracking sớm_

**Mốc khung HTML / Tab / Script:**
- `163: <script is:inline async src="https://www.googletagmanager.com/gtm.js?id=GTM-5QNN3HFS"></script>`
- `164: <script is:inline>`
- `224: <script is:inline>`
- `379: <style is:inline>`
- `383: <style is:global>`
- `605: id="itsme-announcement-bar"`
- `638: <header class="sticky top-0 z-30 border-b border-rule/80 bg-paper/88 backdrop-blur-md">`
- `742: <footer`
- `743: id="itsme-site-footer"`
- `1002: id="itsme-promo-toast"`
- `1054: id="itsme-trust-ticker"`
- `1118: <script define:vars={{ webhookForTrack: SITE_CONFIG.googleSheetWebhookUrl }}>`
- `1189: <script>`

**Hàm JS/TS (29 hàm — `dòng:tênHàm`):**
- `166:gtag` · `1123:getUtmSource` · `1248:getCatalogLookup` · `1296:normalizeCodeSimple` · `1300:getAdminHeartSession` · `1310:getLivePinnedList`
- `1325:getLiveDemotedList` · `1340:updateLocalDemotedCache` · `1363:flushAdminDemotedBatch` · `1416:commitAdminDemotedList` · `1427:getLivePinnedSet` · `1431:setPinSyncBanner`
- `1438:updateLocalPinnedCache` · `1456:flushAdminPinnedBatch` · `1521:commitAdminPinnedList` · `1536:updateAdminCdnPill` · `1577:syncFloatingBottomLeftStack` · `1613:renderPromoToastVisibility`
- `1628:renderTrustTicker` · `1677:startTrustTickerLoop` · `1692:getWishlist` · `1701:saveWishlist` · `1705:showToast` · `1718:updateLangPills`
- `1727:applyLang` · `1735:syncWishlistUI` · `1920:applyMarketingToLayout` · `2126:bindCardButtons` · `2239:setupLayoutControls`

**API `action` gọi sang Apps Script (4):** `adminLogin`, `adminSaveDemoted`, `adminSavePinned`, `trackEvent`

## `src/components/AdminDashboard.astro` (11947 dòng, 673.9 KB)
_Bảng điều khiển /admin & /admin1 (dùng chung 100%)_

**Mốc khung HTML / Tab / Script:**
- `86: [Mục] 1. PASSWORD LOCK SCREEN`
- `88: id="admin-login-screen"`
- `222: [Mục] 2. UNLOCKED ADMIN DASHBOARD`
- `464: [Mục] TAB 1: OVERVIEW`
- `465: [Panel data-adm-panel="overview"]`
- `684: [Mục] TAB 1A: OPENING CAMPAIGN SURVEY 230K & 1-TAP COUNTER CHECK-IN`
- `685: [Panel data-adm-panel="survey"]`
- `689: [Mục] TAB 1B: PINNED TOP DESIGNS & ADMIN HEART (SHEET 05 B32:B33)`
- `690: [Panel data-adm-panel="pinned"]`
- `823: [Mục] SECTION 2: SILENT DEMOTE TO BOTTOM GROUP (NO STARS / NO BADGES ON PUBLIC WEBSITE!)`
- `919: [Mục] TAB 1C: 3-PROVIDER STORAGE SWITCH + STUDIO 3D/AR & COLORS (SHEET 05 & 09)`
- `920: [Panel data-adm-panel="storage3d"]`
- `1349: [Mục] TAB 1D: QUICK UPLOAD (AUTO-ROUTES MAIN + SUB-PIC + 2D PRINT!)`
- `1350: [Panel data-adm-panel="quickupload"]`
- `1392: [Mục] Step 1: Select Files / Folder & Default Category`
- `1578: [Mục] TAB 2: LUCKY DRAW CONTROL (SHEET 02)`
- `1579: [Panel data-adm-panel="lucky"] (#adm-lucky-form)`
- `2217: [Mục] TAB 3: MARKETING, SEO & SYNONYMS (SHEET 03)`
- `2218: [Panel data-adm-panel="marketing"] (#adm-marketing-form)`
- `2719: [Mục] TAB 3B: FLOATING AFFILIATE / KOL / SHOPEE / TIKTOK (SHEET 07)`
- `2720: [Panel data-adm-panel="promos"]`
- `2826: [Mục] TAB 3C: SMART ANALYTICS, AI MARKETING COACH & UTM BUILDER (SHEET 08)`
- `2827: [Panel data-adm-panel="insights"]`
- `3138: [Mục] TAB 3D: ORDERS & DEPOSITS (SHEET 16)`
- `3141: [Mục] TAB 4: CUSTOMERS & ARCHIVES (SHEET 01, 06, 11, 12, 15, 16)`
- `3142: [Panel data-adm-panel="customers"]`
- `3333: [Mục] TAB 5: DRAW HISTORY, 1-YEAR CYCLE & WINNERS CLAIM LIST (SHEET 04)`
- `3334: [Panel data-adm-panel="history"]`
- `3478: [Mục] TAB 6: CHANGE-PIC, WEB REPLACE IMAGE & BATCH STYLE EDITOR`
- `3479: [Panel data-adm-panel="pcsync"]`
- `3951: [Mục] TAB 7: NON-IT OWNER HANDBOOK`
- `3952: [Panel data-adm-panel="guide"]`
- `4136: [Mục] MODAL: SAFE RE-AUTH (PRESERVES ALL UNSAVED FORM DATA!)`
- `4138: id="reauth-modal"`
- `4170: [Mục] MODAL: ADD / EDIT CUSTOMER`
- `4394: <style>`
- `4431: <script>`
- `4951: [Route] LOGIN`
- `4984: [Route] RENDER FUNCTIONS`
- `5020: [Route] MULTI-STYLE SELECTOR ROWS HELPER (UPLOAD NHANH & SỬA PHÂN LOẠI)`
- `5125: [Route] QUICK UPLOAD PANEL (AUTO-ROUTED: MAIN / SUB-PIC / 2D PRINT)`
- `5978: [Route] PINNED TOP DESIGNS PANEL`
- `6012: [Panel data-adm-panel="pinned"]`
- `6349: [Route] 3-PROVIDER STORAGE + STUDIO 3D/AR PANEL`
- `6417: [Route] KHO ẢNH: KIỂM TRA THẬT & BÁO CÁO ĐỎ`
- `6897: [Route] PRINT LIBRARY & 3D BLANK GARMENT STUDIO (utils/admin-print-studio.ts)`
- `6976: [Route] RECOLOR HISTORY, STATS & 1-CLICK RESTORE PANEL`
- `8620: [Route] FLOATING PROMO / KOL LINKS (SHEET 07)`
- `9022: [Route] ANALYTICS, AI COACH & UTM BUILDER`
- `9485: [Route] 3-TIER INTERNATIONAL SEO KEYWORD MANAGER`
- `9707: [Route] CUSTOMERS TABLE (FLEXIBLE MULTI-FORMAT SEARCH + MULTI-CAMPAIGN PERKS)`
- `10672: [Route] SAVE HANDLERS & ACTIONS`
- `11012: [Route] WEB REPLACE IMAGE (PRESERVES KEYWORDS & STYLES 100% — MAIN + SUB-PIC + 2D PRINT!)`
- `11421: [Route] SUB-PICTURES ("ảnh phụ")`
- `11658: [Route] BATCH STYLE / CATEGORY EDITOR (WEB + SHEET 09 DROPDOWNS)`
- `11823: [Route] CUSTOMER ADD / EDIT MODAL`

**Hàm JS/TS (139 hàm — `dòng:tênHàm`):**
- `4480:setupAdminDashboard` · `4538:isEn` · `4542:clearPublicSiteCaches` · `4548:saveAdminStateCache` · `4557:getValidEdgeWorkerUrl` · `4566:buildCompactEdgePayload`
- `4633:checkEdgeConfigHealth` · `4659:publishEdgeConfig` · `4737:showBanner` · `4754:toast` · `4762:esc` · `4770:normalizeCode`
- `4782:promptSafeReauth` · `4848:apiPost` · `4883:showUnlocked` · `4905:handleLogout` · `4920:switchTab` · `4985:renderAll`
- `5021:getStyleOptionsHtml` · `5028:getSelectedStylesFromContainer` · `5046:syncStylePreviewPills` · `5063:renumberStyleRows` · `5072:addStyleSelectRow` · `5104:initStyleRowsContainer`
- `5146:extractStemSimple` · `5150:extractExplicitCodeFromName` · `5166:sanitizeCleanCodeFromFilename` · `5180:classifyWebUploadFile` · `5237:detectCategoryFromRelPath` · `5252:buildExistingDuplicateSets`
- `5296:revalidateQuickQueue` · `5377:showDuplicateAlertBanner` · `5391:compressImageToWebpBase64` · `5446:renderQuickQueue` · `5547:addFilesToQuickQueue` · `5591:renderQuickUploadsPanel`
- `5982:printPicture` · `5993:getPinPageItems` · `6003:renderPinPageCounts` · `6011:renderPinPage` · `6029:showPinPage` · `6040:renderPinnedCards`
- `6097:renderDemotedSection` · `6220:renderPinnedPanel` · `6235:showAddedPins` · `6242:addCodesToDemoted` · `6295:addCodesToPinned` · `6350:appendColorRow`
- `6366:appendSeoCollectionRow` · `6389:checkStorageDomainWarnings` · `6430:storeStatus` · `6434:testStores` · `6462:askSheetToCheckStores` · `6489:mirrorNewPictures`
- `6499:refreshStorageReport` · `6525:storeVerdict` · `6535:renderStorageReport` · `6656:renderStorageAndStudioPanel` · `6979:getEffectiveRecolorItems` · `7009:computeLocalRecolorStats`
- `7045:syncAdminLocalOverrideHint` · `7056:resolveDesignDetailHref` · `7074:renderRecolorHistoryPanel` · `7327:renderOverview` · `7387:renderSurveyAdminTab` · `7478:renderInlineImagePills`
- `7501:flushActiveEmailInputsToState` · `7519:renderEmailSummaryTable` · `7539:loadEmailTabIntoInputs` · `7570:renderModalImageThumbs` · `7609:renderEmailLivePreview` · `7850:loadEmailTabIntoModal`
- `7882:syncModalInputsToStateAndPreview` · `7913:openEmailPreviewModal` · `7925:closeEmailPreviewModal` · `7944:buildCatalogImageUrlForEmail` · `7952:renderEmailCatalogPicker` · `8032:sendEmailTestRequest`
- `8209:announceBirthdayAuto` · `8250:updateWinWarning` · `8291:renderLuckyForm` · `8403:updateBannerPreview` · `8412:updateHotKwPreview` · `8422:appendSynonymRow`
- `8437:renderMarketingForm` · `8539:readWebCopyKeep` · `8547:keepWebCopyText` · `8555:setupWebCopyHideButtons` · `8585:refreshWebCopyHideButton` · `8599:updateFlashSalePreview`
- `8621:normalizePromoTargetUrl` · `8630:normalizePromoMediaUrl` · `8642:collectPromoRowsFromDom` · `8666:promoBadgeClass` · `8676:renderPromoLivePreview` · `8739:encodePromoFileForUpload`
- `8792:uploadPromoMediaFile` · `8814:updatePromoCardStatusAndThumb` · `8849:appendPromoCard` · `8995:renderPromoLinks` · `9023:renderAnalyticsAndHealth` · `9358:updateUtmPreview`
- `9488:dedupeSeoTiers` · `9509:renderSeoTierManager` · `9708:normVnAdmin` · `9718:normPhoneAdmin` · `9724:buildAdminProfileMap` · `9738:lookupAdminProfile`
- `9746:isPastVnDateAdmin` · `9758:resolveAdminCampGifts` · `9776:adminSurveyRowRef` · `9791:applySurveyDeltaAdmin` · `9807:reloadSurveyForAdmin` · `9815:reportGiftErrorAdmin`
- `9822:getUnifiedCustomerRows` · `9882:getFilteredCustomers` · `9929:renderCustomers` · `10367:renderArchives` · `10390:renderDrawCycleAndWinners` · `10615:renderHistory`
- `10657:renderPcSync` · `10859:refreshStateFromServer` · `10875:stopPcAutoPoll` · `10882:startPcAutoPoll` · `11029:getAllKnownDesigns` · `11066:renderReplaceTargetSelect`
- `11104:renderReplaceQueue` · `11180:addFilesToReplaceQueue` · `11434:subLog` · `11442:selectedSubMain` · `11447:renderSubPics` · `11518:runSubPicJob`
- `11540:sendSubPic` · `11553:uploadSubPicFiles` · `11659:parseCatCodesInput` · `11674:setCatCodesInput` · `11682:renderCatSelectedCodesPreview` · `11713:renderCatPickerGrid`
- `11831:openCustomerModal`

**API `action` gọi sang Apps Script (45):** `adminAddCustomer`, `adminApplyRecolorHistory`, `adminCheckStorageHealth`, `adminDeleteCustomer`, `adminDeleteRecolorLog`, `adminDeleteSubPic`, `adminGetAll`, `adminLogin`, `adminManageQuickUpload`, `adminProcessSubPics`, `adminPublishEdgeConfig`, `adminPublishQuickUploads`, `adminQuickUploadPrint`, `adminQuickUploadToDrive`, `adminReplaceImage`, `adminRestoreOriginalImage`, `adminRotateFile`, `adminRunDraw`, `adminSaveDemoted`, `adminSaveDrawCycle`, `adminSaveFlashSale`, `adminSaveLuckyControl`, `adminSaveMarketing`, `adminSavePinned`, `adminSavePromoLinks`, `adminSaveStorage`, `adminSaveStudioConfig`, `adminScanDriveProducts`, `adminScanDrivePromos`, `adminSendBirthdayEmails`, `adminSendTestEmail`, `adminToggleDemoteDesign`, `adminTogglePinDesign`, `adminTouchUpdated`, `adminTriggerPcCommand`, `adminUpdateCustomer`, `adminUpdateDesignCategories`, `adminUpdateSiteMeta`, `adminUploadPromoMedia`, `adminUploadSubPic`, `luckyClaimWinnerPrize`, `qlUseCustomGift`, `surveyClaimGift`, `surveyClaimGiftItem`, `surveyGetAll`

## `src/components/SurveyManagerSection.astro` (6903 dòng, 366.3 KB)
_Quầy /ql & Khung quản trị Khảo sát 230K / Thẻ khách / Check-in quà_

**Mốc khung HTML / Tab / Script:**
- `30: [Mục] /ql DEFAULT COUNTER PRIVACY-FIRST WORKSPACE`
- `124: [Mục] MANAGEMENT & STATS WORKSPACE (Inline on /admin; True Full-Screen Window on /ql!)`
- `394: [Mục] SUBTAB 1: CAMPAIGN RESPONSES & FILTERS`
- `395: [Subtab data-svm-panel="checkin"]`
- `544: [Mục] SUBTAB 2: CAMPAIGN & QUESTIONS EDITOR (2-WAY SYNC)`
- `545: [Subtab data-svm-panel="config"]`
- `1246: [Mục] SUBTAB 3: CAMPAIGN HISTORY TABLE (Point 1 & Point 3!)`
- `1247: [Subtab data-svm-panel="campaigns"]`
- `1279: [Mục] SUBTAB 4: TRACKING SOURCE & BIRTHDAY ANALYTICS`
- `1280: [Subtab data-svm-panel="report"]`
- `1401: [Mục] SUBTAB 5: READY-TO-USE LINKS & LIVE QR GENERATOR`
- `1402: [Subtab data-svm-panel="links"]`
- `1526: <style>`
- `1540: <style is:global>`
- `1649: <script>`
- `1787: [Subtab data-svm-panel="config"]`
- `3118: [Route] SINH NHẬT KHÁCH`
- `4393: [Route] DYNAMIC QUESTIONS EDITOR`
- `5518: [Route] PHASE 4: ALWAYS-OPEN INLINE COUNTER CRM ENTRY, MULTI-USE MANUAL GIFTS & SILENT AUTO-SAVE`

**Hàm JS/TS (97 hàm — `dòng:tênHàm`):**
- `1670:setupSurveyManagerSection` · `1753:isMgmtModalOpen` · `1757:isCrmSectionVisible` · `1764:openManagementModal` · `1772:closeManagementModal` · `1849:toast`
- `1855:esc` · `1863:normSearch` · `1873:getAuth` · `1883:canEditSurvey` · `1888:callApi` · `1910:reportClaimError`
- `1916:switchSubtab` · `1953:getSiteBase` · `1957:normalizePhoneDigits` · `1963:formatPhoneHighlight` · `1979:buildSocialHref` · `1987:matchesFlexibleQuery`
- `2042:buildProfileLookupMap` · `2056:findProfileForItem` · `2063:getFilteredResponses` · `2104:getFilteredProfiles` · `2181:renderCampaignSelectorAndHistory` · `2412:buildGiftStatsByCampaign`
- `2442:renderCampaignGiftStatsHtml` · `2466:renderDataWarnings` · `2478:renderKpis` · `2551:populateSourceFilterOptions` · `2568:renderLuckyDrawAlertHtml` · `2638:bindLuckyWinnerButtons`
- `2668:formatVnd` · `2674:splitOfferAndCriteria` · `2696:resolveCampaignGiftsClient` · `2742:isPastVnDate` · `2748:surveyRowPayload` · `2765:renderGiftRowsHtml`
- `2862:bindGiftButtons` · `2912:setWholeCampaignClaim` · `2941:resolveCustomGiftClient` · `2958:computeProfileBenefitSummary` · `3045:customGiftRef` · `3056:claimEverythingForProfile`
- `3121:profileKey` · `3126:findBirthdayGift` · `3131:birthdayGiftText` · `3141:giveBirthdayGift` · `3182:openBirthdayProfile` · `3198:toBirthdayAlertItem`
- `3216:announceSearchBirthdays` · `3222:syncCrmBirthday` · `3248:createProfileCardElement` · `3634:renderQlCounterResults` · `3720:renderAdminCrmSearchResults` · `3811:renderList`
- `4026:firstSourceOf` · `4033:renderBirthdayReport` · `4206:renderReports` · `4297:getCurrentCustomQrContext` · `4306:updateCustomQrPreview` · `4324:renderPresetLinks`
- `4394:flushQuestionsFromDom` · `4421:renderQuestionsEditor` · `4541:updateInternalGiftsSummary` · `4553:flushInternalGiftsFromDom` · `4570:renderInternalGiftsEditor` · `4689:renderConfigFormFromObject`
- `4832:updateOfferPreviewPill` · `4854:refreshLockedVoucherText` · `4870:updateScheduleAndVoucherPreviews` · `5014:renderSurveyEmailImagePills` · `5126:collectConfigPayload` · `5212:setWorkspace`
- `5232:refreshFromServer` · `5633:makeOrderDraftId` · `5637:makeCustomGiftId` · `5641:formatNowHms` · `5647:applyWorkspaceDelta` · `5675:syncCrmGiftUsageFromWorkspace`
- `5692:setCrmSavePill` · `5714:getFilledCrmOrderItems` · `5720:updateCrmEmailHint` · `5746:renderCrmOrderItemsEditor` · `5827:updateCrmPurchasePreview` · `5860:syncMonthFromDobInput`
- `5873:renderCrmPurchaseHistory` · `5910:renderCrmCampaignCheckboxes` · `5962:renderCrmCustomGiftsEditor` · `6091:checkLiveExistingCustomerMatch` · `6121:collectCrmPayload` · `6165:saveCrmLocalDraft`
- `6179:clearCrmLocalDraft` · `6185:canSyncCrmToCloud` · `6197:onCrmFieldChanged` · `6223:triggerCrmSaveNow` · `6401:resetCrmFormState` · `6535:openCrmModal`
- `6559:closeCrmModal`

## `src/components/ShirtInteractiveStudio.astro` (2717 dòng, 120.7 KB)
_Studio đổi màu vải 2D, Bút chỉnh tay, Lưu màu Admin, 3D Catwalk & Camera AR_

**Mốc khung HTML / Tab / Script:**
- `156: [Mục] CUSTOMER & ADMIN: FULL 3-BRUSH RETOUCH & BLUR STUDIO (100% IDENTICAL!)`
- `250: [Mục] ADMIN-ONLY: PERMANENT SHIRT RECOLOR SAVE/RESTORE BAR`
- `350: [Mục] FULL 3D CATWALK + LIVE CAMERA AR MODAL`
- `359: [Mục] Modal Header`
- `403: [Mục] Modal Stage Body`
- `548: <style>`
- `624: <script>`
- `1280: [Route] ADMIN INTERACTIVE BRUSH & BLUR STUDIO`
- `1536: [Route] ADMIN PERMANENT RECOLOR & RESTORE HANDLERS`
- `1652: [Route] PRINT SWAP BOX (DetailPrintSwapDock.astro)`
- `1940: [Route] 3D CATWALK RUNWAY (THREE.JS LAZY LOADED!)`
- `2422: [Route] LIVE CAMERA AR TRY-ON (MEDIAPIPE POSE)`

**Hàm JS/TS (44 hàm — `dòng:tênHàm`):**
- `657:setupShirtInteractiveStudio` · `744:normalizeHexColor` · `755:getAdminToken` · `763:hasPermanentOverride` · `770:resolveTrueOriginalUrl` · `780:syncBrushUIState`
- `812:syncAdminBarUI` · `833:isEn` · `836:toast` · `842:getCurrentImgUrl` · `846:invalidateSourceCache` · `859:buildStorageWithoutOverride`
- `871:ensureSourceCanvas` · `919:tryStudioOverlayComposite` · `952:getFabricMask` · `963:applyShirtColor` · `969:announceShirt` · `977:paintShirtColor`
- `1073:rerenderLiveBrushPreview` · `1123:syncSwatchHighlights` · `1131:renderSwatches` · `1165:downloadCanvasWithWatermark` · `1281:ensureBrushCursor` · `1294:updateStageBrushBanner`
- `1328:setBrushModeActive` · `1366:mapPointerToCanvasXY` · `1375:updateBrushCursorRing` · `1537:persistLocalOverrideInBrowserCache` · `1585:encodeCanvasForPermanentUpload` · `1617:renderHighResPermanentCanvas`
- `1627:loadHighResShirt` · `1656:currentShirt` · `1689:callAdminEndpoint` · `1706:runAdminSavePermanentColor` · `1820:runAdminRestoreOriginal` · `1970:createShirtTextureCanvas`
- `2023:update3DShirtTexture` · `2039:initThreeStudio` · `2440:stopArCamera` · `2454:startArCamera` · `2600:switchStudioModalTab` · `2612:open3dModal`
- `2620:close3dModal` · `2638:applyStudioConfig`

**API `action` gọi sang Apps Script (3):** `adminLogin`, `adminPermanentRecolor`, `adminRestoreOriginalImage`

## `src/config/site.ts` (1117 dòng, 42.8 KB)
_Cấu hình trung tâm, URL Apps Script / R2 CDN, kiểu dữ liệu & giá trị mặc định_

**Exports (31):**
- `3:SynonymRule` · `8:SeoKeywordTiers` · `14:WebsiteDisplayCopyConfig` · `42:DEFAULT_WEBSITE_COPY` · `76:SiteMarketingConfig` · `112:StorageProviderId`
- `114:DefaultStorageConfig` · `126:DEFAULT_STORAGE_CONFIG` · `139:CLOUDINARY_MIRROR` · `145:ShirtColorOption` · `153:SeoCollectionItem` · `163:DEFAULT_SHIRT_COLORS`
- `176:DEFAULT_SEO_COLLECTIONS` · `212:CustomerEmailTemplateItem` · `220:CustomerEmailTemplatesConfig` · `229:SurveyQuestionItem` · `238:SurveyInternalGiftItem` · `245:SurveyCampaignRecord`
- `277:SurveyConfig` · `336:SURVEY_PRESET_SOURCES` · `345:DEFAULT_SURVEY_CONFIG` · `419:DEFAULT_EMAIL_TEMPLATES` · `476:SITE_CONFIG` · `496:DEFAULT_MARKETING_CONFIG`
- `607:PrintZoneId` · `608:BlankShapeType` · `643:BlankGarmentPreset` · `660:PrintOverrideMeta` · `674:CustomPrintStudioConfig` · `725:DEFAULT_BLANK_GARMENTS`
- `1080:DEFAULT_CUSTOM_PRINT_STUDIO_CONFIG`

## `../Cloudflare-CDN/worker-gdrive-cache.js` (454 dòng, 19.0 KB)
_Cloudflare Worker Edge Proxy (/d/, /r2/, /config, /admin/r2-*, /email/send)_

**Mốc khung HTML / Tab / Script:**
- `333: [Route] 3. Route 0: Fast Edge Site Config -> GET /config (~30ms worldwide!)`
- `365: [Route] 5. Route A: Google Drive Image Proxy & Edge Cache -> /d/<fileId>?w=720`
- `417: [Route] 6. Route B: Cloudflare R2 Bucket Direct Serve -> /r2/<key>`

**Hàm JS/TS (4 hàm — `dòng:tênHàm`):**
- `32:corsHeaders` · `42:jsonRes` · `52:isAuthorizedAdmin` · `59:parseSenderField`

