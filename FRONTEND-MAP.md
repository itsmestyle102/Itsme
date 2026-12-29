# ITSME DTG Studio — FRONTEND & EDGE EXACT LINE MAP (`FRONTEND-MAP.md`)

> **Tự động sinh bởi `node ../Upload-Tools/update-code-maps.mjs`** — Chỉ số dòng chính xác 100% cho 4 file `.astro` lớn (>100 KB), `site.ts` và Cloudflare Worker.
> **Cách đọc tiết kiệm token nhất:** Tra bảng mục lục & danh sách `dòng:tênHàm` bên dưới (hoặc `Grep` tên hàm ngay trong file này) → sau đó chỉ `Read` đúng `offset` + `limit <= 350` trên file lớn. Xem thêm `CODE-MAP.md` (danh sách toàn bộ file nhỏ <100 KB) và `../Google-Apps-Script/GAS_MAP.md` (dòng `1–185` cho toàn cảnh 14 file `.gs` & 17 Google Sheets).

## `src/layouts/Layout.astro` (2645 dòng, 121.8 KB)
_Khung trang chung, SEO/GTM, Header/Footer, Promo Toast, Wishlist & Tracking sớm_

**Mốc khung HTML / Tab / Script:**
- `170: <script is:inline async src="https://www.googletagmanager.com/gtm.js?id=GTM-5QNN3HFS"></script>`
- `171: <script is:inline>`
- `177: <script is:inline>`
- `245: <script is:inline>`
- `400: <style is:inline>`
- `404: <style is:global>`
- `626: id="itsme-announcement-bar"`
- `659: <header class="sticky top-0 z-30 border-b border-rule/80 bg-paper/88 backdrop-blur-md">`
- `763: <footer`
- `764: id="itsme-site-footer"`
- `1028: id="itsme-promo-toast"`
- `1080: id="itsme-trust-ticker"`
- `1144: <script define:vars={{ webhookForTrack: SITE_CONFIG.googleSheetWebhookUrl }}>`
- `1215: <script>`

**Hàm JS/TS (29 hàm — `dòng:tênHàm`):**
- `173:gtag` · `1149:getUtmSource` · `1274:getCatalogLookup` · `1322:normalizeCodeSimple` · `1326:getAdminHeartSession` · `1336:getLivePinnedList`
- `1351:getLiveDemotedList` · `1366:updateLocalDemotedCache` · `1389:flushAdminDemotedBatch` · `1442:commitAdminDemotedList` · `1453:getLivePinnedSet` · `1457:setPinSyncBanner`
- `1464:updateLocalPinnedCache` · `1482:flushAdminPinnedBatch` · `1547:commitAdminPinnedList` · `1562:updateAdminCdnPill` · `1603:syncFloatingBottomLeftStack` · `1639:renderPromoToastVisibility`
- `1654:renderTrustTicker` · `1703:startTrustTickerLoop` · `1718:getWishlist` · `1727:saveWishlist` · `1731:showToast` · `1744:updateLangPills`
- `1753:applyLang` · `1761:syncWishlistUI` · `1946:applyMarketingToLayout` · `2152:bindCardButtons` · `2265:setupLayoutControls`

**API `action` gọi sang Apps Script (4):** `adminLogin`, `adminSaveDemoted`, `adminSavePinned`, `trackEvent`

## `src/components/AdminDashboard.astro` (11923 dòng, 667.3 KB)
_Bảng điều khiển /admin & /admin1 (dùng chung 100%)_

