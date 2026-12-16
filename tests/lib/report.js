/* Runs every collected test, prints results, and throws if anything failed
 * (jsc exits with code 3 on an uncaught exception). */
(function () {
  'use strict';
  const state = globalThis.__pcTestState;
  let passed = 0;
  const failures = [];

  state.suites.forEach(function (suite) {
    print('\n' + suite.name);
    suite.tests.forEach(function (t) {
      try {
        t.fn();
        passed++;
        print('  ✓ ' + t.name);
      } catch (e) {
        failures.push({ suite: suite.name, test: t.name, error: e });
        print('  ✗ ' + t.name + '\n      ' + e.message);
      }
    });
  });

  const total = passed + failures.length;
  print('\n' + total + ' tests, ' + passed + ' passed, ' + failures.length + ' failed');
  if (failures.length) {
    throw new Error(failures.length + ' test(s) failed');
  }
})();
