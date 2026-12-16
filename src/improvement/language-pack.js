/*
 * Wording used by the improvement engine, in every supported prompt language.
 * The improved prompt is always written in the prompt's own language: an
 * English-only phrase is never inserted into a Hindi or Gujarati prompt.
 *
 * Languages: en, hi (Devanagari Hindi), gu (Gujarati script),
 * hi-Latn (Hinglish / romanized Hindi), gu-Latn (romanized Gujarati).
 */
PromptCraft.define('improveLanguage', function (require) {
  'use strict';

  const LANGS = ['en', 'hi', 'gu', 'hi-Latn', 'gu-Latn'];

  const LABELS = {
    requirements: { en: 'Requirements:', hi: 'आवश्यकताएँ:', gu: 'જરૂરિયાતો:', 'hi-Latn': 'Requirements:', 'gu-Latn': 'Requirements:' },
    include: { en: 'Include:', hi: 'इसमें शामिल करें:', gu: 'આમાં સમાવેશ કરો:', 'hi-Latn': 'Isme shamil karo:', 'gu-Latn': 'Aama samavesh karo:' },
    cover: { en: 'Cover:', hi: 'इन बिंदुओं को शामिल करें:', gu: 'આ મુદ્દાઓ આવરી લો:', 'hi-Latn': 'In points ko cover karo:', 'gu-Latn': 'Aa mudda cover karo:' },
    please: { en: 'Please:', hi: 'कृपया:', gu: 'કૃપા કરીને:', 'hi-Latn': 'Please:', 'gu-Latn': 'Please:' },
    details: { en: 'Details:', hi: 'विवरण:', gu: 'વિગતો:', 'hi-Latn': 'Details:', 'gu-Latn': 'Details:' },
    code: { en: 'Code:', hi: 'कोड:', gu: 'કોડ:', 'hi-Latn': 'Code:', 'gu-Latn': 'Code:' },
    problem: { en: 'Problem:', hi: 'समस्या:', gu: 'સમસ્યા:', 'hi-Latn': 'Problem:', 'gu-Latn': 'Problem:' },
    text: { en: 'Text:', hi: 'टेक्स्ट:', gu: 'લખાણ:', 'hi-Latn': 'Text:', 'gu-Latn': 'Text:' },
    data: { en: 'Data:', hi: 'डेटा:', gu: 'ડેટા:', 'hi-Latn': 'Data:', 'gu-Latn': 'Data:' },
    goal: { en: 'Goal:', hi: 'लक्ष्य:', gu: 'લક્ષ્ય:', 'hi-Latn': 'Goal:', 'gu-Latn': 'Goal:' },
    focus: { en: 'Focus on:', hi: 'इस पर ध्यान दें:', gu: 'આના પર ધ્યાન આપો:', 'hi-Latn': 'Focus karo:', 'gu-Latn': 'Focus karo:' },
    email: { en: 'Email:', hi: 'ईमेल:', gu: 'ઈમેલ:', 'hi-Latn': 'Email:', 'gu-Latn': 'Email:' },
    topic: { en: 'Topic:', hi: 'विषय:', gu: 'વિષય:', 'hi-Latn': 'Topic:', 'gu-Latn': 'Topic:' },
    targetLanguage: { en: 'Target language:', hi: 'लक्षित भाषा:', gu: 'લક્ષ્ય ભાષા:', 'hi-Latn': 'Target language:', 'gu-Latn': 'Target language:' },
    purpose: { en: 'Purpose:', hi: 'उद्देश्य:', gu: 'હેતુ:', 'hi-Latn': 'Purpose:', 'gu-Latn': 'Hetu:' },
    recipient: { en: 'Recipient:', hi: 'प्राप्तकर्ता:', gu: 'પ્રાપ્તકર્તા:', 'hi-Latn': 'Recipient:', 'gu-Latn': 'Recipient:' },
    project: { en: 'Project:', hi: 'प्रोजेक्ट:', gu: 'પ્રોજેક્ટ:', 'hi-Latn': 'Project:', 'gu-Latn': 'Project:' },
    subject: { en: 'Subject:', hi: 'विषय:', gu: 'વિષય:', 'hi-Latn': 'Subject:', 'gu-Latn': 'Subject:' },
    audience: { en: 'Audience:', hi: 'पाठक/श्रोता:', gu: 'વાચક/શ્રોતા:', 'hi-Latn': 'Audience:', 'gu-Latn': 'Audience:' },
    length: { en: 'Length:', hi: 'लंबाई:', gu: 'લંબાઈ:', 'hi-Latn': 'Length:', 'gu-Latn': 'Length:' },
    progLang: { en: 'Programming language:', hi: 'प्रोग्रामिंग भाषा:', gu: 'પ્રોગ્રામિંગ ભાષા:', 'hi-Latn': 'Programming language:', 'gu-Latn': 'Programming language:' },
    features: { en: 'Features:', hi: 'फ़ीचर्स:', gu: 'ફીચર્સ:', 'hi-Latn': 'Features:', 'gu-Latn': 'Features:' },
    timeframe: { en: 'Time available:', hi: 'उपलब्ध समय:', gu: 'ઉપલબ્ધ સમય:', 'hi-Latn': 'Time available:', 'gu-Latn': 'Time available:' },
    style: { en: 'Style:', hi: 'स्टाइल:', gu: 'સ્ટાઇલ:', 'hi-Latn': 'Style:', 'gu-Latn': 'Style:' },
    needs: { en: 'My needs:', hi: 'मेरी ज़रूरतें:', gu: 'મારી જરૂરિયાતો:', 'hi-Latn': 'Meri needs:', 'gu-Latn': 'Mari needs:' },
    context: { en: 'Context:', hi: 'संदर्भ:', gu: 'સંદર્ભ:', 'hi-Latn': 'Context:', 'gu-Latn': 'Context:' },
    schema: { en: 'Tables:', hi: 'टेबल:', gu: 'ટેબલ:', 'hi-Latn': 'Tables:', 'gu-Latn': 'Tables:' },
    content: { en: 'Content:', hi: 'सामग्री:', gu: 'સામગ્રી:', 'hi-Latn': 'Content:', 'gu-Latn': 'Content:' }
  };

  /* Placeholders for information only the user can supply. */
  const PLACEHOLDERS = {
    code: { en: '[Paste your code here]', hi: '[अपना कोड यहाँ पेस्ट करें]', gu: '[તમારો કોડ અહીં પેસ્ટ કરો]', 'hi-Latn': '[Apna code yahan paste karo]', 'gu-Latn': '[Tamaro code ahiya paste karo]' },
    problem: {
      en: '[Describe the problem: the error message, or what you expected and what happened instead]',
      hi: '[समस्या बताएँ: एरर मैसेज, या आप क्या उम्मीद कर रहे थे और असल में क्या हुआ]',
      gu: '[સમસ્યા જણાવો: એરર મેસેજ, અથવા તમે શું અપેક્ષા રાખી હતી અને ખરેખર શું થયું]',
      'hi-Latn': '[Problem batao: error message, ya aapko kya expect tha aur kya hua]',
      'gu-Latn': '[Problem jaNavo: error message, athva tame shu expect karyu hatu ane shu thayu]'
    },
    progLang: { en: '[programming language]', hi: '[प्रोग्रामिंग भाषा]', gu: '[પ્રોગ્રામિંગ ભાષા]', 'hi-Latn': '[programming language]', 'gu-Latn': '[programming language]' },
    features: {
      en: '[list the main features you need]', hi: '[ज़रूरी मुख्य फ़ीचर्स की सूची]', gu: '[જરૂરી મુખ્ય ફીચર્સની યાદી]',
      'hi-Latn': '[zaroori main features ki list]', 'gu-Latn': '[jaruri main features ni list]'
    },
    text: { en: '[Paste the text here]', hi: '[यहाँ टेक्स्ट पेस्ट करें]', gu: '[અહીં લખાણ પેસ્ટ કરો]', 'hi-Latn': '[Text yahan paste karo]', 'gu-Latn': '[Lakhaan ahiya paste karo]' },
    targetLanguage: { en: '[target language]', hi: '[लक्षित भाषा]', gu: '[લક્ષ્ય ભાષા]', 'hi-Latn': '[target language]', 'gu-Latn': '[target language]' },
    emailPurpose: { en: '[purpose of the email]', hi: '[ईमेल का उद्देश्य]', gu: '[ઈમેલનો હેતુ]', 'hi-Latn': '[email ka purpose]', 'gu-Latn': '[email no hetu]' },
    recipient: { en: '[recipient]', hi: '[प्राप्तकर्ता]', gu: '[પ્રાપ્તકર્તા]', 'hi-Latn': '[recipient]', 'gu-Latn': '[recipient]' },
    receivedEmail: {
      en: '[Paste the email you received here]', hi: '[मिला हुआ ईमेल यहाँ पेस्ट करें]', gu: '[મળેલો ઈમેલ અહીં પેસ્ટ કરો]',
      'hi-Latn': '[Mila hua email yahan paste karo]', 'gu-Latn': '[Malelo email ahiya paste karo]'
    },
    topic: { en: '[topic]', hi: '[विषय]', gu: '[વિષય]', 'hi-Latn': '[topic]', 'gu-Latn': '[topic]' },
    theme: { en: '[topic or theme]', hi: '[विषय या थीम]', gu: '[વિષય અથવા થીમ]', 'hi-Latn': '[topic ya theme]', 'gu-Latn': '[topic athva theme]' },
    data: {
      en: '[Paste the data, or describe the dataset: its columns and a few sample rows]',
      hi: '[डेटा पेस्ट करें, या डेटासेट बताएँ: उसके कॉलम और कुछ नमूना पंक्तियाँ]',
      gu: '[ડેટા પેસ્ટ કરો, અથવા ડેટાસેટ જણાવો: તેના કૉલમ અને થોડી નમૂનાની હરોળ]',
      'hi-Latn': '[Data paste karo, ya dataset batao: columns aur kuch sample rows]',
      'gu-Latn': '[Data paste karo, athva dataset jaNavo: columns ane thodi sample rows]'
    },
    dataGoal: {
      en: '[what you want to find out, e.g. trends, top performers, or problem areas]',
      hi: '[आप क्या जानना चाहते हैं, जैसे ट्रेंड, सबसे अच्छा प्रदर्शन, या समस्या वाले हिस्से]',
      gu: '[તમે શું જાણવા માગો છો, જેમ કે ટ્રેન્ડ, શ્રેષ્ઠ પ્રદર્શન અથવા સમસ્યાવાળા ભાગ]',
      'hi-Latn': '[aap kya jaanna chahte ho, jaise trends, top performers ya problem areas]',
      'gu-Latn': '[tame shu jaNva mango chho, jem ke trends, top performers athva problem areas]'
    },
    scope: {
      en: '[the specific aspect, region, or time period to focus on]',
      hi: '[कौन-सा खास पहलू, क्षेत्र या समय-अवधि]',
      gu: '[કયું ખાસ પાસું, વિસ્તાર અથવા સમયગાળો]',
      'hi-Latn': '[kaunsa specific aspect, region ya time period]',
      'gu-Latn': '[kayu specific aspect, region athva time period]'
    },
    mathProblem: {
      en: '[Write the full problem or equation here]', hi: '[पूरा प्रश्न या समीकरण यहाँ लिखें]', gu: '[પૂરો પ્રશ્ન અથવા સમીકરણ અહીં લખો]',
      'hi-Latn': '[Poora sawal ya equation yahan likho]', 'gu-Latn': '[Puro prashna athva equation ahiya lakho]'
    },
    docSubject: {
      en: '[project name and what it does]', hi: '[प्रोजेक्ट का नाम और वह क्या करता है]', gu: '[પ્રોજેક્ટનું નામ અને તે શું કરે છે]',
      'hi-Latn': '[project ka naam aur wo kya karta hai]', 'gu-Latn': '[project nu naam ane te shu kare chhe]'
    },
    planGoal: { en: '[what you want to plan]', hi: '[आप किसकी योजना बनाना चाहते हैं]', gu: '[તમે શેનું આયોજન કરવા માગો છો]', 'hi-Latn': '[aap kis cheez ka plan chahte ho]', 'gu-Latn': '[tame shenu plan karva mango chho]' },
    timeframe: {
      en: '[time available, e.g. dates or number of days or weeks]', hi: '[उपलब्ध समय, जैसे तारीखें या दिनों/हफ़्तों की संख्या]',
      gu: '[ઉપલબ્ધ સમય, જેમ કે તારીખો અથવા દિવસો/અઠવાડિયાંની સંખ્યા]', 'hi-Latn': '[kitna time hai, jaise dates ya kitne din/hafte]',
      'gu-Latn': '[ketlo samay chhe, jem ke tarikh athva ketla divas/athvadiya]'
    },
    imageSubject: { en: '[main subject and scene]', hi: '[मुख्य विषय और दृश्य]', gu: '[મુખ્ય વિષય અને દૃશ્ય]', 'hi-Latn': '[main subject aur scene]', 'gu-Latn': '[main subject ane scene]' },
    imageStyle: {
      en: '[art style, e.g. photorealistic, watercolor, or digital art]', hi: '[आर्ट स्टाइल, जैसे फोटो-जैसा, वॉटरकलर या डिजिटल आर्ट]',
      gu: '[આર્ટ સ્ટાઇલ, જેમ કે ફોટો જેવું, વોટરકલર અથવા ડિજિટલ આર્ટ]', 'hi-Latn': '[art style, jaise photorealistic, watercolor ya digital art]',
      'gu-Latn': '[art style, jem ke photorealistic, watercolor athva digital art]'
    },
    criteria: {
      en: '[your needs, e.g. main use and budget]', hi: '[आपकी ज़रूरतें, जैसे मुख्य उपयोग और बजट]', gu: '[તમારી જરૂરિયાતો, જેમ કે મુખ્ય ઉપયોગ અને બજેટ]',
      'hi-Latn': '[aapki needs, jaise main use aur budget]', 'gu-Latn': '[tamari needs, jem ke main use ane budget]'
    },
    business: {
      en: '[your business or product and its target customers]', hi: '[आपका बिज़नेस या प्रोडक्ट और उसके लक्षित ग्राहक]',
      gu: '[તમારો બિઝનેસ અથવા પ્રોડક્ટ અને તેના લક્ષ્ય ગ્રાહકો]', 'hi-Latn': '[aapka business ya product aur uske target customers]',
      'gu-Latn': '[tamaro business athva product ane tena target customers]'
    },
    audience: {
      en: '[who it is for, e.g. a beginner or a class 8 student]', hi: '[यह किसके लिए है, जैसे शुरुआती व्यक्ति या कक्षा 8 का छात्र]',
      gu: '[આ કોના માટે છે, જેમ કે શરૂઆત કરનાર અથવા ધોરણ 8નો વિદ્યાર્થી]', 'hi-Latn': '[ye kiske liye hai, jaise beginner ya class 8 ka student]',
      'gu-Latn': '[aa kona mate chhe, jem ke beginner athva dhoran 8 no vidyarthi]'
    },
    length: {
      en: '[length, e.g. 5 bullet points or 150 words]', hi: '[लंबाई, जैसे 5 बुलेट पॉइंट या 150 शब्द]', gu: '[લંબાઈ, જેમ કે 5 બુલેટ પોઇન્ટ અથવા 150 શબ્દો]',
      'hi-Latn': '[length, jaise 5 bullet points ya 150 words]', 'gu-Latn': '[length, jem ke 5 bullet points athva 150 words]'
    },
    schema: {
      en: '[table names and their columns]', hi: '[टेबल के नाम और उनके कॉलम]', gu: '[ટેબલનાં નામ અને તેના કૉલમ]',
      'hi-Latn': '[table names aur unke columns]', 'gu-Latn': '[table names ane tena columns]'
    },
    task: {
      en: '[what you want done with this]', hi: '[आप इसके साथ क्या करवाना चाहते हैं]', gu: '[તમે આની સાથે શું કરાવવા માગો છો]',
      'hi-Latn': '[aap iske saath kya karwana chahte ho]', 'gu-Latn': '[tame aana sathe shu karavva mango chho]'
    },
    referenced: {
      en: '[Paste the content you are referring to here]', hi: '[जिस सामग्री की बात कर रहे हैं, उसे यहाँ पेस्ट करें]',
      gu: '[જે સામગ્રીની વાત કરો છો તે અહીં પેસ્ટ કરો]', 'hi-Latn': '[Jis content ki baat kar rahe ho, use yahan paste karo]',
      'gu-Latn': '[Je content ni vaat karo chho te ahiya paste karo]'
    }
  };

  /*
   * Fills: what the improver adds when a rule reports missing information that
   * the category strategy did not already cover. A fill is a label plus a
   * placeholder for information only the user has, or (for a few low-severity
   * rules) one short instruction. Fills are never added twice: if the
   * placeholder is already in the prompt, the fill is skipped.
   */
  const FILLS = {
    // essential
    'U-DANGLING-REFERENCE': { label: 'content', ph: 'referenced', block: true },
    'CODE-SNIPPET-MISSING': { label: 'code', ph: 'code', block: true },
    'WRITE-TOPIC': { label: 'topic', ph: 'topic' },
    'WRITE-SOURCE-TEXT': { label: 'text', ph: 'text', block: true },
    'EMAIL-PURPOSE': { label: 'purpose', ph: 'emailPurpose' },
    'EMAIL-REPLY-SOURCE': { label: 'email', ph: 'receivedEmail', block: true },
    'TRANS-TARGET-LANGUAGE': { label: 'targetLanguage', ph: 'targetLanguage' },
    'TRANS-SOURCE-TEXT': { label: 'text', ph: 'text', block: true },
    'SUM-SOURCE': { label: 'text', ph: 'text', block: true },
    'DATA-DATASET': { label: 'data', ph: 'data', block: true },
    'MATH-PROBLEM': { label: 'problem', ph: 'mathProblem' },
    'DOC-SUBJECT': { label: 'project', ph: 'docSubject' },
    'PLAN-GOAL': { label: 'goal', ph: 'planGoal' },
    'IMG-SUBJECT': { label: 'subject', ph: 'imageSubject' },
    // recommended
    'CODE-LANGUAGE': { label: 'progLang', ph: 'progLang' },
    'CODE-REQUIREMENTS': { label: 'features', ph: 'features' },
    'CODE-ERROR-DETAILS': { label: 'problem', ph: 'problem' },
    'EDU-AUDIENCE': { label: 'audience', ph: 'audience' },
    'EMAIL-RECIPIENT': { label: 'recipient', ph: 'recipient' },
    'SUM-LENGTH': { label: 'length', ph: 'length' },
    'RES-SCOPE': { label: 'focus', ph: 'scope' },
    'DATA-GOAL': { label: 'goal', ph: 'dataGoal' },
    'BIZ-CONTEXT': { label: 'context', ph: 'business' },
    'CREATIVE-SUBJECT': { label: 'topic', ph: 'theme' },
    'PLAN-TIMEFRAME': { label: 'timeframe', ph: 'timeframe' },
    'IMG-STYLE': { label: 'style', ph: 'imageStyle' },
    'GEN-CRITERIA': { label: 'needs', ph: 'criteria' },
    // optional, worth one short sentence
    'MATH-STEPS': { sentence: {
      en: 'Show each step clearly, explain the reasoning, and state the final answer.',
      hi: 'हर चरण साफ़-साफ़ दिखाएँ, तर्क समझाएँ और अंतिम उत्तर बताएँ।',
      gu: 'દરેક પગલું સ્પષ્ટ રીતે બતાવો, તર્ક સમજાવો અને અંતિમ જવાબ જણાવો.',
      'hi-Latn': 'Har step clearly dikhao, reasoning samjhao aur final answer batao.',
      'gu-Latn': 'Dar step spasht rite batavo, reasoning samjavo ane final answer jaNavo.'
    } },
    'RES-SOURCES': { sentence: {
      en: 'Use reliable sources and cite them.',
      hi: 'विश्वसनीय स्रोतों का उपयोग करें और उनका उल्लेख करें।',
      gu: 'વિશ્વસનીય સ્રોતોનો ઉપયોગ કરો અને તેમનો ઉલ્લેખ કરો.',
      'hi-Latn': 'Reliable sources use karo aur unka reference do.',
      'gu-Latn': 'Reliable sources vapro ane teno reference aapo.'
    } }
  };

  /*
   * "Label + value" as a sentence, so missing details read as part of the
   * paragraph. English has its own sentence for each label; Hindi and Gujarati
   * use "<label> <value> है / છે", except for the labels listed in SPECIAL.
   */
  const FIELD = {
    code: 'Here is the code: %', text: 'Here is the text: %', data: 'Here is the data: %', email: 'Here is the email: %', content: 'Here is the content: %',
    schema: 'Here are the tables: %', problem: 'The problem is: %', goal: 'The goal is %.', focus: 'Focus on %.', topic: 'The topic is %.',
    targetLanguage: 'The target language is %.', purpose: 'The purpose is %.', recipient: 'The recipient is %.', project: 'The project is %.',
    subject: 'The subject is %.', audience: 'The audience is %.', length: 'Keep it to %.', progLang: 'Write it in %.', features: 'Include these features: %.',
    timeframe: 'The time available is %.', style: 'Use this style: %.', needs: 'My needs are %.', context: 'It is for %.'
  };
  const MATERIAL = ['code', 'text', 'data', 'email', 'content', 'schema'];
  const PLURAL = ['features', 'needs', 'schema'];
  const SPECIAL = { focus: { hi: '% पर ध्यान दें।', gu: '% પર ધ્યાન આપો.', 'hi-Latn': '% par focus karo.', 'gu-Latn': '% par focus karo.' } };

  function field(labelKey, value, lang) {
    if (lang === 'en') return FIELD[labelKey].replace('%', function () { return value; }).replace(/\]$/, MATERIAL.indexOf(labelKey) === -1 ? '].' : ']');
    if (SPECIAL[labelKey]) return SPECIAL[labelKey][lang].replace('%', function () { return value; });
    const name = label(labelKey, lang).replace(/:$/, '');
    if (MATERIAL.indexOf(labelKey) !== -1) return materialIntro(labelKey, lang) + ' ' + value;
    const many = PLURAL.indexOf(labelKey) !== -1;
    const verb = { hi: many ? 'हैं।' : 'है।', gu: 'છે.', 'hi-Latn': many ? 'hain.' : 'hai.', 'gu-Latn': 'chhe.' }[lang];
    return name + ' ' + value + ' ' + verb;
  }

  /** The words that introduce pasted material: "Here is the code:". */
  function materialIntro(labelKey, lang) {
    if (lang === 'en') return FIELD[labelKey].replace(' %', '');
    const name = label(labelKey, lang).replace(/:$/, '');
    const many = PLURAL.indexOf(labelKey) !== -1;
    return { hi: 'यहाँ ' + name + (many ? ' दी गई हैं:' : ' दिया गया है:'), gu: 'અહીં ' + name + ' આપેલ છે:',
      'hi-Latn': 'Yahan ' + name + ' diya gaya hai:', 'gu-Latn': 'Ahiya ' + name + ' aapel chhe:' }[lang];
  }

  /** Finds such an introduction in a prompt, so pasted material is recognised again. */
  const MATERIAL_INTRO = new RegExp('(?:^|\\s)(?:' + LANGS.map(function (l) {
    return MATERIAL.map(function (k) { return materialIntro(k, l).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|');
  }).join('|') + ')(?=\\s)');

  /** The text of a fill in the given language. */
  function fillText(ruleId, lang) {
    const f = FILLS[ruleId];
    if (!f) return null;
    if (f.sentence) return pick(f.sentence, lang);
    const ph = placeholder(f.ph, lang);
    return field(f.label, ph, lang);
  }

  /** The text used to recognise that a fill is already present. */
  function fillMarker(ruleId, lang) {
    const f = FILLS[ruleId];
    if (!f) return null;
    return f.sentence ? pick(f.sentence, lang) : placeholder(f.ph, lang);
  }

  function pick(bundle, lang) {
    if (bundle == null) return null;
    if (typeof bundle === 'string') return bundle;
    return Object.prototype.hasOwnProperty.call(bundle, lang) ? bundle[lang] : null;
  }

  function label(key, lang) { return pick(LABELS[key], lang); }
  function placeholder(key, lang) { return pick(PLACEHOLDERS[key], lang); }

  /** Every bundle must have every language: checked by the tests. */
  function missingTranslations() {
    const out = [];
    [['label', LABELS], ['placeholder', PLACEHOLDERS]].forEach(function (pair) {
      Object.keys(pair[1]).forEach(function (k) {
        LANGS.forEach(function (l) { if (!pair[1][k][l]) out.push(pair[0] + '.' + k + '.' + l); });
      });
    });
    Object.keys(FILLS).forEach(function (id) {
      LANGS.forEach(function (l) { if (!fillText(id, l)) out.push('fill.' + id + '.' + l); });
    });
    return out;
  }

  return {
    LANGS: LANGS, LABELS: LABELS, PLACEHOLDERS: PLACEHOLDERS, FILLS: FILLS,
    field: field, materialIntro: materialIntro, MATERIAL_INTRO: MATERIAL_INTRO, fillText: fillText, fillMarker: fillMarker,
    pick: pick, label: label, placeholder: placeholder, missingTranslations: missingTranslations
  };
});
