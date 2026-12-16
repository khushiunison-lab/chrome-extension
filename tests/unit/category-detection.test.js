/*
 * Category detection, tested on its own (no rules involved).
 * Each case: [prompt, expected primary category].
 */
describe('category detection: primary category (122 prompts)', function () {
  const detector = PromptCraft.require('categoryDetector');

  const CASES = [
    // coding
    ['Create a calculator using Python.', 'coding'],
    ['Write a function in JavaScript that reverses a string.', 'coding'],
    ['Fix my code, it is not working.', 'coding'],
    ['Convert this Python code to JavaScript.', 'coding'],
    ['Write unit tests for this function.', 'coding'],
    ['Create a to-do list app with React and Firebase.', 'coding'],
    ['Why is my React app showing a blank page?', 'coding'],
    ['Write a SQL query to find the top 5 customers by revenue.', 'coding'],
    ['Build a REST API in Node.js with user authentication.', 'coding'],
    ['Debug this: TypeError: Cannot read properties of undefined', 'coding'],
    ['How do I reverse a linked list in C++?', 'coding'],
    ['Python में calculator बनाओ', 'coding'],
    ['Python ma calculator banavo', 'coding'],
    ['મારો કોડ કામ નથી કરતો, મદદ કરો', 'coding'],
    ['मेरा कोड काम नहीं कर रहा', 'coding'],
    // education
    ['Explain machine learning.', 'education'],
    ['Explain recursion in Python with examples for beginners.', 'education'],
    ['How does photosynthesis work?', 'education'],
    ['Explain the difference between TCP and UDP.', 'education'],
    ['Teach me the basics of photography.', 'education'],
    ['Create 10 MCQs on the French Revolution for class 8.', 'education'],
    ['Explain the plot of Hamlet.', 'education'],
    ['मशीन लर्निंग समझाइए', 'education'],
    ['મશીન લર્નિંગ સમજાવો', 'education'],
    ['mujhe machine learning samjhao', 'education'],
    ['ન્યૂટનના ગતિના નિયમો સમજાવો', 'education'],
    ['न्यूटन के गति के नियम कक्षा 9 के छात्रों के लिए समझाइए', 'education'],
    // writing
    ['Write an essay on climate change.', 'writing'],
    ['Proofread my essay.', 'writing'],
    ['Rewrite this paragraph to sound more professional.', 'writing'],
    ["Write a speech for my sister's wedding.", 'writing'],
    ['Write a product description for wireless earbuds.', 'writing'],
    ['Write a cover letter for a software engineer position.', 'writing'],
    ['Write a LinkedIn post about my promotion.', 'writing'],
    ['पर्यावरण पर निबंध लिखिए', 'writing'],
    ['પર્યાવરણ પર નિબંધ લખો', 'writing'],
    ['Paraphrase: The quick brown fox jumps over the lazy dog.', 'writing'],
    ['Improve my resume summary: Hardworking engineer with 3 years experience.', 'writing'],
    // email
    ['Write an email for job.', 'email'],
    ['Write a resignation email to my manager.', 'email'],
    ['Reply to this email politely.', 'email'],
    ['Write a follow-up email after an interview.', 'email'],
    ['ગુજરાતીમાં ઈમેલ લખો', 'email'],
    ['छुट्टी के लिए मैनेजर को ईमेल लिखो', 'email'],
    ['Draft a mail to my landlord about the broken heater.', 'email'],
    // translation
    ["Translate 'Good morning' into Hindi.", 'translation'],
    ['Translate this sentence to French: I love reading books.', 'translation'],
    ['How do you say thank you in Japanese?', 'translation'],
    ['इस पैराग्राफ का अंग्रेजी में अनुवाद करें', 'translation'],
    ['આ વાક્યનું અંગ્રેજીમાં ભાષાંતર કરો: હું શાળાએ જાઉં છું', 'translation'],
    ['Translate to Gujarati: Welcome to our store.', 'translation'],
    ['Convert this text into Spanish.', 'translation'],
    // summarization
    ['Summarize this article.', 'summarization'],
    ['Summarize the book Atomic Habits in 5 bullet points.', 'summarization'],
    ['Give me the key points of this meeting transcript.', 'summarization'],
    ['TL;DR of the following text', 'summarization'],
    ['इस लेख का सारांश लिखो', 'summarization'],
    ['આ લેખનો સારાંશ આપો', 'summarization'],
    // research
    ['Research the impact of social media on teenagers.', 'research'],
    ['Find recent studies on intermittent fasting and cite sources.', 'research'],
    ['Do a literature review on remote work productivity.', 'research'],
    ['सोशल मीडिया के प्रभाव पर शोध करें', 'research'],
    ['What are the latest developments in quantum computing?', 'research'],
    // data analysis
    ['Analyze this sales data and find trends.', 'data_analysis'],
    ['Create a pivot table summary of monthly sales by region.', 'data_analysis'],
    ['Calculate the mean, median and standard deviation of 4, 8, 15, 16, 23, 42.', 'data_analysis'],
    ['Plot a bar chart of revenue by quarter using matplotlib.', 'data_analysis'],
    ['Find correlations in this CSV of student marks and attendance.', 'data_analysis'],
    ['આ ડેટાનું વિશ્લેષણ કરો', 'data_analysis'],
    // business
    ['Create a marketing strategy for my bakery.', 'business'],
    ['Draft a business plan for a coffee shop.', 'business'],
    ['Write a SWOT analysis for a food delivery startup.', 'business'],
    ['How can I increase sales for my online clothing store?', 'business'],
    ['Write a pitch for investors.', 'business'],
    ['મારા ધંધા માટે માર્કેટિંગ પ્લાન બનાવો', 'business'],
    // creative writing
    ['Write a story about a dragon.', 'creative_writing'],
    ['Write a poem.', 'creative_writing'],
    ['Write a funny poem about cats.', 'creative_writing'],
    ['Write a bedtime story for a 5 year old.', 'creative_writing'],
    ['Write song lyrics about heartbreak.', 'creative_writing'],
    ['mane ek varta lakhi aapo', 'creative_writing'],
    ['बारिश पर एक कविता लिखो', 'creative_writing'],
    ['Write a haiku about autumn.', 'creative_writing'],
    // mathematics
    ['Solve 2x + 3 = 7', 'mathematics'],
    ['What is 15% of 200?', 'mathematics'],
    ['Prove the Pythagorean theorem.', 'mathematics'],
    ['Find the derivative of x^2 + 3x.', 'mathematics'],
    ['What is the integral of sin(x)?', 'mathematics'],
    ['A train travels 300 km in 5 hours. What is its speed?', 'mathematics'],
    ['Calculate the area of a circle with radius 5.', 'mathematics'],
    ['यह समीकरण हल करो: 3x + 5 = 20', 'mathematics'],
    ['આ દાખલો ઉકેલો: 12 × 8', 'mathematics'],
    // technical documentation
    ['Write documentation for my REST API.', 'technical_documentation'],
    ['Write a README for my project.', 'technical_documentation'],
    ['Write API documentation for the /users endpoint.', 'technical_documentation'],
    ['Add docstrings to this Python function.', 'technical_documentation'],
    ['Create a user manual for a coffee machine.', 'technical_documentation'],
    ['Write release notes for version 2.0.', 'technical_documentation'],
    // general questions
    ['What is the capital of France?', 'general_question'],
    ['Who is the prime minister of India?', 'general_question'],
    ['Should I buy a laptop or a tablet?', 'general_question'],
    ['Give me 10 tips for better sleep.', 'general_question'],
    ['What time is it in Tokyo?', 'general_question'],
    ['Is coffee bad for health?', 'general_question'],
    ['What does "carpe diem" mean?', 'general_question'],
    ['How to lose weight fast?', 'general_question'],
    ['भारत की राजधानी क्या है?', 'general_question'],
    ['ગુજરાતની રાજધાની કઈ છે?', 'general_question'],
    ['What are the advantages and disadvantages of nuclear energy?', 'general_question'],
    // planning
    ['Plan a 3-day trip to Goa.', 'planning'],
    ['Make a study plan for my exams.', 'planning'],
    ['Create a workout plan for beginners.', 'planning'],
    ['Plan a birthday party for my daughter.', 'planning'],
    ['Create a 30-day study timetable for the GATE exam.', 'planning'],
    ['મારા માટે 7 દિવસનો ડાયટ પ્લાન બનાવો', 'planning'],
    ['गोवा की 3 दिन की यात्रा की योजना बनाओ', 'planning'],
    // image generation
    ['Generate an image of a cat sitting on a windowsill, watercolor style.', 'image_generation'],
    ['Create a logo for my coffee shop.', 'image_generation'],
    ['A cyberpunk city at night, neon lights, rain, cinematic, 8k', 'image_generation'],
    ['Draw a cartoon elephant playing football.', 'image_generation'],
    ['Design a poster for a music festival.', 'image_generation'],
    ['એક સુંદર સૂર્યાસ્તનું ચિત્ર બનાવો', 'image_generation'],
    // other / no recognisable task
    ['machine learning', 'other'],
    ['hello', 'other'],
    ['asdfgh qwerty', 'other'],
    ['', 'other'],
    ['ok thanks', 'other']
  ];

  CASES.forEach(function (c) {
    it(c[1] + ' ← "' + c[0] + '"', function () {
      const r = detector.detect(c[0]);
      if (r.primary !== c[1]) {
        throw new Error('expected ' + c[1] + ', got ' + r.primary + ' scores=' + JSON.stringify(r.scores));
      }
    });
  });

  it('covers every category except other with at least 5 prompts', function () {
    const counts = {};
    CASES.forEach(function (c) { counts[c[1]] = (counts[c[1]] || 0) + 1; });
    PromptCraft.require('categories').IDS.forEach(function (id) {
      expect(counts[id] || 0).toBeGreaterThanOrEqual(5);
    });
    expect(CASES.length).toBeGreaterThanOrEqual(120);
  });
});

