/*
 * General questions. A plain factual question is left alone (the improver
 * keeps prompts that have no reported gaps). Recommendation questions
 * ("best laptop", "which phone should I buy") need the asker's own needs,
 * which only they can give, so a placeholder is added with a request to
 * compare the options.
 */
PromptCraft.define('improve.strategy.general_question', function (require) {
  'use strict';

  const COMPARE = {
    en: ['Compare the main options.', 'Explain the pros and cons of each.', 'Recommend the best choice for my needs and explain why.'],
    hi: ['मुख्य विकल्पों की तुलना करें।', 'हर विकल्प के फायदे और नुकसान बताएँ।', 'मेरी ज़रूरतों के हिसाब से सबसे अच्छा विकल्प सुझाएँ और कारण बताएँ।'],
    gu: ['મુખ્ય વિકલ્પોની તુલના કરો.', 'દરેક વિકલ્પના ફાયદા અને ગેરફાયદા જણાવો.', 'મારી જરૂરિયાત મુજબ શ્રેષ્ઠ વિકલ્પ સૂચવો અને કારણ જણાવો.'],
    'hi-Latn': ['Main options compare karo.', 'Har option ke pros aur cons batao.', 'Meri needs ke hisaab se best option suggest karo aur reason batao.'],
    'gu-Latn': ['Main options compare karo.', 'Dar option na pros ane cons jaNavo.', 'Mari needs pramane best option suggest karo ane karan jaNavo.']
  };

  /* "What is the best …", "Which … should I …": the answer depends on the asker's needs. */
  const RECOMMEND = /\b(best|top \d+|recommend\w*|worth (it|buying)|should i (buy|choose|learn|use|pick|get))\b|\bwhich\b.*\bshould\b|सबसे अच्छा|सबसे अच्छी|શ્રેષ્ઠ|સૌથી સારું|\bsabse (achha|accha|achhi)\b/;

  function claim(s) {
    const c = s.category.primary;
    return (c === 'general_question' || c === 'education') && s.has('isQuestion') && s.test(RECOMMEND);
  }

  function expand(s) {
    if (!s.fired('GEN-CRITERIA') && !claim(s)) return null;
    return {
      headline: s.headline,
      preface: [s.field('needs', 'criteria')],
      label: 'please',
      items: s.tr(COMPARE),
      covers: ['GEN-CRITERIA', 'U-TOO-SHORT', 'EDU-AUDIENCE', 'EDU-SCOPE'],
      notes: ['Asked for a comparison and a recommendation based on your needs.']
    };
  }

  return { id: 'general_question', label: 'General questions', categories: ['general_question'], claim: claim, expand: expand };
});
