PromptCraft.define('rules.category.coding', function (require) {
  'use strict';
  const H = require('ruleHelpers');
  const t = require('textUtils');

  const EXISTING_CODE = [
    /\b(fix|debug|review|optimi[sz]e|refactor|explain|improve|correct|check|convert|translate|port|rewrite|document|test|speed up|comment)\s+(my|this|the|following|attached|below|given|our)\s+(\S+\s+)?(code|function|script|program|query|class|method|snippet|component)\b/,
    /\bmy\s+(\S+\s+)?(code|program|script|function|query)\b/,
    /\b(debug|refactor)\b/,
    /\b(this|the following|below|attached|given)\s+(\S+\s+)?(code|function|script|snippet|query|program)\b/,
    /(मेरा|मेरे|इस|यह)\s+(कोड|प्रोग्राम)/, /(મારો|મારા|આ)\s+(કોડ|પ્રોગ્રામ)/,
    /\b(mera|ye|yeh|is|maro|mara|aa)\s+(code|program)\b/,
    // asking for "the corrected code" means the code already exists
    /\b(corrected|fixed)\s+code\b/, /सुधरा हुआ कोड/, /સુધારેલો કોડ/, /\bsudharelo code\b/
  ];
  const PROBLEM = [
    'error', 'errors', 'bug', 'bugs', 'not working', "doesn't work", 'does not work', "isn't working",
    'is not working', 'crash*', 'fails', 'failing', 'exception', 'broken', 'wrong output', 'blank page',
    'not running', "won't run", "doesn't run", 'not compiling', 'issue',
    'not load', 'not loading', "won't load", "doesn't load", 'not opening', "won't open", 'is down', 'freezes', 'freezing',
    'काम नहीं', 'एरर', 'त्रुटि', 'કામ નથી', 'એરર', 'ભૂલ', 'kaam nahi', 'kam nathi', 'chal nahi'
  ];
  /*
   * "Include error handling" / "handle errors" is a requirement for new code,
   * not a report of a bug. Only those phrases are removed before checking.
   */
  const HANDLING = /\b(error|errors|exception|exceptions)[- ]handling\b|\bhandl(e|es|ing)\s+(?:\w+\s+){0,4}(error|errors|exception|exceptions|issues|crash(es)?)\b|\b(error|exception) (messages?|checks?)\b/g;
  function buildsErrorHandling(ctx) {
    // "Exit with code 1 when any URL fails" says what to build, not what is broken.
    const rest = ctx.prepared.replace(HANDLING, ' ').replace(/\b(?:when|if)\s+(?:any|an?|one|every|all)\s+[^.!?\n]*?\b(?:fails|crashes|errors?|exception|is down|is broken)\b/gi, ' ');
    return rest !== ctx.prepared && !t.hasAnyTerm(rest, PROBLEM);
  }

  const REQUIREMENT_CUES = [
    'with', 'that', 'which', 'should', 'must', 'support*', 'feature*', 'include*', 'handle*', 'where',
    'so that', 'allow*', 'takes', 'accepts', 'returns', 'given', 'when', 'requirements',
    'जो', 'जिसमें', 'वाला', 'वाली', 'જે', 'જેમાં', 'વાળું', 'વાળી', 'jo', 'jisme', 'wala', 'wali', 'jema'
  ];

  /* Pasted code (a ``` block) is existing code: its language is visible in it. */
  function refersToExistingCode(ctx) { return /```/.test(ctx.prepared) || H.anyPattern(ctx.prepared, EXISTING_CODE); }

  return [
    {
      id: 'CODE-LANGUAGE',
      scope: 'category',
      categories: ['coding'],
      dimension: 'specificity',
      severity: 'medium',
      description: 'A request to write new code does not name the programming language or tech stack.',
      appliesTo: function (ctx) { return H.isCreation(ctx) && !refersToExistingCode(ctx); },
      detect: function (ctx) { return !ctx.satisfied('hasProgrammingLanguage'); },
      message: 'No programming language or tech stack is specified.',
      suggestion: 'Name the language and any framework or version (for example "Python 3", "React with TypeScript").',
      missing: 'programming language'
    },
    {
      id: 'CODE-REQUIREMENTS',
      scope: 'category',
      categories: ['coding'],
      dimension: 'specificity',
      severity: 'medium',
      description: 'A short request to build a program lists no features, inputs/outputs or behaviour.',
      appliesTo: function (ctx) { return H.isCreation(ctx) && !refersToExistingCode(ctx); },
      detect: function (ctx) {
        const f = ctx.features;
        return f.wordCount <= 12 && !f.hasList && !f.hasAttachedContent && !ctx.has(REQUIREMENT_CUES);
      },
      message: 'The program’s features and expected behaviour are not described.',
      suggestion: 'List the features, the inputs and outputs, and how errors or edge cases should be handled.',
      missing: 'functional requirements',
      supersedes: ['U-TOO-SHORT']
    },
    {
      id: 'CODE-SNIPPET-MISSING',
      scope: 'category',
      categories: ['coding'],
      applyWhenSecondary: true,
      dimension: 'content',
      severity: 'high',
      description: 'The prompt asks to work on existing code (fix, explain, review, convert) but the code is not included.',
      appliesTo: refersToExistingCode,
      detect: function (ctx) { return !ctx.features.hasCodeBlock && !ctx.features.hasAttachedContent; },
      message: 'The code you want help with is not included.',
      suggestion: 'Paste the relevant code, ideally in a code block (```), and say which language it is.',
      missing: 'source code',
      // when the code itself is missing, asking separately for the data schema is redundant
      supersedes: ['U-DANGLING-REFERENCE', 'U-TOO-SHORT', 'DATA-DATASET']
    },
    {
      id: 'CODE-ERROR-DETAILS',
      scope: 'category',
      categories: ['coding'],
      applyWhenSecondary: true,
      dimension: 'context',
      severity: 'medium',
      description: 'A bug or error is mentioned without the error message or the expected vs actual behaviour.',
      appliesTo: function (ctx) { return ctx.has(PROBLEM) && !buildsErrorHandling(ctx); },
      detect: function (ctx) { return !ctx.features.hasErrorDetail; },
      message: 'The error or wrong behaviour is not described.',
      suggestion: 'Include the exact error message and what you expected to happen versus what actually happens.',
      missing: 'error message / expected behaviour'
    }
  ];
});
