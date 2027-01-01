# ITSME DTG Studio — FRONTEND & EDGE EXACT LINE MAP (`FRONTEND-MAP.md`)

> **Tự động sinh bởi `node ../Upload-Tools/update-code-maps.mjs`** — Chỉ số dòng chính xác 100% cho 4 file `.astro` lớn (>100 KB), `site.ts` và Cloudflare Worker.
> **Cách đọc tiết kiệm token nhất:** Tra bảng mục lục & danh sách `dòng:tênHàm` bên dưới (hoặc `Grep` tên hàm ngay trong file này) → sau đó chỉ `Read` đúng `offset` + `limit <= 350` trên file lớn. Xem thêm `CODE-MAP.md` (danh sách toàn bộ file nhỏ <100 KB) và `../Google-Apps-Script/GAS_MAP.md` (dòng `1–185` cho toàn cảnh 14 file `.gs` & 17 Google Sheets).

## `src/layouts/Layout.astro` (3360 dòng, 153.6 KB)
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
- `3346: <script>`
- `3354: <script>`

**Hàm JS/TS (40 hàm — `dòng:tênHàm`):**
- `177:gtag` · `1362:sGet` · `1369:sSet` · `1375:isPrivateTrackPath` · `1394:trackSessionPageViewOnce` · `1401:trackAreaOnce`
- `1629:getCatalogLookup` · `1677:normalizeCodeSimple` · `1681:getAdminHeartSession` · `1691:getLivePinnedList` · `1706:getLiveDemotedList` · `1721:updateLocalDemotedCache`
- `1744:flushAdminDemotedBatch` · `1797:commitAdminDemotedList` · `1808:getLiveDesignMoves` · `1812:getLiveHiddenDesigns` · `1816:getLiveSaleTags` · `1820:updateLocalSaleTagsCache`
- `1846:updateLocalDesignDisplayCache` · `1890:flushAdminDesignDisplayBatch` · `2011:commitAdminDesignMove` · `2047:getLivePinnedSet` · `2051:setPinSyncBanner` · `2058:updateLocalPinnedCache`
- `2076:flushAdminPinnedBatch` · `2141:commitAdminPinnedList` · `2170:updateAdminCdnPill` · `2211:syncFloatingBottomLeftStack` · `2251:renderPromoToastVisibility` · `2266:renderTrustTicker`
- `2315:startTrustTickerLoop` · `2330:getWishlist` · `2339:saveWishlist` · `2343:showToast` · `2356:updateLangPills` · `2365:applyLang`
- `2373:syncWishlistUI` · `2565:applyMarketingToLayout` · `2813:bindCardButtons` · `2926:setupLayoutControls`

**API `action` gọi sang Apps Script (3):** `adminSaveDemoted`, `adminSavePinned`, `adminSetDesignDisplay`

## `src/components/AdminDashboard.astro` (13847 dòng, 774.0 KB)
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
- `5416: [Route] LOGIN`
- `5476: [Route] RENDER FUNCTIONS`
- `5517: [Route] MULTI-STYLE SELECTOR ROWS HELPER (UPLOAD NHANH & SỬA PHÂN LOẠI)`
- `5622: [Route] QUICK UPLOAD PANEL (AUTO-ROUTED: MAIN / SUB-PIC / 2D PRINT)`
- `6561: [Route] PINNED TOP DESIGNS PANEL`
- `6595: [Panel data-adm-panel="pinned"]`
- `6932: [Route] 3-PROVIDER STORAGE + STUDIO 3D/AR PANEL`
- `7000: [Route] KHO ẢNH: KIỂM TRA THẬT & BÁO CÁO ĐỎ`
- `7480: [Route] PRINT LIBRARY & 3D BLANK GARMENT STUDIO (utils/admin-print-studio.ts)`
- `7645: [Route] RECOLOR HISTORY, STATS & 1-CLICK RESTORE PANEL`
- `8618: [Panel data-adm-panel="marketing"]`
- `8757: [Route] FLOATING PROMO / KOL LINKS (SHEET 07)`
- `9340: [Route] ANALYTICS, AI COACH & UTM BUILDER`
- `10515: [Route] 3-TIER INTERNATIONAL SEO KEYWORD MANAGER`
- `10737: [Route] CUSTOMERS TABLE (FLEXIBLE MULTI-FORMAT SEARCH + MULTI-CAMPAIGN PERKS)`
- `11845: [Route] SAVE HANDLERS & ACTIONS`
- `12189: [Route] WEB REPLACE IMAGE (PRESERVES KEYWORDS & STYLES 100% — MAIN + SUB-PIC + 2D PRINT!)`
- `12692: [Route] SUB-PICTURES ("ảnh phụ")`
- `13143: [Route] BATCH STYLE / CATEGORY EDITOR (WEB + SHEET 09 DROPDOWNS)`
- `13310: [Route] LINK SHOPEE, TIKTOK THEO MẪU & MÃ GIẢM KOL (GÓI 19)`
- `13707: [Route] CUSTOMER ADD / EDIT MODAL`

