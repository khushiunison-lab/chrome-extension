/*
 * Offline language detection for English, Hindi, Gujarati and their mixes,
 * including romanized Hindi ("Hinglish") and romanized Gujarati.
 *
 * Words are classified individually:
 *   - Devanagari script  -> hi
 *   - Gujarati script    -> gu
 *   - Latin script       -> hi-Latn / gu-Latn when it is a distinctive romanized
 *                           function word, otherwise en (if English function
 *                           words are present) or other Latin-script language.
 * The primary language is the language of the prompt's grammar: native-script
 * words win over Latin technical terms ("Python में calculator बनाओ" is Hindi).
 */
PromptCraft.define('language', function (require) {
  'use strict';
  const t = require('textUtils');

  // Only distinctive words: nothing that is also a common English word.
  const HINGLISH = new Set([
    'hai', 'hain', 'kya', 'kaise', 'kyun', 'kyu', 'kyon', 'mujhe', 'mujhko', 'humein', 'hume',
    'aap', 'aapka', 'aapko', 'tum', 'tumhe', 'karo', 'kijiye', 'kariye', 'karna', 'karke', 'karein',
    'batao', 'bataiye', 'bataye', 'samjhao', 'samjhaiye', 'samjhaye', 'samjha', 'likho', 'likhiye', 'likhe',
    'banao', 'banaiye', 'banaye', 'chahiye', 'chahta', 'chahti', 'nahi', 'nahin', 'accha', 'acha',
    'aur', 'mein', 'liye', 'wala', 'wali', 'wale', 'kuch', 'sabse', 'thoda', 'bahut', 'yeh', 'iska',
    'uska', 'isko', 'isse', 'matlab', 'kaun', 'kab', 'kahan', 'kitna', 'kitne', 'kitni', 'dijiye',
    'sakte', 'sakta', 'sakti', 'hota', 'hoti', 'hote', 'mera', 'meri', 'mere', 'tera', 'apna', 'apni',
    'kaunsa', 'kaunsi', 'kyunki', 'lekin', 'bhi', 'sirf', 'saral', 'aasan', 'asaan'
  ]);
  const GUJLISH = new Set([
    'che', 'chhe', 'shu', 'kem', 'kevi', 'kevu', 'rite', 'mane', 'tame', 'tamne', 'aapo', 'apo',
    'aapjo', 'lakho', 'lakhi', 'banavo', 'banavi', 'samjavo', 'samjavi', 'samjao', 'mate', 'maate',
    'nathi', 'ane', 'hoy', 'joie', 'joiye', 'thay', 'saru', 'ketla', 'ketlu', 'kyare', 'tamaru',
    'maru', 'maro', 'mari', 'amne', 'aapsho', 'karjo', 'kahejo', 'janavo', 'sathe', 'vishe', 'fakt'
  ]);
  const ENGLISH_FUNCTION = new Set([
    'the', 'a', 'an', 'is', 'are', 'was', 'to', 'of', 'and', 'in', 'on', 'for', 'with', 'please',
    'how', 'what', 'why', 'who', 'when', 'where', 'which', 'write', 'create', 'make', 'explain',
    'give', 'tell', 'me', 'my', 'i', 'you', 'your', 'it', 'this', 'that', 'can', 'about', 'from',
    'into', 'should', 'do', 'does', 'using', 'list', 'help', 'need', 'want', 'be', 'as', 'or'
  ]);

  const LABELS = {
    en: 'English', hi: 'Hindi', gu: 'Gujarati', 'hi-Latn': 'Hindi (romanized)',
    'gu-Latn': 'Gujarati (romanized)', other: 'Other', unknown: 'Unknown'
  };

  function scriptOf(word) {
    if (/[ऀ-ॿ]/.test(word)) return 'devanagari';
    if (/[઀-૿]/.test(word)) return 'gujarati';
    if (/[a-z]/i.test(word)) return 'latin';
    if (/^[\p{N}]+$/u.test(word)) return 'number';
    return 'other';
  }

  function detect(text) {
    const tokens = t.words(t.fold(text));
    const counts = { en: 0, hi: 0, gu: 0, 'hi-Latn': 0, 'gu-Latn': 0, latin: 0, other: 0 };
    let englishFunction = 0;

    tokens.forEach(function (w) {
      const script = scriptOf(w);
      if (script === 'devanagari') counts.hi++;
      else if (script === 'gujarati') counts.gu++;
      else if (script === 'latin') {
        if (HINGLISH.has(w)) counts['hi-Latn']++;
        else if (GUJLISH.has(w)) counts['gu-Latn']++;
        else {
          counts.latin++;
          if (ENGLISH_FUNCTION.has(w)) englishFunction++;
        }
      } else if (script === 'other') counts.other++;
    });

    // Plain Latin words count as English when English grammar words are present,
    // or when they sit next to Hindi/Gujarati *script* (loan words like "Python").
    // In romanized Hindi/Gujarati without English grammar, unknown Latin words are
    // romanized content words or embedded technical terms, not a second language.
    const native = counts.hi + counts.gu;
    const romanizedCount = counts['hi-Latn'] + counts['gu-Latn'];
    if (counts.latin > 0 && (englishFunction > 0 || native > 0)) {
      counts.en = counts.latin;
    } else if (counts.latin > 0 && romanizedCount > 0) {
      if (counts['gu-Latn'] > counts['hi-Latn']) counts['gu-Latn'] += counts.latin;
      else counts['hi-Latn'] += counts.latin;
    }

    const total = tokens.filter(function (w) { return scriptOf(w) !== 'number'; }).length;
    if (total === 0) {
      return { primary: 'unknown', label: LABELS.unknown, languages: [], isMixed: false, romanized: false, counts: counts };
    }

    let primary;
    if (counts.hi + counts.gu > 0) {
      primary = counts.gu > counts.hi ? 'gu' : 'hi';
    } else {
      const roman = counts['hi-Latn'] + counts['gu-Latn'];
      const romanShare = roman / total;
      if (roman >= 2 || (roman === 1 && romanShare >= 0.2)) {
        primary = counts['gu-Latn'] > counts['hi-Latn'] ? 'gu-Latn' : 'hi-Latn';
      } else if (counts.other > counts.latin) {
        primary = 'other';
      } else if (counts.en > 0) {
        primary = 'en';
      } else {
        primary = 'other';
      }
    }

    // A language is "present" when it supplies a meaningful share of words.
    const languages = [];
    const share = function (n) { return n / total; };
    if (counts.en > 0 && (share(counts.en) >= 0.15 || primary === 'en')) languages.push('en');
    if (counts.hi + counts['hi-Latn'] > 0 && (share(counts.hi + counts['hi-Latn']) >= 0.15 || primary === 'hi' || primary === 'hi-Latn')) languages.push('hi');
    if (counts.gu + counts['gu-Latn'] > 0 && (share(counts.gu + counts['gu-Latn']) >= 0.15 || primary === 'gu' || primary === 'gu-Latn')) languages.push('gu');
    if (primary === 'other') languages.push('other');

    const scripts = ['latin', 'devanagari', 'gujarati'].filter(function (s) {
      return tokens.some(function (w) { return scriptOf(w) === s; });
    });

    return {
      primary: primary,
      label: LABELS[primary],
      languages: languages,
      isMixed: languages.length > 1 || scripts.length > 1,
      romanized: primary === 'hi-Latn' || primary === 'gu-Latn',
      scripts: scripts,
      counts: counts
    };
  }

  return { detect: detect, LABELS: LABELS, HINGLISH: HINGLISH, GUJLISH: GUJLISH };
});
