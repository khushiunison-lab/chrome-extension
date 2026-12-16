/* Prompt Validity Checker: a separate check from the Accuracy Score. */
const PV = PromptCraft.require('promptValidity');
const PV_SCORER = PromptCraft.require('scorer');
const PV_VM = PromptCraft.require('popupViewModel');
const PV_INDIC = /[ऀ-ॿ઀-૿]/;

function pvStatus(p, system) { return PV.check({ userPrompt: p, systemPrompt: system || '' }).status; }

const PV_CASES = {
  // Short, simple or missing optional details, but a clear task: valid.
  valid: [
    'Explain AI.', 'Write a Python program.', 'Summarize this paragraph.', 'What is DNA?', 'Fix my code',
    'Translate to French', 'Write a poem', 'Explain MVVM', 'Calculate 15% of 2400', '2+2',
    'I want to learn Python', 'Bug: login button does nothing',
    'My function returns the wrong value when the list is empty',
    'A cat sitting on the moon, oil painting',
    '```\nfor i in range(3): print(i)\n```',
    'Write a 300-word blog post for beginners explaining how neural networks learn, with two examples and a summary table.',
    'Create a REST API in Node.js with Express that supports CRUD for a todo list, validates input, and returns JSON errors.',
    'Write an SQL query to find the top 5 customers by revenue in 2024',
    'Compare TCP and UDP in a table', 'Write a haiku about rhythm and strengths',
    'मुझे पायथन सिखाओ', 'ગુજરાતીમાં ઈમેલ લખો', 'AI ke baare mein batao', 'python mein list kaise banate hai'
  ],
  // An understandable task with vague or insufficient instructions: valid but weak.
  weak: [
    'Write something about AI.', 'Write something', 'Explain this', 'Make it better', 'Tell me about dogs',
    'Summarize', 'Write some stuff about marketing etc', 'Next.js vs Remix for a blog'
  ],
  // No meaningful or identifiable task: invalid.
  invalid: [
    '', '   ', '???', '...', '!!!! @@@', 'asdfghjkl', 'qwerty zxcvb', 'sdkfj sdlkfj weoiru', 'fjdk explain lol',
    'hello', 'hi', 'ok', 'thanks', 'test', 'help', 'Can you help me?', 'blah blah blah', 'lorem ipsum', '12345',
    'AI', 'dog', 'Photosynthesis in plants', 'machine learning', 'मशीन'
  ]
};

describe('validity: classification', function () {
  Object.keys(PV_CASES).forEach(function (expected) {
    PV_CASES[expected].forEach(function (p) {
      it(expected + ' ← ' + JSON.stringify(p), function () { expect(pvStatus(p)).toBe(expected); });
    });
  });
  it('does not judge a language it cannot read', function () {
    expect(pvStatus('这是什么')).toBe('unchecked');
  });
});

/* Written before the checker was run on them; reported as-is. */
const PV_HELD_OUT = [
  ['Describe the causes of World War I.', 'valid'],
  ['Generate 5 interview questions for a junior data analyst role', 'valid'],
  ['Refactor this function to use async/await', 'valid'],
  ['How do I reverse a linked list in Java?', 'valid'],
  ['Write an email to my manager asking for leave on Friday', 'valid'],
  ['Give me some info on climate change', 'weak'],
  ['Create something interesting', 'weak'],
  ['zzzzzz', 'invalid'],
  ['hmm ok', 'invalid'],
  ['jkjkjk lkjhg', 'invalid'],
  [':) :) :)', 'invalid'],
  ['Blockchain', 'invalid']
];

describe('validity: held-out prompts', function () {
  PV_HELD_OUT.forEach(function (c) {
    it(c[1] + ' ← ' + JSON.stringify(c[0]), function () { expect(pvStatus(c[0])).toBe(c[1]); });
  });
});

