/* Salt-keys, oil flasks, pickaxe seam-breaking, compass shard, chalk marks, and route hints */
window.SW = window.SW || {};

function collectCellPickups(st, x, y) {
  const { maze: m, player: p } = st, { KEY_COLORS: KC, GAMEPLAY: G } = window.SW.CONFIG, idx = y * m.width + x;
  const k = m.keyByIdx[idx];
  if (k && !k.collected) {
    k.collected = true; p.keyMask |= (1 << k.color); const mc = KC[k.color] || KC[0];
    window.SW.STATE.spawnParticles(st, x + 0.5, y + 0.5, mc.fill, 20, 2.8);
    window.SW.STATE.showToast(st, `${mc.name} Salt-Key collected!`, mc.glow); window.SW.AUDIO.playKeyChime();
  }
  const fl = m.flaskByIdx[idx];
  if (fl && !fl.collected) {
    fl.collected = true; const prev = p.oil; p.oil = Math.min(G.maxOil, p.oil + fl.amount);
    window.SW.STATE.spawnParticles(st, x + 0.5, y + 0.5, '#ffbe4a', 16, 2.4);
    window.SW.STATE.showToast(st, `Amber Flask refilled (+${Math.round(p.oil - prev)}% oil)`, '#ffd46e'); window.SW.AUDIO.playOilPickup();
    window.SW.FOG.revealAroundCell(m, st.fog, p.x, p.y, window.SW.FOG.getLanternVisionRadius(p.oil), st.sliding.leverState);
  }
}

function tryUnlockGate(st, x, y) {
  const { maze: m, player: p } = st, { TILE, KEY_COLORS: KC } = window.SW.CONFIG, idx = y * m.width + x;
  if (m.tiles[idx] !== TILE.GATE) return true;
  const c = m.gateColorMap[idx], mc = KC[c] || KC[0];
  if (((p.keyMask >> c) & 1) === 0) { window.SW.STATE.showToast(st, `Locked — find the ${mc.name} Salt-Key`, mc.glow); return false; }
  m.tiles[idx] = TILE.FLOOR; m.gates.forEach((g) => { if (g.idx === idx) g.opened = true; });
  window.SW.STATE.spawnParticles(st, x + 0.5, y + 0.5, mc.fill, 24, 3.2);
  window.SW.STATE.showToast(st, `${mc.name} Salt-Gate unlocked!`, mc.glow); window.SW.AUDIO.playGateUnlock(); return true;
}

function tryUsePickaxe(st, tx, ty) {
  if (st.mode !== 'playing' || st.paused) return false;
  const { maze: m, player: p } = st, { TILE, CARDINAL_DIRS: D } = window.SW.CONFIG;
  if (p.pickaxeCharges <= 0) { window.SW.STATE.showToast(st, 'No Pickaxe charges left', '#ff9f6b'); window.SW.AUDIO.playWallBump(); return false; }
  let hx = -1, hy = -1;
  if (typeof tx === 'number' && typeof ty === 'number') {
    if (Math.abs(tx - p.x) + Math.abs(ty - p.y) === 1 && m.tiles[ty * m.width + tx] === TILE.CRACKED) { hx = tx; hy = ty; }
  } else {
    for (const d of [{ dx: p.facingX, dy: p.facingY }, ...D]) {
      const nx = p.x + d.dx, ny = p.y + d.dy;
      if (nx > 0 && ny > 0 && nx < m.width - 1 && ny < m.height - 1 && m.tiles[ny * m.width + nx] === TILE.CRACKED) { hx = nx; hy = ny; break; }
    }
  }
  if (hx < 0) {
    if (m.leverByIdx[p.y * m.width + p.x]) { window.SW.SLIDING.toggleSaltLever(st, p.x, p.y); return true; }
    window.SW.STATE.showToast(st, 'Stand beside a Cracked Seam to shatter it', '#ffd180'); return false;
  }
  const idx = hy * m.width + hx;
  m.tiles[idx] = TILE.FLOOR; m.crackedWalls.forEach((w) => { if (w.idx === idx) w.broken = true; });
  p.pickaxeCharges--; st.stats.toolsUsed++; st.camera.shake = Math.max(st.camera.shake, 7);
  window.SW.SOLVER.tagDeadEndPockets(m);
  window.SW.FOG.revealAroundCell(m, st.fog, p.x, p.y, window.SW.FOG.getLanternVisionRadius(p.oil), st.sliding.leverState);
  window.SW.STATE.spawnParticles(st, hx + 0.5, hy + 0.5, '#ff9f43', 26, 3.8);
  window.SW.STATE.spawnParticles(st, hx + 0.5, hy + 0.5, '#8af4ff', 14, 3);
  window.SW.STATE.showToast(st, `Cracked Seam shattered! (${p.pickaxeCharges} left)`, '#ffb65c');
  window.SW.AUDIO.playPickaxeBreak(); return true;
}

