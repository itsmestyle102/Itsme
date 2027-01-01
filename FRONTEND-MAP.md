# ITSME DTG Studio — FRONTEND & EDGE EXACT LINE MAP (`FRONTEND-MAP.md`)

> **Tự động sinh bởi `node ../Upload-Tools/update-code-maps.mjs`** — Chỉ số dòng chính xác 100% cho 4 file `.astro` lớn (>100 KB), `site.ts` và Cloudflare Worker.
> **Cách đọc tiết kiệm token nhất:** Tra bảng mục lục & danh sách `dòng:tênHàm` bên dưới (hoặc `Grep` tên hàm ngay trong file này) → sau đó chỉ `Read` đúng `offset` + `limit <= 350` trên file lớn. Xem thêm `CODE-MAP.md` (danh sách toàn bộ file nhỏ <100 KB) và `../Google-Apps-Script/GAS_MAP.md` (dòng `1–185` cho toàn cảnh 14 file `.gs` & 17 Google Sheets).

## `src/layouts/Layout.astro` (3360 dòng, 153.5 KB)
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

## `src/components/AdminDashboard.astro` (13735 dòng, 759.6 KB)
_Bảng điều khiển /admin & /admin1 (dùng chung 100%)_

**Mốc khung HTML / Tab / Script:**
- `107: [Mục] 1. PASSWORD LOCK SCREEN`
- `109: id="admin-login-screen"`
- `221: [Mục] 2. UNLOCKED ADMIN DASHBOARD`
- `481: [Mục] TAB 1: OVERVIEW`
- `482: [Panel data-adm-panel="overview"]`
- `688: [Mục] TAB 1A: OPENING CAMPAIGN SURVEY 230K & 1-TAP COUNTER CHECK-IN`
- `689: [Panel data-adm-panel="survey"]`
- `693: [Mục] TAB 1B: PINNED TOP DESIGNS & ADMIN HEART (SHEET 05 B32:B33)`
- `694: [Panel data-adm-panel="pinned"]`
- `827: [Mục] SECTION 2: SILENT DEMOTE TO BOTTOM GROUP (NO STARS / NO BADGES ON PUBLIC WEBSITE!)`
- `923: [Mục] TAB 1C: 3-PROVIDER STORAGE SWITCH + STUDIO 3D/AR & COLORS (SHEET 05 & 09)`
- `924: [Panel data-adm-panel="storage3d"]`
- `1341: [Mục] TAB 1D: QUICK UPLOAD (AUTO-ROUTES MAIN + SUB-PIC + 2D PRINT!)`
- `1342: [Panel data-adm-panel="quickupload"]`
- `1384: [Mục] Step 1: Select Files / Folder & Default Category`
- `1577: [Mục] TAB 2: LUCKY DRAW CONTROL (SHEET 02)`
- `1578: [Panel data-adm-panel="lucky"] (#adm-lucky-form)`
- `2150: [Mục] TAB 3: MARKETING, SEO & SYNONYMS (SHEET 03)`
- `2151: [Panel data-adm-panel="marketing"] (#adm-marketing-form)`
- `2652: [Mục] TAB 3B: FLOATING AFFILIATE / KOL / SHOPEE / TIKTOK (SHEET 07 & 21)`
- `2653: [Panel data-adm-panel="promos"]`
- `2805: [Mục] TAB 3C: SMART ANALYTICS, AI MARKETING COACH & UTM BUILDER (SHEET 08)`
- `2806: [Panel data-adm-panel="insights"]`
- `3362: [Mục] TAB 4: CUSTOMERS & ARCHIVES (SHEET 01, 06, 11, 12, 15, 16)`
- `3363: [Panel data-adm-panel="customers"]`
- `3506: [Mục] TAB 5: DRAW HISTORY, 1-YEAR CYCLE & WINNERS CLAIM LIST (SHEET 04)`
- `3507: [Panel data-adm-panel="history"]`
- `3651: [Mục] TAB 6: CHANGE-PIC, WEB REPLACE IMAGE & BATCH STYLE EDITOR`
- `3652: [Panel data-adm-panel="pcsync"]`
- `4283: [Mục] TAB RULES: BUSINESS RULES & THRESHOLDS (SHEET 20)`
- `4284: [Panel data-adm-panel="rules"]`
- `4288: [Mục] TAB 7: NON-IT OWNER HANDBOOK`
- `4289: [Panel data-adm-panel="guide"]`
- `4392: [Mục] MODAL: SAFE RE-AUTH (PRESERVES ALL UNSAVED FORM DATA!)`
- `4394: id="reauth-modal"`
- `4433: [Mục] MODAL: ADD / EDIT CUSTOMER`
- `4717: <style>`
- `4760: <script>`
- `5312: [Route] LOGIN`
- `5380: [Route] ĐỔI MẬT KHẨU`
- `5397: [Route] RENDER FUNCTIONS`
- `5432: [Route] MULTI-STYLE SELECTOR ROWS HELPER (UPLOAD NHANH & SỬA PHÂN LOẠI)`
- `5537: [Route] QUICK UPLOAD PANEL (AUTO-ROUTED: MAIN / SUB-PIC / 2D PRINT)`
- `6476: [Route] PINNED TOP DESIGNS PANEL`
- `6510: [Panel data-adm-panel="pinned"]`
- `6847: [Route] 3-PROVIDER STORAGE + STUDIO 3D/AR PANEL`
- `6915: [Route] KHO ẢNH: KIỂM TRA THẬT & BÁO CÁO ĐỎ`
- `7395: [Route] PRINT LIBRARY & 3D BLANK GARMENT STUDIO (utils/admin-print-studio.ts)`
- `7560: [Route] RECOLOR HISTORY, STATS & 1-CLICK RESTORE PANEL`
- `8517: [Panel data-adm-panel="marketing"]`
- `8656: [Route] FLOATING PROMO / KOL LINKS (SHEET 07)`
- `9239: [Route] ANALYTICS, AI COACH & UTM BUILDER`
- `10414: [Route] 3-TIER INTERNATIONAL SEO KEYWORD MANAGER`
- `10636: [Route] CUSTOMERS TABLE (FLEXIBLE MULTI-FORMAT SEARCH + MULTI-CAMPAIGN PERKS)`
- `11744: [Route] SAVE HANDLERS & ACTIONS`
- `12089: [Route] WEB REPLACE IMAGE (PRESERVES KEYWORDS & STYLES 100% — MAIN + SUB-PIC + 2D PRINT!)`
- `12592: [Route] SUB-PICTURES ("ảnh phụ")`
- `13043: [Route] BATCH STYLE / CATEGORY EDITOR (WEB + SHEET 09 DROPDOWNS)`
- `13210: [Route] LINK SHOPEE, TIKTOK THEO MẪU & MÃ GIẢM KOL (GÓI 19)`
- `13607: [Route] CUSTOMER ADD / EDIT MODAL`

