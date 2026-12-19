(() => {
  'use strict';

  const D = window.GameData;
  const A = window.AudioMgr;

  // Logical 9:16 coordinate space
  const LW = 720;
  const LH = 1280;
  const IS_MOBILE = (
    (typeof navigator !== 'undefined' && /iPhone|iPad|iPod|Android|Mobile/i.test(navigator.userAgent)) ||
    (typeof window !== 'undefined' && navigator.maxTouchPoints > 0 && Math.min(window.innerWidth, window.innerHeight) <= 560)
  );
  // Logical canvas 720x1280 is already ~1.85x a 390px phone CSS viewport:
  // 1.15x on mobile => 828x1472 (~2.12x effective Retina CSS DPR, 41% less GPU fill-rate & RAM).
  const RENDER_DPR = IS_MOBILE
    ? Math.min(1.15, window.devicePixelRatio || 1)
    : Math.min(1.5, window.devicePixelRatio || 1);
  const snapPx = (v) => Math.round(v * RENDER_DPR) / RENDER_DPR;
  const UNIT_DRAW_BASE = 98; // Global combat unit render size baseline (scaled down ~17% from 118 / ~29% from 138)
  const UNIT_SIZE_SCALE = UNIT_DRAW_BASE / 138;
  // Per-sheet visual fill normalization so units never shrink or pop between static/run/attack animations
  const SHEET_SCALE_FIX = {
    ally_dragon_halberdier_run: 1.09,
    ally_dragon_halberdier_attack: 1.24,
    ally_gryphon_rider_run: 1.20,
    ally_gryphon_rider_attack: 1.22,
    ally_dwarf_bulwark_attack: 1.08,
    ally_dwarf_cannoneer_run: 1.08,
    ally_dwarf_cannoneer_attack: 1.10,
    ally_archpriest_attack: 1.29,
    ally_prism_ranger_attack: 1.45,
    ally_prism_ranger_death: 1.06,
    ally_prism_spearman_attack: 1.11,
    ally_prism_spearman_death: 1.06,
    ally_prism_wizard_attack: 1.47,
    ally_prism_knight_idle: 1.07,
    ally_prism_knight_run: 1.07,
    ally_prism_knight_attack: 1.08,
    ally_prism_knight_death: 1.07,
    ally_prism_assassin_attack: 1.17,
    ally_leg_seraph_guard_attack: 1.16,
    ally_leg_venom_hunter_attack: 1.43,
    ally_leg_spartan_attack: 1.21,
    ally_leg_pyromancer_attack: 1.10,
    ally_leg_centaur_attack: 1.20,
    enemy_gargoyle_idle: 1.08,
    enemy_gargoyle_run: 1.08,
    enemy_gargoyle_attack: 1.24,
    enemy_gargoyle_death: 1.08,
    enemy_blight_necro_attack: 1.30,
    enemy_ogre_crusher_attack: 1.20,
    enemy_orc_shielder_run: 1.02,
    enemy_orc_shielder_attack: 1.02,
    enemy_shadow_stalker_run: 1.06,
    enemy_shadow_stalker_attack: 1.06,
    boss_abyss_lord_idle: 1.05,
    boss_abyss_lord_run: 1.08,
    boss_abyss_lord_attack: 1.08,
    boss_abyss_lord_death: 1.13,
    summon_skeleton_attack: 1.18,
    summon_stone_golem_attack: 1.24,
  };

  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  const screenLayer = document.getElementById('screen-layer');
  const modalBackdrop = document.getElementById('modal-backdrop');
  const modalPanel = document.getElementById('modal-panel');
  const bannerToast = document.getElementById('banner-toast');

  canvas.width = Math.round(LW * RENDER_DPR);
  canvas.height = Math.round(LH * RENDER_DPR);
  ctx.setTransform(RENDER_DPR, 0, 0, RENDER_DPR, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'low';

  // ===== Asset Manifest & Loader =====
  const ASSET_LIST = {
    bg_stage1: 'assets/maps/bg_stage1_elwynn_battle.jpg',
    bg_stage2: 'assets/maps/bg_stage2_duskwood.jpg',
    bg_stage3: 'assets/maps/bg_stage3_redridge.jpg',
    bg_stage4: 'assets/maps/bg_stage4_swamp.jpg',
    bg_stage5: 'assets/maps/bg_stage5_hellfire.jpg',
    bg_stage6: 'assets/maps/bg_stage6_void.jpg',
    ui_chassis: 'assets/ui/ui_slot_deck.png',
    ui_hud_pill: 'assets/ui/ui_hud_pill.png',
    ui_modal_box: 'assets/ui/ui_modal_box.png',
    ui_tab_stats: 'assets/ui/ui_tab_stats.png',
    ui_tab_shop: 'assets/ui/ui_tab_shop.png',
    ui_tab_quest: 'assets/ui/ui_tab_quest.png',
    ui_nudge_glow: 'assets/ui/ui_nudge_btn_glow.png',
    ui_chain_lock: 'assets/ui/ui_combat_chain_lock.png',
    ui_wave_pill: 'assets/ui/ui_wave_pill.png',
    ui_wave_prep_box: 'assets/ui/ui_wave_prep_box.png',
    ui_ribbon: 'assets/ui/ui_ribbon_banner.png',
    ui_portrait_ring: 'assets/ui/ui_portrait_ring.png',
    ui_next_wave_red: 'assets/ui/ui_next_wave_red.png',
    ui_dps_pill: 'assets/ui/ui_dps_pill.png',
    ui_shop_frame: 'assets/ui/ui_shop_frame.png',
    ui_shop_card_rare: 'assets/ui/ui_shop_card_rare.png',
    ui_shop_card_legendary: 'assets/ui/ui_shop_card_legendary.png',
    ui_shop_card_advanced: 'assets/ui/ui_shop_card_advanced.png',
    ui_shop_reroll_btn: 'assets/ui/ui_shop_reroll_btn.png',
    ui_shop_slot: 'assets/ui/ui_shop_slot.png',
    ui_absorb_frame: 'assets/ui/ui_absorb_frame.png',
    ui_absorb_btn_purple: 'assets/ui/ui_absorb_btn_purple.png',
    ui_absorb_btn_gold: 'assets/ui/ui_absorb_btn_gold.png',
    ui_btn_emerald: 'assets/ui/ui_btn_emerald.png',
    ui_btn_crimson: 'assets/ui/ui_btn_crimson.png',
    ui_rune_slot: 'assets/ui/ui_rune_slot.png',
    ui_rune_slot_locked: 'assets/ui/ui_rune_slot_locked.png',
    ui_rune_slot_check: 'assets/ui/ui_rune_slot_check.png',
    ui_field_bubble: 'assets/ui/ui_field_bubble.png',
    ui_fusion_altar_tray: 'assets/ui/ui_fusion_altar_tray.png',
    ui_crest_victory: 'assets/ui/ui_crest_victory.png',
    ui_crest_defeat: 'assets/ui/ui_crest_defeat.png',
    ui_victory_frame: 'assets/ui/ui_victory_frame.png',
    ui_defeat_frame: 'assets/ui/ui_defeat_frame.png',
    ui_core_card_rare: 'assets/ui/ui_core_card_rare.png',
    ui_core_card_legendary: 'assets/ui/ui_core_card_legendary.png',
    ui_core_card_advanced: 'assets/ui/ui_core_card_advanced.png',
    ui_promo_card_blue: 'assets/ui/ui_promo_card_blue.png',
    ui_promo_card_gold: 'assets/ui/ui_promo_card_gold.png',
    ui_promo_fork_arrows: 'assets/ui/ui_promo_fork_arrows.png',
    ui_quest_frame: 'assets/ui/ui_quest_frame.png',
    ui_quest_claim_btn: 'assets/ui/ui_quest_claim_btn.png',
    ui_dps_frame: 'assets/ui/ui_dps_frame.png',
    ui_prism_banner: 'assets/ui/ui_prism_banner.png',
    ui_boss_banner: 'assets/ui/ui_boss_banner.png',
    icon_shield: 'assets/icons/icon_shield.png',
    icon_bow: 'assets/icons/icon_bow.png',
    icon_spear: 'assets/icons/icon_spear.png',
    icon_wizard_hat: 'assets/icons/icon_wizard_hat.png',
    icon_horse: 'assets/icons/icon_horse.png',
    icon_daggers: 'assets/icons/icon_daggers.png',
    icon_jester: 'assets/icons/icon_jester.png',
    icon_gold: 'assets/icons/icon_gold.png',
    icon_heart: 'assets/icons/icon_heart.png',
    icon_essence: 'assets/icons/icon_essence.png',
    icon_originite: 'assets/icons/icon_originite.png',
    icon_boss_skull: 'assets/icons/icon_boss_skull.png',
    icon_helmet: 'assets/icons/icon_helmet.png',
    item_peddler: 'assets/icons/item_peddler.png',
    item_boomerang: 'assets/icons/item_boomerang.png',
    item_aegis_seal: 'assets/icons/item_aegis_seal.png',
    item_unity_neck: 'assets/icons/item_unity_neck.png',
    item_swift_boot: 'assets/icons/item_swift_boot.png',
    item_exec_blade: 'assets/icons/item_exec_blade.png',
    imp_buildup: 'assets/icons/imp_buildup.png',
    imp_volley: 'assets/icons/imp_volley.png',
    imp_pierce: 'assets/icons/imp_pierce.png',
    imp_transfer: 'assets/icons/imp_transfer.png',
    imp_overdrive: 'assets/icons/imp_overdrive.png',
    imp_relentless: 'assets/icons/imp_relentless.png',
    imp_majesty: 'assets/icons/imp_majesty.png',
    imp_meteor: 'assets/icons/imp_meteor.png',
    imp_earthquake: 'assets/icons/imp_earthquake.png',
    imp_timeless: 'assets/icons/imp_timeless.png',
    imp_chill: 'assets/icons/imp_chill.png',
    core_torch: 'assets/icons/core_torch.png',
    core_clover: 'assets/icons/core_clover.png',
    core_double_ledger: 'assets/icons/core_double_ledger.png',
    core_ban_stamp: 'assets/icons/core_ban_stamp.png',
    core_twisted_bell: 'assets/icons/core_twisted_bell.png',
    core_x2_lever: 'assets/icons/core_x2_lever.png',
    core_war_horn: 'assets/icons/core_war_horn.png',
    core_chalice: 'assets/icons/core_chalice.png',
    item_frost_orb: 'assets/icons/item_frost_orb.png',
    item_shred_axe: 'assets/icons/item_shred_axe.png',
    item_holy_fruit: 'assets/icons/item_holy_fruit.png',
    item_blast_shield: 'assets/icons/item_blast_shield.png',
    item_evolution_stone: 'assets/icons/item_evolution_stone.png',
    item_mythic_scroll: 'assets/icons/item_mythic_scroll.png',
  };

  const UNIT_KEYS = [
    'ally_paladin', 'ally_ranger', 'ally_spearman', 'ally_wizard', 'ally_knight', 'ally_assassin',
    'ally_prism_paladin', 'enemy_goblin', 'enemy_orc_grunt', 'enemy_wolf_rider', 'enemy_orc_shaman', 'boss_orc_warlord',
  ];
  const ELITE_ANIM_KEYS = [
    'ally_dwarf_bulwark', 'ally_dwarf_cannoneer', 'ally_dragon_halberdier',
    'ally_necromancer', 'ally_gryphon_rider', 'ally_berserker',
    'ally_fusion_spellblade', 'ally_fusion_stormrider', 'ally_fusion_reaper',
    'ally_fusion_starbow', 'ally_fusion_inquisitor', 'ally_fusion_dragonlord',
    'enemy_goblin_bomber', 'enemy_orc_shielder', 'enemy_shadow_stalker',
    'enemy_blight_necro', 'enemy_ogre_crusher', 'boss_abyss_lord',
    'summon_skeleton', 'summon_stone_golem',
    'ally_archpriest', 'enemy_gargoyle', 'enemy_beholder_eye',
    'ally_prism_ranger', 'ally_prism_spearman', 'ally_prism_wizard',
    'ally_prism_knight', 'ally_prism_assassin', 'ally_jester_chaos',
    'ally_leg_seraph_guard', 'ally_leg_venom_hunter', 'ally_leg_spartan',
    'ally_leg_pyromancer', 'ally_leg_centaur', 'ally_leg_shadow_ninja',
  ];
  const ELITE_IDLE_DEATH_KEYS = [
    ...ELITE_ANIM_KEYS,
  ];
  const ELITE_STATIC_KEYS = [
    ...ELITE_ANIM_KEYS,
  ];
  const SKILL_UNIT_KEYS = new Set([
    'ally_prism_paladin', 'boss_orc_warlord', 'ally_wizard',
    'enemy_orc_shaman', 'ally_paladin', 'ally_ranger',
  ]);
  for (const uk of UNIT_KEYS) {
    ASSET_LIST[`${uk}_static`] = `assets/units/static/${uk}.png`;
    ASSET_LIST[`${uk}_idle`] = `assets/units/anim/${uk}_idle.png`;
    ASSET_LIST[`${uk}_run`] = `assets/units/anim/${uk}_run.png`;
    ASSET_LIST[`${uk}_attack`] = `assets/units/anim/${uk}_attack.png`;
    ASSET_LIST[`${uk}_death`] = `assets/units/anim/${uk}_death.png`;
    if (SKILL_UNIT_KEYS.has(uk)) {
      ASSET_LIST[`${uk}_skill`] = `assets/units/anim/${uk}_skill.png`;
    }
  }
  for (const ek of ELITE_STATIC_KEYS) {
    ASSET_LIST[`${ek}_static`] = `assets/units/static/${ek}.png?v=3`;
  }
  for (const eak of ELITE_ANIM_KEYS) {
    ASSET_LIST[`${eak}_run`] = `assets/units/anim/${eak}_run.png?v=5`;
    ASSET_LIST[`${eak}_attack`] = `assets/units/anim/${eak}_attack.png?v=5`;
  }
  for (const idk of ELITE_IDLE_DEATH_KEYS) {
    ASSET_LIST[`${idk}_idle`] = `assets/units/anim/${idk}_idle.png?v=5`;
    ASSET_LIST[`${idk}_death`] = `assets/units/anim/${idk}_death.png?v=5`;
  }

  const IMG = {};
  const loadingAssets = new Map(); // key -> Array<fn> callbacks for lazy on-demand loading
  const bakedBgCache = new Map(); // Algorithm 2: max 2 cached stage canvases
  let bakedBg = null;
  let bakedBgStageId = 0;
  let bakedBgIsFallback = false;
  let bakedChassisNoLever = null;
  let bakedLeverKnob = null;
  let bakedDrumShade = null;
  let bakedIdleDrum = null;
  let bakedIdleDrumSig = '';
  let assetsReady = false;
  let loadedCount = 0;

  // Boot-critical subset (~110 small assets instead of 336 / 560MB RGBA!).
  // All elite/prism/legendary/fusion units & other stage maps load lazily on demand!
  const BOOT_CANVAS_UI = new Set([
    'ui_chassis', 'ui_hud_pill', 'ui_tab_stats', 'ui_tab_shop', 'ui_tab_quest',
    'ui_nudge_glow', 'ui_chain_lock', 'ui_wave_pill', 'ui_wave_prep_box',
    'ui_next_wave_red', 'ui_dps_pill', 'ui_absorb_btn_purple', 'ui_field_bubble',
    'ui_prism_banner', 'ui_boss_banner',
  ]);
  const BOOT_UNIT_BASES = new Set([
    'ally_paladin', 'ally_ranger', 'ally_spearman', 'ally_wizard', 'ally_knight', 'ally_assassin',
    'enemy_goblin', 'enemy_orc_grunt', 'enemy_wolf_rider',
  ]);
  function isBootAssetKey(key) {
    if (key === 'bg_stage1') return true;
    if (BOOT_CANVAS_UI.has(key)) return true;
    if (key.startsWith('icon_') || key.startsWith('item_') || key.startsWith('imp_') || key.startsWith('core_')) return true;
    const m = /^(.+)_(static|idle|run|attack|death|skill)$/.exec(key);
    if (m && BOOT_UNIT_BASES.has(m[1])) return true;
    return false;
  }
  const BOOT_ASSET_ENTRIES = Object.entries(ASSET_LIST).filter(([k]) => isBootAssetKey(k));
  const totalAssets = BOOT_ASSET_ENTRIES.length;

  function ensureAsset(key, onLoaded) {
    if (!key) return null;
    if (IMG[key]) {
      if (onLoaded) onLoaded(IMG[key]);
      return IMG[key];
    }
    const src = ASSET_LIST[key];
    if (!src) return null;
    if (loadingAssets.has(key)) {
      if (onLoaded) loadingAssets.get(key).push(onLoaded);
      return null;
    }
    const cbs = onLoaded ? [onLoaded] : [];
    loadingAssets.set(key, cbs);
    const im = new Image();
    im.decoding = 'async';
    im.onload = () => {
      IMG[key] = im;
      const pending = loadingAssets.get(key) || [];
      loadingAssets.delete(key);
      for (const fn of pending) {
        try { fn(im); } catch (_) {}
      }
    };
    im.onerror = () => {
      loadingAssets.delete(key);
    };
    im.src = src.includes('?') ? `${src}&v=13` : `${src}?v=13`;
    return null;
  }

  function ensureUnitAssets(sprite) {
    if (!sprite) return;
    ensureAsset(`${sprite}_static`);
    ensureAsset(`${sprite}_idle`);
    ensureAsset(`${sprite}_run`);
    ensureAsset(`${sprite}_attack`);
    ensureAsset(`${sprite}_death`);
    if (ASSET_LIST[`${sprite}_skill`]) ensureAsset(`${sprite}_skill`);
  }

  function ensureWaveAssets(waveNum) {
    if (!D || !D.WAVES || !D.WAVES.length) return;
    const idx = Math.max(0, Math.min(D.WAVES.length - 1, (waveNum || 1) - 1));
    const wCfg = D.WAVES[idx];
    if (!wCfg || !wCfg.spawns) return;
    for (const grp of wCfg.spawns) {
      const tpl = D.ENEMIES && D.ENEMIES[grp.type];
      if (tpl && tpl.sprite) ensureUnitAssets(tpl.sprite);
    }
  }

  // Offscreen split of ui_slot_deck.png (100% drawImage/clip, zero getImageData -> file:// & WebView safe)
  function bakeSlotDeckAssets() {
    const ch = IMG.ui_chassis;
    if (ch && ch.naturalWidth > 0 && !bakedChassisNoLever) {
      const w = ch.naturalWidth;
      const h = ch.naturalHeight;
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const g = c.getContext('2d');
      g.drawImage(ch, 0, 0);
      // Seamlessly erase static chrome rod + red knob + cast shadow right of silver hub (x>=489)
      // by stretching the clean right-edge chassis gradient strip (x=551..561) across x=489..552
      g.drawImage(ch, 551, 98, 10, 152, 489, 98, 64, 152);
      bakedChassisNoLever = c;

      // Extract original hand-painted red glossy knob around (522.5, 130) r=22.6px
      const ks = 52;
      const kc = document.createElement('canvas');
      kc.width = ks;
      kc.height = ks;
      const kg = kc.getContext('2d');
      kg.save();
      kg.beginPath();
      kg.arc(ks / 2, ks / 2, 22.6, 0, Math.PI * 2);
      kg.clip();
      kg.drawImage(ch, 522.5 - ks / 2, 130 - ks / 2, ks, ks, 0, 0, ks, ks);
      kg.restore();
      bakedLeverKnob = kc;
    }
    if (!bakedDrumShade) {
      const dc = document.createElement('canvas');
      dc.width = 432;
      dc.height = 307;
      const dg = dc.getContext('2d');
      // Cylindrical 3D parchment drum recessed top & bottom shadow bevel (softened so peeking edge symbols remain legible)
      const topG = dg.createLinearGradient(0, 0, 0, 36);
      topG.addColorStop(0, 'rgba(22, 14, 10, 0.44)');
      topG.addColorStop(0.5, 'rgba(34, 22, 14, 0.16)');
      topG.addColorStop(1, 'rgba(34, 22, 14, 0)');
      dg.fillStyle = topG;
      dg.fillRect(0, 0, 432, 36);
      const botG = dg.createLinearGradient(0, 271, 0, 307);
      botG.addColorStop(0, 'rgba(34, 22, 14, 0)');
      botG.addColorStop(0.5, 'rgba(34, 22, 14, 0.18)');
      botG.addColorStop(1, 'rgba(20, 12, 8, 0.46)');
      dg.fillStyle = botG;
      dg.fillRect(0, 271, 432, 36);
      // Subtle bright convex highlight band along the middle payline
      const midG = dg.createLinearGradient(0, 108, 0, 199);
      midG.addColorStop(0, 'rgba(255, 250, 232, 0)');
      midG.addColorStop(0.5, 'rgba(255, 250, 235, 0.08)');
      midG.addColorStop(1, 'rgba(255, 250, 232, 0)');
      dg.fillStyle = midG;
      dg.fillRect(0, 108, 432, 91);
      bakedDrumShade = dc;
    }
  }

  function loadAllAssets(onDone) {
    for (const [key, src] of BOOT_ASSET_ENTRIES) {
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => {
        IMG[key] = im;
        loadedCount++;
        if (loadedCount === totalAssets) {
          bakeStaticBg(S.stageId || 1);
          bakeSlotDeckAssets();
          assetsReady = true;
          onDone();
        }
      };
      im.onerror = () => {
        loadedCount++;
        if (loadedCount === totalAssets) {
          bakeStaticBg(S.stageId || 1);
          bakeSlotDeckAssets();
          assetsReady = true;
          onDone();
        }
      };
      im.src = src.includes('?') ? `${src}&v=13` : `${src}?v=13`;
    }
  }

  // Algorithm 1 (Warcraft TD HD Standard): 1:1 Physical Offscreen Sheet Pre-Bake (LRU capped, zero mobile GPU readback stall)
  const bakedSheetCache = new Map();
  const MAX_BAKED_SHEETS = IS_MOBILE ? 56 : 120;
  const MAX_BAKED_STATIC = IS_MOBILE ? 56 : 90;
  let hitScratchCanvas = null;
  let hitScratchCtx = null;

  let SHARPEN_BLOCKED = false;

  // Color-coded Kingdom-Rush outlines representing unit level/grade (replaces foot LV text clutter!)
  const OUTLINE_TIERS = {
    ink:    { key: 'ink',    hex: '#0c0806', d1: [10, 7, 6],      d2: [12, 8, 7],     outer: null },
    green:  { key: 'green',  hex: '#3de673', d1: [61, 230, 115],  d2: [16, 78, 34],   outer: '#0e2816' },
    blue:   { key: 'blue',   hex: '#46c8ff', d1: [70, 200, 255],  d2: [16, 62, 108],  outer: '#0c2038' },
    purple: { key: 'purple', hex: '#c870ff', d1: [200, 112, 255], d2: [68, 22, 104],  outer: '#220b38' },
    gold:   { key: 'gold',   hex: '#ffe04d', d1: [255, 224, 77],  d2: [126, 78, 12],  outer: '#3a2206' },
    boss:   { key: 'boss',   hex: '#ff4242', d1: [255, 66, 66],   d2: [110, 16, 16],  outer: '#300808' },
  };

  function getUnitOutlineTier(u, isEnemy) {
    if (isEnemy) return (u && u.isBoss) ? 'boss' : 'ink';
    if (!u) return 'ink';
    const lv = u.absorbLv || 1;
    const star = u.star || 1;
    const gRank = { normal: 0, advanced: 1, rare: 2, legendary: 3, prism: 4 }[u.grade] || 0;
    const lvRank = (star >= 3 || lv >= 12) ? 4 : (lv >= 7 ? 3 : ((star >= 2 || lv >= 4) ? 2 : (lv >= 2 ? 1 : 0)));
    const rank = Math.max(gRank, lvRank);
    return ['ink', 'green', 'blue', 'purple', 'gold'][rank] || 'ink';
  }

  // Warcraft-TD Kingdom-Rush-style one-time sprite sheet polish: chroma-fringe cleanup + vibrancy lift + sharpen + level-colored cartoon contour (0 per-frame cost!)
  function polishUnitSheetCanvas(cv, cellW, cellH, tierKey = 'ink') {
    if (SHARPEN_BLOCKED) return false;
    const w = cv.width, h = cv.height;
    if (w < 4 || h < 4) return false;
    const c = cv.getContext('2d');
    let imgData;
    try {
      imgData = c.getImageData(0, 0, w, h);
    } catch (_) {
      SHARPEN_BLOCKED = true;
      return false;
    }
    const src = imgData.data;
    const dst = new Uint8ClampedArray(src.length);
    const stride = w * 4;

    // Pass 1: Clean semi-transparent chroma fringe + lift midtones + vibrancy + subtle unsharp mask
    for (let y = 0; y < h; y++) {
      const row = y * stride;
      const interiorY = y > 0 && y < h - 1;
      for (let x = 0; x < w; x++) {
        const i = row + x * 4;
        const a0 = src[i + 3];
        if (a0 < 42) {
          dst[i + 3] = 0;
          continue;
        }
        const aNew = a0 >= 205 ? 255 : Math.round(((a0 - 42) / 163) * 255);
        let r = src[i], g = src[i + 1], b = src[i + 2];
        if (interiorY && x > 0 && x < w - 1) {
          const avgR = (src[i - 4] + src[i + 4] + src[i - stride] + src[i + stride]) * 0.25;
          const avgG = (src[i - 3] + src[i + 5] + src[i - stride + 1] + src[i + stride + 1]) * 0.25;
          const avgB = (src[i - 2] + src[i + 6] + src[i - stride + 2] + src[i + stride + 2]) * 0.25;
          r += (r - avgR) * 0.26;
          g += (g - avgG) * 0.26;
          b += (b - avgB) * 0.26;
        }
        r = r * 1.08 + 4;
        g = g * 1.08 + 4;
        b = b * 1.08 + 4;
        const luma = r * 0.299 + g * 0.587 + b * 0.114;
        r = luma + (r - luma) * 1.15;
        g = luma + (g - luma) * 1.15;
        b = luma + (b - luma) * 1.15;

        dst[i] = r < 0 ? 0 : r > 255 ? 255 : r;
        dst[i + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
        dst[i + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
        dst[i + 3] = aNew;
      }
    }

    // Pass 2: Bold Kingdom-Rush ~2px cartoon contour (vivid tier color inner rim + dark shaded outer edge for high contrast on any map!)
    const tier = OUTLINE_TIERS[tierKey] || OUTLINE_TIERS.ink;
    const [r1, g1, b1] = tier.d1;
    const [r2, g2, b2] = tier.d2;
    const a1 = tier.key === 'ink' ? 250 : 255;
    const a2 = tier.key === 'ink' ? 205 : 230;
    const out = new Uint8ClampedArray(dst);
    const cw = Math.max(1, cellW || w);
    const ch = Math.max(1, cellH || h);
    for (let y = 0; y < h; y++) {
      const cy = y % ch;
      const row = y * stride;
      for (let x = 0; x < w; x++) {
        const i = row + x * 4;
        if (dst[i + 3] >= 125) continue;
        const cx = x % cw;
        let maxD1 = 0;
        if (cx > 0) maxD1 = Math.max(maxD1, dst[i - 4 + 3]);
        if (cx + 1 < cw && x + 1 < w) maxD1 = Math.max(maxD1, dst[i + 4 + 3]);
        if (cy > 0) maxD1 = Math.max(maxD1, dst[i - stride + 3]);
        if (cy + 1 < ch && y + 1 < h) maxD1 = Math.max(maxD1, dst[i + stride + 3]);
        if (cx > 0 && cy > 0) maxD1 = Math.max(maxD1, dst[i - stride - 4 + 3]);
        if (cx + 1 < cw && x + 1 < w && cy > 0) maxD1 = Math.max(maxD1, dst[i - stride + 4 + 3]);
        if (cx > 0 && cy + 1 < ch && y + 1 < h) maxD1 = Math.max(maxD1, dst[i + stride - 4 + 3]);
        if (cx + 1 < cw && x + 1 < w && cy + 1 < ch && y + 1 < h) maxD1 = Math.max(maxD1, dst[i + stride + 4 + 3]);

        if (maxD1 >= 155) {
          out[i] = r1;
          out[i + 1] = g1;
          out[i + 2] = b1;
          out[i + 3] = a1;
          continue;
        }
        let maxD2 = 0;
        if (cx > 1) maxD2 = Math.max(maxD2, dst[i - 8 + 3]);
        if (cx + 2 < cw && x + 2 < w) maxD2 = Math.max(maxD2, dst[i + 8 + 3]);
        if (cy > 1) maxD2 = Math.max(maxD2, dst[i - stride * 2 + 3]);
        if (cy + 2 < ch && y + 2 < h) maxD2 = Math.max(maxD2, dst[i + stride * 2 + 3]);
        if (maxD2 >= 170) {
          out[i] = r2;
          out[i + 1] = g2;
          out[i + 2] = b2;
          out[i + 3] = a2;
        }
      }
    }
    imgData.data.set(out);
    c.putImageData(imgData, 0, 0);
    return true;
  }

  // Pure-GPU zero-readback color-coded Kingdom-Rush outline for Mobile (0 getImageData stall, 100% GPU-resident!)
  function bakeInkOutlineGPU(cv, tierKey = 'ink') {
    const w = cv.width, h = cv.height;
    if (w < 4 || h < 4) return;
    const tier = OUTLINE_TIERS[tierKey] || OUTLINE_TIERS.ink;
    const orig = document.createElement('canvas');
    orig.width = w; orig.height = h;
    orig.getContext('2d').drawImage(cv, 0, 0);

    const makeSil = (color) => {
      const s = document.createElement('canvas');
      s.width = w; s.height = h;
      const sc = s.getContext('2d');
      sc.drawImage(orig, 0, 0);
      sc.globalCompositeOperation = 'source-atop';
      sc.fillStyle = color;
      sc.fillRect(0, 0, w, h);
      sc.globalCompositeOperation = 'source-over';
      return s;
    };

    const octx = cv.getContext('2d');
    octx.clearRect(0, 0, w, h);
    const r = Math.max(1.3, 1.95 * (RENDER_DPR / 1.5));
    const drawRing = (silCanvas, rad, alpha) => {
      const d = rad * 0.72;
      const offsets = [
        [-rad, 0], [rad, 0], [0, -rad], [0, rad],
        [-d, -d], [d, -d], [-d, d], [d, d],
      ];
      octx.globalAlpha = alpha;
      for (let k = 0; k < offsets.length; k++) {
        octx.drawImage(silCanvas, offsets[k][0], offsets[k][1]);
      }
    };

    octx.save();
    if (tier.outer) {
      drawRing(makeSil(tier.outer), r + 1.0, 0.85);
      drawRing(makeSil(tier.hex), r, 0.98);
    } else {
      drawRing(makeSil(tier.hex), r, 0.94);
    }
    octx.globalAlpha = 1;
    octx.drawImage(orig, 0, 0);
    octx.restore();
  }

  function sharpenCanvas(cv, amount = 0.26) {
    const w = cv.width;
    const h = cv.height;
    if (w < 3 || h < 3) return;
    const c = cv.getContext('2d');
    let imgData;
    try {
      imgData = c.getImageData(0, 0, w, h);
    } catch (_) {
      // file:// or cross-origin WebView taints canvas; gracefully skip unsharp mask
      return;
    }
    const src = new Uint8ClampedArray(imgData.data);
    const dst = imgData.data;
    const stride = w * 4;
    for (let y = 1; y < h - 1; y++) {
      let row = y * stride;
      for (let x = 1; x < w - 1; x++) {
        const i = row + x * 4;
        if (src[i + 3] === 0) continue;
        for (let ch = 0; ch < 3; ch++) {
          const center = src[i + ch];
          const avg = (src[i - 4 + ch] + src[i + 4 + ch] + src[i - stride + ch] + src[i + stride + ch]) * 0.25;
          const v = center + (center - avg) * amount;
          dst[i + ch] = v < 0 ? 0 : (v > 255 ? 255 : v);
        }
      }
    }
    c.putImageData(imgData, 0, 0);
  }

  function getBakedAnimSheet(key, img, drawSize, tierKey = 'ink') {
    const rawCell = Math.max(16, Math.round(drawSize * RENDER_DPR));
    const dstCell = Math.max(16, Math.round(rawCell / 4) * 4);
    const tk = OUTLINE_TIERS[tierKey] ? tierKey : 'ink';
    const cacheKey = `${key}@${dstCell}_${tk}`;
    const hit = bakedSheetCache.get(cacheKey);
    if (hit) {
      bakedSheetCache.delete(cacheKey);
      bakedSheetCache.set(cacheKey, hit);
      return hit;
    }

    const cols = Math.max(1, Math.round(img.naturalWidth / 256));
    const out = document.createElement('canvas');
    out.width = dstCell * cols;
    out.height = dstCell;
    const octx = out.getContext('2d');
    octx.imageSmoothingEnabled = true;
    octx.imageSmoothingQuality = 'high';

    if (256 / dstCell > (IS_MOBILE ? 2.25 : 1.9)) {
      const midCell = Math.round(dstCell * 1.5);
      const mid = document.createElement('canvas');
      mid.width = midCell * cols;
      mid.height = midCell;
      const mctx = mid.getContext('2d');
      mctx.imageSmoothingEnabled = true;
      mctx.imageSmoothingQuality = 'high';
      mctx.drawImage(img, 0, 0, mid.width, mid.height);
      octx.drawImage(mid, 0, 0, out.width, out.height);
    } else {
      octx.drawImage(img, 0, 0, out.width, out.height);
    }
    // One-time level-colored Kingdom-Rush contour polish (Desktop pixel-crisp / Mobile pure-GPU zero-stall!)
    if (!IS_MOBILE) {
      if (!polishUnitSheetCanvas(out, dstCell, dstCell, tk)) bakeInkOutlineGPU(out, tk);
    } else {
      bakeInkOutlineGPU(out, tk);
    }
    const entry = { canvas: out, cols, cell: dstCell };
    if (bakedSheetCache.size >= MAX_BAKED_SHEETS) {
      const oldestKey = bakedSheetCache.keys().next().value;
      if (oldestKey !== undefined) bakedSheetCache.delete(oldestKey);
    }
    bakedSheetCache.set(cacheKey, entry);
    return entry;
  }

  // Static HD Sprite Pre-Bake (Multi-step 0.5x Mipmap + optional level-colored Kingdom-Rush outline + LRU cap)
  const bakedStaticCache = new Map();
  function getBakedStaticSprite(key, img, targetH, outlineTier = false) {
    const ph = Math.max(24, Math.round((targetH * RENDER_DPR) / 4) * 4);
    const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
    const pw = Math.max(24, Math.round(ph * aspect));
    const tk = outlineTier ? (typeof outlineTier === 'string' && OUTLINE_TIERS[outlineTier] ? outlineTier : 'ink') : null;
    const pad = tk ? 4 : 0;
    const cacheKey = `${key}@${pw}x${ph}${tk ? `_${tk}` : ''}`;
    const hit = bakedStaticCache.get(cacheKey);
    if (hit) {
      bakedStaticCache.delete(cacheKey);
      bakedStaticCache.set(cacheKey, hit);
      return hit;
    }

    let cur = img;
    let cw = img.naturalWidth;
    let ch = img.naturalHeight;
    while (cw * 0.5 > pw * 1.15 && ch * 0.5 > ph * 1.15) {
      cw = Math.round(cw * 0.5);
      ch = Math.round(ch * 0.5);
      const step = document.createElement('canvas');
      step.width = cw;
      step.height = ch;
      const sctx = step.getContext('2d');
      sctx.imageSmoothingEnabled = true;
      sctx.imageSmoothingQuality = 'high';
      sctx.drawImage(cur, 0, 0, cw, ch);
      cur = step;
    }
    const out = document.createElement('canvas');
    out.width = pw + pad * 2;
    out.height = ph + pad * 2;
    const octx = out.getContext('2d');
    octx.imageSmoothingEnabled = true;
    octx.imageSmoothingQuality = 'high';
    octx.drawImage(cur, pad, pad, pw, ph);
    if (tk) {
      if (!IS_MOBILE) {
        if (!polishUnitSheetCanvas(out, out.width, out.height, tk)) bakeInkOutlineGPU(out, tk);
      } else {
        bakeInkOutlineGPU(out, tk);
      }
    } else if (!IS_MOBILE) {
      sharpenCanvas(out, 0.32);
    }
    const entry = { canvas: out, w: out.width / RENDER_DPR, h: out.height / RENDER_DPR };
    if (bakedStaticCache.size >= MAX_BAKED_STATIC) {
      const oldestKey = bakedStaticCache.keys().next().value;
      if (oldestKey !== undefined) bakedStaticCache.delete(oldestKey);
    }
    bakedStaticCache.set(cacheKey, entry);
    return entry;
  }

  const CAM_MAX_X = 240;         // Max rightward camera push during combat
  const CAM_LEFT_MARGIN = 58;    // Strict left margin so leftmost living ally is ALWAYS 100% visible
  const WORLD_BG_W = LW + 320;   // Seamless panoramic stage width (1040px logical)

  // Algorithm 2: 1:1 Physical Offscreen Map Pre-Bake (per-stage LRU cache, max 2, wide panoramic for combat camera pan)
  function bakeStaticBg(stageId) {
    const sid = stageId || 1;
    const key = `bg_stage${sid}`;
    const hasExactImg = !!IMG[key];
    if (bakedBgCache.has(sid) && (!bakedBgIsFallback || !hasExactImg)) {
      bakedBg = bakedBgCache.get(sid);
      bakedBgStageId = sid;
      return;
    }
    if (!hasExactImg && ASSET_LIST[key]) {
      ensureAsset(key, () => {
        bakedBgCache.delete(sid);
        bakedBgIsFallback = false;
        if ((S.stageId || 1) === sid) bakeStaticBg(sid);
      });
    }
    const bgH = 748; // Upper ~58.4% battlefield height
    const baseW = Math.round(LW * RENDER_DPR);
    const c = document.createElement('canvas');
    c.width = Math.round(WORLD_BG_W * RENDER_DPR);
    c.height = Math.round(bgH * RENDER_DPR);
    const bctx = c.getContext('2d', { alpha: false });
    bctx.imageSmoothingEnabled = true;
    bctx.imageSmoothingQuality = 'high';
    const srcImg = IMG[key] || IMG.bg_stage1;
    bakedBgIsFallback = !hasExactImg;
    if (srcImg) {
      // Base 0..720px matches Prep view 1:1
      bctx.drawImage(srcImg, 0, 0, baseW, c.height);
      // Natural non-mirrored panoramic continuation for 720..1040px with soft 56px cross-fade seam
      const extW = c.width - baseW;
      const feather = Math.round(56 * RENDER_DPR);
      const srcScaleX = srcImg.naturalWidth / baseW;
      const extCanvas = document.createElement('canvas');
      extCanvas.width = extW + feather;
      extCanvas.height = c.height;
      const ectx = extCanvas.getContext('2d');
      ectx.imageSmoothingEnabled = true;
      ectx.imageSmoothingQuality = 'high';
      ectx.drawImage(srcImg, 0, 0, Math.min(srcImg.naturalWidth, (extW + feather) * srcScaleX), srcImg.naturalHeight, 0, 0, extW + feather, c.height);
      ectx.globalCompositeOperation = 'destination-in';
      const totalExtW = extW + feather;
      const fg = ectx.createLinearGradient(0, 0, totalExtW, 0);
      fg.addColorStop(0, 'rgba(0,0,0,0)');
      fg.addColorStop(feather / totalExtW, 'rgba(0,0,0,1)');
      fg.addColorStop(1, 'rgba(0,0,0,1)');
      ectx.fillStyle = fg;
      ectx.fillRect(0, 0, totalExtW, c.height);
      bctx.drawImage(extCanvas, baseW - feather, 0);
    } else {
      bctx.fillStyle = '#5c9142';
      bctx.fillRect(0, 0, c.width, c.height);
    }
    if (bakedBgCache.size >= 2) {
      const oldestKey = bakedBgCache.keys().next().value;
      bakedBgCache.delete(oldestKey);
    }
    bakedBgCache.set(sid, c);
    bakedBg = c;
    bakedBgStageId = sid;
  }

  function getCurrentWaveCfg() {
    return D.getStageWave(S.stageId || 1, S.wave || 1);
  }

  // ===== Layout Geometry (Matched 1:1 to ui_slot_deck.png) =====
  const CHASSIS_Y = 720;
  const CHASSIS_H = LH - CHASSIS_Y; // 560

  // 3x3 Reel Window inside ui_slot_deck.png (clipped 1:1 to cream parchment roller so top/bottom adjacent symbols peek subtly)
  const REEL_BOX = { x: 146, y: 862, w: 428, h: 261 };
  const REEL_CLIP = { x: 144, y: 839, w: 432, h: 307 }; // Exact cream parchment roller height inside dark bezel recess
  const REEL_COL_W = REEL_BOX.w / 3;
  const REEL_ROW_H = REEL_BOX.h / 3;
  const REEL_COL_X = [211.6, 359.5, 507.9]; // Exact painted parchment drum centers at y=990 in ui_slot_deck.png
  const REEL_COL_BOUNDS = [
    { x: 145, w: 133 },
    { x: 290, w: 139 },
    { x: 441, w: 133 },
  ];
  const DRUM_CENTER_X = 359.5;
  const DRUM_CENTER_Y = REEL_CLIP.y + REEL_CLIP.h * 0.5; // 990
  const DRUM_HALF_H = REEL_CLIP.h * 0.5; // 163
  const DRUM_CURVE_KP = 0.078; // 1:1 fitted to ui_slot_deck.png 6 painted parchment arcs (±0.5px)
  const DRUM_CYL_YK = 0.74;    // Smooth cylindrical vertical foreshortening (~0.90x at top/bottom rows)
  const DRUM_Y_BEND = 0.015;   // Subtle cylindrical inward vertical pull for balanced bezel clearance

  // Interactive Hitboxes (Logical 720x1280)
  const HIT = {
    speedBtn:  { x: 536, y: 32, w: 92, h: 48 },
    muteBtn:   { x: 18,  y: 38, w: 38, h: 38 },
    menuBtn:   { x: 18,  y: 84, w: 38, h: 38 },
    synergyStrip: { x: 16, y: 132, w: 112, h: 165 },
    scoutPlaque:  { x: 410, y: 280, w: 214, h: 46 },
    itemsPill: { x: 534, y: 738, w: 168, h: 50 },
    coreSlots: { x: 18,  y: 734, w: 174, h: 58 },
    tabStats:  { x: 644, y: 204, w: 76, h: 66 },
    tabShop:   { x: 644, y: 284, w: 76, h: 66 },
    tabQuest:  { x: 644, y: 364, w: 76, h: 66 },
    spinPill:  { x: 248, y: 740, w: 224, h: 46 },
    x2Pill:    { x: 476, y: 742, w: 54,  h: 42 },
    jesterPill:{ x: 16,  y: 668, w: 186, h: 42 },
    jesterConfirm: { x: 152, y: 1180, w: 416, h: 78 },
    lever:     { x: 590, y: 836, w: 124, h: 296 },
    nudge: [
      { x: 152, y: 1182, w: 120, h: 74 },
      { x: 300, y: 1182, w: 120, h: 74 },
      { x: 448, y: 1182, w: 120, h: 74 },
    ],
    battleBtn: { x: 594, y: 1178, w: 100, h: 78 },
  };

  // Centered, tighter tactical deployment zone right on the sandy battlefield road (fast clash, clear of right tabs x>=644)
  const DEPLOY_ZONE = {
    minX: 118,
    maxX: 548,
    minY: 398,
    maxY: 618,
  };
  const DEFAULT_SPAWN_ANCHORS = (() => {
    const rows = [454, 498, 542, 586];
    const frontCols = [442, 496, 536];
    const midCols = [332, 378, 286];
    const backCols = [188, 236];
    const build = (cols) => {
      const list = [];
      for (const x of cols) {
        for (const y of rows) list.push({ x, y });
      }
      return list;
    };
    return {
      front: [...build(frontCols), ...build(midCols), ...build(backCols)],
      mid: [...build(midCols), ...build(frontCols), ...build(backCols)],
      back: [...build(backCols), ...build(midCols), ...build(frontCols)],
    };
  })();

  function clampDeployPos(x, y) {
    return {
      x: Math.round(Math.max(DEPLOY_ZONE.minX, Math.min(DEPLOY_ZONE.maxX, x))),
      y: Math.round(Math.max(DEPLOY_ZONE.minY, Math.min(DEPLOY_ZONE.maxY, y))),
    };
  }

  function resolveDeployOverlap(x, y, excludeId = null, minDist = 28) {
    const base = clampDeployPos(x, y);
    const others = S.allies.filter((u) => u.id !== excludeId && !u.isSummon);
    const isClear = (cx, cy) => others.every((o) => Math.hypot(cx - o.homeX, cy - o.homeY) >= minDist);
    if (isClear(base.x, base.y)) return base;
    for (let r = minDist; r <= 120; r += 12) {
      for (let a = 0; a < 12; a++) {
        const ang = (a / 12) * Math.PI * 2;
        const cand = clampDeployPos(base.x + Math.cos(ang) * r, base.y + Math.sin(ang) * r);
        if (isClear(cand.x, cand.y)) return cand;
      }
    }
    return base;
  }

  // ===== Core Game State =====
  let nextUnitId = 1;
  const S = {
    phase: 'prep', // 'prep' | 'combat' | 'victory' | 'defeat'
    wave: 1,
    maxWaves: D.WAVES.length,
    lives: 5,
    maxLives: 5,
    gold: 260,
    essence: 4,
    originite: 30,
    commandLimit: 7,
    speed: 1,

    // Slot Machine State
    grid: ['paladin', 'ranger', 'wizard', 'paladin', 'paladin', 'paladin', 'knight', 'assassin', 'jester'],
    spinsInWave: 0,
    maxSpinsPerWave: 6,
    totalSpins: 0,
    nextCoreMilestone: 5,
    freeNudges: 0,
    usedNudgeThisWave: false,
    wonThisWave: false,
    absorbedThisWave: false,
    spinning: false,
    spinTimer: 0,
    winLines: [],       // [{ cells, symbol, grade, color, unitName }]
    claimedPaylines: new Set(),
    jesterUsedThisWave: false,
    winFlashTimer: 0,
    winFlashDur: 1.65,
    recommendedNudgeCol: -1,

    // Progression & Economy
    cores: [],          // owned core objects
    items: [],          // owned shop items (max 8)
    shopOffer: [],
    shopRerolls: 0,
    shopGoldBuys: 0,
    interestPaidThisWave: false,
    quests: [],
    totalAbsorbs: 0,

    // Battlefield Entities
    allies: [],
    enemies: [],
    corpses: [],
    projectiles: [],
    floats: [],
    vfx: [],
    cheerTimer: 0,
    battleTime: 0,
    waveDamage: 0,
    waveDps: 0,
    waveImprintHits: 0,
    draggingUnit: null,
    absorbDrawer: null,
    holdAbsorbActive: false,
    lastAbsorbFx: null,
    dragStartX: 0,
    dragStartY: 0,
    dragMoved: false,
    bannerTimer: 0,
    pendingPromotionQueue: [],
    pendingCoreChoice: false,
    pendingComeback: false,
    comebackReason: '',
    nextCoreWave: 1,
    winStreak: 0,
    maxWinStreak: 0,
    bossesCleared: 0,
    setResonance: {},
    activeMutators: [],
    // Restrained Slotbound Core Pillars (Golden Lever, Cascade, Ban, X2 Bet, Center Enchant, Fate Event)
    goldenCharge: 0,
    goldenReady: false,
    bannedSymbols: [],
    x2Bet: false,
    twistedUsedThisWave: false,
    doubleLedgerUsedThisWave: false,
    centerEnchant: null, // null | 'upgrade' | 'gold' | 'both'
    cascadePending: false,
    pendingFateEvent: false,
  };

  function resetGame(stageId, diffId) {
    const meta = window.KR_META;
    const bonuses = meta ? meta.getBonuses() : { bonusGold: 0, interestCap: 0, firstSpinDiscount: 0, shopRerollDiscount: 0, sellRefundRate: 0.5, bonusEssence: 0, bonusCap: 0, bonusLives: 0, bonusFreeNudge: 0 };
    const st = D.STAGES.find((x) => x.id === (stageId || (meta && meta.M.selectedStage) || 1)) || D.STAGES[0];
    const df = D.DIFFICULTIES.find((x) => x.id === (diffId || (meta && meta.M.selectedDiff) || 'easy')) || D.DIFFICULTIES[0];
    nextUnitId = 1;
    S.stageId = st.id;
    S.stageName = st.name;
    S.stageBossName = st.bossName || '兽人大萨满';
    S.biomeMod = st.biomeMod || D.STAGES[0].biomeMod;
    S.diffId = df.id;
    S.diffName = df.name;
    S.enemyScale = (st.enemyMult || 1) * (df.mult || 1);
    if (assetsReady) bakeStaticBg(st.id);
    ensureAsset(`bg_stage${st.id}`);
    ensureWaveAssets(1);
    ensureWaveAssets(2);
    S.phase = 'prep';
    S.wave = 1;
    S.maxWaves = df.maxWaves || D.WAVES.length;
    S.maxLives = 5 + bonuses.bonusLives;
    S.lives = S.maxLives;
    S.gold = 260 + bonuses.bonusGold;
    S.essence = 4 + bonuses.bonusEssence;
    S.maxItems = 6 + (bonuses.bonusBagSlots || 0);
    S.originite = 30;
    S.commandLimit = getWaveCommandLimit(1);
    S._overCapNotifiedWave = 0;
    S.spinsInWave = 0;
    S.totalSpins = 0;
    S.drySpins = 0;
    S.nextCoreMilestone = 5;
    S.nextCoreWave = 1;
    S.winStreak = 0;
    S.maxWinStreak = 0;
    S.bossesCleared = 0;
    S.setResonance = {};
    S.activeMutators = D.getActMutators ? D.getActMutators(1, st.id) : [];
    S.pendingComeback = false;
    S.comebackReason = '';
    S.freeNudges = bonuses.bonusFreeNudge + (S.biomeMod && S.biomeMod.id === 'void' ? 1 : 0);
    S.jesterCharges = 0;
    S.jesterUsedThisWave = false;
    S.jesterMode = false;
    S.jesterTargetCell = 4;
    S.claimedPaylines = new Set();
    S.prismShowcaseTimer = 0;
    S.prismTargetX = 240;
    S.bossWarningTimer = 0;
    S.bossWarningWave = 10;
    S.usedNudgeThisWave = false;
    S.wonThisWave = false;
    S.absorbedThisWave = false;
    S.spinning = false;
    S.absorbDrawer = null;
    S.spinTease = false;
    S.teaseCells = [];
    S.winLines = [];
    S.winFlashTimer = 0;
    S.winFlashDur = 1.65;
    if (UI && UI.lever) {
      UI.lever.pull = 0;
      UI.lever.vel = 0;
      UI.lever.mode = 'idle';
      UI.lever.sparkT = 0;
      UI.lever.pillPressT = 0;
      UI.deckRecoil = 0;
      UI.deckRecoilVel = 0;
      UI.camX = 0;
      UI.reelSparks.length = 0;
      if (UI.summonArcs) UI.summonArcs.length = 0;
      UI.winCallout = null;
    }
    S.cores = [];
    S.items = [];
    S.shopRerolls = 0;
    S.shopGoldBuys = 0;
    S.interestPaidThisWave = false;
    S.quests = D.INITIAL_QUESTS.map((q) => ({ ...q, progress: 0, claimed: false }));
    S.totalAbsorbs = 0;
    S.echoStacks = 0;
    S.holyFruitTimer = 0;
    S.allies = [];
    S.enemies = [];
    S.corpses = [];
    S.projectiles = [];
    S.cheerTimer = 0;
    S.floats = [];
    S.vfx = [];
    S.battleTime = 0;
    S.waveDamage = 0;
    S.waveDps = 0;
    S.pendingPromotionQueue = [];
    S.pendingCoreChoice = false;
    S.goldenCharge = 0;
    S.goldenReady = false;
    S.bannedSymbols = [];
    S.x2Bet = false;
    S.twistedUsedThisWave = false;
    S.doubleLedgerUsedThisWave = false;
    S.centerEnchant = null;
    S.cascadePending = false;
    S.pendingFateEvent = false;
    S._spinIsGolden = false;
    S._nudgeIsGolden = false;
    S._spinIsX2 = false;
    S.nextTopSymbols = ['paladin', 'ranger', 'wizard'];
    S.prevBotSymbols = ['spearman', 'knight', 'assassin'];
    S.nudgeGainByCol = [0, 0, 0];
    S._lastSpinCost = 0;
    S.prevSetLevels = null;
    S._gamblerNudgeGrantedWave = false;
    S.gamblerGoldWave = 0;
    S.bloodFuryStacks = 0;
    S.arcaneProcCount = 0;
    S.arcaneProcCd = 0;
    S.arcaneSkyTimer = 0;
    S.holyRefreshTimer = 0;
    S.infernoBlastCount = 0;

    // Starting 2-unit vanguard (Paladin + Ranger)
    spawnAlly('paladin', 'normal', 'front'); // front zone
    spawnAlly('ranger', 'normal', 'back');   // back zone
    const initSyn = getActiveSynergies();
    S.prevSetLevels = { ...initSyn.setLevels, _polymath: initSyn.polymath ? 1 : 0 };
    rollGridRandom();
    refreshNextTopSymbols(false);
    computeRecommendedNudge();
    refreshShopOffer();
    closeModal();
    A.playBgm('prep');
  }

  // ===== Helpers =====
  function hasCore(id) { return S.cores.some((c) => c.id === id); }
  function countItem(id) { return S.items.filter((i) => i.id === id).length; }
  function getWaveCommandLimit(waveNum) {
    const bonuses = window.KR_META ? window.KR_META.getBonuses() : {};
    const w = Math.max(1, waveNum || S.wave || 1);
    // Stepped command limit (4 -> 5 at W3 -> 6 at W6 -> 7 at W8): forces real keep-vs-absorb strategy from Wave 2!
    const baseCap = w >= 8 ? 7 : (w >= 6 ? 6 : (w >= 3 ? 5 : 4));
    return baseCap + (bonuses.bonusCap || 0);
  }
  function getMaxStreakCap() {
    const w = S.wave || 1;
    if (w > 20) return 12;
    if (w > 10) return 8;
    return 5;
  }
  function getResonanceCap(setId, tierOverride = null) {
    const syn = S.phase === 'combat' && S.activeSynergies ? S.activeSynergies : getActiveSynergies();
    const tier = tierOverride !== null ? tierOverride : ((syn && syn.setLevels && syn.setLevels[setId]) || 0);
    if (tier < 2) return 0;
    const baseCap = tier >= 6 ? 12 : (tier >= 4 ? 7 : 3);
    return baseCap + (S.bossesCleared || 0) * 6;
  }
  function getSetResonance(setId) {
    const cap = getResonanceCap(setId);
    if (cap <= 0) return 0;
    return Math.min(cap, (S.setResonance && S.setResonance[setId]) || 0);
  }
  function getPrimarySetId(synOverride = null) {
    const syn = synOverride || (S.phase === 'combat' && S.activeSynergies ? S.activeSynergies : getActiveSynergies());
    if (!syn || !syn.setDetails) return null;
    const all = Object.values(syn.setDetails).sort((a, b) => (b.tier - a.tier) || (b.count - a.count) || ((S.setResonance[b.id] || 0) - (S.setResonance[a.id] || 0)));
    return (all[0] && all[0].count > 0) ? all[0].id : null;
  }
  function addSetResonance(setIds, amount = 1, label = '') {
    if (!Array.isArray(setIds) || !setIds.length || amount <= 0) return;
    const syn = getActiveSynergies();
    let gainedMeta = null;
    let gainedVal = 0;
    for (const sid of setIds) {
      const tier = (syn.setLevels && syn.setLevels[sid]) || 0;
      if (tier < 2) continue;
      const cap = getResonanceCap(sid, tier);
      const prev = (S.setResonance && S.setResonance[sid]) || 0;
      if (prev < cap) {
        const next = Math.min(cap, prev + amount);
        S.setResonance[sid] = next;
        gainedMeta = getSetMeta(sid);
        gainedVal = next;
      }
    }
    if (gainedMeta && S.phase === 'prep') {
      addFloat(360, 330, `${gainedMeta.emoji} ${gainedMeta.short}共鸣 ${gainedVal}/${getResonanceCap(gainedMeta.id)}${label ? ` (${label})` : ''}`, gainedMeta.color, 14, { kind: 'event', screenSpace: true });
    }
  }
  function getSetPowerMult(setId) {
    const syn = S.phase === 'combat' && S.activeSynergies ? S.activeSynergies : getActiveSynergies();
    const tier = (syn && syn.setLevels && syn.setLevels[setId]) || 0;
    if (tier < 2) return 1.0;
    const res = getSetResonance(setId);
    const resMult = 1 + res * 0.08;
    // Win-Streak Momentum multiplies active 4/6-piece Grand Sets only (mindless soup gets 0 streak amplification!)
    const streakMult = tier >= 4 ? (1 + (S.winStreak || 0) * 0.12) : 1.0;
    return resMult * streakMult;
  }
  function getNextCoreWaveAfter(clearedWave) {
    const w = clearedWave || 0;
    if (w < 1) return 1;
    if (w < 4) return 4;
    if (w < 7) return 7;
    if (w < 11) return 11;
    return w + 4;
  }
  function stepGradeUp(grade, steps = 1) {
    const order = ['normal', 'advanced', 'rare', 'legendary', 'prism'];
    const idx = Math.max(0, order.indexOf(grade || 'normal'));
    return order[Math.min(order.length - 1, idx + steps)];
  }
  function spinCost() {
    const bonuses = window.KR_META ? window.KR_META.getBonuses() : {};
    // Responsive ladder: 80 + n*40 in Act 1 so players reliably pull 2-3x/wave and have real agency!
    const waveTier = Math.min(3, Math.floor((Math.max(1, S.wave) - 1) / 10));
    const baseStart = 80 + waveTier * 10;
    const step = 40 + waveTier * 5;
    const base = baseStart + S.spinsInWave * step;
    const talentDisc = S.spinsInWave === 0 ? (bonuses.firstSpinDiscount || 0) : 0;
    const ocDiscount = (hasCore('overclock_lever') && S.spinsInWave < 2) ? 25 : 0;
    const x2Mult = (hasCore('x2_lever') && S.x2Bet) ? 1.75 : 1;
    return Math.max(40, Math.round((base - talentDisc - ocDiscount) * x2Mult));
  }
  function getMaxSpinsPerWave() {
    return hasCore('overclock_lever') ? 8 : S.maxSpinsPerWave;
  }
  function getUnitMaxSlots(u) {
    const baseSlots = D.GRADES[u.grade].slots;
    const bonus = (hasCore('imprint_codex') ? 1 : 0) + (u.awakening && u.awakening.id === 'mythic_imprint' ? 1 : 0);
    return Math.min(6, baseSlots + bonus);
  }
  function isOverCap() { return S.allies.filter((u) => !u.isSummon).length > S.commandLimit; }

  function showBanner(title, sub, variant = 'info', duration = 2.4, opts = {}) {
    const mode = variant === true ? 'boss' : (variant === false ? 'info' : (variant || 'info'));
    const subHtml = opts.subHtml || `<span class="bt-txt">${sub}</span>`;
    bannerToast.innerHTML = `<div class="bt-main"><h3>${title}</h3></div><div class="bt-sub">${subHtml}</div>`;
    bannerToast.classList.remove('boss', 'victory', 'clutch', 'is-leaving');
    if (mode === 'boss' || mode === 'victory' || mode === 'clutch') {
      bannerToast.classList.add(mode);
    }
    // Restart entrance animation cleanly if already visible
    bannerToast.classList.add('hidden');
    void bannerToast.offsetWidth;
    bannerToast.classList.remove('hidden');
    S.bannerTimer = duration;
  }

  // Warcraft TD / Kingdom Rush style punchy elastic floating callouts (max 12 on screen, zero text spam)
  function addFloat(x, y, text, color = '#fff2a6', size = 14, opts = {}) {
    const kind = opts.kind || 'event';
    const maxLife = kind === 'crit' ? 0.52 : (kind === 'gold' ? 0.65 : 0.72);
    const vy = kind === 'crit' ? -66 : (kind === 'gold' ? -42 : -46);
    const vx = kind === 'crit' ? (Math.random() - 0.5) * 28 : (Math.random() - 0.5) * 10;
    const rot = kind === 'crit' ? (Math.random() - 0.5) * 0.14 : 0;
    if (S.floats.length >= 12) S.floats.shift();
    S.floats.push({
      x, y, vx, vy,
      drag: kind === 'crit' ? 0.89 : 0.92,
      rot, kind, text, color,
      size: Math.min(size, kind === 'crit' ? 15 : 15),
      life: maxLife,
      maxLife,
      screenSpace: !!opts.screenSpace,
    });
  }

  function addVfx(type, x, y, tx = x, ty = y, color = '#ffe278', dur = 0.28) {
    S.vfx.push({ type, x, y, tx, ty, color, life: dur, maxLife: dur });
  }

  function spawnHitSparks(x, y, color = '#ffeaa7', count = 4, dir = 1) {
    if (S.vfx.length > 130) return;
    for (let i = 0; i < count; i++) {
      const ang = (dir > 0 ? 0 : Math.PI) + (Math.random() - 0.5) * 1.5;
      const dist = 16 + Math.random() * 24;
      addVfx('spark', x, y, x + Math.cos(ang) * dist, y + Math.sin(ang) * dist - 8, color, 0.20 + Math.random() * 0.10);
    }
  }

  // ===== Unit Creation & Stats =====
  function findFreeDeployPos(preferFrontOrZone, forcedZone = null) {
    let zone = 'back';
    if (forcedZone === 'front' || forcedZone === 2) zone = 'front';
    else if (forcedZone === 'mid' || forcedZone === 1) zone = 'mid';
    else if (forcedZone === 'back' || forcedZone === 0) zone = 'back';
    else if (preferFrontOrZone === 'front' || preferFrontOrZone === 'mid' || preferFrontOrZone === 'back') zone = preferFrontOrZone;
    else zone = preferFrontOrZone ? 'front' : 'back';
    const anchors = DEFAULT_SPAWN_ANCHORS[zone] || DEFAULT_SPAWN_ANCHORS.back;
    const others = S.allies.filter((u) => !u.isSummon);
    for (const pt of anchors) {
      const clear = others.every((o) => Math.hypot(pt.x - o.homeX, pt.y - o.homeY) >= 44);
      if (clear) return { x: pt.x, y: pt.y };
    }
    // Fallback: pick anchor maximizing clearance from existing allies
    let best = anchors[0];
    let bestDist = -1;
    for (const pt of anchors) {
      const d = others.length === 0
        ? 999
        : Math.min(...others.map((o) => Math.hypot(pt.x - o.homeX, pt.y - o.homeY)));
      if (d > bestDist) { bestDist = d; best = pt; }
    }
    return resolveDeployOverlap(best.x, best.y, null, 32);
  }

  // Wave-paced rarity ceiling so W1-W2 stay grounded, W3-W5 unlock Rare Elites, W6-W8 unlock Legends, W9+ & Endless unlock Prism Apex!
  function getWaveMaxGrade(w = S.wave || 1) {
    if (w <= 2) return 'advanced';
    if (w <= 5) return 'rare';
    if (w <= 8) return 'legendary';
    return 'prism';
  }

  function clampGradeToWave(grade, w = S.wave || 1) {
    const order = ['normal', 'advanced', 'rare', 'legendary', 'prism'];
    const gi = order.indexOf(grade);
    const maxI = order.indexOf(getWaveMaxGrade(w));
    return order[Math.min(Math.max(0, gi), Math.max(0, maxI))];
  }

  // Wave-scaled rarity curve (strictly paced so early waves never graduate instantly!)
  function rollUnitGrade(minGrade = null) {
    const bonuses = window.KR_META ? window.KR_META.getBonuses() : {};
    const cloverMult = hasCore('clover') ? 1.75 : 1.0;
    const charmMult = 1 + 0.25 * countItem('lucky_charm');
    const legendMult = cloverMult * charmMult * (bonuses.legendBoost ? 1.45 : 1.0);
    const prismMult = cloverMult * (bonuses.prismBoost ? 1.75 : 1.0);

    // Base wave bracket probabilities: [prism, legendary, rare, advanced]
    const w = S.wave || 1;
    let pPrism, pLeg, pRare, pAdv;
    if (w <= 2) {
      pPrism = 0;      pLeg = 0;      pRare = 0;     pAdv = 0.24;
    } else if (w <= 5) {
      pPrism = 0;      pLeg = 0;      pRare = 0.14;  pAdv = 0.30;
    } else if (w <= 8) {
      pPrism = 0;      pLeg = 0.08;   pRare = 0.25;  pAdv = 0.30;
    } else {
      pPrism = 0.018;  pLeg = 0.13;   pRare = 0.30;  pAdv = 0.28;
    }

    const r = Math.random();
    const cPrism = Math.min(0.06, pPrism * prismMult);
    const cLeg   = cPrism + Math.min(0.28, pLeg * legendMult);
    const cRare  = cLeg + Math.min(0.42, pRare * legendMult);
    const cAdv   = cRare + Math.min(0.36, pAdv * cloverMult);

    let grade = 'normal';
    if (r < cPrism) grade = 'prism';
    else if (r < cLeg) grade = 'legendary';
    else if (r < cRare) grade = 'rare';
    else if (r < cAdv) grade = 'advanced';

    const rank = ['normal', 'advanced', 'rare', 'legendary', 'prism'];
    if (minGrade && rank.indexOf(grade) < rank.indexOf(minGrade)) grade = minGrade;
    return grade;
  }

  // ===== Team Synergy / Class Bond Calculator =====
  function getUnitFamily(classId) {
    if (classId === 'prism_paladin') return 'paladin';
    const cls = D.ALLY_CLASSES[classId];
    return (cls && cls.baseFamily) ? cls.baseFamily : classId;
  }

  function resolveGradeClass(classId, grade) {
    const fam = getUnitFamily(classId);
    const curCls = D.ALLY_CLASSES[classId];
    if (grade === 'prism') {
      if (curCls && (curCls.isPrismClass || curCls.isJesterUnit)) return classId;
      return (D.PRISM_CLASS_MAP && D.PRISM_CLASS_MAP[fam]) || 'prism_paladin';
    }
    if (grade === 'legendary' && D.LEGENDARY_CLASS_MAP) {
      if (curCls && (curCls.isFusion || curCls.isPrismClass || curCls.isJesterUnit || curCls.isLegendaryClass)) return classId;
      if (D.LEGENDARY_CLASS_MAP[fam]) return D.LEGENDARY_CLASS_MAP[fam];
    }
    if (grade === 'rare' && D.ELITE_UPGRADE_MAP) {
      const mapped = D.ELITE_UPGRADE_MAP[fam];
      if (mapped && !(curCls && (curCls.isFusion || curCls.isPrismClass || curCls.isJesterUnit || curCls.isLegendaryClass))) {
        if (Array.isArray(mapped)) {
          // Preserve existing elite identity on grade-up (e.g. Archpriest rare -> legendary stays Archpriest!)
          if (mapped.includes(classId)) return classId;
          // Smart variety bias: gently favor whichever elite variant the player does not yet field
          const owned = new Set(S.allies.map((a) => a.classId));
          const missing = mapped.filter((id) => !owned.has(id));
          if (missing.length > 0 && missing.length < mapped.length && Math.random() < 0.70) {
            return missing[Math.floor(Math.random() * missing.length)];
          }
          return mapped[Math.floor(Math.random() * mapped.length)];
        }
        return mapped;
      }
    }
    return classId;
  }

  function getSetMeta(setId) {
    return (D.SETS || []).find((s) => s.id === setId) || null;
  }

  function getUnitSets(u) {
    if (!u) return [];
    const base = D.ALLY_CLASSES[u.classId];
    const out = [];
    if (base && Array.isArray(base.sets)) {
      for (const sid of base.sets) {
        if (!out.includes(sid)) out.push(sid);
      }
    }
    if (u.trait && u.trait.extraSetId && !out.includes(u.trait.extraSetId)) {
      out.push(u.trait.extraSetId);
    }
    return out;
  }

  function rollWeightedTrait(classId) {
    if (Math.random() >= 0.55) return null;
    const pool = D.TRAITS || [];
    if (!pool.length) return null;
    let total = 0;
    for (const t of pool) total += (t.weight || 10);
    let r = Math.random() * total;
    let picked = pool[0];
    for (const t of pool) {
      r -= (t.weight || 10);
      if (r <= 0) { picked = t; break; }
    }
    if (picked.isEmblem) {
      const baseSets = (D.ALLY_CLASSES[classId] && D.ALLY_CLASSES[classId].sets) || [];
      const candidates = (D.SETS || []).filter((s) => !baseSets.includes(s.id));
      const chosen = candidates.length
        ? candidates[Math.floor(Math.random() * candidates.length)]
        : (D.SETS || [])[0];
      if (chosen) {
        return {
          ...picked,
          extraSetId: chosen.id,
          name: `天选·${chosen.short}纹章 (${chosen.emoji}+1)`,
          short: `🌟${chosen.short}+1`,
        };
      }
    }
    return { ...picked };
  }

  function getActiveSynergies(extra = null) {
    const realAllies = S.allies.filter((u) => !u.isSummon);
    const allUnits = extra && extra.unit ? [...realAllies, extra.unit] : realAllies;
    const allItems = extra && extra.item ? [...S.items, extra.item] : S.items;
    const allCores = extra && extra.core ? [...S.cores, extra.core] : S.cores;

    const setDetails = {};
    const setLevels = {};
    const setCounts = {};
    const activeSets = [];
    const almostSets = [];

    for (const st of (D.SETS || [])) {
      const heroMap = new Map();
      const impMap = new Map();
      const itemMap = new Map();
      const coreMap = new Map();

      for (const u of allUnits) {
        if (getUnitSets(u).includes(st.id)) {
          if (!heroMap.has(u.classId)) heroMap.set(u.classId, u.name);
        }
        for (const imp of (u.imprints || [])) {
          const meta = D.IMPRINTS[imp.id];
          if (meta && Array.isArray(meta.sets) && meta.sets.includes(st.id)) {
            if (!impMap.has(imp.id)) impMap.set(imp.id, meta.name);
          }
        }
      }
      if (extra && extra.imprintId) {
        const meta = D.IMPRINTS[extra.imprintId];
        if (meta && Array.isArray(meta.sets) && meta.sets.includes(st.id)) {
          if (!impMap.has(extra.imprintId)) impMap.set(extra.imprintId, meta.name);
        }
      }
      for (const it of allItems) {
        if (it && !it.consumable && Array.isArray(it.sets) && it.sets.includes(st.id)) {
          if (!itemMap.has(it.id)) itemMap.set(it.id, it.name);
        }
      }
      for (const co of allCores) {
        if (co && Array.isArray(co.sets) && co.sets.includes(st.id)) {
          if (!coreMap.has(co.id)) coreMap.set(co.id, co.name);
        }
      }

      const count = heroMap.size + impMap.size + itemMap.size + coreMap.size;
      const th = Array.isArray(st.thresholds) && st.thresholds.length === 3 ? st.thresholds : [2, 5, 7];
      const tier = count >= th[2] ? 6 : (count >= th[1] ? 4 : (count >= th[0] ? 2 : 0));
      const nextTier = count < th[0] ? th[0] : (count < th[1] ? th[1] : th[2]);
      const detail = {
        ...st,
        count,
        tier,
        displayTier: tier === 6 ? th[2] : (tier === 4 ? th[1] : (tier === 2 ? th[0] : 0)),
        nextTier,
        badgeText: `${st.short} ${count}/${nextTier}`,
        sources: {
          heroes: Array.from(heroMap.values()),
          imprints: Array.from(impMap.values()),
          items: Array.from(itemMap.values()),
          cores: Array.from(coreMap.values()),
        },
      };
      setDetails[st.id] = detail;
      setLevels[st.id] = tier;
      setCounts[st.id] = count;
      if (tier >= 2) activeSets.push(detail);
      else if (count === 1) almostSets.push(detail);
    }

    activeSets.sort((a, b) => (b.tier - a.tier) || (b.count - a.count));
    almostSets.sort((a, b) => b.count - a.count);

    const activeSetCount = activeSets.length;
    const polymath = activeSetCount >= 3;
    const distinctClasses = new Set(allUnits.map((u) => u.classId)).size;

    let hyperCarryId = null;
    if (allUnits.length > 0 && allUnits.length <= 4) {
      const candidates = allUnits
        .filter((u) => u.star >= 2)
        .sort((a, b) => (b.star - a.star) || (b.absorbLv - a.absorbLv));
      if (candidates.length > 0) hyperCarryId = candidates[0].id;
    }

    const totalTierSteps = Object.values(setLevels).reduce((sum, lv) => sum + Math.floor(lv / 2), 0)
      + (polymath ? 1 : 0)
      + (hyperCarryId ? 1 : 0);

    const list = [...activeSets];
    if (polymath && D.FORMATION_BONUSES && D.FORMATION_BONUSES[0]) {
      list.push({ ...D.FORMATION_BONUSES[0], isFormation: true, badgeText: '万象共鸣', count: activeSetCount, tier: 3, nextTier: 3 });
    }
    if (hyperCarryId && D.FORMATION_BONUSES && D.FORMATION_BONUSES[1]) {
      list.push({ ...D.FORMATION_BONUSES[1], isFormation: true, badgeText: '单核霸主', count: 1, tier: 2, nextTier: 2 });
    }

    return {
      setLevels,
      setCounts,
      setDetails,
      activeSets,
      almostSets,
      activeSetCount,
      totalTierSteps,
      polymath,
      hyperCarryId,
      distinctClasses,
      list,
    };
  }

  function getGoldenChargeMax() {
    const syn = S.phase === 'combat' && S.activeSynergies ? S.activeSynergies : getActiveSynergies();
    return (syn && syn.setLevels && syn.setLevels.gambler >= 4) ? 3 : 5;
  }

  function previewSetDelta(extra) {
    const cur = getActiveSynergies();
    const next = getActiveSynergies(extra);
    const upgrades = [];
    const adds = [];
    for (const st of (D.SETS || [])) {
      const c0 = cur.setCounts[st.id] || 0;
      const c1 = next.setCounts[st.id] || 0;
      const t0 = cur.setLevels[st.id] || 0;
      const t1 = next.setLevels[st.id] || 0;
      const disp1 = (next.setDetails[st.id] && next.setDetails[st.id].displayTier) || t1;
      if (t1 > t0) upgrades.push({ set: st, fromTier: t0, toTier: disp1, count: c1 });
      else if (c1 > c0) adds.push({ set: st, count: c1, nextTier: next.setDetails[st.id].nextTier });
    }
    return { upgrades, adds, cur, next };
  }

  function checkSetTierCelebration() {
    if (S.phase !== 'prep' || !S.prevSetLevels) return;
    const syn = getActiveSynergies();
    // Instant gambler perks when reaching tiers mid-prep
    if (syn.setLevels.gambler >= 4 && !S.goldenReady && (S.goldenCharge || 0) >= 3) {
      S.goldenReady = true;
      addFloat(650, 880, '🎲 赌徒(5) · 黄金拉杆就绪!', '#ffe478', 15, { kind: 'event' });
    }
    if (syn.setLevels.gambler >= 2 && !S._gamblerNudgeGrantedWave) {
      S._gamblerNudgeGrantedWave = true;
      S.freeNudges = (S.freeNudges || 0) + 1;
      addFloat(360, 1140, '🎲 命运赌徒(2) · +1免费推格!', '#e4a4ff', 15, { kind: 'event', screenSpace: true });
    }
    let celebrated = false;
    for (const st of (D.SETS || [])) {
      const prevLv = S.prevSetLevels[st.id] || 0;
      const curLv = syn.setLevels[st.id] || 0;
      if (curLv > prevLv) {
        const disp = (syn.setDetails[st.id] && syn.setDetails[st.id].displayTier) || curLv;
        A.playSfx('levelup', 0.56, 40, curLv >= 6 ? 1.24 : (curLv >= 4 ? 1.12 : 1.02));
        addFloat(360, 355, `${st.emoji} 套装激活 · ${st.name} (${disp}件)!`, st.color, curLv >= 4 ? 19 : 16, { kind: 'event', screenSpace: true });
        if (curLv >= 4 && !celebrated) {
          showBanner(`${st.emoji} ${st.name} (${disp}件套) 激活!`, st.tiers[disp] || '', curLv >= 6, 2.3);
          celebrated = true;
        }
      }
      S.prevSetLevels[st.id] = curLv;
    }
    const prevPoly = S.prevSetLevels._polymath || 0;
    const curPoly = syn.polymath ? 1 : 0;
    if (curPoly > prevPoly && !celebrated) {
      A.playSfx('levelup', 0.52, 40, 1.10);
      addFloat(360, 385, '🌈 万象过渡激活 · 全属性+8%!', '#86f2c8', 16, { kind: 'event', screenSpace: true });
    }
    S.prevSetLevels._polymath = curPoly;
  }

  function recomputeAllAllies() {
    for (const u of S.allies) computeUnitStats(u);
    checkSetTierCelebration();
  }

  function computeUnitStats(u) {
    const base = D.ALLY_CLASSES[u.classId];
    const g = D.GRADES[u.grade];
    const syn = getActiveSynergies();
    // Meaningful Absorb LV growth (+3.2% HP, +2.6% ATK, +1.0% SPD per LV) + strong 2★ branch impact!
    const lvBonus = Math.max(0, u.absorbLv - 1);
    let hp = base.hp * g.statMult * (1 + lvBonus * 0.032);
    let atk = base.atk * g.statMult * (1 + lvBonus * 0.026);
    let spd = base.spd * (1 + lvBonus * 0.010);

    if (u.branch) {
      hp *= (1 + ((u.branch.hpMult || 1) - 1) * 0.88);
      atk *= (1 + ((u.branch.atkMult || 1) - 1) * 0.88);
      if (u.branch.id === 'phantom') spd *= 1.18;
    }
    if (u.awakening) {
      hp *= u.awakening.hpMult || 1;
      atk *= u.awakening.atkMult || 1;
      spd *= u.awakening.spdMult || 1;
    }
    if (u.trait) {
      if (u.trait.hpMult) hp *= u.trait.hpMult;
      if (u.trait.atkMult) atk *= u.trait.atkMult;
      if (u.trait.spdMult) spd *= u.trait.spdMult;
    }
    // Continuous Build Resonance Scaling: units matching an active (>=2) Grand Set multiply stats by its cross-wave resonance stacks!
    const uSets = getUnitSets(u);
    let bestResStacks = 0;
    let bestSetTier = 0;
    for (const sid of uSets) {
      const t = (syn.setLevels && syn.setLevels[sid]) || 0;
      if (t >= 2) {
        const rs = getSetResonance(sid);
        if (rs > bestResStacks) bestResStacks = rs;
        if (t > bestSetTier) bestSetTier = t;
      }
    }
    if (bestResStacks > 0) {
      const resStatMult = 1 + bestResStacks * 0.035;
      hp *= resStatMult;
      atk *= resStatMult;
    }
    if (bestSetTier >= 4 && (S.winStreak || 0) > 0) {
      const streakStatMult = 1 + (S.winStreak || 0) * 0.035;
      atk *= streakStatMult;
    }
    // Active Formation & Grand Set passive stat bonuses (Polymath restrained to transition only!)
    if (syn.polymath) { hp *= 1.08; atk *= 1.08; }
    if (syn.hyperCarryId === u.id) { hp *= 1.15; atk *= 1.18; }
    // Gambler (2): every 50G saved adds +3.5% HP & ATK (up to +28%)!
    if (syn.setLevels.gambler >= 2) {
      const goldPower = (S.phase === 'combat' && typeof S.gamblerGoldBuff === 'number')
        ? S.gamblerGoldBuff
        : Math.min(0.28, Math.floor((S.gold || 0) / 50) * 0.035);
      if (goldPower > 0) {
        hp *= (1 + goldPower);
        atk *= (1 + goldPower);
      }
    }

    if (hasCore('war_horn')) { atk *= 1.18; spd *= 1.10; }
    if (hasCore('arcane_capacitor') && syn.totalTierSteps > 0) {
      const capMult = 1 + syn.totalTierSteps * 0.07;
      hp *= capMult;
      atk *= capMult;
    }
    if (hasCore('echo_prism') && (S.echoStacks || 0) > 0) {
      const em = 1 + S.echoStacks * 0.15;
      hp *= em;
      atk *= em;
    }
    const forgeBoost = 1 + 0.20 * countItem('forge_hammer');
    const cBoom = countItem('boomerang');
    if (cBoom && base.role === 'ranged') atk *= (1 + 0.22 * cBoom * forgeBoost);
    const cAegis = countItem('aegis_seal');
    if (cAegis && base.role === 'melee') hp *= (1 + 0.25 * cAegis * forgeBoost);
    const cBoot = countItem('swift_boot');
    if (cBoot) spd *= (1 + 0.14 * cBoot * forgeBoost);
    const cUnity = countItem('unity_neck');
    if (cUnity) {
      const classes = new Set(S.allies.map((x) => x.classId)).size;
      atk *= (1 + 0.08 * classes * cUnity * forgeBoost);
    }

    u.maxHp = Math.round(hp);
    u.atk = Math.round(atk);
    u.spd = Number(spd.toFixed(2));
    u.range = (base.range || 78)
      + ((u.branch && u.branch.id === 'sniper') ? 48 : 0)
      + ((u.branch && u.branch.id === 'halberd') ? 10 : 0);
    if (S.phase === 'prep') u.hp = u.maxHp;
  }

  function spawnAlly(classId, forcedGrade = null, forcedZone = null) {
    const grade = forcedGrade || rollUnitGrade();
    const actualClass = resolveGradeClass(classId, grade);
    const isEliteProc = actualClass !== classId && !!(D.ALLY_CLASSES[actualClass] && D.ALLY_CLASSES[actualClass].isElite);
    const base = D.ALLY_CLASSES[actualClass];
    ensureUnitAssets(base.sprite);
    const pos = findFreeDeployPos(base.preferZone || (base.role === 'melee' ? 'front' : 'back'), forcedZone);
    const trait = rollWeightedTrait(actualClass);
    const unit = {
      id: nextUnitId++,
      classId: actualClass,
      name: base.name,
      sprite: base.sprite,
      scale: (base.scale || 1) * (trait && trait.scaleMult ? trait.scaleMult : 1),
      grade,
      star: 1,
      absorbLv: 1,
      branch: null,
      trait,
      imprints: [],
      locked: grade === 'prism' || grade === 'legendary',
      homeX: pos.x,
      homeY: pos.y,
      x: pos.x,
      y: pos.y,
      hp: base.hp,
      maxHp: base.hp,
      atk: base.atk,
      spd: base.spd,
      range: base.range,
      atkCd: 0,
      atkCount: 0,
      relentlessStacks: 0,
      overdriveReady: false,
      revivedThisWave: false,
      healTimer: 0,
      anim: 'idle',
      animT: Math.random() * 8,
      hitFlash: 0,
      squashT: 0,
      spawnPopT: 0.38,
      knockX: 0,
      attackAnimTimer: 0,
      damageDealt: 0,
      damageTaken: 0,
      healingDone: 0,
      alive: true,
    };
    S.allies.push(unit);
    recomputeAllAllies();
    unit.hp = unit.maxHp;
    addVfx('summon', unit.x, unit.y, unit.x, unit.y, D.GRADES[grade].color, 0.55);

    if (grade === 'prism') {
      triggerPrismShowcase(unit);
    } else if (grade === 'legendary') {
      A.playSfx('prism_fanfare', 0.48, 80, 1.05);
      addFloat(unit.x, unit.y - 54, isEliteProc ? `★传说异化 · ${unit.name}!` : `★传说 ${unit.name}!`, '#d5a8ff', 22);
    } else if (isEliteProc) {
      A.playSfx('upgrade', 0.44, 50);
      addFloat(unit.x, unit.y - 54, `✦高阶异化 · ${unit.name}!`, '#7be2ff', 19);
    } else if (trait && (trait.rarity === 'legendary' || trait.lunchbox)) {
      A.playSfx('upgrade', 0.42, 45);
      addFloat(unit.x, unit.y - 54, `${trait.short} · ${unit.name}!`, trait.rarity === 'legendary' ? '#ffe278' : '#7ef2c8', 17);
    } else {
      A.playSfx('summon_pop', 0.36, 45);
    }
    return unit;
  }

  // ===== Slot Machine Logic =====
  function hasJesterUnlocked() {
    return countItem('jester_mask') > 0 || (getActiveSynergies().setLevels.gambler >= 6);
  }

  function pickWeightedSymbol() {
    const entries = Object.values(D.SYMBOLS);
    // Focus Seal Core: boost wheel weight +55% for classes currently fielded on the battlefield!
    const focusClasses = new Set();
    if (hasCore('focus_seal')) {
      for (const u of S.allies) {
        if (u.isSummon) continue;
        focusClasses.add(u.classId);
        const fam = getUnitFamily(u.classId);
        if (fam) focusClasses.add(fam);
        if (u.classId === 'fusion_spellblade') { focusClasses.add('paladin'); focusClasses.add('wizard'); }
        else if (u.classId === 'fusion_stormrider') { focusClasses.add('knight'); focusClasses.add('ranger'); }
        else if (u.classId === 'fusion_reaper') { focusClasses.add('assassin'); focusClasses.add('spearman'); }
        else if (u.classId === 'fusion_starbow') { focusClasses.add('ranger'); focusClasses.add('wizard'); }
        else if (u.classId === 'fusion_inquisitor') { focusClasses.add('paladin'); focusClasses.add('assassin'); }
        else if (u.classId === 'fusion_dragonlord') { focusClasses.add('spearman'); focusClasses.add('knight'); }
      }
    }
    let total = 0;
    const banSet = new Set(S.bannedSymbols || []);
    const weights = entries.map((e) => {
      let w = e.weight;
      if (e.id === 'jester') {
        const maskW = countItem('jester_mask') > 0 ? 6 : 0;
        const g6W = getActiveSynergies().setLevels.gambler >= 6 ? 7 : 0;
        w = Math.min(10, maskW + g6W);
      } else if (banSet.has(e.id)) {
        w = 0;
      } else if (focusClasses.has(e.id)) {
        w = Math.round(w * 1.55);
      }
      total += w;
      return w;
    });
    let r = Math.random() * total;
    for (let i = 0; i < entries.length; i++) {
      r -= weights[i];
      if (r <= 0) return entries[i].id;
    }
    return entries[0].id;
  }

  function rollGridRandom() {
    for (let i = 0; i < 9; i++) S.grid[i] = pickWeightedSymbol();
    syncReelsToGrid();
    // Slight fun bias: ~32% chance on spin to nudge a near-miss or win if empty
    computeRecommendedNudge();
  }

  function evaluatePaylines(gridArr) {
    const wins = [];
    for (const pl of D.PAYLINES) {
      const syms = pl.cells.map((idx) => gridArr[idx]);
      const nonWild = syms.filter((s) => s !== 'jester');
      if (nonWild.length === 0) {
        wins.push({ ...pl, symbol: 'jester' });
      } else if (nonWild.every((s) => s === nonWild[0])) {
        wins.push({ ...pl, symbol: nonWild[0] });
      }
    }
    return wins;
  }

  function rollPeekSymbol() {
    return pickWeightedSymbol();
  }

  function refreshNextTopSymbols(allowHelpfulSeed = false) {
    const next = [rollPeekSymbol(), rollPeekSymbol(), rollPeekSymbol()];
    // Transparent WYSIWYG fairness: if a spin missed and none of the 3 random peeks would score,
    // optionally pre-seed 1 visible peek BEFORE displaying it so players see an honest puzzle opportunity!
    if (allowHelpfulSeed) {
      const claimed = S.claimedPaylines || new Set();
      let anyWin = false;
      for (let col = 0; col < 3; col++) {
        const sim = S.grid.slice();
        sim[col + 6] = S.grid[col + 3];
        sim[col + 3] = S.grid[col];
        sim[col] = next[col];
        if (evaluatePaylines(sim).some((w) => !claimed.has(w.id))) { anyWin = true; break; }
      }
      const seedChance = hasCore('prism_dice') ? 0.86 : 0.52;
      if (!anyWin && Math.random() < seedChance) {
        const cols = [0, 1, 2].sort(() => Math.random() - 0.5);
        const banSet = new Set(S.bannedSymbols || []);
        const pool = ['paladin', 'ranger', 'spearman', 'wizard', 'knight', 'assassin'].filter((id) => !banSet.has(id));
        outer:
        for (const col of cols) {
          const sim = S.grid.slice();
          sim[col + 6] = S.grid[col + 3];
          sim[col + 3] = S.grid[col];
          for (const cand of pool) {
            sim[col] = cand;
            if (evaluatePaylines(sim).some((w) => !claimed.has(w.id))) {
              next[col] = cand;
              break outer;
            }
          }
        }
      }
    }
    S.nextTopSymbols = next;
  }

  function computeRecommendedNudge() {
    S.recommendedNudgeCol = -1;
    S.nudgeGainByCol = [0, 0, 0];
    if (!S.nextTopSymbols || S.nextTopSymbols.length !== 3) {
      S.nextTopSymbols = [rollPeekSymbol(), rollPeekSymbol(), rollPeekSymbol()];
    }
    const claimed = S.claimedPaylines || new Set();
    let bestCol = -1;
    let bestScore = 0;
    for (let col = 0; col < 3; col++) {
      const sim = S.grid.slice();
      sim[col + 6] = S.grid[col + 3];
      sim[col + 3] = S.grid[col];
      sim[col] = S.nextTopSymbols[col];
      const newWins = evaluatePaylines(sim).filter((w) => !claimed.has(w.id));
      S.nudgeGainByCol[col] = newWins.length;
      if (newWins.length > 0) {
        const hitsCenter = newWins.some((w) => w.cells.includes(4)) && !!S.centerEnchant;
        const score = newWins.length * 10 + (hitsCenter ? 2 : 0);
        if (score > bestScore) {
          bestScore = score;
          bestCol = col;
        }
      }
    }
    if (S.freeNudges > 0) S.recommendedNudgeCol = bestCol;
  }

  function pickBestBlastCell() {
    const scores = Array(9).fill(0);
    const claimed = S.claimedPaylines || new Set();
    for (const pl of D.PAYLINES) {
      if (claimed.has(pl.id)) continue;
      const syms = pl.cells.map((i) => S.grid[i]);
      // Count 2-of-a-kind near misses (the odd cell out gets +2 score!)
      for (let k = 0; k < 3; k++) {
        const a = syms[(k + 1) % 3];
        const b = syms[(k + 2) % 3];
        const cur = syms[k];
        if ((a === b || a === 'jester' || b === 'jester') && cur !== a && cur !== 'jester') {
          scores[pl.cells[k]] += 2;
        }
      }
    }
    let bestIdx = -1;
    let bestScore = -1;
    for (let i = 0; i < 9; i++) {
      if (S.grid[i] === 'jester') continue;
      const s = scores[i] + (i === 4 ? 0.5 : 0); // slight center tie-breaker
      if (s > bestScore) { bestScore = s; bestIdx = i; }
    }
    return bestIdx >= 0 ? bestIdx : 4;
  }

  // ===== Continuous-Strip Mechanical Reel Drum Physics (3 Columns) =====
  const REELS = [0, 1, 2].map(() => ({
    strip: ['paladin', 'paladin', 'paladin'],
    pos: 0,           // row offset: symbol k is drawn at row (k - pos); decreases to scroll DOWN
    speed: 0,         // instantaneous rows/sec (drives motion blur & ratchet ticks)
    state: 'idle',    // 'idle' | 'delay' | 'windup' | 'spin' | 'bounce' | 'nudge'
    t: 0,
    startDelay: 0,
    windDur: 0.07,
    spinDur: 0.55,
    startPos: 0,
    windAmp: 0.22,
    tease: false,
    bounceT: 0,
    bounceAmp: 0.22,
    landFlashT: 0,
    lastTickRow: 0,
    nudgeDur: 0.26,
  }));

  function syncReelsToGrid(col = -1, withBounce = false) {
    const start = col >= 0 ? col : 0;
    const end = col >= 0 ? col : 2;
    for (let c = start; c <= end; c++) {
      const rl = REELS[c];
      rl.strip = [S.grid[c], S.grid[c + 3], S.grid[c + 6]];
      rl.pos = 0;
      rl.speed = 0;
      if (withBounce) {
        rl.state = 'bounce';
        rl.bounceT = 0;
        rl.bounceAmp = 0.22;
        rl.landFlashT = 0.22;
      } else {
        rl.state = 'idle';
        rl.bounceT = 0;
        rl.landFlashT = 0;
      }
    }
  }

  // Analytical C1-continuous speed-profile integral:
  // [0, a]: sin^2 ramp 0 -> 1 | [a, b]: cruise 1.0 | [b, 1]: cos^2 decel 1.0 -> vEnd
  function evalReelProgress(u, a, b, vEnd) {
    const uc = Math.max(0, Math.min(1, u));
    const areaA = 0.5 * a;
    const areaB = b - a;
    const areaC = (1 - b) * (0.5 + 0.5 * vEnd);
    const total = areaA + areaB + areaC;
    let area = 0;
    let v = 0;
    if (uc <= a) {
      const s = uc / a;
      area = a * (0.5 * s - Math.sin(Math.PI * s) / (2 * Math.PI));
      const sn = Math.sin(Math.PI * 0.5 * s);
      v = sn * sn;
    } else if (uc <= b) {
      area = areaA + (uc - a);
      v = 1;
    } else {
      const s = Math.min(1, (uc - b) / (1 - b));
      const cPart = (1 - b) * (0.5 * s + Math.sin(Math.PI * s) / (2 * Math.PI));
      area = areaA + areaB + vEnd * (uc - b) + (1 - vEnd) * cPart;
      const cs = Math.cos(Math.PI * 0.5 * s);
      v = vEnd + (1 - vEnd) * cs * cs;
    }
    return { p: area / total, vNorm: v / total };
  }

  function spawnReelSparks(x, y, count = 6, color = '#ffe384') {
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * (0.15 + Math.random() * 0.7) + (Math.random() - 0.5) * 0.4;
      const spd = 48 + Math.random() * 115;
      UI.reelSparks.push({
        x: x + (Math.random() - 0.5) * 76,
        y: y + (Math.random() - 0.5) * 14,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 22,
        r: 2.2 + Math.random() * 2.6,
        t: 0,
        maxT: 0.26 + Math.random() * 0.20,
        color,
        star: false,
      });
    }
    if (UI.reelSparks.length > 56) UI.reelSparks.splice(0, UI.reelSparks.length - 56);
  }

  function spawnWinBurst(x, y, color = '#ffe478', count = 7) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const spd = 65 + Math.random() * 135;
      UI.reelSparks.push({
        x: x + Math.cos(ang) * (8 + Math.random() * 14),
        y: y + Math.sin(ang) * (8 + Math.random() * 14),
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 36,
        r: 4.0 + Math.random() * 4.2,
        t: 0,
        maxT: 0.36 + Math.random() * 0.26,
        color: i % 3 === 0 ? '#fffbe2' : color,
        star: true,
        rot: Math.random() * Math.PI,
      });
    }
    if (UI.reelSparks.length > 64) UI.reelSparks.splice(0, UI.reelSparks.length - 64);
  }

  function triggerLeverDetent() {
    UI.lever.detentFired = true;
    UI.lever.sparkT = 0.26;
    UI.deckRecoilVel = Math.max(UI.deckRecoilVel, 40);
    A.playSfx('lever_pull', 0.56, 40);
    spawnReelSparks(652, 1086, 6, '#ffd86b');
  }

  function triggerSpin(opts = {}) {
    if (S.phase !== 'prep' || S.spinning || S.cascadePending) return false;
    const isFreeRespin = !!(opts && opts.freeRespin);
    if (!isFreeRespin && S.spinsInWave >= getMaxSpinsPerWave()) {
      addFloat(360, 740, `本波拉杆次数已满 (${getMaxSpinsPerWave()}/${getMaxSpinsPerWave()})`, '#ff9090', 20);
      return false;
    }
    const cost = isFreeRespin ? 0 : spinCost();
    if (!isFreeRespin && S.gold < cost) {
      addFloat(360, 740, '金币不足!', '#ff9090', 22);
      return false;
    }

    A.playSfx('gold', 0.46, 30, 1.04);
    if (!isFreeRespin) {
      S.gold -= cost;
      S._lastSpinCost = cost;
      S.spinsInWave++;
      S.totalSpins++;
      updateQuestProgress('q_spin', 1);
      S._spinIsGolden = !!S.goldenReady;
      if (S.goldenReady) {
        S.goldenReady = false;
        S.goldenCharge = 0;
      }
      S._spinIsX2 = !!(hasCore('x2_lever') && S.x2Bet);
    }
    S.spinning = true;
    S.winLines = [];
    S.winFlashTimer = 0;

    // Trigger physical 3D lever pull (auto pull-down on click, or latch & spring-back on drag)
    if (opts && opts.fromDrag) {
      UI.lever.pull = Math.max(UI.lever.pull, 0.96);
      UI.lever.mode = 'springBack';
      UI.lever.vel = -2.2;
      triggerLeverDetent();
    } else {
      UI.lever.mode = 'autoPull';
      UI.lever.autoT = 0;
      UI.lever.startPull = UI.lever.pull;
      UI.lever.detentFired = false;
      if (opts && opts.fromPill) UI.lever.pillPressT = 0.16;
    }

    // Pre-roll final grid (including 0.4% natural jackpot + 3-spin Bad-Luck Pity!)
    const nextGrid = Array(9);
    if (Math.random() < 0.004) {
      nextGrid.fill('paladin');
    } else {
      for (let i = 0; i < 9; i++) nextGrid[i] = pickWeightedSymbol();
      if (S.drySpins >= 2 && evaluatePaylines(nextGrid).length === 0) {
        const pl = D.PAYLINES[Math.floor(Math.random() * 3)];
        const sym = pickWeightedSymbol();
        for (const ci of pl.cells) nextGrid[ci] = sym;
        S._pityTriggered = true;
      } else {
        S._pityTriggered = false;
      }
    }
    S.pendingGrid = nextGrid;

    // Detect 2-of-a-kind anticipation tease across cols 0 & 1 (horizontal + diagonal paylines!)
    const teasePairs = [
      [0, 1], [3, 4], [6, 7], // H0, H1, H2
      [0, 4], [6, 4],         // D0, D1
    ];
    const teaseSet = new Set();
    for (const [i0, i1] of teasePairs) {
      const a = nextGrid[i0];
      const b = nextGrid[i1];
      if (a === b || a === 'jester' || b === 'jester') {
        teaseSet.add(i0);
        teaseSet.add(i1);
      }
    }
    const hasTease = teaseSet.size > 0;
    S.spinTease = hasTease;
    S.teaseCells = Array.from(teaseSet);

    // Build continuous physical reel strips: [final3, ...random intermediate..., old3]
    const banSetStrip = new Set(S.bannedSymbols || []);
    const symPool = Object.keys(D.SYMBOLS).filter((s) => (s !== 'jester' || hasJesterUnlocked()) && !banSetStrip.has(s));
    const colTravel = [10, 15, hasTease ? 27 : 19];
    const colDelays = opts && opts.fromDrag ? [0.0, 0.055, 0.11] : [0.05, 0.105, 0.16];
    const colSpinDurs = [0.46, 0.64, hasTease ? 1.18 : 0.80];

    for (let c = 0; c < 3; c++) {
      const rl = REELS[c];
      const travel = colTravel[c];
      const strip = new Array(travel + 3);
      // Final visible 3 symbols at index 0..2 (pos = 0)
      strip[0] = nextGrid[c];
      strip[1] = nextGrid[c + 3];
      strip[2] = nextGrid[c + 6];
      // Intermediate rolling symbols (avoid consecutive duplicates for crisp visual rhythm)
      let prev = strip[2];
      for (let k = 3; k < travel; k++) {
        let pick = symPool[Math.floor(Math.random() * symPool.length)];
        if (pick === prev && symPool.length > 1) {
          pick = symPool[(symPool.indexOf(pick) + 1 + Math.floor(Math.random() * (symPool.length - 1))) % symPool.length];
        }
        strip[k] = pick;
        prev = pick;
      }
      // Keep the visible top-peeking symbol seamlessly attached right above row 0 when spin launches!
      if (travel > 3 && S.nextTopSymbols && S.nextTopSymbols[c]) {
        strip[travel - 1] = S.nextTopSymbols[c];
      }
      // Initial currently visible 3 symbols at index travel..travel+2 (pos = travel)
      strip[travel] = S.grid[c];
      strip[travel + 1] = S.grid[c + 3];
      strip[travel + 2] = S.grid[c + 6];

      rl.strip = strip;
      rl.startPos = travel;
      rl.pos = travel + (opts && opts.fromDrag ? 0.22 : 0);
      rl.speed = 0;
      rl.startDelay = colDelays[c];
      rl.windDur = opts && opts.fromDrag ? 0.025 : 0.068;
      rl.windAmp = 0.22;
      rl.spinDur = colSpinDurs[c];
      rl.tease = (c === 2 && hasTease);
      rl.t = 0;
      rl.state = colDelays[c] > 0 ? 'delay' : 'windup';
      rl.bounceT = 0;
      rl.bounceAmp = rl.tease ? 0.28 : 0.22;
      rl.landFlashT = 0;
      rl.lastTickRow = Math.floor(travel);
    }

    S.reelStopped = [false, false, false];
    S.spinTimer = colDelays[2] + (opts && opts.fromDrag ? 0.025 : 0.068) + colSpinDurs[2] + 0.05;

    if (S.spinsInWave === 1) {
      S.freeNudges = Math.max(S.freeNudges, 1);
    }
    return true;
  }

  // ===== Canvas UI Motion & Micro-Interaction State (60fps) =====
  const UI = {
    dispGold: 260,
    dispEssence: 4,
    dispDps: 0,
    lastGold: 260,
    lastLives: 5,
    lastEssence: 4,
    lastCap: 0,
    popGold: 0,
    popLives: 0,
    popEssence: 0,
    popCap: 0,
    reelBounce: [0, 0, 0], // legacy timer synced alongside REELS bounce
    nudgePressT: [0, 0, 0],
    reelSparks: [],        // landing, win-burst & lever detent sparkle motes
    summonArcs: [],        // glowing energy comets flying from matched cells to summoned heroes
    winCallout: null,      // top-bezel fantasy callout ribbon on 3-in-a-row win
    deckRecoil: 0,
    deckRecoilVel: 0,
    lever: {
      pull: 0,             // 0 = upright rest, 1 = fully pulled down
      vel: 0,
      mode: 'idle',        // 'idle' | 'dragging' | 'autoPull' | 'springBack'
      autoT: 0,
      autoDur: 0.145,
      startPull: 0,
      dragStartY: 0,
      dragStartTime: 0,
      dragMoved: false,
      dragTicked: false,
      detentFired: false,
      sparkT: 0,
      pillPressT: 0,
    },
    tapRipples: [],        // { x, y, t, maxT, color }
    shakeT: 0,
    shakeMag: 0,
    hitstopT: 0,
    bossIntroT: 0,
    prismIntroT: 0,
    chainDropT: 0,
    breachFlashT: 0,
    camX: 0,
    lastPhase: 'prep',
  };

  function spawnTapRipple(x, y, color = '#ffe278') {
    UI.tapRipples.push({ x, y, t: 0, maxT: 0.34, color });
    if (UI.tapRipples.length > 8) UI.tapRipples.shift();
  }

  function triggerShake(mag = 6, dur = 0.28) {
    UI.shakeMag = Math.max(UI.shakeMag, mag);
    UI.shakeT = Math.max(UI.shakeT, dur);
  }

  function finishSpin() {
    S.spinning = false;
    if (S.pendingGrid) {
      S.grid = S.pendingGrid.slice();
      S.pendingGrid = null;
    }
    S.claimedPaylines = new Set();
    S.reelStopped = [true, true, true];
    S.spinTease = false;
    S.teaseCells = [];
    if (S._pityTriggered) {
      S._pityTriggered = false;
      addFloat(360, 818, '运势保底连线!', '#ffe278', 15, { kind: 'event' });
    }
    const winCount = evaluatePaylines(S.grid).length;

    // Rule-Bending Core: Twisted Bell — auto free respin on 1st dry spin of each wave!
    if (winCount === 0 && hasCore('twisted_bell') && !S.twistedUsedThisWave) {
      S.twistedUsedThisWave = true;
      A.playSfx('levelup', 0.45, 30, 1.15);
      addFloat(360, 804, '🔔 扭曲之铃 · 免费重摇!', '#ffe484', 16, { kind: 'event' });
      spawnReelSparks(360, 960, 10, '#ffe484');
      setTimeout(() => {
        if (S.phase === 'prep' && !S.spinning) triggerSpin({ freeRespin: true });
      }, 420);
      return;
    }

    S.drySpins = winCount === 0 ? (S.drySpins || 0) + 1 : 0;

    // Golden Lever Pity Charge (+1 per spin -> ready at 5, or 3 with Gambler 4!)
    const gMax = getGoldenChargeMax();
    if (winCount === 0 && S._spinIsGolden) {
      // Preserve Golden Lever charge if this spin missed so the player never loses their pity!
      S.goldenReady = true;
      S._spinIsGolden = false;
    } else if (!S.goldenReady) {
      S.goldenCharge = Math.min(gMax, (S.goldenCharge || 0) + 1);
      if (S.goldenCharge >= gMax) {
        S.goldenReady = true;
        addFloat(650, 880, '★ 黄金拉杆就绪!', '#ffe478', 15, { kind: 'event' });
        spawnReelSparks(666, 892, 10, '#ffe478');
      }
    }

    resolveGridWins(false, 0);
    refreshNextTopSymbols(winCount === 0);
    computeRecommendedNudge();
  }

  function triggerNudge(col) {
    if (S.phase !== 'prep' || S.spinning || S.freeNudges <= 0) return;
    A.playSfx('nudge_click', 0.54, 25);
    UI.reelBounce[col] = 0.34;
    UI.nudgePressT[col] = 0.20;
    UI.deckRecoilVel = Math.max(UI.deckRecoilVel, 18);
    S.freeNudges--;
    S.usedNudgeThisWave = true;

    // Shift column down by 1 and drop the EXACT visible Peek-Next symbol (100% deterministic WYSIWYG!)
    const prevTop = S.grid[col];
    const prevMid = S.grid[col + 3];
    const prevBot = S.grid[col + 6];
    const topSym = (S.nextTopSymbols && S.nextTopSymbols[col]) ? S.nextTopSymbols[col] : rollPeekSymbol();
    S.grid[col + 6] = prevMid;
    S.grid[col + 3] = prevTop;
    S.grid[col] = topSym;

    // Immediately roll the next peeking symbol for this column
    if (!S.nextTopSymbols || S.nextTopSymbols.length !== 3) {
      S.nextTopSymbols = [rollPeekSymbol(), rollPeekSymbol(), rollPeekSymbol()];
    }
    S.nextTopSymbols[col] = rollPeekSymbol();

    // Idea 3: Golden Lever Resonance — a winning Nudge can detonate a ready Golden Lever for guaranteed +1 rarity upgrade!
    const claimedNow = S.claimedPaylines || new Set();
    const nudgeNewWins = evaluatePaylines(S.grid).filter((w) => !claimedNow.has(w.id));
    if (S.goldenReady && nudgeNewWins.length > 0) {
      S.goldenReady = false;
      S.goldenCharge = 0;
      S._nudgeIsGolden = true;
      spawnReelSparks(666, 892, 10, '#ffe878');
      spawnReelSparks(REEL_COL_X[col], REEL_CLIP.y + 52, 10, '#ffe878');
    } else {
      S._nudgeIsGolden = false;
    }

    // Smooth 1-row downward mechanical roll animation on the nudged column!
    const rl = REELS[col];
    rl.strip = [topSym, prevTop, prevMid, prevBot];
    rl.pos = 1.0;
    rl.speed = 4.2;
    rl.state = 'nudge';
    rl.t = 0;
    rl.nudgeDur = 0.28;
    rl.landFlashT = 0.20;
    spawnReelSparks(REEL_COL_X[col], REEL_CLIP.y + REEL_CLIP.h - 14, 5, '#ffe694');

    resolveGridWins(true);
    computeRecommendedNudge();
  }

  function executeCascadeDrop(clearedCells, chainDepth) {
    if (S.phase !== 'prep') { S.cascadePending = false; return; }
    const cellSet = new Set(clearedCells);
    for (let col = 0; col < 3; col++) {
      const survivors = [];
      for (let row = 2; row >= 0; row--) {
        const idx = row * 3 + col;
        if (!cellSet.has(idx)) survivors.push(S.grid[idx]);
      }
      const dropped = 3 - survivors.length;
      if (dropped === 0) continue;
      const newTops = [];
      for (let k = 0; k < dropped; k++) newTops.push(pickWeightedSymbol());
      const finalCol = [...newTops, ...survivors.reverse()]; // row 0, 1, 2
      S.grid[col] = finalCol[0];
      S.grid[col + 3] = finalCol[1];
      S.grid[col + 6] = finalCol[2];

      const rl = REELS[col];
      rl.strip = [finalCol[0], finalCol[1], finalCol[2], finalCol[2]];
      rl.pos = Math.min(1.0, dropped * 0.65);
      rl.speed = 5.0;
      rl.state = 'nudge';
      rl.t = 0;
      rl.nudgeDur = 0.28;
      rl.landFlashT = 0.24;
      spawnReelSparks(REEL_COL_X[col], REEL_CLIP.y + REEL_CLIP.h * 0.5, 6, '#ffe278');
    }
    S.cascadePending = false;
    S.claimedPaylines = new Set();
    A.playSfx('cascade', 0.58, 30, 1.0 + Math.min(0.32, chainDepth * 0.14));
    const nextWins = evaluatePaylines(S.grid);
    if (nextWins.length > 0) {
      addFloat(360, 780, chainDepth >= 2 ? `👑 ${chainDepth + 1}× 超级连消!` : `🔥 ${chainDepth + 1}× 连消暴击!`, '#ffe478', 18, { kind: 'event' });
      triggerShake(5 + chainDepth * 2, 0.22);
      resolveGridWins(false, chainDepth);
    } else if (S.pendingCoreChoice && S.phase === 'prep') {
      openCoreModal();
    }
    computeRecommendedNudge();
  }

  function resolveGridWins(fromNudge, chainDepth = 0) {
    if (!S.claimedPaylines) S.claimedPaylines = new Set();
    const allWins = evaluatePaylines(S.grid);
    const wins = allWins.filter((w) => !S.claimedPaylines.has(w.id));
    S.winLines = wins;
    if (wins.length === 0) return;
    for (const w of wins) S.claimedPaylines.add(w.id);

    S.winFlashDur = 1.65;
    S.winFlashTimer = 1.65;
    UI.deckRecoilVel = Math.max(UI.deckRecoilVel, wins.length >= 2 ? 26 : 16);
    if (wins.length >= 2 || chainDepth > 0 || (!fromNudge && S._spinIsGolden) || (fromNudge && S._nudgeIsGolden)) {
      A.playSfx('jackpot', 0.56, 55, 1.0 + Math.min(0.24, chainDepth * 0.10));
    } else {
      A.playSfx('levelup', 0.50, 55, 1.04);
    }

    if (!S.wonThisWave && hasCore('witch_torch')) {
      S.gold += 25;
      addFloat(360, 720, '🔥 女巫火把 +25G!', '#ffe278', 22);
    }
    S.wonThisWave = true;

    const isGoldenWin = chainDepth === 0 && ((!fromNudge && !!S._spinIsGolden) || (fromNudge && !!S._nudgeIsGolden));
    const isGoldenNudge = fromNudge && isGoldenWin;
    const isX2Win = !fromNudge && chainDepth === 0 && !!S._spinIsX2;
    if (chainDepth === 0) {
      S._spinIsGolden = false;
      S._nudgeIsGolden = false;
      S._spinIsX2 = false;
    }

    const isDouble = wins.length === 2;
    const isJackpot = wins.length >= 3;
    let prismSpawned = null;
    let centerGoldTotal = 0;

    wins.forEach((w, idx) => {
      let cls = w.symbol;
      let forcedGrade = null;
      const hitsCenter = w.cells.includes(4);
      if (cls === 'jester') {
        cls = 'jester_chaos';
        forcedGrade = 'rare';
        const jBonus = 30;
        S.gold += jBonus;
        triggerShake(6, 0.25);
        addFloat(360, 742, `🃏 小丑狂欢! +${jBonus}G`, '#ffe278', 16, { kind: 'event' });
      }
      if (isDouble && idx === 1 && !forcedGrade) {
        forcedGrade = rollUnitGrade('advanced');
      }
      if (isJackpot && idx === wins.length - 1) {
        forcedGrade = getWaveMaxGrade(S.wave || 1);
      }
      // Compute rarity upgrade steps: capped at +1 step & clamped to current wave ceiling (no W1 Prism / W2 triple-jump!)
      let upSteps = (isGoldenWin ? 1 : 0) + (chainDepth > 0 ? 1 : 0);
      if (hitsCenter && (S.centerEnchant === 'upgrade' || S.centerEnchant === 'both')) upSteps += 1;
      if (hitsCenter && (S.centerEnchant === 'gold' || S.centerEnchant === 'both')) centerGoldTotal += 25;
      upSteps = Math.min(1, upSteps);

      let finalGrade = forcedGrade || rollUnitGrade();
      if (upSteps > 0) finalGrade = stepGradeUp(finalGrade, upSteps);
      finalGrade = clampGradeToWave(finalGrade, S.wave || 1);

      const spawnCopies = isX2Win ? 2 : 1;
      let lastSpawned = null;
      for (let cp = 0; cp < spawnCopies; cp++) {
        const spawned = spawnAlly(cls, finalGrade);
        lastSpawned = spawned;
        if (finalGrade === 'prism') prismSpawned = spawned;
      }
      // Enrich winLine metadata for rarity-colored payline beams & callout ribbon
      const gradeMeta = D.GRADES[finalGrade] || D.GRADES.normal;
      const accentColor = finalGrade === 'normal' ? '#f5a623' : (gradeMeta.color || '#f5a623');
      w.grade = finalGrade;
      w.color = accentColor;
      w.unitName = (lastSpawned && lastSpawned.name) || (D.SYMBOLS[cls] && D.SYMBOLS[cls].name) || '英雄';

      // Staggered jewel spark burst + summon energy comet arcing from the 3 matched cells to the new hero!
      w.cells.forEach((ci, stepIdx) => {
        const pc = cellCenter(ci);
        spawnWinBurst(pc.x, pc.y, accentColor, isJackpot ? 8 : (isDouble ? 6 : 5));
        if (lastSpawned) {
          const tx = lastSpawned.x - (UI.camX || 0);
          const ty = lastSpawned.y - 26;
          const midX = (pc.x + tx) * 0.5 + (stepIdx - 1) * 58;
          const midY = Math.min(pc.y, ty) - 95 - stepIdx * 18;
          UI.summonArcs.push({
            x0: pc.x, y0: pc.y,
            cx: midX, cy: midY,
            x1: tx, y1: ty,
            color: accentColor,
            delay: idx * 0.07 + stepIdx * 0.055,
            t: 0,
            maxT: 0.46,
            doneBurst: false,
          });
        }
      });
      if (UI.summonArcs.length > 18) UI.summonArcs.splice(0, UI.summonArcs.length - 18);
    });

    // Crisp top-bezel 3-in-a-row callout ribbon (sits cleanly in y=794..826, zero overlap with reels or Core pill!)
    const primaryWin = wins[wins.length - 1];
    const pGrade = D.GRADES[primaryWin.grade] || D.GRADES.normal;
    if (isJackpot) {
      UI.winCallout = { text: isGoldenNudge ? `👑 黄金推格 · ${wins.length}线大满贯!` : `👑 ${wins.length}线大满贯 · 圣光觉醒!`, color: '#ffe87a', border: '#ffe478', t: 0, maxT: 1.6 };
    } else if (isDouble) {
      UI.winCallout = { text: isGoldenNudge ? '👑 黄金推格 · 双线升阶连消!' : '🔥 双线连爆 · 触发连消!', color: '#ffe278', border: '#ffb84d', t: 0, maxT: 1.5 };
    } else if (isGoldenNudge) {
      UI.winCallout = { text: `★ 黄金推格 · ${primaryWin.unitName} 品质升阶!`, color: '#ffe87a', border: '#ffe478', t: 0, maxT: 1.55 };
    } else if (chainDepth > 0) {
      UI.winCallout = { text: `⚡ ${chainDepth + 1}× 连消三连 · ${primaryWin.unitName}!`, color: '#ffe884', border: primaryWin.color || '#ffd966', t: 0, maxT: 1.45 };
    } else {
      const gradeTag = primaryWin.grade && primaryWin.grade !== 'normal' ? `${pGrade.name} · ` : '';
      UI.winCallout = {
        text: `✦ ${gradeTag}${primaryWin.unitName} 三连召唤!`,
        color: primaryWin.grade === 'normal' ? '#fff3c4' : primaryWin.color,
        border: primaryWin.color || '#ffd966',
        t: 0,
        maxT: 1.4,
      };
    }

    if (isGoldenWin) {
      addFloat(360, 704, '★ 黄金拉杆 · 品质直升!', '#ffe878', 17, { kind: 'event' });
    }
    if (isX2Win) {
      addFloat(360, 724, '2× 豪赌双倍召唤!', '#ff9854', 16, { kind: 'event' });
    }
    if (centerGoldTotal > 0) {
      S.gold += centerGoldTotal;
      addFloat(360, 960, `中心镀金 +${centerGoldTotal}G!`, '#ffe278', 15, { kind: 'gold' });
    }

    const diceBonus = hasCore('prism_dice') ? 15 : 0;
    if (isJackpot) {
      S.gold += 35 + diceBonus;
      addFloat(360, 704, `👑 +${35 + diceBonus}G 大满贯赏金!`, '#ffe278', 16, { kind: 'gold' });
    } else if (isDouble) {
      S.gold += 15 + diceBonus;
      addFloat(360, 704, `✨ +${15 + diceBonus}G 双线赏金!`, '#ffe278', 15, { kind: 'gold' });
    }
    if (prismSpawned) {
      triggerPrismShowcase(prismSpawned);
    }

    if (fromNudge) {
      addFloat(360, 790, `推格逆转! +${wins.length} 单位`, '#ffe278', 24);
    }

    // Grand Cascade Combo: triggers automatically on 2+ lines OR on 1st single-line win with Double Ledger Core!
    const hasDL = hasCore('double_ledger');
    const maxChain = hasDL ? 3 : 1;
    const allowCascade = chainDepth < maxChain && (
      wins.length >= 2 || (hasDL && !S.doubleLedgerUsedThisWave)
    );
    if (allowCascade) {
      if (hasDL && wins.length === 1) S.doubleLedgerUsedThisWave = true;
      const winCells = [];
      for (const w of wins) for (const ci of w.cells) winCells.push(ci);
      S.cascadePending = true;
      for (const ci of new Set(winCells)) {
        const pc = cellCenter(ci);
        addVfx('pop', pc.x, pc.y, pc.x, pc.y, '#ffe478', 0.34);
      }
      setTimeout(() => executeCascadeDrop(winCells, chainDepth + 1), 430);
    }

    if (isOverCap() && S._overCapNotifiedWave !== S.wave) {
      S._overCapNotifiedWave = S.wave;
      const curPop = S.allies.filter((u) => !u.isSummon).length;
      showBanner('⚠️ 人口超限 · 开战前需吞噬', `当前 ${curPop}/${S.commandLimit}，可继续拉杆/推格，开战前吞噬即可`, false, 2.2);
    }
  }

  function executeJesterTransform() {
    if (S.phase !== 'prep' || S.spinning || S.jesterCharges <= 0) return false;
    if (S.spinsInWave <= 0) {
      addFloat(360, 760, '请先拉杆 1 次后再使用点化小丑!', '#ffba78', 15, { kind: 'event' });
      S.jesterMode = false;
      return false;
    }
    const idx = S.jesterTargetCell;
    if (S.grid[idx] === 'jester') {
      addFloat(360, 760, '该格已是小丑百搭，请选其他格!', '#ffba78', 15, { kind: 'event' });
      return false;
    }
    const col = idx % 3;
    S.jesterCharges = 0;
    S.jesterUsedThisWave = true;
    S.jesterMode = false;
    S.grid[idx] = 'jester';
    UI.reelBounce[col] = 0.44;
    syncReelsToGrid(col, true);
    const pc = cellCenter(idx);
    A.playSfx('levelup', 0.65, 30, 1.18);
    triggerShake(6, 0.24);
    addVfx('blast', pc.x, pc.y, pc.x, pc.y, '#d58cff', 0.44);
    addFloat(pc.x, pc.y - 24, '点化小丑百搭!', '#ffe482', 16, { kind: 'event' });
    resolveGridWins(true);
    computeRecommendedNudge();
    return true;
  }

  // ===== Core Pillar: Tiered Imprint Selection, Absorb, 2★/3★ Promotion & Hero Fusion =====
  function getDonorInheritImprintId(rec, don) {
    const baseImp = D.ALLY_CLASSES[don.classId].imprint.id;
    const tierPool = D.GRADE_IMPRINT_MAP && D.GRADE_IMPRINT_MAP[don.grade];
    // High-grade donors (Advanced/Rare/Legendary/Prism) grant high-tier imprints if recipient already has base or donor is rare+
    if (tierPool && tierPool.length > 0 && (don.grade === 'rare' || don.grade === 'legendary' || don.grade === 'prism' || rec.imprints.some((x) => x.id === baseImp))) {
      return tierPool[(don.id || 0) % tierPool.length];
    }
    return baseImp;
  }

  // Unified Star Promotion = Visual Tier Evolution!
  // Base (normal/advanced) -> 2★ evolves into Rare Elite; Rare -> 3★ evolves into Legendary; Legendary -> 3★ ascends into Prism Apex!
  function getPromotionEvolution(u, targetStar) {
    if (!u || u.isSummon) return null;
    const cls = D.ALLY_CLASSES[u.classId];
    if (!cls || cls.isFusion || cls.isPrismClass || cls.isJesterUnit) return null;
    if (targetStar === 2 && (u.grade === 'normal' || u.grade === 'advanced')) {
      const nextClsId = resolveGradeClass(u.classId, 'rare');
      if (nextClsId && nextClsId !== u.classId && D.ALLY_CLASSES[nextClsId]) {
        return { grade: 'rare', classId: nextClsId, cls: D.ALLY_CLASSES[nextClsId] };
      }
    } else if (targetStar === 3 && u.grade === 'rare') {
      const nextClsId = resolveGradeClass(u.classId, 'legendary');
      if (nextClsId && nextClsId !== u.classId && D.ALLY_CLASSES[nextClsId]) {
        return { grade: 'legendary', classId: nextClsId, cls: D.ALLY_CLASSES[nextClsId] };
      }
    } else if (targetStar === 3 && u.grade === 'legendary') {
      const nextClsId = resolveGradeClass(u.classId, 'prism');
      if (nextClsId && nextClsId !== u.classId && D.ALLY_CLASSES[nextClsId]) {
        return { grade: 'prism', classId: nextClsId, cls: D.ALLY_CLASSES[nextClsId] };
      }
    }
    return null;
  }

  function applyUnitEvolution(u, evo) {
    if (!u || !evo || !evo.cls) return false;
    u.classId = evo.classId;
    u.name = evo.cls.name;
    u.sprite = evo.cls.sprite;
    ensureUnitAssets(u.sprite);
    u.scale = (evo.cls.scale || 1) * (u.trait && u.trait.scaleMult ? u.trait.scaleMult : 1);
    u.grade = evo.grade;
    if (evo.grade === 'prism' || evo.grade === 'legendary') u.locked = true;
    u.spawnPopT = 0.48;
    return true;
  }

  function getFusionGoldCost(opts = {}) {
    if (opts && (opts.fromScroll || opts.freeCost)) return 0;
    return hasCore('fusion_catalyst') ? 0 : 120;
  }

  function isPairEligibleForFusion(u, partner, opts = {}) {
    if (!u || !partner || u.id === partner.id || u.isSummon || partner.isSummon) return false;
    if ((D.ALLY_CLASSES[u.classId] && D.ALLY_CLASSES[u.classId].isFusion) || (D.ALLY_CLASSES[partner.classId] && D.ALLY_CLASSES[partner.classId].isFusion)) return false;
    const w = S.wave || 1;
    const uTier = getUnitVisualTier(u, false);
    const pTier = getUnitVisualTier(partner, false);
    const uElite = u.star >= 2 && uTier >= 1;
    const pElite = partner.star >= 2 && pTier >= 1;
    if (opts && opts.fromScroll) {
      // Mythic Scroll (8 Essence): W5+ and at least 1 unit is 2★ Mid-Tier Elite + partner >= LV.4 (or Mid-Tier)
      if (w < 5) return false;
      return (uElite && (partner.absorbLv >= 4 || pTier >= 1)) || (pElite && (u.absorbLv >= 4 || uTier >= 1));
    }
    if (hasCore('fusion_catalyst')) {
      // Fusion Catalyst Core: W5+, 1 unit must be 2★ Mid-Tier Elite + partner >= LV.5 (or 2★ Elite), 0G fee, +2LV
      if (w < 5) return false;
      return (uElite && (partner.absorbLv >= 5 || pElite)) || (pElite && (u.absorbLv >= 5 || uElite));
    }
    // Standard Mythic Fusion: W6+ (after Judgment Wave) & BOTH units must be 2★ Mid-Tier Elites (zero 1★ base skips!)
    if (w < 6) return false;
    return uElite && pElite;
  }

  function findPairFusionOption(u, partner, opts = {}) {
    if (!u || !partner || u.id === partner.id || u.isSummon || partner.isSummon || S.phase !== 'prep') return null;
    if (!isPairEligibleForFusion(u, partner, opts)) return null;
    const uFam = getUnitFamily(u.classId);
    const pFam = getUnitFamily(partner.classId);
    for (const rec of (D.FUSION_RECIPES || [])) {
      if ((uFam === rec.a && pFam === rec.b) || (uFam === rec.b && pFam === rec.a)) {
        return { kind: 'mythic', recipe: rec, partner, resultClass: rec.result, resultGrade: 'legendary', cost: getFusionGoldCost(opts), label: `神话融合 → ${rec.name}` };
      }
    }
    return null;
  }

  function getUnitVisualTier(u, isEnemy) {
    if (!u || isEnemy || u.isSummon) return 0;
    const cls = D.ALLY_CLASSES[u.classId];
    if (u.grade === 'prism' || (cls && cls.isPrismClass)) return 3;
    if (u.grade === 'legendary' || (cls && (cls.isLegendaryClass || cls.isFusion))) return 2;
    if (u.grade === 'rare' || (cls && cls.isElite)) return 1;
    return 0;
  }

  function getUnitTierScale(u, isEnemy) {
    if (!u || isEnemy || u.isSummon) return 1.00;
    const tier = getUnitVisualTier(u, false);
    return tier === 3 ? 1.22 : (tier === 2 ? 1.13 : (tier === 1 ? 1.02 : 0.90));
  }

  function getRoleBadgeText(cls) {
    if (!cls) return '⚔️近战';
    if (cls.role === 'ranged') return (cls.range || 240) <= 255 ? '⚡中远程' : '🏹远程';
    return '⚔️近战';
  }

  function findFusionOption(u, preferredPartnerId = null, opts = {}) {
    if (!u || S.phase !== 'prep') return null;
    if (preferredPartnerId != null) {
      const pref = S.allies.find((x) => x.id === preferredPartnerId);
      const exact = findPairFusionOption(u, pref, opts);
      if (exact) return exact;
    }
    const minWave = (hasCore('fusion_catalyst') || (opts && opts.fromScroll)) ? 5 : 6;
    if ((S.wave || 1) < minWave) return null;
    const others = S.allies.filter((x) => x.id !== u.id && !x.isSummon);
    // Cross-Class Mythic Fusion only (3 Melee + 3 Ranged/Mid-Ranged; requires real Mid-Tier 2★ Elites!)
    const uFam = getUnitFamily(u.classId);
    for (const rec of (D.FUSION_RECIPES || [])) {
      let partnerClass = null;
      if (uFam === rec.a) partnerClass = rec.b;
      else if (uFam === rec.b) partnerClass = rec.a;
      if (!partnerClass || (D.ALLY_CLASSES[u.classId] && D.ALLY_CLASSES[u.classId].isFusion)) continue;
      const partner = others.find((x) =>
        getUnitFamily(x.classId) === partnerClass &&
        isPairEligibleForFusion(u, x, opts)
      );
      if (partner) {
        return { kind: 'mythic', recipe: rec, partner, resultClass: rec.result, resultGrade: 'legendary', cost: getFusionGoldCost(opts), label: `神话融合 → ${rec.name}` };
      }
    }
    return null;
  }

  function performFusion(unitId, preferredPartnerId = null, opts = {}) {
    const u = S.allies.find((x) => x.id === unitId);
    const opt = findFusionOption(u, preferredPartnerId, opts);
    if (!u || !opt) return false;
    const goldCost = getFusionGoldCost(opts);
    if (goldCost > 0 && S.gold < goldCost) {
      A.playSfx('click');
      addFloat(u.x, u.y - 60, `融合需 ${goldCost}G (当前 ${S.gold}G)`, '#ff9090', 15, { kind: 'event' });
      return false;
    }
    const pIdx = S.allies.findIndex((x) => x.id === opt.partner.id);
    if (pIdx === -1) return false;
    const p = S.allies[pIdx];
    if (goldCost > 0) S.gold -= goldCost;

    const base = D.ALLY_CLASSES[opt.resultClass];
    const extraLv = 1 + (hasCore('fusion_catalyst') ? 2 : 0) + countItem('forge_hammer') + (opts.bonusLv || 0);
    const mergedLv = Math.max(u.absorbLv, p.absorbLv) + extraLv;
    const mergedStar = Math.max(u.star, p.star);

    // Transform u into the fused hero & merge all imprints cleanly!
    u.classId = opt.resultClass;
    u.name = base.name;
    u.sprite = base.sprite;
    ensureUnitAssets(u.sprite);
    u.scale = base.scale || 1;
    u.grade = opt.resultGrade;
    u.star = mergedStar;
    u.absorbLv = mergedLv;
    u.branch = opt.kind === 'mythic' ? null : (u.branch || p.branch);
    u.locked = opt.resultGrade === 'prism' || opt.resultGrade === 'legendary';
    const maxSlots = getUnitMaxSlots(u);
    // Guarantee mythic hero's signature legendary/prism imprint!
    const sigImp = base.imprint.id;
    const impMap = new Map();
    for (const im of [...u.imprints, ...p.imprints]) {
      impMap.set(im.id, Math.min(5, (impMap.get(im.id) || 0) + im.lv));
    }
    if (opt.kind === 'mythic' && !impMap.has(sigImp)) {
      impMap.set(sigImp, 1);
    }
    u.imprints = Array.from(impMap.entries()).slice(0, maxSlots).map(([id, lv]) => ({ id, lv }));

    // Remove partner
    S.allies.splice(pIdx, 1);
    S.totalAbsorbs++;
    if (opt.kind === 'mythic' || opt.resultGrade === 'prism') {
      S.echoStacks = (S.echoStacks || 0) + 1;
    }
    addSetResonance(getUnitSets(u), 2, '神话融合');
    recomputeAllAllies();
    u.hp = u.maxHp;
    u.spawnPopT = 0.56;
    S.lastAbsorbFx = { kind: 'fusion', slotIdx: -1, lvGain: extraLv, ts: performance.now() };

    // Dramatic Mythic Fusion VFX & Fanfare!
    UI.hitstopT = 0.05;
    triggerShake(9.5, 0.36);
    A.playSfx(opt.kind === 'mythic' ? 'prism_fanfare' : 'upgrade', 0.68, 30, 1.04);
    const fCol = opt.kind === 'mythic' ? (base.fusionAura || '#ffe278') : D.GRADES[u.grade].color;
    addVfx('absorb', p.x, p.y, u.x, u.y, '#ffe278', 0.52);
    addVfx('absorb', p.x - 14, p.y - 10, u.x, u.y - 8, fCol, 0.60);
    addVfx('absorb', p.x + 14, p.y + 6, u.x, u.y - 4, '#fff2b0', 0.44);
    addVfx('fusion_nova', u.x, u.y - 24, u.x, u.y - 24, fCol, 0.68);
    addVfx('summon', u.x, u.y, u.x, u.y, fCol, 0.78);
    addVfx('shockwave', u.x, u.y - 6, u.x, u.y - 6, '#ffe278', 0.48);
    addVfx('boss_kill', u.x, u.y - 26, u.x, u.y - 26, '#d58cff', 0.55);
    addFloat(u.x, u.y - 74, `★ 融合进化: ${u.name}!`, '#ffe482', 17, { kind: 'event' });

    const gNew = D.GRADES[u.grade];
    if (opt.kind === 'mythic' && u.star >= 2 && !u.branch) {
      // Preserve player investment: immediately let a 2★+ fused Mythic hero pick its brand-new 2★ branch!
      S.pendingPromotionQueue.push({ id: u.id, tier: 2 });
    } else if (u.star === 1 && u.absorbLv >= gNew.promote2) {
      S.pendingPromotionQueue.push({ id: u.id, tier: 2 });
    } else if (u.star === 2 && u.absorbLv >= gNew.promote3) {
      S.pendingPromotionQueue.push({ id: u.id, tier: 3 });
    }
    return true;
  }

  const GRADE_ORDER_RANK = { normal: 0, advanced: 1, rare: 2, legendary: 3, prism: 4 };

  function getSortedHoldDonors(keeper) {
    if (!keeper) return [];
    return S.allies
      .filter((x) => x.id !== keeper.id && !x.locked && !x.isSummon)
      .sort((a, b) => {
        const ga = GRADE_ORDER_RANK[a.grade] ?? 0;
        const gb = GRADE_ORDER_RANK[b.grade] ?? 0;
        if (ga !== gb) return ga - gb;
        if (a.star !== b.star) return a.star - b.star;
        const da = Math.hypot(a.x - keeper.x, a.y - keeper.y);
        const db = Math.hypot(b.x - keeper.x, b.y - keeper.y);
        return da - db;
      });
  }

  function getDonorConvertGain(don) {
    if (!don) return 0;
    const gDon = D.GRADES[don.grade];
    const carry = Math.floor(Math.max(0, (don.absorbLv || 1) - 1) / 3);
    const base = 1 + gDon.convertLv + carry + countItem('forge_hammer');
    return (don.trait && don.trait.lunchbox) ? Math.max(3, base * 2) : base;
  }

  function getDonorInheritGain(don) {
    if (!don) return 0;
    const carry = Math.floor(Math.max(0, (don.absorbLv || 1) - 1) / 3);
    const base = 1 + carry + countItem('forge_hammer');
    return (don.trait && don.trait.lunchbox) ? Math.max(3, base * 2) : base;
  }

  function performAbsorb(recipientId, donorId, mode, replaceSlotIdx = -1) {
    const rec = S.allies.find((u) => u.id === recipientId);
    const donIdx = S.allies.findIndex((u) => u.id === donorId);
    if (!rec || donIdx === -1 || rec.id === donorId) return false;
    const don = S.allies[donIdx];
    if (don.locked) return false;

    const gRec = D.GRADES[rec.grade];
    const gDon = D.GRADES[don.grade];
    const maxSlots = getUnitMaxSlots(rec);
    const carryLv = Math.floor(Math.max(0, (don.absorbLv || 1) - 1) / 3);
    let lvGain = 1 + carryLv + countItem('forge_hammer');
    let swapToast = null;
    let affectedSlotIdx = -1;

    if (mode === 'convert') {
      lvGain = 1 + gDon.convertLv + carryLv + countItem('forge_hammer');
    } else if (mode === 'replace' && replaceSlotIdx >= 0 && replaceSlotIdx < rec.imprints.length) {
      const impId = getDonorInheritImprintId(rec, don);
      const oldImp = rec.imprints[replaceSlotIdx];
      const oldMeta = D.IMPRINTS[oldImp.id];
      const newMeta = D.IMPRINTS[impId];
      rec.imprints[replaceSlotIdx] = { id: impId, lv: 1 };
      affectedSlotIdx = replaceSlotIdx;
      swapToast = `替换印记: ${oldMeta ? oldMeta.name : ''} → ${newMeta ? newMeta.name : ''}`;
    } else {
      const impId = getDonorInheritImprintId(rec, don);
      const existingIdx = rec.imprints.findIndex((x) => x.id === impId);
      if (existingIdx >= 0) {
        if (rec.imprints[existingIdx].lv < 5) {
          rec.imprints[existingIdx].lv++;
          affectedSlotIdx = existingIdx;
        } else lvGain += gDon.convertLv;
      } else if (rec.imprints.length < maxSlots) {
        rec.imprints.push({ id: impId, lv: 1 });
        affectedSlotIdx = rec.imprints.length - 1;
      } else {
        lvGain += gDon.convertLv;
      }
    }

    if (don.trait && don.trait.lunchbox) {
      lvGain = Math.max(3, lvGain * 2);
      addFloat(rec.x, rec.y - 86, `🍱 极品口粮双倍!`, '#7ef2c8', 15, { kind: 'event' });
    }
    if (!S.absorbedThisWave && hasCore('bloodline')) {
      const bonus = Math.max(2, lvGain);
      lvGain += bonus;
      addFloat(rec.x, rec.y - 72, `血脉双倍 +${bonus} LV!`, '#ff9ed2', 15, { kind: 'event' });
    }
    S.absorbedThisWave = true;

    const prevLv = rec.absorbLv;
    rec.absorbLv += lvGain;
    S.allies.splice(donIdx, 1);
    S.totalAbsorbs++;
    updateQuestProgress('q_absorb', 1);

    const absorbSets = new Set([...getUnitSets(rec), ...getUnitSets(don)]);
    const inheritedImp = rec.imprints[affectedSlotIdx >= 0 ? affectedSlotIdx : rec.imprints.length - 1];
    if (inheritedImp && D.IMPRINTS[inheritedImp.id] && D.IMPRINTS[inheritedImp.id].sets) {
      for (const sid of D.IMPRINTS[inheritedImp.id].sets) absorbSets.add(sid);
    }
    addSetResonance(Array.from(absorbSets), 1, '吞噬共鸣');
    recomputeAllAllies();
    rec.hp = rec.maxHp;
    rec.spawnPopT = 0.42;
    S.lastAbsorbFx = { kind: mode, slotIdx: affectedSlotIdx, lvGain, ts: performance.now() };
    triggerShake(3.6, 0.14);
    A.playSfx('upgrade', 0.54, 30, 1.0 + Math.min(0.24, lvGain * 0.04));
    const beamCol = mode === 'convert' ? '#63f08e' : (mode === 'replace' ? '#70c4ff' : '#c982ff');
    addVfx('absorb', don.x, don.y, rec.x, rec.y, beamCol, 0.46);
    addVfx('absorb', don.x + 10, don.y - 12, rec.x, rec.y - 8, '#ffe278', 0.38);
    addVfx('shockwave', rec.x, rec.y - 4, rec.x, rec.y - 4, beamCol, 0.36);
    addVfx('summon', rec.x, rec.y, rec.x, rec.y, beamCol, 0.44);
    for (let sp = 0; sp < 6; sp++) {
      const a = (sp / 6) * Math.PI * 2 + Math.random() * 0.4;
      addVfx('spark', rec.x, rec.y - 24, rec.x + Math.cos(a) * 34, rec.y - 24 + Math.sin(a) * 26 - 8, sp % 2 === 0 ? '#ffe482' : beamCol, 0.28);
    }
    addFloat(rec.x, rec.y - 52, swapToast || `LV.${rec.absorbLv} (+${lvGain})`, swapToast ? '#9cf4ff' : '#ffe278', swapToast ? 15 : 22);

    // Check 2★ Branch Promotion OR 3★ Ultimate Awakening threshold!
    if (rec.star === 1 && prevLv < gRec.promote2 && rec.absorbLv >= gRec.promote2) {
      S.pendingPromotionQueue.push({ id: rec.id, tier: 2 });
    } else if (rec.star === 2 && prevLv < gRec.promote3 && rec.absorbLv >= gRec.promote3) {
      S.pendingPromotionQueue.push({ id: rec.id, tier: 3 });
    }
    return true;
  }

  function updateQuestProgress(qId, delta, setExact = false) {
    for (const q of S.quests) {
      if (q.id !== qId || q.claimed) continue;
      q.progress = setExact ? Math.max(q.progress, delta) : Math.min(q.target, q.progress + delta);
    }
  }

  // GDD §5: 60s Overtime Enrage (+6%/s compound damage, 50% healing cut)
  function getOvertimeMult() {
    return (S.phase === 'combat' && S.battleTime >= 60) ? Math.pow(1.06, S.battleTime - 60) : 1;
  }
  function getOvertimeHealMult() {
    return (S.phase === 'combat' && S.battleTime >= 60) ? 0.5 : 1;
  }

  // ===== Combat Engine =====
  function startWaveCombat() {
    if (S.phase !== 'prep' || S.spinning) return;
    if (S.absorbDrawer) closeModal();
    if (S.allies.length === 0) {
      showBanner('没有可出战单位', '请先拉杆召唤英雄!', false, 1.8);
      return;
    }
    if (isOverCap()) {
      A.playSfx('click');
      const curPop = S.allies.filter((u) => !u.isSummon).length;
      showBanner('🔒 人口超限 · 无法开战', `当前 ${curPop}/${S.commandLimit}，请先点击英雄吞噬至上限以内再开战`, false, 2.2);
      return;
    }

    // Check rich quest & unified Slotbound tactical interest (paid once per wave on battle start!)
    if (S.gold >= 450) updateQuestProgress('q_rich', 1, true);
    if (!S.interestPaidThisWave) {
      const metaCap = window.KR_META ? (window.KR_META.getBonuses().interestCap || 0) : 0;
      const coreActive = hasCore('tactical_int');
      const totalInterestCap = coreActive ? (metaCap > 0 ? metaCap + 30 : 50) : metaCap;
      if (totalInterestCap > 0) {
        const interest = Math.min(totalInterestCap, Math.floor(S.gold / 100) * 10);
        if (interest > 0) {
          S.gold += interest;
          addFloat(200, 110, `战术利息 +${interest}G`, '#ffe278', 20, { screenSpace: true });
        }
      }
      S.interestPaidThisWave = true;
    }

    closeModal();
    // Remove any leftover temporary summons from previous waves
    S.allies = S.allies.filter((u) => !u.isSummon);
    S.phase = 'combat';
    S.jesterMode = false;
    S.battleTime = 0;
    S.holyFruitTimer = 0;
    S.jesterGoldWave = 0;
    S.waveDamage = 0;
    S.waveDps = 0;
    S.waveImprintHits = 0;
    S.waveBreachCount = 0;
    S.waveLivesLost = 0;
    S.breachAlertShown = false;
    S.projectiles = [];
    S.corpses = [];
    S.cheerTimer = 0;

    const wCfg = getCurrentWaveCfg();
    ensureWaveAssets(S.wave);
    ensureWaveAssets(S.wave + 1);
    if (countItem('stone_golem') > 0) ensureUnitAssets('summon_stone_golem');
    if (S.allies.some((u) => u.classId === 'necromancer' || u.classId === 'fusion_reaper')) {
      ensureUnitAssets('summon_skeleton');
    }
    if (wCfg && (wCfg.isBoss || wCfg.isJudgment)) {
      triggerBossWarning(S.wave);
    }
    // Reset all allies to their formation homes & apply 5 Grand Sets + Formation Bonuses + Shop Items
    const syn = getActiveSynergies();
    S.activeSynergies = syn;
    S.gamblerGoldWave = 0;
    S.bloodFuryStacks = 0;
    S.arcaneProcCount = 0;
    S.arcaneProcCd = 0;
    S.arcaneSkyTimer = 0;
    S.holyRefreshTimer = 0;
    S.infernoBlastCount = 0;
    S.gamblerGoldBuff = syn.setLevels.gambler >= 2 ? Math.min(0.28, Math.floor(S.gold / 50) * 0.035) : 0;
    if (syn.list.length > 0) {
      const names = syn.list.slice(0, 3).map((x) => `${x.emoji || ''}${x.badgeText}`).join(' · ');
      addFloat(260, 385, `套装激活: ${names}!`, '#ffe482', 15, { kind: 'event', screenSpace: true });
    }
    const peddlerCnt = countItem('peddler');
    const forgeBoost = 1 + 0.20 * countItem('forge_hammer');
    let pedAtkMult = 1;
    let pedHpMult = 1;
    for (let k = 0; k < peddlerCnt; k++) {
      if (Math.random() < 0.5) pedAtkMult += 0.14 * forgeBoost;
      else pedHpMult += 0.16 * forgeBoost;
    }
    for (const u of S.allies) {
      computeUnitStats(u);
      if (peddlerCnt > 0) {
        u.maxHp = Math.round(u.maxHp * pedHpMult);
        u.atk = Math.round(u.atk * pedAtkMult);
      }
      const base = D.ALLY_CLASSES[u.classId];
      u.hp = u.maxHp;
      const fortImp = u.imprints.find((i) => i.id === 'fortify');
      const fortShield = fortImp ? Math.round(u.maxHp * (0.08 + fortImp.lv * 0.02)) : 0;
      const fortressShield = (u.branch && u.branch.id === 'iron_fortress') ? Math.round(u.maxHp * 0.28) : 0;
      const holyShield = (syn.setLevels.holy >= 2) ? Math.round(u.maxHp * 0.18) : 0;
      u.shield = holyShield + fortShield + fortressShield;
      u.maxShield = u.shield;
      u.hitTakenCount = 0;
      u.firstCritReady = false;
      u.skirmishTimer = 0;
      u.bloodHasteTimer = 0;
      u._holyNovaCd = 0;
      u._crimsonChainCd = 0;
      u.holyRevivedThisWave = false;
      u.lifeTimer = 0;
      u.bannerTimer = countItem('war_banner') > 0 ? 8.0 : 0;
      u.wrathTimer = 0;
      u.isHyperCarry = syn.hyperCarryId === u.id;
      u.x = u.homeX;
      u.y = u.homeY;
      u.recallDelay = 0;
      u.flipX = false;
      u.alive = true;
      u.atkCd = 0.25 + Math.random() * 0.25;
      u.atkCount = 0;
      u.relentlessStacks = 0;
      u.overdriveReady = false;
      u.revivedThisWave = false;
      u.chargeReady = !!(base && base.chargeBurst);
      u.blinkDone = false;
      u.blinkInvulnTimer = 0;
      u.sanctuaryDrTimer = 0;
      u.cloneTimer = 0.7;
      u.burnAuraTimer = 0.5;
      u.nextHitGuaranteedCrit = false;
      u.healTimer = 1.1;
      u.damageDealt = 0;
      u.damageTaken = 0;
      u.healingDone = 0;
      u.hitFlash = 0;
      u.squashT = 0;
      u.spawnPopT = 0;
      u.knockX = 0;
      u.combatTarget = null;
      u.pendingAttack = null;
      u.attackAnimTimer = 0;
      u.anim = 'idle';
    }

    // Shop Item: Stone Golem spawns temporary frontline Rock Guardian(s) for this wave!
    const golemCnt = countItem('stone_golem');
    const frontAllyX = S.allies.reduce((mx, u) => Math.max(mx, u.homeX || u.x || 0), 380);
    for (let g = 0; g < golemCnt; g++) {
      const gHp = Math.round(560 * (1 + S.wave * 0.18) * forgeBoost);
      const gShield = Math.round(180 * (1 + S.wave * 0.15) * forgeBoost);
      const gy = 485 + (g % 2 === 0 ? -24 : 28) + g * 12;
      const gx = Math.min(585, Math.max(430, Math.round(frontAllyX + 44)));
      const golem = {
        id: nextUnitId++,
        isSummon: true,
        classId: 'paladin',
        name: '守护石傀儡',
        sprite: 'summon_stone_golem',
        scale: 1.16,
        grade: 'rare',
        star: 2,
        absorbLv: Math.max(1, S.wave),
        branch: null,
        awakening: null,
        trait: null,
        imprints: [{ id: 'fortify', lv: 2 }],
        locked: true,
        homeX: gx,
        homeY: gy,
        x: gx,
        y: gy,
        hp: gHp,
        maxHp: gHp,
        shield: gShield,
        maxShield: gShield,
        atk: Math.round(32 * (1 + S.wave * 0.14) * forgeBoost),
        spd: 0.92,
        range: 78,
        atkCd: 0.3,
        atkCount: 0,
        relentlessStacks: 0,
        overdriveReady: false,
        revivedThisWave: false,
        healTimer: 0,
        anim: 'idle',
        animT: 0,
        hitFlash: 0,
        squashT: 0,
        spawnPopT: 0.38,
        knockX: 0,
        attackAnimTimer: 0,
        damageDealt: 0,
        damageTaken: 0,
        healingDone: 0,
        alive: true,
      };
      S.allies.push(golem);
      addVfx('summon', gx, gy, gx, gy, '#80d8ff', 0.52);
      addFloat(gx, gy - 68, '守护石傀儡参战!', '#80e5ff', 14, { kind: 'event' });
    }

    // Gambler (6) House Jackpot: spin the Battlefield Fate Wheel at combat start!
    if (syn.setLevels.gambler >= 6) {
      triggerGamblerHouseJackpot();
    }

    // Spawn enemies on the right side
    S.enemies = [];
    const majestyLv = Math.max(0, ...S.allies.map((u) => {
      const m = u.imprints.find((i) => i.id === 'majesty');
      const baseLv = m ? m.lv : ((u.classId === 'prism_paladin' || u.classId === 'prism_knight') ? 2 : 0);
      return baseLv + (u.branch && u.branch.id === 'seraph' ? 1 : 0);
    }));
    const hpDebuff = majestyLv > 0 ? Math.max(0.78, 1 - (0.06 + majestyLv * 0.025)) : 1;
    const atkDebuff = majestyLv > 0 ? Math.max(0.76, 1 - (0.06 + majestyLv * 0.03)) : 1;

    function getWaveHpMult(w) {
      // Calibrated curve: fair W1 warm-up -> real W2-W4 heat -> W5-W10 rising wall -> smooth Endless exponential!
      if (w <= 1) return 0.88;
      if (w === 2) return 1.24;
      if (w <= 4) return 1.24 + (w - 2) * 0.65;         // W1=0.88, W2=1.24, W3=1.89, W4=2.54
      if (w <= 10) return 2.54 + (w - 4) * 1.18;        // W5=3.72, W6=4.90, W7=6.08, W8=7.26, W9=8.44, W10=9.62
      if (w <= 20) return 9.62 * Math.pow(1.16, w - 10);
      return 42.44 * Math.pow(1.13, w - 20);
    }
    function getWaveAtkMult(w) {
      if (w <= 1) return 0.92;
      if (w <= 4) return 0.92 + (w - 1) * 0.28;         // W1=0.92, W2=1.20, W3=1.48, W4=1.76
      if (w <= 10) return 1.76 + (w - 4) * 0.42;        // W5=2.18 ... W10=4.28
      if (w <= 20) return 4.28 * Math.pow(1.095, w - 10);
      return 10.60 * Math.pow(1.08, w - 20);
    }

    // Active Abyssal Mutators for Act 2+ / Endless (W11+)
    const mutators = (wCfg && wCfg.mutators) ? wCfg.mutators : (D.getActMutators ? D.getActMutators(S.wave, S.stageId) : []);
    S.activeMutators = mutators;
    const hasIronMarch = mutators.some((m) => m.id === 'iron_march');
    const hasFrenzyTide = mutators.some((m) => m.id === 'frenzy_tide');
    const hasEmberDeath = mutators.some((m) => m.id === 'ember_death');
    if (mutators.length > 0) {
      addFloat(360, 340, `深渊词条: ${mutators.map((m) => `${m.icon}${m.name}`).join(' · ')}`, '#ff9c68', 15, { kind: 'event', screenSpace: true });
    }

    // Tactical Formation Spawner: sort enemies into coherent military ranks (Tanks/Boss Front -> Bruisers/Flankers Mid -> Healers/Snipers Back!)
    function getEnemyFormationRank(tpl) {
      if (!tpl) return 1;
      if (tpl.isBoss || tpl.id === 'orc_shielder' || tpl.id === 'ogre_crusher') return 0;
      if (tpl.healer || tpl.snipeHighestAtk || tpl.summonImp || (tpl.proj && (tpl.range || 0) >= 180)) return 2;
      return 1;
    }
    const flatSpawns = [];
    for (const group of wCfg.spawns) {
      const tpl = D.ENEMIES[group.type];
      if (!tpl) continue;
      for (let i = 0; i < group.count; i++) flatSpawns.push(tpl);
    }
    const rankBuckets = [[], [], []];
    for (const tpl of flatSpawns) rankBuckets[getEnemyFormationRank(tpl)].push(tpl);
    const rankBaseX = [612, 668, 728];

    for (let r = 0; r < 3; r++) {
      const list = rankBuckets[r];
      for (let idx = 0; idx < list.length; idx++) {
        const tpl = list[idx];
        const laneY = 448 + (idx % 4) * 46 + (Math.random() * 12 - 6);
        const startX = rankBaseX[r] + Math.floor(idx / 4) * 44 + (tpl.isBoss ? -12 : 0) + Math.random() * 16;
        const waveMult = getWaveHpMult(S.wave);
        const stageMult = S.enemyScale || 1;
        const maxHp = Math.round(tpl.hp * waveMult * stageMult * hpDebuff);
        const lavaArmor = (S.biomeMod && S.biomeMod.id === 'lava') ? 0.08 : 0;
        const mutArmor = hasIronMarch ? 0.15 : 0;
        const mutSpd = hasFrenzyTide ? 1.18 : 1.0;
        S.enemies.push({
          id: nextUnitId++,
          type: tpl.id,
          name: tpl.isBoss ? (wCfg.bossName || S.stageBossName || tpl.name) : tpl.name,
          sprite: tpl.sprite,
          isBoss: !!tpl.isBoss,
          bossEnrageShown: false,
          emberDeath: hasEmberDeath && (tpl.isBoss || tpl.id === 'ogre_crusher' || tpl.id === 'orc_shielder' || tpl.id === 'shadow_stalker' || tpl.id === 'beholder_eye'),
          healer: !!tpl.healer,
          slamAoe: !!tpl.slamAoe,
          suicider: !!tpl.suicider,
          dodgeRate: tpl.dodgeRate || 0,
          backlineHunter: !!tpl.backlineHunter,
          shadowStealth: !!tpl.shadowStealth,
          stealthTimer: tpl.shadowStealth ? 1.45 : 0,
          flying: !!tpl.flying,
          airMeleeReduce: tpl.airMeleeReduce || 0,
          snipeHighestAtk: !!tpl.snipeHighestAtk,
          snipeFurthest: !!tpl.snipeFurthest,
          farSnipeTelegraph: null,
          summonImp: !!tpl.summonImp,
          cleaveKnockback: !!tpl.cleaveKnockback,
          abyssSummon: !!tpl.abyssSummon,
          armor: Math.min(0.65, (tpl.armor || 0) + lavaArmor + mutArmor),
          armorShredTimer: 0,
          poisonStacks: 0,
          poisonTimer: 0,
          poisonTick: 0,
          poisonOwner: null,
          flankTimer: tpl.flankBurst ? 1.8 : 0,
          slamTelegraph: null,
          scale: tpl.scale || 1,
          x: startX,
          y: laneY,
          hp: maxHp,
          maxHp,
          atk: Math.round(tpl.atk * getWaveAtkMult(S.wave) * Math.pow(stageMult, 0.72) * atkDebuff),
          spd: tpl.spd * mutSpd,
          moveSpd: tpl.moveSpd * mutSpd,
          range: tpl.range,
          proj: tpl.proj || null,
          sfx: tpl.sfx || 'enemy_hit',
          gold: tpl.gold,
          atkCd: 0.4,
          stunTimer: 0,
          slowTimer: 0,
          anim: 'run',
          animT: Math.random() * 2,
          attackAnimTimer: 0,
          alive: true,
        });
      }
    }

    A.playSfx('horn', 0.5);
    if (wCfg.isBoss || wCfg.isJudgment) {
      A.playBgm('boss');
    } else {
      A.playBgm('battle');
    }
  }

  function isEnemyBacklineRanged(e) {
    return !!(e && (e.proj || e.healer || (e.range || 0) >= 150));
  }

  function findNearest(unit, targets) {
    const isAlly = !!(unit && unit.classId);
    const unitCls = isAlly ? D.ALLY_CLASSES[unit.classId] : null;
    const canTurnBack = !!(isAlly && unitCls && unitCls.canTurnBack);
    const aggroMaxX = isAlly ? getCombatBounds().allyAggroMaxX : Infinity;
    let best = null;
    let bestD = Infinity;
    let rearBest = null;
    let rearBestD = Infinity;
    for (const t of targets) {
      if (!t.alive) continue;
      const d = Math.hypot(t.x - unit.x, t.y - unit.y);
      if (isAlly) {
        if (t.x > aggroMaxX) continue;
        if ((t.stealthTimer || 0) > 0 && d > 88) continue;
        if (!canTurnBack && t.x < unit.x - 16) {
          if (d < rearBestD) { rearBestD = d; rearBest = t; }
          continue;
        }
      } else if (unit) {
        if (t.x > unit.x + 16) continue; // Enemies push left only: never turn back right
      }
      if (d < bestD) { bestD = d; best = t; }
    }
    if (!best && isAlly && rearBest) return { target: rearBest, dist: rearBestD };
    return { target: best, dist: bestD };
  }

  // Necromancer Summon: Spawns a temporary frontline Skeleton Warrior (excluded from unit cap!)
  function spawnNecroSkeleton(necro, sx, sy) {
    if (!necro || !necro.alive) return;
    const maxSkels = (necro.branch && necro.branch.id === 'bone_lord') ? 5 : 3;
    const activeSkels = S.allies.filter((a) => a.alive && a.isSkeleton && a.ownerId === necro.id);
    if (activeSkels.length >= maxSkels) return;
    const x = Math.min(540, Math.max(90, sx || (necro.x + 58 + (Math.random() * 24 - 12))));
    const y = Math.min(615, Math.max(395, sy || (necro.y + (Math.random() * 36 - 18))));
    const skHp = Math.max(90, Math.round(necro.maxHp * 0.58));
    const skAtk = Math.max(18, Math.round(necro.atk * 0.48));
    const skel = {
      id: nextUnitId++,
      isSummon: true,
      isSkeleton: true,
      ownerId: necro.id,
      boneBomb: !!(necro.branch && necro.branch.id === 'bone_lord'),
      classId: 'spearman',
      name: '骷髅战士',
      sprite: 'summon_skeleton',
      scale: 0.78,
      grade: 'advanced',
      star: 1,
      absorbLv: necro.absorbLv || 1,
      branch: null,
      awakening: null,
      trait: null,
      imprints: [],
      locked: true,
      homeX: x,
      homeY: y,
      x,
      y,
      hp: skHp,
      maxHp: skHp,
      shield: 0,
      maxShield: 0,
      atk: skAtk,
      spd: 1.15,
      range: 66,
      atkCd: 0.25,
      atkCount: 0,
      relentlessStacks: 0,
      overdriveReady: false,
      revivedThisWave: false,
      healTimer: 0,
      anim: 'idle',
      animT: 0,
      hitFlash: 0,
      squashT: 0,
      spawnPopT: 0.32,
      knockX: 0,
      attackAnimTimer: 0,
      damageDealt: 0,
      damageTaken: 0,
      healingDone: 0,
      alive: true,
    };
    S.allies.push(skel);
    addVfx('summon', x, y, x, y, '#4ef2d2', 0.40);
    addFloat(x, y - 48, '骸骨召唤!', '#6bf5dc', 13, { kind: 'event' });
  }

  // Helper: Prism Shadow Sovereign spawns autonomous Shadow Clones (Slotbound Shadow Clone mechanic!)
  function spawnShadowClone(master) {
    if (!master || !master.alive) return;
    const isOverlord = !!(master.branch && master.branch.id === 'clone_overlord');
    const cap = isOverlord ? 3 : 2;
    const aliveClones = S.allies.filter((a) => a.alive && a.isShadowClone && a.ownerId === master.id).length;
    if (aliveClones >= cap) return;
    const cb = getCombatBounds();
    const x = Math.min(cb.allyMaxX, Math.max(70, master.x + (Math.random() * 44 - 22)));
    const y = Math.min(615, Math.max(395, master.y + (aliveClones % 2 === 0 ? -24 : 24)));
    const cHp = Math.max(80, Math.round(master.maxHp * 0.38));
    const cAtk = Math.max(14, Math.round(master.atk * (isOverlord ? 0.62 : 0.52)));
    const clone = {
      id: nextUnitId++,
      isSummon: true,
      isShadowClone: true,
      ownerId: master.id,
      classId: 'prism_assassin',
      name: '暗影分身',
      sprite: 'ally_prism_assassin',
      scale: 0.86,
      grade: 'rare',
      star: 1,
      absorbLv: master.absorbLv || 1,
      branch: null,
      awakening: null,
      trait: null,
      imprints: [],
      locked: true,
      homeX: x, homeY: y, x, y,
      hp: cHp, maxHp: cHp,
      shield: 0, maxShield: 0,
      atk: cAtk,
      spd: Math.max(1.25, master.spd * 0.95),
      range: 80,
      atkCd: 0.20,
      atkCount: 0,
      relentlessStacks: 0,
      overdriveReady: false,
      revivedThisWave: true,
      blinkDone: true,
      blinkInvulnTimer: 0.25,
      healTimer: 0,
      anim: 'idle',
      animT: 0,
      hitFlash: 0,
      squashT: 0,
      spawnPopT: 0.25,
      knockX: 0,
      attackAnimTimer: 0,
      damageDealt: 0,
      damageTaken: 0,
      healingDone: 0,
      alive: true,
    };
    S.allies.push(clone);
    addVfx('shadow_blink', master.x, master.y - 26, x, y - 26, '#7ceeff', 0.36);
    addFloat(x, y - 54, '👥 影分身!', '#8cf4ff', 13, { kind: 'event' });
  }

  // Helper: Legendary Pyromancer Ember Summoner spawns fiery Ember Golems (explodes on death!)
  function spawnEmberGolem(master) {
    if (!master || !master.alive) return;
    const aliveEmbers = S.allies.filter((a) => a.alive && a.isEmberGolem && a.ownerId === master.id).length;
    if (aliveEmbers >= 2) return;
    const x = Math.min(540, Math.max(220, master.x + 88));
    const y = Math.min(615, Math.max(395, master.y + (aliveEmbers % 2 === 0 ? -24 : 24)));
    const eHp = Math.max(180, Math.round(master.maxHp * 1.45));
    const eAtk = Math.max(20, Math.round(master.atk * 0.65));
    S.allies.push({
      id: nextUnitId++,
      isSummon: true,
      isEmberGolem: true,
      boneBomb: true,
      ownerId: master.id,
      classId: 'paladin',
      name: '烈焰余烬魔像',
      sprite: 'summon_stone_golem',
      scale: 0.96,
      grade: 'rare',
      star: 1,
      absorbLv: master.absorbLv || 1,
      branch: null,
      awakening: null,
      trait: null,
      imprints: [],
      locked: true,
      homeX: x, homeY: y, x, y,
      hp: eHp, maxHp: eHp,
      shield: Math.round(eHp * 0.20), maxShield: Math.round(eHp * 0.20),
      atk: eAtk,
      spd: 0.96,
      range: 76,
      atkCd: 0.25,
      atkCount: 0,
      relentlessStacks: 0,
      overdriveReady: false,
      revivedThisWave: true,
      healTimer: 0,
      anim: 'idle',
      animT: 0,
      hitFlash: 0,
      squashT: 0,
      spawnPopT: 0.30,
      knockX: 0,
      attackAnimTimer: 0,
      damageDealt: 0,
      damageTaken: 0,
      healingDone: 0,
      alive: true,
    });
    addVfx('blast', x, y - 18, x, y - 18, '#ff7a28', 0.42);
    addFloat(x, y - 56, '🌋 召唤火灵!', '#ff9642', 13, { kind: 'event' });
  }

  // Dynamic combat X-bounds synced to live camera viewport (viewRight = camX + 720):
  // Guarantees enemies always enter the visible screen before fighting, allies never rush off-screen,
  // and every melee ally can reach any engaged enemy at any camera pan offset!
  function getCombatBounds() {
    const viewRight = Math.round(UI.camX || 0) + LW;
    return {
      allyMaxX: Math.min(860, viewRight - 84),
      enemyMeleeMaxX: Math.min(872, viewRight - 72),
      enemyRangedMaxX: Math.min(842, viewRight - 102),
      allyAggroMaxX: Math.min(892, viewRight - 52),
    };
  }

  // Smooth combat camera: pushes right as combat begins to reveal incoming waves & eastern arena,
  // while STRICTLY clamping left margin so EVERY living ally stays 100% visible on screen!
  function updateCombatCamera(rawDt) {
    let targetCamX = 0;
    if (S.phase === 'combat') {
      let minAllyX = Infinity;
      let maxAllyX = -Infinity;
      let livingAllyCount = 0;
      for (const u of S.allies) {
        if (!u.alive) continue;
        livingAllyCount++;
        if (u.x < minAllyX) minAllyX = u.x;
        if (u.x > maxAllyX) maxAllyX = u.x;
      }
      if (livingAllyCount > 0) {
        // Hard safety cap: leftmost living ally NEVER goes left of screenX = CAM_LEFT_MARGIN (58px)
        let maxSafeCamX = Math.max(0, Math.min(CAM_MAX_X, minAllyX - CAM_LEFT_MARGIN));

        let minEnemyX = Infinity;
        let maxEnemyX = -Infinity;
        let hasBreaching = false;
        for (const e of S.enemies) {
          if (!e.alive) continue;
          if (e.x < minEnemyX) minEnemyX = e.x;
          if (e.x > maxEnemyX) maxEnemyX = e.x;
          if (e.breaching) hasBreaching = true;
        }
        // Pull back left when any enemy threatens the left castle gate
        if (hasBreaching || minEnemyX < 200) {
          maxSafeCamX = Math.min(maxSafeCamX, Math.max(0, minEnemyX - 95));
        }

        const rightFocus = maxEnemyX > -Infinity ? Math.min(maxEnemyX, 900) : (maxAllyX + 200);
        const desiredPush = Math.max(175, rightFocus - 630, maxAllyX - 420);
        targetCamX = Math.max(0, Math.min(maxSafeCamX, CAM_MAX_X, desiredPush));
      } else {
        // All allies fallen -> glide back to left base edge to show breach parade clearly
        targetCamX = 0;
      }
    }
    const rate = targetCamX < UI.camX ? 7.5 : 3.8;
    const alpha = 1 - Math.exp(-rate * rawDt);
    UI.camX += (targetCamX - UI.camX) * alpha;
    if (Math.abs(targetCamX - UI.camX) < 0.25) UI.camX = targetCamX;
  }

  // Tactical targeting with Dive/Air/Sniper/Taunt/Stealth + Rearguard Peel & Bodyguard Interception!
  function pickCombatTarget(unit, targets) {
    const isAlly = !!unit.classId;
    const unitCls = isAlly ? D.ALLY_CLASSES[unit.classId] : null;
    const aggroMaxX = isAlly ? getCombatBounds().allyAggroMaxX : Infinity;
    const canTurnBack = !!(isAlly && unitCls && unitCls.canTurnBack);
    const isRangedAlly = !!(isAlly && unitCls && unitCls.role === 'ranged');
    const isSniper = !!(isAlly && unit.branch && (unit.branch.id === 'sniper' || unit.branch.id === 'celestial_piercer'));
    const isVisibleEnemy = (t) => {
      if (!t || !t.alive) return false;
      if (t.x > aggroMaxX) return false;
      if ((t.stealthTimer || 0) > 0 && Math.hypot(t.x - unit.x, t.y - unit.y) > 88) return false;
      return true;
    };
    let hasForwardEnemy = true;
    let isEngagedForward = false;
    if (isAlly && !canTurnBack) {
      hasForwardEnemy = false;
      for (const t of targets) {
        if (!isVisibleEnemy(t) || t.x < unit.x - 16) continue;
        hasForwardEnemy = true;
        if (!isRangedAlly && Math.hypot(t.x - unit.x, t.y - unit.y) <= 105) {
          isEngagedForward = true;
          break;
        }
      }
    }
    // Standard line units push forward when contested, but automatically turn back to rescue backline or stop breachers!
    const isTargetEligible = (t) => {
      if (!t || !t.alive) return false;
      if (isAlly) {
        if (!isVisibleEnemy(t)) return false;
        if (!canTurnBack && t.x < unit.x - 16) {
          if (!hasForwardEnemy) return true;
          const d = Math.hypot(t.x - unit.x, t.y - unit.y);
          if (isRangedAlly) return d <= 145;
          return !isEngagedForward && (t.breaching || t.backlineHunter) && d <= 175;
        }
        return true;
      }
      if ((t.blinkInvulnTimer || 0) > 0) return false;
      return t.x <= unit.x + 16;
    };
    // 1. Backline Hunters (Gryphon / Stormrider / Assassin / Reaper) & Sniper Ranger prioritize enemy healers & ranged!
    if ((unitCls && unitCls.backlineHunter) || isSniper) {
      const backliners = targets.filter((t) => isTargetEligible(t) && isEnemyBacklineRanged(t));
      if (backliners.length > 0) {
        const cur = unit.combatTarget;
        if (isTargetEligible(cur) && isEnemyBacklineRanged(cur)) {
          return { target: cur, dist: Math.hypot(cur.x - unit.x, cur.y - unit.y) };
        }
        let bestB = null, bestScore = Infinity;
        for (const t of backliners) {
          const d = Math.hypot(t.x - unit.x, t.y - unit.y);
          // Prioritize healers strongly, then lowest HP% for snipers or closest for divers
          const score = isSniper
            ? ((t.healer ? -120 : 0) + (t.hp / Math.max(1, t.maxHp)) * 100 + d * 0.08)
            : ((t.healer ? -42 : 0) + d);
          if (score < bestScore) { bestScore = score; bestB = t; }
        }
        unit.combatTarget = bestB;
        return { target: bestB, dist: Math.hypot(bestB.x - unit.x, bestB.y - unit.y) };
      }
    }
    // 2. Enemies within Dwarf Bulwark taunt radius ahead/beside them get taunted (and stealth broken!)
    if (!isAlly) {
      let taunter = null, tDist = Infinity;
      for (const a of targets) {
        if (!a.alive || a.x > unit.x + 24 || (a.blinkInvulnTimer || 0) > 0) continue;
        const aCls = D.ALLY_CLASSES[a.classId];
        if (aCls && aCls.tauntRadius) {
          const d = Math.hypot(a.x - unit.x, a.y - unit.y);
          if (d <= aCls.tauntRadius && d < tDist) { tDist = d; taunter = a; }
        }
      }
      if (taunter && (unit.attackAnimTimer || 0) <= 0) {
        if ((unit.stealthTimer || 0) > 0) {
          unit.stealthTimer = 0;
          unit.stunTimer = Math.max(unit.stunTimer || 0, 1.0);
          A.playSfx('shield_block', 0.56, 40, 1.12);
          addVfx('shockwave', unit.x, unit.y, unit.x, unit.y, '#80e5ff', 0.42);
          addFloat(unit.x, unit.y - 54, '🛡 识破反晕!', '#80f0ff', 15, { kind: 'event' });
        }
        unit.breaching = false;
        unit.combatTarget = taunter;
        return { target: taunter, dist: tDist };
      }
      // Bodyguard melee interception: brushing past any ground melee defender breaks stealth and forces a brief clash!
      if (!unit.flying && (unit.shadowStealth || unit.backlineHunter)) {
        if ((unit.interceptTimer || 0) > 0 && unit.interceptTarget && unit.interceptTarget.alive && unit.interceptTarget.x <= unit.x + 28) {
          unit.breaching = false;
          unit.combatTarget = unit.interceptTarget;
          return { target: unit.interceptTarget, dist: Math.hypot(unit.interceptTarget.x - unit.x, unit.interceptTarget.y - unit.y) };
        }
        if ((unit.interceptCd || 0) <= 0 || (unit.stealthTimer || 0) > 0) {
          let blocker = null, bDist = Infinity;
          for (const a of targets) {
            if (!a.alive || a.x > unit.x + 24 || (a.blinkInvulnTimer || 0) > 0) continue;
            const aCls = D.ALLY_CLASSES[a.classId];
            if (aCls && aCls.role === 'melee' && !aCls.flying) {
              const d = Math.hypot(a.x - unit.x, a.y - unit.y);
              if (d <= 64 && d < bDist) { bDist = d; blocker = a; }
            }
          }
          if (blocker) {
            if ((unit.stealthTimer || 0) > 0) {
              unit.stealthTimer = 0;
              addVfx('spark', unit.x, unit.y - 26, unit.x, unit.y - 26, '#ffd478', 0.28);
              addFloat(unit.x, unit.y - 54, '拦截破隐!', '#ffd478', 13, { kind: 'event' });
            }
            if ((unit.interceptCd || 0) <= 0 && (unit.attackAnimTimer || 0) <= 0) {
              unit.interceptTimer = 1.8;
              unit.interceptCd = 3.6;
              unit.interceptTarget = blocker;
              unit.breaching = false;
              unit.combatTarget = blocker;
              return { target: blocker, dist: bDist };
            }
          }
        }
      }
      // Once an enemy has slipped past all ahead allies toward the left base, keep charging left!
      if (unit.breaching) {
        unit.combatTarget = null;
        return { target: null, dist: Infinity };
      }
      // Enemy Beholder Observer locks onto the highest-ATK living non-summon ally!
      if (unit.snipeHighestAtk) {
        const carryAllies = targets.filter((a) => isTargetEligible(a) && !a.isSummon);
        if (carryAllies.length > 0) {
          let bestC = null, bestAtk = -1;
          for (const ca of carryAllies) {
            if ((ca.atk || 0) > bestAtk) { bestAtk = ca.atk || 0; bestC = ca; }
          }
          if (bestC) {
            unit.combatTarget = bestC;
            return { target: bestC, dist: Math.hypot(bestC.x - unit.x, bestC.y - unit.y) };
          }
        }
      }
      // Enemy Shadow Stalker / Gargoyle bypasses frontline to hunt ally ranged backliners ahead of it!
      if (unit.backlineHunter) {
        const rangedAllies = targets.filter((a) => isTargetEligible(a) && !a.isSummon && D.ALLY_CLASSES[a.classId] && D.ALLY_CLASSES[a.classId].role === 'ranged');
        if (rangedAllies.length > 0) {
          let bestR = null, bestRD = Infinity;
          for (const ra of rangedAllies) {
            const d = Math.hypot(ra.x - unit.x, ra.y - unit.y);
            if (d < bestRD) { bestRD = d; bestR = ra; }
          }
          unit.combatTarget = bestR;
          return { target: bestR, dist: bestRD };
        }
      }
    }
    const isAntiAirAlly = !!(isAlly && unitCls && (unitCls.role === 'ranged' || unitCls.flying));
    const cur = unit.combatTarget;
    let best = isTargetEligible(cur) ? cur : null;
    let bestD = best ? Math.hypot(best.x - unit.x, best.y - unit.y) : Infinity;
    let bestScore = best ? (bestD - ((isAntiAirAlly && best.flying) ? 65 : 0)) : Infinity;
    for (const t of targets) {
      if (!isTargetEligible(t)) continue;
      const d = Math.hypot(t.x - unit.x, t.y - unit.y);
      const score = d - ((isAntiAirAlly && t.flying) ? 65 : 0);
      if (!best || ((unit.attackAnimTimer || 0) <= 0 && score + 26 < bestScore)) {
        best = t;
        bestD = d;
        bestScore = score;
      }
    }
    unit.combatTarget = best;
    return { target: best, dist: bestD };
  }

  // Per-unit calibrated world stridePx (px per full 2-step cycle) & active run-frame window (static start/end frames trimmed!)
  const UNIT_RUN_CFG = {
    ally_paladin:           { stridePx: 40, startF: 2, len: 6 },
    ally_ranger:            { stridePx: 38, startF: 2, len: 6 },
    ally_spearman:          { stridePx: 40, startF: 2, len: 6 },
    ally_wizard:            { stridePx: 34, startF: 3, len: 5, robed: true }, // skips standing f0-2
    ally_knight:            { stridePx: 58, startF: 2, len: 6 },
    ally_assassin:          { stridePx: 46, startF: 2, len: 6 },
    ally_prism_paladin:     { stridePx: 44, startF: 2, len: 5 }, // skips wing-fold snap on f0-1 & f7
    enemy_goblin:           { stridePx: 36, startF: 2, len: 5 }, // skips standing f0-1 & pause f7
    enemy_orc_grunt:        { stridePx: 34, startF: 3, len: 5 }, // skips standing f0-2
    enemy_wolf_rider:       { stridePx: 54, startF: 3, len: 5 }, // skips standing f0-2
    enemy_orc_shaman:       { stridePx: 32, startF: 3, len: 5, robed: true }, // skips standing f0-2
    boss_orc_warlord:       { stridePx: 32, startF: 3, len: 5 }, // skips standing f0-2
    // Standard 8-frame animated units (start/end standing lock frames f0 & f7 trimmed where static!)
    ally_dwarf_bulwark:     { stridePx: 36, startF: 1, len: 6 },
    ally_dwarf_cannoneer:   { stridePx: 34, startF: 1, len: 6 },
    ally_dragon_halberdier: { stridePx: 42, startF: 1, len: 6 },
    ally_necromancer:       { stridePx: 34, startF: 1, len: 6, robed: true },
    ally_gryphon_rider:     { stridePx: 56, startF: 0, len: 6 },
    ally_berserker:         { stridePx: 46, startF: 1, len: 6 },
    ally_fusion_spellblade: { stridePx: 42, startF: 1, len: 6 },
    ally_fusion_stormrider: { stridePx: 58, startF: 1, len: 6 },
    ally_fusion_reaper:     { stridePx: 46, startF: 1, len: 6 },
    ally_fusion_starbow:    { stridePx: 38, startF: 1, len: 6 },
    ally_fusion_inquisitor: { stridePx: 44, startF: 1, len: 6 },
    ally_fusion_dragonlord: { stridePx: 58, startF: 1, len: 6 },
    enemy_goblin_bomber:    { stridePx: 48, startF: 1, len: 6 },
    enemy_orc_shielder:     { stridePx: 34, startF: 2, len: 6 }, // skips sword-raised idle f0-1
    enemy_shadow_stalker:   { stridePx: 48, startF: 1, len: 6 }, // skips upright idle f0 & f7
    enemy_blight_necro:     { stridePx: 32, startF: 1, len: 6, robed: true },
    enemy_ogre_crusher:     { stridePx: 34, startF: 1, len: 6 },
    boss_abyss_lord:        { stridePx: 36, startF: 2, len: 6 }, // skips static wing-flare f0-1
    ally_archpriest:        { stridePx: 34, startF: 1, len: 6, robed: true },
    enemy_gargoyle:         { stridePx: 50, startF: 1, len: 6 },
    enemy_beholder_eye:     { stridePx: 38, startF: 1, len: 6 },
    summon_skeleton:        { stridePx: 40, startF: 1, len: 6 },
    summon_stone_golem:     { stridePx: 40, startF: 1, len: 6 },
    ally_prism_ranger:      { stridePx: 40, startF: 1, len: 6 },
    ally_prism_spearman:    { stridePx: 42, startF: 1, len: 6 },
    ally_prism_wizard:      { stridePx: 36, startF: 1, len: 6, robed: true },
    ally_prism_knight:      { stridePx: 58, startF: 1, len: 6 },
    ally_prism_assassin:    { stridePx: 48, startF: 1, len: 6 },
    ally_jester_chaos:      { stridePx: 42, startF: 1, len: 6 },
    ally_leg_seraph_guard:  { stridePx: 42, startF: 1, len: 6 },
    ally_leg_venom_hunter:  { stridePx: 38, startF: 3, len: 4 }, // skips near-static f0-2 & f7
    ally_leg_spartan:       { stridePx: 42, startF: 1, len: 6 },
    ally_leg_pyromancer:    { stridePx: 36, startF: 1, len: 6, robed: true },
    ally_leg_centaur:       { stridePx: 58, startF: 1, len: 6 },
    ally_leg_shadow_ninja:  { stridePx: 48, startF: 1, len: 6 },
  };

  // True physical stride-locked locomotion (10~15 FPS sweet spot + anti-strobe cap -> Zero Foot-Slide / Zero Wagon-Wheel!)
  function advanceLocomotionAnim(unit, movedDist) {
    if (movedDist < 0.08) return;
    const runSheet = IMG[`${unit.sprite}_run`];
    const totalCols = runSheet ? Math.max(1, Math.round(runSheet.naturalWidth / 256)) : 8;
    const cfg = UNIT_RUN_CFG[unit.sprite];
    const activeCols = (totalCols === 8 && cfg) ? cfg.len : totalCols;
    const sc = (unit.scale || 1) * getUnitTierScale(unit, !unit.classId);
    const stridePx = Math.max(28, (cfg ? cfg.stridePx : 40) * (0.72 + 0.28 * sc));
    const prevPhase = unit.walkPhase || 0;
    const dPhase = Math.min(0.45, (movedDist / stridePx) * activeCols);
    unit.walkPhase = prevPhase + dPhase;
    unit.animT = unit.walkPhase;

    // Grounded road dust puff on foot-plant frames (skip for soaring airborne units!)
    const uClsDust = unit.classId ? D.ALLY_CLASSES[unit.classId] : null;
    const isAirUnit = !!(unit.flying || (uClsDust && uClsDust.flying) || unit.sprite === 'enemy_beholder_eye');
    const half = Math.max(2, activeCols * 0.5);
    if (!isAirUnit && S.vfx.length < 120 && Math.floor(prevPhase / half) !== Math.floor(unit.walkPhase / half)) {
      addVfx('dust', unit.x + (Math.random() * 8 - 4), unit.y + 1, unit.x, unit.y - 9, 'rgba(218, 198, 165, 0.56)', 0.28);
    }
  }

  // Grounded step vector: full-speed direct vector movement (no vertical slope cap or Y-axis slowdown)
  // while updating facing flip so 2D side-view sprites stay snappy and stride-locked
  function computeGroundedStep(unit, destX, destY, maxStep, isEnemy) {
    const dx = destX - unit.x;
    const dy = destY - unit.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.5) return { vx: 0, vy: 0 };

    const step = Math.min(maxStep, d);
    const vx = (dx / d) * step;
    const vy = (dy / d) * step;
    if (Math.abs(vx) > 0.25) {
      unit.flipX = isEnemy ? (vx > 0) : (vx < 0);
    }
    return { vx, vy };
  }

  // Warcraft TD style: face-to-face melee duel standoff slot (supports 2nd-line reach polearms & backstabbing divers!)
  function computeMeleeStandoffSlot(unit, target, isEnemy, effRange = null) {
    const isBossPair = !!(unit.isBoss || target.isBoss);
    const isLongReach = !isEnemy && !unit.isSummon && (unit.classId === 'spearman' || unit.classId === 'dragon_halberdier' || unit.classId === 'prism_spearman');
    const minGap = isBossPair ? 98 : (isLongReach ? 86 : 74);
    const baseStandoff = effRange !== null
      ? Math.max(minGap, Math.round(effRange - (isLongReach ? 8 : 6)))
      : minGap;
    const slotSide = isEnemy ? 1 : ((target.x < unit.x - 10) ? 1 : -1);
    const ySpread = (((unit.id || 0) % 3) - 1) * 12;
    const cb = getCombatBounds();
    const maxSlotX = isEnemy ? cb.enemyMeleeMaxX : cb.allyMaxX;
    const sx = Math.max(55, Math.min(maxSlotX, target.x + slotSide * baseStandoff));
    const sy = Math.max(395, Math.min(622, target.y + ySpread));
    return { x: sx, y: sy, standoff: baseStandoff };
  }

  // Helper: Enemy summon (Blight Necro imp / Abyss Boss ambush) with live cap to keep 60fps crisp!
  function spawnEnemyMinion(typeId, sx, sy) {
    const tpl = D.ENEMIES[typeId];
    if (!tpl) return;
    ensureUnitAssets(tpl.sprite);
    const summonedNow = S.enemies.filter((e) => e.alive && e.isEnemySummon).length;
    if (summonedNow >= 5) return;
    const waveMult = S.wave <= 4 ? (1 + (S.wave - 1) * 0.18) : (S.wave <= 10 ? (1.54 + (S.wave - 4) * 0.34) : (S.wave <= 30 ? (3.58 + (S.wave - 10) * 0.24) : (8.38 * Math.pow(1.038, S.wave - 30))));
    const stageMult = S.enemyScale || 1;
    const maxHp = Math.round(tpl.hp * waveMult * stageMult * 0.68);
    const ex = Math.min(685, Math.max(120, sx));
    const ey = Math.min(615, Math.max(395, sy));
    S.enemies.push({
      id: nextUnitId++,
      isEnemySummon: true,
      type: tpl.id,
      name: tpl.name,
      sprite: tpl.sprite,
      isBoss: false,
      healer: false,
      slamAoe: false,
      suicider: !!tpl.suicider,
      dodgeRate: tpl.dodgeRate || 0,
      backlineHunter: !!tpl.backlineHunter,
      shadowStealth: !!tpl.shadowStealth,
      stealthTimer: tpl.shadowStealth ? 1.05 : 0,
      flying: !!tpl.flying,
      airMeleeReduce: tpl.airMeleeReduce || 0,
      snipeHighestAtk: !!tpl.snipeHighestAtk,
      snipeFurthest: !!tpl.snipeFurthest,
      farSnipeTelegraph: null,
      summonImp: false,
      cleaveKnockback: false,
      abyssSummon: false,
      armor: tpl.armor || 0,
      armorShredTimer: 0,
      flankTimer: tpl.flankBurst ? 1.4 : 0,
      slamTelegraph: null,
      scale: (tpl.scale || 1) * 0.92,
      x: ex,
      y: ey,
      hp: maxHp,
      maxHp,
      atk: Math.round(tpl.atk * (S.wave <= 4 ? (1 + (S.wave - 1) * 0.14) : (S.wave <= 10 ? (1.42 + (S.wave - 4) * 0.24) : (2.86 + (S.wave - 10) * 0.16))) * Math.pow(stageMult, 0.72) * 0.85),
      spd: tpl.spd,
      moveSpd: tpl.moveSpd,
      range: tpl.range,
      proj: tpl.proj || null,
      sfx: tpl.sfx || 'enemy_hit',
      gold: Math.round(tpl.gold * 0.5),
      atkCd: 0.45,
      stunTimer: 0,
      slowTimer: 0,
      anim: 'run',
      animT: 0,
      attackAnimTimer: 0,
      alive: true,
    });
    addVfx('summon', ex, ey, ex, ey, '#7dff6b', 0.36);
  }

  // Helper: Goblin Bomber explosive suicide blast (mitigated & reflected by Blast Shield!)
  function triggerGoblinSuicide(enemy) {
    if (!enemy || enemy._exploded) return;
    enemy._exploded = true;
    enemy.alive = false;
    enemy.hp = 0;
    addVfx('blast', enemy.x, enemy.y - 18, enemy.x, enemy.y - 18, '#ff7228', 0.46);
    addVfx('shockwave', enemy.x, enemy.y - 12, enemy.x, enemy.y - 12, '#ffd058', 0.42);
    triggerShake(6, 0.22);
    A.playSfx('explode', 0.45);
    addFloat(enemy.x, enemy.y - 62, '自爆!', '#ff8c42', 15, { kind: 'event' });
    const blastDmg = Math.max(18, Math.round(enemy.atk * 1.45));
    for (const al of S.allies) {
      if (al.alive && Math.hypot(al.x - enemy.x, al.y - enemy.y) <= 115) {
        damageAlly(al, blastDmg, { isAoe: true, attacker: enemy });
      }
    }
  }

  // ===== 5 Grand Set Combat Engines (Arcane / Holy / Inferno / Blood / Gambler) =====
  function getSetLv(id) {
    return (S.activeSynergies && S.activeSynergies.setLevels && S.activeSynergies.setLevels[id]) || 0;
  }

  function triggerHolyNova(ally, mult = 1, bypassCd = false) {
    if (!ally || !ally.alive || getSetLv('holy') < 4) return;
    if (!bypassCd && (ally._holyNovaCd || 0) > 0) return;
    ally._holyNovaCd = 1.30;
    const novaDmg = Math.max(14, Math.round(ally.maxHp * 0.14 * mult * getSetPowerMult('holy')));
    addVfx('shockwave', ally.x, ally.y - 12, ally.x, ally.y - 12, '#ffe074', 0.44);
    A.playSfx('shield_block', 0.30, 150, mult > 1 ? 1.22 : 1.10);
    addFloat(ally.x, ally.y - 62, mult > 1 ? '🛡️双倍圣光波!' : '🛡️圣光冲击!', '#ffe074', 13, { kind: 'event' });
    for (const en of S.enemies) {
      if (en.alive && Math.hypot(en.x - ally.x, en.y - ally.y) <= 165) {
        en.armorShredTimer = Math.max(en.armorShredTimer || 0, 3.5);
        dealDamageToEnemy(ally, en, novaDmg, true, false, true);
      }
    }
  }

  function applyInfernoBurn(attacker, enemy) {
    if (!enemy || !enemy.alive || getSetLv('inferno') < 2) return;
    enemy.burnTimer = Math.max(enemy.burnTimer || 0, 3.4);
    enemy.burnDps = Math.max(enemy.burnDps || 0, Math.max(10, Math.round((attacker ? attacker.atk : 36) * 0.38 * getSetPowerMult('inferno'))));
    if (attacker) enemy.burnOwner = attacker;
  }

  function noteInfernoBlast(attacker, anchor) {
    if (getSetLv('inferno') < 6) return;
    S.infernoBlastCount = (S.infernoBlastCount || 0) + 1;
    if (S.infernoBlastCount < 8) return;
    S.infernoBlastCount = 0;
    const living = S.enemies.filter((e) => e.alive);
    if (!living.length) return;
    let best = living[0], bestCnt = -1;
    for (const cand of living) {
      let c = 0;
      for (const other of living) if (Math.hypot(other.x - cand.x, other.y - cand.y) <= 155) c++;
      if (c > bestCnt) { bestCnt = c; best = cand; }
    }
    const livingAllies = S.allies.filter((a) => a.alive);
    const avgAtk = livingAllies.length
      ? livingAllies.reduce((s, a) => s + a.atk, 0) / livingAllies.length
      : 55;
    const owner = (attacker && attacker.alive) ? attacker : (livingAllies[0] || attacker);
    const mDmg = Math.max(55, Math.round(avgAtk * 2.8 * getSetPowerMult('inferno')));
    addVfx('meteor', best.x - 115, best.y - 240, best.x, best.y - 12, '#ff5c28', 0.58);
    addVfx('shockwave', best.x, best.y - 10, best.x, best.y - 10, '#ff9f43', 0.50);
    triggerShake(8.5, 0.28);
    A.playSfx('explode', 0.48, 80, 0.90);
    addFloat(best.x, best.y - 76, '🔥红莲巨陨石!', '#ff8d4a', 17, { kind: 'event' });
    for (const en of S.enemies) {
      if (en.alive && Math.hypot(en.x - best.x, en.y - best.y) <= 155) {
        en.stunTimer = Math.max(en.stunTimer || 0, en.isBoss ? 0.50 : 1.1);
        applyInfernoBurn(owner, en);
        if (owner) dealDamageToEnemy(owner, en, mDmg, true, false, true);
      }
    }
  }

  function triggerInfernoDetonate(attacker, deadEnemy) {
    if (!deadEnemy || deadEnemy._infernoDetonated) return;
    deadEnemy._infernoDetonated = true;
    const livingAllies = S.allies.filter((a) => a.alive);
    const owner = (attacker && attacker.alive) ? attacker : (livingAllies[0] || attacker);
    const infMult = getSetPowerMult('inferno');
    const capDmg = Math.round(((owner ? owner.atk : 48) * 3.8 * infMult));
    const blastDmg = Math.max(22, Math.min(Math.round(deadEnemy.maxHp * 0.22 * infMult), capDmg));
    addVfx('blast', deadEnemy.x, deadEnemy.y - 16, deadEnemy.x, deadEnemy.y - 16, '#ff6e30', 0.42);
    addVfx('shockwave', deadEnemy.x, deadEnemy.y - 10, deadEnemy.x, deadEnemy.y - 10, '#ffb85c', 0.36);
    A.playSfx('explode', 0.32, 110, 1.12);
    addFloat(deadEnemy.x, deadEnemy.y - 58, '🔥连锁殉爆!', '#ff8d4a', 14, { kind: 'event' });
    for (const en of S.enemies) {
      if (en.alive && en.id !== deadEnemy.id && Math.hypot(en.x - deadEnemy.x, en.y - deadEnemy.y) <= 138) {
        applyInfernoBurn(owner, en);
        if (owner) dealDamageToEnemy(owner, en, blastDmg, true, false, true);
      }
    }
    noteInfernoBlast(owner, deadEnemy);
  }

  function triggerArcaneStorm(attacker, anchor) {
    if (!anchor) return;
    const livingAllies = S.allies.filter((a) => a.alive);
    const owner = (attacker && attacker.alive) ? attacker : (livingAllies[0] || attacker);
    if (!owner) return;
    const targets = S.enemies
      .filter((e) => e.alive && Math.hypot(e.x - anchor.x, e.y - anchor.y) <= 230)
      .sort((a, b) => Math.hypot(a.x - anchor.x, a.y - anchor.y) - Math.hypot(b.x - anchor.x, b.y - anchor.y))
      .slice(0, 4);
    if (!targets.length) return;
    const sDmg = Math.max(22, Math.round(owner.atk * 1.20 * getSetPowerMult('arcane')));
    A.playSfx('thunder', 0.42, 120, 1.08);
    addVfx('shockwave', anchor.x, anchor.y - 12, anchor.x, anchor.y - 12, '#66e3ff', 0.44);
    addFloat(anchor.x, anchor.y - 66, '❄️⚡奥术雷暴!', '#66e3ff', 15, { kind: 'event' });
    for (const te of targets) {
      te.slowTimer = Math.max(te.slowTimer || 0, 1.4);
      te.shockTimer = Math.max(te.shockTimer || 0, 4.0);
      addVfx('superconduct', anchor.x, anchor.y - 26, te.x, te.y - 26, '#8ceeff', 0.34);
      dealDamageToEnemy(owner, te, sDmg, true, false, true);
    }
  }

  function noteArcaneProc(attacker, anchor) {
    if (getSetLv('arcane') < 4 || (S.arcaneProcCd || 0) > 0) return;
    S.arcaneProcCd = 0.32;
    S.arcaneProcCount = (S.arcaneProcCount || 0) + 1;
    if (S.arcaneProcCount >= 3) {
      S.arcaneProcCount = 0;
      triggerArcaneStorm(attacker, anchor);
    }
  }

  function triggerGamblerHouseJackpot() {
    const realAllies = S.allies.filter((u) => !u.isSummon);
    const avgLv = realAllies.length
      ? Math.max(4, Math.round(realAllies.reduce((s, u) => s + (u.absorbLv || 1), 0) / realAllies.length))
      : 6;
    const prismPool = ['prism_paladin', 'prism_ranger', 'prism_spearman', 'prism_wizard', 'prism_knight', 'prism_assassin'];
    const pickId = prismPool[Math.floor(Math.random() * prismPool.length)];
    const cls = D.ALLY_CLASSES[pickId];
    if (cls) {
      const px = cls.role === 'melee' ? 420 : 210;
      const py = 490;
      const gPow = getSetPowerMult('gambler');
      const pHp = Math.round(cls.hp * 1.95 * (1 + avgLv * 0.03) * Math.min(2.8, gPow));
      const pAtk = Math.round(cls.atk * 1.95 * (1 + avgLv * 0.025) * Math.min(2.8, gPow));
      const phantom = {
        id: nextUnitId++,
        isSummon: true,
        lifeTimer: 14.0,
        classId: pickId,
        name: `天胡幻影·${cls.name.replace('棱镜·', '')}`,
        sprite: cls.sprite,
        scale: (cls.scale || 1) * 1.06,
        grade: 'prism',
        star: 2,
        absorbLv: avgLv,
        branch: null,
        awakening: null,
        trait: null,
        imprints: [{ id: cls.imprint.id, lv: 2 }],
        locked: true,
        homeX: px,
        homeY: py,
        x: px,
        y: py,
        hp: pHp,
        maxHp: pHp,
        shield: Math.round(pHp * 0.22),
        maxShield: Math.round(pHp * 0.22),
        atk: pAtk,
        spd: cls.spd * 1.15,
        range: cls.range,
        atkCd: 0.2,
        atkCount: 0,
        relentlessStacks: 0,
        overdriveReady: false,
        revivedThisWave: false,
        holyRevivedThisWave: true,
        chargeReady: !!cls.chargeBurst,
        blinkDone: false,
        healTimer: 0,
        anim: 'idle',
        animT: 0,
        hitFlash: 0,
        squashT: 0,
        spawnPopT: 0.45,
        knockX: 0,
        attackAnimTimer: 0,
        damageDealt: 0,
        damageTaken: 0,
        healingDone: 0,
        alive: true,
      };
      S.allies.push(phantom);
      addVfx('summon', px, py, px, py, '#ffe278', 0.65);
    }
    for (const al of S.allies) {
      if (!al.alive) continue;
      al.firstCritReady = true;
      al.bloodHasteTimer = Math.max(al.bloodHasteTimer || 0, 7.0);
      const addS = Math.round(al.maxHp * 0.22);
      al.shield = (al.shield || 0) + addS;
      al.maxShield = Math.max(al.maxShield || 0, al.shield);
    }
    A.playSfx('prism_fanfare', 0.52, 60, 1.10);
    addFloat(360, 365, '🎲 命运庄家 · 天胡棱镜降临!', '#e69cff', 18, { kind: 'event', screenSpace: true });
  }

  function dealDamageToEnemy(attacker, enemy, rawDmg, isBonus = false, isCrit = false, ignoreArmor = false) {
    if (!enemy.alive) return;
    const baseCls = D.ALLY_CLASSES[attacker.classId];
    const isMagic = ignoreArmor || (baseCls && baseCls.dmgType === 'magic') || (attacker.branch && attacker.branch.id === 'eternal_halberd');
    // Shadow Stalker innate physical dodge (28% vs non-crit physical hits; magic & crits bypass!)
    if (!isCrit && !isBonus && !isMagic && (enemy.dodgeRate || 0) > 0 && Math.random() < enemy.dodgeRate) {
      addFloat(enemy.x, enemy.y - 48, '暗影闪避!', '#b6a8ff', 13, { kind: 'event' });
      return;
    }
    // Stage 2 Duskwood Biome: first 4s enemies have 15% mist dodge (critting hits bypass mist!)
    if (!isCrit && !isBonus && S.biomeMod && S.biomeMod.id === 'dusk' && S.battleTime < 4.0 && Math.random() < 0.15) {
      addFloat(enemy.x, enemy.y - 46, '迷雾闪避', '#b8b0e0', 12, { kind: 'event' });
      return;
    }
    let dmg = rawDmg;
    // Physical armor check (bypassed by magic, pierce, armor-shred, or 50% ignored by Shred Axe on melee!)
    let effArmor = (isMagic || (enemy.armorShredTimer || 0) > 0) ? 0 : (enemy.armor || 0);
    if (isCrit && S.activeSynergies && S.activeSynergies.setLevels && S.activeSynergies.setLevels.blood >= 2) {
      effArmor *= 0.45;
    }
    const shredAxeCnt = countItem('shred_axe');
    if (shredAxeCnt > 0 && baseCls && baseCls.role === 'melee') {
      effArmor *= 0.5;
      if (enemy.isBoss) dmg *= (1 + 0.18 * shredAxeCnt);
    }
    if (effArmor > 0) dmg *= (1 - effArmor);

    // Enemy Flying Evasion: grounded melee allies deal 55% less damage to airborne enemies (ranged & air allies deal 100%!)
    if (!isBonus && enemy.flying && enemy.airMeleeReduce && baseCls && baseCls.role === 'melee' && !baseCls.flying) {
      dmg *= (1 - enemy.airMeleeReduce);
    }
    // Stage 4 Swamp Biome: slowed or stunned enemies take +20% damage
    if (S.biomeMod && S.biomeMod.id === 'swamp' && ((enemy.slowTimer || 0) > 0 || (enemy.stunTimer || 0) > 0)) {
      dmg *= 1.20;
    }
    // Stage 5 Lava Biome: magic or armor-shredded hits deal +15% bonus damage
    if (S.biomeMod && S.biomeMod.id === 'lava' && (isMagic || (enemy.armorShredTimer || 0) > 0)) {
      dmg *= 1.15;
    }

    // Trait: Combat Shift (+22% ATK while above 50% HP)
    if (attacker.trait && attacker.trait.combatShift && attacker.maxHp > 0 && attacker.hp > attacker.maxHp * 0.5) {
      dmg *= 1.22;
    }
    // Grand Set: Arcane (2) — shocked enemies take +22% damage from magic or bonus/imprint hits!
    if (getSetLv('arcane') >= 2 && (enemy.shockTimer || 0) > 0 && (isMagic || isBonus)) {
      dmg *= 1.22;
    }
    // Grand Set: Arcane (6) — all direct attacks infuse chill & shock sparks!
    if (!isBonus && getSetLv('arcane') >= 6 && enemy.alive) {
      enemy.slowTimer = Math.max(enemy.slowTimer || 0, 1.6);
      enemy.shockTimer = Math.max(enemy.shockTimer || 0, 3.8);
    }
    // Grand Set: Blood (4) — +42% damage vs enemies below 40% HP!
    if (getSetLv('blood') >= 4 && enemy.maxHp > 0 && enemy.hp / enemy.maxHp <= 0.40) {
      dmg *= 1.42;
    }
    // Grand Set: Blood (6) — direct hits against Boss inflict capped current-HP bleed true damage!
    if (!isBonus && enemy.isBoss && getSetLv('blood') >= 6) {
      dmg += Math.min(enemy.hp * 0.03, attacker.atk * 1.0);
    }
    // Execute blade item + Execute imprint + Rift Star Boss killer + 60s Overtime damage escalation
    const forgeBoost = 1 + 0.20 * countItem('forge_hammer');
    if (countItem('exec_blade') > 0 && enemy.hp / enemy.maxHp <= 0.25) {
      dmg *= (1 + 0.40 * forgeBoost);
    }
    const execImp = attacker.imprints.find((i) => i.id === 'execute');
    if (execImp && enemy.hp / enemy.maxHp <= 0.25) {
      dmg *= (1 + (0.30 + execImp.lv * 0.12));
    }
    const riftStarCnt = countItem('rift_star');
    if (riftStarCnt > 0 && enemy.isBoss) {
      dmg *= (1 + 0.25 * riftStarCnt * forgeBoost);
    }
    // Elite Class Damage Modifiers:
    // - Berserker Blood Rage: +0.8% DMG per 1% missing HP (up to +64%!)
    if (baseCls && baseCls.bloodRage && attacker.maxHp > 0) {
      const missingPct = Math.min(0.80, Math.max(0, 1 - attacker.hp / attacker.maxHp));
      dmg *= (1 + missingPct * 0.80);
    }
    // - Necromancer Soul Reaper branch: +14% spell power per living skeleton!
    if (attacker.branch && attacker.branch.id === 'soul_reaper') {
      const skCnt = S.allies.filter((a) => a.alive && a.isSkeleton).length;
      if (skCnt > 0) dmg *= (1 + skCnt * 0.14);
    }
    // - Gryphon Sky Hunter branch: +38% dmg vs ranged/healer/Boss!
    if (attacker.branch && attacker.branch.id === 'sky_hunter' && (enemy.proj || enemy.healer || enemy.isBoss)) {
      dmg *= 1.38;
    }
    // - Starbow Frost Eclipse & Prism Wizard Time Lord: bonus dmg vs slowed/stunned enemies!
    if (attacker.branch && attacker.branch.id === 'frost_eclipse' && ((enemy.slowTimer || 0) > 0 || (enemy.stunTimer || 0) > 0)) {
      dmg *= 1.30;
    }
    if (attacker.branch && attacker.branch.id === 'time_lord' && ((enemy.slowTimer || 0) > 0 || (enemy.stunTimer || 0) > 0)) {
      dmg *= 1.35;
    }
    // - Prism Knight Valkyrie Warcry Aura: +16% (+26% Sky Valkyrie) ATK within 210px!
    let warcryMult = 1;
    for (const wa of S.allies) {
      if (!wa.alive) continue;
      const wCls = D.ALLY_CLASSES[wa.classId];
      if (wCls && wCls.warcryRadius && Math.hypot(wa.x - attacker.x, wa.y - attacker.y) <= wCls.warcryRadius) {
        warcryMult = Math.max(warcryMult, (wa.branch && wa.branch.id === 'sky_valkyrie') ? 1.26 : 1.16);
      }
    }
    dmg *= warcryMult;
    dmg *= getOvertimeMult();
    dmg = Math.max(1, Math.round(dmg));
    enemy.hp -= dmg;
    enemy.hitFlash = 0.11;
    enemy.knockX = Math.min(12, (enemy.knockX || 0) + (isCrit ? 8.5 : 4.2));
    attacker.damageDealt += dmg;
    S.waveDamage += dmg;

    // Lifesteal: Hyper-Carry 12% + Vampiric Chalice 10% + 3★ Titan Blood 12% + Berserker 12%/22% + Inquisitor 18%/26% + Soul Reaper 12%
    const classLs = (attacker.branch && attacker.branch.id === 'blood_judge') ? 0.26
      : ((attacker.branch && attacker.branch.id === 'blood_fiend') ? 0.22
        : ((baseCls && baseCls.lifesteal) ? baseCls.lifesteal : 0))
      + ((attacker.branch && attacker.branch.id === 'soul_reaper') ? 0.12 : 0);
    // Lifesteal capped at 24% per unit so solo lifesteal never makes healing/shield/sets obsolete!
    const rawLsRate = (attacker.isHyperCarry ? 0.06 : 0)
      + (hasCore('vampiric_chalice') ? 0.08 : 0)
      + (attacker.awakening && attacker.awakening.id === 'titan_blood' ? 0.06 : 0)
      + (getSetLv('blood') >= 2 ? 0.08 : 0)
      + (attacker.trait && attacker.trait.combatShift && attacker.maxHp > 0 && attacker.hp <= attacker.maxHp * 0.5 ? 0.10 : 0)
      + classLs;
    const lsRate = Math.min(0.24, rawLsRate);
    // Passive bonus AoE procs (counter-flame, thorns, meteors, chains) lifesteal at 25% efficiency to prevent unkillable solo drain-tanks!
    const effLsRate = isBonus ? (lsRate * 0.25) : lsRate;
    if (effLsRate > 0 && attacker.alive && attacker.hp < attacker.maxHp) {
      const ls = Math.max(1, Math.round(dmg * effLsRate * getOvertimeHealMult()));
      attacker.hp = Math.min(attacker.maxHp, attacker.hp + ls);
      attacker.healingDone = (attacker.healingDone || 0) + ls;
    }
    // Mythic Branch: Sun Sovereign gains 15% of damage dealt as holy shield (capped at 32% maxHp)
    if (attacker.branch && attacker.branch.id === 'sun_sovereign' && attacker.alive && !isBonus) {
      const capS = Math.round(attacker.maxHp * 0.32);
      attacker.shield = Math.min(capS, (attacker.shield || 0) + Math.max(1, Math.round(dmg * 0.15)));
      attacker.maxShield = Math.max(attacker.maxShield || 0, attacker.shield);
    }

    // Crisp hit sparks on every hit; elastic callout & golden crit chime ONLY for crits (zero text spam!)
    spawnHitSparks(enemy.x, enemy.y - 26, isCrit ? '#ffd32a' : (isBonus ? '#7be8ff' : '#fff0b8'), isCrit ? 6 : 3, 1);
    if (isCrit) {
      if (!isBonus) A.playSfx('crit_hit', 0.26, 150);
      addFloat(enemy.x + (Math.random() * 16 - 8), enemy.y - 54, `⚡${dmg}!`, '#ffd32a', 15, { kind: 'crit' });
      // Blood (4): Crits stack team-wide Blood Fury (+3.5% SPD, +5% crit dmg per stack, max 12)
      if (getSetLv('blood') >= 4) {
        S.bloodFuryStacks = Math.min(12, (S.bloodFuryStacks || 0) + 1);
      }
      // Gambler (4): 28% chance on direct crit to shower +4G combat gold (cap 56G/wave)!
      if (!isBonus && getSetLv('gambler') >= 4 && (S.gamblerGoldWave || 0) < 56 && Math.random() < 0.28) {
        S.gold += 4;
        S.gamblerGoldWave = (S.gamblerGoldWave || 0) + 4;
        addFloat(enemy.x, enemy.y - 72, '+4g 🎲', '#ffe278', 13, { kind: 'gold' });
      }
      // Inferno (6): Crits also charge Crimson Meteor!
      if (!isBonus && getSetLv('inferno') >= 6) {
        noteInfernoBlast(attacker, enemy);
      }
    }

    // Execute check (Abyss Blade 22%, Void Reaper/Blood-6 20%, Blood Judge 18%, Assassin Exec 15%, Execute Imprint 12%)
    let execThresh = (attacker.branch && attacker.branch.id === 'abyss_blade') ? 0.22
      : ((attacker.branch && attacker.branch.id === 'void_reaper') ? 0.20
        : ((attacker.branch && attacker.branch.id === 'blood_judge') ? 0.18
          : ((attacker.branch && attacker.branch.id === 'exec') ? 0.15 : (execImp ? 0.12 : 0))));
    if (getSetLv('blood') >= 6) execThresh = Math.max(execThresh, 0.20);
    if (execThresh > 0 && !enemy.isBoss && enemy.hp > 0 && enemy.hp / enemy.maxHp <= execThresh) {
      enemy.hp = 0;
      addFloat(enemy.x, enemy.y - 62, '斩杀!', '#ff6e6e', 15, { kind: 'event' });
    }

    if (enemy.hp <= 0) {
      enemy.alive = false;
      spawnCorpse(enemy, true);
      const bounty = (enemy.gold || 0) + ((attacker.trait && attacker.trait.bountyGold) ? attacker.trait.bountyGold : 0);
      if (bounty > 0) S.gold += bounty;
      if (attacker.imprints.some((i) => i.id === 'overdrive')) attacker.overdriveReady = true;
      // Wrath Cav branch: +40% attack speed for 4s on kill!
      if (attacker.branch && attacker.branch.id === 'wrath_cav') {
        attacker.wrathTimer = 4.0;
        addFloat(attacker.x, attacker.y - 58, '狂怒冲锋!', '#ff965a', 14, { kind: 'event' });
      }
      // Grand Set: Blood (2) — kill heals 10% maxHp + grants 2.5s +28% attack speed!
      if (getSetLv('blood') >= 2 && attacker.alive) {
        const heal = Math.round(attacker.maxHp * 0.10 * getOvertimeHealMult());
        attacker.hp = Math.min(attacker.maxHp, attacker.hp + heal);
        attacker.healingDone = (attacker.healingDone || 0) + heal;
        attacker.bloodHasteTimer = Math.max(attacker.bloodHasteTimer || 0, 2.5);
      }
      // Grand Set: Blood (4) — kill stacks team Blood Fury!
      if (getSetLv('blood') >= 4) {
        S.bloodFuryStacks = Math.min(12, (S.bloodFuryStacks || 0) + 1);
      }
      // Grand Set: Blood (6) — instant guaranteed-crit Crimson Follow-up Slash on nearest foe!
      if (getSetLv('blood') >= 6 && attacker.alive && (attacker._crimsonChainCd || 0) <= 0) {
        const maxChainR = (baseCls && baseCls.role === 'ranged') ? 390 : 255;
        const nxt = S.enemies
          .filter((e) => e.alive && e.id !== enemy.id && Math.hypot(e.x - attacker.x, e.y - attacker.y) <= maxChainR)
          .sort((a, b) => Math.hypot(a.x - attacker.x, a.y - attacker.y) - Math.hypot(b.x - attacker.x, b.y - attacker.y))[0];
        if (nxt) {
          attacker._crimsonChainCd = 0.55;
          addVfx('twin_slash', nxt.x, nxt.y - 28, nxt.x + 14, nxt.y - 28, '#ff5474', 0.26);
          addFloat(nxt.x, nxt.y - 62, '🩸猩红连斩!', '#ff647c', 13, { kind: 'event' });
          const bloodMult = getSetPowerMult('blood');
          dealDamageToEnemy(attacker, nxt, attacker.atk * 1.65 * bloodMult, true, true, false);
        }
      }
      // Grand Set: Inferno (4) — burning enemies chain-detonate on death!
      if (getSetLv('inferno') >= 4 && (enemy.burnTimer || 0) > 0) {
        triggerInfernoDetonate(attacker, enemy);
      }
      // Abyssal Mutator: Ember Death — elite enemies detonate on death!
      if (enemy.emberDeath && !enemy._emberDetonated) {
        enemy._emberDetonated = true;
        addVfx('blast', enemy.x, enemy.y - 14, enemy.x, enemy.y - 14, '#ff6838', 0.36);
        for (const al of S.allies) {
          if (al.alive && Math.hypot(al.x - enemy.x, al.y - enemy.y) <= 95) {
            damageAlly(al, Math.max(18, Math.round(al.maxHp * 0.14)), { isAoE: true, attacker: enemy });
          }
        }
      }
      // Berserker Blood Fiend / Prism Abyss Blade: heal on kill (+ haste for Abyss Blade!)
      if (attacker.branch && attacker.branch.id === 'blood_fiend' && attacker.alive) {
        const bh = Math.round(attacker.maxHp * 0.14 * getOvertimeHealMult());
        attacker.hp = Math.min(attacker.maxHp, attacker.hp + bh);
        attacker.healingDone = (attacker.healingDone || 0) + bh;
        addVfx('heal_pillar', attacker.x, attacker.y - 10, attacker.x, attacker.y - 46, '#ff6868', 0.36);
      }
      if (attacker.branch && attacker.branch.id === 'abyss_blade' && attacker.alive) {
        const ah = Math.round(attacker.maxHp * 0.15 * getOvertimeHealMult());
        attacker.hp = Math.min(attacker.maxHp, attacker.hp + ah);
        attacker.healingDone = (attacker.healingDone || 0) + ah;
        attacker.wrathTimer = 3.0;
        addVfx('heal_pillar', attacker.x, attacker.y - 10, attacker.x, attacker.y - 46, '#7ceeff', 0.36);
      }
      // Legendary Shadow Ninja: Kill immediately resets Shadow Blink & guarantees next crit (+ Crimson Chain heal!)
      if (baseCls && baseCls.resetBlinkOnKill && attacker.alive) {
        attacker.blinkDone = false;
        attacker.nextHitGuaranteedCrit = true;
        if (attacker.branch && attacker.branch.id === 'crimson_chain') {
          const nh = Math.round(attacker.maxHp * 0.14 * getOvertimeHealMult());
          attacker.hp = Math.min(attacker.maxHp, attacker.hp + nh);
          attacker.healingDone = (attacker.healingDone || 0) + nh;
        }
        addFloat(attacker.x, attacker.y - 60, '🥷 瞬步刷新!', '#ff6868', 13, { kind: 'event' });
      }
      // Legendary Venom Hunter Plague Alchemist: poisoned enemy spreads stacks on death!
      if ((enemy.poisonStacks || 0) > 0 && enemy.poisonOwner && enemy.poisonOwner.branch && enemy.poisonOwner.branch.id === 'plague_alchemist') {
        const spread = Math.max(2, Math.floor(enemy.poisonStacks * 0.5));
        addVfx('shockwave', enemy.x, enemy.y - 12, enemy.x, enemy.y - 12, '#62f578', 0.40);
        for (const pe of S.enemies) {
          if (pe.alive && pe.id !== enemy.id && Math.hypot(pe.x - enemy.x, pe.y - enemy.y) <= 135) {
            pe.poisonStacks = (pe.poisonStacks || 0) + spread;
            pe.poisonTimer = 5.0;
            pe.poisonOwner = enemy.poisonOwner;
          }
        }
      }
      // Necromancer raises a Skeleton Warrior from fallen enemy!
      if (baseCls && baseCls.summonSkeleton && attacker.alive) {
        spawnNecroSkeleton(attacker, Math.min(enemy.x - 16, 520), enemy.y);
      }
      // Goblin Bomber suicidal blast on death!
      if (enemy.suicider) {
        triggerGoblinSuicide(enemy);
      }
      // Stage 5 Hellfire Biome (GDD §5): Goblin death lava self-destruct!
      if (S.biomeMod && S.biomeMod.id === 'lava' && enemy.type === 'goblin') {
        addVfx('blast', enemy.x, enemy.y - 16, enemy.x, enemy.y - 16, '#ff6830', 0.36);
        const expDmg = Math.max(8, Math.round(enemy.atk * 0.45));
        for (const al of S.allies) {
          if (al.alive && Math.hypot(al.x - enemy.x, al.y - enemy.y) <= 85) {
            damageAlly(al, expDmg, { isAoe: true });
          }
        }
      }
      if (enemy.isBoss) {
        UI.hitstopT = 0.05;
        triggerShake(11, 0.42);
        addVfx('boss_kill', enemy.x, enemy.y - 30, enemy.x, enemy.y - 30, '#ffe278', 0.72);
        spawnHitSparks(enemy.x, enemy.y - 30, '#ff8e53', 14, 0);
      } else {
        addVfx('pop', enemy.x, enemy.y - 18, enemy.x, enemy.y - 18, '#ffd27a', 0.28);
      }
      if (bounty > 0) addFloat(enemy.x, enemy.y - 38, `+${bounty}g`, '#ffd859', 13, { kind: 'gold' });
    }
  }

  function spawnCorpse(u, isEnemy) {
    S.corpses.push({
      sprite: u.sprite,
      x: u.x,
      y: u.y,
      scale: u.scale || 1,
      grade: u.grade || 'normal',
      isEnemy,
      animT: 0,
      holdT: 0,
      fade: 1,
    });
  }

  function allyAttack(u, target) {
    u.atkCount++;
    let useSkill = false;
    const hasSkillSheet = SKILL_UNIT_KEYS.has(u.sprite);
    if (hasSkillSheet) {
      if (u.sprite === 'ally_prism_paladin' && u.atkCount % 3 === 0) useSkill = true;
      else if (u.sprite === 'ally_paladin' && u.atkCount % 2 === 0) useSkill = true;
      else if (u.sprite === 'ally_ranger' && u.atkCount % 3 === 0) useSkill = true;
      else if (u.sprite === 'ally_wizard' && u.atkCount % 3 === 0) useSkill = true;
    }
    const animDur = useSkill ? 0.68 : 0.44;
    u.attackAnimTimer = animDur;
    u.anim = useSkill ? 'skill' : 'attack';
    u.animT = 0;

    let dmg = u.atk;
    let isCrit = false;
    let applyShred = false;
    const forgeBoost = 1 + 0.20 * countItem('forge_hammer');
    const codexImp = hasCore('imprint_codex') ? 1.25 : 1.0;
    const biomeImp = (S.biomeMod && S.biomeMod.id === 'void') ? 1.25 : 1.0;
    const impMult = ((S.activeSynergies && S.activeSynergies.polymath) ? 1.20 : 1.0) * biomeImp * codexImp;
    const biomeCrit = (S.biomeMod && S.biomeMod.id === 'dusk') ? 0.20 : ((S.biomeMod && S.biomeMod.id === 'void') ? 0.25 : 0);
    const critLensCnt = countItem('crit_lens');
    const bloodFuryCrit = getSetLv('blood') >= 4 ? (S.bloodFuryStacks || 0) * 0.06 : 0;
    const critMult = 1.65 + biomeCrit + bloodFuryCrit + (0.25 * critLensCnt * forgeBoost);

    // Buildup imprint (+armor shred for 4s!)
    const buildup = u.imprints.find((i) => i.id === 'buildup');
    if (buildup && u.atkCount % 2 === 0) {
      dmg *= 1 + (0.20 + buildup.lv * 0.12) * impMult;
      S.waveImprintHits++;
      applyShred = true;
      isCrit = true;
    }
    // Overdrive imprint
    const overdrive = u.imprints.find((i) => i.id === 'overdrive');
    if (overdrive && u.overdriveReady) {
      dmg *= 1 + (0.60 + overdrive.lv * 0.45) * impMult;
      u.overdriveReady = false;
      S.waveImprintHits++;
      isCrit = true;
    }
    // Relentless imprint
    const relentless = u.imprints.find((i) => i.id === 'relentless');
    if (relentless) {
      u.relentlessStacks = Math.min(6, u.relentlessStacks + 1);
    }
    // Marksman synergy guaranteed first crit OR base/branch/item crit chance
    // Archpriest War Cantor Aura: +15% crit chance to allies within 230px!
    const cantorCrit = S.allies.some((a) => a.alive && a.branch && a.branch.id === 'war_cantor' && Math.hypot(a.x - u.x, a.y - u.y) <= 230) ? 0.15 : 0;
    const baseCrit = u.classId === 'assassin' ? 0.24 : (u.classId === 'prism_paladin' || D.ALLY_CLASSES[u.classId].isFusion ? 0.22 : (D.ALLY_CLASSES[u.classId].isElite ? 0.18 : 0.12));
    const branchCrit = (u.branch && u.branch.id === 'sniper') ? 0.20
      : ((u.branch && u.branch.id === 'celestial_piercer') ? 0.22
        : ((u.branch && u.branch.id === 'boss_slayer') ? 0.20
          : ((u.branch && u.branch.id === 'sky_hunter') ? 0.18 : 0)));
    const itemCrit = 0.14 * critLensCnt * forgeBoost + (getSetLv('blood') >= 2 ? 0.14 : 0);
    if (u.firstCritReady || u.nextHitGuaranteedCrit) {
      u.firstCritReady = false;
      u.nextHitGuaranteedCrit = false;
      dmg *= critMult;
      isCrit = true;
    } else if (!isCrit && Math.random() < Math.min(0.92, baseCrit + branchCrit + itemCrit + cantorCrit)) {
      dmg *= critMult;
      isCrit = true;
    }

    // Cavalry First-Contact Charge Burst!
    let isCharge = false;
    const baseClsAtk = D.ALLY_CLASSES[u.classId];
    if (u.chargeReady && baseClsAtk && baseClsAtk.chargeBurst) {
      u.chargeReady = false;
      dmg *= baseClsAtk.chargeBurst;
      isCharge = true;
      isCrit = true;
    }

    // Warcraft TD style: align strike/projectile release to mid-swing impact frame
    u.pendingAttack = {
      delay: animDur * 0.45,
      target,
      dmg,
      useSkill,
      isCrit,
      applyShred,
      isCharge,
    };
  }

  function resolveAllyPendingAttack(u) {
    const pa = u.pendingAttack;
    u.pendingAttack = null;
    if (!pa) return;
    let target = pa.target;
    if (!target || !target.alive) {
      const baseFallback = D.ALLY_CLASSES[u.classId];
      const picked = pickCombatTarget(u, S.enemies);
      if (picked.target && (baseFallback.role !== 'melee' || picked.dist <= Math.max(u.range, picked.target.isBoss ? 102 : 76) + 36)) {
        target = picked.target;
      } else {
        target = null;
      }
      if (!target) return;
    }
    const base = D.ALLY_CLASSES[u.classId];
    const atkSfx = base.sfx || 'sword';
    const atkVol = atkSfx === 'cannon' ? 0.36
      : (atkSfx === 'star_bow' ? 0.32 : ((atkSfx === 'magic' || atkSfx === 'soul_cast') ? 0.30 : 0.28));
    A.playSfx(atkSfx, atkVol, 85);

    if (pa.useSkill && u.sprite === 'ally_prism_paladin') {
      addVfx('shockwave', u.x + 22, u.y - 10, u.x + 22, u.y - 10, '#ffe278', 0.42);
      A.playSfx('skill_cleave', 0.34, 150, 1.08);
    } else if (pa.useSkill && u.sprite === 'ally_paladin') {
      addVfx('shockwave', u.x, u.y - 16, u.x, u.y - 16, '#ffd86b', 0.35);
    }

    // Exact weapon muzzle / arrow-tip / staff-tip spawn anchor matched to each character's sprite
    function getProjectileOrigin(unit, projType, isEnemy) {
      const sc = (unit.scale || 1) * getUnitTierScale(unit, isEnemy) * UNIT_SIZE_SCALE;
      const dir = isEnemy ? (unit.flipX ? 1 : -1) : (unit.flipX ? -1 : 1);
      let ox = 28, oy = -48;
      if (projType === 'arrow' || projType === 'star' || projType === 'venom_bolt' || projType === 'shuriken' || projType === 'storm_lance') { ox = 36; oy = -52; }
      else if (projType === 'cannon' || projType === 'mortar' || projType === 'jester_bomb') { ox = 40; oy = -46; }
      else if (projType === 'bolt' || projType === 'frost_bolt' || projType === 'soul' || projType === 'holy_orb' || projType === 'fireball' || projType === 'flame_wave') { ox = 30; oy = -54; }
      else if (projType === 'fel' || projType === 'blight' || projType === 'eye_beam') { ox = 26; oy = -56; }
      return { x: unit.x + dir * ox * sc, y: unit.y + oy * sc, dir };
    }

    const impMult = ((S.activeSynergies && S.activeSynergies.polymath) ? 1.20 : 1.0)
      * ((S.biomeMod && S.biomeMod.id === 'void') ? 1.25 : 1.0)
      * (hasCore('imprint_codex') ? 1.25 : 1.0);
    const volley = u.imprints.find((i) => i.id === 'volley');
    if (base.proj) {
      // Branch/Imprint visual projectile evolution (Archmage -> frost_bolt, Siege Mortar -> mortar!)
      let effProj = base.proj;
      if (effProj === 'bolt' && ((u.branch && u.branch.id === 'archmage') || u.imprints.some((i) => i.id === 'chill'))) {
        effProj = 'frost_bolt';
      } else if (effProj === 'cannon' && u.branch && u.branch.id === 'siege_mortar') {
        effProj = 'mortar';
      }
      const projTag = (effProj === 'arrow' && u.branch && u.branch.id === 'chain') ? 'chain'
        : ((effProj === 'arrow' && u.branch && u.branch.id === 'sniper') ? 'sniper' : null);

      const origin = getProjectileOrigin(u, effProj, false);
      const pSpeed = effProj === 'mortar' ? 500
        : (effProj === 'jester_bomb' ? 530
          : (effProj === 'fireball' ? 510
            : (effProj === 'flame_wave' ? 570
              : (effProj === 'storm_lance' ? 680
                : (effProj === 'venom_bolt' ? 640
                  : (effProj === 'cannon' ? 660
                    : (effProj === 'star' ? 620
                      : (effProj === 'arrow' ? (projTag === 'sniper' ? 720 : 610)
                        : (effProj === 'holy_orb' ? 520
                          : (effProj === 'frost_bolt' ? 500 : 475))))))))));

      // Cast / Muzzle Flash VFX matched to weapon archetype
      if (effProj === 'cannon' || effProj === 'mortar') {
        addVfx('muzzle', origin.x, origin.y, origin.x + origin.dir * 26, origin.y, '#ffe57a', 0.16);
        addVfx('smoke_puff', origin.x + origin.dir * 6, origin.y - 2, origin.x + origin.dir * 18, origin.y - 16, 'rgba(215, 210, 200, 0.65)', 0.36);
      } else {
        const flashColor = effProj === 'star' ? '#7ceeff'
          : (effProj === 'storm_lance' ? '#62e8ff'
            : (effProj === 'flame_wave' ? '#ffa23c'
              : (effProj === 'venom_bolt' ? '#62f578'
                : (effProj === 'fireball' ? '#ff8228'
                  : (effProj === 'holy_orb' ? '#ffe680'
                    : (effProj === 'frost_bolt' ? '#9cf4ff'
                      : (effProj === 'bolt' ? '#66dcff'
                        : (effProj === 'soul' ? '#4ef2d2'
                          : (projTag === 'chain' ? '#7eeeff' : (pa.isCrit ? '#ffd859' : '#fff0c8'))))))))));
        addVfx('cast_flash', origin.x, origin.y, origin.x + origin.dir * 16, origin.y, flashColor, 0.16);
      }

      S.projectiles.push({
        fromAlly: true, attacker: u, target,
        x: origin.x, y: origin.y,
        lastTx: target.x, lastTy: target.y - 34,
        speed: pSpeed,
        type: effProj, tag: projTag,
        dmg: pa.dmg, isCrit: !!pa.isCrit, applyShred: !!pa.applyShred,
        age: 0, seed: Math.random() * 6.28,
      });
      // Mythic Starbow: splits extra homing starlight arrows onto nearby enemies!
      if (base.multiShot && base.multiShot > 1) {
        const extraTargets = S.enemies
          .filter((e) => e.alive && e.id !== target.id && e.x <= getCombatBounds().allyAggroMaxX)
          .sort((a, b) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(b.x - u.x, b.y - u.y))
          .slice(0, base.multiShot - 1);
        extraTargets.forEach((et, idx) => {
          S.projectiles.push({
            fromAlly: true, attacker: u, target: et,
            x: origin.x, y: origin.y + (idx === 0 ? -9 : 9),
            lastTx: et.x, lastTy: et.y - 34,
            speed: pSpeed + 25,
            type: effProj, tag: 'split',
            dmg: pa.dmg * 0.50, isCrit: false, applyShred: !!pa.applyShred,
            age: 0, seed: Math.random() * 6.28,
          });
        });
      }
      // Dwarf Cannoneer Twin Barrel (every 2nd) & Chaos Jester Mad Bomber (every 3rd): fire a 2nd bonus shot!
      const isTwinProc = u.branch && (
        (u.branch.id === 'twin_barrel' && u.atkCount % 2 === 0)
        || (u.branch.id === 'mad_bomber' && u.atkCount % 3 === 0)
      );
      if (isTwinProc) {
        S.projectiles.push({
          fromAlly: true, attacker: u, target,
          x: origin.x - origin.dir * 6, y: origin.y - 7,
          lastTx: target.x, lastTy: target.y - 34,
          speed: pSpeed + 55,
          type: effProj, tag: 'twin',
          dmg: pa.dmg * (u.branch.id === 'mad_bomber' ? 0.68 : 0.78), isCrit: false, applyShred: !!pa.applyShred,
          age: 0, seed: Math.random() * 6.28,
        });
      }
      // Necromancer raises a Skeleton Warrior on 1st cast and every 3rd cast!
      if (base.summonSkeleton && u.atkCount % 3 === 1) {
        spawnNecroSkeleton(u);
      }
      if (volley && u.atkCount % 3 === 0) {
        S.waveImprintHits++;
        S.projectiles.push({
          fromAlly: true, attacker: u, target,
          x: origin.x - origin.dir * 4, y: origin.y - 8,
          lastTx: target.x, lastTy: target.y - 34,
          speed: pSpeed + 35, type: effProj, tag: projTag,
          dmg: u.atk * (0.30 + volley.lv * 0.20) * impMult, isCrit: false,
          age: 0, seed: Math.random() * 6.28,
        });
      }
    } else {
      // Weapon-matched Melee Attack VFX (Spear Thrust / Twin Dagger / Heavy Axe Cleave / Storm Hammer / Radiant Wave!)
      const mStyle = base.meleeStyle || 'holy_sword';
      const dir = target.x >= u.x ? 1 : -1;
      const sx = u.x + dir * 24;
      const sy = u.y - 34;
      const tx = target.x;
      const ty = target.y - 30;
      if (mStyle === 'thrust' || mStyle === 'dragon_halberd' || mStyle === 'dragon_lance' || mStyle === 'storm_lance') {
        const col = mStyle === 'storm_lance' ? '#6ce8ff'
          : (mStyle === 'dragon_lance' ? '#ffbe48'
            : (mStyle === 'dragon_halberd' ? '#ff7c42' : (pa.isCrit ? '#ffd32a' : '#dceeff')));
        addVfx('thrust', sx, sy, tx + dir * 16, ty, col, pa.isCrit ? 0.24 : 0.19);
      } else if (mStyle === 'twin_dagger' || mStyle === 'shadow_reap') {
        const col = mStyle === 'shadow_reap' ? '#d47cff' : (pa.isCrit ? '#ffd32a' : '#a8d8ff');
        addVfx('twin_slash', tx, ty, tx + dir * 12, ty, col, pa.isCrit ? 0.24 : 0.18);
      } else if (mStyle === 'storm_hammer') {
        addVfx('storm_hammer_strike', tx, ty, tx, ty, '#7aeaff', 0.28);
      } else if (mStyle === 'blood_axe' || mStyle === 'hammer_smash' || mStyle === 'flame_blade' || mStyle === 'crimson_slash' || mStyle === 'prism_wave') {
        const col = mStyle === 'blood_axe' ? '#ff5848'
          : (mStyle === 'crimson_slash' ? '#ff5268'
            : (mStyle === 'flame_blade' ? '#ff963c'
              : (mStyle === 'prism_wave' ? '#ffe878' : '#b8dcff')));
        addVfx('heavy_cleave', tx - dir * 10, ty, tx + dir * 14, ty, pa.isCrit ? '#ffd32a' : col, pa.isCrit ? 0.28 : 0.22);
      } else {
        addVfx(pa.isCrit ? 'crit_slash' : 'slash', tx - dir * 10, ty, tx + dir * 14, ty, pa.isCrit ? '#ffd32a' : '#fff0b8', pa.isCrit ? 0.26 : 0.20);
      }
      if (pa.isCharge && target.alive) {
        addVfx('charge_wave', u.x, u.y - 22, target.x + dir * 18, target.y - 22, '#ffe072', 0.36);
        A.playSfx('skill_cleave', 0.34, 120, 1.06);
        addFloat(target.x, target.y - 60, '冲锋破阵!', '#ffe278', 14, { kind: 'event' });
        if (!target.isBoss) {
          const kb = (base.chargeKnockback || 26) * ((S.biomeMod && S.biomeMod.id === 'wind') ? 1.4 : 1.0);
          target.x = Math.min(getCombatBounds().enemyMeleeMaxX, target.x + kb);
          target.stunTimer = Math.max(target.stunTimer || 0, 0.55);
        }
      }
      applyHitWithImprints(u, target, pa.dmg, !!pa.isCrit, !!pa.applyShred);
      // Paladin / Prism Paladin Holy Aegis Pulse: every 3rd hit grants a thin Holy Shield to nearby allies!
      if (base.holyAegisPulse && u.atkCount % 3 === 0) {
        const shieldPct = (u.branch && u.branch.id === 'aegis') ? 0.11 : 0.08;
        const healM = getOvertimeHealMult();
        addVfx('heal_field', u.x, u.y + 2, 118, 118, '#ffe278', 0.52);
        for (const al of S.allies) {
          if (!al.alive || Math.hypot(al.x - u.x, al.y - u.y) > 118) continue;
          const addS = Math.max(4, Math.round(al.maxHp * shieldPct * healM));
          const capS = Math.round(al.maxHp * 0.25);
          if ((al.shield || 0) < capS) {
            al.shield = Math.min(capS, (al.shield || 0) + addS);
            al.maxShield = Math.max(al.maxShield || 0, al.shield);
            u.healingDone = (u.healingDone || 0) + addS;
          }
        }
      }
      // Cross-class Volley works on melee heroes too! Fires spectral volley dart every 3rd hit
      if (volley && u.atkCount % 3 === 0) {
        S.waveImprintHits++;
        const alt = findNearest(u, S.enemies).target || target;
        if (alt && alt.alive) {
          S.projectiles.push({
            fromAlly: true, attacker: u, target: alt,
            x: u.x + 14, y: u.y - 34,
            lastTx: alt.x, lastTy: alt.y - 34,
            speed: 580, type: 'arrow', tag: 'spectral',
            dmg: u.atk * (0.32 + volley.lv * 0.20) * impMult, isCrit: false,
            age: 0, seed: Math.random() * 6.28,
          });
        }
      }
    }
  }

  function applyHitWithImprints(u, target, dmg, isCrit = false, applyShred = false) {
    if (applyShred && target.alive) {
      target.armorShredTimer = Math.max(target.armorShredTimer || 0, 4.0);
    }
    dealDamageToEnemy(u, target, dmg, false, isCrit, false);
    const codexImp = hasCore('imprint_codex') ? 1.25 : 1.0;
    const biomeImp = (S.biomeMod && S.biomeMod.id === 'void') ? 1.25 : 1.0;
    const impMult = ((S.activeSynergies && S.activeSynergies.polymath) ? 1.20 : 1.0) * biomeImp * codexImp;
    const infernoRadMult = getSetLv('inferno') >= 2 ? 1.28 : 1.0;

    // Stun branch (Judge) & Bash Imprint (Advanced)
    if (u.branch && u.branch.id === 'judge' && target.alive && Math.random() < 0.20) {
      target.stunTimer = Math.max(target.stunTimer, 0.8);
      noteArcaneProc(u, target);
    }
    const bash = u.imprints.find((i) => i.id === 'bash');
    if (bash && target.alive && Math.random() < (0.14 + bash.lv * 0.03)) {
      target.stunTimer = Math.max(target.stunTimer, target.isBoss ? 0.45 : 0.85);
      S.waveImprintHits++;
      addFloat(target.x, target.y - 54, '眩晕!', '#ffe278', 13, { kind: 'event' });
      noteArcaneProc(u, target);
    }
    // Slow branch (Archmage / Trick Jester), Chill Imprint (Rare) OR Frost Orb item -> enables Superconduct & Arcane Shock!
    const chill = u.imprints.find((i) => i.id === 'chill');
    if (chill && target.alive) {
      target.slowTimer = Math.max(target.slowTimer || 0, 1.8 + chill.lv * 0.3);
      if (getSetLv('arcane') >= 2) target.shockTimer = Math.max(target.shockTimer || 0, 4.0);
      noteArcaneProc(u, target);
      S.waveImprintHits++;
    } else if (u.branch && u.branch.id === 'archmage' && target.alive) {
      target.slowTimer = Math.max(target.slowTimer || 0, 2.2);
      if (getSetLv('arcane') >= 2) target.shockTimer = Math.max(target.shockTimer || 0, 4.0);
      noteArcaneProc(u, target);
    } else if (target.alive) {
      const fOrb = countItem('frost_orb');
      if (fOrb > 0 && Math.random() < Math.min(0.65, 0.20 * fOrb)) {
        target.slowTimer = Math.max(target.slowTimer || 0, 1.8);
        if (getSetLv('arcane') >= 2) target.shockTimer = Math.max(target.shockTimer || 0, 4.0);
        noteArcaneProc(u, target);
      }
    }
    // Knockback branch (Phalanx, +40% distance in Stage 3 Wind Canyon!)
    if (u.branch && u.branch.id === 'phalanx' && target.alive && !target.isBoss) {
      const kb = (S.biomeMod && S.biomeMod.id === 'wind') ? 36 : 26;
      target.x = Math.min(getCombatBounds().enemyMeleeMaxX, target.x + kb);
    }
    // Seraph branch: Holy Quake AoE every 2nd attack!
    if (u.branch && u.branch.id === 'seraph' && u.atkCount % 2 === 0) {
      addVfx('shockwave', target.x, target.y - 10, target.x, target.y - 10, '#ffe278', 0.42);
      const quakeTargets = S.enemies.filter((e) => e.alive && e.id !== target.id && Math.hypot(e.x - target.x, e.y - target.y) < 130);
      for (const qe of quakeTargets) {
        dealDamageToEnemy(u, qe, dmg * 0.55, true, false, true);
      }
    }
    // Solar & Arcane Warden branches: Radiant/Magic Greatsword cleave hits up to 2 extra front enemies!
    const uBaseCls = D.ALLY_CLASSES[u.classId];
    if (u.branch && (u.branch.id === 'solar' || u.branch.id === 'arcane_warden')) {
      const isArc = u.branch.id === 'arcane_warden';
      const cleave = S.enemies
        .filter((e) => e.alive && e.id !== target.id && Math.hypot(e.x - target.x, e.y - target.y) < 130)
        .slice(0, 2);
      if (cleave.length > 0) A.playSfx('skill_cleave', 0.28, 150, isArc ? 1.15 : 1.0);
      for (const ce of cleave) {
        if (isArc) ce.armorShredTimer = Math.max(ce.armorShredTimer || 0, 3.5);
        addVfx('heavy_cleave', ce.x - 8, ce.y - 26, ce.x + 12, ce.y - 26, isArc ? '#80e5ff' : '#ffe278', 0.24);
        dealDamageToEnemy(u, ce, dmg * 0.62, true, false, true);
      }
    }

    // Elite Class Signature On-Hit Mechanics!
    // 1. Dwarf Cannoneer: Heavy AoE Cannon Blast + Knockback (+ Siege Mortar Shred / Twin Barrel Stun)
    if (uBaseCls && uBaseCls.splashRadius) {
      const isMortar = u.branch && u.branch.id === 'siege_mortar';
      const isTwin = u.branch && u.branch.id === 'twin_barrel';
      const rad = uBaseCls.splashRadius * (isMortar ? 1.40 : 1.0) * infernoRadMult;
      addVfx('blast', target.x, target.y - 14, target.x, target.y - 14, '#ff9838', 0.38);
      triggerShake(3.2, 0.14);
      applyInfernoBurn(u, target);
      noteInfernoBlast(u, target);
      if (isMortar && target.alive) target.armorShredTimer = Math.max(target.armorShredTimer || 0, 4.0);
      const maxKbX = getCombatBounds().enemyMeleeMaxX;
      if (target.alive && !target.isBoss) {
        target.x = Math.min(maxKbX, target.x + (isTwin ? 22 : 14));
        if (isTwin && Math.random() < 0.28) target.stunTimer = Math.max(target.stunTimer || 0, 0.65);
      }
      for (const se of S.enemies) {
        if (se.alive && se.id !== target.id && Math.hypot(se.x - target.x, se.y - target.y) <= rad) {
          if (isMortar) se.armorShredTimer = Math.max(se.armorShredTimer || 0, 4.0);
          applyInfernoBurn(u, se);
          if (!se.isBoss) se.x = Math.min(maxKbX, se.x + (isTwin ? 16 : 10));
          dealDamageToEnemy(u, se, dmg * (uBaseCls.splashMult || 0.72), true, false, false);
        }
      }
    }
    // 2. Dragon Halberdier: Cone Cleave + Armor Shred (+ Flame General Dragon Breath every 3 hits!)
    if (uBaseCls && uBaseCls.cleaveCount) {
      if (uBaseCls.cleaveShred && target.alive) target.armorShredTimer = Math.max(target.armorShredTimer || 0, 4.0);
      const dTargets = S.enemies
        .filter((e) => e.alive && e.id !== target.id && Math.hypot(e.x - target.x, e.y - target.y) < 125)
        .slice(0, uBaseCls.cleaveCount);
      for (const de of dTargets) {
        if (uBaseCls.cleaveShred) de.armorShredTimer = Math.max(de.armorShredTimer || 0, 4.0);
        addVfx('slash', de.x - 10, de.y - 26, de.x + 14, de.y - 26, '#ff7840', 0.22);
        dealDamageToEnemy(u, de, dmg * 0.48, true, false, false);
      }
      if (u.branch && u.branch.id === 'flame_general' && u.atkCount % 3 === 0) {
        addVfx('dragon_breath', u.x + 22, u.y - 34, target.x + 64, target.y - 24, '#ff6828', 0.48);
        A.playSfx('skill_cleave', 0.38, 130, 0.88);
        addFloat(u.x, u.y - 62, '龙炎吐息!', '#ff9248', 14, { kind: 'event' });
        for (const fe of S.enemies) {
          if (fe.alive && Math.hypot(fe.x - target.x, fe.y - target.y) <= 135) {
            fe.armorShredTimer = Math.max(fe.armorShredTimer || 0, 4.0);
            dealDamageToEnemy(u, fe, u.atk * 1.30, true, false, true);
          }
        }
      }
    }
    // 3. Gryphon Rider: Storm Hammer Chain Lightning (+ Storm Gryphon 4 targets + chill!)
    if (uBaseCls && uBaseCls.stormHammer) {
      const isStorm = u.branch && u.branch.id === 'storm_gryphon';
      const bounces = isStorm ? 4 : 2;
      const gNearby = S.enemies
        .filter((e) => e.alive && e.id !== target.id && Math.hypot(e.x - target.x, e.y - target.y) < 185)
        .slice(0, bounces);
      if (gNearby.length > 0) A.playSfx('thunder', 0.30, 150, 1.08);
      for (const ge of gNearby) {
        if (isStorm) ge.slowTimer = Math.max(ge.slowTimer || 0, 2.6);
        addVfx('lightning', target.x, target.y - 32, ge.x, ge.y - 28, '#8ceeff', 0.26);
        dealDamageToEnemy(u, ge, dmg * 0.38, true, false, true);
      }
    }
    // 4. Berserker Whirlwind branch: 360-degree dual-axe cleave every 3 hits!
    if (u.branch && u.branch.id === 'whirlwind' && u.atkCount % 3 === 0) {
      addVfx('whirlwind_ring', u.x, u.y - 24, u.x, u.y - 24, '#ff5c44', 0.42);
      A.playSfx('skill_cleave', 0.36, 120, 0.96);
      addFloat(u.x, u.y - 60, '旋风斩!', '#ff7e58', 14, { kind: 'event' });
      for (const we of S.enemies) {
        if (we.alive && we.id !== target.id && Math.hypot(we.x - u.x, we.y - u.y) <= 135) {
          dealDamageToEnemy(u, we, dmg * 0.78, true, false, false);
        }
      }
    }
    // 5. Mythic Starbow: chill on hit + Astral Nova AoE every 3 shots!
    if (uBaseCls && uBaseCls.id === 'fusion_starbow' && target.alive) {
      const chillDur = (u.branch && u.branch.id === 'frost_eclipse') ? 3.0 : 2.0;
      target.slowTimer = Math.max(target.slowTimer || 0, chillDur);
      if (u.branch && u.branch.id === 'astral_nova' && u.atkCount % 3 === 0) {
        addVfx('star_hit', target.x, target.y - 20, target.x, target.y - 20, '#66d9ff', 0.44);
        addVfx('shockwave', target.x, target.y - 14, target.x, target.y - 14, '#7ceeff', 0.44);
        A.playSfx('skill_cleave', 0.32, 130, 1.24);
        addFloat(target.x, target.y - 58, '星陨新星!', '#8ceeff', 14, { kind: 'event' });
        for (const ae of S.enemies) {
          if (ae.alive && Math.hypot(ae.x - target.x, ae.y - target.y) <= 130) {
            dealDamageToEnemy(u, ae, u.atk * 1.25, true, false, true);
          }
        }
      }
    }
    // 6. Mythic Immortal Dragonlord & Prism Eternal Lancer: lance knockback (+ Solar Phalanx shield / Imperial Charge stun!)
    if (uBaseCls && uBaseCls.knockbackOnHit && target.alive && !target.isBoss) {
      const isImp = u.branch && u.branch.id === 'imperial_charge';
      const isPhal = u.branch && u.branch.id === 'solar_phalanx';
      target.x = Math.min(680, target.x + uBaseCls.knockbackOnHit * (isImp ? 1.8 : (isPhal ? 1.45 : 1.0)));
      if (isImp && Math.random() < 0.22) target.stunTimer = Math.max(target.stunTimer || 0, 0.80);
    }
    if (u.branch && u.branch.id === 'solar_phalanx' && u.alive) {
      const capS = Math.round(u.maxHp * 0.30);
      u.shield = Math.min(capS, (u.shield || 0) + Math.max(4, Math.round(u.maxHp * 0.08 * getOvertimeHealMult())));
      u.maxShield = Math.max(u.maxShield || 0, u.shield);
    }
    // 7. Prism Astral Ranger: Full-Lane Starlight Pierce + Starfall Rain AoE!
    if (uBaseCls && uBaseCls.linePierce) {
      const lanePierced = S.enemies.filter((e) => e.alive && e.id !== target.id && e.x > target.x && Math.abs(e.y - target.y) <= 60);
      for (const lp of lanePierced) {
        addVfx('lightning', target.x, target.y - 26, lp.x, lp.y - 26, '#ffe878', 0.20);
        dealDamageToEnemy(u, lp, dmg * 0.62, true, false, true);
      }
    }
    if (uBaseCls && uBaseCls.starRain) {
      const rainStep = (u.branch && u.branch.id === 'meteor_rain') ? 2 : 3;
      if (u.atkCount % rainStep === 0) {
        const rainMult = (u.branch && u.branch.id === 'meteor_rain') ? 1.40 : 1.15;
        addVfx('star_hit', target.x, target.y - 20, target.x, target.y - 20, '#ffe47a', 0.45);
        addVfx('shockwave', target.x, target.y - 10, target.x, target.y - 10, '#7ceeff', 0.45);
        A.playSfx('star_bow', 0.32, 140, 1.18);
        addFloat(target.x, target.y - 60, '🌟 天穹星雨!', '#ffe680', 14, { kind: 'event' });
        for (const re of S.enemies) {
          if (re.alive && Math.hypot(re.x - target.x, re.y - target.y) <= 145) {
            dealDamageToEnemy(u, re, u.atk * rainMult, true, false, true);
          }
        }
      }
    }
    // 8. Prism Chrono Archsage: Arcane Time-Stop Storm every 3rd cast!
    if (uBaseCls && uBaseCls.chronoStorm) {
      if (target.alive) target.slowTimer = Math.max(target.slowTimer || 0, 2.2);
      if (u.atkCount % 3 === 0) {
        const isAstral = u.branch && u.branch.id === 'astral_storm';
        const isTimeLord = u.branch && u.branch.id === 'time_lord';
        const stormTargets = S.enemies
          .filter((e) => e.alive && e.x <= getCombatBounds().allyAggroMaxX)
          .sort((a, b) => Math.hypot(a.x - target.x, a.y - target.y) - Math.hypot(b.x - target.x, b.y - target.y))
          .slice(0, isAstral ? 6 : 4);
        addVfx('timeless', target.x, target.y - 8, target.x, target.y - 8, '#80f5ff', 0.56);
        A.playSfx('thunder', 0.34, 150, 1.12);
        addFloat(target.x, target.y - 64, isTimeLord ? '⏳ 时停风暴!' : '⚡ 奥术风暴!', '#86f6ff', 14, { kind: 'event' });
        for (const se of stormTargets) {
          se.slowTimer = Math.max(se.slowTimer || 0, 2.8);
          if (isTimeLord) se.stunTimer = Math.max(se.stunTimer || 0, se.isBoss ? 0.55 : 1.6);
          addVfx('superconduct', target.x, target.y - 26, se.x, se.y - 26, '#8ceeff', 0.30);
          dealDamageToEnemy(u, se, u.atk * (isAstral ? 1.15 : 0.95), true, false, true);
        }
      }
    }
    // 9. Prism Valkyrie Pegasus Lance branch: 4-target Holy Lightning Chain every 3 hits!
    if (u.branch && u.branch.id === 'pegasus_lance' && u.atkCount % 3 === 0) {
      const pTargets = S.enemies
        .filter((e) => e.alive && e.id !== target.id && Math.hypot(e.x - target.x, e.y - target.y) < 195)
        .slice(0, 4);
      if (pTargets.length > 0) A.playSfx('thunder', 0.32, 140, 1.15);
      for (const pe of pTargets) {
        pe.slowTimer = Math.max(pe.slowTimer || 0, 2.2);
        addVfx('lightning', target.x, target.y - 30, pe.x, pe.y - 28, '#ffe678', 0.28);
        dealDamageToEnemy(u, pe, dmg * 0.52, true, false, true);
      }
    }
    // 10. Chaos Trickster Jester: Every 2nd attack triggers Random Trick Box (Explosive / Gold / Frost — deduplicated per atkCount)
    if (uBaseCls && uBaseCls.chaosTrick && u.atkCount % 2 === 0 && u._lastTrickAtk !== u.atkCount) {
      u._lastTrickAtk = u.atkCount;
      const isFool = u.branch && u.branch.id === 'golden_fool';
      const isBomber = u.branch && u.branch.id === 'mad_bomber';
      const roll = Math.random();
      const goldChance = isFool ? 0.45 : 0.30;
      const blastChance = isFool ? 0.35 : 0.45;
      if (roll < goldChance) {
        const gain = isFool ? 8 : 5;
        if ((S.jesterGoldWave || 0) < 28) {
          const actual = Math.min(gain, 28 - (S.jesterGoldWave || 0));
          S.jesterGoldWave = (S.jesterGoldWave || 0) + actual;
          S.gold += actual;
          addVfx('shockwave', target.x, target.y - 14, target.x, target.y - 14, '#ffe278', 0.36);
          addFloat(target.x, target.y - 56, `🪙 礼盒+${actual}G!`, '#ffe278', 14, { kind: 'event' });
        }
      } else if (roll < goldChance + blastChance) {
        const brad = isFool ? 125 : 95;
        addVfx('blast', target.x, target.y - 16, target.x, target.y - 16, '#ff9838', 0.40);
        A.playSfx('explode', 0.30, 110, 1.15);
        addFloat(target.x, target.y - 56, '💥 爆裂礼盒!', '#ffaa48', 14, { kind: 'event' });
        for (const be of S.enemies) {
          if (be.alive && be.id !== target.id && Math.hypot(be.x - target.x, be.y - target.y) <= brad) {
            dealDamageToEnemy(u, be, dmg * 0.60, true, false, true);
          }
        }
      } else {
        const fDur = isBomber ? 1.15 : 0.75;
        addVfx('timeless', target.x, target.y - 10, target.x, target.y - 10, '#80f5ff', 0.42);
        A.playSfx('ice_freeze', 0.28, 150, 1.15);
        addFloat(target.x, target.y - 56, '❄️ 冰冻礼盒!', '#8ceeff', 14, { kind: 'event' });
        for (const fe of S.enemies) {
          if (fe.alive && Math.hypot(fe.x - target.x, fe.y - target.y) <= 95) {
            fe.stunTimer = Math.max(fe.stunTimer || 0, fe.isBoss ? 0.30 : fDur);
            fe.slowTimer = Math.max(fe.slowTimer || 0, 1.8);
          }
        }
      }
    }
    // 11. Legendary Venom Hunter: Infinite-Stacking Poison DoT!
    if (uBaseCls && uBaseCls.applyPoison && target.alive) {
      target.poisonStacks = (target.poisonStacks || 0) + 1;
      target.poisonTimer = 5.0;
      target.poisonOwner = u;
      if (target.poisonStacks === 1 || target.poisonStacks % 5 === 0) {
        addFloat(target.x, target.y - 54, `☠️剧毒×${target.poisonStacks}`, '#62f578', 13, { kind: 'event' });
      }
    }
    // 12. Legendary Spartan Warlord: Armor-Shredding War Javelin every 3rd (or 2nd) strike!
    if (uBaseCls && uBaseCls.spartanJavelin) {
      const javStep = (u.branch && u.branch.id === 'war_javelin') ? 2 : 3;
      if (u.atkCount % javStep === 0) {
        const jTargets = S.enemies
          .filter((e) => e.alive && e.id !== target.id && e.x >= target.x - 12 && Math.hypot(e.x - target.x, e.y - target.y) < 195)
          .slice(0, 3);
        addVfx('thrust', u.x + 24, u.y - 32, target.x + 120, target.y - 30, '#ffd86b', 0.28);
        A.playSfx('spear', 0.30, 120, 1.12);
        if (target.alive) target.armorShredTimer = Math.max(target.armorShredTimer || 0, 4.0);
        for (const je of jTargets) {
          je.armorShredTimer = Math.max(je.armorShredTimer || 0, 4.0);
          dealDamageToEnemy(u, je, dmg * 0.85, true, false, true);
        }
      }
    }
    // 13. Legendary Pyromancer: Inferno Meteor Blast / Ember Summoner Golem!
    if (uBaseCls && uBaseCls.pyroBlast) {
      const isInferno = u.branch && u.branch.id === 'inferno_lord';
      const isSummoner = u.branch && u.branch.id === 'ember_summoner';
      const step = isInferno ? 3 : 4;
      if (u.atkCount % step === 0) {
        if (isSummoner) {
          spawnEmberGolem(u);
        } else {
          const brad = isInferno ? 150 : 125;
          addVfx('meteor', target.x - 95, target.y - 210, target.x, target.y - 12, '#ff7224', 0.52);
          A.playSfx('explode', 0.36, 95);
          addFloat(target.x, target.y - 64, '🌋 熔岩陨爆!', '#ff9038', 14, { kind: 'event' });
          for (const pe of S.enemies) {
            if (pe.alive && Math.hypot(pe.x - target.x, pe.y - target.y) <= brad) {
              dealDamageToEnemy(u, pe, u.atk * (isInferno ? 1.48 : 1.25), true, false, true);
            }
          }
        }
      }
    }
    // 14. Legendary Centaur Chieftain: Wild Stampede sweeping 4 enemies + knockback!
    if (uBaseCls && uBaseCls.wildStampede) {
      if (u.branch && u.branch.id === 'war_chieftain' && target.alive) {
        target.armorShredTimer = Math.max(target.armorShredTimer || 0, 4.0);
      }
      const stStep = (u.branch && u.branch.id === 'wild_stampede') ? 3 : 4;
      if (u.atkCount % stStep === 0) {
        const isWild = u.branch && u.branch.id === 'wild_stampede';
        const stampTargets = S.enemies
          .filter((e) => e.alive && Math.hypot(e.x - target.x, e.y - target.y) <= 185)
          .slice(0, 4);
        addVfx('charge_wave', u.x, u.y - 20, target.x + 90, target.y - 20, '#ffbe48', 0.42);
        A.playSfx('skill_cleave', 0.34, 120, 0.92);
        triggerShake(4.5, 0.18);
        addFloat(u.x, u.y - 62, '🐎 野马奔腾!', '#ffd068', 15, { kind: 'event' });
        for (const ce of stampTargets) {
          if (!ce.isBoss) {
            ce.x = Math.min(getCombatBounds().enemyMeleeMaxX, ce.x + 36);
            if (isWild) ce.stunTimer = Math.max(ce.stunTimer || 0, 0.90);
          }
          dealDamageToEnemy(u, ce, u.atk * 1.60, true, false, false);
        }
      }
    }
    // 15. Legendary Crimson Shadow Ninja: Steel Shuriken throw every 3rd (or 2nd 3-fan) strike!
    if (uBaseCls && uBaseCls.ninjaShuriken) {
      const isStorm = u.branch && u.branch.id === 'shuriken_storm';
      const shStep = isStorm ? 2 : 3;
      if (u.atkCount % shStep === 0) {
        const cnt = isStorm ? 3 : 1;
        const shTargets = S.enemies
          .filter((e) => e.alive && e.x <= getCombatBounds().allyAggroMaxX)
          .sort((a, b) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(b.x - u.x, b.y - u.y))
          .slice(0, cnt);
        A.playSfx('dagger', 0.28, 110, 1.32);
        for (const st of shTargets) {
          S.projectiles.push({
            fromAlly: true, attacker: u, target: st,
            x: u.x + 16, y: u.y - 36,
            lastTx: st.x, lastTy: st.y - 34,
            speed: 680, type: 'shuriken', tag: 'sniper',
            dmg: u.atk * (isStorm ? 0.85 : 1.10), isCrit: true,
            age: 0, seed: Math.random() * 6.28,
          });
        }
      }
    }

    // Distinct Pierce (armor-ignoring rear lance + armor shred)
    const pierce = u.imprints.find((i) => i.id === 'pierce');
    const pierceCount = (pierce ? Math.min(3, Math.ceil(pierce.lv * 0.6)) : 0)
      + (u.branch && (u.branch.id === 'halberd' || u.branch.id === 'phantom_marshal') ? 2 : 0)
      + (u.branch && u.branch.id === 'eternal_halberd' ? 4 : 0);
    if (pierceCount > 0) {
      S.waveImprintHits++;
      const pDmg = dmg * (0.30 + (pierce ? pierce.lv * 0.06 : 0.08)) * impMult;
      const rearTargets = S.enemies
        .filter((e) => e.alive && e.id !== target.id && e.x >= target.x - 24 && Math.hypot(e.x - target.x, e.y - target.y) < 165 * infernoRadMult)
        .slice(0, pierceCount);
      if (rearTargets.length > 0) applyInfernoBurn(u, target);
      for (const pe of rearTargets) {
        pe.armorShredTimer = Math.max(pe.armorShredTimer || 0, 3.0);
        applyInfernoBurn(u, pe);
        addVfx('lightning', target.x, target.y - 24, pe.x, pe.y - 24, '#ffd87a', 0.18);
        dealDamageToEnemy(u, pe, pDmg, true, false, true);
      }
    }

    // Distinct Transfer / Chain Lightning + Rare Chain Arc Imprint + Thunder Lord Branch!
    const transfer = u.imprints.find((i) => i.id === 'transfer');
    const chainArc = u.imprints.find((i) => i.id === 'chain_arc');
    const arcActive = !!(chainArc && u.atkCount % 2 === 0);
    const thunderActive = !!(u.branch && u.branch.id === 'thunder_lord' && u.atkCount % 2 === 0);
    const chainCount = (transfer ? Math.min(3, Math.ceil(transfer.lv * 0.6)) : 0)
      + (u.branch && u.branch.id === 'chain' ? 2 : 0)
      + (arcActive ? (2 + Math.floor(chainArc.lv / 2)) : 0)
      + (thunderActive ? 3 : 0);
    if (chainCount > 0) {
      S.waveImprintHits++;
      const multBase = arcActive ? (0.40 + chainArc.lv * 0.10) : (0.28 + (transfer ? transfer.lv * 0.06 : 0.10));
      const tDmg = dmg * multBase * impMult;
      const nearby = S.enemies
        .filter((e) => e.alive && e.id !== target.id && Math.hypot(e.x - target.x, e.y - target.y) < 175)
        .slice(0, Math.min(5, chainCount));
      if (nearby.length > 0) A.playSfx('thunder', 0.34, 140);
      for (const ne of nearby) {
        if (getSetLv('arcane') >= 2) ne.shockTimer = Math.max(ne.shockTimer || 0, 4.0);
        const isSuperconduct = (ne.slowTimer > 0 || target.slowTimer > 0);
        addVfx(isSuperconduct ? 'superconduct' : 'lightning', target.x, target.y - 28, ne.x, ne.y - 28, isSuperconduct ? '#b5f3ff' : '#6ce5ff', isSuperconduct ? 0.34 : 0.24);
        if (isSuperconduct) {
          ne.stunTimer = Math.max(ne.stunTimer || 0, 0.35);
          dealDamageToEnemy(u, ne, tDmg * 1.35, true, false, true);
          addFloat(ne.x, ne.y - 52, '⚡超导!', '#7ef0ff', 14, { kind: 'event' });
          noteArcaneProc(u, ne);
        } else {
          dealDamageToEnemy(u, ne, tDmg, true, false, true);
        }
      }
    }

    // Legendary Imprint: Meteor (every 4 hits, or 3 hits for Sun Sovereign!)
    const meteor = u.imprints.find((i) => i.id === 'meteor');
    const meteorStep = (u.branch && u.branch.id === 'sun_sovereign') ? 3 : 4;
    if (meteor && u.atkCount % meteorStep === 0) {
      S.waveImprintHits++;
      const mDmg = u.atk * (1.35 + meteor.lv * 0.25) * impMult;
      addVfx('meteor', target.x - 110, target.y - 230, target.x, target.y - 12, '#ff8e3c', 0.56);
      triggerShake(7, 0.26);
      A.playSfx('explode', 0.42, 80);
      addFloat(target.x, target.y - 70, '陨石天降!', '#ff9f43', 15, { kind: 'event' });
      for (const me of S.enemies) {
        if (me.alive && Math.hypot(me.x - target.x, me.y - target.y) <= 130 * infernoRadMult) {
          applyInfernoBurn(u, me);
          dealDamageToEnemy(u, me, mDmg, true, false, true);
        }
      }
      noteInfernoBlast(u, target);
    }

    // Legendary Imprint: Earthquake (every 4 hits!)
    const quake = u.imprints.find((i) => i.id === 'earthquake');
    if (quake && u.atkCount % 4 === 0) {
      S.waveImprintHits++;
      const qDmg = u.atk * (0.95 + quake.lv * 0.20) * impMult;
      const qStun = 0.65 + quake.lv * 0.12;
      addVfx('earthquake', u.x + 24, u.y, u.x + 24, u.y, '#d58cff', 0.52);
      triggerShake(8, 0.28);
      A.playSfx('boom', 0.40, 80);
      addFloat(u.x, u.y - 68, '全屏震地!', '#e2a8ff', 15, { kind: 'event' });
      for (const qe of S.enemies) {
        if (qe.alive && Math.hypot(qe.x - u.x, qe.y - u.y) <= 190 * infernoRadMult) {
          qe.stunTimer = Math.max(qe.stunTimer || 0, qe.isBoss ? qStun * 0.45 : qStun);
          applyInfernoBurn(u, qe);
          dealDamageToEnemy(u, qe, qDmg, true, false, true);
        }
      }
      noteInfernoBlast(u, u);
    }

    // Prism Imprint: Timeless Freeze Dome (every 5 hits!)
    const timeless = u.imprints.find((i) => i.id === 'timeless');
    if (timeless && u.atkCount % 5 === 0) {
      S.waveImprintHits++;
      const freezeDur = 1.1 + timeless.lv * 0.2;
      addVfx('timeless', u.x + 20, u.y - 12, u.x + 20, u.y - 12, '#80f5ff', 0.65);
      A.playSfx('ice_freeze', 0.50, 120);
      addFloat(u.x, u.y - 72, '时停领域!', '#80f5ff', 15, { kind: 'event' });
      for (const te of S.enemies) {
        if (te.alive && Math.hypot(te.x - u.x, te.y - u.y) <= 210) {
          if (te.isBoss) te.slowTimer = Math.max(te.slowTimer || 0, 3.0);
          else te.stunTimer = Math.max(te.stunTimer || 0, freezeDur);
          if (getSetLv('arcane') >= 2) te.shockTimer = Math.max(te.shockTimer || 0, 4.0);
        }
      }
      noteArcaneProc(u, u);
    }
  }

  const BASE_BREACH_X = 14;

  // Slotbound-faithful left-edge breach: real penalty (streak reset + HP loss), capped per wave so Judgment gives comeback room!
  function handleEnemyBreach(e) {
    e.alive = false;
    e.breached = true;
    S.waveBreachCount = (S.waveBreachCount || 0) + 1;
    const wCfg = getCurrentWaveCfg();
    const isBossWave = !!(wCfg && wCfg.isBoss);
    const isJudgmentWave = !!(wCfg && wCfg.isJudgment);
    // Real penalty without instant full-HP wipe on Judgment: normal/judgment cap -2♥ per wave, Boss cap -3♥!
    let waveLifeCap = isBossWave ? 3 : 2;
    if (!isBossWave && hasCore('vampiric_chalice')) waveLifeCap = 1;
    let dmgLives = (S.waveLivesLost || 0) < waveLifeCap ? (isBossWave && e.isBoss ? Math.min(waveLifeCap - (S.waveLivesLost || 0), 3) : 1) : 0;
    if (isJudgmentWave && (S.waveLivesLost || 0) === 0 && !hasCore('vampiric_chalice')) {
      dmgLives = Math.min(2, S.lives);
    }

    if ((S.winStreak || 0) > 0) {
      const lostStreak = S.winStreak;
      S.winStreak = 0;
      if (lostStreak >= 2) {
        addFloat(360, 315, `💔 ${lostStreak}连胜中断! 军势归零`, '#ff7474', 16, { kind: 'event', screenSpace: true });
      }
    }

    S.lives = Math.max(0, S.lives - dmgLives);
    S.waveLivesLost = (S.waveLivesLost || 0) + dmgLives;
    UI.breachFlashT = 0.56;
    triggerShake(isBossWave || S.lives <= 0 ? 11 : 6, 0.28);
    A.playSfx('gate_hit', dmgLives > 0 ? 0.58 : 0.28, 40, 0.96);
    addVfx('shockwave', 18, e.y - 16, 18, e.y - 16, '#ff4242', 0.48);

    const floatY = Math.max(330, Math.min(610, e.y - 44));
    if (isBossWave && dmgLives > 0) {
      addFloat(92, floatY, `BOSS 破门 -${dmgLives} ♥!`, '#ff5858', 18, { kind: 'event', screenSpace: true });
    } else if (isJudgmentWave && dmgLives > 0) {
      addFloat(92, floatY, `审判重罚 -${dmgLives} ♥!`, '#ff5858', 18, { kind: 'event', screenSpace: true });
    } else if (dmgLives > 0) {
      addFloat(74, floatY, `-${dmgLives} 生命 ♥`, '#ff5e5e', 18, { kind: 'event', screenSpace: true });
    } else {
      addFloat(78, floatY, hasCore('vampiric_chalice') ? '圣杯抵挡!' : '本波扣血封顶!', '#ff9ee0', 14, { kind: 'event', screenSpace: true });
    }

    if (S.lives <= 0) {
      S.allies = S.allies.filter((u) => !u.isSummon);
      S.phase = 'defeat';
      A.playSfx('defeat_horn', 0.65);
      openSummaryModal(false);
      return true;
    }
    return false;
  }

  function updateCombat(dt) {
    S.battleTime += dt;
    S.waveDps = S.battleTime > 0.2 ? Math.round(S.waveDamage / S.battleTime) : 0;
    if ((S.arcaneProcCd || 0) > 0) S.arcaneProcCd = Math.max(0, S.arcaneProcCd - dt);

    // Grand Set: Holy (6) — every 4.5s refresh 18% maxHp shield on all living allies!
    if (getSetLv('holy') >= 6) {
      S.holyRefreshTimer = (S.holyRefreshTimer || 0) + dt;
      if (S.holyRefreshTimer >= 4.5) {
        S.holyRefreshTimer -= 4.5;
        const healM = getOvertimeHealMult();
        for (const al of S.allies) {
          if (!al.alive) continue;
          const addS = Math.max(6, Math.round(al.maxHp * 0.18 * healM));
          const capS = Math.round(al.maxHp * 0.42);
          al.shield = Math.min(capS, (al.shield || 0) + addS);
          al.maxShield = Math.max(al.maxShield || 0, al.shield);
          addVfx('heal_field', al.x, al.y + 2, 72, 72, '#ffe074', 0.42);
        }
        A.playSfx('heal_chime', 0.30, 300, 1.12);
        addFloat(360, 390, '🛡️ 不朽神阵 · 全队圣盾刷新!', '#ffe074', 15, { kind: 'event', screenSpace: true });
      }
    }

    // Grand Set: Arcane (6) — every 3.6s unleash full-screen Timeless Sky Thunder!
    if (getSetLv('arcane') >= 6) {
      S.arcaneSkyTimer = (S.arcaneSkyTimer || 0) + dt;
      if (S.arcaneSkyTimer >= 3.6) {
        S.arcaneSkyTimer -= 3.6;
        const livingEn = S.enemies.filter((e) => e.alive);
        const livingAl = S.allies.filter((a) => a.alive);
        if (livingEn.length > 0 && livingAl.length > 0) {
          const avgAtk = livingAl.reduce((s, a) => s + a.atk, 0) / livingAl.length;
          const owner = livingAl[0];
          const skyTargets = livingEn.slice(0, 6);
          const skyDmg = Math.max(28, Math.round(avgAtk * 1.40 * getSetPowerMult('arcane')));
          A.playSfx('ice_freeze', 0.46, 120, 1.06);
          A.playSfx('thunder', 0.42, 120, 1.15);
          addFloat(360, 380, '❄️⚡ 绝对零度 · 时停天雷!', '#66e3ff', 17, { kind: 'event', screenSpace: true });
          for (const te of skyTargets) {
            addVfx('timeless', te.x, te.y - 12, te.x, te.y - 12, '#80f5ff', 0.50);
            addVfx('superconduct', te.x, te.y - 180, te.x, te.y - 24, '#b5f3ff', 0.38);
            if (te.isBoss) te.slowTimer = Math.max(te.slowTimer || 0, 2.2);
            else te.stunTimer = Math.max(te.stunTimer || 0, 0.90);
            te.shockTimer = Math.max(te.shockTimer || 0, 4.0);
            dealDamageToEnemy(owner, te, skyDmg, true, false, true);
          }
        }
      }
    }

    // Shop Item: Holy Fruit periodic team heal every 4.0s!
    const fruitCnt = countItem('holy_fruit');
    if (fruitCnt > 0) {
      S.holyFruitTimer = (S.holyFruitTimer || 0) + dt;
      if (S.holyFruitTimer >= 4.0) {
        S.holyFruitTimer -= 4.0;
        const forgeBoost = 1 + 0.20 * countItem('forge_hammer');
        const healPct = 0.08 * fruitCnt * forgeBoost * getOvertimeHealMult();
        for (const al of S.allies) {
          if (al.alive && al.hp < al.maxHp) {
            const h = Math.max(1, Math.round(al.maxHp * healPct));
            al.hp = Math.min(al.maxHp, al.hp + h);
            al.healingDone = (al.healingDone || 0) + h;
            addVfx('heal_pillar', al.x, al.y - 10, al.x, al.y - 52, '#7be88e', 0.45);
            triggerHolyNova(al, 1, false);
          }
        }
        A.playSfx('heal_chime', 0.30, 350);
      }
    }

    // Update Allies (Warcraft TD zero-slide locomotion + locked-foot attacks + melee standoff)
    for (const u of S.allies) {
      if (!u.alive) continue;
      // Temporary Gambler (6) Prism Phantom lifetime check
      if (u.lifeTimer > 0) {
        u.lifeTimer -= dt;
        if (u.lifeTimer <= 0) {
          u.alive = false;
          addVfx('summon', u.x, u.y, u.x, u.y, '#ffe278', 0.45);
          continue;
        }
      }
      if (u.hitFlash > 0) u.hitFlash = Math.max(0, u.hitFlash - dt);
      if (u.squashT > 0) u.squashT = Math.max(0, u.squashT - dt);
      if (u.skirmishTimer > 0) u.skirmishTimer = Math.max(0, u.skirmishTimer - dt);
      if (u.bloodHasteTimer > 0) u.bloodHasteTimer = Math.max(0, u.bloodHasteTimer - dt);
      if (u._holyNovaCd > 0) u._holyNovaCd = Math.max(0, u._holyNovaCd - dt);
      if (u._crimsonChainCd > 0) u._crimsonChainCd = Math.max(0, u._crimsonChainCd - dt);
      if (u.bannerTimer > 0) u.bannerTimer = Math.max(0, u.bannerTimer - dt);
      if (u.wrathTimer > 0) u.wrathTimer = Math.max(0, u.wrathTimer - dt);
      if (u.blinkInvulnTimer > 0) u.blinkInvulnTimer = Math.max(0, u.blinkInvulnTimer - dt);
      if (u.sanctuaryDrTimer > 0) u.sanctuaryDrTimer = Math.max(0, u.sanctuaryDrTimer - dt);
      if ((u.spawnPopT || 0) > 0) u.spawnPopT = Math.max(0, u.spawnPopT - dt);
      if ((u.squashT || 0) > 0) u.squashT = Math.max(0, u.squashT - dt);
      if (u.knockX) u.knockX *= Math.pow(0.001, dt);
      // Polymath Formation regeneration (1.2% HP/s) + Dragon Scale branch regeneration (2.2% HP/s)
      if (S.activeSynergies && S.activeSynergies.polymath && u.hp < u.maxHp) {
        const reg = u.maxHp * 0.012 * dt;
        u.hp = Math.min(u.maxHp, u.hp + reg);
        u.healingDone = (u.healingDone || 0) + reg;
      }
      if (u.branch && u.branch.id === 'dragon_scale' && u.hp < u.maxHp) {
        const dreg = u.maxHp * 0.022 * dt * getOvertimeHealMult();
        u.hp = Math.min(u.maxHp, u.hp + dreg);
        u.healingDone = (u.healingDone || 0) + dreg;
      }

      if (u.pendingAttack) {
        u.pendingAttack.delay -= dt;
        if (u.pendingAttack.delay <= 0) resolveAllyPendingAttack(u);
      }

      if (u.attackAnimTimer > 0) {
        u.attackAnimTimer -= dt;
        const aSheet = IMG[`${u.sprite}_${u.anim}`] || IMG[`${u.sprite}_attack`];
        const aCols = aSheet ? Math.max(1, Math.round(aSheet.naturalWidth / 256)) : (u.anim === 'skill' ? 16 : 8);
        const atkDur = u.anim === 'skill' ? 0.68 : 0.44;
        const atkRate = aCols / atkDur;
        u.animT += dt * atkRate;
        if (u.attackAnimTimer <= 0) {
          u.anim = 'idle';
          u.animT = 0;
        }
      }

      // Legendary Seraph Flame Guardian Sacred Burn Aura (every 1.0s scorches enemies within 128px!)
      const clsBurn = D.ALLY_CLASSES[u.classId];
      if (clsBurn && clsBurn.burnAuraRadius) {
        u.burnAuraTimer = (u.burnAuraTimer || 0) - dt;
        if (u.burnAuraTimer <= 0) {
          u.burnAuraTimer = 1.0;
          const isSolarImm = u.branch && u.branch.id === 'solar_immortal';
          const bDmg = u.atk * (isSolarImm ? 0.65 : 0.35);
          let burnedAny = false;
          for (const be of S.enemies) {
            if (be.alive && Math.hypot(be.x - u.x, be.y - u.y) <= clsBurn.burnAuraRadius) {
              dealDamageToEnemy(u, be, bDmg, true, false, true);
              burnedAny = true;
            }
          }
          if (burnedAny) addVfx('heal_field', u.x, u.y + 2, clsBurn.burnAuraRadius, clsBurn.burnAuraRadius, '#ff9838', 0.42);
        }
      }

      // Archpriest Innate Sanctuary Healing Field (1★ ready! 270px range: heals 2~3 allies + 10% shield + optional DR!)
      const clsHealMeta = D.ALLY_CLASSES[u.classId];
      if (clsHealMeta && clsHealMeta.sanctuaryHeal) {
        u.healTimer += dt;
        if (u.healTimer >= 2.7) {
          const healRad = clsHealMeta.healRadius || 270;
          const isSeraph = !!(u.branch && u.branch.id === 'seraph_sanctuary');
          const maxTargets = isSeraph ? 3 : 2;
          const inRangeWounded = S.allies
            .filter((a) => a.alive && a.hp < a.maxHp && Math.hypot(a.x - u.x, a.y - u.y) <= healRad)
            .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)
            .slice(0, maxTargets);
          if (inRangeWounded.length > 0) {
            u.healTimer = 0;
            const healM = getOvertimeHealMult();
            const healAmt = Math.round(u.atk * (isSeraph ? 1.55 : 1.20) * healM);
            const anchor = inRangeWounded[0];
            addVfx('heal_field', anchor.x, anchor.y + 2, isSeraph ? 128 : 104, isSeraph ? 128 : 104, '#ffe47a', 0.72);
            for (const al of inRangeWounded) {
              al.hp = Math.min(al.maxHp, al.hp + healAmt);
              const shAdd = Math.max(5, Math.round(al.maxHp * 0.10 * healM));
              const shCap = Math.round(al.maxHp * 0.25);
              al.shield = Math.min(shCap, (al.shield || 0) + shAdd);
              al.maxShield = Math.max(al.maxShield || 0, al.shield);
              if (isSeraph) al.sanctuaryDrTimer = Math.max(al.sanctuaryDrTimer || 0, 2.5);
              u.healingDone = (u.healingDone || 0) + healAmt + shAdd;
              addVfx('heal_pillar', al.x, al.y - 12, al.x, al.y - 54, '#ffe47a', 0.55);
              addFloat(al.x, al.y - 52, `+${healAmt}`, '#ffe888', 17);
              triggerHolyNova(al, 1, false);
            }
            A.playSfx('heal_chime', 0.34, 280);
          } else {
            u.healTimer = 2.0;
          }
        }
      }

      // Priest branch Tactical Healing Field (range-bound 285px: heals up to 2 lowest-HP allies + holy shield!)
      if (u.branch && u.branch.id === 'priest') {
        u.healTimer += dt;
        if (u.healTimer >= 2.8) {
          const healRad = 285;
          const inRangeWounded = S.allies
            .filter((a) => a.alive && a.hp < a.maxHp && Math.hypot(a.x - u.x, a.y - u.y) <= healRad)
            .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)
            .slice(0, 2);
          if (inRangeWounded.length > 0) {
            u.healTimer = 0;
            const healM = getOvertimeHealMult();
            const healAmt = Math.round(u.atk * 1.25 * healM);
            const anchor = inRangeWounded[0];
            addVfx('heal_field', anchor.x, anchor.y + 2, 95, 95, '#7be88e', 0.72);
            if (SKILL_UNIT_KEYS.has(u.sprite)) {
              u.anim = 'skill';
              u.animT = 0;
              u.attackAnimTimer = 0.65;
            }
            for (const al of inRangeWounded) {
              al.hp = Math.min(al.maxHp, al.hp + healAmt);
              const shAdd = Math.max(4, Math.round(al.maxHp * 0.08 * healM));
              const shCap = Math.round(al.maxHp * 0.22);
              al.shield = Math.min(shCap, (al.shield || 0) + shAdd);
              al.maxShield = Math.max(al.maxShield || 0, al.shield);
              u.healingDone = (u.healingDone || 0) + healAmt + shAdd;
              addVfx('heal_pillar', al.x, al.y - 12, al.x, al.y - 54, '#7be88e', 0.55);
              addFloat(al.x, al.y - 52, `+${healAmt}`, '#7be88e', 17);
              triggerHolyNova(al, 1, false);
            }
            A.playSfx('heal_chime', 0.34, 300);
          } else {
            // Retry shortly once Priest walks closer to frontline
            u.healTimer = 2.1;
          }
        }
      }

      // Assassin / Fusion Reaper / Prism Shadow Sovereign Opening Shadow Blink & Clone Spawner!
      const clsSelf = D.ALLY_CLASSES[u.classId];
      if (clsSelf && clsSelf.shadowClone && !u.isSummon) {
        u.cloneTimer = (u.cloneTimer !== undefined ? u.cloneTimer : 0.7) - dt;
        if (u.cloneTimer <= 0) {
          spawnShadowClone(u);
          u.cloneTimer = 3.2;
        }
      }
      if (clsSelf && clsSelf.shadowBlink && !u.blinkDone && S.battleTime >= 0.25) {
        const cbB = getCombatBounds();
        const hasAnyEnemyRanged = S.enemies.some((e) => e.alive && isEnemyBacklineRanged(e));
        const visEnemies = S.enemies.filter((e) => e.alive && e.x <= cbB.allyAggroMaxX && (e.stealthTimer || 0) <= 0);
        const backCands = visEnemies.filter((e) => isEnemyBacklineRanged(e));
        // If enemy backline ranged units exist in this wave, hold Shadow Blink until one enters the arena
        // rather than wasting it prematurely on a frontline melee enemy!
        let blinkTarget = null;
        if (backCands.length > 0) {
          blinkTarget = backCands.sort((a, b) => (b.healer ? 1 : 0) - (a.healer ? 1 : 0) || b.x - a.x)[0];
        } else if (!hasAnyEnemyRanged && S.battleTime >= 0.35 && visEnemies.length > 0) {
          blinkTarget = visEnemies.sort((a, b) => b.x - a.x)[0];
        }
        const minBlinkDist = backCands.length > 0 ? 72 : 120;
        if (blinkTarget && Math.hypot(blinkTarget.x - u.x, blinkTarget.y - u.y) > minBlinkDist) {
          const oldX = u.x, oldY = u.y;
          u.x = Math.max(85, Math.min(cbB.allyMaxX, blinkTarget.x + 42));
          u.y = Math.max(395, Math.min(620, blinkTarget.y + ((u.id % 2 === 0) ? -10 : 10)));
          u.blinkDone = true;
          u.blinkInvulnTimer = 0.55;
          u.pendingAttack = null;
          u.attackAnimTimer = 0;
          u.inRange = false;
          u.atkCd = Math.min(u.atkCd, 0.12);
          u.combatTarget = blinkTarget;
          u.flipX = blinkTarget.x < u.x;
          addVfx('shadow_blink', oldX, oldY - 26, u.x, u.y - 26, '#c482ff', 0.44);
          A.playSfx('dagger', 0.32, 120, 1.25);
          addFloat(u.x, u.y - 62, '影步切后!', '#d896ff', 14, { kind: 'event' });
        }
      }

      const { target, dist } = pickCombatTarget(u, S.enemies);
      if (!target) {
        if (u.attackAnimTimer <= 0) {
          u.anim = 'idle';
          u.animT += dt * 9;
        }
        continue;
      }

      const cls = D.ALLY_CLASSES[u.classId];
      const isMelee = cls.role === 'melee';
      const canTurnBack = !!cls.canTurnBack;
      const allowTurnBack = canTurnBack || (target.x < u.x - 16);
      const effRange = isMelee
        ? Math.max(u.range, target.isBoss ? 102 : 76)
        : u.range;
      // Hysteresis prevents rapid idle <-> run jitter at range edge
      const engageDist = u.inRange ? effRange + 12 : effRange;
      const inMeleeZone = isMelee && Math.abs(target.x - u.x) <= engageDist && Math.abs(target.y - u.y) <= 44;

      // Never slide while swinging/casting (feet planted!); cancel if target moved out of reach
      if (u.attackAnimTimer > 0) {
        if (dist > effRange + 28 || (!allowTurnBack && target.x < u.x - 24)) {
          u.attackAnimTimer = 0;
          u.pendingAttack = null;
        } else {
          if (cls.backlineHunter && u.pendingAttack && u.pendingAttack.target !== target && isEnemyBacklineRanged(target) && !isEnemyBacklineRanged(u.pendingAttack.target)) {
            u.pendingAttack.target = target;
          }
          u.atkCd = Math.max(0, u.atkCd - dt);
          continue;
        }
      }

      if (dist > engageDist && !inMeleeZone) {
        u.inRange = false;
        const dest = isMelee ? computeMeleeStandoffSlot(u, target, false, effRange) : { x: target.x, y: target.y };
        // Standard line units advance forward, and pivot back automatically when peeling for backline/breachers!
        const clampedDestX = allowTurnBack ? dest.x : Math.max(u.x, dest.x);
        const windM = (S.biomeMod && S.biomeMod.id === 'wind') ? 1.15 : 1;
        const bannerM = u.bannerTimer > 0 ? 1.20 : 1;
        const chargeM = u.chargeReady ? 1.28 : 1;
        const moveSpd = (cls.moveSpd || (isMelee ? 78 : 58)) * (u.skirmishTimer > 0 ? 1.30 : 1) * windM * bannerM * chargeM;
        const { vx, vy } = computeGroundedStep(u, clampedDestX, dest.y, moveSpd * dt, false);
        const prevX = u.x;
        const prevY = u.y;
        const stepVx = allowTurnBack ? vx : Math.max(0, vx);
        if (stepVx !== 0 || vy !== 0) {
          u.x = Math.min(getCombatBounds().allyMaxX, Math.max(45, u.x + stepVx));
          u.y = Math.max(395, Math.min(622, u.y + vy));
        }
        u.flipX = allowTurnBack ? (stepVx < -0.2 ? true : (stepVx > 0.2 ? false : (target.x < u.x))) : false;
        const moved = Math.hypot(u.x - prevX, u.y - prevY);
        if (moved >= 0.08) {
          u.anim = 'run';
          advanceLocomotionAnim(u, moved);
        } else {
          u.anim = 'idle';
          u.animT += dt * 9;
        }
      } else {
        u.inRange = true;
        u.flipX = allowTurnBack ? (target.x < u.x) : false;
        u.anim = 'idle';
        u.animT += dt * 9;
        u.atkCd -= dt;
        if (u.atkCd <= 0) {
          allyAttack(u, target);
          const relImp = u.imprints.find((i) => i.id === 'relentless');
          const perStack = relImp ? (0.03 + Math.floor(relImp.lv / 2) * 0.015) : 0.04;
          const bannerSpd = u.bannerTimer > 0 ? (1 + 0.22 * Math.min(2, countItem('war_banner'))) : 1;
          const rageSpd = (cls && cls.bloodRage && u.maxHp > 0) ? (1 + Math.min(0.80, Math.max(0, 1 - u.hp / u.maxHp)) * 0.80) : 1;
          // Archpriest Holy Haste Aura (+12% ATK SPD within 185px, or +22% within 230px for War Cantor!)
          let priestAuraSpd = 1;
          for (const paAlly of S.allies) {
            if (!paAlly.alive) continue;
            const paCls = D.ALLY_CLASSES[paAlly.classId];
            if (!paCls || !paCls.auraRadius) continue;
            const isCantor = !!(paAlly.branch && paAlly.branch.id === 'war_cantor');
            const aRad = isCantor ? 230 : paCls.auraRadius;
            if (Math.hypot(paAlly.x - u.x, paAlly.y - u.y) <= aRad) {
              priestAuraSpd = Math.max(priestAuraSpd, isCantor ? 1.22 : 1.12);
            }
          }
          // Centaur War Chieftain Melee Haste Aura (+16% ATK SPD for nearby melee allies within 190px!)
          if (isMelee) {
            for (const caAlly of S.allies) {
              if (caAlly.alive && caAlly.branch && caAlly.branch.id === 'war_chieftain' && Math.hypot(caAlly.x - u.x, caAlly.y - u.y) <= 190) {
                priestAuraSpd = Math.max(priestAuraSpd, 1.16);
              }
            }
          }
          const bloodFurySpd = getSetLv('blood') >= 4 ? (1 + (S.bloodFuryStacks || 0) * 0.04) : 1;
          const stackBoost = (1 + u.relentlessStacks * perStack) * (u.wrathTimer > 0 ? 1.40 : 1) * (u.bloodHasteTimer > 0 ? 1.28 : 1) * bloodFurySpd * bannerSpd * rageSpd * priestAuraSpd;
          u.atkCd = 1 / Math.max(0.25, u.spd * stackBoost);
        }
      }
    }

    // Update Enemies (Warcraft TD zero-slide locomotion + locked-foot attacks + melee standoff)
    for (const e of S.enemies) {
      if (!e.alive) continue;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.squashT > 0) e.squashT = Math.max(0, e.squashT - dt);
      if (e.knockX) e.knockX *= Math.pow(0.001, dt);
      if (e.stunTimer > 0) {
        e.stunTimer -= dt;
        e.pendingAttack = null;
        e.attackAnimTimer = 0;
        e.anim = 'idle';
        e.animT += dt * 4;
        continue;
      }
      if (e.slowTimer > 0) e.slowTimer -= dt;
      if (e.shockTimer > 0) e.shockTimer = Math.max(0, e.shockTimer - dt);
      if (e.armorShredTimer > 0) e.armorShredTimer = Math.max(0, e.armorShredTimer - dt);
      if (e.flankTimer > 0) e.flankTimer = Math.max(0, e.flankTimer - dt);
      if (e.stealthTimer > 0) e.stealthTimer = Math.max(0, e.stealthTimer - dt);
      // Grand Set: Inferno (2) Burn DoT Tick (every 0.5s + 35% heal cut on Shamans!)
      if ((e.burnTimer || 0) > 0) {
        e.burnTimer = Math.max(0, e.burnTimer - dt);
        e.burnTick = (e.burnTick || 0) + dt;
        if (e.burnTick >= 0.5) {
          e.burnTick -= 0.5;
          const bDmg = Math.max(4, Math.round((e.burnDps || 12) * 0.5));
          const bOwn = e.burnOwner && e.burnOwner.alive ? e.burnOwner : S.allies.find((a) => a.alive);
          if (bOwn) {
            dealDamageToEnemy(bOwn, e, bDmg, true, false, true);
          } else {
            e.hp -= bDmg;
            if (e.hp <= 0) { e.alive = false; spawnCorpse(e, true); }
          }
          if (!e.alive) continue;
        }
      }
      // Poison DoT Tick (Legendary Venom Hunter infinite-stack poison melting Bosses & heavy armor!)
      if ((e.poisonStacks || 0) > 0 && (e.poisonTimer || 0) > 0) {
        e.poisonTimer -= dt;
        e.poisonTick = (e.poisonTick || 0) + dt;
        if (e.poisonTick >= 0.5) {
          e.poisonTick -= 0.5;
          const own = e.poisonOwner;
          const isSlayer = own && own.branch && own.branch.id === 'boss_slayer';
          const bossM = (isSlayer && e.isBoss) ? 2.0 : 1.0;
          const perStack = ((own ? own.atk : 36) * 0.14 + Math.min(e.maxHp * 0.008, 42)) * bossM;
          const pDmg = Math.max(4, Math.round(e.poisonStacks * perStack));
          if (own) {
            dealDamageToEnemy(own, e, pDmg, true, false, true);
          } else {
            e.hp -= pDmg;
            if (e.hp <= 0) { e.alive = false; spawnCorpse(e, true); }
          }
          if (!e.alive) continue;
        }
        if (e.poisonTimer <= 0) e.poisonStacks = 0;
      }
      if (e.interceptTimer > 0) e.interceptTimer = Math.max(0, e.interceptTimer - dt);
      if (e.interceptCd > 0) e.interceptCd = Math.max(0, e.interceptCd - dt);

      // Boss Telegraphed Furthest-Ally Crimson Beam (Slotbound Beholder counter-positioning!)
      if (e.farSnipeTelegraph) {
        const ft = e.farSnipeTelegraph;
        ft.timer -= dt;
        if (!ft.target || !ft.target.alive) {
          e.farSnipeTelegraph = null;
        } else if (ft.timer <= 0) {
          e.farSnipeTelegraph = null;
          addVfx('snipe_beam', e.x - 18, e.y - 68, ft.target.x, ft.target.y - 32, '#ff3858', 0.44);
          addVfx('blast', ft.target.x, ft.target.y - 24, ft.target.x, ft.target.y - 24, '#ff4868', 0.36);
          A.playSfx('boom', 0.36, 120, 1.18);
          triggerShake(5.5, 0.22);
          damageAlly(ft.target, ft.dmg, { isRangedOrBoss: true, attacker: e });
        }
      }

      // Boss Telegraphed Crimson Ground-Slam AoE!
      if (e.slamTelegraph) {
        e.slamTelegraph.timer -= dt;
        if (e.slamTelegraph.timer <= 0) {
          const st = e.slamTelegraph;
          e.slamTelegraph = null;
          addVfx('shockwave', st.x, st.y - 6, st.x, st.y - 6, '#ff4838', 0.56);
          addVfx('blast', st.x, st.y - 12, st.x, st.y - 12, '#ff5938', 0.42);
          UI.hitstopT = 0.03;
          triggerShake(8, 0.28);
          A.playSfx('boom', 0.45);
          for (const al of S.allies) {
            if (al.alive && Math.hypot(al.x - st.x, al.y - st.y) <= st.r) {
              damageAlly(al, st.dmg, { isAoe: true, isRangedOrBoss: true, attacker: e });
              al.x = Math.max(50, al.x - 18);
            }
          }
          // Abyssal Dreadlord Boss summons ambush raiders on slam impact!
          if (e.abyssSummon) {
            spawnEnemyMinion('goblin_bomber', e.x - 36, e.y - 26);
            spawnEnemyMinion('shadow_stalker', e.x - 36, e.y + 26);
            addFloat(e.x, e.y - 86, '深渊裂隙召唤!', '#ff7850', 14, { kind: 'event' });
          }
        }
      }

      if (e.pendingAttack) {
        e.pendingAttack.delay -= dt;
        if (e.pendingAttack.delay <= 0) {
          const pa = e.pendingAttack;
          e.pendingAttack = null;
          // Shaman 3rd-cast Heal Beam on wounded ally!
          if (pa.useSkill && e.healer) {
            const wounded = S.enemies
              .filter((x) => x.alive && x.hp < x.maxHp * 0.92)
              .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
            if (wounded) {
              const swampBoost = (S.biomeMod && S.biomeMod.id === 'swamp') ? 1.20 : 1.0;
              const burnCut = (wounded.burnTimer || 0) > 0 ? 0.60 : 1.0;
              const baseHeal = wounded.isBoss ? Math.min(wounded.maxHp * 0.04, 380) : (wounded.maxHp * 0.12);
              const healAmt = Math.round(baseHeal * swampBoost * burnCut * getOvertimeHealMult());
              wounded.hp = Math.min(wounded.maxHp, wounded.hp + healAmt);
              addVfx('lightning', e.x - 10, e.y - 26, wounded.x, wounded.y - 26, '#7dff6b', 0.34);
              addVfx('heal_pillar', wounded.x, wounded.y - 10, wounded.x, wounded.y - 52, '#7dff6b', 0.50);
              addFloat(wounded.x, wounded.y - 52, `+${healAmt}`, '#7dff6b', 14, { kind: 'event' });
            }
          }
          // Blight Necromancer summons a Swamp Imp every 3rd cast!
          if (e.summonImp && (e.atkCount || 0) % 3 === 0) {
            spawnEnemyMinion('goblin', e.x - 42, e.y + (Math.random() * 28 - 14));
            addFloat(e.x, e.y - 54, '腐骨召唤!', '#7dff6b', 13, { kind: 'event' });
          }
          let t = pa.target;
          if (!t || !t.alive) t = findNearest(e, S.allies).target;
          if (t && t.alive) {
            if (e.suicider) {
              triggerGoblinSuicide(e);
            } else if (e.proj) {
              const eDir = e.flipX ? 1 : -1;
              const eSc = (e.scale || 1) * UNIT_SIZE_SCALE;
              const ox = e.x + eDir * 26 * eSc;
              const oy = e.y - 56 * eSc;
              const pType = e.proj === 'eye_beam' ? 'eye_beam' : (e.proj === 'blight' ? 'blight' : 'fel');
              addVfx('cast_flash', ox, oy, ox + eDir * 14, oy, pType === 'eye_beam' ? '#ffe878' : (pType === 'blight' ? '#b868ff' : '#7dff6b'), 0.16);
              A.playSfx(e.sfx || 'fel_cast', 0.20, 150);
              S.projectiles.push({
                fromAlly: false, attacker: e, target: t,
                x: ox, y: oy,
                lastTx: t.x, lastTy: t.y - 34,
                speed: pType === 'eye_beam' ? 540 : (pType === 'blight' ? 390 : 420),
                type: pType, dmg: pa.dmg,
                age: 0, seed: Math.random() * 6.28,
              });
              if (pa.useSkill) addVfx('shockwave', e.x, e.y - 16, e.x, e.y - 16, pType === 'blight' ? '#b868ff' : '#7dff6b', 0.36);
            } else if (pa.useSkill && e.slamAoe) {
              // Telegraph Boss Ground Slam instead of instant hit
              e.slamTelegraph = { x: t.x, y: t.y, timer: 0.52, maxTimer: 0.52, r: 135, dmg: e.atk * 1.32 };
              A.playSfx('skill_cleave', 0.34, 180, 0.72);
              addFloat(e.x, e.y - 84, '⚠ 重击蓄力!', '#ff7664', 15, { kind: 'event' });
            } else if (e.cleaveKnockback) {
              // Ogre Crusher heavy club cleave + front knockback!
              addVfx('heavy_cleave', t.x + 10, t.y - 24, t.x - 14, t.y - 24, '#e6b872', 0.28);
              addVfx('shockwave', t.x, t.y - 10, t.x, t.y - 10, '#e6b872', 0.34);
              A.playSfx('axe', 0.28, 130, 0.80);
              triggerShake(3.5, 0.14);
              for (const al of S.allies) {
                if (al.alive && Math.hypot(al.x - t.x, al.y - t.y) <= 95) {
                  damageAlly(al, al.id === t.id ? pa.dmg : pa.dmg * 0.65, { isAoe: true, attacker: e });
                  al.x = Math.max(50, al.x - 20);
                }
              }
            } else {
              A.playSfx(e.sfx || 'enemy_hit', e.isBoss ? 0.28 : 0.16, 135, e.isBoss ? 0.82 : 0);
              damageAlly(t, pa.dmg, { isRangedOrBoss: !!e.isBoss, attacker: e });
            }
          }
        }
      }

      if (e.attackAnimTimer > 0) {
        e.attackAnimTimer -= dt;
        const eSheet = IMG[`${e.sprite}_${e.anim}`] || IMG[`${e.sprite}_attack`];
        const eCols = eSheet ? Math.max(1, Math.round(eSheet.naturalWidth / 256)) : (e.anim === 'skill' ? 16 : 8);
        const eDur = e.anim === 'skill' ? 0.72 : 0.44;
        const atkRate = (eCols / eDur) * (e.slowTimer > 0 ? 0.7 : 1);
        e.animT += dt * atkRate;
        if (e.attackAnimTimer <= 0) {
          e.anim = 'idle';
          e.animT = 0;
        }
      }

      // Force off-screen / right-border enemies to walk cleanly onto the visible arena before stopping to fight!
      const cb = getCombatBounds();
      const entryMaxX = e.proj ? cb.enemyRangedMaxX : cb.enemyMeleeMaxX;
      if (e.x > entryMaxX) {
        const windE = (S.biomeMod && S.biomeMod.id === 'wind') ? 1.15 : 1;
        const slowM = e.slowTimer > 0 ? 0.65 : 1;
        const entrySpd = Math.max(e.moveSpd, 68) * slowM * (e.flankTimer > 0 ? 1.45 : 1) * (e.stealthTimer > 0 ? 1.32 : 1) * windE;
        const step = Math.min(entrySpd * dt, e.x - entryMaxX + 2);
        e.x -= step;
        e.anim = 'run';
        advanceLocomotionAnim(e, step);
        continue;
      }

      const anyAllyAlive = S.allies.some((a) => a.alive);
      const { target, dist } = pickCombatTarget(e, S.allies);
      if (!target) {
        // One-way breach: once past all allies ahead, march straight to the left gate without turning back!
        if (!e.breaching && anyAllyAlive && !e.breachWarned) {
          e.breachWarned = true;
          addFloat(e.x, e.y - 54, '突破防线!', '#ff7664', 13, { kind: 'event' });
        }
        e.breaching = true;
        e.flipX = false;
        e.pendingAttack = null;
        e.attackAnimTimer = 0;
        e.slamTelegraph = null;
        e.farSnipeTelegraph = null;
        const windE = (S.biomeMod && S.biomeMod.id === 'wind') ? 1.15 : 1;
        const slowM = e.slowTimer > 0 ? 0.65 : 1;
        // Accelerate briskly once all allies have fallen so the breach march feels dramatic yet snappy
        const baseSpd = anyAllyAlive ? (e.moveSpd * 1.15) : Math.max(175, e.moveSpd * 1.95);
        const step = baseSpd * slowM * windE * dt;
        e.x -= step;
        e.anim = 'run';
        advanceLocomotionAnim(e, step);
        if (e.x <= BASE_BREACH_X) {
          if (handleEnemyBreach(e)) return;
        }
        continue;
      }

      const isMelee = !e.proj;
      const effRange = isMelee
        ? Math.max(e.range, e.isBoss ? 106 : 76)
        : e.range;
      const engageDist = e.inRange ? effRange + 12 : effRange;
      const inMeleeZone = isMelee && Math.abs(target.x - e.x) <= engageDist && Math.abs(target.y - e.y) <= 44;

      // Lock feet during attack swing; cancel if target is behind us to the right
      if (e.attackAnimTimer > 0) {
        if (dist > effRange + 30 || target.x > e.x + 24) {
          e.attackAnimTimer = 0;
          e.pendingAttack = null;
        } else {
          e.atkCd = Math.max(0, e.atkCd - dt);
          continue;
        }
      }

      if (dist > engageDist && !inMeleeZone) {
        e.inRange = false;
        const dest = isMelee ? computeMeleeStandoffSlot(e, target, true, effRange) : { x: target.x, y: target.y };
        // Forward-only constraint: enemies march left only, never turn back right
        const clampedDestX = Math.min(e.x, dest.x);
        const windE = (S.biomeMod && S.biomeMod.id === 'wind') ? 1.15 : 1;
        const spd = e.moveSpd * (e.slowTimer > 0 ? 0.65 : 1) * (e.flankTimer > 0 ? 1.45 : 1) * (e.stealthTimer > 0 ? 1.32 : 1) * windE;
        const { vx, vy } = computeGroundedStep(e, clampedDestX, dest.y, spd * dt, true);
        const prevX = e.x;
        const prevY = e.y;
        const fwdVx = Math.min(0, vx);
        if (fwdVx !== 0 || vy !== 0) {
          e.x += fwdVx;
          e.y = Math.max(395, Math.min(622, e.y + vy));
        }
        e.flipX = false;
        const moved = Math.hypot(e.x - prevX, e.y - prevY);
        if (moved >= 0.08) {
          e.anim = 'run';
          advanceLocomotionAnim(e, moved);
        } else {
          e.anim = 'idle';
          e.animT += dt * 9;
        }
      } else {
        e.inRange = true;
        e.flipX = false;
        e.anim = 'idle';
        e.animT += dt * 9 * (e.slowTimer > 0 ? 0.65 : 1);
        e.atkCd -= dt;
        if (e.atkCd <= 0) {
          if (e.stealthTimer > 0) e.stealthTimer = 0;
          e.atkCount = (e.atkCount || 0) + 1;
          // Boss Beholder-style Furthest-Ally Lock-On Ray every 4th attack!
          if (e.snipeFurthest && e.atkCount % 4 === 0 && !e.farSnipeTelegraph) {
            const cands = S.allies.filter((a) => a.alive && !a.isSummon && (a.blinkInvulnTimer || 0) <= 0);
            if (cands.length >= 2) {
              const farAlly = cands.sort((a, b) => a.x - b.x)[0];
              if (farAlly) {
                e.farSnipeTelegraph = { target: farAlly, timer: 0.95, maxTimer: 0.95, dmg: e.atk * 1.45 };
                addFloat(farAlly.x, farAlly.y - 62, '🎯 锁死最远目标!', '#ff5872', 14, { kind: 'event' });
              }
            }
          }
          const useSkill = SKILL_UNIT_KEYS.has(e.sprite) && (e.atkCount % 3 === 0);
          const animDur = useSkill ? 0.72 : 0.44;
          e.attackAnimTimer = animDur;
          e.anim = useSkill ? 'skill' : 'attack';
          e.animT = 0;
          // Boss 25s Gradual Enrage: prevents unfocused stall comps from cheesing Boss waves!
          let bossEnrageDmg = 1.0;
          let bossEnrageSpd = 1.0;
          if (e.isBoss && S.battleTime >= 25) {
            const over = S.battleTime - 25;
            bossEnrageDmg = Math.min(3.0, 1 + over * 0.05);
            bossEnrageSpd = Math.min(2.0, 1 + over * 0.025);
            if (!e.bossEnrageShown) {
              e.bossEnrageShown = true;
              addFloat(e.x, e.y - 84, '🔥 BOSS 狂暴加速!', '#ff5848', 17, { kind: 'event' });
            }
          }
          e.pendingAttack = {
            delay: animDur * 0.46,
            target,
            dmg: (useSkill ? e.atk * (e.proj ? 1.25 : 1.3) : e.atk) * bossEnrageDmg,
            useSkill,
          };
          e.atkCd = 1 / Math.max(0.25, e.spd * bossEnrageSpd * (e.slowTimer > 0 ? 0.7 : 1));
        }
      }
    }

    // Update Projectiles (zero mid-air vanish, tailored ballistic/homing arcs, smoke shedding & synchronized impact SFX!)
    for (let i = S.projectiles.length - 1; i >= 0; i--) {
      const p = S.projectiles[i];
      p.age = (p.age || 0) + dt;
      if (p.age > 2.4) { S.projectiles.splice(i, 1); continue; }

      // Never vanish mid-air when target dies! Homing magic retargets; ballistic shells land cleanly at last known spot!
      const isHoming = (p.type === 'star' || p.type === 'bolt' || p.type === 'frost_bolt' || p.type === 'soul' || p.type === 'holy_orb' || p.type === 'eye_beam' || p.type === 'flame_wave' || p.type === 'storm_lance');
      if (!p.target || !p.target.alive) {
        if (isHoming && !p.groundMode) {
          const pool = p.fromAlly ? S.enemies : S.allies;
          let nearest = null, bestD = 195;
          for (const cand of pool) {
            if (!cand.alive) continue;
            const cd = Math.hypot(cand.x - p.x, (cand.y - 34) - p.y);
            if (cd < bestD) { bestD = cd; nearest = cand; }
          }
          if (nearest) p.target = nearest;
          else p.groundMode = true;
        } else {
          p.groundMode = true;
        }
      }
      if (p.target && p.target.alive) {
        p.lastTx = p.target.x;
        p.lastTy = p.target.y - 34;
      }
      const tx = p.lastTx !== undefined ? p.lastTx : p.x;
      const ty = p.lastTy !== undefined ? p.lastTy : p.y;

      if (p.startX === undefined) {
        p.startX = p.x; p.startY = p.y;
        p.initDist = Math.max(45, Math.hypot(tx - p.x, ty - p.y));
        p.trail = [];
        p.angle = Math.atan2(ty - p.y, tx - p.x);
      }

      const prevX = p.x;
      const prevVisY = p.visY !== undefined ? p.visY : p.y;
      const dx = tx - p.x;
      const dy = ty - p.y;
      const d = Math.hypot(dx, dy);

      if (d < 22) {
        // Distinct projectile impact VFX + synchronized impact audio!
        if (p.type === 'mortar' || p.type === 'cannon' || p.type === 'jester_bomb' || p.type === 'fireball') {
          const isMortar = p.type === 'mortar';
          addVfx('blast', tx, ty, tx, ty, p.type === 'fireball' ? '#ff6a22' : (p.type === 'jester_bomb' ? '#ffe058' : (isMortar ? '#ff6a24' : '#ff9030')), isMortar ? 0.44 : 0.34);
          addVfx('shockwave', tx, ty + 8, tx, ty + 8, isMortar ? '#ffb048' : '#ffd068', isMortar ? 0.42 : 0.30);
          spawnHitSparks(tx, ty, '#ffd32a', isMortar ? 11 : 7, 1);
          A.playSfx('explode', isMortar ? 0.38 : 0.30, 85, isMortar ? 0.90 : 1.05);
          // Even if direct target died mid-flight, shells still detonate and deal AoE splash damage!
          if (p.fromAlly && p.groundMode && p.attacker && p.attacker.alive) {
            const uBase = D.ALLY_CLASSES[p.attacker.classId];
            if (uBase && uBase.splashRadius) {
              const rad = uBase.splashRadius * (isMortar ? 1.40 : 1.0);
              for (const se of S.enemies) {
                if (se.alive && Math.hypot(se.x - tx, se.y - (ty + 34)) <= rad) {
                  dealDamageToEnemy(p.attacker, se, p.dmg * (uBase.splashMult || 0.58), true, false, false);
                }
              }
            }
          }
        } else if (p.type === 'star') {
          addVfx('star_hit', tx, ty, tx, ty, '#7ceeff', 0.30);
          A.playSfx('hit_impact', 0.18, 110, 1.32);
        } else if (p.type === 'frost_bolt') {
          addVfx('frost_hit', tx, ty, tx, ty, '#9cf4ff', 0.30);
          A.playSfx('ice_freeze', 0.22, 160, 1.24);
        } else if (p.type === 'bolt') {
          addVfx('bolt_hit', tx, ty, tx, ty, '#6ce8ff', 0.26);
          A.playSfx('hit_impact', 0.18, 110, 1.18);
        } else if (p.type === 'soul') {
          addVfx('soul_hit', tx, ty, tx, ty, '#4ef2d2', 0.30);
          A.playSfx('hit_impact', 0.18, 120, 0.86);
        } else if (p.type === 'blight') {
          addVfx('blight_hit', tx, ty, tx, ty, '#b868ff', 0.30);
          A.playSfx('hit_impact', 0.15, 130, 0.80);
        } else if (p.type === 'holy_orb') {
          addVfx('bolt_hit', tx, ty, tx, ty, '#ffe678', 0.28);
          A.playSfx('hit_impact', 0.18, 110, 1.26);
        } else if (p.type === 'eye_beam') {
          addVfx('fel_hit', tx, ty, tx, ty, '#a8ff6e', 0.30);
          A.playSfx('hit_impact', 0.18, 120, 1.15);
        } else if (p.type === 'venom_bolt') {
          addVfx('fel_hit', tx, ty, tx, ty, '#62f578', 0.24);
          A.playSfx('hit_impact', 0.16, 110, 1.24);
        } else if (p.type === 'shuriken') {
          addVfx('crit_slash', tx - 10, ty, tx + 10, ty, '#d8f4ff', 0.22);
          A.playSfx('dagger', 0.18, 110, 1.35);
        } else if (p.type === 'flame_wave') {
          addVfx('blast', tx, ty, tx, ty, '#ff8e36', 0.28);
          spawnHitSparks(tx, ty, '#ffd359', 6, 1);
          A.playSfx('hit_impact', 0.20, 105, 1.06);
        } else if (p.type === 'storm_lance') {
          addVfx('star_hit', tx, ty, tx, ty, '#5ce4ff', 0.28);
          spawnHitSparks(tx, ty, '#8ef4ff', 6, 1);
          A.playSfx('hit_impact', 0.20, 105, 1.28);
        } else if (p.type === 'fel') {
          addVfx('fel_hit', tx, ty, tx, ty, '#7dff6b', 0.26);
          A.playSfx('hit_impact', 0.15, 130, 0.90);
        } else {
          // Arrow impact burst (golden/lightning glint for sniper/chain!)
          const hitCol = p.tag === 'chain' ? '#7ceeff' : (p.isCrit || p.tag === 'sniper' ? '#ffd32a' : '#fff0c2');
          addVfx('arrow_hit', tx, ty, tx + Math.cos(p.angle || 0) * 18, ty + Math.sin(p.angle || 0) * 18, hitCol, 0.22);
          spawnHitSparks(tx, ty, hitCol, p.isCrit ? 6 : 3, p.fromAlly ? 1 : -1);
          A.playSfx('hit_impact', 0.16, 105, 1.12);
        }

        if (!p.groundMode && p.target && p.target.alive) {
          if (p.fromAlly) applyHitWithImprints(p.attacker, p.target, p.dmg, !!p.isCrit, !!p.applyShred);
          else damageAlly(p.target, p.dmg, { isRangedOrBoss: true, attacker: p.attacker });
        }
        S.projectiles.splice(i, 1);
      } else {
        const step = Math.min(d, p.speed * dt);
        p.x += (dx / d) * step;
        p.y += (dy / d) * step;
        const frac = Math.max(0, Math.min(1, 1 - d / p.initDist));
        let arcLift = 0;
        if (p.type === 'mortar' || p.type === 'jester_bomb') {
          arcLift = Math.sin(frac * Math.PI) * Math.min(p.type === 'jester_bomb' ? 56 : 76, p.initDist * (p.type === 'jester_bomb' ? 0.22 : 0.26));
        } else if (p.type === 'cannon') {
          arcLift = Math.sin(frac * Math.PI) * Math.min(18, p.initDist * 0.06);
        } else if (p.type === 'arrow' || p.type === 'venom_bolt' || p.type === 'shuriken') {
          arcLift = Math.sin(frac * Math.PI) * Math.min(p.tag === 'sniper' ? 14 : 30, p.initDist * (p.tag === 'sniper' ? 0.045 : 0.095));
        } else if (p.type === 'fireball') {
          arcLift = Math.sin(frac * Math.PI) * Math.min(28, p.initDist * 0.09);
        } else if (p.type === 'star') {
          arcLift = Math.sin(frac * Math.PI) * Math.min(22, p.initDist * 0.075) + Math.sin(p.age * 16 + (p.seed || 0)) * 3.0;
        } else if (p.type === 'soul') {
          arcLift = Math.sin(frac * Math.PI) * 12 + Math.sin(p.age * 12 + (p.seed || 0)) * 6.5;
        } else if (p.type === 'bolt' || p.type === 'frost_bolt' || p.type === 'holy_orb') {
          arcLift = Math.sin(frac * Math.PI) * 10 + Math.sin(p.age * 18 + (p.seed || 0)) * 2.8;
        } else if (p.type === 'eye_beam') {
          arcLift = Math.sin(frac * Math.PI) * 5;
        } else if (p.type === 'flame_wave' || p.type === 'storm_lance') {
          arcLift = Math.sin(frac * Math.PI) * Math.min(16, p.initDist * 0.055);
        } else if (p.type === 'fel' || p.type === 'blight') {
          arcLift = Math.sin(frac * Math.PI) * Math.min(24, p.initDist * 0.08);
        }
        const visY = p.y - arcLift;
        p.angle = Math.atan2(visY - prevVisY, p.x - prevX);
        p.visY = visY;
        p.trail.push({ x: p.x, y: visY });
        const maxTrail = (p.type === 'mortar' || p.type === 'star') ? 10 : (p.type === 'arrow' ? 8 : 9);
        if (p.trail.length > maxTrail) p.trail.shift();

        // Lightweight gunpowder smoke trail puffs for cannon & mortar shells
        if ((p.type === 'cannon' || p.type === 'mortar') && S.vfx.length < 120) {
          p.smokeTimer = (p.smokeTimer || 0) + dt;
          if (p.smokeTimer >= (p.type === 'mortar' ? 0.045 : 0.065)) {
            p.smokeTimer = 0;
            addVfx('smoke_puff', p.x, visY, p.x - 10, visY - 10, 'rgba(195, 190, 185, 0.45)', 0.28);
          }
        }
      }
    }

    // Check Wave End (Enemies must either be eliminated OR physically cross the left edge!)
    const alliesAlive = S.allies.some((u) => u.alive);
    const enemiesAlive = S.enemies.some((e) => e.alive);
    if (!alliesAlive && enemiesAlive && !S.breachAlertShown) {
      S.breachAlertShown = true;
      A.playSfx('horn', 0.42);
      addFloat(360, 340, '防线失守！敌军正冲向左侧城门!', '#ff6e6e', 18, { kind: 'event', screenSpace: true });
    }
    if (!enemiesAlive) {
      if (S.lives <= 0) return;
      if ((S.waveBreachCount || 0) === 0 || alliesAlive) {
        onWaveVictory(S.waveLivesLost || 0);
      } else {
        onWaveDefeat();
      }
    }
  }

  function damageAlly(ally, rawDmg, opts = {}) {
    if (!ally.alive) return;
    const dodgeRate = (ally.branch && ally.branch.id === 'phantom_marshal') ? 0.26
      : ((ally.branch && ally.branch.id === 'phantom') ? 0.25 : 0);
    if (dodgeRate > 0 && Math.random() < dodgeRate) {
      addFloat(ally.x, ally.y - 50, '闪避!', '#b6e6ff', 14, { kind: 'event' });
      return;
    }
    let dmg = rawDmg * getOvertimeMult();
    const allyCls = D.ALLY_CLASSES[ally.classId];
    // Flying Air Superiority: takes 35% less damage from grounded melee attackers!
    if (allyCls && allyCls.flying && allyCls.airReduce && opts.attacker && !opts.isRangedOrBoss && !opts.isAoe && !opts.attacker.proj && !opts.attacker.isBoss) {
      dmg *= (1 - allyCls.airReduce);
    }
    if (allyCls && allyCls.damageReduce) dmg *= (1 - allyCls.damageReduce);
    if (ally.branch && ally.branch.id === 'aegis') dmg *= 0.80;
    if (ally.branch && ally.branch.id === 'iron_fortress') dmg *= 0.84;
    if (ally.branch && ally.branch.id === 'divine_bastion') dmg *= 0.85;
    if (ally.branch && ally.branch.id === 'dragon_scale') dmg *= 0.85;
    if ((ally.sanctuaryDrTimer || 0) > 0) dmg *= 0.85;
    const fortImp = ally.imprints.find((i) => i.id === 'fortify');
    if (fortImp) dmg *= Math.max(0.55, 1 - (0.10 + fortImp.lv * 0.03));
    // Trait: Combat Shift (<=50% HP grants 25% DR) & Heavyweight Lone Guard (15% DR when no ally within 110px)
    if (ally.trait && ally.trait.combatShift && ally.maxHp > 0 && ally.hp <= ally.maxHp * 0.5) {
      dmg *= 0.75;
    }
    if (ally.trait && ally.trait.loneGuard) {
      const hasNeighbor = S.allies.some((a) => a.alive && a.id !== ally.id && Math.hypot(a.x - ally.x, a.y - ally.y) <= 110);
      if (!hasNeighbor) dmg *= 0.85;
    }
    // Grand Set: Holy (2) — while shielded, reflect 30% incoming damage back to attacker!
    if (getSetLv('holy') >= 2 && (ally.shield || 0) > 0 && opts.attacker && opts.attacker.alive) {
      const hRef = Math.max(5, Math.round(rawDmg * 0.30));
      dealDamageToEnemy(ally, opts.attacker, hRef, true, false, true);
    }
    // Dwarf Bulwark Bodyguard Share: intercepts 25% of damage dealt to nearby allies within guardRadius!
    if (!opts.isGuardShared) {
      let guardian = null, gDist = Infinity;
      for (const a of S.allies) {
        if (!a.alive || a.id === ally.id) continue;
        const gCls = D.ALLY_CLASSES[a.classId];
        const gRad = (gCls && gCls.guardRadius) ? gCls.guardRadius : ((a.branch && a.branch.id === 'divine_bastion') ? 125 : 0);
        const gPct = (gCls && gCls.guardSharePct) ? gCls.guardSharePct : ((a.branch && a.branch.id === 'divine_bastion') ? 0.25 : 0);
        if (gRad && gPct) {
          const d = Math.hypot(a.x - ally.x, a.y - ally.y);
          if (d <= gRad && d < gDist) { gDist = d; guardian = { u: a, pct: gPct }; }
        }
      }
      if (guardian) {
        const shareDmg = Math.max(1, Math.round(dmg * guardian.pct));
        dmg = Math.max(1, dmg - shareDmg);
        addVfx('guard_link', guardian.u.x, guardian.u.y - 30, ally.x, ally.y - 30, '#74d2ff', 0.24);
        damageAlly(guardian.u, shareDmg, { ...opts, isGuardShared: true });
      }
    }
    // Legendary Spartan Warlord Counter-Jab when struck!
    if (allyCls && allyCls.spartanCounter && opts.attacker && opts.attacker.alive && Math.random() < 0.45) {
      const isKing = ally.branch && ally.branch.id === 'phalanx_king';
      if (isKing) {
        opts.attacker.armorShredTimer = Math.max(opts.attacker.armorShredTimer || 0, 4.0);
        const capS = Math.round(ally.maxHp * 0.28);
        ally.shield = Math.min(capS, (ally.shield || 0) + Math.max(4, Math.round(ally.maxHp * 0.06)));
        ally.maxShield = Math.max(ally.maxShield || 0, ally.shield);
      }
      addVfx('thrust', ally.x + 18, ally.y - 28, opts.attacker.x, opts.attacker.y - 28, '#ffd86b', 0.22);
      dealDamageToEnemy(ally, opts.attacker, ally.atk * 0.65, true, false, isKing);
    }
    // Dwarf Bulwark Thorns Reflection + Thorn Hammer counter-shockwave every 3 hits taken!
    if (allyCls && allyCls.thornsPct && opts.attacker && opts.attacker.alive) {
      const thPct = (ally.branch && ally.branch.id === 'thorn_hammer') ? 0.50 : allyCls.thornsPct;
      const thDmg = Math.max(4, Math.round(rawDmg * thPct));
      dealDamageToEnemy(ally, opts.attacker, thDmg, true, false, true);
      ally.hitTakenCount = (ally.hitTakenCount || 0) + 1;
      if (ally.branch && ally.branch.id === 'thorn_hammer' && ally.hitTakenCount % 3 === 0) {
        addVfx('shockwave', ally.x, ally.y - 12, ally.x, ally.y - 12, '#78c8ff', 0.40);
        A.playSfx('shield_block', 0.46, 120);
        addFloat(ally.x, ally.y - 58, '反震重锤!', '#80e5ff', 13, { kind: 'event' });
        for (const en of S.enemies) {
          if (en.alive && Math.hypot(en.x - ally.x, en.y - ally.y) <= 135) {
            en.stunTimer = Math.max(en.stunTimer || 0, en.isBoss ? 0.35 : 0.75);
            dealDamageToEnemy(ally, en, ally.atk * 0.75, true, false, true);
          }
        }
      }
    }
    // Mythic Crimson Inquisitor: Counter Flame Cleave when struck!
    if (allyCls && allyCls.counterFlame && opts.attacker && opts.attacker.alive) {
      const isZealot = ally.branch && ally.branch.id === 'flame_zealot';
      if (Math.random() < (isZealot ? 0.55 : 0.35)) {
        addVfx('slash', opts.attacker.x - 14, opts.attacker.y - 28, opts.attacker.x + 14, opts.attacker.y - 28, '#ff5c48', 0.28);
        addFloat(ally.x, ally.y - 58, '圣焰反击!', '#ff7e66', 13, { kind: 'event' });
        for (const en of S.enemies) {
          if (en.alive && Math.hypot(en.x - ally.x, en.y - ally.y) <= 125) {
            if (isZealot) en.armorShredTimer = Math.max(en.armorShredTimer || 0, 4.0);
            dealDamageToEnemy(ally, en, ally.atk * 0.85, true, false, true);
          }
        }
      }
    }
    // Shop Item: Rift Star reduces ranged/Boss damage by 20%
    if (opts.isRangedOrBoss && countItem('rift_star') > 0) {
      dmg *= Math.max(0.50, 1 - 0.20 * countItem('rift_star'));
    }
    // Shop Item: Blast Shield reduces AoE/explosion damage by 35% and reflects 40% back!
    if (opts.isAoe && countItem('blast_shield') > 0) {
      const reflected = Math.round(dmg * 0.40);
      dmg *= 0.65;
      if (opts.attacker && opts.attacker.alive && reflected > 0) {
        dealDamageToEnemy(ally, opts.attacker, reflected, true, false, true);
        addFloat(ally.x, ally.y - 54, '防爆反伤!', '#80e5ff', 13, { kind: 'event' });
      }
    }
    dmg = Math.max(1, Math.round(dmg));
    ally.hitFlash = 0.11;
    ally.damageTaken = (ally.damageTaken || 0) + dmg;
    // Shield absorbs incoming damage first (+ Holy 4 Nova when shield breaks!)
    const hadShield = (ally.shield || 0) > 0;
    if (hadShield) {
      const absorbed = Math.min(ally.shield, dmg);
      ally.shield -= absorbed;
      dmg -= absorbed;
      if (absorbed > 0) A.playSfx('shield_block', 0.28, 150);
      if (ally.shield <= 0) triggerHolyNova(ally, 1, false);
    }
    ally.hp -= dmg;
    // Warcraft TD style: crisp crimson sparks + HP bar trail instead of flooding screen with numbers
    spawnHitSparks(ally.x, ally.y - 26, '#ff8e78', 3, -1);
    if (ally.hp <= 0) {
      const canRevive = ((ally.branch && (ally.branch.id === 'iron_cav' || ally.branch.id === 'tempest_lancer')) || (allyCls && (allyCls.dragonRevive || allyCls.valkyrieRevive || allyCls.seraphRevive))) && !ally.revivedThisWave;
      if (canRevive) {
        const isDragon = !!(allyCls && allyCls.dragonRevive);
        const isValk = !!(allyCls && allyCls.valkyrieRevive);
        const isSeraphR = !!(allyCls && allyCls.seraphRevive);
        const isEmperor = (ally.branch && (ally.branch.id === 'immortal_emperor' || ally.branch.id === 'sky_valkyrie'));
        const isTempest = ally.branch && ally.branch.id === 'tempest_lancer';
        ally.revivedThisWave = true;
        ally.hp = Math.round(ally.maxHp * (isValk || isTempest ? 0.65 : (isDragon ? 0.60 : (isSeraphR ? 0.55 : 0.50))));
        if (isSeraphR && ally.branch && ally.branch.id === 'solar_immortal') {
          for (const en of S.enemies) {
            if (en.alive && Math.hypot(en.x - ally.x, en.y - ally.y) <= 155) {
              en.stunTimer = Math.max(en.stunTimer || 0, en.isBoss ? 0.45 : 1.0);
              dealDamageToEnemy(ally, en, ally.atk * 1.1, true, false, true);
            }
          }
        }
        if (isTempest || isDragon || isValk) ally.wrathTimer = 4.0;
        if (isEmperor) {
          ally.shield = Math.round(ally.maxHp * 0.28);
          ally.maxShield = ally.shield;
          addVfx('earthquake', ally.x, ally.y, ally.x, ally.y, isValk ? '#ffe678' : '#ffbe48', 0.52);
          for (const en of S.enemies) {
            if (en.alive && Math.hypot(en.x - ally.x, en.y - ally.y) <= 190) {
              en.stunTimer = Math.max(en.stunTimer || 0, en.isBoss ? 0.45 : 0.90);
              dealDamageToEnemy(ally, en, ally.atk * 1.4, true, false, true);
            }
          }
        }
        addVfx('shockwave', ally.x, ally.y - 16, ally.x, ally.y - 16, isValk ? '#ffe678' : (isDragon ? '#ffbe48' : (isTempest ? '#5ce4ff' : '#ffe278')), 0.46);
        addFloat(ally.x, ally.y - 62, isValk ? '🦅 女武神英灵重生!' : (isDragon ? '不朽龙魂复活!' : (isTempest ? '苍穹满怒复活!' : '铁骑复活!')), '#ffe278', 15, { kind: 'event' });
        triggerHolyNova(ally, 1, false);
      } else if (getSetLv('holy') >= 6 && !ally.holyRevivedThisWave && !ally.isSummon) {
        ally.holyRevivedThisWave = true;
        ally.hp = Math.round(ally.maxHp * 0.40);
        ally.shield = Math.round(ally.maxHp * 0.18);
        ally.maxShield = Math.max(ally.maxShield || 0, ally.shield);
        addVfx('shockwave', ally.x, ally.y - 16, ally.x, ally.y - 16, '#ffe074', 0.52);
        addFloat(ally.x, ally.y - 64, '🛡️ 金身复活!', '#ffe074', 16, { kind: 'event' });
        triggerHolyNova(ally, 2.0, true);
      } else {
        ally.alive = false;
        spawnCorpse(ally, false);
        addVfx('pop', ally.x, ally.y - 18, ally.x, ally.y - 18, '#ff8e8e', 0.3);
        // Rare Imprint: Self-Destruct OR Bone Lord Skeleton Death Blast OR Inferno (6) Summon Death Blast!
        const sdImp = ally.imprints.find((i) => i.id === 'self_destruct');
        const infernoSummonBomb = !!(ally.isSummon && getSetLv('inferno') >= 6);
        if (sdImp || ally.boneBomb || infernoSummonBomb) {
          const sdDmg = sdImp ? ally.maxHp * (1.10 + sdImp.lv * 0.25) : ally.maxHp * 0.90;
          addVfx('blast', ally.x, ally.y - 16, ally.x, ally.y - 16, ally.boneBomb && !sdImp && !infernoSummonBomb ? '#4ef2d2' : '#ff7838', 0.45);
          A.playSfx('explode', 0.38);
          addFloat(ally.x, ally.y - 64, ally.boneBomb && !sdImp ? '骸骨自爆!' : '亡语烈焰!', ally.boneBomb && !sdImp ? '#6bf5dc' : '#ff9652', 14, { kind: 'event' });
          for (const en of S.enemies) {
            if (en.alive && Math.hypot(en.x - ally.x, en.y - ally.y) <= 145) {
              applyInfernoBurn(ally, en);
              dealDamageToEnemy(ally, en, sdDmg, true, false, true);
            }
          }
          noteInfernoBlast(ally, ally);
        }
      }
    }
  }

  function onWaveVictory(leakedLives = 0) {
    S.allies = S.allies.filter((u) => !u.isSummon);
    const wCfg = getCurrentWaveCfg();
    const lushBonus = (S.biomeMod && S.biomeMod.id === 'lush') ? Math.round(wCfg.rewardGold * 0.10) : 0;

    // Continuous Win-Streak Momentum: lossless clears stack streak, reward extra gold/essence, and feed primary set resonance!
    let streakGold = 0;
    let streakEss = 0;
    if (leakedLives <= 0) {
      S.winStreak = Math.min(getMaxStreakCap(), (S.winStreak || 0) + 1);
      S.maxWinStreak = Math.max(S.maxWinStreak || 0, S.winStreak);
      streakGold = S.winStreak >= 2 ? S.winStreak * 10 : 0;
      streakEss = S.winStreak >= 3 ? 1 : 0;
      const leadSet = getPrimarySetId();
      if (leadSet) addSetResonance([leadSet], 1, '连胜积势');
    } else {
      S.winStreak = 0;
      if (S.lives > 0 && S.lives <= 2) {
        S.pendingComeback = true;
        S.comebackReason = getDefeatCoachTip();
      }
    }

    const totalGoldRew = wCfg.rewardGold + lushBonus + streakGold;
    const totalEssRew = wCfg.rewardEssence + streakEss;
    S.gold += totalGoldRew;
    S.essence += totalEssRew;
    S.originite += wCfg.isBoss ? 50 : (wCfg.isJudgment ? 20 : 6);
    updateQuestProgress('q_win', 1);
    if (!S.usedNudgeThisWave) updateQuestProgress('q_nonudge', 1);

    if (S.wave >= S.maxWaves) {
      S.phase = 'victory';
      A.playSfx('victory_fanfare', 0.68);
      openSummaryModal(true);
      return;
    }

    const clearedWave = S.wave;
    // Clearing a 10-wave Boss in 20/30/Endless unlocks +6 resonance cap & heals +1♥!
    let bossHealMsg = '';
    if (wCfg.isBoss) {
      S.bossesCleared = (S.bossesCleared || 0) + 1;
      if (S.lives < S.maxLives) {
        S.lives = Math.min(S.maxLives, S.lives + 1);
        bossHealMsg = ' · +1♥';
      }
      addFloat(360, 310, `👑 斩王突破! 共鸣上限 +6${bossHealMsg}`, '#ffe478', 17, { kind: 'event', screenSpace: true });
    }

    S.wave++;
    const prevCap = S.commandLimit;
    S.commandLimit = getWaveCommandLimit(S.wave);
    if (S.commandLimit > prevCap) {
      addFloat(360, 345, `⚔️ 人口上限解锁 ${prevCap} → ${S.commandLimit}!`, '#86f6be', 17, { kind: 'event', screenSpace: true });
    }
    S.activeMutators = D.getActMutators ? D.getActMutators(S.wave, S.stageId) : [];
    S.phase = 'prep';
    S.spinsInWave = 0;
    const baseNudge = window.KR_META ? window.KR_META.getBonuses().bonusFreeNudge : 0;
    const gamblerNudge = getActiveSynergies().setLevels.gambler >= 2 ? 1 : 0;
    S._gamblerNudgeGrantedWave = gamblerNudge > 0;
    S.freeNudges = baseNudge + (S.biomeMod && S.biomeMod.id === 'void' ? 1 : 0) + gamblerNudge;
    S.jesterCharges = countItem('jester_mask') > 0 ? 1 : 0;
    S.jesterUsedThisWave = false;
    S.jesterMode = false;
    S.claimedPaylines = new Set();
    // Shop Item: Lucky Charm pre-charges Golden Lever at the start of every wave!
    const charmCnt = countItem('lucky_charm');
    const gMaxV = getGoldenChargeMax();
    if (charmCnt > 0 && !S.goldenReady) {
      S.goldenCharge = Math.min(gMaxV, (S.goldenCharge || 0) + charmCnt);
      if (S.goldenCharge >= gMaxV) {
        S.goldenReady = true;
        addFloat(650, 880, '招财符 · 黄金拉杆就绪!', '#ffe478', 14, { kind: 'event' });
      }
    }
    S.interestPaidThisWave = false;
    S.usedNudgeThisWave = false;
    S.wonThisWave = false;
    S.absorbedThisWave = false;
    S.twistedUsedThisWave = false;
    S.doubleLedgerUsedThisWave = false;
    S.cascadePending = false;
    S.winLines = [];
    S.cheerTimer = 1.25;

    // Core: Golden Anvil rewards highest-star 2★+ hero with +1 Absorb LV & +20G!
    if (hasCore('golden_anvil')) {
      const topStar = S.allies.filter((u) => u.star >= 2).sort((a, b) => (b.star - a.star) || (b.absorbLv - a.absorbLv))[0];
      if (topStar) {
        const prevLv = topStar.absorbLv;
        topStar.absorbLv += 1;
        S.gold += 20;
        addFloat(topStar.x, topStar.y - 72, '黄金铁砧 +1LV/+20G!', '#ffe278', 14, { kind: 'event' });
        const gTop = D.GRADES[topStar.grade];
        if (topStar.star === 2 && prevLv < gTop.promote3 && topStar.absorbLv >= gTop.promote3) {
          S.pendingPromotionQueue.push({ id: topStar.id, tier: 3 });
        }
      }
    }

    S.projectiles = [];
    const needCamGlide = (UI.camX || 0) > 20;
    for (const u of S.allies) {
      const wasAlive = !!u.alive;
      const oldX = u.x;
      const oldY = u.y;
      u.alive = true;
      computeUnitStats(u);
      u.hp = u.maxHp;
      u.shield = 0;
      u.hitFlash = 0;
      u.squashT = 0;
      u.spawnPopT = 0;
      u.knockX = 0;
      u.combatTarget = null;
      u.pendingAttack = null;
      u.attackAnimTimer = 0;
      u.inRange = false;
      u.flipX = false;
      u.anim = 'idle';
      u.animT = 0;
      const distHome = Math.hypot((u.homeX || u.x) - oldX, (u.homeY || u.y) - oldY);
      u.x = u.homeX;
      u.y = u.homeY;
      if (wasAlive && distHome > 8) {
        // Vanish in a holy-light pillar at battle spot, then materialize at home in a holy-light pillar!
        addVfx('holy_vanish', oldX, oldY, oldX, oldY, '#ffe278', 0.42);
        u.recallDelay = needCamGlide ? 0.22 : 0.16;
      } else if (!wasAlive) {
        // Fallen unit revives at its formation home in a holy-light pillar
        if (needCamGlide) {
          u.recallDelay = 0.22;
        } else {
          u.recallDelay = 0;
          u.spawnPopT = 0.36;
          addVfx('summon', u.x, u.y, u.x, u.y, '#ffe278', 0.48);
          addVfx('heal_pillar', u.x, u.y - 10, u.x, u.y - 56, '#86f0a0', 0.55);
        }
      } else {
        // Already at home spot -> subtle holy refresh pillar & cheer
        u.recallDelay = 0;
        addVfx('heal_pillar', u.x, u.y - 10, u.x, u.y - 56, '#86f0a0', 0.48);
        addVfx('cheer', u.x, u.y - 42, u.x, u.y - 78, '#ffe278', 0.85);
      }
    }
    // Auto-refresh shop every wave so players actively chase 4/6 set pieces instead of waiting 2 waves!
    refreshShopOffer();
    A.playBgm('prep');
    const poolChip = clearedWave === 2
      ? `<span class="bt-sep"></span><span class="bt-chip" style="color:#7be8ff">✦ 高阶异化池UP</span>`
      : (clearedWave === 5 ? `<span class="bt-sep"></span><span class="bt-chip" style="color:#d696ff">✦ 传说奖池开放</span>` : '');
    const streakChip = S.winStreak >= 2
      ? `<span class="bt-sep"></span><span class="bt-chip" style="color:#ffba66">🔥 ${S.winStreak}连胜</span>`
      : '';
    if (leakedLives > 0) {
      const subHtml = `<span class="bt-chip life"><img src="assets/icons/icon_heart.png" alt="" />-${leakedLives}</span><span class="bt-sep"></span><span class="bt-chip gold"><img src="assets/icons/icon_gold.png" alt="" />+${totalGoldRew}</span><span class="bt-sep"></span><span class="bt-chip essence"><img src="assets/icons/icon_essence.png" alt="" />+${totalEssRew} 精华</span>${poolChip}`;
      showBanner(`第 ${clearedWave} 波险胜!`, '', 'clutch', 2.5, { subHtml });
    } else {
      const subHtml = `<span class="bt-chip gold"><img src="assets/icons/icon_gold.png" alt="" />+${totalGoldRew} 金币</span><span class="bt-sep"></span><span class="bt-chip essence"><img src="assets/icons/icon_essence.png" alt="" />+${totalEssRew} 精华</span>${streakChip}${poolChip}`;
      showBanner(`第 ${clearedWave} 波大捷!`, '', 'victory', 2.4, { subHtml });
    }

    // Wave-based Core Milestones (W1 -> W4 -> W7 -> W11 -> W15...) & Fate Events (W4, W7, W14, W17...)
    if (clearedWave >= (S.nextCoreWave || 1)) {
      S.pendingCoreChoice = true;
      S.nextCoreWave = getNextCoreWaveAfter(clearedWave);
    }
    const isFateWave = clearedWave > 0 && (clearedWave % 10 === 4 || clearedWave % 10 === 7);
    if (isFateWave) S.pendingFateEvent = true;

    setTimeout(() => {
      if (S.phase === 'prep' && modalBackdrop.classList.contains('hidden')) {
        if (S.pendingComeback) openComebackModal();
        else if (S.pendingPromotionQueue.length > 0) closeModal();
        else if (S.pendingCoreChoice) openCoreModal();
        else if (S.pendingFateEvent) openFateEventModal(clearedWave);
      }
    }, 620);
  }

  function onWaveDefeat() {
    S.allies = S.allies.filter((u) => !u.isSummon);
    const wCfg = getCurrentWaveCfg();
    const lostLives = S.waveLivesLost || 0;
    S.winStreak = 0;

    if (S.lives <= 0) {
      S.phase = 'defeat';
      A.playSfx('defeat_horn', 0.65);
      openSummaryModal(false);
      return;
    }

    // Real defeat penalty (25% salvage gold, 0 essence, streak broken) + tactical Comeback Pivot opportunity!
    S.phase = 'prep';
    S.spinsInWave = 0;
    const gamblerNudgeD = getActiveSynergies().setLevels.gambler >= 2 ? 1 : 0;
    S._gamblerNudgeGrantedWave = gamblerNudgeD > 0;
    S.freeNudges = gamblerNudgeD;
    S.jesterCharges = countItem('jester_mask') > 0 ? 1 : 0;
    S.jesterUsedThisWave = false;
    S.jesterMode = false;
    S.claimedPaylines = new Set();
    const charmCnt = countItem('lucky_charm');
    const gMaxD = getGoldenChargeMax();
    if (charmCnt > 0 && !S.goldenReady) {
      S.goldenCharge = Math.min(gMaxD, (S.goldenCharge || 0) + charmCnt);
      if (S.goldenCharge >= gMaxD) {
        S.goldenReady = true;
        addFloat(650, 880, '招财符 · 黄金拉杆就绪!', '#ffe478', 14, { kind: 'event' });
      }
    }
    const salvageGold = Math.round(wCfg.rewardGold * 0.25);
    S.gold += salvageGold;
    S.projectiles = [];
    for (const u of S.allies) {
      u.alive = true;
      u.x = u.homeX;
      u.y = u.homeY;
      u.recallDelay = 0;
      u.flipX = false;
      u.inRange = false;
      computeUnitStats(u);
      u.hp = u.maxHp;
      u.shield = 0;
      u.hitFlash = 0;
      u.squashT = 0;
      u.spawnPopT = 0;
      u.knockX = 0;
      u.combatTarget = null;
      u.pendingAttack = null;
      u.attackAnimTimer = 0;
      u.anim = 'idle';
      u.spawnPopT = 0.36;
      addVfx('summon', u.x, u.y, u.x, u.y, '#ffe278', 0.48);
      addVfx('heal_pillar', u.x, u.y - 10, u.x, u.y - 56, '#86f0a0', 0.55);
    }
    refreshShopOffer();
    A.playBgm('prep');
    const subDefHtml = `<span class="bt-chip life"><img src="assets/icons/icon_heart.png" alt="" />-${lostLives}</span><span class="bt-sep"></span><span class="bt-txt">连胜中断 · 止损 +${salvageGold}G · 触发【背水转机】</span>`;
    showBanner('防线受挫', '', 'boss', 2.4, { subHtml: subDefHtml });

    S.pendingComeback = true;
    S.comebackReason = getDefeatCoachTip();
    setTimeout(() => {
      if (S.phase === 'prep' && S.pendingComeback && modalBackdrop.classList.contains('hidden')) {
        openComebackModal();
      }
    }, 680);
  }

  // ===== Shop Helpers =====
  function refreshShopOffer(preferredSetId = null) {
    const bonuses = window.KR_META ? window.KR_META.getBonuses() : {};
    const pool = D.SHOP_ITEMS.filter((it) => !(it.unique && countItem(it.id) > 0));
    const leadSet = preferredSetId || getPrimarySetId();
    const offer = [];
    // Slot 1 leans toward player's committed Grand Set (>=2 pieces) or explicit comeback target!
    const synNow = getActiveSynergies();
    const leadCommitted = preferredSetId || ((leadSet && (synNow.setCounts[leadSet] || 0) >= 2) ? leadSet : null);
    if (leadCommitted) {
      const setPool = pool.filter((it) => !it.consumable && Array.isArray(it.sets) && it.sets.includes(leadCommitted) && !S.items.some((x) => x.id === it.id));
      const fallbackSetPool = setPool.length ? setPool : pool.filter((it) => !it.consumable && Array.isArray(it.sets) && it.sets.includes(leadCommitted));
      if (fallbackSetPool.length > 0 && (preferredSetId || Math.random() < 0.58)) {
        offer.push(fallbackSetPool[Math.floor(Math.random() * fallbackSetPool.length)]);
      }
    }
    const restPool = pool
      .filter((it) => !offer.some((o) => o.id === it.id))
      .sort((a, b) => {
        const wa = bonuses.legendBoost && (a.rarity === 'rare' || a.rarity === 'legendary') ? 0.35 : 0;
        const wb = bonuses.legendBoost && (b.rarity === 'rare' || b.rarity === 'legendary') ? 0.35 : 0;
        return (Math.random() - wa) - (Math.random() - wb);
      });
    while (offer.length < 3 && restPool.length > 0) offer.push(restPool.shift());
    S.shopOffer = offer.slice(0, 3).map((it) => ({ ...it, bought: false }));
    S.shopRerolls = 0;
    S.shopGoldBuys = 0;
    S.interestPaidThisWave = false;
  }

  let holdAbsorbTimer = null;
  let holdAbsorbInterval = null;
  function stopHoldAbsorb() {
    S.holdAbsorbActive = false;
    if (holdAbsorbTimer) { clearTimeout(holdAbsorbTimer); holdAbsorbTimer = null; }
    if (holdAbsorbInterval) { clearInterval(holdAbsorbInterval); holdAbsorbInterval = null; }
  }

  // ===== Modals (Unit Absorb, Promotion, Shop, Core, Quests, DPS, Summary) =====
  function openModal(html, panelClass = '') {
    stopHoldAbsorb();
    const isAbsorbDock = panelClass.includes('absorb-b3-mode');
    const wasAbsorbOpen = !modalBackdrop.classList.contains('hidden') && modalBackdrop.classList.contains('absorb-dock-mode');
    modalBackdrop.classList.toggle('absorb-dock-mode', isAbsorbDock);
    modalBackdrop.classList.remove('is-fate-exiting', 'is-core-exiting');
    if (!isAbsorbDock) S.absorbDrawer = null;
    const enterCls = (isAbsorbDock && !wasAbsorbOpen) ? ' wb-entering' : '';
    modalPanel.className = panelClass ? `modal-panel ${panelClass}${enterCls}` : 'modal-panel';
    modalPanel.innerHTML = html;
    modalBackdrop.classList.remove('hidden');
  }

  function closeModal() {
    stopHoldAbsorb();
    S.absorbDrawer = null;
    modalBackdrop.classList.add('hidden');
    modalBackdrop.classList.remove('is-fate-exiting', 'is-core-exiting');
    modalBackdrop.classList.remove('absorb-dock-mode');
    modalPanel.className = 'modal-panel';
    modalPanel.innerHTML = '';
    if (S.pendingComeback && S.phase === 'prep') {
      openComebackModal();
    } else if (S.pendingPromotionQueue.length > 0 && S.phase === 'prep') {
      const next = S.pendingPromotionQueue.shift();
      const uid = typeof next === 'object' ? next.id : next;
      const tier = typeof next === 'object' ? next.tier : 2;
      if (tier === 3) openAwakening3Modal(uid);
      else openPromotionModal(uid);
    } else if (S.pendingCoreChoice && S.phase === 'prep') {
      openCoreModal();
    } else if (S.pendingFateEvent && S.phase === 'prep') {
      openFateEventModal(Math.max(1, S.wave - 1));
    }
  }

  modalBackdrop.addEventListener('click', (e) => {
    if (
      e.target === modalBackdrop
      && !S.pendingCoreChoice
      && !S.pendingComeback
      && S.pendingPromotionQueue.length === 0
      && !modalPanel.classList.contains('fate-modal-panel')
      && !modalPanel.classList.contains('core-modal-panel')
    ) {
      closeModal();
    }
  });

  function openUnitModal(unitId, selectedDonorId = null) {
    const u = S.allies.find((x) => x.id === unitId);
    if (!u) { closeModal(); return; }
    const g = D.GRADES[u.grade];
    const maxSlots = getUnitMaxSlots(u);
    const nextThresh = u.star === 1 ? g.promote2 : (u.star === 2 ? g.promote3 : 99);
    const donors = getSortedHoldDonors(u);
    let donorIdx = donors.findIndex((d) => d.id === selectedDonorId);
    if (donorIdx < 0) donorIdx = 0;
    const activeDonor = donors[donorIdx] || null;

    // Bind live battlefield siphon arc & parchment bubble state!
    S.absorbDrawer = { keeperId: u.id, donorId: activeDonor ? activeDonor.id : null };

    const convertBonus = activeDonor ? getDonorConvertGain(activeDonor) : 0;
    const inheritGain = activeDonor ? getDonorInheritGain(activeDonor) : 0;
    const allyIdx = S.allies.findIndex((x) => x.id === u.id);
    const fusionOpt = findFusionOption(u, activeDonor ? activeDonor.id : null);

    // Donor imprint analysis for direct slot [✓] / [+1↑] / [⇄] affordances
    const donorImpId = activeDonor ? getDonorInheritImprintId(u, activeDonor) : null;
    const donorImpMeta = donorImpId ? (D.IMPRINTS[donorImpId] || D.ALLY_CLASSES[activeDonor.classId].imprint) : null;
    const matchingSlotIdx = donorImpId ? u.imprints.findIndex((x) => x.id === donorImpId) : -1;
    const canUpgradeMatch = !!(activeDonor && S.phase === 'prep' && matchingSlotIdx >= 0 && u.imprints[matchingSlotIdx].lv < 5);
    const hasEmptySlot = u.imprints.length < maxSlots;
    const canSlotNew = !!(activeDonor && S.phase === 'prep' && matchingSlotIdx < 0 && hasEmptySlot);
    const canSwapSlots = !!(activeDonor && S.phase === 'prep' && matchingSlotIdx < 0 && !hasEmptySlot && u.imprints.length > 0);

    const previewPlusLv = activeDonor
      ? (canSlotNew || canUpgradeMatch ? inheritGain : convertBonus)
      : 0;
    const curPct = u.star >= 3 ? 100 : Math.min(100, (u.absorbLv / nextThresh) * 100);
    const nextPct = u.star >= 3 ? 100 : Math.min(100, ((u.absorbLv + previewPlusLv) / nextThresh) * 100);
    const willPromote = S.phase === 'prep' && u.star < 3 && previewPlusLv > 0 && (u.absorbLv + previewPlusLv) >= nextThresh;
    const recentFx = S.lastAbsorbFx && (performance.now() - S.lastAbsorbFx.ts < 620) ? S.lastAbsorbFx : null;
    if (recentFx) S.lastAbsorbFx = null;

    // Build Fixed 5-Socket Horizontal Rune Row
    const firstEmptyIdx = u.imprints.length;
    const runeSocketsHtml = Array.from({ length: 5 }).map((_, i) => {
      if (i >= maxSlots) {
        return `<div class="wb-slot locked" title="品质提升解锁更多印记槽">
          <img class="wb-slot-bg" src="assets/ui/ui_rune_slot_locked.png?v=12" alt="" />
        </div>`;
      }
      const imp = u.imprints[i];
      if (!imp) {
        const isAcceptBtn = canSlotNew && i === firstEmptyIdx;
        if (isAcceptBtn) {
          return `<button class="wb-slot accept-empty" data-slot-action="inherit" title="点击直接装入【${donorImpMeta.name}】">
            <img class="wb-slot-bg" src="assets/ui/ui_rune_slot_check.png?v=12" alt="" />
            <span class="wb-slot-tag accept">填入</span>
          </button>`;
        }
        return `<div class="wb-slot empty">
          <img class="wb-slot-bg" src="assets/ui/ui_rune_slot.png?v=12" alt="" />
          <span class="wb-slot-plus">+</span>
        </div>`;
      }
      const meta = D.IMPRINTS[imp.id];
      const isMatchUp = canUpgradeMatch && i === matchingSlotIdx;
      const isJustFlashed = recentFx && recentFx.slotIdx === i;
      const actionAttr = isMatchUp
        ? 'data-slot-action="inherit"'
        : (canSwapSlots ? `data-slot-action="replace" data-slot-idx="${i}"` : '');
      const clsExtra = `${isMatchUp ? 'can-upgrade' : (canSwapSlots ? 'can-swap' : '')}${isJustFlashed ? ' wb-slot-flash' : ''}`;
      const titleTxt = isMatchUp
        ? `点击直接升级 ${meta.name} Lv.${imp.lv}→${imp.lv + 1}`
        : (canSwapSlots ? `点击替换为【${donorImpMeta.name}】` : `${meta.name} Lv.${imp.lv}`);
      return `<button class="wb-slot filled ${clsExtra}" ${actionAttr} title="${titleTxt}">
        <img class="wb-slot-bg" src="assets/ui/ui_rune_slot.png?v=12" alt="" />
        <img class="wb-slot-ico" src="assets/icons/${meta.icon}.png?v=12" alt="" />
        <span class="wb-slot-lv">Lv.${imp.lv}</span>
        <span class="wb-slot-name" style="color:${meta.color || '#f5eedc'}">${meta.name}</span>
        ${isMatchUp ? `<span class="wb-slot-badge up">Lv.${imp.lv + 1}↑</span>` : ''}
        ${canSwapSlots ? `<span class="wb-slot-badge swap">⇄</span>` : ''}
      </button>`;
    }).join('');

    // Crisp, never-truncating set tags + recipe / trait badge
    const baseCls = D.ALLY_CLASSES[u.classId];
    const unitSetBadges = getUnitSets(u).map((sid) => {
      const sm = getSetMeta(sid);
      return sm ? `<span class="set-mini-chip" style="--set-col:${sm.color}">${sm.emoji}${sm.short}</span>` : '';
    }).join('');
    let subHintHtml = '';
    if (!baseCls.isFusion && u.classId !== 'prism_paladin') {
      const fam = getUnitFamily(u.classId);
      const recs = (D.FUSION_RECIPES || []).filter((r) => r.a === fam || r.b === fam);
      if (recs.length) {
        const readyRec = recs.find((r) => {
          const otherFam = r.a === fam ? r.b : r.a;
          return S.allies.some((x) => !x.isSummon && x.id !== u.id && !(D.ALLY_CLASSES[x.classId] && D.ALLY_CLASSES[x.classId].isFusion) && getUnitFamily(x.classId) === otherFam);
        });
        const pick = readyRec || recs[0];
        const otherFam = pick.a === fam ? pick.b : pick.a;
        const symName = D.SYMBOLS[otherFam] ? D.SYMBOLS[otherFam].name : otherFam;
        const reqTip = hasCore('fusion_catalyst') ? 'W5·2★+LV5' : 'W6双2★·120G';
        subHintHtml = fusionOpt
          ? `<span class="wb-hint-pill ready">✦ +${symName}可合${pick.name}</span>`
          : `<span class="wb-hint-pill">✦ +${symName}→${pick.name} (${reqTip})</span>`;
      }
    }
    if (u.trait && (u.trait.rarity === 'rare' || u.trait.rarity === 'legendary' || !subHintHtml)) {
      subHintHtml = `<span class="wb-hint-pill ${u.trait.rarity === 'legendary' ? 'ready' : ''}">${u.trait.short || u.trait.name}</span>`;
    } else if (!subHintHtml) {
      subHintHtml = `<span class="wb-hint-pill">印记·${baseCls.imprint.name}</span>`;
    }

    // Hold-to-Absorb vs Single-Inherit purple button logic (Original Slotbound feel!)
    const useHoldBatch = S.phase === 'prep' && donors.length >= 2;
    let purpleLabel = '吞噬继承';
    if (useHoldBatch) {
      purpleLabel = `长按批吞 (${donors.length})`;
    } else if (activeDonor) {
      if (canUpgradeMatch) purpleLabel = `升级 ${donorImpMeta.name}`;
      else if (canSlotNew) purpleLabel = `装入 ${donorImpMeta.name}`;
      else purpleLabel = `转化经验 (+${convertBonus}LV)`;
    }

    // Donor mini-strip for quick switching inside the tray (synced with battlefield clicks!)
    const donorStripHtml = donors.length > 0 ? donors.slice(0, 6).map((d) => {
      const dg = D.GRADES[d.grade];
      const isAct = activeDonor && d.id === activeDonor.id;
      const isPairFus = !!findPairFusionOption(u, d);
      return `<button class="wb-donor-chip ${isAct ? 'active' : ''} ${isPairFus ? 'fus-ready' : ''} grade-${d.grade}" data-donor-id="${d.id}" title="${d.name} (${dg.name} LV.${d.absorbLv})">
        <img src="assets/units/static/${d.sprite}.png?v=20" alt="" />
        <span class="wb-donor-lv">+${getDonorConvertGain(d)}</span>
        ${isPairFus ? `<span class="wb-donor-star">★</span>` : ''}
      </button>`;
    }).join('') : '';

    // Left altar tray content: Mythic/Rankup Fusion Highlight OR Rich Donor Imprint Stage
    let altarHtml = '';
    if (fusionOpt && S.phase === 'prep') {
      const resCls = D.ALLY_CLASSES[fusionOpt.resultClass];
      const roleTag = getRoleBadgeText(resCls);
      const resSetsTxt = (resCls && resCls.sets ? resCls.sets : []).map((sid) => {
        const sm = getSetMeta(sid);
        return sm ? `${sm.emoji}${sm.short}` : '';
      }).filter(Boolean).join(' ');
      const fusCost = fusionOpt.cost || 0;
      const canPayFus = S.gold >= fusCost;
      const fusBtnTxt = fusCost > 0 ? (canPayFus ? `★ ${fusionOpt.label} (${fusCost}G)` : `🔒 ${fusionOpt.label} (需${fusCost}G)`) : `★ ${fusionOpt.label} (免费)`;
      altarHtml = `
        <div class="wb-fusion-stage">
          <div class="wb-fusion-pair">
            <img src="assets/units/static/${u.sprite}.png?v=20" alt="" />
            <span class="wb-fusion-op">+</span>
            <img src="assets/units/static/${fusionOpt.partner.sprite}.png?v=20" alt="" />
            <span class="wb-fusion-op">⇒</span>
            <div class="wb-res-wrap"><span class="wb-res-aura"></span><img class="res" src="assets/units/static/${resCls.sprite}.png?v=20" alt="" /></div>
          </div>
          <div style="font-size:11px;font-weight:800;color:#ffe9a8;text-align:center;margin:-2px 0 4px">${roleTag}${resSetsTxt ? ` · ${resSetsTxt}` : ''}</div>
          <button class="wb-btn gold-fusion ${canPayFus ? 'shimmer' : ''}" id="btn-trigger-fusion" ${canPayFus ? '' : 'style="opacity:0.55"'}><span>${fusBtnTxt}</span></button>
          ${donors.length > 0 ? `<div class="wb-donor-row compact">${donorStripHtml}</div>` : ''}
        </div>
      `;
    } else if (activeDonor) {
      const dg = D.GRADES[activeDonor.grade];
      const nextImpLv = canUpgradeMatch ? (u.imprints[matchingSlotIdx].lv + 1) : 1;
      const rawDesc = donorImpMeta && (donorImpMeta.short || donorImpMeta.desc);
      const impDesc = typeof rawDesc === 'function' ? rawDesc(nextImpLv) : (rawDesc || '');
      const donorImpSets = (donorImpMeta && Array.isArray(donorImpMeta.sets)) ? donorImpMeta.sets : [];
      const impPreview = donorImpId ? previewSetDelta({ imprintId: donorImpId }) : null;
      const impUp = impPreview && impPreview.upgrades[0];
      const impSetTagHtml = impUp
        ? `<span class="set-delta-pill is-upgrade">✨ 装入激活 ${impUp.toTier}${impUp.set.short}!</span>`
        : donorImpSets.map((sid) => {
            const sm = getSetMeta(sid);
            return sm ? `<span class="set-mini-chip" style="--set-col:${sm.color}">${sm.emoji}${sm.short}保点</span>` : '';
          }).join('');
      const actionTip = canSwapSlots
        ? '槽满：点上方 ⇄ 替换，或右侧转经验'
        : (canUpgradeMatch ? '点上方亮金槽升级，或右侧转经验' : '点上方 ✓ 填入继承印记，或右侧转经验');
      const shortDonorTag = impUp
        ? `<span class="set-delta-pill is-upgrade">✨${impUp.toTier}${impUp.set.short}</span>`
        : `<span class="wb-offer-from">· ${dg.name}${activeDonor.name}${activeDonor.trait && activeDonor.trait.lunchbox ? ' 🍱×2' : ''}</span>`;
      altarHtml = `
        <div class="wb-donor-stage">
          <div class="wb-donor-preview-bar">
            <div class="wb-mini-unit grade-${activeDonor.grade}">
              <img src="assets/units/static/${activeDonor.sprite}.png?v=20" alt="" />
            </div>
            <span class="wb-flow-arrow">➜</span>
            <div class="wb-offer-ico-box">
              <img class="wb-offer-ico" src="assets/icons/${donorImpMeta.icon}.png?v=12" alt="" />
            </div>
            <div class="wb-offer-info">
              <div class="wb-offer-title">${donorImpMeta.name} ${shortDonorTag}</div>
              <div class="wb-offer-effect">${impDesc || actionTip}</div>
            </div>
          </div>
          <div class="wb-donor-tip">${actionTip}</div>
          <div class="wb-donor-row">${donorStripHtml}</div>
        </div>
      `;
    } else {
      altarHtml = `<div class="wb-empty-donors">暂无可吞噬的未锁定单位<br/><span>可在战场点击其他英雄切换主体，或先解锁单位</span></div>`;
    }

    openModal(`
      <div class="wb-root ${recentFx && recentFx.kind === 'fusion' ? 'wb-fusion-shine' : ''}">
        <div class="wb-crown">
          <div class="wb-crown-left">
            ${S.allies.length > 1 ? `<button class="absorb-hero-sw" id="btn-hero-prev" title="上一位英雄">◀</button>` : ''}
            <span class="wb-hero-name">${u.branch ? u.branch.name : u.name}</span>
            <span class="rarity-ribbon grade-${u.grade}">${g.name} ${'★'.repeat(u.star)}</span>
            ${S.allies.length > 1 ? `<button class="absorb-hero-sw" id="btn-hero-next" title="下一位英雄">▶</button>` : ''}
          </div>
          <div class="wb-crown-stats">
            <span>♥${u.maxHp}</span><span>⚔${u.atk}</span><span>⚡${u.spd}</span>
            <button class="wb-close-x" id="btn-close-modal" aria-label="关闭">✕</button>
          </div>
        </div>

        <div class="wb-body">
          <div class="wb-keeper-row">
            <div class="wb-avatar ${recentFx ? 'wb-avatar-pop' : ''}">
              <img src="assets/units/static/${u.sprite}.png?v=20" alt="" />
            </div>
            <div class="wb-keeper-mid">
              <div class="wb-lv-line">
                <span class="wb-lv-now ${recentFx ? 'wb-lv-pop' : ''}">LV.${u.absorbLv}</span>
                ${previewPlusLv > 0 && S.phase === 'prep' ? `<span class="wb-lv-plus">+${previewPlusLv}</span>` : ''}
                ${unitSetBadges}
              </div>
              <div class="wb-exp-bar ${willPromote ? 'will-promote' : ''}">
                ${nextPct > curPct ? `<div class="wb-exp-preview" style="width:${nextPct}%"></div>` : ''}
                <div class="wb-exp-fill" style="width:${curPct}%"></div>
                <div class="wb-exp-txt">${u.star >= 3 ? `LV.${u.absorbLv} · 满星觉醒` : (willPromote ? `★ 吞后触发 ${u.star === 1 ? '2★转职' : '3★觉醒'}! (${u.absorbLv}+${previewPlusLv}/${nextThresh})` : `${u.absorbLv} / ${nextThresh} (${u.star === 1 ? '2★转职' : '3★觉醒'})`)}</div>
              </div>
              ${subHintHtml ? `<div class="wb-hint-line">${subHintHtml}</div>` : ''}
            </div>
            <button class="wb-lock-pill ${u.locked ? 'is-locked' : ''}" id="btn-lock-unit" title="锁定后不会被长按批量吞噬">
              <svg width="11" height="12" viewBox="0 0 12 14" fill="none"><rect x="1.5" y="6" width="9" height="7" rx="1.5" stroke="#f0d598" stroke-width="1.5" fill="${u.locked ? '#d9a441' : 'none'}"/><path d="${u.locked ? 'M3.5 6V4a2.5 2.5 0 0 1 5 0v2' : 'M3.5 6V4a2.5 2.5 0 0 1 5 0'}" stroke="#f0d598" stroke-width="1.5" stroke-linecap="round"/></svg>
              <span>${u.locked ? '已锁' : '锁定'}</span>
            </button>
          </div>

          <div class="wb-slots-row">${runeSocketsHtml}</div>

          <div class="wb-bottom-split">
            <div class="wb-altar-box">${altarHtml}</div>
            <div class="wb-actions">
              ${S.phase === 'prep' ? `
                <button class="wb-btn emerald" id="btn-absorb-convert" ${!activeDonor ? 'disabled' : ''}>
                  <span>转化经验 ${activeDonor ? `+${convertBonus} LV` : ''}</span>
                </button>
                <button class="wb-btn purple ${useHoldBatch ? 'hold-btn' : ''}" id="btn-absorb-purple" ${!activeDonor ? 'disabled' : ''}>
                  <span class="wb-hold-fill" id="wb-hold-fill"></span>
                  <span class="wb-btn-lbl">${purpleLabel}</span>
                </button>
              ` : ''}
              <button class="wb-btn crimson" id="btn-absorb-cancel"><span>${S.phase === 'prep' ? '取消返回' : '关闭'}</span></button>
            </div>
          </div>
        </div>
      </div>
    `, 'absorb-b3-mode');

    // Bind header & cancel
    document.getElementById('btn-close-modal').onclick = closeModal;
    const bCancel = document.getElementById('btn-absorb-cancel');
    if (bCancel) bCancel.onclick = closeModal;

    const hPrev = document.getElementById('btn-hero-prev');
    const hNext = document.getElementById('btn-hero-next');
    if (hPrev && S.allies.length > 1) hPrev.onclick = () => { A.playSfx('click'); openUnitModal(S.allies[(allyIdx - 1 + S.allies.length) % S.allies.length].id); };
    if (hNext && S.allies.length > 1) hNext.onclick = () => { A.playSfx('click'); openUnitModal(S.allies[(allyIdx + 1) % S.allies.length].id); };

    document.getElementById('btn-lock-unit').onclick = () => {
      u.locked = !u.locked;
      A.playSfx('click');
      openUnitModal(u.id, activeDonor ? activeDonor.id : null);
    };

    // Bind direct Fusion button
    const bFus = document.getElementById('btn-trigger-fusion');
    if (bFus && fusionOpt) {
      bFus.onclick = () => {
        if (performFusion(u.id, fusionOpt.partner.id)) {
          if (S.pendingPromotionQueue.length > 0) closeModal();
          else openUnitModal(u.id);
        }
      };
    }

    // Bind direct rune socket [✓] inherit / [+1↑] upgrade / [⇄] replace clicks!
    modalPanel.querySelectorAll('[data-slot-action]').forEach((el) => {
      el.onclick = () => {
        if (!activeDonor || S.phase !== 'prep') return;
        const act = el.getAttribute('data-slot-action');
        if (act === 'inherit') {
          performAbsorb(u.id, activeDonor.id, 'inherit');
        } else if (act === 'replace') {
          const idx = parseInt(el.getAttribute('data-slot-idx'), 10);
          performAbsorb(u.id, activeDonor.id, 'replace', idx);
        }
        if (S.pendingPromotionQueue.length > 0) closeModal();
        else openUnitModal(u.id);
      };
    });

    // Bind mini donor chips (syncs immediately with battlefield arc + parchment bubble!)
    modalPanel.querySelectorAll('[data-donor-id]').forEach((el) => {
      el.onclick = () => {
        const did = parseInt(el.getAttribute('data-donor-id'), 10);
        A.playSfx('click', 0.4, 25, 1.1);
        openUnitModal(u.id, did);
      };
    });

    // Bind Emerald Convert button
    const bCon = document.getElementById('btn-absorb-convert');
    if (bCon && activeDonor) {
      bCon.onclick = () => {
        performAbsorb(u.id, activeDonor.id, 'convert');
        if (S.pendingPromotionQueue.length > 0) closeModal();
        else openUnitModal(u.id);
      };
    }

    // Bind Purple Button: True Hold-to-Absorb when >=2 donors, or Single Inherit when 1 donor
    const bPur = document.getElementById('btn-absorb-purple');
    if (bPur && activeDonor) {
      if (!useHoldBatch) {
        bPur.onclick = () => {
          performAbsorb(u.id, activeDonor.id, canSlotNew || canUpgradeMatch ? 'inherit' : 'convert');
          if (S.pendingPromotionQueue.length > 0) closeModal();
          else openUnitModal(u.id);
        };
      } else {
        let holdFired = false;
        const fillEl = document.getElementById('wb-hold-fill');
        const stepEatOne = () => {
          const curKeeper = S.allies.find((x) => x.id === u.id);
          if (!curKeeper || S.phase !== 'prep' || S.pendingPromotionQueue.length > 0) {
            stopHoldAbsorb();
            if (S.pendingPromotionQueue.length > 0) closeModal();
            else if (curKeeper) openUnitModal(curKeeper.id);
            return;
          }
          const queue = getSortedHoldDonors(curKeeper);
          if (queue.length === 0) {
            stopHoldAbsorb();
            openUnitModal(curKeeper.id);
            return;
          }
          performAbsorb(curKeeper.id, queue[0].id, 'convert');
          if (S.pendingPromotionQueue.length > 0) {
            stopHoldAbsorb();
            closeModal();
            return;
          }
          // Update button counter & header live without tearing down the held pointer!
          const leftCount = getSortedHoldDonors(curKeeper).length;
          const lbl = bPur.querySelector('.wb-btn-lbl');
          if (lbl) lbl.textContent = leftCount > 0 ? `吞噬中... (${leftCount})` : '已吞完!';
          const lvEl = modalPanel.querySelector('.wb-lv-now');
          if (lvEl) lvEl.textContent = `LV.${curKeeper.absorbLv}`;
          const gK = D.GRADES[curKeeper.grade];
          const thr = curKeeper.star === 1 ? gK.promote2 : (curKeeper.star === 2 ? gK.promote3 : 99);
          const expFill = modalPanel.querySelector('.wb-exp-fill');
          if (expFill) expFill.style.width = `${Math.min(100, (curKeeper.absorbLv / thr) * 100)}%`;
          const expTxt = modalPanel.querySelector('.wb-exp-txt');
          if (expTxt) expTxt.textContent = curKeeper.star >= 3 ? `LV.${curKeeper.absorbLv} · 满星觉醒` : `${curKeeper.absorbLv} / ${thr} (${curKeeper.star === 1 ? '2★转职' : '3★觉醒'})`;
          if (leftCount === 0) {
            stopHoldAbsorb();
            setTimeout(() => { if (S.absorbDrawer && S.absorbDrawer.keeperId === u.id) openUnitModal(u.id); }, 120);
          }
        };

        const beginHold = (ev) => {
          ev.preventDefault();
          stopHoldAbsorb();
          holdFired = false;
          S.holdAbsorbActive = true;
          bPur.classList.add('is-holding');
          if (fillEl) {
            fillEl.style.transition = 'width 0.34s linear';
            fillEl.style.width = '100%';
          }
          holdAbsorbTimer = setTimeout(() => {
            holdFired = true;
            stepEatOne();
            holdAbsorbInterval = setInterval(stepEatOne, 235);
          }, 340);
        };
        const endHold = () => {
          const wasHolding = holdFired;
          stopHoldAbsorb();
          bPur.classList.remove('is-holding');
          if (fillEl) {
            fillEl.style.transition = 'width 0.12s ease';
            fillEl.style.width = '0%';
          }
          if (wasHolding) {
            if (S.pendingPromotionQueue.length > 0) closeModal();
            else if (S.absorbDrawer && S.absorbDrawer.keeperId === u.id) openUnitModal(u.id);
          } else {
            // Short tap feedback: remind user to hold for batch absorb
            addFloat(u.x, u.y - 60, '长按不放逐个吞噬未锁单位', '#d9b8ff', 13, { kind: 'event' });
          }
        };
        bPur.addEventListener('pointerdown', beginHold);
        bPur.addEventListener('pointerup', endHold);
        bPur.addEventListener('pointerleave', () => {
          if (holdAbsorbTimer || holdAbsorbInterval) {
            const wasH = holdFired;
            stopHoldAbsorb();
            bPur.classList.remove('is-holding');
            if (fillEl) { fillEl.style.transition = 'none'; fillEl.style.width = '0%'; }
            if (wasH && S.absorbDrawer && S.absorbDrawer.keeperId === u.id) openUnitModal(u.id);
          }
        });
        bPur.addEventListener('pointercancel', () => {
          stopHoldAbsorb();
          bPur.classList.remove('is-holding');
          if (fillEl) { fillEl.style.transition = 'none'; fillEl.style.width = '0%'; }
        });
      }
    }
  }

  function openPromotionModal(unitId) {
    const u = S.allies.find((x) => x.id === unitId);
    if (!u) return;
    const evo = getPromotionEvolution(u, 2);
    const targetCls = evo ? evo.cls : D.ALLY_CLASSES[u.classId];
    const branches = (targetCls && targetCls.branches) || D.ALLY_CLASSES[u.classId].branches;
    const showSprite = targetCls ? targetCls.sprite : u.sprite;
    let chosenIdx = 1 < branches.length ? 1 : 0;

    function render() {
      openModal(`
        <div class="modal-header-overlap">
          <div class="modal-ribbon-title">${evo ? '✦ 破阶蜕变 · 2★ 分支转职' : '兵种晋升 · 2★ 分支转职'}</div>
        </div>
        <div style="display:flex;flex-direction:column;align-items:center">
          <div class="unit-portrait-frame" style="width:72px;height:72px">
            <img src="assets/units/static/${u.sprite}.png?v=20" style="width:50px;height:50px" />
          </div>
          <span class="pill-badge" style="margin-top:-6px;font-size:10.5px;color:#ffe278">${evo ? `${u.name} ⇒ 稀有·${evo.cls.name}` : `1★ ${u.name} · LV.${u.absorbLv}`}</span>
        </div>
        <img class="promo-fork-img" src="assets/ui/ui_promo_fork_arrows.png?v=11" />
        <div class="cards-2" style="gap:8px;margin-bottom:8px">
          ${branches.map((br, i) => `
            <div class="promo-b3-card side-${i} ${chosenIdx === i ? 'selected' : ''}" data-br="${i}">
              <div class="promo-b3-title">${br.name}</div>
              <div class="promo-b3-hero">
                <div style="font-size:10px;color:#ffd859;line-height:1">★★${evo ? ' 蜕变新形态' : ''}</div>
                <img src="assets/units/static/${showSprite}.png?v=20" />
                <span class="pill-badge" style="font-size:9.5px;padding:1px 7px">${br.tag}</span>
              </div>
              <div class="promo-b3-desc">${br.bonusDesc}</div>
            </div>
          `).join('')}
        </div>
        <button class="btn-indie btn-emerald btn-chunky-center" id="btn-confirm-promo">${evo ? `确认蜕变 → ${evo.cls.name}` : '确认转职'}</button>
      `);
      modalPanel.querySelectorAll('[data-br]').forEach((el) => {
        el.onclick = () => { chosenIdx = Number(el.dataset.br); render(); };
      });
      document.getElementById('btn-confirm-promo').onclick = () => {
        if (evo) applyUnitEvolution(u, evo);
        u.star = 2;
        u.branch = branches[chosenIdx];
        recomputeAllAllies();
        u.hp = u.maxHp;
        A.playSfx('levelup', 0.65, 40, 1.15);
        addVfx('shockwave', u.x, u.y - 16, u.x, u.y - 16, evo ? '#6ce4ff' : '#ffe278', 0.50);
        if (evo) addVfx('summon', u.x, u.y, u.x, u.y, '#6ce4ff', 0.62);
        addFloat(u.x, u.y - 60, evo ? `★★ 蜕变 · ${u.name}!` : `★★ ${u.branch.name}!`, '#ffe278', 16, { kind: 'event' });
        const gNow = D.GRADES[u.grade];
        if (u.absorbLv >= gNow.promote3) {
          S.pendingPromotionQueue.push({ id: u.id, tier: 3 });
        }
        closeModal();
      };
    }
    render();
  }

  function openAwakening3Modal(unitId) {
    const u = S.allies.find((x) => x.id === unitId);
    if (!u) return;
    const evo = getPromotionEvolution(u, 3);
    const choices = D.AWAKENINGS_3STAR;
    // Preview which mythic imprint will be awakened if choosing option 0
    const mythicPool = ['meteor', 'earthquake', 'timeless'];
    const pickImpId = mythicPool.find((id) => !u.imprints.some((x) => x.id === id)) || mythicPool[u.id % mythicPool.length];
    const pickImp = D.IMPRINTS[pickImpId];
    let chosenIdx = 0;

    function render() {
      openModal(`
        <div class="modal-header-overlap">
          <div class="modal-ribbon-title">${evo ? (evo.grade === 'prism' ? '★★★ 飞升超阶 · 棱镜觉醒' : '★★★ 破阶蜕变 · 传说觉醒') : '★★★ 终极觉醒 · 满星突破'}</div>
        </div>
        <div style="display:flex;flex-direction:column;align-items:center">
          <div class="unit-portrait-frame" style="width:74px;height:74px;border-color:#ffe278">
            <img src="assets/units/static/${evo ? evo.cls.sprite : u.sprite}.png?v=20" style="width:54px;height:54px" />
          </div>
          <span class="pill-badge" style="margin-top:-6px;font-size:10.5px;color:#ffe482">${evo ? `${u.name} ⇒ ${evo.cls.name}!` : `2★ ${u.branch ? u.branch.name : u.name} · LV.${u.absorbLv}`}</span>
        </div>
        <img class="promo-fork-img" src="assets/ui/ui_promo_fork_arrows.png?v=11" />
        <div class="cards-2" style="gap:8px;margin-bottom:8px">
          ${choices.map((aw, i) => `
            <div class="promo-b3-card side-${i} ${chosenIdx === i ? 'selected' : ''}" data-aw="${i}">
              <div class="promo-b3-title">${aw.name}</div>
              <div class="promo-b3-hero">
                <div style="font-size:11px;color:#ffe278;line-height:1">★★★</div>
                <img src="assets/icons/${i === 0 ? pickImp.icon : 'item_aegis_seal'}.png?v=11" style="width:62px;height:62px" />
                <span class="pill-badge" style="font-size:9px;padding:1px 6px;white-space:nowrap">${aw.tag}</span>
              </div>
              <div class="promo-b3-desc">${i === 0 ? `获得神话印记【${pickImp.name}】+ 额外印记槽 + 全属性+18%` : aw.bonusDesc}</div>
            </div>
          `).join('')}
        </div>
        <button class="btn-indie btn-emerald btn-chunky-center" id="btn-confirm-awaken">${evo ? `确认飞升 → ${evo.cls.name}` : '确认终极觉醒'}</button>
      `);
      modalPanel.querySelectorAll('[data-aw]').forEach((el) => {
        el.onclick = () => { chosenIdx = Number(el.dataset.aw); render(); };
      });
      document.getElementById('btn-confirm-awaken').onclick = () => {
        const aw = choices[chosenIdx];
        if (evo) applyUnitEvolution(u, evo);
        u.star = 3;
        u.awakening = aw;
        if (aw.id === 'mythic_imprint') {
          const ex = u.imprints.find((x) => x.id === pickImpId);
          if (ex) ex.lv = Math.min(5, ex.lv + 1);
          else u.imprints.push({ id: pickImpId, lv: 1 });
        }
        S.echoStacks = (S.echoStacks || 0) + 1;
        recomputeAllAllies();
        u.hp = u.maxHp;
        UI.hitstopT = 0.045;
        triggerShake(9, 0.34);
        A.playSfx(evo && evo.grade === 'prism' ? 'prism_fanfare' : 'levelup', 0.80, 30, 1.22);
        addVfx('summon', u.x, u.y, u.x, u.y, '#ffe278', 0.72);
        addVfx('boss_kill', u.x, u.y - 24, u.x, u.y - 24, '#d58cff', 0.56);
        addFloat(u.x, u.y - 72, evo ? `★★★ 飞升 · ${u.name}!` : `★★★ ${aw.name}!`, '#ffe482', 16, { kind: 'event' });
        if (evo && evo.grade === 'prism') triggerPrismShowcase(u);
        closeModal();
      };
    }
    render();
  }

  function openCoreModal() {
    const avail = D.CORES.filter((c) => !hasCore(c.id));
    const pool = avail.length >= 3 ? avail : D.CORES;
    const leadSet = getPrimarySetId();
    const choices = [];
    // Guarantee at least 1 Core card matches the player's leading Grand Set so continuous builds stay coherent!
    if (leadSet) {
      const matching = pool.filter((c) => Array.isArray(c.sets) && c.sets.includes(leadSet));
      if (matching.length > 0) {
        choices.push(matching[Math.floor(Math.random() * matching.length)]);
      }
    }
    const rest = pool.filter((c) => !choices.some((x) => x.id === c.id)).sort(() => Math.random() - 0.5);
    while (choices.length < 3 && rest.length > 0) choices.push(rest.shift());
    // Put the build-matching core cleanly in the center slot if present
    if (choices.length === 3 && leadSet && choices[0].sets && choices[0].sets.includes(leadSet)) {
      const tmp = choices[1]; choices[1] = choices[0]; choices[0] = tmp;
    }
    const rLabel = { normal: '【普通 核心】', advanced: '【精良 核心】', rare: '【稀有 核心】', legendary: '【传说 核心】' };
    const rShort = { normal: '普通', advanced: '精良', rare: '稀有', legendary: '传说' };
    const btnStyleByRarity = { normal: 'btn-emerald', advanced: 'btn-emerald', rare: 'btn-blue', legendary: 'btn-amber' };
    const glowByRarity = {
      normal: 'rgba(68, 224, 152, 0.72)',
      advanced: 'rgba(68, 224, 152, 0.76)',
      rare: 'rgba(86, 178, 255, 0.8)',
      legendary: 'rgba(255, 204, 62, 0.88)',
    };
    const pitchByRarity = { normal: 1.0, advanced: 1.04, rare: 1.12, legendary: 1.24 };
    const floatColorByRarity = { normal: '#86f6be', advanced: '#86f6be', rare: '#8cd4ff', legendary: '#ffe478' };

    let picked = 1;
    let committing = false;
    const initCore = choices[picked];

    openModal(`
      <div class="modal-header-overlap">
        <div style="text-align:center;margin-bottom:2px">
          <span class="pill-badge core-spin-badge">✦ 第 ${Math.max(1, S.wave - 1)} 波里程碑 · 核心觉醒 ✦</span>
        </div>
        <div class="modal-ribbon-title">符文核心觉醒</div>
      </div>
      <div class="core-sub-hint">
        三选一永久改写流派引擎 · 连续同系选择触发共鸣起飞
      </div>
      <div class="core-b3-row core-card-row">
        <div class="core-stage-halo rarity-${initCore.rarity}" id="core-stage-halo"></div>
        <div class="core-commit-nova" id="core-commit-nova"></div>
        ${choices.map((c, i) => {
          const pv = previewSetDelta({ core: c });
          const up = pv.upgrades[0];
          const add = pv.adds[0];
          let coreSetPill = '';
          if (up) {
            coreSetPill = `<div class="core-set-tag is-upgrade">✨ 激活 ${up.toTier}${up.set.short}!</div>`;
          } else if (add) {
            coreSetPill = `<div class="core-set-tag" style="--set-col:${add.set.color}">${add.set.emoji}${add.set.short} ${add.count}/${add.nextTier}</div>`;
          } else if (c.sets && c.sets.length) {
            const sm = getSetMeta(c.sets[0]);
            if (sm) coreSetPill = `<div class="core-set-tag" style="--set-col:${sm.color}">${sm.emoji}${sm.short}</div>`;
          }
          return `
          <div class="core-b3-card core-awaken-card rarity-${c.rarity} tilt-${i} is-dealing ${picked === i ? 'is-selected' : 'is-dimmed'}" data-core="${i}" style="--deal-delay:${i * 75}ms">
            <div class="core-card-aura"></div>
            <div class="core-card-clip"><div class="core-card-sheen"></div></div>
            <div class="core-card-fx"></div>
            ${coreSetPill}
            <div class="core-b3-inner">
              <div class="core-b3-name">${c.name}</div>
              <div class="core-icon-wrap">
                <div class="core-icon-halo"></div>
                <div class="core-icon-orbit"></div>
                <img src="assets/icons/${c.icon}.png?v=18" />
              </div>
              <div class="core-b3-desc">${c.desc}</div>
            </div>
            <div class="core-b3-banner">${rLabel[c.rarity] || '【符文 核心】'}</div>
            <div class="core-rune-crest">◆</div>
          </div>
        `;
        }).join('')}
      </div>
      <div class="core-preview-line rarity-${initCore.rarity}" id="core-preview-line">
        <div class="core-preview-head">
          <span class="core-preview-tag">${rShort[initCore.rarity] || '核心'}</span>
          <span class="core-preview-name">${initCore.name}</span>
        </div>
        <div class="core-preview-note">${initCore.desc}</div>
      </div>
      <button class="btn-indie ${btnStyleByRarity[initCore.rarity] || 'btn-emerald'} btn-chunky-center core-confirm-btn rarity-${initCore.rarity}" id="btn-confirm-core">觉醒【${initCore.name}】</button>
    `, 'core-modal-panel');

    const cardEls = Array.from(modalPanel.querySelectorAll('[data-core]'));
    const confirmBtn = document.getElementById('btn-confirm-core');
    const previewEl = document.getElementById('core-preview-line');
    const stageHalo = document.getElementById('core-stage-halo');
    const rowEl = modalPanel.querySelector('.core-card-row');

    function clearDealState() {
      cardEls.forEach((cEl) => cEl.classList.remove('is-dealing'));
    }
    const dealTimer = setTimeout(clearDealState, 620);

    function spawnCoreBurst(cardEl, isCommit) {
      const fx = cardEl.querySelector('.core-card-fx');
      if (!fx) return;
      const ring = document.createElement('span');
      ring.className = 'core-tap-ring';
      fx.appendChild(ring);
      if (isCommit) {
        const ring2 = document.createElement('span');
        ring2.className = 'core-tap-ring is-secondary';
        ring2.style.animationDelay = '95ms';
        fx.appendChild(ring2);
        setTimeout(() => ring2.remove(), 700);
      }
      const diamond = document.createElement('span');
      diamond.className = 'core-tap-diamond';
      fx.appendChild(diamond);

      const sparkCount = isCommit ? 12 : 7;
      const radiusMin = isCommit ? 50 : 32;
      const radiusSpan = isCommit ? 38 : 22;
      for (let k = 0; k < sparkCount; k++) {
        const sp = document.createElement('span');
        sp.className = 'core-spark';
        const angle = (Math.PI * 2 * k) / sparkCount + (Math.random() - 0.5) * 0.38;
        const dist = radiusMin + Math.random() * radiusSpan;
        sp.style.setProperty('--sx', `${(Math.cos(angle) * dist).toFixed(1)}px`);
        sp.style.setProperty('--sy', `${(Math.sin(angle) * dist).toFixed(1)}px`);
        sp.style.setProperty('--sd', `${(isCommit ? 0.52 : 0.42) + Math.random() * 0.14}s`);
        fx.appendChild(sp);
        setTimeout(() => sp.remove(), 720);
      }
      setTimeout(() => { ring.remove(); diamond.remove(); }, 620);
    }

    function updatePreview(c) {
      if (!previewEl) return;
      previewEl.classList.remove('rarity-normal', 'rarity-advanced', 'rarity-rare', 'rarity-legendary', 'is-swapping');
      previewEl.classList.add(`rarity-${c.rarity}`);
      const tagEl = previewEl.querySelector('.core-preview-tag');
      const nameEl = previewEl.querySelector('.core-preview-name');
      const noteEl = previewEl.querySelector('.core-preview-note');
      if (tagEl) tagEl.textContent = rShort[c.rarity] || '核心';
      if (nameEl) nameEl.textContent = c.name;
      if (noteEl) noteEl.textContent = c.desc;
      void previewEl.offsetWidth;
      previewEl.classList.add('is-swapping');
    }

    function updateStageHalo(c) {
      if (!stageHalo) return;
      stageHalo.classList.remove('rarity-normal', 'rarity-advanced', 'rarity-rare', 'rarity-legendary');
      stageHalo.classList.add(`rarity-${c.rarity}`);
    }

    cardEls.forEach((el) => {
      el.onclick = () => {
        if (committing) return;
        clearTimeout(dealTimer);
        clearDealState();
        const idx = Number(el.dataset.core);
        const c = choices[idx];
        if (!c) return;

        const isSame = idx === picked;
        picked = idx;

        cardEls.forEach((other, j) => {
          other.classList.remove('is-picking', 'is-repick');
          if (j === picked) {
            other.classList.remove('is-dimmed');
            other.classList.add('is-selected');
          } else {
            other.classList.remove('is-selected');
            other.classList.add('is-dimmed');
          }
        });

        void el.offsetWidth;
        el.classList.add(isSame ? 'is-repick' : 'is-picking');
        spawnCoreBurst(el, false);
        updateStageHalo(c);

        const p = pitchByRarity[c.rarity] || 1.06;
        A.playSfx('click', 0.42, 20, isSame ? p + 0.06 : p);
        if (!isSame) A.playSfx('heal_chime', 0.24, 30, p);

        if (confirmBtn) {
          confirmBtn.textContent = `觉醒【${c.name}】`;
          confirmBtn.classList.remove(
            'btn-emerald', 'btn-blue', 'btn-amber', 'btn-purple',
            'rarity-normal', 'rarity-advanced', 'rarity-rare', 'rarity-legendary',
            'is-bumped'
          );
          confirmBtn.classList.add(btnStyleByRarity[c.rarity] || 'btn-emerald', `rarity-${c.rarity}`);
          void confirmBtn.offsetWidth;
          confirmBtn.classList.add('is-bumped');
        }
        updatePreview(c);
      };
    });

    confirmBtn.onclick = () => {
      if (committing) return;
      const chosen = choices[picked];
      if (!chosen) return;
      committing = true;
      clearTimeout(dealTimer);
      clearDealState();

      const chosenEl = cardEls[picked];
      const commitNova = document.getElementById('core-commit-nova');
      if (commitNova) {
        commitNova.style.setProperty('--core-commit-color', glowByRarity[chosen.rarity] || glowByRarity.rare);
      }
      if (chosenEl && rowEl) {
        const rowRect = rowEl.getBoundingClientRect();
        const cardRect = chosenEl.getBoundingClientRect();
        const dx = (rowRect.left + rowRect.width / 2) - (cardRect.left + cardRect.width / 2);
        chosenEl.style.setProperty('--core-dx', `${dx.toFixed(1)}px`);
      }

      modalPanel.classList.add('is-committing');
      cardEls.forEach((cEl, j) => {
        cEl.classList.remove('is-picking', 'is-repick');
        if (j === picked) {
          cEl.classList.add('is-chosen');
          spawnCoreBurst(cEl, true);
        } else {
          cEl.classList.add('is-discarded');
        }
      });

      A.playSfx('upgrade', 0.45, 20, pitchByRarity[chosen.rarity] || 1.08);

      setTimeout(() => {
        S.cores.push(chosen);
        S.pendingCoreChoice = false;
        if (Array.isArray(chosen.sets) && chosen.sets.length) {
          addSetResonance(chosen.sets, 1, '核心共鸣');
        }
        recomputeAllAllies();
        A.playSfx('levelup', 0.62, 30, pitchByRarity[chosen.rarity] || 1.12);
        if (chosen.rarity === 'legendary') {
          A.playSfx('prism_fanfare', 0.34, 40, 1.05);
        }
        addFloat(360, 760, `✦ 核心觉醒 · ${chosen.name}!`, floatColorByRarity[chosen.rarity] || '#ffe478', 16, { kind: 'event' });
        spawnReelSparks(360, 820, chosen.rarity === 'legendary' ? 18 : 12, floatColorByRarity[chosen.rarity] || '#ffe478');
      }, 210);

      if (chosen.id === 'ban_stamp') {
        setTimeout(() => {
          openBanSymbolModal();
        }, 520);
      } else {
        setTimeout(() => {
          modalBackdrop.classList.add('is-core-exiting');
        }, 340);
        setTimeout(() => {
          closeModal();
        }, 540);
      }
    };
  }

  // Rule-Bending Core Modal: Ban Stamp — permanently banish 1 class symbol from the reels (0 persistent UI clutter!)
  function openBanSymbolModal() {
    const baseSyms = ['paladin', 'ranger', 'spearman', 'wizard', 'knight', 'assassin']
      .filter((id) => !(S.bannedSymbols || []).includes(id));
    if (baseSyms.length <= 2) { closeModal(); return; }
    let sel = baseSyms[0];

    openModal(`
      <div class="modal-header-overlap">
        <div class="modal-ribbon-title">封禁印章 · 压缩轮盘</div>
      </div>
      <div style="text-align:center;font-size:11.5px;color:#dfd4ec;margin-bottom:8px">
        选择 1 个本局不再出现的职业符号（剩余 ${baseSyms.length - 1} 种，三连与融合率暴涨！）
      </div>
      <div class="ban-sym-grid">
        ${baseSyms.map((id) => {
          const sym = D.SYMBOLS[id];
          const isSel = sel === id;
          return `
            <button class="ban-sym-card ${isSel ? 'is-selected' : ''}" data-ban="${id}">
              <img src="assets/icons/${sym.icon}.png?v=18" />
              <span class="ban-sym-name">${sym.name}</span>
              <span class="ban-sym-tag">封禁</span>
            </button>
          `;
        }).join('')}
      </div>
      <button class="btn-indie btn-crimson btn-chunky-center" id="btn-confirm-ban">确认永久封禁【${D.SYMBOLS[sel].name}】</button>
    `, 'core-modal-panel');

    const banEls = Array.from(modalPanel.querySelectorAll('[data-ban]'));
    const confirmBanBtn = document.getElementById('btn-confirm-ban');
    banEls.forEach((el) => {
      el.onclick = () => {
        sel = el.dataset.ban;
        banEls.forEach((o) => o.classList.toggle('is-selected', o.dataset.ban === sel));
        if (confirmBanBtn) confirmBanBtn.textContent = `确认永久封禁【${D.SYMBOLS[sel].name}】`;
        A.playSfx('click', 0.42, 20, 1.04);
      };
    });
    confirmBanBtn.onclick = () => {
      S.bannedSymbols = [...(S.bannedSymbols || []), sel];
      for (let i = 0; i < 9; i++) {
        if (S.grid[i] === sel) S.grid[i] = pickWeightedSymbol();
      }
      syncReelsToGrid(-1, true);
      A.playSfx('boom', 0.42);
      addFloat(360, 810, `已封禁【${D.SYMBOLS[sel].name}】· 轮盘压缩!`, '#ff9494', 16, { kind: 'event' });
      closeModal();
    };
  }

  // Restrained Equivalent-Exchange Fate Event (Wave 4 Pre-Judgment & Wave 7 Pre-Boss ONLY!)
  function openFateEventModal(clearedWave) {
    S.pendingFateEvent = false;
    const isFirst = (clearedWave || 4) % 10 <= 4;
    const realAllies = S.allies.filter((u) => !u.isSummon);
    const gradeRank = { normal: 0, advanced: 1, rare: 2, legendary: 3, prism: 4 };
    const lowestAlly = realAllies.slice().sort((a, b) => (gradeRank[a.grade] - gradeRank[b.grade]) || (a.absorbLv - b.absorbLv))[0] || null;
    const canBlood = S.lives > 1;
    const canForge = realAllies.length >= 2 && !!lowestAlly;
    const enchantCost = S.gold >= 80 ? 80 : 0;
    const nextEnch = !S.centerEnchant ? (isFirst ? 'upgrade' : 'gold') : 'both';
    const enchName = nextEnch === 'upgrade' ? '中心格·升阶' : (nextEnch === 'gold' ? '中心格·镀金' : '中心格·双效');
    const enchDesc = nextEnch === 'upgrade'
      ? '中心格永久附魔：经过连线品质直升一阶！'
      : (nextEnch === 'gold'
          ? '中心格永久附魔：经过中奖额外爆 +25G！'
          : '中心格终极强化：同时触发升阶与 +25G！');

    const cards = [
      {
        id: 'enchant',
        theme: 'enchant',
        title: enchName,
        badge: enchantCost > 0 ? `代价 -${enchantCost}G` : '免费刻印',
        summary: enchantCost > 0 ? `消耗 ${enchantCost}G → ${enchDesc}` : `免费刻印 → ${enchDesc}`,
        icon: 'icon_originite',
        rarity: 'rare',
        desc: enchDesc,
        enabled: true,
      },
      {
        id: 'blood_altar',
        theme: 'blood',
        title: '血之祭坛',
        badge: '代价 -1 生命',
        summary: '献祭 1 点生命 → 立即召唤 1 位传说异化英雄 + 60G',
        icon: 'icon_heart',
        rarity: 'legendary',
        desc: canBlood
          ? '立刻获赠 1 位传说异化英雄 + 60G！'
          : '仅剩 1 生命，无法血祭',
        enabled: canBlood,
      },
      {
        id: 'smith_forge',
        theme: 'forge',
        title: '矮人熔炉',
        badge: lowestAlly ? `献祭 ${lowestAlly.name}` : '需≥2英雄',
        summary: lowestAlly ? `献祭【${lowestAlly.name}】→ 其余全体英雄 +2 LV` : '不足 2 名英雄，无法淬炼',
        icon: 'item_aegis_seal',
        rarity: 'advanced',
        desc: canForge
          ? `献祭最低阶单位，其余全军 +2 LV！`
          : '不足 2 名英雄，无法淬炼',
        enabled: canForge,
      },
    ];

    let picked = 0;
    let committing = false;
    let warnTimer = 0;

    openModal(`
      <div class="modal-header-overlap">
        <div style="text-align:center;margin-bottom:2px">
          <span class="pill-badge" style="font-size:10.5px;color:#ffd878;background:#2a1936">${isFirst ? '审判前夜 · 命运奇遇' : '决战前夕 · 命运奇遇'}</span>
        </div>
        <div class="modal-ribbon-title">命运抉择</div>
      </div>
      <div class="fate-sub-hint">
        等价交换 · 高风险高回报（每局仅遇 2 次）
      </div>
      <div class="core-b3-row fate-card-row">
        <div class="fate-commit-glow" id="fate-commit-glow"></div>
        ${cards.map((c, i) => `
          <div class="core-b3-card fate-card rarity-${c.rarity} theme-${c.theme} tilt-${i} is-dealing ${c.enabled ? (picked === i ? 'is-selected' : 'is-dimmed') : 'is-disabled'}" data-fev="${i}" style="--deal-delay:${i * 80}ms">
            <div class="fate-card-aura"></div>
            <div class="fate-card-clip"><div class="fate-card-sheen"></div></div>
            <div class="fate-card-fx"></div>
            <div class="core-b3-inner">
              <div class="core-b3-name">${c.title}</div>
              <div class="fate-icon-wrap">
                <div class="fate-icon-halo"></div>
                <img src="assets/icons/${c.icon}.png?v=18" />
              </div>
              <div class="core-b3-desc">${c.desc}</div>
            </div>
            <div class="core-b3-banner">${c.badge}</div>
            <div class="fate-seal-pip">✦</div>
          </div>
        `).join('')}
      </div>
      <button class="btn-indie btn-emerald btn-chunky-center fate-confirm-btn theme-${cards[picked].theme}" id="btn-confirm-fev">接受【${cards[picked].title}】</button>
      <div class="fate-preview-line" id="fate-preview-line">${cards[picked].summary}</div>
    `, 'fate-modal-panel');

    const cardEls = Array.from(modalPanel.querySelectorAll('[data-fev]'));
    const confirmBtn = document.getElementById('btn-confirm-fev');
    const previewEl = document.getElementById('fate-preview-line');
    const rowEl = modalPanel.querySelector('.fate-card-row');

    function clearDealState() {
      cardEls.forEach((cEl) => cEl.classList.remove('is-dealing'));
    }
    const dealTimer = setTimeout(clearDealState, 660);

    function spawnFateBurst(cardEl, isCommit) {
      const fx = cardEl.querySelector('.fate-card-fx');
      if (!fx) return;
      const ring = document.createElement('span');
      ring.className = 'fate-tap-ring';
      fx.appendChild(ring);
      if (isCommit) {
        const ring2 = document.createElement('span');
        ring2.className = 'fate-tap-ring';
        ring2.style.animationDelay = '90ms';
        fx.appendChild(ring2);
        setTimeout(() => ring2.remove(), 680);
      }
      const star = document.createElement('span');
      star.className = 'fate-tap-star';
      fx.appendChild(star);

      const sparkCount = isCommit ? 10 : 6;
      const radiusMin = isCommit ? 52 : 34;
      const radiusSpan = isCommit ? 36 : 22;
      for (let k = 0; k < sparkCount; k++) {
        const sp = document.createElement('span');
        sp.className = 'fate-spark';
        const angle = (Math.PI * 2 * k) / sparkCount + (Math.random() - 0.5) * 0.45;
        const dist = radiusMin + Math.random() * radiusSpan;
        sp.style.setProperty('--sx', `${(Math.cos(angle) * dist).toFixed(1)}px`);
        sp.style.setProperty('--sy', `${(Math.sin(angle) * dist).toFixed(1)}px`);
        sp.style.setProperty('--sd', `${(isCommit ? 0.52 : 0.42) + Math.random() * 0.14}s`);
        fx.appendChild(sp);
        setTimeout(() => sp.remove(), 700);
      }
      setTimeout(() => { ring.remove(); star.remove(); }, 600);
    }

    function updatePreviewText(text, isWarn = false) {
      if (!previewEl) return;
      previewEl.textContent = text;
      previewEl.classList.toggle('is-warn', isWarn);
      previewEl.classList.remove('is-swapping');
      void previewEl.offsetWidth;
      previewEl.classList.add('is-swapping');
    }

    cardEls.forEach((el) => {
      el.onclick = () => {
        if (committing) return;
        clearTimeout(dealTimer);
        clearDealState();
        const idx = Number(el.dataset.fev);
        const card = cards[idx];
        if (!card) return;

        if (!card.enabled) {
          el.classList.remove('is-shaking');
          void el.offsetWidth;
          el.classList.add('is-shaking');
          A.playSfx('shield_block', 0.28, 70, 0.86);
          clearTimeout(warnTimer);
          updatePreviewText(card.desc, true);
          warnTimer = setTimeout(() => {
            if (!committing) updatePreviewText(cards[picked].summary, false);
          }, 1500);
          return;
        }

        clearTimeout(warnTimer);
        const isSame = idx === picked;
        picked = idx;

        cardEls.forEach((other, j) => {
          other.classList.remove('is-picking', 'is-repick', 'is-shaking');
          if (!cards[j].enabled) return;
          if (j === picked) {
            other.classList.remove('is-dimmed');
            other.classList.add('is-selected');
          } else {
            other.classList.remove('is-selected');
            other.classList.add('is-dimmed');
          }
        });

        void el.offsetWidth;
        el.classList.add(isSame ? 'is-repick' : 'is-picking');
        spawnFateBurst(el, false);

        A.playSfx('click', 0.42, 20, isSame ? 1.15 : 1.06);
        if (!isSame) A.playSfx('reel_stop', 0.24, 25, 1.24);

        if (confirmBtn) {
          const btnStyleByTheme = { enchant: 'btn-emerald', blood: 'btn-purple', forge: 'btn-amber' };
          confirmBtn.textContent = `接受【${card.title}】`;
          confirmBtn.classList.remove('btn-emerald', 'btn-purple', 'btn-amber', 'theme-enchant', 'theme-blood', 'theme-forge', 'is-bumped');
          confirmBtn.classList.add(btnStyleByTheme[card.theme] || 'btn-emerald', `theme-${card.theme}`);
          void confirmBtn.offsetWidth;
          confirmBtn.classList.add('is-bumped');
        }
        updatePreviewText(card.summary, false);
      };
    });

    function applyFateOutcome(ch) {
      if (ch.id === 'enchant') {
        S.gold = Math.max(0, S.gold - enchantCost);
        S.centerEnchant = nextEnch;
        A.playSfx('levelup', 0.62);
        addFloat(360, 960, `★ ${enchName} 已刻印!`, '#ffe478', 16, { kind: 'event' });
        spawnReelSparks(360, 960, 14, '#ffe478');
      } else if (ch.id === 'blood_altar') {
        S.lives = Math.max(1, S.lives - 1);
        S.gold += 60;
        const pool = ['paladin', 'ranger', 'spearman', 'wizard', 'knight', 'assassin'];
        const sym = pool[Math.floor(Math.random() * pool.length)];
        const hero = spawnAlly(sym, 'legendary');
        A.playSfx('levelup', 0.65);
        triggerShake(7, 0.25);
        addFloat(hero.x, hero.y - 68, `血祭降临 · 传说${hero.name}!`, '#ff8498', 16, { kind: 'event' });
      } else if (ch.id === 'smith_forge' && lowestAlly) {
        const idx = S.allies.findIndex((u) => u.id === lowestAlly.id);
        if (idx >= 0) S.allies.splice(idx, 1);
        for (const u of S.allies) {
          if (u.isSummon) continue;
          const prevLv = u.absorbLv;
          u.absorbLv += 2;
          const gU = D.GRADES[u.grade];
          if (u.star === 1 && prevLv < gU.promote2 && u.absorbLv >= gU.promote2) {
            S.pendingPromotionQueue.push({ id: u.id, tier: 2 });
          } else if (u.star === 2 && prevLv < gU.promote3 && u.absorbLv >= gU.promote3) {
            S.pendingPromotionQueue.push({ id: u.id, tier: 3 });
          }
          addVfx('heal_pillar', u.x, u.y - 10, u.x, u.y - 54, '#ffe278', 0.45);
        }
        recomputeAllAllies();
        A.playSfx('levelup', 0.65);
        addFloat(320, 460, '矮人熔炉 · 全军 +2 LV!', '#ffe278', 17, { kind: 'event' });
      }
    }

    confirmBtn.onclick = () => {
      if (committing) return;
      const ch = cards[picked];
      if (!ch || !ch.enabled) return;
      committing = true;
      clearTimeout(dealTimer);
      clearTimeout(warnTimer);
      clearDealState();

      const chosenEl = cardEls[picked];
      const commitGlow = document.getElementById('fate-commit-glow');
      if (commitGlow) {
        const glowMap = {
          enchant: 'rgba(255, 214, 92, 0.65)',
          blood: 'rgba(255, 70, 102, 0.72)',
          forge: 'rgba(255, 160, 48, 0.68)',
        };
        commitGlow.style.setProperty('--fate-commit-color', glowMap[ch.theme] || glowMap.enchant);
      }
      if (chosenEl && rowEl) {
        const rowRect = rowEl.getBoundingClientRect();
        const cardRect = chosenEl.getBoundingClientRect();
        const dx = (rowRect.left + rowRect.width / 2) - (cardRect.left + cardRect.width / 2);
        chosenEl.style.setProperty('--fate-dx', `${dx.toFixed(1)}px`);
      }

      modalPanel.classList.add('is-committing');
      cardEls.forEach((cEl, j) => {
        cEl.classList.remove('is-picking', 'is-repick', 'is-shaking');
        if (j === picked) {
          cEl.classList.add('is-chosen');
          spawnFateBurst(cEl, true);
        } else {
          cEl.classList.add('is-discarded');
        }
      });

      A.playSfx('reel_stop', 0.42, 20, 0.94);

      setTimeout(() => {
        applyFateOutcome(ch);
      }, 230);

      setTimeout(() => {
        modalBackdrop.classList.add('is-fate-exiting');
      }, 340);

      setTimeout(() => {
        closeModal();
      }, 540);
    };
  }

  // ===== Comeback Pivot Modal (【背水转机】 — Real penalty met with real tactical redemption!) =====
  function getComebackTargetSet() {
    const syn = getActiveSynergies();
    const details = Object.values(syn.setDetails || {});
    // Prefer set closest to next tier (3/4 or 5/6 or 1/2), tie-break by highest count
    details.sort((a, b) => {
      const remA = a.nextTier - a.count;
      const remB = b.nextTier - b.count;
      if (a.count > 0 && b.count === 0) return -1;
      if (b.count > 0 && a.count === 0) return 1;
      if (remA !== remB) return remA - remB;
      return b.count - a.count;
    });
    return details[0] || (D.SETS && D.SETS[0]) || null;
  }

  function applyComebackOption(optId) {
    S.pendingComeback = false;
    const isCritical = S.lives <= 2;
    const targetSet = getComebackTargetSet();
    const tId = targetSet ? targetSet.id : 'arcane';
    const tName = targetSet ? targetSet.name : '主力流派';

    if (optId === 'targeted_link') {
      const essGain = isCritical ? 3 : 2;
      S.essence += essGain;
      refreshShopOffer(tId);
      addSetResonance([tId], 1, '背水补链');
      recomputeAllAllies();
      A.playSfx('levelup', 0.58, 30, 1.12);
      addFloat(360, 400, `🔗 定向补链 · ${tName}商店刷新 +${essGain}精华!`, '#7be8ff', 16, { kind: 'event', screenSpace: true });
      return true;
    }

    if (optId === 'reforge_pivot') {
      const realAllies = S.allies.filter((u) => !u.isSummon);
      const offSet = realAllies
        .filter((u) => !getUnitSets(u).includes(tId))
        .sort((a, b) => (a.star - b.star) || (a.absorbLv - b.absorbLv))[0];
      const setClassPool = {
        arcane: ['necromancer', 'archpriest', 'gryphon_rider', 'leg_venom_hunter'],
        holy: ['dwarf_bulwark', 'archpriest', 'leg_spartan', 'leg_seraph_guard'],
        inferno: ['dwarf_cannoneer', 'dragon_halberdier', 'leg_pyromancer', 'leg_centaur'],
        blood: ['berserker', 'leg_shadow_ninja', 'leg_venom_hunter', 'leg_centaur'],
        gambler: ['jester_chaos', 'prism_ranger', 'prism_wizard'],
      };
      const pool = setClassPool[tId] || setClassPool.arcane;
      const newCid = pool[Math.floor(Math.random() * pool.length)];
      const newCls = D.ALLY_CLASSES[newCid];
      if (offSet && newCls) {
        offSet.classId = newCid;
        offSet.name = newCls.name;
        offSet.sprite = newCls.sprite;
        ensureUnitAssets(offSet.sprite);
        offSet.scale = newCls.scale || 1;
        offSet.grade = newCls.isPrismClass ? 'prism' : (newCls.isLegendaryClass ? 'legendary' : 'rare');
        offSet.absorbLv = Math.max(offSet.absorbLv + 2, 3);
        if (newCls.imprint && !offSet.imprints.some((im) => im.id === newCls.imprint.id)) {
          offSet.imprints.push({ id: newCls.imprint.id, lv: 1 });
        }
        addSetResonance([tId], 2, '断腕重铸');
        recomputeAllAllies();
        offSet.hp = offSet.maxHp;
        addVfx('fusion_nova', offSet.x, offSet.y - 20, offSet.x, offSet.y - 20, '#d58cff', 0.65);
        A.playSfx('prism_fanfare', 0.55, 30, 1.08);
        addFloat(offSet.x, offSet.y - 64, `🔄 重铸 → ${offSet.name} +2LV!`, '#ffe478', 16, { kind: 'event' });
      } else {
        // Already clean board -> upgrade top carry +3LV & +50G!
        const top = realAllies.sort((a, b) => (b.star - a.star) || (b.absorbLv - a.absorbLv))[0];
        if (top) {
          top.absorbLv += 3;
          const gTop = D.GRADES[top.grade];
          if (top.star === 1 && top.absorbLv >= gTop.promote2) S.pendingPromotionQueue.push({ id: top.id, tier: 2 });
          else if (top.star === 2 && top.absorbLv >= gTop.promote3) S.pendingPromotionQueue.push({ id: top.id, tier: 3 });
        }
        S.gold += 50;
        addSetResonance([tId], 2, '背水淬炼');
        recomputeAllAllies();
        A.playSfx('upgrade', 0.58, 30, 1.12);
        addFloat(360, 400, '🔥 背水淬炼 · 主核 +3LV & +50G!', '#ffe478', 16, { kind: 'event', screenSpace: true });
      }
      return true;
    }

    // golden_gambit
    const nudgeAdd = isCritical ? 3 : 2;
    const goldAdd = isCritical ? 60 : 40;
    S.goldenReady = true;
    S.goldenCharge = getGoldenChargeMax();
    S.freeNudges = (S.freeNudges || 0) + nudgeAdd;
    S.gold += goldAdd;
    A.playSfx('jackpot', 0.55, 30, 1.08);
    spawnReelSparks(666, 892, 14, '#ffe478');
    addFloat(360, 760, `★ 黄金拉杆满能 +${nudgeAdd}推格 +${goldAdd}G!`, '#ffe478', 16, { kind: 'event' });
    return true;
  }

  function openComebackModal() {
    if (S.phase !== 'prep') return;
    const isCritical = S.lives <= 2;
    const targetSet = getComebackTargetSet();
    const tName = targetSet ? `${targetSet.emoji}${targetSet.short}` : '主力流派';
    const coachTxt = S.comebackReason || getDefeatCoachTip();
    const realAllies = S.allies.filter((u) => !u.isSummon);
    const offSet = targetSet
      ? realAllies.filter((u) => !getUnitSets(u).includes(targetSet.id)).sort((a, b) => (a.star - b.star) || (a.absorbLv - b.absorbLv))[0]
      : null;

    const cards = [
      {
        id: 'targeted_link',
        theme: 'enchant',
        rarity: 'rare',
        title: '定向补链',
        icon: 'item_peddler',
        badge: `+${isCritical ? 3 : 2} 精华 · 必出${tName}`,
        desc: `立刻刷新商店必出${tName}核心装备，赠 +${isCritical ? 3 : 2} 精华并叠加共鸣！`,
      },
      {
        id: 'reforge_pivot',
        theme: 'blood',
        rarity: 'legendary',
        title: offSet ? '断腕重铸' : '背水淬炼',
        icon: 'item_evolution_stone',
        badge: offSet ? `重铸 ${offSet.name}` : '主核 +3LV · +50G',
        desc: offSet
          ? `将【${offSet.name}】重铸为${tName}高阶英雄(+2LV)，直接掰正流派！`
          : `阵容纯度极高！最高核心直接 +3 LV、+50G 并叠 2 层共鸣！`,
      },
      {
        id: 'golden_gambit',
        theme: 'forge',
        rarity: 'advanced',
        title: '黄金一搏',
        icon: 'core_x2_lever',
        badge: `满黄金杆 +${isCritical ? 3 : 2}推格`,
        desc: `立刻充满黄金拉杆 + 赠 ${isCritical ? 3 : 2} 次免费推格 + ${isCritical ? 60 : 40}G，靠操作搏大满贯！`,
      },
    ];

    let picked = 0;
    let committing = false;

    openModal(`
      <div class="modal-header-overlap">
        <div style="text-align:center;margin-bottom:2px">
          <span class="pill-badge" style="font-size:10.5px;color:#ff9e9e;background:#3a1624">${isCritical ? '🔥 残血绝境 · 翻盘筹码升级!' : '⚠️ 战败纠偏 · 抓住翻盘机会'}</span>
        </div>
        <div class="modal-ribbon-title">背水转机</div>
      </div>
      <div class="fate-sub-hint" style="color:#ffd89a;font-weight:700">
        ${coachTxt}
      </div>
      <div class="core-b3-row fate-card-row">
        <div class="fate-commit-glow" id="fate-commit-glow"></div>
        ${cards.map((c, i) => `
          <div class="core-b3-card fate-card rarity-${c.rarity} theme-${c.theme} tilt-${i} is-dealing ${picked === i ? 'is-selected' : 'is-dimmed'}" data-cb="${i}" style="--deal-delay:${i * 75}ms">
            <div class="fate-card-aura"></div>
            <div class="fate-card-clip"><div class="fate-card-sheen"></div></div>
            <div class="fate-card-fx"></div>
            <div class="core-b3-inner">
              <div class="core-b3-name">${c.title}</div>
              <div class="fate-icon-wrap">
                <div class="fate-icon-halo"></div>
                <img src="assets/icons/${c.icon}.png?v=18" />
              </div>
              <div class="core-b3-desc">${c.desc}</div>
            </div>
            <div class="core-b3-banner">${c.badge}</div>
            <div class="fate-seal-pip">✦</div>
          </div>
        `).join('')}
      </div>
      <button class="btn-indie btn-amber btn-chunky-center fate-confirm-btn theme-${cards[picked].theme}" id="btn-confirm-cb">选择【${cards[picked].title}】</button>
    `, 'fate-modal-panel');

    const cardEls = Array.from(modalPanel.querySelectorAll('[data-cb]'));
    const confirmBtn = document.getElementById('btn-confirm-cb');
    const clearDeal = () => cardEls.forEach((el) => el.classList.remove('is-dealing'));
    const dealT = setTimeout(clearDeal, 550);

    cardEls.forEach((el) => {
      el.onclick = () => {
        if (committing) return;
        clearTimeout(dealT);
        clearDeal();
        picked = Number(el.dataset.cb);
        cardEls.forEach((o, j) => {
          o.classList.toggle('is-selected', j === picked);
          o.classList.toggle('is-dimmed', j !== picked);
        });
        A.playSfx('click', 0.42, 20, 1.06);
        if (confirmBtn) confirmBtn.textContent = `选择【${cards[picked].title}】`;
      };
    });

    if (confirmBtn) {
      confirmBtn.onclick = () => {
        if (committing) return;
        committing = true;
        clearTimeout(dealT);
        clearDeal();
        const chosen = cards[picked];
        applyComebackOption(chosen.id);
        closeModal();
        if (chosen.id === 'targeted_link') openShopModal();
      };
    }
  }

  function openShopModal() {
    if (S.phase !== 'prep') return;
    const bonuses = window.KR_META ? window.KR_META.getBonuses() : { shopRerollDiscount: 0, sellRefundRate: 0.5, legendBoost: false };
    const rerollCost = Math.max(1, 1 + S.shopRerolls - (bonuses.shopRerollDiscount || 0));
    const goldEssCost = Math.min(640, 240 + (S.shopGoldBuys || 0) * 80);
    const sellRate = bonuses.sellRefundRate || 0.5;
    const rarityLabel = { normal: '普通', advanced: '优秀', rare: '稀有', legendary: '传奇' };
    const nextRefresh = 1;
    const maxBag = S.maxItems || 6;
    const slotCount = Math.max(3, Math.min(maxBag, S.items.length + (S.items.length < 3 ? 0 : 1)));
    const slotsHtml = Array.from({ length: slotCount }).map((_, i) => {
      const it = S.items[i];
      if (!it) return `<div class="shop-b3-slot" style="cursor:default;opacity:0.75"></div>`;
      return `<div class="shop-b3-slot" data-sell="${i}" title="${it.name}（点击出售返还 ${Math.max(1, Math.round(it.cost * sellRate))} 精华）"><img src="assets/icons/${it.icon}.png?v=7" /></div>`;
    }).join('');

    openModal(`
      <div class="shop-b3-root">
        <div class="shop-b3-title">军需商店</div>
        <div class="shop-b3-essence"><img src="assets/icons/icon_essence.png?v=7" /> ${S.essence}</div>
        <div class="shop-b3-refresh-hint">${nextRefresh}波后自动刷新</div>
        <button class="shop-b3-close-hit" id="btn-close-modal" aria-label="关闭"></button>
        <div class="shop-b3-cards">
          ${S.shopOffer.map((it, idx) => {
            const pv = (!it.bought && !it.consumable && it.sets && it.sets.length) ? previewSetDelta({ item: it }) : null;
            const up = pv && pv.upgrades[0];
            const add = pv && pv.adds[0];
            let setChipHtml = '';
            if (up) {
              setChipHtml = `<div class="shop-set-chip is-upgrade">✨ 激活${up.toTier}${up.set.short}!</div>`;
            } else if (add) {
              setChipHtml = `<div class="shop-set-chip" style="--set-col:${add.set.color}">${add.set.emoji}${add.set.short} ${add.count}/${add.nextTier}</div>`;
            } else if (it.sets && it.sets.length) {
              const sm = getSetMeta(it.sets[0]);
              if (sm) setChipHtml = `<div class="shop-set-chip" style="--set-col:${sm.color}">${sm.emoji}${sm.short}</div>`;
            }
            return `
            <div class="shop-b3-card rarity-${it.rarity} ${up ? 'is-set-upgrade' : ''}" style="opacity:${it.bought ? 0.45 : 1}">
              <div class="shop-b3-card-badge">${rarityLabel[it.rarity] || '普通'}</div>
              ${setChipHtml}
              <div class="shop-b3-card-body">
                <img src="assets/icons/${it.icon}.png?v=7" />
                <div class="shop-b3-card-name">${it.name}</div>
                <div class="shop-b3-card-desc">${it.desc}</div>
              </div>
              <button class="shop-b3-buy-hit" data-buy="${idx}" ${it.bought || S.essence < it.cost || (!it.consumable && S.items.length >= maxBag) ? 'disabled' : ''}>
                ${it.bought ? '已购' : `<img src="assets/icons/icon_essence.png?v=7" /> ${it.cost}`}
              </button>
            </div>
          `;
          }).join('')}
        </div>
        <div class="shop-b3-actions">
          <button class="shop-b3-reroll" id="btn-reroll-shop" ${S.essence < rerollCost ? 'disabled' : ''}>
            ↻ 刷新 (<img src="assets/icons/icon_essence.png?v=7" /> ${rerollCost})
          </button>
          <button class="shop-b3-alchemy" id="btn-gold-essence" ${S.gold < goldEssCost ? 'disabled' : ''} title="消耗多余金币炼成 2 点精华（每次递增 +80G）">
            <img src="assets/icons/icon_gold.png?v=7" /> ${goldEssCost} → +2 <img src="assets/icons/icon_essence.png?v=7" />
          </button>
        </div>
        <div class="shop-b3-equip-title">已装备道具 ${S.items.length}/${maxBag}</div>
        <div class="shop-b3-slots">${slotsHtml}</div>
        <div class="shop-b3-sell-hint">点击出售返还${Math.round(sellRate * 100)}%</div>
      </div>
    `, 'shop-b3-mode');

    document.getElementById('btn-close-modal').onclick = closeModal;
    modalPanel.querySelectorAll('[data-buy]').forEach((btn) => {
      btn.onclick = () => {
        const it = S.shopOffer[Number(btn.dataset.buy)];
        if (!it || it.bought || S.essence < it.cost || (!it.consumable && S.items.length >= maxBag)) return;
        if (it.unique && countItem(it.id) > 0) {
          addFloat(360, 420, '唯一道具已持有，不可重复装备!', '#ff9696', 15, { kind: 'event' });
          return;
        }
        // Consumable 1: Evolution Stone (in-place upgrade of any base hero to Rare Elite Variant!)
        if (it.id === 'evolution_stone') {
          const candidates = S.allies.filter((u) => !u.isSummon && (u.grade === 'normal' || u.grade === 'advanced') && D.ELITE_UPGRADE_MAP && D.ELITE_UPGRADE_MAP[getUnitFamily(u.classId)]);
          if (candidates.length === 0) {
            addFloat(360, 420, '场上暂无可进化的普通/进阶基础英雄!', '#ff9696', 15, { kind: 'event' });
            return;
          }
          S.essence -= it.cost;
          it.bought = true;
          updateQuestProgress('q_buy', 1);
          A.playSfx('gold', 0.5);
          openEvolutionStoneModal();
          return;
        }
        // Consumable 2: Mythic Scroll (catalyze instant cross-class Mythic Fusion OR air-drop missing partner!)
        if (it.id === 'mythic_scroll') {
          S.essence -= it.cost;
          it.bought = true;
          updateQuestProgress('q_buy', 1);
          A.playSfx('levelup', 0.65);
          executeMythicScroll();
          return;
        }
        S.essence -= it.cost;
        it.bought = true;
        S.items.push({ ...it });
        updateQuestProgress('q_buy', 1);
        if (Array.isArray(it.sets) && it.sets.length) {
          addSetResonance(it.sets, 1, '装备共鸣');
        }
        recomputeAllAllies();
        if (it.id === 'jester_mask') {
          if (!S.jesterUsedThisWave) {
            S.jesterCharges = 1;
            addFloat(360, 740, S.spinsInWave > 0 ? '获得点化小丑 (1次)!' : '小丑面具就绪 · 拉杆后可点化!', '#ffe278', 16, { kind: 'event' });
          } else {
            S.jesterCharges = 0;
            addFloat(360, 740, '本波点化已使用，下波恢复!', '#cfc8dc', 15, { kind: 'event' });
          }
        } else if (it.id === 'lucky_charm' && !S.goldenReady) {
          const gMaxS = getGoldenChargeMax();
          S.goldenCharge = Math.min(gMaxS, (S.goldenCharge || 0) + 1);
          if (S.goldenCharge >= gMaxS) S.goldenReady = true;
          addFloat(650, 880, S.goldenReady ? '招财符 · 黄金拉杆就绪!' : `黄金拉杆充能 ${S.goldenCharge}/${gMaxS}`, '#ffe478', 14, { kind: 'event' });
        }
        A.playSfx('gold', 0.5);
        openShopModal();
      };
    });
    document.getElementById('btn-reroll-shop').onclick = () => {
      if (S.essence < rerollCost) return;
      S.essence -= rerollCost;
      const nextCnt = S.shopRerolls + 1;
      refreshShopOffer();
      S.shopRerolls = nextCnt;
      A.playSfx('click');
      openShopModal();
    };
    document.getElementById('btn-gold-essence').onclick = () => {
      if (S.gold < goldEssCost) return;
      S.gold -= goldEssCost;
      S.essence += 2;
      S.shopGoldBuys = (S.shopGoldBuys || 0) + 1;
      A.playSfx('gold', 0.55);
      addFloat(360, 260, `金币炼金 +2 精华!`, '#7be8ff', 17, { screenSpace: true });
      openShopModal();
    };
    modalPanel.querySelectorAll('[data-sell]').forEach((el) => {
      el.onclick = () => {
        const idx = Number(el.dataset.sell);
        const [removed] = S.items.splice(idx, 1);
        if (removed) {
          S.essence += Math.max(1, Math.round(removed.cost * sellRate));
          if (removed.id === 'jester_mask') {
            S.jesterCharges = Math.min(S.jesterCharges || 0, countItem('jester_mask'));
            if (S.jesterCharges <= 0) S.jesterMode = false;
          }
          recomputeAllAllies();
          A.playSfx('gold', 0.4);
          openShopModal();
        }
      };
    });
  }

  // Shop Consumable 1: Evolution Stone Modal (evolves any eligible hero +1 tier within wave allowance & preserves 2★ branch re-pick!)
  function openEvolutionStoneModal() {
    const w = S.wave || 1;
    const options = [];
    for (const u of S.allies) {
      if (u.isSummon) continue;
      const curCls = D.ALLY_CLASSES[u.classId];
      if (!curCls || curCls.isFusion || curCls.isPrismClass || curCls.isJesterUnit) continue;
      const fam = getUnitFamily(u.classId);
      if (u.grade === 'normal' || u.grade === 'advanced') {
        const mapped = D.ELITE_UPGRADE_MAP && D.ELITE_UPGRADE_MAP[fam];
        const targets = Array.isArray(mapped) ? mapped : (mapped ? [mapped] : []);
        for (const targetId of targets) {
          if (D.ALLY_CLASSES[targetId]) options.push({ key: `${u.id}:${targetId}`, unit: u, targetId, targetGrade: 'rare' });
        }
      } else if (u.grade === 'rare' && w >= 5) {
        const targetId = D.LEGENDARY_CLASS_MAP && D.LEGENDARY_CLASS_MAP[fam];
        if (targetId && D.ALLY_CLASSES[targetId]) options.push({ key: `${u.id}:${targetId}`, unit: u, targetId, targetGrade: 'legendary' });
      } else if (u.grade === 'legendary' && w >= 8) {
        const targetId = D.PRISM_CLASS_MAP && D.PRISM_CLASS_MAP[fam];
        if (targetId && D.ALLY_CLASSES[targetId]) options.push({ key: `${u.id}:${targetId}`, unit: u, targetId, targetGrade: 'prism' });
      }
    }
    if (options.length === 0) {
      S.essence += 4;
      addFloat(360, 420, '当前波次暂无可升阶英雄，返还 4 精华', '#ffe278', 16, { screenSpace: true });
      closeModal();
      return;
    }
    let selKey = options[0].key;
    function render() {
      const selOpt = options.find((o) => o.key === selKey) || options[0];
      const nextCls = D.ALLY_CLASSES[selOpt.targetId];
      openModal(`
        <div class="modal-header-overlap">
          <div class="modal-ribbon-title">异化进化石 · 就地跃阶</div>
        </div>
        <div style="text-align:center;font-size:11.5px;color:#dfd4ec;margin-bottom:8px">
          选择 1 名英雄跃升 1 阶新兵种（保留等级、星级与印记；已 2★ 将重选新分支！）
        </div>
        <div style="display:flex;flex-direction:column;gap:7px;max-height:230px;overflow-y:auto;margin-bottom:10px">
          ${options.map((opt) => {
            const u = opt.unit;
            const targetCls = D.ALLY_CLASSES[opt.targetId];
            const isSel = opt.key === selOpt.key;
            return `
              <button data-evo="${opt.key}" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border-radius:12px;border:2px solid ${isSel ? '#6ce4ff' : '#55486b'};background:${isSel ? 'rgba(34,76,120,0.65)' : 'rgba(32,24,46,0.88)'};color:#fff2dc;cursor:pointer">
                <div style="display:flex;align-items:center;gap:6px">
                  <img src="assets/units/static/${u.sprite}.png?v=20" style="width:42px;height:42px;object-fit:contain" />
                  <div style="text-align:left">
                    <div style="font-size:12px;font-weight:900">${u.name} <span style="color:#ffd866">LV.${u.absorbLv}</span></div>
                    <div style="font-size:10px;color:#b8acc8">${D.GRADES[u.grade].name}</div>
                  </div>
                </div>
                <span style="font-size:16px;font-weight:900;color:#7be8ff">⇒</span>
                <div style="display:flex;align-items:center;gap:6px">
                  <div style="text-align:right">
                    <div style="font-size:12px;font-weight:900;color:${D.GRADES[opt.targetGrade].color}">${targetCls.name}</div>
                    <div style="font-size:10px;color:#7be88e">${D.GRADES[opt.targetGrade].name} · ${targetCls.tacticalTag || '异化'}</div>
                  </div>
                  <img src="assets/units/static/${targetCls.sprite}.png?v=20" style="width:46px;height:46px;object-fit:contain" />
                </div>
              </button>
            `;
          }).join('')}
        </div>
        <button class="btn-indie btn-emerald btn-chunky-center" id="btn-confirm-evo">确认进化 → ${nextCls.name}</button>
      `);
      modalPanel.querySelectorAll('[data-evo]').forEach((el) => {
        el.onclick = () => { selKey = el.dataset.evo; A.playSfx('click'); render(); };
      });
      document.getElementById('btn-confirm-evo').onclick = () => {
        const u = S.allies.find((x) => x.id === selOpt.unit.id);
        if (u) {
          const tCls = D.ALLY_CLASSES[selOpt.targetId];
          applyUnitEvolution(u, { grade: selOpt.targetGrade, classId: selOpt.targetId, cls: tCls });
          if (u.star >= 2) {
            u.branch = null;
            S.pendingPromotionQueue.push({ id: u.id, tier: 2 });
          }
          recomputeAllAllies();
          u.hp = u.maxHp;
          A.playSfx(selOpt.targetGrade === 'prism' ? 'prism_fanfare' : 'levelup', 0.68);
          triggerShake(6, 0.24);
          addVfx('summon', u.x, u.y, u.x, u.y, D.GRADES[selOpt.targetGrade].color, 0.58);
          addFloat(u.x, u.y - 64, `✦ 进化成功 · ${u.name}!`, D.GRADES[selOpt.targetGrade].color, 17, { kind: 'event' });
          if (selOpt.targetGrade === 'prism') triggerPrismShowcase(u);
        }
        closeModal();
      };
    }
    render();
  }

  // Shop Consumable 2: Mythic Scroll (W5+ with >=1 2★ Mid-Tier Elite + LV4+ partner -> free Mythic Fusion +1LV; else airdrops matching partner!)
  function executeMythicScroll() {
    const realAllies = S.allies.filter((u) => !u.isSummon && !(D.ALLY_CLASSES[u.classId] && D.ALLY_CLASSES[u.classId].isFusion) && u.classId !== 'prism_paladin');
    for (const rec of (D.FUSION_RECIPES || [])) {
      const unitA = realAllies.find((u) => getUnitFamily(u.classId) === rec.a);
      const unitB = realAllies.find((u) => u.id !== (unitA && unitA.id) && getUnitFamily(u.classId) === rec.b);
      if (unitA && unitB && isPairEligibleForFusion(unitA, unitB, { fromScroll: true })) {
        const ok = performFusion(unitA.id, unitB.id, { fromScroll: true, bonusLv: 1 });
        if (ok) {
          addFloat(unitA.x, unitA.y - 78, `📜 神话契约催化 · ${unitA.name} (+1LV)!`, '#ffe478', 17, { kind: 'event' });
          closeModal();
          return { mode: 'fused', hero: unitA };
        }
      }
    }
    const anchor = realAllies.slice().sort((a, b) => (b.star - a.star) || (b.absorbLv - a.absorbLv))[0];
    let spawnFam = 'wizard';
    let targetName = '圣焰大魔导师';
    if (anchor) {
      const aFam = getUnitFamily(anchor.classId);
      const rec = (D.FUSION_RECIPES || []).find((r) => r.a === aFam || r.b === aFam);
      if (rec) {
        spawnFam = rec.a === aFam ? rec.b : rec.a;
        targetName = rec.name;
      }
    }
    const partner = spawnAlly(spawnFam, 'advanced');
    addFloat(partner.x, partner.y - 68, `📜 契约空投搭档 · 可合【${targetName}】!`, '#ffe278', 16, { kind: 'event' });
    closeModal();
    return { mode: 'airdrop', hero: partner, targetName };
  }

  function openQuestModal() {
    if (S.phase !== 'prep') return;
    const barGrad = {
      C: 'linear-gradient(90deg, #3da85a, #7be88e)',
      B: 'linear-gradient(90deg, #2e84d6, #6ec8ff)',
      A: 'linear-gradient(90deg, #d8962a, #ffe278)',
    };
    const rowTops = [
      { lbl: 29.5, desc: 18.8, bar: 25.4, btn: 24.0 },
      { lbl: 51.1, desc: 40.4, bar: 47.0, btn: 45.6 },
      { lbl: 72.5, desc: 62.0, bar: 68.5, btn: 67.1 },
    ];
    openModal(`
      <div class="quest-b3-root">
        <button class="quest-b3-close-hit" id="btn-close-modal" aria-label="关闭"></button>
        <div class="quest-b3-title">命运石任务</div>
        <div class="quest-b3-orig">${S.originite}</div>
        ${S.quests.slice(0, 3).map((q, idx) => {
          const ready = q.progress >= q.target && !q.claimed;
          const pct = Math.min(100, Math.round((q.progress / q.target) * 100));
          const rt = rowTops[idx] || rowTops[0];
          const barW = (ready || q.claimed) ? 33.5 : 53.6;
          return `
            <div class="quest-b3-gem-lbl grade-${q.grade}" style="top:${rt.lbl}%">${q.stone}</div>
            <div class="quest-b3-desc" style="top:${rt.desc}%">${q.desc}</div>
            <div class="quest-b3-bar-track" style="top:${rt.bar}%;width:${barW}%">
              <div class="quest-b3-bar-fill" style="width:${pct}%;background:${barGrad[q.grade] || barGrad.C}"></div>
              <div class="quest-b3-bar-txt">${q.progress}/${q.target}</div>
            </div>
            ${q.claimed
              ? `<div class="quest-b3-claimed" style="top:${rt.btn}%">已领取</div>`
              : ready
                ? `<button class="quest-b3-claim-btn" data-claim="${q.id}" style="top:${rt.btn}%">领取召唤!</button>`
                : ''}
          `;
        }).join('')}
        <div class="quest-b3-scroll-title">源石摊位</div>
        <button class="quest-b3-buy-btn ${S.originite < 20 ? 'is-disabled' : ''}" id="btn-buy-stone" ${S.originite < 20 ? 'disabled' : ''} title="消耗 20 源石直接召唤 1 名稀有以上英雄">
          <img src="assets/icons/icon_originite.png?v=14" />
          <span>20 购买</span>
        </button>
      </div>
    `, 'quest-b3-mode');
    document.getElementById('btn-close-modal').onclick = closeModal;
    modalPanel.querySelectorAll('[data-claim]').forEach((btn) => {
      btn.onclick = () => {
        const qIdx = S.quests.findIndex((x) => x.id === btn.dataset.claim && !x.claimed && x.progress >= x.target);
        if (qIdx === -1) return;
        const q = S.quests[qIdx];
        const pool = ['paladin', 'ranger', 'spearman', 'wizard', 'knight', 'assassin'];
        spawnAlly(pool[Math.floor(Math.random() * pool.length)], q.minGrade);
        // GDD §4.3: Immediately cycle a fresh Fate Stone quest of the same grade!
        const gradePool = (D.QUEST_POOL && D.QUEST_POOL[q.grade]) || [q];
        const nextSeq = ((q.seq || 0) + 1) % gradePool.length;
        S.quests[qIdx] = { ...gradePool[nextSeq], progress: 0, claimed: false, seq: nextSeq };
        A.playSfx('levelup', 0.6);
        closeModal();
        addFloat(360, 260, `${q.stone}召唤完成 · 已刷新新任务!`, '#ffe278', 14, { kind: 'event' });
      };
    });
    const bBuy = document.getElementById('btn-buy-stone');
    if (bBuy) {
      bBuy.onclick = () => {
        if (S.originite < 20) return;
        S.originite -= 20;
        const pool = ['paladin', 'ranger', 'spearman', 'wizard', 'knight', 'assassin'];
        spawnAlly(pool[Math.floor(Math.random() * pool.length)], 'rare');
        A.playSfx('upgrade', 0.52, 35);
        closeModal();
      };
    }
  }

  function openDpsModal(activeTab = 'dmg') {
    const fieldMap = { dmg: 'damageDealt', tank: 'damageTaken', heal: 'healingDone' };
    const field = fieldMap[activeTab] || 'damageDealt';
    const sorted = S.allies.slice().sort((a, b) => (b[field] || 0) - (a[field] || 0));
    const total = Math.max(1, sorted.reduce((acc, u) => acc + (u[field] || 0), 0));
    const rankColors = ['#f4c552', '#4bc5f2', '#6ee084', '#9aa8c7'];
    const rankGrads = [
      'linear-gradient(90deg, #d8962a, #ffe278)',
      'linear-gradient(90deg, #2d8cd6, #6ee2ff)',
      'linear-gradient(90deg, #3da85a, #7be88e)',
      'linear-gradient(90deg, #6b7b9c, #a4b4d4)',
    ];
    openModal(`
      <div class="dps-b3-root">
        <button class="dps-b3-close-hit" id="btn-close-modal" aria-label="关闭"></button>
        <div class="dps-b3-title">战斗数据统计</div>
        <div class="dps-b3-wave">
          <span>第${S.wave}波</span>
          ${(S.wave % 5 === 0) ? `<img src="assets/icons/icon_boss_skull.png?v=15" />` : ''}
        </div>
        <div class="dps-b3-tabs">
          <button class="dps-b3-tab ${activeTab === 'dmg' ? 'active' : ''}" data-dpstab="dmg">伤害输出</button>
          <button class="dps-b3-tab ${activeTab === 'tank' ? 'active' : ''}" data-dpstab="tank">承受伤害</button>
          <button class="dps-b3-tab ${activeTab === 'heal' ? 'active' : ''}" data-dpstab="heal">治疗量</button>
        </div>
        <div class="dps-b3-list">
          ${sorted.map((u, idx) => {
            const val = u[field] || 0;
            const pct = Math.round((val / total) * 100);
            const col = rankColors[Math.min(idx, rankColors.length - 1)];
            const grd = rankGrads[Math.min(idx, rankGrads.length - 1)];
            return `
              <div class="dps-b3-row">
                <div class="dps-b3-avatar" style="border-color:${col}">
                  <img src="assets/units/static/${u.sprite}.png?v=15" />
                </div>
                <div class="dps-b3-row-body">
                  <div class="dps-b3-row-head">
                    <span>${u.branch ? u.branch.name : u.name} <span style="color:#ffd859">${'★'.repeat(u.star)}</span></span>
                    <span style="color:${col}">${val.toLocaleString()} (${pct}%)</span>
                  </div>
                  <div class="dps-b3-bar">
                    <div class="dps-b3-bar-fill" style="width:${pct}%;background:${grd}"></div>
                  </div>
                </div>
              </div>`;
          }).join('')}
        </div>
        <div class="dps-b3-footer">
          总伤害 ${S.waveDamage.toLocaleString()} · 实时秒伤 DPS ${S.waveDps} · 印记触发 ×${S.waveImprintHits}
        </div>
      </div>
    `, 'dps-b3-mode');
    document.getElementById('btn-close-modal').onclick = closeModal;
    modalPanel.querySelectorAll('[data-dpstab]').forEach((b) => {
      b.onclick = () => { A.playSfx('click'); openDpsModal(b.dataset.dpstab); };
    });
  }

  function getDefeatCoachTip() {
    const syn = getActiveSynergies();
    const wCfg = getCurrentWaveCfg();
    const spawns = (wCfg && wCfg.spawns) ? wCfg.spawns.map((s) => s.type) : [];
    const maxTier = Math.max(0, ...Object.values(syn.setLevels || {}));
    const hasMagicOrShred = S.allies.some((u) => {
      const cls = D.ALLY_CLASSES[u.classId];
      return (cls && cls.dmgType === 'magic') || u.classId === 'spearman'
        || u.imprints.some((i) => i.id === 'buildup' || i.id === 'pierce' || i.id === 'transfer');
    }) || countItem('shred_axe') > 0;
    const hasRangedOrAir = S.allies.some((u) => {
      const cls = D.ALLY_CLASSES[u.classId];
      return cls && (cls.role === 'ranged' || cls.flying);
    });
    const hasMelee = S.allies.some((u) => D.ALLY_CLASSES[u.classId] && D.ALLY_CLASSES[u.classId].role === 'melee');
    const maxStar = S.allies.reduce((mx, u) => Math.max(mx, u.star || 1), 1);

    if (S.essence >= 3 && S.items.length === 0) {
      return '诊断：手里还攒着精华没买装备！进商店挑同流派道具能瞬间起势。';
    }
    if (!hasMelee) {
      return '诊断：缺少前排坦克抗线，敌军长驱直入！优先补圣殿骑士/重盾手。';
    }
    if (!hasRangedOrAir && spawns.includes('gargoyle')) {
      return '诊断：本波石像鬼空中越阵，纯近战打空中减伤 55%！补远程或空军即可破局。';
    }
    if (!hasMagicOrShred && (spawns.includes('orc_shielder') || S.wave >= 6)) {
      return '诊断：48% 重盾黑兽人克制纯物理！补奥术法师、炎爆减疗或破甲印记。';
    }
    if (S.wave >= 4 && maxTier < 4) {
      const best = getComebackTargetSet();
      return best
        ? `诊断：流派太分散未凑出 5 件质变套！专注把【${best.name}】补到 5 件立刻乘法起飞。`
        : '诊断：阵容流派过于分散，未触发 5 件套质变！集中追 1 套核心流派。';
    }
    if (S.wave >= 5 && maxStar < 2) {
      return '诊断：缺少 2★ 核心大哥！把多余低阶单位喂给主力继承印记并升星。';
    }
    return '诊断：敌军前后排配合很紧！把脆皮远离自爆/潜行，并用同系道具叠加共鸣层。';
  }

  function openSummaryModal(isWin) {
    const mvp = S.allies.slice().sort((a, b) => b.damageDealt - a.damageDealt)[0];
    const mvpName = mvp ? (mvp.branch ? mvp.branch.name : mvp.name) : '-';
    const mvpStars = mvp ? '★'.repeat(mvp.star) : '';
    const st = D.STAGES.find((x) => x.id === (S.stageId || 1)) || D.STAGES[0];
    const earnedOrig = isWin
      ? Math.max(35, S.originite) + (st.origBonus || 0)
      : Math.max(15, Math.round(S.originite * 0.6));
    const hasNextStage = isWin && (S.stageId || 1) < 6;
    const nextStage = hasNextStage ? D.STAGES.find((x) => x.id === (S.stageId || 1) + 1) : null;
    if (window.KR_META && !S._recordedRun) {
      S._recordedRun = true;
      window.KR_META.recordRunResult(isWin, earnedOrig, S.lives, S.maxLives);
    }
    if (isWin) {
      openModal(`
        <div class="sum-b3-root win">
          <div class="sum-b3-crest win"><div class="sum-b3-crest-txt">大获全胜!</div></div>
          <div class="sum-b3-banner win">第 ${S.stageId || 1} 关 · ${S.stageName || '艾尔文林地'} (${S.wave}/${S.maxWaves}波)</div>
          <div class="sum-b3-cell w-c1"><div class="sum-b3-lbl">总拉杆次数:</div><div class="sum-b3-val">${S.totalSpins}</div></div>
          <div class="sum-b3-cell w-c2"><div class="sum-b3-lbl">总吞噬次数:</div><div class="sum-b3-val">${S.totalAbsorbs}</div></div>
          <div class="sum-b3-cell w-c3"><div class="sum-b3-lbl">剩余生命:</div><div class="sum-b3-val">${S.lives}/${S.maxLives}</div></div>
          <div class="sum-b3-mvp w-c4">
            ${mvp ? `<img src="assets/units/static/${mvp.sprite}.png?v=18" />` : ''}
            <div><div class="sum-b3-lbl">本局 MVP:</div><div class="sum-b3-mvp-name">${mvpName}</div><div class="sum-b3-stars">${mvpStars}</div></div>
          </div>
          <div class="sum-b3-loot-hd">本局战利品</div>
          <div class="sum-b3-loot w-l1">
            <img src="assets/icons/icon_originite.png?v=18" />
            <div class="sum-b3-loot-sub" style="color:#d69eff">+${earnedOrig}</div>
            <div class="sum-b3-loot-name">源石</div>
          </div>
          <div class="sum-b3-loot w-l2">
            <img src="assets/icons/core_clover.png?v=18" />
            <div class="sum-b3-loot-sub">通关解锁:</div>
            <div class="sum-b3-loot-name">${nextStage ? nextStage.name : '无尽模式'}</div>
          </div>
          <div class="sum-b3-loot w-l3">
            <img src="assets/icons/item_aegis_seal.png?v=18" />
            <div class="sum-b3-loot-sub">通关评价:</div>
            <div class="sum-b3-loot-name">${S.lives >= S.maxLives ? '★★★ 完美' : (S.lives >= Math.ceil(S.maxLives * 0.6) ? '★★ 精锐' : '★ 通关')}</div>
          </div>
          <button class="sum-b3-btn w-b1" id="btn-summary-secondary">返回大地图</button>
          <button class="sum-b3-btn w-b2" id="btn-restart">${hasNextStage ? '下一关出征' : '再来一局'}</button>
        </div>
      `, 'sum-b3-mode');
    } else {
      openModal(`
        <div class="sum-b3-root lose">
          <div class="sum-b3-crest lose"><div class="sum-b3-crest-txt">防线失守</div></div>
          <div class="sum-b3-banner lose">第 ${S.wave} 波 · 防线被攻破</div>
          <div class="sum-b3-cell d-c1"><div class="sum-b3-lbl">抵达波次:</div><div class="sum-b3-val">${S.wave}/${S.maxWaves}</div></div>
          <div class="sum-b3-cell d-c2"><div class="sum-b3-lbl">总拉杆次数:</div><div class="sum-b3-val">${S.totalSpins}</div></div>
          <div class="sum-b3-cell d-c3"><div class="sum-b3-lbl">总吞噬次数:</div><div class="sum-b3-val">${S.totalAbsorbs}</div></div>
          <div class="sum-b3-mvp d-c4">
            ${mvp ? `<img src="assets/units/static/${mvp.sprite}.png?v=18" />` : ''}
            <div><div class="sum-b3-lbl">本局 MVP:</div><div class="sum-b3-mvp-name">${mvpName}</div><div class="sum-b3-stars">${mvpStars}</div></div>
          </div>
          <div class="sum-b3-rew-hd">本次收获 · 战术复盘</div>
          <div class="sum-b3-rew-body">
            <div class="sum-b3-rew-orig"><img src="assets/icons/icon_originite.png?v=18" /> +${earnedOrig} 源石</div>
            <div class="sum-b3-rew-tip">${getDefeatCoachTip()}</div>
          </div>
          <button class="sum-b3-btn d-b1" id="btn-summary-secondary">源石天赋树</button>
          <button class="sum-b3-btn d-b2" id="btn-restart">立刻重试</button>
        </div>
      `, 'sum-b3-mode');
    }
    document.getElementById('btn-restart').onclick = () => {
      S._recordedRun = false;
      const targetStage = hasNextStage ? (S.stageId + 1) : S.stageId;
      resetGame(targetStage, S.diffId);
    };
    const sec = document.getElementById('btn-summary-secondary');
    if (sec) {
      sec.onclick = () => {
        closeModal();
        S._recordedRun = false;
        if (window.KR_META) window.KR_META.showScreen(isWin ? 'campaign' : 'talent');
      };
    }
  }

  function triggerPrismShowcase(unit) {
    S.prismShowcaseTimer = 3.2;
    S.prismTargetX = unit ? unit.x : (S.allies[0] ? S.allies[0].x : 240);
    S.winFlashTimer = Math.max(S.winFlashTimer, 3.0);
    UI.prismIntroT = 0.36;
    triggerShake(7, 0.30);
    A.playSfx('prism_fanfare', 0.68);
  }

  function triggerBossWarning(waveNum) {
    S.bossWarningTimer = 2.8;
    S.bossWarningWave = waveNum || S.wave;
    UI.bossIntroT = 0.38;
    triggerShake(9, 0.36);
    A.playSfx('boom', 0.65);
  }

  // ===== Commercial Tactical 5-Set Build Tracker, Formation Bonuses & Pause Modal =====
  function openSynergyModal() {
    const syn = getActiveSynergies();
    const sortedSets = (D.SETS || [])
      .map((s) => syn.setDetails[s.id])
      .filter(Boolean)
      .sort((a, b) => (b.tier - a.tier) || (b.count - a.count));

    const synHtml = sortedSets.map((s) => {
      const active = s.tier >= 2;
      const almost = !active && s.count === 1;
      const resNow = getSetResonance(s.id);
      const resCap = getResonanceCap(s.id, s.tier);
      const powMult = getSetPowerMult(s.id);
      const maxTh = (s.thresholds && s.thresholds[2]) || 7;
      const dispTier = s.displayTier || s.tier;
      const badge = active
        ? `${dispTier}件激活 (${s.count}/${maxTh})${resCap > 0 ? ` · 共鸣${resNow}/${resCap} ×${powMult.toFixed(2)}` : ''}`
        : (almost ? `1/2 · 差1件!` : `0/2`);
      const srcParts = [];
      if (s.sources.heroes.length) srcParts.push(`英雄:${s.sources.heroes.join('·')}`);
      if (s.sources.imprints.length) srcParts.push(`印记:${s.sources.imprints.join('·')}`);
      if (s.sources.items.length) srcParts.push(`道具:${s.sources.items.join('·')}`);
      if (s.sources.cores.length) srcParts.push(`核心:${s.sources.cores.join('·')}`);
      const tiersHtml = s.thresholds.map((th) => {
        const hit = s.count >= th;
        const isNext = !hit && s.nextTier === th;
        return `<div class="syn-tier-line ${hit ? 'is-hit' : (isNext ? 'is-next' : '')}">
          <span class="syn-tier-num" style="${hit ? `background:${s.color};color:#1b1324` : ''}">${th}</span>
          <span>${s.tiers[th]}</span>
        </div>`;
      }).join('');
      return `<div class="syn-row ${active ? 'is-active' : (almost ? 'is-almost' : '')}" style="--set-col:${s.color}">
        <img src="assets/icons/${s.icon}.png?v=18" alt="${s.name}" />
        <div class="syn-row-body">
          <div class="syn-row-head">
            <span class="syn-row-name" style="color:${active || almost ? s.color : '#b3a7c4'}">${s.emoji} ${s.name} <small class="syn-role-sub">${s.roleHint}</small></span>
            <span class="syn-row-tag ${active ? 'on' : (almost ? 'almost' : '')}">${badge}</span>
          </div>
          ${srcParts.length ? `<div class="syn-src-line">已计入(${s.count}): ${srcParts.join(' ｜ ')}</div>` : ''}
          <div class="syn-tiers-wrap">${tiersHtml}</div>
        </div>
      </div>`;
    }).join('');

    const formHtml = (D.FORMATION_BONUSES || []).map((f) => {
      const on = f.id === 'polymath' ? syn.polymath : !!syn.hyperCarryId;
      const tag = f.id === 'polymath'
        ? (on ? `已激活 (${syn.activeSetCount}套)` : `${syn.activeSetCount}/3 套`)
        : (on ? '已激活' : '需2★且≤4人');
      return `<div class="syn-form-card ${on ? 'is-on' : ''}">
        <div class="syn-form-hd"><span style="color:${on ? f.color : '#b7aac8'}">${f.emoji} ${f.name}</span><span class="syn-row-tag ${on ? 'on' : ''}">${tag}</span></div>
        <div class="syn-form-desc">${f.desc}</div>
      </div>`;
    }).join('');

    const coreHtml = S.cores.length > 0
      ? S.cores.map((c) => {
          const sm = c.sets && c.sets[0] ? getSetMeta(c.sets[0]) : null;
          return `<div class="syn-core-chip"><img src="assets/icons/${c.icon}.png?v=18" /><span>${c.name}${sm ? ` · ${sm.emoji}` : ''}</span></div>`;
        }).join('')
      : `<div class="syn-core-empty">尚未获得核心符文（每满 5/15/25 抽触发 3 选 1）</div>`;

    openModal(`
      <div class="syn-modal-root">
        <div class="syn-modal-hd">
          <span>⚔️ 流派套装 · 第${S.stageId || 1}关 ${S.stageName || ''}</span>
          <button class="syn-close-btn" id="btn-close-modal">✕</button>
        </div>
        <div class="syn-tip-bar">
          <div><b>计点规则</b>: <b>场上英雄 + 主C体内印记 + 商店道具 + 符文核心</b> 共同计点（吞噬继承印记保留点数！）</div>
          <div style="margin-top:2px">地形法则 · <b>${S.biomeMod ? S.biomeMod.name : '丰饶林地'}</b>: ${S.biomeMod ? S.biomeMod.desc : ''}</div>
        </div>
        <div class="syn-list">${synHtml}</div>
        <div class="syn-form-grid">${formHtml}</div>
        <div class="syn-core-sec">
          <div class="syn-core-ttl">已持有符文核心 (${S.cores.length})</div>
          <div class="syn-core-row">${coreHtml}</div>
        </div>
        <div class="syn-actions">
          <button class="syn-act-btn primary" id="syn-resume">继续游戏</button>
          <button class="syn-act-btn" id="syn-restart">重开本关</button>
          <button class="syn-act-btn danger" id="syn-map">返回大地图</button>
        </div>
      </div>
    `, 'syn-modal-panel');

    const closeEl = document.getElementById('btn-close-modal');
    if (closeEl) closeEl.onclick = () => { A.playSfx('click'); closeModal(); };
    document.getElementById('syn-resume').onclick = () => { A.playSfx('click'); closeModal(); };
    document.getElementById('syn-restart').onclick = () => { A.playSfx('click'); closeModal(); resetGame(S.stageId, S.diffId); };
    document.getElementById('syn-map').onclick = () => {
      A.playSfx('click');
      closeModal();
      if (window.KR_META) window.KR_META.showScreen('campaign');
    };
  }

  // ===== Commercial Upcoming Wave Enemy Scout Inspector =====
  function openScoutModal() {
    const wCfg = getCurrentWaveCfg();
    const waveMult = 1 + (S.wave - 1) * 0.17;
    const stageMult = S.enemyScale || 1;
    const lavaArmor = (S.biomeMod && S.biomeMod.id === 'lava') ? 0.08 : 0;
    const rows = wCfg.spawns.map((sp) => {
      const tpl = D.ENEMIES[sp.type];
      const hp = Math.round(tpl.hp * waveMult * stageMult);
      const atk = Math.round(tpl.atk * (1 + (S.wave - 1) * 0.13) * Math.pow(stageMult, 0.72));
      const armPct = Math.round(Math.min(0.55, (tpl.armor || 0) + lavaArmor) * 100);
      const dispName = tpl.isBoss ? (wCfg.bossName || S.stageBossName || tpl.name) : tpl.name;
      return `<div class="syn-row is-active">
        <img src="assets/units/static/${tpl.sprite}.png?v=10" alt="${dispName}" />
        <div class="syn-row-body">
          <div class="syn-row-head">
            <span class="syn-row-name" style="color:${tpl.isBoss ? '#ff8b78' : '#ffe7a0'}">${dispName} ×${sp.count}</span>
            <span class="syn-row-tag on">${armPct > 0 ? `护甲 ${armPct}%` : '无护甲'}</span>
          </div>
          <div class="syn-row-req">HP ${hp.toLocaleString()} · ATK ${atk} · 赏金 +${tpl.gold}G</div>
          <div class="syn-row-desc">${tpl.roleTag || ''}</div>
        </div>
      </div>`;
    }).join('');

    openModal(`
      <div class="syn-modal-root">
        <div class="syn-modal-hd">
          <span>敌情侦察 · 第 ${S.wave}/${S.maxWaves} 波 (${wCfg.title})</span>
          <button class="syn-close-btn" id="btn-close-modal">✕</button>
        </div>
        <div class="syn-tip-bar">
          地形法则 · <b>${S.biomeMod ? S.biomeMod.name : '丰饶林地'}</b>: ${S.biomeMod ? S.biomeMod.desc : ''}
        </div>
        <div class="syn-list">${rows}</div>
        <div class="syn-core-sec">
          <div class="syn-core-ttl">过关奖励: +${wCfg.rewardGold} 金币 · +${wCfg.rewardEssence} 精华 · +${wCfg.isBoss ? 50 : (wCfg.isJudgment ? 20 : 6)} 源石</div>
        </div>
        <button class="syn-act-btn primary" id="scout-close" style="width:100%">了解敌情 · 返回备战</button>
      </div>
    `, 'syn-modal-panel');
    const cBtn = document.getElementById('btn-close-modal');
    if (cBtn) cBtn.onclick = () => { A.playSfx('click'); closeModal(); };
    document.getElementById('scout-close').onclick = () => { A.playSfx('click'); closeModal(); };
  }

  function pickSmartPriorityAlly() {
    if (S.allies.length === 0) return null;
    const rank = { prism: 5, legendary: 4, rare: 3, advanced: 2, normal: 1 };
    return S.allies.slice().sort((a, b) => {
      const ga = D.GRADES[a.grade], gb = D.GRADES[b.grade];
      const remA = (a.star === 1 ? ga.promote2 : ga.promote3) - a.absorbLv;
      const remB = (b.star === 1 ? gb.promote2 : gb.promote3) - b.absorbLv;
      return (rank[b.grade] - rank[a.grade]) || (remA - remB);
    })[0];
  }

  // ===== Pointer & Drag Input =====
  function getLogicalPos(evt) {
    const rect = canvas.getBoundingClientRect();
    const cx = evt.touches ? evt.touches[0].clientX : evt.clientX;
    const cy = evt.touches ? evt.touches[0].clientY : evt.clientY;
    return {
      x: ((cx - rect.left) / rect.width) * LW,
      y: ((cy - rect.top) / rect.height) * LH,
    };
  }

  function inRect(p, r) {
    return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
  }

  canvas.addEventListener('pointerdown', (e) => {
    A.unlock();
    if (!assetsReady) return;
    const isModalOpen = !modalBackdrop.classList.contains('hidden');
    if (isModalOpen) {
      // Allow live battlefield clicks above the docked bottom absorb workbench!
      if (!S.absorbDrawer || S.phase !== 'prep') return;
      const p = getLogicalPos(e);
      if (p.y >= 676) return;
      spawnTapRipple(p.x, p.y, '#ffe278');
      const worldClickX = p.x + (UI.camX || 0);
      let hitAlly = null;
      for (let i = S.allies.length - 1; i >= 0; i--) {
        const u = S.allies[i];
        if ((u.recallDelay || 0) > 0 || u.isSummon) continue;
        if (Math.hypot(worldClickX - u.x, p.y - (u.y - 20)) < 38) {
          hitAlly = u;
          break;
        }
      }
      if (hitAlly) {
        A.playSfx('click', 0.45, 25, 1.08);
        if (hitAlly.id === S.absorbDrawer.keeperId) return;
        if (!hitAlly.locked) {
          openUnitModal(S.absorbDrawer.keeperId, hitAlly.id);
        } else {
          openUnitModal(hitAlly.id);
        }
      } else {
        A.playSfx('click', 0.3, 25, 0.9);
        closeModal();
      }
      return;
    }
    const p = getLogicalPos(e);
    spawnTapRipple(p.x, p.y, '#ffe278');

    // Top HUD controls
    if (inRect(p, HIT.speedBtn)) {
      S.speed = S.speed === 1 ? 2 : 1;
      A.playSfx('click');
      return;
    }
    if (inRect(p, HIT.muteBtn)) {
      A.toggleMute();
      return;
    }
    if (inRect(p, HIT.menuBtn) || inRect(p, HIT.synergyStrip)) {
      A.playSfx('click');
      openSynergyModal();
      return;
    }

    // Right-edge tabs
    if (inRect(p, HIT.tabStats)) { A.playSfx('click'); openDpsModal(); return; }
    if (S.phase === 'prep') {
      if (inRect(p, HIT.scoutPlaque)) {
        A.playSfx('click');
        openScoutModal();
        return;
      }
      if (inRect(p, HIT.tabShop) || inRect(p, HIT.itemsPill)) { A.playSfx('click'); openShopModal(); return; }
      if (inRect(p, HIT.tabQuest)) { A.playSfx('click'); openQuestModal(); return; }

      // Active Jester Wild Transform toggle pill (lower-left battlefield grass strip, zero deck occlusion!)
      if (!S.spinning && S.jesterCharges > 0 && inRect(p, HIT.jesterPill)) {
        if (S.spinsInWave <= 0) {
          A.playSfx('click', 0.45, 25, 0.85);
          addFloat(360, 740, '请先拉杆 1 次后再点化小丑!', '#ffba78', 15, { kind: 'event' });
          return;
        }
        S.jesterMode = !S.jesterMode;
        if (S.jesterMode) S.jesterTargetCell = pickBestBlastCell();
        A.playSfx('click');
        return;
      }

      // Top-left Core Slots inspector
      if (inRect(p, HIT.coreSlots)) {
        A.playSfx('click');
        openSynergyModal();
        return;
      }

      // When in Jester Transform Mode: click a reel cell to aim (click again or confirm button to transform!)
      if (S.jesterMode) {
        if (inRect(p, REEL_BOX)) {
          const c = Math.min(2, Math.max(0, Math.floor((p.x - REEL_BOX.x) / REEL_COL_W)));
          const r = Math.min(2, Math.max(0, Math.floor((p.y - REEL_BOX.y) / REEL_ROW_H)));
          const clickedIdx = r * 3 + c;
          if (clickedIdx === S.jesterTargetCell) {
            executeJesterTransform();
          } else {
            S.jesterTargetCell = clickedIdx;
            A.playSfx('click');
          }
          return;
        }
        if (inRect(p, HIT.jesterConfirm)) {
          executeJesterTransform();
          return;
        }
      }

      // Spin triggers: Gold Summon Pill (auto pull) OR Inset Red Lever (tap OR drag down to pull!)
      if (inRect(p, HIT.spinPill)) {
        S.jesterMode = false;
        triggerSpin({ fromPill: true });
        return;
      }
      if (hasCore('x2_lever') && !S.spinning && inRect(p, HIT.x2Pill)) {
        S.x2Bet = !S.x2Bet;
        A.playSfx('click', 0.55, 25, S.x2Bet ? 1.18 : 0.92);
        addFloat(HIT.x2Pill.x + 27, HIT.x2Pill.y - 14, S.x2Bet ? '2× 豪赌开启!' : '切回 1× 普通注', S.x2Bet ? '#ffb454' : '#cfc8dc', 13, { kind: 'event' });
        return;
      }
      if (inRect(p, HIT.lever)) {
        S.jesterMode = false;
        if (!S.spinning) {
          UI.lever.mode = 'dragging';
          UI.lever.dragStartY = p.y;
          UI.lever.dragStartTime = performance.now();
          UI.lever.dragMoved = false;
          UI.lever.dragTicked = false;
          UI.lever.vel = 0;
          A.playSfx('click', 0.24, 30, 1.18);
        }
        return;
      }
      // 3 Nudge buttons
      if (!S.jesterMode) {
        for (let c = 0; c < 3; c++) {
          if (inRect(p, HIT.nudge[c])) {
            triggerNudge(c);
            return;
          }
        }
      }
      // Battle Start button
      if (inRect(p, HIT.battleBtn)) {
        startWaveCombat();
        return;
      }

      // Check clicking/dragging an Ally unit on battlefield (camera-aware)
      const worldClickX = p.x + (UI.camX || 0);
      for (let i = S.allies.length - 1; i >= 0; i--) {
        const u = S.allies[i];
        if ((u.recallDelay || 0) > 0) continue;
        if (Math.hypot(worldClickX - u.x, p.y - (u.y - 20)) < 34) {
          u.flipX = false;
          S.draggingUnit = u;
          S.dragStartX = p.x;
          S.dragStartY = p.y;
          S.dragMoved = false;
          return;
        }
      }
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (UI.lever.mode === 'dragging' && S.phase === 'prep' && !S.spinning) {
      const p = getLogicalPos(e);
      const dy = p.y - UI.lever.dragStartY;
      if (Math.abs(dy) > 10) UI.lever.dragMoved = true;
      const pullVal = Math.max(0, Math.min(1.04, dy / 175));
      UI.lever.pull = pullVal;
      if (pullVal >= 0.42 && !UI.lever.dragTicked) {
        UI.lever.dragTicked = true;
        A.playSfx('click', 0.22, 30, 0.92);
      }
      // Auto-latch when pulled decisively past 72% down!
      if (pullVal >= 0.72) {
        const ok = triggerSpin({ fromDrag: true });
        if (!ok) {
          UI.lever.mode = 'springBack';
          UI.lever.vel = -2.4;
        }
      }
      return;
    }
    if (!S.draggingUnit || S.phase !== 'prep') return;
    const p = getLogicalPos(e);
    if (Math.hypot(p.x - S.dragStartX, p.y - S.dragStartY) > 10) S.dragMoved = true;
    if (S.dragMoved) {
      const pos = clampDeployPos(p.x, p.y + 20);
      S.draggingUnit.x = pos.x;
      S.draggingUnit.y = pos.y;
    }
  });

  function releaseLeverDrag() {
    if (UI.lever.mode !== 'dragging') return;
    const elapsed = performance.now() - UI.lever.dragStartTime;
    const pulled = UI.lever.pull;
    const wasQuickTap = !UI.lever.dragMoved && elapsed < 260;
    if (wasQuickTap) {
      UI.lever.mode = 'idle';
      triggerSpin({ fromDrag: false });
    } else if (pulled >= 0.34) {
      const ok = triggerSpin({ fromDrag: true });
      if (!ok) {
        UI.lever.mode = 'springBack';
        UI.lever.vel = -2.0;
      }
    } else {
      UI.lever.mode = 'springBack';
      UI.lever.vel = -1.6;
    }
  }

  canvas.addEventListener('pointerup', (e) => {
    if (UI.lever.mode === 'dragging') {
      releaseLeverDrag();
      return;
    }
    if (!S.draggingUnit) return;
    const u = S.draggingUnit;
    S.draggingUnit = null;
    if (!S.dragMoved) {
      A.playSfx('click');
      openUnitModal(u.id);
      return;
    }
    // Dragging on battlefield = 100% pure tactical positioning (zero conflict with tap-to-absorb!)
    const dropped = resolveDeployOverlap(u.x, u.y, u.id, 28);
    u.homeX = dropped.x;
    u.homeY = dropped.y;
    u.x = u.homeX;
    u.y = u.homeY;
    A.playSfx('click');
  });
  canvas.addEventListener('pointercancel', () => {
    releaseLeverDrag();
    if (S.draggingUnit) {
      S.draggingUnit.x = S.draggingUnit.homeX;
      S.draggingUnit.y = S.draggingUnit.homeY;
    }
    S.draggingUnit = null;
  });
  window.addEventListener('pointerup', () => {
    if (UI.lever.mode === 'dragging') releaseLeverDrag();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && S.absorbDrawer) closeModal();
  });

  // ===== Live 3D-Foreshortened Slot Lever Renderer & Kinematics =====
  function drawSlotLever(now) {
    const lv = UI.lever;
    const pivotX = 621;
    const pivotY = 993;
    const pullClamped = Math.max(-0.18, Math.min(1.12, lv.pull));
    const angle = pullClamped * Math.PI; // 0 = straight UP, PI/2 = straight OUT toward camera, PI = straight DOWN
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);

    const armLen = 107;
    const elbowX = 656 + sinA * 4.5;
    const elbowY = pivotY;
    const knobX = 666 + sinA * 9.5;
    const knobY = pivotY - cosA * armLen;
    const knobScale = 1 + sinA * 0.19 - Math.max(0, -cosA) * 0.04;

    ctx.save();

    // 1. Dynamic cast shadow on the dark-slate chassis behind the lever
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(12, 8, 18, 0.44)';
    ctx.lineWidth = 17 + sinA * 4;
    ctx.beginPath();
    ctx.moveTo(pivotX + 2, pivotY + 7);
    ctx.quadraticCurveTo(elbowX + 2, elbowY + 8, knobX - 4, knobY + 12 + sinA * 6);
    ctx.stroke();
    ctx.fillStyle = `rgba(10, 6, 16, ${0.42 - sinA * 0.14})`;
    ctx.beginPath();
    ctx.ellipse(knobX - 5, knobY + 12 + sinA * 7, 25 * knobScale, 22 * knobScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. Socket collar anchor right at the silver mount exit
    ctx.fillStyle = '#1b1521';
    roundRect(ctx, pivotX - 4, pivotY - 12, 13, 24, 5, true, false);
    const colG = ctx.createLinearGradient(pivotX - 2, pivotY - 10, pivotX - 2, pivotY + 10);
    colG.addColorStop(0, '#c8cdd6');
    colG.addColorStop(0.5, '#7e8490');
    colG.addColorStop(1, '#3d414b');
    ctx.fillStyle = colG;
    roundRect(ctx, pivotX - 2, pivotY - 9, 9, 18, 4, true, false);

    // 3. Articulated Metallic Chrome L-Arm (4-pass cartoon-metal matching ui_slot_deck.png 1:1)
    const elbowR = Math.min(18, Math.abs(knobY - pivotY) * 0.45);
    const traceArm = (ox, oy) => {
      ctx.beginPath();
      ctx.moveTo(pivotX + 2 + ox, pivotY + oy);
      if (elbowR > 2) {
        ctx.arcTo(elbowX + ox, elbowY + oy, knobX + ox, knobY + oy, elbowR);
      } else {
        ctx.lineTo(elbowX + ox, elbowY + oy);
      }
      ctx.lineTo(knobX + ox, knobY + oy);
    };
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Outer ink rim
    ctx.strokeStyle = '#1b1521';
    ctx.lineWidth = 16.5;
    traceArm(0, 0);
    ctx.stroke();
    // Mid-dark steel base
    ctx.strokeStyle = '#757b86';
    ctx.lineWidth = 11.5;
    traceArm(0, 0);
    ctx.stroke();
    // Bright chrome body
    ctx.strokeStyle = '#cfd4dc';
    ctx.lineWidth = 6.5;
    traceArm(-1.2, -1.2);
    ctx.stroke();
    // Specular highlight strip
    ctx.strokeStyle = '#f6f8fb';
    ctx.lineWidth = 2.4;
    traceArm(-2.2, -2.0);
    ctx.stroke();

    // 4. Original Hand-Painted Red Glossy Lever Knob (upgrades to pulsing Golden Lever when Golden Pity is Ready!)
    const drawSz = 62 * knobScale;
    const kx = snapPx(knobX);
    const ky = snapPx(knobY);
    if (S.goldenReady && S.phase === 'prep') {
      const gp = 0.72 + 0.28 * Math.sin(now * 0.01);
      ctx.save();
      ctx.fillStyle = `rgba(255, 214, 72, ${0.34 * gp})`;
      ctx.beginPath();
      ctx.arc(kx, ky, 34 * knobScale, 0, Math.PI * 2);
      ctx.fill();
      const gKnob = ctx.createRadialGradient(kx - 8, ky - 8, 3, kx, ky, 27 * knobScale);
      gKnob.addColorStop(0, '#fffce0');
      gKnob.addColorStop(0.45, '#ffd448');
      gKnob.addColorStop(0.85, '#c47d14');
      gKnob.addColorStop(1, '#6b3b06');
      ctx.fillStyle = gKnob;
      ctx.strokeStyle = '#24140a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(kx, ky, 26 * knobScale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = '900 11px -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#3b1e02';
      ctx.fillText('★升阶', kx, ky + 0.5);
      ctx.restore();
    } else if (bakedLeverKnob) {
      ctx.drawImage(bakedLeverKnob, kx - drawSz / 2, ky - drawSz / 2, drawSz, drawSz);
    } else {
      ctx.fillStyle = '#d43638';
      ctx.strokeStyle = '#1b1521';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(kx, ky, 26 * knobScale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    // Micro 3-or-5-pip Golden Lever charge indicator tucked unobtrusively beneath knob (0 extra buttons!)
    if (S.phase === 'prep' && !S.goldenReady && (S.goldenCharge || 0) > 0 && lv.pull < 0.25) {
      ctx.save();
      const pipCount = getGoldenChargeMax();
      const stepX = pipCount <= 3 ? 11 : 9;
      const startX = kx - ((pipCount - 1) * stepX) / 2;
      for (let p = 0; p < pipCount; p++) {
        const px = startX + p * stepX;
        const py = ky + 34;
        ctx.fillStyle = p < S.goldenCharge ? '#ffe066' : 'rgba(40, 30, 52, 0.72)';
        ctx.strokeStyle = '#1b1521';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(px, py, 2.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // 5. Tactile Feedback: Drag glow / Idle affordance glint / Bottom detent spark
    const canSpin = S.phase === 'prep' && !S.spinning && S.spinsInWave < getMaxSpinsPerWave() && S.gold >= spinCost();
    if (lv.mode === 'dragging' || lv.sparkT > 0) {
      const glowA = lv.mode === 'dragging' ? (0.28 + 0.42 * Math.min(1, lv.pull)) : Math.min(1, lv.sparkT / 0.26) * 0.72;
      ctx.strokeStyle = `rgba(255, 224, 118, ${glowA})`;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(kx, ky, 27 * knobScale + (lv.sparkT > 0 ? (1 - lv.sparkT / 0.26) * 14 : 0), 0, Math.PI * 2);
      ctx.stroke();
    } else if (canSpin) {
      const sp = ((now + 900) % 3400) / 3400;
      if (sp < 0.22) {
        const p = sp / 0.22;
        ctx.save();
        ctx.beginPath();
        ctx.arc(kx, ky, 24 * knobScale, 0, Math.PI * 2);
        ctx.clip();
        const sx = kx - 34 + p * 68;
        const sg = ctx.createLinearGradient(sx - 12, ky - 24, sx + 12, ky + 24);
        sg.addColorStop(0, 'rgba(255,255,255,0)');
        sg.addColorStop(0.5, 'rgba(255,244,210,0.45)');
        sg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = sg;
        ctx.fillRect(kx - 30, ky - 30, 60, 60);
        ctx.restore();
      }
    }

    // Subtle down-pull chevron hint beside knob when player hasn't spun yet in Wave 1
    if (canSpin && S.wave === 1 && S.totalSpins === 0 && lv.mode === 'idle') {
      const bob = Math.sin(now * 0.007) * 4;
      ctx.strokeStyle = `rgba(255, 226, 130, ${0.55 + 0.35 * Math.sin(now * 0.007)})`;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const cy = 934 + bob;
      ctx.beginPath();
      ctx.moveTo(676, cy); ctx.lineTo(684, cy + 8); ctx.lineTo(692, cy);
      ctx.moveTo(676, cy + 10); ctx.lineTo(684, cy + 18); ctx.lineTo(692, cy + 10);
      ctx.stroke();
    }

    ctx.restore();
  }

  function updateLeverAndReels(rawDt) {
    const lv = UI.lever;
    if (lv.sparkT > 0) lv.sparkT = Math.max(0, lv.sparkT - rawDt);
    if (lv.pillPressT > 0) lv.pillPressT = Math.max(0, lv.pillPressT - rawDt);

    // 1. Update Lever Kinematics
    if (lv.mode === 'autoPull') {
      lv.autoT += rawDt;
      const u = Math.min(1, lv.autoT / lv.autoDur);
      const ease = u * u * (3 - 2 * u);
      lv.pull = lv.startPull + (1.03 - lv.startPull) * ease;
      if (u >= 0.92 && !lv.detentFired) {
        triggerLeverDetent();
      }
      if (u >= 1) {
        lv.mode = 'springBack';
        lv.vel = -2.4;
      }
    } else if (lv.mode === 'springBack') {
      // Crisp damped harmonic spring back to 0 (with light top overshoot)
      const acc = -235 * lv.pull - 15.5 * lv.vel;
      lv.vel += acc * rawDt;
      lv.pull += lv.vel * rawDt;
      if (Math.abs(lv.pull) < 0.003 && Math.abs(lv.vel) < 0.04) {
        lv.pull = 0;
        lv.vel = 0;
        lv.mode = 'idle';
      }
    }

    // 2. Update Slot Deck Vertical Micro-Recoil Spring
    if (Math.abs(UI.deckRecoil) > 0.02 || Math.abs(UI.deckRecoilVel) > 0.05) {
      const rAcc = -420 * UI.deckRecoil - 24 * UI.deckRecoilVel;
      UI.deckRecoilVel += rAcc * rawDt;
      UI.deckRecoil += UI.deckRecoilVel * rawDt;
      UI.deckRecoil = Math.max(-3.5, Math.min(5.0, UI.deckRecoil));
    } else {
      UI.deckRecoil = 0;
      UI.deckRecoilVel = 0;
    }

    // 3. Update Nudge Button Press Timers & Landing Sparks
    for (let c = 0; c < 3; c++) {
      if (UI.nudgePressT[c] > 0) UI.nudgePressT[c] = Math.max(0, UI.nudgePressT[c] - rawDt);
    }
    for (let i = UI.reelSparks.length - 1; i >= 0; i--) {
      const sp = UI.reelSparks[i];
      sp.t += rawDt;
      sp.x += sp.vx * rawDt;
      sp.y += sp.vy * rawDt;
      sp.vy += (sp.star ? 190 : 320) * rawDt;
      if (sp.star) sp.rot = (sp.rot || 0) + 3.2 * rawDt;
      if (sp.t >= sp.maxT) UI.reelSparks.splice(i, 1);
    }
    if (UI.summonArcs && UI.summonArcs.length > 0) {
      for (let i = UI.summonArcs.length - 1; i >= 0; i--) {
        const arc = UI.summonArcs[i];
        if (arc.delay > 0) {
          arc.delay -= rawDt;
          continue;
        }
        arc.t += rawDt;
        if (arc.t >= arc.maxT) {
          if (!arc.doneBurst) {
            arc.doneBurst = true;
            addVfx('pop', arc.x1 + (UI.camX || 0), arc.y1, arc.x1 + (UI.camX || 0), arc.y1, arc.color, 0.28);
          }
          UI.summonArcs.splice(i, 1);
        }
      }
    }
    if (UI.winCallout) {
      UI.winCallout.t += rawDt;
      if (UI.winCallout.t >= UI.winCallout.maxT) UI.winCallout = null;
    }

    // 4. Update Continuous-Strip Mechanical Reels (3 Columns)
    let allSpinDone = true;
    for (let c = 0; c < 3; c++) {
      const rl = REELS[c];
      if (rl.landFlashT > 0) rl.landFlashT = Math.max(0, rl.landFlashT - rawDt);

      if (rl.state === 'delay') {
        allSpinDone = false;
        rl.t += rawDt;
        rl.speed = 0;
        if (rl.t >= rl.startDelay) {
          rl.t -= rl.startDelay;
          rl.state = 'windup';
        }
      }
      if (rl.state === 'windup') {
        allSpinDone = false;
        rl.t += rawDt;
        const u = Math.min(1, rl.t / rl.windDur);
        // Smooth upward anticipation kick before launching down
        rl.pos = rl.startPos + rl.windAmp * Math.sin(u * Math.PI * 0.5);
        rl.speed = 0;
        if (u >= 1) {
          rl.t = 0;
          rl.state = 'spin';
          rl.lastTickRow = Math.floor(rl.pos);
        }
      } else if (rl.state === 'spin') {
        allSpinDone = false;
        rl.t += rawDt;
        const u = Math.min(1, rl.t / rl.spinDur);
        const totalTravel = rl.startPos + rl.windAmp;
        // Tease column has a longer, more suspenseful deceleration tail!
        const a = rl.tease ? 0.12 : 0.18;
        const b = rl.tease ? 0.44 : 0.54;
        const vEnd = rl.tease ? 0.08 : 0.16;
        const { p, vNorm } = evalReelProgress(u, a, b, vEnd);
        rl.pos = totalTravel * (1 - p);
        rl.speed = (totalTravel * vNorm) / rl.spinDur;

        // Subtle mechanical ratchet tick when symbols cross row boundaries
        const curRow = Math.floor(rl.pos);
        if (curRow < rl.lastTickRow) {
          rl.lastTickRow = curRow;
          const isTeaseSolo = rl.tease && S.reelStopped && S.reelStopped[1];
          if (isTeaseSolo) {
            const pitch = 1.02 + (1 - Math.min(1, rl.speed / 22)) * 0.36;
            A.playSfx('reel_tick', 0.24, 45, pitch);
          } else if (c === 0 || (c === 1 && S.reelStopped && S.reelStopped[0]) || (c === 2 && S.reelStopped && S.reelStopped[1])) {
            A.playSfx('reel_tick', 0.16, 52, 1.06 + c * 0.06);
          }
        }

        if (u >= 1) {
          // Slam locked into landing overshoot bounce!
          rl.pos = 0;
          rl.speed = 0;
          rl.state = 'bounce';
          rl.bounceT = 0;
          rl.landFlashT = rl.tease ? 0.34 : 0.24;
          if (S.reelStopped && !S.reelStopped[c]) {
            S.reelStopped[c] = true;
            if (S.pendingGrid) {
              for (let r = 0; r < 3; r++) S.grid[r * 3 + c] = S.pendingGrid[r * 3 + c];
            }
            UI.reelBounce[c] = 0.38;
            UI.deckRecoilVel = Math.max(UI.deckRecoilVel, 22 + c * 7 + (rl.tease ? 12 : 0));
            A.playSfx('reel_stop', rl.tease ? 0.62 : 0.48, 18, 0.92 + c * 0.10);
            spawnReelSparks(REEL_COL_X[c], REEL_CLIP.y + REEL_CLIP.h - 14, rl.tease ? 10 : 5, rl.tease ? '#fff09c' : '#ffe384');
          }
        }
      } else if (rl.state === 'bounce') {
        rl.bounceT += rawDt;
        const tb = rl.bounceT;
        // Negative pos -> symbols continue smoothly downward past stop line, then spring back cleanly!
        rl.pos = -rl.bounceAmp * Math.sin(tb * 23.5) * Math.exp(-9.2 * tb);
        rl.speed = 0;
        if (tb >= 0.42) {
          if (rl.strip.length > 3) {
            if (!S.prevBotSymbols || S.prevBotSymbols.length !== 3) S.prevBotSymbols = ['spearman', 'knight', 'assassin'];
            S.prevBotSymbols[c] = rl.strip[3];
          }
          rl.pos = 0;
          rl.state = 'idle';
          rl.strip = [S.grid[c], S.grid[c + 3], S.grid[c + 6]];
        }
      } else if (rl.state === 'nudge') {
        rl.t += rawDt;
        const u = Math.min(1, rl.t / rl.nudgeDur);
        // Smooth back-out 1-row downward roll with tiny tactile overshoot
        const s = 1.65;
        const inv = u - 1;
        const easeBack = 1 + inv * inv * ((s + 1) * inv + s);
        rl.pos = 1 - easeBack;
        rl.speed = Math.max(0, (1 - u) * 5.5);
        if (u >= 1) {
          if (rl.strip.length > 3) {
            if (!S.prevBotSymbols || S.prevBotSymbols.length !== 3) S.prevBotSymbols = ['spearman', 'knight', 'assassin'];
            S.prevBotSymbols[c] = rl.strip[3];
          }
          rl.pos = 0;
          rl.speed = 0;
          rl.state = 'idle';
          rl.strip = [S.grid[c], S.grid[c + 3], S.grid[c + 6]];
        }
      } else {
        // Idle: gently wind reels upward in tension while player drags the lever!
        if (lv.mode === 'dragging' && S.phase === 'prep' && !S.spinning) {
          const dragScale = 1 - c * 0.12;
          rl.pos = lv.pull * 0.24 * dragScale;
        } else if (rl.pos !== 0) {
          rl.pos += (0 - rl.pos) * Math.min(1, rawDt * 18);
          if (Math.abs(rl.pos) < 0.002) rl.pos = 0;
        }
        rl.speed = 0;
      }
    }

    if (S.spinning && allSpinDone) {
      finishSpin();
    }
  }

  // ===== Rendering =====
  const hpBarQueue = [];

  // Warcraft TD / Kingdom Rush style ultra-crisp HP bar with damage-trail chunk & top gloss
  function drawUnitHpBar(cx, y, w, ratio, opts = {}) {
    const r = Math.max(0, Math.min(1, ratio));
    const isBoss = !!opts.isBoss;
    const isHero = !!opts.isHero;
    const hitFlash = opts.hitFlash || 0;
    const unit = opts.unit || null;

    // Smooth recent-damage trail chunk
    let trail = r;
    if (unit) {
      if (typeof unit._hpTrail !== 'number' || unit._hpTrail < r) {
        unit._hpTrail = r;
      } else if (unit._hpTrail > r) {
        unit._hpTrail = Math.max(r, unit._hpTrail - 0.025);
      }
      trail = unit._hpTrail;
    }

    const h = isBoss ? 5 : isHero ? 4 : 3.2;
    const bx = snapPx(cx - w / 2);
    const by = snapPx(y);

    ctx.save();
    // 1px crisp dark outer frame
    ctx.fillStyle = isHero ? 'rgba(28, 20, 8, 0.92)' : 'rgba(12, 16, 20, 0.88)';
    ctx.fillRect(bx - 1, by - 1, w + 2, h + 2);

    // Crimson damaged background track
    ctx.fillStyle = '#a91d22';
    ctx.fillRect(bx, by, w, h);

    // Recent-damage trail chunk
    if (trail > r + 0.005) {
      ctx.fillStyle = '#ffeaa7';
      ctx.fillRect(bx + w * r, by, w * (trail - r), h);
    }

    // Dynamic health fill: green -> yellow -> orange-red
    let fillColor;
    if (r > 0.6) fillColor = '#4ee42e';
    else if (r > 0.3) fillColor = '#f6c915';
    else fillColor = '#ff5e2b';

    const fillW = w * r;
    if (fillW > 0) {
      ctx.fillStyle = fillColor;
      ctx.fillRect(bx, by, fillW, h);
      // 1px top gloss highlight
      ctx.fillStyle = 'rgba(255, 255, 255, 0.30)';
      ctx.fillRect(bx, by, fillW, 1);
    }

    // Brief white-hot hit flash on impact
    if (hitFlash > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.55, hitFlash * 4.5)})`;
      ctx.fillRect(bx, by, w, h);
    }

    // Vanguard Shield Overlay Bar (glowing ice-cyan top bar when shield > 0)
    if (unit && (unit.shield || 0) > 0 && (unit.maxHp || 0) > 0) {
      const sr = Math.min(1, unit.shield / Math.max(1, unit.maxHp * 0.25));
      ctx.fillStyle = '#79e6ff';
      ctx.fillRect(bx, by - 2.5, w * sr, 2.2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.fillRect(bx, by - 2.5, w * sr, 0.8);
    }
    // Enemy Armor Badge (steel diamond = armored; cracked amber = armor shredded!)
    if (unit && (unit.armor || 0) >= 0.12) {
      const shredded = (unit.armorShredTimer || 0) > 0;
      const ax = bx + w + 5;
      const ay = by + h / 2;
      ctx.fillStyle = shredded ? '#ff9d3b' : '#b8c8dc';
      ctx.strokeStyle = '#18141e';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(ax, ay - 4); ctx.lineTo(ax + 3.5, ay - 1.5);
      ctx.lineTo(ax + 3, ay + 2.5); ctx.lineTo(ax, ay + 4.5);
      ctx.lineTo(ax - 3, ay + 2.5); ctx.lineTo(ax - 3.5, ay - 1.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBakedFrame(key, sheet, frameIdx, drawSize, dx, dy, scaleX = 1, scaleY = 1, hitFlash = 0, tierKey = 'ink', rot = 0) {
    const baked = getBakedAnimSheet(key, sheet, drawSize, tierKey);
    const f = Math.max(0, Math.min(baked.cols - 1, frameIdx));
    const cell = baked.cell;
    const needTransform = scaleX !== 1 || scaleY !== 1 || rot !== 0;

    if (hitFlash > 0) {
      if (!hitScratchCanvas) {
        hitScratchCanvas = document.createElement('canvas');
        hitScratchCtx = hitScratchCanvas.getContext('2d');
      }
      if (hitScratchCanvas.width < cell || hitScratchCanvas.height < cell) {
        hitScratchCanvas.width = Math.max(hitScratchCanvas.width, cell);
        hitScratchCanvas.height = Math.max(hitScratchCanvas.height, cell);
      }
      hitScratchCtx.globalCompositeOperation = 'source-over';
      hitScratchCtx.clearRect(0, 0, cell, cell);
      hitScratchCtx.drawImage(baked.canvas, f * cell, 0, cell, cell, 0, 0, cell, cell);
      hitScratchCtx.globalCompositeOperation = 'source-atop';
      hitScratchCtx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.82, hitFlash * 7.5)})`;
      hitScratchCtx.fillRect(0, 0, cell, cell);
      hitScratchCtx.globalCompositeOperation = 'source-over';

      if (needTransform) {
        const pivotX = dx + drawSize / 2;
        const pivotY = dy + drawSize * (224 / 256);
        ctx.save();
        ctx.translate(pivotX, pivotY);
        if (rot) ctx.rotate(rot);
        ctx.scale(scaleX, scaleY);
        ctx.drawImage(hitScratchCanvas, 0, 0, cell, cell, -drawSize / 2, -drawSize * (224 / 256), drawSize, drawSize);
        ctx.restore();
      } else {
        ctx.drawImage(hitScratchCanvas, 0, 0, cell, cell, dx, dy, drawSize, drawSize);
      }
      return;
    }

    if (needTransform) {
      const pivotX = dx + drawSize / 2;
      const pivotY = dy + drawSize * (224 / 256);
      ctx.save();
      ctx.translate(pivotX, pivotY);
      if (rot) ctx.rotate(rot);
      ctx.scale(scaleX, scaleY);
      ctx.drawImage(baked.canvas, f * cell, 0, cell, cell, -drawSize / 2, -drawSize * (224 / 256), drawSize, drawSize);
      ctx.restore();
    } else {
      ctx.drawImage(baked.canvas, f * cell, 0, cell, cell, dx, dy, drawSize, drawSize);
    }
  }

  function drawCorpse(c) {
    const key = `${c.sprite}_death`;
    const sheet = IMG[key] || ensureAsset(key);
    const drawSize = Math.round(UNIT_DRAW_BASE * (c.scale || 1) * getUnitTierScale(c, !!c.isEnemy));
    const sheetDrawSize = (sheet && SHEET_SCALE_FIX[key]) ? Math.round(drawSize * SHEET_SCALE_FIX[key]) : drawSize;
    const gx = snapPx(c.x);
    const gy = snapPx(c.y);
    if (sheet) {
      const cols = Math.max(1, Math.round(sheet.naturalWidth / 256));
      const frame = Math.min(cols - 1, Math.floor(c.animT));
      const dx = snapPx(gx - sheetDrawSize / 2);
      const dy = snapPx(gy - sheetDrawSize * (224 / 256));
      ctx.save();
      ctx.globalAlpha = Math.max(0, c.fade);
      drawBakedFrame(key, sheet, frame, sheetDrawSize, dx, dy, 1, 1, 0);
      ctx.restore();
      return;
    }
    // Procedural fall-over corpse for static-HD elite/mythic/enemy sprites
    const staticImg = IMG[`${c.sprite}_static`] || ensureAsset(`${c.sprite}_static`);
    if (staticImg) {
      const baked = getBakedStaticSprite(`${c.sprite}_static`, staticImg, Math.round(drawSize * 0.64), true);
      const fallP = Math.min(1, c.animT / 7);
      ctx.save();
      ctx.globalAlpha = Math.max(0, c.fade);
      ctx.translate(gx, gy - 4);
      ctx.rotate((c.isEnemy ? 1 : -1) * fallP * 1.38);
      ctx.drawImage(baked.canvas, -baked.w / 2, -baked.h + 4, baked.w, baked.h);
      ctx.restore();
    }
  }

  function drawAnimatedUnit(u, isEnemy) {
    const animName = u.anim || 'idle';
    const uClsMeta = !isEnemy ? D.ALLY_CLASSES[u.classId] : null;
    const isFlyingUnit = !!(u.flying || (uClsMeta && uClsMeta.flying) || u.sprite === 'enemy_beholder_eye');
    let key = `${u.sprite}_${animName}`;
    // Trigger lazy on-demand fetch if this unit's sheet hasn't been loaded yet
    if (!IMG[key] && ASSET_LIST[key]) ensureUnitAssets(u.sprite);
    // Grounded 2-action units (run+attack, no separate idle sheet) stand in crisp breathing static stance when idle,
    // while flying units (Gryphon / Stormrider) gently flap wings in hover using their run cycle!
    if (!IMG[key]) {
      if (animName === 'idle' && !isFlyingUnit && IMG[`${u.sprite}_static`]) {
        key = null;
      } else if (animName === 'skill') {
        key = `${u.sprite}_attack`;
      } else {
        key = `${u.sprite}_${animName === 'attack' ? 'attack' : 'run'}`;
      }
    }
    if (!IMG[`${u.sprite}_static`] && ASSET_LIST[`${u.sprite}_static`]) ensureAsset(`${u.sprite}_static`);
    const sheet = key ? IMG[key] : null;
    const visualTier = getUnitVisualTier(u, isEnemy);
    const drawSize = Math.round(UNIT_DRAW_BASE * (u.scale || 1) * getUnitTierScale(u, isEnemy));
    const sheetDrawSize = (sheet && key && SHEET_SCALE_FIX[key]) ? Math.round(drawSize * SHEET_SCALE_FIX[key]) : drawSize;

    // Victory cheer bounce OR fresh Summon drop-in bounce!
    let cheerHop = 0;
    let spawnSx = 1, spawnSy = 1;
    if (!isEnemy && S.cheerTimer > 0) {
      const ph = (1.25 - S.cheerTimer) * 11 + (u.id || 0) * 0.9;
      cheerHop = Math.abs(Math.sin(ph)) * 11 * Math.min(1, S.cheerTimer * 1.6);
    }
    if (!isEnemy && (u.spawnPopT || 0) > 0) {
      const sp = Math.min(1, u.spawnPopT / 0.38); // 1 -> 0 (clamped so >0.38 pops never overshoot into sky)
      if (sp > 0.45) {
        const drop = (sp - 0.45) / 0.55;
        cheerHop += drop * drop * 56;
        spawnSx = 1 - drop * 0.16;
        spawnSy = 1 + drop * 0.24;
      } else {
        const sq = Math.sin((sp / 0.45) * Math.PI);
        spawnSx = 1 + sq * 0.18;
        spawnSy = 1 - sq * 0.16;
      }
    }

    const nowAura = performance.now();
    const flyLift = isFlyingUnit ? (14 + Math.sin(nowAura * 0.007 + (u.id || 0)) * 5) : 0;
    // Synced grounded stride cadence (plants cleanly at 0px on foot-contact, lifts 3~4px mid-stride so grounded units never look like they skate!)
    let runBob = 0;
    let runRot = 0;
    let runSx = 1;
    let runSy = 1;
    if (animName === 'run' && !isFlyingUnit && sheet) {
      const rCfgRun = UNIT_RUN_CFG[u.sprite];
      const rCols = rCfgRun ? rCfgRun.len : 6;
      const gaitRad = ((u.walkPhase || u.animT || 0) / Math.max(1, rCols)) * Math.PI * 2;
      const stepLift = Math.abs(Math.sin(gaitRad));
      runBob = stepLift * (rCfgRun && rCfgRun.robed ? 4.2 : 3.0);
      const faceDir = isEnemy ? (u.flipX ? 1 : -1) : (u.flipX ? -1 : 1);
      runRot = faceDir * (0.040 + 0.026 * Math.sin(gaitRad * 2));
      runSx = 1 - (stepLift - 0.35) * 0.032;
      runSy = 1 + (stepLift - 0.35) * 0.042;
    }
    const gx = snapPx(u.x);
    const gy = snapPx(u.y - cheerHop - flyLift - runBob);

    // Subtle ground contact shadow (shrinks when jumping/dropping/soaring/stepping!)
    const shadowScale = Math.max(0.50, 1 - (cheerHop + flyLift + runBob * 1.4) * 0.008);
    ctx.fillStyle = isFlyingUnit ? 'rgba(20, 24, 34, 0.24)' : 'rgba(24, 18, 12, 0.34)';
    ctx.beginPath();
    ctx.ellipse(gx, snapPx(u.y) + 2, drawSize * 0.24 * shadowScale, drawSize * 0.08 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Layered Battlefield Status Auras (never mutually exclusive — clean visual storytelling!)
    const auraPulse = 0.8 + 0.2 * Math.sin(nowAura * 0.007 + (u.id || 0));
    if (isFlyingUnit) {
      ctx.strokeStyle = isEnemy
        ? (u.flying ? `rgba(255, 130, 74, ${0.46 * auraPulse})` : `rgba(148, 255, 118, ${0.38 * auraPulse})`)
        : `rgba(116, 224, 255, ${0.42 * auraPulse})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(gx, snapPx(u.y) + 2, drawSize * 0.26, drawSize * 0.09, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (!isEnemy && uClsMeta && (uClsMeta.auraRadius || uClsMeta.warcryRadius)) {
      ctx.strokeStyle = uClsMeta.warcryRadius ? `rgba(255, 198, 88, ${0.58 * auraPulse})` : `rgba(255, 228, 122, ${0.52 * auraPulse})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(gx, snapPx(u.y) + 2, drawSize * 0.30, drawSize * 0.11, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (!isEnemy && S.phase === 'combat' && u.chargeReady) {
      ctx.strokeStyle = `rgba(255, 224, 110, ${0.85 * auraPulse})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(gx, snapPx(u.y) + 2, drawSize * 0.32, drawSize * 0.115, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // 4-Tier Visual Grandeur Hierarchy (clearly separates Base Soldier / Rare Elite / Legendary & Mythic / Prism Apex!)
    if (!isEnemy && visualTier >= 1) {
      const footY = snapPx(u.y) + 2;
      const primarySet = (uClsMeta && uClsMeta.sets && uClsMeta.sets[0]) ? getSetMeta(uClsMeta.sets[0]) : null;
      const tierAccent = (uClsMeta && uClsMeta.fusionAura) || (primarySet && primarySet.color) || (visualTier === 3 ? '#ffe278' : '#c982ff');
      if (visualTier === 1) {
        // Tier 1 (Rare Mid-Tier Elite): crisp brushed metallic crest ring
        ctx.strokeStyle = `rgba(124, 212, 255, ${0.46 * auraPulse})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(gx, footY, drawSize * 0.27, drawSize * 0.095, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (visualTier === 2) {
        // Tier 2 (Legendary Hero / Mythic Fusion): dual rotating rune crest + 2 rising element motes!
        const rx = drawSize * 0.31, ry = drawSize * 0.115;
        ctx.fillStyle = 'rgba(20, 12, 34, 0.18)';
        ctx.beginPath();
        ctx.ellipse(gx, footY, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = tierAccent;
        ctx.globalAlpha = 0.78 * auraPulse;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(gx, footY, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.lineWidth = 1.2;
        ctx.globalAlpha = 0.48 * auraPulse;
        ctx.beginPath();
        ctx.ellipse(gx, footY, rx * 0.78, ry * 0.76, 0, 0, Math.PI * 2);
        ctx.stroke();
        const rot2 = nowAura * 0.0018 + (u.id || 0);
        ctx.fillStyle = '#fff5cc';
        ctx.globalAlpha = 0.85 * auraPulse;
        for (let k = 0; k < 4; k++) {
          const a = rot2 + k * (Math.PI * 0.5);
          ctx.beginPath();
          ctx.arc(gx + Math.cos(a) * rx, footY + Math.sin(a) * ry, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = tierAccent;
        for (let k = 0; k < 2; k++) {
          const mp = (nowAura * 0.00095 + k * 0.5 + (u.id || 0) * 0.19) % 1;
          ctx.globalAlpha = Math.sin(mp * Math.PI) * 0.78;
          const mx = gx + Math.sin(nowAura * 0.003 + k * 3.1 + (u.id || 0)) * (drawSize * 0.22);
          ctx.beginPath();
          ctx.arc(mx, footY - 8 - mp * (drawSize * 0.52), 2.1 * (1 - mp * 0.35), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      } else if (visualTier === 3) {
        // Tier 3 (Prism Apex Sovereign): radiant double golden-prism halo + behind-body divine aura + 3 ascending sparks!
        const rx = drawSize * 0.34, ry = drawSize * 0.125;
        ctx.fillStyle = `rgba(255, 224, 110, ${0.14 * auraPulse})`;
        ctx.beginPath();
        ctx.arc(gx, gy - drawSize * 0.34, drawSize * 0.33, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(255, 238, 165, ${0.34 * auraPulse})`;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(gx, gy - drawSize * 0.34, drawSize * 0.30, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 226, 118, ${0.92 * auraPulse})`;
        ctx.lineWidth = 3.0;
        ctx.beginPath();
        ctx.ellipse(gx, footY, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = `rgba(148, 240, 255, ${0.65 * auraPulse})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(gx, footY, rx * 0.78, ry * 0.78, 0, 0, Math.PI * 2);
        ctx.stroke();
        const rot3 = nowAura * 0.0022 + (u.id || 0);
        for (let k = 0; k < 6; k++) {
          const a = rot3 + k * (Math.PI / 3);
          ctx.fillStyle = k % 2 === 0 ? '#fff6bd' : '#9cf4ff';
          ctx.globalAlpha = 0.90 * auraPulse;
          ctx.beginPath();
          ctx.arc(gx + Math.cos(a) * rx, footY + Math.sin(a) * ry, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
        for (let k = 0; k < 3; k++) {
          const mp = (nowAura * 0.0011 + k * 0.333 + (u.id || 0) * 0.23) % 1;
          ctx.fillStyle = k % 2 === 0 ? '#ffe878' : '#a8f4ff';
          ctx.globalAlpha = Math.sin(mp * Math.PI) * 0.88;
          const mx = gx + Math.sin(nowAura * 0.0035 + k * 2.2 + (u.id || 0)) * (drawSize * 0.25);
          ctx.beginPath();
          ctx.arc(mx, footY - 10 - mp * (drawSize * 0.62), 2.5 * (1 - mp * 0.35), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    }
    if (!isEnemy && u.isHyperCarry) {
      ctx.strokeStyle = `rgba(222, 138, 255, ${0.9 * auraPulse})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(gx, snapPx(u.y) + 2, drawSize * 0.33, drawSize * 0.125, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (!isEnemy && (u.overdriveReady || (u.wrathTimer || 0) > 0 || (u.relentlessStacks || 0) >= 3 || (D.ALLY_CLASSES[u.classId] && D.ALLY_CLASSES[u.classId].bloodRage && u.hp < u.maxHp * 0.72))) {
      const fiery = u.overdriveReady || (u.wrathTimer || 0) > 0 || (D.ALLY_CLASSES[u.classId] && D.ALLY_CLASSES[u.classId].bloodRage && u.hp < u.maxHp * 0.72);
      ctx.strokeStyle = fiery ? 'rgba(255, 112, 58, 0.9)' : 'rgba(196, 130, 255, 0.85)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(gx, snapPx(u.y) + 2, drawSize * 0.31, drawSize * 0.115, 0, 0, Math.PI * 2);
      ctx.stroke();
      if (fiery) {
        ctx.fillStyle = '#ff9848';
        for (let k = 0; k < 3; k++) {
          const fp = ((nowAura * 0.002 + k * 0.33) % 1);
          ctx.globalAlpha = (1 - fp) * 0.85;
          ctx.beginPath();
          ctx.arc(gx + Math.sin(k * 2.1 + nowAura * 0.006) * 15, snapPx(u.y) - fp * 38, 2.2 * (1 - fp * 0.5), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    }
    if (isEnemy && (u.poisonStacks || 0) > 0) {
      ctx.strokeStyle = 'rgba(92, 245, 118, 0.90)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(gx, snapPx(u.y) + 2, drawSize * 0.30, drawSize * 0.11, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (isEnemy && u.slowTimer > 0) {
      ctx.strokeStyle = 'rgba(110, 224, 255, 0.9)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(gx, snapPx(u.y) + 2, drawSize * 0.29, drawSize * 0.11, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (isEnemy && (u.armorShredTimer || 0) > 0) {
      ctx.save();
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = 'rgba(255, 168, 62, 0.92)';
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.ellipse(gx, snapPx(u.y) + 2, drawSize * 0.32, drawSize * 0.12, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const unitAlpha = (isEnemy && (u.stealthTimer || 0) > 0) ? 0.42
      : ((!isEnemy && u.isShadowClone) ? 0.68
        : ((!isEnemy && (u.blinkInvulnTimer || 0) > 0) ? 0.62 : 1));
    if (unitAlpha < 1) {
      ctx.save();
      ctx.globalAlpha = unitAlpha;
    }
    if (sheet) {
      const cols = Math.max(1, Math.round(sheet.naturalWidth / 256));
      let frame;
      if (animName === 'attack' || animName === 'skill') {
        frame = Math.min(cols - 1, Math.floor(u.animT));
      } else if (animName === 'idle' && isFlyingUnit && !IMG[`${u.sprite}_idle`]) {
        frame = Math.floor((performance.now() * 0.0085 + (u.id || 0) * 1.7)) % cols;
      } else if (animName === 'run' && cols === 8) {
        const rCfg = UNIT_RUN_CFG[u.sprite] || { startF: 2, len: 6 };
        frame = rCfg.startF + (Math.floor(u.walkPhase || u.animT) % rCfg.len);
      } else {
        frame = Math.floor(u.animT) % cols;
      }
      const dx = snapPx(gx - sheetDrawSize / 2);
      const dy = snapPx(gy - sheetDrawSize * (224 / 256));
      let sx = spawnSx * runSx;
      let sy = spawnSy * runSy;
      if (u.flipX) sx = -sx;
      const outlineTier = getUnitOutlineTier(u, isEnemy);
      drawBakedFrame(key, sheet, frame, sheetDrawSize, dx, dy, sx, sy, u.hitFlash || 0, outlineTier, runRot);
    } else if (IMG[`${u.sprite}_static`]) {
      // High-definition baked static sprite (allies, mythics & new enemies) with directional procedural motion!
      const sKey = `${u.sprite}_static`;
      const uCls = !isEnemy ? D.ALLY_CLASSES[u.classId] : null;
      const isFly = !!(u.flying || (uCls && uCls.flying) || u.sprite === 'enemy_beholder_eye');
      const isCannon = !!(uCls && uCls.proj === 'cannon');
      const isRanged = isEnemy ? !!u.proj : !!(uCls && uCls.role === 'ranged');
      const faceDir = isEnemy ? (u.flipX ? 1 : -1) : (u.flipX ? -1 : 1);
      const baked = getBakedStaticSprite(sKey, IMG[sKey], Math.round(drawSize * (isFly ? 0.66 : 0.64)), getUnitOutlineTier(u, isEnemy));
      const phase = nowAura * 0.0055 + (u.id || 0) * 1.3;
      let sx = spawnSx, sy = spawnSy, offX = 0, offY = 0, rot = 0;
      if (isFly) {
        offY = -12 - Math.sin(phase * 1.35) * 6;
        rot = faceDir * (animName === 'run' ? 0.09 : Math.sin(phase * 0.9) * 0.03);
      } else if (animName === 'run') {
        // Crisp tabletop-piece hop stride for static elite sprites so they never look like sliding cutouts
        const hopPhase = ((u.walkPhase || u.animT) * 0.55) % Math.PI;
        const hop = Math.sin(hopPhase);
        offY = -hop * 12;
        rot = faceDir * 0.08 * Math.cos(hopPhase);
        sx *= 1 - hop * 0.04;
        sy *= 1 + hop * 0.05;
      } else {
        const breath = Math.sin(phase) * 0.024;
        sx *= 1 - breath * 0.7;
        sy *= 1 + breath;
      }
      if (u.attackAnimTimer > 0) {
        const prog = Math.max(0, Math.min(1, 1 - u.attackAnimTimer / 0.44));
        const strike = Math.sin(prog * Math.PI);
        if (isCannon) {
          offX -= faceDir * strike * 8.5;
          rot -= faceDir * strike * 0.14;
          sx *= 1 + strike * 0.08;
          sy *= 1 - strike * 0.06;
        } else if (isRanged) {
          offY -= strike * 5;
          rot += faceDir * strike * 0.08;
          sy *= 1 + strike * 0.06;
        } else {
          offX += faceDir * (prog < 0.35 ? -6 * (prog / 0.35) : 13 * Math.sin(((prog - 0.35) / 0.65) * Math.PI));
          rot += faceDir * (prog < 0.35 ? -0.10 : 0.18 * Math.sin(((prog - 0.35) / 0.65) * Math.PI));
        }
      }
      if (u.flipX) sx = -sx;
      ctx.save();
      ctx.translate(gx + offX, gy + offY);
      if (rot) ctx.rotate(rot);
      ctx.scale(sx, sy);
      if (u.hitFlash > 0) {
        if (!hitScratchCanvas) {
          hitScratchCanvas = document.createElement('canvas');
          hitScratchCtx = hitScratchCanvas.getContext('2d');
        }
        const cw = baked.canvas.width, ch = baked.canvas.height;
        if (hitScratchCanvas.width < cw || hitScratchCanvas.height < ch) {
          hitScratchCanvas.width = Math.max(hitScratchCanvas.width, cw);
          hitScratchCanvas.height = Math.max(hitScratchCanvas.height, ch);
        }
        hitScratchCtx.globalCompositeOperation = 'source-over';
        hitScratchCtx.clearRect(0, 0, cw, ch);
        hitScratchCtx.drawImage(baked.canvas, 0, 0);
        hitScratchCtx.globalCompositeOperation = 'source-atop';
        hitScratchCtx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.82, u.hitFlash * 7.5)})`;
        hitScratchCtx.fillRect(0, 0, cw, ch);
        hitScratchCtx.globalCompositeOperation = 'source-over';
        ctx.drawImage(hitScratchCanvas, 0, 0, cw, ch, -baked.w / 2, -baked.h + 4, baked.w, baked.h);
      } else {
        ctx.drawImage(baked.canvas, -baked.w / 2, -baked.h + 4, baked.w, baked.h);
      }
      ctx.restore();
    }
    if (unitAlpha < 1) ctx.restore();

    // Stun orbiting stars above head
    if (isEnemy && u.stunTimer > 0) {
      const syHead = snapPx(gy - drawSize * 0.84);
      const ang = performance.now() * 0.008;
      ctx.fillStyle = '#ffe56b';
      for (let i = 0; i < 3; i++) {
        const a = ang + (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(gx + Math.cos(a) * 15, syHead + Math.sin(a) * 4.5, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Queue Kingdom Rush top-layer HP bar (drawn after all units so never occluded by frontlines!)
    if (isEnemy || S.phase === 'combat' || u.hp < u.maxHp) {
      const bw = u.isBoss ? 70 : (!isEnemy && (u.grade === 'prism' || u.grade === 'legendary') ? 38 : 32);
      const by = gy - drawSize * (u.isBoss ? 0.78 : 0.75);
      hpBarQueue.push({
        cx: gx,
        y: by,
        w: bw,
        ratio: u.hp / Math.max(1, u.maxHp),
        bossName: u.isBoss ? u.name : null,
        opts: {
          isBoss: !!u.isBoss,
          isHero: !isEnemy && (u.grade === 'prism' || u.grade === 'legendary'),
          hitFlash: u.hitFlash || 0,
          unit: u,
        },
      });
    }

    // Clean battlefield feet: LV text pill removed (represented by unit color-coded outline!); only 2★/3★ golden stars shown cleanly!
    if (!isEnemy && S.phase === 'prep') {
      if ((u.star || 1) >= 2) {
        ctx.font = '900 11px -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.strokeStyle = '#181020';
        ctx.lineWidth = 2.6;
        const stars = '★'.repeat(u.star);
        ctx.strokeText(stars, gx, gy + 10);
        ctx.fillStyle = u.star >= 3 ? '#fff3a8' : '#ffd859';
        ctx.fillText(stars, gx, gy + 10);
      }

      // Pulsing "可融合" badge above eligible heroes during Prep so fusion discovery is effortless!
      if (S.phase === 'prep' && !S.spinning && !u.isSummon) {
        const fOpt = findFusionOption(u);
        if (fOpt) {
          const bob = Math.sin(nowAura * 0.008 + u.id) * 2.5;
          const fy = snapPx(gy - drawSize * 0.80 + bob);
          const isMythic = fOpt.kind === 'mythic';
          ctx.save();
          ctx.fillStyle = isMythic ? 'rgba(98, 28, 136, 0.92)' : 'rgba(34, 72, 118, 0.90)';
          ctx.strokeStyle = isMythic ? '#ffe278' : '#7ae8ff';
          ctx.lineWidth = 1.5;
          roundRect(ctx, gx - 25, fy - 9, 50, 17, 8.5, true, true);
          ctx.font = '900 9.5px -apple-system, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = isMythic ? '#fff3b8' : '#e0f8ff';
          ctx.fillText(isMythic ? '神话融合' : '可融合', gx, fy);
          ctx.restore();
        }
      }
    }
  }

  // ===== Zero-Allocation Biome Atmospheric Particle Engine (60fps) =====
  const AMBIENT_MOTES = Array.from({ length: IS_MOBILE ? 12 : 24 }, (_, i) => ({
    x: (i * 97) % 720,
    y: 90 + ((i * 61) % 620),
    r: 1.6 + (i % 4) * 0.7,
    vx: 6 + (i % 5) * 4,
    vy: -6 - (i % 4) * 3,
    phase: i * 0.75,
  }));

  function renderBiomeAmbience(now) {
    const sid = S.stageId || 1;
    ctx.save();
    for (let i = 0; i < AMBIENT_MOTES.length; i++) {
      const m = AMBIENT_MOTES[i];
      const t = now * 0.001;
      let px, py, alpha, col, rx = m.r, ry = m.r;
      if (sid === 1) {
        // Stage 1: Sunlit golden pollen motes drifting softly
        px = (m.x + t * m.vx) % 740 - 10;
        py = m.y + Math.sin(t * 1.4 + m.phase) * 14;
        alpha = 0.28 + 0.25 * Math.sin(t * 2.2 + m.phase);
        col = '#fff2b0';
      } else if (sid === 2) {
        // Stage 2: Blinking warm golden fireflies over Duskwood
        px = (m.x + Math.sin(t * 0.7 + m.phase) * 26 + 720) % 720;
        py = m.y + Math.cos(t * 0.9 + m.phase) * 18;
        alpha = Math.max(0.05, 0.55 * Math.sin(t * 2.8 + m.phase));
        col = '#ffe680';
        rx = m.r * 1.15; ry = m.r * 1.15;
      } else if (sid === 3) {
        // Stage 3: Warm sunlit canyon wind dust streaks
        px = (m.x + t * (m.vx * 3.2)) % 760 - 20;
        py = m.y + Math.sin(t * 1.1 + m.phase) * 8;
        alpha = 0.24 + 0.14 * Math.sin(t * 2 + m.phase);
        col = '#ffd6a6';
        rx = m.r * 3.6; ry = m.r * 0.65;
      } else if (sid === 4) {
        // Stage 4: Rising luminous emerald marsh spores
        px = (m.x + Math.sin(t * 1.2 + m.phase) * 16 + 720) % 720;
        py = 710 - (((m.y + t * 18) % 580));
        alpha = 0.32 + 0.26 * Math.sin(t * 2.4 + m.phase);
        col = '#6effb0';
      } else if (sid === 5) {
        // Stage 5: Rising glowing volcanic embers & ash sparks
        px = (m.x + Math.sin(t * 2.1 + m.phase) * 22 + t * 14) % 720;
        py = 720 - (((m.y + t * 34) % 620));
        alpha = 0.42 + 0.38 * Math.sin(t * 4.5 + m.phase);
        col = i % 2 === 0 ? '#ff8b3d' : '#ffd866';
      } else {
        // Stage 6: Floating cosmic violet & cyan Void rift motes
        px = (m.x + Math.cos(t * 0.8 + m.phase) * 24 + 720) % 720;
        py = 680 - (((m.y + t * 14) % 580));
        alpha = 0.36 + 0.32 * Math.sin(t * 3.1 + m.phase);
        col = i % 2 === 0 ? '#d280ff' : '#6ceeff';
      }
      ctx.globalAlpha = alpha;
      ctx.fillStyle = col;
      const parX = ((px - (UI.camX || 0) * 0.55) % 760 + 760) % 760 - 20;
      ctx.beginPath();
      ctx.ellipse(parX, py, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function render() {
    const now = performance.now();
    // Subtle micro screen shake on Boss arrival / Prism Jackpot / Blast
    const doShake = UI.shakeT > 0;
    if (doShake) {
      ctx.save();
      const s = UI.shakeMag * (UI.shakeT / 0.36);
      ctx.translate((Math.random() * 2 - 1) * s, (Math.random() * 2 - 1) * s);
    }

    // 1. Upper 58% Full-Bleed Panoramic Stage Battlefield (Algorithm 2: 1:1 offscreen copy + smooth combat camera pan)
    const camX = UI.camX || 0;
    if (assetsReady && bakedBgStageId !== (S.stageId || 1)) bakeStaticBg(S.stageId || 1);
    if (bakedBg) {
      const vw = Math.round(LW * RENDER_DPR);
      const sx = Math.max(0, Math.min(bakedBg.width - vw, Math.round(camX * RENDER_DPR)));
      ctx.drawImage(bakedBg, sx, 0, vw, bakedBg.height, 0, 0, LW, 748);
    } else {
      ctx.fillStyle = '#5c9142';
      ctx.fillRect(0, 0, LW, 748);
    }

    // Living Biome Atmospheric Particles (fireflies, embers, spores, canyon dust, void motes)
    renderBiomeAmbience(now);

    // Crimson thunderstorm overlay on Boss or Judgment waves
    const wCfg = getCurrentWaveCfg();
    if (S.phase === 'combat' && (wCfg.isBoss || wCfg.isJudgment)) {
      ctx.fillStyle = 'rgba(130, 22, 22, 0.22)';
      ctx.fillRect(0, 0, LW, 748);
    }

    // Left-edge Base Defense Danger Warning & Breach Impact Vignette (Slotbound left-exit clarity!)
    if (S.phase === 'combat') {
      const hasDanger = S.enemies.some((e) => e.alive && (e.breaching || e.x < 185));
      if (hasDanger || UI.breachFlashT > 0) {
        const pulse = hasDanger ? (0.24 + 0.16 * Math.sin(now * 0.015)) : 0;
        const flash = UI.breachFlashT > 0 ? Math.min(1, UI.breachFlashT / 0.56) * 0.62 : 0;
        const a = Math.min(0.82, Math.max(pulse, flash));
        const lg = ctx.createLinearGradient(0, 0, 118, 0);
        lg.addColorStop(0, `rgba(235, 32, 32, ${a})`);
        lg.addColorStop(0.45, `rgba(210, 24, 24, ${a * 0.42})`);
        lg.addColorStop(1, 'rgba(210, 24, 24, 0)');
        ctx.fillStyle = lg;
        ctx.fillRect(0, 260, 118, 465);
      }
    }

    // Prep Phase Right-side Scout Preview Plaque (smoothly yields while celebration banner is active)
    if (S.phase === 'prep') {
      const nextAlpha = S.bannerTimer > 0.28 ? 0 : (S.bannerTimer > 0 ? Math.max(0, 1 - S.bannerTimer / 0.28) : 1);
      if (nextAlpha > 0.02) {
        ctx.save();
        ctx.globalAlpha = nextAlpha;
        if (IMG.ui_next_wave_red) {
          ctx.drawImage(IMG.ui_next_wave_red, 410, 282, 214, 42);
        }
        ctx.font = '800 13px -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#fff0dc';
        ctx.fillText(`下一波: ${wCfg.title}`, 502, 303);

        // Micro Tactical Threat Badges right under Next-Wave Plaque (instant counter-formation hint, 0 extra buttons!)
        const threatList = [];
        const spawnTypes = new Set((wCfg.spawns || []).map((sp) => sp.type));
        if (spawnTypes.has('boss_orc') || spawnTypes.has('boss_abyss_lord')) threatList.push({ txt: '🎯锁最远', bg: 'rgba(175,30,52,0.88)', fg: '#ffd2da' });
        if (spawnTypes.has('gargoyle')) threatList.push({ txt: '🦇空袭', bg: 'rgba(66,76,104,0.92)', fg: '#ffd6a8' });
        if (spawnTypes.has('beholder_eye')) threatList.push({ txt: '👁狙高攻', bg: 'rgba(28,108,82,0.90)', fg: '#d4ff9c' });
        if (spawnTypes.has('shadow_stalker')) threatList.push({ txt: '⚠潜行切后', bg: 'rgba(116,42,168,0.88)', fg: '#ecc8ff' });
        if (spawnTypes.has('orc_shaman')) threatList.push({ txt: '💚敌奶', bg: 'rgba(26,118,62,0.88)', fg: '#c4ffd2' });
        if (spawnTypes.has('orc_shielder')) threatList.push({ txt: '🛡重甲', bg: 'rgba(42,84,128,0.88)', fg: '#cfe8ff' });
        if (spawnTypes.has('goblin_bomber')) threatList.push({ txt: '💥自爆', bg: 'rgba(168,78,20,0.88)', fg: '#ffe0b8' });
        if (spawnTypes.has('blight_necro')) threatList.push({ txt: '💀召唤', bg: 'rgba(24,106,102,0.88)', fg: '#c4fff4' });
        const shownThreats = threatList.slice(0, 3);
        if (shownThreats.length > 0) {
          ctx.font = '800 11px -apple-system, sans-serif';
          const gap = 5;
          const widths = shownThreats.map((th) => Math.ceil(ctx.measureText(th.txt).width) + 12);
          const totalW = widths.reduce((a, b) => a + b, 0) + gap * (shownThreats.length - 1);
          let bx = Math.round(502 - totalW / 2);
          for (let ti = 0; ti < shownThreats.length; ti++) {
            const th = shownThreats[ti];
            const bw = widths[ti];
            ctx.fillStyle = th.bg;
            ctx.strokeStyle = 'rgba(255, 240, 210, 0.32)';
            ctx.lineWidth = 1;
            roundRect(ctx, bx, 325, bw, 19, 9, true, true);
            ctx.fillStyle = th.fg;
            ctx.fillText(th.txt, bx + bw / 2, 335);
            bx += bw + gap;
          }
        }
        ctx.restore();
      }
    }

    // ===== World-Space Battlefield Camera Transform (Shifts right smoothly on combat start!) =====
    ctx.save();
    if (camX !== 0) ctx.translate(-snapPx(camX), 0);

    // Clean Slotbound-style free deployment boundary + 3-band tactical zones + range/heal/taunt rings when dragging!
    if (S.phase === 'prep' && S.draggingUnit) {
      const dragU = S.draggingUnit;
      const dragCls = D.ALLY_CLASSES[dragU.classId] || {};
      const isPriest = !!(dragU.branch && dragU.branch.id === 'priest') || !!(dragCls.sanctuaryHeal);
      const isArchpriest = !!(dragCls.sanctuaryHeal);
      const isSniper = !!(dragU.branch && dragU.branch.id === 'sniper');
      const preferZ = isPriest ? 'mid' : (dragCls.preferZone || (dragCls.role === 'melee' ? 'front' : 'back'));
      const z = DEPLOY_ZONE;
      const zY = z.minY - 12;
      const zH = (z.maxY + 12) - zY;
      const x0 = z.minX - 16;
      const x1 = 256;
      const x2 = 410;
      const x3 = z.maxX + 16;

      ctx.save();
      const zones = [
        { key: 'back',  x: x0, w: x1 - x0, label: '后排输出' },
        { key: 'mid',   x: x1, w: x2 - x1, label: '中排支援/穿刺' },
        { key: 'front', x: x2, w: x3 - x2, label: '前排抗线' },
      ];
      for (const zn of zones) {
        const active = zn.key === preferZ;
        ctx.fillStyle = active ? 'rgba(126, 232, 160, 0.11)' : 'rgba(244, 197, 82, 0.04)';
        roundRect(ctx, zn.x + 2, zY + 2, zn.w - 4, zH - 4, 10, true, false);
        ctx.font = active ? '800 12px -apple-system, sans-serif' : '700 11px -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        const zLbl = active ? `★ ${zn.label}` : zn.label;
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(18, 16, 24, 0.78)';
        ctx.strokeText(zLbl, zn.x + zn.w / 2, zY + 6);
        ctx.fillStyle = active ? '#b6ffce' : '#f4e4bc';
        ctx.fillText(zLbl, zn.x + zn.w / 2, zY + 6);
      }
      ctx.strokeStyle = 'rgba(244, 197, 82, 0.30)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(x1, zY + 4); ctx.lineTo(x1, zY + zH - 4);
      ctx.moveTo(x2, zY + 4); ctx.lineTo(x2, zY + zH - 4);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(244, 197, 82, 0.48)';
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 5]);
      roundRect(ctx, x0, zY, x3 - x0, zH, 14, false, true);

      // Projected tactical range / heal / taunt circle around dragged unit!
      const showRange = isArchpriest ? (dragCls.healRadius || 270)
        : (isPriest ? 285
          : (dragCls.tauntRadius ? dragCls.tauntRadius
            : Math.max(dragU.range || dragCls.range || 78, 78)));
      const ringCol = isPriest ? 'rgba(116, 240, 152, 0.72)'
        : (dragCls.tauntRadius ? 'rgba(104, 212, 255, 0.72)'
          : (dragCls.flying ? 'rgba(108, 228, 255, 0.68)'
            : (dragCls.shadowBlink ? 'rgba(208, 134, 255, 0.70)'
              : (isSniper ? 'rgba(255, 218, 92, 0.74)' : 'rgba(244, 197, 82, 0.52)'))));
      const ringFill = isPriest ? 'rgba(116, 240, 152, 0.08)'
        : (dragCls.tauntRadius ? 'rgba(104, 212, 255, 0.09)'
          : 'rgba(244, 197, 82, 0.05)');
      ctx.fillStyle = ringFill;
      ctx.strokeStyle = ringCol;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.ellipse(dragU.x, dragU.y + 2, showRange, Math.round(showRange * 0.42), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (dragCls.guardRadius) {
        ctx.strokeStyle = 'rgba(148, 236, 255, 0.85)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.ellipse(dragU.x, dragU.y + 2, dragCls.guardRadius, Math.round(dragCls.guardRadius * 0.42), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (dragCls.auraRadius) {
        const aRad = (dragU.branch && dragU.branch.id === 'war_cantor') ? 230 : dragCls.auraRadius;
        ctx.strokeStyle = 'rgba(255, 228, 120, 0.85)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.ellipse(dragU.x, dragU.y + 2, aRad, Math.round(aRad * 0.42), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (dragCls.warcryRadius) {
        ctx.strokeStyle = 'rgba(255, 198, 88, 0.82)';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.ellipse(dragU.x, dragU.y + 2, dragCls.warcryRadius, Math.round(dragCls.warcryRadius * 0.42), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Ground placement ring under dragged unit
      ctx.fillStyle = 'rgba(244, 197, 82, 0.26)';
      ctx.strokeStyle = '#f4c552';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(dragU.x, dragU.y + 2, 30, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Compact Tactical Role Tag Pill above dragged unit
      const roleIcon = isPriest ? '💚' : (isSniper ? '🎯' : (dragCls.tacticalIcon || '⚔'));
      const roleLabel = isArchpriest ? '270圣域奶+光环'
        : (isPriest ? '285圣光阵奶'
          : (isSniper ? '狙击后排' : (dragCls.tacticalTag || (dragCls.role === 'ranged' ? '远程输出' : '前排近战'))));
      const pillTxt = `${roleIcon} ${roleLabel}`;
      ctx.font = '800 12px -apple-system, sans-serif';
      const pw = Math.ceil(ctx.measureText(pillTxt).width) + 18;
      const px = Math.round(dragU.x - pw / 2);
      const py = Math.round(dragU.y - 118);
      ctx.fillStyle = 'rgba(20, 18, 30, 0.88)';
      ctx.strokeStyle = ringCol;
      ctx.lineWidth = 1.5;
      roundRect(ctx, px, py, pw, 22, 11, true, true);
      ctx.fillStyle = '#fff5dc';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pillTxt, dragU.x, py + 11);
      ctx.restore();
    }

    // Boss Telegraphed Ground-Slam Crimson Danger Ring + Furthest-Ally Lock-On Sightline (under units!)
    for (const e of S.enemies) {
      if (!e.alive) continue;
      if (e.farSnipeTelegraph && e.farSnipeTelegraph.target && e.farSnipeTelegraph.target.alive) {
        const ft = e.farSnipeTelegraph;
        const prog = 1 - Math.max(0, ft.timer / ft.maxTimer);
        const tx = ft.target.x;
        const ty = ft.target.y;
        ctx.save();
        ctx.strokeStyle = `rgba(255, 58, 92, ${0.42 + prog * 0.55})`;
        ctx.lineWidth = 1.8 + prog * 2.8;
        ctx.setLineDash([8, 5]);
        ctx.beginPath();
        ctx.moveTo(e.x - 16, e.y - 66);
        ctx.lineTo(tx, ty - 32);
        ctx.stroke();
        ctx.setLineDash([]);
        const rr = 48 - prog * 22;
        ctx.fillStyle = `rgba(255, 42, 76, ${0.14 + prog * 0.20})`;
        ctx.strokeStyle = `rgba(255, 92, 118, ${0.72 + prog * 0.28})`;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(tx, ty + 2, rr, rr * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      if (!e.slamTelegraph) continue;
      const st = e.slamTelegraph;
      const prog = 1 - Math.max(0, st.timer / st.maxTimer);
      ctx.save();
      ctx.fillStyle = `rgba(235, 42, 42, ${0.14 + prog * 0.24})`;
      ctx.strokeStyle = `rgba(255, 92, 72, ${0.75 + prog * 0.25})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(st.x, st.y, st.r, st.r * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = `rgba(255, 110, 72, ${0.26 * prog})`;
      ctx.beginPath();
      ctx.ellipse(st.x, st.y, st.r * prog, st.r * 0.42 * prog, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Draw Fallen Corpses (16-frame death animations fading on ground)
    for (const c of S.corpses) {
      drawCorpse(c);
    }

    // Draw Units sorted by Y depth
    hpBarQueue.length = 0;
    const renderList = [
      ...S.allies.filter((u) => u.alive && !((u.recallDelay || 0) > 0)).map((u) => ({ u, enemy: false })),
      ...S.enemies.filter((e) => e.alive).map((e) => ({ u: e, enemy: true })),
    ].sort((a, b) => a.u.y - b.u.y);
    for (const item of renderList) {
      drawAnimatedUnit(item.u, item.enemy);
    }

    // Dedicated Top-Layer HP Bars & Boss Nameplates (never occluded by front units)
    for (let i = 0; i < hpBarQueue.length; i++) {
      const hb = hpBarQueue[i];
      drawUnitHpBar(hb.cx, hb.y, hb.w, hb.ratio, hb.opts);
      if (hb.bossName) {
        ctx.save();
        ctx.font = '900 13px -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#000';
        ctx.strokeText(`👑 ${hb.bossName}`, hb.cx, hb.y - 8);
        ctx.fillStyle = '#ffeaa7';
        ctx.fillText(`👑 ${hb.bossName}`, hb.cx, hb.y - 8);
        ctx.restore();
      }
    }

    // Live Prep-Phase Tactical Reticles (Idea 2: instant visual feedback as you drag heroes to counter Boss / Beholder / Bomber / Stealth!)
    if (S.phase === 'prep' && !S.absorbDrawer && S.allies.length > 0 && wCfg && wCfg.spawns) {
      const livingAllies = S.allies.filter((a) => a.alive && !((a.recallDelay || 0) > 0));
      if (livingAllies.length > 0) {
        const upTypes = new Set(wCfg.spawns.map((sp) => sp.type));
        const hasBossSnipe = upTypes.has('boss_orc') || upTypes.has('boss_abyss_lord');
        const hasBeholder = upTypes.has('beholder_eye');
        const hasBomber = upTypes.has('goblin_bomber');
        const hasStealth = upTypes.has('shadow_stalker');
        const pulse = 0.5 + 0.5 * Math.sin(now * 0.0075);

        // 1. Stealth Ambush Backline Zone (turns emerald green when a melee/taunt bodyguard covers the rear!)
        if (hasStealth) {
          const ax = 128, ay = 498;
          let guarded = false;
          for (const a of livingAllies) {
            const cls = D.ALLY_CLASSES[a.classId] || {};
            const dist = Math.hypot(a.x - ax, a.y - ay);
            if ((cls.tauntRadius && dist <= cls.tauntRadius) || (cls.role === 'melee' && dist <= 98)) {
              guarded = true;
              break;
            }
          }
          ctx.save();
          ctx.fillStyle = guarded ? `rgba(68, 224, 138, ${0.11 + pulse * 0.08})` : `rgba(168, 72, 232, ${0.13 + pulse * 0.09})`;
          ctx.strokeStyle = guarded ? `rgba(112, 255, 174, ${0.78 + pulse * 0.2})` : `rgba(216, 132, 255, ${0.72 + pulse * 0.22})`;
          ctx.lineWidth = 2.2;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.ellipse(ax, ay, 66, 32, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.setLineDash([]);
          const stTxt = guarded ? '🛡 后排反潜就绪' : '⚠ 潜行绕后区';
          ctx.font = '800 11.5px -apple-system, sans-serif';
          const tw = Math.ceil(ctx.measureText(stTxt).width) + 14;
          ctx.fillStyle = guarded ? 'rgba(18, 56, 36, 0.92)' : 'rgba(54, 18, 76, 0.92)';
          roundRect(ctx, ax - tw / 2, ay + 24, tw, 20, 10, true, true);
          ctx.fillStyle = guarded ? '#b8ffd4' : '#f0c8ff';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(stTxt, ax, ay + 34.5);
          ctx.restore();
        }

        // 2. Goblin Bomber Blast Radius around Frontmost Ally (drag bait forward or spread teammates out to clear splash warning!)
        if (hasBomber) {
          let frontAlly = livingAllies[0];
          for (const a of livingAllies) {
            if (a.x > frontAlly.x) frontAlly = a;
          }
          const blastR = 95;
          const splashVictims = livingAllies.filter((a) => a.id !== frontAlly.id && Math.hypot(a.x - frontAlly.x, a.y - frontAlly.y) <= blastR);
          const safeSolo = splashVictims.length === 0;
          ctx.save();
          ctx.fillStyle = safeSolo ? `rgba(104, 224, 148, ${0.08 + pulse * 0.05})` : `rgba(255, 92, 38, ${0.12 + pulse * 0.08})`;
          ctx.strokeStyle = safeSolo ? `rgba(128, 244, 168, ${0.72 + pulse * 0.2})` : `rgba(255, 134, 58, ${0.78 + pulse * 0.2})`;
          ctx.lineWidth = 2.2;
          ctx.setLineDash([7, 5]);
          ctx.beginPath();
          ctx.ellipse(frontAlly.x, frontAlly.y + 2, blastR, Math.round(blastR * 0.44), 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.setLineDash([]);
          for (const v of splashVictims) {
            ctx.strokeStyle = `rgba(255, 84, 62, ${0.65 + pulse * 0.3})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(v.x, v.y + 2, 28, 12, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          const bTxt = safeSolo ? '✓ 单人排雷安全' : `💥 自爆波及 ${splashVictims.length + 1}人`;
          ctx.font = '800 11.5px -apple-system, sans-serif';
          const bw = Math.ceil(ctx.measureText(bTxt).width) + 14;
          const by = Math.round(frontAlly.y - 98);
          ctx.fillStyle = safeSolo ? 'rgba(18, 56, 36, 0.92)' : 'rgba(92, 28, 12, 0.94)';
          ctx.strokeStyle = safeSolo ? '#86f6b4' : '#ff9c54';
          ctx.lineWidth = 1.4;
          roundRect(ctx, frontAlly.x - bw / 2, by, bw, 20, 10, true, true);
          ctx.fillStyle = safeSolo ? '#c4ffe0' : '#ffe2be';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(bTxt, frontAlly.x, by + 10.5);
          ctx.restore();
        }

        // 3. Boss Furthest-Ally Lock-On Crosshair 🎯 (drag a tank to the leftmost position to soak Boss laser!)
        if (hasBossSnipe) {
          let furthest = livingAllies[0];
          for (const a of livingAllies) {
            if (a.x < furthest.x) furthest = a;
          }
          const cx = snapPx(furthest.x);
          const cy = snapPx(furthest.y - 34);
          const rr = 24 + pulse * 4;
          ctx.save();
          ctx.strokeStyle = `rgba(255, 56, 86, ${0.78 + pulse * 0.22})`;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(cx, cy, rr, 0, Math.PI * 2);
          ctx.moveTo(cx - rr - 6, cy); ctx.lineTo(cx - rr + 6, cy);
          ctx.moveTo(cx + rr - 6, cy); ctx.lineTo(cx + rr + 6, cy);
          ctx.moveTo(cx, cy - rr - 6); ctx.lineTo(cx, cy - rr + 6);
          ctx.moveTo(cx, cy + rr - 6); ctx.lineTo(cx, cy + rr + 6);
          ctx.stroke();
          const tTxt = '🎯 BOSS锁最远';
          ctx.font = '900 11.5px -apple-system, sans-serif';
          const tw = Math.ceil(ctx.measureText(tTxt).width) + 14;
          const ty = Math.round(furthest.y - 98);
          ctx.fillStyle = 'rgba(112, 16, 32, 0.94)';
          ctx.strokeStyle = '#ff6b86';
          ctx.lineWidth = 1.5;
          roundRect(ctx, cx - tw / 2, ty, tw, 20, 10, true, true);
          ctx.fillStyle = '#ffd8e0';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(tTxt, cx, ty + 10.5);
          ctx.restore();
        }

        // 4. Beholder Highest-ATK Lock-On Eye 👁 (shows green guard tether when Dwarf Bulwark protects them!)
        if (hasBeholder) {
          let topAtk = livingAllies[0];
          for (const a of livingAllies) {
            if ((a.atk || 0) > (topAtk.atk || 0)) topAtk = a;
          }
          let guardian = null;
          for (const a of livingAllies) {
            if (a.id === topAtk.id) continue;
            const cls = D.ALLY_CLASSES[a.classId] || {};
            if (cls.guardRadius && Math.hypot(a.x - topAtk.x, a.y - topAtk.y) <= cls.guardRadius) {
              guardian = a;
              break;
            }
          }
          const cx = snapPx(topAtk.x);
          const cy = snapPx(topAtk.y - 34);
          ctx.save();
          if (guardian) {
            ctx.strokeStyle = `rgba(110, 244, 192, ${0.65 + pulse * 0.25})`;
            ctx.lineWidth = 2.4;
            ctx.setLineDash([5, 4]);
            ctx.beginPath();
            ctx.moveTo(guardian.x, guardian.y - 26);
            ctx.lineTo(cx, cy);
            ctx.stroke();
            ctx.setLineDash([]);
          }
          ctx.strokeStyle = guardian ? `rgba(104, 244, 186, ${0.8 + pulse * 0.2})` : `rgba(255, 198, 72, ${0.78 + pulse * 0.22})`;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(cx, cy, 22 + pulse * 3, 0, Math.PI * 2);
          ctx.stroke();
          const eTxt = guardian ? '🛡 邪眼受护卫' : '👁 邪眼狙高攻';
          ctx.font = '800 11.5px -apple-system, sans-serif';
          const ew = Math.ceil(ctx.measureText(eTxt).width) + 14;
          const ey = Math.round(topAtk.y - (hasBossSnipe && topAtk.id === livingAllies.reduce((m, x) => x.x < m.x ? x : m, livingAllies[0]).id ? 120 : 98));
          ctx.fillStyle = guardian ? 'rgba(18, 62, 46, 0.94)' : 'rgba(62, 44, 12, 0.94)';
          ctx.strokeStyle = guardian ? '#88ffd2' : '#ffd86b';
          ctx.lineWidth = 1.4;
          roundRect(ctx, cx - ew / 2, ey, ew, 20, 10, true, true);
          ctx.fillStyle = guardian ? '#d0ffec' : '#fff0be';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(eTxt, cx, ey + 10.5);
          ctx.restore();
        }
      }
    }

    // Battlefield In-Place Absorb / Mythic Fusion Visuals (Stage Spotlight, Rotating Rune Circles, Helix Siphon Arc & Floating Parchment Bubble)
    if (S.phase === 'prep' && S.absorbDrawer) {
      const keeper = S.allies.find((x) => x.id === S.absorbDrawer.keeperId) || null;
      const donor = S.absorbDrawer.donorId ? (S.allies.find((x) => x.id === S.absorbDrawer.donorId) || null) : null;

      // Subtle non-blur warm stage vignette (gently dims edges so Keeper & Donor pop cleanly!)
      ctx.save();
      const vg = ctx.createRadialGradient(
        keeper ? keeper.x : 360, keeper ? keeper.y - 30 : 480, 120,
        360, 460, 440
      );
      vg.addColorStop(0, 'rgba(18, 10, 28, 0)');
      vg.addColorStop(1, 'rgba(14, 8, 24, 0.30)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, LW, 710);
      ctx.restore();

      // Draw crisp golden padlock badges above all locked heroes so Hold-to-Absorb safety is immediately visible
      for (const a of S.allies) {
        if (!a.alive || !a.locked || a.isSummon) continue;
        const lx = snapPx(a.x);
        const ly = snapPx(a.y - 78 + Math.sin(now * 0.005 + a.id) * 1.6);
        ctx.save();
        ctx.fillStyle = '#261a10';
        ctx.strokeStyle = '#f4c552';
        ctx.lineWidth = 2;
        roundRect(ctx, lx - 9, ly - 2, 18, 14, 3, true, true);
        ctx.beginPath();
        ctx.arc(lx, ly - 2, 5.5, Math.PI, 0);
        ctx.strokeStyle = '#f4c552';
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.fillStyle = '#f4c552';
        ctx.beginPath();
        ctx.arc(lx, ly + 4, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      const pulse = 0.5 + 0.5 * Math.sin(now * 0.0075);
      if (keeper) {
        // Rotating 8-tick golden ascension rune circle beneath Keeper!
        const kx = snapPx(keeper.x);
        const ky = snapPx(keeper.y + 3);
        const rot = now * 0.0014;
        ctx.save();
        ctx.fillStyle = `rgba(255, 214, 96, ${0.18 + pulse * 0.14})`;
        ctx.strokeStyle = '#ffe278';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.ellipse(kx, ky, 35 + pulse * 3.5, 13.5 + pulse * 1.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Outer rotating rune ticks
        ctx.strokeStyle = 'rgba(255, 238, 166, 0.85)';
        ctx.lineWidth = 2;
        for (let t = 0; t < 8; t++) {
          const ang = rot + (t * Math.PI) / 4;
          const x1 = kx + Math.cos(ang) * 39;
          const y1 = ky + Math.sin(ang) * 15.2;
          const x2 = kx + Math.cos(ang) * 45;
          const y2 = ky + Math.sin(ang) * 17.5;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
        ctx.restore();

        // While holding Hold-to-Absorb: draw live purple traction threads from ALL unlocked donors into Keeper!
        if (S.holdAbsorbActive) {
          const holdList = getSortedHoldDonors(keeper);
          ctx.save();
          ctx.lineCap = 'round';
          for (let hi = 0; hi < holdList.length; hi++) {
            const hd = holdList[hi];
            const mx = (hd.x + keeper.x) * 0.5;
            const my = Math.min(hd.y, keeper.y) - 46 - (hi % 3) * 12;
            ctx.strokeStyle = 'rgba(202, 128, 255, 0.65)';
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.moveTo(hd.x, hd.y - 24);
            ctx.quadraticCurveTo(mx, my, keeper.x, keeper.y - 28);
            ctx.stroke();
            const bt = (now * 0.0028 + hi * 0.19) % 1;
            const bmt = 1 - bt;
            const bx = bmt * bmt * hd.x + 2 * bmt * bt * mx + bt * bt * keeper.x;
            const by = bmt * bmt * (hd.y - 24) + 2 * bmt * bt * my + bt * bt * (keeper.y - 28);
            ctx.fillStyle = '#fff0ff';
            ctx.beginPath();
            ctx.arc(bx, by, 4, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }

      if (keeper && donor && keeper.id !== donor.id) {
        const pairFus = findPairFusionOption(keeper, donor);
        const isMythicLink = !!(pairFus && pairFus.kind === 'mythic');
        const arcColor = isMythicLink ? '#ff9d3b' : (pairFus ? '#ffd859' : '#c982ff');
        const arcCore = isMythicLink ? '#fff5be' : '#fff0b8';

        // Counter-rotating extraction ring beneath Donor
        const dx = snapPx(donor.x);
        const dy = snapPx(donor.y + 3);
        ctx.save();
        ctx.fillStyle = isMythicLink ? 'rgba(255, 146, 56, 0.24)' : 'rgba(186, 118, 255, 0.22)';
        ctx.strokeStyle = arcColor;
        ctx.lineWidth = 2.4;
        ctx.setLineDash([7, 4]);
        ctx.lineDashOffset = (now * 0.025) % 22;
        ctx.beginPath();
        ctx.ellipse(dx, dy, 30, 11.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);

        // Double-Helix Braided Luminous Soul-Siphon / Mythic-Fusion Arc from Donor -> Keeper!
        const sx = donor.x;
        const sy = donor.y - 28;
        const ex = keeper.x;
        const ey = keeper.y - 28;
        const dist = Math.hypot(ex - sx, ey - sy);
        const cx = (sx + ex) * 0.5;
        const cy = Math.min(sy, ey) - Math.min(82, 30 + dist * 0.23);

        ctx.lineCap = 'round';
        // Soft outer aura ribbon
        ctx.strokeStyle = isMythicLink ? 'rgba(255, 148, 52, 0.34)' : 'rgba(196, 128, 255, 0.30)';
        ctx.lineWidth = 12;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(cx, cy, ex, ey);
        ctx.stroke();

        // Twin sinusoidal braided strands
        const steps = 24;
        for (let strand = 0; strand < 2; strand++) {
          const phase = now * 0.0085 + strand * Math.PI;
          ctx.strokeStyle = strand === 0 ? arcColor : arcCore;
          ctx.lineWidth = strand === 0 ? 3.8 : 2.1;
          ctx.beginPath();
          for (let s = 0; s <= steps; s++) {
            const t = s / steps;
            const mt = 1 - t;
            const px0 = mt * mt * sx + 2 * mt * t * cx + t * t * ex;
            const py0 = mt * mt * sy + 2 * mt * t * cy + t * t * ey;
            const amp = Math.sin(t * Math.PI) * (isMythicLink ? 7.5 : 5.5);
            const wave = Math.sin(t * Math.PI * 3.5 - phase) * amp;
            const px = px0;
            const py = py0 + wave;
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }

        // 7 flowing tapered energy orbs with trailing tails rushing into Keeper
        for (let b = 0; b < 7; b++) {
          const t = ((now * 0.00145 + b / 7) % 1);
          const mt = 1 - t;
          const bx = mt * mt * sx + 2 * mt * t * cx + t * t * ex;
          const by = mt * mt * sy + 2 * mt * t * cy + t * t * ey;
          const rad = 2.6 + Math.sin(t * Math.PI) * 3.4;
          ctx.fillStyle = isMythicLink ? '#ffe482' : '#e6b8ff';
          ctx.beginPath();
          ctx.arc(bx, by, rad + 1.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(bx, by, rad * 0.7, 0, Math.PI * 2);
          ctx.fill();
        }

        // Rising golden star sparks when Mythic Fusion pair is linked!
        if (isMythicLink) {
          for (let sp = 0; sp < 5; sp++) {
            const st = ((now * 0.0011 + sp * 0.2) % 1);
            const spx = cx + Math.sin(sp * 2.1 + now * 0.003) * 34;
            const spy = cy + 16 - st * 44;
            const sr = (1 - st) * 4.2;
            ctx.fillStyle = `rgba(255, 232, 138, ${1 - st})`;
            ctx.beginPath();
            ctx.moveTo(spx, spy - sr);
            ctx.lineTo(spx + sr * 0.4, spy);
            ctx.lineTo(spx, spy + sr);
            ctx.lineTo(spx - sr * 0.4, spy);
            ctx.closePath();
            ctx.fill();
          }
        }
        ctx.restore();

        // Breathing Hand-Painted Parchment Speech Bubble floating gently above Donor!
        const impId = getDonorInheritImprintId(keeper, donor);
        const impMeta = D.IMPRINTS[impId] || D.ALLY_CLASSES[donor.classId].imprint;
        const convLv = getDonorConvertGain(donor);
        const bobY = Math.sin(now * 0.0045) * 3.2;
        const bw = pairFus ? 236 : 216;
        const bh = 68;
        const bx = snapPx(Math.max(16, Math.min(LW - bw - 16, donor.x - bw * 0.5)));
        const by = snapPx(Math.max(106, donor.y - 144 + bobY));
        ctx.save();
        if (IMG.ui_field_bubble) {
          ctx.drawImage(IMG.ui_field_bubble, bx, by, bw, bh);
        } else {
          ctx.fillStyle = '#efe5cf';
          ctx.strokeStyle = '#9c7844';
          ctx.lineWidth = 2.5;
          roundRect(ctx, bx, by, bw, bh - 8, 9, true, true);
        }
        // Sculpted dark-bronze icon inset inside bubble left
        ctx.fillStyle = '#2b1e2e';
        ctx.strokeStyle = '#a78652';
        ctx.lineWidth = 1.6;
        roundRect(ctx, bx + 11, by + 10, 36, 36, 6, true, true);
        const iconImg = impMeta && IMG[impMeta.icon];
        if (iconImg) {
          ctx.drawImage(iconImg, bx + 13, by + 12, 32, 32);
        }
        // Crisp two-line typography inside parchment bubble
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.font = '900 13.5px -apple-system, sans-serif';
        ctx.fillStyle = '#281709';
        const titleTxt = pairFus
          ? (isMythicLink ? `★ ${pairFus.recipe.name}` : `★ ${D.GRADES[pairFus.resultGrade].name}升品`)
          : `${impMeta ? impMeta.name : '印记'}`;
        ctx.fillText(titleTxt, bx + 54, by + 21);
        ctx.font = '700 10.5px -apple-system, sans-serif';
        ctx.fillStyle = '#5c4022';
        const rawSub = impMeta && (impMeta.short || impMeta.desc);
        const resolvedSub = typeof rawSub === 'function' ? rawSub(1) : (rawSub || '');
        const shortSub = resolvedSub.length > 13 ? `${resolvedSub.slice(0, 12)}…` : resolvedSub;
        const subTxt = pairFus
          ? '可触发融合 / 也可直接吞噬'
          : (shortSub || '点下方槽位装入或转经验');
        ctx.fillText(subTxt, bx + 54, by + 39);

        // Gleaming top-right badge pill (+X LV or ★ 融合!)
        const pillTxt = pairFus ? '★融合!' : `+${convLv} LV`;
        const pw = 58;
        const px = bx + bw - pw - 6;
        const py = by - 10;
        ctx.fillStyle = pairFus ? '#d9841e' : '#2e9854';
        ctx.strokeStyle = '#fff2c6';
        ctx.lineWidth = 1.8;
        roundRect(ctx, px, py, pw, 21, 10, true, true);
        ctx.textAlign = 'center';
        ctx.font = '900 11px -apple-system, sans-serif';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(pillTxt, px + pw * 0.5, py + 11);
        ctx.restore();
      }
    }

    // AAA Directional Projectiles (Multi-Layer Luminous Ribbons + Distinct Weapon-Crafted Silhouettes, 0 shadowBlur!)
    for (const p of S.projectiles) {
      const py = p.visY !== undefined ? p.visY : p.y;
      const pAge = p.age || 0;
      // Tapered dual-layer luminous motion trail (outer aura ribbon + bright white-tinted core)
      if (p.trail && p.trail.length > 1) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const trailCol = p.type === 'fel' ? '#7dff6b'
          : (p.type === 'flame_wave' ? '#ff9638'
            : (p.type === 'storm_lance' ? '#5ce4ff'
              : (p.type === 'eye_beam' ? '#d4ff78'
                : (p.type === 'holy_orb' ? '#ffe87a'
                  : (p.type === 'blight' ? '#b868ff'
                    : (p.type === 'soul' ? '#4ef2d2'
                  : (p.type === 'star' ? '#7ceeff'
                    : (p.type === 'frost_bolt' ? '#9cf4ff'
                      : (p.type === 'mortar' ? '#ff7c30'
                        : (p.type === 'cannon' ? '#ffbe48'
                          : (p.type === 'bolt' ? '#58d8ff'
                            : (p.tag === 'chain' ? '#7ceeff'
                              : (p.tag === 'spectral' ? '#c8a6ff'
                                : (p.isCrit || p.tag === 'sniper' ? '#ffd859' : 'rgba(255, 244, 212, 0.90)'))))))))))))));
        const baseW = (p.type === 'arrow') ? (p.tag === 'sniper' || p.isCrit ? 4.0 : 2.8)
          : (p.type === 'mortar' ? 8.5 : (p.type === 'cannon' ? 6.0 : (p.type === 'star' ? 6.8 : 7.8)));
        const baseAlpha = p.type === 'arrow' ? (p.isCrit || p.tag === 'sniper' ? 0.65 : 0.48) : 0.72;
        for (let k = 1; k < p.trail.length; k++) {
          const frac = k / p.trail.length;
          ctx.globalAlpha = frac * frac * baseAlpha;
          ctx.strokeStyle = trailCol;
          ctx.lineWidth = baseW * frac;
          ctx.beginPath();
          ctx.moveTo(p.trail[k - 1].x, p.trail[k - 1].y);
          ctx.lineTo(p.trail[k].x, p.trail[k].y);
          ctx.stroke();
          // Crisp bright inner core ribbon on upper half of trail
          if (frac > 0.35) {
            ctx.globalAlpha = frac * frac * 0.58;
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = Math.max(1.1, baseW * 0.36 * frac);
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      ctx.save();
      ctx.translate(p.x, py);
      ctx.rotate(p.angle || 0);
      if (p.type === 'arrow') {
        const isChain = p.tag === 'chain';
        const isSniper = p.tag === 'sniper' || p.isCrit;
        const isSpec = p.tag === 'spectral';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        // Subtle glow halo for crit/sniper/chain arrows
        if (isSniper || isChain || isSpec) {
          ctx.fillStyle = isChain ? 'rgba(110, 232, 255, 0.30)'
            : (isSpec ? 'rgba(198, 152, 255, 0.28)' : 'rgba(255, 214, 72, 0.30)');
          ctx.beginPath();
          ctx.ellipse(2, 0, 17, 5.2, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        // Dark crisp cartoon ink outline
        ctx.strokeStyle = isChain ? '#123850' : (isSpec ? '#2d1a4a' : '#24140e');
        ctx.lineWidth = 4.6;
        ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(10, 0); ctx.stroke();
        // Wooden / spectral / golden shaft
        ctx.strokeStyle = isChain ? '#7ceeff' : (isSpec ? '#d6b4ff' : (isSniper ? '#ffe278' : '#cf9652'));
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(-15.5, 0); ctx.lineTo(10, 0); ctx.stroke();
        // Fletching feathers (crisp emerald/white/gold)
        ctx.fillStyle = isChain ? '#e6fcff' : (isSpec ? '#f0e2ff' : (isSniper ? '#fff2a6' : '#f4f8fc'));
        ctx.strokeStyle = '#24140e';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(-9.5, -1); ctx.lineTo(-18, -5.2); ctx.lineTo(-15.5, -0.8); ctx.closePath();
        ctx.moveTo(-9.5, 1); ctx.lineTo(-18, 5.2); ctx.lineTo(-15.5, 0.8); ctx.closePath();
        ctx.fill(); ctx.stroke();
        // Broadhead arrowhead with metallic specular edge
        ctx.fillStyle = isChain ? '#b8f7ff' : (isSniper ? '#fff5ad' : '#e2ebf4');
        ctx.beginPath();
        ctx.moveTo(17.5, 0); ctx.lineTo(7.5, -4.6); ctx.lineTo(9.8, 0); ctx.lineTo(7.5, 4.6);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.moveTo(15.5, 0); ctx.lineTo(10, -1.8); ctx.lineTo(11, 0); ctx.closePath(); ctx.fill();
      } else if (p.type === 'star') {
        // Mythic Starbow Astral Energy Arrow: glowing crescent wings + 4-point starhead!
        ctx.fillStyle = 'rgba(98, 224, 255, 0.34)';
        ctx.beginPath(); ctx.ellipse(2, 0, 20, 7.5, 0, 0, Math.PI * 2); ctx.fill();
        // Radiant energy shaft
        ctx.strokeStyle = '#5ee4ff';
        ctx.lineWidth = 4.2;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-17, 0); ctx.lineTo(12, 0); ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.0;
        ctx.beginPath(); ctx.moveTo(-15, 0); ctx.lineTo(12, 0); ctx.stroke();
        // Swept astral wing fins
        ctx.fillStyle = '#9cf5ff';
        ctx.beginPath();
        ctx.moveTo(6, 0); ctx.lineTo(-8, -8.5); ctx.lineTo(-3, -2); ctx.lineTo(-14, -5.5); ctx.lineTo(-7, 0);
        ctx.lineTo(-14, 5.5); ctx.lineTo(-3, 2); ctx.lineTo(-8, 8.5); ctx.closePath();
        ctx.fill();
        // 4-point blazing starhead
        ctx.fillStyle = '#fff4a8';
        ctx.beginPath();
        ctx.moveTo(20, 0); ctx.lineTo(11, -3.2); ctx.lineTo(9, -8.5); ctx.lineTo(7, -3.2);
        ctx.lineTo(1, 0); ctx.lineTo(7, 3.2); ctx.lineTo(9, 8.5); ctx.lineTo(11, 3.2);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(10, 0, 2.8, 0, Math.PI * 2); ctx.fill();
      } else if (p.type === 'cannon' || p.type === 'mortar') {
        // Dwarf Blunderbuss Shell / Heavy Lobbing Siege Mortar Bomb with burning fuse spark!
        const isM = p.type === 'mortar';
        const r = isM ? 8.6 : 6.4;
        // Fiery exhaust glow behind shell
        ctx.fillStyle = isM ? 'rgba(255, 118, 36, 0.42)' : 'rgba(255, 185, 68, 0.42)';
        ctx.beginPath(); ctx.ellipse(-3, 0, r * 2.1, r * 1.15, 0, 0, Math.PI * 2); ctx.fill();
        // Heavy cast-iron / brass-banded warhead with crisp dark ink outline
        ctx.fillStyle = isM ? '#383b44' : '#4a4e58';
        ctx.strokeStyle = '#181416';
        ctx.lineWidth = 2.0;
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // Brass band & metallic specular highlight
        ctx.fillStyle = isM ? '#ff9c3a' : '#f2c45a';
        ctx.beginPath(); ctx.arc(r * 0.18, -r * 0.15, r * 0.48, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(r * 0.34, -r * 0.32, r * 0.24, 0, Math.PI * 2); ctx.fill();
        // Flickering burning fuse spark at tail
        const sparkR = 2.6 + Math.sin(pAge * 45) * 1.1;
        ctx.fillStyle = '#ff6a24';
        ctx.beginPath(); ctx.arc(-r - 2.5, 0, sparkR + 1.4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff5ad';
        ctx.beginPath(); ctx.arc(-r - 2.5, 0, sparkR, 0, Math.PI * 2); ctx.fill();
      } else if (p.type === 'frost_bolt') {
        // Archmage Crystalline Ice Lance / Frost Shard!
        ctx.fillStyle = 'rgba(128, 240, 255, 0.34)';
        ctx.beginPath(); ctx.ellipse(0, 0, 17, 8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#72e6ff';
        ctx.strokeStyle = '#1a4c6e';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(15, 0); ctx.lineTo(3, -6.2); ctx.lineTo(-13, -2.5); ctx.lineTo(-9, 0);
        ctx.lineTo(-13, 2.5); ctx.lineTo(3, 6.2); ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#e8fcff';
        ctx.beginPath();
        ctx.moveTo(12, 0); ctx.lineTo(2, -3.2); ctx.lineTo(-6, 0); ctx.lineTo(2, 3.2); ctx.closePath();
        ctx.fill();
      } else if (p.type === 'soul') {
        // Necromancer Spectral Soul Wisp Orb with undulating ghostly tail & orbiting spirit spark
        ctx.fillStyle = 'rgba(62, 244, 210, 0.32)';
        ctx.beginPath(); ctx.ellipse(-3, 0, 16, 9, 0, 0, Math.PI * 2); ctx.fill();
        // Undulating wispy spirit tail
        const wOff = Math.sin(pAge * 26) * 3.5;
        ctx.fillStyle = '#2ad8b8';
        ctx.beginPath();
        ctx.moveTo(9, 0);
        ctx.quadraticCurveTo(0, -7, -15, wOff);
        ctx.quadraticCurveTo(0, 7, 9, 0);
        ctx.fill();
        ctx.fillStyle = '#9affec';
        ctx.beginPath(); ctx.arc(2, 0, 5.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(3.2, 0, 2.6, 0, Math.PI * 2); ctx.fill();
      } else if (p.type === 'blight') {
        // Blight Necromancer Toxic Venom / Plague Orb (violet-lime dripping droplets)
        ctx.fillStyle = 'rgba(176, 92, 255, 0.36)';
        ctx.beginPath(); ctx.arc(0, 0, 12.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#9a46ff';
        ctx.strokeStyle = '#260c3d';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(0, 0, 7.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#9eff58';
        ctx.beginPath(); ctx.arc(1.8, -1, 3.6, 0, Math.PI * 2); ctx.fill();
        // Orbiting blight droplet
        const ba = pAge * 14;
        ctx.fillStyle = '#b4ff6b';
        ctx.beginPath(); ctx.arc(Math.cos(ba) * 10, Math.sin(ba) * 6, 2.2, 0, Math.PI * 2); ctx.fill();
      } else if (p.type === 'fireball') {
        // Legendary Pyromancer Blazing Molten Fireball!
        ctx.fillStyle = 'rgba(255, 110, 32, 0.40)';
        ctx.beginPath(); ctx.ellipse(-3, 0, 16, 10, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ff6a1c';
        ctx.strokeStyle = '#5c1404';
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(0, 0, 7.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fff08a';
        ctx.beginPath(); ctx.arc(2, -1, 3.8, 0, Math.PI * 2); ctx.fill();
      } else if (p.type === 'venom_bolt') {
        // Legendary Venom Hunter Glowing Emerald Crossbow Bolt!
        ctx.fillStyle = 'rgba(84, 245, 112, 0.34)';
        ctx.beginPath(); ctx.ellipse(-2, 0, 15, 5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#4ef068';
        ctx.beginPath();
        ctx.moveTo(13, 0); ctx.lineTo(1, -3.5); ctx.lineTo(-12, 0); ctx.lineTo(1, 3.5); ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#e0ffd8';
        ctx.beginPath(); ctx.arc(4, 0, 2.2, 0, Math.PI * 2); ctx.fill();
      } else if (p.type === 'shuriken') {
        // Legendary Crimson Shadow Ninja Spinning 4-Blade Steel Shuriken!
        ctx.save();
        ctx.rotate(pAge * 24);
        ctx.fillStyle = '#dceeff';
        ctx.strokeStyle = '#1e2430';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI) / 2;
          ctx.lineTo(Math.cos(a) * 10, Math.sin(a) * 10);
          ctx.lineTo(Math.cos(a + 0.55) * 3.5, Math.sin(a + 0.55) * 3.5);
        }
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.restore();
      } else if (p.type === 'jester_bomb') {
        // Chaos Jester Spinning Golden Surprise Gift-Bomb with sparkling lit fuse!
        ctx.save();
        ctx.rotate(pAge * 14);
        ctx.fillStyle = 'rgba(255, 214, 72, 0.36)';
        ctx.beginPath(); ctx.arc(0, 0, 12.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f5be28';
        ctx.strokeStyle = '#3d2204';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(0, 0, 7.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fff5b0';
        ctx.beginPath(); ctx.arc(-2, -2, 2.6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ff6b2b';
        ctx.beginPath(); ctx.arc(7, -6, 3.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(7, -6, 1.5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else if (p.type === 'holy_orb') {
        // Archpriest Radiant Sun-Orb with warm golden halo
        ctx.fillStyle = 'rgba(255, 224, 102, 0.34)';
        ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffd84d';
        ctx.strokeStyle = '#6b4208';
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(0, 0, 6.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fffce0';
        ctx.beginPath(); ctx.arc(1.2, -1, 3.4, 0, Math.PI * 2); ctx.fill();
      } else if (p.type === 'eye_beam') {
        // Beholder Observer Eldritch Piercing Gaze Bolt (emerald-gold lancet)
        ctx.fillStyle = 'rgba(166, 255, 92, 0.36)';
        ctx.beginPath(); ctx.ellipse(-2, 0, 18, 6.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#a8ff5e';
        ctx.beginPath();
        ctx.moveTo(14, 0); ctx.lineTo(0, -4.5); ctx.lineTo(-14, 0); ctx.lineTo(0, 4.5); ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fff9c4';
        ctx.beginPath(); ctx.arc(4, 0, 2.8, 0, Math.PI * 2); ctx.fill();
      } else if (p.type === 'flame_wave') {
        // Mythic Spellblade Mid-Ranged Blazing Golden Crescent Sword-Wave!
        ctx.fillStyle = 'rgba(255, 140, 42, 0.36)';
        ctx.beginPath(); ctx.ellipse(2, 0, 18, 16, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ff6a1c';
        ctx.lineWidth = 6.5;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(-4, 0, 15, -1.05, 1.05); ctx.stroke();
        ctx.strokeStyle = '#ffe678';
        ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.arc(-3, 0, 14.5, -0.95, 0.95); ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(-2, 0, 14, -0.78, 0.78); ctx.stroke();
      } else if (p.type === 'storm_lance') {
        // Mythic Stormrider Aerial High-Voltage Lightning Javelin!
        ctx.fillStyle = 'rgba(78, 224, 255, 0.36)';
        ctx.beginPath(); ctx.ellipse(2, 0, 22, 6.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#28c6ff';
        ctx.lineWidth = 4.6;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(14, 0); ctx.stroke();
        ctx.strokeStyle = '#e8fcff';
        ctx.lineWidth = 2.0;
        ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(14, 0); ctx.stroke();
        ctx.fillStyle = '#a8f6ff';
        ctx.beginPath();
        ctx.moveTo(21, 0); ctx.lineTo(9, -5.2); ctx.lineTo(12, 0); ctx.lineTo(9, 5.2);
        ctx.closePath();
        ctx.fill();
        // Crackling lightning fork zig-zag
        ctx.strokeStyle = '#fff5a8';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-12, -3); ctx.lineTo(-4, 3.5); ctx.lineTo(4, -3.5); ctx.lineTo(11, 2);
        ctx.stroke();
      } else if (p.type === 'fel') {
        // Orc Shaman Volatile Fel-Fire Comet Orb
        ctx.fillStyle = 'rgba(92, 245, 76, 0.36)';
        ctx.beginPath(); ctx.ellipse(-2, 0, 14, 9, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#52e640';
        ctx.strokeStyle = '#143812';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(0, 0, 7.0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#e8ff9c';
        ctx.beginPath(); ctx.arc(1.8, 0, 3.6, 0, Math.PI * 2); ctx.fill();
      } else {
        // Arcane Wizard Spinning Diamond Rune Orb + Orbiting Sparkle Ring!
        ctx.fillStyle = 'rgba(84, 212, 255, 0.34)';
        ctx.beginPath(); ctx.arc(0, 0, 13.5, 0, Math.PI * 2); ctx.fill();
        ctx.save();
        ctx.rotate(pAge * 12);
        ctx.strokeStyle = '#8ef0ff';
        ctx.lineWidth = 1.8;
        ctx.strokeRect(-5.8, -5.8, 11.6, 11.6);
        ctx.restore();
        ctx.fillStyle = '#54d4ff';
        ctx.beginPath(); ctx.arc(0, 0, 6.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(1.2, 0, 3.2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    // AAA Layered 2D Combat & UI VFX Renderer (Battlefield layer y <= 730; Deck layer rendered on top below!)
    for (const v of S.vfx) {
      if (v.y > CHASSIS_Y + 10) continue;
      const t = Math.max(0, Math.min(1, v.life / v.maxLife));
      const p = 1 - t;
      ctx.save();
      ctx.globalAlpha = t;
      if (v.type === 'lightning' || v.type === 'superconduct') {
        // 6-segment crackling jagged lightning arc (outer colored glow + pure white core)
        const segs = 6;
        const pts = [{ x: v.x, y: v.y }];
        for (let k = 1; k < segs; k++) {
          const f = k / segs;
          const jitter = Math.sin(k * 3.7 + v.x * 0.13 + p * 18) * 14 * (1 - Math.abs(f - 0.5));
          pts.push({ x: v.x + (v.tx - v.x) * f, y: v.y + (v.ty - v.y) * f + jitter - 8 * Math.sin(f * Math.PI) });
        }
        pts.push({ x: v.tx, y: v.ty });
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = v.color;
        ctx.lineWidth = (v.type === 'superconduct' ? 7 : 5) * t + 1;
        ctx.beginPath();
        pts.forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.2 * t;
        ctx.stroke();
        // Frost-shatter crystal burst at target on Superconduct!
        if (v.type === 'superconduct') {
          const r = 14 + p * 28;
          ctx.strokeStyle = '#b8f7ff';
          ctx.lineWidth = 2.4 * t;
          for (let a = 0; a < 6; a++) {
            const ang = (a * Math.PI) / 3 + p * 0.5;
            ctx.beginPath();
            ctx.moveTo(v.tx + Math.cos(ang) * (r * 0.35), v.ty + Math.sin(ang) * (r * 0.35));
            ctx.lineTo(v.tx + Math.cos(ang) * r, v.ty + Math.sin(ang) * r);
            ctx.stroke();
          }
        }
      } else if (v.type === 'absorb') {
        // High-energy twin braided soul siphon curves + multi-orb burst rushing into Keeper!
        const mx = (v.x + v.tx) / 2;
        const my = (v.y + v.ty) / 2 - 44;
        ctx.lineCap = 'round';
        ctx.strokeStyle = v.color || '#c482ff';
        ctx.lineWidth = 6.5 * t;
        ctx.beginPath(); ctx.moveTo(v.x, v.y - 24); ctx.quadraticCurveTo(mx, my, v.tx, v.ty - 24); ctx.stroke();
        ctx.strokeStyle = '#ffe278';
        ctx.lineWidth = 2.6 * t;
        ctx.beginPath(); ctx.moveTo(v.x, v.y - 24); ctx.quadraticCurveTo(mx, my + 24, v.tx, v.ty - 24); ctx.stroke();
        for (let oi = 0; oi < 3; oi++) {
          const op = Math.max(0, Math.min(1, p * 1.15 - oi * 0.14));
          const ox = (1 - op) * (1 - op) * v.x + 2 * (1 - op) * op * mx + op * op * v.tx;
          const oy = (1 - op) * (1 - op) * (v.y - 24) + 2 * (1 - op) * op * my + op * op * (v.ty - 24);
          ctx.fillStyle = oi === 0 ? '#ffffff' : '#ffe896';
          ctx.beginPath(); ctx.arc(ox, oy, (7 - oi * 1.6) * t + 1.5, 0, Math.PI * 2); ctx.fill();
        }
      } else if (v.type === 'fusion_nova') {
        // Epic mythic fusion double expanding golden star-burst + 8 radiant rays!
        const r1 = 18 + p * 86;
        const r2 = 10 + p * 54;
        ctx.strokeStyle = v.color || '#ffe278';
        ctx.lineWidth = 5.5 * t + 1;
        ctx.beginPath(); ctx.arc(v.x, v.y, r1, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3 * t;
        ctx.beginPath(); ctx.arc(v.x, v.y, r2, 0, Math.PI * 2); ctx.stroke();
        ctx.lineCap = 'round';
        for (let ray = 0; ray < 8; ray++) {
          const ang = (ray * Math.PI) / 4 + p * 0.7;
          ctx.strokeStyle = ray % 2 === 0 ? '#fff6cc' : (v.color || '#ffb848');
          ctx.lineWidth = 3.2 * t;
          ctx.beginPath();
          ctx.moveTo(v.x + Math.cos(ang) * (r2 * 0.5), v.y + Math.sin(ang) * (r2 * 0.5));
          ctx.lineTo(v.x + Math.cos(ang) * (r1 * 1.12), v.y + Math.sin(ang) * (r1 * 1.12));
          ctx.stroke();
        }
      } else if (v.type === 'slash' || v.type === 'crit_slash') {
        // Swept razor crescent arc (+ X-Cross-Slash & radial star flare on Crits!)
        const r = 24 + p * 16;
        ctx.strokeStyle = v.color;
        ctx.lineWidth = (v.type === 'crit_slash' ? 7 : 5) * t + 1;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(v.x, v.y, r, -0.95, 0.85); ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.4 * t;
        ctx.beginPath(); ctx.arc(v.x, v.y, r, -0.75, 0.65); ctx.stroke();
        if (v.type === 'crit_slash') {
          ctx.strokeStyle = '#ffd32a';
          ctx.lineWidth = 4.5 * t;
          ctx.beginPath();
          ctx.moveTo(v.x - 16, v.y - 16); ctx.lineTo(v.x + 22, v.y + 18);
          ctx.moveTo(v.x + 22, v.y - 16); ctx.lineTo(v.x - 16, v.y + 18);
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2 * t;
          ctx.stroke();
        }
      } else if (v.type === 'holy_vanish') {
        // Ascending holy-light pillar vanish (unit dissolves into golden beam + rising light motes!)
        const bw = 42 * (0.28 + 0.72 * t);
        const h = 235;
        const grad = ctx.createLinearGradient(v.x, v.y - h, v.x, v.y);
        grad.addColorStop(0, 'rgba(255,255,255,0)');
        grad.addColorStop(0.55, v.color);
        grad.addColorStop(1, '#fffef0');
        ctx.globalAlpha = t * 0.68;
        ctx.fillStyle = grad;
        ctx.fillRect(v.x - bw / 2, v.y - h, bw, h);
        // Inner bright core beam
        ctx.globalAlpha = t * 0.85;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(v.x - bw * 0.18, v.y - h * 0.72, bw * 0.36, h * 0.72);
        // Contracting ground holy ring
        ctx.globalAlpha = t;
        ctx.strokeStyle = v.color;
        ctx.lineWidth = 3 * t;
        ctx.beginPath();
        ctx.ellipse(v.x, v.y + 2, Math.max(4, 38 * t), Math.max(2, 14 * t), 0, 0, Math.PI * 2);
        ctx.stroke();
        // Rising golden light motes
        ctx.fillStyle = '#fff6c8';
        for (let k = -2; k <= 2; k++) {
          const mx = v.x + k * 9;
          const my = v.y - 10 - p * (68 + Math.abs(k) * 14) - Math.abs(k) * 6;
          ctx.beginPath();
          ctx.arc(mx, my, 2.6 * t + 0.6, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (v.type === 'summon') {
        // Descending grade-colored vertical Light Pillar + double expanding rune rings!
        const bw = 44 * (0.4 + 0.6 * t);
        const grad = ctx.createLinearGradient(v.x, v.y - 250, v.x, v.y);
        grad.addColorStop(0, 'rgba(255,255,255,0)');
        grad.addColorStop(0.6, v.color);
        grad.addColorStop(1, '#ffffff');
        ctx.globalAlpha = t * 0.62;
        ctx.fillStyle = grad;
        ctx.fillRect(v.x - bw / 2, v.y - 250, bw, 250);
        ctx.globalAlpha = t;
        ctx.strokeStyle = v.color;
        ctx.lineWidth = 3.2 * t;
        ctx.beginPath(); ctx.ellipse(v.x, v.y + 2, 18 + p * 46, 7 + p * 16, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6 * t;
        ctx.beginPath(); ctx.ellipse(v.x, v.y + 2, 10 + p * 28, 4 + p * 10, 0, 0, Math.PI * 2); ctx.stroke();
      } else if (v.type === 'blast' || v.type === 'boss_kill') {
        // 3-layer comic fireball explosion + radial blast sparks!
        const isBig = v.type === 'boss_kill';
        const maxR = isBig ? 96 : 54;
        ctx.fillStyle = isBig ? 'rgba(255, 198, 66, 0.35)' : 'rgba(255, 86, 36, 0.35)';
        ctx.beginPath(); ctx.arc(v.x, v.y, maxR * (0.35 + p * 0.65), 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = isBig ? '#ffe278' : '#ff8c38';
        ctx.beginPath(); ctx.arc(v.x, v.y, maxR * 0.55 * t, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(v.x, v.y, maxR * 0.28 * t, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = isBig ? '#ffe278' : '#ff5830';
        ctx.lineWidth = 4 * t;
        ctx.beginPath(); ctx.arc(v.x, v.y, maxR * (0.2 + p * 0.9), 0, Math.PI * 2); ctx.stroke();
        const cnt = isBig ? 10 : 6;
        ctx.fillStyle = '#fff0a8';
        for (let k = 0; k < cnt; k++) {
          const a = (k * Math.PI * 2) / cnt + 0.3;
          const rr = maxR * (0.25 + p * 0.95);
          ctx.beginPath(); ctx.arc(v.x + Math.cos(a) * rr, v.y + Math.sin(a) * rr, 3.5 * t + 1, 0, Math.PI * 2); ctx.fill();
        }
      } else if (v.type === 'bolt_hit' || v.type === 'fel_hit') {
        // Crisp star-burst impact on arcane/fel projectile hit
        const r = 8 + p * 22;
        ctx.strokeStyle = v.color;
        ctx.lineWidth = 3 * t;
        ctx.beginPath(); ctx.arc(v.x, v.y, r, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(v.x, v.y, 6 * t, 0, Math.PI * 2); ctx.fill();
      } else if (v.type === 'heal_field') {
        // Expanding sacred Healing/Aegis ground sanctuary ellipse
        const rad = (v.tx || 100) * (0.58 + p * 0.42);
        ctx.fillStyle = v.color;
        ctx.globalAlpha = t * 0.16;
        ctx.beginPath();
        ctx.ellipse(v.x, v.y, rad, rad * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = t * 0.88;
        ctx.strokeStyle = v.color;
        ctx.lineWidth = 2.8 * t + 1;
        ctx.beginPath();
        ctx.ellipse(v.x, v.y, rad, rad * 0.42, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (v.type === 'shadow_blink') {
        // Assassin / Reaper purple shadow warp ribbon from origin to backline destination
        ctx.globalAlpha = t * 0.85;
        ctx.strokeStyle = v.color;
        ctx.lineWidth = 10 * t + 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(v.x, v.y);
        ctx.quadraticCurveTo((v.x + v.tx) * 0.5, Math.min(v.y, v.ty) - 36, v.tx, v.ty);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3 * t;
        ctx.stroke();
        ctx.fillStyle = 'rgba(186, 114, 255, 0.42)';
        ctx.beginPath(); ctx.arc(v.x, v.y, 18 * t, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(v.tx, v.ty, 22 * (1 - p * 0.5), 0, Math.PI * 2); ctx.fill();
      } else if (v.type === 'charge_wave') {
        // Cavalry golden kinetic impact crescent + horizontal speed lines
        ctx.globalAlpha = t;
        ctx.strokeStyle = v.color;
        ctx.lineWidth = 5 * t + 1.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(v.x, v.y);
        ctx.lineTo(v.tx, v.ty);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5 * t;
        ctx.beginPath();
        ctx.arc(v.tx, v.ty, 14 + p * 26, -Math.PI * 0.42, Math.PI * 0.42);
        ctx.stroke();
      } else if (v.type === 'guard_link') {
        // Dwarf Bulwark protective cyan tether absorbing ally damage
        ctx.globalAlpha = t * 0.85;
        ctx.strokeStyle = v.color;
        ctx.lineWidth = 3.2 * t + 1;
        ctx.beginPath();
        ctx.moveTo(v.x, v.y);
        ctx.lineTo(v.tx, v.ty);
        ctx.stroke();
      } else if (v.type === 'snipe_beam') {
        // Boss Beholder-style Crimson Beam obliterating furthest ally
        ctx.globalAlpha = t;
        ctx.strokeStyle = v.color;
        ctx.lineWidth = 14 * t + 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(v.x, v.y);
        ctx.lineTo(v.tx, v.ty);
        ctx.stroke();
        ctx.strokeStyle = '#fff2f5';
        ctx.lineWidth = 5 * t + 1;
        ctx.stroke();
      } else if (v.type === 'heal_pillar') {
        // Gentle glowing emerald healing pillar + rising '+' cross motes
        ctx.globalAlpha = t * 0.35;
        ctx.fillStyle = v.color;
        ctx.fillRect(v.x - 16, v.y - 68, 32, 72);
        ctx.globalAlpha = t;
        ctx.strokeStyle = '#c8ffd4';
        ctx.lineWidth = 2.2;
        for (let k = -1; k <= 1; k++) {
          const cx = v.x + k * 14;
          const cy = v.y - 12 - p * 44 - Math.abs(k) * 8;
          ctx.beginPath();
          ctx.moveTo(cx - 4, cy); ctx.lineTo(cx + 4, cy);
          ctx.moveTo(cx, cy - 4); ctx.lineTo(cx, cy + 4);
          ctx.stroke();
        }
      } else if (v.type === 'spark') {
        const sx = v.x + (v.tx - v.x) * p;
        const sy = v.y + (v.ty - v.y) * p;
        ctx.fillStyle = v.color;
        ctx.beginPath();
        ctx.arc(sx, sy, 2.4 * t + 0.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (v.type === 'meteor') {
        // Descending blazing meteor comet (first 46%) -> Molten Crater Shockwave + Embers (remaining 54%)!
        if (p < 0.46) {
          const fp = p / 0.46;
          const mx = v.x + (v.tx - v.x) * fp;
          const my = v.y + (v.ty - v.y) * fp;
          const tailGrad = ctx.createLinearGradient(v.x, v.y, mx, my);
          tailGrad.addColorStop(0, 'rgba(255, 92, 32, 0)');
          tailGrad.addColorStop(0.65, 'rgba(255, 140, 40, 0.72)');
          tailGrad.addColorStop(1, '#fff6c2');
          ctx.strokeStyle = tailGrad;
          ctx.lineWidth = 14 * (0.6 + fp * 0.6);
          ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(v.x + (mx - v.x) * 0.25, v.y + (my - v.y) * 0.25); ctx.lineTo(mx, my); ctx.stroke();
          ctx.fillStyle = '#ff6d24';
          ctx.beginPath(); ctx.arc(mx, my, 18, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fff8cf';
          ctx.beginPath(); ctx.arc(mx, my, 9, 0, Math.PI * 2); ctx.fill();
        } else {
          const ip = (p - 0.46) / 0.54;
          const it = 1 - ip;
          ctx.globalAlpha = it;
          ctx.fillStyle = 'rgba(255, 92, 32, 0.36)';
          ctx.beginPath(); ctx.ellipse(v.tx, v.ty + 6, 30 + ip * 105, 12 + ip * 40, 0, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#ff9838';
          ctx.lineWidth = 5.5 * it;
          ctx.beginPath(); ctx.ellipse(v.tx, v.ty + 6, 22 + ip * 112, 10 + ip * 44, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = '#ffe89c';
          for (let k = 0; k < 8; k++) {
            const ang = (k * Math.PI * 2) / 8 + 0.2;
            ctx.beginPath();
            ctx.arc(v.tx + Math.cos(ang) * (24 + ip * 96), v.ty - ip * 28 + Math.sin(ang) * (12 + ip * 36), 3.6 * it + 1, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else if (v.type === 'earthquake') {
        // Triple seismic fissure rings + airborne rocky debris!
        for (let ring = 0; ring < 3; ring++) {
          const rp = Math.max(0, Math.min(1, p * 1.25 - ring * 0.16));
          if (rp <= 0) continue;
          ctx.strokeStyle = ring === 0 ? '#e6a8ff' : (ring === 1 ? '#ffd86b' : '#b86bff');
          ctx.lineWidth = (4.5 - ring) * (1 - rp) + 1;
          ctx.beginPath();
          ctx.ellipse(v.x, v.y + 4, 24 + rp * 155, 10 + rp * 58, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = '#f2d9ff';
        for (let k = 0; k < 7; k++) {
          const ang = (k * Math.PI * 2) / 7;
          const dist = 28 + p * 125;
          const lift = Math.sin(p * Math.PI) * 34;
          ctx.fillRect(v.x + Math.cos(ang) * dist - 3, v.y + Math.sin(ang) * dist * 0.38 - lift, 6 * t + 1, 6 * t + 1);
        }
      } else if (v.type === 'timeless') {
        // Expanding crystalline cyan time-stop dome + 12-tick radial chrono dial!
        const r = 36 + p * 165;
        ctx.fillStyle = `rgba(92, 236, 255, ${0.14 * t})`;
        ctx.beginPath(); ctx.ellipse(v.x, v.y, r, r * 0.44, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#86f6ff';
        ctx.lineWidth = 3.2 * t + 1;
        ctx.beginPath(); ctx.ellipse(v.x, v.y, r, r * 0.44, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6 * t;
        for (let k = 0; k < 12; k++) {
          const ang = (k * Math.PI * 2) / 12 + p * 0.35;
          ctx.beginPath();
          ctx.moveTo(v.x + Math.cos(ang) * r * 0.84, v.y + Math.sin(ang) * r * 0.44 * 0.84);
          ctx.lineTo(v.x + Math.cos(ang) * r, v.y + Math.sin(ang) * r * 0.44);
          ctx.stroke();
        }
      } else if (v.type === 'shockwave') {
        ctx.strokeStyle = v.color;
        ctx.lineWidth = 4.5 * t;
        ctx.beginPath();
        ctx.ellipse(v.x, v.y, p * 78 + 18, p * 28 + 7, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.8 * t;
        ctx.beginPath();
        ctx.ellipse(v.x, v.y, p * 54 + 10, p * 19 + 4, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (v.type === 'muzzle') {
        // Crisp blazing star-shaped gun/cannon muzzle blast cone!
        const ang = Math.atan2(v.ty - v.y, v.tx - v.x);
        ctx.save();
        ctx.translate(v.x, v.y);
        ctx.rotate(ang);
        ctx.fillStyle = `rgba(255, 162, 52, ${t * 0.65})`;
        ctx.beginPath();
        ctx.moveTo(28 * (0.45 + 0.55 * t), 0);
        ctx.lineTo(6, -12 * t);
        ctx.lineTo(-4, 0);
        ctx.lineTo(6, 12 * t);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = `rgba(255, 232, 136, ${t * 0.95})`;
        ctx.beginPath();
        ctx.moveTo(20 * t, 0);
        ctx.lineTo(4 * t, -7 * t);
        ctx.lineTo(6 * t, -2 * t);
        ctx.lineTo(-3 * t, 0);
        ctx.lineTo(6 * t, 2 * t);
        ctx.lineTo(4 * t, 7 * t);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = `rgba(255, 255, 255, ${t})`;
        ctx.beginPath();
        ctx.arc(3 * t, 0, 4.8 * t, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (v.type === 'cast_flash') {
        // Crisp directional bow-release / staff-cast rune flash!
        const ang = Math.atan2(v.ty - v.y, v.tx - v.x);
        ctx.save();
        ctx.translate(v.x, v.y);
        ctx.rotate(ang);
        ctx.strokeStyle = v.color;
        ctx.lineWidth = 2.4 * t;
        ctx.beginPath();
        ctx.ellipse(2, 0, 4 + p * 6, 8 + p * 12, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(3, 0, 4.5 * t, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (v.type === 'smoke_puff') {
        const sx = v.x + (v.tx - v.x) * p;
        const sy = v.y + (v.ty - v.y) * p;
        ctx.fillStyle = v.color;
        ctx.globalAlpha = t * 0.55;
        ctx.beginPath();
        ctx.arc(sx, sy, 3.2 + p * 7.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (v.type === 'thrust') {
        // Razor-sharp spear/lance piercing streak + dual concentric wind-break rings!
        const ang = Math.atan2(v.ty - v.y, v.tx - v.x);
        const len = Math.max(38, Math.hypot(v.tx - v.x, v.ty - v.y));
        ctx.save();
        ctx.translate(v.x, v.y);
        ctx.rotate(ang);
        const tipX = len * (0.45 + p * 0.65);
        const tailX = Math.max(0, tipX - len * (0.65 * t + 0.25));
        ctx.lineCap = 'round';
        ctx.strokeStyle = v.color;
        ctx.lineWidth = 7.5 * t + 1.2;
        ctx.beginPath(); ctx.moveTo(tailX, 0); ctx.lineTo(tipX, 0); ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3.0 * t;
        ctx.beginPath(); ctx.moveTo(tailX + 6, 0); ctx.lineTo(tipX + 4, 0); ctx.stroke();
        // Wind-break shock cone ring
        ctx.strokeStyle = v.color;
        ctx.lineWidth = 2.2 * t;
        ctx.beginPath();
        ctx.ellipse(tipX * 0.72, 0, 4 + p * 5, 10 + p * 12, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (v.type === 'twin_slash') {
        // Ultra-snappy Assassin / Reaper twin crossed X-blades!
        const sz = 16 + p * 14;
        ctx.lineCap = 'round';
        ctx.strokeStyle = v.color;
        ctx.lineWidth = 5.2 * t + 1;
        ctx.beginPath();
        ctx.moveTo(v.x - sz, v.y - sz * 0.8); ctx.quadraticCurveTo(v.x, v.y - 4, v.x + sz, v.y + sz * 0.8);
        ctx.moveTo(v.x - sz * 0.8, v.y + sz * 0.85); ctx.quadraticCurveTo(v.x + 2, v.y, v.x + sz * 1.05, v.y - sz * 0.85);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.0 * t;
        ctx.stroke();
      } else if (v.type === 'heavy_cleave') {
        // Wide sweeping heavy axe / hammer / flame-blade / prism crescent arc!
        const dir = v.tx >= v.x ? 1 : -1;
        const r = 30 + p * 22;
        ctx.save();
        ctx.translate(v.x, v.y);
        if (dir < 0) ctx.scale(-1, 1);
        ctx.lineCap = 'round';
        ctx.strokeStyle = v.color;
        ctx.lineWidth = 10.5 * t + 1.5;
        ctx.beginPath(); ctx.arc(0, 0, r, -1.15, 1.05); ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3.6 * t;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.96, -0.9, 0.8); ctx.stroke();
        ctx.restore();
      } else if (v.type === 'storm_hammer_strike') {
        // Gryphon Rider crackling lightning hammer impact burst + shock ring!
        const r = 14 + p * 34;
        ctx.strokeStyle = '#7aeaff';
        ctx.lineWidth = 3.6 * t;
        ctx.beginPath(); ctx.arc(v.x, v.y, r, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#ffe878';
        ctx.lineWidth = 2.4 * t;
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI * 2) / 6 + p * 0.9;
          ctx.beginPath();
          ctx.moveTo(v.x + Math.cos(a) * (r * 0.3), v.y + Math.sin(a) * (r * 0.3));
          ctx.lineTo(v.x + Math.cos(a + 0.14) * (r * 0.72), v.y + Math.sin(a + 0.14) * (r * 0.72));
          ctx.lineTo(v.x + Math.cos(a) * (r * 1.15), v.y + Math.sin(a) * (r * 1.15));
          ctx.stroke();
        }
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(v.x, v.y, 7 * t, 0, Math.PI * 2); ctx.fill();
      } else if (v.type === 'dragon_breath') {
        // Billowing multi-layered cone of molten dragonfire flames!
        const ang = Math.atan2(v.ty - v.y, v.tx - v.x);
        const reach = Math.max(95, Math.hypot(v.tx - v.x, v.ty - v.y)) * (0.45 + 0.65 * Math.min(1, p * 1.6));
        ctx.save();
        ctx.translate(v.x, v.y);
        ctx.rotate(ang);
        const grad = ctx.createLinearGradient(0, 0, reach, 0);
        grad.addColorStop(0, 'rgba(255, 248, 180, 0.92)');
        grad.addColorStop(0.45, 'rgba(255, 128, 36, 0.75)');
        grad.addColorStop(1, 'rgba(220, 38, 22, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, -5);
        ctx.quadraticCurveTo(reach * 0.55, -24 * (0.6 + p * 0.6), reach, -36 * (0.5 + p * 0.7));
        ctx.lineTo(reach * 1.06, 0);
        ctx.lineTo(reach, 36 * (0.5 + p * 0.7));
        ctx.quadraticCurveTo(reach * 0.55, 24 * (0.6 + p * 0.6), 0, 5);
        ctx.closePath();
        ctx.fill();
        // Bright ember orbs rushing forward inside the cone
        ctx.fillStyle = '#fff0a8';
        for (let k = 0; k < 6; k++) {
          const f = ((k / 6) + p * 1.3) % 1;
          const ex = f * reach;
          const ey = Math.sin(k * 2.4 + p * 9) * (f * 24);
          ctx.beginPath(); ctx.arc(ex, ey, (4.5 - f * 2.5) * t + 1, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      } else if (v.type === 'whirlwind_ring') {
        // Spinning 360-degree crimson dual-axe cyclone blades!
        const r = 34 + p * 74;
        const spin = p * Math.PI * 3.2;
        ctx.save();
        ctx.translate(v.x, v.y);
        ctx.scale(1, 0.48);
        ctx.lineCap = 'round';
        for (let b = 0; b < 2; b++) {
          const a0 = spin + b * Math.PI;
          ctx.strokeStyle = '#ff5844';
          ctx.lineWidth = 10 * t + 2;
          ctx.beginPath(); ctx.arc(0, 0, r, a0, a0 + 1.85); ctx.stroke();
          ctx.strokeStyle = '#ffe0b8';
          ctx.lineWidth = 3.5 * t;
          ctx.beginPath(); ctx.arc(0, 0, r * 0.94, a0 + 0.15, a0 + 1.65); ctx.stroke();
        }
        ctx.restore();
      } else if (v.type === 'arrow_hit') {
        // Directional steel-spark & feather snap impact burst!
        const ang = Math.atan2(v.ty - v.y, v.tx - v.x);
        ctx.save();
        ctx.translate(v.x, v.y);
        ctx.rotate(ang);
        ctx.strokeStyle = v.color;
        ctx.lineWidth = 2.6 * t;
        ctx.lineCap = 'round';
        for (let k = -1; k <= 1; k++) {
          const a = k * 0.55;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * (4 + p * 6), Math.sin(a) * (4 + p * 6));
          ctx.lineTo(Math.cos(a) * (12 + p * 16), Math.sin(a) * (12 + p * 16));
          ctx.stroke();
        }
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(0, 0, 4.2 * t, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else if (v.type === 'star_hit') {
        // 4-point blazing astral starburst + diamond motes!
        const r = 12 + p * 26;
        ctx.fillStyle = '#7ceeff';
        ctx.beginPath();
        ctx.moveTo(v.x, v.y - r); ctx.lineTo(v.x + r * 0.24, v.y - r * 0.24);
        ctx.lineTo(v.x + r, v.y); ctx.lineTo(v.x + r * 0.24, v.y + r * 0.24);
        ctx.lineTo(v.x, v.y + r); ctx.lineTo(v.x - r * 0.24, v.y + r * 0.24);
        ctx.lineTo(v.x - r, v.y); ctx.lineTo(v.x - r * 0.24, v.y - r * 0.24);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(v.x, v.y, 6.5 * t, 0, Math.PI * 2); ctx.fill();
      } else if (v.type === 'frost_hit') {
        // Crystalline 6-spoke frost shatter burst!
        const r = 10 + p * 24;
        ctx.strokeStyle = '#9cf4ff';
        ctx.lineWidth = 2.5 * t;
        for (let a = 0; a < 6; a++) {
          const ang = (a * Math.PI) / 3 + 0.2;
          ctx.beginPath();
          ctx.moveTo(v.x + Math.cos(ang) * (r * 0.28), v.y + Math.sin(ang) * (r * 0.28));
          ctx.lineTo(v.x + Math.cos(ang) * r, v.y + Math.sin(ang) * r);
          ctx.stroke();
        }
        ctx.fillStyle = '#e8fcff';
        ctx.beginPath(); ctx.arc(v.x, v.y, 5.5 * t, 0, Math.PI * 2); ctx.fill();
      } else if (v.type === 'soul_hit') {
        // Rising spectral mist ring + ghost burst!
        const r = 9 + p * 24;
        ctx.strokeStyle = '#4ef2d2';
        ctx.lineWidth = 3.2 * t;
        ctx.beginPath(); ctx.arc(v.x, v.y - p * 12, r, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#b4fff0';
        ctx.beginPath(); ctx.arc(v.x, v.y - p * 8, 5.5 * t, 0, Math.PI * 2); ctx.fill();
      } else if (v.type === 'blight_hit') {
        // Toxic purple-lime acid splat + bubbling droplets!
        const r = 10 + p * 24;
        ctx.strokeStyle = '#b868ff';
        ctx.lineWidth = 3.0 * t;
        ctx.beginPath(); ctx.arc(v.x, v.y, r, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#9eff58';
        for (let k = 0; k < 5; k++) {
          const ang = (k * Math.PI * 2) / 5 + 0.4;
          ctx.beginPath();
          ctx.arc(v.x + Math.cos(ang) * (r * 0.85), v.y + Math.sin(ang) * (r * 0.85), 2.8 * t + 0.8, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (v.type === 'dust') {
        const yOff = v.y + (v.ty - v.y) * p;
        ctx.fillStyle = v.color;
        ctx.beginPath();
        ctx.arc(v.x, yOff, 2.2 + p * 2.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (v.type === 'cheer') {
        const yOff = v.y + (v.ty - v.y) * p;
        ctx.fillStyle = v.color;
        for (let k = -1; k <= 1; k++) {
          ctx.beginPath();
          ctx.arc(v.x + k * 14 * (1 - t * 0.4), yOff + Math.abs(k) * 6, 3.2 * t + 1, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.strokeStyle = v.color;
        ctx.lineWidth = 3 * t + 1;
        ctx.beginPath();
        ctx.arc(v.x, v.y, p * 38 + 10, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore(); // End World-Space Battlefield Camera Transform

    // Floating Combat Callouts & Gold Texts (Battlefield layer y <= 730; world floats track camX, alerts stay screen-space)
    for (const f of S.floats) {
      if (f.y > CHASSIS_Y + 10) continue;
      const elapsed = f.maxLife - f.life;
      const fadeStart = f.maxLife * 0.36;
      const alpha = (f.life < fadeStart ? Math.max(0, f.life / fadeStart) : 1) * 0.94;
      const peak = f.kind === 'crit' ? 1.18 : 1.08;
      let scale = 1;
      if (elapsed < 0.06) {
        scale = 0.72 + (elapsed / 0.06) * (peak - 0.72);
      } else if (elapsed < 0.13) {
        scale = peak - ((elapsed - 0.06) / 0.07) * (peak - 1);
      }
      const fx = f.screenSpace ? f.x : (f.x - camX);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(snapPx(fx), snapPx(f.y));
      if (f.rot) ctx.rotate(f.rot);
      ctx.scale(scale, scale);
      ctx.font = `900 ${f.size}px -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = '#181020';
      ctx.lineWidth = 3.2;
      ctx.strokeText(f.text, 0, 0);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, 0, 0);
      ctx.restore();
    }

    // Boss Storm Atmosphere & Rainbow Prism Pillar (drawn over battlefield, under HUD)
    if (S.bossWarningTimer > 0) {
      const a = Math.min(1, S.bossWarningTimer / 0.5) * 0.42;
      const g = ctx.createLinearGradient(0, 0, 0, 520);
      g.addColorStop(0, `rgba(110, 12, 18, ${a * 1.4})`);
      g.addColorStop(0.55, `rgba(140, 26, 20, ${a * 0.7})`);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, LW, 520);
      // Forked red/green storm lightning flashes
      if (Math.sin(performance.now() * 0.025) > 0.25) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 110, 90, 0.85)';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(610, 120); ctx.lineTo(568, 225); ctx.lineTo(592, 265); ctx.lineTo(548, 365);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(130, 255, 130, 0.8)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(140, 140); ctx.lineTo(175, 240); ctx.lineTo(155, 285); ctx.lineTo(190, 365);
        ctx.stroke();
        ctx.restore();
      }
    }
    if (S.prismShowcaseTimer > 0) {
      const alpha = Math.min(1, S.prismShowcaseTimer / 0.6);
      const px = S.prismTargetX || 240;
      ctx.save();
      ctx.globalAlpha = alpha * 0.55;
      const rg = ctx.createLinearGradient(px - 62, 0, px + 62, 0);
      rg.addColorStop(0, 'rgba(255, 90, 180, 0)');
      rg.addColorStop(0.22, 'rgba(255, 190, 70, 0.65)');
      rg.addColorStop(0.5, 'rgba(130, 245, 255, 0.85)');
      rg.addColorStop(0.78, 'rgba(190, 120, 255, 0.65)');
      rg.addColorStop(1, 'rgba(255, 90, 180, 0)');
      ctx.fillStyle = rg;
      ctx.fillRect(px - 62, 0, 124, 540);
      ctx.restore();
    }

    // 2. Top Floating HUD Pill (ui_hud_pill.png)
    if (IMG.ui_hud_pill) {
      ctx.drawImage(IMG.ui_hud_pill, 78, 22, 564, 68);
    }
    ctx.font = '800 20px -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    // Gold (smooth rolling counter + pop scale)
    if (IMG.icon_gold) ctx.drawImage(IMG.icon_gold, 98, 41, 30, 30);
    ctx.save();
    const gScale = 1 + Math.sin(Math.min(1, UI.popGold / 0.28) * Math.PI) * 0.24;
    ctx.translate(133, 56);
    ctx.scale(gScale, gScale);
    ctx.fillStyle = UI.popGold > 0 ? '#fff6bd' : '#ffe892';
    ctx.fillText(`${Math.round(UI.dispGold)}`, 0, 0);
    ctx.restore();
    // Hearts
    if (IMG.icon_heart) ctx.drawImage(IMG.icon_heart, 194, 42, 28, 28);
    ctx.save();
    const lScale = 1 + Math.sin(Math.min(1, UI.popLives / 0.32) * Math.PI) * 0.30;
    ctx.translate(227, 56);
    ctx.scale(lScale, lScale);
    ctx.fillStyle = '#ff8585';
    ctx.fillText(`${S.lives}`, 0, 0);
    ctx.restore();
    // Unit Cap (Exact metallic silver-grey knight helmet icon from ui_00a; ignores temporary summons)
    const activeAllyCount = S.allies.filter((u) => !u.isSummon).length;
    if (IMG.icon_helmet) ctx.drawImage(IMG.icon_helmet, 260, 41, 29, 29);
    ctx.save();
    const cScale = 1 + Math.sin(Math.min(1, UI.popCap / 0.28) * Math.PI) * 0.22;
    ctx.translate(294, 56);
    ctx.scale(cScale, cScale);
    ctx.fillStyle = isOverCap() ? '#ff5d5d' : '#f0e7d4';
    ctx.fillText(`${activeAllyCount}/${S.commandLimit}`, 0, 0);
    ctx.restore();
    // Essence
    if (IMG.icon_essence) ctx.drawImage(IMG.icon_essence, 356, 41, 26, 30);
    ctx.save();
    const eScale = 1 + Math.sin(Math.min(1, UI.popEssence / 0.28) * Math.PI) * 0.24;
    ctx.translate(387, 56);
    ctx.scale(eScale, eScale);
    ctx.fillStyle = '#6fe2ff';
    ctx.fillText(`${Math.round(UI.dispEssence)}`, 0, 0);
    ctx.restore();
    // Wave
    ctx.fillStyle = '#f5eedc';
    ctx.fillText(`${S.wave}/${S.maxWaves}`, 434, 56);
    // Speed text centered inside the built-in right inner capsule
    ctx.font = '800 18px -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = S.speed === 2 ? '#ffe278' : '#f2ead8';
    ctx.fillText(`${S.speed}x`, HIT.speedBtn.x + HIT.speedBtn.w / 2, HIT.speedBtn.y + HIT.speedBtn.h / 2 + 0.5);

    // Discreet corner mute toggle (crisp hand-drawn speaker vector, zero OS emoji)
    ctx.fillStyle = 'rgba(28, 24, 38, 0.72)';
    ctx.strokeStyle = 'rgba(185, 147, 87, 0.75)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, HIT.muteBtn.x, HIT.muteBtn.y, HIT.muteBtn.w, HIT.muteBtn.h, 19, true, true);
    const mx = HIT.muteBtn.x + HIT.muteBtn.w / 2;
    const my = HIT.muteBtn.y + HIT.muteBtn.h / 2;
    ctx.fillStyle = '#efe2c2';
    ctx.beginPath();
    ctx.moveTo(mx - 8, my - 3); ctx.lineTo(mx - 4, my - 3); ctx.lineTo(mx + 1, my - 7);
    ctx.lineTo(mx + 1, my + 7); ctx.lineTo(mx - 4, my + 3); ctx.lineTo(mx - 8, my + 3);
    ctx.closePath();
    ctx.fill();
    if (A.isMuted()) {
      ctx.strokeStyle = '#ff6b6b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(mx + 4, my - 4); ctx.lineTo(mx + 9, my + 4);
      ctx.moveTo(mx + 9, my - 4); ctx.lineTo(mx + 4, my + 4);
      ctx.stroke();
    } else {
      ctx.strokeStyle = '#efe2c2';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(mx + 2, my, 4.5, -0.65, 0.65);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(mx + 2, my, 8, -0.65, 0.65);
      ctx.stroke();
    }

    // Discreet Pause / Tactical Synergy Menu Button (☰ right below Mute button)
    ctx.fillStyle = 'rgba(28, 24, 38, 0.78)';
    ctx.strokeStyle = 'rgba(185, 147, 87, 0.8)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, HIT.menuBtn.x, HIT.menuBtn.y, HIT.menuBtn.w, HIT.menuBtn.h, 19, true, true);
    const bxM = HIT.menuBtn.x + HIT.menuBtn.w / 2;
    const byM = HIT.menuBtn.y + HIT.menuBtn.h / 2;
    ctx.strokeStyle = '#efe2c2';
    ctx.lineWidth = 2.1;
    ctx.lineCap = 'round';
    for (const oy of [-5.5, 0, 5.5]) {
      ctx.beginPath();
      ctx.moveTo(bxM - 7, byM + oy);
      ctx.lineTo(bxM + 7, byM + oy);
      ctx.stroke();
    }

    // Compact Interactive 5-Set & Formation Strip (top-left of battlefield, 0 extra buttons!)
    const synInfo = getActiveSynergies();
    const pillsToShow = [...synInfo.list];
    if (S.phase === 'prep' && pillsToShow.length < 4 && synInfo.almostSets && synInfo.almostSets.length > 0) {
      const ghost = synInfo.almostSets[0];
      pillsToShow.push({ ...ghost, isGhost: true, badgeText: `${ghost.short} ${ghost.count}/2` });
    }
    if (pillsToShow.length > 0) {
      ctx.save();
      pillsToShow.slice(0, 4).forEach((sb, idx) => {
        const sx = 16;
        const sy = 132 + idx * 31;
        const sw = 104;
        const sh = 26;
        const isGhost = !!sb.isGhost;
        const isTier6 = !sb.isFormation && sb.tier >= 6;
        const isTier4 = !sb.isFormation && sb.tier >= 4;
        ctx.fillStyle = isGhost ? 'rgba(26, 20, 36, 0.72)' : (isTier6 ? 'rgba(54, 34, 72, 0.92)' : 'rgba(30, 22, 42, 0.86)');
        ctx.strokeStyle = isGhost ? 'rgba(188, 166, 210, 0.55)' : sb.color;
        ctx.lineWidth = isTier6 ? 2.2 : (isTier4 ? 1.9 : 1.5);
        if (isGhost) ctx.setLineDash([4, 3]);
        roundRect(ctx, sx, sy, sw, sh, 13, true, true);
        if (isGhost) ctx.setLineDash([]);
        if (IMG[sb.icon]) {
          ctx.globalAlpha = isGhost ? 0.68 : 1;
          ctx.drawImage(IMG[sb.icon], sx + 5, sy + 3, 20, 20);
          ctx.globalAlpha = 1;
        }
        ctx.font = '900 11.5px -apple-system, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = isGhost ? '#cfc3df' : sb.color;
        ctx.fillText(sb.badgeText, sx + 28, sy + sh / 2 + 0.5);
      });
      ctx.restore();
    } else if (S.phase === 'prep') {
      // Subtle tappable "套装" hint pill when none active yet
      ctx.save();
      ctx.fillStyle = 'rgba(30, 22, 42, 0.70)';
      ctx.strokeStyle = 'rgba(185, 147, 87, 0.65)';
      ctx.lineWidth = 1.3;
      roundRect(ctx, 16, 132, 84, 24, 12, true, true);
      ctx.font = '800 11px -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#d9ccb2';
      ctx.fillText('套装 0/5', 58, 144.5);
      ctx.restore();
    }

    // 2-Tier Wave Timeline & Hanging Phase Plaque (ui_wave_prep_box.png in Prep!)
    const waveCenterY = S.phase === 'combat' ? 115 : 114;
    if (S.phase === 'combat') {
      if (IMG.ui_wave_pill) ctx.drawImage(IMG.ui_wave_pill, 221, 94, 278, 42);
    } else {
      if (IMG.ui_wave_prep_box) ctx.drawImage(IMG.ui_wave_prep_box, 221, 92, 278, 96);
    }
    const startW = Math.max(1, Math.min(S.maxWaves - 4, S.wave - 2));
    const endW = Math.min(S.maxWaves, startW + 4);
    const nodeCount = endW - startW + 1;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < nodeCount; i++) {
      const wn = startW + i;
      const nx = 264 + i * 48;
      const ny = waveCenterY;
      const isCur = wn === S.wave;
      const isSpecial = wn % 5 === 0;
      if (isCur) {
        // Golden L-shaped corner brackets matching [9] in ui_00a_prep_master
        ctx.strokeStyle = '#f4c552';
        ctx.lineWidth = 2.2;
        const bx = nx - 15, by = ny - 12, bw = 30, bh = 24, L = 6;
        ctx.beginPath();
        ctx.moveTo(bx, by + L); ctx.lineTo(bx, by); ctx.lineTo(bx + L, by);
        ctx.moveTo(bx + bw - L, by); ctx.lineTo(bx + bw, by); ctx.lineTo(bx + bw, by + L);
        ctx.moveTo(bx, by + bh - L); ctx.lineTo(bx, by + bh); ctx.lineTo(bx + L, by + bh);
        ctx.moveTo(bx + bw - L, by + bh); ctx.lineTo(bx + bw, by + bh); ctx.lineTo(bx + bw, by + bh - L);
        ctx.stroke();
      }
      if (isSpecial && IMG.icon_boss_skull) {
        if (isCur) {
          ctx.drawImage(IMG.icon_boss_skull, nx - 17, ny - 9, 16, 16);
          ctx.font = '900 15px -apple-system, sans-serif';
          ctx.fillStyle = '#ffe278';
          ctx.fillText(`${wn}`, nx + 6, ny + 0.5);
        } else {
          ctx.drawImage(IMG.icon_boss_skull, nx - 11, ny - 11, 22, 22);
        }
      } else {
        ctx.font = isCur ? '900 18px -apple-system, sans-serif' : '700 16px -apple-system, sans-serif';
        ctx.fillStyle = isCur ? '#ffe278' : (wn < S.wave ? '#8b8399' : '#cfc9d8');
        ctx.fillText(`${wn}`, nx, ny + 0.5);
      }
      if (i < nodeCount - 1) {
        ctx.fillStyle = '#8b8399';
        ctx.beginPath();
        ctx.arc(nx + 24, ny, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Phase Label (Prep: centered inside hanging plaque | Combat: red glowing tag)
    if (S.phase === 'combat') {
      const grad = ctx.createLinearGradient(294, 140, 426, 140);
      grad.addColorStop(0, 'rgba(180, 36, 36, 0)');
      grad.addColorStop(0.2, 'rgba(180, 36, 36, 0.9)');
      grad.addColorStop(0.8, 'rgba(180, 36, 36, 0.9)');
      grad.addColorStop(1, 'rgba(180, 36, 36, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(284, 138, 152, 26);
      ctx.font = '800 14px -apple-system, sans-serif';
      ctx.fillStyle = '#ffecec';
      const ot = S.battleTime >= 60 ? Math.round((getOvertimeMult() - 1) * 100) : 0;
      ctx.fillText(ot > 0 ? `狂暴 +${ot}%伤 · 治疗减半` : (wCfg.isBoss ? 'BOSS 激战中' : '激战中'), 360, 151);
    } else {
      ctx.font = '800 14px -apple-system, sans-serif';
      ctx.fillStyle = '#f5e2b8';
      ctx.fillText('备战阶段', 360, 157);
    }

    // 3. Right-Edge Docked Bookmark Tabs (Flush with x=720! Combat: ONLY Stats stays visible)
    if (IMG.ui_tab_stats) ctx.drawImage(IMG.ui_tab_stats, HIT.tabStats.x, HIT.tabStats.y, HIT.tabStats.w, HIT.tabStats.h);
    if (S.phase === 'prep') {
      if (IMG.ui_tab_shop) ctx.drawImage(IMG.ui_tab_shop, HIT.tabShop.x, HIT.tabShop.y, HIT.tabShop.w, HIT.tabShop.h);
      if (IMG.ui_tab_quest) ctx.drawImage(IMG.ui_tab_quest, HIT.tabQuest.x, HIT.tabQuest.y, HIT.tabQuest.w, HIT.tabQuest.h);
      // Quest claimable pulsing badge dot + expanding ring
      if (S.quests.some((q) => !q.claimed && q.progress >= q.target)) {
        const qp = (now * 0.0022) % 1;
        const qx = HIT.tabQuest.x + 14;
        const qy = HIT.tabQuest.y + 12;
        ctx.save();
        ctx.strokeStyle = `rgba(255, 86, 86, ${0.85 * (1 - qp)})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(qx, qy, 7 + qp * 10, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ff4c4c';
        ctx.beginPath();
        ctx.arc(qx, qy, 6.5 + Math.sin(now * 0.01) * 1.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 4. Lower 44% 1:1 Original Extracted Slot Machine Deck (ui_slot_deck.png) + Mechanical Micro-Recoil
    if (!bakedChassisNoLever && IMG.ui_chassis) bakeSlotDeckAssets();
    const deckYOff = UI.deckRecoil;
    ctx.save();
    if (deckYOff !== 0) ctx.translate(0, snapPx(deckYOff));
    if (bakedChassisNoLever) {
      ctx.drawImage(bakedChassisNoLever, 0, CHASSIS_Y, LW, CHASSIS_H);
    } else if (IMG.ui_chassis) {
      ctx.drawImage(IMG.ui_chassis, 0, CHASSIS_Y, LW, CHASSIS_H);
    }

    // Active Jester Wild Transform Pill (appears cleanly above top-left deck once Jester Mask is purchased!)
    const maskTotal = countItem('jester_mask');
    if (S.phase === 'prep' && maskTotal > 0) {
      const jp = HIT.jesterPill;
      const ready = S.jesterCharges > 0 && S.spinsInWave > 0;
      const waitSpin = S.jesterCharges > 0 && S.spinsInWave <= 0;
      const pulse = ready ? (0.65 + 0.35 * Math.sin(now * 0.008)) : 0;
      ctx.save();
      const jGrad = ctx.createLinearGradient(jp.x, jp.y, jp.x + jp.w, jp.y + jp.h);
      if (S.jesterMode) {
        jGrad.addColorStop(0, '#a430d8');
        jGrad.addColorStop(1, '#e89628');
      } else if (ready) {
        jGrad.addColorStop(0, '#5a2284');
        jGrad.addColorStop(1, '#8c3298');
      } else {
        jGrad.addColorStop(0, 'rgba(42, 32, 54, 0.85)');
        jGrad.addColorStop(1, 'rgba(30, 24, 40, 0.85)');
      }
      ctx.fillStyle = jGrad;
      ctx.strokeStyle = S.jesterMode ? '#fff2a6' : (ready ? `rgba(255, 224, 118, ${0.7 + 0.3 * pulse})` : 'rgba(160, 145, 180, 0.45)');
      ctx.lineWidth = S.jesterMode ? 2.6 : 1.8;
      roundRect(ctx, jp.x, jp.y, jp.w, jp.h, 21, true, true);
      if (IMG.icon_jester) {
        ctx.drawImage(IMG.icon_jester, jp.x + 8, jp.y + 5, 32, 32);
      }
      ctx.font = '900 14px -apple-system, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = ready ? '#fff5d4' : '#a498b8';
      ctx.fillText(
        S.jesterMode ? '选格点化 (1/1)' : (ready ? '点化小丑 (1/1)' : (waitSpin ? '拉杆后点化' : '点化已用 (0/1)')),
        jp.x + 44,
        jp.y + jp.h / 2 + 0.5
      );
      ctx.restore();
    }

    // Top-left Deck Slot: Over-cap red alert OR 3 tilted Rune Core slots
    if (isOverCap()) {
      const curPop = S.allies.filter((u) => !u.isSummon).length;
      ctx.fillStyle = 'rgba(120, 20, 26, 0.92)';
      ctx.strokeStyle = '#ff6b6b';
      ctx.lineWidth = 2;
      roundRect(ctx, 18, 738, 212, 50, 8, true, true);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 13px -apple-system, sans-serif';
      ctx.fillStyle = '#ffd0d0';
      ctx.fillText(`人口超限 ${curPop}/${S.commandLimit}`, 124, 755);
      ctx.font = '800 11px -apple-system, sans-serif';
      ctx.fillStyle = '#ff9898';
      ctx.fillText('可继续摇 · 开战前吞噬', 124, 774);
    } else {
      const coreTilts = [-0.11, 0, 0.11];
      for (let i = 0; i < 3; i++) {
        const cx = 48 + i * 52;
        const cy = 763;
        const cw = 42;
        const ch = 52;
        const owned = S.cores[i];
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(coreTilts[i]);
        ctx.fillStyle = owned ? '#3b2b4a' : '#241c2e';
        ctx.strokeStyle = owned ? '#e8bd64' : '#8a714f';
        ctx.lineWidth = owned ? 2.2 : 1.6;
        roundRect(ctx, -cw / 2, -ch / 2, cw, ch, 6, true, true);
        ctx.strokeStyle = owned ? 'rgba(255, 226, 130, 0.45)' : 'rgba(180, 155, 118, 0.25)';
        ctx.lineWidth = 1;
        roundRect(ctx, -cw / 2 + 3, -ch / 2 + 3, cw - 6, ch - 6, 4, false, true);
        if (owned && IMG[owned.icon]) {
          ctx.drawImage(IMG[owned.icon], -17, -17, 34, 34);
        } else {
          ctx.fillStyle = 'rgba(167, 134, 82, 0.28)';
          ctx.beginPath();
          ctx.moveTo(0, -7); ctx.lineTo(6, 0); ctx.lineTo(0, 7); ctx.lineTo(-6, 0);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // Owned Items Capsule (native dark-plum pill baked in ui_slot_deck.png: x=534..700, y=740..786)
    S.items.slice(0, 3).forEach((it, i) => {
      const im = IMG[it.icon];
      if (im) ctx.drawImage(im, 544 + i * 32, 749, 28, 28);
    });
    ctx.font = '800 16px -apple-system, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e8dff2';
    ctx.fillText(`${S.items.length}/${S.maxItems || 6}`, 688, 763);

    // Center Control Pill (Prep: Native rounded gold pill | Combat: Dark-Plum DPS Capsule)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (S.phase === 'combat') {
      if (IMG.ui_dps_pill) {
        ctx.drawImage(IMG.ui_dps_pill, 224, 735, 272, 56);
      }
      const dpsLabel = `实时秒伤 DPS: ${Math.round(UI.dispDps).toLocaleString()}`;
      ctx.font = '800 16.5px -apple-system, sans-serif';
      const tw = ctx.measureText(dpsLabel).width;
      const gx0 = Math.round(360 - (tw + 22) / 2);
      const eqAct = S.waveDps > 0 ? 1 : 0;
      const h1 = 7 + eqAct * (3.5 + 3.5 * Math.sin(now * 0.012));
      const h2 = 11 + eqAct * (3.5 + 3.5 * Math.sin(now * 0.015 + 1.4));
      const h3 = 13 + eqAct * (3.0 + 3.0 * Math.sin(now * 0.011 + 2.8));
      ctx.fillStyle = '#f4c552';
      ctx.fillRect(gx0, 770 - h1, 4, h1);
      ctx.fillRect(gx0 + 6, 770 - h2, 4, h2);
      ctx.fillRect(gx0 + 12, 770 - h3, 4, h3);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#f5e2b8';
      ctx.fillText(dpsLabel, gx0 + 21, 763);
    } else {
      // Subtle diagonal golden sheen across the summon pill when player can afford a spin
      const maxSpins = getMaxSpinsPerWave();
      const pillPress = UI.lever.pillPressT > 0 ? Math.sin((UI.lever.pillPressT / 0.16) * Math.PI) : 0;
      if (pillPress > 0) {
        ctx.save();
        ctx.fillStyle = `rgba(255, 246, 196, ${0.28 * pillPress})`;
        roundRect(ctx, 246, 742 + pillPress * 2, 228, 42, 21, true, false);
        ctx.restore();
      }
      if (!S.spinning && S.spinsInWave < maxSpins && S.gold >= spinCost()) {
        const sp = (now % 3200) / 3200;
        if (sp < 0.28) {
          ctx.save();
          roundRect(ctx, 246, 742, 228, 42, 21, false, false);
          ctx.clip();
          const sx = 210 + (sp / 0.28) * 300;
          const sg = ctx.createLinearGradient(sx - 28, 742, sx + 28, 784);
          sg.addColorStop(0, 'rgba(255,255,255,0)');
          sg.addColorStop(0.5, 'rgba(255,252,226,0.46)');
          sg.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = sg;
          ctx.fillRect(246, 742, 228, 42);
          ctx.restore();
        }
      }
      const spinLabel = `${spinCost()} · 召唤 (${S.spinsInWave}/${maxSpins})`;
      ctx.font = '900 18px -apple-system, sans-serif';
      const tw = ctx.measureText(spinLabel).width;
      const totalW = 26 + tw;
      const startX = Math.round(360 - totalW / 2);
      const pyOff = pillPress * 2;
      if (IMG.icon_gold) ctx.drawImage(IMG.icon_gold, startX, 751 + pyOff, 23, 23);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#24170a';
      ctx.fillText(spinLabel, startX + 27, 763 + pyOff);
      // Conditional 2× Bet Switch (ONLY appears when player owns the X2 Lever Core — 0 default button clutter!)
      if (hasCore('x2_lever')) {
        const xp = HIT.x2Pill;
        ctx.save();
        ctx.fillStyle = S.x2Bet ? '#d84e24' : 'rgba(34, 24, 48, 0.90)';
        ctx.strokeStyle = S.x2Bet ? '#ffe278' : '#8a714f';
        ctx.lineWidth = S.x2Bet ? 2.4 : 1.6;
        roundRect(ctx, xp.x, xp.y, xp.w, xp.h, 13, true, true);
        ctx.font = '900 15px -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = S.x2Bet ? '#fff8d4' : '#c6b8d8';
        ctx.fillText('2×', xp.x + xp.w / 2, xp.y + xp.h / 2 + 0.5);
        ctx.restore();
      }
      // Non-intrusive Wave-1 first-spin micro-onboarding hint (vanishes after 1st spin, when using Jester, or while bottom workbench is open!)
      if (S.wave === 1 && S.totalSpins === 0 && !S.spinning && !S.jesterMode && !S.absorbDrawer && countItem('jester_mask') === 0) {
        const hb = Math.sin(now * 0.006) * 3;
        ctx.save();
        ctx.fillStyle = 'rgba(28, 20, 40, 0.88)';
        ctx.strokeStyle = '#ffd866';
        ctx.lineWidth = 1.5;
        roundRect(ctx, 184, 692 + hb, 352, 28, 14, true, true);
        ctx.font = '800 12.5px -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#fff2c2';
        ctx.fillText('点此拉杆召唤英雄 · 点右上方红牌侦察敌情', 360, 706 + hb);
        ctx.restore();
      }
    }

    // 3x3 Continuous-Strip 3D Mechanical Drum Reels (Cylindrical Perspective + Motion Blur + Tease Anticipation!)
    ctx.save();
    ctx.beginPath();
    ctx.rect(REEL_CLIP.x, REEL_CLIP.y, REEL_CLIP.w, REEL_CLIP.h);
    ctx.clip();

    const winActive = S.winFlashTimer > 0 && S.winLines.length > 0;
    const winDur = S.winFlashDur || 1.65;
    const winElapsed = winActive ? Math.max(0, winDur - S.winFlashTimer) : 0;
    const winFadeEnv = winActive
      ? Math.min(1, winElapsed / 0.14) * Math.min(1, S.winFlashTimer / 0.30)
      : 0;
    const winCellSet = new Set();
    const winCellMeta = new Map();
    if (winActive) {
      S.winLines.forEach((wl, lineIdx) => {
        const lineColor = wl.color || '#ffd966';
        wl.cells.forEach((ci, stepIdx) => {
          winCellSet.add(ci);
          const prev = winCellMeta.get(ci);
          const delay = lineIdx * 0.065 + stepIdx * 0.06;
          if (!prev || delay < prev.delay) {
            winCellMeta.set(ci, { delay, stepIdx, color: lineColor, grade: wl.grade || 'normal' });
          }
        });
      });
    }

    // Anticipation drumroll golden glow & rising speed-light streaks on Col 2 when Cols 0+1 lock a 2-of-a-kind tease!
    const teaseActive = !!(S.spinning && S.spinTease && S.reelStopped && S.reelStopped[1] && !S.reelStopped[2]);
    if (teaseActive) {
      const cb = REEL_COL_BOUNDS[2];
      const gp = 0.24 + 0.20 * Math.sin(now * 0.028);
      const tg = ctx.createLinearGradient(cb.x, REEL_CLIP.y, cb.x + cb.w, REEL_CLIP.y);
      tg.addColorStop(0, `rgba(255, 198, 64, ${gp * 1.15})`);
      tg.addColorStop(0.5, `rgba(255, 232, 130, ${gp * 0.65})`);
      tg.addColorStop(1, `rgba(255, 198, 64, ${gp * 1.15})`);
      ctx.fillStyle = tg;
      ctx.fillRect(cb.x, REEL_CLIP.y, cb.w, REEL_CLIP.h);

      // Rising golden anticipation light streaks inside Col 2
      ctx.strokeStyle = `rgba(255, 248, 190, ${0.42 + 0.28 * Math.sin(now * 0.032)})`;
      ctx.lineWidth = 2.6;
      for (let k = 0; k < 4; k++) {
        const sx = cb.x + 16 + k * 32;
        const sy = REEL_CLIP.y + ((now * 1.25 + k * 87) % (REEL_CLIP.h + 70)) - 70;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx, sy + 52);
        ctx.stroke();
      }

      // Highlight matching pair cells on Col 0 & Col 1 so the player sees which payline is about to hit!
      if (S.teaseCells && S.teaseCells.length > 0) {
        const tp = 0.55 + 0.45 * Math.sin(now * 0.024);
        ctx.save();
        ctx.strokeStyle = `rgba(255, 206, 68, ${0.58 * tp})`;
        ctx.fillStyle = `rgba(255, 224, 118, ${0.18 * tp})`;
        ctx.lineWidth = 3;
        for (const ci of S.teaseCells) {
          const pc = cellCenter(ci);
          roundRect(ctx, pc.x - 47, pc.y - 41, 94, 82, 13, true, true);
        }
        ctx.restore();
      }
    }

    const drumCenterY = REEL_CLIP.y + REEL_CLIP.h * 0.5;
    const drumHalfH = REEL_CLIP.h * 0.5;
    const allReelsSettled = !winActive && !teaseActive
      && REELS[0].state === 'idle' && REELS[1].state === 'idle' && REELS[2].state === 'idle'
      && REELS[0].landFlashT <= 0 && REELS[1].landFlashT <= 0 && REELS[2].landFlashT <= 0;

    const getReelStripSym = (c, k) => {
      const rl = REELS[c];
      if (k >= 0 && k < rl.strip.length) return rl.strip[k];
      if (k < 0) return (S.nextTopSymbols && S.nextTopSymbols[c]) || rl.strip[0];
      return (S.prevBotSymbols && S.prevBotSymbols[c]) || rl.strip[rl.strip.length - 1];
    };

    let usedIdleDrumCache = false;
    if (allReelsSettled) {
      const topSig = (S.nextTopSymbols || []).join(',');
      const botSig = (S.prevBotSymbols || []).join(',');
      const sig = `${REELS[0].pos.toFixed(2)}:${REELS[0].strip[0]},${REELS[0].strip[1]},${REELS[0].strip[2]}|${REELS[1].pos.toFixed(2)}:${REELS[1].strip[0]},${REELS[1].strip[1]},${REELS[1].strip[2]}|${REELS[2].pos.toFixed(2)}:${REELS[2].strip[0]},${REELS[2].strip[1]},${REELS[2].strip[2]}|${topSig}|${botSig}`;
      if (bakedIdleDrum && bakedIdleDrumSig === sig) {
        ctx.drawImage(bakedIdleDrum, REEL_CLIP.x, REEL_CLIP.y, REEL_CLIP.w, REEL_CLIP.h);
        usedIdleDrumCache = true;
      } else {
        if (!bakedIdleDrum) {
          bakedIdleDrum = document.createElement('canvas');
          bakedIdleDrum.width = Math.round(REEL_CLIP.w * RENDER_DPR);
          bakedIdleDrum.height = Math.round(REEL_CLIP.h * RENDER_DPR);
        }
        const dctx = bakedIdleDrum.getContext('2d');
        dctx.setTransform(RENDER_DPR, 0, 0, RENDER_DPR, 0, 0);
        dctx.imageSmoothingEnabled = true;
        dctx.imageSmoothingQuality = 'low';
        dctx.clearRect(0, 0, REEL_CLIP.w, REEL_CLIP.h);
        let allIconsReady = true;
        const idleStrips = IS_MOBILE ? 8 : 12;
        for (let c = 0; c < 3; c++) {
          const rl = REELS[c];
          const cb = REEL_COL_BOUNDS[c];
          const cx = REEL_COL_X[c];
          dctx.save();
          dctx.beginPath();
          dctx.rect(cb.x - REEL_CLIP.x, 0, cb.w, REEL_CLIP.h);
          dctx.clip();
          const minK = Math.max(-1, Math.floor(rl.pos - 1.35));
          const maxK = Math.min(rl.strip.length, Math.ceil(rl.pos + 3.35));
          for (let k = minK; k <= maxK; k++) {
            const rowCoord = k - rl.pos;
            const pos = getDrumCellPos(c, rowCoord);
            const cy = pos.y;
            const symId = getReelStripSym(c, k);
            const sym = D.SYMBOLS[symId];
            const im = sym ? IMG[sym.icon] : null;
            if (!im) { allIconsReady = false; continue; }
            const normY = Math.max(-1.25, Math.min(1.25, pos.ny));
            const absN = Math.abs(normY);
            const cylScaleY = Math.max(0.56, Math.cos(Math.min(1.18, absN) * DRUM_CYL_YK));
            const edgeAlpha = Math.max(0.52, 1 - Math.max(0, absN - 0.72) * 1.05);
            const base = getReelIconBaseSize(im);
            const bw = base.bw;
            const bh = base.bh;
            const baked = getBakedStaticSprite(`reel_${sym.icon}`, im, Math.round(base.bh));
            const srcImg = baked ? baked.canvas : im;
            const srcW = srcImg.width || srcImg.naturalWidth;
            const srcH = srcImg.height || srcImg.naturalHeight;
            dctx.globalAlpha = edgeAlpha;
            for (let i = 0; i < idleStrips; i++) {
              const v0 = -0.5 + i / idleStrips;
              const v1 = -0.5 + (i + 1) / idleStrips;
              const ya0 = cy + v0 * bh * cylScaleY;
              const ya1 = cy + v1 * bh * cylScaleY;
              const nyMid0 = (normY + (ya0 - DRUM_CENTER_Y) / DRUM_HALF_H) * 0.5;
              const nyMid1 = (normY + (ya1 - DRUM_CENTER_Y) / DRUM_HALF_H) * 0.5;
              const sy0 = cy + v0 * bh * Math.max(0.58, Math.cos(Math.min(1.12, Math.abs(nyMid0)) * DRUM_CYL_YK));
              const sy1 = cy + v1 * bh * Math.max(0.58, Math.cos(Math.min(1.12, Math.abs(nyMid1)) * DRUM_CYL_YK));
              const nyS = ((sy0 + sy1) * 0.5 - DRUM_CENTER_Y) / DRUM_HALF_H;
              const perspS = 1 - DRUM_CURVE_KP * nyS * nyS;
              const xLeft = DRUM_CENTER_X + (cx - bw * 0.5 - DRUM_CENTER_X) * perspS;
              const xRight = DRUM_CENTER_X + (cx + bw * 0.5 - DRUM_CENTER_X) * perspS;
              const sY = (i / idleStrips) * srcH;
              const sH = srcH / idleStrips;
              const overlap = i < idleStrips - 1 ? 0.65 : 0;
              dctx.drawImage(srcImg, 0, sY, srcW, sH, xLeft - REEL_CLIP.x, sy0 - REEL_CLIP.y, xRight - xLeft, (sy1 - sy0) + overlap);
            }
          }
          dctx.globalAlpha = 1;
          dctx.restore();
        }
        if (bakedDrumShade) {
          dctx.drawImage(bakedDrumShade, 0, 0, REEL_CLIP.w, REEL_CLIP.h);
        }
        bakedIdleDrumSig = allIconsReady ? sig : '';
        ctx.drawImage(bakedIdleDrum, REEL_CLIP.x, REEL_CLIP.y, REEL_CLIP.w, REEL_CLIP.h);
        usedIdleDrumCache = true;
      }
    }

    if (!usedIdleDrumCache) for (let c = 0; c < 3; c++) {
      const rl = REELS[c];
      const cb = REEL_COL_BOUNDS[c];
      const cx = REEL_COL_X[c];
      const colSpinning = rl.state === 'spin' || rl.state === 'nudge';
      const blurAmt = rl.state === 'spin' ? Math.max(0, Math.min(1, (rl.speed - 7) / 22)) : 0;

      ctx.save();
      ctx.beginPath();
      ctx.rect(cb.x, REEL_CLIP.y, cb.w, REEL_CLIP.h);
      ctx.clip();

      // Subtle vertical parchment motion-streak lines at peak spin velocity
      if (blurAmt > 0.15) {
        ctx.strokeStyle = `rgba(170, 142, 98, ${0.22 * blurAmt})`;
        ctx.lineWidth = 2;
        const streakOff = (rl.pos * REEL_ROW_H) % 90;
        for (let s = 0; s < 3; s++) {
          const sx = cb.x + 22 + s * 42;
          const sy = REEL_CLIP.y + ((streakOff + s * 37) % REEL_CLIP.h) - 34;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx, sy + 64);
          ctx.stroke();
        }
      }

      // Draw visible strip slice including top/bottom peeking symbols (k = -1 .. rl.strip.length)
      const minK = Math.max(-1, Math.floor(rl.pos - 1.35));
      const maxK = Math.min(rl.strip.length, Math.ceil(rl.pos + 3.35));
      for (let k = minK; k <= maxK; k++) {
        const rowCoord = k - rl.pos;
        const pos = getDrumCellPos(c, rowCoord);
        const cy = pos.y;
        const symId = getReelStripSym(c, k);
        const sym = D.SYMBOLS[symId];
        const im = sym ? IMG[sym.icon] : null;
        if (!im) continue;

        // Cylindrical 3D drum perspective compression + 1:1 painted-arc horizontal curve & trapezoid wrap
        const normY = Math.max(-1.25, Math.min(1.25, pos.ny));
        const absN = Math.abs(normY);
        const cylScaleY = Math.max(0.56, Math.cos(Math.min(1.18, absN) * DRUM_CYL_YK));
        let edgeAlpha = Math.max(0.52, 1 - Math.max(0, absN - 0.72) * 1.05);

        const cellIdx = k * 3 + c;
        const isLandedWin = !colSpinning && rl.state === 'idle' && k >= 0 && k < 3 && winCellSet.has(cellIdx);
        // Theatre spotlight: subtly dim non-winning cells during 3-in-a-row celebration so winners POP!
        if (winActive && !isLandedWin && !colSpinning && rl.state === 'idle') {
          edgeAlpha *= (1 - 0.36 * winFadeEnv);
        }

        let winScale = 1;
        if (isLandedWin) {
          const meta = winCellMeta.get(cellIdx) || { delay: 0, stepIdx: c, color: '#ffd966' };
          const localT = Math.max(0, winElapsed - meta.delay);
          const popU = Math.min(1, localT / 0.28);
          const elasticPop = localT > 0 ? Math.sin(popU * Math.PI) * (1 - popU * 0.32) * 0.22 : 0;
          const settleBreath = localT > 0.14 ? (0.045 + 0.045 * Math.sin(now * 0.015 + meta.stepIdx * 0.9)) * winFadeEnv : 0;
          winScale = 1 + elasticPop + settleBreath;

          // Radiant 3D-curved back-glow + rotating sunburst + golden cell frame behind winning icon
          const act = Math.min(1, localT / 0.15) * winFadeEnv;
          if (act > 0.01) {
            const skewX = -(cx - DRUM_CENTER_X) * (2 * DRUM_CURVE_KP * normY / DRUM_HALF_H);
            const acc = meta.color || '#ffd966';
            ctx.save();
            ctx.transform(pos.persp, 0, skewX, 1, pos.x, cy);
            // Warm radial halo
            const hr = 60 * (0.88 + 0.14 * act);
            const hg = ctx.createRadialGradient(0, 0, 6, 0, 0, hr);
            hg.addColorStop(0, `rgba(255, 250, 214, ${0.72 * act})`);
            hg.addColorStop(0.42, hexToRgba(acc, 0.38 * act));
            hg.addColorStop(1, hexToRgba(acc, 0));
            ctx.fillStyle = hg;
            ctx.beginPath();
            ctx.ellipse(0, 0, hr, hr * cylScaleY, 0, 0, Math.PI * 2);
            ctx.fill();
            // Subtle 6-ray rotating golden sunburst
            const rayRot = now * 0.0018 + meta.stepIdx * 0.7;
            ctx.fillStyle = `rgba(255, 246, 186, ${0.22 * act})`;
            for (let ri = 0; ri < 6; ri++) {
              const a0 = rayRot + (ri * Math.PI) / 3;
              ctx.beginPath();
              ctx.moveTo(0, 0);
              ctx.lineTo(Math.cos(a0 - 0.16) * 56, Math.sin(a0 - 0.16) * 56 * cylScaleY);
              ctx.lineTo(Math.cos(a0 + 0.16) * 56, Math.sin(a0 + 0.16) * 56 * cylScaleY);
              ctx.closePath();
              ctx.fill();
            }
            // Curved beveled highlight card frame hugging the 3D drum cell (subtle dark-bronze rim boosts contrast on cream parchment!)
            const fw = 102, fh = 82 * cylScaleY;
            ctx.fillStyle = hexToRgba(acc, 0.16 * act);
            ctx.strokeStyle = `rgba(68, 34, 8, ${0.42 * act})`;
            ctx.lineWidth = 4.6;
            roundRect(ctx, -fw / 2, -fh / 2, fw, fh, 14, true, true);
            ctx.strokeStyle = hexToRgba(acc, 0.94 * act);
            ctx.lineWidth = 2.6;
            roundRect(ctx, -fw / 2, -fh / 2, fw, fh, 14, false, true);
            // Crisp white-gold inner corner L-brackets
            const bx = fw / 2 - 4, by = fh / 2 - 4, bl = 13;
            ctx.strokeStyle = `rgba(255, 252, 226, ${0.98 * act})`;
            ctx.lineWidth = 2.5;
            ctx.lineCap = 'round';
            for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
              ctx.beginPath();
              ctx.moveTo(sx * (bx - bl), sy * by);
              ctx.lineTo(sx * bx, sy * by);
              ctx.lineTo(sx * bx, sy * (by - bl));
              ctx.stroke();
            }
            ctx.restore();
          }
        }

        const base = getReelIconBaseSize(im);
        const bw = base.bw * winScale;
        const bh = base.bh * winScale;
        const baked = getBakedStaticSprite(`reel_${sym.icon}`, im, Math.round(base.bh));
        const srcImg = baked ? baked.canvas : im;

        if (blurAmt > 0.18) {
          // Fast-spin curved affine warp + 2-ghost vertical motion trail (60fps zero-alloc)
          const dw = bw * (1 - blurAmt * 0.08);
          const dh = bh * cylScaleY * (1 + blurAmt * 0.34);
          const skewX = -(cx - DRUM_CENTER_X) * (2 * DRUM_CURVE_KP * normY / DRUM_HALF_H);
          const trailOff = 15 * blurAmt;
          ctx.save();
          ctx.transform(pos.persp, 0, skewX, 1, pos.x, cy);
          ctx.globalAlpha = edgeAlpha * 0.22 * blurAmt;
          ctx.drawImage(srcImg, -dw / 2, -dh / 2 - trailOff, dw, dh);
          ctx.drawImage(srcImg, -dw / 2, -dh / 2 + trailOff, dw, dh);
          ctx.globalAlpha = edgeAlpha * (1 - blurAmt * 0.16);
          ctx.drawImage(srcImg, -dw / 2, -dh / 2, dw, dh);
          ctx.restore();
        } else {
          // True 3D cylindrical curved-trapezoid warp via seamless horizontal slices (matches ui_slot_deck.png arcs)
          const strips = IS_MOBILE ? 6 : 12;
          const srcW = srcImg.width || srcImg.naturalWidth;
          const srcH = srcImg.height || srcImg.naturalHeight;
          ctx.globalAlpha = edgeAlpha;
          for (let i = 0; i < strips; i++) {
            const v0 = -0.5 + i / strips;
            const v1 = -0.5 + (i + 1) / strips;
            const ya0 = cy + v0 * bh * cylScaleY;
            const ya1 = cy + v1 * bh * cylScaleY;
            const nyMid0 = (normY + (ya0 - DRUM_CENTER_Y) / DRUM_HALF_H) * 0.5;
            const nyMid1 = (normY + (ya1 - DRUM_CENTER_Y) / DRUM_HALF_H) * 0.5;
            const sy0 = cy + v0 * bh * Math.max(0.58, Math.cos(Math.min(1.12, Math.abs(nyMid0)) * DRUM_CYL_YK));
            const sy1 = cy + v1 * bh * Math.max(0.58, Math.cos(Math.min(1.12, Math.abs(nyMid1)) * DRUM_CYL_YK));
            const nyS = ((sy0 + sy1) * 0.5 - DRUM_CENTER_Y) / DRUM_HALF_H;
            const perspS = 1 - DRUM_CURVE_KP * nyS * nyS;
            const xLeft = DRUM_CENTER_X + (cx - bw * 0.5 - DRUM_CENTER_X) * perspS;
            const xRight = DRUM_CENTER_X + (cx + bw * 0.5 - DRUM_CENTER_X) * perspS;
            const sY = (i / strips) * srcH;
            const sH = srcH / strips;
            const overlap = i < strips - 1 ? 0.65 : 0;
            ctx.drawImage(srcImg, 0, sY, srcW, sH, xLeft, sy0, xRight - xLeft, (sy1 - sy0) + overlap);
          }
        }
      }
      ctx.globalAlpha = 1;

      // Crisp golden column landing flash sheen when a drum slams to a stop!
      if (rl.landFlashT > 0) {
        const lf = rl.landFlashT / (rl.tease ? 0.34 : 0.24);
        const lg = ctx.createLinearGradient(cb.x, REEL_CLIP.y, cb.x, REEL_CLIP.y + REEL_CLIP.h);
        lg.addColorStop(0, `rgba(255, 240, 170, ${0.32 * lf})`);
        lg.addColorStop(0.5, `rgba(255, 252, 224, ${0.22 * lf})`);
        lg.addColorStop(1, `rgba(255, 214, 96, ${0.38 * lf})`);
        ctx.fillStyle = lg;
        ctx.fillRect(cb.x, REEL_CLIP.y, cb.w, REEL_CLIP.h);
      }

      // Tease golden frame pulse around Col 2 while building suspense
      if (teaseActive && c === 2) {
        const bp = 0.55 + 0.45 * Math.sin(now * 0.03);
        ctx.strokeStyle = `rgba(255, 224, 102, ${0.88 * bp})`;
        ctx.lineWidth = 4;
        ctx.strokeRect(cb.x + 2, REEL_CLIP.y + 2, cb.w - 4, REEL_CLIP.h - 4);
      }

      ctx.restore();
    }

    // Cylindrical recessed top/bottom shadow bevel overlay (single cached blit; already baked into idle drum cache)
    if (!usedIdleDrumCache && bakedDrumShade) {
      ctx.drawImage(bakedDrumShade, REEL_CLIP.x, REEL_CLIP.y, REEL_CLIP.w, REEL_CLIP.h);
    }

    // Center Cell (idx 4) Permanent Enchantment Visual Frame (from Wave 4/7 Fate Event!)
    if (S.centerEnchant) {
      const pc = cellCenter(4);
      const pulseC = 0.72 + 0.28 * Math.sin(now * 0.008);
      const isBoth = S.centerEnchant === 'both';
      const isGold = S.centerEnchant === 'gold';
      ctx.save();
      ctx.strokeStyle = isBoth ? `rgba(255, 224, 96, ${0.95 * pulseC})` : (isGold ? `rgba(255, 212, 72, ${0.88 * pulseC})` : `rgba(110, 224, 255, ${0.90 * pulseC})`);
      ctx.lineWidth = 3;
      roundRect(ctx, snapPx(pc.x - 56), snapPx(pc.y - 42), 112, 84, 12, false, true);
      ctx.fillStyle = 'rgba(22, 14, 34, 0.94)';
      roundRect(ctx, snapPx(pc.x - 44), snapPx(pc.y + 25), 88, 20, 10, true, true);
      ctx.font = '900 13px -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = 'rgba(14, 8, 22, 0.95)';
      ctx.lineWidth = 2.8;
      const enchTxt = isBoth ? '★升阶+25G' : (isGold ? '🪙 +25G' : '★ 品质+1');
      ctx.strokeText(enchTxt, pc.x, pc.y + 35.5);
      ctx.fillStyle = isGold ? '#ffe478' : '#b2f6ff';
      ctx.fillText(enchTxt, pc.x, pc.y + 35.5);
      ctx.restore();
    }

    // Upgraded 3D-Curved Animated Paylines: Sweep Ignition + Energy Pulses + Staggered Shockwaves + Living Stars!
    if (winActive) {
      const pulse = 0.78 + 0.22 * Math.sin(now * 0.016);
      const isMulti = S.winLines.length >= 2;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      S.winLines.forEach((wl, lineIdx) => {
        const p0 = cellCenter(wl.cells[0]);
        const p1 = cellCenter(wl.cells[1]);
        const p2 = cellCenter(wl.cells[2]);
        // Exact quadratic Bezier control point passing through p1 at t=0.5 (curves with the 3D barrel!)
        const pcx = 2 * p1.x - 0.5 * (p0.x + p2.x);
        const pcy = 2 * p1.y - 0.5 * (p0.y + p2.y);
        const lineColor = wl.color || '#ffd966';

        // Left-to-right sweep ignition over 0.22s (staggered per line)
        const lineDelay = lineIdx * 0.065;
        const rawU = Math.max(0, Math.min(1, (winElapsed - lineDelay) / 0.22));
        const u = 1 - Math.pow(1 - rawU, 3); // easeOutCubic
        if (u <= 0.005) return;

        // De Casteljau sub-curve from t=0..u
        const qcx = p0.x + (pcx - p0.x) * u;
        const qcy = p0.y + (pcy - p0.y) * u;
        const mu = 1 - u;
        const q1x = mu * mu * p0.x + 2 * mu * u * pcx + u * u * p2.x;
        const q1y = mu * mu * p0.y + 2 * mu * u * pcy + u * u * p2.y;

        // 4-layer high-contrast luminous ribbon (subtle warm shadow rim makes gold pop on light cream parchment!)
        ctx.strokeStyle = `rgba(74, 34, 6, ${0.34 * pulse * winFadeEnv})`;
        ctx.lineWidth = isMulti ? 15 : 13;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.quadraticCurveTo(qcx, qcy, q1x, q1y);
        ctx.stroke();

        ctx.strokeStyle = hexToRgba(lineColor, (isMulti ? 0.34 : 0.30) * pulse * winFadeEnv);
        ctx.lineWidth = isMulti ? 22 : 19;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.quadraticCurveTo(qcx, qcy, q1x, q1y);
        ctx.stroke();

        ctx.strokeStyle = hexToRgba(lineColor, 0.82 * pulse * winFadeEnv);
        ctx.lineWidth = isMulti ? 10.5 : 9;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.quadraticCurveTo(qcx, qcy, q1x, q1y);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 252, 232, ${0.98 * pulse * winFadeEnv})`;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.quadraticCurveTo(qcx, qcy, q1x, q1y);
        ctx.stroke();

        // Bright comet flare at leading tip during ignition sweep
        if (u < 0.98) {
          drawFourPointStar(ctx, q1x, q1y, 14, now * 0.014, `rgba(255, 254, 236, ${winFadeEnv})`);
        } else {
          // Continuous travelling luminous energy beads gliding along the curved payline
          for (let bi = 0; bi < 2; bi++) {
            const bt = (winElapsed * 1.55 + lineIdx * 0.31 + bi * 0.5) % 1;
            const mb = 1 - bt;
            const bx = mb * mb * p0.x + 2 * mb * bt * pcx + bt * bt * p2.x;
            const by = mb * mb * p0.y + 2 * mb * bt * pcy + bt * bt * p2.y;
            const ba = Math.sin(bt * Math.PI) * winFadeEnv;
            ctx.fillStyle = `rgba(255, 253, 232, ${0.92 * ba})`;
            ctx.beginPath();
            ctx.arc(bx, by, 4.6, 0, Math.PI * 2);
            ctx.fill();
            drawFourPointStar(ctx, bx, by, 9.5 * ba, bt * 4, `rgba(255, 250, 206, ${0.9 * ba})`);
          }
        }

        // Staggered expanding impact shockwave rings + glowing lock-on nodes at p0, p1, p2
        wl.cells.forEach((ci, stepIdx) => {
          const pt = cellCenter(ci);
          const cellT = winElapsed - (lineDelay + stepIdx * 0.06);
          if (cellT <= 0) return;
          if (cellT < 0.38) {
            const rp = cellT / 0.38;
            const easeR = 1 - Math.pow(1 - rp, 2.2);
            const ringR = 18 + easeR * 48;
            const ringA = (1 - rp) * 0.88;
            ctx.strokeStyle = hexToRgba(lineColor, ringA);
            ctx.lineWidth = 3.6 * (1 - rp * 0.55);
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, ringR, 0, Math.PI * 2);
            ctx.stroke();
          }
          // Glowing anchor jewel node on the payline junction
          const nodeA = Math.min(1, cellT / 0.12) * winFadeEnv;
          ctx.fillStyle = hexToRgba(lineColor, 0.85 * nodeA);
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 6.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = `rgba(255, 254, 240, ${0.98 * nodeA})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 3.0, 0, Math.PI * 2);
          ctx.fill();
        });
      });

      // Dynamic twinkling & gently drifting 4-point diamond stars around each unique winning cell
      winCellMeta.forEach((meta, ci) => {
        const pt = cellCenter(ci);
        const cellT = winElapsed - meta.delay;
        if (cellT <= 0) return;
        const appear = Math.min(1, cellT / 0.14) * winFadeEnv;
        const seeds = [
          [-40, -30, 8.2, 0.0],
          [40, -24, 6.8, 1.5],
          [38, 28, 8.8, 3.1],
          [-36, 30, 6.4, 4.6],
        ];
        for (const [ox, oy, baseR, ph] of seeds) {
          const tw = 0.48 + 0.52 * Math.sin(now * 0.013 + ph + ci * 1.1);
          const driftX = Math.cos(now * 0.003 + ph + ci) * 3.2;
          const driftY = Math.sin(now * 0.0035 + ph + ci) * 3.2;
          const sr = baseR * (0.55 + 0.6 * tw) * appear;
          if (sr > 1.2) {
            drawFourPointStar(
              ctx,
              pt.x + ox + driftX,
              pt.y + oy + driftY,
              sr,
              Math.sin(now * 0.004 + ph) * 0.25,
              `rgba(255, 250, 204, ${(0.55 + 0.45 * tw) * appear})`
            );
          }
        }
      });
      ctx.restore();
    }
    ctx.restore();

    // Sleek 3-in-a-Row Win Callout Ribbon OR Idea 1 Peek-Next Upcoming Symbol Strip (y=794..826, zero overlap!)
    if (UI.winCallout && S.phase === 'prep') {
      const wc = UI.winCallout;
      const pIn = Math.min(1, wc.t / 0.20);
      const pOut = Math.min(1, Math.max(0, (wc.maxT - wc.t) / 0.28));
      // Elastic pop-in scale: 0.72 -> 1.07 -> 1.0
      const sc = pIn < 1
        ? 0.72 + 0.28 * (1 - Math.pow(1 - pIn, 3)) + Math.sin(pIn * Math.PI) * 0.09
        : 1;
      const alpha = Math.min(1, wc.t / 0.10) * pOut;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(360, 810);
      ctx.scale(sc, sc);
      ctx.font = '900 16px -apple-system, sans-serif';
      const tw = ctx.measureText(wc.text).width;
      const rw = Math.min(430, Math.max(216, Math.ceil(tw + 48)));
      const rh = 30;
      const rx = -rw / 2, ry = -rh / 2;
      // Deep royal plum gradient badge with metallic border
      const bg = ctx.createLinearGradient(rx, ry, rx, ry + rh);
      bg.addColorStop(0, 'rgba(42, 24, 62, 0.96)');
      bg.addColorStop(1, 'rgba(20, 12, 34, 0.98)');
      ctx.fillStyle = bg;
      roundRect(ctx, rx, ry, rw, rh, 15, true, false);
      // Animated golden sheen sweep across badge during first 0.55s
      if (wc.t < 0.62) {
        ctx.save();
        roundRect(ctx, rx, ry, rw, rh, 15, false, false);
        ctx.clip();
        const sx = rx - 40 + (wc.t / 0.62) * (rw + 80);
        const sg = ctx.createLinearGradient(sx - 28, ry, sx + 28, ry + rh);
        sg.addColorStop(0, 'rgba(255, 250, 210, 0)');
        sg.addColorStop(0.5, 'rgba(255, 248, 200, 0.38)');
        sg.addColorStop(1, 'rgba(255, 250, 210, 0)');
        ctx.fillStyle = sg;
        ctx.fillRect(rx, ry, rw, rh);
        ctx.restore();
      }
      ctx.strokeStyle = wc.border || '#ffd966';
      ctx.lineWidth = 2.0;
      roundRect(ctx, rx, ry, rw, rh, 15, false, true);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = 'rgba(12, 6, 20, 0.96)';
      ctx.lineWidth = 3.4;
      ctx.strokeText(wc.text, 0, 0.5);
      ctx.fillStyle = wc.color || '#fff3c4';
      ctx.fillText(wc.text, 0, 0.5);
      ctx.restore();
    }

    // High-Legibility Build Momentum & Core Milestone Pill (0 extra buttons — displays Streak, Resonance, Next Core & Endless Mutator!)
    if (S.phase === 'prep') {
      const nextCW = S.nextCoreWave || 1;
      const wavesToCore = Math.max(0, nextCW - (S.wave - 1));
      const prog = nextCW <= 1 ? 0.85 : Math.max(0.12, Math.min(1, 1 - (wavesToCore - 1) / 3));
      const leadId = getPrimarySetId();
      const leadMeta = leadId ? getSetMeta(leadId) : null;
      const leadRes = leadId ? getSetResonance(leadId) : 0;
      const leadCap = leadId ? getResonanceCap(leadId) : 0;
      const parts = [];
      if ((S.winStreak || 0) > 0) {
        const synCur = getActiveSynergies();
        const has4 = Object.values(synCur.setLevels || {}).some((lv) => lv >= 4);
        const sMult = has4 ? `×${(1 + S.winStreak * 0.12).toFixed(2)}` : '';
        parts.push(`🔥${S.winStreak}连胜${sMult}`);
      }
      if (leadMeta && leadCap > 0) {
        parts.push(`${leadMeta.emoji}${leadMeta.short}共鸣 ${leadRes}/${leadCap}`);
      }
      if (S.activeMutators && S.activeMutators.length > 0) {
        parts.push(S.activeMutators.map((m) => `${m.icon}${m.name}`).join(' '));
      } else {
        parts.push(wavesToCore <= 1 ? '★本波胜后核心觉醒' : `下核:第${nextCW}波后`);
      }
      if (S.bannedSymbols && S.bannedSymbols.length > 0) {
        parts.push(`禁:${S.bannedSymbols.map((id) => D.SYMBOLS[id]?.name || '').join('/')}`);
      }
      const label = parts.join(' · ');
      const isHot = wavesToCore <= 1 || (S.winStreak || 0) >= 3;
      ctx.save();
      ctx.font = '900 14px -apple-system, sans-serif';
      const tw = ctx.measureText(label).width;
      const pillW = Math.min(540, Math.max(220, Math.ceil(tw + 38)));
      const pillH = 28;
      const pillX = snapPx(360 - pillW / 2);
      const pillY = 1146;
      ctx.fillStyle = 'rgba(20, 13, 32, 0.96)';
      ctx.strokeStyle = isHot ? '#ffe270' : '#d8b068';
      ctx.lineWidth = isHot ? 2.2 : 1.7;
      roundRect(ctx, pillX, pillY, pillW, pillH, 14, true, false);
      if (prog > 0) {
        ctx.save();
        roundRect(ctx, pillX + 1.5, pillY + 1.5, pillW - 3, pillH - 3, 12.5, false, false);
        ctx.clip();
        const pg = ctx.createLinearGradient(pillX, pillY, pillX + pillW * prog, pillY);
        pg.addColorStop(0, isHot ? 'rgba(255, 186, 62, 0.34)' : 'rgba(196, 148, 66, 0.24)');
        pg.addColorStop(1, isHot ? 'rgba(255, 232, 128, 0.48)' : 'rgba(235, 186, 92, 0.34)');
        ctx.fillStyle = pg;
        ctx.fillRect(pillX, pillY, pillW * prog, pillH);
        ctx.restore();
      }
      roundRect(ctx, pillX, pillY, pillW, pillH, 14, false, true);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = 'rgba(12, 7, 20, 0.96)';
      ctx.lineWidth = 3.2;
      ctx.strokeText(label, 360, pillY + pillH / 2 + 0.5);
      ctx.fillStyle = isHot ? '#ffe882' : '#fff5d8';
      ctx.fillText(label, 360, pillY + pillH / 2 + 0.5);
      ctx.restore();
    }

    // Active Jester Transform Targeting Reticle + Translucent Jester Preview on selected reel cell!
    if (S.phase === 'prep' && S.jesterMode) {
      const pc = cellCenter(S.jesterTargetCell);
      const pulse = 1 + 0.05 * Math.sin(now * 0.012);
      const bw = 112 * pulse;
      const bh = 96 * pulse;
      ctx.save();
      ctx.fillStyle = 'rgba(142, 46, 204, 0.28)';
      ctx.strokeStyle = '#ffe278';
      ctx.lineWidth = 3.2;
      roundRect(ctx, snapPx(pc.x - bw / 2), snapPx(pc.y - bh / 2), bw, bh, 14, true, true);
      if (IMG.icon_jester) {
        ctx.globalAlpha = 0.88;
        ctx.drawImage(IMG.icon_jester, snapPx(pc.x - 32), snapPx(pc.y - 32), 64, 64);
      }
      ctx.restore();
    }

    // Nudge Buttons Highlight OR Jester Confirm Button & Battle Button Label (Prep Phase)
    if (S.phase === 'prep') {
      if (S.jesterMode) {
        const bc = HIT.jesterConfirm;
        if (IMG.ui_absorb_btn_purple) {
          ctx.drawImage(IMG.ui_absorb_btn_purple, bc.x, bc.y, bc.w, bc.h);
        }
        if (IMG.icon_jester) {
          ctx.drawImage(IMG.icon_jester, bc.x + 42, bc.y + 15, 48, 48);
        }
        ctx.font = '900 21px -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(32, 10, 48, 0.94)';
        ctx.strokeText('确认点化为小丑百搭', bc.x + 234, bc.y + 39);
        ctx.fillStyle = '#fff3be';
        ctx.fillText('确认点化为小丑百搭', bc.x + 234, bc.y + 39);
      } else {
        for (let c = 0; c < 3; c++) {
          const r = HIT.nudge[c];
          const canNudge = S.freeNudges > 0 && !S.spinning;
          const gain = (S.nudgeGainByCol && S.nudgeGainByCol[c]) || 0;
          const isWinCol = canNudge && gain > 0;
          const isRec = canNudge && S.recommendedNudgeCol === c;
          if ((isRec || isWinCol) && IMG.ui_nudge_glow) {
            ctx.save();
            if (!isRec) ctx.globalAlpha = 0.62;
            ctx.drawImage(IMG.ui_nudge_glow, r.x - 4, r.y - 2, r.w + 8, r.h + 4);
            ctx.restore();
            // Exact WYSIWYG payoff badge (Idea 1 & 3: shows +1线 / 🔥+2线 / ★金推 instead of opaque "推荐")
            const bob = isRec ? Math.sin(now * 0.008) * 2.2 : 0;
            const tx = r.x + r.w / 2;
            const ty = r.y + 5 + bob;
            const isGold = !!S.goldenReady;
            const bTxt = isGold
              ? (gain >= 2 ? `★金推+${gain}` : '★金推')
              : (gain >= 2 ? `🔥+${gain}线` : '+1线');
            ctx.save();
            ctx.font = '900 12px -apple-system, sans-serif';
            const bw = Math.max(48, Math.ceil(ctx.measureText(bTxt).width) + 14);
            ctx.fillStyle = isGold ? '#f5b828' : (gain >= 2 ? '#e87624' : '#e5a424');
            ctx.strokeStyle = isGold ? '#fffbe0' : '#fff3be';
            ctx.lineWidth = isGold ? 2.0 : 1.6;
            roundRect(ctx, tx - bw / 2, ty - 10.5, bw, 21, 10, true, true);
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#241302';
            ctx.fillText(bTxt, tx, ty + 0.5);
            ctx.restore();
          }
          if (UI.nudgePressT[c] > 0) {
            const np = UI.nudgePressT[c] / 0.20;
            ctx.save();
            ctx.globalAlpha = 0.65 * np;
            if (IMG.ui_nudge_glow) {
              ctx.drawImage(IMG.ui_nudge_glow, r.x - 2, r.y + 1, r.w + 4, r.h + 2);
            }
            ctx.restore();
          }
        }
      }
      // Subtle breathing emerald border glow on Battle button when ready to fight; red-locked tint when over cap
      const overCapNow = isOverCap();
      if (overCapNow) {
        ctx.save();
        ctx.fillStyle = 'rgba(92, 16, 22, 0.72)';
        ctx.strokeStyle = 'rgba(255, 114, 114, 0.88)';
        ctx.lineWidth = 2.6;
        roundRect(ctx, HIT.battleBtn.x + 2, HIT.battleBtn.y + 3, HIT.battleBtn.w - 4, HIT.battleBtn.h - 6, 12, true, true);
        ctx.restore();
      } else if (!S.spinning) {
        const bp = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(now * 0.0045));
        ctx.save();
        ctx.strokeStyle = `rgba(126, 255, 162, ${0.42 * bp})`;
        ctx.lineWidth = 3;
        roundRect(ctx, HIT.battleBtn.x + 2, HIT.battleBtn.y + 3, HIT.battleBtn.w - 4, HIT.battleBtn.h - 6, 12, false, true);
        ctx.restore();
      }
      // Crisp "开战" / "先吞噬" label on native emerald green crossed-swords button
      ctx.font = overCapNow ? '900 16px -apple-system, sans-serif' : '900 18px -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = overCapNow ? 'rgba(64, 8, 12, 0.95)' : 'rgba(18, 46, 24, 0.92)';
      ctx.strokeText(overCapNow ? '先吞噬' : '开战', HIT.battleBtn.x + HIT.battleBtn.w / 2, HIT.battleBtn.y + 60);
      ctx.fillStyle = overCapNow ? '#ffd4d4' : '#f6ffe8';
      ctx.fillText(overCapNow ? '先吞噬' : '开战', HIT.battleBtn.x + HIT.battleBtn.w / 2, HIT.battleBtn.y + 60);
    }

    // Live 3D-Foreshortened Animated Lever (drawn inside deck recoil transform, before Combat Chain Lock!)
    drawSlotLever(now);

    // Crisp mechanical landing, win-burst diamond glints & lever detent sparkle motes
    if (UI.reelSparks.length > 0) {
      ctx.save();
      for (const sp of UI.reelSparks) {
        const a = Math.max(0, 1 - sp.t / sp.maxT);
        ctx.globalAlpha = a;
        if (sp.star) {
          drawFourPointStar(ctx, sp.x, sp.y, sp.r * (0.45 + 0.65 * a), sp.rot || 0, sp.color);
        } else {
          ctx.fillStyle = sp.color;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, sp.r * (0.4 + 0.6 * a), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
    ctx.restore(); // End Slot Machine Deck Micro-Recoil Transform

    // Summon Energy Comets arcing smoothly from the 3 matched reel cells up to the spawned hero!
    if (UI.summonArcs && UI.summonArcs.length > 0) {
      ctx.save();
      ctx.lineCap = 'round';
      for (const arc of UI.summonArcs) {
        if (arc.delay > 0) continue;
        const u = Math.max(0, Math.min(1, arc.t / arc.maxT));
        const ease = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
        const evalPt = (t) => {
          const m = 1 - t;
          return {
            x: m * m * arc.x0 + 2 * m * t * arc.cx + t * t * arc.x1,
            y: m * m * arc.y0 + 2 * m * t * arc.cy + t * t * arc.y1,
          };
        };
        const head = evalPt(ease);
        const tailSpan = 0.24;
        const steps = 5;
        for (let s = 0; s < steps; s++) {
          const t0 = Math.max(0, ease - tailSpan * ((s + 1) / steps));
          const t1 = Math.max(0, ease - tailSpan * (s / steps));
          if (t1 <= t0) continue;
          const a0 = evalPt(t0);
          const a1 = evalPt(t1);
          const wFrac = 1 - s / steps;
          ctx.strokeStyle = hexToRgba(arc.color, 0.72 * wFrac);
          ctx.lineWidth = 7.5 * wFrac;
          ctx.beginPath();
          ctx.moveTo(a0.x, a0.y);
          ctx.lineTo(a1.x, a1.y);
          ctx.stroke();
        }
        ctx.fillStyle = hexToRgba(arc.color, 0.55);
        ctx.beginPath();
        ctx.arc(head.x, head.y, 9, 0, Math.PI * 2);
        ctx.fill();
        drawFourPointStar(ctx, head.x, head.y, 11, u * 6, '#fffce8');
      }
      ctx.restore();
    }

    // Phase 3 Floating Cutscene Banners (Prism Summon Banner & Boss Warning + Live Boss HP Bar)
    if (S.prismShowcaseTimer > 0 && IMG.ui_prism_banner) {
      const a = Math.min(1, S.prismShowcaseTimer / 0.45);
      const pScale = UI.prismIntroT > 0 ? (1 + (UI.prismIntroT / 0.36) * 0.22) : 1;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(360, 248);
      ctx.scale(pScale, pScale);
      ctx.translate(-360, -248);
      ctx.drawImage(IMG.ui_prism_banner, 82, 182, 556, 132);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 26px -apple-system, sans-serif';
      ctx.fillStyle = '#fff2be';
      ctx.fillText('棱镜降临 · 圣光大领主', 360, 232);
      ctx.font = '800 15.5px -apple-system, sans-serif';
      ctx.fillStyle = '#e8dcf5';
      ctx.fillText('自然出率: 0.02% · 5 印记槽解锁', 360, 286);
      ctx.restore();
    }

    const activeBoss = S.enemies.find((e) => e.alive && e.isBoss);
    if (S.bossWarningTimer > 0 && IMG.ui_boss_banner) {
      const a = Math.min(1, S.bossWarningTimer / 0.45);
      const bScale = UI.bossIntroT > 0 ? (1 + (UI.bossIntroT / 0.38) * 0.24) : 1;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(360, 248);
      ctx.scale(bScale, bScale);
      ctx.translate(-360, -248);
      ctx.drawImage(IMG.ui_boss_banner, 68, 178, 584, 140);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const isTrueBoss = S.bossWarningWave % 10 === 0;
      ctx.font = '900 26px -apple-system, sans-serif';
      ctx.fillStyle = '#ffd4c2';
      ctx.fillText(isTrueBoss ? `BOSS 降临 · 第 ${S.bossWarningWave} 波` : `审判波 · 第 ${S.bossWarningWave} 波`, 378, 228);
      ctx.font = '800 15.5px -apple-system, sans-serif';
      ctx.fillStyle = '#f2e0d6';
      ctx.fillText(isTrueBoss ? `${S.stageBossName || '兽人大萨满'} · 战败将直接结束本局!` : '精英狂潮来袭 · 守住防线否则直接战败!', 360, 286);
      ctx.restore();
    }
    if (activeBoss) {
      const bx = 186, by = S.bossWarningTimer > 0 ? 326 : 186, bw = 348, bh = 28;
      const pct = Math.max(0, Math.min(1, activeBoss.hp / activeBoss.maxHp));
      ctx.save();
      ctx.fillStyle = '#26141a';
      ctx.strokeStyle = '#c89b54';
      ctx.lineWidth = 2.5;
      roundRect(ctx, bx, by, bw, bh, 14, true, true);
      if (pct > 0) {
        const bg = ctx.createLinearGradient(bx, by, bx + bw, by);
        bg.addColorStop(0, '#a81c24');
        bg.addColorStop(1, '#f24b4b');
        ctx.fillStyle = bg;
        roundRect(ctx, bx + 2, by + 2, Math.max(12, (bw - 4) * pct), bh - 4, 12, true, false);
      }
      if (IMG.icon_boss_skull) ctx.drawImage(IMG.icon_boss_skull, bx - 16, by - 8, 44, 44);
      ctx.font = '900 14px -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fff5e4';
      ctx.fillText(`HP ${Math.ceil(activeBoss.hp).toLocaleString()} / ${activeBoss.maxHp.toLocaleString()}`, bx + bw / 2 + 6, by + bh / 2);
      ctx.restore();
    }

    // Combat Phase: Dim & Lock Slot Console with Forged-Iron Chain Lock PNG!
    if (S.phase === 'combat') {
      const dropP = UI.chainDropT > 0 ? (UI.chainDropT / 0.28) : 0;
      ctx.fillStyle = `rgba(18, 12, 26, ${0.72 * (1 - dropP * 0.5)})`;
      ctx.fillRect(0, 796, LW, LH - 796);
      ctx.save();
      const cScale = 1 + dropP * 0.16;
      const cY = -dropP * 18;
      ctx.translate(360, 992 + cY);
      ctx.scale(cScale, cScale);
      ctx.translate(-360, -992);
      if (IMG.ui_chain_lock) {
        ctx.drawImage(IMG.ui_chain_lock, 106, 954, 508, 76);
      }
      ctx.font = '800 20px -apple-system, sans-serif';
      ctx.fillStyle = '#f5e2b8';
      ctx.textAlign = 'center';
      ctx.fillText(wCfg.isBoss ? 'BOSS 战 · 轮盘已锁定' : '战斗中 · 轮盘已锁定', 382, 993);
      ctx.restore();
    }

    // Deck Foreground Layer: Blast Mode Explosions & Slot Callouts (NEVER occluded by ui_chassis!)
    for (const v of S.vfx) {
      if (v.y <= CHASSIS_Y + 10) continue;
      const t = Math.max(0, Math.min(1, v.life / v.maxLife));
      const p = 1 - t;
      ctx.save();
      ctx.globalAlpha = t;
      const maxR = 64;
      ctx.fillStyle = 'rgba(255, 86, 36, 0.38)';
      ctx.beginPath(); ctx.arc(v.x, v.y, maxR * (0.35 + p * 0.65), 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff8c38';
      ctx.beginPath(); ctx.arc(v.x, v.y, maxR * 0.56 * t, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(v.x, v.y, maxR * 0.28 * t, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ff5830';
      ctx.lineWidth = 4.5 * t;
      ctx.beginPath(); ctx.arc(v.x, v.y, maxR * (0.2 + p * 0.92), 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#fff0a8';
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI * 2) / 8 + 0.25;
        const rr = maxR * (0.25 + p * 0.95);
        ctx.beginPath(); ctx.arc(v.x + Math.cos(a) * rr, v.y + Math.sin(a) * rr, 3.8 * t + 1, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    for (const f of S.floats) {
      if (f.y <= CHASSIS_Y + 10) continue;
      const elapsed = f.maxLife - f.life;
      const fadeStart = f.maxLife * 0.36;
      const alpha = (f.life < fadeStart ? Math.max(0, f.life / fadeStart) : 1) * 0.96;
      const scale = elapsed < 0.08 ? (0.76 + (elapsed / 0.08) * 0.36) : 1;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(snapPx(f.x), snapPx(f.y));
      ctx.scale(scale, scale);
      ctx.font = `900 ${f.size + 1}px -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = '#181020';
      ctx.lineWidth = 3.8;
      ctx.strokeText(f.text, 0, 0);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, 0, 0);
      ctx.restore();
    }

    // Crisp tactile tap ripples on Canvas interactions
    for (const rp of UI.tapRipples) {
      const p = rp.t / rp.maxT;
      ctx.save();
      ctx.globalAlpha = (1 - p) * 0.72;
      ctx.strokeStyle = rp.color;
      ctx.lineWidth = 2.6 * (1 - p * 0.5);
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, 10 + p * 34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (doShake) ctx.restore();
  }

  function getDrumCellPos(c, rowCoord) {
    const cyFlat = REEL_BOX.y + (rowCoord + 0.5) * REEL_ROW_H;
    const ny0 = Math.max(-1.25, Math.min(1.25, (cyFlat - DRUM_CENTER_Y) / DRUM_HALF_H));
    const cy = DRUM_CENTER_Y + (cyFlat - DRUM_CENTER_Y) * (1 - DRUM_Y_BEND * ny0 * ny0);
    const ny = Math.max(-1.25, Math.min(1.25, (cy - DRUM_CENTER_Y) / DRUM_HALF_H));
    const persp = 1 - DRUM_CURVE_KP * ny * ny;
    const cx = DRUM_CENTER_X + (REEL_COL_X[c] - DRUM_CENTER_X) * persp;
    return { x: cx, y: cy, ny, persp };
  }

  function getReelIconBaseSize(im) {
    const nw = im.naturalWidth || im.width || 1;
    const nh = im.naturalHeight || im.height || 1;
    const ratio = nw / nh;
    let dh = 78 / Math.sqrt(ratio);
    let dw = dh * ratio;
    if (dw > 86) { const s = 86 / dw; dw *= s; dh *= s; }
    if (dh > 80) { const s = 80 / dh; dw *= s; dh *= s; }
    return { bw: dw, bh: dh };
  }

  function hexToRgba(hex, alpha) {
    if (!hex || hex[0] !== '#' || (hex.length !== 7 && hex.length !== 4)) {
      return `rgba(255, 217, 102, ${alpha})`;
    }
    let r, g, b;
    if (hex.length === 7) {
      r = parseInt(hex.slice(1, 3), 16);
      g = parseInt(hex.slice(3, 5), 16);
      b = parseInt(hex.slice(5, 7), 16);
    } else {
      r = parseInt(hex[1] + hex[1], 16);
      g = parseInt(hex[2] + hex[2], 16);
      b = parseInt(hex[3] + hex[3], 16);
    }
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function drawFourPointStar(c, x, y, r, rot = 0, fill = '#fff6c4') {
    const inner = r * 0.27;
    c.save();
    c.translate(x, y);
    if (rot) c.rotate(rot);
    c.fillStyle = fill;
    c.beginPath();
    c.moveTo(0, -r); c.lineTo(inner, -inner);
    c.lineTo(r, 0); c.lineTo(inner, inner);
    c.lineTo(0, r); c.lineTo(-inner, inner);
    c.lineTo(-r, 0); c.lineTo(-inner, -inner);
    c.closePath();
    c.fill();
    c.restore();
  }

  function cellCenter(idx) {
    const r = Math.floor(idx / 3);
    const c = idx % 3;
    const pos = getDrumCellPos(c, r);
    return { x: pos.x, y: pos.y };
  }

  function roundRect(c, x, y, w, h, r, fill, stroke) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
    if (fill) c.fill();
    if (stroke) c.stroke();
  }

  // ===== Main 60fps Loop =====
  let lastTs = performance.now();
  function tick(ts) {
    const rawDt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    const dt = rawDt * S.speed;

    if (assetsReady) {
      // Skip 60fps Canvas render & physics while fullscreen Title / Campaign / Talent / Codex DOM covers 100% of viewport
      if (screenLayer && !screenLayer.classList.contains('hidden')) {
        requestAnimationFrame(tick);
        return;
      }
      if (S.bannerTimer > 0) {
        S.bannerTimer -= rawDt;
        if (S.bannerTimer <= 0.26 && S.bannerTimer > 0) {
          bannerToast.classList.add('is-leaving');
        }
        if (S.bannerTimer <= 0) {
          bannerToast.classList.add('hidden');
          bannerToast.classList.remove('is-leaving');
        }
      }
      if (S.winFlashTimer > 0) S.winFlashTimer -= rawDt;
      if (S.prismShowcaseTimer > 0) S.prismShowcaseTimer -= rawDt;
      if (S.bossWarningTimer > 0) S.bossWarningTimer -= rawDt;
      // Update Canvas UI Motion timers & smooth HUD resource counters
      const lerpFactor = Math.min(1, rawDt * 12);
      UI.dispGold += (S.gold - UI.dispGold) * lerpFactor;
      if (Math.abs(S.gold - UI.dispGold) < 0.6) UI.dispGold = S.gold;
      UI.dispEssence += (S.essence - UI.dispEssence) * lerpFactor;
      if (Math.abs(S.essence - UI.dispEssence) < 0.2) UI.dispEssence = S.essence;
      UI.dispDps += (S.waveDps - UI.dispDps) * lerpFactor;
      if (Math.abs(S.waveDps - UI.dispDps) < 1) UI.dispDps = S.waveDps;
      if (S.gold !== UI.lastGold) { UI.popGold = 0.28; UI.lastGold = S.gold; }
      if (S.lives !== UI.lastLives) { UI.popLives = 0.32; UI.lastLives = S.lives; }
      if (S.essence !== UI.lastEssence) { UI.popEssence = 0.28; UI.lastEssence = S.essence; }
      if (S.allies.length !== UI.lastCap) { UI.popCap = 0.28; UI.lastCap = S.allies.length; }
      if (S.phase !== UI.lastPhase) {
        if (S.phase === 'combat') {
          UI.chainDropT = 0.28;
          if (UI.lever.mode === 'dragging') {
            UI.lever.mode = 'springBack';
            UI.lever.vel = -2.0;
          }
        }
        UI.lastPhase = S.phase;
      }
      if (UI.popGold > 0) UI.popGold = Math.max(0, UI.popGold - rawDt);
      if (UI.popLives > 0) UI.popLives = Math.max(0, UI.popLives - rawDt);
      if (UI.popEssence > 0) UI.popEssence = Math.max(0, UI.popEssence - rawDt);
      if (UI.popCap > 0) UI.popCap = Math.max(0, UI.popCap - rawDt);
      if (UI.shakeT > 0) UI.shakeT = Math.max(0, UI.shakeT - rawDt);
      if (UI.bossIntroT > 0) UI.bossIntroT = Math.max(0, UI.bossIntroT - rawDt);
      if (UI.prismIntroT > 0) UI.prismIntroT = Math.max(0, UI.prismIntroT - rawDt);
      if (UI.chainDropT > 0) UI.chainDropT = Math.max(0, UI.chainDropT - rawDt);
      if (UI.breachFlashT > 0) UI.breachFlashT = Math.max(0, UI.breachFlashT - rawDt);
      for (let c = 0; c < 3; c++) {
        if (UI.reelBounce[c] > 0) UI.reelBounce[c] = Math.max(0, UI.reelBounce[c] - rawDt);
      }
      for (let i = UI.tapRipples.length - 1; i >= 0; i--) {
        UI.tapRipples[i].t += rawDt;
        if (UI.tapRipples[i].t >= UI.tapRipples[i].maxT) UI.tapRipples.splice(i, 1);
      }
      updateLeverAndReels(rawDt);
      updateCombatCamera(rawDt);
      if (S.cheerTimer > 0) S.cheerTimer = Math.max(0, S.cheerTimer - rawDt);
      if (S.phase === 'prep') {
        for (const u of S.allies) {
          if ((u.recallDelay || 0) > 0) {
            u.recallDelay = Math.max(0, u.recallDelay - rawDt);
            if (u.recallDelay === 0) {
              u.spawnPopT = 0.36;
              addVfx('summon', u.x, u.y, u.x, u.y, '#ffe278', 0.48);
              addVfx('heal_pillar', u.x, u.y - 10, u.x, u.y - 56, '#86f0a0', 0.55);
            }
          }
          if ((u.spawnPopT || 0) > 0) u.spawnPopT = Math.max(0, u.spawnPopT - rawDt);
          if ((u.squashT || 0) > 0) u.squashT = Math.max(0, u.squashT - rawDt);
          u.anim = 'idle';
          u.flipX = false;
          u.inRange = false;
          u.animT += rawDt * 9;
        }
      } else if (S.phase === 'combat') {
        if (UI.hitstopT > 0) {
          UI.hitstopT = Math.max(0, UI.hitstopT - rawDt);
        } else {
          updateCombat(dt);
        }
      }
      // Update Corpses (8-frame or 16-frame death animation -> hold -> fade out)
      for (let i = S.corpses.length - 1; i >= 0; i--) {
        const c = S.corpses[i];
        const sheet = IMG[`${c.sprite}_death`];
        const cols = sheet ? Math.max(1, Math.round(sheet.naturalWidth / 256)) : 16;
        const deathFps = cols <= 10 ? 12 : 20;
        if (c.animT < cols - 1) {
          c.animT = Math.min(cols - 1, c.animT + rawDt * deathFps);
        } else {
          c.holdT += rawDt;
          if (c.holdT > 0.85) {
            c.fade -= rawDt * 1.4;
            if (c.fade <= 0) S.corpses.splice(i, 1);
          }
        }
      }
      // Update VFX & Floats
      for (let i = S.vfx.length - 1; i >= 0; i--) {
        S.vfx[i].life -= rawDt;
        if (S.vfx[i].life <= 0) S.vfx.splice(i, 1);
      }
      for (let i = S.floats.length - 1; i >= 0; i--) {
        const f = S.floats[i];
        f.x += (f.vx || 0) * rawDt;
        f.y += f.vy * rawDt;
        const drag = Math.pow(f.drag || 0.92, rawDt * 60);
        f.vx = (f.vx || 0) * drag;
        f.vy *= drag;
        f.life -= rawDt;
        if (f.life <= 0) S.floats.splice(i, 1);
      }
      render();
    } else {
      ctx.fillStyle = '#1d1624';
      ctx.fillRect(0, 0, LW, LH);
      ctx.fillStyle = '#f5e2b8';
      ctx.font = 'bold 24px -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`正在加载转运军团... ${Math.round((loadedCount / totalAssets) * 100)}%`, LW / 2, LH / 2);
    }
    requestAnimationFrame(tick);
  }

  function startCampaignRun(stageId, diffId) {
    S._recordedRun = false;
    resetGame(stageId, diffId);
  }

  // Expose debug hook for automated QA & Meta bridge
  window.__KR_SLOT__ = { S, getCamX: () => UI.camX, startCampaignRun, spawnAlly, rollUnitGrade, getWaveMaxGrade, clampGradeToWave, getPromotionEvolution, applyUnitEvolution, recomputeAllAllies, hasJesterUnlocked, pickWeightedSymbol, triggerSpin, finishSpin, resolveGridWins, executeCascadeDrop, triggerNudge, executeJesterTransform, triggerPrismShowcase, triggerBossWarning, startWaveCombat, updateCombat, getActiveSynergies, previewSetDelta, getUnitSets, getSetResonance, getResonanceCap, getSetPowerMult, addSetResonance, applyComebackOption, openComebackModal, findFusionOption, performFusion, performAbsorb, openSynergyModal, openScoutModal, openUnitModal, openShopModal, openEvolutionStoneModal, executeMythicScroll, openQuestModal, openDpsModal, openCoreModal, openBanSymbolModal, openFateEventModal, openPromotionModal, openAwakening3Modal, openSummaryModal };

  loadAllAssets(() => {
    resetGame();
    if (window.KR_META) window.KR_META.showScreen('title');
  });
  requestAnimationFrame(tick);
})();
