#!/bin/sh
# Runs all PromptCraft checks offline. Needs only macOS built-ins:
# python3 (static validation) and JavaScriptCore's jsc (unit tests).
set -e
cd "$(dirname "$0")"

JSC="${JSC:-/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc}"
if [ ! -x "$JSC" ]; then
  echo "jsc not found at $JSC (set JSC=/path/to/jsc)" >&2
  exit 1
fi

echo "== Static validation =="
python3 scripts/validate.py

echo
echo "== Release validation tests =="
python3 tests/release/test_validate.py
python3 tests/release/test_package.py

echo
echo "== Unit tests (JavaScriptCore) =="
ENGINE=$(python3 -c 'import json; print(" ".join(json.load(open("src/engine-files.json"))))')
# The popup's view model is plain logic (no DOM), so it is unit-tested here too.
UI="src/popup/view-model.js"
# shellcheck disable=SC2086
"$JSC" tests/lib/framework.js $ENGINE $UI tests/unit/*.test.js tests/lib/report.js

if [ "${1:-}" = "--browser" ]; then
  echo
  echo "== Browser UI tests (headless Chrome, real extension) =="
  python3 tests/browser/run_ui_tests.py
fi
