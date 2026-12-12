/* Central game state factory, Depth loading, restart, finish transition, particles, and toasts */
window.SW = window.SW || {};

function createInitialGameState(baseSeed) {
  const G = window.SW.CONFIG.GAMEPLAY;
  const st = {
    mode: 'title', paused: false, mapOverlay: false, baseSeed: typeof baseSeed === 'number' && !Number.isNaN(baseSeed) ? baseSeed : G.defaultSeed,
    depth: 1, elapsedTime: 0, maze: null, fog: null, brine: null, sliding: null, player: null,
    trail: [], chalks: Object.create(null), hintPath: [], hintTimer: 0, camera: { x: 0, y: 0, zoom: 1, targetZoom: 1, shake: 0 },
    hoverTile: null, hoverPath: null, heldDirs: [], particles: [], ambientMotes: [],
    toast: { text: '', color: '#ffd15c', timer: 0 }, finishBurstTimer: 0, finishCardDelay: 0, lastDepthSummary: null, isNewRunBest: false,
    stats: window.SW.STATS.createRunStats(), bests: window.SW.SAVES.loadSavedBests(), muted: false, uiHitboxes: [], labelOverflowWarnings: [],
  };
  loadDepthIntoState(st, 1, false); return st;
}

function loadDepthIntoState(st, d, keepRun) {
  const G = window.SW.CONFIG.GAMEPLAY, def = window.SW.DEPTHS.getDepthDefinition(d), m = window.SW.GENERATOR.generateMazeForDepth(d, st.baseSeed);
  st.depth = d; st.maze = m; st.fog = window.SW.FOG.createFogOfWar(m);
  st.brine = window.SW.BRINE.createBrineState(m, def); st.sliding = window.SW.SLIDING.createSlidingWallsState();
  st.chalks = Object.create(null); st.hintPath = []; st.hintTimer = 0; st.hoverTile = null; st.hoverPath = null; st.heldDirs = []; st.particles = [];
  st.finishBurstTimer = 0; st.finishCardDelay = 0; st.mapOverlay = false; st.paused = false;
  if (!keepRun) st.stats = window.SW.STATS.createRunStats(); else window.SW.STATS.resetDepthStats(st.stats);

  const sx = m.start.x, sy = m.start.y;
  st.player = {
    x: sx, y: sy, renderX: sx, renderY: sy, fromX: sx, fromY: sy, toX: sx, toY: sy, facingX: 1, facingY: 0,
    moving: false, moveElapsed: 0, moveDuration: G.baseMoveMs / 1000, strideBob: 0, bufferedDir: null, autoPath: [],
    bumpX: 0, bumpY: 0, bumpTimer: 0, warpFlash: 0, oil: G.maxOil, keyMask: 0, pickaxeCharges: def.pickaxeCharges,
    compassCharges: G.compassUsesPerDepth, compassTimer: 0, lastRuneIdx: -1, inDeadEndPocket: false, deadEndCounted: false,
  };
  st.trail = [{ x: sx, y: sy, breakBefore: false }];
  window.SW.FOG.revealAroundCell(m, st.fog, sx, sy, window.SW.FOG.getLanternVisionRadius(st.player.oil), 0);
  st.camera.x = (sx + 0.5) * m.tileSize; st.camera.y = (sy + 0.5) * m.tileSize; st.camera.zoom = 1; st.camera.targetZoom = 1; st.camera.shake = 0;

  const rng = window.SW.RNG.createSeededRandom(m.seed ^ 0x55aa33); st.ambientMotes = [];
  for (let i = 0; i < Math.min(68, Math.floor(m.width * m.height * 0.18)); i++) {
    st.ambientMotes.push({ x: rng.range(1, m.width - 1), y: rng.range(1, m.height - 1), vx: rng.range(-0.12, 0.12), vy: rng.range(-0.18, -0.04), size: rng.range(1.2, 2.8), phase: rng.range(0, 6.283), warm: rng.chance(0.42) });
  }
  if (window.SW.CRYSTALS && window.SW.CRYSTALS.invalidateMazeCache) window.SW.CRYSTALS.invalidateMazeCache();
}

function startNewRun(st, d) {
  const dp = d || 1, def = window.SW.DEPTHS.getDepthDefinition(dp);
  loadDepthIntoState(st, dp, false); st.mode = 'playing'; st.paused = false;
  showToast(st, `Depth ${dp}: ${def.name} — ${def.subtitle}`, '#ffd15c', 4);
  window.SW.AUDIO.ensureStarted(); window.SW.AUDIO.playUiBlip(true);
}

