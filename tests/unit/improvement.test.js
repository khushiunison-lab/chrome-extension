/* Improve Prompt engine (Phase 5). */
const IMP = PromptCraft.require('improver');
const IKIT = PromptCraft.require('improveKit');
const ILANG = PromptCraft.require('improveLanguage');
const ISTRAT = PromptCraft.require('improveStrategies');
const ILEX = PromptCraft.require('lexicon');
const ITU = PromptCraft.require('textUtils');

function imp(user, system) { return IMP.improve({ userPrompt: user, systemPrompt: system || '' }); }
function out(user, system) { return imp(user, system).improvedPrompt; }
/* The first sentence (the task), and everything added after it. */
function taskOf(text) { return IKIT.sentencesIn(text.split('\n')[0])[0]; }
function afterTask(text) { return text.slice(taskOf(text).length).trim(); }
/* Points are joined into sentences, so their first letter and full stop may change. */
function says(text, point) { return text.toLowerCase().indexOf(point.toLowerCase().replace(/\.$/, '')) !== -1; }

/* A broad corpus used by the property tests below. */
const CORPUS = [
  'Create a calculator using Python.', 'Explain machine learning.', 'Write an email for job.', 'Make a website.',
  'Fix my code', 'Debug my program, it crashes.', 'Write a function to reverse a string.', 'What are the best laptops?',
  'How to lose weight?', 'Write an article on remote work.', 'Write an essay.', 'Proofread my paragraph.', 'Write a poem.',
  'Write a story about a dragon.', 'Write an email.', 'Reply to this email politely.', 'Write an email to my manager asking for leave.',
  'Translate this paragraph.', 'Translate "good morning" to Hindi.', 'Summarize this article.', 'Research renewable energy.',
  'Analyze sales data.', 'Give me a marketing plan.', 'Solve 2x + 3 = 7', 'Solve this equation.', 'Write a README for my project.',
  'Make a timetable for my exams.', 'Plan a trip to Goa.', 'Create a workout plan.', 'Generate an image.',
  'Create a picture of a lighthouse on a cliff during a storm.', 'Write Python code to analyze sales data from a CSV file.',
  'Explain photosynthesis.', 'Explain the French Revolution.', 'Teach me Python.', 'Can you explain how vaccines work?',
  'Write a cover letter.', 'Write a SQL query to find the top 5 customers by total order value.',
  'Create a SWOT analysis for a small bakery.', 'Write a C++ program that reads 10 numbers and prints the largest — use arrays & handle negative numbers!!',
  'Summarize this article: The council voted on Tuesday to expand the bike network by 40 km over three years. Critics say it costs too much.',
  'Fix this code: ```def add(a, b): return a - b``` It returns -1 instead of 5 for add(2, 3).',
  'Create a REST API in Node.js with Express for a library system. It should support adding, borrowing and returning books. Use MongoDB and include input validation and error handling.',
  'I am a teacher and I want to plan lessons for my class 8 students on fractions. They struggle with adding fractions with different denominators. I have 5 lessons of 40 minutes each. I need activities, worksheets and a short quiz at the end. Make it engaging and practical. Also include homework ideas for each lesson.',
  'मशीन लर्निंग समझाइए', 'मुझे पायथन सिखाओ', 'python me ek calculator banao', 'mujhe machine learning samjhao',
  'ગુજરાતીમાં ઈમેલ લખો', 'મશીન લર્નિંગ સમજાવો', 'python ma calculator banavo', 'પાયથનમાં કેલ્ક્યુલેટર બનાવો',
  'mane machine learning samjavo', 'Python mein ek to-do list app banao', 'write a poem on rain in hindi',
  'machine learning', 'hello', 'Write something about stuff etc.',
  // prompts from the two held-out reviews (kept as regression corpus)
  'Build a weather app.',
  'Create a number guessing game in Java.',
  'Write a script to rename files.',
  'My JavaScript code is not working.',
  'Why am I getting an error?',
  'Explain blockchain.',
  'Explain the water cycle.',
  'Explain World War 2.',
  'Teach me guitar.',
  'Explain democracy.',
  'Which phone should I buy?',
  'Who invented the telephone?',
  'Write a blog post.',
  'Write a LinkedIn post about my promotion.',
  'Rewrite this paragraph.',
  'Write a speech for my sister\'s wedding.',
  'Write a song.',
  'Write a short story about a lost robot.',
  'Write a complaint email.',
  'Write a resignation email.',
  'Write a polite email to my professor asking for an extension on my assignment due Friday.',
  'Translate this to Spanish.',
  'Summarize the meeting notes.',
  'Research climate change.',
  'Find trends in my website traffic data.',
  'Create a pitch for my startup.',
  'Find the derivative.',
  'What is 15% of 240?',
  'Write API documentation.',
  'Plan my wedding.',
  'Create a diet plan.',
  'Draw a cat.',
  'stuff',
  'कंप्यूटर नेटवर्क समझाइए',
  'मेरे बॉस को ईमेल लिखो',
  'જાવામાં કેલ્ક્યુલેટર બનાવો',
  'mujhe blockchain samjhao',
  'ek kavita likho',
  'Goa trip plan karo',
  'આ લેખનો સારાંશ આપો',
  'Make a chatbot.',
  'Build a tic tac toe game in Python.',
  'This function returns the wrong value.',
  'Explain inflation.',
  'Explain the nitrogen cycle.',
  'Teach me chess.',
  'What is the best programming language to learn?',
  'When did India become independent?',
  'Write a paragraph.',
  'Write an Instagram caption for my bakery\'s new cake.',
  'Shorten this text.',
  'Write a haiku.',
  'Write a funny poem about my cat.',
  'Write an email to my teacher.',
  'Write a meeting request email.',
  'Translate my essay.',
  'Summarize this video.',
  'Research electric cars.',
  'Analyze customer feedback data.',
  'Give me a business plan.',
  'Solve this word problem.',
  'Write a user guide.',
  'Make a study plan.',
  'Plan a birthday party.',
  'Create a logo.',
  'blockchain',
  'प्रकाश संश्लेषण समझाइए',
  'એક વાર્તા લખો',
  'leave ke liye email likho',
  'mane python ma to-do list app banavi aapo',
  // prompts from the final held-out review
  "Build a mobile app.",
  "Create a stopwatch in JavaScript.",
  "My React app shows a blank page.",
  "Explain gravity.",
  "Explain the Industrial Revolution.",
  "Teach me Excel.",
  "Which is the best camera for beginners?",
  "What is the boiling point of water?",
  "Write an article.",
  "Paraphrase this sentence.",
  "Write a product description for my handmade candles.",
  "Write a short story.",
  "Write song lyrics.",
  "Write an email asking for a refund for a damaged phone.",
  "Write an apology email.",
  "Translate this email into German.",
  "Summarize this chapter.",
  "Research artificial intelligence in healthcare.",
  "Analyze my monthly expenses.",
  "Do a SWOT analysis.",
  "Calculate the area.",
  "Document my code.",
  "Create a weekly meal plan.",
  "Plan a 5-day trip to Japan.",
  "Generate a picture of a sunset.",
  "python",
  "डीएनए समझाइए",
  "मेरा कोड काम नहीं कर रहा",
  "નોકરી માટે ઈમેલ લખો",
  "mujhe photosynthesis samjhao"
];

