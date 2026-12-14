/* One settings dialog for all four games.
   This file owns the complete layer, card and controls. A page only loads the
   script; it does not carry a private copy of the panel. The shared sound
   engine binds the mute button and volume slider after this runs. */
(() => {
  'use strict';

  if (document.getElementById('settings-layer')) return;

  const match = window.location.pathname.match(/^\/(parsec|ratio|margin|horizon)(?:\/|$)/);
  const game = match ? match[1] : 'parsec';
  const COPY = {
    parsec: {
      sub: 'The reactor is holding.',
      help: 'Pick a battery, then wager it. Answer within 20 seconds. A correct answer pays 10 points per percent.'
    },
    ratio: {
      sub: 'The scale is holding.',
      help: 'Drag the ruler or type a number. Hard questions need only a number. The truth stays hidden until you lock.'
    },
    margin: {
      sub: 'The net is holding.',
      help: 'Move the lower and upper handles around your guess. Press Lock to score. Inside the net pays more than outside.'
    },
    horizon: {
      sub: 'The horizon is holding.',
      help: 'Read the real line. Drag across the shaded years, then Lock the line. Closer points score more.'
    }
  };
  const copy = COPY[game] || COPY.parsec;

  const layer = document.createElement('div');
  layer.className = 'screen-layer';
  layer.id = 'settings-layer';
  layer.hidden = true;
  layer.innerHTML = `
    <section class="screen-card settings-card" id="settings-screen" role="dialog" aria-modal="true" aria-labelledby="settings-title">
      <button class="hud-sound card-sound" type="button" data-sound-toggle aria-pressed="true"
        aria-label="Sound on. Click to mute." title="Sound on. Click to mute." data-ui-aria="soundOff" data-ui-title="soundOff">
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use data-sound-icon href="#i-sound-on"></use></svg>
      </button>
      <span class="screen-eyebrow" data-ui="settingsKicker">Take a breath</span>
      <h2 class="summary-title" id="settings-title" data-ui="settingsTitle">Paused</h2>
      <p class="summary-sub" id="settings-sub" data-ui="settingsSub">${copy.sub}</p>
      <label class="sound-volume">
        <span class="sound-volume-label">Volume</span>
        <input type="range" min="0" max="100" step="1" value="60" data-sound-volume aria-label="Sound volume">
      </label>
      <div class="summary-actions settings-actions">
        <button class="screen-primary" id="settings-resume" type="button" data-ui="resume">Resume</button>
        <button class="screen-secondary" id="settings-help-toggle" type="button" aria-expanded="false" aria-controls="settings-help" data-ui="howToPlay">How to play</button>
        <button class="screen-secondary" id="settings-quit" type="button" data-ui="quit">Quit to menu</button>
      </div>
      <p class="settings-help" id="settings-help" hidden data-ui="settingsHelp">${copy.help}</p>
    </section>
  `;
  document.body.append(layer);
})();
