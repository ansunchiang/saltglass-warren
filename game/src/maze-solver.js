/* State-space BFS solver over (cell, keyMask, leverState), zero-trap verifier, dead-end tagging, and par targets */
window.SW = window.SW || {};

function computePlainDistances(maze, startX, startY, allowCracked) {
  const { width, height, tiles } = maze;
  const { TILE, CARDINAL_DIRS } = window.SW.CONFIG;
  const dist = new Int32Array(width * height).fill(-1);
  const queue = new Int32Array(width * height);
  let head = 0, tail = 0;
  const sIdx = startY * width + startX;
  dist[sIdx] = 0;
  queue[tail++] = sIdx;

  while (head < tail) {
    const idx = queue[head++];
    const cx = idx % width, cy = (idx - cx) / width;
    const nd = dist[idx] + 1;
    for (let i = 0; i < 4; i++) {
      const nx = cx + CARDINAL_DIRS[i].dx, ny = cy + CARDINAL_DIRS[i].dy;
      if (nx <= 0 || ny <= 0 || nx >= width - 1 || ny >= height - 1) continue;
      const nIdx = ny * width + nx;
      if (dist[nIdx] !== -1) continue;
      const t = tiles[nIdx];
      if (t === TILE.WALL || (t === TILE.CRACKED && !allowCracked)) continue;
      dist[nIdx] = nd;
      queue[tail++] = nIdx;
    }
  }
  return dist;
}

function canStepIntoCell(maze, toIdx, dx, dy, keyMask, leverState, opts) {
  const { TILE } = window.SW.CONFIG;
  const t = maze.tiles[toIdx];
  if (t === TILE.WALL || (t === TILE.CRACKED && !(opts && opts.allowCracked))) return false;
  if (t === TILE.GATE) {
    const c = maze.gateColorMap[toIdx];
    if (c >= 0 && ((keyMask >> c) & 1) === 0) return false;
  }
  if ((t === TILE.BULKHEAD_A && leverState === 0) || (t === TILE.BULKHEAD_B && leverState === 1)) return false;
  const chute = maze.chuteByIdx[toIdx];
  if (chute && (dx !== chute.dx || dy !== chute.dy)) return false;
  return true;
}

function stepStateTransition(maze, cx, cy, dir, km, lv, opts) {
  const { width, height } = maze;
  const nx = cx + dir.dx, ny = cy + dir.dy;
  if (nx <= 0 || ny <= 0 || nx >= width - 1 || ny >= height - 1) return null;
  const nIdx = ny * width + nx;
  if (!canStepIntoCell(maze, nIdx, dir.dx, dir.dy, km, lv, opts)) return null;

  let landIdx = nIdx;
  const chute = maze.chuteByIdx[nIdx];
  if (chute) {
    const ax = nx + chute.dx, ay = ny + chute.dy;
    if (ax <= 0 || ay <= 0 || ax >= width - 1 || ay >= height - 1) return null;
    const aIdx = ay * width + ax;
    if (!canStepIntoCell(maze, aIdx, chute.dx, chute.dy, km, lv, opts)) return null;
    landIdx = aIdx;
  }

  const rune = maze.runeByIdx[landIdx];
  if (rune && !(opts && opts.ignoreRunes)) landIdx = rune.targetY * width + rune.targetX;

  let nextKm = km;
  const keyObj = maze.keyByIdx[landIdx];
  if (keyObj) nextKm = km | (1 << keyObj.color);
  const nextLv = maze.leverByIdx[landIdx] ? (lv ^ 1) : lv;
  return { landIdx, nextKm, nextLv };
}

