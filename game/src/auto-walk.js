/* Shortest-path BFS over explored passable cells for mouse hover preview and click-to-walk */
window.SW = window.SW || {};

function findExploredWalkPath(st, tx, ty) {
  const { maze: m, fog, player: p, sliding: sl } = st, { width: w, height: h, tiles } = m, { TILE, CARDINAL_DIRS: D } = window.SW.CONFIG;
  if (tx <= 0 || ty <= 0 || tx >= w - 1 || ty >= h - 1) return null;
  const tIdx = ty * w + tx, sIdx = p.y * w + p.x;
  if (tIdx === sIdx) return [];
  if (!fog.explored[tIdx]) return null;

  const pass = (idx, dx, dy) => {
    const t = tiles[idx];
    if (t === TILE.WALL || t === TILE.CRACKED) return false;
    if (t === TILE.GATE) { const c = m.gateColorMap[idx]; if (c >= 0 && ((p.keyMask >> c) & 1) === 0) return false; }
    if (window.SW.SLIDING.isBulkheadClosed(t, sl.leverState)) return false;
    const ch = m.chuteByIdx[idx]; return !(ch && (dx !== ch.dx || dy !== ch.dy));
  };
  if (!pass(tIdx, 0, 0) && !m.chuteByIdx[tIdx]) return null;

  const n = w * h, vis = new Uint8Array(n), par = new Int32Array(n).fill(-1), q = new Int32Array(n);
  let hd = 0, tl = 0; vis[sIdx] = 1; q[tl++] = sIdx;
  while (hd < tl) {
    const idx = q[hd++]; if (idx === tIdx) break;
    const cx = idx % w, cy = (idx - cx) / w;
    for (let d = 0; d < 4; d++) {
      const nx = cx + D[d].dx, ny = cy + D[d].dy;
      if (nx <= 0 || ny <= 0 || nx >= w - 1 || ny >= h - 1) continue;
      const ni = ny * w + nx;
      if (vis[ni] || !fog.explored[ni] || !pass(ni, D[d].dx, D[d].dy)) continue;
      vis[ni] = 1; par[ni] = idx; q[tl++] = ni;
    }
  }
  if (!vis[tIdx]) return null;
  const steps = [];
  for (let cur = tIdx; cur !== sIdx && cur !== -1; cur = par[cur]) steps.push({ x: cur % w, y: Math.floor(cur / w) });
  return steps.reverse();
}

function startAutoWalkTo(st, tx, ty) {
  if (st.mode !== 'playing' || st.paused) return false;
  const { maze: m, fog, player: p } = st, { TILE, KEY_COLORS: KC } = window.SW.CONFIG;
  if (tx < 0 || ty < 0 || tx >= m.width || ty >= m.height) return false;
  const idx = ty * m.width + tx;
  if (m.tiles[idx] === TILE.CRACKED && Math.abs(tx - p.x) + Math.abs(ty - p.y) === 1) return window.SW.TOOLS.tryUsePickaxe(st, tx, ty);
  if (!fog.explored[idx]) { st.camera.shake = Math.max(st.camera.shake, 4); window.SW.STATE.showToast(st, 'Unexplored corridor — light it first', '#9db4c4'); window.SW.AUDIO.playWallBump(); return false; }
  const path = findExploredWalkPath(st, tx, ty);
  if (!path || !path.length) {
    if (tx !== p.x || ty !== p.y) {
      st.camera.shake = Math.max(st.camera.shake, 4); const t = m.tiles[idx];
      if (t === TILE.GATE) { const mc = KC[m.gateColorMap[idx]] || KC[0]; window.SW.STATE.showToast(st, `Blocked by ${mc.name} Salt-Gate`, mc.glow); }
      else if (t === TILE.BULKHEAD_A || t === TILE.BULKHEAD_B) window.SW.STATE.showToast(st, 'Blocked by closed Basalt Bulkhead', '#f2be4e');
      else window.SW.STATE.showToast(st, 'Cannot walk to that tile', '#9db4c4');
      window.SW.AUDIO.playWallBump();
    }
    return false;
  }
  p.autoPath = path; p.bufferedDir = null; return true;
}

function cancelAutoWalk(st) { if (st && st.player) st.player.autoPath = []; }

window.SW.AUTOWALK = { findExploredWalkPath, startAutoWalkTo, cancelAutoWalk };
