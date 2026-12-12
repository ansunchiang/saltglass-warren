/* Title screen, Pause overlay, Depth Result Card over golden sunburst, and Final 7-Depth Run Report */
window.SW = window.SW || {};

function drawCardBezel(ctx, x, y, w, h, outer, inner) {
  const bg = ctx.createLinearGradient(x, y, x, y + h);
  bg.addColorStop(0, 'rgba(15,28,44,0.96)'); bg.addColorStop(1, 'rgba(8,16,26,0.97)');
  ctx.fillStyle = bg; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = outer || '#e4b654'; ctx.lineWidth = 3.2; ctx.strokeRect(x, y, w, h);
  ctx.strokeStyle = inner || 'rgba(255,234,158,0.36)'; ctx.lineWidth = 1.4; ctx.strokeRect(x + 8, y + 8, w - 16, h - 16);
  [[x + 14, y + 14], [x + w - 14, y + 14], [x + 14, y + h - 14], [x + w - 14, y + h - 14]].forEach(([rx, ry]) => {
    ctx.fillStyle = '#c89b44'; ctx.beginPath(); ctx.arc(rx, ry, 4, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(rx - 1, ry - 1, 1.4, 0, 6.283); ctx.fill();
  });
}

function drawStarIcon(ctx, cx, cy, r, filled) {
  ctx.save(); ctx.translate(cx, cy);
  if (filled) {
    const aura = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.75);
    aura.addColorStop(0, 'rgba(255,226,104,0.52)'); aura.addColorStop(1, 'rgba(255,214,72,0)');
    ctx.fillStyle = aura; ctx.beginPath(); ctx.arc(0, 0, r * 1.75, 0, 6.283); ctx.fill();
  }
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -1.5708 + i * 0.6283, rad = i % 2 ? r * 0.44 : r;
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad); else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  if (filled) { const g = ctx.createLinearGradient(0, -r, 0, r); g.addColorStop(0, '#fff29c'); g.addColorStop(1, '#e89d1c'); ctx.fillStyle = g; }
  else ctx.fillStyle = 'rgba(255,224,148,0.12)';
  ctx.strokeStyle = filled ? '#fff8d4' : '#6e5c3e'; ctx.lineWidth = 2.2; ctx.fill(); ctx.stroke(); ctx.restore();
}

function drawFinishSunburst(ctx, state) {
  const { GAME_WIDTH: W, GAME_HEIGHT: H } = window.SW.CONFIG, cx = W * 0.5, cy = H * 0.5;
  ctx.save();
  const rad = ctx.createRadialGradient(cx, cy, 40, cx, cy, 660);
  rad.addColorStop(0, 'rgba(255,240,152,0.54)'); rad.addColorStop(0.42, 'rgba(242,168,46,0.24)'); rad.addColorStop(1, 'rgba(6,12,20,0)');
  ctx.fillStyle = rad; ctx.fillRect(0, 0, W, H);
  ctx.translate(cx, cy); ctx.rotate(state.elapsedTime * 0.16);
  ctx.fillStyle = 'rgba(255,228,124,0.16)';
  for (let i = 0; i < 16; i++) { ctx.rotate(0.3927); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(680, -22); ctx.lineTo(680, 22); ctx.closePath(); ctx.fill(); }
  ctx.rotate(-state.elapsedTime * 0.28); ctx.fillStyle = 'rgba(255,246,188,0.11)';
  for (let i = 0; i < 8; i++) { ctx.rotate(0.7854); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(660, -10); ctx.lineTo(660, 10); ctx.closePath(); ctx.fill(); }
  ctx.restore();
}

function drawActionButton(ctx, state, id, x, y, w, h, label, primary) {
  const G = window.SW.CONFIG.GAMEPLAY, g = ctx.createLinearGradient(x, y, x, y + h);
  if (primary) { g.addColorStop(0, '#ffd45a'); g.addColorStop(1, '#d2841a'); } else { g.addColorStop(0, '#1e334a'); g.addColorStop(1, '#142334'); }
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h); ctx.strokeStyle = primary ? '#fff5c8' : '#856e46'; ctx.lineWidth = 2.4; ctx.strokeRect(x, y, w, h);
  window.SW.HUD.drawFittedText(ctx, label, x + w * 0.5, y + h * 0.5, w - 18, `800 ${primary ? 23 : 20}px ${G.fontSans}`, primary ? '#1a1204' : '#f4ecd9', 'center', state);
  state.uiHitboxes.push({ id, x, y, w, h });
}

