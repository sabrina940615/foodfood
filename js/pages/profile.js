/**
 * 珍食友善 (Food Rescue Friendly) - 個人檔案頁控制器
 */

(function (global) {
  const { dataService, ui } = global.FoodRescue;

  const POSTS_PER_PAGE = 5;

  const state = {
    profile: null,
    currentPage: 1,
    pendingDeletePostId: null,
    draftAvatar: { avatarType: "preset", avatarId: "boy", avatarUrl: "" },
  };

  const els = {};

  function cacheElements() {
    els.avatarCircle = document.getElementById("profile-avatar-circle");
    els.btnOpenAvatarPicker = document.getElementById("btn-open-avatar-picker");
    els.avatarModal = document.getElementById("avatar-picker-modal");
    els.btnCloseAvatarModal = document.getElementById("btn-close-avatar-modal");
    els.avatarPresetGrid = document.getElementById("avatar-preset-grid");
    els.avatarFileInput = document.getElementById("avatar-file-input");
    els.btnUploadAvatarFile = document.getElementById("btn-upload-avatar-file");
    els.avatarCustomChip = document.getElementById("avatar-custom-chip");
    els.avatarCustomPreviewImg = document.getElementById("avatar-custom-preview-img");
    els.btnCancelAvatar = document.getElementById("btn-cancel-avatar");
    els.btnSaveAvatar = document.getElementById("btn-save-avatar");

    els.nicknameHeading = document.getElementById("profile-nickname-heading");
    els.btnEditNickname = document.getElementById("btn-edit-nickname");
    els.nicknameForm = document.getElementById("nickname-edit-form");
    els.nicknameInput = document.getElementById("nickname-input");
    els.btnCancelNickname = document.getElementById("btn-cancel-nickname");
    els.tagsGrid = document.getElementById("profile-tags-grid");
    els.tagForm = document.getElementById("custom-tag-form");
    els.tagInput = document.getElementById("custom-tag-input");
    els.btnCancelTag = document.getElementById("btn-cancel-tag");
    els.postsBadge = document.getElementById("profile-posts-badge");
    els.postsSummary = document.getElementById("profile-posts-summary");
    els.postsList = document.getElementById("profile-posts-list");
    els.postsPagination = document.getElementById("profile-posts-pagination");
    els.deleteModal = document.getElementById("delete-post-modal");
    els.btnCloseDeleteModal = document.getElementById("btn-close-delete-modal");
    els.deleteLedgerOption = document.getElementById("delete-ledger-option");
    els.chkDeleteLedger = document.getElementById("chk-delete-ledger");
    els.btnCancelDeletePost = document.getElementById("btn-cancel-delete-post");
    els.btnConfirmDeletePost = document.getElementById("btn-confirm-delete-post");
    els.sideFavDesc = document.getElementById("side-fav-desc");
    els.sideFavCount = document.getElementById("side-fav-count");
    els.sideFavInStock = document.getElementById("side-fav-instock");
    els.sideSavingsDesc = document.getElementById("side-savings-desc");
    els.sideSavingsAmount = document.getElementById("side-savings-amount");
    els.sideSavingsItems = document.getElementById("side-savings-items");
    els.modalBackdrop = document.getElementById("profile-post-modal");
    els.modalTitle = document.getElementById("profile-modal-title");
    els.modalBody = document.getElementById("profile-modal-body");
    els.btnCloseModal = document.getElementById("btn-close-modal");
  }

  function escapeHtml(str) {
    return String(str)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  function renderTagsGrid() {
    if (!state.profile || !els.tagsGrid) return;
    const { badgeTitle, tags } = state.profile;

    const badgeIconHtml =
      state.profile.rankInfo && ui.renderRankMascotSvg
        ? `<span class="profile-badge-mascot" aria-hidden="true">${ui.renderRankMascotSvg(state.profile.rankInfo.currentTier.id)}</span>`
        : `<span aria-hidden="true">🎖️</span>`;

    const badgeHtml = `
      <a
        href="savings.html?openRank=1"
        class="profile-tag-pill is-badge"
        title="查看珍食等級制度"
      >
        ${badgeIconHtml}
        <span>${escapeHtml(badgeTitle)}</span>
      </a>
    `;

    const tagsHtml = tags
      .map(
        (tag, idx) => `
        <span class="profile-tag-pill">
          <span>${escapeHtml(tag)}</span>
          <button
            type="button"
            class="btn-remove-tag"
            data-remove-tag-idx="${idx}"
            aria-label="移除標籤 ${escapeHtml(tag)}"
            title="移除標籤"
          >×</button>
        </span>
      `
      )
      .join("");

    const addBtnHtml = `
      <button type="button" id="btn-open-add-tag" class="profile-tag-pill is-add-btn">
        + 新增自訂標籤
      </button>
    `;

    els.tagsGrid.innerHTML = `${badgeHtml}${tagsHtml}${addBtnHtml}`;
  }

  function renderHeroAvatar() {
    if (!state.profile || !els.avatarCircle) return;
    const spec = {
      avatarType: state.profile.avatarType || "preset",
      avatarId: state.profile.avatarId || "boy",
      avatarUrl: state.profile.avatarUrl || "",
    };
    els.avatarCircle.innerHTML = ui.renderAvatarMarkup(spec);
    ui.syncNavbarAvatar(spec);
  }

  function renderHero() {
    if (!state.profile) return;
    renderHeroAvatar();
    els.nicknameHeading.textContent = state.profile.nickname;
    renderTagsGrid();
  }

  function renderAvatarPickerState() {
    if (!els.avatarPresetGrid) return;
    const presets = ui.AVATAR_PRESETS || [];
    const { avatarType, avatarId, avatarUrl } = state.draftAvatar;

    els.avatarPresetGrid.innerHTML = presets
      .map((preset) => {
        const isSelected = avatarType === "preset" && avatarId === preset.id;
        return `
          <button
            type="button"
            class="avatar-preset-card ${isSelected ? "is-selected" : ""}"
            role="radio"
            aria-checked="${isSelected}"
            data-avatar-preset="${escapeHtml(preset.id)}"
          >
            <span class="avatar-preset-circle">${preset.svg}</span>
            <span class="avatar-preset-label">${escapeHtml(preset.label)}</span>
          </button>
        `;
      })
      .join("");

    if (els.avatarCustomChip && els.avatarCustomPreviewImg) {
      if (avatarType === "custom" && avatarUrl) {
        els.avatarCustomPreviewImg.src = avatarUrl;
        els.avatarCustomChip.hidden = false;
      } else {
        els.avatarCustomChip.hidden = true;
      }
    }
  }

  function openAvatarModal() {
    if (!els.avatarModal || !state.profile) return;
    state.draftAvatar = {
      avatarType: state.profile.avatarType || "preset",
      avatarId: state.profile.avatarId || "boy",
      avatarUrl: state.profile.avatarUrl || "",
    };
    renderAvatarPickerState();
    els.avatarModal.classList.add("is-open");
  }

  function closeAvatarModal() {
    if (els.avatarModal) {
      els.avatarModal.classList.remove("is-open");
    }
  }

  function cropSquareAvatarToDataUrl(file, targetSize = 256, quality = 0.85) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const side = Math.min(img.width, img.height);
          const sx = Math.max(0, Math.round((img.width - side) / 2));
          const sy = Math.max(0, Math.round((img.height - side) / 2));
          const canvas = document.createElement("canvas");
          canvas.width = targetSize;
          canvas.height = targetSize;
          const ctx = canvas.getContext("2d");
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, targetSize, targetSize);
          ctx.drawImage(img, sx, sy, side, side, 0, 0, targetSize, targetSize);
          resolve(canvas.toDataURL("image/jpeg", quality));
        };
        img.onerror = () => resolve("");
        img.src = String(reader.result || "");
      };
      reader.onerror = () => resolve("");
      reader.readAsDataURL(file);
    });
  }

  function formatCompactDiscount(post) {
    const badgeMatch = String(post.statusBadge || "").match(/(\d+(?:\.\d+)?)\s*折/);
    if (badgeMatch) return ` (${badgeMatch[1]}折)`;
    if (post.originalPrice > 0 && post.salePrice > 0 && post.salePrice < post.originalPrice) {
      const pct = Math.round((post.salePrice / post.originalPrice) * 20) * 5;
      const label = pct % 10 === 0 ? String(pct / 10) : String(pct);
      return ` (${label}折)`;
    }
    return "";
  }

  function renderPosts() {
    if (!state.profile) return;
    const { posts, totalPostCount, totalThanksCount } = state.profile;

    els.postsBadge.textContent = String(posts.length);
    els.postsSummary.textContent = `共發布 ${totalPostCount} 則惜食通報，累計獲得 ${totalThanksCount} 次感謝`;

    if (posts.length === 0) {
      state.currentPage = 1;
      els.postsList.innerHTML = `
        <div class="surface-card" style="padding: 36px 24px; text-align: center; color: var(--text-muted);">
          尚未發布惜食通報，點擊右上角「+ 發布貼文」分享第一筆好康！
        </div>
      `;
      if (els.postsPagination) {
        els.postsPagination.hidden = true;
        els.postsPagination.innerHTML = "";
      }
      return;
    }

    const totalPages = Math.max(1, Math.ceil(posts.length / POSTS_PER_PAGE));
    if (state.currentPage > totalPages) state.currentPage = totalPages;
    if (state.currentPage < 1) state.currentPage = 1;
    const startIdx = (state.currentPage - 1) * POSTS_PER_PAGE;
    const pagePosts = posts.slice(startIdx, startIdx + POSTS_PER_PAGE);

    els.postsList.innerHTML = pagePosts
      .map((post) => {
        const imgSrc = post.imageUrl.startsWith("data:") ? post.imageUrl : `../${post.imageUrl}`;
        const verifiedPrefix =
          post.isVerified && String(post.statusBadge || "").includes("驗證")
            ? "✓ 官方即時驗證 · "
            : "";
        const identityBadge = post.isAnonymous
          ? '<span class="profile-identity-tag is-anon">匿名發布</span>'
          : '<span class="profile-identity-tag is-real">實名發布</span>';
        const moderationBadge =
          post.moderationStatus === "pending_review"
            ? '<span class="profile-moderation-tag is-pending">⏳ 審核中</span>'
            : "";
        const discountHint = formatCompactDiscount(post);

        return `
          <article class="surface-card profile-post-card" data-post-id="${escapeHtml(post.id)}">
            <div class="profile-post-top">
              <div class="profile-post-store-row">
                <span class="profile-post-store">${escapeHtml(post.storeName)}</span>
                <span class="profile-post-time">· ${escapeHtml(post.publishedAgo)}</span>
              </div>
              <div class="profile-post-top-right">
                ${moderationBadge}
                ${identityBadge}
                <span class="profile-post-meta-status">${verifiedPrefix}架上剩 ${post.reportedStock} 件</span>
              </div>
            </div>

            <div class="profile-post-body">
              <div class="profile-post-details">
                <p class="profile-post-comment" data-open-post="${escapeHtml(post.id)}">${escapeHtml(post.content)}</p>

                <button type="button" class="profile-food-tag" data-open-post="${escapeHtml(post.id)}">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"></path>
                    <line x1="7" y1="7" x2="7.01" y2="7"></line>
                  </svg>
                  <span>${escapeHtml(post.foodName)} · NT$ ${post.salePrice}${discountHint}</span>
                </button>
              </div>

              <div class="profile-post-thumb" data-open-post="${escapeHtml(post.id)}">
                <img
                  src="${escapeHtml(imgSrc)}"
                  alt="${escapeHtml(post.foodName)}"
                  loading="lazy"
                  onerror="this.parentElement.innerHTML = FoodRescue.ui.renderFoodThumbnailSvg('${escapeHtml(post.thumbType || "bento")}')"
                />
              </div>
            </div>

            <div class="profile-post-pre-footer">
              <button
                type="button"
                class="btn-delete-profile-post"
                data-delete-post="${escapeHtml(post.id)}"
                aria-label="刪除貼文"
                title="刪除此則貼文"
              >
                刪除
              </button>
            </div>

            <div class="profile-post-footer">
              <div class="profile-post-stats">
                <button
                  type="button"
                  class="profile-stat-btn ${post.isLiked ? "is-liked" : ""}"
                  data-like-post="${escapeHtml(post.id)}"
                  aria-pressed="${post.isLiked}"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
                  </svg>
                  <span>${post.likesCount} 次收藏</span>
                </button>

                <span class="profile-stat-item">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                  </svg>
                  <span>${post.commentsCount} 則討論</span>
                </span>
              </div>

              <button type="button" class="btn-view-full-post" data-open-post="${escapeHtml(post.id)}">
                查看完整貼文 →
              </button>
            </div>
          </article>
        `;
      })
      .join("");

    renderPagination(totalPages);
  }

  function renderPagination(totalPages) {
    if (!els.postsPagination) return;
    if (totalPages <= 1) {
      els.postsPagination.hidden = true;
      els.postsPagination.innerHTML = "";
      return;
    }

    const prevDisabled = state.currentPage <= 1 ? "disabled" : "";
    const nextDisabled = state.currentPage >= totalPages ? "disabled" : "";

    let pageButtons = "";
    for (let i = 1; i <= totalPages; i += 1) {
      const activeClass = i === state.currentPage ? "is-active" : "";
      const ariaCurrent = i === state.currentPage ? 'aria-current="page"' : "";
      pageButtons += `
        <button type="button" class="page-btn ${activeClass}" data-page="${i}" ${ariaCurrent}>
          ${i}
        </button>
      `;
    }

    els.postsPagination.hidden = false;
    els.postsPagination.innerHTML = `
      <button type="button" class="page-btn page-nav-btn" data-page="${state.currentPage - 1}" ${prevDisabled} aria-label="上一頁">
        ‹ 上一頁
      </button>
      <div class="page-numbers">${pageButtons}</div>
      <button type="button" class="page-btn page-nav-btn" data-page="${state.currentPage + 1}" ${nextDisabled} aria-label="下一頁">
        下一頁 ›
      </button>
    `;
  }

  function openDeleteModal(postId) {
    state.pendingDeletePostId = postId;
    const targetPost = state.profile?.posts?.find((p) => p.id === postId);
    const hasSyncedLedger = Boolean(targetPost && targetPost.isUserPost && targetPost.syncToLedger !== false);

    if (els.deleteLedgerOption) {
      els.deleteLedgerOption.hidden = !hasSyncedLedger;
    }
    if (els.chkDeleteLedger) {
      els.chkDeleteLedger.checked = true;
    }
    if (els.deleteModal) {
      els.deleteModal.classList.add("is-open");
    }
  }

  function closeDeleteModal() {
    state.pendingDeletePostId = null;
    if (els.deleteModal) {
      els.deleteModal.classList.remove("is-open");
    }
  }

  function renderSidebar() {
    if (!state.profile) return;
    const { favoritesSummary, savingsSummary } = state.profile;
    const savedStr = savingsSummary.totalSaved.toLocaleString("en-US");

    els.sideFavDesc.textContent = `目前儲存 ${favoritesSummary.totalCount} 樣常吃美味，隨時連動地圖查看庫存`;
    els.sideFavCount.textContent = String(favoritesSummary.totalCount);
    els.sideFavInStock.textContent = `${favoritesSummary.inStockCount} 件周邊門市有存貨`;

    els.sideSavingsDesc.textContent = `本月已自動累計省下 NT$ ${savedStr}，搶救 ${savingsSummary.totalItems} 份即期食品`;
    els.sideSavingsAmount.textContent = `NT$ ${savedStr}`;
    els.sideSavingsItems.textContent = `搶救 ${savingsSummary.totalItems} 份即期食品`;
  }

  function openPostModal(post) {
    if (!post || !els.modalBackdrop) return;
    const imgSrc = post.imageUrl.startsWith("data:") ? post.imageUrl : `../${post.imageUrl}`;

    els.modalTitle.textContent = `${post.storeName}・貼文詳情`;
    els.modalBody.innerHTML = `
      <div class="modal-photo-box">
        <img
          src="${escapeHtml(imgSrc)}"
          alt="${escapeHtml(post.foodName)}"
          onerror="this.parentElement.innerHTML = FoodRescue.ui.renderFoodThumbnailSvg('${escapeHtml(post.thumbType || "bento")}')"
        />
      </div>

      <h4 class="profile-food-title" style="cursor: default;">${escapeHtml(post.foodName)}</h4>
      <div class="profile-price-line" style="margin-top: 6px;">
        <span class="profile-price-orig">原價 NT$ ${post.originalPrice}</span>
        <span class="profile-price-arrow">→</span>
        <span class="profile-price-paid">實付 NT$ ${post.salePrice}</span>
        <span class="profile-price-saved">現省 NT$ ${post.savedAmount}</span>
      </div>

      <p class="profile-post-comment" style="margin-top: 12px;">${escapeHtml(post.content)}</p>

      <div class="modal-meta-box">
        <div>👤 <strong>發布身分</strong>：${post.isAnonymous ? "匿名珍食戰士（匿名發布）" : `${escapeHtml(state.profile.nickname)}（實名）`}</div>
        <div>📍 <strong>回報門市</strong>：${escapeHtml(post.storeName)}（${escapeHtml(post.publishedAgo)}）</div>
        <div>📦 <strong>架上剩餘</strong>：${post.reportedStock} 件・累計 ${post.likesCount} 次收藏</div>
        ${
          post.moderationStatus === "pending_review"
            ? `<div>⏳ <strong>審核狀態</strong>：審核中（${escapeHtml(post.moderationReason || "等待管理員複審")}，尚未公開於動態牆）</div>`
            : ""
        }
      </div>

      <div class="modal-actions-row">
        <a href="map.html?store=${encodeURIComponent(post.storeId)}" class="btn-back-home">
          查看門市即時庫存地圖 →
        </a>
      </div>
    `;

    els.modalBackdrop.classList.add("is-open");
  }

  function closePostModal() {
    if (els.modalBackdrop) {
      els.modalBackdrop.classList.remove("is-open");
    }
  }

  async function loadProfile() {
    state.profile = await dataService.getUserProfileSummary();
    renderHero();
    renderPosts();
    renderSidebar();
  }

  function toggleNicknameEdit(editing) {
    els.nicknameHeading.hidden = editing;
    els.btnEditNickname.hidden = editing;
    els.nicknameForm.hidden = !editing;
    if (editing) {
      els.nicknameInput.value = state.profile.nickname;
      els.nicknameInput.focus();
      els.nicknameInput.select();
    }
  }

  function toggleAddTagForm(open) {
    els.tagForm.hidden = !open;
    if (open) {
      els.tagInput.value = "";
      els.tagInput.focus();
    }
  }

  function bindEvents() {
    els.btnEditNickname.addEventListener("click", () => toggleNicknameEdit(true));
    els.btnCancelNickname.addEventListener("click", () => toggleNicknameEdit(false));

    els.nicknameForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const nextName = els.nicknameInput.value.trim();
      if (!nextName) {
        ui.showToast("請輸入有效的個人暱稱");
        els.nicknameInput.focus();
        return;
      }
      await dataService.updateUserProfile({ nickname: nextName });
      state.profile.nickname = nextName;
      toggleNicknameEdit(false);
      renderHero();
      ui.showToast("已更新個人暱稱");
    });

    els.tagsGrid.addEventListener("click", async (e) => {
      const addBtn = e.target.closest("#btn-open-add-tag");
      if (addBtn) {
        toggleAddTagForm(true);
        return;
      }

      const removeBtn = e.target.closest("[data-remove-tag-idx]");
      if (removeBtn) {
        const idx = Number(removeBtn.dataset.removeTagIdx);
        const nextTags = state.profile.tags.filter((_, i) => i !== idx);
        await dataService.updateUserProfile({ tags: nextTags });
        state.profile.tags = nextTags;
        renderTagsGrid();
        ui.showToast("已移除個人標籤");
      }
    });

    els.btnCancelTag.addEventListener("click", () => toggleAddTagForm(false));

    els.tagForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      let raw = els.tagInput.value.trim();
      if (!raw) {
        ui.showToast("請輸入標籤名稱");
        els.tagInput.focus();
        return;
      }
      if (!raw.startsWith("#")) raw = `#${raw}`;
      if (state.profile.tags.includes(raw)) {
        ui.showToast("這個標籤已經在清單中囉");
        return;
      }
      const nextTags = [...state.profile.tags, raw];
      await dataService.updateUserProfile({ tags: nextTags });
      state.profile.tags = nextTags;
      toggleAddTagForm(false);
      renderTagsGrid();
      ui.showToast(`已新增標籤「${raw}」`);
    });

    els.postsList.addEventListener("click", async (e) => {
      const deleteBtn = e.target.closest("[data-delete-post]");
      if (deleteBtn) {
        openDeleteModal(deleteBtn.dataset.deletePost);
        return;
      }

      const likeBtn = e.target.closest("[data-like-post]");
      if (likeBtn) {
        const postId = likeBtn.dataset.likePost;
        const { isLiked } = await dataService.togglePostLike(postId);
        ui.showToast(isLiked ? "已收藏這則惜食通報" : "已取消收藏");
        await loadProfile();
        return;
      }

      const openTrigger = e.target.closest("[data-open-post]");
      if (openTrigger) {
        const post = state.profile.posts.find((p) => p.id === openTrigger.dataset.openPost);
        openPostModal(post);
      }
    });

    if (els.postsPagination) {
      els.postsPagination.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-page]");
        if (!btn || btn.disabled) return;
        const targetPage = Number(btn.dataset.page);
        if (!Number.isFinite(targetPage) || targetPage === state.currentPage) return;
        state.currentPage = targetPage;
        renderPosts();
        const headerEl = els.postsList.previousElementSibling;
        if (headerEl && headerEl.scrollIntoView) {
          headerEl.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
    }

    if (els.btnCloseDeleteModal) {
      els.btnCloseDeleteModal.addEventListener("click", closeDeleteModal);
    }
    if (els.btnCancelDeletePost) {
      els.btnCancelDeletePost.addEventListener("click", closeDeleteModal);
    }
    if (els.deleteModal) {
      els.deleteModal.addEventListener("click", (e) => {
        if (e.target === els.deleteModal) closeDeleteModal();
      });
    }
    if (els.btnConfirmDeletePost) {
      els.btnConfirmDeletePost.addEventListener("click", async () => {
        const postId = state.pendingDeletePostId;
        const shouldDeleteLedger =
          !els.deleteLedgerOption || els.deleteLedgerOption.hidden
            ? true
            : Boolean(els.chkDeleteLedger && els.chkDeleteLedger.checked);
        closeDeleteModal();
        if (!postId) return;
        const res = await dataService.deleteProfilePost(postId, {
          deleteLedgerEntry: shouldDeleteLedger,
        });
        if (res && res.preservedInLedger) {
          ui.showToast("已刪除貼文（已保留省錢帳本紀錄）");
        } else if (res && res.source === "user" && shouldDeleteLedger) {
          ui.showToast("已刪除貼文並同步移除帳本紀錄");
        } else {
          ui.showToast("已刪除貼文");
        }
        await loadProfile();
      });
    }

    els.btnCloseModal.addEventListener("click", closePostModal);
    els.modalBackdrop.addEventListener("click", (e) => {
      if (e.target === els.modalBackdrop) closePostModal();
    });

    if (els.avatarCircle) {
      els.avatarCircle.addEventListener("click", openAvatarModal);
      els.avatarCircle.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openAvatarModal();
        }
      });
    }
    if (els.btnOpenAvatarPicker) {
      els.btnOpenAvatarPicker.addEventListener("click", openAvatarModal);
    }
    if (els.btnCloseAvatarModal) {
      els.btnCloseAvatarModal.addEventListener("click", closeAvatarModal);
    }
    if (els.btnCancelAvatar) {
      els.btnCancelAvatar.addEventListener("click", closeAvatarModal);
    }
    if (els.avatarModal) {
      els.avatarModal.addEventListener("click", (e) => {
        if (e.target === els.avatarModal) closeAvatarModal();
      });
    }
    if (els.avatarPresetGrid) {
      els.avatarPresetGrid.addEventListener("click", (e) => {
        const card = e.target.closest("[data-avatar-preset]");
        if (!card) return;
        state.draftAvatar = {
          avatarType: "preset",
          avatarId: card.dataset.avatarPreset,
          avatarUrl: "",
        };
        renderAvatarPickerState();
      });
    }
    if (els.btnUploadAvatarFile && els.avatarFileInput) {
      els.btnUploadAvatarFile.addEventListener("click", () => {
        els.avatarFileInput.click();
      });
      els.avatarFileInput.addEventListener("change", async (e) => {
        const file = e.target.files && e.target.files[0];
        els.avatarFileInput.value = "";
        if (!file) return;
        const isImage =
          (file.type && file.type.startsWith("image/")) ||
          /\.(png|jpe?g|webp|gif)$/i.test(file.name || "");
        if (!isImage) {
          ui.showToast("請選擇 JPG、PNG 或 WebP 格式的圖片");
          return;
        }
        const dataUrl = await cropSquareAvatarToDataUrl(file);
        if (!dataUrl) {
          ui.showToast("圖片讀取失敗，請換一張試試");
          return;
        }
        state.draftAvatar = {
          avatarType: "custom",
          avatarId: state.draftAvatar.avatarId || "boy",
          avatarUrl: dataUrl,
        };
        renderAvatarPickerState();
      });
    }
    if (els.btnSaveAvatar) {
      els.btnSaveAvatar.addEventListener("click", async () => {
        if (!state.profile) return;
        const { avatarType, avatarId, avatarUrl } = state.draftAvatar;
        await dataService.updateUserProfile({ avatarType, avatarId, avatarUrl });
        state.profile.avatarType = avatarType;
        state.profile.avatarId = avatarId;
        state.profile.avatarUrl = avatarUrl;
        renderHeroAvatar();
        closeAvatarModal();
        ui.showToast("已更新個人頭像！");
      });
    }

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closePostModal();
        closeAvatarModal();
      }
    });
  }

  async function init() {
    cacheElements();
    bindEvents();
    await loadProfile();
  }

  document.addEventListener("DOMContentLoaded", init);
})(window);