describe('improve: approved examples (exact output)', function () {
  it('Example 1: "Create a calculator using Python."', function () {
    expect(out('Create a calculator using Python.')).toBe('Create a calculator application using Python. ' +
      'Support addition, subtraction, multiplication, and division. Accept numerical input from the user and display the calculation result clearly. ' +
      'Handle invalid inputs and division by zero, and write clean, readable, and well-structured code. ' +
      'Provide the complete code with a short explanation of how to run it.');
  });
  it('Example 2: "Explain machine learning."', function () {
    expect(out('Explain machine learning.')).toBe('Explain Machine Learning in simple English for a beginner. ' +
      'Include a definition of Machine Learning, how it works, the main types of Machine Learning, real-life examples, and its advantages and limitations. ' +
      'Use simple explanations and practical examples.');
  });
  it('Example 3: "Write an email for job."', function () {
    expect(out('Write an email for job.')).toBe('Write a professional job application email. Use a polite and professional tone, and clearly express interest in the job opportunity. ' +
      "Briefly introduce the applicant's qualifications and mention relevant skills. End with a professional closing. " +
      'Include a suitable subject line, and keep the email concise and easy to understand.');
  });
});

describe('improve: strategies', function () {
  it('has a separate strategy for every category, debugging and other', function () {
    ['general_question', 'education', 'coding', 'debugging', 'writing', 'creative_writing', 'business', 'email', 'research',
      'data_analysis', 'summarization', 'translation', 'mathematics', 'technical_documentation', 'planning', 'image_generation', 'other']
      .forEach(function (id) { expect(ISTRAT.ids).toContain(id); });
  });
  it('every language bundle has all five languages', function () {
    expect(ILANG.missingTranslations()).toEqual([]);
  });
  const cases = [
    ['Write a function to reverse a string.', 'coding', ['[programming language]', 'edge cases']],
    ['Fix my code', 'debugging', ['Provide the corrected code.', '[Paste your code here]']],
    ['Explain photosynthesis.', 'education', ['The main stages']],
    ['Explain the French Revolution.', 'education', ['Background and main causes.']],
    ['Teach me Python.', 'education', ['Short practice exercises.']],
    ['What are the best laptops?', 'general_question', ['[your needs', 'Compare the main options.']],
    ['Write an essay.', 'writing', ['thesis statement', '[topic]']],
    ['Proofread my paragraph.', 'writing', ['Correct grammar, spelling, and punctuation.', '[Paste the text here]']],
    ['Write a poem.', 'creative_writing', ['[topic or theme]', 'Vivid imagery']],
    ['Write an email.', 'email', ['[recipient]', '[purpose of the email]']],
    ['Reply to this email politely.', 'email', ['[Paste the email you received here]']],
    ['Translate this paragraph.', 'translation', ['[target language]', 'word-for-word']],
    ['Summarize this article.', 'summarization', ['Summarize the following article.', '[Paste the text here]']],
    ['Research renewable energy.', 'research', ['[the specific aspect', 'Use reliable sources and cite them.']],
    ['Analyze sales data.', 'data_analysis', ['Analyze the following sales data.', 'Identify trends, patterns, and outliers.']],
    ['Give me a marketing plan.', 'business', ['[your business or product', 'marketing channels']],
    ['Create a business plan.', 'business', ['executive summary']],
    ['Solve this equation.', 'mathematics', ['[Write the full problem or equation here]', 'final answer']],
    ['Write a README for my project.', 'technical_documentation', ['Installation steps.', '[project name and what it does]']],
    ['Make a timetable for my exams.', 'planning', ['[list your subjects]', 'revision']],
    ['Plan a trip to Goa.', 'planning', ['day-by-day itinerary']],
    ['Create a workout plan.', 'planning', ['warm-up']],
    ['Generate an image.', 'image_generation', ['[main subject and scene]', '[art style']],
    ['Write a cover letter.', 'writing', ['[job title and company]']],
    ['Write a SQL query to find the top 5 customers by total order value.', 'coding', ['[table names and their columns]']]
  ];
  cases.forEach(function (c) {
    it(c[1] + ': "' + c[0] + '"', function () {
      const r = imp(c[0]);
      expect(r.strategy).toBe(c[1]);
      expect(r.improvedPrompt === r.original.userPrompt).toBeFalsy();
      c[2].forEach(function (s) { expect([s, says(r.improvedPrompt, s)]).toEqual([s, true]); });
    });
  });
  it('different categories produce genuinely different improvements', function () {
    const seen = {};
    const prompts = ['Create a calculator using Python.', 'Explain machine learning.', 'Write an email for job.', 'Fix my code',
      'What are the best laptops?', 'Write an essay.', 'Write a poem.', 'Translate this paragraph.', 'Summarize this article.',
      'Research renewable energy.', 'Analyze sales data.', 'Give me a marketing plan.', 'Write a README for my project.',
      'Plan a trip to Goa.', 'Generate an image.'];
    prompts.forEach(function (p) {
      const key = afterTask(out(p));
      expect(key.length).toBeGreaterThan(0);
      expect(seen[key] || null).toBe(null);
      seen[key] = p;
    });
  });
  it('debugging is not chosen for "build it with error handling"', function () {
    expect(imp('Write a Python function that parses a date and include error handling.').strategy === 'debugging').toBeFalsy();
  });
});

