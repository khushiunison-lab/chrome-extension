"""The files of a PromptCraft release. scripts/validate.py and scripts/package.py both use this list.

A file ships only if it is named here. Nothing is added because a page, a comment or the manifest mentions it:
validate.py fails if the manifest or the popup uses a file that is not listed, or if a listed file is not used.
To ship a new file, review it and add it here.
"""
import os
import re

FILES = (
    'manifest.json',
    'icons/icon128.png',
    'icons/icon16.png',
    'icons/icon32.png',
    'icons/icon48.png',
    'src/content-scripts/chatgpt-live-score.js',
    'src/content-scripts/chatgpt-results-panel.js',
    'src/popup/popup.css',
    'src/popup/popup.html',
    'src/popup/popup.js',
    'src/popup/view-model.js',
    'src/core/namespace.js',
    'src/core/text-utils.js',
    'src/core/language.js',
    'src/rules/lexicon.js',
    'src/rules/features.js',
    'src/category-detection/categories.js',
    'src/category-detection/category-lexicon.js',
    'src/category-detection/detector.js',
    'src/rules/rule-engine.js',
    'src/rules/context.js',
    'src/rules/helpers.js',
    'src/rules/consistency.js',
    'src/rules/open-request.js',
    'src/rules/universal-rules.js',
    'src/rules/category/coding.js',
    'src/rules/category/education.js',
    'src/rules/category/writing.js',
    'src/rules/category/email.js',
    'src/rules/category/translation.js',
    'src/rules/category/summarization.js',
    'src/rules/category/research.js',
    'src/rules/category/data-analysis.js',
    'src/rules/category/business.js',
    'src/rules/category/creative-writing.js',
    'src/rules/category/mathematics.js',
    'src/rules/category/technical-documentation.js',
    'src/rules/category/planning.js',
    'src/rules/category/image-generation.js',
    'src/rules/category/general-question.js',
    'src/rules/registry.js',
    'src/analyzer/dimensions.js',
    'src/analyzer/analyzer.js',
    'src/scoring/config.js',
    'src/scoring/scorer.js',
    'src/improvement/language-pack.js',
    'src/improvement/protect.js',
    'src/improvement/kit.js',
    'src/improvement/paragraph.js',
    'src/improvement/strategies/debugging.js',
    'src/improvement/strategies/coding.js',
    'src/improvement/strategies/education.js',
    'src/improvement/strategies/general-question.js',
    'src/improvement/strategies/writing.js',
    'src/improvement/strategies/creative-writing.js',
    'src/improvement/strategies/email.js',
    'src/improvement/strategies/translation.js',
    'src/improvement/strategies/summarization.js',
    'src/improvement/strategies/research.js',
    'src/improvement/strategies/data-analysis.js',
    'src/improvement/strategies/business.js',
    'src/improvement/strategies/mathematics.js',
    'src/improvement/strategies/technical-documentation.js',
    'src/improvement/strategies/planning.js',
    'src/improvement/strategies/image-generation.js',
    'src/improvement/strategies/vague-request.js',
    'src/improvement/strategies/other.js',
    'src/improvement/strategies.js',
    'src/improvement/refiner.js',
    'src/improvement/corrections.js',
    'src/improvement/word-list.js',
    'src/improvement/corrector.js',
    'src/improvement/intent.js',
    'src/improvement/improver.js',
    'src/validity/validity.js',
    'src/validity/system-prompt.js',
    'src/validity/ai-style.js',
)

# Approved places and types. Plain names only: no "..", no backslash, no leading slash or dot.
PATH = re.compile(r'manifest\.json|icons/[\w-]+\.png|src/(?:[\w-]+/)+[\w-]+\.(?:js|html|css)', re.ASCII)
# Two to four numbers with dots and no leading zeros, as Chrome accepts them (each up to 65535).
VERSION = re.compile(r'(?:0|[1-9][0-9]{0,4})(?:\.(?:0|[1-9][0-9]{0,4})){1,3}')


def valid_version(version):
    if not isinstance(version, str) or not VERSION.fullmatch(version):
        return False
    numbers = [int(n) for n in version.split('.')]
    return max(numbers) <= 65535 and any(numbers)


def problems(root):
    """What is wrong with the listed files under root. An empty list means all are ordinary files inside it."""
    out = []
    for f in FILES:
        if not PATH.fullmatch(f):
            out.append('release list: "%s" is not an approved path' % f)
            continue
        steps = f.split('/')
        if any(os.path.islink(os.path.join(root, *steps[:i + 1])) for i in range(len(steps))):
            out.append('release list: %s is a link, or is in a linked folder' % f)
        elif not os.path.isfile(os.path.join(root, f)):
            out.append('release list: missing file: %s' % f)
    if len(set(FILES)) != len(FILES):
        out.append('release list: a file is listed twice')
    return out
