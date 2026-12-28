import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {sceneCondition} from '../development/society/player-scene-condition.mjs';
import {writeState,readState} from '../development/society/storage.mjs';
import {composeOwnerPoliceCaseRead,restoreOwnerPoliceCaseRead,ownerPoliceReadBlock} from './compose-world63-g10-owner-case-read.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const source=readFileSync(new URL('../development/society/model.mjs',import.meta.url),'utf8');
const currentStart=source.indexOf('function playerView('),currentEnd=source.indexOf('export function view(',currentStart);
assert.ok(currentStart>=0&&currentEnd>currentStart);
const direct=source.slice(currentStart,currentEnd);
// Exact current project function, with its actual existing scene helper;
// test data intentionally never requests unrelated clinic, leasing or
// equipment branches. No mock official response.
const view=new Function('sceneCondition',direct+'\nreturn playerView;')(sceneCondition);
const marker='synthetic-private-only',now=1700000000000;
const unit=(id,x)=>({id,x,y:95,health:80,fitness:62,armed:false,role:'patrol',hat:true,color:'#365781',job:'警员',kind:'police',
 vitals:{natural:24,combatRecoveryClock:{opaque:marker,dueMotionMs:345}},
 combatKnockdown:{until:now+100,internal:marker},privateReceipt:{proof:marker},futureInternal:{proof:marker},cid:marker});
const raw=()=>({generation:2,cid:'synthetic-owner',vitals:{natural:25,private:marker},
 privatePoliceService:{value:marker},work:{elapsed:5,policeDispatch:{value:marker},policeReturn:{value:marker}},
 armory:{items:{},case:{stage:'pursuit',room:'street',arrival:now-1,leadId:'existing-lead',number:2,legalStatement:false,
  units:[unit('existing-unit',100)],leadOfficer:unit('existing-lead',120)}}});
