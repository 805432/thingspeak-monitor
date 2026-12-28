# 溫溼度資訊監測平台 (ThingSpeak Environmental Monitor)

結合**中央氣象署（CWA）視覺風格**與 **React + TypeScript + Vite + PWA + Python** 打造的跨平台溫溼度即時監測與歷史資料視覺化系統。

- **線上展示網址 (GitHub Pages / PWA)**：https://805432.github.io/thingspeak-monitor/
- **GitHub 專案原始碼**：https://github.com/805432/thingspeak-monitor

---

## 核心功能與設計亮點

1. **多通道即時資料讀取與台灣時間轉換**
   - 內建串接宜蘭 (`726135`)、三星 (`1079893`)、南澳 (`1248765`) 三個 ThingSpeak 感測通道。
   - 強制採用 `Intl.DateTimeFormat('zh-TW', { timeZone: 'Asia/Taipei' })`，不受執行裝置系統時區影響，精準將資料庫 GMT/UTC 時間轉為**台灣標準時間 (UTC+8)**。
   - 內建網路異常容錯機制，當遠端 API 無法連線時自動切換至本地備援快照 (`public/fallback/*.json`)。
2. **氣象署風格 RWD 視覺化介面（兼顧電腦雙欄與手機單欄）**
   - **多測站即時速覽列**：並排顯示各測站即時溫濕度、經緯度座標與連線狀態，手機版支援磁吸橫滑切換。
   - **溫度冷熱漸層橫條**：動態水銀溫度計圖示 + `0°C ~ 40°C` 連續冷暖漸層尺與游標指針，直觀呈現太冷／舒適／太熱狀態與前筆升降差值。
   - **SVG 圓形濕度計**：260° 動態圓弧儀表環 + 太乾／適中／太濕分級判讀與防潮建議。
   - **衍生氣象指標**：依據即時溫濕度自動演算**體感溫度**、**露點溫度（含結露起霧警示）**與**舒適度指數 (THI)**。
3. **彈性歷史查詢與雙獨立互動圖表**
   - 支援**依最新筆數** (`30 ~ 800` 筆)、**依台灣時間區間**（自動鎖定測站首筆資料 `min` 至最新資料 `max`，防止誤選建站前或未來時間，並自動反轉為 UTC 查詢 ThingSpeak）、**取樣平均粒度** (`10 / 30 / 60 / 240` 分鐘平均) 與**溫度／濕度數值範圍篩選**。
   - 溫度與濕度趨勢圖各自具備**獨立時間縮放滑桿 (Brush)** 與**獨立折線選色器（內建主題色 + 自訂調色盤）**，並支援**多站疊圖比較模式**、單頁 10 筆可排序分頁數據表及 **UTF-8 BOM CSV 匯出**（Excel 開啟不亂碼）。
4. **高擴充性 Channel 管理架構**
   - 點擊測站列 **「+ 新增擴充測站」** 卡片，貼上任意 ThingSpeak Channel ID 或 `feeds.json` 網址，即可**自動連線偵測遠端通道名稱與 `field1 ~ field8` 欄位樣本值**，支援自訂別名、排序、啟停與 JSON 設定檔匯入／匯出。
5. **PWA 跨平台手機／電腦 App 安裝**
   - 內建 Web App Manifest、多尺寸圖示與 Workbox Service Worker（對 ThingSpeak API 採 `NetworkFirst` 離線快取策略），支援 iOS、Android 與 Windows/macOS 瀏覽器安裝為全螢幕獨立桌面應用程式。

---

## 本地執行方式

### 方式一：免安裝環境一鍵開啟（助教／評審快速驗收）
若使用作業繳交壓縮包（內附已編譯完成的 `dist/` 靜態檔），在 Windows 解壓縮後**無需安裝 Node.js 或套件**，直接用滑鼠點兩下執行根目錄的 **`點我本地開啟網頁.bat`**，即會自動啟動本地伺服器並打開瀏覽器預覽正式版 PWA 網頁。

### 方式二：開發者原始碼啟動
環境需求：**Node.js 18+**（選配：**Python 3.9+** 用於執行資料檢測腳本）

```bash
# 1. 安裝套件依賴
npm install

# 2. 啟動本地開發伺服器 (預設開啟於 http://localhost:5180/)
npm run dev

# 3. 建置生產版靜態檔與 PWA Service Worker (輸出至 dist/)
npm run build

# 4. 本地預覽正式版 PWA (開啟於 http://localhost:4180/)
npm run preview
```

### Python 輔助工具 (`scripts/thingspeak_tool.py`，僅用標準函式庫、零額外依賴)

```bash
# 檢測三站即時連線狀態、台灣時間轉換與溫濕度統計摘要
python scripts/thingspeak_tool.py check --results 30

# 同步最新 200 筆資料至 public/fallback/*.json 更新離線備援快照
python scripts/thingspeak_tool.py sync --results 200

# 批次匯出三站歷史資料為 CSV (輸出至 exports/*.csv)
python scripts/thingspeak_tool.py export --results 500
```

---

## 專案目錄結構

```text
├── .github/workflows/deploy.yml   # GitHub Actions 自動更新快照並部署至 GitHub Pages
├── public/
│   ├── fallback/                  # Python 腳本同步的三站離線備援 JSON 快照
│   └── icons/                     # PWA 多尺寸圖示 (SVG / 180 / 192 / 512 PNG)
├── scripts/
│   └── thingspeak_tool.py         # Python CLI：測站健檢、快照同步、圖示生成、CSV 匯出
├── src/
│   ├── components/                # 氣象署風格 UI 元件、互動圖表、分頁表、擴充測站與安裝彈窗
│   ├── config/defaultChannels.ts  # 宜蘭(726135)、三星(1079893)、南澳(1248765) 預設通道設定
│   ├── hooks/                     # 測站擴充持久化、自動輪詢抓取、PWA 安裝狀態 Hooks
│   ├── services/thingspeakApi.ts  # ThingSpeak REST API 封裝、首筆邊界查詢與離線備援切換
│   ├── types/thingspeak.ts        # TypeScript 資料結構定義
│   └── utils/                     # 台灣時區轉換 (time.ts)、氣象指標公式 (metrics.ts)、CSV 匯出
├── index.html
├── package.json
└── vite.config.ts
```
