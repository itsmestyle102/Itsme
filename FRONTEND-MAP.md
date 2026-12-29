# ITSME DTG Studio — FRONTEND & EDGE EXACT LINE MAP (`FRONTEND-MAP.md`)

> **Tự động sinh bởi `node ../Upload-Tools/update-code-maps.mjs`** — Chỉ số dòng chính xác 100% cho 4 file `.astro` lớn (>100 KB), `site.ts` và Cloudflare Worker.
> **Cách đọc tiết kiệm token nhất:** Tra bảng mục lục & danh sách `dòng:tênHàm` bên dưới (hoặc `Grep` tên hàm ngay trong file này) → sau đó chỉ `Read` đúng `offset` + `limit <= 350` trên file lớn. Xem thêm `CODE-MAP.md` (danh sách toàn bộ file nhỏ <100 KB) và `../Google-Apps-Script/GAS_MAP.md` (dòng `1–185` cho toàn cảnh 14 file `.gs` & 17 Google Sheets).

## `src/layouts/Layout.astro` (3112 dòng, 141.6 KB)
_Khung trang chung, SEO/GTM, Header/Footer, Promo Toast, Wishlist & Tracking sớm_

**Mốc khung HTML / Tab / Script:**
- `172: <script is:inline async src="https://www.googletagmanager.com/gtm.js?id=GTM-5QNN3HFS"></script>`
- `173: <script is:inline>`
- `179: <script is:inline>`
- `247: <script is:inline>`
- `402: <style is:inline>`
- `406: <style is:global>`
- `646: id="itsme-announcement-bar"`
- `681: <header class="sticky top-0 z-30 border-b border-rule/80 bg-paper/88 backdrop-blur-md">`
- `787: <footer`
- `788: id="itsme-site-footer"`
- `1076: id="itsme-promo-toast"`
- `1129: id="itsme-trust-ticker"`
- `1196: <script define:vars={{ webhookForTrack: SITE_CONFIG.googleSheetWebhookUrl }}>`
- `1273: <script>`

**Hàm JS/TS (38 hàm — `dòng:tênHàm`):**
- `175:gtag` · `1204:sGet` · `1211:sSet` · `1217:isPrivateTrackPath` · `1236:trackSessionPageViewOnce` · `1243:trackAreaOnce`
- `1463:getCatalogLookup` · `1511:normalizeCodeSimple` · `1515:getAdminHeartSession` · `1525:getLivePinnedList` · `1540:getLiveDemotedList` · `1555:updateLocalDemotedCache`
- `1578:flushAdminDemotedBatch` · `1631:commitAdminDemotedList` · `1642:getLiveDesignMoves` · `1646:getLiveHiddenDesigns` · `1650:updateLocalDesignDisplayCache` · `1694:flushAdminDesignDisplayBatch`
- `1815:commitAdminDesignMove` · `1851:getLivePinnedSet` · `1855:setPinSyncBanner` · `1862:updateLocalPinnedCache` · `1880:flushAdminPinnedBatch` · `1945:commitAdminPinnedList`
- `1972:updateAdminCdnPill` · `2013:syncFloatingBottomLeftStack` · `2049:renderPromoToastVisibility` · `2064:renderTrustTicker` · `2113:startTrustTickerLoop` · `2128:getWishlist`
- `2137:saveWishlist` · `2141:showToast` · `2154:updateLangPills` · `2163:applyLang` · `2171:syncWishlistUI` · `2363:applyMarketingToLayout`
- `2574:bindCardButtons` · `2687:setupLayoutControls`

**API `action` gọi sang Apps Script (4):** `adminLogin`, `adminSaveDemoted`, `adminSavePinned`, `adminSetDesignDisplay`

## `src/components/AdminDashboard.astro` (13819 dòng, 768.9 KB)
_Bảng điều khiển /admin & /admin1 (dùng chung 100%)_

