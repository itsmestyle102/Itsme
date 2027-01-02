# ITSME DTG Studio — FRONTEND & EDGE EXACT LINE MAP (`FRONTEND-MAP.md`)

> **Tự động sinh bởi `node ../Upload-Tools/update-code-maps.mjs`** — Chỉ số dòng chính xác 100% cho 4 file `.astro` lớn (>100 KB), `site.ts` và Cloudflare Worker.
> **Cách đọc tiết kiệm token nhất:** Tra bảng mục lục & danh sách `dòng:tênHàm` bên dưới (hoặc `Grep` tên hàm ngay trong file này) → sau đó chỉ `Read` đúng `offset` + `limit <= 350` trên file lớn. Xem thêm `CODE-MAP.md` (danh sách toàn bộ file nhỏ <100 KB) và `../Google-Apps-Script/GAS_MAP.md` (dòng `1–185` cho toàn cảnh 14 file `.gs` & 17 Google Sheets).

## `src/layouts/Layout.astro` (3509 dòng, 159.2 KB)
_Khung trang chung, SEO/GTM, Header/Footer, Promo Toast, Wishlist & Tracking sớm_

**Mốc khung HTML / Tab / Script:**
- `140: <script is:inline async src="https://www.googletagmanager.com/gtm.js?id=GTM-5QNN3HFS"></script>`
- `141: <script is:inline>`
- `147: <script is:inline>`
- `217: <script is:inline>`
- `372: <style is:inline>`
- `376: <style is:global>`
- `734: id="itsme-announcement-bar"`
- `789: <header class="sticky top-0 z-30 border-b border-rule/80 bg-paper/88 backdrop-blur-md">`
- `927: <footer`
- `928: id="itsme-site-footer"`
- `1255: id="itsme-promo-toast"`
- `1308: id="itsme-trust-ticker"`
- `1375: <script define:vars={{ webhookForTrack: SITE_CONFIG.googleSheetWebhookUrl }}>`
- `1452: <script>`
- `3495: <script>`
- `3503: <script>`

**Hàm JS/TS (42 hàm — `dòng:tênHàm`):**
- `143:gtag` · `1383:sGet` · `1390:sSet` · `1396:isPrivateTrackPath` · `1415:trackSessionPageViewOnce` · `1422:trackAreaOnce`
- `1653:getCatalogCache` · `1661:getCatalogLookup` · `1700:ensureCatalog` · `1736:normalizeCodeSimple` · `1740:getAdminHeartSession` · `1750:getLivePinnedList`
- `1765:getLiveDemotedList` · `1780:updateLocalDemotedCache` · `1803:flushAdminDemotedBatch` · `1856:commitAdminDemotedList` · `1867:getLiveDesignMoves` · `1871:getLiveHiddenDesigns`
- `1875:getLiveSaleTags` · `1879:updateLocalSaleTagsCache` · `1905:updateLocalDesignDisplayCache` · `1949:flushAdminDesignDisplayBatch` · `2070:commitAdminDesignMove` · `2106:getLivePinnedSet`
- `2110:setPinSyncBanner` · `2117:updateLocalPinnedCache` · `2135:flushAdminPinnedBatch` · `2200:commitAdminPinnedList` · `2229:updateAdminCdnPill` · `2270:syncFloatingBottomLeftStack`
- `2317:renderPromoToastVisibility` · `2332:renderTrustTicker` · `2381:startTrustTickerLoop` · `2396:getWishlist` · `2405:saveWishlist` · `2409:showToast`
- `2422:updateLangPills` · `2431:applyLang` · `2439:syncWishlistUI` · `2636:applyMarketingToLayout` · `2903:bindCardButtons` · `3032:setupLayoutControls`

**API `action` gọi sang Apps Script (3):** `adminSaveDemoted`, `adminSavePinned`, `adminSetDesignDisplay`

## `src/components/AdminDashboard.astro` (13747 dòng, 760.6 KB)
_Bảng điều khiển /admin & /admin1 (dùng chung 100%)_

