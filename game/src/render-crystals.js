/* Seeded offscreen surface caching: basalt walls, crystal facets, ambient-occlusion floors, cobwebs, parchment */
window.SW = window.SW || {};

let cachedMazeKey = '', cachedFloorCanvas = null, cachedWallCanvas = null, cachedParchmentCanvas = null, cachedParchmentFullCanvas = null;

function invalidateMazeCache() { cachedMazeKey = ''; cachedFloorCanvas = null; cachedWallCanvas = null; }
function makeOffscreenCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

function buildFloorCache(maze) {
  const { width: w, height: h, tileSize: ts, tiles, deadEndDepth, seed } = maze;
  const W = window.SW.CONFIG.TILE.WALL, rng = window.SW.RNG.createSeededRandom(seed ^ 0x1a2b3c);
  const canvas = makeOffscreenCanvas(w * ts, h * ts), ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0b131d'; ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x; if (tiles[idx] === W) continue;
      const px = x * ts, py = y * ts, sh = rng.int(-7, 8);
      // Warm hand-dressed cavern sandstone/amber flagstones
      ctx.fillStyle = `rgb(${94 + sh},${77 + sh},${58 + Math.floor(sh * 0.7)})`;
      ctx.fillRect(px, py, ts, ts);
      ctx.strokeStyle = 'rgba(18, 22, 30, 0.45)'; ctx.lineWidth = 1.2; ctx.strokeRect(px + 0.6, py + 0.6, ts - 1.2, ts - 1.2);
      // Subtle flagstone cross-joint for hand-laid stone feel
      if (rng.chance(0.55)) {
        const split = Math.round(ts * rng.range(0.36, 0.64));
        ctx.strokeStyle = 'rgba(18, 22, 30, 0.25)'; ctx.lineWidth = 1;
        ctx.beginPath();
        if (rng.chance(0.5)) { ctx.moveTo(px + split, py + 2); ctx.lineTo(px + split, py + ts - 2); }
        else { ctx.moveTo(px + 2, py + split); ctx.lineTo(px + ts - 2, py + split); }
        ctx.stroke();
      }

      for (let d = 0; d < 4; d++) {
        ctx.fillStyle = rng.chance(0.5) ? 'rgba(248, 218, 158, 0.12)' : 'rgba(14, 18, 26, 0.14)';
        ctx.beginPath(); ctx.arc(px + rng.range(5, ts - 6), py + rng.range(5, ts - 6), rng.range(1.2, 3.2), 0, 6.283); ctx.fill();
      }
      if (rng.chance(0.38)) { ctx.fillStyle = 'rgba(166, 248, 255, 0.34)'; ctx.fillRect(px + rng.range(6, ts - 8), py + rng.range(6, ts - 8), 2, 2); }

      // Ambient occlusion drop shadows cast by adjacent basalt walls (adds rich recessed 2.5D depth)
      const nW = y > 0 && tiles[idx - w] === W, sW = y < h - 1 && tiles[idx + w] === W;
      const wW = x > 0 && tiles[idx - 1] === W, eW = x < w - 1 && tiles[idx + 1] === W;
      if (nW) {
        const g = ctx.createLinearGradient(px, py, px, py + 11);
        g.addColorStop(0, 'rgba(6, 12, 20, 0.56)'); g.addColorStop(1, 'rgba(6, 12, 20, 0)');
        ctx.fillStyle = g; ctx.fillRect(px, py, ts, 11);
      }
      if (wW) {
        const g = ctx.createLinearGradient(px, py, px + 8, py);
        g.addColorStop(0, 'rgba(6, 12, 20, 0.38)'); g.addColorStop(1, 'rgba(6, 12, 20, 0)');
        ctx.fillStyle = g; ctx.fillRect(px, py, 8, ts);
      }

      // Dead-end visual foreshadowing: rubble pebbles & crystalline cobwebs thicken near cul-de-sac tips
      const dead = deadEndDepth[idx] || 0;
      if (dead > 0 && dead <= 3) {
        const k = dead === 1 ? 1.0 : (dead === 2 ? 0.65 : 0.36);
        for (let p = 0; p < (dead === 1 ? 7 : 3); p++) {
          ctx.fillStyle = `rgba(20, 30, 42, ${(0.62 * k).toFixed(2)})`;
          ctx.beginPath(); ctx.ellipse(px + rng.range(6, ts - 8), py + rng.range(6, ts - 8), rng.range(2, 4.4), rng.range(1.6, 3.2), rng.range(0, 3), 0, 6.283); ctx.fill();
        }
        ctx.strokeStyle = `rgba(204, 240, 250, ${(0.46 * k).toFixed(2)})`; ctx.lineWidth = 1.1;
        const sp = Math.round(ts * 0.36);
        const web = (cx, cy, sx, sy) => {
          ctx.beginPath();
          ctx.moveTo(cx, cy); ctx.lineTo(cx + sx * sp, cy); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy + sy * sp);
          ctx.moveTo(cx, cy); ctx.lineTo(cx + sx * sp * 0.72, cy + sy * sp * 0.72);
          ctx.moveTo(cx + sx * sp * 0.5, cy); ctx.quadraticCurveTo(cx + sx * sp * 0.25, cy + sy * sp * 0.25, cx, cy + sy * sp * 0.5);
          ctx.stroke();
        };
        if (nW && wW) web(px + 1, py + 1, 1, 1); if (nW && eW) web(px + ts - 1, py + 1, -1, 1);
        if (sW && wW) web(px + 1, py + ts - 1, 1, -1); if (sW && eW) web(px + ts - 1, py + ts - 1, -1, -1);
      }
    }
  }
  return canvas;
}

