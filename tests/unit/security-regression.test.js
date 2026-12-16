/*
 * Security regression tests for the audit of 2026-12-16 (findings 1-3).
 * The time limits are far above normal run time (milliseconds) and far below
 * the freezes that were measured (seconds to minutes).
 */
(function () {
  'use strict';
  const VM = PromptCraft.require('popupViewModel');
  const scorer = PromptCraft.require('scorer');
  const features = PromptCraft.require('features');
  const protect = PromptCraft.require('improveProtect');
  const corrector = PromptCraft.require('improveCorrector');
  const LIMIT_MS = 1500;

  function fill(unit, n) { return unit.repeat(Math.ceil(n / unit.length)).slice(0, n); }
  function ms(fn) { const t = Date.now(); fn(); return Date.now() - t; }

  describe('security: long digit runs do not freeze the engine (finding 1)', function () {
    [1000, 1500, 2000, 20000].forEach(function (n) {
      it(n + ' digits: score and Improve are fast', function () {
        expect(ms(function () { scorer.evaluate({ userPrompt: fill('1', n), systemPrompt: '' }); })).toBeLessThan(LIMIT_MS);
        expect(ms(function () { VM.improve(fill('1', n), ''); })).toBeLessThan(LIMIT_MS);
      });
    });
    const text = function (before, unit, after) { return before + fill(unit, 20000 - before.length - after.length) + after; };
    [
      ['digits inside a sentence', text('Write a story about ', '7', ' and a dog')],
      ['a digit followed by spaces', text('Write 1', ' ', 'x')],
      ['a range followed by spaces', text('Write 1 -', ' ', 'x')],
      ['digits separated by spaces', text('Write ', '1 ', 'x')],
      ['digit runs just under the cap', text('Write ', '1234567890123456789012345678901234567890 ', 'x')],
      ['digits with commas', text('Write ', '1,', 'x')],
      ['a decimal number', text('3.', '1415926535', '')]
    ].forEach(function (c) {
      it('20,000 characters, ' + c[0] + ': fast', function () {
        expect(ms(function () { VM.improve(c[1], ''); })).toBeLessThan(LIMIT_MS);
      });
    });
    it('the system prompt is covered too', function () {
      expect(ms(function () { VM.improve('Write a poem about rain', fill('9', 20000)); })).toBeLessThan(LIMIT_MS);
    });
    it('still recognises every normal length request', function () {
      ['in 500 words', 'in 5 sentences', 'in 3-5 bullet points', 'in 3 to 5 steps', 'in 3 - 5 lines', 'in 100 200 words', 'give 10 tips', '150words',
        'a 2 page report', 'in 5   to   10   points', 'with 3to5 examples', '1000000 characters', 'in 3- words', 'in 007 slides', 'in 10 MINUTES'].forEach(function (s) {
        expect(s + ': ' + features.extract('Tell me about dogs ' + s).hasLength).toBe(s + ': true');
      });
    });
    it('still ignores numbers that are not a length', function () {
      ['in 500 wordsmiths', 'since 1999', 'room 12 b', 'on 5 dogs', '5 to the words'].forEach(function (s) {
        expect(s + ': ' + features.extract('Tell me about dogs ' + s).hasLength).toBe(s + ': false');
      });
    });
    it('a long number is shown exactly as typed', function () {
      const p = 'Write a story about the number ' + fill('1234567890', 60) + ' for children';
      expect(VM.improve(p, '').improvement.original).toBe(p);
      expect(VM.improve(p, '').improvement.improved).toContain(fill('1234567890', 60));
    });
  });

  describe('security: words that are also object members (finding 2)', function () {
    const NAMES = ['constructor', '__proto__', 'toString', 'valueOf', 'hasOwnProperty', 'isPrototypeOf', 'propertyIsEnumerable', 'toLocaleString',
      '__defineGetter__', '__defineSetter__', '__lookupGetter__', '__lookupSetter__', 'prototype'];
    const BAD = /native code|\[object|function Object|undefined/;
    NAMES.concat(NAMES.map(function (n) { return n.toLowerCase(); }), ['Constructor', 'CONSTRUCTOR']).forEach(function (name) {
      it('"' + name + '" is kept and never replaced by an inherited value', function () {
        ['Write a JavaScript class and explain ' + name + ' with an example', 'explain ' + name, name,
          'i want explain of the typos in ' + name + ', give me a example', 'wirte a javascript exmaple of ' + name + ' for my freind',
          'explian ' + name + ' in java', name + ' kya hai mujhe samjhao', 'muje ' + name + ' samjhao'].forEach(function (p) {
          const r = VM.improve(p, '').improvement;
          const out = r.improved + ' ' + r.changes.join(' ') + ' ' + r.missing.map(function (m) { return m.text + m.placeholder; }).join(' ');
          if (BAD.test(out)) throw new Error(p + ' -> ' + out);
          if (r.status !== 'invalid' && r.improved.toLowerCase().indexOf(name.toLowerCase()) === -1) throw new Error('lost the word: ' + p + ' -> ' + r.improved);
        });
      });
    });
    it('the reported prompts now give the right text', function () {
      expect(VM.improve('i want explain of the typos in constructor, give me a example', '').improvement.improved).toContain('typos in constructor, give me an example');
      expect(VM.improve('Write a JavaScript class with a constructor that takes a name', '').improvement.improved).toContain('constructor that takes a name');
    });
    it('spelling next to "constructor" is still corrected', function () {
      const c = corrector.correct('explian the constructor in javascript with exmaple');
      expect(c.text).toBe('Explain the constructor in JavaScript with example');
    });
    it('context-dependent spellings still work', function () {
      expect(corrector.correct('colud you explain the sun').text).toBe('Could you explain the sun');
      expect(corrector.correct('write an eassy about dogs').text).toBe('Write an essay about dogs');
    });
    it('Object.prototype is not changed by any of this', function () {
      VM.improve('explain __proto__ and constructor.prototype.polluted = 1', '');
      expect(({}).polluted).toBe(undefined);
    });
  });

  describe('security: the file-name pattern is fast and still protects file names (finding 3)', function () {
    ['a.', 'a-', 'www.', 'ab-cd.', 'a.b-', '-', '-a', 'a_.', 'longname'].forEach(function (u) {
      it('19,000 characters of "' + u + '": fast', function () {
        expect(ms(function () { protect.spans('Write about ' + fill(u, 19000) + '! x'); })).toBeLessThan(LIMIT_MS);
      });
    });
    const isProtected = function (text, part) {
      const at = text.indexOf(part);
      return protect.spans(text).some(function (s) { return s[0] <= at && s[1] >= at + part.length; });
    };
    ['index.js', 'README.md', 'my-file.test.js', 'app.module.component.spec.ts', 'jquery-3.7.1.min.js', 'archive.tar.gz', 'Report_Final-v2.docx', 'data.2026.12.16.csv',
      'a.b.c.d.e.f.g.h.json', 'package-lock.json', 'DATA.CSV', 'x.c', '/usr/local/lib/node.js', './src/app.py', '../config/settings.yaml', '~/notes/todo.txt', 'C:\\work\\plan.xlsx',
      fill('long-name-', 120) + 'x.json', fill('z', 200) + '.pdf'].forEach(function (name) {
      it('protects ' + name.slice(0, 60), function () {
        expect(isProtected('Please opne ' + name + ' and sumarise it', name)).toBe(true);
      });
    });
    it('protects the file name at the end of a relative path', function () {
      expect(isProtected('Please opne src/components/Button.tsx and sumarise it', 'Button.tsx')).toBe(true);
    });
    it('calls are still protected, and long dotted names before a bracket are fast', function () {
      ['print(x)', 'a.b.c(d(1), 2)', 'document.querySelector("p")', 'console.log()'].forEach(function (s) {
        expect(isProtected('Please explian ' + s + ' to me', s)).toBe(true);
      });
      expect(ms(function () { protect.spans(fill('a.', 19000) + 'b (x'); })).toBeLessThan(LIMIT_MS);
    });
    it('does not protect ordinary words', function () {
      expect(protect.spans('Write about dogs and well-known cats. Then stop.')).toEqual([]);
    });
  });
})();