**Mốc khung HTML / Tab / Script:**
- `107: [Mục] 1. PASSWORD LOCK SCREEN`
- `109: id="admin-login-screen"`
- `221: [Mục] 2. UNLOCKED ADMIN DASHBOARD`
- `486: [Mục] TAB 1: OVERVIEW`
- `487: [Panel data-adm-panel="overview"]`
- `693: [Mục] TAB 1A: OPENING CAMPAIGN SURVEY 230K & 1-TAP COUNTER CHECK-IN`
- `694: [Panel data-adm-panel="survey"]`
- `698: [Mục] TAB 1B: PINNED TOP DESIGNS & ADMIN HEART (SHEET 05 B32:B33)`
- `699: [Panel data-adm-panel="pinned"]`
- `832: [Mục] SECTION 2: SILENT DEMOTE TO BOTTOM GROUP (NO STARS / NO BADGES ON PUBLIC WEBSITE!)`
- `928: [Mục] TAB 1C: 3-PROVIDER STORAGE SWITCH + STUDIO 3D/AR & COLORS (SHEET 05 & 09)`
- `929: [Panel data-adm-panel="storage3d"]`
- `1346: [Mục] TAB 1D: QUICK UPLOAD (AUTO-ROUTES MAIN + SUB-PIC + 2D PRINT!)`
- `1347: [Panel data-adm-panel="quickupload"]`
- `1389: [Mục] Step 1: Select Files / Folder & Default Category`
- `1582: [Mục] TAB 2: LUCKY DRAW CONTROL (SHEET 02)`
- `1583: [Panel data-adm-panel="lucky"] (#adm-lucky-form)`
- `2155: [Mục] TAB 3: MARKETING, SEO & SYNONYMS (SHEET 03)`
- `2156: [Panel data-adm-panel="marketing"] (#adm-marketing-form)`
- `2657: [Mục] TAB 3B: FLOATING AFFILIATE / KOL / SHOPEE / TIKTOK (SHEET 07 & 21)`
- `2658: [Panel data-adm-panel="promos"]`
- `2810: [Mục] TAB 3C: SMART ANALYTICS, AI MARKETING COACH & UTM BUILDER (SHEET 08)`
- `2811: [Panel data-adm-panel="insights"]`
- `3367: [Mục] TAB 4: CUSTOMERS & ARCHIVES (SHEET 01, 06, 11, 12, 15, 16)`
- `3368: [Panel data-adm-panel="customers"]`
- `3511: [Mục] TAB 5: DRAW HISTORY, 1-YEAR CYCLE & WINNERS CLAIM LIST (SHEET 04)`
- `3512: [Panel data-adm-panel="history"]`
- `3656: [Mục] TAB 6: CHANGE-PIC, WEB REPLACE IMAGE & BATCH STYLE EDITOR`
- `3657: [Panel data-adm-panel="pcsync"]`
- `4288: [Mục] TAB RULES: BUSINESS RULES & THRESHOLDS (SHEET 20)`
- `4289: [Panel data-adm-panel="rules"]`
- `4293: [Mục] TAB 7: NON-IT OWNER HANDBOOK`
- `4294: [Panel data-adm-panel="guide"]`
- `4397: [Mục] MODAL: SAFE RE-AUTH (PRESERVES ALL UNSAVED FORM DATA!)`
- `4399: id="reauth-modal"`
- `4438: [Mục] MODAL: ADD / EDIT CUSTOMER`
- `4730: <style>`
- `4773: <script>`
- `5322: [Route] LOGIN`
- `5390: [Route] ĐỔI MẬT KHẨU`
- `5407: [Route] RENDER FUNCTIONS`
- `5442: [Route] MULTI-STYLE SELECTOR ROWS HELPER (UPLOAD NHANH & SỬA PHÂN LOẠI)`
- `5547: [Route] QUICK UPLOAD PANEL (AUTO-ROUTED: MAIN / SUB-PIC / 2D PRINT)`
- `6486: [Route] PINNED TOP DESIGNS PANEL`
- `6520: [Panel data-adm-panel="pinned"]`
- `6857: [Route] 3-PROVIDER STORAGE + STUDIO 3D/AR PANEL`
- `6925: [Route] KHO ẢNH: KIỂM TRA THẬT & BÁO CÁO ĐỎ`
- `7405: [Route] PRINT LIBRARY & 3D BLANK GARMENT STUDIO (utils/admin-print-studio.ts)`
- `7570: [Route] RECOLOR HISTORY, STATS & 1-CLICK RESTORE PANEL`
- `8527: [Panel data-adm-panel="marketing"]`
- `8666: [Route] FLOATING PROMO / KOL LINKS (SHEET 07)`
- `9249: [Route] ANALYTICS, AI COACH & UTM BUILDER`
- `10424: [Route] 3-TIER INTERNATIONAL SEO KEYWORD MANAGER`
- `10646: [Route] CUSTOMERS TABLE (FLEXIBLE MULTI-FORMAT SEARCH + MULTI-CAMPAIGN PERKS)`
- `11754: [Route] SAVE HANDLERS & ACTIONS`
- `12099: [Route] WEB REPLACE IMAGE (PRESERVES KEYWORDS & STYLES 100% — MAIN + SUB-PIC + 2D PRINT!)`
- `12602: [Route] SUB-PICTURES ("ảnh phụ")`
- `13053: [Route] BATCH STYLE / CATEGORY EDITOR (WEB + SHEET 09 DROPDOWNS)`
- `13220: [Route] LINK SHOPEE, TIKTOK THEO MẪU & MÃ GIẢM KOL (GÓI 19)`
- `13617: [Route] CUSTOMER ADD / EDIT MODAL`

