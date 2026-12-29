# ITSME DTG Studio — FRONTEND & EDGE EXACT LINE MAP (`FRONTEND-MAP.md`)

> **Tự động sinh bởi `node ../Upload-Tools/update-code-maps.mjs`** — Chỉ số dòng chính xác 100% cho 4 file `.astro` lớn (>100 KB), `site.ts` và Cloudflare Worker.
> **Cách đọc tiết kiệm token nhất:** Tra bảng mục lục & danh sách `dòng:tênHàm` bên dưới (hoặc `Grep` tên hàm ngay trong file này) → sau đó chỉ `Read` đúng `offset` + `limit <= 350` trên file lớn. Xem thêm `CODE-MAP.md` (danh sách toàn bộ file nhỏ <100 KB) và `../Google-Apps-Script/GAS_MAP.md` (dòng `1–185` cho toàn cảnh 14 file `.gs` & 17 Google Sheets).

## `src/layouts/Layout.astro` (2791 dòng, 128.0 KB)
_Khung trang chung, SEO/GTM, Header/Footer, Promo Toast, Wishlist & Tracking sớm_

**Mốc khung HTML / Tab / Script:**
- `170: <script is:inline async src="https://www.googletagmanager.com/gtm.js?id=GTM-5QNN3HFS"></script>`
- `171: <script is:inline>`
- `177: <script is:inline>`
- `245: <script is:inline>`
- `400: <style is:inline>`
- `404: <style is:global>`
- `626: id="itsme-announcement-bar"`
- `660: <header class="sticky top-0 z-30 border-b border-rule/80 bg-paper/88 backdrop-blur-md">`
- `766: <footer`
- `767: id="itsme-site-footer"`
- `1043: id="itsme-promo-toast"`
- `1096: id="itsme-trust-ticker"`
- `1160: <script define:vars={{ webhookForTrack: SITE_CONFIG.googleSheetWebhookUrl }}>`
- `1235: <script>`

**Hàm JS/TS (33 hàm — `dòng:tênHàm`):**
- `173:gtag` · `1168:sGet` · `1175:sSet` · `1181:isPrivateTrackPath` · `1200:trackSessionPageViewOnce` · `1207:trackAreaOnce`
- `1412:getCatalogLookup` · `1460:normalizeCodeSimple` · `1464:getAdminHeartSession` · `1474:getLivePinnedList` · `1489:getLiveDemotedList` · `1504:updateLocalDemotedCache`
- `1527:flushAdminDemotedBatch` · `1580:commitAdminDemotedList` · `1591:getLivePinnedSet` · `1595:setPinSyncBanner` · `1602:updateLocalPinnedCache` · `1620:flushAdminPinnedBatch`
- `1685:commitAdminPinnedList` · `1700:updateAdminCdnPill` · `1741:syncFloatingBottomLeftStack` · `1777:renderPromoToastVisibility` · `1792:renderTrustTicker` · `1841:startTrustTickerLoop`
- `1856:getWishlist` · `1865:saveWishlist` · `1869:showToast` · `1882:updateLangPills` · `1891:applyLang` · `1899:syncWishlistUI`
- `2084:applyMarketingToLayout` · `2290:bindCardButtons` · `2403:setupLayoutControls`

**API `action` gọi sang Apps Script (3):** `adminLogin`, `adminSaveDemoted`, `adminSavePinned`

## `src/components/AdminDashboard.astro` (13515 dòng, 746.7 KB)
_Bảng điều khiển /admin & /admin1 (dùng chung 100%)_

