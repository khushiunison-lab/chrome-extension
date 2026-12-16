/* Phase 8 release review: regressions for the bugs found, and a held-out prompt set. */
const RIMP = PromptCraft.require('improver');
const RSC = PromptCraft.require('scorer');
const RVM = PromptCraft.require('popupViewModel');

function rimp(p, sys) { return RIMP.improve({ userPrompt: p, systemPrompt: sys || '' }); }
function rcat(p) { return RSC.evaluate({ userPrompt: p }).analysis.category.primary; }

describe('release: why-questions are not turned into "Definition of Why …"', function () {
  ['Why does ice float?', 'Why do we have seasons?', 'Explain why leaves change colour in autumn.'].forEach(function (p) {
    it(p, function () {
      const out = rimp(p).improvedPrompt;
      expect(out).notToContain('Definition of Why');
      expect(out).notToContain('Definition of why');
      expect(out).toContain('a short, direct answer;');
    });
  });
  it('"How do vaccines work?" keeps its topic-based points', function () {
    expect(rimp('How do vaccines work?').improvedPrompt).toContain('a definition of vaccines,');
  });
});

describe('release: software fault reports are debugging requests', function () {
  ['Why does my website not load?', 'My app keeps crashing on startup.', 'Our server is down again.'].forEach(function (p) {
    it(p, function () {
      const r = rimp(p);
      expect(r.category.primary).toBe('coding');
      expect(r.strategy).toBe('debugging');
      expect(r.improvedPrompt).notToContain('Definition of');
    });
  });
  it('"Why is my laptop so slow?" stays a general question', function () {
    expect(rcat('Why is my laptop so slow?')).toBe('general_question');
  });
});

describe('release: debugging output is stable when improved again', function () {
  ['Fix this bug: ```for i in range(10) print(i)```', 'Why does my website not load?', 'My app keeps crashing on startup.',
    'Fix my code', 'मेरा कोड ठीक करो', 'મારો કોડ ઠીક કરો', 'mera code theek karo'].forEach(function (p) {
    it(p, function () {
      const once = rimp(p).improvedPrompt;
      expect(rimp(once).improvedPrompt).toBe(once);
      expect(once).notToContain('[programming language]');
    });
  });
  it('a request for new code still asks for the programming language', function () {
    expect(rimp('Write code for a login page.').improvedPrompt).toContain('[programming language]');
  });
  it('pasted code is not asked for its language', function () {
    expect(rimp('Fix this: ```let x = 1; x();```').improvedPrompt).notToContain('[programming language]');
  });
});

describe('release: documentation as a requirement of new code', function () {
  it('a function request that includes a docstring is Coding', function () {
    expect(rcat('Write a Python function named merge_sorted(a, b) that merges two sorted lists. Include type hints, a docstring and three example calls.')).toBe('coding');
    expect(rcat('Write a Python function that adds two numbers and include a docstring.')).toBe('coding');
  });
  it('documentation tasks are still Technical Documentation', function () {
    expect(rcat('Write docstrings for my Python functions.')).toBe('technical_documentation');
    expect(rcat('Write a README for my project.')).toBe('technical_documentation');
  });
});

describe('release: studying for an exam is Education', function () {
  it('exam preparation', function () {
    expect(rcat('Help me understand the causes of World War 1 for my history exam.')).toBe('education');
  });
  it('a research brief is still Research', function () {
    expect(rcat('Research the causes of World War 1.')).toBe('research');
  });
});

describe('release: results without a task cannot be copied or used', function () {
  // A bare topic is an invalid prompt (Prompt Validity Checker): no improved prompt is invented.
  ['photosynthesis', 'machine learning'].forEach(function (p) {
    it(p, function () {
      const v = RVM.improve(p, '').improvement;
      expect(v.status).toBe('invalid');
      expect(v.improved).toBe('');
      expect(v.canCopy).toBe(false);
      expect(v.canUse).toBe(false);
    });
  });
});

/* Held-out set written for the Phase 8 review (one group per prompt type). */
const RELEASE_SET = [
  ['What is the boiling point of water at sea level?', 'general_question', 'already-good'],
  ['Who wrote Pride and Prejudice?', 'general_question', 'already-good'],
  ['Explain the water cycle.', 'education', 'improved'],
  ['Teach me how compound interest works.', 'education', 'improved'],
  ['Help me understand the causes of World War 1 for my history exam.', 'education', null],
  ['Write a JavaScript function that checks if a string is a palindrome.', 'coding', null],
  ['Build a to-do list app in React.', 'coding', 'improved'],
  ['Create a Python script to rename all files in a folder.', 'coding', 'improved'],
  ['Why does my website not load?', 'coding', 'needs-input'],
  ['Fix this bug: ```for i in range(10) print(i)```', 'coding', 'needs-input'],
  ['Draft a follow-up email after a job interview.', 'email', 'improved'],
  ['Write an email.', 'email', 'needs-input'],
  ['Research the effects of social media on teenagers.', 'research', 'improved'],
  ['Compare electric cars and hybrid cars.', 'research', 'improved'],
  ['Analyze this sales data and find trends.', 'data_analysis', 'needs-input'],
  ['What insights can you find in my website traffic data?', 'data_analysis', 'needs-input'],
  ['Make a study schedule for my exams.', 'planning', 'needs-input'],
  ['Help me plan a birthday party.', 'planning', 'needs-input'],
  ['Write a 300-word blog post for small business owners explaining three benefits of using cloud accounting software. Use a friendly, professional tone, include a short introduction, three headed sections and a one-sentence conclusion.', 'writing', 'already-good'],
  ['photosynthesis', null, 'needs-clarification'],
  ['the stock market', null, 'needs-clarification'],
  ['पानी का चक्र समझाइए', 'education', 'improved'],
  ['મકાનમાલિકને ઈમેલ લખો', 'email', 'needs-input'],
  ['mujhe ek study schedule banao', 'planning', 'needs-input']
];
const RELEASE_SYS = 'You are a strict assistant for a law firm. Never use emojis.';
const INDIC_RE = /[ऀ-ॿ઀-૿]/;

describe('release: held-out prompt set', function () {
  RELEASE_SET.forEach(function (c) {
    it(c[0].slice(0, 60), function () {
      const r = rimp(c[0]);
      if (c[1]) expect(r.category.primary).toBe(c[1]);
      if (c[2]) expect(r.status).toBe(c[2]);
      if (r.status !== 'needs-clarification') expect(rimp(r.improvedPrompt).improvedPrompt).toBe(r.improvedPrompt);
      const withSys = rimp(c[0], RELEASE_SYS).improvedPrompt;
      expect(withSys).notToContain('law firm');
      expect(withSys).notToContain('emojis');
      expect(/\b[A-Z]{2,}-[A-Z-]{3,}\b|ruleId|dimension/.test(r.improvedPrompt)).toBe(false);
      expect(INDIC_RE.test(r.improvedPrompt)).toBe(INDIC_RE.test(c[0]));
      expect(RVM.analyze(c[0], '').dimensions.length).toBe(12);
    });
  });
});

describe('release: prompts in an unsupported script are flagged', function () {
  ['机器学习是什么？', 'مرحبا كيف حالك'].forEach(function (p) {
    it(p, function () { expect(RVM.analyze(p, '').languageNote).toContain('not reliable'); });
  });
  ['Explain machine learning.', 'मशीन लर्निंग समझाइए', 'ગુજરાતીમાં ઈમેલ લખો', 'mujhe machine learning samjhao', 'photosynthesis'].forEach(function (p) {
    it('no note for ' + p, function () { expect(RVM.analyze(p, '').languageNote).toBe(''); });
  });
});
