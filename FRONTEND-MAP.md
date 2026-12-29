# ITSME DTG Studio — FRONTEND & EDGE EXACT LINE MAP (`FRONTEND-MAP.md`)

> **Tự động sinh bởi `node ../Upload-Tools/update-code-maps.mjs`** — Chỉ số dòng chính xác 100% cho 4 file `.astro` lớn (>100 KB), `site.ts` và Cloudflare Worker.
> **Cách đọc tiết kiệm token nhất:** Tra bảng mục lục & danh sách `dòng:tênHàm` bên dưới (hoặc `Grep` tên hàm ngay trong file này) → sau đó chỉ `Read` đúng `offset` + `limit <= 350` trên file lớn. Xem thêm `CODE-MAP.md` (danh sách toàn bộ file nhỏ <100 KB) và `../Google-Apps-Script/GAS_MAP.md` (dòng `1–185` cho toàn cảnh 14 file `.gs` & 17 Google Sheets).

## `src/layouts/Layout.astro` (3034 dòng, 138.3 KB)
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

**Hàm JS/TS (38 hàm — `dòng:tênHàm`):**
- `174:gtag` · `1173:sGet` · `1180:sSet` · `1186:isPrivateTrackPath` · `1205:trackSessionPageViewOnce` · `1212:trackAreaOnce`
- `1430:getCatalogLookup` · `1478:normalizeCodeSimple` · `1482:getAdminHeartSession` · `1492:getLivePinnedList` · `1507:getLiveDemotedList` · `1522:updateLocalDemotedCache`
- `1545:flushAdminDemotedBatch` · `1598:commitAdminDemotedList` · `1609:getLiveDesignMoves` · `1613:getLiveHiddenDesigns` · `1617:updateLocalDesignDisplayCache` · `1644:flushAdminDesignDisplayBatch`
- `1761:commitAdminDesignMove` · `1797:getLivePinnedSet` · `1801:setPinSyncBanner` · `1808:updateLocalPinnedCache` · `1826:flushAdminPinnedBatch` · `1891:commitAdminPinnedList`
- `1918:updateAdminCdnPill` · `1959:syncFloatingBottomLeftStack` · `1995:renderPromoToastVisibility` · `2010:renderTrustTicker` · `2059:startTrustTickerLoop` · `2074:getWishlist`
- `2083:saveWishlist` · `2087:showToast` · `2100:updateLangPills` · `2109:applyLang` · `2117:syncWishlistUI` · `2308:applyMarketingToLayout`
- `2519:bindCardButtons` · `2632:setupLayoutControls`

**API `action` gọi sang Apps Script (4):** `adminLogin`, `adminSaveDemoted`, `adminSavePinned`, `adminSetDesignDisplay`

## `src/components/AdminDashboard.astro` (13644 dòng, 752.0 KB)
_Bảng điều khiển /admin & /admin1 (dùng chung 100%)_

