/* Main 2D cavern viewport renderer: smooth camera, tiles, hazards, items, hover preview, Ila, and particles */
window.SW = window.SW || {};

function computeCameraTransform(state) {
  const { LAYOUT } = window.SW.CONFIG;
  const { maze, camera } = state;
  const ts = maze.tileSize, worldW = maze.width * ts, worldH = maze.height * ts;
  const fit = Math.min((LAYOUT.mazeW - 24) / worldW, (LAYOUT.mazeH - 24) / worldH);
  const zoom = (fit >= 0.88 && fit <= 1.24 ? fit : 1.0) * camera.zoom;
  const viewW = LAYOUT.mazeW / zoom, viewH = LAYOUT.mazeH / zoom;

  const camX = worldW <= viewW ? worldW * 0.5 : Math.max(viewW * 0.5, Math.min(worldW - viewW * 0.5, camera.x));
  const camY = worldH <= viewH ? worldH * 0.5 : Math.max(viewH * 0.5, Math.min(worldH - viewH * 0.5, camera.y));
  const shX = camera.shake > 0 ? Math.sin(state.elapsedTime * 68) * camera.shake : 0;
  const shY = camera.shake > 0 ? Math.cos(state.elapsedTime * 57) * camera.shake : 0;
  const originX = LAYOUT.mazeX + LAYOUT.mazeW * 0.5 - camX * zoom + shX;
  const originY = LAYOUT.mazeY + LAYOUT.mazeH * 0.5 - camY * zoom + shY;

  return {
    zoom, originX, originY,
    startX: Math.max(0, Math.floor((camX - viewW * 0.5) / ts) - 1),
    endX: Math.min(maze.width - 1, Math.ceil((camX + viewW * 0.5) / ts) + 1),
    startY: Math.max(0, Math.floor((camY - viewH * 0.5) / ts) - 1),
    endY: Math.min(maze.height - 1, Math.ceil((camY + viewH * 0.5) / ts) + 1),
    worldToScreen: (wx, wy) => ({ x: originX + wx * zoom, y: originY + wy * zoom }),
    screenToTile: (sx, sy) => ({ x: Math.floor((sx - originX) / (ts * zoom)), y: Math.floor((sy - originY) / (ts * zoom)) }),
  };
}

function updateCameraFollow(state, dt) {
  const { maze, player, camera } = state;
  const ts = maze.tileSize, k = 1 - Math.exp(-dt * 11);
  camera.x += ((player.renderX + 0.5) * ts - camera.x) * k;
  camera.y += ((player.renderY + 0.5) * ts - camera.y) * k;
  camera.zoom += (camera.targetZoom - camera.zoom) * (1 - Math.exp(-dt * 10));
}

