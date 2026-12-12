/* Hand-inked parchment cartographer's fog-of-war map panel, explorer's field ledger, and full-screen M overlay */
window.SW = window.SW || {};

function drawFieldNotesStrip(ctx, state, boxX, topY, boxW) {
  const { maze, player, brine, sliding } = state;
  const { KEY_COLORS, PALETTE, GAMEPLAY } = window.SW.CONFIG;
  const { drawFittedText } = window.SW.HUD;
  const pad = 18, innerW = boxW - pad * 2;

  ctx.fillStyle = 'rgba(130, 102, 66, 0.11)'; ctx.fillRect(boxX + pad, topY, innerW, 74);
  ctx.strokeStyle = 'rgba(92, 72, 46, 0.38)'; ctx.lineWidth = 1.2; ctx.strokeRect(boxX + pad, topY, innerW, 74);

  let note = `Par ${window.SW.STATS.formatShortSeconds(maze.parTimeSec)} · ${maze.parSteps} steps`;
  if (brine && brine.enabled) note = `Brine ${Math.round(window.SW.BRINE.getBrineRiseProgress(state) * 100)}% high · Climb north!`;
  else if (maze.levers.length > 0) note = sliding.leverState ? 'Amber OPEN · Cyan SHUT' : 'Amber SHUT · Cyan OPEN';
  else if (maze.keys.length > 0) {
    const owned = maze.keys.filter((k) => ((player.keyMask >> k.color) & 1) === 1).length;
    note = `Salt-Keys ${owned}/${maze.keys.length} (${maze.keys.map((k) => KEY_COLORS[k.color].name).join(', ')})`;
  } else if (maze.crackedWalls.length > 0) note = `Pickaxe: ${player.pickaxeCharges} left · Cut seams`;

  drawFittedText(ctx, `DEPTH ${state.depth}: ${maze.name}`, boxX + pad + 10, topY + 22, innerW - (maze.keys.length ? 92 : 20), `700 18px ${GAMEPLAY.fontSerif}`, PALETTE.parchmentInk, 'left', state);
  if (maze.keys.length > 0) {
    for (let k = maze.keys.length - 1, kx = boxX + pad + innerW - 14; k >= 0; k--, kx -= 22) {
      const m = KEY_COLORS[k] || KEY_COLORS[0], has = ((player.keyMask >> k) & 1) === 1;
      ctx.fillStyle = has ? m.fill : 'rgba(60, 45, 30, 0.14)'; ctx.strokeStyle = m.ink; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(kx, topY + 13); ctx.lineTo(kx + 7, topY + 21); ctx.lineTo(kx, topY + 29); ctx.lineTo(kx - 7, topY + 21); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }
  drawFittedText(ctx, note, boxX + pad + 10, topY + 52, innerW - 20, `600 18px ${GAMEPLAY.fontSans}`, '#5c4327', 'left', state);
}

function drawCartographerMap(ctx, state, boxX, boxY, boxW, boxH, isFull) {
  const { maze, fog, player, sliding, elapsedTime: t } = state;
  const { TILE, KEY_COLORS, PALETTE, GAMEPLAY } = window.SW.CONFIG;
  const { drawFittedText } = window.SW.HUD;

  ctx.drawImage(window.SW.CRYSTALS.getParchmentCanvas(boxW, boxH, isFull), boxX, boxY);
  drawFittedText(ctx, isFull ? `WARREN CHART — DEPTH ${state.depth}: ${maze.name.toUpperCase()}` : 'WARREN MAP',
    boxX + 20, boxY + 32, isFull ? boxW - 220 : boxW - 150, `700 ${isFull ? 24 : 22}px ${GAMEPLAY.fontSerif}`, PALETTE.parchmentInk, 'left', state);

  const pillW = isFull ? 148 : 122, pillX = boxX + boxW - pillW - 18, pillY = boxY + 18;
  ctx.fillStyle = '#3b2d1f'; ctx.fillRect(pillX, pillY, pillW, 28);
  drawFittedText(ctx, `${fog.exploredPercent}% INKED`, pillX + pillW * 0.5, pillY + 14, pillW - 10, `700 18px ${GAMEPLAY.fontSans}`, '#f6e9c8', 'center', state);

  ctx.strokeStyle = 'rgba(72, 54, 34, 0.45)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(boxX + 18, boxY + 54); ctx.lineTo(boxX + boxW - 18, boxY + 54); ctx.stroke();

  const notesH = isFull ? 0 : 88, footH = isFull ? 64 : 108, padX = isFull ? 36 : 20;
  const areaW = boxW - padX * 2, areaH = boxH - 64 - footH - notesH;
  const cell = Math.max(4, Math.floor(Math.min(areaW / maze.width, areaH / maze.height)));
  const mapW = cell * maze.width, mapH = cell * maze.height;
  const ox = Math.floor(boxX + padX + (areaW - mapW) * 0.5), oy = Math.floor(boxY + 64 + (areaH - mapH) * 0.5);

  ctx.strokeStyle = 'rgba(104, 83, 56, 0.34)'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 5]);
  ctx.strokeRect(ox - 3, oy - 3, mapW + 6, mapH + 6); ctx.setLineDash([]);

  for (let y = 0; y < maze.height; y++) {
    for (let x = 0; x < maze.width; x++) {
      const idx = y * maze.width + x;
      if (!fog.explored[idx]) continue;
      const tile = maze.tiles[idx], rx = ox + x * cell, ry = oy + y * cell;
      if (tile === TILE.WALL) {
        ctx.fillStyle = PALETTE.parchmentInk; ctx.fillRect(rx, ry, cell, cell);
        if (cell >= 10) { ctx.fillStyle = 'rgba(232, 221, 196, 0.14)'; ctx.fillRect(rx + 2, ry + 2, cell - 4, 2); }
      } else if (tile === TILE.CRACKED) {
        ctx.fillStyle = '#854314'; ctx.fillRect(rx, ry, cell, cell);
        ctx.strokeStyle = '#ffd08a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(rx + 2, ry + 2); ctx.lineTo(rx + cell - 2, ry + cell - 2); ctx.stroke();
      } else {
        ctx.fillStyle = window.SW.BRINE.isCellFlooded(state, y) ? PALETTE.parchmentBrine : PALETTE.parchmentFloor;
        ctx.fillRect(rx, ry, cell, cell);
        ctx.strokeStyle = 'rgba(110, 92, 69, 0.15)'; ctx.lineWidth = 0.6; ctx.strokeRect(rx, ry, cell, cell);
      }
      if (tile === TILE.GATE) {
        const meta = KEY_COLORS[maze.gateColorMap[idx]] || KEY_COLORS[0];
        ctx.fillStyle = meta.ink; ctx.fillRect(rx + 1, ry + 1, cell - 2, cell - 2);
        ctx.fillStyle = meta.glow; ctx.fillRect(rx + Math.max(2, cell * 0.25), ry + Math.max(2, cell * 0.25), Math.max(2, cell * 0.5), Math.max(2, cell * 0.5));
      } else if (tile === TILE.BULKHEAD_A || tile === TILE.BULKHEAD_B) {
        ctx.strokeStyle = tile === TILE.BULKHEAD_A ? '#b86814' : '#1b7ea8';
        ctx.lineWidth = window.SW.SLIDING.isBulkheadClosed(tile, sliding.leverState) ? Math.max(2.5, cell * 0.35) : 1.5;
        ctx.strokeRect(rx + 2, ry + 2, cell - 4, cell - 4);
      }
    }
  }

  if (state.brine && state.brine.enabled) {
    const by = oy + Math.max(0, Math.min(maze.height, state.brine.row)) * cell;
    ctx.strokeStyle = '#147a96'; ctx.lineWidth = 2.4; ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.moveTo(ox, by); ctx.lineTo(ox + mapW, by); ctx.stroke(); ctx.setLineDash([]);
  }

  const linked = new Set();
  maze.runes.forEach((r) => {
    if (!fog.explored[r.idx] || linked.has(r.pairId) || !fog.explored[r.targetY * maze.width + r.targetX]) return;
    linked.add(r.pairId);
    ctx.strokeStyle = 'rgba(116, 52, 204, 0.78)'; ctx.lineWidth = 2.2; ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(ox + (r.x + 0.5) * cell, oy + (r.y + 0.5) * cell); ctx.lineTo(ox + (r.targetX + 0.5) * cell, oy + (r.targetY + 0.5) * cell); ctx.stroke(); ctx.setLineDash([]);
  });

  if (state.trail.length > 1) {
    ctx.save();
    ctx.strokeStyle = PALETTE.parchmentTrail; ctx.lineWidth = Math.max(2.4, Math.min(4.4, cell * 0.25));
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.setLineDash([Math.max(3, cell * 0.28), Math.max(3, cell * 0.24)]);
    ctx.beginPath();
    state.trail.forEach((pt, i) => { const tx = ox + (pt.x + 0.5) * cell, ty = oy + (pt.y + 0.5) * cell; if (i === 0 || pt.breakBefore) ctx.moveTo(tx, ty); else ctx.lineTo(tx, ty); });
    ctx.stroke(); ctx.setLineDash([]); ctx.restore();
  }

  const dotR = Math.max(3.6, cell * 0.35);
  ctx.strokeStyle = '#365878'; ctx.lineWidth = 2;
  ctx.strokeRect(ox + maze.start.x * cell + 2, oy + maze.start.y * cell + 2, Math.max(4, cell - 4), Math.max(4, cell - 4));

  maze.keys.forEach((k) => {
    if (k.collected || !fog.explored[k.idx]) return;
    const cx = ox + (k.x + 0.5) * cell, cy = oy + (k.y + 0.5) * cell;
    ctx.fillStyle = (KEY_COLORS[k.color] || KEY_COLORS[0]).ink;
    ctx.beginPath(); ctx.moveTo(cx, cy - dotR * 1.15); ctx.lineTo(cx + dotR, cy); ctx.lineTo(cx, cy + dotR * 1.15); ctx.lineTo(cx - dotR, cy); ctx.closePath(); ctx.fill();
  });
  maze.flasks.forEach((fl) => { if (!fl.collected && fog.explored[fl.idx]) { ctx.fillStyle = '#cf7713'; ctx.beginPath(); ctx.arc(ox + (fl.x + 0.5) * cell, oy + (fl.y + 0.5) * cell, Math.max(2.8, cell * 0.24), 0, 6.283); ctx.fill(); } });
  maze.levers.forEach((lv) => { if (fog.explored[lv.idx]) { ctx.fillStyle = '#b57b18'; ctx.strokeStyle = '#2b2219'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(ox + (lv.x + 0.5) * cell, oy + (lv.y + 0.5) * cell, dotR * 0.9, 0, 6.283); ctx.fill(); ctx.stroke(); } });
  maze.runes.forEach((r) => { if (fog.explored[r.idx]) { ctx.strokeStyle = '#6c2eb8'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(ox + (r.x + 0.5) * cell, oy + (r.y + 0.5) * cell, dotR * 0.95, 0, 6.283); ctx.stroke(); } });
  maze.chutes.forEach((ch) => {
    if (!fog.explored[ch.idx]) return;
    ctx.save(); ctx.translate(ox + (ch.x + 0.5) * cell, oy + (ch.y + 0.5) * cell); ctx.rotate(Math.atan2(ch.dy, ch.dx));
    ctx.strokeStyle = '#146f8c'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(-dotR * 0.6, -dotR * 0.7); ctx.lineTo(dotR * 0.7, 0); ctx.lineTo(-dotR * 0.6, dotR * 0.7); ctx.stroke(); ctx.restore();
  });
  Object.keys(state.chalks).forEach((id) => {
    const ch = state.chalks[id], cx = ox + (ch.x + 0.5) * cell, cy = oy + (ch.y + 0.5) * cell, a = Math.max(3.8, cell * 0.34);
    ctx.strokeStyle = '#195470'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(cx - a, cy - a); ctx.lineTo(cx + a, cy + a); ctx.moveTo(cx + a, cy - a); ctx.lineTo(cx - a, cy + a); ctx.stroke();
  });

  if (fog.exitDiscovered) {
    const sr = Math.max(6.5, cell * 0.6);
    ctx.save(); ctx.translate(ox + (maze.exit.x + 0.5) * cell, oy + (maze.exit.y + 0.5) * cell);
    ctx.fillStyle = '#f2a400'; ctx.strokeStyle = '#5c3400'; ctx.lineWidth = 1.6; ctx.beginPath();
    for (let p = 0; p < 16; p++) { const a = (p * Math.PI) / 8, rad = p % 2 === 0 ? sr : sr * 0.45; if (p === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad); else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); }
    ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  }

  const px = ox + (player.renderX + 0.5) * cell, py = oy + (player.renderY + 0.5) * cell, pinR = Math.max(5.5, Math.min(11, cell * 0.46));
  ctx.strokeStyle = 'rgba(218, 44, 34, 0.55)'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(px, py, pinR + 3 + Math.sin(t * 5) * 2, 0, 6.283); ctx.stroke();
  ctx.fillStyle = PALETTE.parchmentYou; ctx.strokeStyle = '#fff5d1'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px, py, pinR, 0, 6.283); ctx.fill(); ctx.stroke();

  if (!isFull) drawFieldNotesStrip(ctx, state, boxX, boxY + boxH - footH - notesH + 8, boxW);

  const footTop = boxY + boxH - footH + 10;
  ctx.strokeStyle = 'rgba(72, 54, 34, 0.36)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(boxX + 18, footTop); ctx.lineTo(boxX + boxW - 18, footTop); ctx.stroke();

  if (isFull) {
    drawFittedText(ctx, '● You   --- Trail   ★ Sunstone Exit   ◆ Salt-Key   × Chalk   [M / Esc] Close', boxX + boxW * 0.5, footTop + 26, boxW - 44, `700 18px ${GAMEPLAY.fontSans}`, PALETTE.parchmentInk, 'center', state);
  } else {
    const r1 = footTop + 22;
    ctx.fillStyle = PALETTE.parchmentYou; ctx.beginPath(); ctx.arc(boxX + 28, r1, 6, 0, 6.283); ctx.fill();
    drawFittedText(ctx, 'You', boxX + 42, r1, 60, `700 18px ${GAMEPLAY.fontSans}`, PALETTE.parchmentInk, 'left', state);
    ctx.strokeStyle = PALETTE.parchmentTrail; ctx.lineWidth = 3; ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.moveTo(boxX + 104, r1); ctx.lineTo(boxX + 132, r1); ctx.stroke(); ctx.setLineDash([]);
    drawFittedText(ctx, 'Trail', boxX + 140, r1, 70, `700 18px ${GAMEPLAY.fontSans}`, PALETTE.parchmentInk, 'left', state);
    ctx.fillStyle = '#e69800'; ctx.beginPath(); ctx.arc(boxX + 224, r1, 6, 0, 6.283); ctx.fill();
    drawFittedText(ctx, 'Exit', boxX + 236, r1, 64, `700 18px ${GAMEPLAY.fontSans}`, PALETTE.parchmentInk, 'left', state);

    drawFittedText(ctx, '◆ Key  × Chalk', boxX + 22, footTop + 56, 178, `600 18px ${GAMEPLAY.fontSans}`, PALETTE.parchmentInkSoft, 'left', state);
    const btnW = 152, btnH = 34, btnX = boxX + boxW - btnW - 20, btnY = footTop + 38;
    ctx.fillStyle = '#2d2318'; ctx.fillRect(btnX, btnY, btnW, btnH);
    ctx.strokeStyle = '#9e7c44'; ctx.lineWidth = 1.6; ctx.strokeRect(btnX, btnY, btnW, btnH);
    drawFittedText(ctx, '[M] Full Map', btnX + btnW * 0.5, btnY + btnH * 0.5, btnW - 12, `700 18px ${GAMEPLAY.fontSans}`, '#f7ead0', 'center', state);
    state.uiHitboxes.push({ id: 'toggle_map', x: btnX, y: btnY, w: btnW, h: btnH });
  }
}

function renderMapPanel(ctx, state) {
  const { LAYOUT } = window.SW.CONFIG;
  drawCartographerMap(ctx, state, LAYOUT.mapX, LAYOUT.mapY, LAYOUT.mapW, LAYOUT.mapH, false);
}

function renderFullMapOverlay(ctx, state) {
  if (!state.mapOverlay) return;
  const { GAME_WIDTH, GAME_HEIGHT } = window.SW.CONFIG;
  ctx.save(); ctx.fillStyle = 'rgba(5, 10, 16, 0.90)'; ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
  drawCartographerMap(ctx, state, Math.floor((GAME_WIDTH - 1040) * 0.5), Math.floor((GAME_HEIGHT - 604) * 0.5) + 18, 1040, 604, true);
  ctx.restore();
}

window.SW.RENDER_MAP = { renderMapPanel, renderFullMapOverlay };
