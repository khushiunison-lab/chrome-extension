#!/usr/bin/env python3
"""Static checks for the PromptCraft extension.

1. manifest.json is valid Manifest V3 and every referenced file exists.
2. The engine script list is identical in src/engine-files.json, popup.html
   and (once added) the manifest content_scripts and panel.
3. Offline guarantee: no network APIs, remote URLs or AI-provider references
   anywhere in the shipped source. tests/release/test_validate.py tests these checks.
4. The files in use are exactly the ones in scripts/release_files.py, which package.py ships.

The scan reads text, it does not run code. It finds unsafe code that is written plainly and some common
disguises. ARCHITECTURE.md ("What the release scan cannot see") lists what a person has to review.

Usage: python3 scripts/validate.py
package.py also runs it as "validate.py --staged <folder>" on the copied files, with their expected
checksums on standard input, so the files that are checked are the ones that go into the zip.
"""
import hashlib
import json
import os
import re
import sys
from html.parser import HTMLParser

sys.dont_write_bytecode = True
import release_files  # noqa: E402  (next to this file)

PROJECT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROOT = PROJECT
expected = None     # {file: checksum} of the copied files
if len(sys.argv) == 3 and sys.argv[1] == '--staged':
    ROOT = os.path.abspath(sys.argv[2])
    expected = json.load(sys.stdin)
elif len(sys.argv) > 1:
    sys.exit('validate: unknown option %s' % sys.argv[1])
errors = []
contents = {}


def rel(*parts):
    return os.path.join(ROOT, *parts)


def check(cond, msg):
    if not cond and msg not in errors:
        errors.append(msg)
    return cond


def read(path):
    """The text of a file. Each file is read once, so every check sees the same contents."""
    path = os.path.normpath(path)
    if path not in contents:
        with open(path, 'rb') as fh:
            contents[path] = fh.read()
        if expected is not None:
            name = os.path.relpath(path, ROOT)
            check(hashlib.sha256(contents[path]).hexdigest() == expected.get(name), 'copied file changed: %s' % name)
    return contents[path]


def read_text(path):
    return read(path).decode('utf-8').replace('\r\n', '\n').replace('\r', '\n')


# --- 1. manifest -----------------------------------------------------------
manifest = json.loads(read_text(rel('manifest.json')))

check(manifest.get('manifest_version') == 3, 'manifest_version must be 3')
for key in ('name', 'version', 'description', 'action', 'icons'):
    check(key in manifest, 'manifest missing "%s"' % key)
# The version becomes a folder and file name in dist/.
check(release_files.valid_version(manifest.get('version')), 'manifest version must be two to four numbers with dots, such as 1.0.0, found %r' % (manifest.get('version'),))

referenced = list(manifest.get('icons', {}).values())
action = manifest.get('action', {})
referenced += list(action.get('default_icon', {}).values())
if action.get('default_popup'):
    referenced.append(action['default_popup'])
for cs in manifest.get('content_scripts', []):
    referenced += cs.get('js', []) + cs.get('css', [])
for war in manifest.get('web_accessible_resources', []):
    referenced += war.get('resources', [])
if manifest.get('side_panel', {}).get('default_path'):
    referenced.append(manifest['side_panel']['default_path'])
if manifest.get('background', {}).get('service_worker'):
    referenced.append(manifest['background']['service_worker'])
for path in referenced:
    check(os.path.isfile(rel(path)), 'manifest references missing file: %s' % path)
    check(os.path.realpath(rel(path)).startswith(os.path.realpath(ROOT) + os.sep), 'manifest references a file outside the project: %s' % path)
for cs in manifest.get('content_scripts', []):
    for path in cs.get('js', []):
        check(path.endswith('.js') or path.endswith('.mjs'), 'content script must be a .js file: %s' % path)

# Only the keys in use are approved. Any other key can add a capability (background scripts, page-world or
# all-frame injection, another update server, ...), so it must be reviewed and added here first.
APPROVED_KEYS = {'manifest_version', 'name', 'short_name', 'version', 'description', 'icons', 'action', 'content_scripts', 'permissions', 'content_security_policy'}
CHECKED_BELOW = {'host_permissions', 'optional_host_permissions', 'optional_permissions', 'web_accessible_resources', 'externally_connectable'}
for key in manifest:
    check(key in APPROVED_KEYS | CHECKED_BELOW, 'manifest key "%s" is not approved' % key)
