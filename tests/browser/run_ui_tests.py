#!/usr/bin/env python3
"""
Browser UI tests for PromptCraft, run against the real extension in Google Chrome.

Uses only the Python standard library and the installed Google Chrome. Chrome
is started headless with the DevTools protocol on a pipe and with no internet
connection (all traffic goes to an unreachable local proxy). The unpacked
extension is loaded with developer mode on, so chrome://extensions records any
manifest or runtime errors, and the popup is driven with real mouse and
keyboard input.

Three modes, each in a fresh Chrome profile:
  popup  the real toolbar popup, opened with chrome.action.openPopup() and
         attached before its scripts run. ui_spec.py and popup_spec.py run here.
  tab    popup.html opened as an ordinary tab, where the window size can be
         emulated to check the layout at narrow widths. ui_spec.py runs here.
  chatgpt the live score content script on a mock ChatGPT page
         (chatgpt_fixture.html), served by the test itself in place of
         chatgpt.com through DevTools request interception: no request
         reaches the network. chatgpt_spec.py runs here.

Usage:  python3 tests/browser/run_ui_tests.py [--mode popup|tab|chatgpt|all] [--screenshots DIR] [--extension DIR]
Exit code 0 only if every test passes.
"""
import base64
import json
import os
import select
import shutil
import subprocess
import sys
import tempfile
import time

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
# --extension DIR tests another copy of the extension, such as the release package.
if '--extension' in sys.argv:
    ROOT = os.path.abspath(sys.argv[sys.argv.index('--extension') + 1])
