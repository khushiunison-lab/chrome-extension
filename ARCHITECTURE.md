# PromptCraft architecture

PromptCraft is a Manifest V3 Chrome extension that analyzes, scores and improves
prompts with deterministic local rules. It makes no network requests: no AI
APIs, no API keys, no servers. `scripts/validate.py` enforces this on every test run.

## Principles

1. **One engine, three hosts.** The engine is made of plain classic scripts that
   register with `PromptCraft.define()`. The same files load in the popup, the
   on-page panel (content scripts) and the JavaScriptCore test runner.
2. **The load order lives in one place.** `src/engine-files.json` is the canonical
   order. The validator fails if `popup.html`, `panel.html` or the manifest's
   `content_scripts` drift from it.
3. **The engine is pure.** Engine modules never touch the DOM, `chrome.*` or the
   network. UI code calls the engine and renders the results.
4. **System and user prompts are separate.** `improve()` receives only the user
   prompt and returns only improved task text. The system prompt is used for
   analysis context only, and the UI never writes to it during an improvement.
5. **No invented facts.** The improver adds task-appropriate structure. Where a
   detail genuinely depends on the user, it keeps a visible `[placeholder]`
   instead of making up a value.

## Folder layout

| Folder | Responsibility | Phase |
|---|---|---|
| `src/core/` | Namespace/module registry, text utilities | 1 |
| `src/rules/` | Lexicon, feature extraction, rule engine, context, universal rules, meaning checks (`consistency.js`: repetition, contradictions, unrelated remarks), open-ended requests (`open-request.js`), `category/*` rules | 2 |
| `src/category-detection/` | Weighted keyword/pattern classifier, mixed-category handling | 2 |
| `src/analyzer/` | Runs the applicable rules and produces dimension findings, issues and missing details | 3 |
| `src/scoring/` | Deterministic 0–100 overall score and per-dimension scores | 4 |
| `src/improvement/` | Category-specific transformation strategies | 5 |
| `src/validity/` | Three independent checks: `validity.js` (is there a task?), `system-prompt.js` (does the text set up an assistant?) and `ai-style.js` (does the style look AI-generated? A heuristic, not proof). `view-model.js` combines validity and AI style into one of three classifications of the original prompt (system prompt detection is not required for the AI label) | after 8 |
| `src/popup/` | Toolbar popup UI | 6 |
| `src/panel/` | Integrated on-page panel UI (shadow DOM) | 6–7 |
| `src/content-scripts/` | Site adapters for ChatGPT, Claude and Gemini (read and insert, never submit) | 7 |
| `tests/` | jsc test framework, unit tests, 100+ prompt fixtures | 1, 8 |
| `scripts/` | Static validation, icon generation | 1 |

## Phase 2: rule engine and category detection

Each prompt goes through these stages:

```
user prompt ──► features.extract()      language-aware signals (audience, tone, length, attached content, …)
            ──► language.detect()       en / hi / gu / hi-Latn / gu-Latn, mixed flag
            ──► categoryDetector.detect() primary + secondary categories, confidence
system prompt ► features.extract()      background only: can satisfy "missing" rules, never the task
                       │
                       ▼
            ruleContext.build()  ──►  ruleEngine.evaluate(registry)  ──►  findings
```

* **Matching.** Matching works on *folded* text. Spelling variants (nukta,
  chandrabindu, long and short vowel signs) are unified, and lexicon terms
  ending in `*` are stems. Gujarati case endings are stripped for subject
  checks. Hand-written regexes go through `textUtils.testPattern`, which folds
  them the same way.
* **Category detection.** Each category is a weighted sum of distinct
  term/pattern matches (`category-lexicon.js`). Some patterns carry negative
  weights, for example code translation versus language translation. Ties
  resolve by specificity. The primary category can subsume generic parents
  (email ⊃ writing). Secondary categories need at least 50% of the primary's
  score and a minimum of 4, and a prompt with secondary categories is reported
  as *mixed*.
* **Rule schema.** Every rule has `id`, `scope` (`universal`/`category`),
  `categories`, `dimension`, `severity`, `description`, `appliesTo`, `detect`,
  `message`, `suggestion`, `missing` and `supersedes`. The registry validates
  this schema when it loads.
