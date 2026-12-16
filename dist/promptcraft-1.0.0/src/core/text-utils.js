/*
 * Shared, dependency-free text helpers used by every engine stage.
 * Pure functions only: no DOM, no network, no Chrome APIs.
 */
PromptCraft.define('textUtils', function () {
  'use strict';

  /** Normalise line endings and trim trailing spaces; keeps paragraph breaks. */
  function normalize(text) {
    if (typeof text !== 'string') return '';
    return stripSpaceBeforeNewlines(text.replace(/\r\n?/g, '\n'))
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  /*
   * Same result as text.replace(/[ \t\u00a0]+\n/g, '\n'), in linear time: that
   * RegExp is quadratic on a long run of spaces that is not followed by a newline.
   */
  function stripSpaceBeforeNewlines(text) {
    const parts = text.split('\n');
    for (let i = 0; i < parts.length - 1; i++) {
      const line = parts[i];
      let end = line.length;
      while (end > 0) {
        const c = line.charCodeAt(end - 1);
        if (c !== 0x20 && c !== 0x09 && c !== 0xa0) break;
        end--;
      }
      if (end !== line.length) parts[i] = line.slice(0, end);
    }
    return parts.join('\n');
  }

  /** Collapse all whitespace to single spaces (for matching, not for output). */
  function collapse(text) {
    return normalize(text).replace(/\s+/g, ' ');
  }

  /** Lowercased word tokens; keeps letters (with combining marks, e.g. Devanagari) from any script, digits, ', +, # (C++, C#). */
  function words(text) {
    const matches = collapse(text).toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}'+#.-]*/gu);
    if (!matches) return [];
    // strip trailing punctuation that the token pattern allowed inside words
    return matches.map(function (w) { return w.replace(/[.'-]+$/, ''); }).filter(Boolean);
  }

  function wordCount(text) {
    return words(text).length;
  }

  /** Split into sentences on . ! ? and line breaks; ignores empty fragments. */
  function sentences(text) {
    return normalize(text)
      .split(/(?<=[.!?。！？])\s+|\n+/u)
      .map(function (s) { return s.trim(); })
      .filter(Boolean);
  }

  /** Non-empty lines. */
  function lines(text) {
    return normalize(text).split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
  }

  /** Escape a literal string for use in a RegExp. */
  function escapeRegExp(s) {
    return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  /**
   * Whole-word / whole-phrase test, case-insensitive. Works for multi-word phrases
   * and for terms containing symbols such as "c++" or "c#".
   */
  const phrasePatterns = new Map();
  const collapsedLower = [];

  /* Both caches hold pure results: compiling a Unicode RegExp and collapsing a long text are costly. */
  function phrasePattern(phrase) {
    let pattern = phrasePatterns.get(phrase);
    if (!pattern) {
      pattern = new RegExp('(^|[^\\p{L}\\p{M}\\p{N}])' + escapeRegExp(phrase.toLowerCase()) + '(?=$|[^\\p{L}\\p{M}\\p{N}])', 'u');
      phrasePatterns.set(phrase, pattern);
    }
    return pattern;
  }

  function collapseLower(text) {
    for (let i = 0; i < collapsedLower.length; i++) {
      if (collapsedLower[i][0] === text) return collapsedLower[i][1];
    }
    const c = collapse(text).toLowerCase();
    collapsedLower.unshift([text, c]);
    if (collapsedLower.length > 4) collapsedLower.pop();
    return c;
  }

  function containsPhrase(text, phrase) {
    return phrasePattern(phrase).test(collapseLower(text));
  }

  /** Return the phrases from the list that occur in the text. */
  function findPhrases(text, phrases) {
    return phrases.filter(function (p) { return containsPhrase(text, p); });
  }

  /**
   * Fold text for matching only (never for output): lowercase, NFC, unify curly
   * quotes, and remove spelling variation common in Hindi/Gujarati typing
   * (nukta, chandrabindu vs anusvara, long vs short i/u vowel signs).
   */
  /*
   * fold() is pure, but it is called many times with the same input: every
   * lexicon term once per word of a long prompt, and the same long text from
   * several modules. Results are cached: lexicon terms (a fixed, finite set)
   * permanently, long texts in a small most-recent buffer.
   */
  const SHORT_FOLD_MAX = 64;
  const foldedShort = new Map();
  const foldedLong = [];

  function fold(text) {
    const s = String(text == null ? '' : text);
    if (s.length <= SHORT_FOLD_MAX) {
      let f = foldedShort.get(s);
      if (f === undefined) {
        f = foldUncached(s);
        if (foldedShort.size < 20000) foldedShort.set(s, f);
      }
      return f;
    }
    for (let i = 0; i < foldedLong.length; i++) {
      if (foldedLong[i][0] === s) return foldedLong[i][1];
    }
    const f = foldUncached(s);
    foldedLong.unshift([s, f]);
    if (foldedLong.length > 8) foldedLong.pop();
    return f;
  }

  /*
   * Many patterns start with \d+ and take quadratic time on a very long run of
   * digits. No number in a real request needs more than 40 digits to be
   * recognised, so for matching only the first 40 are kept.
   */
  const LONG_DIGITS = /(\d{40})\d+/g;

  function foldUncached(text) {
    return String(text)
      .replace(LONG_DIGITS, '$1')
      .normalize('NFC')
      .toLowerCase()
      .replace(/़/g, '')                 // Devanagari nukta
      .replace(/ँ/g, 'ं')           // chandrabindu -> anusvara
      .replace(/ई/g, 'इ').replace(/ी/g, 'ि')   // ई ी -> इ ि
      .replace(/ऊ/g, 'उ').replace(/ू/g, 'ु')   // ऊ ू -> उ ु
      .replace(/ઈ/g, 'ઇ').replace(/ી/g, 'િ')   // Gujarati ઈ ી -> ઇ િ
      .replace(/ઊ/g, 'ઉ').replace(/ૂ/g, 'ુ')   // Gujarati ઊ ૂ -> ઉ ુ
      .replace(/[‘’]/g, "'")
      .replace(/[“”]/g, '"')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /** The Indic part of fold() only: safe to apply to RegExp sources (no lowercasing). */
  function foldIndic(s) {
    return String(s)
      .replace(/\u093C/g, '').replace(/\u0901/g, '\u0902')
      .replace(/\u0908/g, '\u0907').replace(/\u0940/g, '\u093F')
      .replace(/\u090A/g, '\u0909').replace(/\u0942/g, '\u0941')
      .replace(/\u0A88/g, '\u0A87').replace(/\u0AC0/g, '\u0ABF')
      .replace(/\u0A8A/g, '\u0A89').replace(/\u0AC2/g, '\u0AC1');
  }

  const patternCache = new Map();

  /**
   * Test a hand-written RegExp against a prepared (folded) text. Indic letters in
   * the pattern are folded the same way as the text, so patterns can be written
   * with normal spelling (e.g. "हिंदी में").
   */
  function testPattern(re, prepared) {
    const key = re.source + '/' + re.flags;
    let folded = patternCache.get(key);
    if (!folded) {
      folded = new RegExp(foldIndic(re.source), re.flags.replace('g', ''));
      patternCache.set(key, folded);
    }
    return folded.test(prepared);
  }

  function testAnyPattern(patterns, prepared) {
    for (let i = 0; i < patterns.length; i++) {
      if (testPattern(patterns[i], prepared)) return true;
    }
    return false;
  }

  /** Prepared (folded) form of a text, to be passed to hasTerm / findTerms. */
  function prepare(text) {
    return fold(normalize(text));
  }

  const BOUNDARY = '[^\\p{L}\\p{M}\\p{N}]';
  const termCache = new Map();

  /**
   * Compile a lexicon term. "word" matches the whole word or phrase only;
   * "stem*" matches any word starting with the stem (inflections, attached
   * postpositions such as Gujarati "ગુજરાતીમાં").
   */
  function termRegExp(term) {
    let re = termCache.get(term);
    if (re) return re;
    let t = fold(term);
    const prefix = t.endsWith('*');
    if (prefix) t = t.slice(0, -1);
    const body = escapeRegExp(t).replace(/ /g, '\\s+');
    re = new RegExp('(?:^|' + BOUNDARY + ')' + body + (prefix ? '' : '(?=$|' + BOUNDARY + ')'), 'u');
    termCache.set(term, re);
    return re;
  }

  /** True when a prepared text contains the term (see termRegExp). */
  function hasTerm(prepared, term) {
    return termRegExp(term).test(prepared);
  }

  function hasAnyTerm(prepared, terms) {
    for (let i = 0; i < terms.length; i++) {
      if (hasTerm(prepared, terms[i])) return true;
    }
    return false;
  }

  function findTerms(prepared, terms) {
    return terms.filter(function (term) { return hasTerm(prepared, term); });
  }

  /** True when a single folded token matches a term (exact or stem*). */
  function tokenMatchesTerm(token, term) {
    const t = fold(term);
    return t.endsWith('*') ? token.startsWith(t.slice(0, -1)) : token === t;
  }

  function capitalizeFirst(s) {
    if (!s) return s;
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  function clamp(n, min, max) {
    return Math.min(max, Math.max(min, n));
  }

  return {
    normalize: normalize,
    collapse: collapse,
    words: words,
    wordCount: wordCount,
    sentences: sentences,
    lines: lines,
    escapeRegExp: escapeRegExp,
    containsPhrase: containsPhrase,
    findPhrases: findPhrases,
    fold: fold,
    prepare: prepare,
    hasTerm: hasTerm,
    hasAnyTerm: hasAnyTerm,
    findTerms: findTerms,
    tokenMatchesTerm: tokenMatchesTerm,
    foldIndic: foldIndic,
    testPattern: testPattern,
    testAnyPattern: testAnyPattern,
    capitalizeFirst: capitalizeFirst,
    clamp: clamp
  };
});
