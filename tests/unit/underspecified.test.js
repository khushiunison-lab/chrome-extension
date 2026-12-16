/* Scoring of vague, moderately detailed and highly detailed prompts. */
const US = PromptCraft.require('scorer');
const US_PV = PromptCraft.require('promptValidity');
const US_VM = PromptCraft.require('popupViewModel');
function usScore(p, system) { return US.evaluate({ userPrompt: p, systemPrompt: system || '' }).score.score; }
function usIds(p, system) { return US.evaluate({ userPrompt: p, systemPrompt: system || '' }).score.deductions.map(function (d) { return d.ruleId; }); }
const US_OPEN = ['U-OPEN-GOAL', 'U-OPEN-SCOPE', 'U-OPEN-CONTEXT', 'U-OPEN-OUTPUT', 'U-NO-SUBJECT'];
function usOpen(p, system) { return usIds(p, system).filter(function (i) { return US_OPEN.indexOf(i) !== -1; }); }
function inRange(p, min, max) {
  const s = usScore(p);
  if (s < min || s > max) throw new Error('score ' + s + ', expected ' + min + '-' + max + ' [' + usIds(p).join(' ') + ']');
}

/* Names a topic but not the goal, the part of it, the reader or the result. */
const US_VAGUE = ['Tell me about dogs', 'Tell me about history', 'Talk about climate change', 'Give me some info on climate change',
  'Write about dogs', 'Write something about AI.', 'Describe space', 'Discuss politics', 'I want to know about cars', 'List things about Japan',
  'What about dogs?', 'Can you tell me about dogs?', 'Please tell me about machine learning', 'Write some stuff about marketing etc',
  'Help me with my business', 'Suggest some books', 'Recommend a movie', 'Share information about yoga',
  'Tell me about dogs and cats and birds', 'Write about 300 words on AI', 'AI ke baare mein batao', 'कुत्तों के बारे में बताओ', 'કૂતરા વિશે જણાવો'];
/* Does not even name a topic. */
const US_EMPTY = ['Write something', 'Make it better', 'Tell me something', 'Give me tips', 'Give me ideas', 'Explain this', 'Summarize'];
const US_MODERATE = ['Tell me about the health problems of German Shepherds', 'Tell me about the history of jazz for beginners',
  'Tell me about dogs: their history, main breeds and basic care', 'Explain machine learning.', 'Write an email for job.',
  'Create a calculator using Python.', 'Suggest some books about stoicism'];
const US_DETAILED = [
  'Tell me about the health problems of senior German Shepherds: list the 5 most common ones with symptoms and prevention, for a first-time owner.',
  'Tell me about dogs: cover their history, main breeds and basic care in about 300 words for primary school children.',
  'I am choosing between Next.js and Remix for a personal blog with about 50 posts. Compare them on build speed, hosting cost and ease of learning in a table, then recommend one.',
  "Suggest 5 science fiction novels for a 14-year-old who liked Ender's Game. For each, give the author and a two-sentence reason.",
  'Write a 500-word introduction to AI for small business owners, covering chatbots, forecasting and cost, in a friendly tone with headings.',
  'I have an interview on Monday. Tell me about the STAR method with two examples for a project manager role, in under 300 words.',
  'Help me with my bakery business: I sell bread in a small town and want 20% more weekday customers in 3 months. Give me a 5-step plan as a table with cost and expected effect.'];

/* Fixed before the rules existed; not to be used for tuning. */
const US_HELD_OUT = [
  ['Tell me about space', 0, 69], ['Give me information about Python', 0, 79], ['Write about football', 0, 69], ['Say something about love', 0, 69],
  ['Could you tell me something about the Roman Empire?', 0, 69], ['I need help with marketing', 0, 69], ['Give me advice', 0, 59],
  ['Tell me about coffee brewing methods for beginners in a short table', 85, 100],
  ['Tell me about the causes of the French Revolution', 70, 89],
  ['Discuss the ethical risks of facial recognition in public spaces, in 400 words, for a law student.', 85, 100],
  ['What should I pack for a 3-day hiking trip in Norway in October?', 85, 100],
  ['Describe the water cycle to a class 5 student in 5 simple steps.', 85, 100]
];

