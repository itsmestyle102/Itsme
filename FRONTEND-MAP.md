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

## `src/components/AdminDashboard.astro` (11885 dòng, 665.6 KB)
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
- `3268: [Mục] TAB 5: DRAW HISTORY, 1-YEAR CYCLE & WINNERS CLAIM LIST (SHEET 04)`
- `3269: [Panel data-adm-panel="history"]`
- `3413: [Mục] TAB 6: CHANGE-PIC, WEB REPLACE IMAGE & BATCH STYLE EDITOR`
- `3414: [Panel data-adm-panel="pcsync"]`
- `3886: [Mục] TAB 7: NON-IT OWNER HANDBOOK`
- `3887: [Panel data-adm-panel="guide"]`
- `4071: [Mục] MODAL: SAFE RE-AUTH (PRESERVES ALL UNSAVED FORM DATA!)`
- `4073: id="reauth-modal"`
- `4105: [Mục] MODAL: ADD / EDIT CUSTOMER`
- `4329: <style>`
- `4367: <script>`
- `4888: [Route] LOGIN`
- `4921: [Route] RENDER FUNCTIONS`
- `4957: [Route] MULTI-STYLE SELECTOR ROWS HELPER (UPLOAD NHANH & SỬA PHÂN LOẠI)`
- `5062: [Route] QUICK UPLOAD PANEL (AUTO-ROUTED: MAIN / SUB-PIC / 2D PRINT)`
- `5915: [Route] PINNED TOP DESIGNS PANEL`
- `5949: [Panel data-adm-panel="pinned"]`
- `6286: [Route] 3-PROVIDER STORAGE + STUDIO 3D/AR PANEL`
- `6354: [Route] KHO ẢNH: KIỂM TRA THẬT & BÁO CÁO ĐỎ`
- `6834: [Route] PRINT LIBRARY & 3D BLANK GARMENT STUDIO (utils/admin-print-studio.ts)`
- `6926: [Route] RECOLOR HISTORY, STATS & 1-CLICK RESTORE PANEL`
- `8570: [Route] FLOATING PROMO / KOL LINKS (SHEET 07)`
- `8972: [Route] ANALYTICS, AI COACH & UTM BUILDER`
- `9435: [Route] 3-TIER INTERNATIONAL SEO KEYWORD MANAGER`
- `9657: [Route] CUSTOMERS TABLE (FLEXIBLE MULTI-FORMAT SEARCH + MULTI-CAMPAIGN PERKS)`
- `10610: [Route] SAVE HANDLERS & ACTIONS`
- `10950: [Route] WEB REPLACE IMAGE (PRESERVES KEYWORDS & STYLES 100% — MAIN + SUB-PIC + 2D PRINT!)`
- `11359: [Route] SUB-PICTURES ("ảnh phụ")`
- `11596: [Route] BATCH STYLE / CATEGORY EDITOR (WEB + SHEET 09 DROPDOWNS)`
- `11761: [Route] CUSTOMER ADD / EDIT MODAL`

