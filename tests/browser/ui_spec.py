# UI test cases, executed by run_ui_tests.py with `page`, `results` and `shots` in scope.
# Each test drives the popup with real input events and checks the DOM against
# direct calls to the engine running in the same page.

import re
import sys

INDIC = re.compile('[ऀ-ॿ઀-૿]')
USER_CONTENT = '#pc-user, #pc-system, #pc-original, #pc-improved, .pc-quote'


def test(name, fn):
    sys.stderr.write('   ... %s\n' % name)
    try:
        fn()
        results.append((name, True, None))
    except Exception as e:  # noqa: BLE001 - report every failure
        results.append((name, False, str(e)))


def check(cond, msg):
    if not cond:
        raise AssertionError(msg)


def text(sel):
    return page.js('document.querySelector(%s).textContent' % json.dumps(sel))


def visible(sel):
    return page.js('(() => { const e = document.querySelector(%s); return !!e && !e.closest("[hidden]") && e.getClientRects().length > 0; })()' % json.dumps(sel))


def value(sel):
    return page.js('document.querySelector(%s).value' % json.dumps(sel))


def wait_toast(fragment):
    page.wait_for('document.getElementById("pc-toast").textContent.includes(%s) && !document.getElementById("pc-toast").hidden' % json.dumps(fragment))
    return text('#pc-toast')


def reset_all():
    page.click('#pc-reset')
    page.wait_for('document.getElementById("pc-user").value === ""')


def set_prompts(user, system=''):
    reset_all()
    if system:
        page.js('document.getElementById("pc-system-box").open = true')
        page.type('#pc-system', system)
    if user:
        page.type('#pc-user', user)


def engine(expr):
    return page.js('(() => { const S = PromptCraft.require("scorer"), I = PromptCraft.require("improver"); return ' + expr + '; })()')


def shot(name, full=False, keep_toast=False):
    if shots:
        if not keep_toast:
            page.js('document.getElementById("pc-toast").hidden = true')
        page.screenshot('%s/%s-%s.png' % (shots, MODE, name), full)


def ui_text_without_user_content():
    """All rendered interface text, with the user's own prompt text removed."""
    return page.js('''(() => {
      const clone = document.getElementById("pc-app").cloneNode(true);
      clone.querySelectorAll(%s).forEach(n => n.remove());
      clone.querySelectorAll("[hidden]").forEach(n => n.remove());
      const attrs = [...clone.querySelectorAll("[title],[placeholder],[aria-label]")]
        .map(n => [n.title, n.placeholder || "", n.getAttribute("aria-label") || ""].join(" "));
      return clone.textContent + " " + attrs.join(" ");
    })()''' % json.dumps(USER_CONTENT))


# ---------------------------------------------------------------- initial state

def t_initial():
    check(visible('#pc-user'), 'user prompt input visible')
    check(not page.js('document.getElementById("pc-system-box").open'), 'system prompt collapsed by default')
    check(not visible('#pc-results'), 'results hidden before any action')
    check(visible('#pc-empty'), 'empty-state hint shown')
    check(page.js('document.getElementById("pc-tab-improved").disabled'), 'Improved tab disabled before Improve')
    for sel in ('#pc-analyze', '#pc-improve', '#pc-reset', '#pc-help-toggle'):
        check(visible(sel), sel + ' visible')
    check(text('#pc-user-count') == '0 words', 'word count starts at 0')
test('initial state: inputs and buttons present, no results yet', t_initial)
shot('01-initial')


def t_static_english():
    html_text = page.js('document.documentElement.innerText')
    check(not INDIC.search(html_text), 'static interface contains non-English script')
    check(page.js('document.documentElement.lang') == 'en', 'html lang is en')
test('static interface text is English', t_static_english)

# ---------------------------------------------------------------- validation

