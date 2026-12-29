# ITSME DTG Studio — FRONTEND & EDGE EXACT LINE MAP (`FRONTEND-MAP.md`)

> **Tự động sinh bởi `node ../Upload-Tools/update-code-maps.mjs`** — Chỉ số dòng chính xác 100% cho 4 file `.astro` lớn (>100 KB), `site.ts` và Cloudflare Worker.
> **Cách đọc tiết kiệm token nhất:** Tra bảng mục lục & danh sách `dòng:tênHàm` bên dưới (hoặc `Grep` tên hàm ngay trong file này) → sau đó chỉ `Read` đúng `offset` + `limit <= 350` trên file lớn. Xem thêm `CODE-MAP.md` (danh sách toàn bộ file nhỏ <100 KB) và `../Google-Apps-Script/GAS_MAP.md` (dòng `1–185` cho toàn cảnh 14 file `.gs` & 17 Google Sheets).

## `src/layouts/Layout.astro` (2805 dòng, 128.9 KB)
_Khung trang chung, SEO/GTM, Header/Footer, Promo Toast, Wishlist & Tracking sớm_

**Mốc khung HTML / Tab / Script:**
- `171: <script is:inline async src="https://www.googletagmanager.com/gtm.js?id=GTM-5QNN3HFS"></script>`
- `172: <script is:inline>`
- `178: <script is:inline>`
- `246: <script is:inline>`
- `401: <style is:inline>`
- `405: <style is:global>`
- `630: id="itsme-announcement-bar"`
- `665: <header class="sticky top-0 z-30 border-b border-rule/80 bg-paper/88 backdrop-blur-md">`
- `771: <footer`
- `772: id="itsme-site-footer"`
- `1048: id="itsme-promo-toast"`
- `1101: id="itsme-trust-ticker"`
- `1165: <script define:vars={{ webhookForTrack: SITE_CONFIG.googleSheetWebhookUrl }}>`
- `1240: <script>`

**Hàm JS/TS (33 hàm — `dòng:tênHàm`):**
- `174:gtag` · `1173:sGet` · `1180:sSet` · `1186:isPrivateTrackPath` · `1205:trackSessionPageViewOnce` · `1212:trackAreaOnce`
- `1418:getCatalogLookup` · `1466:normalizeCodeSimple` · `1470:getAdminHeartSession` · `1480:getLivePinnedList` · `1495:getLiveDemotedList` · `1510:updateLocalDemotedCache`
- `1533:flushAdminDemotedBatch` · `1586:commitAdminDemotedList` · `1597:getLivePinnedSet` · `1601:setPinSyncBanner` · `1608:updateLocalPinnedCache` · `1626:flushAdminPinnedBatch`
- `1691:commitAdminPinnedList` · `1706:updateAdminCdnPill` · `1747:syncFloatingBottomLeftStack` · `1783:renderPromoToastVisibility` · `1798:renderTrustTicker` · `1847:startTrustTickerLoop`
- `1862:getWishlist` · `1871:saveWishlist` · `1875:showToast` · `1888:updateLangPills` · `1897:applyLang` · `1905:syncWishlistUI`
- `2090:applyMarketingToLayout` · `2301:bindCardButtons` · `2414:setupLayoutControls`

**API `action` gọi sang Apps Script (3):** `adminLogin`, `adminSaveDemoted`, `adminSavePinned`

## `src/components/AdminDashboard.astro` (13570 dòng, 749.1 KB)
_Bảng điều khiển /admin & /admin1 (dùng chung 100%)_