describe('improve: preserves intent and information', function () {
  it('keeps every content word of the original (whole corpus), except replaced vague filler', function () {
    // A rewritten vague request may drop filler such as "stuff" or "etc.", never a topic word.
    const FILLER = ['stuff', 'etc', 'things', 'whatever', 'info', 'information', 'details'];
    CORPUS.forEach(function (p) {
      const r = imp(p);
      const lost = IKIT.lostWords(p, r.improvedPrompt).filter(function (w) { return r.strategy !== 'vague_request' || FILLER.indexOf(w) === -1; });
      expect([p, lost]).toEqual([p, []]);
    });
  });
  it('keeps code blocks byte-for-byte', function () {
    const code = '```js\nconst x = a  +  b;   // keep spacing\n```';
    const r = out('Fix my code:\n' + code + '\nIt returns NaN.');
    expect(r).toContain(code);
  });
  it('keeps pasted text unchanged', function () {
    const text = 'The council voted on Tuesday to expand the bike network by 40 km over three years.';
    expect(out('Summarize this: ' + text)).toContain(text);
  });
  it('keeps numbers, names and constraints the user gave', function () {
    const r = out('Plan a 3-day trip to Goa for two people on a budget of ₹20,000.');
    ['3-day', 'Goa', 'two people', '₹20,000'].forEach(function (s) { expect(r).toContain(s); });
  });
  it('does not change the task verb or the subject', function () {
    expect(out('Create a calculator using Python.').indexOf('Create a calculator')).toBe(0);
    expect(out('Write a poem.').indexOf('Write a poem')).toBe(0);
    expect(out('Explain photosynthesis.').indexOf('Explain photosynthesis')).toBe(0);
    expect(out('Analyze sales data.')).toContain('sales data');
  });
  it('keeps the user\'s own audience, tone and level instead of adding defaults', function () {
    expect(out('Explain machine learning to a class 7 student.')).notToContain('beginner');
    expect(out('Explain quantum computing in depth for experts.')).notToContain('simple English');
    expect(out('Write a friendly email to my team about the new office.')).notToContain('polite and professional');
  });
  it('the input object is not modified', function () {
    const input = Object.freeze({ userPrompt: 'Write a poem.', systemPrompt: 'Be brief.' });
    const r = IMP.improve(input);
    expect(input.userPrompt).toBe('Write a poem.');
    expect(r.original).toEqual({ userPrompt: 'Write a poem.', systemPrompt: 'Be brief.' });
  });
});

describe('improve: does not invent details', function () {
  it('never adds a programming language the user did not name', function () {
    CORPUS.forEach(function (p) {
      const before = ITU.findTerms(ITU.prepare(p), ILEX.PROGRAMMING_LANGUAGES);
      const after = ITU.findTerms(ITU.prepare(out(p).replace(/\[[^\]]*\]/g, '')), ILEX.PROGRAMMING_LANGUAGES);
      after.forEach(function (lang) { expect([p, before.indexOf(lang) !== -1 || lang === 'sql' && /sql/i.test(p)]).toEqual([p, true]); });
    });
  });
  it('adds no numbers, dates or amounts that the user did not give (outside placeholders)', function () {
    const allowed = /5 (bullet points|बुलेट पॉइंट|બુલેટ પોઇન્ટ)|3×3/g; // documented defaults
    CORPUS.forEach(function (p) {
      const added = out(p).replace(/\[[^\]]*\]/g, '').replace(allowed, '');
      (added.match(/\d+/g) || []).forEach(function (n) { expect([p, n, p.indexOf(n) !== -1]).toEqual([p, n, true]); });
    });
  });
  it('asks with a placeholder instead of guessing missing personal details', function () {
    expect(out('Write an email.')).toContain('[recipient]');
    expect(out('Make a website.')).toContain('[programming language]');
    expect(out('Write a cover letter.')).toContain('[job title and company]');
  });
  it('a bare topic or greeting asks for clarification instead of inventing a task', function () {
    ['machine learning', 'hello'].forEach(function (p) {
      const r = imp(p);
      expect(r.status).toBe('needs-clarification');
      expect(r.clarification).toBeTruthy();
      expect(r.improvedPrompt.toLowerCase()).toBe(p);
    });
  });
  it('a vague request without a real topic gets a [topic] placeholder instead of a guessed topic', function () {
    const r = imp('Write something about stuff etc.');
    expect(r.status).toBe('needs-input');
    expect(r.placeholders).toEqual(['[topic]']);
    expect(/\bstuff\b|\betc\b/.test(r.improvedPrompt)).toBe(false);
  });
  it('vague wording that no strategy can rewrite is still reported, not called good', function () {
    const r = imp('Do the thing with the stuff.');
    expect(r.status === 'already-good').toBe(false);
  });
});

describe('improve: natural output without internal information', function () {
  const FORBIDDEN = [/\b[A-Z]{2,}(?:-[A-Z]+)+\b/, /promptcraft/i, /\bscore\b/i, /\bseverity\b/i, /\bdimension/i, /\brule\b/i,
    /system prompt/i, /prompt engineering/i, /clarity, specificity/i, /as an ai/i, /analy[sz]e this prompt/i, /improved prompt/i];
  it('no rule ids, scores, engine or developer wording in any improved prompt', function () {
    CORPUS.forEach(function (p) {
      const r = out(p);
      FORBIDDEN.forEach(function (re) { if (!re.test(p)) expect([p, re.test(r)]).toEqual([p, false]); });
    });
  });
  it('the result keeps the prompt separate from the analysis metadata', function () {
    const r = imp('Analyze sales data.');
    expect(typeof r.improvedPrompt).toBe('string');
    ['original', 'category', 'changes', 'preserved', 'missingInfo', 'status', 'placeholders'].forEach(function (k) { expect(r[k] !== undefined).toBeTruthy(); });
    expect(r.changes.length).toBeGreaterThan(0);
    expect(r.improvedPrompt).notToContain(r.changes[0]);
  });
  it('leak guard rejects internal text', function () {
    expect(IMP.leaks('Fix it. CODE-LANGUAGE', 'Fix it.', '').length).toBeGreaterThan(0);
    expect(IMP.leaks('Your score is 80.', 'Fix it.', '').length).toBeGreaterThan(0);
    expect(IMP.leaks('Explain DNS simply.', 'Explain DNS.', '').length).toBe(0);
  });
  it('is not unnecessarily long', function () {
    CORPUS.forEach(function (p) { expect([p, ITU.wordCount(out(p)) <= 130]).toEqual([p, true]); });
  });
  it('has no repeated sentences', function () {
    CORPUS.forEach(function (p) {
      const lines = IKIT.sentencesIn(out(p));
      expect([p, lines.filter(function (l, i) { return lines.indexOf(l) !== i; })]).toEqual([p, []]);
    });
  });
});

