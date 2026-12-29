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

## `src/components/AdminDashboard.astro` (12800 dòng, 712.6 KB)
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
- `4043: [Mục] TAB RULES: BUSINESS RULES & THRESHOLDS (SHEET 20)`
- `4044: [Panel data-adm-panel="rules"]`
- `4048: [Mục] TAB 7: NON-IT OWNER HANDBOOK`
- `4049: [Panel data-adm-panel="guide"]`
- `4233: [Mục] MODAL: SAFE RE-AUTH (PRESERVES ALL UNSAVED FORM DATA!)`
- `4235: id="reauth-modal"`
- `4267: [Mục] MODAL: ADD / EDIT CUSTOMER`
- `4491: <style>`
- `4529: <script>`
- `5065: [Route] LOGIN`
- `5099: [Route] RENDER FUNCTIONS`
- `5136: [Route] MULTI-STYLE SELECTOR ROWS HELPER (UPLOAD NHANH & SỬA PHÂN LOẠI)`
- `5241: [Route] QUICK UPLOAD PANEL (AUTO-ROUTED: MAIN / SUB-PIC / 2D PRINT)`
- `6094: [Route] PINNED TOP DESIGNS PANEL`
- `6128: [Panel data-adm-panel="pinned"]`
- `6465: [Route] 3-PROVIDER STORAGE + STUDIO 3D/AR PANEL`
- `6533: [Route] KHO ẢNH: KIỂM TRA THẬT & BÁO CÁO ĐỎ`
- `7013: [Route] PRINT LIBRARY & 3D BLANK GARMENT STUDIO (utils/admin-print-studio.ts)`
- `7122: [Route] RECOLOR HISTORY, STATS & 1-CLICK RESTORE PANEL`
- `8782: [Route] FLOATING PROMO / KOL LINKS (SHEET 07)`
- `9184: [Route] ANALYTICS, AI COACH & UTM BUILDER`
- `9846: [Panel data-adm-panel="rules"]`
- `10349: [Route] 3-TIER INTERNATIONAL SEO KEYWORD MANAGER`
- `10571: [Route] CUSTOMERS TABLE (FLEXIBLE MULTI-FORMAT SEARCH + MULTI-CAMPAIGN PERKS)`
- `11525: [Route] SAVE HANDLERS & ACTIONS`
- `11865: [Route] WEB REPLACE IMAGE (PRESERVES KEYWORDS & STYLES 100% — MAIN + SUB-PIC + 2D PRINT!)`
- `12274: [Route] SUB-PICTURES ("ảnh phụ")`
- `12511: [Route] BATCH STYLE / CATEGORY EDITOR (WEB + SHEET 09 DROPDOWNS)`
- `12676: [Route] CUSTOMER ADD / EDIT MODAL`

