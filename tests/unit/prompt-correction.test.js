/* Spelling, grammar and intent correction inside Improve Prompt. */
const PC_VM = PromptCraft.require('popupViewModel');
const PC_IMP = PromptCraft.require('improver');
const PC_COR = PromptCraft.require('improveCorrector');
const PC_SCORE = PromptCraft.require('scorer');

function pcView(text) { return PC_VM.improve(text, ''); }
function pcOut(text) { return pcView(text).improvement.improved; }
function pcFixes(text) { return PC_IMP.corrected(text); }

/* [messy prompt, text that must appear (any letter case), text that must be gone] */
const MESSY = [
  ["i wnat to creat a websit for my bakry with onlin ordring and galery",["Create a website for my bakery with online ordering and a gallery"],[]],
  ["make me a emial to my boss that i cant come tommorow becuase i am sick",["Write an email to my boss saying that I can't come tomorrow because I am sick"],[]],
  ["how i can lern pyhton fast i am begginer only 1 hour daily have",["How can I learn Python fast?","I am a beginner","only 1 hour daily"],[]],
  ["wirte a eassy on climat chnage 500 word for school studnet",["essay of 500 words on climate change","school students"],["easy"]],
  ["app for gym. members add, payment track also reminder when fee due, owner see report",["Create an app for a gym","add members","track payments","reminders when fees are due","owner see reports"],[]],
  ["fix this code its not wroking for i in range(10) print(i)",["it's not working","for i in range(10) print(i)"],["for I","[Paste"]],
  ["give me diet plan veg, loose weight, no suger, 1500 calory",["diet plan","lose weight","no sugar","1500 calories"],["loose"]],
  ["i need a form where user fill there name and adress and then save in databse",["form where users fill in their name and address","save","database"],["there name"]],
  ["compare iphone and samsang which is beter for camra",["iPhone","Samsung","which is better","camera"],["cite"]],
  ["mujhe ek websit banani hai apne resturant ke liye menu aur online order chahiye",["website banani hai apne restaurant ke liye"],["Create"]],
  ["મારે ગુજરાતી માં નિબંધ લખવો છે પ્રદુષણ પર",["ગુજરાતીમાં નિબંધ","પ્રદૂષણ"],["essay"]],
  ["wirte emial",["Write a professional email"],[]],
  ["explan photosythesis",["Explain photosynthesis"],[]],
  ["summrize this articel",["Summarize the following article"],[]],
  ["creat logn page",["Create a login page"],[]],
  ["fix my code: const i = arr.lenght; teh_value = getUsr(i)",["const i = arr.lenght; teh_value = getUsr(i)"],[]],
  ["trasnlate this to hindi: helo how are you",["Translate this to Hindi","helo how are you"],[]],
  ["my javascirpt funtion return undefined why",["JavaScript function returns undefined"],[]],
  ["write sql qurey to get top 5 custmers by total_ordr from tbl_custmer",["SQL query","top 5 customers","total_ordr","tbl_custmer"],[]],
  ["explain recieve vs receive spelling",["vs"],[]],
  ["open https://exmaple.com/recieve and summarise the artcle",["https://exmaple.com/recieve","summarise the article"],["summarize"]],
  ["edit the file /home/usr/reprot.txt and corect the tittle",["/home/usr/reprot.txt","correct the title"],[]],
  ["write a poem for my freind named Teh",["friend named Teh"],["the."]],
  ["create a landing page for \"Kwik Fixx\" plumbing compnay",["\"Kwik Fixx\"","company"],["Quick"]],
  ["write a email to [clinet name] about the late paymnt",["[clinet name]","an email","payment"],[]],
  ["I has a meeting tommorow, write agenda",["I have a meeting tomorrow"],["has a"]],
  ["the app dont works on android, it crash when i open camera",["doesn't work on Android","crashes when I open"],[]],
  ["give me some informations about solar panals",["solar panels"],["informations"]],
  ["wich is better then react for small projct",["Which is better than React","small project"],["then"]],
  ["react vs angualr which beter for begginers",["React vs Angular","better for beginners"],[]],
  ["need school mangement softwear. student add, fees track, teacher see attendence, parent get notification",["school management software","add students","track fees","attendance","notification"],[]],
  ["website for photografer with galery, contact form, booking and prices",["website for a photographer","gallery, contact form, booking","prices"],[]],
  ["write articel about helth benifits of yoga, 800 words, simple english, for old peoples",["article about","health benefits of yoga","800 words","simple English","old people"],["peoples"]],
  ["plz help me to prepar for intervew",["prepare for","interview"],[]],
  ["docker container exits imediatly after strat, how to debug",["Docker container exits immediately after start"],[]],
  ["deploy node app on kubernets with helm and nginx ingres",["Kubernetes","Helm","nginx","ingress"],[]],
  ["मुझे प्रदुषण पर निबंध लिखकर दो",["प्रदूषण पर निबंध"],["essay"]],
  ["mane website banavvi che resturant mate",["restaurant mate"],["Create"]],
  ["python me ek calculater banao jo add aur subtract kare",["calculator banao","add aur subtract"],["Create"]],
  ["generate a pasword genrator in javascript",["password generator","JavaScript"],[]],
  ["tell me abot the histery of taj mahal in short",["the history of taj mahal in short"],[]],
  ["write unit tests for calculateTotl() and the UserServce class",["calculateTotl()","UserServce"],[]],
  ["i need help with my resum, i have 3 year experience in marketting",["resume","3 years","marketing"],[]],
  ["make presentation on globel warming 10 slide for class 8",["on global warming","10 slides","class 8"],[]]
];

