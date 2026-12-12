/* Line-of-sight fog-of-war visibility, explored tile memory, and exploration telemetry */
window.SW = window.SW || {};

function createFogOfWar(m) {
  const n = m.width * m.height, { TILE } = window.SW.CONFIG;
  let tw = 0; for (let i = 0; i < n; i++) if (m.tiles[i] !== TILE.WALL && m.tiles[i] !== TILE.CRACKED) tw++;
  return { width: m.width, height: m.height, visible: new Uint8Array(n), explored: new Uint8Array(n), totalWalkable: Math.max(1, tw), exploredWalkable: 0, exitDiscovered: false, exploredPercent: 0 };
}

function isOpaqueForSight(m, idx, lv) {
  const { TILE } = window.SW.CONFIG, t = m.tiles[idx];
  return t === TILE.WALL || t === TILE.CRACKED || (t === TILE.BULKHEAD_A && lv === 0) || (t === TILE.BULKHEAD_B && lv === 1);
}

function revealAroundCell(m, fog, cx, cy, rad, lv) {
  const { width: w, height: h, tiles } = m, { TILE } = window.SW.CONFIG;
  fog.visible.fill(0);
  const stepA = 6.283185 / 96;
  for (let i = 0; i < 96; i++) {
    const dx = Math.cos(i * stepA), dy = Math.sin(i * stepA);
    for (let d = 0; d <= rad; d += 0.22) {
      const rx = Math.round(cx + dx * d), ry = Math.round(cy + dy * d);
      if (rx < 0 || ry < 0 || rx >= w || ry >= h) break;
      const idx = ry * w + rx; fog.visible[idx] = 1; fog.explored[idx] = 1;
      if (isOpaqueForSight(m, idx, lv)) break;
    }
  }
  const add = [], rc = Math.ceil(rad) + 1;
  for (let y = Math.max(0, cy - rc); y <= Math.min(h - 1, cy + rc); y++) for (let x = Math.max(0, cx - rc); x <= Math.min(w - 1, cx + rc); x++) {
    const idx = y * w + x; if (!fog.visible[idx] || isOpaqueForSight(m, idx, lv)) continue;
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      const nx = x + ox, ny = y + oy;
      if (nx >= 0 && ny >= 0 && nx < w && ny < h && isOpaqueForSight(m, ny * w + nx, lv)) add.push(ny * w + nx);
    }
  }
  for (let i = 0; i < add.length; i++) { fog.visible[add[i]] = 1; fog.explored[add[i]] = 1; }
  let ew = 0; for (let i = 0; i < tiles.length; i++) if (fog.explored[i] && tiles[i] !== TILE.WALL && tiles[i] !== TILE.CRACKED) ew++;
  fog.exploredWalkable = ew; fog.exploredPercent = Math.min(100, Math.round((ew / fog.totalWalkable) * 100));
  if (fog.explored[m.exit.y * w + m.exit.x]) fog.exitDiscovered = true;
}

function getLanternVisionRadius(oil) {
  const r = Math.max(0, Math.min(1, oil / window.SW.CONFIG.GAMEPLAY.maxOil));
  return r <= 0.001 ? 2.35 : 2.7 + r * 3.1;
}

window.SW.FOG = { createFogOfWar, isOpaqueForSight, revealAroundCell, getLanternVisionRadius };