describe('improve: system prompt', function () {
  const SYS = 'You are a patient tutor for class 6 students. Always reply in simple language.';
  it('never modifies or copies the system prompt', function () {
    const r = imp('Explain machine learning.', SYS);
    expect(r.original.systemPrompt).toBe(SYS);
    expect(r.improvedPrompt).notToContain('patient tutor');
    expect(r.improvedPrompt).notToContain('Always reply');
  });
  it('uses the system prompt as context: no default audience when it sets one', function () {
    expect(out('Explain machine learning.', SYS)).notToContain('for a beginner');
    expect(out('Explain machine learning.')).toContain('for a beginner');
  });
  it('a system prompt alone is never improved into the user prompt', function () {
    const r = imp('', SYS);
    expect(r.status).toBe('empty');
    expect(r.improvedPrompt).toBe('');
  });
});

describe('improve: already good and repeated improvement', function () {
  const GOOD = ['What is the capital of France?', 'How to lose weight?', 'Translate "good morning" to Hindi.',
    'Explain recursion in Python with examples for beginners.',
    'Write a 500-word blog post about the benefits of yoga for office workers, in a friendly tone.',
    'Fix this code: ```def add(a, b): return a - b``` It returns -1 instead of 5 for add(2, 3).',
    'Create a SWOT analysis for a small bakery.'];
  GOOD.forEach(function (p) {
    it('keeps a good prompt as it is: "' + p.slice(0, 50) + '"', function () {
      const r = imp(p);
      expect(r.status).toBe('already-good');
      expect(r.improvedPrompt).toBe(p);
    });
  });
  it('only tidies spacing and capitalisation of a good prompt', function () {
    const r = imp('  what is   the capital of France?  ');
    expect(r.improvedPrompt).toBe('What is the capital of France?');
    expect(r.status).toBe('already-good');
  });
  it('improving the improved prompt changes nothing (whole corpus)', function () {
    CORPUS.forEach(function (p) {
      const once = out(p);
      expect([p, out(once)]).toEqual([p, once]);
    });
  });
  it('long detailed prompts are refined, not rewritten', function () {
    const p = CORPUS[43];
    const r = imp(p);
    expect(r.improvedPrompt.indexOf(p)).toBe(0);
  });
  it('a strong prompt with a missing recommended detail gets only one added sentence', function () {
    const p = 'Summarize this article: The council voted on Tuesday to expand the bike network by 40 km over three years. Critics say it costs too much.';
    const r = imp(p);
    expect(r.mode).toBe('refine');
    expect(r.improvedPrompt).toBe('Summarize this article. Keep it to [length, e.g. 5 bullet points or 150 words]. Here is the text: ' + p.slice('Summarize this article: '.length));
  });
  it('a long unstructured prompt is organised without dropping any sentence', function () {
    const p = 'I need a plan for my small online shop that sells handmade candles and soaps to customers in my city. ' +
      'Sales were slow over the last few months and I want to understand why that happened and what to change. ' +
      'I post on Instagram twice a week but I get very few likes and almost no orders come from there. ' +
      'My prices are a bit higher than the shops nearby because I use natural ingredients and nice packaging. ' +
      'Please suggest practical things I can try next month without spending much money on ads.';
    const r = imp(p);
    ITU.sentences(p).forEach(function (s) { expect(r.improvedPrompt).toContain(s); });
  });
  it('improved prompts score at least as well as the original', function () {
    CORPUS.forEach(function (p) {
      const r = imp(p);
      expect([p, r.scoreAfter >= r.scoreBefore]).toEqual([p, true]);
    });
  });
});

describe('improve: multilingual', function () {
  function added(p) { return out(p).split(/[।.]\s+/).filter(function (l) { return l.trim() && p.indexOf(l.trim()) === -1; }); }
  it('Hindi prompts are improved in Hindi (no English-only sentences)', function () {
    ['मशीन लर्निंग समझाइए', 'मुझे पायथन सिखाओ'].forEach(function (p) {
      added(p).forEach(function (l) { expect([p, l, /[ऀ-ॿ]/.test(l)]).toEqual([p, l, true]); });
    });
  });
  it('Gujarati prompts are improved in Gujarati', function () {
    ['મશીન લર્નિંગ સમજાવો', 'પાયથનમાં કેલ્ક્યુલેટર બનાવો', 'ગુજરાતીમાં ઈમેલ લખો'].forEach(function (p) {
      added(p).forEach(function (l) { expect([p, l, /[઀-૿]/.test(l)]).toEqual([p, l, true]); });
    });
  });
  it('Hinglish stays romanized Hindi, not English or Devanagari', function () {
    const r = out('python me ek calculator banao');
    expect(/[ऀ-ॿ]/.test(r)).toBeFalsy();
    expect(r).toContain('aur');
    expect(r).notToContain('Support addition');
  });
  it('romanized Gujarati stays romanized Gujarati', function () {
    const r = out('mane machine learning samjavo');
    expect(/[઀-૿]/.test(r)).toBeFalsy();
    expect(r).toContain('ane');
  });
  it('an English prompt that asks for an answer in Hindi stays an English prompt', function () {
    const r = out('write a poem on rain in hindi');
    expect(r).toContain('in hindi');
    expect(/[ऀ-ॿ]/.test(r)).toBeFalsy();
  });
  it('languages outside the supported set are not translated or rewritten', function () {
    const r = imp('Écris un poème sur la mer');
    expect(r.status).toBe('unsupported-language');
    expect(r.improvedPrompt).toBe('Écris un poème sur la mer');
  });
  it('a Hindi prompt with missing essentials gets Hindi placeholders', function () {
    const r = out('मेरा कोड ठीक करो');
    expect(r).toContain('[अपना कोड यहाँ पेस्ट करें]');
  });
});

describe('improve: mixed categories and special input', function () {
  it('code + data analysis asks for code steps and the data', function () {
    const r = imp('Write Python code to analyze sales data from a CSV file.');
    expect(r.improvedPrompt).toContain('Load the data');
    expect(r.improvedPrompt).toContain('Here is the data: [Paste the data');
    expect(r.improvedPrompt).toContain('well-commented code');
  });
  it('a marketing plan detected as planning uses the business strategy', function () {
    expect(imp('Give me a marketing plan.').strategy).toBe('business');
  });
  it('special characters are kept', function () {
    const p = 'Write a C++ program that reads 10 numbers and prints the largest — use arrays & handle negative numbers!!';
    expect(out(p)).toContain(p);
  });
  it('emoji and symbols do not break improvement', function () {
    const r = imp('Write a poem 🌧️ about rain & coffee ☕');
    expect(r.improvedPrompt).toContain('🌧️');
    expect(r.improvedPrompt).toContain('☕');
  });
  it('empty and whitespace-only prompts', function () {
    ['', '   ', '\n\n'].forEach(function (p) {
      const r = imp(p);
      expect(r.status).toBe('empty');
      expect(r.improvedPrompt).toBe('');
    });
  });
  it('missing essential information is listed and marked', function () {
    const r = imp('Translate this paragraph.');
    expect(r.status).toBe('needs-input');
    expect(r.placeholders).toContain('[target language]');
    expect(r.placeholders).toContain('[Paste the text here]');
  });
  it('is deterministic', function () {
    CORPUS.slice(0, 20).forEach(function (p) { expect(JSON.stringify(imp(p))).toBe(JSON.stringify(imp(p))); });
  });
});

