/* Cached warm radial lantern glow, fog-of-war shadow pass, Sunstone Shaft sunbeam, and edge exit arrow */
window.SW = window.SW || {};

let cachedLanternGlow = null, cachedExitGlow = null;

function makeGlowSprite(size, stops) {
  const c = document.createElement('canvas'); c.width = size; c.height = size;
  const ctx = c.getContext('2d'), cx = size / 2, g = ctx.createRadialGradient(cx, cx, 6, cx, cx, cx);
  stops.forEach(([o, col]) => g.addColorStop(o, col));
  ctx.fillStyle = g; ctx.fillRect(0, 0, size, size); return c;
}

function getLanternGlowSprite() {
  return cachedLanternGlow || (cachedLanternGlow = makeGlowSprite(512, [[0, 'rgba(255,240,184,0.62)'], [0.26, 'rgba(250,188,78,0.40)'], [0.58, 'rgba(214,128,38,0.18)'], [1, 'rgba(180,90,20,0)']]));
}

function getExitGlowSprite() {
  return cachedExitGlow || (cachedExitGlow = makeGlowSprite(320, [[0, 'rgba(255,252,224,0.96)'], [0.28, 'rgba(255,214,82,0.64)'], [0.62, 'rgba(242,152,30,0.24)'], [1, 'rgba(240,140,20,0)']]));
}

