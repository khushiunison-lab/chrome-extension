/* The improved prompt is always one natural-language paragraph. */
const PARA_VM = PromptCraft.require('popupViewModel');

/* Section labels that must not appear as "Label:" in a paragraph the user did not label. */
const PARA_LABELS = /(?:^|[.!?।]\s+)(?:Requirements|Include|Cover|Please|Details|Goal|Task|Context|Rules|Constraints|Output(?: Format)?|Expected output|Also cover|Audience|Length|Topic|Style|Focus on|My needs|Code|Text|Data|Tables|Problem|Project|आवश्यकताएँ|इसमें शामिल करें|कृपया|विवरण|જરૂરિયાતો|આમાં સમાવેશ કરો|કૃપા કરીને|વિગતો|Isme shamil karo|Aama samavesh karo)\s*:/i;
function paraProblems(text) {
  const out = [];
  if (/[\r\n]/.test(text)) out.push('line break');
  if (/(?:^|\n|[.!?।:;]\s+)(?:\d+(?:\.\d+)*[.)]|[-*•])\s+\S/.test(text)) out.push('list marker');
  if (/(?:^|\s)#{1,6}\s/.test(text)) out.push('heading');
  const label = PARA_LABELS.exec(text);
  if (label) out.push('label ' + label[0]);
  if (/\s{2,}|\.\.(?!\.)|\s[,.;](?:\s|$)|[,;:]\.|\.,|।\./.test(text)) out.push('punctuation');
  return out;
}
function expectParagraph(p, text) { expect([p.slice(0, 60), paraProblems(text), text.length > 0]).toEqual([p.slice(0, 60), [], true]); }

describe('paragraph: every improved prompt is one paragraph', function () {
  it('whole corpus, all five languages', function () {
    CORPUS.forEach(function (p) { expectParagraph(p, out(p)); });
  });
  it('a short prompt reads as prose and covers content, rules and the expected output', function () {
    expect(out('Create a calculator using Python.')).toBe('Create a calculator application using Python. ' +
      'Support addition, subtraction, multiplication, and division. Accept numerical input from the user and display the calculation result clearly. ' +
      'Handle invalid inputs and division by zero, and write clean, readable, and well-structured code. ' +
      'Provide the complete code with a short explanation of how to run it.');
    expect(out('Explain machine learning.')).toBe('Explain Machine Learning in simple English for a beginner. ' +
      'Include a definition of Machine Learning, how it works, the main types of Machine Learning, real-life examples, and its advantages and limitations. ' +
      'Use simple explanations and practical examples.');
  });
  it('Hindi and Gujarati points become a sentence in the same language', function () {
    expect(out('मशीन लर्निंग समझाइए')).toContain('इसमें ये बातें शामिल करें: इसकी परिभाषा, यह कैसे काम करता है, इसके मुख्य प्रकार, वास्तविक जीवन के उदाहरण और इसके फायदे और सीमाएँ।');
    expect(out('મશીન લર્નિંગ સમજાવો')).toContain('તેમાં આ બાબતો સમાવો: તેની વ્યાખ્યા, તે કેવી રીતે કામ કરે છે,');
  });
  it('missing details are asked for inside sentences', function () {
    expect(out('Debug my program, it crashes.')).toContain('The problem is: [Describe the problem');
    expect(out('Fix my code')).toContain('Here is the code: [Paste your code here]');
    expect(out('What are the best laptops?')).toContain('My needs are [your needs, e.g. main use and budget].');
  });
});

