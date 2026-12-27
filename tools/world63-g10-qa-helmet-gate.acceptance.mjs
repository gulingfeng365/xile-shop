import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {sandbox,guest} from '../development/society/preview.mjs';
import {create,act} from '../development/society/model.mjs';
import {readState,writeState} from '../development/society/storage.mjs';
import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';
import {authorizeWorld63} from '../development/society/world63-auth-entry.mjs';
import {gateQaManufacturingWrite} from '../development/society/world63-qa-manufacturing-write-gate.mjs';
import {gateQaHelmetWrite} from '../development/society/world63-qa-helmet-write-gate.mjs';
import {verifyQaHelmetNativeReceipt,qaHelmetAuthority} from '../development/society/world63-qa-helmet-domain.mjs';
import {address} from '../site/city2d-jobs.js';
import {streetTop,streetInset} from '../site/city2d-grid.js';
import {armorTiers} from '../site/city2d-gear-catalog.js';
// Only actual local synthetic Owner/SQLite; no network or formal data.
const main='https://helmet-fixture.invalid',qa=i=>'https://qa'+i+'.xn--fjqs1p.shop',host=i=>new URL(qa(i)).hostname,path='/api/world/world63/society',model='helmet-lv1',spec=armorTiers[model];
async function fixture(t,healthy=false){
 const env=sandbox(),base=1700000000000,clock={worldMs:base,motionMs:2000,paused:false,rate:1.5,protocol:'world63-dual-phase-v1',revision:1};
 t.after(()=>env.db.close());
 env.db.exec(readFileSync(new URL('../database/migrations/account-tools.sql',import.meta.url),'utf8'));
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)},XILE_OWNER_UID:'fixture-owner',WORLD63_QA_MANUFACTURING_ACTIVE:'owner-approved-qa-manufacturing-v1'});
 const [actor,other]=await Promise.all([guest(env.db),guest(env.db)]),s=create(base);
 for(const [i,u] of [[1,actor],[5,other]]){
  act(s,u.id,{type:'shop',firm:6,price:18});
  Object.assign(s.people[u.id],{cid:'helmet-fixture-cid-'+i,generation:2,health:healthy?100:71});
  env.db.prepare('UPDATE users SET username=? WHERE id=?').run('xile_qa_0'+i,u.id);
 }
 Object.assign(s.people[other.id],{firm:7,role:2});
 assert.equal(s.people[actor.id].armory,undefined);assert.equal(s.people[actor.id].vitals,undefined);
 await env.XILE_DB.batch(writeState(env.XILE_DB,s,1));
 const owner=world63OwnerEntry({}),station=address(0,1),scene={room:'street',x:station.i*840+420,y:streetTop(station.j)+streetInset(station.j)+280,radius:32};
 const identify=(u,i)=>({host:host(i),uid:u.id,cid:s.people[u.id].cid,generation:2});
 const {host:_h,...a1}=identify(actor,1),{host:_h5,...a5}=identify(other,5);
 env.WORLD63_QA_MANUFACTURING_SCOPE=JSON.stringify({qa1:a1,qa5:a5,factory:7,crossCityBuyer:18,localBuyer:null});
 const g={startsAt:Date.now()-1000,expiresAt:Date.now()+240000,actor:identify(actor,1),scene,phase:'issue',allowEmptyInitialization:true,allowPassiveUnassignedCall:false,passiveCallHash:null,requests:{issue:crypto.randomUUID(),stow:crypto.randomUUID(),reequip:crypto.randomUUID()}};
 const set=(grant=g,flag='owner-approved-qa-helmet-v1')=>{env.WORLD63_QA_ARMOR_ACTIVE=flag;env.WORLD63_QA_ARMOR_SCOPE=JSON.stringify(grant)};
 const req=(origin,u,b,tail='',headers={})=>new Request(origin+path+tail,{method:b?'POST':'GET',headers:{Origin:origin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+u.token,...headers},...(b?{body:JSON.stringify(b)}:{})});
 const post=(origin,u,b,tail='',headers={})=>owner.fetch(req(origin,u,b,tail,headers),env);
 const cmd=(op='issue',fields={})=>({type:'armory',op,model,request:crypto.randomUUID(),...fields});
 const ok=async(p,label)=>{const r=await p;assert.equal(r.status,200,label+': '+(await r.clone().text()).slice(0,160));return r.json()};
 const no=async(p,label,codes=[403,409,503])=>{const r=await p;assert.ok(codes.includes(r.status),label+': '+r.status+' '+(await r.clone().text()).slice(0,160));return r};
 const here=(u=actor,x=scene.x,y=scene.y)=>ok(post(main,u,{room:'street',x,y},'/presence'),'real local fixture walk');
 const read=()=>readState(env.XILE_DB).then(x=>x.state);
 const receipts=()=>env.db.prepare("SELECT actor,request_id,command,delta,version,world_ms FROM society_receipts WHERE actor=? AND request_id IN (?,?,?) ORDER BY version").all(actor.id,...Object.values(g.requests));
 await here();
 return {env,clock,actor,other,g,set,req,post,cmd,ok,no,here,read,receipts};
}
test('exact signed QA1 one helmet only, explicitly separate three stages with native receipts and same-stage replay',async t=>{
 const {env,actor,other,g,set,req,post,cmd,ok,no,here,read,receipts}=await fixture(t);
 const funds=env.db.prepare('SELECT * FROM bank_accounts ORDER BY user_id').all(),baseline=(await read()).people[actor.id];
 await no(post(qa(1),actor,cmd()),'default closed',[403]);
 set({...g,allowEmptyInitialization:false});await no(post(qa(1),actor,cmd()),'neutral initialization not explicitly granted');
 assert.equal((await read()).people[actor.id].armory,undefined);assert.equal(receipts().length,0);
 set();assert.equal((await gateQaManufacturingWrite(req(qa(1),actor,cmd()),env,authorizeWorld63)).allowed,false);
 for(const [origin,u,b,tail,headers] of [
  [qa(5),actor,cmd()],[qa(1),other,cmd()],[qa(1),actor,cmd('stow')],[qa(1),actor,cmd('issue',{model:'other'})],
  [qa(1),actor,cmd('issue',{extra:true})],[qa(1),actor,cmd(),'?crew=0,1'],
  [qa(1),actor,cmd(),'',{Origin:qa(5)}],[qa(1),actor,cmd(),'',{'X-Xile-Map-Mode':'wrong'}],
  [qa(1),actor,{type:'legal',op:'call',kind:'help',request:crypto.randomUUID()}]
 ])await no(post(origin,u,b,tail,headers),'outside exact helmet scope',[403,409]);
 set({...g,expiresAt:g.startsAt+300001});await no(post(qa(1),actor,cmd()),'overlong window',[403]);set();
 await here(actor,g.scene.x+100,g.scene.y);await no(post(qa(1),actor,cmd()),'out of approved scene');await here();
 const result=await Promise.all([ok(post(qa(1),actor,cmd()),'first legitimate issue'),ok(post(qa(1),actor,cmd()),'same canonical receipt')]);
 assert.equal(result.filter(x=>x.replay===true).length,1);let rows=receipts();assert.equal(rows.length,1);
 assert.ok(verifyQaHelmetNativeReceipt(rows[0],g,rows[0].version,rows[0].world_ms,qaHelmetAuthority));
 let p=(await read()).people[actor.id];assert.equal(p.armory.gear.owned[model],1);assert.equal(p.vitals.armor.head.key,model);assert.equal(p.vitals.armor.head.durability,spec.max);
 assert.deepEqual(p.armory.items,{});assert.deepEqual(p.armory.ammoByType,{});assert.equal(p.armory.ammo,0);assert.equal(p.armory.parts,0);
 assert.equal(p.health,baseline.health);assert.equal(p.cid,baseline.cid);assert.deepEqual(p.bag,baseline.bag);
 set(g,'off');await no(post(qa(1),actor,cmd('stow')),'closed between phases',[403]);
 const stow={...g,phase:'stow',allowEmptyInitialization:false};set(stow);await here();
 await no(post(qa(1),actor,cmd()),'stow phase no issue',[403]);
 await ok(post(qa(1),actor,cmd('stow')),'own helmet stow');
 assert.equal((await ok(post(qa(1),actor,cmd('stow')),'same stow replay')).replay,true);
 rows=receipts();assert.equal(rows.length,2);assert.ok(verifyQaHelmetNativeReceipt(rows[1],stow,rows[1].version,rows[1].world_ms,qaHelmetAuthority));
 p=(await read()).people[actor.id];assert.equal(p.vitals.armor.head,undefined);assert.equal(p.vitals.armorReserve[model],spec.max);
 set(g,'off');await no(post(qa(1),actor,cmd()),'again closed',[403]);
 const re={...g,phase:'reequip',allowEmptyInitialization:false};set(re);await here();
 await no(post(qa(1),actor,cmd('stow')),'reequip phase no stow',[403]);
 await ok(post(qa(1),actor,cmd()),'same owned helmet reequip');assert.equal((await ok(post(qa(1),actor,cmd()),'same rewear replay')).replay,true);
 rows=receipts();assert.equal(rows.length,3);assert.ok(verifyQaHelmetNativeReceipt(rows[2],re,rows[2].version,rows[2].world_ms,qaHelmetAuthority));
 p=(await read()).people[actor.id];assert.equal(p.armory.gear.owned[model],1);assert.equal(p.vitals.armor.head.durability,spec.max);
 assert.equal(p.vitals.armorReserve,undefined);assert.deepEqual(p.armory.items,{});assert.equal(p.armory.ammo,0);assert.deepEqual(p.bag,baseline.bag);assert.equal(p.health,baseline.health);
 assert.deepEqual(env.db.prepare('SELECT * FROM bank_accounts ORDER BY user_id').all(),funds);
 set(g,'off');await no(post(qa(1),actor,cmd()),'all gates closed',[403]);assert.equal(receipts().length,3);
});
test('native CAS rejects loss of original walking presence; no helmet or other default supplies survive failure',async t=>{
 const {env,actor,g,set,post,cmd,no,here,read,receipts,req}=await fixture(t);
 set({...g,phase:'reequip',allowEmptyInitialization:false});await no(post(qa(1),actor,cmd()),'no earlier native receipts');
 set({...g,actor:{...g.actor,generation:3}});await no(post(qa(1),actor,cmd()),'wrong generation',[403]);
 set();
 const signed=req(qa(1),actor,cmd());assert.equal((await gateQaHelmetWrite(signed,env,authorizeWorld63,()=>g.expiresAt)).allowed,false);
 const batch=env.XILE_DB.batch.bind(env.XILE_DB);let tampered=false;
 env.XILE_DB.batch=stmts=>{if(!tampered){tampered=true;env.db.prepare('DELETE FROM society_presence WHERE actor=?').run(actor.id)}return batch(stmts)};
 await no(post(qa(1),actor,cmd()),'walking sample independently disappears before CAS',[409,503]);assert.ok(tampered);
 assert.equal((await read()).people[actor.id].armory,undefined);assert.equal(receipts().length,0);
 env.XILE_DB.batch=batch;await here();
 set({...g,startsAt:Date.now()-60000,expiresAt:Date.now()-1});await no(post(qa(1),actor,cmd()),'expired real scope',[403]);
 assert.equal(receipts().length,0);
});

