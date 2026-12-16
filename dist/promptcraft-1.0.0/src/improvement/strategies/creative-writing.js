/*
 * Creative writing (poems, stories, songs, scripts, jokes). The theme is the
 * user's to choose: when missing it becomes a placeholder. The craft points
 * depend on the form.
 */
PromptCraft.define('improve.strategy.creative_writing', function (require) {
  'use strict';
  const K = require('improveKit');

  const KINDS = [
    { id: 'poem', match: /\b(poem|poems|poetry|haiku|sonnet|verse|limerick|shayari)\b|कविता|शायरी|કવિતા|\bkavita/,
      items: { en: ['A clear central theme or emotion.', 'Vivid imagery and sensory details.', 'A consistent rhythm and style.', 'A memorable final line.'],
        hi: ['एक स्पष्ट केंद्रीय भाव या विषय।', 'जीवंत चित्रण और भावनात्मक शब्द।', 'एक जैसी लय और शैली।', 'यादगार अंतिम पंक्ति।'],
        gu: ['એક સ્પષ્ટ કેન્દ્રીય ભાવ અથવા વિષય.', 'જીવંત ચિત્રણ અને ભાવનાત્મક શબ્દો.', 'એકસરખી લય અને શૈલી.', 'યાદગાર અંતિમ પંક્તિ.'],
        'hi-Latn': ['Ek clear central bhaav ya theme.', 'Vivid imagery aur feelings wale shabd.', 'Ek jaisi rhythm aur style.', 'Yaadgaar last line.'],
        'gu-Latn': ['Ek spasht central bhaav athva theme.', 'Vivid imagery ane bhaavnatmak shabdo.', 'Eksarkhi rhythm ane style.', 'Yaadgar chhelli line.'] } },
    { id: 'song', match: /\b(song|songs|lyrics|rap|jingle)\b|गाना|गीत|ગીત|\bgaana\b/,
      items: { en: ['Verses and a catchy chorus.', 'A consistent rhyme and rhythm.', 'A clear central emotion or message.'] } },
    { id: 'script', match: /\b(script|screenplay|dialogue|skit|play)\b/,
      items: { en: ['Clear scene descriptions.', 'Natural dialogue for each character.', 'A clear beginning, middle, and end.'] } },
    { id: 'joke', match: /\b(joke|jokes|pun|puns)\b/,
      items: { en: ['A clear setup and punchline.', 'Keep it short.'] } },
    { id: 'story', match: /\b(story|stories|tale|fable|fiction|narrative|plot)\b|कहानी|વાર્તા|\bkahani|\bvarta/,
      items: { en: ['A clear beginning, middle, and end.', 'Well-developed characters.', 'A central conflict and its resolution.', 'Vivid descriptions and natural dialogue.'],
        hi: ['साफ़ शुरुआत, मध्य और अंत।', 'अच्छी तरह गढ़े हुए पात्र।', 'एक मुख्य संघर्ष और उसका समाधान।', 'जीवंत वर्णन और स्वाभाविक संवाद।'],
        gu: ['સ્પષ્ટ શરૂઆત, મધ્ય અને અંત.', 'સારી રીતે ઘડાયેલાં પાત્રો.', 'એક મુખ્ય સંઘર્ષ અને તેનો ઉકેલ.', 'જીવંત વર્ણન અને સ્વાભાવિક સંવાદ.'],
        'hi-Latn': ['Clear shuruaat, beech ka hissa aur ant.', 'Achhe se bane characters.', 'Ek main conflict aur uska solution.', 'Vivid description aur natural dialogue.'],
        'gu-Latn': ['Spasht sharuaat, vachche no bhaag ane ant.', 'Saari rite banavela characters.', 'Ek main conflict ane teno ukel.', 'Vivid varnan ane natural dialogue.'] } }
  ];

  const GENERIC = {
    en: ['A clear central idea.', 'Vivid, original details.'],
    hi: ['एक स्पष्ट केंद्रीय विचार।', 'जीवंत और मौलिक विवरण।'],
    gu: ['એક સ્પષ્ટ કેન્દ્રીય વિચાર.', 'જીવંત અને મૌલિક વિગતો.'],
    'hi-Latn': ['Ek clear central idea.', 'Vivid aur original details.'],
    'gu-Latn': ['Ek spasht central idea.', 'Vivid ane original details.']
  };
  const CLOSING = {
    en: 'Make it original and memorable.',
    hi: 'इसे मौलिक और रोचक बनाएँ।',
    gu: 'તેને મૌલિક અને રસપ્રદ બનાવો.',
    'hi-Latn': 'Ise original aur interesting banao.',
    'gu-Latn': 'Tene original ane interesting banavo.'
  };

  function expand(s) {
    let kind = null;
    for (let i = 0; i < KINDS.length; i++) if (s.test(KINDS[i].match)) { kind = KINDS[i]; break; }
    const items = (kind && s.tr(kind.items)) || s.tr(GENERIC);
    let headline = s.headline;
    const preface = [];
    if (s.fired('CREATIVE-SUBJECT')) {
      if (s.en && !s.keepHeadline) headline = K.appendPhrase(headline, ' about ' + s.ph('theme'), 'en');
      else preface.push(s.field('topic', 'theme'));
    }
    return {
      headline: headline, preface: preface, label: 'include', items: items,
      closing: s.has('hasTone') ? null : s.tr(CLOSING),
      covers: ['CREATIVE-SUBJECT', 'CREATIVE-STYLE', 'U-TOO-SHORT'],
      notes: ['Added the main craft elements for this kind of creative writing.']
    };
  }

  return { id: 'creative_writing', label: 'Creative writing', categories: ['creative_writing'], expand: expand };
});