**Hàm JS/TS (161 hàm — `dòng:tênHàm`):**
- `4858:setupAdminDashboard` · `4923:isEn` · `4927:clearPublicSiteCaches` · `4933:saveAdminStateCache` · `4944:checkEdgeConfigHealth` · `4970:publishEdgeConfig`
- `5010:showBanner` · `5027:toast` · `5035:esc` · `5043:normalizeCode` · `5055:promptSafeReauth` · `5117:apiPost`
- `5157:loadLatest` · `5169:loadDashboard` · `5183:showUnlocked` · `5208:handleLogout` · `5236:switchTab` · `5323:signIn`
- `5331:holdSession` · `5341:showLoading` · `5382:showLoginAgain` · `5408:renderAll` · `5443:getStyleOptionsHtml` · `5450:getSelectedStylesFromContainer`
- `5468:syncStylePreviewPills` · `5485:renumberStyleRows` · `5494:addStyleSelectRow` · `5526:initStyleRowsContainer` · `5569:extractStemSimple` · `5573:extractExplicitCodeFromName`
- `5589:sanitizeCleanCodeFromFilename` · `5603:classifyWebUploadFile` · `5660:detectCategoryFromRelPath` · `5675:buildExistingDuplicateSets` · `5719:revalidateQuickQueue` · `5800:showDuplicateAlertBanner`
- `5814:compressImageToWebpBase64` · `5915:renderQuickQueue` · `6066:addFilesToQuickQueue` · `6109:renderQuickUploadsPanel` · `6490:printPicture` · `6501:getPinPageItems`
- `6511:renderPinPageCounts` · `6519:renderPinPage` · `6537:showPinPage` · `6548:renderPinnedCards` · `6605:renderDemotedSection` · `6728:renderPinnedPanel`
- `6743:showAddedPins` · `6750:addCodesToDemoted` · `6803:addCodesToPinned` · `6858:appendColorRow` · `6874:appendSeoCollectionRow` · `6897:checkStorageDomainWarnings`
- `6938:storeStatus` · `6942:testStores` · `6970:askSheetToCheckStores` · `6997:mirrorNewPictures` · `7007:refreshStorageReport` · `7033:storeVerdict`
- `7043:renderStorageReport` · `7164:renderStorageAndStudioPanel` · `7437:profileOfOrder` · `7573:getEffectiveRecolorItems` · `7603:computeLocalRecolorStats` · `7639:syncAdminLocalOverrideHint`
- `7650:resolveDesignDetailHref` · `7668:renderRecolorHistoryPanel` · `7919:renderOverview` · `7965:renderSurveyAdminTab` · `8025:readEmailDeliveryInputs` · `8145:announceBirthdayAuto`
- `8171:updateWinWarning` · `8212:renderLuckyForm` · `8331:updateBannerPreview` · `8340:updateHotKwPreview` · `8350:appendSynonymRow` · `8367:synonymTriggerTokens`
- `8378:findSynonymRowByKeyword` · `8389:focusAndScrollSynonymRow` · `8407:openAddSynonymFromMissed` · `8432:renderMarketingForm` · `8585:readWebCopyKeep` · `8593:keepWebCopyText`
- `8601:setupWebCopyHideButtons` · `8631:refreshWebCopyHideButton` · `8645:updateFlashSalePreview` · `8667:normalizePromoTargetUrl` · `8676:normalizePromoMediaUrl` · `8695:getPromoVnTodayYmd`
- `8699:getPromoScheduleStatus` · `8712:formatPromoCtr` · `8719:formatPromoPagesSummary` · `8729:collectPromoRowsFromDom` · `8766:promoBadgeClass` · `8776:renderPromoLivePreview`
- `8856:encodePromoFileForUpload` · `8909:uploadPromoMediaFile` · `8931:updatePromoCardStatusAndThumb` · `9009:appendPromoCard` · `9222:renderPromoLinks` · `9258:safeStatsInt`
- `9263:formatIsoToVnShort` · `9272:formatStatsPct` · `9280:readAdminBizRuleNumber` · `9293:renderRangeAnalyticsSection` · `9915:renderAnalyticsAndHealth` · `10250:updateUtmPreview`
- `10427:dedupeSeoTiers` · `10448:renderSeoTierManager` · `10647:normVnAdmin` · `10657:normPhoneAdmin` · `10663:buildAdminProfileMap` · `10677:lookupAdminProfile`
- `10685:isPastVnDateAdmin` · `10697:resolveAdminCampGifts` · `10715:adminSurveyRowRef` · `10730:applySurveyDeltaAdmin` · `10748:reloadSurveyForAdmin` · `10757:splitAdminNotes`
- `10761:isResolvedComplaintLineAdmin` · `10767:isBenignNoteLineAdmin` · `10773:isOpenComplaintLineAdmin` · `10778:hasOpenComplaintAdmin` · `10784:renderAdminTierBadgesHtml` · `10812:renderAdminComplaintLinesHtml`
- `10828:reportGiftErrorAdmin` · `10835:getUnifiedCustomerRows` · `10895:getFilteredCustomers` · `10949:renderCustomers` · `11459:renderArchives` · `11482:renderDrawCycleAndWinners`
- `11697:renderHistory` · `11739:renderPcSync` · `11945:refreshStateFromServer` · `11962:stopPcAutoPoll` · `11969:startPcAutoPoll` · `12117:getAllKnownDesigns`
- `12181:renderReplaceTargetSelect` · `12219:renderReplaceQueue` · `12339:addFilesToReplaceQueue` · `12629:subLog` · `12637:selectedSubMain` · `12642:renderSubPics`
- `12715:revalidateSubQueue` · `12747:renderSubQueue` · `12831:addSubFilesToQueue` · `12870:runSubPicJob` · `12892:sendSubPic` · `12907:startSubQueueUpload`
- `13054:parseCatCodesInput` · `13069:setCatCodesInput` · `13077:renderCatSelectedCodesPreview` · `13108:renderCatPickerGrid` · `13223:getShopLinksState` · `13228:renderShopLinksTable`
- `13296:renderShopKolTable` · `13354:renderShopLinksAdmin` · `13364:renderBulkShopLinkErrors` · `13386:saveShopLinksDelta` · `13625:openCustomerModal`

