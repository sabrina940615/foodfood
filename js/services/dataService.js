/**
 * 珍食友善 (Food Rescue Friendly) - Data Service Layer
 * --------------------------------------------------------------------------
 * 所有頁面與元件皆透過此服務層取得與更新資料。
 * 目前回傳 mockData（並於 localStorage 保存按讚收藏狀態），
 * 未來串接真實 API 時，只需將各方法改為 async fetch() 呼叫即可。
 */

(function (global) {
  const FoodRescue = (global.FoodRescue = global.FoodRescue || {});
  const LIKES_STORAGE_KEY = "food_rescue_liked_items";
  const POST_LIKES_STORAGE_KEY = "food_rescue_liked_posts";
  const USER_POSTS_STORAGE_KEY = "food_rescue_user_posts";
  const REDEEMED_VOUCHERS_KEY = "food_rescue_redeemed_vouchers";
  const USER_PROFILE_KEY = "food_rescue_user_profile_v1";
  const MANUAL_LEDGER_KEY = "food_rescue_manual_ledger_v1";
  const REPORTED_POSTS_KEY = "food_rescue_reported_posts_v1";
  const POST_COMMENTS_STORAGE_KEY = "food_rescue_post_comments_v1";
  const DELETED_PROFILE_POSTS_KEY = "food_rescue_deleted_profile_posts_v1";

  const DEFAULT_POST_COMMENTS = {
    "post-201": [
      {
        id: "cmt-201-1",
        authorName: "公館夜行者",
        isAnonymous: false,
        content: "剛下課過去有搶到最後一盒飯糰，感謝通報！",
        publishedAgo: "3 分鐘前",
        minutesAgo: 3,
      },
    ],
    "post-202": [
      {
        id: "cmt-202-1",
        authorName: "匿名珍食戰士",
        isAnonymous: true,
        content: "雞胸肉打 7 折超划算，健身族必衝～",
        publishedAgo: "10 分鐘前",
        minutesAgo: 10,
      },
    ],
  };

  const DEFAULT_FAVORITE_IDS = [
    "se-salmon-onigiri",
    "fm-chicken-bento",
    "fm-redbean-waffle",
    "se-beef-rice",
    "se-chicken-salad",
    "se-yakitori-bento",
    "se-basque-cake",
    "fm-chicken-breast",
  ];

  function loadLikedIds() {
    try {
      const raw = global.localStorage.getItem(LIKES_STORAGE_KEY);
      if (raw === null) {
        saveLikedIds(DEFAULT_FAVORITE_IDS);
        return [...DEFAULT_FAVORITE_IDS];
      }
      return JSON.parse(raw);
    } catch (_) {
      return [...DEFAULT_FAVORITE_IDS];
    }
  }

  function saveLikedIds(ids) {
    try {
      global.localStorage.setItem(LIKES_STORAGE_KEY, JSON.stringify(ids));
    } catch (_) {
      // Ignore storage errors in private browsing modes
    }
  }

  function readJsonStorage(key, fallback) {
    try {
      const raw = global.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function writeJsonStorage(key, val) {
    try {
      global.localStorage.setItem(key, JSON.stringify(val));
    } catch (_) {
      // Ignore storage errors
    }
  }

  function formatLikesCount(num) {
    if (num >= 1000) {
      const k = (num / 1000).toFixed(1);
      return k.endsWith(".0") ? `${parseInt(k, 10)}k` : `${k}k`;
    }
    return String(num);
  }

  function calcDistanceMeters(lat1, lng1, lat2, lng2) {
    const toRad = (deg) => (deg * Math.PI) / 180;
    const R = 6371000;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  }

  function getCurrentMonthKey() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    return `${y}-${m}`;
  }

  function formatLedgerDateTime(ts) {
    const d = ts ? new Date(ts) : new Date();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    const hh = String(d.getHours()).padStart(2, "0");
    const min = String(d.getMinutes()).padStart(2, "0");
    return `${mm}/${dd} ${hh}:${min}`;
  }

  function formatRelativeTime(createdAt, fallbackText = "剛剛通報", fallbackMinutes = 0) {
    if (!createdAt || typeof createdAt !== "number") {
      return {
        publishedAgo: fallbackText || "剛剛通報",
        minutesAgo: typeof fallbackMinutes === "number" ? fallbackMinutes : 0,
      };
    }
    const diffMs = Math.max(0, Date.now() - createdAt);
    const exactMins = diffMs / 60000;
    const mins = Math.floor(exactMins);
    let publishedAgo = "剛剛通報";
    if (mins >= 1440) {
      publishedAgo = `${Math.floor(mins / 1440)} 天前發布`;
    } else if (mins >= 60) {
      publishedAgo = `${Math.floor(mins / 60)} 小時前通報`;
    } else if (mins >= 1) {
      publishedAgo = `${mins} 分鐘前通報`;
    }
    return { publishedAgo, minutesAgo: exactMins };
  }

  function inferDiscountLabel(chain, salePrice, origPrice) {
    if (chain === "全家") return "友善食光 7折";
    if (chain === "萊爾富") return "惜福食堂 7折";
    if (chain === "OK超商") return "OK珍食 6折";
    if (origPrice > 0 && salePrice > 0) {
      const pct = Math.round((salePrice / origPrice) * 100);
      if (pct <= 62) return "6折";
      if (pct <= 68) return "i珍食 65折";
      if (pct <= 73) return "7折";
    }
    return "i珍食 65折";
  }

  function readUserPosts() {
    const raw = readJsonStorage(USER_POSTS_STORAGE_KEY, []);
    if (!Array.isArray(raw)) return [];
    let needsSave = false;
    const now = Date.now();
    const normalized = raw.map((post, idx) => {
      if (typeof post.createdAt === "number" && Number.isFinite(post.createdAt) && post.createdAt > 0) {
        return post;
      }
      needsSave = true;
      let inferred = 0;
      const idMatch = String(post.id || "").match(/(\d{12,13})/);
      if (idMatch) {
        inferred = Number(idMatch[1]);
      } else {
        const minsFallback = Number(post.minutesAgo) > 0 ? Number(post.minutesAgo) : (idx + 1) * 60;
        inferred = now - minsFallback * 60000;
      }
      return {
        ...post,
        createdAt: inferred,
      };
    });
    if (needsSave) {
      writeJsonStorage(USER_POSTS_STORAGE_KEY, normalized);
    }
    return normalized;
  }

  function readPublicUserPosts() {
    return readUserPosts().filter((post) => post.moderationStatus !== "pending_review");
  }

  function getReportedPostIdSet() {
    const raw = readJsonStorage(REPORTED_POSTS_KEY, []);
    if (!Array.isArray(raw)) return new Set();
    return new Set(
      raw.map((entry) => (typeof entry === "string" ? entry : entry?.postId)).filter(Boolean)
    );
  }

  function enrichFoodDetails(item, chain, likedIds = null) {
    if (!item) return item;
    const detailsMap = FoodRescue.mockData.foodDetailsById || {};
    const rankingMatch = (FoodRescue.mockData.rankingCatalog || []).find(
      (r) => r.id === item.id || r.name === item.name
    );
    const meta = detailsMap[item.id] || (rankingMatch ? detailsMap[rankingMatch.id] : null) || {};
    const imageUrl = item.imageUrl || meta.imageUrl || rankingMatch?.imageUrl || "";
    const thumbType = item.thumbType || meta.thumbType || rankingMatch?.thumbType || "bento";
    const kcal = Number(item.kcal) || Number(meta.kcal) || 0;
    const nutrition = item.nutrition || meta.nutrition || null;
    const discountLabel =
      item.discountLabel || inferDiscountLabel(chain, item.salePrice, item.originalPrice);

    return {
      ...item,
      imageUrl,
      thumbType,
      kcal,
      nutrition,
      discountLabel,
      ...(likedIds ? { isLiked: likedIds.has(item.id) } : {}),
    };
  }

  function buildStoreMapWithUserPosts() {
    const userPosts = readPublicUserPosts();
    const baseStores = (FoodRescue.mockData.mapStores || []).map((store) => {
      const defaultSource = store.sourceType === "official" ? "official" : "community";
      const defaultSourceLabel = defaultSource === "official" ? "官方庫存" : "社群回報";
      return {
        ...store,
        items: (store.items || []).map((item) => ({
          ...enrichFoodDetails(item, store.chain),
          itemSource: item.itemSource || defaultSource,
          itemSourceLabel: item.itemSourceLabel || defaultSourceLabel,
        })),
      };
    });

    // 依時間從舊到新疊加，確保同一品項最新一則通報覆蓋庫存數
    const sortedOldestFirst = [...userPosts].sort(
      (a, b) => (a.createdAt || 0) - (b.createdAt || 0)
    );

    sortedOldestFirst.forEach((post) => {
      const store = baseStores.find(
        (s) => s.id === post.storeId || (post.storeName && s.name === post.storeName)
      );
      if (!store) return;

      const { publishedAgo } = formatRelativeTime(post.createdAt, post.publishedAgo, post.minutesAgo);
      const stock = Math.max(1, Number(post.reportedStock) || 1);
      const existing = store.items.find(
        (item) => item.id === post.foodId || item.name === post.foodName
      );

      if (existing) {
        existing.stockRemaining = stock;
        existing.salePrice = Number(post.salePrice) || existing.salePrice;
        existing.originalPrice = Number(post.originalPrice) || existing.originalPrice;
        existing.remainingText = `${publishedAgo}更新`;
        existing.itemSource = "community";
        existing.itemSourceLabel = "社群回報";
        if (post.imageUrl) existing.imageUrl = post.imageUrl;
      } else {
        store.items.unshift(
          enrichFoodDetails(
            {
              id: post.foodId || `post-item-${post.id}`,
              name: post.foodName,
              category: "便當主食",
              salePrice: Number(post.salePrice) || 0,
              originalPrice: Number(post.originalPrice) || 0,
              imageUrl: post.imageUrl || "",
              thumbType: post.thumbType || "bento",
              kcal: 0,
              remainingHours: 2.5,
              remainingText: `${publishedAgo}更新`,
              stockRemaining: stock,
              stockUnit: "件",
              itemSource: "community",
              itemSourceLabel: "社群回報",
              storageTip:
                post.thumbType === "onigiri"
                  ? "請冷藏於 18°C 以下保存，拆封即食或微波 15 秒風味更佳。"
                  : post.thumbType === "toast"
                  ? "常溫陰涼處或冷藏保存，建議當餐食用完畢，避免受潮變質。"
                  : "請冷藏於 4°C 以下保存，食用前建議徹底微波加熱並於當餐完食。",
            },
            store.chain
          )
        );
      }

      if (store.sourceType === "official") {
        store.sourceLabel = "社群回報＋官方庫存";
        store.statusText = `官方連線（含 ${publishedAgo}）`;
      } else {
        store.sourceLabel = "社群回報";
        store.statusText = `社群最新回報（${publishedAgo}）`;
      }
    });

    return baseStores;
  }

  FoodRescue.dataService = {
    /**
     * 取得目前定位與步行範圍資訊
     * 未來可改為瀏覽器 Geolocation API + 後端區域解析
     */
    async getLocationContext() {
      return FoodRescue.mockData.currentLocation;
    },

    /**
     * 取得本週人氣排行榜（支援以關鍵字篩選）
     */
    async getWeeklyRankings(query = "") {
      const likedIds = new Set(loadLikedIds());
      const q = query.trim().toLowerCase();

      return FoodRescue.mockData.weeklyRankings
        .filter((item) => {
          if (!q) return true;
          return (
            item.name.toLowerCase().includes(q) ||
            item.chain.toLowerCase().includes(q)
          );
        })
        .map((item) => {
          const key = item.foodId || item.id;
          const isLiked = likedIds.has(key);
          const count = item.likes + (isLiked ? 1 : 0);
          return {
            ...item,
            isLiked,
            likesDisplay: isLiked ? formatLikesCount(count) : item.likesDisplay,
          };
        });
    },

    /**
     * 切換排行榜品項的愛心收藏狀態
     */
    async toggleRankingLike(rankingId) {
      const item = FoodRescue.mockData.weeklyRankings.find((r) => r.id === rankingId);
      const key = item?.foodId || rankingId;
      const { isLiked } = await this.toggleFoodLike(key);
      const baseLikes = item ? item.likes : 0;
      return {
        isLiked,
        likesDisplay: isLiked
          ? formatLikesCount(baseLikes + 1)
          : item?.likesDisplay || String(baseLikes),
      };
    },

    /**
     * 取得社群最新動態焦點貼文（優先顯示使用者最新發布的貼文並動態計算時間）
     */
    async getLatestCommunityPost() {
      const userPosts = readPublicUserPosts();
      if (userPosts.length > 0) {
        const sorted = [...userPosts].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        const latest = sorted[0];
        const { publishedAgo } = formatRelativeTime(latest.createdAt, latest.publishedAgo, latest.minutesAgo);
        const storeInfo = (FoodRescue.mockData.mapStores || []).find(
          (s) => s.id === latest.storeId
        );
        return {
          id: latest.id,
          isOwnPost: true,
          authorName: latest.authorName || "匿名珍食戰士",
          isAnonymous: Boolean(latest.isAnonymous),
          publishedAgo,
          badgeText: "社群即時回報",
          taggedStoreId: latest.storeId || "711-261371",
          taggedStoreName: latest.storeName || "7-ELEVEN 大台門市",
          taggedStoreAddress: storeInfo?.address || "",
          content: String(latest.content || "").replace(/^「|」$/g, ""),
          reportedStock: Number(latest.reportedStock) || 1,
        };
      }
      return FoodRescue.mockData.communityLatestPost;
    },

    /**
     * 取得附近門市即期庫存列表（整合社群新回報庫存、支援來源篩選與關鍵字搜尋）
     * @param {{ sourceFilter?: "all" | "official" | "community", query?: string }} options
     */
    async getNearbyStores({ sourceFilter = "all", query = "" } = {}) {
      const q = query.trim().toLowerCase();
      const loc = FoodRescue.mockData.currentLocation;
      const likedIds = new Set(loadLikedIds());
      const userPosts = readPublicUserPosts();
      const baseNearby = (FoodRescue.mockData.nearbyStores || []).map((s) => ({
        ...s,
        featuredItem: { ...s.featuredItem },
      }));

      // 將使用者最新社群回報疊加或補入首頁附近門市
      const sortedPosts = [...userPosts].sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
      sortedPosts.forEach((post) => {
        const { publishedAgo } = formatRelativeTime(post.createdAt, post.publishedAgo, post.minutesAgo);
        const existing = baseNearby.find((s) => s.id === post.storeId);
        const stock = Math.max(1, Number(post.reportedStock) || 1);
        const discountLabel = inferDiscountLabel(post.chain, post.salePrice, post.originalPrice);

        if (existing) {
          existing.totalStock = stock;
          existing.sourceLabel =
            existing.sourceType === "official" ? "官方快照 + 社群回報" : "社群即時回報";
          const sameProduct =
            existing.featuredItem.id === post.foodId ||
            existing.featuredItem.name === post.foodName;
          existing.featuredItem = {
            ...(sameProduct ? existing.featuredItem : {}),
            id: post.foodId || existing.featuredItem.id,
            name: post.foodName,
            imageUrl: post.imageUrl || (sameProduct ? existing.featuredItem.imageUrl : ""),
            thumbType: post.thumbType || (sameProduct ? existing.featuredItem.thumbType : "bento"),
            salePrice: Number(post.salePrice) || existing.featuredItem.salePrice,
            originalPrice: Number(post.originalPrice) || existing.featuredItem.originalPrice,
            kcal: sameProduct ? existing.featuredItem.kcal : 0,
            discountLabel,
            stockRemaining: stock,
            expiryText: `${publishedAgo}・社群更新`,
          };
        } else {
          const mapMatch = (FoodRescue.mockData.mapStores || []).find((s) => s.id === post.storeId);
          if (mapMatch) {
            baseNearby.push({
              id: mapMatch.id,
              storeNo: mapMatch.storeNo,
              name: mapMatch.name,
              shortLabel: `${mapMatch.chain === "7-ELEVEN" ? "7-11" : mapMatch.chain} ${mapMatch.shortLabel}`,
              chain: mapMatch.chain,
              address: mapMatch.address,
              phone: mapMatch.phone,
              lat: mapMatch.lat,
              lng: mapMatch.lng,
              distanceMeters: 250,
              distanceLabel: "",
              sourceType: "community",
              sourceLabel: "社群即時回報",
              totalStock: stock,
              featuredItem: {
                id: post.foodId || `post-item-${post.id}`,
                name: post.foodName,
                thumbType: post.thumbType || "bento",
                imageUrl: post.imageUrl || "assets/foods/se_yakitori_bento.png",
                salePrice: Number(post.salePrice) || 0,
                originalPrice: Number(post.originalPrice) || 0,
                kcal: 0,
                discountLabel,
                stockRemaining: stock,
                expiryText: `${publishedAgo}・社群更新`,
              },
            });
          }
        }
      });

      return baseNearby
        .filter((store) => {
          const matchesSource =
            sourceFilter === "all" || store.sourceType === sourceFilter;
          if (!matchesSource) return false;

          if (!q) return true;
          return (
            store.name.toLowerCase().includes(q) ||
            store.chain.toLowerCase().includes(q) ||
            (store.address || "").toLowerCase().includes(q) ||
            store.featuredItem.name.toLowerCase().includes(q)
          );
        })
        .map((store) => {
          const enrichedItem = enrichFoodDetails(store.featuredItem, store.chain, likedIds);
          if (loc?.lat && loc?.lng && store.lat && store.lng) {
            const meters = calcDistanceMeters(loc.lat, loc.lng, store.lat, store.lng);
            const road = store.address?.match(/([^\d巷弄號]+路[一二三四五六七八九十]?段?)/)?.[1] || "";
            return {
              ...store,
              featuredItem: enrichedItem,
              distanceMeters: meters,
              distanceLabel: road ? `距離約 ${meters}m・${road}` : `距離約 ${meters}m`,
            };
          }
          return {
            ...store,
            featuredItem: enrichedItem,
          };
        })
        .sort((a, b) => a.distanceMeters - b.distanceMeters);
    },

    /**
     * 切換單一食品項目的愛心收藏狀態（跨首頁與地圖頁共用 localStorage）
     */
    async toggleFoodLike(foodId) {
      const likedIds = loadLikedIds();
      const idx = likedIds.indexOf(foodId);
      let isLiked;

      if (idx === -1) {
        likedIds.push(foodId);
        isLiked = true;
      } else {
        likedIds.splice(idx, 1);
        isLiked = false;
      }

      saveLikedIds(likedIds);
      return { isLiked };
    },

    /**
     * 取得惜食地圖完整門市清單（支援關鍵字、地區、超商、食物分類、資料來源、半徑與排序）
     */
    async getMapStores({
      query = "",
      district = "all",
      chain = "all",
      category = "all",
      sourceFilter = "all",
      radiusMeters = 1000,
      sortBy = "distance",
    } = {}) {
      const q = query.trim().toLowerCase();
      const loc = FoodRescue.mockData.currentLocation;
      const likedIds = new Set(loadLikedIds());

      // 地標／生活圈地理範圍對照表（以實際經緯度距離篩選，而非僅比對店名）
      const GEO_LANDMARKS = [
        {
          keywords: ["台大", "臺灣大學", "台灣大學", "ntu"],
          lat: 25.0173,
          lng: 121.5397,
          radius: 800,
        },
        {
          keywords: ["水源", "水源市場", "水源校區", "水源宿舍", "思源街", "shuiyuan"],
          lat: 25.0138,
          lng: 121.5313,
          radius: 450,
        },
        {
          keywords: ["公館", "gongguan"],
          lat: 25.0149,
          lng: 121.5342,
          radius: 550,
        },
        {
          keywords: ["師大", "臺灣師大", "台灣師大", "ntnu"],
          lat: 25.0243,
          lng: 121.5290,
          radius: 550,
        },
        {
          keywords: ["溫州", "溫州街"],
          lat: 25.0192,
          lng: 121.5335,
          radius: 450,
        },
        {
          keywords: ["汀州", "汀州路"],
          lat: 25.0148,
          lng: 121.5305,
          radius: 450,
        },
      ];

      const matchedLandmark = q
        ? GEO_LANDMARKS.find((lm) =>
            lm.keywords.some((kw) => q.includes(kw) || (q.length >= 2 && kw.includes(q)))
          )
        : null;

      return buildStoreMapWithUserPosts()
        .map((store) => {
          const distanceMeters =
            loc?.lat && loc?.lng && store.lat && store.lng
              ? calcDistanceMeters(loc.lat, loc.lng, store.lat, store.lng)
              : 300;

          const inLandmarkArea =
            Boolean(matchedLandmark) &&
            store.lat &&
            store.lng &&
            calcDistanceMeters(
              matchedLandmark.lat,
              matchedLandmark.lng,
              store.lat,
              store.lng
            ) <= matchedLandmark.radius;

          const storeMatchesText =
            Boolean(q) &&
            (store.name.toLowerCase().includes(q) ||
              store.address.toLowerCase().includes(q) ||
              inLandmarkArea);

          const matchedItems = store.items
            .filter((item) => {
              const matchesCat = category === "all" || item.category === category;
              if (!matchesCat) return false;
              const matchesSource =
                sourceFilter === "all" || item.itemSource === sourceFilter;
              if (!matchesSource) return false;
              if (!q) return true;
              if (storeMatchesText) return true;
              return (
                item.name.toLowerCase().includes(q) ||
                item.category.toLowerCase().includes(q)
              );
            })
            .map((item) => ({
              ...item,
              isLiked: likedIds.has(item.id),
            }));

          const totalStock = matchedItems.reduce(
            (sum, item) => sum + item.stockRemaining,
            0
          );

          return {
            ...store,
            distanceMeters,
            items: matchedItems,
            totalStock,
          };
        })
        .filter((store) => {
          if (store.items.length === 0) return false;
          if (district !== "all" && store.district !== district) return false;
          if (chain !== "all" && store.chain !== chain) return false;
          if (
            !matchedLandmark &&
            radiusMeters > 0 &&
            store.distanceMeters > radiusMeters
          ) {
            return false;
          }
          return true;
        })
        .sort((a, b) => {
          if (sortBy === "stock") return b.totalStock - a.totalStock;
          if (sortBy === "price") {
            const minA = Math.min(...a.items.map((i) => i.salePrice));
            const minB = Math.min(...b.items.map((i) => i.salePrice));
            return minA - minB;
          }
          return a.distanceMeters - b.distanceMeters;
        });
    },

    /**
     * 取得完整熱門排行榜（支援切換本週人氣榜／愛心收藏總數榜與超商篩選）
     */
    async getFullRankings({ tab = "weekly", chain = "all" } = {}) {
      const likedIds = new Set(loadLikedIds());

      const list = FoodRescue.mockData.rankingCatalog
        .filter((item) => chain === "all" || item.chain === chain)
        .map((item) => {
          const isLiked = likedIds.has(item.id);
          const likesCount = item.likes + (isLiked ? 1 : 0);
          return {
            ...item,
            isLiked,
            likesCount,
            likesFormatted: likesCount.toLocaleString("en-US"),
          };
        });

      list.sort((a, b) => {
        if (tab === "likes") return b.likesCount - a.likesCount;
        return b.weeklyRescues - a.weeklyRescues;
      });

      return list.map((item, idx) => ({
        ...item,
        rankNumber: idx + 1,
      }));
    },

    /**
     * 取得我的收藏清單（自動統計周邊門市庫存數量並支援分類與有庫存篩選）
     */
    async getFavoriteItems({ category = "all", inStockOnly = false } = {}) {
      const likedIds = new Set(loadLikedIds());
      const mapStores = buildStoreMapWithUserPosts();
      const mapCatToFavCat = {
        "便當主食": "便當與熟食",
        "飯糰壽司": "飯糰與手卷",
        "麵包甜點": "烘焙與甜點",
        "輕食沙拉": "輕食與飲品",
      };

      const catalogMap = new Map();
      (FoodRescue.mockData.rankingCatalog || []).forEach((item) => {
        catalogMap.set(item.id, item);
      });

      // 補入僅出現在門市清單中的商品（例如厚切醇乳香土司、藍莓夾心土司或社群新增品項）
      mapStores.forEach((store) => {
        (store.items || []).forEach((si) => {
          if (!catalogMap.has(si.id)) {
            const enriched = enrichFoodDetails(si, store.chain);
            catalogMap.set(si.id, {
              id: si.id,
              name: si.name,
              chain: store.chain,
              discountProgram: `${store.chain} ${enriched.discountLabel || "惜食優惠"}`,
              category: mapCatToFavCat[si.category] || "便當與熟食",
              salePrice: si.salePrice,
              originalPrice: si.originalPrice,
              imageUrl: enriched.imageUrl || "",
              thumbType: enriched.thumbType || "bento",
            });
          }
        });
      });

      const allFavorites = Array.from(catalogMap.values())
        .filter((item) => likedIds.has(item.id))
        .map((item) => {
          const matchingStores = mapStores.filter((store) =>
            store.items.some((si) => si.id === item.id && si.stockRemaining > 0)
          );
          const firstStore = matchingStores[0];
          const firstStoreItem = firstStore
            ? firstStore.items.find((si) => si.id === item.id)
            : null;

          return {
            ...item,
            isLiked: true,
            nearbyStoreCount: matchingStores.length,
            firstStoreShort: firstStore ? firstStore.shortLabel : "",
            firstStoreStock: firstStoreItem ? firstStoreItem.stockRemaining : 0,
            firstStoreUnit: firstStoreItem ? firstStoreItem.stockUnit : "件",
          };
        });

      const categoryCounts = {
        all: allFavorites.length,
        "便當與熟食": allFavorites.filter((i) => i.category === "便當與熟食").length,
        "飯糰與手卷": allFavorites.filter((i) => i.category === "飯糰與手卷").length,
        "烘焙與甜點": allFavorites.filter((i) => i.category === "烘焙與甜點").length,
        "輕食與飲品": allFavorites.filter((i) => i.category === "輕食與飲品").length,
      };

      const filtered = allFavorites.filter((item) => {
        const matchesCat = category === "all" || item.category === category;
        const matchesStock = !inStockOnly || item.nearbyStoreCount > 0;
        return matchesCat && matchesStock;
      });

      return {
        items: filtered,
        totalCount: allFavorites.length,
        categoryCounts,
      };
    },

    /**
     * 清空個人收藏清單
     */
    async clearAllFavorites() {
      saveLikedIds([]);
      return [];
    },

    /**
     * 匯出收藏清單純文字摘要（供剪貼簿複製或分享）
     */
    async exportFavoritesText() {
      const { items } = await this.getFavoriteItems();
      if (items.length === 0) return "";
      const lines = items.map(
        (item, idx) =>
          `${idx + 1}. [${item.chain}] ${item.name}｜惜食價 NT$${item.salePrice}（原價 NT$${item.originalPrice}）`
      );
      return `【珍食友善｜我的收藏清單】\n${lines.join("\n")}`;
    },

    /**
     * 取得社群動態牆貼文（合併本地新增貼文，支援地區、超商與排序）
     */
    async getCommunityPosts({ district = "all", chain = "all", sortBy = "latest" } = {}) {
      const reportedSet = getReportedPostIdSet();
      const commentsStore = readJsonStorage(POST_COMMENTS_STORAGE_KEY, {});
      const userPosts = readPublicUserPosts().map((post) => ({ ...post, isOwnPost: true }));
      const likedPostIds = new Set(readJsonStorage(POST_LIKES_STORAGE_KEY, []));
      const allPosts = [...userPosts, ...(FoodRescue.mockData.communityPosts || [])];

      return allPosts
        .filter((post) => {
          if (district !== "all" && post.district !== district) return false;
          if (chain !== "all" && post.chain !== chain) return false;
          return true;
        })
        .map((post) => {
          const isLiked = likedPostIds.has(post.id);
          const timeMeta = formatRelativeTime(post.createdAt, post.publishedAgo, post.minutesAgo);
          const defaultCmts = DEFAULT_POST_COMMENTS[post.id] || [];
          const userCmts = Array.isArray(commentsStore[post.id]) ? commentsStore[post.id] : [];
          return {
            ...post,
            publishedAgo: timeMeta.publishedAgo,
            minutesAgo: timeMeta.minutesAgo,
            isLiked,
            isReported: reportedSet.has(post.id),
            likesCount: post.likes + (isLiked ? 1 : 0),
            commentsCount: defaultCmts.length + userCmts.length,
            savedAmount: Math.max(0, post.originalPrice - post.salePrice),
          };
        })
        .sort((a, b) => {
          if (sortBy === "likes") return b.likesCount - a.likesCount;
          if (sortBy === "savings") return b.savedAmount - a.savedAmount;
          if (a.minutesAgo !== b.minutesAgo) return a.minutesAgo - b.minutesAgo;
          return (b.createdAt || 0) - (a.createdAt || 0);
        });
    },

    /**
     * 切換貼文愛心按讚（若關聯食品未收藏亦可連動計數）
     */
    async togglePostLike(postId) {
      const likedIds = readJsonStorage(POST_LIKES_STORAGE_KEY, []);
      const idx = likedIds.indexOf(postId);
      let isLiked;

      if (idx === -1) {
        likedIds.push(postId);
        isLiked = true;
      } else {
        likedIds.splice(idx, 1);
        isLiked = false;
      }

      writeJsonStorage(POST_LIKES_STORAGE_KEY, likedIds);
      return { isLiked };
    },

    /**
     * 取得指定貼文留言清單
     */
    async getPostComments(postId) {
      const commentsStore = readJsonStorage(POST_COMMENTS_STORAGE_KEY, {});
      const defaultCmts = DEFAULT_POST_COMMENTS[postId] || [];
      const userCmts = Array.isArray(commentsStore[postId]) ? commentsStore[postId] : [];
      return [...defaultCmts, ...userCmts].map((c) => {
        if (c.createdAt) {
          const { publishedAgo } = formatRelativeTime(c.createdAt, "剛剛", 0);
          return {
            ...c,
            publishedAgo: publishedAgo === "剛剛通報" ? "剛剛" : publishedAgo.replace("通報", ""),
          };
        }
        return c;
      });
    },

    /**
     * 新增貼文留言並持久化儲存
     */
    async addPostComment(postId, { content, isAnonymous = false } = {}) {
      const text = String(content || "").trim();
      if (!text) return null;
      const savedProfile = readJsonStorage(USER_PROFILE_KEY, {});
      const nickname =
        typeof savedProfile.nickname === "string" && savedProfile.nickname.trim()
          ? savedProfile.nickname.trim()
          : FoodRescue.mockData.userProfileDefault?.nickname || "台大公館惜食超人";

      const commentsStore = readJsonStorage(POST_COMMENTS_STORAGE_KEY, {});
      const list = Array.isArray(commentsStore[postId]) ? commentsStore[postId] : [];
      const record = {
        id: `cmt-${Date.now()}`,
        authorName: isAnonymous ? "匿名珍食戰士" : nickname,
        isAnonymous: Boolean(isAnonymous),
        isOwnComment: true,
        content: text,
        createdAt: Date.now(),
        publishedAgo: "剛剛",
      };
      list.push(record);
      commentsStore[postId] = list;
      writeJsonStorage(POST_COMMENTS_STORAGE_KEY, commentsStore);
      return record;
    },

    /**
     * 檢舉貼文（記錄檢舉原因，貼文保留並交由管理員審核後下架）
     */
    async reportCommunityPost(postId, reason = "", note = "") {
      const list = readJsonStorage(REPORTED_POSTS_KEY, []);
      const normalized = Array.isArray(list) ? list : [];
      const already = normalized.some(
        (entry) => (typeof entry === "string" ? entry : entry?.postId) === postId
      );
      if (!already) {
        normalized.push({
          postId,
          reason: reason || "非超商即期食品或無關內容",
          note: String(note || "").trim(),
          reportedAt: Date.now(),
        });
        writeJsonStorage(REPORTED_POSTS_KEY, normalized);
      }
      return { ok: true };
    },

    /**
     * 新增貼文（供 post.html 使用並同步至動態牆與影響力統計）
     */
    async addCommunityPost(newPost) {
      const userPosts = readUserPosts();
      const now = Date.now();
      const postRecord = {
        id: `user-post-${now}`,
        createdAt: now,
        monthKey: newPost.monthKey || getCurrentMonthKey(),
        publishedAgo: "剛剛通報",
        minutesAgo: 0,
        likes: 0,
        ...newPost,
      };
      userPosts.unshift(postRecord);
      writeJsonStorage(USER_POSTS_STORAGE_KEY, userPosts);
      return postRecord;
    },

    /**
     * 取得社群側欄爆紅 TOP 5 與全站救援統計
     */
    async getCommunitySidebarData() {
      const userPosts = readPublicUserPosts();
      const baseRescued = FoodRescue.mockData.communityStats?.monthlyRescued || 1284;
      const weeklyRankings = await this.getFullRankings({ tab: "weekly", chain: "all" });
      const top5 = weeklyRankings.slice(0, 5).map((item, idx) => ({
        rank: idx + 1,
        id: item.id,
        name: item.name,
        chain:
          item.chain === "7-ELEVEN"
            ? "7-11"
            : item.chain === "OK超商"
            ? "OK"
            : item.chain,
        rescues: item.weeklyRescues,
      }));

      return {
        monthlyRescued: baseRescued + userPosts.length,
        top5,
      };
    },

    /**
     * 取得個人省錢帳本指定月份資料、惜食點數與可兌換票券
     */
    async getSavingsLedger(monthKey = "2026-12") {
      const months = FoodRescue.mockData.savingsMonths || {};
      const monthData = months[monthKey] || months["2026-12"] || months["2026-11"];
      const userPosts = readUserPosts();
      const manualEntries = readJsonStorage(MANUAL_LEDGER_KEY, []);
      const redeemedIds = readJsonStorage(REDEEMED_VOUCHERS_KEY, []);
      const vouchers = FoodRescue.mockData.savingsVouchers || [];

      const manualRows = manualEntries
        .filter((m) => m.monthKey === monthKey)
        .map((m) => ({
          id: m.id,
          isManual: true,
          dateTime: m.dateTime,
          source: m.source || "手動快速記帳",
          storeName: m.storeName,
          itemDesc: m.itemDesc,
          originalPrice: Number(m.originalPrice) || 0,
          paidPrice: Number(m.paidPrice) || 0,
        }));

      const userLedgerRows = userPosts
        .filter((p) => p.syncToLedger !== false && (p.monthKey || "2026-12") === monthKey)
        .map((p) => ({
          id: `ledger-${p.id}`,
          dateTime: formatLedgerDateTime(p.createdAt),
          source: "來自社群回報自動記帳",
          storeName: p.storeName,
          itemDesc: `${p.foodName} (社群回報優惠)`,
          originalPrice: p.originalPrice,
          paidPrice: p.salePrice,
        }));

      const dynamicRows = [...manualRows, ...userLedgerRows];

      const records = [...dynamicRows, ...(monthData?.records || [])].map((rec) => ({
        ...rec,
        savedAmount: Math.max(0, rec.originalPrice - rec.paidPrice),
      }));

      const extraSaved = dynamicRows.reduce(
        (sum, r) => sum + Math.max(0, r.originalPrice - r.paidPrice),
        0
      );
      const totalSaved = (monthData?.totalSaved || 0) + extraSaved;
      const totalItems = (monthData?.totalItems || 0) + dynamicRows.length;

      const spentPoints = vouchers
        .filter((v) => redeemedIds.includes(v.id))
        .reduce((sum, v) => sum + v.pointsCost, 0);
      const syncedPosts = userPosts.filter((p) => p.syncToLedger !== false);
      const totalExtraActivities = syncedPosts.length + manualEntries.length;
      const basePoints =
        (FoodRescue.mockData.savingsBasePoints || 840) + totalExtraActivities * 10;
      const currentPoints = Math.max(0, basePoints - spentPoints);

      const redeemedSet = new Set(redeemedIds);
      const voucherList = vouchers.map((v) => ({
        ...v,
        isRedeemed: redeemedSet.has(v.id),
      }));
      const affordableCount = voucherList.filter(
        (v) => !v.isRedeemed && currentPoints >= v.pointsCost
      ).length;

      const baseLifetimeItems = Object.values(months).reduce(
        (sum, m) => sum + (Number(m?.totalItems) || 0),
        0
      );
      const lifetimeRescued = baseLifetimeItems + syncedPosts.length + manualEntries.length;
      const rankInfo = FoodRescue.ui?.getRankProgress
        ? FoodRescue.ui.getRankProgress(lifetimeRescued)
        : null;

      return {
        monthKey,
        label: monthData?.label || monthKey,
        shortLabel: monthData?.shortLabel || monthKey,
        totalSaved,
        totalItems,
        lifetimeRescued,
        rankInfo,
        compareText: monthData?.compareText || "",
        currentPoints,
        affordableCount,
        weeklyCapUsed: Math.min(
          monthData?.weeklyCapMax || 10,
          (monthData?.weeklyCapUsed || 0) + totalExtraActivities
        ),
        weeklyCapMax: monthData?.weeklyCapMax || 10,
        rankTitle: rankInfo ? rankInfo.currentTier.title : monthData?.rankTitle || "珍食新星",
        records,
        vouchers: voucherList,
      };
    },

    /**
     * 新增手動記帳明細（可同時選擇是否同步發布至社群動態）
     */
    async addManualLedgerEntry(entry) {
      const entries = readJsonStorage(MANUAL_LEDGER_KEY, []);
      const record = {
        id: `manual-${Date.now()}`,
        monthKey: entry.monthKey || "2026-11",
        dateTime: entry.dateTime || "剛剛",
        storeName: entry.storeName || "7-ELEVEN 公館門市",
        itemDesc: entry.itemDesc,
        originalPrice: Math.round(Number(entry.originalPrice) || 0),
        paidPrice: Math.round(Number(entry.paidPrice) || 0),
        createdAt: Date.now(),
      };
      entries.unshift(record);
      writeJsonStorage(MANUAL_LEDGER_KEY, entries);

      if (entry.alsoPostToCommunity) {
        const saved = Math.max(0, record.originalPrice - record.paidPrice);
        await this.addCommunityPost({
          authorName: "匿名珍食戰士",
          isAnonymous: true,
          chain: entry.chain || "7-ELEVEN",
          district: entry.district || "大安區",
          storeId: entry.storeId || "711-261371",
          storeName: record.storeName,
          distanceMeters: 180,
          reportedStock: 2,
          foodId: entry.foodId || `manual-food-${Date.now()}`,
          foodName: entry.foodName || record.itemDesc,
          salePrice: record.paidPrice,
          originalPrice: record.originalPrice,
          imageUrl: entry.imageUrl || "assets/foods/se_yakitori_bento.png",
          thumbType: entry.thumbType || "bento",
          content: `「剛在 ${record.storeName} 購入 ${entry.foodName || record.itemDesc}，實付 NT$ ${record.paidPrice} 省下 NT$ ${saved}！」`,
          syncToLedger: false,
        });
      }

      return record;
    },

    /**
     * 刪除指定手動記帳明細
     */
    async deleteManualLedgerEntry(entryId) {
      const entries = readJsonStorage(MANUAL_LEDGER_KEY, []);
      const next = entries.filter((item) => item.id !== entryId);
      writeJsonStorage(MANUAL_LEDGER_KEY, next);
      return next;
    },

    /**
     * 兌換超商惜食優惠券
     */
    async redeemRewardVoucher(voucherId) {
      const voucher = (FoodRescue.mockData.savingsVouchers || []).find(
        (v) => v.id === voucherId
      );
      if (!voucher) return { ok: false, message: "找不到此優惠券" };

      const redeemedIds = readJsonStorage(REDEEMED_VOUCHERS_KEY, []);
      if (redeemedIds.includes(voucherId)) {
        return { ok: false, message: "此優惠券本月已兌換過" };
      }

      const ledger = await this.getSavingsLedger("2026-11");
      if (ledger.currentPoints < voucher.pointsCost) {
        return { ok: false, message: "目前惜食健康點數不足" };
      }

      redeemedIds.push(voucherId);
      writeJsonStorage(REDEEMED_VOUCHERS_KEY, redeemedIds);
      return {
        ok: true,
        voucher,
        code: `FR-${voucherId.slice(-4).toUpperCase()}-2026`,
      };
    },

    /**
     * 取得公館／台大商圈完整門市資料（含四大超商 22 間真實門市）
     */
    async getGongguanStoresCatalog() {
      const prefix = window.location.pathname.includes("/pages/") ? "../" : "";
      const res = await fetch(`${prefix}data/gongguan_stores.json?v=2`, { cache: "no-store" });
      if (!res.ok) return [];
      return res.json();
    },

    /**
     * 取得 7-11／全家完整商品目錄（1,268 筆真實鮮食與商品）
     * 提供後續「食品詳情頁」與「全站搜尋」串接使用
     */
    async getProductsCatalog() {
      const prefix = window.location.pathname.includes("/pages/") ? "../" : "";
      const res = await fetch(`${prefix}data/products_catalog.json`);
      if (!res.ok) return [];
      return res.json();
    },

    /**
     * 取得個人檔案頁彙總資料（暱稱、自訂標籤、過去發布文章、我的收藏與帳本摘要）
     */
    async getUserProfileSummary() {
      const defaults = FoodRescue.mockData.userProfileDefault || {
        nickname: "台大公館惜食超人",
        badgeTitle: "珍食新星",
        defaultTags: ["#7-11 i珍食專精", "#夜間20點出巡"],
        basePostCount: 14,
        baseThanksCount: 328,
        historyPosts: [],
      };

      const savedProfile = readJsonStorage(USER_PROFILE_KEY, {});
      const nickname =
        typeof savedProfile.nickname === "string" && savedProfile.nickname.trim()
          ? savedProfile.nickname.trim()
          : defaults.nickname;
      const tags = Array.isArray(savedProfile.tags)
        ? savedProfile.tags
        : [...defaults.defaultTags];
      const avatarType =
        savedProfile.avatarType === "custom" && savedProfile.avatarUrl ? "custom" : "preset";
      const avatarId = savedProfile.avatarId || "boy";
      const avatarUrl = avatarType === "custom" ? String(savedProfile.avatarUrl) : "";

      const userPosts = readUserPosts();
      const postLikedIds = new Set(readJsonStorage(POST_LIKES_STORAGE_KEY, []));

      const mappedUserPosts = userPosts.map((p) => {
        const timeMeta = formatRelativeTime(p.createdAt, p.publishedAgo, p.minutesAgo);
        return {
          id: p.id,
          storeId: p.storeId || "711-261371",
          storeName: p.storeName || "7-ELEVEN 大台門市",
          chain: p.chain || "7-ELEVEN",
          publishedAgo: timeMeta.publishedAgo,
          statusBadge:
            p.chain === "全家"
              ? "友善食光 7折"
              : p.chain === "萊爾富"
              ? "惜福食堂 7折"
              : p.chain === "OK超商"
              ? "OK珍食 6折"
              : "i珍食 65折",
          isVerified: Boolean(p.isVerified),
          isAnonymous: Boolean(p.isAnonymous),
          isUserPost: true,
          syncToLedger: p.syncToLedger !== false,
          moderationStatus: p.moderationStatus || "approved",
          moderationReason: p.moderationReason || "",
          foodId: p.foodId || "",
          foodName: p.foodName || "惜食商品",
          imageUrl: p.imageUrl || "assets/foods/se_yakitori_bento.png",
          thumbType: p.thumbType || "bento",
          originalPrice: Number(p.originalPrice) || 0,
          salePrice: Number(p.salePrice) || 0,
          content: String(p.content || "").replace(/^「|」$/g, ""),
          reportedStock: Number(p.reportedStock) || 1,
          likes: Number(p.likes) || 0,
          commentsCount: 0,
        };
      });

      const deletedIds = new Set(readJsonStorage(DELETED_PROFILE_POSTS_KEY, []));
      const rawHistoryPosts = defaults.historyPosts || [];
      const activeHistoryPosts = rawHistoryPosts.filter((p) => !deletedIds.has(p.id));
      const deletedDefaultCount = rawHistoryPosts.length - activeHistoryPosts.length;

      const posts = [...mappedUserPosts, ...activeHistoryPosts].map((post) => {
        const isLiked = postLikedIds.has(post.id);
        return {
          ...post,
          isLiked,
          likesCount: (Number(post.likes) || 0) + (isLiked ? 1 : 0),
          savedAmount: Math.max(0, (Number(post.originalPrice) || 0) - (Number(post.salePrice) || 0)),
        };
      });

      const favSummary = await this.getFavoriteItems();
      const inStockFavCount = favSummary.items.filter((i) => i.nearbyStoreCount > 0).length;

      const baseLedger = await this.getSavingsLedger("2026-12");
      const otherManualEntries = readJsonStorage(MANUAL_LEDGER_KEY, []).filter(
        (m) => m.monthKey !== "2026-12"
      );
      const syncedOtherPosts = userPosts.filter(
        (p) => p.syncToLedger !== false && (p.monthKey || "2026-12") !== "2026-12"
      );
      const extraSaved =
        syncedOtherPosts.reduce(
          (sum, p) => sum + Math.max(0, (Number(p.originalPrice) || 0) - (Number(p.salePrice) || 0)),
          0
        ) +
        otherManualEntries.reduce(
          (sum, m) => sum + Math.max(0, (Number(m.originalPrice) || 0) - (Number(m.paidPrice) || 0)),
          0
        );

      return {
        nickname,
        badgeTitle: baseLedger.rankTitle || defaults.badgeTitle,
        rankInfo: baseLedger.rankInfo || null,
        tags,
        avatarType,
        avatarId,
        avatarUrl,
        totalPostCount: Math.max(0, (defaults.basePostCount || 14) - deletedDefaultCount) + userPosts.length,
        totalThanksCount: (defaults.baseThanksCount || 328) + postLikedIds.size,
        posts,
        favoritesSummary: {
          totalCount: favSummary.totalCount,
          inStockCount: inStockFavCount,
        },
        savingsSummary: {
          totalSaved: baseLedger.totalSaved + extraSaved,
          totalItems: baseLedger.totalItems + syncedOtherPosts.length + otherManualEntries.length,
        },
      };
    },

    /**
     * 更新並儲存個人檔案暱稱與自訂標籤
     */
    async updateUserProfile({ nickname, tags, avatarType, avatarId, avatarUrl }) {
      const current = readJsonStorage(USER_PROFILE_KEY, {});
      const next = {
        ...current,
        ...(typeof nickname === "string" ? { nickname: nickname.trim() } : {}),
        ...(Array.isArray(tags) ? { tags } : {}),
        ...(avatarType === "custom" || avatarType === "preset" ? { avatarType } : {}),
        ...(typeof avatarId === "string" ? { avatarId } : {}),
        ...(typeof avatarUrl === "string" ? { avatarUrl } : {}),
      };
      writeJsonStorage(USER_PROFILE_KEY, next);
      return next;
    },

    /**
     * 刪除個人檔案中的過去發布貼文
     * - 使用者自建貼文：自 food_rescue_user_posts 移除（同步從社群與地圖移除）
     *   - deleteLedgerEntry=true（預設）：同步自省錢帳本移除
     *   - deleteLedgerEntry=false：將該筆自動記帳保留至 MANUAL_LEDGER_KEY
     * - 內建範例貼文：記錄 ID 至 food_rescue_deleted_profile_posts_v1，重新整理仍保持刪除
     */
    async deleteProfilePost(postId, options = {}) {
      if (!postId) return { ok: false };
      const deleteLedgerEntry = options.deleteLedgerEntry !== false;
      const rawUserPosts = readJsonStorage(USER_POSTS_STORAGE_KEY, []);
      const existingIdx = rawUserPosts.findIndex((p) => p.id === postId);

      if (existingIdx >= 0) {
        const targetPost = rawUserPosts[existingIdx];
        let preservedInLedger = false;

        if (!deleteLedgerEntry && targetPost.syncToLedger !== false) {
          const manualEntries = readJsonStorage(MANUAL_LEDGER_KEY, []);
          const preservedId = `preserved-${targetPost.id}`;
          if (!manualEntries.some((m) => m.id === preservedId)) {
            manualEntries.unshift({
              id: preservedId,
              monthKey: targetPost.monthKey || "2026-12",
              dateTime: formatLedgerDateTime(targetPost.createdAt),
              source: "來自社群回報自動記帳",
              storeName: targetPost.storeName || "7-ELEVEN 大台門市",
              itemDesc: `${targetPost.foodName || "惜食商品"} (社群回報優惠)`,
              originalPrice: Number(targetPost.originalPrice) || 0,
              paidPrice: Number(targetPost.salePrice) || 0,
            });
            writeJsonStorage(MANUAL_LEDGER_KEY, manualEntries);
            preservedInLedger = true;
          }
        }

        const nextUserPosts = rawUserPosts.filter((p) => p.id !== postId);
        writeJsonStorage(USER_POSTS_STORAGE_KEY, nextUserPosts);

        const likedIds = readJsonStorage(POST_LIKES_STORAGE_KEY, []);
        if (likedIds.includes(postId)) {
          writeJsonStorage(
            POST_LIKES_STORAGE_KEY,
            likedIds.filter((id) => id !== postId)
          );
        }

        const commentsMap = readJsonStorage(POST_COMMENTS_STORAGE_KEY, {});
        if (commentsMap && Object.prototype.hasOwnProperty.call(commentsMap, postId)) {
          delete commentsMap[postId];
          writeJsonStorage(POST_COMMENTS_STORAGE_KEY, commentsMap);
        }

        return { ok: true, source: "user", preservedInLedger };
      }

      const deletedIds = readJsonStorage(DELETED_PROFILE_POSTS_KEY, []);
      if (!deletedIds.includes(postId)) {
        deletedIds.push(postId);
        writeJsonStorage(DELETED_PROFILE_POSTS_KEY, deletedIds);
      }
      return { ok: true, source: "default", preservedInLedger: false };
    },
  };
})(window);
