/* Seeded recursive-backtracker + controlled braid maze generator with provable solvability */
window.SW = window.SW || {};

function createEmptyMazeShell(width, height, def, seed) {
  const n = width * height;
  return {
    width, height, depth: def.depth, name: def.name, subtitle: def.subtitle, tileSize: def.tileSize, seed,
    tiles: new Uint8Array(n), gateColorMap: new Int8Array(n).fill(-1),
    start: { x: 1, y: height - 2 }, exit: { x: width - 2, y: 1 },
    keys: [], keyByIdx: Object.create(null), keyCount: 0, gates: [], crackedWalls: [],
    flasks: [], flaskByIdx: Object.create(null), runes: [], runeByIdx: Object.create(null),
    chutes: [], chuteByIdx: Object.create(null), levers: [], leverByIdx: Object.create(null),
    bulkheads: [], deadEndDepth: new Uint8Array(n), optimalSteps: 0, optimalPath: [], parSteps: 0, parTimeSec: 0,
  };
}

function isNarrowCorridor(tiles, w, x, y) {
  const W = window.SW.CONFIG.TILE.WALL;
  const n = tiles[(y - 1) * w + x] === W, s = tiles[(y + 1) * w + x] === W;
  const e = tiles[y * w + (x + 1)] === W, ww = tiles[y * w + (x - 1)] === W;
  return (n && s && !e && !ww) || (e && ww && !n && !s);
}

function carveRecursiveBacktracker(maze, rng) {
  const { width: w, height: h, tiles } = maze, F = window.SW.CONFIG.TILE.FLOOR;
  const vis = new Uint8Array(w * h), stack = [[1, h - 2]];
  vis[(h - 2) * w + 1] = 1; tiles[(h - 2) * w + 1] = F;
  const jumps = [[0, -2], [2, 0], [0, 2], [-2, 0]];
  while (stack.length > 0) {
    const [cx, cy] = stack[stack.length - 1], cands = [];
    for (let i = 0; i < 4; i++) {
      const nx = cx + jumps[i][0], ny = cy + jumps[i][1];
      if (nx > 0 && ny > 0 && nx < w - 1 && ny < h - 1 && !vis[ny * w + nx]) cands.push([nx, ny, cx + jumps[i][0] / 2, cy + jumps[i][1] / 2]);
    }
    if (!cands.length) { stack.pop(); continue; }
    const [nx, ny, mx, my] = rng.pick(cands);
    vis[ny * w + nx] = 1; tiles[my * w + mx] = F; tiles[ny * w + nx] = F; stack.push([nx, ny]);
  }
}

function applyControlledBraiding(maze, rng, prob) {
  const { width: w, height: h, tiles } = maze, { TILE, CARDINAL_DIRS } = window.SW.CONFIG;
  for (let y = 1; y < h - 1; y += 2) {
    for (let x = 1; x < w - 1; x += 2) {
      let open = 0; const walls = [];
      for (let d = 0; d < 4; d++) {
        const wx = x + CARDINAL_DIRS[d].dx, wy = y + CARDINAL_DIRS[d].dy;
        const nx = x + CARDINAL_DIRS[d].dx * 2, ny = y + CARDINAL_DIRS[d].dy * 2;
        if (nx <= 0 || ny <= 0 || nx >= w - 1 || ny >= h - 1) continue;
        if (tiles[wy * w + wx] === TILE.FLOOR) open++;
        else if (tiles[ny * w + nx] === TILE.FLOOR) walls.push([wx, wy]);
      }
      if (open === 1 && walls.length && rng.chance(prob)) { const [wx, wy] = rng.pick(walls); tiles[wy * w + wx] = TILE.FLOOR; }
    }
  }
}

function chooseStartAndExit(maze, def, rng) {
  const { width: w, height: h, tiles } = maze, { TILE } = window.SW.CONFIG;
  maze.start = { x: 1, y: h - 2 };
  const dist = window.SW.SOLVER.computePlainDistances(maze, 1, h - 2, false);
  let best = { x: w - 2, y: 1 }, bestScore = -1;
  for (let y = 1; y < h - 1; y += 2) {
    for (let x = 1; x < w - 1; x += 2) {
      const idx = y * w + x;
      if (tiles[idx] !== TILE.FLOOR || dist[idx] < 6 || (def.brine && y > 3)) continue;
      const sc = dist[idx] * 1.4 + (def.brine ? (h - y) * 3 : (h - y) * 0.8 + x * 0.6) + rng.next() * 2;
      if (sc > bestScore) { bestScore = sc; best = { x, y }; }
    }
  }
  maze.exit = best;
  tiles[maze.start.y * w + maze.start.x] = TILE.START;
  tiles[maze.exit.y * w + maze.exit.x] = TILE.EXIT;
}

