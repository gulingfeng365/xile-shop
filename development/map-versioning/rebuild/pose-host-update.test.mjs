// CITY_NATIONAL=1 REVISE_ROOT=SEALED_DIRECTORY node development/map-versioning/rebuild/pose-host-update.test.mjs
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {mapFormat,newBuildingId} from '../../../site/city2d-map-contract.js';
import {createNationalMap} from '../../../site/city2d-map-reader.js';
import {mapUpdate} from '../../../site/city2d-map-updates.js';
import {openDistrict,readBlock} from '../../../site/city2d-rebuild-district.js';
import {createFloorVisit} from '../../../site/city2d-rebuild-floor.js';
import {housingFloor} from '../../../site/city2d-rebuild-housing.js';
import {blockClear,floorClear} from '../../../site/city2d-rebuild-physics.js';
import {housingDesign} from './housing-design.mjs';
import {createPoseHost} from './pose-host.mjs';

const pin={...mapFormat,revision:'old',manifestDigest:'a'.repeat(64)};
const child={...mapFormat,revision:'new',manifestDigest:'b'.repeat(64)};
const district='YD-BC-02-D01',place='YD-BC-02/village/0005',door=newBuildingId(place,1);
const [indoor,street,revoked,nearby,fresh]='12345'.split('').map(n=>n.repeat(64));
const side={district,bounds:[7569660,7272440,2520,2160],plots:[door],streets:['street']};
const changes=[{kind:'building',id:door,layer:'buildings',before:side,after:side}];
const spec=grade=>housingDesign({type:'detached',perFloor:1,levels:2,householdSize:3,grade});
function snapshot(p,{station=false,axis=0,design=spec(2)}={}) {
  const block=[9011,10100,3,3,axis,[0,0],[0,0],1];
  const base={id:place,name:'示例村',highWater:4,blocks:[block]};
  const raw={format:mapFormat,district,city:'YD-BC-02',state:'YD-BC',specs:[design],legacy:[],places:[base]};
  if(station){
    const shoulder=station==='shoulder';
    block.push(0,[shoulder?-1:0,'station','示例站']);
    raw.metro={links:[],lines:[{id:shoulder?'xlr-through-sample':'line',stations:readBlock(raw,base,block).stations}]};
  }
  const data=openDistrict(raw);
  const view={pin:p,manifest:p===child?{amendment:{parent:pin,changes}}:{},
    cached:code=>code===district?data:null,districtFor:id=>data.locate(id)?district:null,
    districtAt:(x,y)=>data.at(x,y)?district:null,district:async()=>data,locate:async id=>data.locate(id)};
  return {view,data,initial:data.locate(door),gate:raw.metro?.lines[0].stations[0]};
}
function update(a,b) {
  return {previous:a.view,current:b.view,event:mapUpdate(a.view.pin,b.view.pin,changes)};
}
function session({view,initial}) {
  const t={revision:1,motionMs:0,paused:false};
  const authorized=new Set([indoor,revoked]);
  const host=createPoseHost({view,pin:view.pin,initial,clock:()=>t,access:(lot,key)=>authorized.has(key)?['101']:[]});
  async function send(key,body) {
    const {pin,seq}=host.read(key);
    t.motionMs+=3000;
    const reply=await host.move(key,{pin,seq,...body});
    assert(reply.ok,reply.reason);
    return reply.pose;
  }
  async function walkToRoom(key,lot) {
    await send(key,{action:'enter',door:lot.id});
    async function go(floor,target) {
      const start=host.read(key).point;
      const visit=createFloorVisit({lot,level:floor,visibleUnits:['101'],point:start});
      const route=visit.planTo(...target);
      assert(route);
      for(const point of route.slice(1))await send(key,{points:[point]});
    }
    await go(1,housingFloor(lot.spec,1).core);
    await send(key,{action:'level',level:2});
    const room=housingFloor(lot.spec,2).rooms.find(r=>r.id==='101/bedroom1');
    await go(2,room.point);
    assert.deepEqual(host.read(key).point,room.point);
  }
  return {host,send,t,authorized,walkToRoom};
}
function validRoom(pose,lot) {
  assert.equal(pose.scene,'indoor');
  assert.equal(pose.door,lot.id);
  assert.equal(pose.level,2);
  const floor=housingFloor(lot.spec,2);
  assert.deepEqual(pose.point,floor.rooms.find(r=>r.id==='101/bedroom1').point);
  assert(floorClear(lot.spec,floor,pose.point));
}

