/* Keyboard and Mouse input controller with exact letterbox coordinate mapping */
window.SW = window.SW || {};

function keyToDirection(k) {
  if (k === 'ArrowUp' || k === 'w' || k === 'W') return { id: 'U', dx: 0, dy: -1 };
  if (k === 'ArrowDown' || k === 's' || k === 'S') return { id: 'D', dx: 0, dy: 1 };
  if (k === 'ArrowLeft' || k === 'a' || k === 'A') return { id: 'L', dx: -1, dy: 0 };
  if (k === 'ArrowRight' || k === 'd' || k === 'D') return { id: 'R', dx: 1, dy: 0 };
  return null;
}

function clientToCanvasPoint(cv, cx, cy) {
  const { GAME_WIDTH: W, GAME_HEIGHT: H } = window.SW.CONFIG, r = cv.getBoundingClientRect();
  return r.width > 0 && r.height > 0 ? { x: ((cx - r.left) / r.width) * W, y: ((cy - r.top) / r.height) * H } : { x: 0, y: 0 };
}

function handleUiHitboxAction(st, id) {
  window.SW.AUDIO.ensureStarted();
  const map = {
    start_game: () => window.SW.STATE.startNewRun(st, 1), play_again: () => window.SW.STATE.startNewRun(st, 1),
    next_depth: () => window.SW.STATE.advanceToNextDepth(st),
    resume_game: () => { st.paused = false; window.SW.AUDIO.playUiBlip(true); },
    restart_depth: () => window.SW.STATE.restartCurrentDepth(st),
    toggle_map: () => { if (st.mode === 'playing') { st.mapOverlay = !st.mapOverlay; window.SW.AUDIO.playUiBlip(st.mapOverlay); } },
    toggle_pause: () => { if (st.mode === 'playing') { st.paused = !st.paused; st.heldDirs = []; window.SW.AUDIO.playUiBlip(!st.paused); } },
    toggle_mute: () => { st.muted = !st.muted; window.SW.AUDIO.setMuted(st.muted); window.SW.STATE.showToast(st, st.muted ? 'Audio muted' : 'Audio enabled', '#9db4c4'); },
    tool_pick: () => window.SW.TOOLS.tryUsePickaxe(st), tool_compass: () => window.SW.TOOLS.useCompassShard(st),
    tool_chalk: () => window.SW.TOOLS.toggleChalkMark(st), tool_hint: () => window.SW.TOOLS.usePathHint(st),
  };
  if (!map[id]) return false; map[id](); return true;
}