**Hàm JS/TS (145 hàm — `dòng:tênHàm`):**
- `4582:setupAdminDashboard` · `4643:isEn` · `4647:clearPublicSiteCaches` · `4653:saveAdminStateCache` · `4662:getValidEdgeWorkerUrl` · `4671:buildCompactEdgePayload`
- `4744:checkEdgeConfigHealth` · `4770:publishEdgeConfig` · `4848:showBanner` · `4865:toast` · `4873:esc` · `4881:normalizeCode`
- `4893:promptSafeReauth` · `4960:apiPost` · `4995:showUnlocked` · `5017:handleLogout` · `5033:switchTab` · `5100:renderAll`
- `5137:getStyleOptionsHtml` · `5144:getSelectedStylesFromContainer` · `5162:syncStylePreviewPills` · `5179:renumberStyleRows` · `5188:addStyleSelectRow` · `5220:initStyleRowsContainer`
- `5262:extractStemSimple` · `5266:extractExplicitCodeFromName` · `5282:sanitizeCleanCodeFromFilename` · `5296:classifyWebUploadFile` · `5353:detectCategoryFromRelPath` · `5368:buildExistingDuplicateSets`
- `5412:revalidateQuickQueue` · `5493:showDuplicateAlertBanner` · `5507:compressImageToWebpBase64` · `5562:renderQuickQueue` · `5663:addFilesToQuickQueue` · `5707:renderQuickUploadsPanel`
- `6098:printPicture` · `6109:getPinPageItems` · `6119:renderPinPageCounts` · `6127:renderPinPage` · `6145:showPinPage` · `6156:renderPinnedCards`
- `6213:renderDemotedSection` · `6336:renderPinnedPanel` · `6351:showAddedPins` · `6358:addCodesToDemoted` · `6411:addCodesToPinned` · `6466:appendColorRow`
- `6482:appendSeoCollectionRow` · `6505:checkStorageDomainWarnings` · `6546:storeStatus` · `6550:testStores` · `6578:askSheetToCheckStores` · `6605:mirrorNewPictures`
- `6615:refreshStorageReport` · `6641:storeVerdict` · `6651:renderStorageReport` · `6772:renderStorageAndStudioPanel` · `7044:profileOfOrder` · `7125:getEffectiveRecolorItems`
- `7155:computeLocalRecolorStats` · `7191:syncAdminLocalOverrideHint` · `7202:resolveDesignDetailHref` · `7220:renderRecolorHistoryPanel` · `7473:renderOverview` · `7533:renderSurveyAdminTab`
- `7624:renderInlineImagePills` · `7647:flushActiveEmailInputsToState` · `7665:renderEmailSummaryTable` · `7685:loadEmailTabIntoInputs` · `7716:renderModalImageThumbs` · `7755:renderEmailLivePreview`
- `7996:loadEmailTabIntoModal` · `8028:syncModalInputsToStateAndPreview` · `8059:openEmailPreviewModal` · `8071:closeEmailPreviewModal` · `8090:buildCatalogImageUrlForEmail` · `8098:renderEmailCatalogPicker`
- `8178:sendEmailTestRequest` · `8355:announceBirthdayAuto` · `8396:updateWinWarning` · `8437:renderLuckyForm` · `8565:updateBannerPreview` · `8574:updateHotKwPreview`
- `8584:appendSynonymRow` · `8599:renderMarketingForm` · `8701:readWebCopyKeep` · `8709:keepWebCopyText` · `8717:setupWebCopyHideButtons` · `8747:refreshWebCopyHideButton`
- `8761:updateFlashSalePreview` · `8783:normalizePromoTargetUrl` · `8792:normalizePromoMediaUrl` · `8804:collectPromoRowsFromDom` · `8828:promoBadgeClass` · `8838:renderPromoLivePreview`
- `8901:encodePromoFileForUpload` · `8954:uploadPromoMediaFile` · `8976:updatePromoCardStatusAndThumb` · `9011:appendPromoCard` · `9157:renderPromoLinks` · `9192:safeStatsInt`
- `9197:formatIsoToVnShort` · `9206:formatStatsPct` · `9214:readAdminBizRuleNumber` · `9227:renderRangeAnalyticsSection` · `9851:renderAnalyticsAndHealth` · `10190:updateUtmPreview`
- `10352:dedupeSeoTiers` · `10373:renderSeoTierManager` · `10572:normVnAdmin` · `10582:normPhoneAdmin` · `10588:buildAdminProfileMap` · `10602:lookupAdminProfile`
- `10610:isPastVnDateAdmin` · `10622:resolveAdminCampGifts` · `10640:adminSurveyRowRef` · `10655:applySurveyDeltaAdmin` · `10672:reloadSurveyForAdmin` · `10680:reportGiftErrorAdmin`
- `10687:getUnifiedCustomerRows` · `10747:getFilteredCustomers` · `10794:renderCustomers` · `11220:renderArchives` · `11243:renderDrawCycleAndWinners` · `11468:renderHistory`
- `11510:renderPcSync` · `11712:refreshStateFromServer` · `11728:stopPcAutoPoll` · `11735:startPcAutoPoll` · `11882:getAllKnownDesigns` · `11919:renderReplaceTargetSelect`
- `11957:renderReplaceQueue` · `12033:addFilesToReplaceQueue` · `12287:subLog` · `12295:selectedSubMain` · `12300:renderSubPics` · `12371:runSubPicJob`
- `12393:sendSubPic` · `12406:uploadSubPicFiles` · `12512:parseCatCodesInput` · `12527:setCatCodesInput` · `12535:renderCatSelectedCodesPreview` · `12566:renderCatPickerGrid`
- `12684:openCustomerModal`

