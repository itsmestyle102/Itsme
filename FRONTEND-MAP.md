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

## `src/components/AdminDashboard.astro` (11886 dòng, 665.6 KB)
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
- `4889: [Route] LOGIN`
- `4922: [Route] RENDER FUNCTIONS`
- `4958: [Route] MULTI-STYLE SELECTOR ROWS HELPER (UPLOAD NHANH & SỬA PHÂN LOẠI)`
- `5063: [Route] QUICK UPLOAD PANEL (AUTO-ROUTED: MAIN / SUB-PIC / 2D PRINT)`
- `5916: [Route] PINNED TOP DESIGNS PANEL`
- `5950: [Panel data-adm-panel="pinned"]`
- `6287: [Route] 3-PROVIDER STORAGE + STUDIO 3D/AR PANEL`
- `6355: [Route] KHO ẢNH: KIỂM TRA THẬT & BÁO CÁO ĐỎ`
- `6835: [Route] PRINT LIBRARY & 3D BLANK GARMENT STUDIO (utils/admin-print-studio.ts)`
- `6927: [Route] RECOLOR HISTORY, STATS & 1-CLICK RESTORE PANEL`
- `8571: [Route] FLOATING PROMO / KOL LINKS (SHEET 07)`
- `8973: [Route] ANALYTICS, AI COACH & UTM BUILDER`
- `9436: [Route] 3-TIER INTERNATIONAL SEO KEYWORD MANAGER`
- `9658: [Route] CUSTOMERS TABLE (FLEXIBLE MULTI-FORMAT SEARCH + MULTI-CAMPAIGN PERKS)`
- `10611: [Route] SAVE HANDLERS & ACTIONS`
- `10951: [Route] WEB REPLACE IMAGE (PRESERVES KEYWORDS & STYLES 100% — MAIN + SUB-PIC + 2D PRINT!)`
- `11360: [Route] SUB-PICTURES ("ảnh phụ")`
- `11597: [Route] BATCH STYLE / CATEGORY EDITOR (WEB + SHEET 09 DROPDOWNS)`
- `11762: [Route] CUSTOMER ADD / EDIT MODAL`

