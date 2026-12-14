/* ============================================================================
   PARSEC — app.js
   Phase C: server runs, 7 rounds, Daily and Unlimited.
   Flat-vector, Kurzgesagt-style science-explainer art direction.
   Thick rounded shapes, no outlines, three-tone shading, big expressive
   characters, deep-space gradients warmed by a sun-orange accent.
   All art is original and drawn for this project; there is no affiliation
   with Kurzgesagt and no asset from them is used.

   PHASES
   A  visual and motion overhaul — done
   B  screens and states — done
   C  backend, Daily / Unlimited and The Trivia API — this build
   D  visual bug-fix pass — next
   E  security, hosting and final QA — last

   STRUCTURE
   01  CONFIG          timings, rack values and tier groups
   02  DOM + STATE     one state object, one small state machine
   03  UTILITIES       seeded random, safe DOM builders, formatting, particles
   04  HUD             round + rolling Total Score, count-up helper
   05  STARFIELD       3 parallax layers, twinkle dots and 4-point sparkles
   06  CELL FACTORY    createCell(percent) builds every chunky battery SVG
   07  RACK            builds the remaining focusable cell buttons
   08  CONDUITS        thick pipes, joints and status lights to each pod
           09  STAGE RUNTIME   mascot API, plug flight, answer loop, results, fades
   10  DEBUG           controls behind ?debug only
   11  AUDIO           shared six-event Web Audio; mute + volume are global
   12  INPUT / MOTION  pointer parallax, visibility pause, reduced motion
   13  BOOT            idle → teaser; the full run is ready after the intro

   PHASE A MOTION
   - Kinetic question words, category pop and an odometer score live in the DOM.
   - Seven mascot states: idle, highStakes, thinking, victory, celebrateBig,
     shortCircuit, sadFlop. Stakes of 60% or more use the big reactions.
   - Short fades and measured settles move the scene between rounds and screens.
   - Every particle pass respects a 60-element cap and reduced motion.

   PHASE C RUNS + ANSWER BEAT
   - Daily: one fixed set per site-time-zone date, saved after every move so
     the Daily button can continue it. Unlimited: the 20 AI sets in order, then the
     Trivia sets. Unlimited is never saved and always starts at round one.
   - The server owns the sets and grades every answer. The correct index is
     never in the run payload.
   - Every answer drains the docked cell, throws the empty cell into space
     with debris, then opens the result. The next round waits for the button.

   PHASE HOOKS
   - setPhase() validates the phase chain and tags <body data-phase>.
   - Every sound call passes through playSfx(name, detail).
   - All CSS timings are injected from CONFIG.timings at boot.
   - Debug and QA tools hook into onPhaseChange() and use the stable DOM ids.
   ============================================================================ */

'use strict';

/* ================================ 01 CONFIG ================================ */

const CONFIG = {
  rounds: 7,
  stakeMultiplier: 10,
  bigStake: 60,
  rackPercents: [10, 15, 25, 35, 60, 80, 100],
  tiers: {
    low: [10, 15],
    mid: [25, 35],
    high: [60, 80],
    overdrive: [100]
  },
  reducedMotionQuery: '(prefers-reduced-motion: reduce)',
  debug: new URLSearchParams(window.location.search).has('debug'),
  timings: {
    /* Phase 1 ambient motion */
    intro: 650,
    hover: 420,
    short: 120,
    wave: 5600,
    arc: 2800,
    coreSpinA: 8200,
    coreSpinB: 6400,
    corePulse: 2100,
    socketOrbit: 32000,
    hudOrbit: 18000,
    socketRing: 5200,
    conduit: 2800,
    twinkleBase: 3600,
    twinkleSpread: 4200,
    twinklePhase: 12000,
    sparkle: 5200,
    driftFar: 95000,
    driftMid: 72000,
    driftNear: 54000,
    nebulaA: 64000,
    nebulaB: 78000,
    nebulaC: 56000,
    hud: 3200,
    shield: 7000,
    teaser: 900,
    rack: 700,
    squash: 360,
    plateFlightMin: 520,
    plateFlightMax: 580,
    plateFallback: 900,
    socketPing: 1200,
    debugStagger: 45,
    /* Phase 2 stage motion */
    clamp: 420,
    rackClose: 480,
    conduitPulse: 560,
    pulseEchoDelay: 90,
    podPop: 380,
    podShard: 320,
    podShardSpread: 220,
    podShardDelay: 70,
    particle: 680,
    particleSpread: 420,
    lightningTail: 80,
    podStagger: 80,
    plugTravel: 500,
    shieldShatter: 420,
    drain: 780,
    eject: 680,
    flash: 520,
    lightning: 760,
    winSurge: 380,
    winBurst: 320,
    threatDecay: 140,
    mascotSnap: 360,
    mascotBreathe: 4300,
    mascotBlink: 5400,
    mascotTilt: 7600,
    mascotTremble: 150,
    mascotSweat: 1500,
    mascotJump: 1050,
    mascotStar: 950,
    mascotOrbit: 3200,
    mascotOrbitAlt: 4600,
    /* Phase 3 loop */
    resultIn: 420,
    scoreBump: 700,
    questionStagger: 50,
    reboot: 1600,
    /* Phase A motion */
    idleBob: 3800,
    questionWord: 560,
    questionWordStagger: 32,
    roundOut: 110,
    roundHeight: 220,
    roundEnter: 240,
    roundEnterStep: 10,
    roundFade: 160,
    scoreTick: 720,
    shake: 520,
    winZoom: 1300,
    confetti: 1050,
    confettiStagger: 24,
    shockwave: 900,
    smoke: 900,
    spark: 620
  },
};

/* A run is seven rounds. The rack keeps exactly one single-use cell per round. */
CONFIG.rounds = Math.min(CONFIG.rounds, CONFIG.rackPercents.length);

/* All CSS animation timings come from CONFIG, never from scattered literals. */
const CSS_TIMING_MAP = {
  '--t-hover': 'hover',
  '--t-short': 'short',
  '--t-wave': 'wave',
  '--t-arc': 'arc',
  '--t-core-a': 'coreSpinA',
  '--t-core-b': 'coreSpinB',
  '--t-core-pulse': 'corePulse',
  '--t-orbit': 'socketOrbit',
  '--t-hud-orbit': 'hudOrbit',
  '--t-core-ring': 'socketRing',
  '--t-conduit': 'conduit',
  '--t-sparkle': 'sparkle',
  '--t-drift-far': 'driftFar',
  '--t-drift-mid': 'driftMid',
  '--t-drift-near': 'driftNear',
  '--t-nebula-a': 'nebulaA',
  '--t-nebula-b': 'nebulaB',
  '--t-nebula-c': 'nebulaC',
  '--t-hud': 'hud',
  '--t-shield': 'shield',
  '--t-teaser': 'teaser',
  '--t-rack': 'rack',
  '--t-socket-ping': 'socketPing',
  '--t-clamp': 'clamp',
  '--t-lightning': 'lightning',
  '--t-win-surge': 'winSurge',
  '--t-mascot-snap': 'mascotSnap',
  '--t-mascot-breathe': 'mascotBreathe',
  '--t-mascot-blink': 'mascotBlink',
  '--t-mascot-tilt': 'mascotTilt',
  '--t-mascot-tremble': 'mascotTremble',
  '--t-mascot-sweat': 'mascotSweat',
  '--t-mascot-jump': 'mascotJump',
  '--t-mascot-star': 'mascotStar',
  '--t-mascot-orbit': 'mascotOrbit',
  '--t-mascot-orbit-alt': 'mascotOrbitAlt',
  '--t-score-bump': 'scoreBump',
  '--t-reboot': 'reboot',
  '--t-bob': 'idleBob',
  '--t-word': 'questionWord',
  '--t-shake': 'shake',
  '--t-breathe': 'mascotBreathe'
};

const SPRING_EASING = 'cubic-bezier(0.34, 1.56, 0.64, 1)';
const SVG_NS = 'http://www.w3.org/2000/svg';

/* The app works at the site root and under /parsec. The hashed script lives at
   <base>/assets/app.*.js, so its folder gives the base path. Every fetch is
   built from this, and every link in the HTML is relative. */
const APP_BASE = (() => {
  const script = document.currentScript
    || Array.from(document.scripts).find((entry) => /(^|\/)app\.js(\?|$)/.test(entry.getAttribute('src') || ''));
  if (!script) return '';
  const source = new URL(script.src, window.location.href);
  const marker = '/assets/';
  const cut = source.pathname.lastIndexOf(marker);
  const dir = cut >= 0 ? source.pathname.slice(0, cut) : source.pathname.replace(/[^/]*$/, '');
  return dir === '/' ? '' : dir.replace(/\/+$/, '');
})();

function appUrl(path) {
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `${APP_BASE}${clean}`;
}

/* ============================= 02 DOM + STATE ============================== */

const els = {};

const state = {
  /** idle | teaser | plugged | answering | resolving | summary */
  phase: 'idle',
  round: 1,
  score: 0,
  /** One entry per cell. Cells leave the rack permanently after a wager. */
  rack: CONFIG.rackPercents.map((percent) => ({
    percent,
    stake: percent * CONFIG.stakeMultiplier,
    spent: false
  })),
  selectedPercent: null,
  selectedPod: null,
  lastOutcome: null,
  stats: {
    correct: 0,
    answered: 0,
    biggestWin: 0
  },
  topic: 'mixed',
  mode: 'daily',
  deck: [],
  todayDate: localDateKey(),
  runNumber: 0,
  dailyResult: null,
  archiveDate: '',
  rackFirstDraw: false,
  runDate: '',
  runSetId: '',
  runLabel: '',
  runSource: '',
  runToken: '',
  runRound: 0,
  roundToken: '',
  roundTokenQuestionId: '',
  roundTokenPromise: null,
  dailyLabel: '',
  pendingPod: null,
  answerPending: false,
  /* One free clock restart per question, on the first reload. */
  clockRestarted: false,
  resumeRemaining: 20
};

const ALLOWED_TRANSITIONS = {
  idle: ['teaser'],
  teaser: ['plugged'],
  plugged: ['answering'],
  answering: ['resolving'],
  resolving: ['teaser', 'summary'],
  summary: ['idle']
};

/* The static Freebuff build marks the body. Only that build grades locally. */
const STATIC_MODE = document.body.dataset.mode === 'static';
let staticDayPromise = null;
let staticSetsPromise = null;
let staticArchivePromise = null;
let staticArchiveData = null;

function staticError(status, message, code) {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  return error;
}

async function loadStaticDay() {
  if (!staticDayPromise) {
    staticDayPromise = fetch(appUrl('/site-data.json'), {
      headers: { accept: 'application/json' }
    })
      .then((response) => {
        if (!response.ok) throw new Error(`Bundled sets returned ${response.status}.`);
        return response.json();
      })
      .then((data) => {
        if (!data || !data.date || !Array.isArray(data.categories)) {
          throw new Error('The bundled game data is not valid.');
        }
        if (!data.daily || !Array.isArray(data.daily.questions) || data.daily.questions.length !== 7) {
          throw new Error('The bundled daily set is not valid.');
        }
        return data;
      })
      .catch((error) => {
        staticDayPromise = null;
        throw error;
      });
  }
  return staticDayPromise;
}

/** The larger Unlimited payload arrives after the first screen. */
async function loadStaticSets() {
  if (!staticSetsPromise) {
    staticSetsPromise = Promise.all([loadStaticDay(), fetch(appUrl('/site-sets.json'), {
      headers: { accept: 'application/json' }
    })])
      .then(async ([data, response]) => {
        if (!response.ok) throw new Error(`Bundled Unlimited sets returned ${response.status}.`);
        const payload = await response.json();
        data.aiSets = Array.isArray(payload.aiSets) ? payload.aiSets : [];
        data.sets = Array.isArray(payload.sets) ? payload.sets : [];
        if (!data.sets.length) throw new Error('The bundled sets are empty.');
        return data;
      })
      .catch((error) => {
        staticSetsPromise = null;
        throw error;
      });
  }
  return staticSetsPromise;
}

async function loadStaticArchive() {
  if (!staticArchivePromise) {
    staticArchivePromise = fetch(appUrl('/site-archive.json'), { headers: { accept: 'application/json' } })
      .then((response) => {
        if (!response.ok) throw new Error(`Bundled archive returned ${response.status}.`);
        return response.json();
      })
      .then((payload) => {
        const days = Array.isArray(payload?.days) ? payload.days : [];
        staticArchiveData = { days, keepDays: Number(payload?.keepDays) || 28 };
        return staticArchiveData;
      })
      .catch((error) => {
        staticArchivePromise = null;
        throw error;
      });
  }
  return staticArchivePromise;
}

async function staticFindSet(date, setId) {
  const day = await loadStaticDay();
  if (date === day.date) {
    if (setId === 'set-00') return day.daily || null;
    const sets = await loadStaticSets();
    return [...(sets.aiSets || []), ...(sets.sets || [])].find((entry) => entry.id === setId) || null;
  }
  const archive = await loadStaticArchive();
  const record = archive.days.find((entry) => entry.date === date && (entry.setId === setId || setId === 'set-00'));
  return record ? { id: record.setId, questions: record.questions } : null;
}

/** Static-host API: the same shapes as the Node server, graded in this tab only. */
async function staticApiFetch(path, options = {}) {
  const [route, query = ''] = String(path).split('?');
  const params = new URLSearchParams(query);
  if (route === '/api/archive') {
    const archive = await loadStaticArchive();
    return {
      ...archive,
      days: (archive.days || []).map(({ questions, ...record }) => record)
    };
  }

  let data = await loadStaticDay();
  if (route === '/api/run' && params.get('mode') === 'unlimited') {
    data = await loadStaticSets();
  }

  if (route === '/api/info') {
    return {
      date: data.date,
      runNumber: Number(data.runNumber) || 1,
      firstDate: data.firstDate || data.date,
      label: data.label || dailyLabelFor(data.date),
      categories: data.categories || []
    };
  }

  if (route === '/api/run') {
    const mode = params.get('mode');
    if (mode !== 'daily' && mode !== 'unlimited' && mode !== 'archive') {
      throw staticError(400, 'Mode must be daily, unlimited or archive.');
    }

    if (mode === 'archive') {
      const archiveDate = params.get('date');
      const archive = await loadStaticArchive();
      const record = archive.days.find((entry) => entry.date === archiveDate);
      if (!record) throw staticError(404, 'That past run is no longer in the archive.', 'RUN_NOT_FOUND');
      return {
        runId: `archive:${record.date}:${record.setId}`,
        mode,
        date: record.date,
        setId: record.setId,
        label: `Past run #${pad2(record.runNumber)} · ${record.dateLabel}`,
        topic: 'mixed',
        source: record.source || 'archive',
        questions: record.questions.map(({ correctIndex, explanation, fact, ...question }) => ({
          ...question,
          answers: [...question.answers]
        }))
      };
    }

    const topic = mode === 'unlimited' ? (params.get('topic') || 'mixed') : 'mixed';
    let set;

    if (mode === 'daily') {
      set = data.daily
        || data.sets.find((entry) => entry.id === data.dailySetId)
        || data.sets[0];
    } else {
      const skipped = new Set(recentSetKeys());
      const skipParam = params.get('skip');
      if (skipParam) {
        skipParam.split(',').filter(Boolean).forEach((entry) => skipped.add(entry));
      }
      const aiSets = Array.isArray(data.aiSets) ? data.aiSets : [];
      const pool = [...aiSets, ...data.sets];
      let candidates = pool.filter((entry) => !skipped.has(`${data.date}:${entry.id}`) && !skipped.has(entry.id));
      if (!candidates.length) candidates = [...pool];
      if (topic !== 'mixed') {
        const matching = candidates.filter((entry) => entry.questions.some((question) => question.category === topic));
        if (matching.length) candidates = matching;
        else {
          const anyTopicSet = pool.filter((entry) => entry.questions.some((question) => question.category === topic));
          if (!anyTopicSet.length) throw staticError(409, 'No sets for this topic today. Choose Mixed or try again.', 'NO_TOPIC_SETS');
          candidates = anyTopicSet;
        }
      }
      /* AI sets first, then The Trivia API sets. The first unseen set wins. */
      set = candidates[0];
    }

    if (!set) throw staticError(409, 'No sets for this topic today. Choose Mixed or try again.', 'NO_TOPIC_SETS');

    const categoryLabel = (data.categories || []).find((entry) => entry.slug === topic)?.label || topic;
    const label = mode === 'daily'
      ? (data.label || dailyLabelFor(data.date))
      : `Unlimited · ${topic === 'mixed' ? 'Mixed' : categoryLabel}`;

    return {
      runId: `${data.date}:${set.id}`,
      mode,
      date: data.date,
      setId: set.id,
      label,
      topic,
      source: set.source || 'bundled',
      questions: set.questions.map(({ correctIndex, ...question }) => ({
        ...question,
        answers: [...question.answers]
      }))
    };
  }

  if (route === '/api/answer' || route === '/api/reveal') {
    let body;
    try {
      body = JSON.parse(options.body || '{}');
    } catch {
      throw staticError(400, 'The JSON body is not valid.');
    }

    const { date, setId, questionId, answerIndex } = body || {};
    if (typeof date !== 'string' || typeof setId !== 'string' || typeof questionId !== 'string') {
      throw staticError(400, 'Invalid answer payload.');
    }
    if (route === '/api/answer' && (!Number.isInteger(answerIndex) || answerIndex < 0 || answerIndex > 3)) {
      throw staticError(400, 'Invalid answer payload.');
    }

    const set = await staticFindSet(date, setId);
    const question = set?.questions.find((entry) => entry.id === questionId);
    if (!question) throw staticError(404, 'Question not found in that set.', 'QUESTION_NOT_FOUND');

    return route === '/api/reveal'
      ? { correctIndex: question.correctIndex }
      : {
          correct: question.correctIndex === answerIndex,
          correctIndex: question.correctIndex
        };
  }

  throw staticError(404, 'Not found.');
}

function cacheDom() {
  els.app = document.querySelector('.app');
  els.round = document.getElementById('round');
  els.scoreCore = document.getElementById('score-core');
  els.categoryLabel = document.getElementById('category-label');
  els.questionText = document.getElementById('question-text');
  els.teaserSub = document.getElementById('teaser-sub');
  els.runLabel = document.getElementById('run-label');
  els.starfield = document.getElementById('starfield');
  els.rack = document.getElementById('rack');
  els.playfield = document.getElementById('playfield');
  els.conduitLayer = document.getElementById('conduit-layer');
  els.reactorSocket = document.getElementById('reactor-socket');
  els.socketWrap = document.querySelector('.socket-wrap');
  els.socketStatus = document.getElementById('socket-status');
  els.dockNote = document.getElementById('dock-note');
  els.podsLabelText = document.getElementById('pods-label-text');
  els.podsLabelIcon = document.querySelector('.pods-label use');
  els.mascotSlot = document.getElementById('mascot-slot');
  els.plugLayer = document.getElementById('plug-layer');
  els.fxLayer = document.getElementById('fx-layer');
  els.damageVignette = document.getElementById('damage-vignette');
  els.stageAnnouncer = document.getElementById('stage-announcer');
  els.debugPanel = document.getElementById('debug-panel');
  els.debugReadout = document.getElementById('debug-readout');
  els.debugWin = document.querySelector('[data-debug="win"]');
  els.debugLoss = document.querySelector('[data-debug="loss"]');
  els.resultLayer = document.getElementById('result-layer');
  els.resultCard = document.getElementById('result-card');
  els.resultEyebrow = document.getElementById('result-eyebrow');
  els.resultTitle = document.getElementById('result-title');
  els.resultCopy = document.getElementById('result-copy');
  els.resultAnswer = document.getElementById('result-answer');
  els.resultTotal = document.getElementById('result-total');
  els.resultNext = document.getElementById('result-next');
  els.summaryLayer = document.getElementById('summary-layer');
  els.summaryTitle = document.getElementById('summary-title');
  els.summaryCopy = document.getElementById('summary-copy');
  els.summaryCorrect = document.getElementById('summary-correct');
  els.summaryBest = document.getElementById('summary-best');
  els.summarySpent = document.getElementById('summary-spent');
  els.summaryRounds = document.getElementById('summary-rounds');
  els.summaryRecord = document.getElementById('summary-record');
  els.summaryAgain = document.getElementById('summary-again');
  els.summaryCopyResult = document.getElementById('summary-copy-result');
  els.summaryMenu = document.getElementById('summary-menu');
  els.summaryEyebrow = document.getElementById('summary-eyebrow');
  els.summaryStatus = document.getElementById('summary-status');
  els.screenLayer = document.getElementById('screen-layer');
  els.menuScreen = document.getElementById('menu-screen');
  els.menuCard = document.querySelector('.menu-card');
  els.menuRunline = document.getElementById('menu-runline');
  els.menuRules = document.getElementById('menu-rules');
  els.howtoScreen = document.getElementById('howto-screen');
  els.archiveScreen = document.getElementById('archive-screen');
  els.settingsLayer = document.getElementById('settings-layer');
  els.settingsScreen = document.getElementById('settings-screen');
  els.menuBest = document.getElementById('menu-best');
  els.menuStart = document.getElementById('menu-start');
  els.menuUnlimited = document.getElementById('menu-unlimited');
  els.menuHowto = document.getElementById('menu-howto');
  els.menuHowtoLess = document.getElementById('menu-howto-less');
  els.menuDailyName = document.getElementById('menu-daily-name');
  els.menuDailyLabel = document.getElementById('menu-daily-label');
  els.menuUnlimitedName = document.getElementById('menu-unlimited-name');
  els.menuArchive = document.getElementById('menu-archive');
  els.menuStatus = document.getElementById('menu-status');
  els.archiveStart = document.getElementById('archive-start');
  els.archiveHowto = document.getElementById('archive-howto');
  els.archiveBack = document.getElementById('archive-back');
  els.archiveList = document.getElementById('archive-list');
  els.archiveEmpty = document.getElementById('archive-empty');
  els.archiveMain = document.getElementById('archive-main');
  els.archiveAnswers = document.getElementById('archive-answers');
  els.archiveAnswersBack = document.getElementById('archive-answers-back');
  els.archiveAnswersEyebrow = document.getElementById('archive-answers-eyebrow');
  els.archiveAnswersTitle = document.getElementById('archive-answers-title');
  els.archiveAnswersList = document.getElementById('archive-answers-list');
  els.myDaysList = document.getElementById('my-days-list');
  els.myDaysEmpty = document.getElementById('my-days-empty');
  els.timerBlock = document.getElementById('timer-block');
  els.timerFill = document.getElementById('timer-fill');
  els.timerNumber = document.getElementById('timer-number');
  els.wagerBar = document.getElementById('wager-bar');
  els.wagerButton = document.getElementById('wager-button');
  els.wagerHint = document.getElementById('wager-hint');
  els.resultExplanation = document.getElementById('result-explanation');
  els.howtoBack = document.getElementById('howto-back');
  els.settingsToggle = document.getElementById('settings-toggle');
  els.settingsResume = document.getElementById('settings-resume');
  els.settingsHelpToggle = document.getElementById('settings-help-toggle');
  els.settingsHelp = document.getElementById('settings-help');
  els.settingsQuit = document.getElementById('settings-quit');
  els.debugMenu = document.querySelector('[data-debug="menu"]');
  els.debugPause = document.querySelector('[data-debug="pause"]');
}

