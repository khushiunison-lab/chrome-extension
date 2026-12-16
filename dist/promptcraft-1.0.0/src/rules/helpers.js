/* Vocabulary and predicates shared by several category rule files. */
PromptCraft.define('ruleHelpers', function (require) {
  'use strict';
  const L = require('lexicon');
  const t = require('textUtils');

  const CREATION_VERBS = [
    'create', 'write', 'build', 'make', 'develop', 'implement', 'generate', 'design', 'code', 'program',
    'construct', 'draft', 'compose', 'prepare', 'produce', 'set up', 'need', 'want',
    'बना*', 'लिख*', 'तैयार', 'બનાવ*', 'લખ*', 'તૈયાર', 'banao', 'banaiye', 'bana do', 'likh*', 'lakho', 'lakhi', 'banav*'
  ];

  const EDIT_TERMS = [
    'proofread', 'rephrase', 'paraphrase', 'rewrite', 'reword', 'edit', 'correct', 'polish', 'shorten',
    'grammar', 'improve my', 'improve this', 'fix the grammar', 'check my', 'review my', 'make this',
    'make it sound', 'सुधार*', 'સુધાર*', 'sudhar*'
  ];

  // Language names are never the *subject* of a prompt ("write an email in Gujarati").
  const LANGUAGE_IGNORE = L.LANGUAGE_NAMES.concat(['hinglish', 'language', 'भाषा', 'ભાષા', 'bhasha']);

  function isCreation(ctx) { return ctx.has(CREATION_VERBS); }
  function isEditTask(ctx) { return ctx.has(EDIT_TERMS); }

  /** True when the prompt names no subject beyond the given generic terms. */
  function lacksSubject(ctx, ignore) {
    return ctx.contentWords(LANGUAGE_IGNORE.concat(ignore || [])).length === 0;
  }

  /** Test hand-written patterns against prepared text (Indic spelling folded). */
  function anyPattern(text, patterns) {
    return t.testAnyPattern(patterns, text);
  }

  return {
    CREATION_VERBS: CREATION_VERBS,
    EDIT_TERMS: EDIT_TERMS,
    LANGUAGE_IGNORE: LANGUAGE_IGNORE,
    isCreation: isCreation,
    isEditTask: isEditTask,
    lacksSubject: lacksSubject,
    anyPattern: anyPattern
  };
});