**API `action` gọi sang Apps Script (46):** `adminAddCustomer`, `adminApplyRecolorHistory`, `adminCheckStorageHealth`, `adminDeleteCustomer`, `adminDeleteRecolorLog`, `adminDeleteSubPic`, `adminGetAll`, `adminManageQuickUpload`, `adminProcessSubPics`, `adminPublishEdgeConfig`, `adminPublishQuickUploads`, `adminPullWebStats`, `adminQuickUploadPrint`, `adminQuickUploadToDrive`, `adminReplaceImage`, `adminRestoreOriginalImage`, `adminRotateFile`, `adminRunDraw`, `adminSaveDemoted`, `adminSaveDrawCycle`, `adminSaveFlashSale`, `adminSaveLuckyControl`, `adminSaveMarketing`, `adminSavePinned`, `adminSavePromoLinks`, `adminSaveShopLinks`, `adminSaveStorage`, `adminSaveStudioConfig`, `adminScanDriveProducts`, `adminScanDrivePromos`, `adminSendBirthdayEmails`, `adminToggleDemoteDesign`, `adminTogglePinDesign`, `adminTouchUpdated`, `adminTriggerPcCommand`, `adminUpdateCustomer`, `adminUpdateDesignCategories`, `adminUpdateSiteMeta`, `adminUploadPromoMedia`, `adminUploadSubPic`, `luckyClaimWinnerPrize`, `qlUpsertCustomer`, `qlUseCustomGift`, `surveyClaimGift`, `surveyClaimGiftItem`, `surveyGetAll`

