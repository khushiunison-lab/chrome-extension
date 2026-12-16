PromptCraft.define('rules.category.email', function (require) {
  'use strict';
  const H = require('ruleHelpers');
  const features = require('features');
  const t = require('textUtils');

  const EMAIL_WORDS = [
    'email', 'emails', 'e-mail', 'mail', 'mails', 'send', 'short', 'quick', 'message',
    'ईमेल', 'इमेल', 'मेल', 'ઇમેલ', 'ઇમેઇલ', 'મેલ', 'imel'
  ];
  const REPLY = ['reply to', 'respond to', 'response to', 'reply for', 'answer this email', 'जवाब', 'જવાબ', 'jawab', 'javab'];
  const RECIPIENT_PATTERNS = [
    /\bto\s+(my|our|the|his|her|their|a|an)\s+\S+/, /\bdear\b/, /\b(to|for)\s+(hr|mr|mrs|ms|dr|sir|madam)\b/,
    /\S+\s+को\s/, /\S+ને(\s|$)/
  ];

  function isReply(ctx) { return ctx.has(REPLY); }

  /*
   * The recipient is not the purpose: "an email to my manager" still does not
   * say what the email is about. Recipient phrases are removed before
   * checking for a subject.
   */
  const RECIPIENT_PHRASES = [
    /\b(to|for)\s+(my|our|the|his|her|their|a|an)\s+\S+/g, /\b(to|for)\s+(hr|mr|mrs|ms|dr|sir|madam)\b\.?(\s+\S+)?/g,
    /(^|\s)(मेरे|मेरी|मेरा|अपने|अपनी|हमारे)?\s*\S+\s+को(?=\s|$)/g, /(^|\s)(મારા|મારી|અમારા)?\s*\S+ને(?=\s|$)/g,
    /\b(mere|meri|apne|maara|mara)?\s*\S+\s+(ko|ne)\b/g
  ];
  function lacksPurpose(ctx) {
    let text = ctx.prepared;
    RECIPIENT_PHRASES.forEach(function (re) { text = text.replace(new RegExp(t.foldIndic(re.source), re.flags), ' '); });
    return features.contentWords(text, H.LANGUAGE_IGNORE.concat(EMAIL_WORDS)).length === 0;
  }

  return [
    {
      id: 'EMAIL-PURPOSE',
      scope: 'category',
      categories: ['email'],
      dimension: 'objective',
      severity: 'high',
      description: 'An email request does not say what the email is about.',
      appliesTo: function (ctx) { return !isReply(ctx); },
      detect: function (ctx) { return lacksPurpose(ctx); },
      message: 'The purpose of the email is not stated.',
      suggestion: 'Say what the email is for, for example applying for a job, requesting leave or following up on a meeting.',
      missing: 'email purpose',
      supersedes: ['U-TOO-SHORT']
    },
    {
      id: 'EMAIL-RECIPIENT',
      scope: 'category',
      categories: ['email'],
      dimension: 'context',
      severity: 'medium',
      description: 'An email request does not say who will receive it.',
      appliesTo: function (ctx) { return !isReply(ctx); },
      detect: function (ctx) {
        return !ctx.satisfied('hasAudience') && !H.anyPattern(ctx.prepared, RECIPIENT_PATTERNS);
      },
      message: 'The recipient is not specified.',
      suggestion: 'Say who the email is to (for example a hiring manager, a professor, a client) and your relationship.',
      missing: 'recipient'
    },
    {
      id: 'EMAIL-TONE',
      scope: 'category',
      categories: ['email'],
      dimension: 'instructions',
      severity: 'low',
      description: 'An email request does not specify the tone.',
      detect: function (ctx) { return !ctx.satisfied('hasTone'); },
      message: 'The tone of the email is not specified.',
      suggestion: 'Name the tone, for example professional, polite, friendly or firm.',
      missing: 'tone'
    },
    {
      id: 'EMAIL-REPLY-SOURCE',
      scope: 'category',
      categories: ['email'],
      applyWhenSecondary: true,
      dimension: 'content',
      severity: 'high',
      description: 'A reply is requested but the original email is not included.',
      appliesTo: isReply,
      detect: function (ctx) { return !ctx.features.hasAttachedContent; },
      message: 'The email you are replying to is not included.',
      suggestion: 'Paste the original email and say what your reply should communicate.',
      missing: 'original email',
      supersedes: ['U-DANGLING-REFERENCE', 'U-TOO-SHORT']
    }
  ];
});
