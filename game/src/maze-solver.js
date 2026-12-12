/* State-space BFS solver over (cell, keyMask, leverState), zero-trap verifier, dead-end tagging, and par targets */
window.SW = window.SW || {};

function computePlainDistances(m, sx, sy, allowCracked) {
  const { width: w, height: h, tiles } = m, { TILE, CARDINAL_DIRS: D } = window.SW.CONFIG;
  const dist = new Int32Array(w * h).fill(-1), q = new Int32Array(w * h);
  let hd = 0, tl = 0, s = sy * w + sx; dist[s] = 0; q[tl++] = s;
  while (hd < tl) {
    const idx = q[hd++], cx = idx % w, cy = (idx - cx) / w, nd = dist[idx] + 1;
    for (let i = 0; i < 4; i++) {
      const nx = cx + D[i].dx, ny = cy + D[i].dy;
      if (nx <= 0 || ny <= 0 || nx >= w - 1 || ny >= h - 1) continue;
      const ni = ny * w + nx;
      if (dist[ni] !== -1 || tiles[ni] === TILE.WALL || (tiles[ni] === TILE.CRACKED && !allowCracked)) continue;
      dist[ni] = nd; q[tl++] = ni;
    }
  }
  return dist;
}

function canStepIntoCell(m, toIdx, dx, dy, km, lv, opts) {
  const { TILE } = window.SW.CONFIG, t = m.tiles[toIdx];
  if (t === TILE.WALL || (t === TILE.CRACKED && !(opts && opts.allowCracked))) return false;
  if (t === TILE.GATE) { const c = m.gateColorMap[toIdx]; if (c >= 0 && ((km >> c) & 1) === 0) return false; }
  if ((t === TILE.BULKHEAD_A && lv === 0) || (t === TILE.BULKHEAD_B && lv === 1)) return false;
  const ch = m.chuteByIdx[toIdx]; return !(ch && (dx !== ch.dx || dy !== ch.dy));
}

function stepStateTransition(m, cx, cy, dir, km, lv, opts) {
  const { width: w, height: h } = m, nx = cx + dir.dx, ny = cy + dir.dy;
  if (nx <= 0 || ny <= 0 || nx >= w - 1 || ny >= h - 1) return null;
  const ni = ny * w + nx; if (!canStepIntoCell(m, ni, dir.dx, dir.dy, km, lv, opts)) return null;
  let land = ni; const ch = m.chuteByIdx[ni];
  if (ch) {
    const ax = nx + ch.dx, ay = ny + ch.dy; if (ax <= 0 || ay <= 0 || ax >= w - 1 || ay >= h - 1) return null;
    const ai = ay * w + ax; if (!canStepIntoCell(m, ai, ch.dx, ch.dy, km, lv, opts)) return null;
    land = ai;
  }
  const rn = m.runeByIdx[land]; if (rn && !(opts && opts.ignoreRunes)) land = rn.targetY * w + rn.targetX;
  const ko = m.keyByIdx[land];
  return { landIdx: land, nextKm: ko ? (km | (1 << ko.color)) : km, nextLv: m.leverByIdx[land] ? (lv ^ 1) : lv };
}

function solveMazeStateSpace(m, ovr, opts) {
  const { width: w, height: h } = m, D = window.SW.CONFIG.CARDINAL_DIRS, cells = w * h;
  const maxK = 1 << Math.max(0, m.keyCount || 0), maxL = m.levers.length ? 2 : 1, tot = cells * maxK * maxL, sk = cells, sl = cells * maxK;
  const enc = (i, k, l) => i + k * sk + l * sl, exitIdx = m.exit.y * w + m.exit.x;
  const s0 = enc((ovr ? ovr.y : m.start.y) * w + (ovr ? ovr.x : m.start.x), ovr && typeof ovr.keyMask === 'number' ? ovr.keyMask : 0, ovr && typeof ovr.leverState === 'number' ? ovr.leverState : 0);
  const vis = new Uint8Array(tot), par = new Int32Array(tot).fill(-1), dist = new Int32Array(tot).fill(-1), q = new Int32Array(tot);
  vis[s0] = 1; dist[s0] = 0; q[0] = s0; let hd = 0, tl = 1, goal = -1; const reach = [];
  while (hd < tl) {
    const st = q[hd++]; reach.push(st);
    const lv = Math.floor(st / sl), rem = st - lv * sl, km = Math.floor(rem / sk), idx = rem - km * sk;
    if (idx === exitIdx && goal === -1) { goal = st; if (!(opts && opts.exploreAll)) break; }
    const cx = idx % w, cy = (idx - cx) / w;
    for (let i = 0; i < 4; i++) {
      const tr = stepStateTransition(m, cx, cy, D[i], km, lv, opts); if (!tr) continue;
      const ns = enc(tr.landIdx, tr.nextKm, tr.nextLv); if (vis[ns]) continue;
      vis[ns] = 1; par[ns] = st; dist[ns] = dist[st] + 1; q[tl++] = ns;
    }
  }
  if (goal === -1) return { solvable: false, steps: -1, path: [], reachableStates: reach };
  const path = [];
  for (let c = goal; c !== -1; c = par[c]) {
    const lv = Math.floor(c / sl), rem = c - lv * sl, km = Math.floor(rem / sk), idx = rem - km * sk;
    path.push({ x: idx % w, y: Math.floor(idx / w), idx, keyMask: km, leverState: lv });
  }
  return { solvable: true, steps: dist[goal], path: path.reverse(), reachableStates: reach };
}

