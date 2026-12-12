/* Deterministic seeded PRNG utilities (Mulberry32 + FNV-1a string hash) */
window.SW = window.SW || {};

function hashSeedValue(input) {
  const str = String(input);
  let hash = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash >>> 0;
}

function createSeededRandom(seed) {
  let state = (typeof seed === 'number' ? seed >>> 0 : hashSeedValue(seed)) || 0x9e3779b9;

  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function int(min, max) {
    return min + Math.floor(next() * (max - min + 1));
  }

  function range(min, max) {
    return min + next() * (max - min);
  }

  function chance(prob) {
    return next() < prob;
  }

  function pick(list) {
    return list[Math.floor(next() * list.length)];
  }

  function shuffle(list) {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  return { next, int, range, chance, pick, shuffle };
}

function deriveSubSeed(baseSeed, depthNumber, salt) {
  return hashSeedValue(`${baseSeed}:d${depthNumber}:${salt || 'main'}`);
}

window.SW.RNG = {
  hashSeedValue,
  createSeededRandom,
  deriveSubSeed,
};
