/*
 * Weighted signals for category detection.
 *
 * terms:    { weight: [terms...] }   each distinct matching term adds its weight once
 * patterns: [{ re, weight }]         regex on the folded prompt; weight may be negative
 *
 * Weights: 6 = decisive (e.g. "translate", "email"), 4-5 = strong domain noun,
 * 2-3 = supportive, 1 = generic verb. Generic verbs (write, create, explain) never
 * decide a category alone except where the verb itself is the task ("explain").
 */
PromptCraft.define('categoryLexicon', function () {
  'use strict';

  const PL = 'python|javascript|typescript|java|c\\+\\+|c#|golang|rust|kotlin|swift|php|ruby|sql|html|css|bash|dart|scala|perl|matlab|vba|solidity|haskell|lua';
  const NL = 'english|hindi|gujarati|marathi|bengali|tamil|telugu|kannada|malayalam|punjabi|urdu|sanskrit|french|spanish|german|italian|portuguese|russian|chinese|mandarin|japanese|korean|arabic|turkish|dutch|nepali';

  const SIGNALS = {
    coding: {
      terms: {
        6: ['code', 'coding', 'debug*', 'refactor*', 'leetcode', 'stack trace', 'traceback', 'syntax error',
          'compile error', 'compiler', 'regex', 'regular expression', 'unit test', 'unit tests', 'api endpoint',
          'kod', 'कोड', 'કોડ*', 'प्रोग्रामिंग', 'પ્રોગ્રામિંગ*'],
        5: ['python', 'javascript', 'typescript', 'java', 'c++', 'c#', 'golang', 'rust', 'kotlin', 'php', 'ruby',
          'sql', 'html', 'css', 'bash', 'powershell', 'dart', 'flutter', 'react', 'angular', 'vue', 'django',
          'पायथन', 'જાવાસ્ક્રિપ્ટ*', 'जावास्क्रिप्ट', 'પાયથન*', 'जावा', 'જાવા*',
          'flask', 'fastapi', 'node.js', 'nodejs', 'spring boot', 'laravel', 'tkinter', 'jquery', 'next.js',
          'algorithm', 'bug', 'programming', 'frontend', 'backend', 'full-stack', 'database',
          'git', 'github', 'docker', 'kubernetes', 'script in', 'sorting algorithm', 'linked list',
          'binary search', 'data structure', 'data structures', 'oop', 'class in', 'api', 'rest api',
          'web app', 'webapp', 'mobile app', 'android app', 'ios app', 'chrome extension', 'chatbot',
          'variable', 'loop', 'recursion', 'array', 'compile', 'runtime', 'deploy*', 'repository',
          'pull request', 'npm', 'pip', 'matplotlib', 'seaborn', 'numpy', 'scikit-learn', 'sklearn', 'exception', 'null pointer', 'segmentation fault', 'swift'],
        3: ['function', 'functions', 'program', 'programs', 'प्रोग्राम', 'પ્રોગ્રામ*', 'website', 'app', 'application in', 'software',
          'script', 'query', 'framework', 'library', 'server', 'calculator', 'कैलकुलेटर', 'કેલ્ક્યુલેટર*', 'todo app', 'to-do app',
          'login page', 'game in', 'tic-tac-toe', 'snake game', 'vba', 'excel formula', 'automation'],
        1: ['implement', 'build', 'develop', 'fix']
      },
      patterns: [
        { re: /```/, weight: 8 },
        // real code syntax only: single words like "function" or "let" occur in ordinary prose
        { re: /\b(def|function)\s+\w+\s*\(|\b(const|let|var)\s+\w+\s*=|^\s*import\s+[\w.]+|public static|#include|console\.log|print\(/, weight: 3 },
        { re: /\b(my|this|the)\s+(code|program|script|function)\s+(is not|isn't|doesn't|does not|won't|keeps|throws|gives)/, weight: 4 },
        // "Write a Python function …": asking for new code outweighs mentioning a docstring or comments
        { re: /\b(write|create|implement|build|code|develop)\s+(a|an)\s+(\w+\s+){0,2}(function|program|script|class|method|algorithm)\b/, weight: 4 },
        // "Why does my website not load?", "My app keeps crashing": a software fault report
        { re: /\b(my|our|the|this)\s+(website|site|web ?page|app|application|server|api|database|program|script|code)\s+(?:\w+\s+){0,2}(not (load|loading|open|opening|start|starting|work|working|run|running|connect|connecting)|won'?t (load|open|start|run|connect)|doesn'?t (load|open|start|work|run)|keeps (crashing|freezing|failing)|crash(es|ed|ing)?|freez(es|ing)|is down|fails? to (load|start|open|connect))/, weight: 7 },
        { re: new RegExp('\\b(convert|translate|port|rewrite|migrate)\\b.*\\b(' + PL + ')\\b.*\\b(to|into|in)\\s+(' + PL + ')\\b'), weight: 6 },
        { re: /\b(in|using|with)\s+c\b(?!\s*[#+])|\bc\s+(program|programming|code|language)/, weight: 5 }
      ]
    },

    education: {
      terms: {
        6: ['eli5', 'teach me', 'lesson plan', 'explain like', 'like i\'m 5', 'like i am 5', 'homework',
          'समझा*', 'સમજાવ*', 'सिखा*', 'શીખવ*', 'samjha*', 'samjav*', 'samjao'],
        4: ['explain', 'teach', 'lesson', 'tutorial', 'concept', 'concepts', 'syllabus', 'quiz', 'exam',
          'exams', 'chapter', 'beginner', 'beginners', 'student', 'students', 'learn', 'understand',
          'definition of', 'difference between', 'notes on', 'study notes', 'revision notes', 'mcq',
          'mcqs', 'flashcards', 'how does', 'how do', 'why does', 'why do', 'principle', 'theory of',
          'व्याख्या', 'परिभाषा', 'छात्र*', 'विद्यार्थि*', 'कक्षा', 'अंतर', 'પરિભાષા*', 'વ્યાખ્યા*',
          'વિદ્યાર્થિ*', 'ધોરણ*', 'તફાવત*', 'farak', 'fark'],
        2: ['course', 'class', 'study', 'school', 'college', 'teacher', 'describe', 'what is', 'what are',
          'with examples', 'simple terms', 'simple english', 'in simple', 'basics of', 'introduction to',
          'overview of', 'शिक्षक', 'શિક્ષક*', 'पढ़ा*', 'भणाव*'],
        1: ['example', 'examples']
      },
      patterns: [
        { re: /\b(class|grade|std|standard)\s*\d+/, weight: 4 },
        { re: /\bwhat\s+(is|are)\s+(a|an|the)?\s*\w+(\s+\w+)?\s*\??$/, weight: 2 }
      ]
    },

    writing: {
      terms: {
        6: ['essay', 'article', 'blog', 'blog post', 'cover letter', 'proofread', 'paraphrase', 'rephrase',
          'statement of purpose', 'sop for', 'grammar', 'निबंध', 'लेख', 'નિબંધ*', 'લેખ*', 'nibandh', 'rewrite this',
          'linkedin post', 'speech', 'भाषण', 'ભાષણ*'],
        4: ['paragraph', 'letter', 'caption', 'captions', 'tweet', 'social media post', 'instagram post',
          'facebook post', 'bio', 'biography', 'product description', 'headline', 'headlines', 'resume', 'cv',
          'newsletter', 'press release', 'rewrite', 'reword', 'content for', 'website content', 'copywriting',
          'tagline', 'slogan', 'edit my', 'review my', 'improve my', 'पत्र', 'પત્ર*', 'patra', 'anuchhed',
          'अनुच्छेद', 'ફકરો*', 'testimonial', 'thank you note', 'invitation', 'announcement', 'apology letter'],
        1: ['write', 'draft', 'compose', 'लिख*', 'લખ*', 'likh*', 'lakho', 'lakhi']
      },
      patterns: []
    },

    email: {
      terms: {
        8: ['email', 'emails', 'e-mail', 'ईमेल', 'इमेल', 'ઇમેલ*', 'ઇમેઇલ*', 'ઇ-મેલ', 'imel'],
        5: ['mail', 'mails', 'मेल', 'મેલ*', 'subject line', 'out of office', 'inbox', 'cold outreach'],
        2: ['reply to', 'follow-up', 'follow up', 'recipient']
      },
      patterns: []
    },

    translation: {
      terms: {
        8: ['translate', 'translation', 'translator', 'अनुवाद', 'અનુવાદ*', 'ભાષાંતર*', 'anuvad', 'anuvaad',
          'bhashantar', 'ट्रांसलेट', 'ટ્રાન્સલેટ*'],
        2: ['meaning of', 'what does', 'mean in']
      },
      patterns: [
        { re: new RegExp('\\b(convert|change|write|say|put)\\b.*\\b(to|into|in)\\s+(' + NL + ')\\b'), weight: 4 },
        { re: new RegExp('\\bhow (do you|to|do i) say\\b.*\\bin\\s+(' + NL + ')\\b'), weight: 6 },
        { re: new RegExp('\\b(' + PL + ')\\b.*\\b(to|into)\\s+(' + PL + ')\\b'), weight: -8 }
      ]
    },

    summarization: {
      terms: {
        8: ['summar*', 'tl;dr', 'tldr', 'सारांश', 'સારાંશ*', 'saransh', 'synopsis', 'recap'],
        5: ['key points', 'main points', 'key takeaways', 'takeaways', 'condense', 'gist', 'shorten this',
          'in brief', 'संक्षेप*', 'ટૂંકમાં*', 'abstract of', 'highlights of', 'मुख्य बिंदु', 'મુખ્ય મુદ્દા']
      },
      patterns: [
        // a "resume summary" is a section being written, not a request to summarize
        { re: /\b(resume|cv|profile|linkedin|executive|professional|bio)\s+summary\b/, weight: -8 }
      ]
    },

    research: {
      terms: {
        6: ['research', 'literature review', 'peer-reviewed', 'peer reviewed', 'dissertation', 'thesis',
          'शोध', 'अनुसंधान', 'रिसर्च', 'સંશોધન*', 'રિસર્ચ*', 'shodh', 'case study', 'systematic review'],
        4: ['studies', 'sources', 'citations', 'cite', 'evidence', 'hypothesis', 'investigate', 'academic',
          'scholarly', 'journal', 'journals', 'findings', 'latest developments', 'state of the art',
          'market research', 'survey of', 'history of', 'impact of', 'effects of', 'causes of',
          'origin of', 'statistics on', 'trends in', 'report on'],
        3: ['pros and cons', 'advantages and disadvantages', 'compare', 'comparison', 'vs', 'versus'],
        2: ['paper', 'analysis of', 'information about', 'information on', 'facts about', 'in-depth']
      },
      patterns: [
        // "…for my history exam": studying a topic is learning, not a research brief
        { re: /\b(for|before)\s+(my|our|an|the|a|tomorrow'?s)\s+(\w+\s+){0,2}(exam|exams|test|quiz|homework|class|assignment)\b/, weight: -4 }
      ]
    },

    data_analysis: {
      terms: {
        6: ['dataset', 'data set', 'csv', 'spreadsheet', 'pivot table', 'excel sheet', 'data analysis',
          'analyze data', 'analyse data', 'analyze this data', 'data visualization', 'correlation',
          'regression analysis', 'outliers', 'descriptive statistics', 'pandas', 'pivot table', 'pivot tables',
          'matplotlib', 'seaborn', 'bar chart', 'pie chart', 'line chart', 'histogram', 'scatter plot', 'box plot', 'डेटा', 'ડેટા*', 'आंकड*', 'આંકડા*'],
        4: ['data', 'excel', 'statistics', 'statistical', 'chart', 'graph', 'visualize', 'visualise',
          'dashboard', 'metrics', 'kpi', 'kpis', 'trend', 'trends', 'the mean', 'mean and', 'median', 'standard deviation',
          'variance', 'distribution', 'sales data', 'survey results', 'columns', 'rows', 'sql query',
          'google sheets', 'power bi', 'tableau', 'forecast', 'insights', 'विश्लेषण', 'વિશ્લેષણ*'],
        2: ['analyze', 'analyse', 'analysis', 'analyzing', 'analysing', 'analytics', 'numbers', 'figures', 'table',
          'percentages', 'growth rate', 'expenses', 'spending', 'transactions', 'revenue', 'sales figures',
          'खर्च', 'ખર્ચ*']
      },
      patterns: [
        // job titles are not data tasks ("a junior data analyst job")
        { re: /\bdata\s+(analyst|analysts|scientist|scientists|engineer|engineers|entry)\b/, weight: -6 },
        { re: /(-?\d+(\.\d+)?[,\s]+){5,}/, weight: 3 }
      ]
    },

    business: {
      terms: {
        6: ['business plan', 'pitch deck', 'swot', 'go-to-market', 'marketing strategy', 'business model',
          'startup', 'व्यापार', 'व्यवसाय', 'बिजनेस', 'વ્યવસાય*', 'ધંધ*', 'બિઝનેસ*', 'vyapar', 'dhandh*',
          'मार्केटिंग', 'માર્કેટિંગ*'],
        4: ['business', 'marketing', 'sales', 'revenue', 'profit', 'profits', 'customers', 'brand', 'branding',
          'investor', 'investors', 'stakeholders', 'competitor', 'competitors', 'competitive analysis',
          'pricing', 'roi', 'product launch', 'b2b', 'b2c', 'entrepreneur', 'company', 'market',
          'monetize', 'monetization', 'value proposition', 'growth strategy', 'customer retention',
          'small business', 'e-commerce', 'ecommerce', 'shop', 'store', 'restaurant', 'bakery', 'cafe',
          'ग्राहक', 'ગ્રાહક*', 'दुकान', 'દુકાન*'],
        2: ['strategy', 'proposal', 'client', 'clients', 'meeting', 'team', 'negotiation', 'budget', 'hiring',
          'employees', 'okr', 'okrs', 'product']
      },
      patterns: []
    },

    creative_writing: {
      terms: {
        8: ['story', 'stories', 'poem', 'poems', 'poetry', 'short story', 'novel', 'fiction', 'fairy tale',
          'lyrics', 'haiku', 'limerick', 'sonnet', 'screenplay', 'once upon a time', 'bedtime story',
          'कहानी', 'कविता', 'शायरी', 'वार्ता', 'વાર્તા*', 'કવિતા*', 'kahani', 'kavita', 'shayari', 'varta'],
        5: ['song', 'characters', 'dialogue', 'fantasy', 'sci-fi', 'science fiction', 'rhyme',
          'rhyming', 'joke', 'jokes', 'riddle', 'verse', 'stanza', 'fable', 'myth', 'villain', 'hero',
          'protagonist', 'gazal', 'ghazal', 'गीत', 'ગીત', 'geet', 'movie script', 'film script', 'skit', 'play script'],
        2: ['creative', 'imaginary', 'imagine', 'character']
      },
      patterns: [
        // "the plot of the story" but not "plot a bar chart"
        { re: /\bplot\b(?!.*\b(chart|graph|histogram|data|axis|axes|curve|function|points|line|bar|scatter))/, weight: 3 }
      ]
    },

    mathematics: {
      terms: {
        8: ['equation', 'equations', 'algebra', 'geometry', 'calculus', 'trigonometry', 'integral', 'derivative',
          'theorem', 'mathematics', 'math', 'maths', 'गणित', 'समीकरण', 'ગણિત*', 'સમીકરણ*', 'ganit', 'samikaran',
          'quadratic', 'polynomial', 'logarithm'],
        5: ['solve', 'calculate', 'compute', 'probability', 'fraction', 'fractions', 'percentage of',
          'matrix', 'matrices', 'prove', 'proof', 'differentiate', 'integrate', 'factorize', 'factorise',
          'simplify the expression', 'lcm', 'hcf', 'gcd', 'square root', 'area of', 'volume of',
          'perimeter of', 'arithmetic', 'हल', 'ઉકેલ*', 'formula for'],
        4: ['speed', 'velocity', 'distance', 'simple interest', 'compound interest', 'ratio', 'how long will it take'],
        2: ['find the value', 'how much is', 'sum of', 'product of', 'average of']
      },
      patterns: [
        { re: /\d\s*[-+*/^×÷]\s*\d/, weight: 5 },
        { re: /\b\d*[xyz]\s*(\^|\*\*|²)\s*\d?|\b\d+[xyz]\b|[xyz]\s*=\s*-?\d|=\s*0\b/, weight: 6 },
        { re: /√|∫|∑|π|\bsin\s*\(|\bcos\s*\(|\btan\s*\(|\blog\s*\(|\bd\/dx\b/, weight: 6 },
        { re: /\d+\s*%\s*of\s*\d+/, weight: 6 },
        // word problems: quantities with units and a question
        { re: /\d+(\.\d+)?\s*(km|kms|kilometers?|kilometres?|miles?|meters?|metres?|cm|kg|grams?|liters?|litres?|hours?|hrs|minutes?|seconds?|rs|rupees|dollars|%)\b.*\?/, weight: 5 }
      ]
    },

    technical_documentation: {
      terms: {
        8: ['documentation', 'readme', 'docstring', 'docstrings', 'jsdoc', 'javadoc', 'api docs', 'api documentation',
          'user manual', 'installation guide', 'setup guide', 'release notes', 'changelog', 'technical specification',
          'tech spec', 'design doc', 'design document', 'troubleshooting guide', 'openapi', 'swagger',
          'दस्तावेज*', 'દસ્તાવેજ*'],
        5: ['user guide', 'manual', 'how-to guide', 'sop', 'standard operating procedure', 'knowledge base',
          'wiki page', 'architecture document', 'comments to', 'code comments', 'document the', 'document this',
          'document my', 'endpoints', 'spec'],
        2: ['guide', 'technical', 'specification']
      },
      patterns: [
        // "…and include a docstring": documentation as one requirement of new code, not the task
        { re: /\b(include|includes|including|with|plus|and add|also add)\s+(?:[\w,]+\s+){0,4}(docstrings?|comments|jsdoc)\b/, weight: -6 }
      ]
    },

    general_question: {
      terms: {
        3: ['who is', 'who was', 'who are', 'when did', 'when was', 'when is', 'where is', 'where are', 'how many',
          'how much', 'how far', 'how long', 'how old', 'should i', 'is it', 'are there', 'can i', 'which is',
          'what time', 'what year', 'capital of',
          'कौन', 'कब', 'कहां', 'कितना', 'कितने', 'कोण', 'કોણ', 'ક્યારે*', 'ક્યાં*', 'કેટલ*', 'kaun', 'kab', 'kahan', 'kitna'],
        2: ['what is', 'what are', 'why is', 'why are', 'how to', 'is there', 'difference between', 'what does', 'mean',
          'क्या', 'क्यों', 'कैसे', 'શું', 'કેમ', 'કેવી રીતે', 'kya', 'kyun', 'kaise', 'shu', 'kem'],
        1: ['best', 'recommend']
      },
      // Counted even without a question mark: requests for general information/advice.
      alwaysTerms: {
        4: ['tips', 'tips for', 'advice', 'advice on', 'ideas for', 'suggestions for', 'ways to', 'tell me about',
          'how to', 'facts about', 'benefits of', 'सुझाव', 'टिप्स', 'सलाह', 'ટિપ્સ*', 'સલાહ*', 'સૂચનો*', 'tips do', 'salah']
      },
      patterns: [
        { re: /\?\s*$/, weight: 2 }
      ]
    },

    planning: {
      terms: {
        8: ['itinerary', 'timetable', 'study plan', 'workout plan', 'diet plan', 'meal plan', 'travel plan',
          'trip plan', 'plan a trip', 'plan my', 'schedule for', 'routine for', 'daily routine', 'roadmap',
          'समय सारणी', 'दिनचर्या', 'યોજના*', 'યોજના બનાવ*', 'સમયપત્રક*', 'દિનચર્યા*', 'योजना', 'yojana',
          'event plan', 'wedding plan', 'party plan', 'project plan', 'action plan', 'weekly plan'],
        5: ['plan', 'planning', 'schedule', 'trip', 'vacation', 'travel', 'agenda', 'timeline', 'milestones',
          'checklist', 'routine', 'prepare for', 'preparation', 'organize',
          'organise', 'प्लान', 'यात्रा', 'પ્લાન*', 'પ્રવાસ*', 'tour', 'holiday'],
        2: ['goals', 'goal', 'steps to', 'budget', 'weekly', 'daily', 'month', 'week', 'weekend']
      },
      patterns: [
        { re: /\b\d+\s*-?\s*(day|days|week|weeks|month|months)\b.*\b(plan|trip|schedule|itinerary|routine|program)\b/, weight: 4 },
        { re: /\b(to-?do|todo) list\b(?!\s+(app|application|website|program|in|using|with))/, weight: 5 }
      ]
    },

    image_generation: {
      terms: {
        8: ['generate an image', 'generate image', 'create an image', 'create image', 'make an image',
          'image of', 'picture of', 'photo of', 'illustration of', 'drawing of', 'painting of', 'logo for',
          'midjourney', 'dall-e', 'dalle', 'stable diffusion', 'image prompt', 'photorealistic', 'wallpaper',
          'चित्र', 'तस्वीर', 'इमेज', 'ચિત્ર*', 'ઇમેજ*', 'tasveer', 'tasvir', 'chitra'],
        5: ['image', 'picture', 'illustration', 'drawing', 'painting', 'logo', 'artwork', 'portrait',
          'poster', 'draw', 'paint', 'sketch', 'render', 'anime style', 'digital art', 'oil painting',
          'watercolor', 'watercolour', '3d render', 'cartoon', 'thumbnail', 'banner', 'icon for', 'concept art'],
        2: ['photo', 'visual', 'style', 'background', 'lighting', '4k', '8k', 'cinematic', 'ultra realistic']
      },
      patterns: [
        { re: /--ar\s*\d+:\d+|\b(16:9|9:16|1:1|4:3)\b/, weight: 4 }
      ]
    }
  };

  // When one of these is selected, the listed categories are not reported as
  // secondary: they are a generic parent (writing) or just the sentence form.
  const SUBSUMES = {
    email: ['writing'],
    creative_writing: ['writing'],
    technical_documentation: ['writing', 'coding'],
    summarization: ['writing', 'education'],
    data_analysis: ['summarization'],
    translation: ['writing', 'education'],
    image_generation: ['writing', 'creative_writing'],
    mathematics: ['education'],
    research: ['education'],
    planning: ['education']
  };

  // Tie-break order: more specific categories first.
  const PRIORITY = [
    'translation', 'summarization', 'email', 'image_generation', 'technical_documentation', 'mathematics',
    'coding', 'data_analysis', 'creative_writing', 'planning', 'research', 'business', 'education',
    'writing', 'general_question', 'other'
  ];

  return { SIGNALS: SIGNALS, SUBSUMES: SUBSUMES, PRIORITY: PRIORITY };
});