describe('validity: explanations', function () {
  it('an invalid prompt explains why and suggests what to write', function () {
    ['???', 'asdfghjkl', 'hello', 'AI', '12345'].forEach(function (p) {
      const v = PV.check(p);
      expect(v.reason.length).toBeGreaterThan(10);
      expect(v.issues.length).toBeGreaterThan(0);
      expect(v.suggestions.length).toBeGreaterThan(0);
      expect(v.canImprove).toBe(false);
    });
  });
  it('a weak prompt lists what is missing and how to improve it', function () {
    const v = PV.check('Write something about AI.');
    expect(v.issues.map(function (i) { return i.code; })).toContain('vague-request');
    expect(v.suggestions.length).toBeGreaterThan(0);
    expect(v.canImprove).toBe(true);
  });
  it('a valid prompt reports no issues', function () {
    const v = PV.check('Explain AI.');
    expect(v.issues).toEqual([]);
    expect(v.canImprove).toBe(true);
  });
  it('interface text is English; the user\'s words are only in quote fields', function () {
    ['मशीन', 'machine learning', 'asdfghjkl', 'Write something about AI.', 'ગુજરાતી'].forEach(function (p) {
      const v = PV.check(p);
      const texts = [v.reason].concat(v.suggestions, v.issues.map(function (i) { return i.text; }));
      texts.forEach(function (s) { expect(PV_INDIC.test(s)).toBe(false); });
    });
  });
});

describe('validity: separate from the Accuracy Score', function () {
  const SAMPLE = PV_CASES.valid.concat(PV_CASES.weak, PV_CASES.invalid).filter(function (p) { return p.trim(); });
  it('adding the validity check leaves every score unchanged', function () {
    SAMPLE.forEach(function (p) {
      const v = PV_VM.analyze(p, '');
      const e = PV_SCORER.evaluate({ userPrompt: p, systemPrompt: '' }).score;
      expect(v.score).toBe(e.score);
      expect(v.band.id).toBe(e.band.id);
      expect(Boolean(v.validity)).toBe(true);
    });
  });
  it('the validity result carries no score', function () {
    const v = PV.check('Explain AI.');
    expect('score' in v).toBe(false);
  });
  it('a high score does not make a vague prompt valid, and a low score does not make a clear task invalid', function () {
    const VAGUE_BUT_HIGH = 'Tell me about the health problems of dogs, for a first-time owner';
    expect(PV_SCORER.evaluate({ userPrompt: VAGUE_BUT_HIGH }).score.score).toBeGreaterThanOrEqual(80);
    expect(pvStatus(VAGUE_BUT_HIGH)).toBe('weak');
    expect(PV_SCORER.evaluate({ userPrompt: 'Tell me about dogs' }).score.score).toBeLessThan(70);   // was 95 before the U-OPEN-* rules
    expect(pvStatus('Tell me about dogs')).toBe('weak');
    expect(PV_SCORER.evaluate({ userPrompt: 'Summarize this paragraph.' }).score.score).toBeLessThan(60);
    expect(pvStatus('Summarize this paragraph.')).toBe('valid');
  });
  it('only the User Prompt is judged: the System Prompt never changes validity', function () {
    expect(pvStatus('Explain AI.', 'asdfgh qwerty')).toBe('valid');
    expect(pvStatus('asdfghjkl', 'You are a tutor. Explain AI in detail to beginners.')).toBe('invalid');
  });
});

describe('validity: Improve respects validity', function () {
  it('an invalid prompt gets no improved prompt, only an explanation', function () {
    ['???', 'asdfghjkl', 'hello', 'AI', 'fjdk explain lol'].forEach(function (p) {
      const r = PV_VM.improve(p, '');
      expect(r.improvement.status).toBe('invalid');
      expect(r.improvement.improved).toBe('');
      expect(r.improvement.canCopy).toBe(false);
      expect(r.improvement.canUse).toBe(false);
      expect(r.improvement.missing.length).toBeGreaterThan(0);
      expect(r.analysis.validity.status).toBe('invalid');
    });
  });
  it('a weak prompt can still be improved', function () {
    const r = PV_VM.improve('Write something about AI.', '');
    expect(r.analysis.validity.status).toBe('weak');
    expect(r.improvement.status === 'improved' || r.improvement.status === 'needs-input').toBe(true);
    expect(r.improvement.improved.length).toBeGreaterThan(0);
  });
});
