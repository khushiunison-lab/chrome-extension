/* Prompt Analyzer (Phase 3): structured, per-dimension analysis. */
const ANALYZER = PromptCraft.require('analyzer');
const DIMS = PromptCraft.require('dimensions');

function analyze(user, system, category) {
  return ANALYZER.analyze({ userPrompt: user, systemPrompt: system || '' }, category ? { category: category } : undefined);
}
function dim(result, id) {
  return result.dimensions.filter(function (d) { return d.id === id; })[0];
}
function itemIds(d) {
  return d.problems.concat(d.missingEssential, d.missingOptional).map(function (i) { return i.ruleId; });
}
function allItems(result) {
  const out = [];
  result.dimensions.forEach(function (d) { out.push.apply(out, d.problems.concat(d.missingEssential, d.missingOptional)); });
  return out;
}

describe('analyzer: output structure for the UI', function () {
  const r = analyze('Create a calculator using Python.');

  it('returns the 11 requested dimensions plus language consistency, in a fixed order', function () {
    expect(r.dimensions.map(function (d) { return d.id; })).toEqual([
      'clarity', 'content', 'specificity', 'context', 'objective', 'instructions', 'completeness',
      'outputFormat', 'constraints', 'structure', 'ambiguity', 'languageConsistency'
    ]);
  });

  it('gives every dimension a label, description, status, explanation and the five lists', function () {
    r.dimensions.forEach(function (d) {
      ['id', 'label', 'description', 'status', 'statusLabel', 'explanation'].forEach(function (k) {
        if (typeof d[k] !== 'string' || !d[k]) throw new Error(d.id + '.' + k + ' missing');
      });
      ['strengths', 'problems', 'missingEssential', 'missingOptional', 'suggestions'].forEach(function (k) {
        if (!Array.isArray(d[k])) throw new Error(d.id + '.' + k + ' is not an array');
      });
      expect(typeof d.relevant).toBe('boolean');
      expect(Object.keys(DIMS.STATUS)).toContain(d.status);
    });
  });

  it('includes category, language, overall status, summary and meta', function () {
    expect(r.schemaVersion).toBe(1);
    expect(r.category.primary).toBe('coding');
    expect(r.language.primary).toBe('en');
    expect(typeof r.overall.status).toBe('string');
    ['strengths', 'problems', 'missingEssential', 'missingOptional', 'suggestions', 'relevantDimensions']
      .forEach(function (k) { expect(Array.isArray(r.summary[k])).toBe(true); });
    expect(r.meta.rulesApplied).toBeGreaterThan(0);
  });

  it('is plain JSON (serialisable for the popup and panel) and deterministic', function () {
    const json = JSON.stringify(r);
    expect(JSON.stringify(JSON.parse(json))).toBe(json);
    expect(JSON.stringify(analyze('Create a calculator using Python.'))).toBe(json);
  });

  it('every item carries a message and a concrete suggestion', function () {
    allItems(analyze('Write an email.')).forEach(function (i) {
      expect(i.message.length).toBeGreaterThan(10);
      expect(i.suggestion.length).toBeGreaterThan(10);
      expect(['essential', 'recommended', 'optional']).toContain(i.priority);
    });
  });
});

describe('analyzer: no duplicate findings', function () {
  const PROMPTS = [
    'Fix my code', 'Summarize this article.', 'Write something about stuff etc.', 'Write an email.',
    'Analyze sales data.', 'ગુજરાતીમાં ઈમેલ લખો', 'Give a short but detailed explanation of DNS',
    'mujhe machine learning samjhao', 'Optimize this SQL query for speed.'
  ];
  PROMPTS.forEach(function (p) {
    it('each rule finding appears once: "' + p + '"', function () {
      const r = analyze(p);
      const ids = allItems(r).map(function (i) { return i.ruleId; });
      const unique = ids.filter(function (id, i) { return ids.indexOf(id) === i; });
      expect(ids).toEqual(unique);
      // and the summary lists exactly the same items
      const summaryCount = r.summary.problems.length + r.summary.missingEssential.length + r.summary.missingOptional.length;
      expect(summaryCount).toBe(ids.length);
    });
  });

  it('suggestions are unique and essential ones come first', function () {
    const r = analyze('Summarize this article.');
    const s = r.summary.suggestions;
    expect(s.filter(function (x, i) { return s.indexOf(x) === i; }).length).toBe(s.length);
    expect(s[0]).toBe(r.summary.missingEssential[0].suggestion);
  });

  it('completeness references gaps reported elsewhere instead of repeating them', function () {
    const r = analyze('Summarize this article.');
    const c = dim(r, 'completeness');
    expect(c.status).toBe('weak');
    expect(itemIds(c)).notToContain('SUM-SOURCE');
    expect(c.essentialGapsElsewhere.map(function (g) { return g.ruleId; })).toContain('SUM-SOURCE');
    expect(c.explanation).toContain('source material');
  });
});

