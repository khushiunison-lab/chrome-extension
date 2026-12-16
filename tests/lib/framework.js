/*
 * Minimal test framework for JavaScriptCore (jsc), which ships with macOS.
 * Provides describe / it / expect. Tests are collected while files load and
 * executed by tests/lib/report.js, which throws (exit code 3) on any failure.
 */
(function (root) {
  'use strict';

  const state = { suites: [], current: null };

  function describe(name, body) {
    const suite = { name: name, tests: [] };
    state.suites.push(suite);
    const previous = state.current;
    state.current = suite;
    try { body(); } finally { state.current = previous; }
  }

  function it(name, fn) {
    if (!state.current) throw new Error('it("' + name + '") must be inside describe()');
    state.current.tests.push({ name: name, fn: fn });
  }

  function fmt(v) {
    try { return JSON.stringify(v); } catch (e) { return String(v); }
  }

  function deepEqual(a, b) {
    return fmt(a) === fmt(b);
  }

  function expect(actual) {
    function fail(msg) { throw new Error(msg); }
    const api = {
      toBe: function (exp) { if (actual !== exp) fail('expected ' + fmt(actual) + ' to be ' + fmt(exp)); },
      toEqual: function (exp) { if (!deepEqual(actual, exp)) fail('expected ' + fmt(actual) + ' to equal ' + fmt(exp)); },
      toBeTruthy: function () { if (!actual) fail('expected ' + fmt(actual) + ' to be truthy'); },
      toBeFalsy: function () { if (actual) fail('expected ' + fmt(actual) + ' to be falsy'); },
      toContain: function (item) {
        const ok = typeof actual === 'string' ? actual.indexOf(item) !== -1 : Array.isArray(actual) && actual.some(function (x) { return deepEqual(x, item); });
        if (!ok) fail('expected ' + fmt(actual) + ' to contain ' + fmt(item));
      },
      notToContain: function (item) {
        const has = typeof actual === 'string' ? actual.indexOf(item) !== -1 : Array.isArray(actual) && actual.some(function (x) { return deepEqual(x, item); });
        if (has) fail('expected ' + fmt(actual) + ' not to contain ' + fmt(item));
      },
      toMatch: function (re) { if (!re.test(actual)) fail('expected ' + fmt(actual) + ' to match ' + re); },
      toBeGreaterThan: function (n) { if (!(actual > n)) fail('expected ' + fmt(actual) + ' > ' + n); },
      toBeGreaterThanOrEqual: function (n) { if (!(actual >= n)) fail('expected ' + fmt(actual) + ' >= ' + n); },
      toBeLessThan: function (n) { if (!(actual < n)) fail('expected ' + fmt(actual) + ' < ' + n); },
      toBeLessThanOrEqual: function (n) { if (!(actual <= n)) fail('expected ' + fmt(actual) + ' <= ' + n); },
      toThrow: function (pattern) {
        let threw = false;
        try { actual(); } catch (e) {
          threw = true;
          if (pattern && !pattern.test(e.message)) fail('error "' + e.message + '" does not match ' + pattern);
        }
        if (!threw) fail('expected function to throw');
      }
    };
    return api;
  }

  root.describe = describe;
  root.it = it;
  root.expect = expect;
  root.__pcTestState = state;
})(globalThis);
