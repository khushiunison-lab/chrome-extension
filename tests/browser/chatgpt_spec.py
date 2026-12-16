# Integration tests for the live prompt score on ChatGPT, executed by
# run_ui_tests.py (--mode chatgpt) with `browser`, `results`, `shots` and `ROOT`
# in scope. The page is chatgpt_fixture.html, served in place of chatgpt.com by
# the runner (no network); the content script is the real one, injected by
# Chrome from the extension's manifest. Typing uses real keyboard input.

import os
import re
import sys

BANDS = ('Excellent', 'Very Good', 'Good', 'Needs Improvement', 'Weak')
EDITOR = '#prompt-textarea, textarea[name=prompt]'
page = None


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


def shot(name):
    if shots:
        page.screenshot('%s/chatgpt-%s.png' % (shots, name))


def open_page(path='/', width=1280, height=800):
    global page
    if page is not None:
        browser.close_target(page)
    page = browser.open_chatgpt(path, width, height)
    page.wait_for('document.querySelector(%s)' % json.dumps(EDITOR))
    page.isolated('window.__promptcraftLiveScore ? 1 : 0')


def composer_text():
    return page.js('(e => e.tagName === "TEXTAREA" ? e.value : e.innerText)(document.querySelector(%s))' % json.dumps(EDITOR))


def focus_composer():
    page.click(EDITOR)
    page.wait_for('document.activeElement === document.querySelector(%s)' % json.dumps(EDITOR))


def type_text(text, per_word=False):
    parts = re.findall(r'\S+\s*|\s+', text) if per_word else [text]
    for p in parts:
        page.send('Input.insertText', {'text': p})


def backspace(n=1):
    for _ in range(n):
        page.key('Backspace', 'Backspace', vk=8)


def select_all_and_delete():
    page.js('''(() => { const e = document.querySelector(%s);
      if (e.tagName === "TEXTAREA") { e.select(); return; }
      const r = document.createRange(); r.selectNodeContents(e);
      const s = getSelection(); s.removeAllRanges(); s.addRange(r); })()''' % json.dumps(EDITOR))
    backspace()


def settle(timeout=4):
    """Wait until the indicator reflects the composer's current text."""
    end = time.time() + timeout
    while time.time() < end:
        done = page.isolated('''(() => { const s = window.__promptcraftLiveScore.state, c = s.composer;
          const t = c ? (c.tagName === "TEXTAREA" ? c.value : c.innerText) : null;
          return !!c && s.timer === null && s.lastText === t; })()''')
        if done:
            return
        time.sleep(0.05)
    # The state is included so an intermittent failure can be diagnosed from the log alone.
    raise AssertionError('indicator did not settle on the composer text; state %s' % json.dumps(page.isolated('''(() => {
      const s = window.__promptcraftLiveScore.state, c = s.composer;
      return {composerText: c ? (c.tagName === "TEXTAREA" ? c.value : c.innerText) : null, lastText: s.lastText,
              timerPending: s.timer !== null, stopped: s.stopped, hosts: document.querySelectorAll("#promptcraft-live-score").length,
              visibility: document.visibilityState}; })()'''), ensure_ascii=False))


def rebound(timeout=5):
    """Wait until the live score has re-bound to the current (re-mounted) composer and has nothing pending.
    Replaces fixed sleeps: the script notices a re-mounted composer on its 500 ms check, and timers can fire
    late (gaps of 1.4 s were measured on an idle machine)."""
    end = time.time() + timeout
    while time.time() < end:
        if page.isolated('''(s => s.composer === document.querySelector(%s) && s.timer === null)(window.__promptcraftLiveScore.state)''' % json.dumps(EDITOR)):
            return
        time.sleep(0.05)
    raise AssertionError('the live score did not re-bind to the new composer')


def eventually(cond, timeout=5):
    """Poll cond() until it is true or the timeout passes, then return its last value. Used before a check()
    instead of a fixed sleep: the live score and the panel act on timers (500 ms and 400 ms) that fire later
    when Chrome hides the page (about 1 s apart was measured during these tests)."""
    end = time.time() + timeout
    while not cond() and time.time() < end:
        time.sleep(0.05)
    return cond()


def indicator():
    return page.isolated('''(() => { const s = window.__promptcraftLiveScore.state;
      if (!s.host) return {shown: false};
      const r = s.host.getBoundingClientRect();
      return {shown: s.host.isConnected && s.host.style.display !== "none" && r.width > 0,
              score: s.view.score.textContent, band: s.view.band.textContent,
              text: s.view.pill.textContent, color: getComputedStyle(s.view.pill).color,
              rect: [r.left, r.top, r.right, r.bottom]}; })()''')


