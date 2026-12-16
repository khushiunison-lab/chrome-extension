describe('rules/features extraction', function () {
  const F = PromptCraft.require('features');
  const x = function (p) { return F.extract(p); };

  it('detects attached content: code block, quote, after colon, multi-line, numbers', function () {
    expect(x('Fix this:\n```js\nlet a = 1\n```').attachedKind).toBe('code-block');
    expect(x("Translate 'Good morning' into Hindi").attachedKind).toBe('quote');
    expect(x('Translate "Good morning" into Hindi').attachedKind).toBe('quote');
    expect(x('Summarize this: The meeting covered budgets and hiring.').attachedKind).toBe('after-colon');
    expect(x('Summarize the following\nThe meeting covered budgets and hiring.').attachedKind).toBe('multi-line');
    expect(x('Find the mean of 4, 8, 15, 16, 23').attachedKind).toBe('numbers');
  });

  it('does not mistake apostrophes, times or plain prompts for attached content', function () {
    expect(x("Don't use jargon and explain what it's about").hasAttachedContent).toBe(false);
    expect(x('Schedule a meeting at 10:30 tomorrow').hasAttachedContent).toBe(false);
    expect(x('Explain machine learning').hasAttachedContent).toBe(false);
  });

  it('flags dangling references only when the material is missing', function () {
    expect(x('Summarize this article.').danglingReference).toBe(true);
    expect(x('Fix my code').danglingReference).toBe(true);
    expect(x('Translate this into French').danglingReference).toBe(true);
    expect(x('Convert this Python code to JavaScript').danglingReference).toBe(true);
    expect(x('इसे हिंदी में समझाओ').danglingReference).toBe(true);
    expect(x('આ લેખનો સારાંશ આપો').danglingReference).toBe(true); // "summary of this article", article missing
    expect(x('આ કોડ સમજાવો').danglingReference).toBe(true);
    expect(x('Summarize this article: Solar power grew 20% in 2023.').danglingReference).toBe(false);
    expect(x('Summarize the story of Cinderella').danglingReference).toBe(false);
    expect(x('Write my resume for a data analyst role').danglingReference).toBe(false);
    expect(x('Write an email to my manager').danglingReference).toBe(false);
    expect(x('Write a function that sorts this way').danglingReference).toBe(false);
  });

  it('recognises questions in English, Hindi, Gujarati and romanized forms', function () {
    expect(x('What is DNA').isQuestion).toBe(true);
    expect(x('Is coffee healthy?').isQuestion).toBe(true);
    expect(x('भारत की राजधानी क्या है').isQuestion).toBe(true);
    expect(x('ગુજરાતની રાજધાની કઈ છે').isQuestion).toBe(true);
    expect(x('ye kaise kaam karta hai').isQuestion).toBe(true);
    expect(x('Explain machine learning').isQuestion).toBe(false);
    expect(x('Write a story').isQuestion).toBe(false);
  });

  it('detects action verbs across languages', function () {
    expect(x('Write a story').hasActionVerb).toBe(true);
    expect(x('मशीन लर्निंग समझाइए').hasActionVerb).toBe(true);
    expect(x('નિબંધ લખો').hasActionVerb).toBe(true);
    expect(x('mujhe samjhao').hasActionVerb).toBe(true);
    expect(x('machine learning').hasActionVerb).toBe(false);
  });

  it('detects audience, level, tone, length and format', function () {
    expect(x('Explain it for a class 10 student').hasAudience).toBe(true);
    expect(x('ધોરણ 8 ના વિદ્યાર્થીઓ માટે સમજાવો').hasAudience).toBe(true);
    expect(x('Explain in simple terms').hasLevel).toBe(true);
    expect(x('आसान भाषा में समझाइए').hasLevel).toBe(true);
    expect(x('Write it in a friendly tone').hasTone).toBe(true);
    expect(x('विनम्र ईमेल लिखो').hasTone).toBe(true);
    expect(x('Write about 300 words').hasLength).toBe(true);
    expect(x('Keep it under 100 words').hasLength).toBe(true);
    expect(x('Summarize in 5 bullet points').hasLength).toBe(true);
    expect(x('500 शब्दों में निबंध लिखो').hasLength).toBe(true);
    expect(x('Give the result as a table').hasOutputFormat).toBe(true);
    expect(x('Write an essay on trees').hasLength).toBe(false);
    expect(x('Explain this under the hood').hasLength).toBe(false);
  });

  it('detects programming languages without matching ordinary words', function () {
    expect(x('Create a calculator using Python').hasProgrammingLanguage).toBe(true);
    expect(x('Write a C program to add two numbers').hasProgrammingLanguage).toBe(true);
    expect(x('Write it in C#').hasProgrammingLanguage).toBe(true);
    expect(x('Create a calculator app').hasProgrammingLanguage).toBe(false);
    expect(x('Express your gratitude in spring').hasProgrammingLanguage).toBe(false);
    expect(x('Pick option c from the list').hasProgrammingLanguage).toBe(false);
  });

  it('detects timeframes and response-language instructions', function () {
    expect(x('Plan a 3-day trip').hasTimeframe).toBe(true);
    expect(x('3 दिन की योजना').hasTimeframe).toBe(true);
    expect(x('Plan a trip').hasTimeframe).toBe(false);
    expect(x('Explain it in Hindi').responseLanguageSpecified).toBe(true);
    expect(x('हिंदी में समझाइए').responseLanguageSpecified).toBe(true);
    expect(x('ગુજરાતીમાં સમજાવો').responseLanguageSpecified).toBe(true);
    expect(x('hindi me samjhao').responseLanguageSpecified).toBe(true);
    expect(x('Explain machine learning').responseLanguageSpecified).toBe(false);
  });

  it('keeps vague-term detection narrow', function () {
    expect(x('Write something about stuff etc').vagueTerms).toEqual(['something', 'stuff', 'etc']);
    expect(x('List 5 things to do in Paris').vagueTerms).toEqual([]);
    expect(x('What kind of dog is best for kids?').vagueTerms).toEqual([]);
    expect(x('कुछ उदाहरण दीजिए').vagueTerms).toEqual([]);
    expect(x('कुछ भी लिख दो').vagueTerms).toEqual(['कुछ भी']);
  });

  it('flags conflicting length instructions', function () {
    expect(x('Give a short but detailed explanation').lengthConflict).toBeTruthy();
    expect(x('Give a short explanation').lengthConflict).toBe(null);
  });

  it('detects math expressions', function () {
    expect(x('Solve 2x + 3 = 7').hasMathExpression).toBe(true);
    expect(x('Find the derivative of x^2').hasMathExpression).toBe(true);
    expect(x('What is the integral of sin(x)').hasMathExpression).toBe(true);
    expect(x('Solve this equation').hasMathExpression).toBe(false);
    expect(x('Plan a 3-day trip').hasMathExpression).toBe(false);
  });

  it('returns content words without stopwords, verbs, language names or ignored terms', function () {
    const p = PromptCraft.require('textUtils').prepare('Write an email for job');
    expect(F.contentWords(p, ['email'])).toEqual(['job']);
  });
});
