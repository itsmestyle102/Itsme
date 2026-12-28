# ITSME DTG Studio — FRONTEND & EDGE EXACT LINE MAP (`FRONTEND-MAP.md`)

> **Tự động sinh bởi `node ../Upload-Tools/update-code-maps.mjs`** — Chỉ số dòng chính xác 100% cho 4 file `.astro` lớn (>100 KB), `site.ts` và Cloudflare Worker.
> **Cách đọc tiết kiệm token nhất:** Tra bảng mục lục & danh sách `dòng:tênHàm` bên dưới (hoặc `Grep` tên hàm ngay trong file này) → sau đó chỉ `Read` đúng `offset` + `limit <= 350` trên file lớn. Xem thêm `CODE-MAP.md` (danh sách toàn bộ file nhỏ <100 KB) và `../Google-Apps-Script/GAS_MAP.md` (dòng `1–185` cho toàn cảnh 14 file `.gs` & 17 Google Sheets).

## `src/layouts/Layout.astro` (2628 dòng, 120.9 KB)
_Khung trang chung, SEO/GTM, Header/Footer, Promo Toast, Wishlist & Tracking sớm_

**Mốc khung HTML / Tab / Script:**
- `167: <script is:inline async src="https://www.googletagmanager.com/gtm.js?id=GTM-5QNN3HFS"></script>`
- `168: <script is:inline>`
- `228: <script is:inline>`
- `383: <style is:inline>`
- `387: <style is:global>`
- `609: id="itsme-announcement-bar"`
- `642: <header class="sticky top-0 z-30 border-b border-rule/80 bg-paper/88 backdrop-blur-md">`
- `746: <footer`
- `747: id="itsme-site-footer"`
- `1011: id="itsme-promo-toast"`
- `1063: id="itsme-trust-ticker"`
- `1127: <script define:vars={{ webhookForTrack: SITE_CONFIG.googleSheetWebhookUrl }}>`
- `1198: <script>`

**Hàm JS/TS (29 hàm — `dòng:tênHàm`):**
- `170:gtag` · `1132:getUtmSource` · `1257:getCatalogLookup` · `1305:normalizeCodeSimple` · `1309:getAdminHeartSession` · `1319:getLivePinnedList`
- `1334:getLiveDemotedList` · `1349:updateLocalDemotedCache` · `1372:flushAdminDemotedBatch` · `1425:commitAdminDemotedList` · `1436:getLivePinnedSet` · `1440:setPinSyncBanner`
- `1447:updateLocalPinnedCache` · `1465:flushAdminPinnedBatch` · `1530:commitAdminPinnedList` · `1545:updateAdminCdnPill` · `1586:syncFloatingBottomLeftStack` · `1622:renderPromoToastVisibility`
- `1637:renderTrustTicker` · `1686:startTrustTickerLoop` · `1701:getWishlist` · `1710:saveWishlist` · `1714:showToast` · `1727:updateLangPills`
- `1736:applyLang` · `1744:syncWishlistUI` · `1929:applyMarketingToLayout` · `2135:bindCardButtons` · `2248:setupLayoutControls`

**API `action` gọi sang Apps Script (4):** `adminLogin`, `adminSaveDemoted`, `adminSavePinned`, `trackEvent`

## `src/components/AdminDashboard.astro` (11904 dòng, 666.4 KB)
_Bảng điều khiển /admin & /admin1 (dùng chung 100%)_

