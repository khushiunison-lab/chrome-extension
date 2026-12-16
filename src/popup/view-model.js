/*
 * Popup view model: turns engine results into display data. No DOM access,
 * so it is unit-tested in tests/unit/view-model.test.js.
 *
 * Every string produced here is English interface text, except fields named
 * `quote`, `original`, `improved` and `segments`, which carry the user's own
 * prompt text (in whatever language they wrote it).
 *
 * Analyze → scorer.evaluate()   (analyzer + scoring engine, Phases 3–4)
 *           + promptValidity.check()  (separate validity check; never changes the score)
 *           + aiStyleDetector.detect(), combined with validity into one of three
 *             classifications of the original prompt
 * Improve → improver.improve()  (Phase 5), skipped for an invalid prompt so no
 *           improved prompt is invented for input that has no task.
 */
PromptCraft.define('popupViewModel', function (require) {
  'use strict';
  const scorer = require('scorer');
  const improver = require('improver');
  const validity = require('promptValidity');
  const aiStyle = require('aiStyleDetector');
  const t = require('textUtils');

  const MAX_CHARS = 20000;

  const TEXT = {
    emptyAnalyze: 'Enter a User Prompt to analyze.',
    fillPlaceholder: 'Replace this placeholder with your own details:',
    unsupportedLanguage: 'PromptCraft supports English, Hindi and Gujarati (also typed in Latin letters). This prompt uses another language, so the score and suggestions are not reliable.',
    emptyImprove: 'Enter a User Prompt to improve.',
    systemOnly: 'The System Prompt is only used as background. Enter a User Prompt as well.',
    tooLong: 'The User Prompt is too long. Keep it under 20,000 characters.',
    systemTooLong: 'The System Prompt is too long. Keep it under 20,000 characters.',
    engineError: 'Something went wrong while processing the prompt. Please try again.',
    disclaimer: 'This score rates only how clearly and completely your prompt is written.',
    scoreLabel: 'Prompt Accuracy Score',
    noImproved: 'No improved prompt was made: the input has no identifiable task to improve.'
  };

  const BAND_TONE = { excellent: 'great', 'very-good': 'good', good: 'good', 'needs-improvement': 'warn', weak: 'bad' };
  const STATUS_TONE = { strong: 'great', good: 'good', 'needs-improvement': 'warn', weak: 'bad', 'not-applicable': 'muted' };
  const PRIORITY_LABEL = { essential: 'Essential', recommended: 'Recommended', optional: 'Optional' };

  /* The validity card shows Valid or Invalid. A vague ("weak") prompt is still valid: its reason and
     suggestions say what to improve. Text the checker cannot read gets no result, only the reason. */
  const VALIDITY_LABEL = { valid: 'Valid', weak: 'Valid', invalid: 'Invalid', unchecked: '' };

  /* The final classification: exactly three results. */
  const CLASSIFICATION = {
    aiSystem: { label: 'VALID AI-GENERATED SYSTEM PROMPT', tone: 'great', note: 'AI-generated is an estimate from writing style. Text alone cannot prove who wrote it.' },
    user: { label: 'VALID USER PROMPT', tone: 'good', note: '' },
    invalid: { label: 'INVALID', tone: 'bad', note: '' }
  };

  const IMPROVE_STATUS = {
    improved: { tone: 'great', title: 'Prompt improved', text: 'Review the improved prompt below, then copy it or use it as your User Prompt.' },
    'needs-input': { tone: 'warn', title: 'Improved: a few details are needed', text: 'Replace each [placeholder] with your own information before using the prompt.' },
    'already-good': { tone: 'good', title: 'Already a good prompt', text: 'No meaningful improvement is needed. Only spacing or capitalisation was tidied, if anything.' },
    'needs-clarification': { tone: 'warn', title: 'Needs clarification', text: 'The prompt cannot be improved without guessing what you want. See what is needed below.' },
    'unsupported-language': { tone: 'muted', title: 'Language not supported', text: 'Improvement supports English, Hindi, Gujarati, Hinglish and romanized Gujarati. The prompt was left unchanged.' },
    empty: { tone: 'muted', title: 'Nothing to improve', text: TEXT.emptyImprove },
    invalid: { tone: 'bad', title: 'Invalid prompt: nothing to improve', text: 'No improved prompt was made, because there is no identifiable task to build on. See what is needed below.' }
  };

  /** Returns null when the input is usable, otherwise {field, message}. */
  function validate(userPrompt, systemPrompt, action) {
    const user = String(userPrompt || '');
    const system = String(systemPrompt || '');
    if (!user.trim()) {
      if (system.trim()) return { field: 'user', message: TEXT.systemOnly };
      return { field: 'user', message: action === 'improve' ? TEXT.emptyImprove : TEXT.emptyAnalyze };
    }
    if (user.length > MAX_CHARS) return { field: 'user', message: TEXT.tooLong };
    if (system.length > MAX_CHARS) return { field: 'system', message: TEXT.systemTooLong };
    return null;
  }

  function wordCountLabel(text) {
    const n = t.wordCount(String(text || ''));
    return n === 1 ? '1 word' : n + ' words';
  }

  function categoryLabel(c) {
    const labels = [c.label].concat((c.secondary || []).map(function (id) { return require('categories').LABELS[id]; }));
    return labels.filter(Boolean).join(' + ');
  }

  function issueText(i) { return i.message; }

  function analysisView(evaluated) {
    const a = evaluated.analysis;
    const s = evaluated.score;
    const scored = {};
    s.dimensions.forEach(function (d) { scored[d.id] = d; });

    const dimensions = a.dimensions.map(function (d) {
      const sd = scored[d.id] || {};
      const issues = d.missingEssential.concat(d.problems, d.missingOptional);
      return {
        id: d.id,
        label: d.label,
        description: d.description,
        status: d.status,
        statusLabel: d.statusLabel,
        tone: STATUS_TONE[d.status],
        score: sd.applicable ? sd.score : null,
        counted: Boolean(sd.applicable),
        note: sd.applicable ? null : (sd.excludedReason || 'Not counted for this prompt.'),
        explanation: d.explanation,
        strengths: d.strengths.map(function (x) { return { text: x.text, quote: x.evidence || [] }; }),
        issues: issues.map(function (i) {
          return { text: issueText(i), priority: PRIORITY_LABEL[i.priority] || 'Optional', suggestion: i.suggestion };
        })
      };
    });

    const strengths = [];
    a.dimensions.forEach(function (d) {
      d.strengths.forEach(function (x) { strengths.push({ text: x.text, dimension: d.label, quote: x.evidence || [] }); });
    });

    const weaknesses = a.summary.missingEssential.concat(a.summary.problems, a.summary.missingOptional).map(function (i) {
      return { text: i.message, priority: PRIORITY_LABEL[i.priority] || 'Optional', priorityId: i.priority };
    });

    const suggestions = s.improvementPriorities.map(function (p) {
      return {
        text: p.action, why: p.why, dimension: p.dimension,
        priority: PRIORITY_LABEL[p.priority] || 'Optional', priorityId: p.priority,
        gain: p.estimatedGain > 0 ? '+' + Math.max(1, Math.round(p.estimatedGain)) + ' pts' : null
      };
    });

    return {
      score: s.score,
      band: { id: s.band.id, label: s.band.label, tone: BAND_TONE[s.band.id] || 'muted' },
      explanation: s.explanation,
      overall: a.overall.label,
      category: categoryLabel(a.category),
      language: a.language.label || 'Unknown',
      // Text in a script the rules cannot read (for example Chinese or Arabic).
      languageNote: a.language.primary === 'other' && a.language.counts && a.language.counts.other > 0 ? TEXT.unsupportedLanguage : '',
      dimensions: dimensions,
      countedDimensions: dimensions.filter(function (d) { return d.counted; }).length,
      strengths: strengths,
      weaknesses: weaknesses,
      suggestions: suggestions,
      disclaimer: TEXT.disclaimer
    };
  }

  /** Split a prompt into plain text and [placeholder] segments for highlighting. */
  function segments(text) {
    const out = [];
    const re = /\[[^\]\n]{2,}\]/g;
    let last = 0;
    let m;
    while ((m = re.exec(text))) {
      if (m.index > last) out.push({ text: text.slice(last, m.index), placeholder: false });
      out.push({ text: m[0], placeholder: true });
      last = m.index + m[0].length;
    }
    if (last < text.length) out.push({ text: text.slice(last), placeholder: false });
    return out;
  }

  function improveView(r) {
    const st = IMPROVE_STATUS[r.status] || IMPROVE_STATUS.improved;
    const changed = r.improvedPrompt !== r.original.userPrompt.trim();
    const missing = (r.missingInfo || []).map(function (m) {
      return { text: m.text, priority: PRIORITY_LABEL[m.priority] || 'Recommended', placeholder: m.placeholder };
    });
    // Strategies that rewrite a short prompt write their gaps straight into the
    // text as [placeholders]; list each one the engine did not already explain.
    const covered = missing.map(function (m) { return m.placeholder; });
    (r.placeholders || []).forEach(function (p) {
      if (covered.indexOf(p) < 0) {
        missing.push({ text: TEXT.fillPlaceholder, priority: 'Essential', placeholder: p });
        covered.push(p);
      }
    });
    return {
      status: r.status,
      tone: st.tone,
      title: st.title,
      message: st.text,
      original: r.original.userPrompt,
      improved: r.improvedPrompt,
      segments: segments(r.improvedPrompt),
      changed: changed,
      category: r.category.label,
      language: r.language.label || 'Unknown',
      changes: r.changes.slice(),
      missing: missing,
      placeholderCount: (r.placeholders || []).length,
      scoreBefore: r.scoreBefore,
      scoreAfter: r.scoreAfter,
      // A prompt that needs clarification has no improved version to copy or use.
      canCopy: Boolean(r.improvedPrompt) && r.status !== 'needs-clarification',
      canUse: Boolean(r.improvedPrompt) && changed && r.status !== 'needs-clarification',
      copyNote: (r.placeholders || []).length ? 'Copied. Remember to fill in the [placeholders].' : 'Improved prompt copied to the clipboard.'
    };
  }

  /**
   * Combines the validity check and the AI-style check of the original prompt. Null only when the
   * validity checker could not read the text, so there is nothing to classify.
   */
  function classify(status, userPrompt) {
    if (status === 'unchecked') return null;
    if (status === 'invalid') return CLASSIFICATION.invalid;
    // System prompt detection is not required: any valid prompt with a strong AI style gets the AI label.
    return aiStyle.detect(userPrompt).isAiStyle ? CLASSIFICATION.aiSystem : CLASSIFICATION.user;
  }

  /** Display data for the validity check (a separate result from the score). */
  function validityView(v) {
    return {
      status: v.status,
      label: VALIDITY_LABEL[v.status],
      tone: v.tone,
      reason: v.reason,
      issues: v.issues.map(function (i) { return { text: i.text, quote: i.quote.slice() }; }),
      suggestions: v.suggestions.slice(),
      canImprove: v.canImprove
    };
  }

  /** Improve result for an invalid prompt: explains why, and offers no invented prompt. */
  function invalidImproveView(userPrompt, v, analysis) {
    const st = IMPROVE_STATUS.invalid;
    return {
      status: 'invalid', tone: st.tone, title: st.title, message: v.reason + ' ' + st.text,
      original: userPrompt, improved: '', segments: [], changed: false,
      category: analysis.category, language: analysis.language,
      changes: [],
      missing: v.issues.map(function (i) { return { text: i.text, priority: 'Essential', placeholder: null }; })
        .concat(v.suggestions.map(function (text) { return { text: text, priority: 'Essential', placeholder: null }; })),
      placeholderCount: 0, scoreBefore: analysis.score, scoreAfter: null,
      canCopy: false, canUse: false, copyNote: '', emptyNote: TEXT.noImproved
    };
  }

  /* The two actions. Both read the inputs and never modify them. */
  function analyze(userPrompt, systemPrompt) {
    const input = { userPrompt: userPrompt, systemPrompt: systemPrompt || '' };
    const evaluated = scorer.evaluate(input);
    const view = analysisView(evaluated);
    view.validity = validityView(validity.check(input, { analysis: evaluated.analysis }));
    view.classification = classify(view.validity.status, userPrompt);
    return view;
  }

  function validOnceCorrected(userPrompt, systemPrompt) {
    const c = improver.corrected(userPrompt);
    return c.changed && ['valid', 'weak'].indexOf(validity.check({ userPrompt: c.text, systemPrompt: systemPrompt }).status) !== -1;
  }

  function improve(userPrompt, systemPrompt) {
    const input = { userPrompt: userPrompt, systemPrompt: systemPrompt || '' };
    const evaluated = scorer.evaluate(input);
    const analysis = analysisView(evaluated);
    analysis.validity = validityView(validity.check(input, { analysis: evaluated.analysis }));
    analysis.classification = classify(analysis.validity.status, userPrompt);
    // Invalid as typed, but a usable prompt once its spelling is corrected ("wirte emial"): the corrected
    // text is improved. The validity and classification shown stay those of the original prompt.
    if (analysis.validity.status === 'invalid' && !validOnceCorrected(userPrompt, input.systemPrompt)) {
      return { improvement: invalidImproveView(userPrompt, analysis.validity, analysis), analysis: analysis };
    }
    return { improvement: improveView(improver.improve(input)), analysis: analysis };
  }

  return {
    TEXT: TEXT, MAX_CHARS: MAX_CHARS, IMPROVE_STATUS: IMPROVE_STATUS,
    validate: validate, wordCountLabel: wordCountLabel, analysisView: analysisView, improveView: improveView,
    validityView: validityView,
    segments: segments, analyze: analyze, improve: improve
  };
});