for cs in manifest.get('content_scripts', []):
    for key in cs:
        check(key in {'matches', 'js', 'run_at'}, 'content script key "%s" is not approved' % key)

# The only website access that is approved: the content script on ChatGPT. A new site
# must be approved and added here first, together with its tests in tests/release/.
ALLOWED_HOSTS = {'https://chatgpt.com/*', 'https://chat.openai.com/*'}
hosts = set()
for cs in manifest.get('content_scripts', []):
    hosts |= set(cs.get('matches', []))
check(hosts <= ALLOWED_HOSTS, 'unexpected host access: %s' % sorted(hosts - ALLOWED_HOSTS))
# Host permissions would add cross-site access beyond the content script. None is approved, not even for ChatGPT.
for key in ('host_permissions', 'optional_host_permissions'):
    check(not manifest.get(key), 'unexpected host access: %s must be absent or empty, found %s' % (key, manifest.get(key)))

# Every API permission must be listed here with the reason it is needed.
# The extension currently needs none: the popup works with the toolbar action
# alone, and copying uses the Clipboard API (with an execCommand fallback),
# which Chrome allows in an extension page after a click without a permission.
PERMISSION_REASONS = {}
for perm in manifest.get('permissions', []) + manifest.get('optional_permissions', []):
    check(perm in PERMISSION_REASONS, 'permission "%s" has no documented reason in validate.py' % perm)

csp = manifest.get('content_security_policy', {}).get('extension_pages', '')
check("connect-src 'none'" in csp, "extension_pages CSP must include connect-src 'none'")
check("default-src 'none'" in csp, "extension_pages CSP must start from default-src 'none'")
check(not re.search(r"unsafe-|\*|https?:|data:|blob:", csp), 'extension_pages CSP must not allow unsafe-*, wildcards or remote sources')
# The popup's whole policy is fixed, not only the parts above. A browser uses the first of two equal directives.
APPROVED_POLICY = {
    'default-src': "'none'", 'script-src': "'self'", 'style-src': "'self'", 'img-src': "'self'", 'object-src': "'none'", 'connect-src': "'none'",
    'base-uri': "'none'", 'form-action': "'none'", 'frame-ancestors': "'none'",
}
directives = [d.split(None, 1) for d in csp.split(';') if d.strip()]
policy = {d[0]: ' '.join(d[1:]).strip() for d in directives}
check(policy == APPROVED_POLICY and len(directives) == len(policy), 'security policy of extension_pages differs from the approved one')
check(set(manifest.get('content_security_policy', {})) <= {'extension_pages'}, 'security policy may only be set for extension_pages')
for key in ('web_accessible_resources', 'externally_connectable'):
    check(key not in manifest, 'manifest must not declare %s (the extension exposes nothing to websites)' % key)

# --- 2. engine script order ------------------------------------------------
# This list does not ship, so it is always the project's own.
with open(os.path.join(PROJECT, 'src', 'engine-files.json'), encoding='utf-8') as fh:
    engine = json.load(fh)
for path in engine:
    check(os.path.isfile(rel(path)), 'engine file missing: %s' % path)


def html_engine_scripts(html_path):
    html = read_text(html_path)
    block = re.search(r'<!-- engine:start.*?-->(.*?)<!-- engine:end -->', html, re.S)
    if not check(block is not None, '%s has no engine:start/engine:end block' % html_path):
        return []
    base = os.path.dirname(html_path)
    srcs = re.findall(r'<script src="([^"]+)"', block.group(1))
    return [os.path.relpath(os.path.normpath(os.path.join(base, s)), ROOT) for s in srcs]


for page in ('src/popup/popup.html', 'src/panel/panel.html'):
    if os.path.isfile(rel(page)):
        found = html_engine_scripts(rel(page))
        check(found == engine, '%s engine scripts %s != engine-files.json %s' % (page, found, engine))

for cs in manifest.get('content_scripts', []):
    js = cs.get('js', [])
    check(js[:len(engine)] == engine, 'content_scripts must start with engine-files.json in order')

