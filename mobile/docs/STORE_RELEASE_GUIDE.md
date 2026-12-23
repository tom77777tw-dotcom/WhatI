# 《又來了！我的志願》iOS／Android 上架與發布總覽

本專案使用 **Capacitor 8（8.7.2）**，由 `mobile/scripts/sync-web.mjs` 將根目錄共用核心 `index.html` 與 App 專用程式碼 `mobile/app-src/`（`mobile-app.css`、`whati-native.js`、`profiles-wishlist.js`）組裝至 `mobile/www/`，將公開基本網頁版與行動 App 版乾淨分離：

- **線上網頁版（GitHub Pages）**：https://tom77777tw-dotcom.github.io/WhatI/
- **隱私權政策（HTTPS）**：https://tom77777tw-dotcom.github.io/WhatI/privacy.html
- **使用條款（HTTPS）**：https://tom77777tw-dotcom.github.io/WhatI/terms.html
- **支援與聯絡（HTTPS）**：https://tom77777tw-dotcom.github.io/WhatI/support.html
- **Android 版**：`mobile/android/`（套件 ID：`com.tomchen.whati`，`minSdk 24`，`targetSdk 36`，`versionCode 5`，`versionName "1.0.0"`）
- **iOS 版**：`mobile/ios/`（Bundle ID：`com.tomchen.whati`，`zh-Hant`，`MARKETING_VERSION 1.0.0`，`ITSAppUsesNonExemptEncryption = false`，已註冊 `PrivacyInfo.xcprivacy`）

---

## 一、雙平台上架操作手冊（直接照做即可）

- **Google Play（Android）完整申請與上架指南**：[GOOGLE_PLAY_SUBMISSION.md](./GOOGLE_PLAY_SUBMISSION.md)
- **Apple App Store（iOS）完整申請與上架指南**：[APPLE_APP_STORE_SUBMISSION.md](./APPLE_APP_STORE_SUBMISSION.md)

---

## 二、版本發行策略（v1.0 免費體驗版 → v1.1 內購版）

| 版本 | 計費狀態 | 功能範圍 | 說明 |
| --- | --- | --- | --- |
| **v1.0.0（目前）** | `BILLING_ENABLED = false`（完全免費、無結帳、無 PRO 標示、無沙盒按鈕） | 132 種職業、能力導航、AI 方向、40 位使用者檔案、6 個夢想職業、不限快照、4 種匯出格式、全外部連結家長確認鎖 | 降低初次送審難度，確保通過雙平台兒少與金流審核 |
| **v1.1+（預留）** | `BILLING_ENABLED = true`（StoreKit 2／Google Play Billing） | 免費探索版／家庭成長版（月・年・買斷）／班級教師版（年繳） | `WhatIBilling` 與 4 組 SKU（`com.tomchen.whati.*`）及 `WhatI.storekit` 皆已預留完成 |

### v1.1 預留商店產品代碼（SKU）
| 方案 | 建議售價 | 類型 | SKU |
| --- | --- | --- | --- |
| 家庭成長版（月繳） | NT$ 90／月 | 自動續訂 | `com.tomchen.whati.family.monthly` |
| 家庭成長版（年繳） | NT$ 690／年 | 自動續訂 | `com.tomchen.whati.family.yearly` |
| 家庭成長版（永久買斷） | NT$ 1,290 | 非消耗型 | `com.tomchen.whati.family.lifetime` |
| 班級教師版（年繳） | NT$ 1,490／年 | 自動續訂 | `com.tomchen.whati.classroom.yearly` |

---

## 三、常用腳本與自動化工作流程

| 項目 | 路徑／指令 | 用途 |
| --- | --- | --- |
| 同步與組裝 App 版 | `npm --prefix mobile run cap:sync` | 將根目錄核心與 `mobile/app-src/` 組裝至 Android／iOS 專案 |
| 產生 Android 正式金鑰 | `./mobile/scripts/generate-upload-keystore.sh` | 在本機產生 Upload Keystore 與 `keystore.properties`（已忽略不入 Git） |
| 建置 Android AAB | `npm --prefix mobile run android:bundle` | 產出 Google Play 上架用 `app-release.aab` |
| 產生雙平台上架圖檔 | `python3 mobile/scripts/generate-store-assets.py` | 產生 iPhone 6.7"／iPad 13"／Google Play 手機截圖、Feature Graphic 與圖示並打包 ZIP |
| GitHub Actions 預覽建置 | `.github/workflows/build-mobile.yml` | 手動觸發產出 Debug APK 與 iOS 模擬器編譯檢查 |
| GitHub Actions 正式打包 | `.github/workflows/release-mobile.yml` | 手動觸發產出（已簽章或未簽章）Release AAB 與 iOS Release 檢查 |
