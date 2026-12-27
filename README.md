# 溫溼度資訊監測平台 (ThingSpeak Environmental Monitor)

結合**中央氣象署（CWA）視覺風格**與現代 **React + TypeScript + Vite + PWA + Python** 打造的跨平台溫溼度即時監測與歷史資料視覺化系統。

## 核心功能

1. **多通道即時資料讀取與台灣時間轉換**
   - 內建讀取宜蘭 (`726135`)、三星 (`1079893`)、南澳 (`1248765`) 三個 ThingSpeak 感測通道。
   - 強制採用 `Intl.DateTimeFormat('zh-TW', { timeZone: 'Asia/Taipei' })`，無論瀏覽器位於任何時區，皆精準將資料庫 GMT/UTC 時間轉為**台灣標準時間 (UTC+8)**。
   - 自動偵測測站最後回傳時效（即時連線 vs 延遲/歷史資料防呆提示）並支援離線備援快照。
2. **氣象署風格 RWD 視覺化介面**
   - **多測站即時速覽列**：一眼比對所有地區當前溫濕度，支援手機橫滑與電腦並排。
   - **溫度冷熱漸層橫條**：動態水銀溫度計圖示 + `0°C ~ 40°C` 冷暖漸層尺與游標指針，直觀呈現太冷/舒適/太熱。
   - **SVG 圓形濕度計**：260° 動態圓弧儀表環 + 太乾/適中/太濕判讀建議。
   - **衍生氣象指標**：自動計算**體感溫度**、**露點溫度**與**舒適度指數 (THI)**，並支援深淺色主題切換。
3. **彈性歷史查詢與雙軸同步圖表**
   - 支援**最新筆數** (`30 ~ 800` 筆)、**自訂台灣起訖日期時間**（自動反轉為 UTC 查詢 ThingSpeak）、**取樣平均粒度** (`10 / 30 / 60 / 240` 分鐘平均) 與**溫度/濕度數值範圍篩選**。
   - 上紅（溫度）下綠（濕度）**X 軸十字準線同步聯動折線圖**、區間縮放滑桿（Brush）、**多站疊圖比較模式**、可排序分頁數據表與 **UTF-8 BOM CSV 匯出**。
4. **高擴充性 Channel 管理中心**
   - 免改程式碼，點擊右上角「管理測站」貼上任意 ThingSpeak Channel ID 或 `feeds.json` 網址，即可**自動連線偵測遠端通道名稱與 `field1~field8` 欄位**，支援排序、啟用/停用與 JSON 設定檔匯入/匯出。

---

## 本地開發與 Python 輔助工具

```bash
# 安裝依賴
npm install

# 啟動開發伺服器
npm run dev

# 建置生產版 PWA (輸出至 dist/)
npm run build
```

### Python CLI 工具 (`scripts/thingspeak_tool.py`，零第三方套件依賴)

```bash
# 檢測三站即時連線狀態、台灣時間轉換與溫濕度統計摘要
python scripts/thingspeak_tool.py check --results 30

# 同步最新 200 筆資料至 public/fallback/*.json 作為離線備援快照
python scripts/thingspeak_tool.py sync --results 200

# 批次匯出三站歷史資料為 Excel 相容 CSV (exports/*.csv)
python scripts/thingspeak_tool.py export --results 500
```

---

## 部署至 GitHub Pages

專案已設定好相對路徑 (`base: './'`) 與 `.github/workflows/deploy.yml` 自動部署工作流（每次部署前還會自動執行 Python 腳本刷新離線快照）：

1. 建立 GitHub Repository 並將本專案推送至 `main` 分支：
   ```bash
   git init
   git add .
   git commit -m "feat: initial CWA ThingSpeak monitor PWA"
   git branch -M main
   git remote add origin https://github.com/<你的帳號>/<Repo名稱>.git
   git push -u origin main
   ```
2. 前往 GitHub Repo → **Settings** → **Pages** → **Build and deployment** → **Source** 選擇 **GitHub Actions**。
3. Actions 執行完成後即可透過 `https://<你的帳號>.github.io/<Repo名稱>/` 瀏覽。

---

## 打包成手機 App

### 方案 A：PWA 原生桌面安裝（最快、跨 iOS / Android 免上架）
- 部署至 GitHub Pages（HTTPS）後，手機開啟網頁點擊右上角 **「安裝 App」**（iOS Safari 點選「分享 → 加入主畫面」），即可擁有獨立桌面圖示、全螢幕無網址列體驗與 Service Worker 離線快取。

### 方案 B：Capacitor 編譯原生 Android APK / iOS App
專案已內建 `capacitor.config.ts`：
```bash
npm install @capacitor/android
npx cap add android
npm run cap:sync
npx cap open android
```
接著於 Android Studio 點選 **Build → Build Bundle(s) / APK(s) → Build APK(s)** 即可產出手機安裝包（亦可將 GitHub Pages 網址貼入 [PWABuilder](https://www.pwabuilder.com/) 線上直接匯出簽章 APK）。
