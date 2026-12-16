/*
 * PromptCraft core namespace and module registry.
 *
 * Every engine file is a classic script (no ES modules) so the same files can be
 * loaded by the popup, by Chrome content scripts and by the offline test runner.
 * Each file registers itself with PromptCraft.define(name, factory). Load order
 * is fixed by src/engine-files.json; PromptCraft.require() throws if a module is
 * requested before it was defined, which surfaces ordering mistakes immediately.
 */
(function (root) {
  'use strict';

  // Own property only: a page element with id="PromptCraft" also appears as window.PromptCraft (inherited).
  if (Object.prototype.hasOwnProperty.call(root, 'PromptCraft')) {
    return; // already loaded in this context
  }

  const modules = Object.create(null);

  function define(name, factory) {
    if (typeof name !== 'string' || !name) {
      throw new TypeError('PromptCraft.define: module name must be a non-empty string');
    }
    if (typeof factory !== 'function') {
      throw new TypeError('PromptCraft.define: factory for "' + name + '" must be a function');
    }
    if (Object.prototype.hasOwnProperty.call(modules, name)) {
      throw new Error('PromptCraft.define: module "' + name + '" is already defined');
    }
    const exported = factory(requireModule);
    modules[name] = Object.freeze(exported === undefined ? {} : exported);
    return modules[name];
  }

  function requireModule(name) {
    if (!Object.prototype.hasOwnProperty.call(modules, name)) {
      throw new Error('PromptCraft.require: module "' + name + '" is not loaded (check src/engine-files.json order)');
    }
    return modules[name];
  }

  function has(name) {
    return Object.prototype.hasOwnProperty.call(modules, name);
  }

  function list() {
    return Object.keys(modules);
  }

  root.PromptCraft = Object.freeze({
    VERSION: '0.1.0',
    define: define,
    require: requireModule,
    has: has,
    list: list
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
