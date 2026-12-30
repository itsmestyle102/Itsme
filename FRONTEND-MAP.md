# ITSME DTG Studio — FRONTEND & EDGE EXACT LINE MAP (`FRONTEND-MAP.md`)

> **Tự động sinh bởi `node ../Upload-Tools/update-code-maps.mjs`** — Chỉ số dòng chính xác 100% cho 4 file `.astro` lớn (>100 KB), `site.ts` và Cloudflare Worker.
> **Cách đọc tiết kiệm token nhất:** Tra bảng mục lục & danh sách `dòng:tênHàm` bên dưới (hoặc `Grep` tên hàm ngay trong file này) → sau đó chỉ `Read` đúng `offset` + `limit <= 350` trên file lớn. Xem thêm `CODE-MAP.md` (danh sách toàn bộ file nhỏ <100 KB) và `../Google-Apps-Script/GAS_MAP.md` (dòng `1–185` cho toàn cảnh 14 file `.gs` & 17 Google Sheets).

## `src/layouts/Layout.astro` (3350 dòng, 149.8 KB)
_Khung trang chung, SEO/GTM, Header/Footer, Promo Toast, Wishlist & Tracking sớm_

**Mốc khung HTML / Tab / Script:**
- `173: <script is:inline async src="https://www.googletagmanager.com/gtm.js?id=GTM-5QNN3HFS"></script>`
- `174: <script is:inline>`
- `180: <script is:inline>`
- `248: <script is:inline>`
- `403: <style is:inline>`
- `407: <style is:global>`
- `765: id="itsme-announcement-bar"`
- `800: <header class="sticky top-0 z-30 border-b border-rule/80 bg-paper/88 backdrop-blur-md">`
- `929: <footer`
- `930: id="itsme-site-footer"`
- `1233: id="itsme-promo-toast"`
- `1286: id="itsme-trust-ticker"`
- `1353: <script define:vars={{ webhookForTrack: SITE_CONFIG.googleSheetWebhookUrl }}>`
- `1430: <script>`

**Hàm JS/TS (40 hàm — `dòng:tênHàm`):**
- `176:gtag` · `1361:sGet` · `1368:sSet` · `1374:isPrivateTrackPath` · `1393:trackSessionPageViewOnce` · `1400:trackAreaOnce`
- `1626:getCatalogLookup` · `1674:normalizeCodeSimple` · `1678:getAdminHeartSession` · `1688:getLivePinnedList` · `1703:getLiveDemotedList` · `1718:updateLocalDemotedCache`
- `1741:flushAdminDemotedBatch` · `1794:commitAdminDemotedList` · `1805:getLiveDesignMoves` · `1809:getLiveHiddenDesigns` · `1813:getLiveSaleTags` · `1817:updateLocalSaleTagsCache`
- `1843:updateLocalDesignDisplayCache` · `1887:flushAdminDesignDisplayBatch` · `2008:commitAdminDesignMove` · `2044:getLivePinnedSet` · `2048:setPinSyncBanner` · `2055:updateLocalPinnedCache`
- `2073:flushAdminPinnedBatch` · `2138:commitAdminPinnedList` · `2167:updateAdminCdnPill` · `2208:syncFloatingBottomLeftStack` · `2248:renderPromoToastVisibility` · `2263:renderTrustTicker`
- `2312:startTrustTickerLoop` · `2327:getWishlist` · `2336:saveWishlist` · `2340:showToast` · `2353:updateLangPills` · `2362:applyLang`
- `2370:syncWishlistUI` · `2562:applyMarketingToLayout` · `2810:bindCardButtons` · `2923:setupLayoutControls`

**API `action` gọi sang Apps Script (4):** `adminLogin`, `adminSaveDemoted`, `adminSavePinned`, `adminSetDesignDisplay`

