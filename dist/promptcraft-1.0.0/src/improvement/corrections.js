/*
 * Hand-written correction data (English unless stated): known mistakes,
 * correctly spelled words that are wrong in a clear context, words whose
 * correction depends on the context, and the usual written form of names.
 * The general word list is in word-list.js.
 */
PromptCraft.define('improveCorrections', function () {
  'use strict';

  /* "wrong:right" pairs; "_" is a space. Only mistakes that are not words themselves. */
  const KNOWN_TEXT = 'teh:the hte:the adn:and nad:and taht:that thsi:this tihs:this wnat:want waht:what wht:what hwo:how ohw:how yuo:you yoru:your ' +
    'fo:of ot:to si:is fro:for frm:from form_the_begining:from_the_beginning wiht:with wth:with whith:with abd:and cna:can ahve:have hvae:have hav:have ' +
    'giv:give mak:make maek:make crate_a:create_a crate_an:create_an creat:create craete:create cretae:create wirte:write wrte:write wriet:write writte:write rite_a:write_a ' +
    'recieve:receive recieved:received reciept:receipt beleive:believe acheive:achieve freind:friend freinds:friends wierd:weird thier:their theif:thief ' +
    'becuase:because becasue:because becouse:because beacuse:because bcoz:because bcz:because cuz:because coz:because ' +
    'tommorow:tomorrow tommorrow:tomorrow tomorow:tomorrow tmrw:tomorrow tomorrw:tomorrow yestarday:yesterday wensday:Wednesday wednsday:Wednesday wendsday:Wednesday thrusday:Thursday ' +
    'seperate:separate seperately:separately definately:definitely definatly:definitely occured:occurred occurence:occurrence untill:until alot:a_lot aswell:as_well ' +
    'adress:address adresses:addresses buisness:business bussiness:business busines:business goverment:government enviroment:environment ' +
    'langauge:language languge:language grammer:grammar sentance:sentence paragrah:paragraph eassay:essay essey:essay ' +
    'begginer:beginner begginers:beginners beginer:beginner beginers:beginners studnet:student studnets:students shcool:school skool:school colege:college collage_students:college_students ' +
    'emial:email emai:email eamil:email e-mial:email maneger:manager manger_at:manager_at comapny:company compnay:company custmer:customer custmers:customers costumer_support:customer_support ' +
    'websit:website webiste:website wesbite:website webste:website web-site:website onlin:online ordring:ordering galery:gallery gallary:gallery bakry:bakery resturant:restaurant restaurent:restaurant restraunt:restaurant ' +
    'pyhton:Python phyton:Python pythn:Python pyton:Python pythin:Python javscript:JavaScript javascirpt:JavaScript javasript:JavaScript javascrpt:JavaScript typscript:TypeScript reactjs:React nodjs:Node.js angualr:Angular ' +
    'databse:database databas:database dtabase:database datbase:database qurey:query qeury:query fucntion:function funtion:function funciton:function fuction:function varaible:variable ' +
    'progam:program progarm:program programing:programming algoritm:algorithm algorithim:algorithm softwear:software sofware:software aplication:application applicaton:application ' +
    'logn:login pasword:password passwrod:password calender:calendar calander:calendar calculater:calculator ' +
    'imediatly:immediately immediatly:immediately neccessary:necessary necesary:necessary accomodation:accommodation recomend:recommend recomended:recommended refered:referred ' +
    'suger:sugar vegitarian:vegetarian vegeterian:vegetarian calory:calories protien:protein excercise:exercise excersise:exercise exersize:exercise helth:health healty:healthy ' +
    'climat:climate globel:global chnage:change polution:pollution envirnment:environment scince:science sceince:science histroy:history histery:history mathmatics:mathematics ' +
    'camra:camera samsang:Samsung iphne:iPhone andriod:Android moblie:mobile mobail:mobile labtop:laptop labtob:laptop ' +
    'beter:better bettr:better diffrence:difference diffrent:different difrent:different similer:similar importent:important intresting:interesting ' +
    'lern:learn lerning:learning leran:learn teh_best:the_best explan:explain explane:explain expain:explain summrize:summarize sumarize:summarize summerize:summarize summarise_teh:summarise_the ' +
    'trasnlate:translate traslate:translate tranlate:translate articel:article artical:article artcle:article wroking:working wrking:working workin:working ' +
    'wich:which whcih:which witch_is:which_is shoud:should shuld:should coud:could woud:would wud:would shud:should ' +
    'pls:please plz:please plss:please pleese:please plese:please thx:thanks thnks:thanks abt:about abot:about abuot:about ur:your u:you r_you:are_you bw:between btw_the_two:between_the_two betwen:between ' +
    'evry:every everyting:everything somthing:something smthing:something nothin:nothing anwser:answer anwsers:answers awnser:answer ' +
    'leter:letter lettr:letter resignaton:resignation intervew:interview cancle:cancel cancled:cancelled chosing:choosing powrpoint:PowerPoint powerpont:PowerPoint japanes:Japanese chinees:Chinese traking:tracking minuts:minutes techer:teacher techers:teachers bord:board egs:eggs wite:white tudo:todo diabetis:diabetes thankyou:thank_you postgress:Postgres tym:time prepair:prepare prepairing:preparing jewelery:jewelry kerla:Kerala interveiw:interview resumee:resume studys:studies childrens:children peoples:people ' +
    'alway:always allways:always realy:really finaly:finally usefull:useful beautifull:beautiful succesful:successful sucessful:successful sucess:success succesfully:successfully ' +
    'knowlege:knowledge knowladge:knowledge experiance:experience responsiblity:responsibility maintainance:maintenance mangement:management managment:management ' +
    'attendence:attendance reminderes:reminders notifcation:notification genrate:generate genrator:generator recived:received recive:receive ' +
    'infomation:information informations:information informtion:information advices:advice furnitures:furniture homeworks:homework equipments:equipment softwares:software ' +
    'exmaple:example exampel:example examle:example simpel:simple quantam:quantum formla:formula ' +
    'buget:budget famly:family daly:daily expences:expenses cofee:coffee strat:start numbr:number nubmer:number colum:column lenght:length heigth:height widht:width ' +
    'capitl:capital captoin:caption marketting:marketing presentaion:presentation powerpoint:PowerPoint eror:error erorr:error nul:null undefind:undefined tittle:title ' +
    'writting:writing dont:don\'t doesnt:doesn\'t didnt:didn\'t cant:can\'t wont:won\'t isnt:isn\'t arent:aren\'t wasnt:wasn\'t werent:weren\'t couldnt:couldn\'t shouldnt:shouldn\'t ' +
    'wouldnt:wouldn\'t havent:haven\'t hasnt:hasn\'t hadnt:hadn\'t thats:that\'s whats:what\'s theres:there\'s im:I\'m ive:I\'ve youre:you\'re theyre:they\'re';

  const KNOWN = new Map();
  const PHRASES = [];
  KNOWN_TEXT.split(' ').forEach(function (pair) {
    const at = pair.indexOf(':');
    const from = pair.slice(0, at).replace(/_/g, ' ');
    const to = pair.slice(at + 1).replace(/_/g, ' ');
    if (from.indexOf(' ') === -1) KNOWN.set(from, to);
    else PHRASES.push({ re: new RegExp('\\b' + from + '\\b', 'gi'), to: to });
  });

  /* A mistake with more than one likely word: decided by the words around it, otherwise left as written. */
  const DEPENDS = {
    faling: [{ to: 'failing', re: /\bfaling\s+(?:with\s+(?:an?\s+|this\s+)?error|to\s+(?:start|load|run|build|install|connect|compile|open))\b|\b(?:build|test|tests|install|code|script|server|login|payment|deployment|exam|subject)\s+(?:is|are|keeps?)\s+faling\b|[\uE000-\uF8FF]\s+(?:is|keeps)\s+faling\b/i }],
    colud: [{ to: 'could', re: /\bcolud\s+(?:you|i|we|he|she|it|they|not|be|have)\b|\b(?:i|we|you|he|she|it|they|that|this)\s+colud\b/i },
      { to: 'cloud', re: /\bcolud\s+(?:computing|storage|server|services?|hosting|security)\b|\b(?:in|on)\s+the\s+colud\b/i }],
    eassy: [{ to: 'easy', re: /\beassy\s+(?:steps?|ways?|words?|language|english|to|recipes?|method|terms|example)\b|\b(?:is|are|very|so|in)\s+(?:an?\s+)?eassy\b/i },
      { to: 'essay', re: /\b(?:write|wrote|writing|make|a|an|my|the|this|word|words|paragraphs?)\s+(?:\w+\s+)?eassy\b|\beassy\s+(?:on|about|for|of)\b|^eassy\b/i }]
  };

  /* Nouns that "there" / "they're" cannot come before. */
  const OWNED = 'names?|emails?|address(?:es)?|passwords?|accounts?|details|phones?|profiles?|data|orders?|homes?|own|children|kids|parents|jobs?|work|homework|team|teams|products?|services?|needs|marks|fees|attendance|performance|progress|photos?|files?|life|lives|money|team|feedback|opinions?|choice|business|customers?|information|number|numbers|location|bookings?|appointments?|tasks?';
  /* Correctly spelled words that are wrong here. */
  const CONTEXT = [
    { re: /\bloose(?=\s+(?:my\s+|some\s+|belly\s+|body\s+)*(?:weight|fat|belly|kgs?|pounds|\d))/gi, to: 'lose' },
    { re: /\bloosing(?=\s+(?:my\s+|some\s+|belly\s+|body\s+)*(?:weight|fat|kgs?|pounds|hair|money|data|customers))/gi, to: 'losing' },
    { re: new RegExp("\\b(?:there|they're)(?=\\s+(?:" + OWNED + ')\\b)(?!\\s+(?:own|work)\\s+(?:is|are))', 'gi'), to: 'their', not: /\b(?:is|are|was|were)\s+there$/i },
    { re: /\b((?:better|worse|more|less|faster|slower|cheaper|bigger|smaller|higher|lower|greater|fewer|older|younger|stronger|easier|harder|longer|shorter|rather|other)(?:\s+\w+){0,1}?)\s+then(?=\s+(?!(?:please|also|give|write|make|create|show|tell|explain|add|send|save|go|do|we|i|you|it|they|he|she|the next)\b)\w)/gi, to: '$1 than', key: 'then', toWord: 'than' },
    { re: /\badvice(?=\s+(?:me|us|him|her|them)\b)/gi, to: 'advise' },
    { re: /\b(know|tell me|check|decide|see|ask|sure|wonder)\s+weather(?=\s+(?:i|we|you|he|she|it|they|the|this|that|my|or|to)\b)/gi, to: '$1 whether', key: 'weather', toWord: 'whether' },
    { re: /\bto(?=\s+(?:much|many)\b)/gi, to: 'too', not: /\b(?:up|due|according|compared|relates?|similar|how)$/i },
    { re: /\bpiece(?=\s+of mind\b)/gi, to: 'peace' },
    { re: /\bwrit(?=\s+(?:an?|the|me|my|to|some|about|\d+)\b)/gi, to: 'write' },
    { re: /\btel(?=\s+(?:me|us|him|her|them)\b)/gi, to: 'tell' },
    { re: /\bbest\s+tim(?=\s+(?:to|for|of)\b)/gi, to: 'best time' },
    { re: /\b(car|home|house|bank|personal|student|education|business|gold)\s+lone\b/gi, to: '$1 loan', key: 'lone', toWord: 'loan' },
    { re: /\b(\d+(?:st|nd|rd|th))\s+grad\b/gi, to: '$1 grade', key: 'grad', toWord: 'grade' },
    { re: /\b(need|want|give me|some|any|your|for)\s+advise(?=\s+(?:on|about|for|regarding)\b)/gi, to: '$1 advice', key: 'advise', toWord: 'advice' },
    { re: /\bdark\s+mod\b/gi, to: 'dark mode' },
    { re: /\bcompliant(?=\s+(?:letter|email|against|about|regarding|to)\b)/gi, to: 'complaint', not: /\b(?:is|are|be|fully|not|gdpr|hipaa)\s+compliant$/i },
    { re: /\bcreta(?=\s+(?:an?|the|me|my|some|new)\b)/gi, to: 'create' },
    { re: /\bcrate(?=\s+(?:an?|the|me|my|some|new)\b)/gi, to: 'create' },
    { re: /^wat(?=\s+(?:is|are|was|does|do|did|should|can|will|the)\b)/gi, to: 'what' },
    { re: /\bbild(?=\s+(?:an?|the|me|my|some)\b)/gi, to: 'build' },
    { re: /\btracing(?=\s+(?:my\s+)?(?:daily\s+)?(?:expenses?|spending|habits?|calories|weight)\b)/gi, to: 'tracking' },
    { re: /\baffect(?=\s+of\b)/gi, to: 'effect' },
    { re: /\bcolum(?=\s+[A-Z]\b)/g, to: 'column' }
  ];

  /* Usual written form. Applied only together with other corrections. */
  const DISPLAY = {};
  ('iPhone iPad iOS macOS YouTube GitHub LinkedIn WhatsApp Instagram Facebook TikTok PowerPoint Excel Google Microsoft Samsung Android Windows Linux ' +
    'Python JavaScript TypeScript Java React Angular Django Flask Node.js MySQL MongoDB PostgreSQL Docker Kubernetes Helm AWS Azure Firebase WordPress Shopify ' +
    'HTML CSS SQL JSON CSV PDF API XML PHP URL UI UX SEO ' +
    'Monday Tuesday Wednesday Thursday Friday Saturday Sunday January February April June July August September October November December ' +
    'English Hindi Gujarati Marathi Tamil Telugu Punjabi Urdu Sanskrit French German Spanish Italian Chinese Japanese Korean Arabic Russian Portuguese ' +
    'India Indian Africa America American Asia Australia Brazil Britain British Canada Egypt England Europe European France Germany Greece Italy Japan Kenya Korea Mexico Nepal Pakistan Russia Singapore Spain Thailand ' +
    'London Paris Delhi Mumbai Ahmedabad Surat Vadodara Rajkot Gujarat Goa Kerala Jaipur Bangalore Chennai Hyderabad Kolkata Pune Diwali Christmas Himalaya Himalayas Himalayan').split(' ').forEach(function (w) { DISPLAY[w.toLowerCase()] = w; });
  const PLACES = ('India Africa America Asia Australia Brazil Britain Canada Egypt England Europe France Germany Greece Italy Japan Kenya Korea Mexico Nepal Pakistan Russia Singapore Spain Thailand ' +
    'London Paris Delhi Mumbai Ahmedabad Vadodara Rajkot Gujarat Kerala Jaipur Bangalore Chennai Hyderabad Kolkata Diwali English Hindi Gujarati Marathi Tamil Telugu Punjabi Sanskrit French German Spanish Italian Chinese Japanese Arabic Russian').toLowerCase().split(' ').filter(function (w) { return w.length > 4; });
  /* Words that requests use all the time. Between two equally near corrections, these win. */
  const FREQUENT = ('could would will shall been being have having because from into over than then them they your yours ours does doing done made makes making gives giving takes taking goes going comes coming says said tell told keep kept know known find found used uses using ' +
    'about above account action active after alert analysis animal answer apply article attach audio avoid basic before begin best better birthday blog book border brand break brief bring budget build bullet business button buyer ' +
    'camera caption career change chapter chart cheap check child choose class clean clear click client cloud color colour column common company compare complete computer content correct cost count coupon course cover create customer daily damaged data ' +
    'delete delivery design detail details diagram different discount doctor draft drink early easily easy email employee engine error essay event every exam example excel exercise expense expenses explain extra fast feature features field file filter final find first fix focus follow food footer form format formula friend front function funny ' +
    'game garden give good grammar graph great group guide header health heart help history holiday home hotel house idea ideas image images important improve include income index input install interest invoice issue ' +
    'kids kitchen know language laptop large later latest layout leave lesson letter level light like line link list login logo long look lunch make manage market marketing meal meeting menu message mobile model money month monthly morning movie music ' +
    'name need never night note notes number offer office online only open order orders other output page paper parent party password payment people perfect person phone photo picture place plan plant please point poster practice prepare present price print product profile profit program project proper query question quick quiz quote ' +
    'random read receive recipe record reduce register remind reminder remove rename reply report request research reset resume return review right routine sales sample save schedule school science score screen search section select send server service short should show simple skill skills slide slides small social software solve some song sound speech staff start step steps still stock store stories story strong student study style subject suggest summary support sweet system ' +
    'table tasks teach teacher team template test text thank their there these thing think ticket time title today topic track tracking travel treat trend trip turn type under update upload user users video visit vocabulary wait want water website wedding week weekend weekly weight what when where which while white with word words work workout world write writing year yoga young').split(' ');
  /* Ordinary words too: the display form only next to a clear partner. */
  ['excel', 'react', 'helm', 'windows', 'java'].forEach(function (w) { delete DISPLAY[w]; });
  const DISPLAY_CONTEXT = [
    { re: /\breact(?=\s+(?:app|component|hooks?|native|project|vs|versus|and (?:angular|vue)|js|code|frontend|website)\b)|(?<=\b(?:vs|versus|than|using|in|with)\s)react\b/gi, to: 'React' },
    { re: /\bexcel(?=\s+(?:formula|sheet|file|macro|template|spreadsheet)s?\b)|(?<=\b(?:in|using|ms|microsoft)\s)excel\b/gi, to: 'Excel' },
    { re: /\bjava(?=\s+(?:program|code|class|function|project|developer)\b)|(?<=\b(?:in|using|with|learn|or|vs|and)\s)java\b/gi, to: 'Java' }
  ];

  /* Hindi and Gujarati script: frequent misspellings only. */
  const HI = { 'प्रदुषण': 'प्रदूषण', 'निबध': 'निबंध', 'कंप्युटर': 'कंप्यूटर', 'कम्प्युटर': 'कम्प्यूटर', 'हिन्दि': 'हिन्दी', 'हिंदि': 'हिंदी', 'स्कुल': 'स्कूल', 'क्रपया': 'कृपया',
    'परिक्षा': 'परीक्षा', 'इमेल': 'ईमेल', 'वेबसाईट': 'वेबसाइट', 'जानकारि': 'जानकारी', 'विद्यार्थि': 'विद्यार्थी', 'आवश्यक्ता': 'आवश्यकता', 'उज्वल': 'उज्ज्वल', 'अनुवाध': 'अनुवाद' };
  const GU = { 'પ્રદુષણ': 'પ્રદૂષણ', 'નિબધ': 'નિબંધ', 'ગુજરાતિ': 'ગુજરાતી', 'સ્કુલ': 'સ્કૂલ', 'કોમ્પ્યુટર': 'કમ્પ્યુટર', 'માહીતી': 'માહિતી', 'પરિક્ષા': 'પરીક્ષા', 'વિધ્યાર્થી': 'વિદ્યાર્થી',
    'જરુર': 'જરૂર', 'શરુઆત': 'શરૂઆત', 'શરુ': 'શરૂ', 'સ્વાસ્થય': 'સ્વાસ્થ્ય' };
  /* Romanized Hindi and Gujarati have no fixed spelling: only clear typing mistakes are listed. */
  const ROMAN = { chuti: 'chutti', muje: 'mujhe', muze: 'mujhe', chaihye: 'chahiye', chahye: 'chahiye', chahiy: 'chahiye', mujeh: 'mujhe', mujhko_: 'mujhko', samjaho: 'samjhao', bnao: 'banao', btao: 'batao', liyee: 'liye' };
  /* English mistakes that are Hindi or Gujarati words, or too short to be sure, in romanized text. */
  const ROMAN_SKIP = new Set(('teh hte si ot fo fro hwo ahve hav mak giv u ur im nul rite form cant wont dont pls plz nad abd bw coz abt r').split(' '));

  return { KNOWN: KNOWN, PHRASES: PHRASES, DEPENDS: DEPENDS, CONTEXT: CONTEXT, DISPLAY: DISPLAY, PLACES: PLACES, FREQUENT: FREQUENT, DISPLAY_CONTEXT: DISPLAY_CONTEXT,
    HI: HI, GU: GU, ROMAN: ROMAN, ROMAN_SKIP: ROMAN_SKIP };
});