/**
 * Move through the forward-only game state machine. Invalid moves are ignored.
 * A stage restart uses forcePhase() because reset may leave any phase.
 */
function setPhase(next, patch) {
  const from = state.phase;
  if (next === from) return false;

  const allowed = ALLOWED_TRANSITIONS[from] || [];
  if (!allowed.includes(next)) {
    if (CONFIG.debug) {
      console.warn(`[Parsec] Phase move "${from} → ${next}" is not allowed.`);
    }
    return false;
  }

  if (patch) Object.assign(state, patch);
  state.phase = next;
  document.body.dataset.phase = next;

  onPhaseChange(from, next);
  updateDebugReadout();
  updateDebugControls();
  return true;
}

function onPhaseChange(from, next) {
  /* Single phase hook. The forward-only chain now covers the complete run. */
  updateSettingsButton();
}

function updateSettingsButton() {
  if (!els.settingsToggle) return;
  els.settingsToggle.disabled = !(state.phase === 'teaser' || state.phase === 'plugged' || state.phase === 'answering');
}

/** Deliberate stage restart; bypasses the forward chain but keeps hooks in sync. */
function forcePhase(next) {
  state.phase = next;
  document.body.dataset.phase = next;
  updateDebugReadout();
  updateDebugControls();
  updateSettingsButton();
}

/* ================================ 03 UTILITIES ============================= */

let cellUid = 0;
let countUpFrame = 0;
const MAX_PARTICLES = 60;

function svgNode(tag, attrs) {
  const node = document.createElementNS(SVG_NS, tag);
  if (attrs) {
    for (const [key, value] of Object.entries(attrs)) {
      node.setAttribute(key, value);
    }
  }
  return node;
}

function pad2(value) {
  return String(value).padStart(2, '0');
}

function formatScore(value) {
  return Number(value).toLocaleString('en-US');
}

/* Local-only preferences. Storage can be blocked, so these never throw. */
const STORAGE_KEYS = Object.freeze({
  best: 'parsec:best',
  recentSets: 'parsec:recentSets',
  dailyPlayed: 'parsec:dailyPlayed',
  activeRun: 'parsec:activeRun'
});

/* One local history shared by every Quenbly game and the hub. It holds
   finished Daily results only: date, score and a ready display string.
   Never an answer or a truth. */
const HISTORY_KEY = 'quenbly:history:v1';
const HISTORY_LIMIT = 80;

function readStorage(key) {
  try {
    return window.localStorage.getItem(key);
  } catch (error) {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    window.localStorage.setItem(key, String(value));
  } catch (error) {
    /* Private mode or blocked storage must not break the game. */
  }
}

/* -------------------------------- start theme ----------------------------- */

const THEME_KEY = 'quenbly.theme.v1';

function applyStartTheme(theme, { persist = false } = {}) {
  const next = theme === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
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

/* --------------------------- daily record + clock ------------------------- */

const TIMER_SECONDS = 20;
const timer = { remaining: TIMER_SECONDS, deadline: 0, id: 0, lastTick: 0, pending: false };

/* Run numbers come from stored day files on the server and in the static
   build. There is no client-side date formula to drift from that rule. */

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/* One day key for the whole site. game-day.js reads the zone from the page
   meta tag; the zone database handles summer and winter time. */
function localDateKey(now = new Date()) {
  return globalThis.QuenblyDay.todayGame(now);
}

/* 13. Dec, or 13. Dec 2026 for the archive. Read the parts so no timezone
   conversion can move the day. */
function formatShortDate(date, { year = false } = {}) {
  if (typeof date !== 'string') return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
  if (!match) return date;
  const month = MONTH_NAMES[Number(match[2]) - 1];
  if (!month) return date;
  const label = `${Number(match[3])}. ${month}`;
  return year ? `${label} ${match[1]}` : label;
}

function dailyLabelFor(date) {
  return `Daily ${formatShortDate(date)}`;
}

function readDailyResult() {
  try {
    const raw = JSON.parse(readStorage(STORAGE_KEYS.dailyPlayed) || 'null');
    if (!raw || typeof raw.date !== 'string') return null;
    return raw;
  } catch {
    return null;
  }
}

function saveDailyResult(score, correct) {
  if (state.mode === 'archive') {
    const date = state.archiveDate || state.runDate;
    recordHistoryEntry('parsec', date, score, `${formatScore(score)} pts`);
    return;
  }
  if (state.mode !== 'daily') return;
  const record = {
    date: state.runDate || state.todayDate,
    score: Math.max(0, Math.round(Number(score) || 0)),
    correct: Math.max(0, Math.round(Number(correct) || 0))
  };
  state.dailyResult = record;
  writeStorage(STORAGE_KEYS.dailyPlayed, JSON.stringify(record));
  recordHistoryEntry('parsec', record.date, record.score, `${formatScore(record.score)} pts`);
}

function readHistory() {
  let parsed;
  try {
    parsed = JSON.parse(readStorage(HISTORY_KEY) || '[]');
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  return parsed.filter((entry) => (
    entry
    && typeof entry.game === 'string'
    && typeof entry.date === 'string'
    && typeof entry.score === 'number'
  ));
}

function writeHistory(list) {
  const clean = Array.isArray(list) ? list.slice(0, HISTORY_LIMIT) : [];
  writeStorage(HISTORY_KEY, JSON.stringify(clean));
}

function recordHistoryEntry(game, date, score, result) {
  if (!game || !date) return;
  const value = Math.max(0, Math.round(Number(score) || 0));
  const list = readHistory().filter((entry) => !(entry.game === game && entry.date === date));
  list.unshift({
    game,
    date,
    score: value,
    result: result || `${formatScore(value)} pts`,
    at: Date.now()
  });
  writeHistory(list);
}

/* Bring a legacy parsec:dailyPlayed record into the shared history once. */
function migrateDailyResult() {
  const legacy = readDailyResult();
  if (!legacy || !legacy.date) return;
  if (readHistory().some((entry) => entry.game === 'parsec' && entry.date === legacy.date)) return;
  recordHistoryEntry('parsec', legacy.date, legacy.score, `${formatScore(legacy.score)} pts`);
}

/* --------------------------- saved run (reload) --------------------------- */

/* A Daily or archive run lives in localStorage after every answer. A reload
   comes back to the same question, same spent cells, same score. The open
   question gets one free restart of its 20-second clock, never a new question.
   Unlimited runs never write here. */
function readSavedRun() {
  let raw;
  try {
    raw = JSON.parse(readStorage(STORAGE_KEYS.activeRun) || 'null');
  } catch {
    return null;
  }
  if (!raw || typeof raw !== 'object') return null;
  if (raw.mode !== 'daily' && raw.mode !== 'archive') {
    clearSavedRun();
    return null;
  }
  /* A save holds question ids and progress only. Older saves kept the whole
     deck, answers included: keep the ids and rewrite the slot at once so no
     answer text stays in localStorage. */
  let migrated = false;
  if (!Array.isArray(raw.questionIds) && Array.isArray(raw.deck)) {
    raw.questionIds = raw.deck.map((question) => (
      question && typeof question.id === 'string' ? question.id : ''
    ));
    migrated = true;
  }
  if ('deck' in raw) {
    delete raw.deck;
    migrated = true;
  }
  if (migrated) writeStorage(STORAGE_KEYS.activeRun, JSON.stringify(raw));
  if (!Array.isArray(raw.questionIds) || raw.questionIds.length !== CONFIG.rounds) return null;
  if (raw.questionIds.some((id) => typeof id !== 'string' || !id)) return null;
  if (!Number.isInteger(raw.round) || raw.round < 1 || raw.round > CONFIG.rounds) return null;
  if (!Array.isArray(raw.spent) || raw.spent.length !== CONFIG.rackPercents.length) return null;
  if (!['teaser', 'plugged', 'answered', 'result'].includes(raw.stage)) return null;
  return raw;
}

function savedRunIsCurrent(saved, today = state.todayDate) {
  if (!saved) return false;
  if (saved.mode === 'daily') return saved.date === today;
  if (saved.mode !== 'archive') return false;
  const age = Date.now() - Number(saved.savedAt);
  return Number.isFinite(age) && age >= 0 && age < 36 * 60 * 60 * 1000;
}

function clearSavedRun() {
  try {
    window.localStorage.removeItem(STORAGE_KEYS.activeRun);
  } catch {
    /* Blocked storage must not break the game. */
  }
}

function persistRun(stage, extra = {}) {
  if (state.mode !== 'daily' && state.mode !== 'archive') return;
  if (!state.runDate || !state.deck.length) return;
  /* Archive runs use the same slot, but must never push out a Daily run that
     can still be continued. */
  if (state.mode === 'archive' && readSavedRun()?.mode === 'daily') return;
  if (!['teaser', 'plugged', 'answered', 'result'].includes(stage)) return;
  const pendingPod = Number.isInteger(extra.pendingPod)
    ? extra.pendingPod
    : state.pendingPod;
  const save = {
    v: 1,
    stage,
    mode: state.mode,
    date: state.runDate,
    setId: state.runSetId,
    label: state.runLabel,
    source: state.runSource,
    topic: state.topic,
    runToken: state.runToken,
    runRound: state.runRound,
    lastExplanation: state.lastExplanation || '',
    archiveDate: state.archiveDate,
    questionIds: state.deck.map((question) => question.id),
    round: state.round,
    score: state.score,
    stats: { ...state.stats },
    spent: state.rack.map((entry) => Boolean(entry.spent)),
    selectedPercent: Number.isFinite(state.selectedPercent) ? state.selectedPercent : null,
    pendingPod: Number.isInteger(pendingPod) ? pendingPod : null,
    lastOutcome: state.lastOutcome || null,
    clockRestarted: Boolean(state.clockRestarted),
    timerRemaining: timer.id ? Math.max(0, timer.remaining) : null,
    savedAt: Date.now()
  };
  writeStorage(STORAGE_KEYS.activeRun, JSON.stringify(save));
}

function hasDailyResultFor(date) {
  const record = state.dailyResult || readDailyResult();
  return Boolean(record && record.date === date);
}

/* Save the live stage and clock when the page is backgrounded or reloaded. */
function persistCurrentRun() {
  if (document.body.dataset.screen !== 'game' || !state.deck.length) return;
  if (els.summaryLayer && !els.summaryLayer.hidden) return;
  if (state.phase === 'resolving') {
    if (state.lastOutcome) {
      persistRun('result');
    } else if (Number.isInteger(state.pendingPod)) {
      persistRun('answered', { pendingPod: state.pendingPod });
    }
    return;
  }
  if (state.phase === 'answering' || state.phase === 'plugged') {
    persistRun('plugged');
    return;
  }
  if (state.phase === 'teaser') persistRun('teaser');
}

function timerIsActive() {
  return document.body.dataset.screen === 'game'
    && (state.phase === 'teaser' || state.phase === 'plugged' || state.phase === 'answering')
    && !(els.resultLayer && !els.resultLayer.hidden);
}

function paintTimer() {
  const seconds = Math.max(0, Math.ceil(timer.remaining));
  const ratio = Math.max(0, Math.min(1, timer.remaining / TIMER_SECONDS));
  if (els.timerNumber) els.timerNumber.textContent = String(seconds);
  if (els.timerFill) els.timerFill.style.transform = `scaleX(${ratio.toFixed(4)})`;
  if (els.timerBlock) els.timerBlock.setAttribute('aria-label', `${seconds} seconds left`);

  let pressure = '';
  if (timer.remaining <= 3) pressure = 'critical';
  else if (timer.remaining <= 6) pressure = 'mid';
  else if (timer.remaining <= 10) pressure = 'low';
  document.body.dataset.pressure = pressure;
}

/** Show the timer at full length before the first pick of a round. */
function showTimerFull() {
  timer.remaining = TIMER_SECONDS;
  document.body.dataset.pressure = '';
  if (els.timerBlock) els.timerBlock.hidden = false;
  paintTimer();
}

function stopTimer() {
  if (timer.id) window.clearInterval(timer.id);
  timer.id = 0;
  timer.pending = false;
  timer.remaining = TIMER_SECONDS;
  document.body.dataset.pressure = '';
  if (els.timerBlock) els.timerBlock.hidden = true;
}

function startTimer(initialSeconds = TIMER_SECONDS) {
  if (timer.id) return;
  timer.remaining = Math.max(0.05, Math.min(TIMER_SECONDS, Number(initialSeconds) || TIMER_SECONDS));
  timer.lastTick = performance.now();
  timer.deadline = timer.lastTick + timer.remaining * 1000;
  timer.pending = false;
  if (els.timerBlock) els.timerBlock.hidden = false;
  paintTimer();
  timer.id = window.setInterval(() => {
    const now = performance.now();
    if (timerIsActive()) {
      timer.remaining = Math.max(0, timer.remaining - (now - timer.lastTick) / 1000);
      paintTimer();
      if (timer.remaining <= 0) {
        if (state.phase === 'plugged') timer.pending = true;
        else if (!runtime.busy) handleTimeout();
      }
    }
    timer.lastTick = now;
  }, 200);
}

function clearRoundToken() {
  state.roundToken = '';
  state.roundTokenQuestionId = '';
  state.roundTokenPromise = null;
}

async function requestRoundToken() {
  const question = currentQuestion();
  if (!question) throw new Error('No current question.');
  if (STATIC_MODE) {
    state.roundToken = question.id;
    state.roundTokenQuestionId = question.id;
    return state.roundToken;
  }
  if (state.roundToken && state.roundTokenQuestionId === question.id) return state.roundToken;
  if (!state.runToken) throw new Error('The run token is missing. Start a new run.');
  const result = await apiFetch('/api/round', {
    method: 'POST',
    body: JSON.stringify({ runToken: state.runToken, questionId: question.id })
  });
  if (typeof result.roundToken !== 'string' || !result.roundToken) {
    throw new Error('The round could not start.');
  }
  state.roundToken = result.roundToken;
  state.roundTokenQuestionId = question.id;
  return state.roundToken;
}

function startRoundClock() {
  clearRoundToken();
  const pending = requestRoundToken();
  state.roundTokenPromise = pending;
  /* A dropped round request must not poison every later click. */
  pending.catch(() => {
    if (state.roundTokenPromise === pending) state.roundTokenPromise = null;
  });
  return pending;
}

function acceptRunToken(result) {
  if (typeof result?.runToken === 'string' && result.runToken) {
    state.runToken = result.runToken;
    state.runRound = Number.isInteger(result.runRound) ? result.runRound : state.runRound;
  }
}

async function revealCorrectIndex() {
  const question = currentQuestion();
  if (!question) return null;
  try {
    const roundToken = await (state.roundTokenPromise || requestRoundToken());
    if (STATIC_MODE) {
      const result = await apiFetch('/api/reveal', {
        method: 'POST',
        body: JSON.stringify({
          date: state.runDate,
          setId: state.runSetId,
          questionId: question.id,
          revealToken: roundToken
        })
      });
      return Number.isInteger(result.correctIndex) ? result.correctIndex : null;
    }
    let lock = null;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        lock = await apiFetch('/api/lock', {
          method: 'POST',
          body: JSON.stringify({
            date: state.runDate,
            setId: state.runSetId,
            questionId: question.id,
            runToken: state.runToken,
            roundToken
          })
        });
        break;
      } catch (error) {
        if (error.status === 403 && attempt === 0) {
          await wait(300);
          continue;
        }
        throw error;
      }
    }
    if (!lock || typeof lock.revealToken !== 'string') return null;
    const result = await apiFetch('/api/reveal', {
      method: 'POST',
      body: JSON.stringify({
        date: state.runDate,
        setId: state.runSetId,
        questionId: question.id,
        revealToken: lock.revealToken
      })
    });
    acceptRunToken(result);
    return Number.isInteger(result.correctIndex) ? result.correctIndex : null;
  } catch (error) {
    console.warn('[Parsec] Could not reveal the answer:', error.message);
    return null;
  }
}

async function handleTimeout() {
  if (!(state.phase === 'teaser' || state.phase === 'answering') || runtime.busy || state.answerPending) return;
  /* Lock the rail before the reveal request: no answer or wager after zero. */
  runtime.busy = true;
  hideWagerBar();
  stopTimer();
  document.body.classList.add('is-timeout-flash');
  later(() => document.body.classList.remove('is-timeout-flash'), 420);

  const correctIndex = await revealCorrectIndex();
  setTeaserSub('Time out. The cell burns.');
  setSocketStatus('Time out · cell burned');
  announceStage('Time out. The cell burns and the round scores zero.');
  playSfx('wrong');

  if (runtime.docked) {
    const docked = runtime.docked;
    docked.cell.classList.add('is-spent');
    const eject = ejectCell(docked, false);
    runtime.docked = null;
    await eject;
    if (state.phase === 'answering') setPhase('resolving', { selectedPod: null, lastOutcome: null });
    else forcePhase('resolving');
    state.stats.answered += 1;
    state.lastOutcome = 'loss';
    state.pendingPod = null;
    mascot.setState('sadFlop');
    renderHUD();
    updateDebugReadout();
    persistRun('result');
    runtime.busy = false;
    showRoundResult(false, correctIndex);
    return;
  }

  const entry = currentRackEntry();
  if (entry) entry.spent = true;
  const cell = els.rack?.querySelector('.cell.is-selected');
  if (cell) {
    cell.classList.remove('is-selected');
    cell.classList.add('is-burned');
    cell.disabled = true;
  }
  updateRackLabel();
  updateDockNote(state.rack.filter((item) => !item.spent).length);
  forcePhase('resolving');
  state.stats.answered += 1;
  state.lastOutcome = 'loss';
  state.pendingPod = null;
  mascot.setState('sadFlop');
  renderHUD();
  updateDebugReadout();
  persistRun('result');
  runtime.busy = false;
  showRoundResult(false, correctIndex);
}

function tierFor(percent) {
  for (const [tier, percents] of Object.entries(CONFIG.tiers)) {
    if (percents.includes(percent)) return tier;
  }
  return 'low';
}

/** Small deterministic PRNG so the starfield is stable between reloads. */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The canvas coordinate system is 100 × 150 for every battery SVG. */
const CELL_GEOMETRY = {
  cavityTop: 18.5,
  cavityBottom: 137.5,
  cavityHeight: 119
};

function waveCrest(surfaceY) {
  let d = `M -48 ${surfaceY.toFixed(2)}`;
  for (let i = 0; i < 6; i += 1) {
    d += ' q 11 -4.5 22 0 t 22 0';
  }
  return d;
}

function waveFill(surfaceY) {
  return `${waveCrest(surfaceY)} L 216 150 L -48 150 Z`;
}

/* ================================== 04 HUD ================================= */

function applyTimingVariables() {
  const root = document.documentElement;
  for (const [cssVar, configKey] of Object.entries(CSS_TIMING_MAP)) {
    root.style.setProperty(cssVar, `${CONFIG.timings[configKey]}ms`);
  }
}

let scoreRoll = null;

/** Build a small odometer once; later renders only move the digit strips. */
function buildScoreRoll() {
  const host = els.scoreCore;
  if (!host) return;
  host.textContent = '';

  const roll = document.createElement('span');
  roll.className = 'score-roll';
  roll.setAttribute('aria-hidden', 'true');

  const comma = document.createElement('span');
  comma.className = 'score-comma';
  comma.textContent = ',';

  const cols = [];
  for (let index = 0; index < 4; index += 1) {
    const col = document.createElement('span');
    col.className = 'score-col';
    const strip = document.createElement('span');
    strip.className = 'score-strip';
    for (let digit = 0; digit < 10; digit += 1) {
      const cell = document.createElement('span');
      cell.className = 'score-digit';
      cell.textContent = String(digit);
      strip.append(cell);
    }
    col.append(strip);
    roll.append(col);
    if (index === 0) roll.append(comma);
    cols.push({ col, strip });
  }

  host.append(roll);
  host.dataset.value = '0';
  scoreRoll = { host, roll, comma, cols };
}

function updateScoreDisplay(value) {
  if (!els.scoreCore) return;
  if (!scoreRoll || scoreRoll.host !== els.scoreCore || !els.scoreCore.contains(scoreRoll.roll)) {
    buildScoreRoll();
  }
  if (!scoreRoll) return;

  const score = Math.max(0, Math.round(Number(value) || 0));
  const digits = String(Math.min(9999, score)).padStart(4, '0');
  let first = digits.search(/[1-9]/);
  if (first < 0) first = 3;

  scoreRoll.cols.forEach((entry, index) => {
    entry.strip.style.transform = `translateY(${-Number(digits[index]) * 10}%)`;
    entry.col.classList.toggle('is-hidden', index < first);
  });
  scoreRoll.comma.style.display = score >= 1000 ? '' : 'none';

  const previous = Number(els.scoreCore.dataset.value) || 0;
  if (score > previous) window.QuenblySound?.play('tick');

  els.scoreCore.setAttribute('aria-label', `Total Score ${formatScore(score)}`);
  els.scoreCore.dataset.value = String(score);
}

