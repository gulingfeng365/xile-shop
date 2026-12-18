"""Bundle only the independently isolated four-shard Worker/D1 smoke."""
import json
import re
import sqlite3
import subprocess

MODULES = (
    ('certification', 'auditVerifiedReferendum evidenceDigest', ''),
    ('official-certificate', 'newOfficialCertificateReader newOfficialCertificateService', 'const {auditVerifiedReferendum,evidenceDigest}=m0;'),
    ('official-ingest', 'newOfficialReceiptIngest', ''),
    ('receipt-auth', 'referendumReceiptBytes newReceiptVerifier', ''),
    ('npc-v2-private-ballots', 'newNpcV2PrivateBallotVault', ''),
    ('npc-political-profile', 'buildNpcPoliticalProfile scoreNpcPolicy NPC_POLITICAL_PROFILE_VERSION ISSUE_AXES', ''),
    ('npc-political-v2-receipt', 'canonicalNpcV2Preset npcV2FrozenRollRoot createNpcV2Receipt',
     'const {buildNpcPoliticalProfile,scoreNpcPolicy,NPC_POLITICAL_PROFILE_VERSION,ISSUE_AXES}=m5;'),
    ('official-station-progress', 'newOfficialStationProgress publicStationProgress', ''),
)
SQL = ('schema', 'certification-persistence', 'referendum-publication-persistence',
       'referendum-revocation-barrier', 'npc-v2-private-ballots')

def bundle(root, live, enable_full=False):
    code=[]
    for i,(name,exports,prelude) in enumerate(MODULES):
        js=(live/(name+'.mjs')).read_text(encoding='utf-8')
        js=re.sub(r"^import [^\n]+ from '\./[a-z0-9-]+\.mjs';\n",'',js,flags=re.M)
        js=re.sub(r'^export (?=const |function |async function )','',js,flags=re.M)
        assert not re.search(r'^(?:import|export) ',js,re.M)
        symbols=','.join(exports.split())
        code.append(f'const m{i}=(()=>{{{prelude}\n{js}\nreturn {{{symbols}}};}})();')
    ddl,objects=[],[]
    for name in SQL:
        source=(live/(name+'.sql')).read_text(encoding='utf-8')
        if name=='referendum-publication-persistence':
            # Only the temporary smoke schema permits a 200,000-person fixture.
            # The committed migration and production gate still require 25M.
            assert source.count('political_population BETWEEN 25000000 AND')==1
            source=source.replace('political_population BETWEEN 25000000 AND','political_population BETWEEN 200000 AND',1)
        buffer=''
        for line in source.splitlines(keepends=True):
            if not buffer and (not line.strip() or line.lstrip().startswith('--')):
                continue
            buffer+=line
            if sqlite3.complete_statement(buffer):
                m=re.match(r'CREATE (TABLE|TRIGGER|INDEX) IF NOT EXISTS (xile_[a-z0-9_]+)',buffer.lstrip())
                assert m, buffer[:120]
                ddl.append(buffer.strip())
                if m[1] in ('TABLE','TRIGGER'):
                    objects.append([m[1],m[2]])
                buffer=''
        assert not buffer.strip()
    body=(root/'c38-worker-d1-chain.mjs').read_text(encoding='utf-8')
    assert body.count('export async function runC38WorkerD1Chain')==1
    body=body.replace('export async function runC38WorkerD1Chain','async function runC38WorkerD1Chain',1)
    assert not re.search(r'^(?:import|export) ',body,re.M)
    full_sources=''
    full_return='return (database,build)=>runC38WorkerD1Chain({database,build,api,ddl,objects});'
    if enable_full:
        full=(root/'c38-cloud-all500.mjs').read_text(encoding='utf-8')
        full=full.replace('export async function runC38CloudAll500','async function runC38CloudAll500',1)
        assert not re.search(r'^(?:import|export) ',full,re.M)
        keys=json.loads(subprocess.check_output(['node',str(root/'c38-all500-fixture-keys.mjs')],text=True,timeout=15))
        full_sources=full+'\nconst fullKeys='+json.dumps(keys,separators=(',',':'))+';\n'
        full_return=(
            'const invoke=(database,build)=>runC38WorkerD1Chain({database,build,api,ddl,objects});'
            +'invoke.full=(database,build,step,batchIndex)=>runC38CloudAll500({database,build,step,batchIndex,api,'
            + 'ddl:ddl.map(x=>x.replace("political_population BETWEEN 200000 AND","political_population BETWEEN 25000000 AND")),objects,vaultKeys:fullKeys});'
            +'return invoke;')
    return ('\nconst xileC38PreviewChain=(()=>{\n'+'\n'.join(code)+'\n'+body+'\n'+full_sources
     +'\nconst api={...m1,...m2,...m3,...m4,ISSUE_AXES:m5.ISSUE_AXES,version:m5.NPC_POLITICAL_PROFILE_VERSION,...m6,...m7};\n'
     +'const ddl='+json.dumps(ddl,separators=(',',':'))+',objects='+json.dumps(objects,separators=(',',':'))+';\n'
     +full_return+'})();\n')