def direct(text):
    """The engine called directly in the same content-script context: analyzer, then scorer."""
    return page.isolated('''(() => { const t = %s;
      const a = PromptCraft.require("analyzer").analyze({userPrompt: t, systemPrompt: ""});
      const s = PromptCraft.require("scorer").score(a);
      const e = PromptCraft.require("scorer").evaluate({userPrompt: t, systemPrompt: ""}).score;
      return {score: s.score, band: s.band.label, id: s.band.id, evalScore: e.score, evalBand: e.band.label}; })()''' % json.dumps(text))


def hosts():
    return page.js('document.querySelectorAll("#promptcraft-live-score").length')


def form_rect():
    return page.js('(r => [r.left, r.top, r.right, r.bottom])(document.querySelector("form").getBoundingClientRect())')


def expect_matches_engine(label):
    ind = indicator()
    text = composer_text()
    d = direct(text)
    check(ind['shown'], '%s: indicator is not shown' % label)
    check(d['score'] == d['evalScore'] and d['band'] == d['evalBand'], 'analyzer+scorer and scorer.evaluate disagree: %s' % d)
    check(ind['score'] == str(d['score']) and ind['band'] == d['band'],
          '%s: indicator %s %s, engine %s %s' % (label, ind['score'], ind['band'], d['score'], d['band']))
    check(ind['text'] == 'Prompt score' + ind['score'] + ind['band'], 'indicator text: %r' % ind['text'])
    return ind, d


SHORT = 'Write a poem'
MORE = ' about the ocean for my grandmother\'s 80th birthday, in a warm tone, 4 stanzas, rhyming'
DETAILED = ('Plan a 3-day trip to Jaipur for two adults in early February with a total budget of 30,000 rupees excluding '
            'flights. We like history, local food and short walks, and want to avoid very early mornings. Give a day-by-day '
            'plan with morning, afternoon and evening activities, estimated costs for each day, and one vegetarian restaurant '
            'suggestion per day. Present it as a table followed by a short packing list.')


# ---------------------------------------------------------------- tests

def t_loaded():
    open_page('/')
    check(page.isolated('typeof window.__promptcraftLiveScore === "object"'), 'content script running')
    check(page.js('typeof window.__promptcraftLiveScore === "undefined" && typeof window.PromptCraft === "undefined"'),
          'engine and script stay in the isolated world, invisible to the page')
    check(not indicator()['shown'] and hosts() <= 1, 'nothing shown while the composer is empty')
    shot('01-empty')
test('content script loads on chatgpt.com, isolated from the page, and shows nothing for an empty composer', t_loaded)


def t_type_appears():
    focus_composer()
    before = form_rect()
    type_text(SHORT, per_word=True)
    settle()
    ind, d = expect_matches_engine('first words')
    check(composer_text() == SHORT, 'composer text unchanged: %r' % composer_text())
    check(page.js('document.activeElement === document.querySelector(%s)' % json.dumps(EDITOR)), 'focus stays in the composer')
    check(form_rect() == before, 'composer layout unchanged: %s -> %s' % (before, form_rect()))
    check(hosts() == 1, 'exactly one indicator')
    shot('02-typing-first-words')
test('typing a prompt shows the score and band beside the composer, without touching the composer', t_type_appears)


def t_keep_typing():
    first = indicator()
    type_text(MORE, per_word=True)
    settle()
    ind, d = expect_matches_engine('more words')
    check(ind['score'] != first['score'] or ind['band'] != first['band'], 'score updated while typing: %s -> %s' % (first['score'], ind['score']))
    check(composer_text() == SHORT + MORE, 'composer text unchanged')
    shot('03-typing-more')
test('the score updates as typing continues', t_keep_typing)


def t_delete():
    before = indicator()
    backspace(len(MORE) - len(' about the ocean'))
    settle()
    check(composer_text() == SHORT + ' about the ocean', 'deleted with Backspace: %r' % composer_text())
    ind, d = expect_matches_engine('after deleting')
    check(ind['score'] != before['score'], 'score updated after deletion: %s -> %s' % (before['score'], ind['score']))
    shot('04-after-deleting-words')
test('deleting words updates the score', t_delete)


def t_clear():
    select_all_and_delete()
    settle()
    check(not composer_text().strip(), 'composer cleared: %r' % composer_text())
    check(not indicator()['shown'], 'indicator hidden when the composer is empty')
    type_text('   \n  ')
    settle()
    check(not indicator()['shown'], 'whitespace only counts as empty')
    select_all_and_delete()
    settle()
    shot('05-cleared')
test('clearing the composer hides the score', t_clear)