**Hàm JS/TS (140 hàm — `dòng:tênHàm`):**
- `4417:setupAdminDashboard` · `4475:isEn` · `4479:clearPublicSiteCaches` · `4485:saveAdminStateCache` · `4494:getValidEdgeWorkerUrl` · `4503:buildCompactEdgePayload`
- `4570:checkEdgeConfigHealth` · `4596:publishEdgeConfig` · `4674:showBanner` · `4691:toast` · `4699:esc` · `4707:normalizeCode`
- `4719:promptSafeReauth` · `4785:apiPost` · `4820:showUnlocked` · `4842:handleLogout` · `4857:switchTab` · `4923:renderAll`
- `4959:getStyleOptionsHtml` · `4966:getSelectedStylesFromContainer` · `4984:syncStylePreviewPills` · `5001:renumberStyleRows` · `5010:addStyleSelectRow` · `5042:initStyleRowsContainer`
- `5084:extractStemSimple` · `5088:extractExplicitCodeFromName` · `5104:sanitizeCleanCodeFromFilename` · `5118:classifyWebUploadFile` · `5175:detectCategoryFromRelPath` · `5190:buildExistingDuplicateSets`
- `5234:revalidateQuickQueue` · `5315:showDuplicateAlertBanner` · `5329:compressImageToWebpBase64` · `5384:renderQuickQueue` · `5485:addFilesToQuickQueue` · `5529:renderQuickUploadsPanel`
- `5920:printPicture` · `5931:getPinPageItems` · `5941:renderPinPageCounts` · `5949:renderPinPage` · `5967:showPinPage` · `5978:renderPinnedCards`
- `6035:renderDemotedSection` · `6158:renderPinnedPanel` · `6173:showAddedPins` · `6180:addCodesToDemoted` · `6233:addCodesToPinned` · `6288:appendColorRow`
- `6304:appendSeoCollectionRow` · `6327:checkStorageDomainWarnings` · `6368:storeStatus` · `6372:testStores` · `6400:askSheetToCheckStores` · `6427:mirrorNewPictures`
- `6437:refreshStorageReport` · `6463:storeVerdict` · `6473:renderStorageReport` · `6594:renderStorageAndStudioPanel` · `6866:profileOfOrder` · `6930:getEffectiveRecolorItems`
- `6960:computeLocalRecolorStats` · `6996:syncAdminLocalOverrideHint` · `7007:resolveDesignDetailHref` · `7025:renderRecolorHistoryPanel` · `7278:renderOverview` · `7338:renderSurveyAdminTab`
- `7429:renderInlineImagePills` · `7452:flushActiveEmailInputsToState` · `7470:renderEmailSummaryTable` · `7490:loadEmailTabIntoInputs` · `7521:renderModalImageThumbs` · `7560:renderEmailLivePreview`
- `7801:loadEmailTabIntoModal` · `7833:syncModalInputsToStateAndPreview` · `7864:openEmailPreviewModal` · `7876:closeEmailPreviewModal` · `7895:buildCatalogImageUrlForEmail` · `7903:renderEmailCatalogPicker`
- `7983:sendEmailTestRequest` · `8160:announceBirthdayAuto` · `8201:updateWinWarning` · `8242:renderLuckyForm` · `8354:updateBannerPreview` · `8363:updateHotKwPreview`
- `8373:appendSynonymRow` · `8388:renderMarketingForm` · `8490:readWebCopyKeep` · `8498:keepWebCopyText` · `8506:setupWebCopyHideButtons` · `8536:refreshWebCopyHideButton`
- `8550:updateFlashSalePreview` · `8572:normalizePromoTargetUrl` · `8581:normalizePromoMediaUrl` · `8593:collectPromoRowsFromDom` · `8617:promoBadgeClass` · `8627:renderPromoLivePreview`
- `8690:encodePromoFileForUpload` · `8743:uploadPromoMediaFile` · `8765:updatePromoCardStatusAndThumb` · `8800:appendPromoCard` · `8946:renderPromoLinks` · `8974:renderAnalyticsAndHealth`
- `9309:updateUtmPreview` · `9439:dedupeSeoTiers` · `9460:renderSeoTierManager` · `9659:normVnAdmin` · `9669:normPhoneAdmin` · `9675:buildAdminProfileMap`
- `9689:lookupAdminProfile` · `9697:isPastVnDateAdmin` · `9709:resolveAdminCampGifts` · `9727:adminSurveyRowRef` · `9742:applySurveyDeltaAdmin` · `9758:reloadSurveyForAdmin`
- `9766:reportGiftErrorAdmin` · `9773:getUnifiedCustomerRows` · `9833:getFilteredCustomers` · `9880:renderCustomers` · `10306:renderArchives` · `10329:renderDrawCycleAndWinners`
- `10554:renderHistory` · `10596:renderPcSync` · `10798:refreshStateFromServer` · `10814:stopPcAutoPoll` · `10821:startPcAutoPoll` · `10968:getAllKnownDesigns`
- `11005:renderReplaceTargetSelect` · `11043:renderReplaceQueue` · `11119:addFilesToReplaceQueue` · `11373:subLog` · `11381:selectedSubMain` · `11386:renderSubPics`
- `11457:runSubPicJob` · `11479:sendSubPic` · `11492:uploadSubPicFiles` · `11598:parseCatCodesInput` · `11613:setCatCodesInput` · `11621:renderCatSelectedCodesPreview`
- `11652:renderCatPickerGrid` · `11770:openCustomerModal`

