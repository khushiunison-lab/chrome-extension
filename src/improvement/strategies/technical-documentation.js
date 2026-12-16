/*
 * Technical documentation (README, API docs, user guides). What the project
 * is can only come from the user; the sections depend on the document type.
 */
PromptCraft.define('improve.strategy.technical_documentation', function (require) {
  'use strict';

  const KINDS = [
    { id: 'readme', match: /\breadme\b/,
      items: { en: ['A short description of what the project does.', 'The installation steps.', 'Usage instructions with examples.', 'Configuration options, if any.', 'How to contribute and the license.'],
        hi: ['प्रोजेक्ट क्या करता है, इसका छोटा विवरण।', 'इंस्टॉल करने के चरण।', 'उदाहरणों के साथ उपयोग के निर्देश।', 'कॉन्फ़िगरेशन विकल्प, अगर हों।', 'योगदान कैसे करें, और लाइसेंस।'],
        gu: ['પ્રોજેક્ટ શું કરે છે તેનું ટૂંકું વર્ણન.', 'ઇન્સ્ટોલ કરવાનાં પગલાં.', 'ઉદાહરણો સાથે ઉપયોગની સૂચનાઓ.', 'કૉન્ફિગરેશન વિકલ્પો, જો હોય તો.', 'યોગદાન કેવી રીતે આપવું, અને લાઇસન્સ.'],
        'hi-Latn': ['Project kya karta hai, iska short description.', 'Installation steps.', 'Examples ke saath usage instructions.', 'Configuration options, agar hon.', 'Contribute kaise karein, aur license.'],
        'gu-Latn': ['Project shu kare chhe tenu tunku description.', 'Installation steps.', 'Examples sathe usage instructions.', 'Configuration options, jo hoy to.', 'Contribute kevi rite karvu, ane license.'] },
      closing: { en: 'Use clear headings and Markdown formatting.', hi: 'साफ़ शीर्षक और Markdown फ़ॉर्मेटिंग का उपयोग करें।', gu: 'સ્પષ્ટ શીર્ષકો અને Markdown ફોર્મેટિંગ વાપરો.', 'hi-Latn': 'Clear headings aur Markdown formatting use karo.', 'gu-Latn': 'Clear headings ane Markdown formatting vapro.' } },
    { id: 'api', match: /\bapi\b|\bendpoints?\b/,
      items: { en: ['An overview of the API and how to authenticate.', 'Each endpoint with its method, parameters, and purpose.', 'Example requests and responses.', 'Error codes and what they mean.'] },
      closing: { en: 'Use clear headings and code examples.' } },
    { id: 'guide', match: /\b(user guide|user manual|manual|guide|tutorial|how-to)\b/,
      items: { en: ['A short overview of what it is for.', 'Step-by-step instructions for the main tasks.', 'Common problems and their solutions.'] },
      closing: { en: 'Use simple language, clear headings, and numbered steps.' } }
  ];
  const GENERIC = {
    items: { en: ['An overview of the purpose.', 'Setup or prerequisites.', 'Step-by-step usage with examples.', 'Common problems and their solutions.'],
      hi: ['उद्देश्य का संक्षिप्त परिचय।', 'सेटअप या ज़रूरी चीज़ें।', 'उदाहरणों के साथ चरण-दर-चरण उपयोग।', 'आम समस्याएँ और उनके समाधान।'],
      gu: ['હેતુનો ટૂંકો પરિચય.', 'સેટઅપ અથવા જરૂરી બાબતો.', 'ઉદાહરણો સાથે પગલાવાર ઉપયોગ.', 'સામાન્ય સમસ્યાઓ અને તેના ઉકેલ.'],
      'hi-Latn': ['Purpose ka short overview.', 'Setup ya prerequisites.', 'Examples ke saath step-by-step usage.', 'Common problems aur unke solutions.'],
      'gu-Latn': ['Hetu no tunko overview.', 'Setup athva prerequisites.', 'Examples sathe step-by-step usage.', 'Common problems ane tena solutions.'] },
    closing: { en: 'Use clear headings.', hi: 'साफ़ शीर्षकों का उपयोग करें।', gu: 'સ્પષ્ટ શીર્ષકો વાપરો.', 'hi-Latn': 'Clear headings use karo.', 'gu-Latn': 'Clear headings vapro.' }
  };

  function expand(s) {
    let kind = null;
    for (let i = 0; i < KINDS.length; i++) if (s.test(KINDS[i].match)) { kind = KINDS[i]; break; }
    const items = (kind && s.tr(kind.items)) || s.tr(GENERIC.items);
    const closing = s.has('hasOutputFormat') ? null : (kind && s.tr(kind.closing)) || s.tr(GENERIC.closing);
    const preface = s.fired('DOC-SUBJECT') ? [s.field('project', 'docSubject')] : [];
    return {
      headline: s.headline, preface: preface, label: 'include', items: items, closing: closing,
      covers: ['DOC-SUBJECT', 'DOC-AUDIENCE', 'U-OUTPUT-FORMAT', 'U-TOO-SHORT'],
      notes: ['Added the standard sections for this kind of document.']
    };
  }

  return { id: 'technical_documentation', label: 'Technical documentation', categories: ['technical_documentation'], expand: expand };
});
