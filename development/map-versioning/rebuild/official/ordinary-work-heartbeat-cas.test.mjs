import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {create,advance,act} from '../../../society/model.mjs';
import {writeState} from '../../../society/storage.mjs';
import {settleHome,homeInventory,homeQuote} from '../../../society/home-market.mjs';
import {shiftMs} from '../../../../site/city2d-jobs.js';
import {createOwnerScene as candidateScene} from '../owner-scene.mjs';
import {liveActor as candidateActor} from './actor.mjs';
import {database} from './isolated.mjs';
import {openMapSnapshot} from '../../../../site/city2d-map-reader.js';
import {streetGround} from '../../../../site/city2d-rebuild-ground.js';
import {createFloorVisit} from '../../../../site/city2d-rebuild-floor.js';
import {floorClear} from '../../../../site/city2d-rebuild-physics.js';
import {nativeProjection} from '../../../../site/city2d-rebuild-native.js';
import {expand} from '../../../../site/city2d-roam.js';
import {region,simulate} from '../../../../site/city2d-region.js';
const root=process.env.XILE_SIGNED_MAP_ROOT??fileURLToPath(new URL('../rail-map/',import.meta.url)),read=k=>readFileSync(join(root,k)),pin=JSON.parse(read('pin.json'));
const view=await openMapSnapshot({pin,read,acceptCandidate:true});
assert(view.manifest.stationReview);
const original=nativeProjection(view).streets(expand(region(simulate(0)),0,()=>{}));
const user='isolated-real-duty-heartbeat',bundleDigest='b'.repeat(64),releaseDigest='a'.repeat(64),origin='https://isolated.invalid';
const timePaths=['.work.elapsed','.work.last','.work.checked','.work.away'];
const diff=(a,b,p='')=>{
 if(JSON.stringify(a)===JSON.stringify(b))return [];
 if(a&&b&&typeof a==='object'&&typeof b==='object'&&!Array.isArray(a)&&!Array.isArray(b))
  return [...new Set([...Object.keys(a),...Object.keys(b)])].flatMap(k=>diff(a[k],b[k],p+'.'+k));
 return [p];
};
const offsets=[[8,0],[-8,0],[0,8],[0,-8],[16,0],[-16,0],[8,8],[-8,-8],[16,16]];
const neighbor=(p,clear)=>offsets.map(([x,y])=>[p[0]+x,p[1]+y]).filter(q=>clear(p,q));
const shop=await view.locate('shop',pin),area=await view.district(shop.district,pin);
const ground=streetGround(area,original);
assert(ground.clear(shop.point,shop.point,8));
const point=shop.point,nextPoints=neighbor(point,(p,q)=>ground.clear(p,q,8));
assert(nextPoints.length>=2);
const bankPoint=[8031210,8323906],wetPoint=[8031210,8323926],bankNext=[8031218,8323906];
assert(ground.clear(bankPoint,bankNext,8)&&!ground.clear(bankPoint,wetPoint,8));
const site=await view.locate('district-0-6',pin);
assert(site,'real original bakery signed public door');
async function setup(t,{indoor=false,wet=false,privateHome=false}={}){
 const bankStart=wet==='park'?[7844562,8347863]:wet==='mixed'?[7895988,8316476]:wet==='cross'?[7963584,8677626]:bankPoint;
 const {db,d1,set}=database(t);
 const model=create(3600000);
 const inside={room:'district-0-6:1',x:250,y:250,onlineSince:model.now};
 const outside={room:'street',x:point[0],y:point[1],onlineSince:model.now};
 const clock=()=>({protocol:'world63-dual-phase-v1',worldMs:model.now,motionMs:Math.floor(model.now/50),revision:1,rate:50,paused:false});
 const submit=(cmd,spot)=>act(model,user,cmd,null,spot,[],null,clock(),null,true);
 // Original ordinary bakery job, no qualification required at role0;
 // actual original model issues the work and attendance state.
 act(model,user,{type:'apply',firm:6,role:0},null,inside);
 model.people[user].cid='person-'+user;model.people[user].generation=1;
 submit({type:'start'},inside);
 if(!indoor&&!privateHome){advance(model,model.now+25000,undefined,{formalWorld63:true});submit({type:'pulse'},outside)}
 let lease=null,house=null;
 if(privateHome){
  const q=homeQuote(0,homeInventory(model).demand);
  settleHome(model,user,{type:'homeMarket',op:'rent',unit:0,revision:0,price:q.rent});
  lease=model.people[user].lease;assert(lease&&lease.until>model.tick);
  house=await view.locate(lease.door,pin);assert(house);
  // Clock-positioned synthetic lease boundary. Existing original lease is
  // genuine within this fixture; no production clock or payment is touched.
  model.tick=lease.until-1; model.now=lease.until*shiftMs-100000;
 }
 set(user,model.people[user]);
 const d1Write={prepare(q){return {bind(...values){return {run(){return db.prepare(q).run(...values)}}}}}};
 let previous=new Map(db.prepare('SELECT kind,entity_id,body FROM society_entities').all().map(r=>[r.kind+'/'+r.entity_id,r.body])),version=8;
 const commit=()=>{for(const q of writeState(d1Write,model,++version,previous))q.run();
  previous=new Map(db.prepare('SELECT kind,entity_id,body FROM society_entities').all().map(r=>[r.kind+'/'+r.entity_id,r.body]));};
 commit();
 const spawn=privateHome?house.point:indoor?site.point:wet?bankStart:point;
 db.prepare('INSERT INTO society_presence VALUES(?,?,?,?,?,?)').run(user,privateHome?lease.door+':'+lease.floor:indoor?'district-0-6:1':'street',...spawn,0,1);
 const redirect=new Map([[privateHome?house.district:indoor?site.district:shop.district,[null,null,null,privateHome?house.id:indoor?site.id:shop.id]]]);
 const person=()=>db.prepare("SELECT revision,body FROM society_entities WHERE kind='people' AND entity_id=?").get(user);
 const rows=()=>db.prepare('SELECT scope,revision,seq,state_json FROM world63_map_journeys_v1 ORDER BY revision').all();
 let inject=null,afterWrite=null,attempts=0,pulses=0,history=[];
 const pulse=()=>{
  const before=person();
  advance(model,model.now+25000,undefined,{formalWorld63:true});submit({type:'pulse'},indoor?inside:outside);commit();
  const after=person(),fields=diff(JSON.parse(before.body),JSON.parse(after.body));
  assert(after.revision>before.revision);assert(fields.length&&fields.every(k=>timePaths.includes(k)),JSON.stringify(fields));
  history.push(fields);pulses++;
 };
 const race={prepare(sql){const st=d1.prepare(sql);return {bind(...a){const b=st.bind(...a);return{async first(){
   if(/^UPDATE world63_map_journeys_v1 SET seq=seq\+1/.test(sql)&&inject){const kind=inject;attempts++;await kind()}
   const reply=await b.first();
   if(/^UPDATE world63_map_journeys_v1 SET seq=seq\+1/.test(sql)&&afterWrite)await afterWrite(reply);
   return reply;
 }}}}}};
 const owner=candidateActor,scene=candidateScene;
 const env={XILE_DB:race};
 const originalOpen=owner({view,original,redirects:redirect,readClock:clock,activeRelease:()=>releaseDigest,onJourneyHold:r=>assert.fail(r)});
 const open=async(env,ctx)=>{const real=await originalOpen(env,ctx);
  // An existing trusted synthetic old owner bank checkpoint. The actual
  // original pose.recover still validates the real legal signed ground;
  // no candidate bypasses this physical validation.
  return wet&&!real.record?{...real,migration:{ok:true,pose:{version:2,mode:'national-63',mapRevision:pin.revision,mapManifestDigest:pin.manifestDigest,scene:'street',x:bankStart[0],y:bankStart[1]}}}:real;
 };
 const send=async (body=null)=>{const handle=scene({view,original,openActor:open});
 const r=await handle(new Request(origin+'/pose',{headers:{Origin:origin,'If-Match':'"'+pin.manifestDigest+'"','Content-Type':'application/json'},...(body?{method:'POST',body:JSON.stringify(body)}:{})}),env,{user,action:'pose',pin,bundleDigest,releaseDigest});
 return {status:r.status,body:await r.json()};};
 const step=ms=>{advance(model,model.now+ms*50,undefined,{formalWorld63:true});commit()};
 const start=await send();assert.equal(start.status,200,JSON.stringify(start));
 const finishShiftNaturally=()=>{const before=person();for(let i=0;i<5&&model.people[user].work;i++){
   advance(model,model.now+500000,undefined,{formalWorld63:true});submit({type:'pulse'},outside);commit();
  }
  assert.equal(model.people[user].work,null);assert.notEqual(person().revision,before.revision);
 };
 return {send,db,person,rows,start,step,pulse,model,commit,lease,house,finishShiftNaturally,install(fn){inject=fn},after(fn){afterWrite=fn},stats:()=>({attempts,pulses,history})};
}