/* Prompts first written to measure the engine on unseen input; kept as regression tests. */
const MESSY_UNSEEN = [
  ["creat a onlin store for handmade soaps with wishlist and cupon codes",["online store","handmade soaps","wishlist","coupon codes"],["onlin ","cupon"]],
  ["plese chek my grammer in this email: i has went to office yestarday",["i has went to office yestarday","check my grammar"],["plese","chek"]],
  ["how we can reduce electrisity bill in offise",["How can we reduce","electricity bill","office"],["electrisity","offise"]],
  ["write a compliant leter to amazon for recieving damagd phone",["letter","receiving","damaged phone"],["leter","recieving","damagd"]],
  ["i want make youtube chanel for kids storys",["YouTube channel","kids"],["chanel ","storys"]],
  ["inventory app. staff add product, admin see stock, alert when stock low",["inventory app","products","the admin see","stock is low"],[]],
  ["wich langauge shoud i lern first python or java",["Which language should I learn first","Python or Java"],["langauge","lern"]],
  ["giv me 10 intresting facts abuot germny",["10 interesting facts about Germany"],["germny"]],
  ["trun this paragraf into bulets: Teh cat sat on teh mat.",["Teh cat sat on teh mat.","paragraph"],["paragraf"]],
  ["summarise the diferences betwen http and https in a tabel",["differences between","table"],["diferences","betwen","tabel"]],
  ["write a birtday wish for my sisster Priyanka she is turning 25",["birthday wish","sister Priyanka","25"],["birtday","sisster"]],
  ["creta a exel sheet for montly expens traking",["Excel sheet","monthly","tracking"],["exel","montly","traking"]],
  ["my css is not aplying to `.btn-primray` buton",["`.btn-primray`","applying","button"],["aplying","buton"]],
  ["need dockerfile for django projct with postgress and redis",["dockerfile","Django project","redis"],["projct"]],
  ["best tym to visit manali and budgt for 2 poeple",["Manali","budget","2 people"],["budgt","poeple"]],
  ["explain machne lerning to my grandmother in a funy way",["machine learning","grandmother","funny way"],["machne","lerning","funy"]],
  ["muje python sikhna hai kaise start karu",["python sikhna hai"],["English"]],
  ["design a logo for resturant called Teh Spice Rout",["restaurant called Teh Spice"],["resturant"]],
  ["write regex to validat emails like john.deo@exmaple.com",["john.deo@exmaple.com","validate emails"],["validat "]],
  ["plan birthday party 20 kids, budget 5000, indoor games, no loud music",["20 kids","5000","indoor games","no loud music"],[]],
  ["sugest some helthy brekfast for diabetis pateint",["Suggest some","healthy breakfast","diabetes patient"],["helthy","brekfast","pateint"]],
  ["craete a tudo list app in react with dark mod",["Create a","React","dark mode"],["craete","tudo"]],
  ["writ a thankyou mesage for my techer on teachers day",["Write a","message","teacher"],["mesage","techer"]],
  ["why my wifi keep disconecting every few minuts",["disconnecting every few minutes"],["disconecting","minuts"]],
  ["exlpain diffrence between loan and morgage in easy langauge",["Explain","difference between loan and mortgage","easy language"],["exlpain","morgage"]],
  ["i am student of class 10 give me tips for bord exam preparetion",["class 10","tips for board exam preparation"],["preparetion"]],
  ["writ a python funtion to chek if a nubmer is prime",["Python function to check if a number is prime"],["funtion","chek","nubmer"]],
  ["hotel booking websit. user search room, pay online, admin manage rooms",["hotel booking website","users search rooms","pay online","admin manage rooms"],["websit."]],
  ["giv me captions for my trvel photos at himalya",["Give me captions for my travel photos"],["trvel"]],
  ["how to rmove stain from wite shirt",["How to remove","white shirt"],["rmove","wite"]],
  ["rewrite this sentance in formal way: plz send me teh file asap",["plz send me teh file asap","sentence"],["sentance"]],
  ["is it helthy to eat egs daily",["healthy to eat eggs daily"],["helthy","egs "]],
  ["what are advantges and disadvantges of nuclar energy",["advantages and disadvantages of nuclear energy"],["advantges","nuclar"]],
  ["why `npm instal` is faling with eror EACCES",["`npm instal`","failing with error EACCES"],["faling"]],
  ["prepare questionaire for custumer satisfaction survay 10 qestions",["questionnaire","customer satisfaction survey","10 questions"],["questionaire","custumer","survay"]],
  ["i have intrview tomorow pls give me some comon questions for java devloper",["interview tomorrow","common questions for Java developer"],["intrview","comon","devloper"]],
  ["write caption for my cat Mochi she is sleping on sofaa",["Mochi","sleeping on sofa"],["sleping"]],
  ["generate sql tabel for emploee with feild name age salery",["SQL table","employee","field","salary"],["tabel","emploee","feild","salery"]],
  ["plan a weekley workout rutine for weigt gain at home without equipmant",["weekly workout routine","weight gain","without equipment"],["weekley","rutine","weigt","equipmant"]],
  ["writ an appology leter to my freind for missing her weding",["an apology letter","friend","wedding"],["appology","leter","weding"]],
  ["whats the best tim to post on instagrm for more folowers",["What's the best time to post on Instagram","followers"],["instagrm","folowers"]],
  ["translte 'wher is the stasion' to japanes",["Translate 'wher is the stasion' to Japanese"],["translte"]],
  ["give 5 exampels of renewabel enrgy sorces",["5 examples of renewable energy sources"],["exampels","renewabel","enrgy"]],
  ["my phone batery drain very fast how i can stop it",["battery","How can I stop it"],["batery"]],
  ["bild me a chat bot for custmer suport in telegram",["Build","customer support"],["custmer","suport"]],
  ["library app. student borrow book, return date reminder, librarian see overdue",["library app","students borrow books","reminder","librarian see overdue"],[]],
  ["explain the causes of wrold war 2 breifly",["Explain the causes of world war 2 briefly"],["wrold","breifly"]],
  ["is cofee bad for helth if i drink 4 cup a day",["coffee bad for health if I drink 4 cups a day"],["cofee","helth"]],
  ["wirte a prodct discription for organic shampo 100 words",["product description","organic shampoo","100 words"],["prodct","discription"]],
  ["corect my code: pritn('helo')",["pritn('helo')","Correct my code"],["corect"]],
  ["how do i cancle my subscripton on netflix",["How do I cancel my subscription"],["cancle","subscripton"]],
  ["tel me a bed time story abot a brave rabit",["Tell me a","story about a brave rabbit"],["abot","rabit"]],
  ["sumarise this vidio https://youtu.be/aBcTeh123 in 3 point",["https://youtu.be/aBcTeh123","video","3 points"],["sumarise","vidio"]],
  ["need advise on chosing between a car lone and cash paymnt",["choosing between","payment"],["chosing","paymnt"]],
  ["creat json shcema for user with feilds {usrName, emial}",["JSON schema","{usrName, emial}","fields"],["shcema","feilds"]],
  ["what shoud i wear to a intervew in wintar",["What should I wear to an interview in winter"],["shoud","intervew","wintar"]],
  ["make a powrpoint on water polution for 8th grad",["PowerPoint","water pollution"],["polution","powrpoint"]],
  ["pleese writ a leter to my landlord abuot the brokn heater",["Please","letter","landlord","about","broken heater"],["pleese","leter","abuot","brokn"]],
  ["i want to bild a moblie app for tracing my daly expences",["app","mobile","daily expenses"],["bild","moblie","daly","expences"]],
  ["whats the diffrence betwen mysql and mongodb",["What's","difference between"],["diffrence","betwen"]],
  ["crate a excel formla to calcualte avrage of colum B",["formula","calculate","average","column B"],["formla","calcualte","avrage","colum "]],
  ["sugest 5 bussiness ideas for colege students with low investmant",["Suggest","5 business ideas","college students","low investment"],["sugest","bussiness","colege","investmant"]],
  ["explane quantam computing in simpel words to a 10 year old",["Explain","quantum computing","simple words","10-year-old"],["explane","quantam","simpel"]],
  ["my laptop is runing very slow how i can fix it",["running very slow","how","fix it"],["runing"]],
  ["write a pythn scirpt to renam all files in a foldar by date",["Python script","rename all files","folder by date"],["pythn","scirpt","renam ","foldar"]],
  ["need a logo for cofee shop name is Brewhaus, colour brown and creme",["logo","coffee shop","Brewhaus","colour brown and creme"],["cofee","crime"]],
  ["convert this json to csv and tell me if there is any eror: {\"nmae\": \"Jon\", \"agee\": 30}",["{\"nmae\": \"Jon\", \"agee\": 30}","error"],["eror"]],
  ["hospital mangement system. patient register, doctor see appointment, bill genrate",["hospital management system","patient","appointment","bill"],["mangement","genrate"]],
  ["prepair me for job intervew of data analist",["job interview","data analyst"],["prepair","intervew","analist"]],
  ["make a time table for my exams maths on monday and scince on wensday",["maths on Monday","science on Wednesday"],["scince","wensday"]],
  ["traslate 'I am hapy' in french",["'I am hapy'","Translate"],["traslate"]],
  ["how much protien shoud i eat evry day",["protein should I eat every day"],["protien","shoud","evry"]],
  ["writ a instagram captoin for my new jewelery brand Zivara",["Instagram caption","Zivara"],["captoin","writ "]],
  ["fix the bug in getUserNmae() it retuns undefind when id is nul",["getUserNmae()","returns undefined"],["retuns","undefind"]],
  ["i am recieving a erorr while instaling the pakage in node",["receiving an error","installing the package"],["recieving","erorr","instaling","pakage"]],
  ["summerize the atached report in 5 bulet points for my maneger",["Summarize","attached report","5 bullet points","manager"],["summerize","atached","bulet","maneger"]],
  ["mujhe ek aplication likhna hai principal ko chuti ke liye",["mujhe","application","chutti"],["aplication","english"]],
  ["plan a 3 day trip to kerla with famly buget 20000",["3-day trip","Kerala","family","budget","20000"],["kerla","famly","buget"]],
  ["wat is the capitl of austrlia",["What is the capital of Australia"],["capitl","austrlia"]],
  ["create quiz of 10 question on indian histroy with anwsers",["quiz","10 questions","history","answers"],["histroy","anwsers"]],
  ["i want lern guitar at home no teacher which app good",["I want to learn guitar at home","app"],["lern"]],
  ["wrte a resignaton leter, last day 30 june, reason higher studys",["resignation letter","30 June","higher studies"],["wrte","resignaton","leter","studys"]]
];

