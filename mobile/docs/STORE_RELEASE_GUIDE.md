# 《又來了！我的志願》iOS／Android 上架與商店內購串接指南

本專案使用 **Capacitor 8（8.7.2）**，由 `mobile/scripts/sync-web.mjs` 將根目錄的共用核心 `index.html` 與 App 專用程式碼 `mobile/app-src/`（`mobile-app.css`、`whati-native.js`、`profiles-wishlist.js`）組裝至 `mobile/www/`，將公開基本網頁版與進階行動 App 版乾淨分離：
- 網頁版（GitHub Pages）：https://tom77777tw-dotcom.github.io/WhatI/
- Android 版（`mobile/android/`，套件 ID：`com.tomchen.whati`，`minSdk 24`，`targetSdk 36`）
- iOS 版（`mobile/ios/`，Bundle ID：`com.tomchen.whati`，繁體中文 `zh-Hant`）

---

## 一、方案與商店內購 SKU 對照

| 方案 | 建議售價 | 類型 | 商店產品代碼（SKU） | 權益上限 |
| --- | --- | --- | --- | --- |
| 免費探索版 | NT$ 0 | 免費 | — | 1 位使用者、3 個夢想職業、1 份存檔、含浮水印預覽 |
| 家庭成長版（月繳） | NT$ 90／月 | 自動續訂 | `com.tomchen.whati.family.monthly` | 5 位孩子、6 個夢想職業、不限存檔、無浮水印 PNG／A4／JSON |
| 家庭成長版（年繳） | NT$ 690／年 | 自動續訂 | `com.tomchen.whati.family.yearly` | 同上（推薦方案，省約 36%） |
| 家庭成長版（永久買斷） | NT$ 1,290 | 非消耗型 | `com.tomchen.whati.family.lifetime` | 同上（一次付費、永久解鎖） |
| 班級教師版（年繳） | NT$ 1,490／年 | 自動續訂 | `com.tomchen.whati.classroom.yearly` | 40 位學生、班級標籤篩選、全班志願總表 CSV（UTF-8 BOM） |

> 內購流程已內建**家長確認鎖**（隨機兩位數加法驗證），符合 Apple App Store Kids Category 與 Google Play Families Policy 要求。

---

## 二、在 macOS／Xcode 建置與測試 iOS 版本

Linux 雲端環境無法執行 `xcodebuild`，但已產生完整 `mobile/ios/` 專案（含 `AppIcon` 1024×1024 無透明通道 RGB、`Splash`、`Info.plist`、`PrivacyInfo.xcprivacy` 與 `WhatI.storekit`）。請在 macOS 上執行：

```bash
cd mobile
npm install
npm run cap:sync
npx cap open ios
```

1. 在 Xcode 選取 **App** Target → **Signing & Capabilities**：
   - 選擇你的 Apple Developer Team。
   - 確認 Bundle Identifier 為 `com.tomchen.whati`。
   - 新增 **In-App Purchase** capability。
2. 本地測試內購：
   - **Product → Scheme → Edit Scheme → Run → Options → StoreKit Configuration** 選擇 `WhatI.storekit`。
3. 確認 `PrivacyInfo.xcprivacy` 已加入 Target Membership（已宣告無追蹤 `NSPrivacyTracking: false` 與 `UserDefaults CA92.1`）。
4. 歸檔並上傳 TestFlight／App Store Connect：**Product → Archive**。

---

## 三、Android 正式上架版（AAB）建置

```bash
cd mobile
npm run cap:sync
cd android
./gradlew bundleRelease
```

- 正式發布前請建立專屬 upload keystore 並設定於 `android/keystore.properties`（切勿提交至 Git）。
- 若要安裝預覽 APK 到 Android 手機測試，直接下載 Release 頁面提供的 `WhatI-v1.0.0-preview.apk` 並允許「安裝未知應用程式」即可。

---

## 四、串接正式金流（StoreKit 2／Google Play Billing）

`whati-native.js` 中的 `window.WhatIBilling` 已設計雙模式介面：
- 目前無商店外掛時，自動進入 **預覽版模擬結帳模式（`preview`）**，方便測試完整付費體驗。
- 正式上架前可擇一安裝：
  - **方案 A**：`@capgo/native-purchases`（直連 StoreKit 2 與 Google Play Billing）
  - **方案 B**：`@revenuecat/purchases-capacitor`（跨平台訂閱狀態驗證與恢復購買）
- 安裝並 `npx cap sync` 後，`window.WhatIBilling.getMode()` 會自動偵測 `Capacitor.Plugins.NativePurchases` 或 `Capacitor.Plugins.Purchases` 並切換至 `'store'` 正式交易模式。
- 建議搭配後端或 RevenueCat 收據驗證（Receipt Validation），防止本機竄改。

---

## 五、App Store Connect 與 Google Play Console 審核清單
- [ ] **兒童與家長政策**：已說明「本機離線保存、無廣告、無追蹤、無第三方登入」。
- [ ] **家長確認鎖**：所有購買與對外連結已加提醒／驗證。
- [ ] **外部網站導流**：104／1111／Jobooks 均顯示離站提醒，建議家長或老師陪同。
- [ ] **恢復購買按鈕**：方案頁已提供「恢復購買紀錄」入口（Apple 審核必備）。
- [ ] **資料隱私標籤**：宣告「不蒐集使用者資料（Data Not Collected）」。