test('real working ordinary role, repeated background attendance clocks persist one actual street move',async t=>{
  const f=await setup(t,{candidate:true});
  assert.deepEqual(f.start.body.pose.point,point);
  const before=f.rows(),seq=f.start.body.pose.seq;
  f.step(1000);
  f.install(()=>{for(let i=0;i<3;i++)f.pulse()});
  const res=await f.send({pin,action:'move',seq,points:[nextPoints[0]],acceptPrefix:true});
  f.install(null);
  const after=f.rows(),stats=f.stats();
  assert.equal(res.status,200,JSON.stringify(res));assert(res.body.ok);assert.deepEqual(res.body.pose.point,nextPoints[0]);
  assert.equal(res.body.pose.seq,seq+1);assert.equal(stats.pulses,3);assert.equal(stats.attempts,1);
  assert.equal(after[0].seq,before[0].seq+1);
  const cold=await f.send();assert.equal(cold.status,200);assert.deepEqual(cold.body.pose,res.body.pose);
  assert.deepEqual(f.rows(),after);
});
test('same true owner positive indoor move while real work clocks pulse',async t=>{
 const f=await setup(t,{candidate:true,indoor:true});
 const p=f.start.body.pose.point;assert.equal(f.start.body.pose.scene,'indoor');
 const floor=createFloorVisit({lot:site,level:1,visibleUnits:[]});assert(floor);
 const plan=floor.pose().plan;const q=neighbor(p,(a,b)=>floorClear(site.spec,plan,a,b)&&!!floor.planTo(...b))[0];assert(q);
 const before=f.rows();f.step(1000);f.install(()=>{for(let i=0;i<3;i++)f.pulse()});
 const actual=await f.send({pin,action:'move',seq:f.start.body.pose.seq,points:[q]});
 f.install(null);assert.equal(actual.status,200,JSON.stringify(actual));assert(actual.body.ok);assert.deepEqual(actual.body.pose.point,q);
 assert.equal(f.rows()[0].seq,before[0].seq+1);assert.equal(f.stats().attempts,1);assert.equal(f.stats().pulses,3);
 assert.deepEqual((await f.send()).body.pose,actual.body.pose);
});
test('true wet river bank preserves legal dry step and rejects real blocked water step',async t=>{
 const f=await setup(t,{candidate:true,wet:true});
 assert.deepEqual(f.start.body.pose.point,bankPoint);
 const before=f.rows();f.step(1000);f.install(()=>{for(let i=0;i<3;i++)f.pulse()});
 const q=await f.send({pin,action:'move',seq:f.start.body.pose.seq,points:[bankNext],acceptPrefix:true});
 f.install(null);assert.equal(q.status,200,JSON.stringify(q));assert(q.body.ok);assert.deepEqual(q.body.pose.point,bankNext);assert.equal(f.rows()[0].seq,before[0].seq+1);
 const saved=f.rows();f.step(1000);
 const wet=await f.send({pin,action:'move',seq:q.body.pose.seq,points:[wetPoint]});
 assert.equal(wet.status,200,JSON.stringify(wet));assert.equal(wet.body.ok,false);assert.deepEqual(f.rows(),saved);assert.deepEqual((await f.send()).body.pose.point,bankNext);
});
test('concurrent other page real head, actual end of work, vehicle change, and unknown DB failure remain fenced',async t=>{
 // each family is an ordinary synthetic role; all guard outcomes are real SQL.
 for(const mode of ['other','work-end','vehicle','life','unknown']){
  const f=await setup(t,{candidate:true}),old=f.rows(),seq=f.start.body.pose.seq;f.step(1000);let other=null;
  f.install(async()=>{f.install(null);
   if(mode==='other'){
    other=await f.send({pin,action:'move',seq,points:[nextPoints[1]],acceptPrefix:true});
    assert.equal(other.status,200);assert(other.body.ok);
   }else if(mode==='work-end')f.finishShiftNaturally();
   else if(mode==='vehicle')f.db.prepare("UPDATE society_presence SET vehicle=1 WHERE actor=?").run(user);
   else if(mode==='life'){f.model.people[user].generation++;f.commit()}
   else throw Error('isolated unknown storage exception');
  });
  const result=await f.send({pin,action:'move',seq,points:[nextPoints[0]],acceptPrefix:true});
  if(mode==='unknown'){assert.equal(result.status,503);assert.deepEqual(result.body,{ok:false})}
  else{assert.equal(result.status,409,JSON.stringify({mode,result}));assert.equal(result.body.reason,'move-not-committed')}
  if(mode==='other'){
   assert.deepEqual((await f.send()).body.pose,other.body.pose);assert.equal(f.rows()[0].seq,old[0].seq+1);
  }else assert.deepEqual(f.rows(),old);
 }
});

