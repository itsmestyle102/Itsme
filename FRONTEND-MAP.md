# ITSME DTG Studio — FRONTEND & EDGE EXACT LINE MAP (`FRONTEND-MAP.md`)

> **Tự động sinh bởi `node ../Upload-Tools/update-code-maps.mjs`** — Chỉ số dòng chính xác 100% cho 4 file `.astro` lớn (>100 KB), `site.ts` và Cloudflare Worker.
> **Cách đọc tiết kiệm token nhất:** Tra bảng mục lục & danh sách `dòng:tênHàm` bên dưới (hoặc `Grep` tên hàm ngay trong file này) → sau đó chỉ `Read` đúng `offset` + `limit <= 350` trên file lớn. Xem thêm `CODE-MAP.md` (danh sách toàn bộ file nhỏ <100 KB) và `../Google-Apps-Script/GAS_MAP.md` (dòng `1–185` cho toàn cảnh 14 file `.gs` & 17 Google Sheets).

## `src/layouts/Layout.astro` (3149 dòng, 143.0 KB)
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

**Hàm JS/TS (40 hàm — `dòng:tênHàm`):**
- `175:gtag` · `1204:sGet` · `1211:sSet` · `1217:isPrivateTrackPath` · `1236:trackSessionPageViewOnce` · `1243:trackAreaOnce`
- `1468:getCatalogLookup` · `1516:normalizeCodeSimple` · `1520:getAdminHeartSession` · `1530:getLivePinnedList` · `1545:getLiveDemotedList` · `1560:updateLocalDemotedCache`
- `1583:flushAdminDemotedBatch` · `1636:commitAdminDemotedList` · `1647:getLiveDesignMoves` · `1651:getLiveHiddenDesigns` · `1655:getLiveSaleTags` · `1659:updateLocalSaleTagsCache`
- `1685:updateLocalDesignDisplayCache` · `1729:flushAdminDesignDisplayBatch` · `1850:commitAdminDesignMove` · `1886:getLivePinnedSet` · `1890:setPinSyncBanner` · `1897:updateLocalPinnedCache`
- `1915:flushAdminPinnedBatch` · `1980:commitAdminPinnedList` · `2009:updateAdminCdnPill` · `2050:syncFloatingBottomLeftStack` · `2086:renderPromoToastVisibility` · `2101:renderTrustTicker`
- `2150:startTrustTickerLoop` · `2165:getWishlist` · `2174:saveWishlist` · `2178:showToast` · `2191:updateLangPills` · `2200:applyLang`
- `2208:syncWishlistUI` · `2400:applyMarketingToLayout` · `2611:bindCardButtons` · `2724:setupLayoutControls`

**API `action` gọi sang Apps Script (4):** `adminLogin`, `adminSaveDemoted`, `adminSavePinned`, `adminSetDesignDisplay`

## `src/components/AdminDashboard.astro` (14242 dòng, 789.8 KB)
_Bảng điều khiển /admin & /admin1 (dùng chung 100%)_