**API `action` gọi sang Apps Script (46):** `adminAddCustomer`, `adminApplyRecolorHistory`, `adminCheckStorageHealth`, `adminDeleteCustomer`, `adminDeleteRecolorLog`, `adminDeleteSubPic`, `adminGetAll`, `adminLogin`, `adminManageQuickUpload`, `adminProcessSubPics`, `adminPublishEdgeConfig`, `adminPublishQuickUploads`, `adminPullWebStats`, `adminQuickUploadPrint`, `adminQuickUploadToDrive`, `adminReplaceImage`, `adminRestoreOriginalImage`, `adminRotateFile`, `adminRunDraw`, `adminSaveDemoted`, `adminSaveDrawCycle`, `adminSaveFlashSale`, `adminSaveLuckyControl`, `adminSaveMarketing`, `adminSavePinned`, `adminSavePromoLinks`, `adminSaveStorage`, `adminSaveStudioConfig`, `adminScanDriveProducts`, `adminScanDrivePromos`, `adminSendBirthdayEmails`, `adminSendTestEmail`, `adminToggleDemoteDesign`, `adminTogglePinDesign`, `adminTouchUpdated`, `adminTriggerPcCommand`, `adminUpdateCustomer`, `adminUpdateDesignCategories`, `adminUpdateSiteMeta`, `adminUploadPromoMedia`, `adminUploadSubPic`, `luckyClaimWinnerPrize`, `qlUseCustomGift`, `surveyClaimGift`, `surveyClaimGiftItem`, `surveyGetAll`

## `src/components/SurveyManagerSection.astro` (7874 dòng, 416.3 KB)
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
- `1763: [Subtab data-svm-panel="config"]`
- `3082: [Route] SINH NHẬT KHÁCH`
- `4421: [Route] DYNAMIC QUESTIONS EDITOR`
- `5569: [Route] PHASE 4: ALWAYS-OPEN INLINE COUNTER CRM ENTRY, MULTI-USE MANUAL GIFTS & SILENT AUTO-SAVE`
- `6775: [Route] KHÁCH LƯU TẠM: cất khách đang nhập dở, phục vụ khách khác, quay lại nhập tiếp`

