/**
 * 珍食友善 (Food Rescue Friendly) - Homepage Controller
 * --------------------------------------------------------------------------
 * 負責首頁搜尋導向惜食地圖、本週人氣排行榜愛心互動與社群最新動態呈現。
 */

(function (global) {
  const { dataService, ui } = global.FoodRescue;

  const els = {};

  function cacheElements() {
    els.searchForm = document.getElementById("hero-search-form");
    els.searchInput = document.getElementById("hero-search-input");
    els.searchClear = document.getElementById("hero-search-clear");
    els.rankingList = document.getElementById("ranking-list");
    els.communityCard = document.getElementById("community-card");
  }

  function escapeHtml(str) {
    return String(str)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  async function renderRankings() {
    const items = await dataService.getWeeklyRankings("");
    if (!els.rankingList) return;

    if (items.length === 0) {
      els.rankingList.innerHTML = `<li class="empty-state">暫無本週人氣品項</li>`;
      return;
    }

    els.rankingList.innerHTML = items
      .map(
        (item, index) => `
        <li class="ranking-item" data-food-name="${escapeHtml(item.name)}">
          <div class="ranking-item-left" role="button" tabindex="0" title="前往惜食地圖搜尋此品項">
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

  function bindEvents() {
    if (els.searchInput) {
      els.searchInput.addEventListener("input", (e) => {
        if (els.searchClear) {
          els.searchClear.classList.toggle("is-visible", e.target.value.trim().length > 0);
        }
      });
    }

    if (els.searchClear) {
      els.searchClear.addEventListener("click", () => {
        els.searchInput.value = "";
        els.searchClear.classList.remove("is-visible");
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
          if (foodName) {
            window.location.href = `pages/map.html?q=${encodeURIComponent(foodName)}`;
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
  }

  async function init() {
    cacheElements();
    bindEvents();
    await Promise.all([renderRankings(), renderCommunityPost()]);
  }

  document.addEventListener("DOMContentLoaded", init);
})(window);
