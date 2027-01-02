// Pure synthetic source seams only; do not execute the SQL, launch a game,
// access personal rows, create an owner authorization or use a test server.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash,webcrypto} from 'node:crypto';
const source=readFileSync(process.argv[2]??new URL('./private-position-inventory-r1260.mjs',import.meta.url),'utf8');
const actor=readFileSync(process.argv[3]??new URL('./actor.mjs',import.meta.url),'utf8');
const manifest=JSON.parse(readFileSync(process.argv[4]??new URL('./private-position-inventory-r1260.json',import.meta.url),'utf8'));
const sha=s=>createHash('sha256').update(s).digest('hex');
assert.equal(sha(source),manifest.sourceSHA);
const lifeStart=actor.indexOf('export async function lifeScope('), lifeEnd=actor.indexOf('\nfunction residence(',lifeStart);
assert.ok(lifeStart>=0&&lifeEnd>lifeStart);
const lifeCode=actor.slice(lifeStart,lifeEnd).replace('export async function','async function');
assert.equal(sha(lifeCode),manifest.nativeLifeScopeSHA);
const lifeScope=new Function('crypto',lifeCode+';return lifeScope')(webcrypto);
// Only the exact pure original lifeScope function is evaluated. The game
// actor/host module is not loaded or invoked in this source test.
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const body=source.replace(/^import .*$/gm,'').replaceAll('export ','');
const {privatePositionInventoryStatement:stmt,summarizePrivatePositionInventory:summary,currentPin,rootPin,countsKeys}=new Function('requirePin','same','lifeScope','crypto',body+';return {privatePositionInventoryStatement,summarizePrivatePositionInventory,currentPin,rootPin,countsKeys}')(x=>x,same,lifeScope,webcrypto);
const q=stmt(currentPin,rootPin);
assert.equal(sha(q.sql),manifest.sqlSHA);assert.deepEqual(q.params,[4097]);assert.equal(q.privateNativeCallerOnly,true);assert.equal(q.authorizesWrite,false);
assert.throws(()=>stmt({...currentPin,revision:'unknown'},rootPin));
assert.ok(q.sql.includes('streamA AS MATERIALIZED'));assert.ok(q.sql.includes('streamB AS MATERIALIZED'));assert.ok(q.sql.includes('FROM eligible CROSS JOIN people'));
const epochId='initial-national-world.formal.v2',epochAt=10,worldVersion=100;
const uid=(k)=>'synthetic-owner-'+k,cid=(k)=>'synthetic-cid-'+k;
const keys=async(k,generation=1)=>{const key=await lifeScope(uid(k),{epochId,epochAt,cid:cid(k),generation});return [key,sha(JSON.stringify(['world63-map-child-v1',key,rootPin.revision,rootPin.manifestDigest,currentPin.revision,currentPin.manifestDigest]))]};
const person=(k,generation=1)=>[uid(k),1,cid(k),generation,0,0,0,0];
const mk=(key,pin,point,seq=0,cp=undefined,scene='street')=>({format:'xl-owner-scene-v1',scope:key,pin,ground:{pose:{pin,point,seq,scene,district:'synthetic-d',...(scene==='indoor'?{door:'synthetic-door',level:1}:{})}},transit:{pin,seq:0,saved:null},guide:null,...(cp===undefined?{}:{parentCheckpoint:cp})});
const j=(key,pin,seq,state)=>[key,pin.revision,seq,JSON.stringify(state)];
const ka=await keys('a'),kc=await keys('c'),kd=await keys('d'),kf=await keys('f');
const rootA=j(ka[0],rootPin,1,mk(ka[0],rootPin,[10,20]));
const currentA=j(ka[1],currentPin,2,mk(ka[1],currentPin,[10,20],1,{pin:rootPin,seq:1,digest:sha(rootA[3])}));
const rootC=j(kc[0],rootPin,1,mk(kc[0],rootPin,[111,222]));
const brokenD=j(kd[1],currentPin,1,mk(kd[1],currentPin,[5,5],1,{pin:rootPin,seq:1,digest:'a'.repeat(64)}));
const indoorF=j(kf[1],currentPin,1,mk(kf[1],currentPin,[2,3],0,{pin:rootPin,seq:0,digest:null},'indoor'));
const head=(kind,key,id,generation,x,y,ep=epochId,at=epochAt)=>[ep,at,kind,key,id,generation,2,12,30,40,'a'.repeat(64),x,y,'synthetic-request','synthetic-request',id,generation,1,12,30,40,'a'.repeat(64),x,y,'b'.repeat(64)];
const groups={people:[person('a'),person('b',2),person('c'),person('d'),person('e'),person('f')],
 journeys:[rootA,currentA,rootC,brokenD,indoorF,j('d'.repeat(64),rootPin,1,mk('d'.repeat(64),rootPin,[55,66]))],
 presence:[[uid('a'),'street',11,20,0,0],[uid('b'),'street',2,3,0,20],[uid('e'),'old-room:2',4,5,0,99],['orphan','street',1,1,0,1]],
 outfits:[[uid('a')],['orphan']],
 motion:[head('player',uid('a'),cid('a'),1,10,20),head('generated-npc','1','npc-cid',1,25,35),head('player',uid('e'),cid('e'),1,9,8,'old',0)],
 population:[[epochId,epochAt,1,'npc-cid',1,50,2,'active'],[epochId,epochAt,2,'npc-cid-2',1,50,2,'active']]};
