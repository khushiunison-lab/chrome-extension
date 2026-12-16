/*
 * Live Prompt Quality Score on ChatGPT.
 *
 * Shows the score (0–100) and band of the prompt being typed in the ChatGPT
 * message composer, next to the composer, using the local scoring engine
 * (scorer.evaluate: Phase 3 analyzer + Phase 4 scoring). Nothing is sent
 * anywhere.
 *
 * Read only: the composer is never written to, focused, submitted or cleared,
 * and no event is cancelled. The indicator is a separate element on <body>
 * (closed shadow root), positioned with fixed coordinates next to the composer,
 * so ChatGPT's own layout is never changed. Clicking the score opens the full
 * results panel (chatgpt-results-panel.js) for the composer's current text.
 *
 * ChatGPT re-renders its composer when conversations change, so the composer
 * is looked up again on every check instead of being bound once.
 */
(function () {
  'use strict';

  // One instance per page (this is the extension's isolated world, invisible to ChatGPT).
  // Own property only: a page element whose id is this name also appears on window, but only as an inherited property.
  if (Object.prototype.hasOwnProperty.call(window, '__promptcraftLiveScore')) return;

  const scorer = PromptCraft.require('scorer');

  const HOST_ID = 'promptcraft-live-score';
  const OWN_HOST = '__promptcraftLiveScoreHost';
  const DEBOUNCE_MS = 400;          // score after typing pauses this long
  const CHECK_MS = 500;             // composer lookup, programmatic changes, position
  const MAX_CHARS = 20000;          // same limit as the popup
  const GAP = 6;

  // Logged-in composer first, then the logged-out one, then generic fallbacks.
  const COMPOSER_SELECTORS = ['#prompt-textarea', 'textarea[name="prompt"]', 'form textarea', 'form [contenteditable="true"]'];

  const TONES = {
    excellent: ['#12805c', '#e5f6ef'], 'very-good': ['#2f6fd6', '#e8f0fd'], good: ['#2f6fd6', '#e8f0fd'],
    'needs-improvement': ['#b35c00', '#fff3e2'], weak: ['#c0352b', '#fdecea']
  };

  const token = String(Math.random()).slice(2);
  const state = { composer: null, lastText: null, timer: null, interval: null, host: null, view: null, stopped: false };

  /* ---------- composer ---------- */

  function isVisible(el) {
    if (!el || !el.isConnected) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  function findComposer() {
    for (let i = 0; i < COMPOSER_SELECTORS.length; i++) {
      const all = document.querySelectorAll(COMPOSER_SELECTORS[i]);
      for (let j = 0; j < all.length; j++) {
        if (isVisible(all[j])) return all[j];
      }
    }
    return null;
  }

  function readText(el) {
    if (!el) return '';
    return el.tagName === 'TEXTAREA' || el.tagName === 'INPUT' ? el.value : el.innerText || '';
  }

  /* ---------- indicator ---------- */

  function style(el, props) {
    // CSSOM assignments, so the page's Content Security Policy cannot block them.
    Object.keys(props).forEach(function (k) { el.style.setProperty(k, props[k]); });
    return el;
  }

  function createHost() {
    // The indicator of a copy that this one replaces. It is remembered in this isolated world, never looked up by id.
    if (Object.prototype.hasOwnProperty.call(window, OWN_HOST)) window[OWN_HOST].remove();
    const host = document.createElement('div');
    window[OWN_HOST] = host;
    host.id = HOST_ID;
    host.setAttribute('data-instance', token);
    style(host, { position: 'fixed', 'z-index': '2147483000', 'pointer-events': 'none', top: '0', left: '0', display: 'none' });
    const root = host.attachShadow({ mode: 'closed' });
    // A button: clicking it opens the full results. Only the button takes clicks, not the host.
    const pill = style(document.createElement('button'), {
      display: 'flex', 'align-items': 'center', gap: '6px', padding: '3px 9px', 'border-radius': '999px',
      border: '1px solid', 'box-shadow': '0 1px 3px rgba(0,0,0,.12)', 'white-space': 'nowrap', margin: '0',
      font: '500 12px/18px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
      'pointer-events': 'auto', cursor: 'pointer'
    });
    pill.type = 'button';
    pill.title = 'Show full PromptCraft results';
    pill.setAttribute('aria-live', 'polite');
    pill.addEventListener('click', openResults);
    const label = style(document.createElement('span'), { opacity: '.8' });
    label.textContent = 'Prompt score';
    const score = style(document.createElement('span'), { 'font-weight': '700', 'font-size': '13px' });
    const band = document.createElement('span');
    pill.append(label, score, band);
    root.appendChild(pill);
    document.body.appendChild(host);
    state.host = host;
    state.view = { pill: pill, label: label, score: score, band: band };
  }

  function hide() {
    if (state.host) state.host.style.display = 'none';
  }

  function show(result) {
    if (!state.host || !state.host.isConnected) createHost();
    const v = state.view;
    if (result.tooLong) {
      v.score.textContent = '';
      v.band.textContent = 'too long to score (over 20,000 characters)';
      style(v.pill, { color: '#555', background: '#f3f3f3', 'border-color': '#d0d0d0' });
    } else {
      const tone = TONES[result.bandId] || TONES.good;
      v.score.textContent = String(result.score);
      v.band.textContent = result.band;
      style(v.pill, { color: tone[0], background: tone[1], 'border-color': tone[0] });
    }
    state.host.style.display = 'block';
    position();
  }

  function openResults() {
    const panel = window.__promptcraftResultsPanel;
    if (panel && state.composer) panel.open(state.composer, readText);
  }

  /** Just above the composer's top-right corner; below it if there is no room above. */
  function position() {
    if (!state.host || state.host.style.display === 'none' || !isVisible(state.composer)) return;
    const anchor = state.composer.closest('form') || state.composer;
    const r = anchor.getBoundingClientRect();
    const w = state.view.pill.offsetWidth;
    const h = state.view.pill.offsetHeight;
    let top = r.top - h - GAP;
    if (top < GAP) top = r.bottom + GAP;
    const left = Math.max(GAP, Math.min(r.right - w, window.innerWidth - w - GAP));
    state.host.style.top = Math.round(top) + 'px';
    state.host.style.left = Math.round(left) + 'px';
  }

  /* ---------- scoring ---------- */

  function score(text) {
    if (text.length > MAX_CHARS) return { tooLong: true };
    const r = scorer.evaluate({ userPrompt: text, systemPrompt: '' }).score;
    return { score: r.score, band: r.band.label, bandId: r.band.id };
  }

  function update() {
    state.timer = null;
    const text = readText(state.composer);
    state.lastText = text;
    if (!text.trim()) { hide(); return; }
    try {
      show(score(text));
    } catch (e) {
      hide();   // never disturb the page
    }
  }

  /** Score after typing pauses; an empty composer is hidden at once (nothing to score). */
  function schedule() {
    clearTimeout(state.timer);
    state.timer = null;
    if (!readText(state.composer).trim()) update();
    else state.timer = setTimeout(update, DEBOUNCE_MS);
  }

  /* ---------- watching ---------- */

  /**
   * True when a newer copy of this script has taken over. The page can create elements with any id, so an
   * element alone proves nothing: the newer copy is recognised by its object in this isolated world, which the
   * page cannot reach. Only a copy that has lost its extension (after a reload or update) yields to another indicator.
   */
  function replaced() {
    const current = Object.prototype.hasOwnProperty.call(window, '__promptcraftLiveScore') ? window.__promptcraftLiveScore : api;
    if (current !== api) return Boolean(current.state.host);   // once its indicator exists, so the score never disappears in between
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id) return false;
    return Array.from(document.querySelectorAll('#' + HOST_ID)).some(function (el) { return el !== state.host; });
  }

  function stop() {
    state.stopped = true;
    if (state.host) state.host.remove();
    clearInterval(state.interval);
    clearTimeout(state.timer);
    document.removeEventListener('input', onInput, true);
    window.removeEventListener('resize', position);
  }

  function check() {
    if (replaced()) { stop(); return; }

    const composer = findComposer();
    if (composer !== state.composer) {
      // New conversation or re-rendered composer: the old score no longer applies.
      clearTimeout(state.timer);
      state.timer = null;
      state.composer = composer;
      state.lastText = null;
      hide();
    }
    if (!composer) return;
    // Catches changes made without an input event (for example ChatGPT clearing the box after sending).
    if (readText(composer) !== state.lastText && !state.timer) schedule();
    position();
  }

  function onInput(e) {
    const composer = findComposer();
    if (composer && (e.target === composer || composer.contains(e.target))) {
      state.composer = composer;
      schedule();
    }
  }

  const api = { state: state, update: update, stop: stop };
  window.__promptcraftLiveScore = api;

  document.addEventListener('input', onInput, { capture: true, passive: true });
  window.addEventListener('resize', position, { passive: true });
  state.interval = setInterval(check, CHECK_MS);
  check();
})();
