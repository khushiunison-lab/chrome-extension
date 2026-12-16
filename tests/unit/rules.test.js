/*
 * Rule applicability and detection, tested independently of category detection:
 * the category is fixed explicitly with the { category } override.
 */
const RULES = PromptCraft.require('rules');

function findingIds(prompt, category, systemPrompt) {
  const opts = category ? { category: category } : undefined;
  return RULES.run({ userPrompt: prompt, systemPrompt: systemPrompt || '' }, opts).findings.map(function (f) { return f.id; });
}
function appliedIds(prompt, category) {
  return RULES.run({ userPrompt: prompt }, { category: category }).applied;
}
function fires(id, prompt, category, systemPrompt) {
  it(id + ' fires: "' + prompt + '"' + (systemPrompt ? ' [system: "' + systemPrompt + '"]' : ''), function () {
    expect(findingIds(prompt, category, systemPrompt)).toContain(id);
  });
}
function silent(id, prompt, category, systemPrompt) {
  it(id + ' does not fire: "' + prompt + '"' + (systemPrompt ? ' [system: "' + systemPrompt + '"]' : ''), function () {
    expect(findingIds(prompt, category, systemPrompt)).notToContain(id);
  });
}

describe('universal rules', function () {
  fires('U-EMPTY', '', 'other');
  fires('U-EMPTY', '   \n  ', 'other');
  silent('U-EMPTY', 'Hi', 'other');

  fires('U-NO-TASK', 'machine learning', 'other');
  fires('U-NO-TASK', 'Python calculator', 'coding');
  silent('U-NO-TASK', 'Explain machine learning', 'education');
  silent('U-NO-TASK', 'What is DNA?', 'general_question');
  silent('U-NO-TASK', 'मशीन लर्निंग समझाइए', 'education');
  silent('U-NO-TASK', 'A red fox sleeping in the snow, watercolor', 'image_generation');

  fires('U-TOO-SHORT', 'Python calculator', 'coding');
  silent('U-TOO-SHORT', 'What is DNA?', 'general_question');
  silent('U-TOO-SHORT', 'Solve 2x+3=7', 'mathematics');
  silent('U-TOO-SHORT', 'Write a function that reverses a string in Python', 'coding');

  fires('U-VAGUE-TERMS', 'Write something about dogs and stuff', 'writing');
  fires('U-VAGUE-TERMS', 'कुछ भी लिख दो', 'writing');
  silent('U-VAGUE-TERMS', 'List 5 things to do in Paris', 'general_question');

  fires('U-DANGLING-REFERENCE', 'Explain this concept', 'education');
  fires('U-DANGLING-REFERENCE', 'Add docstrings to this Python function', 'technical_documentation');
  silent('U-DANGLING-REFERENCE', 'Explain this concept: recursion', 'education');
  silent('U-DANGLING-REFERENCE', 'Write an email to my manager', 'email');

  fires('U-LENGTH-CONFLICT', 'Give a short but detailed explanation of DNS', 'education');
  silent('U-LENGTH-CONFLICT', 'Give a detailed explanation of DNS', 'education');

  fires('U-RESPONSE-LANGUAGE', 'mujhe machine learning samjhao', 'education');
  fires('U-RESPONSE-LANGUAGE', 'Python में calculator बनाओ', 'coding');
  silent('U-RESPONSE-LANGUAGE', 'mujhe machine learning hindi me samjhao', 'education');
  silent('U-RESPONSE-LANGUAGE', 'Explain machine learning', 'education');
  silent('U-RESPONSE-LANGUAGE', 'मशीन लर्निंग समझाइए', 'education');
  silent('U-RESPONSE-LANGUAGE', 'mujhe machine learning samjhao', 'education', 'Always reply in Hindi.');


  fires('U-OUTPUT-FORMAT', 'Research the history of the printing press', 'research');
  silent('U-OUTPUT-FORMAT', 'Research the history of the printing press as a report with headings', 'research');
  silent('U-OUTPUT-FORMAT', 'Write a poem about rain', 'creative_writing');
  silent('U-OUTPUT-FORMAT', 'Explain machine learning', 'education');
  silent('U-OUTPUT-FORMAT', 'Research the history of the printing press', 'research', 'Answer as a table.');
});