# --- 3. offline / no-AI-service guarantee ----------------------------------
FORBIDDEN = [
    (r'\bfetch\s*\(', 'fetch()'),
    (r'XMLHttpRequest', 'XMLHttpRequest'),
    (r'\bWebSocket\b', 'WebSocket'),
    (r'\bEventSource\b', 'EventSource'),
    (r'sendBeacon', 'navigator.sendBeacon'),
    (r'\bimportScripts\s*\(', 'importScripts()'),
    (r'\beval\s*\(', 'eval()'),
    (r'new\s+Function\s*\(', 'new Function()'),
    (r'(?i)api[_-]?key', 'API key reference'),
    (r'(?i)\b(groq|openai\.com|api\.anthropic|generativelanguage|gemini\.googleapis)', 'AI provider endpoint'),
    (r'(?i)https?://(?!www\.w3\.org/)', 'remote URL'),
    # import( with any spaces, line breaks or comments in between. Classic scripts need no import at all.
    (r'\bimport(?:\s|/\*[\s\S]*?\*/|//[^\n]*\n)*\(', 'dynamic import()'),
    (r'(?i)\bwss?://', 'WebSocket URL'),
    # Case-sensitive: "Shortcut" is not WebRTC.
    (r'\b(?:webkit|moz)?RTC[A-Z]\w*|(?i:getUserMedia|getDisplayMedia)\b', 'WebRTC'),
]


class Unreadable(Exception):
    """The reader below lost track of the code. The file is then refused, never skipped."""


def views(js):
    """Two copies of a script with every line in place:
    code  without comments and without the contents of strings, templates and regular expressions,
    text  without comments only.
    So "never use eval" in a comment or a message is not code, but `${eval}` inside a template is."""
    code, text = list(js), list(js)
    n = len(js)

    def blank(view, a, b):
        for k in range(a, min(b, n)):
            if view[k] != '\n':
                view[k] = ' '

    def at(pos):
        return 'line %d' % (js.count('\n', 0, pos) + 1)

    def quoted(i):
        q, j = js[i], i + 1
        while j < n and js[j] != q:
            if js[j] == '\n':
                break
            j += 2 if js[j] == '\\' else 1
        if j >= n or js[j] != q:
            raise Unreadable('unclosed string, ' + at(i))
        blank(code, i + 1, j)
        return j + 1

    def regex(i):
        j, in_class = i + 1, False
        while j < n and js[j] != '\n' and (js[j] != '/' or in_class):
            in_class = js[j] == '[' or (in_class and js[j] != ']')
            j += 2 if js[j] == '\\' else 1
        if j >= n or js[j] != '/':
            raise Unreadable('unclosed regular expression, ' + at(i))
        blank(code, i + 1, j)
        return j + 1

    def template(i):
        j = start = i + 1
        while j < n and js[j] != '`':
            if js[j] == '\\':
                j += 2
            elif js.startswith('${', j):
                blank(code, start, j)
                j = start = script(j + 2, True)
            else:
                j += 1
        if j >= n:
            raise Unreadable('unclosed template, ' + at(i))
        blank(code, start, j)
        return j + 1

    def starts_regex(i):
        """A slash after a value divides; anywhere else it starts a regular expression."""
        before = ''.join(code[max(0, i - 200):i]).rstrip()
        word = re.search(r'(\.\s*)?([\w$]+)$', before)
        if word and word.group(2) in ('of', 'await', 'yield') and not word.group(1) or before.endswith(('}', '++', '--')):
            raise Unreadable('a slash that could be a division or a regular expression, ' + at(i))
        if word:
            return not word.group(1) and word.group(2) in ('return', 'typeof', 'case', 'in', 'delete', 'void', 'throw', 'new', 'else', 'do')
        if before.endswith(')'):
            return after_condition[0]     # "if (a) /x/.test(b)" against "(a + b) / 2"
        return not before or before[-1] not in ']"\'`/'

    after_condition = [False]
    brackets = []

    def script(i, inside_template):
        depth = 0
        while i < n:
            c = js[i]
            if js.startswith('//', i):
                end = js.find('\n', i)
                end = n if end < 0 else end
            elif js.startswith('/*', i):
                end = js.find('*/', i + 2) + 2
                if end < 2:
                    raise Unreadable('unclosed comment, ' + at(i))
            else:
                if js.startswith('<!--', i) or (js.startswith('-->', i) and not js[js.rfind('\n', 0, i) + 1:i].strip()):
                    raise Unreadable('HTML-style comment, ' + at(i))
                if c == '(':
                    brackets.append(bool(re.search(r'(?<![\w$.])(?:if|while|for|with)\s*$', ''.join(code[max(0, i - 200):i]))))
                elif c == ')':
                    after_condition[0] = brackets.pop() if brackets else False
                if c in '"\'':
                    i = quoted(i)
                elif c == '`':
                    i = template(i)
                elif c == '/' and starts_regex(i):
                    i = regex(i)
                else:
                    depth += (c == '{') - (c == '}')
                    i += 1
                    if inside_template and depth < 0:
                        return i
                continue
            blank(code, i, end)
            blank(text, i, end)
            i = end
        if inside_template:
            raise Unreadable('unclosed template')
        return i

    if re.search('[\u2028\u2029]', js):
        raise Unreadable('a line break character that editors do not show')
    script(0, False)
    return ''.join(code), ''.join(text)


