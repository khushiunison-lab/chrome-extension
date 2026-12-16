describe('core/language detection', function () {
  const lang = PromptCraft.require('language');
  const cases = [
    ['Explain machine learning.', 'en', false],
    ['What is the capital of France?', 'en', false],
    ['मशीन लर्निंग समझाइए', 'hi', false],
    ['भारत की राजधानी क्या है?', 'hi', false],
    ['મશીન લર્નિંગ સમજાવો', 'gu', false],
    ['ગુજરાતની રાજધાની કઈ છે?', 'gu', false],
    ['Python में calculator बनाओ', 'hi', true],
    // romanized Hindi/Gujarati with embedded English terms but no English grammar: one language
    ['Python ma calculator banavo ane mane samjavo', 'gu-Latn', false],
    ['mujhe machine learning samjhao', 'hi-Latn', false],
    // romanized Hindi with English grammar words: mixed
    ['please mujhe machine learning ke baare mein explain karo', 'hi-Latn', true],
    ['mane ek varta lakhi aapo', 'gu-Latn', false],
    ['kya aap mujhe batao ki ye kaise kaam karta hai', 'hi-Latn', false],
    ['Write an essay ane તેને ગુજરાતીમાં લખો', 'gu', true]
  ];

  cases.forEach(function (c) {
    it('detects ' + c[1] + (c[2] ? ' (mixed)' : '') + ': "' + c[0] + '"', function () {
      const r = lang.detect(c[0]);
      expect(r.primary).toBe(c[1]);
      expect(r.isMixed).toBe(c[2]);
    });
  });

  it('marks romanized Hindi/Gujarati as romanized', function () {
    expect(lang.detect('mujhe machine learning samjhao').romanized).toBe(true);
    expect(lang.detect('Explain machine learning').romanized).toBe(false);
  });

  it('does not treat English words that look like Hindi as Hinglish', function () {
    // "hai" / "ma" are not in plain English prompts; common English words never trigger romanized detection
    expect(lang.detect('Write a function to sort a list in ascending order').primary).toBe('en');
    expect(lang.detect('Plan a trip to Goa with my mother').primary).toBe('en');
  });

  it('returns unknown for empty or numeric-only input', function () {
    expect(lang.detect('').primary).toBe('unknown');
    expect(lang.detect('   ').primary).toBe('unknown');
    expect(lang.detect('2 + 2').primary).toBe('unknown');
  });

  it('labels other scripts as other', function () {
    expect(lang.detect('Объясни машинное обучение').primary).toBe('other');
  });
});
