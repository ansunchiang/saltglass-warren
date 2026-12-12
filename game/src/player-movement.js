/* Smooth cell-to-cell movement, input buffering, bump feedback, dead-end wrong turns, and auto-walk stepping */
window.SW = window.SW || {};

function triggerWallBump(st, dx, dy, msg, col) {
  st.player.bumpX = dx * 5.5; st.player.bumpY = dy * 5.5; st.player.bumpTimer = 0.13;
  st.camera.shake = Math.max(st.camera.shake, 3.2); window.SW.AUDIO.playWallBump();
  if (msg) window.SW.STATE.showToast(st, msg, col || '#c8d8e6');
}

function beginStepInDirection(st, dx, dy, isChute) {
  const { maze: m, player: p, sliding: sl } = st, { TILE, GAMEPLAY: G } = window.SW.CONFIG, nx = p.x + dx, ny = p.y + dy;
  p.facingX = dx; p.facingY = dy;
  if (nx <= 0 || ny <= 0 || nx >= m.width - 1 || ny >= m.height - 1) { triggerWallBump(st, dx, dy); return false; }
  const t = m.tiles[ny * m.width + nx];
  if (t === TILE.WALL) { triggerWallBump(st, dx, dy); return false; }
  if (t === TILE.CRACKED) { triggerWallBump(st, dx, dy, p.pickaxeCharges > 0 ? 'Cracked Seam — Space or click to shatter' : 'No Pickaxe charges left', '#ffae52'); return false; }
  if (t === TILE.GATE && !window.SW.TOOLS.tryUnlockGate(st, nx, ny)) { triggerWallBump(st, dx, dy); return false; }
  if (window.SW.SLIDING.isBulkheadClosed(t, sl.leverState)) { triggerWallBump(st, dx, dy, 'Closed Bulkhead — pull brass Salt-Lever', '#f2be4e'); return false; }
  const ch = window.SW.TELEPORT.getChuteAtCell(m, nx, ny);
  if (ch && !isChute && (dx !== ch.dx || dy !== ch.dy)) { triggerWallBump(st, dx, dy, 'One-Way Brine Chute — wrong direction', '#7de8ff'); return false; }
  const fl = window.SW.BRINE.isCellFlooded(st, ny) || window.SW.BRINE.isCellFlooded(st, p.y), base = G.baseMoveMs / 1000;
  p.fromX = p.x; p.fromY = p.y; p.toX = nx; p.toY = ny; p.moveElapsed = 0;
  p.moveDuration = isChute ? base * 0.7 : (fl ? base * G.brineSlowFactor : base);
  p.moving = true; p.isChuteSlide = Boolean(isChute);
  if (p.lastRuneIdx === p.y * m.width + p.x) p.lastRuneIdx = -1;
  return true;
}