function placeKeysAndGates(maze, def, rng) {
  if (def.keyCount <= 0) return;
  const { width: w, height: h, tiles, gateColorMap } = maze, { TILE, CARDINAL_DIRS } = window.SW.CONFIG;
  const { solveMazeStateSpace, computePlainDistances } = window.SW.SOLVER;

  for (let k = 0; k < def.keyCount; k++) {
    const base = solveMazeStateSpace(maze);
    if (!base.solvable || base.path.length < 8) break;
    const pathSet = new Set(base.path.map((p) => p.idx));
    const gates = base.path.slice(Math.max(3, Math.floor(base.path.length * (0.34 + k * 0.14))), base.path.length - 2)
      .filter((p) => tiles[p.idx] === TILE.FLOOR && !maze.keyByIdx[p.idx] && isNarrowCorridor(tiles, w, p.x, p.y));

    let placed = false;
    for (const cand of rng.shuffle(gates)) {
      tiles[cand.idx] = TILE.GATE; gateColorMap[cand.idx] = k;
      const reach = solveMazeStateSpace(maze, null, { exploreAll: true });
      const dist = computePlainDistances(maze, maze.start.x, maze.start.y, false);
      const total = w * h, seen = new Set(), spots = [];
      for (const st of reach.reachableStates) {
        const idx = st % total;
        if (seen.has(idx) || tiles[idx] !== TILE.FLOOR || maze.keyByIdx[idx]) continue;
        seen.add(idx);
        const x = idx % w, y = (idx - x) / w;
        let deg = 0;
        for (let d = 0; d < 4; d++) { const nt = tiles[(y + CARDINAL_DIRS[d].dy) * w + (x + CARDINAL_DIRS[d].dx)]; if (nt !== TILE.WALL && nt !== TILE.CRACKED) deg++; }
        spots.push({ x, y, idx, score: (!pathSet.has(idx) ? 40 : 0) + (deg === 1 ? 24 : 0) + Math.min(20, Math.max(0, dist[idx])) + rng.next() * 8 });
      }
      spots.sort((a, b) => b.score - a.score);
      if (spots.length) {
        const pk = spots[0], keyObj = { id: `key-${k}`, x: pk.x, y: pk.y, idx: pk.idx, color: k, collected: false };
        maze.keys.push(keyObj); maze.keyByIdx[pk.idx] = keyObj; maze.keyCount = maze.keys.length;
        maze.gates.push({ x: cand.x, y: cand.y, idx: cand.idx, color: k, opened: false });
        if (solveMazeStateSpace(maze).solvable) { placed = true; break; }
        maze.keys.pop(); delete maze.keyByIdx[pk.idx]; maze.keyCount = maze.keys.length; maze.gates.pop();
      }
      tiles[cand.idx] = TILE.FLOOR; gateColorMap[cand.idx] = -1;
    }
  }
}

function placeCrackedSeams(maze, def, rng) {
  if (def.crackedCount <= 0) return;
  const { width: w, height: h, tiles } = maze, { TILE } = window.SW.CONFIG;
  const dist = window.SW.SOLVER.computePlainDistances(maze, maze.start.x, maze.start.y, false), cands = [];
  for (let y = 2; y < h - 2; y++) {
    for (let x = 2; x < w - 2; x++) {
      const idx = y * w + x;
      if (tiles[idx] !== TILE.WALL) continue;
      const hz = tiles[idx - 1] === TILE.FLOOR && tiles[idx + 1] === TILE.FLOOR && tiles[idx - w] === TILE.WALL && tiles[idx + w] === TILE.WALL;
      const vt = tiles[idx - w] === TILE.FLOOR && tiles[idx + w] === TILE.FLOOR && tiles[idx - 1] === TILE.WALL && tiles[idx + 1] === TILE.WALL;
      if (!hz && !vt) continue;
      const a = hz ? idx - 1 : idx - w, b = hz ? idx + 1 : idx + w;
      if (dist[a] >= 0 && dist[b] >= 0 && Math.abs(dist[a] - dist[b]) >= 6) cands.push({ x, y, idx, delta: Math.abs(dist[a] - dist[b]) + rng.next() * 4 });
    }
  }
  cands.sort((a, b) => b.delta - a.delta);
  for (const c of cands) {
    if (maze.crackedWalls.length >= def.crackedCount) break;
    if (maze.crackedWalls.some((o) => Math.abs(o.x - c.x) + Math.abs(o.y - c.y) < 4)) continue;
    tiles[c.idx] = TILE.CRACKED; maze.crackedWalls.push({ x: c.x, y: c.y, idx: c.idx, broken: false });
  }
}