describe('paragraph: the user\'s own structure becomes prose without losing content', function () {
  const SPEC = 'Build a task tracker for our support team.\n\n## Requirements\n- Login with Google\n- Email reminders\n- Export to CSV\n\n' +
    '## Constraints\n- No paid APIs\n- English only\n\nAudience: support agents\nTone: friendly';
  it('headings, bullets and labelled lines', function () {
    const o = out(SPEC);
    expectParagraph(SPEC, o);
    ['Login with Google', 'Email reminders', 'Export to CSV', 'No paid APIs', 'English only', 'support agents', 'friendly'].forEach(function (x) {
      expect([x, o.toLowerCase().indexOf(x.toLowerCase()) !== -1]).toEqual([x, true]);
    });
    expect(o).toContain('The audience is support agents.');
  });
  it('a list introduced by a sentence is not mistaken for pasted material', function () {
    const p = 'Create a landing page in React with the following sections:\n1. Hero with a signup button\n2. Pricing table\n3. FAQ';
    const o = out(p);
    expectParagraph(p, o);
    expect(o).toContain('with the following sections: hero with a signup button, pricing table, and FAQ.');
  });
  it('instructions in a numbered list keep their order as sentences', function () {
    const p = 'Write a Python script for our sales folder.\n1. Read every CSV file\n2. Remove duplicate rows\n3. Save the result as one Excel file';
    const o = out(p);
    expectParagraph(p, o);
    const at = ['read every CSV file', 'remove duplicate rows', 'save the result as one Excel file'].map(function (x) { return o.toLowerCase().indexOf(x.toLowerCase()); });
    expect(at[0] > 0 && at[0] < at[1] && at[1] < at[2]).toBe(true);
  });
  it('a strong prompt written as a list is also returned as one paragraph', function () {
    const p = 'Write a 500-word blog post about the benefits of yoga for office workers.\n- Use a friendly tone\n- Include three practical tips';
    expectParagraph(p, out(p));
  });
  it('section numbers the text refers to are kept', function () {
    const o = out('Continue the platform specification for our engineering team.\n2. Prisma changes for quotas\n3. Task lifecycle\nKeep the terminology from section 1.');
    expect(o).toContain('In section 2, cover Prisma changes for quotas.');
    expect(o).toContain('Keep the terminology from section 1.');
  });
  it('hard-wrapped lines are joined without inventing sentence breaks', function () {
    const o = out('Write a product description for a steel water bottle\nthat keeps drinks cold for a day. Use a friendly tone\nand keep it under 80 words.');
    expect(o).toContain('steel water bottle that keeps drinks cold');
    expect(o).toContain('friendly tone and keep it under 80 words.');
  });
});

describe('paragraph: pasted material', function () {
  it('one-line material stays in the paragraph, after the instructions', function () {
    const text = 'The council voted on Tuesday to expand the bike network by 40 km over three years. Critics say it costs too much.';
    const o = out('Summarize this article: ' + text);
    expectParagraph('article', o);
    expect(o.slice(-text.length)).toBe(text);
    expect(o.indexOf('[length') < o.indexOf(text)).toBe(true);
  });
  it('multi-line code is kept byte-for-byte after a one-paragraph instruction', function () {
    const code = '```python\ndef add(a, b):\n    return a - b\n```';
    const o = out('Fix my code:\n' + code + '\nIt is wrong.');
    expect(o.slice(-code.length)).toBe(code);
    expectParagraph('code', o.slice(0, -code.length).trim());
    expect(o).toContain('It is wrong.');
  });
  it('multi-line pasted text is kept unchanged after a one-paragraph instruction', function () {
    const mail = 'Dear team,\n\nThe launch moves to 4 May.\n\nRegards,\nMira';
    const o = out('Translate this email:\n' + mail);
    expect(o.slice(-mail.length)).toBe(mail);
    expectParagraph('mail', o.slice(0, -mail.length).trim());
  });
});