**Mốc khung HTML / Tab / Script:**
- `108: [Mục] 1. PASSWORD LOCK SCREEN`
- `110: id="admin-login-screen"`
- `244: [Mục] 2. UNLOCKED ADMIN DASHBOARD`
- `519: [Mục] TAB 1: OVERVIEW`
- `520: [Panel data-adm-panel="overview"]`
- `739: [Mục] TAB 1A: OPENING CAMPAIGN SURVEY 230K & 1-TAP COUNTER CHECK-IN`
- `740: [Panel data-adm-panel="survey"]`
- `744: [Mục] TAB 1B: PINNED TOP DESIGNS & ADMIN HEART (SHEET 05 B32:B33)`
- `745: [Panel data-adm-panel="pinned"]`
- `878: [Mục] SECTION 2: SILENT DEMOTE TO BOTTOM GROUP (NO STARS / NO BADGES ON PUBLIC WEBSITE!)`
- `974: [Mục] TAB 1C: 3-PROVIDER STORAGE SWITCH + STUDIO 3D/AR & COLORS (SHEET 05 & 09)`
- `975: [Panel data-adm-panel="storage3d"]`
- `1404: [Mục] TAB 1D: QUICK UPLOAD (AUTO-ROUTES MAIN + SUB-PIC + 2D PRINT!)`
- `1405: [Panel data-adm-panel="quickupload"]`
- `1447: [Mục] Step 1: Select Files / Folder & Default Category`
- `1633: [Mục] TAB 2: LUCKY DRAW CONTROL (SHEET 02)`
- `1634: [Panel data-adm-panel="lucky"] (#adm-lucky-form)`
- `2283: [Mục] TAB 3: MARKETING, SEO & SYNONYMS (SHEET 03)`
- `2284: [Panel data-adm-panel="marketing"] (#adm-marketing-form)`
- `2785: [Mục] TAB 3B: FLOATING AFFILIATE / KOL / SHOPEE / TIKTOK (SHEET 07 & 21)`
- `2786: [Panel data-adm-panel="promos"]`
- `2938: [Mục] TAB 3C: SMART ANALYTICS, AI MARKETING COACH & UTM BUILDER (SHEET 08)`
- `2939: [Panel data-adm-panel="insights"]`
- `3495: [Mục] TAB 4: CUSTOMERS & ARCHIVES (SHEET 01, 06, 11, 12, 15, 16)`
- `3496: [Panel data-adm-panel="customers"]`
- `3639: [Mục] TAB 5: DRAW HISTORY, 1-YEAR CYCLE & WINNERS CLAIM LIST (SHEET 04)`
- `3640: [Panel data-adm-panel="history"]`
- `3784: [Mục] TAB 6: CHANGE-PIC, WEB REPLACE IMAGE & BATCH STYLE EDITOR`
- `3785: [Panel data-adm-panel="pcsync"]`
- `4381: [Mục] TAB RULES: BUSINESS RULES & THRESHOLDS (SHEET 20)`
- `4382: [Panel data-adm-panel="rules"]`
- `4386: [Mục] TAB 7: NON-IT OWNER HANDBOOK`
- `4387: [Panel data-adm-panel="guide"]`
- `4571: [Mục] MODAL: SAFE RE-AUTH (PRESERVES ALL UNSAVED FORM DATA!)`
- `4573: id="reauth-modal"`
- `4605: [Mục] MODAL: ADD / EDIT CUSTOMER`
- `4829: <style>`
- `4867: <script>`
- `5537: [Route] LOGIN`
- `5571: [Route] RENDER FUNCTIONS`
- `5612: [Route] MULTI-STYLE SELECTOR ROWS HELPER (UPLOAD NHANH & SỬA PHÂN LOẠI)`
- `5717: [Route] QUICK UPLOAD PANEL (AUTO-ROUTED: MAIN / SUB-PIC / 2D PRINT)`
- `6570: [Route] PINNED TOP DESIGNS PANEL`
- `6604: [Panel data-adm-panel="pinned"]`
- `6941: [Route] 3-PROVIDER STORAGE + STUDIO 3D/AR PANEL`
- `7009: [Route] KHO ẢNH: KIỂM TRA THẬT & BÁO CÁO ĐỎ`
- `7489: [Route] PRINT LIBRARY & 3D BLANK GARMENT STUDIO (utils/admin-print-studio.ts)`
- `7654: [Route] RECOLOR HISTORY, STATS & 1-CLICK RESTORE PANEL`
- `9293: [Panel data-adm-panel="marketing"]`
- `9432: [Route] FLOATING PROMO / KOL LINKS (SHEET 07)`
- `10015: [Route] ANALYTICS, AI COACH & UTM BUILDER`
- `11190: [Route] 3-TIER INTERNATIONAL SEO KEYWORD MANAGER`
- `11412: [Route] CUSTOMERS TABLE (FLEXIBLE MULTI-FORMAT SEARCH + MULTI-CAMPAIGN PERKS)`
- `12530: [Route] SAVE HANDLERS & ACTIONS`
- `12881: [Route] WEB REPLACE IMAGE (PRESERVES KEYWORDS & STYLES 100% — MAIN + SUB-PIC + 2D PRINT!)`
- `13317: [Route] SUB-PICTURES ("ảnh phụ")`
- `13554: [Route] BATCH STYLE / CATEGORY EDITOR (WEB + SHEET 09 DROPDOWNS)`
- `13721: [Route] LINK SHOPEE, TIKTOK THEO MẪU & MÃ GIẢM KOL (GÓI 19)`
- `14118: [Route] CUSTOMER ADD / EDIT MODAL`