**Mốc khung HTML / Tab / Script:**
- `88: [Mục] 1. PASSWORD LOCK SCREEN`
- `90: id="admin-login-screen"`
- `224: [Mục] 2. UNLOCKED ADMIN DASHBOARD`
- `477: [Mục] TAB 1: OVERVIEW`
- `478: [Panel data-adm-panel="overview"]`
- `697: [Mục] TAB 1A: OPENING CAMPAIGN SURVEY 230K & 1-TAP COUNTER CHECK-IN`
- `698: [Panel data-adm-panel="survey"]`
- `702: [Mục] TAB 1B: PINNED TOP DESIGNS & ADMIN HEART (SHEET 05 B32:B33)`
- `703: [Panel data-adm-panel="pinned"]`
- `836: [Mục] SECTION 2: SILENT DEMOTE TO BOTTOM GROUP (NO STARS / NO BADGES ON PUBLIC WEBSITE!)`
- `932: [Mục] TAB 1C: 3-PROVIDER STORAGE SWITCH + STUDIO 3D/AR & COLORS (SHEET 05 & 09)`
- `933: [Panel data-adm-panel="storage3d"]`
- `1362: [Mục] TAB 1D: QUICK UPLOAD (AUTO-ROUTES MAIN + SUB-PIC + 2D PRINT!)`
- `1363: [Panel data-adm-panel="quickupload"]`
- `1405: [Mục] Step 1: Select Files / Folder & Default Category`
- `1591: [Mục] TAB 2: LUCKY DRAW CONTROL (SHEET 02)`
- `1592: [Panel data-adm-panel="lucky"] (#adm-lucky-form)`
- `2239: [Mục] TAB 3: MARKETING, SEO & SYNONYMS (SHEET 03)`
- `2240: [Panel data-adm-panel="marketing"] (#adm-marketing-form)`
- `2741: [Mục] TAB 3B: FLOATING AFFILIATE / KOL / SHOPEE / TIKTOK (SHEET 07)`
- `2742: [Panel data-adm-panel="promos"]`
- `2848: [Mục] TAB 3C: SMART ANALYTICS, AI MARKETING COACH & UTM BUILDER (SHEET 08)`
- `2849: [Panel data-adm-panel="insights"]`
- `3160: [Mục] TAB 4: CUSTOMERS & ARCHIVES (SHEET 01, 06, 11, 12, 15, 16)`
- `3161: [Panel data-adm-panel="customers"]`
- `3279: [Mục] TAB 5: DRAW HISTORY, 1-YEAR CYCLE & WINNERS CLAIM LIST (SHEET 04)`
- `3280: [Panel data-adm-panel="history"]`
- `3424: [Mục] TAB 6: CHANGE-PIC, WEB REPLACE IMAGE & BATCH STYLE EDITOR`
- `3425: [Panel data-adm-panel="pcsync"]`
- `3897: [Mục] TAB 7: NON-IT OWNER HANDBOOK`
- `3898: [Panel data-adm-panel="guide"]`
- `4082: [Mục] MODAL: SAFE RE-AUTH (PRESERVES ALL UNSAVED FORM DATA!)`
- `4084: id="reauth-modal"`
- `4116: [Mục] MODAL: ADD / EDIT CUSTOMER`
- `4340: <style>`
- `4378: <script>`
- `4908: [Route] LOGIN`
- `4942: [Route] RENDER FUNCTIONS`
- `4978: [Route] MULTI-STYLE SELECTOR ROWS HELPER (UPLOAD NHANH & SỬA PHÂN LOẠI)`
- `5083: [Route] QUICK UPLOAD PANEL (AUTO-ROUTED: MAIN / SUB-PIC / 2D PRINT)`
- `5936: [Route] PINNED TOP DESIGNS PANEL`
- `5970: [Panel data-adm-panel="pinned"]`
- `6307: [Route] 3-PROVIDER STORAGE + STUDIO 3D/AR PANEL`
- `6375: [Route] KHO ẢNH: KIỂM TRA THẬT & BÁO CÁO ĐỎ`
- `6855: [Route] PRINT LIBRARY & 3D BLANK GARMENT STUDIO (utils/admin-print-studio.ts)`
- `6947: [Route] RECOLOR HISTORY, STATS & 1-CLICK RESTORE PANEL`
- `8607: [Route] FLOATING PROMO / KOL LINKS (SHEET 07)`
- `9009: [Route] ANALYTICS, AI COACH & UTM BUILDER`
- `9472: [Route] 3-TIER INTERNATIONAL SEO KEYWORD MANAGER`
- `9694: [Route] CUSTOMERS TABLE (FLEXIBLE MULTI-FORMAT SEARCH + MULTI-CAMPAIGN PERKS)`
- `10648: [Route] SAVE HANDLERS & ACTIONS`
- `10988: [Route] WEB REPLACE IMAGE (PRESERVES KEYWORDS & STYLES 100% — MAIN + SUB-PIC + 2D PRINT!)`
- `11397: [Route] SUB-PICTURES ("ảnh phụ")`
- `11634: [Route] BATCH STYLE / CATEGORY EDITOR (WEB + SHEET 09 DROPDOWNS)`
- `11799: [Route] CUSTOMER ADD / EDIT MODAL`

