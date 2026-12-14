/* Quenbly hub: date label, the shared Daily archive and a little parallax.
   The archive reads one localStorage list that all four games write. */
import { GAMES as GAME_LIST } from './games.js?v=phase12';

(() => {
  'use strict';

  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const HISTORY_KEY = 'quenbly:history:v1';
  const LEGACY_PARSEC_KEY = 'parsec:dailyPlayed';
  const GAME_NAMES = Object.fromEntries(GAME_LIST.map((game) => [game.id, game.name]));
  const MAX_DAYS = 28;

  /* The game-day.js zone is the same setting as the server game day. */
  const now = new Date();
  let archiveToday = globalThis.QuenblyDay.todayGame(now);
  const [, month, day] = archiveToday.split('-').map(Number);
  const label = `${day}. ${MONTHS[month - 1]}`;
  document.querySelectorAll('[data-daily-date]').forEach((node) => {
    node.textContent = label;
  });

  /* The games define the Daily by the server date. Use that same date here so
     the Daily card and the archive never disagree around midnight. */
  fetch('/api/info', { headers: { accept: 'application/json' } })
    .then((response) => (response.ok ? response.json() : null))
    .then((info) => {
      const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(info?.date || ''));
      if (!match) return;
      archiveToday = info.date;
      const month = MONTHS[Number(match[2]) - 1] || '';
      const daily = `${Number(match[3])}. ${month}`;
      document.querySelectorAll('[data-daily-date]').forEach((node) => {
        node.textContent = daily;
      });
    })
    .catch(() => { /* keep the local label if info is out of reach */ });

  function formatDate(dateKey) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateKey || ''));
    if (!match) return String(dateKey || '');
    const month = MONTHS[Number(match[2]) - 1] || '';
    return `${Number(match[3])}. ${month} ${match[1]}`;
  }

  function resultText(score) {
    return `${Math.max(0, Math.round(Number(score) || 0)).toLocaleString('en-US')} pts`;
  }

  function readHistory() {
    let raw = [];
    try {
      const parsed = JSON.parse(window.localStorage.getItem(HISTORY_KEY) || '[]');
      if (Array.isArray(parsed)) raw = parsed;
    } catch (error) {
      raw = [];
    }

    const entries = [];
    const seen = new Set();
    raw.forEach((entry) => {
      if (!entry || typeof entry !== 'object') return;
      const game = String(entry.game || '');
      const date = String(entry.date || '');
      if (!GAME_NAMES[game] || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
      const key = `${game}:${date}`;
      if (seen.has(key)) return;
      seen.add(key);
      const score = Number(entry.score);
      entries.push({
        game,
        date,
        score: Number.isFinite(score) ? score : 0,
        result: typeof entry.result === 'string' && entry.result ? entry.result : resultText(score),
        at: Number.isFinite(Number(entry.at)) ? Number(entry.at) : 0
      });
    });

    /* A Parsec Daily saved before the shared archive still counts once. */
    try {
      const legacy = JSON.parse(window.localStorage.getItem(LEGACY_PARSEC_KEY) || 'null');
      if (legacy && /^\d{4}-\d{2}-\d{2}$/.test(legacy.date || '') && !seen.has(`parsec:${legacy.date}`)) {
        entries.push({
          game: 'parsec',
          date: legacy.date,
          score: Number(legacy.score) || 0,
          result: resultText(legacy.score),
          at: 0
        });
      }
    } catch (error) {
      /* A blocked or broken legacy value must not hide the archive. */
    }

    entries.sort((a, b) => {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1;
      return b.at - a.at;
    });

    /* Keep every game for the archive window. A fixed row cap dropped older
       games from a full 28-day window, so cap by day instead. Today is not an
       archive day, so it is outside the window. */
    const end = Date.parse(`${archiveToday}T00:00:00.000Z`);
    if (!Number.isFinite(end)) return entries;
    const allowed = new Set();
    for (let offset = 1; offset <= MAX_DAYS; offset += 1) {
      allowed.add(new Date(end - offset * 86400000).toISOString().slice(0, 10));
    }
    return entries.filter((entry) => allowed.has(entry.date));
  }

  const layer = document.getElementById('hub-archive');
  const card = document.getElementById('archive-card');
  const openButton = document.getElementById('archive-open');
  const closeButton = document.getElementById('archive-close');
  const list = document.getElementById('archive-list');
  const empty = document.getElementById('archive-empty');
  const kicker = document.getElementById('archive-kicker');
  const title = document.getElementById('archive-title');
  const sub = document.getElementById('archive-sub');
  const gamesBox = document.getElementById('archive-games');
  const daysBox = document.getElementById('archive-days');
  const gameBack = document.getElementById('archive-game-back');
  const shell = document.querySelector('main.shell');
  const archiveCache = new Map();
  let currentGame = '';
  let lastFocus = null;

  function setCopy(kickerText, titleText, subText) {
    if (kicker) kicker.textContent = kickerText;
    if (title) title.textContent = titleText;
    if (sub) sub.textContent = subText;
  }

  function showGamePicker() {
    currentGame = '';
    setCopy('Past days only', 'Archive', 'Pick a game first. Today is the Daily button, not the archive.');
    if (gamesBox) gamesBox.hidden = false;
    if (daysBox) daysBox.hidden = true;
    if (list) list.replaceChildren();
    if (empty) empty.hidden = true;
    renderGamePicker();
  }

  function renderGamePicker() {
    if (!gamesBox) return;
    gamesBox.replaceChildren();
    GAME_LIST.forEach((game) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'archive-game-pick';
      button.dataset.game = game.id;
      const dot = document.createElement('span');
      dot.className = 'archive-dot';
      dot.setAttribute('aria-hidden', 'true');
      const name = document.createElement('span');
      name.className = 'archive-game-pick-name';
      name.textContent = game.name;
      const hint = document.createElement('span');
      hint.className = 'archive-game-pick-hint';
      hint.textContent = 'Past days';
      button.append(dot, name, hint);
      button.addEventListener('click', () => selectGame(game.id));
      gamesBox.append(button);
    });
  }

  function renderDays(game, days) {
    if (!list || !empty) return;
    currentGame = game;
    const history = readHistory();
    const merged = (Array.isArray(days) ? days : []).map((day) => ({
      ...day,
      played: history.find((entry) => entry.game === game && entry.date === day.date)
    }));
    /* The hub history is the completion record. Add a played day that the
       server list no longer has, so its result stays visible. */
    for (const entry of history) {
      if (entry.game !== game || merged.some((day) => day.date === entry.date)) continue;
      merged.push({ date: entry.date, label: formatDate(entry.date), played: entry });
    }
    merged.sort((left, right) => String(right.date).localeCompare(String(left.date)));
    if (gamesBox) gamesBox.hidden = true;
    if (daysBox) daysBox.hidden = false;
    setCopy(`${GAME_NAMES[game]} archive`, GAME_NAMES[game], 'Every past day for this game. A played day shows its result and stays played.');
    list.replaceChildren();
    empty.hidden = merged.length > 0;
    empty.textContent = 'No past days yet. Played history lives only in this browser. If you clear site data, it is gone.';

    merged.forEach((day) => {
      const row = document.createElement('li');
      row.className = `archive-row archive-day${day.played ? ' is-played' : ''}`;
      row.dataset.game = game;

      const date = document.createElement('span');
      date.className = 'archive-date';
      date.textContent = formatDate(day.date);

      if (day.played) {
        const result = document.createElement('span');
        result.className = 'archive-result';
        result.textContent = day.played.result || resultText(day.played.score);
        row.append(date, result);
      } else {
        const run = document.createElement('a');
        run.className = 'archive-run';
        run.href = `/${game}/?archive=${encodeURIComponent(day.date)}`;
        run.textContent = 'Run this day';
        run.setAttribute('aria-label', `Run ${GAME_NAMES[game]} for ${formatDate(day.date)}`);
        row.append(date, run);
      }
      list.append(row);
    });
  }

  async function selectGame(game) {
    if (!GAME_NAMES[game] || !gamesBox) return;
    currentGame = game;
    gamesBox.hidden = true;
    if (daysBox) daysBox.hidden = false;
    if (list) list.replaceChildren();
    if (empty) {
      empty.hidden = false;
      empty.textContent = 'Loading past days…';
    }
    setCopy(`${GAME_NAMES[game]} archive`, GAME_NAMES[game], 'Loading every past day for this game.');

    if (archiveCache.has(game)) {
      renderDays(game, archiveCache.get(game));
      return;
    }
    try {
      const response = await fetch(`/api/archive?game=${encodeURIComponent(game)}`, {
        headers: { accept: 'application/json' }
      });
      if (!response.ok) throw new Error(`archive request failed: ${response.status}`);
      const payload = await response.json();
      const days = Array.isArray(payload.days) ? payload.days : [];
      archiveCache.set(game, days);
      renderDays(game, days);
    } catch (error) {
      console.warn('[Hub] archive load failed:', error.message);
      if (empty) {
        empty.hidden = false;
        empty.textContent = 'The archive is out of reach. Try again in a moment.';
      }
      setCopy(`${GAME_NAMES[game]} archive`, GAME_NAMES[game], 'The archive could not be loaded.');
    }
  }

  function focusable() {
    if (!card) return [];
    return Array.from(card.querySelectorAll('button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'))
      .filter((node) => node.getClientRects().length > 0);
  }

  function openArchive() {
    if (!layer) return;
    showGamePicker();
    lastFocus = document.activeElement;
    layer.hidden = false;
    document.body.classList.add('is-archive-open');
    if (shell) shell.inert = true;
    window.requestAnimationFrame(() => closeButton?.focus());
  }

  function closeArchive() {
    if (!layer || layer.hidden) return;
    layer.hidden = true;
    document.body.classList.remove('is-archive-open');
    if (shell) shell.inert = false;
    const target = lastFocus instanceof HTMLElement ? lastFocus : openButton;
    target?.focus();
  }

  openButton?.addEventListener('click', openArchive);
  closeButton?.addEventListener('click', closeArchive);
  gameBack?.addEventListener('click', showGamePicker);

  layer?.addEventListener('click', (event) => {
    if (event.target === layer) closeArchive();
  });

  document.addEventListener('keydown', (event) => {
    if (!layer || layer.hidden) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      closeArchive();
      return;
    }
    if (event.key !== 'Tab') return;
    const nodes = focusable();
    if (!nodes.length) {
      event.preventDefault();
      card?.focus();
      return;
    }
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === card)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  /* ------------------------------- parallax ------------------------------- */

  const sky = document.querySelector('.sky');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(pointer: fine)');

  if (!sky || reduce.matches || !finePointer.matches) return;

  let frame = 0;
  let targetX = 0;
  let targetY = 0;

  const paint = () => {
    frame = 0;
    sky.style.setProperty('--px', `${targetX.toFixed(1)}px`);
    sky.style.setProperty('--py', `${targetY.toFixed(1)}px`);
  };

  window.addEventListener('pointermove', (event) => {
    const x = event.clientX / window.innerWidth - 0.5;
    const y = event.clientY / window.innerHeight - 0.5;
    targetX = x * 12;
    targetY = y * 9;
    if (!frame) frame = window.requestAnimationFrame(paint);
  }, { passive: true });
})();

/* Theme: one key for the hub and all four games, with a live system sync. */
(() => {
  const THEME_KEY = 'quenbly.theme.v1';
  const root = document.documentElement;
  const button = document.getElementById('theme-toggle');

  const paint = (theme) => {
    const light = theme === 'light';
    root.dataset.theme = light ? 'light' : 'dark';
    if (!button) return;
    button.setAttribute('aria-pressed', String(light));
    button.setAttribute('aria-label', light ? 'Switch to dark mode' : 'Switch to light mode');
    button.title = light ? 'Switch to dark mode' : 'Switch to light mode';
  };

  paint(root.dataset.theme === 'light' ? 'light' : 'dark');

  button?.addEventListener('click', () => {
    const next = root.dataset.theme === 'light' ? 'dark' : 'light';
    try { localStorage.setItem(THEME_KEY, next); } catch (error) { /* private mode */ }
    paint(next);
  });

  window.addEventListener('storage', (event) => {
    if (event.key === THEME_KEY) paint(event.newValue === 'light' ? 'light' : 'dark');
  });
})();
