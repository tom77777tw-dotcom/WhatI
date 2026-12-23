/* WhatI Native Bridge & Billing Adapter (Capacitor 8 + Web graceful fallback) */
(function () {
  'use strict';

  function getCap() {
    return typeof window !== 'undefined' ? window.Capacitor || null : null;
  }

  function getPlugins() {
    const cap = getCap();
    return cap && cap.Plugins ? cap.Plugins : {};
  }

  function isNative() {
    const cap = getCap();
    if (!cap) return false;
    try {
      if (typeof cap.isNativePlatform === 'function') {
        return Boolean(cap.isNativePlatform());
      }
      if (typeof cap.getPlatform === 'function') {
        const p = cap.getPlatform();
        return p === 'android' || p === 'ios';
      }
    } catch (_) {}
    return false;
  }

  function getPlatform() {
    const cap = getCap();
    if (cap && typeof cap.getPlatform === 'function') {
      try {
        const p = cap.getPlatform();
        if (p === 'android' || p === 'ios') return p;
      } catch (_) {}
    }
    return 'web';
  }

  function notify(msg) {
    if (typeof window.showToast === 'function') {
      window.showToast(msg);
    }
  }

  function triggerWebDownload(blobOrUrl, filename, isBlob) {
    const a = document.createElement('a');
    let objUrl = '';
    if (isBlob) {
      objUrl = URL.createObjectURL(blobOrUrl);
      a.href = objUrl;
    } else {
      a.href = blobOrUrl;
    }
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    if (objUrl) {
      setTimeout(() => URL.revokeObjectURL(objUrl), 2500);
    }
  }

  function base64ToBlob(base64Only, mimeType) {
    const bin = atob(base64Only);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return new Blob([bytes], { type: mimeType });
  }

  let backInitialized = false;
  let lastBackTs = 0;

  function findOpenDialog() {
    const ids = ['appModal', 'confirmModal', 'leaveModal', 'modal'];
    for (const id of ids) {
      const el = document.getElementById(id);
      if (el && el.open) return el;
    }
    return null;
  }

  function init() {
    if (!isNative() || backInitialized) return;
    backInitialized = true;
    const plugins = getPlugins();

    try {
      if (plugins.StatusBar) {
        if (typeof plugins.StatusBar.setBackgroundColor === 'function') {
          plugins.StatusBar.setBackgroundColor({ color: '#285b37' }).catch(() => {});
        }
        if (typeof plugins.StatusBar.setStyle === 'function') {
          plugins.StatusBar.setStyle({ style: 'DARK' }).catch(() => {});
        }
      }
    } catch (_) {}

    try {
      if (plugins.SplashScreen && typeof plugins.SplashScreen.hide === 'function') {
        setTimeout(() => {
          plugins.SplashScreen.hide().catch(() => {});
        }, 250);
      }
    } catch (_) {}

    try {
      if (plugins.App && typeof plugins.App.addListener === 'function') {
        plugins.App.addListener('backButton', () => {
          const openDlg = findOpenDialog();
          if (openDlg) {
            openDlg.close();
            return;
          }
          const h = location.hash || '#/';
          if (h && h !== '#' && h !== '#/') {
            history.back();
            return;
          }
          const now = Date.now();
          if (now - lastBackTs < 2000) {
            if (typeof plugins.App.exitApp === 'function') {
              plugins.App.exitApp();
            }
          } else {
            lastBackTs = now;
            notify('再按一次返回鍵即可離開 App');
          }
        });
      }
    } catch (_) {}
  }

  async function openExternal(url) {
    const plugins = getPlugins();
    if (isNative() && plugins.Browser && typeof plugins.Browser.open === 'function') {
      try {
        await plugins.Browser.open({ url });
        return true;
      } catch (_) {}
    }
    try {
      window.open(url, '_blank', 'noopener,noreferrer');
      return true;
    } catch (_) {
      return false;
    }
  }

  async function shareOrDownloadBase64(filename, base64Data, mimeType, title, text) {
    const cleanB64 = String(base64Data || '').replace(/^data:[^;]+;base64,/, '');
    const plugins = getPlugins();
    if (isNative() && plugins.Filesystem && plugins.Share) {
      try {
        // Omit `encoding` so Capacitor writes raw binary decoded from base64.
        const written = await plugins.Filesystem.writeFile({
          path: filename,
          data: cleanB64,
          directory: 'CACHE',
        });
        await plugins.Share.share({
          title: title || filename,
          text: text || '',
          files: [written.uri],
          dialogTitle: title || '分享或儲存志願表',
        });
        return { ok: true, mode: 'native-share', uri: written.uri };
      } catch (err) {
        const msg = String((err && err.message) || err || '');
        if (/cancel/i.test(msg)) {
          return { ok: false, canceled: true };
        }
        notify('系統分享暫時無法開啟，請稍後再試');
        return { ok: false, error: msg };
      }
    }

    const blob = base64ToBlob(cleanB64, mimeType || 'image/png');
    triggerWebDownload(blob, filename, true);
    notify('已下載檔案：' + filename);
    return { ok: true, mode: 'web-download' };
  }

  async function shareOrDownloadText(filename, content, mimeType, title, text) {
    const plugins = getPlugins();
    if (isNative() && plugins.Filesystem && plugins.Share) {
      try {
        const written = await plugins.Filesystem.writeFile({
          path: filename,
          data: String(content || ''),
          directory: 'CACHE',
          encoding: 'utf8',
        });
        await plugins.Share.share({
          title: title || filename,
          text: text || '',
          files: [written.uri],
          dialogTitle: title || '分享或匯出檔案',
        });
        return { ok: true, mode: 'native-share', uri: written.uri };
      } catch (err) {
        const msg = String((err && err.message) || err || '');
        if (/cancel/i.test(msg)) {
          return { ok: false, canceled: true };
        }
        notify('系統分享暫時無法開啟，請稍後再試');
        return { ok: false, error: msg };
      }
    }

    const blob = new Blob([String(content || '')], {
      type: mimeType || 'text/plain;charset=utf-8',
    });
    triggerWebDownload(blob, filename, true);
    notify('已下載檔案：' + filename);
    return { ok: true, mode: 'web-download' };
  }

  async function shareTextLink(url, title, text) {
    const plugins = getPlugins();
    if (isNative() && plugins.Share && typeof plugins.Share.share === 'function') {
      try {
        await plugins.Share.share({
          title: title || '又來了！我的志願',
          text: text || '',
          url,
          dialogTitle: '分享連結',
        });
        return { ok: true, mode: 'native-share' };
      } catch (err) {
        const msg = String((err && err.message) || err || '');
        if (/cancel/i.test(msg)) return { ok: false, canceled: true };
      }
    }
    if (typeof window.copyText === 'function') {
      window.copyText(url, '已複製分享連結！');
      return { ok: true, mode: 'web-copy' };
    }
    return { ok: false };
  }

  /* ── Billing Catalog & Store Adapter ── */
  // Set to true in v1.1+ after installing @capgo/native-purchases and activating store SKUs.
  const BILLING_ENABLED = false;

  const PLANS = {
    v1_free: {
      id: 'v1_free',
      group: 'classroom',
      sku: null,
      name: 'v1.0 免費完整體驗版',
      shortName: '免費體驗版',
      priceLabel: 'NT$ 0',
      periodLabel: 'v1.0 免費開放',
      badge: 'v1.0 體驗版',
      maxProfiles: 40,
      maxDreamJobs: 6,
      maxSnapshots: Infinity,
      canExportClean: true,
      canExportReport: true,
      canBackupJson: true,
      canExportClassCsv: true,
    },
    free: {
      id: 'free',
      group: 'free',
      sku: null,
      name: '免費探索版',
      shortName: '免費版',
      priceLabel: 'NT$ 0',
      periodLabel: '永久免費',
      badge: '基本探索',
      maxProfiles: 1,
      maxDreamJobs: 3,
      maxSnapshots: 1,
      canExportClean: false,
      canExportReport: false,
      canBackupJson: false,
      canExportClassCsv: false,
    },
    family_monthly: {
      id: 'family_monthly',
      group: 'family',
      sku: 'com.tomchen.whati.family.monthly',
      name: '家庭成長版（月繳）',
      shortName: '家庭 Pro',
      priceLabel: 'NT$ 90',
      periodLabel: '每月',
      badge: '彈性月繳',
      maxProfiles: 5,
      maxDreamJobs: 6,
      maxSnapshots: Infinity,
      canExportClean: true,
      canExportReport: true,
      canBackupJson: true,
      canExportClassCsv: false,
    },
    family_yearly: {
      id: 'family_yearly',
      group: 'family',
      sku: 'com.tomchen.whati.family.yearly',
      name: '家庭成長版（年繳）',
      shortName: '家庭 Pro',
      priceLabel: 'NT$ 690',
      periodLabel: '每年（約 NT$ 58／月）',
      badge: '最推薦 · 省 36%',
      maxProfiles: 5,
      maxDreamJobs: 6,
      maxSnapshots: Infinity,
      canExportClean: true,
      canExportReport: true,
      canBackupJson: true,
      canExportClassCsv: false,
    },
    family_lifetime: {
      id: 'family_lifetime',
      group: 'family',
      sku: 'com.tomchen.whati.family.lifetime',
      name: '家庭成長版（永久買斷）',
      shortName: '家庭永久',
      priceLabel: 'NT$ 1,290',
      periodLabel: '一次付費，永久使用',
      badge: '親子長期紀錄',
      maxProfiles: 5,
      maxDreamJobs: 6,
      maxSnapshots: Infinity,
      canExportClean: true,
      canExportReport: true,
      canBackupJson: true,
      canExportClassCsv: false,
    },
    classroom_yearly: {
      id: 'classroom_yearly',
      group: 'classroom',
      sku: 'com.tomchen.whati.classroom.yearly',
      name: '班級教師版（年繳）',
      shortName: '教師版',
      priceLabel: 'NT$ 1,490',
      periodLabel: '每年（最多 40 位學生）',
      badge: '課堂與輔導室',
      maxProfiles: 40,
      maxDreamJobs: 6,
      maxSnapshots: Infinity,
      canExportClean: true,
      canExportReport: true,
      canBackupJson: true,
      canExportClassCsv: true,
    },
  };

  function getIapPlugin() {
    const plugins = getPlugins();
    return plugins.NativePurchases || plugins.Purchases || null;
  }

  function getMode() {
    return isNative() && getIapPlugin() ? 'store' : 'preview';
  }

  async function purchase(tierId) {
    const plan = PLANS[tierId];
    if (!plan || !plan.sku) {
      return { ok: false, error: '無效的方案代碼' };
    }
    const iap = getIapPlugin();
    if (getMode() === 'store' && iap) {
      try {
        if (typeof iap.purchaseProduct === 'function') {
          await iap.purchaseProduct({ productIdentifier: plan.sku });
          return { ok: true, mode: 'store', tier: tierId, sku: plan.sku };
        }
        if (typeof iap.purchaseStoreProduct === 'function') {
          await iap.purchaseStoreProduct({ product: { identifier: plan.sku } });
          return { ok: true, mode: 'store', tier: tierId, sku: plan.sku };
        }
      } catch (err) {
        return {
          ok: false,
          mode: 'store',
          error: String((err && err.message) || err || '購買未完成'),
        };
      }
    }
    // Preview Sandbox Mode: succeeds immediately without charging.
    return { ok: true, mode: 'preview', tier: tierId, sku: plan.sku };
  }

  async function restore() {
    const iap = getIapPlugin();
    if (getMode() === 'store' && iap && typeof iap.restorePurchases === 'function') {
      try {
        const res = await iap.restorePurchases();
        return { ok: true, mode: 'store', result: res };
      } catch (err) {
        return {
          ok: false,
          mode: 'store',
          error: String((err && err.message) || err || '恢復購買失敗'),
        };
      }
    }
    return { ok: true, mode: 'preview', restored: false };
  }

  window.WhatINative = {
    isNative,
    getPlatform,
    init,
    openExternal,
    shareOrDownloadBase64,
    shareOrDownloadText,
    shareTextLink,
  };

  window.WhatIBilling = {
    PLANS,
    isBillingEnabled: () => BILLING_ENABLED,
    getMode,
    purchase,
    restore,
  };
})();
