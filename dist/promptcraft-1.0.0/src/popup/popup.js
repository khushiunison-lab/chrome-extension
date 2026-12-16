/*
 * Popup controller. All logic lives in the engine (Phases 2–5) and in
 * popupViewModel; this file only reads the inputs, calls the view model and
 * renders the result. Text from the engine or the user is always inserted
 * with textContent, never as HTML.
 *
 * Invariants:
 *   - Analyze and Improve never modify either input field.
 *   - Only "Use as User Prompt" writes to the User Prompt, and nothing ever
 *     writes to the System Prompt except Reset (which clears it).
 */
(function () {
  'use strict';
  const VM = PromptCraft.require('popupViewModel');

  // In the toolbar popup the page keeps its fixed 420px width (see popup.css).
  // Opened as a normal tab, it is allowed to shrink with the window.
  const inToolbarPopup = typeof chrome !== 'undefined' && chrome.extension && chrome.extension.getViews &&
    chrome.extension.getViews({ type: 'popup' }).indexOf(window) >= 0;
  document.documentElement.classList.toggle('pc-tab', !inToolbarPopup);
  const CIRCUMFERENCE = 2 * Math.PI * 52;

  const $ = function (id) { return document.getElementById(id); };
  const el = {
    form: $('pc-form'), user: $('pc-user'), system: $('pc-system'), systemBox: $('pc-system-box'),
    userCount: $('pc-user-count'), userError: $('pc-user-error'), systemError: $('pc-system-error'),
    analyze: $('pc-analyze'), improve: $('pc-improve'), reset: $('pc-reset'),
    helpToggle: $('pc-help-toggle'), help: $('pc-help'), empty: $('pc-empty'),
    results: $('pc-results'), stale: $('pc-stale'),
    tabAnalysis: $('pc-tab-analysis'), tabImproved: $('pc-tab-improved'),
    panelAnalysis: $('pc-panel-analysis'), panelImproved: $('pc-panel-improved'),
    classification: $('pc-classification'), classificationLabel: $('pc-classification-label'), classificationNote: $('pc-classification-note'),
    validity: $('pc-validity'), validityStatus: $('pc-validity-status'), validityReason: $('pc-validity-reason'),
    validityIssuesWrap: $('pc-validity-issues-wrap'), validityIssues: $('pc-validity-issues'),
    validitySuggestionsWrap: $('pc-validity-suggestions-wrap'), validitySuggestions: $('pc-validity-suggestions'),
    scoreCard: $('pc-score-card'), gauge: $('pc-gauge'), gaugeValue: $('pc-gauge-value'), score: $('pc-score'),
    band: $('pc-band'), meta: $('pc-meta'), explanation: $('pc-explanation'), langNote: $('pc-lang-note'),
    dimSummary: $('pc-dim-summary'), dimensions: $('pc-dimensions'),
    strengths: $('pc-strengths'), weaknesses: $('pc-weaknesses'), suggestions: $('pc-suggestions'), disclaimer: $('pc-disclaimer'),
    banner: $('pc-improve-banner'), improveTitle: $('pc-improve-title'), improveMessage: $('pc-improve-message'),
    delta: $('pc-delta'), original: $('pc-original'), improved: $('pc-improved'),
    improvedTag: $('pc-improved-tag'), copy: $('pc-copy'), use: $('pc-use'),
    missingWrap: $('pc-missing-wrap'), missing: $('pc-missing'), changesWrap: $('pc-changes-wrap'), changes: $('pc-changes'),
    toast: $('pc-toast')
  };

  const state = { lastInput: null, improvedText: '', toastTimer: null };

  /* ---------- small DOM helpers ---------- */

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

  function toast(message, isError) {
    el.toast.textContent = message;
    el.toast.classList.toggle('is-error', Boolean(isError));
    el.toast.hidden = false;
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () { el.toast.hidden = true; }, 2600);
  }

  /* ---------- validation ---------- */

  function clearErrors() {
    [[el.user, el.userError], [el.system, el.systemError]].forEach(function (p) {
      p[0].removeAttribute('aria-invalid');
      p[1].hidden = true;
      p[1].textContent = '';
    });
  }

  function showError(problem) {
    const target = problem.field === 'system' ? [el.system, el.systemError] : [el.user, el.userError];
    if (problem.field === 'system') el.systemBox.open = true;
    target[0].setAttribute('aria-invalid', 'true');
    target[1].textContent = problem.message;
    target[1].hidden = false;
    target[0].focus();
  }

  function inputs() { return { user: el.user.value, system: el.system.value }; }

  /* ---------- rendering: analysis ---------- */

  /* Validity is a separate check, shown above the Accuracy Score. */
  function renderValidity(v) {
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
    el.classification.hidden = !c;
    if (!c) return;
    el.classificationLabel.className = 'pc-pill pill-' + c.tone;
    el.classificationLabel.textContent = c.label;
    el.classificationNote.textContent = c.note;
    el.classificationNote.hidden = !c.note;
  }

  function renderAnalysis(v) {
    renderClassification(v.classification);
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

  /* ---------- rendering: improvement ---------- */

  function renderImprovement(v) {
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
      // The placeholder is part of the prompt (and in the prompt's language), so it is marked as prompt content.
      if (m.placeholder) { li.appendChild(node('mark', 'pc-ph pc-quote', m.placeholder)); li.appendChild(document.createTextNode(' ')); }
      li.appendChild(pill(m.priority, m.priority === 'Essential' ? 'bad' : 'warn'));
      el.missing.appendChild(li);
    });
    el.missingWrap.hidden = !v.missing.length;
    clear(el.changes);
    v.changes.forEach(function (c) { el.changes.appendChild(node('li', null, c)); });
    el.changesWrap.hidden = !v.changes.length;
  }

  /* ---------- tabs and state ---------- */

  function selectTab(which) {
    const improved = which === 'improved';
    el.tabAnalysis.setAttribute('aria-selected', String(!improved));
    el.tabImproved.setAttribute('aria-selected', String(improved));
    el.panelAnalysis.hidden = improved;
    el.panelImproved.hidden = !improved;
  }

  function showResults() {
    el.results.hidden = false;
    el.empty.hidden = true;
    el.stale.hidden = true;
  }

  function markStale() {
    if (!state.lastInput || el.results.hidden) return;
    const now = inputs();
    el.stale.hidden = now.user === state.lastInput.user && now.system === state.lastInput.system;
  }

  function updateCount() { el.userCount.textContent = VM.wordCountLabel(el.user.value); }

  /* ---------- actions ---------- */

  function run(action) {
    clearErrors();
    const input = inputs();
    const problem = VM.validate(input.user, input.system, action);
    if (problem) { showError(problem); return false; }
    try {
      if (action === 'improve') {
        const r = VM.improve(input.user, input.system);
        renderAnalysis(r.analysis);
        renderImprovement(r.improvement);
        el.tabImproved.disabled = false;
        el.tabImproved.removeAttribute('title');
        selectTab('improved');
      } else {
        renderAnalysis(VM.analyze(input.user, input.system));
        selectTab('analysis');
      }
    } catch (err) {
      console.error('[PromptCraft]', err);
      toast(VM.TEXT.engineError, true);
      return false;
    }
    state.lastInput = input;
    showResults();
    return true;
  }

  function reset() {
    el.user.value = '';
    el.system.value = '';
    el.systemBox.open = false;
    clearErrors();
    el.results.hidden = true;
    el.empty.hidden = false;
    el.help.hidden = true;
    el.helpToggle.setAttribute('aria-expanded', 'false');
    el.tabImproved.disabled = true;
    el.tabImproved.title = 'Run Improve Prompt to see the improved version';
    selectTab('analysis');
    state.lastInput = null;
    state.improvedText = '';
    updateCount();
    el.user.focus();
    toast('Cleared.');
  }

  function fallbackCopy(text) {
    return new Promise(function (resolve, reject) {
      const previousFocus = document.activeElement;
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      if (previousFocus && previousFocus.focus) previousFocus.focus();
      if (ok) resolve(); else reject(new Error('copy failed'));
    });
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () { return fallbackCopy(text); });
    }
    return fallbackCopy(text);
  }

  function copyImproved() {
    if (!state.improvedText) return;
    const note = el.improved.querySelector('mark') ? 'Copied. Remember to fill in the [placeholders].' : 'Improved prompt copied to the clipboard.';
    copyText(state.improvedText).then(function () { toast(note); }, function () {
      toast('Could not copy automatically. Select the improved prompt and press Ctrl+C (Cmd+C on Mac).', true);
    });
  }

  function useImproved() {
    if (!state.improvedText) return;
    el.user.value = state.improvedText;   // only the User Prompt is replaced
    updateCount();
    markStale();
    el.user.focus();
    toast('The improved prompt is now your User Prompt. The System Prompt was not changed.');
  }

  /* ---------- events ---------- */

  el.form.addEventListener('submit', function (e) { e.preventDefault(); run('analyze'); });
  el.improve.addEventListener('click', function () { run('improve'); });
  el.reset.addEventListener('click', reset);
  el.copy.addEventListener('click', copyImproved);
  el.use.addEventListener('click', useImproved);
  el.tabAnalysis.addEventListener('click', function () { selectTab('analysis'); });
  el.tabImproved.addEventListener('click', function () { if (!el.tabImproved.disabled) selectTab('improved'); });
  el.helpToggle.addEventListener('click', function () {
    const open = el.help.hidden;
    el.help.hidden = !open;
    el.helpToggle.setAttribute('aria-expanded', String(open));
  });
  [el.user, el.system].forEach(function (ta) {
    ta.addEventListener('input', function () {
      if (ta === el.user) updateCount();
      if (ta.getAttribute('aria-invalid') && ta.value.trim()) clearErrors();
      markStale();
    });
    ta.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run('analyze'); }
    });
  });
  // Arrow keys move between tabs (WAI-ARIA tabs pattern).
  [el.tabAnalysis, el.tabImproved].forEach(function (tab) {
    tab.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const next = tab === el.tabAnalysis ? el.tabImproved : el.tabAnalysis;
      if (next.disabled) return;
      next.focus();
      selectTab(next === el.tabImproved ? 'improved' : 'analysis');
    });
  });

  updateCount();
  el.user.focus();
})();
