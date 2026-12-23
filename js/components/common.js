/**
 * 珍食友善 (Food Rescue Friendly) - Shared UI Utilities & Components
 */

(function (global) {
  const FoodRescue = (global.FoodRescue = global.FoodRescue || {});

  function ensureToastContainer() {
    let container = document.getElementById("toast-container");
    if (!container) {
      container = document.createElement("div");
      container.id = "toast-container";
      container.className = "toast-container";
      document.body.appendChild(container);
    }
    return container;
  }

  function showToast(message) {
    const container = ensureToastContainer();
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateY(8px)";
      toast.style.transition = "opacity 180ms ease, transform 180ms ease";
      setTimeout(() => toast.remove(), 200);
    }, 2400);
  }

  function initNavbarMenu() {
    const toggleBtn = document.getElementById("mobile-menu-btn");
    const mainNav = document.getElementById("main-nav");
    if (!toggleBtn || !mainNav) return;

    function closeMenu() {
      mainNav.classList.remove("is-open");
      toggleBtn.setAttribute("aria-expanded", "false");
    }

    toggleBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const isOpen = mainNav.classList.toggle("is-open");
      toggleBtn.setAttribute("aria-expanded", String(isOpen));
    });

    mainNav.querySelectorAll(".nav-link").forEach((link) => {
      link.addEventListener("click", closeMenu);
    });

    document.addEventListener("click", (e) => {
      if (!e.target.closest(".site-header")) closeMenu();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeMenu();
    });
  }

  function initCustomSelects() {
    const selects = document.querySelectorAll(
      ".community-pill-select, .community-sort-select, .filter-pill-select, .sort-select, .chain-filter-select, .savings-month-select, .post-form-select, .manual-select"
    );
    if (selects.length === 0) return;

    const allMenus = [];

    function closeAll(exceptMenu = null) {
      allMenus.forEach(({ menu, trigger }) => {
        if (menu !== exceptMenu) {
          menu.classList.remove("is-open");
          trigger.setAttribute("aria-expanded", "false");
        }
      });
    }

    function populateMenu(select, trigger, menu) {
      menu.innerHTML = "";
      const selectedOption = select.options[select.selectedIndex];
      trigger.textContent = selectedOption ? selectedOption.textContent : "";

      Array.from(select.options).forEach((opt) => {
        const optBtn = document.createElement("button");
        optBtn.type = "button";
        optBtn.className = `custom-select-option ${opt.selected ? "is-selected" : ""}`;
        optBtn.setAttribute("role", "option");
        optBtn.setAttribute("aria-selected", String(opt.selected));
        optBtn.dataset.value = opt.value;
        optBtn.textContent = opt.textContent;

        optBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          if (select.value !== opt.value) {
            select.value = opt.value;
            select.dispatchEvent(new Event("change", { bubbles: true }));
          }
          trigger.textContent = opt.textContent;
          menu.querySelectorAll(".custom-select-option").forEach((b) => {
            const active = b.dataset.value === opt.value;
            b.classList.toggle("is-selected", active);
            b.setAttribute("aria-selected", String(active));
          });
          closeAll();
        });

        menu.appendChild(optBtn);
      });
    }

    selects.forEach((select) => {
      const wrap = select.parentElement;
      if (!wrap) return;

      const originalClasses = select.className;
      select.classList.add("custom-select-native");
      select.setAttribute("tabindex", "-1");
      select.setAttribute("aria-hidden", "true");

      const trigger = document.createElement("button");
      trigger.type = "button";
      trigger.className = `${originalClasses} custom-select-trigger`;
      trigger.setAttribute("aria-haspopup", "listbox");
      trigger.setAttribute("aria-expanded", "false");
      if (select.getAttribute("aria-label")) {
        trigger.setAttribute("aria-label", select.getAttribute("aria-label"));
      }

      const menu = document.createElement("div");
      const isRightAligned =
        originalClasses.includes("sort-select") ||
        originalClasses.includes("chain-filter-select") ||
        originalClasses.includes("savings-month-select");
      menu.className = `custom-select-menu ${isRightAligned ? "is-right" : ""}`;
      menu.setAttribute("role", "listbox");

      populateMenu(select, trigger, menu);

      select._refreshCustomSelect = () => populateMenu(select, trigger, menu);

      wrap.insertBefore(trigger, select);
      wrap.appendChild(menu);
      allMenus.push({ menu, trigger });

      trigger.addEventListener("click", (e) => {
        e.stopPropagation();
        const willOpen = !menu.classList.contains("is-open");
        closeAll(willOpen ? menu : null);
        menu.classList.toggle("is-open", willOpen);
        trigger.setAttribute("aria-expanded", String(willOpen));
      });
    });

    document.addEventListener("click", () => closeAll());
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeAll();
    });
  }

  function refreshCustomSelect(select) {
    if (select && typeof select._refreshCustomSelect === "function") {
      select._refreshCustomSelect();
    }
  }

  function getChainPinMeta(chain) {
    if (chain === "7-ELEVEN") return { cls: "is-711", short: "7-11" };
    if (chain === "全家") return { cls: "is-fm", short: "全家" };
    if (chain === "萊爾富") return { cls: "is-hl", short: "萊爾富" };
    if (chain === "OK超商") return { cls: "is-ok", short: "OK" };
    return { cls: "is-fm", short: chain || "超商" };
  }

  function openStoreNavigation(store) {
    if (!store) return;
    const dest =
      store.lat && store.lng
        ? `${store.lat},${store.lng}`
        : `${store.name || ""} ${store.address || ""}`.trim();
    const url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}&travelmode=walking`;
    global.open(url, "_blank", "noopener,noreferrer");
    showToast(`已為您開啟「${store.name}」Google Maps 步行導航`);
  }

  function renderFoodThumbnailSvg(type) {
    if (type === "onigiri") {
      return `
        <svg viewBox="0 0 64 64" aria-hidden="true">
          <rect width="64" height="64" rx="10" fill="#eef4f4"/>
          <ellipse cx="32" cy="50" rx="18" ry="4" fill="#d5e3e5"/>
          <path d="M32 13 C24 13, 13 33, 14 43 C15 47, 21 48, 32 48 C43 48, 49 47, 50 43 C51 33, 40 13, 32 13 Z" fill="#ffffff" stroke="#d0dfe1" stroke-width="1.5"/>
          <path d="M22 33 L42 33 L44 47 C40 48, 24 48, 20 47 Z" fill="#23373a"/>
          <ellipse cx="32" cy="23" rx="6" ry="3.5" fill="#e97f62"/>
          <circle cx="30" cy="22.5" r="1" fill="#f7b29d"/>
          <circle cx="34" cy="23" r="1" fill="#f7b29d"/>
        </svg>
      `;
    }
    if (type === "toast") {
      return `
        <svg viewBox="0 0 64 64" aria-hidden="true">
          <rect width="64" height="64" rx="10" fill="#eef4f4"/>
          <path d="M16 25 C16 17, 23 13, 32 13 C41 13, 48 17, 48 25 L45 48 C45 50, 43 51, 41 51 L23 51 C21 51, 19 50, 19 48 Z" fill="#d9a15b" stroke="#b57a34" stroke-width="1.5"/>
          <path d="M20 26 C20 20, 25 17, 32 17 C39 17, 44 20, 44 26 L42 47 L22 47 Z" fill="#fff7e6"/>
          <ellipse cx="32" cy="33" rx="8" ry="5" fill="#9a72c7" opacity="0.72"/>
        </svg>
      `;
    }
    if (type === "bento") {
      return `
        <svg viewBox="0 0 64 64" aria-hidden="true">
          <rect width="64" height="64" rx="10" fill="#eef4f4"/>
          <rect x="10" y="16" width="44" height="33" rx="6" fill="#26383b"/>
          <rect x="13" y="19" width="18" height="27" rx="3" fill="#ffffff"/>
          <rect x="33" y="19" width="18" height="13" rx="3" fill="#e58654"/>
          <rect x="33" y="34" width="18" height="12" rx="3" fill="#82bf7d"/>
          <circle cx="22" cy="32" r="2.2" fill="#2b3f42"/>
          <path d="M36 25 L48 25" stroke="#9e431f" stroke-width="2" stroke-linecap="round"/>
          <path d="M36 29 L45 29" stroke="#9e431f" stroke-width="2" stroke-linecap="round"/>
        </svg>
      `;
    }
    return `
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <rect width="64" height="64" rx="10" fill="#eef4f4"/>
        <ellipse cx="32" cy="36" rx="20" ry="14" fill="#ffffff" stroke="#cedfe2" stroke-width="1.5"/>
        <ellipse cx="32" cy="34" rx="15" ry="9" fill="#f3d285"/>
        <circle cx="26" cy="33" r="3" fill="#d96c5b"/>
        <circle cx="35" cy="36" r="3" fill="#d96c5b"/>
        <circle cx="37" cy="30" r="2.2" fill="#70b472"/>
        <circle cx="29" cy="37" r="2" fill="#70b472"/>
      </svg>
    `;
  }

  const AVATAR_PRESETS = [
    {
      id: "boy",
      label: "男生",
      svg: `
        <svg viewBox="0 0 100 100" fill="none" aria-hidden="true">
          <circle cx="50" cy="50" r="50" fill="#e2eff1" />
          <path d="M22 98c2-17 14-26 28-26s26 9 28 26" fill="#215e57" />
          <path d="M38 71l12 10 12-10-4 17-8 4-8-4-4-17z" fill="#6ac4c4" />
          <path d="M46 84l8 10" stroke="#184742" stroke-width="2" stroke-linecap="round" />
          <rect x="44" y="61" width="12" height="14" rx="5" fill="#f7cfb7" />
          <circle cx="50" cy="44" r="19" fill="#f9d8c3" />
          <path d="M29 44c0-15 9-25 22-25 13 0 21 9 21 24-2-7-6-10-12-12-7 4-15 4-23 0-4 2-6 7-8 13z" fill="#2e3136" />
          <path d="M35 28c4-5 12-7 18-5" stroke="#454a52" stroke-width="2" stroke-linecap="round" />
          <circle cx="31" cy="47" r="4" fill="#f5c6ab" />
          <circle cx="69" cy="47" r="4" fill="#f5c6ab" />
          <circle cx="42.5" cy="46" r="6.2" stroke="#474c52" stroke-width="1.8" fill="rgba(255,255,255,0.22)" />
          <circle cx="57.5" cy="46" r="6.2" stroke="#474c52" stroke-width="1.8" fill="rgba(255,255,255,0.22)" />
          <line x1="48.7" y1="46" x2="51.3" y2="46" stroke="#474c52" stroke-width="1.8" />
          <circle cx="42.5" cy="46" r="1.7" fill="#26292d" />
          <circle cx="57.5" cy="46" r="1.7" fill="#26292d" />
          <path d="M46.5 55c2.2 2.2 4.8 2.2 7 0" stroke="#c87867" stroke-width="1.8" stroke-linecap="round" />
        </svg>
      `,
    },
    {
      id: "girl",
      label: "女生",
      svg: `
        <svg viewBox="0 0 100 100" fill="none" aria-hidden="true">
          <circle cx="50" cy="50" r="50" fill="#e2eff1" />
          <path d="M26 52c0-20 10-33 24-33s24 13 24 33c0 14-5 24-9 29H35c-4-5-9-15-9-29z" fill="#4a3731" />
          <path d="M22 98c2-17 14-26 28-26s26 9 28 26" fill="#5eb4be" />
          <path d="M42 72l8 8 8-8" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
          <rect x="44" y="61" width="12" height="14" rx="5" fill="#f7cfb7" />
          <circle cx="50" cy="45" r="18.5" fill="#f9d8c3" />
          <path d="M31 44c2-11 9-19 19-19 10 0 17 8 19 19-5-5-10-8-16-8-6 3-13 5-22 8z" fill="#4a3731" />
          <rect x="60" y="31" width="7" height="2.8" rx="1.4" transform="rotate(-18 60 31)" fill="#f48b7b" />
          <circle cx="31.5" cy="47" r="3.6" fill="#f5c6ab" />
          <circle cx="68.5" cy="47" r="3.6" fill="#f5c6ab" />
          <circle cx="42.5" cy="46.5" r="2" fill="#2b2726" />
          <circle cx="57.5" cy="46.5" r="2" fill="#2b2726" />
          <ellipse cx="38.5" cy="51.5" rx="3.4" ry="2" fill="#f5a89a" opacity="0.65" />
          <ellipse cx="61.5" cy="51.5" rx="3.4" ry="2" fill="#f5a89a" opacity="0.65" />
          <path d="M46.2 55.5c2.2 2.2 5.4 2.2 7.6 0" stroke="#c87867" stroke-width="1.9" stroke-linecap="round" />
        </svg>
      `,
    },
    {
      id: "cat",
      label: "貓咪",
      svg: `
        <svg viewBox="0 0 100 100" fill="none" aria-hidden="true">
          <circle cx="50" cy="50" r="50" fill="#e2eff1" />
          <path d="M24 98c2-15 12-23 26-23s24 8 26 23" fill="#ffffff" />
          <path d="M35 76c5 3 10 4.5 15 4.5s10-1.5 15-4.5" stroke="#5eb4be" stroke-width="4" stroke-linecap="round" />
          <circle cx="50" cy="82.5" r="3.5" fill="#f3b749" />
          <path d="M26 42l3-21 15 12z" fill="#f5b971" />
          <path d="M74 42l-3-21-15 12z" fill="#f5b971" />
          <path d="M29.5 39l2-13 9 7.5z" fill="#f7b3ba" />
          <path d="M70.5 39l-2-13-9 7.5z" fill="#f7b3ba" />
          <ellipse cx="50" cy="52" rx="25" ry="22" fill="#fff7ec" />
          <path d="M32 37c4-5 11-8 18-8s14 3 18 8c-4 1-9-1-12-2-2 3-4 5-6 5s-4-2-6-5c-3 1-8 3-12 2z" fill="#f5b971" />
          <circle cx="40.5" cy="50" r="2.6" fill="#2b2d30" />
          <circle cx="59.5" cy="50" r="2.6" fill="#2b2d30" />
          <circle cx="39.6" cy="49.1" r="0.8" fill="#ffffff" />
          <circle cx="58.6" cy="49.1" r="0.8" fill="#ffffff" />
          <path d="M47.5 55.5h5l-2.5 3z" fill="#ec8d97" />
          <path d="M44 60c2 2.2 4.5 1.8 6-0.5 1.5 2.3 4 2.7 6 0.5" stroke="#5b4a42" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
          <line x1="22" y1="53" x2="33" y2="55" stroke="#8a796e" stroke-width="1.4" stroke-linecap="round" />
          <line x1="22" y1="59" x2="33" y2="58.5" stroke="#8a796e" stroke-width="1.4" stroke-linecap="round" />
          <line x1="78" y1="53" x2="67" y2="55" stroke="#8a796e" stroke-width="1.4" stroke-linecap="round" />
          <line x1="78" y1="59" x2="67" y2="58.5" stroke="#8a796e" stroke-width="1.4" stroke-linecap="round" />
        </svg>
      `,
    },
    {
      id: "dog",
      label: "狗狗",
      svg: `
        <svg viewBox="0 0 100 100" fill="none" aria-hidden="true">
          <circle cx="50" cy="50" r="50" fill="#e2eff1" />
          <path d="M24 98c2-15 12-23 26-23s24 8 26 23" fill="#e3a857" />
          <path d="M35 76c5 3 10 4.5 15 4.5s10-1.5 15-4.5" stroke="#215e57" stroke-width="4" stroke-linecap="round" />
          <rect x="47" y="79.5" width="6" height="5" rx="2" fill="#8dd2d8" />
          <path d="M26 42l2-20 14 11z" fill="#d9923b" />
          <path d="M74 42l-2-20-14 11z" fill="#d9923b" />
          <path d="M29.5 39l1.5-12 8.5 6.8z" fill="#f6dcc0" />
          <path d="M70.5 39l-1.5-12-8.5 6.8z" fill="#f6dcc0" />
          <ellipse cx="50" cy="52" rx="25" ry="22" fill="#e5a654" />
          <path d="M28 57c0-7 7-11 14-8 3 1.5 5 1 8 1s5 0.5 8-1c7-3 14 1 14 8 0 10-9 17-22 17s-22-7-22-17z" fill="#fff7ec" />
          <circle cx="40.5" cy="47.5" r="2.6" fill="#262523" />
          <circle cx="59.5" cy="47.5" r="2.6" fill="#262523" />
          <ellipse cx="40.5" cy="41.5" rx="3" ry="1.8" fill="#fff5e6" />
          <ellipse cx="59.5" cy="41.5" rx="3" ry="1.8" fill="#fff5e6" />
          <ellipse cx="50" cy="55.5" rx="4.2" ry="3" fill="#2d2926" />
          <path d="M44.5 61.5c2 2.2 4.2 2 5.5-0.2 1.3 2.2 3.5 2.4 5.5 0.2" stroke="#534036" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
          <path d="M47.8 63.2c0 2.5 1 4 2.2 4s2.2-1.5 2.2-4z" fill="#ee838c" />
        </svg>
      `,
    },
  ];

  function getStoredAvatar() {
    try {
      const raw = global.localStorage.getItem("food_rescue_user_profile_v1");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.avatarType === "custom" && parsed.avatarUrl) {
          return { avatarType: "custom", avatarId: parsed.avatarId || "boy", avatarUrl: parsed.avatarUrl };
        }
        if (parsed && parsed.avatarId && AVATAR_PRESETS.some((p) => p.id === parsed.avatarId)) {
          return { avatarType: "preset", avatarId: parsed.avatarId, avatarUrl: "" };
        }
      }
    } catch {
      // ignore invalid storage
    }
    return { avatarType: "preset", avatarId: "boy", avatarUrl: "" };
  }

  function renderAvatarMarkup(avatarSpec) {
    const spec = avatarSpec || getStoredAvatar();
    if (spec.avatarType === "custom" && spec.avatarUrl) {
      const safeSrc = String(spec.avatarUrl).replaceAll('"', "&quot;");
      return `<img class="navbar-avatar-img" src="${safeSrc}" alt="個人頭像" />`;
    }
    const preset = AVATAR_PRESETS.find((p) => p.id === spec.avatarId) || AVATAR_PRESETS[0];
    return preset.svg;
  }

  function syncNavbarAvatar(avatarSpec) {
    const links = document.querySelectorAll(".avatar-link");
    if (!links.length) return;
    const spec = avatarSpec || getStoredAvatar();
    const markup = renderAvatarMarkup(spec);
    links.forEach((link) => {
      const tooltip = link.querySelector(".header-tooltip");
      const tooltipHtml = tooltip ? tooltip.outerHTML : '<span class="header-tooltip" role="tooltip">個人檔案</span>';
      link.innerHTML = `${markup}${tooltipHtml}`;
    });
  }

  function escapeHtmlText(str) {
    return String(str ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  function resolveFoodImageSrc(imageUrl) {
    if (!imageUrl) return "";
    if (
      imageUrl.startsWith("data:") ||
      imageUrl.startsWith("http") ||
      imageUrl.startsWith("/") ||
      imageUrl.startsWith("../")
    ) {
      return imageUrl;
    }
    const prefix = global.location.pathname.includes("/pages/") ? "../" : "";
    return `${prefix}${imageUrl}`;
  }

  let foodModalEscBound = false;

  function closeFoodDetailModal() {
    const backdrop = document.getElementById("food-detail-modal");
    if (backdrop) {
      backdrop.classList.remove("is-open");
    }
  }

  function ensureFoodDetailModal() {
    let backdrop = document.getElementById("food-detail-modal");
    if (backdrop) return backdrop;

    backdrop = document.createElement("div");
    backdrop.id = "food-detail-modal";
    backdrop.className = "food-modal-backdrop";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.setAttribute("aria-labelledby", "food-modal-title");
    backdrop.innerHTML = `<div class="food-modal-card" id="food-modal-card"></div>`;
    document.body.appendChild(backdrop);

    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) closeFoodDetailModal();
    });

    if (!foodModalEscBound) {
      foodModalEscBound = true;
      document.addEventListener(
        "keydown",
        (e) => {
          if (e.key === "Escape") {
            const el = document.getElementById("food-detail-modal");
            if (el && el.classList.contains("is-open")) {
              e.stopImmediatePropagation();
              closeFoodDetailModal();
            }
          }
        },
        true
      );
    }

    return backdrop;
  }

  /**
   * 顯示商品詳情小卡彈窗（上方大圖＋價錢、熱量、蛋白質／碳水／脂肪／鈉標示）
   */
  function openFoodDetailModal({ item, store, isLiked, onToggleLike } = {}) {
    if (!item) return;
    const backdrop = ensureFoodDetailModal();
    const card = backdrop.querySelector("#food-modal-card");
    if (!card) return;

    const salePrice = Number(item.salePrice) || 0;
    const origPrice = Number(item.originalPrice) || 0;
    const saved = Math.max(0, origPrice - salePrice);
    const imgSrc = resolveFoodImageSrc(item.imageUrl);
    const thumbType = item.thumbType || "bento";
    const stockRemaining = Number(item.stockRemaining) || 0;
    const stockUnit = item.stockUnit || "件";
    const expiryText = item.remainingText || item.expiryText || "當日即期優惠";
    const discountBadge = item.discountLabel || (store?.chain ? getChainPinMeta(store.chain).short : "惜食優惠");
    const storeName = store?.name || "附近超商門市";
    const distanceLabel = store?.distanceMeters ? `距離 ${store.distanceMeters}m` : store?.distanceLabel || "";

    const initialLiked = typeof isLiked === "boolean" ? isLiked : Boolean(item.isLiked);
    const nutrition = item.nutrition || null;

    const heroVisual = imgSrc
      ? `<img src="${escapeHtmlText(imgSrc)}" alt="${escapeHtmlText(item.name)}" onerror="this.parentElement.innerHTML = FoodRescue.ui.renderFoodThumbnailSvg('${escapeHtmlText(thumbType)}')" />`
      : renderFoodThumbnailSvg(thumbType);

    const nutritionHtml = nutrition
      ? `
        <div class="food-modal-nutrition-box">
          <div class="food-modal-nutrition-head">
            <span>營養成分標示</span>
            <span class="food-modal-nutrition-unit">每份參考值</span>
          </div>
          <div class="food-modal-nutrition-grid">
            <div class="nutrition-cell">
              <span class="nutrition-label">蛋白質</span>
              <strong class="nutrition-val">${escapeHtmlText(nutrition.protein || "—")}</strong>
            </div>
            <div class="nutrition-cell">
              <span class="nutrition-label">碳水化合物</span>
              <strong class="nutrition-val">${escapeHtmlText(nutrition.carbs || "—")}</strong>
            </div>
            <div class="nutrition-cell">
              <span class="nutrition-label">脂肪</span>
              <strong class="nutrition-val">${escapeHtmlText(nutrition.fat || "—")}</strong>
            </div>
            <div class="nutrition-cell">
              <span class="nutrition-label">鈉</span>
              <strong class="nutrition-val">${escapeHtmlText(nutrition.sodium || "—")}</strong>
            </div>
          </div>
          ${nutrition.sourceNote ? `<p class="food-modal-source-note">${escapeHtmlText(nutrition.sourceNote)}</p>` : ""}
        </div>
      `
      : `
        <div class="food-modal-nutrition-box is-empty">
          <p class="food-modal-source-note">此品項為社群現場新增回報，暫無完整包裝營養標示資料。</p>
        </div>
      `;

    card.innerHTML = `
      <div class="food-modal-hero">
        <span class="food-modal-discount-badge">${escapeHtmlText(discountBadge)}</span>
        <button type="button" id="food-modal-close-btn" class="food-modal-close-btn" aria-label="關閉商品小卡">×</button>
        <div class="food-modal-img-wrap">
          ${heroVisual}
        </div>
        <button
          type="button"
          id="food-modal-like-btn"
          class="food-modal-like-btn ${initialLiked ? "is-liked" : ""}"
          aria-label="收藏 ${escapeHtmlText(item.name)}"
          aria-pressed="${initialLiked}"
          title="${initialLiked ? "取消收藏" : "加入收藏"}"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
          </svg>
        </button>
      </div>

      <div class="food-modal-body">
        <div class="food-modal-title-row">
          <h3 id="food-modal-title" class="food-modal-title">${escapeHtmlText(item.name)}</h3>
          <div style="display:inline-flex;align-items:center;gap:6px;flex-shrink:0;">
            ${item.itemSourceLabel ? `<span class="food-modal-cat-pill">${escapeHtmlText(item.itemSourceLabel)}</span>` : ""}
            ${item.category ? `<span class="food-modal-cat-pill">${escapeHtmlText(item.category)}</span>` : ""}
          </div>
        </div>

        <p class="food-modal-store-meta">
          <span>📍 ${escapeHtmlText(storeName)}</span>
          ${distanceLabel ? `<span>· ${escapeHtmlText(distanceLabel)}</span>` : ""}
          <span>· 剩餘 ${stockRemaining} ${escapeHtmlText(stockUnit)}</span>
          <span>· ${escapeHtmlText(expiryText)}</span>
        </p>

        <div class="food-modal-highlight-grid">
          <div class="food-modal-stat-card is-price">
            <span class="food-stat-label">惜食優惠價</span>
            <div class="food-stat-price-row">
              <strong class="food-stat-sale">NT$ ${salePrice}</strong>
              ${origPrice > salePrice ? `<span class="food-stat-orig">原價 NT$ ${origPrice}</span>` : ""}
            </div>
            ${saved > 0 ? `<span class="food-stat-saved">現省 NT$ ${saved}</span>` : ""}
          </div>

          <div class="food-modal-stat-card is-kcal">
            <span class="food-stat-label">商品熱量</span>
            <div class="food-stat-kcal-row">
              <strong class="food-stat-kcal">${item.kcal ? item.kcal : "—"}</strong>
              <span class="food-stat-kcal-unit">${item.kcal ? "kcal" : "暫無標示"}</span>
            </div>
            <span class="food-stat-sub">一份完整包裝熱量</span>
          </div>
        </div>

        ${nutritionHtml}

        ${item.storageTip ? `<p class="food-modal-tip">💡 保存與食用建議：${escapeHtmlText(item.storageTip)}</p>` : ""}

        <div class="food-modal-footer">
          <button type="button" id="food-modal-dismiss-btn" class="btn-food-modal-close">關閉</button>
          ${
            store
              ? `<button type="button" id="food-modal-nav-btn" class="btn-food-modal-nav">開啟門市導航 →</button>`
              : ""
          }
        </div>
      </div>
    `;

    card.querySelector("#food-modal-close-btn")?.addEventListener("click", closeFoodDetailModal);
    card.querySelector("#food-modal-dismiss-btn")?.addEventListener("click", closeFoodDetailModal);

    card.querySelector("#food-modal-nav-btn")?.addEventListener("click", () => {
      openStoreNavigation(store);
    });

    card.querySelector("#food-modal-like-btn")?.addEventListener("click", async (e) => {
      const btn = e.currentTarget;
      if (!FoodRescue.dataService?.toggleFoodLike) return;
      const { isLiked: nextLiked } = await FoodRescue.dataService.toggleFoodLike(item.id);
      btn.classList.toggle("is-liked", nextLiked);
      btn.setAttribute("aria-pressed", String(nextLiked));
      showToast(nextLiked ? "已加入個人收藏清單" : "已從個人收藏移除");
      if (typeof onToggleLike === "function") {
        onToggleLike(item.id, nextLiked);
      }
    });

    backdrop.classList.add("is-open");
  }

  document.addEventListener("DOMContentLoaded", () => {
    initNavbarMenu();
    initCustomSelects();
    syncNavbarAvatar();
  });

  const RANK_TIERS = [
    {
      id: "tier-1",
      level: 1,
      title: "珍食新星",
      objectName: "嫩芽獎盃",
      minItems: 0,
      maxItems: 79,
      rangeLabel: "0 – 79 份",
      svg: `
        <svg viewBox="0 0 140 120" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <path d="M25 56L28 49L31 56L38 59L31 62L28 69L25 62L18 59L25 56Z" fill="#9bd8df" stroke="#103d44" stroke-width="2" stroke-linejoin="round"/>
          <path d="M112 66L114.5 60L117 66L123 68.5L117 71L114.5 77L112 71L106 68.5L112 66Z" fill="#9bd8df" stroke="#103d44" stroke-width="2" stroke-linejoin="round"/>
          <path d="M52 104H88L84 94H56L52 104Z" fill="#7fc8d0" stroke="#103d44" stroke-width="2.6" stroke-linejoin="round"/>
          <rect x="64" y="83" width="12" height="11" fill="#7fc8d0" stroke="#103d44" stroke-width="2.6"/>
          <path d="M44 45C32 45 28 60 39 67C43 69 47 68 49 65" stroke="#103d44" stroke-width="2.8" stroke-linecap="round"/>
          <path d="M96 45C108 45 112 60 101 67C97 69 93 68 91 65" stroke="#103d44" stroke-width="2.8" stroke-linecap="round"/>
          <path d="M44 42H96V56C96 74 84 85 70 85C56 85 44 74 44 56V42Z" fill="#8fd2d9" stroke="#103d44" stroke-width="2.8" stroke-linejoin="round"/>
          <rect x="42" y="34" width="56" height="9" rx="4.5" fill="#dff5f7" stroke="#103d44" stroke-width="2.6"/>
          <circle cx="61" cy="59" r="2.2" fill="#103d44"/>
          <circle cx="79" cy="59" r="2.2" fill="#103d44"/>
          <path d="M66 64C68 67 72 67 74 64" stroke="#103d44" stroke-width="2.2" stroke-linecap="round"/>
          <path d="M70 34V22" stroke="#103d44" stroke-width="2.6" stroke-linecap="round"/>
          <path d="M70 25C62 25 57 18 59 13C66 13 70 18 70 25Z" fill="#7fc8d0" stroke="#103d44" stroke-width="2.4" stroke-linejoin="round"/>
          <path d="M70 24C78 24 83 17 81 12C74 12 70 17 70 24Z" fill="#9de0e6" stroke="#103d44" stroke-width="2.4" stroke-linejoin="round"/>
        </svg>
      `,
    },
    {
      id: "tier-2",
      level: 2,
      title: "惜食先鋒",
      objectName: "榮譽勳章",
      minItems: 80,
      maxItems: 199,
      rangeLabel: "80 – 199 份",
      svg: `
        <svg viewBox="0 0 140 120" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <path d="M24 52L27 45L30 52L37 55L30 58L27 65L24 58L17 55L24 52Z" fill="#9bd8df" stroke="#103d44" stroke-width="2" stroke-linejoin="round"/>
          <path d="M113 60L115.5 54L118 60L124 62.5L118 65L115.5 71L113 65L107 62.5L113 60Z" fill="#9bd8df" stroke="#103d44" stroke-width="2" stroke-linejoin="round"/>
          <path d="M55 77L47 106L60 99L66 107L70 84Z" fill="#7fc8d0" stroke="#103d44" stroke-width="2.6" stroke-linejoin="round"/>
          <path d="M85 77L93 106L80 99L74 107L70 84Z" fill="#9de0e6" stroke="#103d44" stroke-width="2.6" stroke-linejoin="round"/>
          <circle cx="70" cy="60" r="27" fill="#dff5f7" stroke="#103d44" stroke-width="2.8"/>
          <circle cx="70" cy="60" r="21" fill="#8fd2d9" stroke="#103d44" stroke-width="2.4"/>
          <circle cx="61.5" cy="58" r="2.2" fill="#103d44"/>
          <circle cx="78.5" cy="58" r="2.2" fill="#103d44"/>
          <path d="M66 63.5C68 66.5 72 66.5 74 63.5" stroke="#103d44" stroke-width="2.2" stroke-linecap="round"/>
          <path d="M70 33V22" stroke="#103d44" stroke-width="2.6" stroke-linecap="round"/>
          <path d="M70 25C62 25 57 18 59 13C66 13 70 18 70 25Z" fill="#7fc8d0" stroke="#103d44" stroke-width="2.4" stroke-linejoin="round"/>
          <path d="M70 24C78 24 83 17 81 12C74 12 70 17 70 24Z" fill="#9de0e6" stroke="#103d44" stroke-width="2.4" stroke-linejoin="round"/>
        </svg>
      `,
    },
    {
      id: "tier-3",
      level: 3,
      title: "珍食達人",
      objectName: "惜食盾牌",
      minItems: 200,
      maxItems: 399,
      rangeLabel: "200 – 399 份",
      svg: `
        <svg viewBox="0 0 140 120" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <path d="M24 58L27 51L30 58L37 61L30 64L27 71L24 64L17 61L24 58Z" fill="#9bd8df" stroke="#103d44" stroke-width="2" stroke-linejoin="round"/>
          <path d="M113 52L115.5 46L118 52L124 54.5L118 57L115.5 63L113 57L107 54.5L113 52Z" fill="#9bd8df" stroke="#103d44" stroke-width="2" stroke-linejoin="round"/>
          <path d="M70 32L98 41V63C98 82 85 95 70 103C55 95 42 82 42 63V41L70 32Z" fill="#8fd2d9" stroke="#103d44" stroke-width="2.8" stroke-linejoin="round"/>
          <path d="M70 38L91 45V62C91 77 81 88 70 95C59 88 49 77 49 62V45L70 38Z" fill="#dff5f7" stroke="#103d44" stroke-width="2.2" stroke-linejoin="round"/>
          <path d="M49 54H91V62C91 77 81 88 70 95C59 88 49 77 49 62V54Z" fill="#8fd2d9"/>
          <circle cx="61" cy="64" r="2.2" fill="#103d44"/>
          <circle cx="79" cy="64" r="2.2" fill="#103d44"/>
          <path d="M66 69.5C68 72.5 72 72.5 74 69.5" stroke="#103d44" stroke-width="2.2" stroke-linecap="round"/>
          <path d="M70 32V21" stroke="#103d44" stroke-width="2.6" stroke-linecap="round"/>
          <path d="M70 24C62 24 57 17 59 12C66 12 70 17 70 24Z" fill="#7fc8d0" stroke="#103d44" stroke-width="2.4" stroke-linejoin="round"/>
          <path d="M70 23C78 23 83 16 81 11C74 11 70 16 70 23Z" fill="#9de0e6" stroke="#103d44" stroke-width="2.4" stroke-linejoin="round"/>
        </svg>
      `,
    },
    {
      id: "tier-4",
      level: 4,
      title: "惜食守護者",
      objectName: "守護皇冠",
      minItems: 400,
      maxItems: null,
      rangeLabel: "400 份以上",
      svg: `
        <svg viewBox="0 0 140 120" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <path d="M22 50L25 43L28 50L35 53L28 56L25 63L22 56L15 53L22 50Z" fill="#9bd8df" stroke="#103d44" stroke-width="2" stroke-linejoin="round"/>
          <path d="M114 48L116.5 42L119 48L125 50.5L119 53L116.5 59L114 53L108 50.5L114 48Z" fill="#9bd8df" stroke="#103d44" stroke-width="2" stroke-linejoin="round"/>
          <path d="M36 86L42 46L58 61L70 38L82 61L98 46L104 86H36Z" fill="#8fd2d9" stroke="#103d44" stroke-width="2.8" stroke-linejoin="round"/>
          <rect x="34" y="84" width="72" height="14" rx="7" fill="#dff5f7" stroke="#103d44" stroke-width="2.8"/>
          <circle cx="42" cy="45" r="4.2" fill="#dff5f7" stroke="#103d44" stroke-width="2.4"/>
          <circle cx="98" cy="45" r="4.2" fill="#dff5f7" stroke="#103d44" stroke-width="2.4"/>
          <circle cx="53" cy="91" r="2.2" fill="#7fc8d0" stroke="#103d44" stroke-width="1.6"/>
          <circle cx="70" cy="91" r="2.6" fill="#7fc8d0" stroke="#103d44" stroke-width="1.6"/>
          <circle cx="87" cy="91" r="2.2" fill="#7fc8d0" stroke="#103d44" stroke-width="1.6"/>
          <circle cx="61" cy="70" r="2.2" fill="#103d44"/>
          <circle cx="79" cy="70" r="2.2" fill="#103d44"/>
          <path d="M66 75C68 78 72 78 74 75" stroke="#103d44" stroke-width="2.2" stroke-linecap="round"/>
          <path d="M70 38V24" stroke="#103d44" stroke-width="2.6" stroke-linecap="round"/>
          <path d="M70 27C62 27 57 20 59 15C66 15 70 20 70 27Z" fill="#7fc8d0" stroke="#103d44" stroke-width="2.4" stroke-linejoin="round"/>
          <path d="M70 26C78 26 83 19 81 14C74 14 70 19 70 26Z" fill="#9de0e6" stroke="#103d44" stroke-width="2.4" stroke-linejoin="round"/>
        </svg>
      `,
    },
  ];

  function getRankProgress(lifetimeRescued = 0) {
    const count = Math.max(0, Number(lifetimeRescued) || 0);
    let currentIdx = 0;
    for (let i = 0; i < RANK_TIERS.length; i += 1) {
      if (count >= RANK_TIERS[i].minItems) {
        currentIdx = i;
      }
    }
    const currentTier = RANK_TIERS[currentIdx];
    const nextTier = RANK_TIERS[currentIdx + 1] || null;
    const remainingToNext = nextTier ? Math.max(0, nextTier.minItems - count) : 0;
    const span = nextTier ? Math.max(1, nextTier.minItems - currentTier.minItems) : 1;
    const progressPct = nextTier
      ? Math.min(100, Math.max(0, Math.round(((count - currentTier.minItems) / span) * 100)))
      : 100;

    return {
      lifetimeRescued: count,
      currentTier,
      nextTier,
      remainingToNext,
      progressPct,
      tiers: RANK_TIERS,
    };
  }

  function renderRankMascotSvg(tierId) {
    const found = RANK_TIERS.find((t) => t.id === tierId) || RANK_TIERS[0];
    return found.svg.trim();
  }

  function renderMapFallbackNotice(container, message) {
    if (!container || container.querySelector(".map-offline-fallback")) return;
    const notice = document.createElement("div");
    notice.className = "map-offline-fallback";
    notice.setAttribute("role", "status");
    notice.style.cssText =
      "position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:24px;text-align:center;background:linear-gradient(135deg,#eef7f8,#e2f0f2);color:#135d66;font-size:0.92rem;font-weight:600;z-index:2;";
    notice.innerHTML = `<span style="font-size:1.5rem;" aria-hidden="true">🗺️</span><span>${escapeHtmlText(
      message || "底圖磚載入異常或處於離線模式，門市清單與距離排序仍可正常使用。"
    )}</span>`;
    container.appendChild(notice);
  }

  FoodRescue.ui = {
    showToast,
    renderFoodThumbnailSvg,
    refreshCustomSelect,
    getChainPinMeta,
    openStoreNavigation,
    openFoodDetailModal,
    closeFoodDetailModal,
    renderMapFallbackNotice,
    RANK_TIERS,
    getRankProgress,
    renderRankMascotSvg,
    AVATAR_PRESETS,
    getStoredAvatar,
    renderAvatarMarkup,
    syncNavbarAvatar,
  };
})(window);