function renderHUD() {
  if (els.round) {
    els.round.textContent = `${pad2(state.round)} / ${pad2(CONFIG.rounds)}`;
    els.round.setAttribute('aria-label', `Round ${state.round} of ${CONFIG.rounds}`);
  }
  updateScoreDisplay(state.score);
  updateSettingsButton();
}

/** Count-up for a payout number; the odometer handles the HUD score. */
function tickNumber(target, value, prefix = '') {
  if (!target) return;
  const total = Math.max(0, Math.round(Number(value) || 0));
  window.cancelAnimationFrame(countUpFrame);

  if (prefersReducedMotion) {
    target.textContent = `${prefix}${formatScore(total)}`;
    return;
  }

  const started = performance.now();
  const step = (now) => {
    const progress = Math.min(1, Math.max(0, (now - started) / CONFIG.timings.scoreTick));
    const eased = 1 - Math.pow(1 - progress, 3);
    target.textContent = `${prefix}${formatScore(Math.round(total * eased))}`;
    if (progress < 1) countUpFrame = requestAnimationFrame(step);
  };
  countUpFrame = requestAnimationFrame(step);
}

/* ================================ 05 STARFIELD ============================= */

function buildStarfield() {
  if (!els.starfield) return;

  const layers = [
    {
      name: 'far',
      seed: 0x51a7,
      count: 96,
      radius: [0.5, 1.25],
      color: 'var(--star-far)',
      opacity: [0.2, 0.55],
      sparkles: 3,
      sparkleScale: [0.45, 0.7]
    },
    {
      name: 'mid',
      seed: 0x7d3c,
      count: 56,
      radius: [0.7, 1.7],
      color: 'var(--star-mid)',
      opacity: [0.3, 0.75],
      sparkles: 4,
      sparkleScale: [0.55, 0.85]
    },
    {
      name: 'near',
      seed: 0xb19e,
      count: 30,
      radius: [1, 2.3],
      color: 'var(--star-near)',
      opacity: [0.42, 0.95],
      sparkles: 5,
      sparkleScale: [0.7, 1.1]
    }
  ];

  const fragment = document.createDocumentFragment();

  for (const layer of layers) {
    const wrapper = document.createElement('div');
    wrapper.className = `star-layer star-layer--${layer.name}`;

    const svg = svgNode('svg', {
      viewBox: '0 0 1440 900',
      preserveAspectRatio: 'xMidYMid slice',
      'aria-hidden': 'true',
      focusable: 'false'
    });

    const random = mulberry32(layer.seed);

    for (let i = 0; i < layer.count; i += 1) {
      const x = random() * 1440;
      const y = random() * 900;
      const radius = layer.radius[0] + random() * (layer.radius[1] - layer.radius[0]);
      const baseOpacity = layer.opacity[0] + random() * (layer.opacity[1] - layer.opacity[0]);
      const duration = CONFIG.timings.twinkleBase + random() * CONFIG.timings.twinkleSpread;
      const delay = -random() * CONFIG.timings.twinklePhase;

      if (layer.name === 'near' && random() > 0.72) {
        svg.append(svgNode('circle', {
          cx: x.toFixed(1),
          cy: y.toFixed(1),
          r: (radius * 4.2).toFixed(2),
          fill: 'var(--star-near)',
          opacity: '0.06'
        }));
      }

      /* A calm sky: only every eighth star breathes, the rest hold still. */
      const breathes = i % 8 === 0;
      const dot = svgNode('circle', {
        class: breathes ? 'star-dot star-dot--twinkle' : 'star-dot',
        cx: x.toFixed(1),
        cy: y.toFixed(1),
        r: radius.toFixed(2),
        fill: layer.color
      });
      dot.style.setProperty('--tw-lo', (breathes ? baseOpacity * 0.4 : baseOpacity).toFixed(2));
      if (breathes) {
        dot.style.setProperty('--tw-dur', `${Math.round(duration)}ms`);
        dot.style.setProperty('--tw-delay', `${Math.round(delay)}ms`);
        dot.style.setProperty('--tw-hi', baseOpacity.toFixed(2));
      }
      svg.append(dot);
    }

    for (let i = 0; i < layer.sparkles; i += 1) {
      const x = random() * 1440;
      const y = random() * 900;
      const scale = layer.sparkleScale[0] + random() * (layer.sparkleScale[1] - layer.sparkleScale[0]);

      const group = svgNode('g', {
        transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${scale.toFixed(2)})`
      });
      const spark = svgNode('path', {
        class: 'star-spark',
        d: 'M0 -9 L1.7 -1.7 L9 0 L1.7 1.7 L0 9 L-1.7 1.7 L-9 0 L-1.7 -1.7 Z',
        fill: 'var(--spark)',
        opacity: '0.85'
      });
      spark.style.setProperty('--sp-delay', `-${(random() * CONFIG.timings.sparkle / 1000).toFixed(2)}s`);
      group.append(spark);
      svg.append(group);
    }

    wrapper.append(svg);
    fragment.append(wrapper);
  }

  els.starfield.replaceChildren(fragment);
}

/* ============================== 06 CELL FACTORY ============================ */

/**
 * Build a complete battery SVG. Liquid height is exact:
 * a 10% cell fills exactly 10% of the inner cavity.
 * Colors are inherited from the .cell[data-tier] CSS custom properties.
 */
function createCell(percent) {
  const uid = `dw-cell-${cellUid++}`;
  const tier = tierFor(percent);
  const tierKey = tier === 'overdrive' ? 'od' : tier;
  const tierVars = `--tier: var(--tier-${tierKey}); --tier-wave: var(--tier-${tierKey}-wave); --tier-glow: var(--glow-${tierKey});`;
  const { cavityTop, cavityBottom, cavityHeight } = CELL_GEOMETRY;
  const surfaceY = cavityBottom - cavityHeight * (percent / 100);
  const fillPath = waveFill(surfaceY);
  const crestPath = waveCrest(surfaceY);

  const liquidCenterY = (surfaceY + cavityBottom) / 2;
  const liquidRadiusY = Math.min(52, Math.max(12, (cavityBottom - surfaceY) / 2 + 9));

  const isArcing = percent === 60 || percent === 80;
  const isOverdrive = percent === 100;

  let arcMarkup = '';
  if (isArcing) {
    const top = Math.max(24, surfaceY - 30);
    arcMarkup = `
      <g class="cell-arcs" aria-hidden="true">
        <path d="M22 ${(top + 14).toFixed(1)} L35 ${(top + 2).toFixed(1)} L29 ${(top + 18).toFixed(1)} L42 ${(top + 9).toFixed(1)}" />
        <path d="M80 ${(top + 4).toFixed(1)} L67 ${(top + 16).toFixed(1)} L73 ${(top + 22).toFixed(1)} L60 ${(top + 34).toFixed(1)}" />
        <path d="M28 ${(top + 40).toFixed(1)} L35 ${(top + 32).toFixed(1)} L31 ${(top + 26).toFixed(1)}" />
      </g>`;
  }

  let overdriveMarkup = '';
  if (isOverdrive) {
    overdriveMarkup = `
      <g class="od-core" aria-hidden="true">
        <circle cx="50" cy="86" r="42" fill="url(#${uid}-glow)" opacity=".95" />
        <g class="od-ring od-ring-a">
          <ellipse cx="50" cy="86" rx="33" ry="11" fill="none" stroke="var(--tier-od-wave)" stroke-width="2.6" />
        </g>
        <g class="od-ring od-ring-b">
          <ellipse cx="50" cy="86" rx="33" ry="11" transform="rotate(62 50 86)" fill="none" stroke="var(--coral)" stroke-width="2.4" />
        </g>
        <g class="od-ring od-ring-c">
          <ellipse cx="50" cy="86" rx="26" ry="26" fill="none" stroke="var(--tier-od)" stroke-width="1.8" stroke-dasharray="5 7" />
        </g>
        <circle cx="50" cy="86" r="16" fill="var(--tier-od)" opacity=".45" />
        <path class="od-star" d="M50 60l5.4 20.6L76 86l-20.6 5.4L50 112l-5.4-20.6L24 86l20.6-5.4z" fill="var(--tier-od-wave)" />
      </g>`;
  }

  const markup = `
    <svg class="cell-svg" data-tier="${tier}" style="${tierVars}" viewBox="0 0 100 150" role="img" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id="${uid}-clip">
          <rect x="8" y="${cavityTop}" width="84" height="${cavityHeight}" rx="19" />
        </clipPath>
        <radialGradient id="${uid}-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="var(--tier-wave)" stop-opacity=".55" />
          <stop offset="100%" stop-color="var(--tier)" stop-opacity="0" />
        </radialGradient>
        <linearGradient id="${uid}-glass" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#FFF6E4" stop-opacity=".34" />
          <stop offset="42%" stop-color="#FFF6E4" stop-opacity=".16" />
          <stop offset="100%" stop-color="#FFF6E4" stop-opacity=".08" />
        </linearGradient>
      </defs>

      <ellipse class="cell-aura" cx="50" cy="86" rx="46" ry="68" fill="url(#${uid}-glow)" />

      <rect class="cell-glass" x="2" y="16" width="96" height="124" rx="24" fill="url(#${uid}-glass)" />
      <path class="cell-glass-shade" d="M72 16h2c13 0 22 9 22 22v80c0 13-9 22-22 22h-2z" />
      <rect class="cell-glass-light" x="8" y="28" width="10" height="98" rx="5" />

      <g clip-path="url(#${uid}-clip)">
        <g class="cell-liquid-body">
          <g class="cell-wave">
            <path class="cell-liquid" d="${fillPath}" fill="var(--tier)" opacity=".96" />
            <path class="cell-wave-line" d="${crestPath}" stroke="var(--tier-wave)" stroke-width="3" fill="none" opacity=".8" />
          </g>
        </g>
        <ellipse class="cell-liquid-glow" cx="50" cy="${liquidCenterY.toFixed(1)}" rx="40" ry="${liquidRadiusY.toFixed(1)}" fill="url(#${uid}-glow)" />
        ${arcMarkup}
        ${overdriveMarkup}
      </g>

      <path d="M6 40c-3 22-3 52 1 74" class="cell-sheen" stroke-width="5" opacity=".42" />
      <path d="M90 46c2 20 2 44-1 62" class="cell-sheen" stroke-width="2" opacity=".18" />

      <rect class="cell-cap" x="6" y="4" width="88" height="14" rx="7" fill="var(--space-200, #8B7BE0)" />
      <rect x="6" y="13" width="88" height="5" rx="2.5" fill="var(--space-400, #4B3A92)" />
      <rect x="28" y="6.5" width="44" height="4" rx="2" fill="#FFF6E4" opacity=".6" />
      <rect class="cell-terminal" x="43" y="0" width="14" height="6" rx="3" fill="#FFF6E4" />
      <rect x="6" y="138" width="88" height="9" rx="4.5" fill="var(--space-400, #4B3A92)" />
      <rect x="22" y="141" width="56" height="3" rx="1.5" fill="#FFF6E4" opacity=".5" />
    </svg>`;

  const host = document.createElement('div');
  host.innerHTML = markup.trim();
  return host.firstElementChild;
}

/* ================================== 07 RACK ================================ */

function squashCell(cell) {
  if (!cell || prefersReducedMotion) return;
  const art = cell.querySelector('.cell-svg');
  if (!art) return;

  art.getAnimations().forEach((animation) => animation.cancel());
  trackAnimation(art.animate(
    [
      { transform: 'scale(1, 1)' },
      { transform: 'scale(1.07, 0.9)' },
      { transform: 'scale(0.98, 1.04)' },
      { transform: 'scale(1, 1)' }
    ],
    { duration: CONFIG.timings.squash, easing: SPRING_EASING }
  ));
}

function createCellButton(percent) {
  const tier = tierFor(percent);
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'cell';
  const stake = percent * CONFIG.stakeMultiplier;
  button.dataset.percent = String(percent);
  button.dataset.tier = tier;
  button.dataset.stake = String(stake);
  button.setAttribute('aria-label', `${percent} percent wager. Correct answer pays ${formatScore(stake)} points.`);
  button.title = `${percent}% wager · ${formatScore(stake)} points if correct`;
  button.append(createCell(percent));
  button.style.setProperty('--bob', String(percent * 7));

  const label = document.createElement('span');
  label.className = 'cell-label';
  label.textContent = `${percent}%`;
  label.setAttribute('aria-hidden', 'true');
  button.append(label);

  button.addEventListener('pointerdown', () => {
    squashCell(button);
  });

  button.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    if (event.repeat) return;
    squashCell(button);
  });

  const highStakes = tier === 'high' || tier === 'overdrive';

  button.addEventListener('pointerenter', (event) => {
    if (event.pointerType !== 'mouse') return;
    if (highStakes) requestHighStakes(true);
  });

  button.addEventListener('pointerleave', () => {
    if (highStakes) requestHighStakes(false);
  });

  button.addEventListener('focus', () => {
    if (highStakes) requestHighStakes(true);
  });

  button.addEventListener('blur', () => {
    if (highStakes) requestHighStakes(false);
  });

  button.addEventListener('click', () => {
    selectCell(button);
  });

  return button;
}

function updateWagerBar() {
  if (!els.wagerBar || !els.wagerButton) return;
  const percent = state.selectedPercent;
  const ready = state.phase === 'teaser' && Number.isFinite(percent) && !runtime.busy;
  els.wagerBar.classList.toggle('is-ready', ready);
  els.wagerButton.disabled = !ready;
  if (ready) {
    els.wagerButton.textContent = `Wager the ${percent}%`;
    els.wagerButton.setAttribute('aria-label', `Wager the ${percent} percent battery`);
  } else {
    els.wagerButton.setAttribute('aria-label', 'Choose a battery first');
  }
}

function hideWagerBar() {
  if (els.wagerBar) els.wagerBar.classList.remove('is-ready');
  if (els.wagerButton) els.wagerButton.disabled = true;
}

function selectCell(button) {
  if (!button || state.phase !== 'teaser' || runtime.busy || runtime.transitioning) return;
  const percent = Number(button.dataset.percent);
  if (!Number.isFinite(percent)) return;

  /* Choosing never fires. It sets the stake; the big Wager button fires. */
  state.selectedPercent = percent;
  state.pendingPod = null;
  els.rack?.querySelectorAll('.cell').forEach((cell) => {
    cell.classList.toggle('is-selected', cell === button);
  });
  mascot.setHighStakes(percent >= CONFIG.bigStake);
  setTeaserSub(`Wager the ${percent}%. Answer within 20 seconds.`);
  updateWagerBar();
  showTimerFull();
  persistRun('teaser');
  updateDebugReadout();
}

function fireWager() {
  if (state.phase !== 'teaser' || runtime.busy) return;
  const cell = els.rack?.querySelector('.cell.is-selected');
  if (!cell) return;
  hideWagerBar();
  startRoundClock();
  startTimer();
  beginPlugIn(cell);
}

/** Six short sparks at the reactor when the battery lands. */
function spawnPlugSpark(centerX, centerY) {
  if (prefersReducedMotion || !els.plugLayer) return;
  for (let index = 0; index < 8; index += 1) {
    const spark = document.createElement('span');
    spark.className = 'plug-spark';
    spark.style.left = `${(centerX - 3).toFixed(1)}px`;
    spark.style.top = `${(centerY - 3).toFixed(1)}px`;
    els.plugLayer.append(spark);
    const angle = (Math.PI * 2 * index) / 8 + Math.random() * 0.5;
    const distance = 26 + Math.random() * 26;
    const animation = trackAnimation(spark.animate(
      [
        { transform: 'translate(0, 0) scale(1)', opacity: 1 },
        { transform: `translate(${(Math.cos(angle) * distance).toFixed(1)}px, ${(Math.sin(angle) * distance).toFixed(1)}px) scale(0.2)`, opacity: 0 }
      ],
      { duration: 460, easing: 'cubic-bezier(0.2, 0.7, 0.4, 1)', fill: 'forwards' }
    ));
    animation.finished.catch(() => {}).then(() => spark.remove());
  }
}

function beginRackArrival() {
  const cells = [...(els.rack?.querySelectorAll('.cell.is-arriving') || [])];
  state.rackFirstDraw = false;
  if (!cells.length) return;

  if (prefersReducedMotion) {
    cells.forEach((cell) => {
      cell.classList.remove('is-arriving');
    });
    return;
  }

  cells.forEach((cell, index) => {
    const flight = trackAnimation(cell.animate(
      [
        { transform: 'translateX(-74px) scale(0.88)', opacity: 0 },
        { transform: 'translateX(9px) scale(1.035)', opacity: 1, offset: 0.72 },
        { transform: 'translateX(0) scale(1)', opacity: 1 }
      ],
      {
        duration: 430,
        delay: index * 60,
        easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)',
        fill: 'both'
      }
    ));
    flight.finished.catch(() => {}).then(() => {
      flight.cancel();
      if (!cell.isConnected || state.phase !== 'teaser') return;
      cell.classList.add('is-charging');
      for (let sparkIndex = 0; sparkIndex < 3; sparkIndex += 1) {
        const spark = document.createElement('span');
        spark.className = 'cell-spark';
        spark.style.setProperty('--sx', `${(sparkIndex - 1) * 10}px`);
        cell.append(spark);
        later(() => spark.remove(), 1150);
      }
      later(() => {
        cell.classList.remove('is-arriving', 'is-charging');
        cell.querySelectorAll('.cell-spark').forEach((spark) => spark.remove());
      }, 1260);
    });
  });
}

function updateRackLabel() {
  if (!els.rack) return;
  const remaining = state.rack.filter((entry) => !entry.spent).length;
  els.rack.setAttribute('aria-label', `${remaining} wager ${remaining === 1 ? 'cell' : 'cells'} remaining`);
}

function buildRack() {
  if (!els.rack) return;
  els.rack.classList.remove('is-locked');
  const fragment = document.createDocumentFragment();
  const remaining = state.rack.filter((entry) => !entry.spent);
  for (const entry of remaining) {
    const button = createCellButton(entry.percent);
    if (state.rackFirstDraw) button.classList.add('is-arriving');
    fragment.append(button);
  }
  els.rack.replaceChildren(fragment);
  hideWagerBar();
  updateRackLabel();
}

/* ================================ 08 CONDUITS ============================== */

let conduitLayoutFrame = 0;

function buildConduits() {
  if (!els.conduitLayer) return;
  const fragment = document.createDocumentFragment();

  for (let index = 0; index < 4; index += 1) {
    const group = svgNode('g', {
      class: 'conduit',
      'data-index': String(index)
    });
    group.append(
      svgNode('path', { class: 'conduit-halo' }),
      svgNode('path', { class: 'conduit-base' }),
      svgNode('path', { class: 'conduit-flow' }),
      svgNode('circle', { class: 'conduit-joint', r: '13' }),
      svgNode('circle', { class: 'conduit-joint-inner', r: '6' }),
      svgNode('circle', { class: 'conduit-light', r: '4.5' })
    );
    fragment.append(group);
  }

  els.conduitLayer.replaceChildren(fragment);
}

function scheduleConduitLayout() {
  if (conduitLayoutFrame) return;
  conduitLayoutFrame = requestAnimationFrame(() => {
    conduitLayoutFrame = 0;
    layoutConduits();
    positionDockedCell();
  });
}

/**
 * Draw four curves from socket ports to pod ports using live DOM rectangles.
 * Re-running this only updates path data, so resizing stays cheap.
 */
function layoutConduits() {
  if (!els.conduitLayer || !els.reactorSocket) return;

  const layerRect = els.conduitLayer.getBoundingClientRect();
  const socketRect = els.reactorSocket.getBoundingClientRect();
  const podRects = Array.from(document.querySelectorAll('.pod')).map((pod) =>
    pod.getBoundingClientRect()
  );

  if (layerRect.width < 2 || socketRect.width < 2 || podRects.length !== 4) return;
  if (podRects[0].width < 2) return;

  els.conduitLayer.setAttribute('viewBox', `0 0 ${layerRect.width} ${layerRect.height}`);

  /* The stacked layout below 720px hides the conduit layer, so only the
     horizontal socket → pod run needs paths. */
  const portFractions = [0.393, 0.487, 0.58, 0.673];

  for (let index = 0; index < 4; index += 1) {
    const group = els.conduitLayer.querySelector(`.conduit[data-index="${index}"]`);
    if (!group) continue;

    const pod = podRects[index];
    const startX = socketRect.right - layerRect.left - 6;
    const startY = socketRect.top - layerRect.top + socketRect.height * portFractions[index];
    const endX = pod.left - layerRect.left + 2;
    const endY = pod.top - layerRect.top + pod.height / 2;
    const c1x = startX + (endX - startX) * 0.44;
    const c2x = startX + (endX - startX) * 0.64;
    const path = `M ${startX.toFixed(1)} ${startY.toFixed(1)} C ${c1x.toFixed(1)} ${startY.toFixed(1)}, ${c2x.toFixed(1)} ${endY.toFixed(1)}, ${endX.toFixed(1)} ${endY.toFixed(1)}`;

    group.querySelectorAll('path').forEach((pathEl) => {
      pathEl.setAttribute('d', path);
    });

    const joint = group.querySelector('.conduit-joint');
    const jointInner = group.querySelector('.conduit-joint-inner');
    const light = group.querySelector('.conduit-light');
    if (joint) {
      joint.setAttribute('cx', startX.toFixed(1));
      joint.setAttribute('cy', startY.toFixed(1));
    }
    if (jointInner) {
      jointInner.setAttribute('cx', startX.toFixed(1));
      jointInner.setAttribute('cy', startY.toFixed(1));
    }
    if (light) {
      light.setAttribute('cx', (endX - 8).toFixed(1));
      light.setAttribute('cy', endY.toFixed(1));
    }
  }
}

/* ============================ 09 STAGE RUNTIME ============================= */

const MASCOT_STATES = Object.freeze([
  'idle',
  'highStakes',
  'thinking',
  'victory',
  'celebrateBig',
  'shortCircuit',
  'sadFlop'
]);
const POD_LETTERS = ['A', 'B', 'C', 'D'];

let socketPingTimer = 0;
let debugSquashTimers = [];

const runtime = {
  epoch: 0,
  busy: false,
  starting: false,
  docked: null,
  timers: new Set(),
  animations: new Set(),
  threatTimer: 0,
  transitioning: false
};

function trackAnimation(animation) {
  runtime.animations.add(animation);
  animation.finished
    .catch(() => {})
    .then(() => runtime.animations.delete(animation));
  return animation;
}

function later(callback, delay) {
  const id = window.setTimeout(() => {
    runtime.timers.delete(id);
    callback();
  }, Math.max(0, delay));
  runtime.timers.add(id);
  return id;
}

function wait(delay) {
  return new Promise((resolve) => {
    const id = window.setTimeout(() => {
      runtime.timers.delete(id);
      resolve();
    }, Math.max(0, delay));
    runtime.timers.add(id);
  });
}

async function apiFetch(path, options = {}) {
  if (STATIC_MODE) return staticApiFetch(path, options);

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 90000);

  try {
    const response = await fetch(appUrl(path), {
      ...options,
      headers: { 'content-type': 'application/json', ...(options.headers || {}) },
      signal: controller.signal
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(payload.error || `Request failed with ${response.status}`);
      error.status = response.status;
      error.code = payload.code;
      throw error;
    }
    return payload;
  } finally {
    window.clearTimeout(timer);
  }
}

function clearRuntime() {
  for (const id of runtime.timers) window.clearTimeout(id);
  runtime.timers.clear();
  for (const animation of runtime.animations) {
    try {
      animation.cancel();
    } catch (error) {
      /* Finished animations need no cleanup. */
    }
  }
  runtime.animations.clear();
}

/** Fade a fixed overlay away, then hide it. No circle or full-screen cover. */
async function fadeOverlayAway(layer, duration = CONFIG.timings.roundOut) {
  if (!layer || layer.hidden) return;
  layer.style.opacity = '1';
  if (!prefersReducedMotion) {
    const fade = trackAnimation(layer.animate(
      [{ opacity: 1 }, { opacity: 0 }],
      { duration, easing: 'ease-out', fill: 'forwards' }
    ));
    await fade.finished.catch(() => {});
    fade.cancel();
  }
  layer.hidden = true;
  layer.style.opacity = '';
}

/** Spring the new cells and pods in, one after another. */
function animateRoundIn(nodes, step = 18, y = 8) {
  nodes.forEach((node, index) => {
    trackAnimation(node.animate(
      [
        { opacity: 0.35, transform: `translateY(${y}px) scale(0.96)` },
        { opacity: 1, transform: 'translateY(0) scale(1)' }
      ],
      {
        duration: CONFIG.timings.roundEnter,
        delay: index * step,
        easing: 'cubic-bezier(0.22, 1.16, 0.36, 1)',
        fill: 'backwards'
      }
    ));
  });
}

/**
 * Round swap: one short crossfade plus a measured height settle.
 * The old question and pods fade out, the new text rises in, and the board
 * height eases to the new value so the stage never jumps.
 */
async function transitionToNextRound() {
  if (runtime.transitioning) return;
  runtime.transitioning = true;
  runtime.busy = true;
  const reduce = prefersReducedMotion;
  const board = document.querySelector('.q-board');

  try {
    /* The card fades while the old question settles, not before it. */
    const resultFade = fadeOverlayAway(els.resultLayer, CONFIG.timings.roundOut);
    if (els.app) els.app.inert = false;
    if (document.activeElement === els.resultNext) els.resultNext.blur();

    const oldHeight = board ? board.getBoundingClientRect().height : 0;
    const oldWords = board ? [...board.querySelectorAll('.q-word')] : [];
    const oldPods = getPods();

    if (!reduce && board) {
      board.classList.add('is-transitioning');
      board.classList.remove('is-round-enter');
      oldWords.forEach((word, index) => {
        trackAnimation(word.animate(
          [
            { opacity: 1, transform: 'translateY(0)' },
            { opacity: 0, transform: 'translateY(6px)' }
          ],
          { duration: 130, delay: Math.min(index * 5, 70), easing: 'ease-out', fill: 'forwards' }
        ));
      });
      oldPods.forEach((pod, index) => {
        trackAnimation(pod.animate(
          [
            { opacity: 1, transform: 'translateY(0)' },
            { opacity: 0.45, transform: 'translateY(5px)' }
          ],
          { duration: 140, delay: index * 12, easing: 'ease-out', fill: 'forwards' }
        ));
      });
      await wait(130);
    }
    await resultFade;
    if (state.phase !== 'resolving') return;

    if (board) board.style.height = `${oldHeight}px`;
    /* Reduced motion: hide the app for the instant swap, then use one fade. */
    if (reduce && els.app) els.app.style.opacity = '0';
    startNextRound({ entrance: false });
    if (!board || state.phase !== 'teaser') return;

    board.style.height = 'auto';
    const newHeight = board.getBoundingClientRect().height;
    board.style.height = `${oldHeight}px`;
    board.classList.add('is-round-enter');

    if (!reduce) {
      /* Start the rack and pods at once, so they never show a visible frame
         before their entrance. The board height settles underneath them. */
      animateRoundIn([...els.rack.querySelectorAll('.cell')], 12);
      animateRoundIn(getPods(), 10, 6);

      if (Math.abs(newHeight - oldHeight) > 1) {
        const height = trackAnimation(board.animate(
          [{ height: `${oldHeight}px` }, { height: `${newHeight}px` }],
          {
            duration: CONFIG.timings.roundHeight,
            easing: 'cubic-bezier(0.22, 0.9, 0.32, 1)',
            fill: 'forwards'
          }
        ));
        await height.finished.catch(() => {});
        height.cancel();
      }
      board.style.height = '';
      await wait(240);
    } else {
      board.style.height = '';
      const fade = trackAnimation(els.app.animate(
        [{ opacity: 0 }, { opacity: 1 }],
        { duration: CONFIG.timings.roundFade, easing: 'ease-out' }
      ));
      await fade.finished.catch(() => {});
    }
  } finally {
    if (els.app) els.app.style.opacity = '';
    if (board) {
      board.style.height = '';
      board.classList.remove('is-transitioning');
      if (reduce) board.classList.remove('is-round-enter');
    }
    runtime.transitioning = false;
    runtime.busy = false;
  }
}

/** Fade from the result card into the final summary. */
async function showSummaryWithFade() {
  await fadeOverlayAway(els.resultLayer, CONFIG.timings.roundOut);
  if (state.phase !== 'resolving') return;
  if (!els.summaryLayer) return;
  els.summaryLayer.style.opacity = '0';
  showSummary();
  const fade = trackAnimation(els.summaryLayer.animate(
    [{ opacity: 0 }, { opacity: 1 }],
    { duration: prefersReducedMotion ? 120 : 220, easing: 'ease-out' }
  ));
  await fade.finished.catch(() => {});
  els.summaryLayer.style.opacity = '';
}

/** Fade the menu or summary away, then start the chosen run underneath. */
async function enterRunFromOverlay() {
  const overlay = els.summaryLayer && !els.summaryLayer.hidden ? els.summaryLayer : els.screenLayer;
  await fadeOverlayAway(overlay, CONFIG.timings.roundOut);
  startNewGame();
  if (!els.app) return;
  const fade = trackAnimation(els.app.animate(
    [{ opacity: 0.55 }, { opacity: 1 }],
    { duration: prefersReducedMotion ? 140 : 240, easing: 'ease-out' }
  ));
  await fade.finished.catch(() => {});
}

/** Fade the menu in after a run ends. */
function showMenuWithFade() {
  showMenu();
  if (!els.screenLayer) return;
  trackAnimation(els.screenLayer.animate(
    [{ opacity: 0 }, { opacity: 1 }],
    { duration: prefersReducedMotion ? 120 : 220, easing: 'ease-out' }
  ));
}

/** One geometry path for the initial plug flight and later viewport changes. */
function getDockGeometry(wrapper, well) {
  const wrapperLeft = Number.parseFloat(wrapper.style.left);
  const wrapperTop = Number.parseFloat(wrapper.style.top);
  const wrapperWidth = Number.parseFloat(wrapper.style.width);
  const wrapperHeight = Number.parseFloat(wrapper.style.height);
  if (![wrapperLeft, wrapperTop, wrapperWidth, wrapperHeight].every(Number.isFinite)) return null;
  if (wrapperWidth < 2 || wrapperHeight < 2) return null;

  const wellRect = well.getBoundingClientRect();
  if (wellRect.width < 2 || wellRect.height < 2) return null;

  /* The plug layer is anchored to the document, so the socket must be measured
     in document coordinates too. This keeps the battery in the reactor when
     the page scrolls. */
  const scrollX = window.scrollX || window.pageXOffset || 0;
  const scrollY = window.scrollY || window.pageYOffset || 0;

  /* The SVG keeps its 2:3 ratio inside a flexible button, so measure the art
     itself: height-limited when the slot is narrow, width-limited when wide. */
  const artWidth = Math.min(wrapperWidth, (wrapperHeight * 100) / 150);
  const artHeight = (artWidth * 150) / 100;
  const scale = Math.max(
    0.18,
    Math.min(wellRect.width / artWidth, wellRect.height / artHeight) * 0.96
  );
  const x = wellRect.left + scrollX + wellRect.width / 2 - (wrapperLeft + wrapperWidth / 2);
  const y = wellRect.top + scrollY + wellRect.height / 2 - (wrapperTop + wrapperHeight / 2);
  return {
    x,
    y,
    scale,
    transform: `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${scale.toFixed(4)})`
  };
}

/** Reposition a docked or flying cell after a viewport change. */
function positionDockedCell() {
  const docked = runtime.docked;
  if (!docked || !docked.wrapper || !docked.wrapper.isConnected) return;

  /* A layout observer also fires when the rack shrinks. Never cancel the
     500 ms flight for that; the flight owns the transform until it lands. */
  if (docked.flight) return;

  const well = els.reactorSocket ? els.reactorSocket.querySelector('.socket-well') : null;
  if (!well) return;

  const geometry = getDockGeometry(docked.wrapper, well);
  if (!geometry) return;

  /* A resize during the flight settles the cell at the resized socket at once. */
  if (docked.flight) {
    const flight = docked.flight;
    docked.flight = null;
    try {
      flight.cancel();
    } catch (error) {
      /* A finished flight needs no cancel. */
    }
  }

  docked.wrapper.style.transform = geometry.transform;
  docked.x = geometry.x;
  docked.y = geometry.y;
  docked.scale = geometry.scale;
  docked.baseTransform = geometry.transform;
}

/* ------------------------------ mascot API ------------------------------- */

const mascot = {
  current: 'idle',

  setState(name) {
    if (!MASCOT_STATES.includes(name) || name === this.current) return false;
    this.current = name;
    if (els.mascotSlot) els.mascotSlot.dataset.mascotState = name;
    updateDebugReadout();
    return true;
  },

  setHighStakes(active) {
    if (active) {
      if (this.current === 'idle' || this.current === 'highStakes') this.setState('highStakes');
    } else if (this.current === 'highStakes') {
      this.setState('idle');
    }
  }
};

window.mascot = mascot;

function requestHighStakes(active) {
  window.clearTimeout(runtime.threatTimer);
  runtime.threatTimer = 0;

  if (active) {
    if (state.phase === 'teaser' && !runtime.busy) mascot.setHighStakes(true);
    return;
  }

  runtime.threatTimer = window.setTimeout(() => {
    runtime.threatTimer = 0;
    if (state.phase === 'teaser' && !runtime.busy) mascot.setHighStakes(false);
  }, CONFIG.timings.threatDecay);
}

/* ---------------------------- stage utilities ---------------------------- */

function setSocketStatus(text) {
  if (els.socketStatus) els.socketStatus.textContent = text;
}

function announceStage(text) {
  if (els.stageAnnouncer) els.stageAnnouncer.textContent = text;
}

function updateDockNote(remaining) {
  if (!els.dockNote) return;
  if (remaining <= 0) {
    els.dockNote.textContent = 'Rack spent';
  } else {
    els.dockNote.textContent = `${remaining} ${remaining === 1 ? 'cell' : 'cells'} left`;
  }
}

function getPods() {
  return Array.from(document.querySelectorAll('.pod'));
}

function podLetter(index) {
  return POD_LETTERS[index] || '?';
}

function setPodsReadyState(ready) {
  if (els.podsLabelText) els.podsLabelText.textContent = ready ? 'Pods ready' : 'Pods locked';
  if (els.podsLabelIcon) els.podsLabelIcon.setAttribute('href', ready ? '#i-spark' : '#i-lock');
}

function resetPod(pod, index) {
  if (!pod) return;
  /* Cancel a filled round-swap fade. Finished Web Animations stay in effect
     with fill:forwards, and would leave this pod at 45% opacity later. */
  pod.getAnimations().forEach((animation) => animation.cancel());
  pod.classList.remove('is-open', 'is-surging', 'is-chosen', 'is-correct', 'is-wrong', 'is-muted', 'is-hit', 'is-unbolting');
  const shield = pod.querySelector('.pod-shield');
  shield?.getAnimations().forEach((animation) => animation.cancel());
  ['--plate-dx', '--plate-dy', '--plate-lift', '--plate-lift-x', '--plate-spin-a', '--plate-spin-b', '--plate-duration']
    .forEach((name) => shield?.style.removeProperty(name));
  pod.querySelectorAll('.shield-bolt').forEach((bolt) => {
    bolt.getAnimations().forEach((animation) => animation.cancel());
  });
  pod.querySelectorAll('.pod-shard').forEach((shard) => shard.remove());
  /* Seal the answer layer: no text in the DOM, nothing for assistive tech. */
  const copy = pod.querySelector('.pod-copy');
  if (copy) copy.setAttribute('aria-hidden', 'true');
  const answer = pod.querySelector('.pod-answer');
  if (answer) answer.textContent = '';
  pod.disabled = true;
  pod.removeAttribute('aria-disabled');
  pod.setAttribute('aria-label', `Answer pod ${podLetter(index)}, locked`);
  const ready = pod.querySelector('.pod-ready');
  if (ready) ready.textContent = 'Ready';
}

/* ----------------------------- questions + pods ---------------------------- */

function currentQuestion() {
  return state.deck[state.round - 1] || state.deck[0] || null;
}

function currentRackEntry() {
  return state.rack.find((entry) => entry.percent === state.selectedPercent) || null;
}

function setTeaserSub(text) {
  if (els.teaserSub) els.teaserSub.textContent = text;
}

function isQuestionKey(word, index) {
  const clean = word.replace(/[^A-Za-z0-9%.]/g, '');
  if (!clean) return false;
  if (/\d/.test(clean)) return true;
  return index > 0 && /^[A-Z]/.test(clean);
}

/** Split the question into springy word spans; numbers and names get a marker. */
function renderQuestionWords(text) {
  const node = els.questionText;
  if (!node) return;

  node.textContent = '';
  node.setAttribute('aria-label', text);

  const words = String(text).split(/\s+/).filter(Boolean);
  words.forEach((word, index) => {
    const span = document.createElement('span');
    span.className = 'q-word';
    span.style.setProperty('--i', String(index));
    span.setAttribute('aria-hidden', 'true');
    if (isQuestionKey(word, index)) span.classList.add('is-key');
    span.textContent = word;
    node.append(span);
    if (index < words.length - 1) node.append(document.createTextNode(' '));
  });

  /* Keep a long question compact so the rig and pods stay clear of the dock. */
  const board = node.closest('.q-board');
  if (board) board.classList.toggle('is-long', String(text).length > 120);
}

function loadQuestion(index) {
  const question = state.deck[index];
  if (!question) return;

  state.lastExplanation = '';
  if (els.categoryLabel) els.categoryLabel.textContent = question.categoryLabel || question.category || 'Trivia';
  renderQuestionWords(question.question);
  setTeaserSub('Pick a cell. Right answers pay 10 points per 1%.');

  const pill = document.querySelector('.category-pill');
  if (pill) {
    pill.classList.remove('is-pop');
    void pill.offsetWidth;
    pill.classList.add('is-pop');
  }

  /* Answers stay out of the DOM until the wager is locked. */
  getPods().forEach((pod, podIndex) => {
    resetPod(pod, podIndex);
  });

  setPodsReadyState(false);
  updateDebugReadout();
}

function setupPods() {
  getPods().forEach((pod, index) => {
    pod.addEventListener('pointerdown', () => {
      if (!pod.disabled) playSfx('lock');
    });
    pod.addEventListener('click', () => {
      if (pod.disabled) return;
      resolveAnswer(index);
    });
  });

  if (els.resultNext) {
    els.resultNext.addEventListener('click', () => {
      advanceAfterResult();
    });
  }

  if (els.wagerButton) {
    els.wagerButton.addEventListener('click', fireWager);
  }

  if (els.summaryAgain) {
    els.summaryAgain.addEventListener('click', () => {
      beginRun(state.mode, state.mode === 'archive' ? { date: state.archiveDate } : {});
    });
  }

  [els.resultLayer, els.summaryLayer].forEach((layer) => {
    if (layer) layer.addEventListener('keydown', trapModalFocus);
  });
}

/** Keep Tab inside the open result card, including its sound toggle. */
function trapModalFocus(event) {
  if (event.key !== 'Tab') return;
  const layer = event.currentTarget;
  const focusables = Array.from(layer.querySelectorAll('button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'))
    .filter((element) => element.getClientRects().length > 0);
  if (!focusables.length) {
    event.preventDefault();
    return;
  }

  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

/** Write the four answers only after the wager is locked and the pods open. */
function populatePodAnswers() {
  const question = currentQuestion();
  if (!question) return;
  getPods().forEach((pod, index) => {
    const copy = pod.querySelector('.pod-copy');
    const answer = pod.querySelector(`.pod-answer[data-answer-index="${index}"]`);
    if (answer) answer.textContent = question.answers[index] || '';
    if (copy) copy.removeAttribute('aria-hidden');
  });
}

function enableAnswerPods() {
  const question = currentQuestion();
  const pods = getPods();

  pods.forEach((pod, index) => {
    pod.disabled = false;
    pod.setAttribute('aria-label', `Answer pod ${podLetter(index)}: ${question.answers[index]}`);
  });

  if (els.podsLabelText) els.podsLabelText.textContent = 'Pick one';
  if (els.podsLabelIcon) els.podsLabelIcon.setAttribute('href', '#i-spark');

  const firstPod = pods[0];
  if (firstPod) {
    window.requestAnimationFrame(() => {
      if (state.phase === 'answering') firstPod.focus({ preventScroll: true });
    });
  }

}

function bumpScore() {
  if (!els.scoreCore || prefersReducedMotion) return;
  els.scoreCore.classList.remove('is-bumping');
  void els.scoreCore.offsetWidth;
  els.scoreCore.classList.add('is-bumping');
  later(() => {
    els.scoreCore?.classList.remove('is-bumping');
  }, CONFIG.timings.scoreBump);
}

function animateQuestionIn() {
  if (prefersReducedMotion) return;

  const board = document.querySelector('.q-board');
  if (board) {
    board.getAnimations().forEach((animation) => animation.cancel());
    trackAnimation(board.animate(
      [
        { transform: 'translateY(7px) scale(0.994)' },
        { transform: 'translateY(-1px) scale(1.002)', offset: 0.68 },
        { transform: 'translateY(0) scale(1)' }
      ],
      { duration: CONFIG.timings.resultIn, easing: SPRING_EASING }
    ));
  }

  if (els.teaserSub) {
    els.teaserSub.getAnimations().forEach((animation) => animation.cancel());
    trackAnimation(els.teaserSub.animate(
      [
        { opacity: 0.3, transform: 'translateY(6px)' },
        { opacity: 1, transform: 'translateY(0)' }
      ],
      { duration: CONFIG.timings.resultIn, delay: 220, easing: SPRING_EASING }
    ));
  }
}

/* ------------------------------ resolution ------------------------------- */

function unlockAnswerPods() {
  getPods().forEach((pod, index) => {
    pod.disabled = false;
    pod.classList.remove('is-chosen', 'is-correct', 'is-wrong', 'is-muted');
    const status = pod.querySelector('.pod-ready');
    if (status) status.textContent = 'Ready';
    pod.setAttribute('aria-label', `Answer pod ${podLetter(index)}`);
  });
  if (els.podsLabelText) els.podsLabelText.textContent = 'Choose the answer you trust.';
  setPodsReadyState(true);
  updateDebugReadout();
}

async function resolveAnswer(podIndex) {
  if (state.phase !== 'answering' || runtime.busy || !runtime.docked || state.answerPending) return;
  stopTimer();

  const question = currentQuestion();
  const entry = currentRackEntry();
  const pods = getPods();
  const chosen = pods[podIndex];

  if (!question || !entry || !chosen || chosen.disabled) return;

  state.answerPending = true;
  let roundToken;
  try {
    roundToken = await (state.roundTokenPromise || requestRoundToken());
  } catch (error) {
    state.answerPending = false;
    console.warn('[Parsec] Round start failed:', error.message);
    setTeaserSub('The reactor link dropped. Try the wager again.');
    setSocketStatus('Link dropped · try the wager again');
    return;
  }

  pods.forEach((pod) => {
    pod.disabled = true;
    if (pod !== chosen) {
      const status = pod.querySelector('.pod-ready');
      if (status) status.textContent = 'Locked';
    }
  });
  state.answerPending = false;
  if (els.podsLabelText) els.podsLabelText.textContent = 'Pods locked';

  /* Keep the outcome sealed until the server has graded the pick. */
  chosen.classList.add('is-chosen');
  const chosenStatus = chosen.querySelector('.pod-ready');
  if (chosenStatus) chosenStatus.textContent = 'Locked in';

  setTeaserSub('Answer locked. Checking the reactor.');
  setSocketStatus('Answer locked · checking');
  updateDebugReadout();

  let grade;
  try {
    grade = await apiFetch('/api/answer', {
      method: 'POST',
      body: JSON.stringify({
        date: state.runDate,
        setId: state.runSetId,
        questionId: question.id,
        answerIndex: podIndex,
        runToken: state.runToken,
        roundToken
      })
    });
  } catch (error) {
    console.warn('[Parsec] Grade failed:', error.message);
    state.pendingPod = null;
    persistRun('plugged');
    unlockAnswerPods();
    setTeaserSub('The reactor link dropped. Pick an answer again.');
    setSocketStatus('Link dropped · pick again');
    return;
  }

  if (!Number.isInteger(grade.correctIndex) || grade.correctIndex < 0 || grade.correctIndex > 3) {
    state.pendingPod = null;
    persistRun('plugged');
    unlockAnswerPods();
    setTeaserSub('The reactor link dropped. Pick an answer again.');
    setSocketStatus('Link dropped · pick again');
    return;
  }

  acceptRunToken(grade);
  state.lastExplanation = typeof grade.explanation === 'string' ? grade.explanation : '';
  state.lastOutcome = grade.correct ? 'win' : 'loss';
  state.pendingPod = podIndex;
  setTeaserSub('Answer locked. The cell is draining.');
  setSocketStatus('Answer locked · cell draining');
  persistRun('answered', { pendingPod: podIndex });

  await playAnswerBeat(Boolean(grade.correct), podIndex, grade.correctIndex);
  if (state.phase !== 'resolving') return;
  showRoundResult(Boolean(grade.correct), grade.correctIndex);
}

function openModal(layer, focusTarget) {
  if (!layer) return;
  layer.hidden = false;
  if (els.app) els.app.inert = true;

  const card = layer.querySelector('.result-card');
  if (card) {
    card.getAnimations().forEach((animation) => animation.cancel());
    if (!prefersReducedMotion) {
      trackAnimation(card.animate(
        [
          { transform: 'translateY(26px) scale(0.92)' },
          { transform: 'translateY(-5px) scale(1.015)', offset: 0.62 },
          { transform: 'translateY(0) scale(1)' }
        ],
        { duration: CONFIG.timings.resultIn * 1.5, easing: SPRING_EASING }
      ));
    }
  }

  window.requestAnimationFrame(() => {
    focusTarget?.focus({ preventScroll: true });
  });
}

function showRoundResult(correct, correctIndex = null) {
  const question = currentQuestion();
  const entry = currentRackEntry();
  const points = correct && entry ? entry.stake : 0;
  /* A failed reveal leaves no index. Never invent answer A. */
  const hasCorrect = Number.isInteger(correctIndex);
  const correctLetter = hasCorrect ? podLetter(correctIndex) : '';
  const correctAnswer = hasCorrect ? (question?.answers?.[correctIndex] || '') : '';
  const explanation = state.lastExplanation || question?.explanation || question?.fact || '';

  if (els.resultCard) {
    els.resultCard.classList.toggle('is-loss', !correct);
  }
  if (els.resultEyebrow) {
    els.resultEyebrow.textContent = `Round ${pad2(state.round)} / ${CONFIG.rounds} · ${correct ? 'correct' : 'short circuit'}`;
  }
  if (els.resultTitle) {
    if (correct) tickNumber(els.resultTitle, points, '+');
    else els.resultTitle.textContent = '0 pts';
  }
  if (els.resultCopy) {
    els.resultCopy.textContent = correct ? 'The reactor holds.' : 'The reactor shorted.';
  }
  if (els.resultAnswer) {
    els.resultAnswer.hidden = !hasCorrect;
    els.resultAnswer.textContent = hasCorrect
      ? `Correct answer · ${correctLetter} — ${correctAnswer}`
      : '';
  }
  if (els.resultExplanation) {
    els.resultExplanation.textContent = explanation;
    els.resultExplanation.hidden = !explanation;
  }
  if (els.resultTotal) els.resultTotal.textContent = `Total Score ${formatScore(state.score)}`;
  if (els.resultNext) els.resultNext.textContent = state.round >= CONFIG.rounds ? 'See results' : 'Next round';

  openModal(els.resultLayer, els.resultNext);
  announceStage(
    correct
      ? `Round ${state.round} correct. Plus ${points} points.${explanation ? ` ${explanation}` : ''} Total Score ${state.score}.`
      : hasCorrect
        ? `Round ${state.round} short circuit. No points. The correct answer is ${correctLetter}, ${correctAnswer}.${explanation ? ` ${explanation}` : ''} Total Score ${state.score}.`
        : `Round ${state.round} short circuit. No points. Total Score ${state.score}.`
  );
}

async function advanceAfterResult() {
  if (state.phase !== 'resolving' || runtime.busy) return;

  if (state.round >= CONFIG.rounds) {
    await showSummaryWithFade();
    return;
  }

  await transitionToNextRound();
}

function readBestScore() {
  const stored = Number.parseInt(readStorage(STORAGE_KEYS.best) || '0', 10);
  return Number.isFinite(stored) && stored > 0 ? stored : 0;
}

function writeBestScore(score) {
  writeStorage(STORAGE_KEYS.best, score);
}

async function copySummaryResult() {
  const button = els.summaryCopyResult;
  if (!button) return;
  const text = window.QuenblyRanks.resultText('parsec', state.score);
  button.disabled = true;
  try {
    await window.QuenblyRanks.copyText(text);
    button.textContent = 'Copied';
    if (els.summaryStatus) els.summaryStatus.textContent = 'Result copied.';
  } catch (error) {
    button.textContent = 'Copy failed';
    if (els.summaryStatus) els.summaryStatus.textContent = text;
    console.warn('[Parsec] copy failed:', error?.message || error);
  }
  window.setTimeout(() => {
    button.disabled = false;
    button.textContent = 'Copy result';
  }, 1800);
}

function showSummary() {
  if (!setPhase('summary')) return;
  if (els.resultLayer) els.resultLayer.hidden = true;

  /* The run is finished. Clear only the save that belongs to this run, so a
     finished Unlimited run never wipes a Daily that can still be continued. */
  const finishedSave = readSavedRun();
  if (finishedSave && finishedSave.mode === state.mode) clearSavedRun();
  if (els.summaryAgain) els.summaryAgain.hidden = state.mode !== 'unlimited';
  if (els.summaryCopyResult) {
    els.summaryCopyResult.disabled = false;
    els.summaryCopyResult.textContent = 'Copy result';
  }

  const spent = state.rack.filter((entry) => entry.spent).length;
  const correct = state.stats.correct;
  const answered = Math.max(1, state.stats.answered);
  const accuracy = Math.round((correct / answered) * 100);
  const rank = window.QuenblyRanks.rankFor('parsec', state.score);

  if (els.summaryEyebrow) {
    els.summaryEyebrow.textContent = state.runLabel ? `${state.runLabel} · complete` : 'Run complete';
  }
  if (els.summaryTitle) els.summaryTitle.textContent = `Total Score ${formatScore(state.score)}`;
  if (els.summaryCopy) els.summaryCopy.textContent = `You answered ${correct} of ${state.stats.answered} correctly (${accuracy}%). ${rank}`;
  saveDailyResult(state.score, correct);

  if (els.summaryCorrect) els.summaryCorrect.textContent = `${correct} / ${CONFIG.rounds}`;
  if (els.summaryBest) els.summaryBest.textContent = `+${formatScore(state.stats.biggestWin)}`;
  if (els.summarySpent) els.summarySpent.textContent = `${spent} / ${CONFIG.rackPercents.length}`;
  if (els.summaryRounds) els.summaryRounds.textContent = String(CONFIG.rounds);
  setRunStatus(els.summaryStatus, '');

  const previousBest = readBestScore();
  const isNewBest = state.score > previousBest;
  const best = isNewBest ? state.score : previousBest;
  if (isNewBest) writeBestScore(best);
  if (els.summaryRecord) {
    els.summaryRecord.textContent = isNewBest
      ? `New personal best · ${formatScore(best)}`
      : best > 0
        ? `Personal best · ${formatScore(best)}`
        : 'No personal best yet';
    els.summaryRecord.classList.toggle('is-new-best', isNewBest);
  }

  const recordAnnouncement = isNewBest
    ? ` New personal best: ${state.score}.`
    : best > 0
      ? ` Personal best: ${best}.`
      : ' No personal best yet.';
  openModal(els.summaryLayer, els.summaryAgain);
  announceStage(`Run complete. ${correct} of ${CONFIG.rounds} correct. Total Score ${state.score}. ${rank}${recordAnnouncement}`);
  playSfx('end');
}

/* ------------------------------- screens -------------------------------- */

let screenReturn = 'menu';
let screenPaused = false;
let screenPausedAnimations = [];
let archiveDays = [];
let archiveLoaded = false;

function formatArchiveDate(date) {
  return formatShortDate(date, { year: true });
}

function showArchiveAnswers(record) {
  if (!record) return;
  if (els.archiveMain) els.archiveMain.hidden = true;
  if (els.archiveAnswers) els.archiveAnswers.hidden = false;
  if (els.archiveBack) els.archiveBack.textContent = 'Back';
  if (els.archiveAnswersEyebrow) els.archiveAnswersEyebrow.textContent = 'Answers';
  if (els.archiveAnswersTitle) {
    els.archiveAnswersTitle.textContent = `Run #${pad2(record.runNumber)} · ${formatArchiveDate(record.date)}`;
  }
  if (!els.archiveAnswersList) return;

  const fragment = document.createDocumentFragment();
  record.questions.forEach((question, index) => {
    const item = document.createElement('li');
    item.className = 'archive-answer';

    const tag = document.createElement('span');
    tag.className = 'archive-answer-tag';
    tag.textContent = `Question ${index + 1} · ${question.categoryLabel || question.category}`;
    item.append(tag);

    const text = document.createElement('p');
    text.className = 'archive-answer-q';
    text.textContent = question.question;
    item.append(text);

    const answer = document.createElement('p');
    answer.className = 'archive-answer-pick';
    answer.textContent = `Right answer · ${podLetter(question.correctIndex)} — ${question.answers[question.correctIndex]}`;
    item.append(answer);

    const explanation = question.explanation || question.fact || '';
    if (explanation) {
      const note = document.createElement('p');
      note.className = 'archive-answer-note';
      note.textContent = explanation;
      item.append(note);
    }

    fragment.append(item);
  });
  els.archiveAnswersList.replaceChildren(fragment);
  window.requestAnimationFrame(() => els.archiveAnswersBack?.focus({ preventScroll: true }));
}

function showArchiveList() {
  if (els.archiveAnswers) els.archiveAnswers.hidden = true;
  if (els.archiveMain) els.archiveMain.hidden = false;
  if (els.archiveBack) els.archiveBack.textContent = 'Back';
  window.requestAnimationFrame(() => els.archiveStart?.focus({ preventScroll: true }));
}

/* The player's own finished Daily days, above the world archive. */
function renderMyDays() {
  if (!els.myDaysList || !els.myDaysEmpty) return;
  const entries = readHistory()
    .filter((entry) => entry.game === 'parsec')
    .sort((a, b) => b.date.localeCompare(a.date) || (b.at || 0) - (a.at || 0));

  els.myDaysEmpty.hidden = entries.length > 0;
  els.myDaysEmpty.textContent = 'No finished days yet.';
  els.myDaysList.replaceChildren();

  const fragment = document.createDocumentFragment();
  entries.forEach((entry) => {
    const item = document.createElement('li');
    item.className = 'my-day';

    const date = document.createElement('span');
    date.className = 'my-day-date';
    date.textContent = formatArchiveDate(entry.date);

    const result = document.createElement('span');
    result.className = 'my-day-result';
    result.textContent = entry.result || `${formatScore(entry.score)} pts`;

    item.append(date, result);
    fragment.append(item);
  });
  els.myDaysList.append(fragment);
}

function renderArchive(records) {
  if (!els.archiveList || !els.archiveEmpty) return;
  els.archiveList.replaceChildren();
  els.archiveEmpty.hidden = records.length > 0;
  els.archiveEmpty.textContent = 'No past days yet. Your played history lives only in this browser. If you clear site data, it is gone.';

  const fragment = document.createDocumentFragment();
  records.forEach((record) => {
    const played = readHistory().find((entry) => entry.game === 'parsec' && entry.date === record.date);
    const item = document.createElement('div');
    item.className = `archive-item${played ? ' is-played' : ''}`;

    const meta = document.createElement('span');
    meta.className = 'archive-meta';
    const date = document.createElement('span');
    date.className = 'archive-date';
    date.textContent = formatArchiveDate(record.date);

    if (played) {
      const result = document.createElement('span');
      result.className = 'archive-result';
      result.textContent = played.result || `${formatScore(played.score)} pts`;
      meta.append(date, result);
      item.append(meta);
      fragment.append(item);
      return;
    }

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'archive-open';
    button.setAttribute('aria-label', `Run the past day ${formatArchiveDate(record.date)}`);
    const number = document.createElement('span');
    number.className = 'archive-number';
    number.textContent = `#${pad2(record.runNumber)}`;
    const categories = document.createElement('span');
    categories.className = 'archive-cats';
    categories.textContent = Array.isArray(record.categories) ? record.categories.join(', ') : '';
    const run = document.createElement('span');
    run.className = 'archive-run';
    run.textContent = 'Run this day';
    meta.append(date, categories, run);
    button.append(number, meta);
    button.addEventListener('click', () => beginRun('archive', { date: record.date }));
    item.append(button);
    fragment.append(item);
  });
  els.archiveList.append(fragment);
}

async function openArchive({ refresh = false } = {}) {
  showArchiveList();
  showScreen('archive');
  if (archiveLoaded && !refresh) {
    renderArchive(archiveDays);
    return;
  }

  els.archiveEmpty.hidden = false;
  setRunStatus(els.archiveEmpty, 'Loading past days…');
  try {
    const payload = await apiFetch('/api/archive?game=parsec');
    archiveDays = Array.isArray(payload.days) ? payload.days : [];
    archiveLoaded = true;
    renderArchive(archiveDays);
  } catch (error) {
    console.warn('[Parsec] Archive load failed:', error.message);
    archiveDays = [];
    els.archiveList.replaceChildren();
    els.archiveEmpty.hidden = false;
    setRunStatus(els.archiveEmpty, 'The archive is out of reach. Try again in a moment.', true);
  }
}

function setRunStatus(element, text, isError = false) {
  if (!element) return;
  element.textContent = text || '';
  element.classList.toggle('is-error', Boolean(isError));
}

/* Remember every Unlimited set this browser has had, so the 20 AI sets are
   used once each before the 30 Trivia sets. The cap covers a full 50-set
   pool plus a few older keys. */
const RECENT_SET_LIMIT = 200;

function recentSetKeys() {
  const raw = readStorage(STORAGE_KEYS.recentSets);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed
        .filter((entry) => typeof entry === 'string')
        .map((entry) => (entry.startsWith('parsec-') ? entry : entry))
        .filter(Boolean)
        .slice(0, RECENT_SET_LIMIT)
      : [];
  } catch {
    return [];
  }
}