**Mốc khung HTML / Tab / Script:**
- `89: [Mục] 1. PASSWORD LOCK SCREEN`
- `91: id="admin-login-screen"`
- `225: [Mục] 2. UNLOCKED ADMIN DASHBOARD`
- `487: [Mục] TAB 1: OVERVIEW`
- `488: [Panel data-adm-panel="overview"]`
- `707: [Mục] TAB 1A: OPENING CAMPAIGN SURVEY 230K & 1-TAP COUNTER CHECK-IN`
- `708: [Panel data-adm-panel="survey"]`
- `712: [Mục] TAB 1B: PINNED TOP DESIGNS & ADMIN HEART (SHEET 05 B32:B33)`
- `713: [Panel data-adm-panel="pinned"]`
- `846: [Mục] SECTION 2: SILENT DEMOTE TO BOTTOM GROUP (NO STARS / NO BADGES ON PUBLIC WEBSITE!)`
- `942: [Mục] TAB 1C: 3-PROVIDER STORAGE SWITCH + STUDIO 3D/AR & COLORS (SHEET 05 & 09)`
- `943: [Panel data-adm-panel="storage3d"]`
- `1372: [Mục] TAB 1D: QUICK UPLOAD (AUTO-ROUTES MAIN + SUB-PIC + 2D PRINT!)`
- `1373: [Panel data-adm-panel="quickupload"]`
- `1415: [Mục] Step 1: Select Files / Folder & Default Category`
- `1601: [Mục] TAB 2: LUCKY DRAW CONTROL (SHEET 02)`
- `1602: [Panel data-adm-panel="lucky"] (#adm-lucky-form)`
- `2249: [Mục] TAB 3: MARKETING, SEO & SYNONYMS (SHEET 03)`
- `2250: [Panel data-adm-panel="marketing"] (#adm-marketing-form)`
- `2751: [Mục] TAB 3B: FLOATING AFFILIATE / KOL / SHOPEE / TIKTOK (SHEET 07)`
- `2752: [Panel data-adm-panel="promos"]`
- `2858: [Mục] TAB 3C: SMART ANALYTICS, AI MARKETING COACH & UTM BUILDER (SHEET 08)`
- `2859: [Panel data-adm-panel="insights"]`
- `3306: [Mục] TAB 4: CUSTOMERS & ARCHIVES (SHEET 01, 06, 11, 12, 15, 16)`
- `3307: [Panel data-adm-panel="customers"]`
- `3425: [Mục] TAB 5: DRAW HISTORY, 1-YEAR CYCLE & WINNERS CLAIM LIST (SHEET 04)`
- `3426: [Panel data-adm-panel="history"]`
- `3570: [Mục] TAB 6: CHANGE-PIC, WEB REPLACE IMAGE & BATCH STYLE EDITOR`
- `3571: [Panel data-adm-panel="pcsync"]`
- `4163: [Mục] TAB RULES: BUSINESS RULES & THRESHOLDS (SHEET 20)`
- `4164: [Panel data-adm-panel="rules"]`
- `4168: [Mục] TAB 7: NON-IT OWNER HANDBOOK`
- `4169: [Panel data-adm-panel="guide"]`
- `4353: [Mục] MODAL: SAFE RE-AUTH (PRESERVES ALL UNSAVED FORM DATA!)`
- `4355: id="reauth-modal"`
- `4387: [Mục] MODAL: ADD / EDIT CUSTOMER`
- `4611: <style>`
- `4649: <script>`
- `5195: [Route] LOGIN`
- `5229: [Route] RENDER FUNCTIONS`
- `5267: [Route] MULTI-STYLE SELECTOR ROWS HELPER (UPLOAD NHANH & SỬA PHÂN LOẠI)`
- `5372: [Route] QUICK UPLOAD PANEL (AUTO-ROUTED: MAIN / SUB-PIC / 2D PRINT)`
- `6225: [Route] PINNED TOP DESIGNS PANEL`
- `6259: [Panel data-adm-panel="pinned"]`
- `6596: [Route] 3-PROVIDER STORAGE + STUDIO 3D/AR PANEL`
- `6664: [Route] KHO ẢNH: KIỂM TRA THẬT & BÁO CÁO ĐỎ`
- `7144: [Route] PRINT LIBRARY & 3D BLANK GARMENT STUDIO (utils/admin-print-studio.ts)`
- `7253: [Route] RECOLOR HISTORY, STATS & 1-CLICK RESTORE PANEL`
- `8913: [Route] FLOATING PROMO / KOL LINKS (SHEET 07)`
- `9487: [Route] ANALYTICS, AI COACH & UTM BUILDER`
- `10149: [Panel data-adm-panel="rules"]`
- `10667: [Route] 3-TIER INTERNATIONAL SEO KEYWORD MANAGER`
- `10889: [Route] CUSTOMERS TABLE (FLEXIBLE MULTI-FORMAT SEARCH + MULTI-CAMPAIGN PERKS)`
- `11843: [Route] SAVE HANDLERS & ACTIONS`
- `12183: [Route] WEB REPLACE IMAGE (PRESERVES KEYWORDS & STYLES 100% — MAIN + SUB-PIC + 2D PRINT!)`
- `12592: [Route] SUB-PICTURES ("ảnh phụ")`
- `12829: [Route] BATCH STYLE / CATEGORY EDITOR (WEB + SHEET 09 DROPDOWNS)`
- `12994: [Route] LINK SHOPEE, TIKTOK THEO MẪU & MÃ GIẢM KOL (GÓI 19)`
- `13391: [Route] CUSTOMER ADD / EDIT MODAL`