# Names that reach the network, run text as code or write text as HTML. In code any mention counts, because
# `const f = fetch` is enough to call it later.
HTML_NAMES = r'innerHTML|outerHTML|insertAdjacentHTML|setHTML|setHTMLUnsafe|parseHTMLUnsafe|createContextualFragment|DOMParser|srcdoc'
NAMES = [
    (r'fetch(?:Later)?', 'fetch()'),
    (r'WebTransport|WebSocketStream', 'WebTransport'),
    (r'Worker|SharedWorker|serviceWorker|Worklet', 'worker'),
    (r'Image|Audio', 'image or media object'),
    (r'eval|execScript', 'eval()'),
    (r'Function', 'Function constructor'),
    (HTML_NAMES, 'HTML written from text'),
    (r'postMessage|sendMessage|sendNativeMessage|connectNative|BroadcastChannel|MessageChannel', 'message to another page or script'),
    (r'setAttributeNode(?:NS)?|setNamedItem(?:NS)?|createAttribute(?:NS)?', 'attribute set as a node'),
    (r'Reflect|defineProperty|defineProperties|__defineSetter__|__lookupSetter__', 'property set or read indirectly'),
    (r'cookieStore', 'cookies'),
    (r'requestSubmit', 'form sent from code'),
    (r'MouseEvent|PointerEvent', 'click made from code'),
    (r'insertRule|addRule|cssText', 'stylesheet rule written from code'),
    (r'defaultView|contentWindow|contentDocument', 'window reached through another object'),
]
ADDRESS = r'(?:src|srcset|srcObject|href|xlink:href|action|formAction|formaction|poster|ping)'
GLOBAL = r'(?:window|self|globalThis|document|navigator|frames)'
IN_CODE = [(r'(?<![\w$])(?:%s)(?![\w$])' % names, label) for names, label in NAMES] + [
    (r'\.\s*constructor\b', 'Function constructor'),
    (r'\.\s*%s\s*(?:[+&|?]{1,2})?=(?![=>])' % ADDRESS, 'resource or link address set from code'),
    (r'(?<![\w$])document\s*(?:\?\.|\.)\s*write(?:ln)?\b', 'HTML written from text'),
    (r'(?<![\w$])location\s*(?:=(?!=)|\.\s*(?:(?:assign|replace)\b|(?:href|host|hostname|pathname|search|protocol)\s*=(?!=)))', 'navigation'),
    (r'(?<![\w$.])(?:window|self|globalThis)\s*(?:\?\.|\.)\s*open\b', 'navigation'),
    # window[OWN_HOST], with a constant in capitals, is how the content script keeps its own entry.
    (r'(?<![\w$.])%s\s*(?:\?\.\s*)?\[(?!\s*[A-Z][A-Z0-9_]*\s*\])' % GLOBAL, 'computed access to a global object'),
    (r'\\u', 'escaped name'),
    # open() without "window.". A function or method called open is fine, a plain call is not.
    (r'(?<![\w$.])(?<!\bfunction )open\s*(?:(?:\?\.\s*)?\(|(?:\?\.|\.)\s*(?:call|apply|bind)\b|\)\s*\()', 'navigation'),
    (r'(?<![\w$.])(?:top|parent|opener)\s*(?:\?\.|\.)\s*(?:open|location)\b', 'navigation'),
    # Any use of the page address object, except a property that is called location ("{ location: x }").
    (r'(?<![\w$.])location(?![\w$]|\s*:)|(?<![\w$])(?:window|self|globalThis|document)\s*(?:\?\.|\.)\s*location\b', 'navigation'),
    (r'(?<!\bObject)(?:\?\.|\.)\s*assign\b', 'navigation'),
    (r'\.\s*submit\b', 'form sent from code'),
    (r'\.\s*click\b', 'click made from code'),
    (r'\.\s*cookie\b', 'cookies'),
    # The results panel has its own state.readText, which reads the ChatGPT message box.
    (r'(?<!\bstate)(?:\?\.|\.)\s*readText\b', 'clipboard read'),
    (r'(?<![\w$])clipboard(?![\w$]|\s*(?:&&|\.\s*writeText\b))', 'clipboard read'),
    # The only extension API in use: asking whether the extension is still there, and finding the popup window.
    (r'(?<![\w$.])chrome(?![\w$]|\s*(?:!==|\.\s*runtime\s*(?:&&|\.\s*id\b)|\.\s*extension\s*(?:&&|\.\s*getViews\b)))', 'extension API that is not approved'),
    (r'(?<![\w$.])browser\s*(?:\?\.|\.|\[)|(?<![\w$])(?:window|self|globalThis)\s*(?:\?\.|\.)\s*(?:chrome|browser)\b', 'extension API that is not approved'),
    # A second name for a global object would hide what is done with it.
    (r'(?m)(?<![=!<>])=\s*(?:%s|chrome)\s*(?:[;,)}\]]|$)' % GLOBAL[3:-1], 'global object under another name'),
    (r'Object\s*\.\s*assign\s*\([^;]*?[{,]\s*%s\s*[:,}]' % ADDRESS, 'resource or link address set from code'),
    (r'\breplaceSync\b(?!\s*\(\s*[A-Z][A-Z0-9_]*\s*\))', 'stylesheet rule written from code'),
]
# Style sheets written in a script: the same rule for escapes as in css_view.
IN_PAGE_TEXT = [(r'(?<!content: ")\\\\[0-9a-fA-F]', 'stylesheet with an escape outside a content text')]
# Only for scripts that use the page ("document"). The rule engine fills its own tables by name, which is harmless.
IN_PAGE_CODE = [
    (r'[\w$)\]](?<!\bconst)(?<!\blet)(?<!\bvar)(?<!\bwindow)\s*(?:\?\.\s*)?\[(?:[^\[\]]|\[[^\[\]]*\])*\]\s*(?:<<|>>>?|\*\*|&&|\|\||\?\?|[-+*/%&|^])?=(?![=>])', 'property set by a computed name'),
    (r'Object\s*(?:\?\.|\.)\s*(?:assign|setPrototypeOf)\b', 'property set by a computed name'),
]
# Checks that need the text of strings.
IN_TEXT = [(r'\[\s*(["\'`])(?:%s)\1\s*\]\s*(?:\(|\?\.|\.|=(?!=))' % names, label) for names, label in NAMES] + [
    (r'\[\s*(["\'`])constructor\1\s*\]', 'Function constructor'),
    (r'\[\s*(["\'`])%s\1\s*\]\s*(?:[+&|?]{1,2})?=(?!=)' % ADDRESS, 'resource or link address set from code'),
    (r'\bsetAttribute(?:NS)?\s*\(\s*(?:[^,()"\'`]+,\s*)?(["\'`])(?:%s|srcdoc|on\w+)\1\s*,' % ADDRESS, 'resource or link address set from code'),
    (r'\bsetAttribute\s*\(\s*(?!["\'])', 'resource or link address set from code'),
    (r'["\'`]//[\w-]+(?:\.[\w-]+)+', 'address without a scheme'),
    (r'\bset(?:Timeout|Interval)\s*\(\s*["\'`]', 'timer with a code string'),
    (r'(["\'`])insertHTML\1', 'HTML written from text'),
    (r'\b(?:createElement|createElementNS|node)\s*\((?:[^()"\'`]+,\s*)?\s*(["\'`])(?:script|iframe|frame|object|embed|img|image|link|base|form|meta|audio|video|source|use)\1',
     'script, frame or resource element'),
    # Styles in a string can load a picture or another stylesheet.
    (r'(?i)@import\b', 'stylesheet import'),
    (r'(?i)\b(?:url|image-set)\((?!\s*\))', 'stylesheet address in code'),
    (r'(["\'`])(?:%s)\1' % HTML_NAMES, 'HTML written from text'),
    (r'[\w$)\]]\[\s*(["\'`])(?:open|assign|submit|click|cookie|clipboard|location|setAttribute)\1\s*\]', 'unsafe member by its quoted name'),
    (r'[\w$)\]]\[\s*(["\'`])[^"\'`\n]*\1\s*(?:\+|\.\s*concat\b)', 'name put together from pieces'),
    (r'\bEvent\s*\(\s*(["\'`])(?:click|submit)\1', 'click made from code'),
    (r'\bexecCommand\b(?!\s*\(\s*(["\'])(?:copy|insertText)\1)', 'editing command that is not approved'),
    (r'\bgetOwnPropertyDescriptors?\b(?!\(HTMLTextAreaElement\.prototype, \'value\'\))', 'property set or read indirectly'),
]
IN_CSS = [(r'(?i)@import\b', 'stylesheet import'), (r'(?i)\burl\(\s*["\']?\s*(?://|\\|[a-z][a-z+.-]*:)', 'stylesheet with a remote address'),
          (r'(?i)\b(?:image-set|src)\(', 'stylesheet with a remote address'),
          (r'\\', 'stylesheet with an escape outside a content text')]
