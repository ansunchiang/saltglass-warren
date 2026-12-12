/* Brass Salt-Levers and sliding basalt bulkhead gates */
window.SW = window.SW || {};

function createSlidingWallsState() { return { leverState: 0, animProgress: 0, lastToggleTime: -10 }; }

function updateSlidingWalls(state, dt) {
  const sw = state.sliding; if (!sw) return;
  if (sw.animProgress < sw.leverState) sw.animProgress = Math.min(sw.leverState, sw.animProgress + dt * 5.2);
  else if (sw.animProgress > sw.leverState) sw.animProgress = Math.max(sw.leverState, sw.animProgress - dt * 5.2);
}

function isBulkheadClosed(tileType, leverState) {
  const { TILE } = window.SW.CONFIG;
  return (tileType === TILE.BULKHEAD_A && leverState === 0) || (tileType === TILE.BULKHEAD_B && leverState === 1);
}

function toggleSaltLever(state, x, y) {
  const sw = state.sliding;
  sw.leverState = sw.leverState ? 0 : 1; sw.lastToggleTime = state.elapsedTime;
  window.SW.STATE.showToast(state, `Salt-Lever pulled — ${sw.leverState ? 'Amber OPEN · Cyan SHUT' : 'Amber SHUT · Cyan OPEN'}`, '#f2be4e');
  window.SW.STATE.spawnParticles(state, x + 0.5, y + 0.5, '#f2be4e', 14, 2.2);
  window.SW.AUDIO.playLeverClank();
  window.SW.FOG.revealAroundCell(state.maze, state.fog, state.player.x, state.player.y, window.SW.FOG.getLanternVisionRadius(state.player.oil), sw.leverState);
}

window.SW.SLIDING = { createSlidingWallsState, updateSlidingWalls, isBulkheadClosed, toggleSaltLever };