function renderTitleScreen(ctx, state) {
  const { GAME_WIDTH: W, GAME_HEIGHT: H, GAMEPLAY: G } = window.SW.CONFIG, txt = window.SW.HUD.drawFittedText;
  ctx.save(); ctx.fillStyle = 'rgba(5,11,18,0.68)'; ctx.fillRect(0, 0, W, H);
  const w = 884, h = 544, cx = Math.floor((W - w) * 0.5), cy = Math.floor((H - h) * 0.5);
  drawCardBezel(ctx, cx, cy, w, h, '#b8924e', 'rgba(116,232,247,0.36)');
  txt(ctx, 'SALTGLASS WARREN', W * 0.5, cy + 76, w - 60, `800 54px ${G.fontSerif}`, '#ffe69e', 'center', state);
  txt(ctx, 'Guide lamp-keeper Ila through 7 subterranean salt-crystal Depths', W * 0.5, cy + 130, w - 80, `600 21px ${G.fontSans}`, '#a8d8e8', 'center', state);

  const pills = [['7 Escalating Depths', 'Keys, Seams, Brine & Levers'], ['Live Parchment Map', 'Inks corridors as you go'], ['Timed Par Challenge', 'Time, steps, oil & stars']];
  const pw = 258, gap = 18, rx = cx + Math.floor((w - (pw * 3 + gap * 2)) * 0.5), ry = cy + 174;
  pills.forEach((p, i) => {
    const px = rx + i * (pw + gap);
    ctx.fillStyle = 'rgba(22,39,56,0.88)'; ctx.fillRect(px, ry, pw, 84); ctx.strokeStyle = 'rgba(116,232,247,0.34)'; ctx.lineWidth = 1.4; ctx.strokeRect(px, ry, pw, 84);
    txt(ctx, p[0], px + pw * 0.5, ry + 28, pw - 16, `700 19px ${G.fontSans}`, '#ffd666', 'center', state);
    txt(ctx, p[1], px + pw * 0.5, ry + 58, pw - 14, `500 18px ${G.fontSans}`, '#cde0ec', 'center', state);
  });

  const b = state.bests || {};
  const bestLine = b.bestRunTime !== null && b.bestRunTime !== undefined
    ? `PERSONAL BEST: ${window.SW.STATS.formatRunClock(b.bestRunTime)} · ${b.bestTotalStars}/21 STARS · ${b.runsCompleted} ESCAPES`
    : 'BEAT PAR TIME & STEPS TO EARN 3 STARS ON EVERY DEPTH';
  txt(ctx, bestLine, W * 0.5, cy + 296, w - 64, `700 18px ${G.fontSans}`, '#9be8f5', 'center', state);
  drawActionButton(ctx, state, 'start_game', W * 0.5 - 190, cy + 334, 380, 68, 'START EXPEDITION  [Enter]', true);
  txt(ctx, 'WASD / Arrows Move  ·  Click Explored Tile Auto-Walk  ·  Space Pickaxe', W * 0.5, cy + 434, w - 48, `600 18px ${G.fontSans}`, '#e4dbc6', 'center', state);
  txt(ctx, 'C Compass  ·  X / Right-Click Chalk  ·  H Hint  ·  M Map  ·  P Pause  ·  N Mute', W * 0.5, cy + 466, w - 48, `600 18px ${G.fontSans}`, '#9db4c4', 'center', state);
  txt(ctx, 'Saltglass Warren · Original procedural Canvas & WebAudio maze game', W * 0.5, cy + 510, w - 60, `500 18px ${G.fontSans}`, '#728c9f', 'center', state);
  ctx.restore();
}

function renderPauseOverlay(ctx, state) {
  if (!state.paused || state.mode !== 'playing') return;
  const { GAME_WIDTH: W, GAME_HEIGHT: H, GAMEPLAY: G } = window.SW.CONFIG, txt = window.SW.HUD.drawFittedText;
  ctx.save(); ctx.fillStyle = 'rgba(6,12,20,0.72)'; ctx.fillRect(0, 0, W, H);
  const w = 524, h = 334, x = Math.floor((W - w) * 0.5), y = Math.floor((H - h) * 0.5);
  drawCardBezel(ctx, x, y, w, h, '#b8924e');
  txt(ctx, 'EXPEDITION PAUSED', x + w * 0.5, y + 54, w - 40, `800 32px ${G.fontSerif}`, '#ffe082', 'center', state);
  txt(ctx, 'Run clock is frozen while paused', x + w * 0.5, y + 96, w - 40, `600 19px ${G.fontSans}`, '#9db4c4', 'center', state);
  drawActionButton(ctx, state, 'resume_game', x + 72, y + 132, w - 144, 56, 'RESUME  [P / Esc]', true);
  drawActionButton(ctx, state, 'restart_depth', x + 72, y + 204, 180, 48, 'Restart [R]', false);
  drawActionButton(ctx, state, 'toggle_mute', x + w - 252, y + 204, 180, 48, state.muted ? 'Unmute [N]' : 'Mute [N]', false);
  txt(ctx, `Depth ${state.depth}/7 · ${state.maze.name}`, x + w * 0.5, y + 292, w - 40, `600 18px ${G.fontSans}`, '#8ba6ba', 'center', state);
  ctx.restore();
}