# A comment, an address without quotes, or a string (with "content:" in front of it, if it is the text of a symbol).
CSS_PART = re.compile(r'''/\*.*?(?:\*/|\Z)|\burl\(\s*[^"'\s)][^)]*\)|((?<![\w-])content\s*:\s*)?(?:"(?:[^"\\\n]|\\[^\n])*"|'(?:[^'\\\n]|\\[^\n])*')''', re.S | re.I)


def css_view(css):
    """A style sheet without comments and without the texts of content: "...", with every line in place.
    Such a text is only shown, so it may hold an escape like "\\2713". Anywhere else an escape can hide url( or @import."""
    def part(m):
        return re.sub(r'[^\n]', ' ', m.group()) if m.group().startswith('/*') or m.group(1) else m.group()
    return CSS_PART.sub(part, css)


PAGE_ADDRESS = {'src', 'srcset', 'href', 'xlink:href', 'action', 'formaction', 'data', 'poster', 'ping', 'background', 'manifest'}


def report(label, path, line):
    check(False, 'offline check: %s in %s:%d' % (label, os.path.relpath(path, ROOT), line))


def scan(patterns, text, path):
    for pattern, label in patterns:
        for m in re.finditer(pattern, text):
            report(label, path, text.count('\n', 0, m.start()) + 1)


