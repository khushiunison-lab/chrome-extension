# Tests that only make sense in the real toolbar popup. Run by run_ui_tests.py
# in popup mode after ui_spec.py, in the same scope (page, browser, results,
# shots and the helpers defined in ui_spec.py).

POPUP_PATH = 'src/popup/popup.html'


def popup_metrics():
    return page.js('''({w: innerWidth, h: innerHeight, scrollW: document.documentElement.scrollWidth,
                       scrollH: document.documentElement.scrollHeight, body: document.body.offsetWidth})''')


# ---------------------------------------------------------------- integration

def t_is_toolbar_popup():
    views = page.js('chrome.extension.getViews({type: "popup"}).map(v => v === window)')
    check(views == [True], 'Chrome reports this page as the extension\'s popup: %s' % views)
    check(page.js('chrome.extension.getViews({type: "tab"}).length') == 0, 'no extension tab is open alongside')
    check(not page.js('document.documentElement.classList.contains("pc-tab")'), 'popup layout (not tab layout) in use')
test('the page under test is Chrome\'s real toolbar popup', t_is_toolbar_popup)


def t_manifest():
    m = page.js('chrome.runtime.getManifest()')
    check(m['manifest_version'] == 3, 'Manifest V3')
    check(m['action']['default_popup'] == POPUP_PATH, 'toolbar action opens the popup')
    check(m.get('permissions', []) == [], 'no permissions requested: %s' % m.get('permissions'))
    for key in ('host_permissions', 'optional_permissions', 'optional_host_permissions', 'background'):
        check(key not in m, 'manifest has no %s' % key)
    chatgpt = ['https://chatgpt.com/*', 'https://chat.openai.com/*']
    cs = m.get('content_scripts', [])
    check(len(cs) == 1 and cs[0]['matches'] == chatgpt, 'one content script, on ChatGPT only: %s' % [c.get('matches') for c in cs])
    check(cs[0]['js'][-1] == 'src/content-scripts/chatgpt-live-score.js' and not cs[0].get('css'), 'content script is the live score')
    check("connect-src 'none'" in m['content_security_policy']['extension_pages'], 'CSP blocks all connections')
    info = browser.extension_info()
    check(info['permissions']['simplePermissions'] == [], 'Chrome grants no API permissions')
    hosts = info.get('permissions', {}).get('runtimeHostPermissions') or {}
    granted = sorted(h.get('host') for h in hosts.get('hosts') or [])
    check(not hosts.get('hasAllHosts') and granted == sorted(chatgpt),
          'Chrome grants website access to ChatGPT only: %s' % hosts)
    check(info['type'] == 'EXTENSION' and info['state'] == 'ENABLED', 'extension enabled')
test('Manifest V3 loads as configured: no API permissions, website access to ChatGPT only (live score)', t_manifest)


def t_resources_local():
    # Resource Timing does not cover chrome-extension:// files, so list what the page references.
    names = page.js('[location.href].concat([...document.scripts].map(e => e.src), [...document.querySelectorAll("link[href]")].map(e => e.href),'
                    ' [...document.images].map(e => e.currentSrc || e.src))')
    foreign = [n for n in names if not n.startswith(browser.origin + '/')]
    check(len(names) > 50 and not foreign, '%d files loaded, outside the extension: %s' % (len(names), foreign[:3]))
test('every script, stylesheet and image in the popup comes from the extension itself', t_resources_local)


def t_csp_blocks_requests():
    page.js('window.__csp = []; document.addEventListener("securitypolicyviolation", e => window.__csp.push(e.violatedDirective))')
    blocked = page.js('fetch("https://example.com/").then(() => "sent", e => "blocked")')
    check(blocked == 'blocked', 'a network request from the popup must be refused')
    page.wait_for('window.__csp.length > 0', timeout=3)
    check(page.js('window.__csp').count('connect-src') >= 1, 'refused by the connect-src policy: %s' % page.js('window.__csp'))
    csp = page.js('chrome.runtime.getManifest().content_security_policy.extension_pages')
    check("default-src 'none'" in csp and 'unsafe' not in csp, 'strict CSP in force: ' + csp)
