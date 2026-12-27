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

## `src/components/AdminDashboard.astro` (11955 dòng, 668.8 KB)
_Bảng điều khiển /admin & /admin1 (dùng chung 100%)_

**Mốc khung HTML / Tab / Script:**
- `86: [Mục] 1. PASSWORD LOCK SCREEN`
- `88: id="admin-login-screen"`
- `222: [Mục] 2. UNLOCKED ADMIN DASHBOARD`
- `475: [Mục] TAB 1: OVERVIEW`
- `476: [Panel data-adm-panel="overview"]`
- `695: [Mục] TAB 1A: OPENING CAMPAIGN SURVEY 230K & 1-TAP COUNTER CHECK-IN`
- `696: [Panel data-adm-panel="survey"]`
- `700: [Mục] TAB 1B: PINNED TOP DESIGNS & ADMIN HEART (SHEET 05 B32:B33)`
- `701: [Panel data-adm-panel="pinned"]`
- `834: [Mục] SECTION 2: SILENT DEMOTE TO BOTTOM GROUP (NO STARS / NO BADGES ON PUBLIC WEBSITE!)`
- `930: [Mục] TAB 1C: 3-PROVIDER STORAGE SWITCH + STUDIO 3D/AR & COLORS (SHEET 05 & 09)`
- `931: [Panel data-adm-panel="storage3d"]`
- `1360: [Mục] TAB 1D: QUICK UPLOAD (AUTO-ROUTES MAIN + SUB-PIC + 2D PRINT!)`
- `1361: [Panel data-adm-panel="quickupload"]`
- `1403: [Mục] Step 1: Select Files / Folder & Default Category`
- `1589: [Mục] TAB 2: LUCKY DRAW CONTROL (SHEET 02)`
- `1590: [Panel data-adm-panel="lucky"] (#adm-lucky-form)`
- `2228: [Mục] TAB 3: MARKETING, SEO & SYNONYMS (SHEET 03)`
- `2229: [Panel data-adm-panel="marketing"] (#adm-marketing-form)`
- `2730: [Mục] TAB 3B: FLOATING AFFILIATE / KOL / SHOPEE / TIKTOK (SHEET 07)`
- `2731: [Panel data-adm-panel="promos"]`
- `2837: [Mục] TAB 3C: SMART ANALYTICS, AI MARKETING COACH & UTM BUILDER (SHEET 08)`
- `2838: [Panel data-adm-panel="insights"]`
- `3149: [Mục] TAB 4: CUSTOMERS & ARCHIVES (SHEET 01, 06, 11, 12, 15, 16)`
- `3150: [Panel data-adm-panel="customers"]`
- `3338: [Mục] TAB 5: DRAW HISTORY, 1-YEAR CYCLE & WINNERS CLAIM LIST (SHEET 04)`
- `3339: [Panel data-adm-panel="history"]`
- `3483: [Mục] TAB 6: CHANGE-PIC, WEB REPLACE IMAGE & BATCH STYLE EDITOR`
- `3484: [Panel data-adm-panel="pcsync"]`
- `3956: [Mục] TAB 7: NON-IT OWNER HANDBOOK`
- `3957: [Panel data-adm-panel="guide"]`
- `4141: [Mục] MODAL: SAFE RE-AUTH (PRESERVES ALL UNSAVED FORM DATA!)`
- `4143: id="reauth-modal"`
- `4175: [Mục] MODAL: ADD / EDIT CUSTOMER`
- `4399: <style>`
- `4437: <script>`
- `4958: [Route] LOGIN`
- `4991: [Route] RENDER FUNCTIONS`
- `5027: [Route] MULTI-STYLE SELECTOR ROWS HELPER (UPLOAD NHANH & SỬA PHÂN LOẠI)`
- `5132: [Route] QUICK UPLOAD PANEL (AUTO-ROUTED: MAIN / SUB-PIC / 2D PRINT)`
- `5985: [Route] PINNED TOP DESIGNS PANEL`
- `6019: [Panel data-adm-panel="pinned"]`
- `6356: [Route] 3-PROVIDER STORAGE + STUDIO 3D/AR PANEL`
- `6424: [Route] KHO ẢNH: KIỂM TRA THẬT & BÁO CÁO ĐỎ`
- `6904: [Route] PRINT LIBRARY & 3D BLANK GARMENT STUDIO (utils/admin-print-studio.ts)`
- `6984: [Route] RECOLOR HISTORY, STATS & 1-CLICK RESTORE PANEL`
- `8628: [Route] FLOATING PROMO / KOL LINKS (SHEET 07)`
- `9030: [Route] ANALYTICS, AI COACH & UTM BUILDER`
- `9493: [Route] 3-TIER INTERNATIONAL SEO KEYWORD MANAGER`
- `9715: [Route] CUSTOMERS TABLE (FLEXIBLE MULTI-FORMAT SEARCH + MULTI-CAMPAIGN PERKS)`
- `10680: [Route] SAVE HANDLERS & ACTIONS`
- `11020: [Route] WEB REPLACE IMAGE (PRESERVES KEYWORDS & STYLES 100% — MAIN + SUB-PIC + 2D PRINT!)`
- `11429: [Route] SUB-PICTURES ("ảnh phụ")`
- `11666: [Route] BATCH STYLE / CATEGORY EDITOR (WEB + SHEET 09 DROPDOWNS)`
- `11831: [Route] CUSTOMER ADD / EDIT MODAL`