**Mốc khung HTML / Tab / Script:**
- `92: [Mục] 1. PASSWORD LOCK SCREEN`
- `94: id="admin-login-screen"`
- `228: [Mục] 2. UNLOCKED ADMIN DASHBOARD`
- `503: [Mục] TAB 1: OVERVIEW`
- `504: [Panel data-adm-panel="overview"]`
- `723: [Mục] TAB 1A: OPENING CAMPAIGN SURVEY 230K & 1-TAP COUNTER CHECK-IN`
- `724: [Panel data-adm-panel="survey"]`
- `728: [Mục] TAB 1B: PINNED TOP DESIGNS & ADMIN HEART (SHEET 05 B32:B33)`
- `729: [Panel data-adm-panel="pinned"]`
- `862: [Mục] SECTION 2: SILENT DEMOTE TO BOTTOM GROUP (NO STARS / NO BADGES ON PUBLIC WEBSITE!)`
- `958: [Mục] TAB 1C: 3-PROVIDER STORAGE SWITCH + STUDIO 3D/AR & COLORS (SHEET 05 & 09)`
- `959: [Panel data-adm-panel="storage3d"]`
- `1388: [Mục] TAB 1D: QUICK UPLOAD (AUTO-ROUTES MAIN + SUB-PIC + 2D PRINT!)`
- `1389: [Panel data-adm-panel="quickupload"]`
- `1431: [Mục] Step 1: Select Files / Folder & Default Category`
- `1617: [Mục] TAB 2: LUCKY DRAW CONTROL (SHEET 02)`
- `1618: [Panel data-adm-panel="lucky"] (#adm-lucky-form)`
- `2267: [Mục] TAB 3: MARKETING, SEO & SYNONYMS (SHEET 03)`
- `2268: [Panel data-adm-panel="marketing"] (#adm-marketing-form)`
- `2769: [Mục] TAB 3B: FLOATING AFFILIATE / KOL / SHOPEE / TIKTOK (SHEET 07)`
- `2770: [Panel data-adm-panel="promos"]`
- `2877: [Mục] TAB 3C: SMART ANALYTICS, AI MARKETING COACH & UTM BUILDER (SHEET 08)`
- `2878: [Panel data-adm-panel="insights"]`
- `3325: [Mục] TAB 4: CUSTOMERS & ARCHIVES (SHEET 01, 06, 11, 12, 15, 16)`
- `3326: [Panel data-adm-panel="customers"]`
- `3458: [Mục] TAB 5: DRAW HISTORY, 1-YEAR CYCLE & WINNERS CLAIM LIST (SHEET 04)`
- `3459: [Panel data-adm-panel="history"]`
- `3603: [Mục] TAB 6: CHANGE-PIC, WEB REPLACE IMAGE & BATCH STYLE EDITOR`
- `3604: [Panel data-adm-panel="pcsync"]`
- `4198: [Mục] TAB RULES: BUSINESS RULES & THRESHOLDS (SHEET 20)`
- `4199: [Panel data-adm-panel="rules"]`
- `4203: [Mục] TAB 7: NON-IT OWNER HANDBOOK`
- `4204: [Panel data-adm-panel="guide"]`
- `4388: [Mục] MODAL: SAFE RE-AUTH (PRESERVES ALL UNSAVED FORM DATA!)`
- `4390: id="reauth-modal"`
- `4422: [Mục] MODAL: ADD / EDIT CUSTOMER`
- `4646: <style>`
- `4684: <script>`
- `5307: [Route] LOGIN`
- `5341: [Route] RENDER FUNCTIONS`
- `5381: [Route] MULTI-STYLE SELECTOR ROWS HELPER (UPLOAD NHANH & SỬA PHÂN LOẠI)`
- `5486: [Route] QUICK UPLOAD PANEL (AUTO-ROUTED: MAIN / SUB-PIC / 2D PRINT)`
- `6339: [Route] PINNED TOP DESIGNS PANEL`
- `6373: [Panel data-adm-panel="pinned"]`
- `6710: [Route] 3-PROVIDER STORAGE + STUDIO 3D/AR PANEL`
- `6778: [Route] KHO ẢNH: KIỂM TRA THẬT & BÁO CÁO ĐỎ`
- `7258: [Route] PRINT LIBRARY & 3D BLANK GARMENT STUDIO (utils/admin-print-studio.ts)`
- `7378: [Route] RECOLOR HISTORY, STATS & 1-CLICK RESTORE PANEL`
- `9038: [Route] FLOATING PROMO / KOL LINKS (SHEET 07)`
- `9612: [Route] ANALYTICS, AI COACH & UTM BUILDER`
- `10278: [Panel data-adm-panel="rules"]`
- `10796: [Route] 3-TIER INTERNATIONAL SEO KEYWORD MANAGER`
- `11018: [Route] CUSTOMERS TABLE (FLEXIBLE MULTI-FORMAT SEARCH + MULTI-CAMPAIGN PERKS)`
- `11972: [Route] SAVE HANDLERS & ACTIONS`
- `12312: [Route] WEB REPLACE IMAGE (PRESERVES KEYWORDS & STYLES 100% — MAIN + SUB-PIC + 2D PRINT!)`
- `12721: [Route] SUB-PICTURES ("ảnh phụ")`
- `12958: [Route] BATCH STYLE / CATEGORY EDITOR (WEB + SHEET 09 DROPDOWNS)`
- `13123: [Route] LINK SHOPEE, TIKTOK THEO MẪU & MÃ GIẢM KOL (GÓI 19)`
- `13520: [Route] CUSTOMER ADD / EDIT MODAL`

