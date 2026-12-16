/*
 * Deterministic category detection.
 *
 * 1. Score every category: sum of weights of distinct matching terms + patterns.
 * 2. Primary = highest score (ties broken by PRIORITY, most specific first).
 *    Below MIN_PRIMARY: a question becomes general_question, anything else other.
 * 3. Secondary = other categories scoring >= max(MIN_SECONDARY, 50% of primary),
 *    excluding categories the primary subsumes (e.g. email subsumes writing).
 *    A prompt with secondary categories is reported as mixed.
 */
PromptCraft.define('categoryDetector', function (require) {
  'use strict';
  const t = require('textUtils');
  const features = require('features');
  const categories = require('categories');
  const LEX = require('categoryLexicon');

  const MIN_PRIMARY = 3;
  const MIN_SECONDARY = 4;
  const SECONDARY_RATIO = 0.5;
  const MAX_SECONDARY = 2;

  function scoreCategory(id, prepared) {
    const spec = LEX.SIGNALS[id];
    let score = 0;
    const evidence = [];
    Object.keys(spec.terms).forEach(function (w) {
      const weight = Number(w);
      spec.terms[w].forEach(function (term) {
        if (t.hasTerm(prepared, term)) {
          score += weight;
          evidence.push(term);
        }
      });
    });
    Object.keys(spec.alwaysTerms || {}).forEach(function (w) {
      spec.alwaysTerms[w].forEach(function (term) {
        if (t.hasTerm(prepared, term)) {
          score += Number(w);
          evidence.push(term);
        }
      });
    });
    spec.patterns.forEach(function (p) {
      if (t.testPattern(p.re, prepared)) {
        score += p.weight;
        evidence.push(String(p.re));
      }
    });
    return { score: Math.max(0, score), evidence: evidence };
  }

  /** Score from alwaysTerms only (used for general_question when not phrased as a question). */
  function alwaysScore(id, prepared) {
    const spec = LEX.SIGNALS[id];
    let score = 0;
    Object.keys(spec.alwaysTerms || {}).forEach(function (w) {
      spec.alwaysTerms[w].forEach(function (term) {
        if (t.hasTerm(prepared, term)) score += Number(w);
      });
    });
    return score;
  }

  function rank(a, b, scores) {
    if (scores[b] !== scores[a]) return scores[b] - scores[a];
    return LEX.PRIORITY.indexOf(a) - LEX.PRIORITY.indexOf(b);
  }

  function subsumes(parent, child) {
    return (LEX.SUBSUMES[parent] || []).indexOf(child) !== -1;
  }

  function detect(text) {
    const f = features.extract(text);
    const result = {
      primary: 'other', secondary: [], isMixed: false, confidence: 0, confidenceLevel: 'low',
      scores: {}, evidence: {}, label: categories.LABELS.other
    };
    if (f.isEmpty) return result;

    const scores = {};
    Object.keys(LEX.SIGNALS).forEach(function (id) {
      const r = scoreCategory(id, f.prepared);
      // The question form alone is only a category when nothing else explains the prompt.
      if (id === 'general_question' && !f.isQuestion) r.score = alwaysScore(id, f.prepared);
      if (r.score > 0) {
        scores[id] = r.score;
        result.evidence[id] = r.evidence;
      }
    });
    result.scores = scores;

    const ranked = Object.keys(scores).sort(function (a, b) { return rank(a, b, scores); });
    let primary = ranked[0];
    if (!primary || scores[primary] < MIN_PRIMARY) {
      primary = f.isQuestion ? 'general_question' : 'other';
      result.primary = primary;
      result.label = categories.LABELS[primary];
      result.confidence = primary === 'general_question' ? 0.4 : 0;
      result.confidenceLevel = 'low';
      return result;
    }

    const threshold = function (p) { return Math.max(MIN_SECONDARY, scores[p] * SECONDARY_RATIO); };
    // A strong candidate that subsumes the leader becomes primary (essay vs email).
    for (let i = 1; i < ranked.length; i++) {
      if (scores[ranked[i]] >= threshold(primary) && subsumes(ranked[i], primary)) {
        primary = ranked[i];
        break;
      }
    }

    const secondary = ranked.filter(function (id) {
      return id !== primary &&
        id !== 'general_question' &&
        scores[id] >= threshold(primary) &&
        !subsumes(primary, id);
    }).slice(0, MAX_SECONDARY);

    const runnerUp = ranked.filter(function (id) { return id !== primary; })[0];
    const margin = scores[primary] / (scores[primary] + (runnerUp ? scores[runnerUp] : 0));
    const strength = Math.min(1, scores[primary] / 8);
    const confidence = Math.round(strength * (0.5 + margin / 2) * 100) / 100;

    result.primary = primary;
    result.label = categories.LABELS[primary];
    result.secondary = secondary;
    result.isMixed = secondary.length > 0;
    result.confidence = confidence;
    result.confidenceLevel = confidence >= 0.6 ? 'high' : confidence >= 0.35 ? 'medium' : 'low';
    return result;
  }

  return {
    detect: detect,
    MIN_PRIMARY: MIN_PRIMARY,
    MIN_SECONDARY: MIN_SECONDARY
  };
});
