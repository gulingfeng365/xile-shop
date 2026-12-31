// CITY_NATIONAL=1 REVISE_ROOT=SEALED_DIRECTORY node --test development/map-versioning/rebuild/pose-host.test.mjs
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {mapFormat,newBuildingId} from '../../../site/city2d-map-contract.js';
import {openMapSnapshot} from '../../../site/city2d-map-reader.js';
import {createRevisionCompatibility} from '../../../site/city2d-rebuild-compat.js';
import {openDistrict,readBlock} from '../../../site/city2d-rebuild-district.js';
import {createFloorVisit} from '../../../site/city2d-rebuild-floor.js';
import {housingFloor,housingSlots} from '../../../site/city2d-rebuild-housing.js';
import {blockClear} from '../../../site/city2d-rebuild-physics.js';
import {expand} from '../../../site/city2d-roam.js';
import {region,simulate} from '../../../site/city2d-region.js';
import {housingDesign} from './housing-design.mjs';
import {createPoseHost} from './pose-host.mjs';

const pin={...mapFormat,revision:'sample-version',manifestDigest:'a'.repeat(64)};
const newer={...mapFormat,revision:'child',manifestDigest:'b'.repeat(64)};
const district='YD-BC-02-D01',place='YD-BC-02/village/0005';
const a='1'.repeat(64),b='2'.repeat(64),door=newBuildingId(place,1);
const detached=housingDesign({type:'detached',perFloor:1,levels:2,householdSize:3,grade:2});
const flats=housingDesign({type:'lowrise',perFloor:2,levels:2,householdSize:2,grade:1});
const phase=motionMs=>({motionMs,worldMs:motionMs*50,revision:1,rate:50,paused:false,protocol:'world63-dual-phase-v1'});

function fixture({spec=detached,revision=pin,facing=0,configure=()=>({})}={}) {
  const block=[9011,10100,3,3,facing,[0,0],[0,0],1,0,[0,'station','示例站']];
  const base={id:place,name:'示例村',highWater:4,blocks:[block]};
  const raw={format:mapFormat,district,city:'YD-BC-02',state:'YD-BC',specs:[spec],legacy:[],places:[base]};
  const gate=readBlock(raw,base,block).stations[0];
  raw.metro={lines:[{stations:[gate]}],links:[]};
  const data=openDistrict(raw);
  const view={pin:revision,cached:code=>code===district?data:null,districtFor:id=>data.locate(id)?district:null,
    districtAt:(x,y)=>data.at(x,y)?district:null,district:async()=>data,locate:async id=>data.locate(id)};
  const initial=data.locate(door);
  const t=phase(0),allowed=new Map([[a,['101']]]);
  const host=createPoseHost({pin:revision,view,initial,clock:()=>t,
    access:(lot,key)=>lot.id===door?allowed.get(key)??[]:[],...configure({data,view,t,initial,allowed})});
  const send=(body,key=a)=>host.move(key,{pin:revision,seq:host.read(key)?.seq,...body});
  const enter=(key=a)=>send({action:'enter',door},key);
  return {data,view,initial,t,allowed,host,send,enter,gate};
}

test('two authenticated scopes share no pose, seq, private room access or client clock',async()=>{
  const {host,enter,initial,send}=fixture();
  assert.equal(host.read('not-authenticated'),null);
  assert.equal((await host.move(null,{})).reason,'invalid-scope');
  const zero=host.read(a),other=host.read(b);
  assert.deepEqual(zero,other);
  assert.notEqual(zero,other);
  assert.equal(zero.seq,0);
  assert.throws(()=>{zero.point[0]=5});
  assert.throws(()=>{zero.pin.revision='wrong'});
  for(const body of [
    {action:'land',points:[initial.point]},{action:'enter',door,scope:b},
    {points:[initial.point],motionMs:5000},{points:[initial.point],visibleUnits:['101']},
    {seq:43,points:[initial.point]},{pin:newer,points:[initial.point]},
    {points:[[NaN,0]]},{points:[['1',0]]},{points:new Array(513).fill(initial.point)}
  ]){
    assert.equal((await send(body)).ok,false);
    assert.equal(host.read(a),zero);
  }
  assert.equal((await enter(b)).reason,'access-denied');
  assert.equal((await enter()).pose.scene,'indoor');
  assert.equal(host.read(a).level,1);
  assert.equal(host.read(b),other);
  assert.equal((await send({action:'exit',seq:0})).reason,'stale-pose');
  assert.equal((await send({action:'exit',door:'another'})).ok,false);
  const exit=await send({action:'exit'});
  assert.deepEqual(exit.pose.point,initial.point);
  assert.equal(exit.pose.seq,2);
  assert.equal(host.read(b).seq,0);
});