function finishPlayerStep(st) {
  const { maze: m, player: p, stats: s } = st, { TILE } = window.SW.CONFIG, prevIdx = p.fromY * m.width + p.fromX;
  p.x = p.toX; p.y = p.toY; p.renderX = p.x; p.renderY = p.y; p.moving = false;
  const idx = p.y * m.width + p.x, def = window.SW.DEPTHS.getDepthDefinition(st.depth), fl = window.SW.BRINE.isCellFlooded(st, p.y);
  if (!p.isChuteSlide) {
    s.depthSteps++; s.totalSteps++;
    const before = p.oil; p.oil = Math.max(0, p.oil - def.oilPerStep * (fl ? 2 : 1));
    s.depthOilUsed += Math.max(0, before - p.oil); if (p.oil <= 0.01) s.oilDarkSteps++;
  }
  const pDead = m.deadEndDepth[prevIdx] || 0, nDead = m.deadEndDepth[idx] || 0;
  if (nDead > 0 && (pDead === 0 || nDead < pDead)) { p.inDeadEndPocket = true; p.deadEndCounted = false; }
  else if (p.inDeadEndPocket && !p.deadEndCounted && (nDead === 0 || nDead > pDead)) { s.depthWrongTurns++; s.totalWrongTurns++; p.deadEndCounted = true; }
  if (nDead === 0) { p.inDeadEndPocket = false; p.deadEndCounted = false; }

  const last = st.trail[st.trail.length - 1];
  if (!last || last.x !== p.x || last.y !== p.y) st.trail.push({ x: p.x, y: p.y, breakBefore: false });
  if (p.isChuteSlide) window.SW.AUDIO.playChuteSlide(); else if (fl) window.SW.AUDIO.playBrineSplash(); else window.SW.AUDIO.playFootstep(nDead > 0);
  window.SW.FOG.revealAroundCell(m, st.fog, p.x, p.y, window.SW.FOG.getLanternVisionRadius(p.oil), st.sliding.leverState);
  window.SW.TOOLS.collectCellPickups(st, p.x, p.y);
  if (m.leverByIdx[idx]) window.SW.SLIDING.toggleSaltLever(st, p.x, p.y);
  const ch = window.SW.TELEPORT.getChuteAtCell(m, p.x, p.y);
  if (ch && !p.isChuteSlide) { beginStepInDirection(st, ch.dx, ch.dy, true); return; }
  if (window.SW.TELEPORT.checkRuneTeleport(st)) window.SW.TOOLS.collectCellPickups(st, p.x, p.y);
  if (m.tiles[p.y * m.width + p.x] === TILE.EXIT) window.SW.STATE.completeCurrentDepth(st);
}

function requestCardinalMove(st, dx, dy, fromKey) {
  if (st.mode !== 'playing' || st.paused || st.mapOverlay) return false;
  if (fromKey) window.SW.AUTOWALK.cancelAutoWalk(st);
  if (st.player.moving) { st.player.bufferedDir = { dx, dy }; return true; }
  return beginStepInDirection(st, dx, dy, false);
}

function updatePlayerMovement(st, dt) {
  const p = st.player;
  if (p.bumpTimer > 0) p.bumpTimer = Math.max(0, p.bumpTimer - dt);
  if (p.warpFlash > 0) p.warpFlash = Math.max(0, p.warpFlash - dt * 2.6);
  if (p.compassTimer > 0) p.compassTimer = Math.max(0, p.compassTimer - dt);
  if (st.hintTimer > 0) { st.hintTimer = Math.max(0, st.hintTimer - dt); if (st.hintTimer <= 0) st.hintPath = []; }
  if (st.mode !== 'playing' || st.paused) return;
  if (p.moving) {
    p.moveElapsed += dt;
    const t = Math.min(1, p.moveElapsed / Math.max(0.01, p.moveDuration)), e = 1 - Math.pow(1 - t, 2.2);
    p.renderX = p.fromX + (p.toX - p.fromX) * e; p.renderY = p.fromY + (p.toY - p.fromY) * e; p.strideBob = Math.sin(t * Math.PI);
    if (t >= 1) { p.strideBob = 0; finishPlayerStep(st); }
  }
  if (!p.moving && st.mode === 'playing' && !st.paused && !st.mapOverlay) {
    if (p.bufferedDir) { const d = p.bufferedDir; p.bufferedDir = null; beginStepInDirection(st, d.dx, d.dy, false); }
    else if (st.heldDirs.length) { const d = st.heldDirs[st.heldDirs.length - 1]; beginStepInDirection(st, d.dx, d.dy, false); }
    else if (p.autoPath.length) {
      while (p.autoPath.length && p.autoPath[0].x === p.x && p.autoPath[0].y === p.y) p.autoPath.shift();
      if (p.autoPath.length) { const n = p.autoPath.shift(), dx = n.x - p.x, dy = n.y - p.y; if (Math.abs(dx) + Math.abs(dy) !== 1 || !beginStepInDirection(st, dx, dy, false)) p.autoPath = []; }
    }
  }
}

window.SW.MOVEMENT = { beginStepInDirection, finishPlayerStep, requestCardinalMove, updatePlayerMovement };