def t_debounce():
    # The engine modules are frozen, so renders are counted instead: every scoring
    # rewrites the indicator's text, and each rewrite is one observer callback.
    page.isolated('''(() => { window.__renders = 0;
      window.__obs = new MutationObserver(() => { window.__renders++; });
      window.__obs.observe(window.__promptcraftLiveScore.state.view.pill, {subtree: true, childList: true, characterData: true}); })()''')
    try:
        for ch in 'Summarize this':
            type_text(ch)
            time.sleep(0.03)
        settle()
        time.sleep(0.6)
        n = page.isolated('window.__renders')
        check(n == 1, 'scored once after a burst of 14 keystrokes, got %s renders' % n)
        expect_matches_engine('debounced')
    finally:
        page.isolated('window.__obs.disconnect()')
        select_all_and_delete()
        settle()
test('updates are debounced: a burst of keystrokes is scored once, after typing pauses', t_debounce)


def t_detailed():
    focus_composer()
    type_text(DETAILED)
    settle()
    ind, d = expect_matches_engine('detailed prompt')
    check(d['id'] in ('excellent', 'very-good'), 'a detailed prompt scores high: %s %s' % (d['score'], d['band']))
    tone = {'excellent': 'rgb(18, 128, 92)', 'very-good': 'rgb(47, 111, 214)'}[d['id']]
    check(ind['color'] == tone, 'band colour as in the popup: %s' % ind['color'])
    shot('06-detailed-prompt')
test('a detailed prompt shows the same score and band as direct analyzer and scorer calls', t_detailed)


def t_many_prompts():
    prompts = ['hi', 'Explain why the sky is blue', 'Fix my code',
               'Translate "good morning" into French and Spanish',
               'मुझे दिल्ली की 3 दिन की यात्रा का प्लान बनाओ, बजट 10000 रुपये',
               'મારા માટે ગુજરાતીમાં એક ટૂંકી વાર્તા લખો',
               'Write a SQL query that returns the 10 customers with the highest total order value in 2024, from tables customers(id, name) and orders(id, customer_id, total, created_at).']
    seen = set()
    for p in prompts:
        select_all_and_delete()
        type_text(p)
        settle()
        check(composer_text() == p, 'composer text unchanged for %r' % p)
        ind, d = expect_matches_engine(p[:30])
        seen.add(d['id'])
    select_all_and_delete()
    settle()
    check(len(seen) >= 2, 'more than one band covered: %s' % seen)
test('for English, Hindi, Gujarati and coding prompts the indicator equals the engine', t_many_prompts)


def t_too_long():
    focus_composer()
    type_text('word ' * 4001)
    settle(8)
    ind = indicator()
    check(ind['shown'] and ind['score'] == '' and 'too long' in ind['band'], 'over 20,000 characters: %s' % ind)
    select_all_and_delete()
    settle()
    check(not indicator()['shown'], 'hidden again after clearing')
test('a prompt over 20,000 characters shows "too long" instead of a score, without errors', t_too_long)


def t_send():
    focus_composer()
    msg = 'Give me 5 ideas for a team lunch near the office, each with a one-line reason'
    type_text(msg, per_word=True)
    settle()
    check(indicator()['shown'], 'score shown before sending')
    page.key('Enter', 'Enter', vk=13)
    page.wait_for('window.__sent.length === 1')
    check(page.js('window.__sent[0]') == msg, 'sent exactly as typed: %r' % page.js('window.__sent[0]'))
    check(page.js('window.__prevented') == [], 'no keydown, input or submit event cancelled: %s' % page.js('window.__prevented'))
    # The app clears the composer without an input event; the indicator notices on its next check.
    end = time.time() + 3
    while indicator()['shown'] and time.time() < end:
        time.sleep(0.1)
    check(not indicator()['shown'], 'hidden after the app clears the composer')
    shot('07-after-send')
    type_text('Thanks')
    page.click('button[type=submit]')
    page.wait_for('window.__sent.length === 2')
    check(page.js('window.__sent[1]') == 'Thanks', 'send button works: %r' % page.js('window.__sent[1]'))
    check(page.js('window.__prevented') == [], 'nothing cancelled')
    time.sleep(1.2)
    check(not indicator()['shown'], 'hidden after sending')
test('sending with Enter and with the send button is unaffected, and the score hides after sending', t_send)


def t_outside_app():
    focus_composer()
    type_text('Write a haiku about rain')
    settle()
    check(page.js('document.getElementById("promptcraft-live-score").shadowRoot') is None, 'closed shadow root: page cannot read it')
    check(page.js('document.getElementById("promptcraft-live-score").parentElement === document.body'), 'attached to <body>, not inside the app')
    check(not page.js('document.querySelector("form").contains(document.getElementById("promptcraft-live-score"))'), 'not inside the composer form')
    check(page.js('getComputedStyle(document.getElementById("promptcraft-live-score")).pointerEvents') == 'none',
          'only the score itself takes clicks, not the area around it')
    check(page.isolated('window.__promptcraftLiveScore.state.view.pill.tagName') == 'BUTTON', 'the score is a button')
    select_all_and_delete()
    settle()