describe('correction: messy prompts are corrected and keep their meaning', function () {
  MESSY.concat(MESSY_UNSEEN).forEach(function (c) {
    it(c[0], function () {
      const text = pcOut(c[0]);
      c[1].forEach(function (want) { expect(text.toLowerCase()).toContain(want.toLowerCase()); });
      c[2].forEach(function (gone) { expect(text.indexOf(gone)).toBe(-1); });
    });
  });

  it('a messy prompt is never called already good while it still has mistakes to correct', function () {
    MESSY.concat(MESSY_UNSEEN).forEach(function (c) {
      if (pcFixes(c[0]).changed) expect(pcView(c[0]).improvement.status === 'already-good').toBe(false);
    });
  });

  it('gives the same result every time', function () {
    MESSY.forEach(function (c) { expect(pcOut(c[0])).toBe(pcOut(c[0])); });
  });

  it('corrected text has nothing left to correct', function () {
    MESSY.concat(MESSY_UNSEEN).forEach(function (c) {
      const once = pcFixes(c[0]).text;
      expect(pcFixes(once).text).toBe(once);
    });
  });
});

describe('correction: clean prompts are left alone', function () {
  [
    'Create a website for my bakery with online ordering and a gallery.',
    'Write an email to my boss saying that I cannot come tomorrow because I am sick.',
    'Explain how photosynthesis works to a 10-year-old in three short paragraphs.',
    'Summarise the differences between TCP and UDP in a table with five rows.',
    'Organise my colour palette: grey, teal and monstera green.',
    'Compare the pros and cons of a latte and a cappuccino.',
    'Write a one-page letter to my landlord, Mr Teh, about the broken heater.',
    'List 7 step by step instructions to repot a plant.',
    'Write a limerick about a cat named Brian.',
    'Design a logo in brown and creme for a coffee shop.',
    'Escribe un correo a mi jefe sobre las vacaciones.',
    'मुझे एक ईमेल लिखकर दो।'
  ].forEach(function (p) {
    it(p, function () { expect(pcFixes(p)).toEqual({ text: p, changed: false }); });
  });
});