**API `action` gọi sang Apps Script (45):** `adminAddCustomer`, `adminApplyRecolorHistory`, `adminCheckStorageHealth`, `adminDeleteCustomer`, `adminDeleteRecolorLog`, `adminDeleteSubPic`, `adminGetAll`, `adminLogin`, `adminManageQuickUpload`, `adminProcessSubPics`, `adminPublishEdgeConfig`, `adminPublishQuickUploads`, `adminQuickUploadPrint`, `adminQuickUploadToDrive`, `adminReplaceImage`, `adminRestoreOriginalImage`, `adminRotateFile`, `adminRunDraw`, `adminSaveDemoted`, `adminSaveDrawCycle`, `adminSaveFlashSale`, `adminSaveLuckyControl`, `adminSaveMarketing`, `adminSavePinned`, `adminSavePromoLinks`, `adminSaveStorage`, `adminSaveStudioConfig`, `adminScanDriveProducts`, `adminScanDrivePromos`, `adminSendBirthdayEmails`, `adminSendTestEmail`, `adminToggleDemoteDesign`, `adminTogglePinDesign`, `adminTouchUpdated`, `adminTriggerPcCommand`, `adminUpdateCustomer`, `adminUpdateDesignCategories`, `adminUpdateSiteMeta`, `adminUploadPromoMedia`, `adminUploadSubPic`, `luckyClaimWinnerPrize`, `qlUseCustomGift`, `surveyClaimGift`, `surveyClaimGiftItem`, `surveyGetAll`

## `src/components/SurveyManagerSection.astro` (7738 dòng, 409.3 KB)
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
- `1696: [Subtab data-svm-panel="config"]`
- `3018: [Route] SINH NHẬT KHÁCH`
- `4346: [Route] DYNAMIC QUESTIONS EDITOR`
- `5473: [Route] PHASE 4: ALWAYS-OPEN INLINE COUNTER CRM ENTRY, MULTI-USE MANUAL GIFTS & SILENT AUTO-SAVE`
- `6662: [Route] KHÁCH LƯU TẠM: cất khách đang nhập dở, phục vụ khách khác, quay lại nhập tiếp`