test('original private rented-room authority expiry does not commit pending indoor motion',async t=>{
 const f=await setup(t,{candidate:true,privateHome:true});
 assert.equal(f.start.body.pose.scene,'indoor');
 const p=f.start.body.pose.point,lot=f.house,lease=f.lease;
 const floor=createFloorVisit({lot,level:lease.floor,visibleUnits:[lease.room]});assert(floor);
 const q=neighbor(p,(a,b)=>floorClear(lot.spec,floor.pose().plan,a,b)&&!!floor.planTo(...b))[0];assert(q);
 const before=f.rows();f.step(500); // still before expiration boundary
 f.install(()=>{f.install(null);f.step(2000);assert(f.model.tick>=lease.until)});
 const result=await f.send({pin,action:'move',seq:f.start.body.pose.seq,points:[q]});
 assert([409,503].includes(result.status),JSON.stringify(result));assert.deepEqual(f.rows(),before);
});

async function atOrdinaryStairs(f){
 const p=f.start.body.pose,lot=await view.locate(p.door,pin),visit=createFloorVisit({lot,level:p.level,visibleUnits:[],point:p.point});
 const path=visit.planTo(...visit.pose().plan.core);assert(path?.length);
 let pos=p.point,seq=p.seq;
 for(const end of path){
  // Original walking budget and signed indoor physics, not a seeded stair.
  const count=Math.max(1,Math.ceil(Math.hypot(end[0]-pos[0],end[1]-pos[1])/14)),first=pos;
  for(let i=1;i<=count;i++){
   const next=[first[0]+(end[0]-first[0])*i/count,first[1]+(end[1]-first[1])*i/count];
   if(next[0]===pos[0]&&next[1]===pos[1])continue;
   f.step(150);const r=await f.send({pin,seq,action:'move',points:[next]});
   assert.equal(r.status,200,JSON.stringify(r));assert(r.body.ok,JSON.stringify(r));seq=r.body.pose.seq;pos=next;
  }
 }
 const final=await f.send();assert.equal(final.body.pose.seq,seq);
 assert.equal(createFloorVisit({lot,level:p.level,visibleUnits:[],point:pos}).near()?.kind,'stairs');
 return final.body.pose;
}
for(const action of ['enter','exit','level'])test('signed public building '+action+' survives legal attendance heartbeat at the final write',async t=>{
 for(const pulses of [0,3]){
  const f=await setup(t,{indoor:action!=='enter'}),p=action==='level'?await atOrdinaryStairs(f):f.start.body.pose,before=f.rows();
  const fields=action==='enter'?{door:shop.id}:action==='level'?{level:2}:{};
  f.install(()=>{for(let i=0;i<pulses;i++)f.pulse()});
  const r=await f.send({pin,action,seq:p.seq,...fields});f.install(null);
  assert.equal(r.status,200,JSON.stringify(r));assert(r.body.ok);
  const q=r.body.pose;assert.equal(q.seq,p.seq+1);assert.equal(f.rows()[0].seq,before[0].seq+1);
  assert.equal(f.stats().attempts,1);assert.equal(f.stats().pulses,pulses);
  if(action==='enter'){assert.equal(q.scene,'indoor');assert.equal(q.level,1);assert.equal(q.door,shop.id)}
  if(action==='exit'){assert.equal(q.scene,'street');assert.deepEqual(q.point,site.point)}
  if(action==='level'){assert.equal(q.scene,'indoor');assert.equal(q.door,p.door);assert.equal(q.level,2)}
  assert.deepEqual((await f.send()).body.pose,q,'cold owner must return the new persisted actual point');
 }
});
test('failed or unknown building writes do not replay or replace a newer owner',async t=>{
 for(const race of ['work-end','new-life','new-head','vehicle','unknown-before','unknown-after']){
  const f=await setup(t),p=f.start.body.pose,before=f.rows();let other=null;
  const cmd={pin,action:'enter',door:shop.id,seq:p.seq};
  f.install(async()=>{f.install(null);
   if(race==='work-end')f.finishShiftNaturally();
   if(race==='new-life'){f.model.people[user].generation++;f.commit()}
   if(race==='new-head'){other=await f.send(cmd);assert.equal(other.status,200);assert(other.body.ok)}
   if(race==='vehicle')f.db.prepare('UPDATE society_presence SET vehicle=1 WHERE actor=?').run(user);
   if(race==='unknown-before')throw Error('isolated unknown before write');
  });
  if(race==='unknown-after')f.after(q=>{assert(q?.seq===before[0].seq+1);throw Error('isolated lost response after actual CAS')});
  const r=await f.send(cmd);f.after(null);assert.equal(r.status,race.startsWith('unknown')?503:409,JSON.stringify({race,r}));
  assert.equal(f.stats().attempts,1);
  if(race==='new-head'||race==='unknown-after'){
   const cold=await f.send();assert.equal(cold.body.pose.scene,'indoor');assert.equal(cold.body.pose.door,shop.id);
   assert.equal(f.rows()[0].seq,before[0].seq+1);if(other)assert.deepEqual(cold.body.pose,other.body.pose);
  }else assert.deepEqual(f.rows(),before);
 }
});
test('requested remote door, wrong stair and stale seq stay uncommitted',async t=>{
 const f=await setup(t),g=await setup(t,{indoor:true});
 for(const [world,cmd] of [[f,{action:'enter',door:site.id}],[g,{action:'level',level:2}],[f,{action:'enter',door:shop.id,seq:0}]]){
  const before=world.rows(),p=world.start.body.pose;
  const r=await world.send({pin,seq:p.seq,...cmd});assert.equal(r.status,200);assert.equal(r.body.ok,false);
  assert.deepEqual(world.rows(),before);assert.deepEqual((await world.send()).body.pose,p);
 }
});
test('a real rented-home right expiring inside final building CAS stays fenced',async t=>{
 for(const kind of ['enter','exit']){
  const f=await setup(t,{privateHome:true});let p=f.start.body.pose;
  assert.equal(p.scene,'indoor');assert.equal(p.door,f.lease.door);
  // Start at the authentic leased dwelling's signed doorway. Reach street by
  // original exit when testing reentry; no spawn or forged position.
  if(kind==='enter'){
   const out=await f.send({pin,seq:p.seq,action:'exit'});
   assert.equal(out.status,200,JSON.stringify(out));assert(out.body.ok,JSON.stringify(out.body));p=out.body.pose;
  }
  const before=f.rows();
  f.install(()=>{f.install(null);f.step(2100);assert(f.model.tick>=f.lease.until)});
  const r=await f.send({pin,seq:p.seq,action:kind,...(kind==='enter'?{door:f.lease.door}:{})});
  assert.equal(f.stats().attempts,1);assert.equal(r.status,409,JSON.stringify(r));assert.deepEqual(f.rows(),before);
 }
});


