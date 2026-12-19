// Phase 2 Outer-Loop Systems: Persistent Meta Save, Title Splash, 6-Stage Campaign Map, Originite Talent Tree & Army Codex
window.KR_META = (() => {
  'use strict';

  const D = window.GameData;
  const A = window.AudioMgr;
  const SAVE_KEY = 'kr_slotbound_meta_v1';

  const defaultSave = () => ({
    originite: 145,
    unlockedStage: 1,
    stageStars: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
    selectedStage: 1,
    selectedDiff: 'easy',
    talents: { start_power: 1 },
  });

  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return defaultSave();
      const parsed = JSON.parse(raw);
      return {
        ...defaultSave(),
        ...parsed,
        stageStars: { ...defaultSave().stageStars, ...(parsed.stageStars || {}) },
        talents: { ...defaultSave().talents, ...(parsed.talents || {}) },
      };
    } catch (_) {
      return defaultSave();
    }
  }

  const M = loadSave();
  let currentScreen = 'title'; // 'title' | 'campaign' | 'talent' | 'codex' | 'game'
  let viewStageId = M.selectedStage || 1;
  let justUnlockedStageId = null;
  let selectedTalentId = 'tactical_interest';
  let lastLitTalentId = null;
  let lastLitAt = 0;
  let codexTab = 'units'; // 'units' | 'imprints' | 'items' | 'cores'
  let codexFilter = 'all';
  let codexSelectedId = null;

  // Preload aligned all-lit campaign world map (composited dynamically onto shadow-fog base)
  const CAMP_W = 720;
  const CAMP_H = 1280;
  const CAMP_MAP_BOTTOM = 944;
  const campLitImg = new Image();
  campLitImg.src = 'assets/maps/bg_campaign_map_lit.jpg?v=35';
  campLitImg.onload = () => {
    if (currentScreen === 'campaign') {
      const cvs = document.getElementById('camp-lit-canvas');
      if (cvs) drawCampaignLitLayer(cvs);
    }
  };

  function drawCampaignLitLayer(canvas) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, CAMP_W, CAMP_H);
    if (!campLitImg.complete || !campLitImg.naturalWidth) return;

    const unlocked = Math.max(1, Math.min(6, M.unlockedStage || 1));

    ctx.save();
    // Clip strictly to the world map area above the bottom UI panel
    ctx.beginPath();
    ctx.rect(0, 0, CAMP_W, CAMP_MAP_BOTTOM);
    ctx.clip();

    if (unlocked >= 6) {
      ctx.drawImage(campLitImg, 0, 0, CAMP_W, CAMP_H);
      ctx.restore();
      return;
    }

    // 1. Build feathered alpha mask of ONLY unlocked continents & connecting trails
    ctx.globalCompositeOperation = 'source-over';
    const stages = D.STAGES || [];
    for (let i = 0; i < stages.length; i++) {
      const s = stages[i];
      if (s.id > unlocked) continue;

      // Soft biome territory blobs
      const zones = s.reveal || [[(s.x / 100) * CAMP_W, (s.y / 100) * CAMP_H, 195]];
      for (const [cx, cy, rad] of zones) {
        const g = ctx.createRadialGradient(cx, cy, rad * 0.42, cx, cy, rad);
        g.addColorStop(0.0, 'rgba(255,255,255,1)');
        g.addColorStop(0.62, 'rgba(255,255,255,0.82)');
        g.addColorStop(1.0, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fill();
      }

      // Connect unlocked stage trail cleanly to previous stage
      if (i > 0) {
        const prev = stages[i - 1];
        const x1 = (prev.x / 100) * CAMP_W;
        const y1 = (prev.y / 100) * CAMP_H;
        const x2 = (s.x / 100) * CAMP_W;
        const y2 = (s.y / 100) * CAMP_H;
        const dx = x2 - x1;
        const dy = y2 - y1;
        const len = Math.hypot(dx, dy);
        if (len > 1) {
          const ang = Math.atan2(dy, dx);
          const halfW = 72;
          ctx.save();
          ctx.translate(x1, y1);
          ctx.rotate(ang);
          const grad = ctx.createLinearGradient(0, -halfW, 0, halfW);
          grad.addColorStop(0.0, 'rgba(255,255,255,0)');
          grad.addColorStop(0.35, 'rgba(255,255,255,0.95)');
          grad.addColorStop(0.65, 'rgba(255,255,255,0.95)');
          grad.addColorStop(1.0, 'rgba(255,255,255,0)');
          ctx.fillStyle = grad;
          ctx.fillRect(0, -halfW, len, halfW * 2);
          ctx.restore();
        }
      }
    }

    // 2. Reveal the exact aligned sunlit map artwork strictly inside the unlocked mask
    ctx.globalCompositeOperation = 'source-in';
    ctx.drawImage(campLitImg, 0, 0, CAMP_W, CAMP_H);
    ctx.restore();
  }

  // Preload aligned all-lit talent tree master (composited dynamically onto unlit base)
  const TALENT_W = 720;
  const TALENT_H = 1280;
  const talentLitImg = new Image();
  talentLitImg.src = 'assets/maps/bg_talent_tree_lit.jpg?v=26';
  talentLitImg.onload = () => {
    if (currentScreen === 'talent') {
      const cvs = document.getElementById('tal-lit-canvas');
      if (cvs) drawTalentLitLayer(cvs);
    }
  };

  function drawTalentLitLayer(canvas) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, TALENT_W, TALENT_H);
    if (!talentLitImg.complete || !talentLitImg.naturalWidth) return;

    const byId = {};
    for (const t of D.TALENTS) byId[t.id] = t;

    // 1. Build feathered alpha mask of ONLY lit edges & lit hex nodes
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';

    // 1a. Lit connecting energy beams (parent lit AND child lit)
    for (const t of D.TALENTS) {
      if (getTalentLv(t.id) <= 0) continue;
      const x2 = (t.x / 100) * TALENT_W;
      const y2 = (t.y / 100) * TALENT_H;
      for (const pid of (t.prereq || [])) {
        if (getTalentLv(pid) <= 0) continue;
        const p = byId[pid];
        if (!p) continue;
        const x1 = (p.x / 100) * TALENT_W;
        const y1 = (p.y / 100) * TALENT_H;
        const dx = x2 - x1;
        const dy = y2 - y1;
        const len = Math.hypot(dx, dy);
        if (len < 1) continue;
        const ang = Math.atan2(dy, dx);
        const halfW = 22;
        ctx.save();
        ctx.translate(x1, y1);
        ctx.rotate(ang);
        const grad = ctx.createLinearGradient(0, -halfW, 0, halfW);
        grad.addColorStop(0.0, 'rgba(255,255,255,0)');
        grad.addColorStop(0.32, 'rgba(255,255,255,1)');
        grad.addColorStop(0.68, 'rgba(255,255,255,1)');
        grad.addColorStop(1.0, 'rgba(255,255,255,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, -halfW, len, halfW * 2);
        ctx.restore();
      }
    }

    // 1b. Lit hexagonal nodes + soft radiant golden/prism aura
    for (const t of D.TALENTS) {
      if (getTalentLv(t.id) <= 0) continue;
      const cx = (t.x / 100) * TALENT_W;
      const cy = (t.y / 100) * TALENT_H;
      const isHeroNode = t.id === 'start_power' || t.id === 'prism_unlock';
      const innerR = isHeroNode ? 58 : 54;
      const outerR = isHeroNode ? 84 : 76;
      const grad = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
      grad.addColorStop(0.0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.55, 'rgba(255,255,255,0.62)');
      grad.addColorStop(1.0, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Reveal the exact aligned all-lit artwork strictly inside the lit mask
    ctx.globalCompositeOperation = 'source-in';
    ctx.drawImage(talentLitImg, 0, 0, TALENT_W, TALENT_H);
    ctx.restore();
  }

  function persist() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(M)); } catch (_) {}
  }

  function getTalentLv(id) {
    return M.talents[id] || 0;
  }

  function isTalentUnlocked(t) {
    return (t.prereq || []).every((pid) => getTalentLv(pid) > 0);
  }

  function getBonuses() {
    const sp = getTalentLv('start_power');
    const ti = getTalentLv('tactical_interest');
    const rd = getTalentLv('reroll_discount');
    const rc = getTalentLv('recycle_80');
    const b8 = getTalentLv('bag_8');
    const c1 = getTalentLv('cap_1');
    const c2 = getTalentLv('cap_2');
    const el = getTalentLv('extra_life');
    const bm = getTalentLv('blast_mode');
    const lu = getTalentLv('legend_unlock');
    const pu = getTalentLv('prism_unlock');
    return {
      bonusGold: sp * 40,
      interestCap: ti === 1 ? 30 : ti >= 2 ? 50 : 0,
      firstSpinDiscount: rd === 1 ? 20 : rd >= 2 ? 40 : 0,
      shopRerollDiscount: rd >= 1 ? 1 : 0,
      sellRefundRate: rc > 0 ? 0.8 : 0.5,
      bonusEssence: b8 > 0 ? 2 : 0,
      bonusBagSlots: b8 > 0 ? 2 : 0,
      bonusCap: c1 + c2,
      bonusLives: el,
      bonusFreeNudge: bm > 0 ? 1 : 0,
      legendBoost: lu > 0,
      prismBoost: pu > 0,
    };
  }

  function hasAffordableTalent() {
    return D.TALENTS.some((t) => {
      const lv = getTalentLv(t.id);
      return lv < t.maxLv && isTalentUnlocked(t) && M.originite >= t.costs[lv];
    });
  }

  function recordRunResult(isWin, earnedOriginite, livesLeft, maxLives) {
    M.originite += Math.max(0, Math.round(earnedOriginite || 0));
    if (isWin) {
      const sid = M.selectedStage || 1;
      const stars = livesLeft >= maxLives ? 3 : livesLeft >= Math.ceil(maxLives * 0.6) ? 2 : 1;
      M.stageStars[sid] = Math.max(M.stageStars[sid] || 0, stars);
      if (sid < 6 && M.unlockedStage <= sid) {
        M.unlockedStage = sid + 1;
        M.selectedStage = sid + 1; // Auto-focus newly unlocked biome on Campaign Map!
        justUnlockedStageId = sid + 1;
      }
    }
    persist();
  }

  function getLayer() {
    return document.getElementById('screen-layer');
  }

  function showScreen(name) {
    currentScreen = name;
    const layer = getLayer();
    if (!layer) return;
    if (name === 'game') {
      layer.classList.add('hidden');
      layer.innerHTML = '';
      return;
    }
    layer.classList.remove('hidden');
    if (name === 'title') renderTitle(layer, true);
    else if (name === 'campaign') renderCampaign(layer, true);
    else if (name === 'talent') renderTalent(layer, true);
    else if (name === 'codex') renderCodex(layer, true);
  }

  // ===== 1. Title / Splash Screen (1:1 bg_title_splash.jpg) =====
  function renderTitle(layer, isEntering = false) {
    layer.innerHTML = `
      <div class="meta-screen screen-title${isEntering ? ' is-entering' : ''}">
        <button class="meta-hit title-btn-start" id="meta-title-start" aria-label="开始冒险"></button>
        <button class="meta-hit title-btn-codex" id="meta-title-codex" aria-label="图鉴与设置"></button>
      </div>
    `;
    document.getElementById('meta-title-start').onclick = () => {
      A.unlock(); A.playSfx('click'); A.playBgm('prep');
      showScreen('campaign');
    };
    document.getElementById('meta-title-codex').onclick = () => {
      A.unlock(); A.playSfx('click'); A.playBgm('prep');
      showScreen('codex');
    };
  }

  // ===== 2. 6-Stage Campaign World Map (Dynamic Shadow-Fog / Sunlit Dual-Layer + Crisp Status Badges) =====
  const CAMP_ICONS = {
    lock:     'assets/ui/ui_map_lock.png?v=35',
    lockBoss: 'assets/ui/ui_map_lock_boss.png?v=35',
    open:     'assets/ui/ui_map_open.png?v=35',
    cleared:  'assets/ui/ui_map_cleared.png?v=35',
    selected: 'assets/ui/ui_map_selected.png?v=35',
    starLit:  'assets/ui/ui_map_star_lit.png?v=35',
    starDim:  'assets/ui/ui_map_star_dim.png?v=35',
  };

  function launchCampaignStage() {
    const targetId = Math.min(M.unlockedStage || 1, Math.max(1, M.selectedStage || 1));
    M.selectedStage = targetId;
    persist();
    A.unlock();
    A.playSfx('levelup', 0.55);
    showScreen('game');
    if (window.__KR_SLOT__ && window.__KR_SLOT__.startCampaignRun) {
      window.__KR_SLOT__.startCampaignRun(M.selectedStage, M.selectedDiff);
    }
  }

  function syncCampaignView(layer, opts = {}) {
    const { redrawCanvas = false, popStageId = null, shakeStageId = null, burstStageId = null } = opts;
    const screen = layer.querySelector('.screen-campaign');
    if (!screen) return;

    const unlockedMax = Math.max(1, Math.min(6, M.unlockedStage || 1));
    if (!viewStageId || viewStageId < 1 || viewStageId > 6) viewStageId = M.selectedStage || 1;
    const st = D.STAGES.find((s) => s.id === viewStageId) || D.STAGES[0];
    const isViewingLocked = st.id > unlockedMax;
    const stage6Cleared = (M.stageStars[6] || 0) > 0;
    const canBuyTalent = hasAffordableTalent();

    const origEl = screen.querySelector('#camp-orig-val');
    if (origEl) origEl.textContent = String(M.originite);

    // Sync all 6 stage nodes in place (zero DOM flicker!)
    for (const s of D.STAGES) {
      const btn = screen.querySelector(`[data-stage="${s.id}"]`);
      if (!btn) continue;
      const unlocked = s.id <= unlockedMax;
      const stars = M.stageStars[s.id] || 0;
      const isCleared = unlocked && stars > 0;
      const isSelected = unlocked && s.id === viewStageId;
      const isInspectedLocked = !unlocked && s.id === viewStageId;

      btn.classList.toggle('is-open', unlocked && !isCleared);
      btn.classList.toggle('is-cleared', isCleared);
      btn.classList.toggle('is-locked', !unlocked);
      btn.classList.toggle('is-selected', isSelected);
      btn.classList.toggle('is-inspected-locked', isInspectedLocked);
      btn.setAttribute(
        'aria-label',
        unlocked
          ? `第${s.id}关 ${s.name}${isSelected ? '（已选中，再次点击开始）' : ''}`
          : `第${s.id}关 ${s.name}（未解锁，通关第${s.id - 1}关解锁）`,
      );

      // Pick icon for current state
      let iconSrc = CAMP_ICONS.open;
      let badgeCls = 'camp-badge-open';
      if (!unlocked) {
        iconSrc = s.isBossNode ? CAMP_ICONS.lockBoss : CAMP_ICONS.lock;
        badgeCls = 'camp-badge-lock';
      } else if (isSelected) {
        iconSrc = CAMP_ICONS.selected;
        badgeCls = 'camp-badge-selected';
      } else if (isCleared) {
        iconSrc = CAMP_ICONS.cleared;
        badgeCls = 'camp-badge-cleared';
      }

      const img = btn.querySelector('.camp-node-badge');
      if (img) {
        if (img.getAttribute('src') !== iconSrc) img.setAttribute('src', iconSrc);
        img.className = `camp-node-badge ${badgeCls}`;
      }

      // Ground glow aura for active selected unlocked stage or subtle cool inspect ring for locked preview
      const aura = btn.querySelector('.camp-node-aura');
      if (aura) {
        aura.className = `camp-node-aura${isSelected ? ' is-gold' : isInspectedLocked ? ' is-inspect' : ''}`;
      }

      // Crisp 3D stars row for all unlocked stages
      const starsWrap = btn.querySelector('.camp-node-stars');
      if (starsWrap) {
        if (unlocked) {
          starsWrap.style.display = 'flex';
          starsWrap.innerHTML = [1, 2, 3].map((idx) => (
            `<img class="camp-star-ico ${idx <= stars ? 'is-lit' : 'is-dim'}" src="${idx <= stars ? CAMP_ICONS.starLit : CAMP_ICONS.starDim}" alt="" />`
          )).join('');
        } else {
          starsWrap.style.display = 'none';
          starsWrap.innerHTML = '';
        }
      }

      // One-shot micro-animations (pop on select, shake on locked tap, radial burst on newly unlocked biome)
      if (popStageId === s.id) {
        btn.classList.remove('anim-pop');
        void btn.offsetWidth;
        btn.classList.add('anim-pop');
      }
      if (shakeStageId === s.id) {
        btn.classList.remove('anim-shake');
        void btn.offsetWidth;
        btn.classList.add('anim-shake');
      }
      if (burstStageId === s.id) {
        const oldBurst = btn.querySelector('.camp-unlock-burst');
        if (oldBurst) oldBurst.remove();
        const burst = document.createElement('span');
        burst.className = 'camp-unlock-burst';
        burst.addEventListener('animationend', () => burst.remove(), { once: true });
        btn.insertBefore(burst, btn.firstChild);
      }
    }

    // Bottom stage info panel
    const titleEl = screen.querySelector('#camp-stage-title');
    if (titleEl) {
      titleEl.classList.toggle('is-locked-preview', isViewingLocked);
      titleEl.textContent = isViewingLocked
        ? `🔒 第${st.id}关 · ${st.name}`
        : `第${st.id}关 · ${st.name}`;
    }
    const subEl = screen.querySelector('#camp-stage-sub');
    if (subEl) {
      subEl.classList.toggle('is-locked-preview', isViewingLocked);
      subEl.textContent = isViewingLocked
        ? `通关第${st.id - 1}关解锁 · Boss: ${st.bossName} · ${st.biomeMod ? st.biomeMod.name : ''}`
        : `${st.sub}`;
    }

    // Difficulty buttons
    for (const df of D.DIFFICULTIES) {
      const btn = screen.querySelector(`[data-diff="${df.id}"]`);
      if (!btn) continue;
      const locked = !!df.requireStage6 && !stage6Cleared;
      const active = M.selectedDiff === df.id && !locked;
      btn.disabled = locked;
      btn.classList.toggle('active', active);
      btn.classList.toggle('locked', locked);
      const nameEl = btn.querySelector('.camp-diff-name');
      if (nameEl) nameEl.textContent = `${locked ? '🔒 ' : ''}${df.name}`;
    }

    // Talent red dot
    const dotEl = screen.querySelector('#camp-talent-dot');
    if (dotEl) dotEl.style.display = canBuyTalent ? 'block' : 'none';

    // Bottom Play button (shows clear locked mask when previewing a locked stage)
    const playBtn = screen.querySelector('#camp-start-run');
    if (playBtn) {
      playBtn.classList.toggle('is-locked-stage', isViewingLocked);
      const lockOverlay = playBtn.querySelector('.camp-play-lock-mask');
      if (lockOverlay) {
        lockOverlay.style.display = isViewingLocked ? 'flex' : 'none';
        lockOverlay.textContent = isViewingLocked ? `🔒 需通关第${st.id - 1}关` : '';
      }
    }

    if (redrawCanvas) {
      drawCampaignLitLayer(screen.querySelector('#camp-lit-canvas'));
    }
  }

  function renderCampaign(layer, isEntering = false) {
    // Default focus to saved valid unlocked stage on screen entry
    if (isEntering || !layer.querySelector('.screen-campaign')) {
      viewStageId = Math.min(M.unlockedStage || 1, Math.max(1, M.selectedStage || 1));
    }

    if (!layer.querySelector('.screen-campaign')) {
      layer.innerHTML = `
        <div class="meta-screen screen-campaign${isEntering ? ' is-entering' : ''}">
          <canvas class="camp-lit-canvas" id="camp-lit-canvas" width="${CAMP_W}" height="${CAMP_H}"></canvas>
          <div class="camp-orig-val" id="camp-orig-val"></div>
          <button class="meta-hit camp-gear-hit" id="camp-to-title" title="返回标题页" aria-label="返回标题页"></button>
          ${D.STAGES.map((s) => `
            <button class="camp-node-hit" style="left:${s.x}%;top:${s.y}%" data-stage="${s.id}" type="button">
              <span class="camp-node-aura"></span>
              <img class="camp-node-badge" src="${CAMP_ICONS.lock}" alt="" draggable="false" />
              <span class="camp-node-stars"></span>
            </button>
          `).join('')}
          <div class="camp-stage-title" id="camp-stage-title"></div>
          <div class="camp-stage-sub" id="camp-stage-sub"></div>
          <div class="camp-diff-row">
            ${D.DIFFICULTIES.map((df) => `
              <button class="camp-diff-btn" data-diff="${df.id}" type="button">
                <div class="camp-diff-name">${df.name}</div>
                <div class="camp-diff-sub">${df.sub}</div>
              </button>
            `).join('')}
          </div>
          <button class="meta-hit camp-btn-talent" id="camp-open-talent" aria-label="源石天赋树" type="button">
            <span class="camp-red-dot" id="camp-talent-dot" style="display:none"></span>
          </button>
          <button class="meta-hit camp-btn-play" id="camp-start-run" aria-label="开始闯关" type="button">
            <span class="camp-play-lock-mask" style="display:none"></span>
          </button>
        </div>
      `;

      const screen = layer.querySelector('.screen-campaign');
      if (isEntering && screen) {
        screen.addEventListener('animationend', () => screen.classList.remove('is-entering'), { once: true });
      }

      document.getElementById('camp-to-title').onclick = () => {
        A.unlock(); A.playBgm('prep'); A.playSfx('click');
        showScreen('title');
      };

      layer.querySelectorAll('[data-stage]').forEach((btn) => {
        btn.onclick = () => {
          const sid = Number(btn.dataset.stage);
          const unlockedMax = Math.max(1, Math.min(6, M.unlockedStage || 1));
          A.unlock();
          A.playBgm('prep');
          if (sid > unlockedMax) {
            // Direct click on locked stage: preview its details + shake padlock!
            viewStageId = sid;
            A.playSfx('click', 0.45);
            syncCampaignView(layer, { redrawCanvas: false, shakeStageId: sid });
            return;
          }
          if (viewStageId === sid && M.selectedStage === sid) {
            // Second direct click on already-selected unlocked stage launches immediately!
            launchCampaignStage();
            return;
          }
          M.selectedStage = sid;
          viewStageId = sid;
          persist();
          A.playSfx('click', 0.72);
          syncCampaignView(layer, { redrawCanvas: false, popStageId: sid });
        };
      });

      layer.querySelectorAll('[data-diff]').forEach((btn) => {
        btn.onclick = () => {
          if (btn.disabled) return;
          M.selectedDiff = btn.dataset.diff;
          persist();
          A.unlock(); A.playBgm('prep'); A.playSfx('click');
          syncCampaignView(layer, { redrawCanvas: false });
        };
      });

      document.getElementById('camp-open-talent').onclick = () => {
        A.unlock(); A.playBgm('prep'); A.playSfx('click');
        showScreen('talent');
      };

      document.getElementById('camp-start-run').onclick = () => {
        const unlockedMax = Math.max(1, Math.min(6, M.unlockedStage || 1));
        if (viewStageId > unlockedMax) {
          A.unlock(); A.playSfx('click', 0.4);
          syncCampaignView(layer, { redrawCanvas: false, shakeStageId: viewStageId });
          return;
        }
        launchCampaignStage();
      };
    }

    const burstId = justUnlockedStageId;
    justUnlockedStageId = null;
    syncCampaignView(layer, { redrawCanvas: true, burstStageId: burstId });
  }

  // ===== 3. Originite Meta Talent Tree (Dynamic Unlit/Lit Dual-Layer Compositing) =====
  const TAL_SEL_HEX_SVG = `
    <svg class="tal-sel-hex" viewBox="0 0 100 112" aria-hidden="true">
      <polygon points="50,3 96,29 96,83 50,109 4,83 4,29" />
    </svg>
  `;

  function syncTalentView(layer, opts = {}) {
    const { redrawCanvas = false, burstTalentId = null } = opts;
    const screen = layer.querySelector('.screen-talent');
    if (!screen) return;

    const cur = D.TALENTS.find((t) => t.id === selectedTalentId) || D.TALENTS[0];
    const curLv = getTalentLv(cur.id);
    const maxed = curLv >= cur.maxLv;
    const unlocked = isTalentUnlocked(cur);
    const cost = maxed ? 0 : cur.costs[curLv];
    const canBuy = !maxed && unlocked && M.originite >= cost;
    const now = Date.now();

    const origEl = screen.querySelector('#tal-orig-val');
    if (origEl) origEl.textContent = String(M.originite);

    for (const t of D.TALENTS) {
      const btn = screen.querySelector(`[data-tid="${t.id}"]`);
      if (!btn) continue;
      const lv = getTalentLv(t.id);
      const unl = isTalentUnlocked(t);
      const isLit = lv > 0;
      const isSel = t.id === cur.id;
      const isAffordable = !isLit && unl && M.originite >= t.costs[0];
      const justLit = t.id === lastLitTalentId && (now - lastLitAt) < 700;

      btn.classList.toggle('is-selected', isSel);
      btn.classList.toggle('is-lit', isLit);
      btn.classList.toggle('is-unlit', !isLit);
      btn.classList.toggle('is-locked', !unl);
      btn.classList.toggle('is-affordable', isAffordable);
      btn.classList.toggle('just-lit', justLit);
      btn.setAttribute('aria-label', `${t.name} ${isLit ? '已点亮' : '未点亮'}`);

      const existingHex = btn.querySelector('.tal-sel-hex');
      if (isSel && !existingHex) {
        btn.insertAdjacentHTML('afterbegin', TAL_SEL_HEX_SVG);
      } else if (!isSel && existingHex) {
        existingHex.remove();
      }

      const existingBurst = btn.querySelector('.tal-lit-burst');
      if (burstTalentId === t.id) {
        if (existingBurst) existingBurst.remove();
        const burst = document.createElement('span');
        burst.className = 'tal-lit-burst';
        burst.addEventListener('animationend', () => burst.remove(), { once: true });
        btn.insertBefore(burst, btn.firstChild);
      } else if (!justLit && existingBurst) {
        existingBurst.remove();
      }

      const lvTag = btn.querySelector('.tal-lv-tag');
      if (lvTag) {
        const tagState = lv >= t.maxLv ? 'is-max' : isLit ? 'is-lit' : !unl ? 'is-locked' : isAffordable ? 'is-ready' : '';
        lvTag.className = `tal-lv-tag ${tagState}`.trim();
        lvTag.textContent = `${lv}/${t.maxLv}`;
      }
    }

    const nameEl = screen.querySelector('#tal-detail-name');
    if (nameEl) {
      nameEl.innerHTML = `${cur.name} <span>(Lv.${curLv}/${cur.maxLv}${curLv > 0 ? ' · 已点亮' : ' · 未点亮'})</span>`;
    }
    const descEl = screen.querySelector('#tal-detail-desc');
    if (descEl) descEl.textContent = cur.desc;

    const upBtn = screen.querySelector('#tal-upgrade');
    if (upBtn) {
      upBtn.disabled = !canBuy;
      upBtn.classList.toggle('is-disabled', !canBuy);
      upBtn.innerHTML = maxed
        ? `<span>已满级</span>`
        : !unlocked
          ? `<span>需先解锁前置</span>`
          : `<div class="tal-cost-row"><img src="assets/icons/icon_originite.png?v=18" /><span>${cost}</span></div><div class="tal-cost-sub">${curLv === 0 ? '点亮天赋' : '继续升级'}</div>`;
    }

    if (redrawCanvas) {
      drawTalentLitLayer(screen.querySelector('#tal-lit-canvas'));
    }
  }

  function renderTalent(layer, isEntering = false) {
    if (!layer.querySelector('.screen-talent')) {
      layer.innerHTML = `
        <div class="meta-screen screen-talent${isEntering ? ' is-entering' : ''}">
          <canvas class="tal-lit-canvas" id="tal-lit-canvas" width="${TALENT_W}" height="${TALENT_H}"></canvas>
          <button class="meta-hit tal-back-hit" id="tal-back" aria-label="返回"></button>
          <div class="tal-orig-val" id="tal-orig-val"></div>
          ${D.TALENTS.map((t) => `
            <button class="tal-node-hit" style="left:${t.x}%;top:${t.y}%" data-tid="${t.id}">
              <span class="tal-lv-tag"></span>
            </button>
          `).join('')}
          <div class="tal-detail-box">
            <div class="tal-detail-name" id="tal-detail-name"></div>
            <div class="tal-detail-desc" id="tal-detail-desc"></div>
          </div>
          <button class="tal-upgrade-btn" id="tal-upgrade"></button>
        </div>
      `;

      const screen = layer.querySelector('.screen-talent');
      if (isEntering && screen) {
        screen.addEventListener('animationend', () => screen.classList.remove('is-entering'), { once: true });
      }

      document.getElementById('tal-back').onclick = () => { A.playSfx('click'); showScreen('campaign'); };
      layer.querySelectorAll('[data-tid]').forEach((btn) => {
        btn.onclick = () => {
          if (selectedTalentId === btn.dataset.tid) return;
          selectedTalentId = btn.dataset.tid;
          A.playSfx('click');
          syncTalentView(layer, { redrawCanvas: false });
        };
      });
      const upBtn = document.getElementById('tal-upgrade');
      if (upBtn) {
        upBtn.onclick = () => {
          const cur = D.TALENTS.find((t) => t.id === selectedTalentId) || D.TALENTS[0];
          const curLv = getTalentLv(cur.id);
          const maxed = curLv >= cur.maxLv;
          const unlocked = isTalentUnlocked(cur);
          const cost = maxed ? 0 : cur.costs[curLv];
          if (maxed || !unlocked || M.originite < cost) return;
          M.originite -= cost;
          M.talents[cur.id] = curLv + 1;
          lastLitTalentId = cur.id;
          lastLitAt = Date.now();
          persist();
          A.unlock(); A.playBgm('prep'); A.playSfx('upgrade', 0.65);
          syncTalentView(layer, { redrawCanvas: true, burstTalentId: cur.id });
        };
      }
    }

    syncTalentView(layer, { redrawCanvas: true });
  }

  // ===== 4. Army Codex (1:1 bg_codex.jpg) =====
  function getCodexEntries() {
    if (codexTab === 'units') {
      const unitGradeMap = {
        spearman: 'normal',
        paladin: 'normal',
        ranger: 'normal',
        wizard: 'advanced',
        knight: 'advanced',
        assassin: 'advanced',
        dwarf_bulwark: 'rare',
        dwarf_cannoneer: 'rare',
        dragon_halberdier: 'rare',
        necromancer: 'rare',
        archpriest: 'rare',
        gryphon_rider: 'rare',
        berserker: 'rare',
        leg_seraph_guard: 'legendary',
        leg_venom_hunter: 'legendary',
        leg_spartan: 'legendary',
        leg_pyromancer: 'legendary',
        leg_centaur: 'legendary',
        leg_shadow_ninja: 'legendary',
        fusion_spellblade: 'legendary',
        fusion_stormrider: 'legendary',
        fusion_reaper: 'legendary',
        fusion_starbow: 'legendary',
        fusion_inquisitor: 'legendary',
        fusion_dragonlord: 'legendary',
        jester_chaos: 'legendary',
        prism_paladin: 'prism',
        prism_ranger: 'prism',
        prism_spearman: 'prism',
        prism_wizard: 'prism',
        prism_knight: 'prism',
        prism_assassin: 'prism',
      };
      const gradeNames = { normal: '普通', advanced: '进阶', rare: '稀有·异化', legendary: '传说·融合', prism: '棱镜' };
      const unitOrder = [
        'paladin', 'ranger', 'spearman', 'wizard', 'knight', 'assassin',
        'dwarf_bulwark', 'dwarf_cannoneer', 'dragon_halberdier', 'necromancer', 'archpriest', 'gryphon_rider', 'berserker',
        'leg_seraph_guard', 'leg_venom_hunter', 'leg_spartan', 'leg_pyromancer', 'leg_centaur', 'leg_shadow_ninja',
        'fusion_spellblade', 'fusion_stormrider', 'fusion_reaper', 'fusion_starbow', 'fusion_inquisitor', 'fusion_dragonlord', 'jester_chaos',
        'prism_paladin', 'prism_ranger', 'prism_spearman', 'prism_wizard', 'prism_knight', 'prism_assassin',
      ];
      const orderedUnits = unitOrder
        .map((id) => D.ALLY_CLASSES[id])
        .filter(Boolean);
      const list = orderedUnits.map((u) => {
        const g = unitGradeMap[u.id] || 'advanced';
        const gInfo = D.GRADES[g] || D.GRADES.advanced;
        const recipe = (D.FUSION_RECIPES || []).find((r) => r.result === u.id);
        const impMeta = D.IMPRINTS[u.imprint.id];
        const famSym = u.baseFamily && D.SYMBOLS[u.baseFamily] ? D.SYMBOLS[u.baseFamily].name : null;
        return {
          id: u.id,
          kind: 'unit',
          name: u.name,
          shortName: u.name.replace('棱镜·', ''),
          img: `assets/units/static/${u.sprite}.png?v=19`,
          role: u.role,
          dmgType: u.dmgType,
          sets: u.sets || [],
          isElite: !!u.isElite,
          isFusion: !!u.isFusion,
          grade: g,
          gradeLabel: gradeNames[g] || '进阶',
          slots: gInfo.slots,
          hp: u.hp,
          atk: u.atk,
          spd: u.spd.toFixed(2),
          scrollText: recipe
            ? `融合: ${D.ALLY_CLASSES[recipe.a].name}+${D.ALLY_CLASSES[recipe.b].name} · ${u.imprint.name}`
            : (u.isElite && famSym
                ? `[${famSym}]异化 · ${u.imprint.desc}`
                : `专属印记: ${u.imprint.name}（${u.imprint.desc}）`),
          scrollIcon: impMeta ? `assets/icons/${impMeta.icon}.png?v=18` : 'assets/icons/imp_majesty.png?v=18',
          subLine: `2★转职: ${u.branches.map((b) => b.name).join(' / ')}`,
        };
      });
      if (codexFilter === 'melee') return list.filter((x) => x.role === 'melee');
      if (codexFilter === 'ranged') return list.filter((x) => x.role === 'ranged');
      if (codexFilter === 'elite') return list.filter((x) => x.isElite);
      if (codexFilter === 'fusion') return list.filter((x) => x.isFusion);
      if (codexFilter === 'prism') return list.filter((x) => x.grade === 'prism');
      return list;
    }
    if (codexTab === 'imprints') {
      const tierNames = { normal: '基础', advanced: '进阶', rare: '稀有', legendary: '传说', prism: '棱镜' };
      const list = Object.values(D.IMPRINTS).map((im) => ({
        id: im.id,
        kind: 'imprint',
        name: im.name,
        shortName: im.name,
        sets: im.sets || [],
        img: `assets/icons/${im.icon}.png?v=18`,
        grade: im.tier || 'rare',
        gradeLabel: `${tierNames[im.tier] || '稀有'}印记`,
        topLeft: '印记上限 Lv.5',
        topRight: `${tierNames[im.tier] || '稀有'}档`,
        scrollText: typeof im.desc === 'function' ? `Lv.1: ${im.desc(1)}` : im.desc,
        scrollIcon: `assets/icons/${im.icon}.png?v=18`,
        subLine: typeof im.desc === 'function' ? `满级 Lv.5: ${im.desc(5)}` : '吞噬继承升级',
      }));
      if (codexFilter !== 'all') return list.filter((x) => x.grade === codexFilter);
      return list;
    }
    if (codexTab === 'items') {
      const rNames = { normal: '普通', advanced: '进阶', rare: '稀有', legendary: '传说' };
      const list = D.SHOP_ITEMS.map((it) => ({
        id: it.id,
        kind: 'item',
        name: it.name,
        shortName: it.name,
        sets: it.sets || [],
        img: `assets/icons/${it.icon}.png?v=18`,
        grade: it.rarity || 'rare',
        gradeLabel: rNames[it.rarity] || '稀有',
        topLeft: `军需售价 ${it.cost} 精华`,
        topRight: it.consumable ? '即时消耗 · 不占包' : '全局生效',
        scrollText: it.desc,
        scrollIcon: 'assets/icons/icon_essence.png?v=18',
        subLine: it.consumable ? '军需商店购买即刻生效，背包满格亦可购买' : '军需商店采购 · 最多可装备 8 件（天赋解锁）',
      }));
      if (codexFilter !== 'all') return list.filter((x) => x.grade === codexFilter);
      return list;
    }
    const rNames = { normal: '普通', advanced: '进阶', rare: '稀有', legendary: '传说' };
    const list = D.CORES.map((c) => ({
      id: c.id,
      kind: 'core',
      name: c.name,
      shortName: c.name,
      sets: c.sets || [],
      img: `assets/icons/${c.icon}.png?v=18`,
      grade: c.rarity || 'rare',
      gradeLabel: `${rNames[c.rarity] || '稀有'}核心`,
      topLeft: '轮盘符文核心',
      topRight: '5/15/25 抽觉醒',
      scrollText: c.desc,
      scrollIcon: `assets/icons/${c.icon}.png?v=18`,
      subLine: '每局累计拉杆达里程碑时三选一永久生效',
    }));
    if (codexFilter !== 'all') return list.filter((x) => x.grade === codexFilter);
    return list;
  }

  function renderCodex(layer, isEntering = false) {
    const entries = getCodexEntries();
    if (!codexSelectedId || !entries.some((e) => e.id === codexSelectedId)) {
      codexSelectedId = entries[0] ? entries[0].id : null;
    }
    const sel = entries.find((e) => e.id === codexSelectedId) || entries[0];
    const totalCount = Object.keys(D.ALLY_CLASSES).length + Object.keys(D.IMPRINTS).length + D.SHOP_ITEMS.length + D.CORES.length;

    const tabDefs = [
      { id: 'units',    label: '兵种', icon: 'assets/icons/icon_helmet.png?v=18' },
      { id: 'imprints', label: '印记', icon: 'assets/icons/icon_shield.png?v=18' },
      { id: 'items',    label: '道具', icon: 'assets/icons/item_peddler.png?v=18' },
      { id: 'cores',    label: '核心', icon: 'assets/icons/icon_originite.png?v=18' },
    ];

    const filterDefs = codexTab === 'units'
      ? [
          { id: 'all',    label: '全部' },
          { id: 'melee',  label: '近战', icon: 'assets/icons/icon_shield.png?v=18' },
          { id: 'ranged', label: '远程', icon: 'assets/icons/icon_bow.png?v=18' },
          { id: 'elite',  label: '异化', icon: 'assets/icons/icon_helmet.png?v=18' },
          { id: 'fusion', label: '融合', icon: 'assets/icons/icon_originite.png?v=18' },
          { id: 'prism',  label: '棱镜', icon: 'assets/icons/imp_majesty.png?v=18' },
        ]
      : (codexTab === 'imprints'
          ? [
              { id: 'all', label: '全部' },
              { id: 'normal', label: '基础' },
              { id: 'advanced', label: '进阶' },
              { id: 'rare', label: '稀有' },
              { id: 'legendary', label: '传说' },
              { id: 'prism', label: '棱镜' },
            ]
          : [
              { id: 'all', label: '全部' },
              { id: 'normal', label: '普通' },
              { id: 'advanced', label: '进阶' },
              { id: 'rare', label: '稀有' },
              { id: 'legendary', label: '传说' },
            ]);

    layer.innerHTML = `
      <div class="meta-screen screen-codex${isEntering ? ' is-entering' : ''}">
        <button class="meta-hit cdx-back-hit" id="cdx-back" aria-label="返回"></button>
        <div class="cdx-count">已收集 ${totalCount}/${totalCount}</div>
        <div class="cdx-tabs">
          ${tabDefs.map((t) => `
            <button class="cdx-tab-hit ${codexTab === t.id ? 'active' : ''}" data-ctab="${t.id}">
              ${codexTab === t.id ? `<img src="${t.icon}" /><span>${t.label}</span>` : ''}
            </button>
          `).join('')}
        </div>
        <div class="cdx-filters">
          ${filterDefs.map((f) => `
            <button class="cdx-fbtn ${codexFilter === f.id ? 'active' : ''}" data-cfilt="${f.id}">
              ${f.icon ? `<img src="${f.icon}" />` : ''}<span>${f.label}</span>
            </button>
          `).join('')}
        </div>
        <div class="cdx-grid">
          ${entries.map((e) => `
            <button class="cdx-card grade-${e.grade} ${sel && sel.id === e.id ? 'is-selected' : ''}" data-cid="${e.id}">
              <div class="cdx-card-art">
                <img src="${e.img}" />
              </div>
              <div class="cdx-card-ribbon">
                <span>${e.shortName}</span>
                ${e.grade === 'prism' ? `<img class="cdx-prism-gem" src="assets/icons/icon_originite.png?v=18" />` : ''}
              </div>
            </button>
          `).join('')}
        </div>
        ${sel ? `
          <div class="cdx-detail-avatar"><img src="${sel.img}" /></div>
          <div class="cdx-detail-left">
            <div class="cdx-detail-name">${sel.shortName}</div>
            <div class="cdx-grade-pill grade-${sel.grade}">${sel.gradeLabel}</div>
          </div>
          <div class="cdx-detail-right">
            <div class="cdx-detail-toprow">
              ${sel.kind === 'unit'
                ? `<span class="cdx-slot-lbl">${sel.slots} 印记槽</span>
                   <span class="cdx-slot-dots">${Array.from({ length: sel.slots }).map(() => '<i class="cdx-slot-ring"></i>').join('')}</span>`
                : `<span class="cdx-slot-lbl">${sel.topLeft}</span>
                   <span class="cdx-slot-meta">${sel.topRight}</span>`}
              ${(sel.sets || []).map((sid) => {
                const sm = (D.SETS || []).find((x) => x.id === sid);
                return sm ? `<span class="set-mini-chip" style="--set-col:${sm.color}">${sm.emoji}${sm.short}</span>` : '';
              }).join('')}
            </div>
            <div class="cdx-detail-scroll">
              <img class="cdx-scroll-ico" src="${sel.scrollIcon}" />
              <span class="cdx-scroll-txt">${sel.scrollText}</span>
            </div>
            <div class="cdx-detail-stats">
              ${sel.kind === 'unit'
                ? `<span class="cdx-st"><img src="assets/icons/icon_heart.png?v=18" />${sel.hp}</span>
                   <span class="cdx-st"><img src="assets/icons/icon_daggers.png?v=18" />${sel.atk}</span>
                   <span class="cdx-st cdx-st-spd">⚡${sel.spd}</span>
                   <span class="cdx-st-br">${sel.subLine.replace('2★转职: ', '')}</span>`
                : `<span class="cdx-st-sub">${sel.subLine}</span>`}
            </div>
          </div>
        ` : ''}
      </div>
    `;

    document.getElementById('cdx-back').onclick = () => { A.playSfx('click'); showScreen('title'); };
    layer.querySelectorAll('[data-ctab]').forEach((b) => {
      b.onclick = () => {
        codexTab = b.dataset.ctab;
        codexFilter = 'all';
        codexSelectedId = null;
        A.playSfx('click');
        renderCodex(layer);
      };
    });
    layer.querySelectorAll('[data-cfilt]').forEach((b) => {
      b.onclick = () => {
        codexFilter = b.dataset.cfilt;
        codexSelectedId = null;
        A.playSfx('click');
        renderCodex(layer);
      };
    });
    layer.querySelectorAll('[data-cid]').forEach((b) => {
      b.onclick = () => {
        codexSelectedId = b.dataset.cid;
        A.playSfx('click');
        renderCodex(layer);
      };
    });
  }

  return {
    M,
    showScreen,
    getBonuses,
    recordRunResult,
    getCurrentScreen: () => currentScreen,
  };
})();