* **Applicability.** Category rules apply to the *primary* category only.
  Rules about missing essential input set `applyWhenSecondary: true`. A
  specific rule that fires can `supersede` a generic one, so one problem is not
  reported twice.
* **Adding a rule.** Add it to a file in `src/rules/category/`. To add a
  category, create a new file there and list it in `src/engine-files.json`.
  `registry.js` discovers every `rules.category.*` module automatically.

## Phase 3: Prompt Analyzer

`PromptCraft.require('analyzer').analyze({ userPrompt, systemPrompt })` returns plain JSON for the UI:

```
{ schemaVersion, input: { userPrompt, systemPrompt },   // returned unchanged
  language, category: { primary, label, secondary[], isMixed, confidence },
  overall: { status: empty|incomplete|improvable|good|well-defined, label, text },
  dimensions: [ { id, label, description, relevant, status, statusLabel, explanation,
                  strengths[{text, evidence, source: user|system}],
                  problems[], missingEssential[], missingOptional[], suggestions[] } ],   // 12, fixed order
  summary: { strengths, problems, missingEssential, missingOptional, suggestions, relevantDimensions },
  meta: { rulesApplied, rulesSuppressed, usesSystemPrompt } }
```

* **Dimensions.** The 11 requested dimensions are Clarity, Content,
  Specificity, Context, Objective, Instructions, Completeness, Output Format,
  Constraints, Structure and Ambiguity. A 12th, Language Consistency, is kept
  from the original specification.
* **No duplicates.** Each rule finding belongs to exactly one dimension (its
  `rule.dimension`) and exactly one list:
  - `missingEssential`: high severity, with a missing detail.
  - `missingOptional`: medium or low severity, with a missing detail, and
    priority `recommended` or `optional`.
  - `problems`: findings that are not a missing detail.
* **Completeness.** It lists the essential gaps found in other dimensions by
  reference (`essentialGapsElsewhere`), not as duplicate findings.
* **Relevance.** A dimension that is not always relevant counts only if one of
  its rules applied to the prompt, or if the prompt already addresses it.
  Otherwise its status is `not-applicable`, which means no penalty.
* **Strengths.** Each dimension has its own strength detection, which reuses
  the extracted features. Strengths defer to rule results: a prompt is never
  credited for something a rule reports as missing.
* **Statuses.** Each dimension is one of `strong`, `good`,
  `needs-improvement`, `weak` or `not-applicable`. Phase 4 turns these into
  numbers.

## Phase 4: scoring engine

`scorer.evaluate({ systemPrompt, userPrompt })` returns `{ analysis, score }`.
`scorer.score(analysis)` scores an existing analysis. The scorer only reads the
analysis: it never re-runs rules or changes the input. The full model is in
[SCORING.md](SCORING.md), and every number is in `src/scoring/config.js`.

* **Dimension scores** come from the analyzer status: strong 100, good 75,
  needs improvement 100 − deductions (max 70), weak (max 30).
* **Weights.** Applicable dimensions only, re-normalised to 100%. Dimensions
  with issues are weighted up by their worst severity.
* **No points for keywords alone.** A dimension that no rule checked for this
  task is not counted, even if the prompt mentions it.
* **No double penalties.** Each finding is deducted once, in the dimension
  that owns it. Completeness without its own issue is "scored elsewhere".
* **Essential ceiling.** One missing essential caps the score at 59, and two
  or more cap it at 49.
* **Bands.** 90–100 Excellent, 80–89 Very Good, 70–79 Good,
  50–69 Needs Improvement, 0–49 Weak.

The score describes prompt quality as measured by these rules. It does not
guarantee that any AI model's answer will be accurate. Every result carries
that disclaimer.

## Phase 5: Improve Prompt engine

`improver.improve({ systemPrompt, userPrompt })` improves the user prompt only.
It reuses the analyzer and the scorer, and does not re-detect anything itself.
The system prompt is read as background: for example, an audience it sets
replaces the default audience. It is never changed, merged or copied into the
output.

**Decision flow**

