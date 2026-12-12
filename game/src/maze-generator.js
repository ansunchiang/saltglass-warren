/* Seeded recursive-backtracker + controlled braid maze generator with provable solvability */
window.SW = window.SW || {};

function createEmptyMazeShell(w, h, def, seed) {
  const n = w * h;
  return {
    width: w, height: h, depth: def.depth, name: def.name, subtitle: def.subtitle, tileSize: def.tileSize, seed,
    tiles: new Uint8Array(n), gateColorMap: new Int8Array(n).fill(-1),
    start: { x: 1, y: h - 2 }, exit: { x: w - 2, y: 1 },
    keys: [], keyByIdx: Object.create(null), keyCount: 0, gates: [], crackedWalls: [],
    flasks: [], flaskByIdx: Object.create(null), runes: [], runeByIdx: Object.create(null),
    chutes: [], chuteByIdx: Object.create(null), levers: [], leverByIdx: Object.create(null),
    bulkheads: [], deadEndDepth: new Uint8Array(n), optimalSteps: 0, optimalPath: [], parSteps: 0, parTimeSec: 0,
  };
}

function isNarrowCorridor(t, w, x, y) {
  const W = window.SW.CONFIG.TILE.WALL;
  const n = t[(y - 1) * w + x] === W, s = t[(y + 1) * w + x] === W, e = t[y * w + x + 1] === W, ww = t[y * w + x - 1] === W;
  return (n && s && !e && !ww) || (e && ww && !n && !s);
}

function carveRecursiveBacktracker(m, rng) {
  const { width: w, height: h, tiles } = m, F = window.SW.CONFIG.TILE.FLOOR;
  const vis = new Uint8Array(w * h), st = [[1, h - 2]], jp = [[0, -2], [2, 0], [0, 2], [-2, 0]];
  vis[(h - 2) * w + 1] = 1; tiles[(h - 2) * w + 1] = F;
  while (st.length) {
    const [cx, cy] = st[st.length - 1], cs = [];
    for (let i = 0; i < 4; i++) {
      const nx = cx + jp[i][0], ny = cy + jp[i][1];
      if (nx > 0 && ny > 0 && nx < w - 1 && ny < h - 1 && !vis[ny * w + nx]) cs.push([nx, ny, cx + jp[i][0] / 2, cy + jp[i][1] / 2]);
    }
    if (!cs.length) { st.pop(); continue; }
    const [nx, ny, mx, my] = rng.pick(cs);
    vis[ny * w + nx] = 1; tiles[my * w + mx] = F; tiles[ny * w + nx] = F; st.push([nx, ny]);
  }
}

function applyControlledBraiding(m, rng, prob) {
  const { width: w, height: h, tiles } = m, { TILE, CARDINAL_DIRS: D } = window.SW.CONFIG;
  for (let y = 1; y < h - 1; y += 2) for (let x = 1; x < w - 1; x += 2) {
    let op = 0; const ws = [];
    for (let d = 0; d < 4; d++) {
      const wx = x + D[d].dx, wy = y + D[d].dy, nx = x + D[d].dx * 2, ny = y + D[d].dy * 2;
      if (nx <= 0 || ny <= 0 || nx >= w - 1 || ny >= h - 1) continue;
      if (tiles[wy * w + wx] === TILE.FLOOR) op++; else if (tiles[ny * w + nx] === TILE.FLOOR) ws.push([wx, wy]);
    }
    if (op === 1 && ws.length && rng.chance(prob)) { const [wx, wy] = rng.pick(ws); tiles[wy * w + wx] = TILE.FLOOR; }
  }
}

function chooseStartAndExit(m, def, rng) {
  const { width: w, height: h, tiles } = m, { TILE } = window.SW.CONFIG;
  m.start = { x: 1, y: h - 2 };
  const dist = window.SW.SOLVER.computePlainDistances(m, 1, h - 2, false);
  let best = { x: w - 2, y: 1 }, bs = -1;
  for (let y = 1; y < h - 1; y += 2) for (let x = 1; x < w - 1; x += 2) {
    const idx = y * w + x;
    if (tiles[idx] !== TILE.FLOOR || dist[idx] < 6 || (def.brine && y > 3)) continue;
    const sc = dist[idx] * 1.4 + (def.brine ? (h - y) * 3 : (h - y) * 0.8 + x * 0.6) + rng.next() * 2;
    if (sc > bs) { bs = sc; best = { x, y }; }
  }
  m.exit = best; tiles[m.start.y * w + m.start.x] = TILE.START; tiles[best.y * w + best.x] = TILE.EXIT;
}