function drawFloorFeatures(ctx, state, ts) {
  const { maze, fog, elapsedTime: t } = state;
  const { PALETTE, GAMEPLAY } = window.SW.CONFIG;

  // Start stairs
  const sx = maze.start.x * ts, sy = maze.start.y * ts;
  ctx.fillStyle = '#253445'; ctx.fillRect(sx + 5, sy + 5, ts - 10, ts - 10);
  ctx.strokeStyle = '#6ba3bf'; ctx.lineWidth = 1.6;
  for (let i = 0; i < 4; i++) {
    const y = sy + 9 + i * ((ts - 18) / 3.4);
    ctx.beginPath(); ctx.moveTo(sx + 9, y); ctx.lineTo(sx + ts - 9, y); ctx.stroke();
  }

  // Sunstone Shaft pedestal
  ctx.save();
  ctx.translate((maze.exit.x + 0.5) * ts, (maze.exit.y + 0.5) * ts);
  ctx.fillStyle = '#fff5c8'; ctx.beginPath(); ctx.arc(0, 0, ts * 0.36, 0, 6.283); ctx.fill();
  ctx.strokeStyle = '#ffae24'; ctx.lineWidth = 2.6; ctx.rotate(t * 0.65);
  for (let i = 0; i < 8; i++) { ctx.rotate(0.7854); ctx.beginPath(); ctx.moveTo(ts * 0.22, 0); ctx.lineTo(ts * 0.44, 0); ctx.stroke(); }
  ctx.restore();

  // One-Way Brine Chutes
  maze.chutes.forEach((ch) => {
    if (!fog.explored[ch.idx]) return;
    ctx.save();
    ctx.translate((ch.x + 0.5) * ts, (ch.y + 0.5) * ts);
    ctx.rotate(Math.atan2(ch.dy, ch.dx));
    ctx.fillStyle = 'rgba(26, 140, 176, 0.42)';
    ctx.fillRect(-ts * 0.44, -ts * 0.38, ts * 0.88, ts * 0.76);
    ctx.strokeStyle = PALETTE.chuteCyan; ctx.lineWidth = 2.6;
    const shift = (((t * 1.8) % 1) * 8 - 4) * 0.6;
    for (let k = -1; k <= 1; k++) {
      const ox = k * 9 + shift;
      ctx.beginPath(); ctx.moveTo(ox - 5, -9); ctx.lineTo(ox + 5, 0); ctx.lineTo(ox - 5, 9); ctx.stroke();
    }
    ctx.restore();
  });

  // Paired Echo Resonance Runes
  maze.runes.forEach((r) => {
    if (!fog.explored[r.idx]) return;
    ctx.save();
    ctx.translate((r.x + 0.5) * ts, (r.y + 0.5) * ts);
    ctx.fillStyle = 'rgba(146, 92, 240, 0.34)'; ctx.beginPath(); ctx.arc(0, 0, ts * 0.38, 0, 6.283); ctx.fill();
    ctx.strokeStyle = PALETTE.runeViolet; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, ts * 0.34, t * 1.4, t * 1.4 + 4.71); ctx.stroke();
    ctx.fillStyle = PALETTE.runeCore; ctx.font = `700 18px ${GAMEPLAY.fontSerif}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(r.label, 0, 1);
    ctx.restore();
  });

  // Brass Salt-Levers
  maze.levers.forEach((lv) => {
    if (!fog.explored[lv.idx]) return;
    const tilt = (state.sliding.animProgress - 0.5) * 1.1;
    ctx.save();
    ctx.translate((lv.x + 0.5) * ts, (lv.y + 0.5) * ts);
    ctx.fillStyle = '#3a2d1b'; ctx.strokeStyle = PALETTE.leverBrass; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 4, ts * 0.28, 0, 6.283); ctx.fill(); ctx.stroke();
    const hx = Math.sin(tilt) * ts * 0.34, hy = 4 - Math.cos(tilt) * ts * 0.34;
    ctx.strokeStyle = '#ffdf85'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.fillStyle = state.sliding.leverState ? '#48b8f0' : '#ff9f43';
    ctx.beginPath(); ctx.arc(hx, hy, 5.5, 0, 6.283); ctx.fill();
    ctx.restore();
  });

  // Chalk marks
  ctx.strokeStyle = PALETTE.chalkGlow; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
  Object.keys(state.chalks).forEach((k) => {
    const ch = state.chalks[k], cx = (ch.x + 0.5) * ts, cy = (ch.y + 0.5) * ts;
    ctx.beginPath(); ctx.moveTo(cx - 8, cy - 8); ctx.lineTo(cx + 8, cy + 8); ctx.moveTo(cx + 8, cy - 8); ctx.lineTo(cx - 8, cy + 8); ctx.stroke();
  });

  // Hint breadcrumbs
  if (state.hintTimer > 0 && state.hintPath.length > 0) {
    const a = Math.min(1, state.hintTimer);
    state.hintPath.forEach((h, i) => {
      ctx.fillStyle = `rgba(120, 244, 255, ${(0.84 * a).toFixed(2)})`;
      ctx.beginPath(); ctx.arc((h.x + 0.5) * ts, (h.y + 0.5) * ts, 5 + Math.sin(t * 7 - i * 0.7) * 2, 0, 6.283); ctx.fill();
    });
  }

  // Hover auto-walk preview
  if (state.hoverPath && state.hoverPath.length > 0 && state.mode === 'playing' && !state.paused) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 224, 128, 0.82)'; ctx.lineWidth = 3; ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.moveTo((state.player.renderX + 0.5) * ts, (state.player.renderY + 0.5) * ts);
    state.hoverPath.forEach((p) => ctx.lineTo((p.x + 0.5) * ts, (p.y + 0.5) * ts));
    ctx.stroke(); ctx.setLineDash([]);
    const last = state.hoverPath[state.hoverPath.length - 1];
    ctx.fillStyle = 'rgba(255, 224, 128, 0.94)';
    ctx.beginPath(); ctx.arc((last.x + 0.5) * ts, (last.y + 0.5) * ts, 5, 0, 6.283); ctx.fill();
    ctx.restore();
  }
}

function drawDynamicWallsAndItems(ctx, state, ts) {
  const { maze, fog, player, sliding, elapsedTime: t } = state;
  const { TILE, KEY_COLORS, PALETTE } = window.SW.CONFIG;

  maze.crackedWalls.forEach((cw, i) => {
    if (cw.broken) return;
    const px = cw.x * ts, py = cw.y * ts, adj = Math.abs(cw.x - player.x) + Math.abs(cw.y - player.y) === 1;
    ctx.fillStyle = '#252630'; ctx.fillRect(px, py, ts, ts);
    ctx.fillStyle = '#151822'; ctx.fillRect(px, py + ts - 10, ts, 10);
    ctx.strokeStyle = adj && player.pickaxeCharges > 0 ? '#ffe494' : PALETTE.crackedGlow;
    ctx.lineWidth = adj ? 3.4 : 2.6; ctx.globalAlpha = 0.78 + Math.sin(t * 5 + i) * 0.22;
    ctx.beginPath();
    ctx.moveTo(px + 6, py + 7); ctx.lineTo(px + ts * 0.46, py + ts * 0.44); ctx.lineTo(px + ts - 7, py + ts * 0.28);
    ctx.moveTo(px + ts * 0.46, py + ts * 0.44); ctx.lineTo(px + ts * 0.34, py + ts - 9); ctx.lineTo(px + ts - 8, py + ts - 12);
    ctx.stroke(); ctx.globalAlpha = 1;
    if (adj && player.pickaxeCharges > 0) { ctx.strokeStyle = '#ffdf78'; ctx.lineWidth = 2.2; ctx.strokeRect(px + 2, py + 2, ts - 4, ts - 4); }
  });

  maze.gates.forEach((g) => {
    if (g.opened) return;
    const meta = KEY_COLORS[g.color] || KEY_COLORS[0], px = g.x * ts, py = g.y * ts;
    ctx.fillStyle = meta.fill; ctx.globalAlpha = 0.22; ctx.fillRect(px - 2, py - 2, ts + 4, ts + 4); ctx.globalAlpha = 1;
    ctx.fillStyle = '#131d2a'; ctx.fillRect(px + 2, py + 2, ts - 4, ts - 4);
    ctx.strokeStyle = meta.fill; ctx.lineWidth = 3.6; ctx.strokeRect(px + 4, py + 4, ts - 8, ts - 8);
    ctx.lineWidth = 2.8;
    for (let b = 1; b <= 3; b++) { ctx.beginPath(); ctx.moveTo(px + (ts / 4) * b, py + 5); ctx.lineTo(px + (ts / 4) * b, py + ts - 5); ctx.stroke(); }
    ctx.fillStyle = meta.glow;
    ctx.beginPath(); ctx.moveTo(px + ts * 0.5, py + ts * 0.22); ctx.lineTo(px + ts * 0.74, py + ts * 0.5); ctx.lineTo(px + ts * 0.5, py + ts * 0.78); ctx.lineTo(px + ts * 0.26, py + ts * 0.5); ctx.closePath(); ctx.fill();
  });

  maze.bulkheads.forEach((bh) => {
    const isA = bh.type === TILE.BULKHEAD_A, closed = isA ? (1 - sliding.animProgress) : sliding.animProgress;
    const px = bh.x * ts, py = bh.y * ts;
    ctx.strokeStyle = 'rgba(200, 180, 140, 0.35)'; ctx.lineWidth = 2; ctx.strokeRect(px + 4, py + 4, ts - 8, ts - 8);
    if (closed > 0.04) {
      const span = ((ts - 4) * 0.5) * closed;
      ctx.fillStyle = '#1d2b3b'; ctx.fillRect(px + 2, py + 2, span, ts - 4); ctx.fillRect(px + ts - 2 - span, py + 2, span, ts - 4);
      ctx.fillStyle = isA ? PALETTE.bulkheadA : PALETTE.bulkheadB;
      ctx.fillRect(px + 2 + Math.max(0, span - 4), py + 4, Math.min(4, span), ts - 8);
      ctx.fillRect(px + ts - 2 - span, py + 4, Math.min(4, span), ts - 8);
    }
  });

  maze.keys.forEach((k, i) => {
    if (k.collected || !fog.explored[k.idx]) return;
    const meta = KEY_COLORS[k.color] || KEY_COLORS[0];
    ctx.save(); ctx.translate((k.x + 0.5) * ts, (k.y + 0.5) * ts + Math.sin(t * 3.8 + i) * 3);
    ctx.fillStyle = meta.glow; ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.arc(0, 0, ts * 0.42, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1;
    ctx.strokeStyle = meta.fill; ctx.fillStyle = meta.glow; ctx.lineWidth = 3.8;
    ctx.beginPath(); ctx.arc(-7, 0, 7.5, 0, 6.283); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(16, 0); ctx.lineTo(16, 7); ctx.moveTo(10, 0); ctx.lineTo(10, 6); ctx.stroke();
    ctx.restore();
  });

  maze.flasks.forEach((fl, i) => {
    if (fl.collected || !fog.explored[fl.idx]) return;
    ctx.save(); ctx.translate((fl.x + 0.5) * ts, (fl.y + 0.5) * ts + Math.sin(t * 3.2 + i * 1.4) * 2.4);
    ctx.fillStyle = 'rgba(255, 196, 74, 0.32)'; ctx.beginPath(); ctx.arc(0, 1, ts * 0.32, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#e89024'; ctx.strokeStyle = '#ffe599'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 3, 8.2, 0, 6.283); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffe28c'; ctx.fillRect(-3, -9, 6, 5);
    ctx.fillStyle = '#fff9df'; ctx.beginPath(); ctx.arc(-2.5, 1, 2.2, 0, 6.283); ctx.fill();
    ctx.restore();
  });
}

function drawRisingBrineOverlay(ctx, state, ts) {
  const { brine, maze } = state;
  if (!brine || !brine.enabled) return;
  const topY = brine.row * ts, worldW = maze.width * ts, worldH = maze.height * ts;
  if (topY >= worldH) return;
  const segs = Math.max(24, maze.width * 2);
  const waveY = (wx) => topY + Math.sin(wx * 0.045 + brine.wavePhase) * 3.4 + Math.cos(wx * 0.09 - brine.wavePhase * 1.3) * 1.8;

  ctx.save();
  ctx.beginPath(); ctx.moveTo(0, worldH); ctx.lineTo(0, topY);
  for (let s = 0; s <= segs; s++) { const wx = (s / segs) * worldW; ctx.lineTo(wx, waveY(wx)); }
  ctx.lineTo(worldW, worldH); ctx.closePath();
  const grad = ctx.createLinearGradient(0, topY, 0, worldH);
  grad.addColorStop(0, 'rgba(54, 214, 242, 0.56)'); grad.addColorStop(0.28, 'rgba(20, 142, 174, 0.58)'); grad.addColorStop(1, 'rgba(10, 88, 118, 0.68)');
  ctx.fillStyle = grad; ctx.fill();

  ctx.strokeStyle = 'rgba(206, 252, 255, 0.94)'; ctx.lineWidth = 3.4;
  ctx.beginPath();
  for (let s = 0; s <= segs; s++) { const wx = (s / segs) * worldW; if (s === 0) ctx.moveTo(wx, waveY(wx)); else ctx.lineTo(wx, waveY(wx)); }
  ctx.stroke();

  ctx.strokeStyle = 'rgba(182, 248, 255, 0.24)'; ctx.lineWidth = 1.6;
  for (let y = Math.ceil(brine.row); y < maze.height; y++) {
    for (let x = 1; x < maze.width - 1; x += 2) {
      const rx = (x + 0.5) * ts + Math.sin(brine.wavePhase + y + x) * 6, ry = (y + 0.5) * ts;
      ctx.beginPath(); ctx.moveTo(rx - 11, ry); ctx.quadraticCurveTo(rx, ry - 4, rx + 11, ry); ctx.stroke();
    }
  }
  ctx.restore();
}

function drawPlayerIla(ctx, state, ts) {
  const { player, elapsedTime: t } = state;
  const bs = player.bumpTimer > 0 ? player.bumpTimer / 0.13 : 0;
  ctx.save();
  ctx.translate((player.renderX + 0.5) * ts + player.bumpX * bs, (player.renderY + 0.5) * ts + player.bumpY * bs - player.strideBob * 3.2);
  ctx.fillStyle = 'rgba(4, 9, 15, 0.55)'; ctx.beginPath(); ctx.ellipse(0, 10, ts * 0.26, ts * 0.14, 0, 0, 6.283); ctx.fill();
  if (player.warpFlash > 0) {
    ctx.strokeStyle = `rgba(218, 180, 255, ${player.warpFlash.toFixed(2)})`; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, ts * (0.4 + (1 - player.warpFlash) * 0.6), 0, 6.283); ctx.stroke();
  }
  // Layered lamp-keeper cloak, copper shoulder trim, hood highlight, and swinging brass lantern
  const fx = player.facingX || 0, fy = player.facingY || 0;
  ctx.fillStyle = '#1b3148'; ctx.strokeStyle = '#d99a4e'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.ellipse(-fx * 2.5, 2 - fy * 2, ts * 0.30, ts * 0.27, 0, 0, 6.283); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#2d4d6d'; ctx.beginPath(); ctx.arc(0, 0, ts * 0.22, 0, 6.283); ctx.fill();
  ctx.fillStyle = '#f8ebd0'; ctx.strokeStyle = '#c4863c'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(fx * 1.5, -2.5 + fy * 1.2, ts * 0.145, 0, 6.283); ctx.fill(); ctx.stroke();

  const lx = fx * (ts * 0.31), ly = fy * (ts * 0.31) + Math.sin(t * 6) * 1.2;
  ctx.strokeStyle = '#d9a452'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(fx * 6, fy * 6); ctx.lineTo(lx, ly); ctx.stroke();
  ctx.fillStyle = '#5c3c16'; ctx.strokeStyle = '#ffe082'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(lx, ly, 7.2, 0, 6.283); ctx.fill(); ctx.stroke();
  ctx.fillStyle = player.oil > 25 ? '#fffbe0' : '#ff8c42';
  ctx.beginPath(); ctx.arc(lx, ly, 4.2, 0, 6.283); ctx.fill();
  ctx.restore();
}

function drawParticlesAndMotes(ctx, state, ts) {
  const { fog, elapsedTime: t, maze } = state;
  state.ambientMotes.forEach((m) => {
    const tx = Math.floor(m.x), ty = Math.floor(m.y);
    if (tx < 0 || ty < 0 || tx >= maze.width || ty >= maze.height || !fog.visible[ty * maze.width + tx]) return;
    const a = (0.28 + Math.sin(t * 2.5 + m.phase) * 0.18).toFixed(2);
    ctx.fillStyle = m.warm ? `rgba(255, 228, 152, ${a})` : `rgba(154, 244, 255, ${a})`;
    ctx.beginPath(); ctx.arc(m.x * ts, m.y * ts, m.size, 0, 6.283); ctx.fill();
  });
  state.particles.forEach((p) => {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife));
    ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x * ts, p.y * ts, p.size, 0, 6.283); ctx.fill();
  });
  ctx.globalAlpha = 1;
}

function renderMazeViewport(ctx, state) {
  const { LAYOUT, PALETTE, GAMEPLAY } = window.SW.CONFIG;
  const ts = state.maze.tileSize;
  const caches = window.SW.CRYSTALS.ensureMazeCaches(state.maze);
  const view = computeCameraTransform(state);

  ctx.save();
  ctx.beginPath(); ctx.rect(LAYOUT.mazeX, LAYOUT.mazeY, LAYOUT.mazeW, LAYOUT.mazeH); ctx.clip();
  ctx.fillStyle = PALETTE.bgVoid; ctx.fillRect(LAYOUT.mazeX, LAYOUT.mazeY, LAYOUT.mazeW, LAYOUT.mazeH);

  ctx.save();
  ctx.translate(view.originX, view.originY); ctx.scale(view.zoom, view.zoom);
  ctx.drawImage(caches.floorCanvas, 0, 0);
  drawFloorFeatures(ctx, state, ts);
  drawRisingBrineOverlay(ctx, state, ts);
  ctx.drawImage(caches.wallCanvas, 0, 0);
  drawDynamicWallsAndItems(ctx, state, ts);
  drawPlayerIla(ctx, state, ts);
  window.SW.LIGHT.drawFogAndLanternPass(ctx, state, view);
  drawParticlesAndMotes(ctx, state, ts);
  ctx.restore();

  if (state.hoverPath && state.hoverPath.length > 0 && state.hoverTile && state.mode === 'playing' && !state.paused) {
    const ep = view.worldToScreen((state.hoverTile.x + 0.5) * ts, (state.hoverTile.y + 0.5) * ts);
    const label = `${state.hoverPath.length} step${state.hoverPath.length === 1 ? '' : 's'}`;
    ctx.font = `700 18px ${GAMEPLAY.fontSans}`;
    const w = ctx.measureText(label).width + 18;
    const bx = Math.max(LAYOUT.mazeX + 10, Math.min(LAYOUT.mazeX + LAYOUT.mazeW - w - 10, ep.x - w * 0.5));
    const by = Math.max(LAYOUT.mazeY + 10, ep.y - 44);
    ctx.fillStyle = 'rgba(11, 20, 31, 0.92)'; ctx.strokeStyle = '#ffd15c'; ctx.lineWidth = 1.6;
    ctx.fillRect(bx, by, w, 26); ctx.strokeRect(bx, by, w, 26);
    ctx.fillStyle = '#fff2c4'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, bx + w * 0.5, by + 13);
  }

  const oilLow = state.player.oil < 25 ? (25 - state.player.oil) / 25 : 0;
  const vig = ctx.createRadialGradient(LAYOUT.mazeX + LAYOUT.mazeW * 0.5, LAYOUT.mazeY + LAYOUT.mazeH * 0.5, LAYOUT.mazeH * 0.36,
    LAYOUT.mazeX + LAYOUT.mazeW * 0.5, LAYOUT.mazeY + LAYOUT.mazeH * 0.5, LAYOUT.mazeW * 0.66);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, `rgba(4, 8, 14, ${(0.36 + oilLow * 0.22 + (state.player.inDeadEndPocket ? 0.1 : 0)).toFixed(2)})`);
  ctx.fillStyle = vig; ctx.fillRect(LAYOUT.mazeX, LAYOUT.mazeY, LAYOUT.mazeW, LAYOUT.mazeH);

  if (state.player.oil < 25 && state.mode === 'playing') {
    ctx.strokeStyle = `rgba(255, 112, 52, ${(0.28 + Math.sin(state.elapsedTime * 5.2) * 0.16).toFixed(2)})`;
    ctx.lineWidth = 6; ctx.strokeRect(LAYOUT.mazeX + 3, LAYOUT.mazeY + 3, LAYOUT.mazeW - 6, LAYOUT.mazeH - 6);
  }
  window.SW.LIGHT.drawExitEdgeArrow(ctx, state, view.worldToScreen);
  ctx.restore();
  return view;
}

window.SW.RENDER_MAZE = { computeCameraTransform, updateCameraFollow, renderMazeViewport };
