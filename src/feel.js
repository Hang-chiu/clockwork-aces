(() => {
  "use strict";

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // Ship + micro-hitbox stay on screen during i-frames. Blink only pulses alpha.
  function shipAlpha(invuln, time) {
    if (!(invuln > 0)) return 1;
    return 0.58 + 0.42 * (0.5 + 0.5 * Math.sin((time || 0) * 22));
  }

  function shipVisible() {
    return true;
  }

  // Keep the craft fully above the bottom bomb / SWITCH / ULT cluster.
  function playerMaxY(H, sc) {
    return H - 122 * sc;
  }

  function playerMinY(sc) {
    return 70 * sc;
  }

  function clampPlayer(player, W, H, sc) {
    if (!player) return player;
    player.x = clamp(player.x, 26 * sc, W - 26 * sc);
    player.y = clamp(player.y, playerMinY(sc), playerMaxY(H, sc));
    return player;
  }

  function toastBox(state, W, H, sc) {
    const tw = Math.min(W - 30 * sc, 310 * sc);
    let y = 14 * sc;
    if (state === "playing" || state === "paused") y = 176 * sc;
    else if (state === "levelup" || state === "wheel") y = H - 176 * sc;
    else if (state === "results") y = 58 * sc;
    return { x: W / 2 - tw / 2, y, w: tw, h: 34 * sc };
  }

  function rankFor(score, wave, cleared) {
    const s = Number(score) || 0;
    const w = Number(wave) || 1;
    if (cleared && s >= 28000) return "SS";
    if (cleared || s >= 18000 || w >= 12) return "S";
    if (s >= 10000 || w >= 8) return "A";
    if (s >= 4500 || w >= 4) return "B";
    return "C";
  }

  function deathLabel(hit) {
    if (!hit) return "原因不明的墜機";
    if (hit.kind === "body") return "撞上「" + (hit.label || "敵機") + "」";
    if (hit.kind === "laser") return "被「" + (hit.label || "狙擊雷射") + "」貫穿";
    return "被「" + (hit.label || "敵彈") + "」擊中核心";
  }

  window.CA_FEEL = {
    shipAlpha, shipVisible, playerMaxY, playerMinY, clampPlayer, toastBox, rankFor, deathLabel,
  };
})();