**Hàm JS/TS (139 hàm — `dòng:tênHàm`):**
- `4486:setupAdminDashboard` · `4544:isEn` · `4548:clearPublicSiteCaches` · `4554:saveAdminStateCache` · `4563:getValidEdgeWorkerUrl` · `4572:buildCompactEdgePayload`
- `4639:checkEdgeConfigHealth` · `4665:publishEdgeConfig` · `4743:showBanner` · `4760:toast` · `4768:esc` · `4776:normalizeCode`
- `4788:promptSafeReauth` · `4854:apiPost` · `4889:showUnlocked` · `4911:handleLogout` · `4926:switchTab` · `4992:renderAll`
- `5028:getStyleOptionsHtml` · `5035:getSelectedStylesFromContainer` · `5053:syncStylePreviewPills` · `5070:renumberStyleRows` · `5079:addStyleSelectRow` · `5111:initStyleRowsContainer`
- `5153:extractStemSimple` · `5157:extractExplicitCodeFromName` · `5173:sanitizeCleanCodeFromFilename` · `5187:classifyWebUploadFile` · `5244:detectCategoryFromRelPath` · `5259:buildExistingDuplicateSets`
- `5303:revalidateQuickQueue` · `5384:showDuplicateAlertBanner` · `5398:compressImageToWebpBase64` · `5453:renderQuickQueue` · `5554:addFilesToQuickQueue` · `5598:renderQuickUploadsPanel`
- `5989:printPicture` · `6000:getPinPageItems` · `6010:renderPinPageCounts` · `6018:renderPinPage` · `6036:showPinPage` · `6047:renderPinnedCards`
- `6104:renderDemotedSection` · `6227:renderPinnedPanel` · `6242:showAddedPins` · `6249:addCodesToDemoted` · `6302:addCodesToPinned` · `6357:appendColorRow`
- `6373:appendSeoCollectionRow` · `6396:checkStorageDomainWarnings` · `6437:storeStatus` · `6441:testStores` · `6469:askSheetToCheckStores` · `6496:mirrorNewPictures`
- `6506:refreshStorageReport` · `6532:storeVerdict` · `6542:renderStorageReport` · `6663:renderStorageAndStudioPanel` · `6987:getEffectiveRecolorItems` · `7017:computeLocalRecolorStats`
- `7053:syncAdminLocalOverrideHint` · `7064:resolveDesignDetailHref` · `7082:renderRecolorHistoryPanel` · `7335:renderOverview` · `7395:renderSurveyAdminTab` · `7486:renderInlineImagePills`
- `7509:flushActiveEmailInputsToState` · `7527:renderEmailSummaryTable` · `7547:loadEmailTabIntoInputs` · `7578:renderModalImageThumbs` · `7617:renderEmailLivePreview` · `7858:loadEmailTabIntoModal`
- `7890:syncModalInputsToStateAndPreview` · `7921:openEmailPreviewModal` · `7933:closeEmailPreviewModal` · `7952:buildCatalogImageUrlForEmail` · `7960:renderEmailCatalogPicker` · `8040:sendEmailTestRequest`
- `8217:announceBirthdayAuto` · `8258:updateWinWarning` · `8299:renderLuckyForm` · `8411:updateBannerPreview` · `8420:updateHotKwPreview` · `8430:appendSynonymRow`
- `8445:renderMarketingForm` · `8547:readWebCopyKeep` · `8555:keepWebCopyText` · `8563:setupWebCopyHideButtons` · `8593:refreshWebCopyHideButton` · `8607:updateFlashSalePreview`
- `8629:normalizePromoTargetUrl` · `8638:normalizePromoMediaUrl` · `8650:collectPromoRowsFromDom` · `8674:promoBadgeClass` · `8684:renderPromoLivePreview` · `8747:encodePromoFileForUpload`
- `8800:uploadPromoMediaFile` · `8822:updatePromoCardStatusAndThumb` · `8857:appendPromoCard` · `9003:renderPromoLinks` · `9031:renderAnalyticsAndHealth` · `9366:updateUtmPreview`
- `9496:dedupeSeoTiers` · `9517:renderSeoTierManager` · `9716:normVnAdmin` · `9726:normPhoneAdmin` · `9732:buildAdminProfileMap` · `9746:lookupAdminProfile`
- `9754:isPastVnDateAdmin` · `9766:resolveAdminCampGifts` · `9784:adminSurveyRowRef` · `9799:applySurveyDeltaAdmin` · `9815:reloadSurveyForAdmin` · `9823:reportGiftErrorAdmin`
- `9830:getUnifiedCustomerRows` · `9890:getFilteredCustomers` · `9937:renderCustomers` · `10375:renderArchives` · `10398:renderDrawCycleAndWinners` · `10623:renderHistory`
- `10665:renderPcSync` · `10867:refreshStateFromServer` · `10883:stopPcAutoPoll` · `10890:startPcAutoPoll` · `11037:getAllKnownDesigns` · `11074:renderReplaceTargetSelect`
- `11112:renderReplaceQueue` · `11188:addFilesToReplaceQueue` · `11442:subLog` · `11450:selectedSubMain` · `11455:renderSubPics` · `11526:runSubPicJob`
- `11548:sendSubPic` · `11561:uploadSubPicFiles` · `11667:parseCatCodesInput` · `11682:setCatCodesInput` · `11690:renderCatSelectedCodesPreview` · `11721:renderCatPickerGrid`
- `11839:openCustomerModal`

