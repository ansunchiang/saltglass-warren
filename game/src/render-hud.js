/* Top HUD bar with >=28px primary numerals, >=18px labels, oil gauge, vector pickaxe icon, and clip guard */
window.SW = window.SW || {};

function drawFittedText(ctx, text, x, y, maxWidth, font, color, align, state) {
  ctx.save();
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';

  let drawStr = String(text);
  let measured = ctx.measureText(drawStr).width;
  if (maxWidth > 0 && measured > maxWidth) {
    const m = font.match(/(\d+(?:\.\d+)?)px/);
    if (m) {
      const orig = parseFloat(m[1]);
      const scaled = Math.max(18, Math.floor(orig * (maxWidth / measured)));
      if (scaled < orig) {
        ctx.font = font.replace(`${m[1]}px`, `${scaled}px`);
        measured = ctx.measureText(drawStr).width;
      }
    }
    if (measured > maxWidth) {
      if (state && state.labelOverflowWarnings && state.labelOverflowWarnings.length < 20) {
        const msg = `clip-guarded: "${drawStr}" (${Math.round(measured)} > ${Math.round(maxWidth)})`;
        if (!state.labelOverflowWarnings.includes(msg)) state.labelOverflowWarnings.push(msg);
      }
      while (drawStr.length > 2 && ctx.measureText(`${drawStr}…`).width > maxWidth) drawStr = drawStr.slice(0, -1);
      drawStr = `${drawStr}…`;
    }
  }
  ctx.fillText(drawStr, x, y);
  ctx.restore();
}

function drawVectorPickaxe(ctx, cx, cy, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = '#c89a5b';
  ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(-6, 7); ctx.lineTo(5, -4); ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.8;
  ctx.beginPath(); ctx.moveTo(-2, -7); ctx.quadraticCurveTo(5, -6, 8, 1); ctx.stroke();
  ctx.restore();
}

function drawHudToolButton(ctx, state, id, x, y, w, h, label, activeColor, disabled, drawPickIcon) {
  const { GAMEPLAY } = window.SW.CONFIG;
  ctx.fillStyle = disabled ? '#101a26' : '#18293c';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = disabled ? '#2c3d50' : (activeColor || '#6e5c3e');
  ctx.lineWidth = 1.8;
  ctx.strokeRect(x, y, w, h);

  if (drawPickIcon) {
    drawVectorPickaxe(ctx, x + 22, y + h * 0.5, disabled ? '#5c6f82' : '#ffbd66');
    drawFittedText(ctx, label, x + 54, y + h * 0.5, w - 34, `800 20px ${GAMEPLAY.fontSans}`, disabled ? '#5c6f82' : '#fff2d2', 'center', state);
  } else {
    drawFittedText(ctx, label, x + w * 0.5, y + h * 0.5, w - 8, `700 18px ${GAMEPLAY.fontSans}`, disabled ? '#5c6f82' : '#f4ecd9', 'center', state);
  }
  state.uiHitboxes.push({ id, x, y, w, h });
}