function placeRunesAndChutes(maze, def, rng) {
  const { width: w, height: h, tiles } = maze, { TILE, CARDINAL_DIRS } = window.SW.CONFIG;
  const { verifyZeroTrapStates } = window.SW.SOLVER;

  if (def.runePairs > 0) {
    const spots = [];
    for (let y = 1; y < h - 1; y += 2) for (let x = 1; x < w - 1; x += 2) {
      const idx = y * w + x;
      if (tiles[idx] === TILE.FLOOR && !maze.keyByIdx[idx] && Math.abs(x - maze.start.x) + Math.abs(y - maze.start.y) >= 4 && Math.abs(x - maze.exit.x) + Math.abs(y - maze.exit.y) >= 4) spots.push({ x, y, idx });
    }
    const sh = rng.shuffle(spots), used = new Set(), labels = ['I', 'II', 'III'];
    for (let i = 0, p = 0; i < sh.length && p < def.runePairs; i++) {
      const a = sh[i]; if (used.has(a.idx)) continue;
      const b = sh.find((s, j) => j > i && !used.has(s.idx) && Math.abs(s.x - a.x) + Math.abs(s.y - a.y) >= 8 && Math.abs(s.x - a.x) + Math.abs(s.y - a.y) <= 20);
      if (!b) continue;
      const rA = { id: `rune-${p}-a`, pairId: p, label: labels[p] || `${p + 1}`, x: a.x, y: a.y, idx: a.idx, targetX: b.x, targetY: b.y };
      const rB = { id: `rune-${p}-b`, pairId: p, label: labels[p] || `${p + 1}`, x: b.x, y: b.y, idx: b.idx, targetX: a.x, targetY: a.y };
      maze.runes.push(rA, rB); maze.runeByIdx[a.idx] = rA; maze.runeByIdx[b.idx] = rB; used.add(a.idx); used.add(b.idx); p++;
    }
  }

  if (def.chuteCount > 0) {
    const cands = [];
    for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
      const idx = y * w + x;
      if (tiles[idx] !== TILE.FLOOR || maze.keyByIdx[idx] || maze.runeByIdx[idx]) continue;
      if (tiles[idx - w] === TILE.WALL && tiles[idx + w] === TILE.WALL && tiles[idx - 1] === TILE.FLOOR && tiles[idx + 1] === TILE.FLOOR) cands.push({ x, y, idx, dx: rng.chance(0.5) ? 1 : -1, dy: 0 });
      else if (tiles[idx - 1] === TILE.WALL && tiles[idx + 1] === TILE.WALL && tiles[idx - w] === TILE.FLOOR && tiles[idx + w] === TILE.FLOOR) cands.push({ x, y, idx, dx: 0, dy: rng.chance(0.5) ? 1 : -1 });
    }
    for (const c of rng.shuffle(cands)) {
      if (maze.chutes.length >= def.chuteCount) break;
      if (CARDINAL_DIRS.some((d) => { const n = (c.y + d.dy) * w + (c.x + d.dx); return maze.chuteByIdx[n] || maze.runeByIdx[n] || maze.keyByIdx[n] || tiles[n] === TILE.GATE; })) continue;
      const obj = { id: `chute-${maze.chutes.length}`, x: c.x, y: c.y, idx: c.idx, dx: c.dx, dy: c.dy };
      maze.chutes.push(obj); maze.chuteByIdx[c.idx] = obj;
      if (!verifyZeroTrapStates(maze).ok) { maze.chutes.pop(); delete maze.chuteByIdx[c.idx]; }
    }
  }
}