def t_empty_analyze():
    reset_all()
    page.click('#pc-analyze')
    check(visible('#pc-user-error'), 'error visible')
    check(text('#pc-user-error') == 'Enter a User Prompt to analyze.', 'message: ' + text('#pc-user-error'))
    check(page.js('document.getElementById("pc-user").getAttribute("aria-invalid")') == 'true', 'field marked invalid')
    check(not visible('#pc-results'), 'no results for empty input')
    check(page.js('document.activeElement.id') == 'pc-user', 'focus moved to the User Prompt')
test('Analyze with an empty prompt shows a validation message', t_empty_analyze)
shot('02-validation-empty')


def t_empty_improve():
    reset_all()
    page.type('#pc-user', '    ')
    page.click('#pc-improve')
    check(text('#pc-user-error') == 'Enter a User Prompt to improve.', 'message: ' + text('#pc-user-error'))
    check(not visible('#pc-results'), 'no results for whitespace input')
test('Improve with a whitespace-only prompt shows a validation message', t_empty_improve)


def t_system_only():
    set_prompts('', 'You are a helpful tutor.')
    page.click('#pc-improve')
    check('only used as background' in text('#pc-user-error'), 'message: ' + text('#pc-user-error'))
    check(value('#pc-user') == '', 'system prompt not copied into the user prompt')
test('System Prompt alone is rejected with an explanation', t_system_only)


def t_error_clears():
    reset_all()
    page.click('#pc-analyze')
    page.type('#pc-user', 'Explain gravity.')
    check(not visible('#pc-user-error'), 'error hidden after typing')
test('validation message clears when the user types', t_error_clears)


def t_too_long():
    reset_all()
    page.js('(() => { const e = document.getElementById("pc-user"); e.value = "word ".repeat(4100); e.dispatchEvent(new Event("input")); })()')
    page.click('#pc-analyze')
    check('too long' in text('#pc-user-error'), 'message: ' + text('#pc-user-error'))
test('an over-long prompt is rejected with a message', t_too_long)

# ---------------------------------------------------------------- analyze

def t_word_count():
    set_prompts('Explain machine learning.')
    check(text('#pc-user-count') == '3 words', 'count: ' + text('#pc-user-count'))
test('word count updates while typing', t_word_count)


def t_analyze():
    set_prompts('Explain machine learning.')
    page.click('#pc-analyze')
    page.wait_for('!document.getElementById("pc-results").hidden')
    expected = engine('S.evaluate({userPrompt: "Explain machine learning.", systemPrompt: ""}).score')
    check(text('#pc-score') == str(expected['score']), 'score %s vs engine %s' % (text('#pc-score'), expected['score']))
    check(text('#pc-band') == expected['band']['label'], 'band label')
    check(text('#pc-explanation') == expected['explanation'], 'explanation comes from the scoring engine')
    check(page.js('document.querySelectorAll("#pc-dimensions .pc-dim").length') == 12, 'all 12 dimensions shown')
    labels = page.js('[...document.querySelectorAll(".pc-dim-name")].map(e => e.textContent)')
    check('Language Consistency' in labels, 'Language Consistency dimension listed')
    statuses = page.js('[...document.querySelectorAll(".pc-dim .pc-pill")].map(e => e.textContent)')
    engine_statuses = engine('S.evaluate({userPrompt: "Explain machine learning."}).analysis.dimensions.map(d => d.statusLabel)')
    check(statuses == engine_statuses, 'dimension statuses match the analyzer')
    check(page.js('document.querySelectorAll("#pc-strengths li:not(.pc-none)").length') > 0, 'strengths listed')
    check(page.js('document.querySelectorAll("#pc-weaknesses li:not(.pc-none)").length') > 0, 'weaknesses listed')
    check(page.js('document.querySelectorAll("#pc-suggestions li:not(.pc-none)").length') == len(expected['improvementPriorities']), 'all suggestions listed')
    check(visible('#pc-panel-analysis') and not visible('#pc-panel-improved'), 'analysis tab shown')
    check(text('#pc-disclaimer') == 'This score rates only how clearly and completely your prompt is written.', 'accuracy disclaimer shown')
test('Analyze shows the scoring engine result: score, band, 12 dimensions, strengths, weaknesses, suggestions', t_analyze)
shot('03-analysis')
shot('03-analysis-full', True)


