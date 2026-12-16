/*
 * Meaning-level refinement of the user's own sentences (English prompts).
 *
 * Restructuring a prompt only changes its layout. This module changes what
 * the instructions say:
 *   1. Vague wording is made precise where it stands. The user's words are
 *      kept; what they leave open becomes a clear ask: a measurable target,
 *      a deadline, an owner, a frequency, or "explain the approach". Values
 *      only the user can give are [placeholders], never guesses.
 *   2. For a detailed task, considerations that its kind of work needs and
 *      the prompt does not yet mention are added (tests for code, a rollback
 *      plan for a migration, KPIs and owners for a business model), plus a
 *      final check against the stated requirements.
 *
 * Every change is reported with the text it added, so the improver can tell
 * meaningful changes from formatting and report only those that remain in
 * the final prompt. Quoted text, `code` and existing [placeholders] are never
 * edited, and a phrase that already has a number next to it is left alone.
 */
PromptCraft.define('improveRefiner', function (require) {
  'use strict';
  const t = require('textUtils');
  const K = require('improveKit');
  const Para = require('improveParagraph');

  const MAX_INLINE = 12;         // clarifications added inside sentences
  const MAX_PER_RULE = 3;        // the same kind of clarification, in different sentences
  const MAX_CONSIDERATIONS = 5;  // sentences added for what the task needs

  /*
   * Inline rules. `insert` is added right after the match (or at the end of
   * the clause with `atClauseEnd`); `replace` substitutes the match. `need`
   * says what is missing, for "Still needed from you" (rules that only ask
   * the AI to be explicit have none).
   */
  const TECH_CONTEXT = /\b(?:it|api|app|system|data|login|passwords?|site|website|server|network|service|code|application|database|storage|access|accounts?|platform|infrastructure|deployment)\b/i;
  /* Rules apply only to what the user asks for: a requirement or an instruction, not a description. */
  const REQUIREMENT = /\b(?:must|should|need to|needs to|has to|have to|only|do not|don't|never|cannot|can't|always|required)\b/i;
  /* A list item that states facts ("The menu has twelve cakes", "We use Jira") rather than asking for something. */
  const ITEM_DESCRIPTION = /^(?:i|we|my|our|us|they|he|she)\b|\b(?:is|are|was|were|has|have|had)\b(?!\s+(?:to|be)\b)/i;
  const IMPERATIVE = /^(?:please\s+)?(?:also\s+)?(?:add|include|give|list|provide|suggest|show|write|create|build|make|design|develop|implement|handle|structure|format|organi[sz]e|review|report|check|update|monitor|keep|use|deliver|prepare|plan|send|test|document|explain|describe|generate|produce|draft|compose|store|save|follow|support|ensure|set up|configure|integrate|allow|enable|avoid|apply|run|deploy|migrate|optimi[sz]e|refactor|fix|return|show|display|export|import|validate|log|track|notify|cache|secure|protect|define|set|choose|select|calculate|compare|summari[sz]e|analy[sz]e|translate|convert|clean|merge|automate|schedule|support)\b/i;

  const RULES = [
    { id: 'etc', re: /,?\s*\b(?:(?:etc\.?|and so on|and so forth)(?=[\s.,;:)!?]|$)|and (?:stuff|things)(?=\s*(?:[.,;:)!?]|$)))/i,
      replace: ' and [any other items you need]', words: ['etc', 'stuff', 'things'],
      change: function (m) { return 'Replaced "' + m.trim().replace(/^,\s*/, '') + '" with a placeholder for the other items you need.'; },
      need: 'Any other items to include (instead of "etc.").' },
    { id: 'optional', re: /\b(?:maybe|perhaps|possibly)\b/i, replace: 'optionally',
      change: function (m) { return 'Marked "' + m + '" as optional, so its priority is clear.'; } },
    { id: 'if-possible', re: /\bif (?:possible|you can)\b/i, replace: '(optional)',
      change: function (m) { return 'Marked "' + m + '" as optional, so its priority is clear.'; } },
    { id: 'deadline', re: /\b(?:asap|as soon as possible)\b/i, insert: ' (deadline: [date])',
      change: function (m) { return 'Asked for a deadline instead of "' + m + '".'; }, need: 'The deadline (instead of "ASAP").' },
    { id: 'frequency', re: /\b(?:regularly|on a regular basis|periodically|from time to time|frequently)\b/i,
      insert: ' ([how often, e.g. weekly or monthly])',
      change: function (m) { return 'Asked how often instead of "' + m + '".'; }, need: 'How often (instead of "regularly").' },
    { id: 'minimal', measurable: true,
      re: /\b(?:downtime|latency|costs?|delays?|disruption|errors|data loss)\b[^.;]{0,30}?\b(?:minimal|minimum|minimi[sz]ed|low|small|as low as possible|limited)\b/i,
      insert: ' (maximum acceptable: [value])',
      change: function (m) { return 'Asked for a maximum acceptable value for "' + m + '".'; }, need: 'The maximum acceptable value (for example downtime or cost).' },
    { id: 'performance', measurable: true,
      re: /\b(?:fast|performant|high[- ]performance|efficient(?:ly)?|responsive|low[- ]latency)\b/i,
      context: /\b(?:it|system|app|api|site|website|page|query|queries|script|code|process\w*|service|load\w*|run\w*|response|database|program|files?|pipeline|workflow|team|operations?)\b/i,
      insert: function (m, ctx) {
        return ctx.technical ? ' (target: [measurable target, e.g. maximum response time, processing time or memory use])'
          : ' (target: [measurable target, e.g. time taken or cost per case])';
      },
      change: function (m) { return 'Asked for a measurable performance target for "' + m + '".'; }, need: 'A measurable performance target.' },
    { id: 'scalability', measurable: true, re: /\b(?:scalable|scale well|able to scale)\b/i,
      insert: ' (expected load: [e.g. number of users, records or requests per second])',
      change: function (m) { return 'Asked for the expected load behind "' + m + '".'; }, need: 'The expected load (users, records or requests).' },
    { id: 'security', re: /\b(?:secure|securely)\b/i, context: TECH_CONTEXT, technicalOk: true,
      insert: ' (security requirements: [e.g. authentication method, access control, encryption])',
      change: function (m) { return 'Asked which security requirements "' + m + '" means.'; }, need: 'The security requirements.' },
    { id: 'safety', re: /\b(?:safe|safely)\b/i, context: /\b(?:data|migrat\w*|deploy\w*|delet\w*|backups?|records?|database)\b/i,
      insert: ' (how this is verified: [e.g. data checks before and after, a rollback plan])',
      change: function (m) { return 'Asked how "' + m + '" will be verified.'; }, need: 'How safety will be verified.' },
    { id: 'reliability', measurable: true, re: /\b(?:reliable|robust|stable|highly available|high availability)\b/i, context: TECH_CONTEXT, technicalOk: true,
      insert: ' (target: [e.g. uptime or acceptable error rate])',
      change: function (m) { return 'Asked for a measurable reliability target for "' + m + '".'; }, need: 'A reliability target (uptime or error rate).' },
    { id: 'budget', measurable: true, re: /\b(?:the|our|a|within|over|exceed(?:s|ing)?)\s+budget\b/i, insert: ' of [amount]',
      change: function () { return 'Asked for the budget amount.'; }, need: 'The budget amount.' },
    { id: 'length', measurable: true,
      re: /\b(?:not too long|not too short|(?:fairly |quite |very )?(?:short|brief))(?!\s+and\s+easy\s+to\s+(?:understand|read|follow))(?=\s+(?:and|or)\b|[.,;!?]|$)/i,
      context: /\b(?:it|should|keep|be|make|is|are)\b/i, insert: ' (length: [e.g. number of words or pages])',
      change: function (m) { return 'Asked for a concrete length instead of "' + m + '".'; }, need: 'The length (words or pages).' },
    { id: 'properly', re: /\b(?:properly|appropriately|adequately|as needed|as necessary)\b/i,
      insert: ' (explain the approach and why it was chosen)',
      change: function (m) { return 'Turned "' + m + '" into an instruction to explain the approach.'; } },
    { id: 'quality', atClauseEnd: true,
      re: /\b(?:(?:clean\s+and\s+)?(?:nice|good|great|professional|modern|attractive|beautiful|polished|well[- ]formatted|well[- ]structured|well[- ]designed))(?:\s+and\s+(?:clean|nice|good|great|professional|modern|attractive|beautiful|polished|well[- ]formatted|well[- ]structured|well[- ]designed))?\b(?!\s+(?:tone|style|voice|register|language))/i,
      context: /\b(?:output|result|design|layout|report|document|website|site|page|ui|interface|format\w*|look|style|logo|presentation|slides?)\b/i,
      insert: function (m) { return ' (define "' + m + '": [the specific qualities you expect])'; },
      change: function (m) { return 'Asked what "' + m + '" means in concrete terms.'; }, need: 'What the quality words mean in concrete terms.' },
    { id: 'engaging', re: /\b(?:engaging|interesting|catchy|compelling)\b(?=\s*(?:[.,;:)!?]|$)|\s+(?:and|or|but)\b)/i, unless: 'hasAudience', insert: ' (for [target audience])',
      change: function (m) { return 'Asked who the text must be "' + m + '" for.'; }, need: 'The target audience.' },
    { id: 'usability', re: /\b(?:user[- ]friendly|intuitive|easy[- ]to[- ]use)\b/i,
      insert: ' (usability requirements: [who the users are and the key tasks they must complete easily])',
      change: function (m) { return 'Asked what "' + m + '" requires.'; }, need: 'The usability requirements.' },
    { id: 'smooth', re: /\b(?:smooth|smoothly|seamless|seamlessly)\b/i,
      context: /\b(?:process\w*|handoffs?|hand-offs?|onboarding|rollout|roll-out|migrat\w*|operations?|workflows?|launch\w*|deploy\w*|cutover|integration|switch\w*|move|moving)\b/i, insert: ' (define what this requires: [e.g. an owner, a checklist and a time limit])',
      change: function (m) { return 'Asked what "' + m + '" requires in practice.'; }, need: 'What a smooth process requires in practice.' },
    { id: 'standards', re: /\b(?:best practices|industry standards?|good practices|standard practices)\b/i,
      insert: ' ([the standards or guidelines to follow, e.g. a style guide or framework conventions])',
      change: function (m) { return 'Asked which standards "' + m + '" refers to.'; }, need: 'The standards or guidelines to follow.' },
    { id: 'maintainable', re: /\b(?:maintainable|extensible|modular|flexible|future[- ]proof)\b/i, context: TECH_CONTEXT, technicalOk: true,
      insert: ' (explain the design choices that make it so)',
      change: function (m) { return 'Asked for the design choices behind "' + m + '".'; } },
    { id: 'accuracy', measurable: true, re: /\b(?:accurate|accurately|precise|precisely)\b/i,
      context: /\b(?:data|model|predictions?|calculat\w*|results?|numbers?|figures?|totals?|estimates?|forecasts?|measurements?)\b/i,
      insert: ' (acceptable error: [value])',
      change: function (m) { return 'Asked for the acceptable error behind "' + m + '".'; }, need: 'The acceptable error.' },
    { id: 'size', measurable: true, re: /\b(?:large|big|huge|massive|high)\s+(?:files?|datasets?|data ?sets?|volumes?|tables?|traffic|loads?|amounts? of data)\b/i,
      insert: ' (size: [e.g. number of rows, MB or requests per second])',
      change: function (m) { return 'Asked for the size behind "' + m + '".'; }, need: 'The expected size or volume.' },
    { id: 'realtime', measurable: true, re: /\b(?:real[- ]time|instantly|immediately)\b/i, context: TECH_CONTEXT, technicalOk: true,
      insert: ' (maximum delay: [value])',
      change: function (m) { return 'Asked for the maximum delay behind "' + m + '".'; }, need: 'The maximum acceptable delay.' },
    { id: 'proper', re: /\b(?:proper|appropriate|suitable|adequate|necessary)\s+(?!to\b|for\b|and\b)[a-z]+(?:\s+[a-z]+s)?\b/i, context: TECH_CONTEXT, technicalOk: true,
      insert: ' (state which and why)',
      change: function (m) { return 'Asked to state which "' + m + '" and why.'; } },
    { id: 'quantity', re: /\b(?:some|a few|several|many|various|a couple of)\s+(?!of\b)([a-z]+s)\b/i,
      quantity: true, words: ['several', 'various', 'many', 'few'],
      change: function (m) { return 'Asked for a number or a list instead of "' + m + '".'; }, need: 'The number or list of items (instead of "some" or "a few").' }
  ];

  /* Responsibilities: an action with no owner ("Pricing should be reviewed"). */
  const PASSIVE = /\b(?:should|must|will|needs? to|has to|have to|is to|are to)\s+be\s+(?:reviewed|approved|owned|managed|monitored|reported|maintained|coordinated|handled|communicated|tracked|done|updated|signed off|prepared|assigned|decided|followed up)\b/i;
  const DIRECTIVE = /\b(?:add|include|includes|including|give|list|provide|suggest|show|offer|mention|share|with|write|create|use)\b[^.;]*$/i;

  /* What a task of each kind usually needs, if the prompt does not mention it. */
  const CONSIDERATIONS = {
    coding: [
      [/\b(?:api|endpoints?|forms?|inputs?|requests?|reads?|uploads?|csv|files?|users?)\b/i, /validat|invalid|reject/i, 'Validate inputs and reject invalid data with a clear error message.'],
      [null, /\b(?:errors?|exceptions?|fail\w*|edge cases?|invalid)\b/i, 'Handle errors and edge cases explicitly.'],
      [null, /\btest/i, 'Include automated tests for the main cases and the edge cases.', 'Include automated tests for the main cases and the edge cases, using only the allowed libraries.'],
      [null, /\b(?:readme|how to run|run it|set ?up|install\w*|instructions)\b/i, 'Explain how to set it up and run it.']
    ],
    change: [
      [null, /\b(?:roll ?back|fallback|revert)\b/i, 'Include a rollback plan for each step.'],
      [null, /\b(?:test\w*|validat\w*|verif\w*)\b/i, 'Describe how each step is tested and verified.'],
      [null, /\b(?:phases?|stages?|milestones?|steps?)\b/i, 'Break the work into phases with milestones.'],
      [null, /\brisks?\b/i, 'List the main risks and how to reduce each one.']
    ],
    business: [
      [null, /\b(?:kpis?|metrics?|measur\w*|targets?|okrs?)\b/i, 'Propose measurable targets for each area.'],
      [null, /\b(?:owners?|responsib\w*|accountab\w*|roles?|raci)\b/i, 'Name the role responsible for each area.'],
      [null, /\b(?:timeline|roadmap|deadlines?|months?|quarters?|weeks?|phases?|milestones?)\b/i, 'Include an implementation timeline with milestones.'],
      [null, /\brisks?\b/i, 'List the main risks and how to reduce each one.']
    ]
  };
  const RESTRICTED = /\b(?:only use|use only|no other (?:libraries|packages|dependencies|tools)|without (?:any )?(?:external |third[- ]party )?(?:libraries|packages|dependencies)|standard library only)\b/i;
  const ORGANISATION = /\b(?:company|business|team|department|organi[sz]ation|b2b|b2c|startup|clients?|customers?|employees?|staff)\b/i;
  /* A short request that Improve already expanded (recognised by its closing points) needs no further points. */
  const COMPLETE = /\b(?:provide the (?:complete|corrected) code|brief comments to explain the logic|how the query works|well-(?:commented|structured) code|keep it practical and easy to act on|with a short explanation for each point|use simple explanations and practical examples|recommend the best choice for my needs)\b|\bwrite it in \[/i;
  /* Work that business considerations (KPIs, roles, timeline, risks) apply to: a plan, not a piece of text. */
  const PLAN_WORK = /\b(?:plans?|strateg\w*|(?:operating|business|pricing|revenue|sales) model|roadmap|proposal|framework|process(?:es)?|polic(?:y|ies)|initiative|programme|playbook|restructur\w*|reorgani[sz]\w*|expansion|launch)\b/i;
  /* A named written deliverable already states the output format. */
  const FORMAT_NAMED = /\b(?:menu|card|email|letter|post|article|blog|report|document|table|list|slides?|presentation|deck|outline|essay|summary|script|message|description|text|memo|brief|checklist|spreadsheet|chart|diagram|faq)\b/i;
  const CODING_SIGNS = /\b(?:api|script|app|application|function|program|endpoints?|database|code|class|service|backend|frontend)\b/i;
  const CHANGE_SIGNS = /\b(?:migrat\w*|deploy\w*|rollout|roll out|upgrade|cutover|go[- ]live)\b/i;
  const BUSINESS_SIGNS = /\b(?:operating model|business model|strategy|go[- ]to[- ]market|business plan|sales|revenue|customers?|pricing|process|team)\b/i;

  /** Same-length copy with quoted text, `code` and [placeholders] blanked, so rules never match inside them. */
  function mask(s) {
    return s.replace(/`[^`]*`|"[^"\n]*"|“[^”\n]*”|\[[^\]\n]*\]/g, function (m) { return m.replace(/[^\s]/g, '░'); });
  }

  function clauseEnd(s, from) {
    const rest = mask(s).slice(from);
    const m = rest.match(/[,.;:!?](?:\s|$)|\s(?:and|but|so|while)\s|$/);
    return from + (m ? m.index : rest.length);
  }

  /** Rewrites one sentence; records what was done. */
  function refineSentence(sentence, ctx, item) {
    let s = sentence;
    const hasNumber = /(?:^|[^A-Za-z\d])\d/.test(sentence);   // a value, not a name such as S3 or EC2
    const instructs = REQUIREMENT.test(sentence) || sentence.split(/[,;:]\s*|\s+and\s+/).some(function (c) { return IMPERATIVE.test(c.trim()); }) ||
      // An item of a requirement list ("1.2 Carriers table, etc.") is a requirement unless it describes something.
      (item && !ITEM_DESCRIPTION.test(sentence));
    if (!instructs) return sentence;
    RULES.forEach(function (rule) {
      if (ctx.count >= MAX_INLINE || (ctx.used[rule.id] || 0) >= MAX_PER_RULE) return;
      if (rule.measurable && hasNumber) return;
      if (rule.context && !rule.context.test(sentence) && !(rule.technicalOk && ctx.technical)) return;
      if (rule.unless && ctx.state.has(rule.unless)) return;
      const m = rule.re.exec(mask(s));
      if (!m) return;
      // Already clarified (by the user or an earlier improvement): "fast (target: …)".
      const found = s.substr(m.index, m[0].length);
      if (/^\s*(?:\(|of \[)/.test(s.slice(m.index + m[0].length)) || /^\s*\(/.test(s.slice(clauseEnd(s, m.index + m[0].length))) ||
          s.indexOf('(define "' + found) !== -1) return;
      let marker, next;
      if (rule.quantity) {
        if (/\[number\]/.test(s)) return;   // one number is asked for per sentence
        const noun = s.substr(m.index + m[0].length - m[1].length, m[1].length);
        if (!/[a-z]/.test(s.slice(0, m.index))) {
          marker = ' ([which ones])';   // "Some services will …": which services?
          next = s.slice(0, m.index + m[0].length) + marker + s.slice(m.index + m[0].length);
        } else {
          if (!DIRECTIVE.test(mask(s).slice(0, m.index))) return;   // only things the user asks for
          marker = '[number] ' + noun;
          next = s.slice(0, m.index) + marker + s.slice(m.index + m[0].length);
        }
      } else if (rule.replace) {
        marker = rule.replace;
        next = s.slice(0, m.index) + marker + s.slice(m.index + m[0].length);
      } else {
        marker = typeof rule.insert === 'function' ? rule.insert(found, ctx) : rule.insert;
        const at = rule.atClauseEnd ? clauseEnd(s, m.index + m[0].length) : m.index + m[0].length;
        next = s.slice(0, at) + marker + s.slice(at);
      }
      s = next;
      ctx.used[rule.id] = (ctx.used[rule.id] || 0) + 1;
      ctx.count++;
      ctx.changes.push({ kind: 'clarified', text: rule.change(found), marker: marker.trim(), need: rule.need || null, found: found.replace(/^[\s,;]+/, '').trim() });
      K.contentWords(found).forEach(function (w) { if ((rule.words || []).indexOf(w) !== -1 || rule.replace) ctx.replaced.push(w); });
    });
    // Responsibilities (business and planning work only; in code "must be handled" is the program's job).
    if (ctx.owners && ctx.owned < 3 && !/\bby\b/i.test(s)) {
      const m = PASSIVE.exec(mask(s));
      if (m) {
        const marker = ' by [owner or role]';
        s = s.slice(0, m.index + m[0].length) + marker + s.slice(m.index + m[0].length);
        ctx.owned++;
        const what = sentence.slice(0, m.index + m[0].length).replace(/^\W+/, '').trim();
        ctx.changes.push({ kind: 'responsibility', text: 'Asked who is responsible for "' + what + '".', marker: marker.trim(), need: 'Who is responsible for each action.', found: what });
      }
    }
    // Keep the sentence's own ending.
    if (/[.!?]\s*$/.test(sentence) && !/[.!?]\s*$/.test(s)) s = s.replace(/\s*$/, '.');
    return s;
  }

  function newContext(state) {
    const c = state.category.primary;
    const secondary = state.category.secondary || [];
    return {
      state: state, used: {}, count: 0, owned: 0, changes: [], replaced: [],
      owners: ['business', 'planning', 'other', 'research'].indexOf(c) !== -1 && secondary.indexOf('coding') === -1,
      technical: c === 'coding' || c === 'data_analysis' || c === 'technical_documentation' || secondary.indexOf('coding') !== -1 ||
        state.has('hasProgrammingLanguage')
    };
  }

  /** Refines each sentence of a stretch of one line, keeping its spacing exactly. */
  function refineStretch(text, ctx, item) {
    return K.sentenceSpans(text).map(function (sp, i) {
      const piece = text.slice(sp[0], sp[1]);
      const m = piece.match(/^(\s*)([\s\S]*?)(\s*)$/);
      return m[2] ? m[1] + refineSentence(m[2], ctx, item && i === 0) + m[3] : piece;
    }).join('');
  }

  /**
   * Rewrites every sentence of `text` (instructions only; fenced code is skipped).
   * List markers, headings and section numbers are kept exactly as written and
   * are never treated as sentences; list items count as requirements.
   */
  function refineText(text, ctx) {
    let fenced = false;
    return text.split('\n').map(function (line) {
      if (/^\s*```/.test(line)) {
        if ((line.match(/```/g) || []).length % 2 === 1) fenced = !fenced;
        return line;
      }
      if (fenced) return line;
      const lead = K.lineMarker(line);
      if (/#/.test(lead)) return line;   // a heading
      const body = line.slice(lead.length);
      const marks = K.inlineMarkers(body);
      if (!marks.length) return lead + refineStretch(body, ctx, Boolean(lead));
      let out = refineStretch(body.slice(0, marks[0].at), ctx, Boolean(lead));
      marks.forEach(function (mk, i) {
        out += body.slice(mk.at, mk.end) + refineStretch(body.slice(mk.end, i + 1 < marks.length ? marks[i + 1].at : body.length), ctx, true);
      });
      return lead + out;
    }).join('\n');
  }

  /* The task itself: the first sentence that is not a heading. */
  function taskSentence(text) {
    const line = text.split('\n').filter(function (l) { return l.trim() && !/^\s*#/.test(l) && !/:\s*$/.test(l); })[0] || '';
    return K.sentencesIn(line.slice(K.lineMarker(line).length))[0] || '';
  }

  function hasSections(text) {
    return text.split('\n').filter(function (l) { return /\d/.test(K.lineMarker(l)); }).length >= 2 ||
      text.split('\n').some(function (l) { return K.inlineMarkers(l).length > 0; });
  }

  function kindsOf(state, text) {
    const c = state.category.primary;
    const coding = c === 'coding' || (state.category.secondary || []).indexOf('coding') !== -1 || state.has('hasProgrammingLanguage') ||
      (c === 'data_analysis' && CODING_SIGNS.test(text));
    const kinds = [];
    const change = CHANGE_SIGNS.test(taskSentence(text)) || /\b(?:migration|deployment|rollout|upgrade|cutover) plan\b/i.test(text);
    if (change) kinds.push('change');
    if (coding && !change) kinds.push('coding');
    const organisational = c === 'business' || (c === 'planning' && ORGANISATION.test(text)) || (c === 'other' && BUSINESS_SIGNS.test(text) && ORGANISATION.test(text));
    if (!coding && organisational && PLAN_WORK.test(text) && !change) kinds.push('business');
    return kinds;
  }

  /** A sentence without its first letter and full stop, which change when sentences are joined. */
  function bodyOf(s) { return s.slice(1).replace(/\.$/, ''); }

  /** True for text that already carries points added by this module or a closing written by Improve. */
  function alreadyImproved(text) {
    return COMPLETE.test(text) || (/\bIn addition, /.test(text) && Object.keys(CONSIDERATIONS).some(function (k) {
      return CONSIDERATIONS[k].some(function (c) { return text.indexOf(bodyOf(c[2])) !== -1; });
    }));
  }

  /** What the task needs and does not mention yet (detailed prompts only). */
  function additions(state, text) {
    const out = { items: [], expectedOutput: null, closing: null, changes: [] };
    if (t.wordCount(text) < 20 || alreadyImproved(text)) return out;
    const kinds = kindsOf(state, text);
    // A task split into numbered sections: each section needs a way to tell it is done.
    if (hasSections(text) && (kinds.indexOf('coding') !== -1 || kinds.indexOf('change') !== -1 || kinds.indexOf('business') !== -1) &&
        !/\b(?:acceptance criteria|definition of done|done when)\b/i.test(text)) {
      out.items.push('For each part of the work, state its acceptance criteria: how to check that it is complete and correct.');
    }
    kinds.forEach(function (kind) {
      CONSIDERATIONS[kind].forEach(function (c) {
        if (out.items.length >= MAX_CONSIDERATIONS) return;
        if ((c[0] && !c[0].test(text)) || c[1].test(text)) return;
        // Never add something that conflicts with the user's restrictions.
        const item = c[3] && RESTRICTED.test(text) ? c[3] : c[2];
        if (out.items.indexOf(item) === -1) out.items.push(item);
      });
    });
    if (out.items.length) out.changes.push({ kind: 'added', text: 'Added what this kind of task needs and the prompt did not mention: ' + out.items.map(function (i) { return i.replace(/\.$/, '').toLowerCase(); }).join('; ') + '.', marker: bodyOf(out.items[0]) });
    const c = state.category.primary;
    if (!state.has('hasOutputFormat') && ['business', 'planning', 'technical_documentation', 'research'].indexOf(c) !== -1 && !/\b(?:output format|format:|present the result as)/i.test(text) &&
        !FORMAT_NAMED.test(text)) {
      out.expectedOutput = 'Present the result as [the format you need, e.g. a document with sections, a table or a slide outline].';
      out.changes.push({ kind: 'added', text: 'Asked for the expected output format, which the prompt does not state.', marker: out.expectedOutput, need: 'The expected output format.' });
    }
    const requirements = t.sentences(text).filter(function (s) { return REQUIREMENT.test(s); }).length;
    if (requirements >= 2 && !/\b(?:acceptance criteria|check (?:it|the result) against)\b/i.test(text)) {
      out.closing = 'Before you finish, check the result against each requirement above and state how each one is met.';
      out.changes.push({ kind: 'added', text: 'Added a final check against each stated requirement.', marker: out.closing });
    }
    return out;
  }

  /**
   * @param state    the improver's state (English prompts only)
   * @param text     the instruction text to rewrite
   * @param detailed whether considerations may be added (detailed prompts)
   */
  function refine(state, text, detailed, whole) {
    const ctx = newContext(state);
    const rewritten = refineText(text, ctx);
    // What the prompt already mentions is judged on the whole prompt, as written.
    const add = detailed ? additions(state, whole || text) : { items: [], expectedOutput: null, closing: null, changes: [] };
    return { text: rewritten, changes: ctx.changes.concat(add.changes), replaced: ctx.replaced, additions: add };
  }

  /** The additions as sentences, placed after the user's own text. */
  function additionSentences(add) {
    const out = [];
    if (add.items.length) out.push('In addition, ' + Para.lowerFirst(Para.sentences(add.items)));
    if (add.expectedOutput) out.push(add.expectedOutput);
    if (add.closing) out.push(add.closing);
    return out;
  }

  return { refine: refine, refineText: refineText, alreadyImproved: alreadyImproved, additionSentences: additionSentences, RULES: RULES };
});
