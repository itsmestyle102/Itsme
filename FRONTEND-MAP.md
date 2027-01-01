# ITSME DTG Studio — FRONTEND & EDGE EXACT LINE MAP (`FRONTEND-MAP.md`)

> **Tự động sinh bởi `node ../Upload-Tools/update-code-maps.mjs`** — Chỉ số dòng chính xác 100% cho 4 file `.astro` lớn (>100 KB), `site.ts` và Cloudflare Worker.
> **Cách đọc tiết kiệm token nhất:** Tra bảng mục lục & danh sách `dòng:tênHàm` bên dưới (hoặc `Grep` tên hàm ngay trong file này) → sau đó chỉ `Read` đúng `offset` + `limit <= 350` trên file lớn. Xem thêm `CODE-MAP.md` (danh sách toàn bộ file nhỏ <100 KB) và `../Google-Apps-Script/GAS_MAP.md` (dòng `1–185` cho toàn cảnh 14 file `.gs` & 17 Google Sheets).

## `src/layouts/Layout.astro` (3371 dòng, 153.9 KB)
_Khung trang chung, SEO/GTM, Header/Footer, Promo Toast, Wishlist & Tracking sớm_

**Mốc khung HTML / Tab / Script:**
- `174: <script is:inline async src="https://www.googletagmanager.com/gtm.js?id=GTM-5QNN3HFS"></script>`
- `175: <script is:inline>`
- `181: <script is:inline>`
- `249: <script is:inline>`
- `404: <style is:inline>`
- `408: <style is:global>`
- `766: id="itsme-announcement-bar"`
- `801: <header class="sticky top-0 z-30 border-b border-rule/80 bg-paper/88 backdrop-blur-md">`
- `930: <footer`
- `931: id="itsme-site-footer"`
- `1234: id="itsme-promo-toast"`
- `1287: id="itsme-trust-ticker"`
- `1354: <script define:vars={{ webhookForTrack: SITE_CONFIG.googleSheetWebhookUrl }}>`
- `1431: <script>`
- `3357: <script>`
- `3365: <script>`

**Hàm JS/TS (40 hàm — `dòng:tênHàm`):**
- `177:gtag` · `1362:sGet` · `1369:sSet` · `1375:isPrivateTrackPath` · `1394:trackSessionPageViewOnce` · `1401:trackAreaOnce`
- `1628:getCatalogLookup` · `1676:normalizeCodeSimple` · `1680:getAdminHeartSession` · `1690:getLivePinnedList` · `1705:getLiveDemotedList` · `1720:updateLocalDemotedCache`
- `1743:flushAdminDemotedBatch` · `1796:commitAdminDemotedList` · `1807:getLiveDesignMoves` · `1811:getLiveHiddenDesigns` · `1815:getLiveSaleTags` · `1819:updateLocalSaleTagsCache`
- `1845:updateLocalDesignDisplayCache` · `1889:flushAdminDesignDisplayBatch` · `2010:commitAdminDesignMove` · `2046:getLivePinnedSet` · `2050:setPinSyncBanner` · `2057:updateLocalPinnedCache`
- `2075:flushAdminPinnedBatch` · `2140:commitAdminPinnedList` · `2169:updateAdminCdnPill` · `2210:syncFloatingBottomLeftStack` · `2250:renderPromoToastVisibility` · `2265:renderTrustTicker`
- `2314:startTrustTickerLoop` · `2329:getWishlist` · `2338:saveWishlist` · `2342:showToast` · `2355:updateLangPills` · `2364:applyLang`
- `2372:syncWishlistUI` · `2564:applyMarketingToLayout` · `2812:bindCardButtons` · `2925:setupLayoutControls`

**API `action` gọi sang Apps Script (4):** `adminLogin`, `adminSaveDemoted`, `adminSavePinned`, `adminSetDesignDisplay`

## `src/components/AdminDashboard.astro` (14035 dòng, 783.8 KB)
_Bảng điều khiển /admin & /admin1 (dùng chung 100%)_