**Hàm JS/TS (140 hàm — `dòng:tênHàm`):**
- `4429:setupAdminDashboard` · `4487:isEn` · `4491:clearPublicSiteCaches` · `4497:saveAdminStateCache` · `4506:getValidEdgeWorkerUrl` · `4515:buildCompactEdgePayload`
- `4587:checkEdgeConfigHealth` · `4613:publishEdgeConfig` · `4691:showBanner` · `4708:toast` · `4716:esc` · `4724:normalizeCode`
- `4736:promptSafeReauth` · `4803:apiPost` · `4838:showUnlocked` · `4860:handleLogout` · `4876:switchTab` · `4943:renderAll`
- `4979:getStyleOptionsHtml` · `4986:getSelectedStylesFromContainer` · `5004:syncStylePreviewPills` · `5021:renumberStyleRows` · `5030:addStyleSelectRow` · `5062:initStyleRowsContainer`
- `5104:extractStemSimple` · `5108:extractExplicitCodeFromName` · `5124:sanitizeCleanCodeFromFilename` · `5138:classifyWebUploadFile` · `5195:detectCategoryFromRelPath` · `5210:buildExistingDuplicateSets`
- `5254:revalidateQuickQueue` · `5335:showDuplicateAlertBanner` · `5349:compressImageToWebpBase64` · `5404:renderQuickQueue` · `5505:addFilesToQuickQueue` · `5549:renderQuickUploadsPanel`
- `5940:printPicture` · `5951:getPinPageItems` · `5961:renderPinPageCounts` · `5969:renderPinPage` · `5987:showPinPage` · `5998:renderPinnedCards`
- `6055:renderDemotedSection` · `6178:renderPinnedPanel` · `6193:showAddedPins` · `6200:addCodesToDemoted` · `6253:addCodesToPinned` · `6308:appendColorRow`
- `6324:appendSeoCollectionRow` · `6347:checkStorageDomainWarnings` · `6388:storeStatus` · `6392:testStores` · `6420:askSheetToCheckStores` · `6447:mirrorNewPictures`
- `6457:refreshStorageReport` · `6483:storeVerdict` · `6493:renderStorageReport` · `6614:renderStorageAndStudioPanel` · `6886:profileOfOrder` · `6950:getEffectiveRecolorItems`
- `6980:computeLocalRecolorStats` · `7016:syncAdminLocalOverrideHint` · `7027:resolveDesignDetailHref` · `7045:renderRecolorHistoryPanel` · `7298:renderOverview` · `7358:renderSurveyAdminTab`
- `7449:renderInlineImagePills` · `7472:flushActiveEmailInputsToState` · `7490:renderEmailSummaryTable` · `7510:loadEmailTabIntoInputs` · `7541:renderModalImageThumbs` · `7580:renderEmailLivePreview`
- `7821:loadEmailTabIntoModal` · `7853:syncModalInputsToStateAndPreview` · `7884:openEmailPreviewModal` · `7896:closeEmailPreviewModal` · `7915:buildCatalogImageUrlForEmail` · `7923:renderEmailCatalogPicker`
- `8003:sendEmailTestRequest` · `8180:announceBirthdayAuto` · `8221:updateWinWarning` · `8262:renderLuckyForm` · `8390:updateBannerPreview` · `8399:updateHotKwPreview`
- `8409:appendSynonymRow` · `8424:renderMarketingForm` · `8526:readWebCopyKeep` · `8534:keepWebCopyText` · `8542:setupWebCopyHideButtons` · `8572:refreshWebCopyHideButton`
- `8586:updateFlashSalePreview` · `8608:normalizePromoTargetUrl` · `8617:normalizePromoMediaUrl` · `8629:collectPromoRowsFromDom` · `8653:promoBadgeClass` · `8663:renderPromoLivePreview`
- `8726:encodePromoFileForUpload` · `8779:uploadPromoMediaFile` · `8801:updatePromoCardStatusAndThumb` · `8836:appendPromoCard` · `8982:renderPromoLinks` · `9010:renderAnalyticsAndHealth`
- `9345:updateUtmPreview` · `9475:dedupeSeoTiers` · `9496:renderSeoTierManager` · `9695:normVnAdmin` · `9705:normPhoneAdmin` · `9711:buildAdminProfileMap`
- `9725:lookupAdminProfile` · `9733:isPastVnDateAdmin` · `9745:resolveAdminCampGifts` · `9763:adminSurveyRowRef` · `9778:applySurveyDeltaAdmin` · `9795:reloadSurveyForAdmin`
- `9803:reportGiftErrorAdmin` · `9810:getUnifiedCustomerRows` · `9870:getFilteredCustomers` · `9917:renderCustomers` · `10343:renderArchives` · `10366:renderDrawCycleAndWinners`
- `10591:renderHistory` · `10633:renderPcSync` · `10835:refreshStateFromServer` · `10851:stopPcAutoPoll` · `10858:startPcAutoPoll` · `11005:getAllKnownDesigns`
- `11042:renderReplaceTargetSelect` · `11080:renderReplaceQueue` · `11156:addFilesToReplaceQueue` · `11410:subLog` · `11418:selectedSubMain` · `11423:renderSubPics`
- `11494:runSubPicJob` · `11516:sendSubPic` · `11529:uploadSubPicFiles` · `11635:parseCatCodesInput` · `11650:setCatCodesInput` · `11658:renderCatSelectedCodesPreview`
- `11689:renderCatPickerGrid` · `11807:openCustomerModal`

