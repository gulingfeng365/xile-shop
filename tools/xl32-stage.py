"""Apply the review patches in order, exclusively in a disposable copy."""
from argparse import ArgumentParser
from pathlib import Path
import shutil
import subprocess
import tempfile

parser = ArgumentParser()
parser.add_argument('--network', action='store_true', help='include the proposed 15 additional stations')
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
stage = Path(tempfile.mkdtemp(prefix='xl32-'))
for folder in ['site', 'database', 'development', 'tools', 'tests']:
    shutil.copytree(root / folder, stage / folder)

def apply_candidate(name, output):
    patch = stage / 'tools' / name
    subprocess.run(['git', 'apply', '--check', str(patch)], cwd=stage, check=True)
    subprocess.run(['git', 'apply', str(patch)], cwd=stage, check=True)
    shutil.copyfile(patch, stage / output)

apply_candidate('xl32-integration.patch', 'xl32.patch')
if args.network:
    apply_candidate('xl32-national.patch', 'xl32-national.patch')
print(stage)