describe('correction: protected text is kept exactly', function () {
  [
    ['plese fix teh bug in `getUsr(idd)`', '`getUsr(idd)`'],
    ['plese explan this:\n```js\nconst teh = recieve(1);\n```', '```js\nconst teh = recieve(1);\n```'],
    ['summrize https://exmaple.com/teh/recieve?usr=1 plese', 'https://exmaple.com/teh/recieve?usr=1'],
    ['corect the tittle in /home/usr/reprot.txt plese', '/home/usr/reprot.txt'],
    ['open C:\\Usrs\\reprot.txt and corect teh tittle', 'C:\\Usrs\\reprot.txt'],
    ['trasnlate "helo wrold" to french', '"helo wrold"'],
    ['write a emial to [clinet name] abuot {{oder_id}}', '[clinet name]'],
    ['write a emial to [clinet name] abuot {{oder_id}}', '{{oder_id}}'],
    ['plese send the reprot to jon.deo@exmaple.com', 'jon.deo@exmaple.com'],
    ['why does total_ordr retun null in calcTotl()', 'total_ordr'],
    ['why does total_ordr retun null in calcTotl()', 'calcTotl()'],
    ['writ a captoin for the brand Zivara', 'Zivara']
  ].forEach(function (c) {
    it(c[1] + ' in: ' + c[0].split('\n')[0], function () {
      expect(pcFixes(c[0]).changed).toBe(true);
      expect(pcFixes(c[0]).text).toContain(c[1]);
      expect(pcOut(c[0])).toContain(c[1]);
    });
  });
});

