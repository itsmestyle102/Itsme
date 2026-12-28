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

## `src/components/AdminDashboard.astro` (11891 dòng, 665.8 KB)
_Bảng điều khiển /admin & /admin1 (dùng chung 100%)_

**Mốc khung HTML / Tab / Script:**
- `87: [Mục] 1. PASSWORD LOCK SCREEN`
- `89: id="admin-login-screen"`
- `223: [Mục] 2. UNLOCKED ADMIN DASHBOARD`
- `476: [Mục] TAB 1: OVERVIEW`
- `477: [Panel data-adm-panel="overview"]`
- `696: [Mục] TAB 1A: OPENING CAMPAIGN SURVEY 230K & 1-TAP COUNTER CHECK-IN`
- `697: [Panel data-adm-panel="survey"]`
- `701: [Mục] TAB 1B: PINNED TOP DESIGNS & ADMIN HEART (SHEET 05 B32:B33)`
- `702: [Panel data-adm-panel="pinned"]`
- `835: [Mục] SECTION 2: SILENT DEMOTE TO BOTTOM GROUP (NO STARS / NO BADGES ON PUBLIC WEBSITE!)`
- `931: [Mục] TAB 1C: 3-PROVIDER STORAGE SWITCH + STUDIO 3D/AR & COLORS (SHEET 05 & 09)`
- `932: [Panel data-adm-panel="storage3d"]`
- `1361: [Mục] TAB 1D: QUICK UPLOAD (AUTO-ROUTES MAIN + SUB-PIC + 2D PRINT!)`
- `1362: [Panel data-adm-panel="quickupload"]`
- `1404: [Mục] Step 1: Select Files / Folder & Default Category`
- `1590: [Mục] TAB 2: LUCKY DRAW CONTROL (SHEET 02)`
- `1591: [Panel data-adm-panel="lucky"] (#adm-lucky-form)`
- `2229: [Mục] TAB 3: MARKETING, SEO & SYNONYMS (SHEET 03)`
- `2230: [Panel data-adm-panel="marketing"] (#adm-marketing-form)`
- `2731: [Mục] TAB 3B: FLOATING AFFILIATE / KOL / SHOPEE / TIKTOK (SHEET 07)`
- `2732: [Panel data-adm-panel="promos"]`
- `2838: [Mục] TAB 3C: SMART ANALYTICS, AI MARKETING COACH & UTM BUILDER (SHEET 08)`
- `2839: [Panel data-adm-panel="insights"]`
- `3150: [Mục] TAB 4: CUSTOMERS & ARCHIVES (SHEET 01, 06, 11, 12, 15, 16)`
- `3151: [Panel data-adm-panel="customers"]`
- `3269: [Mục] TAB 5: DRAW HISTORY, 1-YEAR CYCLE & WINNERS CLAIM LIST (SHEET 04)`
- `3270: [Panel data-adm-panel="history"]`
- `3414: [Mục] TAB 6: CHANGE-PIC, WEB REPLACE IMAGE & BATCH STYLE EDITOR`
- `3415: [Panel data-adm-panel="pcsync"]`
- `3887: [Mục] TAB 7: NON-IT OWNER HANDBOOK`
- `3888: [Panel data-adm-panel="guide"]`
- `4072: [Mục] MODAL: SAFE RE-AUTH (PRESERVES ALL UNSAVED FORM DATA!)`
- `4074: id="reauth-modal"`
- `4106: [Mục] MODAL: ADD / EDIT CUSTOMER`
- `4330: <style>`
- `4368: <script>`
- `4892: [Route] LOGIN`
- `4926: [Route] RENDER FUNCTIONS`
- `4962: [Route] MULTI-STYLE SELECTOR ROWS HELPER (UPLOAD NHANH & SỬA PHÂN LOẠI)`
- `5067: [Route] QUICK UPLOAD PANEL (AUTO-ROUTED: MAIN / SUB-PIC / 2D PRINT)`
- `5920: [Route] PINNED TOP DESIGNS PANEL`
- `5954: [Panel data-adm-panel="pinned"]`
- `6291: [Route] 3-PROVIDER STORAGE + STUDIO 3D/AR PANEL`
- `6359: [Route] KHO ẢNH: KIỂM TRA THẬT & BÁO CÁO ĐỎ`
- `6839: [Route] PRINT LIBRARY & 3D BLANK GARMENT STUDIO (utils/admin-print-studio.ts)`
- `6931: [Route] RECOLOR HISTORY, STATS & 1-CLICK RESTORE PANEL`
- `8575: [Route] FLOATING PROMO / KOL LINKS (SHEET 07)`
- `8977: [Route] ANALYTICS, AI COACH & UTM BUILDER`
- `9440: [Route] 3-TIER INTERNATIONAL SEO KEYWORD MANAGER`
- `9662: [Route] CUSTOMERS TABLE (FLEXIBLE MULTI-FORMAT SEARCH + MULTI-CAMPAIGN PERKS)`
- `10616: [Route] SAVE HANDLERS & ACTIONS`
- `10956: [Route] WEB REPLACE IMAGE (PRESERVES KEYWORDS & STYLES 100% — MAIN + SUB-PIC + 2D PRINT!)`
- `11365: [Route] SUB-PICTURES ("ảnh phụ")`
- `11602: [Route] BATCH STYLE / CATEGORY EDITOR (WEB + SHEET 09 DROPDOWNS)`
- `11767: [Route] CUSTOMER ADD / EDIT MODAL`