const counts=Object.fromEntries(countsKeys.map(k=>[k,groups[k]?.length??0]));Object.assign(counts,{personRowsTotal:6,allOutfits:3,legacyNpcRows:4095,historicalMotionReceipts:20,familyNpcStepRows:1});
const make=(g=groups,c=counts)=>[{kind:'header',payload:JSON.stringify({epochRows:1,worldRows:1,epochId,epochAt,worldVersion,counts:c})},...Object.entries(g).flatMap(([kind,arr])=>arr.map(value=>({kind,payload:JSON.stringify(value)})))];
const r=await summary(make());
assert.equal(r.complete,false);assert.equal(r.uniquePositionCount,null);assert.equal(r.continuityReceipt,null);assert.equal(r.durableFenceVerified,false);assert.equal(r.mayActivate,false);
assert.equal(r.ownership.validActivePeople,6);assert.equal(r.ownership.matchedCurrentModernOwners,2);assert.equal(r.ownership.matchedRootOwners,2);
assert.equal(r.ownership.matchedLegacyOwners,2);assert.equal(r.ownership.matchedLegacyOrdinaryStreetOwners,1);assert.equal(r.ownership.matchedFormalPlayerOwners,1);
assert.equal(r.ownership.distinctPeopleWithAttributedCurrentSource,3);assert.equal(r.ownership.distinctPeopleWithAnyRetainedSource,4);assert.equal(r.ownership.distinctGeneratedWithFormalSource,1);
assert.equal(r.unresolved.unmatchedJourneyRows,1);assert.equal(r.unresolved.currentParentCheckpointMismatch,1);assert.equal(r.unresolved.ancestorOnlyOwners,1);
assert.equal(r.unresolved.presenceWithoutActiveRole,1);assert.equal(r.unresolved.presenceUnboundLaterLife,1);assert.equal(r.unresolved.legacyIndoorFrameUnresolvedOwners,1);
assert.equal(r.unresolved.modernIndoorGeometryUnresolvedOwners,1);assert.equal(r.unresolved.numericStreetPointDisagreementOwners,1);assert.equal(r.unresolved.currentSourceOverlapOwners,1);
assert.equal(r.unresolved.formalHistoricalHeads,1);assert.equal(r.unresolved.materializedRegistryWithoutConfirmedPosition,1);
assert.equal(r.unresolved.legacyNpcPositionOwnerUnresolved,4095);assert.equal(r.unresolved.familyMotionOwnerUnresolved,1);
const out=JSON.stringify(r);for(const privateText of [uid('a'),cid('a'),ka[0],ka[1],'old-room:2','synthetic-request','synthetic-door','npc-cid'])assert.ok(!out.includes(privateText),privateText);
await assert.rejects(()=>summary(make().slice(0,-1)));
await assert.rejects(()=>summary([{kind:'header',payload:'{}'}]));
const over={...counts,journeys:4096};const overflow=await summary([make(groups,over)[0]]);assert.equal(overflow.unresolved.boundedSnapshotOwnerRequired,true);assert.equal(overflow.ownership,null);
await assert.rejects(()=>summary(make(groups,over)));
const mismatch=structuredClone(groups);mismatch.motion[0][20]++;const rr=await summary(make(mismatch));assert.equal(rr.ownership.matchedFormalPlayerOwners,0);assert.equal(rr.unresolved.formalUnknownOrInvalidHeads,1);
const corrupt=structuredClone(groups);corrupt.journeys[0][3]='not-json';const rc=await summary(make(corrupt));assert.equal(rc.unresolved.malformedJourneyRows,1);assert.equal(rc.unresolved.currentParentCheckpointMismatch,2);
const uncertain=structuredClone(groups);const malformed=JSON.parse(uncertain.journeys[4][3]);malformed.air='synthetic-malformed-private-transport';malformed.guide='synthetic-private-guide';malformed.ground.sourceLocation={point:[0,0]};uncertain.journeys[4][3]=JSON.stringify(malformed);const u=await summary(make(uncertain));assert.equal(u.unresolved.modernTransportStateUnresolvedOwners,1);assert.equal(u.unresolved.modernRetainedOldGeometryOwners,1);assert.equal(u.unresolved.modernGuideOwners,1);assert.ok(!JSON.stringify(u).includes('synthetic-private-guide'));assert.ok(!JSON.stringify(u).includes('synthetic-malformed-private-transport'));
assert.equal(manifest.officialExplain.success,true);assert.equal(manifest.officialExplain.changes,0);assert.equal(manifest.officialExplain.changed_db,false);
console.log('Private original position inventory source seams PASS: exact original keys, per-source attribution/de-duplication, historical/orphan/overlap/conflict/geometry unresolved, bounded complete-read guard, aggregate-only output; no game or database execution.');
