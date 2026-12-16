# PromptCraft – Prompt Accuracy & Improver

PromptCraft is a Chrome extension (Manifest V3) that checks how well a prompt
for an AI assistant is written, scores it from 0 to 100, explains what is
missing, and rewrites it into a clearer prompt. Everything runs offline in your
browser with local rules. There are no AI models, API keys or servers, and
nothing you type leaves your computer.

Version 1.0.0. All eight development phases are complete. See
[Release status](#release-status).

## Install

You need Google Chrome (or another Chromium browser that supports Manifest V3
extensions).

1. Unzip `dist/promptcraft-1.0.0.zip`, or use the ready folder
   `dist/promptcraft-1.0.0`.
2. Open `chrome://extensions` and turn on **Developer mode** (top right).
3. Click **Load unpacked** and select the `promptcraft-1.0.0` folder (the one
   that contains `manifest.json`).
4. Pin the extension: click the puzzle-piece icon in the toolbar, then the pin
   next to **PromptCraft**.
5. Click the PromptCraft icon to open it.

To update, replace the folder and click the reload arrow on the extension's
card in `chrome://extensions`. To remove it, click **Remove** on the card.

To build the package yourself from this project: `python3 scripts/package.py`.

## Use

1. Type or paste your prompt into **User Prompt**.
2. Optional: open **System Prompt** and add background instructions. They are
   used as context only and are never copied into or changed by Improve.
3. Choose an action:
   - **Analyze Prompt** (or Cmd/Ctrl+Enter): a Prompt Quality Score from 0 to
     100 with a band (for example Good), the detected category and language,
     an explanation of the score, 12 analysis dimensions with their status,
     strengths, weaknesses and ranked suggestions.
   - **Improve Prompt**: a rewritten User Prompt next to your original, always
     written as one natural-language paragraph. Details
     only you can give are left as highlighted `[placeholders]` and listed under
     "Still needed from you"; nothing is invented.
     In longer English prompts, vague requirements in your own sentences are
     made specific ("fast" asks for a measurable target, "ASAP" for a deadline,
     "etc." for the other items), and points the task usually needs but does not
     mention (for example tests, a rollback plan or owners) are added as
     sentences. Every sentence, technology name and restriction is kept.
     Reformatting alone is not counted as an improvement: a clear prompt with
     nothing to make more specific is reported as already good.
     Your own headings, bullets and numbered lists are turned into sentences
     with their content kept; section numbers stay ("In section 2, …") only when
     the text refers to them. Code or pasted text with several lines cannot be
     put on one line without damaging it, so it follows the paragraph unchanged.
4. **Copy Improved Prompt** copies the result. **Use as User Prompt** puts it
   into the User Prompt box so you can analyze or edit it again.
5. **Reset** clears both prompts and all results.

The 12 dimensions are Clarity, Content, Specificity, Context, Objective,
Instructions, Completeness, Output Format, Constraints, Structure, Ambiguity and
Language Consistency. A dimension that does not matter for a prompt is shown as
"Not needed" and is not counted. See [SCORING.md](SCORING.md) for how the score
is calculated.

The score rates how clearly and completely a prompt is written. It does not
guarantee that an AI model's answer will be accurate.

### Prompt classification

Above both result tabs, PromptCraft shows one of three results for the prompt
you entered (never for the improved version):

- **VALID AI-GENERATED SYSTEM PROMPT**: a valid prompt whose writing style
  looks AI-generated, whether it is a system prompt or a task request.
- **VALID USER PROMPT**: every other valid prompt, including system prompts
  without that style.
- **INVALID**: the validity check found no task to work with.

"AI-generated" is an estimate from writing style (stock phrases, sectioned
lists, formulaic openings, groups of three). Text alone cannot prove who wrote
it, so it can be wrong in both directions. Texts under 30 words are never judged
AI-generated. Text in a script PromptCraft cannot read gets no result.

**Prompt Validity**, on the Analysis tab, shows VALID or INVALID with the reason.
A vague prompt is still VALID; the card says what is vague and how to fix it.
System prompt and style detection read English only, and never change the score
or the improved prompt.

### Languages

The interface is in English. Prompts can be written in English, Hindi or
Gujarati, including Hindi or Gujarati typed in Latin letters (for example
"mujhe machine learning samjhao"). An improved prompt stays in the language of
your prompt.

### Categories

Prompts are sorted into one of 16 categories, with rules and improvements
specific to each: coding (including debugging), education, writing, creative
writing, email, translation, summarization, research, data analysis, business,
mathematics, technical documentation, planning, image generation, general
questions and other.

### Live score on ChatGPT

On chatgpt.com, a small "Prompt score" label appears just above the top-right
corner of the message box while you type. It shows the same 0–100 score and band
that **Analyze Prompt** gives for that text as a User Prompt (no System Prompt),
updated shortly after you pause typing or delete text. It disappears when the
message box is empty. It only reads the message box: it never changes, sends or
clears your message. Prompts over 20,000 characters show "too long to score"
instead.

Click the score to open the full PromptCraft results in a panel on the ChatGPT
page, for the text currently in the message box: the same Analysis and Improved
Prompt views as the popup. **Copy Improved Prompt** copies the result. **Use
Improved Prompt** replaces the text in the message box with it, only when you
click it, and never sends it. If you edit the message box while the panel is
open, the panel says so; **Refresh** updates the results. Close the panel with
✕ or Escape.

## Offline and privacy

- No network access. The extension's security policy blocks every connection
  (`connect-src 'none'`), and the code contains no network calls. It works
  without an internet connection.
- No AI services, API keys, accounts, tracking or analytics.
- Nothing is stored. When the popup closes, its contents are gone.
- No Chrome API permissions. The only website access is to chatgpt.com (and
  chat.openai.com) for the live score. Chrome shows this at install as "Read
  and change your data on chatgpt.com". The score is computed in the page by
  the same local engine, and the ChatGPT page and its message are never sent
  anywhere by the extension.
  - The toolbar popup needs only the manifest's `action` entry.
  - Copying uses the browser's Clipboard API after your click. Chrome allows
    this in an extension page without the `clipboardWrite` permission. If the
    API is unavailable, a standard copy fallback is used. If both fail, the popup
    tells you how to copy by hand.
  - `scripts/validate.py` fails if a permission is added without a documented
    reason.

## Limitations

- **Rule-based judgement.** The score and suggestions come from keyword and
  pattern rules, not from understanding. Unusual wording can be misread, a
  prompt can be put in the wrong category, and well-written prompts sometimes
  score lower than they deserve (or the reverse). In the final review, 24 of 32
  new test prompts first matched the expected category and result. Four
  defects found that way were fixed, which brought it to 28 of 32. That second
  figure is not an independent measure, because the fixes were made with these
  prompts. The remaining four are judgement calls; see the next point.
- **Short but specific prompts are left alone.** A prompt that scores 90 or more
  is reported as already good and left unchanged, unless it is a vague request
  in English ("Write something about AI", "Tell me about climate change"),
  which Improve rewrites into a clear task about the same topic. Some short prompts score that
  high: "Plan a 3-day trip to Paris." does not ask for budget or interests, and a
  debugging question that quotes the error but not the code scores 100.
- **Meaning-level refinement is rule-based and English only.** It recognises
  common vague words and phrases; wording it has no rule for is left as written.
  Only sentences that give an instruction or state a requirement are rewritten,
  so a description ("I regularly exercise") is never changed. The category
  detection is unchanged, so a request such as "a welcome message for our
  website" can still be treated as a coding task.
- **Repetition, contradictions and unrelated remarks are found by rules.** The
  score never depends on length, but these checks only catch clear cases.
  Unrelated content needs a marker such as "by the way", and a contradiction
  expressed in different words is missed. The last two checks read English only.
- **A few improved prompts still score lower than the original.** This happens
  when the rewritten text is detected as another category, or when a short list
  was what showed the requirements. Length is never the reason.
- **List items are turned into sentences by rules.** An unusual item can read a
  little stiffly, and a capital letter is kept when the word may be a name.
- **Spelling correction is rule-based.** Improve corrects English spelling and common
  grammar mistakes offline. Unclear words stay as typed, so some mistakes remain.
  Hindi, Gujarati and romanized text get only a short list of known corrections.
- **Improvements are templates.** Improve adds structure and points typical for
  the category. It cannot know your situation, which is why it leaves
  `[placeholders]`. Review the result before using it.
- **Supported languages only.**
  - In other languages the rules cannot read the prompt. Text in another script
    (for example Chinese or Arabic) gets a notice that the score is not reliable,
    and Improve reports the language as not supported.
  - A prompt in another language written in Latin letters (for example Spanish
    or German) cannot be told apart from an English topic without a task. It may
    get a low score and "Needs clarification" instead.
- **Nothing is saved.** Closing the popup (including clicking outside it) clears
  your prompts. Copy anything you want to keep.
- **Very long prompts.**
  - Prompts are limited to 20,000 characters.
  - Typical prompts are processed in well under a second, and a 20,000-character
    pasted English article takes about 0.15 s.
  - The slowest input found, 20,000 characters of repeated Hindi or Gujarati
    text, takes about 2 seconds, during which the popup does not respond.
- **Popup size.**
  - The popup is 420 px wide and at most 600 px tall (Chrome's limit), or
    shorter on small screens. Longer results scroll.
  - Very high browser zoom has not been tested; above about 190 % Chrome's
    800 px popup limit could make the popup scroll sideways.
- **Live score on ChatGPT.**
  - It finds the message box by its current element names on chatgpt.com. If
    ChatGPT changes its page, the score may stop appearing until the extension
    is updated; ChatGPT itself keeps working.
  - Automated tests run on a local mock of the ChatGPT page, not on the live
    site. On the live site, the logged-out message box was inspected; the
    logged-in message box has not been tested.
- **Tested setup.**
  - Automated tests ran in Chrome 158 on macOS. Other browsers, versions and
    operating systems have not been tested.
  - The automated popup tests open the popup through Chrome's
    `chrome.action.openPopup()`, not by a mouse click on the icon. A click test in
    a visible window is a manual step; see below.

## Release status

| Phase | Content | Status |
|---|---|---|
| 1 | Project setup, offline test tooling | Complete |
| 2 | Rule engine and category detection | Complete |
| 3 | Prompt analyzer (12 dimensions) | Complete |
| 4 | Scoring engine ([SCORING.md](SCORING.md)) | Complete |
| 5 | Improve Prompt engine | Complete |
| 6 | Popup user interface | Complete |
| 7 | Chrome toolbar integration | Complete |
| 8 | Final testing, security review, release package | Complete (manual click test: see below) |

Design notes for every phase are in [ARCHITECTURE.md](ARCHITECTURE.md).

## For developers

```sh
./run-tests.sh                   # static validation + unit tests (JavaScriptCore)
./run-tests.sh --browser         # also browser tests in Chrome: real toolbar popup, tab, live score on a mock ChatGPT page
python3 scripts/package.py       # build dist/promptcraft-<version>/ and .zip
python3 tests/browser/run_ui_tests.py --extension dist/promptcraft-1.0.0   # test the package
python3 tests/manual/manual_check.py   # assisted manual test in a visible Chrome window
```

Only macOS built-ins (`python3`, JavaScriptCore `jsc`) and Google Chrome are
needed; Node.js is not. `--screenshots <folder>` on the browser runner saves
screenshots; the current set is in [docs/screenshots](docs/screenshots).

`tests/manual/manual_check.py` opens a visible Chrome window with a temporary
profile and the release package loaded. You click the toolbar icon and go
through the printed checklist. The script records each popup that opens, its
size, console errors and the errors `chrome://extensions` reports, and prints
a report when you close the window.
