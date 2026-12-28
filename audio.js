/**
 * @fileoverview ToyCraft Factory — Procedural Web Audio Synthesizer.
 *
 * Zero-dependency workshop & cash register sound effects that safely no-op in
 * headless/Node environments.
 */

/** @param {!Object} root */
(function(root) {
'use strict';

let ctx = null;
let muted = false;

/** @return {?AudioContext} */
function ensureContext() {
  if (muted) return null;
  if (typeof window === 'undefined') return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

/**
 * Plays a single shaped oscillator note.
 * @param {number} freq
 * @param {number} offset
 * @param {number} dur
 * @param {string=} type
 * @param {number=} vol
 * @param {number=} slideTo
 */
function tone(freq, offset, dur, type = 'sine', vol = 0.14, slideTo = 0) {
  const c = ensureContext();
  if (!c) return;
  const t0 = c.currentTime + offset;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo > 0) {
    osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  }
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function playWoodTap() {
  tone(320, 0, 0.08, 'triangle', 0.18, 170);
  tone(640, 0.01, 0.05, 'sine', 0.09, 420);
}

function playPlushPuff() {
  tone(380, 0, 0.11, 'sine', 0.13, 660);
}

function playGearClick() {
  tone(540, 0, 0.05, 'square', 0.07, 780);
  tone(820, 0.045, 0.06, 'triangle', 0.11, 980);
}

function playPaintSwoosh() {
  tone(420, 0, 0.1, 'sine', 0.12, 860);
}

function playStepComplete() {
  tone(523.25, 0, 0.11, 'triangle', 0.14);
  tone(659.25, 0.08, 0.12, 'triangle', 0.15);
  tone(783.99, 0.16, 0.2, 'sine', 0.16);
}

function playBoxPop() {
  tone(340, 0, 0.08, 'sine', 0.15, 720);
  tone(783.99, 0.08, 0.14, 'triangle', 0.16);
  tone(1046.5, 0.18, 0.28, 'triangle', 0.17);
}

function playCashRegister() {
  // Crisp ka-ching coin bell!
  tone(1174.66, 0, 0.08, 'triangle', 0.16);
  tone(1567.98, 0.07, 0.12, 'sine', 0.18);
  tone(2093.0, 0.14, 0.32, 'sine', 0.16);
}

function playCoinBuy() {
  tone(659.25, 0, 0.07, 'sine', 0.12, 523.25);
  tone(523.25, 0.06, 0.09, 'triangle', 0.11);
}

function playHaggle() {
  tone(360, 0, 0.12, 'sine', 0.12, 290);
  tone(310, 0.13, 0.15, 'sine', 0.12, 390);
}

function playUpgradeFanfare() {
  const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
  notes.forEach((f, idx) => {
    tone(f, idx * 0.07, 0.22, 'triangle', 0.16);
  });
}

function playDayChime() {
  tone(587.33, 0, 0.16, 'sine', 0.14);
  tone(739.99, 0.13, 0.16, 'sine', 0.14);
  tone(880.0, 0.26, 0.34, 'triangle', 0.16);
}

function playToggle() {
  tone(520, 0, 0.06, 'triangle', 0.1, 680);
}

function setMuted(val) {
  muted = Boolean(val);
}

function isMuted() {
  return muted;
}

const api = {
  playWoodTap,
  playPlushPuff,
  playGearClick,
  playPaintSwoosh,
  playStepComplete,
  playBoxPop,
  playCashRegister,
  playCoinBuy,
  playHaggle,
  playUpgradeFanfare,
  playDayChime,
  playToggle,
  setMuted,
  isMuted,
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = api;
}
root.ToyFactoryAudio = api;
})(typeof window !== 'undefined' ? window : globalThis);