**Mốc khung HTML / Tab / Script:**
- `91: [Mục] 1. PASSWORD LOCK SCREEN`
- `93: id="admin-login-screen"`
- `227: [Mục] 2. UNLOCKED ADMIN DASHBOARD`
- `502: [Mục] TAB 1: OVERVIEW`
- `503: [Panel data-adm-panel="overview"]`
- `722: [Mục] TAB 1A: OPENING CAMPAIGN SURVEY 230K & 1-TAP COUNTER CHECK-IN`
- `723: [Panel data-adm-panel="survey"]`
- `727: [Mục] TAB 1B: PINNED TOP DESIGNS & ADMIN HEART (SHEET 05 B32:B33)`
- `728: [Panel data-adm-panel="pinned"]`
- `861: [Mục] SECTION 2: SILENT DEMOTE TO BOTTOM GROUP (NO STARS / NO BADGES ON PUBLIC WEBSITE!)`
- `957: [Mục] TAB 1C: 3-PROVIDER STORAGE SWITCH + STUDIO 3D/AR & COLORS (SHEET 05 & 09)`
- `958: [Panel data-adm-panel="storage3d"]`
- `1387: [Mục] TAB 1D: QUICK UPLOAD (AUTO-ROUTES MAIN + SUB-PIC + 2D PRINT!)`
- `1388: [Panel data-adm-panel="quickupload"]`
- `1430: [Mục] Step 1: Select Files / Folder & Default Category`
- `1616: [Mục] TAB 2: LUCKY DRAW CONTROL (SHEET 02)`
- `1617: [Panel data-adm-panel="lucky"] (#adm-lucky-form)`
- `2266: [Mục] TAB 3: MARKETING, SEO & SYNONYMS (SHEET 03)`
- `2267: [Panel data-adm-panel="marketing"] (#adm-marketing-form)`
- `2768: [Mục] TAB 3B: FLOATING AFFILIATE / KOL / SHOPEE / TIKTOK (SHEET 07)`
- `2769: [Panel data-adm-panel="promos"]`
- `2876: [Mục] TAB 3C: SMART ANALYTICS, AI MARKETING COACH & UTM BUILDER (SHEET 08)`
- `2877: [Panel data-adm-panel="insights"]`
- `3324: [Mục] TAB 4: CUSTOMERS & ARCHIVES (SHEET 01, 06, 11, 12, 15, 16)`
- `3325: [Panel data-adm-panel="customers"]`
- `3457: [Mục] TAB 5: DRAW HISTORY, 1-YEAR CYCLE & WINNERS CLAIM LIST (SHEET 04)`
- `3458: [Panel data-adm-panel="history"]`
- `3602: [Mục] TAB 6: CHANGE-PIC, WEB REPLACE IMAGE & BATCH STYLE EDITOR`
- `3603: [Panel data-adm-panel="pcsync"]`
- `4195: [Mục] TAB RULES: BUSINESS RULES & THRESHOLDS (SHEET 20)`
- `4196: [Panel data-adm-panel="rules"]`
- `4200: [Mục] TAB 7: NON-IT OWNER HANDBOOK`
- `4201: [Panel data-adm-panel="guide"]`
- `4385: [Mục] MODAL: SAFE RE-AUTH (PRESERVES ALL UNSAVED FORM DATA!)`
- `4387: id="reauth-modal"`
- `4419: [Mục] MODAL: ADD / EDIT CUSTOMER`
- `4643: <style>`
- `4681: <script>`
- `5234: [Route] LOGIN`
- `5268: [Route] RENDER FUNCTIONS`
- `5307: [Route] MULTI-STYLE SELECTOR ROWS HELPER (UPLOAD NHANH & SỬA PHÂN LOẠI)`
- `5412: [Route] QUICK UPLOAD PANEL (AUTO-ROUTED: MAIN / SUB-PIC / 2D PRINT)`
- `6265: [Route] PINNED TOP DESIGNS PANEL`
- `6299: [Panel data-adm-panel="pinned"]`
- `6636: [Route] 3-PROVIDER STORAGE + STUDIO 3D/AR PANEL`
- `6704: [Route] KHO ẢNH: KIỂM TRA THẬT & BÁO CÁO ĐỎ`
- `7184: [Route] PRINT LIBRARY & 3D BLANK GARMENT STUDIO (utils/admin-print-studio.ts)`
- `7304: [Route] RECOLOR HISTORY, STATS & 1-CLICK RESTORE PANEL`
- `8964: [Route] FLOATING PROMO / KOL LINKS (SHEET 07)`
- `9538: [Route] ANALYTICS, AI COACH & UTM BUILDER`
- `10204: [Panel data-adm-panel="rules"]`
- `10722: [Route] 3-TIER INTERNATIONAL SEO KEYWORD MANAGER`
- `10944: [Route] CUSTOMERS TABLE (FLEXIBLE MULTI-FORMAT SEARCH + MULTI-CAMPAIGN PERKS)`
- `11898: [Route] SAVE HANDLERS & ACTIONS`
- `12238: [Route] WEB REPLACE IMAGE (PRESERVES KEYWORDS & STYLES 100% — MAIN + SUB-PIC + 2D PRINT!)`
- `12647: [Route] SUB-PICTURES ("ảnh phụ")`
- `12884: [Route] BATCH STYLE / CATEGORY EDITOR (WEB + SHEET 09 DROPDOWNS)`
- `13049: [Route] LINK SHOPEE, TIKTOK THEO MẪU & MÃ GIẢM KOL (GÓI 19)`
- `13446: [Route] CUSTOMER ADD / EDIT MODAL`