test('the indicator is outside the app, cannot be read by the page, and only the score itself is clickable', t_outside_app)


def t_navigation():
    for link, label in (('a[data-nav=a]', 'Trip planning'), ('a[data-nav=b]', 'Python question'), ('a[data-nav=new]', 'New chat')):
        page.click(link)
        page.wait_for('document.querySelector(%s) && document.querySelector(%s).innerText.trim() === ""' % (json.dumps(EDITOR), json.dumps(EDITOR)))
        rebound()
        check(hosts() <= 1 and not indicator()['shown'], '%s: no score for the new, empty composer; %d indicators' % (label, hosts()))
        focus_composer()
        type_text('Plan a 3-day trip to Goa in December for two people on a mid-range budget', per_word=True)
        settle()
        expect_matches_engine(label)
        check(hosts() == 1, '%s: exactly one indicator, found %d' % (label, hosts()))
    page.js('history.back()')
    page.wait_for('location.pathname === "/c/b"')
    rebound()
    check(hosts() == 1, 'after Back: one indicator, found %d' % hosts())
    check(not indicator()['shown'], 'after Back: hidden for the re-mounted, empty composer')
    shot('08-after-navigation')
test('navigating between conversations (links and Back) re-binds to the new composer, one indicator only', t_navigation)


def t_reinjection():
    source = open(os.path.join(ROOT, 'src/content-scripts/chatgpt-live-score.js'), encoding='utf-8').read()
    page.isolated(source)
    check(hosts() <= 1, 'running the script again does not add an indicator')
    focus_composer()
    type_text('Write a short story about a lighthouse keeper')
    settle()
    # An extension reload or update injects a fresh copy; the old copy must step aside.
    page.isolated('window.__old = window.__promptcraftLiveScore; delete window.__promptcraftLiveScore')
    page.isolated(source)
    # The older copy steps aside on its next check once the new copy's indicator exists; wait for that, not a fixed time.
    end = time.time() + 5
    while time.time() < end and not page.isolated('window.__old.state.stopped === true'):
        time.sleep(0.05)
    check(page.isolated('window.__old.state.stopped === true'), 'the older copy stopped')
    check(hosts() == 1, 'one indicator after a second copy started: %d' % hosts())
    settle()
    expect_matches_engine('new copy')
    select_all_and_delete()
    settle()
test('a second copy of the script never produces a second indicator', t_reinjection)


def t_position():
    focus_composer()
    type_text(DETAILED)
    settle()
    for w, h in ((1280, 800), (800, 700), (400, 700)):
        page.size(w, h)
        time.sleep(0.8)
        ind, fr = indicator(), form_rect()
        l, t, r, b = ind['rect']
        check(ind['shown'], '%dx%d: shown' % (w, h))
        check(0 <= l and r <= w and 0 <= t and b <= h, '%dx%d: inside the viewport %s' % (w, h, ind['rect']))
        check(b <= fr[1] and fr[1] - b <= 12, '%dx%d: just above the composer (indicator bottom %s, composer top %s)' % (w, h, b, fr[1]))
        check(abs(r - fr[2]) <= 1, '%dx%d: right edge aligned with the composer (%s vs %s)' % (w, h, r, fr[2]))
        check(page.js('document.documentElement.scrollWidth <= innerWidth'), '%dx%d: no horizontal scrolling added' % (w, h))
        shot('09-width-%d' % w)
    page.size(1280, 800)
    select_all_and_delete()
    settle()
test('the score sits just above the composer\'s top-right corner at 1280, 800 and 400 px wide', t_position)


def t_textarea_variant():
    open_page('/?composer=textarea')
    focus_composer()
    type_text('Explain photosynthesis', per_word=True)
    settle()
    expect_matches_engine('textarea composer')
    type_text(' to a 10 year old in 5 simple steps with one everyday example')
    settle()
    expect_matches_engine('textarea, more')
    check(composer_text() == 'Explain photosynthesis to a 10 year old in 5 simple steps with one everyday example', 'textarea value unchanged')
    shot('10-logged-out-textarea-composer')
    page.key('Enter', 'Enter', vk=13)
    page.wait_for('window.__sent.length === 1')
    time.sleep(1.2)
    check(not indicator()['shown'] and hosts() == 1, 'hidden after send, one indicator')
test('the logged-out composer (textarea name="prompt") works the same way', t_textarea_variant)


def t_english_only():
    focus_composer()
    type_text('मुझे एक कविता लिखो')
    settle()
    ind = indicator()
    check(ind['shown'] and re.match(r'^Prompt score\d+(%s)$' % '|'.join(BANDS), ind['text']), 'English label for a Hindi prompt: %r' % ind['text'])