**Hàm JS/TS (156 hàm — `dòng:tênHàm`):**
- `1590:setupSurveyManagerSection` · `1673:isMgmtModalOpen` · `1677:isCrmSectionVisible` · `1684:openManagementModal` · `1700:activeMgmtPanel` · `1704:renderMgmtHeader`
- `1711:renderMgmtPanel` · `1719:flushMgmtViews` · `1726:refreshMgmtViews` · `1739:ensureConfigFormReady` · `1744:dropWorkspaceStamp` · `1748:closeManagementModal`
- `1816:toast` · `1822:esc` · `1830:normSearch` · `1840:getAuth` · `1850:canEditSurvey` · `1856:callApi`
- `1872:reportClaimError` · `1878:switchSubtab` · `1916:getSiteBase` · `1920:normalizePhoneDigits` · `1926:formatPhoneHighlight` · `1942:buildSocialHref`
- `1950:matchesFlexibleQuery` · `2005:buildProfileLookupMap` · `2019:findProfileForItem` · `2026:getFilteredResponses` · `2067:getFilteredProfiles` · `2144:renderCampaignSelectorAndHistory`
- `2375:buildGiftStatsByCampaign` · `2405:renderCampaignGiftStatsHtml` · `2429:renderDataWarnings` · `2441:renderKpis` · `2514:populateSourceFilterOptions` · `2531:renderLuckyDrawAlertHtml`
- `2601:bindLuckyWinnerButtons` · `2632:formatVnd` · `2638:splitOfferAndCriteria` · `2660:resolveCampaignGiftsClient` · `2706:isPastVnDate` · `2712:surveyRowPayload`
- `2729:renderGiftRowsHtml` · `2826:bindGiftButtons` · `2876:setWholeCampaignClaim` · `2905:resolveCustomGiftClient` · `2922:computeProfileBenefitSummary` · `3009:customGiftRef`
- `3020:claimEverythingForProfile` · `3085:profileKey` · `3090:findBirthdayGift` · `3095:birthdayGiftText` · `3105:giveBirthdayGift` · `3147:openBirthdayProfile`
- `3163:toBirthdayAlertItem` · `3181:announceSearchBirthdays` · `3187:syncCrmBirthday` · `3214:splitCustomerNotes` · `3218:createProfileCardElement` · `3657:applyResultsCollapse`
- `3680:collapseSearchResults` · `3685:cancelAutoOpen` · `3690:clearCustomerSearch` · `3697:queueAutoOpen` · `3713:createSearchHitRow` · `3737:renderQlCounterResults`
- `3833:renderList` · `4051:firstSourceOf` · `4058:renderBirthdayReport` · `4232:renderReports` · `4324:getCurrentCustomQrContext` · `4333:updateCustomQrPreview`
- `4351:renderPresetLinks` · `4422:flushQuestionsFromDom` · `4449:renderQuestionsEditor` · `4569:updateInternalGiftsSummary` · `4581:flushInternalGiftsFromDom` · `4598:renderInternalGiftsEditor`
- `4717:renderConfigFormFromObject` · `4862:updateOfferPreviewPill` · `4887:refreshLockedVoucherText` · `4903:updateScheduleAndVoucherPreviews` · `5048:renderSurveyEmailImagePills` · `5160:collectConfigPayload`
- `5247:setWorkspace` · `5262:refreshFromServer` · `5752:makeOrderDraftId` · `5756:makeCustomGiftId` · `5760:formatNowHms` · `5766:applyWorkspaceDelta`
- `5794:syncCrmGiftUsageFromWorkspace` · `5812:syncCrmNotesFromWorkspace` · `5824:readCrmContact` · `5833:normContact` · `5839:contactBaseAfterSave` · `5849:syncCrmContactFromWorkspace`
- `5872:confirmContactOwner` · `5887:isRetypingContact` · `5898:setCrmSavePill` · `5920:getFilledCrmOrderItems` · `5927:setCrmPayMode` · `5954:renderCrmPaidSummary`
- `5988:onCrmDepositTyped` · `5996:readCrmPayModeFromForm` · `6005:updateCrmEmailHint` · `6032:renderCrmOrderItemsEditor` · `6113:updateCrmPurchasePreview` · `6160:syncMonthFromDobInput`
- `6173:renderCrmPurchaseHistory` · `6225:renderCrmCampaignCheckboxes` · `6277:renderCrmCustomGiftsEditor` · `6406:checkLiveExistingCustomerMatch` · `6436:collectCrmPayload` · `6483:saveCrmLocalDraft`
- `6498:clearCrmLocalDraft` · `6504:canSyncCrmToCloud` · `6526:onCrmFieldChanged` · `6556:triggerCrmSaveNow` · `6740:askStaffWhenIdle` · `6752:runQueuedCrmSaves`
- `6766:recomputeCrmBaseTotals` · `6790:readHeld` · `6799:writeHeld` · `6810:addHeld` · `6814:payloadHasContent` · `6820:snapshotCurrentCustomer`
- `6833:leaveCurrentCustomer` · `6848:linkSavedIds` · `6871:flushHeldCustomers` · `6912:renderHeldCustomers` · `6958:resumeHeldCustomer` · `6971:restoreCustomerToForm`
- `7035:renderCrmOverview` · `7057:refreshCrmFormViews` · `7070:applyCrmFormHeader` · `7103:formHasOrder` · `7109:loadOrderIntoForm` · `7147:syncOrderStatus`
- `7162:forgetOrder` · `7170:ensureCrmSaved` · `7181:switchOrderSameCustomer` · `7201:scrollToCrm` · `7222:openCustomerForWork` · `7235:openBlankCrmForm`
- `7244:closeCurrentCustomer` · `7252:holdCurrentCustomer` · `7268:setCrmNoteStatus` · `7276:isCrmNoteSaved` · `7281:saveNoteNow` · `7304:commitPendingNote`
- `7318:stashRecoverableDraft` · `7326:readLocalDraft` · `7346:resetCrmFormState` · `7476:openCrmModal` · `7504:closeCrmModal` · `7509:jumpToCustomerSearch`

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

