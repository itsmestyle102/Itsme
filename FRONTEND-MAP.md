# ITSME DTG Studio — FRONTEND & EDGE EXACT LINE MAP (`FRONTEND-MAP.md`)

> **Tự động sinh bởi `node ../Upload-Tools/update-code-maps.mjs`** — Chỉ số dòng chính xác 100% cho 4 file `.astro` lớn (>100 KB), `site.ts` và Cloudflare Worker.
> **Cách đọc tiết kiệm token nhất:** Tra bảng mục lục & danh sách `dòng:tênHàm` bên dưới (hoặc `Grep` tên hàm ngay trong file này) → sau đó chỉ `Read` đúng `offset` + `limit <= 350` trên file lớn. Xem thêm `CODE-MAP.md` (danh sách toàn bộ file nhỏ <100 KB) và `../Google-Apps-Script/GAS_MAP.md` (dòng `1–185` cho toàn cảnh 14 file `.gs` & 17 Google Sheets).

## `src/layouts/Layout.astro` (3366 dòng, 150.4 KB)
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
- `3356: <script>`

**Hàm JS/TS (40 hàm — `dòng:tênHàm`):**
- `177:gtag` · `1362:sGet` · `1369:sSet` · `1375:isPrivateTrackPath` · `1394:trackSessionPageViewOnce` · `1401:trackAreaOnce`
- `1628:getCatalogLookup` · `1676:normalizeCodeSimple` · `1680:getAdminHeartSession` · `1690:getLivePinnedList` · `1705:getLiveDemotedList` · `1720:updateLocalDemotedCache`
- `1743:flushAdminDemotedBatch` · `1796:commitAdminDemotedList` · `1807:getLiveDesignMoves` · `1811:getLiveHiddenDesigns` · `1815:getLiveSaleTags` · `1819:updateLocalSaleTagsCache`
- `1845:updateLocalDesignDisplayCache` · `1889:flushAdminDesignDisplayBatch` · `2010:commitAdminDesignMove` · `2046:getLivePinnedSet` · `2050:setPinSyncBanner` · `2057:updateLocalPinnedCache`
- `2075:flushAdminPinnedBatch` · `2140:commitAdminPinnedList` · `2169:updateAdminCdnPill` · `2210:syncFloatingBottomLeftStack` · `2250:renderPromoToastVisibility` · `2265:renderTrustTicker`
- `2314:startTrustTickerLoop` · `2329:getWishlist` · `2338:saveWishlist` · `2342:showToast` · `2355:updateLangPills` · `2364:applyLang`
- `2372:syncWishlistUI` · `2564:applyMarketingToLayout` · `2812:bindCardButtons` · `2925:setupLayoutControls`

**API `action` gọi sang Apps Script (4):** `adminLogin`, `adminSaveDemoted`, `adminSavePinned`, `adminSetDesignDisplay`

## `src/components/AdminDashboard.astro` (14738 dòng, 812.5 KB)
_Bảng điều khiển /admin & /admin1 (dùng chung 100%)_