**Hàm JS/TS (167 hàm — `dòng:tênHàm`):**
- `4936:setupAdminDashboard` · `5000:isEn` · `5004:clearPublicSiteCaches` · `5010:saveAdminStateCache` · `5021:getValidEdgeWorkerUrl` · `5030:buildCompactEdgePayload`
- `5105:checkEdgeConfigHealth` · `5131:refreshLatestDesignDisplay` · `5181:publishEdgeConfig` · `5262:showBanner` · `5279:toast` · `5287:esc`
- `5295:normalizeCode` · `5307:promptSafeReauth` · `5374:apiPost` · `5409:showUnlocked` · `5431:handleLogout` · `5451:switchTab`
- `5572:renderAll` · `5613:getStyleOptionsHtml` · `5620:getSelectedStylesFromContainer` · `5638:syncStylePreviewPills` · `5655:renumberStyleRows` · `5664:addStyleSelectRow`
- `5696:initStyleRowsContainer` · `5738:extractStemSimple` · `5742:extractExplicitCodeFromName` · `5758:sanitizeCleanCodeFromFilename` · `5772:classifyWebUploadFile` · `5829:detectCategoryFromRelPath`
- `5844:buildExistingDuplicateSets` · `5888:revalidateQuickQueue` · `5969:showDuplicateAlertBanner` · `5983:compressImageToWebpBase64` · `6038:renderQuickQueue` · `6139:addFilesToQuickQueue`
- `6183:renderQuickUploadsPanel` · `6574:printPicture` · `6585:getPinPageItems` · `6595:renderPinPageCounts` · `6603:renderPinPage` · `6621:showPinPage`
- `6632:renderPinnedCards` · `6689:renderDemotedSection` · `6812:renderPinnedPanel` · `6827:showAddedPins` · `6834:addCodesToDemoted` · `6887:addCodesToPinned`
- `6942:appendColorRow` · `6958:appendSeoCollectionRow` · `6981:checkStorageDomainWarnings` · `7022:storeStatus` · `7026:testStores` · `7054:askSheetToCheckStores`
- `7081:mirrorNewPictures` · `7091:refreshStorageReport` · `7117:storeVerdict` · `7127:renderStorageReport` · `7248:renderStorageAndStudioPanel` · `7521:profileOfOrder`
- `7657:getEffectiveRecolorItems` · `7687:computeLocalRecolorStats` · `7723:syncAdminLocalOverrideHint` · `7734:resolveDesignDetailHref` · `7752:renderRecolorHistoryPanel` · `8005:renderOverview`
- `8065:renderSurveyAdminTab` · `8156:renderInlineImagePills` · `8179:flushActiveEmailInputsToState` · `8197:renderEmailSummaryTable` · `8217:loadEmailTabIntoInputs` · `8248:renderModalImageThumbs`
- `8287:renderEmailLivePreview` · `8528:loadEmailTabIntoModal` · `8560:syncModalInputsToStateAndPreview` · `8591:openEmailPreviewModal` · `8603:closeEmailPreviewModal` · `8622:buildCatalogImageUrlForEmail`
- `8630:renderEmailCatalogPicker` · `8710:sendEmailTestRequest` · `8887:announceBirthdayAuto` · `8928:updateWinWarning` · `8969:renderLuckyForm` · `9097:updateBannerPreview`
- `9106:updateHotKwPreview` · `9116:appendSynonymRow` · `9133:synonymTriggerTokens` · `9144:findSynonymRowByKeyword` · `9155:focusAndScrollSynonymRow` · `9173:openAddSynonymFromMissed`
- `9198:renderMarketingForm` · `9351:readWebCopyKeep` · `9359:keepWebCopyText` · `9367:setupWebCopyHideButtons` · `9397:refreshWebCopyHideButton` · `9411:updateFlashSalePreview`
- `9433:normalizePromoTargetUrl` · `9442:normalizePromoMediaUrl` · `9461:getPromoVnTodayYmd` · `9465:getPromoScheduleStatus` · `9478:formatPromoCtr` · `9485:formatPromoPagesSummary`
- `9495:collectPromoRowsFromDom` · `9532:promoBadgeClass` · `9542:renderPromoLivePreview` · `9622:encodePromoFileForUpload` · `9675:uploadPromoMediaFile` · `9697:updatePromoCardStatusAndThumb`
- `9775:appendPromoCard` · `9988:renderPromoLinks` · `10024:safeStatsInt` · `10029:formatIsoToVnShort` · `10038:formatStatsPct` · `10046:readAdminBizRuleNumber`
- `10059:renderRangeAnalyticsSection` · `10681:renderAnalyticsAndHealth` · `11016:updateUtmPreview` · `11193:dedupeSeoTiers` · `11214:renderSeoTierManager` · `11413:normVnAdmin`
- `11423:normPhoneAdmin` · `11429:buildAdminProfileMap` · `11443:lookupAdminProfile` · `11451:isPastVnDateAdmin` · `11463:resolveAdminCampGifts` · `11481:adminSurveyRowRef`
- `11496:applySurveyDeltaAdmin` · `11514:reloadSurveyForAdmin` · `11523:splitAdminNotes` · `11527:isResolvedComplaintLineAdmin` · `11533:isBenignNoteLineAdmin` · `11539:isOpenComplaintLineAdmin`
- `11544:hasOpenComplaintAdmin` · `11550:renderAdminTierBadgesHtml` · `11578:renderAdminComplaintLinesHtml` · `11594:reportGiftErrorAdmin` · `11601:getUnifiedCustomerRows` · `11661:getFilteredCustomers`
- `11715:renderCustomers` · `12225:renderArchives` · `12248:renderDrawCycleAndWinners` · `12473:renderHistory` · `12515:renderPcSync` · `12728:refreshStateFromServer`
- `12744:stopPcAutoPoll` · `12751:startPcAutoPoll` · `12898:getAllKnownDesigns` · `12962:renderReplaceTargetSelect` · `13000:renderReplaceQueue` · `13076:addFilesToReplaceQueue`
- `13330:subLog` · `13338:selectedSubMain` · `13343:renderSubPics` · `13414:runSubPicJob` · `13436:sendSubPic` · `13449:uploadSubPicFiles`
- `13555:parseCatCodesInput` · `13570:setCatCodesInput` · `13578:renderCatSelectedCodesPreview` · `13609:renderCatPickerGrid` · `13724:getShopLinksState` · `13729:renderShopLinksTable`
- `13797:renderShopKolTable` · `13855:renderShopLinksAdmin` · `13865:renderBulkShopLinkErrors` · `13887:saveShopLinksDelta` · `14126:openCustomerModal`