// This is the original six two-unit manual strides, compressed by the
// existing browser motion queue. A normal navigation request never opens
// the lake, but the original manual avatar may swim and keep that exact foot.
test('native park 121: actual manual shallow and deep movement survives SQLite cold restore while automatic walking stays dry',async t=>{
 const f=await setup(t,{wet:'park'}),dry=[7844562,8347863],lip=[7844560,8347863],wet=[7844550,8347863];
 const {lakeFooting,blocker}=await import('../../../../site/city2d-geometry.js');
 const {openRebuildSession}=await import('../../../../site/city2d-rebuild-session.js');
 const tile=original.at(...wet);assert.equal(tile.key,121);assert.equal(lakeFooting(tile,...wet)?.kind,'shore');
 assert.equal(blocker('street',...wet,original,true),'water');assert.equal(blocker('street',...wet,original,true,true),undefined);
 assert(ground.clear(dry,dry,8)&&!ground.clear(dry,wet,8));assert.equal(ground.walk(dry,wet,{limit:64}),null);
 const previousPerson=f.person().body,posts=[],base='/world63-map/'+pin.revision+'/';
 t.mock.method(globalThis,'fetch',async(url,options={})=>{
   assert(url.startsWith(base));
   const path=url.slice(base.length);
   if(path!=='scene/pose')return new Response(read(path));
   const body=options.body?JSON.parse(options.body):null;if(body)posts.push(body);
   const q=await f.send(body);return Response.json(q.body,{status:q.status});
 });
 const binding={mode:'approved',pin,reviewedManifestDigest:pin.manifestDigest};
 const session=await openRebuildSession(binding),seq=session.saved().seq;
 assert.deepEqual(session.saved().point,dry);
 // Neither stale receipts nor a missing time budget may advance the shore.
 const direct=(seq,points)=>f.send({pin,seq,action:'move',points});
 const originalRows=f.rows();const stale=await direct(seq+1,[lip,wet]),fast=await direct(seq,[lip,wet]);
 assert.equal(stale.body.reason,'stale-pose');assert.equal(fast.body.reason,'too-fast');assert.deepEqual(f.rows(),originalRows);
 f.step(1000);
 for(let i=1;i<=6;i++){
   const p=[dry[0]-2*i,dry[1]];
   assert.equal(blocker('street',...p,original,true,true),undefined);session.mark(p);
 }
 assert(await session.flush());assert.equal(posts.length,1);assert.deepEqual(posts[0].points,[lip,wet]);
 const coldSession=await openRebuildSession(binding),cold=coldSession.saved();
 assert.deepEqual(cold.point,wet);assert.equal(cold.seq,seq+1);
 // The original manual avatar's forty two-unit strides reach deep water.
 // Only the real physical foot is recorded; the dry graph is not opened.
 f.step(1000);
 const deep=[7844482,8347863];
 for(let i=1;i<=34;i++){
  const p=[wet[0]-2*i,wet[1]];
  assert.equal(blocker('street',...p,original,true,true),undefined);coldSession.mark(p);
 }
 assert.equal(lakeFooting(tile,...deep).kind,'deep');
 assert.equal(ground.walk(dry,deep,{limit:64}),null);
 assert(await coldSession.flush());const deepPose=(await openRebuildSession(binding)).saved();
 assert.deepEqual(deepPose.point,deep);assert.equal(deepPose.seq,cold.seq+1);
 assert.equal(posts.length,2);assert.deepEqual(posts[1].points.at(-1),deep);
 const saved=f.rows();f.step(2500);
 const tree=[tile.x+735,tile.y+330];assert.equal(blocker('street',...tree,original,true,true),'wood');
 const hit=await direct(deepPose.seq,[tree]);assert.equal(hit.status,200);assert.equal(hit.body.reason,'blocked-street');
 assert.deepEqual(f.rows(),saved);
 const back=await direct(deepPose.seq,[wet,lip,dry]);assert(back.body.ok);assert.deepEqual((await f.send()).body.pose.point,dry);
 assert.equal(f.person().body,previousPerson,'ordinary wading must not mint swimming or rescue status');
});