**API `action` gọi sang Apps Script (45):** `adminAddCustomer`, `adminApplyRecolorHistory`, `adminCheckStorageHealth`, `adminDeleteCustomer`, `adminDeleteRecolorLog`, `adminDeleteSubPic`, `adminGetAll`, `adminLogin`, `adminManageQuickUpload`, `adminProcessSubPics`, `adminPublishEdgeConfig`, `adminPublishQuickUploads`, `adminQuickUploadPrint`, `adminQuickUploadToDrive`, `adminReplaceImage`, `adminRestoreOriginalImage`, `adminRotateFile`, `adminRunDraw`, `adminSaveDemoted`, `adminSaveDrawCycle`, `adminSaveFlashSale`, `adminSaveLuckyControl`, `adminSaveMarketing`, `adminSavePinned`, `adminSavePromoLinks`, `adminSaveStorage`, `adminSaveStudioConfig`, `adminScanDriveProducts`, `adminScanDrivePromos`, `adminSendBirthdayEmails`, `adminSendTestEmail`, `adminToggleDemoteDesign`, `adminTogglePinDesign`, `adminTouchUpdated`, `adminTriggerPcCommand`, `adminUpdateCustomer`, `adminUpdateDesignCategories`, `adminUpdateSiteMeta`, `adminUploadPromoMedia`, `adminUploadSubPic`, `luckyClaimWinnerPrize`, `qlUseCustomGift`, `surveyClaimGift`, `surveyClaimGiftItem`, `surveyGetAll`

## `src/components/SurveyManagerSection.astro` (7874 dòng, 416.3 KB)
_Quầy /ql & Khung quản trị Khảo sát 230K / Thẻ khách / Check-in quà_

**Mốc khung HTML / Tab / Script:**
- `30: [Mục] /ql DEFAULT COUNTER PRIVACY-FIRST WORKSPACE`
- `35: [Mục] MANAGEMENT & STATS WORKSPACE (Inline on /admin; True Full-Screen Window on /ql!)`
- `317: [Mục] SUBTAB 1: CAMPAIGN RESPONSES & FILTERS`
- `318: [Subtab data-svm-panel="checkin"]`
- `467: [Mục] SUBTAB 2: CAMPAIGN & QUESTIONS EDITOR (2-WAY SYNC)`
- `468: [Subtab data-svm-panel="config"]`
- `1176: [Mục] SUBTAB 3: CAMPAIGN HISTORY TABLE (Point 1 & Point 3!)`
- `1177: [Subtab data-svm-panel="campaigns"]`
- `1209: [Mục] SUBTAB 4: TRACKING SOURCE & BIRTHDAY ANALYTICS`
- `1210: [Subtab data-svm-panel="report"]`
- `1331: [Mục] SUBTAB 5: READY-TO-USE LINKS & LIVE QR GENERATOR`
- `1332: [Subtab data-svm-panel="links"]`
- `1457: <style is:global>`
- `1566: <script>`
- `1763: [Subtab data-svm-panel="config"]`
- `3082: [Route] SINH NHẬT KHÁCH`
- `4421: [Route] DYNAMIC QUESTIONS EDITOR`
- `5569: [Route] PHASE 4: ALWAYS-OPEN INLINE COUNTER CRM ENTRY, MULTI-USE MANUAL GIFTS & SILENT AUTO-SAVE`
- `6775: [Route] KHÁCH LƯU TẠM: cất khách đang nhập dở, phục vụ khách khác, quay lại nhập tiếp`