**Mốc khung HTML / Tab / Script:**
- `106: [Mục] 1. PASSWORD LOCK SCREEN`
- `108: id="admin-login-screen"`
- `248: [Mục] 2. UNLOCKED ADMIN DASHBOARD`
- `523: [Mục] TAB 1: OVERVIEW`
- `524: [Panel data-adm-panel="overview"]`
- `743: [Mục] TAB 1A: OPENING CAMPAIGN SURVEY 230K & 1-TAP COUNTER CHECK-IN`
- `744: [Panel data-adm-panel="survey"]`
- `748: [Mục] TAB 1B: PINNED TOP DESIGNS & ADMIN HEART (SHEET 05 B32:B33)`
- `749: [Panel data-adm-panel="pinned"]`
- `882: [Mục] SECTION 2: SILENT DEMOTE TO BOTTOM GROUP (NO STARS / NO BADGES ON PUBLIC WEBSITE!)`
- `978: [Mục] TAB 1C: 3-PROVIDER STORAGE SWITCH + STUDIO 3D/AR & COLORS (SHEET 05 & 09)`
- `979: [Panel data-adm-panel="storage3d"]`
- `1408: [Mục] TAB 1D: QUICK UPLOAD (AUTO-ROUTES MAIN + SUB-PIC + 2D PRINT!)`
- `1409: [Panel data-adm-panel="quickupload"]`
- `1451: [Mục] Step 1: Select Files / Folder & Default Category`
- `1644: [Mục] TAB 2: LUCKY DRAW CONTROL (SHEET 02)`
- `1645: [Panel data-adm-panel="lucky"] (#adm-lucky-form)`
- `2217: [Mục] TAB 3: MARKETING, SEO & SYNONYMS (SHEET 03)`
- `2218: [Panel data-adm-panel="marketing"] (#adm-marketing-form)`
- `2719: [Mục] TAB 3B: FLOATING AFFILIATE / KOL / SHOPEE / TIKTOK (SHEET 07 & 21)`
- `2720: [Panel data-adm-panel="promos"]`
- `2872: [Mục] TAB 3C: SMART ANALYTICS, AI MARKETING COACH & UTM BUILDER (SHEET 08)`
- `2873: [Panel data-adm-panel="insights"]`
- `3429: [Mục] TAB 4: CUSTOMERS & ARCHIVES (SHEET 01, 06, 11, 12, 15, 16)`
- `3430: [Panel data-adm-panel="customers"]`
- `3573: [Mục] TAB 5: DRAW HISTORY, 1-YEAR CYCLE & WINNERS CLAIM LIST (SHEET 04)`
- `3574: [Panel data-adm-panel="history"]`
- `3718: [Mục] TAB 6: CHANGE-PIC, WEB REPLACE IMAGE & BATCH STYLE EDITOR`
- `3719: [Panel data-adm-panel="pcsync"]`
- `4351: [Mục] TAB RULES: BUSINESS RULES & THRESHOLDS (SHEET 20)`
- `4352: [Panel data-adm-panel="rules"]`
- `4356: [Mục] TAB 7: NON-IT OWNER HANDBOOK`
- `4357: [Panel data-adm-panel="guide"]`
- `4541: [Mục] MODAL: SAFE RE-AUTH (PRESERVES ALL UNSAVED FORM DATA!)`
- `4543: id="reauth-modal"`
- `4582: [Mục] MODAL: ADD / EDIT CUSTOMER`
- `4866: <style>`
- `4909: <script>`
- `5598: [Route] LOGIN`
- `5638: [Route] RENDER FUNCTIONS`
- `5679: [Route] MULTI-STYLE SELECTOR ROWS HELPER (UPLOAD NHANH & SỬA PHÂN LOẠI)`
- `5784: [Route] QUICK UPLOAD PANEL (AUTO-ROUTED: MAIN / SUB-PIC / 2D PRINT)`
- `6749: [Route] PINNED TOP DESIGNS PANEL`
- `6783: [Panel data-adm-panel="pinned"]`
- `7120: [Route] 3-PROVIDER STORAGE + STUDIO 3D/AR PANEL`
- `7188: [Route] KHO ẢNH: KIỂM TRA THẬT & BÁO CÁO ĐỎ`
- `7668: [Route] PRINT LIBRARY & 3D BLANK GARMENT STUDIO (utils/admin-print-studio.ts)`
- `7833: [Route] RECOLOR HISTORY, STATS & 1-CLICK RESTORE PANEL`
- `8806: [Panel data-adm-panel="marketing"]`
- `8945: [Route] FLOATING PROMO / KOL LINKS (SHEET 07)`
- `9528: [Route] ANALYTICS, AI COACH & UTM BUILDER`
- `10703: [Route] 3-TIER INTERNATIONAL SEO KEYWORD MANAGER`
- `10925: [Route] CUSTOMERS TABLE (FLEXIBLE MULTI-FORMAT SEARCH + MULTI-CAMPAIGN PERKS)`
- `12033: [Route] SAVE HANDLERS & ACTIONS`
- `12377: [Route] WEB REPLACE IMAGE (PRESERVES KEYWORDS & STYLES 100% — MAIN + SUB-PIC + 2D PRINT!)`
- `12880: [Route] SUB-PICTURES ("ảnh phụ")`
- `13331: [Route] BATCH STYLE / CATEGORY EDITOR (WEB + SHEET 09 DROPDOWNS)`
- `13498: [Route] LINK SHOPEE, TIKTOK THEO MẪU & MÃ GIẢM KOL (GÓI 19)`
- `13895: [Route] CUSTOMER ADD / EDIT MODAL`

