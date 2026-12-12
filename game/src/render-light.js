/* Cached warm radial lantern glow, fog-of-war shadow pass, Sunstone Shaft sunbeam, and edge exit arrow */
window.SW = window.SW || {};

let cachedLanternGlow = null, cachedExitGlow = null;

function makeGlowSprite(sz, stops) {
  const c = document.createElement('canvas'); c.width = sz; c.height = sz;
  const ctx = c.getContext('2d'), h = sz / 2, g = ctx.createRadialGradient(h, h, 6, h, h, h);
  stops.forEach(([o, col]) => g.addColorStop(o, col));
  ctx.fillStyle = g; ctx.fillRect(0, 0, sz, sz); return c;
}
function getLanternGlowSprite() {
  return cachedLanternGlow || (cachedLanternGlow = makeGlowSprite(512, [[0, 'rgba(255,244,196,0.72)'], [0.24, 'rgba(252,192,82,0.46)'], [0.56, 'rgba(218,128,36,0.20)'], [1, 'rgba(180,86,18,0)']]));
}
function getExitGlowSprite() {
  return cachedExitGlow || (cachedExitGlow = makeGlowSprite(320, [[0, 'rgba(255,253,228,0.98)'], [0.26, 'rgba(255,216,88,0.68)'], [0.58, 'rgba(244,154,32,0.26)'], [1, 'rgba(240,140,20,0)']]));
}

