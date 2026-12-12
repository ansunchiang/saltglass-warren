/* Deterministic seeded PRNG utilities (Mulberry32 + FNV-1a string hash) */
window.SW = window.SW || {};

function hashSeedValue(input) {
  const s = String(input); let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}

function createSeededRandom(seed) {
  let st = (typeof seed === 'number' ? seed >>> 0 : hashSeedValue(seed)) || 0x9e3779b9;
  const next = () => {
    st = (st + 0x6d2b79f5) >>> 0;
    let t = Math.imul(st ^ (st >>> 15), 1 | st);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (min, max) => min + Math.floor(next() * (max - min + 1));
  const range = (min, max) => min + next() * (max - min);
  const chance = (p) => next() < p;
  const pick = (a) => a[Math.floor(next() * a.length)];
  const shuffle = (a) => { const r = a.slice(); for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)), tmp = r[i]; r[i] = r[j]; r[j] = tmp; } return r; };
  return { next, int, range, chance, pick, shuffle };
}

function deriveSubSeed(baseSeed, depthNumber, salt) { return hashSeedValue(`${baseSeed}:d${depthNumber}:${salt || 'main'}`); }

window.SW.RNG = { hashSeedValue, createSeededRandom, deriveSubSeed };