**Hàm JS/TS (158 hàm — `dòng:tênHàm`):**
- `4986:setupAdminDashboard` · `5052:isEn` · `5056:clearPublicSiteCaches` · `5062:saveAdminStateCache` · `5073:getValidEdgeWorkerUrl` · `5082:buildCompactEdgePayload`
- `5157:checkEdgeConfigHealth` · `5183:refreshLatestDesignDisplay` · `5233:publishEdgeConfig` · `5314:showBanner` · `5331:toast` · `5339:esc`
- `5347:normalizeCode` · `5359:promptSafeReauth` · `5428:apiPost` · `5463:showUnlocked` · `5485:handleLogout` · `5512:switchTab`
- `5639:renderAll` · `5680:getStyleOptionsHtml` · `5687:getSelectedStylesFromContainer` · `5705:syncStylePreviewPills` · `5722:renumberStyleRows` · `5731:addStyleSelectRow`
- `5763:initStyleRowsContainer` · `5806:extractStemSimple` · `5810:extractExplicitCodeFromName` · `5826:sanitizeCleanCodeFromFilename` · `5840:classifyWebUploadFile` · `5897:detectCategoryFromRelPath`
- `5912:buildExistingDuplicateSets` · `5956:revalidateQuickQueue` · `6037:showDuplicateAlertBanner` · `6051:compressImageToWebpBase64` · `6152:renderQuickQueue` · `6303:addFilesToQuickQueue`
- `6346:renderQuickUploadsPanel` · `6753:printPicture` · `6764:getPinPageItems` · `6774:renderPinPageCounts` · `6782:renderPinPage` · `6800:showPinPage`
- `6811:renderPinnedCards` · `6868:renderDemotedSection` · `6991:renderPinnedPanel` · `7006:showAddedPins` · `7013:addCodesToDemoted` · `7066:addCodesToPinned`
- `7121:appendColorRow` · `7137:appendSeoCollectionRow` · `7160:checkStorageDomainWarnings` · `7201:storeStatus` · `7205:testStores` · `7233:askSheetToCheckStores`
- `7260:mirrorNewPictures` · `7270:refreshStorageReport` · `7296:storeVerdict` · `7306:renderStorageReport` · `7427:renderStorageAndStudioPanel` · `7700:profileOfOrder`
- `7836:getEffectiveRecolorItems` · `7866:computeLocalRecolorStats` · `7902:syncAdminLocalOverrideHint` · `7913:resolveDesignDetailHref` · `7931:renderRecolorHistoryPanel` · `8184:renderOverview`
- `8244:renderSurveyAdminTab` · `8304:readEmailDeliveryInputs` · `8424:announceBirthdayAuto` · `8450:updateWinWarning` · `8491:renderLuckyForm` · `8610:updateBannerPreview`
- `8619:updateHotKwPreview` · `8629:appendSynonymRow` · `8646:synonymTriggerTokens` · `8657:findSynonymRowByKeyword` · `8668:focusAndScrollSynonymRow` · `8686:openAddSynonymFromMissed`
- `8711:renderMarketingForm` · `8864:readWebCopyKeep` · `8872:keepWebCopyText` · `8880:setupWebCopyHideButtons` · `8910:refreshWebCopyHideButton` · `8924:updateFlashSalePreview`
- `8946:normalizePromoTargetUrl` · `8955:normalizePromoMediaUrl` · `8974:getPromoVnTodayYmd` · `8978:getPromoScheduleStatus` · `8991:formatPromoCtr` · `8998:formatPromoPagesSummary`
- `9008:collectPromoRowsFromDom` · `9045:promoBadgeClass` · `9055:renderPromoLivePreview` · `9135:encodePromoFileForUpload` · `9188:uploadPromoMediaFile` · `9210:updatePromoCardStatusAndThumb`
- `9288:appendPromoCard` · `9501:renderPromoLinks` · `9537:safeStatsInt` · `9542:formatIsoToVnShort` · `9551:formatStatsPct` · `9559:readAdminBizRuleNumber`
- `9572:renderRangeAnalyticsSection` · `10194:renderAnalyticsAndHealth` · `10529:updateUtmPreview` · `10706:dedupeSeoTiers` · `10727:renderSeoTierManager` · `10926:normVnAdmin`
- `10936:normPhoneAdmin` · `10942:buildAdminProfileMap` · `10956:lookupAdminProfile` · `10964:isPastVnDateAdmin` · `10976:resolveAdminCampGifts` · `10994:adminSurveyRowRef`
- `11009:applySurveyDeltaAdmin` · `11027:reloadSurveyForAdmin` · `11036:splitAdminNotes` · `11040:isResolvedComplaintLineAdmin` · `11046:isBenignNoteLineAdmin` · `11052:isOpenComplaintLineAdmin`
- `11057:hasOpenComplaintAdmin` · `11063:renderAdminTierBadgesHtml` · `11091:renderAdminComplaintLinesHtml` · `11107:reportGiftErrorAdmin` · `11114:getUnifiedCustomerRows` · `11174:getFilteredCustomers`
- `11228:renderCustomers` · `11738:renderArchives` · `11761:renderDrawCycleAndWinners` · `11976:renderHistory` · `12018:renderPcSync` · `12224:refreshStateFromServer`
- `12240:stopPcAutoPoll` · `12247:startPcAutoPoll` · `12395:getAllKnownDesigns` · `12459:renderReplaceTargetSelect` · `12497:renderReplaceQueue` · `12617:addFilesToReplaceQueue`
- `12907:subLog` · `12915:selectedSubMain` · `12920:renderSubPics` · `12993:revalidateSubQueue` · `13025:renderSubQueue` · `13109:addSubFilesToQueue`
- `13148:runSubPicJob` · `13170:sendSubPic` · `13185:startSubQueueUpload` · `13332:parseCatCodesInput` · `13347:setCatCodesInput` · `13355:renderCatSelectedCodesPreview`
- `13386:renderCatPickerGrid` · `13501:getShopLinksState` · `13506:renderShopLinksTable` · `13574:renderShopKolTable` · `13632:renderShopLinksAdmin` · `13642:renderBulkShopLinkErrors`
- `13664:saveShopLinksDelta` · `13903:openCustomerModal`