**Hàm JS/TS (157 hàm — `dòng:tênHàm`):**
- `4986:setupAdminDashboard` · `5051:isEn` · `5055:clearPublicSiteCaches` · `5061:saveAdminStateCache` · `5072:checkEdgeConfigHealth` · `5098:publishEdgeConfig`
- `5138:showBanner` · `5155:toast` · `5163:esc` · `5171:normalizeCode` · `5183:promptSafeReauth` · `5245:apiPost`
- `5280:showUnlocked` · `5303:handleLogout` · `5330:switchTab` · `5417:signIn` · `5429:showLoading` · `5477:renderAll`
- `5518:getStyleOptionsHtml` · `5525:getSelectedStylesFromContainer` · `5543:syncStylePreviewPills` · `5560:renumberStyleRows` · `5569:addStyleSelectRow` · `5601:initStyleRowsContainer`
- `5644:extractStemSimple` · `5648:extractExplicitCodeFromName` · `5664:sanitizeCleanCodeFromFilename` · `5678:classifyWebUploadFile` · `5735:detectCategoryFromRelPath` · `5750:buildExistingDuplicateSets`
- `5794:revalidateQuickQueue` · `5875:showDuplicateAlertBanner` · `5889:compressImageToWebpBase64` · `5990:renderQuickQueue` · `6141:addFilesToQuickQueue` · `6184:renderQuickUploadsPanel`
- `6565:printPicture` · `6576:getPinPageItems` · `6586:renderPinPageCounts` · `6594:renderPinPage` · `6612:showPinPage` · `6623:renderPinnedCards`
- `6680:renderDemotedSection` · `6803:renderPinnedPanel` · `6818:showAddedPins` · `6825:addCodesToDemoted` · `6878:addCodesToPinned` · `6933:appendColorRow`
- `6949:appendSeoCollectionRow` · `6972:checkStorageDomainWarnings` · `7013:storeStatus` · `7017:testStores` · `7045:askSheetToCheckStores` · `7072:mirrorNewPictures`
- `7082:refreshStorageReport` · `7108:storeVerdict` · `7118:renderStorageReport` · `7239:renderStorageAndStudioPanel` · `7512:profileOfOrder` · `7648:getEffectiveRecolorItems`
- `7678:computeLocalRecolorStats` · `7714:syncAdminLocalOverrideHint` · `7725:resolveDesignDetailHref` · `7743:renderRecolorHistoryPanel` · `7996:renderOverview` · `8056:renderSurveyAdminTab`
- `8116:readEmailDeliveryInputs` · `8236:announceBirthdayAuto` · `8262:updateWinWarning` · `8303:renderLuckyForm` · `8422:updateBannerPreview` · `8431:updateHotKwPreview`
- `8441:appendSynonymRow` · `8458:synonymTriggerTokens` · `8469:findSynonymRowByKeyword` · `8480:focusAndScrollSynonymRow` · `8498:openAddSynonymFromMissed` · `8523:renderMarketingForm`
- `8676:readWebCopyKeep` · `8684:keepWebCopyText` · `8692:setupWebCopyHideButtons` · `8722:refreshWebCopyHideButton` · `8736:updateFlashSalePreview` · `8758:normalizePromoTargetUrl`
- `8767:normalizePromoMediaUrl` · `8786:getPromoVnTodayYmd` · `8790:getPromoScheduleStatus` · `8803:formatPromoCtr` · `8810:formatPromoPagesSummary` · `8820:collectPromoRowsFromDom`
- `8857:promoBadgeClass` · `8867:renderPromoLivePreview` · `8947:encodePromoFileForUpload` · `9000:uploadPromoMediaFile` · `9022:updatePromoCardStatusAndThumb` · `9100:appendPromoCard`
- `9313:renderPromoLinks` · `9349:safeStatsInt` · `9354:formatIsoToVnShort` · `9363:formatStatsPct` · `9371:readAdminBizRuleNumber` · `9384:renderRangeAnalyticsSection`
- `10006:renderAnalyticsAndHealth` · `10341:updateUtmPreview` · `10518:dedupeSeoTiers` · `10539:renderSeoTierManager` · `10738:normVnAdmin` · `10748:normPhoneAdmin`
- `10754:buildAdminProfileMap` · `10768:lookupAdminProfile` · `10776:isPastVnDateAdmin` · `10788:resolveAdminCampGifts` · `10806:adminSurveyRowRef` · `10821:applySurveyDeltaAdmin`
- `10839:reloadSurveyForAdmin` · `10848:splitAdminNotes` · `10852:isResolvedComplaintLineAdmin` · `10858:isBenignNoteLineAdmin` · `10864:isOpenComplaintLineAdmin` · `10869:hasOpenComplaintAdmin`
- `10875:renderAdminTierBadgesHtml` · `10903:renderAdminComplaintLinesHtml` · `10919:reportGiftErrorAdmin` · `10926:getUnifiedCustomerRows` · `10986:getFilteredCustomers` · `11040:renderCustomers`
- `11550:renderArchives` · `11573:renderDrawCycleAndWinners` · `11788:renderHistory` · `11830:renderPcSync` · `12036:refreshStateFromServer` · `12052:stopPcAutoPoll`
- `12059:startPcAutoPoll` · `12207:getAllKnownDesigns` · `12271:renderReplaceTargetSelect` · `12309:renderReplaceQueue` · `12429:addFilesToReplaceQueue` · `12719:subLog`
- `12727:selectedSubMain` · `12732:renderSubPics` · `12805:revalidateSubQueue` · `12837:renderSubQueue` · `12921:addSubFilesToQueue` · `12960:runSubPicJob`
- `12982:sendSubPic` · `12997:startSubQueueUpload` · `13144:parseCatCodesInput` · `13159:setCatCodesInput` · `13167:renderCatSelectedCodesPreview` · `13198:renderCatPickerGrid`
- `13313:getShopLinksState` · `13318:renderShopLinksTable` · `13386:renderShopKolTable` · `13444:renderShopLinksAdmin` · `13454:renderBulkShopLinkErrors` · `13476:saveShopLinksDelta`
- `13715:openCustomerModal`