PLAIN_COMMENT = r'<!--(?!-?>)(?:(?!--)[\s\S])*-->'
TEXT_ONLY = ('title', 'textarea', 'xmp', 'noembed', 'noframes', 'noscript', 'plaintext')


class PageCheck(HTMLParser):
    """Markup as a browser reads it: any quoting, capitals and character references. Comments and text are ignored.
    Python and browsers disagree about where unusual comments end, so only the plain form is allowed."""

    def __init__(self, path, html):
        super().__init__(convert_charrefs=True)
        self.path = path
        self.files = []
        self.text_only = None
        rest = re.sub(PLAIN_COMMENT, lambda m: re.sub(r'[^\n]', ' ', m.group()), html)
        for m in re.finditer(r'<!--|--!?>', rest):
            self.unclear(rest.count('\n', 0, m.start()) + 1)
        self.feed(html)
        self.close()

    def unclear(self, line=None):
        report('unusual comment or declaration', self.path, line or self.getpos()[0])

    def handle_comment(self, data):
        if self.text_only:      # A browser shows this as text and may end it earlier.
            self.unclear()

    def handle_decl(self, decl):
        if decl.lower() != 'doctype html':
            self.unclear()

    def unknown_decl(self, data):
        self.unclear()

    def handle_pi(self, data):
        self.unclear()

    def handle_endtag(self, tag):
        if tag == self.text_only:
            self.text_only = None

    def handle_starttag(self, tag, attrs):
        line = self.getpos()[0]
        if tag in TEXT_ONLY and not self.text_only:
            self.text_only = tag
        names = dict(attrs)
        if tag in ('iframe', 'frame', 'frameset', 'object', 'embed', 'applet', 'base', 'portal', 'style'):
            report('<%s> is not approved' % tag, self.path, line)
        if tag == 'script' and not names.get('src'):
            report('inline script', self.path, line)
        if tag == 'meta' and 'http-equiv' in names:
            report('<meta http-equiv> is not approved', self.path, line)
        for name, value in attrs:
            if name.startswith('on') or name == 'srcdoc':
                report('event handler or srcdoc attribute', self.path, line)
            if name in PAGE_ADDRESS and not re.match(r'#[\w-]*$', value or ''):
                self.local_file(tag, name, value or '', line)

    def local_file(self, tag, name, value, line):
        target = os.path.normpath(os.path.join(os.path.dirname(self.path), value))
        inside = os.path.realpath(target).startswith(os.path.realpath(ROOT) + os.sep)
        if not re.match(r'[\w.-][\w./-]*$', value) or not inside or not os.path.isfile(target):
            report('%s="%s" is not a local file' % (name, value), self.path, line)
            return
        self.files.append(target)
        # One way of writing addresses keeps the page easy to review.
        if '%s="%s"' % (name, value) not in self.get_starttag_text():
            report('%s="%s" must be written with double quotes' % (name, value), self.path, line)
        if tag == 'script' and not value.endswith(('.js', '.mjs')):
            report('script "%s" must be a .js file' % value, self.path, line)


