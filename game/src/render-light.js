/* Cached warm radial lantern glow, fog-of-war shadow pass, Sunstone Shaft sunbeam, and edge exit arrow */
window.SW = window.SW || {};

let cachedLanternGlow = null;
let cachedExitGlow = null;

function makeGlowSprite(size, stops) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  const cx = size / 2;
  const grad = ctx.createRadialGradient(cx, cx, 6, cx, cx, cx);
  for (let i = 0; i < stops.length; i++) grad.addColorStop(stops[i][0], stops[i][1]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function getLanternGlowSprite() {
  if (!cachedLanternGlow) {
    cachedLanternGlow = makeGlowSprite(512, [
      [0, 'rgba(255, 240, 184, 0.62)'],
      [0.26, 'rgba(250, 188, 78, 0.40)'],
      [0.58, 'rgba(214, 128, 38, 0.18)'],
      [1, 'rgba(180, 90, 20, 0)'],
    ]);
  }
  return cachedLanternGlow;
}

function getExitGlowSprite() {
  if (!cachedExitGlow) {
    cachedExitGlow = makeGlowSprite(320, [
      [0, 'rgba(255, 252, 224, 0.96)'],
      [0.28, 'rgba(255, 214, 82, 0.64)'],
      [0.62, 'rgba(242, 152, 30, 0.24)'],
      [1, 'rgba(240, 140, 20, 0)'],
    ]);
  }
  return cachedExitGlow;
}

function drawFogAndLanternPass(ctx, state, viewTransform) {
  const { maze, fog, player, elapsedTime } = state;
  const { width, tileSize: ts, tiles } = maze;
  const { TILE, GAMEPLAY } = window.SW.CONFIG;
  const { startX, endX, startY, endY } = viewTransform;
  const radius = window.SW.FOG.getLanternVisionRadius(player.oil);

  for (let y = startY; y <= endY; y++) {
    for (let x = startX; x <= endX; x++) {
      const idx = y * width + x;
      const px = x * ts, py = y * ts;
      const isExit = x === maze.exit.x && y === maze.exit.y;
      if (fog.visible[idx]) {
        const dist = Math.hypot(x - player.renderX, y - player.renderY);
        const falloff = Math.max(0, Math.min(0.34, ((dist - 1.4) / Math.max(1, radius)) * 0.34));
        if (falloff > 0.02 && !isExit) {
          ctx.fillStyle = `rgba(8, 15, 24, ${falloff.toFixed(3)})`;
          ctx.fillRect(px, py, ts + 0.5, ts + 0.5);
        }
      } else if (fog.explored[idx]) {
        // Explored-but-unlit corridors remain clearly legible in soft twilight slate
        ctx.fillStyle = 'rgba(7, 15, 26, 0.38)';
        ctx.fillRect(px, py, ts + 0.5, ts + 0.5);
      } else {
        // Unexplored labyrinth keeps faint teal structural outlines so the maze silhouette reads
        ctx.fillStyle = 'rgba(7, 13, 22, 0.80)';
        ctx.fillRect(px, py, ts + 0.5, ts + 0.5);
        if (tiles[idx] === TILE.WALL) {
          ctx.strokeStyle = 'rgba(54, 102, 138, 0.34)';
          ctx.lineWidth = 1;
          ctx.strokeRect(px + 1, py + 1, ts - 2, ts - 2);
        }
      }
    }
  }

  const oilRatio = Math.max(0, Math.min(1, player.oil / GAMEPLAY.maxOil));
  const flicker = 1 + Math.sin(elapsedTime * 7.5) * 0.024 + Math.cos(elapsedTime * 13.1) * 0.014;
  const glowR = ts * (2.7 + oilRatio * 3.2) * flicker;
  const ix = (player.renderX + 0.5) * ts, iy = (player.renderY + 0.5) * ts;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.58 + oilRatio * 0.42;
  ctx.drawImage(getLanternGlowSprite(), ix - glowR, iy - glowR, glowR * 2, glowR * 2);

  // Sunstone Shaft luminous beacon (always visible as a faint skylight shaft, blazing when discovered)
  const ex = (maze.exit.x + 0.5) * ts, ey = (maze.exit.y + 0.5) * ts;
  const exitSeen = fog.explored[maze.exit.y * width + maze.exit.x] === 1;
  const pulse = 1 + Math.sin(elapsedTime * 3.4) * 0.1;
  const exitR = ts * (exitSeen ? 2.7 : 1.9) * pulse;
  ctx.globalAlpha = exitSeen ? 0.96 : 0.68;
  ctx.drawImage(getExitGlowSprite(), ex - exitR, ey - exitR, exitR * 2, exitR * 2);

  const beamW = ts * 0.96, beamH = ts * 3.8;
  const beam = ctx.createLinearGradient(ex, ey - beamH, ex, ey + ts * 0.35);
  beam.addColorStop(0, 'rgba(255, 248, 206, 0)');
  beam.addColorStop(0.45, 'rgba(255, 224, 114, 0.38)');
  beam.addColorStop(1, 'rgba(255, 248, 210, 0.78)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(ex - beamW * 0.32, ey - beamH);
  ctx.lineTo(ex + beamW * 0.32, ey - beamH);
  ctx.lineTo(ex + beamW * 0.65, ey + ts * 0.3);
  ctx.lineTo(ex - beamW * 0.65, ey + ts * 0.3);
  ctx.closePath();
  ctx.fill();

  const ringP = (elapsedTime * 0.85) % 1;
  ctx.strokeStyle = `rgba(255, 236, 138, ${((1 - ringP) * 0.92).toFixed(2)})`;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(ex, ey, ts * (0.36 + ringP * 1.05), 0, Math.PI * 2);
  ctx.stroke();

  if (state.finishBurstTimer > 0) {
    const p = 1 - Math.max(0, state.finishBurstTimer / 1.6);
    const br = ts * (1.2 + p * 15);
    ctx.globalAlpha = Math.max(0, (1 - p) * 0.95);
    ctx.drawImage(getExitGlowSprite(), ex - br, ey - br, br * 2, br * 2);
  }
  ctx.restore();

  // Crisp glowing EXIT tag perched above the Sunstone Shaft
  ctx.save();
  ctx.font = `800 18px ${GAMEPLAY.fontSans}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const tagY = ey - ts * 0.78;
  ctx.fillStyle = 'rgba(10, 18, 28, 0.82)';
  ctx.fillRect(ex - 28, tagY - 12, 56, 24);
  ctx.strokeStyle = '#ffd659';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(ex - 28, tagY - 12, 56, 24);
  ctx.fillStyle = '#fff0a8';
  ctx.fillText('EXIT', ex, tagY);
  ctx.restore();
}

function drawExitEdgeArrow(ctx, state, worldToScreen) {
  const { LAYOUT, GAMEPLAY } = window.SW.CONFIG;
  const { maze, player, elapsedTime } = state;
  const ePos = worldToScreen((maze.exit.x + 0.5) * maze.tileSize, (maze.exit.y + 0.5) * maze.tileSize);
  const pad = 34;
  const isOff = ePos.x < LAYOUT.mazeX + pad || ePos.x > LAYOUT.mazeX + LAYOUT.mazeW - pad ||
                ePos.y < LAYOUT.mazeY + pad || ePos.y > LAYOUT.mazeY + LAYOUT.mazeH - pad;
  const compassActive = player.compassTimer > 0;

  if (compassActive) {
    const pPos = worldToScreen((player.renderX + 0.5) * maze.tileSize, (player.renderY + 0.5) * maze.tileSize);
    const ang = Math.atan2(ePos.y - pPos.y, ePos.x - pPos.x);
    ctx.save();
    ctx.translate(pPos.x + Math.cos(ang) * 52, pPos.y + Math.sin(ang) * 52);
    ctx.rotate(ang);
    ctx.fillStyle = '#ffe066';
    ctx.strokeStyle = '#3b2404';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(18, 0); ctx.lineTo(-10, -10); ctx.lineTo(-5, 0); ctx.lineTo(-10, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  if (!isOff) return;
  const cx = LAYOUT.mazeX + LAYOUT.mazeW * 0.5, cy = LAYOUT.mazeY + LAYOUT.mazeH * 0.5;
  const dx = ePos.x - cx, dy = ePos.y - cy;
  const ang = Math.atan2(dy, dx);
  const sc = Math.min(Math.abs(dx) > 0.001 ? (LAYOUT.mazeW * 0.5 - pad) / Math.abs(dx) : 999,
                      Math.abs(dy) > 0.001 ? (LAYOUT.mazeH * 0.5 - pad) / Math.abs(dy) : 999);
  const bx = cx + dx * sc, by = cy + dy * sc;
  const pulse = 1 + Math.sin(elapsedTime * 5) * 0.08;

  ctx.save();
  ctx.translate(bx, by);
  ctx.fillStyle = 'rgba(10, 18, 28, 0.9)';
  ctx.strokeStyle = compassActive ? '#fff2a6' : '#ffd15c';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(0, 0, 22 * pulse, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  ctx.save();
  ctx.rotate(ang);
  ctx.fillStyle = '#ffd659';
  ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-7, -9); ctx.lineTo(-3, 0); ctx.lineTo(-7, 9); ctx.closePath(); ctx.fill();
  ctx.restore();

  const lx = bx > cx ? -56 : 56, ly = by > cy ? -28 : 28;
  ctx.font = `700 18px ${GAMEPLAY.fontSans}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(10, 18, 28, 0.85)';
  ctx.fillRect(lx - 30, ly - 12, 60, 24);
  ctx.fillStyle = '#ffe588';
  ctx.fillText('EXIT', lx, ly);
  ctx.restore();
}

window.SW.LIGHT = { drawFogAndLanternPass, drawExitEdgeArrow };