**API `action` gọi sang Apps Script (47):** `adminAddCustomer`, `adminApplyRecolorHistory`, `adminCheckStorageHealth`, `adminDeleteCustomer`, `adminDeleteRecolorLog`, `adminDeleteSubPic`, `adminGetAll`, `adminLogin`, `adminManageQuickUpload`, `adminProcessSubPics`, `adminPublishEdgeConfig`, `adminPublishQuickUploads`, `adminPullWebStats`, `adminQuickUploadPrint`, `adminQuickUploadToDrive`, `adminReplaceImage`, `adminRestoreOriginalImage`, `adminRotateFile`, `adminRunDraw`, `adminSaveDemoted`, `adminSaveDrawCycle`, `adminSaveFlashSale`, `adminSaveLuckyControl`, `adminSaveMarketing`, `adminSavePinned`, `adminSavePromoLinks`, `adminSaveShopLinks`, `adminSaveStorage`, `adminSaveStudioConfig`, `adminScanDriveProducts`, `adminScanDrivePromos`, `adminSendBirthdayEmails`, `adminToggleDemoteDesign`, `adminTogglePinDesign`, `adminTouchUpdated`, `adminTriggerPcCommand`, `adminUpdateCustomer`, `adminUpdateDesignCategories`, `adminUpdateSiteMeta`, `adminUploadPromoMedia`, `adminUploadSubPic`, `luckyClaimWinnerPrize`, `qlUpsertCustomer`, `qlUseCustomGift`, `surveyClaimGift`, `surveyClaimGiftItem`, `surveyGetAll`