const stable=v=>JSON.stringify(v,(_k,o)=>o&&typeof o==='object'&&!Array.isArray(o)?Object.fromEntries(Object.keys(o).sort().map(k=>[k,o[k]])):o);
const fingerprint=v=>createHash('sha256').update(stable(v)).digest('hex');
test('separate gates reject simultaneously, manufacturing unchanged, old unassigned call stays byte identical through three genuine phases',async t=>{
 const {env,actor,other,g,set,req,post,cmd,ok,no,here,read,receipts}=await fixture(t,true);
 await ok(post(main,actor,{type:'legal',op:'call',kind:'help',request:crypto.randomUUID()}),'native local previously made help call');
 const call=structuredClone((await read()).people[actor.id].policeCall),hash=fingerprint(call);
 assert.equal(call.status,'awaiting-review');assert.deepEqual(call.subjectScope,[g.actor.generation,g.actor.cid]);assert.ok(call.number>0);
 const scoped={...g,allowPassiveUnassignedCall:true,passiveCallHash:hash};
 const legalReceipt=()=>env.db.prepare("SELECT actor,request_id,command,delta,version,world_ms FROM society_receipts WHERE actor=? AND CASE WHEN json_valid(command) THEN json_extract(command,'$.type')='legal' ELSE 0 END").all(actor.id),originalReceipt=legalReceipt();assert.equal(originalReceipt.length,1);
 set();await no(post(qa(1),actor,cmd()),'without explicit passive-call permission',[403,409]);
 set({...scoped,passiveCallHash:'0'.repeat(64)});await no(post(qa(1),actor,cmd()),'wrong private fingerprint',[403]);
 for(const active of ['owner-approved-qa-police-v1','owner-approved-qa-police-caller5-v1']){
  set(scoped);env.WORLD63_QA_POLICE_ACTIVE=active;
  await no(post(qa(1),actor,cmd()),'both test gates forbidden',[403]);
  assert.equal((await gateQaManufacturingWrite(req(qa(5),other,{type:'pulse',request:crypto.randomUUID()}),env,authorizeWorld63)).allowed,true);
 }delete env.WORLD63_QA_POLICE_ACTIVE;
 assert.equal(receipts().length,0);
 const raw=env.db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(actor.id).body;
 function writeCall(v){const p=JSON.parse(raw);p.policeCall=v;env.db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?").run(JSON.stringify(p),actor.id)}
 for(const fake of [{...call,subjectScope:undefined},{...call,subjectScope:[g.actor.generation,'different-character']},{...call,status:'review-assigned'}]){
  writeCall(fake);set({...scoped,passiveCallHash:fingerprint(JSON.parse(JSON.stringify(fake)))});
  await no(post(qa(1),actor,cmd()),'old call not current passive case');
 }
 writeCall(call);set(scoped);await here();
 for(const [phase,op] of [['issue','issue'],['stow','stow'],['reequip','issue']]){
  const grant={...scoped,phase,allowEmptyInitialization:phase==='issue'};set(grant);
  await ok(post(qa(1),actor,cmd(op)),'one approved existing helmet action');
  assert.equal(JSON.stringify((await read()).people[actor.id].policeCall),JSON.stringify(call));assert.deepEqual(legalReceipt(),originalReceipt);
  set(grant,'off');await no(post(qa(1),actor,cmd(op)),'closed after phase',[403]);
  await here();
 }
 assert.equal(receipts().length,3);
});
test('independent old call state mutation before native CAS rejects even without world version advance',async t=>{
 const {env,actor,g,set,post,cmd,ok,no,read,receipts}=await fixture(t,true);
 await ok(post(main,actor,{type:'legal',op:'call',kind:'help',request:crypto.randomUUID()}),'native local prior call');
 const before=structuredClone((await read()).people[actor.id].policeCall);
 set({...g,allowPassiveUnassignedCall:true,passiveCallHash:fingerprint(before)});
 const batch=env.XILE_DB.batch.bind(env.XILE_DB);let changed=false;
 env.XILE_DB.batch=stmts=>{if(!changed){
  changed=true;
  const p=JSON.parse(env.db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(actor.id).body);
  p.policeCall={...p.policeCall,status:'review-assigned'};
  env.db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?").run(JSON.stringify(p),actor.id);
 }return batch(stmts)};
 await no(post(qa(1),actor,cmd()),'independent legal state update prevents commit',[409,503]);assert.equal(changed,true);
 assert.equal(receipts().length,0);assert.equal((await read()).people[actor.id].armory,undefined);
 assert.equal((await read()).people[actor.id].policeCall.status,'review-assigned');
});