| Situation | Result |
|---|---|
| Empty prompt | `empty`; nothing produced |
| Language other than en / hi / gu / Hinglish / romanized Gujarati | `unsupported-language`; only spacing is tidied, nothing is translated |
| No task (a bare topic or "hello") | `needs-clarification`, with a question in the prompt's language |
| No reported gaps | `already-good`; only spacing and capitalisation are tidied |
| Short prompt (≤ 20 words, ≤ 2 sentences) scoring below 90 | **expand**: the category strategy gives the task, the points that matter and the expected result |
| Longer or already strong prompt | **refine**: the user's text is kept; only placeholders for missing essential or recommended information are added |
| Gaps remain, but nothing can be added without guessing (vague words) | `needs-clarification`, listing what to change |

**One paragraph.** `paragraph.js` composes every result. Strategies still return
parts (`headline`, `preface`, `items`, `closing`, `blocks`); `paragraph.items()`
joins the items into sentences ("Include a, b, and c." or paired instructions),
and `paragraph.flatten()` turns the user's own headings, lists and "Label: value"
lines into prose. Multi-line code and pasted text are the only exception: they
follow the paragraph unchanged, introduced by "Here is the code:".

**Correction comes first.** `corrector.js` fixes spelling and grammar, `intent.js`
turns note-form requests into a clear task, and only then do the strategies run.
A prompt with nothing to correct or reword goes straight to the strategies.

- `protect.js` masks code, links, paths, quotes, placeholders and identifiers, and
  finds text given to be worked on ("translate this: …"), so neither is changed.
- `corrections.js` holds known mistakes and context rules; `word-list.js` holds the
  English words (those that may be corrected *to*, and those that are only left alone).
- A word is corrected only when one match is clearly nearest. Otherwise it stays as typed.
- Score, validity, category and language still describe the original prompt. An
  INVALID prompt can be improved if its corrected text is valid; it stays INVALID.

**Strategies** live in `src/improvement/strategies/`, one module per
category, plus `debugging` and `other`. A strategy may claim a prompt from
another category:
* debugging takes bug reports detected as coding;
* business takes marketing and business plans detected as planning;
* general question takes "which is best …" questions;
* writing takes edit verbs such as "shorten" or "rewrite".

The points each strategy adds depend on the *kind* of task. For example:
* education distinguishes a technology, a process, an event, a skill and a concept;
* email distinguishes a job application, leave, resignation, complaint, follow-up, thank you, apology, meeting, inquiry and reply;
* coding has standard features for well-known programs (a calculator, a to-do list, …).

**Missing information**
* Essential and recommended gaps that only the user can fill become
  `[placeholders]`, written in the prompt's language. They are never guessed.
* Optional gaps get a generic instruction only where it clearly helps:
  * a beginner audience for explanations (reported in `changes`);
  * a short summary length;
  * a professional tone for emails.
* Each placeholder is added once. Improving an improved prompt again changes
  nothing (tested on 164 prompts).

**Safety checks (always on)**
1. *Preservation:* every content word of the original must appear in the
   result. If a headline rewrite would lose one, the user's own sentence is
   used instead. Code blocks and pasted text are kept byte for byte.
2. *No leaks:* the result may not contain rule ids, scores, engine wording or
   any sentence of the system prompt.

**Result**
```
{ original: { userPrompt, systemPrompt }, improvedPrompt, status, statusLabel, mode,
  category, language, strategy, changes[], preserved[], missingInfo[{ priority, text, placeholder }],
  placeholders[], clarification, scoreBefore, scoreAfter }
```
The improved prompt is plain text that can be used directly. Everything else
is metadata for the UI and never appears inside the prompt.

## Phase 6: popup user interface

The popup (`src/popup/`) is a thin layer over the Phase 3–5 engines, which are
not changed by the UI:

| File | Role |
|---|---|
| `popup.html` | Markup. Loads the engine files (the `engine:start`/`engine:end` block, kept in sync with `src/engine-files.json` by `validate.py`), then `view-model.js` and `popup.js`. |
| `view-model.js` | `popupViewModel` module, no DOM. Validates input and turns `scorer.evaluate()` and `improver.improve()` results into display data with English labels. Unit-tested in jsc. |
| `popup.js` | Controller: reads the two inputs, calls the view model, renders with `textContent` only (prompt text is never parsed as HTML), and handles copy, tabs, reset and help. |
| `popup.css` | Layout and styles. 420 px wide, reflows down to 320 px. |

