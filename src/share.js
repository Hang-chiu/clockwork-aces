(() => {
  "use strict";

  const FEEL = window.CA_FEEL;

  function payloadFromRun(G, Meta, BOSSES, CHAPTERS) {
    const pf = Meta.pilotDef(G.runPilotId || Meta.selectedPilot);
    let bossName = "雲海航道";
    if (G.mode === "story") {
      const ch = CHAPTERS[(G.chapterId || 1) - 1];
      bossName = (BOSSES[ch.bossKind] || BOSSES[0]).name;
    } else if (G.mode === "daily" && G.dailySpec) {
      bossName = G.dailySpec.bossName;
    } else {
      const kind = ((G.bossNum || 1) - 1 + BOSSES.length) % BOSSES.length;
      bossName = BOSSES[kind].name;
    }
    const cleared = Boolean(G.results && G.results.cleared);
    return {
      title: "發條雲海：王牌特攻隊",
      score: G.score || 0,
      wave: G.wave || 1,
      pinks: G.pinks || 0,
      graze: G.graze || 0,
      pilot: pf.name,
      boss: bossName,
      rank: FEEL.rankFor(G.score, G.wave, cleared),
      cleared,
      mode: G.mode,
      death: G.results && G.results.deathLabel ? G.results.deathLabel : "",
    };
  }

  function drawCard(canvas, payload) {
    const c = canvas || (typeof document !== "undefined" ? document.createElement("canvas") : null);
    if (!c || typeof c.getContext !== "function") return null;
    c.width = 1080;
    c.height = 1350;
    const ctx = c.getContext("2d");
    if (!ctx) return c;
    const g = ctx.createLinearGradient(0, 0, 0, 1350);
    g.addColorStop(0, "#0b1630");
    g.addColorStop(1, "#1a0f24");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1080, 1350);
    ctx.fillStyle = "rgba(0,245,255,0.12)";
    ctx.fillRect(48, 48, 984, 1254);
    ctx.strokeStyle = "#ffd34d";
    ctx.lineWidth = 8;
    ctx.strokeRect(64, 64, 952, 1222);
    ctx.fillStyle = "#ffd34d";
    ctx.font = "900 42px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(payload.title, 540, 150);
    ctx.fillStyle = "#eafcff";
    ctx.font = "800 28px sans-serif";
    ctx.fillText(payload.cleared ? "STAGE CLEAR" : "MISSION REPORT", 540, 210);
    ctx.fillStyle = "#ff4fa3";
    ctx.font = "900 160px sans-serif";
    ctx.fillText(payload.rank, 540, 400);
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 72px sans-serif";
    ctx.fillText(String(payload.score), 540, 500);
    ctx.font = "800 32px sans-serif";
    ctx.fillStyle = "#9ad7ff";
    ctx.fillText("SCORE", 540, 548);
    ctx.textAlign = "left";
    ctx.fillStyle = "#eafcff";
    ctx.font = "800 34px sans-serif";
    const rows = [
      "王牌　" + payload.pilot,
      "魔王　" + payload.boss,
      "波次　第 " + payload.wave + " 波",
      "吸粉　" + payload.pinks + "　擦彈　" + payload.graze,
    ];
    rows.forEach((r, i) => ctx.fillText(r, 140, 680 + i * 70));
    if (payload.death) {
      ctx.fillStyle = "#ff8aa8";
      ctx.font = "800 28px sans-serif";
      ctx.fillText("墜機原因：" + payload.death, 140, 1000);
    }
    ctx.fillStyle = "#7fe4ff";
    ctx.font = "800 26px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("hang-chiu.github.io/clockwork-aces", 540, 1220);
    return c;
  }

  async function shareRun(payload) {
    const canvas = drawCard(null, payload);
    const text = payload.title + " · " + payload.rank + " · " + payload.score + " 分 · " + payload.pilot;
    const download = () => {
      if (!canvas || typeof canvas.toDataURL !== "function") return { ok: false, how: "none" };
      const a = document.createElement("a");
      a.href = canvas.toDataURL("image/png");
      a.download = "clockwork-aces-" + payload.rank + "-" + payload.score + ".png";
      a.click();
      return { ok: true, how: "download" };
    };
    try {
      if (canvas && canvas.toBlob && navigator.share && navigator.canShare) {
        const blob = await new Promise((res) => canvas.toBlob(res, "image/png"));
        if (blob) {
          const file = new File([blob], "clockwork-aces.png", { type: "image/png" });
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({ title: payload.title, text, files: [file] });
            return { ok: true, how: "share-file" };
          }
        }
      }
      if (navigator.share) {
        await navigator.share({ title: payload.title, text });
        return { ok: true, how: "share-text" };
      }
    } catch (err) {
      if (err && err.name === "AbortError") return { ok: false, how: "abort" };
    }
    return download();
  }

  window.CA_SHARE = { payloadFromRun, drawCard, shareRun };
})();