describe('improve: regressions found in held-out review', function () {
  const RULES = PromptCraft.require('rules');
  function ids(p) { return RULES.run({ userPrompt: p }).findings.map(function (f) { return f.id; }); }
  it('a recipient is not the purpose of an email (en, hi, gu, Hinglish)', function () {
    ['Write an email to my manager.', 'मेरे बॉस को ईमेल लिखो', 'મારા મેનેજરને ઈમેલ લખો', 'boss ko email likho', 'Write an email to Dr. Shah.']
      .forEach(function (p) { expect([p, ids(p).indexOf('EMAIL-PURPOSE') !== -1]).toEqual([p, true]); });
    ['Write an email to my manager asking for leave.', 'Write an email to HR about my salary slip.', 'Write an email for job.']
      .forEach(function (p) { expect([p, ids(p).indexOf('EMAIL-PURPOSE') !== -1]).toEqual([p, false]); });
  });
  it('"error handling" as a requirement is not reported as a bug', function () {
    ['Create a REST API in Node.js and include input validation and error handling.', 'Write a Python function that handles invalid input and errors gracefully.']
      .forEach(function (p) { expect([p, ids(p).indexOf('CODE-ERROR-DETAILS') !== -1]).toEqual([p, false]); });
    expect(ids('My Python code shows an error.').indexOf('CODE-ERROR-DETAILS') !== -1).toBeTruthy();
  });
  it('Hindi and Gujarati programming-language names are recognised', function () {
    expect(imp('પાયથનમાં કેલ્ક્યુલેટર બનાવો').category.primary).toBe('coding');
    expect(ids('पायथन में कैलकुलेटर बनाओ').indexOf('CODE-LANGUAGE')).toBe(-1);
  });
  it('type-only emails ask for the specifics', function () {
    expect(out('Write a complaint email.')).toContain('about [the problem]');
    expect(out('Write a follow-up email.')).toContain('[what you are following up on]');
    expect(out('Write a thank you email.')).toContain('[what you are thankful for]');
  });
  it('"this" is replaced by "the following text" only when the text is placed below', function () {
    expect(taskOf(out('Translate this to Spanish.'))).toBe('Translate the following text to Spanish.');
    expect(taskOf(out('Summarize this.'))).toBe('Summarize the following text.');
  });
  it('an unspecific "for my startup" asks about the business', function () {
    expect(out('Create a pitch for my startup.')).toContain('[your business or product');
    expect(out('Create a SWOT analysis for a small bakery.')).notToContain('[your business');
  });
  it('scripts get run instructions, functions get example calls', function () {
    expect(out('Write a script to rename files.')).toContain('how to run it');
    expect(out('Write a function to reverse a string.')).toContain('example calls');
  });
});

describe('improve: safety nets', function () {
  it('falls back to the user\'s own sentence when a rewrite would lose a word', function () {
    // The email rewrite would turn "thank-you" into "thank you"; the user's wording wins.
    const r = out('Write a thank-you email.');
    expect(taskOf(r)).toBe('Write a thank-you email.');
    expect(IKIT.lostWords('Write a thank-you email.', r)).toEqual([]);
  });
  it('an audience set in the system prompt replaces the default audience (expanded prompt)', function () {
    const SYS = 'You are a patient tutor for class 6 students. Always reply in simple language.';
    const withSys = imp('Explain photosynthesis.', SYS);
    expect(withSys.mode).toBe('expand');
    expect(withSys.improvedPrompt).notToContain('beginner');
    expect(withSys.improvedPrompt).notToContain('in simple English');
    expect(out('Explain photosynthesis.')).toContain('for a beginner');
  });
});

describe('improve: regressions found in the second held-out review', function () {
  it('a bug report without a task verb is improved as a debugging request', function () {
    const r = imp('This function returns the wrong value.');
    expect(r.strategy).toBe('debugging');
    expect(r.improvedPrompt).toContain('provide the corrected code.');
  });
  it('recommendation questions compare options instead of defining terms', function () {
    const r = out('What is the best programming language to learn?');
    expect(r).toContain('[your needs');
    expect(r).notToContain('Definition of');
  });
  it('editing verbs use editing goals even when detected as summarization', function () {
    const r = out('Shorten this text.');
    expect(r).toContain('remove repetition');
    expect(r).notToContain('summary');
  });
  it('a plan or logo with no business named asks about the business', function () {
    expect(out('Give me a business plan.')).toContain('[your business or product');
    expect(out('Create a logo.')).toContain('[your business or product');
    expect(out('Create a logo.')).notToContain('mood of the scene');
  });
  it('"Solve this word problem" asks for the problem', function () {
    expect(out('Solve this word problem.')).toContain('[Write the full problem or equation here]');
  });
});

describe('improve: regressions found in the final held-out review', function () {
  it('"Analyze my monthly expenses" asks for the data', function () {
    const r = imp('Analyze my monthly expenses.');
    expect(r.category.primary).toBe('data_analysis');
    expect(r.improvedPrompt).toContain('Here is the data: [Paste the data');
  });
  it('"Calculate the area" asks for the problem, but a complete problem is left alone', function () {
    expect(out('Calculate the area.')).toContain('[Write the full problem or equation here]');
    expect(out('Calculate the area of a circle with radius 5 cm.')).notToContain('[Write the full problem');
  });
});


