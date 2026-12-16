/* Scoring judges what a prompt says, never how long it is. */
const LN = PromptCraft.require('scorer');
function lnScore(p) { return LN.evaluate({ userPrompt: p }).score.score; }
function lnIds(p) {
  const s = LN.evaluate({ userPrompt: p }).analysis.summary;
  return s.missingEssential.concat(s.problems, s.missingOptional).map(function (f) { return f.ruleId; });
}
const LN_GOOD = [
"Write a 1,200-word article for small business owners about choosing accounting software. Explain how cloud tools differ from desktop tools, then compare pricing, bank integrations, tax support and data security. Use a friendly, practical tone and avoid jargon, defining any accounting term the first time it appears. Include one worked example of a bakery with three employees that moves from spreadsheets to a cloud tool. Finish with a checklist of eight questions readers should ask a vendor before they buy. Format the article in Markdown with an H2 heading for every section.",
"Build a command-line tool in Go that checks a list of URLs and reports which ones are down. It must read the URLs from a text file, one per line, and send a GET request to each with a timeout of five seconds. Run at most ten requests at the same time. Treat any status code from 200 to 399 as healthy and everything else as failed. Print a table with the URL, the status code and the response time, and exit with code 1 when any URL fails. Only use the standard library. Include unit tests that use a local test server, and explain how to build and run the tool.",
"Create a four-week onboarding plan for a new customer support agent at our hotel booking company. The agent works remotely from Portugal, speaks English and Portuguese, and has never used Zendesk. For every week, list the learning goals, the daily activities, the person responsible and how progress is checked. In the first week, focus on our refund policy and on shadowing calls. From the third week, the agent should answer at least fifteen tickets a day. Keep each day under six hours of training. Present the plan as a table with one row per day, followed by a short list of risks and how to handle them.",
"Explain how vaccines train the immune system to a class of 14-year-old students who already know what a cell is. Start with a short story about someone catching measles in 1950, then describe antigens, antibodies and memory cells in that order. Compare the process to a fire drill so the idea is easy to remember. Keep the explanation under 600 words and use short paragraphs. Do not discuss vaccine politics or side effects. End with three multiple-choice questions, each with four options, and give the correct answers with one sentence of reasoning for each.",
"Analyze the monthly sales of our online shoe shop for 2025 using a CSV with the columns order_id, order_date, product, category, quantity, unit_price and country, which has about 40,000 rows. Calculate the revenue for each month and each country, and identify the five products whose sales fell the most between the first and second half of the year. Explain the likely reasons using only the data, and say clearly when the data cannot answer a question. Present the results as two tables and a one-page summary for our sales director, who has no technical background.",
"Draft a leave policy for our 40-person design studio in Ireland. Cover annual leave, sick leave, parental leave and unpaid leave, and for each one state who is eligible, how many days are allowed, how to request it and who approves it. Follow Irish employment law and mark any figure that a lawyer should confirm. Write in plain English for staff who are not native speakers, and keep the whole document under three pages. Use numbered sections with a short summary at the top, and add a one-page request form at the end.",
"Translate the product description below into German for our online shop. Keep the brand name in English, use the formal form of address, and convert all measurements to metric units. The text must stay under 120 words because the page has limited space. Keep the order of the sentences, and do not add claims that are not in the original. Text: The Harbor Lamp is a compact desk light with a solid oak base. It is 14 inches tall, weighs two pounds and has three brightness levels. The cable is six feet long. The lamp turns itself off after four hours to save energy, and the bulb lasts for ten years."];
const LN_BAD = [
"Write an article about dogs. The article should be about dogs. I want you to write an article and the topic of the article is dogs. Please make sure the article is about dogs. Dogs are the topic, so write about dogs in the article. The article about dogs should be an article that talks about dogs. Remember that the article is about dogs. Write the article about dogs and make sure that it talks about dogs. The topic is dogs and the article should be about dogs only.",
"I need something nice for my stuff, maybe some kind of document or whatever works. It should be good and look nice and have things in it that are interesting. Make it better than the other ones, you know what I mean. Add some stuff about the things we do, etc. It should be kind of long but not really, somehow modern, and good. Just do whatever you think is best with it and make it amazing. Everything should be perfect and nice and somehow different from the usual things that people make.",
"Write a blog post about electric bikes for city commuters. Keep it under 200 words. Use a formal tone and explain the battery, the motor and the legal rules. The post should be at least 1,500 words. Make the tone casual and funny. Do not include any prices. Include a price comparison of five popular models. Use bullet points for the main sections, and do not use bullet points anywhere. The readers are adults who travel less than ten kilometres to work each day and have never owned an electric bike before.",
"Write a Python function that validates email addresses. It should return True for valid addresses and False for the others. By the way, my dog had surgery last week and is recovering well. It was raining all weekend, so we stayed home and watched films. My cousin is getting married in May and we still have no hotel. The function should handle empty strings. Anyway, I had pasta for lunch and it was great. Add docstrings and three example calls that show the result for a valid address, an invalid address and an empty string."];
const LN_MEANING = ['U-REPETITION', 'U-CONTRADICTION', 'U-IRRELEVANT', 'U-MOSTLY-VAGUE', 'U-LENGTH-CONFLICT'];