describe('correction: text given to be worked on keeps its mistakes', function () {
  [
    ['plese chek my grammer in this email: i has went to office yestarday', 'i has went to office yestarday'],
    ['trun this paragraf into bulets: Teh cat sat on teh mat.', 'Teh cat sat on teh mat.'],
    ['rewrite this sentance in formal way: plz send me teh file asap', 'plz send me teh file asap'],
    ['check my grammar in this email: i has went to office yestarday', 'i has went to office yestarday']
  ].forEach(function (c) { it(c[0], function () { expect(pcOut(c[0])).toContain(c[1]); }); });
});

describe('correction: a / an before abbreviations', function () {
  ['an html page', 'an mba student', 'an sms reminder', 'an xml file', 'a sql query', 'an sql query', 'a university', 'an hour'].forEach(function (w) {
    it('"' + w + '" is already right', function () { expect(pcFixes('Write two lines about ' + w + '.').changed).toBe(false); });
  });
  it('logs one change, not a change and its reversal', function () {
    const ch = pcView('write sql qurey to get top 5 custmers').improvement.changes.join(' | ');
    expect(ch.indexOf('"an sql"')).toBe(-1);
  });
});

describe('correction: uncertain words', function () {
  it('real words that look like an everyday word are not replaced', function () {
    ['tech', 'medication', 'lever', 'outpost', 'franc', 'pace', 'roster', 'dose', 'cones', 'draught'].forEach(function (w) {
      expect(pcFixes('Write two lines about ' + w + ' for my blog.').changed).toBe(false);
    });
  });
  it('an unclear word is decided by the words around it', function () {
    expect(pcFixes('colud you explain gravity').text.toLowerCase()).toContain('could you');
    expect(pcFixes('what is colud computing').text.toLowerCase()).toContain('cloud computing');
  });
  it('a word with several possible corrections stays as typed', function () {
    const unsure = 'explain the colud in two lines';
    expect(pcFixes(unsure).text).toContain('colud');
  });
  it('a real word that is merely unusual is not replaced', function () {
    ['creme', 'monstera', 'latte', 'rugby', 'printf', 'struct', 'analog', 'retro', 'backyard', 'tumblr'].forEach(function (w) {
      expect(pcFixes('Write two lines about ' + w + ' for my blog.').text).toContain(w);
    });
  });
  it('first names typed in lower case are not turned into other words', function () {
    ['brian', 'mary', 'jason', 'victoria', 'priya', 'praveen', 'disha', 'harmon'].forEach(function (w) {
      expect(pcFixes('write a birthday message for ' + w + ' please').text).toContain(w);
    });
  });
});