function placeKeysAndGates(m, def, rng) {
  if (def.keyCount <= 0) return;
  const { width: w, height: h, tiles, gateColorMap } = m, { TILE, CARDINAL_DIRS: D } = window.SW.CONFIG;
  const { solveMazeStateSpace: solve, computePlainDistances: pdist } = window.SW.SOLVER;
  for (let k = 0; k < def.keyCount; k++) {
    const base = solve(m); if (!base.solvable || base.path.length < 8) break;
    const pset = new Set(base.path.map((p) => p.idx));
    const gates = base.path.slice(Math.max(3, Math.floor(base.path.length * (0.34 + k * 0.14))), base.path.length - 2)
      .filter((p) => tiles[p.idx] === TILE.FLOOR && !m.keyByIdx[p.idx] && isNarrowCorridor(tiles, w, p.x, p.y));
    for (const c of rng.shuffle(gates)) {
      tiles[c.idx] = TILE.GATE; gateColorMap[c.idx] = k;
      const reach = solve(m, null, { exploreAll: true }), dist = pdist(m, m.start.x, m.start.y, false);
      const tot = w * h, seen = new Set(), spots = [];
      for (const st of reach.reachableStates) {
        const idx = st % tot; if (seen.has(idx) || tiles[idx] !== TILE.FLOOR || m.keyByIdx[idx]) continue; seen.add(idx);
        const x = idx % w, y = (idx - x) / w;
        let deg = 0; for (let d = 0; d < 4; d++) { const nt = tiles[(y + D[d].dy) * w + x + D[d].dx]; if (nt !== TILE.WALL && nt !== TILE.CRACKED) deg++; }
        spots.push({ x, y, idx, sc: (!pset.has(idx) ? 40 : 0) + (deg === 1 ? 24 : 0) + Math.min(20, Math.max(0, dist[idx])) + rng.next() * 8 });
      }
      spots.sort((a, b) => b.sc - a.sc);
      if (spots.length) {
        const pk = spots[0], ko = { id: `key-${k}`, x: pk.x, y: pk.y, idx: pk.idx, color: k, collected: false };
        m.keys.push(ko); m.keyByIdx[pk.idx] = ko; m.keyCount = m.keys.length; m.gates.push({ x: c.x, y: c.y, idx: c.idx, color: k, opened: false });
        if (solve(m).solvable) break;
        m.keys.pop(); delete m.keyByIdx[pk.idx]; m.keyCount = m.keys.length; m.gates.pop();
      }
      tiles[c.idx] = TILE.FLOOR; gateColorMap[c.idx] = -1;
    }
  }
}

function placeCrackedSeams(m, def, rng) {
  if (def.crackedCount <= 0) return;
  const { width: w, height: h, tiles } = m, { TILE } = window.SW.CONFIG;
  const dist = window.SW.SOLVER.computePlainDistances(m, m.start.x, m.start.y, false), cs = [];
  for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
    const idx = y * w + x; if (tiles[idx] !== TILE.WALL) continue;
    const hz = tiles[idx - 1] === TILE.FLOOR && tiles[idx + 1] === TILE.FLOOR && tiles[idx - w] === TILE.WALL && tiles[idx + w] === TILE.WALL;
    const vt = tiles[idx - w] === TILE.FLOOR && tiles[idx + w] === TILE.FLOOR && tiles[idx - 1] === TILE.WALL && tiles[idx + 1] === TILE.WALL;
    if (!hz && !vt) continue;
    const a = hz ? idx - 1 : idx - w, b = hz ? idx + 1 : idx + w;
    if (dist[a] >= 0 && dist[b] >= 0 && Math.abs(dist[a] - dist[b]) >= 6) cs.push({ x, y, idx, d: Math.abs(dist[a] - dist[b]) + rng.next() * 4 });
  }
  cs.sort((a, b) => b.d - a.d);
  for (const c of cs) {
    if (m.crackedWalls.length >= def.crackedCount) break;
    if (m.crackedWalls.some((o) => Math.abs(o.x - c.x) + Math.abs(o.y - c.y) < 4)) continue;
    tiles[c.idx] = TILE.CRACKED; m.crackedWalls.push({ x: c.x, y: c.y, idx: c.idx, broken: false });
  }
}

