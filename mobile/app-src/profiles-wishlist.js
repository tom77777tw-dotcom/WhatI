/* WhatI Multi-User Profiles, Aspiration Sheet (4 Export Formats) & Premium Plans */
(function () {
  'use strict';

  const WHATI_STORE_KEY = 'whati_v2_store';
  const DEFAULT_PROFILE_NAME = '大寶';
  const LEGACY_DEFAULT_NAME = '小小探險家';
  function normalizeDefaultName(raw, migrateLegacy) {
    const trimmed = String(raw || '').trim().slice(0, 20);
    if (!trimmed) return DEFAULT_PROFILE_NAME;
    if (migrateLegacy && trimmed === LEGACY_DEFAULT_NAME) return DEFAULT_PROFILE_NAME;
    return trimmed;
  }
  const AVATARS = ['🦊', '🐼', '🐰', '🦁', '🐱', '🐶', '🦉', '🦖', '🚀', '🎨', '⚽', '🎵'];
  const GRADES = [
    '國小三年級',
    '國小四年級',
    '國小五年級',
    '國小六年級',
    '國中一年級',
    '國中二年級',
    '國中三年級',
    '高中／高職',
    '家長／老師',
  ];

  let store = null;
  let selectedFamilyTier = 'family_yearly';
  let activeGroupFilter = '';
  let pickerQuery = '';
  let currentGateExpected = null;
  let currentGateCallback = null;

  function uid(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function formatDateShort(ts) {
    const d = ts ? new Date(ts) : new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}/${m}/${day}`;
  }

  function formatDateCompact(ts) {
    const d = ts ? new Date(ts) : new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}${m}${day}`;
  }

  function safeFilenamePart(str) {
    return String(str || 'explorer')
      .trim()
      .replace(/[\\/:*?"<>|\s]+/g, '_')
      .slice(0, 24) || 'explorer';
  }

  function baseDefaultState() {
    if (typeof window.defaultState === 'function') return window.defaultState();
    return {
      name: DEFAULT_PROFILE_NAME,
      avatar: '🧭',
      xp: 0,
      worlds: [],
      games: [],
      missions: {},
      notes: {},
      interest: { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 },
      pref: {},
      ai: [],
      abilities: null,
      abilityComplete: false,
      target: 0,
    };
  }

  function defaultWishlist(title) {
    return {
      title: title || '我的未來志願表',
      dreamJobs: [], // [{ id: number, reason: string }]
      aiRoles: [], // number[]
      childNote: '',
      actionPlan: '',
      parentNote: '',
      updatedAt: Date.now(),
    };
  }

  function createProfileObject({ name, grade, groupTag, avatar, legacyState }) {
    const st = legacyState ? { ...baseDefaultState(), ...legacyState } : baseDefaultState();
    const cleanName = normalizeDefaultName(name || st.name, false);
    const cleanAvatar = avatar || (AVATARS.includes(st.avatar) ? st.avatar : '🦊');
    st.name = cleanName;
    st.avatar = cleanAvatar;
    return {
      id: uid('p'),
      name: cleanName,
      grade: grade || '國小五年級',
      groupTag: String(groupTag || '').trim().slice(0, 20),
      avatar: cleanAvatar,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      state: st,
      wishlist: defaultWishlist(`${cleanName}的未來志願表`),
      snapshots: [],
    };
  }

  function readLegacyState() {
    try {
      const mode = localStorage.getItem('cqmode') || 'kid';
      const rawStr = localStorage.getItem('cq33') || localStorage.getItem('cq21' + mode);
      if (!rawStr) return null;
      const parsed = JSON.parse(rawStr);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch (_) {
      return null;
    }
  }

  function normalizeProfile(p) {
    if (!p || typeof p !== 'object') return null;
    const st = { ...baseDefaultState(), ...(p.state || {}) };
    const cleanName = normalizeDefaultName(p.name || st.name, true);
    st.name = cleanName;
    const wl = { ...defaultWishlist(), ...(p.wishlist || {}) };
    if (wl.title === `${LEGACY_DEFAULT_NAME}的未來志願表`) {
      wl.title = `${DEFAULT_PROFILE_NAME}的未來志願表`;
    }
    wl.dreamJobs = Array.isArray(wl.dreamJobs)
      ? wl.dreamJobs
          .filter((x) => x && typeof x.id === 'number' && x.id >= 0 && x.id < (typeof jobs3 !== 'undefined' ? jobs3.length : 132))
          .map((x) => ({ id: x.id, reason: String(x.reason || '').slice(0, 200) }))
      : [];
    wl.aiRoles = Array.isArray(wl.aiRoles)
      ? [...new Set(wl.aiRoles.map(Number).filter((id) => id >= 0 && id < (typeof futureRoles !== 'undefined' ? futureRoles.length : 16)))]
      : [];
    const snaps = Array.isArray(p.snapshots) ? p.snapshots.filter((x) => x && typeof x === 'object' && x.id) : [];
    return {
      id: String(p.id || uid('p')),
      name: cleanName,
      grade: String(p.grade || '國小五年級'),
      groupTag: String(p.groupTag || '').trim().slice(0, 20),
      avatar: String(p.avatar || '🦊'),
      createdAt: Number(p.createdAt) || Date.now(),
      updatedAt: Number(p.updatedAt) || Date.now(),
      state: st,
      wishlist: wl,
      snapshots: snaps,
    };
  }

  function makeFreshStore(legacyState) {
    const p = createProfileObject({
      name: normalizeDefaultName(legacyState && legacyState.name, true),
      grade: '國小五年級',
      groupTag: '',
      avatar: '🦊',
      legacyState: legacyState || null,
    });
    return {
      version: 2,
      activeProfileId: p.id,
      plan: {
        tier: 'free',
        mode: 'preview',
        updatedAt: null,
      },
      profiles: [p],
    };
  }

  function loadStore() {
    let loaded = null;
    try {
      const raw = localStorage.getItem(WHATI_STORE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.version === 2 && Array.isArray(parsed.profiles) && parsed.profiles.length > 0) {
          const profiles = parsed.profiles.map(normalizeProfile).filter(Boolean);
          if (profiles.length > 0) {
            const plans = window.WhatIBilling ? window.WhatIBilling.PLANS : {};
            const tier = parsed.plan && plans[parsed.plan.tier] ? parsed.plan.tier : 'free';
            const activeId = profiles.some((x) => x.id === parsed.activeProfileId)
              ? parsed.activeProfileId
              : profiles[0].id;
            loaded = {
              version: 2,
              activeProfileId: activeId,
              plan: {
                tier,
                mode: (parsed.plan && parsed.plan.mode) || 'preview',
                updatedAt: (parsed.plan && parsed.plan.updatedAt) || null,
              },
              profiles,
            };
          }
        }
      }
    } catch (_) {}

    if (loaded) {
      store = loaded;
    } else {
      // Lazy in-memory migration: NEVER write to localStorage during passive load().
      store = makeFreshStore(readLegacyState());
    }
    syncFromActiveProfile();
    return store;
  }

  function ensureStore() {
    if (!store) loadStore();
    return store;
  }

  function saveStore() {
    const st = ensureStore();
    syncToActiveProfile();
    try {
      localStorage.setItem(WHATI_STORE_KEY, JSON.stringify(st));
      const ap = getActiveProfile();
      if (ap && ap.state) {
        localStorage.setItem('cq33', JSON.stringify(ap.state));
      }
    } catch (_) {}
  }

  function getActiveProfile() {
    const st = ensureStore();
    return st.profiles.find((p) => p.id === st.activeProfileId) || st.profiles[0];
  }

  function syncFromActiveProfile() {
    const ap = getActiveProfile();
    if (!ap || typeof window === 'undefined') return;
    const copied = { ...baseDefaultState(), ...ap.state };
    copied.abilities = Array.isArray(ap.state.abilities) ? ap.state.abilities.slice() : null;
    if (typeof s !== 'undefined') {
      s = copied;
    }
    window.s = copied;
  }

  function syncToActiveProfile() {
    if (!store) return;
    const ap = store.profiles.find((p) => p.id === store.activeProfileId) || store.profiles[0];
    if (!ap) return;
    const curS = typeof s !== 'undefined' ? s : window.s;
    if (curS && typeof curS === 'object') {
      ap.state = {
        ...baseDefaultState(),
        ...curS,
        abilities: Array.isArray(curS.abilities) ? curS.abilities.slice() : null,
      };
      ap.state.name = ap.name;
      ap.state.avatar = ap.avatar;
      ap.updatedAt = Date.now();
    }
  }

  function getPlan() {
    const st = ensureStore();
    return st.plan || { tier: 'free', mode: 'preview', updatedAt: null };
  }

  function billingEnabled() {
    return Boolean(
      window.WhatIBilling &&
      typeof window.WhatIBilling.isBillingEnabled === 'function' &&
      window.WhatIBilling.isBillingEnabled()
    );
  }

  function getPlanDef(tierId) {
    const plans = (window.WhatIBilling && window.WhatIBilling.PLANS) || {};
    if (!billingEnabled() && plans.v1_free) {
      return plans.v1_free;
    }
    const id = tierId || getPlan().tier || 'free';
    return plans[id] || plans.free || {
      id: 'free',
      group: 'free',
      name: '免費探索版',
      shortName: '免費版',
      maxProfiles: 1,
      maxDreamJobs: 3,
      maxSnapshots: 1,
      canExportClean: false,
      canExportReport: false,
      canBackupJson: false,
      canExportClassCsv: false,
    };
  }

  function isPro() {
    return getPlanDef().group === 'family' || getPlanDef().group === 'classroom';
  }

  function isClassroom() {
    return getPlanDef().group === 'classroom';
  }

  function setPlan(tierId, mode) {
    const st = ensureStore();
    const def = getPlanDef(tierId);
    if (!def || def.id !== tierId) return { ok: false, error: '未知方案' };
    st.plan = {
      tier: tierId,
      mode: mode || (window.WhatIBilling ? window.WhatIBilling.getMode() : 'preview'),
      updatedAt: Date.now(),
    };
    saveStore();
    refreshChrome();
    return { ok: true, plan: st.plan };
  }

  function createProfile({ name, grade, groupTag, avatar }) {
    const st = ensureStore();
    const def = getPlanDef();
    if (st.profiles.length >= def.maxProfiles) {
      return {
        ok: false,
        reason: 'upgrade_required',
        limit: def.maxProfiles,
      };
    }
    const cleanName = String(name || '').trim();
    if (!cleanName) {
      return { ok: false, reason: 'invalid_name' };
    }
    const p = createProfileObject({
      name: cleanName,
      grade: grade || '國小五年級',
      groupTag: groupTag || '',
      avatar: avatar || AVATARS[st.profiles.length % AVATARS.length],
    });
    st.profiles.push(p);
    st.activeProfileId = p.id;
    syncFromActiveProfile();
    saveStore();
    refreshChrome();
    return { ok: true, profile: p };
  }

  function updateProfile(id, patch) {
    const st = ensureStore();
    const p = st.profiles.find((x) => x.id === id);
    if (!p) return { ok: false, reason: 'not_found' };
    if (patch.name !== undefined) {
      const n = String(patch.name).trim().slice(0, 20);
      if (!n) return { ok: false, reason: 'invalid_name' };
      p.name = n;
      p.state.name = n;
    }
    if (patch.grade !== undefined) p.grade = String(patch.grade);
    if (patch.groupTag !== undefined) p.groupTag = String(patch.groupTag).trim().slice(0, 20);
    if (patch.avatar !== undefined) {
      p.avatar = String(patch.avatar);
      p.state.avatar = p.avatar;
    }
    p.updatedAt = Date.now();
    if (p.id === st.activeProfileId) syncFromActiveProfile();
    saveStore();
    refreshChrome();
    return { ok: true, profile: p };
  }

  function switchProfile(id) {
    const st = ensureStore();
    const next = st.profiles.find((x) => x.id === id);
    if (!next) return { ok: false, reason: 'not_found' };
    syncToActiveProfile();
    st.activeProfileId = next.id;
    if (typeof sharedAbilities !== 'undefined') sharedAbilities = null;
    if (typeof selectedField !== 'undefined') selectedField = null;
    syncFromActiveProfile();
    saveStore();
    refreshChrome();
    return { ok: true, profile: next };
  }

  function deleteProfile(id) {
    const st = ensureStore();
    if (st.profiles.length <= 1) {
      return { ok: false, reason: 'last_profile' };
    }
    const idx = st.profiles.findIndex((x) => x.id === id);
    if (idx === -1) return { ok: false, reason: 'not_found' };
    st.profiles.splice(idx, 1);
    if (st.activeProfileId === id) {
      st.activeProfileId = st.profiles[0].id;
      syncFromActiveProfile();
    }
    saveStore();
    refreshChrome();
    return { ok: true };
  }

  function clearActiveProfileData() {
    const ap = getActiveProfile();
    if (!ap) return;
    ap.state = baseDefaultState();
    ap.state.name = ap.name;
    ap.state.avatar = ap.avatar;
    ap.wishlist = defaultWishlist(`${ap.name}的未來志願表`);
    ap.snapshots = [];
    ap.updatedAt = Date.now();
    syncFromActiveProfile();
    saveStore();
    refreshChrome();
  }

  function clearAllProfilesData() {
    const st = ensureStore();
    const keptPlan = { ...st.plan };
    const fresh = makeFreshStore(null);
    fresh.plan = keptPlan;
    store = fresh;
    try {
      const legacyKeys = typeof STORAGE_KEYS !== 'undefined' ? STORAGE_KEYS : ['cq33', 'cq21kid', 'cq21teen', 'cqmode'];
      legacyKeys.forEach((k) => localStorage.removeItem(k));
      localStorage.removeItem(WHATI_STORE_KEY);
      if (keptPlan.tier && keptPlan.tier !== 'free') {
        // Keep only paid plan entitlement after clearing all children's personal records.
        localStorage.setItem(WHATI_STORE_KEY, JSON.stringify(store));
      }
    } catch (_) {}
    syncFromActiveProfile();
    refreshChrome();
  }

  /* ── Shared Computation Helpers ── */
  function computeTopFields(abilitiesVec) {
    if (!Array.isArray(abilitiesVec) || abilitiesVec.length !== 8 || abilitiesVec.some((v) => +v <= 0)) {
      return [];
    }
    return categories
      .map((c, i) => ({
        i,
        name: c[0],
        desc: c[3],
        score: abilityMatch(profiles[i], abilitiesVec),
        req: profiles[i],
      }))
      .sort((a, b) => b.score - a.score);
  }

  function getNormalizedAbilities(profileOrSnap) {
    const ab = profileOrSnap && profileOrSnap.state ? profileOrSnap.state.abilities : profileOrSnap ? profileOrSnap.abilities : null;
    if (Array.isArray(ab) && ab.length === 8) return ab.map((v) => Number(v) || 0);
    return Array(8).fill(0);
  }

  /* ── Wishlist Operations ── */
  function hasDreamJob(jobId) {
    const ap = getActiveProfile();
    return Boolean(ap && ap.wishlist.dreamJobs.some((x) => x.id === +jobId));
  }

  function hasAiRole(roleId) {
    const ap = getActiveProfile();
    return Boolean(ap && ap.wishlist.aiRoles.includes(+roleId));
  }

  function toggleDreamJob(jobId) {
    const id = +jobId;
    const j = jobs3.find((x) => x.id === id);
    if (!j) return { ok: false, reason: 'not_found' };
    const ap = getActiveProfile();
    const def = getPlanDef();
    const existingIdx = ap.wishlist.dreamJobs.findIndex((x) => x.id === id);
    if (existingIdx !== -1) {
      ap.wishlist.dreamJobs.splice(existingIdx, 1);
      ap.wishlist.updatedAt = Date.now();
      saveStore();
      refreshChrome();
      if (typeof showToast === 'function') showToast(`已從志願表移除「${j.name}」`);
      syncVisibleWishButtons();
      return { ok: true, added: false };
    }
    if (ap.wishlist.dreamJobs.length >= def.maxDreamJobs) {
      openUpgradePrompt(
        `目前的「${def.name}」每張志願表最多可加入 ${def.maxDreamJobs} 個夢想職業。升級為「家庭成長版」或「班級教師版」即可擴充至 6 個並解鎖無浮水印匯出！`
      );
      return { ok: false, reason: 'upgrade_required', limit: def.maxDreamJobs };
    }
    ap.wishlist.dreamJobs.push({ id, reason: '' });
    ap.wishlist.updatedAt = Date.now();
    saveStore();
    refreshChrome();
    if (typeof showToast === 'function') showToast(`已加入「${j.name}」到${ap.name}的志願表！`);
    syncVisibleWishButtons();
    return { ok: true, added: true };
  }

  function moveDreamJob(jobId, dir) {
    const ap = getActiveProfile();
    const idx = ap.wishlist.dreamJobs.findIndex((x) => x.id === +jobId);
    if (idx === -1) return;
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= ap.wishlist.dreamJobs.length) return;
    const tmp = ap.wishlist.dreamJobs[idx];
    ap.wishlist.dreamJobs[idx] = ap.wishlist.dreamJobs[nextIdx];
    ap.wishlist.dreamJobs[nextIdx] = tmp;
    ap.wishlist.updatedAt = Date.now();
    saveStore();
    renderWishlistPage();
  }

  function updateDreamReason(jobId, reason) {
    const ap = getActiveProfile();
    const item = ap.wishlist.dreamJobs.find((x) => x.id === +jobId);
    if (!item) return;
    item.reason = String(reason || '').slice(0, 200);
    ap.wishlist.updatedAt = Date.now();
    saveStore();
  }

  function toggleAiRole(roleId) {
    const id = +roleId;
    const role = futureRoles[id];
    if (!role) return { ok: false };
    const ap = getActiveProfile();
    const idx = ap.wishlist.aiRoles.indexOf(id);
    if (idx !== -1) {
      ap.wishlist.aiRoles.splice(idx, 1);
      ap.wishlist.updatedAt = Date.now();
      saveStore();
      if (typeof showToast === 'function') showToast(`已移除未來方向「${role[1]}」`);
      syncVisibleWishButtons();
      return { ok: true, added: false };
    }
    ap.wishlist.aiRoles.push(id);
    ap.wishlist.updatedAt = Date.now();
    saveStore();
    if (typeof showToast === 'function') showToast(`已收藏未來方向「${role[1]}」至志願表`);
    syncVisibleWishButtons();
    return { ok: true, added: true };
  }

  function updateWishlistField(key, val) {
    const allowed = ['title', 'childNote', 'actionPlan', 'parentNote'];
    if (!allowed.includes(key)) return;
    const ap = getActiveProfile();
    ap.wishlist[key] = String(val || '').slice(0, key === 'title' ? 40 : 600);
    ap.wishlist.updatedAt = Date.now();
    saveStore();
  }

  function buildSnapshotFromProfile(ap) {
    const ab = getNormalizedAbilities(ap);
    const rankedFields = computeTopFields(ab);
    return {
      id: uid('snap'),
      createdAt: Date.now(),
      title: ap.wishlist.title || `${ap.name}的未來志願表`,
      profileName: ap.name,
      grade: ap.grade,
      groupTag: ap.groupTag,
      avatar: ap.avatar,
      abilities: ab,
      topFields: rankedFields.slice(0, 3).map((f) => ({ i: f.i, name: f.name, score: f.score })),
      dreamJobs: ap.wishlist.dreamJobs.map((x) => ({ id: x.id, reason: x.reason })),
      aiRoles: ap.wishlist.aiRoles.slice(),
      childNote: ap.wishlist.childNote || '',
      actionPlan: ap.wishlist.actionPlan || '',
      parentNote: ap.wishlist.parentNote || '',
    };
  }

  function saveSnapshot(overwriteConfirmed) {
    const ap = getActiveProfile();
    const def = getPlanDef();
    if (ap.wishlist.dreamJobs.length === 0 && !getNormalizedAbilities(ap).some((v) => v > 0)) {
      if (typeof showToast === 'function') showToast('請先加入至少 1 個夢想職業，或完成能力自評後再儲存喔！');
      return { ok: false, reason: 'empty' };
    }
    if (ap.snapshots.length >= def.maxSnapshots) {
      if (def.maxSnapshots === 1 && !overwriteConfirmed) {
        const cm = $('confirmModal');
        if (cm) {
          cm.innerHTML = `<h2 style="margin-top:0">覆蓋目前的志願表存檔？</h2>
            <p>「${esc(def.name)}」可保存 1 份歷史志願表。你可以選擇覆蓋原本那份存檔，或升級「家庭成長版」保存不限份數的成長歷程！</p>
            <div class="toolbar" style="justify-content:flex-end;margin-top:16px">
              <button type="button" class="secondary" onclick="document.getElementById('confirmModal').close()">取消</button>
              <button type="button" class="secondary" onclick="document.getElementById('confirmModal').close();navigate('#/plans')">查看進階方案</button>
              <button type="button" onclick="document.getElementById('confirmModal').close();WhatIWishlist.saveSnapshot(true)">覆蓋舊存檔</button>
            </div>`;
          cm.showModal();
          return { ok: false, reason: 'confirm_overwrite' };
        }
        return { ok: false, reason: 'upgrade_required', limit: def.maxSnapshots };
      }
      if (def.maxSnapshots === 1 && overwriteConfirmed) {
        ap.snapshots = [buildSnapshotFromProfile(ap)];
        saveStore();
        if (typeof showToast === 'function') showToast('已更新志願表存檔！');
        if (page === '我的志願表') renderWishlistPage();
        return { ok: true, overwritten: true, snapshot: ap.snapshots[0] };
      }
      openUpgradePrompt(`目前方案最多可保存 ${def.maxSnapshots} 份志願表存檔，升級即可保存不限份數的歷史紀錄！`);
      return { ok: false, reason: 'upgrade_required', limit: def.maxSnapshots };
    }

    const snap = buildSnapshotFromProfile(ap);
    ap.snapshots.unshift(snap);
    saveStore();
    if (typeof showToast === 'function') showToast(`已儲存「${snap.title}」（${formatDateShort(snap.createdAt)}）`);
    if (page === '我的志願表') renderWishlistPage();
    return { ok: true, snapshot: snap };
  }

  function loadSnapshotIntoEditor(snapId) {
    const ap = getActiveProfile();
    const snap = ap.snapshots.find((x) => x.id === snapId);
    if (!snap) return;
    ap.wishlist = {
      title: snap.title,
      dreamJobs: (snap.dreamJobs || []).map((x) => ({ id: x.id, reason: x.reason || '' })),
      aiRoles: (snap.aiRoles || []).slice(),
      childNote: snap.childNote || '',
      actionPlan: snap.actionPlan || '',
      parentNote: snap.parentNote || '',
      updatedAt: Date.now(),
    };
    if (Array.isArray(snap.abilities) && snap.abilities.some((v) => v > 0)) {
      ap.state.abilities = snap.abilities.slice();
      ap.state.abilityComplete = snap.abilities.every((v) => v > 0);
      syncFromActiveProfile();
    }
    saveStore();
    refreshChrome();
    renderWishlistPage();
    if (typeof showToast === 'function') showToast('已載入該份歷史志願表到編輯區');
  }

  function deleteSnapshot(snapId) {
    const ap = getActiveProfile();
    ap.snapshots = ap.snapshots.filter((x) => x.id !== snapId);
    saveStore();
    renderWishlistPage();
    if (typeof showToast === 'function') showToast('已刪除該份存檔');
  }

  function getExportTarget(snapId) {
    const ap = getActiveProfile();
    if (snapId) {
      const snap = ap.snapshots.find((x) => x.id === snapId);
      if (snap) return { profile: ap, data: snap };
    }
    return { profile: ap, data: buildSnapshotFromProfile(ap) };
  }

  /* ── Canvas CJK Wrapping & PNG Export ── */
  function wrapCanvasText(ctx, text, maxWidth, maxLines) {
    const raw = String(text || '').replace(/\r/g, '');
    if (!raw.trim()) return [];
    const lines = [];
    const paras = raw.split('\n');
    for (const para of paras) {
      if (!para) {
        if (lines.length < maxLines) lines.push('');
        continue;
      }
      let cur = '';
      for (const ch of para) {
        const test = cur + ch;
        if (ctx.measureText(test).width > maxWidth && cur) {
          lines.push(cur);
          cur = ch;
          if (lines.length >= maxLines) {
            lines[maxLines - 1] = lines[maxLines - 1].slice(0, -1) + '…';
            return lines;
          }
        } else {
          cur = test;
        }
      }
      if (cur) {
        lines.push(cur);
        if (lines.length >= maxLines) return lines;
      }
    }
    return lines;
  }

  function drawRoundRect(ctx, x, y, w, h, r, fill, stroke, lineWidth) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth || 2;
      ctx.stroke();
    }
  }

  function drawCanvasRadar(ctx, cx, cy, maxR, vals) {
    const n = 8;
    const angleFor = (i) => -Math.PI / 2 + (i * Math.PI * 2) / n;
    for (let lv = 1; lv <= 5; lv++) {
      const r = (maxR * lv) / 5;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const a = angleFor(i);
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.strokeStyle = lv === 5 ? '#9ab688' : '#d5e2c1';
      ctx.lineWidth = lv === 5 ? 2 : 1.3;
      ctx.stroke();
    }
    for (let i = 0; i < n; i++) {
      const a = angleFor(i);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * maxR, cy + Math.sin(a) * maxR);
      ctx.strokeStyle = '#d5e2c1';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    // User filled polygon
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const a = angleFor(i);
      const r = (maxR * Math.max(0, Math.min(5, vals[i] || 0))) / 5;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(75, 145, 72, 0.34)';
    ctx.fill();
    ctx.strokeStyle = '#2e6f3b';
    ctx.lineWidth = 3.2;
    ctx.stroke();

    // Axis labels
    ctx.fillStyle = '#263c29';
    ctx.font = 'bold 20px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const labelNames = typeof axes !== 'undefined' ? axes : ['動手', '分析', '創意', '溝通', '領導', '數字', '科技', '責任'];
    for (let i = 0; i < n; i++) {
      const a = angleFor(i);
      const lx = cx + Math.cos(a) * (maxR + 36);
      const ly = cy + Math.sin(a) * (maxR + 28);
      ctx.fillText(`${labelNames[i]}(${vals[i] || 0})`, lx, ly);
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  function loadLogoImage() {
    return new Promise((resolve) => {
      try {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = './logo-icon.png';
      } catch (_) {
        resolve(null);
      }
    });
  }

  async function generateWishlistPngDataUrl(profile, snapshotData, opts) {
    const W = 1240;
    const H = 1754;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    const fontFamily = '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", system-ui, sans-serif';
    const watermark = Boolean(opts && opts.watermark);

    // Background
    ctx.fillStyle = '#fff9e7';
    ctx.fillRect(0, 0, W, H);

    // Header Banner
    ctx.fillStyle = '#285b37';
    ctx.fillRect(0, 0, W, 162);
    ctx.fillStyle = '#f3ce55';
    ctx.fillRect(0, 162, W, 10);

    const logo = await loadLogoImage();
    if (logo) {
      drawRoundRect(ctx, 58, 34, 94, 94, 20, '#ffffff', '#fff0b5', 3);
      ctx.save();
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(62, 38, 86, 86, 16) : ctx.rect(62, 38, 86, 86);
      ctx.clip();
      ctx.drawImage(logo, 62, 38, 86, 86);
      ctx.restore();
    }

    const titleX = logo ? 174 : 62;
    ctx.fillStyle = '#fffdf4';
    ctx.font = `bold 44px ${fontFamily}`;
    ctx.fillText('又來了！我的志願', titleX, 82);
    ctx.fillStyle = '#fff0b5';
    ctx.font = `600 24px ${fontFamily}`;
    ctx.fillText('我的未來志願探索卡 · What I Want to Be', titleX, 122);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff0b5';
    ctx.font = `600 22px ${fontFamily}`;
    ctx.fillText(`紀錄日期：${formatDateShort(snapshotData.createdAt)}`, W - 62, 82);
    ctx.fillStyle = '#d9ecd0';
    ctx.font = `500 20px ${fontFamily}`;
    ctx.fillText('資料版本：2026 年 12 月', W - 62, 120);
    ctx.textAlign = 'left';

    // Child Profile Card
    drawRoundRect(ctx, 56, 198, W - 112, 126, 22, '#ffffff', '#d4e2bc', 2.5);
    ctx.font = `58px ${fontFamily}`;
    ctx.fillText(snapshotData.avatar || profile.avatar || '🦊', 86, 278);
    ctx.fillStyle = '#224c2e';
    ctx.font = `bold 38px ${fontFamily}`;
    ctx.fillText(snapshotData.title || `${profile.name}的未來志願表`, 176, 254);
    ctx.fillStyle = '#536b49';
    ctx.font = `600 24px ${fontFamily}`;
    const tagTxt = snapshotData.groupTag ? ` · ${snapshotData.groupTag}` : '';
    ctx.fillText(`探索者：${snapshotData.profileName || profile.name}｜${snapshotData.grade || profile.grade}${tagTxt}`, 176, 298);

    // Middle Row: Radar (Left) + Top 3 Fields (Right)
    drawRoundRect(ctx, 56, 350, 560, 442, 22, '#ffffff', '#d4e2bc', 2.5);
    ctx.fillStyle = '#285b37';
    ctx.font = `bold 26px ${fontFamily}`;
    ctx.fillText('八項能力自評雷達圖', 84, 396);
    drawCanvasRadar(ctx, 336, 594, 134, snapshotData.abilities || Array(8).fill(0));

    drawRoundRect(ctx, 642, 350, W - 698, 442, 22, '#ffffff', '#d4e2bc', 2.5);
    ctx.fillStyle = '#285b37';
    ctx.font = `bold 26px ${fontFamily}`;
    ctx.fillText('前三名契合探索領域', 670, 396);

    const topFields = snapshotData.topFields || [];
    if (topFields.length === 0) {
      ctx.fillStyle = '#6c7c63';
      ctx.font = `22px ${fontFamily}`;
      const empLines = wrapCanvasText(ctx, '尚未完成 8 項能力自評。回到「能力導航」拉動滑桿，就能顯示屬於你的三大契合領域喔！', 468, 4);
      empLines.forEach((ln, idx) => ctx.fillText(ln, 670, 466 + idx * 36));
    } else {
      topFields.slice(0, 3).forEach((f, idx) => {
        const y0 = 426 + idx * 116;
        drawRoundRect(ctx, 670, y0, 486, 98, 16, idx === 0 ? '#fff6d1' : '#f4f9eb', idx === 0 ? '#e3c053' : '#cfe0b4', 2);
        ctx.fillStyle = idx === 0 ? '#6e4c04' : '#285b37';
        ctx.font = `bold 24px ${fontFamily}`;
        ctx.fillText(`第 ${idx + 1} 名｜${f.name}`, 692, y0 + 38);
        ctx.textAlign = 'right';
        ctx.fillText(`${f.score}／100`, 1134, y0 + 38);
        ctx.textAlign = 'left';
        drawRoundRect(ctx, 692, y0 + 56, 442, 18, 9, '#e7eed7');
        drawRoundRect(ctx, 692, y0 + 56, Math.max(18, (442 * f.score) / 100), 18, 9, idx === 0 ? '#d9a51b' : '#5e9c49');
      });
    }

    // Ranked Dream Jobs Card
    const djHeight = 456;
    drawRoundRect(ctx, 56, 818, W - 112, djHeight, 22, '#ffffff', '#d4e2bc', 2.5);
    ctx.fillStyle = '#285b37';
    ctx.font = `bold 28px ${fontFamily}`;
    ctx.fillText('我想嘗試的夢想職業清單', 84, 866);
    const dreamJobs = snapshotData.dreamJobs || [];
    if (dreamJobs.length === 0) {
      ctx.fillStyle = '#6c7c63';
      ctx.font = `24px ${fontFamily}`;
      ctx.fillText('目前尚未加入夢想職業，可以到「職業圖鑑」或「志願表」挑選加入！', 84, 926);
    } else {
      const colCount = dreamJobs.length > 3 ? 2 : 1;
      const boxW = colCount === 2 ? 524 : W - 168;
      dreamJobs.slice(0, 6).forEach((entry, idx) => {
        const j = jobs3.find((x) => x.id === entry.id);
        if (!j) return;
        const col = colCount === 2 ? idx % 2 : 0;
        const row = colCount === 2 ? Math.floor(idx / 2) : idx;
        const x0 = 84 + col * (boxW + 24);
        const y0 = 890 + row * 120;
        drawRoundRect(ctx, x0, y0, boxW, 108, 16, '#f9fcf3', '#d4e3bb', 1.8);
        drawRoundRect(ctx, x0 + 14, y0 + 14, 38, 38, 19, '#285b37');
        ctx.fillStyle = '#fffdf4';
        ctx.font = `bold 21px ${fontFamily}`;
        ctx.textAlign = 'center';
        ctx.fillText(String(idx + 1), x0 + 33, y0 + 40);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#224c2e';
        ctx.font = `bold 24px ${fontFamily}`;
        ctx.fillText(`${j.name}（${j.field}）`, x0 + 64, y0 + 41);
        ctx.fillStyle = '#4f6645';
        ctx.font = `19px ${fontFamily}`;
        const subTxt = entry.reason
          ? `我想做因為：${entry.reason}`
          : `工作亮點：${j.task}｜技能：${j.skill}`;
        const wrapped = wrapCanvasText(ctx, subTxt, boxW - 36, 2);
        wrapped.forEach((ln, li) => ctx.fillText(ln, x0 + 18, y0 + 70 + li * 25));
      });
    }

    // AI Roles Strip
    drawRoundRect(ctx, 56, 1296, W - 112, 96, 18, '#f1f8e7', '#bfd7a1', 2);
    ctx.fillStyle = '#285b37';
    ctx.font = `bold 23px ${fontFamily}`;
    const aiNames = (snapshotData.aiRoles || [])
      .map((rid) => (futureRoles[rid] ? futureRoles[rid][1] : ''))
      .filter(Boolean);
    ctx.fillText('關注的未來 AI 方向：', 84, 1340);
    ctx.fillStyle = '#335334';
    ctx.font = `22px ${fontFamily}`;
    const aiLine = aiNames.length ? aiNames.join('、') : '尚未收藏（可到「未來 AI 工作方向」探索並收藏）';
    const aiWrapped = wrapCanvasText(ctx, aiLine, W - 380, 2);
    aiWrapped.forEach((ln, li) => ctx.fillText(ln, 316, 1338 + li * 28));

    // Notes row: Child Note, Action Plan, Parent Encouragement
    const noteSpecs = [
      { title: '給未來的自己', body: snapshotData.childNote || '保持好奇心，勇於嘗試不同的學習與活動！', x: 56, w: 358, bg: '#ffffff' },
      { title: '這學期的行動小目標', body: snapshotData.actionPlan || '找一位喜歡的工作者聊聊，或嘗試一個相關社團。', x: 440, w: 360, bg: '#ffffff' },
      { title: '家長／老師的鼓勵', body: snapshotData.parentNote || '探索不是定型，每一步嘗試都值得肯定！', x: 826, w: 358, bg: '#fff9e0' },
    ];
    noteSpecs.forEach((ns) => {
      drawRoundRect(ctx, ns.x, 1416, ns.w, 224, 18, ns.bg, '#d6e1bf', 2);
      ctx.fillStyle = '#285b37';
      ctx.font = `bold 23px ${fontFamily}`;
      ctx.fillText(ns.title, ns.x + 22, 1456);
      ctx.fillStyle = '#334a31';
      ctx.font = `20px ${fontFamily}`;
      const lines = wrapCanvasText(ctx, ns.body, ns.w - 44, 5);
      lines.forEach((ln, li) => ctx.fillText(ln, ns.x + 22, 1492 + li * 30));
    });

    // Footer disclaimer
    ctx.fillStyle = '#5a704f';
    ctx.font = `18px ${fontFamily}`;
    ctx.textAlign = 'center';
    ctx.fillText('提醒：本志願表僅供青少年職涯探索與親子／課堂討論，非正式心理測驗或適性診斷。', W / 2, 1686);
    ctx.fillText('又來了！我的志願 · What I Want to Be｜資料整理日期：2026 年 12 月', W / 2, 1718);
    ctx.textAlign = 'left';

    // Optional Free Preview Watermark
    if (watermark) {
      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.rotate(-0.48);
      ctx.fillStyle = 'rgba(130, 96, 16, 0.13)';
      ctx.font = `bold 64px ${fontFamily}`;
      ctx.textAlign = 'center';
      ctx.fillText('免費版預覽 · 升級可匯出無浮水印高畫質圖卡', 0, -240);
      ctx.fillText('又來了！我的志願 PREVIEW', 0, 40);
      ctx.fillText('免費版預覽 · 升級可匯出無浮水印高畫質圖卡', 0, 320);
      ctx.restore();
    }

    return canvas.toDataURL('image/png');
  }

  async function previewWishlistPng(snapId) {
    const { profile, data } = getExportTarget(snapId);
    const unlocked = getPlanDef().canExportClean;
    const url = await generateWishlistPngDataUrl(profile, data, { watermark: !unlocked });
    const dlg = $('appModal');
    if (!dlg) return;
    const actionBtn = unlocked
      ? `<button type="button" onclick="WhatIWishlist.exportWishlistPng('${esc(snapId || '')}')">📥 匯出／分享無浮水印 PNG</button>`
      : `<button type="button" onclick="document.getElementById('appModal').close();navigate('#/plans')">✨ 升級解鎖無浮水印匯出</button>`;
    dlg.innerHTML = `<div class="modal-top">
        <button type="button" class="secondary" onclick="document.getElementById('appModal').close()">關閉 ×</button>
        <span class="tag">${unlocked ? '高畫質無浮水印' : '免費版預覽含浮水印'}</span>
      </div>
      <h2 style="margin-top:4px">${esc(data.title || '未來志願探索卡')}</h2>
      <img class="png-preview-img" src="${url}" alt="未來志願探索卡預覽">
      <div class="toolbar" style="justify-content:center;margin-top:12px">${actionBtn}</div>`;
    if (!dlg.open) dlg.showModal();
  }

  async function exportWishlistPng(snapId) {
    if (!getPlanDef().canExportClean) {
      openUpgradePrompt('高畫質無浮水印志願卡 PNG 匯出為「家庭成長版」與「班級教師版」功能。');
      return { ok: false, reason: 'upgrade_required' };
    }
    const { profile, data } = getExportTarget(snapId);
    const dataUrl = await generateWishlistPngDataUrl(profile, data, { watermark: false });
    const filename = `whati-wishlist-${safeFilenamePart(data.profileName || profile.name)}-${formatDateCompact(data.createdAt)}.png`;
    return window.WhatINative.shareOrDownloadBase64(
      filename,
      dataUrl,
      'image/png',
      data.title || '未來志願探索卡',
      `${data.profileName || profile.name}的未來志願探索卡（又來了！我的志願）`
    );
  }

  /* ── A4 Printable HTML / PDF Report Export ── */
  function buildPrintableReportHtml(profile, snapshotData) {
    const ab = snapshotData.abilities || Array(8).fill(0);
    const topFields = snapshotData.topFields || [];
    const dreamJobs = snapshotData.dreamJobs || [];
    const aiNames = (snapshotData.aiRoles || [])
      .map((rid) => (futureRoles[rid] ? `${futureRoles[rid][1]}（${bigFields[futureRoles[rid][0]].n}）` : ''))
      .filter(Boolean);
    const radarSvg = typeof radar === 'function' ? radar(ab) : '';

    const jobRows = dreamJobs.length
      ? dreamJobs
          .map((entry, idx) => {
            const j = jobs3.find((x) => x.id === entry.id);
            if (!j) return '';
            const eduTxt = typeof education === 'function' ? education(j) : '';
            const licTxt = typeof licenseStatus === 'function' ? licenseStatus(j) : '';
            return `<section class="job-block">
              <h3>#${idx + 1} ${esc(j.name)} <span class="badge">${esc(j.field)}</span></h3>
              <p><b>工作內容：</b>${esc(j.task)}｜<b>關鍵技能：</b>${esc(j.skill)}</p>
              ${entry.reason ? `<p><b>我為什麼想嘗試：</b>${esc(entry.reason)}</p>` : ''}
              <p><b>常見學制路徑：</b>${eduTxt}</p>
              <p><b>證照與法定資格：</b>${licTxt}</p>
            </section>`;
          })
          .join('')
      : '<p>目前尚未加入夢想職業。</p>';

    const fieldRows = topFields.length
      ? topFields
          .map(
            (f, idx) => `<div class="field-item">
              <b>第 ${idx + 1} 名：${esc(f.name)}</b> — 參考契合指數 ${f.score}／100
              <div class="bar"><i style="width:${f.score}%"></i></div>
            </div>`
          )
          .join('')
      : '<p>尚未完成 8 項能力自評。</p>';

    return `<!doctype html>
<html lang="zh-Hant">
<head>
<meta charset="utf-8">
<title>${esc(snapshotData.title || '未來志願探索報告')}｜又來了！我的志願</title>
<style>
  @page { size: A4; margin: 14mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font: 14px/1.6 "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", system-ui, sans-serif; color: #243624; background: #fffdf8; }
  .sheet { max-width: 780px; margin: 0 auto; padding: 18px; }
  .banner { background: #285b37; color: #fffdf4; padding: 18px 22px; border-radius: 14px; border-bottom: 6px solid #f3ce55; display: flex; justify-content: space-between; align-items: center; gap: 12px; }
  .banner h1 { margin: 0; font-size: 22px; }
  .banner .meta { text-align: right; font-size: 12.5px; color: #fff0b5; }
  .card { border: 1.5px solid #d5e2bd; border-radius: 12px; padding: 14px 16px; margin-top: 14px; background: #fff; break-inside: avoid; }
  .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; align-items: start; }
  h2 { margin: 0 0 8px; font-size: 16px; color: #285b37; border-bottom: 1px solid #e4ecd6; padding-bottom: 4px; }
  h3 { margin: 0 0 6px; font-size: 15px; color: #224c2e; }
  .badge { display: inline-block; background: #fff0b5; color: #4e3b05; padding: 2px 8px; border-radius: 999px; font-size: 12px; }
  .bar { height: 8px; background: #edf2dc; border-radius: 6px; overflow: hidden; margin-top: 4px; }
  .bar i { display: block; height: 100%; background: #5c9b49; }
  .field-item { margin-bottom: 10px; }
  .job-block { border-left: 4px solid #6ca64f; padding-left: 12px; margin: 10px 0; break-inside: avoid; }
  .job-block p { margin: 3px 0; }
  table { width: 100%; border-collapse: collapse; margin-top: 6px; font-size: 13px; }
  th, td { border: 1px solid #d6e1bf; padding: 6px 8px; text-align: left; }
  th { background: #f2f8e8; }
  .note-grid { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px; }
  .note-box { background: #fafcf3; border: 1px solid #dce6c6; border-radius: 10px; padding: 10px; font-size: 13px; }
  .footer { margin-top: 16px; font-size: 12px; color: #5b6f52; text-align: center; }
  .print-btn { display: inline-block; margin-bottom: 12px; padding: 9px 16px; border: 0; border-radius: 10px; background: #285b37; color: #fff; font-weight: 700; cursor: pointer; }
  @media print { .no-print { display: none !important; } body { background: #fff; } .sheet { padding: 0; } }
</style>
</head>
<body>
<div class="sheet">
  <button class="print-btn no-print" onclick="window.print()">🖨️ 列印或儲存為 PDF</button>
  <div class="banner">
    <div>
      <h1>${esc(snapshotData.title || `${profile.name}的未來志願表`)}</h1>
      <div>探索者：${esc(snapshotData.avatar || profile.avatar)} ${esc(snapshotData.profileName || profile.name)}｜${esc(snapshotData.grade || profile.grade)}${snapshotData.groupTag ? `｜${esc(snapshotData.groupTag)}` : ''}</div>
    </div>
    <div class="meta">
      <div>又來了！我的志願</div>
      <div>紀錄日期：${formatDateShort(snapshotData.createdAt)}</div>
      <div>資料版本：2026 年 12 月</div>
    </div>
  </div>

  <div class="grid2">
    <section class="card">
      <h2>八項能力自評星圖</h2>
      ${radarSvg}
      <table>
        <tr>${axes.map((a) => `<th>${esc(a.slice(0, 2))}</th>`).join('')}</tr>
        <tr>${ab.map((v) => `<td>${v}／5</td>`).join('')}</tr>
      </table>
    </section>
    <section class="card">
      <h2>前三名契合探索領域</h2>
      ${fieldRows}
      <h2 style="margin-top:14px">關注的未來 AI 方向</h2>
      <p style="margin:0">${aiNames.length ? aiNames.map((n) => esc(n)).join('、') : '尚未收藏'}</p>
    </section>
  </div>

  <section class="card">
    <h2>夢想職業探索清單與學制路線</h2>
    ${jobRows}
  </section>

  <section class="card">
    <h2>成長紀錄與下一步行動</h2>
    <div class="note-grid">
      <div class="note-box"><b>給未來的自己</b><p>${esc(snapshotData.childNote || '（尚未填寫）')}</p></div>
      <div class="note-box"><b>這學期的行動小目標</b><p>${esc(snapshotData.actionPlan || '（尚未填寫）')}</p></div>
      <div class="note-box"><b>家長／老師的鼓勵</b><p>${esc(snapshotData.parentNote || '（尚未填寫）')}</p></div>
    </div>
  </section>

  <div class="footer">
    提醒：本報告僅供青少年職涯探索、課堂與親子討論，非正式心理測驗或適性診斷；最新升學與考照規定請以台灣官方公告為準。<br>
    又來了！我的志願 · What I Want to Be（資料整理日期：2026 年 12 月）
  </div>
</div>
</body>
</html>`;
  }

  async function exportPrintableReport(snapId) {
    if (!getPlanDef().canExportReport) {
      openUpgradePrompt('A4 可列印／PDF 志願探索報告匯出為「家庭成長版」與「班級教師版」功能。');
      return { ok: false, reason: 'upgrade_required' };
    }
    const { profile, data } = getExportTarget(snapId);
    const html = buildPrintableReportHtml(profile, data);
    const filename = `whati-report-${safeFilenamePart(data.profileName || profile.name)}-${formatDateCompact(data.createdAt)}.html`;
    if (window.WhatINative.isNative()) {
      return window.WhatINative.shareOrDownloadText(
        filename,
        html,
        'text/html;charset=utf-8',
        data.title || 'A4 志願探索報告',
        '可用瀏覽器或列印功能另存為 A4 PDF 報告。'
      );
    }
    const win = window.open('', '_blank');
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
      return { ok: true, mode: 'print-window' };
    }
    return window.WhatINative.shareOrDownloadText(filename, html, 'text/html;charset=utf-8', data.title || 'A4 志願探索報告', '');
  }

  /* ── JSON Backup & Restore ── */
  async function exportJsonBackup() {
    if (!getPlanDef().canBackupJson) {
      openUpgradePrompt('JSON 完整資料備份與還原為「家庭成長版」與「班級教師版」功能。');
      return { ok: false, reason: 'upgrade_required' };
    }
    saveStore();
    const payload = JSON.stringify(ensureStore(), null, 2);
    const filename = `whati-backup-${formatDateCompact()}.json`;
    return window.WhatINative.shareOrDownloadText(
      filename,
      payload,
      'application/json;charset=utf-8',
      '又來了！我的志願 備份檔',
      '含所有使用者檔案、能力自評與歷史志願表存檔。'
    );
  }

  function applyImportedStore(parsed, allowTruncate) {
    const def = getPlanDef();
    let profiles = parsed.profiles.map(normalizeProfile).filter(Boolean);
    if (!profiles.length) return { ok: false, error: '備份檔中沒有有效的使用者檔案' };
    if (profiles.length > def.maxProfiles && !allowTruncate) {
      return {
        ok: false,
        reason: 'profile_limit_exceeded',
        backupCount: profiles.length,
        limit: def.maxProfiles,
      };
    }
    if (profiles.length > def.maxProfiles && allowTruncate) {
      profiles = profiles.slice(0, def.maxProfiles);
    }
    const keptPlan = { ...ensureStore().plan };
    const activeId = profiles.some((x) => x.id === parsed.activeProfileId) ? parsed.activeProfileId : profiles[0].id;
    store = {
      version: 2,
      activeProfileId: activeId,
      plan: keptPlan,
      profiles,
    };
    syncFromActiveProfile();
    saveStore();
    refreshChrome();
    return { ok: true, count: profiles.length };
  }

  function importJsonBackupText(text, allowTruncate) {
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch (_) {
      return { ok: false, error: '檔案格式不是有效的 JSON' };
    }
    if (!parsed || parsed.version !== 2 || !Array.isArray(parsed.profiles)) {
      return { ok: false, error: '不是「又來了！我的志願」v2 備份檔格式' };
    }
    return applyImportedStore(parsed, Boolean(allowTruncate));
  }

  function handleJsonImportInput(inputEl) {
    const file = inputEl && inputEl.files && inputEl.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const txt = String(reader.result || '');
      const res = importJsonBackupText(txt, false);
      if (res.ok) {
        if (typeof showToast === 'function') showToast(`已還原 ${res.count} 位使用者資料！`);
        render();
      } else if (res.reason === 'profile_limit_exceeded') {
        const cm = $('confirmModal');
        if (cm) {
          cm.innerHTML = `<h2 style="margin-top:0">備份檔的使用者人數超過目前方案上限</h2>
            <p>這份備份檔共有 <b>${res.backupCount}</b> 位使用者，但目前方案最多可儲存 <b>${res.limit}</b> 位。你可以升級方案後完整還原，或先匯入前 ${res.limit} 位。</p>
            <div class="toolbar" style="justify-content:flex-end;margin-top:16px">
              <button type="button" class="secondary" onclick="document.getElementById('confirmModal').close()">取消</button>
              <button type="button" class="secondary" onclick="document.getElementById('confirmModal').close();navigate('#/plans')">升級方案</button>
              <button type="button" id="forceTruncateImportBtn">先匯入前 ${res.limit} 位</button>
            </div>`;
          $('forceTruncateImportBtn').onclick = () => {
            const r2 = importJsonBackupText(txt, true);
            cm.close();
            if (r2.ok) {
              if (typeof showToast === 'function') showToast(`已匯入前 ${r2.count} 位使用者資料`);
              render();
            }
          };
          cm.showModal();
        }
      } else {
        if (typeof showToast === 'function') showToast(res.error || '還原失敗');
      }
      inputEl.value = '';
    };
    reader.readAsText(file, 'utf-8');
  }

  /* ── Classroom CSV Export (UTF-8 BOM) ── */
  function csvCell(val) {
    const str = String(val ?? '');
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  function buildClassroomCsvContent(filterTag) {
    const st = ensureStore();
    const list = filterTag ? st.profiles.filter((p) => p.groupTag === filterTag) : st.profiles;
    const headers = [
      '學生姓名',
      '年級',
      '班級標籤',
      '第一志願',
      '第二志願',
      '第三志願',
      '第一契合領域',
      '第二契合領域',
      '第三契合領域',
      '動手實作',
      '分析研究',
      '創意表達',
      '溝通照顧',
      '組織領導',
      '數字與細節',
      '數位科技',
      '安全與責任',
      '已儲存志願表份數',
      '更新時間',
    ];
    const rows = list.map((p) => {
      const ab = getNormalizedAbilities(p);
      const top = computeTopFields(ab);
      const djNames = (p.wishlist.dreamJobs || []).slice(0, 3).map((x) => {
        const j = jobs3.find((item) => item.id === x.id);
        return j ? j.name : '';
      });
      return [
        p.name,
        p.grade,
        p.groupTag || '',
        djNames[0] || '',
        djNames[1] || '',
        djNames[2] || '',
        top[0] ? `${top[0].name}(${top[0].score})` : '',
        top[1] ? `${top[1].name}(${top[1].score})` : '',
        top[2] ? `${top[2].name}(${top[2].score})` : '',
        ab[0],
        ab[1],
        ab[2],
        ab[3],
        ab[4],
        ab[5],
        ab[6],
        ab[7],
        (p.snapshots || []).length,
        formatDateShort(p.updatedAt),
      ]
        .map(csvCell)
        .join(',');
    });
    return '\uFEFF' + [headers.map(csvCell).join(','), ...rows].join('\r\n');
  }

  async function exportClassroomCsv() {
    if (!getPlanDef().canExportClassCsv) {
      openUpgradePrompt('全班志願總表 CSV 匯出為「班級教師版」專屬功能，支援 Excel 與 Google 試算表直接開啟。');
      return { ok: false, reason: 'upgrade_required' };
    }
    const csv = buildClassroomCsvContent(activeGroupFilter);
    const filename = `whati-classroom-${activeGroupFilter ? safeFilenamePart(activeGroupFilter) + '-' : ''}${formatDateCompact()}.csv`;
    return window.WhatINative.shareOrDownloadText(
      filename,
      csv,
      'text/csv;charset=utf-8',
      '全班志願總表 CSV',
      '已加上 UTF-8 BOM，可用 Excel 或 Google 試算表直接檢視。'
    );
  }

  /* ── UI Helpers & Chrome ── */
  function wishlistBadgeCount() {
    const ap = getActiveProfile();
    return ap ? ap.wishlist.dreamJobs.length : 0;
  }

  function wishBtnHtml(jobId, compact) {
    const added = hasDreamJob(jobId);
    const label = added ? (compact ? '★ 已收藏' : '★ 已加入志願表') : compact ? '☆ 加入志願' : '⭐ 加入志願表';
    return `<button type="button" class="wish-btn${added ? ' added' : ''}" data-wish-job="${+jobId}" onclick="WhatIWishlist.toggleDreamJob(${+jobId})">${label}</button>`;
  }

  function aiWishBtnHtml(roleId) {
    const added = hasAiRole(roleId);
    const label = added ? '★ 已收藏至志願表' : '⭐ 收藏到志願表';
    return `<button type="button" class="wish-btn${added ? ' added' : ''}" data-wish-ai="${+roleId}" onclick="WhatIWishlist.toggleAiRole(${+roleId})">${label}</button>`;
  }

  function syncVisibleWishButtons() {
    document.querySelectorAll('button[data-wish-job]').forEach((btnEl) => {
      const id = +btnEl.dataset.wishJob;
      const added = hasDreamJob(id);
      const isCompact = /收藏$|加入志願$/.test(btnEl.textContent.trim());
      btnEl.classList.toggle('added', added);
      btnEl.textContent = added ? (isCompact ? '★ 已收藏' : '★ 已加入志願表') : isCompact ? '☆ 加入志願' : '⭐ 加入志願表';
    });
    document.querySelectorAll('button[data-wish-ai]').forEach((btnEl) => {
      const id = +btnEl.dataset.wishAi;
      const added = hasAiRole(id);
      btnEl.classList.toggle('added', added);
      btnEl.textContent = added ? '★ 已收藏至志願表' : '⭐ 收藏到志願表';
    });
  }

  function renderHeaderControls() {
    const el = $('headerControls');
    if (!el) return;
    const ap = getActiveProfile();
    const def = getPlanDef();
    const planCls = def.group === 'classroom' ? ' is-classroom' : def.group === 'family' ? ' is-pro' : '';
    const planIcon = def.group === 'classroom' ? '🏫' : def.group === 'family' ? '✨' : '🌱';
    const planBtn = billingEnabled()
      ? `<button type="button" class="plan-pill${planCls}" onclick="navigate('#/plans')" aria-label="查看進階方案">${planIcon} ${esc(def.shortName)}</button>`
      : '';
    el.innerHTML = `<button type="button" class="profile-pill" onclick="navigate('#/profiles')" aria-label="切換使用者檔案"><span>${esc(ap.avatar)}</span><span class="p-name">${esc(ap.name)}</span></button>${planBtn}`;
  }

  function renderBottomNav() {
    const el = $('bottomNav');
    if (!el) return;
    const count = wishlistBadgeCount();
    const items = [
      { key: '首頁', label: '首頁', icon: '🏠', hash: '#/' },
      { key: '夢想導航', label: '夢想', icon: '🎯', hash: '#/dream' },
      { key: '能力導航', label: '能力', icon: '🧭', hash: '#/ability' },
      { key: '職業圖鑑', label: '圖鑑', icon: '📚', hash: '#/catalog' },
      { key: '未來AI工作方向', label: 'AI', icon: '🤖', hash: '#/ai' },
      { key: '我的志願表', label: '志願', icon: '⭐', hash: '#/wishlist', badge: count },
    ];
    el.innerHTML = items
      .map(
        (it) => `<button type="button" class="${!notFoundRoute && page === it.key ? 'active' : ''}" onclick="navigate('${it.hash}')"><span class="bn-icon" aria-hidden="true">${it.icon}</span><span>${it.label}</span>${it.badge ? `<span class="bn-badge">${it.badge}</span>` : ''}</button>`
      )
      .join('');
  }

  function refreshChrome() {
    if (typeof renderNav === 'function') renderNav();
    renderHeaderControls();
    renderBottomNav();
  }

  /* ── Modals: Parental Gate, Upgrade Prompt, Profile Form, Job Picker ── */
  function openParentalGate(actionDesc, onPass) {
    const dlg = $('appModal');
    if (!dlg) return;
    const a = 12 + Math.floor(Math.random() * 25);
    const b = 11 + Math.floor(Math.random() * 19);
    currentGateExpected = a + b;
    currentGateCallback = typeof onPass === 'function' ? onPass : null;
    dlg.innerHTML = `<div class="modal-top"><button type="button" class="secondary" onclick="document.getElementById('appModal').close()">關閉 ×</button><span class="tag">家長確認鎖</span></div>
      <h2 style="margin-top:4px">請由家長或老師協助確認</h2>
      <p>為了保護未成年使用者，進行「<b>${esc(actionDesc)}</b>」前，請先回答下方簡單算術題：</p>
      <div class="gate-math-box">
        <div class="gate-math-q">${a} + ${b} = ？</div>
        <input id="gateAnsInput" type="number" inputmode="numeric" placeholder="輸入答案" aria-label="家長確認算術答案">
        <p id="gateErr" class="muted" style="color:#a1351e;margin:8px 0 0" hidden>答案不正確，請再算一次。</p>
      </div>
      <div class="toolbar" style="justify-content:flex-end">
        <button type="button" class="secondary" onclick="document.getElementById('appModal').close()">取消</button>
        <button type="button" onclick="WhatIUI.submitParentalGate()">確認並繼續</button>
      </div>`;
    if (!dlg.open) dlg.showModal();
    setTimeout(() => $('gateAnsInput')?.focus(), 50);
  }

  function submitParentalGate() {
    const inp = $('gateAnsInput');
    const val = inp ? parseInt(inp.value, 10) : NaN;
    if (val !== currentGateExpected) {
      if ($('gateErr')) $('gateErr').hidden = false;
      return false;
    }
    const cb = currentGateCallback;
    currentGateExpected = null;
    currentGateCallback = null;
    const dlg = $('appModal');
    if (dlg && dlg.open) dlg.close();
    if (cb) cb();
    return true;
  }

  function openUpgradePrompt(reasonText) {
    const dlg = $('appModal');
    if (!dlg) return;
    dlg.innerHTML = `<div class="modal-top"><button type="button" class="secondary" onclick="document.getElementById('appModal').close()">關閉 ×</button><span class="pro-tag">PRO 進階功能</span></div>
      <h2 style="margin-top:4px">升級解鎖更多儲存與匯出功能</h2>
      <p>${esc(reasonText || '升級「家庭成長版」或「班級教師版」，即可建立多位孩子檔案、儲存不限份數志願表，並匯出高畫質圖卡與 A4 報告。')}</p>
      <div class="info-box"><p><b>預覽版說明：</b>目前預覽版提供免費模擬結帳模式，你可以直接前往方案頁測試升級與完整功能（不會實際扣款）。</p></div>
      <div class="toolbar" style="justify-content:flex-end;margin-top:16px">
        <button type="button" class="secondary" onclick="document.getElementById('appModal').close()">先繼續探索</button>
        <button type="button" onclick="document.getElementById('appModal').close();navigate('#/plans')">查看進階付費方案</button>
      </div>`;
    if (!dlg.open) dlg.showModal();
  }

  let formSelectedAvatar = AVATARS[0];
  let editingProfileId = null;

  function openProfileFormModal(editId) {
    const dlg = $('appModal');
    if (!dlg) return;
    const st = ensureStore();
    const def = getPlanDef();
    if (!editId && st.profiles.length >= def.maxProfiles) {
      openUpgradePrompt(`目前的「${def.name}」最多可建立 ${def.maxProfiles} 位使用者檔案。升級「家庭成長版」可存 5 位孩子，「班級教師版」可存 40 位學生！`);
      return;
    }
    const existing = editId ? st.profiles.find((x) => x.id === editId) : null;
    editingProfileId = existing ? existing.id : null;
    formSelectedAvatar = existing ? existing.avatar : AVATARS[st.profiles.length % AVATARS.length];
    const nameVal = existing ? existing.name : '';
    const gradeVal = existing ? existing.grade : '國小五年級';
    const tagVal = existing ? existing.groupTag : '';

    dlg.innerHTML = `<div class="modal-top"><button type="button" class="secondary" onclick="document.getElementById('appModal').close()">關閉 ×</button></div>
      <h2 style="margin-top:4px">${existing ? '編輯使用者檔案' : '新增使用者檔案'}</h2>
      <div class="form-row"><label>選擇頭像</label><div class="avatar-picker" id="avatarPicker">${AVATARS.map((av) => `<button type="button" class="avatar-opt${av === formSelectedAvatar ? ' selected' : ''}" onclick="WhatIUI.pickAvatar('${av}',this)">${av}</button>`).join('')}</div></div>
      <div class="form-row"><label for="pfName">暱稱／姓名</label><input id="pfName" type="text" maxlength="20" value="${esc(nameVal)}" placeholder="例如：小宇、哥哥、501班 12號"></div>
      <div class="form-row"><label for="pfGrade">年級／身分</label><select id="pfGrade">${GRADES.map((g) => `<option value="${esc(g)}" ${g === gradeVal ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select></div>
      <div class="form-row"><label for="pfTag">班級／群組標籤（選填，方便篩選與匯出 CSV）</label><input id="pfTag" type="text" maxlength="20" value="${esc(tagVal)}" placeholder="例如：五年一班、家裡、生涯社團"></div>
      <p id="pfErr" class="muted" style="color:#a1351e" hidden>請填寫暱稱或姓名。</p>
      <div class="toolbar" style="justify-content:flex-end;margin-top:14px">
        <button type="button" class="secondary" onclick="document.getElementById('appModal').close()">取消</button>
        <button type="button" onclick="WhatIUI.submitProfileForm()">${existing ? '儲存修改' : '建立並切換'}</button>
      </div>`;
    if (!dlg.open) dlg.showModal();
    setTimeout(() => $('pfName')?.focus(), 50);
  }

  function pickAvatar(av, btnEl) {
    formSelectedAvatar = av;
    document.querySelectorAll('#avatarPicker .avatar-opt').forEach((el) => el.classList.remove('selected'));
    if (btnEl) btnEl.classList.add('selected');
  }

  function submitProfileForm() {
    const name = ($('pfName')?.value || '').trim();
    const grade = $('pfGrade')?.value || '國小五年級';
    const groupTag = ($('pfTag')?.value || '').trim();
    if (!name) {
      if ($('pfErr')) $('pfErr').hidden = false;
      return;
    }
    const dlg = $('appModal');
    if (editingProfileId) {
      const res = updateProfile(editingProfileId, { name, grade, groupTag, avatar: formSelectedAvatar });
      if (res.ok) {
        if (dlg && dlg.open) dlg.close();
        if (typeof showToast === 'function') showToast(`已更新「${name}」的檔案`);
        render();
      }
    } else {
      const res = createProfile({ name, grade, groupTag, avatar: formSelectedAvatar });
      if (res.ok) {
        if (dlg && dlg.open) dlg.close();
        if (typeof showToast === 'function') showToast(`已建立並切換至「${name}」！`);
        render();
      } else if (res.reason === 'upgrade_required') {
        if (dlg && dlg.open) dlg.close();
        openUpgradePrompt(`目前方案最多可儲存 ${res.limit} 位使用者檔案，升級即可新增更多孩子或學生！`);
      }
    }
  }

  function confirmDeleteProfile(id) {
    const st = ensureStore();
    const p = st.profiles.find((x) => x.id === id);
    if (!p) return;
    const cm = $('confirmModal');
    if (!cm) return;
    cm.innerHTML = `<h2 style="margin-top:0">確定刪除「${esc(p.name)}」的檔案嗎？</h2>
      <p>刪除後，這位使用者的能力自評、志願表與歷史存檔都會一併移除，且無法復原。</p>
      <div class="toolbar" style="justify-content:flex-end;margin-top:16px">
        <button type="button" class="secondary" onclick="document.getElementById('confirmModal').close()">取消</button>
        <button type="button" class="danger-soft" onclick="WhatIUI.doDeleteProfile('${esc(id)}')">確定刪除</button>
      </div>`;
    cm.showModal();
  }

  function doDeleteProfile(id) {
    const res = deleteProfile(id);
    const cm = $('confirmModal');
    if (cm && cm.open) cm.close();
    if (res.ok) {
      if (typeof showToast === 'function') showToast('已刪除使用者檔案');
      render();
    } else {
      if (typeof showToast === 'function') showToast('至少需要保留 1 位使用者檔案');
    }
  }

  function renderJobPickerItems() {
    const listEl = $('jobPickerList');
    if (!listEl) return;
    const { items } = typeof findCatalogMatches === 'function'
      ? findCatalogMatches(pickerQuery, -1)
      : { items: jobs3.map((j) => ({ j: j.name, i: j.i, k: j.k, c: categories[j.i] })) };
    if (!items.length) {
      listEl.innerHTML = '<p class="muted" style="grid-column:1/-1">找不到符合的職業，試試「醫生」、「老師」、「設計」等關鍵字。</p>';
      return;
    }
    listEl.innerHTML = items
      .map((x) => {
        const id = x.i * 6 + x.k;
        const picked = hasDreamJob(id);
        return `<button type="button" class="picker-item${picked ? ' is-picked' : ''}" onclick="WhatIUI.toggleJobInPicker(${id})">
          <span><b>${esc(x.j)}</b><br><span class="muted" style="font-size:12px">${esc(x.c[0])}</span></span>
          <span>${picked ? '★ 已加入' : '＋ 加入'}</span>
        </button>`;
      })
      .join('');
  }

  function openJobPickerModal() {
    pickerQuery = '';
    const dlg = $('appModal');
    if (!dlg) return;
    const def = getPlanDef();
    const ap = getActiveProfile();
    dlg.innerHTML = `<div class="modal-top"><button type="button" class="secondary" onclick="document.getElementById('appModal').close();renderWishlistPage()">完成 ×</button><span class="tag" id="pickerQuotaTag">已選 ${ap.wishlist.dreamJobs.length}／${def.maxDreamJobs}</span></div>
      <h2 style="margin-top:4px">挑選想加入志願表的職業</h2>
      <p class="muted" style="margin:0 0 8px">支援同義詞搜尋（例如：醫生、老師、寫程式、YouTuber）。</p>
      <input id="pickerSearch" type="search" placeholder="搜尋 132 種職業…" oninput="WhatIUI.onPickerInput(this.value)" style="width:100%">
      <div id="jobPickerList" class="picker-list"></div>`;
    renderJobPickerItems();
    if (!dlg.open) dlg.showModal();
  }

  function onPickerInput(val) {
    pickerQuery = String(val || '');
    renderJobPickerItems();
  }

  function toggleJobInPicker(id) {
    const res = toggleDreamJob(id);
    if (res.reason === 'upgrade_required') return;
    const ap = getActiveProfile();
    const def = getPlanDef();
    if ($('pickerQuotaTag')) $('pickerQuotaTag').textContent = `已選 ${ap.wishlist.dreamJobs.length}／${def.maxDreamJobs}`;
    renderJobPickerItems();
  }

  /* ── Page 1: Wishlist Page (#/wishlist) ── */
  function renderWishlistPage() {
    const ap = getActiveProfile();
    const def = getPlanDef();
    const ab = getNormalizedAbilities(ap);
    const hasAb = ab.some((v) => v > 0);
    const topFields = hasAb ? computeTopFields(ab).slice(0, 3) : [];
    const wl = ap.wishlist;
    const lockedPng = !def.canExportClean;
    const lockedReport = !def.canExportReport;
    const lockedJson = !def.canBackupJson;

    const dreamItemsHtml = wl.dreamJobs.length
      ? `<div class="wish-rank-list">${wl.dreamJobs
          .map((entry, idx) => {
            const j = jobs3.find((x) => x.id === entry.id);
            if (!j) return '';
            return `<article class="wish-rank-item">
              <div class="wish-rank-head">
                <div class="wish-rank-title">
                  <span class="wish-rank-num">${idx + 1}</span>
                  <div><b>${jobTitle(j.name)}</b> <span class="tag">${esc(j.field)}</span><div class="muted" style="font-size:13px">${esc(j.task)}｜技能：${esc(j.skill)}</div></div>
                </div>
                <div class="wish-rank-controls">
                  <button type="button" class="secondary" onclick="WhatIWishlist.moveDreamJob(${j.id},-1)" ${idx === 0 ? 'disabled' : ''} aria-label="上移">↑</button>
                  <button type="button" class="secondary" onclick="WhatIWishlist.moveDreamJob(${j.id},1)" ${idx === wl.dreamJobs.length - 1 ? 'disabled' : ''} aria-label="下移">↓</button>
                  <button type="button" class="secondary" onclick="dream(${j.id})">詳情</button>
                  <button type="button" class="danger-soft" onclick="WhatIWishlist.toggleDreamJob(${j.id});renderWishlistPage()">移除</button>
                </div>
              </div>
              <div class="form-row" style="margin:0"><label style="font-size:12.5px">為什麼想嘗試這個工作？（選填）</label><input type="text" maxlength="200" value="${esc(entry.reason)}" placeholder="例如：我很喜歡畫畫、想幫助生病的人…" oninput="WhatIWishlist.updateDreamReason(${j.id},this.value)"></div>
            </article>`;
          })
          .join('')}</div>`
      : `<div class="card"><p style="margin:0">目前還沒加入夢想職業喔！你可以點右上角「＋ 挑選職業」，或在「職業圖鑑」、「夢想導航」中按「⭐ 加入志願表」。</p></div>`;

    const aiChipsHtml = wl.aiRoles.length
      ? wl.aiRoles
          .map((rid) => {
            const role = futureRoles[rid];
            if (!role) return '';
            return `<span class="tag" style="padding:6px 11px">${esc(role[1])} <button type="button" style="background:none;color:#6e4c04;padding:0 0 0 4px;font-size:13px" onclick="WhatIWishlist.toggleAiRole(${rid});renderWishlistPage()" aria-label="移除 ${esc(role[1])}">×</button></span>`;
          })
          .join('')
      : '<span class="muted">尚未收藏未來 AI 方向（可到「未來 AI 工作方向」挑選）。</span>';

    const snapLimitTxt = def.maxSnapshots === Infinity ? '不限份數' : `${ap.snapshots.length}／${def.maxSnapshots} 份`;
    const snapsHtml = ap.snapshots.length
      ? `<div class="snapshot-list">${ap.snapshots
          .map((sn) => {
            const jNames = (sn.dreamJobs || [])
              .slice(0, 3)
              .map((x) => {
                const j = jobs3.find((it) => it.id === x.id);
                return j ? j.name : '';
              })
              .filter(Boolean)
              .join('、');
            return `<article class="snapshot-card">
              <div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><span class="tag">${formatDateShort(sn.createdAt)}</span><span class="muted" style="font-size:12.5px">${esc(sn.grade || '')}</span></div>
              <h3 style="margin:0;font-size:16px">${esc(sn.title)}</h3>
              <p class="muted" style="margin:0;font-size:13px">志願：${esc(jNames || '尚未選擇')}</p>
              <div class="card-actions" style="margin-top:4px">
                <button type="button" class="secondary" style="padding:6px 10px;font-size:13px" onclick="WhatIWishlist.loadSnapshotIntoEditor('${esc(sn.id)}')">載入編輯</button>
                <button type="button" class="secondary" style="padding:6px 10px;font-size:13px" onclick="WhatIWishlist.previewWishlistPng('${esc(sn.id)}')">圖卡預覽</button>
                <button type="button" class="secondary" style="padding:6px 10px;font-size:13px" onclick="WhatIWishlist.exportPrintableReport('${esc(sn.id)}')">A4 報告</button>
                <button type="button" class="danger-soft" style="padding:6px 10px;font-size:13px" onclick="WhatIWishlist.deleteSnapshot('${esc(sn.id)}')">刪除</button>
              </div>
            </article>`;
          })
          .join('')}</div>`
      : '<div class="card"><p style="margin:0" class="muted">尚未儲存歷史志願表存檔。整理好志願表後，按下「💾 儲存成一份志願表」就能記錄這個學期的想法。</p></div>';

    $('main').innerHTML = `<h1>⭐ 我的志願表</h1>
      <p>把喜歡的職業、能力星圖和這學期的小目標整理成一份可以儲存與匯出的「未來志願探索卡」。</p>
      <div class="wish-child-bar">
        <div style="display:flex;align-items:center;gap:12px">
          <div class="profile-avatar">${esc(ap.avatar)}</div>
          <div>
            <b style="font-size:18px">${esc(ap.name)}</b> <span class="tag">${esc(ap.grade)}</span>${ap.groupTag ? `<span class="tag">${esc(ap.groupTag)}</span>` : ''}
            <div class="muted" style="font-size:13px">${billingEnabled() ? `方案：${esc(def.name)}｜志願職業額度 ${wl.dreamJobs.length}／${def.maxDreamJobs}｜存檔 ${snapLimitTxt}` : `志願職業 ${wl.dreamJobs.length}／${def.maxDreamJobs}｜存檔 ${ap.snapshots.length} 份`}</div>
          </div>
        </div>
        <div class="toolbar" style="margin:0">
          <button type="button" class="secondary" onclick="navigate('#/profiles')">👥 切換／管理使用者</button>
          <button type="button" onclick="WhatIUI.openJobPickerModal()">＋ 挑選職業</button>
        </div>
      </div>

      <section class="card" style="margin-bottom:16px">
        <div class="form-row" style="margin-bottom:0">
          <label for="wlTitle">這份志願表的標題</label>
          <input id="wlTitle" type="text" maxlength="40" value="${esc(wl.title)}" placeholder="例如：小宇五年級上學期的夢想" oninput="WhatIWishlist.updateWishlistField('title',this.value)">
        </div>
      </section>

      <div class="grid">
        <article class="card">
          <h2 style="margin-top:0">能力自評摘要</h2>
          ${hasAb ? `${radar(ab)}<p class="muted" style="margin:6px 0">${topFields.map((f, i) => `第 ${i + 1} 名：<b>${esc(f.name)}</b>（${f.score}）`).join(' · ')}</p>` : '<p class="muted">還沒做 8 項能力自評喔！先完成一次自評，匯出的志願卡和 A4 報告就會包含你的能力星圖。</p>'}
          <div class="toolbar" style="margin:10px 0 0"><button type="button" class="secondary" onclick="navigate('#/ability')">${hasAb ? '重新調整能力自評' : '前往能力導航'}</button></div>
        </article>
        <article class="card">
          <h2 style="margin-top:0">收藏的未來 AI 方向</h2>
          <div style="min-height:60px">${aiChipsHtml}</div>
          <div class="toolbar" style="margin:14px 0 0"><button type="button" class="secondary" onclick="navigate('#/ai')">前往未來 AI 工作方向</button></div>
        </article>
      </div>

      <div class="toolbar" style="justify-content:space-between;margin-top:26px">
        <h2 style="margin:0">夢想職業排序（${wl.dreamJobs.length}／${def.maxDreamJobs}）</h2>
        <button type="button" onclick="WhatIUI.openJobPickerModal()">＋ 從 132 種職業挑選</button>
      </div>
      ${dreamItemsHtml}

      <section class="card" style="margin-top:18px">
        <h2 style="margin-top:0">我的心得與下一步計畫</h2>
        <div class="grid">
          <div class="form-row"><label for="wlChildNote">給未來的自己</label><textarea id="wlChildNote" maxlength="600" placeholder="寫下你現在最喜歡做的事，或對未來的期待…" oninput="WhatIWishlist.updateWishlistField('childNote',this.value)">${esc(wl.childNote)}</textarea></div>
          <div class="form-row"><label for="wlActionPlan">這學期的行動小目標</label><textarea id="wlActionPlan" maxlength="600" placeholder="例如：借一本相關的書、參加社團、訪問大人…" oninput="WhatIWishlist.updateWishlistField('actionPlan',this.value)">${esc(wl.actionPlan)}</textarea></div>
          <div class="form-row"><label for="wlParentNote">家長／老師的鼓勵</label><textarea id="wlParentNote" maxlength="600" placeholder="寫一段鼓勵孩子自由探索的話…" oninput="WhatIWishlist.updateWishlistField('parentNote',this.value)">${esc(wl.parentNote)}</textarea></div>
        </div>
        <div class="toolbar" style="margin:10px 0 0">
          <button type="button" onclick="WhatIWishlist.saveSnapshot(false)">💾 儲存成一份志願表</button>
          <button type="button" class="secondary" onclick="WhatIWishlist.previewWishlistPng('')">🖼️ 預覽志願卡圖檔</button>
        </div>
      </section>

      <section class="card" style="margin-top:18px">
        <h2 style="margin-top:0">匯出與分享</h2>
        <p class="muted" style="margin-top:0">${window.WhatINative.isNative() ? '在 App 內匯出會直接開啟系統分享選單（可存至相簿、傳送到 LINE 或雲端硬碟）。' : '在瀏覽器中匯出會直接下載檔案或開啟 A4 列印視窗。'}</p>
        <div class="export-grid">
          <button type="button" class="export-btn${lockedPng ? ' is-locked' : ''}" onclick="WhatIWishlist.exportWishlistPng('')">
            <b>🖼️ 匯出高畫質志願卡 PNG ${lockedPng ? '<span class="pro-tag">PRO</span>' : ''}</b>
            <span>1240×1754 無浮水印分享圖卡，適合家長群組或貼在聯絡簿。</span>
          </button>
          <button type="button" class="export-btn${lockedReport ? ' is-locked' : ''}" onclick="WhatIWishlist.exportPrintableReport('')">
            <b>📄 匯出 A4 可列印／PDF 報告 ${lockedReport ? '<span class="pro-tag">PRO</span>' : ''}</b>
            <span>含能力雷達圖、學制路徑與法定證照說明，支援列印與另存 PDF。</span>
          </button>
          <button type="button" class="export-btn${lockedJson ? ' is-locked' : ''}" onclick="WhatIWishlist.exportJsonBackup()">
            <b>💾 備份全部資料 JSON ${lockedJson ? '<span class="pro-tag">PRO</span>' : ''}</b>
            <span>將所有使用者檔案與歷史志願表打包備份，換手機也能還原。</span>
          </button>
          <button type="button" class="export-btn${!def.canExportClassCsv ? ' is-locked' : ''}" onclick="WhatIWishlist.exportClassroomCsv()">
            <b>📊 全班志願總表 CSV ${!def.canExportClassCsv ? '<span class="pro-tag classroom-tag">教師版</span>' : ''}</b>
            <span>匯出 UTF-8 BOM 表格，可用 Excel 或 Google 試算表直接開啟。</span>
          </button>
        </div>
      </section>

      <h2>歷史志願表存檔（${snapLimitTxt}）</h2>
      ${snapsHtml}`;
  }

  /* ── Page 2: Profiles Page (#/profiles) ── */
  function renderProfilesPage() {
    const st = ensureStore();
    const def = getPlanDef();
    const used = st.profiles.length;
    const pct = Math.min(100, Math.round((used / def.maxProfiles) * 100));
    const tags = [...new Set(st.profiles.map((p) => p.groupTag).filter(Boolean))];
    if (activeGroupFilter && !tags.includes(activeGroupFilter)) activeGroupFilter = '';
    const filtered = activeGroupFilter ? st.profiles.filter((p) => p.groupTag === activeGroupFilter) : st.profiles;

    $('main').innerHTML = `<h1>👥 多使用者檔案管理</h1>
      <p>每位孩子或學生都有獨立的能力自評分數、夢想志願表、筆記與歷史存檔，彼此不會混在一起。</p>

      <div class="quota-card">
        <div class="quota-head">
          <div>${billingEnabled() ? `<b>目前方案：${esc(def.name)}</b>｜` : ''}已建立 <b>${used}／${def.maxProfiles}</b> 位使用者</div>
          <div class="toolbar" style="margin:0">
            <button type="button" onclick="WhatIUI.openProfileFormModal(null)">＋ 新增使用者</button>
            ${billingEnabled() ? `<button type="button" class="secondary" onclick="navigate('#/plans')">✨ 方案與升級</button>` : ''}
          </div>
        </div>
        <div class="bar"><i style="width:${pct}%;background:${pct >= 100 ? '#d9a51b' : '#4b9148'}"></i></div>
        ${used >= def.maxProfiles ? `<p class="muted" style="margin:8px 0 0">${billingEnabled() ? '已達目前方案上限。升級「家庭成長版」可存 5 位孩子，「班級教師版」可存 40 位學生。' : '已達單一裝置 40 位使用者上限，可先匯出 JSON 備份後再清理舊檔案。'}</p>` : ''}
      </div>

      ${tags.length || isClassroom() ? `<div class="toolbar" style="justify-content:space-between">
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          <span class="muted">標籤篩選：</span>
          <button type="button" class="${!activeGroupFilter ? '' : 'secondary'}" style="padding:6px 12px;font-size:13px" onclick="WhatIUI.setGroupFilter('')">全部（${st.profiles.length}）</button>
          ${tags.map((t) => `<button type="button" class="${activeGroupFilter === t ? '' : 'secondary'}" style="padding:6px 12px;font-size:13px" onclick="WhatIUI.setGroupFilter('${esc(t)}')">${esc(t)}</button>`).join('')}
        </div>
        <button type="button" class="secondary" onclick="WhatIWishlist.exportClassroomCsv()">📊 匯出${activeGroupFilter ? `「${esc(activeGroupFilter)}」` : '全班'} CSV ${def.canExportClassCsv ? '' : '<span class="pro-tag classroom-tag">教師版</span>'}</button>
      </div>` : ''}

      <div class="profile-grid">
        ${filtered
          .map((p) => {
            const isAct = p.id === st.activeProfileId;
            const abFilled = Array.isArray(p.state.abilities) ? p.state.abilities.filter((v) => +v > 0).length : 0;
            return `<article class="profile-card${isAct ? ' is-active' : ''}">
              <div class="profile-card-head">
                <div class="profile-avatar">${esc(p.avatar)}</div>
                <div class="profile-meta">
                  <h3>${esc(p.name)}</h3>
                  <div><span class="tag">${esc(p.grade)}</span>${p.groupTag ? `<span class="tag">${esc(p.groupTag)}</span>` : ''}${isAct ? '<span class="tag" style="background:#d9f0d0;color:#1e4d23">使用中</span>' : ''}</div>
                </div>
              </div>
              <div class="profile-stats">
                <div><b>${abFilled}／8</b>能力自評</div>
                <div><b>${p.wishlist.dreamJobs.length}</b>夢想職業</div>
                <div><b>${p.snapshots.length}</b>歷史存檔</div>
              </div>
              <div class="card-actions">
                ${isAct ? `<button type="button" onclick="navigate('#/wishlist')">⭐ 開啟志願表</button>` : `<button type="button" onclick="WhatIUI.switchToProfile('${esc(p.id)}')">切換使用</button>`}
                <button type="button" class="secondary" onclick="WhatIUI.openProfileFormModal('${esc(p.id)}')">編輯</button>
                ${st.profiles.length > 1 ? `<button type="button" class="danger-soft" onclick="WhatIUI.confirmDeleteProfile('${esc(p.id)}')">刪除</button>` : ''}
              </div>
            </article>`;
          })
          .join('')}
      </div>

      <section class="card" style="margin-top:22px">
        <h2 style="margin-top:0">資料備份與還原（本機離線保存）</h2>
        <p class="muted" style="margin-top:0">所有探索紀錄只保存在這台裝置中，不會上傳伺服器。換手機或重裝 App 前，可先將 JSON 備份檔儲存至雲端或電腦。</p>
        <div class="toolbar" style="margin:8px 0 0">
          <button type="button" class="secondary" onclick="WhatIWishlist.exportJsonBackup()">💾 匯出全部資料 JSON ${def.canBackupJson ? '' : '<span class="pro-tag">PRO</span>'}</button>
          <label class="secondary" style="display:inline-flex;align-items:center;padding:12px 18px;border-radius:12px;background:#e9f3d9;color:#315333;border:1px solid #cce0b3;cursor:pointer;font-weight:600">
            📂 匯入 JSON 備份還原
            <input type="file" accept=".json,application/json" style="display:none" onchange="WhatIWishlist.handleJsonImportInput(this)">
          </label>
        </div>
      </section>`;
  }

  function setGroupFilter(tag) {
    activeGroupFilter = tag || '';
    renderProfilesPage();
  }

  function switchToProfile(id) {
    const res = switchProfile(id);
    if (res.ok) {
      if (typeof showToast === 'function') showToast(`已切換至「${res.profile.name}」`);
      renderProfilesPage();
    }
  }

  /* ── Page 3: Premium Plans Page (#/plans) ── */
  function renderPlansPage() {
    if (!billingEnabled()) {
      $('main').innerHTML = `<h1>關於《又來了！我的志願》v1.0</h1>
        <p>目前發行的 <b>v1.0 為免費完整體驗版</b>，無須註冊、不含廣告或追蹤，也不包含任何付費結帳或訂閱扣款。</p>
        <div class="info-box">
          <h3>本版開放功能</h3>
          <ul style="margin:6px 0 0;padding-left:20px;line-height:1.7">
            <li>完整 132 種百工百業圖鑑、同義詞搜尋、8 項白話能力自評與 16 個未來 AI 工作方向</li>
            <li>單台裝置最多可建立 <b>40 位</b>孩子或學生獨立檔案，並支援班級標籤篩選</li>
            <li>專屬「我的志願表」可挑選 6 個夢想職業、不限份數成長快照</li>
            <li>免費匯出無浮水印 PNG 志願探索卡、A4 可列印／PDF 報告、JSON 備份還原與班級 CSV 總表</li>
          </ul>
        </div>
        <section class="card" style="margin-top:16px">
          <h2 style="margin-top:0">隱私與兒少保護承諾</h2>
          <p>所有探索紀錄僅保存在你的裝置本機，不會上傳至任何伺服器。所有離開 App 的外部網站與電子郵件連結，皆設有離站提醒與家長確認鎖（算術驗證）。</p>
          <div class="toolbar" style="margin:10px 0 0">
            <a class="btn-link" href="https://tom77777tw-dotcom.github.io/WhatI/privacy.html">隱私權政策</a>
            <a class="btn-link" href="https://tom77777tw-dotcom.github.io/WhatI/terms.html">使用條款</a>
            <a class="btn-link" href="https://tom77777tw-dotcom.github.io/WhatI/support.html">支援與聯絡</a>
          </div>
        </section>`;
      return;
    }
    const plans = window.WhatIBilling.PLANS;
    const cur = getPlan();
    const curDef = getPlanDef();
    const famDef = plans[selectedFamilyTier] || plans.family_yearly;
    const isPreviewMode = window.WhatIBilling.getMode() === 'preview';
    const isFamActive = curDef.group === 'family';
    const isClsActive = curDef.group === 'classroom';

    $('main').innerHTML = `<h1>✨ 進階付費方案</h1>
      <p>132 種百工百業圖鑑、8 項能力自評、16 個未來 AI 方向與同義詞搜尋<strong>永久免費開放</strong>。升級進階方案可解鎖多位孩子檔案管理、無限志願表存檔與高畫質匯出。</p>

      ${isPreviewMode ? `<div class="sandbox-banner">
        <h3>🔧 預覽版模擬結帳模式（不會實際扣款）</h3>
        <p>目前尚未串接正式商店金流，你可以在這個預覽版中透過「家長確認鎖」直接測試升級為家庭成長版或班級教師版，體驗多使用者、無浮水印圖卡、A4 報告與全班 CSV 匯出！</p>
        <div class="toolbar" style="margin:8px 0 0">
          <button type="button" class="secondary" onclick="WhatIUI.doRestore()">🔄 恢復購買紀錄</button>
          ${curDef.id !== 'free' ? `<button type="button" class="danger-soft" onclick="WhatIUI.resetToFreePreview()">↩️ 切回免費版測試上限</button>` : ''}
        </div>
      </div>` : ''}

      <div class="quota-card" style="margin-bottom:14px">
        <b>目前使用方案：</b>${esc(curDef.name)}（可存 ${curDef.maxProfiles} 位使用者｜每份志願表 ${curDef.maxDreamJobs} 個夢想職業｜存檔 ${curDef.maxSnapshots === Infinity ? '不限份數' : curDef.maxSnapshots + ' 份'}）
      </div>

      <div style="text-align:center">
        <div class="billing-switch" role="tablist" aria-label="選擇家庭成長版計費方式">
          <button type="button" class="${selectedFamilyTier === 'family_monthly' ? 'active' : ''}" onclick="WhatIUI.selectFamilyTier('family_monthly')">月繳 NT$ 90</button>
          <button type="button" class="${selectedFamilyTier === 'family_yearly' ? 'active' : ''}" onclick="WhatIUI.selectFamilyTier('family_yearly')">年繳 NT$ 690（推薦）</button>
          <button type="button" class="${selectedFamilyTier === 'family_lifetime' ? 'active' : ''}" onclick="WhatIUI.selectFamilyTier('family_lifetime')">永久買斷 NT$ 1,290</button>
        </div>
      </div>

      <div class="pricing-grid">
        <article class="price-card${curDef.id === 'free' ? ' current-plan' : ''}">
          <span class="price-badge">免費探索版</span>
          <h2 style="margin:0">免費探索版</h2>
          <div class="price-value">NT$ 0<small>永久免費</small></div>
          <ul class="price-features">
            <li>✅ 完整 132 種職業圖鑑與同義詞搜尋</li>
            <li>✅ 8 項白話能力自評與雷達圖</li>
            <li>✅ 16 個未來 AI 工作方向</li>
            <li>✅ 1 位使用者檔案</li>
            <li>✅ 志願表可選 3 個夢想職業、保存 1 份</li>
            <li>🖼️ 志願卡圖檔預覽（含浮水印）</li>
          </ul>
          <button type="button" class="secondary" ${curDef.id === 'free' ? 'disabled' : ''} onclick="WhatIUI.resetToFreePreview()">${curDef.id === 'free' ? '目前方案' : '切回免費版'}</button>
        </article>

        <article class="price-card recommended${isFamActive ? ' current-plan' : ''}">
          <span class="price-badge">${esc(famDef.badge)}</span>
          <h2 style="margin:0">家庭成長版</h2>
          <div class="price-value">${esc(famDef.priceLabel)}<small>${esc(famDef.periodLabel)}</small></div>
          <ul class="price-features">
            <li>✅ <strong>最多 5 位使用者檔案</strong>（兄妹資料完全獨立）</li>
            <li>✅ 每份志願表最多 <strong>6 個夢想職業</strong>＋原因筆記</li>
            <li>✅ <strong>不限份數</strong>歷史志願表存檔，記錄跨學期成長</li>
            <li>✅ <strong>無浮水印高畫質志願卡 PNG</strong>（1240×1754）</li>
            <li>✅ <strong>A4 可列印／PDF 志願探索報告</strong></li>
            <li>✅ <strong>JSON 完整資料備份與還原</strong></li>
          </ul>
          <button type="button" ${cur.tier === famDef.id ? 'disabled' : ''} onclick="WhatIUI.startPurchase('${famDef.id}')">${cur.tier === famDef.id ? '目前已啟用' : isPreviewMode ? '模擬升級家庭成長版' : '升級家庭成長版'}</button>
          <p class="muted" style="margin:0;font-size:12px">商店代碼：<code>${esc(famDef.sku)}</code></p>
        </article>

        <article class="price-card${isClsActive ? ' current-plan' : ''}">
          <span class="price-badge">課堂與輔導室</span>
          <h2 style="margin:0">班級教師版</h2>
          <div class="price-value">${esc(plans.classroom_yearly.priceLabel)}<small>${esc(plans.classroom_yearly.periodLabel)}</small></div>
          <ul class="price-features">
            <li>✅ 包含「家庭成長版」所有進階功能</li>
            <li>✅ <strong>最多 40 位學生檔案</strong></li>
            <li>✅ <strong>班級／組別標籤</strong>分類與快速篩選</li>
            <li>✅ <strong>全班志願總表 CSV 匯出</strong>（UTF-8 BOM）</li>
            <li>✅ 支援 Excel 與 Google 試算表直接統計</li>
          </ul>
          <button type="button" ${isClsActive ? 'disabled' : ''} onclick="WhatIUI.startPurchase('classroom_yearly')">${isClsActive ? '目前已啟用' : isPreviewMode ? '模擬升級班級教師版' : '升級班級教師版'}</button>
          <p class="muted" style="margin:0;font-size:12px">商店代碼：<code>${esc(plans.classroom_yearly.sku)}</code></p>
        </article>
      </div>

      <section class="faq-list" style="margin-top:26px">
        <h2>常見問題與隱私承諾</h2>
        <details open><summary>孩子的探索資料會上傳到雲端嗎？</summary><p>不會。所有使用者檔案、能力自評分數與志願表都只儲存在這台裝置本機（無追蹤、無廣告），你可以隨時使用 JSON 備份或一鍵清除紀錄。</p></details>
        <details><summary>正式上架 iOS／Android 商店後怎麼收費？</summary><p>已預留標準商店內購代碼（StoreKit 2 與 Google Play Billing）與家長確認鎖，符合 Apple Kids Category 與 Google Play Families Policy 規範。正式上架後可透過商店帳號恢復購買。</p></details>
        <details><summary>免費版原有的功能會被鎖住嗎？</summary><p>不會。核心的 132 種百工百業圖鑑、能力導航自評、同義詞搜尋與未來 AI 工作方向都永久免費開放。</p></details>
      </section>`;
  }

  function selectFamilyTier(tierId) {
    selectedFamilyTier = tierId;
    renderPlansPage();
  }

  function startPurchase(tierId) {
    const plan = window.WhatIBilling.PLANS[tierId];
    if (!plan) return;
    openParentalGate(`啟用「${plan.name}」`, async () => {
      const res = await window.WhatIBilling.purchase(tierId);
      if (res.ok) {
        setPlan(tierId, res.mode);
        if (typeof showToast === 'function') {
          showToast(res.mode === 'preview' ? `已於預覽模式啟用「${plan.name}」（未扣款）` : `感謝支持！已啟用「${plan.name}」`);
        }
        renderPlansPage();
      } else {
        if (typeof showToast === 'function') showToast(res.error || '購買未完成');
      }
    });
  }

  async function doRestore() {
    const res = await window.WhatIBilling.restore();
    if (res.ok) {
      if (typeof showToast === 'function') {
        showToast(res.mode === 'preview' ? '預覽模式：目前紀錄已保存在這台裝置中' : '已完成商店購買紀錄恢復');
      }
    } else {
      if (typeof showToast === 'function') showToast(res.error || '無法恢復購買紀錄');
    }
  }

  function resetToFreePreview() {
    setPlan('free', 'preview');
    if (typeof showToast === 'function') showToast('已切回免費探索版（可測試免費版上限）');
    renderPlansPage();
  }

  /* ── Expose public globals & Boot ── */
  window.WhatIStore = {
    WHATI_STORE_KEY,
    AVATARS,
    GRADES,
    loadStore,
    saveStore,
    getActiveProfile,
    getProfiles: () => ensureStore().profiles,
    syncFromActiveProfile,
    syncToActiveProfile,
    getPlan,
    getPlanDef,
    setPlan,
    isPro,
    isClassroom,
    createProfile,
    updateProfile,
    switchProfile,
    deleteProfile,
    clearActiveProfileData,
    clearAllProfilesData,
    computeTopFields,
  };

  window.WhatIWishlist = {
    hasDreamJob,
    hasAiRole,
    toggleDreamJob,
    moveDreamJob,
    updateDreamReason,
    toggleAiRole,
    updateWishlistField,
    saveSnapshot,
    loadSnapshotIntoEditor,
    deleteSnapshot,
    generateWishlistPngDataUrl,
    previewWishlistPng,
    exportWishlistPng,
    buildPrintableReportHtml,
    exportPrintableReport,
    exportJsonBackup,
    importJsonBackupText,
    handleJsonImportInput,
    buildClassroomCsvContent,
    exportClassroomCsv,
    wishBtnHtml,
    aiWishBtnHtml,
    syncVisibleWishButtons,
  };

  window.WhatIUI = {
    renderHeaderControls,
    renderBottomNav,
    renderWishlistPage,
    renderProfilesPage,
    renderPlansPage,
    openParentalGate,
    submitParentalGate,
    openUpgradePrompt,
    openProfileFormModal,
    pickAvatar,
    submitProfileForm,
    confirmDeleteProfile,
    doDeleteProfile,
    openJobPickerModal,
    onPickerInput,
    toggleJobInPicker,
    setGroupFilter,
    switchToProfile,
    selectFamilyTier,
    startPurchase,
    doRestore,
    resetToFreePreview,
    installAppOutboundParentalGate,
    resolveOutboundUrl,
  };

  // Expose top-level renderers called by index.html router
  window.renderWishlistPage = renderWishlistPage;
  window.renderProfilesPage = renderProfilesPage;
  window.renderPlansPage = renderPlansPage;
  window.renderHeaderControls = renderHeaderControls;
  window.renderBottomNav = renderBottomNav;

  window.WhatIAppBoot = function WhatIAppBoot() {
    if (typeof load === 'function') load();
    else loadStore();
    if (window.WhatINative && typeof window.WhatINative.init === 'function') {
      window.WhatINative.init();
    }
    if (typeof applyRoute === 'function') applyRoute(location.hash);
  };

  function resolveOutboundUrl(rawHref) {
    const h = String(rawHref || '').trim();
    if (!h) return '';
    if (/^(privacy|terms|support)\.html$/i.test(h) || /^\.\/(privacy|terms|support)\.html$/i.test(h)) {
      return 'https://tom77777tw-dotcom.github.io/WhatI/' + h.replace(/^\.\//, '');
    }
    if (/^(https?:|mailto:)/i.test(h)) return h;
    return '';
  }

  function installAppOutboundParentalGate() {
    if (typeof document === 'undefined' || !document.addEventListener) return;
    document.addEventListener(
      'click',
      (e) => {
        const target = e.target;
        if (!target || typeof target.closest !== 'function') return;

        // Intercept final confirmation button inside #leaveModal
        const proceedBtn = target.closest('#leaveProceedBtn');
        if (proceedBtn) {
          const url = resolveOutboundUrl(proceedBtn.getAttribute('href'));
          if (url) {
            e.preventDefault();
            e.stopImmediatePropagation();
            const lm = $('leaveModal');
            if (lm && lm.open) lm.close();
            openParentalGate('開啟外部網站或郵件', () => {
              if (window.WhatINative && typeof window.WhatINative.openExternal === 'function') {
                window.WhatINative.openExternal(url);
              }
            });
          }
          return;
        }

        // Intercept all non-.ext-leave-link outbound anchors (e.g., OECD/ILO/WEF/mailto/legal)
        const anchor = target.closest('a[href]');
        if (!anchor || anchor.classList.contains('ext-leave-link')) return;
        const url = resolveOutboundUrl(anchor.getAttribute('href'));
        if (!url) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        openParentalGate('開啟外部網站或郵件', () => {
          if (window.WhatINative && typeof window.WhatINative.openExternal === 'function') {
            window.WhatINative.openExternal(url);
          }
        });
      },
      true
    );
  }

  // Auto-boot in browser environments where DOM & index.html inline script are already parsed
  if (typeof document !== 'undefined' && document.getElementById('main')) {
    installAppOutboundParentalGate();
    window.WhatIAppBoot();
  }
})();