**Hàm JS/TS (161 hàm — `dòng:tênHàm`):**
- `4841:setupAdminDashboard` · `4906:isEn` · `4910:clearPublicSiteCaches` · `4916:saveAdminStateCache` · `4927:checkEdgeConfigHealth` · `4953:publishEdgeConfig`
- `4993:showBanner` · `5010:toast` · `5018:esc` · `5026:normalizeCode` · `5038:promptSafeReauth` · `5100:apiPost`
- `5140:setViewOnly` · `5152:loadDashboard` · `5172:showUnlocked` · `5197:handleLogout` · `5226:switchTab` · `5313:signIn`
- `5321:holdSession` · `5331:showLoading` · `5372:showLoginAgain` · `5398:renderAll` · `5433:getStyleOptionsHtml` · `5440:getSelectedStylesFromContainer`
- `5458:syncStylePreviewPills` · `5475:renumberStyleRows` · `5484:addStyleSelectRow` · `5516:initStyleRowsContainer` · `5559:extractStemSimple` · `5563:extractExplicitCodeFromName`
- `5579:sanitizeCleanCodeFromFilename` · `5593:classifyWebUploadFile` · `5650:detectCategoryFromRelPath` · `5665:buildExistingDuplicateSets` · `5709:revalidateQuickQueue` · `5790:showDuplicateAlertBanner`
- `5804:compressImageToWebpBase64` · `5905:renderQuickQueue` · `6056:addFilesToQuickQueue` · `6099:renderQuickUploadsPanel` · `6480:printPicture` · `6491:getPinPageItems`
- `6501:renderPinPageCounts` · `6509:renderPinPage` · `6527:showPinPage` · `6538:renderPinnedCards` · `6595:renderDemotedSection` · `6718:renderPinnedPanel`
- `6733:showAddedPins` · `6740:addCodesToDemoted` · `6793:addCodesToPinned` · `6848:appendColorRow` · `6864:appendSeoCollectionRow` · `6887:checkStorageDomainWarnings`
- `6928:storeStatus` · `6932:testStores` · `6960:askSheetToCheckStores` · `6987:mirrorNewPictures` · `6997:refreshStorageReport` · `7023:storeVerdict`
- `7033:renderStorageReport` · `7154:renderStorageAndStudioPanel` · `7427:profileOfOrder` · `7563:getEffectiveRecolorItems` · `7593:computeLocalRecolorStats` · `7629:syncAdminLocalOverrideHint`
- `7640:resolveDesignDetailHref` · `7658:renderRecolorHistoryPanel` · `7909:renderOverview` · `7955:renderSurveyAdminTab` · `8015:readEmailDeliveryInputs` · `8135:announceBirthdayAuto`
- `8161:updateWinWarning` · `8202:renderLuckyForm` · `8321:updateBannerPreview` · `8330:updateHotKwPreview` · `8340:appendSynonymRow` · `8357:synonymTriggerTokens`
- `8368:findSynonymRowByKeyword` · `8379:focusAndScrollSynonymRow` · `8397:openAddSynonymFromMissed` · `8422:renderMarketingForm` · `8575:readWebCopyKeep` · `8583:keepWebCopyText`
- `8591:setupWebCopyHideButtons` · `8621:refreshWebCopyHideButton` · `8635:updateFlashSalePreview` · `8657:normalizePromoTargetUrl` · `8666:normalizePromoMediaUrl` · `8685:getPromoVnTodayYmd`
- `8689:getPromoScheduleStatus` · `8702:formatPromoCtr` · `8709:formatPromoPagesSummary` · `8719:collectPromoRowsFromDom` · `8756:promoBadgeClass` · `8766:renderPromoLivePreview`
- `8846:encodePromoFileForUpload` · `8899:uploadPromoMediaFile` · `8921:updatePromoCardStatusAndThumb` · `8999:appendPromoCard` · `9212:renderPromoLinks` · `9248:safeStatsInt`
- `9253:formatIsoToVnShort` · `9262:formatStatsPct` · `9270:readAdminBizRuleNumber` · `9283:renderRangeAnalyticsSection` · `9905:renderAnalyticsAndHealth` · `10240:updateUtmPreview`
- `10417:dedupeSeoTiers` · `10438:renderSeoTierManager` · `10637:normVnAdmin` · `10647:normPhoneAdmin` · `10653:buildAdminProfileMap` · `10667:lookupAdminProfile`
- `10675:isPastVnDateAdmin` · `10687:resolveAdminCampGifts` · `10705:adminSurveyRowRef` · `10720:applySurveyDeltaAdmin` · `10738:reloadSurveyForAdmin` · `10747:splitAdminNotes`
- `10751:isResolvedComplaintLineAdmin` · `10757:isBenignNoteLineAdmin` · `10763:isOpenComplaintLineAdmin` · `10768:hasOpenComplaintAdmin` · `10774:renderAdminTierBadgesHtml` · `10802:renderAdminComplaintLinesHtml`
- `10818:reportGiftErrorAdmin` · `10825:getUnifiedCustomerRows` · `10885:getFilteredCustomers` · `10939:renderCustomers` · `11449:renderArchives` · `11472:renderDrawCycleAndWinners`
- `11687:renderHistory` · `11729:renderPcSync` · `11935:refreshStateFromServer` · `11952:stopPcAutoPoll` · `11959:startPcAutoPoll` · `12107:getAllKnownDesigns`
- `12171:renderReplaceTargetSelect` · `12209:renderReplaceQueue` · `12329:addFilesToReplaceQueue` · `12619:subLog` · `12627:selectedSubMain` · `12632:renderSubPics`
- `12705:revalidateSubQueue` · `12737:renderSubQueue` · `12821:addSubFilesToQueue` · `12860:runSubPicJob` · `12882:sendSubPic` · `12897:startSubQueueUpload`
- `13044:parseCatCodesInput` · `13059:setCatCodesInput` · `13067:renderCatSelectedCodesPreview` · `13098:renderCatPickerGrid` · `13213:getShopLinksState` · `13218:renderShopLinksTable`
- `13286:renderShopKolTable` · `13344:renderShopLinksAdmin` · `13354:renderBulkShopLinkErrors` · `13376:saveShopLinksDelta` · `13615:openCustomerModal`

