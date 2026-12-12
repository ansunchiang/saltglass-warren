/* Main 2D cavern viewport renderer: smooth camera, tiles, hazards, items, hover preview, Ila, and particles */
window.SW = window.SW || {};

function computeCameraTransform(st) {
  const { LAYOUT: L } = window.SW.CONFIG, { maze: m, camera: c } = st, ts = m.tileSize, ww = m.width * ts, wh = m.height * ts;
  const fit = Math.min((L.mazeW - 24) / ww, (L.mazeH - 24) / wh), z = (fit >= 0.88 && fit <= 1.24 ? fit : 1) * c.zoom;
  const vw = L.mazeW / z, vh = L.mazeH / z;
  const cx = ww <= vw ? ww * 0.5 : Math.max(vw * 0.5, Math.min(ww - vw * 0.5, c.x));
  const cy = wh <= vh ? wh * 0.5 : Math.max(vh * 0.5, Math.min(wh - vh * 0.5, c.y));
  const ox = L.mazeX + L.mazeW * 0.5 - cx * z + (c.shake > 0 ? Math.sin(st.elapsedTime * 68) * c.shake : 0);
  const oy = L.mazeY + L.mazeH * 0.5 - cy * z + (c.shake > 0 ? Math.cos(st.elapsedTime * 57) * c.shake : 0);
  return {
    zoom: z, originX: ox, originY: oy,
    startX: Math.max(0, Math.floor((cx - vw * 0.5) / ts) - 1), endX: Math.min(m.width - 1, Math.ceil((cx + vw * 0.5) / ts) + 1),
    startY: Math.max(0, Math.floor((cy - vh * 0.5) / ts) - 1), endY: Math.min(m.height - 1, Math.ceil((cy + vh * 0.5) / ts) + 1),
    worldToScreen: (wx, wy) => ({ x: ox + wx * z, y: oy + wy * z }),
    screenToTile: (sx, sy) => ({ x: Math.floor((sx - ox) / (ts * z)), y: Math.floor((sy - oy) / (ts * z)) }),
  };
}

function updateCameraFollow(st, dt) {
  const { maze: m, player: p, camera: c } = st, ts = m.tileSize, k = 1 - Math.exp(-dt * 11);
  c.x += ((p.renderX + 0.5) * ts - c.x) * k; c.y += ((p.renderY + 0.5) * ts - c.y) * k;
  c.zoom += (c.targetZoom - c.zoom) * (1 - Math.exp(-dt * 10));
}

