/*
 * Business: plans, strategies, SWOT, pitches. Also claims marketing and
 * business plans that category detection files under planning. Details about
 * the business are the user's own: they become a placeholder.
 */
PromptCraft.define('improve.strategy.business', function (require) {
  'use strict';
  const K = require('improveKit');

  const KINDS = [
    { id: 'marketing plan', match: /\bmarketing (plan|strategy|campaign)\b/,
      items: { en: ['The target audience and their needs.', 'Clear marketing goals and how success will be measured.', 'The most suitable marketing channels and tactics.', 'A simple budget and timeline.', 'Key risks and how to handle them.'],
        hi: ['लक्षित ग्राहक और उनकी ज़रूरतें।', 'स्पष्ट मार्केटिंग लक्ष्य और सफलता मापने का तरीका।', 'सबसे उपयुक्त मार्केटिंग चैनल और तरीके।', 'सरल बजट और समय-सीमा।', 'मुख्य जोखिम और उनसे निपटने के तरीके।'],
        gu: ['લક્ષ્ય ગ્રાહકો અને તેમની જરૂરિયાતો.', 'સ્પષ્ટ માર્કેટિંગ લક્ષ્યો અને સફળતા માપવાની રીત.', 'સૌથી યોગ્ય માર્કેટિંગ ચેનલ અને રીતો.', 'સરળ બજેટ અને સમયમર્યાદા.', 'મુખ્ય જોખમો અને તેનો સામનો કરવાની રીતો.'],
        'hi-Latn': ['Target audience aur unki needs.', 'Clear marketing goals aur success measure karne ka tareeka.', 'Sabse suitable marketing channels aur tactics.', 'Simple budget aur timeline.', 'Main risks aur unse nipatne ke tareeke.'],
        'gu-Latn': ['Target audience ane temni needs.', 'Clear marketing goals ane success maapvani rit.', 'Sauthi suitable marketing channels ane tactics.', 'Simple budget ane timeline.', 'Main risks ane teno saamno karvani rit.'] } },
    { id: 'business plan', match: /\bbusiness plan\b/,
      items: { en: ['A short executive summary.', 'The problem, the solution, and the target market.', 'The competitors and what makes the business different.', 'The revenue model and estimated costs.', 'Key milestones for the first year.'] } },
    { id: 'swot', match: /\bswot\b/,
      items: { en: ['The strengths.', 'Weaknesses.', 'Opportunities.', 'Threats.'] },
      closing: { en: 'Present it as a table, with a short explanation for each point.' } },
    { id: 'pitch', match: /\b(pitch|pitch deck|elevator pitch)\b/,
      items: { en: ['The problem and why it matters.', 'The solution and how it works.', 'The target market and its size.', 'The business model.', 'A clear call to action.'] } }
  ];
  const GENERIC = {
    en: ['The current situation.', 'Clear goals.', 'Recommended actions, in order of priority.', 'Expected results and how to measure them.'],
    hi: ['वर्तमान स्थिति।', 'स्पष्ट लक्ष्य।', 'सुझाए गए कदम, प्राथमिकता के क्रम में।', 'अपेक्षित परिणाम और उन्हें मापने का तरीका।'],
    gu: ['હાલની સ્થિતિ.', 'સ્પષ્ટ લક્ષ્યો.', 'સૂચવેલાં પગલાં, પ્રાથમિકતાના ક્રમમાં.', 'અપેક્ષિત પરિણામો અને તેને માપવાની રીત.'],
    'hi-Latn': ['Current situation.', 'Clear goals.', 'Recommended actions, priority ke order mein.', 'Expected results aur unhe measure karne ka tareeka.'],
    'gu-Latn': ['Current situation.', 'Clear goals.', 'Recommended actions, priority na kram ma.', 'Expected results ane tene maapvani rit.']
  };
  const CLOSING = {
    en: 'Keep it practical and easy to act on.',
    hi: 'इसे व्यावहारिक और लागू करने में आसान रखें।',
    gu: 'તેને વ્યવહારુ અને અમલમાં મૂકવામાં સરળ રાખો.',
    'hi-Latn': 'Ise practical aur apply karne mein aasaan rakho.',
    'gu-Latn': 'Tene practical ane apply karva ma saral rakho.'
  };

  function kindOf(s) {
    for (let i = 0; i < KINDS.length; i++) if (s.test(KINDS[i].match)) return KINDS[i];
    return null;
  }

  function claim(s) {
    return s.category.primary === 'planning' && Boolean(kindOf(s));
  }

  function expand(s) {
    const kind = kindOf(s);
    const items = (kind && s.tr(kind.items)) || s.tr(GENERIC);
    const closing = (kind && kind.closing && s.tr(kind.closing)) || s.tr(CLOSING);
    let headline = s.headline;
    const preface = [];
    // "for my startup" names an owner but says nothing about the business.
    const OWNER = /\b(for|of|about)\s+(my|our)\s+(new\s+|small\s+)?(startup|business|company|shop|store|product|brand|app|restaurant|idea|venture|firm|agency|service)\b/;
    const unspecific = s.test(OWNER) && K.contentWords(s.instruction).length <= 3;
    const noContext = s.fired('BIZ-CONTEXT') || unspecific || !/\b(for|of|about)\s+\S+/.test(s.instructionPrepared);
    if (noContext) {
      if (s.en && !s.keepHeadline && !unspecific) headline = K.appendPhrase(headline, ' for ' + s.ph('business'), 'en');
      else preface.push(s.field('context', 'business'));
    }
    return {
      headline: headline, preface: preface, label: 'include', items: items, closing: closing,
      covers: ['BIZ-CONTEXT', 'BIZ-GOAL', 'PLAN-TIMEFRAME', 'PLAN-CONSTRAINTS', 'U-OUTPUT-FORMAT', 'U-TOO-SHORT'],
      notes: ['Added the sections a ' + (kind ? kind.id : 'business plan') + ' normally needs.']
    };
  }

  return { id: 'business', label: 'Business', categories: ['business'], claim: claim, expand: expand };
});