**API `action` gọi sang Apps Script (46):** `adminAddCustomer`, `adminApplyRecolorHistory`, `adminCheckStorageHealth`, `adminDeleteCustomer`, `adminDeleteRecolorLog`, `adminDeleteSubPic`, `adminGetAll`, `adminManageQuickUpload`, `adminProcessSubPics`, `adminPublishEdgeConfig`, `adminPublishQuickUploads`, `adminPullWebStats`, `adminQuickUploadPrint`, `adminQuickUploadToDrive`, `adminReplaceImage`, `adminRestoreOriginalImage`, `adminRotateFile`, `adminRunDraw`, `adminSaveDemoted`, `adminSaveDrawCycle`, `adminSaveFlashSale`, `adminSaveLuckyControl`, `adminSaveMarketing`, `adminSavePinned`, `adminSavePromoLinks`, `adminSaveShopLinks`, `adminSaveStorage`, `adminSaveStudioConfig`, `adminScanDriveProducts`, `adminScanDrivePromos`, `adminSendBirthdayEmails`, `adminToggleDemoteDesign`, `adminTogglePinDesign`, `adminTouchUpdated`, `adminTriggerPcCommand`, `adminUpdateCustomer`, `adminUpdateDesignCategories`, `adminUpdateSiteMeta`, `adminUploadPromoMedia`, `adminUploadSubPic`, `luckyClaimWinnerPrize`, `qlUpsertCustomer`, `qlUseCustomGift`, `surveyClaimGift`, `surveyClaimGiftItem`, `surveyGetAll`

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

