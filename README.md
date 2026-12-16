# 珍食友善（珍是友善）前端架構

以原生 HTML / CSS / JavaScript 建構的跨品牌超商即期品惜食社群網站，可直接在瀏覽器開啟或部署至 GitHub Pages。

## 目錄架構

```text
/
├── index.html                  # 桌面首頁（已完成依設計稿實作）
├── css/
│   ├── variables.css           # 全站設計系統變數（色彩、陰影、圓角、字體）
│   ├── layout.css              # 共用導覽列、頁尾、卡片與預留頁樣式
│   └── home.css                # 首頁專屬版面樣式
├── js/
│   ├── data/
│   │   └── mockData.js         # 首頁虛擬數據（未來可直接替換為 API 回傳）
│   ├── services/
│   │   └── dataService.js      # 資料存取層（未來於此改接真實 fetch/API）
│   ├── components/
│   │   └── common.js           # 共用選單、Toast 提示、食物縮圖元件
│   └── pages/
│       └── home.js             # 首頁互動邏輯（搜尋、愛心收藏、地圖與門市連動）
└── pages/                      # 依網站架構圖預留的分頁路由（待設計圖串接）
    ├── map.html                # 惜食地圖（地圖搜尋、門市詳情、食品詳情）
    ├── ranking.html            # 收藏 & 排行榜
    ├── savings.html            # 省錢 & 集點
    ├── community.html          # 社群動態（動態牆、貼文詳情、戰績圖卡）
    ├── post.html               # 貼文發布／通報頁
    └── profile.html            # 個人檔案頁面
```

## 未來串接真實數據說明

所有前端元件皆透過 `js/services/dataService.js` 取得資料，不直接寫死在 HTML 中。未來串接真實 API 時，只需將 `dataService.js` 內的各非同步方法改為 `fetch(...)` 呼叫即可。
