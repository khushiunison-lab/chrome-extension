describe('core/namespace', function () {
  it('exposes a frozen PromptCraft global with a version', function () {
    expect(typeof PromptCraft).toBe('object');
    expect(Object.isFrozen(PromptCraft)).toBe(true);
    expect(PromptCraft.VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('registers modules and returns frozen exports', function () {
    const mod = PromptCraft.define('test.sample', function () { return { answer: 42 }; });
    expect(mod.answer).toBe(42);
    expect(Object.isFrozen(mod)).toBe(true);
    expect(PromptCraft.require('test.sample').answer).toBe(42);
    expect(PromptCraft.has('test.sample')).toBe(true);
  });

  it('passes require to factories so modules can depend on earlier ones', function () {
    const mod = PromptCraft.define('test.dependent', function (require) {
      return { doubled: require('test.sample').answer * 2 };
    });
    expect(mod.doubled).toBe(84);
  });

  it('rejects duplicate definitions', function () {
    expect(function () { PromptCraft.define('test.sample', function () { return {}; }); }).toThrow(/already defined/);
  });

  it('throws a helpful error for modules that are not loaded', function () {
    expect(function () { PromptCraft.require('does.not.exist'); }).toThrow(/not loaded/);
  });

  it('rejects invalid arguments', function () {
    expect(function () { PromptCraft.define('', function () {}); }).toThrow(/non-empty/);
    expect(function () { PromptCraft.define('x.bad', null); }).toThrow(/must be a function/);
  });

  it('has the textUtils module loaded from engine-files.json', function () {
    expect(PromptCraft.list()).toContain('textUtils');
  });
});

describe('core/text-utils', function () {
  const t = PromptCraft.require('textUtils');

  it('normalizes line endings, trailing spaces and extra blank lines', function () {
    expect(t.normalize('  a  \r\nb\r\n\r\n\r\n\r\nc  ')).toBe('a\nb\n\nc');
    expect(t.normalize(null)).toBe('');
  });

  it('tokenizes words including C++ and C# style tokens', function () {
    expect(t.words('Write a C++ and C# program.')).toEqual(['write', 'a', 'c++', 'and', 'c#', 'program']);
  });

  it('tokenizes non-Latin scripts', function () {
    expect(t.wordCount('मशीन लर्निंग समझाइए')).toBe(3);
    expect(t.wordCount('Explique el aprendizaje automático')).toBe(4);
  });

  it('splits sentences on punctuation and new lines', function () {
    expect(t.sentences('Explain ML. Keep it short!\nUse examples?')).toEqual(['Explain ML.', 'Keep it short!', 'Use examples?']);
  });

  it('matches whole phrases only', function () {
    expect(t.containsPhrase('Create a calculator using Python.', 'python')).toBe(true);
    expect(t.containsPhrase('Write in Pythonic style', 'python')).toBe(false);
    expect(t.containsPhrase('I love C++ a lot', 'c++')).toBe(true);
    expect(t.containsPhrase('machine   learning basics', 'machine learning')).toBe(true);
  });

  it('finds the listed phrases present in text', function () {
    expect(t.findPhrases('sort a list in javascript', ['python', 'javascript', 'sort'])).toEqual(['javascript', 'sort']);
  });

  it('clamps numbers', function () {
    expect(t.clamp(120, 0, 100)).toBe(100);
    expect(t.clamp(-5, 0, 100)).toBe(0);
  });
});

describe('core/text-utils (scripts with combining marks)', function () {
  const t = PromptCraft.require('textUtils');
  it('keeps Hindi words whole when matching phrases', function () {
    expect(t.containsPhrase('मशीन लर्निंग समझाइए', 'लर्निंग')).toBe(true);
    expect(t.containsPhrase('मशीन लर्निंग समझाइए', 'लर्न')).toBe(false);
  });
});