## `src/components/ShirtInteractiveStudio.astro` (2908 dòng, 127.1 KB)
_Studio đổi màu vải 2D, Bút chỉnh tay, Lưu màu Admin, 3D Catwalk & Camera AR_

**Mốc khung HTML / Tab / Script:**
- `195: [Mục] CUSTOMER & ADMIN: FULL 3-BRUSH RETOUCH & BLUR STUDIO (100% IDENTICAL!)`
- `289: [Mục] ADMIN-ONLY: PERMANENT SHIRT RECOLOR SAVE/RESTORE BAR`
- `396: [Mục] FULL 3D CATWALK + LIVE CAMERA AR MODAL`
- `405: [Mục] Modal Header`
- `449: [Mục] Modal Stage Body`
- `594: <style>`
- `726: <script>`
- `1442: [Route] ADMIN INTERACTIVE BRUSH & BLUR STUDIO`
- `1698: [Route] ADMIN PERMANENT RECOLOR & RESTORE HANDLERS`
- `1827: [Route] PRINT SWAP BOX (DetailPrintSwapDock.astro)`
- `2120: [Route] 3D CATWALK RUNWAY (THREE.JS LAZY LOADED!)`
- `2602: [Route] LIVE CAMERA AR TRY-ON (MEDIAPIPE POSE)`

**Hàm JS/TS (44 hàm — `dòng:tênHàm`):**
- `762:setupShirtInteractiveStudio` · `894:normalizeHexColor` · `905:getAdminToken` · `913:hasPermanentOverride` · `920:resolveTrueOriginalUrl` · `930:syncBrushUIState`
- `962:syncAdminBarUI` · `983:isEn` · `986:toast` · `992:getCurrentImgUrl` · `996:invalidateSourceCache` · `1009:buildStorageWithoutOverride`
- `1021:ensureSourceCanvas` · `1069:tryStudioOverlayComposite` · `1102:getFabricMask` · `1113:applyShirtColor` · `1119:announceShirt` · `1127:paintShirtColor`
- `1223:rerenderLiveBrushPreview` · `1273:syncSwatchHighlights` · `1281:renderSwatches` · `1315:downloadCanvasWithWatermark` · `1443:ensureBrushCursor` · `1456:updateStageBrushBanner`
- `1490:setBrushModeActive` · `1528:mapPointerToCanvasXY` · `1537:updateBrushCursorRing` · `1699:persistLocalOverrideInBrowserCache` · `1747:encodeCanvasForPermanentUpload` · `1779:renderHighResPermanentCanvas`
- `1789:loadHighResShirt` · `1831:currentShirt` · `1868:callAdminEndpoint` · `1885:runAdminSavePermanentColor` · `1999:runAdminRestoreOriginal` · `2150:createShirtTextureCanvas`
- `2203:update3DShirtTexture` · `2219:initThreeStudio` · `2620:stopArCamera` · `2634:startArCamera` · `2784:switchStudioModalTab` · `2796:open3dModal`
- `2804:close3dModal` · `2822:applyStudioConfig`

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

