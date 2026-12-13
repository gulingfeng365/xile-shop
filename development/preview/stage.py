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
def module_body(path, drop_import=None):
    code=path.read_text(encoding='utf-8')
    if drop_import:
        assert code.count(drop_import)==1
        code=code.replace(drop_import,'',1)
    code=re.sub(r'^export (?=function |async function )','',code,flags=re.M)
    assert not re.search(r'^(?:import|export) ',code,re.M)
    return code
gov=r/'governance'
live=r.parent/'v47'/'live-tally'
fixture=json.loads((gov/'fixture.json').read_text(encoding='utf-8'))
assert re.fullmatch(r'qa-preview-\d{13}',fixture['id']) and len(fixture['keys'])==1
for signer in fixture['keys']:
    assert re.fullmatch(r'certifier-\d{13}',signer['keyId']) and re.fullmatch('[a-f0-9]{64}',signer['publicKey'])
cert=module_body(live/'certification.mjs')
reader=module_body(live/'official-certificate.mjs',"import {auditVerifiedReferendum,evidenceDigest} from './certification.mjs';")
status=module_body(gov/'status.mjs')
gov_source=(
 '\nconst xilePreviewGovernance=(()=>{\n'
 + 'const {auditVerifiedReferendum,evidenceDigest}=(()=>{\n'+cert+'\nreturn {auditVerifiedReferendum,evidenceDigest};})();\n'
 + 'const {newOfficialCertificateReader}=(()=>{\n'+reader+'\nreturn {newOfficialCertificateReader};})();\n'
 + status+'\nconst fixture='+json.dumps(fixture,separators=(',',':'))+';\n'
 + 'return buildPreviewGovernance({fixture,readCertificate:(db,id)=>newOfficialCertificateReader({db,certifierKeys:fixture.keys}).read(id)});})();\n'
)
for name in ('preview-governance.html','preview-governance.css','preview-governance.js'):
    shutil.copyfile(gov/name,out/name)
w.write_text(orig.sub('',raw)+f'\nconst XILE_PREVIEW_BUILD={json.dumps(sha)};\nconst XILE_PREVIEW_JWKS={json.dumps(pin,separators=(chr(44),chr(58)))};\n'+gov_source+guard)
(out/'_routes.json').write_text('{"version":1,"include":["/*"],"exclude":[]}\n')
