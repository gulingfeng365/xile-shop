#!/usr/bin/env python3
"""Copy source into a transient Preview-only bundle with fail-closed Access checks."""
from pathlib import Path
import json, re, shutil, sys
from public_keys import normalize
r=Path(__file__).resolve().parent
src=Path(sys.argv[1]);out=Path(sys.argv[2]);sha=sys.argv[3]
assert re.fullmatch(r'[0-9a-f]{40}',sha) and src.is_dir() and not out.exists()
assert out.resolve()!=src.resolve() and not out.resolve().is_relative_to(src.resolve())
for f in src.rglob('*'):
    assert not f.is_symlink()
    if f.is_file():
        assert f.suffix.lower() not in ('.sql','.db','.sqlite','.zip','.pem','.key') and not f.name.startswith('.env') and not {'node_modules','.github','.git'}.intersection(f.parts)
shutil.copytree(src,out)
w=out/'_worker.js'
raw=w.read_text(encoding='utf-8')
orig=re.compile(r'export \{\s*pages_template_worker_default as default\s*\};?\s*\Z')
assert len(orig.findall(raw))==1
guard=(r/'worker-guard.js').read_text(encoding='utf-8')
pin=json.loads(Path(sys.argv[4]).read_text(encoding='utf-8'))
assert re.fullmatch(r'[a-z0-9][a-z0-9-]{1,62}\.cloudflareaccess\.com',pin['team'])
assert isinstance(pin['built_at'],int) and pin['built_at']>0
pin={'team':pin['team'],'built_at':pin['built_at'],'keys':normalize(pin)}
w.write_text(orig.sub('',raw)+f'\nconst XILE_PREVIEW_BUILD={json.dumps(sha)};\nconst XILE_PREVIEW_JWKS={json.dumps(pin,separators=(chr(44),chr(58)))};\n'+guard)
(out/'_routes.json').write_text('{"version":1,"include":["/*"],"exclude":[]}\n')
