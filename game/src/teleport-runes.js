/* Paired Echo Resonance Rune pads and One-Way Brine Chutes */
window.SW = window.SW || {};

function checkRuneTeleport(state) {
  const { maze, player } = state, idx = player.y * maze.width + player.x, r = maze.runeByIdx[idx];
  if (!r || player.lastRuneIdx === idx) return false;
  const dx = r.targetX, dy = r.targetY;
  window.SW.STATE.spawnParticles(state, player.x + 0.5, player.y + 0.5, '#b882ff', 18, 2.8);
  player.x = dx; player.y = dy; player.renderX = dx; player.renderY = dy;
  player.moving = false; player.autoPath = []; player.lastRuneIdx = dy * maze.width + dx; player.warpFlash = 1;
  state.trail.push({ x: dx, y: dy, breakBefore: true });
  window.SW.FOG.revealAroundCell(maze, state.fog, dx, dy, window.SW.FOG.getLanternVisionRadius(player.oil), state.sliding.leverState);
  window.SW.STATE.spawnParticles(state, dx + 0.5, dy + 0.5, '#e8d4ff', 20, 3);
  window.SW.STATE.showToast(state, `Echo Rune ${r.label} resonated!`, '#c69bff');
  window.SW.AUDIO.playRuneTeleport();
  return true;
}

function getChuteAtCell(maze, x, y) {
  return (x < 0 || y < 0 || x >= maze.width || y >= maze.height) ? null : (maze.chuteByIdx[y * maze.width + x] || null);
}

window.SW.TELEPORT = { checkRuneTeleport, getChuteAtCell };
