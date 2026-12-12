/* Smooth cell-to-cell movement, input buffering, bump feedback, dead-end wrong turns, and auto-walk stepping */
window.SW = window.SW || {};

function triggerWallBump(state, dx, dy, msg, color) {
  state.player.bumpX = dx * 5.5; state.player.bumpY = dy * 5.5; state.player.bumpTimer = 0.13;
  state.camera.shake = Math.max(state.camera.shake, 3.2);
  window.SW.AUDIO.playWallBump();
  if (msg) window.SW.STATE.showToast(state, msg, color || '#c8d8e6');
}

function beginStepInDirection(state, dx, dy, isChuteSlide) {
  const { maze, player, sliding } = state;
  const { TILE, GAMEPLAY } = window.SW.CONFIG;
  const nx = player.x + dx, ny = player.y + dy;
  player.facingX = dx; player.facingY = dy;

  if (nx <= 0 || ny <= 0 || nx >= maze.width - 1 || ny >= maze.height - 1) { triggerWallBump(state, dx, dy); return false; }
  const t = maze.tiles[ny * maze.width + nx];
  if (t === TILE.WALL) { triggerWallBump(state, dx, dy); return false; }
  if (t === TILE.CRACKED) {
    triggerWallBump(state, dx, dy, player.pickaxeCharges > 0 ? 'Cracked Seam — press Space or click to shatter' : 'Cracked Seam — no Pickaxe charges left', '#ffae52');
    return false;
  }
  if (t === TILE.GATE && !window.SW.TOOLS.tryUnlockGate(state, nx, ny)) { triggerWallBump(state, dx, dy); return false; }
  if (window.SW.SLIDING.isBulkheadClosed(t, sliding.leverState)) { triggerWallBump(state, dx, dy, 'Closed Bulkhead — pull a brass Salt-Lever', '#f2be4e'); return false; }

  const chute = window.SW.TELEPORT.getChuteAtCell(maze, nx, ny);
  if (chute && !isChuteSlide && (dx !== chute.dx || dy !== chute.dy)) {
    triggerWallBump(state, dx, dy, 'One-Way Brine Chute — cannot climb upstream', '#7de8ff');
    return false;
  }

  const flooded = window.SW.BRINE.isCellFlooded(state, ny) || window.SW.BRINE.isCellFlooded(state, player.y);
  const baseDur = GAMEPLAY.baseMoveMs / 1000;
  player.fromX = player.x; player.fromY = player.y; player.toX = nx; player.toY = ny;
  player.moveElapsed = 0; player.moveDuration = isChuteSlide ? baseDur * 0.7 : (flooded ? baseDur * GAMEPLAY.brineSlowFactor : baseDur);
  player.moving = true; player.isChuteSlide = Boolean(isChuteSlide);
  if (player.lastRuneIdx === player.y * maze.width + player.x) player.lastRuneIdx = -1;
  return true;
}