test('the indicator text is English only (number and band label), with no prompt or internal text', t_english_only)


# ---------------------------------------------------------------- results panel (click on the score)

PANEL = 'window.__promptcraftResultsPanel'
TASK = 'Create a workout plan'   # improves with two [placeholders]

# Reads the rendered results by the popup's class names; runs on the popup page
# (root = document) and on the panel (root = its shadow root) alike.
EXTRACT = '''(root => {
  const q = s => root.querySelector(s), qa = s => Array.from(root.querySelectorAll(s));
  const t = e => e ? e.textContent : null;
  const btn = re => qa("button").find(b => re.test(b.textContent));
  return {
    score: t(q(".pc-gauge-text span")), band: t(q(".pc-band")), bandClass: q(".pc-band").className,
    cardClass: q(".pc-score-card").className, gaugeOffset: q(".pc-gauge-value").style.strokeDashoffset,
    meta: t(q(".pc-meta")), explanation: t(q(".pc-explanation")), dimSummary: t(q(".pc-sub")),
    dims: qa(".pc-dim").map(d => ({id: d.dataset.dimension, summary: d.querySelector("summary").textContent,
      title: d.querySelector("summary").title, body: d.querySelector(".pc-dim-body").textContent,
      bar: d.querySelector(".pc-bar i").style.width, muted: d.classList.contains("is-muted")})),
    validity: t(q(".pc-validity .pc-pill")), validityReason: t(q(".pc-validity-reason")),
    validityItems: qa(".pc-validity-list li").map(t), scoreLabel: t(q(".pc-score-info .pc-kicker")),
    strengths: qa(".pc-list-good li").map(t), weaknesses: qa(".pc-list-bad:not(.pc-validity-list) li").map(t),
    suggestions: qa(".pc-suggestions li").map(t), disclaimer: t(q(".pc-disclaimer")),
    bannerTitle: t(q(".pc-banner-title")), bannerText: t(q(".pc-banner-text")), bannerClass: q(".pc-banner").className,
    delta: t(q(".pc-delta")), original: t(q(".pc-box-original .pc-prompt")), improved: t(q(".pc-box-improved .pc-prompt")),
    marks: qa(".pc-box-improved .pc-prompt mark").map(t), tag: t(q(".pc-tag")),
    missing: qa(".pc-list-warn:not(.pc-validity-list) li").map(t),
    changes: qa(".pc-list:not(.pc-list-good):not(.pc-list-bad):not(.pc-list-warn) li").map(t),
    copyDisabled: btn(/^Copy Improved Prompt$/).disabled, useDisabled: btn(/^Use (as User|Improved) Prompt$/).disabled
  };
})'''


def shadow_click(js_el):
    """A real mouse click on an element inside a closed shadow root (located from the content-script world)."""
    box = page.isolated('(e => { e.scrollIntoView({block: "nearest"}); const r = e.getBoundingClientRect();'
                        ' return [r.x + r.width / 2, r.y + r.height / 2]; })(%s)' % js_el)
    for kind in ('mousePressed', 'mouseReleased'):
        page.send('Input.dispatchMouseEvent', {'type': kind, 'x': box[0], 'y': box[1], 'button': 'left', 'clickCount': 1})


def P(selector):
    return '%s.state.root.querySelector(%s)' % (PANEL, json.dumps(selector))


def P_button(label):
    return 'Array.from(%s.state.root.querySelectorAll("button")).find(b => b.textContent === %s)' % (PANEL, json.dumps(label))


def panel_open():
    return page.isolated('%s.isOpen()' % PANEL)


def click_score():
    shadow_click('window.__promptcraftLiveScore.state.view.pill')
    end = time.time() + 5
    while not panel_open() and time.time() < end:
        time.sleep(0.05)
    check(panel_open(), 'clicking the score opens the results panel')


def panel():
    return page.isolated('(%s)(%s.state.root)' % (EXTRACT, PANEL))


def panel_visible(selector):
    return page.isolated('(e => !!e && !e.closest("[hidden]") && e.getClientRects().length > 0)(%s)' % P(selector))


def sent_count():
    return page.js('window.__sent.length')


def caret_to_end():
    page.js('''(e => { e.focus(); if (e.tagName === "TEXTAREA") { e.setSelectionRange(e.value.length, e.value.length); return; }
      const r = document.createRange(); r.selectNodeContents(e); r.collapse(false);
      const s = getSelection(); s.removeAllRanges(); s.addRange(r); })(document.querySelector(%s))''' % json.dumps(EDITOR))


def norm(s):
    return re.sub(r'\n+', '\n', (s or '').replace('\r', '')).strip()


popup_page = []