describe('scoring: length alone never changes the score', function () {
  it('no rule penalises a long paragraph', function () {
    expect(PromptCraft.require('rules').registry.get('U-LONG-UNSTRUCTURED') || null).toBe(null);
  });
  it('clear 80+ word paragraphs score 90 or more', function () {
    LN_GOOD.forEach(function (p) {
      expect(ITU.wordCount(p)).toBeGreaterThanOrEqual(80);
      expect([p.slice(0, 40), lnScore(p) >= 90, lnIds(p).filter(function (i) { return LN_MEANING.indexOf(i) !== -1; })]).toEqual([p.slice(0, 40), true, []]);
    });
  });
  it('a paragraph and the same text on separate lines score the same', function () {
    LN_GOOD.slice(1, 6).forEach(function (p) {
      expect([p.slice(0, 40), lnScore(p.replace(/\. (?=[A-Z])/g, '.\n'))]).toEqual([p.slice(0, 40), lnScore(p)]);
    });
  });
  it('crossing 80 words with one more relevant sentence neither costs nor earns points', function () {
    const base = 'Build a command-line tool in Python that checks a list of URLs and reports which ones are down. It must read the URLs from a text file, one per line, ' +
      'and send a GET request to each with a timeout of five seconds. Treat any status code from 200 to 399 as healthy and everything else as failed. ' +
      'Print a table with the URL, the status code and the response time.';
    const longer = base + ' Exit with code 1 when any URL fails. Run at most ten requests at the same time, and log every failed address to a separate file for later review.';
    expect(ITU.wordCount(base) < 80 && ITU.wordCount(longer) >= 80).toBe(true);
    expect(lnScore(longer)).toBe(lnScore(base));
  });
  it('there is no length bonus: the structure dimension does not add points', function () {
    LN_GOOD.forEach(function (p) {
      const d = LN.evaluate({ userPrompt: p }).score.dimensions.filter(function (x) { return x.id === 'structure'; })[0];
      expect(d.applicable).toBe(false);
    });
  });
  it('weak short prompts still score low', function () {
    ['Write about AI', 'Make it good', 'Fix this', 'Help me', 'Make a website', 'Write code', 'Plan something', 'Write an email'].forEach(function (p) {
      expect([p, lnScore(p) < 80]).toEqual([p, true]);
    });
  });
});

