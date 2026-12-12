/* Hand-inked parchment cartographer's fog-of-war map panel, explorer's field ledger, and full-screen M overlay */
window.SW = window.SW || {};

function drawUnchartedFogLayer(ctx, ox, oy, mw, mh, cell) {
  ctx.save(); ctx.beginPath(); ctx.rect(ox, oy, mw, mh); ctx.clip();
  ctx.fillStyle = 'rgba(132,106,72,0.34)'; ctx.fillRect(ox, oy, mw, mh);
  ctx.strokeStyle = 'rgba(84,62,38,0.19)'; ctx.lineWidth = 1; ctx.beginPath();
  for (let d = -mh; d < mw + mh; d += 9) { ctx.moveTo(ox + d, oy); ctx.lineTo(ox + d - mh, oy + mh); }
  ctx.stroke(); ctx.restore();
  // Classic cartographic neatline border with alternating sepia/ivory degree ticks
  const nt = 4, step = Math.max(10, cell * 2);
  ctx.strokeStyle = '#3f2e1d'; ctx.lineWidth = 1.4; ctx.strokeRect(ox - nt, oy - nt, mw + nt * 2, mh + nt * 2);
  ctx.strokeRect(ox, oy, mw, mh);
  for (let x = 0, i = 0; x < mw; x += step, i++) {
    const seg = Math.min(step, mw - x);
    ctx.fillStyle = i % 2 ? '#efe4c8' : '#3f2e1d';
    ctx.fillRect(ox + x, oy - nt, seg, nt); ctx.fillRect(ox + x, oy + mh, seg, nt);
  }
  for (let y = 0, i = 0; y < mh; y += step, i++) {
    const seg = Math.min(step, mh - y);
    ctx.fillStyle = i % 2 ? '#efe4c8' : '#3f2e1d';
    ctx.fillRect(ox - nt, oy + y, nt, seg); ctx.fillRect(ox + mw, oy + y, nt, seg);
  }
}

