# 又來了！我的志願｜What I Want to Be

線上網址：https://tom77777tw-dotcom.github.io/WhatI/

專為**國小高年級至國中學生**設計、適合**課堂投影與親子共讀**的職涯探索靜態網站（資料整理日期：2026 年 12 月）。

## 版本架構（線上基本版／App 進階版分離）

### 1. 線上網頁版（根目錄 → GitHub Pages）
維持外部使用者免註冊、免費、即開即用的基本核心功能：
- **五大探索入口與可分享網址**：首頁、夢想導航（八大分類 → 22 領域 → 132 種職業）、能力導航、職業圖鑑、未來 AI 工作方向皆支援 Hash 路由與瀏覽器返回／重新整理。
- **能力探索自評**：提供 8 項能力白話定義與生活例子、0–5 分行為錨點、前三名重點探索建議、計算說明與一鍵重設。
- **隱私與共用裝置友善**：僅保存在裝置本機（`localStorage`），不上傳伺服器；提供一鍵清除紀錄與外部網站離站提醒。
- **同義詞搜尋**：支援常見口語同義詞比對（例如「醫生」→「醫師」、「老師」→各類教師）、即時筆數與空狀態外連建議。
- **資料與官方來源**：涵蓋常見學制路徑、法定執照／認證說明、薪資差異提醒，以及台灣官方與國際研究參考來源。
- **App 開發預告（`#/app`）**：預告開發中的家庭與教師專屬 iOS／Android App 版本規劃與功能對照。

### 2. iOS／Android 行動 App 版（`mobile/`＋`mobile/app-src/`）
行動版專用程式碼存放於 `mobile/app-src/`（`mobile-app.css`、`whati-native.js`、`profiles-wishlist.js`），不部署至 GitHub Pages 公開網頁根目錄。建置時由 `mobile/scripts/sync-web.mjs` 將根目錄核心 `index.html` 與 `mobile/app-src/` 組裝至 `mobile/www/`：
- **多使用者檔案與我的志願表**：支援獨立儲存多位孩子／學生的探索紀錄、排序夢想職業與撰寫行動小目標，並提供 PNG 志願探索卡、A4 可列印／PDF 報告、JSON 備份還原與全班 CSV 匯出。
- **進階付費方案（含家長確認鎖）**：家庭成長版支援 5 位孩子、6 個夢想職業、不限存檔與無浮水印匯出；班級教師版支援 40 位學生與全班 CSV 匯出。預覽版提供模擬結帳模式（不會實際扣款）。
- 套件 ID：`com.tomchen.whati`
- `npm --prefix mobile run sync`：組裝根目錄核心內容與 `mobile/app-src/` 到 `mobile/www/`
- `npm --prefix mobile run cap:sync`：更新 Android／iOS 原生專案資源與外掛
- Android 預覽 APK 建置：於 `mobile/android/` 執行 `./gradlew assembleDebug`
- iOS 上架與 StoreKit 2／Google Play Billing 串接說明：[mobile/docs/STORE_RELEASE_GUIDE.md](./mobile/docs/STORE_RELEASE_GUIDE.md)
