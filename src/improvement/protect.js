/*
 * Protected text: everything Improve must copy exactly as the user wrote it.
 *
 *   spans(text)          [[start, end], …] of code (fenced, inline or unformatted), links, email
 *                        addresses, file paths, quoted text, placeholders and identifiers
 *   mask(text)           {text, restore(s)}: each span becomes one private-use character, so the
 *                        correction and rewriting rules cannot see or change what is inside
 *
 * When it is unclear where unformatted code ends, more is protected rather than less.
 */
PromptCraft.define('improveProtect', function () {
  'use strict';

  const EXT = 'js|jsx|ts|tsx|py|java|c|cpp|cs|h|go|rs|rb|php|html?|css|scss|json|xml|ya?ml|toml|ini|env|md|txt|csv|tsv|xlsx?|docx?|pptx?|pdf|png|jpe?g|gif|svg|mp[34]|wav|zip|tar|gz|sql|db|sh|bat|exe|log|ipynb|lock';
  const PATTERNS = [
    /```[\s\S]*?(?:```|$)/g,
    /`[^`\n]+`/g,
    /\b(?:https?|ftp|file):\/\/\S*[^\s.,;:!?)\]'"]/gi,
    /\bwww\.\S*[^\s.,;:!?)\]'"]/gi,
    /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g,
    /"[^"\n]{1,400}"/g, /“[^”\n]{1,400}”/g, /‘[^’\n]{1,400}’(?![A-Za-z])/g,
    /(^|[\s(:,])'(?=\S)[^'\n]{1,400}'(?![A-Za-z])/g,
    /\$?\{[^{}\n]*\}\}?/g, /\[[^\]\n]*\]/g, /<\/?[A-Za-z][^<>\n]*>/g,
    /(^|[\s(])(?:~|\.{1,2})?\/[\w.@-]+(?:\/[\w.@-]+)*\/?/g, /\b[A-Za-z]:\\[^\s"']+/g,
    // File names: at most 13 parts of up to 255 characters, tried only where a part begins (leading hyphens are not
    // part of the name), so a long run of dots or hyphens cannot make the search slow.
    new RegExp('(?<![\\w-])(-*)\\w[\\w-]{0,254}(?:\\.[\\w-]{1,255}){0,12}\\.(?:' + EXT + ')\\b', 'gi'),
    /\b\w{1,255}(?:\.\w{1,255}){0,12}\([^()\n]*(?:\([^()\n]*\)[^()\n]*)*\)/g,   // call(…), bounded like the file names
    /\b[A-Za-z]\w*\.[A-Za-z]\w*(?:\.\w+)*\b/g,                 // object.property
    /\b\w*_\w+\b/g,                                            // snake_case
    /\b[a-z]+[A-Z]\w*\b/g, /\b(?:[A-Z][a-z]+){2,}\w*\b/g,      // camelCase, PascalCase
    /\b[A-Z]{2,}[A-Z0-9-]*\b/g,                                // ALL CAPS
    /(^|\s)--?[A-Za-z][\w-]*/g, /(^|\s)[@#$][\w-]+/g
  ];

  /* Where unformatted code starts inside a line. */
  const CODE_START = /\bfor\s+\w+\s+in\s+(?:range\s*\(|[\w.()]+\s*:)|\b(?:for|while|if|switch)\s*\([^)]*(?:[=<>!&|;]|\w\()|\b(?:const|let|var|int|float|double|string|bool)\s+\w+\s*=|\bdef\s+\w+\s*\(|\bfunction\s*\w*\s*\(|\bclass\s+\w+\s*[:({]|\bprint\s*\(|\bconsole\.\w+|\breturn\s+[^;\n]*;|#include\b|\bimport\s+[\w{}*, ]+\s+from\s+['"]|\bselect\s+[\w*,.\s]+?\s+from\s+\w+\s*(?:where\b|join\b|;|$)|\bpublic\s+(?:static|class)\b|(?:^|\s)[A-Za-z_][\w.[\]]*\s*[-+*/]?=\s*(?:\w+\s*\(|[[{'"]|-?\d|\w+\s*;)/i;
  const CODE_TOKEN = /[()[\]{};=<>]|^\w+\.\w+|:$/;
  const CODE_LINE = /[{};]\s*$|^\s*[})\]]+[,;)]*\s*$|^\s*(?:def|class|for|while|if|elif|else|try|except|with)\b.*:\s*$|^\s*(?:function|const|let|var|import|from\s+\w+\s+import|#include|public|private|return|print|console\.)\b.*[({;='"]|^\s*[A-Za-z_][\w.[\]]*\s*[-+*/]?=\s*\S/;

  /** Unformatted code in one line: from where it starts to the last token that looks like code. */
  function codeRun(line) {
    const m = CODE_START.exec(line);
    if (!m) return null;
    const start = m.index + (/^\s/.test(m[0]) ? 1 : 0);
    let end = m.index + m[0].length;
    const re = /\S+/g;
    re.lastIndex = start;
    let tok;
    while ((tok = re.exec(line))) if (CODE_TOKEN.test(tok[0])) end = Math.max(end, tok.index + tok[0].length);
    const rest = /^\S*/.exec(line.slice(end))[0];
    return [start, end + rest.length];
  }

  function spans(text) {
    const src = String(text);
    const found = [];
    PATTERNS.forEach(function (re) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(src))) {
        const lead = (m[1] || '').length;
        if (m[0].length > lead) found.push([m.index + lead, m.index + m[0].length]);
        if (!m[0].length) re.lastIndex++;
      }
    });
    const lines = src.split('\n');
    const coded = lines.map(function (l) { return CODE_LINE.test(l); });
    const block = lines.length > 1 && coded.filter(Boolean).length >= 2;
    let at = 0;
    lines.forEach(function (l, i) {
      if (block && l.trim() && (coded[i] || /^(?: {2,}|\t)\S/.test(l))) found.push([at, at + l.length]);
      else {
        const run = codeRun(l);
        if (run) found.push([at + run[0], at + run[1]]);
      }
      at += l.length + 1;
    });
    found.sort(function (a, b) { return a[0] - b[0] || b[1] - a[1]; });
    return found.reduce(function (out, s) {
      const last = out[out.length - 1];
      if (last && s[0] < last[1]) last[1] = Math.max(last[1], s[1]);
      else out.push(s.slice());
      return out;
    }, []);
  }

  const FIRST = 0xE000;
  const LIMIT = 6000;   // private-use characters available
  const MASKED = /[-]/g;

  function mask(text) {
    const src = String(text);
    const found = spans(src);
    // Text that already uses private-use characters, or has too many spans, is not touched at all.
    if (MASKED.test(src) || found.length > LIMIT) { MASKED.lastIndex = 0; return null; }
    const kept = [];
    let out = '';
    let at = 0;
    found.forEach(function (s) {
      out += src.slice(at, s[0]) + String.fromCharCode(FIRST + kept.length);
      kept.push(src.slice(s[0], s[1]));
      at = s[1];
    });
    return {
      text: out + src.slice(at),
      kept: kept,
      restore: function (s) { return s.replace(MASKED, function (c) { return kept[c.charCodeAt(0) - FIRST]; }); }
    };
  }

  /* "Translate this: …", "Correct this sentence …", "Turn this paragraph into bullets: …": what follows is the user's material, mistakes included. */
  const ON_TEXT = /\b(?:translate|proofread|correct|edit|rewrite|rephrase|paraphrase|summari[sz]e|fix|convert|extract|check|grammar|reply|analy[sz]e|explain|format|improve|review|debug)\b|\b(?:this|these|following|below|given|my)\s+(?:\w+\s+){0,2}?(?:paragraphs?|text|sentences?|e?mails?|messages?|letter|essay|article|story|poem|passage|notes?|list|content|data|quote|caption|review|lines?|words?|code)\b/i;
  const GIVEN_TEXT = /\b(?:proofread|correct|fix|check|translate|rephrase|rewrite|paraphrase)\s+(?:(?:the\s+)?grammar\s+(?:of|in)\s+)?(?:this|the following|my|these)\s+(?:sentences?|paragraph|text|message|lines?|grammar)\s+(?=\S+\s+\S+)/i;

  /** Where the user's own material starts: {at, sure}. `sure`: it is material whatever the words before it say. */
  function material(text) {
    const given = GIVEN_TEXT.exec(text);
    const colon = /^([^:\n]{3,160}):\s*\S/.exec(text);
    if (colon && (!given || given.index + given[0].length > colon[1].length || /\b(?:in|into|to|of)\b[^:]*$/i.test(colon[1]))) return { at: colon[1].length, sure: ON_TEXT.test(colon[1]) };
    return given ? { at: given.index + given[0].length, sure: true } : { at: -1, sure: false };
  }

  /** Apply a replacement to the unprotected parts only. */
  function outside(text, fn) {
    const m = mask(text);
    return m ? m.restore(fn(m.text)) : text;
  }

  return { spans: spans, mask: mask, outside: outside, codeRun: codeRun, material: material, onText: function (s) { return ON_TEXT.test(s); } };
});
