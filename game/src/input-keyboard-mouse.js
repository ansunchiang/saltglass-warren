/* Keyboard and Mouse input controller with exact letterbox coordinate mapping */
window.SW = window.SW || {};

function keyToDirection(key) {
  if (key === 'ArrowUp' || key === 'w' || key === 'W') return { id: 'U', dx: 0, dy: -1 };
  if (key === 'ArrowDown' || key === 's' || key === 'S') return { id: 'D', dx: 0, dy: 1 };
  if (key === 'ArrowLeft' || key === 'a' || key === 'A') return { id: 'L', dx: -1, dy: 0 };
  if (key === 'ArrowRight' || key === 'd' || key === 'D') return { id: 'R', dx: 1, dy: 0 };
  return null;
}

function clientToCanvasPoint(canvas, clientX, clientY) {
  const { GAME_WIDTH, GAME_HEIGHT } = window.SW.CONFIG;
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return { x: 0, y: 0 };
  return { x: ((clientX - rect.left) / rect.width) * GAME_WIDTH, y: ((clientY - rect.top) / rect.height) * GAME_HEIGHT };
}

function handleUiHitboxAction(state, id) {
  window.SW.AUDIO.ensureStarted();
  if (id === 'start_game' || id === 'play_again') { window.SW.STATE.startNewRun(state, 1); return true; }
  if (id === 'next_depth') { window.SW.STATE.advanceToNextDepth(state); return true; }
  if (id === 'resume_game') { state.paused = false; window.SW.AUDIO.playUiBlip(true); return true; }
  if (id === 'restart_depth') { window.SW.STATE.restartCurrentDepth(state); return true; }
  if (id === 'toggle_map' && state.mode === 'playing') { state.mapOverlay = !state.mapOverlay; window.SW.AUDIO.playUiBlip(state.mapOverlay); return true; }
  if (id === 'toggle_pause' && state.mode === 'playing') { state.paused = !state.paused; state.heldDirs = []; window.SW.AUDIO.playUiBlip(!state.paused); return true; }
  if (id === 'toggle_mute') { state.muted = !state.muted; window.SW.AUDIO.setMuted(state.muted); window.SW.STATE.showToast(state, state.muted ? 'Audio muted' : 'Audio enabled', '#9db4c4'); return true; }
  if (id === 'tool_pick') { window.SW.TOOLS.tryUsePickaxe(state); return true; }
  if (id === 'tool_compass') { window.SW.TOOLS.useCompassShard(state); return true; }
  if (id === 'tool_chalk') { window.SW.TOOLS.toggleChalkMark(state); return true; }
  if (id === 'tool_hint') { window.SW.TOOLS.usePathHint(state); return true; }
  return false;
}