describe('paragraph: meaningful improvement for each kind of prompt', function () {
  const KINDS = {
    short: ['Make a chatbot.', ['[programming language]', '[list the main features you need]']],
    medium: ['Write a blog post about remote work. It should be engaging and not too long. Add some tips and maybe a few statistics.',
      ['engaging (for [target audience])', '[number] tips', 'optionally a few statistics']],
    long: ['Our clinic wants to launch an online booking service for patients in three cities before the summer. The plan should explain how the team ' +
      'prepares the staff, how patients are informed and how the old phone booking is phased out. Progress must be reviewed regularly. ' +
      'The launch must be smooth and must not exceed the budget. Do not change the opening hours. Write the launch plan.',
      ['three cities', 'Do not change the opening hours.', 'budget of [amount]', 'regularly ([how often']],
    technical: ['Write a migration plan to move our Oracle 12c database to PostgreSQL 16 on Kubernetes. Downtime must be minimal. Data must be migrated safely. Do not use any managed cloud database.',
      ['Oracle 12c', 'PostgreSQL 16', 'Kubernetes', 'rollback plan', 'maximum acceptable: [value]', 'Do not use any managed cloud database.']],
    coding: ['Build a REST API in Node.js with Express and PostgreSQL for a booking system. It must be fast and secure. Bookings must not overlap for the same room.',
      ['Node.js', 'Express', 'PostgreSQL', 'automated tests', 'Bookings must not overlap for the same room.']],
    business: ['We need a commercial operating model for our B2B software company. The model should cover sales, customer success and partnerships. Pricing should be reviewed regularly. Include KPIs etc.',
      ['B2B', 'partnerships', 'by [owner or role]', 'role responsible']]
  };
  Object.keys(KINDS).forEach(function (k) {
    it(k, function () {
      const p = KINDS[k][0];
      const r = imp(p);
      expectParagraph(p, r.improvedPrompt);
      expect(r.semanticChanges).toBeGreaterThan(0);
      expect(r.scoreAfter).toBeGreaterThanOrEqual(r.scoreBefore);
      KINDS[k][1].forEach(function (x) { expect([x, r.improvedPrompt.indexOf(x) !== -1]).toEqual([x, true]); });
      expect(imp(r.improvedPrompt).improvedPrompt).toBe(r.improvedPrompt);
      expect(PARA_VM.improve(p, '').improvement.improved).toBe(r.improvedPrompt);
    });
  });
});

describe('paragraph: regressions found with held-out prompts', function () {
  it('code pasted without ``` is never put on one line, and keeps its indentation', function () {
    const js = 'function a(x){\n  if(x){return 1}\n  return 0\n}';
    expect(out('Refactor this function:\n' + js).slice(-js.length)).toBe(js);
    const py = 'def add(a, b):\n    total = a - b\n    return total';
    expect(out('Fix this code\n' + py).slice(-py.length)).toBe(py);
  });
  it('"1) … 2) …" inside a line becomes prose', function () {
    const p = 'You are an HR manager. Write a leave policy for a 40-person startup. 1) Annual leave 2) Sick leave 3) Parental leave. Use plain English.';
    expectParagraph(p, out(p));
    expect(out(p)).toContain('Include annual leave, sick leave, and parental leave. Use plain English.');
  });
  it('points to compare are part of the request, not pasted text', function () {
    const p = 'Compare PostgreSQL and MongoDB for a chat app:\n- write throughput\n- cost\n- ease of hosting\nGive a recommendation.';
    expectParagraph(p, out(p));
    expect(out(p)).toContain('cost, and ease of hosting. Give a recommendation.');
  });
  it('steps that start with a noun-like verb are instructions, and bare modals get a subject', function () {
    const steps = out('Steps:\n\n1. Open the CSV\n2. Remove blank rows\n3. Email the result to the team\n\nWrite a Python script that does this.');
    expect(steps.indexOf('Include email')).toBe(-1);
    const ci = out('Set up a CI/CD pipeline with GitHub Actions for a Django app.\n\nConstraints:\n* no secrets in the repo\n* must finish in under 10 minutes');
    expect(ci).toContain('It must finish in under 10 minutes.');
  });
  it('labelled comma lists read as a sentence', function () {
    expect(out('Plan a marketing strategy for my organic tea brand.\nTarget: young professionals\nChannels: Instagram, email')).toContain('The channels are Instagram and email.');
  });
  it('improving a long improved prompt again adds nothing more', function () {
    ['You are an HR manager. Write a leave policy for a 40-person startup. 1) Annual leave 2) Sick leave 3) Parental leave. Use plain English. Policy should be fair and easy to understand.',
      'Compare PostgreSQL and MongoDB for a chat app:\n- write throughput\n- cost\n- ease of hosting\nGive a recommendation.',
      'Steps:\n\n1. Open the CSV\n2. Remove blank rows\n3. Email the result to the team\n\nWrite a Python script that does this.'].forEach(function (p) {
      const once = out(p);
      expect(out(once)).toBe(once);
    });
  });
});
