"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");

// Lightweight Canvas2D + DOM + WebAudio Offline/Mock harness for deterministic E2E testing
function makeCanvasCtx() {
  const noop = () => {};
  return new Proxy({
    measureText: (t) => ({ width: String(t || "").length * 10 }),
    createLinearGradient: () => ({ addColorStop: noop }),
    createRadialGradient: () => ({ addColorStop: noop }),
    getImageData: () => ({ data: new Uint8ClampedArray(16) }),
    save: noop, restore: noop, beginPath: noop, closePath: noop,
    moveTo: noop, lineTo: noop, quadraticCurveTo: noop, bezierCurveTo: noop,
    arc: noop, rect: noop, fillRect: noop, strokeRect: noop, clearRect: noop,
    fill: noop, stroke: noop, fillText: noop, strokeText: noop, clip: noop,
    drawImage: noop, translate: noop, rotate: noop, scale: noop, setTransform: noop,
    setLineDash: noop, roundRect: noop,
  }, {
    set(t, k, v) { t[k] = v; return true; },
    get(t, k) { return k in t ? t[k] : noop; },
  });
}

function makeFakeAudioCtx() {
  const param = () => ({
    value: 0,
    setValueAtTime: () => {},
    linearRampToValueAtTime: () => {},
    exponentialRampToValueAtTime: () => {},
    setTargetAtTime: () => {},
    cancelScheduledValues: () => {},
    setValueCurveAtTime: () => {},
  });
  const node = () => ({
    connect: () => {}, disconnect: () => {},
    gain: param(), frequency: param(), Q: param(), detune: param(),
    start: () => {}, stop: () => {}, buffer: null, loop: false, type: "sine",
  });
  return {
    sampleRate: 32000,
    currentTime: 0,
    state: "running",
    destination: {},
    resume: () => Promise.resolve(),
    createGain: node,
    createOscillator: node,
    createBiquadFilter: node,
    createDynamicsCompressor: () => ({
      connect: () => {}, threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(),
    }),
    createBufferSource: node,
    createBuffer: (ch, len, sr) => {
      const chans = Array.from({ length: ch }, () => new Float32Array(len));
      return { numberOfChannels: ch, length: len, sampleRate: sr, getChannelData: (i) => chans[i] };
    },
  };
}

function createHarness(viewW = 430, viewH = 860) {
  const store = Object.create(null);
  const ctx = makeCanvasCtx();
  const canvas = {
    width: viewW, height: viewH, style: {},
    getContext: () => ctx,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: viewW, height: viewH }),
    addEventListener: () => {},
    setPointerCapture: () => {},
  };
  let storageWrites = 0;
  const win = {
    innerWidth: viewW, innerHeight: viewH, devicePixelRatio: 2,
    AudioContext: function () { return makeFakeAudioCtx(); },
    Image: function () { return { complete: true, naturalWidth: 960, naturalHeight: 640 }; },
    localStorage: {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { storageWrites++; store[k] = String(v); },
    },
    addEventListener: () => {},
    requestAnimationFrame: () => 1,
    performance: { now: () => 1000 },
    Math, Date, Set, Map, JSON, Object, Array, Float32Array, Uint8ClampedArray,
    Promise, Error, setTimeout, clearTimeout,
  };
  win.window = win;
  win.document = {
    hidden: false,
    createElement: (tag) => {
      if (tag === "canvas") return { width: 320, height: 320, getContext: () => makeCanvasCtx(), toDataURL: () => "data:image/png;base64,xx" };
      if (tag === "a") return { click: () => {}, href: "", download: "" };
      return {};
    },
    getElementById: (id) => (id === "game" ? canvas : null),
    addEventListener: () => {},
  };

  vm.createContext(win);
  for (const f of ["src/data.js", "src/feel.js", "src/perf.js", "src/daily.js", "src/share.js", "src/audio.js", "src/art.js", "src/combat.js", "src/pixi_stage.js", "src/ui.js", "src/main.js"]) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), win, { filename: f });
  }
  win.__ca.storageWrites = () => storageWrites;
  win.__ca.readStore = (k) => (k in store ? store[k] : null);
  win.__ca.FEEL = win.CA_FEEL;
  win.__ca.PERF = win.CA_PERF;
  win.__ca.DAILY = win.CA_DAILY;
  win.__ca.SHARE = win.CA_SHARE;
  return win.__ca;
}

