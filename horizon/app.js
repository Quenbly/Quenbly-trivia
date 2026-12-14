/* ============================================================================
   Horizon — read the past, draw the future.
   The player drags across the shaded years and can drag back to undo a point.
   The line stays editable until the player presses Lock. Then the real line
   appears and one score is shown. The Oracle host grades in Node.
   ========================================================================== */

(() => {
  'use strict';

  const STATIC_MODE = document.body.dataset.mode === 'static';
  const API_BASE = '/horizon/api';
  const SET_SIZE = 7;
  const BANK_VERSION = 3;
  const RUN_KEY = 'horizon.run.v2';
  const DAILY_KEY = 'horizon.daily.v2';
  const HISTORY_KEY = 'quenbly:history:v1';
  const HISTORY_MAX = 80;
  const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)');

  const $ = (id) => document.getElementById(id);

  const els = {
    startDaily: $('start-daily'),
    startUnlimited: $('start-unlimited'),
    howToggle: $('how-toggle'),
    howPanel: $('how-panel'),
    bootWarning: $('boot-warning'),
    screenIntro: $('screen-intro'),
    screenGame: $('screen-game'),
    screenSummary: $('screen-summary'),
    hudStats: $('hud-stats'),
    hudRound: $('hud-round'),
    hudScore: $('hud-score'),
    hudScoreBlock: document.querySelector('.hud-score'),
    progress: $('progress'),
    progressCaption: $('progress-caption'),
    qKicker: $('q-kicker'),
    gameMode: $('game-mode'),
    questionEyebrow: $('question-eyebrow'),
    question: $('question'),
    context: $('context'),
    chartZone: $('chart-zone'),
    chart: $('chart'),
    chartCaption: $('chart-caption'),
    questionUnit: $('question-unit'),
    chartHint: $('chart-hint'),
    lineState: $('line-state'),
    legendYou: $('legend-you'),
    legendActual: $('legend-actual'),
    actionNote: $('action-note'),
    gameActions: document.querySelector('.game-actions'),
    lockBtn: $('lock-btn'),
    resetBtn: $('reset-btn'),
    result: $('result'),
    roundScore: $('round-score'),
    resultVerdict: $('result-verdict'),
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
    screenArchive: $('screen-archive'),
    archiveList: $('archive-list'),
    archiveEmpty: $('archive-empty'),
    archiveBack: $('archive-back'),
    archiveToggle: $('archive-toggle')
  };

  const state = {
    mode: null,
    run: null,
    questions: [],
    index: 0,
    score: 0,
    results: [],
    current: null,
    currentResult: null,
    drawn: null,
    revealed: false,
    busy: false,
    drag: null,
    staticData: null,
    dailyDate: null,
    finished: false
  };

  /* ------------------------------- utilities ------------------------------- */

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const prefersReduced = () => REDUCED.matches;

  function trim(value, digits = 2) {
    if (!Number.isFinite(value)) return '—';
    return Number(value.toFixed(digits)).toString();
  }

  function formatValue(value) {
    if (!Number.isFinite(value)) return '—';
    const abs = Math.abs(value);
    if (abs >= 1e12) return `${trim(value / 1e12, 2)}T`;
    if (abs >= 1e9) return `${trim(value / 1e9, 2)}B`;
    if (abs >= 1e6) return `${trim(value / 1e6, 2)}M`;
    if (abs >= 1e5) return `${trim(value / 1e3, 0)}k`;
    if (abs >= 1e4) return `${trim(value / 1e3, 1)}k`;
    if (abs >= 1000) return Math.round(value).toLocaleString('en-US');
    if (abs >= 100) return String(Math.round(value));
    if (abs >= 10) return trim(value, 1);
    if (abs >= 1) return trim(value, 2);
    if (abs > 0) return Number(value.toPrecision(2)).toString();
    return '0';
  }

  /* One day key for the whole site. game-day.js reads the zone from the page
     meta tag; the zone database handles summer and winter time. */
  function todayGame() {
    return globalThis.QuenblyDay.todayGame(new Date());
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

  function localDateKey(now = new Date()) {
    return globalThis.QuenblyDay.todayGame(now);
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

  function announce(text) {
    if (!els.srReadout) return;
    els.srReadout.textContent = '';
    window.setTimeout(() => { els.srReadout.textContent = text; }, 20);
  }

  function setNote(text) {
    if (els.actionNote) els.actionNote.textContent = text || '';
  }

  function futureCount() {
    if (!state.current) return 0;
    return Math.max(0, state.current.chart.labels.length - state.current.chart.nowIndex - 1);
  }

  function lineHasPoints(values = state.drawn) {
    return Array.isArray(values) && values.some((value) => Number.isFinite(value));
  }

  function lineComplete(values = state.drawn) {
    const count = futureCount();
    return Array.isArray(values) && values.length === count
      && values.every((value) => Number.isFinite(value));
  }

  function updateLineControls() {
    const complete = lineComplete();
    const active = lineHasPoints();
    if (els.lockBtn) {
      els.lockBtn.disabled = state.revealed || state.busy || !complete;
      els.lockBtn.textContent = state.revealed ? 'Locked' : state.busy ? 'Locking…' : 'Lock the line';
    }
    if (els.resetBtn) els.resetBtn.disabled = state.revealed || state.busy || !active;
    if (els.lineState) {
      els.lineState.textContent = state.revealed ? 'Locked' : state.drag?.active ? 'Drawing' : active ? 'Editable' : 'Empty';
      els.lineState.classList.toggle('is-locked', state.revealed);
    }
    if (els.chartZone) els.chartZone.classList.toggle('is-locked', state.revealed);
    if (els.chartHint) els.chartHint.hidden = state.revealed || active;
  }

  function saveJson(key, value) {
    try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ }
  }

  function readJson(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch { return fallback; }
  }

  function removeKey(key) {
    try { window.localStorage.removeItem(key); } catch { /* ignore */ }
  }

  function readSavedRun() {
    const saved = readJson(RUN_KEY, null);
    if (!saved || saved.version !== 2 || !saved.run) return null;
    if (saved.mode !== 'daily') {
      removeKey(RUN_KEY);
      return null;
    }
    if (!Array.isArray(saved.run.questions) || saved.run.questions.length !== SET_SIZE) return null;
    if (saved.run.bankVersion !== BANK_VERSION) {
      removeKey(RUN_KEY);
      return null;
    }
    if (!Number.isInteger(saved.index) || saved.index < 0 || saved.index >= SET_SIZE) return null;
    if (state.dailyDate && saved.run.date !== state.dailyDate) {
      removeKey(RUN_KEY);
      return null;
    }
    return saved;
  }

  function saveRun() {
    if (!state.run || state.finished || state.mode !== 'daily') return;
    saveJson(RUN_KEY, {
      version: 2,
      mode: state.mode,
      run: state.run,
      index: state.index,
      score: state.score,
      results: state.results,
      currentResult: state.currentResult,
      drawn: state.drawn,
      revealed: state.revealed
    });
  }

  function dailyDone() {
    try { return window.localStorage.getItem(DAILY_KEY) === state.dailyDate; } catch { return false; }
  }

  function lockDaily() {
    if (!state.dailyDate) return;
    try { window.localStorage.setItem(DAILY_KEY, state.dailyDate); } catch { /* ignore */ }
  }

  /* ------------------------------ daily history ---------------------------- */

  /* All four games share this list. Each row is a finished Daily: game, date,
     score and a ready display string. No answers or truth go in here. */
  function readHistory() {
    const list = readJson(HISTORY_KEY, []);
    if (!Array.isArray(list)) return [];
    return list.filter((entry) => (
      entry && typeof entry.game === 'string' && typeof entry.date === 'string'
    ));
  }

  function writeHistory(list) {
    saveJson(HISTORY_KEY, list.slice(0, HISTORY_MAX));
  }

  function recordDailyResult(date, score) {
    if (!date) return null;
    const value = Math.max(0, Math.round(Number(score) || 0));
    const entry = {
      game: 'horizon',
      date,
      score: value,
      result: `${value} pts`,
      at: Date.now()
    };
    const list = readHistory().filter((item) => !(item.game === 'horizon' && item.date === date));
    list.unshift(entry);
    writeHistory(list);
    return entry;
  }

  function completedDaily() {
    const entry = readHistory().find((item) => item.game === 'horizon' && item.date === state.dailyDate);
    if (entry) return entry;
    /* Older players only have the date key. Keep the Daily closed, without a score. */
    if (dailyDone()) return { game: 'horizon', date: state.dailyDate, score: null, result: '—' };
    return null;
  }

  function horizonHistory() {
    return readHistory()
      .filter((entry) => entry.game === 'horizon')
      .sort((left, right) => String(right.date).localeCompare(String(left.date)));
  }

  /* -------------------------------- scoring -------------------------------- */

  function relativeMiss(guess, truth) {
    if (!Number.isFinite(truth) || truth === 0) return guess === truth ? 0 : 1;
    return Math.abs(guess - truth) / Math.abs(truth);
  }

  function scoreForMiss(miss) {
    return Math.round(100 * Math.max(0, 1 - Math.max(0, miss) / 0.30) ** 1.5);
  }

  /* Keep this identical to server/horizon/scoring.mjs. */
  function scoreLocally(question, values) {
    const answer = question.answer;
    const points = values.map((guess, index) => {
      const error = relativeMiss(guess, answer[index]);
      return {
        index,
        guess,
        answer: answer[index],
        score: scoreForMiss(error),
        error,
        gap: Math.abs(guess - answer[index])
      };
    });
    const miss = points.reduce((sum, point) => sum + point.error, 0) / points.length;
    return {
      score: scoreForMiss(miss),
      miss: Number(miss.toFixed(5)),
      answer: [...answer],
      points,
      gap: Number((points.reduce((sum, point) => sum + point.gap, 0) / points.length).toFixed(3)),
      exact: points.every((point) => point.guess === point.answer),
      explanation: question.explanation,
      funFact: question.funFact,
      sourceName: question.source?.name || '',
      sourceUrl: question.source?.url || ''
    };
  }

  /* ------------------------------ data loading ----------------------------- */

  async function loadStatic() {
    if (state.staticData) return state.staticData;
    const response = await fetch('site-data.json', { headers: { accept: 'application/json' } });
    if (!response.ok) throw new Error('The bundled set could not load.');
    state.staticData = await response.json();
    return state.staticData;
  }

  async function loadInfo() {
    if (STATIC_MODE) {
      const data = await loadStatic();
      state.dailyDate = data.date || null;
      return;
    }
    try {
      const response = await fetch(`${API_BASE}/info`, { headers: { accept: 'application/json' } });
      if (!response.ok) throw new Error('info');
      const info = await response.json();
      state.dailyDate = info?.date || todayGame();
    } catch {
      state.dailyDate = todayGame();
      showWarning('The daily set is not reachable. Check the connection and try again.');
    }
  }

  function rememberSet(setId) {
    if (!setId) return;
    const list = readJson('horizon.seenSets.v2', []);
    const seen = Array.isArray(list) ? list.filter((entry) => typeof entry === 'string') : [];
    saveJson('horizon.seenSets.v2', [...seen.filter((entry) => entry !== setId), setId].slice(-200));
  }

  function seenSets() {
    const list = readJson('horizon.seenSets.v2', []);
    return Array.isArray(list) ? list.filter((entry) => typeof entry === 'string') : [];
  }

  /** Drop played ids whose sets are no longer in the server pool. */
  function pruneSeen(poolIds) {
    if (!Array.isArray(poolIds) || !poolIds.length) return;
    const active = new Set(poolIds);
    const kept = seenSets().filter((setId) => active.has(setId));
    saveJson('horizon.seenSets.v2', kept.slice(-200));
  }

  async function fetchRun(mode, archiveDate = '') {
    if (STATIC_MODE) {
      const data = await loadStatic();
      if (mode === 'daily') {
        if (!data.daily?.questions?.length) throw new Error('No daily set is ready.');
        return {
          runId: `${data.date}:${data.daily.id}`,
          mode: 'daily',
          date: data.date,
          setId: data.daily.id,
          bankVersion: BANK_VERSION,
          label: `Daily ${formatShortDate(state.dailyDate || localDateKey())}`,
          source: data.daily.source,
          questions: data.daily.questions
        };
      }
      const blocked = new Set(seenSets());
      const pool = Array.isArray(data.unlimited) ? data.unlimited : [];
      const chosen = pool.find((set) => !blocked.has(set.id)) || pool[0];
      if (!chosen) throw new Error('No Unlimited set is ready.');
      pruneSeen(pool.map((set) => set.id));
      rememberSet(chosen.id);
      return {
        runId: `${data.date}:${chosen.id}`,
        mode: 'unlimited',
        date: data.date,
        setId: chosen.id,
        bankVersion: BANK_VERSION,
        label: 'Unlimited · Mixed',
        source: chosen.source,
        allPlayed: pool.every((set) => blocked.has(set.id)),
        questions: chosen.questions
      };
    }

    const params = new URLSearchParams({ mode });
    if (mode === 'unlimited') {
      const skip = seenSets().join(',');
      if (skip) params.set('skip', skip);
    }
    if (mode === 'archive') params.set('date', archiveDate);
    const response = await fetch(`${API_BASE}/run?${params.toString()}`, { headers: { accept: 'application/json' } });
    if (!response.ok) throw new Error('No set is ready yet. Try again in a moment.');
    const run = await response.json();
    if (mode === 'unlimited') {
      pruneSeen(run.poolIds);
      rememberSet(run.setId);
    }
    return run;
  }

  async function lockPrediction(question, values) {
    if (STATIC_MODE) return scoreLocally(question, values);
    const response = await fetch(`${API_BASE}/lock`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        mode: state.mode,
        date: state.run.date,
        setId: state.run.setId,
        questionId: question.id,
        values
      })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'The line could not be scored.');
    return {
      ...data,
      sourceName: data.sourceName || '',
      sourceUrl: data.sourceUrl || ''
    };
  }

  /* --------------------------------- chart --------------------------------- */

  const SVG_NS = 'http://www.w3.org/2000/svg';
  let W = 380;
  let H = 310;
  const PAD = { left: 48, right: 22, top: 26, bottom: 40 };

  /* Keep the phone chart at its established 380×310 shape. On desktop the
     chart box is wider and capped in height, so the viewBox follows the box
     and the drawing stays sharp instead of stretching. */
  function updateChartGeometry() {
    const rect = els.chartZone.getBoundingClientRect();
    if (!rect.width) return;
    const desktop = window.matchMedia('(min-width: 900px)').matches;
    W = Math.max(320, Math.round(rect.width));
    H = desktop
      ? Math.max(240, Math.round(rect.height))
      : Math.round((W * 310) / 380);
    els.chart.setAttribute('viewBox', `0 0 ${W} ${H}`);
  }

  function svgEl(tag, attrs = {}, text = '') {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, String(value));
    if (text) node.textContent = text;
    return node;
  }

  function niceAxisStep(span) {
    const rough = span / 5;
    const power = 10 ** Math.floor(Math.log10(rough));
    const scaled = rough / power;
    const factor = scaled < 1.5 ? 1 : scaled < 3.5 ? 2 : scaled < 7.5 ? 5 : 10;
    return factor * power;
  }

  /* ------------------------------- axis range ------------------------------ */

  /* One domain per question and state. The chart, the pointer mapping and the
     dev check all come through here, so they always agree. */
  const AXIS_CACHE = new Map();

  function finiteValues(list) {
    return Array.isArray(list) ? list.filter((value) => Number.isFinite(Number(value))).map(Number) : [];
  }

  function plottedValues(question) {
    return finiteValues(question.chart?.values);
  }

  function truthValues(question, { useResult = true } = {}) {
    const result = useResult ? state.currentResult : null;
    if (Array.isArray(result?.answer) && result.answer.length) return finiteValues(result.answer);
    const values = Array.isArray(question.chart?.values) ? question.chart.values : [];
    const nowIndex = Number(question.chart?.nowIndex);
    const future = values
      .map((value, index) => (index > nowIndex && Number.isFinite(Number(value)) ? Number(value) : null))
      .filter((value) => value !== null);
    if (future.length) return future;
    return finiteValues(question.answer);
  }

  function axisDomain(question, { reveal = false, fresh = false, useResult = true } = {}) {
    const key = `${question.id}:${reveal ? 'reveal' : 'draw'}`;
    if (!fresh && AXIS_CACHE.has(key)) return AXIS_CACHE.get(key);

    /* Keep the drawing axis when it already holds the answer off-centre. This
       stops the scale jumping under the player's line at lock. */
    if (!fresh && reveal && AXIS_CACHE.has(`${question.id}:draw`)) {
      const drawn = AXIS_CACHE.get(`${question.id}:draw`);
      const answer = truthValues(question, { useResult });
      const center = answer.length ? answer.reduce((sum, value) => sum + value, 0) / answer.length : null;
      const inside = !answer.length || answer.every((value) => value > drawn.min && value < drawn.max);
      const position = Number.isFinite(center) ? (center - drawn.min) / (drawn.max - drawn.min) : 0.5;
      if (inside && (position <= 0.44 || position >= 0.56)) return drawn;
    }

    const points = plottedValues(question);
    const truth = truthValues(question, { useResult });
    /* At reveal the axis must hold the player's line too, or the line clips. */
    const drawn = reveal ? finiteValues(state.drawn) : [];
    const all = [...points, ...(reveal ? truth : []), ...drawn];
    const dataMin = all.length ? Math.min(...all) : 0;
    const dataMax = all.length ? Math.max(...all) : 1;
    const gap = dataMax - dataMin || Math.abs(dataMax) * 0.1 || 1;
    const truthCenter = truth.length
      ? truth.reduce((sum, value) => sum + value, 0) / truth.length
      : null;

    let low = dataMin - gap * 0.05;
    let high = dataMax + gap * 0.5;
    let settled = false;
    for (let attempt = 0; attempt < 80; attempt += 1) {
      /* Use the gap between the points, never the point values. */
      const u1 = 0.05 + Math.random() * 0.25;
      const u2 = 0.05 + Math.random() * 0.25;
      low = dataMin - gap * u1;
      high = dataMax + gap * u2;
      if (!(high > low)) continue;
      if (truth.length && truth.some((value) => value <= low || value >= high)) continue;
      if (Number.isFinite(truthCenter)) {
        const position = (truthCenter - low) / (high - low);
        if (position > 0.44 && position < 0.56) continue;
      }
      settled = true;
      break;
    }
    if (!settled && Number.isFinite(truthCenter)) {
      /* Deterministic last resort: keep the truth at 65% of the axis. */
      const span = Math.max(gap * 1.2, 1);
      low = truthCenter - span * 0.65;
      high = truthCenter + span * 0.35;
      if (dataMin < low) low = dataMin - gap * 0.05;
      if (dataMax > high) high = dataMax + gap * 0.05;
    }

    const domain = { min: low, max: high, dataMin, dataMax, gap };
    if (!fresh) AXIS_CACHE.set(key, domain);
    return domain;
  }

  function shortUnit(question) {
    const raw = String(question.unit || question.chart?.unit || '').trim();
    if (!raw) return '';
    const text = raw.toLowerCase();
    const has = (...words) => words.some((word) => text.includes(word));
    /* A short, readable axis label. Prefer the unit's meaning over a cut word. */
    if (has('%', 'percent', 'share')) return '%';
    if (has('per 1,000', 'per 1000')) return 'per 1,000';
    if (has('per 100')) return 'per 100';
    if (has('kg per hectare', 'kg/ha')) return 'kg/ha';
    if (has('zettabyte')) return 'ZB';
    if (has('ppm', 'carbon dioxide')) return 'ppm';
    if (has('°c', 'celsius', 'temperature')) return '°C';
    if (has('gw', 'gigawatt')) return 'GW';
    if (has('km²')) return 'km²';
    if (has('trillion')) return 'trillion';
    if (has('billion')) return 'billion';
    if (has('million')) return 'million';
    if (has('usd', 'dollar')) return '$';
    if (has('year')) return 'years';
    if (has('index', '2014–16')) return 'index';
    if (has('application')) return 'count';
    if (has('passenger')) return 'passengers';
    if (has('people', 'population')) return 'people';
    if (has('car')) return 'cars';
    if (has('patent')) return 'patents';
    const first = raw.split(/[\s(]/)[0];
    return first.length <= 10 ? first : `${first.slice(0, 9)}…`;
  }

  function chartGeometry(question, { reveal = false } = {}) {
    const labels = question.chart.labels;
    const nowIndex = question.chart.nowIndex;
    const count = labels.length;
    const innerW = W - PAD.left - PAD.right;
    const innerH = H - PAD.top - PAD.bottom;
    const domain = axisDomain(question, { reveal });
    const min = domain.min;
    const max = domain.max;
    const span = max - min || 1;
    return {
      labels,
      nowIndex,
      count,
      innerW,
      innerH,
      min,
      max,
      xFor: (index) => PAD.left + (count === 1 ? innerW / 2 : (innerW * index) / (count - 1)),
      yFor: (value) => PAD.top + innerH - ((clamp(value, min, max) - min) / span) * innerH,
      valueFor: (y) => min + ((PAD.top + innerH - clamp(y, PAD.top, PAD.top + innerH)) / innerH) * span
    };
  }

  function futureIndexFromX(x, geo) {
    const step = geo.innerW / Math.max(geo.count - 1, 1);
    const raw = Math.round((x - PAD.left) / step);
    return clamp(raw, geo.nowIndex + 1, geo.count - 1);
  }

  function renderChart({ reveal = false } = {}) {
    const question = state.current;
    if (!question) return;
    updateChartGeometry();
    const geo = chartGeometry(question, { reveal });
    const values = question.chart.values;
    /* Draw into a group inside the existing chart SVG. A nested SVG gets its
       own viewport, which shrinks the plot and skews pointer coordinates. */
    const svg = svgEl('g');
    els.chart.setAttribute('aria-label', `${question.question} The chart shows ${values.length} years up to ${geo.labels[geo.nowIndex]}, then empty years to draw.`);

    const defs = svgEl('defs');
    const gradient = svgEl('linearGradient', { id: 'lineGradient', x1: '0', x2: '1' });
    gradient.appendChild(svgEl('stop', { offset: '0%', 'stop-color': '#2EE6D6' }));
    gradient.appendChild(svgEl('stop', { offset: '100%', 'stop-color': '#4D7CFF' }));
    defs.appendChild(gradient);
    svg.appendChild(defs);

    /* future tint */
    const futureX = geo.xFor(geo.nowIndex);
    svg.appendChild(svgEl('rect', {
      class: 'future-tint',
      x: futureX,
      y: PAD.top,
      width: W - PAD.right - futureX,
      height: geo.innerH,
      rx: 10
    }));
    svg.appendChild(svgEl('line', {
      class: 'future-tint-line',
      x1: futureX, x2: futureX + (W - PAD.right - futureX) / 2,
      y1: PAD.top + geo.innerH - 8, y2: PAD.top + geo.innerH - 8
    }));

    /* grid + y labels, on friendly steps that match the rounded axis */
    const axisStep = niceAxisStep(geo.max - geo.min);
    const intervals = Math.max(1, Math.round((geo.max - geo.min) / axisStep));
    const labelEvery = Math.max(1, Math.ceil(intervals / 5));
    const tickIndexes = [];
    for (let tick = 0; tick <= intervals; tick += labelEvery) tickIndexes.push(tick);
    if (tickIndexes[tickIndexes.length - 1] !== intervals) tickIndexes.push(intervals);
    for (const tick of tickIndexes) {
      const value = tick === intervals ? geo.max : geo.min + tick * axisStep;
      const y = geo.yFor(value);
      svg.appendChild(svgEl('line', { class: 'grid-line', x1: PAD.left, x2: W - PAD.right, y1: y, y2: y }));
      svg.appendChild(svgEl('text', {
        class: 'axis-label', x: PAD.left - 7, y: y + 3.5, 'text-anchor': 'end'
      }, formatValue(value)));
    }

    /* Short unit above the y axis, so the scale reads without the pill. */
    const axisUnit = shortUnit(question);
    if (axisUnit) {
      svg.appendChild(svgEl('text', {
        class: 'axis-unit', x: PAD.left, y: PAD.top - 9, 'text-anchor': 'start'
      }, axisUnit));
    }

    /* year labels */
    const every = geo.innerW / Math.max(geo.count - 1, 1) >= 54 ? 1 : 2;
    geo.labels.forEach((label, index) => {
      const last = geo.count - 1;
      if (index !== last && index % every !== 0) return;
      if (index !== last && last - index < every) return;
      const anchor = index === 0 ? 'start' : index === last ? 'end' : 'middle';
      svg.appendChild(svgEl('text', {
        class: 'axis-label',
        x: geo.xFor(index),
        y: H - 12,
        'text-anchor': anchor
      }, label));
    });

    /* now marker */
    svg.appendChild(svgEl('line', {
      class: 'now-line',
      x1: futureX, x2: futureX,
      y1: PAD.top, y2: PAD.top + geo.innerH
    }));
    svg.appendChild(svgEl('text', {
      class: 'now-label',
      x: futureX - 6,
      y: PAD.top + 10,
      'text-anchor': 'end'
    }, 'NOW'));

    /* A quiet hint inside the empty future years, before the first stroke. */
    if (!lineHasPoints() && !reveal) {
      const tipX = futureX + (W - PAD.right - futureX) / 2;
      const tipY = PAD.top + geo.innerH / 2;
      const tip = svgEl('text', {
        class: 'chart-empty-tip',
        x: tipX,
        y: tipY,
        'text-anchor': 'middle'
      });
      tip.appendChild(svgEl('tspan', { x: tipX, dy: -1 }, 'Draw the line '));
      tip.appendChild(svgEl('tspan', { x: tipX, dy: 11 }, 'here'));
      svg.appendChild(tip);
    }

    /* known line and dots */
    const known = [];
    for (let index = 0; index <= geo.nowIndex; index += 1) {
      if (Number.isFinite(values[index])) known.push({ index, value: values[index] });
    }
    if (known.length > 1) {
      svg.appendChild(svgEl('path', {
        class: 'known-line',
        d: `M${known.map((point) => `${geo.xFor(point.index).toFixed(1)} ${geo.yFor(point.value).toFixed(1)}`).join(' L')}`
      }));
    }
    for (const point of known) {
      svg.appendChild(svgEl('circle', {
        class: 'known-dot',
        cx: geo.xFor(point.index),
        cy: geo.yFor(point.value),
        r: 4.4
      }));
    }

    const futureCount = geo.count - geo.nowIndex - 1;

    if (reveal) {
      const actual = state.currentResult?.answer || [];
      if (actual.length) {
        const points = actual.map((value, index) => ({
          index: geo.nowIndex + 1 + index,
          value: Number(value)
        }));
        const start = known[known.length - 1];
        const pathPoints = start ? [start, ...points] : points;
        svg.appendChild(svgEl('path', {
          class: 'actual-line',
          d: `M${pathPoints.map((point) => `${geo.xFor(point.index).toFixed(1)} ${geo.yFor(point.value).toFixed(1)}`).join(' L')}`
        }));
        for (const point of points) {
          svg.appendChild(svgEl('circle', {
            class: 'actual-dot',
            cx: geo.xFor(point.index),
            cy: geo.yFor(point.value),
            r: 4.4
          }));
        }
      }
    }

    /* The player line. Empty years split the path, so an undo reads as a real
       gap rather than a line drawn through a year the player removed. */
    if (lineHasPoints()) {
      const start = known[known.length - 1];
      let segment = start ? [start] : [];
      const drawnPoints = [];
      const flush = () => {
        if (segment.length > 1) {
          svg.appendChild(svgEl('path', {
            class: 'future-line',
            d: `M${segment.map((point) => `${geo.xFor(point.index).toFixed(1)} ${geo.yFor(point.value).toFixed(1)}`).join(' L')}`
          }));
        }
      };
      state.drawn.forEach((value, index) => {
        if (Number.isFinite(value)) {
          const point = { index: geo.nowIndex + 1 + index, value, future: true };
          segment.push(point);
          drawnPoints.push(point);
        } else {
          flush();
          segment = [];
        }
      });
      flush();
      for (const point of drawnPoints) {
        svg.appendChild(svgEl('circle', {
          class: 'future-dot',
          cx: geo.xFor(point.index),
          cy: geo.yFor(point.value),
          r: point.index === geo.count - 1 && reveal ? 7 : 4.8
        }));
      }
      if (reveal && drawnPoints.length) {
        const last = drawnPoints[drawnPoints.length - 1];
        svg.appendChild(svgEl('circle', {
          class: 'end-glow',
          cx: geo.xFor(last.index),
          cy: geo.yFor(last.value),
          r: 16
        }));
      }
    }

    /* the finger position */
    if (state.drag?.active && Number.isFinite(state.drag.lastValue)) {
      const index = geo.nowIndex + 1 + state.drag.lastIndex;
      svg.appendChild(svgEl('circle', {
        class: 'touch-dot',
        cx: geo.xFor(index),
        cy: geo.yFor(state.drag.lastValue),
        r: 5
      }));
    }

    els.chart.replaceChildren(svg);
    if (reveal) {
      els.chartCaption.textContent = 'Line locked · actual line shown';
    } else if (lineHasPoints()) {
      const placed = state.drawn.filter((value) => Number.isFinite(value)).length;
      els.chartCaption.textContent = `Editable · ${placed}/${futureCount} years · drag back`;
    } else {
      els.chartCaption.textContent = `Draw ${geo.labels[geo.nowIndex + 1]} to ${geo.labels[geo.count - 1]} · ${futureCount} points`;
    }
    updateLineControls();
  }

  /* -------------------------------- drawing -------------------------------- */

  function chartPoint(event) {
    const rect = els.chart.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * W;
    const y = ((event.clientY - rect.top) / rect.height) * H;
    return { x, y };
  }

  function startDrawing(event) {
    if (state.revealed || state.busy || !state.current || event.button > 0) return;
    const geo = chartGeometry(state.current);
    const point = chartPoint(event);
    if (point.x < geo.xFor(geo.nowIndex) - 12) {
      setNote('Start inside the shaded years on the right.');
      return;
    }
    if (point.y < PAD.top - 6 || point.y > PAD.top + geo.innerH + 6) return;
    event.preventDefault();
    try { els.chartZone.setPointerCapture(event.pointerId); } catch { /* ignore */ }

    const count = geo.count - geo.nowIndex - 1;
    const startIndex = clamp(futureIndexFromX(point.x, geo) - geo.nowIndex - 1, 0, count - 1);
    const before = Array.from({ length: count }, (_, index) => (
      Number.isFinite(state.drawn?.[index]) ? state.drawn[index] : null
    ));
    const next = [...before];
    for (let index = startIndex; index < count; index += 1) next[index] = null;
    const value = geo.valueFor(point.y);
    next[startIndex] = value;

    state.drawn = next;
    state.drag = {
      active: true,
      pointerId: event.pointerId,
      startX: point.x,
      startY: point.y,
      startedAt: Date.now(),
      moved: false,
      lastIndex: startIndex,
      lastValue: value,
      before
    };
    els.chartHint.hidden = true;
    setNote('Drag to place each year. Drag back to undo.');
    renderChart();
  }

  function moveDrawing(event) {
    const drag = state.drag;
    if (!drag?.active || !state.current) return;
    event.preventDefault();
    const geo = chartGeometry(state.current);
    const point = chartPoint(event);
    if (Math.hypot(point.x - drag.startX, point.y - drag.startY) > 5) drag.moved = true;
    const count = geo.count - geo.nowIndex - 1;
    const target = clamp(futureIndexFromX(point.x, geo) - geo.nowIndex - 1, 0, count - 1);
    const value = geo.valueFor(point.y);

    if (target === drag.lastIndex) {
      state.drawn[target] = value;
    } else if (target > drag.lastIndex) {
      const fromIndex = drag.lastIndex;
      const fromValue = state.drawn[fromIndex] ?? value;
      for (let index = fromIndex + 1; index <= target; index += 1) {
        const ratio = (index - fromIndex) / (target - fromIndex);
        state.drawn[index] = fromValue + (value - fromValue) * ratio;
      }
    } else {
      for (let index = target + 1; index < count; index += 1) state.drawn[index] = null;
      state.drawn[target] = value;
    }

    drag.lastIndex = target;
    drag.lastValue = value;
    renderChart();
  }

  function endDrawing(event) {
    const drag = state.drag;
    if (!drag?.active) return;
    state.drag = null;
    try { els.chartZone.releasePointerCapture(event.pointerId); } catch { /* ignore */ }

    const quickTap = !drag.moved && Date.now() - drag.startedAt < 220;
    if (quickTap) {
      state.drawn = drag.before.some((value) => Number.isFinite(value)) ? [...drag.before] : null;
      renderChart();
      setNote(state.drawn ? 'Line unchanged. Drag to adjust it.' : 'Draw, drag back to undo, then lock.');
      saveRun();
      return;
    }

    if (Array.isArray(state.drawn)) {
      state.drawn = state.drawn.map((value) => (Number.isFinite(value) ? Number(value.toFixed(4)) : null));
    }
    if (lineComplete()) {
      setNote('Line ready. Press Lock the line to score it.');
    } else if (lineHasPoints()) {
      setNote(`Draw all ${futureCount()} years, or drag back to redo.`);
    } else {
      setNote('Press and drag across the shaded years to draw your line.');
    }
    renderChart();
    saveRun();
  }

  /* ------------------------------- rendering ------------------------------- */

  function showScreen(name) {
    document.body.dataset.screen = name;
    els.screenIntro.hidden = name !== 'intro';
    els.screenGame.hidden = name !== 'game';
    els.screenSummary.hidden = name !== 'summary';
    if (els.screenArchive) els.screenArchive.hidden = true;
    if (els.hudStats) els.hudStats.hidden = name === 'intro';
    window.scrollTo({ top: 0, behavior: prefersReduced() ? 'auto' : 'smooth' });
  }

  function updateHud() {
    const completed = state.results.filter(Boolean).length;
    if (els.hudRound) els.hudRound.textContent = `${String(state.index + 1).padStart(2, '0')} / ${String(SET_SIZE).padStart(2, '0')}`;
    if (els.hudScore) els.hudScore.textContent = String(state.score);
    if (els.progress) {
      els.progress.replaceChildren(...Array.from({ length: SET_SIZE }, (_, index) => {
        const segment = document.createElement('span');
        segment.className = 'round-dot';
        if (index < completed) segment.classList.add('is-done');
        else if (index === state.index && !state.revealed) segment.classList.add('is-active');
        return segment;
      }));
    }
    if (els.progressCaption) {
      els.progressCaption.textContent = `${SET_SIZE} rounds`;
    }
  }

  function renderQuestion() {
    const question = state.questions[state.index];
    state.current = question;
    state.revealed = false;
    if (els.hudScoreBlock) {
      els.hudScoreBlock.classList.remove('is-muted');
      els.hudScoreBlock.removeAttribute('aria-hidden');
    }
    state.currentResult = null;
    state.drawn = null;
    state.drag = null;

    els.question.textContent = question.question;
    const unitLine = question.unitLabel || question.chart?.unit || question.unit || '';
    els.questionUnit.textContent = unitLine;
    els.questionUnit.hidden = !unitLine;
    els.context.textContent = question.context;
    els.qKicker.textContent = `Round ${state.index + 1} of ${SET_SIZE}`;
    const isDaily = state.mode === 'daily' && Boolean(state.run?.date);
    const isArchive = state.mode === 'archive' && Boolean(state.run?.date);
    els.gameMode.textContent = isDaily
      ? `Daily ${formatShortDate(state.dailyDate || localDateKey())}`
      : isArchive
        ? `${formatShortDate(state.run.date, { year: true })} · Archive`
        : 'Unlimited';
    els.gameMode.classList.toggle('is-daily', isDaily);
    els.questionEyebrow.textContent = `Level ${question.level} · ${question.difficulty === 1 ? 'Easy' : question.difficulty === 2 ? 'Medium' : 'Hard'}`;
    els.result.hidden = true;
    els.gameActions.hidden = false;
    els.chartHint.hidden = false;
    els.legendYou.hidden = true;
    els.legendActual.hidden = true;
    els.nextBtn.disabled = false;
    setNote(state.allPlayed
      ? 'You have played every available set. Repeats are on. A new day adds 20 sets.'
      : 'Draw, drag back to undo, then lock.');

    showScreen('game');
    renderChart();
    updateHud();
    announce(`Round ${state.index + 1} of ${SET_SIZE}. ${question.question}`);
  }

  function verdictFor(score) {
    if (score >= 92) return 'Dead on';
    if (score >= 78) return 'Sharp line';
    if (score >= 58) return 'Good read';
    if (score >= 35) return 'Close';
    return 'Wide';
  }

  function renderResult(result) {
    state.revealed = true;
    state.currentResult = result;
    if (els.hudScoreBlock) {
      els.hudScoreBlock.classList.add('is-muted');
      els.hudScoreBlock.setAttribute('aria-hidden', 'true');
    }
    const score = Number(result.score) || 0;
    window.QuenblySound?.play(score >= 50 ? 'correct' : 'wrong');
    state.results[state.index] = {
      score,
      question: state.current.question,
      kind: `Level ${state.current.level}`,
      guess: [...(state.drawn || [])]
    };

    els.result.hidden = false;
    els.gameActions.hidden = true;
    els.roundScore.textContent = String(score);
    els.resultVerdict.textContent = result.verdict || verdictFor(score);
    els.legendYou.hidden = false;
    els.legendActual.hidden = false;
    els.chartHint.hidden = true;

    els.explanation.textContent = result.explanation || '';
    els.funFact.textContent = result.funFact || '';
    const sourceName = String(result.sourceName || '');
    if (sourceName) {
      els.sourceLine.hidden = false;
      els.sourceLine.replaceChildren('Data: ');
      if (result.sourceUrl) {
        const link = document.createElement('a');
        link.href = result.sourceUrl;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = sourceName;
        els.sourceLine.appendChild(link);
      } else {
        els.sourceLine.append(sourceName);
      }
    } else {
      els.sourceLine.hidden = true;
    }

    renderChart({ reveal: true });
    updateHud();
    saveRun();

    const last = state.index >= SET_SIZE - 1;
    els.nextBtn.textContent = last ? 'See the summary' : 'Next round';
    setNote('Line locked. One score, and the actual line in pink.');
    announce(`Round score ${score} out of 100. ${result.explanation || ''}`);
    setTimeout(() => els.result.scrollIntoView({ block: 'start', behavior: prefersReduced() ? 'auto' : 'smooth' }), 80);
  }

  async function revealLine() {
    if (state.revealed || state.busy || !state.current) return;
    if (!lineComplete()) {
      setNote(`Draw all ${futureCount()} years first, then lock the line.`);
      updateLineControls();
      return;
    }
    playSfx('lock');
    state.busy = true;
    updateLineControls();
    setNote('Locking your line…');
    try {
      const result = await lockPrediction(state.current, [...state.drawn]);
      state.score += Number(result.score) || 0;
      renderResult(result);
      saveRun();
    } catch (error) {
      setNote(String(error?.message || 'The line could not be scored. Try again.'));
    } finally {
      state.busy = false;
      updateLineControls();
    }
  }

  function clearLine() {
    if (state.revealed || !state.current) return;
    state.drawn = null;
    setNote('Line cleared. Draw again from any year.');
    renderChart();
    saveRun();
  }

  function startRun(run) {
    state.mode = run.mode;
    state.run = run;
    state.questions = Array.isArray(run.questions) ? run.questions : [];
    state.index = 0;
    state.score = 0;
    state.results = [];
    state.finished = false;
    state.revealed = false;
    state.currentResult = null;
    state.drawn = null;
    state.allPlayed = Boolean(run.allPlayed);
    if (state.questions.length !== SET_SIZE) {
      setNote('This set is incomplete. Try again.');
      return;
    }
    saveRun();
    renderQuestion();
  }

  function resumeRun(saved) {
    state.mode = saved.mode;
    state.run = saved.run;
    state.questions = saved.run.questions;
    state.index = clamp(Number(saved.index) || 0, 0, SET_SIZE - 1);
    state.score = Number(saved.score) || 0;
    state.results = Array.isArray(saved.results) ? saved.results : [];
    state.finished = false;
    renderQuestion();
    if (Array.isArray(saved.drawn)) {
      state.drawn = saved.drawn.map((value) => (Number.isFinite(value) ? Number(value) : null));
      if (saved.revealed && saved.currentResult) {
        renderResult(saved.currentResult);
      } else {
        renderChart();
        setNote(lineComplete() ? 'Line ready. Press Lock the line to score it.' : 'Line restored. Keep editing, then lock it.');
      }
    }
    announce(`Run resumed. Round ${state.index + 1} of ${SET_SIZE}.`);
  }

  async function copySummaryResult() {
    const text = window.QuenblyRanks.resultText('horizon', state.score);
    if (!els.summaryCopy) return;
    els.summaryCopy.disabled = true;
    try {
      await window.QuenblyRanks.copyText(text);
      els.summaryCopy.textContent = 'Copied';
    } catch (error) {
      els.summaryCopy.textContent = 'Copy failed';
      console.warn('[Horizon] copy failed:', error?.message || error);
    }
    window.setTimeout(() => {
      els.summaryCopy.disabled = false;
      els.summaryCopy.textContent = 'Copy result';
    }, 1800);
  }

  function renderSummary() {
    state.finished = true;
    closeSettings({ focus: false });
    const archiveRun = state.mode === 'archive';
    if (state.mode === 'daily' || archiveRun) {
      if (state.mode === 'daily') lockDaily();
      removeKey(RUN_KEY);
    }
    showScreen('summary');

    const total = state.results.reduce((sum, entry) => sum + (Number(entry?.score) || 0), 0);
    state.score = total;
    if (state.mode === 'daily' || archiveRun) {
      recordDailyResult(state.run?.date || state.dailyDate, total);
    }
    els.finalScore.textContent = String(total);
    const percent = Math.round((total / (SET_SIZE * 100)) * 100);
    els.summaryKicker.classList.toggle('is-daily', state.mode === 'daily');
    els.summaryKicker.textContent = state.mode === 'daily'
      ? `Daily ${formatShortDate(state.dailyDate || localDateKey())} · complete`
      : archiveRun
        ? `${state.run?.label || 'Archive'} · complete`
        : 'Unlimited complete';
    els.summarySub.textContent = state.mode === 'daily'
      ? `Seven rounds, one score each. ${percent}% overall. A new daily arrives tomorrow.`
      : archiveRun
        ? `Seven rounds from the archive. ${percent}% overall. This day is now played.`
        : `Seven futures drawn. ${percent}% overall. Start another set when you like.`;
    els.summaryVerdict.textContent = window.QuenblyRanks.rankFor('horizon', total);
    if (els.summaryCopy) {
      els.summaryCopy.disabled = false;
      els.summaryCopy.textContent = 'Copy result';
    }
    window.QuenblySound?.play('end');

    els.summaryList.replaceChildren(...state.results.map((entry, index) => {
      const item = document.createElement('li');
      item.className = 'summary-row';
      const num = document.createElement('span');
      num.className = 'summary-num';
      num.textContent = String(index + 1).padStart(2, '0');
      const kind = document.createElement('span');
      kind.className = 'summary-kind';
      kind.textContent = `Round ${index + 1} · ${entry?.kind || 'Level'}`;
      const score = document.createElement('span');
      score.className = 'summary-score';
      score.textContent = String(entry?.score ?? 0);
      item.append(num, kind, score);
      return item;
    }));

    els.playAgain.hidden = archiveRun;
    els.playAgain.textContent = state.mode === 'daily' ? 'Play unlimited' : 'Play another set';
    updateHud();
  }

  /* --------------------------------- actions -------------------------------- */

  function showWarning(message) {
    if (!els.bootWarning) return;
    els.bootWarning.textContent = message;
    els.bootWarning.hidden = false;
  }

  async function begin(mode, { date = '' } = {}) {
    if (state.busy) return;
    if (mode === 'daily' && completedDaily()) return;
    if (mode === 'archive' && horizonHistory().some((entry) => entry.date === date)) return;
    const saved = readSavedRun();
    if (saved && mode === 'daily') {
      resumeRun(saved);
      return;
    }
    if (mode === 'daily' && dailyDone()) return;

    state.busy = true;
    setNote('');
    els.bootWarning.hidden = true;
    try {
      const run = await fetchRun(mode, date);
      startRun(run);
    } catch (error) {
      showWarning(String(error?.message || 'Horizon could not start. Try again.'));
      announce(els.bootWarning.textContent);
    } finally {
      state.busy = false;
      if (document.body.dataset.screen === 'game') updateLineControls();
      refreshStart();
    }
  }

  function nextRound() {
    if (!state.revealed) return;
    if (state.index >= SET_SIZE - 1) {
      renderSummary();
      return;
    }
    state.index += 1;
    saveRun();
    renderQuestion();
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
    const completed = completedDaily();
    const done = Boolean(completed);
    /* A finished Daily always wins over a stale saved run. */
    const active = Boolean(saved) && !done;
    const dailyMeta = els.startDaily.querySelector('.menu-mode-meta');

    if (active) {
      els.startDaily.disabled = false;
      els.startUnlimited.disabled = false;
      els.startDaily.classList.add('is-continue');
      els.startDaily.querySelector('.mode-btn-label').textContent = 'Continue Run';
      if (dailyMeta) {
        dailyMeta.hidden = false;
        dailyMeta.textContent = `Round ${clamp(Number(saved.index) || 0, 0, SET_SIZE - 1) + 1} out of ${SET_SIZE}`;
      }
      els.startUnlimited.querySelector('.mode-btn-label').textContent = 'Unlimited';
      els.startDaily.title = 'Continue your saved Daily run.';
      els.startUnlimited.title = 'Play a new unlimited set.';
      return;
    }

    els.startDaily.disabled = done;
    els.startUnlimited.disabled = false;
    els.startDaily.classList.remove('is-continue');
    els.startDaily.classList.toggle('is-completed', done);
    els.startDaily.querySelector('.mode-btn-label').textContent = done ? 'Daily Completed' : "Play Today's";
    if (dailyMeta) {
      dailyMeta.textContent = done ? `Result · ${completed?.result || '—'}` : '';
      dailyMeta.hidden = !done;
    }
    els.startUnlimited.querySelector('.mode-btn-label').textContent = 'Unlimited';
    els.startDaily.title = done ? "Today's Daily is complete. A new daily arrives tomorrow." : "Play today's daily set.";
    els.startUnlimited.title = 'Play a new unlimited set.';
  }

  function showIntro() {
    closeSettings({ focus: false });
    els.howPanel.hidden = true;
    els.howToggle.setAttribute('aria-expanded', 'false');
    showScreen('intro');
    refreshStart();
  }

  let archiveDays = [];
  let archiveLoaded = false;

  function renderArchive(days = archiveDays) {
    if (!els.archiveList) return;
    const history = horizonHistory();
    const merged = days.map((day) => ({
      ...day,
      played: history.find((entry) => entry.date === day.date)
    }));
    els.archiveList.replaceChildren(...merged.map((day) => {
      const item = document.createElement('li');
      item.className = `archive-row${day.played ? ' is-played' : ''}`;
      const date = document.createElement('span');
      date.className = 'archive-date';
      date.textContent = formatShortDate(day.date, { year: true });
      if (day.played) {
        const result = document.createElement('span');
        result.className = 'archive-result';
        result.textContent = day.played.result || '—';
        item.append(date, result);
      } else {
        const run = document.createElement('button');
        run.type = 'button';
        run.className = 'archive-run';
        run.textContent = 'Run this day';
        run.addEventListener('click', () => begin('archive', { date: day.date }));
        item.append(date, run);
      }
      return item;
    }));
    if (els.archiveEmpty) {
      els.archiveEmpty.hidden = merged.length > 0;
      els.archiveEmpty.textContent = 'No past days yet. Your played history lives only in this browser. If you clear site data, it is gone.';
    }
  }

  async function openArchive() {
    if (!els.screenArchive) return;
    closeSettings({ focus: false });
    els.screenIntro.hidden = true;
    els.screenGame.hidden = true;
    els.screenSummary.hidden = true;
    els.screenArchive.hidden = false;
    document.body.dataset.screen = 'archive';
    window.scrollTo({ top: 0, behavior: 'auto' });
    if (archiveLoaded) {
      renderArchive();
      els.archiveBack?.focus({ preventScroll: true });
      return;
    }
    if (els.archiveEmpty) {
      els.archiveEmpty.hidden = false;
      els.archiveEmpty.textContent = 'Loading past days…';
    }
    try {
      const response = await fetch(`${API_BASE}/archive`, { headers: { accept: 'application/json' } });
      if (!response.ok) throw new Error('archive request failed');
      const payload = await response.json();
      archiveDays = Array.isArray(payload.days) ? payload.days : [];
      archiveLoaded = true;
      renderArchive();
    } catch (error) {
      console.warn('[Horizon] archive load failed:', error.message);
      if (els.archiveEmpty) {
        els.archiveEmpty.hidden = false;
        els.archiveEmpty.textContent = 'The archive is out of reach. Try again in a moment.';
      }
    }
    els.archiveBack?.focus({ preventScroll: true });
  }

  function closeArchive() {
    if (!els.screenArchive) return;
    els.screenArchive.hidden = true;
    showIntro();
    els.archiveToggle?.focus({ preventScroll: true });
  }

  /* ----------------------------- axis dev check ---------------------------- */

  async function axisCheck(count = 20) {
    let pool = [];
    if (STATIC_MODE) {
      try {
        const data = await loadStatic();
        pool = [
          ...(Array.isArray(data.daily?.questions) ? data.daily.questions : []),
          ...(Array.isArray(data.unlimited)
            ? data.unlimited.flatMap((set) => (Array.isArray(set.questions) ? set.questions : []))
            : [])
        ];
      } catch { pool = []; }
    }
    if (!pool.length) pool = state.questions.slice();
    const unique = [...new Map(pool.filter((question) => question?.id).map((question) => [question.id, question])).values()];
    if (!unique.length) {
      console.warn('[HORIZON] axisCheck: no questions available.');
      return [];
    }
    for (let index = unique.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(Math.random() * (index + 1));
      [unique[index], unique[swap]] = [unique[swap], unique[index]];
    }

    const rows = [];
    for (let index = 0; index < count; index += 1) {
      const question = unique[index % unique.length];
      const domain = axisDomain(question, { reveal: true, fresh: true, useResult: false });
      const truth = truthValues(question, { useResult: false });
      const plotted = plottedValues(question);
      const inside = truth.length ? truth.every((value) => value > domain.min && value < domain.max) : null;
      const noClip = plotted.every((value) => value >= domain.min && value <= domain.max);
      const center = truth.length ? truth.reduce((sum, value) => sum + value, 0) / truth.length : null;
      const position = Number.isFinite(center) ? (center - domain.min) / (domain.max - domain.min) : null;
      const notMiddle = Number.isFinite(position) ? (position <= 0.44 || position >= 0.56) : null;
      rows.push({
        id: question.id,
        dataMin: Number(domain.dataMin.toFixed(2)),
        dataMax: Number(domain.dataMax.toFixed(2)),
        low: Number(domain.min.toFixed(2)),
        high: Number(domain.max.toFixed(2)),
        truth: truth.length ? truth.map((value) => Number(value.toFixed(2))).join(', ') : 'hidden',
        position: Number.isFinite(position) ? `${(position * 100).toFixed(1)}%` : 'n/a',
        inside,
        noClip,
        notMiddle
      });
    }

    const passed = (row) => row.noClip && row.inside !== false && row.notMiddle !== false;
    console.group('[HORIZON] axis check');
    if (console.table) console.table(rows);
    rows.forEach((row) => {
      console.info(`${passed(row) ? 'PASS' : 'FAIL'} ${row.id}: ${row.low}–${row.high} · truth ${row.truth} · pos ${row.position}`);
    });
    console.info(`[HORIZON] axis check: ${rows.filter(passed).length}/${rows.length} passed.`);
    console.groupEnd();
    return rows;
  }

  /* ---------------------------------- wiring -------------------------------- */

  els.howToggle.addEventListener('click', () => {
    const open = els.howToggle.getAttribute('aria-expanded') === 'true';
    els.howToggle.setAttribute('aria-expanded', String(!open));
    els.howPanel.hidden = open;
  });

  els.archiveToggle?.addEventListener('click', openArchive);
  els.archiveBack?.addEventListener('click', closeArchive);

  els.startDaily.addEventListener('click', () => { begin('daily'); });
  els.startUnlimited.addEventListener('click', () => { begin('unlimited'); });
  els.nextBtn.addEventListener('click', nextRound);
  els.lockBtn.addEventListener('click', revealLine);
  els.resetBtn.addEventListener('click', clearLine);
  els.playAgain.addEventListener('click', () => {
    if (state.mode === 'daily') removeKey(RUN_KEY);
    state.finished = false;
    begin('unlimited');
  });
  els.summaryCopy?.addEventListener('click', copySummaryResult);
  els.menuBtn.addEventListener('click', () => {
    if (state.mode === 'daily') removeKey(RUN_KEY);
    state.finished = false;
    showIntro();
  });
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
      return;
    }
    if (els.screenArchive && !els.screenArchive.hidden) closeArchive();
  });

  els.chartZone.addEventListener('pointerdown', startDrawing);
  els.chartZone.addEventListener('pointermove', moveDrawing);
  els.chartZone.addEventListener('pointerup', endDrawing);
  els.chartZone.addEventListener('pointercancel', (event) => {
    const drag = state.drag;
    state.drag = null;
    try { els.chartZone.releasePointerCapture(event.pointerId); } catch { /* ignore */ }
    if (drag?.before) {
      state.drawn = drag.before.some((value) => Number.isFinite(value)) ? [...drag.before] : null;
    }
    renderChart();
    setNote(state.drawn ? 'Line unchanged. Drag to adjust it.' : 'Press and drag across the shaded years to draw your line.');
  });

  window.addEventListener('resize', () => {
    if (document.body.dataset.screen === 'game' && state.current) renderChart({ reveal: state.revealed });
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) saveRun();
  });
  window.addEventListener('pagehide', saveRun);

  setupSound();

  window.HORIZON = {
    axisCheck,
    axisDomain: (question, options) => axisDomain(question, options),
    history: () => readHistory()
  };

  /* ----------------------------------- boot --------------------------------- */

  (async function boot() {
    setupStartTheme();
    try {
      await loadInfo();
    } catch (error) {
      showWarning(error?.message || 'The bundled questions could not be loaded.');
    }
    state.busy = false;
    refreshStart();
    if (document.body.dataset.screen === 'game') return;
    const requestedArchive = new URLSearchParams(window.location.search).get('archive');
    if (requestedArchive) {
      await begin('archive', { date: requestedArchive });
      return;
    }
    showIntro();
  })();
})();