**Hàm JS/TS (155 hàm — `dòng:tênHàm`):**
- `4745:setupAdminDashboard` · `4806:isEn` · `4810:clearPublicSiteCaches` · `4816:saveAdminStateCache` · `4827:getValidEdgeWorkerUrl` · `4836:buildCompactEdgePayload`
- `4909:checkEdgeConfigHealth` · `4935:publishEdgeConfig` · `5013:showBanner` · `5030:toast` · `5038:esc` · `5046:normalizeCode`
- `5058:promptSafeReauth` · `5125:apiPost` · `5160:showUnlocked` · `5182:handleLogout` · `5199:switchTab` · `5269:renderAll`
- `5308:getStyleOptionsHtml` · `5315:getSelectedStylesFromContainer` · `5333:syncStylePreviewPills` · `5350:renumberStyleRows` · `5359:addStyleSelectRow` · `5391:initStyleRowsContainer`
- `5433:extractStemSimple` · `5437:extractExplicitCodeFromName` · `5453:sanitizeCleanCodeFromFilename` · `5467:classifyWebUploadFile` · `5524:detectCategoryFromRelPath` · `5539:buildExistingDuplicateSets`
- `5583:revalidateQuickQueue` · `5664:showDuplicateAlertBanner` · `5678:compressImageToWebpBase64` · `5733:renderQuickQueue` · `5834:addFilesToQuickQueue` · `5878:renderQuickUploadsPanel`
- `6269:printPicture` · `6280:getPinPageItems` · `6290:renderPinPageCounts` · `6298:renderPinPage` · `6316:showPinPage` · `6327:renderPinnedCards`
- `6384:renderDemotedSection` · `6507:renderPinnedPanel` · `6522:showAddedPins` · `6529:addCodesToDemoted` · `6582:addCodesToPinned` · `6637:appendColorRow`
- `6653:appendSeoCollectionRow` · `6676:checkStorageDomainWarnings` · `6717:storeStatus` · `6721:testStores` · `6749:askSheetToCheckStores` · `6776:mirrorNewPictures`
- `6786:refreshStorageReport` · `6812:storeVerdict` · `6822:renderStorageReport` · `6943:renderStorageAndStudioPanel` · `7215:profileOfOrder` · `7307:getEffectiveRecolorItems`
- `7337:computeLocalRecolorStats` · `7373:syncAdminLocalOverrideHint` · `7384:resolveDesignDetailHref` · `7402:renderRecolorHistoryPanel` · `7655:renderOverview` · `7715:renderSurveyAdminTab`
- `7806:renderInlineImagePills` · `7829:flushActiveEmailInputsToState` · `7847:renderEmailSummaryTable` · `7867:loadEmailTabIntoInputs` · `7898:renderModalImageThumbs` · `7937:renderEmailLivePreview`
- `8178:loadEmailTabIntoModal` · `8210:syncModalInputsToStateAndPreview` · `8241:openEmailPreviewModal` · `8253:closeEmailPreviewModal` · `8272:buildCatalogImageUrlForEmail` · `8280:renderEmailCatalogPicker`
- `8360:sendEmailTestRequest` · `8537:announceBirthdayAuto` · `8578:updateWinWarning` · `8619:renderLuckyForm` · `8747:updateBannerPreview` · `8756:updateHotKwPreview`
- `8766:appendSynonymRow` · `8781:renderMarketingForm` · `8883:readWebCopyKeep` · `8891:keepWebCopyText` · `8899:setupWebCopyHideButtons` · `8929:refreshWebCopyHideButton`
- `8943:updateFlashSalePreview` · `8965:normalizePromoTargetUrl` · `8974:normalizePromoMediaUrl` · `8993:getPromoVnTodayYmd` · `8997:getPromoScheduleStatus` · `9010:formatPromoCtr`
- `9017:formatPromoPagesSummary` · `9027:collectPromoRowsFromDom` · `9064:promoBadgeClass` · `9074:renderPromoLivePreview` · `9154:encodePromoFileForUpload` · `9207:uploadPromoMediaFile`
- `9229:updatePromoCardStatusAndThumb` · `9307:appendPromoCard` · `9511:renderPromoLinks` · `9546:safeStatsInt` · `9551:formatIsoToVnShort` · `9560:formatStatsPct`
- `9568:readAdminBizRuleNumber` · `9581:renderRangeAnalyticsSection` · `10209:renderAnalyticsAndHealth` · `10548:updateUtmPreview` · `10725:dedupeSeoTiers` · `10746:renderSeoTierManager`
- `10945:normVnAdmin` · `10955:normPhoneAdmin` · `10961:buildAdminProfileMap` · `10975:lookupAdminProfile` · `10983:isPastVnDateAdmin` · `10995:resolveAdminCampGifts`
- `11013:adminSurveyRowRef` · `11028:applySurveyDeltaAdmin` · `11045:reloadSurveyForAdmin` · `11053:reportGiftErrorAdmin` · `11060:getUnifiedCustomerRows` · `11120:getFilteredCustomers`
- `11167:renderCustomers` · `11593:renderArchives` · `11616:renderDrawCycleAndWinners` · `11841:renderHistory` · `11883:renderPcSync` · `12085:refreshStateFromServer`
- `12101:stopPcAutoPoll` · `12108:startPcAutoPoll` · `12255:getAllKnownDesigns` · `12292:renderReplaceTargetSelect` · `12330:renderReplaceQueue` · `12406:addFilesToReplaceQueue`
- `12660:subLog` · `12668:selectedSubMain` · `12673:renderSubPics` · `12744:runSubPicJob` · `12766:sendSubPic` · `12779:uploadSubPicFiles`
- `12885:parseCatCodesInput` · `12900:setCatCodesInput` · `12908:renderCatSelectedCodesPreview` · `12939:renderCatPickerGrid` · `13052:getShopLinksState` · `13057:renderShopLinksTable`
- `13125:renderShopKolTable` · `13183:renderShopLinksAdmin` · `13193:renderBulkShopLinkErrors` · `13215:saveShopLinksDelta` · `13454:openCustomerModal`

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

