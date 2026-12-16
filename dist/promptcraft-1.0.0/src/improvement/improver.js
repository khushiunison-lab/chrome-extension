/*
 * Improve Prompt engine.
 *
 *   improver.improve({ userPrompt, systemPrompt }) -> result (see ARCHITECTURE.md)
 *
 * Only the user prompt is improved. The system prompt is read as background
 * (for example, if it already sets the audience, no audience is added) but is
 * never changed, merged or copied into the output.
 *
 * Flow:
 *   0. Correct spelling and grammar (corrector.js) and write notes or run-ons as
 *      clear sentences (intent.js). Steps 1 to 4 then work on the corrected text.
 *      A prompt that needs none of this goes through them exactly as written.
 *   1. Analyse and score the prompt (Phase 3/4 engines, unchanged).
 *   2. Decide what kind of improvement is possible:
 *        empty · unsupported language · needs clarification (no task) ·
 *        already good (nothing reported) · expand · refine.
 *   3. expand: short prompts that score below 90 are rewritten by their
 *      category strategy into a task, the points that matter and the expected
 *      result. refine: longer or already strong prompts keep their wording;
 *      vague wording is made precise and missing information is added.
 *      Either way the result is one natural-language paragraph (paragraph.js);
 *      only multi-line code or pasted text follows it, unchanged.
 *   4. Safety checks: every content word of the original must survive, and
 *      nothing internal (rule ids, scores, engine wording) may appear.
 */