## `src/components/AdminDashboard.astro` (14710 dòng, 811.4 KB)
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
- `1640: [Mục] TAB 2: LUCKY DRAW CONTROL (SHEET 02)`
- `1641: [Panel data-adm-panel="lucky"] (#adm-lucky-form)`
- `2290: [Mục] TAB 3: MARKETING, SEO & SYNONYMS (SHEET 03)`
- `2291: [Panel data-adm-panel="marketing"] (#adm-marketing-form)`
- `2792: [Mục] TAB 3B: FLOATING AFFILIATE / KOL / SHOPEE / TIKTOK (SHEET 07 & 21)`
- `2793: [Panel data-adm-panel="promos"]`
- `2945: [Mục] TAB 3C: SMART ANALYTICS, AI MARKETING COACH & UTM BUILDER (SHEET 08)`
- `2946: [Panel data-adm-panel="insights"]`
- `3502: [Mục] TAB 4: CUSTOMERS & ARCHIVES (SHEET 01, 06, 11, 12, 15, 16)`
- `3503: [Panel data-adm-panel="customers"]`
- `3646: [Mục] TAB 5: DRAW HISTORY, 1-YEAR CYCLE & WINNERS CLAIM LIST (SHEET 04)`
- `3647: [Panel data-adm-panel="history"]`
- `3791: [Mục] TAB 6: CHANGE-PIC, WEB REPLACE IMAGE & BATCH STYLE EDITOR`
- `3792: [Panel data-adm-panel="pcsync"]`
- `4424: [Mục] TAB RULES: BUSINESS RULES & THRESHOLDS (SHEET 20)`
- `4425: [Panel data-adm-panel="rules"]`
- `4429: [Mục] TAB 7: NON-IT OWNER HANDBOOK`
- `4430: [Panel data-adm-panel="guide"]`
- `4614: [Mục] MODAL: SAFE RE-AUTH (PRESERVES ALL UNSAVED FORM DATA!)`
- `4616: id="reauth-modal"`
- `4648: [Mục] MODAL: ADD / EDIT CUSTOMER`
- `4872: <style>`
- `4915: <script>`
- `5596: [Route] LOGIN`
- `5630: [Route] RENDER FUNCTIONS`
- `5671: [Route] MULTI-STYLE SELECTOR ROWS HELPER (UPLOAD NHANH & SỬA PHÂN LOẠI)`
- `5776: [Route] QUICK UPLOAD PANEL (AUTO-ROUTED: MAIN / SUB-PIC / 2D PRINT)`
- `6741: [Route] PINNED TOP DESIGNS PANEL`
- `6775: [Panel data-adm-panel="pinned"]`
- `7112: [Route] 3-PROVIDER STORAGE + STUDIO 3D/AR PANEL`
- `7180: [Route] KHO ẢNH: KIỂM TRA THẬT & BÁO CÁO ĐỎ`
- `7660: [Route] PRINT LIBRARY & 3D BLANK GARMENT STUDIO (utils/admin-print-studio.ts)`
- `7825: [Route] RECOLOR HISTORY, STATS & 1-CLICK RESTORE PANEL`
- `9464: [Panel data-adm-panel="marketing"]`
- `9603: [Route] FLOATING PROMO / KOL LINKS (SHEET 07)`
- `10186: [Route] ANALYTICS, AI COACH & UTM BUILDER`
- `11361: [Route] 3-TIER INTERNATIONAL SEO KEYWORD MANAGER`
- `11583: [Route] CUSTOMERS TABLE (FLEXIBLE MULTI-FORMAT SEARCH + MULTI-CAMPAIGN PERKS)`
- `12701: [Route] SAVE HANDLERS & ACTIONS`
- `13052: [Route] WEB REPLACE IMAGE (PRESERVES KEYWORDS & STYLES 100% — MAIN + SUB-PIC + 2D PRINT!)`
- `13555: [Route] SUB-PICTURES ("ảnh phụ")`
- `14006: [Route] BATCH STYLE / CATEGORY EDITOR (WEB + SHEET 09 DROPDOWNS)`
- `14173: [Route] LINK SHOPEE, TIKTOK THEO MẪU & MÃ GIẢM KOL (GÓI 19)`
- `14570: [Route] CUSTOMER ADD / EDIT MODAL`