describe('analyzer: essential vs optional missing information', function () {
  it('high-severity gaps are essential, medium/low are optional with a priority', function () {
    const r = analyze('Write an email.');
    expect(r.summary.missingEssential.map(function (i) { return i.ruleId; })).toEqual(['EMAIL-PURPOSE']);
    const optional = r.summary.missingOptional.map(function (i) { return i.ruleId + ':' + i.priority; });
    expect(optional).toEqual(['EMAIL-RECIPIENT:recommended', 'EMAIL-TONE:optional']);
  });

  it('non-missing issues (vague wording, conflicts) are problems, not missing information', function () {
    const r = analyze('Give a short but detailed explanation of DNS');
    expect(r.summary.problems.map(function (i) { return i.ruleId; })).toContain('U-LENGTH-CONFLICT');
    expect(r.summary.missingEssential.length).toBe(0);
  });
});

describe('analyzer: each dimension', function () {
  // Clarity
  it('clarity: credits a direct question and a single focused task', function () {
    const d = dim(analyze('What is the capital of France?'), 'clarity');
    expect(d.status).toBe('strong');
    expect(d.strengths.map(function (s) { return s.text; })).toContain('Asks a direct question.');
  });
  it('clarity: reports contradictory length instructions', function () {
    const d = dim(analyze('Give a short but detailed explanation of DNS'), 'clarity');
    expect(d.status).toBe('needs-improvement');
    expect(itemIds(d)).toEqual(['U-LENGTH-CONFLICT']);
  });
  it('clarity: does not call a vague prompt "clear"', function () {
    expect(dim(analyze('Write something about stuff etc.'), 'clarity').strengths).toEqual([]);
  });

  // Content
  it('content: missing material is essential and weak', function () {
    const d = dim(analyze('Summarize this article.'), 'content');
    expect(d.status).toBe('weak');
    expect(d.missingEssential[0].ruleId).toBe('SUM-SOURCE');
  });
  it('content: credits included material', function () {
    const d = dim(analyze('Summarize this: The council voted to extend library hours on weekends.'), 'content');
    expect(d.status).toBe('strong');
    expect(d.strengths[0].text).toBe('Includes the material to work on.');
  });
  it('content: a vague placeholder is not credited as a subject', function () {
    expect(dim(analyze('Write something about stuff etc.'), 'content').strengths).toEqual([]);
  });

  // Specificity
  it('specificity: flags a bare build request and credits the named technology', function () {
    const d = dim(analyze('Create a calculator using Python.'), 'specificity');
    expect(d.status).toBe('needs-improvement');
    expect(itemIds(d)).toEqual(['CODE-REQUIREMENTS']);
    expect(d.strengths[0].evidence).toEqual(['python']);
  });
  it('specificity: credits concrete numbers', function () {
    const d = dim(analyze('Plan a 3-day trip to Goa for two people on a budget of ₹20,000, as a day-by-day table.'), 'specificity');
    expect(d.status).toBe('strong');
    expect(d.strengths.map(function (s) { return s.text; })).toContain('Gives concrete numbers or quantities.');
  });

  // Context
  it('context: missing audience for an explanation is recommended, not essential', function () {
    const d = dim(analyze('Explain machine learning.'), 'context');
    expect(d.status).toBe('needs-improvement');
    expect(d.missingOptional[0].priority).toBe('recommended');
  });
  it('context: not needed for a factual question or a translation', function () {
    expect(dim(analyze('What is the capital of France?'), 'context').status).toBe('not-applicable');
    expect(dim(analyze("Translate 'Good morning' into Hindi."), 'context').status).toBe('not-applicable');
  });
  it('context: credits audience given in the system prompt and marks the source', function () {
    const d = dim(analyze('Explain machine learning.', 'You are a tutor for class 8 students.'), 'context');
    expect(d.status).toBe('strong');
    expect(d.strengths[0].source).toBe('system');
  });

  // Objective
  it('objective: a topic without a task is an essential gap', function () {
    const d = dim(analyze('machine learning'), 'objective');
    expect(d.status).toBe('weak');
    expect(d.missingEssential[0].ruleId).toBe('U-NO-TASK');
  });
  it('objective: credits an explained purpose', function () {
    const d = dim(analyze('Explain compound interest so that I can compare two savings accounts.'), 'objective');
    expect(d.strengths.map(function (s) { return s.text; })).toContain('Explains why the result is needed.');
  });

  // Instructions
  it('instructions: tone missing for an email is optional', function () {
    const d = dim(analyze('Write an email to my manager asking for leave.'), 'instructions');
    expect(d.status).toBe('needs-improvement');
    expect(d.missingOptional[0].ruleId).toBe('EMAIL-TONE');
  });
  it('instructions: credits tone, examples, steps and sources', function () {
    expect(dim(analyze('Write a polite email to my manager asking for leave.'), 'instructions').status).toBe('strong');
    expect(dim(analyze('Solve 2x + 3 = 7 step by step.'), 'instructions').strengths[0].text).toBe('Asks for a step-by-step answer.');
    expect(dim(analyze('Find recent studies on intermittent fasting and cite sources.'), 'instructions').status).toBe('strong');
  });
  it('instructions: not needed for a factual question', function () {
    expect(dim(analyze('Who is the prime minister of India?'), 'instructions').status).toBe('not-applicable');
  });

  // Completeness
  it('completeness: strong when nothing essential is missing, even with optional gaps', function () {
    const d = dim(analyze('Explain machine learning.'), 'completeness');
    expect(d.status).toBe('strong');
  });
  it('completeness: weak when the target language of a translation is missing', function () {
    const d = dim(analyze('Translate this: Good morning everyone'), 'completeness');
    expect(d.status).toBe('weak');
    expect(d.missingEssential[0].ruleId).toBe('TRANS-TARGET-LANGUAGE');
  });

  // Output format
  it('output format: not forced on tasks that do not need one', function () {
    ['Write a poem about rain.', 'Explain machine learning.', 'Write an email for job.', 'Create a calculator using Python.', 'What is 15% of 200?']
      .forEach(function (p) { expect(dim(analyze(p), 'outputFormat').status).toBe('not-applicable'); });
  });
  it('output format: suggested (optional) for research and reported as strong when given', function () {
    const weak = dim(analyze('Research the history of the printing press.'), 'outputFormat');
    expect(weak.status).toBe('needs-improvement');
    expect(weak.missingOptional[0].priority).toBe('optional');
    expect(dim(analyze('Research the history of the printing press as a report with headings.'), 'outputFormat').status).toBe('strong');
  });

  // Constraints
  it('constraints: not forced on questions and code requests', function () {
    expect(dim(analyze('What is the capital of France?'), 'constraints').status).toBe('not-applicable');
    expect(dim(analyze('Write a Python function that reverses a string.'), 'constraints').status).toBe('not-applicable');
  });
  it('constraints: missing timeframe for a plan; credited when given', function () {
    expect(itemIds(dim(analyze('Plan a trip to Goa.'), 'constraints'))).toContain('PLAN-TIMEFRAME');
    const d = dim(analyze('Plan a 3-day trip to Goa on a budget of ₹15,000.'), 'constraints');
    expect(d.status).toBe('strong');
    expect(d.strengths.map(function (s) { return s.text; })).toEqual(['Gives a timeframe.', 'Gives a budget.']);
  });
  it('constraints: credits explicit limits users add on their own', function () {
    const d = dim(analyze('Write a Python function to sort a list without using built-in sort.'), 'constraints');
    expect(d.status).toBe('strong');
    expect(d.strengths[0].evidence).toEqual(['without']);
  });

  // Structure
  it('structure: short prompts do not need structure', function () {
    expect(dim(analyze('Explain machine learning.'), 'structure').status).toBe('not-applicable');
  });
  it('structure: a long paragraph is not flagged; a listed prompt is credited', function () {
    const long = 'I run a small bakery in Pune and we want to grow. We sell cakes, breads and cookies to local families and offices. Our sales dropped last quarter because a new competitor opened nearby with lower prices. We have a small budget for marketing and two staff members who can help on weekends. I want ideas that we can try within the next two months and I need them to be cheap and practical. Please also tell me how to measure whether each idea is working.';
    expect(dim(analyze(long), 'structure').status).toBe('not-applicable');
    const listed = 'Create a calculator in Python.\nRequirements:\n1. Support addition and subtraction.\n2. Handle division by zero.';
    const d = dim(analyze(listed), 'structure');
    expect(d.status).toBe('strong');
    expect(d.strengths[0].text).toBe('Lists the requirements as separate points.');
  });

  // Ambiguity
  it('ambiguity: vague terms are reported with evidence', function () {
    const d = dim(analyze('Write something about dogs and stuff'), 'ambiguity');
    expect(d.status).toBe('needs-improvement');
    expect(d.problems[0].evidence).toEqual(['something', 'stuff']);
  });
  it('ambiguity: precise wording is credited', function () {
    expect(dim(analyze('Explain recursion in Python with examples for beginners.'), 'ambiguity').status).toBe('strong');
  });

  // Language consistency
  it('language consistency: not needed for single-language prompts', function () {
    ['Explain machine learning.', 'मशीन लर्निंग समझाइए', 'મશીન લર્નિંગ સમજાવો'].forEach(function (p) {
      expect(dim(analyze(p), 'languageConsistency').status).toBe('not-applicable');
    });
  });
  it('language consistency: Hinglish without a reply language gets an optional suggestion', function () {
    const d = dim(analyze('mujhe machine learning samjhao'), 'languageConsistency');
    expect(d.status).toBe('needs-improvement');
    expect(d.missingOptional[0].priority).toBe('optional');
  });
  it('language consistency: credited when the reply language is stated (user or system)', function () {
    expect(dim(analyze('mujhe machine learning hindi me samjhao'), 'languageConsistency').status).toBe('strong');
    const d = dim(analyze('mujhe machine learning samjhao', 'Always reply in Hindi.'), 'languageConsistency');
    expect(d.status).toBe('strong');
    expect(d.strengths[0].source).toBe('system');
  });
});

