#!/usr/bin/env python3
"""Regression tests for scripts/package.py (final audit finding L1 and post-fix audit findings N1, N2 and
N4 of 2026-12-16): nothing is packaged unless scripts/validate.py passes, on the project and on the copied files.

Every test works on a temporary copy of the shipped files. The project itself, including dist/, is only read.

Usage: python3 tests/release/test_package.py
"""
import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
import zipfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
CONTENT_SCRIPT = 'src/content-scripts/chatgpt-live-score.js'


class PackageTest(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.mkdtemp(prefix='pc-package-')
        self.addCleanup(shutil.rmtree, self.dir, True)
        for name in ('src', 'icons', 'scripts'):
            shutil.copytree(os.path.join(ROOT, name), os.path.join(self.dir, name))
        shutil.copy(os.path.join(ROOT, 'manifest.json'), self.dir)
        with open(self.path('manifest.json'), encoding='utf-8') as fh:
            self.name = 'promptcraft-' + json.load(fh)['version']

    def path(self, *parts):
        return os.path.join(self.dir, *parts)

    def package(self, *args, **env):
        # Started from another folder: the result must not depend on where it is run.
        r = subprocess.run([sys.executable, self.path('scripts/package.py')] + list(args), capture_output=True, text=True,
                           timeout=120, cwd=tempfile.gettempdir(), env=dict(os.environ, **env))
        return r.returncode, r.stdout + r.stderr

    def change_manifest(self, change):
        with open(os.path.join(ROOT, 'manifest.json'), encoding='utf-8') as fh:
            manifest = json.load(fh)
        change(manifest)
        with open(self.path('manifest.json'), 'w', encoding='utf-8') as fh:
            json.dump(manifest, fh)

    def append(self, name, text):
        shutil.copy(os.path.join(ROOT, name), self.path(name))
        with open(self.path(name), 'a', encoding='utf-8') as fh:
            fh.write('\n' + text + '\n')

    def dist(self):
        """Every file under dist/ with its checksum."""
        out = {}
        for folder, _, files in os.walk(self.path('dist')):
            for f in files:
                with open(os.path.join(folder, f), 'rb') as fh:
                    out[os.path.relpath(os.path.join(folder, f), self.path('dist'))] = hashlib.sha256(fh.read()).hexdigest()
        return out

    def refused(self, reason, before):
        code, out = self.package()
        self.assertNotEqual(code, 0, out)
        self.assertNotIn('Traceback', out)
        self.assertIn('validation failed, nothing was packaged', out)
        self.assertIn(reason, out)
        self.assertEqual(self.dist(), before, 'dist/ must not change')

    INVALID_MANIFESTS = (
        (lambda m: m['content_scripts'][0]['matches'].append('https://claude.ai/*'), 'https://claude.ai/*'),
        (lambda m: m['content_scripts'][0]['matches'].append('https://gemini.google.com/*'), 'https://gemini.google.com/*'),
        (lambda m: m.update(host_permissions=['<all_urls>']), 'host_permissions'),
        (lambda m: m.update(permissions=['storage']), 'permission "storage"'),
        (lambda m: m.update(background={'service_worker': 'src/popup/view-model.js'}), '"background"'),
        (lambda m: m.update(update_url='https://evil.test/u.xml'), '"update_url"'),
        (lambda m: m['content_scripts'][0].update(world='MAIN'), '"world"'),
        (lambda m: m['content_scripts'][0].update(all_frames=True), '"all_frames"'),
    )
    INVALID_CODE = (
        (CONTENT_SCRIPT, 'fetch?.(u);', 'fetch()'), (CONTENT_SCRIPT, 'new WebTransport(u);', 'WebTransport'), (CONTENT_SCRIPT, 'import("./x.js");', 'dynamic import()'),
        (CONTENT_SCRIPT, '(0,eval)("1");', 'eval()'), ('src/popup/popup.js', 'el.innerHTML = t;', 'HTML written from text'),
        ('src/popup/popup.html', '<iframe src="//evil.test"></iframe>', '<iframe>'))

    def test_valid_project_is_packaged(self):
        code, out = self.package()
        self.assertEqual(code, 0, out)
        self.assertIn('all static checks passed', out)
        files = self.dist()
        with zipfile.ZipFile(self.path('dist', self.name + '.zip')) as z:
            self.assertIsNone(z.testzip())
            names = z.namelist()
            zipped = {os.path.join(self.name, n): hashlib.sha256(z.read(n)).hexdigest() for n in names}
        self.assertIn('manifest.json', names)
        self.assertEqual(zipped, {k: v for k, v in files.items() if k != self.name + '.zip'})
        self.assertEqual(sorted(files), sorted(list(zipped) + [self.name + '.zip']), 'no leftover files')

    def test_packaging_twice_gives_the_same_zip(self):
        self.assertEqual(self.package()[0], 0)
        first = self.dist()
        self.assertEqual(self.package()[0], 0)
        self.assertEqual(self.dist(), first)

    def test_invalid_manifest_creates_nothing(self):
        for change, reason in self.INVALID_MANIFESTS:
            with self.subTest(reason=reason):
                self.change_manifest(change)
                self.refused(reason, {})
                self.assertFalse(os.path.exists(self.path('dist')))

    def test_invalid_code_creates_nothing(self):
        for name, code, reason in self.INVALID_CODE:
            with self.subTest(code=code):
                self.append(name, code)
                self.refused(reason, {})
                self.assertFalse(os.path.exists(self.path('dist')))
            shutil.copy(os.path.join(ROOT, name), self.path(name))

    def test_an_earlier_valid_build_is_left_alone(self):
        self.assertEqual(self.package()[0], 0)
        before = self.dist()
        self.append(CONTENT_SCRIPT, 'fetch?.(u);')
        self.refused('fetch()', before)

    def test_a_broken_manifest_is_refused(self):
        with open(self.path('manifest.json'), 'w', encoding='utf-8') as fh:
            fh.write('{ not json')
        code, out = self.package()
        self.assertNotEqual(code, 0)
        self.assertIn('validation failed, nothing was packaged', out)
        self.assertFalse(os.path.exists(self.path('dist')))

    def test_a_missing_validator_is_refused(self):
        os.remove(self.path('scripts/validate.py'))
        code, out = self.package()
        self.assertNotEqual(code, 0)
        self.assertIn('validation failed, nothing was packaged', out)
        self.assertFalse(os.path.exists(self.path('dist')))

    # ---- N1: nothing outside dist/ is written or deleted

    def outside(self):
        """Every file that is not in dist/, with its contents, and every folder."""
        out = {}
        for folder, folders, files in os.walk(self.dir):
            if folder == self.dir and 'dist' in folders:
                folders.remove('dist')
            out[folder] = None
            for f in files:
                with open(os.path.join(folder, f), 'rb') as fh:
                    out[os.path.join(folder, f)] = fh.read()
        return out

    def victims(self):
        for folder in (self.path('victim'), self.path('dist', 'victim')):
            os.makedirs(folder, exist_ok=True)
            with open(os.path.join(folder, 'keep.txt'), 'w', encoding='utf-8') as fh:
                fh.write('keep me')

    BAD_VERSIONS = ('1.0.0/../../victim', '1.0.0/../victim', '../../victim', '/victim', '..\\victim', '1.0.0/x', '..', '', '1.0.0\n', 5, None)

    def test_a_version_cannot_point_outside_dist(self):
        self.assertEqual(self.package()[0], 0)
        self.victims()
        before = self.dist()
        for version in self.BAD_VERSIONS:
            with self.subTest(version=version):
                self.change_manifest(lambda m: m.update(version=version))
                outside = self.outside()
                self.refused('manifest version must be', before)
                self.assertEqual(self.outside(), outside)

    def test_the_packager_checks_the_version_itself(self):
        """Even with a validator that lets everything pass."""
        self.victims()
        before = self.dist()
        with open(self.path('scripts/validate.py'), 'w', encoding='utf-8') as fh:
            fh.write('')
        for version in self.BAD_VERSIONS:
            with self.subTest(version=version):
                self.change_manifest(lambda m: m.update(version=version))
                outside = self.outside()
                code, out = self.package()
                self.assertNotEqual(code, 0)
                self.assertIn('the version is not approved, nothing was packaged', out)
                self.assertEqual(self.outside(), outside)
                self.assertEqual(self.dist(), before)

    def test_links_out_of_dist_are_refused(self):
        elsewhere = tempfile.mkdtemp(prefix='pc-elsewhere-')
        self.addCleanup(shutil.rmtree, elsewhere, True)
        with open(os.path.join(elsewhere, 'keep.txt'), 'w', encoding='utf-8') as fh:
            fh.write('keep me')
        links = ('dist', 'dist/' + self.name, 'dist/%s.zip' % self.name)
        for link in links:
            with self.subTest(link=link):
                if link != 'dist':
                    os.mkdir(self.path('dist'))
                os.symlink(os.path.join(elsewhere, 'keep.txt') if link.endswith('.zip') else elsewhere, self.path(link))
                code, out = self.package()
                self.assertNotEqual(code, 0, out)
                self.assertIn('nothing was packaged', out)
                self.assertNotIn('Traceback', out)
                self.assertEqual(os.listdir(elsewhere), ['keep.txt'])
                self.assertTrue(os.path.islink(self.path(link)))
                self.assertEqual(os.listdir(self.path('dist')), ['keep.txt'] if link == 'dist' else [os.path.basename(link)])
                os.remove(self.path(link))
                if link != 'dist':
                    os.rmdir(self.path('dist'))

    # ---- N2: only listed files ship

    def test_a_file_named_in_a_comment_does_not_ship(self):
        with open(self.path('notes-secret.txt'), 'w', encoding='utf-8') as fh:
            fh.write('SECRET')
        self.append('src/popup/popup.html', '<!-- <img src="../../notes-secret.txt"> -->')
        code, out = self.package()
        self.assertEqual(code, 0, out)      # a comment is harmless
        with zipfile.ZipFile(self.path('dist', self.name + '.zip')) as z:
            self.assertEqual(len(z.namelist()), 77)
        self.assertFalse([f for f in self.dist() if 'secret' in f])

    def test_a_file_that_is_not_listed_is_refused(self):
        for name in ('notes-secret.txt', 'src/popup/extra.png'):
            with self.subTest(name=name):
                with open(self.path(name), 'w', encoding='utf-8') as fh:
                    fh.write('SECRET')
                self.append('src/popup/popup.html', '<img src="../../%s">' % name)
                self.refused('%s is used but is not in scripts/release_files.py' % name, {})

    def test_a_link_to_a_file_outside_the_project_is_refused(self):
        os.remove(self.path('icons/icon16.png'))
        os.symlink('/etc/hosts', self.path('icons/icon16.png'))
        self.refused('icons/icon16.png', {})

    # ---- N4: files that change while packaging

    def interfere(self, when, code):
        """Wrap the validator: the real one runs, and `code` runs "after" the first check, or "before"/"after" the check of the copies."""
        if not os.path.exists(self.path('scripts/real_validate.py')):
            os.rename(self.path('scripts/validate.py'), self.path('scripts/real_validate.py'))
        with open(self.path('scripts/validate.py'), 'w', encoding='utf-8') as fh:
            fh.write('import os, subprocess, sys\n'
                     'here = os.path.dirname(os.path.abspath(__file__)); root = os.path.dirname(here)\n'
                     'copied = sys.argv[2] if len(sys.argv) > 2 else None\n'
                     'now = "copied" if copied else "first"\n'
                     'def act():\n    %s\n' % code +
                     'if %r == "before " + now: act()\n' % when +
                     'code = subprocess.run([sys.executable, os.path.join(here, "real_validate.py")] + sys.argv[1:]).returncode\n'
                     'if %r == "after " + now: act()\n' % when +
                     'sys.exit(code)\n')

    def test_interfering_with_nothing_still_builds(self):
        self.interfere('after first', 'pass')
        self.assertEqual(self.package()[0], 0)

    def test_files_that_change_while_packaging_never_ship(self):
        self.assertEqual(self.package()[0], 0)
        before = self.dist()
        unsafe = 'open(os.path.join(%s, "' + CONTENT_SCRIPT + '"), "a").write("\\nfetch(u);\\n")'
        harmless = 'open(os.path.join(%s, "' + CONTENT_SCRIPT + '"), "a").write("\\n// note\\n")'
        icon = 'open(os.path.join(%s, "icons/icon16.png"), "ab").write(b"x")'
        cases = [('after first', c % 'root', 'changed while packaging') for c in (unsafe, harmless, icon)]
        cases += [('after first', 'os.remove(os.path.join(root, "icons/icon16.png"))', 'icons/icon16.png')]
        cases += [('before copied', unsafe % 'copied', 'offline check: fetch()'), ('before copied', harmless % 'copied', 'copied file changed'), ('before copied', icon % 'copied', 'copied file changed'),
                  ('before copied', 'open(os.path.join(copied, "extra.txt"), "w").write("SECRET")', 'unexpected or missing: extra.txt'),
                  ('before copied', 'os.remove(os.path.join(copied, "icons/icon16.png"))', 'missing file: icons/icon16.png')]
        cases += [('after copied', c % 'copied', 'changed while packaging') for c in (unsafe, harmless, icon)]
        for when, code, reason in cases:
            with self.subTest(when=when, code=code):
                self.interfere(when, code)
                status, out = self.package()
                self.assertNotEqual(status, 0, out)
                self.assertIn(reason, out)
                self.assertIn('nothing was packaged', out)
                self.assertNotIn('Traceback', out)
                self.assertEqual(self.dist(), before, 'dist/ must not change')
                self.assertEqual(sorted(os.listdir(self.path('dist'))), [self.name, self.name + '.zip'], 'no leftovers')
            for name in (CONTENT_SCRIPT, 'icons/icon16.png'):
                shutil.copy(os.path.join(ROOT, name), self.path(name))

    def test_without_an_earlier_build_a_change_leaves_no_dist(self):
        self.interfere('after first', 'open(os.path.join(root, "icons/icon16.png"), "ab").write(b"x")')
        self.assertNotEqual(self.package()[0], 0)
        self.assertFalse(os.path.exists(self.path('dist')))

    def test_a_project_change_after_copying_does_not_reach_the_zip(self):
        self.interfere('after copied', 'open(os.path.join(root, "%s"), "a").write("\\nfetch(u);\\n")' % CONTENT_SCRIPT)
        self.assertEqual(self.package()[0], 0)
        with zipfile.ZipFile(self.path('dist', self.name + '.zip')) as z, open(os.path.join(ROOT, CONTENT_SCRIPT), 'rb') as fh:
            self.assertEqual(z.read(CONTENT_SCRIPT), fh.read())

    def test_if_the_zip_cannot_be_put_in_place_the_earlier_build_stays(self):
        self.assertEqual(self.package()[0], 0)
        before = self.dist()
        os.remove(self.path('dist', self.name + '.zip'))
        os.mkdir(self.path('dist', self.name + '.zip'))
        self.assertNotEqual(self.package()[0], 0)
        self.assertEqual(self.dist(), {k: v for k, v in before.items() if not k.endswith('.zip')})
        self.assertEqual(sorted(os.listdir(self.path('dist'))), [self.name, self.name + '.zip'])

    def test_there_is_no_way_to_skip_validation(self):
        self.append(CONTENT_SCRIPT, 'fetch?.(u);')
        for args in (['--force'], ['--no-validate'], ['--skip-validation']):
            with self.subTest(args=args):
                self.assertNotEqual(self.package(*args)[0], 0)
                self.assertFalse(os.path.exists(self.path('dist')))
        self.assertNotEqual(self.package(PYTHONOPTIMIZE='2')[0], 0)
        self.assertFalse(os.path.exists(self.path('dist')))


if __name__ == '__main__':
    unittest.main()
