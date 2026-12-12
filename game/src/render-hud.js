/* Top HUD bar with >=28px primary numerals, >=18px labels, oil gauge, custom vector tool icons, and clip guard */
window.SW = window.SW || {};

function drawFittedText(ctx, text, x, y, maxW, font, color, align, state) {
  ctx.save(); ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
  let s = String(text), mw = ctx.measureText(s).width;
  if (maxW > 0 && mw > maxW) {
    const m = font.match(/(\d+(?:\.\d+)?)px/);
    if (m) { const orig = parseFloat(m[1]), sc = Math.max(18, Math.floor(orig * (maxW / mw))); if (sc < orig) { ctx.font = font.replace(`${m[1]}px`, `${sc}px`); mw = ctx.measureText(s).width; } }
    if (mw > maxW) {
      if (state && state.labelOverflowWarnings && state.labelOverflowWarnings.length < 20) {
        const msg = `clip-guarded: "${s}" (${Math.round(mw)} > ${Math.round(maxW)})`;
        if (!state.labelOverflowWarnings.includes(msg)) state.labelOverflowWarnings.push(msg);
      }
      while (s.length > 2 && ctx.measureText(`${s}…`).width > maxW) s = s.slice(0, -1);
      s += '…';
    }
  }
  ctx.fillText(s, x, y); ctx.restore();
}

function drawToolGlyph(ctx, kind, cx, cy, col, muted, paused) {
  ctx.save(); ctx.translate(cx, cy); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (kind === 'pick') {
    ctx.strokeStyle = '#c89a5b'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(-7, 8); ctx.lineTo(5, -4); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-3, -8); ctx.quadraticCurveTo(5, -7, 9, 1); ctx.stroke();
  } else if (kind === 'compass') {
    ctx.strokeStyle = col; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(0, 0, 9.5, 0, 6.283); ctx.stroke();
    ctx.fillStyle = '#ff6b57'; ctx.beginPath(); ctx.moveTo(0, -7.5); ctx.lineTo(3, 0); ctx.lineTo(-3, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8f4fa'; ctx.beginPath(); ctx.moveTo(0, 7.5); ctx.lineTo(3, 0); ctx.lineTo(-3, 0); ctx.closePath(); ctx.fill();
  } else if (kind === 'chalk') {
    // Angled ivory chalk stick writing a glowing mark
    ctx.rotate(-0.72); ctx.fillStyle = col; ctx.fillRect(-2.6, -8.5, 5.2, 13.5);
    ctx.beginPath(); ctx.moveTo(-2.6, 5); ctx.lineTo(2.6, 5); ctx.lineTo(0, 9.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(20,30,42,0.5)'; ctx.fillRect(-2.6, -3.5, 5.2, 2);
  } else if (kind === 'hint') {
    ctx.fillStyle = col; ctx.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * 0.7854, r = i % 2 ? 3.2 : 9.5; if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    ctx.closePath(); ctx.fill();
  } else if (kind === 'pause') {
    ctx.fillStyle = col;
    if (paused) { ctx.beginPath(); ctx.moveTo(-4, -7); ctx.lineTo(7, 0); ctx.lineTo(-4, 7); ctx.closePath(); ctx.fill(); }
    else { ctx.fillRect(-5.5, -7, 3.8, 14); ctx.fillRect(1.7, -7, 3.8, 14); }
  } else if (kind === 'mute') {
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-8, -3); ctx.lineTo(-3, -3); ctx.lineTo(2, -7.5); ctx.lineTo(2, 7.5); ctx.lineTo(-3, 3); ctx.lineTo(-8, 3); ctx.closePath(); ctx.fill();
    if (muted) { ctx.strokeStyle = '#ff6d6d'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(4, -5); ctx.lineTo(10, 5); ctx.moveTo(10, -5); ctx.lineTo(4, 5); ctx.stroke(); }
    else { ctx.strokeStyle = col; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(3, 0, 4.5, -0.9, 0.9); ctx.stroke(); ctx.beginPath(); ctx.arc(3, 0, 8, -0.9, 0.9); ctx.stroke(); }
  }
  ctx.restore();
}

