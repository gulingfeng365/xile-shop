import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {qaHelmetAuthority,stageQaHelmet,postValidateQaHelmet,verifyQaHelmetNativeReceipt} from './world63-qa-helmet-domain.mjs';
import {armoryAction} from './armory.mjs';
import {act as modelAct} from './model.mjs';
import {armorTiers} from '../../site/city2d-gear-catalog.js';
import {writeState,readState} from './storage.mjs';

const uid='fixture-qa1',cid='fixture-character',model='helmet-lv1',spec=armorTiers[model],host='qa1.xn--fjqs1p.shop';
const ids={issue:'00000000-0000-4000-8000-000000000001',stow:'00000000-0000-4000-8000-000000000002',reequip:'00000000-0000-4000-8000-000000000003'};
const base=()=>({cid,generation:2,bag:{},energy:70,fitness:50,history:[],health:71,xp:{},firm:null,role:null,work:null,suspended:false,review:[]});
const grant=(phase='issue',allowEmptyInitialization=phase==='issue')=>({startsAt:1000,expiresAt:6000,actor:{host,uid,cid,generation:2},scene:{room:'street',x:100,y:200,radius:16},phase,requests:{...ids},allowEmptyInitialization,allowPassiveUnassignedCall:false,passiveCallHash:null});
const receipts=()=>({issue:null,stow:null,reequip:null});
const command=(phase='issue')=>({type:'armory',op:phase==='stow'?'stow':'issue',model,request:ids[phase]});
const clone=o=>JSON.parse(JSON.stringify(o));
const context=(actor=base(),phase='issue',prior=receipts())=>({grant:grant(phase),uid,actor,command:command(phase),receipts:prior,worldVersion:20,worldMs:2000,now:2000,spot:{room:'street',x:100,y:200,alias:'fictional-test'}});
const stage=args=>stageQaHelmet(args,qaHelmetAuthority);
const post=(s,a,delta=0,payout=null)=>postValidateQaHelmet(s,{actor:a,delta,payout},qaHelmetAuthority);
function act(args,s){
 const actor=clone(s.preparedActor),world={now:args.worldMs,people:{[uid]:actor}};
 const [delta,message]=armoryAction(world,actor,s.command,args.spot,(b,m)=>{if(!b)throw Error(m)},[],()=>{throw Error('other-role action is forbidden')},uid);
 // The existing model.act appends the actual domain message, max 12.
 actor.history.unshift(message);actor.history.length=Math.min(12,actor.history.length);
 return {actor,delta};
}
function receipt(phase,version,worldMs){return {actor:uid,request_id:ids[phase],command:JSON.stringify(command(phase)),delta:0,version,world_ms:worldMs}}

