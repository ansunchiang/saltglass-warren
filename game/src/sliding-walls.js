/* Brass Salt-Levers and sliding basalt bulkhead gates */
window.SW = window.SW || {};

function createSlidingWallsState() {
  return {
    leverState: 0,
    animProgress: 0,
    lastToggleTime: -10,
  };
}

function updateSlidingWalls(state, dt) {
  const sw = state.sliding;
  if (!sw) return;
  const target = sw.leverState;
  const speed = 5.2;
  if (sw.animProgress < target) {
    sw.animProgress = Math.min(target, sw.animProgress + dt * speed);
  } else if (sw.animProgress > target) {
    sw.animProgress = Math.max(target, sw.animProgress - dt * speed);
  }
}

function isBulkheadClosed(tileType, leverState) {
  const { TILE } = window.SW.CONFIG;
  if (tileType === TILE.BULKHEAD_A) return leverState === 0;
  if (tileType === TILE.BULKHEAD_B) return leverState === 1;
  return false;
}

function toggleSaltLever(state, x, y) {
  const sw = state.sliding;
  sw.leverState = sw.leverState === 0 ? 1 : 0;
  sw.lastToggleTime = state.elapsedTime;
  const label = sw.leverState === 1 ? 'Amber gates OPEN · Cyan gates SHUT' : 'Amber gates SHUT · Cyan gates OPEN';
  window.SW.STATE.showToast(state, `Salt-Lever pulled — ${label}`, '#f2be4e');
  window.SW.STATE.spawnParticles(state, x + 0.5, y + 0.5, '#f2be4e', 14, 2.2);
  window.SW.AUDIO.playLeverClank();

  const radius = window.SW.FOG.getLanternVisionRadius(state.player.oil);
  window.SW.FOG.revealAroundCell(state.maze, state.fog, state.player.x, state.player.y, radius, sw.leverState);
}

window.SW.SLIDING = {
  createSlidingWallsState,
  updateSlidingWalls,
  isBulkheadClosed,
  toggleSaltLever,
};