**Hàm JS/TS (170 hàm — `dòng:tênHàm`):**
- `4994:setupAdminDashboard` · `5058:isEn` · `5062:clearPublicSiteCaches` · `5068:saveAdminStateCache` · `5079:getValidEdgeWorkerUrl` · `5088:buildCompactEdgePayload`
- `5163:checkEdgeConfigHealth` · `5189:refreshLatestDesignDisplay` · `5239:publishEdgeConfig` · `5320:showBanner` · `5337:toast` · `5345:esc`
- `5353:normalizeCode` · `5365:promptSafeReauth` · `5432:apiPost` · `5467:showUnlocked` · `5489:handleLogout` · `5510:switchTab`
- `5631:renderAll` · `5672:getStyleOptionsHtml` · `5679:getSelectedStylesFromContainer` · `5697:syncStylePreviewPills` · `5714:renumberStyleRows` · `5723:addStyleSelectRow`
- `5755:initStyleRowsContainer` · `5798:extractStemSimple` · `5802:extractExplicitCodeFromName` · `5818:sanitizeCleanCodeFromFilename` · `5832:classifyWebUploadFile` · `5889:detectCategoryFromRelPath`
- `5904:buildExistingDuplicateSets` · `5948:revalidateQuickQueue` · `6029:showDuplicateAlertBanner` · `6043:compressImageToWebpBase64` · `6144:renderQuickQueue` · `6295:addFilesToQuickQueue`
- `6338:renderQuickUploadsPanel` · `6745:printPicture` · `6756:getPinPageItems` · `6766:renderPinPageCounts` · `6774:renderPinPage` · `6792:showPinPage`
- `6803:renderPinnedCards` · `6860:renderDemotedSection` · `6983:renderPinnedPanel` · `6998:showAddedPins` · `7005:addCodesToDemoted` · `7058:addCodesToPinned`
- `7113:appendColorRow` · `7129:appendSeoCollectionRow` · `7152:checkStorageDomainWarnings` · `7193:storeStatus` · `7197:testStores` · `7225:askSheetToCheckStores`
- `7252:mirrorNewPictures` · `7262:refreshStorageReport` · `7288:storeVerdict` · `7298:renderStorageReport` · `7419:renderStorageAndStudioPanel` · `7692:profileOfOrder`
- `7828:getEffectiveRecolorItems` · `7858:computeLocalRecolorStats` · `7894:syncAdminLocalOverrideHint` · `7905:resolveDesignDetailHref` · `7923:renderRecolorHistoryPanel` · `8176:renderOverview`
- `8236:renderSurveyAdminTab` · `8327:renderInlineImagePills` · `8350:flushActiveEmailInputsToState` · `8368:renderEmailSummaryTable` · `8388:loadEmailTabIntoInputs` · `8419:renderModalImageThumbs`
- `8458:renderEmailLivePreview` · `8699:loadEmailTabIntoModal` · `8731:syncModalInputsToStateAndPreview` · `8762:openEmailPreviewModal` · `8774:closeEmailPreviewModal` · `8793:buildCatalogImageUrlForEmail`
- `8801:renderEmailCatalogPicker` · `8881:sendEmailTestRequest` · `9058:announceBirthdayAuto` · `9099:updateWinWarning` · `9140:renderLuckyForm` · `9268:updateBannerPreview`
- `9277:updateHotKwPreview` · `9287:appendSynonymRow` · `9304:synonymTriggerTokens` · `9315:findSynonymRowByKeyword` · `9326:focusAndScrollSynonymRow` · `9344:openAddSynonymFromMissed`
- `9369:renderMarketingForm` · `9522:readWebCopyKeep` · `9530:keepWebCopyText` · `9538:setupWebCopyHideButtons` · `9568:refreshWebCopyHideButton` · `9582:updateFlashSalePreview`
- `9604:normalizePromoTargetUrl` · `9613:normalizePromoMediaUrl` · `9632:getPromoVnTodayYmd` · `9636:getPromoScheduleStatus` · `9649:formatPromoCtr` · `9656:formatPromoPagesSummary`
- `9666:collectPromoRowsFromDom` · `9703:promoBadgeClass` · `9713:renderPromoLivePreview` · `9793:encodePromoFileForUpload` · `9846:uploadPromoMediaFile` · `9868:updatePromoCardStatusAndThumb`
- `9946:appendPromoCard` · `10159:renderPromoLinks` · `10195:safeStatsInt` · `10200:formatIsoToVnShort` · `10209:formatStatsPct` · `10217:readAdminBizRuleNumber`
- `10230:renderRangeAnalyticsSection` · `10852:renderAnalyticsAndHealth` · `11187:updateUtmPreview` · `11364:dedupeSeoTiers` · `11385:renderSeoTierManager` · `11584:normVnAdmin`
- `11594:normPhoneAdmin` · `11600:buildAdminProfileMap` · `11614:lookupAdminProfile` · `11622:isPastVnDateAdmin` · `11634:resolveAdminCampGifts` · `11652:adminSurveyRowRef`
- `11667:applySurveyDeltaAdmin` · `11685:reloadSurveyForAdmin` · `11694:splitAdminNotes` · `11698:isResolvedComplaintLineAdmin` · `11704:isBenignNoteLineAdmin` · `11710:isOpenComplaintLineAdmin`
- `11715:hasOpenComplaintAdmin` · `11721:renderAdminTierBadgesHtml` · `11749:renderAdminComplaintLinesHtml` · `11765:reportGiftErrorAdmin` · `11772:getUnifiedCustomerRows` · `11832:getFilteredCustomers`
- `11886:renderCustomers` · `12396:renderArchives` · `12419:renderDrawCycleAndWinners` · `12644:renderHistory` · `12686:renderPcSync` · `12899:refreshStateFromServer`
- `12915:stopPcAutoPoll` · `12922:startPcAutoPoll` · `13070:getAllKnownDesigns` · `13134:renderReplaceTargetSelect` · `13172:renderReplaceQueue` · `13292:addFilesToReplaceQueue`
- `13582:subLog` · `13590:selectedSubMain` · `13595:renderSubPics` · `13668:revalidateSubQueue` · `13700:renderSubQueue` · `13784:addSubFilesToQueue`
- `13823:runSubPicJob` · `13845:sendSubPic` · `13860:startSubQueueUpload` · `14007:parseCatCodesInput` · `14022:setCatCodesInput` · `14030:renderCatSelectedCodesPreview`
- `14061:renderCatPickerGrid` · `14176:getShopLinksState` · `14181:renderShopLinksTable` · `14249:renderShopKolTable` · `14307:renderShopLinksAdmin` · `14317:renderBulkShopLinkErrors`
- `14339:saveShopLinksDelta` · `14578:openCustomerModal`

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

