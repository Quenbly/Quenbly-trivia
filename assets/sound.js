/* Quenbly shared sound: six small Web Audio events, no files, no fetching.
   Mute and volume live in one localStorage key shared by all four games. */
(() => {
  'use strict';

  const KEY = 'quenbly.sound.v1';
  const DEFAULTS = { muted: false, volume: 0.6 };
  const EVENTS = new Set(['click', 'lock', 'correct', 'wrong', 'tick', 'end']);
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  let pref = readPreference();
  let ctx = null;
  let master = null;
  const lastAt = new Map();
  const MIN_GAP = { click: 0.045, lock: 0.12, correct: 0.18, wrong: 0.18, tick: 0.055, end: 0.5 };
  let unlocked = false;

  function readPreference() {
    try {
      const parsed = JSON.parse(window.localStorage.getItem(KEY) || 'null');
      if (!parsed || typeof parsed !== 'object') return { ...DEFAULTS };
      const volume = Number(parsed.volume);
      return {
        muted: Boolean(parsed.muted),
        volume: Number.isFinite(volume) ? Math.min(1, Math.max(0, volume)) : DEFAULTS.volume
      };
    } catch {
      return { ...DEFAULTS };
    }
  }

  function writePreference() {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(pref));
    } catch { /* storage can be blocked */ }
  }

  function gainForVolume() {
    const softness = reduceMotion.matches ? 0.72 : 1;
    return pref.muted ? 0 : pref.volume * 0.5 * softness;
  }

  function ensureContext() {
    if (ctx) return ctx;
    if (pref.muted) return null;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;

    try {
      /* Ambient audio session honours the silent switch where the browser
         exposes the Audio Session API. */
      if (navigator.audioSession) navigator.audioSession.type = 'ambient';
    } catch { /* optional */ }

    try {
      ctx = new AudioCtor();
      master = ctx.createGain();
      master.gain.value = 0;
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -18;
      limiter.knee.value = 18;
      limiter.ratio.value = 6;
      limiter.attack.value = 0.004;
      limiter.release.value = 0.2;
      master.connect(limiter);
      limiter.connect(ctx.destination);
      setMaster(gainForVolume(), 0.01);
      return ctx;
    } catch {
      ctx = null;
      master = null;
      return null;
    }
  }

  function setMaster(value, ramp = 0.015) {
    if (!ctx || !master) return;
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(Math.max(0, value), now + ramp);
  }

  function unlock() {
    if (pref.muted) return false;
    const active = ensureContext();
    if (!active) return false;
    unlocked = true;
    if (active.state === 'suspended') active.resume().catch(() => {});
    setMaster(gainForVolume(), 0.02);
    return true;
  }

  function tone(frequency, start, duration, options = {}) {
    if (!ctx || !master) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const peak = Math.max(0.0002, Number(options.gain) || 0.05);
    osc.type = options.type || 'sine';
    osc.frequency.setValueAtTime(frequency, start);
    if (options.to) osc.frequency.exponentialRampToValueAtTime(Math.max(30, options.to), start + duration);
    filter.type = 'lowpass';
    filter.frequency.value = options.filter || 1600;
    filter.Q.value = 0.4;
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.linearRampToValueAtTime(peak, start + Math.min(0.012, duration * 0.25));
    amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(filter);
    filter.connect(amp);
    amp.connect(master);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  function play(event) {
    if (!EVENTS.has(event) || pref.muted || !unlocked || !ctx) return;
    if (document.hidden) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const now = ctx.currentTime;
    if (now - (lastAt.get(event) || 0) < MIN_GAP[event]) return;
    lastAt.set(event, now);

    if (event === 'click') {
      tone(520, now, 0.045, { to: 390, gain: 0.045, filter: 1400 });
      return;
    }
    if (event === 'lock') {
      tone(196, now, 0.09, { type: 'triangle', gain: 0.07, filter: 900 });
      tone(294, now + 0.035, 0.08, { gain: 0.035, filter: 1100 });
      return;
    }
    if (event === 'correct') {
      tone(392, now, 0.11, { gain: 0.055, filter: 1500 });
      tone(523.25, now + 0.09, 0.14, { gain: 0.06, filter: 1700 });
      return;
    }
    if (event === 'wrong') {
      tone(294, now, 0.13, { to: 233, gain: 0.05, filter: 1100 });
      tone(220, now + 0.07, 0.15, { gain: 0.035, filter: 900 });
      return;
    }
    if (event === 'tick') {
      tone(1046, now, 0.025, { gain: 0.018, filter: 2200 });
      return;
    }
    if (event === 'end') {
      tone(392, now, 0.18, { gain: 0.05, filter: 1500 });
      tone(493.88, now + 0.09, 0.2, { gain: 0.045, filter: 1600 });
      tone(587.33, now + 0.18, 0.28, { gain: 0.04, filter: 1800 });
    }
  }

  function sync() {
    const muted = pref.muted;
    document.querySelectorAll('[data-sound-toggle]').forEach((button) => {
      button.setAttribute('aria-pressed', String(!muted));
      button.setAttribute('aria-label', muted ? 'Sound off. Click to unmute.' : 'Sound on. Click to mute.');
      button.title = muted ? 'Sound off. Click to unmute.' : 'Sound on. Click to mute.';
    });
    document.querySelectorAll('[data-sound-icon]').forEach((icon) => {
      icon.setAttribute('href', muted ? '#i-sound-off' : '#i-sound-on');
    });
    document.querySelectorAll('[data-sound-volume]').forEach((input) => {
      input.value = String(Math.round(pref.volume * 100));
      input.setAttribute('aria-valuetext', `${Math.round(pref.volume * 100)} percent`);
    });
    if (ctx) setMaster(gainForVolume(), 0.02);
  }

  function toggle() {
    pref.muted = !pref.muted;
    writePreference();
    sync();
    if (!pref.muted) {
      unlock();
      play('click');
    } else {
      setMaster(0, 0.02);
    }
  }

  function setVolume(percent) {
    const value = Math.min(100, Math.max(0, Number(percent) || 0));
    pref.volume = value / 100;
    writePreference();
    sync();
    if (!pref.muted) {
      unlock();
      setMaster(gainForVolume(), 0.02);
    }
  }

  function setupButtons() {
    document.querySelectorAll('[data-sound-toggle]').forEach((button) => {
      if (button.dataset.soundReady === '1') return;
      button.dataset.soundReady = '1';
      button.addEventListener('click', (event) => {
        event.preventDefault();
        toggle();
      });
    });
    document.querySelectorAll('[data-sound-volume]').forEach((input) => {
      if (input.dataset.soundReady === '1') return;
      input.dataset.soundReady = '1';
      input.addEventListener('input', () => setVolume(input.value));
      input.addEventListener('change', () => setVolume(input.value));
    });
  }

  function setupUnlock() {
    const firstTap = (event) => {
      if (event?.target?.closest?.('[data-sound-toggle]')) return;
      unlock();
    };
    document.addEventListener('pointerdown', firstTap, { capture: true, passive: true });
    document.addEventListener('keydown', firstTap, true);
    document.addEventListener('touchstart', firstTap, { capture: true, passive: true });
  }

  function setupClicks() {
    document.addEventListener('click', (event) => {
      const target = event.target instanceof Element
        ? event.target.closest('button, [role="button"], .pod, .cell, .answer, .choice, .tile')
        : null;
      if (!target || target.disabled) return;
      if (target.closest('[data-sound-toggle], [data-sound-volume], .sound-volume')) return;
      unlock();
      play('click');
    }, true);
  }

  function setupTicks() {
    const nodes = document.querySelectorAll('#hud-score, #score-core, #round-score, #final-score, #end-score, #summary-score, #reveal-score, #share-score, .hud-score-value');
    if (!nodes.length || typeof MutationObserver !== 'function') return;
    const values = new WeakMap();
    nodes.forEach((node) => values.set(node, node.textContent));
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        const node = record.target.nodeType === 1 ? record.target : record.target.parentElement;
        if (!node || !values.has(node)) continue;
        const next = node.textContent || '';
        if (next === values.get(node)) continue;
        values.set(node, next);
        const amount = Number(next.replace(/[^0-9.-]/g, ''));
        if (Number.isFinite(amount) && amount > 0) play('tick');
      }
    });
    nodes.forEach((node) => observer.observe(node, { childList: true, characterData: true, subtree: true }));
  }

  function setupStorage() {
    window.addEventListener('storage', (event) => {
      if (event.key !== KEY) return;
      pref = readPreference();
      sync();
    });
    document.addEventListener('visibilitychange', () => {
      if (!ctx) return;
      if (document.hidden) ctx.suspend().catch(() => {});
      else if (!pref.muted && unlocked) ctx.resume().catch(() => {});
    });
  }

  function setup() {
    sync();
    setupButtons();
    setupUnlock();
    setupClicks();
    setupTicks();
    setupStorage();
    reduceMotion.addEventListener?.('change', () => {
      if (ctx) setMaster(gainForVolume(), 0.02);
    });
  }

  window.QuenblySound = {
    play,
    unlock,
    toggle,
    setVolume,
    get muted() { return pref.muted; },
    get volume() { return pref.volume; },
    get state() { return ctx ? ctx.state : 'locked'; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup, { once: true });
  else setup();
})();
