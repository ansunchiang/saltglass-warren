/* Rising mineral brine simulation for flooded Depths (Depth 4 and Depth 7) */
window.SW = window.SW || {};

function createBrineState(maze, depthDef) {
  if (!depthDef.brine) {
    return {
      enabled: false,
      row: maze.height + 2,
      minRow: maze.height + 2,
      rate: 0,
      wavePhase: 0,
      startRow: maze.height + 2,
    };
  }
  const startRow = maze.height - depthDef.brine.startOffsetFromBottom;
  return {
    enabled: true,
    row: startRow,
    startRow,
    minRow: depthDef.brine.minRow,
    rate: depthDef.brine.rateRowsPerSec,
    wavePhase: 0,
  };
}

function updateBrineHazard(state, dt) {
  const brine = state.brine;
  if (!brine || !brine.enabled) return;
  brine.wavePhase += dt * 2.8;
  if (state.mode !== 'playing' || state.paused) return;
  if (brine.row > brine.minRow) {
    brine.row = Math.max(brine.minRow, brine.row - brine.rate * dt);
  }
}

function isCellFlooded(state, y) {
  if (!state.brine || !state.brine.enabled) return false;
  return y >= state.brine.row - 0.15;
}

function getBrineRiseProgress(state) {
  const brine = state.brine;
  if (!brine || !brine.enabled) return 0;
  const span = Math.max(0.01, brine.startRow - brine.minRow);
  return Math.max(0, Math.min(1, (brine.startRow - brine.row) / span));
}

window.SW.BRINE = {
  createBrineState,
  updateBrineHazard,
  isCellFlooded,
  getBrineRiseProgress,
};
