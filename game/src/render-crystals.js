/* Seeded offscreen surface caching: 2.5D sculpted basalt walls, crystal clusters, flagstones, cobwebs, parchment */
window.SW = window.SW || {};

let cachedMazeKey = '', cachedFloorCanvas = null, cachedWallCanvas = null, cachedParchmentCanvas = null, cachedParchmentFullCanvas = null;

function invalidateMazeCache() { cachedMazeKey = ''; cachedFloorCanvas = null; cachedWallCanvas = null; }
function makeOffscreenCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

function drawCrystalCluster(ctx, cx, cy, ang, sc, br, mid) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang);
  [[-3.2, -7.2, 2.3], [0.4, -10.2, 2.8], [3.6, -6.4, 2.1]].forEach(([a, b, c]) => {
    const ox = a * sc, ty = b * sc, hw = c * sc;
    ctx.fillStyle = mid; ctx.beginPath(); ctx.moveTo(ox - hw, 1.5); ctx.lineTo(ox, ty); ctx.lineTo(ox + hw, 1.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = br; ctx.beginPath(); ctx.moveTo(ox - hw * 0.85, 1); ctx.lineTo(ox, ty); ctx.lineTo(ox + hw * 0.12, 1); ctx.closePath(); ctx.fill();
  });
  ctx.restore();
}

function buildFloorCache(m) {
  const { width: w, height: h, tileSize: ts, tiles, deadEndDepth: dd, seed } = m;
  const W = window.SW.CONFIG.TILE.WALL, rng = window.SW.RNG.createSeededRandom(seed ^ 0x1a2b3c);
  const cv = makeOffscreenCanvas(w * ts, h * ts), ctx = cv.getContext('2d');
  ctx.fillStyle = '#081019'; ctx.fillRect(0, 0, cv.width, cv.height);
  const ao = (x0, y0, x1, y1, rx, ry, rw, rh, a) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, `rgba(5,11,20,${a})`); g.addColorStop(1, 'rgba(5,11,20,0)');
    ctx.fillStyle = g; ctx.fillRect(rx, ry, rw, rh);
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const idx = y * w + x; if (tiles[idx] === W) continue;
    const px = x * ts, py = y * ts, sh = rng.int(-8, 9);
    ctx.fillStyle = `rgb(${108 + sh},${86 + sh},${61 + Math.floor(sh * 0.72)})`; ctx.fillRect(px, py, ts, ts);
    ctx.fillStyle = 'rgba(255,234,186,0.11)'; ctx.fillRect(px + 1, py + 1, ts - 2, 2); ctx.fillRect(px + 1, py + 1, 2, ts - 2);
    ctx.strokeStyle = 'rgba(13,18,27,0.52)'; ctx.lineWidth = 1.3; ctx.strokeRect(px + 0.65, py + 0.65, ts - 1.3, ts - 1.3);
    if (rng.chance(0.68)) {
      const s = Math.round(ts * rng.range(0.32, 0.68)); ctx.strokeStyle = 'rgba(15,20,29,0.3)'; ctx.lineWidth = 1; ctx.beginPath();
      if (rng.chance(0.5)) { ctx.moveTo(px + s, py + 2); ctx.lineTo(px + s, py + ts - 2); } else { ctx.moveTo(px + 2, py + s); ctx.lineTo(px + ts - 2, py + s); }
      ctx.stroke();
    }
    for (let d = 0; d < 4; d++) {
      ctx.fillStyle = rng.chance(0.5) ? 'rgba(255,226,162,0.13)' : 'rgba(12,18,26,0.16)';
      ctx.beginPath(); ctx.arc(px + rng.range(5, ts - 6), py + rng.range(5, ts - 6), rng.range(1.1, 2.9), 0, 6.283); ctx.fill();
    }
    if (rng.chance(0.42)) { ctx.fillStyle = 'rgba(176,250,255,0.42)'; ctx.fillRect(px + rng.range(6, ts - 8), py + rng.range(6, ts - 8), 2, 2); }
    const nW = y > 0 && tiles[idx - w] === W, sW = y < h - 1 && tiles[idx + w] === W, wW = x > 0 && tiles[idx - 1] === W, eW = x < w - 1 && tiles[idx + 1] === W;
    if (nW) ao(px, py, px, py + 13, px, py, ts, 13, 0.66);
    if (wW) ao(px, py, px + 9, py, px, py, 9, ts, 0.44);
    if (eW) ao(px + ts, py, px + ts - 6, py, px + ts - 6, py, 6, ts, 0.30);
    if (sW) ao(px, py + ts, px, py + ts - 5, px, py + ts - 5, ts, 5, 0.28);

    const dead = dd[idx] || 0;
    if (dead > 0 && dead <= 3) {
      const k = dead === 1 ? 1 : (dead === 2 ? 0.68 : 0.38);
      for (let p = 0; p < (dead === 1 ? 8 : 4); p++) {
        ctx.fillStyle = `rgba(18,28,42,${(0.68 * k).toFixed(2)})`;
        ctx.beginPath(); ctx.ellipse(px + rng.range(6, ts - 8), py + rng.range(6, ts - 8), rng.range(2.2, 4.6), rng.range(1.6, 3.2), rng.range(0, 3), 0, 6.283); ctx.fill();
      }
      ctx.strokeStyle = `rgba(210,244,255,${(0.52 * k).toFixed(2)})`; ctx.lineWidth = 1.15;
      const sp = Math.round(ts * 0.4), web = (cx, cy, sx, sy) => {
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + sx * sp, cy); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy + sy * sp);
        ctx.moveTo(cx, cy); ctx.lineTo(cx + sx * sp * 0.76, cy + sy * sp * 0.76);
        ctx.moveTo(cx + sx * sp * 0.45, cy); ctx.quadraticCurveTo(cx + sx * sp * 0.22, cy + sy * sp * 0.22, cx, cy + sy * sp * 0.45);
        ctx.moveTo(cx + sx * sp * 0.8, cy); ctx.quadraticCurveTo(cx + sx * sp * 0.4, cy + sy * sp * 0.4, cx, cy + sy * sp * 0.8); ctx.stroke();
      };
      if (nW && wW) web(px + 1, py + 1, 1, 1); if (nW && eW) web(px + ts - 1, py + 1, -1, 1);
      if (sW && wW) web(px + 1, py + ts - 1, 1, -1); if (sW && eW) web(px + ts - 1, py + ts - 1, -1, -1);
    }
  }
  return cv;
}

