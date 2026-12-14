#!/usr/bin/env python3
"""Copy source into a transient Preview-only bundle with fail-closed Access checks."""
from pathlib import Path
import hashlib, json, os, re, secrets, shutil, subprocess, sys, tempfile, time
from public_keys import normalize
from build_c38_chain import bundle as bundle_count_chain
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
    code=re.sub(r'^export (?=function |async function |const )','',code,flags=re.M)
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
for name in ('preview-governance.html','preview-governance.css','preview-governance.js','preview-station-replay.html','preview-station-replay.js'):
    shutil.copyfile(gov/name,out/name)
witness_source=''
chain_source=''
if (os.environ.get('GITHUB_ACTIONS')=='true'
    and os.environ.get('GITHUB_REPOSITORY')=='gulingfeng365/xile-shop'
    and os.environ.get('GITHUB_REF')=='refs/heads/preview'
    and (live/'npc-v2-preview-witness.mjs').is_file()):
    if (r/'c38-worker-d1-chain.mjs').is_file():
        enable_full=False
        if (r/'c38-cloud-all500.mjs').is_file() and os.environ.get('GITHUB_RUN_ATTEMPT')=='1':
            head=subprocess.check_output(['git','show','-s','--format=%s',sha],text=True,timeout=10).strip()
            enable_full=head=='Run isolated Cloudflare 500-shard acceptance once'
        if enable_full:
            flag=Path(os.environ['RUNNER_TEMP'])/'xile-preview-full500.enabled'
            flag.write_text(sha,encoding='ascii')
        chain_source=bundle_count_chain(r,live,enable_full=enable_full)
    token_path=Path(os.environ['RUNNER_TEMP'])/'xile-preview-witness.token'
    token=secrets.token_hex(32)
    fd=os.open(token_path,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
    with os.fdopen(fd,'w',encoding='ascii') as f:
        f.write(token)
    pin_hex=hashlib.sha256(token.encode('ascii')).hexdigest()
    profile=module_body(live/'npc-political-profile.mjs')
    receipt=module_body(live/'npc-political-v2-receipt.mjs',
      "import {buildNpcPoliticalProfile,scoreNpcPolicy,NPC_POLITICAL_PROFILE_VERSION,ISSUE_AXES} from './npc-political-profile.mjs';")
    source=(live/'npc-v2-preview-witness.mjs').read_text(encoding='utf-8')
    source=re.sub(r"^import [^\n]+ from '\./npc-political-(?:profile|v2-receipt)\.mjs';\n",'',source,flags=re.M)
    source=re.sub(r'^export (?=async function )','',source,flags=re.M)
    assert not re.search(r'^(?:import|export) ',source,re.M)
    c38_source='const runC38=null;\n'
    if (r/'c38-preview-witness.mjs').is_file():
        emitter=r.parent/'v47'/'voting-model'/'emit-pinned-c38-server.mjs'
        # The server-only module must not pass through the public Pages assets.
        with tempfile.TemporaryDirectory(prefix='xile-c38-private-') as transient:
            output=Path(transient)/'c38-private.mjs'
            subprocess.run(['node',str(emitter),str(src/'_worker.js'),str(output)],check=True,timeout=20)
            raw_c38=output.read_text(encoding='utf-8')
        raw_c38=re.sub(r'^export default Object\.freeze\(\{pins,read,range\}\);$', '',raw_c38,flags=re.M)
        raw_c38=re.sub(r'^export (?=const |function )','',raw_c38,flags=re.M)
        assert not re.search(r'^(?:import|export) ',raw_c38,re.M)
        witness=module_body(r/'c38-preview-witness.mjs')
        c38_source=('const c38=(()=>{\n'+raw_c38+'\nreturn {range};})();\n'
                    +witness+'\nconst runC38=()=>verifyC38ShardInPreview(c38);\n')
    witness_source=(
      'const xilePreviewWitness=(()=>{\n'+c38_source
      + 'const model=(()=>{\n'+profile+
      '\nreturn {buildNpcPoliticalProfile,scoreNpcPolicy,NPC_POLITICAL_PROFILE_VERSION,ISSUE_AXES};})();\n'
      + 'const receipts=(({buildNpcPoliticalProfile,scoreNpcPolicy,NPC_POLITICAL_PROFILE_VERSION,ISSUE_AXES})=>{\n'+receipt+
      '\nreturn {canonicalNpcV2Preset,npcV2FrozenRollRoot,createNpcV2Receipt};})(model);\n'
      + 'const {ISSUE_AXES,NPC_POLITICAL_PROFILE_VERSION:version}=model;\n'
      + 'const {canonicalNpcV2Preset,npcV2FrozenRollRoot,createNpcV2Receipt}=receipts;\n'
      + source+'\nreturn {runPreviewNpcShard,runC38,sha,tokenPin:'+json.dumps(pin_hex)+', expires:'+str(int(time.time())+1200)+'};})();\n')
w.write_text(orig.sub('',raw)+f'\nconst XILE_PREVIEW_BUILD={json.dumps(sha)};\nconst XILE_PREVIEW_JWKS={json.dumps(pin,separators=(chr(44),chr(58)))};\n'+gov_source+witness_source+chain_source+guard)
(out/'_routes.json').write_text('{"version":1,"include":["/*"],"exclude":[]}\n')
