(() => {
  "use strict";

  // Studio-quality CC0 Orchestral Music & Recorded Foley SFX powered by Howler.js
  // Credits (CC0 1.0 Public Domain):
  // - Main Adventure Theme: "Fantasy Orchestral Theme" by Joth (OpenGameArt.org)
  // - Boss Battle Theme: "Epic Boss Battle [Seamlessly Looping]" by Juhani Junkala / SubspaceAudio (OpenGameArt.org)
  // - SFX: "100 CC0 SFX" by OwlishMedia & "2 High Quality Explosions" by Cuzco (OpenGameArt.org)
  const BGM_BASE = 0.56;
  const SFX_FILES = {
    uiTap:       ["audio/sfx_ui_tap.mp3", 0.42],
    uiConfirm:   ["audio/sfx_ui_confirm.mp3", 0.52],
    uiBuy:       ["audio/sfx_ui_buy.mp3", 0.62],
    uiDenied:    ["audio/sfx_ui_denied.mp3", 0.46],
    uiBounce:    ["audio/sfx_ui_bounce.mp3", 0.44],
    shoot:       ["audio/sfx_shoot.mp3", 0.19],
    hit:         ["audio/sfx_hit.mp3", 0.30],
    hitArmor:    ["audio/sfx_hit_armor.mp3", 0.34],
    killSmall:   ["audio/sfx_kill_small.mp3", 0.52],
    killBig:     ["audio/sfx_kill_big.mp3", 0.72],
    pink:        ["audio/sfx_pink.mp3", 0.50],
    ult:         ["audio/sfx_ult.mp3", 0.72],
    sw:          ["audio/sfx_switch.mp3", 0.56],
    alert:       ["audio/sfx_alert.mp3", 0.48],
    zap:         ["audio/sfx_zap.mp3", 0.34],
    evo:         ["audio/sfx_evo.mp3", 0.68],
    wheelTick:   ["audio/sfx_wheel_tick.mp3", 0.36],
    wheelWin:    ["audio/sfx_wheel_win.mp3", 0.68],
    barBreak:    ["audio/sfx_bar_break.mp3", 0.64],
    clear:       ["audio/sfx_clear.mp3", 0.78],
    crate:       ["audio/sfx_crate.mp3", 0.56],
    coin:        ["audio/sfx_coin.mp3", 0.40],
    stamp:       ["audio/sfx_stamp.mp3", 0.66],
    bombLaunch:  ["audio/sfx_bomb_launch.mp3", 0.96],
    bombWhistle: ["audio/sfx_bomb_whistle.mp3", 0.34],
    hurt:        ["audio/sfx_hurt.mp3", 0.72],
    bossEnter:   ["audio/sfx_boss_enter.mp3", 0.76],
    graze:       ["audio/sfx_graze.mp3", 0.38],
    bulletTime:  ["audio/sfx_bullet_time.mp3", 0.60],
    eliteCancel: ["audio/sfx_elite_cancel.mp3", 0.74],
    ultReady:    ["audio/sfx_ult_ready.mp3", 0.64],
    dailyClear:  ["audio/sfx_daily_clear.mp3", 0.74],
    share:       ["audio/sfx_share.mp3", 0.50],
    tutorial:    ["audio/sfx_tutorial.mp3", 0.42],
    pinkPass:    ["audio/sfx_pink_pass.mp3", 0.16],
  };

  const nowMs = () => (typeof performance !== "undefined" ? performance.now() : Date.now());
  const hasHowler = () => typeof window !== "undefined" && typeof window.Howl === "function" && typeof window.Howler === "object";

  const AudioSys = {
    muted: (() => { try { return localStorage.getItem("ca_muted") === "1"; } catch (e) { return false; } })(),
    ready: false,
    bgmMain: null,
    bgmBoss: null,
    sfx: {},
    _sceneVol: 0.72,
    _bossOn: false,
    _last: Object.create(null),

    init() {
      if (this.ready || !hasHowler()) return;
      this.ready = true;
      try {
        window.Howler.mute(this.muted);
        window.Howler.volume(0.92);

        this.bgmMain = new window.Howl({
          src: ["audio/bgm_adventure.mp3"],
          loop: true,
          volume: BGM_BASE * this._sceneVol,
          preload: true,
          html5: false,
        });
        this.bgmBoss = new window.Howl({
          src: ["audio/bgm_boss.mp3"],
          loop: true,
          volume: 0,
          preload: true,
          html5: false,
        });
        this.bgmMain.play();

        for (const [k, [src, vol]] of Object.entries(SFX_FILES)) {
          this.sfx[k] = new window.Howl({
            src: [src],
            volume: vol,
            pool: k === "shoot" || k === "hit" || k === "graze" || k === "pinkPass" ? 8 : 4,
            preload: true,
          });
        }
      } catch (e) {
        this.ready = false;
      }
    },

    wake() {
      if (!hasHowler()) return;
      try {
        if (window.Howler.ctx && (window.Howler.ctx.state === "suspended" || window.Howler.ctx.state === "interrupted")) {
          window.Howler.ctx.resume?.().catch?.(() => {});
        }
        if (this.bgmMain && !this._bossOn && !this.bgmMain.playing()) this.bgmMain.play();
        if (this.bgmBoss && this._bossOn && !this.bgmBoss.playing()) this.bgmBoss.play();
      } catch (e) {}
    },

    setMuted(m) {
      this.muted = Boolean(m);
      try { localStorage.setItem("ca_muted", this.muted ? "1" : "0"); } catch (e) {}
      if (hasHowler()) window.Howler.mute(this.muted);
    },

    syncScene(vol) {
      const target = Math.max(0, Math.min(1, vol));
      if (Math.abs(this._sceneVol - target) < 0.01) return;
      this._sceneVol = target;
      if (!this.ready) return;
      const mVol = this._bossOn ? 0 : BGM_BASE * target;
      const bVol = this._bossOn ? BGM_BASE * target : 0;
      if (this.bgmMain) this.bgmMain.fade(this.bgmMain.volume(), mVol, 350);
      if (this.bgmBoss) this.bgmBoss.fade(this.bgmBoss.volume(), bVol, 350);
    },

    syncBoss(on) {
      const flag = Boolean(on);
      if (this._bossOn === flag) return;
      this._bossOn = flag;
      if (!this.ready) return;
      const goal = BGM_BASE * this._sceneVol;
      if (flag) {
        if (this.bgmBoss && !this.bgmBoss.playing()) this.bgmBoss.play();
        if (this.bgmMain) this.bgmMain.fade(this.bgmMain.volume(), 0, 700);
        if (this.bgmBoss) this.bgmBoss.fade(this.bgmBoss.volume(), goal, 700);
      } else {
        if (this.bgmMain && !this.bgmMain.playing()) this.bgmMain.play();
        if (this.bgmBoss) this.bgmBoss.fade(this.bgmBoss.volume(), 0, 700);
        if (this.bgmMain) this.bgmMain.fade(this.bgmMain.volume(), goal, 700);
      }
    },

    play(key, rate = 1, minGapMs = 0, volMul = 1) {
      if (!this.ready || this.muted) return;
      const h = this.sfx[key];
      if (!h) return;
      if (minGapMs > 0) {
        const t = nowMs();
        if (t - (this._last[key] || 0) < minGapMs) return;
        this._last[key] = t;
      }
      const id = h.play();
      if (rate !== 1) h.rate(rate, id);
      if (volMul !== 1) h.volume(SFX_FILES[key][1] * volMul, id);
    },

    uiClick(kind = "tap") {
      if (kind === "confirm") this.play("uiConfirm", 1.0 + (Math.random() - 0.5) * 0.04, 30);
      else if (kind === "buy") this.play("uiBuy", 1.06, 40);
      else if (kind === "denied" || kind === "error") this.play("uiDenied", 0.9, 60);
      else this.play("uiTap", 1.0 + (Math.random() - 0.5) * 0.08, 25);
    },
    uiBounce() { this.play("uiBounce", 1.08 + Math.random() * 0.1, 35); },
    coinFly() { this.play("coin", 1.25 + Math.random() * 0.25, 35); },
    starStamp(idx = 0) { this.play("stamp", 0.92 + idx * 0.12, 40); this.play("uiBuy", 1.0 + idx * 0.14, 40, 0.7); },
    shoot() { this.play("shoot", 0.95 + Math.random() * 0.14, 65); },
    hit(armored, combo = 0) {
      const r = Math.min(1.45, 0.96 + combo * 0.02 + (Math.random() - 0.5) * 0.08);
      this.play(armored ? "hitArmor" : "hit", r, 45);
    },
    kill(big = false, combo = 0) {
      const r = (big ? 0.92 : 1.0) + Math.min(0.25, combo * 0.015) + (Math.random() - 0.5) * 0.08;
      this.play(big ? "killBig" : "killSmall", r, big ? 80 : 40);
    },
    pinkAbsorb(combo = 0) { this.play("pink", Math.min(1.65, 1.0 + combo * 0.06), 35); },
    ultActivate() { this.play("ult", 0.95, 120); this.play("evo", 1.05, 120, 0.75); },
    switchStinger() { this.play("sw", 1.12, 100); },
    alertSiren() { this.play("alert", 1.05, 700); },
    teslaZap() { this.play("zap", 1.0 + Math.random() * 0.22, 120); },
    evoFanfare() { this.play("evo", 1.12, 120); },
    wheelTick() { this.play("wheelTick", 1.25, 45); },
    wheelWin() { this.play("wheelWin", 1.15, 120); },
    barBreak() { this.play("barBreak", 0.96, 120); },
    clearSlam() { this.play("clear", 1.0, 200); this.play("killBig", 0.85, 200, 0.7); },
    crateBreak() { this.play("crate", 1.0, 80); },
    focusPickup() { this.play("uiBuy", 1.32, 60); },
    pinkStarSpawn() { this.play("pink", 1.35, 120, 0.65); },
    comicPanel() { this.play("uiTap", 0.88, 60); },
    bossEnter() { this.play("bossEnter", 0.82, 300); },
    bombLaunch() { this.play("bombLaunch", 0.92, 150); },
    bombWhistle() { this.play("bombWhistle", 1.05 + (Math.random() - 0.5) * 0.14, 50); },
    hurt() { this.play("hurt", 0.88, 120); },
    introFanfare() { this.play("evo", 1.0, 300, 0.8); },
    graze() { this.play("graze", 1.0 + (Math.random() - 0.5) * 0.12, 60); },
    bulletTime() { this.play("bulletTime", 1.0, 250); },
    eliteCancel() { this.play("eliteCancel", 1.0, 120); },
    ultReady() { this.play("ultReady", 1.0, 400); },
    dailyClear() { this.play("dailyClear", 1.0, 400); },
    shareOk() { this.play("share", 1.0, 180); },
    tutorialStep() { this.play("tutorial", 1.0 + (Math.random() - 0.5) * 0.04, 70); },
    pinkPass() { this.play("pinkPass", 1.0 + (Math.random() - 0.5) * 0.06, 160, 0.85); },
  };

  window.CA_AUDIO = { AudioSys, SFX_FILES };
})();
