/* Popup view model (Phase 6): the bridge between the engines and the DOM. */
const VM = PromptCraft.require('popupViewModel');
const VSC = PromptCraft.require('scorer');
const VIMP = PromptCraft.require('improver');

const VM_INDIC = /[ऀ-ॿ઀-૿]/;
/* Fields that hold the user's own prompt text (in the prompt's language). */
const USER_FIELDS = ['quote', 'original', 'improved', 'segments', 'placeholder'];

/* Collect every string in a view object except user-content fields. */
function interfaceStrings(obj, out) {
  out = out || [];
  if (typeof obj === 'string') out.push(obj);
  else if (Array.isArray(obj)) obj.forEach(function (x) { interfaceStrings(x, out); });
  else if (obj && typeof obj === 'object') {
    Object.keys(obj).forEach(function (k) { if (USER_FIELDS.indexOf(k) < 0) interfaceStrings(obj[k], out); });
  }
  return out;
}

const VM_PROMPTS = [
  'Explain machine learning.', 'Create a calculator using Python.', 'Write an email.', 'machine learning',
  'What is the capital of France?', 'Fix my code', 'Translate this paragraph.', 'Generate an image.',
  'मशीन लर्निंग समझाइए', 'मुझे पायथन सिखाओ', 'ગુજરાતીમાં ઈમેલ લખો', 'મશીન લર્નિંગ સમજાવો', 'मशीन',
  'mujhe machine learning samjhao', 'python me ek calculator banao'
];

describe('view model: input validation', function () {
  it('rejects an empty or whitespace User Prompt with an action-specific message', function () {
    expect(VM.validate('', '', 'analyze')).toEqual({ field: 'user', message: 'Enter a User Prompt to analyze.' });
    expect(VM.validate('   \n ', '', 'improve')).toEqual({ field: 'user', message: 'Enter a User Prompt to improve.' });
  });
  it('explains that a System Prompt alone is not enough', function () {
    const v = VM.validate('', 'You are a tutor.', 'improve');
    expect(v.field).toBe('user');
    expect(v.message).toContain('only used as background');
  });
  it('rejects over-long prompts', function () {
    expect(VM.validate('a'.repeat(VM.MAX_CHARS + 1), '', 'analyze').message).toContain('too long');
    expect(VM.validate('Explain gravity.', 'a'.repeat(VM.MAX_CHARS + 1), 'analyze').field).toBe('system');
  });
  it('accepts a normal prompt', function () {
    expect(VM.validate('Explain gravity.', '', 'analyze')).toBe(null);
  });
  it('counts words in English', function () {
    expect(VM.wordCountLabel('')).toBe('0 words');
    expect(VM.wordCountLabel('Hello')).toBe('1 word');
    expect(VM.wordCountLabel('मशीन लर्निंग समझाइए')).toBe('3 words');
  });
});

describe('view model: Analyze uses the scoring engine', function () {
  VM_PROMPTS.forEach(function (p) {
    it('matches scorer.evaluate for "' + p + '"', function () {
      const v = VM.analyze(p, '');
      const e = VSC.evaluate({ userPrompt: p, systemPrompt: '' });
      expect(v.score).toBe(e.score.score);
      expect(v.band.label).toBe(e.score.band.label);
      expect(v.explanation).toBe(e.score.explanation);
      expect(v.dimensions.length).toBe(12);
      expect(v.dimensions.map(function (d) { return d.statusLabel; })).toEqual(e.analysis.dimensions.map(function (d) { return d.statusLabel; }));
      expect(v.suggestions.length).toBe(e.score.improvementPriorities.length);
    });
  });
  it('passes the System Prompt to the engine as context', function () {
    const sys = 'You are a tutor for class 6 students.';
    expect(VM.analyze('Explain photosynthesis.', sys).score).toBe(VSC.evaluate({ userPrompt: 'Explain photosynthesis.', systemPrompt: sys }).score.score);
  });
  it('shows the accuracy disclaimer', function () {
    expect(VM.analyze('Explain gravity.', '').disclaimer).toBe('This score rates only how clearly and completely your prompt is written.');
  });
});