**Hàm JS/TS (140 hàm — `dòng:tênHàm`):**
- `4416:setupAdminDashboard` · `4474:isEn` · `4478:clearPublicSiteCaches` · `4484:saveAdminStateCache` · `4493:getValidEdgeWorkerUrl` · `4502:buildCompactEdgePayload`
- `4569:checkEdgeConfigHealth` · `4595:publishEdgeConfig` · `4673:showBanner` · `4690:toast` · `4698:esc` · `4706:normalizeCode`
- `4718:promptSafeReauth` · `4784:apiPost` · `4819:showUnlocked` · `4841:handleLogout` · `4856:switchTab` · `4922:renderAll`
- `4958:getStyleOptionsHtml` · `4965:getSelectedStylesFromContainer` · `4983:syncStylePreviewPills` · `5000:renumberStyleRows` · `5009:addStyleSelectRow` · `5041:initStyleRowsContainer`
- `5083:extractStemSimple` · `5087:extractExplicitCodeFromName` · `5103:sanitizeCleanCodeFromFilename` · `5117:classifyWebUploadFile` · `5174:detectCategoryFromRelPath` · `5189:buildExistingDuplicateSets`
- `5233:revalidateQuickQueue` · `5314:showDuplicateAlertBanner` · `5328:compressImageToWebpBase64` · `5383:renderQuickQueue` · `5484:addFilesToQuickQueue` · `5528:renderQuickUploadsPanel`
- `5919:printPicture` · `5930:getPinPageItems` · `5940:renderPinPageCounts` · `5948:renderPinPage` · `5966:showPinPage` · `5977:renderPinnedCards`
- `6034:renderDemotedSection` · `6157:renderPinnedPanel` · `6172:showAddedPins` · `6179:addCodesToDemoted` · `6232:addCodesToPinned` · `6287:appendColorRow`
- `6303:appendSeoCollectionRow` · `6326:checkStorageDomainWarnings` · `6367:storeStatus` · `6371:testStores` · `6399:askSheetToCheckStores` · `6426:mirrorNewPictures`
- `6436:refreshStorageReport` · `6462:storeVerdict` · `6472:renderStorageReport` · `6593:renderStorageAndStudioPanel` · `6865:profileOfOrder` · `6929:getEffectiveRecolorItems`
- `6959:computeLocalRecolorStats` · `6995:syncAdminLocalOverrideHint` · `7006:resolveDesignDetailHref` · `7024:renderRecolorHistoryPanel` · `7277:renderOverview` · `7337:renderSurveyAdminTab`
- `7428:renderInlineImagePills` · `7451:flushActiveEmailInputsToState` · `7469:renderEmailSummaryTable` · `7489:loadEmailTabIntoInputs` · `7520:renderModalImageThumbs` · `7559:renderEmailLivePreview`
- `7800:loadEmailTabIntoModal` · `7832:syncModalInputsToStateAndPreview` · `7863:openEmailPreviewModal` · `7875:closeEmailPreviewModal` · `7894:buildCatalogImageUrlForEmail` · `7902:renderEmailCatalogPicker`
- `7982:sendEmailTestRequest` · `8159:announceBirthdayAuto` · `8200:updateWinWarning` · `8241:renderLuckyForm` · `8353:updateBannerPreview` · `8362:updateHotKwPreview`
- `8372:appendSynonymRow` · `8387:renderMarketingForm` · `8489:readWebCopyKeep` · `8497:keepWebCopyText` · `8505:setupWebCopyHideButtons` · `8535:refreshWebCopyHideButton`
- `8549:updateFlashSalePreview` · `8571:normalizePromoTargetUrl` · `8580:normalizePromoMediaUrl` · `8592:collectPromoRowsFromDom` · `8616:promoBadgeClass` · `8626:renderPromoLivePreview`
- `8689:encodePromoFileForUpload` · `8742:uploadPromoMediaFile` · `8764:updatePromoCardStatusAndThumb` · `8799:appendPromoCard` · `8945:renderPromoLinks` · `8973:renderAnalyticsAndHealth`
- `9308:updateUtmPreview` · `9438:dedupeSeoTiers` · `9459:renderSeoTierManager` · `9658:normVnAdmin` · `9668:normPhoneAdmin` · `9674:buildAdminProfileMap`
- `9688:lookupAdminProfile` · `9696:isPastVnDateAdmin` · `9708:resolveAdminCampGifts` · `9726:adminSurveyRowRef` · `9741:applySurveyDeltaAdmin` · `9757:reloadSurveyForAdmin`
- `9765:reportGiftErrorAdmin` · `9772:getUnifiedCustomerRows` · `9832:getFilteredCustomers` · `9879:renderCustomers` · `10305:renderArchives` · `10328:renderDrawCycleAndWinners`
- `10553:renderHistory` · `10595:renderPcSync` · `10797:refreshStateFromServer` · `10813:stopPcAutoPoll` · `10820:startPcAutoPoll` · `10967:getAllKnownDesigns`
- `11004:renderReplaceTargetSelect` · `11042:renderReplaceQueue` · `11118:addFilesToReplaceQueue` · `11372:subLog` · `11380:selectedSubMain` · `11385:renderSubPics`
- `11456:runSubPicJob` · `11478:sendSubPic` · `11491:uploadSubPicFiles` · `11597:parseCatCodesInput` · `11612:setCatCodesInput` · `11620:renderCatSelectedCodesPreview`
- `11651:renderCatPickerGrid` · `11769:openCustomerModal`

