/*
 * Scoring configuration (documented in SCORING.md). Every number here can be
 * changed; validate() checks that a configuration is usable.
 */
PromptCraft.define('scoringConfig', function () {
  'use strict';

  const DEFAULT = {
    // Base weights for the 12 dimensions (sum = 100). Only applicable dimensions
    // are used, and their weights are re-normalised to 100% for every prompt.
    weights: {
      clarity: 10,
      content: 12,
      specificity: 14,
      context: 10,
      objective: 10,
      instructions: 7,
      completeness: 12,
      outputFormat: 6,
      constraints: 6,
      structure: 4,
      ambiguity: 6,
      languageConsistency: 3
    },

    // Dimension score for each analysis status.
    statusScores: {
      strong: 100,            // relevant, no issues, positive evidence found
      good: 75                // relevant, no issues, but nothing in the prompt shows it explicitly
    },

    // Dimensions with issues start at 100 and lose these points per issue
    // (each finding counts once, in the one dimension that owns it).
    deductions: { high: 85, medium: 55, low: 35 },
    // Extra deduction for each additional piece of evidence of the same problem
    // (e.g. three vague words instead of one), capped.
    extraEvidenceDeduction: 10,
    extraEvidenceMax: 20,
    // Positive evidence can recover a little inside the status band.
    evidenceBonus: 5,
    evidenceBonusMax: 10,
    // Score ceilings per status, so a dimension with an issue always scores
    // below a clean one and a weak dimension stays clearly weak.
    statusCeilings: { 'needs-improvement': 70, weak: 30 },

    // A dimension with issues weighs more in the average (multiplier by the most
    // severe issue). This changes how much a finding counts, not how often.
    severityWeightMultiplier: { none: 1, low: 1.5, medium: 2.5, high: 3.5 },

    // Overall ceilings when essential information is missing. They limit the
    // final score; they do not subtract additional points.
    essentialCeilings: [
      { minGaps: 2, maxScore: 49 },
      { minGaps: 1, maxScore: 59 }
    ],

    // Score interpretation. Must cover 0-100 without gaps or overlaps.
    ranges: [
      { id: 'excellent', label: 'Excellent', min: 90, max: 100 },
      { id: 'very-good', label: 'Very Good', min: 80, max: 89 },
      { id: 'good', label: 'Good', min: 70, max: 79 },
      { id: 'needs-improvement', label: 'Needs Improvement', min: 50, max: 69 },
      { id: 'weak', label: 'Weak', min: 0, max: 49 }
    ]
  };

  const DIMENSIONS = Object.keys(DEFAULT.weights);

  /** Returns a list of problems; empty when the configuration is valid. */
  function validate(cfg) {
    const problems = [];
    DIMENSIONS.forEach(function (d) {
      const w = cfg.weights && cfg.weights[d];
      if (typeof w !== 'number' || !(w > 0)) problems.push('weight for ' + d + ' must be a positive number');
    });
    ['strong', 'good'].forEach(function (s) {
      const v = cfg.statusScores && cfg.statusScores[s];
      if (typeof v !== 'number' || v < 0 || v > 100) problems.push('statusScores.' + s + ' must be 0-100');
    });
    ['high', 'medium', 'low'].forEach(function (s) {
      if (!(cfg.deductions && cfg.deductions[s] >= 0)) problems.push('deductions.' + s + ' must be >= 0');
    });
    const ranges = (cfg.ranges || []).slice().sort(function (a, b) { return a.min - b.min; });
    if (!ranges.length || ranges[0].min !== 0 || ranges[ranges.length - 1].max !== 100) {
      problems.push('ranges must start at 0 and end at 100');
    }
    for (let i = 1; i < ranges.length; i++) {
      if (ranges[i].min !== ranges[i - 1].max + 1) problems.push('ranges must be contiguous: ' + ranges[i - 1].label + ' / ' + ranges[i].label);
    }
    return problems;
  }

  /** Merge a partial configuration over the defaults (one level deep). */
  function merge(partial) {
    const out = JSON.parse(JSON.stringify(DEFAULT));
    Object.keys(partial || {}).forEach(function (k) {
      const v = partial[k];
      out[k] = v && typeof v === 'object' && !Array.isArray(v) ? Object.assign({}, out[k], v) : v;
    });
    return out;
  }

  return { DEFAULT: DEFAULT, DIMENSIONS: DIMENSIONS, validate: validate, merge: merge };
});
