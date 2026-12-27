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

## `src/components/AdminDashboard.astro` (11964 dòng, 675.0 KB)
_Bảng điều khiển /admin & /admin1 (dùng chung 100%)_

**Mốc khung HTML / Tab / Script:**
- `86: [Mục] 1. PASSWORD LOCK SCREEN`
- `88: id="admin-login-screen"`
- `222: [Mục] 2. UNLOCKED ADMIN DASHBOARD`
- `481: [Mục] TAB 1: OVERVIEW`
- `482: [Panel data-adm-panel="overview"]`
- `701: [Mục] TAB 1A: OPENING CAMPAIGN SURVEY 230K & 1-TAP COUNTER CHECK-IN`
- `702: [Panel data-adm-panel="survey"]`
- `706: [Mục] TAB 1B: PINNED TOP DESIGNS & ADMIN HEART (SHEET 05 B32:B33)`
- `707: [Panel data-adm-panel="pinned"]`
- `840: [Mục] SECTION 2: SILENT DEMOTE TO BOTTOM GROUP (NO STARS / NO BADGES ON PUBLIC WEBSITE!)`
- `936: [Mục] TAB 1C: 3-PROVIDER STORAGE SWITCH + STUDIO 3D/AR & COLORS (SHEET 05 & 09)`
- `937: [Panel data-adm-panel="storage3d"]`
- `1366: [Mục] TAB 1D: QUICK UPLOAD (AUTO-ROUTES MAIN + SUB-PIC + 2D PRINT!)`
- `1367: [Panel data-adm-panel="quickupload"]`
- `1409: [Mục] Step 1: Select Files / Folder & Default Category`
- `1595: [Mục] TAB 2: LUCKY DRAW CONTROL (SHEET 02)`
- `1596: [Panel data-adm-panel="lucky"] (#adm-lucky-form)`
- `2234: [Mục] TAB 3: MARKETING, SEO & SYNONYMS (SHEET 03)`
- `2235: [Panel data-adm-panel="marketing"] (#adm-marketing-form)`
- `2736: [Mục] TAB 3B: FLOATING AFFILIATE / KOL / SHOPEE / TIKTOK (SHEET 07)`
- `2737: [Panel data-adm-panel="promos"]`
- `2843: [Mục] TAB 3C: SMART ANALYTICS, AI MARKETING COACH & UTM BUILDER (SHEET 08)`
- `2844: [Panel data-adm-panel="insights"]`
- `3155: [Mục] TAB 3D: ORDERS & DEPOSITS (SHEET 16)`
- `3158: [Mục] TAB 4: CUSTOMERS & ARCHIVES (SHEET 01, 06, 11, 12, 15, 16)`
- `3159: [Panel data-adm-panel="customers"]`
- `3350: [Mục] TAB 5: DRAW HISTORY, 1-YEAR CYCLE & WINNERS CLAIM LIST (SHEET 04)`
- `3351: [Panel data-adm-panel="history"]`
- `3495: [Mục] TAB 6: CHANGE-PIC, WEB REPLACE IMAGE & BATCH STYLE EDITOR`
- `3496: [Panel data-adm-panel="pcsync"]`
- `3968: [Mục] TAB 7: NON-IT OWNER HANDBOOK`
- `3969: [Panel data-adm-panel="guide"]`
- `4153: [Mục] MODAL: SAFE RE-AUTH (PRESERVES ALL UNSAVED FORM DATA!)`
- `4155: id="reauth-modal"`
- `4187: [Mục] MODAL: ADD / EDIT CUSTOMER`
- `4411: <style>`
- `4448: <script>`
- `4968: [Route] LOGIN`
- `5001: [Route] RENDER FUNCTIONS`
- `5037: [Route] MULTI-STYLE SELECTOR ROWS HELPER (UPLOAD NHANH & SỬA PHÂN LOẠI)`
- `5142: [Route] QUICK UPLOAD PANEL (AUTO-ROUTED: MAIN / SUB-PIC / 2D PRINT)`
- `5995: [Route] PINNED TOP DESIGNS PANEL`
- `6029: [Panel data-adm-panel="pinned"]`
- `6366: [Route] 3-PROVIDER STORAGE + STUDIO 3D/AR PANEL`
- `6434: [Route] KHO ẢNH: KIỂM TRA THẬT & BÁO CÁO ĐỎ`
- `6914: [Route] PRINT LIBRARY & 3D BLANK GARMENT STUDIO (utils/admin-print-studio.ts)`
- `6993: [Route] RECOLOR HISTORY, STATS & 1-CLICK RESTORE PANEL`
- `8637: [Route] FLOATING PROMO / KOL LINKS (SHEET 07)`
- `9039: [Route] ANALYTICS, AI COACH & UTM BUILDER`
- `9502: [Route] 3-TIER INTERNATIONAL SEO KEYWORD MANAGER`
- `9724: [Route] CUSTOMERS TABLE (FLEXIBLE MULTI-FORMAT SEARCH + MULTI-CAMPAIGN PERKS)`
- `10689: [Route] SAVE HANDLERS & ACTIONS`
- `11029: [Route] WEB REPLACE IMAGE (PRESERVES KEYWORDS & STYLES 100% — MAIN + SUB-PIC + 2D PRINT!)`
- `11438: [Route] SUB-PICTURES ("ảnh phụ")`
- `11675: [Route] BATCH STYLE / CATEGORY EDITOR (WEB + SHEET 09 DROPDOWNS)`
- `11840: [Route] CUSTOMER ADD / EDIT MODAL`

