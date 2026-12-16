/**
 * 珍食友善 (Food Rescue Friendly) - 我的收藏控制器
 */

(function (global) {
  const { dataService, ui } = global.FoodRescue;

  const CATEGORIES = [
    { key: "all", label: "全部收藏" },
    { key: "便當與熟食", label: "便當與熟食" },
    { key: "飯糰與手卷", label: "飯糰與手卷" },
    { key: "烘焙與甜點", label: "烘焙與甜點" },
    { key: "輕食與飲品", label: "輕食與飲品" },
  ];

  const state = {
    category: "all",
    inStockOnly: false,
    showAll: false,
    items: [],
    totalCount: 0,
    categoryCounts: {},
  };

  const els = {};

  function cacheElements() {
    els.headerCount = document.getElementById("fav-header-count");
    els.categoryPills = document.getElementById("fav-category-pills");
    els.inStockToggle = document.getElementById("toggle-instock-only");
    els.grid = document.getElementById("favorites-grid");
    els.emptyBox = document.getElementById("favorites-empty");
    els.emptyText = document.getElementById("favorites-empty-text");
    els.footerActions = document.getElementById("favorites-footer-actions");
    els.loadMoreBtn = document.getElementById("btn-load-more-fav");
    els.exportBtn = document.getElementById("btn-export-fav");
    els.clearBtn = document.getElementById("btn-clear-fav");
  }

  function escapeHtml(str) {
    return String(str)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  function renderCategoryPills() {
    if (!els.categoryPills) return;

    els.categoryPills.innerHTML = CATEGORIES.map((cat) => {
      const count = state.categoryCounts[cat.key] || 0;
      const isActive = state.category === cat.key;
      return `
        <button
          type="button"
          class="fav-cat-btn ${isActive ? "is-active" : ""}"
          data-category="${escapeHtml(cat.key)}"
          role="tab"
          aria-selected="${isActive}"
        >
          ${escapeHtml(cat.label)} (${count})
        </button>
      `;
    }).join("");
  }

  function renderCard(item) {
    const imgSrc = `../${item.imageUrl}`;
    const hasStock = item.nearbyStoreCount > 0;

    const statusPillHtml = hasStock
      ? `
        <span class="stock-status-pill is-available">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" aria-hidden="true">
            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
            <circle cx="12" cy="10" r="3"></circle>
          </svg>
          <span>${escapeHtml(item.firstStoreShort)} 架上剩餘 ${item.firstStoreStock} ${escapeHtml(item.firstStoreUnit)}</span>
        </span>
      `
      : `<span class="stock-status-pill is-unavailable">周邊 1km 內暫無即期存貨</span>`;

    const actionHtml = hasStock
      ? `
        <a href="map.html?q=${encodeURIComponent(item.name)}" class="btn-card-action">
          在地圖上查看 ${item.nearbyStoreCount} 家門市庫存 →
        </a>
      `
      : `
        <a href="map.html?q=${encodeURIComponent(item.name)}" class="btn-card-action">
          前往地圖查看周邊門市 →
        </a>
      `;

    return `
      <article class="product-card" data-food-id="${escapeHtml(item.id)}">
        <div class="product-card-top">
          <span class="chain-program-text">${escapeHtml(item.chain)}（${escapeHtml(item.discountShort)}）</span>
          <button
            type="button"
            class="btn-card-heart is-liked"
            data-remove-id="${escapeHtml(item.id)}"
            aria-label="從我的收藏移除 ${escapeHtml(item.name)}"
            title="移除收藏"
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

        <h2 class="product-title">${escapeHtml(item.name)}</h2>

        <div class="product-price-row">
          <div class="product-price-left">
            <span class="price-now">NT$ ${item.salePrice}</span>
            <span class="price-was">NT$ ${item.originalPrice}</span>
          </div>
        </div>

        ${statusPillHtml}
        ${actionHtml}
      </article>
    `;
  }

  function renderFavorites() {
    if (els.headerCount) {
      els.headerCount.textContent = `(${state.totalCount})`;
    }

    renderCategoryPills();

    if (state.items.length === 0) {
      if (els.grid) els.grid.innerHTML = "";
      if (els.emptyBox) {
        els.emptyBox.hidden = false;
        if (els.emptyText) {
          els.emptyText.textContent =
            state.totalCount === 0
              ? "目前還沒有收藏的惜食商品，快去逛逛熱門排行榜或惜食地圖吧！"
              : "目前篩選條件下沒有符合的收藏商品，試著切換分類或關閉「僅顯示附近有庫存」。";
        }
      }
      if (els.footerActions) {
        els.footerActions.style.display = state.totalCount > 0 ? "flex" : "none";
      }
      if (els.loadMoreBtn) els.loadMoreBtn.style.display = "none";
      return;
    }

    if (els.emptyBox) els.emptyBox.hidden = true;
    if (els.footerActions) els.footerActions.style.display = "flex";

    const visibleItems = state.showAll ? state.items : state.items.slice(0, 6);
    if (els.grid) {
      els.grid.innerHTML = visibleItems.map(renderCard).join("");
    }

    if (els.loadMoreBtn) {
      if (state.items.length <= 6) {
        els.loadMoreBtn.style.display = "none";
      } else {
        els.loadMoreBtn.style.display = "inline-flex";
        els.loadMoreBtn.textContent = state.showAll
          ? "收合部分收藏（第 2 / 2 頁）"
          : "載入更多收藏（第 1 / 2 頁）";
      }
    }
  }

  async function refreshFavorites() {
    const res = await dataService.getFavoriteItems({
      category: state.category,
      inStockOnly: state.inStockOnly,
    });
    state.items = res.items;
    state.totalCount = res.totalCount;
    state.categoryCounts = res.categoryCounts;
    renderFavorites();
  }

  function bindEvents() {
    if (els.categoryPills) {
      els.categoryPills.addEventListener("click", async (e) => {
        const btn = e.target.closest("[data-category]");
        if (!btn) return;
        state.category = btn.dataset.category;
        state.showAll = false;
        await refreshFavorites();
      });
    }

    if (els.inStockToggle) {
      els.inStockToggle.addEventListener("change", async (e) => {
        state.inStockOnly = e.target.checked;
        state.showAll = false;
        await refreshFavorites();
      });
    }

    if (els.loadMoreBtn) {
      els.loadMoreBtn.addEventListener("click", () => {
        state.showAll = !state.showAll;
        renderFavorites();
      });
    }

    if (els.grid) {
      els.grid.addEventListener("click", async (e) => {
        const removeBtn = e.target.closest("[data-remove-id]");
        if (removeBtn) {
          const id = removeBtn.dataset.removeId;
          await dataService.toggleFoodLike(id);
          ui.showToast("已從我的收藏移除");
          await refreshFavorites();
        }
      });
    }

    if (els.exportBtn) {
      els.exportBtn.addEventListener("click", async () => {
        const text = await dataService.exportFavoritesText();
        if (!text) {
          ui.showToast("目前收藏清單為空，無法匯出");
          return;
        }
        let copied = false;
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(text);
            copied = true;
          }
        } catch (_) {
          copied = false;
        }
        if (!copied) {
          try {
            const ta = document.createElement("textarea");
            ta.value = text;
            ta.setAttribute("readonly", "");
            ta.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0;";
            document.body.appendChild(ta);
            ta.select();
            copied = Boolean(document.execCommand("copy"));
            ta.remove();
          } catch (_) {
            copied = false;
          }
        }
        ui.showToast(
          copied ? "已將我的收藏清單複製到剪貼簿" : `共 ${state.totalCount} 項收藏已整理完成`
        );
      });
    }

    if (els.clearBtn) {
      els.clearBtn.addEventListener("click", async () => {
        if (state.totalCount === 0) return;
        if (!window.confirm("確定要清空所有已收藏的惜食商品嗎？")) return;
        await dataService.clearAllFavorites();
        ui.showToast("已清空我的收藏清單");
        await refreshFavorites();
      });
    }
  }

  async function init() {
    cacheElements();
    bindEvents();
    await refreshFavorites();
  }

  document.addEventListener("DOMContentLoaded", init);
})(window);
