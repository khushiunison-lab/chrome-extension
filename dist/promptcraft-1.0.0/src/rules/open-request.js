/*
 * Open-ended requests: "Tell me about dogs", "Write something about AI",
 * "Describe space", "Help me with my business", "Suggest some books", "Give me tips".
 *
 *   parse(ctx) -> { form, topic, focused, quantity, rest } | null
 *
 * `rest` is the prompt without the topic itself: in "dogs as family pets" the
 * word "family" describes the dogs, not the reader.
 *
 * They name at most a topic. The U-OPEN-* rules use this to report what is left
 * open: the goal, the part of the topic, the reader and the expected result.
 * A request that names its task ("Explain…", "Compare…", "Write a poem about…")
 * or asks a direct question is not open-ended; its category rules judge it.
 * Only what the prompt says counts, never how long it is.
 */
PromptCraft.define('openRequest', function (require) {
  'use strict';
  const t = require('textUtils');
  const L = require('lexicon');

  const LEAD = /^(?:(?:hi|hello|hey|ok|okay|so|please|kindly|now|just)(?: there)?[,! ]+|(?:can|could|would|will) you (?:please |kindly )*|i (?:want|need|would like) you to |i'd like you to )/;
  const ABOUT = '(?:about|on|regarding|related to)';
  const SOME = '(?:something|anything|everything|more|a (?:bit|little)|(?:some |any |more )*(?:info|information|details|facts|stuff|things|content|lines|words|text))';

  /* Each form captures the topic. "goal" forms do not say what kind of result is wanted. */
  const FORMS = [
    { form: 'about', re: new RegExp('^(?:write|give (?:me|us)) (?:about |around )?\\d+ (?:words|lines|sentences|paragraphs) ' + ABOUT + ' (.+)$') },
    { form: 'about', re: new RegExp('^(?:tell (?:me|us)|talk|speak|say|write|share|post)(?: (?:to |with )?(?:me|us))?(?: ' + SOME + ')? ' + ABOUT + ' (.+)$') },
    { form: 'about', re: new RegExp('^(?:give|share|provide|find|get|create|make|generate|i need|i want)(?: (?:me|us))? ' + SOME + ' ' + ABOUT + ' (.+)$') },
    { form: 'about', re: new RegExp('^i(?: would|\'d)? (?:want|need|like|wish) to (?:know|learn|understand|hear)(?: ' + SOME + ')? ' + ABOUT + ' (.+)$') },
    { form: 'about', re: new RegExp('^(?:list|name)(?: (?:me|us))? (?:some |a few )?(?:things|facts|stuff|points) ' + ABOUT + ' (.+)$') },
    { form: 'about', re: /^(?:what about|what do you know about) (.+)$/ },
    { form: 'describe', re: /^(?:describe|discuss) (?!(?:an?|this|that|these|those|it|how|why|what|when|where|your|yourself)\b)(.+)$/ },
    { form: 'help', re: /^(?:(?:help|assist)(?: (?:me|us))?|i need (?:some |your )?help) (?:with|on|in|regarding) (?!(?:this|that|it|these)\b)(.+)$/ },
    { form: 'pick', re: /^(?:suggest|recommend|give|find)(?: (?:me|us))? (?:an?|some|any|a few|(\d+))? ?(?:good |great |nice |new |interesting )?(?:books?|movies?|films?|songs?|games?|shows?|series|podcasts?|laptops?|phones?|restaurants?|places?|recipes?|gifts?|names?|courses?|apps?)\b(.*)$/, pick: true }
  ];
  /* Hindi, Gujarati and their Latin-letter forms of "tell me about X". */
  const INDIC = [
    /^(?:मुझे )?(.+?) के बारे में (?:कुछ )?(?:और )?(?:बता|जानकारी|लिख)/, /^(?:મને )?(.+?) (?:વિશે|વિષે|અંગે) (?:કંઈક |થોડી )?(?:કહો|જણાવ|માહિતી|લખ)/,
    /^(?:mujhe )?(.+?) ke ba+re (?:mein|me|mai) (?:kuch )?(?:bata|jankari|likh)/, /^(?:mane )?(.+?) (?:vishe|vise) (?:kaik |thodu )?(?:kaho|janav|mahiti|lakh)/
  ];

  /* Requests that name no topic at all. */
  const NO_SUBJECT = [
    /^write (?:about |around )?\d+ (?:words|lines|sentences|paragraphs)$/,
    /^(?:write|create|make|generate|tell (?:me|us)|say|give (?:me|us)|show (?:me|us)) (?:something|anything)(?: (?:interesting|nice|good|new|useful|cool|fun|short))?$/,
    /^(?:make|do) (?:it|this|that) (?:better|good|nice|nicer|great|cool|clearer|interesting|perfect)$/,
    /^(?:(?:give|suggest|share|offer|provide|show|i need|i want)(?: (?:me|us))?|need|want) (?:some |a few |any |\d+ )?(?:good |great |nice |useful |new )?(?:tips|ideas|advice|suggestions|recommendations|help|information|info)$/
  ];
  const EMPTY_TOPIC = /^(?:(?:stuff|things?|anything|something|everything|whatever|it|this|that|etc|and|or|other|some|random)\W*)+$/;

  /* Talk to the assistant, or a choice between options: judged by other rules. */
  const NOT_A_TOPIC = /^(?:\d|(?:yourself|you|me|myself|us|ourselves)\b)|\b(?:best|which|vs|versus)\b/;
  /* Where the topic ends and the purpose, audience or format begins. */
  const TOPIC_END = /\s*(?:[,:;(]|\b(?:for|so that|because|as an?|using|with|in (?:an? |about |the form|simple|plain|detail|short|bullet|points|english|\d+))(?=\s|$|\d)).*$/;
  /* "the history of dogs", "how dogs learn", "Japan's economy", "jazz in the 1920s" say which part. */
  const NARROWED = /\b(?:of|between|during|against|behind|that|who|how|why|when|where|whether|from|before|after|in|among|under)\b|'s\s+\S/;
  const SCOPE = ['include', 'including', 'cover', 'covering', 'focus*', 'specifically', 'especially', 'aspects', 'compare',
    'difference*', 'pros and cons', 'advantages', 'disadvantages', 'in terms of', 'such as'];

  function words(s) { return t.words(s).filter(function (w) { return L.STOPWORDS.indexOf(w) === -1; }); }

  function topicHead(topic) { return topic.replace(TOPIC_END, ''); }

  /** Does the topic say which part of the subject is meant? "Roman Empire" does not; "coffee brewing methods" does. */
  function isNarrow(topic, original) {
    const head = topicHead(topic).replace(/,? (?:and|or) other .*$/, '');   // "cats, dogs and other animals" stays broad
    if (NARROWED.test(head)) return true;
    return head.split(/\s+(?:and|or)\s+/).some(function (part) {
      const w = words(part);
      if (w.length < 3) return false;
      // A longer proper name ("World War Two") is still one broad subject.
      return !w.every(function (x) { return new RegExp('(?:^|[^\\p{L}])' + t.escapeRegExp(x.charAt(0).toUpperCase() + x.slice(1)), 'u').test(original); });
    });
  }

  function strip(sentence) {
    let s = t.prepare(sentence).replace(/[.!?।]+$/, '').trim();
    for (let i = 0; i < 4 && LEAD.test(s); i++) s = s.replace(LEAD, '');
    return s.replace(/,?\s+(?:please|thanks|thank you)$/, '');
  }

  function match(s) {
    for (let i = 0; i < FORMS.length; i++) {
      const m = FORMS[i].re.exec(s);
      if (!m) continue;
      const topic = m[m.length - 1].trim();
      if (NOT_A_TOPIC.test(topic)) return null;
      if (!FORMS[i].pick && EMPTY_TOPIC.test(topic)) return { form: 'empty', topic: '' };
      if (FORMS[i].form === 'help' && /^\w+ing (?:an?|the|my|our|this|that|for|out|up|to)\b/.test(topic)) return null;   // "help me with planning a party" names the task
      return { form: FORMS[i].form, topic: topic, quantity: FORMS[i].pick && Boolean(m[1]) };
    }
    for (let i = 0; i < INDIC_FOLDED.length; i++) {
      const m = INDIC_FOLDED[i].exec(s);
      if (m) return { form: 'indic', topic: m[1] };
    }
    return NO_SUBJECT.some(function (re) { return re.test(s); }) ? { form: 'empty', topic: '' } : null;
  }
  const INDIC_FOLDED = INDIC.map(function (re) { return new RegExp(t.prepare(re.source.replace(/\\/g, '\u0000')).replace(/\u0000/g, '\\')); });

  function compute(ctx) {
    const f = ctx.features;
    if (f.isEmpty) return null;
    let found = null;
    const sentences = t.sentences(ctx.text);
    for (let i = 0; i < sentences.length; i++) {
      const s = strip(sentences[i]);
      const m = match(s);
      if (m) {
        if (!found) { found = m; found.original = sentences[i]; }
      } else if (t.hasAnyTerm(s, L.ACTION_VERBS) || /[?？]$/.test(sentences[i])) {
        return null;   // another sentence states a task or a question
      }
    }
    if (!found) return null;
    // "Help me with this: …" and "Make it better: …" carry the material to work on.
    if (f.hasAttachedContent && (found.form === 'help' || found.form === 'empty')) return null;
    // "Write something. The topic is dogs."
    if (found.form === 'empty' && sentences.length > 1 && ctx.contentWords(L.VAGUE).length > 0) return null;

    const listed = found.form === 'pick' ? words(found.topic).length > 0
      : found.form === 'indic' ? /(?:^|\s)(?:का|की|के|ના|ની|નો|નું|ka|ki|ke|na|ni|no|nu)\s/.test(found.topic) : isNarrow(found.topic, found.original);
    const focused = found.form !== 'empty' && (listed || f.hasList || f.mentionsExamples || ctx.has(SCOPE) || (f.hasAttachedContent && f.attachedKind === 'after-colon'));
    // "Describe the causes of World War I" already says exactly what to describe.
    if (found.form === 'describe' && focused) return null;
    return { form: found.form, topic: found.topic, focused: focused, quantity: Boolean(found.quantity),
      rest: ctx.prepared.replace(topicHead(found.topic), ' ') };
  }

  const cache = new WeakMap();   // one context is read by several rules
  function parse(ctx) {
    if (!cache.has(ctx)) cache.set(ctx, compute(ctx));
    return cache.get(ctx);
  }

  return { parse: parse };
});
