/*
 * The analysis dimensions. Problems come only from rule findings (each finding
 * belongs to exactly one dimension through rule.dimension). Each dimension adds
 * its own logic on top:
 *   - alwaysRelevant / relevance: whether the dimension matters for this prompt.
 *     Otherwise a dimension is relevant only when one of its rules applied to the
 *     prompt, or when the prompt already addresses it. This prevents penalising
 *     prompts for things their task does not need.
 *   - strengths(ctx): what the prompt already does well for this dimension.
 *   - texts for each status, shown to the user.
 * Strength detection reads only the features already extracted for the rules.
 */
PromptCraft.define('dimensions', function (require) {
  'use strict';
  const t = require('textUtils');
  const L = require('lexicon');

  function matched(prepared, list) {
    return t.findTerms(prepared, list).map(function (x) { return x.replace(/\*$/, ''); });
  }
  function quote(list, n) {
    return list.slice(0, n || 3).join(', ');
  }
  function strength(text, evidence, source) {
    return { text: text, evidence: evidence || null, source: source || 'user' };
  }
  // Rules that report a missing subject, task or material. If any fired, the
  // prompt cannot be credited with naming its subject (strengths defer to rules).
  const SUBJECT_RULES = [
    'U-NO-TASK', 'U-NO-SUBJECT', 'U-DANGLING-REFERENCE', 'CODE-SNIPPET-MISSING', 'WRITE-TOPIC', 'WRITE-SOURCE-TEXT',
    'EMAIL-PURPOSE', 'EMAIL-REPLY-SOURCE', 'TRANS-SOURCE-TEXT', 'SUM-SOURCE', 'DATA-DATASET',
    'CREATIVE-SUBJECT', 'MATH-PROBLEM', 'DOC-SUBJECT', 'PLAN-GOAL', 'IMG-SUBJECT'
  ];
  function fired(all, ids) {
    return all.some(function (f) { return ids.indexOf(f.id) !== -1; });
  }

  function fromSystemOnly(ctx, feature) {
    return !ctx.features[feature] && Boolean(ctx.systemFeatures && ctx.systemFeatures[feature]);
  }

  const ATTACHED_LABEL = {
    'code-block': 'the code', 'inline-code': 'the code', quote: 'the quoted text', 'after-colon': 'the material',
    'multi-line': 'the material', numbers: 'the data values'
  };
  const BACKGROUND = [
    'because', 'since', 'i am', "i'm", 'we are', "we're", 'background', 'context', 'currently', 'working on',
    'goal is', 'so that', 'i run', 'i work', 'i manage', 'i teach', 'i study', 'my company', 'our company', 'my team',
    'क्योंकि', 'मैं', 'हम', 'કારણ કે', 'હું', 'અમે', 'kyunki', 'main', 'hum'
  ];
  const PURPOSE = [
    'so that', 'in order to', 'to help', 'because', 'goal', 'purpose', 'aim', 'i want to', 'i need to',
    'ताकि', 'जिससे', 'જેથી', 'taaki'
  ];
  // Phrases that introduce actual requirements or a focus (generic words such as
  // "about", "with" or "that" do not count: they appear in vague prompts too).
  const REQUIREMENT_CUES = [
    'include', 'including', 'covering', 'such as', 'focus on', 'focusing on', 'specifically', 'handle*', 'support*',
    'in the context of', 'requirements', 'must', 'शामिल', 'जिसमें', 'जેમાં', 'જેમાં', 'સમાવેશ'
  ];
  const STEPS = ['step by step', 'step-by-step', 'each step', 'show the steps', 'show your work', 'स्टेप', 'चरण', 'સ્ટેપ', 'પગલાં'];
  const SOURCES = ['source*', 'cite', 'citation*', 'reference*', 'peer-reviewed', 'स्रोत', 'સ્રોત'];
  const EXPLICIT_LIMITS = ['only', 'avoid', 'without', "don't", 'do not', 'must', 'must not', 'never', 'at least', 'no more than',
    'केवल', 'सिर्फ', 'बिना', 'ફક્ત', 'માત્ર', 'વગર', 'sirf', 'bina'];
  const MONEY = /[₹$€£]\s*\d|\d+\s*(k|rs|rupees|inr|usd|dollars|lakh|lakhs)\b|\bbudget\b|बजट|બજેટ/;

  const LIST = [
    {
      id: 'clarity',
      label: 'Clarity',
      description: 'Is the request easy to understand, with one clear task and no contradictions?',
      alwaysRelevant: true,
      strengths: function (ctx, own, all) {
        const f = ctx.features;
        const out = [];
        // Vague wording or a missing task contradicts "clear", so no credit then.
        if (f.vagueTerms.length || fired(all, ['U-NO-TASK'])) return out;
        if (f.isQuestion) out.push(strength('Asks a direct question.'));
        else if (f.hasActionVerb) out.push(strength('States clearly what should be done.'));
        if (!f.lengthConflict && ctx.category.confidenceLevel === 'high') {
          out.push(ctx.category.isMixed
            ? strength('Combines related tasks that are each easy to identify.', [ctx.category.label])
            : strength('Focuses on a single task.', [ctx.category.label]));
        }
        return out;
      },
      goodText: 'The request is easy to understand.'
    },
    {
      id: 'content',
      label: 'Content',
      description: 'Does the prompt include the subject and the material the task works on (text, code, data, problem)?',
      alwaysRelevant: true,
      strengths: function (ctx, own, all) {
        const f = ctx.features;
        const out = [];
        if (f.hasAttachedContent) out.push(strength('Includes ' + ATTACHED_LABEL[f.attachedKind] + ' to work on.'));
        if (!fired(all, SUBJECT_RULES) && ctx.contentWords(L.VAGUE).length) out.push(strength('Names the subject.'));
        return out;
      },
      goodText: 'The subject and any material the task needs are present.'
    },
    {
      id: 'specificity',
      label: 'Specificity',
      description: 'Does the prompt give concrete details rather than a broad request?',
      alwaysRelevant: true,
      strengths: function (ctx) {
        const f = ctx.features;
        const out = [];
        const tech = matched(f.prepared, L.PROGRAMMING_LANGUAGES);
        if (tech.length) out.push(strength('Names the technology to use.', [quote(tech)]));
        const number = f.text.match(/\d[\d,.%]*(\s*-?\s*[a-z]+)?/i);
        if (number && !f.hasMathExpression) out.push(strength('Gives concrete numbers or quantities.', [number[0].trim()]));
        // Specific details = named entities or stated requirements/focus, not length.
        const names = (f.text.match(/(?:[^.!?\n]\s)([A-Z][a-zA-Z0-9]+(?:\s[A-Z][a-zA-Z0-9]+)*)/g) || [])
          .map(function (m) { return m.trim().replace(/^[^A-Z]*/, ''); })
          .filter(function (n) { return n !== 'I' && L.PROGRAMMING_LANGUAGES.indexOf(n.toLowerCase()) === -1; });
        const cues = matched(f.prepared, REQUIREMENT_CUES);
        if (!f.vagueTerms.length && (names.length || cues.length)) out.push(strength('Includes specific details about the subject.', [quote(names.concat(cues))]));
        return out;
      },
      goodText: 'The request is specific enough for a focused answer.'
    },
    {
      id: 'context',
      label: 'Context',
      description: 'Does it give relevant background, such as the audience or the situation?',
      alwaysRelevant: false,
      strengths: function (ctx) {
        const f = ctx.features;
        const out = [];
        if (f.hasAudience) {
          const who = matched(f.prepared, L.AUDIENCE);
          const pattern = (f.text.match(/\b(class|grade|std|standard)\s*\d+/i) || [])[0];
          out.push(strength('Names the audience.', [quote(pattern ? [pattern].concat(who) : who)]));
        } else if (fromSystemOnly(ctx, 'hasAudience')) {
          out.push(strength('Your system prompt sets the audience.', null, 'system'));
        }
        const levels = matched(f.prepared, L.LEVEL).filter(function (x) { return matched(f.prepared, L.AUDIENCE).indexOf(x) === -1; });
        if (levels.length) out.push(strength('Sets the level of explanation.', [quote(levels)]));
        else if (!f.hasLevel && fromSystemOnly(ctx, 'hasLevel')) out.push(strength('Your system prompt sets the level of explanation.', null, 'system'));
        if (t.hasAnyTerm(f.prepared, BACKGROUND)) out.push(strength('Explains your situation or background.'));
        return out;
      },
      goodText: 'The relevant background is provided.',
      notApplicableText: 'Background or audience details are not needed for this kind of task.'
    },
    {
      id: 'objective',
      label: 'Objective',
      description: 'Is the goal of the request clear?',
      alwaysRelevant: true,
      strengths: function (ctx, own) {
        const f = ctx.features;
        const out = [];
        if (t.hasAnyTerm(f.prepared, PURPOSE)) out.push(strength('Explains why the result is needed.'));
        if (own.length === 0 && (f.hasActionVerb || f.isQuestion) && ctx.category.primary !== 'other') {
          out.push(strength('The goal of the request is clear.', [ctx.category.label]));
        }
        return out;
      },
      goodText: 'The goal of the request is clear.'
    },
    {
      id: 'instructions',
      label: 'Instructions',
      description: 'Does it say how the task should be done (tone, style, steps, sources), where that matters?',
      alwaysRelevant: false,
      strengths: function (ctx) {
        const f = ctx.features;
        const out = [];
        if (f.hasTone) out.push(strength('Specifies the tone.', [quote(matched(f.prepared, L.TONE))]));
        else if (fromSystemOnly(ctx, 'hasTone')) out.push(strength('Your system prompt sets the tone.', null, 'system'));
        if (f.mentionsExamples) out.push(strength('Asks for or gives examples.'));
        if (t.hasAnyTerm(f.prepared, STEPS)) out.push(strength('Asks for a step-by-step answer.'));
        if (t.hasAnyTerm(f.prepared, SOURCES)) out.push(strength('Asks for sources.'));
        return out;
      },
      goodText: 'It says how the task should be done.',
      notApplicableText: 'No special instructions are needed for this kind of task.'
    },
    {
      id: 'completeness',
      label: 'Completeness',
      description: 'Is all the information this task cannot do without present?',
      alwaysRelevant: true,
      // Completeness also summarises essential gaps reported under other dimensions
      // (as references, not as duplicate findings): see analyzer.js.
      summarisesEssentials: true,
      strengths: function () { return []; },
      goodText: 'Everything essential for this task is included.'
    },
    {
      id: 'outputFormat',
      label: 'Output Format',
      description: 'Does it say how the answer should be laid out, where that matters?',
      alwaysRelevant: false,
      strengths: function (ctx) {
        const f = ctx.features;
        if (f.hasOutputFormat) return [strength('Specifies the output format.', [quote(matched(f.prepared, L.FORMAT))])];
        if (fromSystemOnly(ctx, 'hasOutputFormat')) return [strength('Your system prompt sets the output format.', null, 'system')];
        return [];
      },
      goodText: 'The expected output format is clear.',
      notApplicableText: 'The natural answer format is fine for this task, so no specific format is needed.'
    },
    {
      id: 'constraints',
      label: 'Constraints',
      description: 'Does it state limits such as length, timeframe or budget, where they matter?',
      alwaysRelevant: false,
      strengths: function (ctx) {
        const f = ctx.features;
        const out = [];
        if (f.hasLength) out.push(strength('Sets the length.'));
        const limits = matched(f.prepared, EXPLICIT_LIMITS);
        if (limits.length) out.push(strength('States explicit limits.', [quote(limits)]));
        if (f.hasTimeframe) out.push(strength('Gives a timeframe.'));
        if (t.testPattern(MONEY, f.prepared)) out.push(strength('Gives a budget.'));
        return out;
      },
      goodText: 'The relevant limits are stated.',
      notApplicableText: 'No limits such as length or budget are needed for this task.'
    },
    {
      id: 'structure',
      label: 'Structure',
      description: 'How is the prompt laid out? Shown for information; layout and length never change the score.',
      alwaysRelevant: false,
      strengths: function (ctx) {
        const f = ctx.features;
        const out = [];
        if (f.hasList) out.push(strength('Lists the requirements as separate points.'));
        else if (f.lineCount >= 2) out.push(strength('Uses line breaks to separate the parts of the request.'));
        if (/```/.test(f.text)) out.push(strength('Puts code in a code block.'));
        return out;
      },
      goodText: 'The prompt is well organised.',
      notApplicableText: 'Paragraphs and lists work equally well, so the layout does not affect the score.'
    },
    {
      id: 'ambiguity',
      label: 'Ambiguity',
      description: 'Is the wording precise, without vague terms that could be read several ways?',
      alwaysRelevant: true,
      strengths: function (ctx, own) {
        const f = ctx.features;
        return own.length === 0 && f.vagueTerms.length === 0 && !f.danglingReference && f.wordCount >= 3
          ? [strength('Uses precise wording without vague terms.')] : [];
      },
      goodText: 'The wording is precise.'
    },
    {
      id: 'languageConsistency',
      label: 'Language Consistency',
      description: 'For prompts that mix languages, is it clear which language the answer should be in?',
      alwaysRelevant: false,
      strengths: function (ctx) {
        if (ctx.features.responseLanguageSpecified) return [strength('States the language for the answer.')];
        if (fromSystemOnly(ctx, 'responseLanguageSpecified')) return [strength('Your system prompt sets the answer language.', null, 'system')];
        return [];
      },
      goodText: 'The answer language is clear.',
      notApplicableText: 'The prompt uses one language, so the reply language is clear.'
    }
  ];

  const STATUS = {
    strong: { label: 'Strong', rank: 4 },
    good: { label: 'Good', rank: 3 },
    'needs-improvement': { label: 'Needs improvement', rank: 2 },
    weak: { label: 'Weak', rank: 1 },
    'not-applicable': { label: 'Not needed', rank: null }
  };

  return { LIST: LIST, IDS: LIST.map(function (d) { return d.id; }), STATUS: STATUS };
});
