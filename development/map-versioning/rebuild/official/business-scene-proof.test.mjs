import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {database} from './isolated.mjs';
import {liveActor,lifeScope} from './actor.mjs';
import {createOwnerScene} from '../owner-scene.mjs';
import {createBusinessSceneReader} from './business-scene-proof.mjs';
import {openMapSnapshot} from '../../../../site/city2d-map-reader.js';
import {createFloorVisit} from '../../../../site/city2d-rebuild-floor.js';
import {schools,tracks} from '../../../../site/city2d-schools.js';
import {address,towns} from '../../../../site/city2d-jobs.js';
import {nativeProjection} from '../../../../site/city2d-rebuild-native.js';
import {region,simulate} from '../../../../site/city2d-region.js';
import {expand} from '../../../../site/city2d-roam.js';
import {schooling} from '../../../society/qualifications.mjs';
import {produceTrade,bazaars} from '../../../society/market.mjs';
import {create} from '../../../society/model.mjs';
import {newBlankPlayer} from '../../../society/player-shape.mjs';
import {counters} from '../../../../site/city2d-market.js';
import {requirePin} from '../../../../site/city2d-map-contract.js';
import {readPublicClock} from '../../../../site/city2d-world-calendar.js';
import {contains} from '../../../../site/city2d-rebuild-block.js';
import {localDay} from '../../../../site/city2d-leisure.js';
import {WALKING_PRESENCE_MS} from '../../../society/presence.mjs';
const contracts={lifeScope,requirePin,readPublicClock,createFloorVisit,contains,schools,localDay,walkingPresenceMs:WALKING_PRESENCE_MS,market:{address,towns,counters}};
const root=process.env.XILE_ACTUAL_CIVIC_MAP;
const fixture=JSON.parse(readFileSync(new URL('../../../../tools/fixtures/YD-XL-XLC-YX-civic-door-moved.json',import.meta.url)));
const sha=x=>createHash('sha256').update(x).digest('hex');
const pin=fixture.pin,school=schools[0],market=address(0,10);
const source=root&&readFileSync(join(root,'districts',fixture.district+'.json'));
if(source)assert.equal(sha(source),fixture.sourceDigest);
const bundleDigest=sha('synthetic official-map bundle'),releaseDigest=sha('synthetic official-map release');
const origin='https://isolated.invalid';
const check=(v,why)=>{if(!v)throw Error(why)};
const student={school:school.index,mastery:10,diplomas:[]};
const request='test-school-attend-001',schoolCommand={type:'school',op:'attend',person:'self',request};
const mapCommand={type:'produce',op:'buy',city:0,index:0,item:'小白菜',price:5,request:'test-market-buy-001'};
async function setup(t,door,{seedIndoor=false,learner=student}={}){
 const view=await openMapSnapshot({pin,read:p=>readFileSync(join(root,p)),acceptCandidate:true});
 const original=nativeProjection(view).streets(expand(region(simulate(0)),0,()=>{}));
 const lot=await view.locate(door,pin);assert.ok(lot&&lot.id===door);
 const {db,d1,set}=database(t);set('one',{students:{self:learner}});set('two',{students:{self:learner}});
 // Isolated original actor's legacy street seed only; not a business
 // presence proof. The tested map owner must actually enter and move.
 for(const user of ['one','two'])db.prepare('INSERT INTO society_presence VALUES(?,?,?,?,?,?)').run(user,seedIndoor?door+':1':'street',...lot.point,0,Date.now());
 let release=releaseDigest;
 const clock={motionMs:1000,worldMs:15000,rate:1.5,paused:false,protocol:'world63-dual-phase-v1',revision:1};
 const readClock=async()=>({...clock}),activeRelease=()=>release;
 const redirects=new Map([[lot.district,[null,null,null,lot.id]]]);
 const openActor=liveActor({view,original,readClock,activeRelease,redirects});
 const scene=createOwnerScene({view,original,openActor});
 let reads=0,revokeAtSelect=false;
 const readDb={prepare(sql){
  assert.match(sql.trim(),/^SELECT/i);reads++;
  if(revokeAtSelect&&sql.includes('actorRevision')&&sql.includes('parentRevision'))release=null;
  return d1.prepare(sql);
 }};
 const env={XILE_DB:d1},readEnv={XILE_DB:readDb};
 const ctx=user=>({user,action:'pose',pin,bundleDigest,releaseDigest});
 async function call(user,body){
  const headers={'If-Match':'"'+pin.manifestDigest+'"','Origin':origin,'Content-Type':'application/json'};
  let response=await scene(new Request(origin+'/scene/pose',{headers,...body?{method:'POST',body:JSON.stringify(body)}:{}}),env,ctx(user));
  const ans=await response.json();assert.equal(response.status,200,JSON.stringify(ans));assert.equal(ans.ok,true,JSON.stringify(ans));return ans;
 }
 const reader=createBusinessSceneReader({view,openActor,activeRelease,contracts});
 const advance=ms=>{clock.motionMs+=ms;clock.worldMs+=ms};
 function snapshot(){return JSON.stringify({people:db.prepare('SELECT * FROM society_entities ORDER BY entity_id').all(),world:db.prepare('SELECT * FROM society_world').all(),receipts:db.prepare('SELECT * FROM society_receipts ORDER BY version').all(),scenes:db.prepare('SELECT * FROM world63_map_journeys_v1 ORDER BY scope').all(),presence:db.prepare('SELECT * FROM society_presence ORDER BY actor').all()})}
 function args(p,user='one',extra={}){return {scope:p.scope,cid:'person-'+user,generation:1,pin,seq:p.pose.seq,door:p.pose.door,level:p.pose.level,...extra}}
 async function enter(user='one'){
  let p=await call(user);assert.equal(p.pose.scene,'street');assert.deepEqual(p.pose.point,lot.point);
  advance(1000);p=await call(user,{pin,seq:p.pose.seq,action:'enter',door,points:[]});
  assert.equal(p.pose.scene,'indoor');assert.equal(p.pose.door,door);return p;
 }
 async function along(p,route,user='one'){
  assert.ok(route,'actual room route');
  for(let n=1;n<route.length;n++){
   const a=route[n-1],b=route[n],d=Math.hypot(a[0]-b[0],a[1]-b[1]),steps=Math.max(1,Math.ceil(d/150));
   for(let k=1;k<=steps;k++){advance(1700);p=await call(user,{pin,seq:p.pose.seq,action:'move',points:[[a[0]+(b[0]-a[0])*k/steps,a[1]+(b[1]-a[1])*k/steps]]})}
  }return p;
 }
 async function walk(p,kind,user='one'){
  const visit=createFloorVisit({lot,level:p.pose.level,point:p.pose.point});
  const rooms=visit.pose().plan.rooms.filter(r=>r.kind===kind);
  return along(p,rooms.map(r=>visit.planTo(...r.point)).find(Boolean),user);
 }
 async function goLevel(p,level,user='one'){
  const visit=createFloorVisit({lot,level:p.pose.level,point:p.pose.point});
  p=await along(p,visit.planTo(...visit.pose().plan.core),user);advance(1000);
  return call(user,{pin,seq:p.pose.seq,action:'level',level,points:[]});
 }
 return {db,view,lot,clock,ctx,call,reader,readEnv,advance,snapshot,args,enter,walk,goLevel,set,stop:()=>release=null,revokeDuringRead:()=>{revokeAtSelect=true},reads:()=>reads};
}
test('original attendance/produce guards positive and negative, unchanged original fees/stock/student checks',()=>{
 const s=create(0),p=newBlankPlayer();p.students={self:structuredClone(student)};
 assert.throws(()=>schooling(s,p,schoolCommand,{room:'other:1'},check),/前往所读学校/);
 assert.throws(()=>schooling(s,p,schoolCommand,{room:school.id+':2'},check),/前往所读学校/);
 schooling(s,p,schoolCommand,{room:school.id+':1'},check);assert.equal(p.students.self.attend,0);assert.equal(p.energy,67);
 assert.throws(()=>schooling(s,p,schoolCommand,{room:school.id+':1'},check),/今天已经完成/);
 const q=bazaars(s,[0])[0].find(q=>q.available);assert.ok(q);
 const cmd={type:'produce',op:'buy',city:0,index:q.index,price:q.price,item:q.item},booth=counters[q.index];
 assert.throws(()=>produceTrade(s,p,cmd,{room:market.id+':1',x:booth.x+100,y:booth.y},check),/请走到/);
 assert.throws(()=>produceTrade(s,p,{...cmd,price:q.price+1},{room:market.id+':1',x:booth.x,y:booth.y},check),/行情已变/);
 const stock=s.firms[10].stock;const [delta]=produceTrade(s,p,cmd,{room:market.id+':1',x:booth.x,y:booth.y},check);
 assert.equal(delta,-q.price);assert.equal(p.basket[q.item],1);assert.equal(s.firms[10].stock,stock-1);
});
test('actual signed school owner commits entry and movement, private read only; rejects stale/cross-life/door/command/clock and replay',{skip:!root},async t=>{
 const f=await setup(t,school.id);let p=await f.enter();
 // The explicit real threshold here follows a projected street; its signed
 // seq=2 is already a genuine current-map action. The separate initial
 // indoor legacy projection case below proves seq=1 remains unavailable.
 assert.ok(p.pose.seq>=2);
 p=await f.walk(p,'classroom');const before=f.snapshot();
 const proof=await f.reader.readCurrent(f.readEnv,f.ctx('one'),f.args(p),schoolCommand);
 assert.ok(proof);assert.equal(proof.verified,true);assert.equal(proof.source.school,school.index);assert.equal(proof.schoolLocationEquivalent,true);
 assert.equal(proof.authorizesBusinessWrite,false);assert.ok(proof.room);assert.equal(proof.seq,p.pose.seq);
 assert.throws(()=>{proof.source.school=-1},TypeError);
 assert.throws(()=>{proof.subject.cid='replaced'},TypeError);
 assert.equal(await proof.verifyBeforeUse(),true);assert.equal(await proof.verifyBeforeUse(),false);
 assert.equal(f.snapshot(),before);assert(f.reads()>0);
 for(const bad of [{cid:'person-two'},{generation:2},{door:'wrong-door'},{level:2},{seq:p.pose.seq-1},{room:'wrong'},{pin:{...pin,revision:'wrong'}}])
  assert.equal(await f.reader.readCurrent(f.readEnv,f.ctx('one'),f.args(p,'one',bad),schoolCommand),null);
 assert.equal(await f.reader.readCurrent(f.readEnv,f.ctx('two'),f.args(p),schoolCommand),null);
 assert.equal(await f.reader.readCurrent(f.readEnv,f.ctx('one'),f.args(p),{...schoolCommand,person:'child'}),null);
 assert.equal(await f.reader.readCurrent(f.readEnv,f.ctx('one'),f.args(p),{...schoolCommand,op:'practice'}),null);
 assert.equal(await f.reader.readCurrent(f.readEnv,f.ctx('one'),f.args(p),mapCommand),null);
 const q=await f.reader.readCurrent(f.readEnv,f.ctx('one'),f.args(p),schoolCommand);assert.ok(q);
 f.advance(18001);assert.equal(await q.verifyBeforeUse(),false);
 assert.equal(await f.reader.readCurrent(f.readEnv,f.ctx('one'),f.args(p),schoolCommand),null);
 // Refresh the genuine same-point receipt via original movement validator.
 p=await f.call('one',{pin,seq:p.pose.seq,action:'move',points:[p.pose.point]});
 assert.ok(await f.reader.readCurrent(f.readEnv,f.ctx('one'),f.args(p),schoolCommand));
 f.db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('one',JSON.stringify(schoolCommand),0,request,8,f.clock.worldMs);
 assert.equal(await f.reader.readCurrent(f.readEnv,f.ctx('one'),f.args(p),schoolCommand),null);
 // Life switch and revoked release cannot reopen prior proof.
 f.set('one',{generation:2,students:{self:student}});
 assert.equal(await f.reader.readCurrent(f.readEnv,f.ctx('one'),f.args(p),{...schoolCommand,request:'fresh-school-002'}),null);
 f.stop();assert.equal(await f.reader.readCurrent(f.readEnv,f.ctx('one'),f.args(p),schoolCommand),null);
});
test('actual signed market produce room witness is not a numbered stall or authority to purchase; reject other room/owner',{skip:!root},async t=>{
 const f=await setup(t,market.id);let p=await f.enter();p=await f.walk(p,'stock');
 assert.equal(await f.reader.readCurrent(f.readEnv,f.ctx('one'),f.args(p),mapCommand),null);
 p=await f.walk(p,'produce');const before=f.snapshot();
 const q=await f.reader.readCurrent(f.readEnv,f.ctx('one'),f.args(p),mapCommand);
 assert.ok(q);assert.equal(q.authorizesPurchase,false);assert.equal(q.schoolLocationEquivalent,false);assert.equal(q.authorizesBusinessWrite,false);
 assert.equal(q.missing,'original-stall-to-measured-counter-binding');assert.equal(q.source.stall,mapCommand.index);assert.ok(q.room);
 assert.equal(await q.verifyBeforeUse(),true);assert.equal(f.snapshot(),before);
 for(const cmd of [{...mapCommand,city:1},{...mapCommand,index:4},{...mapCommand,op:'cook'},schoolCommand])
  assert.equal(await f.reader.readCurrent(f.readEnv,f.ctx('one'),f.args(p),cmd),null);
 assert.equal(await f.reader.readCurrent(f.readEnv,f.ctx('two'),f.args(p),mapCommand),null);
 const proof=await f.reader.readCurrent(f.readEnv,f.ctx('one'),f.args(p),mapCommand);assert.ok(proof);
 f.advance(1500);p=await f.call('one',{pin,seq:p.pose.seq,action:'move',points:[p.pose.point]});
 assert.equal(await proof.verifyBeforeUse(),false);
});