function rememberSet(key) {
  if (!key) return;
  const recent = recentSetKeys().filter((entry) => entry !== key);
  recent.unshift(key);
  writeStorage(STORAGE_KEYS.recentSets, JSON.stringify(recent.slice(0, RECENT_SET_LIMIT)));
}

async function fetchInfo() {
  try {
    const info = await apiFetch('/api/info');
    state.todayDate = info.date || state.todayDate;
    state.runNumber = Number(info.runNumber) || 1;
    state.dailyLabel = info.label || dailyLabelFor(state.todayDate);
  } catch {
    state.dailyLabel = "Today's set";
  }
  state.dailyResult = readDailyResult();
  renderMenu();
}

/** Rebuild a saved run in the page, then restore its exact question state. */
async function resumeRun(saved) {
  if (!saved) return;
  runtime.starting = true;

  try {
    /* The save holds ids only, so fetch the questions again and check that the
       set still matches before rebuilding the run. */
    const params = new URLSearchParams({ mode: saved.mode });
    if (saved.mode === 'archive') params.set('date', saved.date);
    const run = await apiFetch(`/api/run?${params}`);
    if (!Array.isArray(run.questions) || run.questions.length !== CONFIG.rounds) {
      throw new Error('The run does not have seven questions.');
    }
    const ids = run.questions.map((question) => question.id);
    if (ids.join('|') !== saved.questionIds.join('|')) {
      const mismatch = new Error('The saved run no longer matches this set.');
      mismatch.resumeMismatch = true;
      throw mismatch;
    }

    state.mode = saved.mode;
    state.topic = saved.topic || 'mixed';
    state.deck = run.questions;
    state.runDate = saved.date;
    state.runSetId = saved.setId || run.setId;
    state.runLabel = saved.mode === 'daily' ? (state.dailyLabel || dailyLabelFor(state.todayDate)) : (saved.label || 'Parsec');
    state.runSource = saved.source || '';
    const savedToken = typeof saved.runToken === 'string' ? saved.runToken : '';
    const savedRound = Number.isInteger(saved.runRound)
      ? saved.runRound
      : Math.max(0, (Number(saved.round) || 1) - 1);
    state.runToken = savedToken || run.runToken || (STATIC_MODE ? 'static' : '');
    state.runRound = savedRound;
    clearRoundToken();
    /* An older save has no run token. It can resume round 1, but not a later
       round: the new run token starts at round 1 and cannot prove progress. */
    if (!state.runToken || (!savedToken && savedRound > 0)) {
      const mismatch = new Error('The saved run has no round token.');
      mismatch.resumeMismatch = true;
      throw mismatch;
    }
    state.archiveDate = saved.archiveDate || (saved.mode === 'archive' ? saved.date : '');
    state.round = saved.round;
    state.score = Math.max(0, Math.round(Number(saved.score) || 0));
    state.stats = {
      correct: Math.max(0, Math.round(Number(saved.stats?.correct) || 0)),
      answered: Math.max(0, Math.round(Number(saved.stats?.answered) || 0)),
      biggestWin: Math.max(0, Math.round(Number(saved.stats?.biggestWin) || 0))
    };
    state.rack = CONFIG.rackPercents.map((percent, index) => ({
      percent,
      stake: percent * CONFIG.stakeMultiplier,
      spent: Boolean(saved.spent[index])
    }));
    state.selectedPercent = Number.isFinite(saved.selectedPercent) ? saved.selectedPercent : null;
    state.pendingPod = Number.isInteger(saved.pendingPod) ? saved.pendingPod : null;
    state.lastOutcome = saved.lastOutcome || null;
    state.clockRestarted = Boolean(saved.clockRestarted);
    const savedRemaining = Number(saved.timerRemaining);
    state.resumeRemaining = state.clockRestarted && Number.isFinite(savedRemaining)
      ? Math.max(0.05, Math.min(TIMER_SECONDS, savedRemaining))
      : TIMER_SECONDS;
    state.rackFirstDraw = false;

    hideScreens();
    if (els.resultLayer) els.resultLayer.hidden = true;
    if (els.summaryLayer) els.summaryLayer.hidden = true;
    if (els.app) els.app.inert = false;
    if (els.runLabel) {
      els.runLabel.textContent = state.runLabel;
      els.runLabel.title = state.runLabel;
    }

    clearStageVisuals();
    buildRack();
    loadQuestion(state.round - 1);
    state.lastExplanation = typeof saved.lastExplanation === 'string' ? saved.lastExplanation : '';
    renderHUD();
    updateDockNote(state.rack.filter((entry) => !entry.spent).length);
    setSocketStatus('Cell bay empty');
    setPodsReadyState(false);
    mascot.setState('idle');
    forcePhase('teaser');
    updateDebugReadout();
    updateDebugControls();
    scheduleConduitLayout();

    if (saved.stage === 'teaser') {
      showTimerFull();
      if (state.selectedPercent !== null) {
        const cell = els.rack?.querySelector(`.cell[data-percent="${state.selectedPercent}"]`);
        if (cell) {
          cell.classList.add('is-selected');
          mascot.setHighStakes(state.selectedPercent >= CONFIG.bigStake);
          setTeaserSub(`Wager the ${state.selectedPercent}%. Answer within 20 seconds.`);
          updateWagerBar();
          state.clockRestarted = false;
        }
      }
      window.requestAnimationFrame(() => {
        if (state.phase === 'teaser') els.rack?.querySelector('.cell')?.focus({ preventScroll: true });
      });
    } else if (saved.stage === 'plugged' || saved.stage === 'answered') {
      await restorePlugged();
      if (saved.stage === 'answered' && Number.isInteger(state.pendingPod)) {
        await resumePendingAnswer();
      }
    } else if (saved.stage === 'result') {
      forcePhase('resolving');
      paintSavedResultPods();
      showRoundResult(state.lastOutcome === 'win');
    }

    announceStage(`Run resumed. Round ${state.round} of ${CONFIG.rounds}.`);
    const stageNow = state.phase === 'resolving'
      ? 'result'
      : state.phase === 'answering' || state.phase === 'plugged'
        ? 'plugged'
        : 'teaser';
    persistRun(stageNow);
  } catch (error) {
    console.warn('[Parsec] Resume failed:', error.message);
    /* A set that changed can never be resumed. A dropped link keeps the save
       so the next load can try again. */
    if (error.resumeMismatch) clearSavedRun();
    showMenu();
  } finally {
    runtime.starting = false;
  }
}