describe('analyzer: well-written prompts are not criticised', function () {
  const GOOD = [
    'What is the capital of France?',
    "Translate 'Good morning, how are you?' into Hindi.",
    'Solve 2x + 3 = 7 and show each step.',
    'Write a Python function that takes a list of integers and returns the second largest value. Handle lists with fewer than two items by returning None.',
    'Explain machine learning in simple English for a beginner, with real-life examples.',
    'Summarize the book Atomic Habits in 5 bullet points.',
    'Write a polite email to my manager asking for two days of leave next week for a family function.',
    'Generate a watercolor image of a red fox sleeping in the snow at sunrise.',
    'Write a funny 200-word story about a dragon who is afraid of the dark.',
    'Plan a 3-day trip to Goa for two people on a budget of ₹20,000, as a day-by-day table.',
    'मशीन लर्निंग कक्षा 9 के छात्रों के लिए आसान भाषा में समझाइए',
    'ધોરણ 8 ના વિદ્યાર્થીઓ માટે પ્રકાશસંશ્લેષણ સરળ ભાષામાં ઉદાહરણ સાથે સમજાવો'
  ];
  GOOD.forEach(function (p) {
    it('"' + p + '"', function () {
      const r = analyze(p);
      if (r.overall.status !== 'well-defined') {
        throw new Error('overall ' + r.overall.status + ' items ' + JSON.stringify(allItems(r).map(function (i) { return i.ruleId; })));
      }
      r.dimensions.forEach(function (d) {
        expect(['strong', 'good', 'not-applicable']).toContain(d.status);
      });
      expect(r.summary.strengths.length).toBeGreaterThanOrEqual(3);
      expect(r.summary.suggestions).toEqual([]);
    });
  });
});

