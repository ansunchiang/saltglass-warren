/* Title screen, Pause overlay, Depth Result Card over golden sunburst, and Final 7-Depth Run Report */
window.SW = window.SW || {};

function drawStarIcon(ctx, cx, cy, r, filled) {
  ctx.save(); ctx.translate(cx, cy); ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -1.5708 + i * 0.6283, rad = i % 2 === 0 ? r : r * 0.44;
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad); else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fillStyle = filled ? '#ffd34e' : 'rgba(255, 224, 148, 0.12)';
  ctx.strokeStyle = filled ? '#fff3bd' : '#6e5c3e'; ctx.lineWidth = 2; ctx.fill(); ctx.stroke(); ctx.restore();
}

function drawFinishSunburst(ctx, state) {
  const { GAME_WIDTH: W, GAME_HEIGHT: H } = window.SW.CONFIG, cx = W * 0.5, cy = H * 0.5;
  ctx.save();
  const rad = ctx.createRadialGradient(cx, cy, 40, cx, cy, 620);
  rad.addColorStop(0, 'rgba(255, 234, 140, 0.44)'); rad.addColorStop(0.45, 'rgba(235, 160, 42, 0.18)'); rad.addColorStop(1, 'rgba(6, 12, 20, 0)');
  ctx.fillStyle = rad; ctx.fillRect(0, 0, W, H);
  ctx.translate(cx, cy); ctx.rotate(state.elapsedTime * 0.18);
  ctx.fillStyle = 'rgba(255, 224, 118, 0.12)';
  for (let i = 0; i < 14; i++) { ctx.rotate(0.4488); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(660, -24); ctx.lineTo(660, 24); ctx.closePath(); ctx.fill(); }
  ctx.restore();
}

function drawActionButton(ctx, state, id, x, y, w, h, label, primary) {
  const { GAMEPLAY } = window.SW.CONFIG;
  if (primary) { const g = ctx.createLinearGradient(x, y, x, y + h); g.addColorStop(0, '#f8c84a'); g.addColorStop(1, '#d2841a'); ctx.fillStyle = g; }
  else ctx.fillStyle = '#18283a';
  ctx.fillRect(x, y, w, h); ctx.strokeStyle = primary ? '#fff3bd' : '#7b6844'; ctx.lineWidth = 2.4; ctx.strokeRect(x, y, w, h);
  window.SW.HUD.drawFittedText(ctx, label, x + w * 0.5, y + h * 0.5, w - 18, `800 ${primary ? 23 : 20}px ${GAMEPLAY.fontSans}`, primary ? '#1a1204' : '#f4ecd9', 'center', state);
  state.uiHitboxes.push({ id, x, y, w, h });
}

