/*
 * Prompt Analyzer: produces the structured, per-dimension analysis the UI shows.
 *
 *   analyze({ userPrompt, systemPrompt }) -> Analysis   (pure, deterministic, offline)
 *
 * Only the user prompt is analysed as the task. The system prompt is background
 * that can satisfy context/tone/format/language. Neither prompt is modified or
 * merged: the inputs are returned exactly as given.
 *
 * Every rule finding is placed in exactly one dimension and exactly one list:
 *   - missingEssential  finding with a missing detail, severity high
 *   - missingOptional   finding with a missing detail, severity medium/low
 *                       (priority 'recommended' for medium, 'optional' for low)
 *   - problems          finding that is not a missing detail (vague wording, conflicts…)
 * Each finding carries its own suggestion. There is no scoring here (Phase 4).
 */
PromptCraft.define('analyzer', function (require) {
  'use strict';
  const context = require('ruleContext');
  const engine = require('ruleEngine');
  const rules = require('rules');
  const D = require('dimensions');

  const SCHEMA_VERSION = 1;

  function toItem(finding, dimensionId) {
    return {
      ruleId: finding.id,
      dimension: dimensionId,
      severity: finding.severity,
      priority: finding.severity === 'high' ? 'essential' : finding.severity === 'medium' ? 'recommended' : 'optional',
      message: finding.message,
      suggestion: finding.suggestion,
      missing: finding.missing,
      evidence: finding.evidence
    };
  }

  function statusFor(dim, relevant, items, strengths) {
    if (!relevant) return 'not-applicable';
    if (items.some(function (i) { return i.severity === 'high'; })) return 'weak';
    if (items.length) return 'needs-improvement';
    return strengths.length ? 'strong' : 'good';
  }

  function explanation(dim, status, items) {
    if (status === 'not-applicable') return dim.notApplicableText || 'Not needed for this prompt.';
    if (status === 'strong' || status === 'good') return dim.goodText;
    const first = items[0];
    return items.length === 1 ? first.message : first.message + ' (and ' + (items.length - 1) + ' more)';
  }

  function unique(list) {
    const seen = {};
    return list.filter(function (x) { return seen[x] ? false : (seen[x] = true); });
  }

  function analyzeDimension(dim, ctx, findings, appliedRuleIds, isEmpty, allFindings) {
    const items = findings.map(function (f) { return toItem(f, dim.id); });
    const strengths = isEmpty ? [] : dim.strengths(ctx, items, allFindings);
    const relevant = !isEmpty && (dim.alwaysRelevant || appliedRuleIds.length > 0 || strengths.length > 0 || items.length > 0);
    const status = isEmpty && items.length === 0 ? 'not-applicable' : statusFor(dim, relevant || items.length > 0, items, strengths);
    return {
      id: dim.id,
      label: dim.label,
      description: dim.description,
      relevant: status !== 'not-applicable',
      status: status,
      statusLabel: D.STATUS[status].label,
      explanation: explanation(dim, status, items),
      strengths: strengths,
      problems: items.filter(function (i) { return !i.missing; }),
      missingEssential: items.filter(function (i) { return i.missing && i.severity === 'high'; }),
      missingOptional: items.filter(function (i) { return i.missing && i.severity !== 'high'; }),
      suggestions: unique(items.map(function (i) { return i.suggestion; })),
      rulesChecked: appliedRuleIds
    };
  }

  /** Completeness also reports how many essential details are missing anywhere (by reference). */
  function finishCompleteness(dims, ctx) {
    const completeness = dims.filter(function (d) { return d.id === 'completeness'; })[0];
    const elsewhere = [];
    dims.forEach(function (d) {
      if (d.id === 'completeness') return;
      d.missingEssential.forEach(function (i) { elsewhere.push({ dimension: d.id, label: d.label, missing: i.missing, ruleId: i.ruleId }); });
    });
    completeness.essentialGapsElsewhere = elsewhere;
    if (ctx.features.isEmpty) return;
    const total = completeness.missingEssential.length + elsewhere.length;
    if (total === 0 && completeness.problems.length === 0) {
      completeness.status = 'strong';
      completeness.strengths = [{ text: 'Includes everything essential for this task.', evidence: ctx.category.primary === 'other' ? null : [ctx.category.label], source: 'user' }];
      completeness.explanation = 'Everything essential for this task is included.';
    } else if (total > 0) {
      completeness.status = 'weak';
      completeness.explanation = total === 1
        ? 'One essential detail is missing: ' + (completeness.missingEssential.concat(elsewhere)[0].missing) + '.'
        : total + ' essential details are missing: ' + completeness.missingEssential.concat(elsewhere).map(function (x) { return x.missing; }).join(', ') + '.';
    }
    completeness.statusLabel = D.STATUS[completeness.status].label;
    completeness.relevant = true;
  }

  function overall(dims, ctx) {
    if (ctx.features.isEmpty) return { status: 'empty', label: 'Empty prompt', text: 'Enter a prompt to analyse.' };
    const all = [];
    dims.forEach(function (d) { all.push.apply(all, d.problems.concat(d.missingEssential, d.missingOptional)); });
    const high = all.filter(function (i) { return i.severity === 'high'; }).length;
    const medium = all.filter(function (i) { return i.severity === 'medium'; }).length;
    if (high) return { status: 'incomplete', label: 'Missing essential information', text: 'Add the essential details below before using this prompt.' };
    if (medium) return { status: 'improvable', label: 'Good start, can be improved', text: 'The prompt works, but the recommended details below would make the answer more useful.' };
    if (all.length) return { status: 'good', label: 'Good prompt', text: 'The prompt is clear. The optional details below could refine the answer.' };
    return { status: 'well-defined', label: 'Well-written prompt', text: 'The prompt is clear and complete for this task.' };
  }

  /**
   * @param {{userPrompt: string, systemPrompt?: string}|string} input
   * @param {{category?: string|object}} [options] category override (testing)
   */
  function analyze(input, options) {
    const userPrompt = typeof input === 'string' ? input : (input && input.userPrompt) || '';
    const systemPrompt = (input && typeof input === 'object' && input.systemPrompt) || '';
    const ctx = context.build({ userPrompt: userPrompt, systemPrompt: systemPrompt }, options);
    const evaluation = engine.evaluate(rules.registry, ctx);

    const findingsByDim = {};
    const appliedByDim = {};
    D.IDS.forEach(function (id) { findingsByDim[id] = []; appliedByDim[id] = []; });
    evaluation.findings.forEach(function (f) { findingsByDim[f.dimension].push(f); });
    evaluation.applied.forEach(function (id) {
      const rule = rules.registry.get(id);
      appliedByDim[rule.dimension].push(id);
    });

    const isEmpty = ctx.features.isEmpty;
    const dimensions = D.LIST.map(function (dim) {
      return analyzeDimension(dim, ctx, findingsByDim[dim.id], appliedByDim[dim.id], isEmpty, evaluation.findings);
    });
    finishCompleteness(dimensions, ctx);

    const collect = function (key) {
      const out = [];
      dimensions.forEach(function (d) { out.push.apply(out, d[key]); });
      return out;
    };
    const bySeverity = function (a, b) { return engine.SEVERITIES[b.severity] - engine.SEVERITIES[a.severity]; };
    const problems = collect('problems').sort(bySeverity);
    const missingEssential = collect('missingEssential');
    const missingOptional = collect('missingOptional').sort(bySeverity);

    return {
      schemaVersion: SCHEMA_VERSION,
      input: { userPrompt: userPrompt, systemPrompt: systemPrompt },
      language: ctx.language,
      category: {
        primary: ctx.category.primary,
        label: ctx.category.label,
        secondary: ctx.category.secondary,
        isMixed: ctx.category.isMixed,
        confidence: ctx.category.confidence,
        confidenceLevel: ctx.category.confidenceLevel
      },
      overall: overall(dimensions, ctx),
      dimensions: dimensions,
      summary: {
        strengths: collect('strengths').map(function (s) { return s.text; }),
        problems: problems,
        missingEssential: missingEssential,
        missingOptional: missingOptional,
        suggestions: unique(missingEssential.concat(problems, missingOptional).map(function (i) { return i.suggestion; })),
        relevantDimensions: dimensions.filter(function (d) { return d.relevant; }).map(function (d) { return d.id; })
      },
      meta: {
        rulesApplied: evaluation.applied.length,
        rulesSuppressed: evaluation.suppressed,
        usesSystemPrompt: Boolean(systemPrompt.trim())
      }
    };
  }

  return { analyze: analyze, SCHEMA_VERSION: SCHEMA_VERSION };
});