PromptCraft.define('improver', function (require) {
  'use strict';
  const t = require('textUtils');
  const scorer = require('scorer');
  const context = require('ruleContext');
  const rules = require('rules');
  const K = require('improveKit');
  const P = require('improveLanguage');
  const strategies = require('improveStrategies');
  const refiner = require('improveRefiner');
  const Para = require('improveParagraph');
  const corrector = require('improveCorrector');
  const intent = require('improveIntent');

  const SCHEMA_VERSION = 1;
  const EXPAND_BELOW = 90;   // prompts scoring 90+ get minimal (refine) changes only
  const EXPAND_MAX_WORDS = 20;
  const MATERIAL = /\b(?:this|these|attached|following|above|below|code|function|program|script|files?|articles?|reports?|texts?|paragraphs?|documents?)\b/i;
  const OWN_DETAILS = 4;     // content words from which a corrected request is specific enough as it is

  const STATUS = {
    improved: 'Improved',
    'needs-input': 'Improved: fill in the [placeholders]',
    'already-good': 'Already a good prompt',
    'needs-clarification': 'Needs clarification',
    empty: 'Empty prompt',
    'unsupported-language': 'Language not supported for improvement'
  };

  const CLARIFY = {
    en: 'What would you like done with this? For example: explain it, summarize it, write about it, or answer a question about it.',
    hi: 'आप इसके साथ क्या करवाना चाहते हैं? जैसे: इसे समझाना, इसका सारांश देना, इस पर लिखना या इसके बारे में कोई सवाल पूछना।',
    gu: 'તમે આની સાથે શું કરાવવા માગો છો? જેમ કે: તેને સમજાવવું, તેનો સારાંશ આપવો, તેના પર લખવું અથવા તેના વિશે પ્રશ્ન પૂછવો.',
    'hi-Latn': 'Aap iske saath kya karwana chahte ho? Jaise: samjhana, summary dena, iske baare mein likhna ya koi sawaal poochna.',
    'gu-Latn': 'Tame aana sathe shu karavva mango chho? Jem ke: samjavvu, summary aapvi, aana vishe lakhvu athva koi prashna puchvo.'
  };

  /* Text that must never appear in an improved prompt unless the user wrote it. */
  const RULE_ID = /\b[A-Z]{2,}(?:-[A-Z0-9]+)+\b/g;
  const INTERNAL = [
    /promptcraft/i, /\brule[- ]?engine\b/i, /\bscor(e|ing)\b/i, /\bseverity\b/i, /\bdimension\b/i,
    /\bclarity, specificity\b/i, /\bprompt[- ]engineering\b/i, /\bsystem prompt\b/i, /\bas an ai\b/i,
    /\banaly[sz]e this prompt\b/i, /\bimproved prompt\b/i, /\bmissing (essential|optional)\b/i
  ];

  function leaks(improved, original, systemPrompt) {
    const found = [];
    (improved.match(RULE_ID) || []).forEach(function (id) {
      if (rules.registry.get(id) && original.indexOf(id) === -1) found.push(id);
    });
    INTERNAL.forEach(function (re) { if (re.test(improved) && !re.test(original)) found.push(String(re)); });
    // No sentence of the system prompt may be copied into the user prompt.
    t.sentences(systemPrompt || '').forEach(function (s) {
      if (s.length >= 20 && improved.indexOf(s) !== -1 && original.indexOf(s) === -1) found.push('system prompt text');
    });
    return found;
  }

  /** Language the improvement is written in, or null if not supported. */
  function improveLanguage(lang, feats, text, noTask) {
    if (P.LANGS.indexOf(lang.primary) !== -1) return lang.primary;
    // Short English imperatives without function words ("Analyze sales data.")
    // are reported as 'other' by the language detector.
    const latinOnly = !/[^\u0000-ɏ\s\d\p{P}\p{S}]/u.test(text);
    const nonEnglishLatin = /[àâäçéèêëîïôöùûüÿñœæß¿¡]/i.test(text);
    if (latinOnly && !nonEnglishLatin && (feats.hasActionVerb || feats.isQuestion || feats.hasMathExpression || noTask)) return 'en';
    return null;
  }

  function findings(analysis) {
    const s = analysis.summary;
    return s.missingEssential.concat(s.problems, s.missingOptional);
  }

  /** "Here is the code: …"; material with several lines starts on its own line, unchanged. */
  function introduce(labelKey, material, lang) {
    return P.materialIntro(labelKey, lang) + (/\n/.test(material) ? '\n\n' : ' ') + material;
  }

  /*
   * Text after "…:" is pasted material when the task works on it ("Translate
   * this: …"). Otherwise it is part of the request ("a page with these
   * sections: …") and is written into the paragraph.
   */
  const TEXT_TASK = /\b(?:summari[sz]e|summary|translate|proofread|rewrite|rephrase|paraphrase|reword|shorten|condense|edit|correct|polish|reply|respond|convert|classify|categori[sz]e|sort|extract)\b/i;
  const INSPECT_TASK = /\b(?:fix|debug|analy[sz]e|review|improve|explain|compare|check|critique|evaluate|solve|format|clean|interpret)\b/i;
  const TEXT_CATEGORIES = ['summarization', 'translation', 'data_analysis', 'mathematics'];
  function worksOnText(parts, category) {
    if (parts.intro || parts.isCode || TEXT_CATEGORIES.indexOf(category.primary) !== -1 || TEXT_TASK.test(parts.instruction)) return true;
    const isList = Boolean(K.lineMarker(parts.attachment));
    return INSPECT_TASK.test(parts.instruction) && !isList;
  }

  /** The state handed to a strategy. */
  function makeState(input, analysis, ctx, lang, parts) {
    const fired = new Set(findings(analysis).map(function (f) { return f.ruleId; }));
    const instruction = parts.instruction;
    return {
      lang: lang,
      en: lang === 'en',
      input: input,
      analysis: analysis,
      category: analysis.category,
      instruction: instruction,
      instructionPrepared: t.prepare(instruction),
      attachment: parts.attachment,
      attachmentKind: parts.attachmentKind,
      task: lang === 'en' ? K.englishTask(instruction) : null,
      headline: K.endSentence(instruction, lang),
      fired: function (id) { return fired.has(id); },
      has: function (feature) { return ctx.satisfied(feature); },
      terms: function (list) { return t.hasAnyTerm(ctx.prepared, list); },
      test: function (re) { return t.testPattern(re, ctx.prepared); },
      tr: function (bundle) { return P.pick(bundle, lang); },
      ph: function (key) { return P.placeholder(key, lang); },
      /** A label and its value as a sentence. */
      field: function (labelKey, value) { return P.field(labelKey, P.placeholder(value, lang) || value, lang); },
      /** Pasted material with its introduction, or a placeholder asking for it. */
      material: function (labelKey, phKey) {
        return parts.attachment ? introduce(labelKey, parts.attachment, lang) : P.field(labelKey, P.placeholder(phKey, lang), lang);
      }
    };
  }

  /** Fills for reported gaps that the text does not already address. */
  function pendingFills(analysis, lang, text, covers) {
    const out = [];
    if (refiner.alreadyImproved(text)) return out;   // nothing more to ask for
    findings(analysis).forEach(function (f) {
      if (covers && covers.indexOf(f.ruleId) !== -1) return;
      const fill = P.FILLS[f.ruleId];
      if (!fill) return;
      const marker = P.fillMarker(f.ruleId, lang);
      if (!marker || text.indexOf(marker) !== -1) return;
      const body = P.fillText(f.ruleId, lang);
      if (out.some(function (x) { return x.text === body; })) return;
      out.push({ ruleId: f.ruleId, severity: f.severity, block: Boolean(fill.block), sentence: Boolean(fill.sentence), text: body, missing: f.missing });
    });
    // short labelled lines first, then sentences, then multi-line blocks
    const rank = function (x) { return x.block ? 2 : x.sentence ? 1 : 0; };
    return out.sort(function (a, b) { return rank(a) - rank(b); });
  }

  /** Missing details as sentences; what introduces pasted material goes last. */
  function fillSentences(fills) {
    return fills.filter(function (f) { return !f.block; }).concat(fills.filter(function (f) { return f.block; })).map(function (f) { return f.text; });
  }

  /** Strategy parts as one paragraph: task, details, points, expected result, material. */
  function paragraph(p, lang) {
    const out = [p.headline].concat(p.preface || [], Para.items(p.items, p.label, lang), p.closing, p.blocks || []).filter(Boolean);
    return out.map(function (x, i) { return i + 1 < out.length ? Para.period(x, lang) : x; }).join(' ');
  }

  function isShort(instruction, feats) {
    if (feats.hasList) return false;
    if (/\n/.test(instruction)) return false;
    return t.wordCount(instruction) <= EXPAND_MAX_WORDS && t.sentences(instruction).length <= 2;
  }

  function expand(state, strategy, analysis) {
    if (!strategy.expand) return null;
    const parts = strategy.expand(state);
    if (!parts) return null;
    const covers = parts.covers || [];
    let draft = paragraph(parts, state.lang);
    const fills = pendingFills(analysis, state.lang, draft, covers);
    if (fills.length) {
      // Details go right after the task; what introduces material goes last.
      const lineFills = fills.filter(function (f) { return !f.block; });
      const blockFills = fills.filter(function (f) { return f.block; });
      const preface = (parts.preface || []).concat(lineFills.filter(function (f) { return !f.sentence; }).map(function (f) { return f.text; }));
      const closing = [parts.closing].concat(lineFills.filter(function (f) { return f.sentence; }).map(function (f) { return f.text; })).filter(Boolean).join(' ');
      draft = paragraph({
        headline: parts.headline, preface: preface, label: parts.label, items: parts.items,
        closing: closing, blocks: (parts.blocks || []).concat(blockFills.map(function (f) { return f.text; }))
      }, state.lang);
    }
    return { text: draft, parts: parts, fills: fills };
  }

  /**
   * The user's text as {prose, material}. Code with line breaks and pasted
   * text are kept apart, because putting them on one line would damage them.
   */
  function separate(text, parts) {
    if ((parts.attachmentKind === 'after-colon' || parts.intro) && parts.attachment) {
      const at = text.lastIndexOf(parts.attachment);
      if (at > 0) return { prose: text.slice(0, at).trim(), material: parts.attachment };
    }
    const blocks = (text.match(/```[\s\S]*?```/g) || []).filter(function (b) { return /\n/.test(b); });
    if (!blocks.length) return { prose: text, material: '' };
    let prose = text;
    blocks.forEach(function (b) { prose = prose.replace(b, function () { return '\n'; }); });
    prose = prose.replace(/:[ \t]*\n\s*/g, function (m, at) { return prose.slice(at + m.length).trim() ? '.\n' : ''; });
    return { prose: prose.trim(), material: blocks.join('\n\n') };
  }

  /** The label that introduces the material of this task. */
  function materialLabel(parts, category) {
    if (parts.attachmentKind === 'code-block' || parts.isCode) return 'code';
    return category.primary === 'data_analysis' ? 'data' : 'text';
  }

  /** The user's own text as one paragraph, followed by any pasted material. */
  function tidy(text, parts, category, lang, additions) {
    const own = separate(text, parts);
    const extra = additions || [];
    if (own.material && !extra.length && !Para.isStructured(own.prose) && !/\n/.test(own.material)) return text;
    if (!own.material) return Para.compose(Para.flatten(own.prose, lang), extra, '', lang);
    // Material this engine introduced earlier ("Here is the code: …") keeps its introduction.
    const bare = parts.intro ? parts.instruction : own.prose.replace(/\s*:$/, '');
    if (parts.intro && !extra.length && !Para.isStructured(bare)) return text;
    const gap = /\n/.test(own.material) ? '\n\n' : ' ';
    const material = (parts.intro || P.materialIntro(materialLabel(parts, category), lang)) + gap + own.material;
    return Para.compose(Para.flatten(bare, lang), extra, material, lang);
  }

  function refine(state, analysis, text, short, ignores, added, parts, specific) {
    // Optional one-line instructions are only added to short prompts; a
    // detailed prompt only gets placeholders for information that is missing. A corrected
    // request with its own details is only asked for material it cannot do without (code, text).
    const fills = pendingFills(analysis, state.lang, text, ignores).filter(function (f) { return specific ? f.block && !state.attachment && MATERIAL.test(text) : short || !f.sentence; });
    const own = tidy(text, parts, analysis.category, state.lang);
    const plain = fills.filter(function (f) { return !f.block; });
    const blocks = fills.filter(function (f) { return f.block; });
    const all = tidy(text, parts, analysis.category, state.lang, fillSentences(plain).concat(added || [], fillSentences(blocks)));
    return { text: all, fills: fills, restructured: own !== text };
  }

  /* ---------- result metadata ---------- */

  const PRESERVE_CHECKS = [
    ['hasProgrammingLanguage', 'Programming language'], ['hasAudience', 'Audience'], ['hasLevel', 'Level'],
    ['hasTone', 'Tone'], ['hasLength', 'Length'], ['hasOutputFormat', 'Output format'],
    ['hasTimeframe', 'Timeframe'], ['hasConstraint', 'Constraints'], ['responseLanguageSpecified', 'Response language']
  ];

  function preservedInfo(feats, parts, instruction) {
    const out = [{ kind: 'task', text: instruction }];
    PRESERVE_CHECKS.forEach(function (c) { if (feats[c[0]]) out.push({ kind: c[1], text: c[1] + ' kept as written.' }); });
    if (parts.attachment) out.push({ kind: 'material', text: 'Your pasted ' + (parts.attachmentKind === 'code-block' ? 'code' : 'text') + ' is kept unchanged.' });
    return out;
  }

  /** "Still needed from you" for each clarification that asks the user for a value. */
  function semNeeds(applied) {
    const out = [];
    applied.forEach(function (c) {
      const ph = (c.marker.match(/\[[^\]\n]{2,}\]/) || [])[0];
      if (!c.need || !ph) return;
      let entry = out.filter(function (o) { return o.placeholder === ph; })[0];
      if (!entry) { entry = { priority: 'recommended', need: c.need, placeholder: ph, phrases: [] }; out.push(entry); }
      if (c.found && entry.phrases.indexOf(c.found) === -1) entry.phrases.push(c.found);
    });
    // Name the exact phrase each answer is for.
    return out.map(function (o) {
      const where = o.phrases.length ? ' For: ' + o.phrases.map(function (p) { return '"' + p + '"'; }).join(', ') + '.' : '';
      return { priority: o.priority, text: o.need + where, placeholder: o.placeholder };
    });
  }

  /*
   * Vague words that are still unclear in the final prompt, with the phrase
   * around each one. A word counts as resolved when it is gone or when the
   * improved prompt asks about it right there ("fast (target: [..])").
   */
  function openVague(words, text) {
    const phrases = [];
    const masked = text.replace(/\[[^\]\n]*\]/g, function (m) { return m.replace(/./g, ' '); });
    words.forEach(function (w) {
      const re = new RegExp('(^|[^A-Za-z])(' + t.escapeRegExp(String(w)) + ')(?![A-Za-z])', 'gi');
      let m;
      while ((m = re.exec(masked))) {
        const at = m.index + m[1].length;
        const rest = text.slice(at + m[2].length).split(/[.!?;]\s|\n/)[0];
        if (/\((?:[^)]*\[|explain|state|define)/i.test(rest)) continue;
        const before = text.slice(0, at).split(/[.!?;:]\s|\n/).pop().split(/\s+/).slice(-3).join(' ');
        const after = rest.split(/\s+/).slice(0, 4).join(' ');
        const phrase = (before + ' ' + text.substr(at, m[2].length) + ' ' + after).replace(/\s+/g, ' ').replace(/[,;:]$/, '').trim();
        if (phrases.indexOf(phrase) === -1) phrases.push(phrase);
      }
    });
    return phrases;
  }

  function missingInfo(fills, analysis, lang, covers, resolved, improved) {
    const out = fills.filter(function (f) { return !f.sentence; }).map(function (f) {
      return { priority: f.severity === 'high' ? 'essential' : 'recommended', text: f.missing || f.text.split('\n')[0], placeholder: P.fillMarker(f.ruleId, lang) };
    });
    const vague = analysis.summary.problems.filter(function (p) { return p.ruleId === 'U-VAGUE-TERMS'; })[0];
    // Not repeated when the improved prompt already replaced the vague wording.
    // Words the improvement already resolved are not asked for again.
    const open = vague ? (vague.evidence || []).filter(function (w) { return (resolved || []).indexOf(String(w).toLowerCase()) === -1; }) : [];
    if (vague && open.length && (covers || []).indexOf('U-VAGUE-TERMS') === -1) {
      if (improved == null) {
        out.push({ priority: 'recommended', text: 'Replace vague words (' + open.join(', ') + ') with specific details.', placeholder: null });
      } else {
        // Only what is still vague in the improved prompt, named by its phrase.
        const phrases = openVague(open, improved);
        if (phrases.length) out.push({ priority: 'recommended', text: 'Still vague; replace with specific details: ' + phrases.map(function (p) { return '"' + p + '"'; }).join(', ') + '.', placeholder: null });
      }
    }
    return out;
  }

  function placeholdersIn(text, original) {
    const all = text.match(/\[[^\]\n]{2,}\]/g) || [];
    return all.filter(function (p, i) { return all.indexOf(p) === i && original.indexOf(p) === -1; });
  }

  function result(o) {
    return {
      schemaVersion: SCHEMA_VERSION,
      original: { userPrompt: o.userPrompt, systemPrompt: o.systemPrompt },
      improvedPrompt: o.improved,
      status: o.status,
      statusLabel: STATUS[o.status],
      mode: o.mode,
      category: o.category,
      language: o.language,
      strategy: o.strategy || null,
      changes: o.changes || [],
      preserved: o.preserved || [],
      missingInfo: o.missingInfo || [],
      placeholders: o.placeholders || [],
      clarification: o.clarification || null,
      clarificationInPromptLanguage: o.clarificationInPromptLanguage || o.clarification || null,
      scoreBefore: o.scoreBefore == null ? null : o.scoreBefore,
      scoreAfter: o.scoreAfter == null ? null : o.scoreAfter,
      // Meaning-level changes (formatting is not counted).
      semanticChanges: o.semanticChanges || 0
    };
  }

  /**
   * Improve a text whose spelling and wording are settled. `fixedFirst` is set when the user's text was
   * corrected first: a request that already has its own details then gets no general instructions on top.
   */
  function improveText(input, options, fixedFirst) {
    const userPrompt = typeof input === 'string' ? input : (input && input.userPrompt) || '';
    const systemPrompt = (input && typeof input === 'object' && input.systemPrompt) || '';
    const evaluated = scorer.evaluate({ userPrompt: userPrompt, systemPrompt: systemPrompt }, options);
    const analysis = evaluated.analysis;
    const category = {
      primary: analysis.category.primary, label: analysis.category.label,
      secondary: analysis.category.secondary, isMixed: analysis.category.isMixed
    };
    const base = {
      userPrompt: userPrompt, systemPrompt: systemPrompt, category: category,
      language: { primary: analysis.language.primary, label: analysis.language.label },
      scoreBefore: evaluated.score.score
    };

    if (analysis.overall.status === 'empty') {
      return result(Object.assign(base, { improved: '', status: 'empty', mode: 'none', scoreBefore: 0,
        changes: [], missingInfo: [{ priority: 'essential', text: 'Enter a prompt to improve.', placeholder: null }] }));
    }

    const ctx = context.build({ userPrompt: userPrompt, systemPrompt: systemPrompt }, options);
    const feats = ctx.features;
    const ids = findings(analysis).map(function (f) { return f.ruleId; });
    const lang = improveLanguage(analysis.language, feats, userPrompt, ids.indexOf('U-NO-TASK') !== -1);
    const cleaned = K.cleanup(userPrompt, lang || 'other');
    const parts = K.split(cleaned);
    if (parts.attachmentKind === 'after-colon' && !worksOnText(parts, analysis.category)) {
      parts.instruction = cleaned;
      parts.attachment = '';
      parts.attachmentKind = null;
    }
    // What is shown when nothing is added: the user's own text, as one paragraph.
    const kept = lang ? tidy(cleaned, parts, analysis.category, lang) : cleaned;

    const keep = function (status, extra) {
      const changed = kept !== userPrompt.trim();
      return result(Object.assign(base, {
        improved: kept, status: status, mode: 'keep',
        changes: !changed ? [] : [kept !== cleaned ? 'Formatting only: wrote your text as one paragraph; nothing was added.' : 'Tidied spacing and capitalisation only.'],
        scoreAfter: changed ? scorer.evaluate({ userPrompt: kept, systemPrompt: systemPrompt }, options).score.score : base.scoreBefore
      }, extra || {}));
    };

    if (!lang) return keep('unsupported-language');

    const state = makeState({ userPrompt: userPrompt, systemPrompt: systemPrompt }, analysis, ctx, lang, parts);
    // "… with these sections: home, about": nothing can be appended to this sentence.
    if (/:\s/.test(parts.instruction)) state.keepHeadline = true;
    const strategy = strategies.select(state);
    // A vague request ("Write something about AI", "Tell me about X") is
    // rewritten even when it has no reported gaps or a high score: the
    // wording itself is what can be made clearer.
    const vague = Boolean(strategy.rewritesVague);
    // Meaning-level refinement of the user's own sentences (English): vague
    // wording made precise, and what a detailed task still needs.
    const detailed = !isShort(parts.instruction, feats);
    // The text to refine: the instruction as it stands in the prompt; with pasted code,
    // the whole prompt (code fences are skipped); other pasted material is never edited.
    const instructionAt = cleaned.indexOf(parts.instruction);
    const semWhole = instructionAt === -1 && (!parts.attachment || parts.attachmentKind === 'code-block');
    const semSource = !parts.instruction ? null : instructionAt !== -1 ? parts.instruction : semWhole ? cleaned : null;
    const sem = lang === 'en' && semSource ? refiner.refine(state, semSource, detailed, userPrompt) : null;
    const semFound = Boolean(sem && sem.changes.length);

    // A bug report ("this function returns the wrong value") implies a request
    // to fix it; anything else without a task needs the user to say what they want.
    if (ids.indexOf('U-NO-TASK') !== -1 && strategy.id !== 'debugging' && !vague) {
      return keep('needs-clarification', {
        // Interface text is English; the prompt-language version is kept for reference.
        clarification: CLARIFY.en,
        clarificationInPromptLanguage: CLARIFY[lang],
        missingInfo: [{ priority: 'essential', text: CLARIFY.en, placeholder: null }]
      });
    }
    if (!ids.length && !vague && !semFound) return keep('already-good', { preserved: [{ kind: 'task', text: cleaned }] });

    let mode = 'refine';
    let out = null;
    // Words a strategy replaced on purpose (vague filler such as "stuff") do not count as lost.
    const lost = function (o) {
      const replaced = ((o.parts && o.parts.replaces) || []).concat(sem ? sem.replaced : []);
      return K.lostWords(userPrompt, o.text).filter(function (w) { return replaced.indexOf(w) === -1; });
    };
    const own = Boolean(fixedFirst) && !vague && (!parts.attachment || strategy.id !== 'debugging') && (fixedFirst.structured || K.contentWords(parts.instruction).length >= OWN_DETAILS);
    if (!own && (vague || evaluated.score.score < EXPAND_BELOW) && isShort(parts.instruction, feats)) {
      if (semFound && !semWhole) state.headline = K.endSentence(sem.text, lang);
      out = expand(state, strategy, analysis);
      if (out) {
        mode = 'expand';
        // Never lose what the user wrote: fall back to their own sentence as the headline.
        if (lost(out).length) {
          state.headline = K.endSentence(parts.instruction, lang);
          state.keepHeadline = true;
          out = expand(state, strategy, analysis);
          if (!out || lost(out).length) { out = null; mode = 'refine'; }
        }
      }
    }
    if (!out) {
      // The user's sentences, with vague wording made precise (pasted material is never edited).
      const source = !sem ? cleaned : semWhole ? sem.text
        : cleaned.slice(0, instructionAt) + sem.text + cleaned.slice(instructionAt + parts.instruction.length);
      out = refine(state, analysis, source, !detailed && !own, strategy.ignores || [], sem && !own ? refiner.additionSentences(sem.additions) : [], parts, own);
    }

    let improved = out.text;
    const leaked = leaks(improved, userPrompt, systemPrompt);
    if (leaked.length) throw new Error('Improve produced internal text: ' + leaked.join(', '));

    // Only meaning-level changes count: rewritten wording, requested missing
    // information, added task content. Reformatting alone is not an improvement.
    const semApplied = sem ? sem.changes.filter(function (c) { return improved.indexOf(c.marker) !== -1; }) : [];
    const formattingOnly = mode === 'refine' && !semApplied.length && !(out.fills || []).length;

    if (improved === cleaned || improved === kept || formattingOnly) {
      // Nothing can be added without inventing details. If real gaps remain
      // (for example vague wording), say so instead of calling it good.
      const serious = findings(analysis).filter(function (f) { return f.severity !== 'low'; });
      if (serious.length) {
        return keep('needs-clarification', {
          clarification: null,
          missingInfo: missingInfo([], analysis, lang, [], [], cleaned).concat(serious.filter(function (f) { return f.ruleId !== 'U-VAGUE-TERMS'; }).map(function (f) {
            return { priority: f.severity === 'high' ? 'essential' : 'recommended', text: f.suggestion, placeholder: null };
          }))
        });
      }
      return keep('already-good', { preserved: preservedInfo(feats, parts, parts.instruction) });
    }

    const placeholders = placeholdersIn(improved, userPrompt);
    const changes = semApplied.map(function (c) { return c.text; });
    if (mode === 'expand') {
      (out.parts.notes || []).forEach(function (n) { changes.push(n); });
      if (out.parts.items && out.parts.items.length && !vague) changes.push('Added ' + out.parts.items.length + ' clear instructions for this ' + category.label.toLowerCase() + ' task.');
      if (out.parts.closing) changes.push('Added a short closing instruction.');
    } else if (out.restructured) {
      changes.push('Formatting only: wrote your headings and list items as sentences in one paragraph; their content is kept.');
    }
    if (placeholders.length) changes.push('Marked information only you can provide with [placeholders] (' + placeholders.length + ').');
    if (parts.attachment) changes.push('Kept your pasted ' + (parts.attachmentKind === 'code-block' ? 'code' : 'text') + ' unchanged.');

    const after = scorer.evaluate({ userPrompt: improved, systemPrompt: systemPrompt }, options).score.score;
    return result(Object.assign(base, {
      improved: improved,
      status: placeholders.length ? 'needs-input' : 'improved',
      mode: mode,
      strategy: strategy.id,
      changes: changes,
      preserved: preservedInfo(feats, parts, parts.instruction),
      missingInfo: missingInfo(out.fills || [], analysis, lang, (out.parts && out.parts.covers) || [], sem ? sem.replaced : [], improved)
        .concat(semNeeds(semApplied)),
      placeholders: placeholders,
      semanticChanges: semApplied.length + (out.fills || []).length + (mode === 'expand' ? 1 : 0),
      scoreAfter: after
    }));
  }

  /* ---------- correction first ---------- */

  /* Clear instructions that the task rules do not list. */
  const TASK_START = /^(?:please\s+)?(?:deploy|install|configure|set up|connect|host|open|merge|migrate|run|integrate|send|upload|download|move|replace|rename|delete|print|record|automate|monitor|secure|publish)\s+\S+/i;
  const MAX_LISTED = 12;   // corrections named one by one

  function correctionNotes(changes) {
    const name = { spelling: 'Corrected spelling: ', grammar: 'Corrected grammar: ' };
    const out = [];
    Object.keys(name).forEach(function (kind) {
      const list = changes.filter(function (c) { return c.kind === kind; });
      list.slice(0, MAX_LISTED).forEach(function (c) { out.push(name[kind] + '"' + c.from + '" → "' + c.to + '".'); });
      if (list.length > MAX_LISTED) out.push('Corrected ' + (list.length - MAX_LISTED) + ' more ' + (kind === 'spelling' ? 'spelling mistakes.' : 'grammar mistakes.'));
    });
    return out;
  }

  /** Words that look misspelled but have no single clear correction. */
  function uncertainInfo(words) {
    if (!words.length) return [];
    return [{ priority: 'recommended', placeholder: null,
      text: 'Check the spelling; left as written because the intended word is not certain: ' + words.slice(0, 5).map(function (w) { return '"' + w + '"'; }).join(', ') + '.' }];
  }

  /**
   * The user's text with clear spelling and grammar mistakes corrected (nothing else):
   * {text, changed}. Used to decide whether a prompt that was invalid as typed can be improved.
   */
  function corrected(userPrompt) {
    const c = corrector.correct(userPrompt);
    return { text: c.text, changed: c.significant };
  }

  /**
   * @param {{userPrompt: string, systemPrompt?: string}|string} input
   * @param {{category?: string|object}} [options]
   */
  function improve(input, options) {
    const userPrompt = typeof input === 'string' ? input : (input && input.userPrompt) || '';
    const systemPrompt = (input && typeof input === 'object' && input.systemPrompt) || '';
    const fixed = corrector.correct(userPrompt);
    const english = fixed.language === 'en';
    const understood = english && (fixed.significant || intent.isNotes(userPrompt)) ? intent.rewrite(fixed.text) : { text: fixed.text, changes: [] };
    if (!fixed.significant && !understood.changes.length) {
      const plain = improveText(input, options);
      const unsure = uncertainInfo(fixed.uncertain);
      if (!unsure.length) return plain;
      plain.missingInfo = plain.missingInfo.concat(unsure);
      if (plain.status === 'already-good') { plain.status = 'needs-clarification'; plain.statusLabel = STATUS['needs-clarification']; }
      return plain;
    }

    const r = improveText({ userPrompt: understood.text, systemPrompt: systemPrompt }, options, { structured: Boolean(understood.structured) });
    // Everything reported about the user's prompt is about what they typed, not the corrected text.
    const before = scorer.evaluate({ userPrompt: userPrompt, systemPrompt: systemPrompt }, options);
    const category = before.analysis.category;
    r.original = { userPrompt: userPrompt, systemPrompt: systemPrompt };
    r.category = { primary: category.primary, label: category.label, secondary: category.secondary, isMixed: category.isMixed };
    r.language = { primary: before.analysis.language.primary, label: before.analysis.language.label };
    r.scoreBefore = before.score.score;
    r.changes = correctionNotes(fixed.changes).concat(understood.changes, r.changes.filter(function (c) { return !/^(?:Tidied|Formatting only)/.test(c); }));
    r.semanticChanges += fixed.changes.length + understood.changes.length;
    // Corrected text is an improvement, even when nothing else had to be added. Only a missing task still needs the user.
    const asked = r.status === 'needs-clarification' && TASK_START.test(r.improvedPrompt);
    if (asked) { r.clarification = null; r.clarificationInPromptLanguage = null; r.missingInfo = []; }
    if (r.status === 'already-good' || r.status === 'unsupported-language' || (r.status === 'needs-clarification' && !r.clarification)) {
      r.status = 'improved';
      r.statusLabel = STATUS.improved;
      r.mode = 'correct';
    }
    r.missingInfo = r.missingInfo.concat(uncertainInfo(fixed.uncertain));
    return r;
  }

  return { improve: improve, corrected: corrected, STATUS: STATUS, SCHEMA_VERSION: SCHEMA_VERSION, leaks: leaks };
});