function attachInputHandlers(canvas, state, getLatestView) {
  const { LAYOUT, GAMEPLAY } = window.SW.CONFIG;

  window.addEventListener('keydown', (ev) => {
    const key = ev.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(key)) ev.preventDefault();
    window.SW.AUDIO.ensureStarted();

    if (state.mode === 'title') { if (key === 'Enter' || key === ' ') window.SW.STATE.startNewRun(state, 1); return; }
    if (state.mode === 'depth_clear') {
      if ((key === 'Enter' || key === ' ') && state.finishCardDelay <= 0.15) window.SW.STATE.advanceToNextDepth(state);
      else if (key === 'r' || key === 'R') window.SW.STATE.restartCurrentDepth(state);
      return;
    }
    if (state.mode === 'run_complete') { if (key === 'Enter' || key === ' ') window.SW.STATE.startNewRun(state, 1); return; }

    if (key === 'Escape') {
      if (state.mapOverlay) { state.mapOverlay = false; window.SW.AUDIO.playUiBlip(false); return; }
      if (state.player.autoPath.length > 0) { window.SW.AUTOWALK.cancelAutoWalk(state); window.SW.STATE.showToast(state, 'Auto-walk cancelled', '#9db4c4'); return; }
      state.paused = !state.paused; state.heldDirs = []; window.SW.AUDIO.playUiBlip(!state.paused); return;
    }
    if (key === 'p' || key === 'P') { state.paused = !state.paused; state.heldDirs = []; window.SW.AUDIO.playUiBlip(!state.paused); return; }
    if (key === 'n' || key === 'N' || (key === 'S' && ev.shiftKey)) { handleUiHitboxAction(state, 'toggle_mute'); return; }
    if (key === 'm' || key === 'M') { if (!state.paused) { state.mapOverlay = !state.mapOverlay; state.heldDirs = []; window.SW.AUDIO.playUiBlip(state.mapOverlay); } return; }
    if (key === 'r' || key === 'R') { window.SW.STATE.restartCurrentDepth(state); return; }
    if (state.paused || state.mapOverlay) return;

    if (key === ' ') { window.SW.TOOLS.tryUsePickaxe(state); return; }
    if (key === 'c' || key === 'C') { window.SW.TOOLS.useCompassShard(state); return; }
    if (key === 'x' || key === 'X') { window.SW.TOOLS.toggleChalkMark(state); return; }
    if (key === 'h' || key === 'H') { window.SW.TOOLS.usePathHint(state); return; }

    const dir = keyToDirection(key);
    if (dir && !ev.repeat) {
      state.heldDirs = state.heldDirs.filter((d) => d.id !== dir.id);
      state.heldDirs.push(dir);
      window.SW.MOVEMENT.requestCardinalMove(state, dir.dx, dir.dy, true);
    }
  });

  window.addEventListener('keyup', (ev) => {
    const dir = keyToDirection(ev.key);
    if (dir) state.heldDirs = state.heldDirs.filter((d) => d.id !== dir.id);
  });

  window.addEventListener('blur', () => { state.heldDirs = []; });

  canvas.addEventListener('mousemove', (ev) => {
    const pt = clientToCanvasPoint(canvas, ev.clientX, ev.clientY);
    if (state.mode !== 'playing' || state.paused || state.mapOverlay || pt.x < LAYOUT.mazeX || pt.x >= LAYOUT.mazeX + LAYOUT.mazeW || pt.y < LAYOUT.mazeY) {
      state.hoverTile = null; state.hoverPath = null; return;
    }
    const view = getLatestView();
    if (!view) return;
    state.hoverTile = view.screenToTile(pt.x, pt.y);
    state.hoverPath = window.SW.AUTOWALK.findExploredWalkPath(state, state.hoverTile.x, state.hoverTile.y);
  });

  canvas.addEventListener('mousedown', (ev) => {
    const pt = clientToCanvasPoint(canvas, ev.clientX, ev.clientY);
    window.SW.AUDIO.ensureStarted();
    if (ev.button === 2) {
      if (state.mode === 'playing' && !state.paused && !state.mapOverlay && pt.x >= LAYOUT.mazeX && pt.x < LAYOUT.mazeX + LAYOUT.mazeW && pt.y >= LAYOUT.mazeY) {
        const view = getLatestView();
        if (view) { const t = view.screenToTile(pt.x, pt.y); window.SW.TOOLS.toggleChalkMark(state, t.x, t.y); }
      }
      return;
    }
    if (ev.button !== 0) return;

    for (let i = state.uiHitboxes.length - 1; i >= 0; i--) {
      const hb = state.uiHitboxes[i];
      if (pt.x >= hb.x && pt.x <= hb.x + hb.w && pt.y >= hb.y && pt.y <= hb.y + hb.h) {
        if (handleUiHitboxAction(state, hb.id)) return;
      }
    }
    if (state.mapOverlay) { state.mapOverlay = false; window.SW.AUDIO.playUiBlip(false); return; }
    if (state.mode === 'playing' && !state.paused && pt.x >= LAYOUT.mazeX && pt.x < LAYOUT.mazeX + LAYOUT.mazeW && pt.y >= LAYOUT.mazeY) {
      const view = getLatestView();
      if (view) { const t = view.screenToTile(pt.x, pt.y); window.SW.AUTOWALK.startAutoWalkTo(state, t.x, t.y); }
    }
  });

  canvas.addEventListener('wheel', (ev) => {
    if (state.mode !== 'playing' || state.paused || state.mapOverlay) return;
    const pt = clientToCanvasPoint(canvas, ev.clientX, ev.clientY);
    if (pt.x >= LAYOUT.mazeX && pt.x < LAYOUT.mazeX + LAYOUT.mazeW && pt.y >= LAYOUT.mazeY) {
      ev.preventDefault();
      const d = ev.deltaY > 0 ? -0.08 : 0.08;
      state.camera.targetZoom = Math.max(GAMEPLAY.minZoom, Math.min(GAMEPLAY.maxZoom, state.camera.targetZoom + d));
    }
  }, { passive: false });

  canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());
}

window.SW.INPUT = { attachInputHandlers, clientToCanvasPoint, handleUiHitboxAction };