function renderDepthClearCard(ctx, state) {
  if (state.mode !== 'depth_clear' || !state.lastDepthSummary) return;
  const { GAME_WIDTH: W, GAME_HEIGHT: H, GAMEPLAY: G } = window.SW.CONFIG, txt = window.SW.HUD.drawFittedText;
  const sum = state.lastDepthSummary, eased = 1 - Math.pow(1 - (state.finishCardDelay > 0 ? Math.max(0, 1 - state.finishCardDelay / 0.72) : 1), 3);
  ctx.save(); ctx.fillStyle = `rgba(6,12,20,${(0.52 * eased).toFixed(2)})`; ctx.fillRect(0, 0, W, H);
  drawFinishSunburst(ctx, state);
  const w = 690, h = 482, x = Math.floor((W - w) * 0.5), y = Math.floor((H - h) * 0.5 + (1 - eased) * 54);
  drawCardBezel(ctx, x, y, w, h, '#ebb952', 'rgba(255,236,156,0.42)');
  txt(ctx, `DEPTH ${sum.depth} CLEARED`, x + w * 0.5, y + 46, w - 60, `800 38px ${G.fontSerif}`, '#ffe696', 'center', state);
  txt(ctx, sum.name + (sum.isNewBest ? '  ·  ★ NEW PERSONAL BEST' : ''), x + w * 0.5, y + 86, w - 60, `700 20px ${G.fontSans}`, sum.isNewBest ? '#7cf6ff' : '#a8c2d4', 'center', state);
  for (let s = 0; s < 3; s++) drawStarIcon(ctx, x + w * 0.5 + (s - 1) * 78, y + 144, 27, s < sum.stars);

  const beatT = sum.timeSec <= sum.parTimeSec, beatS = sum.steps <= sum.parSteps;
  const cells = [
    ['DEPTH TIME', window.SW.STATS.formatRunClock(sum.timeSec), `Par ${window.SW.STATS.formatShortSeconds(sum.parTimeSec)}${beatT ? ' ✓' : ''}`, beatT],
    ['STEPS TAKEN', String(sum.steps), `Par ${sum.parSteps}${beatS ? ' ✓' : ''}`, beatS],
    ['WRONG TURNS', String(sum.wrongTurns), sum.wrongTurns === 0 ? 'Flawless route!' : 'Dead-end detours', sum.wrongTurns === 0],
    ['MAP INKED', `${sum.exploredPercent}%`, 'Corridors charted', false],
    ['OIL REMAINING', `${sum.oilLeft}%`, `${sum.oilUsed}% burned`, false],
    ['TOTAL CLOCK', window.SW.STATS.formatRunClock(state.stats.runTimeSec), `Run steps: ${state.stats.totalSteps}`, false],
  ];
  const colW = 200, rowH = 82, gap = 16, gx0 = x + Math.floor((w - (colW * 3 + gap * 2)) * 0.5), gy0 = y + 194;
  cells.forEach((c, i) => {
    const gx = gx0 + (i % 3) * (colW + gap), gy = gy0 + Math.floor(i / 3) * (rowH + 14);
    ctx.fillStyle = 'rgba(21,37,56,0.92)'; ctx.fillRect(gx, gy, colW, rowH); ctx.strokeStyle = 'rgba(148,122,78,0.5)'; ctx.lineWidth = 1.4; ctx.strokeRect(gx, gy, colW, rowH);
    txt(ctx, c[0], gx + colW * 0.5, gy + 18, colW - 14, `700 18px ${G.fontSans}`, '#a4c0d2', 'center', state);
    txt(ctx, c[1], gx + colW * 0.5, gy + 45, colW - 14, `800 26px ${G.fontMono}`, '#fff5d8', 'center', state);
    txt(ctx, c[2], gx + colW * 0.5, gy + 69, colW - 14, `600 18px ${G.fontSans}`, c[3] ? '#96f2c8' : '#96bad0', 'center', state);
  });
  drawActionButton(ctx, state, 'next_depth', x + 44, y + 398, 420, 58, `DESCEND TO DEPTH ${state.depth + 1}  [Enter]`, true);
  drawActionButton(ctx, state, 'restart_depth', x + 482, y + 398, 164, 58, 'Replay [R]', false);
  ctx.restore();
}

