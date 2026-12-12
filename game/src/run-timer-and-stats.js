/* Run timer, step & wrong-turn counters, star ratings, and formatted clock helpers */
window.SW = window.SW || {};

function createRunStats() {
  return {
    runTimeSec: 0,
    depthTimeSec: 0,
    depthSteps: 0,
    totalSteps: 0,
    depthWrongTurns: 0,
    totalWrongTurns: 0,
    depthOilUsed: 0,
    toolsUsed: 0,
    restarts: 0,
    oilDarkSteps: 0,
    depthRecords: [],
  };
}

function resetDepthStats(stats) {
  stats.depthTimeSec = 0;
  stats.depthSteps = 0;
  stats.depthWrongTurns = 0;
  stats.depthOilUsed = 0;
}

function updateRunTimer(state, dt) {
  if (state.mode !== 'playing' || state.paused) return;
  state.stats.runTimeSec += dt;
  state.stats.depthTimeSec += dt;
}

function calculateDepthStars(depthTimeSec, depthSteps, wrongTurns, maze) {
  const withinThreeTime = depthTimeSec <= maze.parTimeSec;
  const withinThreeSteps = depthSteps <= maze.parSteps;
  if (withinThreeTime && withinThreeSteps && wrongTurns <= 2) return 3;

  const withinTwoTime = depthTimeSec <= maze.parTimeSec * 1.48;
  const withinTwoSteps = depthSteps <= Math.round(maze.parSteps * 1.42);
  if (withinTwoTime && withinTwoSteps) return 2;

  return 1;
}

function formatRunClock(totalSeconds) {
  const clamped = Math.max(0, totalSeconds || 0);
  const mins = Math.floor(clamped / 60);
  const secs = Math.floor(clamped % 60);
  const centis = Math.floor((clamped - Math.floor(clamped)) * 100);
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  const cc = String(centis).padStart(2, '0');
  return `${mm}:${ss}.${cc}`;
}

function formatShortSeconds(totalSeconds) {
  const clamped = Math.max(0, Math.round(totalSeconds || 0));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

window.SW.STATS = {
  createRunStats,
  resetDepthStats,
  updateRunTimer,
  calculateDepthStars,
  formatRunClock,
  formatShortSeconds,
};