function drawFogAndLanternPass(ctx, state, view) {
  const { maze, fog, player, elapsedTime: t } = state;
  const { width: w, tileSize: ts, tiles } = maze, { TILE, GAMEPLAY } = window.SW.CONFIG;
  const radius = window.SW.FOG.getLanternVisionRadius(player.oil);

  for (let y = view.startY; y <= view.endY; y++) {
    for (let x = view.startX; x <= view.endX; x++) {
      const idx = y * w + x, px = x * ts, py = y * ts;
      if (fog.visible[idx]) {
        const f = Math.max(0, Math.min(0.34, ((Math.hypot(x - player.renderX, y - player.renderY) - 1.4) / Math.max(1, radius)) * 0.34));
        if (f > 0.02 && !(x === maze.exit.x && y === maze.exit.y)) { ctx.fillStyle = `rgba(8,15,24,${f.toFixed(3)})`; ctx.fillRect(px, py, ts + 0.5, ts + 0.5); }
      } else if (fog.explored[idx]) {
        ctx.fillStyle = 'rgba(7,15,26,0.32)'; ctx.fillRect(px, py, ts + 0.5, ts + 0.5);
      } else {
        ctx.fillStyle = 'rgba(7,13,22,0.77)'; ctx.fillRect(px, py, ts + 0.5, ts + 0.5);
        if (tiles[idx] === TILE.WALL) { ctx.strokeStyle = 'rgba(62,118,156,0.36)'; ctx.lineWidth = 1; ctx.strokeRect(px + 1, py + 1, ts - 2, ts - 2); }
      }
    }
  }

  const oilR = Math.max(0, Math.min(1, player.oil / GAMEPLAY.maxOil));
  const glowR = ts * (2.7 + oilR * 3.2) * (1 + Math.sin(t * 7.5) * 0.024 + Math.cos(t * 13.1) * 0.014);
  const ix = (player.renderX + 0.5) * ts, iy = (player.renderY + 0.5) * ts;

  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.58 + oilR * 0.42;
  ctx.drawImage(getLanternGlowSprite(), ix - glowR, iy - glowR, glowR * 2, glowR * 2);

  const ex = (maze.exit.x + 0.5) * ts, ey = (maze.exit.y + 0.5) * ts;
  const seen = fog.explored[maze.exit.y * w + maze.exit.x] === 1;
  const er = ts * (seen ? 2.7 : 1.9) * (1 + Math.sin(t * 3.4) * 0.1);
  ctx.globalAlpha = seen ? 0.96 : 0.68;
  ctx.drawImage(getExitGlowSprite(), ex - er, ey - er, er * 2, er * 2);

  const bw = ts * 0.96, bh = ts * 3.8, beam = ctx.createLinearGradient(ex, ey - bh, ex, ey + ts * 0.35);
  beam.addColorStop(0, 'rgba(255,248,206,0)'); beam.addColorStop(0.45, 'rgba(255,224,114,0.38)'); beam.addColorStop(1, 'rgba(255,248,210,0.78)');
  ctx.fillStyle = beam;
  ctx.beginPath(); ctx.moveTo(ex - bw * 0.32, ey - bh); ctx.lineTo(ex + bw * 0.32, ey - bh); ctx.lineTo(ex + bw * 0.65, ey + ts * 0.3); ctx.lineTo(ex - bw * 0.65, ey + ts * 0.3); ctx.closePath(); ctx.fill();

  const rp = (t * 0.85) % 1;
  ctx.strokeStyle = `rgba(255,236,138,${((1 - rp) * 0.92).toFixed(2)})`; ctx.lineWidth = 2.8;
  ctx.beginPath(); ctx.arc(ex, ey, ts * (0.36 + rp * 1.05), 0, 6.283); ctx.stroke();

  if (state.finishBurstTimer > 0) {
    const p = 1 - Math.max(0, state.finishBurstTimer / 1.6), br = ts * (1.2 + p * 15);
    ctx.globalAlpha = Math.max(0, (1 - p) * 0.95);
    ctx.drawImage(getExitGlowSprite(), ex - br, ey - br, br * 2, br * 2);
  }
  ctx.restore();

  ctx.save(); ctx.font = `800 18px ${GAMEPLAY.fontSans}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const ty = ey - ts * 0.78;
  ctx.fillStyle = 'rgba(10,18,28,0.82)'; ctx.fillRect(ex - 28, ty - 12, 56, 24);
  ctx.strokeStyle = '#ffd659'; ctx.lineWidth = 1.6; ctx.strokeRect(ex - 28, ty - 12, 56, 24);
  ctx.fillStyle = '#fff0a8'; ctx.fillText('EXIT', ex, ty); ctx.restore();
}

function drawExitEdgeArrow(ctx, state, worldToScreen) {
  const { LAYOUT: L, GAMEPLAY } = window.SW.CONFIG, { maze, player, elapsedTime: t } = state;
  const ePos = worldToScreen((maze.exit.x + 0.5) * maze.tileSize, (maze.exit.y + 0.5) * maze.tileSize), pad = 34;
  const isOff = ePos.x < L.mazeX + pad || ePos.x > L.mazeX + L.mazeW - pad || ePos.y < L.mazeY + pad || ePos.y > L.mazeY + L.mazeH - pad;
  const comp = player.compassTimer > 0;

  if (comp) {
    const pPos = worldToScreen((player.renderX + 0.5) * maze.tileSize, (player.renderY + 0.5) * maze.tileSize);
    const a = Math.atan2(ePos.y - pPos.y, ePos.x - pPos.x);
    ctx.save(); ctx.translate(pPos.x + Math.cos(a) * 52, pPos.y + Math.sin(a) * 52); ctx.rotate(a);
    ctx.fillStyle = '#ffe066'; ctx.strokeStyle = '#3b2404'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(-10, -10); ctx.lineTo(-5, 0); ctx.lineTo(-10, 10); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  }
  if (!isOff) return;
  const cx = L.mazeX + L.mazeW * 0.5, cy = L.mazeY + L.mazeH * 0.5, dx = ePos.x - cx, dy = ePos.y - cy, a = Math.atan2(dy, dx);
  const sc = Math.min(Math.abs(dx) > 0.001 ? (L.mazeW * 0.5 - pad) / Math.abs(dx) : 999, Math.abs(dy) > 0.001 ? (L.mazeH * 0.5 - pad) / Math.abs(dy) : 999);
  const bx = cx + dx * sc, by = cy + dy * sc;
  ctx.save(); ctx.translate(bx, by);
  ctx.fillStyle = 'rgba(10,18,28,0.9)'; ctx.strokeStyle = comp ? '#fff2a6' : '#ffd15c'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(0, 0, 22 * (1 + Math.sin(t * 5) * 0.08), 0, 6.283); ctx.fill(); ctx.stroke();
  ctx.save(); ctx.rotate(a); ctx.fillStyle = '#ffd659'; ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-7, -9); ctx.lineTo(-3, 0); ctx.lineTo(-7, 9); ctx.closePath(); ctx.fill(); ctx.restore();
  const lx = bx > cx ? -56 : 56, ly = by > cy ? -28 : 28;
  ctx.font = `700 18px ${GAMEPLAY.fontSans}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(10,18,28,0.85)'; ctx.fillRect(lx - 30, ly - 12, 60, 24);
  ctx.fillStyle = '#ffe588'; ctx.fillText('EXIT', lx, ly); ctx.restore();
}

window.SW.LIGHT = { drawFogAndLanternPass, drawExitEdgeArrow };