function restartCurrentDepth(st) {
  if (st.mode !== 'playing' && st.mode !== 'depth_clear') return;
  const s = st.stats, keep = { runTimeSec: s.runTimeSec, totalSteps: s.totalSteps, totalWrongTurns: s.totalWrongTurns, toolsUsed: s.toolsUsed, oilDarkSteps: s.oilDarkSteps, depthRecords: s.depthRecords.slice(), restarts: s.restarts + 1 };
  loadDepthIntoState(st, st.depth, true); Object.assign(st.stats, keep); st.mode = 'playing';
  showToast(st, `Depth ${st.depth} restarted (clock keeps running)`, '#ffd15c'); window.SW.AUDIO.playUiBlip(false);
}

function completeCurrentDepth(st) {
  const { maze: m, stats: s, player: p } = st;
  const stars = window.SW.STATS.calculateDepthStars(s.depthTimeSec, s.depthSteps, s.depthWrongTurns, m);
  const { bests, isNewBest } = window.SW.SAVES.recordDepthBest(st.depth, s.depthTimeSec, s.depthSteps, stars);
  st.bests = bests;
  const sum = { depth: st.depth, name: m.name, timeSec: s.depthTimeSec, parTimeSec: m.parTimeSec, steps: s.depthSteps, parSteps: m.parSteps, wrongTurns: s.depthWrongTurns, oilLeft: Math.round(p.oil), oilUsed: Math.round(s.depthOilUsed), exploredPercent: st.fog.exploredPercent, stars, isNewBest };
  const idx = s.depthRecords.findIndex((r) => r.depth === st.depth);
  if (idx >= 0) s.depthRecords[idx] = sum; else s.depthRecords.push(sum);
  st.lastDepthSummary = sum; st.finishBurstTimer = 1.6; st.finishCardDelay = 0.72; p.autoPath = []; p.bufferedDir = null; st.heldDirs = [];
  spawnParticles(st, m.exit.x + 0.5, m.exit.y + 0.5, '#fff3b8', 42, 4.6); spawnParticles(st, m.exit.x + 0.5, m.exit.y + 0.5, '#ffbe3d', 28, 3.4);
  window.SW.AUDIO.playDepthFinish(st.depth === window.SW.DEPTHS.getTotalDepthCount());
  if (st.depth >= window.SW.DEPTHS.getTotalDepthCount()) {
    const rr = window.SW.SAVES.recordFullRunBest(s.runTimeSec, s.totalSteps, s.depthRecords.reduce((a, r) => a + r.stars, 0));
    st.bests = rr.bests; st.isNewRunBest = rr.isNewRunBest; st.mode = 'run_complete';
  } else st.mode = 'depth_clear';
}

function advanceToNextDepth(st) {
  if (st.mode !== 'depth_clear') return;
  const nxt = st.depth + 1, def = window.SW.DEPTHS.getDepthDefinition(nxt);
  loadDepthIntoState(st, nxt, true); st.mode = 'playing';
  showToast(st, `Depth ${nxt}: ${def.name} — ${def.subtitle}`, '#ffd15c', 4); window.SW.AUDIO.playUiBlip(true);
}

function showToast(st, text, color, dur) { st.toast.text = text; st.toast.color = color || '#ffd15c'; st.toast.timer = dur || 2.8; }

function spawnParticles(st, wx, wy, col, cnt, sc) {
  const rng = window.SW.RNG.createSeededRandom(Math.floor(st.elapsedTime * 1000) + Math.round(wx * 97 + wy * 31) + st.particles.length);
  for (let i = 0; i < cnt; i++) {
    const a = rng.range(0, 6.283), sp = rng.range(0.4, 2.2) * (sc || 1.8);
    st.particles.push({ x: wx, y: wy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, size: rng.range(2, 5.2), life: rng.range(0.35, 0.85), maxLife: 0.85, color: col });
  }
}

function updateStateEffects(st, dt) {
  st.elapsedTime += dt;
  if (st.toast.timer > 0) st.toast.timer = Math.max(0, st.toast.timer - dt);
  if (st.finishBurstTimer > 0) st.finishBurstTimer = Math.max(0, st.finishBurstTimer - dt);
  if (st.finishCardDelay > 0) st.finishCardDelay = Math.max(0, st.finishCardDelay - dt);
  if (st.camera.shake > 0) st.camera.shake = Math.max(0, st.camera.shake - dt * 28);
  const drag = Math.pow(0.08, dt);
  for (let i = st.particles.length - 1; i >= 0; i--) {
    const p = st.particles[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= drag; p.vy *= drag; p.life -= dt;
    if (p.life <= 0) st.particles.splice(i, 1);
  }
  if (st.maze) st.ambientMotes.forEach((m) => {
    m.x += m.vx * dt; m.y += m.vy * dt; m.phase += dt * 1.9;
    if (m.y < 1) m.y = st.maze.height - 1.2; if (m.x < 1) m.x = st.maze.width - 1.2; if (m.x > st.maze.width - 1) m.x = 1.2;
  });
}

window.SW.STATE = { createInitialGameState, loadDepthIntoState, startNewRun, restartCurrentDepth, completeCurrentDepth, advanceToNextDepth, showToast, spawnParticles, updateStateEffects };
