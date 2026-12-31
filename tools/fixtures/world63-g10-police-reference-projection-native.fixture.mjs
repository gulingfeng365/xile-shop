// Exact packed R824 view functions, existing pure scene/law sources, native SQLite synthetic records.
// No formal data, no weapon actions, no police state changes, no new reference authorization.
import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {readFileSync,writeFileSync as writeFileSyncForTest} from 'node:fs';
import {policeProjectionAnchors,policeProjectionHelper,composePoliceProjectionPacked} from './compose.mjs';
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
const src=readFileSync('scene.mjs','utf8').replace(/^import .*?;\n/gm,'').replace(/^export /gm,'');
const law=readFileSync('law.mjs','utf8').replace(/^export /gm,'');
const scene=new Function('viewFormalClinicReceipts',src+'\nreturn sceneCondition')(()=>[]);
const inCustody=new Function(law+'\nreturn inCustody')();
const combatSource='function o8(e){if(!e)return null;let t=e2(e,0);return{health:e.health??100,shield:t.shield?.value??e.vitals?.natural??30,shieldMax:t.shield?.max??30,injury:t.injury||null,down:!!e.combatKnockdown,recoverAt:e.combatRecoverAt||e.combatKnockdown?.until||null,recoverRealMs:1e4}}';
const [[oldOwner,newOwner],[oldCall,newCall],[oldPublic,newPublic]]=policeProjectionAnchors;
const oldOwn=new Function('e2','V3',oldOwner+'\nreturn uh')(scene,{}),nextOwn=new Function('e2','V3',newOwner+'\nreturn uh')(scene,{});
const publicFn=which=>new Function('e2','P',(which?policeProjectionHelper:'')+combatSource+'\nreturn e=>{'+(which?newPublic:oldPublic)+';return n;}')(scene,inCustody);
const oldScene=publicFn(false),nextScene=publicFn(true);
const now=1700000000000,owner='synthetic-owner-a',peer='synthetic-peer-b',secret='fixture-private-other-account-or-receipt';
const unit=(id,x=120,y=150,extra={})=>({id,x,y,health:82,fitness:62,vitals:{natural:24,combatRecoveryClock:{proof:secret}},armed:false,role:'patrol',hat:true,kind:'police',job:'警员',color:'#365781',privateReceipt:{secret},cid:secret,...extra});
const valid=(who,extra={})=>({energy:85,bag:{},history:[],cid:'cid-'+who,generation:1,armory:{case:{room:'street',stage:'pursuit',level:1,origin:{x:100,y:100},target:{x:160,y:170},arrival:now-1000,leadId:'police-lead-'+who,leadOfficer:unit('police-lead-'+who,130,140),units:[unit('police-'+who+'-0'),unit('police-'+who+'-1',132,151)],cruiser:{x:110,y:130},legalStatement:false,records:[{value:7}],...extra}}});
const views=(p,own,scene)=>({me:own(p[owner],now,owner),policeUnits:scene({people:p})});
test('original valid owner and public scene references, values, lawful lead fallback, and stable other actor public references retained exactly',()=>{
 const records={[owner]:valid(owner),[peer]:valid(peer)};
 const a=views(records,oldOwn,oldScene),b=views(records,nextOwn,nextScene);
 assert.deepEqual(b,a);
 assert.equal(b.me.armory.case.leadId,'police-lead-'+owner);
 assert.ok(b.policeUnits.some(x=>x.id==='police-'+peer+'-0'));
 // Legacy lead with exact already-existing outer reference and no child id:
 delete records[owner].armory.case.leadOfficer.id;
 assert.deepEqual(views(records,nextOwn,nextScene),views(records,oldOwn,oldScene));
 assert.ok(!Object.hasOwn(nextOwn(records[owner],now,owner).armory.case.leadOfficer,'id'));
});
test('actual original dual projection leaked arbitrary/cross-owner refs; candidate rejects both, retains valid self slot and no private nested value or mutation',()=>{
 const db=new DatabaseSync(':memory:');
 try{
 db.exec('CREATE TABLE people(uid TEXT PRIMARY KEY, body TEXT NOT NULL);');
 const own=valid(owner,{leadId:secret,leadOfficer:unit('police-lead-'+peer),units:[
  unit('police-'+owner+'-0'),
  unit('police-'+peer+'-1',145,141),
  unit(secret,146,142),unit('police-'+owner+'-3',null,149),
  unit('police-'+owner+'-4',150,151,{health:{secret},role:secret}),
  unit('police-'+owner+'-0',152,153)]});
 const other=valid(peer,{leadId:'police-lead-'+peer,leadOfficer:unit(secret),units:[unit('police-'+owner+'-0'),unit(secret)]});
 for(const [uid,p]of Object.entries({[owner]:own,[peer]:other}))db.prepare('INSERT INTO people VALUES(?,?)').run(uid,JSON.stringify(p));
 const rows=()=>db.prepare('SELECT uid,body FROM people ORDER BY uid').all(),before=rows();
 const load=()=>Object.fromEntries(rows().map(x=>[x.uid,JSON.parse(x.body)]));
 const old=views(load(),oldOwn,oldScene);
 assert.ok(JSON.stringify(old.me.armory.case).includes(secret),'old nested ref leaked');
 assert.ok(JSON.stringify(old.policeUnits).includes(secret),'old public ref/health leaked');
 const state=load(),stored=structuredClone(state),next=views(state,nextOwn,nextScene);
 assert.deepEqual(state,stored);assert.deepEqual(rows(),before,'native stored bodies untouched');
 assert.equal(Object.hasOwn(next.me.armory.case,'leadId'),false);
 assert.equal(next.me.armory.case.leadOfficer,null);
 assert.deepEqual(next.me.armory.case.units.map(x=>x.id),['police-'+owner+'-0','police-'+owner+'-4']);
 assert.equal(next.me.armory.case.units[1].health,null);
 assert.ok(!Object.hasOwn(next.me.armory.case.units[1],'role'));
 assert.deepEqual(next.policeUnits.filter(x=>!x.cruiser).map(x=>x.id),['police-'+owner+'-0','police-'+owner+'-4']);
 assert.equal(next.policeUnits.find(x=>x.id==='police-'+owner+'-4').health,null);
 assert.equal(next.policeUnits.find(x=>x.id==='police-'+owner+'-4').role,'patrol');
 assert.ok(!JSON.stringify(next.me.armory.case).includes(secret));
 assert.ok(!JSON.stringify(next.policeUnits).includes(secret));
 assert.equal(next.me.armory.case.stage,'pursuit');assert.deepEqual(next.me.armory.case.records,[{value:7}]);
 }finally{db.close()}
});
test('oversized/malformed children, missing viewer, lead-only malformed ref, and invalid room/coordinates fail closed in their respective read projections',()=>{
 const p=valid(owner,{units:Array.from({length:129},(_,i)=>unit('police-'+owner+'-'+i))});
 assert.equal(nextOwn(p,now,owner).armory.case.units.length,0);
 assert.equal(nextScene({people:{[owner]:p}}).filter(x=>!x.lead&&!x.cruiser).length,0);
 const ordinary=valid(owner);
 assert.equal(nextOwn(ordinary,now,undefined).armory.case.units.length,0);assert.equal(nextOwn(ordinary,now,peer).armory.case.leadOfficer,null);
 const leadOnly=valid(owner,{leadId:secret});delete leadOnly.armory.case.units;delete leadOnly.armory.case.leadOfficer;
 assert.equal(Object.hasOwn(nextOwn(leadOnly,now,owner).armory.case,'leadId'),false);
 const malformed=valid(owner,{room:{secret},units:[unit('police-'+owner+'-0',120,null)],leadOfficer:unit('police-lead-'+owner,null,130),cruiser:{x:110,y:null}});
 assert.equal(nextOwn(malformed,now,owner).armory.case.units.length,0);
 assert.equal(nextOwn(malformed,now,owner).armory.case.leadOfficer,null);
 assert.equal(nextScene({people:{[owner]:malformed}}).length,0);
});
test('only precise own view callsite carries authenticated UID, exact source drift rejected and reversible',async()=>{
 const mock=oldOwner+'\nfunction k7(e,t,n){return {me:uh(r,e.now),bargaining:!0}}\n'+oldPublic;
 const c=await composePoliceProjectionPacked(mock,sha(mock),sha);assert.equal(c.inverse(c.main),mock);assert.equal(c.changedAnchors,3);
 assert.ok(c.main.includes(newCall));assert.ok(!c.main.includes(oldCall));
 await assert.rejects(()=>composePoliceProjectionPacked(mock+'x',sha(mock),sha),/exact parent/);
 await assert.rejects(()=>composePoliceProjectionPacked(mock.replace(oldPublic,'not-exact'),sha(mock.replace(oldPublic,'not-exact')),sha),/anchor mismatch/);
});

