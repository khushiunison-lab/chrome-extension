/*
 * Paragraph composer. An improved prompt is always one natural-language
 * paragraph: no headings, bullets, numbered lists or "Label:" sections.
 *
 *   items(list, label, lang)   points of a strategy        → sentences
 *   sentences(list)            English instructions        → sentences, short ones paired
 *   flatten(text, lang)        the user's own structure    → prose
 *   compose(text, additions, tail)
 *
 * Only layout and connecting words change here. The content of every heading,
 * list item and sentence is kept. Multi-line code and multi-line pasted text
 * cannot be put on one line without damaging them, so they are never passed
 * through this module: they follow the paragraph unchanged (the `tail`).
 */
PromptCraft.define('improveParagraph', function (require) {
  'use strict';
  const t = require('textUtils');
  const K = require('improveKit');

  const MAX_PAIR_WORDS = 22;       // two instructions are joined only while the sentence stays short
  const MAX_LIST_WORDS = 45;       // longer enumerations are split over two sentences

  /* ---------- wording ---------- */

  /* English verbs that start an instruction (strategy points and the user's list items). */
  const VERBS = 'accept|acknowledge|add|allow|analy[sz]e|apply|ask|assume|automate|avoid|break|build|cache|calculate|check|choose|clean|collect|compare|configure|' +
    'connect|convert|correct|count|cover|create|define|delete|deliver|deploy|describe|design|detect|develop|display|do|document|download|draft|enable|end|' +
    'ensure|explain|export|express|extract|filter|find|fix|focus|follow|format|generate|give|group|handle|highlight|identify|implement|import|improve|include|' +
    'integrate|introduce|keep|leave|let|limit|list|load|log|make|mention|merge|migrate|monitor|move|name|never|notify|offer|only|open|optimi[sz]e|organi[sz]e|' +
    'parse|prepare|present|print|propose|protect|provide|put|read|recommend|refactor|reject|remove|rename|replace|respect|respond|return|review|rewrite|run|save|' +
    'schedule|secure|select|send|set|show|sort|split|spread|start|state|store|suggest|summari[sz]e|support|test|thank|track|translate|update|upload|' +
    'use|validate|verify|write';
  const INSTRUCTION = new RegExp('^(?:(?:please|also|then|finally|first|next|always|clearly|briefly|optionally|carefully)\\s+)*(?:' + VERBS + "|don['’]t)\\b(?!-)", 'i');
  /* Nouns that look like verbs: "Support tickets", "Test results", "Design system". */
  const NOUN_USE = /^(?:(?:read|write)\s+(?:throughput|speed|performance|access|latency)|(?:support|test|design|display|search|log|set|list|review|update|group|filter|sort|export|import|open|clean|report|track)\s+(?:tickets?|results?|cases?|systems?|size|bar|files?|up|page|view|screen|module|history|source|code|agents?|team))\b/i;
  /* "Email the result", "Archive each file": a first word followed by an object. */
  const VERB_PHRASE = /^(?!(?:with|for|in|on|from|by|at|to|of|across|within|under|over|after|before|during|through|not|only|all|both|and|or|as|about|around|between|per|the|a|an|why|how|what|when|where|who|which|also)\b)[A-Za-z]+\s+(?:the|an?|every|each|it|them)\s+\S/i;
  const FINITE = /\b(?:is|are|was|were|has|have|had|must|should|can|will|would|could|need|needs|says|shows|includes|contains|wants|means|uses|takes|gives|lists|explains|cannot|can['’]t|don['’]t|doesn['’]t)\b/i;

  /* Words that may be lower-cased inside a sentence. Anything else may be a name and is left as written. */
  const COMMON = new RegExp('^(?:' + VERBS + '|a|an|the|its|it|how|what|why|when|where|who|which|your|my|our|this|that|these|each|every|all|any|some|no|not|one|two|three|four|five|' +
    'for|in|on|with|without|from|by|at|if|in|as|to|and|or|well-developed|well-structured|clear|short|main|key|simple|vivid|natural|smooth|relevant|real-life|common|important|consistent|' +
    'high|realistic|possible|different|good|new|basic|user|users|admin|email|emails|login|signup|search|pricing|hero|contact|home|footer|header|payment|payments|dashboard|' +
    'background|body|consequences|competitors|revenue|recommended|expected|weaknesses|opportunities|threats|strengths|approximate|ideas|exercises|meals|lighting|colors|' +
    'verses|usage|installation|configuration|setup|example|examples|error|errors|dependencies|suggestions|time|anything|step-by-step|steps|advantages|definition|also|please|then|finally|' +
    'optionally|clearly|briefly|task|tasks|database|endpoints|tables|table|data|shipments|carriers|role|roles|audit|reporting|deployment|permissions|notifications|reminders|' +
    'support|customer|customers|product|products|order|orders|file|files|text|images|links|buttons|forms|form|mobile|responsive|dark|light|friendly|formal|professional|annual|sick|parental|monthly|weekly|daily|quarterly|yearly|total|average|(?!spring|bing|ding)[a-z]+ing)$', 'i');

  function lowerFirst(s) {
    const word = (/^[A-Za-z][A-Za-z'’-]*/.exec(s) || [''])[0];
    if (!/^[A-Z][a-z'’-]*$/.test(word) || !COMMON.test(word)) return s;
    return s.charAt(0).toLowerCase() + s.slice(1);
  }
  function upperFirst(s) { return /^[a-z]/.test(s) ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
  function bareEnd(s) { return String(s).trim().replace(/(?:[.;,।]|\s)+$/, ''); }
  function period(s, lang) {
    const str = String(s).trim();
    if (!str || /[.!?।…]["'”’)\]]?$/.test(str)) return str;
    return str.replace(/[,;:]$/, '') + (lang === 'hi' ? '।' : '.');
  }

  const AND = { en: 'and', hi: 'और', gu: 'અને', 'hi-Latn': 'aur', 'gu-Latn': 'ane' };

  /** "a, b, and c"; semicolons when an item has its own commas or "and". */
  function enumerate(list, lang) {
    const items = list.map(bareEnd).filter(Boolean);
    if (items.length < 2) return items.join('');
    const and = AND[lang] || AND.en;
    const heavy = items.slice(0, -1).some(function (i) { return /[,;:]\s/.test(i.replace(/\[[^\]]*\]/g, '')); });
    if (items.length === 2 && !heavy) return items.join(' ' + and + ' ');
    const last = items.pop();
    if (heavy) return items.join('; ') + '; ' + and + ' ' + last;
    return items.join(', ') + (lang === 'en' ? ', ' : ' ') + and + ' ' + last;
  }

  /* The sentence that presents a list of things to include. */
  const INCLUDE = {
    en: function (x, again) { return (again ? 'Also include ' : 'Include ') + x + '.'; },
    // The list follows the verb, so points that are clauses ("यह कैसे काम करता है") fit in unchanged.
    hi: function (x, again) { return (again ? 'ये बातें भी शामिल करें: ' : 'इसमें ये बातें शामिल करें: ') + x + '।'; },
    gu: function (x, again) { return (again ? 'આ બાબતો પણ સમાવો: ' : 'તેમાં આ બાબતો સમાવો: ') + x + '.'; },
    'hi-Latn': function (x, again) { return (again ? 'Ye baatein bhi shamil karo: ' : 'Isme ye baatein shamil karo: ') + x + '.'; },
    'gu-Latn': function (x, again) { return (again ? 'Aa vaato pan samavo: ' : 'Tema aa vaato samavo: ') + x + '.'; }
  };

  function includeSentences(list, lang, again) {
    const lower = lang === 'en' ? list.map(lowerFirst)
      : /Latn$/.test(lang) ? list.map(function (s) { return /^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s; }) : list;
    if (list.length >= 4 && t.wordCount(lower.join(' ')) > MAX_LIST_WORDS) {
      const half = Math.ceil(list.length / 2);
      return INCLUDE[lang](enumerate(lower.slice(0, half), lang), again) + ' ' + INCLUDE[lang](enumerate(lower.slice(half), lang), true);
    }
    return INCLUDE[lang](enumerate(lower, lang), again);
  }

  /* ---------- instructions ---------- */

  /** English instructions as sentences; two short ones are joined with "and". */
  function sentences(list) {
    const out = [];
    const rest = list.map(function (s) { return period(upperFirst(String(s).trim()), 'en'); }).filter(Boolean);
    const simple = function (s) { return !/[:;?!\[(]/.test(s) && K.sentencesIn(s).length === 1; };
    while (rest.length) {
      const a = rest.shift();
      const b = rest[0];
      const first = a.replace(/\.$/, '');
      if (b && simple(a) && simple(b) && !/,/.test(first) && INSTRUCTION.test(a) && INSTRUCTION.test(b) &&
          t.wordCount(a) + t.wordCount(b) <= MAX_PAIR_WORDS) {
        rest.shift();
        out.push(first + (/\band\b/.test(first) ? ', and ' : ' and ') + lowerFirst(b));
      } else out.push(a);
    }
    return out.join(' ');
  }

  /* Last words that make a Hindi or Gujarati point an instruction rather than a thing to include. */
  const COMMAND_END = {
    hi: /(?:करें|दें|रखें|बताएँ|लिखें|जोड़ें|पहचानें|सुझाएँ|हटाएँ|सुधारें|संभालें|निकालें)$/,
    gu: /(?:આપો|કરો|રાખો|લખો|જણાવો|વાપરો|બતાવો|ઉમેરો|સમજાવો|ઓળખો|સૂચવો|કાઢો|સુધારો|તપાસો)$/,
    'hi-Latn': /\b(?:do|karo|rakho|batao|likho|dikhao|hatao|nikalo)$/i,
    'gu-Latn': /\b(?:aapo|karo|rakho|lakho|batavo|jaNavo|vapro|samjavo|umero|sudharo|kadho)$/i
  };

  function isInstruction(item, lang) {
    const s = bareEnd(item);
    if (lang !== 'en') return Boolean(COMMAND_END[lang] && COMMAND_END[lang].test(s)) || /[.।!?]\s+\S/.test(s);
    if (K.sentencesIn(s).length > 1 || /\?$/.test(s)) return true;
    return (INSTRUCTION.test(s) || VERB_PHRASE.test(s)) && !NOUN_USE.test(s);
  }

  /** The points of a strategy. `label` says what they are: things to include, or instructions. */
  function items(list, label, lang) {
    const points = (list || []).filter(Boolean);
    const things = label === 'include' || label === 'cover' || label === 'details';
    const out = [];
    let group = [];
    let included = false;
    const flush = function (kind) {
      if (!group.length) return;
      if (kind === 'things') { out.push(includeSentences(group, lang, included)); included = true; }
      else out.push(lang === 'en' ? sentences(group) : group.map(function (g) { return period(g, lang); }).join(' '));
      group = [];
    };
    let current = null;
    points.forEach(function (p) {
      const kind = things && !isInstruction(p, lang) ? 'things' : 'instructions';
      if (kind !== current) { flush(current); current = kind; }
      group.push(p);
    });
    flush(current);
    return out.join(' ');
  }

  /* ---------- the user's own structure ---------- */

  const GENERIC_HEAD = /^(?:the\s+)?(?:goals?|objectives?|tasks?|context|background|requirements?|features?|instructions?|details|description|overview|rules?|role|persona|constraints?|restrictions?|limitations?|deliverables?|output(?: format)?|expected output|format|notes?|sections?|steps?|scope|prompt|important)$/i;
  const CONSTRAINT_HEAD = /^(?:rules?|constraints?|restrictions?|limitations?)$/i;
  const STATED_HEAD = /^(?:goals?|objectives?|context|background|scope|audience|tone)$/i;

  function plain(s) { return String(s).trim().replace(/^(\*\*|__)(.+?)\1(:?)/, '$2$3').trim(); }

  /** One line → {kind: 'heading'|'item'|'text', text, num, depth}. */
  function readLine(line) {
    const mark = K.lineMarker(line);
    const body = plain(line.slice(mark.length));
    if (/#/.test(mark)) return { kind: 'heading', text: body.replace(/\s*[:#]+$/, '') };
    if (mark) {
      const num = (/\d+(?:\.\d+)*/.exec(mark) || [''])[0];
      const indent = /^\s*/.exec(mark)[0].replace(/\t/g, '  ').length;
      return { kind: 'item', text: body, num: num, depth: Math.max((num.match(/\./g) || []).length, indent >= 2 ? 1 : 0) };
    }
    const head = /^([^.!?:]{2,40}):$/.exec(body);
    if (head && (GENERIC_HEAD.test(head[1]) || /^(?:\*\*|__)/.test(line.trim()))) return { kind: 'heading', text: head[1] };
    return { kind: 'text', text: body };
  }

  /** "… 1) Annual leave 2) Sick leave 3) …": numbers in order from 1, anywhere in the line. */
  function bracketMarkers(line) {
    const found = [];
    const re = /(^|\s)\(?(\d+)\)\s+(?=\S)/g;
    let m;
    while ((m = re.exec(line))) {
      if (Number(m[2]) !== found.length + 1) return [];
      found.push({ at: m.index + m[1].length, end: m.index + m[0].length, label: m[2], depth: 0 });
    }
    return found.length > 1 ? found : [];
  }
  function markersIn(line) {
    const marks = K.inlineMarkers(line);
    return marks.length ? marks : bracketMarkers(line);
  }

  /** Lines of the text; section numbers written inside a line become items of their own. */
  function readLines(text) {
    const out = [];
    text.split('\n').forEach(function (line) {
      const marks = K.lineMarker(line) && !bracketMarkers(line).length ? [] : markersIn(line);
      if (!line.trim()) { out.push({ kind: 'break' }); return; }
      if (!marks.length) { out.push(readLine(line)); return; }
      const lead = line.slice(0, marks[0].at).trim();
      if (lead) out.push({ kind: 'text', text: lead });
      marks.forEach(function (m, i) {
        const body = line.slice(m.end, i + 1 < marks.length ? marks[i + 1].at : line.length).trim();
        // The last section ends with its first sentence; what follows applies to the whole task.
        const parts = i + 1 < marks.length ? [body] : K.sentencesIn(body);
        out.push({ kind: 'item', text: parts[0] || '', num: m.label.replace(/[.)]$/, ''), depth: m.depth });
        if (parts.length > 1) out.push({ kind: 'text', text: parts.slice(1).join(' ') });
      });
    });
    return out;
  }

  /** Joins hard-wrapped lines ("a steel bottle\nthat keeps …"). */
  function unwrap(lines) {
    const out = [];
    lines.forEach(function (l) {
      const prev = out[out.length - 1];
      if (l.kind === 'text' && prev && (prev.kind === 'text' || prev.kind === 'item') && !/[.!?।:]$/.test(prev.text) &&
          (/^[a-z(]/.test(l.text) || /,$/.test(prev.text))) {
        prev.text += ' ' + l.text;
      } else out.push(Object.assign({}, l));
    });
    return out.filter(function (l) { return l.kind !== 'break'; });
  }

  function states(s) {
    return FINITE.test(s.replace(/\[[^\]]*\]/g, '').replace(/\b(?:who|that|which|how|what|when|where|whose)\b[^.;]*/gi, ''));
  }
  /* "Export to CSV" next to "Email reminders" is a feature, not a command. */
  const EITHER = /^(?:export|import|search|filter|sort|upload|download|display|support|log|print|review|update|monitor|schedule|design|test|track|report)\b/i;
  function instructsIn(s, siblings) {
    if (states(s)) return true;
    if (!isInstruction(s, 'en')) return false;
    return !(EITHER.test(s) && siblings.some(function (o) { return !isInstruction(o, 'en') && !states(o); }));
  }
  /* A label names a kind of thing ("Budget", "Output format"), not a product. */
  function lowerLabel(s) { return /^[A-Z][a-z]+(?: [a-z]+)*$/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s; }

  /** "Audience: support agents" → "The audience is support agents." */
  function labelled(s, inList) {
    const m = /^([A-Z][A-Za-z]*(?: [A-Za-z]+){0,2}):\s+(\S.*)$/.exec(s);
    if (!m || /^(?:https?|note|example|e\.g)$/i.test(m[1]) || m[2].indexOf('": ') !== -1) return null;
    if (inList && / /.test(m[1]) && !GENERIC_HEAD.test(m[1])) return null;   // "Prisma changes: tables" is one point
    const value = m[2];
    if (INSTRUCTION.test(value) && !NOUN_USE.test(value) || K.sentencesIn(value).length > 1 || states(value)) {
      return GENERIC_HEAD.test(m[1]) ? period(upperFirst(value), 'en') : null;
    }
    const name = lowerLabel(m[1]);
    const many = /[^su]s$/.test(m[1]);
    const listed = many && /,\s/.test(value) && !/[;([]|\band\b/.test(value) ? enumerate(value.split(/,\s+/), 'en') : value;
    return 'The ' + name + (many ? ' are ' : ' is ') + period(listed, 'en');
  }

  function englishFlatten(lines, whole) {
    const numbered = lines.filter(function (l) { return l.kind === 'item' && l.num; });
    // Numbers are dropped unless the text needs them: a list that starts in the middle, or "see section 2".
    const refers = /\b(?:section|step|point|item|part|requirement)s?\s+#?\d/i.test(whole.replace(/\[[^\]]*\]/g, ''));
    const keepNumbers = numbered.length > 0 && (refers || Number(numbered[0].num.split('.')[0]) !== 1);
    const out = [];
    let head = '';        // a heading waiting for its content
    let i = 0;

    const withHead = function (sentence) {
      const h = head;
      head = '';
      if (!h || GENERIC_HEAD.test(h)) return sentence;
      const named = lowerFirst(h);
      return (INSTRUCTION.test(sentence) ? 'For ' : 'Regarding ') + named + ', ' + lowerFirst(sentence);
    };
    const things = function (list) {
      const h = head;
      head = '';
      const listed = enumerate(list.map(lowerFirst), 'en');
      if (CONSTRAINT_HEAD.test(h)) return 'Respect these constraints: ' + listed + '.';
      if (STATED_HEAD.test(h)) return 'The ' + h.toLowerCase() + (/s$/i.test(h) ? ' are ' : ' is ') + listed + '.';
      if (h && !GENERIC_HEAD.test(h)) return 'For ' + lowerFirst(h) + ', include ' + listed + '.';
      return includeSentences(list, 'en', false);
    };

    while (i < lines.length) {
      const l = lines[i];
      if (l.kind === 'heading') {
        if (head && !GENERIC_HEAD.test(head)) out.push(period(head, 'en'));   // a heading with nothing under it
        head = l.text;
        i++;
        continue;
      }
      if (l.kind === 'text') {
        const next = lines[i + 1];
        if (/:$/.test(l.text) && next && next.kind === 'item' && !keepNumbers) {
          const run = [];
          let j = i + 1;
          while (j < lines.length && lines[j].kind === 'item' && !lines[j].depth && !(lines[j + 1] && lines[j + 1].depth)) { run.push(lines[j].text); j++; }
          if (run.length && !run.some(function (r) { return instructsIn(r, run) || labelled(r, true); })) {
            out.push(withHead(l.text.replace(/\s*:$/, '') + ': ' + enumerate(run.map(lowerFirst), 'en') + '.'));
            i = j;
            continue;
          }
        }
        out.push(withHead(labelled(l.text) || period(l.text, 'en')));
        i++;
        continue;
      }
      // A run of list items.
      const run = [];
      while (i < lines.length && lines[i].kind === 'item') { run.push(lines[i]); i++; }
      let group = [];
      let kind = null;
      const flush = function () {
        if (!group.length) return;
        out.push(kind === 'things' ? things(group) : withHead(sentences(group)));
        group = [];
      };
      for (let k = 0; k < run.length; k++) {
        const it = run[k];
        const children = [];
        while (k + 1 < run.length && run[k + 1].depth > it.depth) { children.push(run[k + 1]); k++; }
        const said = labelled(it.text, true);
        const instructs = instructsIn(it.text, run.filter(function (o) { return o.depth === it.depth; }).map(function (o) { return o.text; })) || Boolean(said);
        if (children.length) {
          flush();
          const subs = children.map(function (c) { return c.text; });
          const told = subs.filter(function (s) { return instructsIn(s, subs); });
          const listed = subs.filter(function (s) { return told.indexOf(s) === -1; });
          const place = keepNumbers && it.num ? 'In section ' + it.num + ', for the ' : 'For the ';
          const title = bareEnd(it.text).replace(/:$/, '');
          let lead = instructs ? '' : place + lowerFirst(title) + ', ';
          if (instructs) out.push(withHead(period(title, 'en')));
          if (listed.length) { out.push(upperFirst(lead + 'include ' + enumerate(listed.map(lowerFirst), 'en') + '.')); lead = ''; }
          if (told.length) { const s = sentences(told); out.push(lead ? lead + lowerFirst(s) : s); }
          continue;
        }
        if (keepNumbers && it.num) {
          flush();
          out.push(withHead('In section ' + it.num + ', ' + (instructs ? '' : 'cover ') + lowerFirst(period(it.text, 'en'))));
          continue;
        }
        const next = instructs ? 'instructions' : 'things';
        if (next !== kind) { flush(); kind = next; }
        group.push(said || it.text.replace(/^(must|should|cannot|can|needs to|has to)\b/i, function (m) { return 'It ' + m.toLowerCase(); }));
      }
      flush();
    }
    if (head && !GENERIC_HEAD.test(head)) out.push(period(head, 'en'));
    return out.join(' ');
  }

  /* Hindi and Gujarati (both scripts): the user's own heading or intro line leads into its items. */
  function otherFlatten(lines, lang) {
    const out = [];
    let intro = '';
    let i = 0;
    while (i < lines.length) {
      const l = lines[i];
      if (l.kind !== 'item') {
        if (intro) out.push(period(intro, lang));
        if (l.kind === 'heading' || /:$/.test(l.text)) intro = l.text.replace(/\s*:$/, '');
        else { out.push(period(l.text, lang)); intro = ''; }
        i++;
        continue;
      }
      const run = [];
      while (i < lines.length && lines[i].kind === 'item') { run.push(lines[i].text); i++; }
      const told = run.some(function (r) { return isInstruction(r, lang); });
      if (told) out.push((intro ? period(intro, lang) + ' ' : '') + run.map(function (r) { return period(r, lang); }).join(' '));
      else if (intro) out.push(period(intro + ': ' + enumerate(run, lang), lang));
      else out.push(INCLUDE[lang](enumerate(run, lang), false));
      intro = '';
    }
    if (intro) out.push(period(intro, lang));
    return out.join(' ');
  }

  /** True when the text has line breaks, list markers or numbered sections. */
  function isStructured(text) {
    return /\n/.test(text) || Boolean(K.lineMarker(text)) || markersIn(text).length > 0;
  }

  /** The user's text as one paragraph. Text that already is one is returned unchanged. */
  function flatten(text, lang) {
    const src = String(text).trim();
    if (!isStructured(src)) return src;
    const lines = unwrap(readLines(src));
    const out = INCLUDE[lang] && lang !== 'en' ? otherFlatten(lines, lang) : englishFlatten(lines, src);
    return out.replace(/\s+/g, ' ').trim();
  }

  /** Paragraph + added sentences + pasted material (introduced, and unchanged). */
  function compose(text, additions, material, lang) {
    const extra = (additions || []).filter(Boolean);
    const parts = extra.length || material ? [period(text, lang)].concat(extra) : [text];
    const prose = parts.join(' ');
    return material ? prose + ' ' + material : prose;
  }

  return {
    items: items, sentences: sentences, flatten: flatten, isStructured: isStructured, compose: compose,
    lowerFirst: lowerFirst, period: period, enumerate: enumerate
  };
});
