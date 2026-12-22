"""Node 24 + Python 3.12+. Fetch PR heads in xl29-integration.json before running."""
import argparse
import io
import json
import os
from pathlib import Path
import shutil
import subprocess
import tarfile
import tempfile

here = Path(__file__).resolve().parent
spec = json.loads((here / 'xl29-integration.json').read_text())
copies = {
    'client-integration': 'world63-bus-service.test',
    'client-ticket-integration': 'world63-ticket-service.test',
    'control-integration': 'world63-lake-service.integration',
}


def git(*args):
    return subprocess.check_output(['git', *args], cwd=here.parent)


def assemble(root, prepared):
    folders = ['database', 'site', 'tests', 'tools', 'development/society', 'development/freedom']
    if prepared:
        for folder in folders:
            shutil.copytree(prepared / folder, root / folder, symlinks=True)
    else:
        data = git('archive', spec['base'], *folders)
        with tarfile.open(fileobj=io.BytesIO(data)) as archive:
            archive.extractall(root, filter='data')
    if any(p.is_symlink() for p in root.rglob('*')):
        raise SystemExit('Unsupported symlink in test snapshot')
    seen = set()
    for branch in spec['branches']:
        for name, sha in branch['files'].items():
            dest = (root / name).resolve()
            if not dest.is_relative_to(root) or dest in seen:
                raise SystemExit(f'Unexpected overlay {name}')
            seen.add(dest)
            if not prepared:
                dest.parent.mkdir(parents=True, exist_ok=True)
                dest.write_bytes(git('show', branch['sha'] + ':' + name))
            if git('hash-object', str(dest)).decode().strip() != sha:
                raise SystemExit(f'Overlay mismatch {name}')
    print(f'Checked {len(seen)} files', flush=True)
    society = root / 'development/society'
    for target, source in copies.items():
        shutil.copyfile(society / (source + '.mjs'), society / (target + '.mjs'))
    subprocess.run(['git', 'apply', str(here / 'xl29-controls.patch')], cwd=root, check=True)
    resume = 'tests/xl29-resume.integration.mjs'
    shutil.copyfile(here / 'xl29-resume.integration.mjs', root / resume)
    return spec['tests'] + [resume] + ['development/society/' + name + '.mjs' for name in copies]


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--prepared', type=Path, help='Trusted combined checkout, verify overlays only')
    optional = parser.add_mutually_exclusive_group()
    optional.add_argument('--rolling-ms', type=int, metavar='MS',
                          help='Simulate only the dense eight-line forecast audit, e.g. 18000000 ms')
    optional.add_argument('--soak-seconds', type=int, metavar='SECONDS',
                        help='Run only the real elapsed offline ride check (minimum 155, e.g. 18000 for five hours)')
    args = parser.parse_args()
    if args.rolling_ms is not None and args.rolling_ms <= 0:
        parser.error('Duration must be positive')
    if args.soak_seconds is not None and args.soak_seconds < 155:
        parser.error('Offline run needs at least 155 seconds for the scheduled arrival and departure')
    with tempfile.TemporaryDirectory() as tmp:
        tests = assemble(Path(tmp), args.prepared)
        if args.rolling_ms is not None:
            target = 'tools/xl29-rolling-audit.mjs'
            shutil.copyfile(here / Path(target).name, Path(tmp) / target)
            tests = [target]
        if args.soak_seconds is not None:
            target = 'development/society/xl29-soak.mjs'
            shutil.copyfile(Path(tmp) / 'development/society/world63-bus-service.test.mjs',
                            Path(tmp) / target)
            subprocess.run(['git', 'apply', str(here / 'xl29-soak.patch')], cwd=tmp, check=True)
            tests = [target]
        run = subprocess.run(['node', '--test', '--test-concurrency=3', *tests],
                             cwd=tmp, env={'PATH': os.environ['PATH'], 'HOME': tmp,
                                           'CITY_NATIONAL': '1', 'XL29_ROLLING_MS': str(args.rolling_ms or 0),
                                           'XL29_SOAK_SECONDS': str(args.soak_seconds or 0)})
        raise SystemExit(run.returncode)
