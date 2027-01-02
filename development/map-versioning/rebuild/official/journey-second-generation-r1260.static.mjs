// Static source and private key/CAS contract tests only. No game/runtime,
// production owner call, DB, browser, credentials, or player record.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
const sha=s=>createHash('sha256').update(s).digest('hex');
const manifest=JSON.parse(readFileSync(process.argv[2]??new URL('./journey-second-generation-r1260.json',import.meta.url),'utf8'));
const source=readFileSync(process.argv[3]??new URL('./journey-revision.mjs',import.meta.url),'utf8');
assert.equal(sha(source),manifest.source.newSHA);
let previous=source;
for(const {old,next} of [...manifest.source.anchors].reverse()){
 assert.equal(previous.split(next).length,2);previous=previous.replace(next,old);
}
assert.equal(sha(previous),manifest.source.oldSHA);
if(process.argv[4]){
 const packed=readFileSync(process.argv[4],'utf8');
 assert.equal(sha(packed),manifest.packed.after2591);
 let next=packed;
 for(const a of manifest.packed.anchors){assert.equal(next.split(a.old).length,2);next=next.replace(a.old,a.next);}
 assert.equal(sha(next),manifest.packed.candidate.candidateSHA);
 for(const a of [...manifest.packed.anchors].reverse()){assert.equal(next.split(a.next).length,2);next=next.replace(a.next,a.old);}
 assert.equal(next,packed);
}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const check=ok=>{if(!ok)throw Error('unverified')};
const seq=n=>Number.isSafeInteger(n)&&n>=0&&n<Number.MAX_SAFE_INTEGER;
const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;
const code=(x,start,end)=>x.slice(x.indexOf(start),x.indexOf(end));
const loadSQL=x=>new Function('same','check',code(x,'const read=','async function resume')+
 ';return {read,prepared,...(typeof readWithAncestor==="string"?{readWithAncestor,parentLineage}:{} )}')(same,check);
const old=loadSQL(previous),next=loadSQL(source),owner='SELECT 1 WHERE ?1=?2 AND ?3=?4 AND ?5=?6 AND ?7=?8';
assert.deepEqual(next.prepared(owner,false),old.prepared(owner));
assert.equal(next.read,old.read);
const {root,current}=manifest.signedPublic;
assert.deepEqual(next.parentLineage(current),root);
assert.equal(next.parentLineage(root),null);
for(const candidate of [{...current,manifestDigest:'0'.repeat(64)},{...current,revision:'unknown'}, {...root,unitsPerMetre:12}])
 assert.throws(()=>next.parentLineage(candidate),/unverified/);