## `src/components/ShirtInteractiveStudio.astro` (2897 dòng, 126.8 KB)
_Studio đổi màu vải 2D, Bút chỉnh tay, Lưu màu Admin, 3D Catwalk & Camera AR_

**Mốc khung HTML / Tab / Script:**
- `194: [Mục] CUSTOMER & ADMIN: FULL 3-BRUSH RETOUCH & BLUR STUDIO (100% IDENTICAL!)`
- `288: [Mục] ADMIN-ONLY: PERMANENT SHIRT RECOLOR SAVE/RESTORE BAR`
- `389: [Mục] FULL 3D CATWALK + LIVE CAMERA AR MODAL`
- `398: [Mục] Modal Header`
- `442: [Mục] Modal Stage Body`
- `587: <style>`
- `719: <script>`
- `1432: [Route] ADMIN INTERACTIVE BRUSH & BLUR STUDIO`
- `1688: [Route] ADMIN PERMANENT RECOLOR & RESTORE HANDLERS`
- `1817: [Route] PRINT SWAP BOX (DetailPrintSwapDock.astro)`
- `2109: [Route] 3D CATWALK RUNWAY (THREE.JS LAZY LOADED!)`
- `2591: [Route] LIVE CAMERA AR TRY-ON (MEDIAPIPE POSE)`

**Hàm JS/TS (44 hàm — `dòng:tênHàm`):**
- `753:setupShirtInteractiveStudio` · `884:normalizeHexColor` · `895:getAdminToken` · `903:hasPermanentOverride` · `910:resolveTrueOriginalUrl` · `920:syncBrushUIState`
- `952:syncAdminBarUI` · `973:isEn` · `976:toast` · `982:getCurrentImgUrl` · `986:invalidateSourceCache` · `999:buildStorageWithoutOverride`
- `1011:ensureSourceCanvas` · `1059:tryStudioOverlayComposite` · `1092:getFabricMask` · `1103:applyShirtColor` · `1109:announceShirt` · `1117:paintShirtColor`
- `1213:rerenderLiveBrushPreview` · `1263:syncSwatchHighlights` · `1271:renderSwatches` · `1305:downloadCanvasWithWatermark` · `1433:ensureBrushCursor` · `1446:updateStageBrushBanner`
- `1480:setBrushModeActive` · `1518:mapPointerToCanvasXY` · `1527:updateBrushCursorRing` · `1689:persistLocalOverrideInBrowserCache` · `1737:encodeCanvasForPermanentUpload` · `1769:renderHighResPermanentCanvas`
- `1779:loadHighResShirt` · `1821:currentShirt` · `1858:callAdminEndpoint` · `1875:runAdminSavePermanentColor` · `1989:runAdminRestoreOriginal` · `2139:createShirtTextureCanvas`
- `2192:update3DShirtTexture` · `2208:initThreeStudio` · `2609:stopArCamera` · `2623:startArCamera` · `2773:switchStudioModalTab` · `2785:open3dModal`
- `2793:close3dModal` · `2811:applyStudioConfig`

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