test('ordinary domain without staged initialization creates additional defaults; authority must explicitly approve a zero-stock container',()=>{
 const original=base(),q=context(original);
 // Existing ordinary legitimate domain initialization is the issue: it is
 // not equivalent to the narrower one-item acceptance scope.
 const other=clone(original),world={now:q.worldMs,people:{[uid]:other}};
 armoryAction(world,other,q.command,q.spot,(yes,label)=>{if(!yes)throw Error(label)},[],()=>null,uid);
 assert.equal(other.armory.gear.owned[model],1);
 assert.ok(Number(other.armory.ammo)>0||Object.values(other.armory.ammoByType??{}).some(n=>Number(n)>0));
 const denied=stage({...q,grant:grant('issue',false)});assert.equal(denied.ok,false);assert.equal(denied.reason,'initialization-not-approved');
 assert.deepEqual(original,base());
 const s=stage(q);assert.equal(s.ok,true);
 assert.deepEqual(s.preparedActor.armory,{items:{},parts:0,selected:null,reputation:100,records:[],ammo:0,ammoByType:{},gear:{owned:{},worn:{}}});
 const r=act(q,s);assert.ok(post(s,r.actor,r.delta));
 assert.deepEqual(r.actor.armory.gear.owned,{[model]:1});
 assert.equal(r.actor.armory.ammo,0);assert.deepEqual(r.actor.armory.ammoByType,{});
 assert.deepEqual(r.actor.armory.items,{});assert.equal(r.actor.health,original.health);
 assert.equal(Object.hasOwn(r.actor.vitals,'natural'),false);assert.deepEqual(original,base());
});
test('existing lawful containers preserve other opaque owned assets and original bounded history',()=>{
 const actor=base();actor.history=Array.from({length:12},(_,i)=>'prior-'+i);
 actor.armory={items:{},parts:3,selected:null,reputation:87,records:[],ammo:0,ammoByType:{},gear:{owned:{fixture_other:2},worn:{}}};
 const q={...context(actor),grant:grant('issue',false)};
 const s=stage(q),r=act(q,s);assert.ok(post(s,r.actor,r.delta));assert.equal(r.actor.armory.gear.owned.fixture_other,2);
 assert.equal(r.actor.armory.parts,3);assert.equal(r.actor.armory.reputation,87);assert.equal(r.actor.history.length,12);
 const lazy=clone(actor);delete lazy.armory.gear;
 const lq={...context(lazy),grant:grant('issue',false)},ls=stage(lq);assert.ok(ls.ok);
 assert.deepEqual(ls.preparedActor,lazy);const lr=act(lq,ls);assert.ok(post(ls,lr.actor,lr.delta));assert.deepEqual(lr.actor.armory.gear.owned,{[model]:1});
});
test('actual domain issue/stow/reequip survives native SQLite serialization with exactly three zero-delta receipts and one helmet',async t=>{
 const sqlite=new DatabaseSync(':memory:');t.after(()=>sqlite.close());
 sqlite.exec('CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER,PRIMARY KEY(actor,request_id));CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY,deposit INTEGER,frozen INTEGER)');
 sqlite.prepare('INSERT INTO bank_accounts VALUES(?,?,?)').run(uid,100,0);
 const db={prepare(sql){const stmt=sqlite.prepare(sql);return {first:async()=>stmt.get(),all:async()=>({results:stmt.all()}),bind:(...v)=>({run:()=>stmt.run(...v)})}}};
 let actor=base(),fullWorld={people:{[uid]:actor},npcs:[],now:1900},version=20;
 for(const stmt of writeState(db,fullWorld,version))stmt.run();
 const prior=receipts(),getReceipt=id=>sqlite.prepare('SELECT * FROM society_receipts WHERE actor=? AND request_id=?').get(uid,id)??null;
 for(const phase of ['issue','stow','reequip']){
  const current=await readState(db);actor=current.state.people[uid];
  const q={...context(actor,phase,prior),worldVersion:current.version,worldMs:current.state.now+10};
  const s=stage(q);assert.ok(s.ok,s.reason);assert.equal(s.replay,false);
  const r=act(q,s);assert.ok(post(s,r.actor,r.delta));
  const rec=receipt(phase,current.version+1,q.worldMs);
  sqlite.exec('BEGIN');
  for(const stmt of writeState(db,{...current.state,people:{[uid]:r.actor},now:q.worldMs},rec.version,current.previous))stmt.run();
  sqlite.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run(rec.actor,rec.request_id,rec.command,rec.delta,rec.version,rec.world_ms);
  sqlite.exec('COMMIT');
  prior[phase]=getReceipt(ids[phase]);
  assert.ok(verifyQaHelmetNativeReceipt(prior[phase],q.grant,rec.version,rec.world_ms,qaHelmetAuthority));
  const saved=(await readState(db)).state.people[uid];assert.equal(saved.armory.gear.owned[model],1);
  if(phase==='stow'){assert.equal(saved.vitals.armor.head,undefined);assert.equal(saved.vitals.armorReserve[model],spec.max)}
  else{assert.equal(saved.vitals.armor.head.durability,spec.max);assert.equal(saved.vitals.armorReserve,undefined)}
  assert.equal(saved.health,71);assert.equal(saved.cid,cid);assert.equal(saved.generation,2);
  assert.equal(saved.armory.ammo,0);assert.deepEqual(saved.armory.items,{});assert.deepEqual(saved.armory.ammoByType,{});
  const replay=stage({...q,actor:saved,receipts:{...prior},worldVersion:rec.version,worldMs:rec.world_ms});
  assert.equal(replay.ok,true);assert.equal(replay.replay,true);assert.ok(post(replay,clone(saved)));
 }
 const bank=sqlite.prepare('SELECT deposit,frozen FROM bank_accounts WHERE user_id=?').get(uid);
 assert.equal(bank.deposit,100);assert.equal(bank.frozen,0);
 assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM society_receipts WHERE actor=? AND delta=0').get(uid).n,3);
 assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM society_receipts WHERE actor=? AND delta<>0').get(uid).n,0);
});
test('scope, command, lifetime, active condition and malformed data fail closed without mutation',()=>{
 const q=context(),g=q.grant;
 for(const wrong of [
  {...q,uid:'foreign'},
  {...q,actor:{...base(),generation:3}},
  {...q,actor:{...base(),cid:'foreign'}},
  {...q,grant:{...g,actor:{...g.actor,host:'unapproved.invalid'}}},
  {...q,grant:{...g,expiresAt:g.startsAt+5*60*1000+1}},
  {...q,now:g.expiresAt},
  {...q,grant:{...g,scene:{...g.scene,radius:33}}},
  {...q,spot:{...q.spot,x:1000}},
  {...q,spot:null},
  {...q,command:{...q.command,model:'nonhelmet'}},
  {...q,command:{...q.command,op:'unapproved'}},
  {...q,command:{...q.command,position:{x:0,y:0}}},
  {...q,grant:{...g,requests:{...ids,stow:ids.issue}}},
  {...q,actor:{...base(),incident:{stage:'active'}}},
  {...q,actor:{...base(),effort:{running:true}}},
  {...q,actor:{...base(),health:0}},
  {...q,actor:{...base(),armory:{items:null}}},
  {...q,actor:{...base(),vitals:{armorReserve:null}}},
  {...q,actor:{...base(),vitals:{protection:{legacy:true}}}},
  {...q,actor:{...base(),bag:{[model]:1}}},
  {...q,actor:{...base(),armory:{items:{[model]:{}},parts:0,selected:null,reputation:100,records:[],ammo:0,ammoByType:{},gear:{owned:{},worn:{}}}}},
  {...q,actor:{...base(),armory:{items:{},parts:0,selected:null,reputation:100,records:[],ammo:0,ammoByType:{},gear:{owned:{},worn:{head:model}}}}},
  {...q,actor:{...base(),vitals:{armor:{head:{key:model,durability:0}}}}},
 ]){const snapshot=clone(wrong.actor);assert.equal(stage(wrong).ok,false);assert.deepEqual(wrong.actor,snapshot)}
 assert.equal(stageQaHelmet(q,Symbol('other')).ok,false);
 assert.equal(stageQaHelmet(undefined,qaHelmetAuthority).ok,false);
});
test('missing, mismatched, reordered, nonzero or future receipts and same issuance without a native receipt refuse',()=>{
 const q=context(),s=stage(q),r=act(q,s),actor=r.actor,issue=receipt('issue',21,2000);
 assert.equal(stage({...q,actor}).ok,false);
 const next={...context(actor,'stow',{...receipts(),issue}),worldVersion:21,worldMs:2010};
 assert.ok(stage(next).ok);
 for(const bad of [{...issue,delta:1},{...issue,extra:true},{...issue,actor:'other'},{...issue,request_id:ids.stow},{...issue,version:22},{...issue,world_ms:2011},{...issue,command:JSON.stringify(command('stow'))},null]){
  assert.equal(stage({...next,receipts:{...receipts(),issue:bad}}).ok,false)
 }
 assert.equal(stage({...next,receipts:{issue,stow:null,reequip:receipt('reequip',21,2000)}}).ok,false);
 assert.equal(stage({...context(actor,'reequip',{issue,stow:receipt('stow',20,1999),reequip:null}),worldVersion:21}).ok,false);
});
test('postcondition rejects any unapproved personal asset, health, identity, audit, payout or delta change',()=>{
 const q=context(),s=stage(q),r=act(q,s),actor=r.actor;
 const mutations=[
  p=>{p.bag.fixture=1},p=>{p.armory.ammo=1},p=>{p.armory.parts++},p=>{p.armory.gear.owned[model]++},
  p=>{p.armory.gear.owned.fixture=1},p=>{p.armory.ammoByType.fixture=1},p=>{p.health++},
  p=>{p.vitals.natural=0},p=>{p.vitals.armor.head.durability=0},p=>{p.generation++},
  p=>{p.history[0]='unexpected'},p=>{p.armory.lastSpot.x=999}
 ];
 for(const mutate of mutations){const changed=clone(actor);mutate(changed);assert.equal(post(s,changed),false)}
 assert.equal(post(s,actor,1),false);assert.equal(post(s,actor,0,{other:true}),false);
 assert.equal(post({...s},actor),false);assert.ok(post(s,actor));
});