**API `action` gọi sang Apps Script (45):** `adminAddCustomer`, `adminApplyRecolorHistory`, `adminCheckStorageHealth`, `adminDeleteCustomer`, `adminDeleteRecolorLog`, `adminDeleteSubPic`, `adminGetAll`, `adminLogin`, `adminManageQuickUpload`, `adminProcessSubPics`, `adminPublishEdgeConfig`, `adminPublishQuickUploads`, `adminQuickUploadPrint`, `adminQuickUploadToDrive`, `adminReplaceImage`, `adminRestoreOriginalImage`, `adminRotateFile`, `adminRunDraw`, `adminSaveDemoted`, `adminSaveDrawCycle`, `adminSaveFlashSale`, `adminSaveLuckyControl`, `adminSaveMarketing`, `adminSavePinned`, `adminSavePromoLinks`, `adminSaveStorage`, `adminSaveStudioConfig`, `adminScanDriveProducts`, `adminScanDrivePromos`, `adminSendBirthdayEmails`, `adminSendTestEmail`, `adminToggleDemoteDesign`, `adminTogglePinDesign`, `adminTouchUpdated`, `adminTriggerPcCommand`, `adminUpdateCustomer`, `adminUpdateDesignCategories`, `adminUpdateSiteMeta`, `adminUploadPromoMedia`, `adminUploadSubPic`, `luckyClaimWinnerPrize`, `qlUseCustomGift`, `surveyClaimGift`, `surveyClaimGiftItem`, `surveyGetAll`

## `src/components/SurveyManagerSection.astro` (7738 dòng, 409.3 KB)
_Quầy /ql & Khung quản trị Khảo sát 230K / Thẻ khách / Check-in quà_

**Mốc khung HTML / Tab / Script:**
- `30: [Mục] /ql DEFAULT COUNTER PRIVACY-FIRST WORKSPACE`
- `35: [Mục] MANAGEMENT & STATS WORKSPACE (Inline on /admin; True Full-Screen Window on /ql!)`
- `315: [Mục] SUBTAB 1: CAMPAIGN RESPONSES & FILTERS`
- `316: [Subtab data-svm-panel="checkin"]`
- `465: [Mục] SUBTAB 2: CAMPAIGN & QUESTIONS EDITOR (2-WAY SYNC)`
- `466: [Subtab data-svm-panel="config"]`
- `1174: [Mục] SUBTAB 3: CAMPAIGN HISTORY TABLE (Point 1 & Point 3!)`
- `1175: [Subtab data-svm-panel="campaigns"]`
- `1207: [Mục] SUBTAB 4: TRACKING SOURCE & BIRTHDAY ANALYTICS`
- `1208: [Subtab data-svm-panel="report"]`
- `1329: [Mục] SUBTAB 5: READY-TO-USE LINKS & LIVE QR GENERATOR`
- `1330: [Subtab data-svm-panel="links"]`
- `1455: <style is:global>`
- `1564: <script>`
- `1696: [Subtab data-svm-panel="config"]`
- `3018: [Route] SINH NHẬT KHÁCH`
- `4346: [Route] DYNAMIC QUESTIONS EDITOR`
- `5473: [Route] PHASE 4: ALWAYS-OPEN INLINE COUNTER CRM ENTRY, MULTI-USE MANUAL GIFTS & SILENT AUTO-SAVE`
- `6662: [Route] KHÁCH LƯU TẠM: cất khách đang nhập dở, phục vụ khách khác, quay lại nhập tiếp`