test('server time caps the complete polyline and cannot reissue the 100 ms jitter allowance',async()=>{
  const {host,send,t,initial}=fixture();
  const [x,y]=initial.point;
  assert((await send({points:[[x,y-18]]})).ok);
  assert((await send({points:[[x,y-24]]})).ok);
  for(let i=0;i<5;i++)assert.equal((await send({points:[[x,y-24.1]]})).reason,'too-fast');
  t.motionMs=50;
  assert((await send({points:[initial.sidewalk]})).ok);
  t.motionMs=150;
  const loop={points:[initial.point,initial.sidewalk]};
  assert.equal((await send(loop)).reason,'too-fast');
  t.motionMs=350;
  assert((await send(loop)).ok);
  t.paused=true;
  assert.equal((await send(loop)).reason,'paused');
  t.paused=false;
  t.motionMs=349;
  assert.equal((await send(loop)).reason,'clock-rewound');
  assert.equal(host.read(a).seq,4);
});

test('actual street segments, open doors, transit gates and authority limits are checked',async()=>{
  let travelling=false;
  const {host,send,initial,t,gate}=fixture({configure:()=>({canMove:()=>!travelling})});
  const start=host.read(a);
  t.motionMs=3000;
  const behind=[initial.point[0],initial.rect[1]+initial.rect[3]+32];
  assert.equal((await send({points:[behind]})).reason,'blocked-street');
  const [x,y,w,h]=gate.rect;
  assert.equal((await send({points:[[x+w/2,y+h/2]]})).reason,'blocked-street');
  assert.equal((await send({action:'enter',door:newBuildingId(place,2)})).reason,'not-at-door');
  assert.equal(host.read(a),start);
  assert.equal(host.land(a,initial.point),null);
  assert.equal(host.land(b,gate.point),null);
  travelling=true;
  assert.equal((await send({points:[initial.sidewalk]})).reason,'transit-active');
  const landed=host.land(a,gate.point);
  assert.deepEqual(landed.point,gate.point);
  assert.equal(landed.seq,1);
  travelling=false;
  assert.equal((await send({points:[initial.point],seq:0})).reason,'stale-pose');
});

test('authorized interiors use swept walls, visible units and actual stair landings',async()=>{
  const {initial,host,send,enter,t,allowed}=fixture({spec:flats});
  assert((await enter()).ok);
  assert.equal((await send({action:'level',level:2})).reason,'not-at-landing');
  const unrestricted=createFloorVisit({lot:initial,visibleUnits:['101','102']});
  const {plan}=unrestricted.pose();
  const path=to=>unrestricted.planTo(...to);
  t.motionMs=3000;
  assert.equal((await send({points:path(plan.units[1].entry)})).reason,'blocked-interior');
  assert.equal((await send({points:[[0,0]]})).reason,'blocked-interior');
  const up=await send({action:'level',level:2,points:path(plan.core)});
  assert(up.ok,up.reason);
  assert.equal(up.pose.level,2);
  assert.equal((await send({action:'exit'})).reason,'not-at-exit');
  const down=await send({action:'level',level:1});
  assert(down.ok);
  const floor=createFloorVisit({lot:initial,visibleUnits:['101'],point:down.pose.point});
  const points=floor.planTo(...plan.units[0].entry);
  assert.equal((await send({points})).reason,'too-fast');
  t.motionMs+=3000;
  assert((await send({points})).ok);
  const inside=host.read(a);
  assert.equal(inside.scene,'indoor');
  allowed.delete(a);
  const revoked=host.read(a);
  assert.equal(revoked.scene,'street');
  assert.deepEqual(revoked.point,initial.point);
  assert.equal(revoked.seq,inside.seq+1);
});

test('concurrent input, a changed map and a mid-flight transit handoff cannot overwrite state',async()=>{
  let current=pin,ready,travelling=false;
  const {view,host,send,initial,t}=fixture({configure:()=>({readPin:()=>current,canMove:()=>!travelling})});
  host.read(a);
  t.motionMs=1000;
  const saved=view.district;
  view.district=async()=>{await new Promise(r=>{ready=r});return saved()};
  const points=[initial.sidewalk.slice()];
  const first=send({points});
  points[0][0]+=10000;
  assert.equal((await send({points:[initial.point]})).reason,'move-pending');
  travelling=true;
  ready();
  assert.equal((await first).reason,'transit-active');
  travelling=false;
  assert.equal(host.read(a).seq,0);
  const second=send({points:[initial.sidewalk]});
  current=newer;
  ready();
  assert.equal((await second).reason,'stale-map-revision');
  assert.equal(host.read(a),null);
  current=pin;
  assert.equal(host.read(a).seq,0);
});