describe('improve: vague requests are rewritten, not returned unchanged', function () {
  const V = PromptCraft.require('improve.strategy.vague_request');

  it('"Write something about AI." becomes a clear, structured task about AI', function () {
    const r = imp('Write something about AI.');
    expect(r.status).toBe('improved');
    expect(r.strategy).toBe('vague_request');
    expect(taskOf(r.improvedPrompt)).toBe('Write a clear and beginner-friendly introduction to Artificial Intelligence (AI).');
    expect(r.improvedPrompt).toContain('Include a definition of AI, how it works, the main types of AI, real-life examples, and its advantages and limitations.');
    expect(r.improvedPrompt).toContain('clear headings');
    expect(/\bsomething\b/i.test(r.improvedPrompt)).toBe(false);
    expect(r.scoreAfter).toBeGreaterThan(r.scoreBefore);
    expect(r.missingInfo.map(function (m) { return m.text; }).join(' ').indexOf('vague')).toBe(-1);
    expect(r.changes[0]).toContain('Write something about');
  });
  it('different vague phrasings are rewritten, keeping the topic exactly', function () {
    [['Write about dogs', 'Write a clear and beginner-friendly introduction to dogs.'],
     ['Tell me about climate change', 'Explain climate change in simple English for a beginner.'],
     ['Tell me something about photosynthesis.', 'Explain photosynthesis in simple English for a beginner.'],
     ['Can you tell me something about quantum computing?', 'Explain Quantum Computing in simple English for a beginner.'],
     ['Give me some info on the water cycle', 'Explain the water cycle in simple English for a beginner.'],
     ['Write something about the French Revolution', 'Write a clear and beginner-friendly introduction to the French Revolution.'],
     ['Write something about dogs and stuff', 'Write a clear and beginner-friendly introduction to dogs.']
    ].forEach(function (c) {
      const r = imp(c[0]);
      expect([c[0], r.status, taskOf(r.improvedPrompt)]).toEqual([c[0], 'improved', c[1]]);
      expect([c[0], IKIT.sentencesIn(r.improvedPrompt).length >= 3]).toEqual([c[0], true]);
      expect([c[0], r.improvedPrompt !== r.original.userPrompt]).toEqual([c[0], true]);
    });
  });
  it('the points to cover follow the kind of topic (technology, process, historical event, general)', function () {
    expect(out('Write something about blockchain')).toContain('Include a definition of Blockchain,');
    expect(out('Tell me about photosynthesis')).toContain('the main stages, explained step by step;');
    expect(out('Write something about the French Revolution')).toContain('Include the background and main causes,');
    expect(out('Write about dogs')).toContain('Include a short overview of dogs,');
  });
  it('missing information becomes a [placeholder], never an invented requirement', function () {
    [['Write something', '[topic]'], ['Tell me something', '[topic]'], ['Make it better', '[paste the text to improve'],
     ['Explain this', '[the topic or text you want explained]'], ['Explain this concept', '[the concept you want explained]'],
     ['Write something about my dog', '[the details you want included]']].forEach(function (c) {
      const r = imp(c[0]);
      expect([c[0], r.status]).toEqual([c[0], 'needs-input']);
      expect([c[0], r.improvedPrompt.indexOf(c[1]) !== -1]).toEqual([c[0], true]);
      expect([c[0], r.placeholders.length > 0]).toEqual([c[0], true]);
    });
  });
  it('the user\'s own details are kept: qualifiers, extra sentences, audience, length', function () {
    expect(taskOf(out('Write something about AI for my class presentation')))
      .toBe('Write a clear and beginner-friendly introduction to Artificial Intelligence (AI) for my class presentation.');
    expect(out('Write something about AI for my class presentation')).toContain('a definition of AI,');
    const long = out('Write something about AI. Make it 500 words.');
    expect(long).toContain('Make it 500 words.');
    expect(long.indexOf('Keep it concise')).toBe(-1);
    const kids = out('Write something about volcanoes for kids');
    expect(taskOf(kids)).toBe('Write a clear introduction to volcanoes for kids.');
    expect(kids.indexOf('beginner')).toBe(-1);
  });
  it('specific requests are not taken over (their own strategy or status applies)', function () {
    ['Explain blockchain', 'Write an essay about dogs', 'Write a poem about rain', 'Tell me a joke', 'Tell me about yourself',
     'Write about 300 words on AI', 'Tell me about the best laptop', 'Write an email to my manager asking for leave.'].forEach(function (p) {
      expect([p, imp(p).strategy === 'vague_request']).toEqual([p, false]);
    });
    expect(imp('Tell me about the best laptop').strategy).toBe('general_question');
  });
  it('only English prompts are rewritten this way; other languages keep their existing handling', function () {
    expect(V.parse({ en: false, attachment: null, instruction: 'AI के बारे में कुछ लिखो' })).toBe(null);
  });
});