function drawHudToolButton(ctx, state, id, x, y, w, h, kind, countText, stroke, dis) {
  const G = window.SW.CONFIG.GAMEPLAY, g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, dis ? '#0f1824' : '#1b2f45'); g.addColorStop(1, dis ? '#0b121c' : '#122132');
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = dis ? '#2c3d50' : (stroke || '#7a6540'); ctx.lineWidth = 1.8; ctx.strokeRect(x, y, w, h);
  const col = dis ? '#56697d' : (stroke || '#f4ecd9');
  if (countText !== null && countText !== undefined) {
    drawToolGlyph(ctx, kind, x + 21, y + h * 0.5, col, state.muted, state.paused);
    drawFittedText(ctx, countText, x + w - 20, y + h * 0.5, w - 34, `800 20px ${G.fontSans}`, dis ? '#56697d' : '#fff4d6', 'center', state);
  } else drawToolGlyph(ctx, kind, x + w * 0.5, y + h * 0.5, col, state.muted, state.paused);
  state.uiHitboxes.push({ id, x, y, w, h });
}

function renderTopHud(ctx, state) {
  const { GAME_WIDTH: W, LAYOUT: L, PALETTE: P, GAMEPLAY: G, KEY_COLORS } = window.SW.CONFIG, { maze, player, stats } = state;
  const hg = ctx.createLinearGradient(0, 0, 0, L.hudHeight); hg.addColorStop(0, '#0f1b2a'); hg.addColorStop(1, '#09111b');
  ctx.fillStyle = hg; ctx.fillRect(0, 0, W, L.hudHeight);
  ctx.fillStyle = '#7c643b'; ctx.fillRect(0, L.hudHeight - 2, W, 2);
  ctx.fillStyle = 'rgba(116,232,247,0.22)'; ctx.fillRect(0, L.hudHeight - 3, L.mazeW, 1);
  ctx.fillStyle = 'rgba(146,122,80,0.36)'; [236, 452, 646, 888].forEach((dx) => ctx.fillRect(dx, 10, 1.5, L.hudHeight - 20));

  drawFittedText(ctx, `DEPTH ${state.depth}/7`, 16, 24, 212, `800 28px ${G.fontSans}`, P.hudAccent, 'left', state);
  drawFittedText(ctx, maze.name, 16, 56, 212, `600 18px ${G.fontSans}`, '#9ec4d8', 'left', state);
  drawFittedText(ctx, state.paused ? 'PAUSED' : 'TIME', 248, 18, 194, `700 18px ${G.fontSans}`, state.paused ? '#ff8b66' : P.hudMuted, 'left', state);
  drawFittedText(ctx, window.SW.STATS.formatRunClock(stats.runTimeSec), 248, 50, 196, `800 32px ${G.fontMono}`, '#fff7de', 'left', state);

  drawFittedText(ctx, 'STEPS', 464, 18, 72, `700 18px ${G.fontSans}`, P.hudMuted, 'left', state);
  if (stats.depthWrongTurns > 0) {
    ctx.fillStyle = 'rgba(255,104,72,0.18)'; ctx.fillRect(542, 7, 96, 22);
    ctx.strokeStyle = 'rgba(255,128,92,0.55)'; ctx.lineWidth = 1.2; ctx.strokeRect(542, 7, 96, 22);
  }
  drawFittedText(ctx, `WRONG ${stats.depthWrongTurns}`, 634, 18, 92, `700 18px ${G.fontSans}`, stats.depthWrongTurns > 0 ? '#ff9978' : '#7692a8', 'right', state);
  drawFittedText(ctx, String(stats.depthSteps), 464, 50, 92, `800 32px ${G.fontMono}`, P.hudText, 'left', state);
  drawFittedText(ctx, `PAR ${maze.parSteps}`, 634, 53, 92, `600 18px ${G.fontSans}`, '#8ba6ba', 'right', state);

  const oilPct = Math.round(player.oil), lowOil = oilPct < 25;
  drawFittedText(ctx, lowOil ? `LOW OIL ${oilPct}%` : `OIL ${oilPct}%`, 656, 20, 130, `700 18px ${G.fontSans}`, lowOil ? P.hudDanger : '#ffd268', 'left', state);
  if (state.brine && state.brine.enabled) {
    drawFittedText(ctx, `TIDE ${Math.round(window.SW.BRINE.getBrineRiseProgress(state) * 100)}%`, 880, 20, 92, `700 18px ${G.fontSans}`, '#72f4ff', 'right', state);
  } else {
    for (let k = maze.keys.length - 1, kx = 876; k >= 0; k--, kx -= 26) {
      const m = KEY_COLORS[k] || KEY_COLORS[0], has = ((player.keyMask >> k) & 1) === 1;
      ctx.fillStyle = has ? m.fill : 'rgba(255,255,255,0.08)'; ctx.strokeStyle = m.fill; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(kx - 10, 11); ctx.lineTo(kx, 20); ctx.lineTo(kx - 10, 29); ctx.lineTo(kx - 20, 20); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }

  const bx = 656, by = 39, bw = 222, bh = 22, fw = Math.max(0, Math.round((bw - 4) * (player.oil / G.maxOil)));
  ctx.fillStyle = '#070d15'; ctx.fillRect(bx, by, bw, bh);
  if (fw > 0) {
    const gr = ctx.createLinearGradient(bx, by, bx + bw, by);
    gr.addColorStop(0, lowOil ? '#c82d2d' : '#c96b18'); gr.addColorStop(1, lowOil ? '#ff7744' : '#ffd862');
    ctx.fillStyle = gr; ctx.fillRect(bx + 2, by + 2, fw, bh - 4);
    ctx.fillStyle = 'rgba(255,255,232,0.25)'; ctx.fillRect(bx + 2, by + 2, fw, 4);
  }
  ctx.strokeStyle = lowOil ? '#ff6b52' : '#85683c'; ctx.lineWidth = 1.8; ctx.strokeRect(bx, by, bw, bh);

  const y = 14, h = 48;
  if (maze.crackedWalls.length > 0) {
    drawHudToolButton(ctx, state, 'tool_pick', 898, y, 74, h, 'pick', String(player.pickaxeCharges), '#ffb356', player.pickaxeCharges <= 0);
    drawHudToolButton(ctx, state, 'tool_compass', 978, y, 74, h, 'compass', String(player.compassCharges), '#ffd662', player.compassCharges <= 0);
    drawHudToolButton(ctx, state, 'tool_chalk', 1058, y, 52, h, 'chalk', null, '#ebe5be', false);
    drawHudToolButton(ctx, state, 'tool_hint', 1116, y, 52, h, 'hint', null, '#74e8f7', false);
    drawHudToolButton(ctx, state, 'toggle_pause', 1174, y, 44, h, 'pause', null, '#a8c2d4', false);
    drawHudToolButton(ctx, state, 'toggle_mute', 1224, y, 44, h, 'mute', null, '#a8c2d4', false);
  } else {
    drawHudToolButton(ctx, state, 'tool_compass', 900, y, 82, h, 'compass', String(player.compassCharges), '#ffd662', player.compassCharges <= 0);
    drawHudToolButton(ctx, state, 'tool_chalk', 988, y, 82, h, 'chalk', 'X', '#ebe5be', false);
    drawHudToolButton(ctx, state, 'tool_hint', 1076, y, 82, h, 'hint', 'H', '#74e8f7', false);
    drawHudToolButton(ctx, state, 'toggle_pause', 1164, y, 50, h, 'pause', null, '#a8c2d4', false);
    drawHudToolButton(ctx, state, 'toggle_mute', 1220, y, 50, h, 'mute', null, '#a8c2d4', false);
  }
}

function renderToastBanner(ctx, state) {
  if (!state.toast || state.toast.timer <= 0 || !state.toast.text || state.mode !== 'playing') return;
  const { LAYOUT: L, GAMEPLAY: G } = window.SW.CONFIG;
  ctx.save(); ctx.globalAlpha = Math.min(1, state.toast.timer * 1.8); ctx.font = `700 18px ${G.fontSans}`;
  const tw = Math.min(L.mazeW - 40, ctx.measureText(state.toast.text).width + 32), bx = L.mazeX + (L.mazeW - tw) * 0.5, by = L.mazeY + L.mazeH - 52;
  ctx.fillStyle = 'rgba(10,18,28,0.94)'; ctx.strokeStyle = state.toast.color || '#ffd15c'; ctx.lineWidth = 2;
  ctx.fillRect(bx, by, tw, 36); ctx.strokeRect(bx, by, tw, 36);
  drawFittedText(ctx, state.toast.text, bx + tw * 0.5, by + 18, tw - 18, `700 18px ${G.fontSans}`, '#fff4dc', 'center', state);
  ctx.restore();
}

window.SW.HUD = { drawFittedText, renderTopHud, renderToastBanner };
