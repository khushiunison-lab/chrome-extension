/*
 * Research. Asks for a structured, sourced overview. The focus (aspect,
 * region, period) is the user's choice: it becomes a placeholder when the
 * topic is broad.
 */
PromptCraft.define('improve.strategy.research', function (require) {
  'use strict';
  const K = require('improveKit');
  const P = require('improveLanguage');

  const ITEMS = {
    en: ['The background and the current situation.', 'Key facts, trends, and recent developments.', 'The main challenges, debates, or open questions.', 'Different viewpoints, where relevant.', 'A short conclusion with the key takeaways.'],
    hi: ['पृष्ठभूमि और वर्तमान स्थिति।', 'मुख्य तथ्य, रुझान और हाल के बदलाव।', 'मुख्य चुनौतियाँ, बहस या अनसुलझे सवाल।', 'जहाँ ज़रूरी हो, अलग-अलग दृष्टिकोण।', 'मुख्य निष्कर्षों के साथ छोटा सार।'],
    gu: ['પૃષ્ઠભૂમિ અને હાલની સ્થિતિ.', 'મુખ્ય તથ્યો, વલણો અને તાજેતરના ફેરફારો.', 'મુખ્ય પડકારો, ચર્ચાઓ અથવા વણઉકેલ્યા પ્રશ્નો.', 'જરૂર હોય ત્યાં જુદા જુદા દૃષ્ટિકોણ.', 'મુખ્ય નિષ્કર્ષો સાથે ટૂંકો સાર.'],
    'hi-Latn': ['Background aur current situation.', 'Key facts, trends aur recent developments.', 'The main challenges, debates ya open questions.', 'Jahan zaroori ho, alag viewpoints.', 'Key takeaways ke saath short conclusion.'],
    'gu-Latn': ['Background ane current situation.', 'Key facts, trends ane recent developments.', 'The main challenges, debates athva open questions.', 'Jaruri hoy tya alag viewpoints.', 'Key takeaways sathe tunko conclusion.']
  };

  function expand(s) {
    let headline = s.headline;
    if (s.en && !s.keepHeadline && !s.has('hasOutputFormat')) {
      headline = K.appendPhrase(headline, ' and present the findings in a clear, well-organized report', 'en');
    }
    const preface = s.fired('RES-SCOPE') ? [s.field('focus', 'scope')] : [];
    const closing = s.terms(['source', 'sources', 'cite', 'citation', 'citations', 'references']) ? null : P.fillText('RES-SOURCES', s.lang);
    return {
      headline: headline, preface: preface, label: 'cover', items: s.tr(ITEMS), closing: closing,
      covers: ['RES-SCOPE', 'RES-SOURCES', 'U-OUTPUT-FORMAT', 'U-TOO-SHORT'],
      notes: ['Organised the research into background, findings, debates and conclusions.']
    };
  }

  return { id: 'research', label: 'Research', categories: ['research'], expand: expand };
});