**Hàm JS/TS (155 hàm — `dòng:tênHàm`):**
- `4712:setupAdminDashboard` · `4773:isEn` · `4777:clearPublicSiteCaches` · `4783:saveAdminStateCache` · `4792:getValidEdgeWorkerUrl` · `4801:buildCompactEdgePayload`
- `4874:checkEdgeConfigHealth` · `4900:publishEdgeConfig` · `4978:showBanner` · `4995:toast` · `5003:esc` · `5011:normalizeCode`
- `5023:promptSafeReauth` · `5090:apiPost` · `5125:showUnlocked` · `5147:handleLogout` · `5163:switchTab` · `5230:renderAll`
- `5268:getStyleOptionsHtml` · `5275:getSelectedStylesFromContainer` · `5293:syncStylePreviewPills` · `5310:renumberStyleRows` · `5319:addStyleSelectRow` · `5351:initStyleRowsContainer`
- `5393:extractStemSimple` · `5397:extractExplicitCodeFromName` · `5413:sanitizeCleanCodeFromFilename` · `5427:classifyWebUploadFile` · `5484:detectCategoryFromRelPath` · `5499:buildExistingDuplicateSets`
- `5543:revalidateQuickQueue` · `5624:showDuplicateAlertBanner` · `5638:compressImageToWebpBase64` · `5693:renderQuickQueue` · `5794:addFilesToQuickQueue` · `5838:renderQuickUploadsPanel`
- `6229:printPicture` · `6240:getPinPageItems` · `6250:renderPinPageCounts` · `6258:renderPinPage` · `6276:showPinPage` · `6287:renderPinnedCards`
- `6344:renderDemotedSection` · `6467:renderPinnedPanel` · `6482:showAddedPins` · `6489:addCodesToDemoted` · `6542:addCodesToPinned` · `6597:appendColorRow`
- `6613:appendSeoCollectionRow` · `6636:checkStorageDomainWarnings` · `6677:storeStatus` · `6681:testStores` · `6709:askSheetToCheckStores` · `6736:mirrorNewPictures`
- `6746:refreshStorageReport` · `6772:storeVerdict` · `6782:renderStorageReport` · `6903:renderStorageAndStudioPanel` · `7175:profileOfOrder` · `7256:getEffectiveRecolorItems`
- `7286:computeLocalRecolorStats` · `7322:syncAdminLocalOverrideHint` · `7333:resolveDesignDetailHref` · `7351:renderRecolorHistoryPanel` · `7604:renderOverview` · `7664:renderSurveyAdminTab`
- `7755:renderInlineImagePills` · `7778:flushActiveEmailInputsToState` · `7796:renderEmailSummaryTable` · `7816:loadEmailTabIntoInputs` · `7847:renderModalImageThumbs` · `7886:renderEmailLivePreview`
- `8127:loadEmailTabIntoModal` · `8159:syncModalInputsToStateAndPreview` · `8190:openEmailPreviewModal` · `8202:closeEmailPreviewModal` · `8221:buildCatalogImageUrlForEmail` · `8229:renderEmailCatalogPicker`
- `8309:sendEmailTestRequest` · `8486:announceBirthdayAuto` · `8527:updateWinWarning` · `8568:renderLuckyForm` · `8696:updateBannerPreview` · `8705:updateHotKwPreview`
- `8715:appendSynonymRow` · `8730:renderMarketingForm` · `8832:readWebCopyKeep` · `8840:keepWebCopyText` · `8848:setupWebCopyHideButtons` · `8878:refreshWebCopyHideButton`
- `8892:updateFlashSalePreview` · `8914:normalizePromoTargetUrl` · `8923:normalizePromoMediaUrl` · `8942:getPromoVnTodayYmd` · `8946:getPromoScheduleStatus` · `8959:formatPromoCtr`
- `8966:formatPromoPagesSummary` · `8976:collectPromoRowsFromDom` · `9013:promoBadgeClass` · `9023:renderPromoLivePreview` · `9103:encodePromoFileForUpload` · `9156:uploadPromoMediaFile`
- `9178:updatePromoCardStatusAndThumb` · `9256:appendPromoCard` · `9460:renderPromoLinks` · `9495:safeStatsInt` · `9500:formatIsoToVnShort` · `9509:formatStatsPct`
- `9517:readAdminBizRuleNumber` · `9530:renderRangeAnalyticsSection` · `10154:renderAnalyticsAndHealth` · `10493:updateUtmPreview` · `10670:dedupeSeoTiers` · `10691:renderSeoTierManager`
- `10890:normVnAdmin` · `10900:normPhoneAdmin` · `10906:buildAdminProfileMap` · `10920:lookupAdminProfile` · `10928:isPastVnDateAdmin` · `10940:resolveAdminCampGifts`
- `10958:adminSurveyRowRef` · `10973:applySurveyDeltaAdmin` · `10990:reloadSurveyForAdmin` · `10998:reportGiftErrorAdmin` · `11005:getUnifiedCustomerRows` · `11065:getFilteredCustomers`
- `11112:renderCustomers` · `11538:renderArchives` · `11561:renderDrawCycleAndWinners` · `11786:renderHistory` · `11828:renderPcSync` · `12030:refreshStateFromServer`
- `12046:stopPcAutoPoll` · `12053:startPcAutoPoll` · `12200:getAllKnownDesigns` · `12237:renderReplaceTargetSelect` · `12275:renderReplaceQueue` · `12351:addFilesToReplaceQueue`
- `12605:subLog` · `12613:selectedSubMain` · `12618:renderSubPics` · `12689:runSubPicJob` · `12711:sendSubPic` · `12724:uploadSubPicFiles`
- `12830:parseCatCodesInput` · `12845:setCatCodesInput` · `12853:renderCatSelectedCodesPreview` · `12884:renderCatPickerGrid` · `12997:getShopLinksState` · `13002:renderShopLinksTable`
- `13070:renderShopKolTable` · `13128:renderShopLinksAdmin` · `13138:renderBulkShopLinkErrors` · `13160:saveShopLinksDelta` · `13399:openCustomerModal`