describe('category rules: coding', function () {
  fires('CODE-LANGUAGE', 'Create a calculator app', 'coding');
  silent('CODE-LANGUAGE', 'Create a calculator using Python.', 'coding');
  silent('CODE-LANGUAGE', 'Create a calculator app', 'coding', 'You are a senior Python developer.');
  silent('CODE-LANGUAGE', 'Fix my code: ```print(1```', 'coding');

  fires('CODE-REQUIREMENTS', 'Create a calculator using Python.', 'coding');
  silent('CODE-REQUIREMENTS', 'Write a Python function that reverses a string', 'coding');
  silent('CODE-REQUIREMENTS', 'Create a calculator in Python that supports addition and handles division by zero', 'coding');

  fires('CODE-SNIPPET-MISSING', 'Fix my code, it is not working.', 'coding');
  fires('CODE-SNIPPET-MISSING', 'Convert this Python code to JavaScript.', 'coding');
  fires('CODE-SNIPPET-MISSING', 'मेरा कोड ठीक करो', 'coding');
  silent('CODE-SNIPPET-MISSING', 'Fix my code:\n```python\nprint("hi"\n```', 'coding');
  silent('CODE-SNIPPET-MISSING', 'Write a function to add numbers in Python', 'coding');

  fires('CODE-ERROR-DETAILS', 'My Flask app is not working, fix it', 'coding');
  silent('CODE-ERROR-DETAILS', 'My Flask app is not working. Error: ModuleNotFoundError: No module named flask', 'coding');
  silent('CODE-ERROR-DETAILS', 'Write a Python function that reverses a string', 'coding');
  silent('CODE-ERROR-DETAILS', 'My Django migration fails with an IntegrityError, what should I check?', 'coding');

  it('a missing query is reported once (code), not again as a missing dataset', function () {
    const ids = findingIds('Optimize this SQL query for speed.', { primary: 'coding', secondary: ['data_analysis'] });
    expect(ids).toContain('CODE-SNIPPET-MISSING');
    expect(ids).notToContain('DATA-DATASET');
  });

  it('CODE-SNIPPET-MISSING replaces the generic dangling-reference finding', function () {
    const ids = findingIds('Fix my code', 'coding');
    expect(ids).toContain('CODE-SNIPPET-MISSING');
    expect(ids).notToContain('U-DANGLING-REFERENCE');
  });
});

describe('category rules: education', function () {
  fires('EDU-AUDIENCE', 'Explain machine learning.', 'education');
  fires('EDU-AUDIENCE', 'મશીન લર્નિંગ સમજાવો', 'education');
  silent('EDU-AUDIENCE', 'Explain machine learning to a beginner.', 'education');
  silent('EDU-AUDIENCE', 'Explain machine learning in simple English.', 'education');
  silent('EDU-AUDIENCE', 'मशीन लर्निंग आसान भाषा में समझाइए', 'education');
  silent('EDU-AUDIENCE', 'Explain machine learning.', 'education', 'You are a tutor for class 8 students.');

  fires('EDU-SCOPE', 'Explain machine learning.', 'education');
  silent('EDU-SCOPE', 'Explain machine learning with examples.', 'education');
  silent('EDU-SCOPE', 'How does photosynthesis work?', 'education');
  silent('EDU-SCOPE', 'Explain the types and applications of machine learning.', 'education');

  it('EDU-SCOPE replaces the generic too-short finding', function () {
    const ids = findingIds('Explain photosynthesis', 'education');
    expect(ids).toContain('EDU-SCOPE');
    expect(ids).notToContain('U-TOO-SHORT');
  });
});

