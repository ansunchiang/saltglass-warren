/* State-space BFS solver over (cell, keyMask, leverState), zero-trap verifier, dead-end tagging, and par targets */
window.SW = window.SW || {};

function computePlainDistances(maze, sx, sy, allowCracked) {
  const { width: w, height: h, tiles } = maze, { TILE, CARDINAL_DIRS } = window.SW.CONFIG;
  const dist = new Int32Array(w * h).fill(-1), q = new Int32Array(w * h);
  let hd = 0, tl = 0, s = sy * w + sx;
  dist[s] = 0; q[tl++] = s;
  while (hd < tl) {
    const idx = q[hd++], cx = idx % w, cy = (idx - cx) / w, nd = dist[idx] + 1;
    for (let i = 0; i < 4; i++) {
      const nx = cx + CARDINAL_DIRS[i].dx, ny = cy + CARDINAL_DIRS[i].dy;
      if (nx <= 0 || ny <= 0 || nx >= w - 1 || ny >= h - 1) continue;
      const ni = ny * w + nx;
      if (dist[ni] !== -1 || tiles[ni] === TILE.WALL || (tiles[ni] === TILE.CRACKED && !allowCracked)) continue;
      dist[ni] = nd; q[tl++] = ni;
    }
  }
  return dist;
}

function canStepIntoCell(maze, toIdx, dx, dy, km, lv, opts) {
  const { TILE } = window.SW.CONFIG, t = maze.tiles[toIdx];
  if (t === TILE.WALL || (t === TILE.CRACKED && !(opts && opts.allowCracked))) return false;
  if (t === TILE.GATE) { const c = maze.gateColorMap[toIdx]; if (c >= 0 && ((km >> c) & 1) === 0) return false; }
  if ((t === TILE.BULKHEAD_A && lv === 0) || (t === TILE.BULKHEAD_B && lv === 1)) return false;
  const ch = maze.chuteByIdx[toIdx];
  return !(ch && (dx !== ch.dx || dy !== ch.dy));
}

function stepStateTransition(maze, cx, cy, dir, km, lv, opts) {
  const { width: w, height: h } = maze, nx = cx + dir.dx, ny = cy + dir.dy;
  if (nx <= 0 || ny <= 0 || nx >= w - 1 || ny >= h - 1) return null;
  const ni = ny * w + nx;
  if (!canStepIntoCell(maze, ni, dir.dx, dir.dy, km, lv, opts)) return null;
  let land = ni;
  const ch = maze.chuteByIdx[ni];
  if (ch) {
    const ax = nx + ch.dx, ay = ny + ch.dy;
    if (ax <= 0 || ay <= 0 || ax >= w - 1 || ay >= h - 1) return null;
    const ai = ay * w + ax;
    if (!canStepIntoCell(maze, ai, ch.dx, ch.dy, km, lv, opts)) return null;
    land = ai;
  }
  const rn = maze.runeByIdx[land];
  if (rn && !(opts && opts.ignoreRunes)) land = rn.targetY * w + rn.targetX;
  const ko = maze.keyByIdx[land];
  return { landIdx: land, nextKm: ko ? (km | (1 << ko.color)) : km, nextLv: maze.leverByIdx[land] ? (lv ^ 1) : lv };
}

function solveMazeStateSpace(maze, startOvr, opts) {
  const { width: w, height: h } = maze, dirs = window.SW.CONFIG.CARDINAL_DIRS;
  const cells = w * h, maxK = 1 << Math.max(0, maze.keyCount || 0), maxL = maze.levers.length ? 2 : 1;
  const total = cells * maxK * maxL, sk = cells, sl = cells * maxK;
  const enc = (i, k, l) => i + k * sk + l * sl;
  const sx = startOvr ? startOvr.x : maze.start.x, sy = startOvr ? startOvr.y : maze.start.y;
  const ik = startOvr && typeof startOvr.keyMask === 'number' ? startOvr.keyMask : 0;
  const il = startOvr && typeof startOvr.leverState === 'number' ? startOvr.leverState : 0;
  const exitIdx = maze.exit.y * w + maze.exit.x;

  const vis = new Uint8Array(total), par = new Int32Array(total).fill(-1), dist = new Int32Array(total).fill(-1), q = new Int32Array(total);
  const s0 = enc(sy * w + sx, ik, il);
  vis[s0] = 1; dist[s0] = 0; q[0] = s0;
  let hd = 0, tl = 1, goal = -1;
  const reachableStates = [];

  while (hd < tl) {
    const st = q[hd++]; reachableStates.push(st);
    const lv = Math.floor(st / sl), rem = st - lv * sl, km = Math.floor(rem / sk), idx = rem - km * sk;
    if (idx === exitIdx && goal === -1) { goal = st; if (!(opts && opts.exploreAll)) break; }
    const cx = idx % w, cy = (idx - cx) / w;
    for (let i = 0; i < 4; i++) {
      const tr = stepStateTransition(maze, cx, cy, dirs[i], km, lv, opts);
      if (!tr) continue;
      const ns = enc(tr.landIdx, tr.nextKm, tr.nextLv);
      if (vis[ns]) continue;
      vis[ns] = 1; par[ns] = st; dist[ns] = dist[st] + 1; q[tl++] = ns;
    }
  }
  if (goal === -1) return { solvable: false, steps: -1, path: [], reachableStates };
  const path = [];
  for (let cur = goal; cur !== -1; cur = par[cur]) {
    const lv = Math.floor(cur / sl), rem = cur - lv * sl, km = Math.floor(rem / sk), idx = rem - km * sk;
    path.push({ x: idx % w, y: Math.floor(idx / w), idx, keyMask: km, leverState: lv });
  }
  path.reverse();
  return { solvable: true, steps: dist[goal], path, reachableStates };
}