test('exact tracked source patches preserve shared files and produce the same legitimate/malformed projections as packed code',async()=>{
 const {composePoliceProjectionSources}=await import('./compose-source.mjs');
 const {_xileG10PoliceProjectionV2}=await import('./helper.mjs');
 const model=readFileSync('model-original.mjs','utf8'),armory=readFileSync('armory-original.mjs','utf8');
 // The NUL byte used by Git's blob format is part of the content hash prefix.
 const hashGit=s=>createHash('sha1').update('blob '+Buffer.byteLength(s)+'\u0000'+s).digest('hex');
 const out=await composePoliceProjectionSources(model,armory,hashGit);
 assert.deepEqual(out.inverse(out.model,out.armory),{model,armory});
 writeFileSyncForTest('model-candidate.mjs',out.model);writeFileSyncForTest('armory-candidate.mjs',out.armory);
 const ownBlock=out.model.slice(out.model.indexOf('function playerView('),out.model.indexOf('export function view(s,id,focus)'));
 const own=new Function('sceneCondition','armorTiers','_xileG10PoliceProjectionV2',ownBlock+'\nreturn playerView')(scene,{},_xileG10PoliceProjectionV2);
 const start=out.armory.indexOf(' const policeUnits=[];',out.armory.indexOf('export function armoryView('));
 const stop=out.armory.indexOf('\n return {npcPolicing:',start);
 const publicBlock=out.armory.slice(start,stop);
 const summary=new Function('e2',combatSource+'\nreturn o8')(scene);
 const render=new Function('inCustody','combatSnapshot','_xileG10PoliceProjectionV2','return s=>{'+publicBlock+';return policeUnits}')(inCustody,summary,_xileG10PoliceProjectionV2);
 const p={[owner]:valid(owner),[peer]:valid(peer,{leadId:secret,units:[unit(secret),unit('police-'+peer+'-1',120,140,{health:{secret},role:secret})]})};
 assert.deepEqual(own(p[owner],now,owner),nextOwn(p[owner],now,owner));
 assert.deepEqual(own(p[peer],now,peer),nextOwn(p[peer],now,peer));
 assert.deepEqual(render({people:p}),nextScene({people:p}));
 assert.ok(out.model.includes('me:playerView(me,s.now,id)'));
});