test('a trusted cross-revision projection can initialize a fresh scope exactly once',async()=>{
  const old=fixture();
  assert((await old.enter()).ok);
  const next=fixture({revision:newer,facing:1,configure:({data})=>{
    const compatibility=createRevisionCompatibility({sourcePin:pin,previousLot:old.data.locate,pin:newer,
      locate:data.locate,floorPlan:housingFloor,authorize:({actorId})=>actorId===a,
      streetClear:(x,y)=>blockClear(data.at(x,y),[x,y])});
    return {migrate:key=>compatibility.restore(old.host.exportPose(key),{actorId:key,home:door+'#101'})};
  }});
  const result=await next.host.recover(a);
  assert.equal(result.pose.scene,'indoor');
  assert.equal(result.pose.door,door);
  const saved=next.host.exportPose(a);
  assert.equal(saved.mapManifestDigest,newer.manifestDigest);
  assert.deepEqual([saved.streetX,saved.streetY],next.initial.point);
  assert.notDeepEqual(next.initial.point,old.initial.point);
  assert.equal((await next.host.recover(a)).reason,'recovery-unavailable');
  assert.equal(next.host.read(b).scene,'street');
});

test('an incomplete or unauthorized projection never grants a floor or consumes a recovery',async()=>{
  const old=fixture();
  assert.equal((await old.host.recover(a)).reason,'recovery-unavailable');
  assert((await old.enter()).ok);
  const exported=old.host.exportPose(a);
  let projection;
  const {host,t}=fixture({configure:()=>({migrate:()=>({ok:true,pose:projection})})});
  t.motionMs=1000;
  const start=host.read(a);
  for(const patch of [
    {floor:undefined},{floor:0},{floor:'1'},{floor:9},{streetX:0},{locationId:newBuildingId(place,2)},
    {mapManifestDigest:newer.manifestDigest},{mapRevision:newer.revision},{scene:'drive'},{x:NaN}
  ]){
    projection={...exported,...patch};
    assert.equal((await host.recover(a)).ok,false);
    assert.equal(host.read(a),start);
  }
  projection={...exported,kind:'station'};
  assert.equal((await host.recover(a)).reason,'station-owner-required');
  assert.equal(host.read(a),start);
  projection=exported;
  assert.equal((await host.recover(b)).reason,'access-denied');
  assert.equal(host.read(b).seq,0);
  t.motionMs=999;
  assert.equal((await host.recover(a)).reason,'clock-rewound');
  t.motionMs=1001;
  assert.equal((await host.recover(a)).pose.level,1);
  projection=old.host.exportPose(b);
  assert.equal((await host.recover(b)).pose.scene,'street');
  assert.equal(host.read(b).seq,1);
});

const root=process.env.REVISE_ROOT;
test('longest extension uses registered street feet and only its physical exits',{skip:!root},async()=>{
  const read=path=>readFile(join(root,path)),pin=JSON.parse(await read('pin.json'));
  const view=await openMapSnapshot({pin,read,acceptCandidate:true});
  const lines=[];
  for(const d of view.manifest.districts)if(d.lines.some(id=>id.startsWith('xlm-')))
    lines.push(...(await view.district(d.id)).metro.lines.filter(l=>l.id.startsWith('xlm-')));
  const line=lines.reduce((a,b)=>a.lengthM>b.lengthM?a:b);
  const station=line.stations.at(-1),initial=await view.locate(station.plotId);
  const t=phase(0),units=initial.spec.kind==='housing'?[housingSlots(initial.spec,1)[0]?.room??'home']:[];
  const host=createPoseHost({pin,view,initial,original:expand(region(simulate(0)),0,()=>{}),clock:()=>t,access:()=>units});
  const start=host.read(a),reply=await host.move(a,{pin,seq:start.seq,action:'enter',door:initial.id});
  assert.equal(reply.pose.scene,'indoor');
  const exit=await host.move(a,{pin,seq:reply.pose.seq,action:'exit'});
  t.motionMs=2000;
  const arrived=await host.move(a,{pin,seq:exit.pose.seq,points:[initial.sidewalk,station.point]});
  assert(arrived.ok,arrived.reason);
  assert.deepEqual(host.read(a).point,station.point);
  for(const stop of line.stations)for(const gate of [stop,...stop.exits??[]]){
    assert.equal(host.land(a,[gate.point[0]+1,gate.point[1]]),null);
    assert.deepEqual(host.land(a,gate.point)?.point,gate.point);
  }
  assert.deepEqual(host.read(b).point,initial.point);
});