HERE = os.path.dirname(os.path.abspath(__file__))
CHROME = os.environ.get('CHROME', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
POPUP_W, POPUP_H = 420, 600
# Every connection goes to this proxy, which does not exist: the browser has no internet.
NO_INTERNET = ['--proxy-server=http://127.0.0.1:9', '--proxy-bypass-list=<-loopback>']


class CDP:
    """Minimal Chrome DevTools Protocol client over --remote-debugging-pipe."""

    def __init__(self, screen, visible=False):
        self.profile = tempfile.mkdtemp(prefix='pc-ui-')
        to_chrome_r, self.to_chrome = os.pipe()
        self.from_chrome, from_chrome_w = os.pipe()

        def child_fds():
            os.dup2(to_chrome_r, 3)
            os.dup2(from_chrome_w, 4)

        display = [] if visible else [
            '--headless=new', '--disable-gpu',
            # Headless Chrome emulates a screen; the popup's maximum height depends on it.
            # screen is given in CSS pixels; rendering is at 2x for sharp screenshots.
            '--screen-info={0,0 %dx%d}' % tuple(2 * int(v) for v in screen.split('x')),
            '--force-device-scale-factor=2']
        self.proc = subprocess.Popen(
            [CHROME, '--remote-debugging-pipe', '--enable-unsafe-extension-debugging',
             '--user-data-dir=' + self.profile, '--no-first-run', '--no-default-browser-check',
             '--disable-background-networking', '--disable-component-update',
             '--disable-sync', '--metrics-recording-only'] + display + NO_INTERNET + ['about:blank'],
            pass_fds=(3, 4), preexec_fn=child_fds, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        os.close(to_chrome_r)
        os.close(from_chrome_w)
        self.next_id = 0
        self.buffer = b''
        self.events = []
        self.timeout = 20
        self.on_event = None    # called for each event as it arrives (answers intercepted requests)

    def _read_message(self):
        while b'\0' not in self.buffer:
            # A command that never answers (for example a promise waiting on a
            # permission prompt) fails the test instead of hanging the run.
            if not select.select([self.from_chrome], [], [], self.timeout)[0]:
                raise RuntimeError('no answer from Chrome within %ss' % self.timeout)
            chunk = os.read(self.from_chrome, 1 << 16)
            if not chunk:
                raise RuntimeError('Chrome closed the DevTools pipe')
            self.buffer += chunk
        raw, self.buffer = self.buffer.split(b'\0', 1)
        return json.loads(raw)

    def send(self, method, params=None, session=None):
        self.next_id += 1
        my_id = self.next_id
        msg = {'id': my_id, 'method': method, 'params': params or {}}
        if session:
            msg['sessionId'] = session
        os.write(self.to_chrome, json.dumps(msg).encode() + b'\0')
        while True:
            m = self._read_message()
            if m.get('id') == my_id:
                if 'error' in m:
                    raise RuntimeError('%s failed: %s' % (method, m['error']))
                return m.get('result', {})
            if 'method' in m:
                self.events.append(m)
                if self.on_event:
                    self.on_event(m)

    def post(self, method, params=None, session=None):
        """Send a command without waiting for its answer (used from on_event)."""
        self.next_id += 1
        msg = {'id': self.next_id, 'method': method, 'params': params or {}}
        if session:
            msg['sessionId'] = session
        os.write(self.to_chrome, json.dumps(msg).encode() + b'\0')

    def evaluate(self, session, expr):
        r = self.send('Runtime.evaluate', {'expression': expr, 'returnByValue': True, 'awaitPromise': True,
                                           'userGesture': True}, session)
        if 'exceptionDetails' in r:
            raise RuntimeError('JS error: ' + json.dumps(r['exceptionDetails'])[:400])
        return r['result'].get('value')

    def evaluate_in(self, session, context_id, expr):
        r = self.send('Runtime.evaluate', {'expression': expr, 'returnByValue': True, 'awaitPromise': True,
                                           'contextId': context_id}, session)
        if 'exceptionDetails' in r:
            raise RuntimeError('JS error: ' + json.dumps(r['exceptionDetails'])[:400])
        return r['result'].get('value')

    def close(self):
        try:
            self.send('Browser.close')
        except Exception:
            pass
        try:
            self.proc.wait(timeout=10)
        except Exception:
            self.proc.kill()
        shutil.rmtree(self.profile, ignore_errors=True)


class Page:
    """A page attached over CDP. A real popup is never resized by emulation."""

    def __init__(self, cdp, session, target_id, real_popup):
        self.cdp, self.session, self.target_id, self.real_popup = cdp, session, target_id, real_popup

    def send(self, method, params=None):
        return self.cdp.send(method, params, self.session)

    def size(self, w, h):
        if self.real_popup:
            raise RuntimeError('the real popup is sized by Chrome, not by emulation')
        self.send('Emulation.setDeviceMetricsOverride', {'width': w, 'height': h, 'deviceScaleFactor': 2, 'mobile': False})

    def js(self, expr):
        return self.cdp.evaluate(self.session, expr)

    def wait_for(self, expr, timeout=5):
        end = time.time() + timeout
        while time.time() < end:
            if self.js('!!(' + expr + ')'):
                return
            time.sleep(0.05)
        raise RuntimeError('timed out waiting for ' + expr)

    def click(self, selector):
        box = self.js('(() => { const e = document.querySelector(%s); e.scrollIntoView({block: "center"});'
                      ' const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()' % json.dumps(selector))
        for kind in ('mousePressed', 'mouseReleased'):
            self.send('Input.dispatchMouseEvent', {'type': kind, 'x': box[0], 'y': box[1], 'button': 'left', 'clickCount': 1})

    def type(self, selector, text):
        self.js('(() => { const e = document.querySelector(%s); e.focus(); e.select(); })()' % json.dumps(selector))
        self.send('Input.insertText', {'text': text})

    def clear(self, selector):
        self.js('(() => { const e = document.querySelector(%s); e.value = ""; e.dispatchEvent(new Event("input", {bubbles: true})); })()' % json.dumps(selector))

    def key(self, key, code, modifiers=0, vk=0):
        for kind in ('rawKeyDown', 'keyUp'):
            self.send('Input.dispatchKeyEvent', {'type': kind, 'key': key, 'code': code, 'modifiers': modifiers,
                                                 'windowsVirtualKeyCode': vk, 'nativeVirtualKeyCode': vk})

    def screenshot(self, path, full=False):
        if self.real_popup:
            # The popup is captured exactly as Chrome shows it (a clip or a
            # capture beyond the viewport garbles popup images). A full-length
            # capture is a series of screens, scrolled one popup height apart.
            h, total = self.js('innerHeight'), self.js('document.documentElement.scrollHeight')
            tops = list(range(0, max(total - h, 0) + 1, h)) if full else [0]
            if full and tops[-1] < total - h:
                tops.append(total - h)
            for i, top in enumerate(tops):
                self.js('window.scrollTo(0, %d)' % top)
                time.sleep(0.15)
                data = self.send('Page.captureScreenshot', {'format': 'png'})['data']
                name = path if len(tops) == 1 else path.replace('.png', '-part%d.png' % (i + 1))
                with open(name, 'wb') as f:
                    f.write(base64.b64decode(data))
            self.js('window.scrollTo(0, 0)')
            return
        elif full:
            h = self.js('Math.ceil(document.documentElement.scrollHeight)')
            self.size(POPUP_W, h)
            data = self.send('Page.captureScreenshot', {'format': 'png'})['data']
            self.size(POPUP_W, POPUP_H)
        else:
            self.js('window.scrollTo(0, 0)')
            data = self.send('Page.captureScreenshot', {'format': 'png'})['data']
        with open(path, 'wb') as f:
            f.write(base64.b64decode(data))


class Browser:
    """One Chrome instance with the extension loaded in developer mode."""

    def __init__(self, screen='1600x1200', visible=False):
        self.screen = screen
        self.cdp = CDP(screen, visible)
        # chrome://extensions stays open: it turns on developer mode (so errors
        # are recorded) and reports the extension's state and errors.
        t = self.cdp.send('Target.createTarget', {'url': 'chrome://extensions'})['targetId']
        self.ext_page = self.cdp.send('Target.attachToTarget', {'targetId': t, 'flatten': True})['sessionId']
        self.wait(self.ext_page, 'window.chrome && chrome.developerPrivate')
        self.cdp.evaluate(self.ext_page, 'new Promise(r => chrome.developerPrivate.updateProfileConfiguration({inDeveloperMode: true}, r))')
        self.ext_id = self.cdp.send('Extensions.loadUnpacked', {'path': ROOT})['id']
        self.origin = 'chrome-extension://' + self.ext_id
        self.popup_url = self.origin + '/src/popup/popup.html'
        self.opener = None

    def wait(self, session, expr, timeout=10):
        end = time.time() + timeout
        while time.time() < end:
            try:
                if self.cdp.evaluate(session, '!!(' + expr + ')'):
                    return
            except RuntimeError:
                pass
            time.sleep(0.05)
        raise RuntimeError('timed out waiting for ' + expr)

    def extension_info(self):
        return self.cdp.evaluate(self.ext_page, 'new Promise(r => chrome.developerPrivate.getExtensionInfo(%s, r))' % json.dumps(self.ext_id))

    def set_permission(self, name, setting):
        self.cdp.send('Browser.setPermission', {'permission': {'name': name}, 'setting': setting, 'origin': self.origin})

    def _prepare(self, session):
        for m in ('Page.enable', 'Runtime.enable', 'Network.enable', 'Log.enable'):
            self.cdp.send(m, None, session)
        # Without this, files already loaded by another extension page come
        # from the memory cache and never appear in the network log.
        self.cdp.send('Network.setCacheDisabled', {'cacheDisabled': True}, session)
        self.cdp.send('Network.emulateNetworkConditions', {'offline': True, 'latency': 0, 'downloadThroughput': -1,
                                                           'uploadThroughput': -1}, session)

    def open_tab(self):
        t = self.cdp.send('Target.createTarget', {'url': 'about:blank'})['targetId']
        s = self.cdp.send('Target.attachToTarget', {'targetId': t, 'flatten': True})['sessionId']
        self._prepare(s)
        page = Page(self.cdp, s, t, real_popup=False)
        page.size(POPUP_W, POPUP_H)
        self.cdp.send('Page.navigate', {'url': self.popup_url}, s)
        page.wait_for('document.readyState === "complete" && !!document.getElementById("pc-user")')
        return page

    def open_popup(self):
        """Open the real toolbar popup, as a click on the toolbar icon does."""
        if self.opener is None:
            # chrome.action.openPopup() must be called from an extension page
            # in the active tab; that tab is moved to about:blank afterwards.
            t = self.cdp.send('Target.createTarget', {'url': self.popup_url})['targetId']
            self.opener = self.cdp.send('Target.attachToTarget', {'targetId': t, 'flatten': True})['sessionId']
            self.cdp.send('Runtime.enable', None, self.opener)
        else:
            self.cdp.send('Page.navigate', {'url': self.popup_url}, self.opener)
        self.wait(self.opener, 'location.href === %s && document.readyState === "complete" && window.chrome && chrome.action'
                  % json.dumps(self.popup_url))
        # Pause every new page at its start, so the popup is observed from its first request.
        self.cdp.send('Target.setAutoAttach', {'autoAttach': True, 'waitForDebuggerOnStart': True, 'flatten': True})
        start = len(self.cdp.events)
        # Not awaited: openPopup() settles only once the (paused) popup has loaded.
        self.cdp.evaluate(self.opener, 'window.__open = "pending"; chrome.action.openPopup().then('
                                       '() => { window.__open = "ok"; }, e => { window.__open = "error: " + e.message; }); 0')
        # A paused page reports no type or URL yet, so every new page is
        # prepared (network log on) and resumed; the popup is the one whose
        # URL then turns out to be popup.html.
        candidates, popup = {}, None
        end = time.time() + 10
        while popup is None and time.time() < end:
            for e in self.cdp.events[start:]:
                if e.get('method') == 'Target.attachedToTarget' and e['params'].get('waitingForDebugger'):
                    sid, tid = e['params']['sessionId'], e['params']['targetInfo']['targetId']
                    try:
                        self._prepare(sid)
                    except RuntimeError:
                        pass   # not a page (for example a worker)
                    self.cdp.send('Runtime.runIfWaitingForDebugger', None, sid)
                    candidates[tid] = sid
            start = len(self.cdp.events)
            for tid, sid in candidates.items():
                info = self.cdp.send('Target.getTargetInfo', {'targetId': tid})['targetInfo']
                if info['type'] == 'page' and info['url'] == self.popup_url:
                    popup = (tid, sid)
            if popup is None:
                time.sleep(0.05)
        if popup is None:
            raise RuntimeError('the toolbar popup did not open: %s' % self.cdp.evaluate(self.opener, 'window.__open'))
        # Auto-attached sessions end when auto-attach is switched off, so the
        # popup gets a session of its own first (its load was already logged).
        sid = self.cdp.send('Target.attachToTarget', {'targetId': popup[0], 'flatten': True})['sessionId']
        self.cdp.send('Target.setAutoAttach', {'autoAttach': False, 'waitForDebuggerOnStart': False, 'flatten': True})
        self._prepare(sid)
        page = Page(self.cdp, sid, popup[0], real_popup=True)
        self.wait(self.opener, 'window.__open !== "pending"')
        result = self.cdp.evaluate(self.opener, 'window.__open')
        if result != 'ok':
            raise RuntimeError('chrome.action.openPopup() failed: %s' % result)
        page.wait_for('document.readyState === "complete" && !!document.getElementById("pc-user")')
        self.cdp.send('Page.navigate', {'url': 'about:blank'}, self.opener)
        self.wait(self.opener, 'location.href === "about:blank"')
        return page

    def open_chatgpt(self, path='/', width=1280, height=800):
        """A tab on https://chatgpt.com/<path> showing chatgpt_fixture.html. Every request
        of the tab is intercepted: a page load on chatgpt.com gets the fixture, anything
        else is refused and recorded in self.blocked. Nothing reaches the network."""
        with open(os.path.join(HERE, 'chatgpt_fixture.html'), 'rb') as fh:
            body = base64.b64encode(fh.read()).decode()
        self.blocked, self.served = getattr(self, 'blocked', []), getattr(self, 'served', [])
        t = self.cdp.send('Target.createTarget', {'url': 'about:blank'})['targetId']
        s = self.cdp.send('Target.attachToTarget', {'targetId': t, 'flatten': True})['sessionId']

        def on_event(m):
            if m.get('method') != 'Fetch.requestPaused' or m.get('sessionId') != s:
                return
            p = m['params']
            url = p['request']['url']
            if p.get('resourceType') == 'Document' and url.startswith('https://chatgpt.com/'):
                self.served.append(url)
                self.cdp.post('Fetch.fulfillRequest', {'requestId': p['requestId'], 'responseCode': 200, 'body': body,
                              'responseHeaders': [{'name': 'Content-Type', 'value': 'text/html; charset=utf-8'}]}, s)
            else:
                self.blocked.append(url)
                self.cdp.post('Fetch.failRequest', {'requestId': p['requestId'], 'errorReason': 'BlockedByClient'}, s)
        self.cdp.on_event = on_event
        for m in ('Page.enable', 'Runtime.enable', 'Network.enable', 'Log.enable'):
            self.cdp.send(m, None, s)
        self.cdp.send('Network.setCacheDisabled', {'cacheDisabled': True}, s)
        self.cdp.send('Fetch.enable', {'patterns': [{'urlPattern': '*'}]}, s)
        page = Page(self.cdp, s, t, real_popup=False)
        page.size(width, height)
        page.isolated = lambda expr: self.cdp.evaluate_in(s, self.content_script_context(s), expr)
        self.cdp.send('Page.navigate', {'url': 'https://chatgpt.com' + path}, s)
        page.wait_for('document.readyState === "complete" && document.querySelector("form")')
        self.wait_until(lambda: self.content_script_context(s) is not None, 'the content script to load')
        return page

    def content_script_context(self, session):
        """The newest live execution context of this extension's content script in the page."""
        live = {}
        for e in self.cdp.events:
            if e.get('sessionId') != session:
                continue
            if e.get('method') == 'Runtime.executionContextCreated':
                c = e['params']['context']
                if c.get('auxData', {}).get('type') == 'isolated' and c.get('origin') == self.origin:
                    live[c['id']] = c
            elif e.get('method') == 'Runtime.executionContextDestroyed':
                live.pop(e['params']['executionContextId'], None)
            elif e.get('method') == 'Runtime.executionContextsCleared':
                live.clear()
        return max(live) if live else None

    def wait_until(self, fn, what, timeout=10):
        end = time.time() + timeout
        while time.time() < end:
            self.cdp.send('Browser.getVersion')   # lets pending events arrive
            if fn():
                return
            time.sleep(0.05)
        raise RuntimeError('timed out waiting for ' + what)

    def close_target(self, page):
        self.cdp.send('Target.closeTarget', {'targetId': page.target_id})
        time.sleep(0.3)

    def internet_reachable(self):
        """Try an ordinary web request from a normal tab (not the extension)."""
        t = self.cdp.send('Target.createTarget', {'url': 'about:blank', 'background': True})['targetId']
        s = self.cdp.send('Target.attachToTarget', {'targetId': t, 'flatten': True})['sessionId']
        try:
            return self.cdp.evaluate(s, 'fetch("https://example.com/", {mode: "no-cors", cache: "no-store"})'
                                        '.then(() => true, () => false)')
        finally:
            self.cdp.send('Target.closeTarget', {'targetId': t})

    def close(self):
        self.cdp.close()


def final_checks(browser, results):
    """Offline proof and error checks over everything the run did."""
    events = browser.cdp.events
    # Network events are only enabled for extension pages (the popup or tab under test).
    urls = [e['params']['request']['url'] for e in events if e.get('method') == 'Network.requestWillBeSent']
    remote = [u for u in urls if not u.startswith('chrome-extension://') and not u.startswith('data:')]
    results.append(('network log: no request outside the extension (%d requests logged)' % len(urls),
                    bool(urls) and not remote, remote[:5]))
    errors = [e['params']['exceptionDetails'].get('exception', {}).get('description') or e['params']['exceptionDetails'].get('text')
              for e in events if e.get('method') == 'Runtime.exceptionThrown']
    # popup_spec.py deliberately tries to reach example.com to prove the CSP refuses it;
    # only that expected refusal is ignored.
    console_errors = [e['params']['entry']['text'] for e in events
                      if e.get('method') == 'Log.entryAdded' and e['params']['entry']['level'] == 'error'
                      and 'https://example.com/' not in e['params']['entry']['text']]
    results.append(('no uncaught exceptions or console errors in extension pages', not errors and not console_errors,
                    (errors + console_errors)[:3]))
    info = browser.extension_info()
    problems = {k: info.get(k) for k in ('manifestErrors', 'runtimeErrors', 'installWarnings') if info.get(k)}
    results.append(('chrome://extensions reports no manifest errors, runtime errors or warnings (state %s)' % info.get('state'),
                    info.get('state') == 'ENABLED' and not problems, problems))


def chatgpt_final_checks(browser, results):
    """Offline proof and error checks for the content-script run."""
    events = browser.cdp.events
    urls = [e['params']['request']['url'] for e in events if e.get('method') == 'Network.requestWillBeSent']
    # Only the page loads answered from the local fixture (and the extension's own
    # files, for the popup page used for comparison) are allowed.
    other = [u for u in urls if u not in browser.served and not u.startswith(browser.origin + '/')]
    results.append(('network: no request except the locally served fixture page (%d page loads served, %d other requests)'
                    % (len(browser.served), len(other)), bool(browser.served) and not other and not browser.blocked,
                    (other + browser.blocked)[:5]))
    errors = [e['params']['exceptionDetails'].get('exception', {}).get('description') or e['params']['exceptionDetails'].get('text')
              for e in events if e.get('method') == 'Runtime.exceptionThrown']
    console_errors = [e['params']['entry']['text'] for e in events
                      if e.get('method') == 'Log.entryAdded' and e['params']['entry']['level'] == 'error']
    results.append(('no uncaught exceptions or console errors on the page', not errors and not console_errors,
                    (errors + console_errors)[:3]))
    info = browser.extension_info()
    problems = {k: info.get(k) for k in ('manifestErrors', 'runtimeErrors', 'installWarnings') if info.get(k)}
    results.append(('chrome://extensions reports no manifest errors, runtime errors or warnings (state %s)' % info.get('state'),
                    info.get('state') == 'ENABLED' and not problems, problems))


def run_mode(mode, shots):
    results = []
    browser = Browser()
    try:
        if mode == 'chatgpt':
            env = {'browser': browser, 'results': results, 'shots': shots, 'json': json, 'time': time, 'ROOT': ROOT, 'MODE': mode}
            for spec in ['chatgpt_spec.py', 'security_spec.py']:
                with open(os.path.join(HERE, spec), encoding='utf-8') as fh:
                    exec(compile(fh.read(), spec, 'exec'), env)
            chatgpt_final_checks(browser, results)
            return results
        if mode == 'popup':
            page = browser.open_popup()
            # Only reading is granted, so tests can check what was copied;
            # writing uses Chrome's default for extension pages.
            browser.set_permission('clipboard-read', 'granted')
        else:
            browser.cdp.send('Browser.grantPermissions', {'origin': browser.origin,
                                                          'permissions': ['clipboardReadWrite', 'clipboardSanitizedWrite']})
            page = browser.open_tab()
        env = {'page': page, 'browser': browser, 'Browser': Browser, 'results': results, 'shots': shots, 'json': json, 'time': time,
               'MODE': mode, 'POPUP_W': POPUP_W, 'POPUP_H': POPUP_H}
        for spec in ['ui_spec.py', 'security_spec.py'] + (['popup_spec.py'] if mode == 'popup' else []):
            with open(os.path.join(HERE, spec), encoding='utf-8') as fh:
                exec(compile(fh.read(), spec, 'exec'), env)
        final_checks(browser, results)
    finally:
        browser.close()
    return results


def main():
    shots = None
    if '--screenshots' in sys.argv:
        shots = os.path.abspath(sys.argv[sys.argv.index('--screenshots') + 1])
        os.makedirs(shots, exist_ok=True)
    mode = sys.argv[sys.argv.index('--mode') + 1] if '--mode' in sys.argv else 'all'
    modes = ['popup', 'tab', 'chatgpt'] if mode == 'all' else [mode]

    total = failed = 0
    for m in modes:
        print('-- %s (%s) --' % ({'popup': 'real toolbar popup', 'tab': 'popup page opened as a tab',
                                   'chatgpt': 'live score on a mock ChatGPT page'}[m], ROOT))
        for name, ok, detail in run_mode(m, shots):
            total += 1
            print(('  ✓ ' if ok else '  ✗ ') + name)
            if not ok:
                failed += 1
                print('      ' + json.dumps(detail, ensure_ascii=False)[:600])
    print('\n%d browser tests, %d passed, %d failed' % (total, total - failed, failed))
    if shots:
        print('screenshots: ' + shots)
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    main()
