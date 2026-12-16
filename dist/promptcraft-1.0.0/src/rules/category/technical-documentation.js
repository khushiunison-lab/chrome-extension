PromptCraft.define('rules.category.technical_documentation', function (require) {
  'use strict';
  const H = require('ruleHelpers');

  const DOC_WORDS = [
    'documentation', 'docs', 'doc', 'document', 'readme', 'manual', 'guide', 'user', 'technical', 'api', 'spec',
    'specification', 'docstring', 'docstrings', 'comments', 'project', 'code', 'software', 'tool', 'app',
    'application', 'system', 'product', 'release', 'notes', 'changelog', 'installation', 'setup', 'how-to',
    'दस्तावेज*', 'દસ્તાવેજ*'
  ];
  const DEVELOPER_IMPLIED = ['docstring', 'docstrings', 'comments', 'jsdoc', 'javadoc', 'changelog', 'code comments'];

  return [
    {
      id: 'DOC-SUBJECT',
      scope: 'category',
      categories: ['technical_documentation'],
      dimension: 'content',
      severity: 'high',
      description: 'A documentation request does not identify or describe what is being documented.',
      detect: function (ctx) { return !ctx.features.hasAttachedContent && H.lacksSubject(ctx, DOC_WORDS); },
      message: 'What is being documented is not described.',
      suggestion: 'Describe the project or feature (what it does, how it is used) or paste the code or API details.',
      missing: 'subject to document',
      supersedes: ['U-TOO-SHORT']
    },
    {
      id: 'DOC-AUDIENCE',
      scope: 'category',
      categories: ['technical_documentation'],
      dimension: 'context',
      severity: 'low',
      description: 'Documentation is requested without saying who will read it (developers, end users, admins).',
      appliesTo: function (ctx) { return !ctx.has(DEVELOPER_IMPLIED); },
      detect: function (ctx) { return !ctx.satisfied('hasAudience'); },
      message: 'The documentation’s readers are not specified.',
      suggestion: 'Say who will read it, for example new developers, end users or system administrators.',
      missing: 'audience'
    }
  ];
});