## `src/components/SurveyManagerSection.astro` (7959 dòng, 419.6 KB)
_Quầy /ql & Khung quản trị Khảo sát 230K / Thẻ khách / Check-in quà_

**Mốc khung HTML / Tab / Script:**
- `30: [Mục] /ql DEFAULT COUNTER PRIVACY-FIRST WORKSPACE`
- `35: [Mục] MANAGEMENT & STATS WORKSPACE (Inline on /admin; True Full-Screen Window on /ql!)`
- `317: [Mục] SUBTAB 1: CAMPAIGN RESPONSES & FILTERS`
- `318: [Subtab data-svm-panel="checkin"]`
- `473: [Mục] SUBTAB 2: CAMPAIGN & QUESTIONS EDITOR (2-WAY SYNC)`
- `474: [Subtab data-svm-panel="config"]`
- `1161: [Mục] SUBTAB 3: CAMPAIGN HISTORY TABLE (Point 1 & Point 3!)`
- `1162: [Subtab data-svm-panel="campaigns"]`
- `1194: [Mục] SUBTAB 4: TRACKING SOURCE & BIRTHDAY ANALYTICS`
- `1195: [Subtab data-svm-panel="report"]`
- `1316: [Mục] SUBTAB 5: READY-TO-USE LINKS & LIVE QR GENERATOR`
- `1317: [Subtab data-svm-panel="links"]`
- `1442: <style is:global>`
- `1551: <script>`
- `1748: [Subtab data-svm-panel="config"]`
- `3080: [Route] SINH NHẬT KHÁCH`
- `4544: [Route] DYNAMIC QUESTIONS EDITOR`
- `5653: [Route] PHASE 4: ALWAYS-OPEN INLINE COUNTER CRM ENTRY, MULTI-USE MANUAL GIFTS & SILENT AUTO-SAVE`
- `6860: [Route] KHÁCH LƯU TẠM: cất khách đang nhập dở, phục vụ khách khác, quay lại nhập tiếp`