def t_analyze_no_input_change():
    check(value('#pc-user') == 'Explain machine learning.', 'user prompt unchanged by Analyze')
test('Analyze does not modify the inputs', t_analyze_no_input_change)


def t_dimension_expand():
    page.click('.pc-dim[data-dimension="context"] summary')
    check(page.js('document.querySelector(".pc-dim[data-dimension=context]").open'), 'dimension details open')
    body = text('.pc-dim[data-dimension="context"] .pc-dim-body')
    check('audience' in body.lower(), 'details explain the issue: ' + body[:120])
    page.click('.pc-dim[data-dimension="context"] summary')
    check(not page.js('document.querySelector(".pc-dim[data-dimension=context]").open'), 'dimension details close')
test('a dimension expands to show its explanation and issues', t_dimension_expand)


def t_shortcut():
    set_prompts('Write a poem.')
    page.js('document.getElementById("pc-user").focus()')
    page.key('Enter', 'Enter', modifiers=4, vk=13)   # 4 = Meta (Cmd)
    page.wait_for('!document.getElementById("pc-results").hidden')
    expected = engine('S.evaluate({userPrompt: "Write a poem."}).score.score')
    check(text('#pc-score') == str(expected), 'shortcut ran Analyze')
test('Cmd/Ctrl+Enter runs Analyze', t_shortcut)


def t_stale():
    page.type('#pc-user', 'Write a poem about rain.')
    check(visible('#pc-stale'), 'stale notice shown after editing')
    page.click('#pc-analyze')
    check(not visible('#pc-stale'), 'stale notice cleared after re-analyzing')
test('results are marked out of date when the prompt changes', t_stale)

# ---------------------------------------------------------------- improve

def t_improve():
    set_prompts('Create a calculator using Python.')
    page.click('#pc-improve')
    page.wait_for('!document.getElementById("pc-panel-improved").hidden')
    expected = engine('I.improve({userPrompt: "Create a calculator using Python.", systemPrompt: ""})')
    check(text('#pc-improved') == expected['improvedPrompt'], 'improved text equals the Phase 5 engine output')
    check(text('#pc-improved').startswith('Create a calculator application using Python.'), 'approved example output')
    check(text('#pc-original') == 'Create a calculator using Python.', 'original shown separately')
    check(value('#pc-user') == 'Create a calculator using Python.', 'Improve did not modify the User Prompt field')
    check(text('#pc-improve-title') == 'Prompt improved', 'status banner')
    check('79 → 100' in text('#pc-delta'), 'score change shown: ' + text('#pc-delta'))
    check(page.js('document.getElementById("pc-tab-improved").getAttribute("aria-selected")') == 'true', 'improved tab selected')
    check(page.js('document.querySelectorAll("#pc-changes li").length') == len(expected['changes']), 'changes listed')
test('Improve shows the improvement engine output next to the original', t_improve)
shot('04-improved')
shot('04-improved-full', True)


def t_distinct_boxes():
    orig = page.js('getComputedStyle(document.querySelector(".pc-box-original")).backgroundColor')
    imp = page.js('getComputedStyle(document.querySelector(".pc-box-improved")).borderTopColor')
    check(orig != imp, 'original and improved boxes are styled differently')
    check(page.js('document.querySelector(".pc-box-original").tagName') == 'DETAILS', 'original prompt is collapsible')
test('original and improved prompts are visually distinct', t_distinct_boxes)


def t_tabs():
    page.click('#pc-tab-analysis')
    check(visible('#pc-panel-analysis') and not visible('#pc-panel-improved'), 'analysis panel after clicking tab')
    page.click('#pc-tab-improved')
    check(visible('#pc-panel-improved') and not visible('#pc-panel-analysis'), 'improved panel after clicking tab')
    page.js('document.getElementById("pc-tab-improved").focus()')
    page.key('ArrowLeft', 'ArrowLeft', vk=37)
    check(visible('#pc-panel-analysis'), 'arrow key switches tabs')
    page.click('#pc-tab-improved')
