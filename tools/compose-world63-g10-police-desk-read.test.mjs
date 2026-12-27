import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {composeWorld63PoliceDeskRead,restoreWorld63PoliceDeskRead,identityBoundary,priorDesk,nextDesk}
 from './compose-world63-g10-police-desk-read.mjs';

const sha=s=>createHash('sha256').update(s).digest('hex');
const guards=['policeDispatch,policeReturn,...work','policeTrace,...appearance','privatePoliceService'];
const packageMarkers=guards.map(k=>'// existing projection '+k+'\n').join('');
const marker='// unrelated packed asset region ' + 'common-asset-'.repeat(127)+'\n';
const legalPath=new URL('../development/society/legal.mjs',import.meta.url);
const legal=readFileSync(legalPath,'utf8'),deskStart=legal.indexOf('export async function caseDesk(');
const deskEnd=legal.indexOf('const helpKinds=',deskStart);
assert.ok(deskStart>=0&&deskEnd>deskStart);
const fixture=marker+packageMarkers+legal.slice(0,deskStart)+priorDesk+legal.slice(deskEnd);
test('one exact desk function is composed and byte-for-byte reversed without touching other main bytes',()=>{
 const candidate=composeWorld63PoliceDeskRead(fixture,sha(fixture));
 assert.equal(candidate.changedFunctions,1);
 assert.equal(candidate.addedBindings,0);
 assert.equal(candidate.priorDeskSha,sha(priorDesk));
 assert.equal(candidate.nextDeskSha,sha(nextDesk));
 assert.equal(candidate.main,fixture.replace(priorDesk,()=>nextDesk));
 assert.equal(restoreWorld63PoliceDeskRead(candidate.main,candidate.candidateMainSha,sha(fixture)),fixture);
 assert.throws(()=>restoreWorld63PoliceDeskRead(candidate.main+'\n',candidate.candidateMainSha,sha(fixture)),/exact active/);
});
test('wrong hashes, ambiguous anchors, changed identity or earlier missing coverage fail closed',()=>{
 assert.throws(()=>composeWorld63PoliceDeskRead(fixture,'0'.repeat(64)),/exact active/);
 for(const wrong of [fixture+priorDesk,fixture.replace(priorDesk,()=>priorDesk+'\n').replace('async function caseDesk(', 'async function other(')])
  assert.throws(()=>composeWorld63PoliceDeskRead(wrong,sha(wrong)),/source boundary/);
 for(const key of [...guards,identityBoundary]){
  const wrong=fixture.replace(key,'changed upstream');
  assert.throws(()=>composeWorld63PoliceDeskRead(wrong,sha(wrong)),/prior #1061/);
 }
 const done=composeWorld63PoliceDeskRead(fixture,sha(fixture));
 assert.throws(()=>composeWorld63PoliceDeskRead(done.main,done.candidateMainSha),/already present/);
});
test('the composed real-source function enforces current-role scope without the write candidate',async()=>{
 const {main}=composeWorld63PoliceDeskRead(fixture,sha(fixture));
 // Fixture-only import resolution; the actual composer keeps main bytes outside the desk intact.
 const loader=main.replace(/ from '([.][^']+)'/g,(_,rel)=>' from '+JSON.stringify(new URL(rel,legalPath).href));
 const api=await import('data:text/javascript;base64,'+Buffer.from(loader+'\nexport {caseDesk};').toString('base64'));
 const caller={cid:'synthetic-alpha',generation:2,policeCall:{at:7,kind:'help',subjectScope:[2,'synthetic-alpha']}};
 const db={prepare:()=>({bind:()=>({first:async()=>null})})},s={people:{demo:caller},firms:[],now:8};
 const read=(id='demo')=>api.caseDesk(db,s,id,{worldMs:8,paused:false},true);
 assert.deepEqual((await read()).call,{at:7,reason:'请求协助',status:'awaiting-review',locationAttached:false});
 assert.ok(!Object.hasOwn(await read('bystander'),'call'));
 const saved=structuredClone(caller.policeCall);
 caller.cid='synthetic-beta';
 assert.ok(!Object.hasOwn(await read(),'call'));
 assert.deepEqual(caller.policeCall,saved);
});
