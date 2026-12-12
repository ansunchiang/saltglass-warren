/* Smooth cell-to-cell movement, input buffering, bump feedback, dead-end wrong turns, and auto-walk stepping */
window.SW = window.SW || {};

function triggerWallBump(state, dx, dy, msg, color) {
  state.player.bumpX = dx * 5.5; state.player.bumpY = dy * 5.5; state.player.bumpTimer = 0.13;
  state.camera.shake = Math.max(state.camera.shake, 3.2);
  window.SW.AUDIO.playWallBump();
  if (msg) window.SW.STATE.showToast(state, msg, color || '#c8d8e6');
}

function beginStepInDirection(state, dx, dy, isChute) {
  const { maze, player, sliding } = state, { TILE, GAMEPLAY: G } = window.SW.CONFIG;
  const nx = player.x + dx, ny = player.y + dy;
  player.facingX = dx; player.facingY = dy;
  if (nx <= 0 || ny <= 0 || nx >= maze.width - 1 || ny >= maze.height - 1) { triggerWallBump(state, dx, dy); return false; }
  const t = maze.tiles[ny * maze.width + nx];
  if (t === TILE.WALL) { triggerWallBump(state, dx, dy); return false; }
  if (t === TILE.CRACKED) { triggerWallBump(state, dx, dy, player.pickaxeCharges > 0 ? 'Cracked Seam — Space or click to shatter' : 'No Pickaxe charges left', '#ffae52'); return false; }
  if (t === TILE.GATE && !window.SW.TOOLS.tryUnlockGate(state, nx, ny)) { triggerWallBump(state, dx, dy); return false; }
  if (window.SW.SLIDING.isBulkheadClosed(t, sliding.leverState)) { triggerWallBump(state, dx, dy, 'Closed Bulkhead — pull brass Salt-Lever', '#f2be4e'); return false; }
  const ch = window.SW.TELEPORT.getChuteAtCell(maze, nx, ny);
  if (ch && !isChute && (dx !== ch.dx || dy !== ch.dy)) { triggerWallBump(state, dx, dy, 'One-Way Brine Chute — wrong direction', '#7de8ff'); return false; }

  const fl = window.SW.BRINE.isCellFlooded(state, ny) || window.SW.BRINE.isCellFlooded(state, player.y);
  const base = G.baseMoveMs / 1000;
  player.fromX = player.x; player.fromY = player.y; player.toX = nx; player.toY = ny;
  player.moveElapsed = 0; player.moveDuration = isChute ? base * 0.7 : (fl ? base * G.brineSlowFactor : base);
  player.moving = true; player.isChuteSlide = Boolean(isChute);
  if (player.lastRuneIdx === player.y * maze.width + player.x) player.lastRuneIdx = -1;
  return true;
}

