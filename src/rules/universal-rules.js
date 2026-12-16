/*
 * Universal rules: apply to every category, but each one has an applicability
 * condition so it only runs where it is meaningful.
 */
PromptCraft.define('rules.universal', function (require) {
  'use strict';
  const C = require('promptConsistency');
  const open = require('openRequest');
  const t = require('textUtils');
  const L = require('lexicon');

  // Categories where the shape of the answer genuinely changes its usefulness.
  const FORMAT_SENSITIVE = ['research', 'data_analysis', 'business', 'planning', 'technical_documentation'];

  // Categories whose own rules already ask about the reader, the scope or the format.
  const OWN_CONTEXT = ['education', 'writing', 'email', 'business', 'technical_documentation'];
  const OWN_SCOPE = ['research', 'coding', 'image_generation'];
  const PURPOSE = ['because', 'so that', 'i am', "i'm", 'we are', "we're", 'for my', 'for our', 'for a', 'for an', 'to help', 'i run',
    'i work', 'i teach', 'i study', 'my company', 'our company', 'my team', 'working on', 'preparing for', 'planning to',
    'क्योंकि', 'मैं', 'કારણ કે', 'હું', 'kyunki'];

  /** An open-ended request that names a topic ("Tell me about dogs"), or null. */
  function openTopic(ctx) {
    const o = open.parse(ctx);
    return o && o.form !== 'empty' ? o : null;
  }
  // "basic care" names a part of the topic, not the reader's level.
  const READER = L.AUDIENCE.concat(L.LEVEL.filter(function (x) { return x !== 'basic'; }), PURPOSE);
  function namesReader(ctx) {
    const rest = openTopic(ctx).rest;
    const system = ctx.systemFeatures;
    return t.hasAnyTerm(rest, READER) || t.testAnyPattern(L.AUDIENCE_PATTERNS, rest) || Boolean(system && (system.hasAudience || system.hasLevel));
  }
  function notIn(ctx, list) { return list.indexOf(ctx.category.primary) === -1; }

  return [
    {
      id: 'U-EMPTY',
      scope: 'universal',
      dimension: 'completeness',
      severity: 'high',
      description: 'The user prompt is empty.',
      detect: function (ctx) { return ctx.features.isEmpty; },
      message: 'The prompt is empty.',
      suggestion: 'Type the task you want the AI to do.',
      missing: 'task'
    },
    {
      id: 'U-NO-TASK',
      scope: 'universal',
      dimension: 'objective',
      severity: 'high',
      description: 'The prompt names a topic but does not say what to do with it (no action and not a question).',
      appliesTo: function (ctx) {
        // Image prompts are normally written as descriptions, so they are exempt.
        return !ctx.features.isEmpty && ctx.category.primary !== 'image_generation';
      },
      detect: function (ctx) {
        const f = ctx.features;
        return !f.hasActionVerb && !f.isQuestion && !f.hasAttachedContent;
      },
      message: 'The prompt names a topic but not what you want done with it.',
      suggestion: 'Start with a clear action, for example "Explain…", "Write…", "Compare…" or "List…".',
      missing: 'task / action'
    },
    {
      id: 'U-TOO-SHORT',
      scope: 'universal',
      dimension: 'specificity',
      severity: 'medium',
      description: 'Very short task prompts (three words or fewer) usually lack the detail needed for a focused answer.',
      appliesTo: function (ctx) {
        const f = ctx.features;
        // Short questions ("What is DNA?") and prompts carrying their material are fine.
        return !f.isEmpty && !f.isQuestion && !f.hasAttachedContent && !f.hasMathExpression;
      },
      detect: function (ctx) { return ctx.features.wordCount <= 3 ? { evidence: ctx.features.wordCount + ' words' } : null; },
      message: 'The prompt is very short, so the answer may be generic.',
      suggestion: 'Add what the result is for and the details that matter to you.'
    },
    {
      id: 'U-VAGUE-TERMS',
      scope: 'universal',
      dimension: 'ambiguity',
      severity: 'medium',
      description: 'Vague placeholders ("something", "stuff", "etc.", "make it better") leave the request open to interpretation.',
      appliesTo: function (ctx) { return !ctx.features.isEmpty; },
      detect: function (ctx) {
        const terms = ctx.features.vagueTerms;
        return terms.length ? { evidence: terms } : null;
      },
      message: function (ctx, hit) { return 'Vague wording: "' + hit.evidence.join('", "') + '".'; },
      suggestion: 'Replace vague words with the specific items, qualities or criteria you mean.'
    },
    {
      id: 'U-DANGLING-REFERENCE',
      scope: 'universal',
      dimension: 'content',
      severity: 'high',
      description: 'The prompt refers to material ("this text", "my code", "the above") that is not included.',
      appliesTo: function (ctx) { return !ctx.features.isEmpty; },
      detect: function (ctx) { return ctx.features.danglingReference; },
      message: 'The prompt refers to something ("this", "the above", "my …") that is not included.',
      suggestion: 'Paste the text, code or data you are referring to, or describe it.',
      missing: 'referenced content'
    },
    {
      id: 'U-LENGTH-CONFLICT',
      scope: 'universal',
      dimension: 'clarity',
      severity: 'low',
      description: 'Asks for both a short and a long/detailed answer.',
      appliesTo: function (ctx) { return !ctx.features.isEmpty; },
      detect: function (ctx) {
        const c = ctx.features.lengthConflict;
        return c ? { evidence: c.short.concat(c.long) } : null;
      },
      message: function (ctx, hit) { return 'Length instructions may conflict: "' + hit.evidence.join('", "') + '".'; },
      suggestion: 'Say which matters more, or give a concrete length (e.g. "about 150 words").'
    },
    {
      id: 'U-RESPONSE-LANGUAGE',
      scope: 'universal',
      dimension: 'languageConsistency',
      severity: 'low',
      description: 'Mixed-language or romanized prompts do not make clear which language the answer should use.',
      appliesTo: function (ctx) {
        return (ctx.language.isMixed || ctx.language.romanized) && ctx.category.primary !== 'translation';
      },
      detect: function (ctx) {
        return ctx.satisfied('responseLanguageSpecified') ? null : { evidence: ctx.language.languages };
      },
      message: 'The prompt mixes languages, so the reply language is unclear.',
      suggestion: 'State the language for the answer, for example "Reply in Hindi" or "Answer in English".',
      missing: 'response language'
    },
    // Repetition, contradictions and unrelated content are judged on meaning.
    // How long the prompt is, or whether it is a paragraph or a list, never matters.
    {
      id: 'U-REPETITION',
      scope: 'universal',
      dimension: 'clarity',
      severity: 'medium',
      description: 'The same instruction is given more than once.',
      appliesTo: function (ctx) { return !ctx.features.isEmpty; },
      detect: function (ctx) {
        const hits = C.repeated(ctx);
        return hits.length ? { evidence: hits } : null;
      },
      message: function (ctx, hit) { return 'Repeats what was already said: "' + hit.evidence.slice(0, 2).join('", "') + '".'; },
      suggestion: 'Say each thing once, and use the space for details that are still missing.'
    },
    {
      id: 'U-CONTRADICTION',
      scope: 'universal',
      dimension: 'clarity',
      severity: 'high',
      description: 'Two instructions cannot both be followed.',
      appliesTo: function (ctx) { return !ctx.features.isEmpty; },
      detect: function (ctx) {
        const hits = C.contradictions(ctx);
        return hits.length ? { evidence: hits } : null;
      },
      message: function (ctx, hit) { return 'Instructions contradict each other: ' + hit.evidence.join('; ') + '.'; },
      suggestion: 'Keep only the instruction you mean, or say where each one applies.'
    },
    {
      id: 'U-IRRELEVANT',
      scope: 'universal',
      dimension: 'content',
      severity: 'medium',
      description: 'The prompt contains remarks that have nothing to do with the task.',
      appliesTo: function (ctx) { return !ctx.features.isEmpty; },
      detect: function (ctx) {
        const hits = C.unrelated(ctx);
        return hits.length ? { evidence: hits } : null;
      },
      message: function (ctx, hit) { return 'Not related to the task: "' + hit.evidence.slice(0, 2).join('", "') + '".'; },
      suggestion: 'Remove remarks the AI does not need for this task.'
    },
    {
      id: 'U-MOSTLY-VAGUE',
      scope: 'universal',
      dimension: 'specificity',
      severity: 'medium',
      description: 'Most of the prompt relies on vague words, so few concrete details are left.',
      appliesTo: function (ctx) { return !ctx.features.isEmpty; },
      detect: function (ctx) { return C.mostlyVague(ctx); },
      message: 'Most of the request is vague, so it gives few concrete details.',
      suggestion: 'Name the exact thing you want, what it must contain and who it is for.'
    },
    // Open-ended requests: each rule reports one detail the prompt leaves open, so
    // adding that detail removes exactly that finding. See open-request.js.
    {
      id: 'U-NO-SUBJECT',
      scope: 'universal',
      dimension: 'content',
      severity: 'high',
      description: 'An open request ("write something", "give me tips") names no topic at all.',
      appliesTo: function (ctx) { const o = open.parse(ctx); return Boolean(o) && o.form === 'empty'; },
      detect: function (ctx) { return !ctx.features.danglingReference; },
      message: 'The prompt does not say what it is about.',
      suggestion: 'Name the topic, or paste the text you want worked on.',
      missing: 'topic',
      supersedes: ['U-TOO-SHORT']
    },
    {
      id: 'U-OPEN-GOAL',
      scope: 'universal',
      dimension: 'objective',
      severity: 'medium',
      description: 'An open request ("tell me about…", "help me with…") does not say what it should achieve.',
      appliesTo: function (ctx) { const o = openTopic(ctx); return Boolean(o) && o.form !== 'pick'; },
      // Without any action or question, U-NO-TASK already reports the missing goal.
      detect: function (ctx) { return !openTopic(ctx).focused && (ctx.features.hasActionVerb || ctx.features.isQuestion); },
      message: 'The request names a topic but not what you want to get out of it.',
      suggestion: 'Say what you want to learn, decide or produce, for example "explain how to choose…" or "compare…".',
      missing: 'goal',
      supersedes: ['BIZ-GOAL']
    },
    {
      id: 'U-OPEN-SCOPE',
      scope: 'universal',
      dimension: 'specificity',
      severity: 'medium',
      description: 'An open request does not narrow down a broad topic.',
      appliesTo: function (ctx) { return Boolean(openTopic(ctx)) && notIn(ctx, OWN_SCOPE); },
      detect: function (ctx) { return !openTopic(ctx).focused; },
      message: 'The topic is broad, and the prompt does not say which part of it matters to you.',
      suggestion: 'Name the aspects to cover, for example its history, main types, costs or common problems.',
      missing: 'scope',
      supersedes: ['U-TOO-SHORT', 'EDU-SCOPE']
    },
    {
      id: 'U-OPEN-CONTEXT',
      scope: 'universal',
      dimension: 'context',
      severity: 'medium',
      description: 'An open request does not say who the answer is for or why it is needed.',
      appliesTo: function (ctx) { return Boolean(openTopic(ctx)) && notIn(ctx, OWN_CONTEXT); },
      detect: function (ctx) { return !namesReader(ctx); },
      message: 'It is not clear who the answer is for or what you need it for.',
      suggestion: 'Say who will use the answer and why, for example "for a first-time owner" or "for a school talk".',
      missing: 'audience or purpose'
    },
    {
      id: 'U-OPEN-OUTPUT',
      scope: 'universal',
      dimension: 'outputFormat',
      severity: 'low',
      description: 'An open request does not say what the answer should look like.',
      appliesTo: function (ctx) { return Boolean(openTopic(ctx)) && FORMAT_SENSITIVE.indexOf(ctx.category.primary) === -1; },
      detect: function (ctx) {
        const o = openTopic(ctx);
        // "Suggest some books about stoicism" already says what to return.
        if (o.form === 'pick' && (o.focused || o.quantity)) return false;
        return !ctx.satisfied('hasOutputFormat') && !ctx.satisfied('hasLength');
      },
      message: 'The expected answer is not described.',
      suggestion: 'Say what you want back, for example "a 200-word overview", "5 bullet points" or "a table".',
      missing: 'expected output'
    },
    {
      id: 'U-OUTPUT-FORMAT',
      scope: 'universal',
      dimension: 'outputFormat',
      severity: 'low',
      description: 'For research, data analysis, business, planning and documentation tasks, the expected output format is not stated.',
      appliesTo: function (ctx) {
        // Direct calculations / factual look-ups have an obvious answer shape.
        return FORMAT_SENSITIVE.indexOf(ctx.category.primary) !== -1 && !ctx.features.isEmpty &&
          !ctx.has(['calculate', 'compute', 'what is', 'what are', 'how many', 'how much']);
      },
      detect: function (ctx) { return !ctx.satisfied('hasOutputFormat'); },
      message: 'The expected output format is not stated.',
      suggestion: function (ctx) {
        const examples = {
          research: 'a structured report with headings and a sources list',
          data_analysis: 'a summary table plus key findings in bullet points',
          business: 'sections with headings, or a one-page outline',
          planning: 'a day-by-day or week-by-week table',
          technical_documentation: 'Markdown with headings and code examples'
        };
        return 'Say how the result should be laid out, for example ' + (examples[ctx.category.primary] || 'a list or a table') + '.';
      },
      missing: 'output format'
    }
  ];
});
