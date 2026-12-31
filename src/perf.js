(() => {
  "use strict";

  const STEP = 1 / 60;
  const MAX_STEPS = 12;
  const MAX_FRAME = 0.2;

  const state = {
    quality: "high",
    fps: 60,
    avgFps: 60,
    dprCap: 2,
    particleCap: 300,
    samples: [],
    lowT: 0,
    highT: 0,
  };

  function noteFrame(rawDt) {
    const dt = Math.max(0.001, Number(rawDt) || STEP);
    const fps = 1 / dt;
    state.fps = fps;
    state.samples.push(fps);
    if (state.samples.length > 45) state.samples.shift();
    const avg = state.samples.reduce((a, b) => a + b, 0) / state.samples.length;
    state.avgFps = avg;
    if (avg < 40) {
      state.lowT += dt;
      state.highT = 0;
      if (state.lowT >= 1.2) setQuality("low");
    } else if (avg > 52) {
      state.highT += dt;
      state.lowT = 0;
      if (state.highT >= 2.4) setQuality("high");
    } else {
      state.lowT = 0;
      state.highT = 0;
    }
    return state;
  }

  function setQuality(q) {
    state.quality = q === "low" ? "low" : "high";
    state.dprCap = state.quality === "low" ? 1 : 2;
    state.particleCap = state.quality === "low" ? 140 : 300;
    return state.quality;
  }

  function dprCap() {
    return state.dprCap;
  }

  function particleCap() {
    return state.particleCap;
  }

  // Fixed-step accumulator: low FPS still advances real time, never slow-mo.
  function consume(acc, rawDt) {
    let a = (Number(acc) || 0) + Math.min(MAX_FRAME, Math.max(0, Number(rawDt) || 0));
    let steps = 0;
    while (a >= STEP && steps < MAX_STEPS) {
      a -= STEP;
      steps++;
    }
    if (steps >= MAX_STEPS) a = 0;
    return { acc: a, steps, step: STEP };
  }

  window.CA_PERF = {
    STEP, MAX_STEPS, MAX_FRAME, state, noteFrame, setQuality, dprCap, particleCap, consume,
  };
})();