**Mốc khung HTML / Tab / Script:**
- `88: [Mục] 1. PASSWORD LOCK SCREEN`
- `90: id="admin-login-screen"`
- `224: [Mục] 2. UNLOCKED ADMIN DASHBOARD`
- `477: [Mục] TAB 1: OVERVIEW`
- `478: [Panel data-adm-panel="overview"]`
- `697: [Mục] TAB 1A: OPENING CAMPAIGN SURVEY 230K & 1-TAP COUNTER CHECK-IN`
- `698: [Panel data-adm-panel="survey"]`
- `702: [Mục] TAB 1B: PINNED TOP DESIGNS & ADMIN HEART (SHEET 05 B32:B33)`
- `703: [Panel data-adm-panel="pinned"]`
- `836: [Mục] SECTION 2: SILENT DEMOTE TO BOTTOM GROUP (NO STARS / NO BADGES ON PUBLIC WEBSITE!)`
- `932: [Mục] TAB 1C: 3-PROVIDER STORAGE SWITCH + STUDIO 3D/AR & COLORS (SHEET 05 & 09)`
- `933: [Panel data-adm-panel="storage3d"]`
- `1362: [Mục] TAB 1D: QUICK UPLOAD (AUTO-ROUTES MAIN + SUB-PIC + 2D PRINT!)`
- `1363: [Panel data-adm-panel="quickupload"]`
- `1405: [Mục] Step 1: Select Files / Folder & Default Category`
- `1591: [Mục] TAB 2: LUCKY DRAW CONTROL (SHEET 02)`
- `1592: [Panel data-adm-panel="lucky"] (#adm-lucky-form)`
- `2239: [Mục] TAB 3: MARKETING, SEO & SYNONYMS (SHEET 03)`
- `2240: [Panel data-adm-panel="marketing"] (#adm-marketing-form)`
- `2741: [Mục] TAB 3B: FLOATING AFFILIATE / KOL / SHOPEE / TIKTOK (SHEET 07)`
- `2742: [Panel data-adm-panel="promos"]`
- `2848: [Mục] TAB 3C: SMART ANALYTICS, AI MARKETING COACH & UTM BUILDER (SHEET 08)`
- `2849: [Panel data-adm-panel="insights"]`
- `3160: [Mục] TAB 4: CUSTOMERS & ARCHIVES (SHEET 01, 06, 11, 12, 15, 16)`
- `3161: [Panel data-adm-panel="customers"]`
- `3279: [Mục] TAB 5: DRAW HISTORY, 1-YEAR CYCLE & WINNERS CLAIM LIST (SHEET 04)`
- `3280: [Panel data-adm-panel="history"]`
- `3424: [Mục] TAB 6: CHANGE-PIC, WEB REPLACE IMAGE & BATCH STYLE EDITOR`
- `3425: [Panel data-adm-panel="pcsync"]`
- `3897: [Mục] TAB 7: NON-IT OWNER HANDBOOK`
- `3898: [Panel data-adm-panel="guide"]`
- `4082: [Mục] MODAL: SAFE RE-AUTH (PRESERVES ALL UNSAVED FORM DATA!)`
- `4084: id="reauth-modal"`
- `4116: [Mục] MODAL: ADD / EDIT CUSTOMER`
- `4340: <style>`
- `4378: <script>`
- `4903: [Route] LOGIN`
- `4937: [Route] RENDER FUNCTIONS`
- `4973: [Route] MULTI-STYLE SELECTOR ROWS HELPER (UPLOAD NHANH & SỬA PHÂN LOẠI)`
- `5078: [Route] QUICK UPLOAD PANEL (AUTO-ROUTED: MAIN / SUB-PIC / 2D PRINT)`
- `5931: [Route] PINNED TOP DESIGNS PANEL`
- `5965: [Panel data-adm-panel="pinned"]`
- `6302: [Route] 3-PROVIDER STORAGE + STUDIO 3D/AR PANEL`
- `6370: [Route] KHO ẢNH: KIỂM TRA THẬT & BÁO CÁO ĐỎ`
- `6850: [Route] PRINT LIBRARY & 3D BLANK GARMENT STUDIO (utils/admin-print-studio.ts)`
- `6942: [Route] RECOLOR HISTORY, STATS & 1-CLICK RESTORE PANEL`
- `8588: [Route] FLOATING PROMO / KOL LINKS (SHEET 07)`
- `8990: [Route] ANALYTICS, AI COACH & UTM BUILDER`
- `9453: [Route] 3-TIER INTERNATIONAL SEO KEYWORD MANAGER`
- `9675: [Route] CUSTOMERS TABLE (FLEXIBLE MULTI-FORMAT SEARCH + MULTI-CAMPAIGN PERKS)`
- `10629: [Route] SAVE HANDLERS & ACTIONS`
- `10969: [Route] WEB REPLACE IMAGE (PRESERVES KEYWORDS & STYLES 100% — MAIN + SUB-PIC + 2D PRINT!)`
- `11378: [Route] SUB-PICTURES ("ảnh phụ")`
- `11615: [Route] BATCH STYLE / CATEGORY EDITOR (WEB + SHEET 09 DROPDOWNS)`
- `11780: [Route] CUSTOMER ADD / EDIT MODAL`

