/*
 * Spelling and grammar correction, before a prompt is improved (offline, deterministic).
 *
 *   correct(text) -> { text, changes: [{kind, from, to}], uncertain: [word], significant, language }
 *
 * Order: protect code, names, links and quotes (protect.js) → known mistakes → words that are wrong
 * in their context → unknown words compared with the word list → common grammar mistakes.
 *
 * A word is corrected only with a known mistake or one clearly best match. Anything else stays as
 * written; a word with several equally likely corrections is reported in `uncertain`.
 * English gets all steps. Hindi, Gujarati and their romanized forms get known mistakes only.
 * `significant` is false when only capitals or spacing would change; `language` is the rule set used.
 */
PromptCraft.define('improveCorrector', function (require) {
  'use strict';
  const language = require('language');
  const protect = require('improveProtect');
  const data = require('improveCorrections');
  const words = require('improveWordList');

  const MIN_LENGTH = 5;     // shorter words have too many neighbours: only known mistakes are corrected
  const MAX_LOOKUPS = 80;   // unknown words compared with the list in one prompt
  const WORD = /[A-Za-z]+(?:['’][A-Za-z]+)*/g;

  /* The entry for a word of the prompt. Own entries only: "constructor" is also an inherited member of every object. */
  function entry(table, word) {
    return Object.prototype.hasOwnProperty.call(table, word) ? table[word] : null;
  }

  /* ---------- word list (built on first use) ---------- */

  /* The letters of a word as bits: two words that differ in many letters need no closer comparison. */
  function letters(w) {
    let bits = 0;
    for (let i = 0; i < w.length; i++) bits |= 1 << (w.charCodeAt(i) - 97);
    return bits;
  }
  function bitCount(n) {
    let c = 0;
    for (let x = n; x; x &= x - 1) c++;
    return c;
  }

  let lists = null;
  function load() {
    if (lists) return lists;
    const core = words.CORE.split(' ');
    const common = words.COMMON.split(' ');
    const known = new Set(core.concat(common, data.FREQUENT));
    const byLength = {};
    const added = new Set();   // a word listed twice would be its own rival
    const add = function (list, tier) {
      list.forEach(function (w) {
        if (w.length < 4 || w.indexOf("'") !== -1 || added.has(w)) return;
        added.add(w);
        (byLength[w.length] = byLength[w.length] || []).push({ word: w, tier: tier, letters: letters(w) });
      });
    };
    add(data.FREQUENT, -1);
    add(core, 0);
    add(common, 1);
    // Places and languages are corrected too ("austrlia"); names of people and companies never are.
    add(data.PLACES, 1);
    data.PLACES.forEach(function (w) { known.add(w); });
    const names = words.NAMES.split(' ');
    lists = { known: known, names: new Set(names), rare: new Set(words.RARE.split(' ')), byLength: byLength };
    return lists;
  }

  const ENDINGS = ['s', 'es', 'ed', 'd', 'ing', 'ly', 'er', 'ers', 'est', 'ness', 'less', 'ful', 'able', 'ism', 'ist', 'ists', 'al', 'ally', 'ic', 'ish', 'y', 'ment', 'ments', 'ation', 'ity'];
  const STARTS = ['un', 're', 'non', 'pre', 'anti', 'multi', 'sub', 'super', 'over', 'under', 'inter', 'micro', 'auto', 'dis', 'mis', 'out', 'semi', 'mini', 'meta', 'photo', 'bio', 'geo'];

  const BRITISH = [[/([iy])s(e[sdr]?|ing|ations?|able|ers)$/, '$1z$2'], [/tre(s?)$/, 'ter$1'], [/our/, 'or'], [/ll(ed|ing|er|ers)$/, 'l$1'], [/ogue(s?)$/, 'og$1']];

  /** A real word: in the lists, or built from a listed word with a regular prefix or ending, or a compound of two. */
  function isWord(w) {
    const L = load();
    const listed = function (x) { return L.known.has(x) || L.rare.has(x); };
    // British spelling ("normalised", "kilometres", "colourful") is correct too.
    const has = function (x) {
      return listed(x) || (/[iy]s(?:e|ing|ation|able)|tre|our|ll|ogue/.test(x) && BRITISH.some(function (b) { const us = x.replace(b[0], b[1]); return us !== x && listed(us); }));
    };
    if (has(w) || L.names.has(w)) return true;
    if (/[^aeiou]ys$/.test(w) && has(w.slice(0, -2) + 'ies')) return false;   // "storys"
    for (let i = 0; i < ENDINGS.length; i++) {
      const e = ENDINGS[i];
      if (w.length - e.length < 4 || !w.endsWith(e)) continue;
      const stem = w.slice(0, -e.length);
      if (has(stem) || (/^[aeiy]/.test(e) && (has(stem + 'e') || has(stem + 'y')))) return true;
      if (/i$/.test(stem) && has(stem.slice(0, -1) + 'y')) return true;
    }
    for (let i = 0; i < STARTS.length; i++) {
      if (w.length - STARTS[i].length >= 5 && w.startsWith(STARTS[i]) && has(w.slice(STARTS[i].length))) return true;
    }
    for (let i = 4; i <= w.length - 4; i++) if (L.known.has(w.slice(0, i)) && L.known.has(w.slice(i))) return true;
    return false;
  }

  /* ---------- how likely one word was mistyped as another ---------- */

  const VOWEL = /[aeiouy]/;
  const SIMILAR = ['cs', 'ck', 'sz', 'gj', 'mn', 'td', 'fv', 'kq', 'bp', 'xs', 'hg'];
  const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
  const NEAR = new Set();
  ROWS.forEach(function (row, r) {
    for (let i = 0; i < row.length; i++) {
      if (row[i + 1]) NEAR.add(row[i] + row[i + 1]).add(row[i + 1] + row[i]);
      const below = ROWS[r + 1] || '';
      [below[i], below[i - 1]].forEach(function (b) { if (b) NEAR.add(row[i] + b).add(b + row[i]); });
    }
  });
  SIMILAR.forEach(function (p) { NEAR.add(p).add(p[1] + p[0]); });

  function swapCost(a, b) {
    if (VOWEL.test(a) && VOWEL.test(b)) return 0.8;
    return NEAR.has(a + b) ? 0.9 : 1.2;
  }
  /* A missing or extra letter: cheap when it only doubles its neighbour. */
  function gapCost(c, before, after) { return c === before || c === after ? 0.5 : VOWEL.test(c) ? 0.8 : 1; }

  /** Weighted edit distance with transpositions; stops early above `limit`. */
  function distance(typed, word, limit) {
    const n = typed.length;
    const m = word.length;
    const d = [[0]];
    let before = 0;   // best cost of the previous row: a swapped pair continues from there
    for (let j = 1; j <= m; j++) d[0][j] = d[0][j - 1] + gapCost(word[j - 1], word[j - 2], word[j]);
    for (let i = 1; i <= n; i++) {
      d[i] = [d[i - 1][0] + gapCost(typed[i - 1], typed[i - 2], typed[i])];
      let best = d[i][0];
      for (let j = 1; j <= m; j++) {
        const a = typed[i - 1];
        const b = word[j - 1];
        let v = a === b ? d[i - 1][j - 1] : d[i - 1][j - 1] + swapCost(a, b);
        v = Math.min(v, d[i - 1][j] + gapCost(a, typed[i - 2], typed[i]), d[i][j - 1] + gapCost(b, word[j - 2], word[j]));
        if (i > 1 && j > 1 && a === word[j - 2] && typed[i - 2] === b && a !== b) v = Math.min(v, d[i - 2][j - 2] + 0.7);
        d[i][j] = v;
        if (v < best) best = v;
      }
      if (best > limit && before + 0.7 > limit) return Infinity;
      before = best;
    }
    return d[n][m] + (typed[0] === word[0] ? 0 : 0.5);
  }

  const GAP = 0.3;   // how much better the best match must be than the next one

  /** {to} for one clear match, {unsure: true} for several, or null. */
  const looked = new Map();
  function lookup(w) {
    if (!looked.has(w)) {
      if (looked.size > 2000) looked.clear();
      looked.set(w, search(w));
    }
    return looked.get(w);
  }

  /** Four letters are too few for a general search: only a swapped pair or one missing letter of an everyday request word. */
  function short(w) {
    const found = data.FREQUENT.filter(function (f) {
      if (f[0] !== w[0] || f.length < 4 || f.length > 5) return false;
      return distance(w, f, 1.05) <= 1.05 && (f.length === 5 || letters(f) === letters(w));
    });
    return found.length === 1 ? { to: found[0] } : found.length ? { unsure: true } : null;
  }

  function search(w) {
    const limit = w.length < 7 ? 1.05 : w.length < 9 ? 1.65 : 2.1;
    const L = load();
    const found = [];
    const bits = letters(w);
    const most = w.length < 7 ? 2 : 4;   // letters that the allowed edits can change
    // "photografer", "fisics": f written for ph.
    const ph = w.replace(/f/g, 'ph');
    if (ph !== w && L.known.has(ph)) return { to: ph };
    // "storys", "citys": the plural written without changing y.
    const ies = /[^aeiou]ys$/.test(w) ? w.slice(0, -2) + 'ies' : '';
    if (ies && L.known.has(ies)) return { to: ies };
    if (w.length < MIN_LENGTH) return short(w);
    for (let len = Math.max(4, w.length - 2); len <= w.length + 2; len++) {
      (L.byLength[len] || []).forEach(function (e) {
        if (bitCount(bits ^ e.letters) > most) return;
        // Rare words count as a little further away, the words of everyday requests as a little nearer.
        const extra = e.tier > 0 ? 0.25 : e.tier < 0 ? -0.35 : 0;
        const real = distance(w, e.word, limit - Math.max(extra, 0));
        if (real + Math.max(extra, 0) <= limit) found.push({ word: e.word, cost: real + extra });
      });
    }
    if (!found.length) return null;
    found.sort(function (a, b) { return a.cost - b.cost || (a.word < b.word ? -1 : 1); });
    const rival = found[1] && found[1].cost - found[0].cost < GAP;
    const best = found[0].word;
    return rival ? { unsure: true } : { to: data.PLACES.indexOf(best) === -1 ? best : data.DISPLAY[best] };
  }

  /* ---------- which language rules apply ---------- */

  /* Frequent words of other languages in Latin script. Two of them: the text is not treated as English. */
  const FOREIGN = new Set(('el la los las un una unos del que por para como sobre pero con mi es y le les des du une est sur pour dans avec mon et ou je ' +
    'der die das und ist nicht ein eine mit von zu ich auf den il lo gli che di per sono della o os uma em com nao não ao het een van niet en voor op ' +
    'att och det som').split(' '));

  function isEnglish(text, lang) {
    if (/[^\u0000-ɏ\s\p{P}\p{S}\p{N}-]/u.test(text)) return false;
    if (/[àâäçéèêëîïôöùûüÿñœæß¿¡]/i.test(text)) return false;
    if (lang !== 'en' && lang !== 'other' && lang !== 'unknown') return false;
    const L = load();
    const list = (text.toLowerCase().match(WORD) || []).slice(0, 60);   // enough to tell the language
    const foreign = list.filter(function (w) { return FOREIGN.has(w) && !L.known.has(w); });
    if (foreign.length >= 2) return false;
    // Words that are English, or become English with one clear correction, must be the majority.
    let good = 0;
    list.forEach(function (w) { if (isWord(w) || data.KNOWN.has(w) || entry(data.DEPENDS, w) || (w.length >= MIN_LENGTH && (lookup(w) || {}).to)) good++; });
    return list.length > 0 && good / list.length >= (foreign.length ? 0.8 : 0.6);
  }

  /* ---------- correcting ---------- */

  function likeCase(from, to) {
    if (/[A-Z]/.test(to)) return to;
    return /^[A-Z]/.test(from) ? to.charAt(0).toUpperCase() + to.slice(1) : to;
  }

  const NAMED = /\b(?:named|called|name(?:\s+is|\s*[:=])|mr\.?|mrs\.?|ms\.?|dr\.?|dear|brand|company|by)\s+$/i;
  /* A prompt about spelling itself quotes mistakes on purpose. */
  const ABOUT_SPELLING = /\b(?:spell(?:s|ed|ing|ings)?|spelt|misspell\w*|typos?)\b/i;

  function spelling(text, log, uncertain) {
    let s = text;
    data.PHRASES.forEach(function (p) {
      s = s.replace(p.re, function (m) { const to = likeCase(m, p.to); log('spelling', m, to); return to; });
    });
    let lookups = 0;
    s = s.replace(WORD, function (w, at) {
      const low = w.toLowerCase().replace(/’/g, "'");
      const before = s.slice(0, at);
      const isStart = !before.trim() || /[.!?:]\s*$|\n\s*$/.test(before);
      const isName = /^[A-Z]/.test(w) && !isStart;
      if (NAMED.test(before) && !/\b(?:brand|company|by)\s+$/i.test(before)) return w;
      // Joined to a number, hyphen or protected text ("co2", "x-ray"): not a word of its own.
      if (/[\d\--_]$/.test(before) || /^[\d\-_-]/.test(s.slice(at + w.length))) return w;
      let to = data.KNOWN.get(low) || null;
      const depends = to ? null : entry(data.DEPENDS, low);
      if (depends) {
        const rule = depends.filter(function (r) { return r.re.test(s); })[0];
        if (rule) to = rule.to;
        else { uncertain.push(w); return w; }
      }
      if (!to && !isName && low.length >= 4 && low.indexOf("'") === -1 && !isWord(low) && lookups < MAX_LOOKUPS) {
        lookups++;
        const r = lookup(low);
        if (r && r.to) to = r.to;
        else if (r && r.unsure) uncertain.push(w);
      }
      if (!to) return w;
      const out = likeCase(w, to);
      if (out !== w) log('spelling', w, out);
      return out;
    });
    data.CONTEXT.forEach(function (r) {
      s = s.replace(r.re, function (m) {
        const args = arguments;
        const at = args[args.length - 2];
        if (r.not && r.not.test(typeof at === 'number' ? s.slice(0, at + m.length).replace(/\s+$/, '') : '')) return m;
        if (r.not && typeof at === 'number' && r.not.test(s.slice(0, at).replace(/\s+$/, ''))) return m;
        const to = likeCase(m, r.to.replace(/\$1/g, args[1]));
        if (r.key) log('spelling', r.key, r.toWord); else log('spelling', m, to);
        return to;
      });
    });
    return s;
  }

  /* ---------- grammar ---------- */

  /* Things one can ask for: "write essay" → "write an essay". */
  const THING = 'essay|email|letter|poem|story|article|report|speech|blog|post|summary|paragraph|song|script|program|function|query|app|application|website|webpage|page|form|logo|' +
    'chatbot|calculator|game|quiz|presentation|plan|timetable|schedule|resume|caption|description|template|checklist|proposal|budget|dashboard|system|banner|poster|agenda|itinerary|recipe|generator';
  const MAKE = 'write|create|make|build|design|develop|generate|draft|prepare|give me|give|make me|write me|create me|need|want|plan|suggest|suggest me';
  const NOT_BEFORE = 'a|an|the|my|our|your|his|her|their|its|this|that|these|those|some|any|each|every|all|no|one|two|three|me|us|more|another|and|or|for|to|of|in|on|with|about|from|by|only|not|it|them';
  const ARTICLE_THING = new RegExp('(^|[.!?,]\\s+|\\b(?:please|to|you|i|we|me|and)\\s+)(' + MAKE + ')\\s+(?!(?:' + NOT_BEFORE + ')\\b)((?:(?!(?:' + NOT_BEFORE + ')\\b)[A-Za-z-]+\\s+){0,3}?(?:' + THING + '))(?=\\s*(?:$|[.,;:!?\\n]|(?:for|on|about|to|with|that|which|in|using|of|from|where|like|by|as|and)\\b|\\d))', 'gi');
  const VOWEL_SOUND = /^(?:a|e(?!u|we)|i|o(?!ne\b|nce\b)|u(?!se|ni(?!n|m)|sa|ti|rl|k\b|til)|hour|honest|honor|honour|heir|mba|mp3|fbi|html|xml|ssd|sms|seo|nda|npm)/i;
  const CONSONANT_SOUND = /^(?:eu|one\b|once\b|ewe|(?!sql\b)[bcdfgjklmnpqrstvwxyz]|h(?!our|onest|onor|eir))/i;
  const UNIT = 'word|page|day|week|month|year|hour|minute|slide|question|line|point|student|people|step|idea|example|image|item|paragraph|sentence|chapter|calorie|rupee|dollar|photo|member|user|product|topic|tip|reason|time|cup|bottle';
  const UNIT_OF = 'essay|article|story|trip|plan|tour|course|report|itinerary|speech|blog|summary|presentation|challenge|workout|diet|letter|guide|schedule|program|tutorial|poem|quiz|video|vacation|holiday|internship';
  const SUBJECT_VERB = 'fill|add|enter|click|open|see|want|need|select|upload|choose|submit|login|book|view|get|pay|register|search|create|make|use|buy|order|type|log';
  const THIRD = { crash: 'crashes', work: 'works', show: 'shows', give: 'gives', return: 'returns', stop: 'stops', open: 'opens', fail: 'fails', take: 'takes', run: 'runs', need: 'needs', load: 'loads', close: 'closes' };

  function plural(u) { return u === 'people' ? u : u + 's'; }

  const GRAMMAR = [
    // repeated word ("the the")
    [/\b(the|a|an|to|of|in|is|and|for|with|on|my|i|it|me|you|at|from)\s+\1\b/gi, '$1'],
    [/\bi\s+can\s*not\b/g, 'I cannot'],
    [/\bits\s+(?=(?:not|a|an|the|very|too|so|just|also|only|still|always|never|urgent|important|working|giving|showing|crashing|running|getting|taking|throwing|returning|for my|because)\b)/gi, "it's "],
    [/\byour\s+(?=(?:welcome|right|wrong|going|not)\b)/gi, "you're "],
    [/\b(I|you|we|they)\s+has\b/gi, '$1 have'], [/\b(you|we|they)\s+was\b/gi, '$1 were'], [/\b(you|we|they)\s+is\b/gi, '$1 are'], [/\bI\s+(?:is|are)\b/gi, 'I am'],
    [/\b(he|she|it)\s+(have|do)\b(?!\s*\?)/gi, function (m, a, b, at, all) { return /\b(?:did|does|do|can|could|should|would|will|must|may|might|let|make|makes|to|and|that|if)\s*$/i.test(all.slice(0, at)) ? m : a + (b.toLowerCase() === 'have' ? ' has' : ' does'); }],
    [/\b(he|she|it|app|site|website|page|code|program|system|button|server|laptop|phone)\s+don't\b/gi, "$1 doesn't"],
    [/\b(doesn't|didn't|does not|did not)\s+(works|worked|shows|showed|opens|opened|runs|loads|loaded|gives|gave|returns|returned|comes|came|goes|went|saves|saved|starts|started)\b/gi, function (m, a, v) {
      const base = { gave: 'give', came: 'come', went: 'go', goes: 'go' }[v.toLowerCase()] || v.replace(/(?:ed|s)$/i, function (e) { return /^(?:sav)/i.test(v) && e !== 's' ? 'e' : ''; });
      return a + ' ' + base;
    }],
    [new RegExp('(,\\s*|\\band\\s+|\\bbut\\s+|\\bsometimes\\s+|^)(it)\\s+(' + Object.keys(THIRD).join('|') + ')(?=\\s+(?:when|if|an?|the|after|while|on|every|slowly|slow|undefined|null|wrong)\\b)', 'gi'), function (m, a, b, v) { return a + b + ' ' + THIRD[v.toLowerCase()]; }],
    [new RegExp('\\b((?:my|the|this)\\s+(?:\\w+\\s+|[\\uE000-\\uF8FF]\\s+)?(?:function|code|app|button|page|script|server|program|laptop|website|site|loop|query|phone))\\s+(' + Object.keys(THIRD).join('|') + ')(?=\\s+(?!(?:time|rate|button|page|menu|value|type|log|logs)\\b)|\\s*[,.?!]|\\s*$)', 'gi'), function (m, a, v, at, all) {
      return /\b(?:make|makes|let|lets|does|did|do|can|could|should|would|will|must|to|help|have|and|or|where|of)\s*$/i.test(all.slice(0, at)) ? m : a + ' ' + THIRD[v.toLowerCase()];
    }],
    [new RegExp('\\b(where|when|so|so that|if|after|once|every time)\\s+user\\s+(?=(?:' + SUBJECT_VERB + ')\\b)', 'gi'), '$1 users '],
    [/\bfill\s+(?=(?:their|my|his|her|your|the)\s+(?:names?|details|address|information|email|data)\b)(?!in\b)/gi, 'fill in '],
    [/\bmore\s+(better|easier|faster|cheaper|simpler|bigger|smaller|stronger|worse)\b/gi, '$1'],
    [/\bmost\s+(best|easiest|fastest|cheapest)\b/gi, '$1'],
    [/\b(discuss|explain|describe)\s+about\s+(?!(?:how|why|what)\b.*\bto me\b)/gi, '$1 '],
    [/\b(I|we)\s+want\s+(?=(?:learn|create|build|make|know|write|improve|start|get|go|buy|find|understand|prepare|develop|become|see|use|add|sell|study|visit)\b)/gi, '$1 want to '],
    [/\b(\d+)\s+years?\s+old\b(?=\s*(?:$|[.,;!?]))/gi, function (m, n, at, all) { return /\b(?:a|an|my|our|the)\s+$/i.test(all.slice(0, at)) ? n + '-year-old' : m; }],
    [/\b(some|any|many|few|several)\s+(idea|example|question|tip|suggestion|topic|book|website|tool|exercise|recipe|reason)\b(?=\s*(?:$|[.,;!?]|for|on|about|to|of|in)\b|\s*$|\s*[.,;!?])/gi, '$1 $2s'],
    [/\bmany\s+(information|advice|equipment|furniture|homework)\b/gi, 'a lot of $1'], [/\b(?:an|one)\s+(information|advice)\b/gi, 'some $1'],
    [/\b(what|which)\s+(?:is|are)\s+(the\s+)?(difference|best|capital)\s+(?=between|way|of)/gi, '$1 is $2$3 '],
    [/\bin\s+(?=(?:database|simple way|detailed way|table format|short way)\b)/gi, 'in a '],
    [new RegExp('\\b(\\d[\\d,]*)\\s+(' + UNIT + ')\\s+(' + UNIT_OF + ')\\b', 'gi'), '$1-$2 $3'],
    [new RegExp('\\b(\\d[\\d,]*)\\s+(' + UNIT + ')(?=\\s*(?:$|[.,;!?)\\n])|\\s+(?:on|for|of|in|about|with|and|to|daily|per|from|using|that|which|every|each|at|max|maximum|minimum|total|only|an?\\s+(?:day|week|month|year|hour))\\b)', 'gi'), function (m, n, u, at, all) {
      if (/^0*1$/.test(n) || /(?:class|day|week|page|step|chapter|question|point|line|version|[.:])\s*$/i.test(all.slice(0, at))) return m;
      return n + ' ' + plural(u);
    }],
    [/\b(\d+)\s+year\s+(?=experience\b)/gi, function (m, n) { return n === '1' ? "1 year's " : n + " years' "; }],
    [ARTICLE_THING, function (m, lead, verb, thing) {
      if (/^(?:need|want)$/i.test(verb) && !/\bi\s+$|\bwe\s+$|^$/i.test(lead)) return m;
      if (/(?:^|\s)(?:code|sql|rest|api|css|html|unit|better|good|clean|simple and)\s/i.test(thing + ' ') && !/\b(?:query|page|website|app|form|script|game|calculator)$/i.test(thing)) return m;
      return lead + verb + ' ' + (VOWEL_SOUND.test(thing) ? 'an ' : 'a ') + thing;
    }]
  ];

  const AFTER_A = /^(?:and|or|is|in|if|as|are|at|of|on|a|an|i|it|also|am|after|about|any|all|again)$/i;

  function articles(s, log) {
    return s.replace(/\b(a|an)(\s+)([A-Za-z][A-Za-z-]*)/g, function (m, a, sp, next, at, all) {
      if (next.length === 1 || AFTER_A.test(next) || /\b(?:option|vitamin|grade|class|plan|point|type|column|between|team|group|part|section)\s+$/i.test(all.slice(0, at))) return m;
      const want = a === 'a' && VOWEL_SOUND.test(next) ? 'an' : a === 'an' && CONSONANT_SOUND.test(next) && !VOWEL_SOUND.test(next) ? 'a' : a;
      if (want === a) return m;
      log('grammar', a + ' ' + next, want + ' ' + next);
      return want + sp + next;
    });
  }

  function grammar(text, log) {
    let s = text;
    GRAMMAR.forEach(function (rule) {
      s = s.replace(rule[0], function (m) {
        const args = Array.prototype.slice.call(arguments);
        const to = typeof rule[1] === 'function' ? rule[1].apply(null, args)
          : rule[1].replace(/\$(\d)/g, function (x, n) { return args[Number(n)] || ''; });
        if (to.replace(/\s+/g, ' ') === m.replace(/\s+/g, ' ')) return m;
        const out = /^[A-Z]/.test(m) ? to.charAt(0).toUpperCase() + to.slice(1) : to;
        log('grammar', m.trim().replace(/^[,.!?]\s*/, ''), out.trim().replace(/^[,.!?]\s*/, ''));
        return out;
      });
    });
    return articles(s, log);
  }

  /* ---------- capitals and spacing (only together with a real correction) ---------- */

  function display(s) {
    s = s.replace(WORD, function (w, at) {
      const d = entry(data.DISPLAY, w.toLowerCase());
      if (d) return /[--]$/.test(s.slice(0, at)) ? w : d;
      return w;
    });
    data.DISPLAY_CONTEXT.forEach(function (r) { s = s.replace(r.re, r.to); });
    return s;
  }

  function polish(text) {
    let s = text.replace(/(^|[\s(,])i(?=[\s,.!?)]|['’](?:m|ve|ll|d)\b|$)/g, '$1I');
    s = s.replace(/[ \t]+([,.;!?])(?=\s|$)/g, '$1').replace(/([a-z]{2,}),(?=[A-Za-z])/g, '$1, ').replace(/[ \t]{2,}/g, ' ');
    s = display(s);
    return s.replace(/(^|[.!?]\s+|\n\s*)([a-z])(?=[a-z]*(?:\s|[,.!?]|$))/g, function (m, a, c, at) {
      return /\b(?:e\.g|i\.e|etc|vs|approx|no)\.\s+$/i.test(s.slice(0, at + a.length)) ? m : a + c.toUpperCase();
    });
  }

  /* ---------- Hindi, Gujarati and romanized text ---------- */

  function indic(text, log) {
    let s = text.replace(/[ऀ-ॿ]+|[઀-૿]+/g, function (w) {
      const to = Object.prototype.hasOwnProperty.call(data.HI, w) ? data.HI[w] : Object.prototype.hasOwnProperty.call(data.GU, w) ? data.GU[w] : null;
      if (!to) return w;
      log('spelling', w, to);
      return to;
    });
    // The Gujarati postposition "માં" is written together with its word (but "મારી માં" is "my mother").
    s = s.replace(/([઀-૿]+) માં(?![઀-૿])/g, function (m, w) {
      if (/^(?:મારી|તારી|તમારી|અમારી|એની|તેની|આપણી|ની|છે|અને)$/.test(w) || /ની$/.test(w)) return m;
      log('grammar', m, w + 'માં');
      return w + 'માં';
    });
    return s;
  }

  function romanized(text, log) {
    return text.replace(WORD, function (w, at) {
      const low = w.toLowerCase();
      if (language.HINGLISH.has(low) || language.GUJLISH.has(low) || NAMED.test(text.slice(0, at))) return w;
      const to = Object.prototype.hasOwnProperty.call(data.ROMAN, low) ? data.ROMAN[low]
        : data.ROMAN_SKIP.has(low) || low.length < 4 ? null : data.KNOWN.get(low);
      if (!to) return w;
      const out = likeCase(w, to);
      log('spelling', w, out);
      return out;
    });
  }

  /* ---------- entry point ---------- */

  function correct(text) {
    const source = String(text == null ? '' : text);
    const changes = [];
    const uncertain = [];
    const log = function (kind, from, to) {
      if (!changes.some(function (c) { return c.from === from && c.to === to; })) changes.push({ kind: kind, from: from, to: to });
    };
    const none = { text: source, changes: [], uncertain: [], significant: false, language: 'other' };
    const masked = protect.mask(source);
    if (!source.trim() || !masked) return none;

    const lang = language.detect(source).primary;
    let s = masked.text;
    if (lang === 'hi' || lang === 'gu') s = indic(s, log);
    else if (lang === 'hi-Latn' || lang === 'gu-Latn') s = romanized(s, log);
    else {
      let tail = '';
      const english = isEnglish(s.split('\n')[0].split(/:\s/)[0], lang) || isEnglish(s, lang);
      if (!english) return none;
      const own = protect.material(s);
      const split = own.at;
      const step = function (part) {
        const spelled = ABOUT_SPELLING.test(part) ? part : spelling(part, log, uncertain);
        return grammar(spelled, log);
      };
      if (split > 0) {
        const head = step(s.slice(0, split));
        if (own.sure || protect.onText(head)) { tail = s.slice(split); s = head; }
        else s = step(s);
      } else s = step(s);
      if (changes.length) s = polish(s);
      s += tail;
    }
    const used = /^(?:hi|gu)/.test(lang) ? lang : 'en';
    if (!changes.length) return { text: source, changes: [], uncertain: uncertain, significant: false, language: used };
    return { text: masked.restore(s), changes: changes, uncertain: uncertain, significant: true, language: used };
  }

  return { correct: correct, isWord: isWord, lookup: lookup, polish: polish };
});
