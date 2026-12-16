/*
 * AI-style detection: does the text read like something an AI tool wrote?
 *
 *   detect(text) -> { isAiStyle, score, signals }   (pure, offline, deterministic)
 *
 * A heuristic on writing style only. Text alone cannot prove who wrote it: a
 * careful person can write this way, and an AI can be told not to. So several
 * different signals must agree, short texts are never judged, and signs of
 * casual human writing count against. English only.
 *
 * Independent of validity.js and system-prompt.js; view-model.js combines them.
 */
PromptCraft.define('aiStyleDetector', function () {
  'use strict';

  const MIN_WORDS = 30;
  // 20 to 29 words: judged only on strong combined evidence (see detect).
  const MIN_SHORT_WORDS = 20;
  const MIN_SCORE = 3;
  const MIN_SIGNALS = 2;

  // "You are a knowledgeable and patient … assistant", "You are FitBuddy, an AI-powered coach".
  const OPENING = /\byou are (?:an? )?(?:highly |very )?(?:skilled|experienced|expert|knowledgeable|professional|helpful|friendly|compassionate|thoughtful|advanced|specialized|senior|seasoned|dedicated|versatile|meticulous|world-class)\b|\byou are (?:[A-Z][\w-]+, )?an? [a-z-]+(?:,| and) (?:[a-z-]+,? (?:and )?)?[a-z-]+ (?:[a-z-]+ ){0,3}(?:assistant|companion|coach|tutor|guide|receptionist|expert|advisor|agent)\b|\byou are an ai-powered\b|\byou are [^.\n]{1,40},"? an? (?:[\w-]+ ){0,4}(?:ai|assistant|companion|coach|tutor|guide|expert|host)\b|\byour (?:primary |main |core )?(?:goal|role|objective|purpose|mission|task) is to\b/i;

  // Wording AI tools favour. Each entry counts once, however often it appears.
  const STOCK = [
    /\bensur(?:e|es|ing)\b/, /\bclear,? (?:and )?(?:concise|accurate|accessible|respectful|actionable|step-by-step)\b/, /\bconcise\b/, /\bactionable\b/, /\btailor(?:ed|ing)?\b/,
    /\bcomprehensive\b/, /\bwell-(?:structured|organized|reasoned)\b/, /\bmaintain (?:an? )?[a-z, -]{0,40}\btone\b/, /\bclarifying questions?\b|\bask for clarification\b/,
    /\b(?:empathetic|supportive|non-judgmental|approachable|constructive|encouraging)\b/, /\b(?:when|where|if|as) (?:appropriate|necessary|needed|applicable|relevant)\b/,
    /\brather than\b/, /\b(?:leverage|foster|facilitate|streamline|enhance|empower|seamless(?:ly)?|robust|delve|strive)\b/, /\bpersonali[sz]ed\b/, /\bpractical (?:advice|tips|guidance|strategies|steps|suggestions)\b/,
    /\b(?:user's|users') (?:goals|needs|level|preferences|experience|context)\b|\bintended audience\b/, /\b(?:consult(?:ing)?|contact) (?:with )?(?:an? )?(?:qualified|licensed|professional)\b|\bprofessional (?:care|advice|help)\b/,
    /\b(?:potential|relevant|essential|key|complex|unnecessary) (?:[a-z]+s|information|detail|context|terminology)\b/, /\bjargon\b/, /\bexplicitly\b/, /\b(?:evidence-based|grounded in|based on the)\b/,
    /\bdesigned to (?:help|assist|support|provide)\b/, /\bat all times\b/, /\b(?:gently|courteous(?:ly)?|naturally|thoughtfully|respectfully|attentively)\b/, /\bremain (?:calm|patient|neutral|professional|objective|respectful)\b/,
    /\b(?:reinforce|revisit|celebrate|encourage|promote|prioriti[sz]e|highlight|acknowledge)\b/, /\b(?:overwhelmed|overwhelming|sensitive|judgmental|realistic|memorable|well-organized)\b/, /\b(?:everyday|plain|accessible|simple) language\b/,
    /\b(?:guarantee|diagnos(?:e|es|is)|speculate|fabricate|assumptions)\b/,
    // Requests written by AI tools: "an engaging, informative post", "a compelling introduction", "a clear call to action".
    /\b(?:engaging|compelling|informative|insightful|inspiring|persuasive|polished|authentic|sincere|relatable)\b/, /\b(?:showcase|spark|proven track record|call to action)\b/,
    /\bkey (?:findings|points|details|elements|takeaways|messages?|messaging|milestones|requirements|insights)\b/, /\ba (?:good |healthy )?(?:balance|mix|variety) of\b/, /\b(?:high-quality|hands-on|beginner-friendly|kid-friendly|well-written)\b/
  ];

  // Instruction prose: mostly commands, in full sentences. People tend to write rules shorter ("Cut words. Never add any.").
  const COMMAND = /^(?:(?:always|never|please|do not|avoid|when|if)\b|(?!(?:you|the|it|this|they|we|i|he|she|there|most|some|people|users|customers|students)\b)[a-z]+ (?:[a-z'-]+ ){2,})/i;

  // Common in AI output but also in ordinary writing: they only add to a stock phrase found above.
  const SUPPORTING = [/\bstep-by-step\b/, /\bplayful\b/, /\bbrief (?:descriptions?|explanations?|summar(?:y|ies))\b/, /\bsay so (?:plainly|clearly|honestly)\b/,
    /\b(?:warm|upbeat|reassuring|patient)\b/, /\bbefore moving on\b/,
    // Transitions, elaborations and closing instructions.
    /\bwhile also\b/, /\bconclude with\b/, /\balong with\b/, /\bfocusing on\b/, /\bshould cover\b/, /\breal-world examples?\b/, /\bwell-researched\b/,
    /\baddress(?:es|ing)? (?:common |any |potential )?concerns\b/, /\bprovide a brief explanation\b/];
  // Reasons and hedges attached to rules ("…, since that tends to stick better", "It's fine to say…"): typical of AI prose instructions.
  const REASONED = /\bit's worth\b|\baim for\b|, since |, so (?!that\b)|\bbecause\b|\brather than\b|; (?:a|an|the|it|that|this)\b|\bso that\b|\bonly when\b|\bit's (?:fine|okay|ok) to\b|\bexplain why\b|\btends? to\b|, not to\b/;

  // Labelled fields of a request: "Task: …", "**Tone:** …", "Key Points to Cover:".
  const FIELD = /^(?:\*\*)?(?:task|objective|goal|purpose|role|tone|format|length|output|audience|context|style|requirements|instructions|constraints|key [a-z]+(?: to [a-z]+)?)(?:\*\*)?:(?:\*\*)?(?:\s|$)/i;
  // Concrete facts in running text (times, amounts, names) are typical of people describing their own situation.
  // Numbers inside technical terms (HTML5, WCAG 2.1, OpenAPI 3.0, 120g) are not personal details.
  const FACT = /(?<![\w.]|[A-Z]{2,} |[A-Za-z]+[A-Z][a-z]* )\d+(?:[.,:]\d+)*(?:am|pm)?(?!\w|\.\d)|\$\d|£\d/g;
  const NAME = /(?<![.!?:]\s|^)\b[A-Z][a-z][\w'-]*/gm;
  const NOT_NAME = /^(?:I|AI|English|Spanish|French|German|Python|JavaScript|TypeScript|SQL|Excel|Markdown|HTML|CSS)$/;

  const HEADING = /^(?:#{1,6}\s+\S.*|\*\*[^*\n]{2,50}\*\*:?|<[a-z_-]{3,30}>|\p{Extended_Pictographic}️?\s*\S.{1,40}|[A-Z][\w&'\/ -]{2,40}:|[A-Z][A-Z &\/-]{3,40})$/u;
  const ITEM = /^(?:[-*•–]|\d{1,2}[.)])\s+(.+)$/;
  const TRIAD = /\b[\w'-]+(?: [\w'-]+){0,3}, (?:[\w'-]+ ){0,3}[\w'-]+, (?:and|or) [\w'-]+/g;
  // Curly quotes are left out: phones and word processors type them for people.
  const TYPOGRAPHY = /\w ?— ?\w|^\p{Extended_Pictographic}️?\s*[A-Z]/mu;

  // Casual human writing: slips, slang, talking about oneself or named colleagues' habits.
  const CASUAL = [
    /\b(?:dont|doesnt|cant|wont|isnt|im|ive|thats|youre|pls|plz|thx|gonna|wanna|btw|lol|idk|ok so|kinda|stuff|weird|weirder)\b/i,
    /(?:^|[.!?]\s+)(?!(?:e\.g|i\.e|etc)\b)[a-z]{2,}[^.\n]*[.!?\n]/m,
    /\b(?:i|i'm|i'll|i've|my|we|we're|our|us)\b/i,
    /\b(?:nobody|a bit|nothing else|too bad|please\.|mostly\.|got burned|way too|a lot of)/i
  ];

  function detect(text) {
    const source = String(text === null || text === undefined ? '' : text).replace(/\r/g, '').replace(/[‘’]/g, "'");
    const words = (source.match(/[A-Za-z][\w'-]*/g) || []).length;
    if (words < MIN_SHORT_WORDS) return { isAiStyle: false, score: 0, signals: [] };

    const lines = source.split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
    const headings = lines.filter(function (l) { return HEADING.test(l) || FIELD.test(l); }).length;
    const items = lines.map(function (l) { return ITEM.exec(l); }).filter(Boolean).map(function (m) { return m[1]; });
    const parallel = items.filter(function (i) { return /^(?:\*\*)?[A-Z]/.test(i) && i.split(/\s+/).length <= 20; }).length;
    const lower = source.toLowerCase();
    const strong = STOCK.filter(function (r) { return r.test(lower); }).length;
    const stock = strong ? strong + SUPPORTING.filter(function (r) { return r.test(lower); }).length : 0;
    const triads = (source.match(TRIAD) || []).length;

    // Prose paragraphs only (not headings or list items), even when the prompt also has lists.
    const paragraphs = lines.filter(function (l) { return !ITEM.test(l) && !HEADING.test(l) && !FIELD.test(l); }).join(' ');
    const sentences = paragraphs.split(/(?<=[.!?])\s+/).filter(function (s) { return /^[A-Z]/.test(s); });
    const proseWords = (paragraphs.match(/[A-Za-z][\w'-]*/g) || []).length;
    const commands = sentences.filter(function (s) { return COMMAND.test(s); }).length;
    const polished = (sentences.length >= 4 && commands >= sentences.length / 2 && proseWords >= sentences.length * 10) ||
      // Three long instructional sentences: "Write a well-structured guide… The guide should cover…, while also… Conclude with…".
      (sentences.length === 3 && commands >= 2 && proseWords >= 45);

    const reasons = (lower.match(new RegExp(REASONED.source, 'g')) || []).length;
    // Prose lines only: headings and list labels are capitalised anyway.
    // Bold text and "Label:" at the start of a list item are headings, not personal details.
    const prose = lines.filter(function (l) { return !HEADING.test(l) && !FIELD.test(l); })
      .map(function (l) { return l.replace(ITEM, '$1').replace(/\*\*[^*\n]*\*\*:?/g, ' ').replace(/^[A-Z][\w &'\/-]{1,30}:\s+/, '').trim(); }).join('\n');
    const facts = (prose.match(FACT) || []).length + (prose.match(NAME) || []).filter(function (w) { return !NOT_NAME.test(w); }).length;
    const concrete = facts * 100 / words;

    const points = {
      sections: headings >= 3 ? 2 : headings === 2 ? 1 : 0,
      'parallel list': items.length >= 4 && parallel >= items.length * 0.9 ? 1 : 0,
      'formulaic opening': OPENING.test(source) ? 1 : 0,
      'stock phrases': stock >= 5 ? 3 : stock >= 3 ? 2 : stock >= 2 ? 1 : 0,
      // Several reasons or hedges; two count only within polished instruction prose. Never enough on its own.
      'reasoned instructions': reasons >= 3 ? 2 : reasons >= 2 && polished ? 1 : 0,
      // One "a, b, and c" group counts alongside headings or lists; otherwise two are needed.
      'groups of three': triads >= 2 || (triads === 1 && (headings >= 2 || items.length >= 3)) ? 1 : 0,
      'polished instructions': polished ? 2 : 0,
      typography: TYPOGRAPHY.test(source) ? 1 : 0
    };
    const signals = Object.keys(points).filter(function (k) { return points[k] > 0; });
    // Headings and lists alone are just tidy; the wording has to look generated too.
    const wording = points['stock phrases'] + points['formulaic opening'] + points['polished instructions'] + points['groups of three'] + points['reasoned instructions'] > 0;
    // Speaking as oneself ("I", "my", "our") weighs less: AI-written requests are often in the user's voice.
    const casual = CASUAL.reduce(function (n, r, i) { return n + (r.test(source) ? (i === 2 ? 1 : 2) : 0); }, 0);
    const specific = concrete >= 10 ? 2 : concrete >= 6 ? 1 : 0;
    const score = signals.reduce(function (n, k) { return n + points[k]; }, 0) - casual - specific;
    const enough = wording && score >= MIN_SCORE &&
      // Five or more different stock phrases are a strong signal by themselves.
      (signals.length >= MIN_SIGNALS || points['stock phrases'] === 3);
    // A short prompt needs several stock phrases, two of them strong, a group of three, and no sign of a person's own situation.
    const shortEnough = strong >= 2 && stock >= 3 && triads >= 1 && casual === 0 && specific === 0;
    return { isAiStyle: words >= MIN_WORDS ? enough : enough && shortEnough, score: score, signals: signals };
  }

  return { detect: detect };
});
