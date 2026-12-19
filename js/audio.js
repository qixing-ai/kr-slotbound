/* Pre-baked MP3 Audio Manager (Web Audio API Zero-Stutter Mobile Engine, Combat Mix Limiting, BGM crossfade) */
window.AudioMgr = (() => {
  const V = '?v=8';
  const SFX_VARIANTS = {
    // UI & Slot Machine Tactile Audio
    click:           [`assets/audio/sfx/click_1.mp3${V}`, `assets/audio/sfx/click_2.mp3${V}`],
    lever_pull:      [`assets/audio/sfx/lever_pull.mp3${V}`],
    nudge_click:     [`assets/audio/sfx/nudge_click.mp3${V}`],
    reel_tick:       [`assets/audio/sfx/reel_tick.mp3${V}`],
    reel_stop:       [`assets/audio/sfx/reel_stop.mp3${V}`],
    gold:            [`assets/audio/sfx/gold_1.mp3${V}`, `assets/audio/sfx/gold_2.mp3${V}`],

    // Weapon & Attack Audio (Per-Weapon Archetype — Zero Warcraft 3 Assets!)
    sword:           [`assets/audio/sfx/sword_1.mp3${V}`, `assets/audio/sfx/sword_2.mp3${V}`, `assets/audio/sfx/sword_3.mp3${V}`],
    spear:           [`assets/audio/sfx/spear_1.mp3${V}`, `assets/audio/sfx/spear_2.mp3${V}`],
    dagger:          [`assets/audio/sfx/dagger_1.mp3${V}`, `assets/audio/sfx/dagger_2.mp3${V}`],
    axe:             [`assets/audio/sfx/axe_1.mp3${V}`, `assets/audio/sfx/axe_2.mp3${V}`],
    arrow:           [`assets/audio/sfx/arrow_1.mp3${V}`, `assets/audio/sfx/arrow_2.mp3${V}`, `assets/audio/sfx/arrow_3.mp3${V}`],
    star_bow:        [`assets/audio/sfx/star_bow_1.mp3${V}`, `assets/audio/sfx/star_bow_2.mp3${V}`],
    magic:           [`assets/audio/sfx/magic_1.mp3${V}`, `assets/audio/sfx/magic_2.mp3${V}`],
    soul_cast:       [`assets/audio/sfx/soul_cast_1.mp3${V}`, `assets/audio/sfx/soul_cast_2.mp3${V}`],
    fel_cast:        [`assets/audio/sfx/fel_cast_1.mp3${V}`, `assets/audio/sfx/fel_cast_2.mp3${V}`],
    cannon:          [`assets/audio/sfx/cannon_1.mp3${V}`, `assets/audio/sfx/cannon_2.mp3${V}`],

    // Impact, Critical & Skill Audio
    hit_impact:      [`assets/audio/sfx/hit_impact_1.mp3${V}`, `assets/audio/sfx/hit_impact_2.mp3${V}`],
    enemy_hit:       [`assets/audio/sfx/enemy_hit.mp3${V}`],
    crit_hit:        [`assets/audio/sfx/crit_hit.mp3${V}`],
    skill_cleave:    [`assets/audio/sfx/skill_cleave.mp3${V}`],
    boom:            [`assets/audio/sfx/explosion_1.mp3${V}`, `assets/audio/sfx/explosion_2.mp3${V}`],
    explode:         [`assets/audio/sfx/explosion_1.mp3${V}`, `assets/audio/sfx/explosion_2.mp3${V}`],
    ice_freeze:      [`assets/audio/sfx/ice_freeze.mp3${V}`],
    thunder:         [`assets/audio/sfx/thunder.mp3${V}`],
    heal_chime:      [`assets/audio/sfx/heal_chime.mp3${V}`],
    shield_block:    [`assets/audio/sfx/shield_block.mp3${V}`],

    // Progression, Summon & Battle Events
    levelup:         [`assets/audio/sfx/levelup.mp3${V}`],
    upgrade:         [`assets/audio/sfx/upgrade.mp3${V}`],
    horn:            [`assets/audio/sfx/horn.mp3${V}`],
    gate_hit:        [`assets/audio/sfx/gate_hit.mp3${V}`],
    jackpot:         [`assets/audio/sfx/jackpot.mp3${V}`],
    cascade:         [`assets/audio/sfx/cascade.mp3${V}`],
    prism_fanfare:   [`assets/audio/sfx/prism_fanfare.mp3${V}`],
    summon_pop:      [`assets/audio/sfx/summon_pop.mp3${V}`],
    victory_fanfare: [`assets/audio/sfx/victory_fanfare.mp3${V}`],
    defeat_horn:     [`assets/audio/sfx/defeat_horn.mp3${V}`],
  };

  const BGM_PATHS = {
    prep:   'assets/audio/bgm/bgm_prep.mp3',
    battle: 'assets/audio/bgm/bgm_battle.mp3',
    boss:   'assets/audio/bgm/bgm_boss.mp3',
  };

  const COMBAT_KEYS = new Set([
    'sword', 'spear', 'dagger', 'axe', 'arrow', 'star_bow',
    'magic', 'soul_cast', 'fel_cast', 'cannon',
    'hit_impact', 'enemy_hit', 'crit_hit', 'skill_cleave',
  ]);

  const JITTER_KEYS = new Set([
    'click', 'nudge_click', 'sword', 'spear', 'dagger', 'axe',
    'arrow', 'star_bow', 'magic', 'soul_cast', 'fel_cast', 'cannon',
    'hit_impact', 'enemy_hit', 'crit_hit', 'skill_cleave',
    'shield_block', 'summon_pop', 'gold',
  ]);

  const PREWARM_SRCS = [
    SFX_VARIANTS.click[0],
    SFX_VARIANTS.lever_pull[0],
    SFX_VARIANTS.reel_tick[0],
    SFX_VARIANTS.reel_stop[0],
    SFX_VARIANTS.gold[0],
  ];

  let muted = false;
  let unlocked = false;
  let bgmMasterVol = 0.25;
  let sfxMasterVol = 1.0;
  let currentBgmKey = null;
  // Strictly ONE single persistent <audio> element for BGM -> mathematically impossible to ever overlap tracks!
  let bgmEl = null;
  let bgmElKey = null;
  let bgmFadeRaf = 0;
  let bgmToken = 0;
  let canControlHtmlVol = null;
  const lastPlayed = {};
  const variantCursor = {};
  const recentCombatTimes = [];

  // Web Audio API zero-stutter SFX engine (replaces 130+ HTMLAudioElement instances that choke mobile Safari/Chrome!)
  const AudioCtxCtor = window.AudioContext || window.webkitAudioContext || null;
  let audioCtx = null;
  let useHtmlFallback = !AudioCtxCtor || window.location.protocol === 'file:';
  const bufferCache = new Map(); // src -> AudioBuffer
  const pendingDecode = new Map(); // src -> Promise<AudioBuffer|null>
  const htmlFallbackPools = new Map(); // lazy fallback only for file://

  function ensureAudioCtx() {
    if (useHtmlFallback) return null;
    if (!audioCtx) {
      try {
        audioCtx = new AudioCtxCtor({ latencyHint: 'interactive' });
      } catch (_) {
        try {
          audioCtx = new AudioCtxCtor();
        } catch (__) {
          useHtmlFallback = true;
          return null;
        }
      }
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function decodeSfx(src) {
    if (bufferCache.has(src)) return Promise.resolve(bufferCache.get(src));
    if (pendingDecode.has(src)) return pendingDecode.get(src);
    const ac = ensureAudioCtx();
    if (!ac) return Promise.resolve(null);
    const p = fetch(src)
      .then((res) => {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.arrayBuffer();
      })
      .then((arr) => new Promise((resolve, reject) => {
        // Support both promise and callback decodeAudioData (older iOS Safari)
        const ret = ac.decodeAudioData(arr, resolve, reject);
        if (ret && typeof ret.then === 'function') ret.then(resolve, reject);
      }))
      .then((buf) => {
        bufferCache.set(src, buf);
        pendingDecode.delete(src);
        return buf;
      })
      .catch(() => {
        pendingDecode.delete(src);
        return null;
      });
    pendingDecode.set(src, p);
    return p;
  }

  function playBuffer(buf, gainVal, rateVal) {
    const ac = ensureAudioCtx();
    if (!ac || !buf) return;
    try {
      const srcNode = ac.createBufferSource();
      srcNode.buffer = buf;
      srcNode.playbackRate.value = rateVal;
      const gainNode = ac.createGain();
      gainNode.gain.value = gainVal;
      srcNode.connect(gainNode);
      gainNode.connect(ac.destination);
      srcNode.start(0);
    } catch (_) {}
  }

  function playHtmlFallback(src, gainVal, rateVal) {
    let list = htmlFallbackPools.get(src);
    if (!list) {
      list = [new Audio(src)];
      list[0].preload = 'none';
      htmlFallbackPools.set(src, list);
    }
    let a = list.find((x) => x.paused || x.ended);
    if (!a) {
      if (list.length < 2) {
        a = new Audio(src);
        a.preload = 'none';
        list.push(a);
      } else {
        a = list[0];
      }
    }
    try {
      a.currentTime = 0;
      a.volume = gainVal;
      a.playbackRate = rateVal;
      a.play().catch(() => {});
    } catch (_) {}
  }

  function unlock() {
    if (unlocked) {
      if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      return;
    }
    unlocked = true;
    const ac = ensureAudioCtx();
    if (ac) {
      // 1-sample silent buffer guarantees immediate iOS Safari Web Audio unlock inside user gesture
      try {
        const silent = ac.createBuffer(1, 1, 22050);
        const node = ac.createBufferSource();
        node.buffer = silent;
        node.connect(ac.destination);
        node.start(0);
      } catch (_) {}
      // Gently pre-decode only the 5 core UI SFX (zero network/decoder storm on mobile!)
      for (const src of PREWARM_SRCS) decodeSfx(src);
    }
    if (currentBgmKey) playBgm(currentBgmKey);
  }

  function playSfx(key, vol = 0.45, cooldownMs = 60, pitch = 0) {
    if (muted || !unlocked) return;
    const now = performance.now();
    if (lastPlayed[key] && now - lastPlayed[key] < cooldownMs) return;

    // Smart dynamic combat mix governor: keeps late-wave battles crisp & non-fatiguing
    let mixScale = 1.0;
    if (COMBAT_KEYS.has(key)) {
      while (recentCombatTimes.length > 0 && now - recentCombatTimes[0] > 180) {
        recentCombatTimes.shift();
      }
      if (recentCombatTimes.length >= 6 && (key === 'hit_impact' || key === 'enemy_hit')) {
        return; // Drop lowest-priority micro-hits under extreme polyphony
      }
      mixScale = recentCombatTimes.length >= 5 ? 0.72 : (recentCombatTimes.length >= 3 ? 0.85 : 1.0);
      recentCombatTimes.push(now);
    }

    lastPlayed[key] = now;
    const srcs = SFX_VARIANTS[key];
    if (!srcs || !srcs.length) return;

    // Round-robin + jitter variant selection prevents repetitive robotic audio
    let vIdx = 0;
    if (srcs.length > 1) {
      const prev = variantCursor[key] || 0;
      vIdx = (prev + 1 + (Math.random() < 0.35 ? 1 : 0)) % srcs.length;
      variantCursor[key] = vIdx;
    }
    const src = srcs[vIdx];
    const gainVal = Math.max(0, Math.min(1, vol * mixScale * sfxMasterVol));
    const rate = pitch > 0 ? pitch : (JITTER_KEYS.has(key) ? (0.93 + Math.random() * 0.14) : 1.0);
    const clampedRate = Math.max(0.65, Math.min(1.6, rate));

    if (useHtmlFallback) {
      playHtmlFallback(src, gainVal, clampedRate);
      return;
    }

    const cached = bufferCache.get(src);
    if (cached) {
      playBuffer(cached, gainVal, clampedRate);
      return;
    }
    const reqTs = now;
    decodeSfx(src).then((buf) => {
      if (buf && !muted && performance.now() - reqTs < 140) {
        playBuffer(buf, gainVal, clampedRate);
      }
    });
  }

  function ensureBgmEl() {
    if (!bgmEl) {
      bgmEl = new Audio();
      bgmEl.loop = true;
      bgmEl.preload = 'auto';
      // Detect iOS Safari read-only HTMLAudioElement.volume once
      try {
        bgmEl.volume = 0.5;
        canControlHtmlVol = Math.abs(bgmEl.volume - 0.5) < 0.05;
      } catch (_) {
        canControlHtmlVol = false;
      }
    }
    return bgmEl;
  }

  function cancelBgmFade() {
    if (bgmFadeRaf) {
      cancelAnimationFrame(bgmFadeRaf);
      bgmFadeRaf = 0;
    }
  }

  function startTrackOnSingleBgm(key, src, token) {
    const el = ensureBgmEl();
    if (token !== bgmToken || muted) return;
    try { el.pause(); } catch (_) {}
    bgmElKey = key;
    el.src = src;
    el.loop = true;
    try { el.currentTime = 0; } catch (_) {}

    if (!canControlHtmlVol) {
      // iOS Safari: volume is read-only; switch cleanly with zero rAF fade loop
      const p = el.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
      return;
    }

    el.volume = 0.02;
    const p = el.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});

    const fadeInStart = performance.now();
    const fadeInMs = 360;
    const stepIn = (now) => {
      if (token !== bgmToken || muted || bgmElKey !== key) {
        bgmFadeRaf = 0;
        return;
      }
      const t = Math.min(1, (now - fadeInStart) / fadeInMs);
      el.volume = Math.max(0.01, bgmMasterVol * t);
      if (t < 1) {
        bgmFadeRaf = requestAnimationFrame(stepIn);
      } else {
        bgmFadeRaf = 0;
      }
    };
    bgmFadeRaf = requestAnimationFrame(stepIn);
  }

  function playBgm(key) {
    currentBgmKey = key;
    if (muted || !unlocked) return;
    const src = BGM_PATHS[key];
    if (!src) return;
    const el = ensureBgmEl();
    if (bgmElKey === key) {
      if (el.paused && !document.hidden) {
        if (canControlHtmlVol) el.volume = bgmMasterVol;
        el.play().catch(() => {});
      }
      return;
    }

    cancelBgmFade();
    const token = ++bgmToken;

    // On iOS (read-only volume) or when nothing is currently playing: switch immediately on the single element
    if (!canControlHtmlVol || !bgmElKey || el.paused) {
      startTrackOnSingleBgm(key, src, token);
      return;
    }

    // Smooth time-based fade-out on the single BGM element before switching src (never leaks old tracks!)
    const startVol = el.volume;
    const fadeOutStart = performance.now();
    const fadeOutMs = 180;
    const stepOut = (now) => {
      if (token !== bgmToken || muted) {
        bgmFadeRaf = 0;
        return;
      }
      const t = Math.min(1, (now - fadeOutStart) / fadeOutMs);
      el.volume = Math.max(0, startVol * (1 - t));
      if (t < 1) {
        bgmFadeRaf = requestAnimationFrame(stepOut);
      } else {
        bgmFadeRaf = 0;
        startTrackOnSingleBgm(key, src, token);
      }
    };
    bgmFadeRaf = requestAnimationFrame(stepOut);
  }

  function toggleMute() {
    muted = !muted;
    cancelBgmFade();
    if (bgmEl) {
      if (muted) {
        try { bgmEl.pause(); } catch (_) {}
      } else if (unlocked && currentBgmKey) {
        if (bgmElKey === currentBgmKey) {
          if (canControlHtmlVol) bgmEl.volume = bgmMasterVol;
          bgmEl.play().catch(() => {});
        } else {
          playBgm(currentBgmKey);
        }
      }
    }
    return muted;
  }

  function setBgmVolume(v) {
    bgmMasterVol = Math.max(0, Math.min(0.6, v));
    if (bgmEl && !muted && canControlHtmlVol) bgmEl.volume = bgmMasterVol;
  }

  function setSfxVolume(v) {
    sfxMasterVol = Math.max(0, Math.min(1.5, v));
  }

  // Pause BGM cleanly when mobile browser goes to background
  document.addEventListener('visibilitychange', () => {
    if (!bgmEl) return;
    if (document.hidden) {
      cancelBgmFade();
      try { bgmEl.pause(); } catch (_) {}
    } else if (!muted && unlocked && currentBgmKey) {
      if (bgmElKey === currentBgmKey) {
        if (canControlHtmlVol) bgmEl.volume = bgmMasterVol;
        bgmEl.play().catch(() => {});
      } else {
        playBgm(currentBgmKey);
      }
    }
  });

  return {
    unlock,
    playSfx,
    playBgm,
    toggleMute,
    setBgmVolume,
    setSfxVolume,
    isMuted: () => muted,
  };
})();