Sections: User Prompt (with word count), an optional collapsible System Prompt,
the Analyze Prompt / Improve Prompt / Reset buttons, and a results area with two
tabs. **Analysis** shows the 0–100 score gauge, band, category and language, the
scoring explanation, the 12 dimensions (status, bar, expandable explanation and
issues), strengths, weaknesses, ranked suggestions and the accuracy disclaimer.
**Improved Prompt** shows a status banner, the score change, the original prompt
(collapsed, grey) and the improved prompt (accent border, `[placeholders]`
highlighted), with **Copy Improved Prompt**, **Use as User Prompt** and lists of
what is still needed and what changed.

Rules the UI keeps:

- **Inputs are never changed by Analyze or Improve.** Only **Use as User Prompt**
  writes, and only to the User Prompt field. The System Prompt is passed to the
  engines as context and is never copied into or modified by any action.
- **English interface.** Every label, message, tooltip, explanation and
  suggestion is English. Only the user's own text appears in its language: the
  prompts, quoted evidence, and the improved prompt and its placeholders, which
  keep the prompt's language as in Phase 5.
- **Validation.** Empty or whitespace-only User Prompt, System Prompt without a
  User Prompt, and over-long input (over 20,000 characters) each get a clear message
  next to the field.
- Results are marked out of date when the prompt is edited after a run.
- Nothing is submitted anywhere. The page makes no network requests.

## Phase 7: Chrome integration

The popup is Chrome's toolbar popup (`action.default_popup`). It is tested
there, not only as a page in a tab.

- **Popup width fix.** Chrome sizes a toolbar popup to its page, starting from
  a tiny viewport. The Phase 6 CSS tied the width to the viewport (`100vw` and a
  `max-width` media query), so the real popup collapsed to about 150–190 px.
  The body now has a fixed 420 px width. `popup.js` adds the `pc-tab` class
  only when the page is not the toolbar popup (detected with
  `chrome.extension.getViews({type: 'popup'})`), which lets the page shrink in
  a narrow tab.
- **Copy fallback** now returns focus to the Copy button after the temporary
  copy field is removed.
- **Permissions: none.** See the README. `scripts/validate.py` rejects any
  permission that is not listed in its `PERMISSION_REASONS` with a reason.
- The popup does not keep state between openings. A new popup starts empty,
  with the cursor in the User Prompt.

Chrome limits a toolbar popup to 800×600 px and to the space on screen. At
420 px wide the popup grows with its content up to 600 px high (less on a small
screen) and scrolls after that.

## Phase 8: release review

**Engine fixes.** Each fix is covered by `tests/unit/release.test.js`.

- *Why-questions.* "Why does ice float?" produced "Definition of Why does ice
  float.", because the whole question became the topic. Education now has a
  `reason` kind for why-questions.
- *Software fault reports.* "Why does my website not load?" was classified as
  Education, and "My app keeps crashing" as Business. Fixes:
  - a Coding detection pattern for fault reports about a website, app, server
    or similar;
  - "not loading", "is down" and similar phrases now count as problems for
    `CODE-ERROR-DETAILS` and the debugging strategy.