**API `action` gọi sang Apps Script (45):** `adminAddCustomer`, `adminApplyRecolorHistory`, `adminCheckStorageHealth`, `adminDeleteCustomer`, `adminDeleteRecolorLog`, `adminDeleteSubPic`, `adminGetAll`, `adminLogin`, `adminManageQuickUpload`, `adminProcessSubPics`, `adminPublishEdgeConfig`, `adminPublishQuickUploads`, `adminQuickUploadPrint`, `adminQuickUploadToDrive`, `adminReplaceImage`, `adminRestoreOriginalImage`, `adminRotateFile`, `adminRunDraw`, `adminSaveDemoted`, `adminSaveDrawCycle`, `adminSaveFlashSale`, `adminSaveLuckyControl`, `adminSaveMarketing`, `adminSavePinned`, `adminSavePromoLinks`, `adminSaveStorage`, `adminSaveStudioConfig`, `adminScanDriveProducts`, `adminScanDrivePromos`, `adminSendBirthdayEmails`, `adminSendTestEmail`, `adminToggleDemoteDesign`, `adminTogglePinDesign`, `adminTouchUpdated`, `adminTriggerPcCommand`, `adminUpdateCustomer`, `adminUpdateDesignCategories`, `adminUpdateSiteMeta`, `adminUploadPromoMedia`, `adminUploadSubPic`, `luckyClaimWinnerPrize`, `qlUseCustomGift`, `surveyClaimGift`, `surveyClaimGiftItem`, `surveyGetAll`

