/* ============================================================================
   Ratio — one guess on a cosmic ruler.
   Phase 1: the question screen, the log/linear slider and the number field.
   Scoring, run flow, hints and the reveal arrive in later phases.
   ========================================================================== */

(() => {
  'use strict';

  const THEME_KEY = 'quenbly.theme.v1';
  const HISTORY_KEY = 'quenbly:history:v1';
  const HISTORY_MAX = 80;
  const GAME_KEY = 'ratio';
  const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)');
  const ROUNDS = 7;
  const ROUND_MAX = 1200;
  const MAX_SCORE = ROUNDS * ROUND_MAX;
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  /* The server uses the same plain count units for an old question without a
     flag. A saved run made before the flag existed still needs that fallback. */
  const LEGACY_COUNT_UNITS = new Set([
    'arms', 'bones', 'compartments', 'countries', 'eggs', 'eyes', 'hearts',
    'islands', 'keys', 'languages', 'legs', 'moons', 'people', 'planets',
    'rivers', 'species', 'states', 'strings', 'teeth', 'wings'
  ]);

  const UI = {
    skip: 'Skip to the game',
    brand: 'Ratio',
    hubBrand: 'Quenbly',
    hudLabel: 'Game status',
    hubLabel: 'Quenbly hub',
    settingsLabel: 'Settings',
    sliderLabel: 'Guess slider',
    howLabel: 'How to play Ratio',
    roundLabel: 'Round',
    scoreLabel: 'Total score:',
    progressCaption: `${ROUNDS} rounds`,
    guessTitle: 'Your guess',
    guessLabel: 'Your guess',
    scaleLog: 'Log scale',
    scaleLinear: 'Linear scale',
    lockGuess: 'Lock guess',
    nextRound: 'Next round',
    seeResults: 'See the results',
    phaseNote: 'The truth stays hidden until you lock your guess.',
    phaseNoteTouch: 'Move the slider or type a number to unlock Lock guess.',
    hardPhaseNote: 'Type your answer to unlock Lock guess.',
    guessFormatWhole: 'Whole numbers only · step 1',
    guessFormatOne: 'One decimal place allowed · step 0.1',
    guessFormatTwo: 'Two decimal places allowed · step 0.01',
    poolRepeat: 'Every available Unlimited set has been played. Repeats are allowed now.',
    truthError: 'The truth could not be read. Try again.',
    revealKicker: 'Locked in',
    revealTitle: 'The truth',
    revealYou: 'Your guess',
    revealTruth: 'The truth',
    revealYouShort: 'You',
    revealTruthShort: 'True',
    revealScore: 'Score',
    revealExact: 'Spot on',
    revealNote: (factor) => `Your guess was ${factor} from the truth.`,
    revealNoteBounded: (distance, unit) => `Your guess was ${distance} ${unit} away from the truth.`,
    revealNoteExact: 'Within 0.5% — counted as exact.',
    revealAnnouncement: (score, truth, unit) => `The truth is ${truth} ${unit}. You score ${score} points.`,
    mascotHappy: 'Nice read!',
    mascotShocked: 'Whoa.',
    mascotSad: 'Not quite.',
    mascotSparkly: 'Spot on!',
    comparisonDefault: 'Drag the ruler. The number follows.',
    comparisonLog: 'Log scale: each major tick is a multiple. Drag the ruler or type a number.',
    comparisonLinear: 'Linear scale: equal steps are equal amounts. Drag the ruler or type a number.',
    comparisonInput: 'No slider here. Type your answer.',
    explanationLabel: 'Why',
    subtitle: 'One guess. One true number. Find the ratio.',
    menuBest: `${ROUNDS} rounds · one guess · ${MAX_SCORE.toLocaleString('en-US')} points`,
    playDaily: "Play Today's",
    dailyCompleted: 'Daily Completed',
    dailyResult: (result) => `Result · ${result}`,
    playUnlimited: 'Unlimited',
    howToPlay: 'How to play',
    archiveLink: 'Archive',
    archiveKicker: 'The record',
    archiveTitle: 'Archive',
    archiveSub: 'Every past Ratio day. A played day stays played.',
    archiveEmpty: 'No past days yet. Played history lives only in this browser; clearing site data removes it.',
    back: 'Back',
    howOneTitle: 'Read the scale',
    howOneBody: 'Easy and medium questions use a log slider. Hard questions are typed.',
    howTwoTitle: 'Make one guess',
    howTwoBody: 'Drag the ruler or type a number. Hard questions need only a number.',
    howThreeTitle: 'Lock it in',
    howThreeBody: 'The truth stays hidden until you submit. Closer guesses score more.',
    settingsKicker: 'Take a breath',
    settingsTitle: 'Paused',
    settingsSub: 'The scale is holding.',
    resume: 'Resume',
    quit: 'Quit to menu',
    settingsHelp: 'Drag the ruler or type a number. Hard questions need only a number. The truth stays hidden until you lock.',
    soundOn: 'Sound on. Click to mute.',
    soundOff: 'Sound off. Click to unmute.',
    soundOnAnnounce: 'Sound on.',
    soundOffAnnounce: 'Sound off.',
    themeLight: 'Switch to light mode',
    themeDark: 'Switch to dark mode',
    modeUnlimited: 'Unlimited',
    continueRun: 'Continue Run',
    continueMeta: (round, total = ROUNDS) => `Round ${round} of ${total}`,
    roundOf: (round, total = ROUNDS) => `Round ${round} of ${total}`,
    runError: 'The run could not start. Try again.',
    lockError: 'The answer could not be checked. Try again.',
    restored: 'Your run was restored.',
    dailyComplete: "Today's Daily is complete. Come back tomorrow.",
    endKicker: 'Run complete',
    endTitle: 'Your run',
    endUnlimited: 'Unlimited run · complete',
    endScoreLabel: 'Total score',
    endMax: (max) => `of ${max.toLocaleString('en-US')}`,
    endRounds: 'Round by round',
    endRowGuess: (guess, unit) => `You ${guess} ${unit}`,
    endRowTruth: (truth, unit) => `Truth ${truth} ${unit}`,
    endRowScore: (score) => `${score.toLocaleString('en-US')} pts`,
    copyResult: 'Copy result',
    share: 'Share',
    copied: 'Result copied.',
    playAgain: 'Play again',
    backToMenu: 'Back to menu',
    shareText: (label, score, dots) => `${window.QuenblyRanks.resultText('ratio', score)}\n${label} · ${dots}`,
    sourcePrefix: 'Source',
    yearPrefix: 'Year',
    dailyDate: (day, month) => `Daily ${day}. ${month}`,
    guessAnnouncement: (text, unitLine, guess, unit) => `${text} ${unitLine}. Your guess is ${guess} ${unit}.`,
    guessEmpty: 'Enter a number to lock your guess.',
    guessPositive: 'Enter a positive number to lock your guess.',
    guessError: (min, max, unit) => `Enter a number from ${formatTick(min)} to ${formatTick(max)} ${unit}.`,
    level: (value) => `Level ${value}`,
    roundCounter: (value, total) => `${String(value).padStart(2, '0')} / ${String(total).padStart(2, '0')}`,
    bootError: 'Ratio could not load. Try again.',
    bootReady: 'Ratio ready.'
  };

  const $ = (id) => document.getElementById(id);

  const els = {
    scene: $('scene'),
    screenIntro: $('screen-intro'),
    screenGame: $('screen-game'),
    gameShell: $('game-shell'),
    startDaily: $('start-daily'),
    startUnlimited: $('start-unlimited'),
    dailyName: $('daily-name'),
    dailyMeta: $('daily-meta'),
    menuDaily: $('menu-daily'),
    howToggle: $('how-toggle'),
    howPanel: $('how-panel'),
    archiveOpen: $('archive-open'),
    archiveLayer: $('archive-layer'),
    archiveList: $('archive-list'),
    archiveEmpty: $('archive-empty'),
    archiveBack: $('archive-back'),
    hudRound: $('hud-round'),
    hudScore: $('hud-score'),
    roundDots: $('round-dots'),
    progressCaption: $('progress-caption'),
    topicIconUse: $('topic-icon-use'),
    topicLabel: $('topic-label'),
    levelLabel: $('level-label'),
    modeLabel: $('mode-label'),
    question: $('question'),
    questionUnit: $('question-unit'),
    questionContext: $('question-context'),
    slider: $('slider'),
    sourceLabel: $('source-label'),
    yearLabel: $('year-label'),
    guessInput: $('guess-input'),
    guessUnit: $('guess-unit'),
    guessFormat: $('guess-format'),
    guessError: $('guess-error'),
    scaleNote: $('scale-note'),
    sliderTrack: $('slider-track'),
    sliderFill: $('slider-fill'),
    sliderTicks: $('slider-ticks'),
    sliderThumb: $('slider-thumb'),
    sliderLabels: $('slider-labels'),
    comparisonLine: $('comparison-line'),
    submitBtn: $('submit-btn'),
    phaseNote: $('phase-note'),
    poolNote: $('pool-note'),
    settingsToggle: $('settings-toggle'),
    settingsLayer: $('settings-layer'),
    settingsResume: $('settings-resume'),
    settingsHelpToggle: $('settings-help-toggle'),
    settingsHelp: $('settings-help'),
    settingsQuit: $('settings-quit'),
    themeToggle: $('theme-toggle'),
    bootWarning: $('boot-warning'),
    srReadout: $('sr-readout'),
    guessCard: document.querySelector('.guess-card'),
    mascotSlot: document.querySelector('.mascot-slot'),
    mascotSay: $('mascot-say'),
    reveal: $('reveal'),
    revealKicker: $('reveal-kicker'),
    revealGuess: $('reveal-guess'),
    revealTruth: $('reveal-truth'),
    revealFactor: $('reveal-factor'),
    revealArc: $('reveal-arc'),
    revealRuler: $('reveal-ruler'),
    revealHardFactor: $('reveal-hard-factor'),
    revealWhy: $('reveal-why'),
    revealExplanation: $('reveal-explanation'),
    revealGuessValue: $('reveal-guess-value'),
    revealTruthValue: $('reveal-truth-value'),
    revealScore: $('reveal-score'),
    revealNote: $('reveal-note'),
    revealParticles: $('reveal-particles'),
    nextBtn: $('next-btn'),
    screenEnd: $('screen-end'),
    endCard: $('end-card'),
    endKicker: $('end-kicker'),
    endTitle: $('end-title'),
    endMode: $('end-mode'),
    endScore: $('end-score'),
    endMax: $('end-max'),
    endRank: $('end-rank'),
    endList: $('end-list'),
    shareCard: $('share-card'),
    shareScore: $('share-score'),
    shareMode: $('share-mode'),
    shareDots: $('share-dots'),
    endCopy: $('end-copy'),
    endShare: $('end-share'),
    endAgain: $('end-again'),
    endMenu: $('end-menu'),
    shareStatus: $('share-status')
  };

  const state = {
    topics: {},
    current: null,
    mode: 'daily',
    guess: 0,
    touched: false,
    hasGuess: false,
    dragging: false,
    busy: false,
    inputError: '',
    sliderKey: null,
    revealed: false,
    lastResult: null,
    info: null,
    dailyDate: '',
    dailyLabel: '',
    run: null,
    allPlayed: false,
    endShown: false
  };

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const prefersReduced = () => REDUCED.matches;
  const isInputQuestion = (question = state.current) => Boolean(question && question.input);

  /** The server sets the format: 0 is a whole number, 1 or 2 allows decimals. */
  function answerDecimals(question = state.current) {
    const value = question?.decimals;
    if (Number.isInteger(value) && value >= 0 && value <= 2) return value;
    /* An old saved question has no flag. Match the server fallback. */
    return LEGACY_COUNT_UNITS.has(String(question?.unit || '').trim().toLowerCase()) ? 0 : 2;
  }

  const isWholeAnswer = (question = state.current) => answerDecimals(question) === 0;

  /** Round to the allowed decimals and keep the value inside the slider range. */
  function snapAnswer(value, question = state.current) {
    const decimals = answerDecimals(question);
    const factor = 10 ** decimals;
    let next = Math.round(Number(value) * factor) / factor;
    const min = Number(question?.min);
    const max = Number(question?.max);
    if (Number.isFinite(min) && next < min) next = decimals === 0 ? Math.ceil(min) : min;
    if (Number.isFinite(max) && next > max) next = decimals === 0 ? Math.floor(max) : max;
    return next;
  }

  /** The field shows digits only for a whole answer, and no grouping commas. */
  function formatGuessInput(value, question = state.current) {
    const number = Number(value);
    if (!Number.isFinite(number)) return '';
    if (answerDecimals(question) === 0) return String(Math.round(number));
    return String(Number(number.toFixed(answerDecimals(question))));
  }

  function sanitizeGuessText(text, question = state.current) {
    if (answerDecimals(question) === 0) {
      /* Keep the whole part: a fraction is not a valid count. */
      const whole = String(text ?? '').replace(/,/g, '').split('.')[0];
      return whole.replace(/[^0-9]/g, '');
    }
    const cleaned = String(text ?? '').replace(/,/g, '.').replace(/[^0-9.]/g, '');
    const [whole, ...fraction] = cleaned.split('.');
    if (!fraction.length) return whole;
    return `${whole}.${fraction.join('').slice(0, answerDecimals(question))}`;
  }

  function readStorage(key, fallback) {
    try {
      const value = window.localStorage.getItem(key);
      return value === null ? fallback : value;
    } catch (error) {
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (error) {
      /* A blocked storage choice still applies to this page. */
    }
  }

  function announce(text) {
    if (!els.srReadout) return;
    els.srReadout.textContent = '';
    window.setTimeout(() => { els.srReadout.textContent = text; }, 20);
  }

  function applyStaticText() {
    document.querySelectorAll('[data-ui]').forEach((node) => {
      const value = UI[node.dataset.ui];
      if (typeof value === 'string') node.textContent = value;
    });
    document.querySelectorAll('[data-ui-aria]').forEach((node) => {
      const value = UI[node.dataset.uiAria];
      if (typeof value === 'string') node.setAttribute('aria-label', value);
    });
    document.querySelectorAll('[data-ui-title]').forEach((node) => {
      const value = UI[node.dataset.uiTitle];
      if (typeof value === 'string') node.title = value;
    });
  }

  function showBootWarning(message) {
    if (!els.bootWarning) return;
    els.bootWarning.textContent = message;
    els.bootWarning.hidden = false;
  }

  function hideBootWarning() {
    if (els.bootWarning) els.bootWarning.hidden = true;
  }

  /* ------------------------------- theme ---------------------------------- */

  function applyTheme(theme, { persist = false } = {}) {
    const next = theme === 'light' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    document.documentElement.style.colorScheme = next;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', next === 'light' ? '#FFF6E4' : '#120B32');
    if (els.themeToggle) {
      const light = next === 'light';
      els.themeToggle.setAttribute('aria-pressed', String(light));
      els.themeToggle.setAttribute('aria-label', light ? UI.themeDark : UI.themeLight);
      els.themeToggle.title = light ? UI.themeDark : UI.themeLight;
    }
    if (persist) writeStorage(THEME_KEY, next);
  }

  function setupTheme() {
    applyTheme(readStorage(THEME_KEY, 'dark') === 'light' ? 'light' : 'dark');
    els.themeToggle?.addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
      applyTheme(next, { persist: true });
    });
    window.addEventListener('storage', (event) => {
      if (event.key === THEME_KEY) applyTheme(event.newValue === 'light' ? 'light' : 'dark');
    });
  }

  /* -------------------------------- sound --------------------------------- */

  function setupSound() {
    /* The shared sound engine owns the buttons, volume and first-tap unlock. */
  }

  /* ------------------------------- settings -------------------------------- */

  function openSettings() {
    if (!els.settingsLayer) return;
    els.settingsLayer.hidden = false;
    els.settingsToggle?.setAttribute('aria-expanded', 'true');
    els.settingsResume?.focus();
  }

  function closeSettings({ restoreFocus = true } = {}) {
    if (!els.settingsLayer) return;
    els.settingsLayer.hidden = true;
    els.settingsToggle?.setAttribute('aria-expanded', 'false');
    if (restoreFocus) els.settingsToggle?.focus();
  }

  function setSkipTarget(target) {
    document.querySelector('.skip-link')?.setAttribute('href', target);
  }

  function showIntro() {
    closeSettings({ restoreFocus: false });
    /* Only a Daily run survives a trip to the menu. Any other run is over. */
    if (state.run && state.run.mode !== 'daily') {
      state.run = readRun();
      if (state.run && state.run.mode !== 'daily') clearRun();
    }
    document.body.dataset.screen = 'intro';
    setSkipTarget('#screen-intro');
    if (els.screenIntro) els.screenIntro.hidden = false;
    if (els.screenGame) els.screenGame.hidden = true;
    if (els.screenEnd) els.screenEnd.hidden = true;
    state.endShown = false;
    state.current = null;
    state.busy = false;
    state.dragging = false;
    state.touched = false;
    state.hasGuess = false;
    state.inputError = '';
    state.sliderKey = null;
    els.sliderThumb?.classList.remove('is-dragging');
    showGuessError('');
    renderMenu();
    window.scrollTo(0, 0);
  }

  /* -------------------------------- archive -------------------------------- */

  function readHistory() {
    try {
      const raw = JSON.parse(readStorage(HISTORY_KEY, '[]'));
      if (!Array.isArray(raw)) return [];
      return raw.filter((entry) => entry && typeof entry === 'object' && typeof entry.date === 'string');
    } catch (error) {
      return [];
    }
  }

  /* One day key for the whole site. game-day.js reads the zone from the page
     meta tag; the zone database handles summer and winter time. */
  function todayKey(date = new Date()) {
    return globalThis.QuenblyDay.todayGame(date);
  }

  function dailyHistoryEntry() {
    const date = state.dailyDate || todayKey();
    return readHistory().find((entry) => entry.game === GAME_KEY && entry.date === date) || null;
  }

  function formatHistoryDate(key) {
    const parts = String(key).split('-');
    if (parts.length !== 3) return String(key);
    const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    if (Number.isNaN(date.getTime())) return String(key);
    return `${date.getDate()}. ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
  }

  /** The menu follows the server daily date and the stored run. */
  function renderMenu() {
    const entry = dailyHistoryEntry();
    if (els.menuDaily) {
      els.menuDaily.textContent = formatDailyDate(state.dailyDate || todayKey());
    }
    const completed = Boolean(entry);
    const run = state.run;
    const dailyLive = Boolean(run && run.mode === 'daily' && run.date === state.dailyDate && runInProgress(run));
    const resumeRound = dailyLive
      ? Math.min(ROUNDS, run.index + (run.results.length > run.index ? 2 : 1))
      : 1;

    if (els.dailyName) {
      els.dailyName.textContent = completed ? UI.dailyCompleted : dailyLive ? UI.continueRun : UI.playDaily;
    }
    if (els.dailyMeta) {
      if (completed) {
        const result = entry.result || `${Number(entry.score) || 0} pts`;
        els.dailyMeta.textContent = UI.dailyResult(result);
        els.dailyMeta.hidden = false;
      } else if (dailyLive) {
        els.dailyMeta.textContent = UI.continueMeta(resumeRound);
        els.dailyMeta.hidden = false;
      } else {
        els.dailyMeta.textContent = '';
        els.dailyMeta.hidden = true;
      }
    }
    if (els.startDaily) {
      els.startDaily.disabled = completed;
      els.startDaily.classList.toggle('is-completed', completed);
      els.startDaily.classList.toggle('is-continue', dailyLive);
      if (completed) {
        const result = entry.result || `${Number(entry.score) || 0} pts`;
        els.startDaily.setAttribute('aria-label', `${UI.dailyCompleted}. ${UI.dailyResult(result)}.`);
      } else if (dailyLive) {
        els.startDaily.setAttribute('aria-label', `${UI.continueRun}. ${UI.continueMeta(resumeRound)}.`);
      } else {
        els.startDaily.removeAttribute('aria-label');
      }
    }
    if (els.startUnlimited) {
      const label = els.startUnlimited.querySelector('.mode-btn-label');
      if (label) label.textContent = UI.playUnlimited;
      els.startUnlimited.disabled = false;
      els.startUnlimited.classList.remove('is-continue');
    }
    renderProgress();
  }

  let archiveDays = [];
  let archiveLoaded = false;

  function renderArchive(days = archiveDays) {
    if (!els.archiveList) return;
    const history = readHistory();
    const merged = days.map((day) => ({
      ...day,
      played: history.find((entry) => entry.game === GAME_KEY && entry.date === day.date)
    }));
    els.archiveList.replaceChildren();
    merged.forEach((day) => {
      const item = document.createElement('li');
      item.className = `archive-item${day.played ? ' is-played' : ''}`;
      const date = document.createElement('span');
      date.className = 'archive-date';
      date.textContent = formatHistoryDate(day.date);
      if (day.played) {
        const result = document.createElement('strong');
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
    els.archiveList.hidden = merged.length === 0;
    if (els.archiveEmpty) {
      els.archiveEmpty.hidden = merged.length > 0;
      els.archiveEmpty.textContent = 'No past days yet. Your played history lives only in this browser. If you clear site data, it is gone.';
    }
    announce(merged.length ? `${merged.length} past ${merged.length === 1 ? 'day' : 'days'}.` : 'No past days yet.');
  }

  async function openArchive() {
    if (!els.archiveLayer) return;
    els.archiveLayer.hidden = false;
    if (els.screenIntro) els.screenIntro.inert = true;
    if (archiveLoaded) {
      renderArchive();
      els.archiveBack?.focus();
      return;
    }
    if (els.archiveEmpty) {
      els.archiveEmpty.hidden = false;
      els.archiveEmpty.textContent = 'Loading past days…';
    }
    try {
      const payload = await api('/archive');
      archiveDays = Array.isArray(payload.days) ? payload.days : [];
      archiveLoaded = true;
      renderArchive();
    } catch (error) {
      console.warn('[Ratio] archive load failed:', error.message);
      if (els.archiveEmpty) {
        els.archiveEmpty.hidden = false;
        els.archiveEmpty.textContent = 'The archive is out of reach. Try again in a moment.';
      }
    }
    els.archiveBack?.focus();
  }

  function closeArchive({ restoreFocus = true } = {}) {
    if (!els.archiveLayer) return;
    els.archiveLayer.hidden = true;
    if (els.screenIntro) els.screenIntro.inert = false;
    if (restoreFocus) els.archiveOpen?.focus();
  }

  function setupArchive() {
    els.archiveOpen?.addEventListener('click', openArchive);
    els.archiveBack?.addEventListener('click', () => closeArchive());
    els.archiveLayer?.addEventListener('click', (event) => {
      if (event.target === els.archiveLayer) closeArchive();
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && els.archiveLayer && !els.archiveLayer.hidden) closeArchive();
    });
    window.addEventListener('storage', (event) => {
      if (event.key === HISTORY_KEY) renderMenu();
    });
  }

  function setupSettings() {
    els.settingsToggle?.addEventListener('click', openSettings);
    els.settingsResume?.addEventListener('click', () => closeSettings());
    els.settingsQuit?.addEventListener('click', showIntro);
    els.settingsHelpToggle?.addEventListener('click', () => {
      if (!els.settingsHelp) return;
      const open = els.settingsHelp.hidden;
      els.settingsHelp.hidden = !open;
      els.settingsHelpToggle.setAttribute('aria-expanded', String(open));
    });
    els.settingsLayer?.addEventListener('click', (event) => {
      if (event.target === els.settingsLayer) closeSettings();
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && els.settingsLayer && !els.settingsLayer.hidden) closeSettings();
    });
  }

  /* ------------------------------- parallax -------------------------------- */

  function setupParallax() {
    if (prefersReduced()) return;
    let frame = 0;
    let nextX = 0;
    let nextY = 0;
    window.addEventListener('pointermove', (event) => {
      nextX = (event.clientX / Math.max(window.innerWidth, 1) - 0.5) * 14;
      nextY = (event.clientY / Math.max(window.innerHeight, 1) - 0.5) * 10;
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        els.scene?.style.setProperty('--px', `${nextX.toFixed(2)}px`);
        els.scene?.style.setProperty('--py', `${nextY.toFixed(2)}px`);
      });
    }, { passive: true });
  }

  /* ------------------------------- numbers --------------------------------- */

  function formatTick(value) {
    if (!Number.isFinite(value)) return '—';
    const abs = Math.abs(value);
    if (abs >= 1e9) return `${Number((value / 1e9).toFixed(1))}B`;
    if (abs >= 1e6) return `${Number((value / 1e6).toFixed(1))}M`;
    if (abs >= 1e4) return `${Number((value / 1e3).toFixed(0))}k`;
    if (abs >= 1000) return Math.round(value).toLocaleString('en-US');
    if (abs >= 10) return String(Math.round(value));
    if (abs >= 1) return String(Number(value.toFixed(1)));
    if (abs > 0) return String(Number(value.toPrecision(2)));
    return '0';
  }

  function formatGuess(value, question = state.current) {
    if (!Number.isFinite(value)) return '';
    const decimals = answerDecimals(question);
    if (decimals === 0) return Math.round(value).toLocaleString('en-US');
    if (Math.abs(value) >= 1000) return Number(value.toFixed(decimals)).toLocaleString('en-US');
    return String(Number(value.toFixed(decimals)));
  }

  function formatDailyDate(dateKey = todayKey()) {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(dateKey || ''));
    if (!match) return 'Daily';
    const month = MONTHS[Number(match[2]) - 1];
    return month ? UI.dailyDate(Number(match[3]), month) : 'Daily';
  }

  function showGuessError(message) {
    state.inputError = message || '';
    if (els.guessError) {
      els.guessError.textContent = state.inputError;
      els.guessError.hidden = !state.inputError;
    }
    if (els.guessInput) {
      if (state.inputError) els.guessInput.setAttribute('aria-invalid', 'true');
      else els.guessInput.removeAttribute('aria-invalid');
    }
    updateLockState();
  }

  /** Lock needs one interaction with the slider or the number field. */
  function updateLockState() {
    if (!els.submitBtn) return;
    const ready = isInputQuestion() ? state.hasGuess : state.touched;
    els.submitBtn.disabled = Boolean(
      !state.current || state.busy || state.revealed || state.inputError || !ready
    );
    if (els.phaseNote && !state.revealed) {
      els.phaseNote.textContent = isInputQuestion()
        ? UI.hardPhaseNote
        : state.touched ? UI.phaseNote : UI.phaseNoteTouch;
    }
  }

  function clearGuessError() {
    showGuessError('');
  }

  function parseGuess(text) {
    const cleaned = String(text || '').replace(/,/g, '').replace(/\s+/g, '').trim();
    if (!cleaned) return null;
    const value = Number(cleaned);
    return Number.isFinite(value) ? value : null;
  }

  function valueToPos(value, question = state.current) {
    if (!question) return 0.5;
    const min = Number(question.min);
    const max = Number(question.max);
    if (!Number.isFinite(min) || !Number.isFinite(max) || !(max > min)) return 0.5;
    if (question.type === 'ratio') {
      const low = Math.log(min);
      const high = Math.log(max);
      return clamp((Math.log(clamp(value, min, max)) - low) / (high - low || 1), 0, 1);
    }
    return clamp((clamp(value, min, max) - min) / (max - min || 1), 0, 1);
  }

  function posToValue(pos, question = state.current) {
    if (!question || isInputQuestion(question)) return 0;
    const min = Number(question.min);
    const max = Number(question.max);
    if (!Number.isFinite(min) || !Number.isFinite(max) || !(max > min)) return 0;
    const p = clamp(pos, 0, 1);
    if (question.type === 'ratio') {
      const low = Math.log(min);
      const high = Math.log(max);
      return Math.exp(low + p * (high - low));
    }
    return min + p * (max - min);
  }

  function initialGuess(question) {
    if (isInputQuestion(question)) return 0;
    const min = Number(question.min);
    const max = Number(question.max);
    const value = question.type === 'ratio' ? Math.sqrt(min * max) : (min + max) / 2;
    return snapAnswer(clamp(value, min, max), question);
  }

  /* -------------------------------- scoring -------------------------------- */

  const BASE_POINTS = 1000;
  const BONUS_MAX = 0.2;
  const BONUS_WINDOW = Math.log10(1.27);
  const EXACT_SHARE = 0.005;
  const BOUNDED_BONUS_SHARE = 0.02;

  /** Score one guess against the truth. Ratio uses log distance, bounded uses tolerance. */
  function scoreGuess(question, guess, truth) {
    const g = Number(guess);
    const t = Number(truth);
    if (!question || !Number.isFinite(g) || !Number.isFinite(t)) return null;
    if (question.type === 'ratio' && !(t > 0)) return null;

    const exact = Math.abs(g - t) <= Math.abs(t) * EXACT_SHARE;
    let error;
    let base;
    let bonus;

    if (question.type === 'ratio') {
      error = exact ? 0 : Math.abs(Math.log10(g / t));
      base = BASE_POINTS * Math.max(0, 1 - error);
      bonus = 1 + BONUS_MAX * Math.max(0, 1 - error / BONUS_WINDOW);
    } else {
      const tolerance = Number(question.tolerance);
      if (!(tolerance > 0)) return null;
      const distance = exact ? 0 : Math.abs(g - t);
      error = distance / tolerance;
      base = BASE_POINTS * Math.max(0, 1 - error);
      const window = (Number(question.max) - Number(question.min)) * BOUNDED_BONUS_SHARE;
      bonus = 1 + BONUS_MAX * Math.max(0, 1 - distance / (window || 1));
    }

    const score = Math.max(0, Math.min(ROUND_MAX, Math.round(base * bonus)));
    return { score, exact, error, factor: t > 0 ? g / t : 1, distance: Math.abs(g - t) };
  }

  /** Unit-test-style console checks for the formula examples in the brief. */
  function runScoringChecks() {
    const ratio = { type: 'ratio', min: 1, max: 100000 };
    const bounded = { type: 'bounded', min: 0, max: 100, tolerance: 3 };
    const cases = [
      ['ratio exact', ratio, 1200, 1200, 1200],
      ['ratio 1.5x', ratio, 1000, 1500, 824],
      ['ratio 8x', ratio, 1000, 8000, 97],
      ['ratio 10x', ratio, 1000, 10000, 0],
      ['ratio within 0.5%', ratio, 1000, 1004, 1200],
      ['bounded exact', bounded, 30, 30, 1200],
      ['bounded at tolerance', bounded, 30, 33, 0],
      ['bounded outside bonus', bounded, 30, 32, 333],
      ['bounded inside bonus', bounded, 30, 31, 733]
    ];

    const results = cases.map(([name, question, truth, guess, expected]) => {
      const result = scoreGuess(question, guess, truth);
      const actual = result ? result.score : null;
      return { name, actual, expected, pass: actual === expected };
    });

    const perfect = scoreGuess(ratio, 1, 1);
    results.push({
      name: 'a perfect round is 1,200',
      actual: perfect ? perfect.score : null,
      expected: 1200,
      pass: Boolean(perfect) && perfect.score === 1200
    });
    results.push({
      name: 'seven perfect rounds are 8,400',
      actual: perfect ? perfect.score * ROUNDS : null,
      expected: MAX_SCORE,
      pass: Boolean(perfect) && perfect.score * ROUNDS === MAX_SCORE
    });

    const failed = results.filter((entry) => !entry.pass);
    console.group('[Ratio] scoring checks');
    results.forEach((entry) => {
      const line = `${entry.pass ? 'PASS' : 'FAIL'} ${entry.name}: ${entry.actual} (expected ${entry.expected})`;
      if (entry.pass) console.info(line);
      else console.error(line);
    });
    console.info(`[Ratio] scoring checks: ${results.length - failed.length}/${results.length} passed.`);
    console.groupEnd();
    return results;
  }

  /* ------------------------------ run storage ------------------------------ */

  const RUN_KEY = 'ratio.run.v1';
  const PLAYED_KEY = 'ratio.unlimitedSets.v1';
  const LEGACY_PLAYED_KEY = 'ratio.playedSets.v1';
  const PLAYED_MAX = 200;
  const API_BASE = '/ratio/api';

  /** The old API used "endless". Read it once, then use only "unlimited". */
  function normalizeMode(value) {
    return value === 'endless' ? 'unlimited' : value;
  }

  function removeStorage(key) {
    try {
      window.localStorage.removeItem(key);
    } catch (error) {
      /* A blocked storage choice still applies to this page. */
    }
  }

  function readPlayed() {
    let raw = readStorage(PLAYED_KEY, null);
    let legacy = false;
    if (raw === null) {
      raw = readStorage(LEGACY_PLAYED_KEY, null);
      legacy = raw !== null;
    }
    let list;
    try {
      list = JSON.parse(raw || '[]');
    } catch (error) {
      return [];
    }
    if (!Array.isArray(list)) return [];
    const ids = list.filter((id) => typeof id === 'string').slice(-PLAYED_MAX);
    if (legacy) {
      writePlayed(ids);
      removeStorage(LEGACY_PLAYED_KEY);
    }
    return ids;
  }

  function writePlayed(list) {
    writeStorage(PLAYED_KEY, JSON.stringify([...new Set(list)].slice(-PLAYED_MAX)));
  }

  function rememberSet(setId) {
    if (!setId) return;
    writePlayed([...readPlayed().filter((id) => id !== setId), setId]);
  }

  function prunePlayed(poolIds) {
    if (!Array.isArray(poolIds)) return;
    const active = new Set(poolIds);
    writePlayed(readPlayed().filter((id) => active.has(id)));
  }

  function readRun() {
    let raw;
    try {
      raw = JSON.parse(readStorage(RUN_KEY, 'null'));
    } catch (error) {
      return null;
    }
    if (!raw || raw.v !== 1) return null;
    if (typeof raw.runId !== 'string' || !raw.runId) return null;
    raw.mode = normalizeMode(raw.mode);
    if (raw.mode !== 'daily' && raw.mode !== 'unlimited' && raw.mode !== 'archive') return null;
    if (typeof raw.date !== 'string' || typeof raw.label !== 'string') return null;
    if (typeof raw.setId !== 'string' || !raw.setId) return null;
    if (!Array.isArray(raw.questions) || raw.questions.length !== ROUNDS) return null;
    if (raw.questions.some((question) => (
      !question
      || typeof question.id !== 'string'
      || Object.prototype.hasOwnProperty.call(question, 'truth')
    ))) return null;
    if (!Number.isInteger(raw.index) || raw.index < 0 || raw.index > ROUNDS) return null;
    if (!Array.isArray(raw.results) || raw.results.length > ROUNDS) return null;
    if (raw.results.some((result) => (
      !result
      || typeof result.questionId !== 'string'
      || !Number.isFinite(Number(result.truth))
      || !Number.isFinite(Number(result.score))
    ))) return null;
    if (!Number.isFinite(Number(raw.score))) return null;
    return raw;
  }

  /** Only the Daily run is saved. Unlimited and archive runs are not resumable. */
  function saveRun() {
    if (!state.run || state.run.mode !== 'daily') return;
    writeStorage(RUN_KEY, JSON.stringify(state.run));
  }

  function clearRun() {
    state.run = null;
    removeStorage(RUN_KEY);
  }

  function runInProgress(run) {
    return Boolean(run && Array.isArray(run.questions) && run.index < run.questions.length);
  }

  function runComplete(run) {
    return Boolean(
      run
      && Array.isArray(run.questions)
      && run.questions.length > 0
      && (run.index >= run.questions.length || (Array.isArray(run.results) && run.results.length >= run.questions.length))
    );
  }

  function runIsDailyCurrent(run) {
    return Boolean(run && run.mode === 'daily' && run.date === state.dailyDate);
  }

  /* --------------------------------- api ----------------------------------- */

  async function api(path, { method = 'GET', body } = {}) {
    const response = await fetch(`${API_BASE}${path}`, {
      method,
      cache: 'no-store',
      credentials: 'same-origin',
      headers: body ? { 'content-type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined
    });
    let data = null;
    try { data = await response.json(); } catch (error) { /* no JSON body */ }
    if (!response.ok) {
      const error = new Error(data?.error || `The server returned ${response.status}.`);
      error.code = data?.code;
      throw error;
    }
    return data;
  }

  async function loadInfo() {
    const data = await api('/info');
    state.info = data;
    state.dailyDate = data.date;
    state.dailyLabel = data.label;
  }

  /* --------------------------------- rank ---------------------------------- */

  function rankFor(score) {
    return window.QuenblyRanks.rankFor('ratio', score);
  }

  function resultClass(result) {
    if (!result) return '';
    if (result.exact) return 'is-exact';
    if (result.score >= 800) return 'is-good';
    if (result.score >= 300) return 'is-close';
    return 'is-far';
  }

  /* --------------------------------- start --------------------------------- */

  async function startRun(mode, { date = '' } = {}) {
    if (state.busy) return;
    closeSettings({ restoreFocus: false });
    closeArchive({ restoreFocus: false });
    if (mode === 'archive' && readHistory().some((entry) => entry.game === GAME_KEY && entry.date === date)) return;
    if (mode === 'daily') {
      if (dailyHistoryEntry()) { renderMenu(); return; }
      if (runIsDailyCurrent(state.run) && runComplete(state.run)) { showEnd(); return; }
      if (runIsDailyCurrent(state.run) && runInProgress(state.run)) { resumeRun(); return; }
    }
    state.busy = true;
    if (els.startDaily) els.startDaily.disabled = true;
    if (els.startUnlimited) els.startUnlimited.disabled = true;
    hideBootWarning();
    try {
      const skip = mode === 'unlimited' ? readPlayed() : [];
      const data = await api('/run', { method: 'POST', body: mode === 'archive' ? { mode, skip, date } : { mode, skip } });
      prunePlayed(data.poolIds);
      rememberSet(data.setId);
      state.allPlayed = Boolean(data.allPlayed);
      state.run = {
        v: 1,
        runId: data.runId,
        mode: normalizeMode(data.mode),
        date: data.date,
        label: data.label,
        setId: data.setId,
        poolIds: Array.isArray(data.poolIds) ? data.poolIds : [],
        allPlayed: Boolean(data.allPlayed),
        questions: data.questions,
        index: 0,
        score: 0,
        results: [],
        startedAt: Date.now()
      };
      state.mode = data.mode;
      state.busy = false;
      saveRun();
      enterGame();
    } catch (error) {
      state.busy = false;
      console.error('[Ratio] run failed:', error);
      renderMenu();
      showBootWarning(error?.message || UI.runError);
    }
  }

  function resumeRun() {
    if (!state.run) return;
    state.revealed = false;
    state.lastResult = null;
    state.busy = false;
    enterGame();
    announce(UI.restored);
  }

  function enterGame() {
    if (!state.run) return;
    state.mode = state.run.mode;
    state.current = state.run.questions[state.run.index] || null;
    state.revealed = false;
    state.lastResult = null;
    state.busy = false;
    state.endShown = false;
    state.dragging = false;
    state.inputError = '';
    state.sliderKey = null;
    els.sliderThumb?.classList.remove('is-dragging');
    closeSettings({ restoreFocus: false });
    closeArchive({ restoreFocus: false });
    document.body.dataset.screen = 'game';
    setSkipTarget('#main');
    if (els.screenIntro) els.screenIntro.hidden = true;
    if (els.screenEnd) els.screenEnd.hidden = true;
    if (els.screenGame) els.screenGame.hidden = false;
    renderQuestion();
    window.scrollTo(0, 0);
  }

  /* --------------------------------- end ----------------------------------- */

  function writeDailyHistory() {
    const run = state.run;
    if (!run || (run.mode !== 'daily' && run.mode !== 'archive')) return;
    const list = readHistory();
    if (list.some((entry) => entry.game === GAME_KEY && entry.date === run.date)) return;
    list.unshift({
      game: GAME_KEY,
      date: run.date,
      score: run.score,
      result: `${run.score.toLocaleString('en-US')} pts`,
      at: Date.now()
    });
    writeStorage(HISTORY_KEY, JSON.stringify(list.slice(0, HISTORY_MAX)));
  }

  function showEnd() {
    if (!state.run) return;
    state.run.index = state.run.questions.length;
    saveRun();
    writeDailyHistory();
    state.revealed = false;
    state.lastResult = null;
    state.busy = false;
    state.endShown = true;
    state.current = null;
    closeSettings({ restoreFocus: false });
    closeArchive({ restoreFocus: false });
    document.body.dataset.screen = 'end';
    setSkipTarget('#screen-end');
    if (els.screenIntro) els.screenIntro.hidden = true;
    if (els.screenGame) els.screenGame.hidden = true;
    if (els.screenEnd) els.screenEnd.hidden = false;
    renderEnd();
    renderMenu();
    if (els.screenEnd) els.screenEnd.scrollTop = 0;
    if (els.endCard) els.endCard.scrollTop = 0;
    window.scrollTo(0, 0);
    els.endCard?.focus({ preventScroll: true });
    announce(`${UI.endKicker}. ${UI.endTitle}. ${runSummary()}`);
  }

  function runSummary() {
    const run = state.run;
    if (!run) return '';
    const max = state.info?.maxScore || MAX_SCORE;
    return `${run.score.toLocaleString('en-US')} of ${max.toLocaleString('en-US')} points. ${rankFor(run.score)}`;
  }

  function renderEnd() {
    const run = state.run;
    if (!run || !els.endList) return;
    const max = state.info?.maxScore || MAX_SCORE;
    if (els.endKicker) els.endKicker.textContent = UI.endKicker;
    if (els.endTitle) els.endTitle.textContent = UI.endTitle;
    if (els.endMode) els.endMode.textContent = run.mode === 'unlimited' ? UI.endUnlimited : `${run.label} · complete`;
    if (els.endScore) {
      els.endScore.textContent = '0';
      countUp(els.endScore, run.score);
    }
    if (els.endMax) els.endMax.textContent = UI.endMax(max);
    if (els.endRank) els.endRank.textContent = rankFor(run.score);
    window.QuenblySound?.play('end');
    els.endList.replaceChildren();
    run.questions.forEach((question, index) => {
      const result = run.results[index];
      const row = document.createElement('li');
      row.className = 'end-row';
      if (result?.exact) row.classList.add('is-exact');
      const number = document.createElement('span');
      number.className = 'end-row-index';
      number.textContent = String(index + 1).padStart(2, '0');
      const main = document.createElement('span');
      main.className = 'end-row-main';
      const text = document.createElement('span');
      text.className = 'end-row-q';
      text.textContent = question.text;
      const meta = document.createElement('span');
      meta.className = 'end-row-meta';
      if (result) {
        meta.textContent = `${UI.endRowGuess(formatGuess(result.guess, question), question.unit)} · ${UI.endRowTruth(formatGuess(result.truth, question), question.unit)}`;
      }
      main.append(text, meta);
      const score = document.createElement('strong');
      score.className = 'end-row-score';
      score.textContent = result ? UI.endRowScore(result.score) : '';
      row.append(number, main, score);
      els.endList.append(row);
    });
    if (els.shareScore) els.shareScore.textContent = run.score.toLocaleString('en-US');
    if (els.shareMode) els.shareMode.textContent = run.mode === 'unlimited' ? UI.modeUnlimited : run.label;
    renderShareDots();
    if (els.endAgain) {
      els.endAgain.hidden = run.mode !== 'unlimited';
      els.endAgain.textContent = UI.playAgain;
    }
    if (els.endCopy) els.endCopy.textContent = UI.copyResult;
    if (els.endShare) els.endShare.textContent = UI.share;
    if (els.endMenu) els.endMenu.textContent = UI.backToMenu;
    if (els.shareStatus) els.shareStatus.textContent = '';
  }

  function renderShareDots() {
    if (!els.shareDots) return;
    els.shareDots.replaceChildren();
    for (let index = 0; index < ROUNDS; index += 1) {
      const dot = document.createElement('span');
      dot.className = 'share-dot';
      const result = state.run?.results[index];
      if (result) {
        const cls = resultClass(result);
        if (cls) dot.classList.add(cls);
      }
      els.shareDots.append(dot);
    }
  }

  function sharePayload() {
    const run = state.run;
    const label = run?.mode === 'unlimited' ? UI.modeUnlimited : run?.label || UI.modeUnlimited;
    const dots = Array.from({ length: ROUNDS }, (_, index) => {
      const result = run?.results[index];
      if (!result) return '·';
      if (result.exact) return '★';
      if (result.score >= 800) return '●';
      if (result.score >= 300) return '◐';
      return '○';
    }).join('');
    return { label, dots, text: UI.shareText(label, run?.score || 0, dots) };
  }

  async function copyResult() {
    const { text } = sharePayload();
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const area = document.createElement('textarea');
        area.value = text;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.append(area);
        area.select();
        document.execCommand('copy');
        area.remove();
      }
      if (els.shareStatus) els.shareStatus.textContent = UI.copied;
      announce(UI.copied);
    } catch (error) {
      if (els.shareStatus) els.shareStatus.textContent = text;
    }
  }

  async function shareResult() {
    const { text, label } = sharePayload();
    if (navigator.share) {
      try {
        await navigator.share({ title: `Ratio · ${label}`, text });
        return;
      } catch (error) {
        if (error?.name === 'AbortError') return;
      }
    }
    await copyResult();
  }

  function showNextButton() {
    if (!els.nextBtn || !state.run) return;
    const last = state.run.results.length >= state.run.questions.length;
    els.nextBtn.textContent = last ? UI.seeResults : UI.nextRound;
    els.nextBtn.hidden = false;
  }

  function updateHudScore() {
    if (!els.hudScore || !state.run) return;
    countUp(els.hudScore, state.run.score, 650);
  }

  function nextRound() {
    if (!state.run || !state.revealed) return;
    if (state.run.results.length >= state.run.questions.length) {
      showEnd();
      return;
    }
    state.run.index = Math.min(state.run.index + 1, state.run.questions.length);
    saveRun();
    if (state.run.index >= state.run.questions.length) {
      showEnd();
      return;
    }
    enterGame();
  }

  /* ------------------------------- progress -------------------------------- */

  function renderProgress() {
    if (!els.roundDots) return;
    els.roundDots.replaceChildren();
    const run = state.run;
    let active = -1;
    if (run && run.index < ROUNDS) {
      active = run.results.length > run.index ? run.index + 1 : run.index;
      if (active >= ROUNDS) active = -1;
    }
    for (let index = 0; index < ROUNDS; index += 1) {
      const dot = document.createElement('span');
      dot.className = 'round-dot';
      const result = run?.results[index];
      if (result) {
        dot.classList.add('is-done');
        const cls = resultClass(result);
        if (cls) dot.classList.add(cls);
      }
      if (index === active) dot.classList.add('is-active');
      els.roundDots.append(dot);
    }
    if (els.progressCaption) {
      els.progressCaption.textContent = UI.progressCaption;
    }
  }

  /* ------------------------------- question -------------------------------- */

  /* The server picks the round set. The client only renders it. */

  function renderSlider({ syncInput = true } = {}) {
    const question = state.current;
    if (!question || isInputQuestion(question)) return;
    const pos = valueToPos(state.guess, question);
    const percent = `${(pos * 100).toFixed(3)}%`;
    els.sliderTrack?.style.setProperty('--pos', percent);
    if (els.sliderFill) els.sliderFill.style.width = percent;
    const whole = isWholeAnswer(question);
    const low = whole ? Math.ceil(Number(question.min)) : Number(question.min);
    const high = whole ? Math.floor(Number(question.max)) : Number(question.max);
    if (els.sliderThumb) {
      els.sliderThumb.style.left = percent;
      els.sliderThumb.setAttribute('aria-valuemin', String(low));
      els.sliderThumb.setAttribute('aria-valuemax', String(high));
      els.sliderThumb.setAttribute('aria-valuenow', formatGuessInput(state.guess, question));
      els.sliderThumb.setAttribute('aria-valuetext', `${formatGuess(state.guess, question)} ${question.unit}`);
    }
    if (syncInput && els.guessInput && document.activeElement !== els.guessInput) {
      els.guessInput.value = formatGuessInput(state.guess, question);
    }
    const key = `${question.id}:${question.type}`;
    if (state.sliderKey === key) return;
    state.sliderKey = key;
    if (els.sliderLabels) {
      let mid = question.type === 'ratio'
        ? Math.sqrt(Number(question.min) * Number(question.max))
        : (Number(question.min) + Number(question.max)) / 2;
      if (whole) mid = clamp(Math.round(mid), low, high);
      els.sliderLabels.innerHTML = '';
      [low, mid, high].forEach((value) => {
        const span = document.createElement('span');
        span.textContent = formatTick(value);
        els.sliderLabels.appendChild(span);
      });
    }
    if (els.sliderTicks) {
      els.sliderTicks.innerHTML = '';
      for (let index = 0; index <= 8; index += 1) {
        const tick = document.createElement('span');
        tick.className = `slider-tick${index === 0 || index === 4 || index === 8 ? ' is-major' : ''}`;
        tick.style.left = `${(index / 8) * 100}%`;
        els.sliderTicks.appendChild(tick);
      }
    }
  }

  function setGuess(value, { fromInput = false } = {}) {
    const question = state.current;
    if (!question || isInputQuestion(question)) return;
    const min = Number(question.min);
    const max = Number(question.max);
    let next = Number(value);
    if (!Number.isFinite(next)) return;
    if (question.type === 'ratio' && next <= 0) next = min;
    next = snapAnswer(clamp(next, min, max), question);
    state.guess = next;
    state.hasGuess = true;
    if (!fromInput) {
      clearGuessError();
      if (els.guessInput) els.guessInput.value = formatGuessInput(state.guess, question);
    }
    renderSlider({ syncInput: !fromInput });
    updateLockState();
  }

  function renderQuestion() {
    const run = state.run;
    const question = run?.questions[run.index];
    if (!run || !question) return;
    const hard = isInputQuestion(question);
    state.current = question;
    state.revealed = false;
    state.lastResult = null;
    state.busy = false;
    state.inputError = '';
    state.touched = false;
    state.allPlayed = Boolean(run.allPlayed);
    if (els.poolNote) {
      els.poolNote.textContent = UI.poolRepeat;
      els.poolNote.hidden = !state.allPlayed;
    }
    state.hasGuess = false;
    if (els.reveal) {
      els.reveal.hidden = true;
      els.reveal.classList.remove('is-in', 'is-perfect');
      els.reveal.removeAttribute('data-reaction');
    }
    if (els.nextBtn) els.nextBtn.hidden = true;
    els.gameShell?.removeAttribute('data-reaction');
    els.guessCard?.removeAttribute('hidden');
    if (els.guessInput) els.guessInput.disabled = false;
    els.sliderThumb?.removeAttribute('aria-disabled');
    if (els.sliderThumb) els.sliderThumb.tabIndex = 0;
    if (els.mascotSay) els.mascotSay.textContent = '';
    if (els.revealParticles) els.revealParticles.replaceChildren();
    const topic = state.topics?.[question.topic] || { label: question.topic };
    els.gameShell.dataset.topic = question.topic;
    if (els.topicLabel) els.topicLabel.textContent = topic.label;
    if (els.topicIconUse) els.topicIconUse.setAttribute('href', `#i-topic-${question.topic}`);
    if (els.levelLabel) els.levelLabel.textContent = UI.level(question.difficulty);
    if (els.modeLabel) els.modeLabel.textContent = run.mode === 'unlimited' ? UI.modeUnlimited : run.label;
    if (els.question) els.question.textContent = question.text;
    if (els.questionUnit) els.questionUnit.textContent = question.unitLine;
    if (els.questionContext) els.questionContext.textContent = question.context || '';
    if (els.sourceLabel) els.sourceLabel.textContent = `${UI.sourcePrefix}: ${question.source?.name || ''}`;
    if (els.yearLabel) els.yearLabel.textContent = `${UI.yearPrefix}: ${question.year}`;
    if (els.guessUnit) els.guessUnit.textContent = question.unit;
    if (els.guessFormat) {
      const decimals = answerDecimals(question);
      els.guessFormat.textContent = decimals === 0
        ? UI.guessFormatWhole
        : decimals === 1 ? UI.guessFormatOne : UI.guessFormatTwo;
    }
    if (els.slider) els.slider.hidden = hard;
    if (els.scaleNote) {
      els.scaleNote.hidden = hard;
      els.scaleNote.textContent = question.type === 'ratio' ? UI.scaleLog : UI.scaleLinear;
    }
    if (els.comparisonLine) {
      els.comparisonLine.textContent = hard
        ? UI.comparisonInput
        : question.type === 'ratio' ? UI.comparisonLog : UI.comparisonLinear;
    }
    if (els.hudRound) els.hudRound.textContent = UI.roundCounter(run.index + 1, ROUNDS);
    if (els.submitBtn) els.submitBtn.textContent = UI.lockGuess;
    state.sliderKey = null;
    state.guess = hard ? 0 : initialGuess(question);
    if (els.guessInput) {
      const decimals = answerDecimals(question);
      els.guessInput.setAttribute('inputmode', decimals === 0 ? 'numeric' : 'decimal');
      if (decimals === 0) els.guessInput.setAttribute('pattern', '[0-9]*');
      else els.guessInput.removeAttribute('pattern');
      els.guessInput.value = hard ? '' : formatGuessInput(state.guess, question);
      els.guessInput.placeholder = hard ? 'Type a number' : '';
    }
    clearGuessError();
    if (!hard) renderSlider();
    updateLockState();
    if (els.hudScore) els.hudScore.textContent = (run.score || 0).toLocaleString('en-US');

    const locked = run.results[run.index];
    if (locked && locked.questionId === question.id) {
      state.guess = Number(locked.guess);
      state.hasGuess = true;
      state.revealed = true;
      state.lastResult = locked;
      if (els.guessInput) {
        els.guessInput.disabled = true;
        if (hard) els.guessInput.value = formatGuessInput(state.guess, question);
      }
      els.sliderThumb?.setAttribute('aria-disabled', 'true');
      if (els.sliderThumb) els.sliderThumb.tabIndex = -1;
      revealResult(locked, locked.truth);
      showNextButton();
    } else {
      announce(UI.guessAnnouncement(question.text, question.unitLine, formatGuess(state.guess, question), question.unit));
    }
    renderProgress();
  }

  function formatFactor(value) {
    if (!Number.isFinite(value) || value <= 0) return '×—';
    if (value >= 10) return `×${Math.round(value)}`;
    if (value >= 2) return `×${Number(value.toFixed(1))}`;
    return `×${Number(value.toFixed(2))}`;
  }

  function factorLabel(result) {
    if (result.exact) return '×1.00';
    if (result.factor >= 1) return formatFactor(result.factor);
    return `÷${formatFactor(1 / result.factor).slice(1)}`;
  }

  function countUp(node, target, duration = 900) {
    if (!node) return;
    const final = Math.max(0, Math.round(target));
    if (prefersReduced()) {
      node.textContent = final.toLocaleString('en-US');
      return;
    }
    const start = performance.now();
    const step = (now) => {
      const progress = clamp((now - start) / duration, 0, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      node.textContent = Math.round(final * eased).toLocaleString('en-US');
      if (progress < 1) window.requestAnimationFrame(step);
    };
    window.requestAnimationFrame(step);
  }

  function spawnRevealParticles(count = 18) {
    if (!els.revealParticles || prefersReduced()) return;
    els.revealParticles.replaceChildren();
    for (let index = 0; index < count; index += 1) {
      const particle = document.createElement('span');
      particle.className = 'reveal-particle';
      const angle = (Math.PI * 2 * index) / count + Math.random() * 0.4;
      const distance = 60 + Math.random() * 120;
      particle.style.setProperty('--dx', `${(Math.cos(angle) * distance).toFixed(1)}px`);
      particle.style.setProperty('--dy', `${(Math.sin(angle) * distance).toFixed(1)}px`);
      particle.style.setProperty('--delay', `${(Math.random() * 160).toFixed(0)}ms`);
      particle.style.setProperty('--size', `${(5 + Math.random() * 7).toFixed(1)}px`);
      els.revealParticles.append(particle);
    }
    window.setTimeout(() => els.revealParticles?.replaceChildren(), 1600);
  }

  function drawRevealArc(guessPos, truthPos) {
    if (!els.revealArc) return;
    const x1 = clamp(guessPos, 0, 1) * 100;
    const x2 = clamp(truthPos, 0, 1) * 100;
    const mid = (x1 + x2) / 2;
    const lift = Math.max(10, Math.min(28, Math.abs(x2 - x1) * 0.5 + 8));
    els.revealArc.setAttribute('d', `M ${x1.toFixed(2)} 68 Q ${mid.toFixed(2)} ${(68 - lift).toFixed(2)} ${x2.toFixed(2)} 68`);
    if (els.revealFactor) els.revealFactor.style.left = `${mid.toFixed(3)}%`;
    const length = els.revealArc.getTotalLength ? els.revealArc.getTotalLength() : 120;
    els.revealArc.style.strokeDasharray = String(length);
    els.revealArc.style.strokeDashoffset = String(length);
    if (prefersReduced()) {
      els.revealArc.style.strokeDashoffset = '0';
      return;
    }
    els.revealArc.animate(
      [{ strokeDashoffset: length }, { strokeDashoffset: 0 }],
      { duration: 720, delay: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' }
    );
  }

  function reactionFor(result) {
    if (result.exact) return { key: 'sparkly', text: UI.mascotSparkly };
    if (result.score >= 800) return { key: 'happy', text: UI.mascotHappy };
    if (result.score >= 300) return { key: 'shocked', text: UI.mascotShocked };
    return { key: 'sad', text: UI.mascotSad };
  }

  function revealResult(result, truthValue) {
    const question = state.current;
    if (!question || !els.reveal) return;
    const hard = isInputQuestion(question);
    const guessPos = hard ? 0.5 : valueToPos(state.guess, question);
    const truthPos = hard ? 0.5 : valueToPos(truthValue, question);
    const reaction = reactionFor(result);

    els.guessCard?.setAttribute('hidden', '');
    els.reveal.hidden = false;
    els.reveal.classList.toggle('is-perfect', result.score >= ROUND_MAX);
    els.reveal.dataset.reaction = reaction.key;
    els.gameShell.dataset.reaction = reaction.key;
    if (els.revealKicker) els.revealKicker.textContent = result.exact ? UI.revealExact : UI.revealKicker;
    if (els.revealGuessValue) els.revealGuessValue.textContent = `${formatGuess(state.guess, question)} ${question.unit}`;
    if (els.revealTruthValue) els.revealTruthValue.textContent = `${formatGuess(truthValue, question)} ${question.unit}`;
    if (els.revealFactor) els.revealFactor.textContent = factorLabel(result);
    if (els.revealRuler) els.revealRuler.hidden = hard;
    if (els.revealHardFactor) {
      els.revealHardFactor.hidden = !hard;
      els.revealHardFactor.textContent = hard ? `Factor ${factorLabel(result)}` : '';
    }
    if (!hard) {
      if (els.revealGuess) els.revealGuess.style.left = `${(guessPos * 100).toFixed(3)}%`;
      if (els.revealTruth) els.revealTruth.style.left = `${(truthPos * 100).toFixed(3)}%`;
    }
    if (els.mascotSay) els.mascotSay.textContent = reaction.text;
    if (els.revealNote) {
      let note = result.exact
        ? UI.revealNoteExact
        : question.type === 'ratio'
          ? UI.revealNote(factorLabel(result))
          : UI.revealNoteBounded(formatGuess(result.distance, question), question.unit);
      els.revealNote.textContent = note;
    }
    if (els.revealWhy && els.revealExplanation) {
      const explanation = typeof result.explanation === 'string' ? result.explanation.trim() : '';
      els.revealExplanation.textContent = explanation;
      els.revealWhy.hidden = !explanation;
    }
    if (els.revealScore) {
      els.revealScore.textContent = '0';
      countUp(els.revealScore, result.score);
    }
    if (!hard) drawRevealArc(guessPos, truthPos);
    if (result.exact) spawnRevealParticles();
    announce(UI.revealAnnouncement(result.score, formatGuess(truthValue, question), question.unit));
    els.reveal.classList.remove('is-in');
    void els.reveal.offsetWidth;
    els.reveal.classList.add('is-in');
  }

  function unlockGuess(message) {
    state.busy = false;
    if (els.guessInput) els.guessInput.disabled = false;
    els.sliderThumb?.removeAttribute('aria-disabled');
    if (els.sliderThumb) els.sliderThumb.tabIndex = 0;
    showGuessError(message);
    updateLockState();
    announce(message);
  }

  async function lockGuess() {
    if (!state.run || !state.current || state.busy || state.revealed) return;
    if (isInputQuestion() ? !state.hasGuess : !state.touched) {
      announce(isInputQuestion() ? UI.hardPhaseNote : UI.phaseNoteTouch);
      return;
    }
    if (state.inputError) {
      announce(state.inputError);
      return;
    }
    window.QuenblySound?.play('lock');
    const run = state.run;
    const question = state.current;
    state.busy = true;
    if (els.submitBtn) els.submitBtn.disabled = true;
    if (els.guessInput) els.guessInput.disabled = true;
    els.sliderThumb?.setAttribute('aria-disabled', 'true');
    if (els.sliderThumb) els.sliderThumb.tabIndex = -1;
    announce('Guess locked. Reading the truth.');

    try {
      const data = await api('/lock', {
        method: 'POST',
        body: {
          runId: run.runId,
          setId: run.setId,
          questionId: question.id,
          guess: state.guess
        }
      });
      const result = {
        questionId: question.id,
        guess: state.guess,
        truth: data.truth,
        score: data.score,
        exact: Boolean(data.exact),
        factor: data.factor,
        distance: data.distance,
        explanation: typeof data.explanation === 'string' ? data.explanation : ''
      };
      run.results.push(result);
      run.score += result.score;
      window.QuenblySound?.play(result.score >= 600 ? 'correct' : 'wrong');
      saveRun();
      state.busy = false;
      state.revealed = true;
      state.lastResult = result;
      revealResult(result, data.truth);
      showNextButton();
      updateHudScore();
      renderProgress();
    } catch (error) {
      console.error('[Ratio] lock failed:', error);
      unlockGuess(UI.lockError);
    }
  }

  /* -------------------------------- slider --------------------------------- */

  function pointerPos(event) {
    const rect = els.sliderTrack.getBoundingClientRect();
    if (!rect.width) return 0.5;
    return clamp((event.clientX - rect.left) / rect.width, 0, 1);
  }

  function setupSlider() {
    const track = els.sliderTrack;
    const thumb = els.sliderThumb;
    if (!track || !thumb) return;

    const startDrag = (event) => {
      if (!state.current || isInputQuestion()) return;
      event.preventDefault();
      state.dragging = true;
      state.touched = true;
      state.hasGuess = true;
      thumb.classList.add('is-dragging');
      track.setPointerCapture?.(event.pointerId);
      setGuess(posToValue(pointerPos(event)));
    };

    const moveDrag = (event) => {
      if (!state.dragging) return;
      event.preventDefault();
      setGuess(posToValue(pointerPos(event)));
    };

    const endDrag = (event) => {
      if (!state.dragging) return;
      state.dragging = false;
      thumb.classList.remove('is-dragging');
      try { track.releasePointerCapture?.(event.pointerId); } catch (error) { /* already released */ }
    };

    track.addEventListener('pointerdown', startDrag);
    track.addEventListener('pointermove', moveDrag);
    track.addEventListener('pointerup', endDrag);
    track.addEventListener('pointercancel', endDrag);
    track.addEventListener('lostpointercapture', endDrag);

    thumb.addEventListener('keydown', (event) => {
      if (!state.current || isInputQuestion()) return;
      const question = state.current;
      if (event.key === 'Enter') {
        event.preventDefault();
        lockGuess();
        return;
      }
      if (isWholeAnswer(question)) {
        const min = Math.ceil(Number(question.min));
        const max = Math.floor(Number(question.max));
        const amount = event.shiftKey ? 10 : 1;
        let next = Number(state.guess);
        if (event.key === 'ArrowRight' || event.key === 'ArrowUp') next += amount;
        else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') next -= amount;
        else if (event.key === 'PageUp') next += 10;
        else if (event.key === 'PageDown') next -= 10;
        else if (event.key === 'Home') next = min;
        else if (event.key === 'End') next = max;
        else return;
        event.preventDefault();
        state.touched = true;
        state.hasGuess = true;
        setGuess(clamp(next, min, max), question);
        return;
      }
      const pos = valueToPos(state.guess, question);
      const step = event.shiftKey ? 0.05 : 0.01;
      let next = null;
      if (event.key === 'ArrowRight' || event.key === 'ArrowUp') next = pos + step;
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') next = pos - step;
      else if (event.key === 'PageUp') next = pos + 0.1;
      else if (event.key === 'PageDown') next = pos - 0.1;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = 1;
      if (next === null) return;
      event.preventDefault();
      state.touched = true;
      state.hasGuess = true;
      setGuess(posToValue(clamp(next, 0, 1), question));
    });

    els.guessInput?.addEventListener('input', () => {
      const question = state.current;
      if (!question) return;
      const cleaned = sanitizeGuessText(els.guessInput.value, question);
      if (els.guessInput.value !== cleaned) els.guessInput.value = cleaned;
      const value = parseGuess(cleaned);
      if (isInputQuestion(question)) {
        if (value === null || value <= 0) {
          state.guess = 0;
          state.hasGuess = false;
          clearGuessError();
          updateLockState();
          return;
        }
        state.guess = snapAnswer(value, question);
        state.hasGuess = true;
        clearGuessError();
        updateLockState();
        return;
      }
      state.touched = true;
      if (value === null) {
        showGuessError(UI.guessEmpty);
        return;
      }
      const min = Number(question.min);
      const max = Number(question.max);
      if (value < min || value > max) {
        state.guess = snapAnswer(clamp(value, min, max), question);
        renderSlider({ syncInput: false });
        showGuessError(UI.guessError(min, max, question.unit));
        return;
      }
      clearGuessError();
      setGuess(value, { fromInput: true });
    });

    els.guessInput?.addEventListener('blur', () => {
      const question = state.current;
      if (!question) return;
      const value = parseGuess(els.guessInput.value);
      if (isInputQuestion(question)) {
        if (value === null || value <= 0) {
          state.guess = 0;
          state.hasGuess = false;
          if (els.guessInput) els.guessInput.value = '';
          clearGuessError();
          updateLockState();
          return;
        }
        state.guess = snapAnswer(value, question);
        state.hasGuess = true;
        if (els.guessInput) els.guessInput.value = formatGuessInput(state.guess, question);
        clearGuessError();
        updateLockState();
        return;
      }
      state.touched = true;
      if (value === null) {
        if (els.guessInput) els.guessInput.value = formatGuessInput(state.guess, question);
        clearGuessError();
        return;
      }
      const min = Number(question.min);
      const max = Number(question.max);
      state.guess = snapAnswer(clamp(value, min, max), question);
      state.hasGuess = true;
      if (els.guessInput) els.guessInput.value = formatGuessInput(state.guess, question);
      renderSlider();
      clearGuessError();
      updateLockState();
    });

    els.guessInput?.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        lockGuess();
      }
    });

    els.submitBtn?.addEventListener('click', lockGuess);
  }

  /* --------------------------------- boot ---------------------------------- */

  async function boot() {
    applyStaticText();
    setSkipTarget('#screen-intro');
    setupTheme();
    setupSound();
    setupSettings();
    setupArchive();
    setupParallax();
    setupSlider();
    renderProgress();

    if (els.startDaily) els.startDaily.disabled = true;
    if (els.startUnlimited) els.startUnlimited.disabled = true;

    try {
      runScoringChecks();
      await loadInfo();
      /* The server owns the run questions. The page only keeps topic labels. */
      state.topics = state.info?.topics || {};
      state.run = readRun();
      if (state.run && state.run.mode !== 'daily') clearRun();
      if (state.run && state.run.mode === 'daily' && state.run.date !== state.dailyDate) {
        clearRun();
      }
      if (state.run && state.run.mode === 'daily' && dailyHistoryEntry() && !runComplete(state.run)) {
        clearRun();
      }
      hideBootWarning();
      if (els.startDaily) els.startDaily.disabled = false;
      if (els.startUnlimited) els.startUnlimited.disabled = false;
      els.startDaily?.addEventListener('click', () => startRun('daily'));
      els.startUnlimited?.addEventListener('click', () => startRun('unlimited'));
      els.nextBtn?.addEventListener('click', nextRound);
      els.endCopy?.addEventListener('click', copyResult);
      els.endShare?.addEventListener('click', shareResult);
      els.endAgain?.addEventListener('click', () => { clearRun(); startRun('unlimited'); });
      els.endMenu?.addEventListener('click', showIntro);
      els.howToggle?.addEventListener('click', () => {
        if (!els.howPanel) return;
        const open = els.howPanel.hidden;
        els.howPanel.hidden = !open;
        els.howToggle.setAttribute('aria-expanded', String(open));
      });
      renderMenu();
      const requestedArchive = new URLSearchParams(window.location.search).get('archive');
      if (requestedArchive) {
        await startRun('archive', { date: requestedArchive });
        return;
      }
      if (state.run && runComplete(state.run)) showEnd();
      console.info(UI.bootReady);
    } catch (error) {
      console.error('[Ratio] boot failed:', error);
      showBootWarning(error?.message || UI.bootError);
    }
  }

  window.QuenblyRatio = {
    scoreGuess,
    runScoringChecks,
    renderMenu,
    openArchive,
    startRun,
    showEnd,
    nextRound,
    readRun,
    getState: () => state,
    getRun: () => state.run,
    UI
  };

  boot();
})();
