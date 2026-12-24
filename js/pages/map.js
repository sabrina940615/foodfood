/**
 * 珍食友善 (Food Rescue Friendly) - 惜食地圖頁控制器
 * --------------------------------------------------------------------------
 * 整合左側搜尋／三重篩選／排序／愛心收藏清單，以及右側 MapLibre Positron 地圖、
 * 雙指／觸控板縮放、懸浮門市資訊卡與門市詳情彈窗。
 */

(function (global) {
  const { dataService, ui } = global.FoodRescue;

  const RADIUS_STEPS = [
    { meters: 1000, label: "附近 1 公里" },
    { meters: 2000, label: "附近 2 公里" },
    { meters: 500, label: "附近 500 公尺" },
  ];

  const state = {
    query: "",
    district: "all",
    chain: "all",
    category: "all",
    sourceFilter: "all", // "all" | "official" | "community"
    sortBy: "distance",
    radiusIndex: 0,
    selectedStoreId: "711-261371",
    requestedStoreId: "",
    hasUrlQuery: false,
    stores: [],
    map: null,
    mapLoaded: false,
    markers: [],
    activePopup: null,
    location: { lat: 25.0168, lng: 121.5326 },
  };

  const els = {};

  function cacheElements() {
    els.searchForm = document.getElementById("map-search-form");
    els.searchInput = document.getElementById("map-search-input");
    els.searchClear = document.getElementById("map-search-clear");
    els.districtSelect = document.getElementById("filter-district");
    els.chainSelect = document.getElementById("filter-chain");
    els.categorySelect = document.getElementById("filter-category");
    els.storeList = document.getElementById("map-store-list");
    els.storeListCount = document.getElementById("store-list-count");
    els.mapCountPill = document.getElementById("map-store-count-pill");
    els.mapContainer = document.getElementById("maplibre-full-map");
    els.radiusBtn = document.getElementById("map-radius-btn");
    els.radiusText = document.getElementById("map-radius-text");
    els.sourceButtons = document.querySelectorAll(".map-source-btn");
    els.zoomInBtn = document.getElementById("map-zoom-in");
    els.zoomOutBtn = document.getElementById("map-zoom-out");
    els.recenterBtn = document.getElementById("map-recenter");
    els.modalBackdrop = document.getElementById("store-detail-modal");
    els.modalCloseBtn = document.getElementById("modal-close-btn");
    els.modalTitle = document.getElementById("modal-store-title");
    els.modalMeta = document.getElementById("modal-store-meta");
    els.modalBody = document.getElementById("modal-store-body");
  }

  function escapeHtml(str) {
    return String(str)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  function initMapLibreMap(loc) {
    if (!els.mapContainer) return;
    if (!global.maplibregl) {
      ui.renderMapFallbackNotice?.(els.mapContainer);
      return;
    }

    state.location = { lat: loc.lat, lng: loc.lng };
    state.map = new global.maplibregl.Map({
      container: els.mapContainer,
      style: "https://tiles.openfreemap.org/styles/positron",
      center: [loc.lng, loc.lat],
      zoom: 15.5,
      minZoom: 12,
      maxZoom: 19,
      scrollZoom: true,
      touchZoomRotate: true,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      attributionControl: { compact: true },
    });

    if (state.map.touchZoomRotate) {
      state.map.touchZoomRotate.disableRotation();
    }

    state.map.on("error", () => {
      if (!state.mapLoaded) {
        ui.renderMapFallbackNotice?.(els.mapContainer);
      }
    });

    state.map.on("load", () => {
      state.mapLoaded = true;
      els.mapContainer.querySelector(".map-offline-fallback")?.remove();
      const style = state.map.getStyle();
      if (style && Array.isArray(style.layers)) {
        style.layers.forEach((layer) => {
          if (layer.id.includes("poi")) {
            state.map.setLayoutProperty(layer.id, "visibility", "none");
          }
        });
      }
      fitMapToStores(false);
    });

    state.map.on("click", (e) => {
      const target = e?.originalEvent?.target;
      if (target && target.closest && target.closest(".map-pin, .map-popup-card")) {
        return;
      }
      closeStorePopup();
    });

    const userDotEl = document.createElement("div");
    userDotEl.className = "map-user-dot";
    userDotEl.title = "你的位置";
    new global.maplibregl.Marker({ element: userDotEl, anchor: "center" })
      .setLngLat([loc.lng, loc.lat])
      .addTo(state.map);
  }

  function fitMapToStores(animate = false) {
    if (!state.map || !global.maplibregl || state.stores.length === 0) return;
    const bounds = new global.maplibregl.LngLatBounds();
    bounds.extend([state.location.lng, state.location.lat]);
    state.stores.forEach((s) => {
      if (s.lat && s.lng) bounds.extend([s.lng, s.lat]);
    });
    state.map.fitBounds(bounds, {
      padding: { top: 170, bottom: 105, left: 76, right: 120 },
      maxZoom: 16,
      duration: animate ? 420 : 0,
    });
  }

  function closeStorePopup() {
    if (state.activePopup) {
      state.activePopup.remove();
      state.activePopup = null;
    }
  }

  function openStorePopup(store) {
    if (!state.map || !global.maplibregl || !store) return;

    closeStorePopup();

    const popupEl = document.createElement("div");
    popupEl.className = "map-popup-card";
    popupEl.innerHTML = `
      <h3 class="map-popup-title">${escapeHtml(store.name)}</h3>
      <p class="map-popup-sub">即期餐點剩餘 ${store.totalStock} 件</p>
      <div class="map-popup-actions">
        <button type="button" class="btn-popup-detail" data-action="detail">
          <span>查看門市詳情</span>
          <span aria-hidden="true">›</span>
        </button>
        <button type="button" class="btn-popup-nav" data-action="nav">
          <span>開啟地圖導航</span>
        </button>
      </div>
    `;

    popupEl.querySelector('[data-action="detail"]')?.addEventListener("click", () => {
      openStoreDetailModal(store);
    });

    popupEl.querySelector('[data-action="nav"]')?.addEventListener("click", () => {
      ui.openStoreNavigation(store);
    });

    state.activePopup = new global.maplibregl.Popup({
      className: "map-store-popup",
      closeButton: false,
      closeOnClick: false,
      focusAfterOpen: false,
      offset: [0, -48],
      maxWidth: "300px",
    })
      .setLngLat([store.lng, store.lat])
      .setDOMContent(popupEl)
      .addTo(state.map);
  }

  function renderMapMarkers(options = {}) {
    if (!state.map || !global.maplibregl) return;
    const preserveFocus = Boolean(options.preserveFocus);
    const openPopupForActive = options.openPopup !== false;

    state.markers.forEach((m) => m.remove());
    state.markers = [];

    if (state.activePopup) {
      state.activePopup.remove();
      state.activePopup = null;
    }

    state.stores.forEach((store) => {
      if (!store.lat || !store.lng) return;
      const isActive = store.id === state.selectedStoreId;
      const pinMeta = ui.getChainPinMeta(store.chain);

      const wrapper = document.createElement("div");
      wrapper.className = "map-pin-anchor";

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `map-pin ${isActive ? "is-active" : ""}`;
      btn.setAttribute("aria-pressed", String(isActive));
      btn.innerHTML = `
        <span class="map-pin-chain ${pinMeta.cls}">${escapeHtml(pinMeta.short)}</span>
        <span class="map-pin-name">${escapeHtml(store.shortLabel)}</span>
        <span class="map-pin-count">${store.totalStock}</span>
      `;

      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        selectStore(store.id, true);
      });

      wrapper.appendChild(btn);

      const marker = new global.maplibregl.Marker({
        element: wrapper,
        anchor: "bottom",
      })
        .setLngLat([store.lng, store.lat])
        .addTo(state.map);

      marker.getElement().style.zIndex = isActive ? "15" : "5";
      state.markers.push(marker);

      if (isActive && openPopupForActive && !preserveFocus) {
        openStorePopup(store);
      }
    });
  }

  function renderFoodItemRow(item, storeId) {
    const isLow = item.stockRemaining <= 1;
    const rawImg = item.imageUrl || "";
    const imgSrc = rawImg
      ? rawImg.startsWith("data:") || rawImg.startsWith("http")
        ? rawImg
        : `../${rawImg}`
      : "";
    const thumbHtml = imgSrc
      ? `<img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(item.name)}" loading="lazy" onerror="this.parentElement.innerHTML = FoodRescue.ui.renderFoodThumbnailSvg('${escapeHtml(item.thumbType || "bento")}')" />`
      : ui.renderFoodThumbnailSvg(item.thumbType || "bento");

    return `
      <div
        class="map-food-row"
        data-open-food="${escapeHtml(item.id)}"
        data-food-store="${escapeHtml(storeId)}"
        title="點擊查看商品大圖與營養標示"
      >
        <div class="map-food-thumb">${thumbHtml}</div>
        <div class="map-food-main">
          <div class="map-food-top">
            <h4 class="map-food-name">${escapeHtml(item.name)}</h4>
            <button
              type="button"
              class="btn-food-like ${item.isLiked ? "is-liked" : ""}"
              data-food-id="${escapeHtml(item.id)}"
              aria-label="收藏 ${escapeHtml(item.name)}"
              aria-pressed="${item.isLiked}"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
              </svg>
            </button>
          </div>
          <div class="map-food-price-meta">
            <span class="map-food-sale">NT$ ${item.salePrice}</span>
            <span class="map-food-orig">NT$ ${item.originalPrice}</span>
            ${item.discountLabel ? `<span class="map-food-discount">${escapeHtml(item.discountLabel)}</span>` : ""}
          </div>
          <div class="map-food-bottom">
            <div class="map-food-meta-left">
              <span class="map-food-stock ${isLow ? "is-low" : ""}">庫存 ${item.stockRemaining} ${escapeHtml(item.stockUnit)}</span>
            </div>
            <span class="map-food-more-hint">點擊看更多 ›</span>
          </div>
        </div>
      </div>
    `;
  }

  function renderStoreCards() {
    if (!els.storeList) return;

    const countText = `${state.stores.length} 家門市`;
    if (els.storeListCount) {
      els.storeListCount.textContent = `共 ${state.stores.length} 家門市提供庫存（點擊品項查看大圖與營養標示）`;
    }
    if (els.mapCountPill) {
      els.mapCountPill.textContent = countText;
    }

    if (state.stores.length === 0) {
      els.storeList.innerHTML = `
        <div class="map-empty-state">
          <p class="map-empty-text">目前篩選條件下沒有符合的即期品門市，<br />請試著放寬搜尋半徑或重設篩選條件。</p>
          <button type="button" id="btn-reset-map-filters" class="btn-reset-map-filters">
            重設所有篩選條件
          </button>
        </div>
      `;
      els.storeList.querySelector("#btn-reset-map-filters")?.addEventListener("click", resetAllFilters);
      return;
    }

    els.storeList.innerHTML = state.stores
      .map((store) => {
        const isSelected = store.id === state.selectedStoreId;
        const isOfficial = store.sourceType === "official";

        const itemsHtml = store.items.map((item) => renderFoodItemRow(item, store.id)).join("");

        return `
          <article class="map-store-card ${isSelected ? "is-selected" : ""}" data-store-id="${escapeHtml(store.id)}">
            <div class="map-card-header">
              <div class="map-card-store-title">
                <svg class="map-card-store-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M3 9l2-4h14l2 4"></path>
                  <path d="M4 9v10a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V9"></path>
                  <path d="M9 20v-6h6v6"></path>
                </svg>
                <span>${escapeHtml(store.name)}</span>
              </div>
              <div class="map-card-header-right">
                <span class="map-card-total-pill">共 ${store.totalStock} 件即期食品</span>
                <button
                  type="button"
                  class="map-card-detail-btn"
                  data-detail-store="${escapeHtml(store.id)}"
                  aria-label="查看 ${escapeHtml(store.name)} 詳情"
                  title="查看門市明細"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
                    <polyline points="9 18 15 12 9 6"></polyline>
                  </svg>
                </button>
              </div>
            </div>

            <p class="map-card-meta">距離 ${store.distanceMeters}m｜${escapeHtml(store.address)}</p>

            <div class="map-food-items">
              ${itemsHtml}
            </div>
          </article>
        `;
      })
      .join("");
  }

  function openStoreDetailModal(store, initialCategory = "all") {
    if (!els.modalBackdrop || !store) return;

    const MODAL_CATEGORIES = ["all", "便當主食", "飯糰壽司", "麵包甜點", "輕食沙拉"];
    let activeCategory = initialCategory;

    els.modalTitle.textContent = store.name;
    els.modalMeta.textContent = `${store.address}｜電話：${store.phone || "未提供"}｜距離約 ${store.distanceMeters}m`;

    const renderModalContent = () => {
      const latestStore = state.stores.find((s) => s.id === store.id) || store;
      const pillsHtml = MODAL_CATEGORIES.map((cat) => {
        const count =
          cat === "all"
            ? latestStore.items.length
            : latestStore.items.filter((item) => item.category === cat).length;
        const label = cat === "all" ? `全部 (${count})` : `${cat} (${count})`;
        const activeCls = activeCategory === cat ? "is-active" : "";
        return `
          <button
            type="button"
            class="modal-cat-pill ${activeCls}"
            data-modal-cat="${escapeHtml(cat)}"
            aria-pressed="${activeCategory === cat}"
          >${escapeHtml(label)}</button>
        `;
      }).join("");

      const filteredItems =
        activeCategory === "all"
          ? latestStore.items
          : latestStore.items.filter((item) => item.category === activeCategory);

      const listHtml =
        filteredItems.length > 0
          ? filteredItems.map((item) => renderFoodItemRow(item, latestStore.id)).join("")
          : `<p class="modal-empty-cat">此門市目前沒有「${escapeHtml(activeCategory)}」類別的即期品</p>`;

      els.modalBody.innerHTML = `
        <div class="modal-category-pills" role="group" aria-label="依食品類別篩選">
          ${pillsHtml}
        </div>
        <div class="modal-food-list">
          ${listHtml}
        </div>
        <div style="display: flex; justify-content: flex-end; margin-top: 14px;">
          <button type="button" class="btn-popup-detail" id="btn-modal-open-nav">
            <span>開啟 Google Maps 導航</span>
            <span aria-hidden="true">→</span>
          </button>
        </div>
      `;

      els.modalBody.querySelectorAll("[data-modal-cat]").forEach((btn) => {
        btn.addEventListener("click", () => {
          activeCategory = btn.dataset.modalCat || "all";
          renderModalContent();
        });
      });

      els.modalBody.querySelector("#btn-modal-open-nav")?.addEventListener("click", () => {
        ui.openStoreNavigation(latestStore);
      });

      els.modalBody.querySelectorAll("[data-food-id]").forEach((likeBtn) => {
        likeBtn.addEventListener("click", async (e) => {
          e.stopPropagation();
          const foodId = likeBtn.dataset.foodId;
          const { isLiked } = await dataService.toggleFoodLike(foodId);
          ui.showToast(isLiked ? "已加入個人收藏清單" : "已從個人收藏移除");
          await refreshStores(false);
          renderModalContent();
        });
      });

      els.modalBody.querySelectorAll("[data-open-food]").forEach((cardEl) => {
        cardEl.addEventListener("click", (e) => {
          if (e.target.closest("[data-food-id]")) return;
          openProductDetailFromStore(cardEl.dataset.foodStore, cardEl.dataset.openFood);
        });
      });
    };

    renderModalContent();
    els.modalBackdrop.classList.add("is-open");
  }

  function openProductDetailFromStore(storeId, foodId) {
    const store = state.stores.find((s) => s.id === storeId);
    const item = store?.items?.find((i) => i.id === foodId);
    if (!store || !item || !ui.openFoodDetailModal) return;

    ui.openFoodDetailModal({
      item,
      store,
      isLiked: item.isLiked,
      onToggleLike: (_, nextLiked) => {
        item.isLiked = nextLiked;
        renderStoreCards();
      },
    });
  }

  function closeStoreDetailModal() {
    if (els.modalBackdrop) {
      els.modalBackdrop.classList.remove("is-open");
    }
  }

  async function refreshStores(options = {}) {
    const radiusCfg = RADIUS_STEPS[state.radiusIndex];
    state.stores = await dataService.getMapStores({
      query: state.query,
      district: state.district,
      chain: state.chain,
      category: state.category,
      sourceFilter: state.sourceFilter,
      radiusMeters: radiusCfg.meters,
      sortBy: state.sortBy,
    });

    if (
      state.stores.length > 0 &&
      !state.stores.some((s) => s.id === state.selectedStoreId)
    ) {
      state.selectedStoreId = state.stores[0].id;
    }

    renderStoreCards();
    renderMapMarkers(options);
  }

  function selectStore(storeId, scrollIntoView = false) {
    state.selectedStoreId = storeId;
    renderStoreCards();
    renderMapMarkers();

    const selected = state.stores.find((s) => s.id === storeId);
    if (state.map && selected?.lat && selected?.lng) {
      state.map.easeTo({
        center: [selected.lng, selected.lat],
        offset: [0, 55],
        duration: 380,
      });
    }

    if (scrollIntoView && els.storeList) {
      const card = els.storeList.querySelector(`[data-store-id="${storeId}"]`);
      if (card) {
        card.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    }
  }

  function bindEvents() {
    if (els.searchInput) {
      let isComposing = false;
      const runLiveSearch = async () => {
        state.query = els.searchInput.value;
        if (els.searchClear) {
          els.searchClear.classList.toggle("is-visible", state.query.length > 0);
        }
        await refreshStores({ preserveFocus: true });
      };

      els.searchInput.addEventListener("compositionstart", () => {
        isComposing = true;
      });
      els.searchInput.addEventListener("compositionend", () => {
        isComposing = false;
        runLiveSearch();
      });
      els.searchInput.addEventListener("input", () => {
        if (els.searchClear) {
          els.searchClear.classList.toggle("is-visible", els.searchInput.value.length > 0);
        }
        if (isComposing) return;
        runLiveSearch();
      });
    }

    if (els.searchClear) {
      els.searchClear.addEventListener("click", async () => {
        state.query = "";
        els.searchInput.value = "";
        els.searchClear.classList.remove("is-visible");
        await refreshStores();
        els.searchInput.focus();
      });
    }

    if (els.searchForm) {
      els.searchForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (els.searchInput) {
          state.query = els.searchInput.value;
        }
        await refreshStores({ preserveFocus: true });
        fitMapToStores(true);
      });
    }

    [
      [els.districtSelect, "district"],
      [els.chainSelect, "chain"],
      [els.categorySelect, "category"],
    ].forEach(([el, key]) => {
      if (!el) return;
      el.addEventListener("change", async (e) => {
        state[key] = e.target.value;
        await refreshStores();
        fitMapToStores(true);
      });
    });

    if (els.storeList) {
      els.storeList.addEventListener("click", async (e) => {
        const likeBtn = e.target.closest(".btn-food-like");
        if (likeBtn) {
          e.stopPropagation();
          const foodId = likeBtn.dataset.foodId;
          const res = await dataService.toggleFoodLike(foodId);
          likeBtn.classList.toggle("is-liked", res.isLiked);
          likeBtn.setAttribute("aria-pressed", String(res.isLiked));
          ui.showToast(res.isLiked ? "已加入個人收藏清單" : "已從個人收藏移除");
          return;
        }

        const detailBtn = e.target.closest("[data-detail-store]");
        if (detailBtn) {
          e.stopPropagation();
          const store = state.stores.find((s) => s.id === detailBtn.dataset.detailStore);
          openStoreDetailModal(store);
          return;
        }

        const foodRow = e.target.closest(".map-food-row[data-open-food]");
        if (foodRow) {
          e.stopPropagation();
          selectStore(foodRow.dataset.foodStore, false);
          openProductDetailFromStore(foodRow.dataset.foodStore, foodRow.dataset.openFood);
          return;
        }

        const card = e.target.closest(".map-store-card");
        if (card) {
          selectStore(card.dataset.storeId, false);
        }
      });
    }

    if (els.radiusBtn) {
      els.radiusBtn.addEventListener("click", async () => {
        state.radiusIndex = (state.radiusIndex + 1) % RADIUS_STEPS.length;
        const cfg = RADIUS_STEPS[state.radiusIndex];
        if (els.radiusText) {
          els.radiusText.textContent = `目前顯示：${cfg.label}`;
        }
        await refreshStores();
        fitMapToStores(true);
      });
    }

    els.sourceButtons.forEach((btn) => {
      btn.addEventListener("click", async () => {
        state.sourceFilter = btn.dataset.sourceFilter || "all";

        els.sourceButtons.forEach((b) => {
          b.classList.toggle("is-active", b.dataset.sourceFilter === state.sourceFilter);
        });

        await refreshStores();
        fitMapToStores(true);
      });
    });

    if (els.zoomInBtn) {
      els.zoomInBtn.addEventListener("click", () => {
        if (state.map) state.map.zoomIn({ duration: 220 });
      });
    }
    if (els.zoomOutBtn) {
      els.zoomOutBtn.addEventListener("click", () => {
        if (state.map) state.map.zoomOut({ duration: 220 });
      });
    }
    if (els.recenterBtn) {
      els.recenterBtn.addEventListener("click", () => {
        fitMapToStores(true);
        ui.showToast("已重新置中至目前位置：台北市・公館生活圈");
      });
    }

    if (els.modalCloseBtn) {
      els.modalCloseBtn.addEventListener("click", closeStoreDetailModal);
    }
    if (els.modalBackdrop) {
      els.modalBackdrop.addEventListener("click", (e) => {
        if (e.target === els.modalBackdrop) closeStoreDetailModal();
      });
    }
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeStoreDetailModal();
    });

    global.addEventListener("storage", (e) => {
      if (
        e.key === "food_rescue_user_posts" ||
        e.key === "food_rescue_liked_items" ||
        e.key === "food_rescue_reported_posts_v1"
      ) {
        refreshStores(false);
      }
    });
  }

  async function resetAllFilters() {
    state.query = "";
    state.district = "all";
    state.chain = "all";
    state.category = "all";
    state.sourceFilter = "all";
    state.radiusIndex = 0;

    if (els.searchInput) els.searchInput.value = "";
    if (els.searchClear) els.searchClear.classList.remove("is-visible");
    [els.districtSelect, els.chainSelect, els.categorySelect].forEach((sel) => {
      if (sel) {
        sel.value = "all";
        ui.refreshCustomSelect(sel);
      }
    });
    if (els.radiusText) {
      els.radiusText.textContent = `目前顯示：${RADIUS_STEPS[0].label}`;
    }
    els.sourceButtons.forEach((b) => {
      b.classList.toggle("is-active", b.dataset.sourceFilter === "all");
    });

    await refreshStores();
    fitMapToStores(true);
    ui.showToast("已重設所有篩選條件");
  }

  function applyUrlParams() {
    const params = new URLSearchParams(global.location.search);
    const storeParam = params.get("store");
    const queryParam = params.get("q");
    state.hasUrlQuery = Boolean(queryParam && queryParam.trim());
    state.requestedStoreId = storeParam ? storeParam.trim() : "";

    if (queryParam && els.searchInput) {
      state.query = queryParam;
      els.searchInput.value = queryParam;
      if (els.searchClear) els.searchClear.classList.add("is-visible");
    }
    if (storeParam) {
      state.selectedStoreId = storeParam;
    }
  }

  async function init() {
    cacheElements();
    applyUrlParams();
    const loc = await dataService.getLocationContext();
    initMapLibreMap(loc);
    bindEvents();
    await refreshStores();

    // 若深層連結指定的門市或搜尋結果超出預設 1 公里範圍，自動放寬至 2 公里以確保順利定位
    const missedRequestedStore =
      state.requestedStoreId && !state.stores.some((s) => s.id === state.requestedStoreId);
    const missedQueryResult = state.hasUrlQuery && state.stores.length === 0;
    if ((missedRequestedStore || missedQueryResult) && state.radiusIndex === 0) {
      state.radiusIndex = 1;
      if (els.radiusText) {
        els.radiusText.textContent = `目前顯示：${RADIUS_STEPS[1].label}`;
      }
      if (state.requestedStoreId) {
        state.selectedStoreId = state.requestedStoreId;
      }
      await refreshStores();
    }

    if (state.requestedStoreId && state.stores.some((s) => s.id === state.requestedStoreId)) {
      selectStore(state.requestedStoreId, true);
    } else {
      fitMapToStores(false);
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})(window);