describe('category rules: writing', function () {
  fires('WRITE-TOPIC', 'Write an essay.', 'writing');
  fires('WRITE-TOPIC', 'Write a blog post', 'writing');
  silent('WRITE-TOPIC', 'Write an essay on climate change.', 'writing');
  silent('WRITE-TOPIC', 'पर्यावरण पर निबंध लिखिए', 'writing');

  fires('WRITE-SOURCE-TEXT', 'Proofread my essay.', 'writing');
  fires('WRITE-SOURCE-TEXT', 'Rewrite this paragraph to sound more professional.', 'writing');
  silent('WRITE-SOURCE-TEXT', 'Proofread this: Their going to the market tomorow.', 'writing');

  fires('WRITE-AUDIENCE', 'Write a blog post about remote work.', 'writing');
  silent('WRITE-AUDIENCE', 'Write a blog post about remote work for new managers.', 'writing');
  silent('WRITE-AUDIENCE', 'Write an essay on climate change.', 'writing');

  fires('WRITE-TONE', 'Write a cover letter for a teaching job.', 'writing');
  silent('WRITE-TONE', 'Write a formal cover letter for a teaching job.', 'writing');
  silent('WRITE-TONE', 'Write an essay on climate change.', 'writing');

  fires('WRITE-LENGTH', 'Write an essay on climate change.', 'writing');
  silent('WRITE-LENGTH', 'Write a 500-word essay on climate change.', 'writing');
  silent('WRITE-LENGTH', 'Write an Instagram caption for my beach photo.', 'writing');
  silent('WRITE-LENGTH', 'Proofread this: Their going to the market tomorow.', 'writing');
});

describe('category rules: email', function () {
  fires('EMAIL-PURPOSE', 'Write an email.', 'email');
  fires('EMAIL-PURPOSE', 'ગુજરાતીમાં ઈમેલ લખો', 'email');
  silent('EMAIL-PURPOSE', 'Write an email for job.', 'email');

  fires('EMAIL-RECIPIENT', 'Write an email for job.', 'email');
  silent('EMAIL-RECIPIENT', 'Write an email to my manager asking for leave.', 'email');
  silent('EMAIL-RECIPIENT', 'Write an email to HR about my salary slip.', 'email');
  silent('EMAIL-RECIPIENT', 'छुट्टी के लिए मैनेजर को ईमेल लिखो', 'email');
  silent('EMAIL-RECIPIENT', 'રજા માટે મેનેજરને ઈમેલ લખો', 'email');

  fires('EMAIL-TONE', 'Write an email to my manager asking for leave.', 'email');
  silent('EMAIL-TONE', 'Write a polite email to my manager asking for leave.', 'email');

  fires('EMAIL-REPLY-SOURCE', 'Reply to this email politely.', 'email');
  silent('EMAIL-REPLY-SOURCE', 'Reply to this email politely: "Hi, can we move our call to Friday?"', 'email');
  silent('EMAIL-REPLY-SOURCE', 'Write an email for job.', 'email');
});

describe('category rules: translation', function () {
  fires('TRANS-TARGET-LANGUAGE', 'Translate this: Good morning everyone', 'translation');
  silent('TRANS-TARGET-LANGUAGE', "Translate 'Good morning' into Hindi.", 'translation');
  silent('TRANS-TARGET-LANGUAGE', 'इस पैराग्राफ का अंग्रेजी में अनुवाद करें', 'translation');
  silent('TRANS-TARGET-LANGUAGE', 'આ વાક્યનું અંગ્રેજીમાં ભાષાંતર કરો', 'translation');
  silent('TRANS-TARGET-LANGUAGE', 'good morning ko hindi me translate karo', 'translation');

  fires('TRANS-SOURCE-TEXT', 'Translate this sentence to French.', 'translation');
  fires('TRANS-SOURCE-TEXT', 'इस पैराग्राफ का अंग्रेजी में अनुवाद करें', 'translation');
  silent('TRANS-SOURCE-TEXT', 'Translate this sentence to French: I love reading books.', 'translation');
  silent('TRANS-SOURCE-TEXT', 'Translate good morning to Hindi', 'translation');

  it('translation prompts are not asked for a response language', function () {
    expect(findingIds('Translate good morning to Hindi', 'translation')).notToContain('U-RESPONSE-LANGUAGE');
  });
});