function drawFloorFeatures(ctx, st, ts) {
  const { maze: m, fog, elapsedTime: t } = st, { PALETTE: P, GAMEPLAY: G } = window.SW.CONFIG;
  const dot = (x, y, r, f, s, lw) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); if (f) { ctx.fillStyle = f; ctx.fill(); } if (s) { ctx.strokeStyle = s; ctx.lineWidth = lw || 2; ctx.stroke(); } };
  const sx = m.start.x * ts, sy = m.start.y * ts;
  ctx.fillStyle = '#1b2c3d'; ctx.fillRect(sx + 5, sy + 5, ts - 10, ts - 10);
  ctx.strokeStyle = '#7ec4de'; ctx.lineWidth = 1.6; ctx.strokeRect(sx + 5, sy + 5, ts - 10, ts - 10);
  for (let i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? '#213548' : '#2b445c'; ctx.fillRect(sx + 7, sy + 9 + i * ((ts - 18) / 3.4), ts - 14, 3); }

  m.crackedWalls.forEach((cw) => {
    if (!cw.broken) return;
    const bx = cw.x * ts, by = cw.y * ts;
    ctx.fillStyle = 'rgba(20,32,46,0.72)';
    [[7, 9, 5, 3], [ts - 11, 8, 5, 4], [10, ts - 11, 6, 3], [ts - 10, ts - 10, 4, 4]].forEach(([ox, oy, rw, rh]) => ctx.fillRect(bx + ox, by + oy, rw, rh));
    ctx.fillStyle = 'rgba(255,198,112,0.45)'; ctx.fillRect(bx + 11, by + 11, 3, 2); ctx.fillRect(bx + ts - 13, by + ts - 12, 3, 2);
  });

  const tail = Math.min(12, st.trail.length - 1);
  for (let i = 0; i < tail; i++) {
    const pt = st.trail[st.trail.length - 2 - i]; if (!pt || pt.breakBefore) break;
    dot((pt.x + 0.5) * ts, (pt.y + 0.5) * ts, 3.2 - i * 0.14, `rgba(255,224,146,${((1 - i / tail) * 0.34).toFixed(2)})`);
  }

  ctx.save(); ctx.translate((m.exit.x + 0.5) * ts, (m.exit.y + 0.5) * ts);
  dot(0, 0, ts * 0.44, '#6c4916'); dot(0, 0, ts * 0.35, '#fff6cc', '#ffbe38', 2.6);
  ctx.strokeStyle = '#ff9c1a'; ctx.lineWidth = 2.2; ctx.rotate(t * 0.65);
  for (let i = 0; i < 8; i++) { ctx.rotate(0.7854); ctx.beginPath(); ctx.moveTo(ts * 0.18, 0); ctx.lineTo(ts * 0.42, 0); ctx.stroke(); }
  ctx.restore();

  m.chutes.forEach((ch) => {
    if (!fog.explored[ch.idx]) return;
    ctx.save(); ctx.translate((ch.x + 0.5) * ts, (ch.y + 0.5) * ts); ctx.rotate(Math.atan2(ch.dy, ch.dx));
    ctx.fillStyle = 'rgba(20,136,172,0.52)'; ctx.strokeStyle = 'rgba(130,238,255,0.65)'; ctx.lineWidth = 1.6;
    ctx.fillRect(-ts * 0.44, -ts * 0.38, ts * 0.88, ts * 0.76); ctx.strokeRect(-ts * 0.44, -ts * 0.38, ts * 0.88, ts * 0.76);
    ctx.strokeStyle = P.chuteCyan; ctx.lineWidth = 2.8;
    const sh = (((t * 1.9) % 1) * 9 - 4.5) * 0.65;
    for (let k = -1; k <= 1; k++) { const ox = k * 9 + sh; ctx.beginPath(); ctx.moveTo(ox - 5, -9); ctx.lineTo(ox + 5, 0); ctx.lineTo(ox - 5, 9); ctx.stroke(); }
    ctx.restore();
  });

  m.runes.forEach((r) => {
    if (!fog.explored[r.idx]) return;
    ctx.save(); ctx.translate((r.x + 0.5) * ts, (r.y + 0.5) * ts);
    dot(0, 0, ts * 0.4, 'rgba(132,74,235,0.38)');
    ctx.strokeStyle = P.runeViolet; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(0, 0, ts * 0.35, t * 1.4, t * 1.4 + 4.9); ctx.stroke();
    ctx.fillStyle = P.runeCore; ctx.font = `700 18px ${G.fontSerif}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(r.label, 0, 1);
    ctx.restore();
  });

  m.levers.forEach((lv) => {
    if (!fog.explored[lv.idx]) return;
    const tilt = (st.sliding.animProgress - 0.5) * 1.15, hx = Math.sin(tilt) * ts * 0.36, hy = 4 - Math.cos(tilt) * ts * 0.36;
    ctx.save(); ctx.translate((lv.x + 0.5) * ts, (lv.y + 0.5) * ts);
    dot(0, 4, ts * 0.3, '#382a18', P.leverBrass, 2.2);
    ctx.strokeStyle = '#ffe28e'; ctx.lineWidth = 4.2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(hx, hy); ctx.stroke();
    dot(hx, hy, 6, st.sliding.leverState ? '#48b8f0' : '#ff9f43', '#fff5d0', 1.5); ctx.restore();
  });

  ctx.save(); ctx.lineCap = 'round';
  Object.keys(st.chalks).forEach((k) => {
    const ch = st.chalks[k], cx = (ch.x + 0.5) * ts, cy = (ch.y + 0.5) * ts;
    ctx.beginPath(); ctx.moveTo(cx - 8, cy - 8); ctx.lineTo(cx + 8, cy + 8); ctx.moveTo(cx + 8, cy - 8); ctx.lineTo(cx - 8, cy + 8);
    ctx.strokeStyle = 'rgba(245,240,196,0.28)'; ctx.lineWidth = 7; ctx.stroke();
    ctx.strokeStyle = P.chalkGlow; ctx.lineWidth = 3.2; ctx.stroke();
  });
  ctx.restore();

  if (st.hintTimer > 0 && st.hintPath.length) {
    const a = Math.min(1, st.hintTimer);
    st.hintPath.forEach((h, i) => dot((h.x + 0.5) * ts, (h.y + 0.5) * ts, 5.2 + Math.sin(t * 7 - i * 0.7) * 2, `rgba(120,244,255,${(0.88 * a).toFixed(2)})`));
  }
  if (st.hoverPath && st.hoverPath.length && st.mode === 'playing' && !st.paused) {
    ctx.save(); ctx.strokeStyle = 'rgba(255,224,128,0.86)'; ctx.lineWidth = 3; ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.moveTo((st.player.renderX + 0.5) * ts, (st.player.renderY + 0.5) * ts);
    st.hoverPath.forEach((p) => ctx.lineTo((p.x + 0.5) * ts, (p.y + 0.5) * ts));
    ctx.stroke(); ctx.setLineDash([]);
    const last = st.hoverPath[st.hoverPath.length - 1]; dot((last.x + 0.5) * ts, (last.y + 0.5) * ts, 5.5, 'rgba(255,228,138,0.96)'); ctx.restore();
  }
}

function drawDynamicWallsAndItems(ctx, st, ts) {
  const { maze: m, fog, player: p, sliding: sl, elapsedTime: t } = st, { TILE, KEY_COLORS: KC, PALETTE: P } = window.SW.CONFIG;

  m.crackedWalls.forEach((cw, i) => {
    if (cw.broken) return;
    const px = cw.x * ts, py = cw.y * ts, adj = Math.abs(cw.x - p.x) + Math.abs(cw.y - p.y) === 1, pulse = 0.78 + Math.sin(t * 5.2 + i * 1.3) * 0.22;
    ctx.fillStyle = '#24222c'; ctx.fillRect(px, py, ts, ts); ctx.fillStyle = '#131620'; ctx.fillRect(px, py + ts - 11, ts, 11);
    ctx.strokeStyle = 'rgba(255,162,66,0.45)'; ctx.lineWidth = 1.4; ctx.strokeRect(px + 2, py + 2, ts - 4, ts - 12);
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(px + 5, py + 8); ctx.lineTo(px + ts * 0.44, py + ts * 0.42); ctx.lineTo(px + ts - 6, py + ts * 0.26);
    ctx.moveTo(px + ts * 0.44, py + ts * 0.42); ctx.lineTo(px + ts * 0.34, py + ts - 10); ctx.lineTo(px + ts - 8, py + ts - 13);
    ctx.strokeStyle = `rgba(255,136,36,${(0.55 * pulse).toFixed(2)})`; ctx.lineWidth = 6.2; ctx.stroke();
    ctx.strokeStyle = adj && p.pickaxeCharges > 0 ? '#fff2b0' : '#ffcf7a'; ctx.lineWidth = adj ? 2.8 : 2.1; ctx.stroke(); ctx.restore();
    if (adj && p.pickaxeCharges > 0) {
      ctx.strokeStyle = `rgba(255,228,122,${(0.76 + Math.sin(t * 8) * 0.24).toFixed(2)})`; ctx.lineWidth = 2.6; ctx.strokeRect(px + 2, py + 2, ts - 4, ts - 4);
      // Hovering golden pickaxe strike badge signals interactive seam-cutting
      const bx = px + ts - 11, by = py + 11;
      ctx.fillStyle = 'rgba(14,22,34,0.92)'; ctx.strokeStyle = '#ffda6b'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(bx, by, 9, 0, 6.283); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#c89a5b'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(bx - 4, by + 4); ctx.lineTo(bx + 3, by - 3); ctx.stroke();
      ctx.strokeStyle = '#ffe384'; ctx.lineWidth = 2.1; ctx.beginPath(); ctx.moveTo(bx - 2, by - 5); ctx.quadraticCurveTo(bx + 3, by - 4, bx + 5, by + 1); ctx.stroke();
    }
  });

  m.gates.forEach((g) => {
    if (g.opened) return;
    const mc = KC[g.color] || KC[0], px = g.x * ts, py = g.y * ts;
    ctx.fillStyle = mc.fill; ctx.globalAlpha = 0.26; ctx.fillRect(px - 2, py - 2, ts + 4, ts + 4); ctx.globalAlpha = 1;
    ctx.fillStyle = '#111b28'; ctx.fillRect(px + 2, py + 2, ts - 4, ts - 4);
    ctx.strokeStyle = mc.fill; ctx.lineWidth = 3.4; ctx.strokeRect(px + 4, py + 4, ts - 8, ts - 8);
    ctx.strokeStyle = mc.glow; ctx.lineWidth = 2.2;
    for (let b = 1; b <= 3; b++) { ctx.beginPath(); ctx.moveTo(px + (ts / 4) * b, py + 5); ctx.lineTo(px + (ts / 4) * b, py + ts - 5); ctx.stroke(); }
    ctx.fillStyle = mc.fill; ctx.strokeStyle = '#fff5f8'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(px + ts * 0.5, py + ts * 0.18); ctx.lineTo(px + ts * 0.78, py + ts * 0.5); ctx.lineTo(px + ts * 0.5, py + ts * 0.82); ctx.lineTo(px + ts * 0.22, py + ts * 0.5); ctx.closePath(); ctx.fill(); ctx.stroke();
  });

  m.bulkheads.forEach((bh) => {
    const isA = bh.type === TILE.BULKHEAD_A, cl = isA ? (1 - sl.animProgress) : sl.animProgress, px = bh.x * ts, py = bh.y * ts;
    ctx.strokeStyle = 'rgba(208,182,134,0.42)'; ctx.lineWidth = 2; ctx.strokeRect(px + 4, py + 4, ts - 8, ts - 8);
    if (cl > 0.04) {
      const sp = ((ts - 4) * 0.5) * cl;
      ctx.fillStyle = '#1b2b3d'; ctx.fillRect(px + 2, py + 2, sp, ts - 4); ctx.fillRect(px + ts - 2 - sp, py + 2, sp, ts - 4);
      ctx.fillStyle = isA ? P.bulkheadA : P.bulkheadB;
      ctx.fillRect(px + 2 + Math.max(0, sp - 4.5), py + 4, Math.min(4.5, sp), ts - 8); ctx.fillRect(px + ts - 2 - sp, py + 4, Math.min(4.5, sp), ts - 8);
    }
  });

  m.keys.forEach((k, i) => {
    if (k.collected || !fog.explored[k.idx]) return;
    const mc = KC[k.color] || KC[0];
    ctx.save(); ctx.translate((k.x + 0.5) * ts, (k.y + 0.5) * ts + Math.sin(t * 3.8 + i) * 3);
    ctx.fillStyle = mc.glow; ctx.globalAlpha = 0.52; ctx.beginPath(); ctx.arc(0, 0, ts * 0.44, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1;
    ctx.strokeStyle = mc.fill; ctx.fillStyle = mc.glow; ctx.lineWidth = 3.8; ctx.beginPath(); ctx.arc(-7.5, 0, 8, 0, 6.283); ctx.fill(); ctx.stroke();
    ctx.fillStyle = mc.ink; ctx.beginPath(); ctx.arc(-7.5, 0, 3.2, 0, 6.283); ctx.fill();
    ctx.strokeStyle = mc.glow; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0.5, 0); ctx.lineTo(16.5, 0); ctx.lineTo(16.5, 7.5); ctx.moveTo(10.5, 0); ctx.lineTo(10.5, 6.5); ctx.stroke(); ctx.restore();
  });

  m.flasks.forEach((fl, i) => {
    if (fl.collected || !fog.explored[fl.idx]) return;
    ctx.save(); ctx.translate((fl.x + 0.5) * ts, (fl.y + 0.5) * ts + Math.sin(t * 3.2 + i * 1.4) * 2.5);
    ctx.fillStyle = 'rgba(255,198,72,0.36)'; ctx.beginPath(); ctx.arc(0, 1, ts * 0.36, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#e88b1c'; ctx.strokeStyle = '#ffecaa'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(0, 3, 9, 0, 6.283); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffcf5c'; ctx.beginPath(); ctx.arc(0, 4.5, 6.2, 0, Math.PI); ctx.fill();
    ctx.fillStyle = '#d9a44a'; ctx.fillRect(-3.4, -10, 6.8, 5.5);
    ctx.fillStyle = '#fffce4'; ctx.beginPath(); ctx.arc(-3, 0.5, 2.5, 0, 6.283); ctx.fill(); ctx.restore();
  });
}

function drawRisingBrineOverlay(ctx, st, ts) {
  const { brine: br, maze: m, player: p } = st;
  if (!br || !br.enabled) return;
  const topY = br.row * ts, ww = m.width * ts, wh = m.height * ts; if (topY >= wh) return;
  const segs = Math.max(28, m.width * 2), wy = (wx) => topY + Math.sin(wx * 0.048 + br.wavePhase) * 3.6 + Math.cos(wx * 0.095 - br.wavePhase * 1.35) * 1.9;

  ctx.save(); ctx.beginPath(); ctx.moveTo(0, wh); ctx.lineTo(0, topY);
  for (let s = 0; s <= segs; s++) { const wx = (s / segs) * ww; ctx.lineTo(wx, wy(wx)); }
  ctx.lineTo(ww, wh); ctx.closePath();
  const g = ctx.createLinearGradient(0, topY, 0, wh);
  g.addColorStop(0, 'rgba(66,224,248,0.62)'); g.addColorStop(0.24, 'rgba(22,152,184,0.62)'); g.addColorStop(1, 'rgba(8,84,116,0.72)');
  ctx.fillStyle = g; ctx.fill();

  const crest = (off, col, lw) => { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); for (let s = 0; s <= segs; s++) { const wx = (s / segs) * ww; if (s === 0) ctx.moveTo(wx, wy(wx) + off); else ctx.lineTo(wx, wy(wx) + off); } ctx.stroke(); };
  crest(2, 'rgba(130,244,255,0.48)', 8.5); crest(0, 'rgba(234,255,255,0.98)', 3.4);
  ctx.fillStyle = 'rgba(235,255,255,0.88)';
  for (let wx = 14; wx < ww - 14; wx += 36) {
    const sy = wy(wx) + 5 + Math.sin(wx * 0.2 + br.wavePhase) * 2.5;
    ctx.beginPath(); ctx.arc(wx, sy, 2.2, 0, 6.283); ctx.fill();
  }

  ctx.strokeStyle = 'rgba(196,252,255,0.22)'; ctx.lineWidth = 1.8;
  for (let row = topY + 26, r = 0; row < wh - 12; row += 34, r++) {
    ctx.beginPath();
    for (let wx = 0; wx <= ww; wx += 18) { const y = row + Math.sin(wx * 0.032 + br.wavePhase * 0.8 + r * 1.7) * 4.5 + Math.cos(wx * 0.068 - r) * 2; if (wx === 0) ctx.moveTo(wx, y); else ctx.lineTo(wx, y); }
    ctx.stroke();
  }
  if (window.SW.BRINE.isCellFlooded(st, p.y)) {
    const px = (p.renderX + 0.5) * ts, py = (p.renderY + 0.5) * ts;
    for (let r = 0; r < 2; r++) {
      const rp = (br.wavePhase * 0.32 + r * 0.5) % 1;
      ctx.strokeStyle = `rgba(214,254,255,${((1 - rp) * 0.86).toFixed(2)})`; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.ellipse(px, py + 4, ts * (0.28 + rp * 0.58), ts * (0.18 + rp * 0.38), 0, 0, 6.283); ctx.stroke();
    }
  }
  ctx.restore();
}

function drawPlayerIla(ctx, st, ts) {
  const { player: p, elapsedTime: t } = st, bs = p.bumpTimer > 0 ? p.bumpTimer / 0.13 : 0, fx = p.facingX || 0, fy = p.facingY || 0;
  ctx.save(); ctx.translate((p.renderX + 0.5) * ts + p.bumpX * bs, (p.renderY + 0.5) * ts + p.bumpY * bs - p.strideBob * 3.4);
  ctx.fillStyle = 'rgba(3,8,15,0.62)'; ctx.beginPath(); ctx.ellipse(0, 11, ts * 0.3, ts * 0.15, 0, 0, 6.283); ctx.fill();
  if (p.warpFlash > 0) { ctx.strokeStyle = `rgba(218,180,255,${p.warpFlash.toFixed(2)})`; ctx.lineWidth = 3.2; ctx.beginPath(); ctx.arc(0, 0, ts * (0.42 + (1 - p.warpFlash) * 0.65), 0, 6.283); ctx.stroke(); }
  ctx.fillStyle = '#173049'; ctx.strokeStyle = '#e8aa54'; ctx.lineWidth = 2.8; ctx.beginPath(); ctx.ellipse(-fx * 2.5, 2.5 - fy * 2, ts * 0.32, ts * 0.28, 0, 0, 6.283); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#2d5375'; ctx.beginPath(); ctx.arc(0, 0, ts * 0.23, 0, 6.283); ctx.fill();
  ctx.fillStyle = '#fbf0d4'; ctx.strokeStyle = '#cc8a3a'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(fx * 1.6, -2.5 + fy * 1.3, ts * 0.155, 0, 6.283); ctx.fill(); ctx.stroke();
  const lx = fx * ts * 0.33, ly = fy * ts * 0.33 + Math.sin(t * 6.2) * 1.3;
  ctx.strokeStyle = '#e8b35a'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(fx * 6, fy * 6); ctx.lineTo(lx, ly); ctx.stroke();
  ctx.fillStyle = 'rgba(255,224,118,0.38)'; ctx.beginPath(); ctx.arc(lx, ly, 12.5, 0, 6.283); ctx.fill();
  ctx.fillStyle = '#5a3a14'; ctx.strokeStyle = '#ffea94'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(lx, ly, 7.6, 0, 6.283); ctx.fill(); ctx.stroke();
  ctx.fillStyle = p.oil > 25 ? '#fffde6' : '#ff8c3a'; ctx.beginPath(); ctx.arc(lx, ly, 4.5, 0, 6.283); ctx.fill(); ctx.restore();
}

function drawParticlesAndMotes(ctx, st, ts) {
  const { fog, elapsedTime: t, maze: m } = st;
  st.ambientMotes.forEach((a) => {
    const tx = Math.floor(a.x), ty = Math.floor(a.y);
    if (tx < 0 || ty < 0 || tx >= m.width || ty >= m.height || !fog.visible[ty * m.width + tx]) return;
    const al = (0.3 + Math.sin(t * 2.5 + a.phase) * 0.18).toFixed(2);
    ctx.fillStyle = a.warm ? `rgba(255,230,156,${al})` : `rgba(156,246,255,${al})`; ctx.beginPath(); ctx.arc(a.x * ts, a.y * ts, a.size, 0, 6.283); ctx.fill();
  });
  st.particles.forEach((p) => { ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife)); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x * ts, p.y * ts, p.size, 0, 6.283); ctx.fill(); });
  ctx.globalAlpha = 1;
}

function renderMazeViewport(ctx, st) {
  const { LAYOUT: L, PALETTE: P, GAMEPLAY: G } = window.SW.CONFIG, ts = st.maze.tileSize;
  const caches = window.SW.CRYSTALS.ensureMazeCaches(st.maze), view = computeCameraTransform(st);
  ctx.save(); ctx.beginPath(); ctx.rect(L.mazeX, L.mazeY, L.mazeW, L.mazeH); ctx.clip();
  ctx.fillStyle = P.bgVoid; ctx.fillRect(L.mazeX, L.mazeY, L.mazeW, L.mazeH);
  ctx.save(); ctx.translate(view.originX, view.originY); ctx.scale(view.zoom, view.zoom);
  ctx.drawImage(caches.floorCanvas, 0, 0); drawFloorFeatures(ctx, st, ts); drawRisingBrineOverlay(ctx, st, ts);
  ctx.drawImage(caches.wallCanvas, 0, 0); drawDynamicWallsAndItems(ctx, st, ts); drawPlayerIla(ctx, st, ts);
  window.SW.LIGHT.drawFogAndLanternPass(ctx, st, view); drawParticlesAndMotes(ctx, st, ts); ctx.restore();

  if (st.hoverPath && st.hoverPath.length && st.hoverTile && st.mode === 'playing' && !st.paused) {
    const ep = view.worldToScreen((st.hoverTile.x + 0.5) * ts, (st.hoverTile.y + 0.5) * ts), lb = `${st.hoverPath.length} step${st.hoverPath.length === 1 ? '' : 's'}`;
    ctx.font = `700 18px ${G.fontSans}`;
    const w = ctx.measureText(lb).width + 18, bx = Math.max(L.mazeX + 10, Math.min(L.mazeX + L.mazeW - w - 10, ep.x - w * 0.5)), by = Math.max(L.mazeY + 10, ep.y - 44);
    ctx.fillStyle = 'rgba(11,20,31,0.94)'; ctx.strokeStyle = '#ffd15c'; ctx.lineWidth = 1.8; ctx.fillRect(bx, by, w, 26); ctx.strokeRect(bx, by, w, 26);
    ctx.fillStyle = '#fff2c4'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(lb, bx + w * 0.5, by + 13);
  }
  const oilLow = st.player.oil < 25 ? (25 - st.player.oil) / 25 : 0;
  const vig = ctx.createRadialGradient(L.mazeX + L.mazeW * 0.5, L.mazeY + L.mazeH * 0.5, L.mazeH * 0.36, L.mazeX + L.mazeW * 0.5, L.mazeY + L.mazeH * 0.5, L.mazeW * 0.66);
  vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, `rgba(4,8,14,${(0.36 + oilLow * 0.24 + (st.player.inDeadEndPocket ? 0.1 : 0)).toFixed(2)})`);
  ctx.fillStyle = vig; ctx.fillRect(L.mazeX, L.mazeY, L.mazeW, L.mazeH);
  if (st.player.oil < 25 && st.mode === 'playing') { ctx.strokeStyle = `rgba(255,108,48,${(0.3 + Math.sin(st.elapsedTime * 5.2) * 0.16).toFixed(2)})`; ctx.lineWidth = 6; ctx.strokeRect(L.mazeX + 3, L.mazeY + 3, L.mazeW - 6, L.mazeH - 6); }
  window.SW.LIGHT.drawExitEdgeArrow(ctx, st, view.worldToScreen); ctx.restore(); return view;
}

window.SW.RENDER_MAZE = { computeCameraTransform, updateCameraFollow, renderMazeViewport };
