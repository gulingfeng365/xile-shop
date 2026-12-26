import test from 'node:test';import assert from 'node:assert/strict';
import {municipalFormalAct,municipalView} from './world63-municipal-formal.mjs';
import {create,act,view} from './model.mjs';
import {writeState,readState} from './storage.mjs';
import {DatabaseSync} from 'node:sqlite';
const check=(b,m)=>{if(!b)throw Error(m)},scope='a'.repeat(64),city=1,now=10000000;
const uid='resident-test-a',clerk='employee-test-b',outsider='other-test-c';
const person=(id)=>({cid:'formal-ci-'+id,generation:1,energy:80,bag:{},firm:null,role:null,xp:{},work:null,suspended:false,review:[],history:[]});
const room='district-1-0:1',counter={room,x:420,y:250},desk={room,x:107,y:244};
function setup(){const s=create(now);s.people={[uid]:{...person(uid),homeTitle:{city:1,unit:'fixture-home-unit'}},[clerk]:{...person(clerk),firm:12,role:1,work:{done:false,offSite:false,last:now,elapsed:100}},[outsider]:person(outsider)};s.firms[12].staff=[clerk];return s}
const command=(op,p={})=>({type:'works',op,scope,request:'fixture-request',city,...p});
const run=(s,id,a,spot)=>municipalFormalAct(s,id,a,spot,check);
test('formal citizen -> formal municipal employee -> private receipt; no balance, property, identity or NPC changes',()=>{
 const s=setup(),original=structuredClone({treasury:s.treasury,firm:s.firms[12],npcs:s.npcs,home:s.people[uid].homeTitle,cid:s.people[uid].cid});
 assert.throws(()=>run(s,uid,command('municipal-submit',{kind:'residence-register'}),{room:'street',x:420,y:250}));
 assert.equal(run(s,uid,command('municipal-submit',{kind:'residence-register'}),counter)[0],0);
 assert.throws(()=>run(s,uid,command('municipal-submit',{kind:'residence-register'}),counter));
 const a=municipalView(s,uid,[city]);assert.equal(a.ownCases.length,1);assert.equal(a.ownCases[0].id,1);
 assert.equal(municipalView(s,outsider,[city]).ownCases.length,0);
 const c=municipalView(s,clerk,[city]);assert.equal(c.mayReview,city);assert.equal(c.queue.length,1);assert.ok(!JSON.stringify(c.queue).includes('formal-ci-'));
 assert.throws(()=>run(s,outsider,command('municipal-review',{caseId:1,revision:0}),desk));
 assert.throws(()=>run(s,clerk,command('municipal-review',{caseId:1,revision:0}),counter));
 assert.throws(()=>run(s,clerk,command('municipal-review',{caseId:1,revision:0,decision:'approved'}),desk));
 assert.equal(run(s,clerk,command('municipal-review',{caseId:1,revision:0}),desk)[0],0);
 assert.equal(municipalView(s,uid).ownCases[0].status,'accepted-for-review');assert.equal(municipalView(s,clerk).queue.length,0);
 assert.throws(()=>run(s,clerk,command('municipal-review',{caseId:1,revision:0}),desk));
 assert.deepEqual({treasury:s.treasury,firm:s.firms[12],npcs:s.npcs,home:s.people[uid].homeTitle,cid:s.people[uid].cid},original);
 assert.ok(!('municipalCases' in view(s,uid,[city]).me),'raw private cases must never leak through generic player projection');
});
test('missing materials, stale attendance, generation change, fake role and old account fail closed',()=>{
 const s=setup();s.people[uid].homeTitle.city=2;run(s,uid,command('municipal-submit',{kind:'residence-correction'}),counter);
 s.people[clerk].work.offSite=true;assert.throws(()=>run(s,clerk,command('municipal-review',{caseId:1,revision:0}),desk));
 s.people[clerk].work.offSite=false;s.people[clerk].work.last=now-600001;assert.throws(()=>run(s,clerk,command('municipal-review',{caseId:1,revision:0}),desk));
 s.people[clerk].work.last=now;s.firms[12].staff=[];assert.throws(()=>run(s,clerk,command('municipal-review',{caseId:1,revision:0}),desk));
 s.firms[12].staff=[clerk];run(s,clerk,command('municipal-review',{caseId:1,revision:0}),desk);assert.equal(municipalView(s,uid).ownCases[0].status,'returned-incomplete');
 run(s,uid,command('municipal-submit',{kind:'identity-copy'}),counter);s.people[uid].generation=2;assert.throws(()=>run(s,clerk,command('municipal-review',{caseId:2,revision:0}),desk));assert.equal(municipalView(s,uid).ownCases.length,0);
 delete s.people[outsider].generation;assert.equal(municipalView(s,outsider).available,true);run(s,outsider,command('municipal-submit',{kind:'identity-copy'}),counter);assert.equal(municipalView(s,outsider).ownCases.length,1);
 delete s.people[outsider].cid;assert.equal(municipalView(s,outsider).available,false);assert.throws(()=>run(s,outsider,command('municipal-submit',{kind:'identity-copy'}),counter));
});
test('actual model action routes and persists through existing formal state storage, ordinary sandbox denied',async()=>{
 const s=setup();
 assert.throws(()=>act(s,uid,command('municipal-submit',{kind:'identity-copy'}),null,counter,[],null,null,null,false));
 assert.equal(act(s,uid,command('municipal-submit',{kind:'identity-copy'}),null,counter,[],null,null,null,true),0);
 assert.equal(act(s,clerk,command('municipal-review',{caseId:1,revision:0}),null,desk,[],null,null,null,true),0);
 const native=new DatabaseSync(':memory:');native.exec('CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));');
 const db={prepare(sql){const statement=native.prepare(sql);let params=[];return{bind(...p){params=p;return this},run(){return statement.run(...params)},all(){return{results:statement.all(...params)}}}}};
 for(const q of writeState(db,s,12))q.run();
 const loaded=await readState(db);assert.equal(loaded.version,12);assert.equal(municipalView(loaded.state,uid).ownCases[0].status,'accepted-for-review');assert.equal(municipalView(loaded.state,outsider).ownCases.length,0);native.close();
});