function drawFogAndLanternPass(ctx, state, view) {
  const { maze, fog, player, elapsedTime: t } = state;
  const { width: w, tileSize: ts, tiles } = maze, { TILE, KEY_COLORS, GAMEPLAY } = window.SW.CONFIG;
  const rad = window.SW.FOG.getLanternVisionRadius(player.oil);

  for (let y = view.startY; y <= view.endY; y++) {
    for (let x = view.startX; x <= view.endX; x++) {
      const idx = y * w + x, px = x * ts, py = y * ts;
      if (fog.visible[idx]) {
        const f = Math.max(0, Math.min(0.32, ((Math.hypot(x - player.renderX, y - player.renderY) - 1.5) / Math.max(1, rad)) * 0.32));
        if (f > 0.02 && !(x === maze.exit.x && y === maze.exit.y)) { ctx.fillStyle = `rgba(7,15,26,${f.toFixed(3)})`; ctx.fillRect(px, py, ts + 0.5, ts + 0.5); }
      } else if (fog.explored[idx]) {
        ctx.fillStyle = 'rgba(7,16,30,0.40)'; ctx.fillRect(px, py, ts + 0.5, ts + 0.5);
      } else {
        ctx.fillStyle = 'rgba(4,10,19,0.81)'; ctx.fillRect(px, py, ts + 0.5, ts + 0.5);
        if (tiles[idx] === TILE.WALL) { ctx.strokeStyle = 'rgba(74,148,192,0.38)'; ctx.lineWidth = 1; ctx.strokeRect(px + 1, py + 1, ts - 2, ts - 2); }
      }
    }
  }

  const oilR = Math.max(0, Math.min(1, player.oil / GAMEPLAY.maxOil));
  const glowR = ts * (2.8 + oilR * 3.3) * (1 + Math.sin(t * 7.5) * 0.024 + Math.cos(t * 13.1) * 0.014);
  const lx = (player.renderX + 0.5 + (player.facingX || 0) * 0.24) * ts, ly = (player.renderY + 0.5 + (player.facingY || 0) * 0.24) * ts;

  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.64 + oilR * 0.36;
  ctx.drawImage(getLanternGlowSprite(), lx - glowR, ly - glowR, glowR * 2, glowR * 2);

  // Subtle animated salt-crystal diamond glints sparkling on walls lit by Ila's lantern
  for (let y = Math.max(0, Math.floor(player.renderY) - 4); y <= Math.min(maze.height - 1, Math.floor(player.renderY) + 4); y++) {
    for (let x = Math.max(0, Math.floor(player.renderX) - 4); x <= Math.min(w - 1, Math.floor(player.renderX) + 4); x++) {
      const idx = y * w + x;
      if (tiles[idx] !== TILE.WALL || !fog.visible[idx] || ((x * 7 + y * 13) % 5 !== 0)) continue;
      const tw = Math.max(0, Math.sin(t * 3.6 + x * 1.9 + y * 2.7));
      if (tw < 0.35) continue;
      const sx = (x + 0.5) * ts, sy = (y + 0.72) * ts, r = 4.6 * tw;
      ctx.globalAlpha = tw * 0.85; ctx.strokeStyle = '#d6ffff'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(sx - r, sy); ctx.lineTo(sx + r, sy); ctx.moveTo(sx, sy - r); ctx.lineTo(sx, sy + r); ctx.stroke();
    }
  }

  maze.keys.forEach((k) => {
    if (k.collected || !fog.explored[k.idx]) return;
    const m = KEY_COLORS[k.color] || KEY_COLORS[0], kx = (k.x + 0.5) * ts, ky = (k.y + 0.5) * ts, kr = ts * 1.15;
    const kg = ctx.createRadialGradient(kx, ky, 2, kx, ky, kr);
    kg.addColorStop(0, m.glow); kg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.36; ctx.fillStyle = kg; ctx.fillRect(kx - kr, ky - kr, kr * 2, kr * 2);
  });
  maze.flasks.forEach((fl) => {
    if (fl.collected || !fog.explored[fl.idx]) return;
    const fx = (fl.x + 0.5) * ts, fy = (fl.y + 0.5) * ts, fr = ts * 1.05;
    ctx.globalAlpha = 0.34; ctx.drawImage(getLanternGlowSprite(), fx - fr, fy - fr, fr * 2, fr * 2);
  });

  const ex = (maze.exit.x + 0.5) * ts, ey = (maze.exit.y + 0.5) * ts;
  const seen = fog.explored[maze.exit.y * w + maze.exit.x] === 1;
  const er = ts * (seen ? 2.9 : 2.0) * (1 + Math.sin(t * 3.2) * 0.09);
  ctx.globalAlpha = seen ? 0.98 : 0.72;
  ctx.drawImage(getExitGlowSprite(), ex - er, ey - er, er * 2, er * 2);

  const bw = ts * 1.04, bh = ts * 4.2;
  const beam = (sTop, sBot, yTop, yBot, c1, c2) => {
    const gr = ctx.createLinearGradient(ex, yTop, ex, yBot);
    gr.addColorStop(0, 'rgba(255,248,206,0)'); gr.addColorStop(0.46, c1); gr.addColorStop(1, c2);
    ctx.fillStyle = gr; ctx.beginPath();
    ctx.moveTo(ex - bw * sTop, yTop); ctx.lineTo(ex + bw * sTop, yTop); ctx.lineTo(ex + bw * sBot, yBot); ctx.lineTo(ex - bw * sBot, yBot);
    ctx.closePath(); ctx.fill();
  };
  beam(0.28, 0.72, ey - bh, ey + ts * 0.36, 'rgba(255,216,96,0.34)', 'rgba(255,246,196,0.74)');
  beam(0.12, 0.34, ey - bh * 0.85, ey + ts * 0.22, 'rgba(255,246,184,0.44)', 'rgba(255,254,232,0.88)');

  ctx.fillStyle = 'rgba(255,252,224,0.85)';
  for (let m = 0; m < 6; m++) {
    const pr = (t * 0.34 + m * 0.17) % 1;
    ctx.globalAlpha = Math.sin(pr * Math.PI) * 0.85;
    ctx.beginPath(); ctx.arc(ex + Math.sin(t * 2.1 + m * 1.9) * ts * 0.26, ey + ts * 0.1 - pr * bh * 0.72, 1.8 + (m % 2), 0, 6.283); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let r = 0; r < 2; r++) {
    const rp = (t * 0.78 + r * 0.5) % 1;
    ctx.strokeStyle = `rgba(255,238,146,${((1 - rp) * 0.9).toFixed(2)})`; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(ex, ey, ts * (0.34 + rp * 1.08), 0, 6.283); ctx.stroke();
  }
  if (state.finishBurstTimer > 0) {
    const p = 1 - Math.max(0, state.finishBurstTimer / 1.6), br = ts * (1.2 + p * 15);
    ctx.globalAlpha = Math.max(0, (1 - p) * 0.96); ctx.drawImage(getExitGlowSprite(), ex - br, ey - br, br * 2, br * 2);
  }
  ctx.restore();

  ctx.save(); ctx.font = `800 18px ${GAMEPLAY.fontSans}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const ty = ey - ts * 0.82;
  ctx.fillStyle = 'rgba(18,22,28,0.92)'; ctx.fillRect(ex - 32, ty - 13, 64, 26);
  ctx.strokeStyle = '#ffdd6e'; ctx.lineWidth = 1.8; ctx.strokeRect(ex - 32, ty - 13, 64, 26);
  ctx.fillStyle = '#fff5be'; ctx.fillText('EXIT', ex, ty + 0.5); ctx.restore();
}

function drawExitEdgeArrow(ctx, state, worldToScreen) {
  const { LAYOUT: L, GAMEPLAY } = window.SW.CONFIG, { maze, player, elapsedTime: t } = state;
  const ePos = worldToScreen((maze.exit.x + 0.5) * maze.tileSize, (maze.exit.y + 0.5) * maze.tileSize), pad = 34;
  const isOff = ePos.x < L.mazeX + pad || ePos.x > L.mazeX + L.mazeW - pad || ePos.y < L.mazeY + pad || ePos.y > L.mazeY + L.mazeH - pad;
  const comp = player.compassTimer > 0;

  if (comp) {
    const pPos = worldToScreen((player.renderX + 0.5) * maze.tileSize, (player.renderY + 0.5) * maze.tileSize), a = Math.atan2(ePos.y - pPos.y, ePos.x - pPos.x);
    ctx.save(); ctx.translate(pPos.x + Math.cos(a) * 54, pPos.y + Math.sin(a) * 54); ctx.rotate(a);
    ctx.fillStyle = '#ffe066'; ctx.strokeStyle = '#3b2404'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(-10, -11); ctx.lineTo(-5, 0); ctx.lineTo(-10, 11); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  }
  if (!isOff) return;
  const cx = L.mazeX + L.mazeW * 0.5, cy = L.mazeY + L.mazeH * 0.5, dx = ePos.x - cx, dy = ePos.y - cy, a = Math.atan2(dy, dx);
  const sc = Math.min(Math.abs(dx) > 0.001 ? (L.mazeW * 0.5 - pad) / Math.abs(dx) : 999, Math.abs(dy) > 0.001 ? (L.mazeH * 0.5 - pad) / Math.abs(dy) : 999);
  const bx = cx + dx * sc, by = cy + dy * sc;
  ctx.save(); ctx.translate(bx, by);
  ctx.fillStyle = 'rgba(10,18,28,0.92)'; ctx.strokeStyle = comp ? '#fff4b0' : '#ffd15c'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(0, 0, 22 * (1 + Math.sin(t * 5) * 0.08), 0, 6.283); ctx.fill(); ctx.stroke();
  ctx.save(); ctx.rotate(a); ctx.fillStyle = '#ffd659'; ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-7, -9); ctx.lineTo(-3, 0); ctx.lineTo(-7, 9); ctx.closePath(); ctx.fill(); ctx.restore();
  const lx = bx > cx ? -58 : 58, ly = by > cy ? -28 : 28;
  ctx.font = `800 18px ${GAMEPLAY.fontSans}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(10,18,28,0.90)'; ctx.fillRect(lx - 32, ly - 13, 64, 26);
  ctx.strokeStyle = '#ffd659'; ctx.lineWidth = 1.6; ctx.strokeRect(lx - 32, ly - 13, 64, 26);
  ctx.fillStyle = '#fff0a8'; ctx.fillText('EXIT', lx, ly); ctx.restore();
}

window.SW.LIGHT = { drawFogAndLanternPass, drawExitEdgeArrow };