test('the popup\'s security policy refuses any network request', t_csp_blocks_requests)


def t_no_internet():
    check(browser.internet_reachable() is False, 'a web request from a normal tab should fail')
test('the browser running these tests has no internet connection', t_no_internet)

# ---------------------------------------------------------------- popup size

sizes = {}


def t_popup_width():
    browser.close_target(page)
    globals()['page'] = browser.open_popup()
    page.wait_for('innerWidth >= 400', timeout=3)
    m = popup_metrics()
    sizes['initial'] = m
    check(m['w'] == POPUP_W and m['body'] == POPUP_W, 'popup is %spx wide (body %spx), expected %s' % (m['w'], m['body'], POPUP_W))
    check(m['scrollW'] <= m['w'], 'no horizontal scrolling')
    check(abs(m['h'] - m['scrollH']) <= 1, 'popup height fits its content before any result (%s vs %s)' % (m['h'], m['scrollH']))
test('the popup opens at its full 420px width and fits its content', t_popup_width)


def t_popup_states():
    states = [
        ('help open', lambda: page.click('#pc-help-toggle')),
        ('system prompt open', lambda: (page.click('#pc-help-toggle'), page.js('document.getElementById("pc-system-box").open = true'))),
        ('analysis shown', lambda: (set_prompts('Explain machine learning.'), page.click('#pc-analyze'))),
        ('improved prompt shown', lambda: page.click('#pc-improve')),
        ('long prompt', lambda: (set_prompts('Write a detailed report on renewable energy adoption. ' * 40), page.click('#pc-analyze'))),
        ('Hindi prompt', lambda: (set_prompts('मशीन लर्निंग समझाइए'), page.click('#pc-improve'))),
    ]
    for name, action in states:
        action()
        time.sleep(0.3)
        m = popup_metrics()
        sizes[name] = m
        check(m['w'] == POPUP_W, '%s: width changed to %s' % (name, m['w']))
        check(m['scrollW'] <= m['w'], '%s: horizontal overflow' % name)
        check(m['h'] <= POPUP_H, '%s: popup taller than Chrome\'s 600px limit (%s)' % (name, m['h']))
        if m['scrollH'] > POPUP_H:
            check(m['h'] >= POPUP_H - 20, '%s: popup should use the full height before scrolling (%s)' % (name, m['h']))
    check(sizes['analysis shown']['scrollH'] > sizes['analysis shown']['h'], 'long results scroll inside the popup')
test('the popup keeps its width and stays within Chrome\'s size limit in every state', t_popup_states)
results[-1] = (results[-1][0] + ' (heights: %s)' % ', '.join('%s %spx' % (k, v['h']) for k, v in sizes.items()),) + results[-1][1:]


def t_popup_scroll():
    page.click('#pc-tab-analysis')
    page.js('window.scrollTo(0, document.documentElement.scrollHeight)')
    check(page.js('window.scrollY') > 0, 'popup content scrolls')
    bottom = page.js('(() => { const r = document.getElementById("pc-disclaimer").getBoundingClientRect(); return [r.top, r.bottom, innerHeight, document.getElementById("pc-panel-analysis").hidden]; })()')
    check(bottom[0] >= 0 and bottom[1] <= bottom[2] + 1 and not bottom[3], 'disclaimer at the bottom is scrolled into view: %s' % bottom)
    page.click('#pc-tab-improved')
    page.click('#pc-copy')
    wait_toast('opied')
test('long results scroll and every control stays reachable', t_popup_scroll)