describe('improve: meaning-level refinement of detailed prompts', function () {
  const CODING = 'Build a REST API in Node.js with Express and PostgreSQL for a booking system. It must be fast and secure. ' +
    'Users should be able to create, cancel and list bookings. Bookings must not overlap for the same room. ' +
    'Handle errors properly and make sure it is scalable.';
  const MIGRATION = 'Write a migration plan to move our monolith (Java 8, Spring, Oracle 12c) to microservices on Kubernetes. ' +
    'Downtime must be minimal. Data should be migrated safely. Some services will need to be rewritten. ' +
    'The plan should be done ASAP and must not exceed the budget. Use Kafka for events. Do not use any managed cloud database.';
  const BUSINESS = 'We need a commercial operating model for our B2B software company. The model should cover sales, customer success and partnerships. ' +
    'Pricing should be reviewed regularly. The team should be structured properly and handoffs between sales and customer success must be smooth. ' +
    'Reporting should be done on a regular basis and the process must be efficient. Include KPIs etc.';
  const SCRIPT = 'Create a Python script that reads CSV files from a folder and merges them into one Excel file. Only use pandas and openpyxl, no other libraries. ' +
    'Files may have different columns, handle that appropriately. Large files should be processed efficiently. The output should be clean and well formatted.';
  const MEDIUM = 'Write a blog post about remote work. It should be engaging and not too long. Add some tips and maybe a few statistics.';
  const sentences = function (t) { return t.split(/(?<=[.!?])\s+/).filter(Boolean); };

  it('vague requirements become specific, with placeholders for what only the user knows', function () {
    const c = out(CODING);
    expect(c).toContain('fast (target: [measurable target');
    expect(c).toContain('secure (security requirements: [');
    expect(c).toContain('scalable (expected load: [');
    expect(c).toContain('properly (explain the approach and why it was chosen)');
    const m = out(MIGRATION);
    expect(m).toContain('Downtime must be minimal (maximum acceptable: [value])');
    expect(m).toContain('ASAP (deadline: [date])');
    expect(m).toContain('budget of [amount]');
    expect(m).toContain('Some services ([which ones])');
    const b = out(BUSINESS);
    expect(b).toContain('Pricing should be reviewed by [owner or role] regularly ([how often');
    expect(b).toContain('Include KPIs and [any other items you need].');
    const d = out(MEDIUM);
    expect(d).toContain('engaging (for [target audience])');
    expect(d).toContain('not too long (length: [');
    expect(d).toContain('Add [number] tips and optionally a few statistics.');
  });
  it('every sentence, technology, number and restriction of the original is kept', function () {
    [CODING, MIGRATION, BUSINESS, SCRIPT, MEDIUM].forEach(function (p) {
      const r = imp(p);
      expect([p, IKIT.lostWords(p, r.improvedPrompt).filter(function (w) {
        return ['etc', 'maybe', 'some', 'few', 'appropriately'].indexOf(w) === -1;
      })]).toEqual([p, []]);
    });
    ['Node.js', 'Express', 'PostgreSQL', 'Bookings must not overlap for the same room.'].forEach(function (t) { expect(out(CODING)).toContain(t); });
    ['Java 8', 'Oracle 12c', 'Kubernetes', 'Use Kafka for events.', 'Do not use any managed cloud database.'].forEach(function (t) { expect(out(MIGRATION)).toContain(t); });
    expect(out(SCRIPT)).toContain('Only use pandas and openpyxl, no other libraries.');
  });
  it('missing essentials are added for the kind of task, without breaking stated restrictions', function () {
    expect(out(CODING)).toContain('include automated tests for the main cases and the edge cases.');
    expect(out(MIGRATION)).toContain('include a rollback plan for each step');
    expect(out(BUSINESS)).toContain('ame the role responsible for each area');
    expect(out(SCRIPT)).toContain('using only the allowed libraries');
    expect(out(CODING)).toContain('Before you finish, check the result against each requirement above');
  });
  it('makes no unsupported assumptions: no invented numbers, technologies or decisions', function () {
    [CODING, MIGRATION, BUSINESS, SCRIPT, MEDIUM].forEach(function (p) {
      const added = out(p).replace(/\[[^\]]*\]/g, '');
      (added.match(/\d+/g) || []).forEach(function (n) { expect([p, n, p.indexOf(n) !== -1]).toEqual([p, n, true]); });
    });
    expect(out(SCRIPT).indexOf('numpy')).toBe(-1);
    expect(out(MIGRATION).indexOf('AWS')).toBe(-1);
  });
  it('reports each meaning-level change and lists exactly what is still needed', function () {
    const r = imp(CODING);
    expect(r.status).toBe('needs-input');
    expect(r.semanticChanges).toBeGreaterThanOrEqual(4);
    expect(r.changes.join(' | ')).toContain('Asked for a measurable performance target for "fast".');
    const needs = r.missingInfo.map(function (m) { return m.text; });
    expect(needs.indexOf('The security requirements. For: "secure".') !== -1).toBe(true);
    expect(needs.indexOf('The expected load (users, records or requests). For: "scalable".') !== -1).toBe(true);
  });
  it('descriptions are not treated as instructions (no false rewrites)', function () {
    ['I regularly exercise. Suggest a weekly meal plan.', 'Maybe I am wrong, but explain recursion.',
     'Write a speech about how to secure funding for a startup.', 'Translate "a good day" into French.'].forEach(function (p) {
      expect([p, out(p).indexOf(p)]).toEqual([p, 0]);
    });
    expect(out('We sell cakes, breads etc. Write a short welcome message for our website.').indexOf('[any other items you need]')).toBe(-1);
  });
  it('formatting alone is not reported as an improvement', function () {
    ['I am preparing a talk for the annual meeting of our gardening club next month. The talk covers composting, ' +
      'watering schedules and choosing plants for shade. The audience are retired members who have gardened for years. ' +
      'Write an outline for the talk with an opening story, three sections and a closing question for the audience.',
     'I run a small bakery in Pune and I am writing the menu card for our new store which opens in March. The menu has twelve cakes, ' +
      'eight breads and six cookies with prices in rupees. Write the menu card text in English, grouped by category, with one short line ' +
      'describing each item, and a note at the bottom that all items are eggless. Use the item names exactly as I give them below. ' +
      'Chocolate truffle cake, Red velvet cake, Sourdough loaf.'].forEach(function (p) {
      const r = imp(p);
      expect([p.slice(0, 30), r.status, r.semanticChanges, r.improvedPrompt === p]).toEqual([p.slice(0, 30), 'already-good', 0, true]);
    });
  });
  it('business planning additions are not added to ordinary writing for a business', function () {
    const menu = out('I run a small bakery and we open a new store in March. Write the menu card text for our twelve cakes, grouped by category, ' +
      'with one short line describing each cake and a note that all items are eggless.');
    expect(menu.indexOf('KPIs')).toBe(-1);
    expect(menu.indexOf('timeline')).toBe(-1);
  });
  it('sentences and their order are kept when refining', function () {
    const s = sentences(MIGRATION);
    const o = out(MIGRATION);
    let at = -1;
    s.forEach(function (x) {
      const head = x.split(' ').slice(0, 2).join(' ');
      const i = o.indexOf(head);
      expect([head, i > at]).toEqual([head, true]);
      at = i;
    });
  });
});

