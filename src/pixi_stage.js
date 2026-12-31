(() => {
  "use strict";
  const { PAL, CHAPTERS, Meta } = window.CA_DATA;
  const { imgs, ready } = window.CA_ART;
  const C = window.CA_COMBAT;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.random() * (b - a);

  function hexNum(css, fallback = 0xffd34d) {
    if (!css || typeof css !== "string") return fallback;
    const h = css.trim().replace("#", "");
    const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h.slice(0, 6), 16);
    return Number.isFinite(n) ? n : fallback;
  }

  // Camera + Hit-Feel + Slow-Mo state shared with main.js
  const cam = {
    zoom: 1,
    targetZoom: 1,
    fx: 0.5,
    fy: 0.5,
    targetFx: 0.5,
    targetFy: 0.5,
    shake: 0,
    shakeX: 0,
    shakeY: 0,
    slowMo: 1,
    slowT: 0,
    bossIntroT: 0,
    glitchT: 0,
  };

  // Floating comic damage numbers & screen-space bar-shatter shards (rendered crisp on 2D overlay canvas)
  const dmgNums = [];
  const barShards = [];
  const chainBooms = [];

  let app = null;
  let active = false;
  let W = 430, H = 860, sc = 1;

  // Scene hierarchy
  let root = null;
  let bgLayer = null;
  let shadowLayer = null;
  let trailLayer = null;
  let actorLayer = null;
  let bulletLayer = null;
  let vfxLayer = null;
  let fgCloudLayer = null;

  // Procedural multi-frame texture atlases (generated cleanly once)
  const fxTex = {
    boomFrames: [],
    sparkFrames: [],
    gearTex: null,
    cloudTex: null,
    wispTex: null,
    islandTex: null,
    glowDot: null,
    pBulletBrass: null,
    pBulletFlame: null,
    pBulletPlasma: null,
    pBulletRocket: null,
    pBulletCyberPulse: null,
    pBulletCyberBeam: null,
    pBulletCyberOvercharge: null,
    pBulletCyberMissile: null,
    eFireball: null,
    eNeedle: null,
    eGear: null,
    ePinkOrb: null,
    heartTex: null,
    starTex: null,
    ironBombTex: null,
    muzzleTex: null,
    muzzleCyberTex: null,
    ringTex: null,
  };

  const cellTexCache = { pilots: [], enemies: [], bosses: [] };
  let skyTex = null;
  let skyTexKey = "";
  let skySpriteA = null, skySpriteB = null;
  let cyberGridTex = null, cyberGridSprite = null;
  const bgIslands = [];
  const bgGears = [];
  const midClouds = [];
  const fgWisps = [];

  const enemyRigs = new Map();
  let playerRig = null;
  let partnerRig = null;
  const wingRigs = [];
  const bulletPool = [];
  const ebulletPool = [];
  const bombPool = [];
  const reticlePool = [];
  const vfxSprites = [];
  const debrisList = [];
  const ghostList = [];
  let flashFilter = null;
  let bossGlowFilter = null;
  let afterimageCd = 0;

  function makeCanvasTex(w, h, drawFn) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const g = c.getContext("2d");
    drawFn(g, w, h);
    return PIXI.Texture.from(c);
  }

  function buildProceduralTextures() {
    // 1. 8-frame 1930s Cuphead-style Cartoon Explosion
    fxTex.boomFrames = [];
    for (let f = 0; f < 8; f++) {
      const p = f / 7;
      fxTex.boomFrames.push(makeCanvasTex(160, 160, (g, w, h) => {
        const cx = w / 2, cy = h / 2;
        g.save();
        g.translate(cx, cy);
        if (f <= 2) {
          const pts = 12;
          const outer = 32 + f * 20;
          const inner = outer * 0.52;
          g.fillStyle = f === 0 ? "#fffef0" : f === 1 ? "#ffe066" : "#ff8744";
          g.strokeStyle = "#1b110c";
          g.lineWidth = 4;
          g.beginPath();
          for (let i = 0; i < pts * 2; i++) {
            const a = (i / (pts * 2)) * TAU + f * 0.2;
            const r = i % 2 === 0 ? outer : inner;
            if (i === 0) g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
            else g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          }
          g.closePath(); g.fill(); g.stroke();
          g.fillStyle = "#ffffff";
          g.beginPath(); g.arc(0, 0, outer * 0.42, 0, TAU); g.fill();
        }
        if (f >= 2) {
          const puffs = 7;
          const dist = 16 + (p - 0.2) * 46;
          const puffR = Math.max(4, (1 - p * 0.72) * 26);
          g.globalAlpha = clamp(1.2 - p * 1.05, 0, 1);
          for (let i = 0; i < puffs; i++) {
            const a = (i / puffs) * TAU + 0.35;
            const px = Math.cos(a) * dist, py = Math.sin(a) * dist;
            g.fillStyle = f <= 4 ? "#f7d486" : "#efe2c6";
            g.strokeStyle = "#1b110c";
            g.lineWidth = 3;
            g.beginPath(); g.arc(px, py, puffR, 0, TAU); g.fill(); g.stroke();
          }
          if (f <= 4) {
            g.fillStyle = "#ff7844";
            g.beginPath(); g.arc(0, 0, Math.max(4, (0.75 - p) * 38), 0, TAU); g.fill();
          }
        }
        g.restore();
      }));
    }

    // 2. 5-frame Impact Hit Spark Starburst
    fxTex.sparkFrames = [];
    for (let f = 0; f < 5; f++) {
      const p = f / 4;
      fxTex.sparkFrames.push(makeCanvasTex(96, 96, (g, w, h) => {
        g.save(); g.translate(w / 2, h / 2);
        g.globalAlpha = 1 - p * 0.82;
        const rOut = 14 + p * 30;
        const rIn = rOut * (0.35 + p * 0.25);
        g.fillStyle = f < 2 ? "#ffffff" : "#ffe066";
        g.strokeStyle = "#1b110c"; g.lineWidth = 2.5;
        g.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU + f * 0.28;
          const r = i % 2 === 0 ? rOut : rIn;
          if (i === 0) g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        g.closePath(); g.fill(); g.stroke();
        g.restore();
      }));
    }

    // 3. Brass Clockwork Gear
    fxTex.gearTex = makeCanvasTex(96, 96, (g, w, h) => {
      g.save(); g.translate(w / 2, h / 2);
      const teeth = 10;
      g.fillStyle = "#d9a441"; g.strokeStyle = "#1b110c"; g.lineWidth = 3.5;
      g.beginPath();
      for (let i = 0; i < teeth * 2; i++) {
        const a = (i / (teeth * 2)) * TAU;
        const r = i % 2 === 0 ? 41 : 32;
        if (i === 0) g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      g.closePath(); g.fill(); g.stroke();
      g.fillStyle = "#a37024";
      g.beginPath(); g.arc(0, 0, 22, 0, TAU); g.fill(); g.stroke();
      g.globalCompositeOperation = "destination-out";
      g.beginPath(); g.arc(0, 0, 11, 0, TAU); g.fill();
      g.restore();
    });

    // 4. Fluffy 1930s Cartoon Cloud Bank
    fxTex.cloudTex = makeCanvasTex(220, 110, (g) => {
      g.fillStyle = "#f9eed4";
      g.strokeStyle = "rgba(42, 30, 22, 0.35)";
      g.lineWidth = 3;
      const blobs = [[62, 62, 34], [104, 48, 42], [148, 58, 34], [84, 70, 30], [130, 70, 30]];
      g.beginPath();
      for (const [bx, by, br] of blobs) { g.moveTo(bx + br, by); g.arc(bx, by, br, 0, TAU); }
      g.fill();
      g.fillStyle = "rgba(255, 253, 245, 0.65)";
      g.beginPath(); g.arc(102, 40, 28, 0, TAU); g.fill();
    });

    // 5. Fast Foreground Speed Cloud Wisp
    fxTex.wispTex = makeCanvasTex(180, 70, (g) => {
      const gr = g.createRadialGradient(90, 35, 6, 90, 35, 84);
      gr.addColorStop(0, "rgba(255, 250, 236, 0.42)");
      gr.addColorStop(1, "rgba(255, 250, 236, 0)");
      g.fillStyle = gr;
      g.fillRect(0, 0, 180, 70);
    });

    // 6. Distant Floating Clockwork Island Silhouette
    fxTex.islandTex = makeCanvasTex(220, 140, (g) => {
      g.save();
      g.fillStyle = "#5a4b44"; g.strokeStyle = "rgba(27,17,12,0.45)"; g.lineWidth = 3;
      g.beginPath(); g.moveTo(28, 62); g.lineTo(192, 62); g.lineTo(148, 126); g.lineTo(108, 114); g.lineTo(74, 132); g.closePath();
      g.fill(); g.stroke();
      g.fillStyle = "#6c9c6b";
      g.beginPath(); g.ellipse(110, 62, 86, 22, 0, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = "#8a7a68";
      g.fillRect(94, 24, 32, 34);
      g.fillStyle = "#c95b42";
      g.beginPath(); g.moveTo(88, 26); g.lineTo(110, 4); g.lineTo(132, 26); g.closePath(); g.fill();
      g.restore();
    });

    // 7. Soft Radial Glow Dot
    fxTex.glowDot = makeCanvasTex(64, 64, (g) => {
      const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30);
      gr.addColorStop(0, "rgba(255, 255, 255, 1)");
      gr.addColorStop(0.35, "rgba(255, 240, 190, 0.65)");
      gr.addColorStop(1, "rgba(255, 200, 100, 0)");
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    });

    // 8A. Player Brass-Copper Armor-Piercing Shell (with metallic band + tail flame)
    fxTex.pBulletBrass = makeCanvasTex(44, 84, (g) => {
      g.save(); g.translate(22, 42);
      const fl = g.createLinearGradient(0, 8, 0, 38);
      fl.addColorStop(0, "rgba(255,250,210,0.95)");
      fl.addColorStop(0.5, "rgba(255,155,48,0.85)");
      fl.addColorStop(1, "rgba(255,80,20,0)");
      g.fillStyle = fl;
      g.beginPath(); g.moveTo(-6, 10); g.lineTo(0, 38); g.lineTo(6, 10); g.closePath(); g.fill();
      const body = g.createLinearGradient(-9, 0, 9, 0);
      body.addColorStop(0, "#8f5414"); body.addColorStop(0.35, "#ffe484"); body.addColorStop(0.75, "#e39a2b"); body.addColorStop(1, "#5c3308");
      g.fillStyle = body; g.strokeStyle = "#1b110c"; g.lineWidth = 2.6;
      g.beginPath();
      g.moveTo(0, -34); g.quadraticCurveTo(9, -18, 9, 10); g.lineTo(-9, 10); g.quadraticCurveTo(-9, -18, 0, -34);
      g.closePath(); g.fill(); g.stroke();
      // Steel driving band + glossy specular stripe
      g.fillStyle = "#c9d4dc"; g.fillRect(-7.5, -3, 15, 5);
      g.fillStyle = "rgba(255,255,255,0.85)";
      g.beginPath(); g.ellipse(-3, -12, 2.1, 11, 0, 0, TAU); g.fill();
      g.restore();
    });

    // 8B. Player Incandescent Flame Tongue
    fxTex.pBulletFlame = makeCanvasTex(44, 84, (g) => {
      g.save(); g.translate(22, 42);
      const og = g.createLinearGradient(0, -34, 0, 38);
      og.addColorStop(0, "#fff8d6"); og.addColorStop(0.4, "#ff9933"); og.addColorStop(0.8, "#e63b1c"); og.addColorStop(1, "rgba(230,59,28,0)");
      g.fillStyle = og;
      g.beginPath();
      g.moveTo(0, -34);
      g.bezierCurveTo(15, -14, 14, 12, 0, 38);
      g.bezierCurveTo(-14, 12, -15, -14, 0, -34);
      g.closePath(); g.fill();
      g.fillStyle = "#ffffff";
      g.beginPath(); g.ellipse(0, -8, 4.5, 16, 0, 0, TAU); g.fill();
      g.restore();
    });

    // 8C. Player Crystalline Plasma Spear
    fxTex.pBulletPlasma = makeCanvasTex(44, 84, (g) => {
      g.save(); g.translate(22, 42);
      const gl = g.createRadialGradient(0, -4, 3, 0, -4, 24);
      gl.addColorStop(0, "rgba(180,255,255,0.95)"); gl.addColorStop(0.55, "rgba(92,225,255,0.45)"); gl.addColorStop(1, "rgba(92,225,255,0)");
      g.fillStyle = gl; g.fillRect(-22, -38, 44, 76);
      g.fillStyle = "#7fe4ff"; g.strokeStyle = "#143d52"; g.lineWidth = 2.4;
      g.beginPath(); g.moveTo(0, -34); g.lineTo(9, -6); g.lineTo(0, 26); g.lineTo(-9, -6); g.closePath();
      g.fill(); g.stroke();
      g.fillStyle = "#ffffff";
      g.beginPath(); g.moveTo(0, -28); g.lineTo(4, -6); g.lineTo(0, 14); g.lineTo(-4, -6); g.closePath(); g.fill();
      g.restore();
    });

    // 8D. Player 1930s Striped Cartoon Mini-Rocket
    fxTex.pBulletRocket = makeCanvasTex(48, 88, (g) => {
      g.save(); g.translate(24, 44);
      // Exhaust flame plume
      const fl = g.createRadialGradient(0, 24, 2, 0, 24, 18);
      fl.addColorStop(0, "#ffffff"); fl.addColorStop(0.45, "#ffd34d"); fl.addColorStop(1, "rgba(255,90,30,0)");
      g.fillStyle = fl; g.beginPath(); g.arc(0, 24, 16, 0, TAU); g.fill();
      // Left/Right tail fins
      g.fillStyle = "#d94e34"; g.strokeStyle = "#1b110c"; g.lineWidth = 2.4;
      g.beginPath(); g.moveTo(-7, 4); g.lineTo(-15, 20); g.lineTo(-6, 17); g.closePath(); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(7, 4); g.lineTo(15, 20); g.lineTo(6, 17); g.closePath(); g.fill(); g.stroke();
      // Cream cylinder body + crimson warhead & stripe
      g.fillStyle = "#f9eed4";
      g.beginPath(); g.moveTo(0, -32); g.quadraticCurveTo(9, -18, 8, 17); g.lineTo(-8, 17); g.quadraticCurveTo(-9, -18, 0, -32);
      g.closePath(); g.fill(); g.stroke();
      g.fillStyle = "#d94e34";
      g.beginPath(); g.moveTo(0, -32); g.quadraticCurveTo(7, -21, 7, -12); g.lineTo(-7, -12); g.quadraticCurveTo(-7, -21, 0, -32); g.closePath(); g.fill(); g.stroke();
      g.fillRect(-7, 2, 14, 5);
      g.fillStyle = "#ffffff"; g.beginPath(); g.ellipse(-2.5, -6, 1.8, 7, 0, 0, TAU); g.fill();
      g.restore();
    });

    // 9A. Enemy Serrated Blazing Fireball Meteor
    fxTex.eFireball = makeCanvasTex(56, 72, (g) => {
      g.save(); g.translate(28, 34);
      const aura = g.createRadialGradient(0, 2, 4, 0, 2, 26);
      aura.addColorStop(0, "rgba(255,215,90,0.85)"); aura.addColorStop(0.55, "rgba(255,85,35,0.45)"); aura.addColorStop(1, "rgba(255,60,20,0)");
      g.fillStyle = aura; g.fillRect(-28, -32, 56, 68);
      // Flame crown pointing upward behind flight direction (-y points forward in sprite, rotated by atan2(vx,-vy))
      g.fillStyle = "#ff5c2b"; g.strokeStyle = "#1b110c"; g.lineWidth = 2.6;
      g.beginPath();
      g.moveTo(0, -24); g.quadraticCurveTo(15, -14, 15, 4);
      g.lineTo(10, 14); g.lineTo(5, 8); g.lineTo(0, 24); g.lineTo(-5, 8); g.lineTo(-10, 14);
      g.lineTo(-15, 4); g.quadraticCurveTo(-15, -14, 0, -24);
      g.closePath(); g.fill(); g.stroke();
      const core = g.createRadialGradient(0, -5, 1.5, 0, -4, 11.5);
      core.addColorStop(0, "#ffffff"); core.addColorStop(0.55, "#fff4b8"); core.addColorStop(0.82, "#ff7828"); core.addColorStop(1, "#3b0a0a");
      g.fillStyle = core; g.beginPath(); g.arc(0, -4, 11, 0, TAU); g.fill();
      g.fillStyle = "#ffffff"; g.beginPath(); g.arc(0, -5, 7.2, 0, TAU); g.fill();
      g.restore();
    });

    // 9B. Enemy Metallic Barbed Needle / Shard
    fxTex.eNeedle = makeCanvasTex(44, 76, (g) => {
      g.save(); g.translate(22, 38);
      const gl = g.createRadialGradient(0, 0, 2, 0, 0, 22);
      gl.addColorStop(0, "rgba(255,60,90,0.82)"); gl.addColorStop(1, "rgba(255,30,60,0)");
      g.fillStyle = gl; g.fillRect(-22, -36, 44, 72);
      const sh = g.createLinearGradient(-9, 0, 9, 0);
      sh.addColorStop(0, "#5c1d2e"); sh.addColorStop(0.45, "#ffd2c2"); sh.addColorStop(1, "#7d2230");
      g.fillStyle = sh; g.strokeStyle = "#1b110c"; g.lineWidth = 2.6;
      g.beginPath(); g.moveTo(0, -30); g.lineTo(9, 4); g.lineTo(3, 24); g.lineTo(0, 16); g.lineTo(-3, 24); g.lineTo(-9, 4); g.closePath();
      g.fill(); g.stroke();
      g.fillStyle = "#ff2a55"; g.beginPath(); g.ellipse(0, -5, 4.4, 15, 0, 0, TAU); g.fill();
      g.fillStyle = "#ffffff"; g.beginPath(); g.ellipse(0, -6, 2.4, 12.5, 0, 0, TAU); g.fill();
      g.restore();
    });

    // 9C. Enemy Spinning Shaded Bronze Saw-Tooth Gear Bomb
    fxTex.eGear = makeCanvasTex(56, 56, (g) => {
      g.save(); g.translate(28, 28);
      const teeth = 8;
      g.fillStyle = "#d98c36"; g.strokeStyle = "#1b110c"; g.lineWidth = 2.6;
      g.beginPath();
      for (let i = 0; i < teeth * 2; i++) {
        const a = (i / (teeth * 2)) * TAU;
        const r = i % 2 === 0 ? 22 : 15;
        if (i === 0) g.moveTo(Math.cos(a) * r, Math.sin(a) * r); else g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      g.closePath(); g.fill(); g.stroke();
      const eye = g.createRadialGradient(-1, -1, 1, 0, 0, 10.5);
      eye.addColorStop(0, "#ffffff"); eye.addColorStop(0.55, "#ff2a2a"); eye.addColorStop(1, "#5c0a0a");
      g.fillStyle = eye; g.beginPath(); g.arc(0, 0, 10.5, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = "#ffffff"; g.beginPath(); g.arc(0, 0, 5.4, 0, TAU); g.fill();
      g.restore();
    });

    // 9D. Enemy Faceted Crystal Pink Absorb Orb (Double specular crescent + sparkle cross!)
    fxTex.ePinkOrb = makeCanvasTex(56, 56, (g) => {
      g.save(); g.translate(28, 28);
      const halo = g.createRadialGradient(0, 0, 8, 0, 0, 26);
      halo.addColorStop(0, "rgba(255,92,184,0.85)"); halo.addColorStop(0.65, "rgba(255,92,184,0.32)"); halo.addColorStop(1, "rgba(255,92,184,0)");
      g.fillStyle = halo; g.beginPath(); g.arc(0, 0, 26, 0, TAU); g.fill();
      const crystal = g.createRadialGradient(-5, -5, 2, 0, 0, 16);
      crystal.addColorStop(0, "#ffffff"); crystal.addColorStop(0.35, "#ff99d6"); crystal.addColorStop(0.8, "#ff3b9a"); crystal.addColorStop(1, "#9c1458");
      g.fillStyle = crystal; g.strokeStyle = "#1b110c"; g.lineWidth = 2.8;
      g.beginPath(); g.arc(0, 0, 15.5, 0, TAU); g.fill(); g.stroke();
      // Facet star glint
      g.fillStyle = "#ffffff";
      g.beginPath();
      g.moveTo(0, -10); g.lineTo(2.4, -2.4); g.lineTo(10, 0); g.lineTo(2.4, 2.4);
      g.lineTo(0, 10); g.lineTo(-2.4, 2.4); g.lineTo(-10, 0); g.lineTo(-2.4, -2.4);
      g.closePath(); g.fill();
      g.restore();
    });

    // 10. Glossy Heart-Pink Special Bullet (multi-stop ruby gem + golden ring)
    fxTex.heartTex = makeCanvasTex(64, 64, (g) => {
      g.save(); g.translate(32, 32);
      const gl = g.createRadialGradient(0, 0, 8, 0, 0, 30);
      gl.addColorStop(0, "rgba(255,211,77,0.65)"); gl.addColorStop(1, "rgba(255,79,163,0)");
      g.fillStyle = gl; g.fillRect(-32, -32, 64, 64);
      g.strokeStyle = "rgba(255, 224, 102, 0.95)"; g.lineWidth = 2.6;
      g.beginPath(); g.arc(0, 0, 23, 0, TAU); g.stroke();
      const hg = g.createRadialGradient(-5, -5, 2, 0, 0, 20);
      hg.addColorStop(0, "#fff2f8"); hg.addColorStop(0.4, "#ff6bb8"); hg.addColorStop(1, "#b81d69");
      g.fillStyle = hg; g.strokeStyle = "#1b110c"; g.lineWidth = 2.8;
      g.beginPath();
      g.moveTo(0, 16);
      g.bezierCurveTo(20, 3, 19, -18, 0, -5);
      g.bezierCurveTo(-19, -18, -20, 3, 0, 16);
      g.closePath(); g.fill(); g.stroke();
      g.fillStyle = "#ffffff"; g.beginPath(); g.arc(-6, -4, 3, 0, TAU); g.fill();
      g.restore();
    });

    // 11. Luminous Pink Star Special Bullet
    fxTex.starTex = makeCanvasTex(64, 64, (g) => {
      g.save(); g.translate(32, 32);
      const gl = g.createRadialGradient(0, 0, 8, 0, 0, 30);
      gl.addColorStop(0, "rgba(255,140,210,0.75)"); gl.addColorStop(1, "rgba(255,92,168,0)");
      g.fillStyle = gl; g.fillRect(-32, -32, 64, 64);
      const sg = g.createRadialGradient(-4, -4, 2, 0, 0, 21);
      sg.addColorStop(0, "#ffffff"); sg.addColorStop(0.45, "#ff7bc0"); sg.addColorStop(1, "#b3196c");
      g.fillStyle = sg; g.strokeStyle = "#1b110c"; g.lineWidth = 2.8;
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU - Math.PI / 2, r = i % 2 ? 9.5 : 21;
        if (i === 0) g.moveTo(Math.cos(a) * r, Math.sin(a) * r); else g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      g.closePath(); g.fill(); g.stroke();
      g.restore();
    });

    // 12A. 1930s Classic Cast-Iron Aerial Bomb (for aircraft carpet-bombing choreography)
    fxTex.ironBombTex = makeCanvasTex(56, 76, (g) => {
      g.save(); g.translate(28, 40);
      // Crimson-cream stabilizer tail fins (at top as bomb noses down)
      g.fillStyle = "#d94e34"; g.strokeStyle = "#1b110c"; g.lineWidth = 2.6;
      g.beginPath(); g.moveTo(-12, -26); g.lineTo(12, -26); g.lineTo(7, -10); g.lineTo(-7, -10); g.closePath(); g.fill(); g.stroke();
      // Riveted iron casing body
      const metal = g.createRadialGradient(-5, 0, 2, 0, 4, 18);
      metal.addColorStop(0, "#919aa6"); metal.addColorStop(0.45, "#424954"); metal.addColorStop(1, "#181c22");
      g.fillStyle = metal;
      g.beginPath(); g.ellipse(0, 6, 14, 19, 0, 0, TAU); g.fill(); g.stroke();
      // Brass nose fuse ring + hazard stripe
      g.fillStyle = "#f7c948";
      g.fillRect(-10, 12, 20, 4.5);
      g.beginPath(); g.arc(0, 25, 4.5, 0, TAU); g.fill(); g.stroke();
      // Specular metallic glint
      g.fillStyle = "rgba(255,255,255,0.82)";
      g.beginPath(); g.ellipse(-5, -1, 3, 6.5, -0.35, 0, TAU); g.fill();
      g.restore();
    });

    // 12B. Crisp Golden Muzzle Flash Starburst
    fxTex.muzzleTex = makeCanvasTex(64, 64, (g) => {
      g.save(); g.translate(32, 32);
      g.fillStyle = "#fff8c7";
      g.beginPath();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        const r = i % 2 === 0 ? 28 : 9;
        if (i === 0) g.moveTo(Math.cos(a) * r, Math.sin(a) * r); else g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      g.closePath(); g.fill();
      g.fillStyle = "#ffffff"; g.beginPath(); g.arc(0, 0, 10, 0, TAU); g.fill();
      g.restore();
    });

    // 12B-Cyber. Neon Plasma Pulse Cannon (replaces brass in cyber theme)
    fxTex.pBulletCyberPulse = makeCanvasTex(44, 96, (g) => {
      g.save(); g.translate(22, 48);
      // Outer cyan bloom glow
      const halo = g.createRadialGradient(0, -6, 2, 0, 0, 26);
      halo.addColorStop(0, "rgba(0, 245, 255, 0.92)");
      halo.addColorStop(0.45, "rgba(0, 245, 255, 0.35)");
      halo.addColorStop(1, "rgba(0, 245, 255, 0)");
      g.fillStyle = halo;
      g.fillRect(-22, -48, 44, 96);
      // Twin fading ionized tail streaks
      const tail = g.createLinearGradient(0, 8, 0, 44);
      tail.addColorStop(0, "rgba(56, 189, 248, 0.85)");
      tail.addColorStop(1, "rgba(37, 99, 235, 0)");
      g.fillStyle = tail;
      g.beginPath();
      g.moveTo(-6, 10); g.lineTo(-2, 44); g.lineTo(0, 32); g.lineTo(2, 44); g.lineTo(6, 10);
      g.closePath(); g.fill();
      // Electric blue plasma sheath
      const sheath = g.createLinearGradient(0, -38, 0, 22);
      sheath.addColorStop(0, "#e0ffff");
      sheath.addColorStop(0.28, "#38bdf8");
      sheath.addColorStop(0.75, "#2563eb");
      sheath.addColorStop(1, "rgba(37, 99, 235, 0.1)");
      g.fillStyle = sheath;
      g.beginPath();
      g.moveTo(0, -40);
      g.quadraticCurveTo(9, -20, 7.5, 16);
      g.lineTo(-7.5, 16);
      g.quadraticCurveTo(-9, -20, 0, -40);
      g.closePath(); g.fill();
      // Ultra-bright pure white laser core rod
      g.fillStyle = "#ffffff";
      g.beginPath();
      g.moveTo(0, -34);
      g.quadraticCurveTo(3.4, -14, 2.8, 12);
      g.lineTo(-2.8, 12);
      g.quadraticCurveTo(-3.4, -14, 0, -34);
      g.closePath(); g.fill();
      g.restore();
    });

    // 12B-Cyber. Dual-Tone Neon Cyan + Magenta Electromagnetic Rail Spear
    fxTex.pBulletCyberBeam = makeCanvasTex(48, 104, (g) => {
      g.save(); g.translate(24, 52);
      // Outer magenta + cyan dual halo
      const outer = g.createRadialGradient(0, -8, 3, 0, -2, 28);
      outer.addColorStop(0, "rgba(255, 255, 255, 0.95)");
      outer.addColorStop(0.32, "rgba(0, 245, 255, 0.65)");
      outer.addColorStop(0.68, "rgba(255, 42, 133, 0.35)");
      outer.addColorStop(1, "rgba(255, 42, 133, 0)");
      g.fillStyle = outer;
      g.fillRect(-24, -52, 48, 104);
      // Long energy trail
      const tr = g.createLinearGradient(0, 4, 0, 48);
      tr.addColorStop(0, "rgba(0, 245, 255, 0.85)");
      tr.addColorStop(0.55, "rgba(255, 42, 133, 0.55)");
      tr.addColorStop(1, "rgba(255, 42, 133, 0)");
      g.fillStyle = tr;
      g.beginPath(); g.moveTo(-5, 6); g.lineTo(0, 48); g.lineTo(5, 6); g.closePath(); g.fill();
      // Sharp diamond rail spear
      const body = g.createLinearGradient(-10, -44, 10, 22);
      body.addColorStop(0, "#00f5ff");
      body.addColorStop(0.5, "#38bdf8");
      body.addColorStop(1, "#ff2a85");
      g.fillStyle = body;
      g.beginPath();
      g.moveTo(0, -44); g.lineTo(10, -10); g.lineTo(0, 28); g.lineTo(-10, -10);
      g.closePath(); g.fill();
      // Magnetic accelerator ring near nose
      g.strokeStyle = "#ff4fa3"; g.lineWidth = 2.6;
      g.beginPath(); g.ellipse(0, -14, 13, 3.6, 0, 0, TAU); g.stroke();
      g.strokeStyle = "#ffffff"; g.lineWidth = 1.2;
      g.beginPath(); g.ellipse(0, -14, 12, 3, 0, 0, TAU); g.stroke();
      // Razor-sharp white core
      g.fillStyle = "#ffffff";
      g.beginPath();
      g.moveTo(0, -39); g.lineTo(3.8, -10); g.lineTo(0, 20); g.lineTo(-3.8, -10);
      g.closePath(); g.fill();
      g.restore();
    });

    // 12B-Cyber. Overcharged Ion Cannon (neutral white/pale base so sprite tint preserves pilot colors)
    fxTex.pBulletCyberOvercharge = makeCanvasTex(48, 96, (g) => {
      g.save(); g.translate(24, 48);
      // Soft glowing orb halo
      const gl = g.createRadialGradient(0, -12, 3, 0, -6, 26);
      gl.addColorStop(0, "rgba(255, 255, 255, 1)");
      gl.addColorStop(0.42, "rgba(235, 248, 255, 0.72)");
      gl.addColorStop(1, "rgba(200, 235, 255, 0)");
      g.fillStyle = gl;
      g.fillRect(-24, -48, 48, 96);
      // Pulsing energy wake
      const wake = g.createLinearGradient(0, -18, 0, 44);
      wake.addColorStop(0, "rgba(255, 255, 255, 0.95)");
      wake.addColorStop(0.55, "rgba(220, 240, 255, 0.55)");
      wake.addColorStop(1, "rgba(220, 240, 255, 0)");
      g.fillStyle = wake;
      g.beginPath();
      g.moveTo(0, -32);
      g.bezierCurveTo(16, -16, 12, 10, 0, 44);
      g.bezierCurveTo(-12, 10, -16, -16, 0, -32);
      g.closePath(); g.fill();
      // Electric arc zig-zags hugging the tail
      g.strokeStyle = "rgba(255, 255, 255, 0.9)"; g.lineWidth = 2.0; g.lineCap = "round";
      g.beginPath();
      g.moveTo(-7, -2); g.lineTo(-11, 10); g.lineTo(-4, 20); g.lineTo(-6, 30);
      g.moveTo(7, -4); g.lineTo(11, 9); g.lineTo(4, 19); g.lineTo(6, 29);
      g.stroke();
      // Bright spherical core head
      g.fillStyle = "#ffffff";
      g.beginPath(); g.ellipse(0, -12, 7.5, 11.5, 0, 0, TAU); g.fill();
      g.restore();
    });

    // 12B-Cyber. Sleek Dark-Titanium Cyber Ion Missile
    fxTex.pBulletCyberMissile = makeCanvasTex(48, 96, (g) => {
      g.save(); g.translate(24, 48);
      // High-intensity cyan-white ion thruster plume
      const plume = g.createLinearGradient(0, 14, 0, 46);
      plume.addColorStop(0, "#ffffff");
      plume.addColorStop(0.32, "#00f5ff");
      plume.addColorStop(0.75, "rgba(56, 189, 248, 0.55)");
      plume.addColorStop(1, "rgba(56, 189, 248, 0)");
      g.fillStyle = plume;
      g.beginPath(); g.moveTo(-6.5, 14); g.lineTo(0, 46); g.lineTo(6.5, 14); g.closePath(); g.fill();
      // Swept-back cyber stabilizer fins
      g.fillStyle = "#1e293b"; g.strokeStyle = "#00f5ff"; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(-7, 4); g.lineTo(-15, 17); g.lineTo(-6, 15); g.closePath(); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(7, 4); g.lineTo(15, 17); g.lineTo(6, 15); g.closePath(); g.fill(); g.stroke();
      // Sleek dark titanium body
      const hull = g.createLinearGradient(-8, 0, 8, 0);
      hull.addColorStop(0, "#0f172a");
      hull.addColorStop(0.35, "#475569");
      hull.addColorStop(0.75, "#334155");
      hull.addColorStop(1, "#0b1120");
      g.fillStyle = hull; g.strokeStyle = "#0f172a"; g.lineWidth = 2;
      g.beginPath();
      g.moveTo(0, -36);
      g.quadraticCurveTo(8.5, -18, 7.5, 15);
      g.lineTo(-7.5, 15);
      g.quadraticCurveTo(-8.5, -18, 0, -36);
      g.closePath(); g.fill(); g.stroke();
      // Neon glowing nose warhead (magenta + cyan tip)
      g.fillStyle = "#ff2a85";
      g.beginPath();
      g.moveTo(0, -35);
      g.quadraticCurveTo(5.8, -22, 6, -13);
      g.lineTo(-6, -13);
      g.quadraticCurveTo(-5.8, -22, 0, -35);
      g.closePath(); g.fill();
      g.fillStyle = "#7ef9ff";
      g.beginPath(); g.arc(0, -24, 2.2, 0, TAU); g.fill();
      // Side neon cyan rail strips
      g.strokeStyle = "#00f5ff"; g.lineWidth = 2.0; g.lineCap = "round";
      g.beginPath(); g.moveTo(-4.8, -9); g.lineTo(-4.8, 12); g.stroke();
      g.beginPath(); g.moveTo(4.8, -9); g.lineTo(4.8, 12); g.stroke();
      g.restore();
    });

    // 12B-Cyber. Electric Plasma Muzzle Discharge + Horizontal Lens Flare
    fxTex.muzzleCyberTex = makeCanvasTex(72, 72, (g) => {
      g.save(); g.translate(36, 36);
      // Outer radial cyan aura
      const gr = g.createRadialGradient(0, 0, 2, 0, 0, 32);
      gr.addColorStop(0, "rgba(255, 255, 255, 1)");
      gr.addColorStop(0.28, "rgba(0, 245, 255, 0.85)");
      gr.addColorStop(0.65, "rgba(56, 189, 248, 0.25)");
      gr.addColorStop(1, "rgba(0, 245, 255, 0)");
      g.fillStyle = gr;
      g.fillRect(-36, -36, 72, 72);
      // Horizontal anamorphic lens flare streak
      const lf = g.createLinearGradient(-35, 0, 35, 0);
      lf.addColorStop(0, "rgba(0, 245, 255, 0)");
      lf.addColorStop(0.35, "rgba(126, 249, 255, 0.85)");
      lf.addColorStop(0.5, "rgba(255, 255, 255, 1)");
      lf.addColorStop(0.65, "rgba(126, 249, 255, 0.85)");
      lf.addColorStop(1, "rgba(0, 245, 255, 0)");
      g.fillStyle = lf;
      g.beginPath();
      g.moveTo(-35, 0); g.lineTo(0, -4.5); g.lineTo(35, 0); g.lineTo(0, 4.5);
      g.closePath(); g.fill();
      // Crisp electric 4-point star
      g.fillStyle = "#e0ffff";
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        const r = i % 2 === 0 ? 22 : 5.5;
        if (i === 0) g.moveTo(Math.cos(a) * r, Math.sin(a) * r); else g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      g.closePath(); g.fill();
      g.fillStyle = "#ffffff";
      g.beginPath(); g.arc(0, 0, 7.5, 0, TAU); g.fill();
      g.restore();
    });

    // 12C. Shockwave Ring Texture
    fxTex.ringTex = makeCanvasTex(160, 160, (g) => {
      g.save(); g.translate(80, 80);
      g.strokeStyle = "#ffffff"; g.lineWidth = 10;
      g.beginPath(); g.arc(0, 0, 68, 0, TAU); g.stroke();
      g.strokeStyle = "#ffe066"; g.lineWidth = 4;
      g.beginPath(); g.arc(0, 0, 56, 0, TAU); g.stroke();
      g.restore();
    });
  }

  function getCellTexture(key, index) {
    if (!ready(key)) return PIXI.Texture.WHITE;
    const arr = cellTexCache[key];
    const idx = ((index % 6) + 6) % 6;
    if (arr[idx]) return arr[idx];
    const im = imgs[key];
    const base = PIXI.BaseTexture.from(im);
    const cw = Math.floor((im.naturalWidth || im.width) / 3);
    const ch = Math.floor((im.naturalHeight || im.height) / 2);
    for (let i = 0; i < 6; i++) {
      const col = i % 3, row = Math.floor(i / 3) % 2;
      arr[i] = new PIXI.Texture(base, new PIXI.Rectangle(col * cw, row * ch, cw, ch));
    }
    return arr[idx] || PIXI.Texture.WHITE;
  }

  // Multi-Part Animated Aircraft Rig
  function makeAircraftRig(key, index, size, opts = {}) {
    const facingUp = Boolean(opts.facingUp);
    const isBoss = Boolean(opts.isBoss);
    const c = new PIXI.Container();
    c.sortableChildren = false;

    const shadow = new PIXI.Sprite(getCellTexture(key, index));
    shadow.anchor.set(0.5);
    shadow.tint = 0x160e0a;
    shadow.alpha = 0.28;
    shadowLayer.addChild(shadow);

    let gearL = null, gearR = null, rageHalo = null;
    if (isBoss) {
      rageHalo = new PIXI.Sprite(fxTex.glowDot);
      rageHalo.anchor.set(0.5);
      rageHalo.blendMode = PIXI.BLEND_MODES.ADD;
      rageHalo.alpha = 0.22;
      rageHalo.tint = 0xff7844;
      c.addChild(rageHalo);

      gearL = new PIXI.Sprite(fxTex.gearTex);
      gearR = new PIXI.Sprite(fxTex.gearTex);
      gearL.anchor.set(0.5); gearR.anchor.set(0.5);
      gearL.position.set(-size * 0.34, -size * 0.14);
      gearR.position.set(size * 0.34, -size * 0.14);
      gearL.scale.set(size / 170); gearR.scale.set(size / 195);
      c.addChild(gearL, gearR);
    }

    const exhaust = new PIXI.Sprite(fxTex.glowDot);
    exhaust.anchor.set(0.5, facingUp ? 0.15 : 0.85);
    exhaust.blendMode = PIXI.BLEND_MODES.ADD;
    exhaust.tint = facingUp ? 0xffc857 : 0xff6242;
    exhaust.position.set(0, (facingUp ? 1 : -1) * size * 0.34);
    c.addChild(exhaust);

    const wingG = new PIXI.Graphics();
    c.addChild(wingG);

    const body = new PIXI.Sprite(getCellTexture(key, index));
    body.anchor.set(0.5);
    body.width = size; body.height = size;
    c.addChild(body);

    const prop = new PIXI.Graphics();
    prop.position.set(0, (facingUp ? -1 : 1) * size * 0.39);
    c.addChild(prop);

    actorLayer.addChild(c);
    return {
      c, shadow, body, exhaust, wingG, prop, gearL, gearR, rageHalo,
      key, index, size, facingUp, isBoss,
      squash: 0, recoilY: 0, phase: Math.random() * TAU,
    };
  }

  function updateAircraftRig(rig, x, y, opts, dt, time) {
    const { bank = 0, flash = 0, skinTint = null, rage = 0, scaleMul = 1, rollPhase = 0, key, index } = opts;
    if (key && (rig.key !== key || rig.index !== index)) {
      rig.key = key; rig.index = index;
      const tx = getCellTexture(key, index);
      rig.body.texture = tx;
      rig.shadow.texture = tx;
    } else if (rig.body.texture === PIXI.Texture.WHITE && ready(rig.key)) {
      const tx = getCellTexture(rig.key, rig.index);
      rig.body.texture = tx;
      rig.shadow.texture = tx;
    }

    rig.squash = Math.max(0, rig.squash - dt * 6.5);
    rig.recoilY *= Math.exp(-16 * dt);

    const rollFlip = rollPhase > 0 ? Math.cos(rollPhase) : 1;
    const sx = (1 + rig.squash * 0.24 - Math.abs(bank) * 0.14) * scaleMul * (Math.abs(rollFlip) < 0.18 ? 0.18 * (rollFlip < 0 ? -1 : 1) : rollFlip);
    const sy = (1 - rig.squash * 0.20) * scaleMul;
    const rot = (rig.facingUp ? 1 : -1) * bank * 0.52 + Math.sin(time * 3.5 + rig.phase) * 0.025 + (rollPhase > 0 ? Math.sin(rollPhase) * 0.28 : 0);

    rig.c.position.set(x, y + rig.recoilY);
    rig.c.rotation = rot;
    rig.c.scale.set(sx, sy);

    const altBoost = Math.max(0, scaleMul - 1);
    rig.shadow.position.set(x + (12 + altBoost * 42) * sc, y + (22 + altBoost * 75) * sc);
    rig.shadow.rotation = rot;
    rig.shadow.width = rig.size * 0.72 * Math.max(0.45, Math.abs(sx) * (1 - altBoost * 0.6));
    rig.shadow.height = rig.size * 0.72 * Math.max(0.45, sy * (1 - altBoost * 0.6));

    if (flash > 0) {
      rig.body.filters = [flashFilter];
      rig.body.tint = 0xffffff;
    } else {
      rig.body.filters = null;
      rig.body.tint = skinTint ? hexNum(skinTint, 0xffffff) : 0xffffff;
    }

    rig.exhaust.tint = (Meta.theme === "cyber")
      ? (rig.facingUp ? 0x00f5ff : 0xff2a85)
      : (rig.facingUp ? 0xffc857 : 0xff6242);
    const flicker = 0.78 + Math.sin(time * 48 + rig.phase) * 0.26;
    rig.exhaust.scale.set((rig.size / 145) * 0.75 * flicker, (rig.size / 110) * 1.15 * flicker);
    rig.exhaust.alpha = 0.62 + Math.sin(time * 35 + rig.phase) * 0.2;

    rig.wingG.clear();
    const wingFlex = Math.sin(time * 14 + rig.phase) * 2.5 * sc;
    const wy = (rig.facingUp ? 0.04 : -0.04) * rig.size + wingFlex;
    rig.wingG.lineStyle(2 * sc, rig.facingUp ? 0xfff8dc : 0xffcc88, 0.45);
    rig.wingG.moveTo(-rig.size * 0.42, wy);
    rig.wingG.lineTo(-rig.size * 0.42, wy + (rig.facingUp ? 12 : -12) * sc);
    rig.wingG.moveTo(rig.size * 0.42, wy);
    rig.wingG.lineTo(rig.size * 0.42, wy + (rig.facingUp ? 12 : -12) * sc);

    rig.prop.clear();
    const pw = rig.size * 0.24;
    const bl = Math.abs(Math.sin(time * 52 + rig.phase));
    rig.prop.beginFill(0xfbf0d2, 0.32);
    rig.prop.drawEllipse(0, 0, pw, pw * 0.22);
    rig.prop.endFill();
    rig.prop.lineStyle(Math.max(1.6, rig.size * 0.025), 0x1b110c, 0.72);
    rig.prop.moveTo(-pw * bl, 0);
    rig.prop.lineTo(pw * bl, 0);
    rig.prop.beginFill(0xf7c948, 1);
    rig.prop.lineStyle(1.4, 0x1b110c, 1);
    rig.prop.drawCircle(0, 0, Math.max(2.5, rig.size * 0.042));
    rig.prop.endFill();

    if (rig.isBoss && rig.gearL && rig.gearR) {
      const gSpd = 1.4 + rage * 1.4;
      rig.gearL.rotation += gSpd * dt;
      rig.gearR.rotation -= gSpd * 1.25 * dt;
      if (rig.rageHalo) {
        const hs = (rig.size / 36) * (1 + rage * 0.22 + Math.sin(time * 8) * 0.08);
        rig.rageHalo.scale.set(hs);
        rig.rageHalo.alpha = 0.18 + rage * 0.18;
        rig.rageHalo.tint = rage >= 2 ? 0xff3d6e : rage === 1 ? 0xff9b38 : 0xffd34d;
      }
      rig.c.filters = rage >= 2 && bossGlowFilter ? [bossGlowFilter] : null;
    }
  }

  function destroyRig(rig) {
    if (!rig) return;
    if (rig.c.parent) rig.c.parent.removeChild(rig.c);
    if (rig.shadow.parent) rig.shadow.parent.removeChild(rig.shadow);
    rig.c.destroy({ children: true });
    rig.shadow.destroy();
  }

  function spawnAnimatedVfx(frames, x, y, scale, fps, tint = 0xffffff, additive = false) {
    if (!active || vfxSprites.length > 140) return;
    const sp = new PIXI.Sprite(frames[0]);
    sp.anchor.set(0.5);
    sp.position.set(x, y);
    sp.scale.set(scale);
    sp.rotation = rand(0, TAU);
    sp.tint = tint;
    if (additive) sp.blendMode = PIXI.BLEND_MODES.ADD;
    vfxLayer.addChild(sp);
    vfxSprites.push({ sp, frames, t: 0, fps, scale0: scale });
  }

  function spawnShockwave(x, y, maxScale, color = 0xffe066, dur = 0.42) {
    if (!active || vfxSprites.length > 140) return;
    const sp = new PIXI.Sprite(fxTex.ringTex);
    sp.anchor.set(0.5);
    sp.position.set(x, y);
    sp.tint = color;
    sp.blendMode = PIXI.BLEND_MODES.ADD;
    sp.scale.set(0.15);
    vfxLayer.addChild(sp);
    vfxSprites.push({ sp, shock: true, t: 0, dur, maxScale });
  }

  function spawnDebris(x, y, count, colorHex, withGears = false) {
    if (!active) return;
    for (let i = 0; i < count && debrisList.length < 180; i++) {
      const isGear = withGears && i < 3;
      const sp = new PIXI.Sprite(isGear ? fxTex.gearTex : fxTex.glowDot);
      sp.anchor.set(0.5);
      sp.position.set(x, y);
      const a = rand(0, TAU);
      const spd = isGear ? rand(90, 220) * sc : rand(140, 380) * sc;
      sp.scale.set(isGear ? rand(0.18, 0.34) * sc : rand(0.16, 0.32) * sc);
      if (!isGear) {
        sp.tint = i % 2 === 0 ? 0xffe066 : colorHex;
        sp.blendMode = PIXI.BLEND_MODES.ADD;
      }
      vfxLayer.addChild(sp);
      debrisList.push({
        sp, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - (isGear ? 80 * sc : 0),
        rotSpd: rand(-10, 10), grav: isGear ? 380 * sc : 60 * sc,
        t: 0, dur: isGear ? 0.78 : rand(0.24, 0.46),
      });
    }
  }

  function spawnGhost(x, y, key, index, size, tintHex) {
    if (!active || ghostList.length > 28) return;
    const sp = new PIXI.Sprite(getCellTexture(key, index));
    sp.anchor.set(0.5);
    sp.position.set(x, y);
    sp.width = size; sp.height = size;
    sp.tint = tintHex;
    sp.alpha = 0.36;
    sp.blendMode = PIXI.BLEND_MODES.ADD;
    trailLayer.addChild(sp);
    ghostList.push({ sp, t: 0, dur: 0.24 });
  }

  function addDmgNum(x, y, dmg, crit) {
    if (dmgNums.length > 42) dmgNums.shift();
    dmgNums.push({
      x: x + rand(-12, 12) * sc,
      y: y - 10 * sc,
      vy: (crit ? -78 : -54) * sc,
      txt: (crit ? "★" : "") + Math.max(1, Math.round(dmg * 10)),
      crit: Boolean(crit),
      t: 0,
      dur: crit ? 0.72 : 0.52,
    });
  }

  function spawnBarShatter() {
    const bw = Math.min(W - 44 * sc, 420 * sc), bx = (W - bw) / 2, by = 82 * sc;
    for (let i = 0; i < 16; i++) {
      barShards.push({
        x: bx + (i / 15) * bw, y: by,
        vx: rand(-130, 130) * sc, vy: rand(-180, -40) * sc,
        rot: rand(0, TAU), vrot: rand(-9, 9),
        w: rand(10, 18) * sc, h: rand(6, 12) * sc,
        col: i % 2 ? "#f38b2f" : "#ff4b4b", t: 0, dur: 0.85,
      });
    }
  }

  function consumeEvents() {
    const evs = C.events;
    if (!evs || !evs.length) return;
    const p = C.player;
    while (evs.length) {
      const ev = evs.shift();
      if (ev.t === "hit") {
        const rig = enemyRigs.get(ev.e);
        if (rig) {
          rig.squash = Math.min(1, rig.squash + 0.55);
          rig.recoilY = -5 * sc;
        }
        const crit = Boolean(p && (p.focusT > 0 || p.frenzyT > 0 || C.G.ultActiveT > 0));
        addDmgNum(ev.x, ev.y, ev.dmg, crit);
        spawnAnimatedVfx(fxTex.sparkFrames, ev.x, ev.y, (crit ? 0.82 : 0.56) * sc, 24, crit ? 0xffe066 : 0xffffff, true);
        spawnDebris(ev.x, ev.y, crit ? 5 : 3, 0xffd34d, false);
        cam.shake = Math.max(cam.shake, ev.boss ? 2.5 : 1.4);
      } else if (ev.t === "kill") {
        const col = hexNum(ev.color, 0xff7844);
        if (ev.large) {
          C.G.hitStop = Math.max(C.G.hitStop, 0.045);
          cam.slowMo = 0.48; cam.slowT = 0.18;
          cam.targetZoom = 1.055; cam.targetFx = clamp(ev.x / W, 0.25, 0.75); cam.targetFy = clamp(ev.y / H, 0.25, 0.75);
          cam.shake = Math.max(cam.shake, 11);
          spawnAnimatedVfx(fxTex.boomFrames, ev.x, ev.y, 1.35 * sc, 16);
          spawnShockwave(ev.x, ev.y, 1.25 * sc, col, 0.38);
          spawnDebris(ev.x, ev.y, 14, col, true);
        } else {
          C.G.hitStop = Math.max(C.G.hitStop, 0.014);
          cam.shake = Math.max(cam.shake, 4.2);
          spawnAnimatedVfx(fxTex.boomFrames, ev.x, ev.y, 0.88 * sc, 20);
          spawnDebris(ev.x, ev.y, 7, col, false);
        }
      } else if (ev.t === "phase") {
        if (Meta.theme === "cyber") cam.glitchT = 0.22;
        C.G.hitStop = 0.11;
        cam.slowMo = 0.35; cam.slowT = 0.28;
        cam.targetZoom = 1.09; cam.targetFx = clamp(ev.x / W, 0.3, 0.7); cam.targetFy = clamp(ev.y / H, 0.2, 0.5);
        cam.shake = 16;
        spawnShockwave(ev.x, ev.y, 2.2 * sc, 0xff7844, 0.55);
        spawnAnimatedVfx(fxTex.boomFrames, ev.x, ev.y, 1.6 * sc, 14);
        spawnDebris(ev.x, ev.y, 20, 0xff7844, true);
        spawnBarShatter();
      } else if (ev.t === "bossEnter") {
        cam.bossIntroT = 1.35;
        cam.targetZoom = 1.10; cam.targetFx = 0.5; cam.targetFy = 0.24;
        cam.shake = Math.max(cam.shake, 8);
      } else if (ev.t === "bossDie") {
        if (Meta.theme === "cyber") cam.glitchT = 0.34;
        cam.slowMo = 0.24; cam.slowT = 0.95;
        cam.targetZoom = 1.15; cam.targetFx = clamp(ev.x / W, 0.3, 0.7); cam.targetFy = clamp(ev.y / H, 0.2, 0.55);
        cam.shake = 22;
        spawnShockwave(ev.x, ev.y, 3.2 * sc, 0xffd34d, 0.72);
        spawnDebris(ev.x, ev.y, 32, 0xffd34d, true);
        for (let k = 0; k < 7; k++) {
          chainBooms.push({
            x: ev.x + rand(-ev.r * 0.9, ev.r * 0.9),
            y: ev.y + rand(-ev.r * 0.7, ev.r * 0.7),
            delay: k * 0.11,
            scale: rand(1.15, 1.9) * sc,
          });
        }
      } else if (ev.t === "absorb") {
        spawnAnimatedVfx(fxTex.sparkFrames, ev.x, ev.y, (ev.heart ? 1.15 : 0.72) * sc, 22, ev.heart ? 0xffd34d : 0xff4fa3, true);
        if (ev.heart || ev.star) spawnShockwave(ev.x, ev.y, 0.95 * sc, 0xff4fa3, 0.30);
        if (playerRig) playerRig.squash = Math.min(1, playerRig.squash + 0.4);
      } else if (ev.t === "shot") {
        if (playerRig) playerRig.recoilY = 2.6 * sc;
        if (active && vfxSprites.length < 130) {
          const isCyber = Meta.theme === "cyber";
          const sp = new PIXI.Sprite(isCyber ? fxTex.muzzleCyberTex : fxTex.muzzleTex);
          sp.anchor.set(0.5);
          sp.position.set(ev.x, ev.y);
          sp.scale.set((isCyber ? 0.56 : 0.45) * sc);
          sp.rotation = isCyber ? rand(-0.22, 0.22) : rand(0, TAU);
          sp.blendMode = PIXI.BLEND_MODES.ADD;
          vfxLayer.addChild(sp);
          vfxSprites.push({ sp, muzzle: true, t: 0, dur: 0.06 });
        }
      } else if (ev.t === "graze") {
        spawnAnimatedVfx(fxTex.sparkFrames, ev.x, ev.y, 0.55 * sc, 28, 0x7fe4ff, true);
        spawnDebris(ev.x, ev.y, 2, 0x7fe4ff, false);
      } else if (ev.t === "cancel") {
        spawnShockwave(ev.x, ev.y, 2.1 * sc, 0xffd34d, 0.44);
        spawnDebris(ev.x, ev.y, 10, 0xffd34d, false);
      } else if (ev.t === "bombStart") {
        cam.shake = Math.max(cam.shake, 10);
        cam.targetZoom = 1.09; cam.targetFx = clamp(ev.x / W, 0.25, 0.75); cam.targetFy = clamp(ev.y / H, 0.35, 0.85);
        spawnShockwave(ev.x, ev.y, 1.5 * sc, 0xffd34d, 0.38);
        spawnDebris(ev.x, ev.y, 10, 0xffd34d, false);
      } else if (ev.t === "bombDrop") {
        spawnAnimatedVfx(fxTex.sparkFrames, ev.x, ev.y, 0.65 * sc, 24, 0xffd34d, true);
      } else if (ev.t === "bombImpact") {
        if (Meta.theme === "cyber" && ev.final) cam.glitchT = 0.2;
        const big = ev.final ? 2.1 : 1.55;
        cam.shake = Math.max(cam.shake, ev.final ? 20 : 12);
        cam.targetZoom = ev.final ? 1.11 : 1.06; cam.targetFx = clamp(ev.x / W, 0.25, 0.75); cam.targetFy = clamp(ev.y / H, 0.2, 0.65);
        spawnAnimatedVfx(fxTex.boomFrames, ev.x, ev.y, big * sc, 15);
        spawnShockwave(ev.x, ev.y, (ev.final ? 2.8 : 1.85) * sc, 0xffaa44, ev.final ? 0.52 : 0.38);
        spawnDebris(ev.x, ev.y, ev.final ? 22 : 11, 0xffd34d, true);
      } else if (ev.t === "ult" || ev.t === "bomb" || ev.t === "switch") {
        cam.shake = Math.max(cam.shake, 14);
        cam.targetZoom = 1.07; cam.targetFx = 0.5; cam.targetFy = 0.5;
        spawnShockwave(ev.x, ev.y, 2.8 * sc, ev.t === "ult" ? 0xff4fa3 : 0xffd34d, 0.55);
      } else if (ev.t === "hurt" || ev.t === "shield") {
        if (Meta.theme === "cyber" && ev.t === "hurt") cam.glitchT = 0.18;
        cam.shake = Math.max(cam.shake, ev.t === "hurt" ? 16 : 9);
        spawnShockwave(ev.x, ev.y, 1.4 * sc, ev.t === "hurt" ? 0xff4b4b : 0x7fe4ff, 0.35);
      }
    }
  }

  function buildParallaxBackdrop() {
    bgLayer.removeChildren();
    fgCloudLayer.removeChildren();
    bgIslands.length = 0;
    bgGears.length = 0;
    midClouds.length = 0;
    fgWisps.length = 0;

    skySpriteA = new PIXI.Sprite(PIXI.Texture.WHITE);
    skySpriteB = new PIXI.Sprite(PIXI.Texture.WHITE);
    bgLayer.addChild(skySpriteA, skySpriteB);

    for (let i = 0; i < 3; i++) {
      const sp = new PIXI.Sprite(fxTex.islandTex);
      sp.anchor.set(0.5);
      sp.alpha = 0.38;
      sp.scale.set(rand(0.55, 0.95) * sc);
      sp.position.set(rand(40, W - 40), (i / 3) * H);
      bgLayer.addChild(sp);
      bgIslands.push({ sp, spd: rand(14, 22) });
    }

    for (let i = 0; i < 3; i++) {
      const sp = new PIXI.Sprite(fxTex.gearTex);
      sp.anchor.set(0.5);
      sp.alpha = 0.14;
      sp.tint = 0xe8c47a;
      sp.scale.set(rand(1.3, 2.2) * sc);
      sp.position.set(i % 2 ? W * 0.85 : W * 0.15, (i / 3) * H + 120);
      bgLayer.addChild(sp);
      bgGears.push({ sp, spd: rand(18, 28), rotSpd: (i % 2 ? 1 : -1) * rand(0.18, 0.36) });
    }

    for (let i = 0; i < 6; i++) {
      const sp = new PIXI.Sprite(fxTex.cloudTex);
      sp.anchor.set(0.5);
      sp.alpha = rand(0.28, 0.46);
      sp.scale.set(rand(0.65, 1.2) * sc);
      sp.position.set(rand(-20, W + 20), (i / 6) * H);
      bgLayer.addChild(sp);
      midClouds.push({ sp, spd: rand(48, 72) });
    }

    for (let i = 0; i < 4; i++) {
      const sp = new PIXI.Sprite(fxTex.wispTex);
      sp.anchor.set(0.5);
      sp.alpha = rand(0.18, 0.30);
      sp.scale.set(rand(1.0, 1.8) * sc);
      sp.position.set(rand(0, W), (i / 4) * H);
      fgCloudLayer.addChild(sp);
      fgWisps.push({ sp, spd: rand(135, 185) });
    }
  }

  function init(canvasEl) {
    if (typeof PIXI === "undefined" || !canvasEl) return false;
    try {
      app = new PIXI.Application({
        view: canvasEl,
        width: window.innerWidth || 430,
        height: window.innerHeight || 860,
        resolution: Math.min(window.devicePixelRatio || 1, 2),
        autoDensity: true,
        backgroundColor: 0x1d3d4a,
        antialias: true,
        powerPreference: "high-performance",
      });
      app.ticker.stop();
      buildProceduralTextures();

      flashFilter = new PIXI.ColorMatrixFilter();
      flashFilter.brightness(3.6, false);

      if (PIXI.filters && PIXI.filters.GlowFilter) {
        bossGlowFilter = new PIXI.filters.GlowFilter({ distance: 14, outerStrength: 2.2, color: 0xff3d6e, quality: 0.35 });
      }

      root = new PIXI.Container();
      bgLayer = new PIXI.Container();
      shadowLayer = new PIXI.Container();
      trailLayer = new PIXI.Container();
      actorLayer = new PIXI.Container();
      bulletLayer = new PIXI.Container();
      vfxLayer = new PIXI.Container();
      fgCloudLayer = new PIXI.Container();

      root.addChild(bgLayer, shadowLayer, trailLayer, actorLayer, bulletLayer, vfxLayer, fgCloudLayer);
      app.stage.addChild(root);

      buildParallaxBackdrop();
      active = true;
      return true;
    } catch (err) {
      console.warn("PixiJS WebGL unavailable, falling back to 2D Canvas:", err);
      active = false;
      return false;
    }
  }

  function resize(w, h, scale) {
    W = w; H = h; sc = scale;
    if (!active || !app) return;
    app.renderer.resize(w, h);
  }

  function setQuality(q) {
    if (!active || !app) return;
    const cap = q === "low" ? 1 : 2;
    const res = Math.min(window.devicePixelRatio || 1, cap);
    if (app.renderer.resolution !== res) {
      app.renderer.resolution = res;
      app.renderer.resize(W, H);
    }
    if (fgCloudLayer) fgCloudLayer.visible = q !== "low";
  }

  function updateParallax(realDt, playDt) {
    if (!active) return;
    const cyber = Meta.theme === "cyber";
    const wantKey = cyber && ready("skyCyber") ? "skyCyber" : "skyBg";
    if (wantKey !== skyTexKey && ready(wantKey)) {
      skyTexKey = wantKey;
      skyTex = PIXI.Texture.from(imgs[wantKey]);
      skySpriteA.texture = skyTex;
      skySpriteB.texture = skyTex;
      skySpriteB.visible = true;
    }
    if (!cyberGridTex && cyber && typeof document !== "undefined") {
      cyberGridTex = makeCanvasTex(192, 192, (g) => {
        g.strokeStyle = "rgba(0, 245, 255, 0.14)";
        g.lineWidth = 1.2;
        for (let i = 0; i <= 192; i += 48) {
          g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 192); g.stroke();
          g.beginPath(); g.moveTo(0, i); g.lineTo(192, i); g.stroke();
        }
        g.fillStyle = "rgba(255, 42, 133, 0.25)";
        g.fillRect(46, 46, 4, 4); g.fillRect(142, 142, 4, 4);
      });
      cyberGridSprite = new PIXI.TilingSprite(cyberGridTex, W, H);
      cyberGridSprite.alpha = 0.7;
      bgLayer.addChildAt(cyberGridSprite, Math.min(2, bgLayer.children.length));
    }
    if (cyberGridSprite) {
      cyberGridSprite.visible = cyber;
      if (cyber) {
        cyberGridSprite.width = W; cyberGridSprite.height = H;
        cyberGridSprite.tilePosition.y += 48 * sc * playDt;
      }
    }
    const ch = CHAPTERS[(C.G.chapterId || 1) - 1] || CHAPTERS[0];
    const tintCol = cyber ? 0x101633 : hexNum(ch.bg[1], 0x83b8db);
    if (skyTex) {
      const ih = H;
      const scroll = C.G.skyY * 0.65;
      const tileIdx = Math.floor(scroll / ih);
      const frac = ((scroll % ih) + ih) % ih;
      const pair = [[skySpriteA, tileIdx, frac], [skySpriteB, tileIdx - 1, frac - ih]];
      for (const [sp, k, y] of pair) {
        sp.width = W;
        const flip = ((k % 2) + 2) % 2 === 1;
        sp.scale.y = (ih / skyTex.height) * (flip ? -1 : 1);
        sp.position.set(0, flip ? y + ih : y);
        sp.tint = cyber ? 0xdff5ff : 0xe8f0f6;
        sp.alpha = cyber ? 0.90 : 0.85;
      }
    } else {
      skySpriteA.width = W; skySpriteA.height = H; skySpriteA.tint = tintCol;
      skySpriteB.visible = false;
    }

    const mv = playDt;
    for (const o of bgIslands) {
      o.sp.y += o.spd * sc * mv;
      o.sp.tint = cyber ? 0x4b689c : 0xffffff;
      o.sp.alpha = cyber ? 0.24 : 0.38;
      if (o.sp.y > H + 110 * sc) { o.sp.y = -110 * sc; o.sp.x = rand(40 * sc, W - 40 * sc); }
    }
    for (const o of bgGears) {
      o.sp.y += o.spd * sc * mv;
      o.sp.tint = cyber ? 0x00e5ff : 0xe8c47a;
      o.sp.alpha = cyber ? 0.16 : 0.14;
      o.sp.rotation += o.rotSpd * realDt;
      if (o.sp.y > H + 140 * sc) { o.sp.y = -140 * sc; }
    }
    for (const o of midClouds) {
      o.sp.y += o.spd * sc * mv;
      o.sp.tint = cyber ? 0x3b2c68 : 0xffffff;
      o.sp.alpha = cyber ? 0.22 : 0.38;
      if (o.sp.y > H + 90 * sc) { o.sp.y = -90 * sc; o.sp.x = rand(-20 * sc, W + 20 * sc); }
    }
    for (const o of fgWisps) {
      o.sp.y += o.spd * sc * mv;
      o.sp.tint = cyber ? 0x00f5ff : 0xffffff;
      o.sp.alpha = cyber ? 0.14 : 0.24;
      if (o.sp.y > H + 70 * sc) { o.sp.y = -70 * sc; o.sp.x = rand(0, W); }
    }
  }

  function syncPool(pool, count, makeFn) {
    while (pool.length < count) {
      const sp = makeFn();
      bulletLayer.addChild(sp);
      pool.push(sp);
    }
    for (let i = 0; i < pool.length; i++) pool[i].visible = i < count;
  }

  function updateAndRender(realDt, playDt) {
    consumeEvents();
    if (cam.glitchT > 0) cam.glitchT = Math.max(0, cam.glitchT - realDt);

    if (cam.slowT > 0) {
      cam.slowT = Math.max(0, cam.slowT - realDt);
      if (cam.slowT <= 0) { cam.slowMo = 1; cam.targetZoom = 1; cam.targetFx = 0.5; cam.targetFy = 0.5; }
    } else if (cam.bossIntroT > 0) {
      cam.bossIntroT = Math.max(0, cam.bossIntroT - realDt);
      if (cam.bossIntroT <= 0) { cam.targetZoom = 1; cam.targetFx = 0.5; cam.targetFy = 0.5; }
    } else {
      cam.targetZoom = 1;
      cam.targetFx = 0.5;
      cam.targetFy = 0.5;
    }

    cam.zoom += (cam.targetZoom - cam.zoom) * Math.min(1, 7 * realDt);
    cam.fx += (cam.targetFx - cam.fx) * Math.min(1, 6 * realDt);
    cam.fy += (cam.targetFy - cam.fy) * Math.min(1, 6 * realDt);
    cam.shake = Math.max(0, cam.shake - 34 * realDt);
    const totalShake = Math.max(cam.shake, C.G.shake || 0);
    cam.shakeX = totalShake > 0.2 ? (Math.random() - 0.5) * totalShake * 1.4 : 0;
    cam.shakeY = totalShake > 0.2 ? (Math.random() - 0.5) * totalShake * 1.4 : 0;

    for (let i = chainBooms.length - 1; i >= 0; i--) {
      const cb = chainBooms[i];
      cb.delay -= realDt;
      if (cb.delay <= 0) {
        spawnAnimatedVfx(fxTex.boomFrames, cb.x, cb.y, cb.scale, 15);
        spawnDebris(cb.x, cb.y, 8, 0xffd34d, true);
        cam.shake = Math.max(cam.shake, 14);
        chainBooms.splice(i, 1);
      }
    }

    for (let i = dmgNums.length - 1; i >= 0; i--) {
      const d = dmgNums[i];
      d.t += realDt; d.y += d.vy * realDt; d.vy *= 0.94;
      if (d.t >= d.dur) dmgNums.splice(i, 1);
    }
    for (let i = barShards.length - 1; i >= 0; i--) {
      const s = barShards[i];
      s.t += realDt; s.x += s.vx * realDt; s.y += s.vy * realDt; s.vy += 480 * sc * realDt; s.rot += s.vrot * realDt;
      if (s.t >= s.dur) barShards.splice(i, 1);
    }

    if (!active || !app) return;

    const inBattle = ["playing", "paused", "levelup", "wheel"].includes(C.G.state);
    app.view.style.visibility = inBattle ? "visible" : "hidden";
    if (!inBattle) return;

    updateParallax(realDt, playDt);

    const px = W * cam.fx, py = H * cam.fy;
    root.pivot.set(px, py);
    root.position.set(px + cam.shakeX, py + cam.shakeY);
    root.scale.set(cam.zoom);

    const time = C.G.time;

    const aliveSet = new Set();
    for (const e of C.enemies) {
      if (e.dead) continue;
      aliveSet.add(e);
      let rig = enemyRigs.get(e);
      const sz = e.type === "boss" ? e.r * 3.1 : e.r * 3.4;
      if (!rig) {
        rig = makeAircraftRig(e.type === "boss" ? "bosses" : "enemies", e.index, sz, {
          facingUp: false, isBoss: e.type === "boss",
        });
        enemyRigs.set(e, rig);
      }
      updateAircraftRig(rig, e.x, e.y, { bank: e.bank, flash: e.flash, rage: e.rage || 0 }, realDt, time);
    }
    for (const [e, rig] of enemyRigs.entries()) {
      if (!aliveSet.has(e)) { destroyRig(rig); enemyRigs.delete(e); }
    }

    const p = C.player;
    if (p) {
      const pf = Meta.pilotDef();
      const FEEL = window.CA_FEEL;
      const shipA = FEEL ? FEEL.shipAlpha(p.invuln, C.G.time) : 1;
      const bs = C.G.bombSeq;
      let bombScale = 1, bombRoll = 0, bombLiftY = 0;
      if (bs) {
        const kp = clamp(bs.t / 1.15, 0, 1);
        bombScale = 1 + Math.sin(kp * Math.PI) * 0.36;
        bombRoll = kp < 0.85 ? (kp / 0.85) * TAU : 0;
        bombLiftY = -Math.sin(kp * Math.PI) * 24 * sc;
      }
      if (!playerRig) playerRig = makeAircraftRig("pilots", pf.index, 82 * sc, { facingUp: true });
      playerRig.c.visible = true;
      playerRig.shadow.visible = true;
      updateAircraftRig(playerRig, p.x, p.y + bombLiftY, {
        bank: p.bank, skinTint: Meta.skinDef().tint, scaleMul: bombScale, rollPhase: bombRoll, key: "pilots", index: pf.index,
      }, realDt, time);
      playerRig.c.alpha = shipA;
      if (playerRig.shadow) playerRig.shadow.alpha = 0.28 * shipA;

      afterimageCd -= realDt;
      if (afterimageCd <= 0 && (bs || C.G.ultActiveT > 0 || p.frenzyT > 0 || Math.abs(p.bank) > 0.28)) {
        afterimageCd = bs ? 0.032 : 0.045;
        spawnGhost(p.x, p.y + bombLiftY, "pilots", pf.index, 82 * sc * bombScale, bs ? 0xffd34d : C.G.ultActiveT > 0 ? 0xff4fa3 : 0x7fe4ff);
      }

      const wCount = p.wings * 2;
      while (wingRigs.length < wCount) wingRigs.push(makeAircraftRig("pilots", pf.index, 46 * sc, { facingUp: true }));
      let wi = 0;
      for (let slot = 1; slot <= p.wings; slot++) {
        for (const s of [-1, 1]) {
          const wr = wingRigs[wi++];
          wr.c.visible = true; wr.shadow.visible = true;
          updateAircraftRig(wr, p.x + s * (38 + (slot - 1) * 26) * sc, p.y + (10 + (slot - 1) * 16) * sc, {
            bank: p.bank, key: "pilots", index: pf.index,
          }, realDt, time);
          wr.c.alpha = shipA;
          if (wr.shadow) wr.shadow.alpha = 0.28 * shipA;
        }
      }
      for (let i = wCount; i < wingRigs.length; i++) { wingRigs[i].c.visible = false; wingRigs[i].shadow.visible = false; }

      if (C.G.partnerActiveT > 0) {
        const ptf = Meta.pilotDef(C.G.partnerId);
        if (!partnerRig) partnerRig = makeAircraftRig("pilots", ptf.index, 64 * sc, { facingUp: true });
        partnerRig.c.visible = true; partnerRig.shadow.visible = true;
        const ptx = clamp(p.x + 56 * sc * Math.sin(time * 2.8), 24 * sc, W - 24 * sc);
        const pty = clamp(p.y + 18 * sc, 70 * sc, H - 70 * sc);
        updateAircraftRig(partnerRig, ptx, pty, { bank: 0, key: "pilots", index: ptf.index }, realDt, time);
      } else if (partnerRig) {
        partnerRig.c.visible = false; partnerRig.shadow.visible = false;
      }
    }

    const isCyber = Meta.theme === "cyber";
    const bls = C.bullets;
    syncPool(bulletPool, bls.length, () => {
      const sp = new PIXI.Sprite(isCyber ? fxTex.pBulletCyberPulse : fxTex.pBulletBrass);
      sp.anchor.set(0.5);
      return sp;
    });
    for (let i = 0; i < bls.length; i++) {
      const b = bls[i], sp = bulletPool[i];
      sp.position.set(b.x, b.y);
      sp.rotation = Math.atan2(b.vx, -b.vy);
      if (isCyber) {
        if (b.style === "rocket") {
          sp.texture = fxTex.pBulletCyberMissile;
          sp.blendMode = PIXI.BLEND_MODES.NORMAL;
          sp.tint = 0xffffff;
          sp.scale.set((b.r / 6) * 0.62);
        } else if (b.style === "plasma") {
          sp.texture = fxTex.pBulletCyberBeam;
          sp.blendMode = PIXI.BLEND_MODES.ADD;
          sp.tint = 0xffffff;
          sp.scale.set((b.r / 6) * 0.68);
        } else if (b.style === "flame") {
          sp.texture = fxTex.pBulletCyberOvercharge;
          sp.blendMode = PIXI.BLEND_MODES.ADD;
          sp.tint = hexNum(b.tint, 0xff4fa3);
          sp.scale.set((b.r / 6) * 0.66);
        } else {
          sp.texture = fxTex.pBulletCyberPulse;
          sp.blendMode = PIXI.BLEND_MODES.ADD;
          sp.tint = b.fromWing ? 0x7ef9ff : 0xffffff;
          sp.scale.set((b.r / 6) * 0.64);
        }
      } else if (b.style === "rocket") {
        sp.texture = fxTex.pBulletRocket;
        sp.blendMode = PIXI.BLEND_MODES.NORMAL;
        sp.tint = 0xffffff;
        sp.scale.set((b.r / 6) * 0.56);
      } else if (b.style === "plasma") {
        sp.texture = fxTex.pBulletPlasma;
        sp.blendMode = PIXI.BLEND_MODES.ADD;
        sp.tint = 0xffffff;
        sp.scale.set((b.r / 6) * 0.62);
      } else if (b.style === "flame") {
        sp.texture = fxTex.pBulletFlame;
        sp.blendMode = PIXI.BLEND_MODES.ADD;
        sp.tint = hexNum(b.tint, 0xffd34d);
        sp.scale.set((b.r / 6) * 0.64);
      } else {
        sp.texture = fxTex.pBulletBrass;
        sp.blendMode = PIXI.BLEND_MODES.NORMAL;
        sp.tint = 0xffffff;
        sp.scale.set((b.r / 6) * 0.56);
      }
    }

    const ebs = C.ebullets;
    syncPool(ebulletPool, ebs.length, () => {
      const sp = new PIXI.Sprite(fxTex.eFireball);
      sp.anchor.set(0.5);
      return sp;
    });
    for (let i = 0; i < ebs.length; i++) {
      const b = ebs[i], sp = ebulletPool[i];
      sp.position.set(b.x, b.y);
      if (b.pinkStar) {
        sp.texture = fxTex.starTex; sp.tint = 0xffffff; sp.rotation = b.age * 3.2; sp.scale.set((b.r / 11) * 0.64);
      } else if (b.heartPink) {
        sp.texture = fxTex.heartTex; sp.tint = 0xffffff; sp.rotation = Math.sin(b.age * 6) * 0.16; sp.scale.set((b.r / 11) * 0.64);
      } else if (b.pink) {
        sp.texture = fxTex.ePinkOrb; sp.tint = 0xffffff; sp.rotation = b.age * 2.2; sp.scale.set((b.r / 11) * 0.72);
      } else if (b.style === "needle") {
        sp.texture = fxTex.eNeedle; sp.tint = 0xffffff; sp.rotation = Math.atan2(b.vx, -b.vy); sp.scale.set((b.r / 8) * 0.58);
      } else if (b.style === "gear") {
        sp.texture = fxTex.eGear; sp.tint = 0xffffff; sp.rotation = b.age * 7.5; sp.scale.set((b.r / 9) * 0.65);
      } else {
        sp.texture = fxTex.eFireball; sp.tint = 0xffffff; sp.rotation = Math.atan2(b.vx, -b.vy); sp.scale.set((b.r / 9) * 0.64);
      }
    }

    // Aerial Carpet-Bombing Cast-Iron Bombs + Ground Target Reticles
    const bds = C.bombDrops || [];
    while (bombPool.length < bds.length) {
      const sp = new PIXI.Sprite(fxTex.ironBombTex);
      sp.anchor.set(0.5);
      vfxLayer.addChild(sp);
      bombPool.push(sp);
      const ret = new PIXI.Sprite(fxTex.ringTex);
      ret.anchor.set(0.5);
      ret.tint = 0xff4b4b;
      shadowLayer.addChild(ret);
      reticlePool.push(ret);
    }
    for (let i = 0; i < bombPool.length; i++) {
      const sp = bombPool[i], ret = reticlePool[i];
      if (i < bds.length) {
        const b = bds[i];
        const k = clamp(b.t / b.dur, 0, 1);
        sp.visible = true; ret.visible = true;
        sp.position.set(b.x, b.y);
        sp.scale.set((1.15 - k * 0.42) * sc * 0.85);
        sp.rotation = Math.atan2(b.tx - b.sx, -(b.ty - b.sy)) + Math.PI;
        ret.position.set(b.tx, b.ty);
        ret.scale.set((0.46 - k * 0.24) * sc);
        ret.alpha = 0.45 + k * 0.45;
      } else {
        sp.visible = false; ret.visible = false;
      }
    }

    for (let i = vfxSprites.length - 1; i >= 0; i--) {
      const v = vfxSprites[i];
      v.t += realDt;
      if (v.muzzle) {
        const k = clamp(v.t / v.dur, 0, 1);
        v.sp.scale.set((0.55 - k * 0.25) * sc);
        v.sp.alpha = 1 - k;
        if (k >= 1) { vfxLayer.removeChild(v.sp); v.sp.destroy(); vfxSprites.splice(i, 1); }
      } else if (v.shock) {
        const k = clamp(v.t / v.dur, 0, 1);
        const ease = 1 - Math.pow(1 - k, 3);
        v.sp.scale.set(0.15 + ease * v.maxScale);
        v.sp.alpha = (1 - k) * 0.92;
        if (k >= 1) { vfxLayer.removeChild(v.sp); v.sp.destroy(); vfxSprites.splice(i, 1); }
      } else {
        const fi = Math.floor(v.t * v.fps);
        if (fi >= v.frames.length) {
          vfxLayer.removeChild(v.sp); v.sp.destroy(); vfxSprites.splice(i, 1);
        } else {
          vfxSprites[i].sp.texture = v.frames[fi];
        }
      }
    }
    for (let i = debrisList.length - 1; i >= 0; i--) {
      const d = debrisList[i];
      d.t += realDt;
      d.x = d.sp.x + d.vx * realDt;
      d.y = d.sp.y + d.vy * realDt;
      d.vy += d.grav * realDt;
      d.sp.position.set(d.x, d.y);
      d.sp.rotation += d.rotSpd * realDt;
      d.sp.alpha = clamp(1 - d.t / d.dur, 0, 1);
      if (d.t >= d.dur) { vfxLayer.removeChild(d.sp); d.sp.destroy(); debrisList.splice(i, 1); }
    }
    for (let i = ghostList.length - 1; i >= 0; i--) {
      const g = ghostList[i];
      g.t += realDt;
      g.sp.alpha = 0.36 * clamp(1 - g.t / g.dur, 0, 1);
      if (g.t >= g.dur) { trailLayer.removeChild(g.sp); g.sp.destroy(); ghostList.splice(i, 1); }
    }

    app.renderer.render(app.stage);
  }

  function resetCam() {
    cam.zoom = 1;
    cam.targetZoom = 1;
    cam.fx = 0.5;
    cam.fy = 0.5;
    cam.targetFx = 0.5;
    cam.targetFy = 0.5;
    cam.shake = 0;
    cam.shakeX = 0;
    cam.shakeY = 0;
    cam.slowMo = 1;
    cam.slowT = 0;
    cam.bossIntroT = 0;
    cam.glitchT = 0;
    dmgNums.length = 0;
    barShards.length = 0;
    chainBooms.length = 0;
  }

  function render2DOverlays(ctx) {
    for (const d of dmgNums) {
      const k = clamp(d.t / d.dur, 0, 1);
      const pop = d.t < 0.08 ? (1.45 - (d.t / 0.08) * 0.45) : 1;
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.scale(pop, pop);
      ctx.globalAlpha = clamp((1 - k) * 1.8, 0, 1);
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = (d.crit ? "italic 900 " + (18 * sc) : "900 " + (13.5 * sc)) + "px sans-serif";
      ctx.lineWidth = 3.5 * sc; ctx.lineJoin = "round"; ctx.strokeStyle = PAL.INK;
      ctx.strokeText(d.txt, 0, 0);
      ctx.fillStyle = d.crit ? "#ffe066" : PAL.PAPER;
      ctx.fillText(d.txt, 0, 0);
      ctx.restore();
    }
    for (const s of barShards) {
      ctx.save();
      ctx.translate(s.x, s.y); ctx.rotate(s.rot);
      ctx.globalAlpha = clamp(1 - s.t / s.dur, 0, 1);
      ctx.fillStyle = s.col; ctx.strokeStyle = PAL.INK; ctx.lineWidth = 2 * sc;
      ctx.fillRect(-s.w / 2, -s.h / 2, s.w, s.h);
      ctx.strokeRect(-s.w / 2, -s.h / 2, s.w, s.h);
      ctx.restore();
    }
    if (Meta.theme === "cyber") {
      // Subtle cyberpunk CRT horizontal scanlines
      ctx.save();
      ctx.fillStyle = "rgba(0, 245, 255, 0.032)";
      for (let sy = 0; sy < H; sy += 6) ctx.fillRect(0, sy, W, 1);
      // Chromatic RGB horizontal glitch slices on heavy impact / phase break / hurt
      if (cam.glitchT > 0) {
        const a = Math.min(0.42, cam.glitchT * 2.2);
        for (let k = 0; k < 5; k++) {
          const gy = Math.random() * H;
          const gh = 4 + Math.random() * 14;
          ctx.fillStyle = k % 2 === 0 ? "rgba(0, 245, 255, " + a + ")" : "rgba(255, 42, 133, " + a + ")";
          ctx.fillRect(0, gy, W, gh);
        }
      }
      ctx.restore();
    }
  }

  window.CA_PIXI = {
    get active() { return active; },
    cam, dmgNums, barShards,
    init, resize, setQuality, resetCam, updateAndRender, render2DOverlays,
  };
})();