def t_small_screen():
    small = Browser(screen='800x600')
    try:
        p = small.open_popup()
        p.type('#pc-user', 'Explain machine learning.')
        p.click('#pc-analyze')
        p.wait_for('!document.getElementById("pc-results").hidden')
        time.sleep(0.3)
        m = p.js('({w: innerWidth, h: innerHeight, scrollW: document.documentElement.scrollWidth, scrollH: document.documentElement.scrollHeight})')
        sizes['small screen'] = m
        check(m['w'] == POPUP_W and m['scrollW'] <= m['w'], 'width kept on a small screen: %s' % m)
        check(m['h'] < POPUP_H and m['scrollH'] > m['h'], 'Chrome limits the height to the screen and the content scrolls: %s' % m)
        p.js('window.scrollTo(0, document.documentElement.scrollHeight)')
        check(p.js('scrollY') > 0, 'scrolls on a small screen')
        if shots:
            p.screenshot('%s/popup-10-small-screen.png' % shots)
    finally:
        small.close()
test('on a small 800x600 screen the popup keeps its width and scrolls in a shorter window', t_small_screen)
results[-1] = (results[-1][0] + ' (height %spx)' % sizes.get('small screen', {}).get('h'),) + results[-1][1:]

def t_worst_case_speed():
    # The slowest input found in the release review: 20,000 characters of Gujarati text.
    set_prompts('')
    page.js('(() => { const e = document.getElementById("pc-user"); e.value = "ગુજરાતીમાં ઈમેલ લખો ".repeat(1000).slice(0, 20000); e.dispatchEvent(new Event("input", {bubbles: true})); })()')
    t0 = time.time()
    page.click('#pc-improve')
    page.wait_for('!document.getElementById("pc-results").hidden', timeout=15)
    took = time.time() - t0
    sizes['worst-case seconds'] = {'h': round(took, 2)}
    check(took < 5, 'worst-case Improve took %.1fs' % took)
    set_prompts('Write a detailed report on renewable energy adoption in India, covering solar and wind, with statistics. ' * 14)
    t0 = time.time()
    page.click('#pc-improve')
    page.wait_for('!document.getElementById("pc-results").hidden')
    check(time.time() - t0 < 1, 'a realistic 1,500-character prompt took %.2fs' % (time.time() - t0))
test('a maximum-length worst-case prompt is handled in under 5 seconds', t_worst_case_speed)
results[-1] = (results[-1][0] + ' (%ss)' % sizes.get('worst-case seconds', {}).get('h'),) + results[-1][1:]

# ---------------------------------------------------------------- reopen

def t_reopen():
    set_prompts('Explain gravity.', 'Be brief.')
    page.click('#pc-analyze')
    browser.close_target(page)
    globals()['page'] = browser.open_popup()
    check(value('#pc-user') == '' and value('#pc-system') == '', 'a new popup starts empty (nothing is stored)')
    check(not visible('#pc-results'), 'no old results')
    check(page.js('document.activeElement.id') == 'pc-user', 'the User Prompt has focus when the popup opens')
    page.send('Input.insertText', {'text': 'Explain gravity.'})   # type without clicking first
    check(value('#pc-user') == 'Explain gravity.', 'typing goes straight into the User Prompt')
    page.key('Enter', 'Enter', modifiers=4, vk=13)
    page.wait_for('!document.getElementById("pc-results").hidden')
    check(text('#pc-score') == str(engine('S.evaluate({userPrompt: "Explain gravity."}).score.score')), 'Analyze works after reopening')
test('closing and reopening the popup works; it opens empty with the cursor in the User Prompt', t_reopen)

# ---------------------------------------------------------------- clipboard

SPY = '''(() => {
  window.__execCalls = 0;
  if (!window.__realExec) window.__realExec = document.execCommand.bind(document);
  if (!window.__clip) window.__clip = navigator.clipboard;
  document.execCommand = function (cmd) { if (cmd === "copy") window.__execCalls++; return window.__execFails ? false : window.__realExec.apply(null, arguments); };
})()'''