// Simulate an already authenticated stored coordinate from before a
// scenery regrade, which is now inside a solid. Reading a historical
// checkpoint is not a new movement, authorization, or spawn request.
test('trusted street checkpoint restores its exact recorded position even when current physical map obstructs future movement',async()=>{
 const {createPoseHost}=await import('../pose-host.mjs');
 const {blocker}=await import('../../../../site/city2d-geometry.js');
 const park=original.at(7844562,8347863),p=[park.x+735,park.y+330],id=view.districtAt(...p),scope='d'.repeat(64);
 assert.equal(blocker('street',...p,original,true,true),'wood');assert(id);
 const district=await view.district(id,pin);assert(!streetGround(district,original).clear(p,p,8));
 const host=createPoseHost({pin,view,resumeOnly:true,original,clock:()=>({motionMs:3000,revision:1,paused:false})});
 const pose={pin,seq:7,motionMs:2000,scene:'street',district:id,point:p};
 await host.restore(scope,{pose,credit:0,revision:1});
 assert.deepEqual(host.read(scope),pose);assert.deepEqual(host.checkpoint(scope).pose,pose);
 const stale=await host.move(scope,{pin,seq:6,action:'move',points:[[p[0]+2,p[1]]]});
 assert.equal(stale.reason,'stale-pose');assert.deepEqual(host.read(scope),pose);
});