function renderRunCompleteReport(ctx, state) {
  if (state.mode !== 'run_complete') return;
  const { GAME_WIDTH: W, GAME_HEIGHT: H, GAMEPLAY: G } = window.SW.CONFIG, txt = window.SW.HUD.drawFittedText, { stats, bests } = state;
  ctx.save(); ctx.fillStyle = 'rgba(6,12,20,0.72)'; ctx.fillRect(0, 0, W, H);
  drawFinishSunburst(ctx, state);
  const w = 964, h = 620, x = Math.floor((W - w) * 0.5), y = Math.floor((H - h) * 0.5);
  drawCardBezel(ctx, x, y, w, h, '#ebb952', 'rgba(255,236,156,0.40)');
  txt(ctx, 'DAYLIGHT REACHED — WARREN ESCAPED', x + w * 0.5, y + 46, w - 60, `800 36px ${G.fontSerif}`, '#ffe694', 'center', state);
  const stars = stats.depthRecords.reduce((a, r) => a + r.stars, 0);
  txt(ctx, `${state.isNewRunBest ? '★ NEW BEST RUN · ' : ''}${stars}/21 STARS EARNED`, x + w * 0.5, y + 84, w - 60, `700 20px ${G.fontSans}`, '#7ef4ff', 'center', state);

  const cards = [['TOTAL TIME', window.SW.STATS.formatRunClock(stats.runTimeSec)], ['TOTAL STEPS', String(stats.totalSteps)], ['WRONG TURNS', String(stats.totalWrongTurns)], ['TOOLS USED', String(stats.toolsUsed)]];
  const sw = 212, sg = 14, sx0 = x + Math.floor((w - (sw * 4 + sg * 3)) * 0.5);
  cards.forEach((c, i) => {
    const sx = sx0 + i * (sw + sg);
    ctx.fillStyle = 'rgba(21,38,56,0.92)'; ctx.fillRect(sx, y + 112, sw, 72); ctx.strokeStyle = 'rgba(212,166,78,0.45)'; ctx.lineWidth = 1.4; ctx.strokeRect(sx, y + 112, sw, 72);
    txt(ctx, c[0], sx + sw * 0.5, y + 132, sw - 14, `700 18px ${G.fontSans}`, '#9db4c4', 'center', state);
    txt(ctx, c[1], sx + sw * 0.5, y + 162, sw - 14, `800 26px ${G.fontMono}`, '#fff5d8', 'center', state);
  });

  const tx = x + 36, tw = w - 72, ty = y + 202;
  ctx.fillStyle = 'rgba(18,32,48,0.85)'; ctx.fillRect(tx, ty, tw, 34);
  [['DEPTH', 16, 290, 'left'], ['TIME', 410, 130, 'center'], ['STEPS', 550, 110, 'center'], ['WRONG', 668, 90, 'center'], ['STARS', 802, 120, 'center']].forEach(([l, ox, mw, al]) => txt(ctx, l, tx + ox, ty + 17, mw, `700 18px ${G.fontSans}`, '#ffd36b', al, state));
  for (let d = 1; d <= 7; d++) {
    const ry = ty + 38 + (d - 1) * 40, rec = stats.depthRecords.find((r) => r.depth === d), def = window.SW.DEPTHS.getDepthDefinition(d);
    ctx.fillStyle = d % 2 ? 'rgba(14,26,40,0.55)' : 'rgba(22,38,54,0.55)'; ctx.fillRect(tx, ry, tw, 36);
    txt(ctx, `${d}. ${def.name}`, tx + 16, ry + 18, 310, `600 18px ${G.fontSans}`, '#f0e6d2', 'left', state);
    txt(ctx, rec ? window.SW.STATS.formatRunClock(rec.timeSec) : '--:--.--', tx + 410, ry + 18, 130, `700 18px ${G.fontMono}`, '#e8f4fa', 'center', state);
    txt(ctx, rec ? String(rec.steps) : '-', tx + 550, ry + 18, 110, `700 18px ${G.fontMono}`, '#e8f4fa', 'center', state);
    txt(ctx, rec ? String(rec.wrongTurns) : '-', tx + 668, ry + 18, 90, `700 18px ${G.fontMono}`, rec && rec.wrongTurns > 0 ? '#ff9f80' : '#9db4c4', 'center', state);
    for (let s = 0; s < 3; s++) drawStarIcon(ctx, tx + 768 + s * 34, ry + 18, 12, s < (rec ? rec.stars : 0));
  }
  const bestText = bests && bests.bestRunTime !== null ? `Best: ${window.SW.STATS.formatRunClock(bests.bestRunTime)} · ${bests.bestTotalStars}/21 Stars · Restarts: ${stats.restarts}` : '';
  txt(ctx, bestText, x + 36, y + 562, 560, `600 18px ${G.fontSans}`, '#9db4c4', 'left', state);
  drawActionButton(ctx, state, 'play_again', x + w - 310, y + 534, 274, 58, 'NEW EXPEDITION [Enter]', true);
  ctx.restore();
}

window.SW.SCREENS = { renderTitleScreen, renderPauseOverlay, renderDepthClearCard, renderRunCompleteReport };