async function runTests() {
  console.log("1) Loading headless E2E harness at 430x860...");
  const app = createHarness(430, 860);
  const { DATA, AUDIO, COMBAT, PIXI: PX, UI, updateFrame, renderFrame, onDown, onMove, onUp } = app;
  const { G } = COMBAT;
  const { Meta, TECHS, PLUGINS, PILOTS, ACHIEVEMENTS, CHAPTERS, SKINS } = DATA;

  assert.strictEqual(CHAPTERS.length, 10, "Must have 10 story chapters");
  assert.strictEqual(PILOTS.length, 6, "Must have 6 pilots");
  assert.ok(ACHIEVEMENTS.length >= 100, "Must have >=100 achievements (got " + ACHIEVEMENTS.length + ")");
  assert.strictEqual(SKINS.length, 11, "Must have 11 skins");

  // 2) Verify Howler.js + real CC0 orchestral BGM & recorded SFX assets on disk
  console.log("2) Verifying Howler.js & real CC0 audio assets...");
  assert.ok(fs.existsSync(path.join(ROOT, "vendor/howler.min.js")), "vendor/howler.min.js must exist");
  for (const bgm of ["audio/bgm_adventure.mp3", "audio/bgm_boss.mp3"]) {
    const st = fs.statSync(path.join(ROOT, bgm));
    assert.ok(st.size > 100000, bgm + " must be valid studio audio > 100KB (got " + st.size + ")");
  }
  const sfxSrc = fs.readFileSync(path.join(ROOT, "src/audio.js"), "utf8");
  const refs = [...sfxSrc.matchAll(/"(audio\/[^"]+\.mp3)"/g)].map((m) => m[1]);
  assert.ok(refs.length >= 30, "Expected >= 30 real audio asset references, got " + refs.length);
  for (const rel of new Set(refs)) {
    const st = fs.statSync(path.join(ROOT, rel));
    assert.ok(st.size > 1024, rel + " must exist and be > 1KB (got " + st.size + ")");
  }
  AUDIO.init(); AUDIO.wake(); AUDIO.syncScene(0.72); AUDIO.syncBoss(true); AUDIO.syncBoss(false);
  for (const fn of ["uiClick", "uiBounce", "coinFly", "starStamp", "shoot", "hit", "kill", "pinkAbsorb", "ultActivate", "switchStinger", "alertSiren", "teslaZap", "evoFanfare", "wheelTick", "wheelWin", "barBreak", "clearSlam", "crateBreak", "focusPickup", "pinkStarSpawn", "comicPanel", "bossEnter", "bombLaunch", "bombWhistle", "hurt", "introFanfare", "graze", "bulletTime", "eliteCancel", "ultReady", "dailyClear", "shareOk", "tutorialStep", "pinkPass"]) {
    assert.strictEqual(typeof AUDIO[fn], "function", "AudioSys." + fn + " must exist");
    AUDIO[fn](1);
  }

  // 3) Intro -> Menu -> Patrol claim -> Story Cutscene -> Gameplay
  console.log("3) Verifying Intro, Patrol, Story Map, Comic Cutscene...");
  assert.strictEqual(G.state, "intro");
  renderFrame();
  updateFrame(0.5);
  assert.ok(UI.ui.introSkip, "Intro Skip hitbox should be set");
  onDown(UI.ui.introSkip.x + 5, UI.ui.introSkip.y + 5);
  assert.strictEqual(G.state, "menu");
  renderFrame();
  // Fast-forward patrol timer and claim
  Meta.patrolAt -= 600000;
  assert.ok(Meta.patrolPending().pts > 0, "Patrol pending points should accrue");
  const ptsBefore = Meta.points;
  onDown(UI.ui.menuPatrol.x + 5, UI.ui.menuPatrol.y + 5);
  assert.ok(Meta.points > ptsBefore, "Patrol claim should grant points");

  // Enter Story Mode & launch Chapter 1 Cutscene
  onDown(UI.ui.menuStory.x + 5, UI.ui.menuStory.y + 5);
  assert.strictEqual(G.state, "story");
  renderFrame();
  onDown(UI.ui.storyPlay.x + 5, UI.ui.storyPlay.y + 5);
  assert.strictEqual(G.state, "cutscene");
  renderFrame();
  // Verify all 10 chapters carry complete 4-act script metadata (act, 5+ panels, epilogue, 3 boss barks)
  assert.strictEqual(CHAPTERS.length, 10, "Must have exactly 10 story chapters");
  for (const ch of CHAPTERS) {
    assert.ok(ch.act && ch.act.length > 0, ch.code + " must define act label");
    assert.ok(Array.isArray(ch.lines) && ch.lines.length >= 5, ch.code + " must have at least 5 comic panels");
    assert.ok(ch.epilogue && ch.epilogue.length > 10, ch.code + " must define post-clear epilogue");
    assert.ok(Array.isArray(ch.bossBarks) && ch.bossBarks.length === 3, ch.code + " must define 3 phase boss barks");
  }
  // Advance comic panels until mission launches
  for (let i = 0; i < 10 && G.state === "cutscene"; i++) {
    onDown(UI.ui.cutNext.x + 5, UI.ui.cutNext.y + 5);
    renderFrame();
  }
  assert.strictEqual(G.state, "playing", "Cutscene should transition to active Story combat");

  // 4) Pink bullet / Heart-Pink / Pink Star absorb + Release Vortex + Stunts + Co-Pilot SWITCH!
  console.log("4) Verifying Hold-Drag / Release Pink Absorb, Heart-Pink, Pink Star, SWITCH!...");
  const p = COMBAT.player;
  p.hasDragged = true; // Simulate touch release mode (absorbing)
  COMBAT.shootEnemyBullet(p.x, p.y - 6, Math.PI / 2, 0, { pink: true, heartPink: true, r: 10 });
  COMBAT.shootEnemyBullet(p.x, p.y - 6, Math.PI / 2, 0, { pink: true, pinkStar: true, r: 10 });
  const pinks0 = G.pinks;
  updateFrame(0.016);
  assert.strictEqual(G.pinks, pinks0 + 2, "Should absorb both Heart-Pink and Pink Star");
  assert.ok(p.frenzyT > 0, "Heart-Pink should activate Twin-Drill frenzy");

  // Fill SWITCH and Ult + Test 3-act Choreographed Bomb Sequence
  G.partnerCharge = 1.0;
  assert.strictEqual(COMBAT.triggerSwitch(), true, "SWITCH co-pilot should trigger cleanly");
  assert.ok(G.partnerActiveT > 0, "Partner active duration should start");

  // Trigger Choreographed Carpet-Bombing Sequence & verify distinct enemy bullet styles
  const b1 = COMBAT.shootEnemyBullet(100, 120, Math.PI / 2, 120, { style: "fireball", noPink: true });
  const b2 = COMBAT.shootEnemyBullet(140, 120, Math.PI / 2, 120, { style: "needle", noPink: true });
  const b3 = COMBAT.shootEnemyBullet(180, 120, Math.PI / 2, 120, { style: "gear", noPink: true });
  assert.strictEqual(b1.style, "fireball");
  assert.strictEqual(b2.style, "needle");
  assert.strictEqual(b3.style, "gear");
  assert.strictEqual(COMBAT.useBomb(), true, "Bomb launches 3-act choreography");
  assert.ok(G.bombSeq, "G.bombSeq is active after useBomb");
  for (let i = 0; i < 40; i++) {
    updateFrame(0.05);
    if (G.state === "levelup" && G.draft) COMBAT.pickDraft(0);
  }
  assert.strictEqual(G.bombSeq, null, "G.bombSeq finishes cleanly after dropping all bombs");
  assert.ok(Number.isFinite(G.score) && Number.isFinite(Meta.points), "No NaN during bomb carpet-bombing");

  // 5) Test all 6 Pilots & their Ultimates
  console.log("5) Verifying all 6 Pilots & Ultimates...");
  for (const pf of PILOTS) {
    Meta.pilots.add(pf.id);
    Meta.selectedPilot = pf.id;
    COMBAT.startRun("challenge", 1, true);
    G.ultReady = true; G.ultCharge = 1;
    assert.strictEqual(COMBAT.triggerUlt(), true, "Ult must fire for " + pf.id);
    updateFrame(0.03);
    renderFrame();
  }

  // 6) Test all 5 Super Tech EVOs + 4 Plug-Ins + XP Draft + Reroll + Lucky Wheel
  console.log("6) Verifying all 5 Super Tech EVOs, XP Draft, and Lucky Wheel...");
  COMBAT.startRun("challenge", 1, true);
  const pl = COMBAT.player;
  for (const [tKey, tDef] of Object.entries(TECHS)) {
    pl.tech[tKey] = 3;
    pl.plugins[tDef.pairPlugin] = 1;
  }
  COMBAT.gainXp(999);
  assert.strictEqual(G.state, "levelup");
  renderFrame();
  const prevDraft = JSON.stringify(G.draft.map((d) => d.id));
  onDown(UI.ui.draftReroll.x + 5, UI.ui.draftReroll.y + 5);
  assert.strictEqual(G.draftRerolls, 0, "Reroll count decrements cleanly");
  assert.strictEqual(G.state, "levelup");
  onDown(UI.ui.draftCards[0].x + 5, UI.ui.draftCards[0].y + 5);
  assert.strictEqual(G.state, "playing");
  for (const tKey of Object.keys(TECHS)) assert.ok(pl.evos[tKey], "EVO must unlock for " + tKey);

  // Exercise all 15 custom vector upgrade badges across both themes in Draft + Lucky Wheel
  for (const th of ["cyber", "retro"]) {
    Meta.theme = th;
    G.state = "levelup";
    G.draft = [
      { id: "power", kind: "core", icon: "🔺", name: "彈頭鍛造", desc: "基礎子彈威力 +25%" },
      { id: "spread", kind: "core", icon: "💥", name: "多向散彈", desc: "主砲齊射數 +2" },
      { id: "rapid", kind: "core", icon: "⚡", name: "射速增壓", desc: "主砲連射頻率 +18%" },
    ];
    renderFrame();
    G.draft = [
      { id: "wing", kind: "core", icon: "🛩️", name: "側翼僚機", desc: "增加成對同步開火僚機" },
      { id: "heal", kind: "core", icon: "❤️", name: "機體修復", desc: "生命 +1 並回復護盾" },
      { id: "bonus", kind: "pts", icon: "✨", name: "雲海補給金", pts: 300, score: 300, desc: "+300" },
    ];
    renderFrame();
    COMBAT.openLuckyWheel();
    renderFrame();
    G.wheel.done = true;
    G.wheel.rewards = [COMBAT.WHEEL_PRIZES[0], COMBAT.WHEEL_PRIZES[13]];
    renderFrame();
  }
  Meta.theme = "cyber";

  // Exercise Lucky Wheel spin & collect (both cyber & retro contrast paths)
  Meta.theme = "cyber";
  COMBAT.openLuckyWheel();
  assert.strictEqual(G.state, "wheel");
  renderFrame();
  onDown(UI.ui.wheelBtn.x + 5, UI.ui.wheelBtn.y + 5); // skip spin
  assert.strictEqual(G.wheel.done, true);
  renderFrame();
  onDown(UI.ui.wheelBtn.x + 5, UI.ui.wheelBtn.y + 5); // collect
  assert.strictEqual(G.state, "playing");

  // Verify Wingman ("wing") never appears back-to-back across drafts or rerolls
  COMBAT.startRun("challenge", 1, true);
  const plW = COMBAT.player;
  plW.spread = 3; plW.rapid = 5; plW.power = 5; plW.lives = plW.maxLives;
  for (const tk of Object.keys(TECHS)) plW.tech[tk] = 3;
  for (const pk of Object.keys(PLUGINS)) plW.plugins[pk] = 3;
  // Pool now contains only "wing" + fallback bonus pts cards
  COMBAT.openDraft("xp");
  assert.ok(G.draft.some((c) => c.id === "wing"), "First draft offers wing when eligible");
  COMBAT.rerollDraft();
  assert.ok(!G.draft.some((c) => c.id === "wing"), "Reroll immediately after seeing wing must NOT offer wing again");
  COMBAT.pickDraft(0);
  COMBAT.openDraft("xp");
  assert.ok(G.draft.some((c) => c.id === "wing"), "After cooldown gap of 2 drafts, wing may appear again");
  const wIdx = G.draft.findIndex((c) => c.id === "wing");
  COMBAT.pickDraft(wIdx); // pick wing -> sets +3 draft cooldown
  for (let gap = 0; gap < 2; gap++) {
    COMBAT.openDraft("xp");
    assert.ok(!G.draft.some((c) => c.id === "wing"), "Wing must stay on cooldown for draft gap " + (gap + 1));
    COMBAT.pickDraft(0);
  }
  COMBAT.openDraft("xp");
  assert.ok(G.draft.some((c) => c.id === "wing"), "Second wing becomes available after 3-draft cooldown");
  COMBAT.pickDraft(0);

  // 7) Multi-phase Boss 3-Tier HP Break & Defeat -> CLEAR!! -> Results (and active wave score stability)
  console.log("7) Verifying active wave score invariants & 3-Tier Boss Phase Break, Defeat & Results...");
  COMBAT.startRun("story", 1, true);
  onDown(215, 650);
  for (let i = 0; i < 600; i++) {
    onMove(215 + Math.sin(i * 0.08) * 140, 650);
    updateFrame(0.016);
    if (G.state === "levelup") onDown(UI.ui.draftCards[0].x + 5, UI.ui.draftCards[0].y + 5);
    assert.ok(Number.isFinite(G.score) && Number.isFinite(Meta.points) && Number.isFinite(Meta.stars), "Score & wallet never become NaN");
  }
  COMBAT.startRun("story", 1, true);
  COMBAT.startWave(5); // Final Boss of Chapter 1
  const boss = COMBAT.enemies.find((e) => e.type === "boss");
  assert.ok(boss && boss.name && boss.name.length > 0, "Final wave spawns Boss with valid name");
  boss.entering = false;
  COMBAT.damageEnemy(boss, boss.maxhp * 0.4);
  updateFrame(0.016);
  assert.strictEqual(boss.rage, 1, "Phase 2 breaks cleanly");
  assert.ok(PX && PX.dmgNums.length > 0, "Hit emits floating damage numbers");
  assert.ok(PX && PX.barShards.length > 0, "Boss phase break shatters HP bar into shards");
  boss.phaseArmorT = 0;
  COMBAT.damageEnemy(boss, boss.maxhp * 0.35);
  assert.strictEqual(boss.rage, 2, "Phase 3 breaks cleanly");
  boss.phaseArmorT = 0;
  COMBAT.damageEnemy(boss, boss.maxhp);
  updateFrame(0.016);
  assert.ok(PX && PX.cam.slowMo < 0.5, "Boss defeat triggers dramatic slow-motion");
  for (let i = 0; i < 65; i++) updateFrame(0.05);
  assert.strictEqual(G.state, "results");
  assert.strictEqual(G.results.cleared, true);
  assert.ok(Meta.chapterStars[1] >= 1, "Story Chapter 1 star saved");
  for (let i = 0; i < 30; i++) updateFrame(0.05);
  renderFrame();

  // 8) Shop (Points + NT$ Modal + Bundles), Hangar, Achievements filter + pagination
  console.log("8) Verifying Shop NT$ Modal, Hangar, and 108 Achievements filter...");
  onDown(UI.ui.resMenu.x + 5, UI.ui.resMenu.y + 5);
  assert.strictEqual(G.state, "menu");
  renderFrame();
  onDown(UI.ui.navShop.x + 5, UI.ui.navShop.y + 5);
  assert.strictEqual(G.state, "shop");
  renderFrame();
  // Tab 0 (Points Skins 2x2 grid) pagination check
  assert.ok(UI.ui.shopNext, "Points Skins grid exposes pagination button");
  onDown(UI.ui.shopNext.x + 5, UI.ui.shopNext.y + 5);
  assert.strictEqual(UI.ui.shopPage, 1);
  renderFrame();
  onDown(UI.ui.shopPrev.x + 5, UI.ui.shopPrev.y + 5);
  assert.strictEqual(UI.ui.shopPage, 0);
  renderFrame();
  // Switch to Premium NT$ Skins tab and open confirmation modal (with live animated preview)
  onDown(UI.ui.shopTabs[1].x + 5, UI.ui.shopTabs[1].y + 5);
  renderFrame();
  onDown(UI.ui.shopItems[0].x + 5, UI.ui.shopItems[0].y + 5);
  assert.ok(UI.ui.payModal, "Premium skin opens simulated NT$ modal");
  renderFrame();
  onDown(UI.ui.modalConfirm.x + 5, UI.ui.modalConfirm.y + 5);
  assert.strictEqual(UI.ui.payModal, null);
  assert.ok(Meta.skins.has(SKINS.find((s) => s.tier === "premium").id), "Simulated purchase unlocks skin");
  // Tab 2 (Animated Hero Bundle Banner + 2 Side-by-Side Bundle Cards) across both themes & pages
  onDown(UI.ui.shopTabs[2].x + 5, UI.ui.shopTabs[2].y + 5);
  for (const th of ["cyber", "retro", "cyber"]) {
    Meta.theme = th;
    UI.ui.shopPage = 0; renderFrame();
    assert.strictEqual(UI.ui.shopItems.length, 3, "Bundle showcase shows hero banner + 2 cards");
    onDown(UI.ui.shopNext.x + 5, UI.ui.shopNext.y + 5);
    assert.strictEqual(UI.ui.shopPage, 1);
    renderFrame();
  }

  // Achievements filter + pagination
  onDown(UI.ui.navAch.x + 5, UI.ui.navAch.y + 5);
  assert.strictEqual(G.state, "achievements");
  renderFrame();
  onDown(UI.ui.achNext.x + 5, UI.ui.achNext.y + 5);
  assert.strictEqual(UI.ui.achPage, 1);
  onDown(UI.ui.achCats[2].x + 5, UI.ui.achCats[2].y + 5);
  assert.strictEqual(UI.ui.achPage, 0);

  // 9) Regression: boss-clear leak, Challenge boss cycle, draft/hangar nits, combat persist throttle
  console.log("9) Verifying pendingNext/slowMo reset, Challenge boss cycle 0..5, draft/hangar nits, persist throttle...");

  COMBAT.startRun("story", 1, true);
  COMBAT.startWave(5);
  const leakBoss = COMBAT.enemies.find((e) => e.type === "boss");
  leakBoss.entering = false;
  leakBoss.phaseArmorT = 0;
  COMBAT.damageEnemy(leakBoss, leakBoss.maxhp);
  updateFrame(0.016);
  assert.ok(G.pendingNext && G.pendingNext.kind === "victory", "Story boss clear schedules pending victory");
  assert.ok(PX && PX.cam.slowMo < 0.5, "Boss defeat slow-mo is active before quit");
  COMBAT.finishRun(false);
  assert.strictEqual(G.pendingNext, null, "finishRun clears pendingNext");
  assert.strictEqual(PX.cam.slowMo, 1, "finishRun resets Pixi slow-mo");
  assert.strictEqual(PX.cam.slowT, 0, "finishRun resets Pixi slowT");
  COMBAT.startRun("challenge", 1, true);
  assert.strictEqual(G.pendingNext, null, "startRun clears pendingNext");
  assert.strictEqual(PX.cam.slowMo, 1, "startRun resets Pixi slow-mo");
  for (let i = 0; i < 50; i++) updateFrame(0.05);
  assert.strictEqual(G.state, "playing", "Leaked victory must not end a fresh Challenge run");
  assert.strictEqual(G.results, null, "Fresh run has no leftover results");

  COMBAT.startRun("challenge", 1, true);
  const challengeKinds = [];
  for (const wave of [5, 10, 15, 20, 25, 30]) {
    COMBAT.startWave(wave);
    const b = COMBAT.enemies.find((e) => e.type === "boss" && !e.isMini);
    assert.ok(b, "Challenge wave " + wave + " spawns a finale boss");
    challengeKinds.push(b.kind);
    b.entering = false;
    b.phaseArmorT = 0;
    COMBAT.damageEnemy(b, b.maxhp + 50);
    for (let i = 0; i < 40 && G.pendingNext; i++) updateFrame(0.05);
    if (G.state === "levelup" && G.draft) COMBAT.pickDraft(0);
  }
  assert.deepStrictEqual(challengeKinds, [0, 1, 2, 3, 4, 5], "Challenge finales cycle through all 6 boss kinds");

  COMBAT.startRun("story", 2, true);
  COMBAT.startWave(CHAPTERS[1].waves);
  const storyBoss = COMBAT.enemies.find((e) => e.type === "boss" && !e.isMini);
  assert.strictEqual(storyBoss.kind, CHAPTERS[1].bossKind, "Story finales still use CHAPTERS[].bossKind");

  COMBAT.startRun("challenge", 1, true);
  const maxed = COMBAT.player;
  maxed.spread = 3; maxed.rapid = 5; maxed.power = 5; maxed.wings = 2; maxed.lives = maxed.maxLives;
  for (const k of Object.keys(maxed.tech)) maxed.tech[k] = 3;
  for (const k of Object.keys(maxed.plugins)) maxed.plugins[k] = 3;
  COMBAT.gainXp(9999);
  assert.strictEqual(G.state, "levelup");
  assert.ok(G.draft.every((c) => c.kind === "pts" && c.pts === 300 && c.score === 300 && /300/.test(c.desc)), "Maxed draft cards advertise +300 points and score");
  const ptsBeforeBonus = Meta.points;
  const scoreBeforeBonus = G.score;
  COMBAT.pickDraft(0);
  assert.ok(Meta.points >= ptsBeforeBonus + 300, "Bonus card grants the advertised points");
  assert.strictEqual(G.score, scoreBeforeBonus + 300, "Bonus card grants the advertised score");

  for (const s of SKINS) Meta.skins.add(s.id);
  G.state = "hangar";
  UI.ui.skinPage = 0;
  renderFrame();
  assert.strictEqual(UI.ui.skinPills.length, 6, "Hangar shows a portrait page of 6 skins");
  assert.ok(UI.ui.skinPills[0].w > 90, "Hangar skin pills stay wide enough for names on portrait");
  assert.ok(UI.ui.skinNext, "Hangar exposes a next-page control when more than 6 skins are owned");
  const navTop = UI.ui.navHangar.y;
  for (const pill of UI.ui.skinPills) {
    assert.ok(pill.y + pill.h < navTop, "Skin pills stay above the bottom nav");
  }
  onDown(UI.ui.skinNext.x + 4, UI.ui.skinNext.y + 4);
  renderFrame();
  assert.ok(UI.ui.skinPills.length >= 1, "Second hangar skin page lists remaining owned skins");
  const extraSkin = UI.ui.skinPills[UI.ui.skinPills.length - 1];
  onDown(extraSkin.x + 4, extraSkin.y + 4);
  assert.strictEqual(Meta.equippedSkin, extraSkin.id, "Owned skins past the 6th can be equipped");

  const persistApp = createHarness(430, 860);
  persistApp.COMBAT.startRun("challenge", 1, true);
  persistApp.DATA.Meta.flush();
  persistApp.updateFrame(0.016);
  const writesBefore = persistApp.storageWrites();
  const pinksBefore = persistApp.DATA.Meta.stats.pinks;
  persistApp.COMBAT.player.hasDragged = true;
  persistApp.COMBAT.player.absorbing = true;
  // Heart-pink XP can open a draft after a few absorbs; stay under that threshold.
  for (let i = 0; i < 3; i++) {
    persistApp.COMBAT.shootEnemyBullet(persistApp.COMBAT.player.x, persistApp.COMBAT.player.y - 6, Math.PI / 2, 0, { pink: true, r: 10 });
    persistApp.updateFrame(0.016);
  }
  persistApp.DATA.Meta.incStat("kills", 1);
  const writesDuring = persistApp.storageWrites() - writesBefore;
  assert.strictEqual(persistApp.COMBAT.G.state, "playing", "Persist probe stays in combat");
  assert.ok(persistApp.DATA.Meta.stats.pinks >= pinksBefore + 3, "Pink absorbs still increment in-memory stats");
  assert.ok(writesDuring < 3, "Combat pink absorbs/kills do not write localStorage once per event (writes=" + writesDuring + ")");
  persistApp.COMBAT.G.state = "paused";
  persistApp.DATA.Meta.flush();
  const savedStats = JSON.parse(persistApp.readStore("ca_stats") || "{}");
  assert.ok((savedStats.pinks || 0) >= pinksBefore + 3, "Pause/flush persists combat stats to localStorage");

  // 10) Distinct pilot ultimates, absorb stunts, and 3-phase boss kits
  console.log("10) Verifying distinct pilot ultimates, absorb stunts, and boss kits...");
  onUp(); // Release any leftover drag from earlier combat probes so absorb can trigger.

  function absorbOnce() {
    const pl = COMBAT.player;
    pl.hasDragged = true;
    pl.absorbing = true;
    onUp();
    COMBAT.shootEnemyBullet(pl.x, pl.y - 6, Math.PI / 2, 0, { pink: true, r: 10, noPink: true });
    updateFrame(0.016);
  }

  const ultPrints = {};
  for (const pf of PILOTS) {
    Meta.pilots.add(pf.id);
    Meta.selectedPilot = pf.id;
    COMBAT.startRun("challenge", 1, true);
    COMBAT.player.invuln = 8;
    G.ultReady = true; G.ultCharge = 1;
    assert.strictEqual(COMBAT.triggerUlt(), true, "Ult must fire for " + pf.id);
    assert.strictEqual(G.ultKind, pf.ultKind, pf.id + " ultKind should match hangar data");
    assert.ok(G.ultFx && G.ultFx.kind === pf.ultKind, pf.id + " should start a matching ult FX state");
    for (let i = 0; i < 10; i++) updateFrame(0.03);
    renderFrame();
    const tags = COMBAT.bullets.map((b) => b.ultTag).filter(Boolean);
    ultPrints[pf.id] = {
      kind: G.ultKind,
      slow: G.ultSlowT > 0,
      beam: Boolean(G.ultFx && G.ultFx.kind === "flare"),
      helix: Boolean(G.ultFx && G.ultFx.kind === "helix"),
      slash: Boolean(G.ultFx && G.ultFx.kind === "arcane"),
      cyclone: Boolean(G.ultFx && G.ultFx.kind === "cyclone"),
      tags: [...new Set(tags)].sort().join(","),
      hearts: COMBAT.bullets.filter((b) => b.heartShot).length,
      drills: COMBAT.bullets.filter((b) => b.ultTag === "drills").length,
    };
    assert.ok(Number.isFinite(G.score), pf.id + " ult must not NaN score");
    COMBAT.finishRun(false);
    assert.strictEqual(G.ultFx, null, "finishRun must clear sustained ult FX for " + pf.id);
    assert.strictEqual(G.ultActiveT, 0, "finishRun must clear ultActiveT for " + pf.id);
    COMBAT.startRun("challenge", 1, true);
    assert.strictEqual(G.ultFx, null, "startRun must not inherit ult FX for " + pf.id);
    assert.strictEqual(G.ultKind, null, "startRun must not inherit ultKind for " + pf.id);
  }
  assert.strictEqual(ultPrints.ace.kind, "flare");
  assert.ok(ultPrints.ace.beam && ultPrints.ace.tags.includes("flare"), "Ace flare ult should sustain a solar beam and flare shots");
  assert.strictEqual(ultPrints.joey.kind, "drills");
  assert.ok(ultPrints.joey.drills >= 4, "Joey drill storm should keep spawning piercing drills");
  assert.strictEqual(ultPrints.elsa.kind, "crimson");
  assert.ok(ultPrints.elsa.slow && ultPrints.elsa.hearts >= 4, "Elsa crimson ult should freeze time and fire heart volleys");
  assert.strictEqual(ultPrints.phoenix.kind, "helix");
  assert.ok(ultPrints.phoenix.helix, "Phoenix helix ult should sustain twin aurora pillars");
  assert.strictEqual(ultPrints.silvanna.kind, "arcane");
  assert.ok(ultPrints.silvanna.slash, "Silvanna arcane ult should lock a geometric slash array");
  assert.strictEqual(ultPrints.vincent.kind, "cyclone");
  assert.ok(ultPrints.vincent.cyclone, "Vincent cyclone ult should sustain a full-field vortex");
  const ultKinds = PILOTS.map((p) => ultPrints[p.id].kind);
  assert.strictEqual(new Set(ultKinds).size, 6, "All 6 ultKinds must be distinct");

  const stuntPrints = {};
  for (const pf of PILOTS) {
    Meta.selectedPilot = pf.id;
    COMBAT.startRun("challenge", 1, true);
    const pl = COMBAT.player;
    pl.invuln = 8;
    const shield0 = pl.shield;
    const frenzy0 = pl.frenzyT;
    const bullets0 = COMBAT.bullets.length;
    const absorbN = pf.id === "joey" ? 3 : 1;
    for (let i = 0; i < absorbN; i++) absorbOnce();
    stuntPrints[pf.id] = {
      last: G.lastStunt,
      frenzy: COMBAT.player.frenzyT > frenzy0 + 0.5,
      shieldGain: COMBAT.player.shield - shield0,
      wing: COMBAT.player.wingShieldT > 0,
      fireball: COMBAT.bullets.some((b) => b.stunt === "ace-fireball" && b.explode),
      drills: COMBAT.bullets.filter((b) => b.stunt === "joey-drill").length,
      burn: COMBAT.bullets.some((b) => b.stunt === "phoenix-burn" && b.burn),
      crescent: COMBAT.bullets.some((b) => b.stunt === "silvanna-crescent" && b.crescent),
      extraBullets: COMBAT.bullets.length - bullets0,
    };
    assert.strictEqual(G.lastStunt, pf.id, pf.id + " absorb should record its own stunt id");
  }
  assert.ok(stuntPrints.ace.fireball, "Ace absorb stunt should launch exploding fireballs");
  assert.ok(stuntPrints.joey.drills >= 2, "Joey absorb stunt should keep the twin homing drills");
  assert.ok(stuntPrints.elsa.frenzy && !COMBAT.bullets.some((b) => b.stunt && b.stunt !== "elsa"), "Elsa absorb stunt should enter frenzy without a generic stunt shot");
  assert.ok(stuntPrints.phoenix.burn, "Phoenix absorb stunt should launch a burning impact");
  assert.ok(stuntPrints.silvanna.crescent, "Silvanna absorb stunt should fire crescent slashes");
  assert.ok(stuntPrints.vincent.wing && stuntPrints.vincent.shieldGain >= 1, "Vincent absorb stunt should raise a storm wing shield");

  const bossSignatures = [];
  for (let kind = 0; kind < 6; kind++) {
    COMBAT.startRun("challenge", 1, true);
    COMBAT.player.invuln = 30;
    COMBAT.player.lives = 9;
    COMBAT.player.hasDragged = true;
    onUp();
    G.bossActive = true;
    COMBAT.spawnBoss(kind, false);
    const boss = COMBAT.enemies.find((e) => e.type === "boss");
    assert.ok(boss && boss.kind === kind, "Boss kind " + kind + " should spawn");
    boss.entering = false;
    boss.y = boss.targetY;
    const phasePatterns = [[], [], []];
    let sawPink = false;
    let sawTelegraph = false;
    const xs = [];
    for (let phase = 0; phase < 3; phase++) {
      if (phase === 1) {
        boss.phaseArmorT = 0;
        boss.hp = boss.maxhp * 0.70;
        COMBAT.damageEnemy(boss, boss.maxhp * 0.05);
        assert.strictEqual(boss.rage, 1, "Boss " + kind + " should enter phase 2");
      } else if (phase === 2) {
        boss.phaseArmorT = 0;
        boss.hp = boss.maxhp * 0.36;
        COMBAT.damageEnemy(boss, boss.maxhp * 0.05);
        assert.strictEqual(boss.rage, 2, "Boss " + kind + " should enter phase 3");
      }
      boss.phaseArmorT = 0;
      for (let i = 0; i < 150; i++) {
        COMBAT.player.hasDragged = true;
        updateFrame(0.03);
        if (G.state === "levelup" && G.draft) COMBAT.pickDraft(0);
        if (boss.pattern && !phasePatterns[phase].includes(boss.pattern)) phasePatterns[phase].push(boss.pattern);
        if (COMBAT.ebullets.some((b) => b.pink)) sawPink = true;
        if (boss.chargeT > 0) sawTelegraph = true;
        xs.push(boss.x);
        assert.ok(Number.isFinite(boss.x) && Number.isFinite(boss.y), "Boss " + kind + " motion must stay finite");
      }
      assert.ok(phasePatterns[phase].length >= 2, "Boss " + kind + " phase " + (phase + 1) + " should fire multiple patterns, got " + phasePatterns[phase].join(","));
    }
    assert.ok(sawPink, "Boss " + kind + " must offer pink absorb windows");
    assert.ok(sawTelegraph, "Boss " + kind + " must telegraph attacks");
    const moveSpan = Math.max(...xs) - Math.min(...xs);
    bossSignatures.push({
      kind,
      patterns: phasePatterns.flat().join("|"),
      moveSpan: Math.round(moveSpan),
      name: boss.name,
    });
    boss.phaseArmorT = 0;
    COMBAT.damageEnemy(boss, boss.maxhp + 80);
    updateFrame(0.016);
    assert.ok(boss.dead || !COMBAT.enemies.includes(boss), "Boss " + kind + " should defeat cleanly");
    for (let i = 0; i < 40 && G.pendingNext; i++) updateFrame(0.05);
    if (G.state === "levelup" && G.draft) COMBAT.pickDraft(0);
    assert.ok(G.state === "playing" || G.state === "levelup" || G.state === "results" || G.state === "wheel", "Boss " + kind + " defeat should resolve without crashing");
  }
  const patternKeys = bossSignatures.map((s) => s.patterns);
  assert.strictEqual(new Set(patternKeys).size, 6, "All 6 bosses must use distinct pattern kits");
  assert.ok(new Set(bossSignatures.map((s) => s.moveSpan)).size >= 3, "Bosses should not all share one movement span");

  // 11) Squadron formations, squad wipe, graze, elite bullet-to-gold cancel, finger-lift bullet time
  console.log("11) Verifying formations, squad wipe, graze, elite cancel, and finger-lift bullet time...");
  COMBAT.startRun("challenge", 1, true);
  const pl2 = COMBAT.player;
  pl2.invuln = 0;
  // Finger-lift bullet time
  pl2.absorbing = false;
  pl2.hasDragged = true;
  onUp();
  updateFrame(0.016);
  assert.ok(G.bulletTimeT > 0, "Finger-lift transition should trigger micro bullet time");
  const btHeld = G.bulletTimeT;
  updateFrame(0.016);
  assert.ok(G.bulletTimeT < btHeld, "Held bullet time must decay rather than retrigger");
  assert.ok(G.bulletTimeT > 0, "Bullet time should still be active while the finger stays lifted");
  // Graze outer ring (no core hit)
  const grazeScore0 = G.score, grazeUlt0 = G.ultCharge, lives0 = pl2.lives;
  COMBAT.shootEnemyBullet(pl2.x + 28 * COMBAT.sc, pl2.y, 0, 0, { noPink: true, r: 5 });
  updateFrame(0.016);
  assert.strictEqual(G.graze, 1, "Outer ring bullet should register 1 graze");
  assert.strictEqual(G.score, grazeScore0 + 35, "Graze awards +35 score");
  assert.ok(G.ultCharge > grazeUlt0, "Graze charges Ult gauge");
  assert.strictEqual(pl2.lives, lives0, "Graze must not damage player");
  // Squadron V-wedge + squad wipe bonus
  const sid = COMBAT.spawnFormation("v_wedge");
  const squad = COMBAT.enemies.filter((e) => e.squadId === sid);
  assert.strictEqual(squad.length, 5, "v_wedge spawns 5 enemies sharing squadId");
  const sBefore = G.score;
  for (const e of squad) COMBAT.damageEnemy(e, 999);
  assert.ok(G.score >= sBefore + 500 + squad.length * 120, "Squad wipe grants +500 bonus");
  // Elite bullet-to-gold cancel
  COMBAT.spawnFormation("escort");
  const heavy = COMBAT.enemies.find((e) => e.large);
  assert.ok(heavy, "Escort formation spawns a heavy elite");
  COMBAT.shootEnemyBullet(heavy.x + 20, heavy.y + 10, Math.PI / 2, 0, { noPink: true });
  COMBAT.shootEnemyBullet(heavy.x - 20, heavy.y + 10, Math.PI / 2, 0, { noPink: true });
  const drops0 = COMBAT.drops.length;
  COMBAT.damageEnemy(heavy, 999);
  assert.ok(COMBAT.drops.length >= drops0 + 2, "Killing elite converts nearby enemy bullets into gold gem drops");
  // Distinct vector icons render check for all 4 pickup types (gem, shield, bomb, focus)
  const savedDropsLen = COMBAT.drops.length;
  for (const [idx, type] of ["gem", "shield", "bomb", "focus"].entries()) {
    COMBAT.drops.push({ type, x: 80 + idx * 60, y: 260, vy: 0, r: 13 * COMBAT.sc, t: 0.45, color: "#fff" });
  }
  renderFrame();
  COMBAT.drops.length = savedDropsLen;
  // v12: Combo milestone (10x CHAIN!), point-blank 1.25x bonus, and fair hit bullet-clear pulse
  while (G.state === "levelup" && G.draft) COMBAT.pickDraft(0);
  G.hitStop = 0; G.state = "playing";
  G.combo = 9; G.comboT = 2.6; G.comboMilestoneT = 0; G.comboMilestoneText = "";
  pl2.invuln = 0;
  COMBAT.shootEnemyBullet(pl2.x + 28 * COMBAT.sc, pl2.y, 0, 0, { noPink: true, r: 5 });
  updateFrame(0.016);
  assert.strictEqual(G.combo, 10, "Graze pushes combo to 10 (state=" + G.state + ")");
  assert.ok(G.comboMilestoneT > 0 && G.comboMilestoneText.includes("10x"), "Combo milestone triggers at 10x");
  renderFrame(); // exercises combo decay gauge + translucent milestone banner
  // Point-blank bonus test (player right next to enemy -> 1.25x damage)
  G.hitStop = 0; G.state = "playing";
  pl2.x = 215 * COMBAT.sc; pl2.y = 420 * COMBAT.sc;
  COMBAT.spawnEnemy({ id: "grunt", name: "pb", index: 0, hp: 100, r: 22, speed: 0, score: 100, color: "#fff", large: false }, pl2.x, pl2.y - 50 * COMBAT.sc);
  const ePB = COMBAT.enemies[COMBAT.enemies.length - 1];
  ePB.hp = 100; ePB.maxhp = 100;
  COMBAT.bullets.push({ x: ePB.x, y: ePB.y, vx: 0, vy: 0, r: 10, dmg: 10, style: "brass" });
  updateFrame(0.016);
  assert.ok(ePB.hp <= 87.6, "Point-blank hit should apply 1.25x damage (got hp=" + ePB.hp + ")");
  ePB.dead = true;
  // Fair hit recovery bullet-clear pulse
  G.hitStop = 0; G.state = "playing";
  COMBAT.ebullets.length = 0;
  pl2.invuln = 0; pl2.shield = 1; pl2.absorbing = false;
  COMBAT.shootEnemyBullet(pl2.x, pl2.y, 0, 0, { noPink: true, r: 6 }); // direct hit
  COMBAT.shootEnemyBullet(pl2.x + 80 * COMBAT.sc, pl2.y, 0, 0, { noPink: true, r: 6 }); // inside clear radius
  COMBAT.shootEnemyBullet(pl2.x + 220 * COMBAT.sc, pl2.y, 0, 0, { noPink: true, r: 6 }); // outside clear radius
  updateFrame(0.016);
  assert.strictEqual(COMBAT.ebullets.length, 1, "Hit recovery clears nearby enemy bullets while leaving distant bullet");
  renderFrame();

  // 12) Cyberpunk / Retro dual art theme assets, toggle & full-screen render check
  console.log("12) Verifying Cyberpunk/Retro art theme assets, toggle, and rendering...");
  for (const rel of ["art/cover-cyber.webp", "art/sky-cyber.webp"]) {
    const st = fs.statSync(path.join(ROOT, rel));
    assert.ok(st.size > 10000, rel + " must exist and be > 10KB (got " + st.size + ")");
  }
  assert.strictEqual(Meta.theme, "cyber", "Default art theme should be cyber");
  for (const th of ["cyber", "retro", "cyber"]) {
    Meta.theme = th;
    for (const st of ["intro", "menu", "story", "hangar", "shop", "achievements", "results"]) {
      G.state = st;
      if (st === "results") G.results = { cleared: true, bonusPts: 100, starsEarned: 2, stageStars: 3, criteria: [{ ok: true, text: "test" }] };
      renderFrame();
    }
    // Verify player bullet rendering in both cyber energy cannon & retro modes
    G.state = "playing";
    const savedBlsLen = COMBAT.bullets.length;
    for (const [idx, style] of ["brass", "plasma", "flame", "rocket"].entries()) {
      COMBAT.bullets.push({ x: 100 + idx * 55, y: 400, vx: 0, vy: -860, r: 5.5 * COMBAT.sc, dmg: 1, style, tint: "#ff4fa3", fromWing: idx === 0 });
    }
    renderFrame();
    COMBAT.bullets.length = savedBlsLen;
  }
  G.state = "menu";
  renderFrame();
  assert.ok(UI.ui.navTheme, "Top bar exposes theme toggle button");
  onDown(UI.ui.navTheme.x + 4, UI.ui.navTheme.y + 4);
  assert.strictEqual(Meta.theme, "retro", "Theme toggle switches cyber -> retro");
  onDown(UI.ui.navTheme.x + 4, UI.ui.navTheme.y + 4);
  assert.strictEqual(Meta.theme, "cyber", "Theme toggle switches retro -> cyber");

  // 13) Desktop 1280x760 responsive layout sanity
  console.log("13) Verifying desktop 1280x760 responsive viewport...");
  const desk = createHarness(1280, 760);
  desk.COMBAT.startRun("challenge", 1, true);
  for (let i = 0; i < 10; i++) { desk.updateFrame(0.03); desk.renderFrame(); }
  assert.ok(desk.COMBAT.sc >= 0.78 && desk.COMBAT.sc <= 1.45);
  assert.ok(desk.UI.buttons.ult.x + desk.UI.buttons.ult.w <= 1280);

  // 14) Hit-mobile fairness, cadence, daily loop, share card, frame pacing
  console.log("14) Verifying readability, ult cadence, daily seed, share card, and frame pacing...");
  assert.ok(app.FEEL && app.FEEL.shipVisible(), "Ship stays visible helper");
  assert.ok(app.FEEL.shipAlpha(1.2, 0.3) >= 0.55, "Invuln pulse never hides the ship");
  COMBAT.startRun("challenge", 1, true);
  const fair = COMBAT.player;
  fair.invuln = 0; fair.shield = 0; fair.lives = 3; fair.absorbing = false; fair.hasDragged = false;
  onUp();
  const livesPink = fair.lives;
  COMBAT.shootEnemyBullet(fair.x, fair.y, 0, 0, { pink: true, r: 10, noPink: true });
  updateFrame(0.016);
  assert.strictEqual(COMBAT.player.lives, livesPink, "Unabsorbed pink orbs must not damage the player");
  const bulletsBeforeAbsorb = COMBAT.bullets.length;
  fair.hasDragged = true; fair.absorbing = true; onUp();
  for (let i = 0; i < 12; i++) updateFrame(0.05);
  assert.ok(COMBAT.bullets.length > bulletsBeforeAbsorb, "Main cannon keeps firing while absorbing");
  const maxY = app.FEEL.playerMaxY(860, COMBAT.sc);
  fair.y = 9999;
  app.FEEL.clampPlayer(fair, 430, 860, COMBAT.sc);
  assert.ok(fair.y <= maxY + 0.01, "Ship stays above bottom action buttons");
  const toastPlay = app.FEEL.toastBox("playing", 430, 860, COMBAT.sc);
  assert.ok(toastPlay.y >= 150, "Combat toast sits below the top HUD and wave banner");
  const toastDraft = app.FEEL.toastBox("levelup", 430, 860, COMBAT.sc);
  assert.ok(toastDraft.y > 400, "Draft toast sits away from the draft title");

  COMBAT.startRun("challenge", 1, true);
  COMBAT.player.invuln = 40;
  COMBAT.player.lives = 9;
  const charge0 = G.ultCharge;
  for (let i = 0; i < 60 * 32; i++) {
    COMBAT.player.invuln = 40;
    updateFrame(1 / 60);
    if (G.state === "levelup" && G.draft) COMBAT.pickDraft(0);
    if (G.state === "wheel" && G.wheel) COMBAT.spinOrCollectWheel(true);
  }
  assert.ok(G.ultCharge > charge0 + 0.5 || G.ultReady || (G.ultsUsed || 0) > 0, "Ult charges substantially within ~32s");
  if (G.state !== "playing") COMBAT.startRun("challenge", 1, true);
  G.ultReady = true; G.ultCharge = 1;
  assert.strictEqual(COMBAT.triggerUlt(), true, "Charged ult can fire before a typical midboss window");

  const midKinds = [];
  COMBAT.startRun("challenge", 1, true);
  for (const wave of [3, 8, 13]) {
    COMBAT.startWave(wave);
    const mb = COMBAT.enemies.find((e) => e.type === "boss" && e.isMini);
    assert.ok(mb, "Challenge wave " + wave + " spawns a midboss");
    midKinds.push(mb.kind);
    mb.entering = false; mb.phaseArmorT = 0;
    COMBAT.damageEnemy(mb, mb.maxhp + 40);
    for (let i = 0; i < 40 && (G.pendingNext || G.state === "wheel"); i++) {
      updateFrame(0.05);
      if (G.state === "wheel" && G.wheel) COMBAT.spinOrCollectWheel(true);
    }
    if (G.state === "levelup" && G.draft) COMBAT.pickDraft(0);
  }
  assert.ok(new Set(midKinds).size >= 2, "Challenge midbosses cycle instead of repeating one kind");

  const DAILY = app.DAILY;
  const specA = DAILY.specFor("2026-12-31");
  const specB = DAILY.specFor("2026-12-31");
  const specC = DAILY.specFor("2027-01-01");
  assert.deepStrictEqual(specA, specB, "Daily seed is stable for a calendar day");
  assert.ok(specA.pilotId && specA.bossKind >= 0, "Daily spec locks a pilot and boss");
  assert.ok(specA.seed !== specC.seed || specA.bossKind !== specC.bossKind || specA.pilotId !== specC.pilotId, "Adjacent days can roll a different daily");
  DAILY.ensureToday();
  assert.ok(Meta.daily && Array.isArray(Meta.daily.missions) && Meta.daily.missions.length === 3, "Daily loop stores 3 local missions");
  const savedPilot = Meta.selectedPilot;
  COMBAT.startRun("daily", 1, true);
  assert.strictEqual(G.mode, "daily");
  assert.strictEqual(Meta.selectedPilot, DAILY.todaySpec().pilotId, "Daily run locks today's pilot");
  COMBAT.finishRun(false);
  assert.strictEqual(Meta.selectedPilot, savedPilot, "Daily run restores the hangar pilot");

  const SHARE = app.SHARE;
  const payload = SHARE.payloadFromRun(G, Meta, DATA.BOSSES, DATA.CHAPTERS);
  assert.ok(payload.rank && payload.pilot && payload.score >= 0, "Share payload includes rank, pilot, and score");
  const card = SHARE.drawCard(null, payload);
  assert.ok(card, "Share card canvas can be drawn offline");

  const PERF = app.PERF;
  let acc = 0, sim = 0;
  for (let i = 0; i < 20; i++) {
    const stepped = PERF.consume(acc, 0.05);
    acc = stepped.acc;
    sim += stepped.steps * stepped.step;
  }
  assert.ok(sim > 0.95 && sim < 1.05, "20 FPS frames still advance ~1s of game time (got " + sim.toFixed(3) + ")");
  PERF.setQuality("low");
  assert.strictEqual(PERF.dprCap(), 1, "Low quality caps DPR at 1");
  PERF.setQuality("high");

  G.state = "menu";
  renderFrame();
  assert.ok(UI.ui.menuDaily, "Menu exposes the daily challenge card");

  console.log("ALL E2E ASSERTIONS PASSED CLEANLY!");
}

runTests().catch((err) => { console.error(err); process.exit(1); });
