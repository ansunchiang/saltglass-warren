/* Salt-keys, oil flasks, pickaxe seam-breaking, compass shard, chalk marks, and route hints */
window.SW = window.SW || {};

function collectCellPickups(state, x, y) {
  const { maze, player } = state;
  const { KEY_COLORS, GAMEPLAY } = window.SW.CONFIG;
  const idx = y * maze.width + x;

  const keyObj = maze.keyByIdx[idx];
  if (keyObj && !keyObj.collected) {
    keyObj.collected = true;
    player.keyMask |= (1 << keyObj.color);
    const meta = KEY_COLORS[keyObj.color] || KEY_COLORS[0];
    window.SW.STATE.spawnParticles(state, x + 0.5, y + 0.5, meta.fill, 20, 2.8);
    window.SW.STATE.showToast(state, `${meta.name} Salt-Key collected!`, meta.glow);
    window.SW.AUDIO.playKeyChime();
  }

  const flask = maze.flaskByIdx[idx];
  if (flask && !flask.collected) {
    flask.collected = true;
    const before = player.oil;
    player.oil = Math.min(GAMEPLAY.maxOil, player.oil + flask.amount);
    window.SW.STATE.spawnParticles(state, x + 0.5, y + 0.5, '#ffbe4a', 16, 2.4);
    window.SW.STATE.showToast(state, `Amber Flask refilled lantern (+${Math.round(player.oil - before)}% oil)`, '#ffd46e');
    window.SW.AUDIO.playOilPickup();
    window.SW.FOG.revealAroundCell(maze, state.fog, player.x, player.y, window.SW.FOG.getLanternVisionRadius(player.oil), state.sliding.leverState);
  }
}

function tryUnlockGate(state, x, y) {
  const { maze, player } = state;
  const { TILE, KEY_COLORS } = window.SW.CONFIG;
  const idx = y * maze.width + x;
  if (maze.tiles[idx] !== TILE.GATE) return true;
  const color = maze.gateColorMap[idx];
  const meta = KEY_COLORS[color] || KEY_COLORS[0];
  if (((player.keyMask >> color) & 1) === 0) {
    window.SW.STATE.showToast(state, `Locked — find the ${meta.name} Salt-Key`, meta.glow);
    return false;
  }
  maze.tiles[idx] = TILE.FLOOR;
  maze.gates.forEach((g) => { if (g.idx === idx) g.opened = true; });
  window.SW.STATE.spawnParticles(state, x + 0.5, y + 0.5, meta.fill, 24, 3.2);
  window.SW.STATE.showToast(state, `${meta.name} Salt-Gate unlocked!`, meta.glow);
  window.SW.AUDIO.playGateUnlock();
  return true;
}

function tryUsePickaxe(state, targetX, targetY) {
  if (state.mode !== 'playing' || state.paused) return false;
  const { maze, player } = state;
  const { TILE, CARDINAL_DIRS } = window.SW.CONFIG;

  if (player.pickaxeCharges <= 0) {
    window.SW.STATE.showToast(state, 'No Pickaxe charges left on this Depth', '#ff9f6b');
    window.SW.AUDIO.playWallBump();
    return false;
  }

  let hitX = -1, hitY = -1;
  if (typeof targetX === 'number' && typeof targetY === 'number') {
    if (Math.abs(targetX - player.x) + Math.abs(targetY - player.y) === 1 && maze.tiles[targetY * maze.width + targetX] === TILE.CRACKED) {
      hitX = targetX; hitY = targetY;
    }
  } else {
    const order = [{ dx: player.facingX, dy: player.facingY }, ...CARDINAL_DIRS];
    for (let i = 0; i < order.length; i++) {
      const nx = player.x + order[i].dx, ny = player.y + order[i].dy;
      if (nx > 0 && ny > 0 && nx < maze.width - 1 && ny < maze.height - 1 && maze.tiles[ny * maze.width + nx] === TILE.CRACKED) {
        hitX = nx; hitY = ny; break;
      }
    }
  }

  if (hitX < 0) {
    if (maze.leverByIdx[player.y * maze.width + player.x]) { window.SW.SLIDING.toggleSaltLever(state, player.x, player.y); return true; }
    window.SW.STATE.showToast(state, 'Stand beside a glowing Cracked Seam to break it', '#ffd180');
    return false;
  }

  const idx = hitY * maze.width + hitX;
  maze.tiles[idx] = TILE.FLOOR;
  maze.crackedWalls.forEach((w) => { if (w.idx === idx) w.broken = true; });
  player.pickaxeCharges--;
  state.stats.toolsUsed++;
  state.camera.shake = Math.max(state.camera.shake, 7);

  window.SW.SOLVER.tagDeadEndPockets(maze);
  window.SW.FOG.revealAroundCell(maze, state.fog, player.x, player.y, window.SW.FOG.getLanternVisionRadius(player.oil), state.sliding.leverState);
  window.SW.STATE.spawnParticles(state, hitX + 0.5, hitY + 0.5, '#ff9f43', 26, 3.8);
  window.SW.STATE.spawnParticles(state, hitX + 0.5, hitY + 0.5, '#8af4ff', 14, 3.0);
  window.SW.STATE.showToast(state, `Cracked Seam shattered! (${player.pickaxeCharges} pick left)`, '#ffb65c');
  window.SW.AUDIO.playPickaxeBreak();
  return true;
}