function verifyZeroTrapStates(m) {
  const { width: w, height: h } = m, D = window.SW.CONFIG.CARDINAL_DIRS, cells = w * h;
  const maxK = 1 << Math.max(0, m.keyCount || 0), maxL = m.levers.length ? 2 : 1, tot = cells * maxK * maxL, sk = cells, sl = cells * maxK;
  const enc = (i, k, l) => i + k * sk + l * sl, exitIdx = m.exit.y * w + m.exit.x, s0 = enc(m.start.y * w + m.start.x, 0, 0);
  const vis = new Uint8Array(tot), q = new Int32Array(tot), rev = new Array(tot), dist = new Int32Array(tot).fill(-1);
  vis[s0] = 1; dist[s0] = 0; q[0] = s0; let hd = 0, tl = 1, best = -1; const goals = [];
  while (hd < tl) {
    const st = q[hd++], lv = Math.floor(st / sl), rem = st - lv * sl, km = Math.floor(rem / sk), idx = rem - km * sk;
    if (idx === exitIdx) { goals.push(st); if (best === -1) best = dist[st]; continue; }
    const cx = idx % w, cy = (idx - cx) / w;
    for (let i = 0; i < 4; i++) {
      const tr = stepStateTransition(m, cx, cy, D[i], km, lv, null); if (!tr) continue;
      const ns = enc(tr.landIdx, tr.nextKm, tr.nextLv);
      if (!rev[ns]) rev[ns] = [st]; else rev[ns].push(st);
      if (!vis[ns]) { vis[ns] = 1; dist[ns] = dist[st] + 1; q[tl++] = ns; }
    }
  }
  if (!goals.length) return { ok: false, reason: 'unsolvable' };
  const esc = new Uint8Array(tot), rq = new Int32Array(tl); let rh = 0, rt = 0;
  for (const g of goals) { esc[g] = 1; rq[rt++] = g; }
  while (rh < rt) { const ps = rev[rq[rh++]]; if (ps) for (const p of ps) if (!esc[p]) { esc[p] = 1; rq[rt++] = p; } }
  return rt < tl ? { ok: false, reason: `${tl - rt} traps` } : { ok: true, optimalSteps: best };
}

function tagDeadEndPockets(m) {
  const { width: w, height: h, tiles } = m, { TILE, CARDINAL_DIRS: D } = window.SW.CONFIG, n = w * h;
  const deg = new Uint8Array(n), pr = new Uint8Array(n), dep = new Uint8Array(n), keep = new Uint8Array(n);
  const save = (x, y) => { if (x >= 0 && y >= 0 && x < w && y < h) keep[y * w + x] = 1; };
  save(m.start.x, m.start.y); save(m.exit.x, m.exit.y);
  m.keys.forEach((o) => save(o.x, o.y)); m.levers.forEach((o) => save(o.x, o.y)); m.runes.forEach((o) => save(o.x, o.y));
  const open = (t) => t !== TILE.WALL && t !== TILE.CRACKED, q = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x; if (!open(tiles[i])) continue;
    let d = 0; for (let k = 0; k < 4; k++) if (open(tiles[(y + D[k].dy) * w + x + D[k].dx])) d++;
    deg[i] = d; if (d <= 1 && !keep[i]) { q.push(i); dep[i] = 1; }
  }
  for (let hd = 0; hd < q.length; hd++) {
    const i = q[hd]; if (pr[i]) continue; pr[i] = 1; const cx = i % w, cy = (i - cx) / w;
    for (let k = 0; k < 4; k++) {
      const ni = (cy + D[k].dy) * w + cx + D[k].dx;
      if (pr[ni] || !open(tiles[ni]) || keep[ni]) continue;
      if (deg[ni] > 0) deg[ni]--; if (deg[ni] <= 1) { dep[ni] = Math.min(255, dep[i] + 1); q.push(ni); }
    }
  }
  m.deadEndDepth = dep; return dep;
}

function computeParTargets(def, opt) { const ps = Math.max(12, Math.round(opt * 1.24 + 4)); return { parSteps: ps, parTimeSec: Math.max(8, Math.round(ps / def.parSpeed + 5)) }; }

window.SW.SOLVER = { computePlainDistances, canStepIntoCell, solveMazeStateSpace, verifyZeroTrapStates, tagDeadEndPockets, computeParTargets };