## `src/components/SurveyManagerSection.astro` (8028 dòng, 422.1 KB)
_Quầy /ql & Khung quản trị Khảo sát 230K / Thẻ khách / Check-in quà_

**Mốc khung HTML / Tab / Script:**
- `30: [Mục] /ql DEFAULT COUNTER PRIVACY-FIRST WORKSPACE`
- `35: [Mục] MANAGEMENT & STATS WORKSPACE (Inline on /admin; True Full-Screen Window on /ql!)`
- `306: [Mục] SUBTAB 1: CAMPAIGN RESPONSES & FILTERS`
- `307: [Subtab data-svm-panel="checkin"]`
- `462: [Mục] SUBTAB 2: CAMPAIGN & QUESTIONS EDITOR (2-WAY SYNC)`
- `463: [Subtab data-svm-panel="config"]`
- `1150: [Mục] SUBTAB 3: CAMPAIGN HISTORY TABLE (Point 1 & Point 3!)`
- `1151: [Subtab data-svm-panel="campaigns"]`
- `1183: [Mục] SUBTAB 4: TRACKING SOURCE & BIRTHDAY ANALYTICS`
- `1184: [Subtab data-svm-panel="report"]`
- `1305: [Mục] SUBTAB 5: READY-TO-USE LINKS & LIVE QR GENERATOR`
- `1306: [Subtab data-svm-panel="links"]`
- `1431: <style is:global>`
- `1540: <script>`
- `1722: [Route] LƯU NHANH TẠI QUẦY (/ql)`
- `1797: [Subtab data-svm-panel="config"]`
- `3130: [Route] SINH NHẬT KHÁCH`
- `4601: [Route] DYNAMIC QUESTIONS EDITOR`
- `5722: [Route] PHASE 4: ALWAYS-OPEN INLINE COUNTER CRM ENTRY, MULTI-USE MANUAL GIFTS & SILENT AUTO-SAVE`
- `6929: [Route] KHÁCH LƯU TẠM: cất khách đang nhập dở, phục vụ khách khác, quay lại nhập tiếp`