function finishPlayerStep(state) {
  const { maze, player, stats } = state, { TILE } = window.SW.CONFIG;
  const prevIdx = player.fromY * maze.width + player.fromX;
  player.x = player.toX; player.y = player.toY; player.renderX = player.x; player.renderY = player.y; player.moving = false;
  const newIdx = player.y * maze.width + player.x, def = window.SW.DEPTHS.getDepthDefinition(state.depth);
  const fl = window.SW.BRINE.isCellFlooded(state, player.y);

  if (!player.isChuteSlide) {
    stats.depthSteps++; stats.totalSteps++;
    const before = player.oil;
    player.oil = Math.max(0, player.oil - def.oilPerStep * (fl ? 2.0 : 1.0));
    stats.depthOilUsed += Math.max(0, before - player.oil);
    if (player.oil <= 0.01) stats.oilDarkSteps++;
  }

  const pDead = maze.deadEndDepth[prevIdx] || 0, nDead = maze.deadEndDepth[newIdx] || 0;
  if (nDead > 0 && (pDead === 0 || nDead < pDead)) { player.inDeadEndPocket = true; player.deadEndCounted = false; }
  else if (player.inDeadEndPocket && !player.deadEndCounted && (nDead === 0 || nDead > pDead)) { stats.depthWrongTurns++; stats.totalWrongTurns++; player.deadEndCounted = true; }
  if (nDead === 0) { player.inDeadEndPocket = false; player.deadEndCounted = false; }

  const last = state.trail[state.trail.length - 1];
  if (!last || last.x !== player.x || last.y !== player.y) state.trail.push({ x: player.x, y: player.y, breakBefore: false });

  if (player.isChuteSlide) window.SW.AUDIO.playChuteSlide();
  else if (fl) window.SW.AUDIO.playBrineSplash();
  else window.SW.AUDIO.playFootstep(nDead > 0);

  window.SW.FOG.revealAroundCell(maze, state.fog, player.x, player.y, window.SW.FOG.getLanternVisionRadius(player.oil), state.sliding.leverState);
  window.SW.TOOLS.collectCellPickups(state, player.x, player.y);
  if (maze.leverByIdx[newIdx]) window.SW.SLIDING.toggleSaltLever(state, player.x, player.y);

  const ch = window.SW.TELEPORT.getChuteAtCell(maze, player.x, player.y);
  if (ch && !player.isChuteSlide) { beginStepInDirection(state, ch.dx, ch.dy, true); return; }
  if (window.SW.TELEPORT.checkRuneTeleport(state)) window.SW.TOOLS.collectCellPickups(state, player.x, player.y);
  if (maze.tiles[player.y * maze.width + player.x] === TILE.EXIT) window.SW.STATE.completeCurrentDepth(state);
}

function requestCardinalMove(state, dx, dy, fromKey) {
  if (state.mode !== 'playing' || state.paused || state.mapOverlay) return false;
  if (fromKey) window.SW.AUTOWALK.cancelAutoWalk(state);
  if (state.player.moving) { state.player.bufferedDir = { dx, dy }; return true; }
  return beginStepInDirection(state, dx, dy, false);
}

function updatePlayerMovement(state, dt) {
  const p = state.player;
  if (p.bumpTimer > 0) p.bumpTimer = Math.max(0, p.bumpTimer - dt);
  if (p.warpFlash > 0) p.warpFlash = Math.max(0, p.warpFlash - dt * 2.6);
  if (p.compassTimer > 0) p.compassTimer = Math.max(0, p.compassTimer - dt);
  if (state.hintTimer > 0) { state.hintTimer = Math.max(0, state.hintTimer - dt); if (state.hintTimer <= 0) state.hintPath = []; }
  if (state.mode !== 'playing' || state.paused) return;

  if (p.moving) {
    p.moveElapsed += dt;
    const t = Math.min(1, p.moveElapsed / Math.max(0.01, p.moveDuration)), e = 1 - Math.pow(1 - t, 2.2);
    p.renderX = p.fromX + (p.toX - p.fromX) * e; p.renderY = p.fromY + (p.toY - p.fromY) * e; p.strideBob = Math.sin(t * Math.PI);
    if (t >= 1) { p.strideBob = 0; finishPlayerStep(state); }
  }
  if (!p.moving && state.mode === 'playing' && !state.paused && !state.mapOverlay) {
    if (p.bufferedDir) { const d = p.bufferedDir; p.bufferedDir = null; beginStepInDirection(state, d.dx, d.dy, false); }
    else if (state.heldDirs.length) { const d = state.heldDirs[state.heldDirs.length - 1]; beginStepInDirection(state, d.dx, d.dy, false); }
    else if (p.autoPath.length) {
      while (p.autoPath.length && p.autoPath[0].x === p.x && p.autoPath[0].y === p.y) p.autoPath.shift();
      if (p.autoPath.length) {
        const n = p.autoPath.shift(), dx = n.x - p.x, dy = n.y - p.y;
        if (Math.abs(dx) + Math.abs(dy) !== 1 || !beginStepInDirection(state, dx, dy, false)) p.autoPath = [];
      }
    }
  }
}

window.SW.MOVEMENT = { beginStepInDirection, finishPlayerStep, requestCardinalMove, updatePlayerMovement };
