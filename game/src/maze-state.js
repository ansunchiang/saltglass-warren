/* Central game state factory, Depth loading, restart, finish transition, particles, and toasts */
window.SW = window.SW || {};

function createInitialGameState(baseSeed) {
  const { GAMEPLAY } = window.SW.CONFIG;
  const seed = typeof baseSeed === 'number' && !Number.isNaN(baseSeed) ? baseSeed : GAMEPLAY.defaultSeed;
  const state = {
    mode: 'title', paused: false, mapOverlay: false, baseSeed: seed, depth: 1, elapsedTime: 0,
    maze: null, fog: null, brine: null, sliding: null, player: null,
    trail: [], chalks: Object.create(null), hintPath: [], hintTimer: 0,
    camera: { x: 0, y: 0, zoom: 1, targetZoom: 1, shake: 0 },
    hoverTile: null, hoverPath: null, heldDirs: [], particles: [], ambientMotes: [],
    toast: { text: '', color: '#ffd15c', timer: 0 },
    finishBurstTimer: 0, finishCardDelay: 0, lastDepthSummary: null, isNewRunBest: false,
    stats: window.SW.STATS.createRunStats(), bests: window.SW.SAVES.loadSavedBests(),
    muted: false, uiHitboxes: [], labelOverflowWarnings: [],
  };
  loadDepthIntoState(state, 1, false);
  return state;
}

function loadDepthIntoState(state, depthNumber, preserveRunStats) {
  const { GAMEPLAY } = window.SW.CONFIG;
  const def = window.SW.DEPTHS.getDepthDefinition(depthNumber);
  const maze = window.SW.GENERATOR.generateMazeForDepth(depthNumber, state.baseSeed);
  const fog = window.SW.FOG.createFogOfWar(maze);
  const brine = window.SW.BRINE.createBrineState(maze, def);
  const sliding = window.SW.SLIDING.createSlidingWallsState();

  state.depth = depthNumber; state.maze = maze; state.fog = fog; state.brine = brine; state.sliding = sliding;
  state.chalks = Object.create(null); state.hintPath = []; state.hintTimer = 0;
  state.hoverTile = null; state.hoverPath = null; state.heldDirs = []; state.particles = [];
  state.finishBurstTimer = 0; state.finishCardDelay = 0; state.mapOverlay = false; state.paused = false;

  if (!preserveRunStats) state.stats = window.SW.STATS.createRunStats();
  else window.SW.STATS.resetDepthStats(state.stats);

  const sx = maze.start.x, sy = maze.start.y;
  state.player = {
    x: sx, y: sy, renderX: sx, renderY: sy, fromX: sx, fromY: sy, toX: sx, toY: sy,
    facingX: 1, facingY: 0, moving: false, moveElapsed: 0, moveDuration: GAMEPLAY.baseMoveMs / 1000,
    strideBob: 0, bufferedDir: null, autoPath: [], bumpX: 0, bumpY: 0, bumpTimer: 0, warpFlash: 0,
    oil: GAMEPLAY.maxOil, keyMask: 0, pickaxeCharges: def.pickaxeCharges,
    compassCharges: GAMEPLAY.compassUsesPerDepth, compassTimer: 0, lastRuneIdx: -1,
    inDeadEndPocket: false, deadEndCounted: false,
  };
  state.trail = [{ x: sx, y: sy, breakBefore: false }];

  window.SW.FOG.revealAroundCell(maze, fog, sx, sy, window.SW.FOG.getLanternVisionRadius(state.player.oil), 0);
  state.camera.x = (sx + 0.5) * maze.tileSize; state.camera.y = (sy + 0.5) * maze.tileSize;
  state.camera.zoom = 1; state.camera.targetZoom = 1; state.camera.shake = 0;

  const rng = window.SW.RNG.createSeededRandom(maze.seed ^ 0x55aa33);
  state.ambientMotes = [];
  const count = Math.min(68, Math.floor(maze.width * maze.height * 0.18));
  for (let i = 0; i < count; i++) {
    state.ambientMotes.push({ x: rng.range(1, maze.width - 1), y: rng.range(1, maze.height - 1), vx: rng.range(-0.12, 0.12), vy: rng.range(-0.18, -0.04), size: rng.range(1.2, 2.8), phase: rng.range(0, Math.PI * 2), warm: rng.chance(0.42) });
  }
  if (window.SW.CRYSTALS && window.SW.CRYSTALS.invalidateMazeCache) window.SW.CRYSTALS.invalidateMazeCache();
}

function startNewRun(state, depthNumber) {
  const d = depthNumber || 1;
  loadDepthIntoState(state, d, false);
  state.mode = 'playing'; state.paused = false;
  const def = window.SW.DEPTHS.getDepthDefinition(d);
  showToast(state, `Depth ${d}: ${def.name} — ${def.subtitle}`, '#ffd15c', 4.0);
  window.SW.AUDIO.ensureStarted();
  window.SW.AUDIO.playUiBlip(true);
}

