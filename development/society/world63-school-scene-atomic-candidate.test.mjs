import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {sandbox,guest} from './preview.mjs';
import {writeState,readState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {create} from './model.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {registerReviewedSchoolSceneProvider} from '../map-versioning/rebuild/official/school-scene-shared-entry.mjs';
import {createBusinessSceneReader} from '../map-versioning/rebuild/official/business-scene-proof.mjs';
import {liveActor,lifeScope} from '../map-versioning/rebuild/official/actor.mjs';
import {createOwnerScene} from '../map-versioning/rebuild/owner-scene.mjs';
import {openMapSnapshot} from '../../site/city2d-map-reader.js';
import {nativeProjection} from '../../site/city2d-rebuild-native.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {createFloorVisit} from '../../site/city2d-rebuild-floor.js';
import {schools,tracks} from '../../site/city2d-schools.js';
import {requirePin} from '../../site/city2d-map-contract.js';
import {readPublicClock} from '../../site/city2d-world-calendar.js';
import {contains} from '../../site/city2d-rebuild-block.js';
import {localDay} from '../../site/city2d-leisure.js';
import {WALKING_PRESENCE_MS} from './presence.mjs';
const contracts={lifeScope,requirePin,readPublicClock,createFloorVisit,contains,schools,localDay,walkingPresenceMs:WALKING_PRESENCE_MS};
const root=process.env.XILE_ACTUAL_CIVIC_MAP;
const fixture=JSON.parse(readFileSync(new URL('../../tools/fixtures/YD-XL-XLC-YX-civic-door-moved.json',import.meta.url)));
const pin=fixture.pin,sha=x=>createHash('sha256').update(x).digest('hex');
if(root)assert.equal(sha(readFileSync(join(root,'districts',fixture.district+'.json'))),fixture.sourceDigest);
const school=schools[0],uni=schools.find(q=>q.city===0&&q.stage===3);
const origin='https://isolated-school-scene.invalid',bundleDigest=sha('isolated-bundle'),releaseDigest=sha('isolated-release');
const uidOf=user=>user.id;
async function setup(t,{target=school,energy=70,enrolled=true,provider=true}={}){
 const env=sandbox();t.after(()=>env.db.close());
 env.db.exec(readFileSync(new URL('../map-versioning/rebuild/official/journeys.sql',import.meta.url),'utf8'));
 // Original schema, entirely isolated, no motion receipt or new live table.
 env.db.exec(readFileSync(new URL('./world63-formal-motion-encounter-candidate.sql',import.meta.url),'utf8'));
 const db=env.db,one=await guest(db,100),two=await guest(db,100),clock={worldMs:10000,motionMs:1000,rate:1.5,paused:false,revision:3,protocol:'world63-dual-phase-v1'};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const state=create(clock.worldMs),student={school:target.index,mastery:45,diplomas:[],...(target.stage===3?{major:tracks[target.track].subjects[0]}:{})};
 state.people[one.id]={...newBlankPlayer(),cid:'fixture-school-one',generation:1,energy,...(enrolled?{students:{self:student}}:{})};
 state.people[two.id]={...newBlankPlayer(),cid:'fixture-school-two',generation:1,students:{self:structuredClone(student)}};
 const d1=env.XILE_DB,originalBatch=d1.batch.bind(d1);
 await originalBatch([d1.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind('','national-initial-world.formal.v1','initial-national-world',0,1,clock.worldMs),...writeState(d1,state,1)]);
 // Initial synthetic old street seed is just initial placement, never attendance.
 const view=await openMapSnapshot({pin,read:p=>readFileSync(join(root,p)),acceptCandidate:true}),lot=await view.locate(target.id,pin);
 assert.ok(lot&&lot.id===target.id);const original=nativeProjection(view).streets(expand(region(simulate(0)),0,()=>{}));
 for(const user of [one,two])db.prepare('INSERT INTO society_presence VALUES(?,?,?,?,?,?,?)').run(user.id,'fixture-'+user.id,'street',...lot.point,0,Date.now());
 let release=releaseDigest;const activeRelease=()=>release,readClock=async()=>({...clock}),redirects=new Map([[lot.district,[null,null,null,lot.id]]]);
 const actor=liveActor({view,original,readClock,activeRelease,redirects}),scene=createOwnerScene({view,original,openActor:actor});
 const ctx=user=>({user:user.id,action:'pose',pin,bundleDigest,releaseDigest});
 let reads=0,armed=null,failedFence=0;
 const asset={};
 const register=(resource=asset)=>registerReviewedSchoolSceneProvider(d1,{asset:resource,pin,bundleDigest,releaseDigest,activeRelease,contracts,open:async()=>{reads++;return {view,openActor:actor}}});
 if(provider){assert.equal(register(),true);assert.equal(register(),true)}
 const stop=()=>{release=null};t.after(stop);
 const app=world63OwnerEntry({});
 async function call(user,body){
  const headers={'If-Match':'"'+pin.manifestDigest+'"',Origin:origin,'Content-Type':'application/json'};
  const res=await scene(new Request(origin+'/scene/pose',{headers,...body?{method:'POST',body:JSON.stringify(body)}:{}}),env,ctx(user));
  const q=await res.json();assert.equal(res.status,200,JSON.stringify(q));assert.equal(q.ok,true,JSON.stringify(q));return q;
 }
 const advance=ms=>{clock.motionMs+=ms;clock.worldMs+=ms};
 async function along(user,p,route){
  assert.ok(route);
  for(let n=1;n<route.length;n++){
   const a=route[n-1],b=route[n],d=Math.hypot(a[0]-b[0],a[1]-b[1]),steps=Math.max(1,Math.ceil(d/150));
   for(let k=1;k<=steps;k++){advance(1700);p=await call(user,{pin,seq:p.pose.seq,action:'move',points:[[a[0]+(b[0]-a[0])*k/steps,a[1]+(b[1]-a[1])*k/steps]]})}
  }return p;
 }
 async function enter(user=one,level=1){
  let p=await call(user);assert.equal(p.pose.scene,'street');assert.deepEqual(p.pose.point,lot.point);
  advance(1000);p=await call(user,{pin,seq:p.pose.seq,action:'enter',door:lot.id,points:[]});
  if(level===2){const v=createFloorVisit({lot,level:1,point:p.pose.point});p=await along(user,p,v.planTo(...v.pose().plan.core));advance(1000);p=await call(user,{pin,seq:p.pose.seq,action:'level',level:2,points:[]})}
  const v=createFloorVisit({lot,level:p.pose.level,point:p.pose.point});
  const room=v.pose().plan.rooms.find(r=>r.kind===(level===1?'classroom':'practice'))??v.pose().plan.rooms.find(r=>r.kind==='seminar');
  assert.ok(room);return along(user,p,v.planTo(...room.point));
 }
 const opening=(p,user=one,extra={})=>({scope:p.scope,cid:user===one?'fixture-school-one':'fixture-school-two',generation:1,pin,seq:p.pose.seq,door:p.pose.door,level:p.pose.level,...extra});
 const schoolCmd=(p,id='isolated-attend-0001',op='attend',student='self',extra={})=>({type:'school',op,person:student,request:id,schoolScene:opening(p),...extra});
 async function send(user,body){
  const res=await app.fetch(new Request(origin+'/api/world/world63/society',{method:'POST',headers:{Cookie:'__Host-xile_session='+user.token,Origin:origin,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json'},body:JSON.stringify(body)}),env);
  return {status:res.status,body:await res.json()};
 }
 function records(user=one){
  const p=db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(user.id);
  const receipts=db.prepare("SELECT request_id,command,delta,version,world_ms FROM society_receipts WHERE actor=? ORDER BY version").all(user.id);
  return {player:JSON.parse(p.body),receipts,balance:db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(user.id).deposit,
   world:db.prepare('SELECT version,body FROM society_world').get(),presence:db.prepare('SELECT * FROM society_presence WHERE actor=?').get(user.id)};
 }
 // Race hook ONLY test adapter, after original processWorld built its actual
 // transaction SQL and immediately before SQLite executes its real guard.
 d1.batch=async statements=>{
  if(armed){const fn=armed;armed=null;await fn();try{return await originalBatch(statements)}catch(e){if(String(e.message).includes('society_conflict'))failedFence++;throw e}}
  return originalBatch(statements);
 };
 return {env,db,one,two,clock,lot,target,register,advance,call,enter,opening,schoolCmd,send,records,readState:()=>readState(d1),stop,reads:()=>reads,arm:fn=>armed=fn,failedFence:()=>failedFence};
}
test('original full school receipt transaction: actual signed school arrival and replay exactly one, old presence not rewritten',{skip:!root},async t=>{
 const f=await setup(t),p=await f.enter(),before=f.records();assert.equal(before.presence.room,'street');
 const legacy={type:'school',op:'attend',person:'self',request:'ordinary-old-no-position'};
 assert.equal((await f.send(f.one,legacy)).status,409);assert.deepEqual(f.records(),before);
 const cmd=f.schoolCmd(p);const response=await f.send(f.one,cmd);assert.equal(response.status,200,JSON.stringify(response.body));
 const q=f.records();assert.equal(q.player.energy,before.player.energy-3);assert.equal(q.player.students.self.coursework[school.stage].attend,1);assert.equal(q.balance,before.balance);assert.equal(q.receipts.length,1);assert.equal(q.receipts[0].delta,0);assert.deepEqual(q.presence,before.presence);
 assert.equal(q.receipts[0].request_id,cmd.request);assert.equal(JSON.parse(q.receipts[0].command).schoolScene.seq,p.pose.seq);
 assert.equal((await f.send(f.one,cmd)).status,200);assert.deepEqual(f.records(),q);
 assert.equal((await f.send(f.one,{...cmd,request:'second-same-school-day'})).status,409);assert.deepEqual(f.records(),q);
 assert.equal((await f.send(f.one,{...cmd,person:'child'})).status,409);assert.deepEqual(f.records(),q);
});
test('same-instance school owner rejects stale role/door/seq/expired and does not fall back to legacy presence; originally legal legacy still works',{skip:!root},async t=>{
 const f=await setup(t),p=await f.enter(),before=f.records(),cmd=f.schoolCmd(p);
 for(const extra of [{cid:'fixture-school-two'},{generation:2},{door:'wrong-school'},{level:2},{seq:p.pose.seq-1},{room:'wrong-room'},{pin:{...pin,revision:'wrong'}}]){
  assert.equal((await f.send(f.one,{...cmd,schoolScene:{...cmd.schoolScene,...extra}})).status,409);assert.deepEqual(f.records(),before);
 }
 const b=f.records(f.two);assert.equal((await f.send(f.two,cmd)).status,409);assert.deepEqual(f.records(f.two),b);
 f.advance(18001);assert.equal((await f.send(f.one,cmd)).status,409);assert.deepEqual(f.records(),before);
 // A claimed but invalid signed proof must stay refused, even if an old
 // legitimate position happens to remain in the separate legacy owner.
 f.db.prepare('UPDATE society_presence SET room=?,x=0,y=0,seen=? WHERE actor=?').run(school.id+':1',Date.now(),f.one.id);
 const legacyBefore=f.records();assert.equal((await f.send(f.one,cmd)).status,409);assert.deepEqual(f.records(),legacyBefore);
 f.stop();const old=await f.send(f.one,{type:'school',op:'attend',person:'self',request:'ordinary-legacy-0001'});assert.equal(old.status,200,JSON.stringify(old.body));
 assert.equal(f.records().player.energy,legacyBefore.player.energy-3);assert.equal(f.records().receipts.length,1);
});
test('real move races original atomic receipt and CAS rolls back every education/financial write',{skip:!root},async t=>{
 const f=await setup(t),p=await f.enter(),before=f.records(),cmd=f.schoolCmd(p);
 let afterMove;
 // Original actual map movement occurs after the original business batch was
 // prepared, but before its receipt insertion. Never mutate the scene JSON.
 f.arm(async()=>{f.advance(1000);afterMove=await f.call(f.one,{pin,seq:p.pose.seq,action:'move',points:[p.pose.point]})});
 const res=await f.send(f.one,cmd);assert.equal(res.status,409,JSON.stringify(res.body));assert.equal(f.failedFence(),1);assert.equal(afterMove.pose.seq,p.pose.seq+1);assert.deepEqual(f.records(),before);
 const good=await f.send(f.one,f.schoolCmd(afterMove,'isolated-attend-after-race'));assert.equal(good.status,200,JSON.stringify(good.body));assert.equal(f.records().receipts.length,1);assert.equal(f.records().player.energy,before.player.energy-3);
});
test('actual university second floor practice preserves original question/qualification and receipt, first floor denied',{skip:!root},async t=>{
 const f=await setup(t,{target:uni}),p=await f.enter(f.one,2),before=f.records();
 assert.equal((await f.send(f.one,f.schoolCmd(p,'wrong-attend-floor'))).status,409);assert.deepEqual(f.records(),before);
 const cmd=f.schoolCmd(p,'real-practice-at-school','practice'),res=await f.send(f.one,cmd);assert.equal(res.status,200,JSON.stringify(res.body));
 const q=f.records();assert.equal(q.player.students.self.question.practice,true);assert.equal(q.player.students.self.practice,undefined);assert.equal(q.player.energy,before.player.energy);assert.equal(q.receipts.length,1);assert.equal(q.receipts[0].delta,0);assert.equal(q.balance,before.balance);
 assert.equal((await f.send(f.one,cmd)).status,200);assert.deepEqual(f.records(),q);
 assert.equal((await f.send(f.one,{...cmd,request:'second-practice-open'})).status,409);assert.deepEqual(f.records(),q);
});
test('original low-energy/no enrolment, provider missing, and forged market proof never acquire school permission',{skip:!root},async t=>{
 for(const opts of [{energy:2},{enrolled:false},{provider:false}]){
  const f=await setup(t,opts),p=await f.enter(),before=f.records();
  assert.equal((await f.send(f.one,f.schoolCmd(p,'bad-original-eligibility'))).status,409);assert.deepEqual(f.records(),before);
  const cmd={type:'produce',op:'buy',city:0,index:0,price:5,item:'小白菜',request:'produce-not-school',schoolScene:f.opening(p)};
  assert.equal((await f.send(f.one,cmd)).status,409);assert.deepEqual(f.records(),before);
 }
});

test('parallel same original signed school command uses original receipt idempotence, never double study or energy',{skip:!root},async t=>{
 const f=await setup(t),p=await f.enter(),before=f.records(),cmd=f.schoolCmd(p,'same-concurrent-school-001');
 const replies=await Promise.all([f.send(f.one,cmd),f.send(f.one,cmd)]);
 assert.ok(replies.some(q=>q.status===200));assert.ok(replies.every(q=>q.status===200||q.status===409));
 const after=f.records();assert.equal(after.player.energy,before.player.energy-3);assert.equal(after.player.students.self.coursework[school.stage].attend,1);assert.equal(after.receipts.length,1);assert.equal(after.receipts[0].request_id,cmd.request);assert.equal(after.balance,before.balance);
 assert.equal((await f.send(f.one,cmd)).status,200);assert.deepEqual(f.records(),after);
});

// Optional exact packed school function fragment, extracted privately from
// hash-checked R1033/R1035 main. Not an import/execution of the production
// Worker. The actual new function receives the SAME compiled shared brand.
test('actual R1033 packed school function A/B with actual signed original owner compiled location brand',{skip:!root||!process.env.XILE_R1033_PACKED_EDU},async t=>{
 const packed=process.env.XILE_R1033_PACKED_EDU,load=(name,hash)=>{const s=readFileSync(join(packed,name),'utf8');assert.equal(sha(s),hash);return s};
 const helper=load('.packed-school-original-helpers.js','da0ac17394b0336fa3e9fc54c19705bbdfd8a93ccea606a4c6821fe69f209558');
 const old=load('.packed-syntax-school-old.mjs','224bc6001beb295b43972bba5bd24d1d9ee6b83420e71d668d72488a817a4e3b');
 const next=load('.packed-syntax-school-new.mjs','12767ae3c46e2d298c4bf9d65215a83fddb41ab5d2a75558f0aacf13e5b8522b');
 const dep=await import('../map-versioning/rebuild/official/school-scene-shared-entry.mjs');
 const {schooling}=await import('./qualifications.mjs');
 const packedSchool=src=>Function('k','W0','y0','__xlSchoolSceneAtomic',helper+'\n'+src+'\nreturn r7;')(true,schools,localDay,dep);
 const check=(v,why)=>{if(!v)throw Error(why)};
 for(const [target,op,level] of [[school,'attend',1],[uni,'practice',2]]){
  const f=await setup(t,{target}),p=await f.enter(f.one,level),before=f.records(),cmd=f.schoolCmd(p,'packed-edu-'+op+'-001',op);
  const proof=await dep.readSchoolSceneCandidate(f.env,f.one.id,cmd,before.player,cmd.schoolScene.scope,before.world.version,f.clock);assert.ok(proof);
  const legacy={room:target.id+':'+level},street={room:'street'},clocked=create(f.clock.worldMs),oldFn=packedSchool(old),newFn=packedSchool(next);
  assert.throws(()=>oldFn(structuredClone(clocked),structuredClone(before.player),cmd,street,check,proof.location));
  assert.throws(()=>newFn(structuredClone(clocked),structuredClone(before.player),cmd,street,check,{...proof.location}));
  const student=structuredClone(before.player),expected=structuredClone(before.player),a=structuredClone(clocked),b=structuredClone(clocked);
  assert.equal(newFn(a,student,cmd,street,check,proof.location),schooling(b,expected,cmd,legacy,check));
  assert.deepEqual(student,expected);assert.equal(a.nextPaper,b.nextPaper);
  const originalStudent=structuredClone(before.player),newLegacy=structuredClone(before.player);
  assert.equal(oldFn(structuredClone(clocked),originalStudent,cmd,legacy,check),newFn(structuredClone(clocked),newLegacy,cmd,legacy,check));assert.deepEqual(originalStudent,newLegacy);
  assert.deepEqual(f.records(),before);
 }
});

test('failed registration revokes a pending fence and subsequent signed requests',{skip:!root},async t=>{
 const f=await setup(t),p=await f.enter(),before=f.records(),cmd=f.schoolCmd(p,'revoked-school-owner-001');
 const {readSchoolSceneCandidate}=await import('../map-versioning/rebuild/official/school-scene-shared-entry.mjs');
 const proof=await readSchoolSceneCandidate(f.env,f.one.id,cmd,before.player,cmd.schoolScene.scope,before.world.version,f.clock);
 assert.ok(proof);
 assert.equal(f.register(null),false);
 assert.equal(await proof.finish(),null);
 assert.equal((await f.send(f.one,cmd)).status,409);
 assert.deepEqual(f.records(),before);
});
