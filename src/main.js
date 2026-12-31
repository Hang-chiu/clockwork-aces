(() => {
  "use strict";
  const { AudioSys } = window.CA_AUDIO;
  const { drawSkyBackdrop } = window.CA_ART;
  const { CHAPTERS, Meta } = window.CA_DATA;
  const C = window.CA_COMBAT;
  const PX = window.CA_PIXI || null;
  const UI = window.CA_UI;
  const FEEL = window.CA_FEEL || null;
  const PERF = window.CA_PERF || null;

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d", { alpha: true });
  const pixiCanvas = typeof document !== "undefined" ? document.getElementById("pixi-world") : null;
  if (PX && pixiCanvas) PX.init(pixiCanvas);
  const keys = Object.create(null);
  const pointers = new Map();
  let lastDrag = null;
  let W = 430, H = 860, dpr = 1, lastT = 0, acc = 0, lastQuality = "high";

  function resize() {
    const cap = PERF ? PERF.dprCap() : 2;
    dpr = Math.min(window.devicePixelRatio || 1, cap);
    W = window.innerWidth || 430;
    H = window.innerHeight || 860;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    C.setViewport(W, H);
    if (PX) {
      PX.resize(W, H, C.sc);
      if (typeof PX.setQuality === "function") PX.setQuality(PERF ? PERF.state.quality : "high");
    }
    UI.layoutButtons(W, H, C.sc);
  }

  function updateFrame(dt) {
    const d = Math.min(0.05, Math.max(0.001, dt));
    const G = C.G;
    UI.updateUiFx(d);
    if (typeof Meta.noteFrame === "function") Meta.noteFrame(d);

    const vol = G.state === "playing" ? 1.0 : (G.state === "paused" || G.state === "results" || G.state === "levelup" || G.state === "wheel") ? 0.32 : G.state === "intro" ? 0.42 : 0.65;
    AudioSys.syncScene(vol);

    if (G.bulletTimeT > 0) G.bulletTimeT = Math.max(0, G.bulletTimeT - d);
    if (G.bulletTimeCd > 0) G.bulletTimeCd = Math.max(0, G.bulletTimeCd - d);
    const btSlow = G.bulletTimeT > 0 ? 0.62 : 1;
    const slow = Math.min(PX && PX.cam ? PX.cam.slowMo : 1, btSlow);
    const playDt = d * (G.state === "playing" ? slow : 1);

    if (G.state === "intro") {
      G.introT += d;
      if (G.introT >= 4.2) G.state = "menu";
    } else if (G.state === "playing") {
      C.updatePlaying(playDt, keys, pointers);
    } else if (G.state === "wheel") {
      C.updateWheel(d);
    } else if (G.state === "cutscene" && G.cutscene) {
      G.cutscene.t += d;
    }

    if (PX) PX.updateAndRender(d, playDt);
  }

  function renderFrame() {
    const G = C.G;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (["playing", "paused", "levelup", "wheel"].includes(G.state)) {
      const cam = PX ? PX.cam : null;
      const shx = cam ? cam.shakeX : (G.shake > 0 ? (Math.random() - 0.5) * G.shake : 0);
      const shy = cam ? cam.shakeY : (G.shake > 0 ? (Math.random() - 0.5) * G.shake : 0);
      const zoom = cam ? cam.zoom : 1;
      const px = W * (cam ? cam.fx : 0.5), py = H * (cam ? cam.fy : 0.5);
      ctx.save();
      ctx.translate(px + shx, py + shy);
      ctx.scale(zoom, zoom);
      ctx.translate(-px, -py);
      if (PX && PX.active) {
        C.renderWorld(ctx, true);
      } else {
        const ch = CHAPTERS[(G.chapterId || 1) - 1] || CHAPTERS[0];
        drawSkyBackdrop(ctx, W, H, G.time, G.skyY, ch.bg);
        C.renderWorld(ctx, false);
      }
      if (PX) PX.render2DOverlays(ctx);
      ctx.restore();
      if (G.flash > 0) {
        ctx.fillStyle = "rgba(" + G.flashColor + "," + Math.min(0.65, G.flash) + ")";
        ctx.fillRect(0, 0, W, H);
      }
    }
    UI.renderUI(ctx, W, H, C.sc);
    ctx.restore();
  }

  function getPt(e) {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function onDown(x, y, id = 1) {
    AudioSys.init(); AudioSys.wake();
    const consumed = UI.handleTap(x, y);
    if (consumed) return true;
    if (C.G.state === "playing" && C.player) {
      pointers.set(id, { x, y });
      lastDrag = { id, x, y };
      C.player.hasDragged = true;
    }
    return false;
  }

  function onMove(x, y, id = 1) {
    if (!pointers.has(id) || C.G.state !== "playing" || !C.player) return;
    const prev = pointers.get(id);
    const dx = x - prev.x, dy = y - prev.y;
    C.player.x += dx;
    C.player.y += dy;
    if (FEEL) FEEL.clampPlayer(C.player, W, H, C.sc);
    else {
      C.player.x = Math.max(26 * C.sc, Math.min(W - 26 * C.sc, C.player.x));
      C.player.y = Math.max(70 * C.sc, Math.min(H - 122 * C.sc, C.player.y));
    }
    if (UI.noteTutorialDrag) UI.noteTutorialDrag();
    pointers.set(id, { x, y });
    lastDrag = { id, x, y };
  }

  function onUp(id = 1) {
    pointers.delete(id);
    if (lastDrag && lastDrag.id === id) lastDrag = null;
  }

  canvas.addEventListener("pointerdown", (e) => {
    const pt = getPt(e);
    canvas.setPointerCapture?.(e.pointerId);
    onDown(pt.x, pt.y, e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    const pt = getPt(e);
    onMove(pt.x, pt.y, e.pointerId);
  });
  canvas.addEventListener("pointerup", (e) => onUp(e.pointerId));
  canvas.addEventListener("pointercancel", (e) => onUp(e.pointerId));

  window.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    keys[k] = true;
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
    AudioSys.init(); AudioSys.wake();
    const G = C.G;
    if (k === "m") AudioSys.setMuted(!AudioSys.muted);
    if ((k === "p" || k === "escape") && G.state === "playing") { G.state = "paused"; Meta.flush(); }
    else if ((k === "p" || k === "escape") && G.state === "paused") G.state = "playing";
    else if (k === "e" && G.state === "playing") C.triggerSwitch();
    else if (k === "b" && G.state === "playing") C.useBomb();
    else if ((k === "q" || k === "c") && G.state === "playing") C.triggerUlt();
  });
  window.addEventListener("keyup", (e) => { keys[e.key.toLowerCase()] = false; });
  window.addEventListener("resize", resize);
  const flushMeta = () => { if (Meta && typeof Meta.flush === "function") Meta.flush(); };
  window.addEventListener("pagehide", flushMeta);
  if (typeof document !== "undefined" && document.addEventListener) {
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) flushMeta();
    });
  }

  resize();

  function tick(ts) {
    const raw = lastT ? (ts - lastT) / 1000 : 1 / 60;
    lastT = ts;
    if (PERF) {
      PERF.noteFrame(raw);
      if (PERF.state.quality !== lastQuality) {
        lastQuality = PERF.state.quality;
        resize();
      }
      const stepped = PERF.consume(acc, raw);
      acc = stepped.acc;
      for (let i = 0; i < stepped.steps; i++) updateFrame(stepped.step);
    } else {
      updateFrame(Math.min(0.05, Math.max(0.001, raw)));
    }
    renderFrame();
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  if (typeof window !== "undefined") {
    window.__ca = {
      DATA: window.CA_DATA, AUDIO: AudioSys, ART: window.CA_ART, COMBAT: C, PIXI: PX, UI,
      updateFrame, renderFrame, onDown, onMove, onUp, resize, PERF, FEEL,
    };
  }
})();