/** Put the chosen battery back in the reactor, with a fresh 20-second clock. */
async function restorePlugged() {
  const percent = state.selectedPercent;
  if (!Number.isFinite(percent)) {
    forcePhase('answering');
    showTimerFull();
    startTimer();
    return;
  }

  const entry = currentRackEntry();
  if (entry) entry.spent = true;
  buildRack();

  const well = els.reactorSocket ? els.reactorSocket.querySelector('.socket-well') : null;
  if (!well) return;

  const cell = createCellButton(percent);
  cell.classList.add('is-selected');
  cell.disabled = true;

  const wrapper = document.createElement('div');
  wrapper.className = 'plug-flight';
  Object.assign(wrapper.style, { left: '0px', top: '0px', width: '68px', height: '102px' });
  els.plugLayer.append(wrapper);
  wrapper.append(cell);

  const geometry = getDockGeometry(wrapper, well);
  if (!geometry) return;
  wrapper.style.transform = geometry.transform;
  runtime.docked = {
    wrapper,
    cell,
    percent,
    x: geometry.x,
    y: geometry.y,
    scale: geometry.scale,
    baseTransform: geometry.transform,
    flight: null
  };
  cell.classList.add('is-docked');
  els.socketWrap?.classList.add('is-clamped');
  setSocketStatus(`Cell locked · ${percent}%`);

  populatePodAnswers();
  getPods().forEach((pod, index) => {
    pod.classList.add('is-hit'); /* Plates were released at Wager; do not replay on resume. */
    openPod(pod, index);
  });
  setPodsReadyState(true);
  forcePhase('answering');
  enableAnswerPods();
  /* A reload never reuses the old round or reveal proof. Clear the in-memory
     token and ask the server for a fresh one before this question can lock. */
  clearRoundToken();
  startRoundClock();
  showTimerFull();
  state.clockRestarted = true;
  startTimer(state.resumeRemaining);
  updateDebugControls();
  updateDebugReadout();
}