**Hàm JS/TS (140 hàm — `dòng:tênHàm`):**
- `4418:setupAdminDashboard` · `4476:isEn` · `4480:clearPublicSiteCaches` · `4486:saveAdminStateCache` · `4495:getValidEdgeWorkerUrl` · `4504:buildCompactEdgePayload`
- `4571:checkEdgeConfigHealth` · `4597:publishEdgeConfig` · `4675:showBanner` · `4692:toast` · `4700:esc` · `4708:normalizeCode`
- `4720:promptSafeReauth` · `4787:apiPost` · `4822:showUnlocked` · `4844:handleLogout` · `4860:switchTab` · `4927:renderAll`
- `4963:getStyleOptionsHtml` · `4970:getSelectedStylesFromContainer` · `4988:syncStylePreviewPills` · `5005:renumberStyleRows` · `5014:addStyleSelectRow` · `5046:initStyleRowsContainer`
- `5088:extractStemSimple` · `5092:extractExplicitCodeFromName` · `5108:sanitizeCleanCodeFromFilename` · `5122:classifyWebUploadFile` · `5179:detectCategoryFromRelPath` · `5194:buildExistingDuplicateSets`
- `5238:revalidateQuickQueue` · `5319:showDuplicateAlertBanner` · `5333:compressImageToWebpBase64` · `5388:renderQuickQueue` · `5489:addFilesToQuickQueue` · `5533:renderQuickUploadsPanel`
- `5924:printPicture` · `5935:getPinPageItems` · `5945:renderPinPageCounts` · `5953:renderPinPage` · `5971:showPinPage` · `5982:renderPinnedCards`
- `6039:renderDemotedSection` · `6162:renderPinnedPanel` · `6177:showAddedPins` · `6184:addCodesToDemoted` · `6237:addCodesToPinned` · `6292:appendColorRow`
- `6308:appendSeoCollectionRow` · `6331:checkStorageDomainWarnings` · `6372:storeStatus` · `6376:testStores` · `6404:askSheetToCheckStores` · `6431:mirrorNewPictures`
- `6441:refreshStorageReport` · `6467:storeVerdict` · `6477:renderStorageReport` · `6598:renderStorageAndStudioPanel` · `6870:profileOfOrder` · `6934:getEffectiveRecolorItems`
- `6964:computeLocalRecolorStats` · `7000:syncAdminLocalOverrideHint` · `7011:resolveDesignDetailHref` · `7029:renderRecolorHistoryPanel` · `7282:renderOverview` · `7342:renderSurveyAdminTab`
- `7433:renderInlineImagePills` · `7456:flushActiveEmailInputsToState` · `7474:renderEmailSummaryTable` · `7494:loadEmailTabIntoInputs` · `7525:renderModalImageThumbs` · `7564:renderEmailLivePreview`
- `7805:loadEmailTabIntoModal` · `7837:syncModalInputsToStateAndPreview` · `7868:openEmailPreviewModal` · `7880:closeEmailPreviewModal` · `7899:buildCatalogImageUrlForEmail` · `7907:renderEmailCatalogPicker`
- `7987:sendEmailTestRequest` · `8164:announceBirthdayAuto` · `8205:updateWinWarning` · `8246:renderLuckyForm` · `8358:updateBannerPreview` · `8367:updateHotKwPreview`
- `8377:appendSynonymRow` · `8392:renderMarketingForm` · `8494:readWebCopyKeep` · `8502:keepWebCopyText` · `8510:setupWebCopyHideButtons` · `8540:refreshWebCopyHideButton`
- `8554:updateFlashSalePreview` · `8576:normalizePromoTargetUrl` · `8585:normalizePromoMediaUrl` · `8597:collectPromoRowsFromDom` · `8621:promoBadgeClass` · `8631:renderPromoLivePreview`
- `8694:encodePromoFileForUpload` · `8747:uploadPromoMediaFile` · `8769:updatePromoCardStatusAndThumb` · `8804:appendPromoCard` · `8950:renderPromoLinks` · `8978:renderAnalyticsAndHealth`
- `9313:updateUtmPreview` · `9443:dedupeSeoTiers` · `9464:renderSeoTierManager` · `9663:normVnAdmin` · `9673:normPhoneAdmin` · `9679:buildAdminProfileMap`
- `9693:lookupAdminProfile` · `9701:isPastVnDateAdmin` · `9713:resolveAdminCampGifts` · `9731:adminSurveyRowRef` · `9746:applySurveyDeltaAdmin` · `9763:reloadSurveyForAdmin`
- `9771:reportGiftErrorAdmin` · `9778:getUnifiedCustomerRows` · `9838:getFilteredCustomers` · `9885:renderCustomers` · `10311:renderArchives` · `10334:renderDrawCycleAndWinners`
- `10559:renderHistory` · `10601:renderPcSync` · `10803:refreshStateFromServer` · `10819:stopPcAutoPoll` · `10826:startPcAutoPoll` · `10973:getAllKnownDesigns`
- `11010:renderReplaceTargetSelect` · `11048:renderReplaceQueue` · `11124:addFilesToReplaceQueue` · `11378:subLog` · `11386:selectedSubMain` · `11391:renderSubPics`
- `11462:runSubPicJob` · `11484:sendSubPic` · `11497:uploadSubPicFiles` · `11603:parseCatCodesInput` · `11618:setCatCodesInput` · `11626:renderCatSelectedCodesPreview`
- `11657:renderCatPickerGrid` · `11775:openCustomerModal`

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

