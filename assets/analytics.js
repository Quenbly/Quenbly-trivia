/* Private statistics page. No tracker, no cookie and no external request. */
(() => {
  'use strict';

  const KEY_STORE = 'quenbly.analytics.key';
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const mode = document.body.dataset.analytics;
  const $ = (id) => document.getElementById(id);

  function number(value) {
    return Math.max(0, Math.round(Number(value) || 0)).toLocaleString('en-US');
  }

  function dayLabel(key) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key || ''));
    if (!match) return String(key || '');
    return `${Number(match[3])}. ${MONTHS[Number(match[2]) - 1] || ''}`;
  }

  function setError(message) {
    const node = document.querySelector('[data-analytics-error]');
    if (!node) return;
    node.hidden = false;
    node.textContent = message;
  }

  function showPage(html) {
    const parsed = new DOMParser().parseFromString(html, 'text/html');
    const nextBody = document.importNode(parsed.body, true);
    nextBody.querySelectorAll('script').forEach((script) => script.remove());
    document.title = parsed.title || 'Statistics';
    document.body.replaceWith(nextBody);
  }

  async function unlock(key) {
    try {
      const response = await fetch('/analytics', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ key }),
        cache: 'no-store'
      });
      const html = await response.text();
      if (!response.ok) {
        window.localStorage.removeItem(KEY_STORE);
        if (response.status === 404) {
          showPage(html);
          startUnlock();
        } else {
          setError(`The server answered ${response.status}. Try again.`);
        }
        return;
      }
      window.localStorage.setItem(KEY_STORE, key);
      showPage(html);
      startDashboard();
    } catch {
      setError('The server is not reachable. Try again.');
    }
  }

  function startUnlock() {
    if (document.body.dataset.analyticsRejected === '1') {
      window.localStorage.removeItem(KEY_STORE);
    } else {
      const saved = window.localStorage.getItem(KEY_STORE);
      if (saved) {
        unlock(saved);
        return;
      }
    }

    const form = $('analytics-unlock');
    if (!form) return;
    const input = $('analytics-key');
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const key = String(input?.value || '').trim();
      if (!key) return;
      unlock(key);
    });
  }

  function addCell(row, text, className = '') {
    const cell = document.createElement('td');
    cell.textContent = text;
    if (className) cell.className = className;
    row.append(cell);
    return cell;
  }

  function renderGames(data) {
    const body = $('analytics-games');
    if (!body) return;
    const fragment = document.createDocumentFragment();
    for (const game of data.games) {
      const row = document.createElement('tr');
      addCell(row, game.name, 'analytics-game');
      addCell(row, number(game.players));
      addCell(row, `${Number(game.averageScore || 0).toFixed(1)}%`);
      addCell(row, `${Number(game.bestScore || 0).toFixed(1)}%`);
      addCell(row, number(game.rounds));
      fragment.append(row);
    }
    body.replaceChildren(fragment);
  }

  function renderDays(data) {
    const body = $('analytics-days');
    if (!body) return;
    const fragment = document.createDocumentFragment();
    for (const day of [...data.days].reverse()) {
      const games = data.games;
      const firstRow = document.createElement('tr');
      const dayCell = addCell(firstRow, dayLabel(day.date), 'analytics-day');
      dayCell.rowSpan = games.length;
      addCell(firstRow, games[0].name, 'analytics-game');
      for (const game of [games[0]]) {
        const stats = day.games[game.key];
        addCell(firstRow, number(stats.players));
        addCell(firstRow, `${Number(stats.averageScore || 0).toFixed(1)}%`);
        addCell(firstRow, `${Number(stats.bestScore || 0).toFixed(1)}%`);
        addCell(firstRow, number(stats.rounds));
      }
      const apiCell = addCell(firstRow, '', 'analytics-api');
      apiCell.rowSpan = games.length;
      apiCell.append(
        document.createTextNode(`G ${number(day.api.gemini)}`),
        document.createElement('br'),
        document.createTextNode(`T ${number(day.api.trivia)}`)
      );
      fragment.append(firstRow);

      for (const game of games.slice(1)) {
        const row = document.createElement('tr');
        addCell(row, game.name, 'analytics-game');
        const stats = day.games[game.key];
        addCell(row, number(stats.players));
        addCell(row, `${Number(stats.averageScore || 0).toFixed(1)}%`);
        addCell(row, `${Number(stats.bestScore || 0).toFixed(1)}%`);
        addCell(row, number(stats.rounds));
        fragment.append(row);
      }
    }
    body.replaceChildren(fragment);
  }

  function render(data) {
    const range = $('analytics-range');
    if (range) {
      const from = dayLabel(data.range?.from);
      const to = dayLabel(data.range?.to);
      range.textContent = `Last ${data.range?.days || 30} days · ${from} – ${to}`;
    }
    if ($('analytics-plays')) $('analytics-plays').textContent = number(data.totals?.players);
    if ($('analytics-rounds')) $('analytics-rounds').textContent = number(data.totals?.rounds);
    if ($('analytics-gemini')) $('analytics-gemini').textContent = number(data.totals?.api?.gemini);
    if ($('analytics-trivia')) $('analytics-trivia').textContent = number(data.totals?.api?.trivia);
    const most = data.games.find((game) => game.key === data.totals?.mostPlayed);
    if ($('analytics-most')) $('analytics-most').textContent = most ? most.name : '—';
    renderGames(data);
    renderDays(data);
  }

  async function startDashboard() {
    const key = window.localStorage.getItem(KEY_STORE);
    if (!key) {
      window.location.replace('/analytics');
      return;
    }
    try {
      const response = await fetch('/analytics/data', {
        headers: { 'x-analytics-key': key, accept: 'application/json' },
        cache: 'no-store'
      });
      if (response.status === 404) {
        window.localStorage.removeItem(KEY_STORE);
        window.location.replace('/analytics');
        return;
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      render(await response.json());
    } catch {
      const main = document.querySelector('.analytics-page');
      if (main && !$('analytics-load-error')) {
        const note = document.createElement('p');
        note.id = 'analytics-load-error';
        note.className = 'analytics-error';
        note.textContent = 'The counters are not reachable. Reload the page.';
        main.append(note);
      }
    }
  }

  if (mode === 'unlock') startUnlock();
  else if (mode === 'dashboard') startDashboard();
})();
