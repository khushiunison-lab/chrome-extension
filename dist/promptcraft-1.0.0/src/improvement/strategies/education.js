/*
 * Education: explaining or teaching a topic. The points to cover depend on
 * the kind of topic (a technology, a natural process, a historical event, a
 * skill to learn, or a general concept). When the prompt names no audience or
 * level (in the prompt or the system prompt), a beginner-friendly default is
 * added and reported in the changes, so the user can change it.
 */
PromptCraft.define('improve.strategy.education', function (require) {
  'use strict';
  const K = require('improveKit');

  const KINDS = {
    technology: {
      en: function (T) { return ['A definition of ' + T + '.', 'How it works.', 'The main types of ' + T + '.', 'Real-life examples.', 'Its advantages and limitations.']; },
      hi: ['इसकी परिभाषा।', 'यह कैसे काम करता है।', 'इसके मुख्य प्रकार।', 'वास्तविक जीवन के उदाहरण।', 'इसके फायदे और सीमाएँ।'],
      gu: ['તેની વ્યાખ્યા.', 'તે કેવી રીતે કામ કરે છે.', 'તેના મુખ્ય પ્રકારો.', 'વાસ્તવિક જીવનનાં ઉદાહરણો.', 'તેના ફાયદા અને મર્યાદાઓ.'],
      'hi-Latn': ['Iski definition.', 'Ye kaise kaam karta hai.', 'Iske main types.', 'Real-life examples.', 'Iske fayde aur limitations.'],
      'gu-Latn': ['Teni definition.', 'Te kevi rite kaam kare chhe.', 'Tena main types.', 'Real-life examples.', 'Tena fayda ane limitations.']
    },
    process: {
      en: function (T) { return ['A definition of ' + T + '.', 'The main stages, explained step by step.', 'Why it is important.', 'Real-life examples.']; },
      hi: ['इसकी परिभाषा।', 'इसके मुख्य चरण, एक-एक करके।', 'यह क्यों महत्वपूर्ण है।', 'वास्तविक जीवन के उदाहरण।'],
      gu: ['તેની વ્યાખ્યા.', 'તેના મુખ્ય તબક્કા, એક પછી એક.', 'તે શા માટે મહત્વનું છે.', 'વાસ્તવિક જીવનનાં ઉદાહરણો.'],
      'hi-Latn': ['Iski definition.', 'Iske main steps, ek-ek karke.', 'Ye kyun important hai.', 'Real-life examples.'],
      'gu-Latn': ['Teni definition.', 'Tena main steps, ek pachhi ek.', 'Te shaa mate important chhe.', 'Real-life examples.']
    },
    event: {
      en: function () { return ['The background and main causes.', 'The key events in order.', 'The important people involved.', 'The consequences and long-term impact.']; },
      hi: ['पृष्ठभूमि और मुख्य कारण।', 'मुख्य घटनाएँ, क्रम से।', 'इससे जुड़े महत्वपूर्ण लोग।', 'इसके परिणाम और लंबे समय तक असर।'],
      gu: ['પૃષ્ઠભૂમિ અને મુખ્ય કારણો.', 'મુખ્ય ઘટનાઓ, ક્રમમાં.', 'તેની સાથે જોડાયેલા મહત્વના લોકો.', 'તેનાં પરિણામો અને લાંબા ગાળાની અસર.'],
      'hi-Latn': ['Background aur main causes.', 'Main events, order mein.', 'Isse jude important log.', 'Iske results aur long-term impact.'],
      'gu-Latn': ['Background ane main causes.', 'Main events, kram ma.', 'Tena sathe jodayela important loko.', 'Tena parinam ane long-term asar.']
    },
    skill: {
      en: function () { return ['The basic concepts, starting from the fundamentals.', 'Clear explanations with simple examples.', 'Short practice exercises.', 'Common mistakes to avoid.', 'What to learn next.']; },
      hi: ['बुनियादी बातें, शुरुआत से।', 'आसान उदाहरणों के साथ चरण-दर-चरण समझ।', 'छोटे अभ्यास प्रश्न।', 'आम गलतियाँ जिनसे बचना चाहिए।', 'आगे क्या सीखना चाहिए।'],
      gu: ['પાયાની બાબતો, શરૂઆતથી.', 'સરળ ઉદાહરણો સાથે પગલાવાર સમજ.', 'નાના અભ્યાસ પ્રશ્નો.', 'સામાન્ય ભૂલો જેનાથી બચવું જોઈએ.', 'આગળ શું શીખવું જોઈએ.'],
      'hi-Latn': ['Basic concepts, shuruaat se.', 'Simple examples ke saath step-by-step samjhao.', 'Chhote practice exercises.', 'Common mistakes jinse bachna chahiye.', 'Aage kya seekhna chahiye.'],
      'gu-Latn': ['Basic concepts, sharuaat thi.', 'Saral examples sathe step-by-step samjavo.', 'Nana practice exercises.', 'Common mistakes jenathi bachvu joie.', 'Aagal shu shikhvu joie.']
    },
    // "Why does ice float?": the question itself is the topic, so no "Definition of …" item.
    reason: {
      en: function () { return ['A short, direct answer.', 'The explanation, step by step.', 'Real-life examples.', 'Common misconceptions, if any.']; },
      hi: ['एक छोटा, सीधा उत्तर।', 'चरण-दर-चरण व्याख्या।', 'वास्तविक जीवन के उदाहरण।', 'आम गलतफहमियाँ, अगर कोई हों।'],
      gu: ['ટૂંકો, સીધો જવાબ.', 'પગલાવાર સમજૂતી.', 'વાસ્તવિક જીવનનાં ઉદાહરણો.', 'સામાન્ય ગેરસમજો, જો હોય તો.'],
      'hi-Latn': ['Ek chhota, seedha jawab.', 'Step-by-step explanation.', 'Real-life examples.', 'Common galatfahmiyan, agar koi hon.'],
      'gu-Latn': ['Ek tunko, sidho javab.', 'Step-by-step samjuti.', 'Real-life examples.', 'Common gerasamjo, jo hoy to.']
    },
    concept: {
      en: function (T) { return ['A definition of ' + T + '.', 'How it works.', 'Key ideas or components.', 'Real-life examples.', 'Why it is important.']; },
      hi: ['इसकी परिभाषा।', 'यह कैसे काम करता है।', 'मुख्य विचार या हिस्से।', 'वास्तविक जीवन के उदाहरण।', 'यह क्यों महत्वपूर्ण है।'],
      gu: ['તેની વ્યાખ્યા.', 'તે કેવી રીતે કામ કરે છે.', 'મુખ્ય વિચારો અથવા ભાગો.', 'વાસ્તવિક જીવનનાં ઉદાહરણો.', 'તે શા માટે મહત્વનું છે.'],
      'hi-Latn': ['Iski definition.', 'Ye kaise kaam karta hai.', 'Main ideas ya parts.', 'Real-life examples.', 'Ye kyun important hai.'],
      'gu-Latn': ['Teni definition.', 'Te kevi rite kaam kare chhe.', 'Main ideas athva parts.', 'Real-life examples.', 'Te shaa mate important chhe.']
    }
  };

  const CLOSING = {
    simple: {
      en: 'Use simple explanations and practical examples.',
      hi: 'सरल भाषा और व्यावहारिक उदाहरणों का उपयोग करें।',
      gu: 'સરળ ભાષા અને વ્યવહારુ ઉદાહરણોનો ઉપયોગ કરો.',
      'hi-Latn': 'Simple language aur practical examples use karo.',
      'gu-Latn': 'Saral bhasha ane practical examples vapro.'
    },
    clear: {
      en: 'Use clear explanations and relevant examples.',
      hi: 'स्पष्ट व्याख्या और उपयुक्त उदाहरणों का उपयोग करें।',
      gu: 'સ્પષ્ટ સમજૂતી અને યોગ્ય ઉદાહરણોનો ઉપયોગ કરો.',
      'hi-Latn': 'Clear explanation aur relevant examples use karo.',
      'gu-Latn': 'Clear samjuti ane relevant examples vapro.'
    }
  };

  /* Audience sentence for non-English prompts (their own sentence is kept as is). */
  const BEGINNER = {
    hi: 'यह व्याख्या एक शुरुआती व्यक्ति के लिए हो।',
    gu: 'સમજૂતી શરૂઆત કરનાર વ્યક્તિ માટે હોય.',
    'hi-Latn': 'Explanation ek beginner ke liye ho.',
    'gu-Latn': 'Samjuti ek beginner mate hoy.'
  };

  const TECH = /\b(machine learning|deep learning|artificial intelligence|ai|ml|data science|cloud computing|quantum computing|edge computing|blockchain|cryptocurrency|crypto|internet of things|iot|neural networks?|natural language processing|nlp|computer vision|cybersecurity|robotics|5g|virtual reality|augmented reality|large language models?|llms?|generative ai)\b|मशीन लर्निंग|आर्टिफिशियल इंटेलिजेंस|ब्लॉकचेन|મશીન લર્નિંગ|આર્ટિફિશિયલ ઇન્ટેલિજન્સ|બ્લોકચેન|\w+ (computing|technology|learning)\b/;
  const PROCESS = /\b(photosynthesis|respiration|digestion|evaporation|condensation|transpiration|osmosis|diffusion|mitosis|meiosis|fermentation|erosion|pollination|germination|circulation|metabolism|water cycle|carbon cycle|nitrogen cycle|rock cycle|life cycle|cycle|process)\b|प्रकाश संश्लेषण|पाचन|जल चक्र|પ્રકાશસંશ્લેષણ|પાચન|જળચક્ર/;
  const EVENT = /\b(war|revolution|movement|independence|empire|dynasty|crisis|depression|renaissance|reformation|partition|mutiny|rebellion|civilization|civilisation)\b|युद्ध|क्रांति|आंदोलन|સ્વતંત્રતા|યુદ્ધ|ક્રાંતિ|આંદોલન/;
  const TEACH = /^(?:please\s+)?(?:teach|learn|train|help me learn)\b|सिखा|सीख|શીખવ|શીખ|\bsikha|\bsikhao|\bshikhav/;

  const WHY = /^(?:please\s+)?(?:explain\s+)?why\b|क्यों|કેમ|શા માટે|\bkyu+n\b|\bkyon\b/;

  function kindOf(s) {
    if (s.test(EVENT)) return 'event';
    if (s.test(PROCESS)) return 'process';
    if (s.test(WHY)) return 'reason';
    const teaching = s.test(TEACH);
    if (teaching && s.has('hasProgrammingLanguage')) return 'skill';
    if (s.test(TECH)) return 'technology';
    if (teaching || s.has('hasProgrammingLanguage')) return 'skill';
    return 'concept';
  }

  /** "explain machine learning to me" → "machine learning". */
  function topicOf(task) {
    let r = /^(how|why|what|when|where)$/i.test(task.verb) ? task.verb + ' ' + task.rest : task.rest;
    r = r.replace(/^(?:me|us)\s+/i, '').replace(/^(?:about|on|regarding)\s+/i, '');
    // "how vaccines work" / "why the sky is blue" / "what photosynthesis is"
    r = r.replace(/^(?:how|why)\s+(?:does|do|did|can|could)?\s*(.+?)\s+(?:works?|happens?|functions?|forms?|grows?|spreads?|is made|are made)$/i, '$1')
      .replace(/^what\s+(?:is|are)\s+(?:a|an|the\s+)?/i, '').replace(/^what\s+(.+?)\s+(?:is|are|means?)$/i, '$1');
    r = r.split(/\s+(?:to|for|in|with|using|so that|because)\s+/i)[0];
    return r.replace(/[?.!,;:]+$/, '').trim();
  }

  const ADVANCED = ['advanced', 'expert', 'in-depth', 'in depth', 'detailed', 'technical', 'professional', 'phd', 'graduate'];

  function expand(s) {
    const kind = kindOf(s);
    const advanced = s.terms(ADVANCED);
    const needsAudience = !s.has('hasAudience') && !s.has('hasLevel');
    const simpleAlready = s.terms(['simple', 'simply', 'easy', 'easily', 'basic', 'basics', 'beginner', 'beginners']);
    const notes = [];
    let headline = s.headline;
    const preface = [];

    if (s.en) {
      const task = s.task;
      const T = K.display(topicOf(task) || 'the topic');
      if (!s.keepHeadline) {
        headline = K.displayIn(headline);
        if (task.question) {
          if (needsAudience && !advanced) preface.push('Give the explanation in simple English for a beginner.');
        } else {
          const teach = s.test(TEACH);
          let add = '';
          if (teach) {
            if (!s.terms(['step by step', 'step-by-step'])) add += ' step by step';
          } else {
            if (!simpleAlready && !advanced && !s.has('responseLanguageSpecified') && !s.has('hasLevel')) add += ' in simple English';
            if (needsAudience && !advanced) add += ' for a beginner';
          }
          if (add) headline = K.appendPhrase(headline, add, 'en');
        }
      }
      if (needsAudience && !advanced) notes.push('Assumed a beginner audience because none was given; change it if needed.');
      return {
        headline: headline,
        preface: preface,
        label: 'include',
        items: KINDS[kind].en(T),
        closing: s.tr(advanced ? CLOSING.clear : CLOSING.simple),
        covers: ['EDU-AUDIENCE', 'EDU-SCOPE', 'U-TOO-SHORT'],
        notes: notes
      };
    }

    if (needsAudience && !advanced) {
      preface.push(BEGINNER[s.lang]);
      notes.push('Assumed a beginner audience because none was given; change it if needed.');
    }
    return {
      headline: headline,
      preface: preface,
      label: 'include',
      items: s.tr(KINDS[kind]),
      closing: s.tr(advanced ? CLOSING.clear : CLOSING.simple),
      covers: ['EDU-AUDIENCE', 'EDU-SCOPE', 'U-TOO-SHORT', 'U-RESPONSE-LANGUAGE'],
      notes: notes
    };
  }

  return { id: 'education', label: 'Education', categories: ['education'], expand: expand, kindOf: kindOf, topicOf: topicOf, KINDS: KINDS };
});
