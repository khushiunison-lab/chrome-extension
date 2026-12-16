/*
 * Debugging: fixing code that already exists. Claims coding prompts that ask
 * to fix, debug or explain an error. The code and the observed problem can
 * only come from the user, so they become placeholders when missing.
 */
PromptCraft.define('improve.strategy.debugging', function (require) {
  'use strict';

  const CUES = /\b(fix|fixing|debug|debugging|bug|bugs|error|errors|exception|crash|crashes|crashing|not working|doesn'?t work|does not work|broken|traceback|not load(?:ing)?|won'?t load|doesn'?t load|not opening|won'?t open|is down|freez(?:es|ing)|keeps crashing)\b|ठीक कर|सुधार|एरर|ઠીક કર|સુધાર|એરર|\b(theek|thik|sahi) kar|\bsudhar/;

  const ITEMS = {
    en: ['Explain what is causing the problem.', 'Provide the corrected code.', 'Briefly explain what you changed and why.'],
    hi: ['बताएँ कि समस्या किस वजह से हो रही है।', 'सुधरा हुआ कोड दें।', 'संक्षेप में बताएँ कि क्या बदला और क्यों।'],
    gu: ['સમસ્યા શેના કારણે થાય છે તે જણાવો.', 'સુધારેલો કોડ આપો.', 'ટૂંકમાં જણાવો કે શું બદલ્યું અને શા માટે.'],
    'hi-Latn': ['Batao ki problem kis wajah se ho rahi hai.', 'Corrected code do.', 'Short mein batao ki kya change kiya aur kyun.'],
    'gu-Latn': ['JaNavo ke problem shena karane thay chhe.', 'Sudharelo code aapo.', 'Tunkma jaNavo ke shu badlyu ane shaa mate.']
  };

  function claim(s) {
    const coding = s.category.primary === 'coding' || (s.category.secondary || []).indexOf('coding') !== -1;
    if (!coding) return false;
    if (s.fired('CODE-SNIPPET-MISSING') || s.fired('CODE-ERROR-DETAILS')) return true;
    // "Write a function that handles errors" is a creation task, not debugging.
    const creating = /^(?:please\s+)?(?:create|write|build|make|develop|implement|generate|design|code|add)\b/.test(s.instructionPrepared);
    return !creating && s.test(CUES);
  }

  function expand(s) {
    const blocks = [];
    const covers = ['CODE-SNIPPET-MISSING', 'CODE-ERROR-DETAILS', 'U-DANGLING-REFERENCE', 'U-TOO-SHORT', 'CODE-REQUIREMENTS'];
    if (s.attachment) blocks.push(s.material('code', 'code'));
    else if (s.fired('CODE-SNIPPET-MISSING') || s.fired('U-DANGLING-REFERENCE')) blocks.push(s.material('code', 'code'));
    const preface = [];
    if (s.fired('CODE-ERROR-DETAILS')) preface.push(s.field('problem', 'problem'));
    return {
      headline: s.headline,
      preface: preface,
      label: 'please',
      items: s.tr(ITEMS),
      blocks: blocks,
      covers: covers,
      notes: ['Asked for an explanation of the cause, the corrected code and a summary of the changes.']
    };
  }

  return { id: 'debugging', label: 'Debugging', categories: [], claim: claim, expand: expand };
});