describe('category rules: summarization', function () {
  fires('SUM-SOURCE', 'Summarize this article.', 'summarization');
  fires('SUM-SOURCE', 'આ લેખનો સારાંશ આપો', 'summarization');
  silent('SUM-SOURCE', 'Summarize the book Atomic Habits.', 'summarization');
  silent('SUM-SOURCE', 'Summarize this: The council voted to extend library hours on weekends.', 'summarization');

  fires('SUM-LENGTH', 'Summarize the book Atomic Habits.', 'summarization');
  silent('SUM-LENGTH', 'Summarize the book Atomic Habits in 5 bullet points.', 'summarization');
  silent('SUM-LENGTH', 'Summarize the book Atomic Habits in one paragraph.', 'summarization');

  it('SUM-SOURCE replaces the generic dangling-reference finding', function () {
    const ids = findingIds('Summarize this article.', 'summarization');
    expect(ids).notToContain('U-DANGLING-REFERENCE');
  });
});

describe('category rules: research', function () {
  fires('RES-SCOPE', 'Research artificial intelligence.', 'research');
  silent('RES-SCOPE', 'Research the impact of social media on teenagers.', 'research');
  silent('RES-SCOPE', 'Research electric vehicle adoption in India since 2015.', 'research');

  fires('RES-SOURCES', 'Research the impact of social media on teenagers.', 'research');
  silent('RES-SOURCES', 'Find recent studies on intermittent fasting and cite sources.', 'research');
});

describe('category rules: data analysis', function () {
  fires('DATA-DATASET', 'Analyze sales data.', 'data_analysis');
  silent('DATA-DATASET', 'Analyze this data: 120, 135, 150, 90, 170', 'data_analysis');
  silent('DATA-DATASET', 'Analyze a sales table with columns date, region, product and revenue.', 'data_analysis');

  fires('DATA-GOAL', 'Analyze sales data.', 'data_analysis');
  silent('DATA-GOAL', 'Analyze sales data and find monthly trends.', 'data_analysis');
  silent('DATA-GOAL', 'Build a dashboard of KPIs for our customer support team.', 'data_analysis');

  it('DATA-DATASET also applies when data analysis is a secondary category', function () {
    const ids = findingIds('Write Python code to analyze sales data', { primary: 'coding', secondary: ['data_analysis'] });
    expect(ids).toContain('DATA-DATASET');
  });
  it('DATA-GOAL does not apply when data analysis is only secondary', function () {
    const applied = appliedIds('Write Python code to analyze sales data', { primary: 'coding', secondary: ['data_analysis'] });
    expect(applied).notToContain('DATA-GOAL');
  });
});

describe('category rules: business', function () {
  fires('BIZ-CONTEXT', 'Create a marketing strategy.', 'business');
  silent('BIZ-CONTEXT', 'Create a marketing strategy for my bakery.', 'business');
  silent('BIZ-CONTEXT', 'Write a SWOT analysis for a food delivery startup.', 'business');

  fires('BIZ-GOAL', 'Create a marketing strategy for my bakery.', 'business');
  silent('BIZ-GOAL', 'Create a marketing strategy to increase online orders for my bakery.', 'business');
  silent('BIZ-GOAL', 'Write a SWOT analysis for a food delivery startup.', 'business');
});

describe('category rules: creative writing', function () {
  fires('CREATIVE-SUBJECT', 'Write a poem.', 'creative_writing');
  fires('CREATIVE-SUBJECT', 'mane ek varta lakhi aapo', 'creative_writing');
  silent('CREATIVE-SUBJECT', 'Write a poem about the monsoon.', 'creative_writing');
  silent('CREATIVE-SUBJECT', 'बारिश पर एक कविता लिखो', 'creative_writing');

  fires('CREATIVE-STYLE', 'Write a story about a dragon.', 'creative_writing');
  silent('CREATIVE-STYLE', 'Write a funny story about a dragon.', 'creative_writing');
  silent('CREATIVE-STYLE', 'Write a fantasy story about a dragon.', 'creative_writing');

  fires('CREATIVE-LENGTH', 'Write a story about a dragon.', 'creative_writing');
  silent('CREATIVE-LENGTH', 'Write a 300-word story about a dragon.', 'creative_writing');
  silent('CREATIVE-LENGTH', 'Write a haiku about autumn.', 'creative_writing');
});

