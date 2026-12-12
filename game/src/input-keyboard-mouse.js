/* Keyboard and Mouse input controller with exact letterbox coordinate mapping */
window.SW = window.SW || {};

function keyToDirection(k) {
  if (k === 'ArrowUp' || k === 'w' || k === 'W') return { id: 'U', dx: 0, dy: -1 };
  if (k === 'ArrowDown' || k === 's' || k === 'S') return { id: 'D', dx: 0, dy: 1 };
  if (k === 'ArrowLeft' || k === 'a' || k === 'A') return { id: 'L', dx: -1, dy: 0 };
  if (k === 'ArrowRight' || k === 'd' || k === 'D') return { id: 'R', dx: 1, dy: 0 };
  return null;
}

function clientToCanvasPoint(canvas, cx, cy) {
  const { GAME_WIDTH: W, GAME_HEIGHT: H } = window.SW.CONFIG, r = canvas.getBoundingClientRect();
  return r.width > 0 && r.height > 0 ? { x: ((cx - r.left) / r.width) * W, y: ((cy - r.top) / r.height) * H } : { x: 0, y: 0 };
}

function handleUiHitboxAction(state, id) {
  window.SW.AUDIO.ensureStarted();
  const map = {
    start_game: () => window.SW.STATE.startNewRun(state, 1),
    play_again: () => window.SW.STATE.startNewRun(state, 1),
    next_depth: () => window.SW.STATE.advanceToNextDepth(state),
    resume_game: () => { state.paused = false; window.SW.AUDIO.playUiBlip(true); },
    restart_depth: () => window.SW.STATE.restartCurrentDepth(state),
    toggle_map: () => { if (state.mode === 'playing') { state.mapOverlay = !state.mapOverlay; window.SW.AUDIO.playUiBlip(state.mapOverlay); } },
    toggle_pause: () => { if (state.mode === 'playing') { state.paused = !state.paused; state.heldDirs = []; window.SW.AUDIO.playUiBlip(!state.paused); } },
    toggle_mute: () => { state.muted = !state.muted; window.SW.AUDIO.setMuted(state.muted); window.SW.STATE.showToast(state, state.muted ? 'Audio muted' : 'Audio enabled', '#9db4c4'); },
    tool_pick: () => window.SW.TOOLS.tryUsePickaxe(state),
    tool_compass: () => window.SW.TOOLS.useCompassShard(state),
    tool_chalk: () => window.SW.TOOLS.toggleChalkMark(state),
    tool_hint: () => window.SW.TOOLS.usePathHint(state),
  };
  if (!map[id]) return false;
  map[id](); return true;
}

