/* Top HUD bar with >=28px primary numerals, >=18px labels, oil gauge, vector pickaxe icon, and clip guard */
window.SW = window.SW || {};

function drawFittedText(ctx, text, x, y, maxW, font, color, align, state) {
  ctx.save(); ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
  let s = String(text), mw = ctx.measureText(s).width;
  if (maxW > 0 && mw > maxW) {
    const m = font.match(/(\d+(?:\.\d+)?)px/);
    if (m) {
      const orig = parseFloat(m[1]), sc = Math.max(18, Math.floor(orig * (maxW / mw)));
      if (sc < orig) { ctx.font = font.replace(`${m[1]}px`, `${sc}px`); mw = ctx.measureText(s).width; }
    }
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

function drawVectorPickaxe(ctx, cx, cy, color) {
  ctx.save(); ctx.translate(cx, cy);
  ctx.strokeStyle = '#c89a5b'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(-6, 7); ctx.lineTo(5, -4); ctx.stroke();
  ctx.strokeStyle = color; ctx.lineWidth = 2.8; ctx.beginPath(); ctx.moveTo(-2, -7); ctx.quadraticCurveTo(5, -6, 8, 1); ctx.stroke();
  ctx.restore();
}

function drawHudToolButton(ctx, state, id, x, y, w, h, label, stroke, dis, isPick) {
  const { GAMEPLAY } = window.SW.CONFIG;
  ctx.fillStyle = dis ? '#101a26' : '#18293c'; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = dis ? '#2c3d50' : (stroke || '#6e5c3e'); ctx.lineWidth = 1.8; ctx.strokeRect(x, y, w, h);
  if (isPick) {
    drawVectorPickaxe(ctx, x + 22, y + h * 0.5, dis ? '#5c6f82' : '#ffbd66');
    drawFittedText(ctx, label, x + 54, y + h * 0.5, w - 34, `800 20px ${GAMEPLAY.fontSans}`, dis ? '#5c6f82' : '#fff2d2', 'center', state);
  } else {
    drawFittedText(ctx, label, x + w * 0.5, y + h * 0.5, w - 8, `700 18px ${GAMEPLAY.fontSans}`, dis ? '#5c6f82' : '#f4ecd9', 'center', state);
  }
  state.uiHitboxes.push({ id, x, y, w, h });
}

function renderTopHud(ctx, state) {
  const { GAME_WIDTH: W, LAYOUT, PALETTE, GAMEPLAY: G, KEY_COLORS } = window.SW.CONFIG;
  const { maze, player, stats } = state;

  ctx.fillStyle = PALETTE.hudBg; ctx.fillRect(0, 0, W, LAYOUT.hudHeight);
  ctx.fillStyle = PALETTE.hudBorder; ctx.fillRect(0, LAYOUT.hudHeight - 2, W, 2);
  ctx.fillStyle = 'rgba(130, 110, 74, 0.34)';
  [242, 460, 646, 886].forEach((dx) => ctx.fillRect(dx, 10, 1.5, LAYOUT.hudHeight - 20));

  drawFittedText(ctx, `DEPTH ${state.depth}/7`, 16, 24, 218, `800 28px ${G.fontSans}`, PALETTE.hudAccent, 'left', state);
  drawFittedText(ctx, maze.name, 16, 56, 218, `600 18px ${G.fontSans}`, PALETTE.hudMuted, 'left', state);

  drawFittedText(ctx, state.paused ? 'PAUSED' : 'TIME', 254, 18, 194, `700 18px ${G.fontSans}`, state.paused ? '#ff8b66' : PALETTE.hudMuted, 'left', state);
  drawFittedText(ctx, window.SW.STATS.formatRunClock(stats.runTimeSec), 254, 50, 196, `800 32px ${G.fontMono}`, '#fff6dc', 'left', state);

  drawFittedText(ctx, 'STEPS', 472, 18, 74, `700 18px ${G.fontSans}`, PALETTE.hudMuted, 'left', state);
  drawFittedText(ctx, `WRONG ${stats.depthWrongTurns}`, 636, 18, 96, `700 18px ${G.fontSans}`, stats.depthWrongTurns > 0 ? '#ff8e72' : '#7490a6', 'right', state);
  drawFittedText(ctx, String(stats.depthSteps), 472, 50, 92, `800 32px ${G.fontMono}`, PALETTE.hudText, 'left', state);
  drawFittedText(ctx, `PAR ${maze.parSteps}`, 636, 53, 88, `600 18px ${G.fontSans}`, '#8aa2b5', 'right', state);

  const oilPct = Math.round(player.oil), lowOil = oilPct < 25;
  drawFittedText(ctx, lowOil ? `LOW OIL ${oilPct}%` : `OIL ${oilPct}%`, 658, 20, 132, `700 18px ${G.fontSans}`, lowOil ? PALETTE.hudDanger : '#ffd068', 'left', state);

  if (state.brine && state.brine.enabled) {
    drawFittedText(ctx, `TIDE ${Math.round(window.SW.BRINE.getBrineRiseProgress(state) * 100)}%`, 874, 20, 96, `700 18px ${G.fontSans}`, '#6cf0ff', 'right', state);
  } else if (maze.keys.length > 0) {
    for (let k = maze.keys.length - 1, kx = 870; k >= 0; k--, kx -= 26) {
      const meta = KEY_COLORS[k] || KEY_COLORS[0], has = ((player.keyMask >> k) & 1) === 1;
      ctx.fillStyle = has ? meta.fill : 'rgba(255,255,255,0.08)'; ctx.strokeStyle = meta.fill; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(kx - 10, 11); ctx.lineTo(kx, 20); ctx.lineTo(kx - 10, 29); ctx.lineTo(kx - 20, 20); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }

  const bx = 658, by = 39, bw = 216, bh = 22, fw = Math.max(0, Math.round((bw - 4) * (player.oil / G.maxOil)));
  ctx.fillStyle = '#070d15'; ctx.fillRect(bx, by, bw, bh);
  if (fw > 0) {
    const gr = ctx.createLinearGradient(bx, by, bx + bw, by);
    gr.addColorStop(0, lowOil ? '#c82d2d' : '#c96b18'); gr.addColorStop(1, lowOil ? '#ff7744' : '#ffd45c');
    ctx.fillStyle = gr; ctx.fillRect(bx + 2, by + 2, fw, bh - 4);
  }
  ctx.strokeStyle = lowOil ? '#ff6b52' : '#785e36'; ctx.lineWidth = 1.8; ctx.strokeRect(bx, by, bw, bh);

  const y = 14, h = 48;
  if (maze.crackedWalls.length > 0) {
    drawHudToolButton(ctx, state, 'tool_pick', 896, y, 78, h, String(player.pickaxeCharges), '#ffae52', player.pickaxeCharges <= 0, true);
    drawHudToolButton(ctx, state, 'tool_compass', 980, y, 74, h, `C:${player.compassCharges}`, '#ffd15c', player.compassCharges <= 0);
    drawHudToolButton(ctx, state, 'tool_chalk', 1060, y, 54, h, 'X', '#e8e2b8', false);
    drawHudToolButton(ctx, state, 'tool_hint', 1120, y, 52, h, 'H', '#74e8f7', false);
    drawHudToolButton(ctx, state, 'toggle_pause', 1178, y, 44, h, 'P', '#9db4c4', false);
    drawHudToolButton(ctx, state, 'toggle_mute', 1226, y, 44, h, state.muted ? '✕' : '♪', '#9db4c4', false);
  } else {
    drawHudToolButton(ctx, state, 'tool_compass', 898, y, 84, h, `C · ${player.compassCharges}`, '#ffd15c', player.compassCharges <= 0);
    drawHudToolButton(ctx, state, 'tool_chalk', 988, y, 82, h, 'X · Chk', '#e8e2b8', false);
    drawHudToolButton(ctx, state, 'tool_hint', 1076, y, 82, h, 'H · Hnt', '#74e8f7', false);
    drawHudToolButton(ctx, state, 'toggle_pause', 1164, y, 50, h, 'P', '#9db4c4', false);
    drawHudToolButton(ctx, state, 'toggle_mute', 1220, y, 50, h, state.muted ? '✕' : '♪', '#9db4c4', false);
  }
}

function renderToastBanner(ctx, state) {
  if (!state.toast || state.toast.timer <= 0 || !state.toast.text || state.mode !== 'playing') return;
  const { LAYOUT, GAMEPLAY } = window.SW.CONFIG;
  ctx.save(); ctx.globalAlpha = Math.min(1, state.toast.timer * 1.8); ctx.font = `700 18px ${GAMEPLAY.fontSans}`;
  const tw = Math.min(LAYOUT.mazeW - 40, ctx.measureText(state.toast.text).width + 32);
  const bx = LAYOUT.mazeX + (LAYOUT.mazeW - tw) * 0.5, by = LAYOUT.mazeY + LAYOUT.mazeH - 52;
  ctx.fillStyle = 'rgba(10, 18, 28, 0.92)'; ctx.strokeStyle = state.toast.color || '#ffd15c'; ctx.lineWidth = 2;
  ctx.fillRect(bx, by, tw, 36); ctx.strokeRect(bx, by, tw, 36);
  drawFittedText(ctx, state.toast.text, bx + tw * 0.5, by + 18, tw - 18, `700 18px ${GAMEPLAY.fontSans}`, '#fff4dc', 'center', state);
  ctx.restore();
}

window.SW.HUD = { drawFittedText, renderTopHud, renderToastBanner };
