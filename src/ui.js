(() => {
  "use strict";
  const { PAL, PILOTS, TECHS, PLUGINS, BASE_UPGRADES, BOSSES, CHAPTERS, SKINS, BUNDLES, ACH_CATS, ACHIEVEMENTS, Meta } = window.CA_DATA;
  const { AudioSys } = window.CA_AUDIO;
  const { drawAircraft3D, drawCell, isCyber, inkPanel, inkLabel, drawSkinAura, drawSkyBackdrop, drawCoverArt, roundRectPath } = window.CA_ART;
  const C = window.CA_COMBAT;
  const FEEL = window.CA_FEEL || null;
  const DAILY = window.CA_DAILY || null;
  const SHARE = window.CA_SHARE || null;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const hitRect = (r, x, y) => r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  const tInk = () => (isCyber() ? "#eafcff" : PAL.INK);
  const tMuted = () => (isCyber() ? "#92b8ea" : PAL.MUTED);
  const tAccent = () => (isCyber() ? "#ff4da6" : PAL.RED);
  const tDark = () => (isCyber() ? "#0b1024" : PAL.INK);

  // Persistent interactive hitboxes + screen navigation state
  const ui = {
    introSkip: null,
    menuPatrol: null, menuStory: null, menuChallenge: null, menuDaily: null,
    tutorialSkip: null, tutorialStep: 0, tutorialDrag: false,
    resShare: null,
    navMenu: null, navStory: null, navHangar: null, navShop: null, navAch: null, navMute: null, navTheme: null,
    chapNodes: [], storyPlay: null,
    cutSkip: null, cutNext: null,
    pilotCards: [], pilotAction: null, skinPills: [],
    shopTab: 0, shopPage: 0, shopTabs: [], shopItems: [], shopPrev: null, shopNext: null,
    payModal: null, modalConfirm: null, modalCancel: null,
    achCat: "全部", achPage: 0, achCats: [], achPrev: null, achNext: null,
    draftCards: [], draftReroll: null,
    wheelBtn: null,
    pauseResume: null, pauseQuit: null,
    resReplay: null, resMenu: null,
    selectedChapter: 1,
    hangarPilot: Meta.selectedPilot,
    skinPage: 0, skinPrev: null, skinNext: null,
    notice: null,
  };

  // Combat HUD interactive buttons (laid out smoothly on resize)
  const buttons = {
    pause: { x: 0, y: 0, w: 38, h: 38 },
    mute: { x: 0, y: 0, w: 38, h: 38 },
    bomb: { x: 0, y: 0, w: 58, h: 58 },
    switchBtn: { x: 0, y: 0, w: 66, h: 66 },
    ult: { x: 0, y: 0, w: 72, h: 72 },
  };

  const uiFx = [];
  const flyCoins = [];
  const uiAnim = {
    lastState: C.G.state,
    transT: 0,
    dispScore: 0,
    dispPts: Meta.points,
    ptsPop: 0,
    scorePop: 0,
    btnTimers: Object.create(null),
    resT: 0,
    starsStamped: 0,
  };

  function pressBtn(key) {
    if (!key) return;
    uiAnim.btnTimers[key] = 0.22;
  }

  function btnScale(key) {
    const t = uiAnim.btnTimers[key] || 0;
    if (t <= 0) return 1;
    const k = 1 - t / 0.22;
    return k < 0.35 ? 1 - (k / 0.35) * 0.12 : 0.88 + Math.sin(((k - 0.35) / 0.65) * Math.PI) * 0.18 + ((k - 0.35) / 0.65) * 0.12;
  }

  function drawBouncy(ctx, key, rec, drawFn) {
    const s = btnScale(key);
    if (s === 1 || !rec) { drawFn(); return; }
    const cx = rec.x + rec.w / 2, cy = rec.y + rec.h / 2;
    ctx.save();
    ctx.translate(cx, cy); ctx.scale(s, s); ctx.translate(-cx, -cy);
    drawFn();
    ctx.restore();
  }

  function spawnFlyCoins(x, y, count = 8, toWallet = true) {
    for (let i = 0; i < count; i++) {
      flyCoins.push({
        sx: x + (Math.random() - 0.5) * 32,
        sy: y + (Math.random() - 0.5) * 20,
        cx: x + (Math.random() - 0.5) * 140,
        cy: y - 80 - Math.random() * 80,
        tx: toWallet ? 58 : x,
        ty: toWallet ? 32 : 32,
        t: -i * 0.045,
        dur: 0.58,
      });
    }
  }

  function spawnUiFx(x, y, kind = "tap") {
    const col = kind === "buy" ? PAL.SUN : kind === "confirm" ? PAL.PINK : PAL.CYAN;
    uiFx.push({ kind: "ring", x, y, r: 4, maxR: kind === "buy" ? 42 : 28, t: 0, dur: 0.34, col });
    const count = kind === "buy" ? 8 : 5;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU + Math.random() * 0.4;
      const sp = 65 + Math.random() * 95;
      uiFx.push({ kind: "star", x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, dur: 0.38, col: i % 2 ? col : PAL.SUN, r: 4 + Math.random() * 2.5 });
    }
  }

  function updateUiFx(dt) {
    if (C.G.state !== uiAnim.lastState) {
      uiAnim.lastState = C.G.state;
      uiAnim.transT = 0.24;
      if (C.G.state === "results") { uiAnim.resT = 0; uiAnim.starsStamped = 0; }
    }
    if (uiAnim.transT > 0) uiAnim.transT = Math.max(0, uiAnim.transT - dt);
    if (uiAnim.ptsPop > 0) uiAnim.ptsPop = Math.max(0, uiAnim.ptsPop - dt);
    if (uiAnim.scorePop > 0) uiAnim.scorePop = Math.max(0, uiAnim.scorePop - dt);
    for (const k in uiAnim.btnTimers) {
      uiAnim.btnTimers[k] -= dt;
      if (uiAnim.btnTimers[k] <= 0) delete uiAnim.btnTimers[k];
    }

    // Smooth rolling score & wallet currency counter
    if (C.G.score !== uiAnim.dispScore) {
      const diff = C.G.score - uiAnim.dispScore;
      if (Math.abs(diff) < 2) uiAnim.dispScore = C.G.score;
      else { uiAnim.dispScore += diff * Math.min(1, 12 * dt); uiAnim.scorePop = 0.12; }
    }
    if (Meta.points !== uiAnim.dispPts) {
      const diff = Meta.points - uiAnim.dispPts;
      if (Math.abs(diff) < 2) uiAnim.dispPts = Meta.points;
      else { uiAnim.dispPts += diff * Math.min(1, 10 * dt); uiAnim.ptsPop = 0.15; }
    }

    // Sequential Results Star Stamp-In sound + puff
    if (C.G.state === "results" && C.G.results) {
      if (uiAnim.resT === 0 && C.G.results.cleared) spawnFlyCoins(215, 420, 10, true);
      uiAnim.resT += dt;
      const targetStars = C.G.results.stageStars || 0;
      const due = Math.min(targetStars, Math.floor((uiAnim.resT - 0.18) / 0.34) + 1);
      while (uiAnim.starsStamped < due && uiAnim.resT >= 0.18) {
        AudioSys.starStamp(uiAnim.starsStamped);
        uiAnim.starsStamped++;
      }
    }

    for (let i = flyCoins.length - 1; i >= 0; i--) {
      const c = flyCoins[i];
      c.t += dt;
      if (c.t >= c.dur) {
        uiAnim.ptsPop = 0.22;
        AudioSys.coinFly();
        flyCoins.splice(i, 1);
      }
    }

    for (let i = uiFx.length - 1; i >= 0; i--) {
      const p = uiFx[i];
      p.t += dt;
      if (p.kind === "star") { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.92; p.vy *= 0.92; }
      if (p.t >= p.dur) uiFx.splice(i, 1);
    }
    if (ui.notice) {
      ui.notice.t -= dt;
      if (ui.notice.t <= 0) ui.notice = null;
    }
    Meta.noteFrame(dt);
  }

  function drawUiFx(ctx) {
    for (const c of flyCoins) {
      if (c.t < 0) continue;
      const k = clamp(c.t / c.dur, 0, 1);
      const u = 1 - k;
      const x = u * u * c.sx + 2 * u * k * c.cx + k * k * c.tx;
      const y = u * u * c.sy + 2 * u * k * c.cy + k * k * c.ty;
      ctx.save(); ctx.translate(x, y);
      ctx.fillStyle = PAL.SUN; ctx.strokeStyle = PAL.INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 8 * (1 - k * 0.25), 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff8dc"; ctx.beginPath(); ctx.arc(-2.5, -2.5, 2.5, 0, TAU); ctx.fill();
      ctx.restore();
    }
    for (const p of uiFx) {
      const k = clamp(1 - p.t / p.dur, 0, 1);
      ctx.save(); ctx.globalAlpha = k;
      if (p.kind === "ring") {
        const r = p.r + (p.maxR - p.r) * (1 - k);
        ctx.strokeStyle = p.col; ctx.lineWidth = 3.5 * k;
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.stroke();
      } else {
        ctx.fillStyle = p.col; ctx.strokeStyle = PAL.INK; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * k, 0, TAU); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    }
  }

  function showNotice(txt, col = PAL.SUN) {
    ui.notice = { txt, col, t: 2.2 };
  }

  function layoutButtons(W, H, sc) {
    const pad = 12 * sc;
    buttons.pause = { x: W - pad - 38 * sc, y: pad + 4 * sc, w: 38 * sc, h: 38 * sc };
    buttons.mute = { x: W - pad - 82 * sc, y: pad + 4 * sc, w: 38 * sc, h: 38 * sc };
    buttons.bomb = { x: pad, y: H - pad - 72 * sc, w: 70 * sc, h: 70 * sc };
    buttons.switchBtn = { x: pad + 82 * sc, y: H - pad - 70 * sc, w: 68 * sc, h: 68 * sc };
    buttons.ult = { x: W - pad - 82 * sc, y: H - pad - 82 * sc, w: 82 * sc, h: 82 * sc };
  }

  function panelBounds(W, H, sc) {
    const mw = Math.min(W - 24 * sc, 520 * sc);
    return { x: (W - mw) / 2, w: mw };
  }

  function drawTopCurrency(ctx, W, sc) {
    const { x, w } = panelBounds(W, 860, sc);
    const y = 12 * sc;
    inkPanel(ctx, x, y, w, 40 * sc, PAL.PAPER, 12 * sc, 3 * sc, 3 * sc);
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.font = "900 " + (13.5 * sc) + "px sans-serif";
    ctx.fillStyle = uiAnim.ptsPop > 0 ? tAccent() : tInk();
    ctx.fillText("💰 " + Math.round(uiAnim.dispPts) + " 積分", x + 12 * sc, y + 20 * sc);
    ctx.fillStyle = tInk();
    ctx.fillText("⭐ " + Meta.stars + " 星章", x + 126 * sc, y + 20 * sc);
    // One-tap Cyberpunk / Retro art theme switcher
    const tr = { x: x + w - 106 * sc, y: y + 4 * sc, w: 58 * sc, h: 32 * sc };
    ui.navTheme = tr;
    inkPanel(ctx, tr.x, tr.y, tr.w, tr.h, isCyber() ? "#7fe4ff" : PAL.CARD, 8 * sc, 2.2 * sc, 2 * sc);
    ctx.textAlign = "center";
    ctx.font = "900 " + (10.5 * sc) + "px sans-serif";
    ctx.fillStyle = isCyber() ? tDark() : PAL.INK;
    ctx.fillText(isCyber() ? "⚡賽博" : "🕰️復古", tr.x + tr.w / 2, tr.y + tr.h / 2 + 0.5 * sc);
    // Sound mute quick toggle
    const mr = { x: x + w - 42 * sc, y: y + 4 * sc, w: 36 * sc, h: 32 * sc };
    ui.navMute = mr;
    inkPanel(ctx, mr.x, mr.y, mr.w, mr.h, AudioSys.muted ? "#d8c7a8" : PAL.SUN, 8 * sc, 2.5 * sc, 2 * sc);
    ctx.textAlign = "center";
    ctx.font = "900 " + (14 * sc) + "px sans-serif";
    ctx.fillStyle = AudioSys.muted && isCyber() ? tInk() : tDark();
    ctx.fillText(AudioSys.muted ? "🔇" : "🔊", mr.x + mr.w / 2, mr.y + mr.h / 2 + 1 * sc);
  }

  function drawBottomNav(ctx, W, H, sc, activeState) {
    const { x, w } = panelBounds(W, H, sc);
    const h = 58 * sc, y = H - h - 10 * sc;
    inkPanel(ctx, x, y, w, h, PAL.PAPER, 16 * sc, 3 * sc, 4 * sc);
    const tabs = [
      { key: "navMenu", st: "menu", icon: "🏠", label: "大廳" },
      { key: "navStory", st: "story", icon: "🗺️", label: "劇情" },
      { key: "navHangar", st: "hangar", icon: "✈️", label: "機庫" },
      { key: "navShop", st: "shop", icon: "🛒", label: "商城" },
      { key: "navAch", st: "achievements", icon: "🏆", label: "成就" },
    ];
    const bw = (w - 16 * sc) / tabs.length;
    tabs.forEach((tb, i) => {
      const bx = x + 8 * sc + i * bw + 3 * sc;
      const by = y + 6 * sc;
      const rw = bw - 6 * sc, rh = h - 12 * sc;
      ui[tb.key] = { x: bx, y: by, w: rw, h: rh };
      const act = activeState === tb.st;
      drawBouncy(ctx, tb.key, ui[tb.key], () => {
        inkPanel(ctx, bx, by, rw, rh, act ? PAL.SUN : PAL.CARD, 10 * sc, 2.2 * sc, act ? 2 * sc : 0);
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.font = "900 " + (14 * sc) + "px sans-serif";
        ctx.fillStyle = act ? tDark() : tInk();
        ctx.fillText(tb.icon, bx + rw / 2, by + rh * 0.36);
        ctx.font = "900 " + (10 * sc) + "px sans-serif";
        ctx.fillText(tb.label, bx + rw / 2, by + rh * 0.74);
      });
    });
  }

  // ---- INTRO 1930s FILMSTRIP SEQUENCE ----
  function drawIntro(ctx, W, H, sc) {
    const G = C.G;
    const t = G.introT;
    drawCoverArt(ctx, W, H);
    ctx.fillStyle = "rgba(18, 12, 8, 0.42)";
    ctx.fillRect(0, 0, W, H);

    // 1930s Film Reel sprocket strips (or glowing cyan/magenta data tracks in Cyber mode)
    ctx.fillStyle = isCyber() ? "#090d22" : PAL.INK;
    ctx.fillRect(0, 0, 22 * sc, H);
    ctx.fillRect(W - 22 * sc, 0, 22 * sc, H);
    const holeOffset = (t * 140 * sc) % (30 * sc);
    ctx.fillStyle = isCyber() ? "#00f5ff" : PAL.PAPER;
    for (let y = -30 * sc + holeOffset; y < H + 30 * sc; y += 30 * sc) {
      if (isCyber()) ctx.fillStyle = Math.floor(y / (30 * sc)) % 2 === 0 ? "#00f5ff" : "#ff2a85";
      ctx.fillRect(5 * sc, y, 12 * sc, 16 * sc);
      ctx.fillRect(W - 17 * sc, y, 12 * sc, 16 * sc);
    }

    // Animated Biplane flying across the centerpiece emblem
    const flyX = clamp((t / 1.4), 0, 1);
    const px = W * 0.5 + (flyX < 1 ? (flyX - 1) * W * 0.55 : Math.sin(t * 2.5) * 14 * sc);
    const py = H * 0.43 + Math.cos(t * 3.1) * 10 * sc;
    ctx.save(); ctx.translate(px, py);
    drawAircraft3D(ctx, "pilots", 0, 150 * sc, 150 * sc, { facingUp: true, bank: Math.sin(t * 3) * 0.16, scale: sc * 1.1, time: t, fallbackColor: PAL.SUN });
    ctx.restore();

    // Film Title Emblem Zoom-In
    const pop = clamp(t / 0.7, 0.25, 1);
    ctx.save();
    ctx.translate(W / 2, H * 0.22);
    ctx.scale(pop, pop);
    inkPanel(ctx, -168 * sc, -48 * sc, 336 * sc, 96 * sc, PAL.PAPER, 18 * sc, 4 * sc, 6 * sc);
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = "900 " + (28 * sc) + "px sans-serif";
    inkLabel(ctx, "發條雲海：王牌特攻隊", 0, -10 * sc, PAL.SUN, PAL.INK, 4.5 * sc, 316 * sc);
    ctx.font = "800 " + (11.5 * sc) + "px sans-serif";
    ctx.fillStyle = isCyber() ? "#00f5ff" : PAL.RED;
    ctx.fillText(isCyber() ? "CLOCKWORK CYBER · NEON SKY PROTOCOL 2088" : "CLOCKWORK ACES · A SILVERTONE CARTOON", 0, 22 * sc);
    ctx.restore();

    // Opening Reel Caption
    ctx.save(); ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = "800 " + (13 * sc) + "px sans-serif";
    inkLabel(ctx, "按住拖曳閃避開火 · 鬆手開啟粉紅吸收渦流！", W / 2, H * 0.72, PAL.PAPER, PAL.INK, 3.5 * sc, W - 70 * sc);
    ctx.restore();

    // Skip button
    const sr = { x: W / 2 - 74 * sc, y: H * 0.80, w: 148 * sc, h: 42 * sc };
    ui.introSkip = sr;
    inkPanel(ctx, sr.x, sr.y, sr.w, sr.h, PAL.SUN, 14 * sc, 3 * sc, 4 * sc);
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = "900 " + (15 * sc) + "px sans-serif";
    ctx.fillStyle = PAL.INK;
    ctx.fillText("跳過片頭 ▸", sr.x + sr.w / 2, sr.y + sr.h / 2);
  }

  // ---- LOBBY / MAIN MENU ----
  function drawMenu(ctx, W, H, sc) {
    const t = performance.now() / 1000;
    drawCoverArt(ctx, W, H);
    ctx.fillStyle = "rgba(18, 12, 8, 0.24)";
    ctx.fillRect(0, 0, W, H);
    drawTopCurrency(ctx, W, sc);

    const { x, w } = panelBounds(W, H, sc);
    // Title Ribbon
    const ty = 64 * sc;
    inkPanel(ctx, x, ty, w, 78 * sc, PAL.PAPER, 16 * sc, 3.5 * sc, 5 * sc);
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = "900 " + (24 * sc) + "px sans-serif";
    inkLabel(ctx, "發條雲海：王牌特攻隊", x + w / 2, ty + 28 * sc, PAL.SUN, PAL.INK, 4 * sc, w - 24 * sc);
    ctx.font = "800 " + (11.5 * sc) + "px sans-serif";
    ctx.fillStyle = tInk();
    ctx.fillText("最高分 " + Meta.highScore + " · 已通關 " + Meta.clearedChaptersCount() + "/10 章 · 成就 " + Meta.unlockedAch.size + "/" + ACHIEVEMENTS.length, x + w / 2, ty + 58 * sc);

    // Featured Pilot showcase floating in center sky
    const pf = Meta.pilotDef();
    const sk = Meta.skinDef();
    const pcy = H * 0.43;
    ctx.save(); ctx.translate(W / 2, pcy + Math.sin(t * 2.2) * 8 * sc);
    drawSkinAura(ctx, 56 * sc, sk.id, t);
    drawAircraft3D(ctx, "pilots", pf.index, 138 * sc, 138 * sc, {
      facingUp: true, bank: Math.sin(t * 1.4) * 0.14, scale: sc * 1.15, time: t, skinTint: sk.tint, fallbackColor: pf.color,
    });
    ctx.restore();
    ctx.save(); ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = "900 " + (13 * sc) + "px sans-serif";
    inkLabel(ctx, "Lv." + Meta.pilotLevel(pf.id) + " " + pf.name + " · 【" + sk.name + "】", W / 2, pcy + 78 * sc, PAL.PAPER, PAL.INK, 3.5 * sc, w);
    ctx.restore();

    if (DAILY) DAILY.ensureToday();
    const daily = Meta.daily || {};
    const spec = DAILY ? DAILY.todaySpec() : null;
    const dr = { x, y: H - 292 * sc, w, h: 52 * sc };
    ui.menuDaily = dr;
    inkPanel(ctx, dr.x, dr.y, dr.w, dr.h, daily.clearedToday ? "#7fe4ff" : PAL.SUN, 12 * sc, 2.8 * sc, 3 * sc);
    ctx.textAlign = "left"; ctx.textBaseline = "middle";
    ctx.font = "900 " + (13 * sc) + "px sans-serif";
    ctx.fillStyle = tDark();
    ctx.fillText("📅 每日王牌挑戰  連勝 " + (daily.streak || 0) + " 天", dr.x + 14 * sc, dr.y + 18 * sc);
    ctx.font = "800 " + (11 * sc) + "px sans-serif";
    ctx.fillText((spec ? spec.pilotName + " vs " + spec.bossName : "今日種子航道") + (daily.clearedToday ? " · 已完成" : " · 點擊出擊"), dr.x + 14 * sc, dr.y + 36 * sc);

    // Patrol Idle Card
    const pending = Meta.patrolPending().pts;
    const pr = { x, y: H - 232 * sc, w, h: 46 * sc };
    ui.menuPatrol = pr;
    inkPanel(ctx, pr.x, pr.y, pr.w, pr.h, pending >= 30 ? PAL.SUN : PAL.CARD, 12 * sc, 2.8 * sc, 3 * sc);
    ctx.textAlign = "left"; ctx.textBaseline = "middle";
    ctx.font = "900 " + (13 * sc) + "px sans-serif";
    ctx.fillStyle = pending >= 30 ? tDark() : tInk();
    ctx.fillText("☁️ 雲海自動巡邏補貼：" + (pending >= 30 ? "可領取 +" + pending + " 積分！" : "蓄能中…"), pr.x + 14 * sc, pr.y + pr.h / 2);
    ctx.textAlign = "right";
    ctx.fillStyle = pending >= 30 ? PAL.RED : tMuted();
    ctx.fillText(pending >= 30 ? "點擊領取 ▸" : "巡邏中", pr.x + pr.w - 14 * sc, pr.y + pr.h / 2);

    // Dual Mode Launch Cards: Story Mode + Endless Challenge
    const gap = 10 * sc;
    const bw = (w - gap) / 2;
    const by = H - 176 * sc, bh = 96 * sc;
    const sr = { x, y: by, w: bw, h: bh };
    const cr = { x: x + bw + gap, y: by, w: bw, h: bh };
    ui.menuStory = sr;
    ui.menuChallenge = cr;

    drawBouncy(ctx, "menuStory", sr, () => {
      inkPanel(ctx, sr.x, sr.y, sr.w, sr.h, "#7fe4ff", 16 * sc, 3.5 * sc, 4 * sc);
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = "900 " + (18 * sc) + "px sans-serif"; ctx.fillStyle = PAL.INK;
      ctx.fillText("📖 劇情模式", sr.x + bw / 2, sr.y + 30 * sc);
      ctx.font = "800 " + (11.5 * sc) + "px sans-serif";
      ctx.fillText("十大雲海主題章節", sr.x + bw / 2, sr.y + 54 * sc);
      ctx.fillStyle = PAL.RED;
      ctx.fillText("⭐ " + Meta.totalStoryStars() + "/30 星 · 漫畫分鏡", sr.x + bw / 2, sr.y + 76 * sc);
    });

    drawBouncy(ctx, "menuChallenge", cr, () => {
      inkPanel(ctx, cr.x, cr.y, cr.w, cr.h, PAL.RED, 16 * sc, 3.5 * sc, 4 * sc);
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = "900 " + (18 * sc) + "px sans-serif";
      inkLabel(ctx, "🔥 無盡挑戰", cr.x + bw / 2, cr.y + 30 * sc, PAL.SUN, PAL.INK, 3.5 * sc, bw - 12 * sc);
      ctx.font = "800 " + (11.5 * sc) + "px sans-serif";
      inkLabel(ctx, "無限波次 · 幸運轉盤", cr.x + bw / 2, cr.y + 54 * sc, PAL.PAPER, PAL.INK, 2.5 * sc, bw - 12 * sc);
      inkLabel(ctx, "直衝雲霄直到陣亡！", cr.x + bw / 2, cr.y + 76 * sc, PAL.SUN, PAL.INK, 2.5 * sc, bw - 12 * sc);
    });

    drawBottomNav(ctx, W, H, sc, "menu");
  }

  // ---- STORY 10-CHAPTER FLOATING ISLANDS MAP ----
  function drawStory(ctx, W, H, sc) {
    drawSkyBackdrop(ctx, W, H, performance.now() / 1000, 0, ["#406996", "#83b8db", "#f0dec0"]);
    drawTopCurrency(ctx, W, sc);
    const { x, w } = panelBounds(W, H, sc);

    inkPanel(ctx, x, 60 * sc, w, 46 * sc, PAL.PAPER, 12 * sc, 3 * sc, 3 * sc);
    ctx.textAlign = "left"; ctx.textBaseline = "middle";
    ctx.font = "900 " + (16 * sc) + "px sans-serif"; ctx.fillStyle = tInk();
    ctx.fillText("🗺️ 雲海十大章節遠征", x + 14 * sc, 83 * sc);
    ctx.textAlign = "right"; ctx.font = "900 " + (13 * sc) + "px sans-serif"; ctx.fillStyle = tAccent();
    ctx.fillText("已收集 ⭐ " + Meta.totalStoryStars() + "/30", x + w - 14 * sc, 83 * sc);

    // Map canvas area
    const mapX = x, mapY = 114 * sc, mapW = w, mapH = H - 318 * sc;
    inkPanel(ctx, mapX, mapY, mapW, mapH, "#d9ecfa", 16 * sc, 3 * sc, 4 * sc);

    const unlockedCount = Meta.unlockedChaptersCount();
    const pts = CHAPTERS.map((ch) => ({
      ch,
      cx: mapX + ch.pos[0] * mapW,
      cy: mapY + (1 - ch.pos[1]) * mapH * 0.90 + mapH * 0.05,
    }));

    // Dashed curved expedition trail
    ctx.save();
    ctx.strokeStyle = isCyber() ? "#00f5ff" : PAL.INK; ctx.lineWidth = 3 * sc; ctx.setLineDash([7 * sc, 6 * sc]);
    ctx.beginPath();
    pts.forEach((p, idx) => { if (idx === 0) ctx.moveTo(p.cx, p.cy); else ctx.lineTo(p.cx, p.cy); });
    ctx.stroke();
    ctx.restore();

    ui.chapNodes = [];
    for (const p of pts) {
      const ch = p.ch;
      const unlocked = ch.id <= unlockedCount;
      const sel = ui.selectedChapter === ch.id;
      const stars = Meta.chapterStars[ch.id] || 0;
      const r = 20 * sc;
      const hit = { x: p.cx - r - 4 * sc, y: p.cy - r - 4 * sc, w: (r + 4 * sc) * 2, h: (r + 4 * sc) * 2, id: ch.id, unlocked };
      ui.chapNodes.push(hit);

      ctx.save();
      ctx.fillStyle = sel ? PAL.SUN : unlocked ? PAL.PAPER : "#9ba4b0";
      ctx.strokeStyle = isCyber() ? (sel ? "#ffe066" : unlocked ? "#00f5ff" : "#445070") : PAL.INK;
      ctx.lineWidth = (sel ? 3.5 : 2.5) * sc;
      ctx.beginPath(); ctx.arc(p.cx, p.cy, r, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = "900 " + (12 * sc) + "px sans-serif"; ctx.fillStyle = PAL.INK;
      ctx.fillText(unlocked ? String(ch.id) : "🔒", p.cx, p.cy - 2 * sc);
      if (unlocked) {
        ctx.font = "900 " + (8.5 * sc) + "px sans-serif";
        ctx.fillText("★".repeat(stars) + "☆".repeat(3 - stars), p.cx, p.cy + 11 * sc);
      }
      ctx.restore();
    }

    // Selected Chapter Briefing Card
    const cur = CHAPTERS.find((c) => c.id === ui.selectedChapter) || CHAPTERS[0];
    const unlocked = cur.id <= unlockedCount;
    const boss = BOSSES[cur.bossKind % BOSSES.length];
    const cardY = mapY + mapH + 8 * sc;
    inkPanel(ctx, x, cardY, w, 120 * sc, PAL.PAPER, 14 * sc, 3 * sc, 4 * sc);
    ctx.textAlign = "left"; ctx.textBaseline = "middle";
    ctx.font = "900 " + (14.5 * sc) + "px sans-serif"; ctx.fillStyle = tInk();
    ctx.fillText(cur.code + " · " + cur.title, x + 14 * sc, cardY + 22 * sc);
    if (cur.act) {
      ctx.textAlign = "right";
      ctx.font = "900 " + (10 * sc) + "px sans-serif"; ctx.fillStyle = isCyber() ? "#00f5ff" : PAL.RED;
      ctx.fillText(cur.act, x + w - 14 * sc, cardY + 22 * sc);
      ctx.textAlign = "left";
    }
    ctx.font = "800 " + (11 * sc) + "px sans-serif"; ctx.fillStyle = tMuted();
    ctx.fillText("主線：" + cur.theme, x + 14 * sc, cardY + 44 * sc, w - 28 * sc);
    ctx.fillStyle = tAccent();
    ctx.fillText("關底魔王：" + boss.name + " · 粉彈目標 " + cur.pinkGoal, x + 14 * sc, cardY + 64 * sc);
    ctx.fillStyle = tInk();
    ctx.fillText("最佳紀錄：" + ("★".repeat(Meta.chapterStars[cur.id] || 0) || "尚未通關"), x + 14 * sc, cardY + 86 * sc);

    const playBtn = { x: x + w - 134 * sc, y: cardY + 66 * sc, w: 120 * sc, h: 42 * sc, unlocked };
    ui.storyPlay = playBtn;
    inkPanel(ctx, playBtn.x, playBtn.y, playBtn.w, playBtn.h, unlocked ? PAL.SUN : "#bdbdbd", 12 * sc, 2.8 * sc, 3 * sc);
    ctx.textAlign = "center";
    ctx.font = "900 " + (14 * sc) + "px sans-serif"; ctx.fillStyle = PAL.INK;
    ctx.fillText(unlocked ? "出擊！▸" : "未解鎖 🔒", playBtn.x + playBtn.w / 2, playBtn.y + playBtn.h / 2);

    drawBottomNav(ctx, W, H, sc, "story");
  }

  // ---- AMERICAN CARTOON 3-PANEL COMIC CUTSCENE (Dramatic Cinema Edition) ----
  function drawCutscene(ctx, W, H, sc) {
    const G = C.G;
    const cs = G.cutscene;
    if (!cs) return;
    const ch = cs.ch;
    const line = ch.lines[cs.idx] || ch.lines[0];
    const mood = line.mood || "calm";
    const role = line.role || (cs.idx % 2 === 0 ? "pilot" : "boss");
    const now = performance.now() / 1000;

    drawSkyBackdrop(ctx, W, H, G.time, 0, ch.bg);
    ctx.fillStyle = mood === "shock" || mood === "alert" ? "rgba(26, 8, 14, 0.64)" : "rgba(12, 12, 20, 0.58)";
    ctx.fillRect(0, 0, W, H);

    // Mood Cinematography: speed lines / climax radiant beams / alert pulse
    if (mood === "climax") {
      ctx.save();
      ctx.translate(W / 2, H * 0.32);
      ctx.rotate(now * 0.42);
      for (let i = 0; i < 16; i++) {
        if (i % 2 === 0) {
          ctx.fillStyle = isCyber() ? "rgba(0, 245, 255, 0.14)" : "rgba(255, 211, 77, 0.18)";
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, Math.max(W, H), (i / 16) * TAU, ((i + 1) / 16) * TAU); ctx.closePath(); ctx.fill();
        }
      }
      ctx.restore();
    } else if (mood === "alert" || mood === "shock") {
      ctx.save();
      ctx.strokeStyle = mood === "alert" ? "rgba(255, 70, 90, 0.28)" : "rgba(255, 230, 120, 0.26)";
      ctx.lineWidth = 2.2 * sc;
      for (let i = 0; i < 14; i++) {
        const yy = ((i * 68 + now * 160) % (H + 120)) - 60;
        ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(W, yy - 38 * sc); ctx.stroke();
      }
      const pulse = 0.16 + 0.12 * Math.sin(now * 8);
      ctx.strokeStyle = "rgba(255, 45, 75, " + pulse + ")";
      ctx.lineWidth = 18 * sc;
      ctx.strokeRect(0, 0, W, H);
      ctx.restore();
    }

    const { x, w } = panelBounds(W, H, sc);
    // Chapter Title Banner with Act eyebrow
    inkPanel(ctx, x, 20 * sc, w, 62 * sc, PAL.SUN, 14 * sc, 3.5 * sc, 4 * sc);
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    if (ch.act) {
      ctx.font = "900 " + (10.5 * sc) + "px sans-serif";
      ctx.fillStyle = isCyber() ? "#00f5ff" : PAL.RED;
      ctx.fillText(ch.act, x + w / 2, 36 * sc);
    }
    ctx.font = "900 " + (17.5 * sc) + "px sans-serif"; ctx.fillStyle = tDark();
    ctx.fillText(ch.code + " · " + ch.title, x + w / 2, ch.act ? 58 * sc : 51 * sc);

    // 2 Top Action Panels with Active-Speaker Spotlight
    const boss = BOSSES[ch.bossKind % BOSSES.length];
    const heroActive = role === "pilot" || role === "ally";
    const foeActive = role === "boss" || role === "hq" || role === "mentor";
    const pf = line.pilotId ? Meta.pilotDef(line.pilotId) : Meta.pilotDef();
    const pTop = 96 * sc;
    const pH = Math.min(168 * sc, (H - 220 * sc) / 2.2);

    // Panel 1: Hero / Ally Pilot Shot
    ctx.save();
    ctx.globalAlpha = heroActive ? 1 : 0.52;
    inkPanel(ctx, x, pTop, w * 0.48, pH, heroActive ? "#fff3cf" : "#b8b0a0", 12 * sc, heroActive ? 4 * sc : 2.5 * sc, 4 * sc);
    ctx.translate(x + w * 0.24, pTop + pH * 0.52);
    const hScale = heroActive ? sc * 1.08 : sc * 0.9;
    drawAircraft3D(ctx, "pilots", pf.index, 92 * sc, 92 * sc, {
      facingUp: true, bank: -0.1 + Math.sin(now * 2.2) * 0.05, scale: hScale, time: now,
      skinTint: (!line.pilotId || line.pilotId === Meta.selectedPilot) ? Meta.skinDef().tint : null,
    });
    ctx.restore();
    if (heroActive) {
      ctx.save();
      ctx.strokeStyle = isCyber() ? "#00f5ff" : "#5ce1ff";
      ctx.lineWidth = 3 * sc;
      roundRectPath(ctx, x, pTop, w * 0.48, pH, 12 * sc);
      ctx.stroke();
      ctx.restore();
    }

    // Panel 2: Boss / Encrypted HQ / Zero-00 Signal Shot
    const rX = x + w * 0.52, rY = pTop + 8 * sc, rW = w * 0.48, rH = pH - 8 * sc;
    const isRadio = role === "hq" || role === "mentor";
    ctx.save();
    ctx.globalAlpha = foeActive ? 1 : 0.52;
    const rBg = role === "mentor" ? "#1d2638" : role === "hq" ? "#2e101c" : (foeActive ? "#ffd0ca" : "#b8a0a0");
    inkPanel(ctx, rX, rY, rW, rH, rBg, 12 * sc, foeActive ? 4 * sc : 2.5 * sc, 4 * sc);
    if (isRadio) {
      // Encrypted Radio Waveform Display
      const wCol = role === "mentor" ? "#ffd34d" : "#ff4f7a";
      const sLabel = role === "mentor" ? "ZERO-00 SIGNAL" : "ENCRYPTED HQ";
      ctx.strokeStyle = wCol; ctx.lineWidth = 2.6 * sc;
      ctx.beginPath();
      const bars = 26;
      for (let i = 0; i <= bars; i++) {
        const px = rX + 12 * sc + (i / bars) * (rW - 24 * sc);
        const amp = (14 + 26 * Math.abs(Math.sin(now * 9 + i * 0.85))) * sc * (i > 2 && i < bars - 2 ? 1 : 0.25);
        const py = rY + rH * 0.5 + Math.sin(now * 18 + i * 1.4) * amp * 0.5;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.strokeStyle = role === "mentor" ? "rgba(0,245,255,0.45)" : "rgba(255,79,122,0.35)";
      ctx.lineWidth = 1.4 * sc;
      ctx.beginPath();
      ctx.arc(rX + rW / 2, rY + rH * 0.5, Math.min(rW, rH) * 0.28, 0, TAU);
      ctx.stroke();
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = "900 " + (10 * sc) + "px monospace"; ctx.fillStyle = wCol;
      ctx.fillText(sLabel, rX + rW / 2, rY + 20 * sc);
      ctx.fillStyle = role === "mentor" ? "#00f5ff" : "#ff9fb5";
      ctx.font = "800 " + (9 * sc) + "px monospace";
      ctx.fillText(role === "mentor" ? "REC 00:07.00" : "LOCK-OVERRIDE", rX + rW / 2, rY + rH - 16 * sc);
    } else {
      ctx.translate(rX + rW / 2, rY + rH * 0.54);
      const bScale = foeActive ? sc * 1.08 : sc * 0.9;
      drawAircraft3D(ctx, "bosses", boss.kind, 100 * sc, 100 * sc, { facingUp: false, bank: 0.08 + Math.sin(now * 2) * 0.04, scale: bScale, time: now });
    }
    ctx.restore();
    if (foeActive) {
      ctx.save();
      ctx.strokeStyle = role === "mentor" ? "#ffd34d" : "#ff2a55";
      ctx.lineWidth = 3 * sc;
      roundRectPath(ctx, rX, rY, rW, rH, 12 * sc);
      ctx.stroke();
      ctx.restore();
    }

    // Comic Onomatopoeia Stamp between top panels
    if (line.sfx) {
      ctx.save();
      ctx.translate(x + w / 2, pTop + pH * 0.5);
      ctx.rotate(-0.12);
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = "italic 900 " + (20 * sc) + "px sans-serif";
      const sfxCol = role === "mentor" ? "#ffe066" : role === "hq" || role === "boss" ? "#ff4f7a" : "#00f5ff";
      inkLabel(ctx, line.sfx, 0, 0, sfxCol, "#140b0e", 4.5 * sc);
      ctx.restore();
    }

    // Panel 3: Wide Dialogue Bubble Frame with Role Badge & Typewriter Reveal
    const dY = pTop + pH + 16 * sc;
    const dH = H - dY - 96 * sc;
    inkPanel(ctx, x, dY, w, dH, PAL.PAPER, 16 * sc, 4 * sc, 5 * sc);
    const badgeCol = {
      pilot: "#5ce1ff",
      ally: "#6be6c4",
      boss: "#ff6b6b",
      hq: "#ff4f7a",
      mentor: "#ffd34d",
    }[role] || "#7fe4ff";
    const badgeW = Math.min(220 * sc, w - 32 * sc);
    inkPanel(ctx, x + 16 * sc, dY + 14 * sc, badgeW, 34 * sc, badgeCol, 10 * sc, 2.5 * sc, 2 * sc);
    ctx.textAlign = "left"; ctx.textBaseline = "middle";
    ctx.font = "900 " + (13.5 * sc) + "px sans-serif"; ctx.fillStyle = PAL.INK;
    ctx.fillText((role === "mentor" ? "📡 " : role === "hq" ? "⚠ " : "💬 ") + line.sp, x + 26 * sc, dY + 31 * sc, badgeW - 18 * sc);

    // Typewriter Chinese word-wrap (safe fallback to full text when t === 0)
    const chars = Array.from(line.txt);
    const revealN = cs.t > 0.01 ? Math.min(chars.length, Math.max(4, Math.floor(cs.t * 55))) : chars.length;
    const shown = chars.slice(0, revealN);
    ctx.font = "800 " + (16 * sc) + "px sans-serif";
    ctx.fillStyle = tInk();
    const maxW = w - 36 * sc;
    let row = "", rows = [];
    for (const c of shown) {
      if (ctx.measureText(row + c).width > maxW) { rows.push(row); row = c; }
      else row += c;
    }
    if (row) rows.push(row);
    rows.forEach((r, idx) => ctx.fillText(r, x + 18 * sc, dY + 74 * sc + idx * 25 * sc));

    ctx.font = "800 " + (11 * sc) + "px sans-serif"; ctx.fillStyle = tMuted();
    ctx.textAlign = "right";
    ctx.fillText("第 " + (cs.idx + 1) + " / " + ch.lines.length + " 格分鏡", x + w - 16 * sc, dY + dH - 18 * sc);

    // Skip & Next buttons
    const sk = { x, y: H - 78 * sc, w: 112 * sc, h: 48 * sc };
    const nx = { x: x + w - 178 * sc, y: H - 78 * sc, w: 178 * sc, h: 48 * sc };
    ui.cutSkip = sk; ui.cutNext = nx;
    inkPanel(ctx, sk.x, sk.y, sk.w, sk.h, PAL.CARD, 12 * sc, 3 * sc, 3 * sc);
    ctx.textAlign = "center"; ctx.font = "900 " + (14 * sc) + "px sans-serif"; ctx.fillStyle = tInk();
    ctx.fillText("跳過劇情", sk.x + sk.w / 2, sk.y + sk.h / 2);

    inkPanel(ctx, nx.x, nx.y, nx.w, nx.h, PAL.SUN, 12 * sc, 3 * sc, 4 * sc);
    ctx.fillStyle = PAL.INK;
    ctx.font = "900 " + (16 * sc) + "px sans-serif";
    ctx.fillText(cs.idx < ch.lines.length - 1 ? "下一格分鏡 ▸" : "起飛出擊！🚀", nx.x + nx.w / 2, nx.y + nx.h / 2);
  }

  // ---- HANGAR (6 PILOTS + LEVEL UP + SKINS) ----
  function drawHangar(ctx, W, H, sc) {
    drawSkyBackdrop(ctx, W, H, performance.now() / 1000, 0, ["#3d5878", "#7ca6ca", "#edd7b4"]);
    drawTopCurrency(ctx, W, sc);
    const { x, w } = panelBounds(W, H, sc);

    const pid = ui.hangarPilot || Meta.selectedPilot;
    const pf = Meta.pilotDef(pid);
    const owned = Meta.pilots.has(pid);
    const lv = Meta.pilotLevel(pid);
    const cost = Meta.upgradeCost(pid);

    // Selected Pilot Showcase Card
    const topY = 60 * sc, topH = 178 * sc;
    inkPanel(ctx, x, topY, w, topH, PAL.PAPER, 16 * sc, 3 * sc, 4 * sc);
    ctx.save(); ctx.translate(x + 68 * sc, topY + 76 * sc);
    drawSkinAura(ctx, 42 * sc, Meta.equippedSkin, performance.now() / 1000);
    drawAircraft3D(ctx, "pilots", pf.index, 108 * sc, 108 * sc, { facingUp: true, bank: 0, scale: sc, time: performance.now() / 1000, skinTint: pid === Meta.selectedPilot ? Meta.skinDef().tint : null });
    ctx.restore();

    ctx.textAlign = "left"; ctx.textBaseline = "middle";
    ctx.font = "900 " + (18 * sc) + "px sans-serif"; ctx.fillStyle = tInk();
    ctx.fillText(pf.name + " (" + pf.tier + "-TIER)", x + 130 * sc, topY + 26 * sc);
    ctx.font = "800 " + (12 * sc) + "px sans-serif"; ctx.fillStyle = tAccent();
    ctx.fillText(pf.title + " · " + pf.gun, x + 130 * sc, topY + 48 * sc);
    ctx.fillStyle = tInk();
    ctx.fillText("特技：" + pf.stunt, x + 130 * sc, topY + 70 * sc);
    ctx.fillText("奧義：" + pf.ult, x + 130 * sc, topY + 90 * sc);
    ctx.fillStyle = tMuted();
    ctx.fillText(owned ? "當前等級 Lv." + lv + "/10" : "尚未招募 (" + pf.baseCost + " 積分)", x + 130 * sc, topY + 112 * sc);

    // Upgrade / Unlock / Select action button
    const act = { x: x + 130 * sc, y: topY + 128 * sc, w: w - 144 * sc, h: 38 * sc, pid };
    ui.pilotAction = act;
    const isSelected = Meta.selectedPilot === pid;
    const canAfford = owned ? (lv < 10 && Meta.points >= cost) : Meta.points >= pf.baseCost;
    const label = !owned ? "解鎖王牌 (" + pf.baseCost + " 積分)" : !isSelected ? "設為主力並升級 (" + cost + ")" : lv >= 10 ? "★ 已達最高等級 ★" : "強化升級 (" + cost + " 積分)";
    inkPanel(ctx, act.x, act.y, act.w, act.h, canAfford || !isSelected ? PAL.SUN : "#c9c4b8", 10 * sc, 2.5 * sc, 3 * sc);
    ctx.textAlign = "center"; ctx.font = "900 " + (12.5 * sc) + "px sans-serif"; ctx.fillStyle = PAL.INK;
    ctx.fillText(label, act.x + act.w / 2, act.y + act.h / 2);

    // 6-Pilot Selector Grid (3x2)
    const gY = topY + topH + 8 * sc;
    const cols = 3, gap = 8 * sc;
    const cw = (w - gap * 2) / cols, ch = 82 * sc;
    ui.pilotCards = [];
    PILOTS.forEach((p, i) => {
      const col = i % cols, row = Math.floor(i / cols);
      const cx = x + col * (cw + gap), cy = gY + row * (ch + gap);
      const rec = { x: cx, y: cy, w: cw, h: ch, id: p.id };
      ui.pilotCards.push(rec);
      const sel = pid === p.id, eq = Meta.selectedPilot === p.id, ow = Meta.pilots.has(p.id);
      inkPanel(ctx, cx, cy, cw, ch, sel ? PAL.SUN : ow ? PAL.PAPER : "#cfc7b6", 12 * sc, sel ? 3.2 * sc : 2.2 * sc, sel ? 3 * sc : 1 * sc);
      ctx.save(); ctx.translate(cx + cw / 2, cy + 29 * sc);
      drawCell(ctx, "pilots", p.index, 46 * sc, 46 * sc, "source-over", null);
      ctx.restore();
      ctx.textAlign = "center"; ctx.font = "900 " + (11 * sc) + "px sans-serif"; ctx.fillStyle = sel ? tDark() : tInk();
      ctx.fillText((eq ? "★" : "") + p.name, cx + cw / 2, cy + 59 * sc);
      ctx.font = "800 " + (9.5 * sc) + "px sans-serif"; ctx.fillStyle = sel ? PAL.RED : ow ? tAccent() : tMuted();
      ctx.fillText(ow ? "Lv." + Meta.pilotLevel(p.id) : p.baseCost + " 積分", cx + cw / 2, cy + 72 * sc);
    });

    // Owned Skins Bar (6 per page so extra owned skins stay reachable on portrait)
    const skY = gY + 2 * (ch + gap) + 6 * sc;
    const ownedSkins = SKINS.filter((s) => Meta.skins.has(s.id));
    const skinsPerPage = 6;
    const skinPages = Math.max(1, Math.ceil(ownedSkins.length / skinsPerPage));
    ui.skinPage = clamp(ui.skinPage || 0, 0, skinPages - 1);
    ui.skinPills = [];
    ui.skinPrev = null;
    ui.skinNext = null;
    const pageSkins = ownedSkins.slice(ui.skinPage * skinsPerPage, ui.skinPage * skinsPerPage + skinsPerPage);
    const skinCols = 3;
    const skinGap = 6 * sc;
    const pillW = (w - skinGap * (skinCols - 1)) / skinCols;
    ctx.textAlign = "left"; ctx.font = "900 " + (12 * sc) + "px sans-serif"; ctx.fillStyle = PAL.INK;
    inkLabel(ctx, "已擁有塗裝切換 (" + ownedSkins.length + "/" + SKINS.length + "):", x, skY + 8 * sc, PAL.PAPER, PAL.INK, 3 * sc, w * 0.62);
    if (skinPages > 1) {
      const pagerW = 40 * sc, pagerH = 28 * sc, pagerY = skY - 6 * sc;
      ui.skinPrev = { x: x + w - pagerW * 2 - 50 * sc, y: pagerY, w: pagerW, h: pagerH };
      ui.skinNext = { x: x + w - pagerW, y: pagerY, w: pagerW, h: pagerH };
      inkPanel(ctx, ui.skinPrev.x, ui.skinPrev.y, pagerW, pagerH, PAL.CARD, 7 * sc, 2 * sc, 1 * sc);
      inkPanel(ctx, ui.skinNext.x, ui.skinNext.y, pagerW, pagerH, PAL.CARD, 7 * sc, 2 * sc, 1 * sc);
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = "900 " + (13 * sc) + "px sans-serif"; ctx.fillStyle = PAL.INK;
      ctx.fillText("◂", ui.skinPrev.x + pagerW / 2, ui.skinPrev.y + pagerH / 2);
      ctx.fillText("▸", ui.skinNext.x + pagerW / 2, ui.skinNext.y + pagerH / 2);
      ctx.font = "800 " + (11 * sc) + "px sans-serif";
      ctx.fillText((ui.skinPage + 1) + "/" + skinPages, x + w - pagerW - 25 * sc, pagerY + pagerH / 2);
    }
    pageSkins.forEach((s, i) => {
      const col = i % skinCols, row = Math.floor(i / skinCols);
      const px = x + col * (pillW + skinGap), py = skY + 24 * sc + row * (36 * sc);
      const pr = { x: px, y: py, w: pillW, h: 32 * sc, id: s.id };
      ui.skinPills.push(pr);
      const actS = Meta.equippedSkin === s.id;
      inkPanel(ctx, pr.x, pr.y, pr.w, pr.h, actS ? PAL.SUN : PAL.CARD, 9 * sc, 2 * sc, 2 * sc);
      ctx.textAlign = "center"; ctx.font = "900 " + (11 * sc) + "px sans-serif"; ctx.fillStyle = PAL.INK;
      ctx.fillText(s.name, pr.x + pr.w / 2, pr.y + pr.h / 2, pr.w - 10 * sc);
    });

    drawBottomNav(ctx, W, H, sc, "hangar");
  }

  // ---- ANIMATED SHOP SHOWCASE HELPERS ----
  function drawHoloSheen(ctx, x, y, w, h, r, t, phase = 0) {
    const cycle = ((t + phase) % 2.8) / 2.8;
    if (cycle > 0.55) return;
    const p = cycle / 0.55;
    const sx = x - w * 0.45 + p * (w * 1.9);
    ctx.save();
    roundRectPath(ctx, x + 2, y + 2, w - 4, h - 4, Math.max(4, r - 2));
    ctx.clip();
    const grad = ctx.createLinearGradient(sx - 28, y, sx + 28, y + h * 0.35);
    grad.addColorStop(0, "rgba(255,255,255,0)");
    grad.addColorStop(0.5, "rgba(255,255,255,0.22)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(sx - 34, y);
    ctx.lineTo(sx + 18, y);
    ctx.lineTo(sx - 18, y + h);
    ctx.lineTo(sx - 70, y + h);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawMiniCoin(ctx, x, y, r, t) {
    const spin = Math.max(0.28, Math.abs(Math.cos(t * 5.2)));
    ctx.save(); ctx.translate(x, y); ctx.scale(spin, 1);
    ctx.fillStyle = "#ffe066"; ctx.strokeStyle = "#1a1008"; ctx.lineWidth = Math.max(1.2, r * 0.22);
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#d97706";
    ctx.beginPath(); ctx.arc(0, 0, r * 0.66, 0, TAU); ctx.fill();
    ctx.fillStyle = "#fff8d6";
    ctx.beginPath(); ctx.moveTo(0, -r * 0.42); ctx.lineTo(r * 0.28, 0); ctx.lineTo(0, r * 0.42); ctx.lineTo(-r * 0.28, 0); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function drawMiniStar(ctx, x, y, r, t) {
    const pulse = 0.88 + 0.2 * Math.sin(t * 7);
    ctx.save(); ctx.translate(x, y); ctx.rotate(t * 1.4); ctx.scale(pulse, pulse);
    ctx.fillStyle = "#7ef9ff"; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = Math.max(1, r * 0.14);
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      const rad = i % 2 === 0 ? r : r * 0.42;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad); else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  function drawAnimatedChest(ctx, cx, cy, s, t, cyber, accent) {
    const breath = 1 + 0.045 * Math.sin(t * 4.2);
    const bob = Math.sin(t * 3.1) * s * 0.06;
    ctx.save();
    ctx.translate(cx, cy + bob);

    // Rising light rays from chest seam
    const beamGrad = ctx.createRadialGradient(0, -s * 0.15, s * 0.05, 0, -s * 0.35, s * 1.15);
    beamGrad.addColorStop(0, cyber ? "rgba(0, 245, 255, 0.55)" : "rgba(255, 224, 102, 0.55)");
    beamGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = beamGrad;
    ctx.beginPath(); ctx.arc(0, -s * 0.25, s * 1.15, 0, TAU); ctx.fill();

    // Floating sparks escaping above the lid
    for (let i = 0; i < 5; i++) {
      const p = (t * 0.65 + i * 0.21) % 1;
      const px = Math.sin(i * 2.4 + t * 2) * s * 0.55;
      const py = -s * 0.15 - p * s * 0.92;
      ctx.globalAlpha = (1 - p) * 0.95;
      ctx.fillStyle = i % 2 === 0 ? "#ffe066" : (cyber ? "#00f5ff" : "#ff89c4");
      ctx.beginPath(); ctx.arc(px, py, s * (0.06 + (1 - p) * 0.05), 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.scale(2 - breath, breath);
    // Chest base body
    const bw = s * 1.24, bh = s * 0.72;
    const baseGrad = ctx.createLinearGradient(-bw / 2, 0, bw / 2, bh);
    if (cyber) {
      baseGrad.addColorStop(0, "#1e293b");
      baseGrad.addColorStop(0.5, "#0f172a");
      baseGrad.addColorStop(1, "#1e1b4b");
    } else {
      baseGrad.addColorStop(0, "#92400e");
      baseGrad.addColorStop(0.5, "#78350f");
      baseGrad.addColorStop(1, "#451a03");
    }
    ctx.fillStyle = baseGrad;
    ctx.strokeStyle = cyber ? "#00f5ff" : "#1b110c";
    ctx.lineWidth = Math.max(2, s * 0.065);
    roundRectPath(ctx, -bw / 2, -s * 0.08, bw, bh, s * 0.12);
    ctx.fill(); ctx.stroke();

    // Glowing lid seam gap
    ctx.fillStyle = accent;
    ctx.fillRect(-bw * 0.46, -s * 0.14, bw * 0.92, s * 0.1);

    // Arched lid lifted slightly when breathing
    const lidLift = Math.max(0, Math.sin(t * 4.2)) * s * 0.08;
    ctx.save();
    ctx.translate(0, -lidLift);
    const lidGrad = ctx.createLinearGradient(0, -s * 0.6, 0, -s * 0.1);
    lidGrad.addColorStop(0, cyber ? "#334155" : "#b45309");
    lidGrad.addColorStop(1, cyber ? "#0f172a" : "#78350f");
    ctx.fillStyle = lidGrad;
    ctx.beginPath();
    ctx.moveTo(-bw * 0.52, -s * 0.12);
    ctx.lineTo(-bw * 0.44, -s * 0.52);
    ctx.quadraticCurveTo(0, -s * 0.68, bw * 0.44, -s * 0.52);
    ctx.lineTo(bw * 0.52, -s * 0.12);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();

    // Vertical metallic trim straps
    ctx.fillStyle = accent;
    ctx.fillRect(-bw * 0.34, -s * 0.08, bw * 0.1, bh);
    ctx.fillRect(bw * 0.24, -s * 0.08, bw * 0.1, bh);

    // Central glowing clasp lock
    ctx.fillStyle = "#ffe066";
    ctx.strokeStyle = "#180e08";
    ctx.lineWidth = Math.max(1.5, s * 0.05);
    roundRectPath(ctx, -s * 0.16, -s * 0.18, s * 0.32, s * 0.34, s * 0.07);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = cyber ? "#00f5ff" : "#ef4444";
    ctx.beginPath(); ctx.arc(0, -s * 0.01, s * 0.08, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function drawBundleShowcaseArt(ctx, b, cx, cy, boxW, boxH, t, sc, cyber) {
    const sk = b.skinId ? SKINS.find((s) => s.id === b.skinId) : null;
    const isPaid = b.kind === "paid";
    const isStars = b.kind === "stars";
    const accent = isPaid ? "#ff4da6" : isStars ? "#7ef9ff" : "#ffe066";
    const rad = Math.min(boxW, boxH) * 0.48;

    ctx.save();
    roundRectPath(ctx, cx - boxW / 2, cy - boxH / 2, boxW, boxH, 10 * sc);
    ctx.clip();

    // Stage background gradient
    const bg = ctx.createRadialGradient(cx, cy, rad * 0.1, cx, cy, Math.max(boxW, boxH) * 0.72);
    if (cyber) {
      bg.addColorStop(0, isPaid ? "rgba(255, 42, 133, 0.36)" : isStars ? "rgba(0, 245, 255, 0.28)" : "rgba(255, 224, 102, 0.28)");
      bg.addColorStop(1, "rgba(8, 14, 34, 0.94)");
    } else {
      bg.addColorStop(0, isPaid ? "rgba(255, 160, 200, 0.42)" : "rgba(255, 224, 128, 0.42)");
      bg.addColorStop(1, "#33221a");
    }
    ctx.fillStyle = bg;
    ctx.fillRect(cx - boxW / 2, cy - boxH / 2, boxW, boxH);

    // Rotating spotlight rays
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * (isPaid ? 0.55 : 0.3));
    ctx.fillStyle = isPaid ? "rgba(255, 224, 102, 0.11)" : "rgba(0, 245, 255, 0.09)";
    const beamN = isPaid ? 10 : 8;
    for (let i = 0; i < beamN; i++) {
      if (i % 2 === 0) {
        ctx.beginPath(); ctx.moveTo(0, 0);
        ctx.arc(0, 0, Math.max(boxW, boxH), (i / beamN) * TAU, ((i + 1) / beamN) * TAU);
        ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();

    // Rising ambient energy motes
    for (let i = 0; i < 6; i++) {
      const mp = (t * 0.4 + i * 0.19) % 1;
      const mx = cx + Math.sin(i * 1.9 + t * 1.6) * boxW * 0.36;
      const my = cy + boxH * 0.48 - mp * boxH * 0.96;
      ctx.globalAlpha = (1 - Math.abs(mp - 0.5) * 1.8) * 0.7;
      ctx.fillStyle = i % 2 === 0 ? accent : "#ffffff";
      ctx.beginPath(); ctx.arc(mx, my, 2.2 * sc, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (sk) {
      // Orbiting coins & stars around the featured aircraft
      const pf = Meta.pilotDef();
      const hoverY = Math.sin(t * 2.8) * 4 * sc;
      const bank = Math.sin(t * 1.9) * 0.14;
      ctx.save();
      ctx.translate(cx, cy + hoverY);
      drawSkinAura(ctx, Math.min(boxW, boxH) * 0.34, sk.id, t);
      const planeSz = Math.min(boxW, boxH) * 0.86;
      drawAircraft3D(ctx, "pilots", pf.index, planeSz, planeSz, {
        facingUp: true, bank, scale: sc * 0.95, time: t, skinTint: sk.tint,
      });
      ctx.restore();

      const rx = boxW * 0.34, ry = boxH * 0.28;
      if (b.pts > 0) {
        drawMiniCoin(ctx, cx + Math.cos(t * 2.1) * rx, cy + Math.sin(t * 2.1) * ry, 7.5 * sc, t);
        drawMiniCoin(ctx, cx + Math.cos(t * 2.1 + Math.PI) * rx, cy + Math.sin(t * 2.1 + Math.PI) * ry, 6.2 * sc, t + 1.2);
      }
      if (b.stars > 0) {
        drawMiniStar(ctx, cx + Math.cos(t * 2.1 + 1.55) * rx, cy + Math.sin(t * 2.1 + 1.55) * ry, 7.2 * sc, t);
      }
    } else {
      // Animated sci-fi / clockwork supply chest with orbiting loot
      drawAnimatedChest(ctx, cx, cy + 4 * sc, Math.min(boxW, boxH) * 0.42, t, cyber, accent);
      const rx = boxW * 0.33, ry = boxH * 0.26;
      if (b.pts > 0) drawMiniCoin(ctx, cx + Math.cos(t * 2.3) * rx, cy - 6 * sc + Math.sin(t * 2.3) * ry, 7 * sc, t);
      if (b.stars > 0) drawMiniStar(ctx, cx + Math.cos(t * 2.3 + Math.PI) * rx, cy - 6 * sc + Math.sin(t * 2.3 + Math.PI) * ry, 6.8 * sc, t);
    }

    ctx.restore();
    // Crisp stage border
    ctx.save();
    ctx.strokeStyle = cyber ? accent : PAL.INK;
    ctx.lineWidth = 1.8 * sc;
    roundRectPath(ctx, cx - boxW / 2, cy - boxH / 2, boxW, boxH, 10 * sc);
    ctx.stroke();
    ctx.restore();
  }

  // ---- SHOP (ANIMATED VISUAL SHOWCASE: SKINS GRID + HERO BUNDLE BANNERS) ----
  function drawShop(ctx, W, H, sc) {
    const t = performance.now() / 1000;
    const cyber = isCyber();
    drawSkyBackdrop(ctx, W, H, t, 0, ["#4a3e6b", "#927ab8", "#f3d7ba"]);
    drawTopCurrency(ctx, W, sc);
    const { x, w } = panelBounds(W, H, sc);

    const tabs = ["💰 積分塗裝", "💎 豪華直購", "🎁 超值禮包"];
    const ty = 60 * sc, th = 38 * sc;
    ui.shopTabs = [];
    const tw = (w - 16 * sc) / 3;
    tabs.forEach((lbl, i) => {
      const r = { x: x + i * (tw + 8 * sc), y: ty, w: tw, h: th, idx: i };
      ui.shopTabs.push(r);
      inkPanel(ctx, r.x, r.y, r.w, r.h, ui.shopTab === i ? PAL.SUN : PAL.CARD, 10 * sc, 2.5 * sc, 2 * sc);
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = "900 " + (12 * sc) + "px sans-serif"; ctx.fillStyle = ui.shopTab === i ? tDark() : tInk();
      ctx.fillText(lbl, r.x + r.w / 2, r.y + r.h / 2);
    });

    const contentY = ty + th + 10 * sc;
    const navTop = H - 72 * sc;
    ui.shopItems = [];
    ui.shopPrev = null;
    ui.shopNext = null;

    if (ui.shopTab === 0 || ui.shopTab === 1) {
      // 2x2 Visual Aircraft Showcase Grid
      const all = (ui.shopTab === 0
        ? SKINS.filter((s) => s.tier === "free" || s.tier === "points")
        : SKINS.filter((s) => s.tier === "premium")
      ).map((s) => ({ type: "skin", s }));

      const perPage = 4;
      const totalPages = Math.max(1, Math.ceil(all.length / perPage));
      ui.shopPage = clamp(ui.shopPage, 0, totalPages - 1);
      const pageItems = all.slice(ui.shopPage * perPage, ui.shopPage * perPage + perPage);

      const pagerH = totalPages > 1 ? 38 * sc : 0;
      const gridH = navTop - contentY - pagerH - 8 * sc;
      const gap = 10 * sc;
      const cardW = (w - gap) / 2;
      const cardH = Math.max(168 * sc, (gridH - gap) / 2);
      const pf = Meta.pilotDef();

      pageItems.forEach((it, idx) => {
        const s = it.s;
        const owned = Meta.skins.has(s.id), eq = Meta.equippedSkin === s.id;
        const col = idx % 2, row = Math.floor(idx / 2);
        const rx = x + col * (cardW + gap);
        const ry = contentY + row * (cardH + gap);
        const r = { x: rx, y: ry, w: cardW, h: cardH, item: it };
        ui.shopItems.push(r);

        const isPrem = s.tier === "premium";
        inkPanel(ctx, rx, ry, cardW, cardH, isPrem ? (cyber ? "#261438" : "#fff1e6") : PAL.PAPER, 14 * sc, 2.8 * sc, 3.5 * sc);

        // Animated Aircraft Showcase Stage
        const stagePad = 8 * sc;
        const stageW = cardW - stagePad * 2;
        const stageH = Math.max(82 * sc, cardH * 0.56);
        const scx = rx + cardW / 2, scy = ry + stagePad + stageH / 2;

        ctx.save();
        roundRectPath(ctx, rx + stagePad, ry + stagePad, stageW, stageH, 10 * sc);
        ctx.clip();
        const stGrad = ctx.createRadialGradient(scx, scy, 6 * sc, scx, scy, stageW * 0.65);
        if (cyber) {
          stGrad.addColorStop(0, isPrem ? "rgba(255, 42, 133, 0.34)" : "rgba(0, 245, 255, 0.24)");
          stGrad.addColorStop(1, "#0a1026");
        } else {
          stGrad.addColorStop(0, isPrem ? "rgba(255, 211, 77, 0.42)" : "rgba(127, 228, 255, 0.28)");
          stGrad.addColorStop(1, "#2f241c");
        }
        ctx.fillStyle = stGrad;
        ctx.fillRect(rx + stagePad, ry + stagePad, stageW, stageH);

        // Subtle rotating halo ring behind plane
        ctx.save();
        ctx.translate(scx, scy);
        ctx.rotate(t * 0.6 + idx);
        ctx.strokeStyle = s.tint || "#ffe066";
        ctx.globalAlpha = 0.42;
        ctx.lineWidth = 2 * sc;
        ctx.setLineDash([8 * sc, 6 * sc]);
        ctx.beginPath(); ctx.arc(0, 0, Math.min(stageW, stageH) * 0.38, 0, TAU); ctx.stroke();
        ctx.restore();

        // Live hovering 3D aircraft preview with exact skin tint & aura
        const hoverY = Math.sin(t * 2.6 + idx * 1.1) * 3.5 * sc;
        const bank = Math.sin(t * 1.8 + idx) * 0.14;
        ctx.save();
        ctx.translate(scx, scy + hoverY);
        drawSkinAura(ctx, Math.min(stageW, stageH) * 0.34, s.id, t);
        const pSz = Math.min(stageW, stageH) * 0.86;
        drawAircraft3D(ctx, "pilots", pf.index, pSz, pSz, {
          facingUp: true, bank, scale: sc * 0.9, time: t, skinTint: s.tint,
        });
        ctx.restore();
        ctx.restore();

        // Stage outline
        ctx.save();
        ctx.strokeStyle = cyber ? (isPrem ? "#ff4da6" : "#00f5ff") : PAL.INK;
        ctx.lineWidth = 1.6 * sc;
        roundRectPath(ctx, rx + stagePad, ry + stagePad, stageW, stageH, 10 * sc);
        ctx.stroke();
        ctx.restore();

        // Holo sheen for premium cards
        if (isPrem) drawHoloSheen(ctx, rx, ry, cardW, cardH, 14 * sc, t, idx * 0.7);

        // Corner status badges
        if (isPrem) {
          inkPanel(ctx, rx + 10 * sc, ry + 10 * sc, 54 * sc, 20 * sc, "#ff2a85", 6 * sc, 1.5 * sc, 1 * sc);
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.font = "900 " + (9.5 * sc) + "px sans-serif"; ctx.fillStyle = "#ffffff";
          ctx.fillText("💎 SSR", rx + 37 * sc, ry + 20 * sc);
        }
        if (eq) {
          inkPanel(ctx, rx + cardW - 64 * sc, ry + 10 * sc, 54 * sc, 20 * sc, "#00f5ff", 6 * sc, 1.5 * sc, 1 * sc);
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.font = "900 " + (9.5 * sc) + "px sans-serif"; ctx.fillStyle = "#0a1026";
          ctx.fillText("✓ 裝備中", rx + cardW - 37 * sc, ry + 20 * sc);
        }

        // Skin Name & Description
        const textTop = ry + stagePad + stageH + 14 * sc;
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.font = "900 " + (13 * sc) + "px sans-serif";
        ctx.fillStyle = isPrem ? (cyber ? "#ffe066" : PAL.RED) : tInk();
        ctx.fillText(s.name, scx, textTop, cardW - 14 * sc);

        ctx.font = "800 " + (9.8 * sc) + "px sans-serif";
        ctx.fillStyle = tMuted();
        ctx.fillText(s.desc, scx, textTop + 17 * sc, cardW - 14 * sc);

        // Full-width bottom CTA button
        const btnH = 29 * sc, btnY = ry + cardH - btnH - 8 * sc;
        const btnCol = eq ? "#7fe4ff" : owned ? PAL.CARD : isPrem ? PAL.PINK : PAL.SUN;
        const btnTxt = eq ? "已裝備" : owned ? "裝備" : isPrem ? ("NT$ " + s.priceNT) : (s.cost + " 積分");
        inkPanel(ctx, rx + 8 * sc, btnY, cardW - 16 * sc, btnH, btnCol, 8 * sc, 2 * sc, 2 * sc);
        ctx.font = "900 " + (11 * sc) + "px sans-serif";
        ctx.fillStyle = owned && !eq ? tInk() : tDark();
        ctx.fillText(btnTxt, scx, btnY + btnH / 2);
      });

      if (totalPages > 1) {
        const py = navTop - 36 * sc;
        ui.shopPrev = { x, y: py, w: 96 * sc, h: 30 * sc };
        ui.shopNext = { x: x + w - 96 * sc, y: py, w: 96 * sc, h: 30 * sc };
        inkPanel(ctx, ui.shopPrev.x, py, 96 * sc, 30 * sc, ui.shopPage > 0 ? PAL.PAPER : "#6c6f78", 8 * sc, 2 * sc, 2 * sc);
        inkPanel(ctx, ui.shopNext.x, py, 96 * sc, 30 * sc, ui.shopPage < totalPages - 1 ? PAL.PAPER : "#6c6f78", 8 * sc, 2 * sc, 2 * sc);
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.font = "900 " + (11.5 * sc) + "px sans-serif";
        ctx.fillStyle = ui.shopPage > 0 ? tInk() : "#222";
        ctx.fillText("◂ 上一頁", ui.shopPrev.x + 48 * sc, py + 15 * sc);
        ctx.fillStyle = ui.shopPage < totalPages - 1 ? tInk() : "#222";
        ctx.fillText("下一頁 ▸", ui.shopNext.x + 48 * sc, py + 15 * sc);
        inkLabel(ctx, "第 " + (ui.shopPage + 1) + " / " + totalPages + " 頁", W / 2, py + 15 * sc, PAL.PAPER, PAL.INK, 3 * sc);
      }
    } else {
      // Tab 2: Animated Bundles Showcase (1 Hero Banner + 2 Side-by-Side Animated Cards per page)
      const BUNDLE_ORDER = ["legend_box", "starter_gift", "royal_pack", "ace_pack", "daily_gift", "stars_vip"];
      const ordered = [...BUNDLES].sort((a, b) => {
        const ia = BUNDLE_ORDER.indexOf(a.id), ib = BUNDLE_ORDER.indexOf(b.id);
        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      }).map((b) => ({ type: "bundle", b }));

      const perPage = 3;
      const totalPages = Math.max(1, Math.ceil(ordered.length / perPage));
      ui.shopPage = clamp(ui.shopPage, 0, totalPages - 1);
      const pageItems = ordered.slice(ui.shopPage * perPage, ui.shopPage * perPage + perPage);
      const today = new Date().toISOString().slice(0, 10);

      const pagerH = totalPages > 1 ? 38 * sc : 0;
      const availH = navTop - contentY - pagerH - 8 * sc;
      const gap = 10 * sc;
      const heroH = Math.max(150 * sc, availH * 0.45);
      const subH = Math.max(168 * sc, availH - heroH - gap);

      // Featured Hero Bundle Banner
      if (pageItems[0]) {
        const it = pageItems[0], b = it.b;
        const claimed = b.kind === "daily" ? Meta.dailyClaimDate === today : (b.kind !== "paid" && Meta.bundlesClaimed.has(b.id));
        const r = { x, y: contentY, w, h: heroH, item: it };
        ui.shopItems.push(r);

        inkPanel(ctx, r.x, r.y, r.w, r.h, cyber ? "#231238" : "#3a221d", 16 * sc, 3.2 * sc, 4 * sc);
        const artW = r.w * 0.46, artH = r.h - 20 * sc;
        drawBundleShowcaseArt(ctx, b, r.x + 10 * sc + artW / 2, r.y + r.h / 2, artW, artH, t, sc, cyber);
        drawHoloSheen(ctx, r.x, r.y, r.w, r.h, 16 * sc, t, 0.2);

        const rxInfo = r.x + artW + 22 * sc;
        const infoW = r.w - artW - 34 * sc;
        // Ribbon Tag
        const tagTxt = b.id === "legend_box" ? "🔥 傳說旗艦 500%" : b.kind === "paid" ? "💎 超值組合包" : "🎁 限時補給";
        inkPanel(ctx, rxInfo, r.y + 14 * sc, Math.min(126 * sc, infoW), 22 * sc, "#ff2a85", 6 * sc, 1.5 * sc, 1 * sc);
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.font = "900 " + (10 * sc) + "px sans-serif"; ctx.fillStyle = "#ffffff";
        ctx.fillText(tagTxt, rxInfo + Math.min(126 * sc, infoW) / 2, r.y + 25 * sc);

        ctx.textAlign = "left";
        ctx.font = "900 " + (17 * sc) + "px sans-serif"; ctx.fillStyle = PAL.SUN;
        ctx.fillText(b.name, rxInfo, r.y + 58 * sc, infoW);

        // Reward chips
        const chips = [];
        if (b.skinId) chips.push("✈️ 限定塗裝");
        if (b.pts > 0) chips.push("💰 +" + b.pts);
        if (b.stars > 0) chips.push("⭐ +" + b.stars);
        ctx.font = "800 " + (11 * sc) + "px sans-serif"; ctx.fillStyle = "#eafcff";
        ctx.fillText(chips.join("  "), rxInfo, r.y + 84 * sc, infoW);
        ctx.font = "800 " + (10 * sc) + "px sans-serif"; ctx.fillStyle = "#cbd5e1";
        ctx.fillText(b.desc, rxInfo, r.y + 104 * sc, infoW);

        const btnH = 34 * sc, btnY = r.y + r.h - btnH - 12 * sc;
        const btnTxt = claimed ? "已領取" : b.kind === "free" || b.kind === "daily" ? "免費領取" : b.kind === "stars" ? ("⭐ " + b.costStars) : ("NT$ " + b.priceNT);
        inkPanel(ctx, rxInfo, btnY, infoW, btnH, claimed ? "#7a7c82" : b.kind === "paid" ? PAL.PINK : PAL.SUN, 10 * sc, 2.2 * sc, 2 * sc);
        ctx.textAlign = "center"; ctx.font = "900 " + (13 * sc) + "px sans-serif"; ctx.fillStyle = tDark();
        ctx.fillText(btnTxt, rxInfo + infoW / 2, btnY + btnH / 2);
      }

      // Lower 2 Side-by-Side Animated Bundle Cards
      const subY = contentY + heroH + gap;
      const cardW = (w - gap) / 2;
      pageItems.slice(1).forEach((it, idx) => {
        const b = it.b;
        const claimed = b.kind === "daily" ? Meta.dailyClaimDate === today : (b.kind !== "paid" && Meta.bundlesClaimed.has(b.id));
        const rx = x + idx * (cardW + gap);
        const r = { x: rx, y: subY, w: cardW, h: subH, item: it };
        ui.shopItems.push(r);

        const isPaid = b.kind === "paid";
        const isFree = b.kind === "free" || b.kind === "daily";
        inkPanel(ctx, rx, subY, cardW, subH, isPaid ? (cyber ? "#261438" : "#fff1e6") : PAL.PAPER, 14 * sc, 2.8 * sc, 3.5 * sc);

        const artW = cardW - 16 * sc;
        const artH = Math.max(82 * sc, subH * 0.54);
        drawBundleShowcaseArt(ctx, b, rx + cardW / 2, subY + 8 * sc + artH / 2, artW, artH, t + idx * 0.8, sc, cyber);
        if (isPaid) drawHoloSheen(ctx, rx, subY, cardW, subH, 14 * sc, t, 1.1 + idx * 0.6);

        if (isFree && !claimed) {
          inkPanel(ctx, rx + 10 * sc, subY + 10 * sc, 54 * sc, 20 * sc, "#10b981", 6 * sc, 1.5 * sc, 1 * sc);
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.font = "900 " + (9.5 * sc) + "px sans-serif"; ctx.fillStyle = "#ffffff";
          ctx.fillText("FREE 免費", rx + 37 * sc, subY + 20 * sc);
        }

        const scx = rx + cardW / 2;
        const textTop = subY + 8 * sc + artH + 15 * sc;
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.font = "900 " + (12.8 * sc) + "px sans-serif"; ctx.fillStyle = isPaid ? (cyber ? "#ffe066" : PAL.RED) : tInk();
        ctx.fillText(b.name, scx, textTop, cardW - 14 * sc);

        const subSummary = [b.skinId ? "限定機身" : "補給箱", b.pts > 0 ? "+" + b.pts + "積" : "", b.stars > 0 ? "+" + b.stars + "星" : ""].filter(Boolean).join(" · ");
        ctx.font = "800 " + (10 * sc) + "px sans-serif"; ctx.fillStyle = tMuted();
        ctx.fillText(subSummary, scx, textTop + 17 * sc, cardW - 14 * sc);

        const btnH = 30 * sc, btnY = subY + subH - btnH - 8 * sc;
        const btnTxt = claimed ? "已領取" : isFree ? "免費領取" : b.kind === "stars" ? ("⭐ " + b.costStars) : ("NT$ " + b.priceNT);
        inkPanel(ctx, rx + 8 * sc, btnY, cardW - 16 * sc, btnH, claimed ? "#7a7c82" : isPaid ? PAL.PINK : PAL.SUN, 8 * sc, 2 * sc, 2 * sc);
        ctx.font = "900 " + (11.5 * sc) + "px sans-serif"; ctx.fillStyle = tDark();
        ctx.fillText(btnTxt, scx, btnY + btnH / 2);
      });

      if (totalPages > 1) {
        const py = navTop - 36 * sc;
        ui.shopPrev = { x, y: py, w: 96 * sc, h: 30 * sc };
        ui.shopNext = { x: x + w - 96 * sc, y: py, w: 96 * sc, h: 30 * sc };
        inkPanel(ctx, ui.shopPrev.x, py, 96 * sc, 30 * sc, ui.shopPage > 0 ? PAL.PAPER : "#6c6f78", 8 * sc, 2 * sc, 2 * sc);
        inkPanel(ctx, ui.shopNext.x, py, 96 * sc, 30 * sc, ui.shopPage < totalPages - 1 ? PAL.PAPER : "#6c6f78", 8 * sc, 2 * sc, 2 * sc);
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.font = "900 " + (11.5 * sc) + "px sans-serif";
        ctx.fillStyle = ui.shopPage > 0 ? tInk() : "#222";
        ctx.fillText("◂ 上一頁", ui.shopPrev.x + 48 * sc, py + 15 * sc);
        ctx.fillStyle = ui.shopPage < totalPages - 1 ? tInk() : "#222";
        ctx.fillText("下一頁 ▸", ui.shopNext.x + 48 * sc, py + 15 * sc);
        inkLabel(ctx, "第 " + (ui.shopPage + 1) + " / " + totalPages + " 頁", W / 2, py + 15 * sc, PAL.PAPER, PAL.INK, 3 * sc);
      }
    }

    // Simulated NT$ In-App Purchase Confirmation Modal (with Live Animated Preview!)
    if (ui.payModal) {
      ctx.fillStyle = "rgba(18, 12, 8, 0.74)"; ctx.fillRect(0, 0, W, H);
      const mx = x + 14 * sc, mw = w - 28 * sc, mh = 282 * sc, my = H / 2 - mh / 2;
      inkPanel(ctx, mx, my, mw, mh, PAL.PAPER, 18 * sc, 4 * sc, 6 * sc);
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = "900 " + (17 * sc) + "px sans-serif"; ctx.fillStyle = tInk();
      ctx.fillText("💎 模擬商店直購確認", mx + mw / 2, my + 28 * sc);

      const mItem = ui.payModal.item;
      const pvW = mw - 48 * sc, pvH = 98 * sc;
      if (mItem && mItem.type === "bundle") {
        drawBundleShowcaseArt(ctx, mItem.b, mx + mw / 2, my + 98 * sc, pvW, pvH, t, sc, cyber);
      } else if (mItem && mItem.type === "skin") {
        const pf = Meta.pilotDef();
        ctx.save();
        roundRectPath(ctx, mx + 24 * sc, my + 49 * sc, pvW, pvH, 10 * sc);
        ctx.fillStyle = cyber ? "#0a1026" : "#2f241c"; ctx.fill();
        ctx.strokeStyle = cyber ? "#ff4da6" : PAL.INK; ctx.lineWidth = 2 * sc; ctx.stroke();
        ctx.translate(mx + mw / 2, my + 98 * sc + Math.sin(t * 2.8) * 3 * sc);
        drawSkinAura(ctx, 36 * sc, mItem.s.id, t);
        drawAircraft3D(ctx, "pilots", pf.index, 78 * sc, 78 * sc, { facingUp: true, bank: Math.sin(t * 1.9) * 0.14, scale: sc, time: t, skinTint: mItem.s.tint });
        ctx.restore();
      }

      ctx.font = "900 " + (15 * sc) + "px sans-serif"; ctx.fillStyle = tInk();
      ctx.fillText(ui.payModal.title, mx + mw / 2, my + 168 * sc, mw - 24 * sc);
      ctx.font = "800 " + (12 * sc) + "px sans-serif"; ctx.fillStyle = tAccent();
      ctx.fillText("售價：NT$ " + ui.payModal.priceNT + " (本地模擬 · 不會實際扣款)", mx + mw / 2, my + 194 * sc, mw - 24 * sc);
      const can = { x: mx + 18 * sc, y: my + 220 * sc, w: (mw - 48 * sc) / 2, h: 44 * sc };
      const ok = { x: mx + mw / 2 + 6 * sc, y: my + 220 * sc, w: (mw - 48 * sc) / 2, h: 44 * sc };
      ui.modalCancel = can; ui.modalConfirm = ok;
      inkPanel(ctx, can.x, can.y, can.w, can.h, PAL.CARD, 10 * sc, 2.5 * sc, 2 * sc);
      ctx.fillStyle = tInk(); ctx.font = "900 " + (14 * sc) + "px sans-serif";
      ctx.fillText("取消", can.x + can.w / 2, can.y + can.h / 2);
      inkPanel(ctx, ok.x, ok.y, ok.w, ok.h, PAL.SUN, 10 * sc, 2.5 * sc, 3 * sc);
      ctx.fillStyle = tDark();
      ctx.fillText("確認購買", ok.x + ok.w / 2, ok.y + ok.h / 2);
    }

    drawBottomNav(ctx, W, H, sc, "shop");
  }

  // ---- ACHIEVEMENTS WALL (108 ACHIEVEMENTS WITH 7 FILTER TABS & PAGINATION) ----
  function drawAch(ctx, W, H, sc) {
    drawSkyBackdrop(ctx, W, H, performance.now() / 1000, 0, ["#3d5878", "#6e9bc4", "#e8d6b8"]);
    drawTopCurrency(ctx, W, sc);
    const { x, w } = panelBounds(W, H, sc);

    inkPanel(ctx, x, 60 * sc, w, 40 * sc, PAL.PAPER, 12 * sc, 2.8 * sc, 3 * sc);
    ctx.textAlign = "left"; ctx.textBaseline = "middle";
    ctx.font = "900 " + (15 * sc) + "px sans-serif"; ctx.fillStyle = tInk();
    ctx.fillText("🏆 榮耀成就牆 (" + Meta.unlockedAch.size + "/" + ACHIEVEMENTS.length + ")", x + 14 * sc, 80 * sc);

    // Category filter bar
    ui.achCats = [];
    const cw = (w - 6 * (ACH_CATS.length - 1) * sc) / ACH_CATS.length;
    ACH_CATS.forEach((c, i) => {
      const r = { x: x + i * (cw + 6 * sc), y: 108 * sc, w: cw, h: 30 * sc, cat: c };
      ui.achCats.push(r);
      inkPanel(ctx, r.x, r.y, r.w, r.h, ui.achCat === c ? PAL.SUN : PAL.CARD, 8 * sc, 2 * sc, 2 * sc);
      ctx.textAlign = "center"; ctx.font = "900 " + (10 * sc) + "px sans-serif"; ctx.fillStyle = ui.achCat === c ? tDark() : tInk();
      ctx.fillText(c, r.x + r.w / 2, r.y + r.h / 2);
    });

    const filtered = ui.achCat === "全部" ? ACHIEVEMENTS : ACHIEVEMENTS.filter((a) => a.cat === ui.achCat);
    const perPage = 8;
    const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
    ui.achPage = clamp(ui.achPage, 0, totalPages - 1);
    const slice = filtered.slice(ui.achPage * perPage, (ui.achPage + 1) * perPage);

    const listY = 146 * sc;
    const cardH = Math.min(54 * sc, (H - listY - 122 * sc) / perPage - 5 * sc);
    slice.forEach((a, i) => {
      const ay = listY + i * (cardH + 5 * sc);
      const ok = Meta.unlockedAch.has(a.id);
      inkPanel(ctx, x, ay, w, cardH, ok ? PAL.PAPER : "#cfc7b6", 10 * sc, 2.2 * sc, ok ? 2 * sc : 0);
      ctx.textAlign = "left"; ctx.textBaseline = "middle";
      ctx.font = "900 " + (12.5 * sc) + "px sans-serif"; ctx.fillStyle = ok ? tInk() : tMuted();
      ctx.fillText((ok ? "✅ " : "🔒 ") + a.title, x + 12 * sc, ay + cardH * 0.35);
      ctx.font = "800 " + (10 * sc) + "px sans-serif";
      ctx.fillText(a.desc, x + 12 * sc, ay + cardH * 0.72);
      ctx.textAlign = "right"; ctx.fillStyle = ok ? tAccent() : tMuted();
      ctx.fillText("+" + a.pts + " 積分", x + w - 12 * sc, ay + cardH / 2);
    });

    const py = H - 114 * sc;
    ui.achPrev = { x, y: py, w: 96 * sc, h: 34 * sc };
    ui.achNext = { x: x + w - 96 * sc, y: py, w: 96 * sc, h: 34 * sc };
    inkPanel(ctx, ui.achPrev.x, py, 96 * sc, 34 * sc, PAL.CARD, 9 * sc, 2.2 * sc, 2 * sc);
    inkPanel(ctx, ui.achNext.x, py, 96 * sc, 34 * sc, PAL.CARD, 9 * sc, 2.2 * sc, 2 * sc);
    ctx.textAlign = "center"; ctx.font = "900 " + (12 * sc) + "px sans-serif"; ctx.fillStyle = tInk();
    ctx.fillText("◂ 上一頁", ui.achPrev.x + 48 * sc, py + 17 * sc);
    ctx.fillText("下一頁 ▸", ui.achNext.x + 48 * sc, py + 17 * sc);
    inkLabel(ctx, "第 " + (ui.achPage + 1) + " / " + totalPages + " 頁", W / 2, py + 17 * sc, PAL.PAPER, PAL.INK, 3 * sc);

    drawBottomNav(ctx, W, H, sc, "achievements");
  }

  // ---- COMBAT HUD ----
  function drawHUD(ctx, W, H, sc) {
    const G = C.G, p = C.player;
    if (!p) return;
    layoutButtons(W, H, sc);

    // Top-left Stopwatch, Score & Combo
    const mm = String(Math.floor(G.time / 60)).padStart(2, "0");
    const ss = String(Math.floor(G.time % 60)).padStart(2, "0");
    ctx.save(); ctx.textAlign = "left"; ctx.textBaseline = "middle";
    ctx.font = "900 " + (14 * sc) + "px sans-serif";
    inkLabel(ctx, "⏱ " + mm + ":" + ss + "   " + Math.round(uiAnim.dispScore), 14 * sc, 22 * sc, uiAnim.scorePop > 0 ? PAL.SUN : PAL.PAPER, PAL.INK, 3.5 * sc);
    if (G.bulletTimeT > 0) {
      ctx.save();
      ctx.strokeStyle = "rgba(127, 228, 255, " + clamp(G.bulletTimeT * 1.4, 0, 0.48) + ")";
      ctx.lineWidth = 14 * sc;
      ctx.strokeRect(0, 0, W, H);
      ctx.restore();
    }
    ctx.font = "800 " + (11 * sc) + "px sans-serif";
    inkLabel(ctx, "❤️".repeat(Math.max(0, p.lives)) + "  🌸" + G.pinks + (G.graze > 0 ? "  ⚡" + G.graze : "") + (G.combo > 1 ? "  🔥" + G.combo + "連擊" : ""), 14 * sc, 42 * sc, PAL.SUN, PAL.INK, 3 * sc);

    // Active Super Techs & Plug-Ins mini tray
    const eqIcons = [];
    for (const [k, v] of Object.entries(p.tech)) if (v > 0) eqIcons.push((p.evos[k] ? "★" : "") + TECHS[k].icon + v);
    for (const [k, v] of Object.entries(p.plugins)) if (v > 0) eqIcons.push(PLUGINS[k].icon + v);
    if (eqIcons.length) {
      ctx.font = "800 " + (10.5 * sc) + "px sans-serif";
      inkLabel(ctx, eqIcons.join(" "), 14 * sc, 60 * sc, "#7fe4ff", PAL.INK, 2.8 * sc);
    }
    ctx.restore();

    // Top-center Wave & XP Progress Bar
    const cw = Math.min(180 * sc, W - 210 * sc);
    const cx = (W - cw) / 2;
    ctx.save(); ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = "900 " + (12 * sc) + "px sans-serif";
    inkLabel(ctx, G.mode === "story" ? ("第 " + G.wave + "/" + G.waveMax + " 波 · Lv." + p.runLv) : G.mode === "daily" ? ("每日第 " + G.wave + "/" + G.waveMax + " 波 · Lv." + p.runLv) : ("無盡第 " + G.wave + " 波 · Lv." + p.runLv), W / 2, 22 * sc, PAL.PAPER, PAL.INK, 3 * sc);
    ctx.fillStyle = PAL.INK; roundRectPath(ctx, cx, 33 * sc, cw, 9 * sc, 4 * sc); ctx.fill();
    ctx.fillStyle = PAL.CYAN; roundRectPath(ctx, cx + 1.5 * sc, 34.5 * sc, Math.max(4 * sc, (cw - 3 * sc) * clamp(p.xp / p.xpGoal, 0, 1)), 6 * sc, 3 * sc); ctx.fill();
    ctx.restore();

    // Pause & Mute buttons
    for (const [btn, lbl, col] of [[buttons.mute, AudioSys.muted ? "🔇" : "🔊", AudioSys.muted ? "#d8c7a8" : PAL.PAPER], [buttons.pause, "⏸", PAL.SUN]]) {
      inkPanel(ctx, btn.x, btn.y, btn.w, btn.h, col, 10 * sc, 2.5 * sc, 2 * sc);
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = "900 " + (15 * sc) + "px sans-serif";
      ctx.fillStyle = col === PAL.PAPER ? tInk() : PAL.INK;
      ctx.fillText(lbl, btn.x + btn.w / 2, btn.y + btn.h / 2);
    }

    // 3-Tier Multi-Color Boss HP Bar (x3 Violet -> x2 Orange -> x1 Red)
    const boss = C.enemies.find((e) => !e.dead && e.type === "boss");
    if (boss) {
      const bw = Math.min(W - 44 * sc, 420 * sc), bx = (W - bw) / 2, by = 74 * sc;
      const tiers = boss.isMini ? 1 : 3;
      const seg = boss.maxhp / tiers;
      const remTiers = Math.max(1, Math.ceil(boss.hp / seg));
      const inSeg = clamp((boss.hp - (remTiers - 1) * seg) / seg, 0, 1);
      const colors = ["#d94e34", "#f38b2f", "#9b59ff"];
      const prevCols = ["#4a231c", "#d94e34", "#f38b2f"];
      inkPanel(ctx, bx - 4 * sc, by - 4 * sc, bw + 8 * sc, 26 * sc, PAL.PAPER, 8 * sc, 2.5 * sc, 3 * sc);
      ctx.fillStyle = prevCols[remTiers - 1] || "#3a2520";
      ctx.fillRect(bx, by + 2 * sc, bw, 14 * sc);
      ctx.fillStyle = colors[remTiers - 1] || PAL.RED;
      ctx.fillRect(bx, by + 2 * sc, bw * inSeg, 14 * sc);
      ctx.strokeStyle = PAL.INK; ctx.lineWidth = 2 * sc; ctx.strokeRect(bx, by + 2 * sc, bw, 14 * sc);
      ctx.textAlign = "left"; ctx.font = "900 " + (11 * sc) + "px sans-serif";
      inkLabel(ctx, boss.name, bx + 4 * sc, by - 12 * sc, PAL.SUN, PAL.INK, 3 * sc);
      ctx.textAlign = "right";
      inkLabel(ctx, "x" + remTiers, bx + bw - 4 * sc, by + 9 * sc, PAL.PAPER, PAL.INK, 3 * sc);
    }

    // Bottom Left Bomb + SWITCH Co-Pilot buttons & Bottom Right ★ULT button
    const bb = buttons.bomb;
    inkPanel(ctx, bb.x, bb.y, bb.w, bb.h, p.bombs > 0 ? PAL.RED : "#7d7772", 14 * sc, 3 * sc, 3 * sc);
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = "900 " + (18 * sc) + "px sans-serif"; ctx.fillStyle = PAL.PAPER;
    ctx.fillText("💣", bb.x + bb.w / 2, bb.y + bb.h * 0.42);
    ctx.font = "900 " + (10 * sc) + "px sans-serif";
    ctx.fillText("x" + p.bombs, bb.x + bb.w / 2, bb.y + bb.h * 0.78);

    const sb = buttons.switchBtn;
    const swRdy = G.partnerCharge >= 1;
    inkPanel(ctx, sb.x, sb.y, sb.w, sb.h, swRdy ? PAL.SUN : "#bdb5a6", 14 * sc, 3 * sc, 3 * sc);
    if (!swRdy) {
      ctx.fillStyle = "rgba(127,228,255,0.45)";
      ctx.fillRect(sb.x + 3 * sc, sb.y + sb.h * (1 - G.partnerCharge), sb.w - 6 * sc, sb.h * G.partnerCharge - 3 * sc);
    }
    ctx.fillStyle = PAL.INK;
    ctx.font = "900 " + (11 * sc) + "px sans-serif";
    ctx.fillText("SWITCH", sb.x + sb.w / 2, sb.y + sb.h * 0.36);
    ctx.font = "800 " + (9.5 * sc) + "px sans-serif";
    ctx.fillText(swRdy ? "援護就緒!" : Math.round(G.partnerCharge * 100) + "%", sb.x + sb.w / 2, sb.y + sb.h * 0.68);

    const ub = buttons.ult;
    ctx.save();
    ctx.fillStyle = G.ultReady ? PAL.PINK : "#7a7066";
    ctx.strokeStyle = PAL.INK; ctx.lineWidth = 3.5 * sc;
    ctx.beginPath(); ctx.arc(ub.x + ub.w / 2, ub.y + ub.h / 2, ub.w / 2, 0, TAU); ctx.fill(); ctx.stroke();
    if (!G.ultReady) {
      ctx.strokeStyle = PAL.PINK; ctx.lineWidth = 5 * sc;
      ctx.beginPath(); ctx.arc(ub.x + ub.w / 2, ub.y + ub.h / 2, ub.w / 2 - 4 * sc, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(G.ultCharge, 0, 1)); ctx.stroke();
    }
    ctx.fillStyle = PAL.PAPER; ctx.font = "900 " + (12 * sc) + "px sans-serif";
    ctx.fillText("★ ULT", ub.x + ub.w / 2, ub.y + ub.h * 0.42);
    ctx.font = "800 " + (9.5 * sc) + "px sans-serif";
    ctx.fillText(G.ultReady ? "發動奧義!" : Math.round(G.ultCharge * 100) + "%", ub.x + ub.w / 2, ub.y + ub.h * 0.72);
    ctx.restore();

    // Top-right Compact Combo Decay Gauge
    if (G.combo >= 2) {
      const col = G.combo >= 50 ? "#ff2a85" : G.combo >= 25 ? "#ffe066" : G.combo >= 10 ? "#00f5ff" : "#ffd34d";
      const rx = W - 14 * sc, ry = 58 * sc;
      const bw = 74 * sc, bh = 5.5 * sc;
      const frac = clamp(G.comboT / 2.6, 0, 1);
      ctx.save();
      ctx.textAlign = "right"; ctx.textBaseline = "middle";
      ctx.font = "italic 900 " + (16 * sc) + "px sans-serif";
      inkLabel(ctx, G.combo + "x", rx, ry, col, PAL.INK, 3.2 * sc);
      ctx.fillStyle = "rgba(8, 12, 24, 0.78)";
      roundRectPath(ctx, rx - bw, ry + 11 * sc, bw, bh, 3 * sc); ctx.fill();
      ctx.fillStyle = col;
      roundRectPath(ctx, rx - bw + 1 * sc, ry + 12 * sc, Math.max(2 * sc, (bw - 2 * sc) * frac), bh - 2 * sc, 2 * sc); ctx.fill();
      ctx.restore();
    }

    // Translucent Combo Milestone Callout (non-blocking)
    if (G.comboMilestoneT > 0 && G.comboMilestoneText) {
      const p = clamp(G.comboMilestoneT / 1.15, 0, 1);
      const scalePop = p > 0.8 ? 1 + (p - 0.8) * 1.4 : 1;
      const alpha = p < 0.35 ? p / 0.35 : 0.9;
      ctx.save();
      ctx.translate(W / 2, 104 * sc);
      ctx.scale(scalePop, scalePop);
      ctx.globalAlpha = alpha;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = "italic 900 " + (22 * sc) + "px sans-serif";
      const mCol = G.combo >= 50 ? "#ff2a85" : G.combo >= 25 ? "#ffe066" : "#00f5ff";
      inkLabel(ctx, G.comboMilestoneText, 0, 0, mCol, PAL.INK, 4.2 * sc);
      ctx.restore();
    }

    // Wave Transition Banner (translucent cyber scanline ribbon vs retro chalkboard)
    if (G.chalkBannerT > 0) {
      const k = clamp(G.chalkBannerT / 0.35, 0, 1);
      ctx.save(); ctx.globalAlpha = k;
      if (isCyber()) {
        const bh = 54 * sc, by = 118 * sc;
        ctx.fillStyle = "rgba(6, 14, 28, 0.52)";
        ctx.fillRect(0, by, W, bh);
        ctx.fillStyle = "#00f5ff";
        ctx.fillRect(0, by, W, 2 * sc);
        ctx.fillRect(0, by + bh - 2 * sc, W, 2 * sc);
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.font = "900 " + (16 * sc) + "px sans-serif";
        inkLabel(ctx, G.chalkTitle, W / 2, by + 20 * sc, "#e6ffff", "#061020", 3 * sc);
        ctx.font = "800 " + (10.5 * sc) + "px sans-serif";
        inkLabel(ctx, G.chalkSub, W / 2, by + 40 * sc, "#00f5ff", "#061020", 2.4 * sc);
      } else {
        inkPanel(ctx, W / 2 - 140 * sc, 118 * sc, 280 * sc, 56 * sc, "#23362b", 12 * sc, 3.5 * sc, 4 * sc);
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.font = "900 " + (16 * sc) + "px sans-serif"; ctx.fillStyle = PAL.PAPER;
        ctx.fillText(G.chalkTitle, W / 2, 138 * sc);
        ctx.font = "800 " + (10.5 * sc) + "px sans-serif"; ctx.fillStyle = PAL.SUN;
        ctx.fillText(G.chalkSub, W / 2, 158 * sc);
      }
      ctx.restore();
    }

    // Center Banners: ALERT!! / SWITCH! / CLEAR!!
    if (G.alertBannerT > 0) {
      ctx.save(); ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = "italic 900 " + (34 * sc) + "px sans-serif";
      inkLabel(ctx, G.alertLabel || "ALERT!!", W / 2, H * 0.32, PAL.RED, PAL.INK, 5 * sc, W - 40 * sc);
      ctx.restore();
    }
    if (G.switchBannerT > 0) {
      ctx.save(); ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = "italic 900 " + (36 * sc) + "px sans-serif";
      inkLabel(ctx, "SWITCH!!", W / 2, H * 0.38, PAL.SUN, PAL.INK, 5 * sc);
      ctx.restore();
    }
    if (G.clearBannerT > 0) {
      ctx.save(); ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = "italic 900 " + (46 * sc) + "px sans-serif";
      inkLabel(ctx, "CLEAR!!", W / 2, H * 0.36, PAL.SUN, PAL.INK, 6 * sc);
      ctx.restore();
    }

    // Pilot Ult Comic Cut-In Banner
    if (G.ultReadyBannerT > 0) {
      ctx.save(); ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = "italic 900 " + (22 * sc) + "px sans-serif";
      inkLabel(ctx, "★ 奧義就緒！點右下發動", W / 2, H * 0.44, PAL.PINK, PAL.INK, 4 * sc, W - 36 * sc);
      ctx.restore();
    }
    if (!Meta.tutorialDone && G.state === "playing") drawTutorial(ctx, W, H, sc);
    if (G.ultCutin) {
      const u = G.ultCutin;
      const slide = clamp(u.t / 0.25, 0, 1);
      const y = H * 0.48;
      ctx.save();
      ctx.translate((slide - 1) * W * 0.4, 0);
      inkPanel(ctx, 0, y - 42 * sc, W, 84 * sc, PAL.PINK, 0, 4 * sc, 0);
      ctx.save(); ctx.translate(76 * sc, y);
      drawCell(ctx, "pilots", u.pilot.index, 74 * sc, 74 * sc, "source-over", null);
      ctx.restore();
      ctx.textAlign = "left"; ctx.textBaseline = "middle";
      ctx.font = "italic 900 " + (24 * sc) + "px sans-serif";
      inkLabel(ctx, u.pilot.ult + "!!", 126 * sc, y - 10 * sc, PAL.SUN, PAL.INK, 4.5 * sc, W - 140 * sc);
      ctx.font = "900 " + (12.5 * sc) + "px sans-serif";
      inkLabel(ctx, u.pilot.name + " · 王牌滿格解放", 126 * sc, y + 18 * sc, PAL.PAPER, PAL.INK, 3 * sc);
      ctx.restore();
    }
  }

  // ---- HIGH-DETAIL VECTOR UPGRADE & WHEEL BADGES (replaces generic emojis) ----
  function drawUpgradeIcon(ctx, id, cx, cy, size, cyber) {
    const s = size;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (id === "power") {
      // 高能穿甲彈頭（亮橘紅→金黃金屬彈體＋白熱尖端＋青色充能彈帶＋雙向上加速箭頭）
      const glow = ctx.createRadialGradient(0, 0, s * 0.1, 0, 0, s * 1.15);
      glow.addColorStop(0, "rgba(255, 160, 48, 0.55)");
      glow.addColorStop(1, "rgba(255, 90, 20, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(0, 0, s * 1.15, 0, TAU); ctx.fill();

      // 兩側向上雙箭頭加速紋
      ctx.strokeStyle = cyber ? "#00f5ff" : "#ffe066";
      ctx.lineWidth = s * 0.12;
      for (const side of [-1, 1]) {
        const ax = side * s * 0.72;
        ctx.beginPath();
        ctx.moveTo(ax - s * 0.16, s * 0.05); ctx.lineTo(ax, -s * 0.16); ctx.lineTo(ax + s * 0.16, s * 0.05);
        ctx.moveTo(ax - s * 0.16, s * 0.42); ctx.lineTo(ax, s * 0.21); ctx.lineTo(ax + s * 0.16, s * 0.42);
        ctx.stroke();
      }
      // 尾焰
      const fl = ctx.createLinearGradient(0, s * 0.4, 0, s * 1.0);
      fl.addColorStop(0, "#ffffff");
      fl.addColorStop(0.4, "#ffd34d");
      fl.addColorStop(1, "rgba(255, 75, 30, 0)");
      ctx.fillStyle = fl;
      ctx.beginPath(); ctx.moveTo(-s * 0.26, s * 0.48); ctx.lineTo(0, s * 1.02); ctx.lineTo(s * 0.26, s * 0.48); ctx.closePath(); ctx.fill();

      // 金屬漸層穿甲彈體
      const body = ctx.createLinearGradient(-s * 0.42, 0, s * 0.42, 0);
      body.addColorStop(0, "#b91c1c");
      body.addColorStop(0.35, "#ffe066");
      body.addColorStop(0.68, "#f97316");
      body.addColorStop(1, "#7c2d12");
      ctx.fillStyle = body;
      ctx.strokeStyle = "#180c08";
      ctx.lineWidth = s * 0.1;
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.96);
      ctx.quadraticCurveTo(s * 0.44, -s * 0.36, s * 0.40, s * 0.48);
      ctx.lineTo(-s * 0.40, s * 0.48);
      ctx.quadraticCurveTo(-s * 0.44, -s * 0.36, 0, -s * 0.96);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      // 青色充能彈帶
      ctx.fillStyle = "#00f5ff";
      ctx.fillRect(-s * 0.39, s * 0.08, s * 0.78, s * 0.18);
      ctx.strokeStyle = "#e0ffff";
      ctx.lineWidth = s * 0.05;
      ctx.strokeRect(-s * 0.39, s * 0.08, s * 0.78, s * 0.18);

      // 白熱尖端高光
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.86);
      ctx.quadraticCurveTo(s * 0.17, -s * 0.46, s * 0.12, -s * 0.24);
      ctx.lineTo(-s * 0.12, -s * 0.24);
      ctx.quadraticCurveTo(-s * 0.17, -s * 0.46, 0, -s * 0.86);
      ctx.closePath(); ctx.fill();
    } else if (id === "spread") {
      // 三向霓虹青／金擴散光束＋底部白色砲口光核
      const angles = [-0.46, 0, 0.46];
      angles.forEach((a, idx) => {
        ctx.save();
        ctx.rotate(a);
        const col = idx === 1 ? "#ffe066" : (cyber ? "#00f5ff" : "#ff9b38");
        ctx.fillStyle = col;
        ctx.strokeStyle = "#0a1020";
        ctx.lineWidth = s * 0.08;
        ctx.beginPath();
        ctx.moveTo(0, -s * 0.98);
        ctx.lineTo(s * 0.16, -s * 0.45);
        ctx.lineTo(s * 0.09, s * 0.42);
        ctx.lineTo(-s * 0.09, s * 0.42);
        ctx.lineTo(-s * 0.16, -s * 0.45);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.ellipse(0, -s * 0.45, s * 0.06, s * 0.34, 0, 0, TAU); ctx.fill();
        ctx.restore();
      });
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = cyber ? "#00f5ff" : "#ffe066";
      ctx.lineWidth = s * 0.12;
      ctx.beginPath(); ctx.arc(0, s * 0.56, s * 0.28, 0, TAU); ctx.fill(); ctx.stroke();
    } else if (id === "rapid") {
      // 銳利金青雙色超頻閃電＋高速速度線
      ctx.strokeStyle = cyber ? "rgba(0, 245, 255, 0.72)" : "rgba(255, 211, 77, 0.72)";
      ctx.lineWidth = s * 0.09;
      ctx.beginPath();
      ctx.moveTo(-s * 0.78, -s * 0.36); ctx.lineTo(-s * 0.46, -s * 0.36);
      ctx.moveTo(-s * 0.86, s * 0.06);  ctx.lineTo(-s * 0.52, s * 0.06);
      ctx.moveTo(s * 0.50, s * 0.26);   ctx.lineTo(s * 0.86, s * 0.26);
      ctx.stroke();

      const bolt = ctx.createLinearGradient(0, -s * 0.96, 0, s * 0.96);
      bolt.addColorStop(0, "#ffffff");
      bolt.addColorStop(0.45, "#ffe066");
      bolt.addColorStop(1, cyber ? "#00f5ff" : "#ff6b35");
      ctx.fillStyle = bolt;
      ctx.strokeStyle = "#12101a";
      ctx.lineWidth = s * 0.1;
      ctx.beginPath();
      ctx.moveTo(s * 0.16, -s * 0.96);
      ctx.lineTo(-s * 0.50, s * 0.06);
      ctx.lineTo(s * 0.02, s * 0.06);
      ctx.lineTo(-s * 0.22, s * 0.96);
      ctx.lineTo(s * 0.54, -s * 0.12);
      ctx.lineTo(s * 0.04, -s * 0.12);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    } else if (id === "wing") {
      // 中央主機箭頭＋左右兩架發光青色迷你僚機與尾焰
      const drawMiniJet = (x, y, scJet, main) => {
        ctx.save(); ctx.translate(x, y); ctx.scale(scJet, scJet);
        ctx.fillStyle = main ? "#ffe066" : "#00f5ff";
        ctx.beginPath(); ctx.moveTo(-s * 0.12, s * 0.38); ctx.lineTo(0, s * 0.78); ctx.lineTo(s * 0.12, s * 0.38); ctx.closePath(); ctx.fill();
        ctx.fillStyle = main ? "#f8fafc" : "#38bdf8";
        ctx.strokeStyle = "#0a1020";
        ctx.lineWidth = s * 0.09;
        ctx.beginPath();
        ctx.moveTo(0, -s * 0.62);
        ctx.lineTo(s * 0.44, s * 0.34);
        ctx.lineTo(0, s * 0.16);
        ctx.lineTo(-s * 0.44, s * 0.34);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.restore();
      };
      drawMiniJet(-s * 0.62, s * 0.22, 0.72, false);
      drawMiniJet(s * 0.62, s * 0.22, 0.72, false);
      drawMiniJet(0, -s * 0.08, 1.0, true);
    } else if (id === "heal") {
      // 外圈六角防護環＋內層紅／翠綠發光修復十字核心
      ctx.fillStyle = cyber ? "rgba(16, 185, 129, 0.22)" : "rgba(255, 90, 90, 0.22)";
      ctx.strokeStyle = cyber ? "#34d399" : "#ff6b6b";
      ctx.lineWidth = s * 0.12;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU - Math.PI / 2;
        const r = s * 0.92;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();

      ctx.fillStyle = cyber ? "#34d399" : "#ef4444";
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = s * 0.08;
      const t = s * 0.22, l = s * 0.56;
      ctx.beginPath();
      ctx.moveTo(-t, -l); ctx.lineTo(t, -l); ctx.lineTo(t, -t);
      ctx.lineTo(l, -t); ctx.lineTo(l, t); ctx.lineTo(t, t);
      ctx.lineTo(t, l); ctx.lineTo(-t, l); ctx.lineTo(-t, t);
      ctx.lineTo(-l, t); ctx.lineTo(-l, -t); ctx.lineTo(-t, -t);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (id === "tesla") {
      // 紫青高壓電漿球核心＋四周放射鋸齒電弧
      ctx.strokeStyle = "#00f5ff";
      ctx.lineWidth = s * 0.11;
      for (let i = 0; i < 4; i++) {
        ctx.save(); ctx.rotate((i * Math.PI) / 2 + 0.35);
        ctx.beginPath();
        ctx.moveTo(s * 0.34, 0); ctx.lineTo(s * 0.58, -s * 0.16); ctx.lineTo(s * 0.72, s * 0.14); ctx.lineTo(s * 0.96, 0);
        ctx.stroke();
        ctx.restore();
      }
      const orb = ctx.createRadialGradient(-s * 0.1, -s * 0.1, s * 0.06, 0, 0, s * 0.54);
      orb.addColorStop(0, "#ffffff");
      orb.addColorStop(0.45, "#7ef9ff");
      orb.addColorStop(0.85, "#7c3aed");
      orb.addColorStop(1, "#2e1065");
      ctx.fillStyle = orb;
      ctx.strokeStyle = "#e0f2fe";
      ctx.lineWidth = s * 0.08;
      ctx.beginPath(); ctx.arc(0, 0, s * 0.48, 0, TAU); ctx.fill(); ctx.stroke();
    } else if (id === "orbit") {
      // 金青發光行星核心＋傾斜能量公轉環＋兩顆公轉光珠
      ctx.save(); ctx.rotate(-0.42);
      ctx.strokeStyle = cyber ? "#00f5ff" : "#ffe066";
      ctx.lineWidth = s * 0.12;
      ctx.beginPath(); ctx.ellipse(0, 0, s * 0.92, s * 0.36, 0, 0, TAU); ctx.stroke();
      ctx.restore();

      const sun = ctx.createRadialGradient(-s * 0.12, -s * 0.12, s * 0.05, 0, 0, s * 0.46);
      sun.addColorStop(0, "#ffffff");
      sun.addColorStop(0.45, "#ffe066");
      sun.addColorStop(1, "#ea580c");
      ctx.fillStyle = sun;
      ctx.strokeStyle = "#1a1008";
      ctx.lineWidth = s * 0.08;
      ctx.beginPath(); ctx.arc(0, 0, s * 0.42, 0, TAU); ctx.fill(); ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#00f5ff"; ctx.lineWidth = s * 0.08;
      ctx.beginPath(); ctx.arc(-s * 0.72, s * 0.24, s * 0.18, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(s * 0.74, -s * 0.26, s * 0.15, 0, TAU); ctx.fill(); ctx.stroke();
    } else if (id === "fireworks") {
      // 粉紅／金黃八芒星爆裂光束＋純白核心閃光
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        const r = i % 2 === 0 ? s * 0.96 : s * 0.62;
        ctx.strokeStyle = i % 2 === 0 ? "#ff4fa3" : "#ffe066";
        ctx.lineWidth = i % 2 === 0 ? s * 0.14 : s * 0.1;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(Math.cos(a) * r, Math.sin(a) * r, s * 0.09, 0, TAU); ctx.fill();
      }
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(0, 0, s * 0.28, 0, TAU); ctx.fill();
    } else if (id === "bouncer") {
      // 翡翠青發光能量球＋銳利折線反彈雷射軌跡
      ctx.strokeStyle = "#34d399";
      ctx.lineWidth = s * 0.13;
      ctx.beginPath();
      ctx.moveTo(-s * 0.86, s * 0.42);
      ctx.lineTo(-s * 0.36, -s * 0.68);
      ctx.lineTo(s * 0.28, s * 0.62);
      ctx.lineTo(s * 0.76, -s * 0.14);
      ctx.stroke();
      ctx.strokeStyle = "#d1fae5";
      ctx.lineWidth = s * 0.05;
      ctx.stroke();
      const b = ctx.createRadialGradient(s * 0.62, -s * 0.2, s * 0.04, s * 0.68, -s * 0.14, s * 0.28);
      b.addColorStop(0, "#ffffff"); b.addColorStop(0.5, "#6ee7b7"); b.addColorStop(1, "#059669");
      ctx.fillStyle = b;
      ctx.beginPath(); ctx.arc(s * 0.68, -s * 0.14, s * 0.26, 0, TAU); ctx.fill();
    } else if (id === "airstrike") {
      // 橘紅戰術瞄準十字準心＋中央俯衝飛彈剪影
      ctx.strokeStyle = "#ff5a36";
      ctx.lineWidth = s * 0.12;
      ctx.beginPath(); ctx.arc(0, 0, s * 0.76, 0, TAU); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.98); ctx.lineTo(0, -s * 0.56);
      ctx.moveTo(0, s * 0.56);  ctx.lineTo(0, s * 0.98);
      ctx.moveTo(-s * 0.98, 0); ctx.lineTo(-s * 0.56, 0);
      ctx.moveTo(s * 0.56, 0);  ctx.lineTo(s * 0.98, 0);
      ctx.stroke();

      ctx.save(); ctx.rotate(Math.PI / 4);
      ctx.fillStyle = "#ffe066"; ctx.strokeStyle = "#1a0c08"; ctx.lineWidth = s * 0.08;
      ctx.beginPath();
      ctx.moveTo(0, s * 0.52);
      ctx.quadraticCurveTo(s * 0.22, s * 0.08, s * 0.18, -s * 0.44);
      ctx.lineTo(-s * 0.18, -s * 0.44);
      ctx.quadraticCurveTo(-s * 0.22, s * 0.08, 0, s * 0.52);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    } else if (id === "hourglass") {
      // 金色金屬上下框＋流動中的發光青金沙漏三角
      ctx.fillStyle = "rgba(0, 245, 255, 0.22)";
      ctx.strokeStyle = "#ffe066";
      ctx.lineWidth = s * 0.11;
      ctx.beginPath();
      ctx.moveTo(-s * 0.54, -s * 0.72); ctx.lineTo(s * 0.54, -s * 0.72);
      ctx.lineTo(s * 0.08, 0); ctx.lineTo(s * 0.54, s * 0.72);
      ctx.lineTo(-s * 0.54, s * 0.72); ctx.lineTo(-s * 0.08, 0);
      ctx.closePath(); ctx.fill(); ctx.stroke();

      // 發光青金沙粒
      ctx.fillStyle = "#00f5ff";
      ctx.beginPath(); ctx.moveTo(-s * 0.34, -s * 0.48); ctx.lineTo(s * 0.34, -s * 0.48); ctx.lineTo(0, -s * 0.06); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#ffe066";
      ctx.beginPath(); ctx.moveTo(-s * 0.38, s * 0.64); ctx.lineTo(s * 0.38, s * 0.64); ctx.lineTo(0, s * 0.18); ctx.closePath(); ctx.fill();
      // 上下橫槓金屬蓋
      ctx.fillStyle = "#f59e0b"; ctx.strokeStyle = "#1a1008"; ctx.lineWidth = s * 0.07;
      ctx.fillRect(-s * 0.66, -s * 0.88, s * 1.32, s * 0.2); ctx.strokeRect(-s * 0.66, -s * 0.88, s * 1.32, s * 0.2);
      ctx.fillRect(-s * 0.66, s * 0.68, s * 1.32, s * 0.2);  ctx.strokeRect(-s * 0.66, s * 0.68, s * 1.32, s * 0.2);
    } else if (id === "armor") {
      // 青藍漸層尖底盾牌＋白色雙 V 護盾紋
      const grad = ctx.createLinearGradient(0, -s * 0.9, 0, s * 0.95);
      grad.addColorStop(0, "#7ef9ff"); grad.addColorStop(1, "#0284c7");
      ctx.fillStyle = grad; ctx.strokeStyle = "#0a1020"; ctx.lineWidth = s * 0.1;
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.92);
      ctx.quadraticCurveTo(s * 0.52, -s * 0.92, s * 0.78, -s * 0.58);
      ctx.lineTo(s * 0.78, -s * 0.02);
      ctx.quadraticCurveTo(s * 0.66, s * 0.58, 0, s * 0.96);
      ctx.quadraticCurveTo(-s * 0.66, s * 0.58, -s * 0.78, -s * 0.02);
      ctx.lineTo(-s * 0.78, -s * 0.58);
      ctx.quadraticCurveTo(-s * 0.52, -s * 0.92, 0, -s * 0.92);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = s * 0.13;
      ctx.beginPath();
      ctx.moveTo(-s * 0.38, -s * 0.22); ctx.lineTo(0, s * 0.32); ctx.lineTo(s * 0.38, -s * 0.22);
      ctx.moveTo(-s * 0.24, -s * 0.46); ctx.lineTo(0, -s * 0.12); ctx.lineTo(s * 0.24, -s * 0.46);
      ctx.stroke();
    } else if (id === "fuel") {
      // 傾斜高壓能量電池管＋發光桃紅電漿液與氣泡
      ctx.rotate(-0.4);
      ctx.fillStyle = "#1e293b"; ctx.strokeStyle = "#e2e8f0"; ctx.lineWidth = s * 0.09;
      roundRectPath(ctx, -s * 0.42, -s * 0.72, s * 0.84, s * 1.44, s * 0.18);
      ctx.fill(); ctx.stroke();
      const liq = ctx.createLinearGradient(0, -s * 0.25, 0, s * 0.62);
      liq.addColorStop(0, "#ff89c4"); liq.addColorStop(1, "#ff2a85");
      ctx.fillStyle = liq;
      roundRectPath(ctx, -s * 0.30, -s * 0.24, s * 0.60, s * 0.84, s * 0.1);
      ctx.fill();
      // 金屬蓋帽＋氣泡
      ctx.fillStyle = "#00f5ff";
      ctx.fillRect(-s * 0.22, -s * 0.90, s * 0.44, s * 0.18);
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(-s * 0.1, s * 0.14, s * 0.09, 0, TAU); ctx.arc(s * 0.12, -s * 0.04, s * 0.06, 0, TAU); ctx.fill();
    } else if (id === "pinkstar") {
      // 發光桃紅五芒結晶星＋純白星芒高光
      const sg = ctx.createRadialGradient(0, 0, s * 0.08, 0, 0, s * 0.98);
      sg.addColorStop(0, "#ffffff"); sg.addColorStop(0.45, "#ff5ca8"); sg.addColorStop(1, "rgba(255, 42, 133, 0)");
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.arc(0, 0, s * 0.98, 0, TAU); ctx.fill();
      ctx.fillStyle = "#ff4fa3"; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = s * 0.08;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU - Math.PI / 2;
        const r = i % 2 === 0 ? s * 0.88 : s * 0.38;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(0, 0, s * 0.2, 0, TAU); ctx.fill();
    } else {
      // jackpot / bonus（立體亮金硬幣＋琥珀內圈＋中央浮雕菱星）
      ctx.fillStyle = "#ffe066"; ctx.strokeStyle = "#1a1008"; ctx.lineWidth = s * 0.1;
      ctx.beginPath(); ctx.arc(0, 0, s * 0.86, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#d97706";
      ctx.beginPath(); ctx.arc(0, 0, s * 0.62, 0, TAU); ctx.fill();
      ctx.fillStyle = "#fff4b8";
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.4); ctx.lineTo(s * 0.3, 0); ctx.lineTo(0, s * 0.4); ctx.lineTo(-s * 0.3, 0);
      ctx.closePath(); ctx.fill();
    }

    ctx.restore();
  }

  // ---- MID-RUN ROUGE-LITE 3-CARD DRAFT ----
  function drawDraft(ctx, W, H, sc) {
    const G = C.G, p = C.player;
    ctx.fillStyle = "rgba(18, 12, 8, 0.72)"; ctx.fillRect(0, 0, W, H);
    const { x, w } = panelBounds(W, H, sc);

    // Top Equipped 4-Weapon + 4-Plugin Tray
    inkPanel(ctx, x, 24 * sc, w, 58 * sc, PAL.PAPER, 12 * sc, 3 * sc, 3 * sc);
    ctx.textAlign = "left"; ctx.textBaseline = "middle";
    ctx.font = "900 " + (11 * sc) + "px sans-serif"; ctx.fillStyle = tInk();
    const tStr = Object.entries(p.tech).filter(([, v]) => v > 0).map(([k, v]) => (p.evos[k] ? "★" : "") + TECHS[k].icon + "Lv." + v).join("  ") || "尚無超武";
    const plStr = Object.entries(p.plugins).filter(([, v]) => v > 0).map(([k, v]) => PLUGINS[k].icon + "Lv." + v).join("  ") || "尚無插件";
    ctx.fillText("超武：" + tStr, x + 12 * sc, 42 * sc);
    ctx.fillStyle = tMuted();
    ctx.fillText("插件：" + plStr, x + 12 * sc, 64 * sc);

    ctx.textAlign = "center";
    ctx.font = "900 " + (20 * sc) + "px sans-serif";
    inkLabel(ctx, "★ 雲海強化三選一 ★", W / 2, 108 * sc, PAL.SUN, PAL.INK, 4 * sc);

    ui.draftCards = [];
    const cards = G.draft || [];
    const ch = 122 * sc, gap = 10 * sc, startY = 132 * sc;
    const cyber = isCyber();
    cards.forEach((c, i) => {
      const cy = startY + i * (ch + gap);
      const r = { x, y: cy, w, h: ch, idx: i };
      ui.draftCards.push(r);
      const isEvo = (c.kind === "weapon" && p.plugins[c.pairId] > 0) || (c.kind === "plugin" && p.tech[c.pairId] > 0);
      inkPanel(ctx, r.x, r.y, r.w, r.h, isEvo ? "#3d1828" : PAL.PAPER, 14 * sc, 3.5 * sc, 4 * sc);

      // Chamfered Icon Socket + High-Detail Vector Upgrade Badge
      const sock = 54 * sc;
      const sx = r.x + 14 * sc, sy = r.y + (ch - sock) / 2;
      const cut = 8 * sc;
      ctx.save();
      ctx.fillStyle = cyber ? (isEvo ? "rgba(64, 16, 40, 0.92)" : "rgba(6, 18, 38, 0.9)") : (isEvo ? "#4c1c28" : "#3a2618");
      ctx.strokeStyle = cyber ? (isEvo ? "#ffe066" : "#00f5ff") : (isEvo ? "#ffe066" : PAL.INK);
      ctx.lineWidth = 2.4 * sc;
      ctx.beginPath();
      ctx.moveTo(sx + cut, sy); ctx.lineTo(sx + sock - cut, sy);
      ctx.lineTo(sx + sock, sy + cut); ctx.lineTo(sx + sock, sy + sock - cut);
      ctx.lineTo(sx + sock - cut, sy + sock); ctx.lineTo(sx + cut, sy + sock);
      ctx.lineTo(sx, sy + sock - cut); ctx.lineTo(sx, sy + cut);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
      drawUpgradeIcon(ctx, c.id, r.x + 41 * sc, r.y + ch / 2, 22 * sc, cyber);

      const tx = r.x + 78 * sc;
      const maxTW = r.w - 92 * sc;
      const titleCol = isEvo ? PAL.SUN : tInk();
      const subCol = isEvo ? PAL.PAPER : tMuted();
      ctx.textAlign = "left"; ctx.textBaseline = "middle";
      ctx.font = "900 " + (16 * sc) + "px sans-serif"; ctx.fillStyle = titleCol;
      const lvNext = c.kind === "weapon" ? ((p.tech[c.id] || 0) + 1) : c.kind === "plugin" ? ((p.plugins[c.id] || 0) + 1) : null;
      ctx.fillText((c.name || "") + (lvNext ? " Lv." + lvNext : ""), tx, r.y + 30 * sc, maxTW);

      const descTxt = c.kind === "weapon" ? TECHS[c.id].desc[Math.min(2, p.tech[c.id] || 0)]
        : c.kind === "plugin" ? PLUGINS[c.id].desc : (c.desc || "");
      ctx.font = "800 " + (12 * sc) + "px sans-serif"; ctx.fillStyle = subCol;
      ctx.fillText(descTxt, tx, r.y + 58 * sc, maxTW);

      if (c.pairId) {
        const pairName = c.kind === "weapon" ? PLUGINS[c.pairId].name : TECHS[c.pairId].name;
        const evoName = c.kind === "weapon" ? TECHS[c.id].evoName : TECHS[c.pairId].evoName;
        ctx.font = "900 " + (11 * sc) + "px sans-serif";
        ctx.fillStyle = isEvo ? PAL.PINK : tAccent();
        ctx.fillText((isEvo ? "★ 共鳴進化就緒 → " : "EVO 搭配 [" + pairName + "] → ") + evoName, tx, r.y + 88 * sc, maxTW);
      }
    });

    // Free Reroll button
    const rr = { x: W / 2 - 96 * sc, y: startY + cards.length * (ch + gap) + 10 * sc, w: 192 * sc, h: 44 * sc };
    ui.draftReroll = rr;
    inkPanel(ctx, rr.x, rr.y, rr.w, rr.h, G.draftRerolls > 0 ? PAL.SUN : "#8d8a84", 12 * sc, 3 * sc, 3 * sc);
    ctx.textAlign = "center"; ctx.font = "900 " + (14 * sc) + "px sans-serif"; ctx.fillStyle = PAL.INK;
    ctx.fillText(G.draftRerolls > 0 ? "🎲 免費重抽 (" + G.draftRerolls + ")" : "已無重抽次數", rr.x + rr.w / 2, rr.y + rr.h / 2);
  }

  // ---- MID-BOSS 14-SEGMENT LUCKY WHEEL ----
  function drawWheel(ctx, W, H, sc) {
    const wObj = C.G.wheel;
    if (!wObj) return;
    ctx.fillStyle = "rgba(18, 12, 8, 0.78)"; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = "900 " + (24 * sc) + "px sans-serif";
    inkLabel(ctx, "🎰 幸運輪盤抽雙獎！", W / 2, 74 * sc, PAL.SUN, PAL.INK, 4.5 * sc);

    const cx = W / 2, cy = H * 0.44, R = Math.min(W, H) * 0.31;
    const n = C.WHEEL_PRIZES.length;
    const segA = TAU / n;

    // Wheel segments
    const cyber = isCyber();
    ctx.save(); ctx.translate(cx, cy);
    for (let i = 0; i < n; i++) {
      const a0 = wObj.angle + i * segA;
      ctx.fillStyle = cyber
        ? (i % 2 === 0 ? "#142147" : "#241b4e")
        : (i % 2 === 0 ? PAL.SUN : PAL.PAPER);
      ctx.strokeStyle = cyber ? "#00f5ff" : PAL.INK;
      ctx.lineWidth = 2.5 * sc;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, a0, a0 + segA); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.save(); ctx.rotate(a0 + segA / 2);
      ctx.fillStyle = cyber ? "rgba(255, 255, 255, 0.16)" : "rgba(255, 255, 255, 0.42)";
      ctx.beginPath(); ctx.arc(R * 0.72, 0, 15 * sc, 0, TAU); ctx.fill();
      drawUpgradeIcon(ctx, C.WHEEL_PRIZES[i].id, R * 0.72, 0, 12.5 * sc, cyber);
      ctx.restore();
    }
    // Outer Ring
    ctx.strokeStyle = cyber ? "#00f5ff" : PAL.INK; ctx.lineWidth = 5 * sc;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();

    // Central Retro Green Bowtie CRT TV mascot hub
    ctx.fillStyle = "#52c47c"; ctx.strokeStyle = PAL.INK; ctx.lineWidth = 3 * sc;
    roundRectPath(ctx, -28 * sc, -24 * sc, 56 * sc, 48 * sc, 10 * sc); ctx.fill(); ctx.stroke();
    ctx.fillStyle = PAL.INK; ctx.beginPath(); ctx.arc(-10 * sc, -4 * sc, 4 * sc, 0, TAU); ctx.arc(10 * sc, -4 * sc, 4 * sc, 0, TAU); ctx.fill();
    ctx.fillStyle = PAL.RED; ctx.fillRect(-8 * sc, 12 * sc, 16 * sc, 6 * sc);
    ctx.restore();

    // Top Pointer Triangle
    ctx.fillStyle = PAL.RED; ctx.strokeStyle = PAL.INK; ctx.lineWidth = 2.5 * sc;
    ctx.beginPath(); ctx.moveTo(cx, cy - R + 8 * sc); ctx.lineTo(cx - 12 * sc, cy - R - 18 * sc); ctx.lineTo(cx + 12 * sc, cy - R - 18 * sc); ctx.closePath(); ctx.fill(); ctx.stroke();

    // Rewards preview
    if (wObj.done && wObj.rewards.length) {
      const { x, w } = panelBounds(W, H, sc);
      const ry = cy + R + 22 * sc;
      inkPanel(ctx, x, ry, w, 64 * sc, PAL.PAPER, 12 * sc, 3 * sc, 3 * sc);
      ctx.font = "900 " + (15 * sc) + "px sans-serif"; ctx.fillStyle = tInk();
      ctx.fillText("抽出強化：" + wObj.rewards.map((r) => r.icon + " " + r.label).join("  ＋  "), W / 2, ry + 32 * sc, w - 24 * sc);
    }

    const btn = { x: W / 2 - 110 * sc, y: H - 104 * sc, w: 220 * sc, h: 48 * sc };
    ui.wheelBtn = btn;
    inkPanel(ctx, btn.x, btn.y, btn.w, btn.h, wObj.done ? PAL.SUN : PAL.CARD, 14 * sc, 3 * sc, 4 * sc);
    ctx.font = "900 " + (16 * sc) + "px sans-serif"; ctx.fillStyle = wObj.done ? PAL.INK : tInk();
    ctx.fillText(wObj.done ? "領取雙重強化 ▸" : "跳過旋轉動畫", btn.x + btn.w / 2, btn.y + btn.h / 2);
  }

  // ---- PAUSE OVERLAY + ACTIVE BUILD INSPECTOR ----
  function drawPaused(ctx, W, H, sc) {
    const p = C.player;
    ctx.fillStyle = "rgba(18, 12, 8, 0.72)"; ctx.fillRect(0, 0, W, H);
    const { x, w } = panelBounds(W, H, sc);
    const py = H * 0.20, ph = 320 * sc;
    inkPanel(ctx, x, py, w, ph, PAL.PAPER, 18 * sc, 4 * sc, 6 * sc);
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = "900 " + (22 * sc) + "px sans-serif"; ctx.fillStyle = tInk();
    ctx.fillText("⏸ 暫停休整", W / 2, py + 32 * sc);

    if (p) {
      const pf = Meta.pilotDef();
      ctx.textAlign = "left";
      ctx.font = "900 " + (13.5 * sc) + "px sans-serif";
      ctx.fillText("出擊王牌：" + pf.name + " · 主砲 " + ([1, 3, 5, 7][p.spread] || 1) + " 連發 · 僚機 x" + p.wings, x + 20 * sc, py + 76 * sc);
      const tList = Object.entries(p.tech).filter(([, v]) => v > 0).map(([k, v]) => (p.evos[k] ? "★EVO " : "") + TECHS[k].icon + TECHS[k].name + " Lv." + v);
      const pList = Object.entries(p.plugins).filter(([, v]) => v > 0).map(([k, v]) => PLUGINS[k].icon + PLUGINS[k].name + " Lv." + v);
      ctx.font = "800 " + (12 * sc) + "px sans-serif"; ctx.fillStyle = tAccent();
      ctx.fillText("超武：" + (tList.join(" · ") || "尚未獲得"), x + 20 * sc, py + 114 * sc);
      ctx.fillStyle = tMuted();
      ctx.fillText("插件：" + (pList.join(" · ") || "尚未獲得"), x + 20 * sc, py + 144 * sc);
    }

    const rBtn = { x: x + 24 * sc, y: py + 190 * sc, w: w - 48 * sc, h: 46 * sc };
    const qBtn = { x: x + 24 * sc, y: py + 248 * sc, w: w - 48 * sc, h: 44 * sc };
    ui.pauseResume = rBtn; ui.pauseQuit = qBtn;
    inkPanel(ctx, rBtn.x, rBtn.y, rBtn.w, rBtn.h, PAL.SUN, 12 * sc, 3 * sc, 3 * sc);
    ctx.textAlign = "center"; ctx.font = "900 " + (16 * sc) + "px sans-serif"; ctx.fillStyle = tDark();
    ctx.fillText("繼續作戰 ▸", rBtn.x + rBtn.w / 2, rBtn.y + rBtn.h / 2);
    inkPanel(ctx, qBtn.x, qBtn.y, qBtn.w, qBtn.h, PAL.CARD, 12 * sc, 2.5 * sc, 2 * sc);
    ctx.fillStyle = tInk();
    ctx.fillText("撤退返回大廳", qBtn.x + qBtn.w / 2, qBtn.y + qBtn.h / 2);
  }

  // ---- SUNBURST CHALKBOARD VICTORY / DEFEAT RESULTS ----
  function drawResults(ctx, W, H, sc) {
    const G = C.G, res = G.results || {};
    const t = performance.now() / 1000;
    ctx.fillStyle = isCyber() ? (res.cleared ? "#09102a" : "#1c0d26") : (res.cleared ? "#3b2c1d" : "#261d24");
    ctx.fillRect(0, 0, W, H);

    // Rotating golden sunburst wedges (or neon cyan/magenta beams in Cyber mode)
    ctx.save(); ctx.translate(W / 2, H * 0.25); ctx.rotate(t * 0.35);
    for (let i = 0; i < 16; i++) {
      if (i % 2 === 0) {
        ctx.fillStyle = isCyber()
          ? (res.cleared ? "rgba(0,245,255,0.16)" : "rgba(255,42,133,0.16)")
          : (res.cleared ? "rgba(247,201,72,0.22)" : "rgba(217,78,52,0.16)");
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, Math.max(W, H), (i / 16) * TAU, ((i + 1) / 16) * TAU); ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();

    const pf = Meta.pilotDef();
    ctx.save(); ctx.translate(W / 2, H * 0.23);
    drawAircraft3D(ctx, "pilots", pf.index, 118 * sc, 118 * sc, { facingUp: true, bank: 0, scale: sc, time: t, skinTint: Meta.skinDef().tint });
    ctx.restore();

    // Red Banner
    const { x, w } = panelBounds(W, H, sc);
    inkPanel(ctx, x, H * 0.34, w, 52 * sc, res.cleared ? PAL.RED : "#6b3848", 14 * sc, 3.5 * sc, 4 * sc);
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = "900 " + (22 * sc) + "px sans-serif";
    inkLabel(ctx, res.cleared ? "🎉 任務凱旋 · STAGE CLEAR!" : "💥 壯烈墜機 · MISSION OVER", W / 2, H * 0.34 + 26 * sc, PAL.SUN, PAL.INK, 4 * sc, w - 24 * sc);

    // Dark Chalkboard Report
    const cy = H * 0.42, ch = H * 0.38;
    inkPanel(ctx, x, cy, w, ch, "#22342a", 16 * sc, 4 * sc, 5 * sc);
    ctx.textAlign = "left"; ctx.font = "900 " + (16 * sc) + "px sans-serif"; ctx.fillStyle = PAL.PAPER;
    ctx.fillText("作戰得分：" + G.score + "   (抵達第 " + G.wave + " 波)", x + 18 * sc, cy + 28 * sc);
    ctx.fillStyle = PAL.SUN;
    ctx.fillText("戰果獎勵：+" + (res.bonusPts || 0) + " 積分 · +" + (res.starsEarned || 0) + " 星章 · 🌸" + G.pinks, x + 18 * sc, cy + 56 * sc);
    ctx.fillStyle = PAL.SUN;
    ctx.font = "900 " + (14 * sc) + "px sans-serif";
    ctx.fillText("評級 " + (res.rank || "C") + (res.deathLabel ? "  ·  " + res.deathLabel : ""), x + 18 * sc, cy + 78 * sc);

    if (res.criteria) {
      // Animated 3-Star Chalkboard Stamp-In
      const starY = cy + 108 * sc;
      for (let i = 0; i < 3; i++) {
        const sx = W / 2 + (i - 1) * 44 * sc;
        const earned = i < (res.stageStars || 0);
        const stLocal = uiAnim.resT - (0.18 + i * 0.34);
        const showEarned = earned && stLocal >= 0;
        const sScale = showEarned ? (stLocal < 0.14 ? 2.4 - (stLocal / 0.14) * 1.4 : 1.0) : 1.0;
        ctx.save(); ctx.translate(sx, starY); ctx.scale(sScale, sScale);
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.font = "900 " + (24 * sc) + "px sans-serif";
        inkLabel(ctx, showEarned ? "★" : "☆", 0, 0, showEarned ? PAL.SUN : "#55685d", PAL.INK, 3.5 * sc);
        ctx.restore();
      }
      ctx.textAlign = "left";
      ctx.font = "800 " + (12.5 * sc) + "px sans-serif";
      res.criteria.forEach((cr, idx) => {
        ctx.fillStyle = cr.ok ? "#8ef7b4" : "#b8bab5";
        ctx.fillText((cr.ok ? "☑ " : "☐ ") + cr.text, x + 18 * sc, cy + 138 * sc + idx * 21 * sc);
      });
      // Post-mission decrypted story epilogue panel
      const epCh = G.mode === "story" && res.cleared ? CHAPTERS[G.chapterId - 1] : null;
      if (epCh && epCh.epilogue) {
        const epY = cy + 184 * sc;
        const epH = Math.max(66 * sc, ch - (epY - cy) - 14 * sc);
        if (epH >= 52 * sc) {
          ctx.save();
          ctx.fillStyle = "rgba(8, 16, 28, 0.72)";
          ctx.strokeStyle = isCyber() ? "#00f5ff" : PAL.SUN;
          ctx.lineWidth = 2 * sc;
          roundRectPath(ctx, x + 14 * sc, epY, w - 28 * sc, epH, 10 * sc);
          ctx.fill(); ctx.stroke();
          ctx.fillStyle = isCyber() ? "#eafcff" : "#fff1c8";
          ctx.font = "800 " + (11.5 * sc) + "px sans-serif";
          ctx.textAlign = "left"; ctx.textBaseline = "middle";
          const epMaxW = w - 50 * sc;
          let erow = "", erows = [];
          for (const c of Array.from(epCh.epilogue)) {
            if (ctx.measureText(erow + c).width > epMaxW) { erows.push(erow); erow = c; }
            else erow += c;
          }
          if (erow) erows.push(erow);
          const lh = 17.5 * sc;
          const startY = epY + epH / 2 - ((erows.length - 1) * lh) / 2;
          erows.slice(0, 4).forEach((r, i) => ctx.fillText(r, x + 25 * sc, startY + i * lh));
          ctx.restore();
        }
      }
    } else {
      ctx.font = "800 " + (13.5 * sc) + "px sans-serif"; ctx.fillStyle = "#c9dbd1";
      ctx.fillText("最高歷史紀錄：" + Meta.highScore, x + 18 * sc, cy + 98 * sc);
      ctx.fillText("累計成就解鎖：" + Meta.unlockedAch.size + " / " + ACHIEVEMENTS.length, x + 18 * sc, cy + 128 * sc);
    }

    const shareY = H - 140 * sc;
    ui.resShare = { x, y: shareY, w, h: 44 * sc };
    inkPanel(ctx, ui.resShare.x, shareY, w, 44 * sc, "#7fe4ff", 12 * sc, 3 * sc, 3 * sc);
    ctx.textAlign = "center"; ctx.font = "900 " + (15 * sc) + "px sans-serif"; ctx.fillStyle = PAL.INK;
    ctx.fillText("📤 一鍵分享戰績卡", ui.resShare.x + w / 2, shareY + 22 * sc);

    const bY = H - 84 * sc, bw = (w - 12 * sc) / 2;
    ui.resReplay = { x, y: bY, w: bw, h: 48 * sc };
    ui.resMenu = { x: x + bw + 12 * sc, y: bY, w: bw, h: 48 * sc };
    inkPanel(ctx, ui.resReplay.x, bY, bw, 48 * sc, PAL.SUN, 12 * sc, 3 * sc, 4 * sc);
    inkPanel(ctx, ui.resMenu.x, bY, bw, 48 * sc, PAL.PAPER, 12 * sc, 3 * sc, 4 * sc);
    ctx.textAlign = "center"; ctx.font = "900 " + (16 * sc) + "px sans-serif"; ctx.fillStyle = PAL.INK;
    ctx.fillText("再次出擊 🚀", ui.resReplay.x + bw / 2, bY + 24 * sc);
    ctx.fillStyle = tInk();
    ctx.fillText("返回大廳 🏠", ui.resMenu.x + bw / 2, bY + 24 * sc);
  }

  function noteTutorialDrag() {
    ui.tutorialDrag = true;
  }

  function drawTutorial(ctx, W, H, sc) {
    const G = C.G, p = C.player;
    if (!p) return;
    if (ui.tutorialStep === 0 && ui.tutorialDrag) { ui.tutorialStep = 1; AudioSys.tutorialStep(); }
    if (ui.tutorialStep <= 1 && p.absorbing) { ui.tutorialStep = 2; AudioSys.tutorialStep(); }
    if (ui.tutorialStep <= 2 && G.pinks > 0) {
      ui.tutorialStep = 3;
      Meta.tutorialDone = true;
      Meta.save();
      AudioSys.tutorialStep();
    }
    if (Meta.tutorialDone || ui.tutorialStep >= 3) return;
    const steps = [
      { icon: "👆", title: "按住拖曳", sub: "移動王牌閃避彈幕" },
      { icon: "✋", title: "放開手指", sub: "進入慢動作並張開吸收渦流" },
      { icon: "🌸", title: "吸入粉紅彈", sub: "粉彈是補給，不會打傷你" },
    ];
    const st = steps[Math.min(2, ui.tutorialStep)];
    ctx.save();
    ctx.fillStyle = "rgba(8, 10, 20, 0.38)";
    ctx.fillRect(0, H * 0.52, W, 118 * sc);
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = "900 " + (28 * sc) + "px sans-serif";
    ctx.fillText(st.icon, W / 2, H * 0.52 + 28 * sc);
    ctx.font = "900 " + (18 * sc) + "px sans-serif";
    inkLabel(ctx, st.title, W / 2, H * 0.52 + 62 * sc, PAL.SUN, PAL.INK, 3.5 * sc);
    ctx.font = "800 " + (13 * sc) + "px sans-serif";
    inkLabel(ctx, st.sub, W / 2, H * 0.52 + 88 * sc, PAL.PAPER, PAL.INK, 3 * sc, W - 40 * sc);
    const skip = { x: W - 100 * sc, y: H * 0.52 + 8 * sc, w: 88 * sc, h: 32 * sc };
    ui.tutorialSkip = skip;
    inkPanel(ctx, skip.x, skip.y, skip.w, skip.h, PAL.SUN, 8 * sc, 2.4 * sc, 2 * sc);
    ctx.fillStyle = PAL.INK; ctx.font = "900 " + (13 * sc) + "px sans-serif";
    ctx.fillText("跳過 ▸", skip.x + skip.w / 2, skip.y + skip.h / 2);
    ctx.restore();
  }

  function renderUI(ctx, W, H, sc) {
    const st = C.G.state;
    if (st === "intro") drawIntro(ctx, W, H, sc);
    else if (st === "menu") drawMenu(ctx, W, H, sc);
    else if (st === "story") drawStory(ctx, W, H, sc);
    else if (st === "cutscene") drawCutscene(ctx, W, H, sc);
    else if (st === "hangar") drawHangar(ctx, W, H, sc);
    else if (st === "shop") drawShop(ctx, W, H, sc);
    else if (st === "achievements") drawAch(ctx, W, H, sc);
    else if (st === "playing") drawHUD(ctx, W, H, sc);
    else if (st === "levelup") { drawHUD(ctx, W, H, sc); drawDraft(ctx, W, H, sc); }
    else if (st === "wheel") { drawHUD(ctx, W, H, sc); drawWheel(ctx, W, H, sc); }
    else if (st === "paused") { drawHUD(ctx, W, H, sc); drawPaused(ctx, W, H, sc); }
    else if (st === "results") drawResults(ctx, W, H, sc);

    // Achievement / Purchase Toast Pill at top
    const nextTq = !ui.notice && Meta.toastQueue.length ? Meta.toastQueue.shift() : null;
    if (nextTq) {
      const txt = typeof nextTq === "string" ? nextTq : ("🏆 解鎖成就：" + nextTq.title + " (+" + nextTq.pts + " 積分)");
      ui.notice = { txt, col: PAL.SUN, t: 2.5 };
    }
    if (ui.notice) {
      ctx.save(); ctx.textAlign = "center"; ctx.textBaseline = "middle";
      const box = FEEL ? FEEL.toastBox(st, W, H, sc) : { x: W / 2 - 155 * sc, y: 14 * sc, w: 310 * sc, h: 34 * sc };
      inkPanel(ctx, box.x, box.y, box.w, box.h, ui.notice.col || PAL.SUN, 12 * sc, 2.5 * sc, 3 * sc);
      ctx.font = "900 " + (12 * sc) + "px sans-serif"; ctx.fillStyle = PAL.INK;
      ctx.fillText(ui.notice.txt, W / 2, box.y + box.h / 2);
      ctx.restore();
    }
    drawUiFx(ctx);

    // Vintage 1930s Iris / Ink Wipe Screen Transition
    if (uiAnim.transT > 0) {
      const k = clamp(uiAnim.transT / 0.24, 0, 1);
      ctx.save();
      ctx.strokeStyle = PAL.INK;
      ctx.lineWidth = Math.max(W, H) * k * 0.55;
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, Math.max(W, H) * (1 - k * 0.35), 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
  }

  function completePurchase(item) {
    if (item.type === "skin") {
      Meta.skins.add(item.s.id);
      Meta.equippedSkin = item.s.id;
      Meta.incStat("purchases", 1);
      Meta.save(); Meta.checkAch();
      showNotice("✨ 已購買並裝備：" + item.s.name, PAL.PINK);
    } else if (item.type === "bundle") {
      const b = item.b;
      Meta.points += b.pts || 0;
      Meta.stars += b.stars || 0;
      if (b.skinId) { Meta.skins.add(b.skinId); Meta.equippedSkin = b.skinId; }
      if (b.kind !== "paid") Meta.bundlesClaimed.add(b.id);
      Meta.incStat("purchases", 1);
      Meta.save(); Meta.checkAch();
      showNotice("🎁 已開啟禮包：" + b.name, PAL.SUN);
    }
  }

  function handleTap(px, py) {
    AudioSys.init(); AudioSys.wake();
    const G = C.G;

    if (hitRect(ui.navTheme, px, py) && !["playing", "levelup", "wheel", "paused", "intro", "cutscene", "results"].includes(G.state)) {
      const next = Meta.toggleTheme();
      showNotice(next === "cyber" ? "⚡ 已切換：賽博霓虹主題" : "🕰️ 已切換：復古發條主題", next === "cyber" ? "#7fe4ff" : PAL.SUN);
      AudioSys.uiClick("confirm"); spawnUiFx(px, py, "confirm"); return true;
    }

    if (hitRect(ui.navMute, px, py) && !["playing", "levelup", "wheel", "paused", "intro", "cutscene", "results"].includes(G.state)) {
      AudioSys.setMuted(!AudioSys.muted); AudioSys.uiClick("tap"); spawnUiFx(px, py, "tap"); return true;
    }

    if (G.state === "intro") {
      if (hitRect(ui.introSkip, px, py) || true) {
        G.state = "menu"; AudioSys.uiClick("confirm"); spawnUiFx(px, py, "confirm"); return true;
      }
    }

    if (G.state === "cutscene") {
      if (hitRect(ui.cutSkip, px, py)) {
        AudioSys.uiClick("confirm"); spawnUiFx(px, py, "confirm");
        C.startRun("story", G.chapterId, true); return true;
      }
      if (hitRect(ui.cutNext, px, py) || true) {
        const cs = G.cutscene;
        AudioSys.uiClick("tap"); spawnUiFx(px, py, "tap");
        if (cs.idx < cs.ch.lines.length - 1) { cs.idx++; cs.t = 0; AudioSys.comicPanel(); }
        else C.startRun("story", G.chapterId, true);
        return true;
      }
    }

    // Shop payment confirmation modal takes priority
    if (G.state === "shop" && ui.payModal) {
      if (hitRect(ui.modalConfirm, px, py)) {
        completePurchase(ui.payModal.item);
        ui.payModal = null;
        AudioSys.uiClick("buy"); spawnUiFx(px, py, "buy"); return true;
      }
      if (hitRect(ui.modalCancel, px, py)) {
        ui.payModal = null;
        AudioSys.uiClick("tap"); spawnUiFx(px, py, "tap"); return true;
      }
      return true;
    }

    // Bottom Navigation Tabs
    if (["menu", "story", "hangar", "shop", "achievements"].includes(G.state)) {
      const nav = [[ui.navMenu, "menu", "navMenu"], [ui.navStory, "story", "navStory"], [ui.navHangar, "hangar", "navHangar"], [ui.navShop, "shop", "navShop"], [ui.navAch, "achievements", "navAch"]];
      for (const [rec, st, bk] of nav) {
        if (hitRect(rec, px, py)) {
          pressBtn(bk);
          G.state = st; AudioSys.uiBounce(); spawnUiFx(px, py, "tap"); return true;
        }
      }
    }

    if (G.state === "menu") {
      if (hitRect(ui.menuPatrol, px, py)) {
        const got = Meta.claimPatrol();
        if (got > 0) {
          showNotice("☁️ 領取巡邏補貼 +" + got + " 積分！", PAL.SUN);
          spawnFlyCoins(px, py, 9, true);
          AudioSys.uiClick("buy"); spawnUiFx(px, py, "buy");
        } else { showNotice("雲海巡邏尚在累積中…", PAL.CARD); AudioSys.uiClick("denied"); spawnUiFx(px, py, "tap"); }
        return true;
      }
      if (hitRect(ui.menuStory, px, py)) {
        pressBtn("menuStory"); G.state = "story"; AudioSys.uiClick("confirm"); spawnUiFx(px, py, "confirm"); return true;
      }
      if (hitRect(ui.menuChallenge, px, py)) {
        pressBtn("menuChallenge"); AudioSys.uiClick("confirm"); spawnUiFx(px, py, "confirm"); C.startRun("challenge", 1, true); return true;
      }
      if (hitRect(ui.menuDaily, px, py)) {
        pressBtn("menuDaily"); AudioSys.uiClick("confirm"); spawnUiFx(px, py, "confirm"); C.startRun("daily", 1, true); return true;
      }
    }

    if (G.state === "story") {
      for (const n of ui.chapNodes) {
        if (hitRect(n, px, py)) {
          ui.selectedChapter = n.id; AudioSys.uiClick("tap"); spawnUiFx(px, py, "tap"); return true;
        }
      }
      if (hitRect(ui.storyPlay, px, py)) {
        if (ui.storyPlay.unlocked) {
          AudioSys.uiClick("confirm"); spawnUiFx(px, py, "confirm");
          C.startRun("story", ui.selectedChapter, false);
        } else {
          showNotice("🔒 請先通關前一章節！", PAL.RED); AudioSys.uiClick("denied");
        }
        return true;
      }
    }

    if (G.state === "hangar") {
      for (const c of ui.pilotCards) {
        if (hitRect(c, px, py)) {
          ui.hangarPilot = c.id;
          if (Meta.pilots.has(c.id)) { Meta.selectedPilot = c.id; Meta.save(); }
          AudioSys.uiClick("tap"); spawnUiFx(px, py, "tap"); return true;
        }
      }
      if (hitRect(ui.skinPrev, px, py)) {
        ui.skinPage = Math.max(0, (ui.skinPage || 0) - 1);
        AudioSys.uiClick("tap"); spawnUiFx(px, py, "tap"); return true;
      }
      if (hitRect(ui.skinNext, px, py)) {
        const ownedCount = SKINS.filter((s) => Meta.skins.has(s.id)).length;
        const pages = Math.max(1, Math.ceil(ownedCount / 6));
        ui.skinPage = Math.min(pages - 1, (ui.skinPage || 0) + 1);
        AudioSys.uiClick("tap"); spawnUiFx(px, py, "tap"); return true;
      }
      for (const s of ui.skinPills) {
        if (hitRect(s, px, py)) {
          Meta.equippedSkin = s.id; Meta.save();
          showNotice("🎨 已切換塗裝", PAL.SUN); AudioSys.uiClick("confirm"); spawnUiFx(px, py, "confirm"); return true;
        }
      }
      if (hitRect(ui.pilotAction, px, py)) {
        const res = Meta.buyOrUpgradePilot(ui.pilotAction.pid);
        if (res === "unlock") {
          showNotice("✈️ 招募王牌成功！", PAL.SUN);
          AudioSys.uiClick("buy"); spawnUiFx(px, py, "buy");
        } else if (res === "upgrade") {
          showNotice("⬆️ 王牌強化至 Lv." + Meta.pilotLevel(ui.pilotAction.pid), PAL.SUN);
          AudioSys.uiClick("buy"); spawnUiFx(px, py, "buy");
        } else {
          showNotice("積分不足或已滿級！", PAL.RED); AudioSys.uiClick("denied");
        }
        return true;
      }
    }

    if (G.state === "shop") {
      for (const t of ui.shopTabs) {
        if (hitRect(t, px, py)) { ui.shopTab = t.idx; ui.shopPage = 0; AudioSys.uiClick("tap"); spawnUiFx(px, py, "tap"); return true; }
      }
      if (hitRect(ui.shopPrev, px, py)) { ui.shopPage = Math.max(0, ui.shopPage - 1); AudioSys.uiClick("tap"); spawnUiFx(px, py, "tap"); return true; }
      if (hitRect(ui.shopNext, px, py)) { ui.shopPage++; AudioSys.uiClick("tap"); spawnUiFx(px, py, "tap"); return true; }
      for (const row of ui.shopItems) {
        if (hitRect(row, px, py)) {
          const it = row.item;
          if (it.type === "skin") {
            const s = it.s;
            if (Meta.skins.has(s.id)) {
              Meta.equippedSkin = s.id; Meta.save();
              showNotice("✨ 已裝備：" + s.name, PAL.CYAN); AudioSys.uiClick("confirm"); spawnUiFx(px, py, "confirm");
            } else if (s.tier === "premium") {
              ui.payModal = { title: "限定塗裝【" + s.name + "】", priceNT: s.priceNT, item: it };
              AudioSys.uiClick("tap"); spawnUiFx(px, py, "tap");
            } else if (Meta.points >= s.cost) {
              Meta.points -= s.cost; completePurchase(it);
              AudioSys.uiClick("buy"); spawnUiFx(px, py, "buy");
            } else {
              showNotice("💰 積分不足！(需 " + s.cost + ")", PAL.RED); AudioSys.uiClick("denied");
            }
          } else {
            const b = it.b;
            const today = new Date().toISOString().slice(0, 10);
            const claimed = b.kind === "daily" ? Meta.dailyClaimDate === today : (b.kind !== "paid" && Meta.bundlesClaimed.has(b.id));
            if (claimed) { showNotice("已領取過囉！", PAL.CARD); AudioSys.uiClick("denied"); return true; }
            if (b.kind === "free") { completePurchase(it); AudioSys.uiClick("buy"); spawnUiFx(px, py, "buy"); }
            else if (b.kind === "daily") { Meta.dailyClaimDate = today; completePurchase(it); AudioSys.uiClick("buy"); spawnUiFx(px, py, "buy"); }
            else if (b.kind === "stars") {
              if (Meta.stars >= b.costStars) { Meta.stars -= b.costStars; completePurchase(it); AudioSys.uiClick("buy"); spawnUiFx(px, py, "buy"); }
              else { showNotice("⭐ 星章不足！", PAL.RED); AudioSys.uiClick("denied"); }
            } else if (b.kind === "paid") {
              ui.payModal = { title: b.name, priceNT: b.priceNT, item: it };
              AudioSys.uiClick("tap"); spawnUiFx(px, py, "tap");
            }
          }
          return true;
        }
      }
    }

    if (G.state === "achievements") {
      for (const c of ui.achCats) {
        if (hitRect(c, px, py)) { ui.achCat = c.cat; ui.achPage = 0; AudioSys.uiClick("tap"); spawnUiFx(px, py, "tap"); return true; }
      }
      if (hitRect(ui.achPrev, px, py)) { ui.achPage = Math.max(0, ui.achPage - 1); AudioSys.uiClick("tap"); spawnUiFx(px, py, "tap"); return true; }
      if (hitRect(ui.achNext, px, py)) { ui.achPage++; AudioSys.uiClick("tap"); spawnUiFx(px, py, "tap"); return true; }
    }

    if (G.state === "playing") {
      if (!Meta.tutorialDone && hitRect(ui.tutorialSkip, px, py)) {
        Meta.tutorialDone = true; Meta.save(); ui.tutorialStep = 3;
        AudioSys.uiClick("tap"); return true;
      }
      if (hitRect(buttons.pause, px, py)) { G.state = "paused"; Meta.flush(); AudioSys.uiClick("tap"); spawnUiFx(px, py, "tap"); return true; }
      if (hitRect(buttons.mute, px, py)) { AudioSys.setMuted(!AudioSys.muted); AudioSys.uiClick("tap"); spawnUiFx(px, py, "tap"); return true; }
      if (hitRect(buttons.bomb, px, py)) { C.useBomb(); spawnUiFx(px, py, "confirm"); return true; }
      if (hitRect(buttons.switchBtn, px, py)) { C.triggerSwitch(); spawnUiFx(px, py, "confirm"); return true; }
      if (hitRect(buttons.ult, px, py)) { C.triggerUlt(); spawnUiFx(px, py, "confirm"); return true; }
      return false;
    }

    if (G.state === "levelup") {
      for (const c of ui.draftCards) {
        if (hitRect(c, px, py)) { C.pickDraft(c.idx); spawnUiFx(px, py, "confirm"); return true; }
      }
      if (hitRect(ui.draftReroll, px, py)) { C.rerollDraft(); spawnUiFx(px, py, "tap"); return true; }
      return true;
    }

    if (G.state === "wheel") {
      if (hitRect(ui.wheelBtn, px, py)) {
        C.spinOrCollectWheel(true);
        AudioSys.uiClick("confirm"); spawnUiFx(px, py, "confirm"); return true;
      }
      return true;
    }

    if (G.state === "paused") {
      if (hitRect(ui.pauseResume, px, py)) { G.state = "playing"; AudioSys.uiClick("confirm"); spawnUiFx(px, py, "confirm"); return true; }
      if (hitRect(ui.pauseQuit, px, py)) { C.finishRun(false); AudioSys.uiClick("tap"); spawnUiFx(px, py, "tap"); return true; }
      return true;
    }

    if (G.state === "results") {
      if (hitRect(ui.resShare, px, py)) {
        AudioSys.uiClick("confirm"); spawnUiFx(px, py, "confirm");
        if (SHARE) {
          const payload = SHARE.payloadFromRun(G, Meta, window.CA_DATA.BOSSES, window.CA_DATA.CHAPTERS);
          Promise.resolve(SHARE.shareRun(payload)).then((r) => {
            if (r && r.ok) AudioSys.shareOk();
            showNotice(r && r.ok ? "戰績卡已準備分享" : "已改為下載戰績卡", PAL.SUN);
          }).catch(() => showNotice("分享失敗，請改下載", PAL.RED));
        }
        return true;
      }
      if (hitRect(ui.resReplay, px, py)) { AudioSys.uiClick("confirm"); spawnUiFx(px, py, "confirm"); C.startRun(G.mode, G.chapterId, G.mode === "story" || G.mode === "daily"); return true; }
      if (hitRect(ui.resMenu, px, py)) { G.state = "menu"; AudioSys.uiClick("tap"); spawnUiFx(px, py, "tap"); return true; }
    }
    return false;
  }

  window.CA_UI = {
    ui, buttons, uiFx, spawnUiFx, updateUiFx, drawUiFx, showNotice, layoutButtons, renderUI, handleTap, noteTutorialDrag,
  };
})();
