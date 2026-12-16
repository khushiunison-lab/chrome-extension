#!/usr/bin/env python3
"""
Assisted manual test of PromptCraft in a VISIBLE Chrome window.

You do the clicking; this script prepares Chrome and records what happens.

  1. Opens a visible Google Chrome window with a temporary profile (your own
     Chrome profile is not touched) and no internet connection.
  2. Loads the extension exactly as chrome://extensions > Load unpacked does,
     with developer mode on, and makes sure its icon is pinned to the toolbar.
  3. While you click the PromptCraft toolbar icon and use the popup, it records
     every popup that opens (its size), console errors in the popup, and the
     errors chrome://extensions reports.
  4. When you close the Chrome window, it prints a report.

Usage:
  python3 tests/manual/manual_check.py                         # the release package in dist/
  python3 tests/manual/manual_check.py --extension <folder>    # another copy, e.g. the project folder
  python3 tests/manual/manual_check.py --smoke 8               # self-test: opens the popup by code, no clicking

Note: in a visible window, Copy Improved Prompt writes to your real clipboard.
"""
import glob
import json
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'browser'))
import run_ui_tests as R  # noqa: E402

CHECKLIST = """
In the Chrome window that just opened:

  1. Click the PromptCraft icon in the toolbar (top right). If it is not
     visible, click the puzzle-piece icon and then PromptCraft.
  2. Analyze: type "Explain machine learning." and click Analyze Prompt.
     Expect a score of 78/100 (Good) and 12 dimensions.
  3. Improve: click Improve Prompt. Expect the Improved Prompt tab with a
     5-point prompt and "Prompt Quality Score: 78 -> 100".
  4. Copy: click Copy Improved Prompt, then paste into any text field
     (for example the address bar) to check the text.
  5. Use as User Prompt: click it. The User Prompt should now hold the improved
     prompt; the System Prompt should be unchanged.
  6. System Prompt: open "System Prompt (optional)", type "You are a tutor for
     class 6 students.", click Improve Prompt. The System Prompt text must not
     appear in the improved prompt.
  7. Placeholders: type "Write an email." and click Improve Prompt. Expect
     highlighted [placeholders] and a "Still needed from you" list.
  8. Clarification: type "photosynthesis", click Improve Prompt. Expect
     "Needs clarification"; Copy and Use are disabled.
  9. Reset: click Reset. Both prompts and the results are cleared.
 10. Scrolling: after Analyze, scroll the popup to the bottom (disclaimer).
 11. Close the popup (click outside it) and reopen it: it starts empty.
 12. Optional: chrome://extensions (open in this window) shows no "Errors" button.

When you are done, close the Chrome window (Cmd+Q). The report follows.
"""


def main():
    ext_dir = None
    if '--extension' in sys.argv:
        ext_dir = os.path.abspath(sys.argv[sys.argv.index('--extension') + 1])
    else:
        builds = sorted(glob.glob(os.path.join(R.ROOT, 'dist', 'promptcraft-*')))
        builds = [b for b in builds if os.path.isdir(b)]
        if not builds:
            sys.exit('No release package found. Run: python3 scripts/package.py')
        ext_dir = builds[-1]
    R.ROOT = ext_dir

    browser = R.Browser(visible=True)
    cdp = browser.cdp
    cdp.timeout = 5
    ext = json.dumps(browser.ext_id)
    cdp.evaluate(browser.ext_page, 'new Promise(r => chrome.developerPrivate.updateExtensionConfiguration('
                                   '{extensionId: %s, pinnedToToolbar: true}, r))' % ext)
    info = browser.extension_info()
    print('Loaded %s %s from %s' % (info.get('name'), info.get('version'), ext_dir))
    print('Pinned to toolbar: %s' % info.get('pinnedToToolbar'))
    # Leave the user on an ordinary blank tab, chrome://extensions stays open in the background.
    cdp.send('Target.createTarget', {'url': 'about:blank'})
    print(CHECKLIST)

    # --smoke N: self-test of this script (opens the popup by code, stops after N seconds).
    smoke_until = None
    if '--smoke' in sys.argv:
        smoke_until = time.time() + float(sys.argv[sys.argv.index('--smoke') + 1])
        browser.open_popup()

    popups = {}      # targetId -> {'session', 'sizes': set()}
    last_info = info
    try:
        while smoke_until is None or time.time() < smoke_until:
            try:
                targets = cdp.send('Target.getTargets')['targetInfos']
            except RuntimeError:
                break   # Chrome was closed
            for tg in targets:
                if tg['type'] == 'page' and tg['url'] == browser.popup_url and tg['targetId'] not in popups:
                    try:
                        sid = cdp.send('Target.attachToTarget', {'targetId': tg['targetId'], 'flatten': True})['sessionId']
                        for m in ('Runtime.enable', 'Log.enable'):
                            cdp.send(m, None, sid)
                        popups[tg['targetId']] = {'session': sid, 'sizes': set(), 'opened': time.strftime('%H:%M:%S')}
                        print('  popup opened at %s' % popups[tg['targetId']]['opened'])
                    except RuntimeError:
                        pass
            open_ids = {tg['targetId'] for tg in targets}
            for tid, p in popups.items():
                if tid in open_ids:
                    try:
                        w, h = cdp.evaluate(p['session'], '[innerWidth, innerHeight]')
                        p['sizes'].add((w, h))
                    except RuntimeError:
                        pass
            try:
                last_info = browser.extension_info()
            except RuntimeError:
                pass
            time.sleep(0.5)
    except KeyboardInterrupt:
        pass
    finally:
        try:
            browser.close()
        except Exception:
            pass

    errors = [e['params']['exceptionDetails'].get('text') for e in cdp.events if e.get('method') == 'Runtime.exceptionThrown']
    console = [e['params']['entry']['text'] for e in cdp.events
               if e.get('method') == 'Log.entryAdded' and e['params']['entry']['level'] == 'error']
    print('\n==== Manual check report ====')
    print('Popup openings recorded: %d' % len(popups))
    for tid, p in popups.items():
        print('  opened %s, sizes seen (width x height): %s' % (p['opened'], ', '.join('%dx%d' % s for s in sorted(p['sizes'])) or 'n/a'))
    print('Uncaught exceptions in the popup: %d %s' % (len(errors), errors[:3]))
    print('Console errors in the popup: %d %s' % (len(console), console[:3]))
    problems = {k: last_info.get(k) for k in ('manifestErrors', 'runtimeErrors', 'installWarnings') if last_info.get(k)}
    print('chrome://extensions errors: %s' % (problems or 'none'))
    print('Note: whether each button behaved as expected is your observation; this report covers what can be measured.')


if __name__ == '__main__':
    main()
