/* Main animation loop, fixed-cap delta timing, and Saltglass Warren bootstrap */
window.SW = window.SW || {};

function bootstrapSaltglassWarren() {
  const canvas = document.getElementById('game-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const { GAME_WIDTH, GAME_HEIGHT } = window.SW.CONFIG;
  canvas.width = GAME_WIDTH; canvas.height = GAME_HEIGHT;

  const state = window.SW.STATE.createInitialGameState(window.SW.CONFIG.GAMEPLAY.defaultSeed);
  window.SW.DEBUG.applyDebugQueryParams(state);

  let latestView = null, lastFrameMs = performance.now();
  window.SW.INPUT.attachInputHandlers(canvas, state, () => latestView);

  function stepSimulation(dt) {
    window.SW.STATE.updateStateEffects(state, dt);
    window.SW.STATS.updateRunTimer(state, dt);
    window.SW.BRINE.updateBrineHazard(state, dt);
    window.SW.SLIDING.updateSlidingWalls(state, dt);
    window.SW.MOVEMENT.updatePlayerMovement(state, dt);
    window.SW.RENDER_MAZE.updateCameraFollow(state, dt);
    window.SW.AUDIO.updateAmbience(state, dt);
  }

  function renderFrame() {
    state.uiHitboxes.length = 0;
    ctx.clearRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    latestView = window.SW.RENDER_MAZE.renderMazeViewport(ctx, state);
    window.SW.RENDER_MAP.renderMapPanel(ctx, state);
    window.SW.HUD.renderTopHud(ctx, state);
    window.SW.HUD.renderToastBanner(ctx, state);

    if (state.mapOverlay && state.mode === 'playing') window.SW.RENDER_MAP.renderFullMapOverlay(ctx, state);
    if (state.mode === 'title') window.SW.SCREENS.renderTitleScreen(ctx, state);
    else if (state.mode === 'playing' && state.paused) window.SW.SCREENS.renderPauseOverlay(ctx, state);
    else if (state.mode === 'depth_clear') window.SW.SCREENS.renderDepthClearCard(ctx, state);
    else if (state.mode === 'run_complete') window.SW.SCREENS.renderRunCompleteReport(ctx, state);
  }

  function frame(nowMs) {
    const dt = Math.max(0, Math.min(0.05, (nowMs - lastFrameMs) / 1000));
    lastFrameMs = nowMs;
    stepSimulation(dt);
    renderFrame();
    window.requestAnimationFrame(frame);
  }

  window.__SALTGLASS__ = {
    getState: () => state,
    getView: () => latestView,
    getSummary: () => ({
      mode: state.mode, depth: state.depth, paused: state.paused, mapOverlay: state.mapOverlay, muted: state.muted,
      player: { x: state.player.x, y: state.player.y, oil: Math.round(state.player.oil), keyMask: state.player.keyMask, pickaxeCharges: state.player.pickaxeCharges, compassCharges: state.player.compassCharges, moving: state.player.moving, autoWalkRemaining: state.player.autoPath.length },
      maze: { width: state.maze.width, height: state.maze.height, name: state.maze.name, start: state.maze.start, exit: state.maze.exit, parSteps: state.maze.parSteps, parTimeSec: state.maze.parTimeSec, optimalSteps: state.maze.optimalSteps, optimalPath: state.maze.optimalPath, keyCount: state.maze.keys.length, crackedCount: state.maze.crackedWalls.length, leverCount: state.maze.levers.length, runeCount: state.maze.runes.length, chuteCount: state.maze.chutes.length },
      fog: { exploredPercent: state.fog.exploredPercent, exitDiscovered: state.fog.exitDiscovered },
      brine: state.brine, sliding: state.sliding, chalkCount: Object.keys(state.chalks).length,
      stats: state.stats, labelOverflowWarnings: state.labelOverflowWarnings, uiHitboxes: state.uiHitboxes.slice(),
    }),
  };

  renderFrame();
  window.requestAnimationFrame(frame);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootstrapSaltglassWarren);
else bootstrapSaltglassWarren();