**Hàm JS/TS (156 hàm — `dòng:tênHàm`):**
- `1590:setupSurveyManagerSection` · `1673:isMgmtModalOpen` · `1677:isCrmSectionVisible` · `1684:openManagementModal` · `1700:activeMgmtPanel` · `1704:renderMgmtHeader`
- `1711:renderMgmtPanel` · `1719:flushMgmtViews` · `1726:refreshMgmtViews` · `1739:ensureConfigFormReady` · `1744:dropWorkspaceStamp` · `1748:closeManagementModal`
- `1816:toast` · `1822:esc` · `1830:normSearch` · `1840:getAuth` · `1850:canEditSurvey` · `1856:callApi`
- `1872:reportClaimError` · `1878:switchSubtab` · `1916:getSiteBase` · `1920:normalizePhoneDigits` · `1926:formatPhoneHighlight` · `1942:buildSocialHref`
- `1950:matchesFlexibleQuery` · `2005:buildProfileLookupMap` · `2019:findProfileForItem` · `2026:getFilteredResponses` · `2067:getFilteredProfiles` · `2144:renderCampaignSelectorAndHistory`
- `2375:buildGiftStatsByCampaign` · `2405:renderCampaignGiftStatsHtml` · `2429:renderDataWarnings` · `2441:renderKpis` · `2514:populateSourceFilterOptions` · `2531:renderLuckyDrawAlertHtml`
- `2601:bindLuckyWinnerButtons` · `2632:formatVnd` · `2638:splitOfferAndCriteria` · `2660:resolveCampaignGiftsClient` · `2706:isPastVnDate` · `2712:surveyRowPayload`
- `2729:renderGiftRowsHtml` · `2826:bindGiftButtons` · `2876:setWholeCampaignClaim` · `2905:resolveCustomGiftClient` · `2922:computeProfileBenefitSummary` · `3009:customGiftRef`
- `3020:claimEverythingForProfile` · `3085:profileKey` · `3090:findBirthdayGift` · `3095:birthdayGiftText` · `3105:giveBirthdayGift` · `3147:openBirthdayProfile`
- `3163:toBirthdayAlertItem` · `3181:announceSearchBirthdays` · `3187:syncCrmBirthday` · `3214:splitCustomerNotes` · `3218:createProfileCardElement` · `3657:applyResultsCollapse`
- `3680:collapseSearchResults` · `3685:cancelAutoOpen` · `3690:clearCustomerSearch` · `3697:queueAutoOpen` · `3713:createSearchHitRow` · `3737:renderQlCounterResults`
- `3833:renderList` · `4051:firstSourceOf` · `4058:renderBirthdayReport` · `4232:renderReports` · `4324:getCurrentCustomQrContext` · `4333:updateCustomQrPreview`
- `4351:renderPresetLinks` · `4422:flushQuestionsFromDom` · `4449:renderQuestionsEditor` · `4569:updateInternalGiftsSummary` · `4581:flushInternalGiftsFromDom` · `4598:renderInternalGiftsEditor`
- `4717:renderConfigFormFromObject` · `4862:updateOfferPreviewPill` · `4887:refreshLockedVoucherText` · `4903:updateScheduleAndVoucherPreviews` · `5048:renderSurveyEmailImagePills` · `5160:collectConfigPayload`
- `5247:setWorkspace` · `5262:refreshFromServer` · `5752:makeOrderDraftId` · `5756:makeCustomGiftId` · `5760:formatNowHms` · `5766:applyWorkspaceDelta`
- `5794:syncCrmGiftUsageFromWorkspace` · `5812:syncCrmNotesFromWorkspace` · `5824:readCrmContact` · `5833:normContact` · `5839:contactBaseAfterSave` · `5849:syncCrmContactFromWorkspace`
- `5872:confirmContactOwner` · `5887:isRetypingContact` · `5898:setCrmSavePill` · `5920:getFilledCrmOrderItems` · `5927:setCrmPayMode` · `5954:renderCrmPaidSummary`
- `5988:onCrmDepositTyped` · `5996:readCrmPayModeFromForm` · `6005:updateCrmEmailHint` · `6032:renderCrmOrderItemsEditor` · `6113:updateCrmPurchasePreview` · `6160:syncMonthFromDobInput`
- `6173:renderCrmPurchaseHistory` · `6225:renderCrmCampaignCheckboxes` · `6277:renderCrmCustomGiftsEditor` · `6406:checkLiveExistingCustomerMatch` · `6436:collectCrmPayload` · `6483:saveCrmLocalDraft`
- `6498:clearCrmLocalDraft` · `6504:canSyncCrmToCloud` · `6526:onCrmFieldChanged` · `6556:triggerCrmSaveNow` · `6740:askStaffWhenIdle` · `6752:runQueuedCrmSaves`
- `6766:recomputeCrmBaseTotals` · `6790:readHeld` · `6799:writeHeld` · `6810:addHeld` · `6814:payloadHasContent` · `6820:snapshotCurrentCustomer`
- `6833:leaveCurrentCustomer` · `6848:linkSavedIds` · `6871:flushHeldCustomers` · `6912:renderHeldCustomers` · `6958:resumeHeldCustomer` · `6971:restoreCustomerToForm`
- `7035:renderCrmOverview` · `7057:refreshCrmFormViews` · `7070:applyCrmFormHeader` · `7103:formHasOrder` · `7109:loadOrderIntoForm` · `7147:syncOrderStatus`
- `7162:forgetOrder` · `7170:ensureCrmSaved` · `7181:switchOrderSameCustomer` · `7201:scrollToCrm` · `7222:openCustomerForWork` · `7235:openBlankCrmForm`
- `7244:closeCurrentCustomer` · `7252:holdCurrentCustomer` · `7268:setCrmNoteStatus` · `7276:isCrmNoteSaved` · `7281:saveNoteNow` · `7304:commitPendingNote`
- `7318:stashRecoverableDraft` · `7326:readLocalDraft` · `7346:resetCrmFormState` · `7476:openCrmModal` · `7504:closeCrmModal` · `7509:jumpToCustomerSearch`