**Hàm JS/TS (162 hàm — `dòng:tênHàm`):**
- `1575:setupSurveyManagerSection` · `1658:isMgmtModalOpen` · `1662:isCrmSectionVisible` · `1669:openManagementModal` · `1685:activeMgmtPanel` · `1689:renderMgmtHeader`
- `1696:renderMgmtPanel` · `1704:flushMgmtViews` · `1711:refreshMgmtViews` · `1724:ensureConfigFormReady` · `1729:dropWorkspaceStamp` · `1733:closeManagementModal`
- `1801:toast` · `1807:esc` · `1815:normSearch` · `1825:getAuth` · `1835:canEditSurvey` · `1841:callApi`
- `1857:reportClaimError` · `1863:switchSubtab` · `1901:getSiteBase` · `1905:normalizePhoneDigits` · `1911:formatPhoneHighlight` · `1927:buildSocialHref`
- `1935:matchesFlexibleQuery` · `1990:buildProfileLookupMap` · `2004:findProfileForItem` · `2011:getFilteredResponses` · `2052:getFilteredProfiles` · `2142:renderCampaignSelectorAndHistory`
- `2373:buildGiftStatsByCampaign` · `2403:renderCampaignGiftStatsHtml` · `2427:renderDataWarnings` · `2439:renderKpis` · `2512:populateSourceFilterOptions` · `2529:renderLuckyDrawAlertHtml`
- `2599:bindLuckyWinnerButtons` · `2630:formatVnd` · `2636:splitOfferAndCriteria` · `2658:resolveCampaignGiftsClient` · `2704:isPastVnDate` · `2710:surveyRowPayload`
- `2727:renderGiftRowsHtml` · `2824:bindGiftButtons` · `2874:setWholeCampaignClaim` · `2903:resolveCustomGiftClient` · `2920:computeProfileBenefitSummary` · `3007:customGiftRef`
- `3018:claimEverythingForProfile` · `3083:profileKey` · `3088:findBirthdayGift` · `3093:birthdayGiftText` · `3103:giveBirthdayGift` · `3145:openBirthdayProfile`
- `3161:toBirthdayAlertItem` · `3179:announceSearchBirthdays` · `3185:syncCrmBirthday` · `3212:splitCustomerNotes` · `3216:isResolvedComplaintLineClient` · `3222:isBenignNoteLineClient`
- `3228:isOpenComplaintLineClient` · `3233:profileHasOpenComplaint` · `3239:renderProfileTierBadgesHtml` · `3271:resolveProfileComplaint` · `3298:createProfileCardElement` · `3777:applyResultsCollapse`
- `3800:collapseSearchResults` · `3805:cancelAutoOpen` · `3810:clearCustomerSearch` · `3817:queueAutoOpen` · `3833:createSearchHitRow` · `3860:renderQlCounterResults`
- `3956:renderList` · `4174:firstSourceOf` · `4181:renderBirthdayReport` · `4355:renderReports` · `4447:getCurrentCustomQrContext` · `4456:updateCustomQrPreview`
- `4474:renderPresetLinks` · `4545:flushQuestionsFromDom` · `4572:renderQuestionsEditor` · `4692:updateInternalGiftsSummary` · `4704:flushInternalGiftsFromDom` · `4721:renderInternalGiftsEditor`
- `4840:renderConfigFormFromObject` · `4978:updateOfferPreviewPill` · `5003:refreshLockedVoucherText` · `5019:updateScheduleAndVoucherPreviews` · `5164:renderSurveyEmailSummaryCard` · `5251:collectConfigPayload`
- `5331:setWorkspace` · `5346:refreshFromServer` · `5836:makeOrderDraftId` · `5840:makeCustomGiftId` · `5844:formatNowHms` · `5850:applyWorkspaceDelta`
- `5878:syncCrmGiftUsageFromWorkspace` · `5896:syncCrmNotesFromWorkspace` · `5908:readCrmContact` · `5917:normContact` · `5923:contactBaseAfterSave` · `5933:syncCrmContactFromWorkspace`
- `5956:confirmContactOwner` · `5971:isRetypingContact` · `5982:setCrmSavePill` · `6004:getFilledCrmOrderItems` · `6011:setCrmPayMode` · `6038:renderCrmPaidSummary`
- `6072:onCrmDepositTyped` · `6080:readCrmPayModeFromForm` · `6089:updateCrmEmailHint` · `6116:renderCrmOrderItemsEditor` · `6197:updateCrmPurchasePreview` · `6244:syncMonthFromDobInput`
- `6257:renderCrmPurchaseHistory` · `6309:renderCrmCampaignCheckboxes` · `6361:renderCrmCustomGiftsEditor` · `6490:checkLiveExistingCustomerMatch` · `6520:collectCrmPayload` · `6567:saveCrmLocalDraft`
- `6582:clearCrmLocalDraft` · `6588:canSyncCrmToCloud` · `6610:onCrmFieldChanged` · `6640:triggerCrmSaveNow` · `6825:askStaffWhenIdle` · `6837:runQueuedCrmSaves`
- `6851:recomputeCrmBaseTotals` · `6875:readHeld` · `6884:writeHeld` · `6895:addHeld` · `6899:payloadHasContent` · `6905:snapshotCurrentCustomer`
- `6918:leaveCurrentCustomer` · `6933:linkSavedIds` · `6956:flushHeldCustomers` · `6997:renderHeldCustomers` · `7043:resumeHeldCustomer` · `7056:restoreCustomerToForm`
- `7120:renderCrmOverview` · `7142:refreshCrmFormViews` · `7155:applyCrmFormHeader` · `7188:formHasOrder` · `7194:loadOrderIntoForm` · `7232:syncOrderStatus`
- `7247:forgetOrder` · `7255:ensureCrmSaved` · `7266:switchOrderSameCustomer` · `7286:scrollToCrm` · `7307:openCustomerForWork` · `7320:openBlankCrmForm`
- `7329:closeCurrentCustomer` · `7337:holdCurrentCustomer` · `7353:setCrmNoteStatus` · `7361:isCrmNoteSaved` · `7366:saveNoteNow` · `7389:commitPendingNote`
- `7403:stashRecoverableDraft` · `7411:readLocalDraft` · `7431:resetCrmFormState` · `7561:openCrmModal` · `7589:closeCrmModal` · `7594:jumpToCustomerSearch`

