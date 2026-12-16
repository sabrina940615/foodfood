/**
 * 珍食友善 (Food Rescue Friendly) - Homepage Controller
 * --------------------------------------------------------------------------
 * 負責首頁資料載入、搜尋篩選、排行榜愛心互動、地圖標記與門市卡片連動。
 */

(function (global) {
  const { dataService, ui } = global.FoodRescue;

  const state = {
    searchQuery: "",
    sourceFilter: "all", // "all" | "official" | "community"
    selectedStoreId: "711-261371",
    stores: [],
    map: null,
    mapLoaded: false,
    markers: [],
    location: { lat: 25.0168, lng: 121.5326 },
  };

  const els = {};

  function cacheElements() {
    els.searchForm = document.getElementById("hero-search-form");
    els.searchInput = document.getElementById("hero-search-input");
    els.searchClear = document.getElementById("hero-search-clear");
    els.rankingList = document.getElementById("ranking-list");
    els.communityCard = document.getElementById("community-card");
    els.locationText = document.getElementById("map-location-text");
    els.routeSummary = document.getElementById("map-route-desc");
    els.mapContainer = document.getElementById("maplibre-map");
    els.storeList = document.getElementById("store-list");
    els.storeScrollHint = document.getElementById("store-scroll-hint");
    els.filterButtons = document.querySelectorAll(".map-filter-btn");
    els.zoomInBtn = document.getElementById("map-zoom-in");
    els.zoomOutBtn = document.getElementById("map-zoom-out");
    els.recenterBtn = document.getElementById("map-recenter");
  }

  function escapeHtml(str) {
    return String(str)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  async function renderLocationHeader() {
    const loc = await dataService.getLocationContext();
    if (els.locationText) {
      els.locationText.textContent = `目前位置：${loc.city}・${loc.district}`;
    }
    if (els.routeSummary) {
      if (state.stores.length === 0) {
        els.routeSummary.textContent = "目前篩選條件下暫無即期庫存，請切換「全部」查看周邊門市";
      } else {
        const totalItems = state.stores.reduce((sum, s) => sum + s.totalStock, 0);
        els.routeSummary.textContent = `步行 ${loc.walkingMinutes} 分鐘內，還有 ${totalItems} 份好食物等著你`;
      }
    }
  }

  async function renderRankings() {
    const items = await dataService.getWeeklyRankings("");
    if (!els.rankingList) return;

    if (items.length === 0) {
      els.rankingList.innerHTML = `<li class="empty-state">找不到符合「${escapeHtml(state.searchQuery)}」的人氣品項</li>`;
      return;
    }

    els.rankingList.innerHTML = items
      .map(
        (item, index) => `
        <li class="ranking-item" data-food-name="${escapeHtml(item.name)}">
          <div class="ranking-item-left" role="button" tabindex="0" title="搜尋此品項附近門市">
            <span class="rank-badge ${index === 0 ? "is-top" : ""}">${escapeHtml(item.rank)}</span>
            <div class="ranking-info">
              <p class="ranking-name">${escapeHtml(item.name)}</p>
              <p class="ranking-meta">累計搶救 ${item.rescuedCount} 件</p>
            </div>
          </div>
          <button
            type="button"
            class="btn-like ${item.isLiked ? "is-liked" : ""}"
            data-ranking-id="${escapeHtml(item.id)}"
            aria-label="收藏 ${escapeHtml(item.name)}"
            aria-pressed="${item.isLiked}"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
            </svg>
            <span class="like-count">${escapeHtml(item.likesDisplay)}</span>
          </button>
        </li>
      `
      )
      .join("");
  }

  async function renderCommunityPost() {
    const post = await dataService.getLatestCommunityPost();
    if (!els.communityCard || !post) return;

    const avatarHtml =
      !post.isAnonymous && post.isOwnPost && ui.renderAvatarMarkup
        ? `<div class="community-avatar is-user-avatar" aria-hidden="true">${ui.renderAvatarMarkup()}</div>`
        : `
            <div class="community-avatar" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                <circle cx="12" cy="7" r="4"></circle>
              </svg>
            </div>
          `;

    els.communityCard.innerHTML = `
      <div>
        <div class="community-post-header">
          <div class="community-author">
            ${avatarHtml}
            <div>
              <p class="community-author-name">${escapeHtml(post.authorName)}</p>
              <p class="community-time">${escapeHtml(post.publishedAgo)}</p>
            </div>
          </div>
          <span class="pill-live-report">
            <span class="pill-dot"></span>
            ${escapeHtml(post.badgeText)}
          </span>
        </div>
      </div>

      <div>
        <a href="pages/map.html?store=${encodeURIComponent(post.taggedStoreId)}" class="community-store-tag">
          標記門市：${escapeHtml(post.taggedStoreName)}
        </a>
        <p class="community-body">${escapeHtml(post.content)}</p>
      </div>

      <div class="community-footer">
        <span class="stock-report-tag">架上回報：剩餘 ${post.reportedStock} 件</span>
        <a href="pages/community.html" class="community-more-link">查看動態牆 →</a>
      </div>
    `;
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

    const userDotEl = document.createElement("div");
    userDotEl.className = "map-user-dot";
    userDotEl.title = "你的目前位置";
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
      padding: { top: 98, bottom: 108, left: 72, right: 105 },
      maxZoom: 16,
      duration: animate ? 400 : 0,
    });
  }

  function renderMapPins() {
    if (!state.map || !global.maplibregl) return;

    state.markers.forEach((m) => m.remove());
    state.markers = [];

    state.stores.forEach((store) => {
      if (!store.lat || !store.lng) return;
      const isActive = store.id === state.selectedStoreId;
      const pinMeta = ui.getChainPinMeta(store.chain);
      const displayName = store.shortLabel.replace(/^(7-11|全家|萊爾富|OK超商|OK)\s*/, "");

      const wrapper = document.createElement("div");
      wrapper.className = "map-pin-anchor";

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `map-pin ${isActive ? "is-active" : ""}`;
      btn.setAttribute("aria-pressed", String(isActive));
      btn.title = `${store.name}（${store.address || ""}）`;
      btn.innerHTML = `
        <span class="map-pin-chain ${pinMeta.cls}">${escapeHtml(pinMeta.short)}</span>
        <span class="map-pin-name">${escapeHtml(displayName)}</span>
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
    });
  }

  function renderStoreList() {
    if (!els.storeList) return;

    if (state.stores.length === 0) {
      els.storeList.innerHTML = `
        <div class="empty-state">
          <p class="empty-state-text">目前篩選條件下沒有符合的門市即期品。</p>
          <button type="button" id="btn-reset-home-filters" class="btn-reset-home-filters">顯示全部門市</button>
        </div>
      `;
      els.storeList.querySelector("#btn-reset-home-filters")?.addEventListener("click", async () => {
        state.sourceFilter = "all";
        state.searchQuery = "";
        if (els.searchInput) els.searchInput.value = "";
        if (els.searchClear) els.searchClear.classList.remove("is-visible");
        els.filterButtons.forEach((b) => {
          b.classList.toggle("is-active", b.dataset.sourceFilter === "all");
        });
        await refreshNearbyStores();
        fitMapToStores(true);
      });
      if (els.storeScrollHint) {
        els.storeScrollHint.textContent = "試著清除關鍵字或切換篩選條件";
      }
      return;
    }

    els.storeList.innerHTML = state.stores
      .map((store) => {
        const isSelected = store.id === state.selectedStoreId;
        const item = store.featuredItem;
        const isOfficial = store.sourceType === "official";

        return `
          <article class="store-card ${isSelected ? "is-selected" : ""}" data-store-id="${escapeHtml(store.id)}">
            <div class="store-card-top">
              <div>
                <h3 class="store-name">${escapeHtml(store.name)}</h3>
                <p class="store-distance">${escapeHtml(store.distanceLabel)}</p>
              </div>
              <span class="source-badge ${isOfficial ? "is-official" : "is-community"}">
                ${escapeHtml(store.sourceLabel)}
              </span>
            </div>

            <div
              class="store-item-row"
              data-open-food="${escapeHtml(item.id)}"
              data-food-store="${escapeHtml(store.id)}"
              title="點擊查看商品大圖與營養標示"
            >
              <div class="food-thumb">
                ${
                  item.imageUrl
                    ? `<img src="${escapeHtml(item.imageUrl)}" alt="${escapeHtml(item.name)}" loading="lazy" onerror="this.parentElement.innerHTML = FoodRescue.ui.renderFoodThumbnailSvg('${escapeHtml(item.thumbType)}')" />`
                    : ui.renderFoodThumbnailSvg(item.thumbType)
                }
              </div>
              <div class="store-item-info">
                <h4 class="store-item-name">${escapeHtml(item.name)}</h4>
                <div class="store-price-row">
                  <span class="price-sale">NT$ ${item.salePrice}</span>
                  <span class="price-orig">NT$ ${item.originalPrice}</span>
                  <span class="discount-pill">${escapeHtml(item.discountLabel)}</span>
                  ${item.kcal ? `<span class="store-kcal-tag">${item.kcal} kcal</span>` : ""}
                </div>
              </div>
            </div>

            <p class="store-stock-meta">架上剩餘 ${item.stockRemaining} 件・${escapeHtml(item.expiryText)}</p>

            <button
              type="button"
              class="btn-navigate"
              data-nav-store="${escapeHtml(store.name)}"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polyline points="15 10 20 15 15 20"></polyline>
                <path d="M4 4v7a4 4 0 0 0 4 4h12"></path>
              </svg>
              <span>導航至門市</span>
            </button>
          </article>
        `;
      })
      .join("");

    if (els.storeScrollHint) {
      els.storeScrollHint.textContent = `${state.stores.length} 間門市・向下滑動查看更多 ↓`;
    }
  }

  async function refreshNearbyStores() {
    state.stores = await dataService.getNearbyStores({
      sourceFilter: state.sourceFilter,
      query: state.searchQuery,
    });

    if (
      state.stores.length > 0 &&
      !state.stores.some((s) => s.id === state.selectedStoreId)
    ) {
      state.selectedStoreId = state.stores[0].id;
    }

    renderMapPins();
    renderStoreList();
    await renderLocationHeader();
  }

  function selectStore(storeId, scrollIntoView = false) {
    state.selectedStoreId = storeId;
    renderMapPins();
    renderStoreList();

    const selected = state.stores.find((s) => s.id === storeId);
    if (state.map && selected?.lat && selected?.lng) {
      state.map.easeTo({
        center: [selected.lng, selected.lat],
        duration: 380,
      });
    }

    if (scrollIntoView && els.storeList) {
      const targetCard = els.storeList.querySelector(`[data-store-id="${storeId}"]`);
      if (targetCard) {
        targetCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    }
  }

  function bindEvents() {
    // Search bar input & submit (redirect to live map page with query)
    if (els.searchInput) {
      els.searchInput.addEventListener("input", (e) => {
        if (els.searchClear) {
          els.searchClear.classList.toggle("is-visible", e.target.value.trim().length > 0);
        }
      });
    }

    if (els.searchClear) {
      els.searchClear.addEventListener("click", async () => {
        state.searchQuery = "";
        els.searchInput.value = "";
        els.searchClear.classList.remove("is-visible");
        await refreshNearbyStores();
        els.searchInput.focus();
      });
    }

    if (els.searchForm) {
      els.searchForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const query = els.searchInput ? els.searchInput.value.trim() : "";
        if (!query) {
          ui.showToast("請輸入超商門市或食品關鍵字");
          els.searchInput?.focus();
          return;
        }
        window.location.href = `pages/map.html?q=${encodeURIComponent(query)}`;
      });
    }

    // Ranking list: like button & item click
    if (els.rankingList) {
      els.rankingList.addEventListener("click", async (e) => {
        const likeBtn = e.target.closest(".btn-like");
        if (likeBtn) {
          const rankingId = likeBtn.dataset.rankingId;
          const result = await dataService.toggleRankingLike(rankingId);
          likeBtn.classList.toggle("is-liked", result.isLiked);
          likeBtn.setAttribute("aria-pressed", String(result.isLiked));
          const countEl = likeBtn.querySelector(".like-count");
          if (countEl) countEl.textContent = result.likesDisplay;
          ui.showToast(result.isLiked ? "已加入個人收藏清單" : "已從個人收藏移除");
          return;
        }

        const rowLeft = e.target.closest(".ranking-item-left");
        if (rowLeft) {
          const foodName = rowLeft.closest(".ranking-item")?.dataset.foodName;
          if (foodName && els.searchInput) {
            state.searchQuery = foodName;
            els.searchInput.value = foodName;
            if (els.searchClear) els.searchClear.classList.add("is-visible");
            await refreshNearbyStores();
            const section = document.getElementById("nearby-section");
            if (section) section.scrollIntoView({ behavior: "smooth" });
            ui.showToast(`已連動地圖篩選「${foodName}」`);
          }
        }
      });

      els.rankingList.addEventListener("keydown", (e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        const rowLeft = e.target.closest(".ranking-item-left");
        if (!rowLeft) return;
        e.preventDefault();
        rowLeft.click();
      });
    }

    // Store card click & navigation button
    if (els.storeList) {
      els.storeList.addEventListener("click", (e) => {
        const navBtn = e.target.closest(".btn-navigate");
        if (navBtn) {
          e.stopPropagation();
          const cardEl = navBtn.closest("[data-store-id]");
          const store = state.stores.find((s) => s.id === cardEl?.dataset.storeId) || {
            name: navBtn.dataset.navStore,
          };
          ui.openStoreNavigation(store);
          return;
        }

        const foodRow = e.target.closest(".store-item-row[data-open-food]");
        if (foodRow && ui.openFoodDetailModal) {
          e.stopPropagation();
          const store = state.stores.find((s) => s.id === foodRow.dataset.foodStore);
          if (store && store.featuredItem) {
            selectStore(store.id, false);
            ui.openFoodDetailModal({
              item: store.featuredItem,
              store,
              isLiked: store.featuredItem.isLiked,
              onToggleLike: (_, nextLiked) => {
                store.featuredItem.isLiked = nextLiked;
              },
            });
          }
          return;
        }

        const card = e.target.closest(".store-card");
        if (card) {
          selectStore(card.dataset.storeId, false);
        }
      });
    }

    // Map filter toggle (all / official / community)
    els.filterButtons.forEach((btn) => {
      btn.addEventListener("click", async () => {
        state.sourceFilter = btn.dataset.sourceFilter || "all";

        els.filterButtons.forEach((b) => {
          b.classList.toggle("is-active", b.dataset.sourceFilter === state.sourceFilter);
        });

        await refreshNearbyStores();
      });
    });

    // Map zoom & recenter controls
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
        ui.showToast("已重新置中至目前位置：台北・公館商圈");
      });
    }
  }

  async function init() {
    cacheElements();
    const loc = await dataService.getLocationContext();
    initMapLibreMap(loc);
    bindEvents();
    await Promise.all([
      renderRankings(),
      renderCommunityPost(),
      refreshNearbyStores(),
    ]);
    fitMapToStores(false);
  }

  document.addEventListener("DOMContentLoaded", init);
})(window);
