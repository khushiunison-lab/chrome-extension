PromptCraft.define('rules.category.writing', function (require) {
  'use strict';
  const H = require('ruleHelpers');

  const DOC_WORDS = [
    'essay', 'article', 'blog', 'post', 'paragraph', 'letter', 'speech', 'caption', 'captions', 'bio',
    'biography', 'content', 'piece', 'text', 'write-up', 'copy', 'cover', 'resume', 'cv', 'statement',
    'description', 'product', 'headline', 'headlines', 'tagline', 'slogan', 'newsletter', 'press', 'release',
    'linkedin', 'instagram', 'facebook', 'twitter', 'social', 'media', 'tweet', 'announcement', 'invitation',
    'note', 'words', 'word', 'page', 'pages', 'website', 'purpose', 'sop',
    'निबंध', 'लेख', 'पत्र', 'भाषण', 'अनुच्छेद', 'નિબંધ', 'લેખ', 'પત્ર', 'ભાષણ', 'ફકરો', 'nibandh', 'patra'
  ];
  const AUDIENCE_SENSITIVE = [
    'blog', 'article', 'post', 'speech', 'newsletter', 'content', 'website', 'landing page', 'product description',
    'press release', 'caption', 'linkedin', 'social media', 'announcement', 'लेख', 'भाषण', 'લેખ', 'ભાષણ'
  ];
  const TONE_SENSITIVE = [
    'letter', 'cover letter', 'speech', 'post', 'caption', 'bio', 'linkedin', 'blog', 'product description',
    'announcement', 'invitation', 'apology', 'thank you', 'statement of purpose', 'sop', 'press release',
    'newsletter', 'testimonial', 'message', 'पत्र', 'भाषण', 'પત્ર', 'ભાષણ', 'patra'
  ];
  const FIXED_SIZE = ['caption', 'tweet', 'headline', 'headlines', 'slogan', 'tagline', 'one-liner'];

  return [
    {
      id: 'WRITE-TOPIC',
      scope: 'category',
      categories: ['writing'],
      dimension: 'content',
      severity: 'high',
      description: 'A request to write a piece does not state its topic or subject.',
      appliesTo: function (ctx) { return !H.isEditTask(ctx); },
      detect: function (ctx) { return H.lacksSubject(ctx, DOC_WORDS); },
      message: 'The topic of the piece is not stated.',
      suggestion: 'Say what the piece is about and its purpose.',
      missing: 'topic',
      supersedes: ['U-TOO-SHORT']
    },
    {
      id: 'WRITE-SOURCE-TEXT',
      scope: 'category',
      categories: ['writing'],
      applyWhenSecondary: true,
      dimension: 'content',
      severity: 'high',
      description: 'An editing request (proofread, rephrase, rewrite) does not include the text to edit.',
      appliesTo: H.isEditTask,
      detect: function (ctx) { return !ctx.features.hasAttachedContent; },
      message: 'The text to edit is not included.',
      suggestion: 'Paste the text after a colon or in quotes, and say what to change (grammar, tone, length).',
      missing: 'text to edit',
      supersedes: ['U-DANGLING-REFERENCE', 'U-TOO-SHORT']
    },
    {
      id: 'WRITE-AUDIENCE',
      scope: 'category',
      categories: ['writing'],
      dimension: 'context',
      severity: 'low',
      description: 'Audience-facing pieces (blog, article, post, speech) do not name the intended readers.',
      appliesTo: function (ctx) { return !H.isEditTask(ctx) && ctx.has(AUDIENCE_SENSITIVE); },
      detect: function (ctx) { return !ctx.satisfied('hasAudience'); },
      message: 'The intended readers are not stated.',
      suggestion: 'Say who will read it (for example "students", "small business owners", "my LinkedIn network").',
      missing: 'audience'
    },
    {
      id: 'WRITE-TONE',
      scope: 'category',
      categories: ['writing'],
      dimension: 'instructions',
      severity: 'low',
      description: 'Pieces where tone matters (letters, speeches, posts) do not specify a tone.',
      appliesTo: function (ctx) { return !H.isEditTask(ctx) && ctx.has(TONE_SENSITIVE); },
      detect: function (ctx) { return !ctx.satisfied('hasTone'); },
      message: 'The tone is not specified.',
      suggestion: 'Name the tone, for example formal, friendly, persuasive or heartfelt.',
      missing: 'tone'
    },
    {
      id: 'WRITE-LENGTH',
      scope: 'category',
      categories: ['writing'],
      dimension: 'constraints',
      severity: 'low',
      description: 'A writing request with no inherent size does not give a length.',
      appliesTo: function (ctx) { return !H.isEditTask(ctx) && !ctx.has(FIXED_SIZE); },
      detect: function (ctx) { return !ctx.satisfied('hasLength'); },
      message: 'No length is given.',
      suggestion: 'Give an approximate length, for example "about 300 words" or "3 paragraphs".',
      missing: 'length'
    }
  ];
});