function finishPlayerStep(state) {
  const { maze, player, stats } = state;
  const { TILE } = window.SW.CONFIG;
  const prevIdx = player.fromY * maze.width + player.fromX;
  player.x = player.toX; player.y = player.toY; player.renderX = player.x; player.renderY = player.y; player.moving = false;

  const newIdx = player.y * maze.width + player.x;
  const def = window.SW.DEPTHS.getDepthDefinition(state.depth);
  const flooded = window.SW.BRINE.isCellFlooded(state, player.y);

  if (!player.isChuteSlide) {
    stats.depthSteps++; stats.totalSteps++;
    const drain = def.oilPerStep * (flooded ? 2.0 : 1.0);
    const before = player.oil;
    player.oil = Math.max(0, player.oil - drain);
    stats.depthOilUsed += Math.max(0, before - player.oil);
    if (player.oil <= 0.01) stats.oilDarkSteps++;
  }

  const prevDead = maze.deadEndDepth[prevIdx] || 0, newDead = maze.deadEndDepth[newIdx] || 0;
  if (newDead > 0 && (prevDead === 0 || newDead < prevDead)) { player.inDeadEndPocket = true; player.deadEndCounted = false; }
  else if (player.inDeadEndPocket && !player.deadEndCounted && (newDead === 0 || newDead > prevDead)) {
    stats.depthWrongTurns++; stats.totalWrongTurns++; player.deadEndCounted = true;
  }
  if (newDead === 0) { player.inDeadEndPocket = false; player.deadEndCounted = false; }

  const last = state.trail[state.trail.length - 1];
  if (!last || last.x !== player.x || last.y !== player.y) state.trail.push({ x: player.x, y: player.y, breakBefore: false });

  if (player.isChuteSlide) window.SW.AUDIO.playChuteSlide();
  else if (flooded) window.SW.AUDIO.playBrineSplash();
  else window.SW.AUDIO.playFootstep(newDead > 0);

  window.SW.FOG.revealAroundCell(maze, state.fog, player.x, player.y, window.SW.FOG.getLanternVisionRadius(player.oil), state.sliding.leverState);
  window.SW.TOOLS.collectCellPickups(state, player.x, player.y);
  if (maze.leverByIdx[newIdx]) window.SW.SLIDING.toggleSaltLever(state, player.x, player.y);

  const chute = window.SW.TELEPORT.getChuteAtCell(maze, player.x, player.y);
  if (chute && !player.isChuteSlide) { beginStepInDirection(state, chute.dx, chute.dy, true); return; }
  if (window.SW.TELEPORT.checkRuneTeleport(state)) window.SW.TOOLS.collectCellPickups(state, player.x, player.y);
  if (maze.tiles[player.y * maze.width + player.x] === TILE.EXIT) window.SW.STATE.completeCurrentDepth(state);
}

function requestCardinalMove(state, dx, dy, fromKeyboard) {
  if (state.mode !== 'playing' || state.paused || state.mapOverlay) return false;
  if (fromKeyboard) window.SW.AUTOWALK.cancelAutoWalk(state);
  if (state.player.moving) { state.player.bufferedDir = { dx, dy }; return true; }
  return beginStepInDirection(state, dx, dy, false);
}

function updatePlayerMovement(state, dt) {
  const { player } = state;
  if (player.bumpTimer > 0) player.bumpTimer = Math.max(0, player.bumpTimer - dt);
  if (player.warpFlash > 0) player.warpFlash = Math.max(0, player.warpFlash - dt * 2.6);
  if (player.compassTimer > 0) player.compassTimer = Math.max(0, player.compassTimer - dt);
  if (state.hintTimer > 0) { state.hintTimer = Math.max(0, state.hintTimer - dt); if (state.hintTimer <= 0) state.hintPath = []; }
  if (state.mode !== 'playing' || state.paused) return;

  if (player.moving) {
    player.moveElapsed += dt;
    const t = Math.min(1, player.moveElapsed / Math.max(0.01, player.moveDuration));
    const eased = 1 - Math.pow(1 - t, 2.2);
    player.renderX = player.fromX + (player.toX - player.fromX) * eased;
    player.renderY = player.fromY + (player.toY - player.fromY) * eased;
    player.strideBob = Math.sin(t * Math.PI);
    if (t >= 1) { player.strideBob = 0; finishPlayerStep(state); }
  }

  if (!player.moving && state.mode === 'playing' && !state.paused && !state.mapOverlay) {
    if (player.bufferedDir) { const d = player.bufferedDir; player.bufferedDir = null; beginStepInDirection(state, d.dx, d.dy, false); }
    else if (state.heldDirs.length > 0) { const d = state.heldDirs[state.heldDirs.length - 1]; beginStepInDirection(state, d.dx, d.dy, false); }
    else if (player.autoPath.length > 0) {
      const next = player.autoPath.shift();
      const dx = next.x - player.x, dy = next.y - player.y;
      if (Math.abs(dx) + Math.abs(dy) !== 1 || !beginStepInDirection(state, dx, dy, false)) player.autoPath = [];
    }
  }
}

window.SW.MOVEMENT = { beginStepInDirection, finishPlayerStep, requestCardinalMove, updatePlayerMovement };