test('complete current model.act path uses the approved neutral preparation without another world or personal asset change',()=>{
 const q=context(),s=stage(q);assert.ok(s.ok);
 const actor=clone(s.preparedActor),world={now:q.worldMs,people:{[uid]:actor},firms:[],npcs:[],projects:[],districts:[],news:[],treasury:100};
 const outerBefore=clone({...world,people:{}});
 const delta=modelAct(world,uid,s.command,()=>{throw Error('unexpected payout')},q.spot,[],null,null,null,true);
 assert.ok(post(s,world.people[uid],delta));
 assert.deepEqual({...world,people:{}},outerBefore);
});

const passive=()=>({at:1900,kind:'help',status:'awaiting-review',location:{room:'street',x:90,y:190},subjectScope:[2,cid],number:1});
const allowPassive=(g)=>({...g,allowPassiveUnassignedCall:true,passiveCallHash:'a'.repeat(64)});
test('only a separately approved, untouched current-life passive old help call can coexist; its exact content across all phases remains unchanged',()=>{
 const original={...base(),health:100};original.policeCall=passive();
 assert.equal(stage(context(original)).ok,false);
 assert.equal(stage({...context(base()),grant:allowPassive(grant())}).ok,false);
 let actor=clone(original),seen=receipts(),version=20,worldMs=2000;
 for(const phase of ['issue','stow','reequip']){
  const q={...context(actor,phase,seen),grant:allowPassive(grant(phase)),worldVersion:version,worldMs};
  const s=stage(q);assert.ok(s.ok,s.reason);
  assert.deepEqual(s.preparedActor.policeCall,original.policeCall);
  const r=act(q,s);assert.ok(post(s,r.actor,r.delta));
  const world={now:q.worldMs,people:{[uid]:clone(s.preparedActor)},firms:[],npcs:[],projects:[],districts:[],news:[],treasury:100};
  const delta=modelAct(world,uid,s.command,()=>{throw Error('unexpected payout')},q.spot,[],null,null,null,true);
  assert.ok(post(s,world.people[uid],delta));assert.deepEqual(world.people[uid].policeCall,original.policeCall);
  const changed=clone(r.actor);changed.policeCall.location.x+=1;assert.equal(post(s,changed),false);
  changed.policeCall=passive();changed.policeCall.review={actor:'other'};assert.equal(post(s,changed),false);
  actor=clone(r.actor);assert.deepEqual(actor.policeCall,original.policeCall);
  seen[phase]=receipt(phase,++version,worldMs);
  worldMs+=10;
 }
 assert.deepEqual(original.policeCall,passive());
});
test('passive-call exception alone refuses missing flag/hash, non-current scope, malformed report, existing authority and altered actor states',()=>{
 const original={...base(),health:100,policeCall:passive()},q={...context(original),grant:allowPassive(grant())};
 const omitted={...q.grant};delete omitted.allowPassiveUnassignedCall;
 const hashMissing={...q.grant};delete hashMissing.passiveCallHash;
 for(const g of [omitted,hashMissing,{...q.grant,allowPassiveUnassignedCall:false},{...q.grant,passiveCallHash:null},{...q.grant,passiveCallHash:'invalid'}])assert.equal(stage({...q,grant:g}).ok,false);
 const changes=[
  c=>{delete c.subjectScope},c=>{c.subjectScope=[1,cid]},c=>{c.subjectScope=[2,'other-life']},
  c=>{c.subjectScope=[2,cid,'extra']},c=>{c.review={actor:'other'}},c=>{c.dispatch={actor:'other'}},
  c=>{c.field={active:true}},c=>{c.status='resolved'},c=>{c.kind='other'},c=>{c.at=0},
  c=>{c.at=q.worldMs+1},c=>{c.number=0},c=>{c.location.x=NaN},c=>{c.privateReceipt='unexpected'}
 ];
 for(const change of changes){const actor=clone(original);change(actor.policeCall);assert.equal(stage({...q,actor}).ok,false)}
 for(const patch of [{work:{policeDispatch:{}}},{work:{policeReturn:{}}},{work:{policeTrace:{}}},{privatePoliceService:{}},
  {armory:{case:{stage:'active'}}},{combatKnockdown:{}},{incident:{stage:'active'}},{health:71}])
  assert.equal(stage({...q,actor:{...clone(original),...patch}}).ok,false);
 assert.deepEqual(original.policeCall,passive());
});