**Hàm JS/TS (156 hàm — `dòng:tênHàm`):**
- `4749:setupAdminDashboard` · `4810:isEn` · `4814:clearPublicSiteCaches` · `4820:saveAdminStateCache` · `4831:getValidEdgeWorkerUrl` · `4840:buildCompactEdgePayload`
- `4915:checkEdgeConfigHealth` · `4941:refreshLatestDesignDisplay` · `4991:publishEdgeConfig` · `5072:showBanner` · `5089:toast` · `5097:esc`
- `5105:normalizeCode` · `5117:promptSafeReauth` · `5184:apiPost` · `5219:showUnlocked` · `5241:handleLogout` · `5258:switchTab`
- `5342:renderAll` · `5382:getStyleOptionsHtml` · `5389:getSelectedStylesFromContainer` · `5407:syncStylePreviewPills` · `5424:renumberStyleRows` · `5433:addStyleSelectRow`
- `5465:initStyleRowsContainer` · `5507:extractStemSimple` · `5511:extractExplicitCodeFromName` · `5527:sanitizeCleanCodeFromFilename` · `5541:classifyWebUploadFile` · `5598:detectCategoryFromRelPath`
- `5613:buildExistingDuplicateSets` · `5657:revalidateQuickQueue` · `5738:showDuplicateAlertBanner` · `5752:compressImageToWebpBase64` · `5807:renderQuickQueue` · `5908:addFilesToQuickQueue`
- `5952:renderQuickUploadsPanel` · `6343:printPicture` · `6354:getPinPageItems` · `6364:renderPinPageCounts` · `6372:renderPinPage` · `6390:showPinPage`
- `6401:renderPinnedCards` · `6458:renderDemotedSection` · `6581:renderPinnedPanel` · `6596:showAddedPins` · `6603:addCodesToDemoted` · `6656:addCodesToPinned`
- `6711:appendColorRow` · `6727:appendSeoCollectionRow` · `6750:checkStorageDomainWarnings` · `6791:storeStatus` · `6795:testStores` · `6823:askSheetToCheckStores`
- `6850:mirrorNewPictures` · `6860:refreshStorageReport` · `6886:storeVerdict` · `6896:renderStorageReport` · `7017:renderStorageAndStudioPanel` · `7289:profileOfOrder`
- `7381:getEffectiveRecolorItems` · `7411:computeLocalRecolorStats` · `7447:syncAdminLocalOverrideHint` · `7458:resolveDesignDetailHref` · `7476:renderRecolorHistoryPanel` · `7729:renderOverview`
- `7789:renderSurveyAdminTab` · `7880:renderInlineImagePills` · `7903:flushActiveEmailInputsToState` · `7921:renderEmailSummaryTable` · `7941:loadEmailTabIntoInputs` · `7972:renderModalImageThumbs`
- `8011:renderEmailLivePreview` · `8252:loadEmailTabIntoModal` · `8284:syncModalInputsToStateAndPreview` · `8315:openEmailPreviewModal` · `8327:closeEmailPreviewModal` · `8346:buildCatalogImageUrlForEmail`
- `8354:renderEmailCatalogPicker` · `8434:sendEmailTestRequest` · `8611:announceBirthdayAuto` · `8652:updateWinWarning` · `8693:renderLuckyForm` · `8821:updateBannerPreview`
- `8830:updateHotKwPreview` · `8840:appendSynonymRow` · `8855:renderMarketingForm` · `8957:readWebCopyKeep` · `8965:keepWebCopyText` · `8973:setupWebCopyHideButtons`
- `9003:refreshWebCopyHideButton` · `9017:updateFlashSalePreview` · `9039:normalizePromoTargetUrl` · `9048:normalizePromoMediaUrl` · `9067:getPromoVnTodayYmd` · `9071:getPromoScheduleStatus`
- `9084:formatPromoCtr` · `9091:formatPromoPagesSummary` · `9101:collectPromoRowsFromDom` · `9138:promoBadgeClass` · `9148:renderPromoLivePreview` · `9228:encodePromoFileForUpload`
- `9281:uploadPromoMediaFile` · `9303:updatePromoCardStatusAndThumb` · `9381:appendPromoCard` · `9585:renderPromoLinks` · `9620:safeStatsInt` · `9625:formatIsoToVnShort`
- `9634:formatStatsPct` · `9642:readAdminBizRuleNumber` · `9655:renderRangeAnalyticsSection` · `10283:renderAnalyticsAndHealth` · `10622:updateUtmPreview` · `10799:dedupeSeoTiers`
- `10820:renderSeoTierManager` · `11019:normVnAdmin` · `11029:normPhoneAdmin` · `11035:buildAdminProfileMap` · `11049:lookupAdminProfile` · `11057:isPastVnDateAdmin`
- `11069:resolveAdminCampGifts` · `11087:adminSurveyRowRef` · `11102:applySurveyDeltaAdmin` · `11119:reloadSurveyForAdmin` · `11127:reportGiftErrorAdmin` · `11134:getUnifiedCustomerRows`
- `11194:getFilteredCustomers` · `11241:renderCustomers` · `11667:renderArchives` · `11690:renderDrawCycleAndWinners` · `11915:renderHistory` · `11957:renderPcSync`
- `12159:refreshStateFromServer` · `12175:stopPcAutoPoll` · `12182:startPcAutoPoll` · `12329:getAllKnownDesigns` · `12366:renderReplaceTargetSelect` · `12404:renderReplaceQueue`
- `12480:addFilesToReplaceQueue` · `12734:subLog` · `12742:selectedSubMain` · `12747:renderSubPics` · `12818:runSubPicJob` · `12840:sendSubPic`
- `12853:uploadSubPicFiles` · `12959:parseCatCodesInput` · `12974:setCatCodesInput` · `12982:renderCatSelectedCodesPreview` · `13013:renderCatPickerGrid` · `13126:getShopLinksState`
- `13131:renderShopLinksTable` · `13199:renderShopKolTable` · `13257:renderShopLinksAdmin` · `13267:renderBulkShopLinkErrors` · `13289:saveShopLinksDelta` · `13528:openCustomerModal`