function placeRunesAndChutes(m, def, rng) {
  const { width: w, height: h, tiles } = m, { TILE, CARDINAL_DIRS: D } = window.SW.CONFIG, { verifyZeroTrapStates: vtrap } = window.SW.SOLVER;
  if (def.runePairs > 0) {
    const sp = [];
    for (let y = 1; y < h - 1; y += 2) for (let x = 1; x < w - 1; x += 2) {
      const idx = y * w + x;
      if (tiles[idx] === TILE.FLOOR && !m.keyByIdx[idx] && Math.abs(x - m.start.x) + Math.abs(y - m.start.y) >= 4 && Math.abs(x - m.exit.x) + Math.abs(y - m.exit.y) >= 4) sp.push({ x, y, idx });
    }
    const sh = rng.shuffle(sp), used = new Set(), lbs = ['I', 'II', 'III'];
    for (let i = 0, p = 0; i < sh.length && p < def.runePairs; i++) {
      const a = sh[i]; if (used.has(a.idx)) continue;
      const b = sh.find((s, j) => j > i && !used.has(s.idx) && Math.abs(s.x - a.x) + Math.abs(s.y - a.y) >= 8 && Math.abs(s.x - a.x) + Math.abs(s.y - a.y) <= 20);
      if (!b) continue;
      const rA = { id: `rune-${p}-a`, pairId: p, label: lbs[p] || `${p + 1}`, x: a.x, y: a.y, idx: a.idx, targetX: b.x, targetY: b.y };
      const rB = { id: `rune-${p}-b`, pairId: p, label: lbs[p] || `${p + 1}`, x: b.x, y: b.y, idx: b.idx, targetX: a.x, targetY: a.y };
      m.runes.push(rA, rB); m.runeByIdx[a.idx] = rA; m.runeByIdx[b.idx] = rB; used.add(a.idx); used.add(b.idx); p++;
    }
  }
  if (def.chuteCount > 0) {
    const cs = [];
    for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
      const idx = y * w + x; if (tiles[idx] !== TILE.FLOOR || m.keyByIdx[idx] || m.runeByIdx[idx]) continue;
      if (tiles[idx - w] === TILE.WALL && tiles[idx + w] === TILE.WALL && tiles[idx - 1] === TILE.FLOOR && tiles[idx + 1] === TILE.FLOOR) cs.push({ x, y, idx, dx: rng.chance(0.5) ? 1 : -1, dy: 0 });
      else if (tiles[idx - 1] === TILE.WALL && tiles[idx + 1] === TILE.WALL && tiles[idx - w] === TILE.FLOOR && tiles[idx + w] === TILE.FLOOR) cs.push({ x, y, idx, dx: 0, dy: rng.chance(0.5) ? 1 : -1 });
    }
    for (const c of rng.shuffle(cs)) {
      if (m.chutes.length >= def.chuteCount) break;
      if (D.some((d) => { const n = (c.y + d.dy) * w + c.x + d.dx; return m.chuteByIdx[n] || m.runeByIdx[n] || m.keyByIdx[n] || tiles[n] === TILE.GATE; })) continue;
      const obj = { id: `chute-${m.chutes.length}`, x: c.x, y: c.y, idx: c.idx, dx: c.dx, dy: c.dy };
      m.chutes.push(obj); m.chuteByIdx[c.idx] = obj;
      if (!vtrap(m).ok) { m.chutes.pop(); delete m.chuteByIdx[c.idx]; }
    }
  }
}