- *Unstable debugging output.* Improving an improved debugging prompt again
  added "Programming language: [programming language]". The improver's own
  "Provide the corrected code" made `CODE-LANGUAGE` apply. Pasted code (a ```
  block) and requests for "corrected/fixed code" now count as existing code.
- *Documentation inside a coding request.* "Write a Python function … include
  a docstring" became Technical Documentation through subsumption. A negative
  pattern now discounts documentation that is only a requirement of new code.
- *Exam study.* "Help me understand … for my history exam" became Research
  through subsumption. A negative pattern now handles studying for an exam,
  test or homework.

**Performance.** Two hot spots made 20,000-character prompts slow: up to 6 s
in Chrome for repeated Indic text, and 1.4 s for a pasted English article.

- `fold()` (pure) is now cached: lexicon terms permanently, long texts in a
  small most-recent buffer.
- `containsPhrase()` caches compiled patterns and the collapsed text.
- `normalize()` replaced a RegExp that was quadratic on long space runs with
  an equivalent linear loop, checked against the old version on 20,007 strings.

After this, a 20,000-character article takes 0.14 s and the worst input found
about 1.8 s.

**Popup.**

- Copy and Use as User Prompt are disabled when a prompt needs clarification,
  because there is no improved prompt.
- Text in an unsupported script gets an English notice that the score is not
  reliable.

**Security.**

- The CSP is now `default-src 'none'`, with only `'self'` scripts, styles and
  images, `object-src`, `connect-src`, `base-uri` and `form-action` set to
  `'none'`, and `frame-ancestors 'none'`.
- `validate.py` enforces this and rejects `web_accessible_resources` and
  `externally_connectable`.
- A browser test checks that a request from the popup is refused.

**Release package.** `scripts/package.py` builds `dist/promptcraft-<version>/`
and a zip. The package passes the full browser suite (`run_ui_tests.py --extension`).

- **One file list.** Only the files in `scripts/release_files.py` ship. `validate.py`
  fails if the manifest or the popup uses a file that is not listed, or if a listed
  file is not used. To ship a new file, review it and add it there.
- **Version.** Two to four numbers with dots, such as `1.0.0`. Output is written
  directly inside `dist/` only, and links are refused.
- **Two checks.** `validate.py` runs on the project and again on the copied files.
  A file that changes after the first check is refused. The zip is written from the
  checked copies and read back.
- **If any step fails**, no new release appears and an earlier build stays as it was.

**What the release scan cannot see.** `validate.py` reads text and does not run code.
It refuses unsafe code that is written plainly, and common disguises such as
`w["fe" + "tch"]`. A person has to review every code change for:

- names built in other ways (`["s", "rc"].join("")`, character codes, text from a table),
- a global object or an element passed to a function, put in a list or returned, and
  then used with a variable name (`function run(w, n) { w[n](u); }`),
- `table[name] = value` and `Object.assign(x, y)` in scripts that do not use
  `document`. The rule engine needs them for its own tables. Scripts that use the
  page may not use them, except `window[OWN_HOST]`,
- code that reads page data for another purpose than scoring (`const { src } = img`
  is accepted, because reading alone sends nothing),
- what pictures contain,
- changes to `scripts/validate.py`, `scripts/package.py`, `scripts/release_files.py`
  and `tests/release/` themselves.

In the popup the security policy also blocks network requests. A content script has
no such policy of its own, so `src/content-scripts/` needs the closest review.

## Testing

`./run-tests.sh` runs everything offline using only macOS built-ins:

1. `python3 scripts/validate.py`: manifest validity, referenced files exist,
   engine load order, website access limited to the content script on the two
   ChatGPT addresses, and an offline scan of every shipped file (no `fetch`,
   XHR, WebSocket, WebRTC, dynamic `import()`, eval, remote URLs, API keys or
   AI-provider endpoints). Only the manifest keys in use are allowed. For scripts
   it also reads the code without comments and string contents, so indirect use
   (`const f = fetch`, `(0,eval)(…)`, `innerHTML`, `new Image()`) is refused while
   the same words in a message are not. `tests/release/` tests these checks and
   that `package.py` refuses an invalid project or one that changes while packaging.
2. `jsc tests/lib/framework.js <engine files> tests/unit/*.test.js tests/lib/report.js`:
   unit tests, including `tests/unit/view-model.test.js` for the popup's view
   model. Any failure exits non-zero.
3. With `--browser`: `python3 tests/browser/run_ui_tests.py` starts headless
   Google Chrome over the DevTools pipe. The browser has no internet: all
   traffic goes to an unreachable local proxy. It turns on developer mode,
   loads the unpacked extension and runs two modes, each in a fresh profile:
   - **popup:** the real toolbar popup, opened with `chrome.action.openPopup()`
     and attached before its scripts run. `ui_spec.py` and `popup_spec.py` run
     here. They cover the popup's identity, the manifest and granted permissions,
     size on large and small screens, reopening, clipboard with default, denied
     and missing permission or API, and the fallback and failure paths.
   - **tab:** `popup.html` in a tab with emulated widths of 420, 360 and 320 px.
     `ui_spec.py` runs here.

   Both modes compare the screen with direct engine calls in the same page.
   They also check for network requests outside the extension, for console
   errors, and that chrome://extensions reports no manifest or runtime errors.
   `--screenshots DIR` saves screenshots; real-popup ones are named `popup-*`.
