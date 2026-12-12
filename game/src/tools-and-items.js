/* Salt-keys, oil flasks, pickaxe seam-breaking, compass shard, chalk marks, and route hints */
window.SW = window.SW || {};

function collectCellPickups(state, x, y) {
  const { maze, player } = state, { KEY_COLORS, GAMEPLAY } = window.SW.CONFIG, idx = y * maze.width + x;
  const k = maze.keyByIdx[idx];
  if (k && !k.collected) {
    k.collected = true; player.keyMask |= (1 << k.color);
    const m = KEY_COLORS[k.color] || KEY_COLORS[0];
    window.SW.STATE.spawnParticles(state, x + 0.5, y + 0.5, m.fill, 20, 2.8);
    window.SW.STATE.showToast(state, `${m.name} Salt-Key collected!`, m.glow);
    window.SW.AUDIO.playKeyChime();
  }
  const fl = maze.flaskByIdx[idx];
  if (fl && !fl.collected) {
    fl.collected = true; const prev = player.oil;
    player.oil = Math.min(GAMEPLAY.maxOil, player.oil + fl.amount);
    window.SW.STATE.spawnParticles(state, x + 0.5, y + 0.5, '#ffbe4a', 16, 2.4);
    window.SW.STATE.showToast(state, `Amber Flask refilled (+${Math.round(player.oil - prev)}% oil)`, '#ffd46e');
    window.SW.AUDIO.playOilPickup();
    window.SW.FOG.revealAroundCell(maze, state.fog, player.x, player.y, window.SW.FOG.getLanternVisionRadius(player.oil), state.sliding.leverState);
  }
}

function tryUnlockGate(state, x, y) {
  const { maze, player } = state, { TILE, KEY_COLORS } = window.SW.CONFIG, idx = y * maze.width + x;
  if (maze.tiles[idx] !== TILE.GATE) return true;
  const c = maze.gateColorMap[idx], m = KEY_COLORS[c] || KEY_COLORS[0];
  if (((player.keyMask >> c) & 1) === 0) { window.SW.STATE.showToast(state, `Locked — find the ${m.name} Salt-Key`, m.glow); return false; }
  maze.tiles[idx] = TILE.FLOOR; maze.gates.forEach((g) => { if (g.idx === idx) g.opened = true; });
  window.SW.STATE.spawnParticles(state, x + 0.5, y + 0.5, m.fill, 24, 3.2);
  window.SW.STATE.showToast(state, `${m.name} Salt-Gate unlocked!`, m.glow);
  window.SW.AUDIO.playGateUnlock();
  return true;
}

function tryUsePickaxe(state, tx, ty) {
  if (state.mode !== 'playing' || state.paused) return false;
  const { maze, player } = state, { TILE, CARDINAL_DIRS } = window.SW.CONFIG;
  if (player.pickaxeCharges <= 0) { window.SW.STATE.showToast(state, 'No Pickaxe charges left', '#ff9f6b'); window.SW.AUDIO.playWallBump(); return false; }

  let hx = -1, hy = -1;
  if (typeof tx === 'number' && typeof ty === 'number') {
    if (Math.abs(tx - player.x) + Math.abs(ty - player.y) === 1 && maze.tiles[ty * maze.width + tx] === TILE.CRACKED) { hx = tx; hy = ty; }
  } else {
    for (const d of [{ dx: player.facingX, dy: player.facingY }, ...CARDINAL_DIRS]) {
      const nx = player.x + d.dx, ny = player.y + d.dy;
      if (nx > 0 && ny > 0 && nx < maze.width - 1 && ny < maze.height - 1 && maze.tiles[ny * maze.width + nx] === TILE.CRACKED) { hx = nx; hy = ny; break; }
    }
  }
  if (hx < 0) {
    if (maze.leverByIdx[player.y * maze.width + player.x]) { window.SW.SLIDING.toggleSaltLever(state, player.x, player.y); return true; }
    window.SW.STATE.showToast(state, 'Stand beside a Cracked Seam to shatter it', '#ffd180'); return false;
  }

  const idx = hy * maze.width + hx;
  maze.tiles[idx] = TILE.FLOOR; maze.crackedWalls.forEach((w) => { if (w.idx === idx) w.broken = true; });
  player.pickaxeCharges--; state.stats.toolsUsed++; state.camera.shake = Math.max(state.camera.shake, 7);
  window.SW.SOLVER.tagDeadEndPockets(maze);
  window.SW.FOG.revealAroundCell(maze, state.fog, player.x, player.y, window.SW.FOG.getLanternVisionRadius(player.oil), state.sliding.leverState);
  window.SW.STATE.spawnParticles(state, hx + 0.5, hy + 0.5, '#ff9f43', 26, 3.8);
  window.SW.STATE.spawnParticles(state, hx + 0.5, hy + 0.5, '#8af4ff', 14, 3.0);
  window.SW.STATE.showToast(state, `Cracked Seam shattered! (${player.pickaxeCharges} left)`, '#ffb65c');
  window.SW.AUDIO.playPickaxeBreak();
  return true;
}