**Hàm JS/TS (139 hàm — `dòng:tênHàm`):**
- `4497:setupAdminDashboard` · `4555:isEn` · `4559:clearPublicSiteCaches` · `4565:saveAdminStateCache` · `4574:getValidEdgeWorkerUrl` · `4583:buildCompactEdgePayload`
- `4650:checkEdgeConfigHealth` · `4676:publishEdgeConfig` · `4754:showBanner` · `4771:toast` · `4779:esc` · `4787:normalizeCode`
- `4799:promptSafeReauth` · `4865:apiPost` · `4900:showUnlocked` · `4922:handleLogout` · `4937:switchTab` · `5002:renderAll`
- `5038:getStyleOptionsHtml` · `5045:getSelectedStylesFromContainer` · `5063:syncStylePreviewPills` · `5080:renumberStyleRows` · `5089:addStyleSelectRow` · `5121:initStyleRowsContainer`
- `5163:extractStemSimple` · `5167:extractExplicitCodeFromName` · `5183:sanitizeCleanCodeFromFilename` · `5197:classifyWebUploadFile` · `5254:detectCategoryFromRelPath` · `5269:buildExistingDuplicateSets`
- `5313:revalidateQuickQueue` · `5394:showDuplicateAlertBanner` · `5408:compressImageToWebpBase64` · `5463:renderQuickQueue` · `5564:addFilesToQuickQueue` · `5608:renderQuickUploadsPanel`
- `5999:printPicture` · `6010:getPinPageItems` · `6020:renderPinPageCounts` · `6028:renderPinPage` · `6046:showPinPage` · `6057:renderPinnedCards`
- `6114:renderDemotedSection` · `6237:renderPinnedPanel` · `6252:showAddedPins` · `6259:addCodesToDemoted` · `6312:addCodesToPinned` · `6367:appendColorRow`
- `6383:appendSeoCollectionRow` · `6406:checkStorageDomainWarnings` · `6447:storeStatus` · `6451:testStores` · `6479:askSheetToCheckStores` · `6506:mirrorNewPictures`
- `6516:refreshStorageReport` · `6542:storeVerdict` · `6552:renderStorageReport` · `6673:renderStorageAndStudioPanel` · `6996:getEffectiveRecolorItems` · `7026:computeLocalRecolorStats`
- `7062:syncAdminLocalOverrideHint` · `7073:resolveDesignDetailHref` · `7091:renderRecolorHistoryPanel` · `7344:renderOverview` · `7404:renderSurveyAdminTab` · `7495:renderInlineImagePills`
- `7518:flushActiveEmailInputsToState` · `7536:renderEmailSummaryTable` · `7556:loadEmailTabIntoInputs` · `7587:renderModalImageThumbs` · `7626:renderEmailLivePreview` · `7867:loadEmailTabIntoModal`
- `7899:syncModalInputsToStateAndPreview` · `7930:openEmailPreviewModal` · `7942:closeEmailPreviewModal` · `7961:buildCatalogImageUrlForEmail` · `7969:renderEmailCatalogPicker` · `8049:sendEmailTestRequest`
- `8226:announceBirthdayAuto` · `8267:updateWinWarning` · `8308:renderLuckyForm` · `8420:updateBannerPreview` · `8429:updateHotKwPreview` · `8439:appendSynonymRow`
- `8454:renderMarketingForm` · `8556:readWebCopyKeep` · `8564:keepWebCopyText` · `8572:setupWebCopyHideButtons` · `8602:refreshWebCopyHideButton` · `8616:updateFlashSalePreview`
- `8638:normalizePromoTargetUrl` · `8647:normalizePromoMediaUrl` · `8659:collectPromoRowsFromDom` · `8683:promoBadgeClass` · `8693:renderPromoLivePreview` · `8756:encodePromoFileForUpload`
- `8809:uploadPromoMediaFile` · `8831:updatePromoCardStatusAndThumb` · `8866:appendPromoCard` · `9012:renderPromoLinks` · `9040:renderAnalyticsAndHealth` · `9375:updateUtmPreview`
- `9505:dedupeSeoTiers` · `9526:renderSeoTierManager` · `9725:normVnAdmin` · `9735:normPhoneAdmin` · `9741:buildAdminProfileMap` · `9755:lookupAdminProfile`
- `9763:isPastVnDateAdmin` · `9775:resolveAdminCampGifts` · `9793:adminSurveyRowRef` · `9808:applySurveyDeltaAdmin` · `9824:reloadSurveyForAdmin` · `9832:reportGiftErrorAdmin`
- `9839:getUnifiedCustomerRows` · `9899:getFilteredCustomers` · `9946:renderCustomers` · `10384:renderArchives` · `10407:renderDrawCycleAndWinners` · `10632:renderHistory`
- `10674:renderPcSync` · `10876:refreshStateFromServer` · `10892:stopPcAutoPoll` · `10899:startPcAutoPoll` · `11046:getAllKnownDesigns` · `11083:renderReplaceTargetSelect`
- `11121:renderReplaceQueue` · `11197:addFilesToReplaceQueue` · `11451:subLog` · `11459:selectedSubMain` · `11464:renderSubPics` · `11535:runSubPicJob`
- `11557:sendSubPic` · `11570:uploadSubPicFiles` · `11676:parseCatCodesInput` · `11691:setCatCodesInput` · `11699:renderCatSelectedCodesPreview` · `11730:renderCatPickerGrid`
- `11848:openCustomerModal`