def popup_results(text):
    """The same prompt run through the real extension popup page (Improve Prompt, which renders both views)."""
    if not popup_page:
        popup_page.append(browser.open_tab())
    pp = popup_page[0]
    pp.type('#pc-user', text)
    pp.click('#pc-improve')
    pp.wait_for('!document.getElementById("pc-results").hidden && document.getElementById("pc-original").textContent === %s' % json.dumps(text))
    result = pp.js('(%s)(document)' % EXTRACT)
    foreground()
    return result


def foreground():
    """Bring the ChatGPT page back in front. The popup tab hides it, and Chrome throttles timers in hidden
    pages, which slowed the live score enough to time out settle() under load."""
    page.send('Page.bringToFront')
    page.wait_for('document.visibilityState === "visible"')


def refreshed(text, timeout=5):
    """Wait until the panel has run for `text` (results or a message rendered), instead of a fixed wait.
    Compared with norm(): the editor reads blank lines back as extra newlines."""
    state = '(s => ({text: s.lastText, done: !!s.el && (!s.el.results.hidden || !s.el.message.hidden)}))(%s.state)' % PANEL
    end = time.time() + timeout
    while time.time() < end:
        r = page.isolated(state)
        if r['done'] and r['text'] is not None and norm(r['text']) == norm(text):
            return
        time.sleep(0.05)
    raise AssertionError('the panel did not show results for the new text after Refresh: panel read %r, expected %r'
                         % (page.isolated(state)['text'], text))


def set_composer(text):
    focus_composer()
    select_all_and_delete()
    type_text(text)
    settle()


def t_panel_opens():
    open_page('/')
    set_composer(TASK)
    before, sent, url = composer_text(), sent_count(), page.js('location.href')
    check(not panel_open() and page.js('!document.getElementById("promptcraft-results-panel")'), 'no panel before the click')
    click_score()
    check(composer_text() == before, 'message box text unchanged by opening: %r' % composer_text())
    check(sent_count() == sent and page.js('location.href') == url, 'nothing sent, no navigation')
    check(page.js('document.getElementById("promptcraft-results-panel").shadowRoot') is None, 'panel in a closed shadow root')
    check(panel_visible('.pc-score-card') and panel_visible('.pc-dimensions'), 'analysis shown')
    check(page.isolated('%s.getAttribute("aria-selected")' % P_button('Analysis')) == 'true', 'Analysis tab selected first')
    v = panel()
    check(v['original'] == TASK, 'the message box text is the User Prompt: %r' % v['original'])
    check(len(v['dims']) == 12, '12 dimensions: %d' % len(v['dims']))
    shot('11-panel-analysis')
test('clicking the live score opens the results panel in the page for the message box text, changing nothing', t_panel_opens)


def t_panel_matches_popup():
    prompts = [TASK, 'Write an email to my manager asking for two days of leave', DETAILED, 'Explain machine learning', 'hi',
               'मुझे दिल्ली की 3 दिन की यात्रा का प्लान बनाओ', 'Fix my code, it gives an error']
    for p in prompts:
        set_composer(p)
        shadow_click(P_button('Refresh'))
        refreshed(p)
        v = panel()
        check(v['original'] == p, 'Refresh used the new text: %r' % v['original'])
        pop = popup_results(p)
        diff = [k for k in pop if pop[k] != v[k]]
        check(not diff, '%r: panel differs from the popup in %s: %s vs %s' % (p[:30], diff, [v[k] for k in diff][:2], [pop[k] for k in diff][:2]))
        d = direct(p)
        check(v['score'] == str(d['score']) and v['band'] == d['band'], '%r: score and band as the engine' % p[:30])
        check(len(v['dims']) == 12, '12 dimensions')
        ui = page.isolated('''(root => { const c = root.querySelector(".pc-root").cloneNode(true);
          c.querySelectorAll(".pc-prompt, .pc-quote, mark, [hidden]").forEach(n => n.remove()); return c.textContent; })(%s.state.root)''' % PANEL)
        check(not re.search('[ऀ-ॿ઀-૿]', ui), '%r: interface text is English only' % p[:30])
test('for 7 prompts the panel shows exactly what the popup shows: score, band, 12 dimensions, strengths, weaknesses, suggestions, improvement', t_panel_matches_popup)


def t_panel_validity():
    for p, label in [('Explain AI.', 'Valid'), ('Write something about AI.', 'Valid'), ('asdfghjkl', 'Invalid')]:
        set_composer(p)
        shadow_click(P_button('Refresh'))
        refreshed(p)
        v = panel()
        check(v['validity'] == label, '%r: panel validity %r, expected %r' % (p, v['validity'], label))
        check(v['scoreLabel'] == 'Prompt Accuracy Score', 'score labelled Prompt Accuracy Score: %r' % v['scoreLabel'])
        check(v['score'] == str(direct(p)['score']), '%r: score unchanged by the validity check' % p)
        if p.startswith('Write something'):
            check(len(v['validityItems']) > 0, 'a vague prompt keeps its issues and suggestions')
        if label == 'Invalid':
            check(not v['marks'] and v['copyDisabled'] and v['useDisabled'], 'invalid: nothing to copy or use')
            check(v['tag'] == 'Not available', 'invalid: improved prompt not available: %r' % v['tag'])
