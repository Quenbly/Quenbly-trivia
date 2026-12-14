/* ============================================================================
   Margin — The Art of Being Certain
   The number line is the interface. The server holds the truth until the
   player locks the net. The static mirror carries a bundled set instead.
   ========================================================================== */

(() => {
  'use strict';

  const STATIC_MODE = document.body.dataset.mode === 'static';
  const API_BASE = '/margin/api';
  const SET_SIZE = 7;
  const STORE_KEY = 'margin.seenSets.v1';
  const RUN_KEY = 'margin.run.v1';
  const DAILY_KEY = 'margin.daily.v1';
  const HISTORY_KEY = 'quenbly:history:v1';
  const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)');
  const TOPIC_LABELS = {
    geography: 'Geography',
    science: 'Science',
    nature: 'Nature',
    history: 'History',
    technology: 'Technology',
    population: 'Population',
    everyday: 'Everyday knowledge',
    space: 'Space'
  };

  const $ = (id) => document.getElementById(id);

  const els = {
    startDaily: $('start-daily'),
    startUnlimited: $('start-unlimited'),
    howToggle: $('how-toggle'),
    howPanel: $('how-panel'),
    archiveToggle: $('archive-toggle'),
    screenArchive: $('screen-archive'),
    archiveList: $('archive-list'),
    archiveEmpty: $('archive-empty'),
    archiveCount: $('archive-count'),
    archiveBack: $('archive-back'),
    screenIntro: $('screen-intro'),
    screenGame: $('screen-game'),
    screenSummary: $('screen-summary'),
    hudRound: $('hud-round'),
    hudScore: $('hud-score'),
    roundDots: $('round-dots'),
    topicChip: $('topic-chip'),
    levelLabel: $('level-label'),
    unitBadge: $('unit-badge'),
    qKicker: $('q-kicker'),
    question: $('question'),
    context: $('context'),
    scale: $('scale'),
    band: $('band'),
    gap: $('gap'),
    ghost: $('ghost'),
    trueMarker: $('true-marker'),
    trueLabel: $('true-label'),
    ticks: $('ticks'),
    cursorLabel: $('cursor-label'),
    lowHandle: $('low-handle'),
    highHandle: $('high-handle'),
    lowBound: $('low-bound'),
    highBound: $('high-bound'),
    lowValue: $('low-value'),
    highValue: $('high-value'),
    ratioValue: $('ratio-value'),
    ratioUnit: $('ratio-unit'),
    scaleNote: $('scale-note'),
    netHint: $('net-hint'),
    lockBtn: $('lock-btn'),
    resetBtn: $('reset-btn'),
    actionNote: $('action-note'),
    gameActions: document.querySelector('.game-actions'),
    result: $('result'),
    roundScore: $('round-score'),
    resultReason: $('result-reason'),
    trueAnswer: $('true-answer'),
    explanation: $('explanation'),
    funFact: $('fun-fact'),
    sourceLine: $('source-line'),
    nextBtn: $('next-btn'),
    srReadout: $('sr-readout'),
    summaryKicker: $('summary-kicker'),
    summarySub: $('summary-sub'),
    finalScore: $('final-score'),
    summaryVerdict: $('summary-verdict'),
    summaryCopy: $('summary-copy'),
    summaryList: $('summary-list'),
    playAgain: $('play-again'),
    menuBtn: $('menu-btn'),
    settingsToggle: $('settings-toggle'),
    settingsLayer: $('settings-layer'),
    settingsResume: $('settings-resume'),
    settingsHelpToggle: $('settings-help-toggle'),
    settingsHelp: $('settings-help'),
    settingsQuit: $('settings-quit'),
    bootWarning: $('boot-warning')
  };

  const state = {
    mode: null,
    run: null,
    q: null,
    index: 0,
    score: 0,
    results: [],
    low: 0,
    high: 0,
    active: 'low',
    locked: false,
    revealed: false,
    drag: null,
    staticData: null,
    dailyDate: null,
    currentResult: null,
    finished: false,
    busy: false,
    scoreAnimation: 0,
    allPlayed: false
  };

  /* ------------------------------- utilities ------------------------------- */

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const delay = (ms) => new Promise((resolve) => { window.setTimeout(resolve, ms); });

  function axisBounds(q = state.q) {
    const min = Number(q?.axisMin);
    const max = Number(q?.axisMax);
    if (Number.isFinite(min) && Number.isFinite(max) && min > 0 && max > min) return { min, max };
    return { min: Number(q?.min) || 0, max: Number(q?.max) || 0 };
  }
  const prefersReduced = () => REDUCED.matches;

  function trimNumber(value, digits = 2) {
    if (!Number.isFinite(value)) return '—';
    return Number(value.toFixed(digits)).toString();
  }

  function formatValue(value) {
    if (!Number.isFinite(value)) return '—';
    const abs = Math.abs(value);
    if (abs >= 1e12) return `${trimNumber(value / 1e12, 2)}T`;
    if (abs >= 1e9) return `${trimNumber(value / 1e9, 2)}B`;
    if (abs >= 1e6) return `${trimNumber(value / 1e6, 2)}M`;
    if (abs >= 1e4) return `${trimNumber(value / 1e3, 1)}k`;
    if (abs >= 1000) return Math.round(value).toLocaleString('en-US');
    if (abs >= 10) return trimNumber(value, 0);
    if (abs >= 1) return trimNumber(value, 2);
    if (abs > 0) return Number(value.toPrecision(2)).toString();
    return '0';
  }

  /* The number the player can actually read. Scoring uses this precision, so a
     displayed exact answer is never called a miss because of hidden decimals. */
  function displayValue(value) {
    if (!Number.isFinite(value)) return 0;
    const abs = Math.abs(value);
    if (abs >= 1e12) return Math.round(value / 1e10) * 1e10;
    if (abs >= 1e9) return Math.round(value / 1e7) * 1e7;
    if (abs >= 1e6) return Math.round(value / 1e4) * 1e4;
    if (abs >= 1e4) return Math.round(value / 100) * 100;
    if (abs >= 10) return Math.round(value);
    if (abs >= 1) return Number(value.toFixed(2));
    if (abs > 0) return Number(value.toPrecision(2));
    return 0;
  }

  function tickLabel(value) {
    const abs = Math.abs(value);
    if (abs >= 1e9) return `${trimNumber(value / 1e9, 1)}B`;
    if (abs >= 1e6) return `${trimNumber(value / 1e6, 1)}M`;
    if (abs >= 1e3) return `${trimNumber(value / 1e3, 1)}k`;
    if (abs >= 10) return trimNumber(value, 0);
    if (abs >= 1) return trimNumber(value, 1);
    return Number(value.toPrecision(2)).toString();
  }

  function formatRatio(value) {
    if (!Number.isFinite(value)) return '1.00';
    if (value < 10) return trimNumber(value, 2);
    if (value < 1000) return Math.round(value).toLocaleString('en-US');
    return formatValue(value);
  }

  function withUnit(value, unit) {
    const text = formatValue(value);
    if (!unit) return text;
    return /^[%°]/.test(unit) ? `${text}${unit}` : `${text} ${unit}`;
  }

  const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function formatShortDate(dateText, { year = false } = {}) {
    if (typeof dateText !== 'string') return '';
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateText);
    if (!match) return dateText;
    const month = MONTH_NAMES[Number(match[2]) - 1];
    if (!month) return dateText;
    const label = `${Number(match[3])}. ${month}`;
    return year ? `${label} ${match[1]}` : label;
  }

  /* One day key for the whole site. game-day.js reads the zone from the page
     meta tag; the zone database handles summer and winter time. */
  function localDateKey(now = new Date()) {
    return globalThis.QuenblyDay.todayGame(now);
  }

  function formatDate(dateText) {
    if (!dateText) return 'Today';
    return formatShortDate(dateText);
  }

  /* -------------------------------- start theme ----------------------------- */

  const THEME_KEY = 'quenbly.theme.v1';

  function applyStartTheme(theme, { persist = false } = {}) {
    const next = theme === 'light' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    document.documentElement.style.colorScheme = next;
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) themeMeta.setAttribute('content', next === 'light' ? '#FFF6E4' : '#120B32');
    const button = document.getElementById('theme-toggle');
    if (button) {
      const light = next === 'light';
      button.setAttribute('aria-pressed', String(light));
      button.setAttribute('aria-label', light ? 'Switch to dark mode' : 'Switch to light mode');
      button.title = light ? 'Switch to dark mode' : 'Switch to light mode';
    }
    if (persist) {
      try {
        window.localStorage.setItem(THEME_KEY, next);
      } catch (error) {
        /* A blocked storage choice still applies to this page. */
      }
    }
  }

  function setupStartTheme() {
    let saved = null;
    try {
      saved = window.localStorage.getItem(THEME_KEY);
    } catch (error) {
      saved = null;
    }
    applyStartTheme(saved === 'light' ? 'light' : 'dark');

    const button = document.getElementById('theme-toggle');
    button?.addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
      applyStartTheme(next, { persist: true });
    });

    window.addEventListener('storage', (event) => {
      if (event.key === THEME_KEY) applyStartTheme(event.newValue === 'light' ? 'light' : 'dark');
    });
  }

  function levelWord(level) {
    if (level >= 6) return 'hard';
    if (level >= 3) return 'medium';
    return 'easy';
  }

  function readSeen() {
    try {
      const parsed = JSON.parse(window.localStorage.getItem(STORE_KEY) || '[]');
      return Array.isArray(parsed) ? parsed.filter((entry) => typeof entry === 'string').slice(-200) : [];
    } catch {
      return [];
    }
  }

  function rememberSeen(setId) {
    if (!setId) return;
    try {
      const seen = readSeen().filter((entry) => entry !== setId);
      seen.push(setId);
      window.localStorage.setItem(STORE_KEY, JSON.stringify(seen.slice(-200)));
    } catch { /* storage can be off; play still works */ }
  }

  /** Drop ids whose set is no longer in the server pool. */
  function pruneSeen(active) {
    if (!Array.isArray(active) || !active.length) return;
    const live = new Set(active);
    try {
      const seen = readSeen().filter((entry) => live.has(entry));
      window.localStorage.setItem(STORE_KEY, JSON.stringify(seen.slice(-200)));
    } catch { /* storage can be off */ }
  }

  function readSavedRun() {
    try {
      const saved = JSON.parse(window.localStorage.getItem(RUN_KEY) || 'null');
      if (!saved || saved.version !== 1 || !saved.run) return null;
      if (saved.mode !== 'daily') {
        window.localStorage.removeItem(RUN_KEY);
        return null;
      }
      if (!Array.isArray(saved.run.questions) || saved.run.questions.length !== SET_SIZE) return null;
      if (!Number.isInteger(saved.index) || saved.index < 0 || saved.index >= SET_SIZE) return null;
      if (state.dailyDate && saved.run.date !== state.dailyDate) {
        window.localStorage.removeItem(RUN_KEY);
        return null;
      }
      return saved;
    } catch {
      return null;
    }
  }

  function saveRun() {
    if (!state.run || state.finished || state.mode !== 'daily') return;
    try {
      window.localStorage.setItem(RUN_KEY, JSON.stringify({
        version: 1,
        mode: state.mode,
        run: state.run,
        index: state.index,
        score: state.score,
        results: state.results,
        low: state.low,
        high: state.high,
        active: state.active,
        locked: state.locked,
        revealed: state.revealed,
        currentResult: state.currentResult
      }));
    } catch { /* storage can be off; the current screen still works */ }
  }

  function clearSavedRun() {
    try { window.localStorage.removeItem(RUN_KEY); } catch { /* ignore */ }
  }

  function readDailyDone() {
    try { return window.localStorage.getItem(DAILY_KEY) || ''; } catch { return ''; }
  }

  function markDailyDone(date) {
    if (!date) return;
    try { window.localStorage.setItem(DAILY_KEY, date); } catch { /* ignore */ }
  }

  /* Shared with every Quenbly game and with the hub. Never store answers here. */
  function readHistory() {
    try {
      const parsed = JSON.parse(window.localStorage.getItem(HISTORY_KEY) || '[]');
      if (!Array.isArray(parsed)) return [];
      return parsed.filter((entry) => entry && typeof entry.game === 'string' && typeof entry.date === 'string');
    } catch {
      return [];
    }
  }

  function writeHistory(list) {
    try { window.localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, 80))); } catch { /* ignore */ }
  }

  function recordDailyResult(date, score) {
    if (!date) return;
    const points = Math.max(0, Math.round(Number(score) || 0));
    const list = readHistory().filter((entry) => !(entry.game === 'margin' && entry.date === date));
    list.unshift({
      game: 'margin',
      date,
      score: points,
      result: `${points.toLocaleString('en-US')} pts`,
      at: Date.now()
    });
    writeHistory(list);
  }

  function dailyHistoryEntry(date) {
    if (!date) return null;
    return readHistory().find((entry) => entry.game === 'margin' && entry.date === date) || null;
  }

  function playSfx(kind) {
    if (kind === 'lock') window.QuenblySound?.play('lock');
  }

  function setupSound() {
    /* The shared sound engine owns the buttons, volume and first-tap unlock. */
  }

  let settingsReturnFocus = null;

  function trapSettingsFocus(event) {
    if (event.key !== 'Tab' || !els.settingsLayer || els.settingsLayer.hidden) return;
    const focusable = [...els.settingsLayer.querySelectorAll('button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])')]
      .filter((element) => element.offsetParent !== null);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function openSettings() {
    if (!els.settingsLayer) return;
    settingsReturnFocus = document.activeElement;
    els.settingsHelp.hidden = true;
    els.settingsHelpToggle.setAttribute('aria-expanded', 'false');
    els.settingsHelpToggle.textContent = 'How to play';
    els.settingsLayer.hidden = false;
    els.settingsToggle.setAttribute('aria-expanded', 'true');
    document.addEventListener('keydown', trapSettingsFocus);
    els.settingsResume.focus({ preventScroll: true });
  }

  function closeSettings({ focus = true } = {}) {
    if (!els.settingsLayer || els.settingsLayer.hidden) return;
    els.settingsLayer.hidden = true;
    els.settingsToggle.setAttribute('aria-expanded', 'false');
    document.removeEventListener('keydown', trapSettingsFocus);
    if (focus) (settingsReturnFocus || els.settingsToggle).focus({ preventScroll: true });
  }

  function toggleSettingsHelp() {
    const open = els.settingsHelp.hidden;
    els.settingsHelp.hidden = !open;
    els.settingsHelpToggle.setAttribute('aria-expanded', String(open));
    els.settingsHelpToggle.textContent = open ? 'Hide how to play' : 'How to play';
  }

  function quitFromSettings() {
    closeSettings({ focus: false });
    saveRun();
    showIntro();
  }

  function refreshStart() {
    const dailyNode = document.getElementById('menu-daily');
    if (dailyNode) dailyNode.textContent = `Daily ${formatShortDate(state.dailyDate || localDateKey())}`;
    const saved = readSavedRun();
    const finished = state.dailyDate ? dailyHistoryEntry(state.dailyDate) : null;
    const done = Boolean(state.dailyDate) && (readDailyDone() === state.dailyDate || Boolean(finished));
    const dailyLabel = els.startDaily.querySelector('.mode-btn-label');
    const dailyMeta = els.startDaily.querySelector('.menu-mode-meta');
    const unlimitedLabel = els.startUnlimited.querySelector('.mode-btn-label');

    if (saved && !done) {
      els.startDaily.classList.remove('is-completed');
      els.startDaily.disabled = false;
      els.startUnlimited.disabled = false;
      els.startDaily.classList.add('is-continue');
      if (dailyLabel) dailyLabel.textContent = 'Continue Run';
      if (dailyMeta) {
        dailyMeta.hidden = false;
        dailyMeta.textContent = `Round ${saved.index + 1} out of ${SET_SIZE}`;
      }
      if (unlimitedLabel) unlimitedLabel.textContent = 'Unlimited';
      els.startDaily.title = 'Continue your saved Daily run.';
      els.startUnlimited.title = 'Play a new unlimited set.';
      return;
    }

    els.startDaily.disabled = done;
    els.startUnlimited.disabled = false;
    els.startDaily.classList.remove('is-continue');
    els.startDaily.classList.toggle('is-completed', done);
    if (dailyLabel) dailyLabel.textContent = done ? 'Daily Completed' : "Play Today's";
    if (dailyMeta) {
      dailyMeta.textContent = done ? `Result · ${finished?.result || 'Finished'}` : '';
      dailyMeta.hidden = !done;
    }
    if (unlimitedLabel) unlimitedLabel.textContent = 'Unlimited';
    els.startDaily.title = done ? 'A new daily arrives tomorrow.' : "Play today's daily set.";
    els.startUnlimited.title = 'Play a new unlimited set.';
  }

  function showError(message) {
    if (!els.bootWarning) return;
    els.bootWarning.textContent = message;
    els.bootWarning.hidden = false;
    window.clearTimeout(showError.timer);
    showError.timer = window.setTimeout(() => { els.bootWarning.hidden = true; }, 8000);
  }

  function setScreen(name) {
    for (const [key, section] of [
      ['intro', els.screenIntro],
      ['game', els.screenGame],
      ['summary', els.screenSummary],
      ['archive', els.screenArchive]
    ]) {
      if (section) section.hidden = key !== name;
    }
    document.body.dataset.screen = name;
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function setModeButtonsBusy(busy) {
    state.busy = busy;
    refreshStart();
  }

  /* ---------------------------------- API ---------------------------------- */

  async function getJson(path, options = {}) {
    const response = await fetch(path, {
      credentials: 'same-origin',
      cache: 'no-store',
      signal: AbortSignal.timeout(12000),
      ...options
    });
    let payload = null;
    try { payload = await response.json(); } catch { payload = null; }
    if (!response.ok) {
      throw new Error(payload?.error || `Request failed (${response.status}).`);
    }
    return payload;
  }

  async function loadInfo() {
    if (STATIC_MODE) {
      await loadStaticData();
      state.dailyDate = state.staticData?.date || null;
      return;
    }
    try {
      const info = await getJson(`${API_BASE}/info`);
      state.dailyDate = info?.date || null;
    } catch {
      showError('The daily set is not reachable. Check the connection and try again.');
    }
  }

  async function loadStaticData() {
    if (state.staticData) return state.staticData;
    const data = await getJson('site-data.json');
    if (!data || !Array.isArray(data.daily?.questions) || !Array.isArray(data.unlimited)) {
      throw new Error('The bundled set is not valid.');
    }
    state.staticData = data;
    return data;
  }

  async function startRun(mode, { date = '' } = {}) {
    if (state.busy) return;
    if (mode === 'archive' && date && dailyHistoryEntry(date)) return;
    const saved = readSavedRun();
    if (saved && mode === 'daily') {
      resumeSaved(saved);
      return;
    }
    if (mode === 'daily' && state.dailyDate && readDailyDone() === state.dailyDate) return;
    setModeButtonsBusy(true);
    try {
      let run;
      if (STATIC_MODE) {
        const data = await loadStaticData();
        run = pickStaticRun(data, mode);
      } else {
        const skip = mode === 'unlimited' ? readSeen() : [];
        const query = new URLSearchParams({ mode });
        if (skip.length) query.set('skip', skip.join(','));
        if (mode === 'archive') query.set('date', date);
        run = await getJson(`${API_BASE}/run?${query.toString()}`);
      }
      if (!run || !Array.isArray(run.questions) || run.questions.length !== SET_SIZE) {
        throw new Error('That set is incomplete. Try another one.');
      }
      state.mode = mode;
      state.run = run;
      state.index = 0;
      state.score = 0;
      state.results = [];
      state.currentResult = null;
      state.finished = false;
      state.allPlayed = mode === 'unlimited' && Boolean(run.allPlayed);
      if (mode === 'unlimited' && Array.isArray(run.poolIds)) pruneSeen(run.poolIds);
      if (mode === 'unlimited' && run.setId) rememberSeen(run.setId);
      setScreen('game');
      loadQuestion();
    } catch (error) {
      showError(error?.message || 'The net could not be loaded. Try again.');
    } finally {
      setModeButtonsBusy(false);
    }
  }

  function pickStaticRun(data, mode) {
    if (mode === 'daily') {
      const set = data.daily;
      if (!set || !Array.isArray(set.questions) || set.questions.length !== SET_SIZE) {
        throw new Error('Today’s daily set is not ready. Try Unlimited.');
      }
      return {
        ...set,
        mode: 'daily',
        date: data.date,
        setId: set.id || `daily-${data.date}`,
        label: `Daily ${formatDate(state.dailyDate || localDateKey())}`
      };
    }

    if (!Array.isArray(data.unlimited) || !data.unlimited.length) {
      throw new Error('No Unlimited sets are bundled. Try the Daily.');
    }
    const seen = readSeen();
    const set = data.unlimited.find((entry) => entry && !seen.includes(entry.id)) || data.unlimited[0];
    if (!set || !Array.isArray(set.questions) || set.questions.length !== SET_SIZE) {
      throw new Error('That Unlimited set is incomplete. Try again.');
    }
          state.allPlayed = !data.unlimited.some((entry) => entry && !seen.includes(entry.id));
      return {
        ...set,
        mode: 'unlimited',
        date: data.date,
        setId: set.id,
        label: 'Unlimited',
        poolIds: data.unlimited.map((entry) => entry.id),
        allPlayed: state.allPlayed
      };
  }

  /* ------------------------------- game state ------------------------------ */

  function resumeSaved(saved) {
    state.mode = saved.mode;
    state.run = saved.run;
    state.index = saved.index;
    state.score = Number(saved.score) || 0;
    state.results = Array.isArray(saved.results) ? saved.results.slice() : [];
    state.currentResult = saved.currentResult || null;
    state.finished = false;
    setScreen('game');
    loadQuestion({ restore: saved });
    if (saved.revealed && saved.currentResult) {
      state.locked = true;
      state.revealed = true;
      els.scale.classList.add('is-locked');
      for (const handle of [els.lowHandle, els.highHandle]) {
        handle.classList.add('is-locked');
        handle.setAttribute('aria-disabled', 'true');
        handle.setAttribute('tabindex', '-1');
      }
      for (const bound of [els.lowBound, els.highBound]) bound.disabled = true;
      reveal(saved.currentResult, { restore: true });
    }
    announce(`Run resumed. Round ${saved.index + 1} of ${SET_SIZE}.`);
  }

  function loadQuestion({ restore = null } = {}) {
    const q = state.run.questions[state.index];
    if (!q) {
      finishRun();
      return;
    }

    state.q = q;
    state.locked = false;
    state.revealed = false;
    state.drag = null;
    state.active = 'low';
    state.currentResult = null;

    const levelText = `Level ${q.level || state.index + 1} · ${levelWord(q.level || state.index + 1)}`;
    const isDaily = state.mode === 'daily' && Boolean(state.run?.date);
    const isArchive = state.mode === 'archive' && Boolean(state.run?.date);
    els.qKicker.textContent = isDaily || isArchive
      ? `Question ${state.index + 1} of ${SET_SIZE} · ${levelText}`
      : `Question ${state.index + 1} of ${SET_SIZE}`;
    els.question.textContent = q.question;
    els.context.textContent = q.context || '';
    els.topicChip.textContent = TOPIC_LABELS[q.topic] || q.topic || 'Mixed';
    els.levelLabel.textContent = isDaily
      ? `Daily ${formatDate(state.dailyDate || localDateKey())}`
      : isArchive
        ? `${formatShortDate(state.run.date, { year: true })} · Archive`
        : levelText;
    els.levelLabel.classList.toggle('is-daily', isDaily);
    els.unitBadge.textContent = `Unit · ${q.unit || '—'}`;
    els.scaleNote.textContent = `SCORE 0 AT ×${formatRatio(q.maxIntervalRatio)}`;
    els.netHint.textContent = 'Drag a handle, tap the line, or focus a handle and use the arrow keys.';
    els.hudRound.textContent = `${String(state.index + 1).padStart(2, '0')} / 07`;
    els.hudScore.textContent = state.score.toLocaleString('en-US');
    els.ratioUnit.textContent = q.unit || '';
    els.result.hidden = true;
    els.result.classList.remove('is-miss');
    els.gameActions.hidden = false;
    els.lockBtn.disabled = false;
    els.lockBtn.textContent = 'Lock the net';
    els.resetBtn.disabled = false;
    els.actionNote.textContent = state.allPlayed && state.mode === 'unlimited'
      ? 'Every available set has been played. This run repeats one.'
      : 'The answer lands after you lock.';
    els.trueMarker.hidden = true;
    els.trueMarker.classList.remove('is-inside', 'is-miss');
    els.trueLabel.classList.remove('at-left', 'at-right');
    els.band.classList.remove('is-inside', 'is-miss');
    els.gap.classList.remove('show');
    els.gap.style.setProperty('--gap-size', '0');
    els.scale.classList.remove('is-locked');
    els.ghost.classList.remove('is-visible');
    els.cursorLabel.classList.remove('is-visible');

    for (const handle of [els.lowHandle, els.highHandle]) {
      handle.classList.remove('is-locked');
      handle.setAttribute('tabindex', '0');
      handle.setAttribute('aria-disabled', 'false');
    }
    for (const bound of [els.lowBound, els.highBound]) bound.disabled = false;

    buildRoundDots();
    buildTicks();
    if (restore) {
      const savedLow = Number(restore.low);
      const savedHigh = Number(restore.high);
      if (Number.isFinite(savedLow)) state.low = savedLow;
      if (Number.isFinite(savedHigh)) state.high = savedHigh;
      state.active = restore.active === 'high' ? 'high' : 'low';
      updateScale();
    } else {
      resetBounds();
    }
    updateActiveBound();
    saveRun();
    els.screenGame.scrollIntoView({ block: 'start', behavior: 'auto' });
  }

  function buildRoundDots() {
    els.roundDots.replaceChildren();
    for (let index = 0; index < SET_SIZE; index += 1) {
      const dot = document.createElement('span');
      dot.className = 'round-dot';
      if (index < state.index) dot.classList.add('is-done');
      if (index === state.index) dot.classList.add('is-active');
      els.roundDots.append(dot);
    }
  }

  function defaultBounds() {
    const q = state.q;
    const axis = axisBounds(q);
    const span = Math.log(axis.max / axis.min);
    /* Start with a visible, moderate net. The player narrows it to earn more. */
    const width = clamp(Math.log(Math.sqrt(q.maxIntervalRatio) * 1.25) / span, 0.1, 0.38);
    const mid = 0.5;
    return {
      low: snapValue(valueAt(mid - width / 2)),
      high: snapValue(valueAt(mid + width / 2))
    };
  }

  function resetBounds() {
    if (state.locked) return;
    const { low, high } = defaultBounds();
    state.low = low;
    state.high = high;
    updateScale();
    saveRun();
    announce(`Net reset. Lower ${withUnit(state.low, state.q.unit)}, upper ${withUnit(state.high, state.q.unit)}.`);
  }

  function pForValue(value) {
    const axis = axisBounds();
    if (!(axis.max > axis.min)) return 0;
    return clamp(Math.log(value / axis.min) / Math.log(axis.max / axis.min), 0, 1);
  }

  function valueAt(p) {
    const axis = axisBounds();
    return axis.min * Math.pow(axis.max / axis.min, clamp(p, 0, 1));
  }

  function snapValue(value) {
    const axis = axisBounds();
    const clamped = clamp(value, axis.min, axis.max);
    const magnitude = Math.pow(10, Math.floor(Math.log10(clamped)) - 2);
    const snapped = Math.round(clamped / magnitude) * magnitude;
    return clamp(snapped, axis.min, axis.max);
  }

  function setBound(which, value) {
    if (!state.q || state.locked) return;
    const snapped = snapValue(value);
    if (which === 'low') {
      state.low = Math.min(snapped, state.high);
    } else {
      state.high = Math.max(snapped, state.low);
    }
    state.active = which;
    updateScale();
  }

  function updateActiveBound() {
    els.lowHandle.classList.toggle('is-active', state.active === 'low');
    els.highHandle.classList.toggle('is-active', state.active === 'high');
    els.lowBound.classList.toggle('is-active', state.active === 'low');
    els.highBound.classList.toggle('is-active', state.active === 'high');
  }

  function updateScale() {
    const q = state.q;
    if (!q) return;
    const axis = axisBounds(q);
    const pLow = pForValue(state.low);
    const pHigh = pForValue(state.high);

    els.band.style.setProperty('--lo', String(pLow));
    els.band.style.setProperty('--hi', String(pHigh));
    els.lowHandle.style.setProperty('--p', String(pLow));
    els.highHandle.style.setProperty('--p', String(pHigh));

    const ratio = state.low > 0 ? state.high / state.low : 1;
    els.lowValue.textContent = formatValue(state.low);
    els.highValue.textContent = formatValue(state.high);
    els.ratioValue.textContent = `×${formatRatio(ratio)}`;
    els.ratioUnit.textContent = q.unit || '';

    els.lowHandle.setAttribute('aria-valuemin', String(axis.min));
    els.lowHandle.setAttribute('aria-valuemax', String(axis.max));
    els.lowHandle.setAttribute('aria-valuenow', String(state.low));
    els.lowHandle.setAttribute('aria-valuetext', withUnit(state.low, q.unit));
    els.highHandle.setAttribute('aria-valuemin', String(axis.min));
    els.highHandle.setAttribute('aria-valuemax', String(axis.max));
    els.highHandle.setAttribute('aria-valuenow', String(state.high));
    els.highHandle.setAttribute('aria-valuetext', withUnit(state.high, q.unit));

    updateActiveBound();
  }

  function announce(text) {
    if (!els.srReadout) return;
    els.srReadout.textContent = '';
    window.setTimeout(() => { els.srReadout.textContent = text; }, 20);
  }

  /* --------------------------------- ticks --------------------------------- */

  function buildTicks() {
    const q = state.q;
    const axis = axisBounds(q);
    if (!q || !(axis.max > axis.min)) return;
    const values = new Set();

    const add = (value) => {
      if (!Number.isFinite(value)) return;
      if (value < axis.min * 0.9999 || value > axis.max * 1.0001) return;
      values.add(Number(value.toPrecision(10)));
    };

    add(axis.min);
    add(axis.max);

    const startExp = Math.floor(Math.log10(axis.min));
    const endExp = Math.ceil(Math.log10(axis.max));
    const candidates = [];
    for (let exp = startExp; exp <= endExp; exp += 1) {
      for (const multiply of [1, 2, 5]) {
        const value = multiply * Math.pow(10, exp);
        if (value >= axis.min * 1.001 && value <= axis.max * 0.999) candidates.push(value);
      }
    }

    if (candidates.length <= 5) {
      candidates.forEach(add);
    } else {
      const powers = [];
      for (let exp = startExp; exp <= endExp; exp += 1) {
        const value = Math.pow(10, exp);
        if (value >= axis.min * 1.001 && value <= axis.max * 0.999) powers.push(value);
      }
      if (powers.length <= 5) powers.forEach(add);
      else {
        const step = Math.ceil(powers.length / 5);
        powers.forEach((value, index) => { if (index % step === 0) add(value); });
      }
    }

    const all = [...values].sort((a, b) => a - b);
    /* Keep the end labels clear. A labelled tick close to the axis maximum
       collides with the maximum label (for example 100 beside 103). */
    const sorted = all.filter((value, index) => {
      if (index === 0 || index === all.length - 1) return true;
      const p = pForValue(value);
      return p >= 0.06 && p <= 0.94;
    });
    els.ticks.replaceChildren();
    sorted.forEach((value, index) => {
      const p = pForValue(value);
      const tick = document.createElement('span');
      tick.className = 'tick';
      tick.style.setProperty('--p', String(p));
      const label = document.createElement('span');
      label.className = 'tick-label';
      if (index === 0) label.classList.add('is-first');
      if (index === sorted.length - 1) label.classList.add('is-last');
      label.style.setProperty('--p', String(p));
      label.textContent = tickLabel(value);
      els.ticks.append(tick, label);
    });
    els.scale.setAttribute('aria-label', `Number line from ${withUnit(axis.min, q.unit)} to ${withUnit(axis.max, q.unit)}. Drag the lower and upper handles.`);
  }

  /* -------------------------------- pointer -------------------------------- */

  function scalePoint(clientX) {
    const rect = els.scale.getBoundingClientRect();
    const inner = Math.max(1, rect.width - 44);
    return clamp((clientX - rect.left - 22) / inner, 0, 1);
  }

  function showGhost(p) {
    const value = valueAt(p);
    els.ghost.style.setProperty('--p', String(p));
    els.ghost.classList.add('is-visible');
    els.cursorLabel.style.setProperty('--p', String(p));
    els.cursorLabel.textContent = formatValue(value);
    els.cursorLabel.classList.toggle('at-left', p < 0.08);
    els.cursorLabel.classList.toggle('at-right', p > 0.92);
    els.cursorLabel.classList.add('is-visible');
  }

  function hideGhost() {
    if (state.drag) return;
    els.ghost.classList.remove('is-visible');
    els.cursorLabel.classList.remove('is-visible');
  }

  function onScalePointerDown(event) {
    if (state.locked || !state.q) return;
    const handle = event.target.closest('.handle');
    if (handle) {
      state.active = handle === els.highHandle ? 'high' : 'low';
    }
    state.drag = state.active;
    updateActiveBound();
    const p = scalePoint(event.clientX);
    showGhost(p);
    setBound(state.drag, valueAt(p));
    if (handle) handle.focus({ preventScroll: true });
    els.scale.setPointerCapture?.(event.pointerId);
    event.preventDefault();
  }

  function onScalePointerMove(event) {
    if (state.locked || !state.q) return;
    const p = scalePoint(event.clientX);
    showGhost(p);
    if (state.drag) setBound(state.drag, valueAt(p));
  }

  function endDrag() {
    state.drag = null;
    hideGhost();
    saveRun();
  }

  function onHandleKeyDown(event, which) {
    if (state.locked || !state.q) return;
    const coarse = event.shiftKey;
    const step = coarse ? 0.04 : 0.008;
    let next = null;

    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') next = pForValue(which === 'low' ? state.low : state.high) + step;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') next = pForValue(which === 'low' ? state.low : state.high) - step;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = 1;
    if (next === null) return;

    event.preventDefault();
    state.active = which;
    updateActiveBound();
    setBound(which, valueAt(clamp(next, 0, 1)));
    const p = pForValue(which === 'low' ? state.low : state.high);
    els.ghost.style.setProperty('--p', String(p));
    els.ghost.classList.add('is-visible');
    els.cursorLabel.style.setProperty('--p', String(p));
    els.cursorLabel.textContent = formatValue(valueAt(p));
    els.cursorLabel.classList.add('is-visible');
    saveRun();
    announce(`${which === 'low' ? 'Lower' : 'Upper'} bound ${withUnit(which === 'low' ? state.low : state.high, state.q.unit)}.`);
  }

  function focusBound(which) {
    if (state.locked) return;
    state.active = which;
    updateActiveBound();
    const handle = which === 'low' ? els.lowHandle : els.highHandle;
    handle.focus({ preventScroll: true });
    const p = pForValue(which === 'low' ? state.low : state.high);
    els.ghost.style.setProperty('--p', String(p));
    els.ghost.classList.add('is-visible');
    els.cursorLabel.style.setProperty('--p', String(p));
    els.cursorLabel.textContent = formatValue(which === 'low' ? state.low : state.high);
    els.cursorLabel.classList.add('is-visible');
  }

  /* --------------------------------- lock ---------------------------------- */

  function localScore(question, lower, upper) {
    const answer = Number(question.answer);
    const shownLow = displayValue(lower);
    const shownHigh = displayValue(upper);
    const shownAnswer = displayValue(answer);
    const ratio = shownHigh / shownLow;
    const inside = shownAnswer >= shownLow && shownAnswer <= shownHigh;
    let score = 0;
    if (inside) {
      score = 100 * (1 - Math.log(ratio) / Math.log(question.maxIntervalRatio));
    }
    score = clamp(score, 0, 100);
    const gap = shownAnswer < shownLow ? shownLow - shownAnswer : shownAnswer > shownHigh ? shownAnswer - shownHigh : 0;
    const distance = shownAnswer < shownLow ? shownLow / shownAnswer : shownAnswer > shownHigh ? shownAnswer / shownHigh : 1;
    return {
      answer,
      score: Math.round(score),
      inside,
      ratio,
      gap,
      distance,
      explanation: question.explanation || '',
      funFact: question.funFact || '',
      sourceName: question.source?.name || question.sourceName || '',
      sourceUrl: question.source?.url || question.sourceUrl || '',
      unit: question.unit
    };
  }

  if (typeof window !== 'undefined') {
    window.MarginScoring = Object.freeze({ displayValue, localScore });
  }

  async function lockIn() {
    if (state.locked || !state.q || state.busy) return;
    playSfx('lock');
    state.locked = true;
    state.drag = null;
    state.active = state.active || 'low';
    els.lockBtn.disabled = true;
    els.lockBtn.textContent = 'Measuring…';
    els.resetBtn.disabled = true;
    els.scale.classList.add('is-locked');
    els.ghost.classList.remove('is-visible');
    els.cursorLabel.classList.remove('is-visible');
    els.netHint.textContent = 'Locked. Hold still while the true value lands.';
    els.actionNote.textContent = 'The net is closed.';

    for (const handle of [els.lowHandle, els.highHandle]) {
      handle.classList.add('is-locked');
      handle.setAttribute('aria-disabled', 'true');
      handle.setAttribute('tabindex', '-1');
    }
    for (const bound of [els.lowBound, els.highBound]) bound.disabled = true;

    const started = Date.now();
    let result;
    try {
      if (STATIC_MODE) {
        result = localScore(state.q, state.low, state.high);
      } else {
        result = await getJson(`${API_BASE}/lock`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            mode: state.mode,
            date: state.run.date,
            setId: state.run.setId,
            questionId: state.q.id,
            lower: state.low,
            upper: state.high
          })
        });
      }
      if (!result || typeof result.answer !== 'number') throw new Error('The answer did not arrive. Try again.');
    } catch (error) {
      unlockAfterError(error?.message || 'The answer could not be read. Try again.');
      return;
    }

    const elapsed = Date.now() - started;
    if (!prefersReduced() && elapsed < 500) await delay(500 - elapsed);
    reveal(result);
  }

  function unlockAfterError(message) {
    state.locked = false;
    els.scale.classList.remove('is-locked');
    els.lockBtn.disabled = false;
    els.lockBtn.textContent = 'Lock the net';
    els.resetBtn.disabled = false;
    els.netHint.textContent = 'Drag a handle, tap the line, or focus a handle and use the arrow keys.';
    els.actionNote.textContent = 'The net is open. Try again.';
    for (const handle of [els.lowHandle, els.highHandle]) {
      handle.classList.remove('is-locked');
      handle.setAttribute('tabindex', '0');
      handle.setAttribute('aria-disabled', 'false');
    }
    for (const bound of [els.lowBound, els.highBound]) bound.disabled = false;
    showError(message);
  }

  function reveal(result, { restore = false } = {}) {
    state.revealed = true;
    state.currentResult = result;
    const q = state.q;
    const score = clamp(Math.round(Number(result.score) || 0), 0, 100);
    if (!restore) {
      state.score += score;
      window.QuenblySound?.play(result.inside ? 'correct' : 'wrong');
      state.results.push({
        question: q.question,
        topic: q.topic,
        unit: q.unit,
        lower: state.low,
        upper: state.high,
        answer: result.answer,
        score,
        inside: Boolean(result.inside)
      });
    }
    els.hudScore.textContent = state.score.toLocaleString('en-US');

    const p = pForValue(result.answer);
    els.trueMarker.style.setProperty('--p', String(p));
    els.trueMarker.hidden = false;
    els.trueLabel.textContent = `TRUE ${formatValue(result.answer)}`;
    els.trueLabel.classList.toggle('at-left', p < 0.12);
    els.trueLabel.classList.toggle('at-right', p > 0.88);
    els.trueMarker.classList.toggle('is-inside', Boolean(result.inside));
    els.trueMarker.classList.toggle('is-miss', !result.inside);
    els.band.classList.add(result.inside ? 'is-inside' : 'is-miss');
    els.result.classList.toggle('is-miss', !result.inside);

    if (!result.inside) {
      const answerP = p;
      const lowP = pForValue(Math.min(state.low, state.high));
      const highP = pForValue(Math.max(state.low, state.high));
      const gapStart = result.answer < state.low ? answerP : highP;
      const gapSize = result.answer < state.low ? lowP - answerP : answerP - highP;
      els.gap.style.setProperty('--gap-start', String(gapStart));
      els.gap.style.setProperty('--gap-size', String(Math.max(0, gapSize)));
      requestAnimationFrame(() => requestAnimationFrame(() => els.gap.classList.add('show')));
    } else {
      els.gap.classList.remove('show');
    }

    const ratio = Number(result.ratio) || (state.high / state.low);
    if (result.inside) {
      els.resultReason.textContent = score === 0
        ? `Inside, but ×${formatRatio(ratio)} wide.`
        : `Inside, ×${formatRatio(ratio)} wide.`;
      els.explanation.textContent = score === 0
        ? 'The answer was inside your net, but the net was wider than the scoring scale. A narrower net pays.'
        : (result.explanation || '');
    } else {
      const gap = Number(result.gap) || 0;
      const gapText = withUnit(gap, q.unit);
      const gapCopy = gap === 1 ? gapText.replace(/s$/, '') : gapText;
      els.resultReason.textContent = `Missed the answer by ${gapCopy}.`;
      els.explanation.textContent = result.explanation || '';
    }

    els.roundScore.textContent = '0';
    els.trueAnswer.textContent = withUnit(result.answer, q.unit);
    els.funFact.textContent = result.funFact || '';
    els.funFact.hidden = !result.funFact;
    const sourceName = String(result.sourceName || '').trim();
    const sourceUrl = String(result.sourceUrl || '').trim();
    let sourceHost = '';
    if (/^https?:\/\//i.test(sourceUrl)) {
      try { sourceHost = new URL(sourceUrl).hostname.replace(/^www\./, ''); } catch { sourceHost = ''; }
    }
    els.sourceLine.textContent = sourceName
      ? `Source: ${sourceName}${sourceHost ? ` · ${sourceHost}` : ''}`
      : 'Source: public estimate.';
    els.sourceLine.hidden = false;
    els.nextBtn.textContent = state.index + 1 >= SET_SIZE ? 'See the results →' : 'Next round →';
    els.result.hidden = false;
    els.gameActions.hidden = true;
    els.netHint.textContent = result.inside
      ? 'The truth landed inside the net.'
      : 'The truth landed outside the net. The dotted gap is the miss.';

    saveRun();
    animateRoundScore(score);
    window.setTimeout(() => {
      els.result.scrollIntoView({
        behavior: prefersReduced() ? 'auto' : 'smooth',
        block: 'nearest'
      });
    }, prefersReduced() ? 0 : 180);
  }

  function animateRoundScore(target) {
    window.cancelAnimationFrame(state.scoreAnimation);
    if (prefersReduced() || target <= 0) {
      els.roundScore.textContent = String(target);
      return;
    }
    const start = performance.now();
    const duration = 620;
    const frame = (now) => {
      const progress = clamp((now - start) / duration, 0, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      els.roundScore.textContent = String(Math.round(target * eased));
      if (progress < 1) state.scoreAnimation = requestAnimationFrame(frame);
    };
    state.scoreAnimation = requestAnimationFrame(frame);
  }

  function nextRound() {
    if (!state.revealed) return;
    if (state.index + 1 >= SET_SIZE) {
      finishRun();
      return;
    }
    state.index += 1;
    loadQuestion();
  }

  async function copySummaryResult() {
    const text = window.QuenblyRanks.resultText('margin', state.score);
    if (!els.summaryCopy) return;
    els.summaryCopy.disabled = true;
    try {
      await window.QuenblyRanks.copyText(text);
      els.summaryCopy.textContent = 'Copied';
    } catch (error) {
      els.summaryCopy.textContent = 'Copy failed';
      console.warn('[Margin] copy failed:', error?.message || error);
    }
    window.setTimeout(() => {
      els.summaryCopy.disabled = false;
      els.summaryCopy.textContent = 'Copy result';
    }, 1800);
  }

  function finishRun() {
    state.finished = true;
    state.currentResult = null;
    const total = state.results.reduce((sum, result) => sum + result.score, 0);
    state.score = total;
    const archiveRun = state.mode === 'archive';
    if (state.mode === 'daily' || archiveRun) {
      const date = state.run?.date || state.dailyDate;
      clearSavedRun();
      if (state.mode === 'daily') markDailyDone(date);
      recordDailyResult(date, total);
    }
    els.summaryKicker.classList.toggle('is-daily', state.mode === 'daily');
    els.summaryKicker.textContent = state.mode === 'daily'
      ? `Daily ${formatDate(state.dailyDate || localDateKey())}`
      : archiveRun
        ? `${state.run?.label || 'Archive'} · complete`
        : 'Unlimited run';
    els.summarySub.textContent = `Seven questions. ${total.toLocaleString('en-US')} points.`;
    els.finalScore.textContent = total.toLocaleString('en-US');
    els.summaryVerdict.textContent = window.QuenblyRanks.rankFor('margin', total);
    if (els.summaryCopy) {
      els.summaryCopy.disabled = false;
      els.summaryCopy.textContent = 'Copy result';
    }
    window.QuenblySound?.play('end');

    els.summaryList.replaceChildren();
    state.results.forEach((result, index) => {
      const item = document.createElement('li');
      item.className = `summary-row${result.inside ? '' : ' is-miss'}`;

      const num = document.createElement('span');
      num.className = 'summary-num';
      num.textContent = String(index + 1).padStart(2, '0');

      const copy = document.createElement('div');
      copy.className = 'summary-q';
      copy.textContent = result.question;
      const range = document.createElement('span');
      range.className = 'summary-range';
      range.textContent = `${withUnit(result.lower, result.unit)} – ${withUnit(result.upper, result.unit)}`;
      copy.append(range);

      const values = document.createElement('div');
      values.className = 'summary-values';
      const truth = document.createElement('span');
      truth.className = 'summary-true';
      truth.textContent = formatValue(result.answer);
      const points = document.createElement('span');
      points.className = 'summary-points';
      points.textContent = result.inside ? `+${result.score}` : '0';
      values.append(truth, points);

      item.append(num, copy, values);
      els.summaryList.append(item);
    });

    els.playAgain.hidden = state.mode !== 'unlimited';
    els.hudRound.textContent = '07 / 07';
    els.hudScore.textContent = total.toLocaleString('en-US');
    closeSettings({ focus: false });
    setScreen('summary');
  }

  function setHowPanel(open) {
    if (!els.howPanel || !els.howToggle) return;
    els.howPanel.hidden = !open;
    els.howToggle.setAttribute('aria-expanded', String(open));
  }

  let archiveDays = [];
  let archiveLoaded = false;

  function renderArchive(days = archiveDays) {
    if (!els.archiveList) return;
    const history = readHistory();
    const merged = days.map((day) => {
      const played = history.find((entry) => entry.game === 'margin' && entry.date === day.date);
      return { ...day, played };
    });
    /* A finished run is a played day even when its server Daily file is gone.
       Keep the 28-day archive window, but never hide a local result inside it. */
    const end = Date.parse(`${state.dailyDate || localDateKey()}T00:00:00.000Z`);
    const allowed = new Set();
    for (let offset = 1; Number.isFinite(end) && offset <= 28; offset += 1) {
      allowed.add(new Date(end - offset * 86400000).toISOString().slice(0, 10));
    }
    for (const entry of history) {
      if (entry.game !== 'margin' || !allowed.has(entry.date)) continue;
      if (merged.some((day) => day.date === entry.date)) continue;
      merged.push({ date: entry.date, label: '', played: entry });
    }
    merged.sort((left, right) => String(right.date).localeCompare(String(left.date)));
    els.archiveList.replaceChildren();
    if (els.archiveEmpty) {
      els.archiveEmpty.hidden = merged.length > 0;
      els.archiveEmpty.textContent = 'No past days yet. Your played history lives only in this browser. If you clear site data, it is gone.';
    }
    if (els.archiveCount) {
      els.archiveCount.textContent = merged.length === 1 ? '1 past day' : `${merged.length} past days`;
    }
    merged.forEach((day) => {
      const item = document.createElement('li');
      item.className = `archive-row${day.played ? ' is-played' : ''}`;
      const date = document.createElement('time');
      date.className = 'archive-date';
      date.dateTime = day.date;
      date.textContent = formatShortDate(day.date, { year: true }) || day.date;
      if (day.played) {
        const result = document.createElement('span');
        result.className = 'archive-result';
        result.textContent = day.played.result || `${Number(day.played.score) || 0} pts`;
        item.append(date, result);
      } else {
        const run = document.createElement('button');
        run.type = 'button';
        run.className = 'archive-run';
        run.textContent = 'Run this day';
        run.addEventListener('click', () => startRun('archive', { date: day.date }));
        item.append(date, run);
      }
      els.archiveList.append(item);
    });
  }

  async function openArchive() {
    setHowPanel(false);
    setScreen('archive');
    if (archiveLoaded) {
      renderArchive();
      return;
    }
    if (els.archiveEmpty) {
      els.archiveEmpty.hidden = false;
      els.archiveEmpty.textContent = 'Loading past days…';
    }
    try {
      const payload = await getJson(`${API_BASE}/archive`);
      archiveDays = Array.isArray(payload.days) ? payload.days : [];
      archiveLoaded = true;
      renderArchive();
    } catch (error) {
      if (els.archiveEmpty) {
        els.archiveEmpty.hidden = false;
        els.archiveEmpty.textContent = 'The archive is out of reach. Try again in a moment.';
      }
      console.warn('[Margin] archive load failed:', error.message);
    }
  }

  function showIntro() {
    closeSettings({ focus: false });
    setHowPanel(false);
    setScreen('intro');
    els.hudRound.textContent = '01 / 07';
    els.hudScore.textContent = '0';
    refreshStart();
  }

  /* --------------------------------- events -------------------------------- */

  els.startDaily.addEventListener('click', () => startRun('daily'));
  els.startUnlimited.addEventListener('click', () => startRun('unlimited'));
  els.howToggle?.addEventListener('click', () => {
    setHowPanel(els.howPanel.hidden);
  });
  els.archiveToggle?.addEventListener('click', openArchive);
  els.archiveBack?.addEventListener('click', showIntro);
  els.playAgain.addEventListener('click', () => startRun('unlimited'));
  els.summaryCopy?.addEventListener('click', copySummaryResult);
  els.menuBtn.addEventListener('click', showIntro);
  els.settingsToggle.addEventListener('click', openSettings);
  els.settingsResume.addEventListener('click', () => closeSettings());
  els.settingsHelpToggle.addEventListener('click', toggleSettingsHelp);
  els.settingsQuit.addEventListener('click', quitFromSettings);
  els.settingsLayer.addEventListener('click', (event) => {
    if (event.target === els.settingsLayer) closeSettings();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (els.settingsLayer && !els.settingsLayer.hidden) {
      closeSettings();
    } else if (els.screenArchive && !els.screenArchive.hidden) {
      showIntro();
    }
  });
  els.lockBtn.addEventListener('click', lockIn);
  els.resetBtn.addEventListener('click', resetBounds);
  els.nextBtn.addEventListener('click', nextRound);

  els.lowBound.addEventListener('click', () => focusBound('low'));
  els.highBound.addEventListener('click', () => focusBound('high'));
  els.lowHandle.addEventListener('keydown', (event) => onHandleKeyDown(event, 'low'));
  els.highHandle.addEventListener('keydown', (event) => onHandleKeyDown(event, 'high'));
  els.lowHandle.addEventListener('focus', () => { if (!state.locked) focusBound('low'); });
  els.highHandle.addEventListener('focus', () => { if (!state.locked) focusBound('high'); });

  els.scale.addEventListener('pointerdown', onScalePointerDown);
  els.scale.addEventListener('pointermove', onScalePointerMove);
  els.scale.addEventListener('pointerleave', hideGhost);
  els.scale.addEventListener('pointerup', endDrag);
  els.scale.addEventListener('pointercancel', endDrag);

  window.addEventListener('resize', () => {
    if (els.screenGame.hidden || !state.q) return;
    buildTicks();
    updateScale();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      hideGhost();
      saveRun();
    }
  });
  window.addEventListener('pagehide', saveRun);

  REDUCED.addEventListener?.('change', () => {
    if (prefersReduced()) window.cancelAnimationFrame(state.scoreAnimation);
  });

  setupSound();

  /* ---------------------------------- boot --------------------------------- */

  (async function boot() {
    setupStartTheme();
    if (STATIC_MODE) {
      try {
        await loadStaticData();
        state.dailyDate = state.staticData.date;
      } catch (error) {
        showError(error?.message || 'The bundled questions could not be loaded.');
      }
    } else {
      await loadInfo();
    }
    state.busy = false;
    refreshStart();
    const requestedArchive = new URLSearchParams(window.location.search).get('archive');
    if (requestedArchive && !dailyHistoryEntry(requestedArchive)) {
      await startRun('archive', { date: requestedArchive });
    }
  })();
})();
