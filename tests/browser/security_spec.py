# Security regression tests for the audit of 2026-12-16, executed by run_ui_tests.py
# in every mode. Popup and tab: findings 1, 2, 3 and 5 in the real popup page.
# chatgpt: findings 1, 2 and 4 on the mock page, after chatgpt_spec.py (whose helpers are used).

FREEZE_MS = 1500    # normal is well under 300 ms; the audit measured seconds to minutes
JS_PROMPT = 'Write a JavaScript class with a constructor that takes a name'

if MODE != 'chatgpt':
    def s_test(name, fn):
        try:
            fn()
            results.append((name, True, None))
        except Exception as e:  # noqa: BLE001 - report every failure
            results.append((name, False, str(e)))

    def s_check(cond, msg):
        if not cond:
            raise AssertionError(msg)

    def s_run(text, button):
        """Fill in the prompt, click, and return what the popup shows and how long the click blocked it."""
        return page.js('''(() => { const u = document.getElementById("pc-user"), toast = document.getElementById("pc-toast");
          toast.hidden = true; u.value = %s; const t = performance.now(); document.querySelector(%s).click();
          return {ms: Math.round(performance.now() - t), toast: toast.hidden ? "" : toast.textContent,
                  improved: document.getElementById("pc-improved").textContent}; })()''' % (json.dumps(text), json.dumps(button)))

    def s_digits():
        for n in (1000, 1500, 2000, 20000):
            for button in ('#pc-analyze', '#pc-improve'):
                r = s_run('1' * n, button)
                s_check(r['ms'] < FREEZE_MS and not r['toast'], '%d digits, %s: %s' % (n, button, r))
    s_test('security: 1,000 to 20,000 digits do not freeze the popup', s_digits)

    def s_constructor():
        r = s_run(JS_PROMPT, '#pc-improve')
        s_check(not r['toast'] and 'constructor that takes a name' in r['improved'], str(r))
        r = s_run('i want explain of the typos in constructor, give me a example', '#pc-improve')
        s_check(not r['toast'] and 'typos in constructor, give me an example' in r['improved'], str(r))
    s_test('security: Improve keeps the word "constructor"', s_constructor)

    def s_filename():
        r = s_run('Write a blog post about dogs for ' + 'a.' * 9900 + '! x', '#pc-improve')
        s_check(r['ms'] < FREEZE_MS and not r['toast'], '%s ms %s' % (r['ms'], r['toast']))
    s_test('security: a 19,800-character dotted name does not freeze the popup', s_filename)

    def s_spellcheck():
        s_check(page.js('[...document.querySelectorAll("textarea")].map(t => [t.id, t.spellcheck, t.getAttribute("spellcheck")])')
                == [['pc-user', False, 'false'], ['pc-system', False, 'false']], 'spell-check must be off on both text boxes')
    s_test('security: browser spell-check is off on both popup text boxes', s_spellcheck)
    page.js('document.getElementById("pc-toast").hidden = true; document.getElementById("pc-reset").click()')