**API `action` gọi sang Apps Script (48):** `adminAddCustomer`, `adminApplyRecolorHistory`, `adminCheckStorageHealth`, `adminDeleteCustomer`, `adminDeleteRecolorLog`, `adminDeleteSubPic`, `adminGetAll`, `adminLogin`, `adminManageQuickUpload`, `adminProcessSubPics`, `adminPublishEdgeConfig`, `adminPublishQuickUploads`, `adminPullWebStats`, `adminQuickUploadPrint`, `adminQuickUploadToDrive`, `adminReplaceImage`, `adminRestoreOriginalImage`, `adminRotateFile`, `adminRunDraw`, `adminSaveDemoted`, `adminSaveDrawCycle`, `adminSaveFlashSale`, `adminSaveLuckyControl`, `adminSaveMarketing`, `adminSavePinned`, `adminSavePromoLinks`, `adminSaveShopLinks`, `adminSaveStorage`, `adminSaveStudioConfig`, `adminScanDriveProducts`, `adminScanDrivePromos`, `adminSendBirthdayEmails`, `adminSendTestEmail`, `adminToggleDemoteDesign`, `adminTogglePinDesign`, `adminTouchUpdated`, `adminTriggerPcCommand`, `adminUpdateCustomer`, `adminUpdateDesignCategories`, `adminUpdateSiteMeta`, `adminUploadPromoMedia`, `adminUploadSubPic`, `luckyClaimWinnerPrize`, `qlUpsertCustomer`, `qlUseCustomGift`, `surveyClaimGift`, `surveyClaimGiftItem`, `surveyGetAll`

