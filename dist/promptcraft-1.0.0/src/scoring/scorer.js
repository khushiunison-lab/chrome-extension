/*
 * Accuracy scoring: turns the Phase 3 analysis into a 0-100 Prompt Quality Score
 * with a full explanation. It reads the analysis only and never re-analyses.
 *
 * The score measures how well the prompt is specified according to these rules.
 * It does not guarantee the accuracy of any AI model's answer.
 */
PromptCraft.define('scorer', function (require) {
  'use strict';
  const CFG = require('scoringConfig');
  const analyzer = require('analyzer');
  const DIMENSION_DEFS = {};
  require('dimensions').LIST.forEach(function (d) { DIMENSION_DEFS[d.id] = d; });

  const SEVERITY_ORDER = { high: 3, medium: 2, low: 1 };

  function itemsOf(d) {
    return d.missingEssential.concat(d.missingOptional, d.problems);
  }

  function worstSeverity(items) {
    let worst = 'none';
    items.forEach(function (i) {
      if (worst === 'none' || SEVERITY_ORDER[i.severity] > SEVERITY_ORDER[worst]) worst = i.severity;
    });
    return worst;
  }

  function bandFor(score, cfg) {
    const c = cfg || CFG.DEFAULT;
    for (let i = 0; i < c.ranges.length; i++) {
      if (score >= c.ranges[i].min && score <= c.ranges[i].max) return c.ranges[i];
    }
    return c.ranges[c.ranges.length - 1];
  }

  /** Score one dimension. Returns null when it is excluded from the score. */
  function scoreDimension(d, cfg) {
    const items = itemsOf(d);
    if (d.status === 'not-applicable') return { excluded: 'not-needed' };
    // A dimension that this task does not require (no rule checked it) can show
    // strengths, but must not add points just because keywords appear.
    if (!DIMENSION_DEFS[d.id].alwaysRelevant && items.length === 0 && (d.rulesChecked || []).length === 0) {
      return { excluded: 'not-required' };
    }
    // Completeness only *references* essential gaps owned by other dimensions;
    // scoring it again would penalise the same issue twice.
    if (d.id === 'completeness' && items.length === 0 && (d.essentialGapsElsewhere || []).length > 0) {
      return { excluded: 'scored-elsewhere' };
    }
    const evidence = d.strengths.map(function (s) { return s.text; });
    if (items.length === 0) {
      const base = evidence.length ? cfg.statusScores.strong : cfg.statusScores.good;
      return {
        score: base,
        deductions: [],
        bonus: 0,
        severity: 'none',
        basis: evidence.length ? 'No issues, and the prompt shows this explicitly.' : 'No issues, but nothing in the prompt shows this explicitly.'
      };
    }
    const deductions = items.map(function (i) {
      let points = cfg.deductions[i.severity];
      const extra = Array.isArray(i.evidence) && i.evidence.length > 1 && !i.missing
        ? Math.min(cfg.extraEvidenceMax, (i.evidence.length - 1) * cfg.extraEvidenceDeduction) : 0;
      points += extra;
      return {
        ruleId: i.ruleId,
        severity: i.severity,
        priority: i.priority,
        points: points,
        reason: i.message,
        suggestion: i.suggestion,
        missing: i.missing
      };
    });
    const lost = deductions.reduce(function (s, x) { return s + x.points; }, 0);
    const bonus = Math.min(cfg.evidenceBonusMax, evidence.length * cfg.evidenceBonus);
    const severity = worstSeverity(items);
    const ceiling = severity === 'high' ? cfg.statusCeilings.weak : cfg.statusCeilings['needs-improvement'];
    const score = Math.max(0, Math.min(ceiling, 100 - lost + bonus));
    return {
      score: score,
      deductions: deductions,
      bonus: score === ceiling ? 0 : bonus,
      severity: severity,
      basis: 'Starts at 100, loses points for each issue' + (bonus ? ', recovers ' + bonus + ' for positive evidence' : '') +
        ', capped at ' + ceiling + ' because of a ' + (severity === 'high' ? 'serious' : 'minor') + ' issue.'
    };
  }

  function round1(n) { return Math.round(n * 10) / 10; }

  /**
   * @param analysis  result of analyzer.analyze()
   * @param [config]  partial config merged over the defaults
   */
  function score(analysis, config) {
    const cfg = config ? CFG.merge(config) : CFG.DEFAULT;
    const problems = CFG.validate(cfg);
    if (problems.length) throw new Error('Invalid scoring config: ' + problems.join('; '));

    if (analysis.overall.status === 'empty') {
      return emptyResult(analysis, cfg);
    }

    const dims = analysis.dimensions.map(function (d) {
      const r = scoreDimension(d, cfg);
      return {
        id: d.id,
        label: d.label,
        status: d.status,
        statusLabel: d.statusLabel,
        applicable: !r.excluded,
        excludedReason: r.excluded === 'not-needed' ? 'Not needed for this prompt, so it does not affect the score.'
          : r.excluded === 'not-required' ? 'Not required for this task. What you wrote is noted, but it does not add points.'
          : r.excluded === 'scored-elsewhere' ? 'The missing essentials are scored in their own dimensions (' +
            d.essentialGapsElsewhere.map(function (g) { return g.label; }).join(', ') + '), so they are not deducted twice.' : null,
        baseWeight: cfg.weights[d.id],
        weightMultiplier: r.excluded ? 0 : cfg.severityWeightMultiplier[r.severity],
        score: r.excluded ? null : r.score,
        deductions: r.deductions || [],
        bonus: r.bonus || 0,
        basis: r.basis || null,
        evidence: d.strengths.map(function (s) { return { text: s.text, evidence: s.evidence, source: s.source }; })
      };
    });

    const applicable = dims.filter(function (d) { return d.applicable; });
    const totalWeight = applicable.reduce(function (s, d) { return s + d.baseWeight * d.weightMultiplier; }, 0);
    let weighted = 0;
    applicable.forEach(function (d) {
      d.normalizedWeight = round1(100 * d.baseWeight * d.weightMultiplier / totalWeight);
      const share = d.baseWeight * d.weightMultiplier / totalWeight;
      d.contribution = round1(share * d.score);
      d.pointsLost = round1(share * (100 - d.score));
      weighted += share * d.score;
      // overall points lost per deduction, proportional to its raw points
      const raw = d.deductions.reduce(function (s, x) { return s + x.points; }, 0);
      const lostToIssues = share * Math.max(0, 100 - d.score);
      d.deductions.forEach(function (x) { x.overallImpact = raw ? round1(lostToIssues * x.points / raw) : 0; });
    });
    dims.filter(function (d) { return !d.applicable; }).forEach(function (d) {
      d.normalizedWeight = 0; d.contribution = 0; d.pointsLost = 0;
    });

    const weightedScore = Math.round(weighted);
    const essentialGaps = analysis.summary.missingEssential.length;
    let ceiling = null;
    cfg.essentialCeilings.forEach(function (c) {
      if (ceiling === null && essentialGaps >= c.minGaps) ceiling = c;
    });
    const finalScore = ceiling ? Math.min(weightedScore, ceiling.maxScore) : weightedScore;
    const band = bandFor(finalScore, cfg);

    return build(analysis, cfg, dims, weightedScore, finalScore, band, ceiling, essentialGaps);
  }

  function build(analysis, cfg, dims, weightedScore, finalScore, band, ceiling, essentialGaps) {
    const allDeductions = [];
    dims.forEach(function (d) {
      d.deductions.forEach(function (x) {
        allDeductions.push(Object.assign({ dimension: d.id, dimensionLabel: d.label }, x));
      });
    });
    allDeductions.sort(function (a, b) {
      return (SEVERITY_ORDER[b.severity] - SEVERITY_ORDER[a.severity]) || (b.overallImpact - a.overallImpact);
    });

    const positiveEvidence = [];
    dims.forEach(function (d) {
      if (!d.applicable) return;
      d.evidence.forEach(function (e) { positiveEvidence.push({ dimension: d.id, dimensionLabel: d.label, text: e.text, source: e.source }); });
    });

    const mainWeaknesses = dims.filter(function (d) { return d.applicable && d.pointsLost > 0 && d.deductions.length; })
      .sort(function (a, b) { return b.pointsLost - a.pointsLost; })
      .slice(0, 3)
      .map(function (d) {
        return { dimension: d.id, label: d.label, score: d.score, pointsLost: d.pointsLost, reason: d.deductions[0].reason };
      });

    const improvementPriorities = allDeductions.map(function (x, i) {
      return {
        rank: i + 1,
        priority: x.priority,
        dimension: x.dimensionLabel,
        action: x.suggestion,
        why: x.reason,
        estimatedGain: x.overallImpact
      };
    });

    const unaffected = dims.filter(function (d) { return !d.applicable && d.excludedReason; }).map(function (d) { return d.label; });

    return {
      score: finalScore,
      band: { id: band.id, label: band.label, min: band.min, max: band.max },
      weightedScore: weightedScore,
      ceiling: ceiling ? {
        applied: finalScore < weightedScore,
        maxScore: ceiling.maxScore,
        reason: essentialGaps + ' essential detail' + (essentialGaps > 1 ? 's are' : ' is') + ' missing, so the score is limited to ' + ceiling.maxScore + '.'
      } : null,
      explanation: explain(finalScore, band, dims, mainWeaknesses, positiveEvidence, ceiling, weightedScore, unaffected),
      dimensions: dims,
      deductions: allDeductions,
      positiveEvidence: positiveEvidence,
      mainWeaknesses: mainWeaknesses,
      improvementPriorities: improvementPriorities,
      notCounted: unaffected,
      disclaimer: 'This score rates how clearly and completely the prompt is written. It does not guarantee the accuracy of any AI answer.'
    };
  }

  function explain(score, band, dims, weaknesses, evidence, ceiling, weightedScore, unaffected) {
    const parts = [];
    parts.push('Score ' + score + '/100 (' + band.label + ').');
    const strong = dims.filter(function (d) { return d.applicable && d.status === 'strong'; }).map(function (d) { return d.label; });
    if (strong.length) parts.push('Strong on ' + listText(strong) + '.');
    if (weaknesses.length) {
      parts.push('Most points were lost on ' + weaknesses.map(function (w) {
        return w.label + ' (−' + Math.round(w.pointsLost) + ': ' + lowerFirst(stripDot(w.reason)) + ')';
      }).join('; ') + '.');
    } else {
      parts.push('No issues were found.');
    }
    if (ceiling && score < weightedScore) {
      parts.push('Essential information is missing, so the score is limited to ' + ceiling.maxScore + ' (it would otherwise be ' + weightedScore + ').');
    }
    if (unaffected.length) parts.push('Not counted for this prompt: ' + listText(unaffected) + '.');
    return parts.join(' ');
  }

  function listText(list) {
    return list.length <= 1 ? list.join('') : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1];
  }
  function stripDot(s) { return s.replace(/[.]\s*$/, ''); }
  function lowerFirst(s) { return s.charAt(0).toLowerCase() + s.slice(1); }

  function emptyResult(analysis, cfg) {
    const band = bandFor(0, cfg);
    return {
      score: 0,
      band: { id: band.id, label: band.label, min: band.min, max: band.max },
      weightedScore: 0,
      ceiling: null,
      explanation: 'Score 0/100: the prompt is empty.',
      dimensions: analysis.dimensions.map(function (d) {
        return {
          id: d.id, label: d.label, status: d.status, statusLabel: d.statusLabel, applicable: false,
          excludedReason: 'The prompt is empty.', baseWeight: cfg.weights[d.id], weightMultiplier: 0, normalizedWeight: 0,
          score: null, contribution: 0, pointsLost: 0, deductions: [], bonus: 0, basis: null, evidence: []
        };
      }),
      deductions: [],
      positiveEvidence: [],
      mainWeaknesses: [],
      improvementPriorities: [{ rank: 1, priority: 'essential', dimension: 'Completeness', action: 'Type the task you want the AI to do.', why: 'The prompt is empty.', estimatedGain: 100 }],
      notCounted: [],
      disclaimer: 'This score rates how clearly and completely the prompt is written. It does not guarantee the accuracy of any AI answer.'
    };
  }

  /** Analyse and score in one call (the analysis is computed once and returned too). */
  function evaluate(input, options) {
    const analysis = analyzer.analyze(input, options && options.category ? { category: options.category } : undefined);
    return { analysis: analysis, score: score(analysis, options && options.config) };
  }

  return { score: score, evaluate: evaluate, bandFor: bandFor };
});