**Mốc khung HTML / Tab / Script:**
- `108: [Mục] 1. PASSWORD LOCK SCREEN`
- `110: id="admin-login-screen"`
- `250: [Mục] 2. UNLOCKED ADMIN DASHBOARD`
- `525: [Mục] TAB 1: OVERVIEW`
- `526: [Panel data-adm-panel="overview"]`
- `745: [Mục] TAB 1A: OPENING CAMPAIGN SURVEY 230K & 1-TAP COUNTER CHECK-IN`
- `746: [Panel data-adm-panel="survey"]`
- `750: [Mục] TAB 1B: PINNED TOP DESIGNS & ADMIN HEART (SHEET 05 B32:B33)`
- `751: [Panel data-adm-panel="pinned"]`
- `884: [Mục] SECTION 2: SILENT DEMOTE TO BOTTOM GROUP (NO STARS / NO BADGES ON PUBLIC WEBSITE!)`
- `980: [Mục] TAB 1C: 3-PROVIDER STORAGE SWITCH + STUDIO 3D/AR & COLORS (SHEET 05 & 09)`
- `981: [Panel data-adm-panel="storage3d"]`
- `1410: [Mục] TAB 1D: QUICK UPLOAD (AUTO-ROUTES MAIN + SUB-PIC + 2D PRINT!)`
- `1411: [Panel data-adm-panel="quickupload"]`
- `1453: [Mục] Step 1: Select Files / Folder & Default Category`
- `1646: [Mục] TAB 2: LUCKY DRAW CONTROL (SHEET 02)`
- `1647: [Panel data-adm-panel="lucky"] (#adm-lucky-form)`
- `2296: [Mục] TAB 3: MARKETING, SEO & SYNONYMS (SHEET 03)`
- `2297: [Panel data-adm-panel="marketing"] (#adm-marketing-form)`
- `2798: [Mục] TAB 3B: FLOATING AFFILIATE / KOL / SHOPEE / TIKTOK (SHEET 07 & 21)`
- `2799: [Panel data-adm-panel="promos"]`
- `2951: [Mục] TAB 3C: SMART ANALYTICS, AI MARKETING COACH & UTM BUILDER (SHEET 08)`
- `2952: [Panel data-adm-panel="insights"]`
- `3508: [Mục] TAB 4: CUSTOMERS & ARCHIVES (SHEET 01, 06, 11, 12, 15, 16)`
- `3509: [Panel data-adm-panel="customers"]`
- `3652: [Mục] TAB 5: DRAW HISTORY, 1-YEAR CYCLE & WINNERS CLAIM LIST (SHEET 04)`
- `3653: [Panel data-adm-panel="history"]`
- `3797: [Mục] TAB 6: CHANGE-PIC, WEB REPLACE IMAGE & BATCH STYLE EDITOR`
- `3798: [Panel data-adm-panel="pcsync"]`
- `4430: [Mục] TAB RULES: BUSINESS RULES & THRESHOLDS (SHEET 20)`
- `4431: [Panel data-adm-panel="rules"]`
- `4435: [Mục] TAB 7: NON-IT OWNER HANDBOOK`
- `4436: [Panel data-adm-panel="guide"]`
- `4620: [Mục] MODAL: SAFE RE-AUTH (PRESERVES ALL UNSAVED FORM DATA!)`
- `4622: id="reauth-modal"`
- `4661: [Mục] MODAL: ADD / EDIT CUSTOMER`
- `4885: <style>`
- `4928: <script>`
- `5618: [Route] LOGIN`
- `5658: [Route] RENDER FUNCTIONS`
- `5699: [Route] MULTI-STYLE SELECTOR ROWS HELPER (UPLOAD NHANH & SỬA PHÂN LOẠI)`
- `5804: [Route] QUICK UPLOAD PANEL (AUTO-ROUTED: MAIN / SUB-PIC / 2D PRINT)`
- `6769: [Route] PINNED TOP DESIGNS PANEL`
- `6803: [Panel data-adm-panel="pinned"]`
- `7140: [Route] 3-PROVIDER STORAGE + STUDIO 3D/AR PANEL`
- `7208: [Route] KHO ẢNH: KIỂM TRA THẬT & BÁO CÁO ĐỎ`
- `7688: [Route] PRINT LIBRARY & 3D BLANK GARMENT STUDIO (utils/admin-print-studio.ts)`
- `7853: [Route] RECOLOR HISTORY, STATS & 1-CLICK RESTORE PANEL`
- `9492: [Panel data-adm-panel="marketing"]`
- `9631: [Route] FLOATING PROMO / KOL LINKS (SHEET 07)`
- `10214: [Route] ANALYTICS, AI COACH & UTM BUILDER`
- `11389: [Route] 3-TIER INTERNATIONAL SEO KEYWORD MANAGER`
- `11611: [Route] CUSTOMERS TABLE (FLEXIBLE MULTI-FORMAT SEARCH + MULTI-CAMPAIGN PERKS)`
- `12729: [Route] SAVE HANDLERS & ACTIONS`
- `13080: [Route] WEB REPLACE IMAGE (PRESERVES KEYWORDS & STYLES 100% — MAIN + SUB-PIC + 2D PRINT!)`
- `13583: [Route] SUB-PICTURES ("ảnh phụ")`
- `14034: [Route] BATCH STYLE / CATEGORY EDITOR (WEB + SHEET 09 DROPDOWNS)`
- `14201: [Route] LINK SHOPEE, TIKTOK THEO MẪU & MÃ GIẢM KOL (GÓI 19)`
- `14598: [Route] CUSTOMER ADD / EDIT MODAL`

