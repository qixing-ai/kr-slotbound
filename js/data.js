/* Game Data Tables: Classes, Grades, Imprints, Cores, Shop Items, Quests, Stage 1 Waves */
window.GameData = (() => {
  // 8 Paylines on 3x3 grid (row * 3 + col)
  const PAYLINES = [
    { id: 'H0', cells: [0, 1, 2] },
    { id: 'H1', cells: [3, 4, 5] },
    { id: 'H2', cells: [6, 7, 8] },
    { id: 'V0', cells: [0, 3, 6] },
    { id: 'V1', cells: [1, 4, 7] },
    { id: 'V2', cells: [2, 5, 8] },
    { id: 'D0', cells: [0, 4, 8] },
    { id: 'D1', cells: [2, 4, 6] },
  ];

  // Rarity grades: paced 10-wave -> 30-wave curve (W4-5 first 2★ Elite evolution, W8-10 3★ Legend/Prism ascension!)
  const GRADES = {
    normal:    { key: 'normal',    name: '普通', color: '#cfc8dc', slots: 1, promote2: 4,  promote3: 11, convertLv: 1, statMult: 1.00 },
    advanced:  { key: 'advanced',  name: '进阶', color: '#6ee084', slots: 2, promote2: 5,  promote3: 12, convertLv: 2, statMult: 1.12 },
    rare:      { key: 'rare',      name: '稀有', color: '#58b4ff', slots: 3, promote2: 7,  promote3: 15, convertLv: 2, statMult: 1.24 },
    legendary: { key: 'legendary', name: '传说', color: '#c482ff', slots: 4, promote2: 9,  promote3: 17, convertLv: 3, statMult: 1.38 },
    prism:     { key: 'prism',     name: '棱镜', color: '#ffe278', slots: 5, promote2: 11, promote3: 20, convertLv: 5, statMult: 1.56 },
  };

  // 7 Slot Symbols (6 classes + Jester wild)
  const SYMBOLS = {
    paladin:  { id: 'paladin',  name: '圣盾', icon: 'icon_shield',     weight: 22 },
    ranger:   { id: 'ranger',   name: '游侠', icon: 'icon_bow',        weight: 22 },
    spearman: { id: 'spearman', name: '枪兵', icon: 'icon_spear',      weight: 20 },
    wizard:   { id: 'wizard',   name: '法师', icon: 'icon_wizard_hat', weight: 18 },
    knight:   { id: 'knight',   name: '骑士', icon: 'icon_horse',      weight: 16 },
    assassin: { id: 'assassin', name: '刺客', icon: 'icon_daggers',    weight: 16 },
    jester:   { id: 'jester',   name: '小丑', icon: 'icon_jester',     weight: 0, wild: true },
  };

  // Ally Unit Archetypes (mapped to animated sprite sheets)
  const ALLY_CLASSES = {
    paladin: {
      id: 'paladin', name: '圣殿骑士', sprite: 'ally_paladin', role: 'melee', dmgType: 'phys',
      hp: 340, atk: 34, spd: 1.05, moveSpd: 76, range: 78, sfx: 'sword', meleeStyle: 'holy_sword', scale: 1.00,
      holyAegisPulse: true, preferZone: 'front', tacticalIcon: '🛡', tacticalTag: '前排护盾',
      imprint: { id: 'buildup', name: '蓄力', desc: '交替普攻增伤并破甲4s' },
      branches: [
        { id: 'aegis', name: '重盾卫士', tag: '坦克 · 减伤', hpMult: 1.45, atkMult: 1.10, bonusDesc: 'HP +45%，受击减伤 20%，圣光护盾更厚' },
        { id: 'judge', name: '圣光裁决', tag: '爆发 · 眩晕', hpMult: 1.15, atkMult: 1.42, bonusDesc: 'ATK +42%，攻击 20% 概率眩晕 0.8s' },
      ],
    },
    ranger: {
      id: 'ranger', name: '精灵游侠', sprite: 'ally_ranger', role: 'ranged', dmgType: 'phys',
      hp: 215, atk: 34, spd: 1.32, moveSpd: 64, range: 268, proj: 'arrow', sfx: 'arrow', scale: 0.98,
      preferZone: 'back', tacticalIcon: '🏹', tacticalTag: '远程输出',
      imprint: { id: 'volley', name: '多重射击', desc: '每3攻追加齐射(近战可用)' },
      branches: [
        { id: 'sniper', name: '神射猎手', tag: '狙后 · 暴击', hpMult: 1.15, atkMult: 1.38, bonusDesc: '射程 +48 · 暴击 +20% · 优先狙杀敌方治疗/远程' },
        { id: 'chain',  name: '雷鸣游侠', tag: '弹射 · 清杂', hpMult: 1.20, atkMult: 1.22, bonusDesc: '箭矢弹射 2 名附近敌人，高效清理前排怪潮' },
      ],
    },
    spearman: {
      id: 'spearman', name: '铁卫枪兵', sprite: 'ally_spearman', role: 'melee', dmgType: 'phys',
      hp: 290, atk: 38, spd: 1.08, moveSpd: 78, range: 94, sfx: 'spear', meleeStyle: 'thrust', scale: 1.00,
      preferZone: 'mid', tacticalIcon: '🔱', tacticalTag: '二排穿透',
      imprint: { id: 'pierce', name: '穿透', desc: '隔盾长枪穿透后排并破除护甲' },
      branches: [
        { id: 'halberd', name: '破甲长戟', tag: '穿透 · 破防', hpMult: 1.25, atkMult: 1.35, bonusDesc: '长枪射程更远，攻击额外穿透 2 名敌人' },
        { id: 'phalanx', name: '方阵统领', tag: '击退 · 稳线', hpMult: 1.40, atkMult: 1.18, bonusDesc: 'HP +40%，命中击退敌人稳固阵线' },
      ],
    },
    wizard: {
      id: 'wizard', name: '奥术法师', sprite: 'ally_wizard', role: 'ranged', dmgType: 'magic',
      hp: 175, atk: 42, spd: 0.95, moveSpd: 58, range: 255, proj: 'bolt', sfx: 'magic', scale: 1.00,
      preferZone: 'back', tacticalIcon: '✨', tacticalTag: '法伤破甲',
      imprint: { id: 'transfer', name: '传导', desc: '无视护甲连锁雷伤，冰缓触发超导' },
      branches: [
        { id: 'archmage', name: '奥术大法师', tag: '溅射 · 冰缓', hpMult: 1.12, atkMult: 1.45, bonusDesc: 'ATK +45%，法球附带冰缓减速' },
        { id: 'priest',   name: '高阶牧师',   tag: '圣光阵 · 治疗', hpMult: 1.28, atkMult: 1.15, bonusDesc: '每 2.8s 展开 265 范围圣光阵，双目标回血并附护盾' },
      ],
    },
    knight: {
      id: 'knight', name: '暴风骑士', sprite: 'ally_knight', role: 'melee', dmgType: 'phys',
      hp: 300, atk: 41, spd: 1.14, moveSpd: 108, range: 82, sfx: 'sword', meleeStyle: 'knight_slash', scale: 1.14,
      chargeBurst: 1.55, chargeKnockback: 26, preferZone: 'front', tacticalIcon: '🐎', tacticalTag: '冲锋破阵',
      imprint: { id: 'overdrive', name: '狂暴', desc: '开战首击冲锋击退眩晕，击杀后下击暴增' },
      branches: [
        { id: 'iron_cav',  name: '铁甲重骑', tag: '生存 · 复活', hpMult: 1.42, atkMult: 1.20, bonusDesc: 'HP +42%，每波复活 1 次(50%HP)' },
        { id: 'wrath_cav', name: '狂怒冲锋', tag: '收割 · 极速', hpMult: 1.18, atkMult: 1.44, bonusDesc: '击杀后 4 秒内攻速 +40%' },
      ],
    },
    assassin: {
      id: 'assassin', name: '暗夜刺客', sprite: 'ally_assassin', role: 'melee', dmgType: 'phys',
      hp: 250, atk: 38, spd: 1.48, moveSpd: 96, range: 74, sfx: 'dagger', meleeStyle: 'twin_dagger', scale: 0.96,
      shadowBlink: true, backlineHunter: true, canTurnBack: true, preferZone: 'mid', tacticalIcon: '🗡', tacticalTag: '影步切后',
      imprint: { id: 'relentless', name: '连击', desc: '影步优先切敌方后排远程，连续攻击叠攻速' },
      branches: [
        { id: 'exec',   name: '处决影刃', tag: '斩杀 · 切后', hpMult: 1.15, atkMult: 1.35, bonusDesc: '直接斩杀 15% 血量以下非 Boss 敌人' },
        { id: 'phantom', name: '幻影刀舞', tag: '闪避 · 极速', hpMult: 1.22, atkMult: 1.32, bonusDesc: '闪避 +25%，攻速 +20%' },
      ],
    },
    prism_paladin: {
      id: 'prism_paladin', name: '棱镜·圣光大领主', sprite: 'ally_prism_paladin', role: 'melee', dmgType: 'magic',
      baseFamily: 'paladin', isPrismClass: true,
      hp: 460, atk: 56, spd: 1.15, moveSpd: 88, range: 88, sfx: 'sword', meleeStyle: 'prism_wave',
      holyAegisPulse: true, preferZone: 'front', tacticalIcon: '👑', tacticalTag: '光环主坦',
      imprint: { id: 'majesty', name: '威严光环', desc: '全敌降攻降血' },
      branches: [
        { id: 'seraph', name: '炽天使领主', tag: '光环 · 震地', hpMult: 1.30, atkMult: 1.28, bonusDesc: '全屏光环削弱敌人并附带震地' },
        { id: 'solar',  name: '烈阳裁决者', tag: '圣剑 · 毁灭', hpMult: 1.20, atkMult: 1.38, bonusDesc: '圣剑横扫前方 3 名敌人' },
      ],
    },
    prism_ranger: {
      id: 'prism_ranger', name: '棱镜·星穹神射', sprite: 'ally_prism_ranger', role: 'ranged', dmgType: 'magic',
      baseFamily: 'ranger', isPrismClass: true, proj: 'star', linePierce: true, starRain: true,
      hp: 310, atk: 50, spd: 1.24, moveSpd: 72, range: 355, sfx: 'star_bow', scale: 0.98,
      preferZone: 'back', tacticalIcon: '🌟', tacticalTag: '全屏贯星',
      imprint: { id: 'volley', name: '多重射击', desc: '星箭全线穿透，每3击召唤天穹星雨' },
      branches: [
        { id: 'celestial_piercer', name: '天穹贯日', tag: '狙后 · 贯穿', hpMult: 1.18, atkMult: 1.36, bonusDesc: '暴击 +22%，优先狙杀后排并全线贯穿' },
        { id: 'meteor_rain',       name: '星海箭雨', tag: '星雨 · 清屏', hpMult: 1.22, atkMult: 1.28, bonusDesc: '每 2 击召唤大范围星陨箭雨造成 140% 魔伤' },
      ],
    },
    prism_spearman: {
      id: 'prism_spearman', name: '棱镜·永恒枪圣', sprite: 'ally_prism_spearman', role: 'melee', dmgType: 'phys',
      baseFamily: 'spearman', isPrismClass: true, cleaveCount: 3, cleaveShred: true, knockbackOnHit: 28,
      hp: 430, atk: 54, spd: 1.12, moveSpd: 84, range: 108, sfx: 'spear', meleeStyle: 'dragon_lance', scale: 1.00,
      preferZone: 'mid', tacticalIcon: '🔱', tacticalTag: '长枪枪圣',
      imprint: { id: 'pierce', name: '穿透', desc: '长枪横扫破甲击退，正面无可撼动' },
      branches: [
        { id: 'solar_phalanx',   name: '太阳神阵', tag: '护盾 · 击退', hpMult: 1.40, atkMult: 1.20, bonusDesc: 'HP +40%，每次攻击获 8% 护盾并强力击退' },
        { id: 'eternal_halberd', name: '永恒破军', tag: '破甲 · 贯穿', hpMult: 1.20, atkMult: 1.38, bonusDesc: '无视 100% 护甲并额外穿透 4 名后排' },
      ],
    },
    prism_wizard: {
      id: 'prism_wizard', name: '棱镜·时停大贤者', sprite: 'ally_prism_wizard', role: 'ranged', dmgType: 'magic',
      baseFamily: 'wizard', isPrismClass: true, proj: 'frost_bolt', chronoStorm: true,
      hp: 280, atk: 58, spd: 1.02, moveSpd: 64, range: 330, sfx: 'magic', scale: 0.98,
      preferZone: 'back', tacticalIcon: '⏳', tacticalTag: '时停风暴',
      imprint: { id: 'timeless', name: '时停领域', desc: '冰缓控场，每3击触发4目标奥术时停风暴' },
      branches: [
        { id: 'time_lord',    name: '时间领主', tag: '时停 · 增伤', hpMult: 1.24, atkMult: 1.30, bonusDesc: '每 3 击冻结周围敌军 1.6s，对受控敌军 +35% 伤害' },
        { id: 'astral_storm', name: '星界暴风', tag: '超导 · 群爆', hpMult: 1.18, atkMult: 1.38, bonusDesc: '奥术风暴扩至 6 目标并触发超导雷爆' },
      ],
    },
    prism_knight: {
      id: 'prism_knight', name: '棱镜·风暴龙骑士', sprite: 'ally_fusion_stormrider', role: 'ranged', dmgType: 'magic',
      baseFamily: 'knight', isPrismClass: true, proj: 'storm_lance', flying: true, backlineHunter: true, canTurnBack: true, airReduce: 0.35,
      warcryRadius: 220,
      hp: 465, atk: 58, spd: 1.24, moveSpd: 132, range: 255, sfx: 'spear', scale: 1.02,
      preferZone: 'mid', tacticalIcon: '🐉', tacticalTag: '超阶圣龙',
      imprint: { id: 'earthquake', name: '全屏震地', desc: '超高级圣龙制空投掷雷枪 + 220范围战吼(+16%攻) + 每4击全屏震地' },
      branches: [
        { id: 'thunder_lord',   name: '雷霆龙皇', tag: '闪电链 · 极速', hpMult: 1.24, atkMult: 1.36, bonusDesc: '每 2 击释放 3 目标高压闪电链，制霸全场' },
        { id: 'tempest_lancer', name: '苍穹龙神', tag: '复活 · 战吼',   hpMult: 1.36, atkMult: 1.26, bonusDesc: 'HP +36%，每波满怒复活 1 次并持续雷霆战吼' },
      ],
    },
    prism_assassin: {
      id: 'prism_assassin', name: '棱镜·暗影魔君', sprite: 'ally_prism_assassin', role: 'melee', dmgType: 'phys',
      baseFamily: 'assassin', isPrismClass: true, shadowBlink: true, backlineHunter: true, canTurnBack: true, shadowClone: true,
      hp: 345, atk: 56, spd: 1.46, moveSpd: 112, range: 84, sfx: 'dagger', meleeStyle: 'shadow_reap', scale: 0.96,
      preferZone: 'mid', tacticalIcon: '👥', tacticalTag: '分身切后',
      imprint: { id: 'execute', name: '低血斩杀', desc: '影步切后并召唤 2 名暗影分身协同收割' },
      branches: [
        { id: 'clone_overlord', name: '影潮魔主', tag: '三影分身 · 群切', hpMult: 1.24, atkMult: 1.28, bonusDesc: '暗影分身上限增至 3 名，分身继承 62% 攻击' },
        { id: 'abyss_blade',    name: '深渊瞬斩', tag: '斩杀 · 嗜血',     hpMult: 1.18, atkMult: 1.38, bonusDesc: '斩杀 22% 以下非Boss，击杀回血 15% 并加速' },
      ],
    },
    jester_chaos: {
      id: 'jester_chaos', name: '混沌戏法小丑', sprite: 'ally_jester_chaos', role: 'ranged', dmgType: 'magic',
      baseFamily: 'jester', isJesterUnit: true, proj: 'jester_bomb', chaosTrick: true,
      hp: 215, atk: 35, spd: 1.05, moveSpd: 82, range: 275, sfx: 'cannon', scale: 0.98,
      preferZone: 'mid', tacticalIcon: '🃏', tacticalTag: '混沌礼盒',
      imprint: { id: 'overdrive', name: '狂暴', desc: '每2击投掷💥爆裂群伤 / 🪙金币雨+5G / ❄️冰冻礼盒' },
      branches: [
        { id: 'golden_fool', name: '黄金大愚者', tag: '印钞 · 大爆裂', hpMult: 1.22, atkMult: 1.26, bonusDesc: '金币礼盒概率提至 45% (+8G)，爆裂范围 +30%' },
        { id: 'mad_bomber',  name: '疯狂戏法师', tag: '双弹 · 冰控',   hpMult: 1.18, atkMult: 1.34, bonusDesc: '每 3 击连扔 2 颗混沌炸弹，冰冻眩晕时长 +45%' },
      ],
    },
    fusion_spellblade: {
      id: 'fusion_spellblade', name: '圣焰大魔导师', sprite: 'ally_fusion_spellblade', role: 'ranged', dmgType: 'magic',
      isFusion: true, fusionAura: '#ff9642', proj: 'flame_wave',
      hp: 405, atk: 52, spd: 1.14, moveSpd: 82, range: 230, sfx: 'magic', scale: 0.96,
      preferZone: 'mid', tacticalIcon: '🔥', tacticalTag: '中远程法剑',
      imprint: { id: 'meteor', name: '陨石天降', desc: '中远程挥出圣焰剑气波，每4击召唤天降范围陨石' },
      branches: [
        { id: 'sun_sovereign', name: '炽日法皇', tag: '陨石 · 护盾', hpMult: 1.30, atkMult: 1.28, bonusDesc: '攻击获得伤害15%护盾，每3击降陨石' },
        { id: 'arcane_warden', name: '圣印剑圣', tag: '破魔 · 横扫', hpMult: 1.22, atkMult: 1.36, bonusDesc: '圣焰剑气横扫3名敌人并附加破甲' },
      ],
    },
    fusion_stormrider: {
      id: 'fusion_stormrider', name: '苍穹女武神', sprite: 'ally_prism_knight', role: 'ranged', dmgType: 'magic',
      isFusion: true, fusionAura: '#6ce4ff', proj: 'storm_lance', flying: true, backlineHunter: true, canTurnBack: true, airReduce: 0.35,
      valkyrieRevive: true, warcryRadius: 210,
      hp: 405, atk: 50, spd: 1.20, moveSpd: 128, range: 240, sfx: 'spear', scale: 1.04,
      preferZone: 'mid', tacticalIcon: '🦅', tacticalTag: '天马雷枪',
      imprint: { id: 'majesty', name: '威严光环', desc: '天马制空中远程雷枪(地面近战减伤35%) + 210战吼 + 每波复活' },
      branches: [
        { id: 'sky_valkyrie',  name: '苍穹英灵', tag: '战吼 · 复活震地', hpMult: 1.34, atkMult: 1.24, bonusDesc: '战吼增攻提至 +26%，复活释放全屏圣光震地' },
        { id: 'pegasus_lance', name: '天马圣枪', tag: '圣枪 · 闪电链',   hpMult: 1.22, atkMult: 1.36, bonusDesc: '每 3 击释放 4 目标圣枪闪电链并冰缓' },
      ],
    },
    fusion_reaper: {
      id: 'fusion_reaper', name: '星月影镰统领', sprite: 'ally_fusion_reaper', role: 'melee', dmgType: 'phys',
      isFusion: true, fusionAura: '#c972ff', shadowBlink: true, backlineHunter: true, canTurnBack: true,
      hp: 360, atk: 54, spd: 1.32, moveSpd: 102, range: 86, sfx: 'dagger', meleeStyle: 'shadow_reap', scale: 0.90,
      preferZone: 'mid', tacticalIcon: '🗡', tacticalTag: '影步收割',
      imprint: { id: 'timeless', name: '时停领域', desc: '开战影步切后排，每5击冻结周围敌军并减速Boss' },
      branches: [
        { id: 'void_reaper', name: '虚空收割者', tag: '斩杀 · 时停', hpMult: 1.20, atkMult: 1.36, bonusDesc: '直接斩杀20%血量以下非Boss敌军' },
        { id: 'phantom_marshal', name: '幽影统帅', tag: '闪避 · 穿透', hpMult: 1.24, atkMult: 1.30, bonusDesc: '闪避+26%，穿透后排并破甲' },
      ],
    },
    fusion_starbow: {
      id: 'fusion_starbow', name: '星界魔弓手', sprite: 'ally_fusion_starbow', role: 'ranged', dmgType: 'magic',
      isFusion: true, fusionAura: '#66d9ff', proj: 'star', multiShot: 3,
      hp: 305, atk: 38, spd: 1.16, moveSpd: 68, range: 325, sfx: 'star_bow', scale: 0.90,
      preferZone: 'back', tacticalIcon: '🌟', tacticalTag: '三箭星爆',
      imprint: { id: 'chain_arc', name: '闪电链', desc: '普攻分裂3支星陨魔箭并冰缓触发超导' },
      branches: [
        { id: 'astral_nova',   name: '星陨新星', tag: '范围星爆 · 齐射', hpMult: 1.18, atkMult: 1.32, bonusDesc: '每3击引发星陨爆炸，范围造成125%魔伤' },
        { id: 'frost_eclipse', name: '极寒月蚀', tag: '冰缓 · 超导增伤', hpMult: 1.24, atkMult: 1.28, bonusDesc: '星箭强效冰缓3s，对减速敌人伤害+30%' },
      ],
    },
    fusion_inquisitor: {
      id: 'fusion_inquisitor', name: '血契审判官', sprite: 'ally_fusion_inquisitor', role: 'melee', dmgType: 'phys',
      isFusion: true, fusionAura: '#ff5268', lifesteal: 0.16, counterFlame: true,
      hp: 395, atk: 50, spd: 1.24, moveSpd: 96, range: 84, sfx: 'sword', meleeStyle: 'crimson_slash', scale: 0.90,
      preferZone: 'front', tacticalIcon: '🩸', tacticalTag: '吸血反击',
      imprint: { id: 'meteor', name: '陨石天降', desc: '天生16%吸血，受击触发圣焰范围反击' },
      branches: [
        { id: 'blood_judge',  name: '鲜血裁决',   tag: '狂吸 · 斩杀', hpMult: 1.28, atkMult: 1.30, bonusDesc: '吸血提至26%，直接斩杀18%以下非Boss' },
        { id: 'flame_zealot', name: '圣焰狂热者', tag: '反击 · 破甲', hpMult: 1.22, atkMult: 1.36, bonusDesc: '受击反击概率提至55%，圣焰斩附带破甲' },
      ],
    },
    fusion_dragonlord: {
      id: 'fusion_dragonlord', name: '不朽龙骑将', sprite: 'ally_fusion_dragonlord', role: 'melee', dmgType: 'phys',
      isFusion: true, fusionAura: '#ffbe48', cleaveCount: 2, cleaveShred: true, knockbackOnHit: 22, dragonRevive: true,
      chargeBurst: 1.65, chargeKnockback: 34, preferZone: 'front', tacticalIcon: '🐎', tacticalTag: '龙枪冲锋',
      hp: 435, atk: 50, spd: 1.12, moveSpd: 112, range: 96, sfx: 'spear', meleeStyle: 'dragon_lance', scale: 1.12,
      imprint: { id: 'earthquake', name: '全屏震地', desc: '龙枪冲锋横扫破甲击退，每波复活1次(60%HP)' },
      branches: [
        { id: 'imperial_charge',  name: '帝王冲锋', tag: '击退 · 眩晕', hpMult: 1.24, atkMult: 1.34, bonusDesc: '击退翻倍并22%概率眩晕前排0.8s' },
        { id: 'immortal_emperor', name: '不朽龙皇', tag: '复活震地 · 护盾', hpMult: 1.36, atkMult: 1.22, bonusDesc: '复活时释放全屏震地并获28%生命护盾' },
      ],
    },
    // ===== 6 High-Grade Elite Variant Classes (Mechanism-Tax Balanced for Rare/Legendary!) =====
    dwarf_bulwark: {
      id: 'dwarf_bulwark', name: '矮人重盾手', sprite: 'ally_dwarf_bulwark', role: 'melee', dmgType: 'phys',
      baseFamily: 'paladin', isElite: true, damageReduce: 0.20, thornsPct: 0.28, tauntRadius: 150, guardRadius: 125, guardSharePct: 0.25,
      preferZone: 'front', tacticalIcon: '🛡', tacticalTag: '嘲讽护卫',
      hp: 350, atk: 27, spd: 0.92, moveSpd: 66, range: 78, sfx: 'axe', meleeStyle: 'hammer_smash', scale: 0.90,
      imprint: { id: 'fortify', name: '坚盾护体', desc: '嘲讽识破潜行，替125内友军分摊25%伤害并反伤' },
      branches: [
        { id: 'iron_fortress', name: '铁炉堡垒', tag: '巨盾 · 铁壁', hpMult: 1.38, atkMult: 1.10, bonusDesc: '额外减伤 16%，开战获得 28% 生命护盾' },
        { id: 'thorn_hammer',  name: '反震战锤', tag: '反伤 · 震晕', hpMult: 1.20, atkMult: 1.28, bonusDesc: '反伤提至 50%，每受击 3 次震晕周围敌人' },
      ],
    },
    dwarf_cannoneer: {
      id: 'dwarf_cannoneer', name: '传说·矮人火炮手', sprite: 'ally_dwarf_cannoneer', role: 'ranged', dmgType: 'phys',
      baseFamily: 'ranger', isLegendaryClass: true, proj: 'cannon', splashRadius: 118, splashMult: 0.62,
      preferZone: 'back', tacticalIcon: '💣', tacticalTag: '传说重炮',
      hp: 255, atk: 49, spd: 0.74, moveSpd: 54, range: 330, sfx: 'cannon', scale: 0.92,
      imprint: { id: 'bash', name: '重击眩晕', desc: '传说重型炮弹范围溅射击退并概率眩晕' },
      branches: [
        { id: 'siege_mortar', name: '迫击巨炮', tag: '巨幅溅射 · 破甲', hpMult: 1.15, atkMult: 1.32, bonusDesc: '爆炸范围 +40%，炮击施加 4s 破甲' },
        { id: 'twin_barrel',  name: '双管连炮', tag: '连发 · 击退',     hpMult: 1.18, atkMult: 1.20, bonusDesc: '每 2 炮双发连射，附带强力击退与眩晕' },
      ],
    },
    dragon_halberdier: {
      id: 'dragon_halberdier', name: '传说·龙裔重戟兵', sprite: 'ally_dragon_halberdier', role: 'melee', dmgType: 'phys',
      baseFamily: 'spearman', isLegendaryClass: true, cleaveCount: 2, cleaveShred: true,
      preferZone: 'mid', tacticalIcon: '🔱', tacticalTag: '龙甲横扫',
      hp: 375, atk: 44, spd: 1.06, moveSpd: 80, range: 104, sfx: 'spear', meleeStyle: 'dragon_halberd', scale: 1.08,
      imprint: { id: 'pierce', name: '穿透', desc: '龙裔重戟扇形横扫 3 目标并持续破甲' },
      branches: [
        { id: 'flame_general', name: '焚城龙将', tag: '龙息 · 爆发', hpMult: 1.18, atkMult: 1.34, bonusDesc: '每 3 击喷吐炽热龙炎，范围 130% 魔伤' },
        { id: 'dragon_scale',  name: '不灭龙鳞', tag: '重装 · 自愈', hpMult: 1.36, atkMult: 1.16, bonusDesc: 'HP +36%，减伤 15% 且每秒回复 2.2% 生命' },
      ],
    },
    necromancer: {
      id: 'necromancer', name: '死灵大法师', sprite: 'ally_necromancer', role: 'ranged', dmgType: 'magic',
      baseFamily: 'wizard', isElite: true, proj: 'soul', summonSkeleton: true,
      preferZone: 'back', tacticalIcon: '💀', tacticalTag: '召唤铺场',
      hp: 185, atk: 32, spd: 0.90, moveSpd: 58, range: 308, sfx: 'soul_cast', scale: 1.01,
      imprint: { id: 'chill', name: '冰霜减速', desc: '幽冥法球冰缓敌军，召唤骷髅战士铺场抗线' },
      branches: [
        { id: 'bone_lord',   name: '亡骸君主',   tag: '骸潮 · 亡语爆', hpMult: 1.20, atkMult: 1.22, bonusDesc: '骷髅上限提至 5 只，阵亡引发亡语爆炸' },
        { id: 'soul_reaper', name: '灵魂收割者', tag: '法强 · 吸血',   hpMult: 1.15, atkMult: 1.32, bonusDesc: '每在场 1 只骷髅法强 +14%，并获 12% 吸血' },
      ],
    },
    archpriest: {
      id: 'archpriest', name: '传说·圣光大祭司', sprite: 'ally_archpriest', role: 'ranged', dmgType: 'magic',
      baseFamily: 'wizard', isLegendaryClass: true, proj: 'holy_orb', sanctuaryHeal: true, healRadius: 280, auraRadius: 195,
      preferZone: 'mid', tacticalIcon: '💚', tacticalTag: '传说圣域',
      hp: 268, atk: 39, spd: 0.98, moveSpd: 60, range: 270, sfx: 'magic', scale: 1.00,
      imprint: { id: 'fortify', name: '坚盾护体', desc: '传说圣域280群疗护盾，周围195友军攻速+12%' },
      branches: [
        { id: 'seraph_sanctuary', name: '圣域大牧首', tag: '三目标群疗 · 减伤', hpMult: 1.32, atkMult: 1.18, bonusDesc: '圣光阵同时治疗 3 名友军 (+35% 奶量) 并赋予 2.5s 减伤 15%' },
        { id: 'war_cantor',       name: '战争圣咏者', tag: '光环 · 攻速暴击',   hpMult: 1.18, atkMult: 1.30, bonusDesc: '圣咏光环扩至 230，友军攻速 +22%、暴击率 +15%' },
      ],
    },
    gryphon_rider: {
      id: 'gryphon_rider', name: '传说·狮鹫天空骑士', sprite: 'ally_gryphon_rider', role: 'melee', dmgType: 'magic',
      baseFamily: 'knight', isLegendaryClass: true, flying: true, backlineHunter: true, canTurnBack: true, airReduce: 0.35, stormHammer: true,
      preferZone: 'mid', tacticalIcon: '🦅', tacticalTag: '传说制空',
      hp: 365, atk: 46, spd: 1.20, moveSpd: 128, range: 86, sfx: 'magic', meleeStyle: 'storm_hammer', scale: 1.22,
      imprint: { id: 'chain_arc', name: '闪电链', desc: '传说狮鹫制空切后(地面近战减伤35%)，雷锤弹射闪电' },
      branches: [
        { id: 'storm_gryphon', name: '风暴狮鹫',   tag: '雷暴 · 减速', hpMult: 1.20, atkMult: 1.28, bonusDesc: '雷锤弹射增至 4 目标并附带强效冰缓' },
        { id: 'sky_hunter',    name: '皇家猎空者', tag: '斩首 · 暴击', hpMult: 1.16, atkMult: 1.36, bonusDesc: '对远程/治疗/Boss 伤害 +38%，暴击 +18%' },
      ],
    },
    berserker: {
      id: 'berserker', name: '狂战双斧手', sprite: 'ally_berserker', role: 'melee', dmgType: 'phys',
      baseFamily: 'assassin', isElite: true, lifesteal: 0.12, bloodRage: true,
      preferZone: 'front', tacticalIcon: '🪓', tacticalTag: '狂战突击',
      hp: 250, atk: 35, spd: 1.28, moveSpd: 96, range: 78, sfx: 'axe', meleeStyle: 'blood_axe', scale: 0.98,
      imprint: { id: 'execute', name: '低血斩杀', desc: '天生 12% 吸血，越残血攻速与攻击越狂暴' },
      branches: [
        { id: 'blood_fiend', name: '嗜血狂魔', tag: '狂吸 · 不死', hpMult: 1.28, atkMult: 1.26, bonusDesc: '吸血提至 22%，击杀回复 14% 最大生命' },
        { id: 'whirlwind',   name: '旋风战神', tag: '旋风斩 · 群伤', hpMult: 1.18, atkMult: 1.34, bonusDesc: '每 3 击双斧旋风斩横扫周围全部敌人' },
      ],
    },
    // ===== Reordered Visual-Matched Elites & Legendary Heroes (Visual Silhouette = Power Tier!) =====
    leg_seraph_guard: {
      id: 'leg_seraph_guard', name: '传说·炽翼圣卫', sprite: 'ally_leg_seraph_guard', role: 'melee', dmgType: 'magic',
      baseFamily: 'paladin', isLegendaryClass: true, damageReduce: 0.18, burnAuraRadius: 128, seraphRevive: true,
      preferZone: 'front', tacticalIcon: '🔥', tacticalTag: '炽翼灼烧',
      hp: 390, atk: 39, spd: 1.04, moveSpd: 78, range: 82, sfx: 'sword', meleeStyle: 'flame_blade', scale: 1.02,
      imprint: { id: 'fortify', name: '坚盾护体', desc: '每秒圣火灼烧周围敌军，每波光翼复活 1 次' },
      branches: [
        { id: 'solar_immortal', name: '不灭炽天使', tag: '圣火 · 复活震晕', hpMult: 1.28, atkMult: 1.32, bonusDesc: '圣火灼烧翻倍，复活时震晕周围敌军 1.0s' },
        { id: 'divine_bastion', name: '神翼壁垒',   tag: '高减伤 · 护卫',   hpMult: 1.42, atkMult: 1.16, bonusDesc: '减伤提至 30%，替 125 内友军分摊 25% 伤害' },
      ],
    },
    leg_venom_hunter: {
      id: 'leg_venom_hunter', name: '剧毒猎魔人', sprite: 'ally_leg_venom_hunter', role: 'ranged', dmgType: 'magic',
      baseFamily: 'ranger', isElite: true, proj: 'venom_bolt', applyPoison: true,
      preferZone: 'back', tacticalIcon: '☠️', tacticalTag: '叠毒融Boss',
      hp: 215, atk: 33, spd: 1.30, moveSpd: 68, range: 310, sfx: 'arrow', scale: 1.00,
      imprint: { id: 'volley', name: '多重射击', desc: '弩箭无限叠剧毒按最大生命百分比持续融化 Boss' },
      branches: [
        { id: 'plague_alchemist', name: '瘟疫炼金师', tag: '剧毒扩散 · 清潮', hpMult: 1.20, atkMult: 1.26, bonusDesc: '中毒敌人阵亡时向 135 范围内传染半数毒层' },
        { id: 'boss_slayer',      name: '噬王毒弩',   tag: 'Boss双倍毒 · 暴击', hpMult: 1.16, atkMult: 1.34, bonusDesc: '对 Boss 毒伤翻倍，暴击率 +20%' },
      ],
    },
    leg_spartan: {
      id: 'leg_spartan', name: '斯巴达战神', sprite: 'ally_leg_spartan', role: 'melee', dmgType: 'phys',
      baseFamily: 'spearman', isElite: true, damageReduce: 0.18, spartanCounter: true, spartanJavelin: true,
      preferZone: 'mid', tacticalIcon: '🛡️', tacticalTag: '盾矛反击',
      hp: 315, atk: 37, spd: 1.06, moveSpd: 80, range: 122, sfx: 'spear', meleeStyle: 'thrust', scale: 1.02,
      imprint: { id: 'pierce', name: '穿透', desc: '高减伤受击长矛反击，每3击投掷破甲贯穿标枪' },
      branches: [
        { id: 'phalanx_king', name: '斯巴达之王', tag: '反击破甲 · 护盾', hpMult: 1.38, atkMult: 1.20, bonusDesc: '受击反击必破甲并获 6% 生命护盾' },
        { id: 'war_javelin',  name: '破阵掷矛手', tag: '连掷 · 穿刺',     hpMult: 1.20, atkMult: 1.36, bonusDesc: '每 2 击投掷贯穿 3 敌的破甲战矛' },
      ],
    },
    leg_pyromancer: {
      id: 'leg_pyromancer', name: '烈焰元素使', sprite: 'ally_leg_pyromancer', role: 'ranged', dmgType: 'magic',
      baseFamily: 'wizard', isElite: true, proj: 'fireball', splashRadius: 92, splashMult: 0.56, pyroBlast: true,
      preferZone: 'back', tacticalIcon: '🌋', tacticalTag: '火球陨爆',
      hp: 200, atk: 39, spd: 0.94, moveSpd: 60, range: 295, sfx: 'magic', scale: 1.00,
      imprint: { id: 'meteor', name: '陨石天降', desc: '烈焰火球范围溅射，每4击引发大范围熔岩陨爆' },
      branches: [
        { id: 'inferno_lord',   name: '炼狱炎魔导', tag: '巨幅火球 · 陨爆', hpMult: 1.18, atkMult: 1.38, bonusDesc: '火球溅射范围 +50%，每 3 击降临熔岩陨爆' },
        { id: 'ember_summoner', name: '余烬召唤师', tag: '火灵抗线 · 自爆', hpMult: 1.26, atkMult: 1.24, bonusDesc: '每 4 击召唤烈焰魔像抗线，阵亡大爆炸' },
      ],
    },
    leg_centaur: {
      id: 'leg_centaur', name: '荒原半人马', sprite: 'ally_leg_centaur', role: 'melee', dmgType: 'phys',
      baseFamily: 'knight', isElite: true, chargeBurst: 1.65, chargeKnockback: 32, wildStampede: true,
      preferZone: 'front', tacticalIcon: '🐎', tacticalTag: '野马奔腾',
      hp: 320, atk: 38, spd: 1.12, moveSpd: 118, range: 90, sfx: 'axe', meleeStyle: 'dragon_lance', scale: 1.16,
      imprint: { id: 'overdrive', name: '狂暴', desc: '冲锋破阵 + 每4击触发野马奔腾横扫4敌击退' },
      branches: [
        { id: 'wild_stampede', name: '狂奔酋长', tag: '高频奔腾 · 眩晕', hpMult: 1.24, atkMult: 1.34, bonusDesc: '每 3 击野马奔腾，命中眩晕非Boss 0.9s' },
        { id: 'war_chieftain', name: '战蹄督军', tag: '近战加速 · 破甲', hpMult: 1.34, atkMult: 1.24, bonusDesc: '周围 190 近战攻速 +16%，攻击施加破甲' },
      ],
    },
    leg_shadow_ninja: {
      id: 'leg_shadow_ninja', name: '传说·暗夜影刃', sprite: 'ally_leg_shadow_ninja', role: 'melee', dmgType: 'phys',
      baseFamily: 'assassin', isLegendaryClass: true, shadowBlink: true, backlineHunter: true, canTurnBack: true, ninjaShuriken: true, resetBlinkOnKill: true,
      preferZone: 'mid', tacticalIcon: '🗡️', tacticalTag: '连斩影刃',
      hp: 295, atk: 47, spd: 1.44, moveSpd: 110, range: 82, sfx: 'dagger', meleeStyle: 'twin_dagger', scale: 0.86,
      imprint: { id: 'relentless', name: '连击', desc: '每3击投暴击暗影飞刃，击杀立即刷新影步连斩！' },
      branches: [
        { id: 'crimson_chain',  name: '绯红连瞬', tag: '刷新影步 · 回血', hpMult: 1.22, atkMult: 1.34, bonusDesc: '击杀回血 14% 并下击必暴，连续收割后排' },
        { id: 'shuriken_storm', name: '暗影刃舞', tag: '三连飞刃 · 暴击', hpMult: 1.18, atkMult: 1.32, bonusDesc: '每 2 击扇形投掷 3 枚必暴暗影飞刃' },
      ],
    },
  };

  // Class-Exclusive Prism Ultimate Map (every single base class rolls its own signature Prism Legend!)
  const PRISM_CLASS_MAP = {
    paladin:  'prism_paladin',
    ranger:   'prism_ranger',
    spearman: 'prism_spearman',
    wizard:   'prism_wizard',
    knight:   'prism_knight',
    assassin: 'prism_assassin',
    jester:   'jester_chaos',
  };

  // Class-Exclusive Legendary Hero Map (visual silhouette & grandeur strictly ascend above Rare Elites!)
  const LEGENDARY_CLASS_MAP = {
    paladin:  'leg_seraph_guard',
    ranger:   'dwarf_cannoneer',
    spearman: 'dragon_halberdier',
    wizard:   'archpriest',
    knight:   'gryphon_rider',
    assassin: 'leg_shadow_ninja',
    jester:   'jester_chaos',
  };

  // High-Grade Symbol Evolution Map (Rare Mid-Tier Elites!)
  const ELITE_UPGRADE_MAP = {
    paladin:  'dwarf_bulwark',
    ranger:   'leg_venom_hunter',
    spearman: 'leg_spartan',
    wizard:   ['necromancer', 'leg_pyromancer'],
    knight:   'leg_centaur',
    assassin: 'berserker',
  };

  // Cross-Class Mythic Fusion Recipes (3 Melee + 3 Ranged/Mid-Ranged — Melee+Melee=Melee, Ranged included=Keeps Ranged & Both Parent Sets!)
  const FUSION_RECIPES = [
    { id: 'f_spellblade', a: 'paladin',  b: 'wizard',   result: 'fusion_spellblade', name: '圣焰大魔导师', desc: '[中远程 · 圣光/奥术] 圣盾+法师融合！中远程圣焰剑气波 + 护盾陨石' },
    { id: 'f_stormrider', a: 'knight',   b: 'ranger',   result: 'fusion_stormrider', name: '苍穹女武神',   desc: '[中远程 · 炎爆/嗜血] 骑士+游侠融合！天马制空投掷雷枪 + 战吼复活' },
    { id: 'f_starbow',    a: 'ranger',   b: 'wizard',   result: 'fusion_starbow',    name: '星界魔弓手',   desc: '[远程 · 奥术/嗜血] 游侠+法师融合！普攻分裂3支星陨魔箭 + 超导雷爆' },
    { id: 'f_inquisitor', a: 'paladin',  b: 'assassin', result: 'fusion_inquisitor', name: '血契审判官',   desc: '[近战 · 圣光/嗜血] 圣盾+刺客融合！天生16%吸血 + 受击圣焰反击' },
    { id: 'f_reaper',     a: 'assassin', b: 'spearman', result: 'fusion_reaper',     name: '星月影镰统领', desc: '[近战 · 嗜血/圣光] 刺客+枪兵融合！影步切后 +【时停领域】斩杀' },
    { id: 'f_dragonlord', a: 'spearman', b: 'knight',   result: 'fusion_dragonlord', name: '不朽龙骑将',   desc: '[近战 · 圣光/炎爆] 枪兵+骑士融合！龙枪横扫破甲 + 每波不朽复活' },
  ];

  // Imprint scaling table (16 Multi-Tier Imprints with Set Tags for Auto-Chess Build Synergies!)
  const IMPRINTS = {
    buildup:       { id: 'buildup',       tier: 'normal',    sets: ['holy'],              name: '蓄力',     icon: 'imp_buildup',    color: '#f4c552', desc: (lv) => `交替普攻 +${20 + lv * 12}% ATK 并破甲4s` },
    volley:        { id: 'volley',        tier: 'normal',    sets: ['blood'],             name: '多重射击', icon: 'imp_volley',     color: '#6ee084', desc: (lv) => `每3攻追加 ${30 + lv * 20}% ATK 齐射` },
    pierce:        { id: 'pierce',        tier: 'normal',    sets: ['inferno'],           name: '穿透',     icon: 'imp_pierce',     color: '#7ec8ff', desc: (lv) => `穿透后排 +${Math.min(3, Math.ceil(lv * 0.6))} 目标(${30 + lv * 6}%) 并破甲` },
    transfer:      { id: 'transfer',      tier: 'normal',    sets: ['arcane'],            name: '传导',     icon: 'imp_transfer',   color: '#4bc5f2', desc: (lv) => `连锁雷伤 ${28 + lv * 6}% (${Math.min(3, Math.ceil(lv * 0.6))}目标)，冰缓触发超导` },
    overdrive:     { id: 'overdrive',     tier: 'normal',    sets: ['blood'],             name: '狂暴',     icon: 'imp_overdrive',  color: '#ff8a5b', desc: (lv) => `击杀后下击 +${60 + lv * 45}% ATK` },
    relentless:    { id: 'relentless',    tier: 'normal',    sets: ['blood'],             name: '连击',     icon: 'imp_relentless', color: '#c482ff', desc: (lv) => `连击每层攻速 +${3 + Math.floor(lv / 2) * 1.5}% (上限6层)` },
    bash:          { id: 'bash',          tier: 'advanced',  sets: ['holy'],              name: '重击眩晕', icon: 'icon_shield',    color: '#80e59a', desc: (lv) => `普攻 ${14 + lv * 3}% 概率眩晕敌军 0.85s` },
    fortify:       { id: 'fortify',       tier: 'advanced',  sets: ['holy'],              name: '坚盾护体', icon: 'item_aegis_seal', color: '#78d99a', desc: (lv) => `受击减伤 ${10 + lv * 3}%，开战获 ${8 + lv * 2}% 护盾` },
    chill:         { id: 'chill',         tier: 'rare',      sets: ['arcane'],            name: '冰霜减速', icon: 'imp_chill',        color: '#6ce4ff', desc: (lv) => `攻击冰缓目标 ${1.8 + lv * 0.3}s（配合传导触发超导）` },
    chain_arc:     { id: 'chain_arc',     tier: 'rare',      sets: ['arcane'],            name: '闪电链',   icon: 'imp_transfer',     color: '#5cc8ff', desc: (lv) => `每2击弹射 ${2 + Math.floor(lv / 2)} 名敌人 ${40 + lv * 10}% 魔伤` },
    execute:       { id: 'execute',       tier: 'rare',      sets: ['blood'],             name: '低血斩杀', icon: 'item_exec_blade',  color: '#ff7070', desc: (lv) => `对<25%残血增伤 ${30 + lv * 12}%，非Boss<12%直接秒杀` },
    self_destruct: { id: 'self_destruct', tier: 'rare',      sets: ['inferno'],           name: '亡语烈焰', icon: 'core_torch',       color: '#ff9652', desc: (lv) => `阵亡引发烈焰爆炸，造成 ${110 + lv * 25}% 最大生命魔伤` },
    meteor:        { id: 'meteor',        tier: 'legendary', sets: ['inferno'],           name: '陨石天降', icon: 'imp_meteor',       color: '#ff9f43', desc: (lv) => `每4击召唤天降陨石，范围造成 ${135 + lv * 25}% 魔伤` },
    earthquake:    { id: 'earthquake',    tier: 'legendary', sets: ['inferno'],           name: '全屏震地', icon: 'imp_earthquake',   color: '#d58cff', desc: (lv) => `每4击触发大地震颤，震伤周围并眩晕 ${(0.65 + lv * 0.12).toFixed(2)}s` },
    timeless:      { id: 'timeless',      tier: 'prism',     sets: ['arcane', 'gambler'], name: '时停领域', icon: 'imp_timeless',     color: '#80f5ff', desc: (lv) => `每5击冻结周围敌军 ${(1.1 + lv * 0.2).toFixed(1)}s（Boss大幅减速）` },
    majesty:       { id: 'majesty',       tier: 'prism',     sets: ['holy', 'gambler'],   name: '威严光环', icon: 'imp_majesty',      color: '#ffe278', desc: (lv) => `开战全敌降攻 ${6 + lv * 3}%、降血 ${6 + lv * 2.5}%` },
  };

  // Unit -> Set Tags mapping (every unit belongs to 1-2 Grand Archetype Sets; Fusions & Prisms are dual-set bridges!)
  const UNIT_SET_MAP = {
    paladin: ['holy'],
    spearman: ['holy'],
    wizard: ['arcane'],
    knight: ['inferno'],
    ranger: ['blood'],
    assassin: ['blood'],
    dwarf_bulwark: ['holy'],
    archpriest: ['arcane', 'holy'],
    dwarf_cannoneer: ['blood', 'inferno'],
    dragon_halberdier: ['holy', 'inferno'],
    necromancer: ['arcane'],
    gryphon_rider: ['inferno', 'arcane'],
    berserker: ['blood'],
    leg_seraph_guard: ['holy', 'inferno'],
    leg_spartan: ['holy'],
    leg_pyromancer: ['arcane', 'inferno'],
    leg_venom_hunter: ['blood', 'arcane'],
    leg_centaur: ['inferno', 'blood'],
    leg_shadow_ninja: ['blood'],
    jester_chaos: ['gambler', 'inferno'],
    fusion_spellblade: ['holy', 'arcane'],
    fusion_stormrider: ['inferno', 'blood'],
    fusion_reaper: ['blood', 'holy'],
    fusion_starbow: ['arcane', 'blood'],
    fusion_inquisitor: ['holy', 'blood'],
    fusion_dragonlord: ['holy', 'inferno'],
    prism_paladin: ['holy', 'gambler'],
    prism_spearman: ['holy', 'gambler'],
    prism_wizard: ['arcane', 'gambler'],
    prism_ranger: ['blood', 'gambler'],
    prism_knight: ['inferno', 'gambler'],
    prism_assassin: ['blood', 'gambler'],
  };
  for (const [uid, sets] of Object.entries(UNIT_SET_MAP)) {
    if (ALLY_CLASSES[uid]) ALLY_CLASSES[uid].sets = sets;
  }

  // High-grade donor bonus imprint pools (feeding Advanced/Rare/Legendary/Prism unlocks higher-tier imprints!)
  const GRADE_IMPRINT_MAP = {
    advanced:  ['bash', 'fortify'],
    rare:      ['chill', 'chain_arc', 'execute', 'self_destruct'],
    legendary: ['meteor', 'earthquake'],
    prism:     ['timeless', 'majesty'],
  };

  // 3★ Ultimate Awakening Choices (Restrained so solo 3★ never eclipses team set synergies!)
  const AWAKENINGS_3STAR = [
    { id: 'mythic_imprint', name: '神话印记觉醒', tag: '终极技 · 套装核心', hpMult: 1.18, atkMult: 1.18, spdMult: 1.08, bonusDesc: '额外觉醒 1 枚传说/神话印记（陨石/震地/时停）并突破印记槽上限，助力冲刺高阶套装！' },
    { id: 'titan_blood',    name: '不朽泰坦血脉', tag: '战神 · 稳健续航',   hpMult: 1.28, atkMult: 1.24, spdMult: 1.10, bonusDesc: 'HP+28% · ATK+24% · 攻速+10%，并永久获得 6% 普攻吸血！' },
  ];

  // Strategic Slotbound Traits on summon (8 weighted Common / Rare / Legendary traits!)
  const TRAITS = [
    { id: 'vitality',     rarity: 'normal',    weight: 18, name: '生存本能 +15%HP',    short: '生存+15%血', hpMult: 1.15 },
    { id: 'brutal',       rarity: 'normal',    weight: 18, name: '狂怒之力 +12%ATK',   short: '狂怒+12%攻', atkMult: 1.12 },
    { id: 'haste',        rarity: 'normal',    weight: 16, name: '疾风敏捷 +12%攻速',  short: '疾风+12%速', spdMult: 1.12 },
    { id: 'bounty',       rarity: 'normal',    weight: 14, name: '赏金猎人 击杀+5G',   short: '赏金·赌徒+1', bountyGold: 5, extraSetId: 'gambler' },
    { id: 'lunchbox',     rarity: 'rare',      weight: 13, name: '极品口粮 被吞双倍经验', short: '🍱极品口粮', hpMult: 0.92, atkMult: 0.92, lunchbox: true },
    { id: 'combat_shift', rarity: 'rare',      weight: 11, name: '绝境战意 攻防切换',   short: '⚔️绝境战意', combatShift: true },
    { id: 'heavyweight',  rarity: 'legendary', weight: 6,  name: '重量巨兽 攻血强化',   short: '🗿重量巨兽', hpMult: 1.26, atkMult: 1.18, scaleMult: 1.14, loneGuard: true },
    { id: 'emblem',       rarity: 'legendary', weight: 6,  name: '天选纹章 跨系+1',     short: '🌟天选纹章', isEmblem: true },
  ];

  // Cores (18 build-defining relics, tagged into the 5 Grand Archetype Sets!)
  const CORES = [
    { id: 'witch_torch',      sets: ['inferno'],          name: '女巫火把',   rarity: 'rare',      icon: 'core_torch',      desc: '每波首次中奖后，立刻返还 25 金币并触发幸运爆率' },
    { id: 'clover',           sets: ['gambler'],          name: '四叶幸运草', rarity: 'legendary', icon: 'core_clover',     desc: '所有召唤单位的高阶(稀有/传说/棱镜)概率翻倍' },
    { id: 'focus_seal',       sets: ['gambler'],          name: '命运聚焦印', rarity: 'rare',      icon: 'imp_pierce',      desc: '自动聚焦当前出战英雄职业：场上已有职业的轮盘出现权重 +55%，精准追星与融合' },
    { id: 'bloodline',        sets: ['blood'],            name: '血脉印记',   rarity: 'rare',      icon: 'icon_heart',      desc: '每波首次吞噬获得双倍经验（至少 +2 Absorb LV）' },
    { id: 'tactical_int',     sets: ['gambler'],          name: '战术利息',   rarity: 'advanced',  icon: 'icon_gold',       desc: '开战时每存 100 金币返还 10G 利息(上限 50G；与天赋叠加则上限 +30G)' },
    { id: 'war_horn',         sets: ['blood'],            name: '狂怒号角',   rarity: 'rare',      icon: 'core_war_horn',      desc: '全军团攻击力永久 +18%，攻速 +10%' },
    { id: 'prism_dice',       sets: ['gambler'],          name: '命运骰子',   rarity: 'legendary', icon: 'core_x2_lever',      desc: '双线及以上连爆额外返还 +15G，且推格命中率大幅提升' },
    { id: 'vampiric_chalice', sets: ['holy', 'blood'],    name: '猩红圣杯',   rarity: 'rare',      icon: 'core_chalice',       desc: '全队获得 10% 普攻吸血，非Boss波战败至多扣 1 生命' },
    { id: 'arcane_capacitor', sets: ['arcane'],           name: '奥术蓄能',   rarity: 'rare',      icon: 'imp_transfer',       desc: '每激活 1 阶流派套装或阵型共鸣，全队攻击与生命额外 +7%' },
    { id: 'fusion_catalyst',  sets: ['inferno'],          name: '融合催化石', rarity: 'legendary', icon: 'item_evolution_stone', desc: '神话融合提前至第5波且免120G费用，只需1名2★中阶精英+LV.5搭档即可融合，额外赠+2LV' },
    { id: 'golden_anvil',     sets: ['holy'],             name: '黄金铁砧',   rarity: 'rare',      icon: 'item_aegis_seal',    desc: '每波胜利后若拥有2★+英雄，最高星英雄免费 +1LV 并返20G' },
    { id: 'imprint_codex',    sets: ['arcane'],           name: '秘法印记典', rarity: 'legendary', icon: 'core_double_ledger', desc: '全队所有英雄印记槽上限 +1，且印记触发伤害 +25%' },
    { id: 'overclock_lever',  sets: ['gambler'],          name: '超频拉杆',   rarity: 'advanced',  icon: 'item_swift_boot',    desc: '每波最大拉杆次数增至 8 次，前 2 次拉杆费用 -25G' },
    { id: 'echo_prism',       sets: ['arcane'],           name: '回响棱镜',   rarity: 'legendary', icon: 'imp_timeless',       desc: '每次完成神话融合或 3★觉醒，全队永久获得 +15% 攻血' },
    { id: 'double_ledger',    sets: ['gambler'],          name: '复式账本',   rarity: 'legendary', icon: 'core_double_ledger', desc: '每波首次单线中奖也触发【消消乐连爆掉落】，大满贯最高可叠 3 连消' },
    { id: 'ban_stamp',        sets: ['gambler'],          name: '封禁印章',   rarity: 'legendary', icon: 'core_ban_stamp',     desc: '立即永久封禁 1 个轮盘职业符号（从滚轮剔除），大幅压缩池子拉满中奖与融合率' },
    { id: 'twisted_bell',     sets: ['gambler'],          name: '扭曲之铃',   rarity: 'rare',      icon: 'core_twisted_bell',  desc: '每波首次拉杆空转时，自动返还金币并免费重摇一次' },
    { id: 'x2_lever',         sets: ['gambler'],          name: '豪赌筹码',   rarity: 'legendary', icon: 'core_x2_lever',      desc: '解锁轮盘【2×加注】开关：花 1.75× 费用搏杀，中奖直接双倍召唤英雄' },
  ];

  // Shop Items (17 passive items + 2 consumables, tagged into the 5 Grand Archetype Sets!)
  const SHOP_ITEMS = [
    { id: 'peddler',         sets: ['gambler'],        name: '货郎行囊',     rarity: 'rare',      cost: 4, icon: 'item_peddler',         desc: '开战全队随机+14%攻或+16%血(可叠加)' },
    { id: 'boomerang',       sets: ['arcane'],         name: '回旋战刃',     rarity: 'advanced',  cost: 3, icon: 'item_boomerang',       desc: '我方远程攻击力 +22%' },
    { id: 'aegis_seal',      sets: ['holy'],           name: '圣光护符',     rarity: 'advanced',  cost: 3, icon: 'item_aegis_seal',      desc: '近战前排生命 +25%' },
    { id: 'unity_neck',      sets: ['gambler'],        name: '团结项链',     rarity: 'legendary', cost: 6, icon: 'item_unity_neck',      desc: '每多1职业全队伤害+8%' },
    { id: 'swift_boot',      sets: ['blood'],          name: '疾风战靴',     rarity: 'normal',    cost: 2, icon: 'item_swift_boot',      desc: '全队攻击速度 +14%' },
    { id: 'exec_blade',      sets: ['blood'],          name: '处决短刃',     rarity: 'rare',      cost: 5, icon: 'item_exec_blade',      desc: '对25%残血敌人伤害+40%' },
    { id: 'war_banner',      sets: ['blood'],          name: '荒原战旗',     rarity: 'rare',      cost: 4, icon: 'core_war_horn',        desc: '开战前8秒全队攻速+22%、移速+20%' },
    { id: 'frost_orb',       sets: ['arcane'],         name: '寒霜宝珠',     rarity: 'advanced',  cost: 3, icon: 'item_frost_orb',       desc: '全队普攻20%冰缓敌人(可触发超导)' },
    { id: 'shred_axe',       sets: ['inferno'],        name: '破甲战斧',     rarity: 'rare',      cost: 4, icon: 'item_shred_axe',       desc: '近战无视50%护甲，对Boss伤害+18%' },
    { id: 'stone_golem',     sets: ['holy'],           name: '守护石傀儡',   rarity: 'legendary', cost: 6, icon: 'item_blast_shield',    desc: '开战最前排自动召唤1只高血岩甲卫士抗线' },
    { id: 'holy_fruit',      sets: ['holy'],           name: '净化圣果',     rarity: 'advanced',  cost: 3, icon: 'item_holy_fruit',      desc: '每4秒为全队回复8%最大生命，稳住消耗战' },
    { id: 'blast_shield',    sets: ['holy', 'inferno'],name: '防爆圣盾',     rarity: 'rare',      cost: 4, icon: 'item_blast_shield',    desc: '敌方范围重击/自爆减伤35%并反弹40%伤害' },
    { id: 'rift_star',       sets: ['arcane'],         name: '裂隙星辰',     rarity: 'legendary', cost: 6, icon: 'icon_originite',       desc: '敌远程/Boss伤害-20%，我方对Boss伤害+25%' },
    { id: 'forge_hammer',    sets: ['inferno'],        name: '矮人锻锤',     rarity: 'rare',      cost: 4, icon: 'icon_gold',            desc: '每次吞噬/融合额外赠+1LV，装备数值再+20%' },
    { id: 'crit_lens',       sets: ['blood'],          name: '鹰眼魔镜',     rarity: 'advanced',  cost: 3, icon: 'icon_bow',             desc: '全队暴击率+14%、暴击伤害+25%' },
    { id: 'jester_mask',     sets: ['gambler'],        name: '小丑百搭面具', rarity: 'legendary', cost: 6, unique: true, icon: 'icon_jester',          desc: '唯一·解锁轮盘百搭格(小概率)，本波拉杆后可点化1格变小丑(每波1次)；三连小丑得稀有混沌小丑+30G' },
    { id: 'lucky_charm',     sets: ['gambler'],        name: '黄金招财符',   rarity: 'rare',      cost: 5, icon: 'core_clover',          desc: '高阶异化(稀有/传说)出率+25%，每波开局自动为黄金拉杆预充+1格(可叠加)' },
    { id: 'evolution_stone', sets: [],                 name: '异化进化石',   rarity: 'rare',      cost: 6, icon: 'item_evolution_stone', consumable: true, desc: '[消耗品·不占包] 任选1名英雄原地跃升1阶新兵种（保留星级并重选分支）！' },
    { id: 'mythic_scroll',   sets: [],                 name: '神话契约卷',   rarity: 'legendary', cost: 8, icon: 'item_mythic_scroll',   consumable: true, desc: '[消耗品·不占包] 第5波起，免费催化1对含2★精英的跨职业神话融合并赠+1LV；若未达标则空投对应搭档！' },
  ];

  // 5 Grand Auto-Chess Build Sets (2 / 5 / 7 Tiers — eliminates accidental random 6-sets so focused builds truly shine!)
  const SETS = [
    {
      id: 'arcane', name: '奥术超导', short: '奥术', emoji: '❄️', icon: 'imp_transfer', color: '#66e3ff',
      roleHint: '控场 · 破甲 · 元素连锁',
      thresholds: [2, 5, 7],
      tiers: {
        2: '冰缓/雷击挂【感电】，目标受魔法与印记伤害 +22%',
        5: '每触发 3 次超导或控场，引爆【奥术雷暴】无视护甲弹射 4 敌并续冰 1.4s（受共鸣×连胜放大）',
        7: '全员普攻附冰雷火花；每 3.6 秒降全屏【时停天雷】冻敌 0.9s 并引爆高额超导雷伤',
      },
    },
    {
      id: 'holy', name: '圣光壁垒', short: '圣光', emoji: '🛡️', icon: 'icon_shield', color: '#ffe074',
      roleHint: '护盾 · 反伤 · 奶盾炸场',
      thresholds: [2, 5, 7],
      tiers: {
        2: '开战全队获 18% 最大生命护盾；有盾期间受击反弹 30% 伤害',
        5: '受治疗 / 复活 / 护盾破裂时释放【圣光冲击波】造成 14% 最大生命魔伤并破甲 3.5s（受共鸣×连胜放大）',
        7: '每 4.5 秒全队刷新 18% 护盾；全员每波获 1 次金身复活(40%HP)并触发双倍圣光波',
      },
    },
    {
      id: 'inferno', name: '炎爆破阵', short: '炎爆', emoji: '🔥', icon: 'imp_meteor', color: '#ff8d4a',
      roleHint: '重伤减疗 · 尸爆连锁 · 陨石清屏',
      thresholds: [2, 5, 7],
      tiers: {
        2: '溅射/陨石/震地/穿透范围 +28%，命中挂【灼烧】持续掉血且降低敌方 40% 治疗',
        5: '【连锁殉爆】带灼烧敌人阵亡时原地炸裂并传染灼烧（受共鸣×连胜放大）',
        7: '全队每 8 次爆炸/暴击天降【红莲巨陨石】砸敌最密处眩晕 1.1s；召唤物阵亡必亡语爆',
      },
    },
    {
      id: 'blood', name: '嗜血狂袭', short: '嗜血', emoji: '🩸', icon: 'icon_daggers', color: '#ff647c',
      roleHint: '血怒极速 · 残血收割 · 无限连斩',
      thresholds: [2, 5, 7],
      tiers: {
        2: '全队暴击 +14%(暴击穿甲55%)、吸血 +8%；击杀回 10% 血并获 2.5 秒攻速 +28%',
        5: '对 <40% 残血增伤 +42%；暴击/击杀叠全队【血怒】(攻速+4%/暴伤+6%，叠12层)',
        7: '斩杀线抬至 20%(对Boss附流血真伤)；击杀立刻触发必暴【猩红追击】连斩（受共鸣×连胜放大）',
      },
    },
    {
      id: 'gambler', name: '命运赌徒', short: '赌徒', emoji: '🎲', icon: 'icon_jester', color: '#d78cff',
      roleHint: '玩坏老虎机 · 存款化战力 · 战场轮盘',
      thresholds: [2, 5, 7],
      tiers: {
        2: '每波额外 +1 免费推格；开战每存 50G 化为全队 +3.5% 攻血(上限 +28%)',
        5: '全队暴击 28% 爆出 4G 战斗金币(每波上限 56G)，黄金拉杆保底缩至 3 抽',
        7: '自动解锁小丑百搭格；开战转动【战场命运轮盘】空降 2★ 棱镜幻影助战 14s（受共鸣×连胜放大）',
      },
    },
  ];

  // 2 Formation Archetype Bonuses (Polymath restrained to transition only so unfocused 2+2+2 soup never eclipses focused 4/6 sets!)
  const FORMATION_BONUSES = [
    {
      id: 'polymath', name: '万象过渡', short: '万象', emoji: '🌈', icon: 'icon_wizard_hat', color: '#86f2c8',
      reqText: '同时激活 ≥ 3 套不同的流派套装（≥2件）',
      desc: '过渡共鸣：全队攻击 +8%、生命 +8%（后期需专注 5/7 件套突破）',
    },
    {
      id: 'hypercarry', name: '单核霸主', short: '单核', emoji: '👑', icon: 'icon_boss_skull', color: '#e29eff',
      reqText: '存在 2★ 及以上英雄且人口 ≤ 4',
      desc: '最高星级核心获得 +18% 攻击、+15% 生命与 8% 普攻吸血',
    },
  ];

  const SYNERGIES = SETS;

  // Enemies (11 distinct tactical archetypes tuned for meaningful strategic pressure! Regular mobs drop 0G like Slotbound; Bounty trait & Boss trophies reward kills)
  const ENEMIES = {
    goblin:         { id: 'goblin',         name: '哥布林',       sprite: 'enemy_goblin',         hp: 135,  atk: 16, spd: 1.15, moveSpd: 76,  range: 74,  gold: 0,   scale: 0.82, armor: 0,    sfx: 'enemy_hit', roleTag: '轻甲群袭 · 易被溅射清场' },
    orc_grunt:      { id: 'orc_grunt',      name: '兽人步兵',     sprite: 'enemy_orc_grunt',      hp: 310,  atk: 28, spd: 0.94, moveSpd: 58,  range: 78,  gold: 0,   scale: 1.05, armor: 0.25, sfx: 'enemy_hit', roleTag: '重甲前排 · 弱魔法与破甲' },
    wolf_rider:     { id: 'wolf_rider',     name: '狼骑兵',       sprite: 'enemy_wolf_rider',     hp: 245,  atk: 31, spd: 1.20, moveSpd: 98,  range: 84,  gold: 0,   scale: 1.18, armor: 0.06, sfx: 'enemy_hit', flankBurst: true, roleTag: '极速冲锋 · 需前排拦截' },
    orc_shaman:     { id: 'orc_shaman',     name: '兽人萨满',     sprite: 'enemy_orc_shaman',     hp: 265,  atk: 32, spd: 0.90, moveSpd: 52,  range: 205, proj: 'fel', sfx: 'fel_cast', gold: 0, scale: 1.00, armor: 0.10, healer: true, roleTag: '远程治疗 · 优先爆发击杀' },
    goblin_bomber:  { id: 'goblin_bomber',  name: '自爆地精',     sprite: 'enemy_goblin_bomber',  hp: 165,  atk: 42, spd: 1.00, moveSpd: 112, range: 68,  gold: 0,   scale: 0.85, armor: 0,    sfx: 'explode', suicider: true, roleTag: '自爆突袭 · 触敌或亡语大爆裂' },
    orc_shielder:   { id: 'orc_shielder',   name: '重盾黑兽人',   sprite: 'enemy_orc_shielder',   hp: 490,  atk: 27, spd: 0.84, moveSpd: 48,  range: 80,  gold: 0,   scale: 1.12, armor: 0.48, sfx: 'enemy_hit', roleTag: '48%铁壁重盾 · 极度克制纯物理' },
    shadow_stalker: { id: 'shadow_stalker', name: '暗影伏击者',   sprite: 'enemy_shadow_stalker', hp: 245,  atk: 39, spd: 1.32, moveSpd: 114, range: 74,  gold: 0,   scale: 0.98, armor: 0.06, sfx: 'dagger', dodgeRate: 0.28, backlineHunter: true, shadowStealth: true, roleTag: '开局潜行绕后 · 28%闪避直切远程' },
    blight_necro:   { id: 'blight_necro',   name: '毒沼亡灵巫师', sprite: 'enemy_blight_necro',   hp: 310,  atk: 34, spd: 0.88, moveSpd: 48,  range: 218, proj: 'blight', sfx: 'fel_cast', gold: 0, scale: 1.00, armor: 0.12, summonImp: true, roleTag: '远程召唤 · 每3击召腐骨小鬼' },
    ogre_crusher:   { id: 'ogre_crusher',   name: '食人魔巨汉',   sprite: 'enemy_ogre_crusher',   hp: 760,  atk: 54, spd: 0.74, moveSpd: 44,  range: 94,  gold: 0,   scale: 1.25, armor: 0.20, sfx: 'axe', cleaveKnockback: true, roleTag: '巨型精英 · 范围震砸击退前排' },
    gargoyle:       { id: 'gargoyle',       name: '暗影石像鬼',   sprite: 'enemy_gargoyle',       hp: 235,  atk: 30, spd: 1.08, moveSpd: 94,  range: 76,  gold: 0,   scale: 1.10, armor: 0.12, sfx: 'enemy_hit', flying: true, airMeleeReduce: 0.55, backlineHunter: true, roleTag: '空中越阵 · 地面近战减伤55%，需远程/空军拦截' },
    beholder_eye:   { id: 'beholder_eye',   name: '邪眼观察者',   sprite: 'enemy_beholder_eye',   hp: 270,  atk: 36, spd: 0.84, moveSpd: 48,  range: 285, proj: 'eye_beam', sfx: 'fel_cast', gold: 0, scale: 1.02, armor: 0.08, snipeHighestAtk: true, roleTag: '跨排狙击 · 锁定我方最高攻核心，需护卫或切后' },
    boss_orc:       { id: 'boss_orc',       name: '兽人大萨满',   sprite: 'boss_orc_warlord',     hp: 3800, atk: 72, spd: 0.92, moveSpd: 46,  range: 104, gold: 35,  scale: 1.54, armor: 0.24, sfx: 'axe', isBoss: true, slamAoe: true, snipeFurthest: true, roleTag: '高甲领主 · 重击+点名最远射线' },
    boss_abyss_lord:{ id: 'boss_abyss_lord',name: '深渊魔王领主', sprite: 'boss_abyss_lord',      hp: 4400, atk: 82, spd: 0.94, moveSpd: 48,  range: 110, gold: 45,  scale: 1.72, armor: 0.26, sfx: 'axe', isBoss: true, slamAoe: true, abyssSummon: true, snipeFurthest: true, roleTag: '深渊霸主 · 熔岩重击+点名最远+召伏兵' },
  };

  // Stage 1 — 10 Tactical Theme Waves (every wave is a readable puzzle; zero mid-game W6-W7 dip!)
  const WAVES = [
    { wave: 1,  title: '哥布林先锋队',       rewardGold: 155, rewardEssence: 2, spawns: [{ type: 'orc_grunt', count: 1 }, { type: 'goblin', count: 4 }] },
    { wave: 2,  title: '兽人护奶小队',       rewardGold: 170, rewardEssence: 2, spawns: [{ type: 'orc_grunt', count: 1 }, { type: 'goblin', count: 4 }, { type: 'orc_shaman', count: 1 }] },
    { wave: 3,  title: '狼骑爆破突袭',       rewardGold: 185, rewardEssence: 2, spawns: [{ type: 'orc_grunt', count: 2 }, { type: 'wolf_rider', count: 2 }, { type: 'goblin_bomber', count: 2 }, { type: 'goblin', count: 2 }] },
    { wave: 4,  title: '空地双线夹击',       rewardGold: 200, rewardEssence: 3, spawns: [{ type: 'orc_grunt', count: 2 }, { type: 'gargoyle', count: 3 }, { type: 'orc_shaman', count: 1 }] },
    { wave: 5,  title: '审判波 · 绿潮爆破',  rewardGold: 250, rewardEssence: 3, isJudgment: true, spawns: [{ type: 'orc_shielder', count: 2 }, { type: 'wolf_rider', count: 3 }, { type: 'goblin_bomber', count: 3 }, { type: 'goblin', count: 4 }, { type: 'orc_shaman', count: 1 }] },
    { wave: 6,  title: '铁壁双奶狙击阵',     rewardGold: 220, rewardEssence: 3, spawns: [{ type: 'orc_shielder', count: 4 }, { type: 'orc_shaman', count: 3 }, { type: 'beholder_eye', count: 2 }] },
    { wave: 7,  title: '暗影立体斩首队',     rewardGold: 235, rewardEssence: 3, spawns: [{ type: 'orc_shielder', count: 2 }, { type: 'shadow_stalker', count: 4 }, { type: 'gargoyle', count: 3 }, { type: 'beholder_eye', count: 2 }] },
    { wave: 8,  title: '巨魔亡灵推进阵',     rewardGold: 250, rewardEssence: 3, spawns: [{ type: 'ogre_crusher', count: 3 }, { type: 'orc_shielder', count: 2 }, { type: 'blight_necro', count: 3 }, { type: 'orc_shaman', count: 2 }] },
    { wave: 9,  title: '深渊全军总攻',       rewardGold: 265, rewardEssence: 4, spawns: [{ type: 'ogre_crusher', count: 3 }, { type: 'gargoyle', count: 3 }, { type: 'shadow_stalker', count: 3 }, { type: 'beholder_eye', count: 3 }, { type: 'blight_necro', count: 2 }] },
    { wave: 10, title: 'BOSS · 兽人大萨满',  rewardGold: 320, rewardEssence: 5, isBoss: true, spawns: [{ type: 'boss_orc', count: 1 }, { type: 'ogre_crusher', count: 2 }, { type: 'orc_shielder', count: 2 }, { type: 'gargoyle', count: 2 }, { type: 'beholder_eye', count: 2 }, { type: 'orc_shaman', count: 2 }] },
  ];

  // Endless / Act 2+ Abyssal Mutators (rotates every 10 waves from W11+, capping max 2 active mutators!)
  const ENDLESS_MUTATORS = [
    { id: 'iron_march',  icon: '🛡', name: '铁壁行军', desc: '全敌护甲 +15%（推荐奥术破甲/炎爆）' },
    { id: 'frenzy_tide', icon: '⚡', name: '狂暴加速', desc: '全敌移速与攻速 +18%（推荐圣光盾/控场）' },
    { id: 'ember_death', icon: '💥', name: '亡语余烬', desc: '精英怪阵亡引发范围爆裂（推荐分散/远程）' },
    { id: 'shadow_hunt', icon: '👁', name: '影狙编队', desc: '每波额外混编精锐潜行/邪眼（推荐护后排）' },
  ];

  // Fate Stone Cycling Quest Pools (C / B / A — auto-refreshes on claim per GDD §4.3!)
  const QUEST_POOL = {
    C: [
      { id: 'q_absorb', grade: 'C', stone: 'C级 源初石', desc: '累计吞噬 3 次',     target: 3, minGrade: 'advanced' },
      { id: 'q_spin',   grade: 'C', stone: 'C级 源初石', desc: '累计拉杆 4 次',     target: 4, minGrade: 'advanced' },
      { id: 'q_win',    grade: 'C', stone: 'C级 源初石', desc: '赢得 2 场波次胜利', target: 2, minGrade: 'advanced' },
    ],
    B: [
      { id: 'q_nonudge', grade: 'B', stone: 'B级 苍蓝石', desc: '不用推格赢得 2 波',   target: 2, minGrade: 'rare' },
      { id: 'q_absorb',  grade: 'B', stone: 'B级 苍蓝石', desc: '累计吞噬 5 次',       target: 5, minGrade: 'rare' },
      { id: 'q_buy',     grade: 'B', stone: 'B级 苍蓝石', desc: '军需商店购买 2 件道具', target: 2, minGrade: 'rare' },
    ],
    A: [
      { id: 'q_rich',   grade: 'A', stone: 'A级 辉耀石', desc: '开战时持有 ≥450G',   target: 1, minGrade: 'legendary' },
      { id: 'q_win',    grade: 'A', stone: 'A级 辉耀石', desc: '累计赢得 6 波战斗',   target: 6, minGrade: 'legendary' },
      { id: 'q_absorb', grade: 'A', stone: 'A级 辉耀石', desc: '累计吞噬 11 次',      target: 11, minGrade: 'legendary' },
    ],
  };

  const INITIAL_QUESTS = [
    { ...QUEST_POOL.C[0], progress: 0, claimed: false, seq: 0 },
    { ...QUEST_POOL.B[0], progress: 0, claimed: false, seq: 0 },
    { ...QUEST_POOL.A[0], progress: 0, claimed: false, seq: 0 },
  ];

  // Campaign 6 Stages (matched 1:1 to bg_campaign_map.jpg & bg_campaign_map_lit.jpg landmarks, unique battlegrounds & biome modifiers)
  const STAGES = [
    { id: 1, name: '艾尔文林地', sub: '丰饶林地 · 每波结算金币+10% · 推荐均衡开局',     x: 20.0, y: 62.6, enemyMult: 1.0,  origBonus: 20, bgKey: 'bg_stage1', bossName: '兽人大萨满',
      reveal: [[155, 878, 192], [315, 892, 132]],
      biomeMod: { id: 'lush', name: '丰饶林地', desc: '每波胜利额外获得 +10% 军费赏金，适合熟悉羁绊与吞噬发育' } },
    { id: 2, name: '暮色森林',   sub: '暗夜迷雾 · 开战前4s敌军闪避15% · 己方暴伤+20%',  x: 20.5, y: 49.4, enemyMult: 1.18, origBonus: 30, bgKey: 'bg_stage2', bossName: '暮色暗影领主',
      reveal: [[160, 660, 210], [225, 745, 135]],
      biomeMod: { id: 'dusk', name: '暗夜迷雾', desc: '开战前4秒敌军获15%闪避，但全队暴击伤害额外 +20%' } },
    { id: 3, name: '赤脊荒原',   sub: '狂风峡谷 · 全场移速+15% · 击退距离+40%',         x: 50.0, y: 37.8, enemyMult: 1.35, origBonus: 40, bgKey: 'bg_stage3', bossName: '赤脊狼王',
      reveal: [[360, 515, 230], [255, 575, 140], [570, 770, 240]],
      biomeMod: { id: 'wind', name: '狂风峡谷', desc: '敌我移速 +15%，方阵击退距离 +40%，建议前排铁壁护阵' } },
    { id: 4, name: '悲伤沼泽',   sub: '毒沼瘴气 · 敌治疗+20% · 冰缓/眩晕敌军易伤+20%',  x: 50.0, y: 21.8, enemyMult: 1.55, origBonus: 55, bgKey: 'bg_stage4', bossName: '毒沼大祭司', isBossNode: true,
      reveal: [[360, 295, 220], [170, 280, 235], [160, 125, 200]],
      biomeMod: { id: 'swamp', name: '毒沼瘴气', desc: '萨满治疗提升20%，但被冰缓/眩晕的敌军承受 +20% 额外伤害' } },
    { id: 5, name: '猩红地狱',   sub: '熔岩焦土 · 敌甲+8%/亡语自爆 · 魔法破甲+15%',      x: 78.5, y: 30.2, enemyMult: 1.80, origBonus: 70, bgKey: 'bg_stage5', bossName: '猩红督军',
      reveal: [[575, 410, 225], [565, 290, 165]],
      biomeMod: { id: 'lava', name: '熔岩焦土', desc: '敌军基础护甲+8%且哥布林亡语自爆，但魔法与破甲伤害+15%' } },
    { id: 6, name: '暗影裂隙',   sub: '虚空共鸣 · 印记与暴伤+25% · 每波赠+1免费推格',   x: 77.5, y: 11.8, enemyMult: 2.10, origBonus: 95, bgKey: 'bg_stage6', bossName: '深渊裂隙领主', isBossNode: true,
      reveal: [[565, 160, 245], [450, 155, 170]],
      biomeMod: { id: 'void', name: '虚空共鸣', desc: '全场印记与暴击伤害 +25%，每波额外赠送 +1 免费推格！' } },
  ];

  // Stage-themed wave generator (supports Stages 1-6 + 10/20/30/Endless waves; hard-capped <= 18 mobs for smooth 60fps mobile & crisp elite formations!)
  function getActMutators(waveNum, stageId) {
    const tier = Math.floor((Math.max(1, waveNum || 1) - 1) / 10);
    if (tier <= 0) return [];
    const offset = ((stageId || 1) - 1) % ENDLESS_MUTATORS.length;
    const m1 = ENDLESS_MUTATORS[(offset + tier - 1) % ENDLESS_MUTATORS.length];
    if (tier >= 3) {
      const m2 = ENDLESS_MUTATORS[(offset + tier + 1) % ENDLESS_MUTATORS.length];
      return [m1, m2];
    }
    return [m1];
  }

  function getStageWave(stageId, waveNum) {
    const sid = stageId || 1;
    const w = Math.max(1, waveNum || 1);
    const st = STAGES.find((x) => x.id === sid) || STAGES[0];
    if (sid === 1 && w <= WAVES.length) return WAVES[w - 1];

    const isBoss = w % 10 === 0;
    const isJudgment = !isBoss && w % 5 === 0;
    const tier = Math.floor((w - 1) / 10);
    const cycle = (w - 1) % 10;
    const base = WAVES[cycle];
    const rewardGold = Math.round((base.rewardGold + Math.min(4, tier) * 28) * (1 + (sid - 1) * 0.03));
    const rewardEssence = base.rewardEssence + Math.min(3, tier);
    const mutators = getActMutators(w, sid);
    const hasShadowHunt = mutators.some((m) => m.id === 'shadow_hunt');

    const themes = {
      1: { primary: 'goblin', frontline: 'orc_grunt',  heavy: 'orc_shielder', bruiser: 'ogre_crusher', fast: 'wolf_rider',     bomber: 'goblin_bomber', ranged: 'orc_shaman',   necro: 'blight_necro', flyer: 'gargoyle',       stealth: 'shadow_stalker', sniper: 'beholder_eye', boss: 'boss_orc',        boss2: 'boss_abyss_lord', jTitle: '审判波 · 绿潮爆破狂潮' },
      2: { primary: 'goblin', frontline: 'orc_grunt',  heavy: 'orc_shielder', bruiser: 'ogre_crusher', fast: 'shadow_stalker', bomber: 'goblin_bomber', ranged: 'orc_shaman',   necro: 'blight_necro', flyer: 'gargoyle',       stealth: 'shadow_stalker', sniper: 'beholder_eye', boss: 'boss_orc',        boss2: 'boss_abyss_lord', jTitle: '审判波 · 暮色暗影突袭' },
      3: { primary: 'goblin', frontline: 'wolf_rider', heavy: 'ogre_crusher', bruiser: 'ogre_crusher', fast: 'wolf_rider',     bomber: 'goblin_bomber', ranged: 'orc_shaman',   necro: 'blight_necro', flyer: 'gargoyle',       stealth: 'shadow_stalker', sniper: 'beholder_eye', boss: 'boss_orc',        boss2: 'boss_abyss_lord', jTitle: '审判波 · 赤脊翼狼突袭' },
      4: { primary: 'goblin', frontline: 'orc_grunt',  heavy: 'orc_shielder', bruiser: 'ogre_crusher', fast: 'gargoyle',       bomber: 'goblin_bomber', ranged: 'blight_necro', necro: 'orc_shaman',   flyer: 'gargoyle',       stealth: 'shadow_stalker', sniper: 'beholder_eye', boss: 'boss_abyss_lord', boss2: 'boss_orc',        jTitle: '审判波 · 悲伤毒沼邪眼潮' },
      5: { primary: 'goblin', frontline: 'orc_grunt',  heavy: 'orc_shielder', bruiser: 'ogre_crusher', fast: 'goblin_bomber',  bomber: 'goblin_bomber', ranged: 'orc_shaman',   necro: 'blight_necro', flyer: 'gargoyle',       stealth: 'shadow_stalker', sniper: 'beholder_eye', boss: 'boss_abyss_lord', boss2: 'boss_orc',        jTitle: '审判波 · 猩红空爆重装潮' },
      6: { primary: 'goblin', frontline: 'orc_grunt',  heavy: 'ogre_crusher', bruiser: 'ogre_crusher', fast: 'shadow_stalker', bomber: 'goblin_bomber', ranged: 'blight_necro', necro: 'orc_shaman',   flyer: 'gargoyle',       stealth: 'shadow_stalker', sniper: 'beholder_eye', boss: 'boss_abyss_lord', boss2: 'boss_orc',        jTitle: '审判波 · 深渊裂隙立体总攻' },
    };
    const th = themes[sid] || themes[1];
    // Elite promotion in Act 2+ (tier >= 1): upgrade fodder into elites instead of spamming 50+ mobs!
    const f1 = tier >= 1 ? th.heavy : th.frontline;
    const f2 = tier >= 2 ? th.bruiser : th.heavy;
    const r1 = tier >= 2 ? th.necro : th.ranged;
    const add = Math.min(2, tier); // capped growth: total mob count always stays in crisp 9..17 range!

    if (isBoss) {
      const bossSpawns = [
        { type: th.boss, count: 1 },
        { type: th.bruiser, count: 2 + Math.min(1, tier) },
        { type: th.heavy, count: 2 },
        { type: th.flyer, count: 2 },
        { type: th.sniper, count: 2 + Math.min(1, tier) },
        { type: th.ranged, count: 2 },
      ];
      // Endless / Hard W20+ Boss waves feature Twin Lords!
      if (tier >= 1) bossSpawns.unshift({ type: th.boss2, count: 1 });
      return {
        wave: w,
        title: tier >= 1 ? `双王降临 · ${st.bossName}` : `BOSS · ${st.bossName}`,
        bossName: st.bossName,
        rewardGold,
        rewardEssence,
        isBoss: true,
        mutators,
        spawns: bossSpawns,
      };
    }
    if (isJudgment) {
      const jSpawns = [
        { type: f2, count: 2 + add },
        { type: th.fast, count: 3 + Math.min(1, tier) },
        { type: th.bomber, count: 3 + Math.min(1, tier) },
        { type: th.flyer, count: 2 + Math.min(1, tier) },
        { type: r1, count: 2 },
      ];
      if (hasShadowHunt) jSpawns.push({ type: th.sniper, count: 1 });
      return {
        wave: w,
        title: th.jTitle,
        rewardGold,
        rewardEssence,
        isJudgment: true,
        mutators,
        spawns: jSpawns,
      };
    }

    let spawns = [];
    let subTitle = base.title;
    if (cycle === 0) {
      // Act 1 W1: warm-up; Act 2+ W11/W21: Elite Vanguard!
      spawns = tier === 0
        ? [{ type: th.frontline, count: 1 }, { type: th.primary, count: 4 }]
        : [{ type: f2, count: 2 + add }, { type: th.fast, count: 3 }, { type: r1, count: 2 }, { type: th.sniper, count: 1 }];
      subTitle = tier === 0 ? '前哨先锋队' : `深渊先锋 · 第${w}波`;
    } else if (cycle === 1) {
      spawns = [{ type: f1, count: 3 + add }, { type: th.primary, count: tier === 0 ? 2 : 0 }, { type: th.ranged, count: 1 + add }, { type: th.sniper, count: tier >= 1 ? 2 : 0 }].filter((x) => x.count > 0);
      subTitle = '护奶推进队';
    } else if (cycle === 2) {
      spawns = [{ type: f1, count: 2 + Math.min(1, tier) }, { type: th.fast, count: 3 + Math.min(1, tier) }, { type: th.bomber, count: 2 + add }, { type: r1, count: tier >= 1 ? 2 : 0 }].filter((x) => x.count > 0);
      subTitle = '狼骑爆破突袭';
    } else if (cycle === 3) {
      spawns = [{ type: f1, count: 3 }, { type: th.flyer, count: 3 + add }, { type: th.ranged, count: 2 + Math.min(1, tier) }, { type: th.sniper, count: tier >= 1 ? 1 : 0 }].filter((x) => x.count > 0);
      subTitle = '空地双线夹击';
    } else if (cycle === 5) {
      spawns = [{ type: f2, count: 4 + Math.min(1, tier) }, { type: th.ranged, count: 3 }, { type: th.sniper, count: 2 + Math.min(1, tier) }];
      subTitle = '铁壁双奶狙击阵';
    } else if (cycle === 6) {
      spawns = [{ type: f2, count: 2 + Math.min(1, tier) }, { type: th.stealth, count: 4 }, { type: th.flyer, count: 3 }, { type: th.sniper, count: 2 + Math.min(1, tier) }];
      subTitle = '暗影立体斩首队';
    } else if (cycle === 7) {
      spawns = [{ type: th.bruiser, count: 3 + Math.min(1, tier) }, { type: th.heavy, count: 2 }, { type: th.necro, count: 3 }, { type: th.ranged, count: 2 }];
      subTitle = '巨魔亡灵推进阵';
    } else {
      spawns = [{ type: th.bruiser, count: 3 + Math.min(1, tier) }, { type: th.flyer, count: 3 }, { type: th.stealth, count: 3 }, { type: th.sniper, count: 3 }, { type: th.necro, count: 2 }];
      subTitle = '深渊全军总攻';
    }
    if (hasShadowHunt && cycle !== 0) {
      spawns.push({ type: cycle % 2 === 0 ? th.stealth : th.sniper, count: 2 });
    }
    return {
      wave: w,
      title: `${st.name} · ${subTitle}`,
      rewardGold,
      rewardEssence,
      mutators,
      spawns,
    };
  }

  const DIFFICULTIES = [
    { id: 'easy',    name: '简单', sub: '10波', maxWaves: 10, mult: 1.0,  origMult: 1.0 },
    { id: 'normal',  name: '普通', sub: '20波', maxWaves: 20, mult: 1.35, origMult: 1.5 },
    { id: 'hard',    name: '困难', sub: '30波', maxWaves: 30, mult: 1.75, origMult: 2.2 },
    { id: 'endless', name: '无尽', sub: '通关第6关解锁', maxWaves: 99, mult: 1.5, origMult: 2.5, requireStage6: true },
  ];

  // 11 Originite Meta Talents (matched 1:1 to bg_talent_tree.jpg / bg_talent_tree_lit.jpg hex centers)
  const TALENTS = [
    { id: 'start_power',       name: '起始之力',     x: 50.0, y: 72.7, maxLv: 3, costs: [15, 25, 40], prereq: [],                    desc: '每局开局初始金币永久 +40 / +80 / +120' },
    { id: 'tactical_interest', name: '战术利息',     x: 27.2, y: 64.6, maxLv: 2, costs: [20, 35],     prereq: ['start_power'],       desc: '开战时每存 100 金币返还 10G 利息，上限 30G / 50G（与利息核心叠加再 +30G）' },
    { id: 'reroll_discount',   name: '刷新减费',     x: 18.8, y: 51.3, maxLv: 2, costs: [25, 40],     prereq: ['tactical_interest'], desc: '每波首抽费用永久 -20G / -40G，商店刷新费用永久 -1 精华' },
    { id: 'recycle_80',        name: '回收账本',     x: 18.6, y: 36.4, maxLv: 1, costs: [35],         prereq: ['reroll_discount'],   desc: '商店出售道具的精华返还率由 50% 永久提升至 80%' },
    { id: 'bag_8',             name: '背包8格',      x: 18.8, y: 22.0, maxLv: 1, costs: [45],         prereq: ['recycle_80'],        desc: '道具背包上限永久扩至 8 格（6→8），开局额外赠 2 精华' },
    { id: 'cap_1',             name: '指挥上限 I',   x: 50.0, y: 51.2, maxLv: 1, costs: [25],         prereq: ['start_power'],       desc: '战场人口指挥上限永久 +1（7 → 8）' },
    { id: 'cap_2',             name: '指挥上限 II',  x: 50.0, y: 34.3, maxLv: 1, costs: [45],         prereq: ['cap_1'],             desc: '战场人口指挥上限再永久 +1（8 → 9）' },
    { id: 'extra_life',        name: '额外生命',     x: 50.0, y: 19.0, maxLv: 2, costs: [40, 60],     prereq: ['cap_2'],             desc: '城墙最大生命值永久 +1 / +2' },
    { id: 'blast_mode',        name: '战术推格',     x: 72.5, y: 64.6, maxLv: 1, costs: [25],         prereq: ['start_power'],       desc: '每波备战永久额外赠送 +1 次免费推格机会' },
    { id: 'legend_unlock',     name: '传说解锁',     x: 81.0, y: 47.0, maxLv: 1, costs: [40],         prereq: ['blast_mode'],        desc: '召唤与商店刷出稀有/传说品质概率永久大幅提升' },
    { id: 'prism_unlock',      name: '棱镜彩卡解锁', x: 81.2, y: 30.1, maxLv: 1, costs: [65],         prereq: ['legend_unlock'],     desc: '多线大满贯召唤触发棱镜圣光大领主概率翻倍' },
  ];

  return { PAYLINES, GRADES, SYMBOLS, ALLY_CLASSES, UNIT_SET_MAP, PRISM_CLASS_MAP, LEGENDARY_CLASS_MAP, ELITE_UPGRADE_MAP, FUSION_RECIPES, IMPRINTS, GRADE_IMPRINT_MAP, AWAKENINGS_3STAR, TRAITS, CORES, SHOP_ITEMS, SETS, FORMATION_BONUSES, SYNERGIES, ENEMIES, WAVES, ENDLESS_MUTATORS, QUEST_POOL, INITIAL_QUESTS, STAGES, DIFFICULTIES, TALENTS, getActMutators, getStageWave };
})();