describe('analyzer: the three reference examples from the specification', function () {
  it('"Create a calculator using Python." needs requirements (recommended), nothing essential', function () {
    const r = analyze('Create a calculator using Python.');
    expect(r.overall.status).toBe('improvable');
    expect(r.summary.missingEssential).toEqual([]);
    expect(r.summary.missingOptional.map(function (i) { return i.ruleId; })).toEqual(['CODE-REQUIREMENTS']);
  });
  it('"Explain machine learning." needs audience and scope', function () {
    const r = analyze('Explain machine learning.');
    expect(r.summary.missingOptional.map(function (i) { return i.ruleId; })).toEqual(['EDU-AUDIENCE', 'EDU-SCOPE']);
    expect(dim(r, 'context').status).toBe('needs-improvement');
    expect(dim(r, 'specificity').status).toBe('needs-improvement');
  });
  it('"Write an email for job." needs recipient and tone', function () {
    const r = analyze('Write an email for job.');
    expect(r.summary.missingOptional.map(function (i) { return i.ruleId; })).toEqual(['EMAIL-RECIPIENT', 'EMAIL-TONE']);
    expect(r.summary.missingEssential).toEqual([]);
  });
});

describe('analyzer: categories and mixed prompts', function () {
  const BY_CATEGORY = [
    ['Fix my code, it is not working.', 'coding', 'content', 'weak'],
    ['Write an essay.', 'writing', 'content', 'weak'],
    ['Analyze sales data.', 'data_analysis', 'objective', 'needs-improvement'],
    ['Create a marketing strategy.', 'business', 'context', 'needs-improvement'],
    ['Write a poem.', 'creative_writing', 'content', 'needs-improvement'],
    ['Solve this equation.', 'mathematics', 'content', 'weak'],
    ['Write documentation.', 'technical_documentation', 'content', 'weak'],
    ['Should I buy a laptop or a tablet?', 'general_question', 'context', 'needs-improvement'],
    ['Make a plan.', 'planning', 'objective', 'weak'],
    ['Generate an image.', 'image_generation', 'content', 'weak'],
    ['Research artificial intelligence.', 'research', 'specificity', 'needs-improvement']
  ];
  BY_CATEGORY.forEach(function (c) {
    it(c[1] + ': ' + c[2] + ' is ' + c[3] + ' for "' + c[0] + '"', function () {
      const r = analyze(c[0]);
      expect(r.category.primary).toBe(c[1]);
      expect(dim(r, c[2]).status).toBe(c[3]);
    });
  });

  it('mixed prompt reports both categories and is not penalised for the secondary one', function () {
    const r = analyze('Explain recursion in Python with examples for beginners.');
    expect(r.category.isMixed).toBe(true);
    expect(r.category.secondary).toContain('coding');
    expect(r.overall.status).toBe('well-defined');
  });

  it('mixed prompt applies essential checks of the secondary category', function () {
    const r = analyze('Write Python code to analyze sales data from a CSV file.');
    expect(r.summary.missingEssential.map(function (i) { return i.ruleId; })).toContain('DATA-DATASET');
  });
});

