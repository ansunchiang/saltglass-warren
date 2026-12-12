/* Definitions for all 7 Depths of Saltglass Warren */
window.SW = window.SW || {};

const DEPTH_DEFINITIONS = [
  { depth: 1, name: 'Daylight Stair', subtitle: 'Learn the lantern, ink the map, climb to the shaft', width: 15, height: 9, tileSize: 54, braidChance: 0.14, keyCount: 0, crackedCount: 0, pickaxeCharges: 0, brine: null, runePairs: 0, chuteCount: 0, leverEnabled: false, flaskCount: 2, oilPerStep: 1.05, parSpeed: 2.6, minSteps: 16 },
  { depth: 2, name: 'Keyed Doors', subtitle: 'Seek Ruby and Jade Salt-Keys tucked off the main vein', width: 19, height: 11, tileSize: 48, braidChance: 0.18, keyCount: 2, crackedCount: 0, pickaxeCharges: 0, brine: null, runePairs: 0, chuteCount: 0, leverEnabled: false, flaskCount: 3, oilPerStep: 0.98, parSpeed: 2.5, minSteps: 28 },
  { depth: 3, name: 'Cracked Seams', subtitle: 'Shatter fractured halite seams with your Pickaxe', width: 21, height: 13, tileSize: 46, braidChance: 0.14, keyCount: 1, crackedCount: 6, pickaxeCharges: 3, brine: null, runePairs: 0, chuteCount: 0, leverEnabled: false, flaskCount: 3, oilPerStep: 0.92, parSpeed: 2.5, minSteps: 34 },
  { depth: 4, name: 'Rising Brine', subtitle: 'Outrun the luminous tide; flooded cells drain oil fast', width: 23, height: 13, tileSize: 46, braidChance: 0.2, keyCount: 1, crackedCount: 3, pickaxeCharges: 3, brine: { startOffsetFromBottom: 1.35, rateRowsPerSec: 0.105, minRow: 3.2 }, runePairs: 0, chuteCount: 0, leverEnabled: false, flaskCount: 4, oilPerStep: 0.95, parSpeed: 2.4, minSteps: 36 },
  { depth: 5, name: 'Echo Chutes', subtitle: 'Cross paired Resonance Runes and One-Way Chutes', width: 25, height: 15, tileSize: 44, braidChance: 0.22, keyCount: 1, crackedCount: 3, pickaxeCharges: 3, brine: null, runePairs: 2, chuteCount: 3, leverEnabled: false, flaskCount: 4, oilPerStep: 0.85, parSpeed: 2.4, minSteps: 30 },
  { depth: 6, name: 'Shifting Bulkheads', subtitle: 'Pull brass Salt-Levers to slide basalt walls open', width: 27, height: 15, tileSize: 44, braidChance: 0.24, keyCount: 1, crackedCount: 3, pickaxeCharges: 3, brine: null, runePairs: 1, chuteCount: 2, leverEnabled: true, flaskCount: 4, oilPerStep: 0.8, parSpeed: 2.35, minSteps: 40 },
  { depth: 7, name: 'The Grand Warren', subtitle: 'All hazards combined — climb to daylight', width: 35, height: 21, tileSize: 42, braidChance: 0.28, keyCount: 3, crackedCount: 7, pickaxeCharges: 3, brine: { startOffsetFromBottom: 1.5, rateRowsPerSec: 0.08, minRow: 4.5 }, runePairs: 2, chuteCount: 4, leverEnabled: true, flaskCount: 6, oilPerStep: 0.65, parSpeed: 2.35, minSteps: 56 },
];

function getDepthDefinition(depthNumber) {
  return DEPTH_DEFINITIONS[Math.max(1, Math.min(DEPTH_DEFINITIONS.length, depthNumber | 0)) - 1];
}

function getTotalDepthCount() {
  return DEPTH_DEFINITIONS.length;
}

window.SW.DEPTHS = { DEPTH_DEFINITIONS, getDepthDefinition, getTotalDepthCount };
