"""Bundle a generated 63-city entry without changing any browser asset.

The CLI resolves ?v= as a filename first. A long historical cache tag can
exceed NAME_MAX and stop the build before it retries the module path. Give
long ESM specifiers short unique cache keys only in the build directory.
"""
from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory
import os
import re
import subprocess
import sys


IMPORT = re.compile(
    rb"""((?:\bfrom\s*|\bimport\s*(?:\(\s*)?)['"])(\./city2d[-a-z0-9]*\.m?js\?v=[\w.-]+)(?=['"])"""
)


def shorten(match):
    start, url = match.groups()
    if len(url) <= 240:
        return match[0]
    name = url.split(b'?', 1)[0]
    return start + name + b'?v=build-' + sha256(url).hexdigest().encode('ascii')


def bundle(entry, target):
    root = Path(__file__).resolve().parents[1]
    with TemporaryDirectory(prefix='.world63-', dir=root) as work:
        base = Path(work)
        # Do not follow symlinks or copy credentials, preview state or saves.
        catalogues = {
            root / 'development/society/housing-supply/housing-supply-catalogue.json',
            root / 'development/society/evidence/world63-c38-public-service-age-cohort-world3591.json',
        }
        for folder in ('site', 'development'):
            for src in sorted((root / folder).rglob('*')):
                if src.suffix not in ('.js', '.mjs') and src not in catalogues:
                    continue
                if not src.is_file() or src.is_symlink() or src.resolve() != src:
                    continue
                relative = src.relative_to(root)
                if any(p.startswith('.') or p == 'node_modules' for p in relative.parts):
                    continue
                dest = base / relative
                dest.parent.mkdir(parents=True, exist_ok=True)
                data = src.read_bytes()
                if folder == 'site' and src.suffix in ('.js', '.mjs'):
                    data = IMPORT.sub(shorten, data)
                dest.write_bytes(data)
        source = base / 'entry.mjs'
        source.write_bytes(entry.read_bytes())
        staged = base / 'worker.mjs'
        subprocess.run([os.environ['ESBUILD_BIN'], str(source), '--bundle',
                        '--platform=browser', '--format=esm', '--target=es2022',
                        '--minify', '--define:globalThis.process={"env":{"CITY_NATIONAL":"1"}}',
                        '--outfile=' + str(staged)], check=True)
        if not staged.stat().st_size:
            raise RuntimeError('Empty bundle')
        subprocess.run(['node', '--check', str(staged)], check=True)
        target.write_bytes(staged.read_bytes())


if __name__ == '__main__':
    bundle(Path(sys.argv[1]), Path(sys.argv[2]))
