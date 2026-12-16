/*
 * Vague requests (English): "Write something about AI", "Write about dogs",
 * "Tell me about climate change", "Write something", "Explain this",
 * "Make it better".
 *
 * The vague wording is replaced with a clear task about the user's own topic,
 * plus the points to cover and how to present them, using safe defaults
 * (a beginner audience, simple English) that are reported in the changes.
 * Nothing about the user's needs is invented: a missing topic or missing text
 * becomes a [placeholder]. The topic is kept exactly as written.
 *
 * Only short, clearly vague requests are claimed; anything more specific is
 * left to its category's strategy ("Explain blockchain" stays with education,
 * "Write an essay about dogs" with writing).
 */
PromptCraft.define('improve.strategy.vague_request', function (require) {
  'use strict';
  const K = require('improveKit');
  const t = require('textUtils');
  const education = require('improve.strategy.education');

  /* Filler that says "some content" without saying what. */
  const FILLER = '(?:something|anything|some(?:thing)?\\s+(?:short|interesting|nice|good|useful|simple)|' +
    'a\\s+(?:bit|little|few\\s+(?:lines|words|things))|some\\s+(?:lines|words|content|text|stuff|info|information|details|facts)|' +
    '(?:some\\s+)?(?:info|information|details)|more)';
  const ABOUT = '(?:about|on|regarding|related\\s+to)';
  const FORMS = [
    // "write something about X", "write about X", "create some content on X"
    { kind: 'write', re: new RegExp('^(write|create|make|prepare|compose|generate)\\s+(?:(' + FILLER + ')\\s+)?' + ABOUT + '\\s+(.+)$', 'i'),
      needsFiller: function (m) { return m[1].toLowerCase() !== 'write'; } },
    // "write something", "create anything"
    { kind: 'write', re: /^(write|create|make|generate)\s+(something|anything)(?:\s+(?:interesting|nice|good))?$/i, noTopic: true },
    // "tell me (something) about X", "talk about X", "give me some info on X"
    { kind: 'tell', re: new RegExp('^(tell\\s+(?:me|us)|say|talk|share|give\\s+(?:me|us))\\s+(?:(' + FILLER + ')\\s+)?' + ABOUT + '\\s+(.+)$', 'i'),
      needsFiller: function (m) { return /^(say|share|give)/i.test(m[1]); } },
    // "tell me something", "say something interesting"
    { kind: 'tell', re: /^(tell\s+(?:me|us)|say)\s+(something|anything)(?:\s+(?:interesting|new|useful))?$/i, noTopic: true },
    // "explain this", "describe that concept": nothing says what "this" is
    { kind: 'explain', re: /^(explain|describe)\s+(?:this|that|it|these|those|something|anything)(?:\s+(concept|topic|idea|thing|term|word|process))?$/i, noTopic: true },
    // "make it better", "improve this", "polish it"
    { kind: 'better', re: /^(?:make\s+(?:it|this|that)\s+(?:better|good|nicer|great|clearer|more\s+[a-z]+)|(?:improve|polish|rewrite|enhance)\s+(?:it|this|that)(?:\s+(?:better|more))?)$/i, noTopic: true }
  ];

  /* A "topic" made only of filler is no topic. */
  const EMPTY_TOPIC = /^(?:(?:stuff|things|anything|something|everything|whatever|it|this|that|etc\.?|and|or|other|some|random)\s*)+$/i;
  const TRAILING_FILLER = /(?:,?\s+(?:etc\.?|and\s+stuff|and\s+things|or\s+something|or\s+whatever|and\s+so\s+on))+$/i;
  const PERSONAL = /^(?:my|our|your)\b/i;
  /* Not a vague topic request: "about 300 words on …" is a length, "about yourself" is
     a question to the assistant, "the best laptop" is a recommendation (general questions). */
  const NOT_A_TOPIC = /^(?:\d|(?:yourself|you|me|myself|us|ourselves)$)|\b(?:best|top \d+|which|recommend\w*|vs\.?|versus)\b/i;
  /* "AI for my class presentation": the topic is "AI", the rest is kept as written. */
  const QUALIFIER = /\s+(?:for|to|in|with|using|so that|because|as)\s+/i;
  /* Exact abbreviations, shown in full the first time ("AI" → "Artificial Intelligence (AI)"). */
  const LONG_FORM = { ai: 'Artificial Intelligence (AI)', ml: 'Machine Learning (ML)', iot: 'the Internet of Things (IoT)',
    nlp: 'Natural Language Processing (NLP)', vr: 'Virtual Reality (VR)', ar: 'Augmented Reality (AR)',
    llm: 'Large Language Models (LLMs)', llms: 'Large Language Models (LLMs)' };
  const ADVANCED = ['advanced', 'expert', 'in-depth', 'in depth', 'detailed', 'technical', 'professional', 'phd', 'graduate'];

  /** The vague request in the first sentence, or null. */
  function parse(s) {
    if (!s.en || s.attachment) return null;
    const sentences = t.sentences(s.instruction);
    if (!sentences.length || sentences.length > 2) return null;
    const task = K.englishTask(sentences[0]);
    const body = (task.verb + ' ' + task.rest).trim().replace(/\s+/g, ' ');
    for (let i = 0; i < FORMS.length; i++) {
      const f = FORMS[i];
      const m = body.match(f.re);
      if (!m) continue;
      if (f.needsFiller && f.needsFiller(m) && !m[2]) continue;
      const raw = f.noTopic ? '' : m[3];
      if (raw && NOT_A_TOPIC.test(raw.trim())) return null;
      let topic = raw.replace(/[?.!,;:]+$/, '').trim();
      const filler = TRAILING_FILLER.exec(topic);
      let dropped = filler ? filler[0] : '';   // "dogs and stuff" → "dogs"
      topic = topic.replace(TRAILING_FILLER, '').trim();
      if (EMPTY_TOPIC.test(topic)) { dropped += ' ' + topic; topic = ''; }   // "stuff etc" is no topic
      return {
        kind: f.kind, topic: topic, personal: PERSONAL.test(topic), noun: f.kind === 'explain' ? (m[2] || '') : '',
        vague: topic ? body.slice(0, body.length - raw.length).trim() : body,
        dropped: dropped,
        rest: sentences.slice(1).join(' ').trim()
      };
    }
    return null;
  }

  function claim(s) { return Boolean(parse(s)); }

  /** "climate change" stays as written; a known abbreviation alone gets its full name. */
  function shown(topic) {
    const key = topic.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(LONG_FORM, key)) return LONG_FORM[key];
    const d = K.display(topic);
    return d !== topic ? d : K.displayIn(topic);
  }

  function pointsFor(s, topic) {
    const kind = education.kindOf(s);
    if (kind === 'technology' || kind === 'process' || kind === 'event') return education.KINDS[kind].en(K.display(topic));
    return ['A short overview of ' + topic + '.', 'The most important facts and ideas.', 'Real-life examples.', 'Why it matters.'];
  }

  function expand(s) {
    const p = parse(s);
    if (!p) return null;
    const advanced = s.terms(ADVANCED);
    const beginner = !advanced && !s.has('hasAudience') && !s.has('hasLevel');
    const simple = !advanced && !s.has('hasLevel') && !s.has('responseLanguageSpecified');
    const headings = !s.has('hasOutputFormat');
    const concise = !s.has('hasLength');
    const preface = p.rest ? [p.rest] : [];
    const notes = ['Replaced the vague request ("' + p.vague + '") with a clear task.'];
    const blocks = [];
    const topicPh = s.ph('topic');
    let headline, label = 'include', items, closing;

    if (p.kind === 'better') {
      headline = 'Improve the following text.';
      blocks.push(s.field('text', '[paste the text to improve, or write "your previous answer"]'));
      label = 'please';
      items = ['Fix grammar, spelling and punctuation.', 'Make it clearer and easier to read.',
        'Keep the original meaning and tone.', 'Briefly list the main changes you made.'];
      notes.push('Added a placeholder for the text to improve, since none was included.');
    } else if (p.kind === 'explain') {
      const noun = p.noun ? p.noun.toLowerCase() : 'topic or text';
      headline = 'Explain [the ' + noun + ' you want explained]' + (simple ? ' in simple English' : '') + (beginner ? ' for a beginner' : '') + '.';
      items = ['A short definition or summary.', 'How it works, step by step.', 'Real-life examples.', 'Why it matters.'];
      notes.push('Added a placeholder for what to explain, since the prompt does not say.');
    } else if (p.personal && p.kind === 'write') {
      headline = 'Write a short, engaging piece about ' + p.topic + '.';
      items = ['A clear opening.', 'The key details: [the details you want included].', 'A short closing.'];
      closing = 'Use a warm, natural tone.';
      notes.push('Added a placeholder for the details only you know.');
    } else {
      const head = p.topic.split(QUALIFIER)[0];
      const T = p.topic ? shown(head) + p.topic.slice(head.length) : topicPh;
      if (p.kind === 'write') {
        headline = 'Write a clear' + (beginner ? ' and beginner-friendly' : '') + ' introduction to ' + T + '.';
      } else {
        headline = 'Explain ' + T + (simple ? ' in simple English' : '') + (beginner ? ' for a beginner' : '') + '.';
      }
      items = p.topic ? pointsFor(s, head) :
        ['A short overview of the topic.', 'The most important facts and ideas.', 'Real-life examples.', 'Why it matters.'];
      if (!p.topic) notes.push('Added a [topic] placeholder, since the prompt does not name one.');
    }
    if (p.kind !== 'better' && !closing) {
      const use = [simple ? 'simple English' : 'clear explanations', 'practical examples'].concat(headings && p.kind === 'write' ? ['clear headings'] : []);
      closing = 'Use ' + (use.length > 2 ? use.slice(0, -1).join(', ') + ', and ' + use[use.length - 1] : use.join(' and ')) + '.' +
        (concise ? (p.kind === 'write' ? ' Keep it concise and easy to understand.' : ' Keep the answer concise and easy to understand.') : '');
    }
    if (beginner && p.kind !== 'better' && !p.personal) notes.push('Assumed a beginner audience because none was given; change it if needed.');
    notes.push('Added the main points to cover and how to present them.');

    // Asked to keep the user's own sentence (it would otherwise lose a word): keep it.
    if (s.keepHeadline) headline = s.headline;
    return {
      headline: headline, preface: preface, label: label, items: items, closing: closing, blocks: blocks,
      covers: ['U-VAGUE-TERMS', 'U-TOO-SHORT', 'U-DANGLING-REFERENCE', 'EDU-AUDIENCE', 'EDU-SCOPE', 'GEN-CRITERIA'],
      // Words of the vague request itself ("give me some info on", "stuff", "etc.")
      // are replaced on purpose; every word of the topic is kept.
      replaces: K.contentWords(p.vague + ' ' + p.dropped),
      notes: notes
    };
  }

  return { id: 'vague_request', label: 'Vague requests', categories: [], claim: claim, expand: expand, rewritesVague: true, parse: parse };
});