**Hàm JS/TS (140 hàm — `dòng:tênHàm`):**
- `4429:setupAdminDashboard` · `4487:isEn` · `4491:clearPublicSiteCaches` · `4497:saveAdminStateCache` · `4506:getValidEdgeWorkerUrl` · `4515:buildCompactEdgePayload`
- `4582:checkEdgeConfigHealth` · `4608:publishEdgeConfig` · `4686:showBanner` · `4703:toast` · `4711:esc` · `4719:normalizeCode`
- `4731:promptSafeReauth` · `4798:apiPost` · `4833:showUnlocked` · `4855:handleLogout` · `4871:switchTab` · `4938:renderAll`
- `4974:getStyleOptionsHtml` · `4981:getSelectedStylesFromContainer` · `4999:syncStylePreviewPills` · `5016:renumberStyleRows` · `5025:addStyleSelectRow` · `5057:initStyleRowsContainer`
- `5099:extractStemSimple` · `5103:extractExplicitCodeFromName` · `5119:sanitizeCleanCodeFromFilename` · `5133:classifyWebUploadFile` · `5190:detectCategoryFromRelPath` · `5205:buildExistingDuplicateSets`
- `5249:revalidateQuickQueue` · `5330:showDuplicateAlertBanner` · `5344:compressImageToWebpBase64` · `5399:renderQuickQueue` · `5500:addFilesToQuickQueue` · `5544:renderQuickUploadsPanel`
- `5935:printPicture` · `5946:getPinPageItems` · `5956:renderPinPageCounts` · `5964:renderPinPage` · `5982:showPinPage` · `5993:renderPinnedCards`
- `6050:renderDemotedSection` · `6173:renderPinnedPanel` · `6188:showAddedPins` · `6195:addCodesToDemoted` · `6248:addCodesToPinned` · `6303:appendColorRow`
- `6319:appendSeoCollectionRow` · `6342:checkStorageDomainWarnings` · `6383:storeStatus` · `6387:testStores` · `6415:askSheetToCheckStores` · `6442:mirrorNewPictures`
- `6452:refreshStorageReport` · `6478:storeVerdict` · `6488:renderStorageReport` · `6609:renderStorageAndStudioPanel` · `6881:profileOfOrder` · `6945:getEffectiveRecolorItems`
- `6975:computeLocalRecolorStats` · `7011:syncAdminLocalOverrideHint` · `7022:resolveDesignDetailHref` · `7040:renderRecolorHistoryPanel` · `7293:renderOverview` · `7353:renderSurveyAdminTab`
- `7444:renderInlineImagePills` · `7467:flushActiveEmailInputsToState` · `7485:renderEmailSummaryTable` · `7505:loadEmailTabIntoInputs` · `7536:renderModalImageThumbs` · `7575:renderEmailLivePreview`
- `7816:loadEmailTabIntoModal` · `7848:syncModalInputsToStateAndPreview` · `7879:openEmailPreviewModal` · `7891:closeEmailPreviewModal` · `7910:buildCatalogImageUrlForEmail` · `7918:renderEmailCatalogPicker`
- `7998:sendEmailTestRequest` · `8175:announceBirthdayAuto` · `8216:updateWinWarning` · `8257:renderLuckyForm` · `8371:updateBannerPreview` · `8380:updateHotKwPreview`
- `8390:appendSynonymRow` · `8405:renderMarketingForm` · `8507:readWebCopyKeep` · `8515:keepWebCopyText` · `8523:setupWebCopyHideButtons` · `8553:refreshWebCopyHideButton`
- `8567:updateFlashSalePreview` · `8589:normalizePromoTargetUrl` · `8598:normalizePromoMediaUrl` · `8610:collectPromoRowsFromDom` · `8634:promoBadgeClass` · `8644:renderPromoLivePreview`
- `8707:encodePromoFileForUpload` · `8760:uploadPromoMediaFile` · `8782:updatePromoCardStatusAndThumb` · `8817:appendPromoCard` · `8963:renderPromoLinks` · `8991:renderAnalyticsAndHealth`
- `9326:updateUtmPreview` · `9456:dedupeSeoTiers` · `9477:renderSeoTierManager` · `9676:normVnAdmin` · `9686:normPhoneAdmin` · `9692:buildAdminProfileMap`
- `9706:lookupAdminProfile` · `9714:isPastVnDateAdmin` · `9726:resolveAdminCampGifts` · `9744:adminSurveyRowRef` · `9759:applySurveyDeltaAdmin` · `9776:reloadSurveyForAdmin`
- `9784:reportGiftErrorAdmin` · `9791:getUnifiedCustomerRows` · `9851:getFilteredCustomers` · `9898:renderCustomers` · `10324:renderArchives` · `10347:renderDrawCycleAndWinners`
- `10572:renderHistory` · `10614:renderPcSync` · `10816:refreshStateFromServer` · `10832:stopPcAutoPoll` · `10839:startPcAutoPoll` · `10986:getAllKnownDesigns`
- `11023:renderReplaceTargetSelect` · `11061:renderReplaceQueue` · `11137:addFilesToReplaceQueue` · `11391:subLog` · `11399:selectedSubMain` · `11404:renderSubPics`
- `11475:runSubPicJob` · `11497:sendSubPic` · `11510:uploadSubPicFiles` · `11616:parseCatCodesInput` · `11631:setCatCodesInput` · `11639:renderCatSelectedCodesPreview`
- `11670:renderCatPickerGrid` · `11788:openCustomerModal`

