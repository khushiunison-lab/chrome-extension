PromptCraft.define('rules.category.mathematics', function (require) {
  'use strict';
  const H = require('ruleHelpers');

  const TASK_VERBS = [
    'solve', 'calculate', 'compute', 'simplify', 'evaluate', 'find', 'prove', 'integrate', 'differentiate',
    'factorise', 'factorize', 'factor', 'derive', 'हल', 'ઉકેલ*', 'hal karo', 'gano', 'ganatri'
  ];
  const PROBLEM_WORDS = [
    'equation', 'equations', 'problem', 'problems', 'question', 'questions', 'sum', 'sums', 'math', 'maths',
    'expression', 'value', 'answer', 'integral', 'derivative', 'exercise', 'homework', 'numerical',
    'word', 'algebra', 'geometry', 'calculus', 'trigonometry', 'arithmetic', 'linear', 'quadratic', 'given', 'following',
    // a quantity to find is not the problem: "calculate the area" gives no shape or measurements
    'area', 'volume', 'perimeter', 'circumference', 'surface', 'speed', 'distance', 'percentage', 'interest', 'average',
    'probability', 'result', 'total',
    'सवाल', 'प्रश्न', 'समीकरण', 'गणित', 'સવાલ', 'પ્રશ્ન', 'સમીકરણ', 'ગણિત', 'dakhla', 'દાખલો', 'દાખલા'
  ];
  const STEP_CUES = [
    'step*', 'explain', 'show', 'working', 'method', 'how', 'why', 'reasoning', 'justify', 'only the answer',
    'just the answer', 'final answer', 'answer only', 'स्टेप', 'चरण', 'समझा*', 'સ્ટેપ', 'પગલા*', 'પગલાં', 'સમજાવ*'
  ];

  function isMathTask(ctx) { return ctx.has(TASK_VERBS); }

  return [
    {
      id: 'MATH-PROBLEM',
      scope: 'category',
      categories: ['mathematics'],
      applyWhenSecondary: true,
      dimension: 'content',
      severity: 'high',
      description: 'A math task (solve, calculate, prove) is requested but the problem itself is not given.',
      appliesTo: isMathTask,
      detect: function (ctx) {
        return !ctx.features.hasMathExpression && !ctx.features.hasAttachedContent && H.lacksSubject(ctx, PROBLEM_WORDS);
      },
      message: 'The math problem itself is not included.',
      suggestion: 'Write out the full problem or equation, including all numbers and conditions.',
      missing: 'math problem',
      supersedes: ['U-DANGLING-REFERENCE', 'U-TOO-SHORT']
    },
    {
      id: 'MATH-STEPS',
      scope: 'category',
      categories: ['mathematics'],
      dimension: 'instructions',
      severity: 'low',
      description: 'A concrete math problem does not say whether a step-by-step solution or just the answer is wanted.',
      appliesTo: function (ctx) {
        return isMathTask(ctx) && (ctx.features.hasMathExpression || ctx.features.hasAttachedContent || /\d/.test(ctx.text));
      },
      detect: function (ctx) { return !ctx.has(STEP_CUES); },
      message: 'It is not stated whether you want the working or only the answer.',
      suggestion: 'Say "show each step" if you want to follow the method, or "give only the final answer".',
      missing: 'solution detail'
    }
  ];
});