/** Put the saved pod colours back when the site opens on an old result card. */
function paintSavedResultPods() {
  populatePodAnswers();
  const pods = getPods();
  const podIndex = state.pendingPod;
  const chosen = Number.isInteger(podIndex) ? pods[podIndex] : null;
  if (!chosen) return;
  const won = state.lastOutcome === 'win';
  chosen.classList.add(won ? 'is-correct' : 'is-wrong');
  /* The correct index is not stored, so only the chosen pod can be painted. */
  pods.forEach((pod, index) => {
    pod.classList.add('is-hit');
    pod.disabled = true;
    if (index !== podIndex) pod.classList.add('is-muted');
  });
}

/** Finish an answer that was sent before the reload. No answer is lost. */
async function resumePendingAnswer() {
  const podIndex = state.pendingPod;
  const question = currentQuestion();
  const entry = currentRackEntry();
  const pod = getPods()[podIndex];
  if (!Number.isInteger(podIndex) || !question || !entry || !pod || !runtime.docked) return;

  /* The grade already advanced the saved run token before the reload. Keep
     the saved result instead of grading the same round a second time. */
  if (state.runRound > state.round - 1) {
    forcePhase('resolving');
    paintSavedResultPods();
    showRoundResult(state.lastOutcome === 'win');
    return;
  }

  let roundToken;
  try {
    roundToken = await requestRoundToken();
  } catch (error) {
    console.warn('[Parsec] Resume round start failed:', error.message);
    state.pendingPod = null;
    forcePhase('answering');
    enableAnswerPods();
    showTimerFull();
    state.clockRestarted = true;
    startTimer(state.resumeRemaining);
    persistRun('plugged');
    runtime.busy = false;
    return;
  }

  stopTimer();
  forcePhase('resolving');
  runtime.busy = true;
  getPods().forEach((other) => { other.disabled = true; });

  let grade;
  try {
    grade = await apiFetch('/api/answer', {
      method: 'POST',
      body: JSON.stringify({
        date: state.runDate,
        setId: state.runSetId,
        questionId: question.id,
        answerIndex: podIndex,
        runToken: state.runToken,
        roundToken
      })
    });
  } catch (error) {
    console.warn('[Parsec] Resume grade failed:', error.message);
    state.pendingPod = null;
    forcePhase('answering');
    enableAnswerPods();
    showTimerFull();
    state.clockRestarted = true;
    startTimer(state.resumeRemaining);
    persistRun('plugged');
    runtime.busy = false;
    return;
  }

  if (!Number.isInteger(grade.correctIndex) || grade.correctIndex < 0 || grade.correctIndex > 3) {
    state.pendingPod = null;
    forcePhase('answering');
    enableAnswerPods();
    showTimerFull();
    state.clockRestarted = true;
    startTimer(state.resumeRemaining);
    persistRun('plugged');
    runtime.busy = false;
    return;
  }

  acceptRunToken(grade);
  state.lastExplanation = typeof grade.explanation === 'string' ? grade.explanation : '';
  if (runtime.docked) {
    runtime.docked.wrapper.remove();
    runtime.docked = null;
  }
  setSocketStatus('Cell bay empty');

  if (!prefersReducedMotion) await wait(190);

  revealAnswerOutcome(Boolean(grade.correct), podIndex, grade.correctIndex);
  runtime.busy = false;
  updateDebugControls();
  showRoundResult(Boolean(grade.correct), grade.correctIndex);
}

async function bootFlow() {
  await fetchInfo();
  migrateDailyResult();
  const requestedArchive = new URLSearchParams(window.location.search).get('archive');
  const saved = readSavedRun();
  const savedArchiveDate = saved?.archiveDate || saved?.date;
  const archiveSaveWasPlayed = saved?.mode === 'archive'
    && readHistory().some((entry) => entry.game === 'parsec' && entry.date === savedArchiveDate);
  const archiveSaveIsOtherDay = requestedArchive && saved?.mode === 'archive'
    && savedArchiveDate !== requestedArchive;
  if (saved && (!savedRunIsCurrent(saved) || (saved.mode === 'daily' && hasDailyResultFor(saved.date)) || archiveSaveWasPlayed || archiveSaveIsOtherDay)) {
    /* A finished or stale run never reopens by itself. A link for a different
       archive day must not resume another day's saved run. */
    clearSavedRun();
  } else if (saved?.mode === 'archive') {
    /* Past runs keep their reload resume. Daily still opens on the menu so its
       own Continue Run button is the one visible path back. */
    await resumeRun(saved);
    if (document.body.dataset.screen === 'game') return;
  }
  if (requestedArchive) {
    await openArchive();
    await beginRun('archive', { date: requestedArchive });
    return;
  }
  if (CONFIG.debug) beginRun('daily');
  else showMenu();
}

async function beginRun(mode = 'daily', options = {}) {
  if (runtime.starting) return;
  if (mode !== 'daily' && mode !== 'unlimited' && mode !== 'archive') return;
  if (mode === 'archive' && !options.date) return;
  if (mode === 'archive' && readHistory().some((entry) => entry.game === 'parsec' && entry.date === options.date)) {
    if (els.archiveEmpty) {
      els.archiveEmpty.hidden = false;
      setRunStatus(els.archiveEmpty, 'That day is already played. It stays played.');
    }
    return;
  }

  const summaryOpen = Boolean(els.summaryLayer && !els.summaryLayer.hidden);
  const onArchive = document.body.dataset.screen === 'archive';
  const status = summaryOpen ? els.summaryStatus : onArchive ? els.archiveEmpty : els.menuStatus;
  const button = summaryOpen ? els.summaryAgain : onArchive ? els.archiveStart : els.menuStart;

  /* Only the Daily run resumes. Unlimited always starts a new run and never
     reads or replaces the saved Daily. */
  const saved = readSavedRun();
  if (saved && mode === 'daily' && savedRunIsCurrent(saved)) {
    if (hasDailyResultFor(saved.date)) {
      clearSavedRun();
    } else {
      setRunStatus(status, 'Resuming your run…');
      await resumeRun(saved);
      return;
    }
  }

  if (mode === 'daily' && hasDailyResultFor(state.todayDate)) {
    if (onArchive && els.archiveEmpty) els.archiveEmpty.hidden = false;
    setRunStatus(status, "Today's Daily is complete. Come back tomorrow.");
    renderMenu();
    return;
  }

  runtime.starting = true;
  if (onArchive && els.archiveEmpty) els.archiveEmpty.hidden = false;
  setRunStatus(status, 'Pulling questions…');
  if (button) button.disabled = true;

  const params = new URLSearchParams({ mode });
  if (mode === 'unlimited') {
    const recent = recentSetKeys();
    if (recent.length) params.set('skip', recent.join(','));
  } else if (mode === 'archive') {
    params.set('date', options.date);
  }

  try {
    const run = await apiFetch(`/api/run?${params}`);
    if (!Array.isArray(run.questions) || run.questions.length !== CONFIG.rounds) {
      throw new Error('The run does not have seven questions.');
    }

    state.mode = run.mode;
    state.topic = run.topic || 'mixed';
    state.deck = run.questions;
    state.runDate = run.date;
    state.runSetId = run.setId;
    state.runLabel = run.mode === 'daily' ? (state.dailyLabel || dailyLabelFor(state.todayDate)) : (run.label || 'Unlimited');
    state.runSource = run.source || '';
    state.runToken = run.runToken || '';
    state.runRound = Number.isInteger(run.runRound) ? run.runRound : 0;
    clearRoundToken();
    state.archiveDate = run.mode === 'archive' ? run.date : '';
    if (run.mode === 'unlimited') {
      if (Array.isArray(run.poolIds)) {
        const current = new Set(run.poolIds);
        const kept = recentSetKeys().filter((id) => !id.startsWith('parsec-') || current.has(id));
        writeStorage(STORAGE_KEYS.recentSets, JSON.stringify(kept));
      }
      rememberSet(run.setId.startsWith('parsec-') ? run.setId : `${run.date}:${run.setId}`);
      if (run.allPlayed) state.runLabel = `${state.runLabel} · All played`;
    }

    setRunStatus(status, run.allPlayed ? 'Every Unlimited set has been played. Repeats are allowed.' : '');
    await enterRunFromOverlay();
  } catch (error) {
    console.warn('[Parsec] Run start failed:', error.message);
    setRunStatus(
      status,
      error.status === 409 ? error.message : 'No connection to the reactor. Try again.',
      true
    );
  } finally {
    runtime.starting = false;
    if (button) button.disabled = false;
  }
}

function renderMenu() {
  if (!els.menuBest) return;
  const best = readBestScore();
  els.menuBest.textContent = best > 0 ? `Personal best · ${formatScore(best)}` : 'No personal best yet';
  els.menuBest.classList.toggle('has-best', best > 0);

  const today = state.todayDate || localDateKey();
  if (els.menuRunline) {
    els.menuRunline.textContent = dailyLabelFor(today);
  }

  const historyPlayed = readHistory().find((entry) => entry.game === 'parsec' && entry.date === today) || null;
  const played = state.dailyResult && state.dailyResult.date === today
    ? state.dailyResult
    : historyPlayed
      ? { date: historyPlayed.date, score: historyPlayed.score, correct: null }
      : null;
  const saved = readSavedRun();
  const active = saved && saved.mode === 'daily' && savedRunIsCurrent(saved, today)
    && !played
    ? saved
    : null;

  if (els.menuCard) els.menuCard.classList.toggle('is-played', Boolean(played));
  if (els.menuStart) {
    els.menuStart.hidden = false;
    els.menuStart.disabled = Boolean(played) && !active;
    els.menuStart.classList.toggle('is-completed', Boolean(played) && !active);
  }
  els.menuStart?.classList.toggle('is-continue', Boolean(active));
  if (els.menuDailyName) {
    els.menuDailyName.textContent = active ? 'Continue Run' : played ? 'Daily Completed' : "Play Today's";
  }
  if (els.menuUnlimitedName) els.menuUnlimitedName.textContent = 'Unlimited';
  if (els.menuDailyLabel) {
    els.menuDailyLabel.textContent = active
      ? `Round ${Math.min(active.round, CONFIG.rounds)} out of ${CONFIG.rounds}`
      : !active && played
        ? `Result · ${formatScore(played.score)} pts`
        : '';
  }
  if (active) {
    setRunStatus(els.menuStatus, '');
  } else if (played) {
    setRunStatus(els.menuStatus, `Today's Daily is complete · ${formatScore(played.score)} pts.`);
  } else {
    setRunStatus(els.menuStatus, '');
  }
}

function showScreen(name) {
  const screens = {
    menu: els.menuScreen,
    howto: els.howtoScreen,
    archive: els.archiveScreen,
    settings: els.settingsScreen
  };

  Object.entries(screens).forEach(([key, element]) => {
    if (element) element.hidden = key !== name;
  });

  const showingSettings = name === 'settings';
  if (els.screenLayer) els.screenLayer.hidden = showingSettings;
  if (els.settingsLayer) els.settingsLayer.hidden = !showingSettings;
  document.body.dataset.screen = name;
  if (els.app) els.app.inert = true;

  if (els.settingsToggle) {
    els.settingsToggle.setAttribute('aria-expanded', String(name === 'settings'));
  }
  if (name === 'menu') renderMenu();
  if (name === 'settings') pauseAnimations();

  /* The start menu is not a dialog, so it takes no initial focus and shows
     no ring. The overlay screens still move focus for keyboard users. */
  if (name === 'menu') return;

  const focusMap = {
    howto: els.howtoBack,
    archive: els.archiveStart,
    settings: els.settingsResume
  };
  window.requestAnimationFrame(() => focusMap[name]?.focus({ preventScroll: true }));
}

function hideScreens() {
  if (els.screenLayer) els.screenLayer.hidden = true;
  if (els.settingsLayer) els.settingsLayer.hidden = true;
  if (els.settingsScreen) els.settingsScreen.hidden = true;
  if (els.settingsToggle) els.settingsToggle.setAttribute('aria-expanded', 'false');
  document.body.dataset.screen = 'game';
  if (els.app) els.app.inert = false;
  resumeAnimations();

  /* Restore the keyboard path after the settings and how-to screens. */
  window.requestAnimationFrame(() => {
    const focusTarget = state.phase === 'answering'
      ? els.pods?.querySelector('.pod:not(:disabled)')
      : els.rack?.querySelector('.cell:not(:disabled)');
    focusTarget?.focus({ preventScroll: true });
  });
}

function showMenu() {
  const summaryOpen = Boolean(els.summaryLayer && !els.summaryLayer.hidden);
  if (els.resultLayer) els.resultLayer.hidden = true;
  if (els.summaryLayer) els.summaryLayer.hidden = true;
  if (!summaryOpen) persistCurrentRun();

  resumeAnimations();
  clearStageVisuals();
  resetRunState();
  forcePhase('idle');
  els.menuCard?.classList.remove('is-howto-open');
  if (els.menuHowtoLess) els.menuHowtoLess.hidden = true;
  showScreen('menu');
  renderMenu();
}

function showHowTo(returnTo) {
  screenReturn = returnTo === 'settings' ? 'settings' : returnTo === 'archive' ? 'archive' : 'menu';
  if (els.howtoBack) {
    els.howtoBack.textContent = screenReturn === 'settings'
      ? 'Back to settings'
      : screenReturn === 'archive'
        ? 'Back to Archive'
        : 'Back';
  }
  showScreen('howto');
}

function openSettings() {
  if (!(state.phase === 'teaser' || state.phase === 'plugged' || state.phase === 'answering')) return;
  if (els.resultLayer && !els.resultLayer.hidden) return;
  showScreen('settings');
}

function pauseAnimations() {
  if (screenPaused) return;
  screenPaused = true;
  screenPausedAnimations = document.getAnimations().filter((animation) => {
    if (animation.playState !== 'running') return false;
    const target = animation.effect && animation.effect.target;
    if (target && els.screenLayer && els.screenLayer.contains(target)) return false;
    if (target && els.settingsScreen && els.settingsScreen.contains(target)) return false;
    return true;
  });
  screenPausedAnimations.forEach((animation) => animation.pause());
}

function resumeAnimations() {
  if (!screenPaused) return;
  screenPaused = false;
  screenPausedAnimations.forEach((animation) => {
    if (animation.playState === 'paused') animation.play();
  });
  screenPausedAnimations = [];
}

function setupScreens() {
  els.menuStart?.addEventListener('click', () => beginRun('daily'));
  els.menuUnlimited?.addEventListener('click', () => beginRun('unlimited'));
  els.menuHowto?.addEventListener('click', () => { showHowTo('menu'); });
  

  els.menuArchive?.addEventListener('click', () => openArchive());
  els.archiveStart?.addEventListener('click', () => beginRun('daily'));
  els.archiveHowto?.addEventListener('click', () => showHowTo('archive'));
  els.archiveAnswersBack?.addEventListener('click', showArchiveList);
  els.archiveBack?.addEventListener('click', () => {
    if (els.archiveAnswers && !els.archiveAnswers.hidden) showArchiveList();
    else showMenuWithFade();
  });

  els.howtoBack?.addEventListener('click', () => {
    if (screenReturn === 'settings') showScreen('settings');
    else if (screenReturn === 'archive') showScreen('archive');
    else showScreen('menu');
  });

  els.settingsToggle?.addEventListener('click', openSettings);
  els.settingsResume?.addEventListener('click', hideScreens);
  els.settingsHelpToggle?.addEventListener('click', () => {
    if (!els.settingsHelp) return;
    const open = els.settingsHelp.hidden;
    els.settingsHelp.hidden = !open;
    els.settingsHelpToggle.setAttribute('aria-expanded', String(open));
  });
  els.settingsQuit?.addEventListener('click', () => showMenuWithFade());
  els.summaryCopyResult?.addEventListener('click', copySummaryResult);
  els.summaryMenu?.addEventListener('click', () => showMenuWithFade());

  const onScreenKeydown = (event) => {
    if (event.key === 'Escape') {
      const screen = document.body.dataset.screen;
      if (screen === 'settings') hideScreens();
      else if (screen === 'howto') {
        if (screenReturn === 'settings') showScreen('settings');
        else if (screenReturn === 'archive') showScreen('archive');
        else showScreen('menu');
      } else if (screen === 'archive') {
        showMenuWithFade();
      }
      return;
    }
    trapModalFocus(event);
  };
  els.screenLayer?.addEventListener('keydown', onScreenKeydown);
  els.settingsLayer?.addEventListener('keydown', onScreenKeydown);

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    if (document.body.dataset.screen !== 'game') return;
    if (state.phase !== 'teaser' && state.phase !== 'plugged' && state.phase !== 'answering') return;
    event.preventDefault();
    openSettings();
  });

  /* Full keyboard run: digits pick a cell or an answer, Enter advances. */
  document.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.repeat) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (document.body.dataset.screen !== 'game') return;

    if (state.phase === 'answering' && /^[1-4]$/.test(event.key)) {
      const pod = getPods()[Number(event.key) - 1];
      if (pod && !pod.disabled) {
        event.preventDefault();
        pod.focus({ preventScroll: true });
        pod.click();
      }
      return;
    }

    if (state.phase === 'teaser' && /^[1-7]$/.test(event.key)) {
      const index = Number(event.key) - 1;
      const cell = els.rack?.querySelectorAll('.cell')[index];
      if (cell) {
        event.preventDefault();
        cell.focus({ preventScroll: true });
        cell.click();
      }
    }
  });
}

/* ------------------------------- plug-in -------------------------------- */