**API `action` gọi sang Apps Script (47):** `adminAddCustomer`, `adminApplyRecolorHistory`, `adminCheckStorageHealth`, `adminDeleteCustomer`, `adminDeleteRecolorLog`, `adminDeleteSubPic`, `adminGetAll`, `adminLogin`, `adminManageQuickUpload`, `adminProcessSubPics`, `adminPublishEdgeConfig`, `adminPublishQuickUploads`, `adminPullWebStats`, `adminQuickUploadPrint`, `adminQuickUploadToDrive`, `adminReplaceImage`, `adminRestoreOriginalImage`, `adminRotateFile`, `adminRunDraw`, `adminSaveDemoted`, `adminSaveDrawCycle`, `adminSaveFlashSale`, `adminSaveLuckyControl`, `adminSaveMarketing`, `adminSavePinned`, `adminSavePromoLinks`, `adminSaveShopLinks`, `adminSaveStorage`, `adminSaveStudioConfig`, `adminScanDriveProducts`, `adminScanDrivePromos`, `adminSendBirthdayEmails`, `adminSendTestEmail`, `adminToggleDemoteDesign`, `adminTogglePinDesign`, `adminTouchUpdated`, `adminTriggerPcCommand`, `adminUpdateCustomer`, `adminUpdateDesignCategories`, `adminUpdateSiteMeta`, `adminUploadPromoMedia`, `adminUploadSubPic`, `luckyClaimWinnerPrize`, `qlUseCustomGift`, `surveyClaimGift`, `surveyClaimGiftItem`, `surveyGetAll`

