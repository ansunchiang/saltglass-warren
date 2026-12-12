/* Paired Echo Resonance Rune pads and One-Way Brine Chutes */
window.SW = window.SW || {};

function checkRuneTeleport(state) {
  const { maze, player } = state;
  const idx = player.y * maze.width + player.x;
  const rune = maze.runeByIdx[idx];
  if (!rune) return false;
  if (player.lastRuneIdx === idx) return false;

  const destX = rune.targetX;
  const destY = rune.targetY;
  const destIdx = destY * maze.width + destX;

  window.SW.STATE.spawnParticles(state, player.x + 0.5, player.y + 0.5, '#b882ff', 18, 2.8);
  player.x = destX;
  player.y = destY;
  player.renderX = destX;
  player.renderY = destY;
  player.moving = false;
  player.autoPath = [];
  player.lastRuneIdx = destIdx;
  player.warpFlash = 1.0;

  // Insert a break marker before pushing destination so trail draws cleanly
  state.trail.push({ x: destX, y: destY, breakBefore: true });

  const radius = window.SW.FOG.getLanternVisionRadius(player.oil);
  window.SW.FOG.revealAroundCell(maze, state.fog, destX, destY, radius, state.sliding.leverState);
  window.SW.STATE.spawnParticles(state, destX + 0.5, destY + 0.5, '#e8d4ff', 20, 3.0);
  window.SW.STATE.showToast(state, `Echo Rune ${rune.label} resonated!`, '#c69bff');
  window.SW.AUDIO.playRuneTeleport();
  return true;
}

function getChuteAtCell(maze, x, y) {
  if (x < 0 || y < 0 || x >= maze.width || y >= maze.height) return null;
  return maze.chuteByIdx[y * maze.width + x] || null;
}

window.SW.TELEPORT = {
  checkRuneTeleport,
  getChuteAtCell,
};