**API `action` gọi sang Apps Script (46):** `adminAddCustomer`, `adminApplyRecolorHistory`, `adminCheckStorageHealth`, `adminDeleteCustomer`, `adminDeleteRecolorLog`, `adminDeleteSubPic`, `adminGetAll`, `adminManageQuickUpload`, `adminProcessSubPics`, `adminPublishEdgeConfig`, `adminPublishQuickUploads`, `adminPullWebStats`, `adminQuickUploadPrint`, `adminQuickUploadToDrive`, `adminReplaceImage`, `adminRestoreOriginalImage`, `adminRotateFile`, `adminRunDraw`, `adminSaveDemoted`, `adminSaveDrawCycle`, `adminSaveFlashSale`, `adminSaveLuckyControl`, `adminSaveMarketing`, `adminSavePinned`, `adminSavePromoLinks`, `adminSaveShopLinks`, `adminSaveStorage`, `adminSaveStudioConfig`, `adminScanDriveProducts`, `adminScanDrivePromos`, `adminSendBirthdayEmails`, `adminToggleDemoteDesign`, `adminTogglePinDesign`, `adminTouchUpdated`, `adminTriggerPcCommand`, `adminUpdateCustomer`, `adminUpdateDesignCategories`, `adminUpdateSiteMeta`, `adminUploadPromoMedia`, `adminUploadSubPic`, `luckyClaimWinnerPrize`, `qlUpsertCustomer`, `qlUseCustomGift`, `surveyClaimGift`, `surveyClaimGiftItem`, `surveyGetAll`