function restartCurrentDepth(state) {
  if (state.mode !== 'playing' && state.mode !== 'depth_clear') return;
  const keep = {
    runTimeSec: state.stats.runTimeSec, totalSteps: state.stats.totalSteps,
    totalWrongTurns: state.stats.totalWrongTurns, toolsUsed: state.stats.toolsUsed,
    oilDarkSteps: state.stats.oilDarkSteps, depthRecords: state.stats.depthRecords.slice(),
    restarts: state.stats.restarts + 1,
  };
  loadDepthIntoState(state, state.depth, true);
  Object.assign(state.stats, keep);
  state.mode = 'playing';
  showToast(state, `Depth ${state.depth} restarted (clock keeps running)`, '#ffd15c');
  window.SW.AUDIO.playUiBlip(false);
}

function completeCurrentDepth(state) {
  const { maze, stats, player } = state;
  const stars = window.SW.STATS.calculateDepthStars(stats.depthTimeSec, stats.depthSteps, stats.depthWrongTurns, maze);
  const { bests, isNewBest } = window.SW.SAVES.recordDepthBest(state.depth, stats.depthTimeSec, stats.depthSteps, stars);
  state.bests = bests;

  const summary = {
    depth: state.depth, name: maze.name, timeSec: stats.depthTimeSec, parTimeSec: maze.parTimeSec,
    steps: stats.depthSteps, parSteps: maze.parSteps, wrongTurns: stats.depthWrongTurns,
    oilLeft: Math.round(player.oil), oilUsed: Math.round(stats.depthOilUsed),
    exploredPercent: state.fog.exploredPercent, stars, isNewBest,
  };
  const prevIdx = stats.depthRecords.findIndex((r) => r.depth === state.depth);
  if (prevIdx >= 0) stats.depthRecords[prevIdx] = summary; else stats.depthRecords.push(summary);

  state.lastDepthSummary = summary;
  state.finishBurstTimer = 1.6; state.finishCardDelay = 0.72;
  player.autoPath = []; player.bufferedDir = null; state.heldDirs = [];

  spawnParticles(state, maze.exit.x + 0.5, maze.exit.y + 0.5, '#fff3b8', 42, 4.6);
  spawnParticles(state, maze.exit.x + 0.5, maze.exit.y + 0.5, '#ffbe3d', 28, 3.4);
  window.SW.AUDIO.playDepthFinish(state.depth === window.SW.DEPTHS.getTotalDepthCount());

  if (state.depth >= window.SW.DEPTHS.getTotalDepthCount()) {
    const totalStars = stats.depthRecords.reduce((s, r) => s + r.stars, 0);
    const runRes = window.SW.SAVES.recordFullRunBest(stats.runTimeSec, stats.totalSteps, totalStars);
    state.bests = runRes.bests; state.isNewRunBest = runRes.isNewRunBest;
    state.mode = 'run_complete';
  } else {
    state.mode = 'depth_clear';
  }
}

function advanceToNextDepth(state) {
  if (state.mode !== 'depth_clear') return;
  const next = state.depth + 1;
  loadDepthIntoState(state, next, true);
  state.mode = 'playing';
  const def = window.SW.DEPTHS.getDepthDefinition(next);
  showToast(state, `Depth ${next}: ${def.name} — ${def.subtitle}`, '#ffd15c', 4.0);
  window.SW.AUDIO.playUiBlip(true);
}

function showToast(state, text, color, dur) {
  state.toast.text = text; state.toast.color = color || '#ffd15c'; state.toast.timer = dur || 2.8;
}

function spawnParticles(state, wx, wy, color, count, scale) {
  const rng = window.SW.RNG.createSeededRandom(Math.floor(state.elapsedTime * 1000) + Math.round(wx * 97 + wy * 31) + state.particles.length);
  for (let i = 0; i < count; i++) {
    const a = rng.range(0, Math.PI * 2), sp = rng.range(0.4, 2.2) * (scale || 1.8);
    state.particles.push({ x: wx, y: wy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, size: rng.range(2, 5.2), life: rng.range(0.35, 0.85), maxLife: 0.85, color });
  }
}

function updateStateEffects(state, dt) {
  state.elapsedTime += dt;
  if (state.toast.timer > 0) state.toast.timer = Math.max(0, state.toast.timer - dt);
  if (state.finishBurstTimer > 0) state.finishBurstTimer = Math.max(0, state.finishBurstTimer - dt);
  if (state.finishCardDelay > 0) state.finishCardDelay = Math.max(0, state.finishCardDelay - dt);
  if (state.camera.shake > 0) state.camera.shake = Math.max(0, state.camera.shake - dt * 28);

  const drag = Math.pow(0.08, dt);
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= drag; p.vy *= drag; p.life -= dt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }
  if (state.maze) {
    for (let i = 0; i < state.ambientMotes.length; i++) {
      const m = state.ambientMotes[i];
      m.x += m.vx * dt; m.y += m.vy * dt; m.phase += dt * 1.9;
      if (m.y < 1) m.y = state.maze.height - 1.2;
      if (m.x < 1) m.x = state.maze.width - 1.2;
      if (m.x > state.maze.width - 1) m.x = 1.2;
    }
  }
}

window.SW.STATE = { createInitialGameState, loadDepthIntoState, startNewRun, restartCurrentDepth, completeCurrentDepth, advanceToNextDepth, showToast, spawnParticles, updateStateEffects };