test('actual hand-walk reaches a measured/native carriageway seam and a real district boundary without a map-rule rollback',async t=>{
  const {blocker}=await import('../../../../site/city2d-geometry.js');
  const {openRebuildSession}=await import('../../../../site/city2d-rebuild-session.js');
  const {combineRebuildDistricts,measuredTile}=await import('../../../../site/city2d-rebuild-world.js');
  const {streetRow}=await import('../../../../site/city2d-grid.js');
  const cases=[
    {kind:'mixed',a:[7895988,8316476],b:[7896012,8316476],step:[2,0],districts:['YD-XL-XLC-YX']},
    {kind:'cross',a:[7963584,8677626],b:[7963584,8677650],step:[0,2],districts:['YD-XL-XLC-YX','YD-XL-XLC-D06']}
  ];
  for(const {kind,a,b,step,districts} of cases){
    const shards=await Promise.all(districts.map(id=>view.district(id,pin))),area=combineRebuildDistricts(shards);
    const g=streetGround(area,original),cached=new Map(),world={w:original.w,h:original.h,top:original.top,at(x,y){
      const i=Math.floor(x/840),j=streetRow(y),key=i+'/'+j;
      if(!cached.has(key)){const q=g.lookup(i,j);cached.set(key,q.changed?measuredTile(g,area,i,j):q.tile)}
      return cached.get(key);
    }};
    if(kind==='mixed'){assert(world.at(...a).rebuild);assert(!world.at(...b).rebuild)}
    else{assert.equal(view.districtAt(...a),districts[0]);assert.equal(view.districtAt(...b),districts[1])}
    assert.equal(g.clear(a,b,8),false,'the prior dry graph forbids this actual hand movement');
    const f=await setup(t,{wet:kind}),before=f.start.body.pose;
    assert.deepEqual(before.point,a);const initialPerson=f.person().body,posts=[],base='/world63-map/'+pin.revision+'/';
    const fetcher=t.mock.method(globalThis,'fetch',async(url,options={})=>{
      assert(url.startsWith(base));const path=url.slice(base.length);
      if(path!=='scene/pose')return new Response(read(path));
      const body=options.body?JSON.parse(options.body):null;if(body)posts.push(body);
      const q=await f.send(body);return Response.json(q.body,{status:q.status});
    });
    try{
      const binding={mode:'approved',pin,reviewedManifestDigest:pin.manifestDigest},session=await openRebuildSession(binding);
      f.step(1000);
      for(let n=1;n<=12;n++){
        const p=[a[0]+step[0]*n,a[1]+step[1]*n];
        assert.equal(blocker('street',...p,world,true,true),undefined);
        session.mark(p);
      }
      assert(await session.flush());assert.equal(posts.length,1);
      assert.deepEqual(posts[0].points.at(-1),b);
      const exact=(await openRebuildSession(binding)).saved();
      assert.deepEqual(exact.point,b);assert.equal(exact.district,view.districtAt(...b));
      assert.equal(exact.seq,before.seq+1);assert.equal(f.person().body,initialPerson);
    }finally{fetcher.mock.restore()}
  }
});