**API `action` gọi sang Apps Script (45):** `adminAddCustomer`, `adminApplyRecolorHistory`, `adminCheckStorageHealth`, `adminDeleteCustomer`, `adminDeleteRecolorLog`, `adminDeleteSubPic`, `adminGetAll`, `adminLogin`, `adminManageQuickUpload`, `adminProcessSubPics`, `adminPublishEdgeConfig`, `adminPublishQuickUploads`, `adminQuickUploadPrint`, `adminQuickUploadToDrive`, `adminReplaceImage`, `adminRestoreOriginalImage`, `adminRotateFile`, `adminRunDraw`, `adminSaveDemoted`, `adminSaveDrawCycle`, `adminSaveFlashSale`, `adminSaveLuckyControl`, `adminSaveMarketing`, `adminSavePinned`, `adminSavePromoLinks`, `adminSaveStorage`, `adminSaveStudioConfig`, `adminScanDriveProducts`, `adminScanDrivePromos`, `adminSendBirthdayEmails`, `adminSendTestEmail`, `adminToggleDemoteDesign`, `adminTogglePinDesign`, `adminTouchUpdated`, `adminTriggerPcCommand`, `adminUpdateCustomer`, `adminUpdateDesignCategories`, `adminUpdateSiteMeta`, `adminUploadPromoMedia`, `adminUploadSubPic`, `luckyClaimWinnerPrize`, `qlUseCustomGift`, `surveyClaimGift`, `surveyClaimGiftItem`, `surveyGetAll`

## `src/components/SurveyManagerSection.astro` (7872 dòng, 416.2 KB)
_Quầy /ql & Khung quản trị Khảo sát 230K / Thẻ khách / Check-in quà_