## `src/components/ShirtInteractiveStudio.astro` (2718 dòng, 120.8 KB)
_Studio đổi màu vải 2D, Bút chỉnh tay, Lưu màu Admin, 3D Catwalk & Camera AR_

**Mốc khung HTML / Tab / Script:**
- `156: [Mục] CUSTOMER & ADMIN: FULL 3-BRUSH RETOUCH & BLUR STUDIO (100% IDENTICAL!)`
- `250: [Mục] ADMIN-ONLY: PERMANENT SHIRT RECOLOR SAVE/RESTORE BAR`
- `351: [Mục] FULL 3D CATWALK + LIVE CAMERA AR MODAL`
- `360: [Mục] Modal Header`
- `404: [Mục] Modal Stage Body`
- `549: <style>`
- `625: <script>`
- `1281: [Route] ADMIN INTERACTIVE BRUSH & BLUR STUDIO`
- `1537: [Route] ADMIN PERMANENT RECOLOR & RESTORE HANDLERS`
- `1653: [Route] PRINT SWAP BOX (DetailPrintSwapDock.astro)`
- `1941: [Route] 3D CATWALK RUNWAY (THREE.JS LAZY LOADED!)`
- `2423: [Route] LIVE CAMERA AR TRY-ON (MEDIAPIPE POSE)`