test('the panel shows Prompt Validity separately from the Accuracy Score, and no improved prompt for invalid input', t_panel_validity)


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


def panel_classification():
    return page.isolated('(e => e.getClientRects().length ? e.querySelector(".pc-pill").innerText : "")(%s.state.root.querySelector(".pc-classification"))' % PANEL)


def t_panel_classification():
    box = '%s.state.root.querySelector(".pc-classification")' % PANEL
    for p, label in CLASSIFICATION_CASES:
        set_composer(p)
        shadow_click(P_button('Refresh'))
        refreshed(p)
        for tab in ('Improved Prompt', 'Analysis'):
            shadow_click(P_button(tab))
            check(panel_classification() == label, '%r, %s tab: shows %r, expected %r' % (p, tab, panel_classification(), label))
            check(panel_visible('.pc-classification .pc-meta') == (label == AI_SYSTEM), '%r: estimate note only for the AI-generated label' % p)
            if label:
                check(page.isolated('%s.getBoundingClientRect().bottom <= %s.getBoundingClientRect().top' % (box, P('.pc-tabs'))), 'above the tabs')
            if label == AI_SYSTEM:
                shot('16-classification-' + tab.split()[0].lower())
        check(panel()['score'] == str(direct(p)['score']), '%r: score unchanged' % p)
test('the panel shows exactly three classifications, above both tabs', t_panel_classification)


def t_panel_classification_original():
    # Typed prompt: user prompt. Putting the improved text in the box must not relabel the shown result.
    set_composer('Explain AI.')
    shadow_click(P_button('Refresh'))
    refreshed('Explain AI.')
    shadow_click(P_button('Improved Prompt'))
    before = panel_classification()
    shadow_click(P_button('Use Improved Prompt'))
    page.wait_for('true')
    check(composer_text() != 'Explain AI.', 'the box now holds the improved prompt')
    check(before == USER and panel_classification() == before, 'classification is still that of the original prompt')
    check(panel()['original'] == 'Explain AI.', 'results are still for the original prompt')
test('the classification stays that of the original prompt after Use Improved Prompt', t_panel_classification_original)


def t_panel_improvement():
    set_composer(TASK)
    shadow_click(P_button('Refresh'))
    shadow_click(P_button('Improved Prompt'))
    check(panel_visible('.pc-box-improved') and panel_visible('.pc-box-original'), 'original and improved shown separately')
    v = panel()
    r = page.isolated('(r => ({improved: r.improvedPrompt, placeholders: r.placeholders || [], missing: (r.missingInfo || []).length}))'
                      '(PromptCraft.require("improver").improve({userPrompt: %s, systemPrompt: ""}))' % json.dumps(TASK))
    check(v['improved'] == r['improved'], 'improved prompt equals improver.improve(): %r' % v['improved'][:80])
    check(v['original'] == TASK, 'original shown unchanged')
    check(r['placeholders'] and sorted(set(v['marks'])) == sorted(set(r['placeholders'])), 'placeholders highlighted: %s vs %s' % (v['marks'], r['placeholders']))
    check(panel_visible('.pc-list-warn:not(.pc-validity-list)') and len(v['missing']) >= len(r['placeholders']), 'Still needed from you: %s' % v['missing'][:3])
    check(composer_text() == TASK, 'message box unchanged')
    shot('12-panel-improved')
test('the Improved Prompt view equals the Improver, with [placeholders] highlighted and "Still needed from you"', t_panel_improvement)


def t_panel_copy():
    browser.cdp.send('Browser.grantPermissions', {'origin': 'https://chatgpt.com',
                                                  'permissions': ['clipboardReadWrite', 'clipboardSanitizedWrite']})
    page.js('navigator.clipboard.writeText("before")')
    improved = panel()['improved']
    shadow_click(P_button('Copy Improved Prompt'))
    page.wait_for('true')
    end = time.time() + 3
    while page.js('navigator.clipboard.readText()') != improved and time.time() < end:
        time.sleep(0.1)
    check(page.js('navigator.clipboard.readText()') == improved, 'clipboard holds the improved prompt')
    check(panel_visible('.pc-toast') and 'Copied' in page.isolated('%s.textContent' % P('.pc-toast')), 'confirmation shown')
    check(composer_text() == TASK and sent_count() == 0, 'message box unchanged, nothing sent')
test('Copy Improved Prompt copies exactly the improved prompt', t_panel_copy)