const normal=(p=>{const {units,leadOfficer,...caseRest}=p.armory.case;return caseRest});
const tableSql=readFileSync(new URL('../database/migrations/city2d-society.sql',import.meta.url),'utf8');
function nativeStore(){
 const sqlite=new DatabaseSync(':memory:');
 for(const name of ['society_world','society_entities']){
  const ddl=tableSql.match(new RegExp('CREATE TABLE IF NOT EXISTS '+name+'\\s*\\([\\s\\S]*?\\);'))?.[0];
  assert.ok(ddl);sqlite.exec(ddl);
 }
 const bind=(statement,args)=>({first:async()=>statement.get(...args)??null,all:async()=>({results:statement.all(...args)}),run:()=>statement.run(...args)});
 const db={prepare:sql=>({bind:(...args)=>bind(sqlite.prepare(sql),args),...bind(sqlite.prepare(sql),[])}),batch:async ops=>{
  sqlite.exec('BEGIN');try{for(const op of ops)op.run();sqlite.exec('COMMIT')}catch(e){sqlite.exec('ROLLBACK');throw e}
 }};
 return {sqlite,db};
}
test('exact owner read projection keeps existing legal/case/scene references and private SQLite state',async t=>{
 const {sqlite,db}=nativeStore();t.after(()=>sqlite.close());
 const p=raw(),snapshot={people:{owner:p},firms:[],npcs:[],cases:[],projects:[],now};
 await db.batch(writeState(db,snapshot,1));
 const before=await readState(db),person=before.state.people.owner;
 const saved=JSON.stringify(person),out=view(person,now);
 assert.deepEqual(normal(out),normal(person));
 assert.equal(out.armory.case.leadId,person.armory.case.leadId);
 for(const [i,child] of [out.armory.case.units[0],out.armory.case.leadOfficer].entries()){
  const current=[person.armory.case.units[0],person.armory.case.leadOfficer][i],condition=sceneCondition(current,0);
  assert.equal(child.id,current.id);assert.equal(child.x,current.x);assert.equal(child.y,current.y);
  assert.equal(child.shield,condition.shield.value);assert.equal(child.shieldMax,condition.shield.max);
  assert.equal(child.health,current.health);assert.equal(child.down,true);assert.equal(child.recoverAt,now+100);
  for(const field of ['vitals','fitness','combatKnockdown','privateReceipt','futureInternal','cid'])
   assert.ok(!Object.hasOwn(child,field),field);
 }
 assert.deepEqual(out.work,{elapsed:5});
 assert.ok(!Object.hasOwn(out,'privatePoliceService'));
 assert.ok(!JSON.stringify(out).includes(marker));
 assert.equal(JSON.stringify(person),saved);
 assert.deepEqual(await readState(db),before);
});
test('no case, old case, malformed members or missing numbers do not create replacement references',()=>{
 const empty={armory:{items:{}},energy:20},before=JSON.stringify(empty);
 assert.deepEqual(view(empty,now).armory,empty.armory);assert.equal(JSON.stringify(empty),before);
 const p=raw();
 p.armory.case.units=[null,10,{id:'retained',x:4,y:5,unknown:marker},{x:8,y:9,health:{value:marker}}];
 p.armory.case.leadOfficer=marker;
 const q=view(p,now).armory.case;
 assert.equal(q.leadOfficer,null);assert.equal(q.units.length,2);assert.equal(q.units[0].id,'retained');
 assert.equal(q.units[1].health,null);assert.ok(!Object.hasOwn(q.units[1],'id'));
 assert.ok(!JSON.stringify(q).includes(marker));
 const legacy={armory:{case:{stage:'custody',until:now+5,legalStatement:true}}};
 assert.deepEqual(view(legacy,now).armory.case,legacy.armory.case);
});
test('source composition preserves exact bytes and rejects missing prior guards or ambiguous owner anchors',()=>{
 const patchStart=source.indexOf('\n'+ownerPoliceReadBlock.trimEnd()+'\n',currentStart);
 assert.ok(patchStart>=0);
 const base=source.slice(0,patchStart)+source.slice(patchStart+ownerPoliceReadBlock.trimEnd().length+2);
 const preserved=['// fixture-prior-case-desk-release\n','// fixture-prior-nearby-release\n'];
 const input=preserved.join('')+base;
 const changed=composeOwnerPoliceCaseRead(input,sha(input),preserved);
 assert.equal(changed.main,preserved.join('')+source);
 assert.equal(restoreOwnerPoliceCaseRead(changed.main,changed.candidateSha,sha(input),preserved),input);
 for(const bad of [input.replace('policeDispatch,policeReturn,...work','policeDispatch,...work'),
  input.replace('privatePoliceService,offer,...visible','otherService,offer,...visible'),
  input+base,input.replace(preserved[0],'')])
  assert.throws(()=>composeOwnerPoliceCaseRead(bad,sha(bad),preserved),/proof|boundary|safeguards/);
 assert.throws(()=>composeOwnerPoliceCaseRead(input,'0'.repeat(64),preserved),/SHA/);
 assert.throws(()=>composeOwnerPoliceCaseRead(input,sha(input)),/safeguards/);
 const mini="function draw(P,T){let{vitals:v,privatePoliceService:_x,policeCall:pc,municipalCases:mc,privatePaidShifts:ps,...K}=P;if(K.work&&(Object.hasOwn(K.work,'policeDispatch')||Object.hasOwn(K.work,'policeReturn'))){const{policeDispatch:d,policeReturn:r,...W}=K.work;K.work=W}K.sceneCondition=V(P,T,!0);return K}";
 const packed=preserved.join('')+mini,packedCandidate=composeOwnerPoliceCaseRead(packed,sha(packed),preserved);
 assert.ok(packedCandidate.main.includes('const ownCase=K.armory?.case'));
 assert.ok(packedCandidate.main.includes('const condition=V(raw,0)'));
 assert.equal(restoreOwnerPoliceCaseRead(packedCandidate.main,packedCandidate.candidateSha,sha(packed),preserved),packed);
});