function solveMazeStateSpace(maze, startOverride, opts) {
  const { width, height } = maze;
  const { CARDINAL_DIRS } = window.SW.CONFIG;
  const totalCells = width * height;
  const maxK = 1 << Math.max(0, maze.keyCount || 0);
  const maxL = maze.levers && maze.levers.length > 0 ? 2 : 1;
  const totalStates = totalCells * maxK * maxL;
  const strideK = totalCells, strideL = totalCells * maxK;
  const encode = (i, km, lv) => i + km * strideK + lv * strideL;

  const sx = startOverride ? startOverride.x : maze.start.x;
  const sy = startOverride ? startOverride.y : maze.start.y;
  const initKm = startOverride && typeof startOverride.keyMask === 'number' ? startOverride.keyMask : 0;
  const initLv = startOverride && typeof startOverride.leverState === 'number' ? startOverride.leverState : 0;
  const exitIdx = maze.exit.y * width + maze.exit.x;

  const visited = new Uint8Array(totalStates);
  const parent = new Int32Array(totalStates).fill(-1);
  const dist = new Int32Array(totalStates).fill(-1);
  const queue = new Int32Array(totalStates);
  const startState = encode(sy * width + sx, initKm, initLv);
  visited[startState] = 1;
  dist[startState] = 0;
  let head = 0, tail = 0, goalState = -1;
  queue[tail++] = startState;
  const reachableStates = [];

  while (head < tail) {
    const st = queue[head++];
    reachableStates.push(st);
    const lv = Math.floor(st / strideL);
    const rem = st - lv * strideL;
    const km = Math.floor(rem / strideK);
    const idx = rem - km * strideK;
    if (idx === exitIdx && goalState === -1) {
      goalState = st;
      if (!(opts && opts.exploreAll)) break;
    }
    const cx = idx % width, cy = (idx - cx) / width;
    for (let i = 0; i < 4; i++) {
      const tr = stepStateTransition(maze, cx, cy, CARDINAL_DIRS[i], km, lv, opts);
      if (!tr) continue;
      const ns = encode(tr.landIdx, tr.nextKm, tr.nextLv);
      if (visited[ns]) continue;
      visited[ns] = 1;
      parent[ns] = st;
      dist[ns] = dist[st] + 1;
      queue[tail++] = ns;
    }
  }

  if (goalState === -1) return { solvable: false, steps: -1, path: [], reachableStates };
  const path = [];
  for (let cur = goalState; cur !== -1; cur = parent[cur]) {
    const lv = Math.floor(cur / strideL);
    const rem = cur - lv * strideL;
    const km = Math.floor(rem / strideK);
    const idx = rem - km * strideK;
    path.push({ x: idx % width, y: Math.floor(idx / width), idx, keyMask: km, leverState: lv });
  }
  path.reverse();
  return { solvable: true, steps: dist[goalState], path, reachableStates };
}

function verifyZeroTrapStates(maze) {
  const { width, height } = maze;
  const { CARDINAL_DIRS } = window.SW.CONFIG;
  const totalCells = width * height;
  const maxK = 1 << Math.max(0, maze.keyCount || 0);
  const maxL = maze.levers && maze.levers.length > 0 ? 2 : 1;
  const totalStates = totalCells * maxK * maxL;
  const strideK = totalCells, strideL = totalCells * maxK;
  const exitIdx = maze.exit.y * width + maze.exit.x;
  const encode = (i, km, lv) => i + km * strideK + lv * strideL;

  const startState = encode(maze.start.y * width + maze.start.x, 0, 0);
  const visited = new Uint8Array(totalStates);
  const queue = new Int32Array(totalStates);
  const revEdges = new Array(totalStates);
  const dist = new Int32Array(totalStates).fill(-1);
  visited[startState] = 1;
  dist[startState] = 0;
  let head = 0, tail = 0, shortest = -1;
  queue[tail++] = startState;
  const goals = [];

  while (head < tail) {
    const st = queue[head++];
    const lv = Math.floor(st / strideL);
    const rem = st - lv * strideL;
    const km = Math.floor(rem / strideK);
    const idx = rem - km * strideK;
    if (idx === exitIdx) {
      goals.push(st);
      if (shortest === -1) shortest = dist[st];
      continue;
    }
    const cx = idx % width, cy = (idx - cx) / width;
    for (let i = 0; i < 4; i++) {
      const tr = stepStateTransition(maze, cx, cy, CARDINAL_DIRS[i], km, lv, null);
      if (!tr) continue;
      const ns = encode(tr.landIdx, tr.nextKm, tr.nextLv);
      if (!revEdges[ns]) revEdges[ns] = [st];
      else revEdges[ns].push(st);
      if (!visited[ns]) {
        visited[ns] = 1;
        dist[ns] = dist[st] + 1;
        queue[tail++] = ns;
      }
    }
  }

  if (goals.length === 0) return { ok: false, reason: 'unsolvable from start' };
  const canEscape = new Uint8Array(totalStates);
  const revQ = new Int32Array(tail);
  let rHead = 0, rTail = 0;
  for (let i = 0; i < goals.length; i++) {
    canEscape[goals[i]] = 1;
    revQ[rTail++] = goals[i];
  }
  while (rHead < rTail) {
    const preds = revEdges[revQ[rHead++]];
    if (!preds) continue;
    for (let i = 0; i < preds.length; i++) {
      if (!canEscape[preds[i]]) {
        canEscape[preds[i]] = 1;
        revQ[rTail++] = preds[i];
      }
    }
  }
  return rTail < tail ? { ok: false, reason: `${tail - rTail} trap states` } : { ok: true, optimalSteps: shortest };
}