**Hàm JS/TS (170 hàm — `dòng:tênHàm`):**
- `5008:setupAdminDashboard` · `5073:isEn` · `5077:clearPublicSiteCaches` · `5083:saveAdminStateCache` · `5094:getValidEdgeWorkerUrl` · `5103:buildCompactEdgePayload`
- `5178:checkEdgeConfigHealth` · `5204:refreshLatestDesignDisplay` · `5254:publishEdgeConfig` · `5335:showBanner` · `5352:toast` · `5360:esc`
- `5368:normalizeCode` · `5380:promptSafeReauth` · `5449:apiPost` · `5484:showUnlocked` · `5506:handleLogout` · `5532:switchTab`
- `5659:renderAll` · `5700:getStyleOptionsHtml` · `5707:getSelectedStylesFromContainer` · `5725:syncStylePreviewPills` · `5742:renumberStyleRows` · `5751:addStyleSelectRow`
- `5783:initStyleRowsContainer` · `5826:extractStemSimple` · `5830:extractExplicitCodeFromName` · `5846:sanitizeCleanCodeFromFilename` · `5860:classifyWebUploadFile` · `5917:detectCategoryFromRelPath`
- `5932:buildExistingDuplicateSets` · `5976:revalidateQuickQueue` · `6057:showDuplicateAlertBanner` · `6071:compressImageToWebpBase64` · `6172:renderQuickQueue` · `6323:addFilesToQuickQueue`
- `6366:renderQuickUploadsPanel` · `6773:printPicture` · `6784:getPinPageItems` · `6794:renderPinPageCounts` · `6802:renderPinPage` · `6820:showPinPage`
- `6831:renderPinnedCards` · `6888:renderDemotedSection` · `7011:renderPinnedPanel` · `7026:showAddedPins` · `7033:addCodesToDemoted` · `7086:addCodesToPinned`
- `7141:appendColorRow` · `7157:appendSeoCollectionRow` · `7180:checkStorageDomainWarnings` · `7221:storeStatus` · `7225:testStores` · `7253:askSheetToCheckStores`
- `7280:mirrorNewPictures` · `7290:refreshStorageReport` · `7316:storeVerdict` · `7326:renderStorageReport` · `7447:renderStorageAndStudioPanel` · `7720:profileOfOrder`
- `7856:getEffectiveRecolorItems` · `7886:computeLocalRecolorStats` · `7922:syncAdminLocalOverrideHint` · `7933:resolveDesignDetailHref` · `7951:renderRecolorHistoryPanel` · `8204:renderOverview`
- `8264:renderSurveyAdminTab` · `8355:renderInlineImagePills` · `8378:flushActiveEmailInputsToState` · `8396:renderEmailSummaryTable` · `8416:loadEmailTabIntoInputs` · `8447:renderModalImageThumbs`
- `8486:renderEmailLivePreview` · `8727:loadEmailTabIntoModal` · `8759:syncModalInputsToStateAndPreview` · `8790:openEmailPreviewModal` · `8802:closeEmailPreviewModal` · `8821:buildCatalogImageUrlForEmail`
- `8829:renderEmailCatalogPicker` · `8909:sendEmailTestRequest` · `9086:announceBirthdayAuto` · `9127:updateWinWarning` · `9168:renderLuckyForm` · `9296:updateBannerPreview`
- `9305:updateHotKwPreview` · `9315:appendSynonymRow` · `9332:synonymTriggerTokens` · `9343:findSynonymRowByKeyword` · `9354:focusAndScrollSynonymRow` · `9372:openAddSynonymFromMissed`
- `9397:renderMarketingForm` · `9550:readWebCopyKeep` · `9558:keepWebCopyText` · `9566:setupWebCopyHideButtons` · `9596:refreshWebCopyHideButton` · `9610:updateFlashSalePreview`
- `9632:normalizePromoTargetUrl` · `9641:normalizePromoMediaUrl` · `9660:getPromoVnTodayYmd` · `9664:getPromoScheduleStatus` · `9677:formatPromoCtr` · `9684:formatPromoPagesSummary`
- `9694:collectPromoRowsFromDom` · `9731:promoBadgeClass` · `9741:renderPromoLivePreview` · `9821:encodePromoFileForUpload` · `9874:uploadPromoMediaFile` · `9896:updatePromoCardStatusAndThumb`
- `9974:appendPromoCard` · `10187:renderPromoLinks` · `10223:safeStatsInt` · `10228:formatIsoToVnShort` · `10237:formatStatsPct` · `10245:readAdminBizRuleNumber`
- `10258:renderRangeAnalyticsSection` · `10880:renderAnalyticsAndHealth` · `11215:updateUtmPreview` · `11392:dedupeSeoTiers` · `11413:renderSeoTierManager` · `11612:normVnAdmin`
- `11622:normPhoneAdmin` · `11628:buildAdminProfileMap` · `11642:lookupAdminProfile` · `11650:isPastVnDateAdmin` · `11662:resolveAdminCampGifts` · `11680:adminSurveyRowRef`
- `11695:applySurveyDeltaAdmin` · `11713:reloadSurveyForAdmin` · `11722:splitAdminNotes` · `11726:isResolvedComplaintLineAdmin` · `11732:isBenignNoteLineAdmin` · `11738:isOpenComplaintLineAdmin`
- `11743:hasOpenComplaintAdmin` · `11749:renderAdminTierBadgesHtml` · `11777:renderAdminComplaintLinesHtml` · `11793:reportGiftErrorAdmin` · `11800:getUnifiedCustomerRows` · `11860:getFilteredCustomers`
- `11914:renderCustomers` · `12424:renderArchives` · `12447:renderDrawCycleAndWinners` · `12672:renderHistory` · `12714:renderPcSync` · `12927:refreshStateFromServer`
- `12943:stopPcAutoPoll` · `12950:startPcAutoPoll` · `13098:getAllKnownDesigns` · `13162:renderReplaceTargetSelect` · `13200:renderReplaceQueue` · `13320:addFilesToReplaceQueue`
- `13610:subLog` · `13618:selectedSubMain` · `13623:renderSubPics` · `13696:revalidateSubQueue` · `13728:renderSubQueue` · `13812:addSubFilesToQueue`
- `13851:runSubPicJob` · `13873:sendSubPic` · `13888:startSubQueueUpload` · `14035:parseCatCodesInput` · `14050:setCatCodesInput` · `14058:renderCatSelectedCodesPreview`
- `14089:renderCatPickerGrid` · `14204:getShopLinksState` · `14209:renderShopLinksTable` · `14277:renderShopKolTable` · `14335:renderShopLinksAdmin` · `14345:renderBulkShopLinkErrors`
- `14367:saveShopLinksDelta` · `14606:openCustomerModal`

