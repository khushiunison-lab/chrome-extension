/*
 * Image generation. The subject is essential and the style strongly
 * recommended; both are the user's choice and become placeholders when
 * missing. Composition, lighting and quality guidance follow the scene.
 */
PromptCraft.define('improve.strategy.image_generation', function (require) {
  'use strict';
  const K = require('improveKit');

  const ITEMS = {
    en: ['A clear focus on the main subject.', 'Lighting and colors that match the mood of the scene.', 'High detail and sharp quality.'],
    hi: ['मुख्य विषय पर साफ़ फोकस।', 'दृश्य के मूड से मेल खाती रोशनी और रंग।', 'बारीक विवरण और साफ़ गुणवत्ता।'],
    gu: ['મુખ્ય વિષય પર સ્પષ્ટ ફોકસ.', 'દૃશ્યના મૂડ સાથે મેળ ખાતો પ્રકાશ અને રંગો.', 'ઝીણી વિગતો અને સ્પષ્ટ ગુણવત્તા.'],
    'hi-Latn': ['Main subject par clear focus.', 'Scene ke mood se match karti lighting aur colors.', 'High detail aur sharp quality.'],
    'gu-Latn': ['Main subject par clear focus.', 'Scene na mood sathe match thati lighting ane colors.', 'High detail ane sharp quality.']
  };

  const LOGO = /\b(logo|logos|icon|emblem)\b|लोगो|લોગો/;
  const LOGO_ITEMS = {
    en: ['A simple, memorable design that still works at small sizes.', 'Simple, clean shapes and readable text, if text is used.', 'Colors that suit the brand.'],
    hi: ['सरल और यादगार डिज़ाइन, जो छोटे आकार में भी साफ़ दिखे।', 'साफ़ आकृतियाँ और पढ़ने योग्य टेक्स्ट, अगर टेक्स्ट हो।', 'ब्रांड के अनुरूप रंग।'],
    gu: ['સરળ અને યાદગાર ડિઝાઇન, જે નાના કદમાં પણ સ્પષ્ટ દેખાય.', 'સ્વચ્છ આકારો અને વાંચી શકાય તેવું લખાણ, જો લખાણ હોય તો.', 'બ્રાન્ડને અનુરૂપ રંગો.'],
    'hi-Latn': ['Simple aur yaad rehne wala design, jo chhote size mein bhi clear dikhe.', 'Clean shapes aur readable text, agar text ho.', 'Brand ke hisaab se colors.'],
    'gu-Latn': ['Simple ane yaad rahe tevi design, je nana size ma pan clear dekhay.', 'Clean shapes ane readable text, jo text hoy to.', 'Brand ne anurup colors.']
  };

  function expand(s) {
    let headline = s.headline;
    const preface = [];
    if (s.test(LOGO)) {
      if (s.fired('IMG-SUBJECT') || !/\b(for|of)\s+\S+/.test(s.instructionPrepared)) {
        if (s.en && !s.keepHeadline) headline = K.appendPhrase(headline, ' for ' + s.ph('business'), 'en');
        else preface.push(s.field('context', 'business'));
      }
      if (s.fired('IMG-STYLE')) preface.push(s.field('style', 'imageStyle'));
      return {
        headline: headline, preface: preface, label: 'details', items: s.tr(LOGO_ITEMS),
        covers: ['IMG-SUBJECT', 'IMG-STYLE', 'IMG-DETAILS', 'U-TOO-SHORT'],
        notes: ['Added logo design guidance and asked what the logo is for.']
      };
    }
    if (s.fired('IMG-SUBJECT')) {
      if (s.en && !s.keepHeadline) headline = K.appendPhrase(headline, ' of ' + s.ph('imageSubject'), 'en');
      else preface.push(s.field('subject', 'imageSubject'));
    }
    if (s.fired('IMG-STYLE')) preface.push(s.field('style', 'imageStyle'));
    return {
      headline: headline, preface: preface, label: 'details', items: s.tr(ITEMS),
      covers: ['IMG-SUBJECT', 'IMG-STYLE', 'IMG-DETAILS', 'U-TOO-SHORT'],
      notes: ['Added composition, lighting and quality guidance.']
    };
  }

  return { id: 'image_generation', label: 'Image generation', categories: ['image_generation'], expand: expand };
});