**Mốc khung HTML / Tab / Script:**
- `30: [Mục] /ql DEFAULT COUNTER PRIVACY-FIRST WORKSPACE`
- `35: [Mục] MANAGEMENT & STATS WORKSPACE (Inline on /admin; True Full-Screen Window on /ql!)`
- `315: [Mục] SUBTAB 1: CAMPAIGN RESPONSES & FILTERS`
- `316: [Subtab data-svm-panel="checkin"]`
- `465: [Mục] SUBTAB 2: CAMPAIGN & QUESTIONS EDITOR (2-WAY SYNC)`
- `466: [Subtab data-svm-panel="config"]`
- `1174: [Mục] SUBTAB 3: CAMPAIGN HISTORY TABLE (Point 1 & Point 3!)`
- `1175: [Subtab data-svm-panel="campaigns"]`
- `1207: [Mục] SUBTAB 4: TRACKING SOURCE & BIRTHDAY ANALYTICS`
- `1208: [Subtab data-svm-panel="report"]`
- `1329: [Mục] SUBTAB 5: READY-TO-USE LINKS & LIVE QR GENERATOR`
- `1330: [Subtab data-svm-panel="links"]`
- `1455: <style is:global>`
- `1564: <script>`
- `1761: [Subtab data-svm-panel="config"]`
- `3080: [Route] SINH NHẬT KHÁCH`
- `4419: [Route] DYNAMIC QUESTIONS EDITOR`
- `5567: [Route] PHASE 4: ALWAYS-OPEN INLINE COUNTER CRM ENTRY, MULTI-USE MANUAL GIFTS & SILENT AUTO-SAVE`
- `6773: [Route] KHÁCH LƯU TẠM: cất khách đang nhập dở, phục vụ khách khác, quay lại nhập tiếp`