SCANNED_TYPES = ('.js', '.mjs', '.cjs', '.html', '.htm', '.css', '.json')
to_scan = {os.path.join(dirpath, name) for dirpath, _, files in os.walk(rel('src')) for name in files}
# Everything else that ships: files named by the manifest or by a page, wherever they are.
to_scan |= {os.path.normpath(rel(path)) for path in referenced}
in_use = {'manifest.json'} | set(referenced)
for page in [p for p in to_scan if p.endswith(('.html', '.htm')) and os.path.isfile(p)]:
    page_files = PageCheck(page, read_text(page)).files
    to_scan.update(page_files)
    in_use.update(os.path.relpath(path, ROOT) for path in page_files)
scanned = 0
for path in sorted(to_scan):
    if not path.endswith(SCANNED_TYPES) or not os.path.isfile(path):
        continue
    text = read_text(path)
    scanned += 1
    for pattern, label in FORBIDDEN:
        for m in re.finditer(pattern, text):
            report(label, path, text.count('\n', 0, m.start()) + 1)
    if path.endswith(('.js', '.mjs', '.cjs')):
        try:
            code, strings = views(text)
        except Unreadable as problem:
            report('script cannot be read (%s)' % problem, path, 1)
        else:
            scan(IN_CODE, code, path)
            if re.search(r'(?<![\w$.])document(?![\w$])', code):
                scan(IN_PAGE_CODE, code, path)
                scan(IN_PAGE_TEXT, strings, path)
            scan(IN_TEXT, strings, path)
    elif path.endswith('.css'):
        scan(IN_CSS, css_view(text), path)

# --- 4. release files --------------------------------------------------------
for problem in release_files.problems(ROOT):
    check(False, problem)
for path in sorted(in_use - set(release_files.FILES)):
    check(False, 'release list: %s is used but is not in scripts/release_files.py' % path)
for path in sorted(set(release_files.FILES) - in_use):
    check(False, 'release list: %s is listed but nothing uses it' % path)
if expected is not None:
    present = {os.path.relpath(os.path.join(folder, name), ROOT) for folder, _, names in os.walk(ROOT) for name in names}
    for path in sorted(present ^ set(release_files.FILES)):
        check(False, 'copied files: unexpected or missing: %s' % path)
    for path in sorted(present):
        if not os.path.islink(rel(path)):
            read(rel(path))     # also checks the checksum of files that are not scanned, such as icons

# --- report ------------------------------------------------------------------
print('validate: manifest OK' if not any(e.startswith('manifest') for e in errors) else 'validate: manifest problems')
print('validate: %d engine files, %d source files scanned for network/AI usage' % (len(engine), scanned))
if errors:
    for e in errors:
        print('  ERROR ' + e)
    sys.exit(1)
print('validate: all static checks passed')