async function beginPlugIn(cell) {
  if (!cell || runtime.busy || runtime.transitioning || state.phase !== 'teaser') return;

  const percent = Number(cell.dataset.percent);
  if (!Number.isFinite(percent)) return;

  const epoch = ++runtime.epoch;
  runtime.busy = true;
  state.rackFirstDraw = false;
  hideWagerBar();
  window.clearTimeout(runtime.threatTimer);
  runtime.threatTimer = 0;

  if (!setPhase('plugged', {
    selectedPercent: percent,
    selectedPod: null,
    lastOutcome: null
  })) {
    runtime.busy = false;
    return;
  }
  mascot.setState('thinking');

  /* The wager releases all four plates. The bays open only after they land. */
  const platesOff = releaseAllPodPlates();

  const rackEntry = state.rack.find((entry) => entry.percent === percent);
  if (rackEntry) rackEntry.spent = true;

  playSfx('lock');
  setSocketStatus(`Battery incoming · ${percent}%`);
  announceStage(`Battery ${percent} percent moving to the reactor socket.`);
  updateDockNote(state.rack.filter((entry) => !entry.spent).length);
  updateRackLabel();
  persistRun('plugged');

  /* Measure before locking: a hovered or focused cell flies from its visual box. */
  const cellRect = cell.getBoundingClientRect();
  const scrollX = window.scrollX || window.pageXOffset || 0;
  const scrollY = window.scrollY || window.pageYOffset || 0;
  const snapshots = new Map();
  els.rack.querySelectorAll('.cell').forEach((other) => {
    if (other !== cell) snapshots.set(other, other.getBoundingClientRect());
  });

  els.rack.classList.add('is-locked');
  els.rack.querySelectorAll('.cell').forEach((other) => {
    other.disabled = true;
  });

  const wrapper = document.createElement('div');
  wrapper.className = 'plug-flight';
  Object.assign(wrapper.style, {
    left: `${cellRect.left + scrollX}px`,
    top: `${cellRect.top + scrollY}px`,
    width: `${cellRect.width}px`,
    height: `${cellRect.height}px`
  });
  els.plugLayer.append(wrapper);
  wrapper.append(cell);

  /* A small motion trail behind the battery. */
  const trail = document.createElement('span');
  trail.className = 'plug-trail';
  wrapper.prepend(trail);
  if (!prefersReducedMotion) {
    trackAnimation(trail.animate(
      [
        { opacity: 0.75, transform: 'scale(1)' },
        { opacity: 0, transform: 'scale(0.55) translateY(26px)' }
      ],
      { duration: CONFIG.timings.plugTravel, easing: 'ease-out', fill: 'forwards' }
    ));
  } else {
    trail.remove();
  }

  /* FLIP the remaining cells into their new centered slots. */
  if (!prefersReducedMotion) {
    snapshots.forEach((before, other) => {
      if (!other.isConnected) return;
      const after = other.getBoundingClientRect();
      const dx = before.left - after.left;
      const dy = before.top - after.top;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
      trackAnimation(other.animate(
        [
          { transform: `translate(${dx}px, ${dy}px)` },
          { transform: 'translate(0, 0)' }
        ],
        { duration: CONFIG.timings.rackClose, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      ));
    });
  }

  const well = els.reactorSocket ? els.reactorSocket.querySelector('.socket-well') : null;
  if (!well) {
    runtime.busy = false;
    return;
  }

  const geometry = getDockGeometry(wrapper, well);
  if (!geometry) {
    runtime.busy = false;
    return;
  }
  const { x: targetX, y: targetY, scale: finalScale, transform: finalTransform } = geometry;
  runtime.docked = {
    wrapper,
    cell,
    percent,
    x: targetX,
    y: targetY,
    scale: finalScale,
    baseTransform: finalTransform,
    flight: null
  };
  /* Do not open a bay while a plate is still in the air. */
  const podsOpen = platesOff.then(() => {
    if (epoch !== runtime.epoch) return;
    populatePodAnswers();
    getPods().forEach((pod, index) => openPod(pod, index));
    setPodsReadyState(true);
  });
  const travel = prefersReducedMotion ? CONFIG.timings.short : CONFIG.timings.plugTravel;

  if (prefersReducedMotion) {
    wrapper.style.transform = finalTransform;
    await wait(travel);
    if (epoch !== runtime.epoch) return;
    els.socketWrap?.classList.add('is-clamped');
    pulseSocket();
  } else {
    later(() => {
      if (epoch !== runtime.epoch) return;
      els.socketWrap?.classList.add('is-clamped');
      pulseSocket();
      spawnPlugSpark(
        Number.parseFloat(wrapper.style.left) + targetX,
        Number.parseFloat(wrapper.style.top) + targetY
      );
    }, travel * 0.78);

    const flight = trackAnimation(wrapper.animate(
      [
        { transform: 'translate(0, 0) rotate(0deg) scale(1)', opacity: 1, offset: 0 },
        {
          /* Lift out of the rack before the arc. */
          transform: 'translate(4px, -44px) rotate(-4deg) scale(1.02)',
          opacity: 1,
          offset: 0.16
        },
        {
          transform: `translate(${(targetX * 0.48).toFixed(2)}px, ${(targetY * 0.48 - 100).toFixed(2)}px) scale(${(1 - (1 - finalScale) * 0.3).toFixed(3)}) rotate(-8deg)`,
          opacity: 1,
          offset: 0.62
        },
        {
          transform: `translate(${targetX.toFixed(2)}px, ${(targetY - 10).toFixed(2)}px) scale(${(finalScale * 0.88).toFixed(4)}, ${(finalScale * 1.08).toFixed(4)})`,
          opacity: 1,
          offset: 0.93
        },
        {
          transform: `translate(${targetX.toFixed(2)}px, ${targetY.toFixed(2)}px) scale(${(finalScale * 1.06).toFixed(4)}, ${(finalScale * 0.94).toFixed(4)})`,
          opacity: 1,
          offset: 0.98
        },
        { transform: finalTransform, opacity: 1, offset: 1 }
      ],
      { duration: travel, easing: 'cubic-bezier(0.4, 0.02, 0.35, 1)', fill: 'forwards' }
    ));
    runtime.docked.flight = flight;

    await flight.finished.catch(() => {});
    if (epoch !== runtime.epoch) return;
    wrapper.style.transform = runtime.docked.baseTransform;
    runtime.docked.flight = null;
    flight.cancel();
  }

  cell.classList.add('is-docked');

  setSocketStatus(`Cell locked · ${percent}%`);
  announceStage(`Cell ${percent} percent locked in the socket.`);
  updateDebugReadout();

  /* Pulses are decorative and must not hold the pick. */
  sendPulses().catch(() => {});
  if (epoch !== runtime.epoch) return;

  await podsOpen;
  if (epoch !== runtime.epoch) return;

  setPodsReadyState(true);
  setPhase('answering');
  runtime.busy = false;
  mascot.setState('idle');
  updateDebugControls();
  updateDebugReadout();
  setTeaserSub('Choose the answer you trust.');
  enableAnswerPods();
  announceStage('Answer pods are open. Choose one answer.');

  if (timer.pending) {
    timer.pending = false;
    handleTimeout();
  }
}

/* ------------------------------ conduit FX ------------------------------- */

function animateConduitPulse(pathEl, options) {
  if (!pathEl) return null;

  let total = 0;
  try {
    total = pathEl.getTotalLength();
  } catch (error) {
    return null;
  }
  if (total < 2) return null;

  const steps = 16;
  const frames = [];
  for (let i = 0; i <= steps; i += 1) {
    const progress = i / steps;
    const point = pathEl.getPointAtLength(total * (options.reverse ? 1 - progress : progress));
    let opacity = 1;
    if (progress < 0.08) opacity = progress / 0.08;
    else if (progress > 0.9) opacity = (1 - progress) / 0.1;
    frames.push({
      transform: `translate(${point.x.toFixed(2)}px, ${point.y.toFixed(2)}px)`,
      opacity,
      offset: progress
    });
  }

  const circle = svgNode('circle', {
    class: `conduit-pulse${options.victory ? ' is-victory' : ''}`,
    cx: '0',
    cy: '0',
    r: String(options.radius ?? 3.2)
  });
  pathEl.parentNode.append(circle);

  const animation = trackAnimation(circle.animate(frames, {
    duration: options.duration,
    delay: options.delay ?? 0,
    easing: 'linear',
    fill: 'both'
  }));

  animation.finished.catch(() => {}).then(() => circle.remove());
  return animation;
}

async function sendPulses(options = {}) {
  if (prefersReducedMotion || !els.conduitLayer) return;

  layoutConduits();
  const groups = Array.from(els.conduitLayer.querySelectorAll('.conduit'));
  const animations = [];

  if (Number.isInteger(options.onlyIndex)) {
    const path = groups[options.onlyIndex]?.querySelector('.conduit-base');
    const duration = options.victory ? CONFIG.timings.winSurge : CONFIG.timings.conduitPulse;
    const reverse = options.forward ? false : Boolean(options.victory);
    animations.push(animateConduitPulse(path, { reverse, duration, delay: 0, victory: true, radius: 5 }));
    animations.push(animateConduitPulse(path, { reverse, duration: duration * 1.15, delay: CONFIG.timings.pulseEchoDelay, victory: true, radius: 2.5 }));
  } else {
    groups.forEach((group, index) => {
      const path = group.querySelector('.conduit-base');
      animations.push(animateConduitPulse(path, {
        reverse: false,
        duration: CONFIG.timings.conduitPulse,
        delay: index * CONFIG.timings.podStagger,
        radius: 3.2
      }));
    });
  }

  const active = animations.filter(Boolean);
  await Promise.all(active.map((animation) => animation.finished.catch(() => {})));
}

/* ------------------------------- pod FX ---------------------------------- */

function openPod(pod, index) {
  if (!pod) return;

  const answer = pod.querySelector('.pod-answer')?.textContent.trim() || '';
  pod.classList.add('is-open');
  pod.disabled = true;
  pod.setAttribute('aria-label', `Answer pod ${podLetter(index)}: ${answer}`);

  if (getPods().every((other) => other.classList.contains('is-open'))) {
    setPodsReadyState(true);
  }

  if (!prefersReducedMotion) {
    trackAnimation(pod.animate(
      [
        { transform: 'scale(0.965)' },
        { transform: 'scale(1.035)', offset: 0.55 },
        { transform: 'scale(1)' }
      ],
      { duration: CONFIG.timings.podPop, easing: SPRING_EASING }
    ));

    for (let i = 0; i < 7; i += 1) {
      const shard = document.createElement('span');
      shard.className = 'pod-shard';
      shard.style.left = `${(8 + Math.random() * 80).toFixed(1)}%`;
      shard.style.top = `${(12 + Math.random() * 64).toFixed(1)}%`;
      shard.style.width = `${(6 + Math.random() * 8).toFixed(1)}px`;
      shard.style.height = `${(5 + Math.random() * 6).toFixed(1)}px`;
      pod.append(shard);

      const dx = (Math.random() - 0.5) * 86;
      const dy = (Math.random() - 0.5) * 64;
      const rotation = (Math.random() - 0.5) * 160;
      const scale = 0.45 + Math.random() * 0.8;
      const shardAnim = trackAnimation(shard.animate(
        [
          { transform: 'translate(0, 0) rotate(0) scale(1)', opacity: 1 },
          { transform: `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) rotate(${rotation.toFixed(1)}deg) scale(${scale.toFixed(2)})`, opacity: 0 }
        ],
        {
          duration: CONFIG.timings.podShard + Math.random() * CONFIG.timings.podShardSpread,
          delay: Math.random() * CONFIG.timings.podShardDelay,
          easing: 'cubic-bezier(0.2, 0.7, 0.35, 1)',
          fill: 'both'
        }
      ));
      shardAnim.finished.catch(() => {}).then(() => shard.remove());
    }
  }

}

/* ------------------------------- win FX ---------------------------------- */

function liveParticleCount() {
  if (!els.fxLayer) return MAX_PARTICLES;
  return els.fxLayer.querySelectorAll('.fx-particle, .fx-smoke, .fx-spark, .fx-debris').length;
}

function particleBudget(requested) {
  return Math.max(0, Math.min(requested, MAX_PARTICLES - liveParticleCount()));
}

function spawnVictoryBurst() {
  if (prefersReducedMotion || !els.fxLayer || !els.reactorSocket) return;

  const rect = els.reactorSocket.getBoundingClientRect();
  const originX = rect.left + rect.width / 2;
  const originY = rect.top + rect.height * 0.42;
  const palette = ['victory', 'high', 'mid', 'coral'];
  const count = particleBudget(36);

  for (let i = 0; i < count; i += 1) {
    const particle = document.createElement('span');
    particle.className = 'fx-particle';
    particle.dataset.color = palette[i % palette.length];
    const kind = i % 3 === 0 ? 'star' : i % 3 === 1 ? 'cell' : 'dot';
    if (kind !== 'dot') particle.dataset.kind = kind;

    const size = kind === 'cell' ? 9 + Math.random() * 7 : 7 + Math.random() * 8;
    particle.style.width = `${size.toFixed(1)}px`;
    particle.style.height = `${(kind === 'cell' ? size * 1.7 : size).toFixed(1)}px`;
    els.fxLayer.append(particle);

    const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.3;
    const distance = 70 + Math.random() * 200;
    const dx = Math.cos(angle) * distance;
    const dy = Math.sin(angle) * distance;
    const rotation = (Math.random() - 0.5) * 460;

    const animation = trackAnimation(particle.animate(
      [
        { transform: `translate(${originX.toFixed(1)}px, ${originY.toFixed(1)}px) scale(0.2) rotate(0deg)`, opacity: 0 },
        {
          transform: `translate(${(originX + dx * 0.4).toFixed(1)}px, ${(originY + dy * 0.4).toFixed(1)}px) scale(1) rotate(${(rotation * 0.4).toFixed(0)}deg)`,
          opacity: 1,
          offset: 0.24
        },
        {
          transform: `translate(${(originX + dx).toFixed(1)}px, ${(originY + dy + 34).toFixed(1)}px) scale(0.3) rotate(${rotation.toFixed(0)}deg)`,
          opacity: 0
        }
      ],
      {
        duration: CONFIG.timings.confetti + Math.random() * 360,
        delay: (i % 8) * CONFIG.timings.confettiStagger,
        easing: 'cubic-bezier(0.16, 0.7, 0.3, 1)',
        fill: 'forwards'
      }
    ));
    animation.finished.catch(() => {}).then(() => particle.remove());
  }
}

function spawnShockwave() {
  if (prefersReducedMotion || !els.fxLayer || !els.reactorSocket) return;

  const rect = els.reactorSocket.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height * 0.46;

  const ring = document.createElement('span');
  ring.className = 'fx-shockwave';
  els.fxLayer.append(ring);

  const animation = trackAnimation(ring.animate(
    [
      { transform: `translate(${cx.toFixed(1)}px, ${cy.toFixed(1)}px) scale(0.2)`, opacity: 0.9 },
      { transform: `translate(${cx.toFixed(1)}px, ${cy.toFixed(1)}px) scale(1.5)`, opacity: 0.35, offset: 0.62 },
      { transform: `translate(${cx.toFixed(1)}px, ${cy.toFixed(1)}px) scale(2.7)`, opacity: 0 }
    ],
    { duration: CONFIG.timings.shockwave, easing: 'cubic-bezier(0.16, 0.7, 0.3, 1)', fill: 'forwards' }
  ));
  animation.finished.catch(() => {}).then(() => ring.remove());
}

function spawnSmoke() {
  if (prefersReducedMotion || !els.fxLayer || !els.reactorSocket) return;

  const rect = els.reactorSocket.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height * 0.5;
  const count = particleBudget(6);

  for (let i = 0; i < count; i += 1) {
    const puff = document.createElement('span');
    puff.className = 'fx-smoke';
    els.fxLayer.append(puff);

    const startX = cx + (Math.random() - 0.5) * 60;
    const startY = cy + (Math.random() - 0.5) * 40;
    const driftX = (Math.random() - 0.5) * 170;
    const driftY = -50 - Math.random() * 100;
    const scale = 0.55 + Math.random() * 0.7;

    const animation = trackAnimation(puff.animate(
      [
        { transform: `translate(${startX.toFixed(1)}px, ${startY.toFixed(1)}px) scale(0.3)`, opacity: 0 },
        {
          transform: `translate(${(startX + driftX * 0.4).toFixed(1)}px, ${(startY + driftY * 0.4).toFixed(1)}px) scale(${(scale * 0.8).toFixed(2)})`,
          opacity: 0.42,
          offset: 0.3
        },
        {
          transform: `translate(${(startX + driftX).toFixed(1)}px, ${(startY + driftY).toFixed(1)}px) scale(${scale.toFixed(2)})`,
          opacity: 0
        }
      ],
      {
        duration: CONFIG.timings.smoke + Math.random() * 380,
        delay: i * 55,
        easing: 'cubic-bezier(0.2, 0.7, 0.4, 1)',
        fill: 'forwards'
      }
    ));
    animation.finished.catch(() => {}).then(() => puff.remove());
  }
}

function spawnSparks() {
  if (prefersReducedMotion || !els.fxLayer || !els.reactorSocket) return;

  const rect = els.reactorSocket.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height * 0.46;
  const count = particleBudget(14);

  for (let i = 0; i < count; i += 1) {
    const spark = document.createElement('span');
    spark.className = 'fx-spark';
    els.fxLayer.append(spark);

    const angle = Math.random() * Math.PI * 2;
    const distance = 40 + Math.random() * 110;
    const dx = Math.cos(angle) * distance;
    const dy = Math.sin(angle) * distance * 0.7 + 40;

    const animation = trackAnimation(spark.animate(
      [
        { transform: `translate(${cx.toFixed(1)}px, ${cy.toFixed(1)}px) rotate(${(angle * 57).toFixed(0)}deg) scale(1)`, opacity: 1 },
        {
          transform: `translate(${(cx + dx).toFixed(1)}px, ${(cy + dy).toFixed(1)}px) rotate(${(angle * 57 + 120).toFixed(0)}deg) scale(0.4)`,
          opacity: 0
        }
      ],
      {
        duration: CONFIG.timings.spark + Math.random() * 260,
        delay: i * 22,
        easing: 'cubic-bezier(0.2, 0.6, 0.4, 1)',
        fill: 'forwards'
      }
    ));
    animation.finished.catch(() => {}).then(() => spark.remove());
  }
}

/* ------------------------------ loss FX ---------------------------------- */

function flashDamage() {
  if (prefersReducedMotion || !els.damageVignette) return;

  trackAnimation(els.damageVignette.animate(
    [
      { opacity: 0 },
      { opacity: 1, offset: 0.16 },
      { opacity: 0.55, offset: 0.42 },
      { opacity: 0 }
    ],
    { duration: CONFIG.timings.flash, easing: 'ease-out' }
  ));
}

function spawnLightning() {
  if (prefersReducedMotion || !els.fxLayer || !els.reactorSocket) return;

  const rect = els.reactorSocket.getBoundingClientRect();
  const pad = 48;
  const width = rect.width + pad * 2;
  const height = rect.height + pad * 2;
  const svg = svgNode('svg', {
    class: 'fx-lightning',
    viewBox: `0 0 ${width.toFixed(1)} ${height.toFixed(1)}`,
    'aria-hidden': 'true',
    focusable: 'false'
  });
  Object.assign(svg.style, {
    left: `${(rect.left - pad).toFixed(1)}px`,
    top: `${(rect.top - pad).toFixed(1)}px`,
    width: `${width.toFixed(1)}px`,
    height: `${height.toFixed(1)}px`
  });

  const cx = rect.width / 2 + pad;
  const cy = rect.height * 0.55 + pad;

  for (let bolt = 0; bolt < 3; bolt += 1) {
    const startX = cx + (Math.random() - 0.5) * rect.width * 0.9;
    const startY = pad + 8 + Math.random() * 24;
    const endX = cx + (Math.random() - 0.5) * rect.width * 1.15;
    const endY = cy + (Math.random() - 0.5) * rect.height * 0.8;
    let path = `M ${startX.toFixed(1)} ${startY.toFixed(1)}`;
    let branch = '';

    for (let segment = 1; segment <= 7; segment += 1) {
      const t = segment / 7;
      const jitter = segment === 7 ? 0 : (Math.random() - 0.5) * 38;
      const x = startX + (endX - startX) * t + jitter;
      const y = startY + (endY - startY) * t + (Math.random() - 0.5) * 14;
      path += ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
      if (segment === 3) {
        const bx = x + (Math.random() - 0.5) * 70;
        const by = y + 20 + Math.random() * 40;
        branch += ` M ${x.toFixed(1)} ${y.toFixed(1)} L ${bx.toFixed(1)} ${by.toFixed(1)}`;
      }
    }

    svg.append(
      svgNode('path', { class: 'bolt-glow', d: path }),
      svgNode('path', { class: 'bolt-core', d: path }),
      svgNode('path', { class: 'bolt-core', d: branch })
    );
  }

  els.fxLayer.append(svg);
  later(() => svg.remove(), CONFIG.timings.lightning + CONFIG.timings.lightningTail);
}

/* ----------------------------- win / loss -------------------------------- */

/* ----------------------------- answer beat ------------------------------- */

async function drainCell(docked, duration) {
  const animations = [];
  const liquid = docked.cell.querySelector('.cell-liquid-body');

  if (liquid) {
    animations.push(trackAnimation(liquid.animate(
      [
        { transform: 'scaleY(1)' },
        { transform: 'scaleY(0)' }
      ],
      { duration, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'forwards' }
    )));
  }

  docked.cell.querySelectorAll('.cell-liquid-glow, .cell-arcs, .od-core, .cell-aura').forEach((element) => {
    const computed = parseFloat(window.getComputedStyle(element).opacity);
    const from = Number.isFinite(computed) ? computed : 1;
    animations.push(trackAnimation(element.animate(
      [
        { opacity: from },
        { opacity: 0 }
      ],
      { duration, easing: 'ease-in', fill: 'forwards' }
    )));
  });

  docked.cell.classList.add('is-draining');
  await Promise.all(animations.map((animation) => animation.finished.catch(() => {})));
  docked.cell.classList.remove('is-draining');
  docked.cell.classList.add('is-spent');
}

async function ejectCell(docked, correct) {
  const duration = prefersReducedMotion ? CONFIG.timings.short : CONFIG.timings.eject;
  const spin = correct ? 540 : -540;
  const dx = correct ? 250 : -230;
  const dy = -300;

  /* A wrong battery leaves the reactor on fire. */
  if (!correct) {
    docked.cell.classList.add('is-burning');
    const burn = document.createElement('span');
    burn.className = 'plug-burn';
    docked.wrapper.append(burn);
    if (!prefersReducedMotion) {
      trackAnimation(burn.animate(
        [
          { opacity: 0.2, transform: 'scale(0.6)' },
          { opacity: 0.95, transform: 'scale(1.05)', offset: 0.35 },
          { opacity: 0, transform: 'scale(1.45)' }
        ],
        { duration: 520, easing: 'ease-out', fill: 'forwards' }
      ));
    }
  }

  const eject = trackAnimation(docked.wrapper.animate(
    [
      { transform: docked.baseTransform, opacity: 1 },
      {
        transform: `translate(${(docked.x + dx * 0.6).toFixed(2)}px, ${(docked.y + dy * 0.6).toFixed(2)}px) rotate(${(spin * 0.6).toFixed(0)}deg) scale(${(docked.scale * 0.7).toFixed(4)})`,
        opacity: 1,
        offset: 0.55
      },
      {
        transform: `translate(${(docked.x + dx).toFixed(2)}px, ${(docked.y + dy).toFixed(2)}px) rotate(${spin}deg) scale(${(docked.scale * 0.18).toFixed(4)})`,
        opacity: 0
      }
    ],
    { duration, easing: 'cubic-bezier(0.3, 0.7, 0.4, 1)', fill: 'forwards' }
  ));

  spawnEjectDebris(docked, correct);
  await eject.finished.catch(() => {});
  docked.wrapper.remove();
}

function spawnEjectDebris(docked, correct) {
  if (prefersReducedMotion || !els.fxLayer) return;

  const rect = docked.wrapper.getBoundingClientRect();
  const originX = rect.left + rect.width / 2;
  const originY = rect.top + rect.height / 2;
  const palette = correct ? ['#FFD166', '#FF6B9D', '#35E0C4', '#C7BCFF'] : ['#FF6B9D', '#FFB33E', '#8B7BE0'];
  const count = particleBudget(10);

  for (let i = 0; i < count; i += 1) {
    const shard = document.createElement('span');
    shard.className = 'fx-debris';
    shard.style.left = `${originX.toFixed(1)}px`;
    shard.style.top = `${originY.toFixed(1)}px`;
    shard.style.background = palette[i % palette.length];
    const size = 4 + Math.random() * 6;
    shard.style.width = `${size.toFixed(1)}px`;
    shard.style.height = `${(size * (0.6 + Math.random() * 0.8)).toFixed(1)}px`;
    shard.style.borderRadius = Math.random() > 0.5 ? '50%' : '2px';
    els.fxLayer.append(shard);

    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
    const distance = 90 + Math.random() * 170;
    const dx = Math.cos(angle) * distance;
    const dy = Math.sin(angle) * distance;
    const spin = (Math.random() - 0.5) * 720;

    const animation = trackAnimation(shard.animate(
      [
        { transform: 'translate(-50%, -50%) rotate(0deg) scale(1)', opacity: 1 },
        { transform: `translate(calc(-50% + ${dx.toFixed(1)}px), calc(-50% + ${dy.toFixed(1)}px)) rotate(${spin.toFixed(0)}deg) scale(0.3)`, opacity: 0 }
      ],
      { duration: 620 + Math.random() * 260, easing: 'cubic-bezier(0.2, 0.7, 0.4, 1)', fill: 'forwards' }
    ));
    animation.finished.catch(() => {}).then(() => shard.remove());
  }
}

/**
 * Unbolt the plate on a hit pod, then throw the whole plate away. The bolt
 * heads are children of the plate, so they leave the pod with it. CSS
 * transforms only, so the pod never shifts.
 */
function popPodPlates(pod) {
  if (!pod) return Promise.resolve();
  const plate = pod.querySelector('.pod-shield');
  if (!plate || pod.classList.contains('is-hit') || pod.classList.contains('is-unbolting')) return Promise.resolve();

  /* One clean outward flight. The direction comes from the pod's place on
     the screen, so plates never cross each other; each pod gets a slightly
     longer, higher path. No random bounce or spin. */
  const rect = pod.getBoundingClientRect();
  const direction = rect.left + rect.width / 2 < window.innerWidth / 2 ? -1 : 1;
  const index = Number(pod.dataset.index) || 0;
  const dx = direction * (250 + (index % 2) * 34 + index * 8);
  const dy = -(220 + index * 20);
  const spin = direction * (36 + index * 4);
  const duration = CONFIG.timings.plateFlightMin + index * 16;

  plate.style.setProperty('--plate-dx', `${dx.toFixed(1)}px`);
  plate.style.setProperty('--plate-dy', `${dy.toFixed(1)}px`);
  plate.style.setProperty('--plate-spin', `${spin.toFixed(0)}deg`);
  plate.style.setProperty('--plate-duration', `${duration.toFixed(0)}ms`);

  pod.classList.add('is-unbolting');
  return new Promise((resolve) => {
    const finish = () => {
      pod.classList.remove('is-unbolting');
      pod.classList.add('is-hit');
      resolve();
    };
    plate.addEventListener('animationend', finish, { once: true });
    /* Hard cap for a slow frame: no plate may remain visible after 900 ms. */
    window.setTimeout(() => {
      if (pod.classList.contains('is-unbolting')) finish();
    }, CONFIG.timings.plateFallback);
  });
}

/** Release all four pod plates on the same tick when Wager fires. */
function releaseAllPodPlates() {
  return Promise.all(getPods().map((pod) => popPodPlates(pod)));
}

/** Apply the outcome only after the cell has been thrown out. */
function revealAnswerOutcome(correct, podIndex, correctIndex) {
  const entry = currentRackEntry();
  if (!entry) return;

  const pods = getPods();
  const chosen = pods[podIndex];
  const correctPod = pods[correctIndex];

  chosen?.classList.remove('is-chosen');
  if (chosen) {
    chosen.classList.add(correct ? 'is-correct' : 'is-wrong');
    const status = chosen.querySelector('.pod-ready');
    if (status) status.textContent = correct ? 'Correct' : 'Wrong';
  }
  if (!correct && correctPod) {
    correctPod.classList.add('is-correct');
    const status = correctPod.querySelector('.pod-ready');
    if (status) status.textContent = 'Correct';
  }

  pods.forEach((pod, index) => {
    if (correct) {
      if (index !== podIndex) pod.classList.add('is-muted');
    } else if (index !== podIndex && index !== correctIndex) {
      pod.classList.add('is-muted');
    }
  });

  state.stats.answered += 1;
  if (correct) {
    state.score += entry.stake;
    state.stats.correct += 1;
    state.stats.biggestWin = Math.max(state.stats.biggestWin, entry.stake);
    bumpScore();
  }
  state.lastOutcome = correct ? 'win' : 'loss';
  state.pendingPod = podIndex;
  renderHUD();
  updateDebugReadout();
  persistRun('result');
  playSfx(correct ? 'correct' : 'wrong');
}

async function playAnswerBeat(correct, podIndex, correctIndex) {
  if (!runtime.docked) return;

  const epoch = ++runtime.epoch;
  runtime.busy = true;
  const docked = runtime.docked;
  const percent = docked.percent;
  const pods = getPods();
  const pod = pods[podIndex];
  const big = percent >= CONFIG.bigStake;

  if (!setPhase('resolving', { selectedPod: podIndex, lastOutcome: null })) {
    runtime.busy = false;
    return;
  }
  updateDebugControls();

  /* Neutral while draining: no pod colour, score, mascot or win/loss sound yet. */
  mascot.setState('thinking');
  setTeaserSub('The cell is draining. The answer stays sealed.');
  setSocketStatus('Cell draining');
  announceStage('The cell is draining. The answer stays sealed.');

  const drainDuration = prefersReducedMotion ? CONFIG.timings.short : CONFIG.timings.drain;
  await drainCell(docked, drainDuration);
  if (epoch !== runtime.epoch) return;

  /* Hold on the empty cell for a beat so the drain reads before the throw. */
  setTeaserSub('The cell is spent. Throwing it into space.');
  if (!prefersReducedMotion) await wait(160);
  if (epoch !== runtime.epoch) return;

  els.socketWrap?.classList.remove('is-clamped');
  setSocketStatus('Cell spent · 0%');
  announceStage('Cell drained to zero. Ejecting.');

  if (correct) {
    /* Start the throw first so the debris gets the particle budget. */
    const eject = ejectCell(docked, true);
    setSocketStatus('Energy released · cell empty');
    const pulse = sendPulses({ onlyIndex: podIndex, victory: true, forward: true });
    await Promise.all([pulse, eject]);
  } else {
    setSocketStatus('Cell spent · ejecting');
    await ejectCell(docked, false);
  }
  if (epoch !== runtime.epoch) return;

  /* Let the last debris fade before the result card. */
  if (!prefersReducedMotion) await wait(200);
  if (epoch !== runtime.epoch) return;

  runtime.docked = null;
  setSocketStatus('Cell bay empty');
  announceStage('The spent cell has been ejected. Revealing the result.');

  revealAnswerOutcome(correct, podIndex, correctIndex);
  mascot.setState(correct ? (big ? 'celebrateBig' : 'victory') : (big ? 'sadFlop' : 'shortCircuit'));

  if (correct) {
    if (els.app && !prefersReducedMotion) {
      els.app.classList.remove('is-celebrating');
      document.body.classList.remove('is-celebrating');
      void els.app.offsetWidth;
      els.app.classList.add('is-celebrating');
      document.body.classList.add('is-celebrating');
      later(() => {
        els.app?.classList.remove('is-celebrating');
        document.body.classList.remove('is-celebrating');
      }, CONFIG.timings.winZoom);
    }
    spawnVictoryBurst();
    spawnShockwave();
    pulseSocket();
    if (pod) pod.classList.add('is-surging');
    setTeaserSub('The reactor holds. The answer is locked.');
    setSocketStatus('Answer locked · correct');
    announceStage(`Correct. The energy reached pod ${podLetter(podIndex)}.`);
  } else {
    if (els.app && !prefersReducedMotion) {
      els.app.classList.remove('is-shaking');
      document.body.classList.remove('is-shaking');
      void els.app.offsetWidth;
      els.app.classList.add('is-shaking');
      document.body.classList.add('is-shaking');
      later(() => {
        els.app?.classList.remove('is-shaking');
        document.body.classList.remove('is-shaking');
      }, CONFIG.timings.shake);
    }
    spawnSmoke();
    spawnSparks();
    if (els.socketWrap) {
      els.socketWrap.classList.add('is-flickering');
      later(() => els.socketWrap?.classList.remove('is-flickering'), 520);
    }
    setTeaserSub('The reactor shorted. Watch the correct pod.');
    setSocketStatus('Answer locked · short circuit');
    announceStage('Short circuit. The energy is lost.');
    flashDamage();
    spawnLightning();
  }

  runtime.busy = false;
  updateDebugControls();
  updateDebugReadout();
}

async function playWinDemo(chosenPodIndex = 1) {
  if (state.phase !== 'answering' || !runtime.docked || runtime.busy) return;
  await playAnswerBeat(true, chosenPodIndex, chosenPodIndex);
}

async function playLossDemo(chosenPodIndex = null) {
  if (state.phase !== 'answering' || !runtime.docked || runtime.busy) return;
  const chosen = chosenPodIndex ?? 0;
  const correctIndex = chosen === 0 ? 1 : 0;
  await playAnswerBeat(false, chosen, correctIndex);
}

/* --------------------------- between rounds / run ------------------------- */

function clearStageVisuals() {
  runtime.epoch += 1;
  runtime.busy = false;
  runtime.docked = null;
  stopTimer();
  hideWagerBar();
  document.body.classList.remove('is-timeout-flash');

  clearRuntime();
  window.clearTimeout(runtime.threatTimer);
  runtime.threatTimer = 0;
  window.clearTimeout(socketPingTimer);
  socketPingTimer = 0;
  debugSquashTimers.forEach((timer) => window.clearTimeout(timer));
  debugSquashTimers = [];

  if (els.plugLayer) els.plugLayer.replaceChildren();
  if (els.fxLayer) els.fxLayer.replaceChildren();
  if (els.damageVignette) {
    els.damageVignette.getAnimations().forEach((animation) => animation.cancel());
    els.damageVignette.style.opacity = '';
  }
  if (els.conduitLayer) {
    els.conduitLayer.querySelectorAll('.conduit-pulse').forEach((pulse) => pulse.remove());
  }

  getPods().forEach((pod, index) => resetPod(pod, index));
  els.socketWrap?.classList.remove('is-clamped', 'is-pulsing', 'is-rebooting', 'is-flickering');
  els.scoreCore?.classList.remove('is-bumping');
  els.app?.classList.remove('is-celebrating', 'is-shaking');
  document.body.classList.remove('is-celebrating', 'is-shaking');

  window.cancelAnimationFrame(countUpFrame);
  countUpFrame = 0;

}

function startNextRound({ entrance = true } = {}) {
  if (!setPhase('teaser')) return;
  if (els.resultLayer) els.resultLayer.hidden = true;
  if (els.app) els.app.inert = false;

  clearStageVisuals();

  state.round += 1;
  state.selectedPercent = null;
  state.selectedPod = null;
  state.lastOutcome = null;
  state.pendingPod = null;
  state.answerPending = false;
  state.rackFirstDraw = false;
  state.clockRestarted = false;
  state.resumeRemaining = TIMER_SECONDS;
  clearRoundToken();
  stopTimer();
  hideWagerBar();

  /* Keep the surviving cells in place; only rebuild when the count moved. */
  const remainingCells = state.rack.filter((entry) => !entry.spent).length;
  if (!els.rack || els.rack.querySelectorAll('.cell').length !== remainingCells) {
    buildRack();
  } else {
    /* The rack stayed in place, so unlock the surviving cells for the new round. */
    els.rack.classList.remove('is-locked');
    els.rack.querySelectorAll('.cell').forEach((cell) => {
      cell.disabled = false;
      cell.removeAttribute('aria-disabled');
    });
    updateRackLabel();
  }
  loadQuestion(state.round - 1);
  renderHUD();
  updateDockNote(state.rack.filter((entry) => !entry.spent).length);
  setSocketStatus('Cell bay empty');
  setPodsReadyState(false);
  mascot.setState('idle');
  if (entrance) animateQuestionIn();

  updateDebugReadout();
  updateDebugControls();
  scheduleConduitLayout();

  showTimerFull();
  persistRun('teaser');

  const question = currentQuestion();
  announceStage(`Round ${state.round} of ${CONFIG.rounds}. ${question.question} Pick a cell.`);

  window.requestAnimationFrame(() => {
    if (state.phase === 'teaser') {
      els.rack?.querySelector('.cell')?.focus({ preventScroll: true });
    }
  });
}

function resetRunState() {
  const board = document.querySelector('.q-board');
  if (board) {
    board.style.height = '';
    board.classList.remove('is-transitioning', 'is-round-enter');
  }

  state.round = 1;
  state.score = 0;
  state.selectedPercent = null;
  state.selectedPod = null;
  state.lastOutcome = null;
  state.lastExplanation = '';
  state.pendingPod = null;
  state.answerPending = false;
  state.clockRestarted = false;
  state.resumeRemaining = TIMER_SECONDS;
  clearRoundToken();
  stopTimer();
  hideWagerBar();
  state.stats.correct = 0;
  state.stats.answered = 0;
  state.stats.biggestWin = 0;
  state.rack.forEach((entry) => {
    entry.spent = false;
  });

  buildRack();
  loadQuestion(0);
  renderHUD();
  updateDockNote(CONFIG.rackPercents.length);
  setSocketStatus('Cell bay empty');
  setPodsReadyState(false);
  mascot.setState('idle');
  updateDebugReadout();
  updateDebugControls();
}

function startNewGame() {
  if (!state.deck.length) {
    showMenu();
    return;
  }

  hideScreens();
  if (els.resultLayer) els.resultLayer.hidden = true;
  if (els.summaryLayer) els.summaryLayer.hidden = true;
  if (els.app) els.app.inert = false;

  if (els.runLabel) {
    els.runLabel.textContent = state.runLabel || 'Parsec';
    els.runLabel.title = state.runLabel || '';
  }

  clearStageVisuals();
  state.rackFirstDraw = true;
  resetRunState();
  forcePhase('teaser');
  animateQuestionIn();
  beginRackArrival();
  showTimerFull();
  persistRun('teaser');

  updateDebugReadout();
  updateDebugControls();
  scheduleConduitLayout();

  const question = currentQuestion();
  announceStage(`New run. Round 1 of ${CONFIG.rounds}.${question ? ` ${question.question}` : ''} Pick a cell.`);

  window.requestAnimationFrame(() => {
    if (state.phase === 'teaser') {
      els.rack?.querySelector('.cell')?.focus({ preventScroll: true });
    }
  });
}

function resetStage() {
  startNewGame();
  announceStage(`Game reset. Round 1 of ${CONFIG.rounds}. Pick a cell.`);
}

/* ================================ 10 DEBUG ================================= */

function updateDebugReadout() {
  if (!els.debugReadout) return;
  const cellLabel = state.selectedPercent === null ? '—' : `${state.selectedPercent}%`;
  const podLabel = state.selectedPod === null ? '—' : podLetter(state.selectedPod);
  const audioLabel = window.QuenblySound?.muted ? 'muted' : window.QuenblySound?.state || 'locked';
  els.debugReadout.textContent = `r${state.round}/${CONFIG.rounds} · ${state.phase} · ${formatScore(state.score)} pts · outcome: ${state.lastOutcome || '—'} · pod: ${podLabel} · mascot: ${mascot.current} · cell: ${cellLabel} · audio: ${audioLabel}`;
}

function updateDebugControls() {
  const canResolve = state.phase === 'answering' && Boolean(runtime.docked) && !runtime.busy;
  if (els.debugWin) els.debugWin.disabled = !canResolve;
  if (els.debugLoss) els.debugLoss.disabled = !canResolve;
  if (els.debugPause) {
    els.debugPause.disabled = !(state.phase === 'teaser' || state.phase === 'plugged' || state.phase === 'answering');
  }
}

function pulseSocket() {
  if (!els.reactorSocket) return;
  const wrap = els.reactorSocket.closest('.socket-wrap');
  if (!wrap) return;

  wrap.classList.remove('is-pulsing');
  void wrap.offsetWidth;
  wrap.classList.add('is-pulsing');

  window.clearTimeout(socketPingTimer);
  socketPingTimer = window.setTimeout(() => {
    wrap.classList.remove('is-pulsing');
  }, CONFIG.timings.socketPing);
}

function setupDebug() {
  if (!CONFIG.debug || !els.debugPanel) {
    updateDebugControls();
    return;
  }

  els.debugPanel.hidden = false;
  updateDebugReadout();
  updateDebugControls();

  const mascotButtons = {
    'mascot-idle': 'idle',
    'mascot-alert': 'highStakes',
    'mascot-win': 'victory',
    'mascot-short': 'shortCircuit',
    'mascot-think': 'thinking',
    'mascot-big': 'celebrateBig',
    'mascot-flop': 'sadFlop'
  };

  els.debugPanel.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-debug]');
    if (!button) return;

    const action = button.dataset.debug;
    if (mascotButtons[action]) {
      mascot.setState(mascotButtons[action]);
      updateDebugReadout();
      return;
    }

    switch (action) {
      case 'win': {
        playWinDemo();
        break;
      }
      case 'loss': {
        playLossDemo();
        break;
      }
      case 'reset': {
        resetStage();
        break;
      }
      case 'menu': {
        showMenu();
        break;
      }
      case 'pause': {
        openSettings();
        break;
      }
      case 'squash': {
        debugSquashTimers.forEach((timer) => window.clearTimeout(timer));
        debugSquashTimers = [];
        document.querySelectorAll('.cell').forEach((cell, index) => {
          const timer = window.setTimeout(() => {
            squashCell(cell);
          }, index * CONFIG.timings.debugStagger);
          debugSquashTimers.push(timer);
        });
        break;
      }
      case 'pulse': {
        pulseSocket();
        break;
      }
      case 'stars': {
        const hidden = document.documentElement.classList.toggle('stars-off');
        button.setAttribute('aria-pressed', String(hidden));
        button.textContent = hidden ? 'Show stars' : 'Hide stars';
        break;
      }
      default:
        break;
    }
  });

  /* Inspection handle. Only exists with ?debug. */
  window.__parsec = {
    CONFIG,
    state,
    runtime,
    beginRun,
    fetchInfo,
    apiFetch,
    mascot,
    setPhase,
    createCell,
    playSfx,
    layoutConduits,
    beginPlugIn,
    resetStage,
    startNewGame,
    resetRunState,
    showMenu,
    showScreen,
    hideScreens,
    openSettings,
    startNextRound,
    advanceAfterResult,
    resolveAnswer,
    loadQuestion,
    showRoundResult,
    showSummary,
    currentQuestion,
    playWinDemo,
    playLossDemo,
    playAnswerBeat,
    drainCell,
    ejectCell,
    getPods
  };
}

