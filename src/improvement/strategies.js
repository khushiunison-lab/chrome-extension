/*
 * Strategy registry. Collects every module named "improve.strategy.*" in load
 * order. A strategy is chosen by:
 *   1. claim(state): a strategy may take a prompt outside its category
 *      (debugging within coding, a marketing plan detected as planning);
 *   2. otherwise the primary category;
 *   3. otherwise "other", which makes minimal changes only.
 *
 * Strategy contract:
 *   { id, label, categories: [categoryId], claim?(state), expand(state) -> parts|null,
 *     ignores?: [ruleId] }   rules that do not apply to this strategy's tasks
 *   parts = { headline, preface[], label, items[], closing, blocks[], covers[ruleId], notes[] }
 */
PromptCraft.define('improveStrategies', function (require) {
  'use strict';

  const names = PromptCraft.list().filter(function (n) { return n.indexOf('improve.strategy.') === 0; });
  const list = names.map(function (n) { return require(n); });
  const byCategory = {};
  list.forEach(function (s) {
    (s.categories || []).forEach(function (c) { if (!byCategory[c]) byCategory[c] = s; });
  });
  const fallback = list.filter(function (s) { return s.id === 'other'; })[0];

  function select(state) {
    for (let i = 0; i < list.length; i++) {
      if (list[i].claim && list[i].claim(state)) return list[i];
    }
    return byCategory[state.category.primary] || fallback;
  }

  function get(id) { return list.filter(function (s) { return s.id === id; })[0] || null; }

  return { list: list, select: select, get: get, ids: list.map(function (s) { return s.id; }) };
});
