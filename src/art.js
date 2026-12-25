(() => {
  "use strict";
  const { PAL, Meta } = window.CA_DATA;
  const TAU = Math.PI * 2;

  const imgs = {};
  const tintedCache = {};
  const whiteCache = {};
  const darkCache = {};

  function loadImage(key, src) {
    if (typeof Image === "undefined") return;
    const im = new Image();
    im.onload = () => { imgs[key] = im; };
    im.src = src;
  }

  function preload() {
    loadImage("pilots", "art/pilots.png");
    loadImage("enemies", "art/enemies.png");
    loadImage("bosses", "art/bosses.png");
    loadImage("cover", "art/cover.webp");
    loadImage("skyBg", "art/sky-bg.webp");
    loadImage("coverCyber", "art/cover-cyber.webp");
    loadImage("skyCyber", "art/sky-cyber.webp");
  }
  preload();

  function isCyber() {
    return Meta.theme === "cyber";
  }

  function ready(key) {
    const im = imgs[key];
    return Boolean(im && (im.naturalWidth || im.width) > 0);
  }

  function makeSilhouette(key, color) {
    const im = imgs[key];
    if (!ready(key) || typeof document === "undefined") return null;
    const c = document.createElement("canvas");
    c.width = im.naturalWidth || im.width;
    c.height = im.naturalHeight || im.height;
    const g = c.getContext("2d");
    g.drawImage(im, 0, 0);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
    return c;
  }

  function getAtlas(key, mode = "normal", skinTint = null) {
    if (!ready(key)) return null;
    if (mode === "white") return (whiteCache[key] ||= makeSilhouette(key, "#fff9e6")) || imgs[key];
    if (mode === "dark") return (darkCache[key] ||= makeSilhouette(key, "#1b110c")) || imgs[key];
    if (key === "pilots" && skinTint) {
      if (!tintedCache[skinTint] && typeof document !== "undefined") {
        const im = imgs[key];
        const c = document.createElement("canvas");
        c.width = im.naturalWidth || im.width;
        c.height = im.naturalHeight || im.height;
        const g = c.getContext("2d");
        g.drawImage(im, 0, 0);
        g.globalCompositeOperation = "source-atop";
        g.globalAlpha = 0.28;
        g.fillStyle = skinTint;
        g.fillRect(0, 0, c.width, c.height);
        tintedCache[skinTint] = c;
      }
      return tintedCache[skinTint] || imgs[key];
    }
    return imgs[key];
  }

  function drawCell(ctx, key, index, w, h, mode = "normal", skinTint = null) {
    const src = getAtlas(key, mode, skinTint);
    if (!src) return false;
    const cw = (src.width || src.naturalWidth) / 3;
    const ch = (src.height || src.naturalHeight) / 2;
    const col = ((index % 3) + 3) % 3;
    const row = Math.floor(index / 3) % 2;
    ctx.drawImage(src, col * cw, row * ch, cw, ch, -w / 2, -h / 2, w, h);
    return true;
  }

  // Unified 3D depth + specular enamel gloss so foreground aircraft pop dramatically against sky backdrop
  function drawAircraft3D(ctx, key, index, w, h, opts = {}) {
    const bank = opts.bank || 0;
    const facingUp = Boolean(opts.facingUp);
    const flash = opts.flash || 0;
    const scale = opts.scale || 1;
    const time = opts.time || 0;
    const altPx = (opts.altPx || 22) * scale;
    const glowColor = opts.glowColor || (isCyber()
      ? (facingUp ? "rgba(0, 245, 255, 0.42)" : "rgba(255, 42, 133, 0.34)")
      : (facingUp ? "rgba(255, 240, 170, 0.36)" : "rgba(255, 108, 72, 0.28)"));
    const rollSquash = Math.max(0.56, 1 - Math.abs(bank) * 0.40);
    const rot = (facingUp ? 1 : -1) * bank * 0.56;

    // 1. Altitude drop shadow on cloud layer below
    ctx.save();
    ctx.translate(altPx * 0.62, altPx);
    ctx.rotate(rot);
    ctx.scale(rollSquash * 0.72, 0.72);
    ctx.globalAlpha = 0.38;
    if (!drawCell(ctx, key, index, w, h, "dark")) {
      ctx.fillStyle = PAL.INK;
      ctx.beginPath(); ctx.ellipse(0, 0, w * 0.34, h * 0.28, 0, 0, TAU); ctx.fill();
    }
    ctx.restore();

    // 2. Main aircraft transform with roll foreshortening
    ctx.save();
    ctx.rotate(rot);
    ctx.scale(rollSquash, 1);

    // Soft radial faction backlight halo
    const r = Math.max(w, h) * 0.56;
    const grad = ctx.createRadialGradient(0, 0, r * 0.12, 0, 0, r);
    grad.addColorStop(0, glowColor);
    grad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();

    // Ink separation border + sunlit top-left rim edge
    if (ready(key)) {
      ctx.save();
      ctx.globalAlpha = 0.72;
      drawCell(ctx, key, index, w * 1.055, h * 1.055, "dark");
      ctx.translate(-w * 0.02, (facingUp ? -1 : 1) * h * 0.024);
      ctx.globalAlpha = facingUp ? 0.52 : 0.40;
      drawCell(ctx, key, index, w * 1.022, h * 1.022, "white");
      ctx.restore();
    }

    // Core sprite (or graceful geometric cartoon vector fallback)
    const drawn = drawCell(ctx, key, index, w, h, flash > 0 ? "white" : "normal", opts.skinTint || null);
    if (!drawn) {
      ctx.fillStyle = flash > 0 ? "#ffffff" : (opts.fallbackColor || PAL.SUN);
      ctx.strokeStyle = PAL.INK; ctx.lineWidth = Math.max(2, w * 0.04);
      ctx.beginPath();
      const s = facingUp ? -1 : 1;
      ctx.moveTo(0, s * h * 0.42);
      ctx.lineTo(w * 0.44, -s * h * 0.16);
      ctx.lineTo(w * 0.14, -s * h * 0.36);
      ctx.lineTo(-w * 0.14, -s * h * 0.36);
      ctx.lineTo(-w * 0.44, -s * h * 0.16);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    }

    // Additive glossy enamel specular sheen + leading-edge wing highlights + sweeping metallic glint
    if (flash <= 0) {
      const sign = facingUp ? -1 : 1;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.30;
      ctx.fillStyle = "#fff8dc";
      ctx.beginPath(); ctx.ellipse(-w * 0.03 + bank * w * 0.2, sign * h * 0.05, w * 0.075, h * 0.25, bank * 0.35, 0, TAU); ctx.fill();
      ctx.globalAlpha = 0.60;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.ellipse(-w * 0.02 + bank * w * 0.15, sign * h * 0.07, w * 0.028, h * 0.20, bank * 0.3, 0, TAU); ctx.fill();
      ctx.strokeStyle = "#fffdf2"; ctx.lineWidth = Math.max(1.4, w * 0.024); ctx.lineCap = "round"; ctx.globalAlpha = 0.56;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * w * 0.08, sign * h * 0.10);
        ctx.quadraticCurveTo(side * w * 0.23, sign * h * 0.02, side * w * 0.36, -sign * h * 0.07);
        ctx.stroke();
      }
      const gt = (time * 0.85 + (opts.glintPhase || 0)) % 2.6;
      if (gt < 0.7) {
        const p = gt / 0.7;
        ctx.save();
        ctx.globalAlpha = Math.sin(p * Math.PI) * 0.40;
        ctx.fillStyle = "#fffef5";
        ctx.rotate(-0.42);
        ctx.beginPath(); ctx.ellipse((p - 0.5) * w * 0.46, 0, w * 0.04, h * 0.22, 0, 0, TAU); ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      // Spinning propeller disc at nose
      if (opts.propeller !== false) {
        ctx.save();
        ctx.translate(0, sign * h * 0.38);
        ctx.globalAlpha = 0.32;
        ctx.fillStyle = "#fbf0d2";
        ctx.beginPath(); ctx.ellipse(0, 0, w * 0.22, w * 0.05, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = PAL.INK; ctx.lineWidth = Math.max(1, w * 0.022); ctx.globalAlpha = 0.52;
        const bl = Math.abs(Math.sin(time * 42 + index));
        ctx.beginPath(); ctx.moveTo(-w * 0.22 * bl, 0); ctx.lineTo(w * 0.22 * bl, 0); ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function cyberPanelPath(ctx, x, y, w, h, cut = 10) {
    const c = Math.min(cut, w * 0.22, h * 0.28);
    ctx.beginPath();
    ctx.moveTo(x + c, y);
    ctx.lineTo(x + w - c, y);
    ctx.lineTo(x + w, y + c);
    ctx.lineTo(x + w, y + h - c);
    ctx.lineTo(x + w - c, y + h);
    ctx.lineTo(x + c, y + h);
    ctx.lineTo(x, y + h - c);
    ctx.lineTo(x, y + c);
    ctx.closePath();
  }

  function inkPanel(ctx, x, y, w, h, fill = PAL.PAPER, r = 10, lw = 2.5, shadow = false) {
    ctx.save();
    if (isCyber()) {
      const f = String(fill || "").toLowerCase();
      const lightSurface = f === PAL.PAPER.toLowerCase() || f === PAL.CARD.toLowerCase()
        || f === "#d9ecfa" || f === "#fff1c8" || f === "#ffd0ca" || f === "#cfc7b6" || f === "#d8c7a8";
      const darkSurface = f === "#22342a" || f === "#23362b" || f === "#3d1828";
      const hotAccent = f === PAL.RED.toLowerCase() || f === PAL.PINK.toLowerCase() || f === "#6b3848" || f === "#3d1828";
      const drawFill = lightSurface
        ? (f === PAL.CARD.toLowerCase() || f === "#cfc7b6" || f === "#d8c7a8" ? "rgba(22, 30, 62, 0.90)" : "rgba(12, 18, 42, 0.92)")
        : darkSurface ? "rgba(9, 14, 34, 0.94)" : fill;
      const borderCol = hotAccent ? "#ff2a85" : f === PAL.SUN.toLowerCase() ? "#ffe066" : "#00f5ff";
      const cut = Math.max(4, Math.min(12, r * 0.85));
      if (shadow) {
        ctx.fillStyle = "rgba(0, 245, 255, 0.16)";
        cyberPanelPath(ctx, x + 2, y + 3, w, h, cut);
        ctx.fill();
      }
      ctx.fillStyle = drawFill;
      cyberPanelPath(ctx, x, y, w, h, cut);
      ctx.fill();
      // Subtle top cyber glass rim reflection
      if (lightSurface || darkSurface) {
        ctx.fillStyle = "rgba(0, 245, 255, 0.08)";
        ctx.fillRect(x + cut, y + 2, Math.max(0, w - cut * 2), Math.min(6, h * 0.2));
      }
      ctx.lineWidth = Math.max(1.8, lw * 0.85);
      ctx.strokeStyle = borderCol;
      cyberPanelPath(ctx, x, y, w, h, cut);
      ctx.stroke();
      ctx.restore();
      return;
    }
    if (shadow) {
      ctx.fillStyle = "rgba(18, 11, 7, 0.45)";
      roundRectPath(ctx, x + 3, y + 5, w, h, r);
      ctx.fill();
    }
    ctx.fillStyle = fill;
    roundRectPath(ctx, x, y, w, h, r);
    ctx.fill();
    ctx.lineWidth = lw;
    ctx.strokeStyle = PAL.INK;
    ctx.stroke();
    ctx.restore();
  }

  function inkLabel(ctx, txt, x, y, fill = PAL.PAPER, stroke = PAL.INK, lw = 3.5, maxW) {
    ctx.save();
    ctx.lineJoin = "round";
    ctx.lineWidth = lw;
    ctx.strokeStyle = stroke;
    if (maxW) ctx.strokeText(txt, x, y, maxW); else ctx.strokeText(txt, x, y);
    ctx.fillStyle = fill;
    if (maxW) ctx.fillText(txt, x, y, maxW); else ctx.fillText(txt, x, y);
    ctx.restore();
  }

  function drawSkinAura(ctx, radius, skinId, t) {
    const def = Meta.skinDef(skinId);
    if (!def || !def.aura) return;
    ctx.save();
    if (def.aura === "royal" || def.aura === "gears") {
      ctx.rotate(t * 1.4);
      ctx.strokeStyle = "rgba(234, 180, 61, 0.72)"; ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]); ctx.beginPath(); ctx.arc(0, 0, radius, 0, TAU); ctx.stroke();
      ctx.setLineDash([]);
    } else if (def.aura === "flame") {
      ctx.strokeStyle = "rgba(255, 107, 58, 0.68)"; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(0, 0, radius * (0.95 + 0.08 * Math.sin(t * 10)), 0, TAU); ctx.stroke();
    } else if (def.aura === "prism") {
      for (let i = 0; i < 3; i++) {
        ctx.strokeStyle = ["#5ce1ff", "#ff7cb8", "#ffd34d"][i]; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, radius - i * 2.5, t * 2 + i * 2.1, t * 2 + i * 2.1 + 1.2); ctx.stroke();
      }
    } else {
      ctx.strokeStyle = def.tint || PAL.SUN; ctx.globalAlpha = 0.55; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(0, 0, radius, 0, TAU); ctx.stroke();
    }
    ctx.restore();
  }

  function drawSkyBackdrop(ctx, W, H, time, scrollY, bgColors) {
    const cyber = isCyber();
    const g = ctx.createLinearGradient(0, 0, 0, H);
    const cols = cyber ? ["#090c22", "#141838", "#0a0d1f"] : (bgColors || ["#1d3d4a", "#2b5e6b", "#172d38"]);
    g.addColorStop(0, cols[0]); g.addColorStop(0.5, cols[1]); g.addColorStop(1, cols[2]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    const key = cyber && ready("skyCyber") ? "skyCyber" : "skyBg";
    if (ready(key)) {
      const im = imgs[key];
      const ih = H;
      const tileIdx = Math.floor(scrollY / ih);
      const frac = ((scrollY % ih) + ih) % ih;
      ctx.save();
      ctx.globalAlpha = cyber ? 0.86 : 0.72;
      for (const [k, y] of [[tileIdx, frac], [tileIdx - 1, frac - ih]]) {
        if (((k % 2) + 2) % 2 === 1) {
          ctx.save();
          ctx.translate(0, y + ih);
          ctx.scale(1, -1);
          ctx.drawImage(im, 0, 0, W, ih);
          ctx.restore();
        } else {
          ctx.drawImage(im, 0, y, W, ih);
        }
      }
      ctx.restore();
    }
    if (cyber) {
      ctx.save();
      ctx.strokeStyle = "rgba(0, 245, 255, 0.08)";
      ctx.lineWidth = 1;
      const step = 48;
      const oy = ((scrollY * 0.8) % step + step) % step;
      for (let gx = 0; gx < W; gx += step) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }
      for (let gy = -step + oy; gy < H + step; gy += step) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }
      ctx.restore();
    }
    // Subtle dark atmospheric separation glaze so glowing bullets & glossy aircraft always pop cleanly
    ctx.fillStyle = cyber ? "rgba(8, 10, 28, 0.24)" : "rgba(10, 14, 24, 0.28)";
    ctx.fillRect(0, 0, W, H);
  }

  function drawCoverArt(ctx, W, H) {
    const key = isCyber() && ready("coverCyber") ? "coverCyber" : "cover";
    if (ready(key)) {
      const im = imgs[key];
      const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height;
      const s = Math.max(W / iw, H / ih);
      const dw = iw * s, dh = ih * s;
      ctx.drawImage(im, (W - dw) / 2, (H - dh) / 2, dw, dh);
      ctx.fillStyle = isCyber() ? "rgba(10, 12, 32, 0.26)" : "rgba(16, 12, 22, 0.28)";
      ctx.fillRect(0, 0, W, H);
    } else {
      drawSkyBackdrop(ctx, W, H, 0, 0);
    }
  }

  window.CA_ART = {
    imgs, ready, isCyber, drawCell, drawAircraft3D, roundRectPath, inkPanel, inkLabel, drawSkinAura, drawSkyBackdrop, drawCoverArt,
  };
})();
