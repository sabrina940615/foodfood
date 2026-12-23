/**
 * 珍食友善 (Food Rescue Friendly) - 發布社群與 AI / 手動辨識控制器
 */

(function (global) {
  const { dataService, mockData, ui } = global.FoodRescue;

  const AI_QUOTA_STORAGE_KEY = "food_rescue_ai_quota_v1";
  const AI_DAILY_LIMIT = 3;

  // 3 款指定 Demo 測試圖片特徵（支援瀏覽器下載後更名/重複下載仍精準辨識）
  const DEMO_IMAGE_PROFILES = [
    {
      id: "se-yakitori-bento",
      name: "台北鳥喜握便當-炙燒雞腿丼",
      chain: "7-ELEVEN",
      discountValue: "0.65",
      originalPrice: 59,
      salePrice: 38,
      thumbType: "onigiri",
      imageUrl: "assets/foods/se_yakitori_bento.png",
      sha256: "cdf1b6b333ac53a43f7952b488d542412da8615ea45b221f702b53c44c8285a9",
      byteSize: 72363,
      keywords: ["yakitori", "鳥喜", "炙燒雞腿丼", "握便當"],
    },
    {
      id: "fm-chicken-breast",
      name: "鐵板黑胡椒嫩雞胸",
      chain: "全家",
      discountValue: "0.7",
      originalPrice: 59,
      salePrice: 41,
      thumbType: "bento",
      imageUrl: "assets/foods/fm_chicken_breast.jpg",
      sha256: "9b2368d8c9e82f6898602eb38347041abc36a77a2d73dc1be5c1e9342db9bf75",
      byteSize: 13722,
      keywords: ["chicken_breast", "黑胡椒", "嫩雞胸", "雞胸"],
    },
    {
      id: "se-blueberry-sandwich",
      name: "藍莓乳酪三明治",
      chain: "7-ELEVEN",
      discountValue: "0.65",
      originalPrice: 29,
      salePrice: 19,
      thumbType: "bento",
      imageUrl: "assets/foods/se_blueberry_sandwich.png",
      sha256: "c14fbd5cdd02bcd06543f2fd8b9f4cd5d6fa59fa52efa93aa669638a2fd7740d",
      byteSize: 38340,
      keywords: ["blueberry", "藍莓乳酪", "三明治"],
    },
  ];

  const state = {
    isAnonymous: true,
    profileNickname: "台大公館惜食超人",
    chain: "7-ELEVEN",
    discountRatio: "0.65",
    stockCount: 3,
    uploadedDataUrl: "",
    uploadedFileName: "",
    matchedFood: null,
    inputMode: "idle", // "idle" | "ai" | "catalog" | "manual"
    stores: [],
    catalogItems: [],
  };

  const els = {};

  function cacheElements() {
    els.form = document.getElementById("community-post-form");
    els.btnReal = document.getElementById("btn-identity-real");
    els.btnAnon = document.getElementById("btn-identity-anon");
    els.dropzone = document.getElementById("upload-dropzone");
    els.fileInput = document.getElementById("photo-file-input");
    els.quotaPill = document.getElementById("ai-quota-pill");
    els.btnResetQuota = document.getElementById("btn-reset-quota");
    els.filePill = document.getElementById("uploaded-file-pill");
    els.fileThumb = document.getElementById("uploaded-file-thumb");
    els.fileName = document.getElementById("uploaded-file-name");
    els.fileStatus = document.getElementById("uploaded-file-status");
    els.btnRemovePhoto = document.getElementById("btn-remove-photo");
    els.foodNameInput = document.getElementById("food-name-input");
    els.foodModeBadge = document.getElementById("food-mode-badge");
    els.foodAutocompleteMenu = document.getElementById("food-autocomplete-menu");
    els.origPriceInput = document.getElementById("original-price-input");
    els.salePriceInput = document.getElementById("sale-price-input");
    els.savedAmountDisplay = document.getElementById("saved-amount-display");
    els.chainPills = document.getElementById("post-chain-pills");
    els.storeSelect = document.getElementById("post-store");
    els.btnStockMinus = document.getElementById("btn-stock-minus");
    els.btnStockPlus = document.getElementById("btn-stock-plus");
    els.stockCountValue = document.getElementById("stock-count-value");
    els.discountPills = document.getElementById("post-discount-pills");
    els.commentInput = document.getElementById("post-comment-input");
    els.syncCheckbox = document.getElementById("sync-ledger-checkbox");
    els.btnCancel = document.getElementById("btn-post-cancel");
  }

  function escapeHtml(str) {
    return String(str)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  function getTodayKey() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function getAiQuota() {
    const today = getTodayKey();
    try {
      const raw = localStorage.getItem(AI_QUOTA_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.date === today && typeof parsed.used === "number") {
          const used = Math.min(AI_DAILY_LIMIT, Math.max(0, parsed.used));
          return { used, limit: AI_DAILY_LIMIT, remaining: AI_DAILY_LIMIT - used };
        }
      }
    } catch {
      // ignore storage errors
    }
    return { used: 0, limit: AI_DAILY_LIMIT, remaining: AI_DAILY_LIMIT };
  }

  function saveAiQuotaUsed(usedCount) {
    try {
      localStorage.setItem(
        AI_QUOTA_STORAGE_KEY,
        JSON.stringify({ date: getTodayKey(), used: Math.min(AI_DAILY_LIMIT, Math.max(0, usedCount)) })
      );
    } catch {
      // ignore storage errors
    }
  }

  function consumeAiQuota() {
    const quota = getAiQuota();
    const nextUsed = Math.min(AI_DAILY_LIMIT, quota.used + 1);
    saveAiQuotaUsed(nextUsed);
    renderAiQuotaUI();
    return getAiQuota();
  }

  function resetAiQuota() {
    saveAiQuotaUsed(0);
    renderAiQuotaUI();
    ui.showToast("已重設今日免費 AI 辨識次數（3 / 3 次）");
  }

  function renderAiQuotaUI() {
    const { remaining, limit } = getAiQuota();
    const isExhausted = remaining <= 0;

    if (els.quotaPill) {
      els.quotaPill.classList.toggle("is-exhausted", isExhausted);
      els.quotaPill.textContent = isExhausted
        ? `✦ AI 已達上限（0/${limit}），請於下方手動輸入`
        : `✦ AI 自動識別（剩 ${remaining}/${limit}）`;
    }

    updateFoodInputModeUI();
  }

  function updateFoodInputModeUI() {
    const { remaining } = getAiQuota();
    const isExhausted = remaining <= 0;

    if (!els.foodModeBadge || !els.foodNameInput) return;

    if (state.inputMode === "ai") {
      els.foodModeBadge.hidden = false;
      els.foodModeBadge.classList.remove("is-manual");
      els.foodModeBadge.textContent = "✦ AI 已帶入";
      els.foodNameInput.classList.remove("is-manual-highlight");
      return;
    }

    if (state.inputMode === "catalog") {
      els.foodModeBadge.hidden = false;
      els.foodModeBadge.classList.remove("is-manual");
      els.foodModeBadge.textContent = "資料庫已帶入";
      els.foodNameInput.classList.remove("is-manual-highlight");
      return;
    }

    if (isExhausted || state.inputMode === "manual") {
      els.foodModeBadge.hidden = false;
      els.foodModeBadge.classList.add("is-manual");
      els.foodModeBadge.textContent = "改為手動／搜尋帶入";
      els.foodNameInput.classList.add("is-manual-highlight");
      return;
    }

    els.foodModeBadge.hidden = true;
    els.foodNameInput.classList.remove("is-manual-highlight");
  }

  function renderSavingsAmount() {
    const orig = Math.max(0, Number(els.origPriceInput.value) || 0);
    const sale = Math.max(0, Number(els.salePriceInput.value) || 0);
    const saved = Math.max(0, orig - sale);
    els.savedAmountDisplay.textContent = `+ NT$ ${saved.toLocaleString("en-US")}`;
  }

  function setDiscountRatio(ratioStr) {
    state.discountRatio = ratioStr;
    if (els.discountPills) {
      els.discountPills.querySelectorAll("[data-ratio]").forEach((btn) => {
        btn.classList.toggle("is-active", btn.dataset.ratio === ratioStr);
      });
    }
    applyDiscountCalculation();
  }

  function applyDiscountCalculation() {
    const ratioStr = state.discountRatio;
    if (ratioStr === "custom") {
      renderSavingsAmount();
      return;
    }
    const orig = Math.max(0, Number(els.origPriceInput.value) || 0);
    if (orig > 0) {
      const ratio = Number(ratioStr);
      els.salePriceInput.value = String(Math.round(orig * ratio));
    }
    renderSavingsAmount();
  }

  function setIdentity(isAnon) {
    state.isAnonymous = isAnon;
    els.btnAnon.classList.toggle("is-active", isAnon);
    els.btnReal.classList.toggle("is-active", !isAnon);
    els.btnAnon.setAttribute("aria-pressed", String(isAnon));
    els.btnReal.setAttribute("aria-pressed", String(!isAnon));
  }

  function extractRoadHint(address) {
    if (!address) return "";
    const match = address.match(/(?:大安區|中正區)([^0-9巷弄號]+段|[^0-9巷弄號]+路|[^0-9巷弄號]+街)/);
    return match ? match[1] : "";
  }

  function normalizeStores(rawList) {
    return rawList.map((s) => {
      const addr = s.address || "";
      const district = s.district || (addr.includes("中正區") ? "中正區" : "大安區");
      const chain = s.chain === "7-11" ? "7-ELEVEN" : s.chain || "7-ELEVEN";
      const cleanShort = (s.shortLabel || s.name || "")
        .replace(/^(7-11|全家便利商店|全家|萊爾富|OK超商|OK)\s*/i, "");
      const roadHint = extractRoadHint(addr);
      const displayLabel = roadHint
        ? `${district}・${cleanShort}（${roadHint}）`
        : `${district}・${cleanShort}`;

      return {
        id: s.id,
        name: s.name,
        shortLabel: s.shortLabel || cleanShort,
        displayLabel,
        chain,
        district,
        address: addr,
      };
    });
  }

  function populateStoreSelect(preferredStoreId = null) {
    const candidates = state.stores.filter((store) => store.chain === state.chain);

    els.storeSelect.innerHTML = candidates
      .map((store) => `<option value="${escapeHtml(store.id)}">${escapeHtml(store.displayLabel)}</option>`)
      .join("");

    if (preferredStoreId && candidates.some((s) => s.id === preferredStoreId)) {
      els.storeSelect.value = preferredStoreId;
    } else if (candidates.length > 0) {
      els.storeSelect.value = candidates[0].id;
    }

    ui.refreshCustomSelect(els.storeSelect);
  }

  const VALID_CHAINS = new Set(["7-ELEVEN", "全家", "萊爾富", "OK超商"]);

  function setChain(chain, preferredStoreId = null) {
    if (!chain || !VALID_CHAINS.has(chain)) return;
    state.chain = chain;
    if (els.chainPills) {
      els.chainPills.querySelectorAll("[data-chain]").forEach((btn) => {
        btn.classList.toggle("is-active", btn.dataset.chain === chain);
      });
    }
    populateStoreSelect(preferredStoreId);
  }

  async function loadStores() {
    try {
      const rawStores = await dataService.getGongguanStoresCatalog();
      if (Array.isArray(rawStores) && rawStores.length > 0) {
        state.stores = normalizeStores(rawStores);
      } else {
        state.stores = normalizeStores(mockData.mapStores || []);
      }
    } catch {
      state.stores = normalizeStores(mockData.mapStores || []);
    }

    setChain("7-ELEVEN", "711-283094");
  }

  function buildCatalogList(externalProducts = []) {
    const seenNames = new Set();
    const list = [];

    const pushItem = (item) => {
      if (!item || !item.name || seenNames.has(item.name)) return;
      const orig = Number(item.originalPrice || item.price || 0);
      if (orig <= 0) return;
      seenNames.add(item.name);
      const chain = item.chain === "7-11" ? "7-ELEVEN" : item.chain || "7-ELEVEN";
      const ratio = chain === "全家" || chain === "萊爾富" ? 0.7 : chain === "OK超商" ? 0.6 : 0.65;
      list.push({
        id: item.id,
        name: item.name,
        chain,
        originalPrice: orig,
        salePrice: Number(item.salePrice || Math.round(orig * ratio)),
        discountValue: String(ratio),
        thumbType: item.thumbType || "bento",
        imageUrl: item.imageUrl || item.image || "",
      });
    };

    DEMO_IMAGE_PROFILES.forEach(pushItem);
    (mockData.rankingCatalog || []).forEach(pushItem);
    externalProducts.forEach(pushItem);

    state.catalogItems = list;
  }

  async function loadProductCatalog() {
    buildCatalogList([]);
    try {
      const fullCatalog = await dataService.getProductsCatalog();
      if (Array.isArray(fullCatalog) && fullCatalog.length > 0) {
        buildCatalogList(fullCatalog);
      }
    } catch {
      // 若讀取完整 JSON 失敗則維持內建精選商品目錄
    }
  }

  function selectChainAndStore(chain) {
    if (!chain || !VALID_CHAINS.has(chain)) return;
    if (state.chain !== chain) {
      setChain(chain);
    }
  }

  function applyProductToForm(product, sourceMode) {
    state.matchedFood = product;
    state.inputMode = sourceMode;

    els.foodNameInput.value = product.name;
    els.origPriceInput.value = String(product.originalPrice);

    const defaultRatio =
      product.chain === "全家" || product.chain === "萊爾富"
        ? "0.7"
        : product.chain === "OK超商"
        ? "0.6"
        : "0.65";
    const discountVal = product.discountValue || defaultRatio;
    setDiscountRatio(discountVal);

    els.salePriceInput.value = String(
      product.salePrice || Math.round(product.originalPrice * Number(discountVal))
    );

    selectChainAndStore(product.chain);
    renderSavingsAmount();
    updateFoodInputModeUI();
  }

  function renderAutocomplete(query, forceShow = false) {
    const keyword = query.trim().toLowerCase();
    let matches = [];

    if (!keyword && forceShow) {
      matches = state.catalogItems.slice(0, 8);
    } else if (keyword) {
      matches = state.catalogItems
        .filter(
          (item) =>
            item.name.toLowerCase().includes(keyword) || item.chain.toLowerCase().includes(keyword)
        )
        .slice(0, 10);
    }

    if (matches.length === 0) {
      els.foodAutocompleteMenu.classList.remove("is-open");
      els.foodAutocompleteMenu.innerHTML = "";
      return;
    }

    els.foodAutocompleteMenu.innerHTML = matches
      .map(
        (item) => `
        <button type="button" class="food-ac-item" role="option" data-item-id="${escapeHtml(item.id)}">
          <span class="food-ac-left">
            <span class="food-ac-chain">${escapeHtml(item.chain)}</span>
            <span class="food-ac-name">${escapeHtml(item.name)}</span>
          </span>
          <span class="food-ac-price">原價 NT$ ${item.originalPrice}</span>
        </button>
      `
      )
      .join("");

    els.foodAutocompleteMenu.classList.add("is-open");
  }

  async function computeSha256(file) {
    if (!global.crypto || !global.crypto.subtle) return "";
    try {
      const buffer = await file.arrayBuffer();
      const digest = await global.crypto.subtle.digest("SHA-256", buffer);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    } catch {
      return "";
    }
  }

  function compressImageToDataUrl(file, maxEdge = 640, quality = 0.8) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, maxEdge / Math.max(img.width, img.height));
          const targetW = Math.max(1, Math.round(img.width * scale));
          const targetH = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement("canvas");
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext("2d");
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, targetW, targetH);
          ctx.drawImage(img, 0, 0, targetW, targetH);
          resolve(canvas.toDataURL("image/jpeg", quality));
        };
        img.onerror = () => resolve(String(reader.result || ""));
        img.src = String(reader.result || "");
      };
      reader.onerror = () => resolve("");
      reader.readAsDataURL(file);
    });
  }

  function findMatchingProductByFile(file, sha256) {
    // 1. 以 SHA-256 精準比對 3 款 Demo 圖片
    if (sha256) {
      const byHash = DEMO_IMAGE_PROFILES.find((item) => item.sha256 === sha256);
      if (byHash) return byHash;
    }

    // 2. 以精確檔案位元組比對（支援任何更名或重新儲存）
    const bySize = DEMO_IMAGE_PROFILES.find((item) => item.byteSize === file.size);
    if (bySize) return bySize;

    // 3. 以檔名關鍵字比對 Demo 與站內商品資料庫
    const lowerName = (file.name || "").toLowerCase();
    const byDemoKw = DEMO_IMAGE_PROFILES.find((item) =>
      item.keywords.some((kw) => lowerName.includes(kw.toLowerCase()))
    );
    if (byDemoKw) return byDemoKw;

    const cleanStem = lowerName.replace(/\.[a-z0-9]+$/i, "").replace(/[_()\-\d\s]+/g, "");
    if (cleanStem.length >= 2) {
      return (
        state.catalogItems.find((item) => {
          const itemLower = item.name.toLowerCase();
          return itemLower.includes(cleanStem) || cleanStem.includes(itemLower.slice(0, 4));
        }) || null
      );
    }

    return null;
  }

  /**
   * 預留 AI 影像識別介面（Demo 階段為本地資料庫比對，未來可替換為 fetch('/api/recognize-food')）
   */
  async function recognizeFoodImage(file, sha256) {
    await new Promise((resolve) => setTimeout(resolve, 680));
    return findMatchingProductByFile(file, sha256);
  }

  async function handleSelectedFile(file) {
    if (!file) return;
    const isImage =
      (file.type && file.type.startsWith("image/")) ||
      /\.(png|jpe?g|webp|gif)$/i.test(file.name || "");
    if (!isImage) {
      ui.showToast("請選擇 JPG、PNG 或 WebP 格式的商品照片");
      return;
    }

    state.uploadedFileName = file.name;
    const [sha256, dataUrl] = await Promise.all([
      computeSha256(file),
      compressImageToDataUrl(file),
    ]);

    state.uploadedDataUrl = dataUrl;
    els.fileThumb.src = dataUrl;
    els.fileName.textContent = file.name;
    els.filePill.classList.remove("is-hidden");

    const quota = getAiQuota();

    if (quota.remaining <= 0) {
      state.inputMode = "manual";
      els.fileStatus.className = "uploaded-file-status is-manual";
      els.fileStatus.textContent =
        "📎 已附圖（今日 AI 免費識別已達 3 次上限，請於下方搜尋商品或手動輸入價格）";
      updateFoodInputModeUI();
      els.foodNameInput.focus();
      renderAutocomplete(els.foodNameInput.value, true);
      ui.showToast("今日 AI 免費次數已用完，已自動切換為手動輸入／資料庫搜尋");
      return;
    }

    // 執行 AI 影像辨識流程
    els.dropzone.classList.add("is-scanning");
    els.fileStatus.className = "uploaded-file-status is-scanning";
    els.fileStatus.textContent = "✦ AI 影像識別中…正在比對超商鮮食資料庫與價目表";

    const recognized = await recognizeFoodImage(file, sha256);
    els.dropzone.classList.remove("is-scanning");

    if (recognized) {
      const updatedQuota = consumeAiQuota();
      applyProductToForm(recognized, "ai");
      els.fileStatus.className = "uploaded-file-status";
      els.fileStatus.textContent = `✓ 已辨識品項「${recognized.name}」與原價 NT$ ${recognized.originalPrice}（今日剩餘 ${updatedQuota.remaining} / ${updatedQuota.limit} 次）`;
      ui.showToast(`AI 辨識成功：已帶入「${recognized.name}」（今日剩 ${updatedQuota.remaining} 次）`);
    } else {
      state.inputMode = "manual";
      els.fileStatus.className = "uploaded-file-status is-manual";
      els.fileStatus.textContent =
        "📎 已附圖（未能自動辨識品項，本次不扣次數，請於下方搜尋或手動填寫）";
      updateFoodInputModeUI();
      els.foodNameInput.focus();
      ui.showToast("未自動比對到預設商品，請直接使用下方關鍵字搜尋或手動輸入（未扣 AI 次數）");
    }
  }

  function clearUploadedPhoto() {
    state.uploadedDataUrl = "";
    state.uploadedFileName = "";
    if (els.fileInput) els.fileInput.value = "";
    els.filePill.classList.add("is-hidden");
    els.fileThumb.src = "";
    if (state.inputMode === "ai") {
      state.inputMode = "idle";
      updateFoodInputModeUI();
    }
  }

  const BLOCKED_CONTENT_KEYWORDS = [
    "廣告",
    "代購",
    "加賴",
    "line",
    "詐騙",
    "色情",
    "賭博",
    "賺錢",
    "無關",
    "垃圾",
    "測試亂打",
  ];

  const NON_FOOD_FILE_KEYWORDS = [
    "風景",
    "自拍",
    "寵物",
    "landscape",
    "selfie",
    "meme",
    "cat",
    "dog",
    "unknown",
  ];

  const FOOD_HINT_KEYWORDS = [
    "飯糰",
    "便當",
    "麵包",
    "吐司",
    "土司",
    "三明治",
    "沙拉",
    "蛋糕",
    "鬆餅",
    "雞胸",
    "雞腿",
    "炒飯",
    "燴飯",
    "咖哩",
    "麵",
    "湯",
    "粥",
    "水餃",
    "壽司",
    "咖啡",
    "茶",
    "奶",
    "豆漿",
    "布丁",
    "御飯糰",
  ];

  function evaluatePostModeration({
    foodName,
    comment,
    uploadedDataUrl,
    uploadedFileName,
    inputMode,
    matchedFood,
  }) {
    const combined = `${foodName} ${comment}`.toLowerCase();
    const hitBlocked = BLOCKED_CONTENT_KEYWORDS.find((kw) => combined.includes(kw));
    if (hitBlocked) {
      return {
        status: "pending_review",
        reason: `內容包含疑似違規或無關字詞（「${hitBlocked}」）`,
      };
    }

    if (/(.)\1{4,}/.test(foodName) || (comment && /(.)\1{5,}/.test(comment))) {
      return {
        status: "pending_review",
        reason: "偵測到大量重複字元，疑似灌水測試內容",
      };
    }

    if (uploadedDataUrl) {
      const lowerFile = (uploadedFileName || "").toLowerCase();
      const hitNonFoodFile = NON_FOOD_FILE_KEYWORDS.some((kw) => lowerFile.includes(kw));
      const inCatalog =
        Boolean(matchedFood) || state.catalogItems.some((item) => item.name === foodName);
      const hasFoodHint = FOOD_HINT_KEYWORDS.some((kw) => foodName.includes(kw));

      if (hitNonFoodFile || (inputMode === "manual" && !inCatalog && !hasFoodHint)) {
        return {
          status: "pending_review",
          reason: "疑似上傳非超商即期食品照片或未辨識品項",
        };
      }
    }

    return { status: "approved", reason: "" };
  }

  async function handleSubmit(e) {
    e.preventDefault();

    const foodName = els.foodNameInput.value.trim();
    const originalPrice = Math.round(Number(els.origPriceInput.value) || 0);
    const salePrice = Math.round(Number(els.salePriceInput.value) || 0);

    if (!foodName) {
      ui.showToast("請先上傳照片辨識，或填寫食品品項名稱");
      els.foodNameInput.focus();
      return;
    }

    if (originalPrice <= 0) {
      ui.showToast("請輸入有效的商品原價");
      els.origPriceInput.focus();
      return;
    }

    if (els.salePriceInput.value.trim() === "" || salePrice <= 0 || salePrice > originalPrice) {
      ui.showToast("折扣實付價需大於 0 且不高於商品原價");
      els.salePriceInput.focus();
      return;
    }

    const selectedStore =
      state.stores.find((s) => s.id === els.storeSelect.value) || state.stores[0];
    const chain = state.chain;
    const district = selectedStore ? selectedStore.district : "大安區";
    const storeName = selectedStore ? selectedStore.name : "7-ELEVEN 溫州門市";
    const storeId = selectedStore ? selectedStore.id : "711-283094";
    const syncToLedger = Boolean(els.syncCheckbox.checked);

    const rawComment = els.commentInput.value.trim();
    const saved = Math.max(0, originalPrice - salePrice);
    const commentText =
      rawComment ||
      `「剛在 ${storeName} 發現 ${foodName} 即期優惠，實付 NT$ ${salePrice} 省下 NT$ ${saved}，架上還有 ${state.stockCount} 件！」`;

    const catalogMatch =
      state.matchedFood ||
      state.catalogItems.find((item) => item.name === foodName) ||
      null;

    const imageUrl =
      state.uploadedDataUrl ||
      (catalogMatch && catalogMatch.imageUrl && !catalogMatch.imageUrl.startsWith("http")
        ? catalogMatch.imageUrl
        : "assets/foods/se_yakitori_bento.png");

    const moderation = evaluatePostModeration({
      foodName,
      comment: rawComment,
      uploadedDataUrl: state.uploadedDataUrl,
      uploadedFileName: state.uploadedFileName,
      inputMode: state.inputMode,
      matchedFood: catalogMatch,
    });

    const isPendingReview = moderation.status === "pending_review";
    const finalSyncToLedger = isPendingReview ? false : syncToLedger;

    await dataService.addCommunityPost({
      authorName: state.isAnonymous ? "匿名珍食戰士" : state.profileNickname || "台大公館惜食超人",
      isAnonymous: state.isAnonymous,
      moderationStatus: moderation.status,
      moderationReason: moderation.reason,
      chain,
      district,
      storeId,
      storeName,
      distanceMeters: 180,
      reportedStock: state.stockCount,
      foodId: catalogMatch ? catalogMatch.id : `custom-food-${Date.now()}`,
      foodName,
      salePrice,
      originalPrice,
      imageUrl,
      thumbType: catalogMatch ? catalogMatch.thumbType : "bento",
      content: commentText.startsWith("「") ? commentText : `「${commentText}」`,
      syncToLedger: finalSyncToLedger,
    });

    if (isPendingReview) {
      ui.showToast(`⚠️ ${moderation.reason}，已轉入人工審核（暫不公開）`);
      setTimeout(() => {
        window.location.href = "profile.html";
      }, 1300);
      return;
    }

    ui.showToast(
      finalSyncToLedger
        ? "通報已通過初審並發布至社群動態，同步計入省錢帳本！"
        : "通報已通過初審並發布至社群動態！"
    );

    setTimeout(() => {
      window.location.href = "community.html";
    }, 900);
  }

  function bindEvents() {
    els.btnReal.addEventListener("click", () => setIdentity(false));
    els.btnAnon.addEventListener("click", () => setIdentity(true));

    // Dropzone click & keyboard
    els.dropzone.addEventListener("click", (e) => {
      if (e.target.closest("#btn-reset-quota")) return;
      els.fileInput.click();
    });

    els.dropzone.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        if (document.activeElement === els.btnResetQuota) return;
        e.preventDefault();
        els.fileInput.click();
      }
    });

    // Drag & Drop handlers
    ["dragenter", "dragover"].forEach((evt) => {
      els.dropzone.addEventListener(evt, (e) => {
        e.preventDefault();
        e.stopPropagation();
        els.dropzone.classList.add("is-dragover");
      });
    });

    ["dragleave", "drop"].forEach((evt) => {
      els.dropzone.addEventListener(evt, (e) => {
        e.preventDefault();
        e.stopPropagation();
        els.dropzone.classList.remove("is-dragover");
      });
    });

    els.dropzone.addEventListener("drop", (e) => {
      const files = e.dataTransfer && e.dataTransfer.files;
      if (files && files[0]) {
        handleSelectedFile(files[0]);
      }
    });

    els.fileInput.addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      els.fileInput.value = "";
      if (file) handleSelectedFile(file);
    });

    els.btnResetQuota.addEventListener("click", (e) => {
      e.stopPropagation();
      resetAiQuota();
    });

    els.btnRemovePhoto.addEventListener("click", clearUploadedPhoto);

    // Food item search + manual typing fallback
    els.foodNameInput.addEventListener("input", () => {
      const val = els.foodNameInput.value;
      if (state.inputMode !== "ai") {
        state.inputMode = "manual";
      }
      state.matchedFood = null;
      updateFoodInputModeUI();
      renderAutocomplete(val, false);
    });

    els.foodNameInput.addEventListener("focus", () => {
      const quotaExhausted = getAiQuota().remaining <= 0;
      if (els.foodNameInput.value.trim() || quotaExhausted) {
        renderAutocomplete(els.foodNameInput.value, quotaExhausted);
      }
    });

    els.foodAutocompleteMenu.addEventListener("click", (e) => {
      const itemBtn = e.target.closest(".food-ac-item");
      if (!itemBtn) return;
      const item = state.catalogItems.find((p) => p.id === itemBtn.dataset.itemId);
      if (item) {
        applyProductToForm(item, "catalog");
      }
      els.foodAutocompleteMenu.classList.remove("is-open");
    });

    document.addEventListener("click", (e) => {
      if (!e.target.closest(".food-search-wrap")) {
        els.foodAutocompleteMenu.classList.remove("is-open");
      }
    });

    // Price inputs & discount sync
    els.origPriceInput.addEventListener("input", applyDiscountCalculation);

    els.salePriceInput.addEventListener("input", () => {
      if (state.discountRatio !== "custom") {
        setDiscountRatio("custom");
      } else {
        renderSavingsAmount();
      }
    });

    if (els.discountPills) {
      els.discountPills.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-ratio]");
        if (!btn) return;
        setDiscountRatio(btn.dataset.ratio);
        if (btn.dataset.ratio === "custom" && els.salePriceInput) {
          els.salePriceInput.focus();
          els.salePriceInput.select();
        }
      });
    }

    if (els.chainPills) {
      els.chainPills.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-chain]");
        if (!btn) return;
        const nextChain = btn.dataset.chain;
        if (state.discountRatio !== "custom") {
          const defaultRatio =
            nextChain === "全家" || nextChain === "萊爾富"
              ? "0.7"
              : nextChain === "OK超商"
              ? "0.6"
              : "0.65";
          setDiscountRatio(defaultRatio);
        }
        setChain(nextChain);
      });
    }

    // Stock stepper
    els.btnStockMinus.addEventListener("click", () => {
      state.stockCount = Math.max(1, state.stockCount - 1);
      els.stockCountValue.textContent = String(state.stockCount);
    });

    els.btnStockPlus.addEventListener("click", () => {
      state.stockCount = Math.min(20, state.stockCount + 1);
      els.stockCountValue.textContent = String(state.stockCount);
    });

    // Cancel & Submit
    els.btnCancel.addEventListener("click", () => {
      window.location.href = "community.html";
    });

    els.form.addEventListener("submit", handleSubmit);
  }

  async function loadProfileNickname() {
    try {
      const profile = await dataService.getUserProfileSummary();
      if (profile && profile.nickname) {
        state.profileNickname = profile.nickname;
        if (els.btnReal) {
          els.btnReal.title = `將以「${profile.nickname}」實名發布`;
        }
      }
    } catch {
      // keep default nickname
    }
  }

  async function init() {
    cacheElements();
    renderAiQuotaUI();
    renderSavingsAmount();
    bindEvents();
    await Promise.all([loadStores(), loadProductCatalog(), loadProfileNickname()]);
  }

  document.addEventListener("DOMContentLoaded", init);
})(window);
