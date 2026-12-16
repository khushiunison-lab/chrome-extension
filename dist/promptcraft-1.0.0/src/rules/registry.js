/*
 * Default rule registry. Collects every module named "rules.universal" or
 * "rules.category.*" in load order, so adding a rule file only requires
 * listing it in src/engine-files.json.
 */
PromptCraft.define('rules', function (require) {
  'use strict';
  const engine = require('ruleEngine');
  const context = require('ruleContext');

  const moduleNames = PromptCraft.list().filter(function (n) {
    return n === 'rules.universal' || n.indexOf('rules.category.') === 0;
  });
  const registry = engine.createRegistry([]);
  moduleNames.forEach(function (name) {
    require(name).forEach(function (rule) { registry.register(rule); });
  });

  /** Build the context and evaluate all rules for a prompt. */
  function run(input, options) {
    const ctx = context.build(input, options);
    const result = engine.evaluate(registry, ctx);
    result.category = ctx.category;
    result.language = ctx.language;
    return result;
  }

  return { registry: registry, modules: moduleNames, run: run };
});
