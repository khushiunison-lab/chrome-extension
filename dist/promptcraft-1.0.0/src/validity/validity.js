/*
 * Prompt Validity Checker: is the User Prompt a usable instruction at all?
 *
 *   check({ userPrompt, systemPrompt }, { analysis? }) -> Validity   (pure, offline)
 *
 * Validity is a separate check from the Accuracy Score (scorer.js). It never
 * reads or changes the score; it answers one question: does the input contain
 * a meaningful, identifiable task?
 *
 *   valid      a clear task, even if short or missing optional details
 *              ("Explain AI.", "Write a Python program.", "Summarize this paragraph.")
 *   weak       an understandable task with vague or insufficient instructions
 *              ("Write something about AI.", "Explain this", "Summarize")
 *   invalid    no identifiable task: empty, only symbols, gibberish, a greeting
 *              or filler ("hi", "test"), or a bare topic with no request ("AI")
 *   unchecked  written in a language the rules cannot read, so not judged
 *
 * Only the user's own prompt is examined. AI responses are never evaluated.
 * Issue `text` is English interface text; the user's own words are in `quote`.
 */
PromptCraft.define('promptValidity', function (require) {
  'use strict';
  const t = require('textUtils');
  const L = require('lexicon');
  const features = require('features');
  const analyzer = require('analyzer');
  const vague = require('improve.strategy.vague_request');

  const STATUS = {
    valid: { label: 'Valid', tone: 'great' },
    weak: { label: 'Valid but Weak', tone: 'warn' },
    invalid: { label: 'Invalid', tone: 'bad' },
    unchecked: { label: 'Not checked', tone: 'muted' }
  };

  /* Words that carry no task on their own: greetings, acknowledgements, test input, placeholder text. */
  const FILLER = new Set(('hi hii hiii hello helo hey heya yo hola namaste ok okay okk k kk test testing tested ' +
    'thanks thank thx ty tysm welcome yes no yeah yea yep nope nah sure hmm hmmm hm umm um uh lol lmao rofl haha hahaha ' +
    'hehe blah bla lorem ipsum dolor sit amet foo bar baz qux xyz abc asdf null undefined nan random whatever idk ' +
    'nothing something anything stuff things good nice cool great fine wow oh ah please pls plz help').split(' '));
  /* Small words that only frame a request ("can you … me"). */
  const FRAME = new Set(('a an the i me my we us our you your u can could would will shall should may might do does ' +
    'did is am are be to for of on in at it this that these those and or but with just some any want need wanna ' +
    'gonna let lets let\'s').split(' '));
  /* Common lower-case abbreviations that have no vowels (so they are not mistaken for gibberish). */
  const ABBREVIATIONS = new Set(('html css sql php xml pdf csv tsv svg png jpg gif mp3 mp4 npm pnpm cpp hr crm kpi ' +
    'rpg mvc mvvm mvp cdn dns ssh scp ftp sftp http https www url cli gcc jvm jdk sdk tcp mfa bst dfs bfs dp ' +
    'lstm nlp cnn rnn gpt llm llms ml dl crud rest grpc tls ssl xss csrf vpn lan wan wlan pwm bms ctc cv ' +
    'btw fyi tbh smth msg pls plz thx nth gst tds pf ppt xls xlsx docx rtl ltr hvac rpm gdpr html5 css3').split(' '));
  const KEYBOARD = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm', '1234567890'];
  const VOWEL = /[aeiouy]/;
  /* Letters in a script the rules cannot read (anything but Latin, Devanagari and Gujarati). */
  const UNREADABLE_SCRIPT = /(?![\p{Script=Latin}\p{Script=Devanagari}\p{Script=Gujarati}])\p{L}/u;

  /* Five keys in a row ("asdfg", "lkjhg"), or a well-known four-key mash at the start ("asdf…").
     Four-key runs alone also occur in real words ("liberty" contains "erty"). */
  function hasKeyboardRun(tok) {
    if (/^(?:qwer|asdf|zxcv|hjkl|fdsa|rewq|vcxz|lkjh)/.test(tok)) return true;
    for (let r = 0; r < KEYBOARD.length; r++) {
      const rows = [KEYBOARD[r], KEYBOARD[r].split('').reverse().join('')];
      for (let k = 0; k < 2; k++) {
        for (let j = 0; j + 5 <= rows[k].length; j++) {
          if (tok.indexOf(rows[k].slice(j, j + 5)) !== -1) return true;
        }
      }
    }
    return false;
  }

  /**
   * 'strong' (certainly not a word), 'weak' (probably not a word), or null.
   * Only Latin-letter tokens are judged; Hindi/Gujarati script and numbers are never gibberish.
   */
  function gibberish(tok, original) {
    if (!/^[a-z]+$/.test(tok) || ABBREVIATIONS.has(tok)) return null;
    if (original && original === original.toUpperCase() && original.length <= 6) return null;   // "MVVM", "SOLID"
    if (/(.)\1{3,}/.test(tok)) return 'strong';                          // "aaaa", "hhhhh"
    if (tok.length >= 4 && hasKeyboardRun(tok)) return 'strong';         // "asdfgh", "qwerty"
    if (tok.length >= 5 && !VOWEL.test(tok)) return 'strong';            // "sdkfj", "zxcvb"
    if (/[^aeiouy\d]{6,}/.test(tok)) return 'strong';                    // six consonants in a row
    if (tok.length === 4 && !VOWEL.test(tok)) return 'weak';             // "fjdk" (could be an abbreviation)
    return null;
  }

  function originalTokens(text) {
    return (String(text).match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}'+#.-]*/gu) || []).map(function (w) { return w.replace(/[.'-]+$/, ''); });
  }

  function isActionVerb(tok) { return t.hasAnyTerm(tok, L.ACTION_VERBS); }

  function result(status, reason, issues, suggestions, extra) {
    (issues || []).forEach(function (i) { if (!i.quote) i.quote = []; });
    return Object.assign({
      status: status,
      label: STATUS[status].label,
      tone: STATUS[status].tone,
      reason: reason,
      issues: issues || [],
      suggestions: suggestions || [],
      canImprove: status === 'valid' || status === 'weak'
    }, extra || {});
  }

  const START_WITH_ACTION = 'Write one clear instruction that says what you want, for example "Explain…", "Write…", "Summarize…" or "Compare…".';
  const ADD_SUBJECT = 'Say what the task is about: the topic, text, code or data to work on.';

  /**
   * @param {{userPrompt: string, systemPrompt?: string}|string} input
   * @param {{analysis?: object}} [options] reuse an analyzer result instead of recomputing it
   */
  function check(input, options) {
    const userPrompt = typeof input === 'string' ? input : (input && input.userPrompt) || '';
    const systemPrompt = (input && typeof input === 'object' && input.systemPrompt) || '';
    const text = String(userPrompt).trim();

    if (!text) {
      return result('invalid', 'The prompt is empty.', [{ code: 'empty', text: 'No text was entered.' }], [START_WITH_ACTION]);
    }

    const f = features.extract(text);
    if (f.isEmpty) {
      return result('invalid', 'The prompt contains only symbols or punctuation, so there is no task to identify.',
        [{ code: 'no-words', text: 'No words or numbers were found, only symbols.', quote: [text.slice(0, 20)] }],
        [START_WITH_ACTION]);
    }

    // A bare calculation ("2+2", "15*4") is a task in itself.
    if (f.hasMathExpression && !/\p{L}/u.test(text)) {
      return result('valid', 'The prompt is a calculation to work out.', [], []);
    }

    const analysis = (options && options.analysis) || analyzer.analyze({ userPrompt: userPrompt, systemPrompt: systemPrompt });
    const lang = analysis.language || {};
    if (lang.primary === 'other' && UNREADABLE_SCRIPT.test(text)) {
      return result('unchecked', 'This prompt is in a language PromptCraft cannot read, so its validity was not checked.', [], []);
    }

    const ruleIds = [];
    analysis.dimensions.forEach(function (d) {
      d.problems.concat(d.missingEssential, d.missingOptional).forEach(function (i) { ruleIds.push(i.ruleId); });
    });
    const has = function (id) { return ruleIds.indexOf(id) !== -1; };

    const tokens = t.words(f.prepared);
    const originals = originalTokens(text);
    const content = [];        // words that could carry the subject of the task
    const unknown = [];        // of those, words that are not recognisable as words
    let verbs = 0;             // real action verbs ("explain"), not filler such as "help" or "test"
    tokens.forEach(function (tok, i) {
      if (FILLER.has(tok) || FRAME.has(tok)) return;
      if (isActionVerb(tok)) { verbs++; return; }
      content.push(tok);
      if (gibberish(tok, originals[i])) unknown.push(originals[i] || tok);
    });
    const onlyNumbers = tokens.every(function (tok) { return /^[\d.,]+$/.test(tok); });

    // ---- Invalid: nothing identifiable to do ----
    if (onlyNumbers && !f.hasMathExpression) {
      return result('invalid', 'The prompt contains only numbers, with no instruction about what to do with them.',
        [{ code: 'only-numbers', text: 'No instruction was found, only numbers.', quote: [text.slice(0, 30)] }],
        [START_WITH_ACTION, 'For a calculation, write the full expression or say what to calculate.']);
    }
    // All of the subject words are unrecognisable, or most of them with no instruction at all.
    const mostlyUnknown = content.length >= 2 && verbs === 0 && unknown.length * 3 >= content.length * 2;
    if (content.length > 0 && (unknown.length === content.length || mostlyUnknown) && !f.hasCodeBlock && !f.hasAttachedContent) {
      return result('invalid', 'The prompt is made of characters that do not form recognisable words, so no task can be identified.',
        [{ code: 'gibberish', text: 'These characters are not recognisable as words.', quote: unknown.slice(0, 5) }],
        [START_WITH_ACTION, 'Check that the text was typed or pasted correctly.']);
    }
    if (content.length === 0 && verbs === 0 && !f.hasAttachedContent) {
      const helpOnly = /\bhelp\b/.test(f.prepared);
      return result('invalid', helpOnly ? 'The prompt asks for help but does not say with what.'
        : 'The prompt is a greeting, filler or test text and does not ask for anything.',
        [{ code: 'no-task', text: 'No request or instruction was found.' }],
        [START_WITH_ACTION, ADD_SUBJECT]);
    }
    if (has('U-NO-TASK') && f.wordCount <= 3) {
      return result('invalid', 'The prompt names a topic but does not say what you want done with it.',
        [{ code: 'topic-only', text: 'Only a topic was given, with no action or question.', quote: [text.slice(0, 40)] }],
        [START_WITH_ACTION, 'Ask a question about the topic or say what to produce (an explanation, a list, a summary…).']);
    }

    // ---- Valid but weak: a task is there, but the instruction is vague ----
    const issues = [];
    const suggestions = [];
    const add = function (code, issue, quote, suggestion) {
      issues.push({ code: code, text: issue, quote: quote || [] });
      if (suggestion && suggestions.indexOf(suggestion) === -1) suggestions.push(suggestion);
    };

    const englishish = lang.primary === 'en' || lang.primary === 'other';
    const v = englishish ? vague.parse({ en: true, attachment: null, instruction: text }) : null;
    if (v) {
      if (v.topic) {
        add('vague-request', 'The request is vague: it does not say what kind of content you want.', [v.vague],
          'Say exactly what to produce (for example an article, a list, a short explanation or a summary).');
      } else {
        add('no-subject', 'The request does not say what it is about.', [text.slice(0, 40)], ADD_SUBJECT);
      }
      add('missing-detail', 'Audience, length and format are not given.', null,
        'Add who it is for, how long it should be and how it should be presented.');
    }
    if (has('U-VAGUE-TERMS') && !v) {
      add('vague-terms', 'Uses vague wording that does not say exactly what you want.', (f.vagueTerms || []).slice(0, 4),
        'Replace vague words with the specific thing you mean.');
    }
    if (content.length === 0 && verbs === 1 && tokens.length === 1 && !f.hasAttachedContent && !v) {
      add('no-subject', 'The prompt is a single action word and does not say what to apply it to.', null, ADD_SUBJECT);
    }
    if (has('U-NO-TASK') && f.wordCount > 3) {
      add('implied-task', 'The task is implied but not stated: there is no clear action or question.', null, START_WITH_ACTION);
    }
    if (unknown.length && unknown.length < content.length) {
      add('unrecognised-words', 'Some words were not recognised.', unknown.slice(0, 5),
        'Check the spelling, or explain any abbreviation.');
    }

    if (issues.length) {
      return result('weak', 'The task is understandable, but the instruction is too vague to get a focused answer.', issues, suggestions);
    }
    return result('valid', 'The prompt contains a clear, identifiable task.', [], []);
  }

  return { check: check, STATUS: STATUS, gibberish: gibberish };
});
