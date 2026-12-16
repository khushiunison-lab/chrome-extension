/* Accuracy Scoring Engine (Phase 4). */
const SCORER = PromptCraft.require('scorer');
const SCFG = PromptCraft.require('scoringConfig');

function sc(user, system) {
  return SCORER.evaluate({ userPrompt: user, systemPrompt: system || '' }).score;
}
function sdim(r, id) { return r.dimensions.filter(function (d) { return d.id === id; })[0]; }

describe('scoring: configuration', function () {
  it('has documented weights for all 12 dimensions that sum to 100', function () {
    const w = SCFG.DEFAULT.weights;
    expect(Object.keys(w).length).toBe(12);
    expect(Object.keys(w).reduce(function (s, k) { return s + w[k]; }, 0)).toBe(100);
  });
  it('default configuration is valid', function () {
    expect(SCFG.validate(SCFG.DEFAULT)).toEqual([]);
  });
  it('rejects invalid weights and non-contiguous ranges', function () {
    expect(SCFG.validate(SCFG.merge({ weights: { clarity: -1 } })).join()).toContain('clarity');
    const gap = SCFG.merge({ ranges: [{ id: 'a', label: 'A', min: 0, max: 40 }, { id: 'b', label: 'B', min: 50, max: 100 }] });
    expect(SCFG.validate(gap).join()).toContain('contiguous');
    expect(function () { SCORER.evaluate({ userPrompt: 'Explain DNS.' }, { config: { weights: { context: 0 } } }); }).toThrow(/Invalid scoring config/);
  });
  it('weights are configurable and change the result', function () {
    const a = SCORER.evaluate({ userPrompt: 'Explain machine learning.' }).score.score;
    const b = SCORER.evaluate({ userPrompt: 'Explain machine learning.' }, { config: { weights: { context: 40 } } }).score.score;
    expect(b).toBeLessThan(a);
  });
  it('score ranges are configurable', function () {
    const r = SCORER.evaluate({ userPrompt: 'Explain machine learning.' }, {
      config: { ranges: [{ id: 'low', label: 'Low', min: 0, max: 79 }, { id: 'high', label: 'High', min: 80, max: 100 }] }
    }).score;
    expect(r.band.label).toBe('Low');
  });
});

describe('scoring: score interpretation boundaries', function () {
  const cases = [[100, 'Excellent'], [90, 'Excellent'], [89, 'Very Good'], [80, 'Very Good'], [79, 'Good'], [70, 'Good'],
    [69, 'Needs Improvement'], [50, 'Needs Improvement'], [49, 'Weak'], [0, 'Weak']];
  cases.forEach(function (c) {
    it(c[0] + ' → ' + c[1], function () { expect(SCORER.bandFor(c[0]).label).toBe(c[1]); });
  });
});

describe('scoring: weighting and normalisation', function () {
  it('applicable weights are normalised to 100% and not-needed dimensions weigh 0', function () {
    ['Explain machine learning.', 'Plan a trip to Goa.', 'Summarize this article.', 'mujhe machine learning samjhao'].forEach(function (p) {
      const r = sc(p);
      const total = r.dimensions.reduce(function (s, d) { return s + d.normalizedWeight; }, 0);
      if (Math.abs(total - 100) > 0.5) throw new Error(p + ': weights sum to ' + total);
      r.dimensions.filter(function (d) { return !d.applicable; }).forEach(function (d) {
        expect(d.normalizedWeight).toBe(0);
        expect(d.score).toBe(null);
        expect(typeof d.excludedReason).toBe('string');
      });
    });
  });
  it('the weighted score equals 100 minus the points lost (fully explained)', function () {
    ['Explain machine learning.', 'Write an email for job.', 'Research artificial intelligence.', 'Write something about stuff etc.'].forEach(function (p) {
      const r = sc(p);
      const lost = r.dimensions.reduce(function (s, d) { return s + d.pointsLost; }, 0);
      if (Math.abs(100 - lost - r.weightedScore) > 1) throw new Error(p + ': 100 - ' + lost + ' != ' + r.weightedScore);
    });
  });
  it('dimensions with issues weigh more than clean ones (severity multiplier)', function () {
    const r = sc('Explain machine learning.');
    expect(sdim(r, 'context').weightMultiplier).toBe(2.5);
    expect(sdim(r, 'specificity').weightMultiplier).toBe(1.5);
    expect(sdim(r, 'clarity').weightMultiplier).toBe(1);
  });
  it('a dimension with an issue always scores below a clean one', function () {
    const r = sc('Create a calculator using Python.');
    expect(sdim(r, 'specificity').score).toBeLessThanOrEqual(70);
    expect(sdim(r, 'clarity').score).toBeGreaterThanOrEqual(75);
  });
});

