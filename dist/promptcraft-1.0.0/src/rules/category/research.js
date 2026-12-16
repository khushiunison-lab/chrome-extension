PromptCraft.define('rules.category.research', function () {
  'use strict';

  const SCOPE_CUES = [
    'focus*', 'specifically', 'in the context of', 'between', 'since', 'limited to', 'aspects', 'including',
    'include', 'compare', 'vs', 'versus', 'impact of', 'effect of', 'effects of', 'role of', 'causes of',
    'recent', 'latest', 'current', 'last', 'past', 'in india', 'in the us', 'in the usa', 'in the uk',
    'in europe', 'in asia', 'in africa', 'in gujarat', 'among', 'for', 'on',
    'पर', 'प्रभाव', 'ભારતમાં', 'અસર', 'पिछले', 'છેલ્લા'
  ];
  const SOURCE_CUES = [
    'source*', 'cite', 'citation*', 'reference*', 'peer-reviewed', 'peer reviewed', 'studies', 'study', 'evidence',
    'journal*', 'bibliography', 'link*', 'data from', 'स्रोत', 'संदर्भ', 'સ્રોત', 'સંદર્ભ'
  ];

  return [
    {
      id: 'RES-SCOPE',
      scope: 'category',
      categories: ['research'],
      dimension: 'specificity',
      severity: 'medium',
      description: 'A research request on a broad topic gives no scope (aspect, period, region or population).',
      detect: function (ctx) {
        const f = ctx.features;
        return f.wordCount <= 15 && !f.hasList && !f.hasTimeframe && !ctx.has(SCOPE_CUES);
      },
      message: 'The research topic is broad and has no defined scope.',
      suggestion: 'Narrow it down: which aspect, time period, region or group should the research focus on?',
      missing: 'research scope'
    },
    {
      id: 'RES-SOURCES',
      scope: 'category',
      categories: ['research'],
      dimension: 'instructions',
      severity: 'low',
      description: 'A research request does not ask for sources or evidence.',
      detect: function (ctx) { return !ctx.has(SOURCE_CUES); },
      message: 'The prompt does not ask for sources.',
      suggestion: 'Ask for sources or citations and say how recent they should be, so the claims can be checked.',
      missing: 'source requirements'
    }
  ];
});
