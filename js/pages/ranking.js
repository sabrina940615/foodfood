/**
 * 珍食友善 (Food Rescue Friendly) - 熱門排行榜控制器
 */

(function (global) {
  const { dataService, ui } = global.FoodRescue;

  const state = {
    tab: "weekly", // "weekly" | "likes"
    chain: "all",
    showAll: false,
    items: [],
  };

  const els = {};

  function cacheElements() {
    els.tabButtons = document.querySelectorAll(".ranking-tab-btn");
    els.topSectionTitle = document.getElementById("top-section-title");
    els.chainSelect = document.getElementById("ranking-chain-filter");
    els.top3Grid = document.getElementById("top3-grid");
    els.moreGrid = document.getElementById("more-ranking-grid");
    els.loadMoreBtn = document.getElementById("btn-load-more-ranking");
    els.navFavCount = document.getElementById("nav-fav-count");
  }

  function escapeHtml(str) {
    return String(str)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  function getRankBadgeHtml(rankNum) {
    if (rankNum === 1) return `<span class="rank-pill is-top1">🥇 TOP 1</span>`;
    if (rankNum === 2) return `<span class="rank-pill is-top2">🥈 TOP 2</span>`;
    if (rankNum === 3) return `<span class="rank-pill is-top3">🥉 TOP 3</span>`;
    return `<span class="rank-pill">#${rankNum}</span>`;
  }

  function renderCard(item, isTop3) {
    const imgSrc = `../${item.imageUrl}`;
    const metaLabel = isTop3 ? item.discountProgram : item.chain;

    return `
      <article class="product-card" data-food-id="${escapeHtml(item.id)}">
        <div class="product-card-top">
          <div class="product-card-badges">
            ${getRankBadgeHtml(item.rankNumber)}
            <span class="chain-program-text">${escapeHtml(metaLabel)}</span>
          </div>
          <button
            type="button"
            class="btn-card-heart ${item.isLiked ? "is-liked" : ""}"
            data-like-id="${escapeHtml(item.id)}"
            aria-label="收藏 ${escapeHtml(item.name)}"
            aria-pressed="${item.isLiked}"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
            </svg>
          </button>
        </div>

        <div class="product-photo-box">
          <img
            src="${escapeHtml(imgSrc)}"
            alt="${escapeHtml(item.name)}"
            loading="lazy"
            onerror="this.parentElement.innerHTML = FoodRescue.ui.renderFoodThumbnailSvg('${escapeHtml(item.thumbType)}')"
          />
        </div>

        <h3 class="product-title">${escapeHtml(item.name)}</h3>

        <div class="product-price-row">
          <div class="product-price-left">
            <span class="price-tag-label">惜食價</span>
            <span class="price-now">NT$ ${item.salePrice}</span>
            <span class="price-was">原價 NT$ ${item.originalPrice}</span>
          </div>
          ${isTop3 ? "" : `<span class="discount-badge-soft">${escapeHtml(item.discountShort)}</span>`}
        </div>

        <div class="likes-meta-row">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
          </svg>
          <span>${escapeHtml(item.likesFormatted)} 次收藏</span>
        </div>

        <a
          href="map.html?q=${encodeURIComponent(item.name)}"
          class="btn-card-action"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" aria-hidden="true">
            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
            <circle cx="12" cy="10" r="3"></circle>
          </svg>
          <span>查看附近有存貨門市</span>
        </a>
      </article>
    `;
  }

  async function updateFavCount() {
    if (!els.navFavCount) return;
    const { totalCount } = await dataService.getFavoriteItems();
    els.navFavCount.textContent = `(${totalCount})`;
  }

  function renderGrids() {
    const cappedItems = state.items.slice(0, 10);
    const top3 = cappedItems.slice(0, 3);
    const restAll = cappedItems.slice(3);
    const restVisible = state.showAll ? restAll : restAll.slice(0, 3);

    if (els.topSectionTitle) {
      els.topSectionTitle.textContent =
        state.tab === "weekly" ? "本週人氣 TOP 3" : "愛心收藏 TOP 3";
    }

    if (els.top3Grid) {
      els.top3Grid.innerHTML = top3.map((item) => renderCard(item, true)).join("");
    }

    if (els.moreGrid) {
      const moreSection = els.moreGrid.closest("section");
      if (moreSection) {
        moreSection.hidden = restAll.length === 0;
      }
      els.moreGrid.innerHTML = restVisible
        .map((item) => renderCard(item, false))
        .join("");
    }

    if (els.loadMoreBtn) {
      if (restAll.length <= 3) {
        els.loadMoreBtn.style.display = "none";
      } else {
        els.loadMoreBtn.style.display = "inline-flex";
        els.loadMoreBtn.textContent = state.showAll
          ? "收合部分熱門品項（第 2 / 2 頁）"
          : "載入更多熱門品項（第 1 / 2 頁）";
      }
    }
  }

  async function refreshRankings() {
    state.items = await dataService.getFullRankings({
      tab: state.tab,
      chain: state.chain,
    });
    renderGrids();
    await updateFavCount();
  }

  function bindEvents() {
    els.tabButtons.forEach((btn) => {
      btn.addEventListener("click", async () => {
        state.tab = btn.dataset.tab;
        els.tabButtons.forEach((b) => {
          const active = b.dataset.tab === state.tab;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-selected", String(active));
        });
        await refreshRankings();
      });
    });

    if (els.chainSelect) {
      els.chainSelect.addEventListener("change", async (e) => {
        state.chain = e.target.value;
        state.showAll = false;
        await refreshRankings();
      });
    }

    if (els.loadMoreBtn) {
      els.loadMoreBtn.addEventListener("click", () => {
        state.showAll = !state.showAll;
        renderGrids();
      });
    }

    document.addEventListener("click", async (e) => {
      const heartBtn = e.target.closest("[data-like-id]");
      if (!heartBtn) return;

      const foodId = heartBtn.dataset.likeId;
      const { isLiked } = await dataService.toggleFoodLike(foodId);
      ui.showToast(isLiked ? "已加入我的收藏" : "已從我的收藏移除");
      await refreshRankings();
    });
  }

  async function init() {
    cacheElements();
    bindEvents();
    await refreshRankings();
  }

  document.addEventListener("DOMContentLoaded", init);
})(window);