## `src/components/SurveyManagerSection.astro` (7640 dòng, 403.3 KB)
_Quầy /ql & Khung quản trị Khảo sát 230K / Thẻ khách / Check-in quà_

**Mốc khung HTML / Tab / Script:**
- `30: [Mục] /ql DEFAULT COUNTER PRIVACY-FIRST WORKSPACE`
- `121: [Mục] MANAGEMENT & STATS WORKSPACE (Inline on /admin; True Full-Screen Window on /ql!)`
- `401: [Mục] SUBTAB 1: CAMPAIGN RESPONSES & FILTERS`
- `402: [Subtab data-svm-panel="checkin"]`
- `551: [Mục] SUBTAB 2: CAMPAIGN & QUESTIONS EDITOR (2-WAY SYNC)`
- `552: [Subtab data-svm-panel="config"]`
- `1260: [Mục] SUBTAB 3: CAMPAIGN HISTORY TABLE (Point 1 & Point 3!)`
- `1261: [Subtab data-svm-panel="campaigns"]`
- `1293: [Mục] SUBTAB 4: TRACKING SOURCE & BIRTHDAY ANALYTICS`
- `1294: [Subtab data-svm-panel="report"]`
- `1415: [Mục] SUBTAB 5: READY-TO-USE LINKS & LIVE QR GENERATOR`
- `1416: [Subtab data-svm-panel="links"]`
- `1541: <style is:global>`
- `1650: <script>`
- `1793: [Subtab data-svm-panel="config"]`
- `3124: [Route] SINH NHẬT KHÁCH`
- `4563: [Route] DYNAMIC QUESTIONS EDITOR`
- `5689: [Route] PHASE 4: ALWAYS-OPEN INLINE COUNTER CRM ENTRY, MULTI-USE MANUAL GIFTS & SILENT AUTO-SAVE`
- `6642: [Route] KHÁCH LƯU TẠM: cất khách đang nhập dở, phục vụ khách khác, quay lại nhập tiếp`