function useCompassShard(state) {
  if (state.mode !== 'playing' || state.paused) return false;
  const { player, stats } = state;
  const { GAMEPLAY } = window.SW.CONFIG;
  if (player.compassCharges <= 0) { window.SW.STATE.showToast(state, 'No Compass Shards left', '#ff9f6b'); window.SW.AUDIO.playWallBump(); return false; }
  player.compassCharges--;
  player.compassTimer = GAMEPLAY.compassDurationSec;
  stats.depthTimeSec += GAMEPLAY.compassPenaltySec; stats.runTimeSec += GAMEPLAY.compassPenaltySec; stats.toolsUsed++;
  window.SW.STATE.spawnParticles(state, player.x + 0.5, player.y + 0.5, '#ffe074', 18, 2.6);
  window.SW.STATE.showToast(state, `Compass Shard active (+${GAMEPLAY.compassPenaltySec}s penalty)`, '#ffd15c');
  window.SW.AUDIO.playCompassChime();
  return true;
}

function toggleChalkMark(state, tx, ty) {
  if (state.mode !== 'playing' || state.paused) return false;
  const { maze, player, fog } = state;
  const { TILE } = window.SW.CONFIG;
  const x = typeof tx === 'number' ? tx : player.x, y = typeof ty === 'number' ? ty : player.y;
  if (x <= 0 || y <= 0 || x >= maze.width - 1 || y >= maze.height - 1) return false;
  const idx = y * maze.width + x;
  if (!fog.explored[idx] || maze.tiles[idx] === TILE.WALL || maze.tiles[idx] === TILE.CRACKED) return false;

  if (state.chalks[idx]) { delete state.chalks[idx]; window.SW.STATE.showToast(state, 'Chalk mark wiped', '#d9d3b8'); }
  else {
    state.chalks[idx] = { x, y, idx }; state.stats.toolsUsed++;
    window.SW.STATE.spawnParticles(state, x + 0.5, y + 0.5, '#f5f0c4', 8, 1.4);
    window.SW.STATE.showToast(state, 'Chalk mark etched on floor & map', '#f5f0c4');
  }
  window.SW.AUDIO.playChalkScratch();
  return true;
}

function usePathHint(state) {
  if (state.mode !== 'playing' || state.paused) return false;
  const { maze, player, sliding, stats } = state;
  const { GAMEPLAY } = window.SW.CONFIG;
  const solved = window.SW.SOLVER.solveMazeStateSpace(maze, { x: player.x, y: player.y, keyMask: player.keyMask, leverState: sliding.leverState });
  if (!solved.solvable || solved.path.length < 2) { window.SW.STATE.showToast(state, 'You are beside the Sunstone Shaft!', '#ffd15c'); return false; }
  state.hintPath = solved.path.slice(1, 1 + GAMEPLAY.hintSteps).map((p) => ({ x: p.x, y: p.y }));
  state.hintTimer = GAMEPLAY.hintDurationSec;
  stats.depthTimeSec += GAMEPLAY.hintPenaltySec; stats.runTimeSec += GAMEPLAY.hintPenaltySec; stats.toolsUsed++;
  window.SW.STATE.showToast(state, `Lantern Hint shown (+${GAMEPLAY.hintPenaltySec}s penalty)`, '#7ef3ff');
  window.SW.AUDIO.playCompassChime();
  return true;
}

window.SW.TOOLS = { collectCellPickups, tryUnlockGate, tryUsePickaxe, useCompassShard, toggleChalkMark, usePathHint };