## `src/components/SurveyManagerSection.astro` (8020 dòng, 424.6 KB)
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

## `src/config/site.ts` (1184 dòng, 46.4 KB)
_Cấu hình trung tâm, URL Apps Script / R2 CDN, kiểu dữ liệu & giá trị mặc định_

**Exports (33):**
- `18:SynonymRule` · `23:SeoKeywordTiers` · `29:WebsiteDisplayCopyConfig` · `57:DEFAULT_WEBSITE_COPY` · `91:SiteMarketingConfig` · `127:StorageProviderId`
- `129:DefaultStorageConfig` · `141:DEFAULT_STORAGE_CONFIG` · `154:CLOUDINARY_MIRROR` · `160:ShirtColorOption` · `168:SeoCollectionItem` · `178:DEFAULT_SHIRT_COLORS`
- `191:DEFAULT_SEO_COLLECTIONS` · `227:CustomerEmailTemplateItem` · `235:CustomerEmailTemplatesConfig` · `244:SurveyQuestionItem` · `253:SurveyInternalGiftItem` · `260:SurveyCampaignRecord`
- `292:SurveyConfig` · `351:SURVEY_PRESET_SOURCES` · `360:DEFAULT_SURVEY_CONFIG` · `434:DEFAULT_EMAIL_TEMPLATES` · `491:SITE_CONFIG` · `515:DEFAULT_MARKETING_CONFIG`
- `651:PrintZoneId` · `652:BlankShapeType` · `687:CustomGlbColorMode` · `690:BlankGarmentPreset` · `709:PrintOverrideMeta` · `723:BgRemoveCustomerMode`
- `726:CustomPrintStudioConfig` · `787:DEFAULT_BLANK_GARMENTS` · `1142:DEFAULT_CUSTOM_PRINT_STUDIO_CONFIG`

## `../Cloudflare-CDN/worker-gdrive-cache.js` (416 dòng, 17.0 KB)
_Cloudflare Worker Edge Proxy (/d/, /r2/, /config, /admin/r2-*, /email/send)_

**Mốc khung HTML / Tab / Script:**
- `286: [Route] 3. Route 0: Fast Edge Site Config -> GET /config (~30ms worldwide!)`
- `331: [Route] 5. Route A: Google Drive Image Proxy & Edge Cache -> /d/<fileId>?w=720`
- `383: [Route] 6. Route B: Cloudflare R2 Bucket Direct Serve -> /r2/<key>`

**Hàm JS/TS (4 hàm — `dòng:tênHàm`):**
- `33:corsHeaders` · `43:jsonRes` · `53:isAuthorizedAdmin` · `60:parseSenderField`