test('staged swap preserves exact door, same duplex room and clear feet, but revoked occupants return outside',async()=>{
  const a=snapshot(pin),b=snapshot(child,{axis:1,design:spec(3)});
  const {host,send,authorized,walkToRoom}=session(a);
  const waiting=host.read(street);
  await walkToRoom(indoor,a.initial);
  await send(revoked,{action:'enter',door});
  const p=[a.initial.point[0]+1,a.initial.point[1]];
  await send(nearby,{points:[p]});
  const old=host.read(indoor);
  authorized.delete(revoked);
  const stage=await host.stageMapChange(update(a,b));
  assert.equal(host.read(street),null);
  assert.equal(host.exportPose(indoor),null);
  assert.equal(host.land(street,a.initial.point),null);
  assert.equal((await host.move(indoor,{})).reason,'map-update-pending');
  assert.equal((await host.recover(fresh)).reason,'map-update-pending');
  await assert.rejects(host.stageMapChange(update(a,b)),/map-update-pending/);
  stage.commit();
  stage.commit();stage.cancel();
  assert.deepEqual(host.read(street).point,b.initial.point);
  assert.notDeepEqual(waiting.point,b.initial.point);
  assert.deepEqual(host.read(fresh).point,b.initial.point);
  assert.equal(host.read(fresh).seq,0);
  assert.deepEqual(host.read(nearby).point,p);
  assert.equal(host.read(revoked).scene,'street');
  assert.deepEqual(host.read(revoked).point,b.initial.point);
  validRoom(host.read(indoor),b.initial);
  assert.notDeepEqual(host.read(indoor).point,old.point);
  assert.equal(host.exportPose(indoor).mapManifestDigest,child.manifestDigest);
  const fields={pin:child,seq:waiting.seq,points:[b.initial.point]};
  assert.equal((await host.move(street,fields)).reason,'stale-pose');
  assert.equal((await host.move(street,{...fields,pin,seq:waiting.seq+1})).reason,'stale-map-revision');
  assert.equal(host.read(indoor).seq,old.seq+1);
  await send(street,{points:[b.initial.sidewalk]});
  const undo=await host.stageMapChange(update(b,a));
  undo.commit();
  validRoom(host.read(indoor),a.initial);
  assert.deepEqual(host.read(indoor).pin,pin);
  assert.equal(host.read(indoor).seq,old.seq+2);
  assert.equal((await host.move(indoor,{pin,seq:old.seq,points:[old.point]})).reason,'stale-pose');
});

test('station feet cannot follow a moved station or be overwritten by a cancelled update',async()=>{
  const a=snapshot(pin,{station:true}),b=snapshot(child,{station:true}),moved=snapshot(child,{station:true,axis:1});
  const {host}=session(a);
  host.read(street);
  const p=host.land(street,a.gate.point);
  assert(p);
  const change=update(a,b);
  const cancelled=await host.stageMapChange(change);
  assert.equal(host.land(street,a.gate.point),null);
  cancelled.cancel();cancelled.commit();
  assert.equal(host.read(street),p);
  await assert.rejects(host.stageMapChange({...change,event:{...change.event,districts:[]}}),/unexpected-map-change/);
  await assert.rejects(host.stageMapChange(update(a,moved)),/changed-station/);
  assert.equal(host.read(street),p);
  const live=await host.stageMapChange(change);
  live.commit();
  assert.deepEqual(host.read(street).point,a.gate.point);
  assert.equal(host.read(street).seq,p.seq+1);
});