function renderTitleScreen(ctx, state) {
  const { GAME_WIDTH: W, GAME_HEIGHT: H, GAMEPLAY } = window.SW.CONFIG;
  const txt = window.SW.HUD.drawFittedText;
  ctx.save(); ctx.fillStyle = 'rgba(6, 12, 20, 0.70)'; ctx.fillRect(0, 0, W, H);
  const w = 880, h = 540, cx = Math.floor((W - w) * 0.5), cy = Math.floor((H - h) * 0.5);
  const bg = ctx.createLinearGradient(cx, cy, cx, cy + h); bg.addColorStop(0, 'rgba(14, 26, 40, 0.96)'); bg.addColorStop(1, 'rgba(9, 17, 27, 0.97)');
  ctx.fillStyle = bg; ctx.fillRect(cx, cy, w, h);
  ctx.strokeStyle = '#9c7d48'; ctx.lineWidth = 3; ctx.strokeRect(cx, cy, w, h);
  ctx.strokeStyle = 'rgba(116, 232, 247, 0.35)'; ctx.lineWidth = 1.5; ctx.strokeRect(cx + 8, cy + 8, w - 16, h - 16);

  txt(ctx, 'SALTGLASS WARREN', W * 0.5, cy + 76, w - 60, `800 54px ${GAMEPLAY.fontSerif}`, '#ffe49c', 'center', state);
  txt(ctx, 'Guide lamp-keeper Ila through 7 subterranean salt-crystal Depths', W * 0.5, cy + 130, w - 80, `600 21px ${GAMEPLAY.fontSans}`, '#a8d6e6', 'center', state);

  const pills = [['7 Escalating Depths', 'Keys, Seams, Brine & Levers'], ['Live Parchment Map', 'Inks corridors as you go'], ['Timed Par Challenge', 'Time, steps, oil & stars']];
  const pw = 258, gap = 18, rx = cx + Math.floor((w - (pw * 3 + gap * 2)) * 0.5), ry = cy + 174;
  pills.forEach((p, i) => {
    const px = rx + i * (pw + gap);
    ctx.fillStyle = 'rgba(22, 39, 56, 0.86)'; ctx.fillRect(px, ry, pw, 84);
    ctx.strokeStyle = 'rgba(116, 232, 247, 0.32)'; ctx.lineWidth = 1.4; ctx.strokeRect(px, ry, pw, 84);
    txt(ctx, p[0], px + pw * 0.5, ry + 28, pw - 16, `700 19px ${GAMEPLAY.fontSans}`, '#ffd666', 'center', state);
    txt(ctx, p[1], px + pw * 0.5, ry + 58, pw - 14, `500 18px ${GAMEPLAY.fontSans}`, '#c9dce8', 'center', state);
  });

  const bests = state.bests || {};
  const bestLine = bests.bestRunTime !== null && bests.bestRunTime !== undefined
    ? `PERSONAL BEST: ${window.SW.STATS.formatRunClock(bests.bestRunTime)} · ${bests.bestTotalStars}/21 STARS · ${bests.runsCompleted} ESCAPES`
    : 'BEAT PAR TIME & STEPS TO EARN 3 STARS ON EVERY DEPTH';
  txt(ctx, bestLine, W * 0.5, cy + 296, w - 64, `700 18px ${GAMEPLAY.fontSans}`, '#9be8f5', 'center', state);
  drawActionButton(ctx, state, 'start_game', W * 0.5 - 190, cy + 334, 380, 68, 'START EXPEDITION  [Enter]', true);
  txt(ctx, 'WASD / Arrows Move  ·  Click Explored Tile Auto-Walk  ·  Space Pickaxe', W * 0.5, cy + 434, w - 48, `600 18px ${GAMEPLAY.fontSans}`, '#e4dbc6', 'center', state);
  txt(ctx, 'C Compass  ·  X / Right-Click Chalk  ·  H Hint  ·  M Map  ·  P Pause  ·  N Mute', W * 0.5, cy + 466, w - 48, `600 18px ${GAMEPLAY.fontSans}`, '#9db4c4', 'center', state);
  txt(ctx, 'Saltglass Warren · Original procedural Canvas & WebAudio maze game', W * 0.5, cy + 510, w - 60, `500 18px ${GAMEPLAY.fontSans}`, '#6e8699', 'center', state);
  ctx.restore();
}

function renderPauseOverlay(ctx, state) {
  if (!state.paused || state.mode !== 'playing') return;
  const { GAME_WIDTH: W, GAME_HEIGHT: H, GAMEPLAY } = window.SW.CONFIG, txt = window.SW.HUD.drawFittedText;
  ctx.save(); ctx.fillStyle = 'rgba(6, 12, 20, 0.72)'; ctx.fillRect(0, 0, W, H);
  const w = 520, h = 330, x = Math.floor((W - w) * 0.5), y = Math.floor((H - h) * 0.5);
  ctx.fillStyle = 'rgba(13, 24, 36, 0.96)'; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#a38248'; ctx.lineWidth = 3; ctx.strokeRect(x, y, w, h);
  txt(ctx, 'EXPEDITION PAUSED', x + w * 0.5, y + 54, w - 40, `800 32px ${GAMEPLAY.fontSerif}`, '#ffe082', 'center', state);
  txt(ctx, 'Run clock is frozen while paused', x + w * 0.5, y + 96, w - 40, `600 19px ${GAMEPLAY.fontSans}`, '#9db4c4', 'center', state);
  drawActionButton(ctx, state, 'resume_game', x + 70, y + 132, w - 140, 56, 'RESUME  [P / Esc]', true);
  drawActionButton(ctx, state, 'restart_depth', x + 70, y + 204, 180, 48, 'Restart [R]', false);
  drawActionButton(ctx, state, 'toggle_mute', x + w - 250, y + 204, 180, 48, state.muted ? 'Unmute [N]' : 'Mute [N]', false);
  txt(ctx, `Depth ${state.depth}/7 · ${state.maze.name}`, x + w * 0.5, y + 290, w - 40, `600 18px ${GAMEPLAY.fontSans}`, '#8ba6ba', 'center', state);
  ctx.restore();
}