function renderTopHud(ctx, state) {
  const { GAME_WIDTH, LAYOUT, PALETTE, GAMEPLAY, KEY_COLORS } = window.SW.CONFIG;
  const { maze, player, stats } = state;

  ctx.fillStyle = PALETTE.hudBg;
  ctx.fillRect(0, 0, GAME_WIDTH, LAYOUT.hudHeight);
  ctx.fillStyle = PALETTE.hudBorder;
  ctx.fillRect(0, LAYOUT.hudHeight - 2, GAME_WIDTH, 2);

  ctx.fillStyle = 'rgba(130, 110, 74, 0.34)';
  [242, 460, 646, 886].forEach((dx) => ctx.fillRect(dx, 10, 1.5, LAYOUT.hudHeight - 20));

  // 1. DEPTH
  drawFittedText(ctx, `DEPTH ${state.depth}/7`, 16, 24, 218, `800 28px ${GAMEPLAY.fontSans}`, PALETTE.hudAccent, 'left', state);
  drawFittedText(ctx, maze.name, 16, 56, 218, `600 18px ${GAMEPLAY.fontSans}`, PALETTE.hudMuted, 'left', state);

  // 2. TIME
  drawFittedText(ctx, state.paused ? 'PAUSED' : 'TIME', 254, 18, 194, `700 18px ${GAMEPLAY.fontSans}`, state.paused ? '#ff8b66' : PALETTE.hudMuted, 'left', state);
  drawFittedText(ctx, window.SW.STATS.formatRunClock(stats.runTimeSec), 254, 50, 196, `800 32px ${GAMEPLAY.fontMono}`, '#fff6dc', 'left', state);

  // 3. STEPS & WRONG TURNS
  drawFittedText(ctx, 'STEPS', 472, 18, 74, `700 18px ${GAMEPLAY.fontSans}`, PALETTE.hudMuted, 'left', state);
  drawFittedText(ctx, `WRONG ${stats.depthWrongTurns}`, 636, 18, 96, `700 18px ${GAMEPLAY.fontSans}`, stats.depthWrongTurns > 0 ? '#ff8e72' : '#7490a6', 'right', state);
  drawFittedText(ctx, String(stats.depthSteps), 472, 50, 92, `800 32px ${GAMEPLAY.fontMono}`, PALETTE.hudText, 'left', state);
  drawFittedText(ctx, `PAR ${maze.parSteps}`, 636, 53, 88, `600 18px ${GAMEPLAY.fontSans}`, '#8aa2b5', 'right', state);

  // 4. LANTERN OIL + KEYS / TIDE
  const oilPct = Math.round(player.oil), lowOil = oilPct < 25;
  drawFittedText(ctx, lowOil ? `LOW OIL ${oilPct}%` : `OIL ${oilPct}%`, 658, 20, 132, `700 18px ${GAMEPLAY.fontSans}`, lowOil ? PALETTE.hudDanger : '#ffd068', 'left', state);

  if (state.brine && state.brine.enabled) {
    drawFittedText(ctx, `TIDE ${Math.round(window.SW.BRINE.getBrineRiseProgress(state) * 100)}%`, 874, 20, 96, `700 18px ${GAMEPLAY.fontSans}`, '#6cf0ff', 'right', state);
  } else if (maze.keys.length > 0) {
    for (let k = maze.keys.length - 1, kx = 870; k >= 0; k--, kx -= 26) {
      const meta = KEY_COLORS[k] || KEY_COLORS[0];
      const has = ((player.keyMask >> k) & 1) === 1;
      ctx.fillStyle = has ? meta.fill : 'rgba(255,255,255,0.08)';
      ctx.strokeStyle = meta.fill; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(kx - 10, 11); ctx.lineTo(kx, 20); ctx.lineTo(kx - 10, 29); ctx.lineTo(kx - 20, 20); ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
  }

  const barX = 658, barY = 39, barW = 216, barH = 22;
  ctx.fillStyle = '#070d15'; ctx.fillRect(barX, barY, barW, barH);
  const fw = Math.max(0, Math.round((barW - 4) * (player.oil / GAMEPLAY.maxOil)));
  if (fw > 0) {
    const g = ctx.createLinearGradient(barX, barY, barX + barW, barY);
    g.addColorStop(0, lowOil ? '#c82d2d' : '#c96b18');
    g.addColorStop(1, lowOil ? '#ff7744' : '#ffd45c');
    ctx.fillStyle = g; ctx.fillRect(barX + 2, barY + 2, fw, barH - 4);
  }
  ctx.strokeStyle = lowOil ? '#ff6b52' : '#785e36'; ctx.lineWidth = 1.8; ctx.strokeRect(barX, barY, barW, barH);

  // 5. CLICKABLE TOOL PILLS
  const btnY = 14, btnH = 48;
  if (maze.crackedWalls.length > 0) {
    drawHudToolButton(ctx, state, 'tool_pick', 896, btnY, 78, btnH, String(player.pickaxeCharges), '#ffae52', player.pickaxeCharges <= 0, true);
    drawHudToolButton(ctx, state, 'tool_compass', 980, btnY, 74, btnH, `C:${player.compassCharges}`, '#ffd15c', player.compassCharges <= 0);
    drawHudToolButton(ctx, state, 'tool_chalk', 1060, btnY, 54, btnH, 'X', '#e8e2b8', false);
    drawHudToolButton(ctx, state, 'tool_hint', 1120, btnY, 52, btnH, 'H', '#74e8f7', false);
    drawHudToolButton(ctx, state, 'toggle_pause', 1178, btnY, 44, btnH, 'P', '#9db4c4', false);
    drawHudToolButton(ctx, state, 'toggle_mute', 1226, btnY, 44, btnH, state.muted ? '✕' : '♪', '#9db4c4', false);
  } else {
    drawHudToolButton(ctx, state, 'tool_compass', 898, btnY, 84, btnH, `C · ${player.compassCharges}`, '#ffd15c', player.compassCharges <= 0);
    drawHudToolButton(ctx, state, 'tool_chalk', 988, btnY, 82, btnH, 'X · Chk', '#e8e2b8', false);
    drawHudToolButton(ctx, state, 'tool_hint', 1076, btnY, 82, btnH, 'H · Hnt', '#74e8f7', false);
    drawHudToolButton(ctx, state, 'toggle_pause', 1164, btnY, 50, btnH, 'P', '#9db4c4', false);
    drawHudToolButton(ctx, state, 'toggle_mute', 1220, btnY, 50, btnH, state.muted ? '✕' : '♪', '#9db4c4', false);
  }
}

function renderToastBanner(ctx, state) {
  if (!state.toast || state.toast.timer <= 0 || !state.toast.text || state.mode !== 'playing') return;
  const { LAYOUT, GAMEPLAY } = window.SW.CONFIG;
  ctx.save();
  ctx.globalAlpha = Math.min(1, state.toast.timer * 1.8);
  ctx.font = `700 18px ${GAMEPLAY.fontSans}`;
  const tw = Math.min(LAYOUT.mazeW - 40, ctx.measureText(state.toast.text).width + 32);
  const bx = LAYOUT.mazeX + (LAYOUT.mazeW - tw) * 0.5, by = LAYOUT.mazeY + LAYOUT.mazeH - 52;
  ctx.fillStyle = 'rgba(10, 18, 28, 0.92)'; ctx.strokeStyle = state.toast.color || '#ffd15c'; ctx.lineWidth = 2;
  ctx.fillRect(bx, by, tw, 36); ctx.strokeRect(bx, by, tw, 36);
  drawFittedText(ctx, state.toast.text, bx + tw * 0.5, by + 18, tw - 18, `700 18px ${GAMEPLAY.fontSans}`, '#fff4dc', 'center', state);
  ctx.restore();
}

window.SW.HUD = { drawFittedText, renderTopHud, renderToastBanner };