function placeLeversAndBulkheads(m, def, rng) {
  if (!def.leverEnabled) return;
  const { width: w, height: h, tiles } = m, { TILE, CARDINAL_DIRS: D } = window.SW.CONFIG, { solveMazeStateSpace: solve, verifyZeroTrapStates: vtrap } = window.SW.SOLVER;
  const base = solve(m); if (!base.solvable || base.path.length < 10) return;
  const lvs = [];
  for (let y = 1; y < h - 1; y += 2) for (let x = 1; x < w - 1; x += 2) {
    const idx = y * w + x; if (tiles[idx] !== TILE.FLOOR || m.keyByIdx[idx] || m.runeByIdx[idx] || m.chuteByIdx[idx]) continue;
    let deg = 0; for (let d = 0; d < 4; d++) if (tiles[(y + D[d].dy) * w + x + D[d].dx] !== TILE.WALL) deg++;
    lvs.push({ x, y, idx, sc: (deg === 1 ? 30 : 0) + rng.next() * 15 });
  }
  lvs.sort((a, b) => b.sc - a.sc);
  const pc = base.path.slice(Math.floor(base.path.length * 0.35), base.path.length - 2)
    .filter((p) => tiles[p.idx] === TILE.FLOOR && !m.keyByIdx[p.idx] && !m.runeByIdx[p.idx] && !m.chuteByIdx[p.idx] && isNarrowCorridor(tiles, w, p.x, p.y));
  let placed = false;
  for (const bh of rng.shuffle(pc)) {
    tiles[bh.idx] = TILE.BULKHEAD_A;
    for (const lv of lvs.slice(0, 20)) {
      if (lv.idx === bh.idx) continue;
      const obj = { id: 'lever-0', x: lv.x, y: lv.y, idx: lv.idx };
      m.levers.push(obj); m.leverByIdx[lv.idx] = obj;
      if (vtrap(m).ok) { m.bulkheads.push({ x: bh.x, y: bh.y, idx: bh.idx, type: TILE.BULKHEAD_A }); placed = true; break; }
      m.levers.pop(); delete m.leverByIdx[lv.idx];
    }
    if (placed) break;
    tiles[bh.idx] = TILE.FLOOR;
  }
  if (placed) {
    const exts = [];
    for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
      const idx = y * w + x;
      if (tiles[idx] === TILE.FLOOR && !m.keyByIdx[idx] && !m.runeByIdx[idx] && !m.chuteByIdx[idx] && !m.leverByIdx[idx] && isNarrowCorridor(tiles, w, x, y)) exts.push({ x, y, idx });
    }
    let add = 0;
    for (const ex of rng.shuffle(exts)) {
      if (add >= 2) break;
      const t = add % 2 ? TILE.BULKHEAD_A : TILE.BULKHEAD_B; tiles[ex.idx] = t;
      if (vtrap(m).ok) { m.bulkheads.push({ x: ex.x, y: ex.y, idx: ex.idx, type: t }); add++; } else tiles[ex.idx] = TILE.FLOOR;
    }
  }
}

function placeOilFlasks(m, def, rng) {
  const { width: w, height: h, tiles } = m, { TILE, GAMEPLAY: G } = window.SW.CONFIG, opt = new Set(m.optimalPath.map((p) => p.idx)), sp = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const idx = y * w + x;
    if (tiles[idx] === TILE.FLOOR && !m.keyByIdx[idx] && !m.runeByIdx[idx] && !m.chuteByIdx[idx] && !m.leverByIdx[idx]) sp.push({ x, y, idx, sc: (!opt.has(idx) ? 20 : 0) + rng.next() * 10 });
  }
  sp.sort((a, b) => b.sc - a.sc);
  for (const s of sp) {
    if (m.flasks.length >= def.flaskCount) break;
    if (m.flasks.some((f) => Math.abs(f.x - s.x) + Math.abs(f.y - s.y) < 4)) continue;
    const fl = { id: `flask-${m.flasks.length}`, x: s.x, y: s.y, idx: s.idx, amount: G.flaskOilRestore, collected: false };
    m.flasks.push(fl); m.flaskByIdx[s.idx] = fl;
  }
}

function generateMazeForDepth(depthNumber, baseSeed) {
  const def = window.SW.DEPTHS.getDepthDefinition(depthNumber), { deriveSubSeed, createSeededRandom } = window.SW.RNG;
  const { solveMazeStateSpace, tagDeadEndPockets, computeParTargets } = window.SW.SOLVER;
  for (let attempt = 0; attempt < 32; attempt++) {
    const seed = deriveSubSeed(baseSeed, depthNumber, `try${attempt}`), rng = createSeededRandom(seed), m = createEmptyMazeShell(def.width, def.height, def, seed);
    carveRecursiveBacktracker(m, rng); applyControlledBraiding(m, rng, def.braidChance); chooseStartAndExit(m, def, rng);
    placeKeysAndGates(m, def, rng); placeCrackedSeams(m, def, rng); placeRunesAndChutes(m, def, rng); placeLeversAndBulkheads(m, def, rng);
    const solved = solveMazeStateSpace(m);
    if (!solved.solvable || (attempt < 24 && solved.steps < (def.minSteps || 14))) continue;
    m.optimalSteps = solved.steps; m.optimalPath = solved.path; placeOilFlasks(m, def, rng); tagDeadEndPockets(m);
    const pars = computeParTargets(def, solved.steps); m.parSteps = pars.parSteps; m.parTimeSec = pars.parTimeSec;
    return m;
  }
  throw new Error(`Failed to generate solvable maze for Depth ${depthNumber}`);
}

window.SW.GENERATOR = { generateMazeForDepth };