**API `action` gọi sang Apps Script (45):** `adminAddCustomer`, `adminApplyRecolorHistory`, `adminCheckStorageHealth`, `adminDeleteCustomer`, `adminDeleteRecolorLog`, `adminDeleteSubPic`, `adminGetAll`, `adminLogin`, `adminManageQuickUpload`, `adminProcessSubPics`, `adminPublishEdgeConfig`, `adminPublishQuickUploads`, `adminQuickUploadPrint`, `adminQuickUploadToDrive`, `adminReplaceImage`, `adminRestoreOriginalImage`, `adminRotateFile`, `adminRunDraw`, `adminSaveDemoted`, `adminSaveDrawCycle`, `adminSaveFlashSale`, `adminSaveLuckyControl`, `adminSaveMarketing`, `adminSavePinned`, `adminSavePromoLinks`, `adminSaveStorage`, `adminSaveStudioConfig`, `adminScanDriveProducts`, `adminScanDrivePromos`, `adminSendBirthdayEmails`, `adminSendTestEmail`, `adminToggleDemoteDesign`, `adminTogglePinDesign`, `adminTouchUpdated`, `adminTriggerPcCommand`, `adminUpdateCustomer`, `adminUpdateDesignCategories`, `adminUpdateSiteMeta`, `adminUploadPromoMedia`, `adminUploadSubPic`, `luckyClaimWinnerPrize`, `qlUseCustomGift`, `surveyClaimGift`, `surveyClaimGiftItem`, `surveyGetAll`

## `src/components/SurveyManagerSection.astro` (6900 dòng, 366.6 KB)
_Quầy /ql & Khung quản trị Khảo sát 230K / Thẻ khách / Check-in quà_

**Mốc khung HTML / Tab / Script:**
- `30: [Mục] /ql DEFAULT COUNTER PRIVACY-FIRST WORKSPACE`
- `124: [Mục] MANAGEMENT & STATS WORKSPACE (Inline on /admin; True Full-Screen Window on /ql!)`
- `404: [Mục] SUBTAB 1: CAMPAIGN RESPONSES & FILTERS`
- `405: [Subtab data-svm-panel="checkin"]`
- `554: [Mục] SUBTAB 2: CAMPAIGN & QUESTIONS EDITOR (2-WAY SYNC)`
- `555: [Subtab data-svm-panel="config"]`
- `1256: [Mục] SUBTAB 3: CAMPAIGN HISTORY TABLE (Point 1 & Point 3!)`
- `1257: [Subtab data-svm-panel="campaigns"]`
- `1289: [Mục] SUBTAB 4: TRACKING SOURCE & BIRTHDAY ANALYTICS`
- `1290: [Subtab data-svm-panel="report"]`
- `1411: [Mục] SUBTAB 5: READY-TO-USE LINKS & LIVE QR GENERATOR`
- `1412: [Subtab data-svm-panel="links"]`
- `1537: <style is:global>`
- `1646: <script>`
- `1784: [Subtab data-svm-panel="config"]`
- `3115: [Route] SINH NHẬT KHÁCH`
- `4390: [Route] DYNAMIC QUESTIONS EDITOR`
- `5515: [Route] PHASE 4: ALWAYS-OPEN INLINE COUNTER CRM ENTRY, MULTI-USE MANUAL GIFTS & SILENT AUTO-SAVE`