def prepare_copy(sentinel):
    set_prompts('Create a calculator using Python.')
    page.click('#pc-improve')
    page.js(SPY)
    # Put known text on the clipboard first, so an unchanged clipboard is detected.
    browser.set_permission('clipboard-write', 'granted')
    page.js('window.__clip.writeText(%s)' % json.dumps(sentinel))
    browser.set_permission('clipboard-write', 'prompt')
    check(page.js('window.__clip.readText()') == sentinel, 'clipboard primed')


def clipboard():
    return page.js('window.__clip.readText()')


clip_report = {}


def t_copy_default():
    prepare_copy('SENTINEL-1')
    state = page.js('navigator.permissions.query({name: "clipboard-write"}).then(p => p.state)')
    page.click('#pc-copy')
    wait_toast('copied')
    check(clipboard() == text('#pc-improved'), 'clipboard holds the improved prompt')
    check(page.js('window.__execCalls') == 0, 'the standard Clipboard API was used')
    clip_report['default'] = 'clipboard-write permission state "%s": Clipboard API copied' % state
test('Copy works with no clipboard permission in the manifest (Clipboard API)', t_copy_default)
results[-1] = (results[-1][0] + ' [%s]' % clip_report.get('default', ''),) + results[-1][1:]


def t_copy_denied():
    prepare_copy('SENTINEL-2')
    browser.set_permission('clipboard-write', 'denied')
    state = page.js('navigator.permissions.query({name: "clipboard-write"}).then(p => p.state)')
    page.click('#pc-copy')
    toast_text = wait_toast('opied')
    path = 'the fallback copy' if page.js('window.__execCalls') else 'the Clipboard API'
    clip_report['denied'] = 'permission state "%s"; copied with %s' % (state, path)
    check(state == 'denied', 'permission really set to denied')
    check(clipboard() == text('#pc-improved'), 'clipboard holds the improved prompt')
    check(not page.js('document.getElementById("pc-toast").classList.contains("is-error")'), 'success message: ' + toast_text)
    browser.set_permission('clipboard-write', 'prompt')
test('Copy still works when the clipboard-write permission is denied', t_copy_denied)
results[-1] = (results[-1][0] + ' [%s]' % clip_report.get('denied', ''),) + results[-1][1:]


def t_copy_api_missing():
    prepare_copy('SENTINEL-3')
    page.js('Object.defineProperty(navigator, "clipboard", {value: undefined, configurable: true})')
    page.click('#pc-copy')
    wait_toast('copied')
    check(clipboard() == text('#pc-improved'), 'clipboard holds the improved prompt')
    check(page.js('window.__execCalls') == 1, 'fallback copy used')
    check(page.js('document.activeElement.id') == 'pc-copy', 'focus returns to the Copy button')
    check(page.js('document.querySelectorAll("body > textarea").length') == 0, 'temporary copy field removed')
test('Copy falls back to execCommand when the Clipboard API is unavailable', t_copy_api_missing)


def t_copy_all_fail():
    browser.close_target(page)
    globals()['page'] = browser.open_popup()
    prepare_copy('SENTINEL-4')
    page.js('navigator.clipboard.writeText = () => Promise.reject(new DOMException("blocked", "NotAllowedError")); window.__execFails = true')
    page.click('#pc-copy')
    msg = wait_toast('Could not copy')
    check('Ctrl+C' in msg and 'Cmd+C' in msg, 'tells the user how to copy by hand: ' + msg)
    check(page.js('document.getElementById("pc-toast").classList.contains("is-error")'), 'shown as an error')
    check(clipboard() == 'SENTINEL-4', 'clipboard unchanged')
    check(page.js('getComputedStyle(document.getElementById("pc-improved")).userSelect') != 'none', 'improved prompt can be selected by hand')
test('when every copy method fails, a clear English message explains how to copy by hand', t_copy_all_fail)
page.click('#pc-copy')
wait_toast('Could not copy')
shot('09-copy-failed-message', keep_toast=True)

# Fresh popup for the remaining screenshots.
browser.close_target(page)
page = browser.open_popup()