describe('analyzer: multilingual prompts', function () {
  it('Hindi: audience and level are recognised', function () {
    const r = analyze('मशीन लर्निंग कक्षा 9 के छात्रों के लिए आसान भाषा में समझाइए');
    expect(r.language.primary).toBe('hi');
    expect(dim(r, 'context').strengths[0].evidence[0]).toContain('छात्र');
  });
  it('Gujarati: missing email purpose is detected', function () {
    const r = analyze('ગુજરાતીમાં ઈમેલ લખો');
    expect(r.language.primary).toBe('gu');
    expect(r.summary.missingEssential.map(function (i) { return i.ruleId; })).toEqual(['EMAIL-PURPOSE']);
    expect(dim(r, 'languageConsistency').status).toBe('strong');
  });
  it('Hinglish: analysed like its English equivalent plus a reply-language note', function () {
    const en = analyze('Explain machine learning');
    const hi = analyze('mujhe machine learning samjhao');
    expect(hi.category.primary).toBe(en.category.primary);
    const enIds = allItems(en).map(function (i) { return i.ruleId; });
    const hiIds = allItems(hi).map(function (i) { return i.ruleId; });
    enIds.forEach(function (id) { expect(hiIds).toContain(id); });
    expect(hiIds).toContain('U-RESPONSE-LANGUAGE');
  });
  it('mixed script: Hindi with English technical terms', function () {
    const r = analyze('Python में calculator बनाओ');
    expect(r.language.isMixed).toBe(true);
    expect(r.category.primary).toBe('coding');
    expect(dim(r, 'specificity').strengths[0].evidence).toEqual(['python']);
  });
  it('Gujarati translation with source text and target language has no essential gaps', function () {
    const r = analyze('આ વાક્યનું અંગ્રેજીમાં ભાષાંતર કરો: હું શાળાએ જાઉં છું');
    expect(r.summary.missingEssential).toEqual([]);
  });
});

