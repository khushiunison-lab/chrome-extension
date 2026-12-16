/*
 * Rule engine: schema validation, registry and evaluation.
 *
 * A rule is a plain object:
 * {
 *   id:          'CODE-LANGUAGE'              unique, UPPER-KEBAB
 *   scope:       'universal' | 'category'
 *   categories:  ['coding']                   required for category rules
 *   applyWhenSecondary: false                 category rules apply to the primary
 *                                             category only, unless true
 *   dimension:   one of DIMENSIONS            which analysis dimension it affects
 *   severity:    'high' | 'medium' | 'low'
 *   description: what the rule checks (for documentation / UI)
 *   appliesTo:   function (ctx) -> boolean   extra applicability condition (optional)
 *   detect:      function (ctx) -> null | false | { evidence?, data? }
 *   message:     string | function (ctx, hit) -> string   the issue shown to the user
 *   suggestion:  string | function (ctx, hit) -> string   how to fix it
 *   missing:     string (optional)            the missing detail, e.g. 'programming language'
 *   supersedes:  ['U-DANGLING-REFERENCE']     generic rules made redundant when this fires
 * }
 */
PromptCraft.define('ruleEngine', function (require) {
  'use strict';
  const categories = require('categories');

  const SEVERITIES = { high: 3, medium: 2, low: 1 };
  const DIMENSIONS = [
    'clarity', 'content', 'specificity', 'context', 'objective', 'instructions', 'completeness',
    'outputFormat', 'constraints', 'structure', 'ambiguity', 'languageConsistency'
  ];
  const ID_PATTERN = /^[A-Z]+(-[A-Z0-9]+)+$/;

  function validateRule(rule) {
    const problems = [];
    const id = rule && rule.id;
    if (!rule || typeof rule !== 'object') return ['rule must be an object'];
    if (typeof id !== 'string' || !ID_PATTERN.test(id)) problems.push('id must be UPPER-KEBAB like "CODE-LANGUAGE"');
    if (rule.scope !== 'universal' && rule.scope !== 'category') problems.push('scope must be "universal" or "category"');
    if (rule.scope === 'category') {
      if (!Array.isArray(rule.categories) || rule.categories.length === 0) {
        problems.push('category rules need a non-empty categories array');
      } else {
        rule.categories.forEach(function (c) {
          if (!categories.isValid(c)) problems.push('unknown category "' + c + '"');
        });
      }
    }
    if (rule.scope === 'universal' && rule.categories) problems.push('universal rules must not list categories');
    if (DIMENSIONS.indexOf(rule.dimension) === -1) problems.push('dimension must be one of ' + DIMENSIONS.join(', '));
    if (!Object.prototype.hasOwnProperty.call(SEVERITIES, rule.severity)) problems.push('severity must be high, medium or low');
    if (typeof rule.description !== 'string' || rule.description.length < 10) problems.push('description is required');
    if (typeof rule.detect !== 'function') problems.push('detect must be a function');
    if (rule.appliesTo !== undefined && typeof rule.appliesTo !== 'function') problems.push('appliesTo must be a function');
    ['message', 'suggestion'].forEach(function (key) {
      const v = rule[key];
      if (!(typeof v === 'function' || (typeof v === 'string' && v.length > 0))) problems.push(key + ' must be a non-empty string or a function');
    });
    if (rule.missing !== undefined && (typeof rule.missing !== 'string' || !rule.missing)) problems.push('missing must be a non-empty string');
    if (rule.supersedes !== undefined && !Array.isArray(rule.supersedes)) problems.push('supersedes must be an array of rule ids');
    return problems.map(function (p) { return (id || '<no id>') + ': ' + p; });
  }

  function createRegistry(initialRules) {
    const rules = [];
    const byId = Object.create(null);

    function register(rule) {
      const problems = validateRule(rule);
      if (problems.length) throw new Error('Invalid rule. ' + problems.join('; '));
      if (byId[rule.id]) throw new Error('Duplicate rule id "' + rule.id + '"');
      const frozen = Object.freeze(Object.assign({ applyWhenSecondary: false, supersedes: [] }, rule));
      rules.push(frozen);
      byId[rule.id] = frozen;
      return frozen;
    }

    (initialRules || []).forEach(register);

    return {
      register: register,
      all: function () { return rules.slice(); },
      get: function (id) { return byId[id] || null; },
      size: function () { return rules.length; }
    };
  }

  /** Why a rule does or does not apply to the context (category gate + appliesTo). */
  function applicability(rule, ctx) {
    if (rule.scope === 'category') {
      const cat = ctx.category;
      const isPrimary = rule.categories.indexOf(cat.primary) !== -1;
      const isSecondary = cat.secondary.some(function (c) { return rule.categories.indexOf(c) !== -1; });
      if (!isPrimary && !(isSecondary && rule.applyWhenSecondary)) {
        return { applies: false, reason: 'category' };
      }
    }
    if (rule.appliesTo && !rule.appliesTo(ctx)) return { applies: false, reason: 'condition' };
    return { applies: true, reason: null };
  }

  function resolveText(value, ctx, hit) {
    return typeof value === 'function' ? value(ctx, hit) : value;
  }

  /**
   * Evaluate all rules. Returns findings sorted by severity (high first, then
   * rule order), plus the ids of rules that applied / did not apply.
   */
  function evaluate(registry, ctx) {
    const applied = [];
    const notApplicable = [];
    let findings = [];

    registry.all().forEach(function (rule, order) {
      const a = applicability(rule, ctx);
      if (!a.applies) {
        notApplicable.push({ id: rule.id, reason: a.reason });
        return;
      }
      applied.push(rule.id);
      const hit = rule.detect(ctx);
      if (!hit) return;
      const detail = hit === true ? {} : hit;
      findings.push({
        id: rule.id,
        scope: rule.scope,
        dimension: rule.dimension,
        severity: rule.severity,
        weight: SEVERITIES[rule.severity],
        message: resolveText(rule.message, ctx, detail),
        suggestion: resolveText(rule.suggestion, ctx, detail),
        missing: rule.missing || null,
        evidence: detail.evidence || null,
        supersedes: rule.supersedes,
        order: order
      });
    });

    const superseded = new Set();
    findings.forEach(function (f) { f.supersedes.forEach(function (id) { superseded.add(id); }); });
    const suppressed = findings.filter(function (f) { return superseded.has(f.id); }).map(function (f) { return f.id; });
    findings = findings.filter(function (f) { return !superseded.has(f.id); });
    findings.sort(function (a, b) { return (b.weight - a.weight) || (a.order - b.order); });
    findings.forEach(function (f) { delete f.order; delete f.supersedes; });

    return { findings: findings, applied: applied, notApplicable: notApplicable, suppressed: suppressed };
  }

  return {
    SEVERITIES: SEVERITIES,
    DIMENSIONS: DIMENSIONS,
    validateRule: validateRule,
    createRegistry: createRegistry,
    applicability: applicability,
    evaluate: evaluate
  };
});