describe('category rules: mathematics', function () {
  fires('MATH-PROBLEM', 'Solve this equation.', 'mathematics');
  fires('MATH-PROBLEM', 'यह सवाल हल करो', 'mathematics');
  silent('MATH-PROBLEM', 'Solve 2x + 3 = 7', 'mathematics');
  silent('MATH-PROBLEM', 'Prove the Pythagorean theorem.', 'mathematics');
  silent('MATH-PROBLEM', 'What is calculus?', 'mathematics');

  fires('MATH-STEPS', 'Solve 2x + 3 = 7', 'mathematics');
  silent('MATH-STEPS', 'Solve 2x + 3 = 7 and show each step', 'mathematics');
  silent('MATH-STEPS', 'What is 15% of 200?', 'mathematics');
  silent('MATH-STEPS', 'Solve this equation.', 'mathematics');
});

describe('category rules: technical documentation', function () {
  fires('DOC-SUBJECT', 'Write documentation.', 'technical_documentation');
  fires('DOC-SUBJECT', 'Write a README for my project.', 'technical_documentation');
  silent('DOC-SUBJECT', 'Write API documentation for the /users endpoint that returns a list of users.', 'technical_documentation');

  fires('DOC-AUDIENCE', 'Create a user manual for a coffee machine.', 'technical_documentation');
  silent('DOC-AUDIENCE', 'Write a setup guide for new developers joining the project.', 'technical_documentation');
  silent('DOC-AUDIENCE', 'Add docstrings to this function: ```def add(a, b): return a + b```', 'technical_documentation');
});

describe('category rules: planning', function () {
  fires('PLAN-GOAL', 'Make a plan.', 'planning');
  silent('PLAN-GOAL', 'Plan a 3-day trip to Goa.', 'planning');

  fires('PLAN-TIMEFRAME', 'Plan a trip to Goa.', 'planning');
  silent('PLAN-TIMEFRAME', 'Plan a 3-day trip to Goa.', 'planning');
  silent('PLAN-TIMEFRAME', 'गोवा की 3 दिन की यात्रा की योजना बनाओ', 'planning');
  silent('PLAN-TIMEFRAME', 'Plan my day: I have 3 meetings, gym and groceries.', 'planning');

  fires('PLAN-CONSTRAINTS', 'Plan a 3-day trip to Goa.', 'planning');
  silent('PLAN-CONSTRAINTS', 'Plan a 3-day trip to Goa on a budget of ₹15,000.', 'planning');
  silent('PLAN-CONSTRAINTS', 'Create a workout plan for beginners at home without equipment.', 'planning');

  it('PLAN-CONSTRAINTS suggestion is specific to the kind of plan', function () {
    const trip = RULES.run({ userPrompt: 'Plan a 3-day trip to Goa.' }, { category: 'planning' }).findings
      .filter(function (f) { return f.id === 'PLAN-CONSTRAINTS'; })[0];
    const study = RULES.run({ userPrompt: 'Make a 4-week study plan for my exams.' }, { category: 'planning' }).findings
      .filter(function (f) { return f.id === 'PLAN-CONSTRAINTS'; })[0];
    expect(trip.suggestion).toContain('budget');
    expect(study.suggestion).toContain('hours available');
  });
});

describe('category rules: image generation', function () {
  fires('IMG-SUBJECT', 'Generate an image.', 'image_generation');
  silent('IMG-SUBJECT', 'Generate an image of a red fox sleeping in the snow.', 'image_generation');

  fires('IMG-STYLE', 'Generate an image of a red fox sleeping in the snow.', 'image_generation');
  silent('IMG-STYLE', 'Generate a watercolor image of a red fox sleeping in the snow.', 'image_generation');

  fires('IMG-DETAILS', 'Draw a cartoon elephant.', 'image_generation');
  silent('IMG-DETAILS', 'Draw a cartoon elephant on a green background.', 'image_generation');
});

