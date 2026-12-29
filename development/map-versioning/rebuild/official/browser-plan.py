"""Build reviewed replacements from Git sources, with line context for the live owner."""
from pathlib import Path
import difflib
import json
import subprocess
import sys

repo = Path(__file__).resolve().parents[4]
baseline = '09553a6085e432d79b030109a50bed4f22486854'
approved = ['art', 'crowd', 'junction', 'orbit', 'perspective',
            'armory-art', 'armory-ui', 'combat-fx', 'combat-controls', 'combat-vehicles', 'equipment-panel', 'gear-catalog', 'weapon-art', 'vehicles',
            'residential-units', 'streets', 'traffic']
names = ['city2d-' + k + '.js' for k in approved] + ['city2d.js']
result = {}
for name in names:
    path = 'site/' + name
    old = subprocess.check_output(['git', 'show', baseline + ':' + path], cwd=repo).decode().splitlines()
    new = (repo / path).read_text(encoding='utf8').splitlines()
    plan = []
    for op, i, j, x, y in difflib.SequenceMatcher(None, old, new, autojunk=False).get_opcodes():
        if op != 'equal':
            plan.append([i + 1, old[max(0, i - 3):i], old[i:j], new[x:y], old[j:j + 3]])
    result['/' + name] = plan
Path(sys.argv[1]).write_text(json.dumps(result, separators=(',', ':')), encoding='utf8')