describe('improve: numbered lists, sections and headings become prose, content kept', function () {
  const INLINE_SECTIONS = 'We are building a multi-tenant admin portal for our logistics SaaS using Next.js, Prisma and PostgreSQL and the work must be ' +
    'planned carefully before coding starts. The portal needs role based access for owners, managers and drivers across every screen. ' +
    'Please produce the design in the following sections. 1. Role × screen × action × data-scope matrix. 2. Prisma changes: package/scope/quota ' +
    'tables and the migrations needed. 3. Task lifecycle per package/scope with status transitions and who can trigger each one. ' +
    '4. Audit logging for every admin action, kept for one year. The design should be secure and scalable, and the screens should be user friendly.';
  const FROM_TWO = 'Our B2B logistics company needs the second half of the platform specification written up today for the engineering team, ' +
    'continuing from section 1 that we already finished last week with the product owner and the architects in the planning meeting. ' +
    'The team will review this text in the sprint review on Friday together with the support leads and the data protection officer. ' +
    '2. Prisma changes: package, scope and quota tables with their migrations. 3. Task lifecycle per package and scope. 4. Reporting screens, etc. ' +
    'Keep the terminology from section 1.';
  const MULTILINE = 'Build the admin module for our SaaS platform using Next.js, Prisma and PostgreSQL.\n\n1. Role × screen × action × data-scope matrix.\n' +
    '2. Prisma changes: package/scope/quota tables and migrations.\n3. Task lifecycle per package/scope with status transitions.\n' +
    '4. Audit logging for every admin action.\n\nIt should be fast and secure.';
  const NESTED = 'Design the reporting service for our logistics company.\n1. Data model\n1.1 Shipments table with status history.\n' +
    '1.2 Carriers table, etc.\n2. API\n2.1 Endpoints to list and filter shipments.\n2.2 Export to CSV, maybe also PDF.\n3. Deployment\n3.1 Deploy on AWS ECS ASAP.';
  const HEADINGS = '## Goal\nCreate a customer onboarding process for our B2B SaaS company.\n\n## Requirements\n- Welcome emails should be sent regularly.\n' +
    '- Accounts should be reviewed by the success team.\n- The process must be smooth and efficient.\n\n## Constraints\nBudget is limited. Do not use paid tools.';
  const STANDALONE = 'Upgrade our API from version 2. to version 3. The database runs PostgreSQL 14. Port 8080 must stay open. Migrate 2 services first. ' +
    'Keep downtime minimal. Some endpoints will change. Write the upgrade plan.';
  const DATABASE = 'Design the database and architecture for an online exam platform for our university. The system must support 20,000 students ' +
    'during exam week. Use PostgreSQL with proper indexes and a Redis cache. Results should be shown in real time and the design must be scalable ' +
    'and secure. Store large files such as recorded answers in S3. Follow best practices for backups. Do not use any NoSQL database.';
  const ALL = [INLINE_SECTIONS, FROM_TWO, MULTILINE, NESTED, HEADINGS, STANDALONE, DATABASE];
  const DOUBLE = /^\s*\d+(?:\.\d+)*[.)]?\s+\d+(?:\.\d+)*[.)](?:\s|$)/;

  it('never numbers a number again and never leaves a section number on its own', function () {
    ALL.concat(CORPUS).forEach(function (p) {
      [out(p), out(out(p))].forEach(function (o) {
        o.split('\n').forEach(function (l) {
          expect([p.slice(0, 30), l, DOUBLE.test(l) || /^\s*\d+(?:\.\d+)*[.)]?\s*$/.test(l)]).toEqual([p.slice(0, 30), l, false]);
        });
      });
    });
  });
  it('sections written inside one paragraph become sentences, in order', function () {
    const o = out(INLINE_SECTIONS);
    expect(o).toContain('Include role × screen × action × data-scope matrix; Prisma changes: package/scope/quota tables and the migrations needed; ' +
      'task lifecycle per package/scope with status transitions and who can trigger each one; and audit logging for every admin action, kept for one year.');
    expect(o).toContain('for each part of the work, state its acceptance criteria');
    const two = out(FROM_TWO);
    expect(two).toContain('In section 2, cover Prisma changes: package, scope and quota tables with their migrations. In section 3, cover task lifecycle per package and scope. In section 4, cover reporting screens');
    expect(two).toContain('Keep the terminology from section 1.');
    expect(imp(INLINE_SECTIONS).changes.join(' ')).toContain('as sentences in one paragraph');
  });
  it('nested numbering, lists and headings keep their content and grouping', function () {
    const n = out(NESTED);
    expect(n).toContain('For the data model, include shipments table with status history and carriers table and [any other items you need]. ' +
      'For the API, include endpoints to list and filter shipments and export to CSV, optionally also PDF. For the deployment, deploy on AWS ECS ASAP (deadline: [date]).');
    const m = out(MULTILINE);
    expect(m).toContain('Prisma changes: package/scope/quota tables and migrations');
    expect(m).toContain('It should be fast (target: [');
    const h = out(HEADINGS);
    expect(h.indexOf('Create a customer onboarding process for our B2B SaaS company. Welcome emails should be sent regularly ([how often')).toBe(0);
    expect(h).toContain('Budget is limited. Do not use paid tools.');
  });
  it('a colon inside a numbered section does not turn the rest of the prompt into pasted text', function () {
    const r = imp('Build the admin module for our SaaS platform. 1. Role × screen × action matrix. 2. Prisma changes: package/scope/quota tables. ' +
      '3. Task lifecycle per package. It should be fast and secure.');
    expect(r.changes.join(' ').indexOf('pasted')).toBe(-1);
    expect(r.improvedPrompt).toContain('secure (security requirements: [');
  });
  it('standalone numbers, versions and ports are not sections and are kept', function () {
    const o = out(STANDALONE);
    ['version 2. to version 3.', 'PostgreSQL 14.', 'Port 8080 must stay open.', 'Migrate 2 services first.'].forEach(function (x) { expect(o).toContain(x); });
    expect(o).toContain('Keep downtime minimal (maximum acceptable: [value]).');
  });
  it('database and architecture requirements are made specific and nothing is lost', function () {
    const r = imp(DATABASE);
    const o = r.improvedPrompt;
    ['20,000 students', 'PostgreSQL', 'Redis cache', 'S3', 'Do not use any NoSQL database.'].forEach(function (x) { expect(o).toContain(x); });
    expect(o).toContain('proper indexes (state which and why)');
    expect(o).toContain('real time (maximum delay: [value])');
    expect(o).toContain('best practices ([the standards or guidelines to follow');
    expect(o).toContain('secure (security requirements: [');
    expect(o).toContain('large files (size: [');
    expect(IKIT.lostWords(DATABASE, o)).toEqual([]);
  });
  it('"Still needed from you" names each open phrase and matches the improved prompt', function () {
    ALL.forEach(function (p) {
      const r = imp(p);
      r.missingInfo.forEach(function (m) {
        if (m.placeholder) expect([m.text, r.improvedPrompt.indexOf(m.placeholder) !== -1]).toEqual([m.text, true]);
        // a vague word reported as still open must still be in the prompt, without a clarification
        const q = /^Still vague; replace with specific details: (.*)\.$/.exec(m.text);
        if (q) q[1].split(/",\s*"/).forEach(function (ph) { expect([ph, r.improvedPrompt.indexOf(ph.replace(/^"|"$/g, '')) !== -1]).toEqual([ph, true]); });
      });
    });
    const n = imp(NESTED).missingInfo.map(function (m) { return m.text; }).join(' | ');
    expect(n).toContain('The deadline (instead of "ASAP"). For: "ASAP".');
    expect(n.indexOf('Replace vague words')).toBe(-1);
  });
  it('numbering, headings or spacing alone are not reported as an improvement', function () {
    const p = 'I run a small bakery in Pune and I am writing the menu card for our new store which opens in March. 1. The menu has twelve cakes. ' +
      '2. It has eight breads and six cookies with prices in rupees. 3. The note at the bottom says that all items are eggless. ' +
      'Write the menu card text in English, grouped by category, with one short line describing each item. Use the item names exactly as I give them.';
    const r = imp(p);
    // The section numbers go, every sentence stays, and it is not called an improvement.
    expect([r.status, r.semanticChanges, r.improvedPrompt]).toEqual(['already-good', 0, p.replace(/ [123]\. /g, ' ')]);
  });
  it('improving an improved prompt with sections changes nothing', function () {
    ALL.forEach(function (p) { const a = out(p); expect([p.slice(0, 30), out(a)]).toEqual([p.slice(0, 30), a]); });
  });
});