function attachInputHandlers(canvas, state, getLatestView) {
  const { LAYOUT: L, GAMEPLAY: G } = window.SW.CONFIG;
  const inMaze = (p) => p.x >= L.mazeX && p.x < L.mazeX + L.mazeW && p.y >= L.mazeY && p.y < L.mazeY + L.mazeH;

  window.addEventListener('keydown', (ev) => {
    const k = ev.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(k)) ev.preventDefault();
    window.SW.AUDIO.ensureStarted();
    if (state.mode === 'title' || state.mode === 'run_complete') { if (k === 'Enter' || k === ' ') window.SW.STATE.startNewRun(state, 1); return; }
    if (state.mode === 'depth_clear') {
      if ((k === 'Enter' || k === ' ') && state.finishCardDelay <= 0.15) window.SW.STATE.advanceToNextDepth(state);
      else if (k === 'r' || k === 'R') window.SW.STATE.restartCurrentDepth(state);
      return;
    }
    if (k === 'Escape') {
      if (ev.repeat) return;
      if (state.mapOverlay) { state.mapOverlay = false; window.SW.AUDIO.playUiBlip(false); return; }
      if (state.player.autoPath.length) { window.SW.AUTOWALK.cancelAutoWalk(state); window.SW.STATE.showToast(state, 'Auto-walk cancelled', '#9db4c4'); return; }
      handleUiHitboxAction(state, 'toggle_pause'); return;
    }
    if (k === 'p' || k === 'P') { if (!ev.repeat) handleUiHitboxAction(state, 'toggle_pause'); return; }
    if (k === 'n' || k === 'N' || (k === 'S' && ev.shiftKey)) { if (!ev.repeat) handleUiHitboxAction(state, 'toggle_mute'); return; }
    if (k === 'm' || k === 'M') { if (!ev.repeat && !state.paused) { state.heldDirs = []; handleUiHitboxAction(state, 'toggle_map'); } return; }
    if (k === 'r' || k === 'R') { if (!ev.repeat) handleUiHitboxAction(state, 'restart_depth'); return; }
    if (state.paused || state.mapOverlay) return;
    if (k === ' ') { if (!ev.repeat) window.SW.TOOLS.tryUsePickaxe(state); return; }
    if (k === 'c' || k === 'C') { if (!ev.repeat) window.SW.TOOLS.useCompassShard(state); return; }
    if (k === 'x' || k === 'X') { if (!ev.repeat) window.SW.TOOLS.toggleChalkMark(state); return; }
    if (k === 'h' || k === 'H') { if (!ev.repeat) window.SW.TOOLS.usePathHint(state); return; }

    const dir = keyToDirection(k);
    if (dir && !ev.repeat) {
      state.heldDirs = state.heldDirs.filter((d) => d.id !== dir.id);
      state.heldDirs.push(dir);
      window.SW.MOVEMENT.requestCardinalMove(state, dir.dx, dir.dy, true);
    }
  });

  window.addEventListener('keyup', (ev) => { const d = keyToDirection(ev.key); if (d) state.heldDirs = state.heldDirs.filter((x) => x.id !== d.id); });
  window.addEventListener('blur', () => { state.heldDirs = []; });

  canvas.addEventListener('mousemove', (ev) => {
    const pt = clientToCanvasPoint(canvas, ev.clientX, ev.clientY);
    if (state.mode !== 'playing' || state.paused || state.mapOverlay || !inMaze(pt)) { state.hoverTile = null; state.hoverPath = null; return; }
    const v = getLatestView(); if (!v) return;
    state.hoverTile = v.screenToTile(pt.x, pt.y);
    state.hoverPath = window.SW.AUTOWALK.findExploredWalkPath(state, state.hoverTile.x, state.hoverTile.y);
  });

  canvas.addEventListener('mousedown', (ev) => {
    const pt = clientToCanvasPoint(canvas, ev.clientX, ev.clientY);
    window.SW.AUDIO.ensureStarted();
    if (ev.button === 2) {
      if (state.mode === 'playing' && !state.paused && !state.mapOverlay && inMaze(pt)) {
        const v = getLatestView(); if (v) { const t = v.screenToTile(pt.x, pt.y); window.SW.TOOLS.toggleChalkMark(state, t.x, t.y); }
      }
      return;
    }
    if (ev.button !== 0) return;
    for (let i = state.uiHitboxes.length - 1; i >= 0; i--) {
      const hb = state.uiHitboxes[i];
      if (pt.x >= hb.x && pt.x <= hb.x + hb.w && pt.y >= hb.y && pt.y <= hb.y + hb.h && handleUiHitboxAction(state, hb.id)) return;
    }
    if (state.mapOverlay) { state.mapOverlay = false; window.SW.AUDIO.playUiBlip(false); return; }
    if (state.mode === 'playing' && !state.paused && inMaze(pt)) {
      const v = getLatestView(); if (v) { const t = v.screenToTile(pt.x, pt.y); window.SW.AUTOWALK.startAutoWalkTo(state, t.x, t.y); }
    }
  });

  canvas.addEventListener('wheel', (ev) => {
    if (state.mode !== 'playing' || state.paused || state.mapOverlay) return;
    const pt = clientToCanvasPoint(canvas, ev.clientX, ev.clientY);
    if (inMaze(pt)) { ev.preventDefault(); state.camera.targetZoom = Math.max(G.minZoom, Math.min(G.maxZoom, state.camera.targetZoom + (ev.deltaY > 0 ? -0.08 : 0.08))); }
  }, { passive: false });
  canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());
}

window.SW.INPUT = { attachInputHandlers, clientToCanvasPoint, handleUiHitboxAction };
