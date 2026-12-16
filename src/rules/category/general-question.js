PromptCraft.define('rules.category.general_question', function () {
  'use strict';
  const t = PromptCraft.require('textUtils');

  const DECISION = [
    'should i', 'should we', 'which is better', 'which one', 'which should', 'best', 'recommend', 'worth it',
    'vs', 'versus', 'better option', 'क्या मुझे', 'कौन सा', 'कौनसा', 'सबसे अच्छा', 'મારે', 'કયું સારું', 'કયો સારો',
    'શ્રેષ્ઠ', 'kaunsa', 'kaun sa', 'sabse accha', 'sabse acha'
  ];
  const CRITERIA = /\b(for|under|within|budget|because|since|as a|i am|i'm|my|i have|i need|i want|i use|considering)\b|[₹$€£]\s*\d|\d+\s*(k|rs|rupees)\b|(के लिए|मेरा|मेरी|બજેટ|માટે|મારો|મારી)/;

  return [
    {
      id: 'GEN-CRITERIA',
      scope: 'category',
      categories: ['general_question'],
      dimension: 'context',
      severity: 'medium',
      description: 'A recommendation or decision question gives no personal criteria (needs, budget, situation).',
      appliesTo: function (ctx) { return ctx.has(DECISION); },
      detect: function (ctx) { return !t.testPattern(CRITERIA, ctx.prepared) && !ctx.has(['budget', 'only', 'without', 'must', 'at least', 'at most']); },
      message: 'The answer depends on your situation, which is not described.',
      suggestion: 'Add what matters to you, for example your budget, how you will use it and any must-haves.',
      missing: 'decision criteria'
    }
  ];
});
