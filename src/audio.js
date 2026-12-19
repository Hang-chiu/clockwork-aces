(() => {
  "use strict";

  // Clean 32kHz Cinematic Sky-Adventure Orchestral Score Engine with Concert Hall stereo reverb.
  const ScoreEngine = (() => {
    const rate = 32000, tau = 2 * Math.PI, size = 2048, mask = size - 1;
    const sine = new Float32Array(size), tri = new Float32Array(size), warm = new Float32Array(size);
    const bright = new Float32Array(size), brass = new Float32Array(size), bow = new Float32Array(size);
    for (let i = 0; i < size; i++) {
      const a = tau * i / size;
      sine[i] = Math.sin(a);
      warm[i] = 0.72 * Math.sin(a) + 0.28 * Math.sin(a * 2) + 0.12 * Math.sin(a * 3) + 0.05 * Math.sin(a * 4);
      for (let h = 1; h <= 10; h++) {
        if (h & 1) {
          const s = ((h - 1) >> 1) & 1 ? -1 : 1;
          tri[i] += s * (8 / (Math.PI * Math.PI)) * Math.sin(a * h) / (h * h);
        }
        bright[i] += 0.56 * Math.sin(a * h) / Math.pow(h, 1.24);
        brass[i] += 0.62 * Math.sin(a * h) / Math.pow(h, 1.08);
        bow[i] += (h % 2 === 0 ? 0.45 : 0.68) * Math.sin(a * h) / Math.pow(h, 1.18);
      }
    }
    const turn = () => new Promise((r) => setTimeout(r, 0));
    const secs = { timpani: .72, taiko: .52, snare: .21, cymbal: .95, crash: 1.15, hat: .08 };
    const hz = (m) => 440 * 2 ** ((m - 69) / 12);

    function drum(v, midi = 41) {
      const len = Math.round(rate * (secs[v] || 0.25)), a = new Float32Array(len);
      let ph = 0, ph2 = 0, seed = 294173, prev = 0, lp = 0, hp = 0, amp = 1, sw = 1;
      const decT = { timpani: .26, taiko: .19, snare: .062, cymbal: .38, crash: .46, hat: .022 }[v] || 0.08;
      const dec = Math.exp(-1 / (rate * decT));
      const pDec = Math.exp(-1 / (rate * (v === "taiko" ? .038 : v === "timpani" ? .045 : .016)));
      const baseF = hz(midi);
      for (let i = 0; i < len; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const w = seed / 2147483648 - 1, d = w - prev; prev = w;
        lp += 0.14 * (w - lp); hp += 0.42 * (d - hp);
        const end = Math.min(1, (len - i) / (rate * 0.02)), on = Math.min(1, i / (rate * 0.0018));
        let out = 0;
        if (v === "timpani") {
          ph += baseF * (1 + 0.34 * sw) * size / rate;
          ph2 += baseF * 1.50 * size / rate;
          out = 0.78 * sine[ph & mask] + 0.24 * sine[ph2 & mask] + 0.26 * lp * sw;
        } else if (v === "taiko") {
          ph += (48 + 78 * sw) * size / rate;
          ph2 += (96 + 44 * sw) * size / rate;
          out = 0.92 * sine[ph & mask] + 0.28 * warm[ph2 & mask] * sw + 0.34 * lp * (0.25 + 0.75 * sw);
        } else if (v === "snare") {
          ph += (195 + 70 * sw) * size / rate;
          out = 0.34 * sine[ph & mask] * sw + 0.74 * hp + 0.22 * lp;
        } else if (v === "hat") {
          ph += 4600 * size / rate;
          out = 0.56 * hp + 0.18 * sine[ph & mask] * sine[(ph * 1.43) & mask];
        } else {
          ph += (v === "crash" ? 2650 : 3400) * size / rate;
          ph2 += 5120 * size / rate;
          out = 0.52 * hp + 0.22 * sine[ph & mask] * sine[(ph * 1.37) & mask] + 0.12 * sine[ph2 & mask];
        }
        a[i] = out * amp * end * on; sw *= pDec; amp *= dec;
      }
      return a;
    }

    function voice(v, midi, dur) {
      const len = Math.max(1, Math.round(dur * rate)), a = new Float32Array(len);
      const step = hz(midi) * size / rate;
      const isCB = v === "contrabass", isSp = v === "spiccato", isSt = v === "strings";
      const isHn = v === "horn", isTp = v === "trumpet", isHp = v === "harp";
      const atk = Math.max(1, rate * (isHp ? .003 : isSp ? .008 : isCB ? .018 : isTp ? .026 : isHn ? .042 : .065));
      const rel = Math.max(1, rate * (isSp ? .045 : isHp ? .09 : .085));
      let p1 = 0, p2 = 211, p3 = 613, vp = 0, f1 = 0, f2 = 0, seed = 419283;
      const vr = (isTp ? 5.4 : isHn ? 4.4 : 4.8) * size / rate;
      for (let i = 0; i < len; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const n = (seed / 2147483648 - 1) * 0.028;
        const t = i / len;
        const scoop = (isHn || isTp) ? (1 - 0.014 * Math.exp(-i / (rate * 0.032))) : 1;
        const vib = (isSt || isTp || isHn) && t > 0.24 ? (isTp ? 0.0045 : 0.0034) * Math.min(1, (t - 0.24) * 3.0) : 0;
        vp += vr;
        const cs = step * scoop * (1 + vib * sine[vp & mask]);
        p1 += cs;
        p2 += cs * (isSt ? 1.0048 : isHn ? 1.0024 : isTp ? 1.0018 : isSp ? 1.0038 : isCB ? 0.5 : 2.0);
        p3 += cs * (isSt ? 0.9956 : 1.001);
        let raw = 0, cut = 0.28, amp = 1;
        if (isCB) {
          const on = Math.exp(-i / (rate * 0.045));
          raw = 0.72 * sine[p1 & mask] + 0.36 * warm[p1 & mask] + 0.24 * bow[p1 & mask] * (0.4 + 0.6 * on) + 0.16 * sine[p2 & mask];
          cut = 0.14 + 0.18 * on;
        } else if (isSp) {
          const dec = Math.exp(-i / (rate * 0.068));
          const rosin = Math.exp(-i / (rate * 0.014));
          raw = 0.58 * bow[p1 & mask] + 0.42 * bow[p2 & mask] + n * 2.2 * rosin;
          cut = 0.16 + 0.40 * dec;
          amp = 0.14 + 0.86 * dec;
        } else if (isSt) {
          const swell = 0.62 + 0.38 * Math.sin(t * Math.PI);
          raw = 0.42 * bow[p1 & mask] + 0.34 * bow[p2 & mask] + 0.30 * bow[p3 & mask];
          cut = 0.18 + 0.24 * swell;
          amp = swell;
        } else if (isHn) {
          const sw = 0.5 + 0.5 * Math.sin(Math.min(1, t * 1.15) * Math.PI);
          const lip = Math.exp(-i / (rate * 0.048));
          raw = 0.60 * brass[p1 & mask] + 0.36 * warm[p2 & mask] + n * 1.4 * lip;
          cut = 0.16 + 0.26 * (0.45 + 0.55 * sw);
        } else if (isTp) {
          const bite = Math.exp(-i / (rate * 0.036));
          raw = 0.66 * brass[p1 & mask] + 0.28 * bright[p2 & mask] + n * 1.6 * bite;
          cut = 0.26 + 0.34 * (0.55 + 0.45 * bite);
        } else {
          // Orchestral Harp / Celesta
          const pl = Math.exp(-i / (rate * 0.22));
          raw = 0.78 * sine[p1 & mask] + 0.24 * tri[p1 & mask] + 0.16 * sine[p2 & mask] * pl;
          cut = 0.44;
          amp = Math.exp(-i / (rate * 0.34));
        }
        f1 += cut * (raw - f1); f2 += Math.min(0.68, cut * 1.32) * (f1 - f2);
        a[i] = Math.min(1, i / atk) * Math.min(1, (len - i) / rel) * amp * f2;
      }
      return a;
    }

    // MAIN THEME: 136 BPM Cinematic Sky-Adventure (D Minor -> F Major / Bb -> A7 heroic loop)
    const mainChords = [
      { b: 38, s: [50, 57, 62, 65] }, { b: 34, s: [46, 53, 58, 62] }, { b: 36, s: [48, 55, 60, 64] }, { b: 38, s: [50, 57, 62, 65] }, // Dm Bb C Dm
      { b: 38, s: [50, 57, 62, 65] }, { b: 34, s: [46, 53, 58, 62] }, { b: 43, s: [50, 55, 58, 62] }, { b: 33, s: [45, 52, 57, 61] }, // Dm Bb Gm A7
      { b: 34, s: [46, 53, 57, 62] }, { b: 36, s: [48, 55, 60, 64] }, { b: 38, s: [50, 57, 62, 65] }, { b: 33, s: [45, 52, 57, 60] }, // BbMaj7 C Dm Am
      { b: 34, s: [46, 53, 58, 62] }, { b: 36, s: [48, 55, 60, 64] }, { b: 43, s: [50, 55, 58, 62] }, { b: 33, s: [45, 52, 57, 61] }, // Bb C Gm A7
    ];
    // Heroic leaping 5th & rising sky-adventure horn/trumpet motif
    const mainMel = [
      [[0, 62, 4.0], [4, 69, 4.0], [8, 70, 2.0], [10, 69, 2.0], [12, 65, 3.8]],
      [[0, 67, 4.0], [4, 65, 2.0], [6, 62, 2.0], [8, 69, 7.6]],
      [[0, 72, 4.0], [4, 70, 2.0], [6, 69, 2.0], [8, 67, 4.0], [12, 64, 3.8]],
      [[0, 65, 4.0], [4, 69, 4.0], [8, 74, 7.6]],
      [[0, 74, 4.0], [4, 72, 2.0], [6, 70, 2.0], [8, 69, 4.0], [12, 65, 3.8]],
      [[0, 67, 4.0], [4, 69, 4.0], [8, 70, 4.0], [12, 74, 3.8]],
      [[0, 74, 4.0], [4, 70, 2.0], [6, 67, 2.0], [8, 70, 4.0], [12, 74, 3.8]],
      [[0, 73, 6.0], [6, 69, 2.0], [8, 76, 7.6]],
      [[0, 77, 4.0], [4, 74, 2.0], [6, 70, 2.0], [8, 74, 4.0], [12, 77, 3.8]],
      [[0, 79, 4.0], [4, 76, 2.0], [6, 72, 2.0], [8, 76, 7.6]],
      [[0, 81, 4.0], [4, 77, 2.0], [6, 74, 2.0], [8, 74, 4.0], [12, 76, 3.8]],
      [[0, 76, 4.0], [4, 72, 4.0], [8, 69, 7.6]],
      [[0, 74, 4.0], [4, 70, 2.0], [6, 74, 2.0], [8, 77, 4.0], [12, 74, 3.8]],
      [[0, 76, 4.0], [4, 72, 2.0], [6, 76, 2.0], [8, 79, 7.6]],
      [[0, 79, 4.0], [4, 77, 2.0], [6, 74, 2.0], [8, 70, 4.0], [12, 74, 3.8]],
      [[0, 73, 4.0], [4, 76, 4.0], [8, 81, 7.6]],
    ];

    // BOSS THEME: 148 BPM High-Stakes Blockbuster Action (E Minor / Phrygian-Harmonic Minor)
    const bossChords = [
      { b: 40, s: [52, 55, 59, 64] }, { b: 36, s: [48, 52, 55, 60] }, { b: 41, s: [48, 53, 57, 60] }, { b: 35, s: [47, 51, 54, 59] }, // Em C F B7
      { b: 40, s: [52, 55, 59, 64] }, { b: 43, s: [50, 55, 59, 62] }, { b: 46, s: [50, 53, 58, 62] }, { b: 35, s: [47, 51, 54, 59] }, // Em G Bb B7
      { b: 45, s: [52, 57, 60, 64] }, { b: 40, s: [52, 55, 59, 64] }, { b: 41, s: [48, 53, 57, 60] }, { b: 35, s: [47, 51, 54, 59] }, // Am Em F B7
      { b: 36, s: [48, 52, 55, 60] }, { b: 38, s: [50, 54, 57, 62] }, { b: 40, s: [52, 55, 59, 64] }, { b: 35, s: [47, 51, 54, 59] }, // C D Em B7
    ];
    const bossMel = [
      [[0, 76, 3.0], [3, 79, 1.5], [6, 76, 2.0], [8, 83, 4.0], [12, 79, 3.8]],
      [[0, 79, 3.0], [3, 76, 1.5], [6, 72, 2.0], [8, 76, 4.0], [12, 79, 3.8]],
      [[0, 77, 3.0], [3, 81, 1.5], [6, 77, 2.0], [8, 76, 4.0], [12, 72, 3.8]],
      [[0, 75, 4.0], [4, 71, 2.0], [6, 75, 2.0], [8, 78, 7.4]],
      [[0, 76, 2.5], [3, 79, 1.5], [6, 83, 2.0], [8, 84, 4.0], [12, 83, 3.8]],
      [[0, 83, 3.0], [3, 81, 1.5], [6, 79, 2.0], [8, 76, 4.0], [12, 74, 3.8]],
      [[0, 74, 3.0], [3, 77, 1.5], [6, 82, 2.0], [8, 81, 4.0], [12, 77, 3.8]],
      [[0, 78, 3.5], [4, 75, 3.5], [8, 83, 7.6]],
      [[0, 81, 3.0], [3, 84, 1.5], [6, 81, 2.0], [8, 80, 4.0], [12, 76, 3.8]],
      [[0, 79, 3.0], [3, 83, 1.5], [6, 79, 2.0], [8, 76, 4.0], [12, 71, 3.8]],
      [[0, 77, 3.0], [3, 76, 1.5], [6, 72, 2.0], [8, 77, 4.0], [12, 81, 3.8]],
      [[0, 78, 3.5], [4, 83, 3.5], [8, 87, 7.4]],
      [[0, 84, 3.0], [3, 79, 1.5], [6, 84, 2.0], [8, 83, 4.0], [12, 79, 3.8]],
      [[0, 86, 3.0], [3, 81, 1.5], [6, 86, 2.0], [8, 84, 4.0], [12, 81, 3.8]],
      [[0, 88, 6.0], [6, 83, 2.0], [8, 88, 7.4]],
      [[0, 87, 4.0], [4, 83, 4.0], [8, 78, 7.4]],
    ];

    function reverb(L, R, frames) {
      const dL = [1187, 1523, 1949, 2411], dR = [1237, 1579, 2017, 2477], g = [0.46, 0.42, 0.39, 0.36];
      const cL = dL.map((d) => new Float32Array(d)), cR = dR.map((d) => new Float32Array(d));
      const iL = [0, 0, 0, 0], iR = [0, 0, 0, 0];
      const warmN = Math.min(frames, 16000);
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
        lpL += 0.28 * (wL * 0.23 + wR * 0.05 - lpL);
        lpR += 0.28 * (wR * 0.23 + wL * 0.05 - lpR);
        L[i] = Math.tanh((L[i] * 0.84 + lpL * 0.24) * 1.08) * 0.86;
        R[i] = Math.tanh((R[i] * 0.84 + lpR * 0.24) * 1.08) * 0.86;
      }
    }

    async function render(ctx, bpm, boss) {
      const beat = 60 / bpm, step = beat / 4, bars = 16, frames = Math.round(rate * beat * 4 * bars);
      const buf = ctx.createBuffer(2, frames, rate), L = buf.getChannelData(0), R = buf.getChannelData(1), cache = new Map();
      const chords = boss ? bossChords : mainChords, mel = boss ? bossMel : mainMel;
      let bar = 0;
      const put = (v, slot, m, span, gain, pan = 0) => {
        const key = v + "/" + m + "/" + Math.round(span * 10);
        let note = cache.get(key);
        if (!note) { note = secs[v] ? drum(v, m) : voice(v, m, step * span); cache.set(key, note); }
        let j = Math.round((bar * 16 + slot) * step * rate) % frames;
        if (j < 0) j += frames;
        const lv = gain * (boss ? 0.84 : 0.88);
        const gl = lv * Math.sqrt((1 - pan) * 0.5), gr = lv * Math.sqrt((1 + pan) * 0.5);
        for (let i = 0; i < note.length; i++) { L[j] += gl * note[i]; R[j] += gr * note[i]; if (++j === frames) j = 0; }
      };
      await turn();
      for (; bar < bars; bar++) {
        const ch = chords[bar], sec = bar >> 2, fill = bar === 7 || bar === 15;
        // Layer 1: Orchestral Percussion (Taiko, Tuned Timpani, Adventure Snare, Suspended Cymbal)
        if (boss) {
          for (const k of [0, 3, 6, 8, 11, 14]) put("taiko", k, 0, 0, k === 0 || k === 8 ? 0.42 : 0.28, -0.06);
          for (const k of [0, 6, 8, 14]) put("timpani", k, ch.b, 0, 0.34, -0.18);
          for (const k of [4, 12]) put("snare", k, 0, 0, 0.24, 0.14);
          for (let k = 0; k < 16; k += 2) put("hat", k, 0, 0, 0.08, 0.26);
        } else {
          put("taiko", 0, 0, 0, sec >= 2 ? 0.38 : 0.28, -0.04);
          if (sec >= 1) put("taiko", 8, 0, 0, 0.26, -0.04);
          put("timpani", 0, ch.b, 0, 0.30, -0.18);
          put("timpani", 6, ch.b + 7, 0, sec >= 1 ? 0.20 : 0.14, 0.18);
          if (sec >= 1) { put("snare", 4, 0, 0, sec >= 2 ? 0.18 : 0.12, 0.12); put("snare", 12, 0, 0, sec >= 2 ? 0.18 : 0.12, 0.12); }
        }
        if (bar === 0 || bar === 8 || bar === 12) put("crash", 0, 0, 0, boss ? 0.22 : 0.18, -0.22);
        if (bar === 7 || bar === 15) put("cymbal", 8, 0, 0, 0.16, 0.22);
        if (fill) {
          for (const [k, g] of [[8, .16], [10, .20], [12, .25], [13, .27], [14, .30], [15, .32]]) {
            put("timpani", k, ch.b + (k >= 12 ? 7 : 0), 0, g, (k - 12) * 0.08);
            put("snare", k, 0, 0, g * 0.65, 0.12);
          }
        }

        // Layer 2: Deep Contrabass + Tuba anchor
        put("contrabass", 0, ch.b, boss ? 7.8 : 7.8, boss ? 0.38 : 0.34, -0.04);
        put("contrabass", 8, ch.b, 7.6, boss ? 0.36 : 0.30, -0.04);

        // Layer 3: Driving Spiccato String Ostinato (relentless adventure propulsion!)
        const ostStep = boss ? 1 : 2;
        for (let k = 0; k < 16; k += ostStep) {
          const acc = k % 4 === 0 ? 1.0 : 0.66;
          const m = ch.s[(k / ostStep) % 3];
          put("spiccato", k, m + (boss && k % 2 === 1 ? 12 : 0), boss ? 1.2 : 1.7, (boss ? 0.16 : sec >= 1 ? 0.17 : 0.14) * acc, (k % 4 === 0 ? -0.32 : 0.28));
        }

        // Layer 4: Wide Lush Orchestral String Pad (pure background harmony layer)
        if (sec >= 1 || boss) {
          ch.s.forEach((m, idx) => put("strings", 0, m + (idx >= 2 ? 12 : 0), 15.6, (sec >= 2 ? 0.085 : 0.065), (idx - 1.5) * 0.28));
        }

        // Layer 5: Sparkling Harp / Celesta Arpeggios (sky-vista magic in main theme!)
        if (!boss && (sec === 0 || sec === 2)) {
          for (let k = 0; k < 16; k += 2) {
            put("harp", k, ch.s[(k >> 1) % ch.s.length] + 24, 3.5, 0.075, (k % 4 === 0 ? -0.36 : 0.36));
          }
        }

        // Layer 6: Heroic Brass Stabs (aggressive horn answers in Boss / Climax!)
        if (boss) {
          for (const k of [0, 6, 12]) ch.s.slice(0, 3).forEach((m, t) => put("horn", k, m, 2.2, 0.085, (t - 1) * 0.24));
        } else if (sec === 3) {
          for (const k of [0, 8]) ch.s.slice(0, 3).forEach((m, t) => put("horn", k, m, 3.2, 0.08, (t - 1) * 0.24));
        }

        // Layer 7: Lead Melody (Unison-that-is-not-unison: Horn -> Horn+Strings -> Trumpet+High Strings!)
        for (const [k, m, sp] of mel[bar]) {
          if (boss) {
            put("trumpet", k, m, sp, 0.20, 0.05);
            put("horn", k, m - 12, sp * 0.96, 0.14, -0.14);
            if (sec >= 1) put("strings", k, m, sp * 1.04, 0.11, -0.22);
          } else if (sec === 0) {
            put("horn", k, m, sp, 0.23, -0.05);
          } else if (sec === 1) {
            put("horn", k, m, sp, 0.19, -0.08);
            put("strings", k, m + 12, sp * 1.03, 0.10, 0.18);
          } else {
            put("trumpet", k, m, sp, 0.19, 0.06);
            put("horn", k, m - 12, sp, 0.14, -0.16);
            put("strings", k, m + 12, sp * 1.04, 0.11, 0.24);
          }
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
      this.music = this.ctx.createGain(); this.music.gain.value = 0.58; this.music.connect(this.sceneGain);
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
      ScoreEngine.render(this.ctx, boss ? 148 : 136, boss).then((buf) => {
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