describe('scoring: no double penalties', function () {
  ['Summarize this article.', 'Fix my code', 'Write an email.', 'Optimize this SQL query for speed.', 'Analyze sales data.'].forEach(function (p) {
    it('each issue is deducted once: "' + p + '"', function () {
      const r = sc(p);
      const ids = r.deductions.map(function (d) { return d.ruleId; });
      expect(ids.filter(function (x, i) { return ids.indexOf(x) === i; }).length).toBe(ids.length);
    });
  });
  it('completeness is not scored again for essentials owned by another dimension', function () {
    const c = sdim(sc('Summarize this article.'), 'completeness');
    expect(c.applicable).toBe(false);
    expect(c.excludedReason).toContain('not deducted twice');
  });
  it('completeness is scored when it owns the gap (missing target language)', function () {
    const c = sdim(sc('Translate this: Good morning everyone'), 'completeness');
    expect(c.applicable).toBe(true);
    expect(c.score).toBeLessThanOrEqual(30);
  });
});

describe('scoring: essential-information ceiling', function () {
  it('one essential gap limits the score to 59', function () {
    const r = sc('Summarize this article.');
    expect(r.score).toBeLessThanOrEqual(59);
    expect(r.ceiling.maxScore).toBe(59);
  });
  it('two essential gaps limit the score to 49', function () {
    const r = sc('इस पैराग्राफ का अनुवाद करें');
    expect(r.ceiling.maxScore).toBe(49);
    expect(r.score).toBeLessThanOrEqual(49);
  });
  it('the ceiling is a limit, not an extra deduction, and is explained', function () {
    const r = sc('Write Python code to analyze sales data from a CSV file.');
    expect(r.score).toBe(Math.min(r.weightedScore, 59));
    if (r.ceiling.applied) expect(r.explanation).toContain('limited to 59');
  });
  it('no ceiling when nothing essential is missing', function () {
    expect(sc('Explain machine learning.').ceiling).toBe(null);
  });
});

describe('scoring: well-written prompts score high', function () {
  [
    'Explain machine learning in simple English for a beginner, with real-life examples.',
    'Write a polite email to my manager asking for two days of leave next week for a family function.',
    'Plan a 3-day trip to Goa for two people on a budget of ₹20,000, as a day-by-day table.',
    'Write a Python function that takes a list of integers and returns the second largest value. Handle lists with fewer than two items by returning None.',
    'Summarize the book Atomic Habits in 5 bullet points.',
    'Generate a watercolor image of a red fox sleeping in the snow at sunrise.',
    'Write a funny 200-word story about a dragon who is afraid of the dark.',
    'Create a calculator application using Python.\nRequirements:\n1. Support addition, subtraction, multiplication, and division.\n2. Accept numerical input from the user.\n3. Display the calculation result clearly.\n4. Handle invalid inputs and division by zero.\n5. Write clean, readable, and well-structured code.',
    'Explain Machine Learning in simple English for a beginner.\nInclude:\n1. Definition of Machine Learning.\n2. How it works.\n3. Main types of Machine Learning.\n4. Real-life examples.\n5. Advantages and limitations.\nUse simple explanations and practical examples.',
    'Write a professional job application email.\nRequirements:\n1. Use a polite and professional tone.\n2. Clearly express interest in the job opportunity.\n3. Briefly introduce the applicant\'s qualifications.\n4. Mention relevant skills.\n5. End with a professional closing.\nKeep the email concise and easy to understand.'
  ].forEach(function (p) {
    it('≥ 90: "' + p.split('\n')[0] + '"', function () {
      const r = sc(p);
      if (r.score < 90) throw new Error('score ' + r.score + ': ' + r.explanation);
      expect(r.band.label).toBe('Excellent');
    });
  });
});

describe('scoring: short but clear prompts are not unfairly penalised', function () {
  ['What is the capital of France?', 'Who wrote Hamlet?', 'Solve 2x + 3 = 7', "Translate 'Good morning' into Hindi.", 'What is 15% of 200?']
    .forEach(function (p) {
      it('≥ 85: "' + p + '"', function () { expect(sc(p).score).toBeGreaterThanOrEqual(85); });
    });
  it('simple questions are not scored on context, output format, constraints or structure', function () {
    const r = sc('What is the capital of France?');
    ['context', 'outputFormat', 'constraints', 'structure', 'instructions'].forEach(function (id) {
      expect(sdim(r, id).applicable).toBe(false);
    });
  });
});

