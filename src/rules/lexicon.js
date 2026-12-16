/*
 * Multilingual vocabularies used by feature extraction (English, Hindi in
 * Devanagari, Gujarati script, romanized Hindi/Gujarati).
 * Terms ending in "*" are stems: they match any word starting with the stem.
 * Matching is done on folded text (see textUtils.fold), so spelling variants of
 * nukta / long-short vowels need not be listed twice.
 */
PromptCraft.define('lexicon', function () {
  'use strict';

  const ACTION_VERBS = [
    // English
    'write', 'rewrite', 'create', 'make', 'build', 'develop', 'design', 'generate', 'produce', 'draft',
    'compose', 'explain', 'describe', 'define', 'teach', 'tell', 'list', 'give', 'show', 'provide',
    'summarize', 'summarise', 'translate', 'convert', 'analyze', 'analyse', 'compare', 'evaluate',
    'review', 'assess', 'solve', 'calculate', 'compute', 'find', 'identify', 'fix', 'debug', 'refactor',
    'optimize', 'optimise', 'improve', 'edit', 'proofread', 'paraphrase', 'rephrase', 'outline', 'plan',
    'organize', 'organise', 'schedule', 'prepare', 'suggest', 'recommend', 'brainstorm', 'draw', 'paint',
    'illustrate', 'implement', 'code', 'help', 'research', 'investigate', 'discuss', 'predict', 'estimate',
    'prove', 'derive', 'simplify', 'document', 'test', 'check', 'correct', 'shorten', 'expand', 'elaborate',
    'classify', 'extract', 'format', 'sort', 'rank', 'answer', 'reply', 'respond', 'change', 'update',
    'modify', 'add', 'remove', 'complete', 'continue', 'proofread', 'need', 'want', 'would like',
    'looking for', 'can you', 'could you', 'please', 'render', 'integrate', 'differentiate', 'factor',
    'factorise', 'factorize', 'recap', 'condense', 'teach me', 'guide', 'convince', 'persuade',
    'plot', 'visualize', 'visualise', 'tabulate', 'tl;dr', 'tldr', 'eli5', 'summary of', 'translation of',
    // Hindi (Devanagari)
    'लिख*', 'बना*', 'समझा*', 'बता*', 'दीजिए', 'दें', 'कीजिए', 'करें', 'करो', 'कर दो', 'अनुवाद', 'सारांश',
    'हल', 'सुझा*', 'तैयार', 'विश्लेषण', 'तुलना', 'सुधार*', 'सिखा*', 'चाहिए', 'चाहता', 'चाहती',
    // Gujarati
    'લખ*', 'બનાવ*', 'સમજાવ*', 'કહો', 'જણાવ*', 'આપો', 'આપશો', 'કરો', 'કરી આપો', 'અનુવાદ', 'ભાષાંતર',
    'સારાંશ', 'ઉકેલ*', 'સૂચવ*', 'તૈયાર', 'વિશ્લેષણ', 'સરખામણી', 'સુધાર*', 'શીખવ*', 'જોઈએ', 'જોઇએ',
    // Romanized Hindi / Gujarati
    'likh*', 'banao', 'banaiye', 'banaye', 'bana do', 'samjha*', 'batao', 'bataiye', 'bata do', 'karo',
    'kariye', 'kijiye', 'kar do', 'dijiye', 'chahiye', 'lakho', 'lakhi', 'banav*', 'samjav*', 'samjao',
    'kaho', 'janav*', 'aapo', 'apo', 'sudhar*', 'joie', 'joiye'
  ];

  const QUESTION_START = [
    'what', 'who', 'whom', 'whose', 'when', 'where', 'why', 'how', 'which', 'is', 'are', 'am', 'was',
    'were', 'do', 'does', 'did', 'can', 'could', 'should', 'would', 'will', 'shall', 'may', 'might',
    'has', 'have', 'had'
  ];
  // Indic question words can appear anywhere in the sentence.
  const QUESTION_ANYWHERE = [
    'क्या', 'कौन', 'कब', 'कहां', 'क्यों', 'कैसे', 'कितना', 'कितने', 'कितनी', 'किस*',
    'શું', 'કોણ', 'ક્યારે', 'ક્યાં', 'કેમ', 'કેવી રીતે', 'કેવું', 'કેટલ*', 'કયું', 'કયો', 'કઈ',
    'kya', 'kaun', 'kab', 'kahan', 'kyun', 'kyu', 'kyon', 'kaise', 'kitna', 'kitne', 'kaunsa',
    'shu', 'kyare', 'kem', 'kevi rite', 'ketla', 'ketlu'
  ];

  const AUDIENCE = [
    'beginner', 'beginners', 'novice', 'newbie', 'student', 'students', 'kid', 'kids', 'child', 'children',
    'teenager', 'teenagers', 'teen', 'teens', 'adult', 'adults', 'expert', 'experts', 'professional',
    'professionals', 'developer', 'developers', 'engineer', 'engineers', 'manager', 'boss', 'team',
    'colleague', 'colleagues', 'client', 'clients', 'customer', 'customers', 'investor', 'investors',
    'stakeholder', 'stakeholders', 'recruiter', 'hiring manager', 'hr', 'professor', 'teacher', 'principal',
    'audience', 'readers', 'non-technical', 'non technical', 'layman', 'layperson', 'high school',
    'college', 'university', 'users', 'end users', 'end-users', 'admins', 'administrators', 'parents',
    'family', 'friend', 'friends', 'landlord', 'employees', 'staff', 'leadership', 'executives',
    'interviewer', 'company', 'employer', 'mentor', 'contributors', 'managers', 'teachers', 'professors',
    'recruiters', 'owners', 'business owners', 'marketers', 'designers', 'doctors', 'nurses', 'patients',
    'freshers', 'graduates', 'seniors', 'retirees', 'visitors', 'partners', 'buyers', 'followers', 'eli5', "like i'm 5", 'like i am 5',
    'like i am five', "like i'm five", 'year-old', 'years old', 'year old',
    'शुरुआती', 'छात्र*', 'विद्यार्थि*', 'बच्च*', 'कक्षा', 'शिक्षक', 'ग्राहक', 'टीम', 'मैनेजर', 'बॉस', 'दोस्त*',
    'વિદ્યાર્થિ*', 'બાળક*', 'ધોરણ*', 'શિક્ષક*', 'ગ્રાહક*', 'ટીમ*', 'મેનેજર*', 'મિત્ર*', 'શરૂઆત*', 'બોસ*', 'સાહેબ*',
    'bachch*', 'dost', 'vidyarthi'
  ];
  const AUDIENCE_PATTERNS = [/\b(class|grade|std|standard)\s*\d+/i, /\b\d+(st|nd|rd|th)\s+(grade|class|standard)/i];

  const LEVEL = [
    'simple', 'simply', 'easy', 'basic', 'basics', 'beginner', 'beginners', 'advanced', 'intermediate',
    'in-depth', 'in depth', 'technical', 'layman', "layman's terms", 'plain english', 'simple english',
    'simple terms', 'simple words', 'simple language', 'eli5', 'non-technical', 'expert level',
    'आसान', 'सरल', 'सरलता', 'શરૂઆત*', 'સરળ', 'સહેલ*', 'aasan', 'asan', 'asaan', 'saral', 'sahel*', 'saral bhasha'
  ];

  const TONE = [
    'formal', 'informal', 'professional', 'friendly', 'casual', 'polite', 'persuasive', 'humorous',
    'funny', 'serious', 'warm', 'enthusiastic', 'empathetic', 'respectful', 'conversational', 'witty',
    'sarcastic', 'inspirational', 'inspiring', 'motivational', 'emotional', 'academic tone', 'neutral',
    'assertive', 'apologetic', 'grateful', 'cheerful', 'romantic', 'playful', 'tone', 'heartfelt',
    'sincere', 'confident', 'humble', 'courteous', 'firm', 'urgent', 'optimistic', 'dramatic',
    'औपचारिक', 'अनौपचारिक', 'विनम्र', 'मजेदार', 'गंभीर', 'भावुक', 'प्रेरक', 'प्रेरणादायक', 'सम्मान*',
    'ઔપચારિક', 'અનૌપચારિક', 'નમ્ર', 'રમૂજી', 'ગંભીર', 'ભાવનાત્મક', 'પ્રેરણા*', 'આદર*',
    'vinamra', 'majedar', 'mazedar', 'aupcharik'
  ];

  const LENGTH = [
    'short', 'shorter', 'brief', 'briefly', 'concise', 'concisely', 'longer', 'long essay', 'long story',
    'long answer', 'long article', 'long post', 'long-form', 'detailed',
    'in detail', 'one paragraph', 'single paragraph', 'one page', 'one-page', 'one line', 'one-line',
    'one sentence', 'few sentences', 'few lines', 'a few words', 'tweet-length',
    'word limit', 'word count', 'in short',
    'छोटा', 'छोटी', 'छोटे', 'संक्षिप्त', 'संक्षेप*', 'विस्तार*', 'लंबा', 'लंबी',
    'ટૂંક*', 'વિસ્તાર*', 'લાંબ*', 'chhota', 'chhoti', 'vistar*'
  ];
  const LENGTH_PATTERNS = [
    // Starts only at the first digit of a number of at most 15 digits, and each space can match in one way
    // only: a long run of digits or spaces is rejected in linear time instead of freezing the page.
    /(?<!\d)\d{1,15}(?:\s*(?:-|to)(?:\s*\d{1,15})?|\s+\d{1,15})?\s*(words?|sentences?|paragraphs?|lines?|pages?|bullet points?|bullets|points|characters|chars|minutes?|mins?|slides?|stanzas?|verses?|tweets?|items|steps|tips|ideas|examples|questions)\b/i,
    /\b(one|two|three|four|five|six|seven|eight|nine|ten|a few|few)\s+(words?|sentences?|paragraphs?|lines?|pages?|bullet points?|points|stanzas?|verses?|slides?)\b/i,
    /\b(under|less than|no more than|at most|maximum of|max|up to)\s+\d+/i,
    /\d+\s*(शब्द|वाक्य|पंक्ति|पेज|पन्न|पॉइंट|बिंदु)/,
    /\d+\s*(શબ્દ|વાક્ય|લીટી|પંક્તિ|પાના|પેજ|મુદ્દા|પોઇન્ટ)/
  ];

  const FORMAT = [
    'table', 'tabular', 'bullet*', 'list', 'numbered', 'json', 'csv', 'xml', 'yaml', 'markdown', 'outline',
    'headings', 'headers', 'sections', 'step-by-step', 'step by step', 'in points', 'point-wise',
    'pointwise', 'paragraph', 'paragraphs', 'q&a', 'faq', 'flashcards', 'slides', 'slide deck',
    'chart', 'graph', 'diagram', 'template', 'code block', 'report', 'pros and cons', 'checklist',
    'timeline', 'day-by-day', 'day by day', 'one-liner', 'format', 'structured', 'matrix', 'pdf',
    'तालिका', 'बिंदु*', 'सूची', 'पॉइंट*', 'स्टेप', 'ટેબલ', 'કોષ્ટક', 'મુદ્દા*', 'યાદી', 'પોઇન્ટ*', 'સ્ટેપ',
    'points me', 'point me'
  ];

  const CONSTRAINT = [
    'must', 'must not', 'should', 'should not', 'only', 'without', 'avoid', "don't", 'do not', 'never',
    'limit', 'limited', 'at least', 'at most', 'no more than', 'not more than', 'less than', 'maximum',
    'minimum', 'max', 'min', 'exclude', 'excluding', 'budget', 'deadline', 'within', 'requirement*',
    'make sure', 'ensure', 'strictly', 'no longer than',
    'केवल', 'सिर्फ', 'बिना', 'जरूर*', 'कम से कम', 'ज्यादा से ज्यादा', 'मत',
    'ફક્ત', 'માત્ર', 'વગર', 'જરૂર*', 'ઓછામાં ઓછ*', 'નહીં', 'sirf', 'keval', 'bina', 'zaroor', 'jarur*', 'fakt', 'matra'
  ];

  const EXAMPLE_MENTION = ['example*', 'e.g', 'eg', 'for instance', 'such as', 'sample', 'उदाहरण', 'ઉદાહરણ', 'udaharan'];

  const CONTEXT_CUES = [
    'because', 'since', 'i am', "i'm", 'we are', "we're", 'my', 'our', 'background', 'context', 'currently',
    'i have', 'i want', 'i need', 'for my', 'for our', 'as a', 'working on', 'goal is', 'purpose', 'so that',
    'मैं', 'मेरा', 'मेरे', 'मेरी', 'हम', 'हमारा', 'हमारी', 'क्योंकि',
    'હું', 'મારા', 'મારી', 'મારો', 'મારું', 'અમે', 'અમારા', 'અમારી', 'કારણ કે',
    'mera', 'meri', 'mere', 'mujhe', 'hum', 'hamara', 'kyunki', 'maro', 'mari', 'mara', 'maru', 'ame', 'amara'
  ];

  // Vague wording: kept deliberately narrow to avoid false positives
  // ("things", "some", "kind of" are normal in clear prompts).
  const VAGUE = [
    'something', 'stuff', 'whatever', 'somehow', 'etc', 'and so on', 'some kind of', 'some sort of',
    'make it better', 'make it good', 'make it nice', 'make it cool', 'make it interesting',
    'something like that', 'or something', 'blah',
    'कुछ भी', 'कुछ अच्छा', 'वगैरह', 'आदि', 'કંઈક', 'કંઈ પણ', 'કંઇક', 'વગેરે',
    'kuch bhi', 'kuch accha', 'kuch acha', 'wagairah', 'vagairah', 'vagere'
  ];

  const SHORT_WORDS = ['short', 'brief', 'briefly', 'concise', 'concisely', 'one line', 'one-line', 'one sentence', 'in short', 'tl;dr'];
  const LONG_WORDS = ['detailed', 'in detail', 'in-depth', 'in depth', 'comprehensive', 'exhaustive', 'thorough', 'lengthy', 'long'];

  /* A length word that describes one part of the answer. */
  const PART_LENGTH_PATTERN = /\b(?:short|brief|concise|detailed|long|comprehensive|thorough)(?:,?\s+[a-z-]+)?\s+(?:summar(?:y|ies)|conclusions?|introductions?|intro|paragraphs?|sentences?|lists?|tables?|examples?|titles?|overview|steps?|sections?|checklists?|notes?|questions?|closing|comments?)\b/gi;

  const PROGRAMMING_LANGUAGES = [
    'python', 'javascript', 'js', 'typescript', 'java', 'c++', 'c#', 'golang', 'go lang',
    'rust', 'kotlin', 'swift', 'php', 'ruby', 'sql', 'mysql', 'postgresql', 'postgres', 'sqlite',
    'html', 'css', 'bash', 'shell', 'powershell', 'r language', 'matlab', 'scala', 'perl', 'dart',
    'flutter', 'react', 'react native', 'angular', 'vue', 'svelte', 'node.js', 'nodejs',
    'express.js', 'expressjs', 'django', 'flask', 'fastapi', 'spring boot', '.net', 'asp.net', 'laravel',
    'rails', 'tailwind', 'bootstrap', 'jquery', 'next.js', 'nextjs', 'pandas', 'numpy', 'tensorflow',
    'pytorch', 'excel vba', 'vba', 'solidity', 'assembly language', 'haskell', 'lua', 'unity3d', 'tkinter',
    'arduino', 'mongodb', 'graphql', 'android', 'ios', 'wordpress', 'excel formula', 'google sheets',
    'पायथन', 'पाइथन', 'जावा', 'जावास्क्रिप्ट', 'પાયથન*', 'જાવા*', 'જાવાસ્ક્રિપ્ટ*'
  ];

  // Single-letter / ambiguous language names need context to count.
  const PROGRAMMING_LANGUAGE_PATTERNS = [
    /\b(in|using|with)\s+c\b(?!\s*[#+])/i, /\bc\s+(program|programming|code|language|function)/i,
    /\b(go|r)\s+(program|programming|code|language|script)\b/i, /\bin\s+(go|r)\s*[.,!?]?$/i, /\bin\s+go\s+(that|which|for|using|with)\b/i
  ];

  const LANGUAGE_NAMES = [
    'english', 'hindi', 'gujarati', 'marathi', 'bengali', 'bangla', 'tamil', 'telugu', 'kannada',
    'malayalam', 'punjabi', 'urdu', 'sanskrit', 'odia', 'french', 'spanish', 'german', 'italian',
    'portuguese', 'russian', 'chinese', 'mandarin', 'japanese', 'korean', 'arabic', 'turkish', 'dutch',
    'greek', 'hebrew', 'persian', 'farsi', 'thai', 'vietnamese', 'indonesian', 'swahili', 'nepali',
    'अंग्रेजी', 'इंग्लिश', 'हिंदी', 'हिन्दी', 'गुजराती', 'मराठी', 'फ्रेंच', 'संस्कृत', 'उर्दू',
    'અંગ્રેજી*', 'ઇંગ્લિશ*', 'હિન્દી*', 'હિંદી*', 'ગુજરાતી*', 'મરાઠી*', 'સંસ્કૃત*'
  ];

  const TIMEFRAME = [
    'today', 'tomorrow', 'tonight', 'weekend', 'day', 'my day', 'this week', 'week', 'weeks', 'month', 'months', 'year', 'years',
    'daily', 'weekly', 'monthly', 'quarter', 'quarterly', 'semester', 'deadline', 'next week', 'next month',
    'morning', 'evening', 'by monday', 'by friday', 'summer', 'winter', 'holiday',
    'दिन', 'हफ्ते', 'हफ्ता', 'सप्ताह', 'महीने', 'महीना', 'साल', 'घंटे', 'रोज', 'रोजाना',
    'દિવસ*', 'અઠવાડિય*', 'મહિન*', 'વર્ષ', 'કલાક', 'રોજ*', 'din', 'hafte', 'mahine', 'divas'
  ];
  const TIMEFRAME_PATTERNS = [
    /\d+\s*-?\s*(day|days|week|weeks|month|months|year|years|hours?|hrs?|minutes?|mins?)\b/i,
    /\b(19|20)\d{2}\b/,
    /\b(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)\b/i,
    /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i,
    /\d+\s*(दिन|हफ्ते|सप्ताह|महीने|साल|घंटे)/, /\d+\s*(દિવસ|અઠવાડિ|મહિન|વર્ષ|કલાક)/
  ];

  const RESPONSE_LANGUAGE_PATTERNS = [
    /\b(in|into|reply in|respond in|answer in|write in|use)\s+(english|hindi|gujarati|hinglish|marathi|french|spanish|german)\b/i,
    /(अंग्रेजी|इंग्लिश|हिंदी|हिन्दी|गुजराती)\s*में/,
    /(અંગ્રેજી|ઇંગ્લિશ|હિન્દી|હિંદી|ગુજરાતી)\s*માં/,
    /(english|hindi|gujarati|hinglish)\s+(me|mein|ma|maa)\b/i
  ];

  // Generic words ignored when checking whether a prompt names a real subject.
  const STOPWORDS = [
    'a', 'an', 'the', 'and', 'or', 'but', 'to', 'of', 'in', 'on', 'for', 'with', 'about', 'into', 'from',
    'by', 'at', 'as', 'me', 'my', 'i', 'you', 'your', 'it', 'its', 'this', 'that', 'these', 'those',
    'please', 'kindly', 'can', 'could', 'would', 'will', 'should', 'some', 'any', 'one', 'new', 'us',
    'we', 'our', 'is', 'are', 'be', 'do', 'just', 'also', 'so', 'very', 'really', 'something', 'thing',
    'up', 'out', 'here', 'there', 'now', 'all', 'more', 'him', 'her', 'them', 'they', 'he', 'she',
    'good', 'nice', 'great', 'best', 'better', 'cool', 'awesome', 'perfect', 'quick', 'quickly',
    'following', 'given', 'above', 'below', 'attached', 'provided', 'regarding', 'using', 'via',
    // tone / length / level modifiers are not subjects
    'short', 'long', 'brief', 'detailed', 'simple', 'small', 'big', 'professional', 'formal', 'informal',
    'friendly', 'funny', 'casual', 'polite', 'easy', 'basic', 'creative', 'interesting', 'cute',
    // Hindi / Gujarati function words
    'के', 'की', 'का', 'में', 'है', 'हैं', 'एक', 'लिए', 'और', 'को', 'से', 'पर', 'यह', 'ये', 'इस', 'इसे',
    'इसको', 'मुझे', 'मेरे', 'मेरा', 'मेरी', 'कुछ', 'करो', 'करें', 'कीजिए', 'दो', 'दें', 'दीजिए', 'जी', 'प्लीज',
    'ના', 'ની', 'નો', 'નું', 'માં', 'છે', 'એક', 'માટે', 'અને', 'ને', 'થી', 'પર', 'આ', 'આને', 'મને', 'મારા',
    'મારી', 'મારો', 'કંઈક', 'કરો', 'આપો', 'જી', 'પ્લીઝ',
    'ek', 'ke', 'ki', 'ka', 'mein', 'hai', 'liye', 'aur', 'ko', 'se', 'par', 'yeh', 'ye', 'is', 'ise',
    'isko', 'mujhe', 'mera', 'meri', 'mere', 'kuch', 'karo', 'do', 'dijiye', 'ji', 'plz', 'pls',
    'na', 'ni', 'no', 'nu', 'ma', 'che', 'chhe', 'mate', 'ane', 'ne', 'thi', 'aa', 'mane', 'aapo', 'apo'
  ];

  return {
    ACTION_VERBS: ACTION_VERBS,
    QUESTION_START: QUESTION_START,
    QUESTION_ANYWHERE: QUESTION_ANYWHERE,
    AUDIENCE: AUDIENCE,
    AUDIENCE_PATTERNS: AUDIENCE_PATTERNS,
    LEVEL: LEVEL,
    TONE: TONE,
    LENGTH: LENGTH,
    LENGTH_PATTERNS: LENGTH_PATTERNS,
    FORMAT: FORMAT,
    CONSTRAINT: CONSTRAINT,
    EXAMPLE_MENTION: EXAMPLE_MENTION,
    CONTEXT_CUES: CONTEXT_CUES,
    VAGUE: VAGUE,
    SHORT_WORDS: SHORT_WORDS,
    LONG_WORDS: LONG_WORDS,
    PART_LENGTH_PATTERN: PART_LENGTH_PATTERN,
    PROGRAMMING_LANGUAGES: PROGRAMMING_LANGUAGES,
    PROGRAMMING_LANGUAGE_PATTERNS: PROGRAMMING_LANGUAGE_PATTERNS,
    LANGUAGE_NAMES: LANGUAGE_NAMES,
    TIMEFRAME: TIMEFRAME,
    TIMEFRAME_PATTERNS: TIMEFRAME_PATTERNS,
    RESPONSE_LANGUAGE_PATTERNS: RESPONSE_LANGUAGE_PATTERNS,
    STOPWORDS: STOPWORDS
  };
});