function drawMiniSunburst(ctx, cx, cy, sr) {
  ctx.save(); ctx.translate(cx, cy); ctx.fillStyle = '#f2a400'; ctx.strokeStyle = '#5c3400'; ctx.lineWidth = 1.4; ctx.beginPath();
  for (let p = 0; p < 16; p++) { const a = (p * Math.PI) / 8, r = p % 2 ? sr * 0.45 : sr; if (p === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
}

function drawFieldNotesStrip(ctx, st, bx, ty, bw) {
  const { maze: m, player: p, brine, sliding: sl } = st, { KEY_COLORS: KC, PALETTE: P, GAMEPLAY: G } = window.SW.CONFIG, txt = window.SW.HUD.drawFittedText;
  const pad = 16, iw = bw - pad * 2;
  ctx.fillStyle = 'rgba(128,98,60,0.13)'; ctx.fillRect(bx + pad, ty, iw, 72);
  ctx.strokeStyle = 'rgba(88,68,42,0.44)'; ctx.lineWidth = 1.2; ctx.strokeRect(bx + pad, ty, iw, 72);
  let note = `Par ${window.SW.STATS.formatShortSeconds(m.parTimeSec)} · ${m.parSteps} steps`;
  if (brine && brine.enabled) note = `Brine ${Math.round(window.SW.BRINE.getBrineRiseProgress(st) * 100)}% high · Climb north!`;
  else if (m.levers.length) note = sl.leverState ? 'Amber OPEN · Cyan SHUT' : 'Amber SHUT · Cyan OPEN';
  else if (m.keys.length) note = `Salt-Keys ${m.keys.filter((k) => ((p.keyMask >> k.color) & 1) === 1).length}/${m.keys.length} (${m.keys.map((k) => KC[k.color].name).join(', ')})`;
  else if (m.crackedWalls.length) note = `Pickaxe: ${p.pickaxeCharges} left · Cut seams`;

  txt(ctx, `DEPTH ${st.depth}: ${m.name}`, bx + pad + 10, ty + 21, iw - (m.keys.length ? 86 : 20), `700 18px ${G.fontSerif}`, P.parchmentInk, 'left', st);
  for (let k = m.keys.length - 1, kx = bx + pad + iw - 14; k >= 0; k--, kx -= 22) {
    const mc = KC[k] || KC[0], has = ((p.keyMask >> k) & 1) === 1;
    ctx.fillStyle = has ? mc.fill : 'rgba(60,45,30,0.14)'; ctx.strokeStyle = mc.ink; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(kx, ty + 12); ctx.lineTo(kx + 7, ty + 20); ctx.lineTo(kx, ty + 28); ctx.lineTo(kx - 7, ty + 20); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  txt(ctx, note, bx + pad + 10, ty + 50, iw - 20, `600 18px ${G.fontSans}`, '#563c20', 'left', st);
}

function drawFullLegendBar(ctx, st, bx, footTop, bw) {
  const { PALETTE: P, GAMEPLAY: G } = window.SW.CONFIG, txt = window.SW.HUD.drawFittedText, cy = footTop + 26;
  const items = [['you', 'You', 94], ['trail', 'Trail', 108], ['exit', 'Exit', 94], ['key', 'Key', 92], ['seam', 'Seam', 108], ['rune', 'Rune', 108], ['chalk', 'Chalk', 112], ['fog', 'Uncharted', 138]];
  let x = Math.max(bx + 20, bx + Math.floor((bw - 978) * 0.5));
  for (const [k, lb, w] of items) {
    if (k === 'you') { ctx.fillStyle = P.parchmentYou; ctx.strokeStyle = '#fff5d1'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(x + 8, cy, 6.5, 0, 6.283); ctx.fill(); ctx.stroke(); }
    else if (k === 'trail') { ctx.strokeStyle = P.parchmentTrail; ctx.lineWidth = 3; ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.moveTo(x, cy); ctx.lineTo(x + 22, cy); ctx.stroke(); ctx.setLineDash([]); }
    else if (k === 'exit') drawMiniSunburst(ctx, x + 8, cy, 8);
    else if (k === 'key') { ctx.fillStyle = '#d62856'; ctx.beginPath(); ctx.moveTo(x + 8, cy - 7); ctx.lineTo(x + 14, cy); ctx.lineTo(x + 8, cy + 7); ctx.lineTo(x + 2, cy); ctx.closePath(); ctx.fill(); }
    else if (k === 'seam') { ctx.fillStyle = '#994b14'; ctx.fillRect(x + 2, cy - 6, 12, 12); ctx.strokeStyle = '#ffd08a'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x + 3, cy - 5); ctx.lineTo(x + 13, cy + 5); ctx.stroke(); }
    else if (k === 'rune') { ctx.strokeStyle = '#6c2eb8'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(x + 8, cy, 6, 0, 6.283); ctx.stroke(); }
    else if (k === 'chalk') { ctx.strokeStyle = '#195470'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x + 3, cy - 5); ctx.lineTo(x + 13, cy + 5); ctx.moveTo(x + 13, cy - 5); ctx.lineTo(x + 3, cy + 5); ctx.stroke(); }
    else { ctx.fillStyle = 'rgba(132,106,72,0.45)'; ctx.fillRect(x + 1, cy - 6, 14, 12); ctx.strokeStyle = '#5c452a'; ctx.lineWidth = 1.2; ctx.strokeRect(x + 1, cy - 6, 14, 12); }
    txt(ctx, lb, x + (k === 'trail' ? 28 : 22), cy, w - 22, `700 18px ${G.fontSans}`, P.parchmentInk, 'left', st);
    x += w;
  }
  txt(ctx, '[M / Esc] Close', bx + bw - 22, cy, 142, `700 18px ${G.fontSans}`, '#5c4327', 'right', st);
}

function drawCartographerMap(ctx, st, bx, by, bw, bh, isFull) {
  const { maze: m, fog, player: p, sliding: sl, elapsedTime: t } = st;
  const { TILE, KEY_COLORS: KC, PALETTE: P, GAMEPLAY: G } = window.SW.CONFIG, txt = window.SW.HUD.drawFittedText;
  ctx.drawImage(window.SW.CRYSTALS.getParchmentCanvas(bw, bh, isFull), bx, by);
  txt(ctx, isFull ? `WARREN CHART — DEPTH ${st.depth}: ${m.name.toUpperCase()}` : 'WARREN MAP', bx + 20, by + 30, isFull ? bw - 220 : bw - 150, `700 ${isFull ? 24 : 22}px ${G.fontSerif}`, P.parchmentInk, 'left', st);

  const pw = isFull ? 150 : 124, px0 = bx + bw - pw - 18, py0 = by + 16;
  ctx.fillStyle = '#332518'; ctx.fillRect(px0, py0, pw, 28); ctx.strokeStyle = '#8d6c3a'; ctx.lineWidth = 1.2; ctx.strokeRect(px0, py0, pw, 28);
  txt(ctx, `${fog.exploredPercent}% INKED`, px0 + pw * 0.5, py0 + 14, pw - 10, `700 18px ${G.fontSans}`, '#f8ebd0', 'center', st);
  ctx.strokeStyle = 'rgba(72,54,34,0.48)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(bx + 16, by + 52); ctx.lineTo(bx + bw - 16, by + 52); ctx.stroke();

  const notesH = isFull ? 0 : 84, footH = isFull ? 60 : 104, padX = isFull ? 32 : 16;
  const aw = bw - padX * 2, ah = bh - 60 - footH - notesH, cell = Math.max(4, Math.floor(Math.min(aw / m.width, ah / m.height)));
  const mw = cell * m.width, mh = cell * m.height, ox = Math.floor(bx + padX + (aw - mw) * 0.5), oy = Math.floor(by + 58 + (ah - mh) * 0.5);
  drawUnchartedFogLayer(ctx, ox, oy, mw, mh, cell);

  for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) {
    const idx = y * m.width + x; if (!fog.explored[idx]) continue;
    const tl = m.tiles[idx], rx = ox + x * cell, ry = oy + y * cell;
    if (tl === TILE.WALL) {
      ctx.fillStyle = '#2d2116'; ctx.fillRect(rx, ry, cell, cell);
      if (cell >= 10) { ctx.strokeStyle = 'rgba(232,218,188,0.15)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(rx + 2, ry + cell - 2); ctx.lineTo(rx + cell - 2, ry + 2); ctx.stroke(); }
    } else if (tl === TILE.CRACKED) {
      ctx.fillStyle = '#994b14'; ctx.fillRect(rx, ry, cell, cell); ctx.strokeStyle = '#ffd58e'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(rx + 2, ry + 2); ctx.lineTo(rx + cell - 2, ry + cell - 2); ctx.stroke();
    } else {
      ctx.fillStyle = window.SW.BRINE.isCellFlooded(st, y) ? '#a6dce6' : '#fbf4e1'; ctx.fillRect(rx, ry, cell, cell);
      if (y > 0 && m.tiles[idx - m.width] === TILE.WALL) { ctx.fillStyle = 'rgba(45,33,22,0.14)'; ctx.fillRect(rx, ry, cell, Math.max(2, Math.round(cell * 0.18))); }
      ctx.strokeStyle = 'rgba(110,88,60,0.16)'; ctx.lineWidth = 0.6; ctx.strokeRect(rx, ry, cell, cell);
      // Hand-inked frontier line where explored corridor borders uncharted fog
      ctx.strokeStyle = 'rgba(72,50,28,0.52)'; ctx.lineWidth = 1.4;
      if (y > 0 && !fog.explored[idx - m.width]) { ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx + cell, ry); ctx.stroke(); }
      if (y < m.height - 1 && !fog.explored[idx + m.width]) { ctx.beginPath(); ctx.moveTo(rx, ry + cell); ctx.lineTo(rx + cell, ry + cell); ctx.stroke(); }
      if (x > 0 && !fog.explored[idx - 1]) { ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx, ry + cell); ctx.stroke(); }
      if (x < m.width - 1 && !fog.explored[idx + 1]) { ctx.beginPath(); ctx.moveTo(rx + cell, ry); ctx.lineTo(rx + cell, ry + cell); ctx.stroke(); }
    }
    if (tl === TILE.GATE) {
      const mc = KC[m.gateColorMap[idx]] || KC[0]; ctx.fillStyle = mc.ink; ctx.fillRect(rx + 1, ry + 1, cell - 2, cell - 2);
      ctx.fillStyle = mc.glow; ctx.fillRect(rx + Math.max(2, cell * 0.25), ry + Math.max(2, cell * 0.25), Math.max(2, cell * 0.5), Math.max(2, cell * 0.5));
    } else if (tl === TILE.BULKHEAD_A || tl === TILE.BULKHEAD_B) {
      ctx.strokeStyle = tl === TILE.BULKHEAD_A ? '#b86814' : '#1b7ea8';
      ctx.lineWidth = window.SW.SLIDING.isBulkheadClosed(tl, sl.leverState) ? Math.max(2.6, cell * 0.36) : 1.5; ctx.strokeRect(rx + 2, ry + 2, cell - 4, cell - 4);
    }
  }

  if (st.brine && st.brine.enabled) {
    const bl = oy + Math.max(0, Math.min(m.height, st.brine.row)) * cell;
    ctx.strokeStyle = '#0e7898'; ctx.lineWidth = 2.6; ctx.setLineDash([5, 3]); ctx.beginPath(); ctx.moveTo(ox, bl); ctx.lineTo(ox + mw, bl); ctx.stroke(); ctx.setLineDash([]);
  }
  const lnk = new Set();
  m.runes.forEach((r) => {
    if (!fog.explored[r.idx] || lnk.has(r.pairId) || !fog.explored[r.targetY * m.width + r.targetX]) return;
    lnk.add(r.pairId); ctx.strokeStyle = 'rgba(116,48,208,0.85)'; ctx.lineWidth = 2.4; ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(ox + (r.x + 0.5) * cell, oy + (r.y + 0.5) * cell); ctx.lineTo(ox + (r.targetX + 0.5) * cell, oy + (r.targetY + 0.5) * cell); ctx.stroke(); ctx.setLineDash([]);
  });
  if (st.trail.length > 1) {
    ctx.save(); ctx.strokeStyle = P.parchmentTrail; ctx.lineWidth = Math.max(2.5, Math.min(4.6, cell * 0.26));
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.setLineDash([Math.max(3, cell * 0.28), Math.max(3, cell * 0.24)]); ctx.beginPath();
    st.trail.forEach((pt, i) => { const tx = ox + (pt.x + 0.5) * cell, ty = oy + (pt.y + 0.5) * cell; if (i === 0 || pt.breakBefore) ctx.moveTo(tx, ty); else ctx.lineTo(tx, ty); });
    ctx.stroke(); ctx.setLineDash([]); ctx.restore();
  }

  const dR = Math.max(3.8, cell * 0.36);
  ctx.strokeStyle = '#2d5a7c'; ctx.lineWidth = 2.2; ctx.strokeRect(ox + m.start.x * cell + 2, oy + m.start.y * cell + 2, Math.max(4, cell - 4), Math.max(4, cell - 4));
  m.keys.forEach((k) => {
    if (k.collected || !fog.explored[k.idx]) return;
    const cx = ox + (k.x + 0.5) * cell, cy = oy + (k.y + 0.5) * cell, mc = KC[k.color] || KC[0];
    ctx.fillStyle = mc.fill; ctx.strokeStyle = mc.ink; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(cx, cy - dR * 1.2); ctx.lineTo(cx + dR, cy); ctx.lineTo(cx, cy + dR * 1.2); ctx.lineTo(cx - dR, cy); ctx.closePath(); ctx.fill(); ctx.stroke();
  });
  m.flasks.forEach((fl) => { if (!fl.collected && fog.explored[fl.idx]) { ctx.fillStyle = '#d4790e'; ctx.beginPath(); ctx.arc(ox + (fl.x + 0.5) * cell, oy + (fl.y + 0.5) * cell, Math.max(3, cell * 0.26), 0, 6.283); ctx.fill(); } });
  m.levers.forEach((lv) => { if (fog.explored[lv.idx]) { ctx.fillStyle = '#c48316'; ctx.strokeStyle = '#2b2219'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(ox + (lv.x + 0.5) * cell, oy + (lv.y + 0.5) * cell, dR * 0.92, 0, 6.283); ctx.fill(); ctx.stroke(); } });
  m.runes.forEach((r) => { if (fog.explored[r.idx]) { ctx.strokeStyle = '#6c2eb8'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(ox + (r.x + 0.5) * cell, oy + (r.y + 0.5) * cell, dR * 0.95, 0, 6.283); ctx.stroke(); } });
  m.chutes.forEach((ch) => {
    if (!fog.explored[ch.idx]) return;
    ctx.save(); ctx.translate(ox + (ch.x + 0.5) * cell, oy + (ch.y + 0.5) * cell); ctx.rotate(Math.atan2(ch.dy, ch.dx));
    ctx.strokeStyle = '#126d8a'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-dR * 0.6, -dR * 0.7); ctx.lineTo(dR * 0.7, 0); ctx.lineTo(-dR * 0.6, dR * 0.7); ctx.stroke(); ctx.restore();
  });
  Object.keys(st.chalks).forEach((id) => {
    const ch = st.chalks[id], cx = ox + (ch.x + 0.5) * cell, cy = oy + (ch.y + 0.5) * cell, a = Math.max(4, cell * 0.35);
    ctx.strokeStyle = '#165270'; ctx.lineWidth = 2.8; ctx.beginPath(); ctx.moveTo(cx - a, cy - a); ctx.lineTo(cx + a, cy + a); ctx.moveTo(cx + a, cy - a); ctx.lineTo(cx - a, cy + a); ctx.stroke();
  });
  if (fog.exitDiscovered) drawMiniSunburst(ctx, ox + (m.exit.x + 0.5) * cell, oy + (m.exit.y + 0.5) * cell, Math.max(7, cell * 0.64));

  const px = ox + (p.renderX + 0.5) * cell, py = oy + (p.renderY + 0.5) * cell, pinR = Math.max(5.8, Math.min(11, cell * 0.48));
  ctx.strokeStyle = 'rgba(218,44,34,0.58)'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(px, py, pinR + 3.2 + Math.sin(t * 5) * 1.8, 0, 6.283); ctx.stroke();
  ctx.fillStyle = P.parchmentYou; ctx.strokeStyle = '#fff6d6'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(px, py, pinR, 0, 6.283); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff9e6'; ctx.beginPath(); ctx.arc(px, py, Math.max(1.8, pinR * 0.32), 0, 6.283); ctx.fill();

  if (!isFull) drawFieldNotesStrip(ctx, st, bx, by + bh - footH - notesH + 6, bw);
  const footTop = by + bh - footH + 8;
  ctx.strokeStyle = 'rgba(72,54,34,0.38)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(bx + 16, footTop); ctx.lineTo(bx + bw - 16, footTop); ctx.stroke();

  if (isFull) drawFullLegendBar(ctx, st, bx, footTop, bw);
  else {
    const r1 = footTop + 21, r2 = footTop + 56;
    ctx.fillStyle = P.parchmentYou; ctx.beginPath(); ctx.arc(bx + 26, r1, 6, 0, 6.283); ctx.fill();
    txt(ctx, 'You', bx + 38, r1, 56, `700 18px ${G.fontSans}`, P.parchmentInk, 'left', st);
    ctx.strokeStyle = P.parchmentTrail; ctx.lineWidth = 3; ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.moveTo(bx + 98, r1); ctx.lineTo(bx + 124, r1); ctx.stroke(); ctx.setLineDash([]);
    txt(ctx, 'Trail', bx + 132, r1, 66, `700 18px ${G.fontSans}`, P.parchmentInk, 'left', st);
    drawMiniSunburst(ctx, bx + 212, r1, 7.5); txt(ctx, 'Exit', bx + 225, r1, 56, `700 18px ${G.fontSans}`, P.parchmentInk, 'left', st);
    ctx.fillStyle = 'rgba(132,106,72,0.5)'; ctx.fillRect(bx + 286, r1 - 6, 13, 12); ctx.strokeStyle = '#5c452a'; ctx.lineWidth = 1.1; ctx.strokeRect(bx + 286, r1 - 6, 13, 12);
    txt(ctx, 'Fog', bx + 305, r1, 62, `700 18px ${G.fontSans}`, P.parchmentInkSoft, 'left', st);

    ctx.fillStyle = '#d62856'; ctx.beginPath(); ctx.moveTo(bx + 26, r2 - 7); ctx.lineTo(bx + 32, r2); ctx.lineTo(bx + 26, r2 + 7); ctx.lineTo(bx + 20, r2); ctx.closePath(); ctx.fill();
    txt(ctx, 'Key', bx + 38, r2, 54, `600 18px ${G.fontSans}`, P.parchmentInkSoft, 'left', st);
    ctx.strokeStyle = '#165270'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(bx + 98, r2 - 5); ctx.lineTo(bx + 108, r2 + 5); ctx.moveTo(bx + 108, r2 - 5); ctx.lineTo(bx + 98, r2 + 5); ctx.stroke();
    txt(ctx, 'Chalk', bx + 116, r2, 74, `600 18px ${G.fontSans}`, P.parchmentInkSoft, 'left', st);

    const btnW = 156, btnH = 34, btnX = bx + bw - btnW - 18, btnY = footTop + 39;
    ctx.fillStyle = '#2b2117'; ctx.fillRect(btnX, btnY, btnW, btnH); ctx.strokeStyle = '#a88446'; ctx.lineWidth = 1.6; ctx.strokeRect(btnX, btnY, btnW, btnH);
    txt(ctx, '[M] Full Map', btnX + btnW * 0.5, btnY + btnH * 0.5, btnW - 12, `700 18px ${G.fontSans}`, '#f8ebd0', 'center', st);
    st.uiHitboxes.push({ id: 'toggle_map', x: btnX, y: btnY, w: btnW, h: btnH });
  }
}

function renderMapPanel(ctx, st) { const L = window.SW.CONFIG.LAYOUT; drawCartographerMap(ctx, st, L.mapX, L.mapY, L.mapW, L.mapH, false); }
function renderFullMapOverlay(ctx, st) {
  if (!st.mapOverlay) return;
  const { GAME_WIDTH: W, GAME_HEIGHT: H } = window.SW.CONFIG;
  ctx.save(); ctx.fillStyle = 'rgba(5,10,16,0.90)'; ctx.fillRect(0, 0, W, H);
  drawCartographerMap(ctx, st, Math.floor((W - 1060) * 0.5), Math.floor((H - 610) * 0.5) + 18, 1060, 610, true); ctx.restore();
}

window.SW.RENDER_MAP = { renderMapPanel, renderFullMapOverlay };
