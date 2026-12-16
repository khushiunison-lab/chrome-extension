/*
 * Data analysis. The data and the question being asked of it come from the
 * user. When the prompt also asks for code (mixed data + coding), the steps
 * are written for a program instead of a written analysis.
 */
PromptCraft.define('improve.strategy.data_analysis', function (require) {
  'use strict';

  const ANALYSIS = {
    en: ['Summarize the key figures.', 'Identify trends, patterns, and outliers.', 'Explain what the results mean.', 'Suggest practical next steps based on the findings.'],
    hi: ['मुख्य आँकड़ों का सार दें।', 'रुझान, पैटर्न और असामान्य मान पहचानें।', 'बताएँ कि नतीजों का क्या मतलब है।', 'नतीजों के आधार पर व्यावहारिक अगले कदम सुझाएँ।'],
    gu: ['મુખ્ય આંકડાઓનો સાર આપો.', 'વલણો, પેટર્ન અને અસામાન્ય મૂલ્યો ઓળખો.', 'પરિણામોનો અર્થ સમજાવો.', 'પરિણામોના આધારે વ્યવહારુ આગળનાં પગલાં સૂચવો.'],
    'hi-Latn': ['Key figures ka summary do.', 'Trends, patterns aur outliers identify karo.', 'Results ka matlab samjhao.', 'Findings ke basis par practical next steps suggest karo.'],
    'gu-Latn': ['Key figures no summary aapo.', 'Trends, patterns ane outliers identify karo.', 'Results no arth samjavo.', 'Findings na aadhare practical next steps suggest karo.']
  };
  const CODE = {
    en: ['Load the data and check it for missing or invalid values.', 'Calculate the key summary figures.', 'Identify trends and patterns.', 'Show the results clearly, with a table or chart where useful.', 'Write clean, readable, and well-commented code.'],
    hi: ['डेटा लोड करें और खाली या गलत मानों की जाँच करें।', 'मुख्य सारांश आँकड़े निकालें।', 'रुझान और पैटर्न पहचानें।', 'नतीजे साफ़ दिखाएँ, जहाँ उपयोगी हो वहाँ टेबल या चार्ट के साथ।', 'कोड साफ़, पढ़ने में आसान और कमेंट्स के साथ हो।'],
    gu: ['ડેટા લોડ કરો અને ખાલી અથવા ખોટાં મૂલ્યો તપાસો.', 'મુખ્ય સારાંશ આંકડા કાઢો.', 'વલણો અને પેટર્ન ઓળખો.', 'પરિણામો સ્પષ્ટ બતાવો, જ્યાં ઉપયોગી હોય ત્યાં ટેબલ અથવા ચાર્ટ સાથે.', 'કોડ સ્વચ્છ, વાંચવામાં સરળ અને કમેન્ટ્સ સાથે હોય.'],
    'hi-Latn': ['Data load karo aur missing ya invalid values check karo.', 'Key summary figures nikalo.', 'Trends aur patterns identify karo.', 'Results clearly dikhao, jahan useful ho table ya chart ke saath.', 'Code clean, readable aur well-commented ho.'],
    'gu-Latn': ['Data load karo ane missing athva invalid values check karo.', 'Key summary figures kadho.', 'Trends ane patterns identify karo.', 'Results spasht batavo, jya useful hoy tya table athva chart sathe.', 'Code clean, readable ane well-commented hoy.']
  };
  const FORMAT = {
    en: 'Present the results as a short summary, with a table where useful.',
    hi: 'नतीजे छोटे सार के रूप में दें, जहाँ उपयोगी हो वहाँ टेबल के साथ।',
    gu: 'પરિણામો ટૂંકા સાર તરીકે આપો, જ્યાં ઉપયોગી હોય ત્યાં ટેબલ સાથે.',
    'hi-Latn': 'Results short summary ke roop mein do, jahan useful ho table ke saath.',
    'gu-Latn': 'Results tunka summary tarike aapo, jya useful hoy tya table sathe.'
  };

  function expand(s) {
    const code = (s.category.secondary || []).indexOf('coding') !== -1 || s.has('hasProgrammingLanguage') || s.has('hasCodeBlock');
    let headline = s.headline;
    const needsData = s.fired('DATA-DATASET') || s.fired('U-DANGLING-REFERENCE');
    if (s.en && !s.keepHeadline && needsData && !code) {
      headline = headline.replace(/^((?:please\s+)?(?:analy[sz]e|examine|study|review|evaluate|interpret))\s+(?:(?:my|our|this|the|these)\s+)?/i, '$1 the following ');
    }
    const preface = s.fired('DATA-GOAL') ? [s.field('goal', 'dataGoal')] : [];
    return {
      headline: headline, preface: preface, label: 'please',
      items: s.tr(code ? CODE : ANALYSIS),
      closing: code || s.has('hasOutputFormat') ? null : s.tr(FORMAT),
      blocks: needsData || s.attachment ? [s.material('data', 'data')] : [],
      covers: ['DATA-DATASET', 'DATA-GOAL', 'U-OUTPUT-FORMAT', 'U-TOO-SHORT', 'U-DANGLING-REFERENCE', 'CODE-REQUIREMENTS'],
      notes: [code ? 'Listed the analysis steps for the program.' : 'Listed the analysis steps from key figures to next steps.']
    };
  }

  return { id: 'data_analysis', label: 'Data analysis', categories: ['data_analysis'], expand: expand };
});
