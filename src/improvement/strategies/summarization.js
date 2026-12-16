/*
 * Summarization. The text to summarise is essential: a placeholder is added
 * when it is missing. A sensible default length is suggested only when the
 * prompt gives none.
 */
PromptCraft.define('improve.strategy.summarization', function (require) {
  'use strict';

  const ITEMS = {
    en: ['Cover the main points and key conclusions.', 'Keep the original meaning, without adding new information.'],
    hi: ['मुख्य बिंदु और प्रमुख निष्कर्ष शामिल करें।', 'मूल अर्थ बनाए रखें और कोई नई जानकारी न जोड़ें।'],
    gu: ['મુખ્ય મુદ્દા અને મહત્વના નિષ્કર્ષ આવરી લો.', 'મૂળ અર્થ જાળવો અને કોઈ નવી માહિતી ન ઉમેરો.'],
    'hi-Latn': ['Main points aur key conclusions cover karo.', 'Original meaning same rakho, koi nayi information mat jodo.'],
    'gu-Latn': ['Main points ane key conclusions cover karo.', 'Original meaning same rakho, koi navi mahiti na umero.']
  };
  const LENGTH = {
    en: 'Keep the summary to about one paragraph or 5 bullet points.',
    hi: 'सारांश छोटा रखें: लगभग एक पैराग्राफ या 5 बुलेट पॉइंट।',
    gu: 'સારાંશ ટૂંકો રાખો: લગભગ એક ફકરો અથવા 5 બુલેટ પોઇન્ટ.',
    'hi-Latn': 'Summary short rakho: lagbhag ek paragraph ya 5 bullet points.',
    'gu-Latn': 'Summary tunki rakho: lagbhag ek paragraph athva 5 bullet points.'
  };

  const NOUN = /\b(this|that|my|the|these|those)\s+((?:\w+\s+)?(?:article|text|paragraph|passage|chapter|document|report|essay|story|book|email|video|transcript|notes|content|meeting notes|pdf|page))\b/i;

  function expand(s) {
    let headline = s.headline;
    const needsText = s.fired('SUM-SOURCE') || s.fired('U-DANGLING-REFERENCE') || Boolean(s.attachment);
    if (s.en && !s.keepHeadline && needsText) {
      headline = NOUN.test(headline) ? headline.replace(NOUN, 'the following $2') : headline.replace(/^((?:please\s+)?summari[sz]e)\s+(this|that|it)\b/i, '$1 the following text');
    }
    const items = s.tr(ITEMS).slice();
    const notes = [];
    if (s.fired('SUM-LENGTH')) { items.push(s.tr(LENGTH)); notes.push('Suggested a short default length; change it if you need a different one.'); }
    return {
      headline: headline, label: 'requirements', items: items,
      blocks: needsText ? [s.material('text', 'text')] : [],
      covers: ['SUM-SOURCE', 'SUM-LENGTH', 'U-DANGLING-REFERENCE', 'U-TOO-SHORT'],
      notes: notes
    };
  }

  return { id: 'summarization', label: 'Summarization', categories: ['summarization'], expand: expand };
});
