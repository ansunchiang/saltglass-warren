/* Runtime WebAudio cavern synthesizer: ambient drone, drips, open vs dead-end footsteps, tools, and finish fanfare */
window.SW = window.SW || {};

let audioCtx = null, masterGain = null, isMuted = false, dripCountdown = 3.2;

function ensureAudioStarted() {
  if (isMuted) return null;
  if (!audioCtx) {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    try {
      audioCtx = new Ctor();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = 0.28;
      masterGain.connect(audioCtx.destination);
      startCaveDrone();
    } catch (e) { return null; }
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  return audioCtx;
}

function startCaveDrone() {
  try {
    const dg = audioCtx.createGain(); dg.gain.value = 0.045; dg.connect(masterGain);
    const o1 = audioCtx.createOscillator(); o1.type = 'sine'; o1.frequency.value = 65.4; o1.connect(dg); o1.start();
    const o2 = audioCtx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = 98.0;
    const fl = audioCtx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 210;
    o2.connect(fl); fl.connect(dg); o2.start();
  } catch (e) {}
}

function setMutedState(muted) {
  isMuted = Boolean(muted);
  if (masterGain && audioCtx) masterGain.gain.setTargetAtTime(isMuted ? 0.0001 : 0.28, audioCtx.currentTime, 0.03);
}

function playTone(freq, dur, type, gainPeak, delay, endFreq) {
  const ctx = ensureAudioStarted();
  if (!ctx || !masterGain || isMuted) return;
  const now = ctx.currentTime + (delay || 0);
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(gainPeak || 0.14, now + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(g); g.connect(masterGain); osc.start(now); osc.stop(now + dur + 0.02);
}

function playNoiseBurst(dur, cutoff, gainPeak, delay) {
  const ctx = ensureAudioStarted();
  if (!ctx || !masterGain || isMuted) return;
  const now = ctx.currentTime + (delay || 0);
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate), data = buf.getChannelData(0);
  let seed = (Math.floor(now * 1000) & 0xffff) | 1;
  for (let i = 0; i < len; i++) { seed = (seed * 16807) % 2147483647; data[i] = (seed / 1073741824) - 1; }
  const src = ctx.createBufferSource(); src.buffer = buf;
  const fl = ctx.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = cutoff || 600; fl.Q.value = 1.6;
  const g = ctx.createGain(); g.gain.setValueAtTime(gainPeak || 0.12, now); g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  src.connect(fl); fl.connect(g); g.connect(masterGain); src.start(now);
}

function playFootstep(inDeadEnd) {
  if (inDeadEnd) { playNoiseBurst(0.045, 920, 0.11, 0); playTone(135, 0.045, 'triangle', 0.08, 0, 92); }
  else { playNoiseBurst(0.05, 520, 0.08, 0); playTone(165, 0.06, 'sine', 0.07, 0, 118); playTone(220, 0.09, 'sine', 0.024, 0.075, 175); }
}

function playBrineSplash() { playNoiseBurst(0.11, 1250, 0.13, 0); playTone(260, 0.1, 'sine', 0.07, 0.01, 145); }
function playWallBump() { playTone(95, 0.11, 'triangle', 0.16, 0, 48); playNoiseBurst(0.06, 260, 0.1, 0); }
function playKeyChime() { playTone(587.3, 0.18, 'sine', 0.14, 0); playTone(880, 0.24, 'sine', 0.13, 0.07); playTone(1174.6, 0.34, 'triangle', 0.11, 0.14); }
function playGateUnlock() { playTone(392, 0.16, 'triangle', 0.14, 0); playTone(523.2, 0.2, 'sine', 0.14, 0.06); playTone(784, 0.3, 'sine', 0.13, 0.12); }
function playPickaxeBreak() { playNoiseBurst(0.16, 820, 0.22, 0); playTone(460, 0.1, 'sawtooth', 0.12, 0, 140); playTone(1040, 0.18, 'sine', 0.09, 0.04, 620); }
function playLeverClank() { playTone(210, 0.12, 'square', 0.1, 0, 125); playTone(320, 0.18, 'triangle', 0.11, 0.06, 260); }
function playRuneTeleport() { playTone(330, 0.25, 'sine', 0.13, 0, 660); playTone(495, 0.28, 'triangle', 0.1, 0.05, 990); }
function playChuteSlide() { playNoiseBurst(0.14, 1500, 0.1, 0); playTone(420, 0.14, 'sine', 0.08, 0, 220); }
function playOilPickup() { playTone(350, 0.12, 'sine', 0.11, 0, 520); playTone(520, 0.18, 'sine', 0.11, 0.07, 690); }
function playCompassChime() { playTone(659.2, 0.22, 'sine', 0.12, 0); playTone(987.7, 0.32, 'sine', 0.1, 0.08); }
function playChalkScratch() { playNoiseBurst(0.06, 2200, 0.07, 0); }
function playUiBlip(high) { playTone(high ? 620 : 410, 0.09, 'sine', 0.1, 0, high ? 780 : 340); }

function playDepthFinish(isGrand) {
  const notes = isGrand ? [392, 493.8, 587.3, 784, 987.7, 1174.6] : [392, 493.8, 587.3, 784, 987.7];
  for (let i = 0; i < notes.length; i++) {
    playTone(notes[i], 0.42, 'sine', 0.14, i * 0.09);
    playTone(notes[i] * 2, 0.32, 'triangle', 0.05, i * 0.09 + 0.02);
  }
}

function updateCaveAmbience(state, dt) {
  if (!audioCtx || isMuted || state.paused) return;
  dripCountdown -= dt;
  if (dripCountdown <= 0) {
    dripCountdown = 3.6 + ((Math.floor(state.elapsedTime * 13) % 5) * 0.8);
    const f = 980 + ((Math.floor(state.elapsedTime * 29) % 4) * 140);
    playTone(f, 0.12, 'sine', 0.035, 0, f * 1.32);
  }
}

window.SW.AUDIO = { ensureStarted: ensureAudioStarted, setMuted: setMutedState, playFootstep, playBrineSplash, playWallBump, playKeyChime, playGateUnlock, playPickaxeBreak, playLeverClank, playRuneTeleport, playChuteSlide, playOilPickup, playCompassChime, playChalkScratch, playUiBlip, playDepthFinish, updateAmbience: updateCaveAmbience };