**Hàm JS/TS (166 hàm — `dòng:tênHàm`):**
- `1564:setupSurveyManagerSection` · `1647:isMgmtModalOpen` · `1651:isCrmSectionVisible` · `1658:openManagementModal` · `1674:activeMgmtPanel` · `1678:renderMgmtHeader`
- `1685:renderMgmtPanel` · `1693:flushMgmtViews` · `1700:refreshMgmtViews` · `1713:ensureConfigFormReady` · `1718:dropWorkspaceStamp` · `1734:lockQuickCard`
- `1740:finishQuickSave` · `1753:planQuickRefresh` · `1758:runQuickRefresh` · `1782:closeManagementModal` · `1850:toast` · `1856:esc`
- `1864:normSearch` · `1874:getAuth` · `1884:canEditSurvey` · `1890:callApi` · `1906:reportClaimError` · `1912:switchSubtab`
- `1950:getSiteBase` · `1954:normalizePhoneDigits` · `1960:formatPhoneHighlight` · `1976:buildSocialHref` · `1984:matchesFlexibleQuery` · `2039:buildProfileLookupMap`
- `2053:findProfileForItem` · `2060:getFilteredResponses` · `2101:getFilteredProfiles` · `2191:renderCampaignSelectorAndHistory` · `2422:buildGiftStatsByCampaign` · `2452:renderCampaignGiftStatsHtml`
- `2476:renderDataWarnings` · `2488:renderKpis` · `2559:populateSourceFilterOptions` · `2576:renderLuckyDrawAlertHtml` · `2646:bindLuckyWinnerButtons` · `2677:formatVnd`
- `2683:splitOfferAndCriteria` · `2705:resolveCampaignGiftsClient` · `2751:isPastVnDate` · `2757:surveyRowPayload` · `2774:renderGiftRowsHtml` · `2871:bindGiftButtons`
- `2922:setWholeCampaignClaim` · `2952:resolveCustomGiftClient` · `2969:computeProfileBenefitSummary` · `3056:customGiftRef` · `3067:claimEverythingForProfile` · `3133:profileKey`
- `3138:findBirthdayGift` · `3143:birthdayGiftText` · `3153:giveBirthdayGift` · `3195:openBirthdayProfile` · `3211:toBirthdayAlertItem` · `3229:announceSearchBirthdays`
- `3235:syncCrmBirthday` · `3262:splitCustomerNotes` · `3266:isResolvedComplaintLineClient` · `3272:isBenignNoteLineClient` · `3278:isOpenComplaintLineClient` · `3283:profileHasOpenComplaint`
- `3289:renderProfileTierBadgesHtml` · `3321:resolveProfileComplaint` · `3350:createProfileCardElement` · `3832:applyResultsCollapse` · `3855:collapseSearchResults` · `3860:cancelAutoOpen`
- `3865:clearCustomerSearch` · `3872:queueAutoOpen` · `3888:createSearchHitRow` · `3915:renderQlCounterResults` · `4011:renderList` · `4231:firstSourceOf`
- `4238:renderBirthdayReport` · `4412:renderReports` · `4504:getCurrentCustomQrContext` · `4513:updateCustomQrPreview` · `4531:renderPresetLinks` · `4602:flushQuestionsFromDom`
- `4629:renderQuestionsEditor` · `4749:updateInternalGiftsSummary` · `4761:flushInternalGiftsFromDom` · `4778:renderInternalGiftsEditor` · `4897:renderConfigFormFromObject` · `5035:updateOfferPreviewPill`
- `5060:refreshLockedVoucherText` · `5076:updateScheduleAndVoucherPreviews` · `5221:renderSurveyEmailSummaryCard` · `5308:collectConfigPayload` · `5388:setWorkspace` · `5407:refreshFromServer`
- `5905:makeOrderDraftId` · `5909:makeCustomGiftId` · `5913:formatNowHms` · `5919:applyWorkspaceDelta` · `5947:syncCrmGiftUsageFromWorkspace` · `5965:syncCrmNotesFromWorkspace`
- `5977:readCrmContact` · `5986:normContact` · `5992:contactBaseAfterSave` · `6002:syncCrmContactFromWorkspace` · `6025:confirmContactOwner` · `6040:isRetypingContact`
- `6051:setCrmSavePill` · `6073:getFilledCrmOrderItems` · `6080:setCrmPayMode` · `6107:renderCrmPaidSummary` · `6141:onCrmDepositTyped` · `6149:readCrmPayModeFromForm`
- `6158:updateCrmEmailHint` · `6185:renderCrmOrderItemsEditor` · `6266:updateCrmPurchasePreview` · `6313:syncMonthFromDobInput` · `6326:renderCrmPurchaseHistory` · `6378:renderCrmCampaignCheckboxes`
- `6430:renderCrmCustomGiftsEditor` · `6559:checkLiveExistingCustomerMatch` · `6589:collectCrmPayload` · `6636:saveCrmLocalDraft` · `6651:clearCrmLocalDraft` · `6657:canSyncCrmToCloud`
- `6679:onCrmFieldChanged` · `6709:triggerCrmSaveNow` · `6894:askStaffWhenIdle` · `6906:runQueuedCrmSaves` · `6920:recomputeCrmBaseTotals` · `6944:readHeld`
- `6953:writeHeld` · `6964:addHeld` · `6968:payloadHasContent` · `6974:snapshotCurrentCustomer` · `6987:leaveCurrentCustomer` · `7002:linkSavedIds`
- `7025:flushHeldCustomers` · `7066:renderHeldCustomers` · `7112:resumeHeldCustomer` · `7125:restoreCustomerToForm` · `7189:renderCrmOverview` · `7211:refreshCrmFormViews`
- `7224:applyCrmFormHeader` · `7257:formHasOrder` · `7263:loadOrderIntoForm` · `7301:syncOrderStatus` · `7316:forgetOrder` · `7324:ensureCrmSaved`
- `7335:switchOrderSameCustomer` · `7355:scrollToCrm` · `7376:openCustomerForWork` · `7389:openBlankCrmForm` · `7398:closeCurrentCustomer` · `7406:holdCurrentCustomer`
- `7422:setCrmNoteStatus` · `7430:isCrmNoteSaved` · `7435:saveNoteNow` · `7458:commitPendingNote` · `7472:stashRecoverableDraft` · `7480:readLocalDraft`
- `7500:resetCrmFormState` · `7630:openCrmModal` · `7658:closeCrmModal` · `7663:jumpToCustomerSearch`