## `src/components/SurveyManagerSection.astro` (7886 dòng, 417.3 KB)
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
- `4432: [Route] DYNAMIC QUESTIONS EDITOR`
- `5580: [Route] PHASE 4: ALWAYS-OPEN INLINE COUNTER CRM ENTRY, MULTI-USE MANUAL GIFTS & SILENT AUTO-SAVE`
- `6787: [Route] KHÁCH LƯU TẠM: cất khách đang nhập dở, phục vụ khách khác, quay lại nhập tiếp`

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
- `3164:toBirthdayAlertItem` · `3182:announceSearchBirthdays` · `3188:syncCrmBirthday` · `3215:splitCustomerNotes` · `3219:createProfileCardElement` · `3668:applyResultsCollapse`
- `3691:collapseSearchResults` · `3696:cancelAutoOpen` · `3701:clearCustomerSearch` · `3708:queueAutoOpen` · `3724:createSearchHitRow` · `3748:renderQlCounterResults`
- `3844:renderList` · `4062:firstSourceOf` · `4069:renderBirthdayReport` · `4243:renderReports` · `4335:getCurrentCustomQrContext` · `4344:updateCustomQrPreview`
- `4362:renderPresetLinks` · `4433:flushQuestionsFromDom` · `4460:renderQuestionsEditor` · `4580:updateInternalGiftsSummary` · `4592:flushInternalGiftsFromDom` · `4609:renderInternalGiftsEditor`
- `4728:renderConfigFormFromObject` · `4873:updateOfferPreviewPill` · `4898:refreshLockedVoucherText` · `4914:updateScheduleAndVoucherPreviews` · `5059:renderSurveyEmailImagePills` · `5171:collectConfigPayload`
- `5258:setWorkspace` · `5273:refreshFromServer` · `5763:makeOrderDraftId` · `5767:makeCustomGiftId` · `5771:formatNowHms` · `5777:applyWorkspaceDelta`
- `5805:syncCrmGiftUsageFromWorkspace` · `5823:syncCrmNotesFromWorkspace` · `5835:readCrmContact` · `5844:normContact` · `5850:contactBaseAfterSave` · `5860:syncCrmContactFromWorkspace`
- `5883:confirmContactOwner` · `5898:isRetypingContact` · `5909:setCrmSavePill` · `5931:getFilledCrmOrderItems` · `5938:setCrmPayMode` · `5965:renderCrmPaidSummary`
- `5999:onCrmDepositTyped` · `6007:readCrmPayModeFromForm` · `6016:updateCrmEmailHint` · `6043:renderCrmOrderItemsEditor` · `6124:updateCrmPurchasePreview` · `6171:syncMonthFromDobInput`
- `6184:renderCrmPurchaseHistory` · `6236:renderCrmCampaignCheckboxes` · `6288:renderCrmCustomGiftsEditor` · `6417:checkLiveExistingCustomerMatch` · `6447:collectCrmPayload` · `6494:saveCrmLocalDraft`
- `6509:clearCrmLocalDraft` · `6515:canSyncCrmToCloud` · `6537:onCrmFieldChanged` · `6567:triggerCrmSaveNow` · `6752:askStaffWhenIdle` · `6764:runQueuedCrmSaves`
- `6778:recomputeCrmBaseTotals` · `6802:readHeld` · `6811:writeHeld` · `6822:addHeld` · `6826:payloadHasContent` · `6832:snapshotCurrentCustomer`
- `6845:leaveCurrentCustomer` · `6860:linkSavedIds` · `6883:flushHeldCustomers` · `6924:renderHeldCustomers` · `6970:resumeHeldCustomer` · `6983:restoreCustomerToForm`
- `7047:renderCrmOverview` · `7069:refreshCrmFormViews` · `7082:applyCrmFormHeader` · `7115:formHasOrder` · `7121:loadOrderIntoForm` · `7159:syncOrderStatus`
- `7174:forgetOrder` · `7182:ensureCrmSaved` · `7193:switchOrderSameCustomer` · `7213:scrollToCrm` · `7234:openCustomerForWork` · `7247:openBlankCrmForm`
- `7256:closeCurrentCustomer` · `7264:holdCurrentCustomer` · `7280:setCrmNoteStatus` · `7288:isCrmNoteSaved` · `7293:saveNoteNow` · `7316:commitPendingNote`
- `7330:stashRecoverableDraft` · `7338:readLocalDraft` · `7358:resetCrmFormState` · `7488:openCrmModal` · `7516:closeCrmModal` · `7521:jumpToCustomerSearch`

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

