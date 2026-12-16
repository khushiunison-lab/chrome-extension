/*
 * Email writing. The purpose of the email decides what it must contain
 * (a job application introduces qualifications, a leave request states the
 * dates, a complaint states the expected resolution). Missing personal
 * details (dates, recipient, purpose) become placeholders; they are never
 * invented.
 */
PromptCraft.define('improve.strategy.email', function (require) {
  'use strict';
  const K = require('improveKit');

  const CLOSING = {
    en: 'Keep the email concise and easy to understand.',
    hi: 'ईमेल संक्षिप्त और समझने में आसान रखें।',
    gu: 'ઈમેલ ટૂંકો અને સમજવામાં સરળ રાખો.',
    'hi-Latn': 'Email short aur samajhne mein aasaan rakho.',
    'gu-Latn': 'Email tunko ane samajva ma saral rakho.'
  };

  /* A new email also needs a subject line; a reply keeps the one it has. */
  const CLOSING_NEW = {
    en: 'Include a suitable subject line, and keep the email concise and easy to understand.',
    hi: 'एक उपयुक्त विषय पंक्ति दें और ईमेल संक्षिप्त और समझने में आसान रखें।',
    gu: 'યોગ્ય વિષય પંક્તિ આપો અને ઈમેલ ટૂંકો અને સમજવામાં સરળ રાખો.',
    'hi-Latn': 'Ek suitable subject line do aur email short aur samajhne mein aasaan rakho.',
    'gu-Latn': 'Yogya subject line aapo ane email tunko ane samajva ma saral rakho.'
  };

  const TONE_ITEM = {
    en: 'Use a polite and professional tone.',
    hi: 'विनम्र और पेशेवर भाषा का उपयोग करें।',
    gu: 'નમ્ર અને વ્યાવસાયિક ભાષાનો ઉપયોગ કરો.',
    'hi-Latn': 'Polite aur professional tone use karo.',
    'gu-Latn': 'Polite ane professional tone vapro.'
  };

  const TYPES = [
    {
      id: 'job application', match: /\b(job|jobs|job application|apply|applying|application for|internship|vacancy|position)\b|नौकरी|નોકરી|\bnaukri|\bnokri/,
      words: ['job', 'jobs', 'application', 'apply', 'applying'],
      items: {
        en: ['Clearly express interest in the job opportunity.', "Briefly introduce the applicant's qualifications.", 'Mention relevant skills.', 'End with a professional closing.'],
        hi: ['नौकरी के अवसर में अपनी रुचि साफ़ तौर पर बताएँ।', 'आवेदक की योग्यताओं का संक्षिप्त परिचय दें।', 'संबंधित कौशल का उल्लेख करें।', 'पेशेवर तरीके से ईमेल समाप्त करें।'],
        gu: ['નોકરીની તકમાં તમારો રસ સ્પષ્ટ રીતે જણાવો.', 'અરજદારની લાયકાતનો ટૂંકો પરિચય આપો.', 'સંબંધિત કુશળતાનો ઉલ્લેખ કરો.', 'વ્યાવસાયિક રીતે ઈમેલ પૂરો કરો.'],
        'hi-Latn': ['Job opportunity mein apni interest clearly batao.', 'Applicant ki qualifications ka short introduction do.', 'Relevant skills mention karo.', 'Professional closing ke saath khatam karo.'],
        'gu-Latn': ['Job opportunity ma tamaro ras spasht rite jaNavo.', 'Applicant ni qualifications no tunko parichay aapo.', 'Relevant skills mention karo.', 'Professional closing sathe puru karo.']
      }
    },
    {
      id: 'leave request', match: /\b(leave|day off|days off|time off|holiday request|sick leave)\b|छुट्टी|રજા|\bchhutti|\bchutti|\brajaa?\b/,
      words: ['leave', 'request'],
      items: {
        en: function (s) {
          return [s.has('hasTimeframe') ? 'Clearly state the dates of the leave.' : 'Clearly state the dates of the leave: [dates].',
            'Briefly mention the reason for the leave.', 'Mention how urgent work will be handled while you are away.', 'End with a professional closing.'];
        },
        hi: ['छुट्टी की तारीखें साफ़ लिखें: [तारीखें]।', 'छुट्टी का कारण संक्षेप में बताएँ।', 'बताएँ कि आपकी गैरमौजूदगी में ज़रूरी काम कैसे संभाला जाएगा।', 'पेशेवर तरीके से ईमेल समाप्त करें।'],
        gu: ['રજાની તારીખો સ્પષ્ટ લખો: [તારીખો].', 'રજાનું કારણ ટૂંકમાં જણાવો.', 'તમારી ગેરહાજરીમાં જરૂરી કામ કેવી રીતે સંભાળાશે તે જણાવો.', 'વ્યાવસાયિક રીતે ઈમેલ પૂરો કરો.'],
        'hi-Latn': ['Leave ki dates clearly likho: [dates].', 'Leave ka reason short mein batao.', 'Batao ki aapke na hone par urgent kaam kaise handle hoga.', 'Professional closing ke saath khatam karo.'],
        'gu-Latn': ['Raja ni tarikh spasht lakho: [dates].', 'Raja nu karan tunkma jaNavo.', 'Tamari gerhajri ma urgent kaam kevi rite handle thase te jaNavo.', 'Professional closing sathe puru karo.']
      }
    },
    {
      id: 'resignation', match: /\bresign(ation|ing)?\b/, words: ['resignation', 'resign', 'resigning'],
      items: {
        en: function (s) {
          return [s.has('hasTimeframe') ? 'Clearly state that you are resigning and your last working day.' : 'Clearly state that you are resigning and your last working day: [date].',
            'Thank the employer for the opportunity.', 'Offer to help with the handover.', 'End with a professional closing.'];
        }
      }
    },
    {
      id: 'complaint', about: ' about [the problem]', match: /\bcomplain(t|ts|ing)?\b/, words: ['complaint', 'complain', 'complaining'], tone: 'Use a polite but firm tone.',
      items: { en: ['Clearly say what went wrong.', 'Include relevant details such as dates, order numbers, or reference numbers.', 'State the resolution you expect.', 'End with a professional closing.'] }
    },
    {
      id: 'follow-up', about: ' about [what you are following up on]', match: /\bfollow[- ]?up\b/, words: ['follow', 'follow-up'],
      items: { en: ['Briefly remind the recipient of the earlier conversation or request.', 'Clearly state what you are following up on.', 'End with a clear next step and a professional closing.'] }
    },
    {
      id: 'thank you', about: ' for [what you are thankful for]', match: /\b(thank|thanks|thank-you|gratitude)\b/, words: ['thank', 'thanks', 'thank-you', 'you'], tone: 'Use a warm and sincere tone.',
      items: { en: ['Clearly say what you are thankful for.', 'Mention the positive difference it made.', 'End with a friendly closing.'] }
    },
    {
      id: 'apology', about: ' for [what happened]', match: /\b(apology|apologise|apologize|apologizing|sorry)\b/, words: ['apology', 'apologise', 'apologize', 'sorry'], tone: 'Use a sincere and respectful tone.',
      items: { en: ['Acknowledge the mistake clearly.', 'Briefly explain how it will be fixed or avoided in future.', 'End with a polite closing.'] }
    },
    {
      id: 'meeting request', about: ' about [the meeting topic]', match: /\bmeeting\b/, words: ['meeting', 'request'],
      items: { en: ['State the purpose of the meeting.', 'Suggest a date and time: [preferred date and time].', 'Ask the recipient to confirm.', 'End with a professional closing.'] }
    },
    {
      id: 'inquiry', about: ' about [what you want to know]', match: /\b(enquiry|inquiry|enquire|inquire|asking about)\b/, words: ['enquiry', 'inquiry', 'enquire', 'inquire'],
      items: { en: ['Clearly state what information you need.', 'Give any relevant background briefly.', 'End with a professional closing.'] }
    }
  ];

  const GENERIC = {
    en: ['State the purpose clearly in the opening lines.', 'Include the relevant details.', 'End with a clear request or next step and a professional closing.'],
    hi: ['शुरुआती पंक्तियों में ही उद्देश्य साफ़ बताएँ।', 'ज़रूरी विवरण शामिल करें।', 'एक स्पष्ट अनुरोध या अगले कदम और पेशेवर समापन के साथ खत्म करें।'],
    gu: ['શરૂઆતની લીટીઓમાં જ હેતુ સ્પષ્ટ જણાવો.', 'જરૂરી વિગતો સામેલ કરો.', 'સ્પષ્ટ વિનંતી અથવા આગળના પગલા અને વ્યાવસાયિક સમાપન સાથે પૂરો કરો.'],
    'hi-Latn': ['Shuru ki lines mein hi purpose clearly batao.', 'Zaroori details shamil karo.', 'Clear request ya next step aur professional closing ke saath khatam karo.'],
    'gu-Latn': ['Sharuaat ni lines ma j hetu spasht jaNavo.', 'Jaruri details saamel karo.', 'Clear request athva next step ane professional closing sathe puru karo.']
  };

  const REPLY = {
    en: ['Respond to each point in the email.', 'Keep the reply clear and to the point.', 'End with an appropriate closing.'],
    hi: ['ईमेल के हर बिंदु का जवाब दें।', 'जवाब साफ़ और मुद्दे पर रखें।', 'उचित समापन के साथ खत्म करें।'],
    gu: ['ઈમેલના દરેક મુદ્દાનો જવાબ આપો.', 'જવાબ સ્પષ્ટ અને મુદ્દાસર રાખો.', 'યોગ્ય સમાપન સાથે પૂરો કરો.'],
    'hi-Latn': ['Email ke har point ka jawab do.', 'Reply clear aur to the point rakho.', 'Sahi closing ke saath khatam karo.'],
    'gu-Latn': ['Email na dar mudda no jawab aapo.', 'Reply clear ane to the point rakho.', 'Yogya closing sathe puru karo.']
  };

  const EMAIL_WORDS = ['email', 'e-mail', 'mail', 'emails'];
  const ARTICLE_EMAIL = /^((?:please\s+)?(?:write|draft|compose|create|prepare)(?:\s+me)?)\s+(?:a|an)\s+(e-?mail)\b/i;
  // "Write a complaint email" / "write an email for job": the task names only the type of email.
  const TYPE_EMAIL = /^((?:please\s+)?(?:write|draft|compose|create|prepare)(?:\s+me)?)\s+(?:a|an)\s+(?:[\w-]+\s+){0,3}?e-?mail\b/i;

  function typeOf(s) {
    for (let i = 0; i < TYPES.length; i++) if (s.test(TYPES[i].match)) return TYPES[i];
    return null;
  }

  function itemsFor(type, s) {
    const b = type ? type.items : null;
    const v = b ? b[s.lang] : null;
    if (v) return typeof v === 'function' ? v(s) : v.slice();
    return s.tr(GENERIC).slice();
  }

  function expand(s) {
    const covers = ['EMAIL-TONE', 'U-TOO-SHORT'];
    const notes = [];
    const blocks = [];
    const reply = s.fired('EMAIL-REPLY-SOURCE') || /^(?:please\s+)?(?:reply|respond|answer)\b/.test(s.instructionPrepared);
    const type = reply ? null : typeOf(s);
    const toneGiven = s.has('hasTone') || s.terms(['polite', 'politely', 'formal', 'formally', 'friendly', 'casual', 'casually', 'professionally', 'warm', 'firm', 'विनम्र*', 'नम्र*', 'નમ્ર*', 'vinamra']);
    let headline = s.headline;
    let items;

    if (reply) {
      items = s.tr(REPLY).slice();
      if (s.en && !s.keepHeadline && !s.attachment) headline = headline.replace(/\b(this|that|the|my)\s+(e-?mail|message)\b/i, 'the following $2');
      blocks.push(s.material('email', 'receivedEmail'));
      covers.push('EMAIL-REPLY-SOURCE', 'EMAIL-PURPOSE', 'EMAIL-RECIPIENT', 'U-DANGLING-REFERENCE');
    } else {
      items = itemsFor(type, s);
      if (s.en && !s.keepHeadline) {
        const typeOnly = type && K.contentWords(s.instruction).every(function (w) {
          return EMAIL_WORDS.indexOf(w) !== -1 || type.words.indexOf(w) !== -1;
        });
        if (typeOnly && TYPE_EMAIL.test(headline)) {
          const verb = headline.match(TYPE_EMAIL)[1];
          headline = verb.charAt(0).toUpperCase() + verb.slice(1) + ' ' + (toneGiven ? 'a' : 'a professional') + ' ' + type.id + ' email' + (type.about || '') + '.';
          notes.push('Named the type of email: ' + type.id + '.');
        } else if (!toneGiven && ARTICLE_EMAIL.test(headline)) {
          headline = headline.replace(ARTICLE_EMAIL, '$1 a professional $2');
        }
        if (s.fired('EMAIL-PURPOSE')) {
          const to = s.fired('EMAIL-RECIPIENT') ? ' to ' + s.ph('recipient') : '';
          headline = K.appendPhrase(headline, to + ' about ' + s.ph('emailPurpose'), 'en');
          covers.push('EMAIL-PURPOSE', 'EMAIL-RECIPIENT');
        }
      }
      if (type) covers.push('EMAIL-RECIPIENT');
    }

    if (!toneGiven) {
      const tone = type && type.tone && s.en ? type.tone : s.tr(TONE_ITEM);
      items.unshift(tone);
      notes.push('Added a suitable tone because none was given.');
    }

    return {
      headline: headline,
      label: 'requirements',
      items: items,
      closing: s.tr(reply ? CLOSING : CLOSING_NEW),
      blocks: blocks,
      covers: covers,
      notes: notes
    };
  }

  return { id: 'email', label: 'Email writing', categories: ['email'], expand: expand };
});
