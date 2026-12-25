/**
 * 珍食友善 (Food Rescue Friendly) - 首頁互動導覽控制器
 * --------------------------------------------------------------------------
 * 每次進入首頁播放一次 5 步驟導覽（歡迎 → 找 → 選 → 記 → 分享），
 * 支援「上一步 / 下一步 / 跳過」與鍵盤操作（Esc / 左右方向鍵 / Enter）。
 */

(function (global) {
  const FoodRescue = (global.FoodRescue = global.FoodRescue || {});

  const TOUR_STEPS = [
    {
      id: "welcome",
      badge: "歡迎使用",
      title: "歡迎來到珍食友善",
      desc: "一起拯救四大超商即期美食！只需要 20 秒，帶你快速認識「找、選、記、分享」四大核心功能。",
      targets: [],
      nextLabel: "開始導覽 →",
      isWelcome: true,
    },
    {
      id: "find",
      badge: "第 1 站・找",
      title: "找｜惜食地圖",
      desc: "查看周邊四大超商即期品庫存，也可直接搜尋「台大」、「水源」等生活圈找店家。",
      targets: ['header a[href="pages/map.html"]'],
      nextLabel: "下一步 →",
    },
    {
      id: "pick",
      badge: "第 2 站・選",
      title: "選｜熱門排行榜",
      desc: "不知道要吃什麼？看看本週人氣榜與愛心收藏榜！",
      targets: ['header a[href="pages/ranking.html"]'],
      nextLabel: "下一步 →",
    },
    {
      id: "track",
      badge: "第 3 站・記",
      title: "記｜我的帳本與收藏",
      desc: "把常吃的美味收進愛心清單隨時查看，並用省錢帳本紀錄每月省下金額！",
      targets: [
        'header a[href="pages/savings.html"]',
        'header a[href="pages/favorites.html"]',
      ],
      nextLabel: "下一步 →",
    },
    {
      id: "share",
      badge: "第 4 站・分享",
      title: "分享｜社群動態",
      desc: "逛逛同學的即時搶購情報、留言交流，也能隨時回報架上剩餘數量，幫大家一起省錢！",
      targets: ['header a[href="pages/community.html"]'],
      nextLabel: "開始使用！",
    },
  ];

  let currentStep = 0;
  let overlayEl = null;
  let spotlightEl = null;
  let cardEl = null;
  let arrowEl = null;
  let badgeEl = null;
  let titleEl = null;
  let descEl = null;
  let dotsEl = null;
  let btnPrev = null;
  let btnNext = null;
  let btnSkipTop = null;
  let isOpen = false;

  function buildTourDom() {
    if (overlayEl) return;

    overlayEl = document.createElement("div");
    overlayEl.id = "fr-onboarding-tour";
    overlayEl.className = "tour-overlay";
    overlayEl.setAttribute("role", "dialog");
    overlayEl.setAttribute("aria-modal", "true");
    overlayEl.setAttribute("aria-labelledby", "tour-step-title");

    overlayEl.innerHTML = `
      <div class="tour-dim-layer"></div>
      <div class="tour-spotlight" aria-hidden="true"></div>
      <div class="tour-card is-centered">
        <div class="tour-card-arrow" aria-hidden="true"></div>
        <div class="tour-card-head">
          <div class="tour-welcome-icon" aria-hidden="true">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"></path>
              <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"></path>
            </svg>
          </div>
          <span class="tour-step-badge" id="tour-step-badge"></span>
          <button type="button" class="tour-btn-skip-top" id="tour-btn-skip">跳過</button>
        </div>
        <h2 class="tour-title" id="tour-step-title"></h2>
        <p class="tour-desc" id="tour-step-desc"></p>
        <div class="tour-card-footer">
          <div class="tour-dots" id="tour-dots" aria-hidden="true"></div>
          <div class="tour-actions">
            <button type="button" class="tour-btn-prev" id="tour-btn-prev">上一步</button>
            <button type="button" class="tour-btn-next" id="tour-btn-next">下一步 →</button>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(overlayEl);

    spotlightEl = overlayEl.querySelector(".tour-spotlight");
    cardEl = overlayEl.querySelector(".tour-card");
    arrowEl = overlayEl.querySelector(".tour-card-arrow");
    badgeEl = overlayEl.querySelector("#tour-step-badge");
    titleEl = overlayEl.querySelector("#tour-step-title");
    descEl = overlayEl.querySelector("#tour-step-desc");
    dotsEl = overlayEl.querySelector("#tour-dots");
    btnPrev = overlayEl.querySelector("#tour-btn-prev");
    btnNext = overlayEl.querySelector("#tour-btn-next");
    btnSkipTop = overlayEl.querySelector("#tour-btn-skip");

    dotsEl.innerHTML = TOUR_STEPS.map(
      (_, idx) => `<span class="tour-dot" data-dot-idx="${idx}"></span>`
    ).join("");

    btnSkipTop.addEventListener("click", closeTour);
    btnPrev.addEventListener("click", () => {
      if (currentStep > 0) {
        currentStep -= 1;
        renderStep();
      }
    });
    btnNext.addEventListener("click", () => {
      if (currentStep < TOUR_STEPS.length - 1) {
        currentStep += 1;
        renderStep();
      } else {
        closeTour();
      }
    });

    // 點擊半透明背景也可直接跳過
    overlayEl.addEventListener("click", (e) => {
      if (e.target === overlayEl || e.target.classList.contains("tour-dim-layer")) {
        closeTour();
      }
    });

    document.addEventListener("keydown", handleKeydown);
    global.addEventListener("resize", handleReposition);
    global.addEventListener("scroll", handleReposition, { passive: true });
  }

  function handleKeydown(e) {
    if (!isOpen) return;
    if (e.key === "Escape") {
      closeTour();
    } else if (e.key === "ArrowRight" || e.key === "Enter") {
      if (currentStep < TOUR_STEPS.length - 1) {
        currentStep += 1;
        renderStep();
      } else {
        closeTour();
      }
    } else if (e.key === "ArrowLeft" && currentStep > 0) {
      currentStep -= 1;
      renderStep();
    }
  }

  function handleReposition() {
    if (!isOpen) return;
    positionSpotlightAndCard(TOUR_STEPS[currentStep]);
  }

  function getCombinedRect(selectors) {
    if (!Array.isArray(selectors) || selectors.length === 0) return null;

    let minLeft = Infinity;
    let minTop = Infinity;
    let maxRight = -Infinity;
    let maxBottom = -Infinity;
    let foundVisible = false;

    selectors.forEach((sel) => {
      const el = document.querySelector(sel);
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width < 4 || rect.height < 4) return;
      const style = global.getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") return;

      foundVisible = true;
      minLeft = Math.min(minLeft, rect.left);
      minTop = Math.min(minTop, rect.top);
      maxRight = Math.max(maxRight, rect.right);
      maxBottom = Math.max(maxBottom, rect.bottom);
    });

    if (!foundVisible) return null;

    const padX = 8;
    const padY = 6;
    return {
      left: minLeft - padX,
      top: minTop - padY,
      width: maxRight - minLeft + padX * 2,
      height: maxBottom - minTop + padY * 2,
      centerX: (minLeft + maxRight) / 2,
      bottom: maxBottom + padY,
    };
  }

  function positionSpotlightAndCard(step) {
    if (!overlayEl || !spotlightEl || !cardEl) return;
    const rect = step.isWelcome ? null : getCombinedRect(step.targets);

    if (!rect) {
      overlayEl.classList.add("is-centered");
      overlayEl.classList.remove("has-target");
      cardEl.classList.add("is-centered");
      return;
    }

    overlayEl.classList.remove("is-centered");
    overlayEl.classList.add("has-target");
    cardEl.classList.remove("is-centered");

    spotlightEl.style.left = `${rect.left}px`;
    spotlightEl.style.top = `${rect.top}px`;
    spotlightEl.style.width = `${rect.width}px`;
    spotlightEl.style.height = `${rect.height}px`;
    spotlightEl.style.borderRadius = "999px";

    const cardWidth = Math.min(360, global.innerWidth - 32);
    const desiredLeft = rect.centerX - cardWidth / 2;
    const clampedLeft = Math.max(16, Math.min(global.innerWidth - cardWidth - 16, desiredLeft));
    const cardTop = rect.bottom + 16;

    cardEl.style.left = `${clampedLeft}px`;
    cardEl.style.top = `${cardTop}px`;
    cardEl.style.transform = "none";

    const arrowOffset = Math.max(24, Math.min(cardWidth - 24, rect.centerX - clampedLeft));
    arrowEl.style.left = `${arrowOffset}px`;
  }

  function renderStep() {
    const step = TOUR_STEPS[currentStep];
    if (!step) return;

    badgeEl.textContent = step.badge || "";
    badgeEl.hidden = !step.badge;
    titleEl.textContent = step.title;
    descEl.textContent = step.desc;

    const isLast = currentStep === TOUR_STEPS.length - 1;
    btnPrev.hidden = currentStep === 0;
    btnNext.textContent = step.nextLabel;
    btnSkipTop.hidden = isLast;

    dotsEl.querySelectorAll(".tour-dot").forEach((dot, idx) => {
      dot.classList.toggle("is-active", idx === currentStep);
    });

    cardEl.classList.add("is-switching");
    positionSpotlightAndCard(step);
    global.requestAnimationFrame(() => {
      global.requestAnimationFrame(() => {
        cardEl.classList.remove("is-switching");
      });
    });
  }

  function startTour() {
    buildTourDom();
    currentStep = 0;
    isOpen = true;
    overlayEl.removeAttribute("aria-hidden");
    renderStep();
    overlayEl.classList.add("is-open");
  }

  function closeTour() {
    if (!overlayEl) return;
    isOpen = false;
    overlayEl.classList.remove("is-open", "is-centered", "has-target");
    overlayEl.setAttribute("aria-hidden", "true");
  }

  FoodRescue.tour = {
    start: startTour,
    close: closeTour,
  };

  document.addEventListener("DOMContentLoaded", () => {
    // 確保頁首導覽列排版穩定後淡入顯示
    global.setTimeout(startTour, 320);
  });
})(window);
