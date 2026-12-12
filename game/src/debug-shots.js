/* Reproducible debug query parameters (real move simulation) and state inspection helpers */
window.SW = window.SW || {};

function stepTowardsWaypoint(state, targetX, targetY) {
  const { maze, player } = state;
  const dx = targetX - player.x, dy = targetY - player.y;
  const manhattan = Math.abs(dx) + Math.abs(dy);

  if (manhattan === 0) return true;
  if (manhattan === 1) {
    if (window.SW.MOVEMENT.beginStepInDirection(state, dx, dy, false)) {
      window.SW.MOVEMENT.finishPlayerStep(state);
      return true;
    }
    return false;
  }
  // Handle One-Way Brine Chute (1 step onto chute slides 1 extra tile in same direction)
  if (manhattan === 2 && (dx === 0 || dy === 0)) {
    const sx = Math.sign(dx), sy = Math.sign(dy);
    if (window.SW.MOVEMENT.beginStepInDirection(state, sx, sy, false)) {
      window.SW.MOVEMENT.finishPlayerStep(state);
      if (player.moving) window.SW.MOVEMENT.finishPlayerStep(state);
      return true;
    }
  }
  // Handle Paired Echo Rune Pad adjacent to current cell whose target is (targetX, targetY)
  const dirs = window.SW.CONFIG.CARDINAL_DIRS;
  for (let d = 0; d < 4; d++) {
    const nx = player.x + dirs[d].dx, ny = player.y + dirs[d].dy;
    const rune = maze.runeByIdx[ny * maze.width + nx];
    if (rune && rune.targetX === targetX && rune.targetY === targetY) {
      if (window.SW.MOVEMENT.beginStepInDirection(state, dirs[d].dx, dirs[d].dy, false)) {
        window.SW.MOVEMENT.finishPlayerStep(state);
        return true;
      }
    }
  }
  return false;
}

function performRealWalkSteps(state, count, includeDetour) {
  const { maze, player } = state;
  const path = maze.optimalPath;
  if (!path || path.length < 2) return;

  const limit = Math.min(path.length - 2, Math.max(1, count));
  for (let i = 1; i <= limit; i++) {
    const step = path[i];
    if (!stepTowardsWaypoint(state, step.x, step.y)) break;
    state.stats.runTimeSec += 0.44;
    state.stats.depthTimeSec += 0.44;

    if (includeDetour && i === Math.floor(limit * 0.55)) {
      const dirs = window.SW.CONFIG.CARDINAL_DIRS;
      for (let d = 0; d < 4; d++) {
        const nx = player.x + dirs[d].dx, ny = player.y + dirs[d].dy;
        if (maze.deadEndDepth[ny * maze.width + nx] > 0) {
          if (stepTowardsWaypoint(state, nx, ny)) {
            state.stats.runTimeSec += 0.45; state.stats.depthTimeSec += 0.45;
            stepTowardsWaypoint(state, player.x - dirs[d].dx, player.y - dirs[d].dy);
            state.stats.runTimeSec += 0.45; state.stats.depthTimeSec += 0.45;
          }
          break;
        }
      }
    }
  }

  state.camera.x = (player.x + 0.5) * maze.tileSize;
  state.camera.y = (player.y + 0.5) * maze.tileSize;
}

function applyDebugQueryParams(state) {
  let params;
  try { params = new URLSearchParams(window.location.search); } catch (err) { return; }
  if (!params || Array.from(params.keys()).length === 0) return;

  if (params.get('seed')) {
    const n = Number(params.get('seed'));
    state.baseSeed = Number.isFinite(n) ? n : window.SW.RNG.hashSeedValue(params.get('seed'));
  }
  if (params.get('depth')) {
    const d = Math.max(1, Math.min(7, parseInt(params.get('depth'), 10) || 1));
    window.SW.STATE.loadDepthIntoState(state, d, false);
    state.mode = 'playing';
  }
  if (params.get('prior')) {
    const priorSec = parseFloat(params.get('prior')) || 0;
    state.stats.runTimeSec += priorSec;
    state.stats.totalSteps += Math.round(priorSec * 1.1);
  }
  if (params.get('walk')) {
    if (state.mode === 'title') state.mode = 'playing';
    const ratio = parseFloat(params.get('walk'));
    const total = Math.max(2, state.maze.optimalPath.length - 1);
    const steps = ratio <= 1.0 ? Math.max(1, Math.round(total * ratio)) : Math.round(ratio);
    performRealWalkSteps(state, steps, params.get('detour') === '1');
  }
  if (params.get('brine') && state.brine && state.brine.enabled) {
    const sec = parseFloat(params.get('brine'));
    if (Number.isFinite(sec) && sec > 0) window.SW.BRINE.updateBrineHazard(state, sec);
  }
  if (params.get('oil')) {
    const o = parseFloat(params.get('oil'));
    if (Number.isFinite(o)) {
      state.player.oil = Math.max(0, Math.min(100, o));
      window.SW.FOG.revealAroundCell(state.maze, state.fog, state.player.x, state.player.y, window.SW.FOG.getLanternVisionRadius(state.player.oil), state.sliding.leverState);
    }
  }
  if (params.get('chalk') === '1') {
    window.SW.TOOLS.toggleChalkMark(state, state.player.x, state.player.y);
  }
  if (params.get('compass') === '1') state.player.compassTimer = 3.0;
  if (params.get('map') === '1') state.mapOverlay = true;
  if (params.get('quiet') === '1') state.toast.timer = 0;

  if (params.get('finish') === '1') {
    if (state.mode === 'title') state.mode = 'playing';
    performRealWalkSteps(state, state.maze.optimalPath.length + 4, true);
    if (state.mode === 'playing') {
      state.player.x = state.maze.exit.x; state.player.y = state.maze.exit.y;
      state.player.renderX = state.maze.exit.x; state.player.renderY = state.maze.exit.y;
      window.SW.STATE.completeCurrentDepth(state);
    }
    state.finishCardDelay = 0;
    state.finishBurstTimer = 0.85;
  }
}

window.SW.DEBUG = { applyDebugQueryParams, performRealWalkSteps };