describe('view model: Improve uses the improvement engine', function () {
  VM_PROMPTS.forEach(function (p) {
    it('matches improver.improve for "' + p + '"', function () {
      const v = VM.improve(p, '').improvement;
      // An invalid prompt is not sent to the improver at all (see the validity tests).
      if (PromptCraft.require('promptValidity').check(p).status === 'invalid') {
        expect(v.status).toBe('invalid');
        expect(v.improved).toBe('');
        return;
      }
      const e = VIMP.improve({ userPrompt: p, systemPrompt: '' });
      expect(v.improved).toBe(e.improvedPrompt);
      expect(v.status).toBe(e.status);
      expect(v.original).toBe(p);
      expect(v.segments.map(function (s) { return s.text; }).join('')).toBe(e.improvedPrompt);
    });
  });
  it('lists every placeholder as still needed', function () {
    const v = VM.improve('Write an email.', '').improvement;
    const listed = v.missing.map(function (m) { return m.placeholder; }).filter(Boolean);
    VIMP.improve({ userPrompt: 'Write an email.' }).placeholders.forEach(function (p) { expect(listed).toContain(p); });
    expect(v.copyNote).toContain('[placeholders]');
  });
  it('disables "Use as User Prompt" when nothing changed', function () {
    const v = VM.improve('What is the capital of France?', '').improvement;
    expect(v.changed).toBe(false);
    expect(v.canUse).toBe(false);
  });
  it('explains in English, without an improved prompt, that a bare topic has no task', function () {
    ['machine learning', 'मशीन'].forEach(function (p) {
      const v = VM.improve(p, '').improvement;
      expect(v.status).toBe('invalid');
      expect(v.improved).toBe('');
      expect(v.canCopy).toBe(false);
      expect(v.missing[0].text).toContain('Only a topic was given');
    });
  });
});

describe('view model: System Prompt stays separate', function () {
  const SYS = 'You are a patient tutor for class 6 students. Always reply in simple language.';
  ['Explain photosynthesis.', 'Write an email.', 'Create a calculator using Python.', 'मशीन लर्निंग समझाइए'].forEach(function (p) {
    it('never copies the System Prompt into the improved prompt for "' + p + '"', function () {
      const v = VM.improve(p, SYS).improvement;
      expect(v.improved).notToContain('patient tutor');
      expect(v.improved).notToContain('Always reply');
      expect(v.original).toBe(p);
      expect(v.improved).toBe(VIMP.improve({ userPrompt: p, systemPrompt: SYS }).improvedPrompt);
    });
  });
});

describe('view model: all interface text is English', function () {
  VM_PROMPTS.forEach(function (p) {
    it('no Indic script outside the user\'s own text for "' + p + '"', function () {
      const both = VM.improve(p, '');
      const strings = interfaceStrings(both.analysis).concat(interfaceStrings(both.improvement));
      const bad = strings.filter(function (s) { return VM_INDIC.test(s); });
      expect(bad).toEqual([]);
    });
  });
  it('every validation and status message is English', function () {
    const all = interfaceStrings(VM.TEXT).concat(interfaceStrings(VM.IMPROVE_STATUS));
    expect(all.filter(function (s) { return VM_INDIC.test(s); })).toEqual([]);
  });
});

describe('view model: placeholder segments', function () {
  it('splits text into plain and placeholder parts', function () {
    expect(VM.segments('Write to [recipient] about [topic].')).toEqual([
      { text: 'Write to ', placeholder: false }, { text: '[recipient]', placeholder: true },
      { text: ' about ', placeholder: false }, { text: '[topic]', placeholder: true }, { text: '.', placeholder: false }
    ]);
  });
  it('ignores short brackets such as [1] and handles text with none', function () {
    expect(VM.segments('See note [1].')).toEqual([{ text: 'See note [1].', placeholder: false }]);
    expect(VM.segments('')).toEqual([]);
  });
});