function useCompassShard(state) {
  if (state.mode !== 'playing' || state.paused) return false;
  const { player, stats } = state, G = window.SW.CONFIG.GAMEPLAY;
  if (player.compassCharges <= 0) { window.SW.STATE.showToast(state, 'No Compass Shards left', '#ff9f6b'); window.SW.AUDIO.playWallBump(); return false; }
  player.compassCharges--; player.compassTimer = G.compassDurationSec;
  stats.depthTimeSec += G.compassPenaltySec; stats.runTimeSec += G.compassPenaltySec; stats.toolsUsed++;
  window.SW.STATE.spawnParticles(state, player.x + 0.5, player.y + 0.5, '#ffe074', 18, 2.6);
  window.SW.STATE.showToast(state, `Compass Shard active (+${G.compassPenaltySec}s penalty)`, '#ffd15c');
  window.SW.AUDIO.playCompassChime();
  return true;
}

function toggleChalkMark(state, tx, ty) {
  if (state.mode !== 'playing' || state.paused) return false;
  const { maze, player, fog } = state, { TILE } = window.SW.CONFIG;
  const x = typeof tx === 'number' ? tx : player.x, y = typeof ty === 'number' ? ty : player.y;
  if (x <= 0 || y <= 0 || x >= maze.width - 1 || y >= maze.height - 1) return false;
  const idx = y * maze.width + x;
  if (!fog.explored[idx] || maze.tiles[idx] === TILE.WALL || maze.tiles[idx] === TILE.CRACKED) return false;
  if (state.chalks[idx]) { delete state.chalks[idx]; window.SW.STATE.showToast(state, 'Chalk mark wiped', '#d9d3b8'); }
  else { state.chalks[idx] = { x, y, idx }; state.stats.toolsUsed++; window.SW.STATE.spawnParticles(state, x + 0.5, y + 0.5, '#f5f0c4', 8, 1.4); window.SW.STATE.showToast(state, 'Chalk mark etched on floor & map', '#f5f0c4'); }
  window.SW.AUDIO.playChalkScratch();
  return true;
}

function usePathHint(state) {
  if (state.mode !== 'playing' || state.paused) return false;
  const { maze, player, sliding, stats } = state, G = window.SW.CONFIG.GAMEPLAY;
  const sol = window.SW.SOLVER.solveMazeStateSpace(maze, { x: player.x, y: player.y, keyMask: player.keyMask, leverState: sliding.leverState });
  if (!sol.solvable || sol.path.length < 2) { window.SW.STATE.showToast(state, 'Right beside the Sunstone Shaft!', '#ffd15c'); return false; }
  state.hintPath = sol.path.slice(1, 1 + G.hintSteps).map((p) => ({ x: p.x, y: p.y }));
  state.hintTimer = G.hintDurationSec; stats.depthTimeSec += G.hintPenaltySec; stats.runTimeSec += G.hintPenaltySec; stats.toolsUsed++;
  window.SW.STATE.showToast(state, `Lantern Hint shown (+${G.hintPenaltySec}s penalty)`, '#7ef3ff');
  window.SW.AUDIO.playCompassChime();
  return true;
}

window.SW.TOOLS = { collectCellPickups, tryUnlockGate, tryUsePickaxe, useCompassShard, toggleChalkMark, usePathHint };
