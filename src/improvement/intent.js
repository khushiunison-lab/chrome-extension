/*
 * Understanding an informal English request, after its spelling is corrected.
 *
 *   rewrite(text) -> { text, changes: [string] }
 *
 * Recognises what the user is asking for (the thing to make, the question, the requirements, who does
 * what, quantities) when it is written as a run-on, in note form or in an unusual word order, and
 * writes it as a normal request. It is layout and grammar, not new content.
 *
 * Guard: every word and number of the original must still be there, and the only words that may be
 * added are the connecting words in ADDED. A rewrite that breaks either rule is dropped.
 */
PromptCraft.define('improveIntent', function (require) {
  'use strict';
  const protect = require('improveProtect');

  const ADDED = new Set(('a an the and or is are am was does do did to of for in on at with that which can let send create write tell me saying named have has i it how why what ' +
    'vegetarian users').split(' '));
  /* Words a rewrite may leave out, because the new sentence already says them. */
  const DROPPED = new Set(('i we want need would like to a an the make me give create build please also name is so and then that have my you can should do get').split(' '));

  const BUILD = 'website|web app|app|application|system|software|platform|portal|tool|dashboard|online store|store|landing page|page|form|chatbot|bot|game|calculator|logo|banner|poster|database|extension|api';
  const BUSINESS = 'shop|store|gym|restaurant|cafe|school|college|hospital|clinic|company|startup|business|bakery|salon|hotel|library|photographer|freelancer|client|boutique|studio|bank|farm|gallery|agency|website|app|project|presentation|interview';
  const ROLE = 'owner|admin|administrator|manager|user|customer|member|teacher|student|parent|doctor|patient|nurse|driver|employee|staff|seller|buyer|client|guest|visitor|trainer|author|editor|agent|receptionist|librarian|hr';
  const ACTION = 'add|track|manage|register|generate|search|edit|delete|remove|book|upload|download|export|import|print|update|view|see|store|save|send|receive|get|pay|order|create|assign|approve|check|mark|schedule|cancel|share|filter|sort|login|log in|sign up|browse|read|write|post|rate|review|chat|message|call|issue|return|borrow|collect|calculate|record';
  const UNCOUNTED = /^(?:attendance|information|money|stock|inventory|progress|data|salary|homework|performance|history|feedback|status|payroll|news|staff|content|location|weather|everything|all|it|them|\w+s)$/i;

  function plural(n) {
    if (UNCOUNTED.test(n)) return n;
    if (/(?:s|x|z|ch|sh)$/i.test(n)) return n + 'es';
    if (/[^aeiou]y$/i.test(n)) return n.slice(0, -1) + 'ies';
    return n + 's';
  }
  function article(phrase) { return (/^(?:[aeio]|u(?!se|ni|til)|hour|sql\b|hr\b|html)/i.test(phrase) ? 'an ' : 'a ') + phrase; }
  function join(list) {
    if (list.length < 3) return list.join(' and ');
    return list.slice(0, -1).join(', ') + ', and ' + list[list.length - 1];
  }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function lower(s) { return /^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s; }

  /* ---------- requirements in note form: "members add, payment track, owner see report" ---------- */

  function requirement(seg) {
    const s = seg.replace(/^(?:also|and|then|plus)\s+/i, '').replace(/\s+(?:also|too)$/i, '').trim();
    let m = new RegExp('^(?:the\\s+)?(' + ROLE + ')s?\\s+(?:can\\s+|should\\s+|will\\s+)?(' + ACTION + ')s?\\s+(.+)$', 'i').exec(s);
    if (m) {
      const who = /^(?:owner|admin|administrator|manager|hr|receptionist|librarian|staff)$/i.test(m[1]) ? 'the ' + m[1].toLowerCase() : plural(m[1].toLowerCase());
      const what = /^\w+$/.test(m[3]) && !/^(?:overdue|pending|available|online|offline|everything|all|it|them)$/i.test(m[3]) ? plural(m[3]) : m[3];
      return { does: 'let ' + who + ' ' + m[2].toLowerCase() + ' ' + what };
    }
    // "return date reminder"
    m = /^((?:\w+\s+){1,2})(reminder|notification|alert)s?$/i.exec(s);
    if (m) return { does: 'send ' + lower(m[1]) + plural(m[2].toLowerCase()) };
    m = /^(reminder|notification|alert|email|sms|message)s?\s+(when|if|before|after|for|on)\s+(.+)$/i.exec(s);
    if (m) {
      const due = /^(\w+)\s+(?:is\s+|are\s+)?(due|overdue|late|ready|available|low|empty|full)$/i.exec(m[3]);
      const about = due ? plural(due[1]) + (/^(?:stock|inventory|money|salary)$/i.test(due[1]) ? ' is ' : ' are ') + due[2] : m[3];
      return { does: 'send ' + plural(m[1].toLowerCase()) + ' ' + m[2].toLowerCase() + ' ' + about };
    }
    m = new RegExp('^((?:\\w+\\s+)?\\w+)\\s+(' + ACTION + ')$', 'i').exec(s);
    if (m && !new RegExp('^(?:' + ACTION + ')\\b', 'i').test(m[1])) {
      return { does: m[2].toLowerCase() + ' ' + m[1].replace(/\w+$/, function (w) { return plural(w); }).toLowerCase() };
    }
    if (new RegExp('^(?:' + ACTION + ')\\s+\\w', 'i').test(s)) return { does: lower(s) };
    return null;
  }

  const HEAD = new RegExp('^(?:(?:i|we)\\s+(?:want|need)\\s+|need\\s+|want\\s+|create\\s+|make\\s+|build\\s+|develop\\s+|design\\s+)?(?:an?\\s+)?((?:(?!for\\b|with\\b|that\\b)[A-Za-z-]+\\s+){0,3}(?:' + BUILD + '))(\\s+for\\s+(?:an?\\s+|the\\s+|my\\s+|our\\s+)?[A-Za-z][A-Za-z ]{1,40}?)?\\s*[.:,;-]\\s+(.+)$', 'i');

  function noteForm(s) {
    if (/\n/.test(s)) return null;
    const m = HEAD.exec(s.replace(/[.\s]+$/, ''));
    if (!m) return null;
    const parts = m[3].split(/\s*[,;.]\s*|\s+(?=also\s)|\s+and\s+(?=\w+\s+\w+)/i).map(function (p) { return p.trim(); }).filter(Boolean);
    if (parts.length < 2) return null;
    const found = parts.map(requirement);
    if (found.some(function (f) { return !f; })) return null;
    const what = /^(?:software)$|\ssoftware$/i.test(m[1]) ? lower(m[1]) : article(lower(m[1]));
    return 'Create ' + what + business(m[2] || '') + ' that can ' + join(found.map(function (f) { return f.does; })) + '.';
  }

  /** " for gym" → " for a gym". */
  function business(s) {
    return s.replace(new RegExp('\\b(for)\\s+(?!(?:an?|the|my|our|your|his|her|their|this|that|some|any|each|every)\\b)((?:(?:small|new|local|online|coffee|book|flower|clothing|shoe|pet|tea|grocery|dental|fitness|law|tech|travel|food|job|mobile|medical|little|big|family|primary|high)\\s+)*(?:' + BUSINESS + '))(?=\\s*(?:$|[.,;:!?]|(?:with|named|called|in|that|where|which|name)\\b))', 'gi'),
      function (m, f, n) { return f + ' ' + article(n); });
  }

  /* ---------- details added as fragments: "diet plan veg, lose weight, no sugar, 1500 calories" ---------- */

  function fragments(s) {
    const m = /^((?:give me|create|make|suggest|plan|write|i need|i want)(?:\s+me)?)\s+(?:an?\s+)?((?:\w+\s+){0,2}(?:plan|recipe|menu|chart))(?:\s+(veg|vegetarian|vegan|simple|healthy|cheap|weekly|daily))?\s*,\s*(.+?)[.\s]*$/i.exec(s);
    if (!m || /\n/.test(s)) return null;
    const kind = [];
    const goals = [];
    const limits = [];
    if (m[3]) kind.push(m[3]);
    const ok = m[4].split(/\s*,\s*(?:and\s+)?/).every(function (f) {
      if (/^(?:veg|vegetarian|vegan|simple|healthy|cheap|weekly|daily)$/i.test(f)) kind.push(f);
      else if (/^(?:to\s+)?(?:lose|gain|build|reduce|increase|improve|maintain|control)\s+\w+(?:\s+\w+)?$/i.test(f)) goals.push(lower(f).replace(/^to\s+/, ''));
      else if (/^(?:no|without|only|less|low|high)\s+\w+(?:\s+\w+)?$/i.test(f) || /^\d[\d,]*\s+\w+$/.test(f)) limits.push(lower(f));
      else return false;
      return true;
    });
    if (!ok) return null;
    const type = kind.map(function (k) { return /^veg$/i.test(k) ? 'vegetarian' : lower(k); }).join(', ');
    return cap(m[1]) + ' ' + article((type ? type + ' ' : '') + lower(m[2])) + (goals.length ? ' to ' + join(goals) : '') + (limits.length ? (goals.length ? ',' : '') + ' with ' + join(limits) : '') + '.';
  }

  /* ---------- sentence rules ---------- */

  const THING = 'email|letter|essay|article|story|poem|report|speech|message|application|blog post|summary|caption|presentation|script';
  const PERSON = 'beginner|student|teacher|developer|designer|freelancer|fresher|doctor|engineer|manager|parent|writer|founder|nurse|vegetarian|vegan';
  const JOINS = /(?:\b(?:that|because|if|and|as|since|when|but|so|where|while|what|who|whom|which|how|why|than|until|before|after|though|although|or|think|say|saying|know|like|tell|things?|all|until|once)|[,.;:!?(]|^)\s*$/i;

  const RULES = [
    // "how I can learn …" → "How can I learn …?"
    [new RegExp('(^|[.!?]\\s+)how\\s+(I|we)\\s+(can|should|could|do)\\s+', 'gi'), function (m, a, who, v) { return a + 'How ' + v.toLowerCase() + ' ' + who + ' '; }],
    [/([a-z]{2,})(\s*,)?\s+how\s+(I|we)\s+(can|should|could)\s+(?=\w)/g, function (m, before, comma, who, v) {
      return /^(?:know|explain|me|understand|about|on|learn|see|and|is|guide|describe|of|to|or|not|sure|show|tell|teach|wondering)$/i.test(before) && !comma ? m : before + '. How ' + v + ' ' + who + ' ';
    }],
    // "… Python fast I am beginner" → two sentences
    [/\s+I\s+am\s+/g, function (m, at, all) { return JOINS.test(all.slice(0, at)) ? m : '. I am '; }],
    [new RegExp('\\bI\\s+am\\s+(?=(?:(?:complete|total|new|college|school|software|web)\\s+)*(?:' + PERSON + ')\\b)', 'g'), 'I am a '],
    [/\bI am a (?=engineer\b)/g, 'I am an '],
    [/([a-z])(\s*,)?\s+(only\s+)?(\d+\s+\w+(?:\s+(?:daily|per day|a day|per week|a week))?)\s+have\b/gi, function (m, b, c, only, q) { return b + ', and I have ' + (only ? only.toLowerCase() : '') + q; }],
    // "which app good" → "which app is good"; "React vs Angular which is better" → "React vs Angular: which is better"
    [/\bwhich\s+(?!(?:is|are|one|of|to|was|has|can|will|should)\b)(\w+)\s+(good|best|better)\b/gi, 'which $1 is $2'],
    [/\bwhich\s+(better|best|good)\b/gi, 'which is $1'],
    [/^(\S.*?\b(?:vs\.?|versus|or)\s+\S+)\s*,?\s+which\s+(one\s+)?is\s+/i, '$1: which $2is '],
    [/^(compare\s+.+?)(?:\s*,)?\s+(?<!and tell me )which\s+(one\s+)?is\s+(better|best|cheaper|faster)/i, '$1 and tell me which $2is $3'],
    [/^(.+?[a-z])\s*,?\s+why\s*[?.]*$/i, function (m, a) { return /[.!?]\s/.test(a) || /\b(?:and|or|explain|say|know|tell|me|reasons?|understand|is|that)$/i.test(a) ? m : a + '. Why?'; }],
    // "Make me an email to my boss that I can't come" → "Write an email to my boss saying that …"
    [new RegExp('^(?:please\\s+)?(?:make|create|give|do|prepare)\\s+(?:me\\s+)?(an?\\s+(?:' + THING.replace('|presentation', '') + '))\\b', 'i'), 'Write $1'],
    [/\b((?:email|letter|message|application)\s+to\s+(?:\w+\s+){1,4}?)that\s+(?=(?:I|we|he|she|they|it|my|our|the)\b)/i, '$1saying that '],
    [/([a-z\uE000-\uF8FF])\s+it\s+(?=(?:returns|crashes|shows|gives|throws|stops|fails|does not|doesn't|is not|isn't)\b)/g, function (m, a, at, all) { return JOINS.test(all.slice(0, at + 1)) ? m : a + '. It '; }],
    [/([a-z])\s+it's\s+(?=(?:not|giving|showing|crashing|throwing|returning)\b)/g, function (m, a, at, all) { return JOINS.test(all.slice(0, at + 1)) ? m : a + ". It's "; }],
    // what the user wants made, said as a wish
    [/^(?:i|we)\s+(?:want|need|would like)\s+to\s+(create|build|make|write|design|develop|generate)\s+/i, function (m, v) { return cap(v.toLowerCase()) + ' '; }],
    [new RegExp('^(?:(?:i|we)\\s+)?(?:need|want)\\s+(an?\\s+(?:(?!for\\b|with\\b)[A-Za-z-]+\\s+){0,3}?(?:' + BUILD + '))(?=\\s+(?:where|with|that|for|to|in)\\b|\\s*[.,]|\\s*$)', 'i'), 'Create $1'],
    [new RegExp('^((?:(?!(?:an?|the|my|for|with|that|create|make|write|build|design|is|are|how|what|explain|describe|fix|compare|best|give|show|list|find|update|open|test|review)\\b)[A-Za-z-]+\\s+){0,2}(?:website|app|landing page|web app|chatbot))(?=\\s+(?:for|with|where)\\b)', 'i'), function (m, n) { return 'Create ' + article(lower(n)); }],
    // "coffee shop name is Brewhaus" → "coffee shop named Brewhaus"
    [new RegExp('\\b((?:' + BUSINESS + '|brand|cat|dog|daughter|son|friend))\\s+(?:whose\\s+)?name\\s+(?:is\\s+)?(?=[A-Z])', 'g'), '$1 named '],
    // "essay on climate change 500 words" → "essay of 500 words on climate change"
    [/\b(essay|article|story|report|speech|presentation|summary|paragraph|blog post|poem|script|letter)\s+((?:on|about)\s+[^,.;\n]+?)\s+(\d[\d,]*\s+(?:words|slides|pages|lines|paragraphs|minutes))(?=\s*(?:$|[.,;]|for\b|in\b))/i, '$1 of $3 $2'],
    // list without "and": "with online ordering and gallery" → "and a gallery"
    [/\b(with\s+[a-z]+(?:\s+[a-z]+)?\s+and)\s+(gallery|menu|blog|shop|dashboard|calendar|chatbot|map|cart|contact form|contact page|login page|admin panel|search bar|booking form)\b/gi, function (m, a, n) { return a + ' ' + article(n); }],
    [/\b(for|of)\s+(?:(school|college|university|high school)\s+)(student|teacher)\b/gi, '$1 $2 $3s']
  ];

  const ASKS = /^(?:how|what|why|when|where|who|which|whose|can|could|should|would|is|are|do|does|did|will)\b/i;

  function finish(s, restore) {
    return s.split(/(?<=[.!?])\s+(?=[A-Z-])/).map(function (x, i, all) {
      const t = x.trim();
      const asks = ASKS.test(t) || /:\s*which\b[^.]*$/i.test(t);
      if (asks && /\.$/.test(t) && !/\betc\.$/.test(t)) return t.replace(/\.+$/, '?');
      // Nothing is added after a link, code or text given after a colon.
      if (i === all.length - 1 && /[A-Za-z0-9%]$/.test(/[\uE000-\uF8FF]$/.test(t) ? restore(t).replace(/^.*\s(?=\S+$)/, '').replace(/^(?=.*[^A-Za-z]).*$/, '') : t) && (!/:\s/.test(t) || asks)) return t + (asks ? '?' : '.');
      return t;
    }).join(' ');
  }

  /* ---------- the guard ---------- */

  /* The same word in another form: "payment" / "payments", "category" / "categories". */
  function same(x, y) {
    if (x === y) return true;
    const n = Math.min(x.length, y.length);
    if (n < 3 || /\d/.test(x + y) || Math.abs(x.length - y.length) > (n < 4 ? 1 : 3)) return false;
    let p = 0;
    while (p < n && x[p] === y[p]) p++;
    return p >= (n < 5 ? n : n - 1);
  }
  const list = function (s) { return s.toLowerCase().match(/[a-z]+(?:['’][a-z]+)?|\d[\d,]*|[-]/g) || []; };

  function faithful(before, after) {
    const a = list(before);
    const b = list(after);
    const within = function (w, set) { return set.some(function (x) { return same(w, x); }); };
    const marks = function (x) { return (x.match(/[-]/g) || []).join(''); };
    return marks(before) === marks(after) &&
      a.every(function (w) { return within(w, b) || DROPPED.has(w) || (w === 'veg' && b.indexOf('vegetarian') !== -1); }) &&
      b.every(function (w) { return within(w, a) || ADDED.has(w); });
  }

  /* ---------- entry point ---------- */

  function rewrite(text) {
    const none = { text: text, changes: [] };
    const masked = protect.mask(text);
    if (!masked || /\n/.test(masked.text) || masked.text.length > 1200) return none;
    const s = masked.text;
    const whole = noteForm(s) || fragments(s);
    let out = whole;
    if (!out) {
      out = s;
      RULES.forEach(function (r) {
        const next = out.replace(r[0], r[1]);
        if (next !== out && faithful(out, next)) out = next;
      });
      out = business(out);
      // Unformatted code after the request is set apart with a colon.
      out = out.replace(/([a-z])\s+([-])\s*$/, function (m, a, c) { return protect.codeRun(masked.restore(c)) ? a + ': ' + c : m; });
    }
    if (!faithful(s, out)) out = s;
    out = cap(out);
    const changed = out !== cap(s);
    out = finish(out, masked.restore);
    const restored = masked.restore(out);
    if (!changed) return { text: restored, changes: [] };
    return { text: restored, changes: [whole ? 'Understood your notes as one request and wrote each requirement as a clear point of it.' : 'Reworded the request as clear, complete sentences; its meaning is unchanged.'], structured: Boolean(whole) };
  }

  /** Text whose spelling is right but that is still written as notes ("app for gym. members add, owner see report"). */
  function isNotes(text) {
    const masked = protect.mask(text);
    return Boolean(masked && (noteForm(masked.text) || fragments(masked.text)) ||
      masked && /^how\s+(?:i|we)\s+(?:can|should|could)\b|\bi\s+am\s+(?:beginner|student)\b/i.test(masked.text));
  }

  return { rewrite: rewrite, isNotes: isNotes, faithful: faithful };
});