**Hàm JS/TS (156 hàm — `dòng:tênHàm`):**
- `1588:setupSurveyManagerSection` · `1671:isMgmtModalOpen` · `1675:isCrmSectionVisible` · `1682:openManagementModal` · `1698:activeMgmtPanel` · `1702:renderMgmtHeader`
- `1709:renderMgmtPanel` · `1717:flushMgmtViews` · `1724:refreshMgmtViews` · `1737:ensureConfigFormReady` · `1742:dropWorkspaceStamp` · `1746:closeManagementModal`
- `1814:toast` · `1820:esc` · `1828:normSearch` · `1838:getAuth` · `1848:canEditSurvey` · `1854:callApi`
- `1870:reportClaimError` · `1876:switchSubtab` · `1914:getSiteBase` · `1918:normalizePhoneDigits` · `1924:formatPhoneHighlight` · `1940:buildSocialHref`
- `1948:matchesFlexibleQuery` · `2003:buildProfileLookupMap` · `2017:findProfileForItem` · `2024:getFilteredResponses` · `2065:getFilteredProfiles` · `2142:renderCampaignSelectorAndHistory`
- `2373:buildGiftStatsByCampaign` · `2403:renderCampaignGiftStatsHtml` · `2427:renderDataWarnings` · `2439:renderKpis` · `2512:populateSourceFilterOptions` · `2529:renderLuckyDrawAlertHtml`
- `2599:bindLuckyWinnerButtons` · `2630:formatVnd` · `2636:splitOfferAndCriteria` · `2658:resolveCampaignGiftsClient` · `2704:isPastVnDate` · `2710:surveyRowPayload`
- `2727:renderGiftRowsHtml` · `2824:bindGiftButtons` · `2874:setWholeCampaignClaim` · `2903:resolveCustomGiftClient` · `2920:computeProfileBenefitSummary` · `3007:customGiftRef`
- `3018:claimEverythingForProfile` · `3083:profileKey` · `3088:findBirthdayGift` · `3093:birthdayGiftText` · `3103:giveBirthdayGift` · `3145:openBirthdayProfile`
- `3161:toBirthdayAlertItem` · `3179:announceSearchBirthdays` · `3185:syncCrmBirthday` · `3212:splitCustomerNotes` · `3216:createProfileCardElement` · `3655:applyResultsCollapse`
- `3678:collapseSearchResults` · `3683:cancelAutoOpen` · `3688:clearCustomerSearch` · `3695:queueAutoOpen` · `3711:createSearchHitRow` · `3735:renderQlCounterResults`
- `3831:renderList` · `4049:firstSourceOf` · `4056:renderBirthdayReport` · `4230:renderReports` · `4322:getCurrentCustomQrContext` · `4331:updateCustomQrPreview`
- `4349:renderPresetLinks` · `4420:flushQuestionsFromDom` · `4447:renderQuestionsEditor` · `4567:updateInternalGiftsSummary` · `4579:flushInternalGiftsFromDom` · `4596:renderInternalGiftsEditor`
- `4715:renderConfigFormFromObject` · `4860:updateOfferPreviewPill` · `4885:refreshLockedVoucherText` · `4901:updateScheduleAndVoucherPreviews` · `5046:renderSurveyEmailImagePills` · `5158:collectConfigPayload`
- `5245:setWorkspace` · `5260:refreshFromServer` · `5750:makeOrderDraftId` · `5754:makeCustomGiftId` · `5758:formatNowHms` · `5764:applyWorkspaceDelta`
- `5792:syncCrmGiftUsageFromWorkspace` · `5810:syncCrmNotesFromWorkspace` · `5822:readCrmContact` · `5831:normContact` · `5837:contactBaseAfterSave` · `5847:syncCrmContactFromWorkspace`
- `5870:confirmContactOwner` · `5885:isRetypingContact` · `5896:setCrmSavePill` · `5918:getFilledCrmOrderItems` · `5925:setCrmPayMode` · `5952:renderCrmPaidSummary`
- `5986:onCrmDepositTyped` · `5994:readCrmPayModeFromForm` · `6003:updateCrmEmailHint` · `6030:renderCrmOrderItemsEditor` · `6111:updateCrmPurchasePreview` · `6158:syncMonthFromDobInput`
- `6171:renderCrmPurchaseHistory` · `6223:renderCrmCampaignCheckboxes` · `6275:renderCrmCustomGiftsEditor` · `6404:checkLiveExistingCustomerMatch` · `6434:collectCrmPayload` · `6481:saveCrmLocalDraft`
- `6496:clearCrmLocalDraft` · `6502:canSyncCrmToCloud` · `6524:onCrmFieldChanged` · `6554:triggerCrmSaveNow` · `6738:askStaffWhenIdle` · `6750:runQueuedCrmSaves`
- `6764:recomputeCrmBaseTotals` · `6788:readHeld` · `6797:writeHeld` · `6808:addHeld` · `6812:payloadHasContent` · `6818:snapshotCurrentCustomer`
- `6831:leaveCurrentCustomer` · `6846:linkSavedIds` · `6869:flushHeldCustomers` · `6910:renderHeldCustomers` · `6956:resumeHeldCustomer` · `6969:restoreCustomerToForm`
- `7033:renderCrmOverview` · `7055:refreshCrmFormViews` · `7068:applyCrmFormHeader` · `7101:formHasOrder` · `7107:loadOrderIntoForm` · `7145:syncOrderStatus`
- `7160:forgetOrder` · `7168:ensureCrmSaved` · `7179:switchOrderSameCustomer` · `7199:scrollToCrm` · `7220:openCustomerForWork` · `7233:openBlankCrmForm`
- `7242:closeCurrentCustomer` · `7250:holdCurrentCustomer` · `7266:setCrmNoteStatus` · `7274:isCrmNoteSaved` · `7279:saveNoteNow` · `7302:commitPendingNote`
- `7316:stashRecoverableDraft` · `7324:readLocalDraft` · `7344:resetCrmFormState` · `7474:openCrmModal` · `7502:closeCrmModal` · `7507:jumpToCustomerSearch`