describe('scoring: repetition, contradictions, irrelevant and vague content', function () {
  [['U-REPETITION', 0], ['U-MOSTLY-VAGUE', 1], ['U-CONTRADICTION', 2], ['U-IRRELEVANT', 3]].forEach(function (c) {
    it(c[0] + ' is found in a long prompt and lowers its score below 80', function () {
      expect(lnIds(LN_BAD[c[1]])).toContain(c[0]);
      expect(lnScore(LN_BAD[c[1]])).toBeLessThan(80);
    });
  });
  it('they also apply to short prompts', function () {
    expect(lnIds('Do not use bullet points. Use bullet points.')).toContain('U-CONTRADICTION');
    expect(lnIds('Write a poem about rain. Write a poem about rain.')).toContain('U-REPETITION');
  });
  it('contradictions: length limits and tone', function () {
    expect(lnIds('Write an article about tea. Keep it under 200 words. It must have at least 800 words.')).toContain('U-CONTRADICTION');
    expect(lnIds('Write a letter to the bank about a lost card. Use a formal tone. Keep the tone casual.')).toContain('U-CONTRADICTION');
  });
  const fine = [
    'Write a report on tea. Do not use tables in the introduction. Use tables in the appendix.',
    'Use bullet points only for the summary. Do not use bullet points elsewhere.',
    'Write an article about tea. Each section must stay under 100 words. The article must have at least 800 words.',
    'Write a Python script. Do not use external libraries. Use the standard library.',
    'Do not include personal data. Include data about sales by region.',
    'Write a guide for day 1 of the trip to Rome. Write a guide for day 2 of the trip to Rome.',
    'Translate into French: The sea is calm. The sea is calm. The sea is calm tonight.',
    'Write a long article about tea and end with a short summary.',
    'By the way, I am a beginner, so explain recursion with simple examples.',
    'I am a teacher. My class has 25 students who struggle with fractions. Suggest three activities.',
    'Write an API client in Python. Include unit tests. Include a README. Include error handling.',
    'Use a formal tone for the letter and a casual tone for the tweet. Both announce our new shop in Pune.'
  ];
  fine.forEach(function (p) {
    it('no false alarm: "' + p.slice(0, 70) + '"', function () {
      expect(lnIds(p).filter(function (i) { return LN_MEANING.indexOf(i) !== -1; })).toEqual([]);
    });
  });
  it('improved prompts never trigger them', function () {
    CORPUS.concat(LN_GOOD).forEach(function (p) {
      const before = lnIds(p);
      const added = lnIds(out(p)).filter(function (i) { return LN_MEANING.indexOf(i) !== -1 && before.indexOf(i) === -1; });
      expect([p.slice(0, 50), added]).toEqual([p.slice(0, 50), []]);
    });
  });
});

describe('scoring: false alarms that long prompts ran into more often', function () {
  it('"the article" or "it" refers to what the prompt asks to create', function () {
    expect(lnIds('Write an article about tea for beginners. Format the article in Markdown.')).notToContain('U-DANGLING-REFERENCE');
    expect(lnIds('Write a Python function that parses dates and test it with three inputs.')).notToContain('U-DANGLING-REFERENCE');
    ['Format the article in Markdown.', 'Fix it', 'Write a poem about rain and proofread the essay.', 'I like books. I read every day. Summarize this story.'].forEach(function (p) {
      expect([p, lnIds(p).indexOf('U-DANGLING-REFERENCE') !== -1]).toEqual([p, true]);
    });
  });
  it('"this story" refers to what the prompt has just told', function () {
    expect(lnIds('I run a small yoga studio in Leeds. I started it in 2019 after leaving my job as a nurse. Write a 300-word About page for my website that tells this story in a warm voice.')).notToContain('U-DANGLING-REFERENCE');
  });
  it('a dashboard or KPI mentioned in passing does not ask for a dataset', function () {
    expect(lnIds('Compare React and Vue for a small team building an internal dashboard. Cover learning curve, tooling and hiring, and recommend one in a short table.')).notToContain('DATA-DATASET');
    expect(lnIds('Write Python code to analyze sales data.')).toContain('DATA-DATASET');
  });
});