**API `action` gọi sang Apps Script (48):** `adminAddCustomer`, `adminApplyRecolorHistory`, `adminCheckStorageHealth`, `adminDeleteCustomer`, `adminDeleteRecolorLog`, `adminDeleteSubPic`, `adminGetAll`, `adminLogin`, `adminManageQuickUpload`, `adminProcessSubPics`, `adminPublishEdgeConfig`, `adminPublishQuickUploads`, `adminPullWebStats`, `adminQuickUploadPrint`, `adminQuickUploadToDrive`, `adminReplaceImage`, `adminRestoreOriginalImage`, `adminRotateFile`, `adminRunDraw`, `adminSaveDemoted`, `adminSaveDrawCycle`, `adminSaveFlashSale`, `adminSaveLuckyControl`, `adminSaveMarketing`, `adminSavePinned`, `adminSavePromoLinks`, `adminSaveShopLinks`, `adminSaveStorage`, `adminSaveStudioConfig`, `adminScanDriveProducts`, `adminScanDrivePromos`, `adminSendBirthdayEmails`, `adminSendTestEmail`, `adminToggleDemoteDesign`, `adminTogglePinDesign`, `adminTouchUpdated`, `adminTriggerPcCommand`, `adminUpdateCustomer`, `adminUpdateDesignCategories`, `adminUpdateSiteMeta`, `adminUploadPromoMedia`, `adminUploadSubPic`, `luckyClaimWinnerPrize`, `qlUpsertCustomer`, `qlUseCustomGift`, `surveyClaimGift`, `surveyClaimGiftItem`, `surveyGetAll`