test('tabs switch between Analysis and Improved Prompt (mouse and keyboard)', t_tabs)


def t_copy():
    page.click('#pc-copy')
    check(wait_toast('copied') == 'Improved prompt copied to the clipboard.', 'toast: ' + text('#pc-toast'))
    clip = page.js('navigator.clipboard.readText().catch(e => "READ-FAILED: " + e)')
    check(clip == text('#pc-improved'), 'clipboard holds the improved prompt: ' + str(clip)[:80])
test('Copy Improved Prompt copies exactly the improved prompt', t_copy)


def t_placeholders():
    set_prompts('Write an email.')
    page.click('#pc-improve')
    expected = engine('I.improve({userPrompt: "Write an email."})')
    marks = page.js('[...document.querySelectorAll("#pc-improved mark")].map(m => m.textContent)')
    check(len(marks) >= 2 and all(m in expected['improvedPrompt'] for m in marks), 'placeholders highlighted: %s' % marks)
    check(text('#pc-improve-title') == 'Improved: a few details are needed', 'needs-input banner')
    check(visible('#pc-missing-wrap'), 'missing information listed')
    listed = page.js('[...document.querySelectorAll("#pc-missing mark")].map(m => m.textContent)')
    check(sorted(listed) == sorted(set(expected['placeholders'])), 'every placeholder listed as still needed: %s' % listed)
    page.click('#pc-copy')
    wait_toast('fill in the [placeholders]')
test('placeholders are highlighted and listed as still needed', t_placeholders)
shot('05-placeholders')


def t_use():
    page.click('#pc-use')
    check(value('#pc-user') == text('#pc-improved'), 'User Prompt replaced with the improved prompt')
    check(value('#pc-system') == '', 'System Prompt untouched')
    check(visible('#pc-stale'), 'results marked out of date')
    wait_toast('System Prompt was not changed')
test('Use as User Prompt replaces only the User Prompt', t_use)


def t_system_separation():
    system = 'You are a patient tutor for class 6 students. Always reply in simple language.'
    set_prompts('Explain photosynthesis.', system)
    page.click('#pc-improve')
    expected = engine('I.improve({userPrompt: "Explain photosynthesis.", systemPrompt: %s})' % json.dumps(system))
    shown = text('#pc-improved')
    check(shown == expected['improvedPrompt'], 'UI passes the System Prompt to the engine as context')
    check('patient tutor' not in shown and 'Always reply' not in shown, 'System Prompt text not copied into the improved prompt')
    check('for a beginner' not in shown, 'System Prompt audience used as context')
    check(value('#pc-system') == system, 'System Prompt field unchanged')
    check(value('#pc-user') == 'Explain photosynthesis.', 'User Prompt field unchanged')
    page.click('#pc-use')
    check(value('#pc-system') == system, 'System Prompt still unchanged after Use as User Prompt')
test('System Prompt is used as context but never copied or modified', t_system_separation)
shot('06-system-prompt', True)


def t_already_good():
    set_prompts('What is the capital of France?')
    page.click('#pc-improve')
    check(text('#pc-improve-title') == 'Already a good prompt', 'banner: ' + text('#pc-improve-title'))
    check(page.js('document.getElementById("pc-use").disabled'), 'Use disabled when nothing changed')
    check(text('#pc-improved-tag') == 'Unchanged', 'marked unchanged')
test('an already good prompt is reported as such and left unchanged', t_already_good)


def t_clarification():
    # A bare topic has no task: the Prompt Validity Checker marks it Invalid and explains what is needed.
    set_prompts('machine learning')
    page.click('#pc-improve')
    check(text('#pc-improve-title') == 'Invalid prompt: nothing to improve', 'banner: ' + text('#pc-improve-title'))
    check('Only a topic was given' in text('#pc-missing'), 'English explanation of what is missing')
test('a prompt without a task is explained as invalid, with no improved prompt', t_clarification)

# ---------------------------------------------------------------- language and safety