def t_panel_use():
    improved = panel()['improved']
    check(composer_text() == TASK, 'before Use: message box still has the original prompt')
    shadow_click(P_button('Use Improved Prompt'))
    time.sleep(0.3)
    check(norm(composer_text()) == norm(improved), 'message box now holds the improved prompt: %r' % composer_text()[:80])
    check(sent_count() == 0, 'not sent: %s' % page.js('window.__sent'))
    check(page.js('window.__prevented') == [], 'no page event cancelled')
    toast_text = page.isolated('%s.textContent' % P('.pc-toast'))
    check('not been sent' in toast_text, 'confirmation says it was not sent: %r' % toast_text)
    check(eventually(lambda: panel_visible('.pc-stale')), 'panel notes that the message box changed')
    settle()
    expect_matches_engine('live score after Use')
    shot('13-after-use-improved-prompt')
test('Use Improved Prompt replaces only the message box text, without sending it', t_panel_use)


def t_panel_close_reopen():
    text = composer_text()
    shadow_click(P_button('✕'))
    time.sleep(0.2)
    check(not panel_open() and page.js('!document.getElementById("promptcraft-results-panel")'), 'closed and removed')
    check(composer_text() == text and sent_count() == 0, 'message box unchanged by closing')
    click_score()
    v = panel()
    check(norm(v['original']) == norm(text), 'reopened with the current message box text')
    check(not panel_visible('.pc-stale'), 'fresh results')
    page.key('Escape', 'Escape', vk=27)
    foreground()   # this key press makes headless Chrome open a settings tab in front of the page
    time.sleep(0.2)
    check(not panel_open(), 'Escape closes the panel')
    check(composer_text() == text and sent_count() == 0, 'message box unchanged by Escape')
test('closing (button or Escape) and reopening the panel works and leaves the message box alone', t_panel_close_reopen)


def t_panel_refresh():
    set_composer('Explain photosynthesis')
    click_score()
    first = panel()
    caret_to_end()
    type_text(' to a 10 year old in 5 simple steps with one everyday example', per_word=True)
    settle()
    time.sleep(0.6)
    check(panel_visible('.pc-stale'), 'change noticed while the panel is open')
    check(panel()['original'] == first['original'], 'results not replaced until Refresh')
    shadow_click(P_button('Refresh'))
    v = panel()
    text = composer_text()
    check(v['original'] == text and not panel_visible('.pc-stale'), 'Refresh used the new text')
    d = direct(text)
    check(v['score'] == str(d['score']) and v['band'] == d['band'], 'refreshed score as the engine: %s %s' % (v['score'], d))
    check(v['score'] != first['score'], 'score changed: %s -> %s' % (first['score'], v['score']))
    shot('14-panel-refreshed')
test('when the message box changes, the panel says so and Refresh updates the results', t_panel_refresh)


def t_chat_still_works():
    shadow_click(P_button('✕'))
    set_composer('Thanks, that helps')
    page.key('Enter', 'Enter', vk=13)
    page.wait_for('window.__sent.length === 1')
    check(page.js('window.__sent[0]') == 'Thanks, that helps' and page.js('window.__prevented') == [], 'sent normally')
    settle()   # the live score has noticed the box the app cleared without an input event
    check(not indicator()['shown'] and hosts() == 1, 'score hidden after sending')
    page.click('a[data-nav=a]')
    page.wait_for('location.pathname === "/c/a"')
    set_composer(TASK)
    click_score()
    check(panel()['original'] == TASK, 'panel works after navigation')
    shadow_click(P_button('✕'))
    check(page.js('document.querySelectorAll("#promptcraft-results-panel").length') == 0, 'no panel left behind')
test('ChatGPT keeps working: sending and navigation are unaffected after using the panel', t_chat_still_works)


def t_panel_textarea():
    open_page('/?composer=textarea')
    set_composer(TASK)
    click_score()
    shadow_click(P_button('Improved Prompt'))
    improved = panel()['improved']
    check(composer_text() == TASK, 'textarea unchanged before Use')
    shadow_click(P_button('Use Improved Prompt'))
    time.sleep(0.3)
    check(composer_text() == improved, 'textarea holds exactly the improved prompt')
    check(sent_count() == 0, 'not sent')
    page.size(400, 700)
    time.sleep(0.4)
    r = page.isolated('(r => [r.left, r.top, r.right, r.bottom])(%s.getBoundingClientRect())' % P('.pc-root'))
    check(r[0] >= 0 and r[2] <= 400, 'panel fits a 400 px window: %s' % r)
    shot('15-panel-400px')
    page.size(1280, 800)
    shadow_click(P_button('✕'))
test('with the logged-out textarea composer, Use Improved Prompt also works; the panel fits a 400 px window', t_panel_textarea)