**Mốc khung HTML / Tab / Script:**
- `94: [Mục] 1. PASSWORD LOCK SCREEN`
- `96: id="admin-login-screen"`
- `230: [Mục] 2. UNLOCKED ADMIN DASHBOARD`
- `505: [Mục] TAB 1: OVERVIEW`
- `506: [Panel data-adm-panel="overview"]`
- `725: [Mục] TAB 1A: OPENING CAMPAIGN SURVEY 230K & 1-TAP COUNTER CHECK-IN`
- `726: [Panel data-adm-panel="survey"]`
- `730: [Mục] TAB 1B: PINNED TOP DESIGNS & ADMIN HEART (SHEET 05 B32:B33)`
- `731: [Panel data-adm-panel="pinned"]`
- `864: [Mục] SECTION 2: SILENT DEMOTE TO BOTTOM GROUP (NO STARS / NO BADGES ON PUBLIC WEBSITE!)`
- `960: [Mục] TAB 1C: 3-PROVIDER STORAGE SWITCH + STUDIO 3D/AR & COLORS (SHEET 05 & 09)`
- `961: [Panel data-adm-panel="storage3d"]`
- `1390: [Mục] TAB 1D: QUICK UPLOAD (AUTO-ROUTES MAIN + SUB-PIC + 2D PRINT!)`
- `1391: [Panel data-adm-panel="quickupload"]`
- `1433: [Mục] Step 1: Select Files / Folder & Default Category`
- `1619: [Mục] TAB 2: LUCKY DRAW CONTROL (SHEET 02)`
- `1620: [Panel data-adm-panel="lucky"] (#adm-lucky-form)`
- `2269: [Mục] TAB 3: MARKETING, SEO & SYNONYMS (SHEET 03)`
- `2270: [Panel data-adm-panel="marketing"] (#adm-marketing-form)`
- `2771: [Mục] TAB 3B: FLOATING AFFILIATE / KOL / SHOPEE / TIKTOK (SHEET 07 & 21)`
- `2772: [Panel data-adm-panel="promos"]`
- `2924: [Mục] TAB 3C: SMART ANALYTICS, AI MARKETING COACH & UTM BUILDER (SHEET 08)`
- `2925: [Panel data-adm-panel="insights"]`
- `3455: [Mục] TAB 4: CUSTOMERS & ARCHIVES (SHEET 01, 06, 11, 12, 15, 16)`
- `3456: [Panel data-adm-panel="customers"]`
- `3588: [Mục] TAB 5: DRAW HISTORY, 1-YEAR CYCLE & WINNERS CLAIM LIST (SHEET 04)`
- `3589: [Panel data-adm-panel="history"]`
- `3733: [Mục] TAB 6: CHANGE-PIC, WEB REPLACE IMAGE & BATCH STYLE EDITOR`
- `3734: [Panel data-adm-panel="pcsync"]`
- `4328: [Mục] TAB RULES: BUSINESS RULES & THRESHOLDS (SHEET 20)`
- `4329: [Panel data-adm-panel="rules"]`
- `4333: [Mục] TAB 7: NON-IT OWNER HANDBOOK`
- `4334: [Panel data-adm-panel="guide"]`
- `4518: [Mục] MODAL: SAFE RE-AUTH (PRESERVES ALL UNSAVED FORM DATA!)`
- `4520: id="reauth-modal"`
- `4552: [Mục] MODAL: ADD / EDIT CUSTOMER`
- `4776: <style>`
- `4814: <script>`
- `5472: [Route] LOGIN`
- `5506: [Route] RENDER FUNCTIONS`
- `5546: [Route] MULTI-STYLE SELECTOR ROWS HELPER (UPLOAD NHANH & SỬA PHÂN LOẠI)`
- `5651: [Route] QUICK UPLOAD PANEL (AUTO-ROUTED: MAIN / SUB-PIC / 2D PRINT)`
- `6504: [Route] PINNED TOP DESIGNS PANEL`
- `6538: [Panel data-adm-panel="pinned"]`
- `6875: [Route] 3-PROVIDER STORAGE + STUDIO 3D/AR PANEL`
- `6943: [Route] KHO ẢNH: KIỂM TRA THẬT & BÁO CÁO ĐỎ`
- `7423: [Route] PRINT LIBRARY & 3D BLANK GARMENT STUDIO (utils/admin-print-studio.ts)`
- `7543: [Route] RECOLOR HISTORY, STATS & 1-CLICK RESTORE PANEL`
- `9203: [Route] FLOATING PROMO / KOL LINKS (SHEET 07)`
- `9786: [Route] ANALYTICS, AI COACH & UTM BUILDER`
- `10971: [Route] 3-TIER INTERNATIONAL SEO KEYWORD MANAGER`
- `11193: [Route] CUSTOMERS TABLE (FLEXIBLE MULTI-FORMAT SEARCH + MULTI-CAMPAIGN PERKS)`
- `12147: [Route] SAVE HANDLERS & ACTIONS`
- `12487: [Route] WEB REPLACE IMAGE (PRESERVES KEYWORDS & STYLES 100% — MAIN + SUB-PIC + 2D PRINT!)`
- `12896: [Route] SUB-PICTURES ("ảnh phụ")`
- `13133: [Route] BATCH STYLE / CATEGORY EDITOR (WEB + SHEET 09 DROPDOWNS)`
- `13298: [Route] LINK SHOPEE, TIKTOK THEO MẪU & MÃ GIẢM KOL (GÓI 19)`
- `13695: [Route] CUSTOMER ADD / EDIT MODAL`

