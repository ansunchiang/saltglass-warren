/* Line-of-sight fog-of-war visibility, explored tile memory, and exploration telemetry */
window.SW = window.SW || {};

function createFogOfWar(maze) {
  const total = maze.width * maze.height;
  const { TILE } = window.SW.CONFIG;
  let totalWalkable = 0;
  for (let i = 0; i < total; i++) if (maze.tiles[i] !== TILE.WALL && maze.tiles[i] !== TILE.CRACKED) totalWalkable++;
  return { width: maze.width, height: maze.height, visible: new Uint8Array(total), explored: new Uint8Array(total), totalWalkable: Math.max(1, totalWalkable), exploredWalkable: 0, exitDiscovered: false, exploredPercent: 0 };
}

function isOpaqueForSight(maze, idx, leverState) {
  const { TILE } = window.SW.CONFIG;
  const t = maze.tiles[idx];
  return t === TILE.WALL || t === TILE.CRACKED || (t === TILE.BULKHEAD_A && leverState === 0) || (t === TILE.BULKHEAD_B && leverState === 1);
}

function revealAroundCell(maze, fog, cx, cy, radius, leverState) {
  const { width, height, tiles } = maze;
  const { TILE } = window.SW.CONFIG;
  fog.visible.fill(0);

  const rays = 96, stepAngle = (Math.PI * 2) / rays;
  for (let i = 0; i < rays; i++) {
    const dx = Math.cos(i * stepAngle), dy = Math.sin(i * stepAngle);
    for (let dist = 0; dist <= radius; dist += 0.22) {
      const rx = Math.round(cx + dx * dist), ry = Math.round(cy + dy * dist);
      if (rx < 0 || ry < 0 || rx >= width || ry >= height) break;
      const idx = ry * width + rx;
      fog.visible[idx] = 1; fog.explored[idx] = 1;
      if (isOpaqueForSight(maze, idx, leverState)) break;
    }
  }

  const wallAdds = [];
  const rCeil = Math.ceil(radius) + 1;
  for (let y = Math.max(0, cy - rCeil); y <= Math.min(height - 1, cy + rCeil); y++) {
    for (let x = Math.max(0, cx - rCeil); x <= Math.min(width - 1, cx + rCeil); x++) {
      const idx = y * width + x;
      if (!fog.visible[idx] || isOpaqueForSight(maze, idx, leverState)) continue;
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          const nx = x + ox, ny = y + oy;
          if (nx >= 0 && ny >= 0 && nx < width && ny < height && isOpaqueForSight(maze, ny * width + nx, leverState)) {
            wallAdds.push(ny * width + nx);
          }
        }
      }
    }
  }
  for (let i = 0; i < wallAdds.length; i++) { fog.visible[wallAdds[i]] = 1; fog.explored[wallAdds[i]] = 1; }

  let exploredWalk = 0;
  for (let i = 0; i < tiles.length; i++) if (fog.explored[i] && tiles[i] !== TILE.WALL && tiles[i] !== TILE.CRACKED) exploredWalk++;
  fog.exploredWalkable = exploredWalk;
  fog.exploredPercent = Math.min(100, Math.round((exploredWalk / fog.totalWalkable) * 100));
  if (fog.explored[maze.exit.y * width + maze.exit.x]) fog.exitDiscovered = true;
}

function getLanternVisionRadius(oil) {
  const ratio = Math.max(0, Math.min(1, oil / window.SW.CONFIG.GAMEPLAY.maxOil));
  return ratio <= 0.001 ? 2.35 : 2.7 + ratio * 3.1;
}

window.SW.FOG = { createFogOfWar, isOpaqueForSight, revealAroundCell, getLanternVisionRadius };