describe('scoring: weak, vague and incomplete prompts', function () {
  it('empty prompt scores 0', function () {
    expect(sc('').score).toBe(0);
    expect(sc('   ').band.label).toBe('Weak');
  });
  it('topic without a task is weak', function () { expect(sc('machine learning').score).toBeLessThan(50); });
  it('vague prompt is below Good', function () { expect(sc('Write something about stuff etc.').score).toBeLessThan(70); });
  [['Fix my code', 59], ['Write an email.', 59], ['Analyze sales data.', 59], ['Generate an image.', 59], ['Solve this equation.', 59], ['Make a plan.', 59]]
    .forEach(function (c) {
      it('incomplete ≤ ' + c[1] + ': "' + c[0] + '"', function () { expect(sc(c[0]).score).toBeLessThanOrEqual(c[1]); });
    });
});

describe('scoring: category-specific expectations', function () {
  const CASES = [
    ['coding', 'Create a calculator using Python.', 70, 85],
    ['coding', 'Fix my code: ```def add(a, b): return a - b``` It returns 1 instead of 5 for add(2, 3).', 90, 100],
    ['education', 'Explain machine learning.', 70, 85],
    ['education', 'Explain photosynthesis to a class 7 student with a real-life example.', 90, 100],
    ['email', 'Write an email for job.', 70, 85],
    ['email', 'Reply to this email politely.', 0, 59],
    ['research', 'Research artificial intelligence.', 50, 69],
    ['research', 'Research the impact of social media on teenage sleep since 2015, citing peer-reviewed studies, as a structured report.', 90, 100],
    ['data_analysis', 'Analyze sales data.', 0, 59],
    ['data_analysis', 'Here are my monthly expenses: 1200, 1500, 900, 1800, 1100. Find the average and the trend, as a short table.', 85, 100]
  ];
  CASES.forEach(function (c) {
    it(c[0] + ' ' + c[2] + '–' + c[3] + ': "' + c[1].slice(0, 60) + '"', function () {
      const r = sc(c[1]);
      if (r.score < c[2] || r.score > c[3]) throw new Error('score ' + r.score + ': ' + r.explanation);
    });
  });
});

describe('scoring: mixed-category prompts', function () {
  it('a complete mixed prompt scores high', function () {
    expect(sc('Explain recursion in Python with examples for beginners.').score).toBeGreaterThanOrEqual(90);
  });
  it('a mixed prompt missing the secondary category essentials is limited', function () {
    expect(sc('Write Python code to analyze sales data from a CSV file.').score).toBeLessThanOrEqual(59);
  });
  it('adding the data description lifts it above the ceiling', function () {
    const r = sc('Write Python code to analyze a CSV file of sales with columns date, region and revenue, and find monthly trends.');
    expect(r.ceiling).toBe(null);
    expect(r.score).toBeGreaterThanOrEqual(80);
  });
});

describe('scoring: multilingual prompts', function () {
  it('a complete Hindi prompt scores high', function () {
    expect(sc('मशीन लर्निंग कक्षा 9 के छात्रों के लिए आसान भाषा में समझाइए').score).toBeGreaterThanOrEqual(90);
  });
  it('a complete Gujarati prompt scores high', function () {
    expect(sc('ધોરણ 8 ના વિદ્યાર્થીઓ માટે પ્રકાશસંશ્લેષણ સરળ ભાષામાં ઉદાહરણ સાથે સમજાવો').score).toBeGreaterThanOrEqual(90);
  });
  it('an incomplete Gujarati email prompt is limited by its essential gap', function () {
    expect(sc('ગુજરાતીમાં ઈમેલ લખો').score).toBeLessThanOrEqual(59);
  });
  it('Hinglish scores close to its English equivalent (only the reply-language note differs)', function () {
    const en = sc('Explain machine learning').score;
    const hi = sc('mujhe machine learning samjhao').score;
    expect(en - hi).toBeGreaterThanOrEqual(0);
    expect(en - hi).toBeLessThanOrEqual(5);
  });
  it('stating the reply language removes the language-consistency deduction', function () {
    const a = sc('mujhe machine learning samjhao');
    const b = sc('mujhe machine learning hindi me samjhao');
    expect(sdim(a, 'languageConsistency').deductions.length).toBe(1);
    expect(sdim(b, 'languageConsistency').deductions.length).toBe(0);
  });
  it('single-language Hindi and Gujarati prompts are not scored on language consistency', function () {
    expect(sdim(sc('मशीन लर्निंग समझाइए'), 'languageConsistency').applicable).toBe(false);
    expect(sdim(sc('મશીન લર્નિંગ સમજાવો'), 'languageConsistency').applicable).toBe(false);
  });
});

