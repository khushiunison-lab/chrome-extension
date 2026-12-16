# Intermittent failure: "for 7 prompts the panel shows exactly what the popup shows"

Failed 2 of 9 full packaged runs on 2026-12-15 without extra load; those two
messages were not saved. Reproduced by running the ChatGPT mode under full CPU
load (6 busy processes on 6 cores): load1–3.txt are the complete logs.

Failure message for this test under load: "indicator did not settle on the composer text"
(raised by settle() in set_composer(), before Refresh is clicked).

Cause: popup_results() opens the comparison popup in a new tab, which leaves
the ChatGPT page hidden for the rest of the run. Chrome throttles timers in
hidden pages, so the live score (400 ms debounce, 500 ms check) took
0.9–1.5 s instead of 0.44 s, and under CPU pressure more than settle()'s
4 s limit. Later tests on the same hidden page failed the same way.

Fix (tests only): bring the ChatGPT page back to the foreground after each
popup comparison and wait until it is visible; after Refresh, wait until the
panel has rendered results for the new text instead of the no-op wait_for('true').

## Verification after the fix

- Under the same full CPU load: 3 of 3 ChatGPT-mode runs passed (before: 1, 5 and 2 failures).
- Without load: 5 full runs on the source and 5 on dist. 9 passed all 119 tests; one dist run
  (after-fix-dist-run4-reinjection-failure.txt) failed a different test, "a second copy of the
  script never produces a second indicator", with the same settle() timeout. That test runs before
  the popup tab is opened, so the hidden-page cause does not apply. It did not recur in 80 targeted
  repetitions (40 without and 40 under full CPU load). Its cause is not known; settle() now records
  the live score's state in its failure message so the next occurrence can be diagnosed.

Also found while fixing: the editor reads blank lines back as extra newlines, so the new
Refresh wait compares texts with norm().

## Follow-up: "a second copy of the script never produces a second indicator"

Evidence: after-fix-dist-run4-reinjection-failure.txt (1 failure in 6 dist runs; message
"indicator did not settle on the composer text", recorded before settle() reported state).

What was tried:
- 80 repetitions of the reinjection steps alone: all passed (40 without load, 40 under full CPU load).
- 40 repetitions of the navigation test followed by the reinjection test, as in the suite. Two other
  failures appeared once each: "after Back: hidden for the re-mounted, empty composer" and
  "the older copy stopped". In the same loop the live score's 500 ms check was measured firing up to
  1,388 ms apart on an idle machine, and some settles took 1.2–1.3 s. Both failures happen when a
  late timer misses one of the test's fixed sleeps (0.7 s, 0.8 s, 1.2 s).
- App race check: typing right after the second copy took over the indicator, 30 times. Every time
  the new copy was running, the old copy had stopped, and there was exactly one indicator.
- 16 runs of the unmodified ChatGPT mode (8 source, 8 dist, two at a time): all passed 31/31.

Conclusion: test-environment timing, not an extension bug. No reproducible application bug was found,
so no application code was changed. The original 4 s settle timeout was not reproduced and its exact
cause is still unknown; the settle() diagnostics will show the live score's state if it happens again.

Change (tests only, tests/browser/chatgpt_spec.py): the three fixed sleeps above were replaced with
condition waits of up to 5 s. rebound() waits until the live score is bound to the current composer
and has no pending timer. The reinjection test waits until the older copy reports stopped. All
assertions are unchanged. Check: a copy of the extension in which the older script never steps aside
still fails "the older copy stopped".

Verification after this change (no load): 5 full runs on the source and 5 on dist, all 119/119.
Unit tests 1306/1306.

## Follow-up 2: "panel notes that the message box changed" and "score hidden after sending"

The first failed in load1.txt and load3.txt and the second in load3.txt, under full CPU load, before the foreground fix. Both checked once
after a fixed sleep (0.6 s and 1.2 s) for something done on a timer: the panel's 400 ms change check
and the live score's 500 ms check.

Measured on the current suite (no load, 10 runs): the change note was already showing when checked, but
hiding after a send took 0.93–1.00 s against the 1.2 s sleep, about 0.2 s of margin. The ChatGPT page
was hidden during that test, with timer ticks measured at 1,333, 998 and 988 ms.

Why the page is hidden: the Escape press in "closing (button or Escape) and reopening the panel" makes
headless Chrome open chrome://settings/help, which becomes the active tab. That tab appears in every
run at that step; with the Escape press removed (an experiment only) it never appeared and the page
stayed visible. Escape on a plain page without the extension did not reproduce it, and changing the key's
native code (27 or 53) made no difference, so the exact trigger is unknown. The extension is very unlikely
to be the cause (the test page was not tried without it): it has no permissions, no background script and no code that opens tabs, and content scripts
cannot open chrome:// pages. In one run the page was also hidden earlier, from the classification test
until the Copy test, for an unidentified reason. Chrome's CPU throttling (rates 6–20) did not reproduce
the failures; it slows the page's JavaScript, not when its timers fire.

Change (tests only): the 0.6 s sleep became eventually(...) (a poll of up to 5 s for the same condition);
the 1.2 s sleep became settle() (wait until the live score has processed the cleared box). Both check()
calls are unchanged. Two broken copies (change note never shown; indicator not hidden for an empty box)
fail these tests with the same messages, with both the old and the new test file.

Verification (2026-12-16, after a restart): unit tests 1306/1306; full browser suite 119/119 in 5 of 5 source
runs and 5 of 5 dist runs; ChatGPT mode on dist under full CPU load 31/31 in 3 of 3 runs.

Still open: during the investigation "a detailed prompt shows the same score and band..." failed once with
"indicator did not settle on the composer text", before any throttling was applied. Its full state was not
saved. This is the same symptom as the unexplained reinjection failure above.