function buildWallCache(m) {
  const { width: w, height: h, tileSize: ts, tiles, seed } = m, { TILE, PALETTE: P } = window.SW.CONFIG;
  const rng = window.SW.RNG.createSeededRandom(seed ^ 0x773311), cv = makeOffscreenCanvas(w * ts, h * ts), ctx = cv.getContext('2d');
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const idx = y * w + x; if (tiles[idx] !== TILE.WALL) continue;
    const px = x * ts, py = y * ts, v = rng.int(-5, 6);
    const sO = y < h - 1 && tiles[idx + w] !== TILE.WALL, nO = y > 0 && tiles[idx - w] !== TILE.WALL;
    const wO = x > 0 && tiles[idx - 1] !== TILE.WALL, eO = x < w - 1 && tiles[idx + 1] !== TILE.WALL;
    const fh = sO ? Math.max(11, Math.round(ts * 0.28)) : 0, topH = ts - fh;
    ctx.fillStyle = `rgb(${17 + v},${40 + v},${62 + v})`; ctx.fillRect(px, py, ts, topH);
    ctx.fillStyle = 'rgba(130,224,248,0.07)'; ctx.fillRect(px + 3, py + 3, ts - 6, Math.max(4, topH - 6));
    ctx.strokeStyle = 'rgba(6,14,24,0.42)'; ctx.lineWidth = 1;
    const my = py + Math.round(topH * 0.52), jx = px + Math.round(ts * ((x + y) % 2 ? 0.64 : 0.38));
    ctx.beginPath(); ctx.moveTo(px + 1, my); ctx.lineTo(px + ts - 1, my); ctx.moveTo(jx, py + 1); ctx.lineTo(jx, my); ctx.stroke();
    if (rng.chance(0.52)) {
      ctx.strokeStyle = 'rgba(122,236,250,0.18)'; ctx.lineWidth = 1.2; ctx.beginPath();
      ctx.moveTo(px + rng.range(5, ts * 0.44), py + rng.range(4, topH * 0.48));
      ctx.lineTo(px + rng.range(ts * 0.52, ts - 5), py + rng.range(topH * 0.5, Math.max(6, topH - 4))); ctx.stroke();
    }
    for (let d = 0; d < 2; d++) {
      ctx.fillStyle = rng.chance(0.5) ? 'rgba(6,14,24,0.34)' : 'rgba(92,174,208,0.14)';
      ctx.fillRect(px + rng.range(4, ts - 10), py + rng.range(4, Math.max(6, topH - 8)), rng.range(5, 11), rng.range(3, 6));
    }
    if (sO) {
      const fy = py + topH, cg = ctx.createLinearGradient(px, fy, px, py + ts);
      cg.addColorStop(0, '#0c1f31'); cg.addColorStop(1, '#06101b'); ctx.fillStyle = cg; ctx.fillRect(px, fy, ts, fh);
      ctx.fillStyle = 'rgba(116,232,247,0.16)'; [0.24, 0.54, 0.8].forEach((r) => ctx.fillRect(px + Math.round(ts * r), fy + 3, 1.5, fh - 4));
      ctx.fillStyle = P.crystalRim; ctx.fillRect(px, fy, ts, 3.2);
      ctx.fillStyle = 'rgba(196,252,255,0.52)'; ctx.fillRect(px, fy, ts, 1.2);
      ctx.fillStyle = 'rgba(116,232,247,0.24)'; ctx.fillRect(px, fy + 3.2, ts, 3.2);
      if (rng.chance(0.62)) drawCrystalCluster(ctx, px + rng.range(10, ts - 10), fy + 1.5, rng.range(-0.18, 0.18), rng.range(0.75, 1.15), P.crystalBright, P.crystalRim);
    }
    ctx.fillStyle = P.crystalRim; if (nO) { ctx.fillRect(px, py, ts, 3); if (rng.chance(0.4)) drawCrystalCluster(ctx, px + rng.range(10, ts - 10), py + 2.5, Math.PI, 0.72, P.crystalBright, P.crystalRim); }
    ctx.fillStyle = P.crystalRim; if (wO) { ctx.fillRect(px, py, 3, ts); if (rng.chance(0.36)) drawCrystalCluster(ctx, px + 2.5, py + rng.range(10, Math.max(12, topH - 6)), -1.57, 0.68, P.crystalBright, P.crystalRim); }
    ctx.fillStyle = P.crystalRim; if (eO) { ctx.fillRect(px + ts - 3, py, 3, ts); if (rng.chance(0.36)) drawCrystalCluster(ctx, px + ts - 2.5, py + rng.range(10, Math.max(12, topH - 6)), 1.57, 0.68, P.crystalBright, P.crystalRim); }
  }
  return cv;
}

