#!/usr/bin/env python3
"""
Build the release package of PromptCraft.

The files are the ones in scripts/release_files.py and nothing else: no tests, scripts, docs or
development files. scripts/validate.py checks that this list matches what Chrome loads.

Output (the project folder itself is only read, never changed):
  dist/promptcraft-<version>/      unpacked extension, for chrome://extensions > Load unpacked
  dist/promptcraft-<version>.zip   the same files, zipped (for later store upload; not uploaded)

Steps. If any of them fails, no new release appears and an earlier build in dist/ is left as it is:
  1. take a checksum of every file, then run scripts/validate.py on the project
  2. copy the files to a temporary folder in dist/; a file that changed since step 1 is refused
  3. run scripts/validate.py again, on the copies
  4. write the zip from the copies, checking each checksum again, and read the finished zip back
  5. move both into place
There is no option to skip a step.

Usage: python3 scripts/package.py
"""
import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile
import zipfile

sys.dont_write_bytecode = True
from release_files import FILES, problems, valid_version  # noqa: E402  (next to this file)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(ROOT, 'dist')


def stop(why):
    sys.exit('package: %s, nothing was packaged.' % why)


def rel(*parts):
    return os.path.join(ROOT, *parts)


def check_dist():
    """dist/ must be a real folder of this project, not a link to another place."""
    if os.path.islink(DIST) or not os.path.isdir(DIST) or os.path.realpath(DIST) != os.path.join(os.path.realpath(ROOT), 'dist'):
        stop('dist/ is not a folder of this project')


def in_dist(path):
    """The path itself, if it is directly inside dist/ and not a link. Anything else stops the build."""
    check_dist()
    if os.path.dirname(os.path.abspath(path)) != DIST or os.path.realpath(path) != os.path.join(os.path.realpath(DIST), os.path.basename(path)):
        stop('%s is not inside dist/ or is a link' % path)
    return path


def read(path):
    with open(path, 'rb') as fh:
        return fh.read()


def sha(data):
    return hashlib.sha256(data).hexdigest()


def validate(*args, **kwargs):
    """Stop here unless the release validator passes."""
    sys.stdout.flush()
    result = subprocess.run([sys.executable, rel('scripts', 'validate.py')] + list(args), **kwargs)
    if result.returncode != 0:
        stop('post-copy validation failed' if args else 'validation failed')


def copy(expected, folder):
    for f in FILES:
        data = read(rel(f))
        if sha(data) != expected[f]:
            stop('%s changed while packaging' % f)
        dest = os.path.join(folder, f)
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        with open(dest, 'xb') as fh:
            fh.write(data)


def write_zip(expected, folder, path):
    """Deterministic zip: fixed order and timestamps. What is checked here is exactly what is written."""
    with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as z:
        for f in sorted(FILES):
            data = read(os.path.join(folder, f))
            if sha(data) != expected[f]:
                stop('the copy of %s changed while packaging' % f)
            info = zipfile.ZipInfo(f, date_time=(2026, 1, 1, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            z.writestr(info, data)
    with zipfile.ZipFile(path) as z:
        if z.namelist() != sorted(FILES) or any(sha(z.read(f)) != expected[f] for f in FILES):
            stop('the finished zip differs from the checked files')


def publish(work, new_dir, new_zip, out_dir, out_zip):
    """Put the build in place. The previous build of this version is moved aside first and put back if this fails."""
    old_dir = os.path.join(work, 'previous')
    had_old = os.path.isdir(in_dist(out_dir))
    in_dist(out_zip)
    if had_old:
        os.rename(out_dir, old_dir)
    try:
        os.rename(new_dir, out_dir)
        os.replace(new_zip, out_zip)
    except BaseException:
        if os.path.isdir(out_dir):
            os.rename(out_dir, new_dir)
        if had_old:
            os.rename(old_dir, out_dir)
        raise


def main():
    if len(sys.argv) > 1:
        sys.exit('package: unknown option %s (there are none)' % sys.argv[1])
    expected = {f: sha(read(rel(f))) for f in FILES if os.path.isfile(rel(f))}
    validate()
    wrong = problems(ROOT) + ['%s was missing at the start' % f for f in FILES if f not in expected]
    if wrong:
        stop('; '.join(wrong))

    new_dist = not os.path.lexists(DIST)
    if new_dist:
        os.mkdir(DIST)
    check_dist()
    # The only folder that is ever deleted is this one, which has just been created.
    work = None
    try:
        work = in_dist(tempfile.mkdtemp(prefix='.build-', dir=DIST))
        new_dir = os.path.join(work, 'files')
        os.mkdir(new_dir)
        copy(expected, new_dir)
        validate('--staged', new_dir, input=json.dumps(expected).encode())

        manifest = read(os.path.join(new_dir, 'manifest.json'))
        version = json.loads(manifest)['version']
        if sha(manifest) != expected['manifest.json'] or not valid_version(version):
            stop('the version is not approved')
        out_dir = in_dist(os.path.join(DIST, 'promptcraft-%s' % version))
        out_zip = in_dist(out_dir + '.zip')
        new_zip = os.path.join(work, 'release.zip')
        write_zip(expected, new_dir, new_zip)
        publish(work, new_dir, new_zip, out_dir, out_zip)
    finally:
        if work:
            shutil.rmtree(in_dist(work))
        if new_dist and not os.listdir(DIST):
            os.rmdir(DIST)

    size = sum(os.path.getsize(os.path.join(out_dir, f)) for f in FILES)
    print('package: %d files, %.1f KB unpacked, %.1f KB zipped' % (len(FILES), size / 1024, os.path.getsize(out_zip) / 1024))
    print('package: %s' % out_dir)
    print('package: %s' % out_zip)


if __name__ == '__main__':
    main()
