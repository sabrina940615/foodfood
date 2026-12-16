/**
 * 珍食友善 (Food Rescue Friendly) - 個人省錢帳本控制器
 */

(function (global) {
  const { dataService, mockData, ui } = global.FoodRescue;

  const MONTHS_ORDER = ["2026-10", "2026-11", "2026-12"];
  const PAGE_SIZE = 4;

  const state = {
    monthKey: "2026-12",
    activeTab: "records", // "records" | "vouchers"
    currentPage: 1,
    ledger: null,
    stores: [],
    catalogItems: [],
    manualChain: "7-ELEVEN",
    manualRatio: "0.65",
    manualDiscountLabel: "i珍食 65折",
    selectedProduct: null,
  };

  const els = {};

  function cacheElements() {
    els.headerMonthLabel = document.getElementById("header-month-label");
    els.prevMonthBtn = document.getElementById("btn-prev-month");
    els.nextMonthBtn = document.getElementById("btn-next-month");
    els.monthSelect = document.getElementById("ledger-month-select");
    els.kpiSavedAmount = document.getElementById("kpi-saved-amount");
    els.kpiComparePill = document.getElementById("kpi-compare-pill");
    els.kpiSavedNote = document.getElementById("kpi-saved-note");
    els.kpiRescuedCount = document.getElementById("kpi-rescued-count");
    els.kpiPoints = document.getElementById("kpi-points");
    els.jumpVouchersBtn = document.getElementById("btn-jump-vouchers");
    els.capProgressFill = document.getElementById("cap-progress-fill");
    els.capStatusText = document.getElementById("cap-status-text");
    els.tabRecordsBtn = document.getElementById("tab-records");
    els.tabVouchersBtn = document.getElementById("tab-vouchers");
    els.panelRecords = document.getElementById("panel-records");
    els.panelVouchers = document.getElementById("panel-vouchers");
    els.tbody = document.getElementById("ledger-tbody");
    els.pageIndicator = document.getElementById("ledger-page-indicator");
    els.prevPageBtn = document.getElementById("btn-page-prev");
    els.nextPageBtn = document.getElementById("btn-page-next");
    els.vouchersList = document.getElementById("vouchers-list");
    els.syncBtn = document.getElementById("btn-sync-ledger");
    els.openManualBtn = document.getElementById("btn-open-manual-entry");
    els.exportCsvBtn = document.getElementById("btn-export-csv");
    els.cardEyebrow = document.getElementById("card-eyebrow");
    els.cardMascotWrap = document.getElementById("card-mascot-wrap");
    els.cardRankTitle = document.getElementById("card-rank-title");
    els.openRankInfoBtn = document.getElementById("btn-open-rank-info");
    els.rankModal = document.getElementById("rank-info-modal");
    els.rankCloseBtn = document.getElementById("btn-close-rank-modal");
    els.rankModalBody = document.getElementById("rank-modal-body");
    els.cardSavedAmount = document.getElementById("card-saved-amount");
    els.cardRescuedPill = document.getElementById("card-rescued-pill");
    els.downloadCardBtn = document.getElementById("btn-download-card");

    // Manual Entry Modal Elements
    els.manualModal = document.getElementById("manual-entry-modal");
    els.manualMonthBadge = document.getElementById("manual-modal-month-badge");
    els.manualCloseBtn = document.getElementById("btn-close-manual-modal");
    els.manualCancelBtn = document.getElementById("btn-cancel-manual");
    els.manualForm = document.getElementById("manual-entry-form");
    els.manualFoodInput = document.getElementById("manual-food-name");
    els.manualFoodAc = document.getElementById("manual-food-ac");
    els.manualDatetimeInput = document.getElementById("manual-datetime-input");
    els.manualChainPills = document.getElementById("manual-chain-pills");
    els.manualStoreSelectWrap = document.getElementById("manual-store-select-wrap");
    els.manualStoreSelect = document.getElementById("manual-store-select");
    els.manualStoreCustom = document.getElementById("manual-store-custom");
    els.manualDiscountPills = document.getElementById("manual-discount-pills");
    els.manualOrigPrice = document.getElementById("manual-orig-price");
    els.manualSalePrice = document.getElementById("manual-sale-price");
    els.manualSavedPreview = document.getElementById("manual-saved-preview");
  }

  function escapeHtml(str) {
    return String(str)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  function formatMoney(num) {
    return `NT$ ${Number(num).toLocaleString("en-US")}`;
  }

  function syncMonthControls() {
    const idx = MONTHS_ORDER.indexOf(state.monthKey);
    if (els.headerMonthLabel && state.ledger) {
      els.headerMonthLabel.textContent = state.ledger.label;
    }
    if (els.prevMonthBtn) els.prevMonthBtn.disabled = idx <= 0;
    if (els.nextMonthBtn) els.nextMonthBtn.disabled = idx >= MONTHS_ORDER.length - 1;

    if (els.monthSelect) {
      els.monthSelect.value = state.monthKey;
      const wrap = els.monthSelect.parentElement;
      const trigger = wrap?.querySelector(".custom-select-trigger");
      const selectedOpt = els.monthSelect.options[els.monthSelect.selectedIndex];
      if (trigger && selectedOpt) {
        trigger.textContent = selectedOpt.textContent;
      }
      wrap?.querySelectorAll(".custom-select-option").forEach((btn) => {
        const active = btn.dataset.value === state.monthKey;
        btn.classList.toggle("is-selected", active);
        btn.setAttribute("aria-selected", String(active));
      });
    }
  }

  function renderSummaryAndPreview() {
    const d = state.ledger;
    if (!d) return;

    if (els.kpiSavedAmount) els.kpiSavedAmount.textContent = formatMoney(d.totalSaved);
    if (els.kpiComparePill) els.kpiComparePill.textContent = d.compareText;
    if (els.kpiSavedNote) {
      els.kpiSavedNote.textContent = `（共節省 ${d.totalItems} 份餐點差額）`;
    }
    if (els.kpiRescuedCount) els.kpiRescuedCount.textContent = String(d.totalItems);
    if (els.kpiPoints) els.kpiPoints.textContent = String(d.currentPoints);

    if (els.jumpVouchersBtn) {
      els.jumpVouchersBtn.textContent = `可兌換 ${d.affordableCount} 張超商優惠券`;
    }

    const capPct = Math.min(100, Math.round((d.weeklyCapUsed / d.weeklyCapMax) * 100));
    if (els.capProgressFill) els.capProgressFill.style.width = `${capPct}%`;
    if (els.capStatusText) {
      els.capStatusText.textContent = `每週集點上限：${d.weeklyCapUsed}/${d.weeklyCapMax} 次`;
    }

    if (els.tabRecordsBtn) {
      els.tabRecordsBtn.textContent = `省錢記帳明細 (${d.totalItems})`;
    }
    if (els.tabVouchersBtn) {
      els.tabVouchersBtn.textContent = `點數兌換專區 (${d.vouchers.length})`;
    }

    // Achievement card preview
    const rankInfo = d.rankInfo || ui.getRankProgress?.(d.lifetimeRescued || d.totalItems);
    if (els.cardEyebrow) els.cardEyebrow.textContent = `${d.shortLabel} · MY FOOD RESCUE`;
    if (els.cardMascotWrap && rankInfo && ui.renderRankMascotSvg) {
      els.cardMascotWrap.innerHTML = ui.renderRankMascotSvg(rankInfo.currentTier.id);
    }
    if (els.cardRankTitle) {
      els.cardRankTitle.textContent = rankInfo ? rankInfo.currentTier.title : d.rankTitle;
    }
    if (els.cardSavedAmount) els.cardSavedAmount.textContent = formatMoney(d.totalSaved);
    if (els.cardRescuedPill) {
      els.cardRescuedPill.textContent = `已搶救 ${d.totalItems} 份即期美味`;
    }
  }

  function renderRankModal() {
    if (!els.rankModalBody || !state.ledger) return;
    const rankInfo =
      state.ledger.rankInfo || ui.getRankProgress?.(state.ledger.lifetimeRescued || 0);
    if (!rankInfo) return;

    const { lifetimeRescued, currentTier, nextTier, remainingToNext, progressPct, tiers } = rankInfo;
    const hintText = nextTier
      ? `再搶救 ${remainingToNext} 份即可升級「${escapeHtml(nextTier.title)}」（解鎖${escapeHtml(nextTier.objectName)}）`
      : "已達最高等級！感謝你持續守護每一份好食物";

    const progressCaption = nextTier
      ? `歷來累積搶救 ${lifetimeRescued} / ${nextTier.minItems} 份`
      : `歷來累積搶救 ${lifetimeRescued} 份（已達最高階）`;

    const tiersHtml = tiers
      .map((tier) => {
        const isCurrent = tier.id === currentTier.id;
        const isUnlocked = lifetimeRescued >= tier.minItems;
        const rowCls = isCurrent ? "is-current" : isUnlocked ? "is-unlocked" : "is-locked";
        const diff = Math.max(0, tier.minItems - lifetimeRescued);
        const statusHtml = isCurrent
          ? `<span class="rank-tier-status is-current">目前等級</span>`
          : isUnlocked
          ? `<span class="rank-tier-status is-unlocked">✓ 已達成</span>`
          : `<span class="rank-tier-status is-locked">🔒 差 ${diff} 份</span>`;

        return `
          <div class="rank-tier-row ${rowCls}">
            <div class="rank-tier-icon" aria-hidden="true">
              ${ui.renderRankMascotSvg(tier.id)}
            </div>
            <div class="rank-tier-info">
              <div class="rank-tier-name-row">
                <span class="rank-tier-lv">Lv.${tier.level}</span>
                <span class="rank-tier-name">${escapeHtml(tier.title)}</span>
                <span class="rank-tier-object">· ${escapeHtml(tier.objectName)}</span>
              </div>
              <p class="rank-tier-range">歷來累積 ${escapeHtml(tier.rangeLabel)}</p>
            </div>
            ${statusHtml}
          </div>
        `;
      })
      .join("");

    els.rankModalBody.innerHTML = `
      <div class="rank-summary-box">
        <div class="rank-summary-top">
          <div class="rank-summary-mascot" aria-hidden="true">
            ${ui.renderRankMascotSvg(currentTier.id)}
          </div>
          <div class="rank-summary-meta">
            <p class="rank-summary-eyebrow">目前等級 · Lv.${currentTier.level}</p>
            <h3 class="rank-summary-title">${escapeHtml(currentTier.title)}</h3>
            <p class="rank-summary-count">${progressCaption}</p>
          </div>
        </div>
        <div class="rank-progress-bar" aria-hidden="true">
          <div class="rank-progress-fill" style="width: ${progressPct}%;"></div>
        </div>
        <p class="rank-progress-hint">${hintText}</p>
      </div>

      <div class="rank-tiers-list" role="list">
        ${tiersHtml}
      </div>

      <p class="rank-modal-note">
        等級依歷來累積搶救份數計算（只升不降），帳本手動記帳與社群同步通報皆會計入。
      </p>
    `;
  }

  function openRankModal() {
    if (!els.rankModal) return;
    renderRankModal();
    els.rankModal.hidden = false;
  }

  function closeRankModal() {
    if (!els.rankModal) return;
    els.rankModal.hidden = true;
  }

  function renderRecordsTable() {
    const d = state.ledger;
    if (!d || !els.tbody) return;

    const totalPages = Math.max(1, Math.ceil(d.records.length / PAGE_SIZE));
    state.currentPage = Math.min(totalPages, Math.max(1, state.currentPage));
    const start = (state.currentPage - 1) * PAGE_SIZE;
    const pageRows = d.records.slice(start, start + PAGE_SIZE);

    if (pageRows.length === 0) {
      els.tbody.innerHTML = `
        <tr>
          <td colspan="4" style="text-align: center; padding: 28px; color: var(--text-muted);">
            這個月份尚未有記帳明細
          </td>
        </tr>
      `;
    } else {
      els.tbody.innerHTML = pageRows
        .map(
          (row) => `
          <tr>
            <td>
              <div class="ledger-date">${escapeHtml(row.dateTime)}</div>
              <div class="ledger-source">${escapeHtml(row.source)}</div>
            </td>
            <td>
              <div class="ledger-store">${escapeHtml(row.storeName)}</div>
              <div class="ledger-item-name">${escapeHtml(row.itemDesc)}</div>
            </td>
            <td>
              <div class="ledger-orig-price">原價 NT$ ${row.originalPrice}</div>
              <div class="ledger-paid-price">→ 實付 NT$ ${row.paidPrice}</div>
            </td>
            <td>
              <div class="ledger-saved-cell">
                <span class="ledger-saved-amount">+ NT$ ${row.savedAmount}</span>
                ${
                  row.isManual
                    ? `<button type="button" class="btn-delete-record" data-delete-manual="${escapeHtml(row.id)}" aria-label="刪除此筆手動記帳" title="刪除此筆紀錄">×</button>`
                    : ""
                }
              </div>
            </td>
          </tr>
        `
        )
        .join("");
    }

    if (els.pageIndicator) {
      els.pageIndicator.textContent = `${state.currentPage} / ${totalPages} 頁`;
    }
    if (els.prevPageBtn) els.prevPageBtn.disabled = state.currentPage <= 1;
    if (els.nextPageBtn) els.nextPageBtn.disabled = state.currentPage >= totalPages;
  }

  function renderVouchers() {
    const d = state.ledger;
    if (!d || !els.vouchersList) return;

    els.vouchersList.innerHTML = d.vouchers
      .map((v) => {
        const canAfford = d.currentPoints >= v.pointsCost;
        const btnText = v.isRedeemed
          ? "已兌換"
          : canAfford
          ? "立即兌換"
          : "點數不足";
        return `
          <div class="voucher-card">
            <div>
              <span class="voucher-badge">${escapeHtml(v.badge)}・${escapeHtml(v.chain)}</span>
              <h3 class="voucher-title">${escapeHtml(v.title)}</h3>
              <p class="voucher-desc">${escapeHtml(v.desc)}</p>
            </div>
            <div class="voucher-action">
              <span class="voucher-cost">${v.pointsCost} 點</span>
              <button
                type="button"
                class="btn-redeem"
                data-voucher-id="${escapeHtml(v.id)}"
                ${v.isRedeemed || !canAfford ? "disabled" : ""}
              >
                ${btnText}
              </button>
            </div>
          </div>
        `;
      })
      .join("");
  }

  function switchTab(tabName) {
    state.activeTab = tabName;
    const isRecords = tabName === "records";
    if (els.tabRecordsBtn) {
      els.tabRecordsBtn.classList.toggle("is-active", isRecords);
      els.tabRecordsBtn.setAttribute("aria-selected", String(isRecords));
    }
    if (els.tabVouchersBtn) {
      els.tabVouchersBtn.classList.toggle("is-active", !isRecords);
      els.tabVouchersBtn.setAttribute("aria-selected", String(!isRecords));
    }
    if (els.panelRecords) els.panelRecords.hidden = !isRecords;
    if (els.panelVouchers) els.panelVouchers.hidden = isRecords;
  }

  function exportCsv() {
    const d = state.ledger;
    if (!d || d.records.length === 0) {
      ui.showToast("目前沒有可匯出的記帳紀錄");
      return;
    }

    const header = ["日期時間", "記帳來源", "門市", "品項", "原價", "實付金額", "省下金額"];
    const rows = d.records.map((r) =>
      [
        r.dateTime,
        r.source,
        r.storeName,
        r.itemDesc,
        r.originalPrice,
        r.paidPrice,
        r.savedAmount,
      ]
        .map((cell) => `"${String(cell).replaceAll('"', '""')}"`)
        .join(",")
    );

    const csvContent = "\uFEFF" + [header.join(","), ...rows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `珍食友善_省錢帳本_${state.monthKey}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    ui.showToast(`已匯出「${d.label}」CSV 記帳紀錄`);
  }

  function downloadAchievementCard() {
    const d = state.ledger;
    if (!d) return;

    const rankInfo = d.rankInfo || ui.getRankProgress?.(d.lifetimeRescued || d.totalItems);
    const activeTitle = rankInfo ? rankInfo.currentTier.title : d.rankTitle;
    const svgMarkup = rankInfo && ui.renderRankMascotSvg ? ui.renderRankMascotSvg(rankInfo.currentTier.id) : "";

    const finishExport = (mascotImg) => {
      const canvas = document.createElement("canvas");
      canvas.width = 720;
      canvas.height = 960;
      const ctx = canvas.getContext("2d");

      // Soft teal background gradient
      const bg = ctx.createLinearGradient(0, 0, 0, 960);
      bg.addColorStop(0, "#eef7f8");
      bg.addColorStop(1, "#dff0f2");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 720, 960);

      // Center white rounded card
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.roundRect(60, 80, 600, 800, 36);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#cde5e8";
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.fillStyle = "#5b939b";
      ctx.font = "700 22px sans-serif";
      ctx.fillText(`${d.shortLabel} · MY FOOD RESCUE`, 360, 165);

      if (mascotImg) {
        ctx.drawImage(mascotImg, 230, 200, 260, 223);
      } else {
        ctx.fillStyle = "#8fd2d9";
        ctx.beginPath();
        ctx.arc(360, 295, 72, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = "#1b2d30";
      ctx.font = "800 34px sans-serif";
      ctx.fillText(activeTitle, 360, 462);

      ctx.fillStyle = "#7c9195";
      ctx.font = "600 24px sans-serif";
      ctx.fillText("本月省下", 360, 520);

      ctx.fillStyle = "#0d5b66";
      ctx.font = "800 68px sans-serif";
      ctx.fillText(formatMoney(d.totalSaved), 360, 602);

      // Pill badge
      ctx.fillStyle = "#8ed3da";
      ctx.beginPath();
      ctx.roundRect(140, 655, 440, 68, 34);
      ctx.fill();
      ctx.fillStyle = "#0f454c";
      ctx.font = "700 28px sans-serif";
      ctx.fillText(`已搶救 ${d.totalItems} 份即期美味`, 360, 698);

      ctx.fillStyle = "#7c9195";
      ctx.font = "500 20px sans-serif";
      ctx.fillText("珍食友善 Food Rescue Friendly", 360, 815);

      const dataUrl = canvas.toDataURL("image/png");
      const link = document.createElement("a");
      link.href = dataUrl;
      link.download = `珍食友善_戰績圖卡_${state.monthKey}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      ui.showToast("已下載戰績圖卡（PNG），快分享到 IG 限時動態吧！");
    };

    if (!svgMarkup) {
      finishExport(null);
      return;
    }

    const img = new Image();
    img.onload = () => finishExport(img);
    img.onerror = () => finishExport(null);
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`;
  }

  function getDefaultDateTimeForMonth(monthKey) {
    if (monthKey === "2026-12") {
      const now = new Date();
      const mm = String(now.getMonth() + 1).padStart(2, "0");
      const dd = String(now.getDate()).padStart(2, "0");
      const hh = String(now.getHours()).padStart(2, "0");
      const min = String(now.getMinutes()).padStart(2, "0");
      return `${mm}/${dd} ${hh}:${min}`;
    }
    if (monthKey === "2026-10") return "10/29 19:45";
    return "11/28 20:15";
  }

  function resolveMonthKeyFromDateTime(rawDateTime, fallbackMonthKey) {
    const text = String(rawDateTime || "").trim();
    if (!text) return { ok: true, monthKey: fallbackMonthKey };

    const match = text.match(/(?:(20\d{2})\s*[-/.年]\s*)?(\d{1,2})\s*[-/.月]\s*(\d{1,2})/);
    if (!match) return { ok: true, monthKey: fallbackMonthKey };

    const year = match[1] || fallbackMonthKey.slice(0, 4);
    const monthNum = Number(match[2]);
    const dayNum = Number(match[3]);
    if (monthNum < 1 || monthNum > 12 || dayNum < 1 || dayNum > 31) {
      return { ok: false, monthKey: fallbackMonthKey, reason: "日期格式不正確，請輸入有效的月／日（例：11/25 19:30）" };
    }

    const candidate = `${year}-${String(monthNum).padStart(2, "0")}`;
    if (!MONTHS_ORDER.includes(candidate)) {
      return { ok: false, monthKey: fallbackMonthKey, reason: "目前僅支援 2026 年 10–12 月帳本，請確認消費月份" };
    }
    return { ok: true, monthKey: candidate };
  }

  function buildCatalog(externalProducts = []) {
    const seen = new Set();
    const list = [];
    const add = (item) => {
      if (!item || !item.name || seen.has(item.name)) return;
      const orig = Number(item.originalPrice || item.price || 0);
      if (orig <= 0) return;
      seen.add(item.name);
      const chain = item.chain === "7-11" ? "7-ELEVEN" : item.chain || "7-ELEVEN";
      const ratio = chain === "全家" || chain === "萊爾富" ? 0.7 : chain === "OK超商" ? 0.6 : 0.65;
      list.push({
        id: item.id,
        name: item.name,
        chain,
        originalPrice: orig,
        salePrice: Number(item.salePrice || Math.round(orig * ratio)),
        imageUrl: item.imageUrl || item.image || "",
        thumbType: item.thumbType || "bento",
      });
    };
    (mockData.rankingCatalog || []).forEach(add);
    externalProducts.forEach(add);
    state.catalogItems = list;
  }

  async function loadManualSupportData() {
    buildCatalog([]);
    try {
      const [storesRaw, productsRaw] = await Promise.all([
        dataService.getGongguanStoresCatalog(),
        dataService.getProductsCatalog(),
      ]);
      state.stores =
        Array.isArray(storesRaw) && storesRaw.length > 0 ? storesRaw : mockData.mapStores || [];
      if (Array.isArray(productsRaw) && productsRaw.length > 0) {
        buildCatalog(productsRaw);
      }
    } catch {
      state.stores = mockData.mapStores || [];
    }
  }

  function populateManualStoreSelect() {
    if (!els.manualStoreSelect || !els.manualStoreSelectWrap || !els.manualStoreCustom) return;

    if (state.manualChain === "其他") {
      els.manualStoreSelectWrap.hidden = true;
      els.manualStoreCustom.hidden = false;
      return;
    }

    els.manualStoreSelectWrap.hidden = false;
    els.manualStoreCustom.hidden = true;

    const matching = state.stores.filter((s) => s.chain === state.manualChain);
    els.manualStoreSelect.innerHTML = matching
      .map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)}</option>`)
      .join("");

    if (matching.length > 0) {
      els.manualStoreSelect.value = matching[0].id;
    }
    ui.refreshCustomSelect(els.manualStoreSelect);
  }

  function setManualChain(chain) {
    state.manualChain = chain;
    if (els.manualChainPills) {
      els.manualChainPills.querySelectorAll("[data-chain]").forEach((btn) => {
        btn.classList.toggle("is-active", btn.dataset.chain === chain);
      });
    }
    if (state.manualRatio !== "custom") {
      if (chain === "全家") {
        setManualDiscount("0.7", "友善食光 7折");
      } else if (chain === "萊爾富") {
        setManualDiscount("0.7", "惜福食堂 7折");
      } else if (chain === "OK超商") {
        setManualDiscount("0.6", "OK珍食 6折");
      } else if (chain === "7-ELEVEN") {
        setManualDiscount("0.65", "i珍食 65折");
      } else {
        setManualDiscount("0.6", "惜食 6折");
      }
    }
    populateManualStoreSelect();
  }

  function setManualDiscount(ratio, label) {
    state.manualRatio = ratio;
    state.manualDiscountLabel = label;
    if (els.manualDiscountPills) {
      els.manualDiscountPills.querySelectorAll("[data-ratio]").forEach((btn) => {
        btn.classList.toggle("is-active", btn.dataset.ratio === ratio);
      });
    }
    recalcManualPrices();
  }

  function updateManualSavedPreview() {
    const orig = Math.max(0, Number(els.manualOrigPrice.value) || 0);
    const sale = Math.max(0, Number(els.manualSalePrice.value) || 0);
    const saved = Math.max(0, orig - sale);
    els.manualSavedPreview.textContent = `+ NT$ ${saved.toLocaleString("en-US")}`;
  }

  function recalcManualPrices() {
    const orig = Math.max(0, Number(els.manualOrigPrice.value) || 0);
    if (state.manualRatio !== "custom" && orig > 0) {
      els.manualSalePrice.value = String(Math.round(orig * Number(state.manualRatio)));
    }
    updateManualSavedPreview();
  }

  function applyManualProduct(item) {
    state.selectedProduct = item;
    els.manualFoodInput.value = item.name;
    els.manualOrigPrice.value = String(item.originalPrice);

    const supportedChains = new Set(["7-ELEVEN", "全家", "萊爾富", "OK超商"]);
    const targetChain = supportedChains.has(item.chain) ? item.chain : "其他";
    if (targetChain === "全家") {
      setManualDiscount("0.7", "友善食光 7折");
    } else if (targetChain === "萊爾富") {
      setManualDiscount("0.7", "惜福食堂 7折");
    } else if (targetChain === "OK超商") {
      setManualDiscount("0.6", "OK珍食 6折");
    } else if (targetChain === "7-ELEVEN") {
      setManualDiscount("0.65", "i珍食 65折");
    } else {
      setManualDiscount("0.6", "惜食 6折");
    }
    setManualChain(targetChain);
    els.manualSalePrice.value = String(item.salePrice);
    updateManualSavedPreview();
  }

  function renderManualAutocomplete(query) {
    const q = query.trim().toLowerCase();
    if (!q) {
      els.manualFoodAc.classList.remove("is-open");
      els.manualFoodAc.innerHTML = "";
      return;
    }

    const matches = state.catalogItems
      .filter((item) => item.name.toLowerCase().includes(q) || item.chain.toLowerCase().includes(q))
      .slice(0, 8);

    if (matches.length === 0) {
      els.manualFoodAc.classList.remove("is-open");
      els.manualFoodAc.innerHTML = "";
      return;
    }

    els.manualFoodAc.innerHTML = matches
      .map(
        (item) => `
        <button type="button" class="manual-ac-option" role="option" data-ac-id="${escapeHtml(item.id)}">
          <span><strong>${escapeHtml(item.chain)}</strong>・${escapeHtml(item.name)}</span>
          <span style="color: var(--color-primary); font-weight: 700;">原價 NT$ ${item.originalPrice}</span>
        </button>
      `
      )
      .join("");
    els.manualFoodAc.classList.add("is-open");
  }

  function openManualModal() {
    if (!els.manualModal) return;
    state.selectedProduct = null;
    els.manualFoodInput.value = "";
    els.manualOrigPrice.value = "";
    els.manualSalePrice.value = "";
    els.manualStoreCustom.value = "";
    if (els.manualMonthBadge) {
      els.manualMonthBadge.textContent = state.ledger?.shortLabel || state.monthKey.replace("-", " / ");
    }
    els.manualDatetimeInput.value = getDefaultDateTimeForMonth(state.monthKey);

    setManualChain("7-ELEVEN");
    setManualDiscount("0.65", "i珍食 65折");
    updateManualSavedPreview();

    els.manualModal.hidden = false;
    els.manualFoodInput.focus();
  }

  function closeManualModal() {
    if (!els.manualModal) return;
    els.manualModal.hidden = true;
    els.manualFoodAc?.classList.remove("is-open");
  }

  async function handleManualSubmit(e) {
    e.preventDefault();
    const foodName = els.manualFoodInput.value.trim();
    const originalPrice = Math.round(Number(els.manualOrigPrice.value) || 0);
    const paidPrice = Math.round(Number(els.manualSalePrice.value) || 0);

    if (!foodName) {
      ui.showToast("請輸入食品品項名稱");
      els.manualFoodInput.focus();
      return;
    }
    if (originalPrice <= 0) {
      ui.showToast("請輸入有效的商品原價");
      els.manualOrigPrice.focus();
      return;
    }
    if (els.manualSalePrice.value.trim() === "" || paidPrice <= 0 || paidPrice > originalPrice) {
      ui.showToast("實付金額需大於 0 且不高於商品原價");
      els.manualSalePrice.focus();
      return;
    }

    const rawDateTime = els.manualDatetimeInput.value.trim();
    const resolvedDate = resolveMonthKeyFromDateTime(rawDateTime, state.monthKey);
    if (!resolvedDate.ok) {
      ui.showToast(resolvedDate.reason);
      els.manualDatetimeInput.focus();
      return;
    }

    const prevMonthKey = state.monthKey;
    const monthKey = resolvedDate.monthKey;
    const dateTime = rawDateTime || getDefaultDateTimeForMonth(monthKey);

    let storeName = els.manualStoreCustom.value.trim();
    let storeId = "custom-store";
    let district = "大安區";
    if (state.manualChain !== "其他") {
      const chosen = state.stores.find((s) => s.id === els.manualStoreSelect.value) || state.stores[0];
      storeName = chosen ? chosen.name : `${state.manualChain} 公館門市`;
      storeId = chosen ? chosen.id : "711-261371";
      district = chosen && chosen.address?.includes("中正區") ? "中正區" : "大安區";
    } else if (!storeName) {
      storeName = "全聯福利中心 大安和平店";
    }

    const itemDesc = `${foodName} (${state.manualDiscountLabel})`;
    const saved = Math.max(0, originalPrice - paidPrice);

    await dataService.addManualLedgerEntry({
      monthKey,
      dateTime,
      storeName,
      storeId,
      district,
      chain: state.manualChain === "其他" ? "7-ELEVEN" : state.manualChain,
      foodName,
      foodId: state.selectedProduct?.id || `manual-${Date.now()}`,
      imageUrl: state.selectedProduct?.imageUrl || "assets/foods/se_yakitori_bento.png",
      thumbType: state.selectedProduct?.thumbType || "bento",
      itemDesc,
      originalPrice,
      paidPrice,
      alsoPostToCommunity: false,
    });

    closeManualModal();
    switchTab("records");
    await loadMonth(monthKey);
    const monthSwitchNote =
      monthKey !== prevMonthKey ? `（已自動切換至 ${monthKey.replace("-", " 年 ")} 月）` : "";
    ui.showToast(`已記帳「${foodName}」，省下 NT$ ${saved}（+10 惜食點數）${monthSwitchNote}`);
  }

  async function loadMonth(monthKey) {
    state.monthKey = monthKey;
    state.currentPage = 1;
    state.ledger = await dataService.getSavingsLedger(monthKey);
    syncMonthControls();
    renderSummaryAndPreview();
    renderRecordsTable();
    renderVouchers();
  }

  function bindEvents() {
    if (els.prevMonthBtn) {
      els.prevMonthBtn.addEventListener("click", () => {
        const idx = MONTHS_ORDER.indexOf(state.monthKey);
        if (idx > 0) loadMonth(MONTHS_ORDER[idx - 1]);
      });
    }

    if (els.nextMonthBtn) {
      els.nextMonthBtn.addEventListener("click", () => {
        const idx = MONTHS_ORDER.indexOf(state.monthKey);
        if (idx < MONTHS_ORDER.length - 1) loadMonth(MONTHS_ORDER[idx + 1]);
      });
    }

    if (els.monthSelect) {
      els.monthSelect.addEventListener("change", (e) => {
        loadMonth(e.target.value);
      });
    }

    [els.tabRecordsBtn, els.tabVouchersBtn].forEach((btn) => {
      if (!btn) return;
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    if (els.jumpVouchersBtn) {
      els.jumpVouchersBtn.addEventListener("click", () => {
        switchTab("vouchers");
        els.panelVouchers?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });
    }

    if (els.prevPageBtn) {
      els.prevPageBtn.addEventListener("click", () => {
        if (state.currentPage > 1) {
          state.currentPage -= 1;
          renderRecordsTable();
        }
      });
    }

    if (els.nextPageBtn) {
      els.nextPageBtn.addEventListener("click", () => {
        state.currentPage += 1;
        renderRecordsTable();
      });
    }

    if (els.vouchersList) {
      els.vouchersList.addEventListener("click", async (e) => {
        const btn = e.target.closest("[data-voucher-id]");
        if (!btn) return;
        const res = await dataService.redeemRewardVoucher(btn.dataset.voucherId);
        if (!res.ok) {
          ui.showToast(res.message);
          return;
        }
        ui.showToast(`兌換成功！優惠券序號：${res.code}`);
        await loadMonth(state.monthKey);
      });
    }

    if (els.syncBtn) {
      els.syncBtn.addEventListener("click", async () => {
        await loadMonth(state.monthKey);
        ui.showToast("已與社群通報紀錄完成同步");
      });
    }

    if (els.exportCsvBtn) {
      els.exportCsvBtn.addEventListener("click", exportCsv);
    }

    if (els.downloadCardBtn) {
      els.downloadCardBtn.addEventListener("click", downloadAchievementCard);
    }

    if (els.openRankInfoBtn) {
      els.openRankInfoBtn.addEventListener("click", openRankModal);
    }
    if (els.rankCloseBtn) {
      els.rankCloseBtn.addEventListener("click", closeRankModal);
    }
    if (els.rankModal) {
      els.rankModal.addEventListener("click", (e) => {
        if (e.target === els.rankModal) closeRankModal();
      });
    }

    // 手動記帳表與彈窗事件
    if (els.tbody) {
      els.tbody.addEventListener("click", async (e) => {
        const delBtn = e.target.closest("[data-delete-manual]");
        if (!delBtn) return;
        if (!global.confirm("確定要刪除這筆手動記帳紀錄嗎？刪除後將同步扣除本月省錢與點數統計。")) {
          return;
        }
        await dataService.deleteManualLedgerEntry(delBtn.dataset.deleteManual);
        await loadMonth(state.monthKey);
        ui.showToast("已刪除該筆手動記帳紀錄");
      });
    }

    if (els.openManualBtn) {
      els.openManualBtn.addEventListener("click", openManualModal);
    }
    if (els.manualCloseBtn) {
      els.manualCloseBtn.addEventListener("click", closeManualModal);
    }
    if (els.manualCancelBtn) {
      els.manualCancelBtn.addEventListener("click", closeManualModal);
    }
    if (els.manualModal) {
      els.manualModal.addEventListener("click", (e) => {
        if (e.target === els.manualModal) closeManualModal();
      });
    }
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (els.manualModal && !els.manualModal.hidden) closeManualModal();
        if (els.rankModal && !els.rankModal.hidden) closeRankModal();
      }
    });

    if (els.manualFoodInput) {
      els.manualFoodInput.addEventListener("input", () => {
        state.selectedProduct = null;
        renderManualAutocomplete(els.manualFoodInput.value);
      });
    }

    if (els.manualFoodAc) {
      els.manualFoodAc.addEventListener("click", (e) => {
        const opt = e.target.closest("[data-ac-id]");
        if (!opt) return;
        const found = state.catalogItems.find((item) => item.id === opt.dataset.acId);
        if (found) applyManualProduct(found);
        els.manualFoodAc.classList.remove("is-open");
      });
    }

    document.addEventListener("click", (e) => {
      if (!e.target.closest(".manual-ac-wrap")) {
        els.manualFoodAc?.classList.remove("is-open");
      }
    });

    if (els.manualChainPills) {
      els.manualChainPills.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-chain]");
        if (btn) setManualChain(btn.dataset.chain);
      });
    }

    if (els.manualDiscountPills) {
      els.manualDiscountPills.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-ratio]");
        if (btn) setManualDiscount(btn.dataset.ratio, btn.dataset.label);
      });
    }

    if (els.manualOrigPrice) {
      els.manualOrigPrice.addEventListener("input", recalcManualPrices);
    }

    if (els.manualSalePrice) {
      els.manualSalePrice.addEventListener("input", () => {
        if (state.manualRatio !== "custom") {
          setManualDiscount("custom", "自訂優惠");
        } else {
          updateManualSavedPreview();
        }
      });
    }

    if (els.manualForm) {
      els.manualForm.addEventListener("submit", handleManualSubmit);
    }
  }

  async function init() {
    cacheElements();
    bindEvents();
    await Promise.all([loadMonth(state.monthKey), loadManualSupportData()]);
    const params = new URLSearchParams(window.location.search);
    if (params.get("openRank") === "1") {
      openRankModal();
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})(window);