**Hàm JS/TS (148 hàm — `dòng:tênHàm`):**
- `1587:setupSurveyManagerSection` · `1662:isMgmtModalOpen` · `1666:isCrmSectionVisible` · `1673:openManagementModal` · `1681:closeManagementModal` · `1749:toast`
- `1755:esc` · `1763:normSearch` · `1773:getAuth` · `1783:canEditSurvey` · `1788:callApi` · `1810:reportClaimError`
- `1816:switchSubtab` · `1853:getSiteBase` · `1857:normalizePhoneDigits` · `1863:formatPhoneHighlight` · `1879:buildSocialHref` · `1887:matchesFlexibleQuery`
- `1942:buildProfileLookupMap` · `1956:findProfileForItem` · `1963:getFilteredResponses` · `2004:getFilteredProfiles` · `2081:renderCampaignSelectorAndHistory` · `2312:buildGiftStatsByCampaign`
- `2342:renderCampaignGiftStatsHtml` · `2366:renderDataWarnings` · `2378:renderKpis` · `2451:populateSourceFilterOptions` · `2468:renderLuckyDrawAlertHtml` · `2538:bindLuckyWinnerButtons`
- `2568:formatVnd` · `2574:splitOfferAndCriteria` · `2596:resolveCampaignGiftsClient` · `2642:isPastVnDate` · `2648:surveyRowPayload` · `2665:renderGiftRowsHtml`
- `2762:bindGiftButtons` · `2812:setWholeCampaignClaim` · `2841:resolveCustomGiftClient` · `2858:computeProfileBenefitSummary` · `2945:customGiftRef` · `2956:claimEverythingForProfile`
- `3021:profileKey` · `3026:findBirthdayGift` · `3031:birthdayGiftText` · `3041:giveBirthdayGift` · `3083:openBirthdayProfile` · `3099:toBirthdayAlertItem`
- `3117:announceSearchBirthdays` · `3123:syncCrmBirthday` · `3150:splitCustomerNotes` · `3154:createProfileCardElement` · `3593:applyResultsCollapse` · `3616:collapseSearchResults`
- `3621:cancelAutoOpen` · `3626:clearCustomerSearch` · `3633:queueAutoOpen` · `3649:createSearchHitRow` · `3673:renderQlCounterResults` · `3764:renderList`
- `3979:firstSourceOf` · `3986:renderBirthdayReport` · `4159:renderReports` · `4250:getCurrentCustomQrContext` · `4259:updateCustomQrPreview` · `4277:renderPresetLinks`
- `4347:flushQuestionsFromDom` · `4374:renderQuestionsEditor` · `4494:updateInternalGiftsSummary` · `4506:flushInternalGiftsFromDom` · `4523:renderInternalGiftsEditor` · `4642:renderConfigFormFromObject`
- `4785:updateOfferPreviewPill` · `4807:refreshLockedVoucherText` · `4823:updateScheduleAndVoucherPreviews` · `4967:renderSurveyEmailImagePills` · `5079:collectConfigPayload` · `5165:setWorkspace`
- `5187:refreshFromServer` · `5654:makeOrderDraftId` · `5658:makeCustomGiftId` · `5662:formatNowHms` · `5668:applyWorkspaceDelta` · `5698:syncCrmGiftUsageFromWorkspace`
- `5716:syncCrmNotesFromWorkspace` · `5728:readCrmContact` · `5737:normContact` · `5743:contactBaseAfterSave` · `5753:syncCrmContactFromWorkspace` · `5776:confirmContactOwner`
- `5791:isRetypingContact` · `5802:setCrmSavePill` · `5824:getFilledCrmOrderItems` · `5831:setCrmPayMode` · `5858:renderCrmPaidSummary` · `5892:onCrmDepositTyped`
- `5900:readCrmPayModeFromForm` · `5909:updateCrmEmailHint` · `5936:renderCrmOrderItemsEditor` · `6017:updateCrmPurchasePreview` · `6064:syncMonthFromDobInput` · `6077:renderCrmPurchaseHistory`
- `6129:renderCrmCampaignCheckboxes` · `6181:renderCrmCustomGiftsEditor` · `6310:checkLiveExistingCustomerMatch` · `6340:collectCrmPayload` · `6387:saveCrmLocalDraft` · `6402:clearCrmLocalDraft`
- `6408:canSyncCrmToCloud` · `6430:onCrmFieldChanged` · `6459:triggerCrmSaveNow` · `6639:runQueuedCrmSaves` · `6653:recomputeCrmBaseTotals` · `6677:readHeld`
- `6686:writeHeld` · `6697:addHeld` · `6701:payloadHasContent` · `6707:snapshotCurrentCustomer` · `6720:leaveCurrentCustomer` · `6735:linkSavedIds`
- `6758:flushHeldCustomers` · `6794:renderHeldCustomers` · `6838:resumeHeldCustomer` · `6851:restoreCustomerToForm` · `6915:renderCrmOverview` · `6937:refreshCrmFormViews`
- `6950:applyCrmFormHeader` · `6983:formHasOrder` · `6989:loadOrderIntoForm` · `7027:syncOrderStatus` · `7042:forgetOrder` · `7050:ensureCrmSaved`
- `7061:switchOrderSameCustomer` · `7081:scrollToCrm` · `7102:openCustomerForWork` · `7115:openBlankCrmForm` · `7124:closeCurrentCustomer` · `7132:holdCurrentCustomer`
- `7148:setCrmNoteStatus` · `7156:isCrmNoteSaved` · `7161:saveNoteNow` · `7184:commitPendingNote` · `7198:stashRecoverableDraft` · `7206:readLocalDraft`
- `7226:resetCrmFormState` · `7356:openCrmModal` · `7384:closeCrmModal` · `7389:jumpToCustomerSearch`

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