test('a legacy indoor seed committed by normal initial recovery is not a new business visit',{skip:!root},async t=>{
 const f=await setup(t,school.id,{seedIndoor:true});
 const p=await f.call('one');assert.equal(p.pose.scene,'indoor');assert.equal(p.pose.seq,1);
 const before=f.snapshot();assert.equal(await f.reader.readCurrent(f.readEnv,f.ctx('one'),f.args(p),schoolCommand),null);assert.equal(f.snapshot(),before);
});

test('actual signed university second-floor practice location and original eligible study guard, not first-floor attendance',{skip:!root},async t=>{
 const uni=schools.find(q=>q.city===0&&q.stage===3),learner={school:uni.index,mastery:45,diplomas:[],major:tracks[uni.track].subjects[0]};
 const f=await setup(t,uni.id,{learner}),command={...schoolCommand,op:'practice',request:'school-practice-001'};
 let p=await f.enter();assert.equal(await f.reader.readCurrent(f.readEnv,f.ctx('one'),f.args(p),command),null);
 p=await f.goLevel(p,2);p=await f.walk(p,'practice');const before=f.snapshot();
 const q=await f.reader.readCurrent(f.readEnv,f.ctx('one'),f.args(p),command);assert.ok(q);assert.equal(q.level,2);assert.equal(q.source.school,uni.index);assert.equal(q.operation,'practice');
 assert.equal(await q.verifyBeforeUse(),true);assert.equal(await f.reader.readCurrent(f.readEnv,f.ctx('one'),f.args(p),schoolCommand),null);assert.equal(f.snapshot(),before);
 const s=create(0),actor=newBlankPlayer();actor.students={self:structuredClone(learner)};
 assert.throws(()=>schooling(s,actor,command,{room:uni.id+':1'},check),/本校二楼/);
 schooling(s,actor,command,{room:uni.id+':2'},check);assert.equal(actor.students.self.question.practice,true);
});

test('release withdrawn during the final position query revokes the read proof',{skip:!root},async t=>{
 const f=await setup(t,school.id),p=await f.walk(await f.enter(),'classroom');
 const proof=await f.reader.readCurrent(f.readEnv,f.ctx('one'),f.args(p),schoolCommand);
 assert.ok(proof);f.revokeDuringRead();
 assert.equal(await proof.verifyBeforeUse(),false);
 assert.equal(await proof.verifyBeforeUse(),false);
});

test('an ahead-of-owner settlement phase or wrong clock rate cannot yield a school fence',{skip:!root},async t=>{
 const f=await setup(t,school.id),p=await f.walk(await f.enter(),'classroom');
 for(const change of [{motionMs:f.clock.motionMs+1},{rate:50}]){
  const q=await f.reader.readCurrent(f.readEnv,f.ctx('one'),f.args(p),schoolCommand);
  assert.ok(q);
  const input={user:'one',worldVersion:q.sourceWorldVersion,command:schoolCommand,clock:f.clock};
  assert.equal(await q.atomicSchoolFence({...input,clock:{...f.clock,...change}}),null);
  assert.ok(await q.atomicSchoolFence(input));
 }
});