describe('category rules: general questions', function () {
  fires('GEN-CRITERIA', 'Should I buy a laptop or a tablet?', 'general_question');
  fires('GEN-CRITERIA', 'Which is the best phone?', 'general_question');
  silent('GEN-CRITERIA', 'Which is the best phone for photography under ₹30,000?', 'general_question');
  silent('GEN-CRITERIA', 'What is the capital of France?', 'general_question');
});

describe('rule applicability: no irrelevant rules', function () {
  const all = RULES.registry.all();
  const categories = PromptCraft.require('categories').IDS;

  it('only rules of the primary category (or universal ones) apply', function () {
    categories.forEach(function (cat) {
      appliedIds('Write a detailed plan about something', cat).forEach(function (id) {
        const rule = RULES.registry.get(id);
        if (rule.scope === 'category' && rule.categories.indexOf(cat) === -1) {
          throw new Error(id + ' applied to category ' + cat);
        }
      });
    });
  });

  it('an email prompt never triggers coding, image or math rules', function () {
    const applied = appliedIds('Write an email to my manager asking for leave.', 'email');
    applied.forEach(function (id) { expect(/^(CODE|IMG|MATH|DATA|DOC)-/.test(id)).toBe(false); });
  });

  it('"other" prompts get universal rules only', function () {
    appliedIds('blue sky green grass', 'other').forEach(function (id) {
      expect(RULES.registry.get(id).scope).toBe('universal');
    });
  });

  it('rule counts per scope are reported correctly', function () {
    const universal = all.filter(function (r) { return r.scope === 'universal'; }).length;
    expect(universal).toBe(17);
  });
});

describe('end to end: complete prompts produce no findings', function () {
  const COMPLETE = [
    'What is the capital of France?',
    "Translate 'Good morning, how are you?' into Hindi.",
    'Solve 2x + 3 = 7 and show each step.',
    'Write a Python function that takes a list of integers and returns the second largest value. Handle lists with fewer than two items by returning None.',
    'Explain machine learning in simple English for a beginner, with real-life examples.',
    'Summarize the book Atomic Habits in 5 bullet points.',
    'Write a polite email to my manager asking for two days of leave next week for a family function.',
    'Generate a watercolor image of a red fox sleeping in the snow at sunrise.',
    'Write a funny 200-word story about a dragon who is afraid of the dark.',
    'Which laptop is best for programming under $1000?',
    'Plan a 3-day trip to Goa for two people on a budget of ₹20,000, as a day-by-day table.'
  ];
  COMPLETE.forEach(function (p) {
    it('"' + p + '"', function () {
      const r = RULES.run({ userPrompt: p });
      if (r.findings.length) throw new Error('unexpected findings ' + JSON.stringify(r.findings.map(function (f) { return f.id; })) + ' (category ' + r.category.primary + ')');
    });
  });
});

describe('system prompt handling', function () {
  it('never modifies the input object or the system prompt', function () {
    const input = { userPrompt: 'Explain machine learning.', systemPrompt: 'You are a patient tutor for beginners.' };
    const before = JSON.stringify(input);
    RULES.run(input);
    expect(JSON.stringify(input)).toBe(before);
  });

  it('uses the system prompt only as background, not as the task', function () {
    // A system prompt full of coding words must not change the user prompt's category.
    const r = RULES.run({ userPrompt: 'Write a poem about the sea.', systemPrompt: 'You are a Python and JavaScript coding assistant.' });
    expect(r.category.primary).toBe('creative_writing');
  });

  it('a system prompt alone (empty user prompt) still reports an empty prompt', function () {
    expect(findingIds('', null, 'You are a helpful assistant.')).toContain('U-EMPTY');
  });
});

describe('determinism', function () {
  it('produces identical results for identical input', function () {
    const a = JSON.stringify(RULES.run({ userPrompt: 'Create a marketing strategy for my bakery.' }));
    const b = JSON.stringify(RULES.run({ userPrompt: 'Create a marketing strategy for my bakery.' }));
    expect(a).toBe(b);
  });
});