test('a rail cutover keeps already reached street coordinates under new geometry, but refuses a changed private interior',async()=>{
  const id='xlr-through-sample',changes=[{kind:'line',id,layer:'streets',after:side}];
  const directory={digest:'4'.repeat(64),bytes:32};
  function sample(p,design=spec(2)){
    const out=snapshot(p,{station:p===child?'shoulder':false,design});
    const ref={id:district,lines:p===child?[id]:[],digest:p.manifestDigest};
    const stationReview=p===pin?null:{parent:pin,changes,dirty:[district],retired:[],crossTown:[{id,district}]};
    Object.assign(out.view,{manifest:{stationReview,directory,districts:[ref]},ref:()=>ref,
      lineDistrict:key=>ref.lines.includes(key)?district:null});
    return out;
  }
  const a=sample(pin),b=sample(child),bad=sample(child,spec(3));
  const {host,send,walkToRoom}=session(a);
  const stage=(from,to)=>host.stageMapChange({previous:from.view,current:to.view,
    event:mapUpdate(from.view.pin,to.view.pin,changes)});
  for(const point of [a.initial.sidewalk,a.initial.corner,b.gate.point,b.gate.shaft])
    await send(street,{points:[point]});
  await walkToRoom(indoor,a.initial);
  const blocked=host.read(street),room=host.read(indoor);
  const covered=await stage(a,b);covered.commit();
  assert.deepEqual(host.read(street).point,blocked.point);
  assert.deepEqual(host.read(indoor).point,room.point);
  assert.deepEqual(host.read(street).pin,b.view.pin);
  const undoCovered=await stage(b,a);undoCovered.commit();
  assert.deepEqual(host.read(street).point,blocked.point);
  await send(street,{points:[b.gate.point]});
  const before=host.read(street);
  await assert.rejects(stage(a,bad),/changed-rail-door/);
  assert.equal(host.read(street),before);
  for(const [from,to] of [[a,b],[b,a]]){
    const prepared=await stage(from,to);
    prepared.commit();
    assert.deepEqual(host.read(street).point,before.point);
    assert.deepEqual(host.read(indoor).point,room.point);
    assert.equal(host.read(indoor).door,room.door);
    assert.equal(host.read(indoor).level,room.level);
  }
});

test('pending input or unverified shards block the swap, but a newly covered recorded street point persists',async()=>{
  const a=snapshot(pin),b=snapshot(child,{axis:1,design:spec(3)});
  const {host,send,t}=session(a);
  host.read(street);
  const original=a.view.district;
  let wake;
  a.view.district=async()=>{await new Promise(r=>{wake=r});return original()};
  const pending=send(street,{points:[a.initial.sidewalk]});
  await assert.rejects(host.stageMapChange(update(a,b)),/move-pending/);
  wake();await pending;a.view.district=original;
  const before=host.read(street);
  const next=b.view.district;
  b.view.district=async()=>{throw Error('unavailable')};
  await assert.rejects(host.stageMapChange(update(a,b)),/unavailable/);
  assert.equal(host.read(street),before);
  b.view.district=async()=>{t.revision++;return next()};
  await assert.rejects(host.stageMapChange(update(a,b)),/clock-changed/);
  b.view.district=next;
  const [x,y,w,h]=b.initial.rect;
  const behind=[x+w/2,y+h/2];
  assert(!blockClear(b.data.at(...behind),behind));
  await send(street,{points:[[behind[0],a.initial.sidewalk[1]]]});
  await send(street,{points:[behind]});
  const blocked=host.read(street);
  const staged=await host.stageMapChange(update(a,b));staged.commit();
  assert.deepEqual(host.read(street).point,blocked.point);
  assert.equal(host.read(street).seq,blocked.seq+1);
  assert.deepEqual(host.read(street).pin,b.view.pin);
  assert.deepEqual(host.read(fresh).point,b.initial.point);
});