**Hàm JS/TS (156 hàm — `dòng:tênHàm`):**
- `4880:setupAdminDashboard` · `4941:isEn` · `4945:clearPublicSiteCaches` · `4951:saveAdminStateCache` · `4962:getValidEdgeWorkerUrl` · `4971:buildCompactEdgePayload`
- `5046:checkEdgeConfigHealth` · `5072:refreshLatestDesignDisplay` · `5122:publishEdgeConfig` · `5203:showBanner` · `5220:toast` · `5228:esc`
- `5236:normalizeCode` · `5248:promptSafeReauth` · `5315:apiPost` · `5350:showUnlocked` · `5372:handleLogout` · `5389:switchTab`
- `5507:renderAll` · `5547:getStyleOptionsHtml` · `5554:getSelectedStylesFromContainer` · `5572:syncStylePreviewPills` · `5589:renumberStyleRows` · `5598:addStyleSelectRow`
- `5630:initStyleRowsContainer` · `5672:extractStemSimple` · `5676:extractExplicitCodeFromName` · `5692:sanitizeCleanCodeFromFilename` · `5706:classifyWebUploadFile` · `5763:detectCategoryFromRelPath`
- `5778:buildExistingDuplicateSets` · `5822:revalidateQuickQueue` · `5903:showDuplicateAlertBanner` · `5917:compressImageToWebpBase64` · `5972:renderQuickQueue` · `6073:addFilesToQuickQueue`
- `6117:renderQuickUploadsPanel` · `6508:printPicture` · `6519:getPinPageItems` · `6529:renderPinPageCounts` · `6537:renderPinPage` · `6555:showPinPage`
- `6566:renderPinnedCards` · `6623:renderDemotedSection` · `6746:renderPinnedPanel` · `6761:showAddedPins` · `6768:addCodesToDemoted` · `6821:addCodesToPinned`
- `6876:appendColorRow` · `6892:appendSeoCollectionRow` · `6915:checkStorageDomainWarnings` · `6956:storeStatus` · `6960:testStores` · `6988:askSheetToCheckStores`
- `7015:mirrorNewPictures` · `7025:refreshStorageReport` · `7051:storeVerdict` · `7061:renderStorageReport` · `7182:renderStorageAndStudioPanel` · `7454:profileOfOrder`
- `7546:getEffectiveRecolorItems` · `7576:computeLocalRecolorStats` · `7612:syncAdminLocalOverrideHint` · `7623:resolveDesignDetailHref` · `7641:renderRecolorHistoryPanel` · `7894:renderOverview`
- `7954:renderSurveyAdminTab` · `8045:renderInlineImagePills` · `8068:flushActiveEmailInputsToState` · `8086:renderEmailSummaryTable` · `8106:loadEmailTabIntoInputs` · `8137:renderModalImageThumbs`
- `8176:renderEmailLivePreview` · `8417:loadEmailTabIntoModal` · `8449:syncModalInputsToStateAndPreview` · `8480:openEmailPreviewModal` · `8492:closeEmailPreviewModal` · `8511:buildCatalogImageUrlForEmail`
- `8519:renderEmailCatalogPicker` · `8599:sendEmailTestRequest` · `8776:announceBirthdayAuto` · `8817:updateWinWarning` · `8858:renderLuckyForm` · `8986:updateBannerPreview`
- `8995:updateHotKwPreview` · `9005:appendSynonymRow` · `9020:renderMarketingForm` · `9122:readWebCopyKeep` · `9130:keepWebCopyText` · `9138:setupWebCopyHideButtons`
- `9168:refreshWebCopyHideButton` · `9182:updateFlashSalePreview` · `9204:normalizePromoTargetUrl` · `9213:normalizePromoMediaUrl` · `9232:getPromoVnTodayYmd` · `9236:getPromoScheduleStatus`
- `9249:formatPromoCtr` · `9256:formatPromoPagesSummary` · `9266:collectPromoRowsFromDom` · `9303:promoBadgeClass` · `9313:renderPromoLivePreview` · `9393:encodePromoFileForUpload`
- `9446:uploadPromoMediaFile` · `9468:updatePromoCardStatusAndThumb` · `9546:appendPromoCard` · `9759:renderPromoLinks` · `9795:safeStatsInt` · `9800:formatIsoToVnShort`
- `9809:formatStatsPct` · `9817:readAdminBizRuleNumber` · `9830:renderRangeAnalyticsSection` · `10452:renderAnalyticsAndHealth` · `10797:updateUtmPreview` · `10974:dedupeSeoTiers`
- `10995:renderSeoTierManager` · `11194:normVnAdmin` · `11204:normPhoneAdmin` · `11210:buildAdminProfileMap` · `11224:lookupAdminProfile` · `11232:isPastVnDateAdmin`
- `11244:resolveAdminCampGifts` · `11262:adminSurveyRowRef` · `11277:applySurveyDeltaAdmin` · `11294:reloadSurveyForAdmin` · `11302:reportGiftErrorAdmin` · `11309:getUnifiedCustomerRows`
- `11369:getFilteredCustomers` · `11416:renderCustomers` · `11842:renderArchives` · `11865:renderDrawCycleAndWinners` · `12090:renderHistory` · `12132:renderPcSync`
- `12334:refreshStateFromServer` · `12350:stopPcAutoPoll` · `12357:startPcAutoPoll` · `12504:getAllKnownDesigns` · `12541:renderReplaceTargetSelect` · `12579:renderReplaceQueue`
- `12655:addFilesToReplaceQueue` · `12909:subLog` · `12917:selectedSubMain` · `12922:renderSubPics` · `12993:runSubPicJob` · `13015:sendSubPic`
- `13028:uploadSubPicFiles` · `13134:parseCatCodesInput` · `13149:setCatCodesInput` · `13157:renderCatSelectedCodesPreview` · `13188:renderCatPickerGrid` · `13301:getShopLinksState`
- `13306:renderShopLinksTable` · `13374:renderShopKolTable` · `13432:renderShopLinksAdmin` · `13442:renderBulkShopLinkErrors` · `13464:saveShopLinksDelta` · `13703:openCustomerModal`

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

