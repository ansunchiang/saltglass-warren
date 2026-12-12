/* Shortest-path BFS over explored passable cells for mouse hover preview and click-to-walk */
window.SW = window.SW || {};

function findExploredWalkPath(state, targetX, targetY) {
  const { maze, fog, player, sliding } = state;
  const { width, height, tiles } = maze;
  const { TILE, CARDINAL_DIRS } = window.SW.CONFIG;

  if (targetX <= 0 || targetY <= 0 || targetX >= width - 1 || targetY >= height - 1) return null;
  const tIdx = targetY * width + targetX, sIdx = player.y * width + player.x;
  if (tIdx === sIdx) return [];
  if (!fog.explored[tIdx]) return null;

  const isPassable = (idx, dx, dy) => {
    const t = tiles[idx];
    if (t === TILE.WALL || t === TILE.CRACKED) return false;
    if (t === TILE.GATE) { const c = maze.gateColorMap[idx]; if (c >= 0 && ((player.keyMask >> c) & 1) === 0) return false; }
    if (window.SW.SLIDING.isBulkheadClosed(t, sliding.leverState)) return false;
    const ch = maze.chuteByIdx[idx];
    if (ch && (dx !== ch.dx || dy !== ch.dy)) return false;
    return true;
  };
  if (!isPassable(tIdx, 0, 0) && !maze.chuteByIdx[tIdx]) return null;

  const total = width * height;
  const visited = new Uint8Array(total), parent = new Int32Array(total).fill(-1), queue = new Int32Array(total);
  let head = 0, tail = 0;
  visited[sIdx] = 1; queue[tail++] = sIdx;

  while (head < tail) {
    const idx = queue[head++];
    if (idx === tIdx) break;
    const cx = idx % width, cy = (idx - cx) / width;
    for (let d = 0; d < 4; d++) {
      const dir = CARDINAL_DIRS[d], nx = cx + dir.dx, ny = cy + dir.dy;
      if (nx <= 0 || ny <= 0 || nx >= width - 1 || ny >= height - 1) continue;
      const nIdx = ny * width + nx;
      if (visited[nIdx] || !fog.explored[nIdx] || !isPassable(nIdx, dir.dx, dir.dy)) continue;
      visited[nIdx] = 1; parent[nIdx] = idx; queue[tail++] = nIdx;
    }
  }
  if (!visited[tIdx]) return null;

  const steps = [];
  for (let cur = tIdx; cur !== sIdx && cur !== -1; cur = parent[cur]) steps.push({ x: cur % width, y: Math.floor(cur / width) });
  steps.reverse();
  return steps;
}

function startAutoWalkTo(state, targetX, targetY) {
  if (state.mode !== 'playing' || state.paused) return false;
  const { maze, fog, player } = state;
  const { TILE, KEY_COLORS } = window.SW.CONFIG;
  if (targetX < 0 || targetY < 0 || targetX >= maze.width || targetY >= maze.height) return false;
  const idx = targetY * maze.width + targetX;

  if (maze.tiles[idx] === TILE.CRACKED && Math.abs(targetX - player.x) + Math.abs(targetY - player.y) === 1) {
    return window.SW.TOOLS.tryUsePickaxe(state, targetX, targetY);
  }
  if (!fog.explored[idx]) {
    state.camera.shake = Math.max(state.camera.shake, 4);
    window.SW.STATE.showToast(state, 'Unexplored corridor — light it first', '#9db4c4');
    window.SW.AUDIO.playWallBump();
    return false;
  }
  const path = findExploredWalkPath(state, targetX, targetY);
  if (!path || path.length === 0) {
    if (targetX !== player.x || targetY !== player.y) {
      state.camera.shake = Math.max(state.camera.shake, 4);
      const t = maze.tiles[idx];
      if (t === TILE.GATE) {
        const meta = KEY_COLORS[maze.gateColorMap[idx]] || KEY_COLORS[0];
        window.SW.STATE.showToast(state, `Blocked by ${meta.name} Salt-Gate`, meta.glow);
      } else if (t === TILE.BULKHEAD_A || t === TILE.BULKHEAD_B) {
        window.SW.STATE.showToast(state, 'Blocked by closed Basalt Bulkhead', '#f2be4e');
      } else {
        window.SW.STATE.showToast(state, 'Cannot walk to that tile', '#9db4c4');
      }
      window.SW.AUDIO.playWallBump();
    }
    return false;
  }
  player.autoPath = path; player.bufferedDir = null;
  return true;
}

function cancelAutoWalk(state) { if (state && state.player) state.player.autoPath = []; }

window.SW.AUTOWALK = { findExploredWalkPath, startAutoWalkTo, cancelAutoWalk };
