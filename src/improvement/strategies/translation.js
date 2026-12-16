/*
 * Translation. The source text and the target language are essential and
 * can only come from the user. The improved prompt asks for a natural,
 * meaning-preserving translation and keeps any pasted text unchanged.
 */
PromptCraft.define('improve.strategy.translation', function (require) {
  'use strict';
  const K = require('improveKit');

  const ITEMS = {
    en: ['Keep the original meaning and tone.', 'Use natural, fluent wording rather than a word-for-word translation.', 'Keep names, numbers, and formatting unchanged.'],
    hi: ['मूल अर्थ और लहजा बनाए रखें।', 'शब्दशः अनुवाद के बजाय स्वाभाविक और सहज भाषा का उपयोग करें।', 'नाम, संख्याएँ और फ़ॉर्मेटिंग न बदलें।'],
    gu: ['મૂળ અર્થ અને લહેકો જાળવી રાખો.', 'શબ્દશઃ અનુવાદને બદલે સ્વાભાવિક અને સહજ ભાષા વાપરો.', 'નામ, સંખ્યાઓ અને ફોર્મેટિંગ ન બદલો.'],
    'hi-Latn': ['Original meaning aur tone same rakho.', 'Word-for-word ke bajaye natural aur fluent language use karo.', 'Names, numbers aur formatting mat badlo.'],
    'gu-Latn': ['Original meaning ane tone same rakho.', 'Word-for-word ne badle natural ane fluent bhasha vapro.', 'Names, numbers ane formatting na badlo.']
  };

  const NOUN = /\b(this|that|my|the|these|those)\s+((?:\w+\s+)?(?:paragraph|text|sentence|sentences|line|lines|passage|document|message|email|letter|article|word|words|phrase|story|poem|content))\b/i;

  function expand(s) {
    let headline = s.headline;
    const covers = ['TRANS-SOURCE-TEXT', 'TRANS-TARGET-LANGUAGE', 'U-DANGLING-REFERENCE', 'U-TOO-SHORT'];
    const blocks = [];
    const preface = [];
    const needsText = s.fired('TRANS-SOURCE-TEXT') || s.fired('U-DANGLING-REFERENCE') || Boolean(s.attachment);
    if (s.en && !s.keepHeadline) {
      if (needsText) headline = NOUN.test(headline) ? headline.replace(NOUN, 'the following $2') : headline.replace(/^((?:please\s+)?translate)\s+(this|that|it)\b/i, '$1 the following text');
      if (s.fired('TRANS-TARGET-LANGUAGE')) headline = K.appendPhrase(headline, ' into ' + s.ph('targetLanguage'), 'en');
    } else if (s.fired('TRANS-TARGET-LANGUAGE')) {
      preface.push(s.field('targetLanguage', 'targetLanguage'));
    }
    if (needsText) blocks.push(s.material('text', 'text'));
    return {
      headline: headline, preface: preface, label: 'requirements', items: s.tr(ITEMS), blocks: blocks, covers: covers,
      notes: ['Asked for a natural translation that keeps the meaning, names and formatting.']
    };
  }

  return { id: 'translation', label: 'Translation', categories: ['translation'], expand: expand };
});
