/* Quenbly rank ladders.
 *
 * This is the only place that holds rank names, thresholds or point limits.
 * The score screens and the result text must read from this table.
 */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.QuenblyRanks = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const LADDERS = Object.freeze({
    parsec: Object.freeze({
      label: 'Parsec',
      maxPoints: 3250,
      ranks: Object.freeze([
        Object.freeze({ name: 'Dead Cell', min: 0, max: 649 }),
        Object.freeze({ name: 'Loose Wire', min: 650, max: 1299 }),
        Object.freeze({ name: 'Warm Core', min: 1300, max: 1949 }),
        Object.freeze({ name: 'Stable Reactor', min: 1950, max: 2599 }),
        Object.freeze({ name: 'Full Charge', min: 2600, max: 3249 }),
        Object.freeze({ name: 'Supernova', min: 3250, max: Infinity })
      ])
    }),
    ratio: Object.freeze({
      label: 'Ratio',
      maxPoints: 8400,
      ranks: Object.freeze([
        Object.freeze({ name: 'Lost Probe', min: 0, max: 1199 }),
        Object.freeze({ name: 'Drifting Ruler', min: 1200, max: 2999 }),
        Object.freeze({ name: 'Clear Signal', min: 3000, max: 4799 }),
        Object.freeze({ name: 'Sure Scale', min: 4800, max: 6299 }),
        Object.freeze({ name: 'Cosmic Cartographer', min: 6300, max: 7499 }),
        Object.freeze({ name: 'Cosmic Genius', min: 7500, max: Infinity })
      ])
    }),
    margin: Object.freeze({
      label: 'Margin',
      maxPoints: 700,
      ranks: Object.freeze([
        Object.freeze({ name: 'Wide Open', min: 0, max: 99 }),
        Object.freeze({ name: 'Loose Net', min: 100, max: 249 }),
        Object.freeze({ name: 'Steady Hand', min: 250, max: 399 }),
        Object.freeze({ name: 'Close Interval', min: 400, max: 549 }),
        Object.freeze({ name: 'Fine Measure', min: 550, max: 649 }),
        Object.freeze({ name: 'True Aim', min: 650, max: Infinity })
      ])
    }),
    horizon: Object.freeze({
      label: 'Horizon',
      maxPoints: 700,
      ranks: Object.freeze([
        Object.freeze({ name: 'Blind Forecast', min: 0, max: 99 }),
        Object.freeze({ name: 'Cloudy Sky', min: 100, max: 249 }),
        Object.freeze({ name: 'Rising Line', min: 250, max: 399 }),
        Object.freeze({ name: 'Clear Trend', min: 400, max: 549 }),
        Object.freeze({ name: 'Far Sight', min: 550, max: 649 }),
        Object.freeze({ name: 'Horizon Reader', min: 650, max: Infinity })
      ])
    })
  });

  function points(value) {
    const number = Number(value);
    return Number.isFinite(number) ? Math.max(0, Math.round(number)) : 0;
  }

  function formatPoints(value) {
    return String(points(value)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');
  }

  function ladder(game) {
    const entry = LADDERS[game];
    if (!entry) throw new Error(`Unknown Quenbly game: ${game}`);
    return entry;
  }

  function rowFor(game, score) {
    const table = ladder(game);
    const value = points(score);
    return table.ranks.find((row) => value >= row.min && value <= row.max) || table.ranks[table.ranks.length - 1];
  }

  function rankFor(game, score) {
    return rowFor(game, score).name;
  }

  function resultText(game, score) {
    const table = ladder(game);
    return `${table.label}: ${formatPoints(score)} points — ${rankFor(game, score)}`;
  }

  async function copyText(text) {
    const value = String(text);
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return value;
    }
    const area = document.createElement('textarea');
    area.value = value;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.append(area);
    area.select();
    document.execCommand('copy');
    area.remove();
    return value;
  }

  return Object.freeze({
    copyText,
    games: LADDERS,
    formatPoints,
    rankFor,
    resultText,
    rowFor
  });
});