function attachInputHandlers(cv, st, getView) {
  const { LAYOUT: L, GAMEPLAY: G } = window.SW.CONFIG;
  const inMaze = (p) => p.x >= L.mazeX && p.x < L.mazeX + L.mazeW && p.y >= L.mazeY && p.y < L.mazeY + L.mazeH;

  window.addEventListener('keydown', (ev) => {
    const k = ev.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(k)) ev.preventDefault();
    window.SW.AUDIO.ensureStarted();
    if (st.mode === 'title' || st.mode === 'run_complete') { if (k === 'Enter' || k === ' ') window.SW.STATE.startNewRun(st, 1); return; }
    if (st.mode === 'depth_clear') {
      if ((k === 'Enter' || k === ' ') && st.finishCardDelay <= 0.15) window.SW.STATE.advanceToNextDepth(st);
      else if (k === 'r' || k === 'R') window.SW.STATE.restartCurrentDepth(st);
      return;
    }
    if (k === 'Escape') {
      if (ev.repeat) return;
      if (st.mapOverlay) { st.mapOverlay = false; window.SW.AUDIO.playUiBlip(false); return; }
      if (st.player.autoPath.length) { window.SW.AUTOWALK.cancelAutoWalk(st); window.SW.STATE.showToast(st, 'Auto-walk cancelled', '#9db4c4'); return; }
      handleUiHitboxAction(st, 'toggle_pause'); return;
    }
    if (!ev.repeat) {
      if (k === 'p' || k === 'P') { handleUiHitboxAction(st, 'toggle_pause'); return; }
      if (k === 'n' || k === 'N' || (k === 'S' && ev.shiftKey)) { handleUiHitboxAction(st, 'toggle_mute'); return; }
      if (k === 'm' || k === 'M') { if (!st.paused) { st.heldDirs = []; handleUiHitboxAction(st, 'toggle_map'); } return; }
      if (k === 'r' || k === 'R') { handleUiHitboxAction(st, 'restart_depth'); return; }
    }
    if (st.paused || st.mapOverlay) return;
    if (!ev.repeat) {
      if (k === ' ') { window.SW.TOOLS.tryUsePickaxe(st); return; }
      if (k === 'c' || k === 'C') { window.SW.TOOLS.useCompassShard(st); return; }
      if (k === 'x' || k === 'X') { window.SW.TOOLS.toggleChalkMark(st); return; }
      if (k === 'h' || k === 'H') { window.SW.TOOLS.usePathHint(st); return; }
    }
    const dir = keyToDirection(k);
    if (dir && !ev.repeat) { st.heldDirs = st.heldDirs.filter((d) => d.id !== dir.id); st.heldDirs.push(dir); window.SW.MOVEMENT.requestCardinalMove(st, dir.dx, dir.dy, true); }
  });

  window.addEventListener('keyup', (ev) => { const d = keyToDirection(ev.key); if (d) st.heldDirs = st.heldDirs.filter((x) => x.id !== d.id); });
  window.addEventListener('blur', () => { st.heldDirs = []; });

  cv.addEventListener('mousemove', (ev) => {
    const pt = clientToCanvasPoint(cv, ev.clientX, ev.clientY);
    if (st.mode !== 'playing' || st.paused || st.mapOverlay || !inMaze(pt)) { st.hoverTile = null; st.hoverPath = null; return; }
    const v = getView(); if (!v) return;
    st.hoverTile = v.screenToTile(pt.x, pt.y);
    st.hoverPath = window.SW.AUTOWALK.findExploredWalkPath(st, st.hoverTile.x, st.hoverTile.y);
  });

  cv.addEventListener('mousedown', (ev) => {
    const pt = clientToCanvasPoint(cv, ev.clientX, ev.clientY); window.SW.AUDIO.ensureStarted();
    if (ev.button === 2) {
      if (st.mode === 'playing' && !st.paused && !st.mapOverlay && inMaze(pt)) { const v = getView(); if (v) { const t = v.screenToTile(pt.x, pt.y); window.SW.TOOLS.toggleChalkMark(st, t.x, t.y); } }
      return;
    }
    if (ev.button !== 0) return;
    for (let i = st.uiHitboxes.length - 1; i >= 0; i--) {
      const hb = st.uiHitboxes[i];
      if (pt.x >= hb.x && pt.x <= hb.x + hb.w && pt.y >= hb.y && pt.y <= hb.y + hb.h && handleUiHitboxAction(st, hb.id)) return;
    }
    if (st.mapOverlay) { st.mapOverlay = false; window.SW.AUDIO.playUiBlip(false); return; }
    if (st.mode === 'playing' && !st.paused && inMaze(pt)) { const v = getView(); if (v) { const t = v.screenToTile(pt.x, pt.y); window.SW.AUTOWALK.startAutoWalkTo(st, t.x, t.y); } }
  });

  cv.addEventListener('wheel', (ev) => {
    if (st.mode !== 'playing' || st.paused || st.mapOverlay) return;
    const pt = clientToCanvasPoint(cv, ev.clientX, ev.clientY);
    if (inMaze(pt)) { ev.preventDefault(); st.camera.targetZoom = Math.max(G.minZoom, Math.min(G.maxZoom, st.camera.targetZoom + (ev.deltaY > 0 ? -0.08 : 0.08))); }
  }, { passive: false });
  cv.addEventListener('contextmenu', (ev) => ev.preventDefault());
}

window.SW.INPUT = { attachInputHandlers, clientToCanvasPoint, handleUiHitboxAction };