function buildWallCache(maze) {
  const { width: w, height: h, tileSize: ts, tiles, seed } = maze;
  const { TILE, PALETTE } = window.SW.CONFIG, rng = window.SW.RNG.createSeededRandom(seed ^ 0x773311);
  const canvas = makeOffscreenCanvas(w * ts, h * ts), ctx = canvas.getContext('2d');
  const prism = (cx, cy) => { ctx.fillStyle = PALETTE.crystalBright; ctx.beginPath(); ctx.moveTo(cx, cy - 4.4); ctx.lineTo(cx + 3.4, cy); ctx.lineTo(cx, cy + 4.4); ctx.lineTo(cx - 3.4, cy); ctx.closePath(); ctx.fill(); };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x; if (tiles[idx] !== TILE.WALL) continue;
      const px = x * ts, py = y * ts, v = rng.int(-5, 6);
      const sO = y < h - 1 && tiles[idx + w] !== TILE.WALL, nO = y > 0 && tiles[idx - w] !== TILE.WALL;
      const wO = x > 0 && tiles[idx - 1] !== TILE.WALL, eO = x < w - 1 && tiles[idx + 1] !== TILE.WALL;

      ctx.fillStyle = `rgb(${18 + v},${43 + v},${66 + v})`; ctx.fillRect(px, py, ts, ts);
      // Hand-sculpted basalt top bevel and diagonal crystal cleavage facets
      const topH = sO ? ts - Math.max(10, Math.round(ts * 0.25)) : ts;
      ctx.fillStyle = 'rgba(130, 224, 248, 0.06)'; ctx.fillRect(px + 3, py + 3, ts - 6, Math.max(4, topH - 6));
      if (rng.chance(0.45)) {
        ctx.strokeStyle = 'rgba(116, 232, 247, 0.14)'; ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px + rng.range(5, ts * 0.45), py + rng.range(4, topH * 0.5));
        ctx.lineTo(px + rng.range(ts * 0.5, ts - 5), py + rng.range(topH * 0.45, topH - 4));
        ctx.stroke();
      }
      for (let d = 0; d < 3; d++) {
        ctx.fillStyle = rng.chance(0.5) ? 'rgba(7, 15, 25, 0.30)' : 'rgba(84, 162, 196, 0.14)';
        ctx.fillRect(px + rng.range(4, ts - 10), py + rng.range(4, Math.max(6, topH - 8)), rng.range(4, 10), rng.range(3, 6));
      }

      if (sO) {
        const fh = Math.max(10, Math.round(ts * 0.25)), fy = py + ts - fh;
        ctx.fillStyle = '#091522'; ctx.fillRect(px, fy, ts, fh);
        ctx.fillStyle = PALETTE.crystalRim; ctx.fillRect(px, fy, ts, 3.2);
        ctx.fillStyle = 'rgba(126, 242, 255, 0.3)'; ctx.fillRect(px, fy + 3.2, ts, 3);
        ctx.fillStyle = 'rgba(126, 242, 255, 0.18)'; ctx.fillRect(px + Math.round(ts * 0.28), fy + 2, 1.5, fh - 3); ctx.fillRect(px + Math.round(ts * 0.72), fy + 2, 1.5, fh - 3);
        if (rng.chance(0.55)) prism(px + rng.range(8, ts - 8), fy);
      }
      ctx.fillStyle = PALETTE.crystalRim;
      if (nO) { ctx.fillRect(px, py, ts, 3); if (rng.chance(0.38)) prism(px + rng.range(8, ts - 8), py + 2); }
      if (wO) { ctx.fillRect(px, py, 3, ts); if (rng.chance(0.38)) prism(px + 2, py + rng.range(8, ts - 10)); }
      if (eO) { ctx.fillRect(px + ts - 3, py, 3, ts); if (rng.chance(0.38)) prism(px + ts - 2, py + rng.range(8, ts - 10)); }
    }
  }
  return canvas;
}