**API `action` gọi sang Apps Script (47):** `adminAddCustomer`, `adminApplyRecolorHistory`, `adminCheckStorageHealth`, `adminDeleteCustomer`, `adminDeleteRecolorLog`, `adminDeleteSubPic`, `adminGetAll`, `adminLogin`, `adminManageQuickUpload`, `adminProcessSubPics`, `adminPublishEdgeConfig`, `adminPublishQuickUploads`, `adminPullWebStats`, `adminQuickUploadPrint`, `adminQuickUploadToDrive`, `adminReplaceImage`, `adminRestoreOriginalImage`, `adminRotateFile`, `adminRunDraw`, `adminSaveDemoted`, `adminSaveDrawCycle`, `adminSaveFlashSale`, `adminSaveLuckyControl`, `adminSaveMarketing`, `adminSavePinned`, `adminSavePromoLinks`, `adminSaveShopLinks`, `adminSaveStorage`, `adminSaveStudioConfig`, `adminScanDriveProducts`, `adminScanDrivePromos`, `adminSendBirthdayEmails`, `adminSendTestEmail`, `adminToggleDemoteDesign`, `adminTogglePinDesign`, `adminTouchUpdated`, `adminTriggerPcCommand`, `adminUpdateCustomer`, `adminUpdateDesignCategories`, `adminUpdateSiteMeta`, `adminUploadPromoMedia`, `adminUploadSubPic`, `luckyClaimWinnerPrize`, `qlUseCustomGift`, `surveyClaimGift`, `surveyClaimGiftItem`, `surveyGetAll`