/* ================================== 11 AUDIO =============================== */

/** Single audio entry point. Only the six shared events are valid. */
function playSfx(name) {
  const sound = window.QuenblySound;
  if (!sound) return;
  if (name === 'click' || name === 'lock' || name === 'correct' || name === 'wrong' || name === 'tick' || name === 'end') {
    sound.play(name);
  }
}

function setupAudio() {
  /* The shared sound engine owns the buttons, volume and first-tap unlock. */
  updateDebugReadout();
}

/* ============================ 12 INPUT / MOTION ============================ */

const motionQuery = window.matchMedia(CONFIG.reducedMotionQuery);
let prefersReducedMotion = motionQuery.matches;
let parallaxFrame = 0;
let targetPX = 0;
let targetPY = 0;
let currentPX = 0;
let currentPY = 0;

function setupMotionPreference() {
  document.documentElement.dataset.motion = prefersReducedMotion ? 'reduced' : 'full';

  const onChange = () => {
    prefersReducedMotion = motionQuery.matches;
    document.documentElement.dataset.motion = prefersReducedMotion ? 'reduced' : 'full';
    if (prefersReducedMotion) resetParallax();
  };

  if (typeof motionQuery.addEventListener === 'function') {
    motionQuery.addEventListener('change', onChange);
  } else if (typeof motionQuery.addListener === 'function') {
    motionQuery.addListener(onChange);
  }
}

function resetParallax() {
  targetPX = 0;
  targetPY = 0;
  currentPX = 0;
  currentPY = 0;
  if (parallaxFrame) cancelAnimationFrame(parallaxFrame);
  parallaxFrame = 0;
  document.documentElement.style.setProperty('--px', '0');
  document.documentElement.style.setProperty('--py', '0');
}

function parallaxStep() {
  parallaxFrame = 0;
  currentPX += (targetPX - currentPX) * 0.06;
  currentPY += (targetPY - currentPY) * 0.06;

  document.documentElement.style.setProperty('--px', currentPX.toFixed(4));
  document.documentElement.style.setProperty('--py', currentPY.toFixed(4));

  if (Math.abs(targetPX - currentPX) > 0.0015 || Math.abs(targetPY - currentPY) > 0.0015) {
    parallaxFrame = requestAnimationFrame(parallaxStep);
  }
}

function setupParallax() {
  window.addEventListener(
    'pointermove',
    (event) => {
      if (prefersReducedMotion || document.hidden) return;
      if (event.pointerType !== 'mouse') return;

      targetPX = (event.clientX / window.innerWidth - 0.5) * 2;
      targetPY = (event.clientY / window.innerHeight - 0.5) * 2;

      if (!parallaxFrame) parallaxFrame = requestAnimationFrame(parallaxStep);
    },
    { passive: true }
  );
}

let pausedAnimations = [];

function setupVisibility() {
  window.addEventListener('pagehide', persistCurrentRun);

  document.addEventListener('visibilitychange', () => {
    const hidden = document.hidden;
    document.documentElement.classList.toggle('is-paused', hidden);

    if (hidden) {
      persistCurrentRun();
      pausedAnimations = document.getAnimations().filter((animation) => animation.playState === 'running');
      pausedAnimations.forEach((animation) => animation.pause());
      if (parallaxFrame) cancelAnimationFrame(parallaxFrame);
      parallaxFrame = 0;
    } else {
      pausedAnimations.forEach((animation) => {
        if (animation.playState === 'paused') animation.play();
      });
      pausedAnimations = [];
    }
  });
}

function setupConduitObservers() {
  window.addEventListener('resize', scheduleConduitLayout, { passive: true });
  window.addEventListener('load', scheduleConduitLayout);

  if ('ResizeObserver' in window && els.playfield) {
    const observer = new ResizeObserver(scheduleConduitLayout);
    observer.observe(els.playfield);
  }

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(scheduleConduitLayout).catch(() => {});
  }
}

/* =================================== 13 BOOT =============================== */

function init() {
  cacheDom();
  setupStartTheme();
  applyTimingVariables();
  setupMotionPreference();

  buildStarfield();
  buildRack();
  buildConduits();
  setupPods();
  loadQuestion(0);
  renderHUD();

  if (els.mascotSlot) els.mascotSlot.dataset.mascotState = mascot.current;
  updateDockNote(state.rack.filter((entry) => !entry.spent).length);
  updateDebugReadout();
  updateDebugControls();

  document.body.dataset.phase = state.phase;
  setupAudio();
  setupVisibility();
  setupParallax();
  setupConduitObservers();
  setupDebug();
  setupScreens();

  scheduleConduitLayout();
  requestAnimationFrame(scheduleConduitLayout);

  /* Load the menu first. A saved Daily is continued from its button. */
  bootFlow().catch((error) => {
    console.warn('[Parsec] Boot failed:', error.message);
    showMenu();
  });

  /* The menu needs metadata and the daily only. Load Unlimited in the
     background after the first paint, and never on the critical path. */
  if (STATIC_MODE) {
    const loadRest = () => loadStaticSets().catch(() => {});
    if ('requestIdleCallback' in window) window.requestIdleCallback(loadRest, { timeout: 2500 });
    else window.setTimeout(loadRest, 200);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init, { once: true });
} else {
  init();
}