describe('analyzer: short, long and edge-case prompts', function () {
  it('empty prompt: one essential gap, every other dimension not applicable', function () {
    const r = analyze('');
    expect(r.overall.status).toBe('empty');
    expect(r.summary.missingEssential.map(function (i) { return i.ruleId; })).toEqual(['U-EMPTY']);
    r.dimensions.forEach(function (d) {
      if (d.id !== 'completeness') expect(d.status).toBe('not-applicable');
    });
  });
  it('whitespace-only prompt behaves like empty', function () {
    expect(analyze('  \n\t ').overall.status).toBe('empty');
  });
  it('punctuation or emoji only does not crash and asks for a task', function () {
    ['???', '😀😀', '...'].forEach(function (p) {
      const r = analyze(p);
      expect(['empty', 'incomplete']).toContain(r.overall.status);
    });
  });
  it('single word prompt asks for a task', function () {
    expect(analyze('Python').summary.missingEssential.map(function (i) { return i.ruleId; })).toContain('U-NO-TASK');
  });
  it('very long prompt (2,000+ words) is analysed quickly and deterministically', function () {
    let long = '';
    for (let i = 0; i < 200; i++) long += 'Our team needs a clear onboarding guide for new developers joining the payments service. ';
    const start = Date.now();
    const a = analyze('Write documentation. ' + long);
    const ms = Date.now() - start;
    expect(ms).toBeLessThan(1500);
    expect(JSON.stringify(analyze('Write documentation. ' + long))).toBe(JSON.stringify(a));
    // Judged for saying the same sentence 200 times, not for its length.
    expect(dim(a, 'structure').status).toBe('not-applicable');
    expect(dim(a, 'clarity').status).toBe('needs-improvement');
  });
  it('prompt that is only pasted code still recognises the material', function () {
    const r = analyze('```python\ndef add(a, b):\n    return a + b\n```');
    expect(dim(r, 'content').strengths[0].text).toBe('Includes the code to work on.');
  });
  it('accepts a plain string as input', function () {
    expect(ANALYZER.analyze('Explain machine learning.').category.primary).toBe('education');
  });
});

describe('analyzer: system prompt and user prompt stay separate', function () {
  const input = { userPrompt: 'Explain machine learning.', systemPrompt: 'You are a patient tutor for beginners. Answer in simple English.' };

  it('returns both prompts exactly as given and does not mutate the input', function () {
    const before = JSON.stringify(input);
    const r = ANALYZER.analyze(input);
    expect(JSON.stringify(input)).toBe(before);
    expect(r.input.userPrompt).toBe(input.userPrompt);
    expect(r.input.systemPrompt).toBe(input.systemPrompt);
  });

  it('analyses the user prompt as the task; the system prompt only fills background', function () {
    const r = ANALYZER.analyze({ userPrompt: 'Write a poem about the sea.', systemPrompt: 'You are a Python coding assistant. Fix bugs in code.' });
    expect(r.category.primary).toBe('creative_writing');
    expect(allItems(r).map(function (i) { return i.ruleId; })).notToContain('CODE-SNIPPET-MISSING');
  });

  it('system prompt context removes the matching suggestion', function () {
    const without = ANALYZER.analyze({ userPrompt: 'Explain machine learning.' });
    const withSys = ANALYZER.analyze(input);
    expect(allItems(without).map(function (i) { return i.ruleId; })).toContain('EDU-AUDIENCE');
    expect(allItems(withSys).map(function (i) { return i.ruleId; })).notToContain('EDU-AUDIENCE');
    expect(withSys.meta.usesSystemPrompt).toBe(true);
  });

  it('a system prompt alone does not count as a task', function () {
    expect(ANALYZER.analyze({ userPrompt: '', systemPrompt: 'You are helpful.' }).overall.status).toBe('empty');
  });
});

describe('analyzer: user-facing text', function () {
  it('explanations and strengths never expose rule ids or internal names', function () {
    ['Fix my code', 'Write an email.', 'Plan a 3-day trip to Goa.', 'mujhe machine learning samjhao'].forEach(function (p) {
      const r = analyze(p);
      r.dimensions.forEach(function (d) {
        const text = d.explanation + ' ' + d.strengths.map(function (s) { return s.text; }).join(' ');
        expect(/[A-Z]+-[A-Z]+|ctx|undefined|null|\[object/.test(text)).toBe(false);
      });
    });
  });
});