## `src/components/ShirtInteractiveStudio.astro` (2717 dòng, 120.7 KB)
_Studio đổi màu vải 2D, Bút chỉnh tay, Lưu màu Admin, 3D Catwalk & Camera AR_

**Mốc khung HTML / Tab / Script:**
- `156: [Mục] CUSTOMER & ADMIN: FULL 3-BRUSH RETOUCH & BLUR STUDIO (100% IDENTICAL!)`
- `250: [Mục] ADMIN-ONLY: PERMANENT SHIRT RECOLOR SAVE/RESTORE BAR`
- `350: [Mục] FULL 3D CATWALK + LIVE CAMERA AR MODAL`
- `359: [Mục] Modal Header`
- `403: [Mục] Modal Stage Body`
- `548: <style>`
- `624: <script>`
- `1280: [Route] ADMIN INTERACTIVE BRUSH & BLUR STUDIO`
- `1536: [Route] ADMIN PERMANENT RECOLOR & RESTORE HANDLERS`
- `1652: [Route] PRINT SWAP BOX (DetailPrintSwapDock.astro)`
- `1940: [Route] 3D CATWALK RUNWAY (THREE.JS LAZY LOADED!)`
- `2422: [Route] LIVE CAMERA AR TRY-ON (MEDIAPIPE POSE)`

**Hàm JS/TS (44 hàm — `dòng:tênHàm`):**
- `657:setupShirtInteractiveStudio` · `744:normalizeHexColor` · `755:getAdminToken` · `763:hasPermanentOverride` · `770:resolveTrueOriginalUrl` · `780:syncBrushUIState`
- `812:syncAdminBarUI` · `833:isEn` · `836:toast` · `842:getCurrentImgUrl` · `846:invalidateSourceCache` · `859:buildStorageWithoutOverride`
- `871:ensureSourceCanvas` · `919:tryStudioOverlayComposite` · `952:getFabricMask` · `963:applyShirtColor` · `969:announceShirt` · `977:paintShirtColor`
- `1073:rerenderLiveBrushPreview` · `1123:syncSwatchHighlights` · `1131:renderSwatches` · `1165:downloadCanvasWithWatermark` · `1281:ensureBrushCursor` · `1294:updateStageBrushBanner`
- `1328:setBrushModeActive` · `1366:mapPointerToCanvasXY` · `1375:updateBrushCursorRing` · `1537:persistLocalOverrideInBrowserCache` · `1585:encodeCanvasForPermanentUpload` · `1617:renderHighResPermanentCanvas`
- `1627:loadHighResShirt` · `1656:currentShirt` · `1689:callAdminEndpoint` · `1706:runAdminSavePermanentColor` · `1820:runAdminRestoreOriginal` · `1970:createShirtTextureCanvas`
- `2023:update3DShirtTexture` · `2039:initThreeStudio` · `2440:stopArCamera` · `2454:startArCamera` · `2600:switchStudioModalTab` · `2612:open3dModal`
- `2620:close3dModal` · `2638:applyStudioConfig`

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

## `../Cloudflare-CDN/worker-gdrive-cache.js` (454 dòng, 19.0 KB)
_Cloudflare Worker Edge Proxy (/d/, /r2/, /config, /admin/r2-*, /email/send)_

**Mốc khung HTML / Tab / Script:**
- `333: [Route] 3. Route 0: Fast Edge Site Config -> GET /config (~30ms worldwide!)`
- `365: [Route] 5. Route A: Google Drive Image Proxy & Edge Cache -> /d/<fileId>?w=720`
- `417: [Route] 6. Route B: Cloudflare R2 Bucket Direct Serve -> /r2/<key>`

**Hàm JS/TS (4 hàm — `dòng:tênHàm`):**
- `32:corsHeaders` · `42:jsonRes` · `52:isAuthorizedAdmin` · `59:parseSenderField`

