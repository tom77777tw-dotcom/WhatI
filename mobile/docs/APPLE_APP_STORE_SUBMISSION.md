# 《又來了！我的志願》Apple App Store 上架設定與申請指南（v1.0 免費體驗版）

本指南提供 **從零註冊 Apple Developer Program 帳號** 到 **App Store Connect 建立、Xcode Archive 上傳與送審** 的完整步驟與可直接貼上的欄位文案。

- **Bundle Identifier（上架後無法更改）**：`com.tomchen.whati`
- **SKU**：`WHATI2026`
- **開發者署名**：`Tom Chen`
- **官方聯繫／支援信箱**：`tom77777tw@gmail.com`
- **版本**：`1.0.0`（Build `1`，免費完整體驗版，無廣告、無追蹤、無內購結帳）
- **支援系統**：iOS 15.0 以上（iPhone 與 iPad 通用）

---

## 一、申請 Apple Developer Program 帳號（由你本人操作）

1. 準備一台 **Apple 裝置（iPhone／iPad／Mac）**，確認你的 Apple ID 已開啟 **雙重認證（2FA）**。
2. 前往 [Apple Developer 網站](https://developer.apple.com/programs/enroll/) 或下載 **Apple Developer App** 申請：
   - **個人帳號**：年費 **`US$ 99`（台灣約 NT$ 3,200／年）**，需上傳身分證或護照完成實名驗證。
   - 審核通常需要 **1–3 個工作天**；核准後即自動開通 **App Store Connect** 與 **TestFlight**。

---

## 二、在 App Store Connect 建立 App 記錄

1. 登入 [App Store Connect](https://appstoreconnect.apple.com/) → **我的 App → ＋ → 新增 App**。
2. 填入以下資訊：
   - **平台**：iOS
   - **名稱**：`又來了！我的志願`（若被提示重複，改用 `又來了！我的志願 - 職涯探索`）
   - **主要語言**：繁體中文（`zh-Hant`）
   - **套件 ID（Bundle ID）**：`com.tomchen.whati`（若尚未出現，先至 **Certificates, Identifiers & Profiles → Identifiers** 建立 App ID：`com.tomchen.whati`）
   - **SKU**：`WHATI2026`
   - **使用者存取權**：完整存取權

---

## 三、在 macOS／Xcode 打包與上傳 TestFlight／App Store

專案已預先完成以下合規設定：
- `Info.plist`：`zh-Hant` 在地化、`NSPhotoLibraryAddUsageDescription`、`ITSAppUsesNonExemptEncryption = false`（免出口合規卡關）
- `PrivacyInfo.xcprivacy`：已註冊於 `project.pbxproj` Resources（宣告 `NSPrivacyTracking = false` 與 `UserDefaults CA92.1`）
- `AppIcon`：1024×1024 RGB 無透明通道 PNG
- `MARKETING_VERSION = 1.0.0`、`CURRENT_PROJECT_VERSION = 1`

請在 **macOS（Xcode 16 以上）** 執行：
```bash
git clone https://github.com/tom77777tw-dotcom/WhatI.git
cd WhatI/mobile
npm install
npm run cap:sync
npx cap open ios
```
1. 在 Xcode 點選左側 **App** 專案 → **Targets → App → Signing & Capabilities**：
   - 選擇你的 **Apple Developer Team**（需先於 Xcode → Settings → Accounts 登入）。
   - 確認 **Bundle Identifier** 為 `com.tomchen.whati`。
   - 確認 **Version** 為 `1.0.0`、**Build** 為 `1`（後續每次重傳需遞增 Build）。
2. 上方裝置選取 **Any iOS Device (arm64)**。
3. 執行 **Product → Archive**。
4. Archive 完成後點選 **Distribute App → App Store Connect → Upload**，完成後約 10–30 分鐘即可於 App Store Connect 的 **TestFlight** 與 **建置版本（Build）** 選取送審。

---

## 四、直接貼上商店欄位資訊（繁體中文）

| 欄位 | 建議內容 |
| --- | --- |
| **名稱**（≤30 字） | `又來了！我的志願` |
| **副標題**（≤30 字） | `132種百工百業與親子志願表` |
| **類別（主要／次要）** | 教育（Education）／參考（Reference） |
| **兒少類別（選填）** | 若勾選「為兒童製作（Made for Kids）」，請選 **`9–11 歲`**（本 App 已符合 Guideline 1.3：無廣告、無追蹤、所有外部連結含家長確認鎖） |
| **技術支援網址（Support URL）** | `https://tom77777tw-dotcom.github.io/WhatI/support.html` |
| **行銷網址（選填）** | `https://tom77777tw-dotcom.github.io/WhatI/` |
| **隱私權政策網址（Privacy Policy URL）** | `https://tom77777tw-dotcom.github.io/WhatI/privacy.html` |
| **版權（Copyright）** | `2026 Tom Chen` |
| **定價（Pricing）** | 免費（NT$ 0） |

**宣傳文字（Promotional Text，≤170 字）**：
```text
免註冊、無廣告、完全本機離線保存！陪國小高年級至國中學生認識 132 種百工百業、8 項能力探索與 AI 時代新工作，免費體驗多使用者檔案與 PNG／A4 志願表匯出。
```

**關鍵字（Keywords，≤100 字元，以半形逗號分隔無空白）**：
```text
志願,職涯,職業,生涯探索,親子,國小,國中,教育,AI,未來工作,圖鑑,學習單,老師,輔導,適性
```

**描述（Description，≤4000 字）**：
```text
《又來了！我的志願｜What I Want to Be》是專為國小高年級至國中學生、家長與班級教師設計的職涯探索 App。

免註冊帳號、無廣告、無追蹤，所有資料只保存在你的裝置本機，安心陪孩子一步步認識 132 種常見工作與 AI 時代的新可能！

【五大核心探索功能】
• 夢想導航：從八大職涯世界出發 → 22 個領域 → 132 種職業，認識工作內容、常見學制路徑、法定證照與技能準備。
• 能力導航：8 項白話能力自評（附生活例子與 0–5 分行為錨點），搭配雷達圖與前三名建議領域，協助自我覺察與討論（非正式心理測驗）。
• 百工百業圖鑑：支援口語同義詞搜尋（輸入「醫生」自動找到「醫師」，輸入「老師」找到各類教師），附官方來源與薪資差異提醒。
• 未來 AI 工作方向：認識 16 個跨域未來工作方向與 OECD／歐盟四大 AI 素養，搭配 132 種職業的 AI 影響註解。
• 我的志願表與多使用者檔案（v1.0 免費開放完整體驗）：
  - 單台裝置可建立多位孩子或最多 40 位學生獨立檔案（附班級標籤篩選）
  - 排序 6 個夢想職業、記錄原因、這學期的行動小目標與家長／老師鼓勵
  - 不限份數儲存跨學期志願快照
  - 匯出高畫質無浮水印 PNG 志願探索卡（1240×1754）
  - 匯出 A4 可列印／PDF 報告、JSON 完整備份還原與班級 UTF-8 BOM CSV 總表

【隱私與兒少安全承諾】
• 不要求註冊登入，不上傳任何個人資料至雲端伺服器。
• 不含任何廣告 SDK 或第三方分析追蹤。
• 所有會離開 App 的外部網站與電子郵件連結，皆設有離站提醒與家長確認鎖（算術驗證）。
• 頁尾提供「清除本機紀錄」按鈕，非常適合共用平板與教室裝置使用。

使用條款：https://tom77777tw-dotcom.github.io/WhatI/terms.html
隱私權政策：https://tom77777tw-dotcom.github.io/WhatI/privacy.html
```

### 上傳視覺素材（已打包於 `WhatI-v1.0.0-store-assets.zip`）
- **iPhone 6.7" 螢幕截圖（1290×2796 RGB PNG，共 5 張）**：`ios/iphone-6.7/01_home.png` ～ `05_wishlist.png`
- **iPad 13" 螢幕截圖（2048×2732 RGB PNG，共 5 張）**：`ios/ipad-13/01_home.png` ～ `05_wishlist.png`

---

## 五、分級、隱私標籤與審核備註（App Review Notes）

1. **年齡分級（Age Rating）**：所有敏感內容題目皆選 **無（None）** → 預期取得 **`4+`**。
2. **App 隱私權（App Privacy）**：
   - 你或你的第三方合作夥伴是否會從這個 App 蒐集資料？選擇 **否，我們不會從這個 App 蒐集任何資料（Data Not Collected）**。
3. **出口合規（Export Compliance）**：`Info.plist` 已內建 `ITSAppUsesNonExemptEncryption = false`，不會重複跳出加密問卷。
4. **App 審查資訊（Contact）**：`Tom Chen`、`tom77777tw@gmail.com`、免勾選「需要登入」。
5. **審核備註（Notes — 可直接複製貼上，中英雙語）**：
```text
Thank you for reviewing "What I Want to Be (又來了！我的志願)" v1.0.0.
- No login or demo account is required. All core features work completely offline.
- Version 1.0.0 is released as a FREE edition with NO in-app purchases, NO subscriptions, NO ads, and NO tracking/analytics SDKs.
- All user data (nicknames, ability self-assessments, aspiration sheets, snapshots) are stored strictly on-device in localStorage and can be erased anytime via the footer "清除本機紀錄" button.
- Kids safety & Guideline 1.3 compliance: ALL external links (reference websites, legal links, and mailto links) are intercepted and protected by a randomized two-digit addition Parental Gate (家長確認鎖) before opening Safari/Mail.
- Traditional Chinese (zh-Hant) is the primary language designed for elementary/middle school students, parents, and teachers in Taiwan.
- Privacy Policy: https://tom77777tw-dotcom.github.io/WhatI/privacy.html
- Support: https://tom77777tw-dotcom.github.io/WhatI/support.html
```

---

## 六、未來 v1.1 開啟付費內購清單（StoreKit 2）

目前 v1.0 已隱藏結帳 UI（`BILLING_ENABLED = false`）。待 v1.0 通過上架後：
1. 在 App Store Connect → **商務（Business）** 簽署 **付費 App 協議（Paid Applications Agreement）**，並填寫 **銀行帳戶** 與 **美國稅務表 W-8BEN**。
2. 依 `mobile/ios/App/App/WhatI.storekit` 在 App Store Connect 建立 4 組產品代碼：
   - `com.tomchen.whati.family.monthly`（自動續訂／NT$ 90 每月）
   - `com.tomchen.whati.family.yearly`（自動續訂／NT$ 690 每年）
   - `com.tomchen.whati.family.lifetime`（非消耗型買斷／NT$ 1,290）
   - `com.tomchen.whati.classroom.yearly`（自動續訂／NT$ 1,490 每年）
3. 在 Xcode 新增 **In-App Purchase** Capability，安裝 `@capgo/native-purchases` 並執行 `npm --prefix mobile run cap:sync`。
4. 將 `mobile/app-src/whati-native.js` 中的 `BILLING_ENABLED` 改為 `true`，確認方案頁保留「恢復購買紀錄」按鈕並重新送審。
