PromptCraft.define('rules.category.summarization', function (require) {
  'use strict';
  const H = require('ruleHelpers');

  const SOURCE_WORDS = [
    'summar*', 'tl;dr', 'tldr', 'tl', 'dr', 'recap', 'synopsis', 'gist', 'key', 'main', 'points', 'point', 'takeaways',
    'highlights', 'brief', 'condense', 'article', 'text', 'paragraph', 'passage', 'document', 'email',
    'chapter', 'book', 'video', 'meeting', 'transcript', 'notes', 'report', 'paper', 'story', 'content',
    'lecture', 'podcast', 'bullet', 'bullets', 'sentences', 'words', 'lines',
    'सारांश', 'संक्षेप*', 'लेख', 'अध्याय', 'मुख्य', 'बिंदु', 'સારાંશ', 'ટૂંકમાં', 'લેખ', 'પ્રકરણ', 'મુખ્ય', 'મુદ્દા', 'saransh'
  ];

  return [
    {
      id: 'SUM-SOURCE',
      scope: 'category',
      categories: ['summarization'],
      applyWhenSecondary: true,
      dimension: 'content',
      severity: 'high',
      description: 'A summary is requested but the material (or an identifiable work) is not provided.',
      detect: function (ctx) {
        return !ctx.features.hasAttachedContent && H.lacksSubject(ctx, SOURCE_WORDS);
      },
      message: 'The material to summarize is not included.',
      suggestion: 'Paste the text to summarize, or name the exact book, article or document.',
      missing: 'source material',
      supersedes: ['U-DANGLING-REFERENCE', 'U-TOO-SHORT']
    },
    {
      id: 'SUM-LENGTH',
      scope: 'category',
      categories: ['summarization'],
      dimension: 'outputFormat',
      severity: 'medium',
      description: 'A summary request gives neither a length nor a format.',
      detect: function (ctx) { return !ctx.satisfied('hasLength') && !ctx.satisfied('hasOutputFormat'); },
      message: 'The summary length or format is not specified.',
      suggestion: 'Say how long it should be or how it should look, for example "5 bullet points" or "one paragraph".',
      missing: 'summary length / format'
    }
  ];
});