function placeLeversAndBulkheads(maze, def, rng) {
  if (!def.leverEnabled) return;
  const { width: w, height: h, tiles } = maze, { TILE, CARDINAL_DIRS } = window.SW.CONFIG;
  const { solveMazeStateSpace, verifyZeroTrapStates } = window.SW.SOLVER;
  const base = solveMazeStateSpace(maze);
  if (!base.solvable || base.path.length < 10) return;

  const levers = [];
  for (let y = 1; y < h - 1; y += 2) for (let x = 1; x < w - 1; x += 2) {
    const idx = y * w + x;
    if (tiles[idx] !== TILE.FLOOR || maze.keyByIdx[idx] || maze.runeByIdx[idx] || maze.chuteByIdx[idx]) continue;
    let deg = 0; for (let d = 0; d < 4; d++) if (tiles[(y + CARDINAL_DIRS[d].dy) * w + (x + CARDINAL_DIRS[d].dx)] !== TILE.WALL) deg++;
    levers.push({ x, y, idx, score: (deg === 1 ? 30 : 0) + rng.next() * 15 });
  }
  levers.sort((a, b) => b.score - a.score);

  const pathCands = base.path.slice(Math.floor(base.path.length * 0.35), base.path.length - 2)
    .filter((p) => tiles[p.idx] === TILE.FLOOR && !maze.keyByIdx[p.idx] && !maze.runeByIdx[p.idx] && !maze.chuteByIdx[p.idx] && isNarrowCorridor(tiles, w, p.x, p.y));

  let placed = false;
  for (const bh of rng.shuffle(pathCands)) {
    tiles[bh.idx] = TILE.BULKHEAD_A;
    for (const lv of levers.slice(0, 20)) {
      if (lv.idx === bh.idx) continue;
      const obj = { id: 'lever-0', x: lv.x, y: lv.y, idx: lv.idx };
      maze.levers.push(obj); maze.leverByIdx[lv.idx] = obj;
      if (verifyZeroTrapStates(maze).ok) { maze.bulkheads.push({ x: bh.x, y: bh.y, idx: bh.idx, type: TILE.BULKHEAD_A }); placed = true; break; }
      maze.levers.pop(); delete maze.leverByIdx[lv.idx];
    }
    if (placed) break;
    tiles[bh.idx] = TILE.FLOOR;
  }

  if (placed) {
    const exts = [];
    for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
      const idx = y * w + x;
      if (tiles[idx] === TILE.FLOOR && !maze.keyByIdx[idx] && !maze.runeByIdx[idx] && !maze.chuteByIdx[idx] && !maze.leverByIdx[idx] && isNarrowCorridor(tiles, w, x, y)) exts.push({ x, y, idx });
    }
    let added = 0;
    for (const ex of rng.shuffle(exts)) {
      if (added >= 2) break;
      const t = added % 2 === 0 ? TILE.BULKHEAD_B : TILE.BULKHEAD_A;
      tiles[ex.idx] = t;
      if (verifyZeroTrapStates(maze).ok) { maze.bulkheads.push({ x: ex.x, y: ex.y, idx: ex.idx, type: t }); added++; }
      else tiles[ex.idx] = TILE.FLOOR;
    }
  }
}

function placeOilFlasks(maze, def, rng) {
  const { width: w, height: h, tiles } = maze, { TILE, GAMEPLAY } = window.SW.CONFIG;
  const opt = new Set(maze.optimalPath.map((p) => p.idx)), spots = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const idx = y * w + x;
    if (tiles[idx] === TILE.FLOOR && !maze.keyByIdx[idx] && !maze.runeByIdx[idx] && !maze.chuteByIdx[idx] && !maze.leverByIdx[idx]) {
      spots.push({ x, y, idx, score: (!opt.has(idx) ? 20 : 0) + rng.next() * 10 });
    }
  }
  spots.sort((a, b) => b.score - a.score);
  for (const sp of spots) {
    if (maze.flasks.length >= def.flaskCount) break;
    if (maze.flasks.some((f) => Math.abs(f.x - sp.x) + Math.abs(f.y - sp.y) < 4)) continue;
    const fl = { id: `flask-${maze.flasks.length}`, x: sp.x, y: sp.y, idx: sp.idx, amount: GAMEPLAY.flaskOilRestore, collected: false };
    maze.flasks.push(fl); maze.flaskByIdx[sp.idx] = fl;
  }
}

function generateMazeForDepth(depthNumber, baseSeed) {
  const def = window.SW.DEPTHS.getDepthDefinition(depthNumber);
  const { deriveSubSeed, createSeededRandom } = window.SW.RNG;
  const { solveMazeStateSpace, tagDeadEndPockets, computeParTargets } = window.SW.SOLVER;

  for (let attempt = 0; attempt < 32; attempt++) {
    const seed = deriveSubSeed(baseSeed, depthNumber, `try${attempt}`);
    const rng = createSeededRandom(seed);
    const maze = createEmptyMazeShell(def.width, def.height, def, seed);

    carveRecursiveBacktracker(maze, rng);
    applyControlledBraiding(maze, rng, def.braidChance);
    chooseStartAndExit(maze, def, rng);
    placeKeysAndGates(maze, def, rng);
    placeCrackedSeams(maze, def, rng);
    placeRunesAndChutes(maze, def, rng);
    placeLeversAndBulkheads(maze, def, rng);

    const solved = solveMazeStateSpace(maze);
    if (!solved.solvable || (attempt < 24 && solved.steps < (def.minSteps || 14))) continue;

    maze.optimalSteps = solved.steps; maze.optimalPath = solved.path;
    placeOilFlasks(maze, def, rng);
    tagDeadEndPockets(maze);
    const pars = computeParTargets(def, solved.steps);
    maze.parSteps = pars.parSteps; maze.parTimeSec = pars.parTimeSec;
    return maze;
  }
  throw new Error(`Failed to generate solvable maze for Depth ${depthNumber}`);
}

window.SW.GENERATOR = { generateMazeForDepth };