## `src/config/site.ts` (1146 dòng, 45.0 KB)
_Cấu hình trung tâm, URL Apps Script / R2 CDN, kiểu dữ liệu & giá trị mặc định_

**Exports (31):**
- `3:SynonymRule` · `8:SeoKeywordTiers` · `14:WebsiteDisplayCopyConfig` · `42:DEFAULT_WEBSITE_COPY` · `76:SiteMarketingConfig` · `112:StorageProviderId`
- `114:DefaultStorageConfig` · `126:DEFAULT_STORAGE_CONFIG` · `139:CLOUDINARY_MIRROR` · `145:ShirtColorOption` · `153:SeoCollectionItem` · `163:DEFAULT_SHIRT_COLORS`
- `176:DEFAULT_SEO_COLLECTIONS` · `212:CustomerEmailTemplateItem` · `220:CustomerEmailTemplatesConfig` · `229:SurveyQuestionItem` · `238:SurveyInternalGiftItem` · `245:SurveyCampaignRecord`
- `277:SurveyConfig` · `336:SURVEY_PRESET_SOURCES` · `345:DEFAULT_SURVEY_CONFIG` · `419:DEFAULT_EMAIL_TEMPLATES` · `476:SITE_CONFIG` · `500:DEFAULT_MARKETING_CONFIG`
- `636:PrintZoneId` · `637:BlankShapeType` · `672:BlankGarmentPreset` · `689:PrintOverrideMeta` · `703:CustomPrintStudioConfig` · `754:DEFAULT_BLANK_GARMENTS`
- `1109:DEFAULT_CUSTOM_PRINT_STUDIO_CONFIG`

## `../Cloudflare-CDN/worker-gdrive-cache.js` (416 dòng, 17.0 KB)
_Cloudflare Worker Edge Proxy (/d/, /r2/, /config, /admin/r2-*, /email/send)_

**Mốc khung HTML / Tab / Script:**
- `286: [Route] 3. Route 0: Fast Edge Site Config -> GET /config (~30ms worldwide!)`
- `331: [Route] 5. Route A: Google Drive Image Proxy & Edge Cache -> /d/<fileId>?w=720`
- `383: [Route] 6. Route B: Cloudflare R2 Bucket Direct Serve -> /r2/<key>`

**Hàm JS/TS (4 hàm — `dòng:tênHàm`):**
- `33:corsHeaders` · `43:jsonRes` · `53:isAuthorizedAdmin` · `60:parseSenderField`