## `src/components/ShirtInteractiveStudio.astro` (2913 dòng, 127.3 KB)
_Studio đổi màu vải 2D, Bút chỉnh tay, Lưu màu Admin, 3D Catwalk & Camera AR_

**Mốc khung HTML / Tab / Script:**
- `195: [Mục] CUSTOMER & ADMIN: FULL 3-BRUSH RETOUCH & BLUR STUDIO (100% IDENTICAL!)`
- `289: [Mục] ADMIN-ONLY: PERMANENT SHIRT RECOLOR SAVE/RESTORE BAR`
- `396: [Mục] FULL 3D CATWALK + LIVE CAMERA AR MODAL`
- `405: [Mục] Modal Header`
- `449: [Mục] Modal Stage Body`
- `594: <style>`
- `726: <script>`
- `1441: [Route] ADMIN INTERACTIVE BRUSH & BLUR STUDIO`
- `1697: [Route] ADMIN PERMANENT RECOLOR & RESTORE HANDLERS`
- `1826: [Route] PRINT SWAP BOX (DetailPrintSwapDock.astro)`
- `2125: [Route] 3D CATWALK RUNWAY (THREE.JS LAZY LOADED!)`
- `2607: [Route] LIVE CAMERA AR TRY-ON (MEDIAPIPE POSE)`

**Hàm JS/TS (44 hàm — `dòng:tênHàm`):**
- `761:setupShirtInteractiveStudio` · `893:normalizeHexColor` · `904:getAdminToken` · `912:hasPermanentOverride` · `919:resolveTrueOriginalUrl` · `929:syncBrushUIState`
- `961:syncAdminBarUI` · `982:isEn` · `985:toast` · `991:getCurrentImgUrl` · `995:invalidateSourceCache` · `1008:buildStorageWithoutOverride`
- `1020:ensureSourceCanvas` · `1068:tryStudioOverlayComposite` · `1101:getFabricMask` · `1112:applyShirtColor` · `1118:announceShirt` · `1126:paintShirtColor`
- `1222:rerenderLiveBrushPreview` · `1272:syncSwatchHighlights` · `1280:renderSwatches` · `1314:downloadCanvasWithWatermark` · `1442:ensureBrushCursor` · `1455:updateStageBrushBanner`
- `1489:setBrushModeActive` · `1527:mapPointerToCanvasXY` · `1536:updateBrushCursorRing` · `1698:persistLocalOverrideInBrowserCache` · `1746:encodeCanvasForPermanentUpload` · `1778:renderHighResPermanentCanvas`
- `1788:loadHighResShirt` · `1830:currentShirt` · `1867:callAdminEndpoint` · `1884:runAdminSavePermanentColor` · `1998:runAdminRestoreOriginal` · `2155:createShirtTextureCanvas`
- `2208:update3DShirtTexture` · `2224:initThreeStudio` · `2625:stopArCamera` · `2639:startArCamera` · `2789:switchStudioModalTab` · `2801:open3dModal`
- `2809:close3dModal` · `2827:applyStudioConfig`

**API `action` gọi sang Apps Script (3):** `adminLogin`, `adminPermanentRecolor`, `adminRestoreOriginalImage`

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

