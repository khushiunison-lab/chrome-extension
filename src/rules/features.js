/*
 * Feature extraction: turns a prompt into a flat set of deterministic signals
 * (booleans, counts, matched terms) that rules read. Computed once per prompt.
 * Works for English, Hindi, Gujarati and romanized/mixed prompts.
 */
PromptCraft.define('features', function (require) {
  'use strict';
  const t = require('textUtils');
  const L = require('lexicon');

  const CONTENT_NOUNS = '(code|text|paragraph|passage|article|essay|document|doc|file|data|dataset|email|e-mail|mail|message|letter|sentence|sentences|content|report|paper|story|poem|table|spreadsheet|csv|chart|image|error|function|script|program|query|equation|problem|question|snippet|resume|cv|notes|transcript|video|book chapter|chapter|draft|post|response|output|log|logs|list|answer|summary|topic|concept|word|words|phrase)';
  // "my"/"the" only count as a reference after an editing verb ("fix my code"),
  // not in creation requests ("write my resume").
  const REF_DETERMINERS = '(this|these|the following|the above|the attached|the given|the provided|attached|below|following)';
  const REF_VERBS = '(summari[sz]e|translate|fix|explain|rewrite|improve|check|review|analy[sz]e|solve|correct|edit|proofread|debug|shorten|paraphrase|rephrase|simplify|convert|format|refactor|optimi[sz]e|reply to|respond to|answer|expand|evaluate|grade|critique|test|describe|read|use|continue)';

  const DANGLING_PATTERNS = [
    new RegExp('\\b' + REF_DETERMINERS + '\\s+(\\S+\\s+)?' + CONTENT_NOUNS + '\\b(?!\\s+(of|about|on|called|named|titled|by|for|that|which|where|in which|related))', 'i'),
    new RegExp('\\b' + REF_VERBS + '\\s+(this|it|that|these|them|the above|the following|below)\\b(?=\\s*$|\\s*[.!?:;,]|\\s+(into|to|in|for|and|please|so|as|from|using|with|better|more|properly|correctly|again))', 'i'),
    new RegExp('\\b' + REF_VERBS + '\\s+(my|the|our)\\s+(\\S+\\s+)?' + CONTENT_NOUNS + '\\b(?!\\s+(of|about|on|called|named|titled|by|for|that|which|related))', 'i'),
    /\bmy\s+(code|program|script|function|query|app|website)\s+(is|isn't|is not|doesn't|does not|keeps|won't|gives|throws|fails|crashes)\b/i,
    /^(this|it|that)\s+(is|isn't|is not|doesn't|does not)\s+(working|correct|right|clear)/i,
    /(इसे|इसको|इसका)\s/, /(यह|इस)\s+(कोड|टेक्स्ट|पैराग्राफ|लेख|ईमेल|प्रश्न|सवाल|डेटा|कहानी|कविता|निबंध)/,
    /(આને|આનો|આનું|આની)(\s|$)/, /આ\s+(કોડ|લખાણ|ફકરો|ફકરા|લેખ|ઇમેલ|પ્રશ્ન|સવાલ|ડેટા|વાર્તા|કવિતા|નિબંધ)/,
    /\b(ise|isko|iska|isse)\b/i, /\b(ye|yeh|is|aa)\s+(code|text|paragraph|email|data|question|sawal|lekh)\b/i
  ];

  /*
   * "Write an article … Format the article": the second noun is what the
   * prompt asks to create, not missing material. The longer a prompt is, the
   * more often it refers back like this.
   */
  const CREATED = '\\b(?:write|create|build|make|draft|design|generate|develop|prepare|compose|produce|plan)\\b[^.!?]*?\\b(?:an?|one|new|\\d[\\d,]*)[\\s-]+(?:[^\\s.!?]+\\s+){0,5}?';
  const BACK_REFERENCE = new RegExp('\\b' + REF_VERBS + '\\s+(?:(it|them)\\b|the\\s+(?:\\S+\\s+)?' + CONTENT_NOUNS + '\\b)', 'gi');

  /* "I started the studio in 2019 … a page that tells this story": the prompt has told it already. */
  const TOLD = new RegExp('(?<!\\b' + REF_VERBS + '\\s)\\bthis (?:story|topic|concept)\\b', 'gi');

  function withoutBackReferences(p) {
    const own = p.replace(TOLD, function (m, at) {
      return (p.slice(0, at).match(/[^.!?\n]{15,}[.!?\n]/g) || []).length >= 2 ? ' ' : m;
    });
    return own.replace(BACK_REFERENCE, function (m, verb, pronoun, noun, at) {
      const name = pronoun ? '[a-z]+' : t.escapeRegExp(String(noun || '').replace(/s$/i, ''));
      return new RegExp(CREATED + name + '\\b', 'i').test(own.slice(0, at)) ? ' ' : m;
    });
  }

  const ERROR_DETAIL = /(error|exception)\s*:|traceback|stack ?trace|expected|instead of|instead it|but (it|i) (get|got|gets|returns?|shows?|prints?|says)|returns? |throws?|outputs? |the message|error message|error says|says\s|segmentation fault|undefined is not|cannot read|is not defined|syntaxerror|typeerror|valueerror|nullpointer|status code|\d{3} error|\b[a-z]+(error|exception)\b/i;

  function matchesAnyPattern(text, patterns) {
    return t.testAnyPattern(patterns, text);
  }

  /** Does the prompt carry the material it works on (pasted text, code, quote, list)? */
  function attachedContent(raw) {
    const text = t.normalize(raw);
    if (/```/.test(text)) return { present: true, kind: 'code-block' };
    if (/"[^"\n]{2,}"|«[^»]{2,}»|“[^”]{2,}”/.test(text)) return { present: true, kind: 'quote' };
    if (/(^|\s)'[^'\n]{2,}'(?=$|[\s.,!?:;])/.test(text)) return { present: true, kind: 'quote' };
    // "Do X: <content>" (ignore times like 10:30 and labels with nothing after)
    const colon = text.match(/(^|[^\d]):(?!\d)\s*([\s\S]+)$/);
    if (colon && t.wordCount(colon[2]) >= 1 && !/^\/\//.test(colon[2])) return { present: true, kind: 'after-colon' };
    const lines = t.lines(text);
    if (lines.length >= 2 && t.wordCount(lines.slice(1).join(' ')) >= 3) return { present: true, kind: 'multi-line' };
    if (codeLike(text)) return { present: true, kind: 'inline-code' };
    if ((text.match(/-?\d+(\.\d+)?/g) || []).length >= 4) return { present: true, kind: 'numbers' };
    return { present: false, kind: null };
  }

  function codeLike(text) {
    const symbols = (text.match(/[{};]|=>|==|!=|\(\)|\bdef\s+\w+\(|\bfunction\s*\w*\(|\bconsole\.log|\bprint\(|\breturn\s|#include|\bimport\s+\w+|\bpublic\s+static/g) || []).length;
    return symbols >= 3;
  }

  function hasMathExpression(text) {
    return /\d\s*[-+*/^×÷=<>]\s*\(?\s*([\d.]|[a-z](?![a-z]))/i.test(text) ||
      /\b\d*[a-z]\s*(\^|\*\*)\s*\d/i.test(text) || /[a-z]\s*[²³]/i.test(text) ||
      /\b\d+[a-z]\b\s*[-+=]/i.test(text) || /[=]\s*-?\d/.test(text) ||
      /√|∫|∑|π|\bsin\s*\(|\bcos\s*\(|\blog\s*\(|\bdx\b|\bd\/dx\b|\blim\b/.test(text);
  }

  // Gujarati attaches case endings to nouns ("લેખનો" = of the article).
  const GU_SUFFIXES = ['માંથી', 'માં', 'નો', 'ની', 'નું', 'ના', 'ને', 'થી', 'એ'];

  function stripGujaratiSuffix(tok) {
    if (!/[\u0A80-\u0AFF]/.test(tok)) return tok;
    for (let i = 0; i < GU_SUFFIXES.length; i++) {
      const s = t.fold(GU_SUFFIXES[i]);
      if (tok.length > s.length + 1 && tok.endsWith(s)) return tok.slice(0, -s.length);
    }
    return tok;
  }

  /** Tokens that are not stopwords, action verbs or the given ignore terms. */
  function contentWords(prepared, ignoreTerms) {
    const ignore = L.STOPWORDS.concat(L.ACTION_VERBS, ignoreTerms || []);
    return t.words(prepared).filter(function (tok) {
      if (/^\d+$/.test(tok)) return false;
      const base = stripGujaratiSuffix(tok);
      for (let i = 0; i < ignore.length; i++) {
        if (t.tokenMatchesTerm(tok, ignore[i]) || t.tokenMatchesTerm(base, ignore[i])) return false;
      }
      return true;
    });
  }

  function extract(rawText) {
    const text = t.normalize(rawText);
    const p = t.prepare(text);
    const tokens = t.words(p);
    const lines = t.lines(text);
    const firstWord = tokens[0] || '';
    const attached = attachedContent(text);

    const isQuestion = /[?？]\s*$/.test(text) || /\?/.test(text) ||
      (L.QUESTION_START.indexOf(firstWord) !== -1 && tokens.length > 1) ||
      t.hasAnyTerm(p, L.QUESTION_ANYWHERE);

    const vagueTerms = t.findTerms(p, L.VAGUE);
    // "end with a short summary" limits one part, not the whole answer.
    const whole = p.replace(L.PART_LENGTH_PATTERN, ' ');
    const shortHits = t.findTerms(whole, L.SHORT_WORDS);
    const longHits = t.findTerms(whole, L.LONG_WORDS);

    const references = matchesAnyPattern(withoutBackReferences(p), DANGLING_PATTERNS);

    return {
      text: text,
      prepared: p,
      wordCount: tokens.length,
      charCount: text.length,
      lineCount: lines.length,
      sentenceCount: t.sentences(text).length,
      firstWord: firstWord,
      isEmpty: tokens.length === 0,
      isQuestion: isQuestion,
      hasActionVerb: t.hasAnyTerm(p, L.ACTION_VERBS),
      hasAudience: t.hasAnyTerm(p, L.AUDIENCE) || matchesAnyPattern(p, L.AUDIENCE_PATTERNS),
      hasLevel: t.hasAnyTerm(p, L.LEVEL),
      hasTone: t.hasAnyTerm(p, L.TONE),
      hasLength: t.hasAnyTerm(p, L.LENGTH) || matchesAnyPattern(p, L.LENGTH_PATTERNS),
      hasOutputFormat: t.hasAnyTerm(p, L.FORMAT),
      hasConstraint: t.hasAnyTerm(p, L.CONSTRAINT),
      mentionsExamples: t.hasAnyTerm(p, L.EXAMPLE_MENTION),
      hasContextCue: t.hasAnyTerm(p, L.CONTEXT_CUES),
      hasList: lines.filter(function (l) { return /^(\d+[.)]|[-*•])\s+/.test(l); }).length >= 2,
      hasProgrammingLanguage: t.hasAnyTerm(p, L.PROGRAMMING_LANGUAGES) || matchesAnyPattern(p, L.PROGRAMMING_LANGUAGE_PATTERNS),
      hasCodeBlock: /```/.test(text) || codeLike(text),
      hasMathExpression: hasMathExpression(text),
      hasTimeframe: t.hasAnyTerm(p, L.TIMEFRAME) || matchesAnyPattern(p, L.TIMEFRAME_PATTERNS),
      responseLanguageSpecified: matchesAnyPattern(p, L.RESPONSE_LANGUAGE_PATTERNS),
      hasAttachedContent: attached.present,
      attachedKind: attached.kind,
      referencesContent: references,
      danglingReference: references && !attached.present,
      hasErrorDetail: t.testPattern(ERROR_DETAIL, p),
      vagueTerms: vagueTerms,
      lengthConflict: shortHits.length > 0 && longHits.length > 0 ? { short: shortHits, long: longHits } : null
    };
  }

  return {
    extract: extract,
    contentWords: contentWords,
    attachedContent: attachedContent,
    hasMathExpression: hasMathExpression
  };
});