**Hàm JS/TS (44 hàm — `dòng:tênHàm`):**
- `658:setupShirtInteractiveStudio` · `745:normalizeHexColor` · `756:getAdminToken` · `764:hasPermanentOverride` · `771:resolveTrueOriginalUrl` · `781:syncBrushUIState`
- `813:syncAdminBarUI` · `834:isEn` · `837:toast` · `843:getCurrentImgUrl` · `847:invalidateSourceCache` · `860:buildStorageWithoutOverride`
- `872:ensureSourceCanvas` · `920:tryStudioOverlayComposite` · `953:getFabricMask` · `964:applyShirtColor` · `970:announceShirt` · `978:paintShirtColor`
- `1074:rerenderLiveBrushPreview` · `1124:syncSwatchHighlights` · `1132:renderSwatches` · `1166:downloadCanvasWithWatermark` · `1282:ensureBrushCursor` · `1295:updateStageBrushBanner`
- `1329:setBrushModeActive` · `1367:mapPointerToCanvasXY` · `1376:updateBrushCursorRing` · `1538:persistLocalOverrideInBrowserCache` · `1586:encodeCanvasForPermanentUpload` · `1618:renderHighResPermanentCanvas`
- `1628:loadHighResShirt` · `1657:currentShirt` · `1690:callAdminEndpoint` · `1707:runAdminSavePermanentColor` · `1821:runAdminRestoreOriginal` · `1971:createShirtTextureCanvas`
- `2024:update3DShirtTexture` · `2040:initThreeStudio` · `2441:stopArCamera` · `2455:startArCamera` · `2601:switchStudioModalTab` · `2613:open3dModal`
- `2621:close3dModal` · `2639:applyStudioConfig`

**API `action` gọi sang Apps Script (3):** `adminLogin`, `adminPermanentRecolor`, `adminRestoreOriginalImage`

## `src/config/site.ts` (1121 dòng, 43.1 KB)
_Cấu hình trung tâm, URL Apps Script / R2 CDN, kiểu dữ liệu & giá trị mặc định_

**Exports (31):**
- `3:SynonymRule` · `8:SeoKeywordTiers` · `14:WebsiteDisplayCopyConfig` · `42:DEFAULT_WEBSITE_COPY` · `76:SiteMarketingConfig` · `112:StorageProviderId`
- `114:DefaultStorageConfig` · `126:DEFAULT_STORAGE_CONFIG` · `139:CLOUDINARY_MIRROR` · `145:ShirtColorOption` · `153:SeoCollectionItem` · `163:DEFAULT_SHIRT_COLORS`
- `176:DEFAULT_SEO_COLLECTIONS` · `212:CustomerEmailTemplateItem` · `220:CustomerEmailTemplatesConfig` · `229:SurveyQuestionItem` · `238:SurveyInternalGiftItem` · `245:SurveyCampaignRecord`
- `277:SurveyConfig` · `336:SURVEY_PRESET_SOURCES` · `345:DEFAULT_SURVEY_CONFIG` · `419:DEFAULT_EMAIL_TEMPLATES` · `476:SITE_CONFIG` · `500:DEFAULT_MARKETING_CONFIG`
- `611:PrintZoneId` · `612:BlankShapeType` · `647:BlankGarmentPreset` · `664:PrintOverrideMeta` · `678:CustomPrintStudioConfig` · `729:DEFAULT_BLANK_GARMENTS`
- `1084:DEFAULT_CUSTOM_PRINT_STUDIO_CONFIG`

## `../Cloudflare-CDN/worker-gdrive-cache.js` (416 dòng, 17.0 KB)
_Cloudflare Worker Edge Proxy (/d/, /r2/, /config, /admin/r2-*, /email/send)_

**Mốc khung HTML / Tab / Script:**
- `286: [Route] 3. Route 0: Fast Edge Site Config -> GET /config (~30ms worldwide!)`
- `331: [Route] 5. Route A: Google Drive Image Proxy & Edge Cache -> /d/<fileId>?w=720`
- `383: [Route] 6. Route B: Cloudflare R2 Bucket Direct Serve -> /r2/<key>`

**Hàm JS/TS (4 hàm — `dòng:tênHàm`):**
- `33:corsHeaders` · `43:jsonRes` · `53:isAuthorizedAdmin` · `60:parseSenderField`