describe('scoring: vague prompts', function () {
  US_VAGUE.forEach(function (p) { it('below 70: ' + JSON.stringify(p), function () { inRange(p, 0, 69); }); });
  US_EMPTY.forEach(function (p) { it('no topic, below 60: ' + JSON.stringify(p), function () { inRange(p, 0, 59); }); });
  it('each missing detail is reported once, in its own dimension, with a suggestion', function () {
    const r = US.evaluate({ userPrompt: 'Tell me about dogs' }).score;
    expect(r.deductions.map(function (d) { return d.dimension; }).sort()).toEqual(['context', 'objective', 'outputFormat', 'specificity']);
    r.deductions.forEach(function (d) { expect(d.suggestion.length).toBeGreaterThan(10); });
  });
  it('a prompt without a topic scores lower than the same prompt with one', function () {
    expect(usScore('Write something')).toBeLessThan(usScore('Write something about AI.'));
    expect(usScore('Tell me something')).toBeLessThan(usScore('Tell me about dogs'));
  });
});

describe('scoring: moderately detailed prompts', function () {
  US_MODERATE.forEach(function (p) { it('70–89: ' + JSON.stringify(p), function () { inRange(p, 70, 89); }); });
});

describe('scoring: highly detailed prompts', function () {
  US_DETAILED.forEach(function (p) { it('85–100: ' + JSON.stringify(p), function () { inRange(p, 85, 100); }); });
});

describe('scoring: held-out vague, moderate and detailed prompts', function () {
  US_HELD_OUT.forEach(function (c) { it(c[1] + '–' + c[2] + ': ' + JSON.stringify(c[0]), function () { inRange(c[0], c[1], c[2]); }); });
});

describe('scoring: rewards detail, not length', function () {
  it('every real detail added to an open request raises the score', function () {
    const steps = ['Tell me about dogs', 'Tell me about the health problems of dogs', 'Tell me about the health problems of dogs, for a first-time owner',
      'Tell me about the health problems of dogs, for a first-time owner, as a table'].map(function (p) { return usScore(p); });
    for (let i = 1; i < steps.length; i++) expect(steps[i]).toBeGreaterThan(steps[i - 1]);
  });
  it('padding does not raise the score', function () {
    expect(usScore('Tell me about dogs. I really like them and I have been thinking about them all day long, they are so nice and everybody likes them.'))
      .toBeLessThanOrEqual(usScore('Tell me about dogs') + 2);
    expect(usScore('Hi there, could you please kindly tell me about dogs? Thank you so much!')).toBeLessThanOrEqual(usScore('Tell me about dogs') + 2);
  });
  it('background from the system prompt counts', function () {
    expect(usScore('Tell me about dogs', 'You are a tutor for beginner students. Answer in bullet points.')).toBeGreaterThan(usScore('Tell me about dogs'));
  });
  it('clear questions and tasks that name what they want are not affected', function () {
    ['What is the capital of France?', 'Who wrote Hamlet?', 'What is DNA?', 'How do vaccines work?', 'How do I center a div in CSS?', 'Explain machine learning.',
      'Give me 5 tips for better sleep', 'List 10 healthy breakfast ideas.', 'Compare Python and Java for backend development', 'Write a poem about rain.',
      'What do you think about adding a cache in front of this API?', 'Describe the causes of World War I.', 'Summarize the book Atomic Habits in 5 bullet points.',
      'Give me feedback on this text: The sea is calm tonight.', 'Help me with this code: ```print(1``` It throws a SyntaxError.',
      'You are a customer support agent for Acme. Always answer politely. Never share internal information.'
    ].forEach(function (p) { expect([p, usOpen(p)]).toEqual([p, []]); });
  });
});

describe('scoring: quality stays separate from validity', function () {
  it('vague prompts score low but are still Valid', function () {
    US_VAGUE.concat(['Write something', 'Make it better', 'Summarize']).forEach(function (p) { expect([p, US_VM.analyze(p, '').validity.label]).toEqual([p, 'Valid']); });
  });
  it('the validity labels are Valid and Invalid only', function () {
    expect(US_VM.analyze('You are a helpful assistant.', '').validity.label).toBe('Valid');
    expect(US_VM.analyze('asdfghjkl', '').validity.label).toBe('Invalid');
    expect(US_PV.check('Tell me about dogs').status).toBe('weak');
  });
  it('Improve asks for the missing details instead of calling an open request "already good"', function () {
    ['What about dogs?', 'I want to know about cars', 'List things about Japan'].forEach(function (p) {
      const r = US_VM.improve(p, '').improvement;
      expect(r.status).toBe('needs-clarification');
      expect(r.missing.length).toBeGreaterThan(0);
    });
  });
  it('all 12 dimensions are still reported', function () {
    expect(US_VM.analyze('Tell me about dogs', '').dimensions.length).toBe(12);
  });
});