const root=process.env.REVISE_ROOT;
test('real map reader stages a sealed child and restores its parent for residents and waiting pedestrians',
  {skip:!root},async t=>{
    const {revise}=await import('./revise.mjs');
    const temp=await mkdtemp(join(tmpdir(),'xl-map-pose-change-'));
    t.after(()=>rm(temp,{recursive:true,force:true}));
    const readFrom=dir=>path=>readFile(join(dir,path));
    const read=readFrom(root),expected=JSON.parse(await read('pin.json'));
    const id='road-597308753',output=join(temp,'amendment');
    const enlarged=housingDesign({type:'detached',perFloor:1,levels:2,householdSize:4,bedsPerUnit:6,grade:3});
    const result=revise({root,expected,output,edits:[{id,district,spec:enlarged,facing:'S'}]});
    let host,refuse=true;
    const map=await createNationalMap({read,pin:expected,acceptCandidate:true,stageMapChange:async change=>{
      const stage=await host.stageMapChange(change);
      assert.equal(host.read(indoor),null);
      if(refuse){stage.cancel();throw Error('other owner refused')}
      return stage;
    }});
    const initial=await map.locate(id),s=session({initial,view:map.view()});
    host=s.host;
    const old=host.read(street);
    await s.walkToRoom(indoor,initial);
    const original=host.read(indoor),snapshots=[];
    map.subscribe('scene',()=>snapshots.push([map.pin(),host.read(indoor),host.read(street)]));
    const apply=()=>map.replace({read:readFrom(output),pin:result.pin},result.changes,expected);
    await assert.rejects(apply(),/other owner refused/);
    assert.deepEqual(map.pin(),expected);
    assert.equal(host.read(indoor),original);
    assert.equal(host.read(street),old);
    refuse=false;
    await apply();
    const lot=await map.locate(id);
    assert.notDeepEqual(initial.point,lot.point);
    assert.deepEqual(host.read(street).point,lot.point);
    validRoom(host.read(indoor),lot);
    assert.notDeepEqual(host.read(indoor).point,original.point);
    assert.equal(host.read(indoor).seq,original.seq+1);
    const undo=result.changes.map(c=>({...c,before:c.after,after:c.before}));
    await map.replace({read,pin:expected},undo,result.pin);
    validRoom(host.read(indoor),initial);
    assert.deepEqual(host.read(street).point,initial.point);
    assert.equal(host.read(street).seq,old.seq+2);
    assert.equal(snapshots.length,2);
    for(const [pin,inside,outside] of snapshots){
      assert.deepEqual(inside.pin,pin);assert.deepEqual(outside.pin,pin);
    }
  });


test('verified old street checkpoint survives an administrative index change and preserves source pin',async()=>{
 const a=snapshot(pin),original=session(a),foot=await original.send(street,{points:[a.initial.sidewalk]});
 const old=original.host.checkpoint(street),b=snapshot(child),lookup=b.view.districtAt;
 for(const replacement of [null,'YD-OTHER-DISTRICT']){
  // Same measured signed-block geometry, changed administrative lookup.
  b.view.districtAt=(x,y)=>x===foot.point[0]&&y===foot.point[1]?replacement:lookup(x,y);
  const h=createPoseHost({view:a.view,pin,resumeOnly:true,clock:()=>original.t});
  await h.restore(street,old);
  const stage=await h.stageMapChange(update(a,b));
  stage.commit();
  const migrated=h.checkpoint(street);
  assert.deepEqual(migrated.pose.point,foot.point);
  assert.deepEqual(migrated.sourceLocation,{pin,district,point:foot.point});
  assert.deepEqual(h.locationPending(street),{...migrated.sourceLocation,currentDistrict:replacement});
  const cold=createPoseHost({view:b.view,pin:child,resumeOnly:true,clock:()=>original.t,validScope:key=>key===street});
  assert.deepEqual(await cold.restore(street,migrated),migrated.pose);
  assert.deepEqual(cold.locationPending(street),h.locationPending(street));
  assert.equal(cold.read(nearby),null);assert.equal(cold.locationPending(nearby),null);
  const back=await h.stageMapChange(update(b,a));back.commit();
  assert.deepEqual(h.read(street).point,foot.point);assert.equal(h.locationPending(street),null);
  assert.deepEqual(h.checkpoint(street).sourceLocation,{pin,district,point:foot.point});
  if(replacement===null){
   original.t.motionMs+=1000;
   const failed=await cold.move(street,{pin:child,seq:migrated.pose.seq,points:[[foot.point[0]+2,foot.point[1]]]});
   assert.equal(failed.ok,false);assert.equal(failed.reason,'unknown-district');
   assert.deepEqual(cold.read(street),migrated.pose);
  }
  const bad=createPoseHost({view:b.view,pin:child,resumeOnly:true,clock:()=>original.t});
  await assert.rejects(bad.restore(nearby,{...migrated,pose:{...migrated.pose,point:[NaN,foot.point[1]]}}),/invalid-checkpoint/);
  await assert.rejects(bad.restore(nearby,{...migrated,sourceLocation:{...migrated.sourceLocation,point:[0,0]}}),/invalid-source-location/);
 }
});
