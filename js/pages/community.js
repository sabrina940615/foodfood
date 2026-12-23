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
    reportingPostId: "",
    openCommentPostIds: new Set(),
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
    els.reportModalBackdrop = document.getElementById("report-post-modal");
    els.reportModalClose = document.getElementById("report-modal-close");
    els.reportForm = document.getElementById("report-post-form");
    els.reportNoteInput = document.getElementById("report-note-input");
    els.reportCancelBtn = document.getElementById("btn-report-cancel");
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
          <div class="feed-photo-box">
            <img
              src="${escapeHtml(imgSrc)}"
              alt="${escapeHtml(post.foodName)}"
              loading="lazy"
              onerror="this.parentElement.innerHTML = FoodRescue.ui.renderFoodThumbnailSvg('${escapeHtml(post.thumbType || "bento")}')"
            />
          </div>

          <div class="feed-item-details">
            <h2 class="feed-food-title">${escapeHtml(post.foodName)}</h2>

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

            <button
              type="button"
              class="btn-post-comment ${state.openCommentPostIds.has(post.id) ? "is-open" : ""}"
              data-toggle-comments="${escapeHtml(post.id)}"
              aria-expanded="${state.openCommentPostIds.has(post.id)}"
              aria-label="查看或新增留言（目前 ${post.commentsCount || 0} 則）"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
              </svg>
              <span>${post.commentsCount || 0}</span>
            </button>

            <button
              type="button"
              class="btn-post-report ${post.isReported ? "is-reported" : ""}"
              data-report-post="${escapeHtml(post.id)}"
              title="${post.isReported ? "已送出檢舉，審核中" : "檢舉無關或違規內容"}"
              ${post.isReported ? "disabled" : ""}
            >
              ${post.isReported ? "⚑ 已檢舉" : "⚑ 檢舉"}
            </button>
          </div>

          <div class="feed-footer-links">
            <a href="map.html?store=${encodeURIComponent(post.storeId)}" class="feed-map-link">
              查看門市即時地圖
            </a>
          </div>
        </div>

        <section
          class="post-comments-section"
          data-comments-panel="${escapeHtml(post.id)}"
          aria-label="貼文留言區"
          ${state.openCommentPostIds.has(post.id) ? "" : "hidden"}
        >
          <div class="post-comments-list" data-comments-list="${escapeHtml(post.id)}"></div>
          <form class="post-comment-form" data-comment-form="${escapeHtml(post.id)}">
            <div class="comment-input-row">
              <input
                type="text"
                class="comment-input"
                placeholder="輸入留言，例如：感謝通報，剛去買到最後一個！"
                maxlength="200"
                aria-label="輸入留言內容"
              />
              <button type="submit" class="btn-comment-submit">送出</button>
            </div>
            <label class="comment-anon-label">
              <input type="checkbox" class="comment-anon-checkbox" />
              <span>以匿名珍食戰士身分留言</span>
            </label>
          </form>
        </section>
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
    state.openCommentPostIds.forEach((postId) => {
      renderInlineComments(postId);
    });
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
                <p class="trending-item-meta">本週搶救 ${item.rescues} 次</p>
              </div>
            </a>
          </li>
        `
        )
        .join("");
    }
  }

  function renderCommentAvatar(comment) {
    if (comment.isAnonymous) {
      return `
        <div class="comment-avatar is-anon" aria-hidden="true">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
            <circle cx="12" cy="7" r="4"></circle>
          </svg>
        </div>
      `;
    }
    if (comment.isOwnComment && ui.renderAvatarMarkup) {
      return `<div class="comment-avatar is-user-avatar" aria-hidden="true">${ui.renderAvatarMarkup()}</div>`;
    }
    return `<div class="comment-avatar is-named" aria-hidden="true">${escapeHtml(String(comment.authorName || "友").slice(0, 1))}</div>`;
  }

  async function renderInlineComments(postId) {
    const listEl = els.postsList?.querySelector(`[data-comments-list="${postId}"]`);
    if (!listEl) return;
    const comments = await dataService.getPostComments(postId);

    const listHtml =
      comments.length > 0
        ? comments
            .map(
              (c) => `
              <div class="post-comment-item">
                ${renderCommentAvatar(c)}
                <div class="comment-body-wrap">
                  <div class="comment-meta">
                    <span class="comment-author">${escapeHtml(c.authorName)}</span>
                    <span class="comment-time">${escapeHtml(c.publishedAgo || "剛剛")}</span>
                  </div>
                  <p class="comment-text">${escapeHtml(c.content)}</p>
                </div>
              </div>
            `
            )
            .join("")
        : `<p class="comment-empty-hint">目前還沒有留言，歡迎分享你的購買情報或心得！</p>`;

    listEl.innerHTML = listHtml;
  }

  function openReportModal(postId) {
    if (!els.reportModalBackdrop) return;
    state.reportingPostId = postId;
    if (els.reportForm) {
      const firstRadio = els.reportForm.querySelector('input[name="reportReason"]');
      if (firstRadio) firstRadio.checked = true;
    }
    if (els.reportNoteInput) els.reportNoteInput.value = "";
    els.reportModalBackdrop.classList.add("is-open");
  }

  function closeReportModal() {
    state.reportingPostId = "";
    if (els.reportModalBackdrop) {
      els.reportModalBackdrop.classList.remove("is-open");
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

        const reportBtn = e.target.closest("[data-report-post]");
        if (reportBtn) {
          const postId = reportBtn.dataset.reportPost;
          openReportModal(postId);
          return;
        }

        const commentToggle = e.target.closest("[data-toggle-comments]");
        if (commentToggle) {
          const postId = commentToggle.dataset.toggleComments;
          const panel = els.postsList.querySelector(`[data-comments-panel="${postId}"]`);
          if (!panel) return;
          const willOpen = !state.openCommentPostIds.has(postId);
          if (willOpen) {
            state.openCommentPostIds.add(postId);
            panel.hidden = false;
            commentToggle.classList.add("is-open");
            commentToggle.setAttribute("aria-expanded", "true");
            await renderInlineComments(postId);
            panel.querySelector(".comment-input")?.focus();
          } else {
            state.openCommentPostIds.delete(postId);
            panel.hidden = true;
            commentToggle.classList.remove("is-open");
            commentToggle.setAttribute("aria-expanded", "false");
          }
          return;
        }
      });

      els.postsList.addEventListener("submit", async (e) => {
        const form = e.target.closest("[data-comment-form]");
        if (!form) return;
        e.preventDefault();
        const postId = form.dataset.commentForm;
        const input = form.querySelector(".comment-input");
        const anonCheckbox = form.querySelector(".comment-anon-checkbox");
        const content = input ? input.value.trim() : "";
        if (!content) {
          ui.showToast("請輸入留言內容");
          input?.focus();
          return;
        }
        await dataService.addPostComment(postId, {
          content,
          isAnonymous: Boolean(anonCheckbox?.checked),
        });
        if (input) input.value = "";
        state.openCommentPostIds.add(postId);
        await refreshPosts();
        ui.showToast("已發布留言！");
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

    if (els.reportModalClose) {
      els.reportModalClose.addEventListener("click", closeReportModal);
    }
    if (els.reportCancelBtn) {
      els.reportCancelBtn.addEventListener("click", closeReportModal);
    }
    if (els.reportModalBackdrop) {
      els.reportModalBackdrop.addEventListener("click", (e) => {
        if (e.target === els.reportModalBackdrop) closeReportModal();
      });
    }
    if (els.reportForm) {
      els.reportForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!state.reportingPostId) return;
        const checked = els.reportForm.querySelector('input[name="reportReason"]:checked');
        const reason = checked ? checked.value : "非超商即期食品或無關照片";
        const note = els.reportNoteInput ? els.reportNoteInput.value.trim() : "";
        await dataService.reportCommunityPost(state.reportingPostId, reason, note);
        closeReportModal();
        ui.showToast("已收到檢舉，經管理員審核違規後將會下架");
        await refreshPosts();
      });
    }
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeReportModal();
      }
    });
  }

  async function init() {
    cacheElements();
    bindEvents();
    await Promise.all([refreshPosts(), renderSidebar()]);

    // 每 30 秒重新計算「幾分鐘前通報」，讓動態牆時間隨現實時間流逝更新
    setInterval(() => {
      if (document.hidden) return;
      if (document.activeElement?.classList?.contains("comment-input")) return;
      if (els.reportModalBackdrop?.classList.contains("is-open")) return;
      refreshPosts();
    }, 30000);
  }

  document.addEventListener("DOMContentLoaded", init);
})(window);
