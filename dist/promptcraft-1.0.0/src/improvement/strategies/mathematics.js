/*
 * Mathematics. The problem itself is essential. The improvement asks for
 * worked steps and a clearly stated answer; nothing about the problem is
 * changed or assumed.
 */
PromptCraft.define('improve.strategy.mathematics', function (require) {
  'use strict';
  const P = require('improveLanguage');

  function expand(s) {
    const preface = [];
    if (s.fired('MATH-PROBLEM')) preface.push(s.field('problem', 'mathProblem'));
    return {
      headline: s.headline,
      preface: preface,
      closing: s.terms(['step', 'steps', 'step by step', 'step-by-step', 'working', 'चरण', 'સ્ટેપ', 'પગલ*']) ? null : P.fillText('MATH-STEPS', s.lang),
      covers: ['MATH-PROBLEM', 'MATH-STEPS', 'U-TOO-SHORT', 'U-DANGLING-REFERENCE'],
      notes: ['Asked for step-by-step working and a clear final answer.']
    };
  }

  return { id: 'mathematics', label: 'Mathematics', categories: ['mathematics'], expand: expand };
});
