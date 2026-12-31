(() => {
  "use strict";

  const { PILOTS, BOSSES, Meta } = window.CA_DATA;

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  function dateKey(d = new Date()) {
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }

  function yesterdayKey(d = new Date()) {
    const y = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1);
    return dateKey(y);
  }

  function hashStr(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function specFor(key) {
    const h = hashStr("clockwork-aces-daily-" + key);
    const pilot = PILOTS[h % PILOTS.length];
    const boss = BOSSES[(h >>> 5) % BOSSES.length];
    return {
      dateKey: key,
      seed: h,
      pilotId: pilot.id,
      pilotName: pilot.name,
      bossKind: boss.kind,
      bossName: boss.name,
      waves: 5,
    };
  }

  function todaySpec() {
    return specFor(dateKey());
  }

  function load() {
    return Meta.daily || {
      date: "",
      streak: 0,
      lastClear: "",
      bestScore: 0,
      missions: null,
    };
  }

  function missionsFor(key) {
    const h = hashStr("missions-" + key);
    const pool = [
      { id: "pinks", title: "吸收 12 顆粉紅彈", goal: 12, key: "pinks" },
      { id: "ult", title: "發動 1 次王牌奧義", goal: 1, key: "ults" },
      { id: "bomb", title: "投下 1 次地毯轟炸", goal: 1, key: "bombs" },
      { id: "wave", title: "抵達第 4 波", goal: 4, key: "wave" },
      { id: "graze", title: "擦彈 18 次", goal: 18, key: "graze" },
      { id: "boss", title: "擊破 1 艘魔王艦", goal: 1, key: "bosses" },
    ];
    const a = pool[h % pool.length];
    const b = pool[(h >>> 4) % pool.length];
    const c = pool[(h >>> 8) % pool.length];
    const uniq = [];
    for (const m of [a, b, c, pool[0], pool[1], pool[2]]) {
      if (!uniq.some((x) => x.id === m.id)) uniq.push({ ...m, progress: 0, done: false });
      if (uniq.length === 3) break;
    }
    return uniq;
  }

  function ensureToday() {
    const key = dateKey();
    const cur = load();
    if (cur.date !== key) {
      cur.date = key;
      cur.missions = missionsFor(key);
      cur.todayBest = 0;
      cur.clearedToday = false;
      Meta.daily = cur;
      Meta.save();
    } else if (!cur.missions) {
      cur.missions = missionsFor(key);
      Meta.daily = cur;
    }
    return cur;
  }

  function noteRun(G, player) {
    const cur = ensureToday();
    const stats = {
      pinks: G.pinks || 0,
      ults: G.ultsUsed || 0,
      bombs: G.bombsUsed || 0,
      wave: G.wave || 1,
      graze: G.graze || 0,
      bosses: G.bossesKilled || 0,
    };
    for (const m of cur.missions) {
      const v = stats[m.key] || 0;
      m.progress = Math.max(m.progress || 0, Math.min(m.goal, v));
      m.done = m.progress >= m.goal;
    }
    if ((G.score || 0) > (cur.todayBest || 0)) cur.todayBest = G.score;
    Meta.daily = cur;
    Meta._dirty = true;
    return cur;
  }

  function markDailyClear(score) {
    const cur = ensureToday();
    const key = dateKey();
    if (!cur.clearedToday) {
      if (cur.lastClear === yesterdayKey()) cur.streak = (cur.streak || 0) + 1;
      else if (cur.lastClear !== key) cur.streak = 1;
      cur.lastClear = key;
      cur.clearedToday = true;
      Meta.points += 180 + Math.min(220, (cur.streak || 1) * 20);
    }
    if (score > (cur.bestScore || 0)) cur.bestScore = score;
    Meta.daily = cur;
    Meta.save();
    return cur;
  }

  window.CA_DAILY = {
    dateKey, yesterdayKey, hashStr, specFor, todaySpec, ensureToday, noteRun, markDailyClear, missionsFor,
  };
})();
