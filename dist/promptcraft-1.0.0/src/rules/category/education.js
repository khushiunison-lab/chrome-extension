PromptCraft.define('rules.category.education', function () {
  'use strict';
  const t = PromptCraft.require('textUtils');

  const SCOPE_CUES = [
    'include', 'including', 'cover', 'covering', 'focus*', 'aspects', 'such as', 'types', 'steps', 'history',
    'advantages', 'disadvantages', 'applications', 'difference', 'compare', 'vs', 'versus', 'in terms of',
    'with respect to', 'how it works', 'why', 'pros and cons', 'uses', 'components', 'parts',
    'शामिल', 'उदाहरण', 'प्रकार', 'फायदे', 'नुकसान', 'અંતર્ગત', 'ઉદાહરણ', 'પ્રકાર', 'ફાયદા', 'ગેરફાયદા'
  ];

  return [
    {
      id: 'EDU-AUDIENCE',
      scope: 'category',
      categories: ['education'],
      dimension: 'context',
      severity: 'medium',
      description: 'An explanation request does not say who it is for or at what level.',
      detect: function (ctx) { return !ctx.satisfied('hasAudience') && !ctx.satisfied('hasLevel'); },
      message: 'The learner’s level or audience is not stated.',
      suggestion: 'Say who the explanation is for (for example "a beginner", "a class 10 student") or the level of detail.',
      missing: 'audience / level'
    },
    {
      id: 'EDU-SCOPE',
      scope: 'category',
      categories: ['education'],
      dimension: 'specificity',
      severity: 'low',
      description: 'A short explanation request (not a question) does not say which aspects of the topic to cover.',
      appliesTo: function (ctx) { return !ctx.features.isQuestion; },
      detect: function (ctx) {
        const f = ctx.features;
        // Judge the request sentence itself: filler added after it does not define a scope.
        const request = t.sentences(ctx.text)[0] || '';
        return t.wordCount(request) <= 8 && !f.hasList && !f.hasOutputFormat && !f.mentionsExamples && !ctx.has(SCOPE_CUES);
      },
      message: 'It is not clear which parts of the topic to cover.',
      suggestion: 'List what to include, for example the definition, how it works, types, real-life examples and limitations.',
      missing: 'scope of explanation',
      supersedes: ['U-TOO-SHORT']
    }
  ];
});
