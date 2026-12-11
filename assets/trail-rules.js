// Classic script so the static file preview and the Worker's replay use the same rules.
(() => {
  const hz = 120, gravity = 480, impulse = 215;
  const shapes = [
    {name: "rock", width: 20, height: 14},
    {name: "stones", width: 36, height: 16},
    {name: "tree", width: 22, height: 28}
  ];

  function random(g) {
    g.seed = (Math.imul(g.seed, 1664525) + 1013904223) >>> 0;
    return g.seed / 4294967296;
  }

  function spawn(g) {
    const previous = g.shape;
    let index = Math.floor(random(g) * (previous === null ? 3 : 2));
    if (previous !== null && index >= previous) ++index;
    g.shape = index;
    const s = shapes[index];
    const progress = Math.max(0, g.score - 3);
    const pressure = progress / (progress + 5);
    const oldPace = g.pace;
    g.pace = g.score < 3 ? 180 * 1.24 ** g.score : 343 + 257 * pressure;
    g.scaleX = 1 + pressure * (s.name === "stones" ? 1.9 : 0.6);
    g.scaleY = 1 + pressure * (s.name === "tree" ? 0.42 : 1);
    g.name = s.name === "stones" && pressure > 0.25 && random(g) < pressure ? "cluster" : s.name;
    g.width = (g.name === "cluster" ? 52 : s.width) * g.scaleX;
    g.obstacleHeight = s.height * g.scaleY;
    if (previous === null) g.x = 480;
    else if (g.score < 3) g.x = 480 + random(g) * 100;
    else {
      // Measure from the previous trailing edge clearing the hiker to the next leading edge.
      // A full jump lasts ~0.90 s; even the tightest pair leaves a landing/relaunch margin.
      const gapSeconds = 1.08 + (1 - pressure) * 0.30 + random(g) * 0.32;
      g.x = Math.max(480, 86 + (gapSeconds - 70 / oldPace) * g.pace);
    }
  }

  function create(seed) {
    const g = {seed: seed >>> 0, tick: 0, score: 0, crashed: false, shape: null,
      jumpAge: 0, height: 0, pace: 180};
    spawn(g);
    return g;
  }

  function jump(g) {
    if (g.crashed || g.jumpAge !== 0) return false;
    g.jumpAge = 1;
    return true;
  }

  function step(g) {
    if (g.crashed) return;
    ++g.tick;
    if (g.jumpAge) {
      const t = g.jumpAge++ / hz;
      g.height = Math.max(0, t * (impulse - gravity * t / 2));
      if (!g.height) g.jumpAge = 0;
    }
    const previousRight = g.x + g.width;
    g.x -= g.pace / hz;
    const right = g.x + g.width;
    if (g.x < 86 && right > 70 && g.height < g.obstacleHeight) g.crashed = true;
    else if (previousRight > 70 && right <= 70) ++g.score;
    else if (right < 0) spawn(g);
  }

  globalThis.TrailRules = Object.freeze({version: 1, hz, maxTicks: hz * 600, create, jump, step});
})();
