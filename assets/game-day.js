/* One browser day key for the whole site.
 *
 * The zone comes from the page meta tag, which the build fills from
 * SITE_TIME_ZONE (default Europe/Berlin). The zone database handles summer and
 * winter time. Do not add or subtract a fixed number of hours here.
 */
(function (root) {
  'use strict';

  const DEFAULT_TIME_ZONE = 'Europe/Berlin';
  const formatters = new Map();

  function pageTimeZone() {
    try {
      if (typeof document !== 'undefined' && document.querySelector) {
        const meta = document.querySelector('meta[name="game-time-zone"]');
        const value = meta && typeof meta.content === 'string' ? meta.content.trim() : '';
        if (value && !value.startsWith('__')) return value;
      }
    } catch (error) {
      /* A missing document (tests, workers) uses the default. */
    }
    return DEFAULT_TIME_ZONE;
  }

  function formatterFor(zone) {
    let formatter = formatters.get(zone);
    if (!formatter) {
      formatter = new Intl.DateTimeFormat('en-CA', {
        timeZone: zone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      });
      formatters.set(zone, formatter);
    }
    return formatter;
  }

  const timeZone = pageTimeZone();

  function todayGame(now = new Date(), zone = timeZone) {
    const instant = now instanceof Date ? now : new Date(now);
    if (Number.isNaN(instant.getTime())) throw new TypeError('todayGame needs a valid date');
    const parts = {};
    for (const part of formatterFor(zone).formatToParts(instant)) {
      if (part.type !== 'literal') parts[part.type] = part.value;
    }
    return `${parts.year}-${parts.month}-${parts.day}`;
  }

  root.QuenblyDay = Object.freeze({ timeZone, todayGame });
})(typeof globalThis === 'object' ? globalThis : this);