function useCompassShard(st) {
  if (st.mode !== 'playing' || st.paused) return false;
  const { player: p, stats } = st, G = window.SW.CONFIG.GAMEPLAY;
  if (p.compassCharges <= 0) { window.SW.STATE.showToast(st, 'No Compass Shards left', '#ff9f6b'); window.SW.AUDIO.playWallBump(); return false; }
  p.compassCharges--; p.compassTimer = G.compassDurationSec;
  stats.depthTimeSec += G.compassPenaltySec; stats.runTimeSec += G.compassPenaltySec; stats.toolsUsed++;
  window.SW.STATE.spawnParticles(st, p.x + 0.5, p.y + 0.5, '#ffe074', 18, 2.6);
  window.SW.STATE.showToast(st, `Compass Shard active (+${G.compassPenaltySec}s penalty)`, '#ffd15c'); window.SW.AUDIO.playCompassChime(); return true;
}

function toggleChalkMark(st, tx, ty) {
  if (st.mode !== 'playing' || st.paused) return false;
  const { maze: m, player: p, fog } = st, { TILE } = window.SW.CONFIG;
  const x = typeof tx === 'number' ? tx : p.x, y = typeof ty === 'number' ? ty : p.y;
  if (x <= 0 || y <= 0 || x >= m.width - 1 || y >= m.height - 1) return false;
  const idx = y * m.width + x;
  if (!fog.explored[idx] || m.tiles[idx] === TILE.WALL || m.tiles[idx] === TILE.CRACKED) return false;
  if (st.chalks[idx]) { delete st.chalks[idx]; window.SW.STATE.showToast(st, 'Chalk mark wiped', '#d9d3b8'); }
  else { st.chalks[idx] = { x, y, idx }; st.stats.toolsUsed++; window.SW.STATE.spawnParticles(st, x + 0.5, y + 0.5, '#f5f0c4', 8, 1.4); window.SW.STATE.showToast(st, 'Chalk mark etched on floor & map', '#f5f0c4'); }
  window.SW.AUDIO.playChalkScratch(); return true;
}

function usePathHint(st) {
  if (st.mode !== 'playing' || st.paused) return false;
  const { maze: m, player: p, sliding: sl, stats } = st, G = window.SW.CONFIG.GAMEPLAY;
  const sol = window.SW.SOLVER.solveMazeStateSpace(m, { x: p.x, y: p.y, keyMask: p.keyMask, leverState: sl.leverState });
  if (!sol.solvable || sol.path.length < 2) { window.SW.STATE.showToast(st, 'Right beside the Sunstone Shaft!', '#ffd15c'); return false; }
  st.hintPath = sol.path.slice(1, 1 + G.hintSteps).map((q) => ({ x: q.x, y: q.y }));
  st.hintTimer = G.hintDurationSec; stats.depthTimeSec += G.hintPenaltySec; stats.runTimeSec += G.hintPenaltySec; stats.toolsUsed++;
  window.SW.STATE.showToast(st, `Lantern Hint shown (+${G.hintPenaltySec}s penalty)`, '#7ef3ff'); window.SW.AUDIO.playCompassChime(); return true;
}

window.SW.TOOLS = { collectCellPickups, tryUnlockGate, tryUsePickaxe, useCompassShard, toggleChalkMark, usePathHint };