function verifyZeroTrapStates(maze) {
  const { width: w, height: h } = maze, dirs = window.SW.CONFIG.CARDINAL_DIRS;
  const cells = w * h, maxK = 1 << Math.max(0, maze.keyCount || 0), maxL = maze.levers.length ? 2 : 1;
  const total = cells * maxK * maxL, sk = cells, sl = cells * maxK, exitIdx = maze.exit.y * w + maze.exit.x;
  const enc = (i, k, l) => i + k * sk + l * sl, s0 = enc(maze.start.y * w + maze.start.x, 0, 0);
  const vis = new Uint8Array(total), q = new Int32Array(total), rev = new Array(total), dist = new Int32Array(total).fill(-1);
  vis[s0] = 1; dist[s0] = 0; q[0] = s0;
  let hd = 0, tl = 1, shortest = -1;
  const goals = [];

  while (hd < tl) {
    const st = q[hd++], lv = Math.floor(st / sl), rem = st - lv * sl, km = Math.floor(rem / sk), idx = rem - km * sk;
    if (idx === exitIdx) { goals.push(st); if (shortest === -1) shortest = dist[st]; continue; }
    const cx = idx % w, cy = (idx - cx) / w;
    for (let i = 0; i < 4; i++) {
      const tr = stepStateTransition(maze, cx, cy, dirs[i], km, lv, null);
      if (!tr) continue;
      const ns = enc(tr.landIdx, tr.nextKm, tr.nextLv);
      if (!rev[ns]) rev[ns] = [st]; else rev[ns].push(st);
      if (!vis[ns]) { vis[ns] = 1; dist[ns] = dist[st] + 1; q[tl++] = ns; }
    }
  }
  if (!goals.length) return { ok: false, reason: 'unsolvable' };
  const esc = new Uint8Array(total), rq = new Int32Array(tl);
  let rh = 0, rt = 0;
  for (const g of goals) { esc[g] = 1; rq[rt++] = g; }
  while (rh < rt) {
    const preds = rev[rq[rh++]];
    if (preds) for (const p of preds) if (!esc[p]) { esc[p] = 1; rq[rt++] = p; }
  }
  return rt < tl ? { ok: false, reason: `${tl - rt} traps` } : { ok: true, optimalSteps: shortest };
}

function tagDeadEndPockets(maze) {
  const { width: w, height: h, tiles } = maze, { TILE, CARDINAL_DIRS: dirs } = window.SW.CONFIG, n = w * h;
  const deg = new Uint8Array(n), pr = new Uint8Array(n), dep = new Uint8Array(n), keep = new Uint8Array(n);
  const save = (x, y) => { if (x >= 0 && y >= 0 && x < w && y < h) keep[y * w + x] = 1; };
  save(maze.start.x, maze.start.y); save(maze.exit.x, maze.exit.y);
  maze.keys.forEach((o) => save(o.x, o.y)); maze.levers.forEach((o) => save(o.x, o.y)); maze.runes.forEach((o) => save(o.x, o.y));

  const open = (t) => t !== TILE.WALL && t !== TILE.CRACKED, q = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x; if (!open(tiles[i])) continue;
    let d = 0; for (let k = 0; k < 4; k++) if (open(tiles[(y + dirs[k].dy) * w + (x + dirs[k].dx)])) d++;
    deg[i] = d; if (d <= 1 && !keep[i]) { q.push(i); dep[i] = 1; }
  }
  for (let hd = 0; hd < q.length; hd++) {
    const i = q[hd]; if (pr[i]) continue; pr[i] = 1;
    const cx = i % w, cy = (i - cx) / w;
    for (let k = 0; k < 4; k++) {
      const ni = (cy + dirs[k].dy) * w + (cx + dirs[k].dx);
      if (pr[ni] || !open(tiles[ni]) || keep[ni]) continue;
      if (deg[ni] > 0) deg[ni]--;
      if (deg[ni] <= 1) { dep[ni] = Math.min(255, dep[i] + 1); q.push(ni); }
    }
  }
  maze.deadEndDepth = dep;
  return dep;
}

function computeParTargets(def, optSteps) {
  const parSteps = Math.max(12, Math.round(optSteps * 1.24 + 4));
  return { parSteps, parTimeSec: Math.max(8, Math.round(parSteps / def.parSpeed + 5)) };
}

window.SW.SOLVER = { computePlainDistances, canStepIntoCell, solveMazeStateSpace, verifyZeroTrapStates, tagDeadEndPockets, computeParTargets };