**Hàm JS/TS (132 hàm — `dòng:tênHàm`):**
- `1671:setupSurveyManagerSection` · `1754:isMgmtModalOpen` · `1758:isCrmSectionVisible` · `1765:openManagementModal` · `1773:closeManagementModal` · `1855:toast`
- `1861:esc` · `1869:normSearch` · `1879:getAuth` · `1889:canEditSurvey` · `1894:callApi` · `1916:reportClaimError`
- `1922:switchSubtab` · `1959:getSiteBase` · `1963:normalizePhoneDigits` · `1969:formatPhoneHighlight` · `1985:buildSocialHref` · `1993:matchesFlexibleQuery`
- `2048:buildProfileLookupMap` · `2062:findProfileForItem` · `2069:getFilteredResponses` · `2110:getFilteredProfiles` · `2187:renderCampaignSelectorAndHistory` · `2418:buildGiftStatsByCampaign`
- `2448:renderCampaignGiftStatsHtml` · `2472:renderDataWarnings` · `2484:renderKpis` · `2557:populateSourceFilterOptions` · `2574:renderLuckyDrawAlertHtml` · `2644:bindLuckyWinnerButtons`
- `2674:formatVnd` · `2680:splitOfferAndCriteria` · `2702:resolveCampaignGiftsClient` · `2748:isPastVnDate` · `2754:surveyRowPayload` · `2771:renderGiftRowsHtml`
- `2868:bindGiftButtons` · `2918:setWholeCampaignClaim` · `2947:resolveCustomGiftClient` · `2964:computeProfileBenefitSummary` · `3051:customGiftRef` · `3062:claimEverythingForProfile`
- `3127:profileKey` · `3132:findBirthdayGift` · `3137:birthdayGiftText` · `3147:giveBirthdayGift` · `3189:openBirthdayProfile` · `3205:toBirthdayAlertItem`
- `3223:announceSearchBirthdays` · `3229:syncCrmBirthday` · `3256:splitCustomerNotes` · `3260:createProfileCardElement` · `3709:applyResultsCollapse` · `3733:collapseSearchResults`
- `3739:cancelAutoOpen` · `3744:clearCustomerSearch` · `3753:queueAutoOpen` · `3769:createSearchHitRow` · `3793:renderQlCounterResults` · `3884:renderAdminCrmSearchResults`
- `3981:renderList` · `4196:firstSourceOf` · `4203:renderBirthdayReport` · `4376:renderReports` · `4467:getCurrentCustomQrContext` · `4476:updateCustomQrPreview`
- `4494:renderPresetLinks` · `4564:flushQuestionsFromDom` · `4591:renderQuestionsEditor` · `4711:updateInternalGiftsSummary` · `4723:flushInternalGiftsFromDom` · `4740:renderInternalGiftsEditor`
- `4859:renderConfigFormFromObject` · `5002:updateOfferPreviewPill` · `5024:refreshLockedVoucherText` · `5040:updateScheduleAndVoucherPreviews` · `5184:renderSurveyEmailImagePills` · `5296:collectConfigPayload`
- `5382:setWorkspace` · `5403:refreshFromServer` · `5828:makeOrderDraftId` · `5832:makeCustomGiftId` · `5836:formatNowHms` · `5842:applyWorkspaceDelta`
- `5871:syncCrmGiftUsageFromWorkspace` · `5888:setCrmSavePill` · `5910:getFilledCrmOrderItems` · `5916:updateCrmEmailHint` · `5942:renderCrmOrderItemsEditor` · `6023:updateCrmPurchasePreview`
- `6056:syncMonthFromDobInput` · `6069:renderCrmPurchaseHistory` · `6121:renderCrmCampaignCheckboxes` · `6173:renderCrmCustomGiftsEditor` · `6302:checkLiveExistingCustomerMatch` · `6332:collectCrmPayload`
- `6377:saveCrmLocalDraft` · `6392:clearCrmLocalDraft` · `6398:canSyncCrmToCloud` · `6410:onCrmFieldChanged` · `6436:triggerCrmSaveNow` · `6619:runQueuedCrmSaves`
- `6633:recomputeCrmBaseTotals` · `6657:readHeld` · `6666:writeHeld` · `6677:addHeld` · `6681:payloadHasContent` · `6687:snapshotCurrentCustomer`
- `6700:leaveCurrentCustomer` · `6715:linkSavedIds` · `6738:flushHeldCustomers` · `6773:renderHeldCustomers` · `6817:resumeHeldCustomer` · `6830:restoreCustomerToForm`
- `6892:renderCrmOverview` · `6914:refreshCrmFormViews` · `6927:applyCrmFormHeader` · `6961:formHasOrder` · `6967:loadOrderIntoForm` · `7004:ensureCrmSaved`
- `7015:switchOrderSameCustomer` · `7035:scrollToCrm` · `7056:openCustomerForWork` · `7069:openBlankCrmForm` · `7078:closeCurrentCustomer` · `7086:holdCurrentCustomer`
- `7103:commitPendingNote` · `7117:stashRecoverableDraft` · `7125:readLocalDraft` · `7145:resetCrmFormState` · `7267:openCrmModal` · `7295:closeCrmModal`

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

