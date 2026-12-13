#!/usr/bin/env python3
# Emit JSON containing an isolated Cloudflare connector script. It uses only a
# fixed Preview D1 binding with its synthetic marker, namespaced tables and a
# bounded request count. It is never bundled into the public runtime.
from pathlib import Path
import re,json,sqlite3,secrets,sys
ROOT=Path(__file__).resolve().parent
mods=[
 ('npc-political-profile','buildNpcPoliticalProfile scoreNpcPolicy NPC_POLITICAL_PROFILE_VERSION ISSUE_AXES',''),
 ('npc-political-v2-receipt','canonicalNpcV2Preset createNpcV2Receipt npcV2FrozenRollRoot','const {buildNpcPoliticalProfile,scoreNpcPolicy,NPC_POLITICAL_PROFILE_VERSION,ISSUE_AXES}=m0;'),
 ('npc-v2-entropy-model','createNpcV2EntropyModel','const {canonicalNpcV2Preset}=m1;const {NPC_POLITICAL_PROFILE_VERSION:model}=m0;'),
 ('referendum-entropy','newReferendumEntropy newReferendumEntropyVault',''),
 ('receipt-auth','newReceiptVerifier referendumReceiptBytes',''),
 ('official-ingest','newOfficialReceiptIngest',''),
 ('npc-v2-count-runner','newNpcV2RunnerStore newNpcV2ReceiptSigner newNpcV2CountRunner','const {createNpcV2Receipt}=m1; const {referendumReceiptBytes}=m4;'),
]
out=[]
for i,(p,keys,pre) in enumerate(mods):
 js=(ROOT/(p+'.mjs')).read_text()
 js=re.sub(r'^import [^\n]+;\n','',js,flags=re.M)
 js=re.sub(r'^export (?=const |function |async function )','',js,flags=re.M)
 assert not re.search(r'^(?:import|export) ',js,re.M)
 keys=','.join(keys.split())
 out+=['const m%d=(()=>{%s\n%s\nreturn {%s};})();'%(i,pre,js,keys),f'const {{{keys}}}=m{i};']
schemas=[]
for f in ['schema.sql','certification-persistence.sql','referendum-publication-persistence.sql','referendum-entropy.sql','npc-v2-count-runner.sql']:
 statement=''
 for line in (ROOT/f).read_text().splitlines(keepends=True):
  if not statement and (line.lstrip().startswith('--') or not line.strip()):
   continue
  statement+=line
  if sqlite3.complete_statement(statement):
   schemas.append(statement.strip());statement=''
 assert not statement.strip()
prefix='qa_resume_'+secrets.token_hex(5)+'_'
worker=(ROOT/'d1-recovery-smoke.connector.mjs').read_text()
sys.stdout.write(json.dumps({'prefix':prefix,'code':'async()=>{\n'+'\n'.join(out)+'\nconst prefix='+json.dumps(prefix)+',ddl='+json.dumps(schemas)+';\n'+worker+'\n}'}))
