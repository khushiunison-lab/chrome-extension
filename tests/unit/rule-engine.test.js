describe('rule engine: schema validation and registry', function () {
  const E = PromptCraft.require('ruleEngine');

  function validRule(extra) {
    return Object.assign({
      id: 'TEST-RULE', scope: 'universal', dimension: 'clarity', severity: 'low',
      description: 'A rule used only by tests.', detect: function () { return false; },
      message: 'msg', suggestion: 'fix it'
    }, extra || {});
  }

  it('accepts a complete rule', function () {
    expect(E.validateRule(validRule())).toEqual([]);
  });

  it('rejects missing or malformed fields', function () {
    expect(E.validateRule(validRule({ id: 'bad id' })).join()).toContain('UPPER-KEBAB');
    expect(E.validateRule(validRule({ severity: 'critical' })).join()).toContain('severity');
    expect(E.validateRule(validRule({ dimension: 'vibes' })).join()).toContain('dimension');
    expect(E.validateRule(validRule({ description: '' })).join()).toContain('description');
    expect(E.validateRule(validRule({ detect: null })).join()).toContain('detect');
    expect(E.validateRule(validRule({ suggestion: '' })).join()).toContain('suggestion');
    expect(E.validateRule(validRule({ scope: 'category' })).join()).toContain('categories');
    expect(E.validateRule(validRule({ scope: 'category', categories: ['astrology'] })).join()).toContain('unknown category');
    expect(E.validateRule(validRule({ categories: ['coding'] })).join()).toContain('must not list categories');
  });

  it('rejects duplicate ids', function () {
    const reg = E.createRegistry([validRule()]);
    expect(function () { reg.register(validRule()); }).toThrow(/Duplicate rule id/);
  });

  it('gates category rules by primary category, and by secondary only when allowed', function () {
    const reg = E.createRegistry([
      validRule({ id: 'T-PRIMARY-ONLY', scope: 'category', categories: ['coding'], detect: function () { return true; } }),
      validRule({ id: 'T-SECONDARY-OK', scope: 'category', categories: ['coding'], applyWhenSecondary: true, detect: function () { return true; } })
    ]);
    const ctxPrimary = { category: { primary: 'coding', secondary: [] } };
    const ctxSecondary = { category: { primary: 'data_analysis', secondary: ['coding'] } };
    const ctxOther = { category: { primary: 'email', secondary: [] } };
    expect(E.evaluate(reg, ctxPrimary).applied).toEqual(['T-PRIMARY-ONLY', 'T-SECONDARY-OK']);
    expect(E.evaluate(reg, ctxSecondary).applied).toEqual(['T-SECONDARY-OK']);
    expect(E.evaluate(reg, ctxOther).applied).toEqual([]);
    expect(E.evaluate(reg, ctxOther).notApplicable[0].reason).toBe('category');
  });

  it('respects appliesTo conditions', function () {
    const reg = E.createRegistry([validRule({ appliesTo: function () { return false; }, detect: function () { return true; } })]);
    const r = E.evaluate(reg, { category: { primary: 'other', secondary: [] } });
    expect(r.applied).toEqual([]);
    expect(r.notApplicable[0].reason).toBe('condition');
    expect(r.findings).toEqual([]);
  });

  it('sorts findings by severity and removes superseded findings', function () {
    const reg = E.createRegistry([
      validRule({ id: 'T-LOW', severity: 'low', detect: function () { return true; } }),
      validRule({ id: 'T-GENERIC', severity: 'medium', detect: function () { return true; } }),
      validRule({ id: 'T-SPECIFIC', severity: 'high', supersedes: ['T-GENERIC'], detect: function () { return { evidence: ['x'] }; } })
    ]);
    const r = E.evaluate(reg, { category: { primary: 'other', secondary: [] } });
    expect(r.findings.map(function (f) { return f.id; })).toEqual(['T-SPECIFIC', 'T-LOW']);
    expect(r.suppressed).toEqual(['T-GENERIC']);
    expect(r.findings[0].evidence).toEqual(['x']);
  });

  it('resolves function messages and suggestions with the detection result', function () {
    const reg = E.createRegistry([validRule({
      detect: function () { return { evidence: ['etc'] }; },
      message: function (ctx, hit) { return 'found ' + hit.evidence[0]; }
    })]);
    expect(E.evaluate(reg, { category: { primary: 'other', secondary: [] } }).findings[0].message).toBe('found etc');
  });
});

describe('rule engine: the default rule set', function () {
  const E = PromptCraft.require('ruleEngine');
  const R = PromptCraft.require('rules');
  const all = R.registry.all();

  it('loads all universal and category rule modules', function () {
    expect(R.modules.length).toBe(16);
    expect(all.length).toBeGreaterThanOrEqual(40);
  });

  it('every rule passes schema validation and has a unique id', function () {
    const ids = {};
    all.forEach(function (rule) {
      expect(E.validateRule(rule)).toEqual([]);
      expect(ids[rule.id]).toBe(undefined);
      ids[rule.id] = true;
    });
  });

  it('every category except "other" has its own rules', function () {
    PromptCraft.require('categories').IDS.filter(function (c) { return c !== 'other'; }).forEach(function (cat) {
      const own = all.filter(function (r) { return r.scope === 'category' && r.categories.indexOf(cat) !== -1; });
      if (own.length === 0) throw new Error('no rules for ' + cat);
    });
  });

  it('only references rule ids that exist in supersedes', function () {
    all.forEach(function (rule) {
      rule.supersedes.forEach(function (id) {
        if (!R.registry.get(id)) throw new Error(rule.id + ' supersedes unknown rule ' + id);
      });
    });
  });

  it('suggestions and messages are user-facing text (no internal ids or code)', function () {
    const R2 = PromptCraft.require('rules');
    const r = R2.run({ userPrompt: 'Write a poem.' });
    r.findings.forEach(function (f) {
      expect(f.suggestion).notToContain(f.id);
      expect(f.message).notToContain('ctx');
      expect(f.suggestion).notToContain('function');
    });
  });
});