**Hàm JS/TS (97 hàm — `dòng:tênHàm`):**
- `1667:setupSurveyManagerSection` · `1750:isMgmtModalOpen` · `1754:isCrmSectionVisible` · `1761:openManagementModal` · `1769:closeManagementModal` · `1846:toast`
- `1852:esc` · `1860:normSearch` · `1870:getAuth` · `1880:canEditSurvey` · `1885:callApi` · `1907:reportClaimError`
- `1913:switchSubtab` · `1950:getSiteBase` · `1954:normalizePhoneDigits` · `1960:formatPhoneHighlight` · `1976:buildSocialHref` · `1984:matchesFlexibleQuery`
- `2039:buildProfileLookupMap` · `2053:findProfileForItem` · `2060:getFilteredResponses` · `2101:getFilteredProfiles` · `2178:renderCampaignSelectorAndHistory` · `2409:buildGiftStatsByCampaign`
- `2439:renderCampaignGiftStatsHtml` · `2463:renderDataWarnings` · `2475:renderKpis` · `2548:populateSourceFilterOptions` · `2565:renderLuckyDrawAlertHtml` · `2635:bindLuckyWinnerButtons`
- `2665:formatVnd` · `2671:splitOfferAndCriteria` · `2693:resolveCampaignGiftsClient` · `2739:isPastVnDate` · `2745:surveyRowPayload` · `2762:renderGiftRowsHtml`
- `2859:bindGiftButtons` · `2909:setWholeCampaignClaim` · `2938:resolveCustomGiftClient` · `2955:computeProfileBenefitSummary` · `3042:customGiftRef` · `3053:claimEverythingForProfile`
- `3118:profileKey` · `3123:findBirthdayGift` · `3128:birthdayGiftText` · `3138:giveBirthdayGift` · `3179:openBirthdayProfile` · `3195:toBirthdayAlertItem`
- `3213:announceSearchBirthdays` · `3219:syncCrmBirthday` · `3245:createProfileCardElement` · `3631:renderQlCounterResults` · `3717:renderAdminCrmSearchResults` · `3808:renderList`
- `4023:firstSourceOf` · `4030:renderBirthdayReport` · `4203:renderReports` · `4294:getCurrentCustomQrContext` · `4303:updateCustomQrPreview` · `4321:renderPresetLinks`
- `4391:flushQuestionsFromDom` · `4418:renderQuestionsEditor` · `4538:updateInternalGiftsSummary` · `4550:flushInternalGiftsFromDom` · `4567:renderInternalGiftsEditor` · `4686:renderConfigFormFromObject`
- `4829:updateOfferPreviewPill` · `4851:refreshLockedVoucherText` · `4867:updateScheduleAndVoucherPreviews` · `5011:renderSurveyEmailImagePills` · `5123:collectConfigPayload` · `5209:setWorkspace`
- `5229:refreshFromServer` · `5630:makeOrderDraftId` · `5634:makeCustomGiftId` · `5638:formatNowHms` · `5644:applyWorkspaceDelta` · `5672:syncCrmGiftUsageFromWorkspace`
- `5689:setCrmSavePill` · `5711:getFilledCrmOrderItems` · `5717:updateCrmEmailHint` · `5743:renderCrmOrderItemsEditor` · `5824:updateCrmPurchasePreview` · `5857:syncMonthFromDobInput`
- `5870:renderCrmPurchaseHistory` · `5907:renderCrmCampaignCheckboxes` · `5959:renderCrmCustomGiftsEditor` · `6088:checkLiveExistingCustomerMatch` · `6118:collectCrmPayload` · `6162:saveCrmLocalDraft`
- `6176:clearCrmLocalDraft` · `6182:canSyncCrmToCloud` · `6194:onCrmFieldChanged` · `6220:triggerCrmSaveNow` · `6398:resetCrmFormState` · `6532:openCrmModal`
- `6556:closeCrmModal`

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

