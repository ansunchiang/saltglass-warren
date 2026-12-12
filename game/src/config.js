/* Saltglass Warren — core layout, tile enum, palette, and gameplay constants */
window.SW = window.SW || {};

const GAME_WIDTH = 1280, GAME_HEIGHT = 720;
const LAYOUT = { hudHeight: 76, mazeX: 0, mazeY: 76, mazeW: 888, mazeH: 644, mapX: 888, mapY: 76, mapW: 392, mapH: 644 };
const TILE = { WALL: 0, FLOOR: 1, START: 2, EXIT: 3, CRACKED: 4, GATE: 5, BULKHEAD_A: 6, BULKHEAD_B: 7 };
const KEY_COLORS = [
  { id: 0, name: 'Ruby', fill: '#ff5277', glow: '#ff96ad', ink: '#b31d41' },
  { id: 1, name: 'Jade', fill: '#2ce89a', glow: '#98ffd3', ink: '#127a51' },
  { id: 2, name: 'Amethyst', fill: '#b874ff', glow: '#e2c2ff', ink: '#6c2eb8' },
];
const PALETTE = {
  bgVoid: '#080e16', crystalRim: '#74e8f7', crystalBright: '#ccfaff', crackedGlow: '#ff9638',
  runeViolet: '#a76eff', runeCore: '#ebd8ff', chuteCyan: '#6be5ff', leverBrass: '#f2be4e',
  bulkheadA: '#e89b3c', bulkheadB: '#48b8f0', chalkGlow: '#f5f0c4',
  hudBg: '#0b141f', hudBorder: '#52442c', hudText: '#f4ecd9', hudMuted: '#9db4c4', hudAccent: '#ffd15c', hudDanger: '#ff6464',
  parchmentBase: '#e8ddc4', parchmentEdge: '#cbb792', parchmentFloor: '#f6efdc', parchmentInk: '#2b2219',
  parchmentInkSoft: '#6e5c45', parchmentTrail: '#b84225', parchmentYou: '#dc2f2f', parchmentBrine: '#99ccd8',
};
const GAMEPLAY = {
  baseMoveMs: 96, brineSlowFactor: 1.55, maxOil: 100, flaskOilRestore: 34, compassDurationSec: 3.5, compassPenaltySec: 10,
  hintDurationSec: 5.5, hintPenaltySec: 15, hintSteps: 6, compassUsesPerDepth: 2, pickaxeCharges: 3, minZoom: 0.82, maxZoom: 1.32, defaultSeed: 20261212,
  fontSans: '"Avenir Next", "Segoe UI", -apple-system, BlinkMacSystemFont, sans-serif',
  fontMono: '"SF Mono", "Menlo", "Consolas", monospace',
  fontSerif: '"Georgia", "Palatino Linotype", serif',
};
const CARDINAL_DIRS = [{ dx: 0, dy: -1, name: 'N' }, { dx: 1, dy: 0, name: 'E' }, { dx: 0, dy: 1, name: 'S' }, { dx: -1, dy: 0, name: 'W' }];

window.SW.CONFIG = { GAME_WIDTH, GAME_HEIGHT, LAYOUT, TILE, KEY_COLORS, PALETTE, GAMEPLAY, CARDINAL_DIRS };