def t_english_ui_multilingual():
    for p in ('मशीन लर्निंग समझाइए', 'ગુજરાતીમાં ઈમેલ લખો', 'मशीन', 'mujhe machine learning samjhao'):
        set_prompts(p)
        page.click('#pc-improve')
        page.click('#pc-tab-analysis')
        page.js('document.querySelectorAll(".pc-dim").forEach(d => d.open = true)')
        ui = ui_text_without_user_content()
        bad = INDIC.findall(ui)
        check(not bad, 'non-English interface text for %s: %s' % (p, ''.join(bad)[:40]))
        page.click('#pc-tab-improved')
        ui = ui_text_without_user_content()
        check(not INDIC.search(ui), 'non-English interface text on the improved tab for ' + p)
test('all interface text is English, also for Hindi, Gujarati and Hinglish prompts', t_english_ui_multilingual)


def t_prompt_language_kept():
    set_prompts('मशीन लर्निंग समझाइए')
    page.click('#pc-improve')
    check(INDIC.search(text('#pc-improved')), 'Hindi prompt improved in Hindi (engine behaviour kept)')
    set_prompts('Explain machine learning.')
    page.click('#pc-improve')
    check(not INDIC.search(text('#pc-improved')), 'English prompt improved in English')
test('the prompt language behaviour of the engine is unchanged', t_prompt_language_kept)
set_prompts('मशीन लर्निंग समझाइए')
page.click('#pc-improve')
shot('07-hindi-prompt-english-ui', True)


def t_unsupported_script_note():
    set_prompts('机器学习是什么？')
    page.click('#pc-analyze')
    check(visible('#pc-lang-note') and 'not reliable' in text('#pc-lang-note'), 'notice shown for an unsupported script')
    check(not INDIC.search(ui_text_without_user_content()), 'notice is English')
    set_prompts('Explain machine learning.')
    page.click('#pc-analyze')
    check(not visible('#pc-lang-note'), 'no notice for English')
test('a prompt in an unsupported script shows an English reliability notice', t_unsupported_script_note)


def t_no_html_injection():
    payload = '<img src=x onerror="window.__pwned=1"> Explain <b>HTML</b>.'
    set_prompts(payload)
    page.click('#pc-improve')
    check(page.js('document.querySelectorAll("#pc-improved img, #pc-original img, #pc-improved b").length') == 0, 'markup rendered as text')
    check(not page.js('!!window.__pwned'), 'no script executed')
    check('<img' in text('#pc-original'), 'shown literally')
test('prompt text is shown as text, never as HTML', t_no_html_injection)

# ---------------------------------------------------------------- help, reset, layout

def t_help():
    page.click('#pc-help-toggle')
    check(visible('#pc-help'), 'help opens')
    check(page.js('document.getElementById("pc-help-toggle").getAttribute("aria-expanded")') == 'true', 'aria-expanded true')
    check('Nothing is sent' in text('#pc-help'), 'privacy note')
    page.click('#pc-help-toggle')
    check(not visible('#pc-help'), 'help closes')
test('help panel opens and closes', t_help)
page.click('#pc-help-toggle')
shot('08-help')
page.click('#pc-help-toggle')


def t_reset():
    set_prompts('Write an email.', 'Be formal.')
    page.click('#pc-improve')
    page.click('#pc-reset')
    check(value('#pc-user') == '' and value('#pc-system') == '', 'both inputs cleared')
    check(not visible('#pc-results'), 'results hidden')
    check(page.js('document.getElementById("pc-tab-improved").disabled'), 'improved tab disabled again')
    check(wait_toast('Cleared') == 'Cleared.', 'toast')
    check(text('#pc-user-count') == '0 words', 'count reset')
test('Reset clears both prompts and all results', t_reset)


def t_responsive():
    # Only possible in a tab: the real popup's size is set by Chrome (see popup_spec.py).
    check(page.js('document.documentElement.classList.contains("pc-tab")'), 'tab layout class set outside the toolbar popup')
    for w in (420, 360, 320):
        page.size(w, POPUP_H)
        set_prompts('Explain machine learning.')
        page.click('#pc-improve')
        page.click('#pc-tab-analysis')
        over = page.js('document.documentElement.scrollWidth - window.innerWidth')
        check(over <= 0, 'horizontal overflow of %spx at width %s' % (over, w))
    page.size(POPUP_W, POPUP_H)
