/*
 * Content writing (articles, essays, posts, speeches, letters, descriptions)
 * and editing tasks (proofread, rewrite, shorten). The structure added
 * depends on the kind of text. A missing topic or source text becomes a
 * placeholder; audience and length are left to the writer unless given.
 */
PromptCraft.define('improve.strategy.writing', function (require) {
  'use strict';
  const K = require('improveKit');

  const KINDS = [
    { id: 'essay', match: /\bessays?\b|निबंध|નિબંધ|\bnibandh/, adjective: 'well-structured',
      items: { en: ['An introduction with a clear thesis statement.', 'Body paragraphs, each focused on one main point with supporting evidence or examples.', 'Smooth transitions between paragraphs.', 'A conclusion that restates the thesis and sums up the main points.'],
        hi: ['स्पष्ट मुख्य विचार के साथ भूमिका।', 'मुख्य भाग के अनुच्छेद, हर एक में एक मुख्य बिंदु और उसके उदाहरण।', 'अनुच्छेदों के बीच सहज जुड़ाव।', 'निष्कर्ष, जिसमें मुख्य बातों का सार हो।'],
        gu: ['સ્પષ્ટ મુખ્ય વિચાર સાથે પ્રસ્તાવના.', 'મુખ્ય ભાગના ફકરા, દરેકમાં એક મુખ્ય મુદ્દો અને તેનાં ઉદાહરણો.', 'ફકરાઓ વચ્ચે સહજ જોડાણ.', 'ઉપસંહાર, જેમાં મુખ્ય વાતોનો સાર હોય.'],
        'hi-Latn': ['Clear main idea ke saath introduction.', 'Body paragraphs, har ek mein ek main point aur uske examples.', 'Paragraphs ke beech smooth flow.', 'Conclusion jisme main points ka saar ho.'],
        'gu-Latn': ['Spasht main idea sathe introduction.', 'Body paragraphs, darek ma ek main point ane tena examples.', 'Paragraphs vachche smooth flow.', 'Conclusion jema main points no saar hoy.'] },
      closing: { en: 'Use a formal, clear tone.', hi: 'औपचारिक और स्पष्ट भाषा का उपयोग करें।', gu: 'ઔપચારિક અને સ્પષ્ટ ભાષા વાપરો.', 'hi-Latn': 'Formal aur clear tone use karo.', 'gu-Latn': 'Formal ane clear tone vapro.' } },
    { id: 'post', match: /\b(social media|instagram|linkedin|facebook|twitter|tweet|x) (post|caption|update)s?\b|\bcaptions?\b|\btweets?\b/,
      items: { en: ['Open with a strong hook.', 'Keep it short and easy to read.', 'End with a line that invites readers to respond.', 'Add a few relevant hashtags.'] },
      closing: { en: 'Use a friendly, engaging tone.' } },
    { id: 'article', match: /\b(article|articles|blog|blog post|blogpost|newsletter)\b|लेख|બ્લોગ|લેખ|\blekh\b/, adjective: 'well-structured',
      items: { en: ['An engaging introduction that presents the topic.', 'The main points, each explained clearly with examples.', 'Clear headings for each section.', 'A short conclusion that sums up the key ideas.'],
        hi: ['विषय का परिचय देने वाली रोचक शुरुआत।', 'मुख्य बिंदु, हर एक उदाहरण के साथ साफ़ समझाया गया।', 'हर हिस्से के लिए साफ़ शीर्षक।', 'मुख्य बातों का सार देने वाला छोटा निष्कर्ष।'],
        gu: ['વિષયનો પરિચય આપતી રસપ્રદ શરૂઆત.', 'મુખ્ય મુદ્દા, દરેક ઉદાહરણ સાથે સ્પષ્ટ સમજાવેલા.', 'દરેક ભાગ માટે સ્પષ્ટ શીર્ષક.', 'મુખ્ય વાતોનો સાર આપતો ટૂંકો નિષ્કર્ષ.'],
        'hi-Latn': ['Topic ka introduction dene wali interesting shuruaat.', 'Main points, har ek example ke saath clearly samjhaya gaya.', 'Har section ke liye clear headings.', 'Key ideas ka saar dene wala short conclusion.'],
        'gu-Latn': ['Topic no parichay aapti interesting sharuaat.', 'Main points, darek example sathe spasht samjavela.', 'Dar section mate clear headings.', 'Key ideas no saar aapto tunko conclusion.'] },
      closing: { en: 'Use a clear and engaging tone, and keep the language easy to read.', hi: 'स्पष्ट और रोचक भाषा का उपयोग करें, जो पढ़ने में आसान हो।', gu: 'સ્પષ્ટ અને રસપ્રદ ભાષા વાપરો, જે વાંચવામાં સરળ હોય.', 'hi-Latn': 'Clear aur engaging tone use karo, language padhne mein aasaan ho.', 'gu-Latn': 'Clear ane engaging tone vapro, bhasha vanchva ma saral hoy.' } },
    { id: 'speech', match: /\b(speech|talk|toast|address)\b|भाषण|ભાષણ|\bbhashan/,
      items: { en: ['A strong opening that grabs attention.', 'Two or three key messages, each with an example or short story.', 'A memorable closing.'] },
      closing: { en: 'Use a natural, spoken style that is easy to follow.' } },
    { id: 'cover letter', match: /\bcover letters?\b/, topic: ' for [job title and company]',
      items: { en: ['An opening that names the position you are applying for.', 'Your most relevant skills and experience.', 'Why you are interested in the role and the company.', 'A confident closing that asks for an interview.'] },
      closing: { en: 'Use a professional tone and keep it to one page.' } },
    { id: 'letter', match: /\b(letter|application)\b|पत्र|પત્ર|\bpatra\b/,
      items: { en: ['State the purpose clearly in the opening lines.', 'Give the relevant details.', 'End with a clear request or next step and a polite closing.'],
        hi: ['शुरुआती पंक्तियों में उद्देश्य साफ़ बताएँ।', 'ज़रूरी विवरण दें।', 'स्पष्ट अनुरोध और विनम्र समापन के साथ खत्म करें।'],
        gu: ['શરૂઆતની લીટીઓમાં હેતુ સ્પષ્ટ જણાવો.', 'જરૂરી વિગતો આપો.', 'સ્પષ્ટ વિનંતી અને નમ્ર સમાપન સાથે પૂરો કરો.'],
        'hi-Latn': ['Shuru ki lines mein purpose clearly batao.', 'Zaroori details do.', 'Clear request aur polite closing ke saath khatam karo.'],
        'gu-Latn': ['Sharuaat ni lines ma hetu spasht jaNavo.', 'Jaruri details aapo.', 'Clear request ane polite closing sathe puru karo.'] },
      closing: { en: 'Use a polite and appropriate tone.', hi: 'विनम्र और उचित भाषा का उपयोग करें।', gu: 'નમ્ર અને યોગ્ય ભાષા વાપરો.', 'hi-Latn': 'Polite aur appropriate tone use karo.', 'gu-Latn': 'Polite ane appropriate tone vapro.' } },
    { id: 'description', match: /\bproduct descriptions?\b|\bdescriptions? (for|of) (my|our|a|an|the)\b/,
      items: { en: ['Highlight the key features.', 'Explain the main benefits for the customer.', 'End with a short call to action.'] },
      closing: { en: 'Keep it concise and persuasive.' } },
    { id: 'paragraph', match: /\bparagraphs?\b|अनुच्छेद|ફકરો|\bparagraph\b/,
      items: { en: ['Start with a clear topic sentence.', 'Support it with relevant details or examples.', 'End with a concluding sentence.'] } }
  ];

  const GENERIC = {
    items: { en: ['A clear beginning, middle, and end.', 'Relevant details and examples.'],
      hi: ['साफ़ शुरुआत, मध्य भाग और अंत।', 'ज़रूरी विवरण और उदाहरण।'],
      gu: ['સ્પષ્ટ શરૂઆત, મધ્ય ભાગ અને અંત.', 'જરૂરી વિગતો અને ઉદાહરણો.'],
      'hi-Latn': ['Clear shuruaat, beech ka hissa aur ant.', 'Zaroori details aur examples.'],
      'gu-Latn': ['Spasht sharuaat, vachche no bhaag ane ant.', 'Jaruri details ane examples.'] },
    closing: { en: 'Use clear, natural language.', hi: 'स्पष्ट और स्वाभाविक भाषा का उपयोग करें।', gu: 'સ્પષ્ટ અને સ્વાભાવિક ભાષા વાપરો.', 'hi-Latn': 'Clear aur natural language use karo.', 'gu-Latn': 'Clear ane natural bhasha vapro.' }
  };

  const EDITS = [
    { id: 'shorten', match: /\b(shorten|shorter|condense|trim|cut down)\b|छोटा कर|ટૂંકું કર/,
      items: { en: ['Keep all the key points.', 'Remove repetition and unnecessary words.', 'Keep the original meaning and tone.'],
        hi: ['सभी मुख्य बिंदु बनाए रखें।', 'दोहराव और गैरज़रूरी शब्द हटाएँ।', 'मूल अर्थ और लहजा बनाए रखें।'],
        gu: ['બધા મુખ્ય મુદ્દા જાળવી રાખો.', 'પુનરાવર્તન અને બિનજરૂરી શબ્દો દૂર કરો.', 'મૂળ અર્થ અને લહેકો જાળવી રાખો.'],
        'hi-Latn': ['Saare key points rakho.', 'Repetition aur faltu words hatao.', 'Original meaning aur tone same rakho.'],
        'gu-Latn': ['Badha key points rakho.', 'Repetition ane bin-jaruri shabdo kadho.', 'Original meaning ane tone same rakho.'] } },
    { id: 'rewrite', match: /\b(rewrite|rephrase|paraphrase|reword)\b/,
      items: { en: ['Use different wording and sentence structure.', 'Keep the original meaning.', 'Keep it natural and easy to read.'],
        hi: ['अलग शब्दों और वाक्य-रचना का उपयोग करें।', 'मूल अर्थ बनाए रखें।', 'भाषा स्वाभाविक और पढ़ने में आसान रखें।'],
        gu: ['અલગ શબ્દો અને વાક્યરચના વાપરો.', 'મૂળ અર્થ જાળવી રાખો.', 'ભાષા સ્વાભાવિક અને વાંચવામાં સરળ રાખો.'],
        'hi-Latn': ['Alag words aur sentence structure use karo.', 'Original meaning same rakho.', 'Natural aur padhne mein aasaan rakho.'],
        'gu-Latn': ['Alag shabdo ane sentence structure vapro.', 'Original meaning same rakho.', 'Natural ane vanchva ma saral rakho.'] } },
    { id: 'proofread', match: /\b(proofread|edit|correct|polish|improve|fix the grammar|grammar|check)\b|सुधार|સુધાર|\bsudhar/,
      items: { en: ['Correct grammar, spelling, and punctuation.', 'Improve clarity and flow where needed.', 'Keep the original meaning and tone.'],
        hi: ['व्याकरण, वर्तनी और विराम-चिह्न ठीक करें।', 'जहाँ ज़रूरी हो, स्पष्टता और प्रवाह सुधारें।', 'मूल अर्थ और लहजा बनाए रखें।'],
        gu: ['વ્યાકરણ, જોડણી અને વિરામચિહ્નો સુધારો.', 'જરૂર હોય ત્યાં સ્પષ્ટતા અને પ્રવાહ સુધારો.', 'મૂળ અર્થ અને લહેકો જાળવી રાખો.'],
        'hi-Latn': ['Grammar, spelling aur punctuation theek karo.', 'Jahan zaroori ho, clarity aur flow improve karo.', 'Original meaning aur tone same rakho.'],
        'gu-Latn': ['Grammar, spelling ane punctuation sudharo.', 'Jaruri hoy tya clarity ane flow sudharo.', 'Original meaning ane tone same rakho.'] } }
  ];

  const EDIT_NOUN = /\b(this|that|my|the|these|those)\s+((?:\w+\s+)?(?:paragraph|text|essay|article|sentence|sentences|email|letter|post|content|story|resume|cv|bio|draft|report|message|caption))\b/i;

  function pick(list, s) {
    for (let i = 0; i < list.length; i++) if (s.test(list[i].match)) return list[i];
    return null;
  }

  /* "Shorten this text" is editing the user's text, whatever category it was detected as. */
  const EDIT_START = /^(?:please\s+)?(?:can you\s+)?(shorten|rewrite|rephrase|paraphrase|proofread|reword|condense|polish)\b/;
  function claim(s) {
    const c = s.category.primary;
    return c !== 'coding' && c !== 'translation' && c !== 'writing' && /^(?:please\s+)?(?:can you\s+)?(shorten|rewrite|rephrase|paraphrase|proofread|reword|condense|polish)\b/.test(s.instructionPrepared);
  }

  function expand(s) {
    // An editing task works on text the user supplies (pasted, or still missing).
    const editKind = pick(EDITS, s);
    let edit = null;
    if (s.fired('WRITE-SOURCE-TEXT') || s.fired('SUM-SOURCE') || s.fired('U-DANGLING-REFERENCE')) edit = editKind || (s.fired('WRITE-SOURCE-TEXT') ? EDITS[2] : null);
    else if (claim(s)) edit = editKind;
    else if (s.attachment && editKind) edit = editKind;
    let headline = s.headline;
    const covers = ['WRITE-TOPIC', 'WRITE-SOURCE-TEXT', 'WRITE-TONE', 'U-TOO-SHORT', 'U-DANGLING-REFERENCE', 'SUM-SOURCE', 'SUM-LENGTH'];
    const notes = [];

    if (edit) {
      if (s.en && !s.keepHeadline) headline = headline.replace(EDIT_NOUN, 'the following $2');
      return {
        headline: headline, label: 'requirements', items: s.tr(edit.items),
        blocks: [s.material('text', 'text')], covers: covers,
        notes: ['Listed the editing goals and kept the meaning of your text as a requirement.']
      };
    }

    const kind = pick(KINDS, s);
    let items = kind ? s.tr(kind.items) : null;
    let closing = kind ? s.tr(kind.closing || {}) : null;
    if (!items) { items = s.tr(GENERIC.items); closing = closing || s.tr(GENERIC.closing); }
    if (s.has('hasTone') && closing && /tone/i.test(closing)) closing = null;

    if (s.en && !s.keepHeadline) {
      if (kind && kind.adjective) {
        headline = headline.replace(new RegExp('\\b(a|an)\\s+(' + (kind.id === 'essay' ? 'essays?' : 'article|blog post|blog') + ')\\b', 'i'), 'a ' + kind.adjective + ' $2');
      }
      if (s.fired('WRITE-TOPIC')) headline = K.appendPhrase(headline, kind && kind.topic ? kind.topic : ' on ' + s.ph('topic'), 'en');
    }
    const preface = [];
    if (!s.en && s.fired('WRITE-TOPIC')) preface.push(s.field('topic', 'topic'));
    notes.push('Added a structure suited to this kind of text.');
    return { headline: headline, preface: preface, label: 'include', items: items, closing: closing, covers: covers, notes: notes };
  }

  return { id: 'writing', label: 'Content writing', categories: ['writing'], claim: claim, expand: expand,
    // a summary length does not apply to editing the user's own text
    ignores: ['SUM-LENGTH'] };
});