else:
    LIVE = 'window.__promptcraftLiveScore'

    def own_host():
        """The extension's own indicator, whatever else on the page uses the same id."""
        return page.isolated('(s => !!s.host && s.host.isConnected && s.host.style.display !== "none" && !s.stopped)(%s.state)' % LIVE)

    def score_works(text):
        set_composer(text)
        check(own_host(), 'the score is shown')
        check(page.isolated('%s.state.view.score.textContent' % LIVE) == str(direct(text)['score']), 'the score is the engine\'s score')

    def panel_works():
        page.isolated('%s.state.view.pill.click()' % LIVE)
        check(page.isolated('(p => p.isOpen() && !p.state.el.results.hidden)(%s)' % PANEL), 'the results panel opens')
        page.isolated('%s.close()' % PANEL)

    def open_with(script):
        """The page with `script` run at DOMContentLoaded, before the extension's content scripts start."""
        open_page()
        page.send('Page.addScriptToEvaluateOnNewDocument', {'source': 'if (top === self) addEventListener("DOMContentLoaded", () => { %s });' % script})
        page.js('window.__first = true')
        page.send('Page.reload')
        page.wait_for('!window.__first && document.readyState === "complete" && !!document.querySelector(%s)' % json.dumps(EDITOR))
        # Hostile iframes get (empty) extension contexts of their own: use the one of the page itself.
        top = page.send('Page.getFrameTree')['frameTree']['frame']['id']

        def main_context():
            live = {}
            for e in browser.cdp.events:
                if e.get('sessionId') != page.session:
                    continue
                if e.get('method') == 'Runtime.executionContextCreated':
                    c = e['params']['context']
                    if c['auxData'].get('type') == 'isolated' and c['auxData'].get('frameId') == top and c['origin'] == browser.origin:
                        live[c['id']] = c
                elif e.get('method') == 'Runtime.executionContextDestroyed':
                    live.pop(e['params']['executionContextId'], None)
                elif e.get('method') == 'Runtime.executionContextsCleared':
                    live.clear()
            return max(live) if live else None
        browser.wait_until(lambda: main_context() is not None, 'the content script to load')
        session = page.session
        page.isolated = lambda expr: browser.cdp.evaluate_in(session, main_context(), expr)
        time.sleep(0.5)

    ADD = 'for (const tag of %s) { const d = document.createElement(tag); d.id = %s; if (tag !== "div") d.name = d.id; document.body.prepend(d); }'
    IDS = ['PromptCraft', '__promptcraftLiveScore', '__promptcraftResultsPanel', 'promptcraft-live-score', 'promptcraft-results-panel']

    def s_clobber(name):
        def run():
            open_with(ADD % ('["div", "form", "iframe"]', json.dumps(name)))
            check(page.js('document.querySelectorAll("#" + %s).length' % json.dumps(name)) == 3, 'the hostile elements are on the page')
            score_works('Write a poem about rain for my sister')
            panel_works()
            time.sleep(1.2)     # two checks later it is still running
            score_works('Explain photosynthesis to a child in 5 sentences')
            expected = 4 if name == 'promptcraft-live-score' else 3
            check(page.js('document.querySelectorAll("#" + %s).length' % json.dumps(name)) == expected, 'the page\'s own elements are left alone')
        return run
    for s_name in IDS:
        test('security: page elements named "%s" do not disable the score or the panel' % s_name, s_clobber(s_name))

    def s_fake_later():
        open_page()
        score_works('Write a poem about rain for my sister')
        page.js(ADD % ('["div", "div"]', '"promptcraft-live-score"'))
        time.sleep(1.3)
        check(not page.isolated('%s.state.stopped' % LIVE), 'a fake indicator added later does not stop the script')
        score_works('Explain photosynthesis to a child in 5 sentences')
        check(hosts() == 3, 'one own indicator next to the two fakes: %d' % hosts())
    test('security: fake indicators added while typing do not stop the live score', s_fake_later)

    def s_all_scripts():
        manifest = json.load(open(os.path.join(ROOT, 'manifest.json'), encoding='utf-8'))
        return [open(os.path.join(ROOT, f), encoding='utf-8').read() for f in manifest['content_scripts'][0]['js']]

    def s_duplicate_injection():
        open_page()
        score_works('Write a poem about rain for my sister')
        page.isolated('window.__same = %s; window.__samePanel = %s' % (LIVE, PANEL))
        for f in s_all_scripts():
            if f.startswith('PromptCraft.define') or '\nPromptCraft.define(' in f:
                continue     # engine modules refuse a second definition by design
            page.isolated(f)
        time.sleep(1.2)
        check(page.isolated('window.__same === %s && window.__samePanel === %s && !window.__same.state.stopped' % (LIVE, PANEL)), 'the first copy stays in charge')
        score_works('Explain photosynthesis to a child in 5 sentences')
        check(hosts() == 1, 'one indicator: %d' % hosts())
    test('security: injecting the scripts again keeps one running copy and one indicator', s_duplicate_injection)

    def s_takeover():
        open_page()
        page.js(ADD % ('["div"]', '"promptcraft-live-score"'))
        score_works('Write a poem about rain for my sister')
        page.isolated('%s.state.view.pill.click()' % LIVE)
        page.isolated('window.__old = %s; window.__oldPanel = %s; delete %s; delete %s' % (LIVE, PANEL, LIVE, PANEL))
        for f in s_all_scripts()[-2:]:
            page.isolated(f)
        check(eventually(lambda: page.isolated('window.__old.state.stopped && !window.__oldPanel.isOpen()')), 'the replaced copy stops and closes its panel')
        score_works('Explain photosynthesis to a child in 5 sentences')
        check(hosts() == 2, 'one own indicator next to the fake: %d' % hosts())
        panel_works()
    test('security: a replacing copy takes over even when a fake indicator is present', s_takeover)

    def s_panel_fake():
        open_page()
        page.js(ADD % ('["div"]', '"promptcraft-results-panel"'))
        score_works('Write a poem about rain for my sister')
        page.isolated('%s.state.view.pill.click()' % LIVE)
        page.js(ADD % ('["div"]', '"promptcraft-results-panel"'))
        time.sleep(1)
        check(panel_open(), 'the panel stays open')
        check(page.js('document.querySelectorAll("#promptcraft-results-panel").length') == 3, 'own panel plus two untouched page elements')
        page.isolated('%s.close()' % PANEL)
    test('security: fake panel elements do not close or replace the results panel', s_panel_fake)

    def s_constructor():
        open_page()
        set_composer(JS_PROMPT)
        page.isolated('%s.state.view.pill.click()' % LIVE)
        r = page.isolated('(s => [s.el.message.hidden, s.el.improved.textContent])(%s.state)' % PANEL)
        check(r[0] and 'constructor that takes a name' in r[1], str(r))
        page.isolated('%s.close()' % PANEL)
    test('security: the panel improves a prompt with the word "constructor"', s_constructor)

    def s_digits():
        open_page()
        for n in (1000, 1500, 2000, 20000):
            set_composer('1' * n)
            ms = page.isolated('(() => { const t = performance.now(); %s.update(); return Math.round(performance.now() - t); })()' % LIVE)
            check(ms < FREEZE_MS, '%d digits blocked the ChatGPT page for %d ms' % (n, ms))
    test('security: pasting 1,000 to 20,000 digits does not freeze the ChatGPT page', s_digits)

    def s_orphan():
        """After an extension reload the old copy keeps working on its own, and steps aside for a newer indicator."""
        open_page()
        score_works('Write a poem about rain for my sister')
        browser.cdp.evaluate(browser.ext_page, 'chrome.developerPrivate.reload(%s, {failQuietly: true}).then(() => 1)' % json.dumps(browser.ext_id))
        check(eventually(lambda: page.isolated('!(window.chrome && chrome.runtime && chrome.runtime.id)')), 'the old copy has lost its extension')
        score_works('Explain photosynthesis to a child in 5 sentences')
        page.js(ADD % ('["div"]', '"promptcraft-live-score"'))     # stands in for the new copy's indicator
        check(eventually(lambda: page.isolated('%s.state.stopped' % LIVE)), 'the orphaned copy steps aside')
        check(hosts() == 1, 'the orphaned copy removed its own indicator: %d' % hosts())
    test('security: a copy orphaned by an extension reload steps aside for a newer one', s_orphan)
