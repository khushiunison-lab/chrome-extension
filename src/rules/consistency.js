/*
 * Meaning-level checks used by the universal rules: repeated instructions,
 * instructions that contradict each other, and content unrelated to the task.
 *
 * None of them looks at how long the prompt is. They are deliberately
 * cautious: a clear prompt must never lose points to a wrong guess, so each
 * check needs explicit evidence and reports the words it found. Repetition
 * works in every language; the other two read English wording only.
 */
PromptCraft.define('promptConsistency', function (require) {
  'use strict';
  const t = require('textUtils');
  const L = require('lexicon');

  const STOP = new Set(L.STOPWORDS);
  const ACTIONS = new Set(L.ACTION_VERBS);
  /* Verbs that only introduce a request ("make sure …", "I want …") do not set two sentences apart. */
  const GENERIC = new Set(['make', 'sure', 'want', 'need', 'ensure', 'remember', 'note', 'must', 'have', 'has', 'talk', 'talks', 'give', 'get']);
  const NEGATION = /\b(?:not|never|no|without|avoid|except|cannot)\b|n['’]t\b/i;

  /* ---------- the instructions, without pasted material ---------- */

  const MATERIAL_TASK = /\b(?:translate|summari[sz]e|proofread|rewrite|rephrase|paraphrase|shorten|edit|correct|polish|reply|respond|fix|debug|analy[sz]e|review)\b/i;

  /** Text to work on (code, quotes, "Translate this: …") is the user's material, not an instruction. */
  function instructionText(ctx) {
    let text = ctx.text.replace(/```[\s\S]*?(?:```|$)/g, '\n').replace(/"[^"\n]*"|“[^”\n]*”/g, ' ');
    const category = [ctx.category.primary].concat(ctx.category.secondary || []);
    if (MATERIAL_TASK.test(text) || category.indexOf('translation') !== -1 || category.indexOf('summarization') !== -1) {
      text = text.split(/:\s/)[0];
    }
    return text.split('\n').filter(function (l) { return !/[{};]\s*$|^\s*(?:def|return|import|const|let|var)\b/.test(l); }).join('\n');
  }

  function tokens(sentence) {
    return (sentence.toLowerCase().replace(/\[[^\]]*\]/g, ' ').match(/[\p{L}\p{M}\p{N}]+/gu) || []);
  }
  function stem(w) { return /^[a-z]{4,}s$/.test(w) && !/ss$/.test(w) ? w.slice(0, -1) : w; }
  function subjectWords(list) {
    return new Set(list.filter(function (w) { return !STOP.has(w) && !ACTIONS.has(w) && !GENERIC.has(w); }).map(stem));
  }
  function shared(a, b) {
    let n = 0;
    a.forEach(function (w) { if (b.has(w)) n++; });
    return n;
  }
  function clip(s) {
    const words = s.replace(/[.!?]+$/, '').split(/\s+/);
    return words.slice(0, 8).join(' ') + (words.length > 8 ? '…' : '');
  }

  /* ---------- repetition ---------- */

  /** Sentences that say again what an earlier sentence already said. */
  function repeated(ctx) {
    const seen = [];
    const hits = [];
    let strong = false;
    t.sentences(instructionText(ctx)).forEach(function (s) {
      const list = tokens(s);
      if (list.length < 3) return;
      const me = {
        key: list.join(' '), words: subjectWords(list), negative: NEGATION.test(s),
        verbs: new Set(list.filter(function (w) { return ACTIONS.has(w) && !GENERIC.has(w); }))
      };
      const twin = seen.find(function (o) {
        if (o.key === me.key) return true;
        if (o.negative !== me.negative || me.words.size < 2 || o.words.size < 2) return false;
        // "Describe the causes" and "Compare the causes" are two different tasks.
        if (o.verbs.size && me.verbs.size && !shared(o.verbs, me.verbs)) return false;
        const same = shared(me.words, o.words);
        return same / (me.words.size + o.words.size - same) >= 0.8;
      });
      if (twin) {
        hits.push(clip(s));
        if (twin.key === me.key || me.words.size >= 4) strong = true;
      } else seen.push(me);
    });
    // One loosely similar sentence can be emphasis; an exact repeat or several are repetition.
    return strong || hits.length >= 2 ? hits.filter(function (h, i) { return hits.indexOf(h) === i; }) : [];
  }

  /* ---------- contradictions ---------- */

  const OBJECT_END = /[,.;:!?()]|\s(?:and|or|but|in|on|for|of|with|to|at|from|that|which|who|because|so|as|if|when|unless|except|anywhere|everywhere|at all|throughout|only)\b/i;
  const USE = 'use|using';
  const PUT = 'include|including|add|mention|show|discuss|provide';
  const LIMITED = /\b(?:except|unless|other than|elsewhere|else|if|when|until|before|after|more than|only|too many)\b/i;
  const EXTENDED = /^(?:comparison|list|table|section|figure|detail|information|range|overview)$/;

  function objectOf(rest) {
    const end = OBJECT_END.exec(rest);
    const phrase = end ? rest.slice(0, end.index) : rest;
    const after = end ? rest.slice(end.index) : '';
    const words = tokens(phrase).filter(function (w) { return !STOP.has(w); }).map(stem);
    return { words: words, scoped: /^\s(?:in|on|for|at|with|to|from)\s/i.test(after) };
  }

  /** "Do not use X" with "Use X" elsewhere. */
  function oppositeInstructions(list) {
    const no = [];
    const yes = [];
    list.forEach(function (s) {
      const neg = new RegExp("(?:\\b(?:do not|never|must not|should not)|\\b(?:don|mustn|shouldn)['’]t)\\s+(" + USE + '|' + PUT + ')\\s+([^.!?]+)|\\b(avoid|exclude)\\s+(?:(?:' + USE + '|' + PUT + ')\\s+)?([^.!?]+)', 'gi');
      let m;
      while ((m = neg.exec(s))) {
        const o = objectOf(m[2] || m[4] || '');
        if (o.words.length && !o.scoped && !LIMITED.test(m[2] || m[4])) no.push({ verb: (m[1] || '').toLowerCase(), words: o.words });
      }
      const pos = new RegExp('\\b(' + USE + '|' + PUT + ')\\s+([^.!?]+)', 'gi');
      while ((m = pos.exec(s))) {
        const before = s.slice(0, m.index);
        pos.lastIndex = m.index + m[1].length;   // an "Use a and include b" sentence has two
        if (/(?:\bnot|n['’]t|\bnever|\bavoid|\bwithout|\bexclude)\s+(?:\w+\s+)?$/i.test(before)) continue;
        const o = objectOf(m[2]);
        if (o.words.length && !LIMITED.test(m[2].split(/[,;]/)[0])) yes.push({ verb: m[1].toLowerCase(), words: o.words });
      }
    });
    const kind = function (v) { return !v ? '' : /^us/.test(v) ? 'use' : 'put'; };
    const out = [];
    no.forEach(function (n) {
      const hit = yes.some(function (y) {
        if (n.verb && kind(n.verb) !== kind(y.verb)) return false;
        const extra = y.words.slice(n.words.length);
        return n.words.every(function (w, i) { return y.words[i] === w; }) && (!extra.length || EXTENDED.test(extra[0]));
      });
      if (hit) out.push('use and do not use ' + n.words.join(' '));
    });
    return out;
  }

  /* A limit on one part ("each section", "the summary") does not conflict with a limit on the whole. */
  const PART = /\b(?:each|every|per|sections?|summary|introduction|intro|conclusion|title|description|abstract|answers?|paragraph)\b/i;

  /** "under 200 words" with "at least 1,500 words". */
  function oppositeLengths(list) {
    const max = {};
    const min = {};
    const read = function (s, re, into, pick) {
      let m;
      while ((m = re.exec(s))) {
        const unit = stem(m[2].toLowerCase());
        const n = Number(m[1].replace(/,/g, ''));
        into[unit] = into[unit] === undefined ? n : pick(into[unit], n);
      }
    };
    list.forEach(function (s) {
      if (PART.test(s)) return;
      const unit = '\\s+([\\d,]+)\\s+(words?|pages?|sentences?|paragraphs?|characters?)\\b';
      read(s, new RegExp('\\b(?:under|below|at most|up to|no more than|not more than|a maximum of|less than|fewer than|within)' + unit, 'gi'), max, Math.min);
      read(s, new RegExp('(?<!\\b(?:no|not) )\\b(?:at least|more than|over|a minimum of|no less than|no fewer than)' + unit, 'gi'), min, Math.max);
    });
    return Object.keys(max).filter(function (u) { return min[u] !== undefined && min[u] >= max[u]; })
      .map(function (u) { return 'at most ' + max[u] + ' and at least ' + min[u] + ' ' + u + 's'; });
  }

  /** "Use a formal tone" with "Keep the tone casual". */
  function oppositeTones(list) {
    const about = function (s, words) {
      return new RegExp('\\b(?:tone|style|voice|language)\\b', 'i').test(s) && new RegExp('\\b(?:' + words + ')\\b', 'i').test(s) && !NEGATION.test(s);
    };
    const FORMAL = 'formal|academic';
    const CASUAL = 'casual|informal|slang';
    const formal = list.filter(function (s) { return about(s, FORMAL) && !about(s, CASUAL); });
    const casual = list.filter(function (s) { return about(s, CASUAL) && !about(s, FORMAL); });
    if (!formal.length || !casual.length) return [];
    // "formal for the letter" and "casual for the tweet" are two outputs.
    if (/\bfor (?:the|my|our|a)\b/i.test(formal[0]) && /\bfor (?:the|my|our|a)\b/i.test(casual[0])) return [];
    return ['formal and casual tone'];
  }

  function contradictions(ctx) {
    const list = t.sentences(instructionText(ctx));
    const out = oppositeInstructions(list).concat(oppositeLengths(list), oppositeTones(list));
    return out.filter(function (x, i) { return out.indexOf(x) === i; });
  }

  /* ---------- unrelated content ---------- */

  const ASIDE = /\b(?:by the way|btw|anyway|anyways|off[- ]topic|on an(?:other|\s+unrelated) note|unrelated(?:ly)?|random(?:ly)? (?:thought|fact))\b/i;
  const PERSONAL = /\b(?:i|we|my|our|it was)\b/i;
  /* Anything that could matter for the answer keeps the sentence relevant. */
  const RELEVANT = /\b(?:must|should|need|want|like|prefer|use|using|work|working|goal|because i need|please|for (?:the|my|our|a) (?:project|task|client|team|readers?|audience))\b|\d|\?/i;

  function matters(s) {
    const p = t.prepare(s);
    return RELEVANT.test(s) || t.hasAnyTerm(p, L.AUDIENCE) || t.hasAnyTerm(p, L.LEVEL) || t.hasAnyTerm(p, L.FORMAT) ||
      t.hasAnyTerm(p, L.TONE) || t.hasAnyTerm(p, L.PROGRAMMING_LANGUAGES) || ACTIONS.has(tokens(s.replace(ASIDE, ' '))[0]);
  }

  /**
   * Personal asides that share no word with the rest of the prompt. Only
   * looked for when the prompt itself marks an aside ("By the way, …"),
   * because background such as "I run a bakery" is useful context.
   */
  function unrelated(ctx) {
    const list = t.sentences(instructionText(ctx));
    const first = list.findIndex(function (s) { return ASIDE.test(s) && PERSONAL.test(s) && !matters(s); });
    if (first === -1) return [];
    const suspect = list.map(function (s, i) { return i >= first && PERSONAL.test(s) && !matters(s); });
    const topic = new Set();
    list.forEach(function (s, i) { if (!suspect[i]) subjectWords(tokens(s)).forEach(function (w) { topic.add(w); }); });
    return list.filter(function (s, i) { return suspect[i] && !shared(subjectWords(tokens(s)), topic); }).map(clip);
  }

  /* ---------- vague as a whole ---------- */

  /** True when most sentences rely on vague words (a share, so length does not matter). */
  function mostlyVague(ctx) {
    if (ctx.features.vagueTerms.length < 3) return false;
    const list = t.sentences(ctx.text);
    const vague = list.filter(function (s) { return t.hasAnyTerm(t.prepare(s), L.VAGUE); });
    return vague.length * 2 >= list.length;
  }

  return { repeated: repeated, contradictions: contradictions, unrelated: unrelated, mostlyVague: mostlyVague };
});