## `src/components/SurveyManagerSection.astro` (7946 dòng, 418.2 KB)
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
- `1737: [Subtab data-svm-panel="config"]`
- `3067: [Route] SINH NHẬT KHÁCH`
- `4531: [Route] DYNAMIC QUESTIONS EDITOR`
- `5640: [Route] PHASE 4: ALWAYS-OPEN INLINE COUNTER CRM ENTRY, MULTI-USE MANUAL GIFTS & SILENT AUTO-SAVE`
- `6847: [Route] KHÁCH LƯU TẠM: cất khách đang nhập dở, phục vụ khách khác, quay lại nhập tiếp`

**Hàm JS/TS (162 hàm — `dòng:tênHàm`):**
- `1564:setupSurveyManagerSection` · `1647:isMgmtModalOpen` · `1651:isCrmSectionVisible` · `1658:openManagementModal` · `1674:activeMgmtPanel` · `1678:renderMgmtHeader`
- `1685:renderMgmtPanel` · `1693:flushMgmtViews` · `1700:refreshMgmtViews` · `1713:ensureConfigFormReady` · `1718:dropWorkspaceStamp` · `1722:closeManagementModal`
- `1790:toast` · `1796:esc` · `1804:normSearch` · `1814:getAuth` · `1824:canEditSurvey` · `1830:callApi`
- `1846:reportClaimError` · `1852:switchSubtab` · `1890:getSiteBase` · `1894:normalizePhoneDigits` · `1900:formatPhoneHighlight` · `1916:buildSocialHref`
- `1924:matchesFlexibleQuery` · `1979:buildProfileLookupMap` · `1993:findProfileForItem` · `2000:getFilteredResponses` · `2041:getFilteredProfiles` · `2131:renderCampaignSelectorAndHistory`
- `2362:buildGiftStatsByCampaign` · `2392:renderCampaignGiftStatsHtml` · `2416:renderDataWarnings` · `2428:renderKpis` · `2499:populateSourceFilterOptions` · `2516:renderLuckyDrawAlertHtml`
- `2586:bindLuckyWinnerButtons` · `2617:formatVnd` · `2623:splitOfferAndCriteria` · `2645:resolveCampaignGiftsClient` · `2691:isPastVnDate` · `2697:surveyRowPayload`
- `2714:renderGiftRowsHtml` · `2811:bindGiftButtons` · `2861:setWholeCampaignClaim` · `2890:resolveCustomGiftClient` · `2907:computeProfileBenefitSummary` · `2994:customGiftRef`
- `3005:claimEverythingForProfile` · `3070:profileKey` · `3075:findBirthdayGift` · `3080:birthdayGiftText` · `3090:giveBirthdayGift` · `3132:openBirthdayProfile`
- `3148:toBirthdayAlertItem` · `3166:announceSearchBirthdays` · `3172:syncCrmBirthday` · `3199:splitCustomerNotes` · `3203:isResolvedComplaintLineClient` · `3209:isBenignNoteLineClient`
- `3215:isOpenComplaintLineClient` · `3220:profileHasOpenComplaint` · `3226:renderProfileTierBadgesHtml` · `3258:resolveProfileComplaint` · `3285:createProfileCardElement` · `3764:applyResultsCollapse`
- `3787:collapseSearchResults` · `3792:cancelAutoOpen` · `3797:clearCustomerSearch` · `3804:queueAutoOpen` · `3820:createSearchHitRow` · `3847:renderQlCounterResults`
- `3943:renderList` · `4161:firstSourceOf` · `4168:renderBirthdayReport` · `4342:renderReports` · `4434:getCurrentCustomQrContext` · `4443:updateCustomQrPreview`
- `4461:renderPresetLinks` · `4532:flushQuestionsFromDom` · `4559:renderQuestionsEditor` · `4679:updateInternalGiftsSummary` · `4691:flushInternalGiftsFromDom` · `4708:renderInternalGiftsEditor`
- `4827:renderConfigFormFromObject` · `4965:updateOfferPreviewPill` · `4990:refreshLockedVoucherText` · `5006:updateScheduleAndVoucherPreviews` · `5151:renderSurveyEmailSummaryCard` · `5238:collectConfigPayload`
- `5318:setWorkspace` · `5333:refreshFromServer` · `5823:makeOrderDraftId` · `5827:makeCustomGiftId` · `5831:formatNowHms` · `5837:applyWorkspaceDelta`
- `5865:syncCrmGiftUsageFromWorkspace` · `5883:syncCrmNotesFromWorkspace` · `5895:readCrmContact` · `5904:normContact` · `5910:contactBaseAfterSave` · `5920:syncCrmContactFromWorkspace`
- `5943:confirmContactOwner` · `5958:isRetypingContact` · `5969:setCrmSavePill` · `5991:getFilledCrmOrderItems` · `5998:setCrmPayMode` · `6025:renderCrmPaidSummary`
- `6059:onCrmDepositTyped` · `6067:readCrmPayModeFromForm` · `6076:updateCrmEmailHint` · `6103:renderCrmOrderItemsEditor` · `6184:updateCrmPurchasePreview` · `6231:syncMonthFromDobInput`
- `6244:renderCrmPurchaseHistory` · `6296:renderCrmCampaignCheckboxes` · `6348:renderCrmCustomGiftsEditor` · `6477:checkLiveExistingCustomerMatch` · `6507:collectCrmPayload` · `6554:saveCrmLocalDraft`
- `6569:clearCrmLocalDraft` · `6575:canSyncCrmToCloud` · `6597:onCrmFieldChanged` · `6627:triggerCrmSaveNow` · `6812:askStaffWhenIdle` · `6824:runQueuedCrmSaves`
- `6838:recomputeCrmBaseTotals` · `6862:readHeld` · `6871:writeHeld` · `6882:addHeld` · `6886:payloadHasContent` · `6892:snapshotCurrentCustomer`
- `6905:leaveCurrentCustomer` · `6920:linkSavedIds` · `6943:flushHeldCustomers` · `6984:renderHeldCustomers` · `7030:resumeHeldCustomer` · `7043:restoreCustomerToForm`
- `7107:renderCrmOverview` · `7129:refreshCrmFormViews` · `7142:applyCrmFormHeader` · `7175:formHasOrder` · `7181:loadOrderIntoForm` · `7219:syncOrderStatus`
- `7234:forgetOrder` · `7242:ensureCrmSaved` · `7253:switchOrderSameCustomer` · `7273:scrollToCrm` · `7294:openCustomerForWork` · `7307:openBlankCrmForm`
- `7316:closeCurrentCustomer` · `7324:holdCurrentCustomer` · `7340:setCrmNoteStatus` · `7348:isCrmNoteSaved` · `7353:saveNoteNow` · `7376:commitPendingNote`
- `7390:stashRecoverableDraft` · `7398:readLocalDraft` · `7418:resetCrmFormState` · `7548:openCrmModal` · `7576:closeCrmModal` · `7581:jumpToCustomerSearch`

## `src/components/ShirtInteractiveStudio.astro` (2908 dòng, 126.8 KB)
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

