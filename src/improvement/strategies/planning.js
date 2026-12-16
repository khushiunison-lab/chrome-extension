/*
 * Planning (trips, study timetables, workouts, meals, events, projects,
 * daily routines). Personal details (dates, subjects, goals) are the user's
 * own, so only the most important missing one becomes a placeholder.
 */
PromptCraft.define('improve.strategy.planning', function (require) {
  'use strict';

  const L10N_TABLE = {
    en: 'Present the plan as a day-by-day table.',
    hi: 'योजना को दिन-वार टेबल के रूप में दें।',
    gu: 'યોજનાને દિવસવાર ટેબલ તરીકે આપો.',
    'hi-Latn': 'Plan ko day-by-day table ke roop mein do.',
    'gu-Latn': 'Plan ne day-by-day table tarike aapo.'
  };

  const L10N_LIST = {
    en: 'Present the plan as a clear step-by-step list.',
    hi: 'योजना को स्पष्ट, चरण-दर-चरण सूची के रूप में दें।',
    gu: 'યોજનાને સ્પષ્ટ, પગલાવાર યાદી તરીકે આપો.',
    'hi-Latn': 'Plan ko clear step-by-step list ke roop mein do.',
    'gu-Latn': 'Plan ne clear step-by-step list tarike aapo.'
  };

  const KINDS = [
    { id: 'trip', match: /\b(trip|travel|tour|itinerary|vacation|holiday|visit)\b|यात्रा|घूमने|પ્રવાસ|ફરવા|\byatra\b|\bghumne\b|\bfarva\b/,
      detail: null, table: true,
      items: { en: ['A day-by-day itinerary.', 'The main places to visit and things to do.', 'Suggestions for where to stay and what to eat.', 'How to travel between places.', 'An estimated cost for the trip.'],
        hi: ['दिन-वार यात्रा कार्यक्रम।', 'घूमने की मुख्य जगहें और करने लायक चीज़ें।', 'ठहरने और खाने के सुझाव।', 'एक जगह से दूसरी जगह जाने के साधन।', 'यात्रा का अनुमानित खर्च।'],
        gu: ['દિવસવાર પ્રવાસ કાર્યક્રમ.', 'જોવાલાયક મુખ્ય સ્થળો અને કરવા જેવી બાબતો.', 'રહેવા અને જમવા માટેનાં સૂચનો.', 'એક સ્થળેથી બીજે જવાનાં સાધનો.', 'પ્રવાસનો અંદાજિત ખર્ચ.'],
        'hi-Latn': ['Day-by-day itinerary.', 'Ghoomne ki main jagah aur karne layak cheezein.', 'Rukne aur khane ke suggestions.', 'Ek jagah se doosri jagah jaane ke tareeke.', 'Trip ka estimated kharcha.'],
        'gu-Latn': ['Day-by-day itinerary.', 'Jova layak main jagya ane karva jevi vastuo.', 'Rehva ane jamva mate suggestions.', 'Ek jagya thi biji jagya javana sadhan.', 'Trip no estimated kharch.'] } },
    { id: 'study', match: /\b(study|studies|exam|exams|timetable|revision|syllabus|semester)\b|पढ़ाई|परीक्षा|અભ્યાસ|પરીક્ષા|\bpadhai\b|\bpariksha\b/,
      detail: { en: 'The subjects are [list your subjects].', hi: 'विषय [अपने विषयों की सूची] हैं।', gu: 'વિષયો [તમારા વિષયોની યાદી] છે.', 'hi-Latn': 'Subjects [apne subjects ki list] hain.', 'gu-Latn': 'Subjects [tamara subjects ni list] chhe.' },
      table: true,
      items: { en: ['Spread the subjects across the available days, giving more time to difficult topics.', 'Include regular revision sessions.', 'Add short breaks between study sessions.', 'Leave time for practice tests before the exams.'],
        hi: ['विषयों को उपलब्ध दिनों में बाँटें, कठिन विषयों को ज़्यादा समय दें।', 'नियमित रिवीजन का समय रखें।', 'पढ़ाई के बीच छोटे ब्रेक रखें।', 'परीक्षा से पहले अभ्यास टेस्ट के लिए समय रखें।'],
        gu: ['વિષયોને ઉપલબ્ધ દિવસોમાં વહેંચો, અઘરા વિષયોને વધુ સમય આપો.', 'નિયમિત રિવિઝનનો સમય રાખો.', 'અભ્યાસની વચ્ચે નાના બ્રેક રાખો.', 'પરીક્ષા પહેલાં પ્રેક્ટિસ ટેસ્ટ માટે સમય રાખો.'],
        'hi-Latn': ['Subjects ko available dinon mein baanto, mushkil topics ko zyada time do.', 'Regular revision sessions rakho.', 'Padhai ke beech chhote breaks rakho.', 'Exams se pehle practice tests ke liye time rakho.'],
        'gu-Latn': ['Subjects ne available divaso ma vahencho, aghara topics ne vadhu samay aapo.', 'Regular revision sessions rakho.', 'Abhyas vachche nana breaks rakho.', 'Pariksha pehla practice tests mate samay rakho.'] } },
    { id: 'workout', match: /\b(workout|exercise|fitness|gym|training plan|yoga)\b|व्यायाम|કસરત|\bvyayam\b|\bkasrat\b/,
      detail: { en: 'My fitness goal and current level are [e.g. build strength, beginner].', hi: 'मेरा फिटनेस लक्ष्य और मौजूदा स्तर [जैसे ताकत बढ़ाना, शुरुआती] है।', gu: 'મારું ફિટનેસ લક્ષ્ય અને હાલનું સ્તર [જેમ કે તાકાત વધારવી, શરૂઆત કરનાર] છે.', 'hi-Latn': 'Mera fitness goal aur current level [jaise strength badhana, beginner] hai.', 'gu-Latn': 'Maru fitness goal ane current level [jem ke strength vadharvi, beginner] chhe.' },
      table: true,
      items: { en: ['A weekly schedule with workout and rest days.', 'A warm-up and cool-down for each session.', 'Exercises with sets, repetitions, or duration.', 'How to progress safely over time.'],
        hi: ['वर्कआउट और आराम के दिनों के साथ साप्ताहिक शेड्यूल।', 'हर सेशन के लिए वार्म-अप और कूल-डाउन।', 'सेट, रेपिटिशन या समय के साथ व्यायाम।', 'धीरे-धीरे सुरक्षित तरीके से आगे कैसे बढ़ें।'],
        gu: ['વર્કઆઉટ અને આરામના દિવસો સાથે સાપ્તાહિક શેડ્યૂલ.', 'દરેક સેશન માટે વોર્મ-અપ અને કૂલ-ડાઉન.', 'સેટ, રિપિટિશન અથવા સમય સાથે કસરતો.', 'ધીમે ધીમે સુરક્ષિત રીતે આગળ કેવી રીતે વધવું.'],
        'hi-Latn': ['Workout aur rest days ke saath weekly schedule.', 'Har session ke liye warm-up aur cool-down.', 'Sets, reps ya duration ke saath exercises.', 'Dheere-dheere safely progress kaise karein.'],
        'gu-Latn': ['Workout ane rest days sathe weekly schedule.', 'Dar session mate warm-up ane cool-down.', 'Sets, reps athva duration sathe exercises.', 'Dhime dhime safely progress kevi rite karvu.'] } },
    { id: 'meal', match: /\b(diet|meal|meals|nutrition|food plan)\b|आहार|भोजन|આહાર|ભોજન|\bkhana\b/,
      detail: { en: 'My goal and food preferences are [e.g. weight loss, vegetarian, allergies].', hi: 'मेरा लक्ष्य और खाने की पसंद [जैसे वज़न घटाना, शाकाहारी, एलर्जी] है।', gu: 'મારું લક્ષ્ય અને ખોરાકની પસંદગી [જેમ કે વજન ઘટાડવું, શાકાહારી, એલર્જી] છે.', 'hi-Latn': 'Mera goal aur food preferences [jaise weight loss, vegetarian, allergies] hai.', 'gu-Latn': 'Maru goal ane food preferences [jem ke weight loss, vegetarian, allergies] chhe.' },
      table: true,
      items: { en: ['Meals for each day, including snacks.', 'Approximate portion sizes.', 'Simple, easy-to-find ingredients.'] } },
    { id: 'event', match: /\b(event|party|wedding|birthday|celebration|function|conference|fest)\b/,
      detail: { en: 'The event details are [type of event, number of guests, and budget].' },
      items: { en: ['A timeline of tasks leading up to the event.', 'A checklist of everything that needs to be arranged.', 'A simple budget breakdown.', 'Ideas for the main activities.'] } },
    { id: 'routine', match: /\b(routine|daily schedule|my day|day plan|morning routine)\b|दिनचर्या|દિનચર્યા/,
      items: { en: ['A time-by-time schedule.', 'Time for breaks and meals.', 'The most important tasks placed first.'] } },
    { id: 'project', match: /\b(project|launch|roadmap|sprint|migration)\b/,
      items: { en: ['The main phases and tasks.', 'A timeline with milestones.', 'Dependencies between tasks.', 'Possible risks and how to handle them.'] } }
  ];
  const GENERIC = {
    en: ['Clear steps in a logical order.', 'A realistic timeline.', 'Anything I will need to prepare.'],
    hi: ['तार्किक क्रम में स्पष्ट कदम।', 'एक व्यावहारिक समय-सीमा।', 'जिन चीज़ों की तैयारी करनी होगी।'],
    gu: ['તાર્કિક ક્રમમાં સ્પષ્ટ પગલાં.', 'વ્યવહારુ સમયમર્યાદા.', 'જે બાબતોની તૈયારી કરવી પડશે.'],
    'hi-Latn': ['Logical order mein clear steps.', 'Ek realistic timeline.', 'Jin cheezon ki taiyari karni hogi.'],
    'gu-Latn': ['Logical order ma clear steps.', 'Ek realistic timeline.', 'Je vastuo ni taiyari karvi padse.']
  };

  function expand(s) {
    let kind = null;
    for (let i = 0; i < KINDS.length; i++) if (s.test(KINDS[i].match)) { kind = KINDS[i]; break; }
    const items = (kind && s.tr(kind.items)) || s.tr(GENERIC);
    const preface = [];
    if (s.fired('PLAN-GOAL')) preface.push(s.field('goal', 'planGoal'));
    if (kind && kind.detail && s.tr(kind.detail)) preface.push(s.tr(kind.detail));
    if (s.fired('PLAN-TIMEFRAME')) preface.push(s.field('timeframe', 'timeframe'));
    const closing = s.has('hasOutputFormat') ? null : s.tr(kind && kind.table ? L10N_TABLE : L10N_LIST);
    return {
      headline: s.headline, preface: preface, label: 'include', items: items, closing: closing,
      covers: ['PLAN-GOAL', 'PLAN-TIMEFRAME', 'PLAN-CONSTRAINTS', 'U-OUTPUT-FORMAT', 'U-TOO-SHORT'],
      notes: ['Added the parts this kind of plan needs and asked only for the details that matter most.']
    };
  }

  return { id: 'planning', label: 'Planning', categories: ['planning'], expand: expand };
});