if MODE == 'tab':
    test('layout fits without horizontal scrolling at 420, 360 and 320 px', t_responsive)


def t_buttons_have_tooltips():
    missing = page.js('[...document.querySelectorAll("button")].filter(b => !b.title && !b.getAttribute("aria-label") && !b.closest(".pc-tabs")).map(b => b.id)')
    check(not missing, 'buttons without tooltip: %s' % missing)
test('every action button has an English tooltip', t_buttons_have_tooltips)

# ---------------------------------------------------------------- prompt validity

def validity_engine(p):
    return page.js('PromptCraft.require("promptValidity").check(%s)' % json.dumps(p))


def t_validity_card():
    cases = [('Explain AI.', 'Valid'), ('Write something about AI.', 'Valid'), ('asdfghjkl', 'Invalid'), ('???', 'Invalid')]
    for p, label in cases:
        set_prompts(p)
        page.click('#pc-analyze')
        page.wait_for('!document.getElementById("pc-results").hidden')
        check(visible('#pc-validity'), '%r: validity card shown' % p)
        check(text('#pc-validity-status') == label, '%r: status %r, expected %r' % (p, text('#pc-validity-status'), label))
        e = validity_engine(p)
        check(text('#pc-validity-reason') == e['reason'], '%r: reason from the validity checker' % p)
        shown_issues = page.js('document.querySelectorAll("#pc-validity-issues li").length')
        check(shown_issues == len(e['issues']), '%r: %d issues shown, engine %d' % (p, shown_issues, len(e['issues'])))
        check(visible('#pc-validity-issues') == bool(e['issues']), '%r: issues list visible only when there are issues' % p)
        # The Accuracy Score is still shown, and is exactly the scoring engine's score.
        s = engine('S.evaluate({userPrompt: %s, systemPrompt: ""}).score' % json.dumps(p))
        check(text('#pc-score') == str(s['score']), '%r: score %s vs engine %s' % (p, text('#pc-score'), s['score']))
        check(text('.pc-score-info .pc-kicker') == 'Prompt Accuracy Score', 'score labelled Prompt Accuracy Score')
test('Analyze shows Prompt Validity (Valid / Invalid) separately from an unchanged Accuracy Score', t_validity_card)
shot('20-validity-invalid')


def t_validity_improve_invalid():
    set_prompts('asdfghjkl')
    page.click('#pc-improve')
    page.wait_for('!document.getElementById("pc-panel-improved").hidden')
    check(text('#pc-improve-title').startswith('Invalid prompt'), 'banner: %r' % text('#pc-improve-title'))
    check(page.js('document.querySelectorAll("#pc-improved mark").length') == 0, 'no placeholders invented')
    check(text('#pc-improved') == page.js('PromptCraft.require("popupViewModel").TEXT.noImproved'), 'no improved prompt, only an explanation: %r' % text('#pc-improved'))
    check(page.js('document.getElementById("pc-copy").disabled') and page.js('document.getElementById("pc-use").disabled'), 'copy and use disabled')
    check(visible('#pc-missing') and page.js('document.querySelectorAll("#pc-missing li").length') > 0, 'explains what is needed')
    check(value('#pc-user') == 'asdfghjkl', 'User Prompt unchanged')
test('Improve on an invalid prompt explains why and presents no invented improved prompt', t_validity_improve_invalid)
shot('21-validity-improve-invalid')


