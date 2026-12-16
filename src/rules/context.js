/*
 * Builds the read-only context every rule receives.
 * Only the user prompt is analysed as the task. The system prompt is used as
 * background: if it already sets the audience, tone, language or format, the
 * corresponding "missing" rules do not fire. Nothing here modifies either prompt.
 */
PromptCraft.define('ruleContext', function (require) {
  'use strict';
  const t = require('textUtils');
  const features = require('features');
  const language = require('language');
  const detector = require('categoryDetector');
  const categories = require('categories');

  function normalizeCategory(override) {
    const c = typeof override === 'string' ? { primary: override } : override;
    if (!c || !categories.isValid(c.primary)) throw new Error('Invalid category override: ' + JSON.stringify(override));
    const secondary = (c.secondary || []).filter(categories.isValid);
    return {
      primary: c.primary, secondary: secondary, isMixed: secondary.length > 0,
      label: categories.LABELS[c.primary], confidence: 1, confidenceLevel: 'high', scores: {}, evidence: {}
    };
  }

  /**
   * @param {{userPrompt: string, systemPrompt?: string}} input
   * @param {{category?: string|object}} [options] category override (used by tests
   *        to check rule applicability independently of detection)
   */
  function build(input, options) {
    const userPrompt = typeof input === 'string' ? input : (input && input.userPrompt) || '';
    const systemPrompt = (input && typeof input === 'object' && input.systemPrompt) || '';
    const user = features.extract(userPrompt);
    const system = systemPrompt.trim() ? features.extract(systemPrompt) : null;
    const category = options && options.category ? normalizeCategory(options.category) : detector.detect(userPrompt);

    return Object.freeze({
      text: user.text,
      prepared: user.prepared,
      systemText: system ? system.text : '',
      features: user,
      systemFeatures: system,
      language: language.detect(userPrompt),
      category: category,
      /** Feature satisfied by the user prompt or (as background) by the system prompt. */
      satisfied: function (name) {
        return Boolean(user[name] || (system && system[name]));
      },
      /** Term test on the user prompt. */
      has: function (terms) {
        return t.hasAnyTerm(user.prepared, Array.isArray(terms) ? terms : [terms]);
      },
      /** Content words of the user prompt, ignoring generic words and the given terms. */
      contentWords: function (ignore) {
        return features.contentWords(user.prepared, ignore);
      }
    });
  }

  return { build: build };
});
