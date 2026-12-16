PromptCraft.define('rules.category.translation', function (require) {
  'use strict';
  const H = require('ruleHelpers');
  const L = require('lexicon');

  const LATIN_NAMES = L.LANGUAGE_NAMES.filter(function (n) { return /^[a-z]+$/.test(n); }).join('|');
  const INDIC_NAMES = L.LANGUAGE_NAMES.filter(function (n) { return !/^[a-z]/.test(n); })
    .map(function (n) { return n.replace('*', ''); }).join('|');
  const TARGET_PATTERNS = [
    new RegExp('\\b(to|into|in)\\s+(' + LATIN_NAMES + ')\\b'),
    new RegExp('(' + INDIC_NAMES + ')\\s*(में|मे|માં)'),
    new RegExp('\\b(' + LATIN_NAMES + ')\\s+(me|mein|ma|maa)\\b')
  ];
  const TRANSLATION_WORDS = [
    'translate', 'translation', 'translator', 'sentence', 'sentences', 'text', 'paragraph', 'word', 'words',
    'phrase', 'line', 'lines', 'from', 'language', 'meaning', 'version',
    'अनुवाद', 'वाक्य', 'पैराग्राफ', 'शब्द', 'ट्रांसलेट', 'અનુવાદ', 'ભાષાંતર', 'વાક્ય', 'ફકરો', 'શબ્દ', 'anuvad', 'anuvaad'
  ];

  return [
    {
      id: 'TRANS-TARGET-LANGUAGE',
      scope: 'category',
      categories: ['translation'],
      dimension: 'completeness',
      severity: 'high',
      description: 'A translation request does not name the target language.',
      detect: function (ctx) { return !H.anyPattern(ctx.prepared, TARGET_PATTERNS); },
      message: 'The language to translate into is not stated.',
      suggestion: 'Name the target language, for example "into Hindi" or "into formal Gujarati".',
      missing: 'target language'
    },
    {
      id: 'TRANS-SOURCE-TEXT',
      scope: 'category',
      categories: ['translation'],
      dimension: 'content',
      severity: 'high',
      description: 'A translation request does not include the text to translate.',
      detect: function (ctx) {
        return !ctx.features.hasAttachedContent && H.lacksSubject(ctx, TRANSLATION_WORDS);
      },
      message: 'The text to translate is not included.',
      suggestion: 'Paste the text after a colon or in quotes.',
      missing: 'text to translate',
      supersedes: ['U-DANGLING-REFERENCE', 'U-TOO-SHORT']
    }
  ];
});