def t_validity_improve_weak():
    set_prompts('Write something about AI.')
    page.click('#pc-improve')
    page.wait_for('!document.getElementById("pc-panel-improved").hidden')
    check(text('#pc-validity-status') == 'Valid', 'a vague prompt shows only Valid on the Analysis tab')
    check(page.js('document.getElementById("pc-validity").dataset.status') == 'weak', 'the checker still classifies it as weak')
    check(page.js('document.querySelectorAll("#pc-validity-suggestions li").length') > 0, 'suggestions are still given')
    check(len(text('#pc-improved')) > len('Write something about AI.'), 'a weak prompt is improved')
    check(not page.js('document.getElementById("pc-copy").disabled'), 'copy enabled')
test('Improve on a valid-but-weak prompt still produces an improved prompt', t_validity_improve_weak)

# ---------------------------------------------------------------- system prompt detection

AI_SYSTEM, USER, INVALID = 'VALID AI-GENERATED SYSTEM PROMPT', 'VALID USER PROMPT', 'INVALID'
CLASSIFICATION_CASES = [
    ('Explain AI.', USER),
    ('Write something about AI.', USER),
    ('这是什么', ''),   # unreadable script: no result shown, only the reason
    # System prompts without an AI style are user prompts.
    ('You are a customer support agent for Acme. Always answer politely. Never share internal information. If you do not know the answer, say so.', USER),
    ('# Role\nYou are a travel planning assistant.\n\n# Responsibilities\n- Help users plan trips\n\n# Restrictions\n- Never book anything without confirmation', USER),
    ('# Role\nYou are an experienced customer support assistant for an online store.\n\n# Responsibilities\n- Answer questions about orders, shipping, and returns\n- Provide clear, step-by-step troubleshooting guidance\n- Escalate complex issues to a human agent when necessary\n\n# Constraints\n- Never share confidential information\n- Maintain a friendly, professional, and empathetic tone', AI_SYSTEM),
    # An AI-style task prompt gets the AI label too: a system prompt is not required.
    ('Write an engaging, informative blog post about the benefits of urban gardening for city residents. Ensure the article is well-structured, with a compelling introduction, three main sections, and a clear conclusion. Include practical tips that readers can apply immediately. Maintain a friendly, approachable tone and keep the post between 700 and 900 words.', AI_SYSTEM),
    ('asdfghjkl', INVALID),
    # Ambiguous: system prompt vocabulary or a persona, but one request.
    ('What role does the mitochondria play in a cell?', USER),
    ('You are an expert Python developer. Write a function to sort a list of dictionaries by key.', USER),
    ('Write a system prompt for a customer support chatbot. It should always be polite and never share personal data.', USER),
]


def t_classification():
    for p, label in CLASSIFICATION_CASES:
        set_prompts(p)
        page.click('#pc-improve')
        page.wait_for('!document.getElementById("pc-panel-improved").hidden')
        for tab in ('improved', 'analysis'):
            page.click('#pc-tab-' + tab)
            check(visible('#pc-classification') == bool(label), '%r, %s tab: classification visible should be %s' % (p, tab, bool(label)))
            if label:
                check(page.js('document.getElementById("pc-classification-label").innerText') == label, '%r, %s tab: shows %r, expected %r' % (p, tab, text('#pc-classification-label'), label))
                check(page.js('document.getElementById("pc-classification").getBoundingClientRect().bottom <= document.querySelector(".pc-tabs").getBoundingClientRect().top'), 'above the tabs')
            check(visible('#pc-classification-note') == (label == AI_SYSTEM), '%r: estimate note only for the AI-generated label' % p)
            if label == AI_SYSTEM:
                shot('22-classification-' + tab)
        s = engine('S.evaluate({userPrompt: %s, systemPrompt: ""}).score' % json.dumps(p))
        check(text('#pc-score') == str(s['score']), '%r: score unchanged' % p)
        check(page.js('document.documentElement.scrollWidth <= document.documentElement.clientWidth'), '%r: no horizontal overflow' % p)
        # Analyze alone gives the same classification.
        page.click('#pc-analyze')
        page.wait_for('!document.getElementById("pc-panel-analysis").hidden')
        check((text('#pc-classification-label') if visible('#pc-classification') else '') == label, '%r: same after Analyze' % p)
test('exactly three classifications, above both tabs, the same for Analyze and Improve', t_classification)