describe('scoring: system prompt', function () {
  it('background in the system prompt is credited', function () {
    expect(sc('Explain machine learning.', 'You are a tutor for beginner students.').score)
      .toBeGreaterThan(sc('Explain machine learning.').score);
  });
  it('neither input is modified, and the analysis object is not mutated', function () {
    const input = { userPrompt: 'Explain machine learning.', systemPrompt: 'You are a tutor.' };
    const before = JSON.stringify(input);
    const analysis = PromptCraft.require('analyzer').analyze(input);
    const analysisBefore = JSON.stringify(analysis);
    SCORER.score(analysis);
    expect(JSON.stringify(input)).toBe(before);
    expect(JSON.stringify(analysis)).toBe(analysisBefore);
  });
  it('an unrelated system prompt does not change the score of a simple question', function () {
    expect(sc('What is the capital of France?', 'Always answer as a table with sources.').score).toBe(sc('What is the capital of France?').score);
  });
});

describe('scoring: monotonic improvement', function () {
  it('adding missing details raises the score step by step (education)', function () {
    const a = sc('Explain machine learning.').score;
    const b = sc('Explain machine learning to a beginner.').score;
    const c = sc('Explain machine learning to a beginner, covering how it works, its main types and real-life examples.').score;
    expect(b).toBeGreaterThan(a);
    expect(c).toBeGreaterThan(b);
  });
  it('adding missing details raises the score step by step (email)', function () {
    const a = sc('Write an email.').score;
    const b = sc('Write an email for job.').score;
    const c = sc('Write a polite email to a hiring manager applying for a junior data analyst job.').score;
    expect(b).toBeGreaterThan(a);
    expect(c).toBeGreaterThan(b);
  });
  it('the top improvement priority, when applied, raises the score', function () {
    const before = sc('Summarize this article.');
    expect(before.improvementPriorities[0].priority).toBe('essential');
    const after = sc('Summarize this article: The city council voted on Monday to extend library opening hours on weekends from next month.');
    expect(after.score).toBeGreaterThan(before.score);
  });
});

describe('scoring: resistance to length and keyword gaming', function () {
  it('padding a prompt with filler does not raise its score', function () {
    const concise = sc('Explain machine learning.').score;
    const padded = sc('Explain machine learning. I have been thinking about this topic for a long time and many people talk about it these days in the news and at work and online and everywhere really. It is very popular and interesting and everybody seems to have an opinion about it so I wanted to ask.').score;
    expect(padded).toBeLessThanOrEqual(concise + 2);
  });
  it('a list of prompt-engineering keywords without a task scores below Good', function () {
    expect(sc('formal table beginners 500 words json bullet points step by step examples sources').score).toBeLessThan(60);
  });
  it('keywords for dimensions the task does not need add no points', function () {
    const base = sc('What is the capital of France?');
    const stuffed = sc('What is the capital of France? Answer in a table, formal tone, 3 bullet points.');
    expect(stuffed.score).toBeLessThanOrEqual(base.score);
    expect(sdim(stuffed, 'outputFormat').applicable).toBe(false);
    expect(sdim(stuffed, 'outputFormat').excludedReason).toContain('does not add points');
  });
});