describe('category detection: mixed prompts', function () {
  const detector = PromptCraft.require('categoryDetector');
  const MIXED = [
    ['Explain recursion in Python with examples for beginners.', 'education', 'coding'],
    ['Write Python code to analyze sales data from a CSV file.', 'data_analysis', 'coding'],
    ['Explain photosynthesis and write a short poem about it.', 'creative_writing', 'education'],
    ['Create a business plan and a 6 month marketing timeline for my bakery.', 'business', 'planning'],
    ['Explain how a hash map works in Java.', 'coding', 'education'],
    ['Write Python code to scrape a website and save results to CSV, then summarize the data.', 'coding', 'data_analysis']
  ];
  MIXED.forEach(function (c) {
    it(c[1] + ' + ' + c[2] + ' ← "' + c[0] + '"', function () {
      const r = detector.detect(c[0]);
      expect(r.primary).toBe(c[1]);
      expect(r.secondary).toContain(c[2]);
      expect(r.isMixed).toBe(true);
    });
  });

  it('does not report a generic parent category as a second category', function () {
    ['Write an email for job.', 'Write a story about a dragon.', 'Summarize this article.', 'Write a README for my project.']
      .forEach(function (p) {
        const r = detector.detect(p);
        expect(r.secondary).notToContain('writing');
        expect(r.isMixed).toBe(false);
      });
  });

  it('never reports general_question as a secondary category', function () {
    ['Why is my React app showing a blank page?', 'What is the integral of sin(x)?', 'How can I increase sales for my online clothing store?']
      .forEach(function (p) { expect(detector.detect(p).secondary).notToContain('general_question'); });
  });

  it('distinguishes code translation from language translation', function () {
    expect(detector.detect('Translate this Java code into Python').primary).toBe('coding');
    expect(detector.detect('Translate this paragraph into Hindi').primary).toBe('translation');
  });
});