## `src/components/SurveyManagerSection.astro` (7877 dòng, 416.6 KB)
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
- `1764: [Subtab data-svm-panel="config"]`
- `3083: [Route] SINH NHẬT KHÁCH`
- `4423: [Route] DYNAMIC QUESTIONS EDITOR`
- `5571: [Route] PHASE 4: ALWAYS-OPEN INLINE COUNTER CRM ENTRY, MULTI-USE MANUAL GIFTS & SILENT AUTO-SAVE`
- `6778: [Route] KHÁCH LƯU TẠM: cất khách đang nhập dở, phục vụ khách khác, quay lại nhập tiếp`

**Hàm JS/TS (156 hàm — `dòng:tênHàm`):**
- `1591:setupSurveyManagerSection` · `1674:isMgmtModalOpen` · `1678:isCrmSectionVisible` · `1685:openManagementModal` · `1701:activeMgmtPanel` · `1705:renderMgmtHeader`
- `1712:renderMgmtPanel` · `1720:flushMgmtViews` · `1727:refreshMgmtViews` · `1740:ensureConfigFormReady` · `1745:dropWorkspaceStamp` · `1749:closeManagementModal`
- `1817:toast` · `1823:esc` · `1831:normSearch` · `1841:getAuth` · `1851:canEditSurvey` · `1857:callApi`
- `1873:reportClaimError` · `1879:switchSubtab` · `1917:getSiteBase` · `1921:normalizePhoneDigits` · `1927:formatPhoneHighlight` · `1943:buildSocialHref`
- `1951:matchesFlexibleQuery` · `2006:buildProfileLookupMap` · `2020:findProfileForItem` · `2027:getFilteredResponses` · `2068:getFilteredProfiles` · `2145:renderCampaignSelectorAndHistory`
- `2376:buildGiftStatsByCampaign` · `2406:renderCampaignGiftStatsHtml` · `2430:renderDataWarnings` · `2442:renderKpis` · `2515:populateSourceFilterOptions` · `2532:renderLuckyDrawAlertHtml`
- `2602:bindLuckyWinnerButtons` · `2633:formatVnd` · `2639:splitOfferAndCriteria` · `2661:resolveCampaignGiftsClient` · `2707:isPastVnDate` · `2713:surveyRowPayload`
- `2730:renderGiftRowsHtml` · `2827:bindGiftButtons` · `2877:setWholeCampaignClaim` · `2906:resolveCustomGiftClient` · `2923:computeProfileBenefitSummary` · `3010:customGiftRef`
- `3021:claimEverythingForProfile` · `3086:profileKey` · `3091:findBirthdayGift` · `3096:birthdayGiftText` · `3106:giveBirthdayGift` · `3148:openBirthdayProfile`
- `3164:toBirthdayAlertItem` · `3182:announceSearchBirthdays` · `3188:syncCrmBirthday` · `3215:splitCustomerNotes` · `3219:createProfileCardElement` · `3659:applyResultsCollapse`
- `3682:collapseSearchResults` · `3687:cancelAutoOpen` · `3692:clearCustomerSearch` · `3699:queueAutoOpen` · `3715:createSearchHitRow` · `3739:renderQlCounterResults`
- `3835:renderList` · `4053:firstSourceOf` · `4060:renderBirthdayReport` · `4234:renderReports` · `4326:getCurrentCustomQrContext` · `4335:updateCustomQrPreview`
- `4353:renderPresetLinks` · `4424:flushQuestionsFromDom` · `4451:renderQuestionsEditor` · `4571:updateInternalGiftsSummary` · `4583:flushInternalGiftsFromDom` · `4600:renderInternalGiftsEditor`
- `4719:renderConfigFormFromObject` · `4864:updateOfferPreviewPill` · `4889:refreshLockedVoucherText` · `4905:updateScheduleAndVoucherPreviews` · `5050:renderSurveyEmailImagePills` · `5162:collectConfigPayload`
- `5249:setWorkspace` · `5264:refreshFromServer` · `5754:makeOrderDraftId` · `5758:makeCustomGiftId` · `5762:formatNowHms` · `5768:applyWorkspaceDelta`
- `5796:syncCrmGiftUsageFromWorkspace` · `5814:syncCrmNotesFromWorkspace` · `5826:readCrmContact` · `5835:normContact` · `5841:contactBaseAfterSave` · `5851:syncCrmContactFromWorkspace`
- `5874:confirmContactOwner` · `5889:isRetypingContact` · `5900:setCrmSavePill` · `5922:getFilledCrmOrderItems` · `5929:setCrmPayMode` · `5956:renderCrmPaidSummary`
- `5990:onCrmDepositTyped` · `5998:readCrmPayModeFromForm` · `6007:updateCrmEmailHint` · `6034:renderCrmOrderItemsEditor` · `6115:updateCrmPurchasePreview` · `6162:syncMonthFromDobInput`
- `6175:renderCrmPurchaseHistory` · `6227:renderCrmCampaignCheckboxes` · `6279:renderCrmCustomGiftsEditor` · `6408:checkLiveExistingCustomerMatch` · `6438:collectCrmPayload` · `6485:saveCrmLocalDraft`
- `6500:clearCrmLocalDraft` · `6506:canSyncCrmToCloud` · `6528:onCrmFieldChanged` · `6558:triggerCrmSaveNow` · `6743:askStaffWhenIdle` · `6755:runQueuedCrmSaves`
- `6769:recomputeCrmBaseTotals` · `6793:readHeld` · `6802:writeHeld` · `6813:addHeld` · `6817:payloadHasContent` · `6823:snapshotCurrentCustomer`
- `6836:leaveCurrentCustomer` · `6851:linkSavedIds` · `6874:flushHeldCustomers` · `6915:renderHeldCustomers` · `6961:resumeHeldCustomer` · `6974:restoreCustomerToForm`
- `7038:renderCrmOverview` · `7060:refreshCrmFormViews` · `7073:applyCrmFormHeader` · `7106:formHasOrder` · `7112:loadOrderIntoForm` · `7150:syncOrderStatus`
- `7165:forgetOrder` · `7173:ensureCrmSaved` · `7184:switchOrderSameCustomer` · `7204:scrollToCrm` · `7225:openCustomerForWork` · `7238:openBlankCrmForm`
- `7247:closeCurrentCustomer` · `7255:holdCurrentCustomer` · `7271:setCrmNoteStatus` · `7279:isCrmNoteSaved` · `7284:saveNoteNow` · `7307:commitPendingNote`
- `7321:stashRecoverableDraft` · `7329:readLocalDraft` · `7349:resetCrmFormState` · `7479:openCrmModal` · `7507:closeCrmModal` · `7512:jumpToCustomerSearch`

## `src/components/ShirtInteractiveStudio.astro` (2722 dòng, 120.9 KB)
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
- `2024:update3DShirtTexture` · `2040:initThreeStudio` · `2441:stopArCamera` · `2455:startArCamera` · `2605:switchStudioModalTab` · `2617:open3dModal`
- `2625:close3dModal` · `2643:applyStudioConfig`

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