## `src/components/SurveyManagerSection.astro` (8020 dòng, 424.5 KB)
_Quầy /ql & Khung quản trị Khảo sát 230K / Thẻ khách / Check-in quà_

**Mốc khung HTML / Tab / Script:**
- `30: [Mục] /ql DEFAULT COUNTER PRIVACY-FIRST WORKSPACE`
- `35: [Mục] MANAGEMENT & STATS WORKSPACE (Inline on /admin; True Full-Screen Window on /ql!)`
- `317: [Mục] SUBTAB 1: CAMPAIGN RESPONSES & FILTERS`
- `318: [Subtab data-svm-panel="checkin"]`
- `473: [Mục] SUBTAB 2: CAMPAIGN & QUESTIONS EDITOR (2-WAY SYNC)`
- `474: [Subtab data-svm-panel="config"]`
- `1182: [Mục] SUBTAB 3: CAMPAIGN HISTORY TABLE (Point 1 & Point 3!)`
- `1183: [Subtab data-svm-panel="campaigns"]`
- `1215: [Mục] SUBTAB 4: TRACKING SOURCE & BIRTHDAY ANALYTICS`
- `1216: [Subtab data-svm-panel="report"]`
- `1337: [Mục] SUBTAB 5: READY-TO-USE LINKS & LIVE QR GENERATOR`
- `1338: [Subtab data-svm-panel="links"]`
- `1463: <style is:global>`
- `1572: <script>`
- `1770: [Subtab data-svm-panel="config"]`
- `3102: [Route] SINH NHẬT KHÁCH`
- `4566: [Route] DYNAMIC QUESTIONS EDITOR`
- `5714: [Route] PHASE 4: ALWAYS-OPEN INLINE COUNTER CRM ENTRY, MULTI-USE MANUAL GIFTS & SILENT AUTO-SAVE`
- `6921: [Route] KHÁCH LƯU TẠM: cất khách đang nhập dở, phục vụ khách khác, quay lại nhập tiếp`