describe('category detection: properties', function () {
  const detector = PromptCraft.require('categoryDetector');

  it('is deterministic', function () {
    const p = 'Write Python code to analyze sales data from a CSV file.';
    expect(JSON.stringify(detector.detect(p))).toBe(JSON.stringify(detector.detect(p)));
  });

  it('is case and whitespace insensitive', function () {
    expect(detector.detect('  EXPLAIN   MACHINE LEARNING  ').primary).toBe('education');
    expect(detector.detect('write an EMAIL for job').primary).toBe('email');
  });

  it('reports confidence between 0 and 1 with a level', function () {
    const r = detector.detect('Translate this sentence to French: I love reading books.');
    expect(r.confidence).toBeGreaterThan(0.5);
    expect(r.confidence).toBeLessThanOrEqual(1);
    expect(r.confidenceLevel).toBe('high');
    expect(detector.detect('hello').confidence).toBe(0);
  });

  it('falls back to general_question for unrecognised questions and other for statements', function () {
    expect(detector.detect('Is it going to rain?').primary).toBe('general_question');
    expect(detector.detect('blue sky green grass').primary).toBe('other');
  });

  it('uses only the user prompt (no system prompt) for detection', function () {
    // detect() accepts only the user prompt; system prompts are handled by ruleContext as background
    expect(detector.detect.length).toBe(1);
  });
});