**Hàm JS/TS (148 hàm — `dòng:tênHàm`):**
- `1587:setupSurveyManagerSection` · `1662:isMgmtModalOpen` · `1666:isCrmSectionVisible` · `1673:openManagementModal` · `1681:closeManagementModal` · `1749:toast`
- `1755:esc` · `1763:normSearch` · `1773:getAuth` · `1783:canEditSurvey` · `1788:callApi` · `1810:reportClaimError`
- `1816:switchSubtab` · `1853:getSiteBase` · `1857:normalizePhoneDigits` · `1863:formatPhoneHighlight` · `1879:buildSocialHref` · `1887:matchesFlexibleQuery`
- `1942:buildProfileLookupMap` · `1956:findProfileForItem` · `1963:getFilteredResponses` · `2004:getFilteredProfiles` · `2081:renderCampaignSelectorAndHistory` · `2312:buildGiftStatsByCampaign`
- `2342:renderCampaignGiftStatsHtml` · `2366:renderDataWarnings` · `2378:renderKpis` · `2451:populateSourceFilterOptions` · `2468:renderLuckyDrawAlertHtml` · `2538:bindLuckyWinnerButtons`
- `2568:formatVnd` · `2574:splitOfferAndCriteria` · `2596:resolveCampaignGiftsClient` · `2642:isPastVnDate` · `2648:surveyRowPayload` · `2665:renderGiftRowsHtml`
- `2762:bindGiftButtons` · `2812:setWholeCampaignClaim` · `2841:resolveCustomGiftClient` · `2858:computeProfileBenefitSummary` · `2945:customGiftRef` · `2956:claimEverythingForProfile`
- `3021:profileKey` · `3026:findBirthdayGift` · `3031:birthdayGiftText` · `3041:giveBirthdayGift` · `3083:openBirthdayProfile` · `3099:toBirthdayAlertItem`
- `3117:announceSearchBirthdays` · `3123:syncCrmBirthday` · `3150:splitCustomerNotes` · `3154:createProfileCardElement` · `3593:applyResultsCollapse` · `3616:collapseSearchResults`
- `3621:cancelAutoOpen` · `3626:clearCustomerSearch` · `3633:queueAutoOpen` · `3649:createSearchHitRow` · `3673:renderQlCounterResults` · `3764:renderList`
- `3979:firstSourceOf` · `3986:renderBirthdayReport` · `4159:renderReports` · `4250:getCurrentCustomQrContext` · `4259:updateCustomQrPreview` · `4277:renderPresetLinks`
- `4347:flushQuestionsFromDom` · `4374:renderQuestionsEditor` · `4494:updateInternalGiftsSummary` · `4506:flushInternalGiftsFromDom` · `4523:renderInternalGiftsEditor` · `4642:renderConfigFormFromObject`
- `4785:updateOfferPreviewPill` · `4807:refreshLockedVoucherText` · `4823:updateScheduleAndVoucherPreviews` · `4967:renderSurveyEmailImagePills` · `5079:collectConfigPayload` · `5165:setWorkspace`
- `5187:refreshFromServer` · `5654:makeOrderDraftId` · `5658:makeCustomGiftId` · `5662:formatNowHms` · `5668:applyWorkspaceDelta` · `5698:syncCrmGiftUsageFromWorkspace`
- `5716:syncCrmNotesFromWorkspace` · `5728:readCrmContact` · `5737:normContact` · `5743:contactBaseAfterSave` · `5753:syncCrmContactFromWorkspace` · `5776:confirmContactOwner`
- `5791:isRetypingContact` · `5802:setCrmSavePill` · `5824:getFilledCrmOrderItems` · `5831:setCrmPayMode` · `5858:renderCrmPaidSummary` · `5892:onCrmDepositTyped`
- `5900:readCrmPayModeFromForm` · `5909:updateCrmEmailHint` · `5936:renderCrmOrderItemsEditor` · `6017:updateCrmPurchasePreview` · `6064:syncMonthFromDobInput` · `6077:renderCrmPurchaseHistory`
- `6129:renderCrmCampaignCheckboxes` · `6181:renderCrmCustomGiftsEditor` · `6310:checkLiveExistingCustomerMatch` · `6340:collectCrmPayload` · `6387:saveCrmLocalDraft` · `6402:clearCrmLocalDraft`
- `6408:canSyncCrmToCloud` · `6430:onCrmFieldChanged` · `6459:triggerCrmSaveNow` · `6639:runQueuedCrmSaves` · `6653:recomputeCrmBaseTotals` · `6677:readHeld`
- `6686:writeHeld` · `6697:addHeld` · `6701:payloadHasContent` · `6707:snapshotCurrentCustomer` · `6720:leaveCurrentCustomer` · `6735:linkSavedIds`
- `6758:flushHeldCustomers` · `6794:renderHeldCustomers` · `6838:resumeHeldCustomer` · `6851:restoreCustomerToForm` · `6915:renderCrmOverview` · `6937:refreshCrmFormViews`
- `6950:applyCrmFormHeader` · `6983:formHasOrder` · `6989:loadOrderIntoForm` · `7027:syncOrderStatus` · `7042:forgetOrder` · `7050:ensureCrmSaved`
- `7061:switchOrderSameCustomer` · `7081:scrollToCrm` · `7102:openCustomerForWork` · `7115:openBlankCrmForm` · `7124:closeCurrentCustomer` · `7132:holdCurrentCustomer`
- `7148:setCrmNoteStatus` · `7156:isCrmNoteSaved` · `7161:saveNoteNow` · `7184:commitPendingNote` · `7198:stashRecoverableDraft` · `7206:readLocalDraft`
- `7226:resetCrmFormState` · `7356:openCrmModal` · `7384:closeCrmModal` · `7389:jumpToCustomerSearch`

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