describe('correction: shown in the existing Changes section, in English', function () {
  it('lists spelling and grammar corrections', function () {
    const ch = pcView('I has a meeting tommorow, write agenda').improvement.changes.join(' | ');
    expect(ch).toContain('tommorow');
    expect(ch).toContain('tomorrow');
    expect(/grammar/i.test(ch)).toBe(true);
  });
  it('Hindi corrections are described in English', function () {
    const ch = pcView('मुझे प्रदुषण पर निबंध लिखकर दो').improvement.changes.join(' | ');
    expect(/spelling/i.test(ch)).toBe(true);
  });
});

describe('correction: score and validity still describe the original prompt', function () {
  it('an INVALID prompt that becomes valid once corrected is improved but still shown as INVALID', function () {
    const v = pcView('explan photosythesis');
    expect(v.analysis.validity.status).toBe('invalid');
    expect(v.improvement.improved).toContain('Explain photosynthesis');
  });
  it('a prompt that stays invalid after correction is still blocked', function () {
    ['pyhton calculater', 'asdf qwer zxcv', '12345'].forEach(function (p) {
      expect(pcView(p).analysis.validity.status).toBe('invalid');
      expect(pcView(p).improvement.status).toBe('invalid');
    });
  });
  it('the reported score before improving is the score of the original text', function () {
    const p = 'i wnat to creat a websit for my bakry with onlin ordring and galery';
    expect(pcView(p).improvement.scoreBefore).toBe(PC_SCORE.evaluate({ userPrompt: p, systemPrompt: '' }).score.score);
  });
});
