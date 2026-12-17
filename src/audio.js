(() => {
  "use strict";

  // Clean 32kHz 1930s Sky-Adventure & Big-Band procedural synthesizer with seamless stereo reverb.
  const ScoreEngine = (() => {
    const rate = 32000, tau = 2 * Math.PI, size = 2048, mask = size - 1;
    const sine = new Float32Array(size), tri = new Float32Array(size), warm = new Float32Array(size), bright = new Float32Array(size);
    for (let i = 0; i < size; i++) {
      const a = tau * i / size;
      sine[i] = Math.sin(a);
      warm[i] = 0.72 * Math.sin(a) + 0.28 * Math.sin(a * 2) + 0.11 * Math.sin(a * 3) + 0.04 * Math.sin(a * 4);
      for (let h = 1; h <= 8; h++) {
        if (h & 1) {
          const s = ((h - 1) >> 1) & 1 ? -1 : 1;
          tri[i] += s * (8 / (Math.PI * Math.PI)) * Math.sin(a * h) / (h * h);
        }
        bright[i] += 0.56 * Math.sin(a * h) / Math.pow(h, 1.28);
      }
    }
    const turn = () => new Promise((r) => setTimeout(r, 0));
    const secs = { kick: .22, snare: .19, hat: .06, ride: .26, crash: .42, rim: .05 };
    const hz = (m) => 440 * 2 ** ((m - 69) / 12);
    const swing = (slot, amt) => {
      const b = Math.floor(slot), mod = ((b % 4) + 4) % 4;
      if (slot === b) return mod === 2 ? slot + amt : (mod & 1 ? slot + amt * 0.5 : slot);
      return slot;
    };

    function drum(v) {
      const len = Math.round(rate * secs[v]), a = new Float32Array(len);
      let ph = 0, seed = 294173, prev = 0, lp = 0, hp = 0, amp = 1, sw = 1;
      const dec = Math.exp(-1 / (rate * { kick: .088, snare: .052, hat: .018, ride: .11, crash: .17, rim: .014 }[v]));
      const pDec = Math.exp(-1 / (rate * (v === "kick" ? .024 : .014)));
      for (let i = 0; i < len; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const w = seed / 2147483648 - 1, d = w - prev; prev = w;
        lp += 0.22 * (w - lp); hp += 0.42 * (d - hp);
        const end = Math.min(1, (len - i) / (rate * 0.01)), on = Math.min(1, i / (rate * 0.0012));
        let out = 0;
        if (v === "kick") { ph += (52 + 96 * sw) * size / rate; out = 0.9 * sine[ph & mask] + 0.16 * sine[(ph * 2) & mask] + 0.12 * sw * lp; }
        else if (v === "snare") { ph += (188 + 75 * sw) * size / rate; out = 0.42 * sine[ph & mask] * sw + 0.68 * hp + 0.24 * lp; }
        else if (v === "hat") { ph += 4200 * size / rate; out = 0.64 * hp + 0.22 * sine[ph & mask] * sine[(ph * 1.47) & mask]; }
        else if (v === "rim") { ph += 760 * (1 + 0.08 * sw) * size / rate; out = 0.78 * sine[ph & mask] + 0.28 * sine[(ph * 2.4) & mask] + 0.18 * hp; }
        else { ph += (v === "crash" ? 2900 : 3650) * size / rate; out = 0.50 * hp + 0.30 * sine[ph & mask] * sine[(ph * 1.37) & mask]; }
        a[i] = out * amp * end * on; sw *= pDec; amp *= dec;
      }
      return a;
    }

    function voice(v, midi, dur) {
      const len = Math.max(1, Math.round(dur * rate)), a = new Float32Array(len);
      const step = hz(midi) * size / rate;
      const isB = v === "bass", isP = v === "piano", isV = v === "vibe", isH = v === "horn", isS = v === "strings", isL = v === "lead";
      const atk = Math.max(1, rate * (isB ? .005 : isP ? .004 : isV ? .003 : isL ? .018 : isH ? .028 : .032));
      const rel = Math.max(1, rate * (isB ? .035 : isP ? .045 : .045));
      const tail = Math.exp(-1 / (rate * (isB ? .24 : isP ? .28 : .42)));
      let p1 = 0, p2 = 137, vp = 0, f1 = 0, f2 = 0, seed = 419283;
      const vr = (isL ? 5.2 : 4.6) * size / rate;
      for (let i = 0; i < len; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const n = (seed / 2147483648 - 1) * 0.025, t = i / len;
        const scoop = isL ? (1 - 0.015 * Math.exp(-i / (rate * 0.024))) : 1;
        const vib = (isL || isS) && t > 0.25 ? 0.0042 * Math.min(1, (t - 0.25) * 3.2) : 0;
        vp += vr;
        const cs = step * scoop * (1 + vib * sine[vp & mask]);
        p1 += cs; p2 += cs * (isS ? 1.0035 : isH ? 1.002 : isB ? 2.0 : 4.0);
        let raw = 0, cut = 0.32, amp = 1;
        if (isB) { const pl = Math.exp(-i / (rate * 0.026)); raw = 0.84 * sine[p1 & mask] + 0.2 * sine[p2 & mask] + 0.14 * warm[p1 & mask] * pl; cut = 0.16 + 0.22 * pl; }
        else if (isP) { const ch = Math.exp(-i / (rate * 0.032)); raw = 0.64 * warm[p1 & mask] + 0.28 * sine[p1 & mask] + 0.16 * sine[(p1 * 2) & mask] * ch; cut = 0.18 + 0.35 * ch; }
        else if (isV) { const m = Math.exp(-i / (rate * 0.02)); raw = 0.84 * sine[p1 & mask] + 0.18 * sine[p2 & mask] * m; cut = 0.42; amp = Math.exp(-i / (rate * 0.24)); }
        else if (isH) { const sw = Math.exp(-i / (rate * 0.08)); raw = 0.66 * warm[p1 & mask] + 0.26 * warm[p2 & mask] + 0.18 * bright[p1 & mask] * sw; cut = 0.22 + 0.22 * sw; }
        else if (isS) { raw = 0.56 * bright[p1 & mask] + 0.44 * warm[p2 & mask]; cut = 0.26 + 0.16 * Math.sin(t * Math.PI); }
        else { const on = Math.exp(-i / (rate * 0.04)); raw = 0.52 * tri[p1 & mask] + 0.36 * warm[p1 & mask] + 0.22 * bright[p1 & mask] * (0.45 + 0.55 * on) + n * on; cut = 0.28 + 0.28 * on; }
        f1 += cut * (raw - f1); f2 += Math.min(0.65, cut * 1.35) * (f1 - f2);
        let s = Math.min(1, i / atk) * Math.min(1, (len - i) / rel) * amp * f2;
        if (isB || isP) s *= (0.32 + 0.68 * Math.pow(tail, i * 0.48));
        a[i] = s;
      }
      return a;
    }

    const mainChords = [
      { b: 36, p: [64, 67, 71, 74] }, { b: 45, p: [60, 64, 67, 72] }, { b: 38, p: [60, 64, 65, 69] }, { b: 43, p: [59, 64, 65, 69] },
      { b: 40, p: [62, 64, 67, 71] }, { b: 45, p: [60, 64, 67, 72] }, { b: 38, p: [60, 64, 65, 69] }, { b: 43, p: [59, 64, 65, 69] },
      { b: 41, p: [60, 64, 69, 72] }, { b: 41, p: [62, 67, 71, 74] }, { b: 40, p: [62, 64, 67, 71] }, { b: 45, p: [61, 64, 67, 69] },
      { b: 38, p: [60, 64, 65, 69] }, { b: 43, p: [59, 64, 65, 69] }, { b: 36, p: [60, 64, 67, 74] }, { b: 43, p: [60, 62, 65, 69] },
    ];
    const mainMel = [
      [[0, 79, 2.5], [3, 76, 1.5], [4, 72, 2.5], [8, 74, 2.5], [12, 76, 3.2]],
      [[0, 79, 2.5], [3, 81, 1.5], [4, 76, 3.2], [10, 74, 2.0], [12, 72, 3.2]],
      [[0, 74, 2.5], [3, 76, 1.5], [4, 77, 2.5], [8, 76, 2.5], [12, 74, 3.2]],
      [[0, 76, 2.5], [4, 74, 2.5], [8, 71, 2.8], [12, 74, 2.8]],
      [[0, 79, 2.5], [3, 76, 1.5], [4, 79, 2.5], [8, 83, 2.5], [12, 79, 3.2]],
      [[0, 81, 2.5], [3, 79, 1.5], [4, 76, 3.2], [10, 72, 2.2], [12, 76, 3.2]],
      [[0, 77, 2.5], [3, 76, 1.5], [4, 74, 2.5], [8, 72, 2.5], [12, 74, 3.2]],
      [[0, 76, 3.2], [4, 74, 3.2], [8, 72, 5.2]],
      [[0, 81, 2.5], [3, 81, 1.5], [4, 84, 2.8], [8, 81, 2.5], [12, 79, 3.2]],
      [[0, 83, 2.5], [3, 81, 1.5], [4, 79, 2.8], [8, 74, 2.5], [12, 79, 3.2]],
      [[0, 79, 2.5], [3, 76, 1.5], [4, 83, 2.8], [8, 81, 2.5], [12, 79, 3.2]],
      [[0, 79, 2.5], [4, 76, 2.5], [8, 73, 2.8], [12, 76, 3.0]],
      [[0, 77, 2.5], [3, 76, 1.5], [4, 74, 2.5], [8, 76, 2.5], [12, 77, 3.2]],
      [[0, 79, 2.5], [3, 81, 1.5], [4, 83, 2.8], [8, 79, 2.5], [12, 74, 3.2]],
      [[0, 76, 3.5], [4, 79, 3.5], [8, 84, 5.5]],
      [[4, 79, 2.5], [8, 76, 2.5], [12, 74, 2.8]],
    ];
    const bossChords = [
      { b: 45, p: [60, 64, 67, 71] }, { b: 41, p: [60, 64, 69, 72] }, { b: 38, p: [60, 64, 65, 69] }, { b: 40, p: [59, 62, 64, 68] },
      { b: 45, p: [60, 64, 67, 71] }, { b: 43, p: [59, 62, 64, 67] }, { b: 41, p: [60, 64, 69, 72] }, { b: 40, p: [59, 62, 64, 68] },
      { b: 38, p: [60, 64, 65, 69] }, { b: 45, p: [60, 64, 67, 72] }, { b: 47, p: [59, 62, 65, 69] }, { b: 40, p: [59, 62, 64, 68] },
      { b: 41, p: [60, 64, 69, 72] }, { b: 43, p: [59, 62, 64, 67] }, { b: 45, p: [60, 64, 67, 71] }, { b: 40, p: [59, 62, 64, 68] },
    ];
    const bossMel = [
      [[0, 81, 2.2], [4, 76, 1.8], [6, 79, 1.8], [8, 81, 2.4], [12, 76, 2.8]],
      [[0, 77, 2.2], [4, 76, 1.8], [6, 72, 1.8], [8, 77, 2.4], [12, 76, 2.8]],
      [[0, 74, 2.2], [4, 76, 1.8], [6, 77, 1.8], [8, 81, 2.4], [12, 79, 2.8]],
      [[0, 76, 3.0], [4, 74, 2.2], [8, 71, 2.8], [12, 76, 2.8]],
      [[0, 81, 2.2], [4, 83, 1.8], [6, 84, 2.2], [10, 83, 2.0], [12, 81, 2.8]],
      [[0, 79, 2.2], [4, 81, 1.8], [6, 83, 2.2], [10, 79, 2.0], [12, 76, 2.8]],
      [[0, 77, 2.2], [4, 76, 1.8], [6, 77, 1.8], [8, 81, 2.6], [12, 77, 2.8]],
      [[0, 76, 2.6], [4, 80, 2.8], [8, 83, 5.2]],
      [[0, 81, 2.2], [3, 84, 1.6], [6, 81, 2.0], [8, 77, 2.4], [12, 76, 2.8]],
      [[0, 79, 2.2], [3, 81, 1.6], [6, 76, 2.0], [8, 72, 2.4], [12, 76, 2.8]],
      [[0, 74, 2.2], [4, 77, 2.2], [8, 81, 2.4], [12, 77, 2.8]],
      [[0, 76, 2.8], [4, 80, 2.8], [8, 83, 5.2]],
      [[0, 81, 2.2], [4, 79, 1.8], [6, 77, 2.0], [8, 76, 2.4], [12, 77, 2.8]],
      [[0, 79, 2.2], [4, 81, 1.8], [6, 83, 2.0], [8, 84, 2.6], [12, 79, 2.8]],
      [[0, 81, 3.2], [4, 83, 2.8], [8, 84, 5.2]],
      [[0, 83, 2.6], [4, 80, 2.6], [8, 76, 4.8]],
    ];

    function reverb(L, R, frames) {
      const dL = [919, 1187, 1481, 1789], dR = [967, 1231, 1523, 1847], g = [0.43, 0.39, 0.36, 0.33];
      const cL = dL.map((d) => new Float32Array(d)), cR = dR.map((d) => new Float32Array(d));
      const iL = [0, 0, 0, 0], iR = [0, 0, 0, 0];
      const warmN = Math.min(frames, 12800);
      for (let w = frames - warmN; w < frames; w++) {
        for (let k = 0; k < 4; k++) {
          cL[k][iL[k]] = L[w] + cL[k][iL[k]] * g[k]; cR[k][iR[k]] = R[w] + cR[k][iR[k]] * g[k];
          if (++iL[k] === dL[k]) iL[k] = 0; if (++iR[k] === dR[k]) iR[k] = 0;
        }
      }
      let lpL = 0, lpR = 0;
      for (let i = 0; i < frames; i++) {
        let wL = 0, wR = 0;
        for (let k = 0; k < 4; k++) {
          const oL = cL[k][iL[k]], oR = cR[k][iR[k]];
          cL[k][iL[k]] = L[i] + oL * g[k]; cR[k][iR[k]] = R[i] + oR * g[k];
          wL += oL; wR += oR;
          if (++iL[k] === dL[k]) iL[k] = 0; if (++iR[k] === dR[k]) iR[k] = 0;
        }
        lpL += 0.34 * (wL * 0.22 + wR * 0.04 - lpL);
        lpR += 0.34 * (wR * 0.22 + wL * 0.04 - lpR);
        L[i] = Math.tanh((L[i] * 0.9 + lpL * 0.18) * 1.04) * 0.86;
        R[i] = Math.tanh((R[i] * 0.9 + lpR * 0.18) * 1.04) * 0.86;
      }
    }

    async function render(ctx, bpm, boss) {
      const beat = 60 / bpm, step = beat / 4, bars = 16, frames = Math.round(rate * beat * 4 * bars);
      const buf = ctx.createBuffer(2, frames, rate), L = buf.getChannelData(0), R = buf.getChannelData(1), cache = new Map();
      const chords = boss ? bossChords : mainChords, mel = boss ? bossMel : mainMel, sw = boss ? 0.1 : 0.22;
      let bar = 0;
      const put = (v, slot, m, span, gain, pan = 0, useSw = true) => {
        const key = v + "/" + m + "/" + Math.round(span * 10);
        let note = cache.get(key);
        if (!note) { note = secs[v] ? drum(v) : voice(v, m, step * span); cache.set(key, note); }
        let j = Math.round((bar * 16 + (useSw ? swing(slot, sw) : slot)) * step * rate) % frames;
        if (j < 0) j += frames;
        const lv = gain * (boss ? 0.88 : 0.96), gl = lv * Math.sqrt((1 - pan) * 0.5), gr = lv * Math.sqrt((1 + pan) * 0.5);
        for (let i = 0; i < note.length; i++) { L[j] += gl * note[i]; R[j] += gr * note[i]; if (++j === frames) j = 0; }
      };
      await turn();
      for (; bar < bars; bar++) {
        const ch = chords[bar], sec = bar >> 2, fill = bar === 7 || bar === 15;
        if (boss) {
          for (const k of [0, 4, 6, 8, 12, 14]) put("kick", k, 0, 0, k === 0 || k === 8 ? 0.56 : 0.42, -0.02, false);
          put("snare", 4, 0, 0, 0.36, 0.06, false); put("snare", 12, 0, 0, 0.38, 0.06, false);
          for (let k = 0; k < 16; k += 2) put("hat", k, 0, 0, k % 4 === 2 ? 0.18 : 0.12, 0.22, false);
        } else {
          for (const k of [0, 8, 10]) put("kick", k, 0, 0, k === 0 ? 0.54 : 0.38, -0.02);
          put("snare", 4, 0, 0, 0.27, 0.08); put("snare", 12, 0, 0, 0.29, 0.08);
          for (const k of [0, 4, 6, 8, 12, 14]) put(sec >= 2 ? "ride" : "hat", k, 0, 0, k % 4 === 0 ? 0.16 : 0.13, 0.24);
        }
        if (bar === 0 || bar === 8) put("crash", 0, 0, 0, boss ? 0.22 : 0.18, -0.26, false);
        if (fill) for (const [k, g] of [[10, .16], [12, .2], [14, .24], [15, .22]]) put(bar === 15 && boss ? "snare" : "rim", k, 0, 0, g, (k - 12) * .12, false);
        if (boss) {
          for (let b = 0; b < 4; b++) { put("bass", b * 4, ch.b, 2.2, b === 0 ? 0.58 : 0.48, -0.04, false); put("bass", b * 4 + 2, ch.b + 12, 1.4, 0.34, 0.04, false); }
        } else {
          put("bass", 0, ch.b, 3.6, 0.58, -0.05); put("bass", 4, ch.b + 12, 2.0, 0.36, -0.03);
          put("bass", 6, ch.b + 7, 2.2, 0.38, -0.04); put("bass", 8, ch.b, 3.4, 0.52, -0.05); put("bass", 12, ch.b + 7, 2.8, 0.44, -0.04);
        }
        for (const k of (boss ? [0, 4, 8, 12] : [0, 6, 10])) {
          ch.p.forEach((m, t) => put(boss ? "strings" : "piano", k, m, k === 0 ? 3.8 : 2.2, k === 0 ? 0.14 : 0.11, (t - 1.5) * 0.2, !boss));
        }
        if (!boss && sec >= 1) ch.p.forEach((m, t) => { if (sec === 2 || bar % 2 === 0) put("horn", 0, m, 6.5, sec === 2 ? 0.095 : 0.075, (t - 1.5) * 0.24); put("vibe", 2 + t * 3, m + 12, 2.4, sec === 2 ? 0.11 : 0.07, t % 2 ? -0.35 : 0.35); });
        else if (boss && sec >= 1) ch.p.forEach((m, t) => put("horn", 0, m, 5.5, 0.095, (t - 1.5) * 0.26, false));
        for (const [k, m, sp] of mel[bar]) {
          put("lead", k, m, sp, boss ? 0.25 : 0.24, -0.04, !boss);
          if (sec === 2 && !boss) put("vibe", k, m, sp * 0.9, 0.075, 0.18, true);
        }
        await turn();
      }
      reverb(L, R, frames);
      return buf;
    }
    return { render };
  })();

  const AudioSys = {
    ctx: null, master: null, sfx: null, music: null, mainGain: null, bossGain: null, sceneGain: null,
    muted: (() => { try { return localStorage.getItem("ca_muted") === "1"; } catch (e) { return false; } })(),
    bpm: 130, mainSrc: null, bossSrc: null, loadingMain: false, loadingBoss: false, _sceneVol: 0.65, _bossOn: false,
    lastImpact: -1, lastTesla: -1, lastAlert: -1, anchor: 0, anchored: false,

    init() {
      if (this.ctx) { this.wake(); return; }
      const AC = typeof window !== "undefined" && (window.AudioContext || window.webkitAudioContext);
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.88;
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -12; comp.ratio.value = 6;
      this.master.connect(comp); comp.connect(this.ctx.destination);

      this.sfx = this.ctx.createGain(); this.sfx.gain.value = 0.88; this.sfx.connect(this.master);
      this.sceneGain = this.ctx.createGain(); this.sceneGain.gain.value = 0.65; this.sceneGain.connect(this.master);
      this.music = this.ctx.createGain(); this.music.gain.value = 0.48; this.music.connect(this.sceneGain);
      this.mainGain = this.ctx.createGain(); this.mainGain.gain.value = 1; this.mainGain.connect(this.music);
      this.bossGain = this.ctx.createGain(); this.bossGain.gain.value = 0; this.bossGain.connect(this.music);
      this.startBgm(false); this.startBgm(true);
    },
    wake() { if (this.ctx && (this.ctx.state === "suspended" || this.ctx.state === "interrupted")) this.ctx.resume?.().catch?.(() => {}); },
    setMuted(m) {
      this.muted = m; try { localStorage.setItem("ca_muted", m ? "1" : "0"); } catch (e) {}
      if (this.master && this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.88, this.ctx.currentTime, 0.02);
    },
    startBgm(boss) {
      if (!this.ctx) return;
      if (boss ? (this.bossSrc || this.loadingBoss) : (this.mainSrc || this.loadingMain)) return;
      if (boss) this.loadingBoss = true; else this.loadingMain = true;
      ScoreEngine.render(this.ctx, this.bpm, boss).then((buf) => {
        if (!this.ctx) return;
        const src = this.ctx.createBufferSource();
        src.buffer = buf; src.loop = true;
        src.connect(boss ? this.bossGain : this.mainGain);
        const now = this.ctx.currentTime;
        if (!this.anchored) { this.anchor = now + 0.06; this.anchored = true; }
        const startAt = Math.max(now + 0.02, this.anchor);
        const off = ((startAt - this.anchor) % buf.duration + buf.duration) % buf.duration;
        src.start(startAt, off);
        if (boss) this.bossSrc = src; else this.mainSrc = src;
      }).catch(() => {}).finally(() => { if (boss) this.loadingBoss = false; else this.loadingMain = false; });
    },
    syncScene(vol) {
      if (!this.ctx || !this.sceneGain || this._sceneVol === vol) return;
      this._sceneVol = vol;
      const t = this.ctx.currentTime;
      this.sceneGain.gain.cancelScheduledValues(t);
      this.sceneGain.gain.setValueAtTime(this.sceneGain.gain.value, t);
      this.sceneGain.gain.linearRampToValueAtTime(vol, t + 0.35);
    },
    syncBoss(on) {
      if (!this.ctx || !this.mainGain || !this.bossGain || this._bossOn === on) return;
      this._bossOn = on;
      const t = this.ctx.currentTime;
      this.mainGain.gain.linearRampToValueAtTime(on ? 0.05 : 1, t + 0.65);
      this.bossGain.gain.linearRampToValueAtTime(on ? 1 : 0, t + 0.65);
    },
    tone(freq, dur, type, gain, delay = 0, pan = 0) {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime + delay;
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = type || "triangle"; o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(gain, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.02, dur));
      if (this.ctx.createStereoPanner) {
        const p = this.ctx.createStereoPanner(); p.pan.value = pan;
        o.connect(g); g.connect(p); p.connect(this.sfx);
      } else { o.connect(g); g.connect(this.sfx); }
      o.start(t); o.stop(t + dur + 0.03);
    },
    slide(f0, f1, dur, type, gain, delay = 0) {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime + delay;
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = type || "sine"; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
      g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + dur + 0.02);
    },
    uiClick(kind = "tap") {
      if (kind === "confirm") { this.tone(587, .07, "triangle", .14); this.tone(880, .10, "sine", .12, .035); }
      else if (kind === "buy") { this.tone(659.25, .07, "triangle", .15); this.tone(987.77, .12, "sine", .14, .04); }
      else if (kind === "back") { this.slide(440, 290, .09, "triangle", .12); }
      else if (kind === "denied" || kind === "error") { this.tone(190, .11, "sawtooth", .10); }
      else this.tone(660, .055, "sine", .10);
    },
    uiBounce() { this.slide(320, 620, .07, "sine", .09); },
    coinFly() { this.tone(1318.5, .05, "sine", .11); this.tone(1760, .07, "triangle", .09, .025); },
    starStamp(idx = 0) {
      const f = [523.25, 659.25, 783.99][idx % 3];
      this.slide(180, 58, .12, "triangle", .20);
      this.tone(f, .22, "triangle", .16, .02);
      this.tone(f * 2, .16, "sine", .10, .04);
    },
    shoot() { this.slide(520, 310, .055, "triangle", .055); },
    noiseHit(dur, lpFreq, gain, delay = 0) {
      if (!this.ctx || this.muted || !this.ctx.createBufferSource) return;
      const sr = this.ctx.sampleRate || 32000;
      const len = Math.max(64, Math.floor(sr * dur));
      const buf = this.ctx.createBuffer(1, len, sr);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const f = this.ctx.createBiquadFilter();
      f.type = "lowpass"; f.frequency.value = lpFreq;
      const g = this.ctx.createGain();
      const t = this.ctx.currentTime + delay;
      g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f); f.connect(g); g.connect(this.sfx);
      src.start(t); src.stop(t + dur + 0.02);
    },
    hit(armored, combo = 0) {
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime; if (now - this.lastImpact < 0.036) return; this.lastImpact = now;
      const mul = 1 + Math.min(12, combo) * 0.03;
      this.tone((armored ? 760 : 440) * mul, .048, "triangle", armored ? .10 : .08);
      this.noiseHit(0.04, armored ? 2200 : 1400, armored ? 0.08 : 0.055);
    },
    kill(big = false, combo = 0) {
      const m = 1 + Math.min(8, combo) * 0.03;
      this.slide(big ? 145 : 230, big ? 38 : 62, big ? .30 : .16, "sawtooth", big ? .24 : .15);
      this.noiseHit(big ? 0.32 : 0.16, big ? 1100 : 1650, big ? 0.22 : 0.13);
      this.tone((big ? 587 : 520) * m, big ? .16 : .09, "triangle", big ? .16 : .12, .02);
    },
    pinkAbsorb(combo = 0) {
      const m = 1 + Math.min(10, combo) * 0.055;
      this.slide(560 * m, 1420 * m, .13, "sine", .15);
      this.tone(1760 * m, .10, "triangle", .10, .04);
    },
    ultActivate() {
      [293.66, 369.99, 440, 587.33, 739.99].forEach((f, i) => this.tone(f, .34, "triangle", .15, i * .045, (i - 2) * .12));
    },
    switchStinger() { [392, 523.25, 659.25, 783.99].forEach((f, i) => this.tone(f, i === 3 ? .25 : .10, "triangle", .16, i * .035)); },
    alertSiren() {
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime; if (now - this.lastAlert < 0.7) return; this.lastAlert = now;
      this.slide(660, 960, .20, "sawtooth", .10); this.slide(660, 960, .20, "sawtooth", .10, .22);
    },
    teslaZap() {
      if (!this.ctx || this.muted) return;
      const now = this.ctx.currentTime; if (now - this.lastTesla < 0.12) return; this.lastTesla = now;
      this.slide(1320, 640, .06, "sawtooth", .07);
    },
    evoFanfare() { [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => this.tone(f, i === 4 ? .4 : .15, "triangle", .16, i * .055)); },
    wheelTick() { this.tone(920, .035, "triangle", .11); },
    wheelWin() { [587.33, 739.99, 880, 1174.66].forEach((f, i) => this.tone(f, .22, "triangle", .16, i * .06)); },
    barBreak() { this.slide(520, 260, .18, "sawtooth", .15); this.tone(880, .16, "triangle", .14, .05); },
    clearSlam() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, i === 3 ? .48 : .14, "triangle", .18, i * .05)); },
    crateBreak() { [659.25, 880, 1174.66].forEach((f, i) => this.tone(f, .12, "triangle", .14, i * .04)); },
    focusPickup() { [880, 1174.66, 1567.98].forEach((f, i) => this.tone(f, .12, "sine", .15, i * .04)); },
    pinkStarSpawn() { this.tone(1318.5, .10, "sine", .10); this.tone(1760, .13, "triangle", .10, .05); },
    comicPanel() { this.slide(220, 440, .10, "triangle", .14); },
    bossEnter() { this.slide(240, 82, .55, "sawtooth", .18); this.tone(146.83, .45, "triangle", .20, .12); },
    bombLaunch() {
      this.tone(196, .08, "sawtooth", .15);
      [293.66, 369.99, 440, 587.33].forEach((f, i) => this.tone(f, .24, "triangle", .15, i * .045));
    },
    bombWhistle() { this.slide(1220, 360, .34, "sine", .085); },
    hurt() { this.slide(260, 75, .24, "sawtooth", .20); },
    introFanfare() { [392, 493.88, 587.33, 783.99].forEach((f, i) => this.tone(f, i === 3 ? .38 : .12, "triangle", .14, i * .08)); },
  };

  window.CA_AUDIO = { ScoreEngine, AudioSys };
})();
