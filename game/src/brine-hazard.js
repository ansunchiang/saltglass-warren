/* Rising mineral brine simulation for flooded Depths (Depth 4 and Depth 7) */
window.SW = window.SW || {};

function createBrineState(maze, def) {
  if (!def.brine) return { enabled: false, row: maze.height + 2, minRow: maze.height + 2, rate: 0, wavePhase: 0, startRow: maze.height + 2 };
  const startRow = maze.height - def.brine.startOffsetFromBottom;
  return { enabled: true, row: startRow, startRow, minRow: def.brine.minRow, rate: def.brine.rateRowsPerSec, wavePhase: 0 };
}

function updateBrineHazard(state, dt) {
  const b = state.brine; if (!b || !b.enabled) return;
  b.wavePhase += dt * 2.8;
  if (state.mode === 'playing' && !state.paused && b.row > b.minRow) b.row = Math.max(b.minRow, b.row - b.rate * dt);
}

function isCellFlooded(state, y) { return Boolean(state.brine && state.brine.enabled && y >= state.brine.row - 0.15); }

function getBrineRiseProgress(state) {
  const b = state.brine; if (!b || !b.enabled) return 0;
  return Math.max(0, Math.min(1, (b.startRow - b.row) / Math.max(0.01, b.startRow - b.minRow)));
}

window.SW.BRINE = { createBrineState, updateBrineHazard, isCellFlooded, getBrineRiseProgress };
