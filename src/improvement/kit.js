/*
 * Text tools shared by the improvement strategies: cleanup, splitting the
 * instruction from pasted material, English task parsing, assembly and the
 * preservation check. Nothing here decides *what* to add; strategies do.
 */
PromptCraft.define('improveKit', function (require) {
  'use strict';
  const t = require('textUtils');
  const features = require('features');
  const L = require('lexicon');
  const P = require('improveLanguage');
  const protect = require('improveProtect');

  const FENCE = /```[\s\S]*?```/g;

  /* Lines that only code has: braces, semicolons, "def f(x):", "x = …", "import x". */
  const CODE_LINE = /[{};]\s*$|^\s*[})\]]+[,;)]*\s*$|^\s*(?:def|class|for|while|if|elif|else|try|except|with)\b.*:\s*$|^\s*(?:function|const|let|var|import|from\s+\w+\s+import|#include|public|private|return|print|console\.)\b.*[({;='"\w]|^\s*[A-Za-z_][\w.\[\]]*\s*[-+*\/]?=\s*\S/;

  /** Index of the first line of code pasted without ``` fences, or -1. */
  function codeStart(lines) {
    const first = lines.findIndex(function (l, i) { return i > 0 && CODE_LINE.test(l) && !lineMarker(l); });
    if (first === -1) return -1;
    const rest = lines.slice(first).filter(function (l) { return l.trim(); });
    const coded = rest.filter(function (l) { return CODE_LINE.test(l); }).length;
    return rest.length >= 2 && coded >= 2 && coded * 2 >= rest.length ? first : -1;
  }

  /** Tidy whitespace and capitalisation without touching code blocks. */
  function cleanup(text, lang) {
    const src = t.normalize(text).replace(/\r\n?/g, '\n');
    const parts = src.split(/(```[\s\S]*?```)/);
    const out = parts.map(function (part, i) {
      if (i % 2 === 1) return part;
      const lines = part.split('\n');
      const at = parts.length === 1 ? codeStart(lines) : -1;
      const code = at === -1 ? '' : (lines[at - 1].trim() ? '\n' : '\n\n') + lines.slice(at).join('\n').replace(/\s+$/, '');   // indentation matters
      if (code) part = lines.slice(0, at).join('\n').trim();
      let s = part.replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n');
      // Code, quotes and links are skipped: `for i in range(10)` must keep its "i".
      // So is text given to be checked or translated: its mistakes are the point.
      const own = i === 0 ? protect.material(s) : { sure: false };
      const end = own.sure ? own.at : s.length;
      if (lang === 'en') s = protect.outside(s.slice(0, end), function (x) { return x.replace(/(^|[\s(])i(?=[\s',.!?)])/g, '$1I'); }) + s.slice(end);
      return s + code;
    }).join('').trim();
    const first = protect.spans(out)[0];
    return /^[a-z]/.test(out) && !(first && first[0] === 0) ? out.charAt(0).toUpperCase() + out.slice(1) : out;
  }

  const TERMINAL = /[.!?।:;)\]"'”’]$/;

  /** Give a sentence a final punctuation mark in the style of its language. */
  function endSentence(s, lang) {
    const str = String(s).trim();
    if (!str || TERMINAL.test(str)) return str;
    if (lang === 'hi') return str + '।';
    return str + '.';
  }

  function stripEnd(s) { return String(s).trim().replace(/[.!।]+$/, '').trim(); }

  /** Insert a phrase before the sentence's final punctuation. */
  function appendPhrase(sentence, phrase, lang) {
    const s = String(sentence).trim();
    const m = s.match(/^(.*?)([.!?।]*)$/);
    const end = m[2] || (lang === 'hi' ? '।' : '.');
    return m[1] + phrase + end;
  }

  /**
   * Separate the instruction from material the user pasted (code blocks, text
   * after "…:" or after a first line ending in a colon). The material is kept
   * byte-for-byte and placed after the improved instruction.
   */
  /* "… 2. Prisma changes: …": the colon belongs to a numbered section, it does not introduce pasted text. */
  function inList(beforeColon, line) {
    if (inlineMarkers(line).length) return true;
    const clause = beforeColon.split(/[.!?]\s+/).pop();
    return /[.!?]\s/.test(beforeColon) && /^\s*\d+(?:\.\d+)*[.)]?\s/.test(clause);
  }

  function split(text) {
    // "… Here is the text: <material>", as written by this engine.
    const intro = P.MATERIAL_INTRO.exec(text);
    if (intro && intro.index > 0) {
      const material = text.slice(intro.index + intro[0].length).trim();
      if (material) {
        return { instruction: text.slice(0, intro.index).trim(), attachment: material,
          attachmentKind: /^```/.test(material) ? 'code-block' : 'after-colon', trailing: '', intro: intro[0].trim() };
      }
    }
    const blocks = text.match(FENCE) || [];
    const lines = text.split('\n');
    const codeAt = blocks.length ? -1 : codeStart(lines);
    if (codeAt > 0) {
      const before = lines.slice(0, codeAt).join('\n').trim().replace(/\s*:$/, '');
      return { instruction: before, attachment: lines.slice(codeAt).join('\n'), attachmentKind: 'after-colon', trailing: '', isCode: true };
    }
    let rest = text.replace(FENCE, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    let attachment = blocks.length ? blocks.join('\n\n') : '';
    let kind = blocks.length ? 'code-block' : null;
    let trailing = '';

    if (blocks.length) {
      // Text after the code block (e.g. "It returns 1 instead of 5") stays with the instruction.
      rest = rest.replace(/:\s*\n+/, '.\n').replace(/\s*\n+\s*/g, ' ').replace(/:\s*$/, '').trim();
    } else {
      const firstLine = rest.split('\n')[0];
      const colon = firstLine.match(/^((?:[^:]|:\/\/){3,160}?):(?!\/\/)\s*(\S[\s\S]*)?$/);   // not the colon of a link
      const afterFirst = rest.slice(firstLine.length).trim();
      if (colon && /^\s*https?:\/\//.test(colon[2] || '')) {
        // a URL is not pasted material
      } else if (colon && (colon[2] || afterFirst) && !inList(colon[1], firstLine)) {
        const material = ((colon[2] || '') + (afterFirst ? '\n' + afterFirst : '')).trim();
        if (t.wordCount(material) >= 1) {
          attachment = material;
          kind = 'after-colon';
          rest = colon[1].trim();
        }
      } else if (/:\s*$/.test(firstLine) && afterFirst) {
        attachment = afterFirst;
        kind = 'after-colon';
        rest = firstLine.replace(/:\s*$/, '').trim();
      }
    }
    return { instruction: rest, attachment: attachment, attachmentKind: kind, trailing: trailing };
  }

  /* ---------- English task parsing ---------- */

  const LEAD = /^(?:(?:please|kindly|hey|hi|ok|okay)[,!]?\s+)*(?:(?:can|could|would|will) you(?: please)?\s+|i (?:want|need|would like) you to\s+|i want to\s+|i need to\s+|help me(?: to)?\s+|i need\s+|i want\s+)?(?:please\s+)?/i;

  /**
   * Split an English instruction into {lead, verb, rest}. "Can you explain
   * recursion?" → verb "explain", rest "recursion".
   */
  function englishTask(sentence) {
    const s = stripEnd(String(sentence).replace(/\?+$/, ''));
    const lead = (s.match(LEAD) || [''])[0];
    const body = s.slice(lead.length);
    const m = body.match(/^([A-Za-z][A-Za-z-]*)\b\s*(.*)$/);
    if (!m) return { lead: lead, verb: '', rest: body, question: /\?\s*$/.test(sentence) };
    return { lead: lead, verb: m[1], rest: m[2], question: /\?\s*$/.test(sentence) };
  }

  /** Display form for well-known field names ("machine learning" → "Machine Learning"). */
  const DISPLAY = {
    'machine learning': 'Machine Learning', 'artificial intelligence': 'Artificial Intelligence',
    'deep learning': 'Deep Learning', 'data science': 'Data Science', 'cloud computing': 'Cloud Computing',
    'quantum computing': 'Quantum Computing', 'internet of things': 'Internet of Things',
    'natural language processing': 'Natural Language Processing', 'computer vision': 'Computer Vision',
    'blockchain': 'Blockchain', 'cybersecurity': 'Cybersecurity', 'python': 'Python', 'javascript': 'JavaScript',
    'typescript': 'TypeScript', 'java': 'Java', 'sql': 'SQL', 'html': 'HTML', 'css': 'CSS', 'ai': 'AI', 'ml': 'ML'
  };

  function display(phrase) {
    const key = String(phrase).toLowerCase().trim();
    return Object.prototype.hasOwnProperty.call(DISPLAY, key) ? DISPLAY[key] : phrase;
  }

  /** Replace known field names inside a sentence with their display form. */
  function displayIn(sentence) {
    let s = sentence;
    Object.keys(DISPLAY).forEach(function (k) {
      if (k.length < 4) return; // short forms (ai, ml, css) are left as written
      s = s.replace(new RegExp('\\b' + t.escapeRegExp(k) + '\\b', 'gi'), DISPLAY[k]);
    });
    return s;
  }

  /** Strip a leading article or possessive from a noun phrase. */
  function bare(phrase) {
    return String(phrase).replace(/^(?:a|an|the|some|my|our|your|this|that)\s+/i, '').trim();
  }

  /* ---------- preservation ---------- */

  function contentWords(text) {
    return features.contentWords(t.prepare(text), []);
  }

  /** Content words of `original` that do not appear anywhere in `improved`. */
  function lostWords(original, improved) {
    const have = new Set(contentWords(improved));
    const seen = new Set();
    return contentWords(original).filter(function (w) {
      if (seen.has(w)) return false;
      seen.add(w);
      return !have.has(w);
    });
  }

  function hasPlaceholder(text) { return /\[[^\]\n]{2,}\]/.test(text); }

  /* ---------- structure: list markers, section numbers, sentences ---------- */

  /** A marker at the start of a line: "1. ", "1.2 ", "2) ", "- ", "* ", "• ", "## ", "a) ". */
  const LINE_MARKER = /^(\s*)(#{1,6}\s+|[-*•]\s+|\d+(?:\.\d+)+\.?\s+|\d+[.)]\s+|[a-z][.)]\s+)/i;

  function lineMarker(line) {
    const m = LINE_MARKER.exec(line);
    return m ? m[1] + m[2] : '';
  }

  /**
   * Section numbers written inside one line ("… sections. 1. Roles. 2. Prisma
   * changes: …"). A number counts only after the start of the line or the end
   * of a sentence, written "2." / "2)" / "2.1", and only when there are two or
   * more whose top-level numbers go up one step at a time. So "version 2. to
   * version 3." or "PostgreSQL 14. Port 8080" are not sections.
   * Returns [{at, end, label, depth}] (at: start of the number, end: start of the item text).
   */
  function inlineMarkers(line) {
    const found = [];
    const re = /(^|[.!?:;]\s+)((\d+)(?:\.\d+)+\.?|(\d+)[.)])\s+(?=\S)/g;
    let m;
    while ((m = re.exec(line))) {
      const label = m[2];
      found.push({ at: m.index + m[1].length, end: m.index + m[0].length, label: label, top: Number(m[3] || m[4]),
        depth: (label.replace(/[.)]$/, '').match(/\./g) || []).length });
      re.lastIndex = m.index + m[0].length;
    }
    const ok = found.length >= 2 && found.every(function (f, i) {
      return !i || f.top === found[i - 1].top || f.top === found[i - 1].top + 1;
    });
    return ok ? found : [];
  }

  const ABBREVIATION = /(?:^|[\s(])(?:e\.g|i\.e|vs|mr|mrs|ms|dr|approx|incl|no|fig|cf)\.$/i;

  /**
   * Sentence spans of one line, covering it completely (each span keeps its
   * trailing spaces). A sentence never ends inside (…) or […], after a bare
   * section number ("2."), after a common abbreviation, or before a lowercase word.
   */
  function sentenceSpans(line) {
    const spans = [];
    let depth = 0;
    let start = 0;
    for (let i = 0; i < line.length; i++) {
      const c = line.charAt(i);
      if (c === '(' || c === '[') depth++;
      else if ((c === ')' || c === ']') && depth) depth--;
      else if (!depth && /[.!?]/.test(c) && /\s/.test(line.charAt(i + 1))) {
        let j = i + 1;
        while (j < line.length && /\s/.test(line.charAt(j))) j++;
        if (j >= line.length) break;
        const piece = line.slice(start, i + 1).trim();
        if (/^\d+(?:\.\d+)*[.)]?$/.test(piece) || ABBREVIATION.test(line.slice(0, i + 1))) continue;
        if (!/[A-Z0-9"'“‘(\[`*#•-]/.test(line.charAt(j))) continue;
        spans.push([start, j]);
        start = j;
        i = j - 1;
      }
    }
    if (start < line.length) spans.push([start, line.length]);
    return spans;
  }

  function sentencesIn(line) {
    return sentenceSpans(line).map(function (sp) { return line.slice(sp[0], sp[1]).trim(); }).filter(Boolean);
  }

  return {
    lineMarker: lineMarker, inlineMarkers: inlineMarkers, sentenceSpans: sentenceSpans, sentencesIn: sentencesIn,
    cleanup: cleanup, endSentence: endSentence, stripEnd: stripEnd, appendPhrase: appendPhrase,
    split: split, englishTask: englishTask, display: display, displayIn: displayIn, bare: bare,
    contentWords: contentWords, lostWords: lostWords, hasPlaceholder: hasPlaceholder,
    PROGRAMMING_LANGUAGES: L.PROGRAMMING_LANGUAGES
  };
});