## `src/components/ShirtInteractiveStudio.astro` (3004 dòng, 130.3 KB)
_Studio đổi màu vải 2D, Bút chỉnh tay, Lưu màu Admin, 3D Catwalk & Camera AR_

**Mốc khung HTML / Tab / Script:**
- `195: [Mục] CUSTOMER & ADMIN: FULL 3-BRUSH RETOUCH & BLUR STUDIO (100% IDENTICAL!)`
- `289: [Mục] ADMIN-ONLY: PERMANENT SHIRT RECOLOR SAVE/RESTORE BAR`
- `396: [Mục] FULL 3D CATWALK + LIVE CAMERA AR MODAL`
- `405: [Mục] Modal Header`
- `449: [Mục] Modal Stage Body`
- `594: <style>`
- `726: <script>`
- `1481: [Route] ADMIN INTERACTIVE BRUSH & BLUR STUDIO`
- `1737: [Route] ADMIN PERMANENT RECOLOR & RESTORE HANDLERS`
- `1866: [Route] PRINT SWAP BOX (DetailPrintSwapDock.astro)`
- `2160: [Route] 3D CATWALK RUNWAY (THREE.JS LAZY LOADED!)`
- `2682: [Route] LIVE CAMERA AR TRY-ON (MEDIAPIPE POSE)`

