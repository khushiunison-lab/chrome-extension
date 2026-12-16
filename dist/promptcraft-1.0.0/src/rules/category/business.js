PromptCraft.define('rules.category.business', function (require) {
  'use strict';
  const H = require('ruleHelpers');

  const CONTEXT_PATTERNS = [
    /\b(for|of)\s+(a|an|my|our|the)\s+\S+/, /\b(startup|company|shop|store|restaurant|bakery|cafe|agency|brand|app|saas|clinic|salon|firm|business|product|service)\b/,
    /(मेरी|मेरे|हमारी|हमारे)\s+\S+/, /(મારી|મારા|અમારી|અમારા)\s+\S+/, /(दुकान|કંપની|दुकान|દુકાન|કંપની|कंपनी)/
  ];
  const STRATEGY_TASK = ['strategy', 'plan', 'campaign', 'proposal', 'ideas', 'growth', 'marketing', 'pitch', 'रणनीति', 'વ્યૂહરચના'];
  const GOAL_CUES = [
    'increase', 'grow*', 'boost', 'reduce', 'improve', 'launch', 'attract', 'acquire', 'retain', 'target*', 'revenue',
    'profit*', 'objective', 'goal*', 'kpi', 'raise', 'funding', 'expand', 'scale', 'convert', 'enter', 'awareness',
    'बढ़ा*', 'बढाने', 'लक्ष्य', 'વધાર*', 'લક્ષ્ય'
  ];

  return [
    {
      id: 'BIZ-CONTEXT',
      scope: 'category',
      categories: ['business'],
      dimension: 'context',
      severity: 'medium',
      description: 'A business task does not describe the business, product or market it is for.',
      detect: function (ctx) { return !ctx.satisfied('hasContextCue') && !H.anyPattern(ctx.prepared, CONTEXT_PATTERNS); },
      message: 'The business, product or market is not described.',
      suggestion: 'Describe the business: what it sells, to whom, where, and its size or stage.',
      missing: 'business context'
    },
    {
      id: 'BIZ-GOAL',
      scope: 'category',
      categories: ['business'],
      dimension: 'objective',
      severity: 'low',
      description: 'A strategy, plan or campaign request does not state the goal it should achieve.',
      appliesTo: function (ctx) { return ctx.has(STRATEGY_TASK); },
      detect: function (ctx) { return !ctx.has(GOAL_CUES); },
      message: 'The business goal is not stated.',
      suggestion: 'State the goal, for example "increase online orders" or "launch in a new city within 6 months".',
      missing: 'business goal'
    }
  ];
});