function ensureMazeCaches(m) {
  const key = `${m.depth}:${m.seed}:${m.width}x${m.height}:${m.tileSize}`;
  if (cachedMazeKey !== key || !cachedFloorCanvas || !cachedWallCanvas) { cachedMazeKey = key; cachedFloorCanvas = buildFloorCache(m); cachedWallCanvas = buildWallCache(m); }
  return { floorCanvas: cachedFloorCanvas, wallCanvas: cachedWallCanvas };
}

function buildParchmentSurface(w, h, seed, isFull) {
  const { PALETTE: P, GAMEPLAY: G } = window.SW.CONFIG, rng = window.SW.RNG.createSeededRandom(seed);
  const cv = makeOffscreenCanvas(w, h), ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(w * 0.5, h * 0.45, w * 0.1, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
  g.addColorStop(0, '#f5edd8'); g.addColorStop(0.68, P.parchmentBase); g.addColorStop(1, '#c4ae86');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(110,86,56,0.11)'; ctx.lineWidth = 1;
  for (let gx = 28; gx < w; gx += 32) { ctx.beginPath(); ctx.moveTo(gx, 10); ctx.lineTo(gx, h - 10); ctx.stroke(); }
  for (let gy = 28; gy < h; gy += 32) { ctx.beginPath(); ctx.moveTo(10, gy); ctx.lineTo(w - 10, gy); ctx.stroke(); }
  for (let i = 0; i < Math.floor((w * h) / 560); i++) {
    ctx.fillStyle = rng.chance(0.5) ? 'rgba(92,68,42,0.085)' : 'rgba(255,250,236,0.15)';
    ctx.fillRect(rng.range(8, w - 8), rng.range(8, h - 8), rng.range(1, 3), rng.range(1, 2.5));
  }
  ctx.save(); ctx.translate(w - 46, isFull ? h - 108 : 100);
  ctx.strokeStyle = 'rgba(94,71,43,0.24)'; ctx.fillStyle = 'rgba(94,71,43,0.16)'; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.arc(0, 0, 20, 0, 6.283); ctx.stroke();
  for (let i = 0; i < 4; i++) { ctx.rotate(1.5708); ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(4, -5); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill(); }
  ctx.fillStyle = 'rgba(84,60,34,0.36)'; ctx.font = `700 11px ${G.fontSerif}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('N', 0, -29); ctx.restore();
  ctx.strokeStyle = '#4e3c28'; ctx.lineWidth = 3.2; ctx.strokeRect(4, 4, w - 8, h - 8);
  ctx.strokeStyle = 'rgba(96,74,48,0.5)'; ctx.lineWidth = 1.1; ctx.strokeRect(10, 10, w - 20, h - 20);
  [[14, 14], [w - 14, 14], [14, h - 14], [w - 14, h - 14]].forEach(([rx, ry]) => {
    ctx.fillStyle = '#7e5f30'; ctx.beginPath(); ctx.arc(rx, ry, 4.4, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#f2d38a'; ctx.beginPath(); ctx.arc(rx - 1.1, ry - 1.1, 1.5, 0, 6.283); ctx.fill();
  });
  return cv;
}

function getParchmentCanvas(w, h, isFull) {
  if (isFull) { if (!cachedParchmentFullCanvas || cachedParchmentFullCanvas.width !== w || cachedParchmentFullCanvas.height !== h) cachedParchmentFullCanvas = buildParchmentSurface(w, h, 819201, true); return cachedParchmentFullCanvas; }
  if (!cachedParchmentCanvas || cachedParchmentCanvas.width !== w || cachedParchmentCanvas.height !== h) cachedParchmentCanvas = buildParchmentSurface(w, h, 409613, false);
  return cachedParchmentCanvas;
}

window.SW.CRYSTALS = { invalidateMazeCache, ensureMazeCaches, getParchmentCanvas };