function renderDepthClearCard(ctx, state) {
  if (state.mode !== 'depth_clear' || !state.lastDepthSummary) return;
  const { GAME_WIDTH: W, GAME_HEIGHT: H, GAMEPLAY } = window.SW.CONFIG, txt = window.SW.HUD.drawFittedText;
  const sum = state.lastDepthSummary, eased = 1 - Math.pow(1 - (state.finishCardDelay > 0 ? Math.max(0, 1 - state.finishCardDelay / 0.72) : 1), 3);

  ctx.save(); ctx.fillStyle = `rgba(8, 14, 22, ${(0.56 * eased).toFixed(2)})`; ctx.fillRect(0, 0, W, H);
  drawFinishSunburst(ctx, state);
  const w = 684, h = 476, x = Math.floor((W - w) * 0.5), y = Math.floor((H - h) * 0.5 + (1 - eased) * 54);
  ctx.fillStyle = 'rgba(13, 24, 38, 0.96)'; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#e0b052'; ctx.lineWidth = 3.2; ctx.strokeRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(255, 232, 150, 0.38)'; ctx.lineWidth = 1.4; ctx.strokeRect(x + 8, y + 8, w - 16, h - 16);

  txt(ctx, `DEPTH ${sum.depth} CLEARED`, x + w * 0.5, y + 44, w - 60, `800 36px ${GAMEPLAY.fontSerif}`, '#ffe394', 'center', state);
  txt(ctx, sum.name + (sum.isNewBest ? '  ·  ★ NEW PERSONAL BEST' : ''), x + w * 0.5, y + 84, w - 60, `700 20px ${GAMEPLAY.fontSans}`, sum.isNewBest ? '#74f5ff' : '#a8c2d4', 'center', state);
  for (let s = 0; s < 3; s++) drawStarIcon(ctx, x + w * 0.5 + (s - 1) * 76, y + 142, 26, s < sum.stars);

  const cells = [
    ['DEPTH TIME', window.SW.STATS.formatRunClock(sum.timeSec), `Par ${window.SW.STATS.formatShortSeconds(sum.parTimeSec)}`],
    ['STEPS TAKEN', String(sum.steps), `Par ${sum.parSteps}`],
    ['WRONG TURNS', String(sum.wrongTurns), sum.wrongTurns === 0 ? 'Flawless route!' : 'Dead-end detours'],
    ['MAP INKED', `${sum.exploredPercent}%`, 'Corridors charted'],
    ['OIL REMAINING', `${sum.oilLeft}%`, `${sum.oilUsed}% burned`],
    ['TOTAL CLOCK', window.SW.STATS.formatRunClock(state.stats.runTimeSec), `Run steps: ${state.stats.totalSteps}`],
  ];
  const colW = 198, rowH = 82, gap = 16, gx0 = x + Math.floor((w - (colW * 3 + gap * 2)) * 0.5), gy0 = y + 190;
  cells.forEach((c, i) => {
    const gx = gx0 + (i % 3) * (colW + gap), gy = gy0 + Math.floor(i / 3) * (rowH + 14);
    ctx.fillStyle = 'rgba(21, 37, 54, 0.92)'; ctx.fillRect(gx, gy, colW, rowH);
    ctx.strokeStyle = 'rgba(130, 110, 74, 0.45)'; ctx.lineWidth = 1.4; ctx.strokeRect(gx, gy, colW, rowH);
    txt(ctx, c[0], gx + colW * 0.5, gy + 18, colW - 14, `700 18px ${GAMEPLAY.fontSans}`, '#9db4c4', 'center', state);
    txt(ctx, c[1], gx + colW * 0.5, gy + 45, colW - 14, `800 26px ${GAMEPLAY.fontMono}`, '#fff4d6', 'center', state);
    txt(ctx, c[2], gx + colW * 0.5, gy + 69, colW - 14, `500 18px ${GAMEPLAY.fontSans}`, '#7fa1b8', 'center', state);
  });
  drawActionButton(ctx, state, 'next_depth', x + 44, y + 394, 416, 58, `DESCEND TO DEPTH ${state.depth + 1}  [Enter]`, true);
  drawActionButton(ctx, state, 'restart_depth', x + 478, y + 394, 162, 58, 'Replay [R]', false);
  ctx.restore();
}