**Hàm JS/TS (162 hàm — `dòng:tênHàm`):**
- `1597:setupSurveyManagerSection` · `1680:isMgmtModalOpen` · `1684:isCrmSectionVisible` · `1691:openManagementModal` · `1707:activeMgmtPanel` · `1711:renderMgmtHeader`
- `1718:renderMgmtPanel` · `1726:flushMgmtViews` · `1733:refreshMgmtViews` · `1746:ensureConfigFormReady` · `1751:dropWorkspaceStamp` · `1755:closeManagementModal`
- `1823:toast` · `1829:esc` · `1837:normSearch` · `1847:getAuth` · `1857:canEditSurvey` · `1863:callApi`
- `1879:reportClaimError` · `1885:switchSubtab` · `1923:getSiteBase` · `1927:normalizePhoneDigits` · `1933:formatPhoneHighlight` · `1949:buildSocialHref`
- `1957:matchesFlexibleQuery` · `2012:buildProfileLookupMap` · `2026:findProfileForItem` · `2033:getFilteredResponses` · `2074:getFilteredProfiles` · `2164:renderCampaignSelectorAndHistory`
- `2395:buildGiftStatsByCampaign` · `2425:renderCampaignGiftStatsHtml` · `2449:renderDataWarnings` · `2461:renderKpis` · `2534:populateSourceFilterOptions` · `2551:renderLuckyDrawAlertHtml`
- `2621:bindLuckyWinnerButtons` · `2652:formatVnd` · `2658:splitOfferAndCriteria` · `2680:resolveCampaignGiftsClient` · `2726:isPastVnDate` · `2732:surveyRowPayload`
- `2749:renderGiftRowsHtml` · `2846:bindGiftButtons` · `2896:setWholeCampaignClaim` · `2925:resolveCustomGiftClient` · `2942:computeProfileBenefitSummary` · `3029:customGiftRef`
- `3040:claimEverythingForProfile` · `3105:profileKey` · `3110:findBirthdayGift` · `3115:birthdayGiftText` · `3125:giveBirthdayGift` · `3167:openBirthdayProfile`
- `3183:toBirthdayAlertItem` · `3201:announceSearchBirthdays` · `3207:syncCrmBirthday` · `3234:splitCustomerNotes` · `3238:isResolvedComplaintLineClient` · `3244:isBenignNoteLineClient`
- `3250:isOpenComplaintLineClient` · `3255:profileHasOpenComplaint` · `3261:renderProfileTierBadgesHtml` · `3293:resolveProfileComplaint` · `3320:createProfileCardElement` · `3799:applyResultsCollapse`
- `3822:collapseSearchResults` · `3827:cancelAutoOpen` · `3832:clearCustomerSearch` · `3839:queueAutoOpen` · `3855:createSearchHitRow` · `3882:renderQlCounterResults`
- `3978:renderList` · `4196:firstSourceOf` · `4203:renderBirthdayReport` · `4377:renderReports` · `4469:getCurrentCustomQrContext` · `4478:updateCustomQrPreview`
- `4496:renderPresetLinks` · `4567:flushQuestionsFromDom` · `4594:renderQuestionsEditor` · `4714:updateInternalGiftsSummary` · `4726:flushInternalGiftsFromDom` · `4743:renderInternalGiftsEditor`
- `4862:renderConfigFormFromObject` · `5007:updateOfferPreviewPill` · `5032:refreshLockedVoucherText` · `5048:updateScheduleAndVoucherPreviews` · `5193:renderSurveyEmailImagePills` · `5305:collectConfigPayload`
- `5392:setWorkspace` · `5407:refreshFromServer` · `5897:makeOrderDraftId` · `5901:makeCustomGiftId` · `5905:formatNowHms` · `5911:applyWorkspaceDelta`
- `5939:syncCrmGiftUsageFromWorkspace` · `5957:syncCrmNotesFromWorkspace` · `5969:readCrmContact` · `5978:normContact` · `5984:contactBaseAfterSave` · `5994:syncCrmContactFromWorkspace`
- `6017:confirmContactOwner` · `6032:isRetypingContact` · `6043:setCrmSavePill` · `6065:getFilledCrmOrderItems` · `6072:setCrmPayMode` · `6099:renderCrmPaidSummary`
- `6133:onCrmDepositTyped` · `6141:readCrmPayModeFromForm` · `6150:updateCrmEmailHint` · `6177:renderCrmOrderItemsEditor` · `6258:updateCrmPurchasePreview` · `6305:syncMonthFromDobInput`
- `6318:renderCrmPurchaseHistory` · `6370:renderCrmCampaignCheckboxes` · `6422:renderCrmCustomGiftsEditor` · `6551:checkLiveExistingCustomerMatch` · `6581:collectCrmPayload` · `6628:saveCrmLocalDraft`
- `6643:clearCrmLocalDraft` · `6649:canSyncCrmToCloud` · `6671:onCrmFieldChanged` · `6701:triggerCrmSaveNow` · `6886:askStaffWhenIdle` · `6898:runQueuedCrmSaves`
- `6912:recomputeCrmBaseTotals` · `6936:readHeld` · `6945:writeHeld` · `6956:addHeld` · `6960:payloadHasContent` · `6966:snapshotCurrentCustomer`
- `6979:leaveCurrentCustomer` · `6994:linkSavedIds` · `7017:flushHeldCustomers` · `7058:renderHeldCustomers` · `7104:resumeHeldCustomer` · `7117:restoreCustomerToForm`
- `7181:renderCrmOverview` · `7203:refreshCrmFormViews` · `7216:applyCrmFormHeader` · `7249:formHasOrder` · `7255:loadOrderIntoForm` · `7293:syncOrderStatus`
- `7308:forgetOrder` · `7316:ensureCrmSaved` · `7327:switchOrderSameCustomer` · `7347:scrollToCrm` · `7368:openCustomerForWork` · `7381:openBlankCrmForm`
- `7390:closeCurrentCustomer` · `7398:holdCurrentCustomer` · `7414:setCrmNoteStatus` · `7422:isCrmNoteSaved` · `7427:saveNoteNow` · `7450:commitPendingNote`
- `7464:stashRecoverableDraft` · `7472:readLocalDraft` · `7492:resetCrmFormState` · `7622:openCrmModal` · `7650:closeCrmModal` · `7655:jumpToCustomerSearch`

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

