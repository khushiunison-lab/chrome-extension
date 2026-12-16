/*
 * Coding: building something new (programs, apps, functions, websites).
 * Fixing existing code is handled by the debugging strategy.
 *
 * Requirements come from what is being built. Well-known small programs
 * (calculator, to-do list, …) get their standard features. Anything else gets
 * a [features] placeholder instead of invented features. A missing programming
 * language is never guessed: it becomes a placeholder.
 */
PromptCraft.define('improve.strategy.coding', function (require) {
  'use strict';
  const K = require('improveKit');

  const CLEAN = {
    en: 'Write clean, readable, and well-structured code.',
    hi: 'कोड साफ़, पढ़ने में आसान और व्यवस्थित हो।',
    gu: 'કોડ સ્વચ્છ, વાંચવામાં સરળ અને વ્યવસ્થિત હોય.',
    'hi-Latn': 'Code clean, readable aur well-structured ho.',
    'gu-Latn': 'Code clean, readable ane well-structured hoy.'
  };
  const ERRORS = {
    en: 'Handle invalid input and errors gracefully.',
    hi: 'गलत इनपुट और एरर को सही तरीके से संभाला जाए।',
    gu: 'ખોટા ઇનપુટ અને એરરને યોગ્ય રીતે સંભાળવામાં આવે.',
    'hi-Latn': 'Invalid input aur errors ko sahi tarah handle karo.',
    'gu-Latn': 'Invalid input ane errors ne yogya rite handle karo.'
  };
  const FEATURES = {
    en: 'Include these features: [list the main features you need].',
    hi: 'ये फ़ीचर्स शामिल हों: [ज़रूरी मुख्य फ़ीचर्स की सूची]।',
    gu: 'આ ફીચર્સ સામેલ હોય: [જરૂરી મુખ્ય ફીચર્સની યાદી].',
    'hi-Latn': 'Ye features shamil hon: [zaroori main features ki list].',
    'gu-Latn': 'Aa features saamel hoy: [jaruri main features ni list].'
  };

  /* The expected result, when the points do not already say it. */
  const DELIVER = {
    en: 'Provide the complete code with a short explanation of how to run it.',
    hi: 'पूरा कोड दें और संक्षेप में बताएँ कि उसे कैसे चलाना है।',
    gu: 'પૂરો કોડ આપો અને ટૂંકમાં જણાવો કે તેને કેવી રીતે ચલાવવો.',
    'hi-Latn': 'Poora code do aur short mein batao ki use kaise run karna hai.',
    'gu-Latn': 'Puro code aapo ane tunkma jaNavo ke tene kevi rite run karvo.'
  };

  /* Well-known programs and their standard features. */
  const KNOWN = [
    {
      id: 'SQL query', match: /\b(sql|mysql|postgres\w*|sqlite)\b[^.]*\bquer(y|ies)\b|\bquer(y|ies)\b[^.]*\b(sql|mysql|postgres\w*|sqlite)\b/, schema: true,
      items: {
        en: ['Use the table and column names given below.', 'Handle ties and missing (NULL) values sensibly.', 'Briefly explain how the query works.'],
        hi: ['नीचे दिए गए टेबल और कॉलम के नाम इस्तेमाल करें।', 'बराबर मान और खाली (NULL) मान सही तरीके से संभालें।', 'संक्षेप में बताएँ कि क्वेरी कैसे काम करती है।'],
        gu: ['નીચે આપેલાં ટેબલ અને કૉલમનાં નામ વાપરો.', 'સરખાં મૂલ્યો અને ખાલી (NULL) મૂલ્યો યોગ્ય રીતે સંભાળો.', 'ટૂંકમાં સમજાવો કે ક્વેરી કેવી રીતે કામ કરે છે.'],
        'hi-Latn': ['Neeche diye table aur column names use karo.', 'Ties aur NULL values ko sahi tarah handle karo.', 'Short mein samjhao ki query kaise kaam karti hai.'],
        'gu-Latn': ['Niche aapela table ane column names vapro.', 'Ties ane NULL values ne yogya rite handle karo.', 'Tunkma samjavo ke query kevi rite kaam kare chhe.']
      }
    },
    {
      id: 'calculator', match: /\b(calculator|कैलकुलेटर|કેલ્ક્યુલેટર)\b|कैलकुलेटर|કેલ્ક્યુલેટર/, app: true,
      items: {
        en: ['Support addition, subtraction, multiplication, and division.', 'Accept numerical input from the user.', 'Display the calculation result clearly.', 'Handle invalid inputs and division by zero.'],
        hi: ['जोड़, घटाव, गुणा और भाग की सुविधा हो।', 'उपयोगकर्ता से संख्याएँ इनपुट के रूप में ली जाएँ।', 'गणना का परिणाम साफ़ तरीके से दिखाया जाए।', 'गलत इनपुट और शून्य से भाग को सही तरीके से संभाला जाए।'],
        gu: ['સરવાળો, બાદબાકી, ગુણાકાર અને ભાગાકારની સુવિધા હોય.', 'વપરાશકર્તા પાસેથી સંખ્યાઓ ઇનપુટ તરીકે લેવાય.', 'ગણતરીનું પરિણામ સ્પષ્ટ રીતે બતાવાય.', 'ખોટા ઇનપુટ અને શૂન્ય વડે ભાગાકારને યોગ્ય રીતે સંભાળવામાં આવે.'],
        'hi-Latn': ['Addition, subtraction, multiplication aur division support ho.', 'User se numbers input ke roop mein lo.', 'Calculation ka result clearly dikhao.', 'Invalid input aur zero se division ko handle karo.'],
        'gu-Latn': ['Addition, subtraction, multiplication ane division support thay.', 'User pase thi numbers input tarike lo.', 'Calculation nu result spasht rite batavo.', 'Invalid input ane zero thi division ne handle karo.']
      }
    },
    {
      id: 'todo', match: /\b(to-?do|todo|task manager|task list)\b/, app: true,
      items: {
        en: ['Allow users to add, edit, and delete tasks.', 'Allow tasks to be marked as complete.', 'Display all tasks in a clear list.', 'Handle empty or invalid input.'],
        hi: ['उपयोगकर्ता टास्क जोड़, बदल और हटा सकें।', 'टास्क को पूरा होने पर मार्क किया जा सके।', 'सभी टास्क एक साफ़ सूची में दिखें।', 'खाली या गलत इनपुट को संभाला जाए।'],
        gu: ['વપરાશકર્તા ટાસ્ક ઉમેરી, બદલી અને કાઢી શકે.', 'ટાસ્ક પૂર્ણ થયાનું માર્ક કરી શકાય.', 'બધા ટાસ્ક સ્પષ્ટ યાદીમાં દેખાય.', 'ખાલી અથવા ખોટા ઇનપુટને સંભાળવામાં આવે.'],
        'hi-Latn': ['User tasks add, edit aur delete kar sake.', 'Tasks ko complete mark kiya ja sake.', 'Saare tasks ek clear list mein dikhen.', 'Empty ya invalid input ko handle karo.'],
        'gu-Latn': ['User tasks add, edit ane delete kari shake.', 'Tasks ne complete mark kari shakay.', 'Badha tasks ek clear list ma dekhay.', 'Empty athva invalid input ne handle karo.']
      }
    },
    {
      id: 'login', match: /\b(login|log-in|sign[- ]?in|signup|sign[- ]?up|registration) (page|form|screen|system)\b/,
      items: {
        en: ['Include fields for username or email and password.', 'Validate the input and show clear error messages.', 'Never store or display passwords in plain text.', 'Handle failed login attempts safely.']
      }
    },
    {
      id: 'website', match: /\b(website|web ?site|web page|webpage|landing page|portfolio|homepage)\b/,
      items: {
        en: ['Include these pages or sections: [list the pages or sections you need].', 'Use a responsive layout that works on mobile and desktop.', 'Keep the design clean, consistent, and easy to navigate.']
      },
      noErrors: true, coversRequirements: true
    },
    {
      id: 'guessing', match: /\bguess(ing)? (the )?number|number guessing\b/,
      items: {
        en: ['Generate a random number within a set range.', 'Let the player enter guesses and say whether each guess is too high or too low.', 'Count the attempts and show the total at the end.', 'Handle invalid input.']
      }
    },
    {
      id: 'tictactoe', match: /\btic[- ]?tac[- ]?toe\b/,
      items: {
        en: ['Display the 3×3 board after every move.', 'Let two players take turns.', 'Detect a win or a draw and announce the result.', 'Reject invalid or already-taken moves.']
      }
    },
    {
      id: 'quiz', match: /\bquiz\b/, app: true,
      items: {
        en: ['Show one question at a time with answer options.', 'Check each answer and keep track of the score.', 'Show the final score at the end.', 'Handle invalid input.']
      }
    },
    {
      id: 'timer', match: /\b(stopwatch|countdown timer|timer)\b/, app: true,
      items: {
        en: ['Provide start, stop, and reset controls.', 'Display the elapsed time clearly.', 'Keep the time accurate.']
      }
    },
    {
      id: 'password', match: /\bpassword generator\b/,
      items: {
        en: ['Let the user choose the password length.', 'Include uppercase and lowercase letters, numbers, and symbols.', 'Use a secure random generator.', 'Display the generated password clearly.']
      }
    },
    {
      id: 'converter', match: /\b(unit|temperature|length|weight) converter\b/, app: true,
      items: {
        en: ['Support conversion in both directions.', 'Accept numerical input from the user.', 'Display the converted value clearly.', 'Handle invalid input.']
      }
    }
  ];

  const FUNCTION = /\b(function|method|script|algorithm|query|regex|class)\b/;
  const FUNCTION_ITEMS = {
    en: ['Handle edge cases such as empty or invalid input.', 'Include a few example calls with the expected output.', 'Add brief comments to explain the logic.']
  };
  const SCRIPT_ITEMS = {
    en: ['Handle edge cases and invalid input safely.', 'Explain briefly how to run it.', 'Add brief comments to explain the logic.']
  };

  const APP_NOUN = /\b((?:a|an|the|simple|basic)\s+(?:simple\s+|basic\s+)?)(calculator|to-?do list|quiz|stopwatch|timer|unit converter|temperature converter)\b(?!\s+(?:app|application|program|tool|script|website|web|page|game|function|class|in|for))/i;

  function known(s) {
    for (let i = 0; i < KNOWN.length; i++) if (s.test(KNOWN[i].match)) return KNOWN[i];
    return null;
  }

  function expand(s) {
    const kb = known(s);
    const covers = ['CODE-REQUIREMENTS', 'U-TOO-SHORT'];
    const notes = [];
    let headline = s.headline;

    if (s.en && !s.keepHeadline) {
      if (kb && kb.app && APP_NOUN.test(headline)) headline = headline.replace(APP_NOUN, '$1$2 application');
      if (s.fired('CODE-LANGUAGE')) {
        headline = K.appendPhrase(headline, ' using ' + s.ph('progLang'), s.lang);
        covers.push('CODE-LANGUAGE');
        notes.push('Asked for the programming language instead of choosing one.');
      }
    }

    const kbItems = kb ? s.tr(kb.items) : null;
    const isFunction = s.test(FUNCTION) && /\b(to|that|which|for)\s+\S+/.test(s.instructionPrepared);
    let items;
    if (kbItems) {
      items = kbItems.slice();
      // The pages are already listed ("with these sections: home, about"): do not ask for them again.
      if (kb.id === 'website' && /\b(?:pages?|sections?)\b[^.]*:\s*[^\s\[]/i.test(s.instruction)) items.shift();
      if (kb.coversRequirements) covers.push('CODE-REQUIREMENTS');
    } else if (isFunction && s.tr(FUNCTION_ITEMS)) {
      items = s.tr(s.test(/\bscript\b/) ? SCRIPT_ITEMS : FUNCTION_ITEMS).slice();
    } else {
      items = [];
      if (s.fired('CODE-REQUIREMENTS') && !isFunction) items.push(s.tr(FEATURES));
      items.push(s.tr(ERRORS));
    }
    items.push(s.tr(CLEAN));
    notes.unshift(kbItems ? 'Added the standard requirements for a ' + kb.id + ' program.' : 'Added general coding requirements without inventing features.');

    return {
      headline: headline,
      label: 'requirements',
      items: items,
      closing: (kb && kb.schema) || (!kbItems && isFunction) || s.has('hasOutputFormat') ? null : s.tr(DELIVER),
      blocks: kb && kb.schema ? [s.material('schema', 'schema')] : s.attachment ? [s.material('code', 'code')] : [],
      covers: kb && kb.schema ? covers.concat(['DATA-DATASET', 'U-DANGLING-REFERENCE']) : covers,
      notes: notes
    };
  }

  return { id: 'coding', label: 'Coding and programming', categories: ['coding'], expand: expand };
});
