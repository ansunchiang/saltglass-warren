/* Reproducible debug query parameters (real move simulation) and state inspection helpers */
window.SW = window.SW || {};

function stepTowardsWaypoint(st, tx, ty) {
  const { maze: m, player: p } = st, dx = tx - p.x, dy = ty - p.y, man = Math.abs(dx) + Math.abs(dy);
  if (man === 0) return true;
  if (man === 1) { if (window.SW.MOVEMENT.beginStepInDirection(st, dx, dy, false)) { window.SW.MOVEMENT.finishPlayerStep(st); return true; } return false; }
  if (man === 2 && (dx === 0 || dy === 0)) {
    if (window.SW.MOVEMENT.beginStepInDirection(st, Math.sign(dx), Math.sign(dy), false)) {
      window.SW.MOVEMENT.finishPlayerStep(st); if (p.moving) window.SW.MOVEMENT.finishPlayerStep(st); return true;
    }
  }
  for (const d of window.SW.CONFIG.CARDINAL_DIRS) {
    const r = m.runeByIdx[(p.y + d.dy) * m.width + p.x + d.dx];
    if (r && r.targetX === tx && r.targetY === ty && window.SW.MOVEMENT.beginStepInDirection(st, d.dx, d.dy, false)) { window.SW.MOVEMENT.finishPlayerStep(st); return true; }
  }
  return false;
}

function performRealWalkSteps(st, cnt, detourTarget) {
  const { maze: m, player: p } = st, path = m.optimalPath; if (!path || path.length < 2) return;
  const lim = Math.min(path.length - 2, Math.max(1, cnt)), want = typeof detourTarget === 'number' ? detourTarget : (detourTarget ? 1 : 0);
  let done = 0;
  for (let i = 1; i <= lim; i++) {
    if (!stepTowardsWaypoint(st, path[i].x, path[i].y)) break;
    st.stats.runTimeSec += 0.44; st.stats.depthTimeSec += 0.44;
    if (done < want && i >= 2) {
      for (const d of window.SW.CONFIG.CARDINAL_DIRS) {
        const nx = p.x + d.dx, ny = p.y + d.dy;
        if (m.deadEndDepth[ny * m.width + nx] > 0 && stepTowardsWaypoint(st, nx, ny)) {
          stepTowardsWaypoint(st, p.x - d.dx, p.y - d.dy); st.stats.runTimeSec += 0.9; st.stats.depthTimeSec += 0.9; done++; break;
        }
      }
    }
  }
  st.camera.x = (p.x + 0.5) * m.tileSize; st.camera.y = (p.y + 0.5) * m.tileSize;
}

function applyDebugQueryParams(st) {
  let q; try { q = new URLSearchParams(window.location.search); } catch (e) { return; }
  if (!q || !Array.from(q.keys()).length) return;
  if (q.get('seed')) { const n = Number(q.get('seed')); st.baseSeed = Number.isFinite(n) ? n : window.SW.RNG.hashSeedValue(q.get('seed')); }
  if (q.get('depth')) { window.SW.STATE.loadDepthIntoState(st, Math.max(1, Math.min(7, parseInt(q.get('depth'), 10) || 1)), false); st.mode = 'playing'; }
  if (q.get('prior')) { const s = parseFloat(q.get('prior')) || 0; st.stats.runTimeSec += s; st.stats.totalSteps += Math.round(s * 1.1); }
  if (q.get('walk')) {
    if (st.mode === 'title') st.mode = 'playing';
    const r = parseFloat(q.get('walk')), n = Math.max(2, st.maze.optimalPath.length - 1);
    performRealWalkSteps(st, r <= 1 ? Math.max(1, Math.round(n * r)) : Math.round(r), q.get('detour') ? Math.max(0, parseInt(q.get('detour'), 10) || 0) : 0);
  }
  if (q.get('break') === '1') window.SW.TOOLS.tryUsePickaxe(st);
  if (q.get('brine') && st.brine.enabled) { const s = parseFloat(q.get('brine')); if (s > 0) window.SW.BRINE.updateBrineHazard(st, s); }
  if (q.get('oil')) { const o = parseFloat(q.get('oil')); if (Number.isFinite(o)) { st.player.oil = Math.max(0, Math.min(100, o)); window.SW.FOG.revealAroundCell(st.maze, st.fog, st.player.x, st.player.y, window.SW.FOG.getLanternVisionRadius(st.player.oil), st.sliding.leverState); } }
  if (q.get('chalk') === '1') { const pt = st.trail.length > 4 ? st.trail[st.trail.length - 4] : st.player; window.SW.TOOLS.toggleChalkMark(st, pt.x, pt.y); }
  if (q.get('zoom')) { const z = parseFloat(q.get('zoom')); if (Number.isFinite(z)) { const c = Math.max(window.SW.CONFIG.GAMEPLAY.minZoom, Math.min(window.SW.CONFIG.GAMEPLAY.maxZoom, z)); st.camera.zoom = c; st.camera.targetZoom = c; } }
  if (q.get('compass') === '1') st.player.compassTimer = 3;
  if (q.get('map') === '1') st.mapOverlay = true;
  if (q.get('quiet') === '1') st.toast.timer = 0;
  if (q.get('finish') === '1') {
    if (st.mode === 'title') st.mode = 'playing';
    performRealWalkSteps(st, st.maze.optimalPath.length + 4, 1);
    if (st.mode === 'playing') { st.player.x = st.maze.exit.x; st.player.y = st.maze.exit.y; st.player.renderX = st.maze.exit.x; st.player.renderY = st.maze.exit.y; window.SW.STATE.completeCurrentDepth(st); }
    st.finishCardDelay = 0; st.finishBurstTimer = 0.85;
  }
}

window.SW.DEBUG = { applyDebugQueryParams, performRealWalkSteps };
