/*
 * Full PromptCraft results inside ChatGPT, opened by clicking the live score.
 *
 * Shows the same Analyze Prompt and Improve Prompt results as the popup for the
 * text in ChatGPT's message box. All results come from popupViewModel (the
 * popup's own view model: scorer.evaluate + improver.improve); this file only
 * renders them, with the popup's structure, class names and styles.
 *
 * Invariants:
 *   - Opening, refreshing and closing the panel never change the message box.
 *   - Only "Use Improved Prompt" writes to it, replacing its text; nothing is
 *     ever sent or submitted.
 *   - Text from the engine or the user is inserted with textContent only.
 *   - The panel lives in its own closed shadow root, so ChatGPT's page cannot
 *     read it and the page's styles do not apply to it.
 */
(function () {
  'use strict';

  // Own property only: a page element whose id is this name also appears on window, but only as an inherited property.
  if (Object.prototype.hasOwnProperty.call(window, '__promptcraftResultsPanel')) return;

  const VM = PromptCraft.require('popupViewModel');
  const HOST_ID = 'promptcraft-results-panel';
  const CIRCUMFERENCE = 2 * Math.PI * 52;
  const SVG = 'http://www.w3.org/2000/svg';

  // The popup's stylesheet (src/popup/popup.css), scoped to the panel.
  const CSS = [
    ':host { all: initial; }',
    '.pc-root { --bg: #f6f7fb; --card: #ffffff; --text: #1b1f33; --muted: #5f6680; --line: #e3e6ef; --accent: #4f46e5;',
    '  --accent-ink: #ffffff; --accent-soft: #eef0ff; --great: #12805c; --great-soft: #e5f6ef; --good: #2f6fd6; --good-soft: #e8f0fd;',
    '  --warn: #b35c00; --warn-soft: #fff3e2; --bad: #c0352b; --bad-soft: #fdecea; --muted-soft: #eef0f4; --radius: 10px;',
    '  --shadow: 0 1px 2px rgba(20, 24, 45, .06), 0 2px 8px rgba(20, 24, 45, .05);',
    '  position: fixed; top: 12px; right: 12px; bottom: 12px; width: min(440px, calc(100vw - 24px)); display: flex; flex-direction: column;',
    '  font: 13.5px/1.5 system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; color: var(--text);',
    '  background: var(--bg); border: 1px solid var(--line); border-radius: 14px; box-shadow: 0 12px 40px rgba(20, 24, 45, .22); overflow: hidden; }',
    '* { box-sizing: border-box; }',
    '[hidden] { display: none !important; }',
    'button { font: inherit; }',
    'h1, h2, p { margin: 0; }',
    '.pc-header { display: flex; align-items: center; gap: 8px; padding: 12px 14px 10px; border-bottom: 1px solid var(--line); background: var(--card); }',
    '.pc-brand { flex: 1; min-width: 0; }',
    '.pc-brand h1 { font-size: 16px; line-height: 1.2; letter-spacing: -.01em; }',
    '.pc-brand p { font-size: 12px; color: var(--muted); }',
    '.pc-icon-btn { min-width: 28px; height: 28px; border-radius: 999px; border: 1px solid var(--line); background: var(--card);',
    '  color: var(--muted); cursor: pointer; font-weight: 600; padding: 0 9px; }',
    '.pc-icon-btn:hover { color: var(--accent); border-color: var(--accent); }',
    '.pc-scroll { flex: 1; overflow-y: auto; padding: 12px 16px 12px; }',
    '.pc-message { background: var(--card); border: 1px solid var(--line); border-radius: var(--radius); padding: 12px; color: var(--muted); }',
    '.pc-actions { display: flex; gap: 8px; flex-wrap: wrap; }',
    '.pc-btn { border-radius: 8px; padding: 8px 12px; border: 1px solid transparent; cursor: pointer; font-weight: 600;',
    '  transition: background .15s, border-color .15s, color .15s; }',
    '.pc-btn:focus-visible, .pc-tab:focus-visible, .pc-icon-btn:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }',
    '.pc-btn:disabled { opacity: .5; cursor: not-allowed; }',
    '.pc-btn-primary { background: var(--accent); color: var(--accent-ink); }',
    '.pc-btn-primary:hover:not(:disabled) { background: #4338ca; }',
    '.pc-btn-secondary { background: var(--card); color: var(--accent); border-color: #c9c6f7; }',
    '.pc-btn-secondary:hover:not(:disabled) { background: var(--accent-soft); }',
    '.pc-actions .pc-btn-primary, .pc-actions .pc-btn-secondary { flex: 1 1 auto; }',
    '.pc-stale { background: var(--warn-soft); color: var(--warn); border-radius: 8px; padding: 6px 10px; font-size: 12px; margin-bottom: 8px; }',
    '.pc-tabs { display: flex; gap: 4px; border-bottom: 1px solid var(--line); margin-bottom: 12px; }',
    '.pc-tab { background: none; border: 0; border-bottom: 2px solid transparent; padding: 7px 10px; margin-bottom: -1px;',
    '  color: var(--muted); font-weight: 600; cursor: pointer; }',
    '.pc-tab[aria-selected="true"] { color: var(--accent); border-bottom-color: var(--accent); }',
    '.pc-score-card { display: flex; align-items: center; gap: 14px; background: var(--card); border: 1px solid var(--line);',
    '  border-radius: var(--radius); padding: 12px; box-shadow: var(--shadow); }',
    '.pc-gauge { position: relative; width: 84px; height: 84px; flex: none; }',
    '.pc-gauge svg { width: 100%; height: 100%; transform: rotate(-90deg); }',
    '.pc-gauge circle { fill: none; stroke-width: 10; }',
    '.pc-gauge-track { stroke: var(--muted-soft); }',
    '.pc-gauge-value { stroke: var(--accent); stroke-linecap: round; stroke-dasharray: 326.73; stroke-dashoffset: 326.73; transition: stroke-dashoffset .5s ease; }',
    '.pc-gauge-text { position: absolute; inset: 0; display: flex; align-items: baseline; justify-content: center; padding-top: 26px; }',
    '.pc-gauge-text span { font-size: 26px; font-weight: 700; letter-spacing: -.02em; }',
    '.pc-gauge-text small { color: var(--muted); font-size: 11px; margin-left: 1px; }',
    '.pc-kicker { font-size: 11px; text-transform: uppercase; letter-spacing: .06em; color: var(--muted); }',
    '.pc-band { font-size: 18px; font-weight: 700; }',
    '.pc-meta { font-size: 12px; color: var(--muted); }',
    '.pc-explanation { font-size: 12.5px; color: var(--muted); margin: 8px 2px 4px; }',
    '.tone-great { color: var(--great); } .tone-good { color: var(--good); } .tone-warn { color: var(--warn); }',
    '.tone-bad { color: var(--bad); } .tone-muted { color: var(--muted); }',
    '.pc-score-card.tone-great .pc-gauge-value { stroke: var(--great); }',
    '.pc-score-card.tone-good .pc-gauge-value { stroke: var(--good); }',
    '.pc-score-card.tone-warn .pc-gauge-value { stroke: var(--warn); }',
    '.pc-score-card.tone-bad .pc-gauge-value { stroke: var(--bad); }',
    '.pc-section-title { font-size: 13px; margin: 14px 0 6px; }',
    '.pc-sub { font-weight: 400; color: var(--muted); font-size: 12px; }',
    '.pc-dimensions { background: var(--card); border: 1px solid var(--line); border-radius: var(--radius); overflow: hidden; }',
    '.pc-dim { border-top: 1px solid var(--line); }',
    '.pc-dim:first-child { border-top: 0; }',
    '.pc-dim summary { display: grid; grid-template-columns: 1fr auto 54px; align-items: center; gap: 8px; padding: 7px 10px;',
    '  cursor: pointer; list-style: none; }',
    '.pc-dim summary::-webkit-details-marker { display: none; }',
    '.pc-dim summary:hover { background: #fafbff; }',
    '.pc-dim-name { font-weight: 500; }',
    '.pc-dim-name::before { content: "\\25B8"; display: inline-block; width: 12px; color: var(--muted); transition: transform .15s; }',
    '.pc-dim[open] .pc-dim-name::before { transform: rotate(90deg); }',
    '.pc-dim.is-muted .pc-dim-name { color: var(--muted); }',
    '.pc-bar { height: 6px; background: var(--muted-soft); border-radius: 3px; overflow: hidden; }',
    '.pc-bar i { display: block; height: 100%; border-radius: 3px; background: currentColor; }',
    '.pc-dim-body { padding: 0 10px 9px 30px; font-size: 12.5px; color: var(--muted); }',
    '.pc-dim-body ul { margin: 4px 0 0; padding-left: 16px; }',
    '.pc-dim-body li { margin: 2px 0; color: var(--text); }',
    '.pc-pill { display: inline-block; font-size: 11px; font-weight: 600; padding: 1px 8px; border-radius: 999px; white-space: nowrap; }',
    '.pill-great { background: var(--great-soft); color: var(--great); }',
    '.pill-good { background: var(--good-soft); color: var(--good); }',
    '.pill-warn { background: var(--warn-soft); color: var(--warn); }',
    '.pill-bad { background: var(--bad-soft); color: var(--bad); }',
    '.pill-muted { background: var(--muted-soft); color: var(--muted); }',
    '.pc-classification { margin: 0 0 8px; }',
    '.pc-validity { background: var(--card); border: 1px solid var(--line); border-left: 4px solid var(--muted); border-radius: 12px;',
    '  padding: 10px 12px; margin-bottom: 10px; font-size: 12.5px; }',
    '.pc-validity.validity-great { border-left-color: var(--great); }',
    '.pc-validity.validity-warn { border-left-color: var(--warn); }',
    '.pc-validity.validity-bad { border-left-color: var(--bad); }',
    '.pc-validity-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }',
    '.pc-validity-head .pc-pill { text-transform: uppercase; }',
    '.pc-validity-reason { margin: 4px 0 0; }',
    '.pc-validity-sub { margin: 6px 0 0; font-weight: 600; font-size: 12px; }',
    '.pc-columns { display: grid; grid-template-columns: 1fr 1fr; gap: 0 12px; }',
    '@media (max-width: 420px) { .pc-columns { grid-template-columns: 1fr; } }',
    '.pc-list { margin: 0; padding: 0; list-style: none; font-size: 12.5px; }',
    '.pc-list li { position: relative; padding: 3px 0 3px 16px; }',
    '.pc-list li::before { position: absolute; left: 0; top: 3px; font-weight: 700; }',
    '.pc-list-good li::before { content: "\\2713"; color: var(--great); }',
    '.pc-list-bad li::before { content: "!"; color: var(--bad); left: 4px; }',
    '.pc-list-warn li::before { content: "\\2022"; color: var(--warn); left: 3px; }',
    '.pc-list:not(.pc-list-good):not(.pc-list-bad):not(.pc-list-warn) li::before { content: "\\2013"; color: var(--muted); }',
    '.pc-list .pc-none::before { content: none !important; }',
    '.pc-none { color: var(--muted); padding-left: 0 !important; }',
    '.pc-quote { color: var(--muted); }',
    '.pc-suggestions { margin: 0; padding-left: 20px; font-size: 12.5px; }',
    '.pc-suggestions li { margin: 0 0 6px; }',
    '.pc-suggestions .pc-pill { margin-left: 4px; }',
    '.pc-gain { color: var(--great); font-weight: 600; font-size: 11.5px; margin-left: 4px; }',
    '.pc-disclaimer { font-size: 11px; color: var(--muted); margin-top: 12px; border-top: 1px dashed var(--line); padding-top: 8px; }',
    '.pc-banner { border-radius: var(--radius); padding: 9px 12px; }',
    '.pc-banner-title { font-weight: 700; }',
    '.pc-banner-text { font-size: 12.5px; }',
    '.pc-banner.tone-great { background: var(--great-soft); } .pc-banner.tone-good { background: var(--good-soft); }',
    '.pc-banner.tone-warn { background: var(--warn-soft); } .pc-banner.tone-muted { background: var(--muted-soft); }',
    '.pc-banner .pc-banner-text { color: var(--text); }',
    '.pc-delta { font-size: 12px; color: var(--muted); margin: 6px 2px 10px; }',
    '.pc-delta strong { color: var(--text); }',
    '.pc-compare { display: grid; gap: 10px; }',
    '.pc-box { border-radius: var(--radius); border: 1px solid var(--line); background: var(--card); }',
    '.pc-box-original { background: #f1f2f6; }',
    '.pc-box-head { display: flex; justify-content: space-between; align-items: center; padding: 7px 10px; font-weight: 700;',
    '  color: var(--accent); border-bottom: 1px solid var(--line); font-size: 12.5px; }',
    '.pc-box-original .pc-box-head { color: var(--muted); }',
    '.pc-box-original .pc-prompt { color: var(--muted); }',
    '.pc-box-improved { border: 1.5px solid var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); }',
    '.pc-tag { font-weight: 500; color: var(--muted); font-size: 11.5px; }',
    '.pc-prompt { margin: 0; padding: 10px; white-space: pre-wrap; word-wrap: break-word; max-height: 300px; overflow: auto;',
    '  font-family: inherit; font-size: 13px; line-height: 1.6; color: var(--text); }',
    '.pc-prompt:focus { outline: 2px solid var(--accent-soft); }',
    'mark.pc-ph, .pc-prompt mark { background: #fff1c2; color: #7a4b00; border-radius: 3px; padding: 0 2px; }',
    '.pc-actions-out { margin-top: 10px; }',
    '.pc-toast { position: absolute; left: 50%; bottom: 44px; transform: translateX(-50%); background: #1b1f33; color: #fff;',
    '  padding: 7px 14px; border-radius: 999px; font-size: 12.5px; box-shadow: 0 4px 16px rgba(0,0,0,.18);',
    '  max-width: calc(100% - 32px); text-align: center; }',
    '.pc-toast.is-error { background: var(--bad); }'
  ].join('\n');

  const state = { host: null, root: null, el: null, composer: null, readText: null, lastText: null,
    improvedText: '', staleTimer: null, toastTimer: null };

  /* ---------- small DOM helpers (as in popup.js) ---------- */

  function node(tag, className, text) {
    const n = document.createElement(tag);
    if (className) n.className = className;
    if (text != null) n.textContent = text;
    return n;
  }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  function pill(text, tone) { return node('span', 'pc-pill pill-' + tone, text); }
  function priorityTone(id) { return id === 'essential' ? 'bad' : id === 'recommended' ? 'warn' : 'muted'; }
  function emptyItem(list, text) { list.appendChild(node('li', 'pc-none', text)); }
  function add(parent, child) { parent.appendChild(child); return child; }

  /* ---------- building the panel ---------- */

  function applyStyles(root) {
    // A constructed stylesheet is not subject to the page's style-src policy.
    try {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(CSS);
      root.adoptedStyleSheets = [sheet];
    } catch (e) {
      root.appendChild(node('style', null, CSS));
    }
  }

  function build() {
    const host = document.createElement('div');
    host.id = HOST_ID;
    host.style.setProperty('position', 'fixed');
    host.style.setProperty('z-index', '2147483001');
    host.style.setProperty('top', '0');
    host.style.setProperty('left', '0');
    const root = host.attachShadow({ mode: 'closed' });
    applyStyles(root);
    const el = {};

    const app = add(root, node('div', 'pc-root'));
    app.setAttribute('role', 'dialog');
    app.setAttribute('aria-label', 'PromptCraft results');
    const header = add(app, node('header', 'pc-header'));
    const brand = add(header, node('div', 'pc-brand'));
    add(brand, node('h1', null, 'PromptCraft'));
    add(brand, node('p', null, 'Results for the prompt in the message box'));
    el.refresh = add(header, node('button', 'pc-icon-btn', 'Refresh'));
    el.refresh.type = 'button';
    el.refresh.title = 'Analyze and improve the current text of the message box again';
    el.close = add(header, node('button', 'pc-icon-btn', '✕'));
    el.close.type = 'button';
    el.close.title = 'Close';
    el.close.setAttribute('aria-label', 'Close PromptCraft results');

    const scroll = add(app, node('div', 'pc-scroll'));
    el.scroll = scroll;
    el.stale = add(scroll, node('p', 'pc-stale', 'The text in the message box has changed since these results were produced. Click Refresh to update them.'));
    el.message = add(scroll, node('p', 'pc-message'));
    el.results = add(scroll, node('section', 'pc-results'));
    el.results.setAttribute('aria-label', 'Results');

    // The final classification stays visible above both tabs.
    el.classification = add(el.results, node('div', 'pc-classification'));
    el.classification.setAttribute('aria-label', 'Prompt Classification');
    el.classificationLabel = add(el.classification, node('span', 'pc-pill'));
    el.classificationNote = add(el.classification, node('p', 'pc-meta'));
    const tabs = add(el.results, node('div', 'pc-tabs'));
    tabs.setAttribute('role', 'tablist');
    el.tabAnalysis = add(tabs, node('button', 'pc-tab', 'Analysis'));
    el.tabImproved = add(tabs, node('button', 'pc-tab', 'Improved Prompt'));
    [el.tabAnalysis, el.tabImproved].forEach(function (b) { b.type = 'button'; b.setAttribute('role', 'tab'); });

    // Analysis tab: the popup's analysis panel.
    const pa = el.panelAnalysis = add(el.results, node('div', 'pc-panel'));
    pa.setAttribute('role', 'tabpanel');
    // Prompt validity: a separate check, shown above the Accuracy Score.
    el.validity = add(pa, node('div', 'pc-validity'));
    el.validity.setAttribute('aria-label', 'Prompt Validity');
    const vh = add(el.validity, node('div', 'pc-validity-head'));
    add(vh, node('span', 'pc-kicker', 'Prompt Validity'));
    el.validityStatus = add(vh, node('span', 'pc-pill'));
    el.validityReason = add(el.validity, node('p', 'pc-validity-reason'));
    el.validityIssuesWrap = add(el.validity, node('div'));
    add(el.validityIssuesWrap, node('p', 'pc-validity-sub', 'Detected issues'));
    el.validityIssues = add(el.validityIssuesWrap, node('ul', 'pc-list pc-list-bad pc-validity-list'));
    el.validitySuggestionsWrap = add(el.validity, node('div'));
    add(el.validitySuggestionsWrap, node('p', 'pc-validity-sub', 'How to fix it'));
    el.validitySuggestions = add(el.validitySuggestionsWrap, node('ul', 'pc-list pc-list-warn pc-validity-list'));
    el.scoreCard = add(pa, node('div', 'pc-score-card'));
    el.gauge = add(el.scoreCard, node('div', 'pc-gauge'));
    el.gauge.setAttribute('role', 'img');
    const svg = el.gauge.appendChild(document.createElementNS(SVG, 'svg'));
    svg.setAttribute('viewBox', '0 0 120 120');
    svg.setAttribute('aria-hidden', 'true');
    ['pc-gauge-track', 'pc-gauge-value'].forEach(function (cls) {
      const c = svg.appendChild(document.createElementNS(SVG, 'circle'));
      c.setAttribute('class', cls);
      c.setAttribute('cx', '60'); c.setAttribute('cy', '60'); c.setAttribute('r', '52');
      if (cls === 'pc-gauge-value') el.gaugeValue = c;
    });
    const gt = add(el.gauge, node('div', 'pc-gauge-text'));
    el.score = add(gt, node('span', null, '0'));
    add(gt, node('small', null, '/100'));
    const info = add(el.scoreCard, node('div', 'pc-score-info'));
    add(info, node('p', 'pc-kicker', VM.TEXT.scoreLabel));
    el.band = add(info, node('p', 'pc-band'));
    el.meta = add(info, node('p', 'pc-meta'));
    el.langNote = add(pa, node('p', 'pc-stale'));
    el.explanation = add(pa, node('p', 'pc-explanation'));
    const dimTitle = add(pa, node('h2', 'pc-section-title', 'Analysis dimensions '));
    el.dimSummary = add(dimTitle, node('span', 'pc-sub'));
    el.dimensions = add(pa, node('div', 'pc-dimensions'));
    const cols = add(pa, node('div', 'pc-columns'));
    const c1 = add(cols, node('div'));
    add(c1, node('h2', 'pc-section-title', 'Strengths'));
    el.strengths = add(c1, node('ul', 'pc-list pc-list-good'));
    const c2 = add(cols, node('div'));
    add(c2, node('h2', 'pc-section-title', 'Weaknesses'));
    el.weaknesses = add(c2, node('ul', 'pc-list pc-list-bad'));
    add(pa, node('h2', 'pc-section-title', 'Suggestions'));
    el.suggestions = add(pa, node('ol', 'pc-suggestions'));
    el.disclaimer = add(pa, node('p', 'pc-disclaimer'));

    // Improved Prompt tab: the popup's improvement panel.
    const pi = el.panelImproved = add(el.results, node('div', 'pc-panel'));
    pi.setAttribute('role', 'tabpanel');
    el.banner = add(pi, node('div', 'pc-banner'));
    el.improveTitle = add(el.banner, node('p', 'pc-banner-title'));
    el.improveMessage = add(el.banner, node('p', 'pc-banner-text'));
    el.delta = add(pi, node('p', 'pc-delta'));
    const compare = add(pi, node('div', 'pc-compare'));
    const ob = add(compare, node('div', 'pc-box pc-box-original'));
    add(add(ob, node('div', 'pc-box-head')), node('span', null, 'Original prompt'));
    el.original = add(ob, node('pre', 'pc-prompt'));
    const ib = add(compare, node('div', 'pc-box pc-box-improved'));
    const ih = add(ib, node('div', 'pc-box-head'));
    add(ih, node('span', null, 'Improved prompt'));
    el.improvedTag = add(ih, node('span', 'pc-tag'));
    el.improved = add(ib, node('pre', 'pc-prompt'));
    el.improved.tabIndex = 0;
    el.improved.setAttribute('aria-label', 'Improved prompt');
    const acts = add(pi, node('div', 'pc-actions pc-actions-out'));
    el.copy = add(acts, node('button', 'pc-btn pc-btn-primary', 'Copy Improved Prompt'));
    el.copy.title = 'Copy the improved prompt to the clipboard';
    el.use = add(acts, node('button', 'pc-btn pc-btn-secondary', 'Use Improved Prompt'));
    el.use.title = 'Replace the text in the message box with the improved prompt. It is not sent.';
    [el.copy, el.use].forEach(function (b) { b.type = 'button'; });
    el.missingWrap = add(pi, node('div'));
    add(el.missingWrap, node('h2', 'pc-section-title', 'Still needed from you'));
    el.missing = add(el.missingWrap, node('ul', 'pc-list pc-list-warn'));
    el.changesWrap = add(pi, node('div'));
    add(el.changesWrap, node('h2', 'pc-section-title', 'What changed'));
    el.changes = add(el.changesWrap, node('ul', 'pc-list'));

    el.toast = add(app, node('div', 'pc-toast'));
    el.toast.setAttribute('role', 'status');
    el.toast.setAttribute('aria-live', 'polite');
    el.toast.hidden = true;

    el.close.addEventListener('click', close);
    el.refresh.addEventListener('click', function () { run(); });
    el.tabAnalysis.addEventListener('click', function () { selectTab('analysis'); });
    el.tabImproved.addEventListener('click', function () { selectTab('improved'); });
    el.copy.addEventListener('click', copyImproved);
    el.use.addEventListener('click', useImproved);
    // Keys typed in the panel stay in the panel (ChatGPT has its own shortcuts).
    app.addEventListener('keydown', function (e) {
      e.stopPropagation();
      if (e.key === 'Escape') close();
    });

    document.body.appendChild(host);
    state.host = host;
    state.root = root;
    state.el = el;
  }

  /* ---------- rendering (same output as popup.js) ---------- */

  function renderValidity(v) {
    const el = state.el;
    el.validity.hidden = !v;
    if (!v) return;
    el.validity.className = 'pc-validity validity-' + v.tone;
    el.validity.dataset.status = v.status;
    el.validityStatus.className = 'pc-pill pill-' + v.tone;
    el.validityStatus.textContent = v.label;
    el.validityStatus.hidden = !v.label;
    el.validityReason.textContent = v.reason;
    clear(el.validityIssues);
    v.issues.forEach(function (i) {
      const li = node('li', null, i.text);
      if (i.quote.length) li.appendChild(node('span', 'pc-quote', ' (' + i.quote.join(', ') + ')'));
      el.validityIssues.appendChild(li);
    });
    el.validityIssuesWrap.hidden = !v.issues.length;
    clear(el.validitySuggestions);
    v.suggestions.forEach(function (s) { el.validitySuggestions.appendChild(node('li', null, s)); });
    el.validitySuggestionsWrap.hidden = !v.suggestions.length;
  }

  /* The final classification of the original prompt, above both tabs. */
  function renderClassification(c) {
    const el = state.el;
    el.classification.hidden = !c;
    if (!c) return;
    el.classificationLabel.className = 'pc-pill pill-' + c.tone;
    el.classificationLabel.textContent = c.label;
    el.classificationNote.textContent = c.note;
    el.classificationNote.hidden = !c.note;
  }

  function renderAnalysis(v) {
    renderClassification(v.classification);
    const el = state.el;
    renderValidity(v.validity);
    el.score.textContent = String(v.score);
    el.gaugeValue.style.strokeDashoffset = String(CIRCUMFERENCE * (1 - v.score / 100));
    el.gauge.setAttribute('aria-label', VM.TEXT.scoreLabel + ': ' + v.score + ' out of 100, ' + v.band.label);
    el.scoreCard.className = 'pc-score-card tone-' + v.band.tone;
    el.band.className = 'pc-band tone-' + v.band.tone;
    el.band.textContent = v.band.label;
    el.meta.textContent = 'Category: ' + v.category + ' · Language: ' + v.language;
    el.explanation.textContent = v.explanation;
    el.langNote.textContent = v.languageNote;
    el.langNote.hidden = !v.languageNote;
    el.dimSummary.textContent = '(' + v.countedDimensions + ' of ' + v.dimensions.length + ' counted for this prompt)';

    clear(el.dimensions);
    v.dimensions.forEach(function (d) {
      const box = node('details', 'pc-dim' + (d.counted ? '' : ' is-muted'));
      box.dataset.dimension = d.id;
      const sum = node('summary');
      sum.title = d.description;
      sum.appendChild(node('span', 'pc-dim-name', d.label));
      sum.appendChild(pill(d.statusLabel, d.tone));
      const bar = node('span', 'pc-bar tone-' + d.tone);
      const fill = node('i');
      fill.style.width = (d.counted ? d.score : 0) + '%';
      bar.appendChild(fill);
      bar.title = d.counted ? 'Dimension score: ' + d.score + '/100' : 'Not counted for this prompt';
      sum.appendChild(bar);
      box.appendChild(sum);
      const body = node('div', 'pc-dim-body');
      body.appendChild(node('p', null, d.explanation + (d.counted ? ' Score: ' + d.score + '/100.' : ' ' + d.note)));
      if (d.strengths.length || d.issues.length) {
        const ul = node('ul');
        d.strengths.forEach(function (s) {
          const li = node('li', null, '✓ ' + s.text);
          if (s.quote.length) li.appendChild(node('span', 'pc-quote', ' (' + s.quote.join(', ') + ')'));
          ul.appendChild(li);
        });
        d.issues.forEach(function (i) { ul.appendChild(node('li', null, i.priority + ': ' + i.text + ' ' + i.suggestion)); });
        body.appendChild(ul);
      }
      box.appendChild(body);
      el.dimensions.appendChild(box);
    });

    clear(el.strengths);
    v.strengths.forEach(function (s) {
      const li = node('li', null, s.text);
      if (s.quote.length) li.appendChild(node('span', 'pc-quote', ' (' + s.quote.join(', ') + ')'));
      el.strengths.appendChild(li);
    });
    if (!v.strengths.length) emptyItem(el.strengths, 'No clear strengths yet.');

    clear(el.weaknesses);
    v.weaknesses.forEach(function (w) {
      const li = node('li', null, w.text + ' ');
      li.appendChild(pill(w.priority, priorityTone(w.priorityId)));
      el.weaknesses.appendChild(li);
    });
    if (!v.weaknesses.length) emptyItem(el.weaknesses, 'No weaknesses found.');

    clear(el.suggestions);
    v.suggestions.forEach(function (s) {
      const li = node('li', null, s.text);
      li.appendChild(pill(s.priority, priorityTone(s.priorityId)));
      if (s.gain) li.appendChild(node('span', 'pc-gain', s.gain));
      el.suggestions.appendChild(li);
    });
    if (!v.suggestions.length) {
      el.suggestions.appendChild(node('li', 'pc-none', 'Nothing to change. The prompt is clear and complete for this task.'));
    }
    el.disclaimer.textContent = v.disclaimer;
  }

  function renderImprovement(v) {
    const el = state.el;
    el.banner.className = 'pc-banner tone-' + v.tone;
    el.improveTitle.textContent = v.title;
    el.improveMessage.textContent = v.message;
    clear(el.delta);
    if (v.scoreBefore != null && v.scoreAfter != null && v.changed) {
      el.delta.appendChild(document.createTextNode(VM.TEXT.scoreLabel + ': '));
      el.delta.appendChild(node('strong', null, v.scoreBefore + ' → ' + v.scoreAfter));
      if (v.placeholderCount) el.delta.appendChild(document.createTextNode(' (once the placeholders are filled in)'));
    } else if (v.scoreBefore != null) {
      el.delta.textContent = VM.TEXT.scoreLabel + ': ' + v.scoreBefore + '/100';
    }
    el.original.textContent = v.original;
    clear(el.improved);
    v.segments.forEach(function (s) {
      el.improved.appendChild(s.placeholder ? node('mark', 'pc-ph', s.text) : document.createTextNode(s.text));
    });
    // An invalid prompt gets an explanation, never an invented improved prompt.
    if (v.status === 'invalid') el.improved.appendChild(node('span', 'pc-none', v.emptyNote));
    el.improvedTag.textContent = v.status === 'invalid' ? 'Not available' : v.changed ? v.category + ' · ' + v.language : 'Unchanged';
    state.improvedText = v.improved;
    el.copy.disabled = !v.canCopy;
    el.use.disabled = !v.canUse;

    clear(el.missing);
    v.missing.forEach(function (m) {
      const li = node('li', null, m.text + ' ');
      if (m.placeholder) { li.appendChild(node('mark', 'pc-ph pc-quote', m.placeholder)); li.appendChild(document.createTextNode(' ')); }
      li.appendChild(pill(m.priority, m.priority === 'Essential' ? 'bad' : 'warn'));
      el.missing.appendChild(li);
    });
    el.missingWrap.hidden = !v.missing.length;
    clear(el.changes);
    v.changes.forEach(function (c) { el.changes.appendChild(node('li', null, c)); });
    el.changesWrap.hidden = !v.changes.length;
  }

  function selectTab(which) {
    const el = state.el;
    const improved = which === 'improved';
    el.tabAnalysis.setAttribute('aria-selected', String(!improved));
    el.tabImproved.setAttribute('aria-selected', String(improved));
    el.panelAnalysis.hidden = improved;
    el.panelImproved.hidden = !improved;
  }

  function toast(message, isError) {
    const el = state.el;
    el.toast.textContent = message;
    el.toast.classList.toggle('is-error', Boolean(isError));
    el.toast.hidden = false;
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () { el.toast.hidden = true; }, 2600);
  }

  /* ---------- actions ---------- */

  function currentText() {
    return state.composer && state.composer.isConnected ? state.readText(state.composer) : '';
  }

  /** Analyze and improve the current text of the message box (read only). */
  function run() {
    const el = state.el;
    const text = currentText();
    state.lastText = text;
    state.improvedText = '';
    el.stale.hidden = true;
    const problem = VM.validate(text, '', 'analyze');
    let shown = false;
    if (!problem) {
      try {
        const r = VM.improve(text, '');
        renderAnalysis(r.analysis);
        renderImprovement(r.improvement);
        shown = true;
      } catch (err) {
        console.error('[PromptCraft]', err);
      }
    }
    el.message.textContent = problem ? problem.message : shown ? '' : VM.TEXT.engineError;
    el.message.hidden = shown;
    el.results.hidden = !shown;
    if (shown) selectTab('analysis');
    el.scroll.scrollTop = 0;
  }

  /** True when a newer copy of this script has taken over (see replaced() in chatgpt-live-score.js). */
  function replaced() {
    if (window.__promptcraftResultsPanel !== api) return true;
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id) return false;
    return Array.from(document.querySelectorAll('#' + HOST_ID)).some(function (el) { return el !== state.host; });
  }

  function watchForChanges() {
    clearInterval(state.staleTimer);
    state.staleTimer = setInterval(function () {
      if (!state.host || !state.host.isConnected) { clearInterval(state.staleTimer); return; }
      if (replaced()) { close(); return; }
      state.el.stale.hidden = currentText() === state.lastText;
    }, 400);
  }

  function open(composer, readText) {
    state.composer = composer;
    state.readText = readText;
    if (!state.host || !state.host.isConnected) build();
    state.host.style.display = 'block';
    run();
    watchForChanges();
    state.el.close.focus();
  }

  function close() {
    clearInterval(state.staleTimer);
    clearTimeout(state.toastTimer);
    if (state.host) state.host.remove();
    state.host = null;
    state.root = null;
    state.el = null;
  }

  function fallbackCopy(text) {
    return new Promise(function (resolve, reject) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      state.root.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      ta.remove();
      state.el.copy.focus();
      if (ok) resolve(); else reject(new Error('copy failed'));
    });
  }

  function copyImproved() {
    if (!state.improvedText) return;
    const text = state.improvedText;
    const note = state.el.improved.querySelector('mark') ? 'Copied. Remember to fill in the [placeholders].' : 'Improved prompt copied to the clipboard.';
    const write = navigator.clipboard && navigator.clipboard.writeText
      ? navigator.clipboard.writeText(text).catch(function () { return fallbackCopy(text); })
      : fallbackCopy(text);
    write.then(function () { toast(note); }, function () {
      toast('Could not copy automatically. Select the improved prompt and press Ctrl+C (Cmd+C on Mac).', true);
    });
  }

  function sameText(a, b) {
    const norm = function (s) { return String(s).replace(/\r/g, '').replace(/\n+/g, '\n').trim(); };
    return norm(a) === norm(b);
  }

  /**
   * Replace the whole text of the message box, the way a user's paste would, so
   * ChatGPT's editor registers the change. Nothing is sent.
   */
  function replaceComposerText(composer, text) {
    composer.focus();
    if (composer.tagName === 'TEXTAREA') {
      // The native setter, so the page's own framework sees a real change.
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(composer, text);
      composer.dispatchEvent(new Event('input', { bubbles: true }));
    } else {
      const range = document.createRange();
      range.selectNodeContents(composer);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      const data = new DataTransfer();
      data.setData('text/plain', text);
      const paste = new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true });
      composer.dispatchEvent(paste);
      // An editor without a paste handler gets the text inserted directly.
      if (!paste.defaultPrevented) document.execCommand('insertText', false, text);
    }
    return sameText(state.readText(composer), text);
  }

  function useImproved() {
    if (!state.improvedText) return;
    const composer = state.composer;
    let ok = false;
    if (composer && composer.isConnected) {
      try { ok = replaceComposerText(composer, state.improvedText); } catch (e) { ok = false; }
    }
    if (ok) {
      toast('The improved prompt is now in the message box. It has not been sent.');
    } else {
      toast('Could not replace the text in the message box. Use Copy Improved Prompt and paste it instead.', true);
    }
  }

  const api = {
    open: open,
    close: close,
    isOpen: function () { return Boolean(state.host && state.host.isConnected); },
    state: state
  };
  window.__promptcraftResultsPanel = api;
})();