function ensureMazeCaches(maze) {
  const key = `${maze.depth}:${maze.seed}:${maze.width}x${maze.height}:${maze.tileSize}`;
  if (cachedMazeKey !== key || !cachedFloorCanvas || !cachedWallCanvas) {
    cachedMazeKey = key; cachedFloorCanvas = buildFloorCache(maze); cachedWallCanvas = buildWallCache(maze);
  }
  return { floorCanvas: cachedFloorCanvas, wallCanvas: cachedWallCanvas };
}

function buildParchmentSurface(w, h, seed) {
  const { PALETTE } = window.SW.CONFIG, rng = window.SW.RNG.createSeededRandom(seed);
  const canvas = makeOffscreenCanvas(w, h), ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(w * 0.5, h * 0.46, w * 0.12, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
  g.addColorStop(0, '#f3ead4'); g.addColorStop(0.7, PALETTE.parchmentBase); g.addColorStop(1, PALETTE.parchmentEdge);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(110, 92, 69, 0.11)'; ctx.lineWidth = 1;
  for (let gx = 28; gx < w; gx += 32) { ctx.beginPath(); ctx.moveTo(gx, 10); ctx.lineTo(gx, h - 10); ctx.stroke(); }
  for (let gy = 28; gy < h; gy += 32) { ctx.beginPath(); ctx.moveTo(10, gy); ctx.lineTo(w - 10, gy); ctx.stroke(); }
  for (let i = 0; i < Math.floor((w * h) / 540); i++) {
    ctx.fillStyle = rng.chance(0.5) ? 'rgba(92, 70, 44, 0.08)' : 'rgba(255, 250, 236, 0.14)';
    ctx.fillRect(rng.range(8, w - 8), rng.range(8, h - 8), rng.range(1, 3), rng.range(1, 2.5));
  }

  ctx.save(); ctx.translate(w - 54, h - 156);
  ctx.strokeStyle = 'rgba(94, 73, 47, 0.2)'; ctx.fillStyle = 'rgba(94, 73, 47, 0.13)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(0, 0, 24, 0, 6.283); ctx.stroke();
  for (let i = 0; i < 4; i++) { ctx.rotate(1.5708); ctx.beginPath(); ctx.moveTo(0, -28); ctx.lineTo(5, -6); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill(); }
  ctx.restore();

  ctx.strokeStyle = '#5c4932'; ctx.lineWidth = 3; ctx.strokeRect(5, 5, w - 10, h - 10);
  ctx.strokeStyle = 'rgba(92, 73, 50, 0.45)'; ctx.lineWidth = 1; ctx.strokeRect(10, 10, w - 20, h - 20);
  [[14, 14], [w - 14, 14], [14, h - 14], [w - 14, h - 14]].forEach(([rx, ry]) => {
    ctx.fillStyle = '#8d6c3a'; ctx.beginPath(); ctx.arc(rx, ry, 4, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#e7c67e'; ctx.beginPath(); ctx.arc(rx - 1, ry - 1, 1.4, 0, 6.283); ctx.fill();
  });
  return canvas;
}

function getParchmentCanvas(w, h, isFull) {
  if (isFull) {
    if (!cachedParchmentFullCanvas || cachedParchmentFullCanvas.width !== w || cachedParchmentFullCanvas.height !== h) cachedParchmentFullCanvas = buildParchmentSurface(w, h, 819201);
    return cachedParchmentFullCanvas;
  }
  if (!cachedParchmentCanvas || cachedParchmentCanvas.width !== w || cachedParchmentCanvas.height !== h) cachedParchmentCanvas = buildParchmentSurface(w, h, 409613);
  return cachedParchmentCanvas;
}

window.SW.CRYSTALS = { invalidateMazeCache, ensureMazeCaches, getParchmentCanvas };
