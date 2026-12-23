# 《又來了！我的志願》Google Play 上架設定與申請指南（v1.0 免費體驗版）

本指南提供 **從零註冊 Google Play Console 開發者帳號** 到 **提交審核上線** 的完整步驟與可直接貼上的欄位文案。

- **套件名稱（Application ID，上架後無法更改）**：`com.tomchen.whati`
- **開發者署名**：`Tom Chen`
- **官方聯繫／客服信箱**：`tom77777tw@gmail.com`
- **版本**：`1.0.0`（`versionCode 4`，免費完整體驗版，無廣告、無追蹤、無付費結帳）
- **支援系統**：Android 7.0 以上（`minSdk 24`、`targetSdk 36`）

---

## 一、申請 Google Play Console 開發者帳號（由你本人操作）

1. 前往 [Google Play Console 註冊頁面](https://play.google.com/console/signup)，以你的 Google 帳號登入。
2. 選擇帳號類型：
   - **個人帳號（建議個人開發者）**：一次性註冊費 **`US$ 25`**（信用卡付款）。需完成身分證／護照實名驗證、電話號碼驗證與地址驗證。
   - **機構／公司帳號（如有立案公司或單位）**：需額外提供 **D-U-N-S 編號**，優點是未來免除個人帳號的 12 人封閉測試門檻。
3. **重要門檻（新個人開發者必看）**：Google Play 規定新建的個人帳號必須先完成 **封閉測試（Closed Testing）**——至少 **12 位測試人員連續加入（Opt-in）14 天以上**——才可申請正式版（Production）發布權限。
   - 建議事先邀請 15–18 位親友、家長或老師（預留退訂緩衝），提供測試連結並請他們保持安裝與偶爾開啟。
   - 測試滿 14 天後填寫「申請正式版存取權」問卷，誠實說明蒐集到的回饋與調整內容即可核准。

---

## 二、產生正式簽章金鑰並建置 `.aab`（Release Bundle）

1. 在你自己的電腦終端機（需已安裝 Node 22 與 Java JDK 21）執行：
   ```bash
   ./mobile/scripts/generate-upload-keystore.sh
   ```
   - 依提示設定金鑰密碼（務必另存於密碼管理器備份；**遺失將無法直接更新 App**）。
   - 腳本會自動建立 `mobile/android/keystore.properties`（已列入 `.gitignore`，**切勿提交至 Git**）。
2. 執行正式打包：
   ```bash
   npm --prefix mobile run android:bundle
   ```
   - 產出檔案位於：`mobile/android/app/build/outputs/bundle/release/app-release.aab`
3. **或者改用 GitHub Actions 雲端打包**：
   - 於 GitHub Repo → **Settings → Secrets and variables → Actions** 新增 4 組 Secret：`ANDROID_KEYSTORE_BASE64`、`ANDROID_KEYSTORE_PASSWORD`、`ANDROID_KEY_ALIAS`、`ANDROID_KEY_PASSWORD`。
   - 到 **Actions → Release Mobile Builds (Android AAB & iOS Check) → Run workflow**，完成後即可下載 `whati-android-release-aab`。

---

## 三、建立應用程式與貼上商店資訊（繁體中文 `zh-TW`）

進入 Google Play Console → **建立應用程式**：
- **應用程式名稱**：`又來了！我的志願`（9／30 字）
- **預設語言**：中文（繁體）– `zh-TW`
- **應用程式或遊戲**：應用程式
- **免費或付費**：免費（v1.0 為免費體驗版）
- 勾選同意開發者計畫政策與美國出口法律聲明。

### 主要商店資訊（Main Store Listing）可直接貼上

| 欄位 | 建議內容 |
| --- | --- |
| **應用程式名稱**（≤30 字） | `又來了！我的志願` |
| **簡短說明**（≤80 字） | `132 種百工百業圖鑑、8 項白話能力自評與親子志願表，免登入無廣告，陪孩子探索未來！` |
| **應用程式類別** | 教育（Education） |
| **電子郵件地址** | `tom77777tw@gmail.com` |
| **網站** | `https://tom77777tw-dotcom.github.io/WhatI/` |
| **隱私權政策網址** | `https://tom77777tw-dotcom.github.io/WhatI/privacy.html` |
| **支援與聯絡網址** | `https://tom77777tw-dotcom.github.io/WhatI/support.html` |

**完整說明（Full Description，≤4000 字）**：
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

本 App 為教育探索工具，內容整理自台灣公開資料與國際研究（資料整理日期：2026 年 12 月），能力自評結果僅供探索與親師討論參考。
```

### 上傳視覺素材（已打包於 `WhatI-v1.0.0-store-assets.zip`）
- **應用程式圖示（512×512 PNG）**：`google-play/icon-512x512.png`
- **專題圖（Feature Graphic，1024×500 PNG）**：`google-play/feature-graphic-1024x500.png`
- **手機螢幕截圖（1080×1920 PNG，共 5 張）**：`google-play/phone/01_home.png` ～ `05_wishlist.png`

---

## 四、政策問卷標準答案（App Content）

1. **隱私權政策（Privacy Policy）**：`https://tom77777tw-dotcom.github.io/WhatI/privacy.html`
2. **應用程式存取權（App Access）**：選擇 **所有功能皆無限制使用（免登入）**。
3. **廣告（Ads）**：選擇 **否，我的應用程式不含廣告**。
4. **內容分級（Content Rating／IARC）**：
   - 類別選擇 **公用程式／教育／參考資料**。
   - 所有暴力、性內容、粗俗語言、賭博、毒品、使用者互動、位置分享與數位購買問題皆選 **否** → 預期取得 **普遍級（Everyone／PEGI 3）**。
5. **目標對象與內容（Target Audience and Content）**：
   - 勾選 **`9–12 歲`** 與 **`13–15 歲`**（若想同時覆蓋老師家長可一併勾選 `18 歲以上`）。
   - **是否專為兒童設計／會吸引兒童**：如勾選含 12 歲以下，須勾選同意 **Families Policy（家庭政策）**——確認本 App 無廣告、無資料蒐集、外部連結有家長確認鎖。
6. **資料安全性（Data Safety）**：
   - 你的應用程式是否會蒐集或分享任何必要的用戶資料？選擇 **否（No）**。
   - 資料是否會在傳輸途中加密？依實際情況選擇「不適用（無資料傳輸）」或「是（僅開啟外部 HTTPS 網站）」。
   - 是否提供資料刪除機制？說明使用者可於頁尾點擊「清除本機紀錄」或解除安裝 App 立即永久刪除本機資料。
7. **新聞／政府／金融／健康應用程式**：全部選 **否**。

---

## 五、未來 v1.1 開啟付費內購清單（Google Play Billing）

目前 v1.0 已隱藏結帳 UI（`BILLING_ENABLED = false`）。待 v1.0 上架核准並設定好 Google Play 商家付款帳戶（Merchant Account）後：
1. 在 Google Play Console 建立以下商品（SKU 已內建於 `mobile/app-src/whati-native.js`）：
   - `com.tomchen.whati.family.monthly`（訂閱／NT$ 90 每月）
   - `com.tomchen.whati.family.yearly`（訂閱／NT$ 690 每年）
   - `com.tomchen.whati.family.lifetime`（單次購買／NT$ 1,290）
   - `com.tomchen.whati.classroom.yearly`（訂閱／NT$ 1,490 每年）
2. 安裝 `@capgo/native-purchases` 並執行 `npm --prefix mobile run cap:sync`。
3. 將 `mobile/app-src/whati-native.js` 中的 `BILLING_ENABLED` 改為 `true`，更新版號為 `1.1.0` 並重新打包送審。