assert.match(next.readWithAncestor,/LEFT JOIN world63_map_journeys_v1 p ON p.scope=\?1/);
assert.match(next.readWithAncestor,/LEFT JOIN world63_map_journeys_v1 c ON c.scope=\?2/);
assert.match(next.readWithAncestor,/LEFT JOIN world63_map_journeys_v1 a ON a.scope=\?3/);
const sql=next.prepared(owner,true);
for(const k of ['insert','update','confirm']){
 assert.match(sql[k],/scope=\?9 AND revision=\?10 AND seq=\?12 AND state_json=\?11/);
 assert.match(sql[k],/scope=\?18 AND revision=\?19 AND seq=\?21 AND state_json=\?20/);
 assert.match(sql[k],/\?21=0 AND NOT EXISTS\(SELECT 1 FROM world63_map_journeys_v1 WHERE scope=\?18\)/);
 assert.equal(Math.max(...Array.from(sql[k].matchAll(/\?(\d+)/g),x=>+x[1])),21);
}
assert.match(sql.insert,/ON CONFLICT\(scope\) DO NOTHING RETURNING seq/);
assert.match(sql.insert,/\?16=0 OR NOT EXISTS\(SELECT 1 FROM society_presence WHERE actor=\?1 AND coalesce\(vehicle,0\)<>0\)/);
for(const k of ['update','confirm'])assert.match(sql[k],/scope=\?13 AND revision=\?14 AND seq=\?15 AND state_json=\?16/);
const key='0'.repeat(64),parent=current,pin={...current,revision:'future-source-only',manifestDigest:'c'.repeat(64)};
const keyResult=await new AsyncFunction('key','lineage','parent','pin','digest','check',code(source,'  const child=await digest(','  const pair=')+'return {child,priorKey};')(key,root,parent,pin,sha,check);
const direct=(a,b)=>sha(JSON.stringify(['world63-map-child-v1',key,a.revision,a.manifestDigest,b.revision,b.manifestDigest]));
assert.equal(keyResult.priorKey,direct(root,current));assert.equal(keyResult.child,direct(current,pin));assert.notEqual(keyResult.child,keyResult.priorKey);
const firstResult=await new AsyncFunction('key','lineage','parent','pin','digest','check',code(source,'  const child=await digest(','  const pair=')+'return {child,priorKey};')(key,null,root,current,sha,check);
assert.equal(firstResult.priorKey,key);assert.equal(firstResult.child,keyResult.priorKey);
const hold=code=>{throw Error(code)};
const valid=new Function('same','check','seq',code(source,'function valid(','// Read both versions')+'return valid;')(same,check,seq);
const inspect=new AsyncFunction('lineage','pair','prior','key','priorKey','parent','digest','check','hold','valid','seq','same',
 code(source,'  let ancestor=0;','  const origin=')+'return {ancestor,appendAncestor};');
const mk=(pin,scope)=>({format:'xl-owner-scene-v1',scope,pin,ground:{pose:{pin,seq:1}},transit:{pin,seq:0},guide:null});
const rootRaw=JSON.stringify(mk(root,key)),parentState=mk(current,keyResult.priorKey);
const withPrior=(ancestor,raw,previous=parentState)=>({ancestorRevision:ancestor?root.revision:null,ancestorSeq:ancestor||null,ancestorState:raw,previousState:JSON.stringify(previous)});
const absence={pin:root,seq:0,digest:null},presence={pin:root,seq:3,digest:sha(rootRaw)};
const invoke=(pair,prior,lineage=root)=>inspect(lineage,pair,prior,key,keyResult.priorKey,parent,sha,check,hold,valid,seq,same);
const zero=await invoke(withPrior(0,null,{...parentState,parentCheckpoint:absence}),5);
assert.equal(zero.ancestor,0);const args16=Array(16).fill('fixture');zero.appendAncestor(args16);
assert.deepEqual(args16.slice(16),[null,key,root.revision,null,0]);
const real=await invoke(withPrior(3,rootRaw,{...parentState,parentCheckpoint:presence}),5);
const args17=Array(17).fill('fixture');real.appendAncestor(args17);
assert.deepEqual(args17.slice(17),[key,root.revision,rootRaw,3]);
const noop=await invoke({},0,null),sameArgs=['unchanged'];noop.appendAncestor(sameArgs);assert.deepEqual(sameArgs,['unchanged']);
await assert.rejects(invoke(withPrior(0,null,parentState),0),/unverified-parent-scope/);
await assert.rejects(invoke(withPrior(3,rootRaw,{...parentState,parentCheckpoint:absence}),5),/ancestor-progress-changed/);
await assert.rejects(invoke(withPrior(3,rootRaw,{...parentState,parentCheckpoint:presence}),3),/ancestor-progress-changed/);
await assert.rejects(invoke(withPrior(3,rootRaw+' ',{...parentState,parentCheckpoint:presence}),5),/ancestor-progress-changed/);
await assert.rejects(invoke(withPrior(0,rootRaw,{...parentState,parentCheckpoint:absence}),5),/unverified/);
await assert.rejects(invoke(withPrior(3,rootRaw,{...parentState,scope:'wrong',parentCheckpoint:presence}),5),/unverified/);
console.log('Exact signed root/current scope derivation, first-generation unchanged SQL, all child CAS fences, missing/stale ancestor rejection PASS (static only).');