**Hàm JS/TS (47 hàm — `dòng:tênHàm`):**
- `762:setupShirtInteractiveStudio` · `894:normalizeHexColor` · `905:getAdminToken` · `913:hasPermanentOverride` · `920:resolveTrueOriginalUrl` · `930:syncBrushUIState`
- `962:syncAdminBarUI` · `983:isEn` · `986:toast` · `992:getCurrentImgUrl` · `996:invalidateSourceCache` · `1009:buildStorageWithoutOverride`
- `1021:ensureSourceCanvas` · `1108:tryStudioOverlayComposite` · `1141:getFabricMask` · `1152:applyShirtColor` · `1158:announceShirt` · `1166:paintShirtColor`
- `1262:rerenderLiveBrushPreview` · `1312:syncSwatchHighlights` · `1320:renderSwatches` · `1354:downloadCanvasWithWatermark` · `1482:ensureBrushCursor` · `1495:updateStageBrushBanner`
- `1529:setBrushModeActive` · `1567:mapPointerToCanvasXY` · `1576:updateBrushCursorRing` · `1738:persistLocalOverrideInBrowserCache` · `1786:encodeCanvasForPermanentUpload` · `1818:renderHighResPermanentCanvas`
- `1828:loadHighResShirt` · `1870:currentShirt` · `1907:callAdminEndpoint` · `1924:runAdminSavePermanentColor` · `2038:runAdminRestoreOriginal` · `2194:createShirtTextureCanvas`
- `2247:update3DShirtTexture` · `2263:isThreePanelOpen` · `2273:stopThreeLoop` · `2280:startThreeLoop` · `2287:initThreeStudio` · `2700:stopArCamera`
- `2714:startArCamera` · `2864:switchStudioModalTab` · `2879:open3dModal` · `2887:close3dModal` · `2906:applyStudioConfig`

**API `action` gọi sang Apps Script (2):** `adminPermanentRecolor`, `adminRestoreOriginalImage`

## `src/config/site.ts` (1232 dòng, 48.1 KB)
_Cấu hình trung tâm, URL Apps Script / R2 CDN, kiểu dữ liệu & giá trị mặc định_

**Exports (33):**
- `18:SynonymRule` · `23:SeoKeywordTiers` · `29:WebsiteDisplayCopyConfig` · `57:DEFAULT_WEBSITE_COPY` · `91:SiteMarketingConfig` · `127:StorageProviderId`
- `129:DefaultStorageConfig` · `141:DEFAULT_STORAGE_CONFIG` · `154:CLOUDINARY_MIRROR` · `160:ShirtColorOption` · `168:SeoCollectionItem` · `178:DEFAULT_SHIRT_COLORS`
- `191:DEFAULT_SEO_COLLECTIONS` · `227:CustomerEmailTemplateItem` · `235:CustomerEmailTemplatesConfig` · `244:SurveyQuestionItem` · `253:SurveyInternalGiftItem` · `260:SurveyCampaignRecord`
- `292:SurveyConfig` · `351:SURVEY_PRESET_SOURCES` · `360:DEFAULT_SURVEY_CONFIG` · `434:DEFAULT_EMAIL_TEMPLATES` · `491:SITE_CONFIG` · `515:DEFAULT_MARKETING_CONFIG`
- `651:PrintZoneId` · `652:BlankShapeType` · `690:CustomGlbColorMode` · `693:BlankGarmentPreset` · `712:PrintOverrideMeta` · `729:BgRemoveCustomerMode`
- `732:CustomPrintStudioConfig` · `799:DEFAULT_BLANK_GARMENTS` · `1187:DEFAULT_CUSTOM_PRINT_STUDIO_CONFIG`

## `../Cloudflare-CDN/worker-gdrive-cache.js` (416 dòng, 17.0 KB)
_Cloudflare Worker Edge Proxy (/d/, /r2/, /config, /admin/r2-*, /email/send)_

**Mốc khung HTML / Tab / Script:**
- `286: [Route] 3. Route 0: Fast Edge Site Config -> GET /config (~30ms worldwide!)`
- `331: [Route] 5. Route A: Google Drive Image Proxy & Edge Cache -> /d/<fileId>?w=720`
- `383: [Route] 6. Route B: Cloudflare R2 Bucket Direct Serve -> /r2/<key>`

**Hàm JS/TS (4 hàm — `dòng:tênHàm`):**
- `33:corsHeaders` · `43:jsonRes` · `53:isAuthorizedAdmin` · `60:parseSenderField`

