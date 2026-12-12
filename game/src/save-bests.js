/* Safe localStorage persistence for per-Depth and full-run personal bests */
window.SW = window.SW || {};

const STORAGE_KEY = 'saltglass_warren_bests_v1';

function createEmptyBests() {
  return {
    depths: {},
    bestRunTime: null,
    bestRunSteps: null,
    bestTotalStars: 0,
    runsCompleted: 0,
  };
}

function loadSavedBests() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyBests();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return createEmptyBests();
    return Object.assign(createEmptyBests(), parsed);
  } catch (err) {
    return createEmptyBests();
  }
}

function saveBestsToStorage(bests) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(bests));
    return true;
  } catch (err) {
    return false;
  }
}

function recordDepthBest(depthNumber, timeSec, steps, stars) {
  const bests = loadSavedBests();
  const key = String(depthNumber);
  const prev = bests.depths[key];
  let isNewBest = false;

  if (!prev) {
    bests.depths[key] = { bestTime: timeSec, bestSteps: steps, bestStars: stars };
    isNewBest = true;
  } else {
    if (timeSec < prev.bestTime - 0.01) {
      prev.bestTime = timeSec;
      isNewBest = true;
    }
    if (steps < prev.bestSteps) {
      prev.bestSteps = steps;
    }
    if (stars > prev.bestStars) {
      prev.bestStars = stars;
      isNewBest = true;
    }
  }
  saveBestsToStorage(bests);
  return { bests, isNewBest };
}

function recordFullRunBest(runTimeSec, totalSteps, totalStars) {
  const bests = loadSavedBests();
  let isNewRunBest = false;
  bests.runsCompleted = (bests.runsCompleted || 0) + 1;
  if (bests.bestRunTime === null || runTimeSec < bests.bestRunTime - 0.01) {
    bests.bestRunTime = runTimeSec;
    isNewRunBest = true;
  }
  if (bests.bestRunSteps === null || totalSteps < bests.bestRunSteps) {
    bests.bestRunSteps = totalSteps;
  }
  if (totalStars > (bests.bestTotalStars || 0)) {
    bests.bestTotalStars = totalStars;
    isNewRunBest = true;
  }
  saveBestsToStorage(bests);
  return { bests, isNewRunBest };
}

window.SW.SAVES = {
  loadSavedBests,
  saveBestsToStorage,
  recordDepthBest,
  recordFullRunBest,
};