function tagDeadEndPockets(maze) {
  const { width, height, tiles } = maze;
  const { TILE, CARDINAL_DIRS } = window.SW.CONFIG;
  const total = width * height;
  const degree = new Uint8Array(total);
  const pruned = new Uint8Array(total);
  const depth = new Uint8Array(total);
  const keep = new Uint8Array(total);
  const protect = (x, y) => { if (x >= 0 && y >= 0 && x < width && y < height) keep[y * width + x] = 1; };

  protect(maze.start.x, maze.start.y);
  protect(maze.exit.x, maze.exit.y);
  maze.keys.forEach((o) => protect(o.x, o.y));
  maze.levers.forEach((o) => protect(o.x, o.y));
  maze.runes.forEach((o) => protect(o.x, o.y));

  const open = (t) => t !== TILE.WALL && t !== TILE.CRACKED;
  const queue = [];
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x;
      if (!open(tiles[idx])) continue;
      let deg = 0;
      for (let d = 0; d < 4; d++) if (open(tiles[(y + CARDINAL_DIRS[d].dy) * width + (x + CARDINAL_DIRS[d].dx)])) deg++;
      degree[idx] = deg;
      if (deg <= 1 && !keep[idx]) {
        queue.push(idx);
        depth[idx] = 1;
      }
    }
  }
  for (let head = 0; head < queue.length; head++) {
    const idx = queue[head];
    if (pruned[idx]) continue;
    pruned[idx] = 1;
    const cx = idx % width, cy = (idx - cx) / width;
    for (let d = 0; d < 4; d++) {
      const nIdx = (cy + CARDINAL_DIRS[d].dy) * width + (cx + CARDINAL_DIRS[d].dx);
      if (pruned[nIdx] || !open(tiles[nIdx]) || keep[nIdx]) continue;
      if (degree[nIdx] > 0) degree[nIdx]--;
      if (degree[nIdx] <= 1) {
        depth[nIdx] = Math.min(255, depth[idx] + 1);
        queue.push(nIdx);
      }
    }
  }
  maze.deadEndDepth = depth;
  return depth;
}

function computeParTargets(depthDef, optimalSteps) {
  const parSteps = Math.max(12, Math.round(optimalSteps * 1.24 + 4));
  const parTimeSec = Math.max(8, Math.round(parSteps / depthDef.parSpeed + 5));
  return { parSteps, parTimeSec };
}

window.SW.SOLVER = { computePlainDistances, canStepIntoCell, solveMazeStateSpace, verifyZeroTrapStates, tagDeadEndPockets, computeParTargets };