describe('scoring: explanation output', function () {
  const r = sc('Write an email for job.');
  it('returns all parts needed to explain the score', function () {
    ['score', 'band', 'weightedScore', 'explanation', 'dimensions', 'deductions', 'positiveEvidence', 'mainWeaknesses', 'improvementPriorities', 'disclaimer']
      .forEach(function (k) { if (!(k in r)) throw new Error('missing ' + k); });
    r.dimensions.forEach(function (d) {
      ['id', 'label', 'status', 'applicable', 'baseWeight', 'normalizedWeight', 'deductions', 'evidence'].forEach(function (k) {
        if (!(k in d)) throw new Error(d.id + ' missing ' + k);
      });
    });
  });
  it('explanation names the score, band and where points were lost', function () {
    expect(r.explanation).toContain(r.score + '/100');
    expect(r.explanation).toContain(r.band.label);
    expect(r.explanation).toContain('Context');
    expect(/[A-Z]+-[A-Z]+-?[A-Z]*/.test(r.explanation.replace(/[A-Z][a-z]+/g, ''))).toBe(false);
  });
  it('every deduction has a reason, a suggestion and its overall impact', function () {
    r.deductions.forEach(function (x) {
      expect(x.reason.length).toBeGreaterThan(5);
      expect(x.suggestion.length).toBeGreaterThan(5);
      expect(typeof x.overallImpact).toBe('number');
    });
  });
  it('priorities put essential gaps first and main weaknesses are sorted by points lost', function () {
    const p = sc('Write an email.');
    expect(p.improvementPriorities[0].priority).toBe('essential');
    const w = p.mainWeaknesses.map(function (x) { return x.pointsLost; });
    expect(w.slice().sort(function (a, b) { return b - a; })).toEqual(w);
    expect(p.mainWeaknesses.length).toBeLessThanOrEqual(3);
  });
  it('positive evidence is listed with its dimension', function () {
    const good = sc('Explain machine learning in simple English for a beginner, with real-life examples.');
    expect(good.positiveEvidence.length).toBeGreaterThanOrEqual(4);
    expect(good.positiveEvidence[0].dimensionLabel.length).toBeGreaterThan(0);
  });
  it('states that the score does not guarantee AI accuracy', function () {
    expect(r.disclaimer).toContain('does not guarantee');
  });
});

describe('scoring: consistency, repeatability and bounds', function () {
  it('identical input gives identical output', function () {
    const p = 'Create a marketing strategy for my bakery.';
    expect(JSON.stringify(sc(p))).toBe(JSON.stringify(sc(p)));
  });
  it('whitespace and case do not change the score', function () {
    expect(sc('  EXPLAIN   machine learning.  ').score).toBe(sc('Explain machine learning.').score);
  });
  it('every score is an integer from 0 to 100 and matches its band (60 varied prompts)', function () {
    const prompts = [
      '', 'a', '???', '😀', 'hello', 'Python', 'machine learning', 'Write a poem.', 'Write a poem about rain.',
      'Explain DNS', 'Fix my code', 'Translate this', 'Summarize', 'Plan', 'Research AI', 'Analyze data',
      'Should I buy a laptop?', 'What is 2+2?', 'Write an essay.', 'Write an essay on trees in 300 words for kids.',
      'Generate an image of a cat', 'Draw', 'Make a logo', 'Email', 'Reply to this email', 'Debug this',
      'Explain recursion in Python', 'मशीन लर्निंग समझाइए', 'ગુજરાતીમાં ઈમેલ લખો', 'mujhe kuch bhi likh do',
      'Python में calculator बनाओ', 'mane ek varta lakhi aapo', 'Explain quantum physics simply and in great detail but short',
      'Write documentation.', 'Create a business plan.', 'Create a 4-week study plan for GATE with 3 hours per day.',
      'What does "carpe diem" mean?', 'Write song lyrics', 'Solve x^2 - 5x + 6 = 0 step by step', 'Prove that √2 is irrational.',
      'Compare Python and Java for backend development in a table.', 'List 10 healthy breakfast ideas.',
      'Write a tweet about our product launch.', 'Explain this concept', 'stuff etc whatever', 'Translate to French: Thank you very much.',
      'Write a cover letter.', 'Create a SWOT analysis for a bakery.', 'Write a haiku.', 'What is love?',
      'How do I center a div in CSS?', 'Give me tips', 'Plan my day', 'Write unit tests', 'Optimize my SQL query',
      'Explain the French Revolution to a 10 year old in 5 bullet points.', 'Summarize the plot of Inception in 3 sentences.',
      'Write a Python script that renames all .txt files in a folder to include today\'s date.', 'Hi, how are you?', 'Tell me a joke.'
    ];
    expect(prompts.length).toBe(60);
    prompts.forEach(function (p) {
      const r = sc(p);
      if (!(Number.isInteger(r.score) && r.score >= 0 && r.score <= 100)) throw new Error(p + ' → ' + r.score);
      if (r.score < r.band.min || r.score > r.band.max) throw new Error(p + ' band mismatch');
    });
  });
});
