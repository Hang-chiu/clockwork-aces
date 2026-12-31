(() => {
  "use strict";
  const { PAL, PILOTS, TECHS, PLUGINS, BASE_UPGRADES, BOSSES, CHAPTERS, Meta } = window.CA_DATA;
  const { AudioSys } = window.CA_AUDIO;
  const { drawAircraft3D, drawCell, inkPanel, inkLabel, drawSkinAura, roundRectPath } = window.CA_ART;
  const FEEL = window.CA_FEEL || null;
  const PERF = window.CA_PERF || null;
  const DAILY = window.CA_DAILY || null;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.random() * (b - a);

  const ENEMY_TYPES = [
    { id: "grunt",     name: "發條斥候", index: 0, hp: 2,  r: 22, speed: 128, score: 120, color: "#d94e34", large: false },
    { id: "bat",       name: "夜蝠滑翔", index: 1, hp: 2,  r: 21, speed: 145, score: 140, color: "#9b59ff", large: false },
    { id: "bomber",    name: "發條圓桶", index: 2, hp: 6,  r: 27, speed: 78,  score: 260, color: "#eab43d", large: true  },
    { id: "dragonfly", name: "蒼穹蜻蜓", index: 3, hp: 4,  r: 24, speed: 95,  score: 200, color: "#5ce1ff", large: false },
    { id: "teapot",    name: "粉紋茶壺", index: 4, hp: 5,  r: 25, speed: 84,  score: 240, color: "#ff7cb8", large: false },
    { id: "warden",    name: "鋼鐵騎士", index: 5, hp: 10, r: 31, speed: 62,  score: 380, color: "#6d8c4d", large: true  },
  ];

  // 14-segment Lucky Wheel prize pool (weapons, plugins, heals & points)
  const WHEEL_PRIZES = [
    { id: "tesla",     kind: "tech",   icon: "⚡", label: "特斯拉電球" },
    { id: "heal",      kind: "heal",   icon: "❤️", label: "生命+1 & 護盾" },
    { id: "orbit",     kind: "tech",   icon: "🪐", label: "迴轉行星" },
    { id: "hourglass", kind: "plugin", icon: "⏳", label: "發條沙漏" },
    { id: "fireworks", kind: "tech",   icon: "🎆", label: "追蹤煙花" },
    { id: "fuel",      kind: "plugin", icon: "🧪", label: "高能燃料" },
    { id: "bouncer",   kind: "tech",   icon: "🔮", label: "彈射電球" },
    { id: "armor",     kind: "plugin", icon: "🛡️", label: "防護裝甲" },
    { id: "airstrike", kind: "tech",   icon: "✈️", label: "精準空襲" },
    { id: "pinkstar",  kind: "plugin", icon: "🌟", label: "粉星核心" },
    { id: "spread",    kind: "core",   icon: "💥", label: "多向散彈" },
    { id: "rapid",     kind: "core",   icon: "⚡", label: "射速增壓" },
    { id: "power",     kind: "core",   icon: "🔺", label: "彈頭鍛造" },
    { id: "jackpot",   kind: "pts",    icon: "💰", label: "+500 積分" },
  ];

  const G = {
    state: "intro", // intro, menu, story, cutscene, hangar, shop, achievements, playing, paused, levelup, wheel, results
    mode: "challenge", // challenge | story
    chapterId: 1,
    introT: 0,
    time: 0,
    skyY: 0,
    wave: 1,
    waveMax: 999,
    killsWave: 0,
    killGoal: 10,
    score: 0,
    combo: 0,
    comboT: 0,
    closePopCd: 0,
    grazeFlashT: 0,
    comboMilestoneT: 0,
    comboMilestoneText: "",
    pinks: 0,
    graze: 0,
    bulletTimeT: 0,
    bulletTimeCd: 0,
    squadSeq: 0,
    squadCounts: Object.create(null),
    formIdx: 0,
    hitsTaken: 0,
    bossActive: false,
    bossNum: 0,
    shake: 0,
    flash: 0,
    flashColor: "255,220,120",
    hitStop: 0,
    ultCharge: 0,
    ultReady: false,
    ultActiveT: 0,
    ultKind: null,
    ultFx: null,
    ultSlowT: 0,
    lastStunt: null,
    ultCutin: null,
    partnerId: "joey",
    partnerCharge: 0.5,
    partnerActiveT: 0,
    partnerShotCd: 0,
    switchBannerT: 0,
    alertBannerT: 0,
    alertLabel: "",
    clearBannerT: 0,
    chalkBannerT: 0,
    chalkTitle: "",
    chalkSub: "",
    pinkShotSeq: 0,
    pinkStarCd: 7.5,
    crateSpawned: false,
    eliteAlerted: false,
    midBossDone: false,
    midBossNum: 0,
    lastHit: null,
    ultsUsed: 0,
    bombsUsed: 0,
    bossesKilled: 0,
    ultReadyBannerT: 0,
    runPilotId: null,
    savedPilot: null,
    dailySpec: null,
    openingT: 0,
    draft: null,
    draftKind: "xp",
    draftRerolls: 1,
    wheel: null,
    results: null,
    cutscene: null,
    bombSeq: null,
    pendingNext: null,
  };

  function resetPixiCam() {
    const PX = typeof window !== "undefined" ? window.CA_PIXI : null;
    if (PX && typeof PX.resetCam === "function") PX.resetCam();
  }

  function resetRunFx() {
    G.pendingNext = null;
    G.hitStop = 0;
    G.clearBannerT = 0;
    G.bombSeq = null;
    G.chalkBannerT = 0;
    G.alertBannerT = 0;
    G.switchBannerT = 0;
    G.ultCutin = null;
    G.ultActiveT = 0;
    G.shake = 0;
    G.flash = 0;
    G.closePopCd = 0;
    G.grazeFlashT = 0;
    G.comboMilestoneT = 0;
    G.comboMilestoneText = "";
    resetPixiCam();
  }

  let W = 430, H = 860, sc = 1;
  let player = null;
  let bullets = [], ebullets = [], enemies = [], crates = [], drops = [], particles = [], texts = [];
  let techOrbs = [], airstrikes = [], bombDrops = [];
  // Render-side event bus (consumed by the PixiJS FX layer each frame)
  const events = [];
  function emit(t, o) { if (events.length < 400) events.push(Object.assign({ t }, o)); }

  function setViewport(w, h) {
    W = Math.max(320, w); H = Math.max(480, h);
    sc = clamp(Math.min(W / 430, H / 820), 0.78, 1.45);
  }

  function newPlayer() {
    const pf = Meta.pilotDef();
    const lv = Meta.pilotLevel(pf.id);
    const maxLives = 3 + (pf.id === "vincent" ? 1 : 0);
    const maxY = FEEL ? FEEL.playerMaxY(H, sc) : H - 122 * sc;
    return {
      x: W / 2, y: Math.min(H - 140 * sc, maxY), r: 16 * sc,
      lives: maxLives, maxLives,
      shield: pf.id === "vincent" ? 2 : 1,
      bombs: 3,
      invuln: 1.5,
      spread: pf.id === "elsa" ? 1 : 0,
      rapid: 0,
      power: 0,
      wings: 0,
      draftSeq: 0,
      nextWingDraft: 0,
      xp: 0, xpGoal: 110, runLv: 1,
      dmgBase: (1.5 + (lv - 1) * 0.35) * pf.dmgMul,
      tech: { tesla: 0, orbit: 0, fireworks: 0, bouncer: 0, airstrike: 0 },
      plugins: { hourglass: 0, armor: 0, fuel: 0, pinkstar: 0 },
      evos: {},
      techCd: { tesla: 0.6, fireworks: 0.8, bouncer: 0.7, airstrike: 1.5 },
      orbitA: 0,
      fireCd: 0, wingCd: 0,
      absorbing: false, hasDragged: false,
      bank: 0, prevX: W / 2,
      stunts: 0, frenzyT: 0, focusT: 0, wingShieldT: 0,
    };
  }

  function restoreSavedPilot() {
    if (G.savedPilot) {
      Meta.selectedPilot = G.savedPilot;
      G.savedPilot = null;
    }
  }

  function startRun(mode = "challenge", chapterId = 1, skipCutscene = false) {
    const ch = CHAPTERS.find((c) => c.id === chapterId) || CHAPTERS[0];
    resetRunFx();
    restoreSavedPilot();
    if (mode === "story" && !skipCutscene) {
      G.mode = "story"; G.chapterId = ch.id;
      G.cutscene = { ch, idx: 0, t: 0 };
      G.state = "cutscene";
      AudioSys.comicPanel();
      return;
    }
    G.mode = mode;
    G.chapterId = ch.id;
    G.state = "playing";
    G.time = 0; G.wave = 1; G.waveMax = mode === "story" ? ch.waves : (mode === "daily" ? 5 : 999);
    G.midBossNum = 0; G.lastHit = null; G.ultsUsed = 0; G.bombsUsed = 0; G.bossesKilled = 0;
    G.ultReadyBannerT = 0; G.openingT = 0; G.dailySpec = null; G.runPilotId = Meta.selectedPilot;
    if (mode === "daily" && DAILY) {
      const spec = DAILY.todaySpec();
      G.dailySpec = spec;
      G.savedPilot = Meta.selectedPilot;
      Meta.selectedPilot = spec.pilotId;
      G.runPilotId = spec.pilotId;
      DAILY.ensureToday();
    }
    G.killsWave = 0; G.killGoal = 8; G.score = 0; G.combo = 0; G.comboT = 0;
    G.closePopCd = 0; G.grazeFlashT = 0; G.comboMilestoneT = 0; G.comboMilestoneText = "";
    G.pinks = 0; G.graze = 0; G.bulletTimeT = 0; G.bulletTimeCd = 0;
    G.squadSeq = 0; G.squadCounts = Object.create(null); G.formIdx = 0;
    G.hitsTaken = 0; G.bossActive = false; G.bossNum = 0;
    G.shake = 0; G.flash = 0; G.hitStop = 0;
    G.ultCharge = 0.28; G.ultReady = false; G.ultActiveT = 0; G.ultCutin = null;
    G.ultKind = null; G.ultFx = null; G.ultSlowT = 0; G.lastStunt = null;
    const pids = PILOTS.map((p) => p.id);
    G.partnerId = pids[(pids.indexOf(Meta.selectedPilot) + 1) % pids.length];
    G.partnerCharge = 0.5; G.partnerActiveT = 0; G.partnerShotCd = 0;
    G.switchBannerT = 0; G.alertBannerT = 0; G.clearBannerT = 0;
    G.pinkShotSeq = 0; G.pinkStarCd = 7.5; G.midBossDone = false;
    G.draft = null; G.wheel = null; G.results = null; G.bombSeq = null; G.pendingNext = null;
    bullets = []; ebullets = []; enemies = []; crates = []; drops = []; particles = []; texts = [];
    techOrbs = []; airstrikes = []; bombDrops = [];
    player = newPlayer();
    AudioSys.init(); AudioSys.wake(); AudioSys.syncBoss(false);
    startWave(1);
  }

  function startWave(n) {
    G.wave = n;
    G.killsWave = 0;
    G.crateSpawned = false;
    G.eliteAlerted = false;
    G.spawnTimer = 0.85;
    G.waveT = 0;
    const storyLike = G.mode === "story" || G.mode === "daily";
    const isFinalBoss = storyLike ? n >= G.waveMax : n % 5 === 0;
    const isMidBoss = !isFinalBoss && ((storyLike && n === Math.ceil(G.waveMax / 2)) || (G.mode === "challenge" && n % 5 === 3 && n >= 3));
    if (isFinalBoss) {
      G.bossActive = true;
      G.bossNum++;
      const finaleKind = G.mode === "story"
        ? CHAPTERS[G.chapterId - 1].bossKind
        : G.mode === "daily" && G.dailySpec
          ? G.dailySpec.bossKind
          : (G.bossNum - 1) % BOSSES.length;
      spawnBoss(finaleKind, false);
    } else if (isMidBoss) {
      G.bossActive = true;
      G.midBossDone = false;
      G.midBossNum++;
      const midKind = G.mode === "daily" && G.dailySpec
        ? (G.dailySpec.bossKind + 3) % BOSSES.length
        : (G.midBossNum - 1) % BOSSES.length;
      spawnBoss(midKind, true);
    } else {
      G.bossActive = false;
      G.killGoal = G.mode === "story" || G.mode === "daily"
        ? Math.min(16, 6 + n + Math.floor((G.chapterId || 1) / 4))
        : Math.min(26, 7 + n * 2);
      const ch = CHAPTERS[G.chapterId - 1];
      G.chalkBannerT = 1.35;
      G.chalkTitle = G.mode === "story" ? (ch.code + " · 第 " + n + "/" + G.waveMax + " 波") : G.mode === "daily" ? ("每日挑戰 · 第 " + n + "/" + G.waveMax + " 波") : ("第 " + n + " 波");
      G.chalkSub = G.mode === "story" ? ch.title : G.mode === "daily" ? (G.dailySpec ? G.dailySpec.bossName : "DAILY ACE RUN") : "ENDLESS CLOUDIA SKY";
      AudioSys.comicPanel();
    }
  }

  function spawnBoss(kind, isMini = false) {
    const def = BOSSES[kind % BOSSES.length];
    const ch = (G.mode === "story" && !isMini) ? CHAPTERS[G.chapterId - 1] : null;
    const barks = (ch && ch.bossBarks && ch.bossBarks.length === 3) ? ch.bossBarks : null;
    const dps = player ? player.dmgBase : 1.5;
    const pilotScale = clamp(dps / 1.5, 0.92, 1.28);
    const hpBase = isMini
      ? Math.round((96 + G.wave * 18) * pilotScale)
      : Math.round((240 + G.wave * 42 + G.bossNum * 80) * clamp(dps / 1.5, 0.95, 1.18));
    ebullets = [];
    enemies = enemies.filter((e) => e.type === "boss");
    enemies.push({
      type: "boss", isMini, kind: def.kind, index: def.kind, name: isMini ? ("中魔王 · " + def.name) : def.name, score: 3500,
      x: W / 2, y: -110 * sc, targetY: 122 * sc, r: (isMini ? 42 : 56) * sc,
      hp: hpBase, maxhp: hpBase, color: def.color, core: def.core,
      entering: true, enterT: 0, rage: 0, phaseArmorT: 0, flash: 0, t: 0,
      chargeT: 0, chargeMax: 0, shotCd: 1.1, dir: 1, bank: 0,
      atkSeq: 0, pattern: "", patternLog: [], telegraph: null, moveKind: def.kind,
      homeX: W / 2, homeY: 122 * sc, lungeT: 0, orbitA: 0, burnT: 0,
      barks,
      barkText: isMini ? "休想通過這關！" : ((barks && barks[0]) || def.taunt), barkT: 3.2, dead: false,
    });
    G.alertBannerT = 1.1;
    G.alertLabel = isMini ? "MINI BOSS INCOMING!" : "WARNING · STAGE BOSS!";
    emit("bossEnter", { mini: isMini });
    AudioSys.alertSiren();
    AudioSys.bossEnter();
    AudioSys.syncBoss(!isMini);
  }

  function spawnEnemy(def, x, y, opts = {}) {
    const hpScale = (1 + (G.wave - 1) * 0.22 + (G.mode === "story" ? (G.chapterId - 1) * 0.25 : 0)) * (opts.hpMul || 1);
    const hp = Math.max(1, Math.round(def.hp * hpScale));
    if (opts.squadId != null) G.squadCounts[opts.squadId] = (G.squadCounts[opts.squadId] || 0) + 1;
    enemies.push({
      type: def.id, index: def.index, name: def.name, large: def.large,
      x: x ?? rand(44 * sc, W - 44 * sc), y: y ?? -36 * sc,
      targetY: opts.targetY ?? rand(95 * sc, 230 * sc),
      r: def.r * sc, hp, maxhp: hp, speed: def.speed * sc, score: def.score, color: def.color,
      t: opts.phaseOffset ?? rand(0, 6), phase: "enter", shotCd: opts.shotCd ?? rand(0.9, 1.8), chargeT: 0, chargeMax: 0,
      laserAng: Math.PI / 2, burstLeft: 0, burstCd: 0,
      squadId: opts.squadId ?? null, flankDir: opts.flankDir || 0,
      diveAllowed: opts.dive !== undefined ? opts.dive : def.id === "bat",
      diveTelegraphT: 0, dived: false, diveVx: 0, diveVy: 0,
      flash: 0, bank: 0, prevX: x || W / 2, orbitCd: 0, dead: false,
    });
  }

  function spawnFormation(forcedKind = null) {
    const pool = ["v_wedge", "pincer", "sine_train", "escort", "sniper_pair", "diver_rush"];
    const unlocked = G.wave <= 1 && G.chapterId === 1 ? 3 : pool.length;
    const kind = forcedKind || pool[G.formIdx % unlocked];
    G.formIdx++;
    const sid = ++G.squadSeq;
    const byId = (id) => ENEMY_TYPES.find((t) => t.id === id) || ENEMY_TYPES[0];
    const cx = rand(W * 0.30, W * 0.70);

    if (kind === "v_wedge") {
      const def = byId("grunt");
      for (let i = -2; i <= 2; i++) {
        spawnEnemy(def, clamp(cx + i * 44 * sc, 36 * sc, W - 36 * sc), (-42 - Math.abs(i) * 34) * sc, {
          squadId: sid, targetY: (125 + Math.abs(i) * 20) * sc, phaseOffset: 0, shotCd: 1.0 + Math.abs(i) * 0.25,
        });
      }
    } else if (kind === "pincer") {
      const def = byId(G.wave >= 2 ? "teapot" : "bat");
      for (let i = 0; i < 2; i++) {
        spawnEnemy(def, 44 * sc, (-40 - i * 56) * sc, { squadId: sid, flankDir: 1, targetY: (118 + i * 48) * sc, dive: false });
        spawnEnemy(def, W - 44 * sc, (-40 - i * 56) * sc, { squadId: sid, flankDir: -1, targetY: (118 + i * 48) * sc, dive: false });
      }
    } else if (kind === "sine_train") {
      const def = byId(G.wave >= 3 ? "dragonfly" : "grunt");
      for (let i = 0; i < 5; i++) {
        spawnEnemy(def, clamp(W * 0.5, 48 * sc, W - 48 * sc), (-36 - i * 48) * sc, {
          squadId: sid, targetY: (110 + (i % 2) * 36) * sc, phaseOffset: i * 0.55,
        });
      }
    } else if (kind === "escort") {
      const heavy = byId(G.wave >= 4 ? "warden" : "bomber");
      const guard = byId(G.wave >= 3 ? "teapot" : "grunt");
      spawnEnemy(heavy, cx, -58 * sc, { squadId: sid, targetY: 138 * sc });
      spawnEnemy(guard, clamp(cx - 58 * sc, 38 * sc, W - 38 * sc), -38 * sc, { squadId: sid, targetY: 168 * sc });
      spawnEnemy(guard, clamp(cx + 58 * sc, 38 * sc, W - 38 * sc), -38 * sc, { squadId: sid, targetY: 168 * sc });
      if (!G.eliteAlerted && G.wave >= 2) {
        G.eliteAlerted = true; G.alertBannerT = 0.95; G.alertLabel = "ELITE INCOMING!"; AudioSys.alertSiren();
      }
    } else if (kind === "sniper_pair") {
      const sn = byId("dragonfly");
      spawnEnemy(sn, W * 0.24, -44 * sc, { squadId: sid, targetY: 122 * sc, shotCd: 0.75 });
      spawnEnemy(sn, W * 0.76, -44 * sc, { squadId: sid, targetY: 122 * sc, shotCd: 1.05 });
    } else {
      const bt = byId("bat");
      for (const ox of [-72, 0, 72]) {
        spawnEnemy(bt, clamp(cx + ox * sc, 38 * sc, W - 38 * sc), (-36 - Math.abs(ox) * 0.35) * sc, {
          squadId: sid, targetY: 136 * sc, dive: true,
        });
      }
    }
    return sid;
  }

  function shootEnemyBullet(x, y, ang, spd, opts = {}) {
    if (ebullets.length >= (G.bossActive ? 420 : 150)) return;
    let pink = Boolean(opts.pink);
    if (!pink && !opts.noPink) {
      G.pinkShotSeq++;
      const pinkEvery = G.time < 50 ? 3 : 5;
      if (G.pinkShotSeq % pinkEvery === 0) pink = true;
    }
    const b = {
      x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
      r: (opts.r || (pink ? 7.2 : 5.8)) * sc,
      pink, heartPink: pink && G.pinkShotSeq % 20 === 0, pinkStar: Boolean(opts.pinkStar),
      style: pink ? "pinkOrb" : (opts.style || "fireball"),
      color: pink ? PAL.PINK : (opts.color || "#ff6242"),
      age: 0, life: opts.life || 7, dead: false,
    };
    if (b.heartPink) b.r = Math.max(b.r, 8.6 * sc);
    ebullets.push(b);
    return b;
  }

  function explode(x, y, color, count = 12, radius = 26 * sc) {
    const pCap = PERF ? PERF.particleCap() : 300;
    for (let i = 0; i < count && particles.length < pCap; i++) {
      const a = rand(0, TAU);
      const fx = i === 0 ? "burst" : i === 1 && count >= 12 ? "shock" : i <= 5 && count >= 10 ? "puff" : "spark";
      const sp = fx === "burst" || fx === "shock" ? 0 : fx === "puff" ? rand(35, 95) * sc : rand(120, 290) * sc;
      const life = fx === "puff" ? 0.52 : fx === "shock" ? 0.36 : 0.28;
      particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, fx, angle: a,
        size: fx === "shock" ? radius * 2.1 : fx === "burst" ? radius * 1.1 : fx === "puff" ? rand(9, 16) * sc : rand(2.5, 4.5) * sc,
        life, max: life, color: fx === "spark" ? (i % 2 ? "#ffe066" : color) : color,
      });
    }
  }

  function dmgMult() {
    if (!player) return 1;
    const fuel = 1 + (player.plugins.fuel || 0) * 0.16;
    const ult = G.ultActiveT > 0 ? 1.35 : 1;
    const focus = player.focusT > 0 ? 1.25 : 1;
    return player.dmgBase * fuel * ult * focus * (1 + player.power * 0.25);
  }

  function checkEvos() {
    if (!player) return;
    for (const [wid, def] of Object.entries(TECHS)) {
      if (!player.evos[wid] && player.tech[wid] >= 3 && player.plugins[def.pairPlugin] > 0) {
        player.evos[wid] = true;
        Meta.incStat("evos", 1);
        AudioSys.evoFanfare();
        G.flash = 0.4; G.flashColor = "255,215,90"; G.shake = 10;
        explode(player.x, player.y, "#ffd34d", 24, 52 * sc);
        texts.push({ x: player.x, y: player.y - 46 * sc, text: "★ EVO " + def.evoName + "!", comic: true, life: 1.5, max: 1.5, color: "#ffd34d", vy: -26 });
      }
    }
  }

  function absorbPink(b) {
    b.dead = true;
    emit("absorb", { x: b.x, y: b.y, heart: !!b.heartPink, star: !!b.pinkStar });
    G.pinks++;
    G.combo++; G.comboT = 3.0;
    Meta.incStat("pinks", 1);
    const hg = 1 + (player.plugins.hourglass || 0) * 0.18;
    const gain = (b.heartPink ? 0.22 : 0.13) * hg;
    const wasReady = G.ultReady;
    G.ultCharge = Math.min(1, G.ultCharge + gain);
    if (G.ultCharge >= 1) {
      G.ultReady = true;
      if (!wasReady) { G.ultReadyBannerT = 1.35; AudioSys.ultReady(); }
    }
    G.partnerCharge = Math.min(1, G.partnerCharge + gain * 1.15);
    G.score += Math.round((b.heartPink ? 160 : 80) * (1 + Math.min(4, G.combo * 0.1)));
    gainXp(b.heartPink ? 28 : 14);
    AudioSys.pinkAbsorb(G.combo + (b.heartPink ? 3 : 0));
    explode(player.x, player.y - 8 * sc, b.heartPink ? "#ffd34d" : PAL.PINK, 9, 18 * sc);

    // Pilot Stunt Counter-Attack
    player.stunts++;
    const pf = Meta.pilotDef();
    const sdmg = dmgMult() * (b.heartPink ? 2.4 : 1.5);
    fireAbsorbStunt(pf, sdmg);
    if (b.heartPink) {
      player.frenzyT = Math.max(player.frenzyT, 2.0);
      texts.push({ x: player.x, y: player.y - 38 * sc, text: "♥ 愛心超載反擊!", comic: true, life: 0.85, max: 0.85, color: "#ffd34d", vy: -40 });
    }
  }

  function gainXp(amt) {
    if (!player || G.state !== "playing" || G.clearBannerT > 0) return;
    player.xp += amt;
    if (player.xp >= player.xpGoal) {
      player.xp -= player.xpGoal;
      player.runLv++;
      player.xpGoal = Math.round(player.xpGoal * 1.32 + 45);
      openDraft("xp");
    }
  }

  function applyCardChoice(card) {
    if (!player || !card) return;
    Meta.incStat("drafts", 1);
    if (card.kind === "weapon" || card.kind === "tech") {
      player.tech[card.id] = Math.min(3, (player.tech[card.id] || 0) + 1);
    } else if (card.kind === "plugin") {
      player.plugins[card.id] = Math.min(3, (player.plugins[card.id] || 0) + 1);
      if (card.id === "armor") player.shield = Math.min(3, player.shield + 1);
    } else if (card.kind === "heal") {
      player.lives = Math.min(player.maxLives, player.lives + 1);
      player.shield = Math.min(3, player.shield + 1);
    } else if (card.kind === "pts") {
      const pts = card.pts != null ? card.pts : (card.id === "jackpot" ? 500 : 300);
      Meta.points += pts;
      if (card.score) G.score += card.score;
      Meta.save();
    } else if (card.apply) {
      card.apply(player);
    }
    if (card.id === "wing") {
      player.nextWingDraft = Math.max(player.nextWingDraft || 0, (player.draftSeq || 0) + 3);
    }
    checkEvos();
  }

  function buildDraftPool() {
    player.draftSeq = (player.draftSeq || 0) + 1;
    const pool = [];
    for (const t of Object.values(TECHS)) {
      if ((player.tech[t.id] || 0) < 3) pool.push({ id: t.id, kind: "weapon", icon: t.icon, name: t.name, pairId: t.pairPlugin });
    }
    for (const pl of Object.values(PLUGINS)) {
      if ((player.plugins[pl.id] || 0) < 3) pool.push({ id: pl.id, kind: "plugin", icon: pl.icon, name: pl.name, pairId: pl.pairWeapon });
    }
    for (const b of BASE_UPGRADES) {
      if (b.id === "wing" && player.draftSeq < (player.nextWingDraft || 0)) continue;
      if (b.cap(player)) pool.push(b);
    }
    const pick = [];
    while (pick.length < 3 && pool.length) {
      pick.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    }
    if (pick.some((c) => c.id === "wing")) {
      player.nextWingDraft = Math.max(player.nextWingDraft || 0, player.draftSeq + 2);
    }
    while (pick.length < 3) pick.push({ id: "bonus", kind: "pts", icon: "✨", name: "雲海補給金", pts: 300, score: 300, desc: "立即獲得 +300 積分＋分數" });
    return pick;
  }

  function openDraft(kind = "xp") {
    G.draftKind = kind;
    G.draftRerolls = 1;
    G.draft = buildDraftPool();
    G.state = "levelup";
    AudioSys.comicPanel();
  }

  function pickDraft(idx) {
    if (!G.draft || !G.draft[idx]) return;
    applyCardChoice(G.draft[idx]);
    AudioSys.uiClick("confirm");
    G.draft = null;
    G.state = "playing";
    player.invuln = Math.max(player.invuln, 0.8);
    if (G.draftKind === "midboss" || G.draftKind === "boss") {
      G.bossActive = false;
      startWave(G.wave + 1);
    }
  }

  function rerollDraft() {
    if (!G.draft || G.draftRerolls <= 0) return;
    G.draftRerolls--;
    G.draft = buildDraftPool();
    AudioSys.uiClick("confirm");
  }

  function openLuckyWheel() {
    Meta.incStat("wheels", 1);
    G.wheel = {
      angle: 0, speed: 14, spinning: true, spinT: 0, dur: 2.2,
      rewards: [], targetCount: 2, winFlash: 0, done: false,
      lastSeg: -1,
    };
    G.state = "wheel";
    AudioSys.comicPanel();
  }

  function spinOrCollectWheel(skip = false) {
    const w = G.wheel;
    if (!w) return;
    if (w.done) {
      for (const rw of w.rewards) {
        if (rw.kind === "tech" || rw.kind === "plugin" || rw.kind === "heal" || rw.kind === "pts") applyCardChoice(rw);
        else { const bu = BASE_UPGRADES.find((b) => b.id === rw.id); if (bu) applyCardChoice(bu); }
      }
      G.wheel = null;
      G.bossActive = false;
      G.state = "playing";
      player.invuln = Math.max(player.invuln, 0.9);
      startWave(G.wave + 1);
      return;
    }
    if (skip && w.spinning) {
      w.spinT = w.dur;
      w.spinning = false;
      while (w.rewards.length < w.targetCount) {
        const seg = Math.floor(Math.random() * WHEEL_PRIZES.length);
        w.rewards.push(WHEEL_PRIZES[seg]);
      }
      w.done = true;
      AudioSys.wheelWin();
    }
  }

  function triggerSwitch() {
    if (!player || G.state !== "playing" || G.partnerCharge < 1) return false;
    G.partnerCharge = 0;
    G.partnerActiveT = 4.2;
    G.switchBannerT = 0.95;
    emit("switch", { x: player.x, y: player.y });
    player.invuln = Math.max(player.invuln, 0.95);
    Meta.incStat("switches", 1);
    for (const b of ebullets) {
      if (Math.hypot(b.x - player.x, b.y - player.y) <= 105 * sc) {
        b.dead = true;
        explode(b.x, b.y, "#ffd34d", 4, 12 * sc);
      }
    }
    G.shake = Math.max(G.shake, 7);
    G.flash = 0.25; G.flashColor = "255,220,120";
    AudioSys.switchStinger();
    return true;
  }

  function clearUltState() {
    G.ultActiveT = 0;
    G.ultKind = null;
    G.ultFx = null;
    G.ultSlowT = 0;
    G.ultCutin = null;
  }

  function nearestFoe() {
    return enemies.find((e) => !e.dead && e.type === "boss") || enemies.find((e) => !e.dead) || null;
  }

  function fireAbsorbStunt(pf, sdmg) {
    G.lastStunt = pf.id;
    if (pf.id === "elsa") {
      player.frenzyT = Math.max(player.frenzyT, 3.2);
      texts.push({ x: player.x, y: player.y - 38 * sc, text: "★ 狂熱交叉!", comic: true, life: 0.7, max: 0.7, color: "#8ee6ff", vy: -32 });
      return;
    }
    if (pf.id === "joey") {
      if (player.stunts % 3 !== 0) return;
      for (const s of [-1, 1]) {
        bullets.push({
          x: player.x + s * 14 * sc, y: player.y, vx: s * 180 * sc, vy: -580 * sc,
          r: 7 * sc, dmg: sdmg * 1.2, pierce: 2, hom: true, style: "rocket", tint: "#ffd34d",
          life: 2.5, stunt: "joey-drill",
        });
      }
      texts.push({ x: player.x, y: player.y - 38 * sc, text: "★ 雙鑽反擊!", comic: true, life: 0.75, max: 0.75, color: "#ffd34d", vy: -32 });
      return;
    }
    if (pf.id === "ace") {
      for (const off of [-0.34, 0, 0.34]) {
        const a = -Math.PI / 2 + off;
        bullets.push({
          x: player.x, y: player.y - 14 * sc, vx: Math.cos(a) * 540 * sc, vy: Math.sin(a) * 540 * sc,
          r: 8.2 * sc, dmg: sdmg * 1.05, pierce: 0, explode: true, explodeR: 46 * sc,
          style: "flame", tint: "#ff7a3a", life: 1.8, stunt: "ace-fireball",
        });
      }
      texts.push({ x: player.x, y: player.y - 38 * sc, text: "★ 爆燃火球!", comic: true, life: 0.75, max: 0.75, color: "#ff7a3a", vy: -32 });
      return;
    }
    if (pf.id === "phoenix") {
      bullets.push({
        x: player.x, y: player.y - 18 * sc, vx: 0, vy: -420 * sc,
        r: 16 * sc, dmg: sdmg * 1.35, pierce: 4, burn: 2.4, style: "flame", tint: "#ff6b3d",
        life: 1.6, stunt: "phoenix-burn",
      });
      for (const e of enemies) {
        if (!e.dead && Math.abs(e.x - player.x) <= 54 * sc && e.y < player.y) {
          e.burnT = Math.max(e.burnT || 0, 2.4);
          damageEnemy(e, sdmg * 0.7, e.x, e.y);
        }
      }
      explode(player.x, player.y - 28 * sc, "#ff6b3d", 14, 36 * sc);
      texts.push({ x: player.x, y: player.y - 38 * sc, text: "★ 鳳凰焚燒!", comic: true, life: 0.75, max: 0.75, color: "#ffae42", vy: -32 });
      return;
    }
    if (pf.id === "silvanna") {
      for (const s of [-1, 1]) {
        bullets.push({
          x: player.x + s * 10 * sc, y: player.y - 8 * sc,
          vx: s * 260 * sc, vy: -640 * sc,
          r: 11 * sc, dmg: sdmg * 1.15, pierce: 3, crescent: true,
          style: "plasma", tint: "#d5b8ff", life: 1.7, stunt: "silvanna-crescent",
        });
      }
      texts.push({ x: player.x, y: player.y - 38 * sc, text: "★ 秘法新月斬!", comic: true, life: 0.75, max: 0.75, color: "#d5b8ff", vy: -32 });
      return;
    }
    if (pf.id === "vincent") {
      player.shield = Math.min(3, player.shield + 1);
      player.invuln = Math.max(player.invuln, 0.55);
      player.wingShieldT = 1.6;
      for (const eb of ebullets) {
        if (!eb.dead && Math.hypot(eb.x - player.x, eb.y - player.y) <= 108 * sc) {
          eb.dead = true;
          explode(eb.x, eb.y, "#7effcc", 3, 10 * sc);
        }
      }
      texts.push({ x: player.x, y: player.y - 38 * sc, text: "★ 風暴羽翼護盾!", comic: true, life: 0.75, max: 0.75, color: "#7effcc", vy: -32 });
    }
  }

  function spawnUltBullet(opts) {
    bullets.push(Object.assign({
      x: player.x, y: player.y - 16 * sc, r: 6.5 * sc, dmg: dmgMult(), pierce: 1,
      style: "plasma", tint: Meta.pilotDef().bulletTint, life: 2.2, ultTag: G.ultKind,
    }, opts));
  }

  function beginUltFx(kind) {
    const dur = { flare: 2.6, drills: 2.8, crimson: 2.5, helix: 3.0, arcane: 2.2, cyclone: 3.2 }[kind] || 2.4;
    G.ultKind = kind;
    G.ultActiveT = dur;
    G.ultFx = { kind, t: 0, dur, tick: 0, pulse: 0 };
    if (kind === "crimson") G.ultSlowT = dur;
    if (kind === "arcane") {
      const tgt = nearestFoe();
      G.ultFx.lockX = tgt ? tgt.x : W / 2;
      G.ultFx.lockY = tgt ? tgt.y : 140 * sc;
    }
    if (kind === "cyclone") G.ultFx.rad = 168;
    if (kind === "flare") G.ultFx.beamW = 34;
  }

  function fireUltOpener(kind) {
    const dmg = dmgMult();
    if (kind === "flare") {
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i - 4.5) * 0.18;
        spawnUltBullet({ vx: Math.cos(a) * 520 * sc, vy: Math.sin(a) * 520 * sc, r: 7.4 * sc, dmg: dmg * 1.15, pierce: 2, style: "flame", tint: "#ffd34d", life: 1.6, ultTag: "flare" });
      }
    } else if (kind === "drills") {
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI / 2 + (i - 2.5) * 0.22;
        spawnUltBullet({ vx: Math.cos(a) * 460 * sc, vy: Math.sin(a) * 460 * sc, r: 8 * sc, dmg: dmg * 1.25, pierce: 4, hom: true, style: "rocket", tint: "#ffd34d", life: 2.6, ultTag: "drills" });
      }
    } else if (kind === "crimson") {
      for (const s of [-1, 1]) {
        for (const off of [-0.42, -0.18, 0.18, 0.42]) {
          const a = -Math.PI / 2 + s * 0.12 + off;
          spawnUltBullet({ vx: Math.cos(a) * 700 * sc, vy: Math.sin(a) * 700 * sc, r: 7 * sc, dmg: dmg * 1.05, pierce: 2, style: "plasma", tint: "#ff4f7a", life: 2.0, heartShot: true, ultTag: "crimson" });
        }
      }
    } else if (kind === "helix") {
      for (const s of [-1, 1]) {
        spawnUltBullet({ vx: s * 80 * sc, vy: -380 * sc, r: 9 * sc, dmg: dmg * 1.2, pierce: 6, style: "flame", tint: "#ffae42", life: 2.8, helix: s, ultTag: "helix" });
      }
    } else if (kind === "arcane") {
      const lx = G.ultFx.lockX, ly = G.ultFx.lockY;
      for (const e of enemies) {
        if (!e.dead && Math.hypot(e.x - lx, e.y - ly) <= 120 * sc + e.r) damageEnemy(e, e.type === "boss" ? e.maxhp * 0.08 : 999, lx, ly);
      }
    } else if (kind === "cyclone") {
      player.invuln = Math.max(player.invuln, 2.6);
    }
  }

  function updateUltFx(dt) {
    if (G.ultKind === "crimson" && G.ultActiveT > 0) G.ultSlowT = G.ultActiveT;
    if (!G.ultFx || G.ultActiveT <= 0 || !player) return;
    const fx = G.ultFx;
    fx.t += dt;
    fx.tick -= dt;
    const dmg = dmgMult();
    if (fx.kind === "flare") {
      const half = (fx.beamW || 34) * sc;
      if (fx.tick <= 0) {
        fx.tick = 0.12;
        for (const e of enemies) {
          if (!e.dead && Math.abs(e.x - player.x) <= half + e.r && e.y < player.y + 8 * sc) {
            damageEnemy(e, dmg * 0.85, e.x, e.y);
          }
        }
        for (const eb of ebullets) {
          if (!eb.dead && Math.abs(eb.x - player.x) <= half + 8 * sc && eb.y < player.y) eb.dead = true;
        }
      }
      fx.pulse -= dt;
      if (fx.pulse <= 0) {
        fx.pulse = 0.38;
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU;
          spawnUltBullet({ vx: Math.cos(a) * 280 * sc, vy: Math.sin(a) * 280 * sc, r: 6.2 * sc, dmg: dmg * 0.7, pierce: 1, style: "flame", tint: "#ffe066", life: 1.1, ultTag: "flare" });
        }
      }
    } else if (fx.kind === "drills") {
      if (fx.tick <= 0) {
        fx.tick = 0.16;
        const a = -Math.PI / 2 + Math.sin(fx.t * 9) * 0.55;
        spawnUltBullet({
          x: player.x + Math.sin(fx.t * 11) * 22 * sc, y: player.y - 10 * sc,
          vx: Math.cos(a) * 500 * sc, vy: Math.sin(a) * 500 * sc,
          r: 7.6 * sc, dmg: dmg * 1.1, pierce: 3, hom: true, style: "rocket", tint: "#9dff8a", life: 2.2, ultTag: "drills",
        });
      }
    } else if (fx.kind === "crimson") {
      if (fx.tick <= 0) {
        fx.tick = 0.18;
        for (const s of [-1, 1]) {
          const a = -Math.PI / 2 + s * (0.22 + 0.08 * Math.sin(fx.t * 8));
          spawnUltBullet({ vx: Math.cos(a) * 760 * sc, vy: Math.sin(a) * 760 * sc, r: 6.4 * sc, dmg: dmg * 0.95, pierce: 2, style: "plasma", tint: "#ff6b9a", life: 1.8, heartShot: true, ultTag: "crimson" });
        }
      }
    } else if (fx.kind === "helix") {
      if (fx.tick <= 0) {
        fx.tick = 0.08;
        for (const s of [-1, 1]) {
          const hx = player.x + Math.sin(fx.t * 10 + (s > 0 ? 0 : Math.PI)) * 28 * sc;
          const hy = player.y - 40 * sc - ((fx.t * 220) % (H * 0.55));
          for (const e of enemies) {
            if (!e.dead && Math.hypot(e.x - hx, e.y - hy) <= e.r + 18 * sc) {
              e.burnT = Math.max(e.burnT || 0, 1.8);
              damageEnemy(e, dmg * 0.55, hx, hy);
            }
          }
        }
      }
    } else if (fx.kind === "arcane") {
      const tgt = nearestFoe();
      if (tgt) { fx.lockX = tgt.x; fx.lockY = tgt.y; }
      if (fx.tick <= 0) {
        fx.tick = 0.14;
        for (const e of enemies) {
          if (e.dead) continue;
          const dx = e.x - fx.lockX, dy = e.y - fx.lockY;
          const onSlash = Math.abs(dx - dy) <= 22 * sc + e.r || Math.abs(dx + dy) <= 22 * sc + e.r;
          const inArray = Math.hypot(dx, dy) <= 78 * sc + e.r;
          if (onSlash || inArray) damageEnemy(e, dmg * (onSlash ? 1.15 : 0.45), e.x, e.y);
        }
        for (const eb of ebullets) {
          if (eb.dead) continue;
          const dx = eb.x - fx.lockX, dy = eb.y - fx.lockY;
          if (Math.abs(dx - dy) <= 18 * sc || Math.abs(dx + dy) <= 18 * sc) eb.dead = true;
        }
      }
    } else if (fx.kind === "cyclone") {
      const rad = (fx.rad || 168) * sc * (0.72 + 0.28 * Math.min(1, fx.t / 0.45));
      if (fx.tick <= 0) {
        fx.tick = 0.1;
        for (const e of enemies) {
          if (!e.dead && Math.hypot(e.x - player.x, e.y - player.y) <= rad + e.r) damageEnemy(e, dmg * 0.7, e.x, e.y);
        }
      }
      for (const eb of ebullets) {
        if (eb.dead) continue;
        const dx = player.x - eb.x, dy = player.y - eb.y, d = Math.hypot(dx, dy) || 1;
        if (d <= rad) {
          eb.x += (dx / d) * 420 * sc * dt;
          eb.y += (dy / d) * 420 * sc * dt;
          if (d <= 36 * sc) {
            eb.dead = true;
            explode(eb.x, eb.y, "#7effcc", 3, 8 * sc);
          }
        }
      }
    }
  }

  function triggerUlt() {
    if (!player || G.state !== "playing" || !G.ultReady) return false;
    G.ultReady = false;
    G.ultCharge = 0;
    G.ultsUsed = (G.ultsUsed || 0) + 1;
    const pf = Meta.pilotDef();
    beginUltFx(pf.ultKind);
    G.ultCutin = { pilot: pf, t: 0, dur: 1.4 };
    emit("ult", { x: player.x, y: player.y, kind: pf.ultKind });
    player.invuln = Math.max(player.invuln, Math.max(2.2, G.ultActiveT * 0.85));
    ebullets = [];
    G.shake = 12; G.flash = 0.35; G.flashColor = "255,235,140";
    AudioSys.ultActivate();
    const opener = { flare: 0.1, drills: 0.08, crimson: 0.09, helix: 0.11, arcane: 0.16, cyclone: 0.07 }[pf.ultKind] || 0.14;
    for (const e of enemies) {
      if (!e.dead) damageEnemy(e, e.type === "boss" ? e.maxhp * opener : 999);
    }
    fireUltOpener(pf.ultKind);
    if ((player.plugins.hourglass || 0) > 0) {
      G.ultCharge = Math.min(0.45, player.plugins.hourglass * 0.15);
    }
    return true;
  }

  function useBomb() {
    if (!player || G.state !== "playing" || player.bombs <= 0 || G.bombSeq) return false;
    player.bombs--;
    G.bombsUsed = (G.bombsUsed || 0) + 1;
    player.invuln = Math.max(player.invuln, 2.3);
    // Instant panic-save clearing near player while the aircraft performs carpet-bombing
    for (const eb of ebullets) {
      if (Math.hypot(eb.x - player.x, eb.y - player.y) <= 145 * sc) eb.dead = true;
    }
    bombDrops = [];
    G.bulletTimeT = 0;
    G.bombSeq = { t: 0, dur: 1.32, spawned: 0, nextDrop: 0.16 };
    G.alertBannerT = Math.max(G.alertBannerT, 1.0);
    G.alertLabel = "BOMBS AWAY!!";
    G.shake = Math.max(G.shake, 7);
    G.flash = 0.22; G.flashColor = "255,240,175";
    emit("bombStart", { x: player.x, y: player.y });
    AudioSys.bombLaunch();
    return true;
  }

  function damageEnemy(e, dmg, hx, hy) {
    if (!e || e.dead || dmg <= 0) return;
    if (e.type === "boss" && e.entering) dmg *= 0.2;
    if (e.type === "boss" && e.phaseArmorT > 0) dmg *= 0.25;
    e.hp -= dmg;
    e.flash = 0.08;
    emit("hit", { e, x: hx ?? e.x, y: hy ?? (e.y + e.r * 0.5), dmg, boss: e.type === "boss" });
    AudioSys.hit(e.type === "boss" || e.type === "warden", G.combo);

    if (e.type === "boss" && !e.isMini) {
      const frac = e.hp / e.maxhp;
      if (e.rage === 0 && frac <= 0.666 && e.hp > 0) {
        e.rage = 1; e.phaseArmorT = 0.8; e.barkText = (e.barks && e.barks[1]) || "第二階段解放！"; e.barkT = 3.0;
        emit("phase", { e, x: e.x, y: e.y, r: e.r });
        AudioSys.barBreak();
        texts.push({ x: e.x, y: e.y - 32 * sc, text: "PHASE BREAK!", comic: true, life: 1.0, max: 1.0, color: "#ff7854", vy: -24 });
      } else if (e.rage === 1 && frac <= 0.333 && e.hp > 0) {
        e.rage = 2; e.phaseArmorT = 0.9; e.barkText = (e.barks && e.barks[2]) || "最終狂暴模式！！"; e.barkT = 3.2;
        emit("phase", { e, x: e.x, y: e.y, r: e.r });
        AudioSys.barBreak();
        texts.push({ x: e.x, y: e.y - 32 * sc, text: "FINAL RAGE!", comic: true, life: 1.0, max: 1.0, color: "#ff3d6e", vy: -24 });
      }
    }

    if (e.hp <= 0) {
      e.dead = true;
      if (e.type === "boss") {
        onBossDefeat(e);
      } else {
        bumpCombo(); G.killsWave++;
        emit("kill", { e, x: e.x, y: e.y, r: e.r, large: e.large, color: e.color, combo: G.combo });
        Meta.incStat("kills", 1);
        G.score += Math.round((e.score || 120) * (1 + Math.min(3, G.combo * 0.08)));
        gainXp(e.large ? 34 : 18);
        G.partnerCharge = Math.min(1, G.partnerCharge + (e.large ? 0.08 : 0.035));
        const wasUlt = G.ultReady;
        G.ultCharge = Math.min(1, G.ultCharge + (e.large ? 0.034 : 0.016));
        if (G.ultCharge >= 1) {
          G.ultReady = true;
          if (!wasUlt) { G.ultReadyBannerT = 1.35; AudioSys.ultReady(); }
        }
        explode(e.x, e.y, e.color, e.large ? 22 : 12, e.r * 1.9);
        AudioSys.kill(e.large, G.combo);
        if (e.large) {
          let canceled = 0;
          for (const b of ebullets) {
            if (!b.dead && canceled < 8 && Math.hypot(b.x - e.x, b.y - e.y) <= 195 * sc) {
              b.dead = true;
              canceled++;
              drops.push({ type: "gem", x: b.x, y: b.y, vy: -40 * sc, r: 10 * sc, t: 0, color: PAL.SUN, magnet: true });
            }
          }
          if (canceled > 0) {
            emit("cancel", { x: e.x, y: e.y, count: canceled });
            texts.push({ x: e.x, y: e.y - 36 * sc, text: "CLEAR CANCEL! +" + canceled, comic: true, life: 0.9, max: 0.9, color: PAL.SUN, vy: -34 });
            AudioSys.eliteCancel();
          }
        }
        if (e.squadId != null && G.squadCounts[e.squadId] > 0) {
          G.squadCounts[e.squadId]--;
          if (G.squadCounts[e.squadId] === 0) {
            delete G.squadCounts[e.squadId];
            G.score += 500;
            AudioSys.crateBreak();
            drops.push({ type: "gem", x: e.x, y: e.y, vy: -60 * sc, r: 13 * sc, t: 0, color: PAL.SUN, magnet: true });
            texts.push({ x: e.x, y: e.y - 52 * sc, text: "SQUAD WIPE! +500", comic: true, life: 1.05, max: 1.05, color: PAL.CYAN, vy: -38 });
          }
        }
        if (e.large || G.killsWave % 3 === 0) {
          texts.push({ x: e.x, y: e.y - 18 * sc, text: ["POW!", "BAM!", "KABOOM!"][G.killsWave % 3], comic: true, life: 0.55, max: 0.55, color: "#ffd34d", vy: -28 });
        }
        if (e.large || Math.random() < 0.22) {
          const bag = ["gem", "gem", "focus", "shield", "bomb"];
          const t = bag[Math.floor(Math.random() * bag.length)];
          drops.push({ type: t, x: e.x, y: e.y, vy: 85 * sc, r: 13 * sc, t: 0, color: t === "focus" ? PAL.CYAN : t === "shield" ? PAL.TEAL : t === "bomb" ? PAL.RED : PAL.SUN });
        }
      }
    }
  }

  function onBossDefeat(e) {
    emit("bossDie", { e, x: e.x, y: e.y, r: e.r, mini: e.isMini });
    Meta.incStat("bosses", 1);
    G.bossesKilled = (G.bossesKilled || 0) + 1;
    G.score += 3500;
    G.hitStop = 0.22;
    G.clearBannerT = 1.65;
    G.flash = 0.18; G.flashColor = "255,235,140";
    G.shake = 16;
    ebullets = [];
    explode(e.x, e.y, "#ffd34d", 28, e.r * 2.4);
    AudioSys.clearSlam();
    // Golden coin fountain auto-vacuumed to player
    for (let i = 0; i < 6; i++) {
      drops.push({ type: "gem", x: e.x + rand(-46, 46) * sc, y: e.y + rand(-24, 24) * sc, vy: rand(-60, 40) * sc, r: 13 * sc, t: rand(0, 2), color: PAL.SUN, magnet: true });
    }
    if (e.isMini) {
      G.pendingNext = { kind: "wheel", t: 1.5 };
    } else if (G.mode === "story" || G.mode === "daily") {
      G.pendingNext = { kind: "victory", t: 1.75 };
    } else {
      G.pendingNext = { kind: "draft", t: 1.5 };
    }
  }

  const COMBO_MILESTONES = {
    10: "10x CHAIN!",
    25: "25x HYPER CHAIN!",
    50: "50x ACE GOD!",
    100: "100x UNSTOPPABLE!",
  };

  function bumpCombo() {
    G.combo++;
    G.comboT = 2.6;
    const msg = COMBO_MILESTONES[G.combo];
    if (msg) {
      G.comboMilestoneT = 1.15;
      G.comboMilestoneText = msg;
    }
  }

  function clearBulletsInRadius(rad, color) {
    for (const eb of ebullets) {
      if (!eb.dead && Math.hypot(eb.x - player.x, eb.y - player.y) <= rad) {
        eb.dead = true;
        if (particles.length < 300) {
          for (let k = 0; k < 2; k++) {
            const a = rand(0, TAU), sp = rand(80, 180) * sc;
            particles.push({ x: eb.x, y: eb.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, fx: "spark", angle: a, size: 3 * sc, life: 0.22, max: 0.22, color });
          }
        }
      }
    }
    particles.push({ x: player.x, y: player.y, vx: 0, vy: 0, fx: "shock", angle: 0, size: rad, life: 0.36, max: 0.36, color });
  }

  function hitPlayer(reason) {
    if (!player || player.invuln > 0) return;
    G.lastHit = reason || { kind: "bullet", label: "敵彈" };
    if (player.shield > 0) {
      emit("shield", { x: player.x, y: player.y });
      player.shield--;
      player.invuln = 1.3 + (player.plugins.armor || 0) * 0.3;
      clearBulletsInRadius(120 * sc, "#7fe4ff");
      explode(player.x, player.y, "#7fe4ff", 14, 34 * sc);
      texts.push({ x: player.x, y: player.y - 32 * sc, text: "護盾抵擋!", comic: true, life: 0.75, max: 0.75, color: "#7fe4ff", vy: -30 });
      AudioSys.barBreak();
      return;
    }
    G.hitsTaken++;
    emit("hurt", { x: player.x, y: player.y });
    player.lives--;
    player.invuln = 1.8 + (player.plugins.armor || 0) * 0.35;
    G.shake = 14; G.flash = 0.4; G.flashColor = "220,50,50";
    clearBulletsInRadius(155 * sc, "#ff4b4b");
    AudioSys.hurt();
    explode(player.x, player.y, "#ff4b4b", 18, 40 * sc);
    const why = FEEL ? FEEL.deathLabel(G.lastHit) : "被敵彈擊中";
    texts.push({ x: player.x, y: player.y - 48 * sc, text: why, comic: true, life: 1.05, max: 1.05, color: "#ff8aa8", vy: -28 });
    if (player.lives <= 0) {
      finishRun(false);
    }
  }

  function finishRun(cleared) {
    clearUltState();
    const safeScore = Number.isFinite(G.score) ? G.score : 0;
    G.score = safeScore;
    if (safeScore > Meta.highScore) Meta.highScore = safeScore;
    const bonusPts = Math.round(safeScore / 28) + (cleared ? 350 : 60) + G.pinks * 8;
    const starsEarned = Math.max(2, Math.floor(safeScore / 2200) + (cleared ? 8 : 0));
    Meta.points = (Number.isFinite(Meta.points) ? Meta.points : 0) + bonusPts;
    Meta.stars = (Number.isFinite(Meta.stars) ? Meta.stars : 0) + starsEarned;
    Meta.maxStat("maxWave", G.wave);
    let stageStars = 0;
    let criteria = null;
    if (G.mode === "story") {
      const ch = CHAPTERS[G.chapterId - 1];
      const c1 = cleared;
      const c2 = G.pinks >= ch.pinkGoal;
      const c3 = G.time <= ch.timeLimit;
      stageStars = (c1 ? 1 : 0) + (c1 && c2 ? 1 : 0) + (c1 && c3 ? 1 : 0);
      criteria = [
        { ok: c1, text: "擊破章節魔王通關" },
        { ok: c1 && c2, text: "吸收 " + ch.pinkGoal + " 顆粉紅彈幕 (" + G.pinks + "/" + ch.pinkGoal + ")" },
        { ok: c1 && c3, text: ch.timeLimit + "秒內通關 (" + Math.round(G.time) + "s)" },
      ];
      if (stageStars > (Meta.chapterStars[ch.id] || 0)) Meta.chapterStars[ch.id] = stageStars;
    } else if (G.mode === "daily") {
      criteria = [
        { ok: cleared, text: "擊破今日指定魔王" },
        { ok: G.pinks >= 8, text: "吸收 8 顆粉紅彈幕 (" + G.pinks + "/8)" },
        { ok: (G.ultsUsed || 0) >= 1, text: "發動至少 1 次王牌奧義" },
      ];
      stageStars = criteria.filter((c) => c.ok).length;
      if (cleared && DAILY) {
        DAILY.markDailyClear(safeScore);
        AudioSys.dailyClear();
      }
    }
    if (DAILY) DAILY.noteRun(G, player);
    const deathLabel = !cleared
      ? (G.lastHit && FEEL ? FEEL.deathLabel(G.lastHit) : "主動撤退或中止任務")
      : "";
    const rank = FEEL ? FEEL.rankFor(safeScore, G.wave, cleared) : "C";
    Meta.save();
    Meta.checkAch();
    Meta.flush();
    resetRunFx();
    G.results = { cleared, bonusPts, starsEarned, stageStars, criteria, deathLabel, rank, lastHit: G.lastHit };
    G.state = "results";
    restoreSavedPilot();
    AudioSys.syncBoss(false);
  }

  function fireMainWeapons(dt) {
    const pf = Meta.pilotDef();
    const rate = 0.145 / ((1 + player.rapid * 0.18) * pf.fireRate);
    player.fireCd -= dt;
    if (player.fireCd <= 0) {
      player.fireCd = rate;
      const ways = [1, 3, 5, 7][player.spread] || 1;
      const arc = ways === 1 ? 0 : (Math.PI / 16) * (ways - 1);
      const dmg = dmgMult();
      const mainStyle = player.focusT > 0 || pf.id === "silvanna" || pf.id === "vincent"
        ? "plasma"
        : (pf.id === "elsa" || pf.id === "phoenix") ? "flame" : "brass";
      for (let i = 0; i < ways; i++) {
        const a = -Math.PI / 2 - arc / 2 + (ways === 1 ? 0 : (arc * i) / (ways - 1));
        bullets.push({
          x: player.x, y: player.y - 22 * sc,
          vx: Math.cos(a) * 860 * sc, vy: Math.sin(a) * 860 * sc,
          r: 5.5 * sc, dmg, pierce: player.focusT > 0 ? 2 : 0, style: mainStyle, tint: pf.bulletTint,
        });
      }
      if (player.frenzyT > 0) {
        for (const s of [-1, 1]) {
          const ca = -Math.PI / 2 + s * 0.28;
          bullets.push({ x: player.x + s * 18 * sc, y: player.y - 12 * sc, vx: Math.cos(ca) * 900 * sc, vy: Math.sin(ca) * 900 * sc, r: 5 * sc, dmg: dmg * 0.9, pierce: 1, style: "flame", tint: "#ff89c4" });
        }
      }
      // Wingmen
      for (let slot = 1; slot <= player.wings; slot++) {
        for (const s of [-1, 1]) {
          const wx = player.x + s * (38 + (slot - 1) * 26) * sc;
          const wy = player.y + (10 + (slot - 1) * 16) * sc;
          bullets.push({ x: wx, y: wy - 12 * sc, vx: -s * 40 * sc, vy: -860 * sc, r: 4.5 * sc, dmg: dmg * 0.55, fromWing: true, style: "brass", tint: "#ffd34d" });
        }
      }
      AudioSys.shoot();
      emit("shot", { x: player.x, y: player.y - 30 * sc, ways });
    }
  }

  function updateSuperTech(dt) {
    const t = player.tech, tc = player.techCd, evo = player.evos;
    if (t.orbit > 0) {
      const n = evo.orbit ? 4 : t.orbit + 1;
      const rad = (54 + (evo.orbit ? 10 : 0)) * sc;
      player.orbitA = (player.orbitA + (evo.orbit ? 5.2 : 3.6) * dt) % TAU;
      for (let i = 0; i < n; i++) {
        const a = player.orbitA + (i / n) * TAU;
        const ox = player.x + Math.cos(a) * rad, oy = player.y + Math.sin(a) * rad;
        for (const e of enemies) {
          if (!e.dead && (e.orbitCd || 0) <= G.time && Math.hypot(e.x - ox, e.y - oy) <= e.r + 12 * sc) {
            e.orbitCd = G.time + 0.18;
            damageEnemy(e, dmgMult() * (evo.orbit ? 2.1 : 1.25));
          }
        }
        if (evo.orbit) {
          for (const b of ebullets) {
            if (!b.dead && Math.hypot(b.x - ox, b.y - oy) <= b.r + 14 * sc) {
              b.dead = true;
              explode(b.x, b.y, "#ffd34d", 3, 10 * sc);
            }
          }
        }
      }
    }
    if (t.tesla > 0) {
      tc.tesla -= dt;
      if (tc.tesla <= 0) {
        tc.tesla = evo.tesla ? 1.35 : 2.0 - t.tesla * 0.2;
        const xs = t.tesla >= 2 || evo.tesla ? [-20, 20] : [0];
        for (const ox of xs) {
          techOrbs.push({ kind: "tesla", x: player.x + ox * sc, y: player.y - 24 * sc, vx: ox * sc, vy: -115 * sc, r: (evo.tesla ? 15 : 11) * sc, life: 4.0, zapCd: 0.05, evo: !!evo.tesla, links: [] });
        }
      }
    }
    if (t.fireworks > 0) {
      tc.fireworks -= dt;
      if (tc.fireworks <= 0) {
        tc.fireworks = evo.fireworks ? 1.4 : 2.1 - t.fireworks * 0.2;
        const n = evo.fireworks ? 5 : t.fireworks + 1;
        for (let i = 0; i < n; i++) {
          const a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.24;
          bullets.push({ x: player.x, y: player.y - 16 * sc, vx: Math.cos(a) * 480 * sc, vy: Math.sin(a) * 480 * sc, r: 6.5 * sc, dmg: dmgMult() * (evo.fireworks ? 1.8 : 1.25), hom: true, firework: true, style: "rocket", tint: i % 2 ? PAL.PINK : "#ffd34d", life: 2.5 });
        }
      }
    }
    if (t.bouncer > 0) {
      tc.bouncer -= dt;
      if (tc.bouncer <= 0) {
        tc.bouncer = evo.bouncer ? 1.25 : 1.85;
        const dirs = evo.bouncer ? [-0.3, 0.3] : [(Math.random() < 0.5 ? -1 : 1) * 0.25];
        for (const off of dirs) {
          const a = -Math.PI / 2 + off;
          techOrbs.push({ kind: "bouncer", x: player.x, y: player.y - 22 * sc, vx: Math.cos(a) * 560 * sc, vy: Math.sin(a) * 560 * sc, r: (evo.bouncer ? 10 : 8) * sc, life: 4.5, bounces: evo.bouncer ? 6 : t.bouncer * 2, evo: !!evo.bouncer, lastHit: null });
        }
      }
    }
    if (t.airstrike > 0 && enemies.length > 0) {
      tc.airstrike -= dt;
      if (tc.airstrike <= 0) {
        tc.airstrike = evo.airstrike ? 1.8 : 2.5;
        const tgt = enemies.find((e) => !e.dead && e.type === "boss") || enemies.find((e) => !e.dead);
        if (tgt) {
          const n = evo.airstrike ? 3 : 1;
          for (let i = 0; i < n; i++) {
            airstrikes.push({ x: clamp(tgt.x + (i === 0 ? 0 : i === 1 ? -46 : 46) * sc, 36 * sc, W - 36 * sc), y: clamp(tgt.y, 80 * sc, H - 140 * sc), t: -i * 0.16, dur: 0.62, rad: (evo.airstrike ? 86 : 68) * sc, dmg: dmgMult() * (evo.airstrike ? 4.8 : 3.2) });
          }
        }
      }
    }
    for (let i = techOrbs.length - 1; i >= 0; i--) {
      const o = techOrbs[i];
      o.x += o.vx * dt; o.y += o.vy * dt; o.life -= dt;
      if (o.kind === "tesla") {
        o.zapCd -= dt; o.links = [];
        if (o.zapCd <= 0) {
          o.zapCd = o.evo ? 0.17 : 0.24;
          const rng = (o.evo ? 185 : 140) * sc;
          let z = 0;
          for (const e of enemies) {
            if (!e.dead && z < (o.evo ? 3 : 2) && Math.hypot(e.x - o.x, e.y - o.y) <= rng + e.r) {
              damageEnemy(e, dmgMult() * (o.evo ? 1.55 : 0.95));
              o.links.push({ x: e.x, y: e.y });
              z++;
            }
          }
          if (z > 0) AudioSys.teslaZap();
        }
      } else if (o.kind === "bouncer") {
        if ((o.x < 12 * sc && o.vx < 0) || (o.x > W - 12 * sc && o.vx > 0)) { if (o.bounces > 0) { o.vx *= -1; o.bounces--; } }
        if ((o.y < 52 * sc && o.vy < 0) || (o.y > H - 70 * sc && o.vy > 0)) { if (o.bounces > 0) { o.vy *= -1; o.bounces--; } }
        for (const e of enemies) {
          if (!e.dead && e !== o.lastHit && Math.hypot(e.x - o.x, e.y - o.y) <= e.r + o.r) {
            o.lastHit = e;
            damageEnemy(e, dmgMult() * (o.evo ? 2.4 : 1.5));
            explode(o.x, o.y, "#7effb2", 5, 14 * sc);
            if (o.bounces > 0) {
              o.bounces--;
              const nt = enemies.find((c) => !c.dead && c !== e);
              if (nt) {
                const a = Math.atan2(nt.y - o.y, nt.x - o.x), sp = Math.hypot(o.vx, o.vy);
                o.vx = Math.cos(a) * sp; o.vy = Math.sin(a) * sp;
              } else o.vy *= -1;
            } else o.life = 0;
            break;
          }
        }
      }
      if (o.life <= 0 || o.y < -60) techOrbs.splice(i, 1);
    }
    for (let i = airstrikes.length - 1; i >= 0; i--) {
      const as = airstrikes[i];
      as.t += dt;
      if (as.t >= as.dur) {
        for (const e of enemies) if (!e.dead && Math.hypot(e.x - as.x, e.y - as.y) <= as.rad + e.r) damageEnemy(e, as.dmg);
        explode(as.x, as.y, "#ff7854", 18, as.rad * 0.65);
        texts.push({ x: as.x, y: as.y - 14 * sc, text: "BOOM!", comic: true, life: 0.55, max: 0.55, color: "#ffaa44", vy: -30 });
        G.shake = Math.max(G.shake, 7);
        AudioSys.kill(true, G.combo);
        airstrikes.splice(i, 1);
      }
    }
  }

  function bossMuzzle(e) {
    return { x: e.x, y: e.y + e.r * 0.38 };
  }

  function bossShot(e, ang, spd, opts = {}) {
    const m = bossMuzzle(e);
    return shootEnemyBullet(m.x, m.y, ang, spd * sc, opts);
  }

  function bossFan(e, aim, n, spread, spd, opts = {}) {
    const miniCut = e.isMini ? 2 : 0;
    const count = Math.max(3, n - miniCut);
    for (let k = 0; k < count; k++) bossShot(e, aim + (k - (count - 1) / 2) * spread, spd, opts);
  }

  function bossRing(e, n, spd, opts = {}, rot = 0) {
    const count = e.isMini ? Math.max(6, n - 4) : n;
    for (let k = 0; k < count; k++) bossShot(e, (k / count) * TAU + rot, spd, opts);
  }

  function bossPinkWindow(e, n, spd = 92, heart = false) {
    const count = e.isMini ? Math.max(3, n - 1) : n;
    for (let k = 0; k < count; k++) {
      const x = clamp(e.x + (k - (count - 1) / 2) * 26 * sc, 34 * sc, W - 34 * sc);
      const b = shootEnemyBullet(x, e.y + e.r * 0.55, Math.PI / 2 + (k - (count - 1) / 2) * 0.05, spd * sc, {
        pink: true, r: heart ? 9.2 : 8.1, life: 7.2,
      });
      if (b && heart) { b.heartPink = true; b.r = Math.max(b.r, 8.8 * sc); }
    }
  }

  function noteBossPattern(e, name) {
    const tagged = name + "-p" + ((e.rage || 0) + 1);
    e.pattern = tagged;
    e.patternLog = e.patternLog || [];
    e.patternLog.push(tagged);
  }

  function telegraphBoss(e, spec) {
    e.chargeMax = spec.dur;
    e.chargeT = spec.dur;
    e.telegraph = spec;
    if (spec.alert) {
      G.alertBannerT = Math.max(G.alertBannerT, spec.dur + 0.15);
      G.alertLabel = spec.alert;
    }
  }

  function updateBossMove(e, dt) {
    const kind = e.kind;
    e.homeY = e.targetY;
    if (kind === 0) {
      e.x = clamp(W / 2 + Math.sin(e.t * 0.85) * (58 + e.rage * 10) * sc, 78 * sc, W - 78 * sc);
      e.y = e.targetY + Math.sin(e.t * 1.6) * 10 * sc;
      e.bank = Math.sin(e.t * 0.85) * 0.12;
    } else if (kind === 1) {
      e.x = clamp(W / 2 + Math.sin(e.t * 1.15) * (92 + e.rage * 8) * sc, 74 * sc, W - 74 * sc);
      e.y = e.targetY + Math.sin(e.t * 2.3) * 16 * sc;
      e.bank = Math.cos(e.t * 1.15) * 0.2;
    } else if (kind === 2) {
      e.x = clamp(W / 2 + Math.sin(e.t * 0.55) * 46 * sc, 80 * sc, W - 80 * sc);
      e.y = e.targetY + Math.abs(Math.sin(e.t * 1.35)) * 18 * sc;
      e.bank = Math.sin(e.t * 0.55) * 0.08;
    } else if (kind === 3) {
      if (e.lungeT > 0) {
        e.lungeT -= dt;
        const aimX = player ? player.x : W / 2;
        e.x += (aimX - e.x) * Math.min(1, 3.4 * dt);
        e.y = e.targetY + (1 - Math.max(0, e.lungeT) / 0.7) * 46 * sc;
        e.bank = clamp((aimX - e.x) / (80 * sc), -0.28, 0.28);
      } else {
        e.x += e.dir * (70 + e.rage * 18) * sc * dt;
        if (e.x < 78 * sc) { e.x = 78 * sc; e.dir = 1; }
        if (e.x > W - 78 * sc) { e.x = W - 78 * sc; e.dir = -1; }
        e.y += (e.targetY - e.y) * Math.min(1, 3 * dt);
        e.bank = e.dir * 0.16;
      }
    } else if (kind === 4) {
      e.orbitA = (e.orbitA || 0) + (1.15 + e.rage * 0.25) * dt;
      const side = e.rage >= 2 ? Math.sin(e.orbitA * 0.5) : (Math.sin(e.t * 0.7) >= 0 ? 1 : -1);
      const cx = W / 2 + side * 54 * sc;
      e.x = clamp(cx + Math.cos(e.orbitA) * 48 * sc, 76 * sc, W - 76 * sc);
      e.y = e.targetY + Math.sin(e.orbitA) * 22 * sc;
      e.bank = Math.cos(e.orbitA) * 0.22;
    } else {
      const sweep = (Math.sin(e.t * (0.62 + e.rage * 0.08)) + 1) * 0.5;
      e.x = clamp(78 * sc + sweep * (W - 156 * sc), 78 * sc, W - 78 * sc);
      e.y = e.targetY + Math.sin(e.t * 1.1) * 8 * sc;
      e.bank = Math.cos(e.t * 0.62) * 0.18;
    }
  }

  function fireBossKit(e) {
    const phase = e.rage;
    const seq = e.atkSeq || 0;
    const aim = player ? Math.atan2(player.y - e.y, player.x - e.x) : Math.PI / 2;
    const spd = 148 + phase * 18;
    e.telegraph = null;

    if (e.kind === 0) {
      const slot = seq % 3;
      if (slot === 0) {
        noteBossPattern(e, "teapot-steam");
        const cols = 3 + phase;
        for (let k = 0; k < cols; k++) {
          const x = clamp(e.x + (k - (cols - 1) / 2) * 34 * sc, 30 * sc, W - 30 * sc);
          shootEnemyBullet(x, e.y + e.r * 0.4, Math.PI / 2, (170 + phase * 16) * sc, { style: "needle", noPink: true, color: "#ffb070" });
        }
      } else if (slot === 1) {
        noteBossPattern(e, "teapot-boil");
        bossFan(e, aim, 5 + phase * 2, 0.18, spd, { style: "fireball", color: "#ff6242" });
        if (phase >= 1) bossRing(e, 8 + phase * 2, 120 + phase * 10, { style: "fireball", noPink: true, color: "#ff8a4a" }, e.t);
      } else {
        noteBossPattern(e, "teapot-pink-steam");
        bossPinkWindow(e, 4 + phase, 88);
      }
    } else if (e.kind === 1) {
      const slot = seq % 3;
      if (slot === 0) {
        noteBossPattern(e, "owl-clockhand");
        const hand = e.t * 1.8;
        bossFan(e, hand, 3 + phase, 0.12, spd + 10, { style: "needle", noPink: true, color: "#c9b6ff" });
        bossFan(e, hand + Math.PI, 3 + phase, 0.12, spd + 10, { style: "needle", noPink: true, color: "#7fe4ff" });
      } else if (slot === 1) {
        noteBossPattern(e, "owl-gears");
        bossRing(e, 10 + phase * 2, 128 + phase * 12, { style: "gear", color: "#9b59ff" }, e.t * 0.6);
        if (phase >= 2) bossRing(e, 8, 96, { style: "gear", noPink: true, color: "#d5b8ff" }, e.t * 0.6 + 0.3);
      } else {
        noteBossPattern(e, "owl-pink-chime");
        bossPinkWindow(e, 4 + phase, 80);
        if (phase >= 1) bossFan(e, aim, 3, 0.2, 120, { pink: true, r: 8 });
      }
    } else if (e.kind === 2) {
      const slot = seq % 3;
      if (slot === 0) {
        noteBossPattern(e, "cake-frosting");
        const n = 5 + phase * 2;
        for (let k = 0; k < n; k++) {
          const x = 40 * sc + (k / Math.max(1, n - 1)) * (W - 80 * sc);
          shootEnemyBullet(x, e.y + e.r * 0.3, Math.PI / 2, (110 + phase * 12) * sc, { style: "fireball", color: "#ffd0ea", noPink: k % 2 === 0 });
        }
      } else if (slot === 1) {
        noteBossPattern(e, "cake-layers");
        bossRing(e, 8 + phase * 3, 118 + phase * 10, { style: "gear", color: "#ff6ea8" }, e.t);
        if (phase >= 1) bossRing(e, 6 + phase * 2, 86, { pink: true, r: 7.6 }, e.t + 0.4);
      } else {
        noteBossPattern(e, "cake-pink-bubbles");
        bossPinkWindow(e, 6 + phase * 2, 78);
        bossFan(e, Math.PI / 2, 5 + phase, 0.22, 100, { pink: true, r: 8.4 });
      }
    } else if (e.kind === 3) {
      const slot = seq % 3;
      if (slot === 0) {
        noteBossPattern(e, "croc-snap");
        e.lungeT = 0.7;
        bossFan(e, aim, 3 + phase, 0.1, spd + 24, { style: "needle", noPink: true, color: "#b6e36a" });
      } else if (slot === 1) {
        noteBossPattern(e, "croc-bitewave");
        const n = 6 + phase * 2;
        for (let k = 0; k < n; k++) {
          const dir = k % 2 === 0 ? 0 : Math.PI;
          bossShot(e, dir + (k - n / 2) * 0.04, 150 + phase * 14, { style: "gear", noPink: true, color: "#68b849" });
        }
        bossFan(e, aim, 4 + phase, 0.16, spd, { style: "fireball", color: "#ffe066" });
      } else {
        noteBossPattern(e, "croc-heart-swallow");
        bossPinkWindow(e, 3 + phase, 86, true);
        bossFan(e, aim, 3, 0.24, 108, { pink: true, r: 8.6 });
      }
    } else if (e.kind === 4) {
      const slot = seq % 3;
      if (slot === 0) {
        noteBossPattern(e, "gear-sunray");
        bossFan(e, aim, 5 + phase * 2, 0.14, spd + 8, { style: "needle", noPink: true, color: "#ffd34d" });
        if (phase >= 1) bossRing(e, 8, 132, { style: "fireball", noPink: true, color: "#ff6b4a" }, e.t);
      } else if (slot === 1) {
        noteBossPattern(e, "gear-moonarc");
        const n = 7 + phase * 2;
        for (let k = 0; k < n; k++) {
          const a = Math.PI * 0.15 + (k / Math.max(1, n - 1)) * Math.PI * 0.7;
          bossShot(e, a, 140 + phase * 12, { style: "gear", color: "#eab43d" });
        }
      } else {
        noteBossPattern(e, "gear-pink-eclipse");
        bossPinkWindow(e, 4 + phase, 84);
        if (phase >= 2) bossRing(e, 10, 110, { pink: true, r: 7.4 }, e.t);
      }
    } else {
      const slot = seq % 3;
      if (slot === 0) {
        noteBossPattern(e, "puppet-broadside");
        const n = 4 + phase * 2;
        for (let k = 0; k < n; k++) {
          shootEnemyBullet(e.x - e.r * 0.7, e.y, Math.PI * 0.62, (160 + phase * 14) * sc, { style: "needle", noPink: true, color: "#c93b2b" });
          shootEnemyBullet(e.x + e.r * 0.7, e.y, Math.PI * 0.38, (160 + phase * 14) * sc, { style: "needle", noPink: true, color: "#c93b2b" });
        }
      } else if (slot === 1) {
        noteBossPattern(e, "puppet-strings");
        bossFan(e, aim, 4 + phase * 2, 0.11, spd + 16, { style: "needle", color: "#d5b8ff" });
        if (phase >= 1) bossFan(e, aim + 0.4, 3 + phase, 0.12, spd, { style: "needle", noPink: true, color: "#ff8aa8" });
      } else {
        noteBossPattern(e, "puppet-pink-curtain");
        bossPinkWindow(e, 5 + phase, 90);
        if (phase >= 2) {
          bossRing(e, 12, 124, { style: "gear", noPink: true, color: "#c93b2b" }, e.t);
          bossPinkWindow(e, 4, 72, true);
        }
      }
    }
    e.atkSeq = seq + 1;
    e.shotCd = Math.max(0.72, (e.isMini ? 1.35 : 1.18) - phase * 0.14);
  }

  function nextBossTelegraph(e) {
    const slot = (e.atkSeq || 0) % 3;
    const phase = e.rage;
    const dur = Math.max(0.42, 0.68 - phase * 0.06);
    if (e.kind === 0) {
      telegraphBoss(e, { dur, type: slot === 0 ? "column" : slot === 1 ? "fan" : "pink", alert: slot === 1 && phase >= 1 ? "滾水開噴！" : "" });
    } else if (e.kind === 1) {
      telegraphBoss(e, { dur, type: slot === 0 ? "sweep" : slot === 1 ? "ring" : "pink", alert: phase >= 2 && slot === 0 ? "時間靜止！" : "" });
    } else if (e.kind === 2) {
      telegraphBoss(e, { dur: dur + 0.06, type: slot === 2 ? "pink" : "rain", alert: slot === 2 ? "粉紅泡泡彈！" : "" });
    } else if (e.kind === 3) {
      telegraphBoss(e, { dur, type: slot === 0 ? "aim" : slot === 2 ? "pink" : "fan", alert: slot === 0 ? "鐵顎咬擊！" : "" });
    } else if (e.kind === 4) {
      telegraphBoss(e, { dur, type: slot === 0 ? "aim" : slot === 1 ? "arc" : "pink", alert: slot === 0 ? "烈日瞄準！" : "" });
    } else {
      telegraphBoss(e, { dur, type: slot === 1 ? "aim" : slot === 2 ? "pink" : "broadside", alert: phase >= 2 && slot === 0 ? "全體艦砲解放！" : "" });
    }
  }

  function updateBoss(e, dt) {
    if (e.phaseArmorT > 0) e.phaseArmorT = Math.max(0, e.phaseArmorT - dt);
    if (e.barkT > 0) e.barkT = Math.max(0, e.barkT - dt);
    if (e.burnT > 0) {
      e.burnT = Math.max(0, e.burnT - dt);
      e.burnTick = (e.burnTick || 0) - dt;
      if (e.burnTick <= 0) {
        e.burnTick = 0.28;
        damageEnemy(e, dmgMult() * 0.28, e.x, e.y);
      }
    }
    if (e.dead) return;
    if (e.entering) {
      e.enterT += dt;
      e.y += (e.targetY - e.y) * Math.min(1, 3.2 * dt);
      if (e.enterT >= 1.35) { e.y = e.targetY; e.entering = false; }
      return;
    }
    updateBossMove(e, dt);
    if (e.chargeT > 0) {
      e.chargeT -= dt;
      if (e.chargeT <= 0) fireBossKit(e);
    } else {
      e.shotCd -= dt;
      if (e.shotCd <= 0) nextBossTelegraph(e);
    }
  }

  function updatePlaying(dt, keys, pointers) {
    if (G.hitStop > 0) { G.hitStop = Math.max(0, G.hitStop - dt); return; }
    G.time += dt; G.waveT += dt; G.openingT += dt;
    G.skyY += 68 * sc * dt;
    if (G.ultReadyBannerT > 0) G.ultReadyBannerT = Math.max(0, G.ultReadyBannerT - dt);
    if (G.shake > 0) G.shake = Math.max(0, G.shake - 32 * dt);
    if (G.flash > 0) G.flash = Math.max(0, G.flash - 2 * dt);
    if (G.comboT > 0) { G.comboT -= dt; if (G.comboT <= 0) G.combo = 0; }
    if (G.closePopCd > 0) G.closePopCd = Math.max(0, G.closePopCd - dt);
    if (G.grazeFlashT > 0) G.grazeFlashT = Math.max(0, G.grazeFlashT - dt);
    if (G.comboMilestoneT > 0) G.comboMilestoneT = Math.max(0, G.comboMilestoneT - dt);
    if (G.ultActiveT > 0) {
      G.ultActiveT = Math.max(0, G.ultActiveT - dt);
      if (G.ultActiveT <= 0) { G.ultFx = null; G.ultKind = null; G.ultSlowT = 0; }
    }
    updateUltFx(dt);
    if (G.switchBannerT > 0) G.switchBannerT = Math.max(0, G.switchBannerT - dt);
    if (G.alertBannerT > 0) G.alertBannerT = Math.max(0, G.alertBannerT - dt);
    if (G.clearBannerT > 0) G.clearBannerT = Math.max(0, G.clearBannerT - dt);
    if (G.chalkBannerT > 0) G.chalkBannerT = Math.max(0, G.chalkBannerT - dt);
    if (G.ultCutin) { G.ultCutin.t += dt; if (G.ultCutin.t >= G.ultCutin.dur) G.ultCutin = null; }

    // 3-Act Choreographed Aircraft Carpet-Bombing Sequence
    if (G.bombSeq && player) {
      const bs = G.bombSeq;
      bs.t += dt;
      while (bs.spawned < 6 && bs.t >= bs.nextDrop) {
        const side = bs.spawned % 2 === 0 ? -1 : 1;
        const alive = enemies.filter((e) => !e.dead);
        const tgt = alive.length ? alive[bs.spawned % alive.length] : null;
        const tx = tgt ? clamp(tgt.x + rand(-28, 28) * sc, 42 * sc, W - 42 * sc) : clamp((0.18 + (bs.spawned / 5) * 0.64) * W + rand(-22, 22) * sc, 42 * sc, W - 42 * sc);
        const ty = tgt ? clamp(tgt.y + rand(-18, 24) * sc, 90 * sc, H * 0.62) : rand(H * 0.16, H * 0.48);
        const sx = player.x + side * 26 * sc;
        const sy = player.y - 6 * sc;
        bombDrops.push({ sx, sy, cx: (sx + tx) / 2 + side * 44 * sc, cy: Math.min(sy, ty) - 42 * sc, tx, ty, x: sx, y: sy, t: 0, dur: 0.42, side, idx: bs.spawned, final: bs.spawned === 5 });
        emit("bombDrop", { x: sx, y: sy, side });
        AudioSys.bombWhistle();
        bs.spawned++;
        bs.nextDrop += 0.07;
      }
      if (bs.t >= bs.dur && bombDrops.length === 0) G.bombSeq = null;
    }

    for (let i = bombDrops.length - 1; i >= 0; i--) {
      const b = bombDrops[i];
      b.t += dt;
      const k = clamp(b.t / b.dur, 0, 1);
      const u = 1 - k;
      b.x = u * u * b.sx + 2 * u * k * b.cx + k * k * b.tx;
      b.y = u * u * b.sy + 2 * u * k * b.cy + k * k * b.ty;
      if (k >= 1) {
        for (const eb of ebullets) {
          if (b.final || Math.hypot(eb.x - b.tx, eb.y - b.ty) <= 185 * sc) eb.dead = true;
        }
        for (const e of enemies) {
          if (!e.dead && (b.final || Math.hypot(e.x - b.tx, e.y - b.ty) <= 220 * sc + e.r)) {
            damageEnemy(e, e.type === "boss" ? 11 : 999, b.tx, b.ty);
          }
        }
        explode(b.tx, b.ty, "#ff9b38", 16, 48 * sc);
        G.shake = Math.max(G.shake, b.final ? 18 : 11);
        G.flash = Math.max(G.flash, b.final ? 0.45 : 0.18);
        G.flashColor = "255,235,160";
        emit("bombImpact", { x: b.tx, y: b.ty, final: b.final });
        AudioSys.kill(true, G.combo);
        bombDrops.splice(i, 1);
      }
    }

    if (G.pendingNext) {
      G.pendingNext.t -= dt;
      if (G.pendingNext.t <= 0) {
        const k = G.pendingNext.kind; G.pendingNext = null;
        if (k === "wheel") openLuckyWheel();
        else if (k === "draft") openDraft("boss");
        else if (k === "victory") finishRun(true);
        return;
      }
    }

    // Player controls & absorption vortex
    const sp = 540 * sc * dt;
    const prevX = player.x;
    const manualKey = keys["arrowleft"] || keys["arrowright"] || keys["arrowup"] || keys["arrowdown"] || keys["a"] || keys["d"] || keys["w"] || keys["s"];
    if (keys["arrowleft"] || keys["a"]) player.x -= sp;
    if (keys["arrowright"] || keys["d"]) player.x += sp;
    if (keys["arrowup"] || keys["w"]) player.y -= sp;
    if (keys["arrowdown"] || keys["s"]) player.y += sp;
    if (FEEL) FEEL.clampPlayer(player, W, H, sc);
    else {
      player.x = clamp(player.x, 26 * sc, W - 26 * sc);
      player.y = clamp(player.y, 70 * sc, H - 122 * sc);
    }
    const vx = (player.x - prevX) / Math.max(dt, 0.004);
    player.bank = clamp(player.bank + (clamp(vx / (320 * sc), -0.45, 0.45) - player.bank) * (1 - Math.exp(-12 * dt)), -0.45, 0.45);
    if (player.invuln > 0) player.invuln = Math.max(0, player.invuln - dt);
    if (player.frenzyT > 0) player.frenzyT = Math.max(0, player.frenzyT - dt);
    if (player.focusT > 0) player.focusT = Math.max(0, player.focusT - dt);
    if (player.wingShieldT > 0) player.wingShieldT = Math.max(0, player.wingShieldT - dt);

    const prevAbsorbing = player.absorbing;
    player.absorbing = Boolean(keys[" "] || keys["shift"] || (player.hasDragged && pointers.size === 0 && !manualKey));
    if (!prevAbsorbing && player.absorbing && G.bulletTimeCd <= 0) {
      G.bulletTimeT = 0.38;
      G.bulletTimeCd = 3.2;
      AudioSys.bulletTime();
    }
    if (player.absorbing) {
      const pullR = (135 + (player.plugins.pinkstar || 0) * 28) * sc;
      for (const b of ebullets) {
        if (!b.pink || b.dead) continue;
        const dx = player.x - b.x, dy = player.y - b.y, d = Math.hypot(dx, dy) || 1;
        if (d <= 28 * sc + b.r) absorbPink(b);
        else if (d <= pullR) { b.x += (dx / d) * 760 * sc * dt; b.y += (dy / d) * 760 * sc * dt; }
      }
    }
    fireMainWeapons(dt);
    const wasUltPassive = G.ultReady;
    G.ultCharge = Math.min(1, G.ultCharge + 0.026 * dt * (1 + (player.plugins.hourglass || 0) * 0.18));
    if (G.ultCharge >= 1) {
      G.ultReady = true;
      if (!wasUltPassive) { G.ultReadyBannerT = 1.35; AudioSys.ultReady(); }
    }

    // Pink Star passive generator (#49)
    G.pinkStarCd -= dt;
    if (G.openingT > 3.2 && G.openingT < 3.3 && G.pinks === 0) {
      shootEnemyBullet(player.x, -18 * sc, Math.PI / 2, 88 * sc, { pink: true, pinkStar: true, r: 9.5 * sc, life: 8.5 });
    }
    if (G.pinkStarCd <= 0 && !G.pendingNext) {
      G.pinkStarCd = Math.max(4.2, G.time < 50 ? 5.6 : 8.8 - (player.plugins.pinkstar || 0) * 1.4);
      shootEnemyBullet(rand(52 * sc, W - 52 * sc), -18 * sc, Math.PI / 2, 92 * sc, { pink: true, pinkStar: true, r: 9.5 * sc, life: 8.5 });
      AudioSys.pinkStarSpawn();
    }

    // Co-Pilot SWITCH partner flanking barrage
    if (G.partnerActiveT > 0) {
      G.partnerActiveT = Math.max(0, G.partnerActiveT - dt);
      G.partnerShotCd -= dt;
      if (G.partnerShotCd <= 0) {
        G.partnerShotCd = 0.17;
        const px = clamp(player.x + 56 * sc * Math.sin(G.time * 2.8), 24 * sc, W - 24 * sc);
        const py = clamp(player.y + 18 * sc, 70 * sc, H - 70 * sc);
        for (const s of [-1, 1]) bullets.push({ x: px + s * 8 * sc, y: py - 14 * sc, vx: s * 40 * sc, vy: -800 * sc, r: 5 * sc, dmg: dmgMult() * 0.9, pierce: 1, fromWing: true, style: "plasma", tint: "#ffd34d" });
      }
    }

    // Wave Director & Crates
    if (!G.bossActive && !G.pendingNext) {
      if (!G.crateSpawned && G.waveT >= 3.0) {
        G.crateSpawned = true;
        crates.push({ x: rand(56 * sc, W - 56 * sc), y: -26 * sc, r: 21 * sc, hp: Math.max(8, dmgMult() * 4), vy: 54 * sc, sway: rand(0, 6), flash: 0, dead: false });
      }
      G.spawnTimer -= dt;
      if (G.spawnTimer <= 0 && enemies.length <= 4) {
        const pace = (G.mode === "story" || G.mode === "daily") ? 0.12 : 0.08;
        G.spawnTimer = Math.max(1.7, 2.85 - G.wave * pace);
        spawnFormation();
      }
      if (G.killsWave >= G.killGoal) startWave(G.wave + 1);
    }

    // Bullets
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      if (b.hom && enemies.length) {
        const tgt = enemies.find((e) => !e.dead);
        if (tgt) {
          const spB = Math.hypot(b.vx, b.vy), des = Math.atan2(tgt.y - b.y, tgt.x - b.x);
          let cur = Math.atan2(b.vy, b.vx);
          cur += clamp(((des - cur + Math.PI * 3) % TAU) - Math.PI, -6.5 * dt, 6.5 * dt);
          b.vx = Math.cos(cur) * spB; b.vy = Math.sin(cur) * spB;
        }
      }
      if (b.helix) {
        b.helixT = (b.helixT || 0) + dt;
        b.x += Math.cos(b.helixT * 14) * b.helix * 160 * sc * dt;
      }
      if (b.crescent) {
        b.crescentT = (b.crescentT || 0) + dt;
        b.x += Math.sin(b.crescentT * 10) * 90 * sc * dt;
      }
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.life != null) b.life -= dt;
      if (b.y < -40 || b.y > H + 40 || b.x < -40 || b.x > W + 40 || (b.life != null && b.life <= 0)) bullets.splice(i, 1);
    }

    // Enemies & Boss AI
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      e.t += dt;
      if (e.flash > 0) e.flash = Math.max(0, e.flash - dt);
      if (e.type === "boss") {
        updateBoss(e, dt);
      } else {
        if (e.burnT > 0) {
          e.burnT = Math.max(0, e.burnT - dt);
          e.burnTick = (e.burnTick || 0) - dt;
          if (e.burnTick <= 0) {
            e.burnTick = 0.3;
            damageEnemy(e, dmgMult() * 0.22, e.x, e.y);
          }
        }
        if (e.phase === "enter") {
          e.y += e.speed * dt;
          if (e.flankDir) e.x = clamp(e.x + e.flankDir * 58 * sc * dt, e.r + 12 * sc, W - e.r - 12 * sc);
          if (e.y >= e.targetY && e.type !== "grunt") e.phase = "hover";
        } else if (e.phase === "dive") {
          e.x += e.diveVx * dt;
          e.y += e.diveVy * dt;
        } else {
          const swaySpd = e.type === "dragonfly" ? 1.4 : 2.1;
          const swayAmp = e.flankDir ? 48 : 65;
          e.x = clamp(e.x + Math.sin(e.t * swaySpd) * swayAmp * sc * dt, e.r + 12 * sc, W - e.r - 12 * sc);
          if (e.t > 8.5) e.y += e.speed * 1.4 * dt;
        }
        // Bat Dive-Bomber telegraph + 2 pink orbs + fast dive dash
        if (e.type === "bat" && e.diveAllowed && !e.dived && e.y >= e.targetY * 0.72) {
          if (e.diveTelegraphT <= 0) {
            e.diveTelegraphT = 0.42;
            e.phase = "hover";
            e.laserAng = Math.atan2(player.y - e.y, player.x - e.x);
          } else {
            e.diveTelegraphT -= dt;
            if (e.diveTelegraphT <= 0) {
              e.dived = true;
              e.phase = "dive";
              const a = Math.atan2(player.y - e.y, player.x - e.x);
              e.diveVx = Math.cos(a) * 340 * sc;
              e.diveVy = Math.max(210 * sc, Math.sin(a) * 340 * sc);
              for (const off of [-0.32, 0.32]) shootEnemyBullet(e.x, e.y + 8 * sc, Math.PI / 2 + off, 125 * sc, { pink: true, noPink: true });
            }
          }
        }
        e.bank = clamp((e.x - e.prevX) / (Math.max(dt, 0.004) * 260 * sc), -0.4, 0.4);
        e.prevX = e.x;
        // Dragonfly sniper 3-round burst along locked warning laser
        if (e.burstLeft > 0) {
          e.burstCd -= dt;
          if (e.burstCd <= 0) {
            e.burstCd = 0.11;
            e.burstLeft--;
            shootEnemyBullet(e.x, e.y + e.r * 0.35, e.laserAng, 320 * sc, { style: "needle", noPink: true });
          }
        } else if (e.chargeT > 0) {
          e.chargeT -= dt;
          if (e.chargeT <= 0) {
            if (e.type === "dragonfly") {
              e.burstLeft = 2;
              e.burstCd = 0.11;
              shootEnemyBullet(e.x, e.y + e.r * 0.35, e.laserAng, 320 * sc, { style: "needle", noPink: true });
              e.shotCd = rand(1.9, 2.5);
            } else {
              const aim = Math.atan2(player.y - e.y, player.x - e.x);
              const n = e.type === "teapot" ? 3 : 1;
              const estyle = e.type === "bat" ? "needle" : e.type === "warden" ? "gear" : "fireball";
              for (let k = 0; k < n; k++) shootEnemyBullet(e.x, e.y + e.r * 0.4, aim + (k - (n - 1) / 2) * 0.2, 195 * sc, { pink: e.type === "teapot" && k === 1, style: estyle });
              e.shotCd = rand(1.3, 2.0);
            }
          }
        } else if (e.y > 20 * sc && e.y < H * 0.6 && e.phase !== "dive") {
          e.shotCd -= dt;
          if (e.shotCd <= 0) {
            if (e.type === "dragonfly") {
              e.laserAng = Math.atan2(player.y - e.y, player.x - e.x);
              e.chargeMax = 0.72; e.chargeT = 0.72;
            } else {
              e.chargeMax = 0.48; e.chargeT = 0.48;
            }
          }
        }
      }
      if (e.dead || e.y > H + 70 * sc) enemies.splice(i, 1);
    }

    // Crates & Drops
    for (let i = crates.length - 1; i >= 0; i--) {
      const c = crates[i];
      c.y += c.vy * dt; c.sway += dt * 2.5; c.x += Math.sin(c.sway) * 16 * sc * dt;
      if (c.flash > 0) c.flash -= dt;
      if (c.dead || c.y > H + 40 * sc) crates.splice(i, 1);
    }
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.t += dt;
      const dist = Math.hypot(player.x - d.x, player.y - d.y) || 1;
      if (d.magnet || G.clearBannerT > 0 || dist < 110 * sc) {
        const pull = (d.magnet || G.clearBannerT > 0 ? 480 : 280) * sc * dt;
        d.x += ((player.x - d.x) / dist) * pull; d.y += ((player.y - d.y) / dist) * pull;
      } else d.y += d.vy * dt;
      if (dist <= player.r + d.r + 8 * sc) {
        if (d.type === "gem") { G.score += 400; Meta.points += 25; texts.push({ x: player.x, y: player.y - 34 * sc, text: "✦ +400", life: 0.9, max: 0.9, color: PAL.SUN, vy: -34 }); }
        else if (d.type === "shield") { player.shield = Math.min(3, player.shield + 1); texts.push({ x: player.x, y: player.y - 34 * sc, text: "🛡 +1", life: 0.9, max: 0.9, color: PAL.TEAL, vy: -34 }); }
        else if (d.type === "bomb") { player.bombs = Math.min(4, player.bombs + 1); texts.push({ x: player.x, y: player.y - 34 * sc, text: "💣 +1", life: 0.9, max: 0.9, color: PAL.RED, vy: -34 }); }
        else if (d.type === "focus") { player.focusT = 5.5; AudioSys.focusPickup(); texts.push({ x: player.x, y: player.y - 34 * sc, text: "◎ 準心聚焦!", life: 1.0, max: 1.0, color: PAL.CYAN, vy: -36 }); }
        AudioSys.uiClick("confirm");
        drops.splice(i, 1);
      } else if (d.y > H + 40 * sc) drops.splice(i, 1);
    }

    updateSuperTech(dt);

    // Collisions
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      let removed = false;
      for (const c of crates) {
        if (!c.dead && Math.hypot(b.x - c.x, b.y - c.y) <= b.r + c.r) {
          c.hp -= b.dmg; c.flash = 0.08;
          if (c.hp <= 0) {
            c.dead = true; AudioSys.crateBreak(); explode(c.x, c.y, PAL.SUN, 14, 28 * sc);
            texts.push({ x: c.x, y: c.y - 14 * sc, text: "SUPPLY CRATE!", comic: true, life: 0.9, max: 0.9, color: PAL.SUN, vy: -28 });
            gainXp(40); G.partnerCharge = Math.min(1, G.partnerCharge + 0.25);
            drops.push({ type: "gem", x: c.x - 10 * sc, y: c.y, vy: 80 * sc, r: 12 * sc, t: 0, color: PAL.SUN });
            drops.push({ type: "focus", x: c.x + 10 * sc, y: c.y, vy: 80 * sc, r: 12 * sc, t: 0, color: PAL.CYAN });
          }
          if (b.pierce > 0) b.pierce--; else { bullets.splice(i, 1); removed = true; }
          break;
        }
      }
      if (removed) continue;
      for (const e of enemies) {
        if (e.dead || (b.hits && b.hits.has(e))) continue;
        if (Math.hypot(b.x - e.x, b.y - e.y) <= b.r + e.r * 1.1) {
          const isPointBlank = player && Math.hypot(e.x - player.x, e.y - player.y) <= 135 * sc + e.r;
          const hitDmg = isPointBlank ? b.dmg * 1.25 : b.dmg;
          if (isPointBlank) {
            G.score += 15;
            if (G.closePopCd <= 0) {
              G.closePopCd = 0.45;
              texts.push({ x: e.x, y: e.y - e.r - 12 * sc, text: "CLOSE! ×1.25", comic: true, life: 0.65, max: 0.65, color: "#00f5ff", vy: -32 });
            }
          }
          damageEnemy(e, hitDmg, b.x, b.y);
          if (b.firework) {
            b.firework = false;
            for (const ot of enemies) if (ot !== e && !ot.dead && Math.hypot(ot.x - b.x, ot.y - b.y) <= 58 * sc + ot.r) damageEnemy(ot, b.dmg * 0.6);
            explode(b.x, b.y, PAL.PINK, 10, 26 * sc);
          }
          if (b.explode) {
            b.explode = false;
            const rad = b.explodeR || 46 * sc;
            for (const ot of enemies) if (!ot.dead && Math.hypot(ot.x - b.x, ot.y - b.y) <= rad + ot.r) damageEnemy(ot, b.dmg * 0.7, b.x, b.y);
            explode(b.x, b.y, b.tint || "#ff7a3a", 12, rad * 0.55);
          }
          if (b.burn) e.burnT = Math.max(e.burnT || 0, b.burn);
          if (b.pierce > 0) { (b.hits ||= new Set()).add(e); b.pierce--; }
          else { bullets.splice(i, 1); break; }
        }
      }
    }

    for (let i = ebullets.length - 1; i >= 0; i--) {
      const eb = ebullets[i];
      const bdt = G.ultSlowT > 0 ? dt * 0.36 : dt;
      eb.age += bdt; eb.x += eb.vx * bdt; eb.y += eb.vy * bdt;
      if (eb.dead || eb.age >= eb.life || eb.y > H + 30 || eb.y < -40 || eb.x < -30 || eb.x > W + 30) {
        ebullets.splice(i, 1); continue;
      }
      const dist = Math.hypot(eb.x - player.x, eb.y - player.y);
      if (dist <= eb.r + player.r * 0.72) {
        if (eb.pink && player.absorbing) absorbPink(eb);
        else if (eb.pink) {
          // Pink orbs are absorb pickups. Unabsorbed pinks pass through and never chip the core.
          if (!eb.pinkPassed) {
            eb.pinkPassed = true;
            AudioSys.pinkPass();
          }
        } else {
          eb.dead = true;
          hitPlayer({ kind: "bullet", label: eb.style === "needle" ? "針彈" : eb.style === "gear" ? "齒輪彈" : "敵彈" });
        }
        if (!eb.pink || player.absorbing) eb.dead = true;
      } else if (!eb.grazed && !eb.dead && dist <= eb.r + player.r * 2.55) {
        eb.grazed = true;
        G.graze++;
        bumpCombo();
        G.grazeFlashT = 0.28;
        G.score += 35;
        const wasG = G.ultReady;
        G.ultCharge = Math.min(1, G.ultCharge + 0.032);
        if (G.ultCharge >= 1) {
          G.ultReady = true;
          if (!wasG) { G.ultReadyBannerT = 1.35; AudioSys.ultReady(); }
        }
        G.partnerCharge = Math.min(1, G.partnerCharge + 0.022);
        emit("graze", { x: (eb.x + player.x) / 2, y: (eb.y + player.y) / 2 });
        AudioSys.graze();
      }
    }
    for (let i = ebullets.length - 1; i >= 0; i--) {
      if (ebullets[i].dead) ebullets.splice(i, 1);
    }
    for (const e of enemies) {
      if (!e.dead && Math.hypot(e.x - player.x, e.y - player.y) <= e.r * 0.75 + player.r * 0.7) {
        if (e.type !== "boss") damageEnemy(e, 999);
        hitPlayer({ kind: "body", label: e.name || "敵機" });
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = texts.length - 1; i >= 0; i--) {
      const t = texts[i]; t.y += t.vy * dt; t.life -= dt;
      if (t.life <= 0) texts.splice(i, 1);
    }
  }

  function updateWheel(dt) {
    const w = G.wheel;
    if (!w || w.done) return;
    w.spinT += dt;
    const p = clamp(w.spinT / w.dur, 0, 1);
    w.angle += (1 - p * 0.88) * 15 * dt;
    const seg = Math.floor(((w.angle % TAU) + TAU) % TAU / (TAU / WHEEL_PRIZES.length));
    if (seg !== w.lastSeg) { w.lastSeg = seg; AudioSys.wheelTick(); }
    if (p >= 1) {
      w.spinning = false;
      w.done = true;
      w.rewards = [WHEEL_PRIZES[seg], WHEEL_PRIZES[(seg + 4) % WHEEL_PRIZES.length]];
      AudioSys.wheelWin();
    }
  }

  function drawDropItem(ctx, d) {
    const t = d.t || 0;
    const pulse = 1 + 0.08 * Math.sin(t * 6);
    ctx.save();
    ctx.translate(d.x, d.y);

    if (d.type === "shield") {
      // 尖底紋章盾牌徽章（非圓形，青藍能量光圈）
      const r = d.r * 1.15 * pulse;
      ctx.fillStyle = "rgba(0, 245, 255, 0.32)";
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.12, 0, TAU);
      ctx.fill();

      const grad = ctx.createLinearGradient(0, -r, 0, r);
      grad.addColorStop(0, "#7ef9ff");
      grad.addColorStop(1, "#0284c7");
      ctx.fillStyle = grad;
      ctx.strokeStyle = PAL.INK;
      ctx.lineWidth = 2.6 * sc;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.96);
      ctx.quadraticCurveTo(r * 0.55, -r * 0.96, r * 0.86, -r * 0.62);
      ctx.lineTo(r * 0.86, -r * 0.02);
      ctx.quadraticCurveTo(r * 0.72, r * 0.62, 0, r * 1.02);
      ctx.quadraticCurveTo(-r * 0.72, r * 0.62, -r * 0.86, -r * 0.02);
      ctx.lineTo(-r * 0.86, -r * 0.62);
      ctx.quadraticCurveTo(-r * 0.55, -r * 0.96, 0, -r * 0.96);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 內部白色 V 形盾紋
      ctx.strokeStyle = "rgba(255, 255, 255, 0.92)";
      ctx.lineWidth = 2.2 * sc;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(-r * 0.44, -r * 0.24);
      ctx.lineTo(0, r * 0.36);
      ctx.lineTo(r * 0.44, -r * 0.24);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.28, -r * 0.48);
      ctx.lineTo(0, -r * 0.12);
      ctx.lineTo(r * 0.28, -r * 0.48);
      ctx.stroke();
    } else if (d.type === "bomb") {
      // 經典卡通燃燒導火線鐵球炸彈
      const r = d.r * 1.02 * pulse;
      ctx.fillStyle = "rgba(255, 59, 48, 0.36)";
      ctx.beginPath();
      ctx.arc(0, r * 0.08, r * 1.24, 0, TAU);
      ctx.fill();

      // 彎曲導火線
      const tipX = r * 0.68, tipY = -r * 1.02;
      ctx.strokeStyle = PAL.INK;
      ctx.lineWidth = 3.2 * sc;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.72);
      ctx.quadraticCurveTo(r * 0.28, -r * 1.26, tipX, tipY);
      ctx.stroke();
      ctx.strokeStyle = "#f5d08a";
      ctx.lineWidth = 1.6 * sc;
      ctx.stroke();

      // 鐵球本體（深炭紅到鐵黑立體漸層）
      const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.18, r * 0.08, 0, r * 0.1, r * 0.92);
      grad.addColorStop(0, "#6b2430");
      grad.addColorStop(0.45, "#3b1d24");
      grad.addColorStop(1, "#180b0f");
      ctx.fillStyle = grad;
      ctx.strokeStyle = "#7a1f28";
      ctx.lineWidth = 2.4 * sc;
      ctx.beginPath();
      ctx.arc(0, r * 0.12, r * 0.86, 0, TAU);
      ctx.fill();
      ctx.stroke();

      // 金屬引信蓋帽
      ctx.fillStyle = "#8a94a0";
      ctx.strokeStyle = PAL.INK;
      ctx.lineWidth = 1.8 * sc;
      roundRectPath(ctx, -r * 0.34, -r * 0.92, r * 0.68, r * 0.32, 2 * sc);
      ctx.fill();
      ctx.stroke();

      // 白紅高光點
      ctx.fillStyle = "rgba(255, 220, 220, 0.85)";
      ctx.beginPath();
      ctx.ellipse(-r * 0.3, -r * 0.18, r * 0.22, r * 0.12, -0.55, 0, TAU);
      ctx.fill();

      // 閃爍金黃／橘紅四芒火花星
      const sp = 0.72 + 0.38 * Math.sin(t * 22);
      const sr = r * 0.44 * sp;
      ctx.save();
      ctx.translate(tipX, tipY);
      ctx.rotate(t * 9);
      ctx.fillStyle = Math.sin(t * 28) > 0 ? "#ffe066" : "#ff6b35";
      ctx.strokeStyle = "#ff2a2a";
      ctx.lineWidth = 1 * sc;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4;
        const rad = i % 2 === 0 ? sr : sr * 0.34;
        if (i === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
        else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (d.type === "focus") {
      // 旋轉霓虹青菱形狙擊準心
      const r = d.r * 1.12 * pulse;
      ctx.fillStyle = "rgba(0, 245, 255, 0.22)";
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.18, 0, TAU);
      ctx.fill();

      // 外層旋轉瞄準括號框
      ctx.save();
      ctx.rotate(t * 2.2);
      ctx.strokeStyle = "#00f5ff";
      ctx.lineWidth = 2.0 * sc;
      ctx.lineCap = "round";
      const br = r * 1.12;
      const len = r * 0.38;
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 2);
        ctx.beginPath();
        ctx.moveTo(br - len, -br);
        ctx.lineTo(br, -br);
        ctx.lineTo(br, -br + len);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();

      // 45° 旋轉菱形晶體徽章
      ctx.fillStyle = "#0c2742";
      ctx.strokeStyle = "#00f5ff";
      ctx.lineWidth = 2.4 * sc;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.92);
      ctx.lineTo(r * 0.92, 0);
      ctx.lineTo(0, r * 0.92);
      ctx.lineTo(-r * 0.92, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 四向白色準心刻度線與中心亮點
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2.0 * sc;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.72); ctx.lineTo(0, -r * 0.28);
      ctx.moveTo(0, r * 0.28);  ctx.lineTo(0, r * 0.72);
      ctx.moveTo(-r * 0.72, 0); ctx.lineTo(-r * 0.28, 0);
      ctx.moveTo(r * 0.28, 0);  ctx.lineTo(r * 0.72, 0);
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.16, 0, TAU);
      ctx.fill();
    } else {
      // gem（金幣／積分幣）：3D 旋轉立體金幣
      const r = d.r * 0.92;
      const spin = Math.max(0.28, Math.abs(Math.cos(t * 6.5)));
      ctx.fillStyle = "rgba(255, 224, 102, 0.28)";
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.18, 0, TAU);
      ctx.fill();

      ctx.save();
      ctx.scale(spin, 1);
      // 外圈亮金 + 深色厚重邊框
      ctx.fillStyle = "#ffe066";
      ctx.strokeStyle = PAL.INK;
      ctx.lineWidth = 2.4 * sc;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TAU);
      ctx.fill();
      ctx.stroke();

      // 內凹琥珀金幣面
      ctx.fillStyle = "#d97706";
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.72, 0, TAU);
      ctx.fill();

      // 中央金色立體浮雕菱形
      ctx.fillStyle = "#ffe885";
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.44);
      ctx.lineTo(r * 0.34, 0);
      ctx.lineTo(0, r * 0.44);
      ctx.lineTo(-r * 0.34, 0);
      ctx.closePath();
      ctx.fill();

      // 左上角白色高光弧
      ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
      ctx.lineWidth = 1.6 * sc;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.8, Math.PI * 1.08, Math.PI * 1.56);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  function renderWorld(ctx, overlayOnly = false) {
    // Drops & Crates
    for (const d of drops) drawDropItem(ctx, d);
    for (const c of crates) {
      ctx.save(); ctx.translate(c.x, c.y);
      const s = c.r;
      ctx.strokeStyle = PAL.INK; ctx.lineWidth = 1.6 * sc;
      ctx.beginPath(); ctx.moveTo(-s * 0.85, -s * 0.9); ctx.lineTo(0, 0); ctx.lineTo(s * 0.85, -s * 0.9); ctx.stroke();
      ctx.fillStyle = c.flash > 0 ? "#ffffff" : "#ff6b4a";
      ctx.beginPath(); ctx.arc(0, -s * 0.9, s * 0.88, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = c.flash > 0 ? "#ffffff" : PAL.SUN;
      roundRectPath(ctx, -s * 0.68, -s * 0.2, s * 1.36, s * 1.05, 4 * sc); ctx.fill(); ctx.stroke();
      ctx.fillStyle = PAL.PAPER; ctx.font = "900 " + (12 * sc) + "px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("★", 0, s * 0.32);
      ctx.restore();
    }

    // Super Tech Orbs & Orbiting Planets & Airstrikes
    if (player && player.tech.orbit > 0) {
      const n = player.evos.orbit ? 4 : player.tech.orbit + 1;
      const rad = (54 + (player.evos.orbit ? 10 : 0)) * sc;
      for (let i = 0; i < n; i++) {
        const a = player.orbitA + (i / n) * TAU;
        const ox = player.x + Math.cos(a) * rad, oy = player.y + Math.sin(a) * rad;
        ctx.save(); ctx.translate(ox, oy);
        ctx.fillStyle = player.evos.orbit ? "#ffe066" : "#f4b942"; ctx.strokeStyle = PAL.INK; ctx.lineWidth = 2 * sc;
        ctx.beginPath(); ctx.arc(0, 0, (player.evos.orbit ? 10.5 : 8) * sc, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
    }
    for (const o of techOrbs) {
      ctx.save();
      if (o.kind === "tesla") {
        ctx.strokeStyle = o.evo ? "#c792ff" : "#5ce1ff"; ctx.lineWidth = (o.evo ? 3 : 2) * sc;
        for (const lk of o.links) { ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo((o.x + lk.x) / 2 + rand(-12, 12), (o.y + lk.y) / 2); ctx.lineTo(lk.x, lk.y); ctx.stroke(); }
        ctx.fillStyle = o.evo ? "#2f1b47" : "#5ce1ff"; ctx.strokeStyle = o.evo ? "#e6c7ff" : PAL.INK; ctx.lineWidth = 2.4 * sc;
        ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, TAU); ctx.fill(); ctx.stroke();
      } else {
        ctx.fillStyle = "#7effb2"; ctx.strokeStyle = PAL.INK; ctx.lineWidth = 2 * sc;
        ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, TAU); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    }
    for (const as of airstrikes) {
      if (as.t < 0) continue;
      const p = clamp(as.t / as.dur, 0, 1);
      ctx.save();
      ctx.strokeStyle = "rgba(255, 75, 75, 0.72)"; ctx.lineWidth = 1.6 * sc;
      ctx.beginPath(); ctx.moveTo(as.x, 0); ctx.lineTo(as.x, as.y); ctx.stroke();
      ctx.fillStyle = "rgba(255, 90, 60, " + (0.14 + p * 0.25) + ")";
      ctx.beginPath(); ctx.arc(as.x, as.y, as.rad, 0, TAU); ctx.fill();
      ctx.strokeStyle = "#fff4c7"; ctx.lineWidth = 2 * sc;
      ctx.beginPath(); ctx.arc(as.x, as.y, as.rad * (1 - p * 0.85), 0, TAU); ctx.stroke();
      ctx.restore();
    }

    // Enemies & Bosses
    for (const e of enemies) {
      const sz = e.type === "boss" ? e.r * 3.1 : e.r * 3.4;
      if (e.chargeT > 0 && player && e.type !== "boss") {
        ctx.save();
        if (e.type === "dragonfly") {
          const p = clamp(1 - e.chargeT / Math.max(0.01, e.chargeMax || 0.72), 0, 1);
          ctx.strokeStyle = "rgba(255, 58, 74, " + (0.45 + p * 0.5) + ")";
          ctx.lineWidth = (1.5 + p * 2.2) * sc;
          ctx.setLineDash([10 * sc, 5 * sc]);
          ctx.beginPath();
          ctx.moveTo(e.x, e.y);
          ctx.lineTo(e.x + Math.cos(e.laserAng) * H * 1.2, e.y + Math.sin(e.laserAng) * H * 1.2);
          ctx.stroke();
        } else {
          ctx.strokeStyle = "rgba(255, 224, 92, 0.55)"; ctx.lineWidth = 1.8 * sc; ctx.setLineDash([7 * sc, 7 * sc]);
          ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(player.x, player.y); ctx.stroke();
        }
        ctx.restore();
      }
      if (e.diveTelegraphT > 0 && player && e.type === "bat") {
        ctx.save();
        ctx.strokeStyle = "rgba(255, 211, 77, 0.85)"; ctx.lineWidth = 2 * sc; ctx.setLineDash([6 * sc, 6 * sc]);
        ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(player.x, player.y); ctx.stroke();
        ctx.setLineDash([]);
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.font = "900 " + (18 * sc) + "px sans-serif";
        inkLabel(ctx, "!", e.x, e.y - e.r * 1.4, PAL.SUN, PAL.INK, 3.5 * sc);
        ctx.restore();
      }
      if (e.type === "boss" && e.chargeT > 0 && player) {
        const tel = e.telegraph || { type: "aim" };
        const p = 1 - clamp(e.chargeT / Math.max(0.001, e.chargeMax), 0, 1);
        ctx.save();
        ctx.setLineDash([8 * sc, 7 * sc]);
        ctx.lineWidth = (1.8 + p * 1.4) * sc;
        if (tel.type === "aim" || tel.type === "fan" || tel.type === "sweep") {
          ctx.strokeStyle = "rgba(255, 224, 92, " + (0.45 + p * 0.4) + ")";
          ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(player.x, player.y); ctx.stroke();
        }
        if (tel.type === "column" || tel.type === "rain") {
          ctx.strokeStyle = "rgba(255, 120, 70, " + (0.4 + p * 0.35) + ")";
          for (const ox of [-36, 0, 36]) {
            ctx.beginPath(); ctx.moveTo(e.x + ox * sc, e.y); ctx.lineTo(e.x + ox * sc, H - 40 * sc); ctx.stroke();
          }
        }
        if (tel.type === "ring" || tel.type === "arc" || tel.type === "broadside") {
          ctx.strokeStyle = "rgba(255, 90, 90, " + (0.38 + p * 0.4) + ")";
          ctx.beginPath(); ctx.arc(e.x, e.y, e.r * (1.3 + p * 0.8), 0, TAU); ctx.stroke();
        }
        if (tel.type === "pink") {
          ctx.setLineDash([]);
          ctx.strokeStyle = "rgba(255, 79, 163, " + (0.5 + p * 0.4) + ")";
          ctx.beginPath(); ctx.arc(e.x, e.y + e.r * 0.4, (18 + p * 16) * sc, 0, TAU); ctx.stroke();
        }
        ctx.restore();
      }
      if (!overlayOnly) {
        ctx.save(); ctx.translate(e.x, e.y);
        drawAircraft3D(ctx, e.type === "boss" ? "bosses" : "enemies", e.index, sz, sz, {
          facingUp: false, bank: e.bank, flash: e.flash, scale: sc, time: G.time, glintPhase: e.index * 0.5, fallbackColor: e.color,
        });
        ctx.restore();
      }
      if (e.type !== "boss" && e.large && e.hp < e.maxhp) {
        const bw = e.r * 2.2;
        ctx.fillStyle = PAL.INK; ctx.fillRect(e.x - bw / 2 - 1, e.y - e.r * 1.65 - 1, bw + 2, 5 * sc + 2);
        ctx.fillStyle = e.color; ctx.fillRect(e.x - bw / 2, e.y - e.r * 1.65, bw * clamp(e.hp / e.maxhp, 0, 1), 5 * sc);
      }
      if (e.type === "boss" && e.barkT > 0 && e.barkText) {
        const bw2 = Math.min(W * 0.56, 190 * sc), bh2 = 28 * sc;
        const bx2 = clamp(e.x + e.r * 0.4, 10 * sc, W - bw2 - 10 * sc), by2 = Math.max(92 * sc, e.y - e.r * 1.45);
        ctx.save(); ctx.globalAlpha = clamp(e.barkT / 0.35, 0, 1);
        inkPanel(ctx, bx2, by2, bw2, bh2, PAL.PAPER, 8 * sc, 2 * sc);
        ctx.fillStyle = PAL.INK; ctx.font = "900 " + (11.5 * sc) + "px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("💬 " + e.barkText, bx2 + bw2 / 2, by2 + bh2 / 2, bw2 - 12 * sc);
        ctx.restore();
      }
    }

    // Particles
    for (const p of (overlayOnly ? [] : particles)) {
      const rem = clamp(p.life / p.max, 0, 1), age = 1 - rem;
      ctx.save(); ctx.globalAlpha = Math.min(1, rem * 2.4);
      if (p.fx === "puff") {
        const r = p.size * (0.65 + age * 0.85);
        ctx.fillStyle = "#f4e2bc"; ctx.strokeStyle = PAL.INK; ctx.lineWidth = 1.6 * sc;
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.fill(); ctx.stroke();
      } else if (p.fx === "shock") {
        const r = p.size * (1 - rem * rem);
        ctx.strokeStyle = p.color; ctx.lineWidth = (2 + 6 * rem) * sc;
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * rem, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }

    // Sustained Ultimate FX
    if (player && G.ultFx && G.ultActiveT > 0) {
      const fx = G.ultFx;
      ctx.save();
      if (fx.kind === "flare") {
        const half = (fx.beamW || 34) * sc;
        ctx.fillStyle = "rgba(255, 196, 64, 0.22)";
        ctx.fillRect(player.x - half, 0, half * 2, player.y);
        ctx.fillStyle = "rgba(255, 244, 180, 0.55)";
        ctx.fillRect(player.x - half * 0.28, 0, half * 0.56, player.y);
      } else if (fx.kind === "helix") {
        ctx.strokeStyle = "rgba(255, 140, 50, 0.8)"; ctx.lineWidth = 3.2 * sc;
        for (const s of [-1, 1]) {
          ctx.beginPath();
          for (let i = 0; i < 18; i++) {
            const yy = player.y - i * 22 * sc;
            const xx = player.x + Math.sin(fx.t * 10 + i * 0.55 + (s > 0 ? 0 : Math.PI)) * 28 * sc;
            if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
          }
          ctx.stroke();
        }
      } else if (fx.kind === "arcane") {
        ctx.strokeStyle = "rgba(184, 150, 255, 0.85)"; ctx.lineWidth = 2.4 * sc;
        ctx.beginPath(); ctx.arc(fx.lockX, fx.lockY, 72 * sc, 0, TAU); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(fx.lockX - 90 * sc, fx.lockY - 90 * sc); ctx.lineTo(fx.lockX + 90 * sc, fx.lockY + 90 * sc); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(fx.lockX + 90 * sc, fx.lockY - 90 * sc); ctx.lineTo(fx.lockX - 90 * sc, fx.lockY + 90 * sc); ctx.stroke();
      } else if (fx.kind === "cyclone") {
        const rad = (fx.rad || 168) * sc;
        ctx.strokeStyle = "rgba(82, 209, 160, 0.7)"; ctx.lineWidth = 3 * sc;
        ctx.beginPath(); ctx.arc(player.x, player.y, rad * (0.55 + 0.1 * Math.sin(fx.t * 8)), 0, TAU); ctx.stroke();
        ctx.beginPath(); ctx.arc(player.x, player.y, rad, 0, TAU); ctx.stroke();
      } else if (fx.kind === "crimson") {
        ctx.fillStyle = "rgba(120, 190, 255, 0.08)";
        ctx.fillRect(0, 0, W, H);
      }
      ctx.restore();
    }

    // Player Bullets & Enemy Bullets
    const isCyberBullets = Meta.theme === "cyber";
    for (const b of (overlayOnly ? [] : bullets)) {
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(Math.atan2(b.vx, -b.vy));
      if (isCyberBullets) {
        const col = b.style === "plasma" ? "#00f5ff"
          : b.style === "flame" ? (b.tint || "#ff4fa3")
          : b.style === "rocket" ? "#38bdf8"
          : "#00f5ff";
        const r = b.r;
        // 外層半透明發光膠囊
        ctx.save();
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = col;
        roundRectPath(ctx, -r * 0.95, -r * 2.55, r * 1.9, r * 4.5, r * 0.95);
        ctx.fill();
        ctx.restore();
        // 中層霓虹光束本體
        ctx.fillStyle = col;
        roundRectPath(ctx, -r * 0.52, -r * 2.2, r * 1.04, r * 3.7, r * 0.52);
        ctx.fill();
        // plasma 額外橫向磁環
        if (b.style === "plasma") {
          ctx.strokeStyle = "#ff2a85";
          ctx.lineWidth = 1.6 * sc;
          ctx.beginPath();
          ctx.ellipse(0, -r * 0.7, r * 1.15, r * 0.32, 0, 0, TAU);
          ctx.stroke();
        }
        // 內層純白雷射核心
        ctx.fillStyle = "#ffffff";
        roundRectPath(ctx, -r * 0.24, -r * 1.9, r * 0.48, r * 2.9, r * 0.24);
        ctx.fill();
      } else {
        ctx.fillStyle = b.tint || "#ffd34d"; ctx.strokeStyle = PAL.INK; ctx.lineWidth = 1.6 * sc;
        ctx.beginPath(); ctx.moveTo(0, -b.r * 2); ctx.lineTo(b.r * 0.9, b.r * 1.1); ctx.lineTo(-b.r * 0.9, b.r * 1.1); ctx.closePath();
        ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    }
    for (const b of (overlayOnly ? [] : ebullets)) {
      ctx.save(); ctx.translate(b.x, b.y);
      if (b.pinkStar) {
        ctx.strokeStyle = "rgba(255, 130, 196, 0.85)"; ctx.lineWidth = 1.8 * sc;
        ctx.beginPath(); ctx.arc(0, 0, b.r * 1.4, 0, TAU); ctx.stroke();
        ctx.rotate(b.age * 2.8);
        ctx.fillStyle = "#ff5ca8"; ctx.strokeStyle = PAL.INK; ctx.lineWidth = 1.5 * sc;
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * TAU - Math.PI / 2, rad = i % 2 ? b.r * 0.55 : b.r * 1.2;
          if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad); else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (b.heartPink) {
        ctx.strokeStyle = "rgba(255, 211, 77, 0.88)"; ctx.lineWidth = 2 * sc;
        ctx.beginPath(); ctx.arc(0, 0, b.r * 1.45, 0, TAU); ctx.stroke();
        ctx.fillStyle = PAL.PINK; ctx.strokeStyle = PAL.INK; ctx.lineWidth = 1.6 * sc;
        ctx.beginPath(); ctx.moveTo(0, b.r * 0.9);
        ctx.bezierCurveTo(b.r * 1.2, b.r * 0.15, b.r * 1.1, -b.r, 0, -b.r * 0.3);
        ctx.bezierCurveTo(-b.r * 1.1, -b.r, -b.r * 1.2, b.r * 0.15, 0, b.r * 0.9);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (b.pink) {
        ctx.strokeStyle = "rgba(255, 170, 220, 0.95)"; ctx.lineWidth = 2.2 * sc;
        ctx.beginPath(); ctx.arc(0, 0, b.r * 1.38, 0, TAU); ctx.stroke();
        ctx.fillStyle = PAL.PINK; ctx.strokeStyle = PAL.INK; ctx.lineWidth = 1.8 * sc;
        ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = "#fff6fb"; ctx.lineWidth = 1.8 * sc;
        ctx.beginPath(); ctx.moveTo(-b.r * 0.42, 0); ctx.lineTo(b.r * 0.42, 0); ctx.moveTo(0, -b.r * 0.42); ctx.lineTo(0, b.r * 0.42); ctx.stroke();
      } else {
        ctx.fillStyle = b.color; ctx.strokeStyle = PAL.INK; ctx.lineWidth = 1.8 * sc;
        ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = PAL.PAPER; ctx.beginPath(); ctx.arc(-b.r * 0.25, -b.r * 0.28, b.r * 0.28, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }

    // Player & Partner Aircraft + Suction Vortex
    if (player) {
      const pf = Meta.pilotDef();
      if (player.absorbing) {
        const vr = (106 + Math.sin(G.time * 10) * 6) * sc;
        ctx.save(); ctx.translate(player.x, player.y);
        ctx.fillStyle = "rgba(255, 79, 163, 0.10)"; ctx.beginPath(); ctx.arc(0, 0, vr, 0, TAU); ctx.fill();
        ctx.rotate(G.time * 4.2); ctx.strokeStyle = PAL.PINK; ctx.lineWidth = 2.4 * sc; ctx.setLineDash([12 * sc, 9 * sc]);
        ctx.beginPath(); ctx.arc(0, 0, vr, 0, TAU); ctx.stroke();
        ctx.restore();
        // Suction energy ribbons from nearby pink bullets
        ctx.save(); ctx.strokeStyle = "rgba(255, 137, 196, 0.72)"; ctx.lineWidth = 2 * sc;
        for (const b of ebullets) {
          if (!b.pink || b.dead) continue;
          const dx = player.x - b.x, dy = player.y - b.y;
          if (dx * dx + dy * dy <= 145 * sc * 145 * sc) {
            ctx.beginPath(); ctx.moveTo(b.x, b.y);
            ctx.quadraticCurveTo((b.x + player.x) / 2 + dy * 0.16, (b.y + player.y) / 2 - dx * 0.16, player.x, player.y); ctx.stroke();
          }
        }
        ctx.restore();
      }
      const shipA = FEEL ? FEEL.shipAlpha(player.invuln, G.time) : 1;
      ctx.save();
      ctx.globalAlpha = shipA;
      {
        if (!overlayOnly) {
        // Wingmen flanking
        for (let slot = 1; slot <= player.wings; slot++) {
          for (const s of [-1, 1]) {
            ctx.save();
            ctx.translate(player.x + s * (38 + (slot - 1) * 26) * sc, player.y + (10 + (slot - 1) * 16) * sc);
            drawAircraft3D(ctx, "pilots", pf.index, 46 * sc, 46 * sc, { facingUp: true, bank: player.bank, scale: sc * 0.75, time: G.time, fallbackColor: PAL.SUN });
            ctx.restore();
          }
        }
        // Co-Pilot SWITCH partner plane
        if (G.partnerActiveT > 0) {
          const ptf = Meta.pilotDef(G.partnerId);
          const px = clamp(player.x + 56 * sc * Math.sin(G.time * 2.8), 24 * sc, W - 24 * sc);
          const py = clamp(player.y + 18 * sc, 70 * sc, H - 70 * sc);
          ctx.save(); ctx.translate(px, py);
          drawAircraft3D(ctx, "pilots", ptf.index, 64 * sc, 64 * sc, { facingUp: true, bank: 0, scale: sc * 0.85, time: G.time, fallbackColor: ptf.color });
          ctx.restore();
        }
        ctx.save();
        ctx.translate(player.x, player.y);
        drawSkinAura(ctx, 36 * sc, Meta.equippedSkin, G.time);
        drawAircraft3D(ctx, "pilots", pf.index, 82 * sc, 82 * sc, {
          facingUp: true, bank: player.bank, scale: sc, time: G.time, skinTint: Meta.skinDef().tint, fallbackColor: pf.color,
        });
        ctx.restore();
        }
        // Shield halo & overhead indicator
        if (player.shield > 0) {
          ctx.strokeStyle = "rgba(127, 228, 255, 0.75)"; ctx.lineWidth = (2 + player.shield * 0.6) * sc;
          ctx.beginPath(); ctx.arc(player.x, player.y, player.r * 2.35, 0, TAU); ctx.stroke();
        }
        if (player.wingShieldT > 0) {
          ctx.strokeStyle = "rgba(126, 255, 204, 0.8)"; ctx.lineWidth = 2.6 * sc;
          ctx.beginPath(); ctx.ellipse(player.x, player.y, player.r * 3.1, player.r * 2.2, 0, 0, TAU); ctx.stroke();
        }
        if (player.shield > 0 || player.focusT > 0) {
          ctx.save(); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = "900 " + (11 * sc) + "px sans-serif";
          const bd = (player.shield > 0 ? "🛡".repeat(player.shield) : "") + (player.focusT > 0 ? " ◎" : "");
          inkLabel(ctx, bd.trim(), player.x, player.y - 42 * sc, player.focusT > 0 ? PAL.CYAN : PAL.SUN, PAL.INK, 3 * sc);
          ctx.restore();
        }
        // 擦彈感應外環（平時淡青虛線，擦彈瞬間發亮）
        const grazeAlpha = G.grazeFlashT > 0 ? clamp(0.28 + (G.grazeFlashT / 0.28) * 0.5, 0, 0.78) : 0.16;
        ctx.save();
        ctx.strokeStyle = "rgba(0, 245, 255, " + grazeAlpha + ")";
        ctx.lineWidth = (G.grazeFlashT > 0 ? 2.4 : 1.4) * sc;
        ctx.setLineDash([6 * sc, 6 * sc]);
        ctx.beginPath(); ctx.arc(player.x, player.y, player.r * 2.55, 0, TAU); ctx.stroke();
        ctx.restore();
        // 精準微判定核心（深色高對比外框＋脈動霓虹能量環＋純白亮點）
        const corePulse = 1 + 0.14 * Math.sin(G.time * 11);
        const coreR = Math.max(4.6 * sc, player.r * 0.62);
        ctx.save();
        ctx.fillStyle = "rgba(10, 14, 24, 0.85)";
        ctx.beginPath(); ctx.arc(player.x, player.y, coreR + 2.2 * sc, 0, TAU); ctx.fill();
        ctx.strokeStyle = player.absorbing ? "#ff2a85" : "#00f5ff";
        ctx.lineWidth = 2.0 * sc;
        ctx.beginPath(); ctx.arc(player.x, player.y, coreR * corePulse, 0, TAU); ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(player.x, player.y, Math.max(2.6 * sc, coreR * 0.52), 0, TAU); ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    // Floating Comic Pop Texts
    for (const t of texts) {
      ctx.save(); ctx.globalAlpha = clamp(t.life / t.max, 0, 1);
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = (t.comic ? "italic 900 " + (16 * sc) : "800 " + (13 * sc)) + "px sans-serif";
      inkLabel(ctx, t.text, t.x, t.y, t.color, PAL.INK, 3.5 * sc);
      ctx.restore();
    }
  }

  window.CA_COMBAT = {
    G, WHEEL_PRIZES, events, get W() { return W; }, get H() { return H; }, get sc() { return sc; },
    get player() { return player; }, get bullets() { return bullets; }, get ebullets() { return ebullets; },
    get enemies() { return enemies; }, get crates() { return crates; }, get drops() { return drops; }, get bombDrops() { return bombDrops; },
    setViewport, startRun, startWave, spawnBoss, spawnEnemy, spawnFormation, shootEnemyBullet, gainXp, openDraft, pickDraft, rerollDraft,
    openLuckyWheel, spinOrCollectWheel, updateWheel, triggerSwitch, triggerUlt, useBomb, damageEnemy, finishRun,
    updatePlaying, renderWorld, absorbPink, clearUltState, hitPlayer, restoreSavedPilot,
  };
})();
