/*
 * System Prompt Detection: does the text set up an assistant, or ask for something?
 *
 *   detect(text) -> { isSystemPrompt, signals }   (pure, offline, deterministic)
 *
 * Separate from the validity check (validity.js): this module never decides
 * whether a prompt is valid, and validity never asks what kind of prompt it is.
 * The view model combines the two results for display.
 *
 * The text is read sentence by sentence. Each sentence gets one purpose:
 *   role            says who the assistant is        "You are a support agent for Acme."
 *   responsibility  says what it does in general     "Your job is to help customers…"
 *   behaviour       says how it always acts          "Always be polite." "If the user asks…"
 *   restriction     says what it must not do         "Never share passwords."
 *   guideline       says how it replies              "Keep your responses short."
 *   task            asks for one thing now           "Write a poem about rain."
 *
 * A system prompt is a role with standing rules and no task of its own. Single
 * words ("role", "instructions", "act as") never decide the result. English only.
 */
PromptCraft.define('systemPromptDetector', function () {
  'use strict';

  const ASSISTANT = /\b(?:assistant|chatbot|bot|ai|agent)\b/;
  // "You are a/an/the …", "You are Maya, a …", "This GPT helps …"; not "You are right".
  const ROLE = /^(?:you are|you're|you will be)(?: now)?\s+(?:(?:an?|the|our)\s|[\w-]+(?:\s[\w-]+)?,\s*(?:an?|the)\s)|^you(?: are|'re) helping (?!me\b|us\b|with\b)[\w-]+|^you (?:will )?(?:act|operate|function|work|serve) as\s|^your (?:role|name) is\b|^this gpt [a-z]+s\b|^(?:the|this) (?:assistant(?:'s name)?|gpt|chatbot|bot|agent) (?:is|helps|assists|acts|serves|guides|supports|answers|responds|provides|should|must|will)\b/;
  // Tested on the original text: "You are Claude, created by …", "Juniper is an AI assistant …".
  const NAMED_ROLE = /^You(?: are|'re)(?: now)? [A-Z][\w-]+/;
  const NAMED_AI = /^([A-Z][\w-]+) is an? (?:[\w-]+,? ){0,6}(?:AI|assistant|chatbot|bot|agent|GPT)\b/;
  const ACT_AS = /^(?:please )?(?:i want you to |i would like you to |i'd like you to )?(?:(?:act|behave|serve|operate|function) as\s|(?:adopt|assume|take on|embody) the (?:role|persona|identity|character) of\s)|^as an? [^,]{3,80}, your? /;

  // The people the assistant will serve, or replies it will give later: evidence of standing use.
  const STANDING = /\bthe (?:user|customer|client|caller|visitor|student)(?:s|'s)?\b|\b(?:help|helps|helping|assist|assists|assisting|support|supports|guide|serve) (?:[\w-]+ ){0,2}(?:users|customers|clients|callers|visitors|students|employees|people)\b|\b(?:users|customers|clients|callers|visitors|students|employees) (?:ask|asks|request|need|want|write|writes)\b|\b(?:if|when) asked\b|\byour (?:responses?|replies|reply|answers?)\b|\bthis conversation\b|\b(?:user|customer|client) (?:messages?|questions?|requests?|queries|inputs?)\b|\b(?:each|every) (?:user |customer )?(?:message|question|request|response|reply|answer|input|conversation|interaction|session|topic|lesson|turn|suggestion)\b|\bthroughout (?:the|this|every|each|all)\b|\b(?:someone|people|the (?:learner|person|guest|patient|child|employee)) (?:is|are|asks?|mentions?|wants?|needs?|reports?)\b|\btheir (?:level|needs|technical level|questions?|goals|pace)\b/;
  const EACH = /\b(?:each|every) (?:message|question|request|response|reply|answer|conversation|interaction|session|topic|lesson|turn|user|customer)\b/;

  const LASTING = /\b(?:from now on|from this point on|going forward|for the rest of (?:this|our) (?:conversation|chat|session))\b/;
  // "Your mission is to make science fun": an aim, not a thing to make.
  const AIM = /^your (?:job|goal|mission|purpose|objective) is to make (?!an?\b|the\b|\d)[\w -]+ (?:fun|easy|easier|simple|accessible|clear|enjoyable|understandable|engaging)\b/;

  const CONDITION = /^(?:if|when|whenever|for each|for every|given)\b/;
  const RESTRICTION = /^(?:never|do not|don't|avoid|refuse|decline|you (?:must|should|will|may|can) (?:not|never)|you (?:can't|cannot|won't|never|shouldn't|mustn't)|(?:it|the assistant) (?:never|avoids|declines|refuses|does not|doesn't|will not|won't|must not|should not|must never|should never)|under no circumstances|only (?:answer|respond|reply|discuss|help))\b/;
  const GUIDELINE = /^(?:(?:i will (?:[\w-]+ ){1,8}and )?you (?:will|should|must) (?:only )?(?:reply|respond|answer)|respond|reply|answer|format (?:your|all|every)|keep (?!it\b|this\b)|cite|include|return|output|present|(?:it|the assistant) (?:answers|responds|replies|writes|speaks|keeps)|limit (?:your|all|responses|replies|answers)|use (?:a |an )?(?:[\w-]+,? ){0,3}(?:tone|language|bullet points|markdown|sentences|style|words)|(?:end|start|begin) (?:every|each|all|your))\b/;
  const BEHAVIOUR = /^(?:always|be [a-z]+|maintain|remain|stay|speak|adapt|tailor|adjust|admit|acknowledge|offer|refer|escalate|verify|confirm|clarify|flag|warn|disclose|preserve|prefer|treat|listen|praise|challenge|ensure|make sure|follow (?:these|the)|focus on|prioriti[sz]e|greet|encourage|ask (?:an? |the )?(?:clarifying|follow-up|for|about|user|student|customer)|you (?:must|should|will|always|can|may)|(?:the assistant|it) (?:must|should|will|always|can|may))\b/;
  const RESPONSIBILITY = /^(?:your (?:main |primary |only |core )?(?:job|task|tasks|goal|purpose|mission|responsibility|responsibilities|duty|duties|objective) (?:is|are|include|includes)\b|you (?:are responsible for|help|helps|assist|speciali[sz]e in|provide|answer|guide|support|translate|review)\b|(?:help|assist|support|guide) )/;

  // A stated standing purpose, so a following "Suggest recipes…" describes how it works.
  const PURPOSE = /^you (?:help|assist|support) /;
  // Once a role is stated: "You care about clarity", "It corrects mistakes gently", "You are patient".
  const DESCRIBES = /^(?:you (?!said|told|mentioned|asked|know|have to|are (?:right|wrong|correct|welcome|going|about to|given)\b)[a-z]+\b|(?:it|the assistant|this gpt) [a-z]+s\b)/;
  // Lead-ins in front of the real instruction: "Your task is to write…", "You will write…", "Now, please write…".
  const LEAD_IN = /^(?:(?:now|then|next|first|finally|also|please|kindly)[, ]+|(?:can|could|would|will) you (?:please )?|your (?:main |primary |only |current )?(?:job|task|goal|mission|objective) is to |you (?:must|should|will|need to|have to) )/;
  const TASK_VERB = new RegExp('^(?:write|create|generate|make|build|design|develop|draft|compose|produce|explain|describe|summari[sz]e|' +
    'translate|compare|list|analy[sz]e|review|fix|debug|refactor|improve|rewrite|edit|optimi[sz]e|convert|calculate|solve|find|' +
    'suggest|recommend|give|provide|tell|show|teach|plan|prepare|implement|outline|evaluate|continue|discuss|define|classify|' +
    'identify|extract|proofread|check|research|brainstorm|propose|organi[sz]e|arrange|pick|choose|draw|rate|critique|put together|come up with)\\b');
  // One thing to make now: "Write a slogan", "Plan a trip". Ongoing: "Create a welcoming atmosphere", "a short quiz after each topic".
  const MAKE_ONE = /^(?:write|create|build|design|develop|draft|compose|generate|make|produce|plan|prepare|implement|organi[sz]e|arrange|put together|come up with|draw) (?:the|an?|one|\d+)\b(?!(?: [\w-]+,?){0,3} (?:experience|environment|atmosphere|space|response|reply|answer)\b)/;
  const ONE_OBJECT = /^(?:put together|come up with|[a-z]+) (?:the|an?|one|two|three|four|five|six|seven|eight|nine|ten|\d[\d,-]*)\b/;
  // "Write engaging blog posts", "Write clean code": a standard for everything it makes.
  const QUALITY = /^[a-z]+ (?:(?!an?\b|the\b|\d)[a-z-]+,? ){0,3}?(?:engaging|clear|clean|concise|accurate|high-quality|detailed|original|realistic|practical|balanced|relevant|actionable|personali[sz]ed|thorough|readable|[a-z]+-friendly)(?:,? (?:and )?[a-z-]+){0,3} ?(?:[a-z]+s|code|content|copy)\b(?! (?:about|on|for|of) )/;
  // "Explain concepts step by step", "Provide accurate answers": ongoing work, not one deliverable.
  const GENERIC_OBJECT = new RegExp('^[a-z]+ (?:(?!an?\\b|the\\b|this\\b|these\\b|my\\b|me\\b|\\d)[a-z-]+,? ){0,4}?' +
    '(?:concepts|ideas|topics|answers|questions|things|terms|everything|anything|problems|errors|mistakes|issues|explanations|' +
    'examples|information|guidance|advice|responses|replies|feedback|hints|sources|reasoning|suggestions|recommendations|text|' +
    'steps|solutions|support|help|assistance|hotels|restaurants|products|users|customers|students)\\b' +
    '(?!,? (?:for|about|on|of|in|from) (?:an?|the|my|this|these) )');
  const NOW = /\b(?:me|my|below|above|attached)\b|\b(?:following|this|these) (?:text|code|paragraph|article|essay|email|prompt|system prompt|contract|data|document|function|passage|story|sentence)\b/;
  // Any verb applied to given material: "Grade this essay", "Prioritize these features: …".
  const ON_THIS = /^[a-z]+ (?:this|these|my|the following) (?:text|code|paragraph|article|essay|email|prompt|contract|data|document|function|passage|story|sentence)\b|^(?!follow|use|apply|obey|observe)[a-z]+ these [a-z -]+: ?\S/;
  // "Evaluate each post", "Classify it as…", "Explain the decision": steps repeated for every input.
  const REPEATED = /^[a-z]+ (?:(?:each|every|it|them)\b|the (?:decision|reasoning|verdict|rationale)\b)/;
  // "Explain threats", "Summarize news articles": no article and no number, so not one named thing.
  const PLURAL_OBJECT = /^[a-z]+ (?:[a-z-]+ )?[a-z-]+[^s\W]s\b/;
  // "Keyword research for a bakery": a request without a verb.
  const FRAGMENT = /^(?!.*\b(?:is|are|was|were|has|have|can|you|your|they|it)\b)[a-z-]+ (?:[a-z-]+ ){0,4}(?:for|about|on) /;
  const FIRST_PERSON = /^(?:hi|hello|hey)\b|^my\b|\bi(?:'m| am| need| have|'ve)\b|\bi want (?!you to )|\bi'd like (?!you to )|\b(?:help|tell|give|show|teach|ask|send) me\b/;

  // First match wins, so "Role and Purpose" is a role and "Response Guidelines" a guideline.
  const RULES = ['responsibility', 'behaviour', 'restriction', 'guideline'];
  const HEADINGS = [
    ['task', /^(?:(?:your|the|current) )?(?:task|question|topic|request|assignment)$/],
    ['examples', /\b(?:examples?|sample)\b/],
    ['none', /^(?:system(?: prompt| message)?|(?:additional )?(?:context|background|notes?)|requirements|deliverables?|inputs?|audience)$/],
    ['role', /\b(?:role|identity|persona|about you|who you are)\b/],
    ['responsibility', /\b(?:responsibilit(?:y|ies)|duties|capabilities|functions|expertise|purpose|goals?|objectives?|mission|what you do)\b(?! not)/],
    ['restriction', /\b(?:restrictions?|constraints?|limitations?|boundaries|guardrails|safety|prohibited|avoid|never|do not|don'ts?)\b/],
    ['guideline', /\b(?:output|responses?|respond|reply|answers?|format|formatting)\b/],
    ['behaviour', /\b(?:behaviou?rs?|behaviou?ral|rules?|guidelines?|instructions?|principles?|tone|style|personality|communication|how you)\b/]
  ];

  function headingOf(label) {
    const l = label.trim();
    if (l.split(/\s+/).length > 6 || TASK_VERB.test(l)) return null;
    for (let i = 0; i < HEADINGS.length; i++) if (HEADINGS[i][1].test(l)) return HEADINGS[i][0];
    return null;
  }

  const BULLET = /^(?:[\s>#*•–—-]|\d{1,2}[.)]\s|[a-z][.)]\s|\p{Extended_Pictographic}|\uFE0F)+/iu;

  /** Sentences in order, each with the section heading it sits under. Quoted words are examples, so they are removed. */
  function units(text) {
    const out = [];
    let section = null;
    let name = null;
    // <rules>…</rules> is a section, like a "Rules:" heading.
    const sectionTag = function (tag, close, label) { const l = label.replace(/[_-]/g, ' '); return headingOf(l.toLowerCase()) ? (close ? '\n' : '\n' + l + ':\n') : tag; };
    let source = text.replace(/\r/g, '').replace(/[‘’]/g, "'");
    // {"role": "…", "rules": ["…"]}: keys are headings, values are lines.
    if (/^\s*\{\s*"/.test(source)) source = source.replace(/"([\w -]{2,30})"\s*:/g, '\n$1:\n').replace(/",|["{}[\]]/g, '\n');
    source
      .replace(/^[ \t]*<(\/?)([a-z_-]{2,30})>|<(\/)([a-z_-]{2,30})>/gim, function (tag, c1, n1, c2, n2) { return sectionTag(tag, c1 || c2, n1 || n2); })
      .replace(/"[^"\n]{0,300}"|“[^”\n]{0,300}”/g, 'this')
      .split('\n').forEach(function (raw) {
        let line = raw.replace(BULLET, '').replace(/\*\*|__|`/g, '').trim();
        if (!line) return;
        const lower = line.toLowerCase();
        // A heading stands alone on its line and has no sentence punctuation.
        const alone = /^\[?([a-z'&\/ -]{2,50})\]?:?$/.exec(lower);
        const whole = alone && headingOf(alone[1]);
        if (whole) { section = whole; return; }
        const inline = /^([a-z' ]{2,30}):\s+(?=\S)/.exec(lower);
        const label = inline && headingOf(inline[1]);
        if (label) { section = label; line = line.slice(inline[0].length); }
        // A sample dialogue shows the behaviour; it is not a request.
        if (section === 'examples' || (out.length && /^(?:user|human|assistant|ai|bot|customer):\s/.test(lower))) return;
        line.split(/(?<=[.!?])\s+/).forEach(function (sentence) {
          if (!/[\p{L}\p{N}]/u.test(sentence)) return;
          const named = NAMED_AI.exec(sentence);
          if (named && !/^(?:this|it|there|he|she)$/i.test(named[1])) name = named[1];
          // "Juniper avoids…" reads as "it avoids…" once Juniper is introduced.
          const own = !named && name && sentence.indexOf(name + ' ') === 0 ? 'it' + sentence.slice(name.length) : sentence;
          out.push({ text: own.toLowerCase(), section: section, named: Boolean(named && name) || NAMED_ROLE.test(sentence) });
        });
      });
    return out;
  }

  function withoutLeadIn(s) {
    let rest = s;
    for (let i = 0; i < 3 && LEAD_IN.test(rest); i++) rest = rest.replace(LEAD_IN, '');
    return rest;
  }

  /** 'now' (certainly one request), 'single' (one deliverable), 'plain' (could be either), or null (ongoing work). */
  function taskKind(s, section) {
    const rest = withoutLeadIn(s);
    if (!TASK_VERB.test(rest) || AIM.test(s)) return null;
    if (NOW.test(rest)) return 'now';
    if (MAKE_ONE.test(rest)) return EACH.test(rest) ? null : 'single';
    // Under "Responsibilities", "Rules" or "Output format", a command describes how it always works.
    if (RULES.indexOf(section) !== -1) return null;
    if (STANDING.test(rest) || GENERIC_OBJECT.test(rest) || QUALITY.test(rest) || REPEATED.test(rest)) return null;
    return ONE_OBJECT.test(rest) ? 'single' : 'plain';
  }

  /** A task joined to another sentence: "You are a poet, write a poem", "Act as a guide and suggest 5 places". */
  function trailingTask(s) {
    return s.split(/[,;:]\s+(?:and\s+|then\s+)?|\s+and\s+(?:then\s+)?/).slice(1).map(withoutLeadIn).some(function (part) {
      return TASK_VERB.test(part) && (NOW.test(part) || /^[a-z]+ (?:an?|the|\d+)\b/.test(part)) && !STANDING.test(part);
    });
  }

  function purposeOf(u, hasRole) {
    const s = u.text;
    const standing = STANDING.test(s);
    const conditional = CONDITION.test(s);
    const isRole = ROLE.test(s);
    if (isRole || u.named || ACT_AS.test(s)) return trailingTask(s) ? 'now' : (isRole || u.named ? 'role' : 'act-as');
    if (ON_THIS.test(withoutLeadIn(s)) || (/^given\b/.test(s) && !standing && trailingTask(s))) return 'now';
    if (conditional && (standing || /,\s*\S/.test(s))) return 'behaviour';
    if (/\?$/.test(s) && !standing) return 'now';
    if (FIRST_PERSON.test(s) && !standing) return 'now';
    const task = taskKind(s, u.section);
    if (task) return task;
    if (u.section === 'task' && !RESPONSIBILITY.test(s) && !standing) return 'single';
    if (RESTRICTION.test(s)) return 'restriction';
    if (GUIDELINE.test(s)) return 'guideline';
    if (RESPONSIBILITY.test(s)) return 'responsibility';
    if (BEHAVIOUR.test(s)) return 'behaviour';
    if (RULES.indexOf(u.section) !== -1) return u.section;
    if (TASK_VERB.test(s)) return 'responsibility';
    if (hasRole && DESCRIBES.test(s)) return 'behaviour';
    // "Correct every mistake I make"
    if (REPEATED.test(s)) return 'behaviour';
    return u.section === 'role' ? 'role' : 'other';
  }

  function detect(text) {
    const list = units(String(text === null || text === undefined ? '' : text));
    let hasRole = false;
    const purposes = list.map(function (u) {
      const p = purposeOf(u, hasRole);
      if (p === 'role' || p === 'act-as') hasRole = true;
      return p;
    });
    const count = function (p) { return purposes.filter(function (x) { return x === p; }).length; };
    const kinds = RULES.filter(function (k) { return count(k) > 0; });
    const rules = kinds.reduce(function (n, k) { return n + count(k); }, 0);
    const standing = list.filter(function (u) { return STANDING.test(u.text); }).length;
    const ruleSections = RULES.filter(function (k) { return list.some(function (u) { return u.section === k; }); }).length;
    const purpose = list.some(function (u) { return PURPOSE.test(u.text) || AIM.test(u.text); }) ||
      (ruleSections >= 2 && list.some(function (u, i) { return u.section === 'responsibility' && purposes[i] === 'responsibility'; }));
    const role = count('role') > 0;
    const signals = (role || count('act-as') ? ['role'] : []).concat(kinds);
    const answer = function (yes) { return { isSystemPrompt: yes, signals: signals }; };

    if (!list.length || count('now')) return answer(false);

    // One deliverable makes it a user prompt, unless it is a detail inside a longer set of standing rules.
    const single = count('single');
    const plain = count('plain');
    if (single || plain) {
      const firstStep = purposes.find(function (p) { return p !== 'role' && p !== 'act-as' && p !== 'other'; });
      // "You are an AI assistant… Explain threats…" may open with its ongoing work; a named topic may not.
      const opensWithWork = firstStep === 'plain' && kinds.length >= 2 && list.some(function (u, i) { return purposes[i] === 'role' && ASSISTANT.test(u.text); }) &&
        PLURAL_OBJECT.test(withoutLeadIn(list[purposes.indexOf('plain')].text));
      if (firstStep === 'single' || (firstStep === 'plain' && !opensWithWork)) return answer(false);
      if (single && (purposes[purposes.length - 1] === 'single' || (standing < 1 && !purpose) || rules < 3 * single)) return answer(false);
      if (rules < 2 * plain) return answer(false);
    }

    if ((role || count('act-as')) && !standing) {
      const first = purposes.findIndex(function (p) { return p !== 'role' && p !== 'act-as'; });
      if (first !== -1 && purposes[first] === 'other' && FRAGMENT.test(list[first].text)) return answer(false);
    }

    if (role) {
      // "You are a helpful assistant." is complete on its own; other personas need at least one standing rule.
      if (!rules) return answer(count('other') === 0 && ASSISTANT.test(list[0].text));
      return answer(standing > 0 || kinds.length >= 2 || rules >= count('other'));
    }
    if (count('act-as')) return answer(rules >= (list.some(function (u) { return LASTING.test(u.text); }) ? 1 : 2));
    // No stated role: several kinds of rules that plainly concern the people the assistant will serve.
    // Opening with a plain command ("Classify customer messages…") is a request, not a setup.
    return answer(!TASK_VERB.test(list[0].text) && rules >= 3 && kinds.length >= 2 && (standing > 0 || purpose));
  }

  return { detect: detect };
});
