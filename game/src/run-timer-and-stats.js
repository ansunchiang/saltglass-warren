/* Run timer, step & wrong-turn counters, star ratings, and formatted clock helpers */
window.SW = window.SW || {};

function createRunStats() {
  return { runTimeSec: 0, depthTimeSec: 0, depthSteps: 0, totalSteps: 0, depthWrongTurns: 0, totalWrongTurns: 0, depthOilUsed: 0, toolsUsed: 0, restarts: 0, oilDarkSteps: 0, depthRecords: [] };
}
function resetDepthStats(s) { s.depthTimeSec = 0; s.depthSteps = 0; s.depthWrongTurns = 0; s.depthOilUsed = 0; }
function updateRunTimer(state, dt) { if (state.mode === 'playing' && !state.paused) { state.stats.runTimeSec += dt; state.stats.depthTimeSec += dt; } }

function calculateDepthStars(t, steps, wrong, maze) {
  if (t <= maze.parTimeSec && steps <= maze.parSteps && wrong <= 2) return 3;
  if (t <= maze.parTimeSec * 1.48 && steps <= Math.round(maze.parSteps * 1.42)) return 2;
  return 1;
}

function formatRunClock(sec) {
  const c = Math.max(0, sec || 0), m = Math.floor(c / 60), s = Math.floor(c % 60), cc = Math.floor((c - Math.floor(c)) * 100);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cc).padStart(2, '0')}`;
}
function formatShortSeconds(sec) { const c = Math.max(0, Math.round(sec || 0)); return `${Math.floor(c / 60)}:${String(c % 60).padStart(2, '0')}`; }

window.SW.STATS = { createRunStats, resetDepthStats, updateRunTimer, calculateDepthStars, formatRunClock, formatShortSeconds };
