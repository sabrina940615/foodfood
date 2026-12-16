/**
 * 珍食友善 (Food Rescue Friendly) - 社群動態控制器
 */

(function (global) {
  const { dataService, ui } = global.FoodRescue;

  const state = {
    district: "all",
    chain: "all",
    sortBy: "latest",
    posts: [],
  };

  const els = {};

  function cacheElements() {
    els.districtSelect = document.getElementById("community-filter-district");
    els.chainSelect = document.getElementById("community-filter-chain");
    els.sortSelect = document.getElementById("community-sort");
    els.refreshBtn = document.getElementById("btn-refresh-feed");
    els.postsList = document.getElementById("community-posts-list");
    els.trendingList = document.getElementById("community-trending-list");
    els.impactCount = document.getElementById("impact-monthly-count");
    els.modalBackdrop = document.getElementById("post-detail-modal");
    els.modalClose = document.getElementById("post-modal-close");
    els.modalTitle = document.getElementById("post-modal-title");
    els.modalBody = document.getElementById("post-modal-body");
  }

  function escapeHtml(str) {
    return String(str)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  function renderAvatar(post) {
    if (post.isAnonymous) {
      return `
        <div class="feed-avatar is-anon" aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
            <circle cx="12" cy="7" r="4"></circle>
          </svg>
        </div>
      `;
    }
    if (!post.isAnonymous && post.isOwnPost && ui.renderAvatarMarkup) {
      return `<div class="feed-avatar is-user-avatar" aria-hidden="true">${ui.renderAvatarMarkup()}</div>`;
    }
    const initial = post.authorName.slice(0, 1);
    return `<div class="feed-avatar is-named" aria-hidden="true">${escapeHtml(initial)}</div>`;
  }

  function renderPostCard(post) {
    const imgSrc = post.imageUrl.startsWith("data:") ? post.imageUrl : `../${post.imageUrl}`;

    return `
      <article class="feed-post-card" data-post-id="${escapeHtml(post.id)}">
        <div class="feed-post-header">
          <div class="feed-author-wrap">
            ${renderAvatar(post)}
            <div>
              <p class="feed-author-name">${escapeHtml(post.authorName)}</p>
              <p class="feed-store-loc">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                  <circle cx="12" cy="10" r="3"></circle>
                </svg>
                <span>${escapeHtml(post.storeName)}（距離 ${post.distanceMeters}m）</span>
              </p>
            </div>
          </div>
          <span class="feed-time">${escapeHtml(post.publishedAgo)}</span>
        </div>

        <span class="feed-stock-pill">架上剩餘數量：${post.reportedStock} 件</span>

        <div class="feed-content-row">
          <div class="feed-photo-box" data-open-post="${escapeHtml(post.id)}" title="點擊查看貼文詳情">
            <img
              src="${escapeHtml(imgSrc)}"
              alt="${escapeHtml(post.foodName)}"
              loading="lazy"
              onerror="this.parentElement.innerHTML = FoodRescue.ui.renderFoodThumbnailSvg('${escapeHtml(post.thumbType || "bento")}')"
            />
          </div>

          <div class="feed-item-details">
            <h2 class="feed-food-title" data-open-post="${escapeHtml(post.id)}">${escapeHtml(post.foodName)}</h2>

            <div class="feed-price-row">
              <span class="feed-price-label">特價</span>
              <span class="feed-price-sale">NT$ ${post.salePrice}</span>
              <span class="feed-price-orig">NT$ ${post.originalPrice}</span>
            </div>

            <span class="feed-savings-tag">省下 NT$ ${post.savedAmount}</span>
            <p class="feed-quote">${escapeHtml(post.content)}</p>
          </div>
        </div>

        <div class="feed-post-footer">
          <div class="feed-footer-actions">
            <button
              type="button"
              class="btn-post-like ${post.isLiked ? "is-liked" : ""}"
              data-like-post="${escapeHtml(post.id)}"
              aria-label="喜歡這則貼文"
              aria-pressed="${post.isLiked}"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
              </svg>
              <span>${post.likesCount}</span>
            </button>

            <button type="button" class="btn-post-detail-link" data-open-post="${escapeHtml(post.id)}">
              查看貼文詳情
            </button>
          </div>

          <a href="map.html?store=${encodeURIComponent(post.storeId)}" class="feed-map-link">
            查看門市即時庫存地圖 →
          </a>
        </div>
      </article>
    `;
  }

  function renderPosts() {
    if (!els.postsList) return;

    if (state.posts.length === 0) {
      els.postsList.innerHTML = `
        <div class="surface-card" style="padding: 42px 24px; text-align: center; color: var(--text-muted);">
          目前篩選條件下沒有符合的社群通報貼文，試著切換地區或超商通路吧！
        </div>
      `;
      return;
    }

    els.postsList.innerHTML = state.posts.map(renderPostCard).join("");
  }

  async function renderSidebar() {
    const { monthlyRescued, top5 } = await dataService.getCommunitySidebarData();

    if (els.impactCount) {
      els.impactCount.textContent = monthlyRescued.toLocaleString("en-US");
    }

    if (els.trendingList) {
      els.trendingList.innerHTML = top5
        .map(
          (item) => `
          <li>
            <a href="map.html?q=${encodeURIComponent(item.name)}" class="trending-item">
              <span class="trending-rank-num">${item.rank}</span>
              <div>
                <p class="trending-item-name">${escapeHtml(item.chain)} ${escapeHtml(item.name)}</p>
                <p class="trending-item-meta">收藏 ${item.rescues} 次</p>
              </div>
            </a>
          </li>
        `
        )
        .join("");
    }
  }

  function openPostDetailModal(post) {
    if (!els.modalBackdrop || !post) return;
    const imgSrc = post.imageUrl.startsWith("data:") ? post.imageUrl : `../${post.imageUrl}`;

    els.modalTitle.textContent = `${post.storeName}・貼文詳情`;
    els.modalBody.innerHTML = `
      <div class="feed-post-header">
        <div class="feed-author-wrap">
          ${renderAvatar(post)}
          <div>
            <p class="feed-author-name">${escapeHtml(post.authorName)}</p>
            <p class="feed-store-loc">${escapeHtml(post.storeName)}（距離 ${post.distanceMeters}m）</p>
          </div>
        </div>
        <span class="feed-time">${escapeHtml(post.publishedAgo)}</span>
      </div>

      <div class="feed-photo-box" style="height: 200px; cursor: default;">
        <img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(post.foodName)}" />
      </div>

      <div>
        <h4 class="feed-food-title" style="cursor: default;">${escapeHtml(post.foodName)}</h4>
        <div class="feed-price-row" style="margin-top: 6px;">
          <span class="feed-price-label">特價</span>
          <span class="feed-price-sale">NT$ ${post.salePrice}</span>
          <span class="feed-price-orig">NT$ ${post.originalPrice}</span>
          <span class="feed-savings-tag">省下 NT$ ${post.savedAmount}</span>
        </div>
        <p class="feed-quote" style="margin-top: 10px;">${escapeHtml(post.content)}</p>
      </div>

      <div class="post-sync-tags">
        <div>🧾 <strong>省錢帳本自動識別</strong>：已識別品項「${escapeHtml(post.foodName)}」，可匯入個人帳本累積省下 NT$ ${post.savedAmount}。</div>
        <div>📍 <strong>地圖即時同步</strong>：架上剩餘數量「${post.reportedStock} 件」同步作為門市非官方庫存參考。</div>
      </div>

      <div style="display: flex; gap: 10px; justify-content: flex-end; flex-wrap: wrap;">
        <a href="map.html?store=${encodeURIComponent(post.storeId)}" class="btn-back-home">
          查看門市即時庫存地圖 →
        </a>
      </div>
    `;

    els.modalBackdrop.classList.add("is-open");
  }

  function closePostDetailModal() {
    if (els.modalBackdrop) {
      els.modalBackdrop.classList.remove("is-open");
    }
  }

  async function refreshPosts() {
    state.posts = await dataService.getCommunityPosts({
      district: state.district,
      chain: state.chain,
      sortBy: state.sortBy,
    });
    renderPosts();
  }

  function bindEvents() {
    [
      [els.districtSelect, "district"],
      [els.chainSelect, "chain"],
      [els.sortSelect, "sortBy"],
    ].forEach(([el, key]) => {
      if (!el) return;
      el.addEventListener("change", async (e) => {
        state[key] = e.target.value;
        await refreshPosts();
      });
    });

    if (els.postsList) {
      els.postsList.addEventListener("click", async (e) => {
        const likeBtn = e.target.closest("[data-like-post]");
        if (likeBtn) {
          const postId = likeBtn.dataset.likePost;
          const { isLiked } = await dataService.togglePostLike(postId);
          ui.showToast(isLiked ? "已按讚這則惜食情報" : "已取消按讚");
          await refreshPosts();
          return;
        }

        const openTrigger = e.target.closest("[data-open-post]");
        if (openTrigger) {
          const post = state.posts.find((p) => p.id === openTrigger.dataset.openPost);
          openPostDetailModal(post);
        }
      });
    }

    if (els.refreshBtn) {
      els.refreshBtn.addEventListener("click", async () => {
        els.refreshBtn.classList.remove("is-refreshing");
        void els.refreshBtn.offsetWidth;
        els.refreshBtn.classList.add("is-refreshing");
        setTimeout(() => els.refreshBtn?.classList.remove("is-refreshing"), 460);
        await Promise.all([refreshPosts(), renderSidebar()]);
        ui.showToast("已刷新最新社群動態");
      });
    }

    global.addEventListener("storage", (e) => {
      if (
        e.key === "food_rescue_user_posts" ||
        e.key === "food_rescue_post_likes" ||
        e.key === "food_rescue_user_profile_v1"
      ) {
        ui.syncNavbarAvatar?.();
        refreshPosts();
        renderSidebar();
      }
    });

    if (els.modalClose) {
      els.modalClose.addEventListener("click", closePostDetailModal);
    }
    if (els.modalBackdrop) {
      els.modalBackdrop.addEventListener("click", (e) => {
        if (e.target === els.modalBackdrop) closePostDetailModal();
      });
    }
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closePostDetailModal();
    });
  }

  async function init() {
    cacheElements();
    bindEvents();
    await Promise.all([refreshPosts(), renderSidebar()]);

    // 每 30 秒重新計算「幾分鐘前通報」，讓動態牆時間隨現實時間流逝更新
    setInterval(() => {
      if (document.hidden) return;
      if (els.modalBackdrop?.classList.contains("is-open")) return;
      refreshPosts();
    }, 30000);
  }

  document.addEventListener("DOMContentLoaded", init);
})(window);
