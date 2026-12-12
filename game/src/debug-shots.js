/* Reproducible debug query parameters (real move simulation) and state inspection helpers */
window.SW = window.SW || {};

function stepTowardsWaypoint(state, tx, ty) {
  const { maze, player } = state, dx = tx - player.x, dy = ty - player.y, man = Math.abs(dx) + Math.abs(dy);
  if (man === 0) return true;
  if (man === 1) {
    if (window.SW.MOVEMENT.beginStepInDirection(state, dx, dy, false)) { window.SW.MOVEMENT.finishPlayerStep(state); return true; }
    return false;
  }
  if (man === 2 && (dx === 0 || dy === 0)) {
    if (window.SW.MOVEMENT.beginStepInDirection(state, Math.sign(dx), Math.sign(dy), false)) {
      window.SW.MOVEMENT.finishPlayerStep(state);
      if (player.moving) window.SW.MOVEMENT.finishPlayerStep(state);
      return true;
    }
  }
  for (const d of window.SW.CONFIG.CARDINAL_DIRS) {
    const r = maze.runeByIdx[(player.y + d.dy) * maze.width + (player.x + d.dx)];
    if (r && r.targetX === tx && r.targetY === ty && window.SW.MOVEMENT.beginStepInDirection(state, d.dx, d.dy, false)) {
      window.SW.MOVEMENT.finishPlayerStep(state); return true;
    }
  }
  return false;
}

function performRealWalkSteps(state, count, detourTarget) {
  const { maze, player } = state, path = maze.optimalPath;
  if (!path || path.length < 2) return;
  const limit = Math.min(path.length - 2, Math.max(1, count));
  const wantDetours = typeof detourTarget === 'number' ? detourTarget : (detourTarget ? 1 : 0);
  let detoursDone = 0;
  for (let i = 1; i <= limit; i++) {
    if (!stepTowardsWaypoint(state, path[i].x, path[i].y)) break;
    state.stats.runTimeSec += 0.44; state.stats.depthTimeSec += 0.44;
    if (detoursDone < wantDetours && i >= 2) {
      for (const d of window.SW.CONFIG.CARDINAL_DIRS) {
        const nx = player.x + d.dx, ny = player.y + d.dy;
        if (maze.deadEndDepth[ny * maze.width + nx] > 0 && stepTowardsWaypoint(state, nx, ny)) {
          stepTowardsWaypoint(state, player.x - d.dx, player.y - d.dy);
          state.stats.runTimeSec += 0.9; state.stats.depthTimeSec += 0.9; detoursDone++; break;
        }
      }
    }
  }
  state.camera.x = (player.x + 0.5) * maze.tileSize; state.camera.y = (player.y + 0.5) * maze.tileSize;
}

function applyDebugQueryParams(state) {
  let q; try { q = new URLSearchParams(window.location.search); } catch (e) { return; }
  if (!q || !Array.from(q.keys()).length) return;
  if (q.get('seed')) { const n = Number(q.get('seed')); state.baseSeed = Number.isFinite(n) ? n : window.SW.RNG.hashSeedValue(q.get('seed')); }
  if (q.get('depth')) { window.SW.STATE.loadDepthIntoState(state, Math.max(1, Math.min(7, parseInt(q.get('depth'), 10) || 1)), false); state.mode = 'playing'; }
  if (q.get('prior')) { const s = parseFloat(q.get('prior')) || 0; state.stats.runTimeSec += s; state.stats.totalSteps += Math.round(s * 1.1); }
  if (q.get('walk')) {
    if (state.mode === 'title') state.mode = 'playing';
    const r = parseFloat(q.get('walk')), n = Math.max(2, state.maze.optimalPath.length - 1);
    const det = q.get('detour') ? Math.max(0, parseInt(q.get('detour'), 10) || 0) : 0;
    performRealWalkSteps(state, r <= 1 ? Math.max(1, Math.round(n * r)) : Math.round(r), det);
  }
  if (q.get('break') === '1') window.SW.TOOLS.tryUsePickaxe(state);
  if (q.get('brine') && state.brine.enabled) { const s = parseFloat(q.get('brine')); if (s > 0) window.SW.BRINE.updateBrineHazard(state, s); }
  if (q.get('oil')) {
    const o = parseFloat(q.get('oil'));
    if (Number.isFinite(o)) { state.player.oil = Math.max(0, Math.min(100, o)); window.SW.FOG.revealAroundCell(state.maze, state.fog, state.player.x, state.player.y, window.SW.FOG.getLanternVisionRadius(state.player.oil), state.sliding.leverState); }
  }
  if (q.get('chalk') === '1') { const pt = state.trail.length > 4 ? state.trail[state.trail.length - 4] : state.player; window.SW.TOOLS.toggleChalkMark(state, pt.x, pt.y); }
  if (q.get('zoom')) { const z = parseFloat(q.get('zoom')); if (Number.isFinite(z)) { const c = Math.max(window.SW.CONFIG.GAMEPLAY.minZoom, Math.min(window.SW.CONFIG.GAMEPLAY.maxZoom, z)); state.camera.zoom = c; state.camera.targetZoom = c; } }
  if (q.get('compass') === '1') state.player.compassTimer = 3.0;
  if (q.get('map') === '1') state.mapOverlay = true;
  if (q.get('quiet') === '1') state.toast.timer = 0;
  if (q.get('finish') === '1') {
    if (state.mode === 'title') state.mode = 'playing';
    performRealWalkSteps(state, state.maze.optimalPath.length + 4, true);
    if (state.mode === 'playing') { state.player.x = state.maze.exit.x; state.player.y = state.maze.exit.y; state.player.renderX = state.maze.exit.x; state.player.renderY = state.maze.exit.y; window.SW.STATE.completeCurrentDepth(state); }
    state.finishCardDelay = 0; state.finishBurstTimer = 0.85;
  }
}

window.SW.DEBUG = { applyDebugQueryParams, performRealWalkSteps };