function renderRunCompleteReport(ctx, state) {
  if (state.mode !== 'run_complete') return;
  const { GAME_WIDTH: W, GAME_HEIGHT: H, GAMEPLAY } = window.SW.CONFIG, txt = window.SW.HUD.drawFittedText;
  const { stats, bests } = state;
  ctx.save(); ctx.fillStyle = 'rgba(6, 12, 20, 0.72)'; ctx.fillRect(0, 0, W, H);
  drawFinishSunburst(ctx, state);
  const w = 960, h = 616, x = Math.floor((W - w) * 0.5), y = Math.floor((H - h) * 0.5);
  ctx.fillStyle = 'rgba(13, 24, 38, 0.97)'; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#e6b852'; ctx.lineWidth = 3.2; ctx.strokeRect(x, y, w, h);

  txt(ctx, 'DAYLIGHT REACHED — WARREN ESCAPED', x + w * 0.5, y + 46, w - 60, `800 36px ${GAMEPLAY.fontSerif}`, '#ffe694', 'center', state);
  const totalStars = stats.depthRecords.reduce((a, r) => a + r.stars, 0);
  txt(ctx, `${state.isNewRunBest ? '★ NEW BEST RUN · ' : ''}${totalStars}/21 STARS EARNED`, x + w * 0.5, y + 84, w - 60, `700 20px ${GAMEPLAY.fontSans}`, '#7ef4ff', 'center', state);

  const cards = [['TOTAL TIME', window.SW.STATS.formatRunClock(stats.runTimeSec)], ['TOTAL STEPS', String(stats.totalSteps)], ['WRONG TURNS', String(stats.totalWrongTurns)], ['TOOLS USED', String(stats.toolsUsed)]];
  const sw = 212, sg = 14, sx0 = x + Math.floor((w - (sw * 4 + sg * 3)) * 0.5);
  cards.forEach((c, i) => {
    const sx = sx0 + i * (sw + sg);
    ctx.fillStyle = 'rgba(21, 38, 56, 0.92)'; ctx.fillRect(sx, y + 112, sw, 72);
    ctx.strokeStyle = 'rgba(212, 166, 78, 0.45)'; ctx.lineWidth = 1.4; ctx.strokeRect(sx, y + 112, sw, 72);
    txt(ctx, c[0], sx + sw * 0.5, y + 132, sw - 14, `700 18px ${GAMEPLAY.fontSans}`, '#9db4c4', 'center', state);
    txt(ctx, c[1], sx + sw * 0.5, y + 162, sw - 14, `800 26px ${GAMEPLAY.fontMono}`, '#fff5d8', 'center', state);
  });

  const tx = x + 36, tw = w - 72, ty = y + 202;
  ctx.fillStyle = 'rgba(18, 32, 48, 0.85)'; ctx.fillRect(tx, ty, tw, 34);
  [['DEPTH', 16, 290, 'left'], ['TIME', 410, 130, 'center'], ['STEPS', 550, 110, 'center'], ['WRONG', 668, 90, 'center'], ['STARS', 802, 120, 'center']]
    .forEach(([l, ox, mw, al]) => txt(ctx, l, tx + ox, ty + 17, mw, `700 18px ${GAMEPLAY.fontSans}`, '#ffd36b', al, state));

  for (let d = 1; d <= 7; d++) {
    const ry = ty + 38 + (d - 1) * 40, rec = stats.depthRecords.find((r) => r.depth === d), def = window.SW.DEPTHS.getDepthDefinition(d);
    ctx.fillStyle = d % 2 === 0 ? 'rgba(22, 38, 54, 0.55)' : 'rgba(14, 26, 40, 0.55)'; ctx.fillRect(tx, ry, tw, 36);
    txt(ctx, `${d}. ${def.name}`, tx + 16, ry + 18, 310, `600 18px ${GAMEPLAY.fontSans}`, '#f0e6d2', 'left', state);
    txt(ctx, rec ? window.SW.STATS.formatRunClock(rec.timeSec) : '--:--.--', tx + 410, ry + 18, 130, `700 18px ${GAMEPLAY.fontMono}`, '#e8f4fa', 'center', state);
    txt(ctx, rec ? String(rec.steps) : '-', tx + 550, ry + 18, 110, `700 18px ${GAMEPLAY.fontMono}`, '#e8f4fa', 'center', state);
    txt(ctx, rec ? String(rec.wrongTurns) : '-', tx + 668, ry + 18, 90, `700 18px ${GAMEPLAY.fontMono}`, rec && rec.wrongTurns > 0 ? '#ff9f80' : '#9db4c4', 'center', state);
    for (let s = 0; s < 3; s++) drawStarIcon(ctx, tx + 768 + s * 34, ry + 18, 12, s < (rec ? rec.stars : 0));
  }

  const bestText = bests && bests.bestRunTime !== null ? `Best: ${window.SW.STATS.formatRunClock(bests.bestRunTime)} · ${bests.bestTotalStars}/21 Stars · Restarts: ${stats.restarts}` : '';
  txt(ctx, bestText, x + 36, y + 560, 560, `600 18px ${GAMEPLAY.fontSans}`, '#9db4c4', 'left', state);
  drawActionButton(ctx, state, 'play_again', x + w - 310, y + 532, 274, 58, 'NEW EXPEDITION [Enter]', true);
  ctx.restore();
}

window.SW.SCREENS = { renderTitleScreen, renderPauseOverlay, renderDepthClearCard, renderRunCompleteReport };
