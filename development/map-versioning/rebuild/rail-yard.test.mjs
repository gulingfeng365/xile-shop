import assert from 'node:assert/strict';
import test from 'node:test';
import {mapFormat} from '../../../site/city2d-map-contract.js';
import {metre as m} from '../../../site/city2d-grid.js';
import {readBlock,openDistrict} from '../../../site/city2d-rebuild-district.js';
import {compileMetroLine,metroTrainAt} from '../../../site/city2d-rebuild-metro.js';
import {railYardGeometry,yardMove,yardBody} from '../../../site/city2d-rebuild-yard.js';
import {metroLine} from './metro-plan.mjs';
import {yardSite,foundationM,workroomVolumes} from './rail-yard-site.mjs';
import {planRailYards,auditRailYards} from './rail-yard.mjs';
import {verifyYardGeometry,trainClearance} from './rail-yard-audit.mjs';

const boundary={type:'Polygon',coordinates:[[[0,0],[70,0],[70,70],[0,70],[0,0]]]};
const options={boundary,water:()=>null};

function sample(span=20){
  const district='TEST',name='北郊站';
  const size={frontage:288,depth:192,levels:1,grossM2:96,usableM2:74,freeM2:65,walkableM2:52};
  const specs=[{...size,kind:'service',use:'retail',type:'shop',capacity:{amount:30,unit:'people'}}];
  const blocks=[500,500+span].map((i,k)=>[i,500,2,2,0,[0],[],k+1,0,[0,'gate-'+k,name]]);
  const place={id:'TEST/town/1',blocks,name,highWater:2};
  const shard={format:mapFormat,district,city:'city',state:'state',specs,legacy:[],places:[place]};
  const lifts=blocks.map(b=>readBlock(shard,place,b).stations[0]);
  const line=metroLine('line-1','郊区线',district,lifts);
  shard.metro={lines:[line]};
  return {shard,line};
}
function plan(shard,opts=options){
  const before=structuredClone(shard),{yards,stats}=planRailYards(shard,opts);
  assert.deepEqual(shard,before);
  const copy={...shard,metro:{...shard.metro,yards}};
  assert.deepEqual(auditRailYards(copy,opts,stats),stats);
  assert.throws(()=>auditRailYards(copy,opts,{...stats,yardTrackM:stats.yardTrackM+1}),/total mismatch/);
  assert.deepEqual(JSON.parse(JSON.stringify(yards)),yards);
  const report=verifyYardGeometry(copy,opts);
  assert.ok(Math.abs(report.trackM-stats.yardTrackM)<.005001);
  assert.equal(report.switches,stats.yardSwitches);
  return {record:yards[0],geometry:railYardGeometry(yards[0],shard.metro.lines),copy,report,stats};
}
test('a terminal extension uses the actual vehicle reference and an independent inspection pit',()=>{
  const {shard,line}=sample(),{record,geometry:g,report,stats}=plan(shard);
  assert.equal(record.type,'workshop');
  assert.equal(report.trains,1);
  assert.deepEqual([yardBody.length,yardBody.width,yardBody.height],[344,54,68]);
  assert.notEqual(yardBody.doorU,0);
  assert.equal(stats.yardStorage,1);
  assert.equal(stats.yardInspection,1);
  assert.equal(stats.yardSurfaceM2,0);
  assert.equal(g.tracks.length,1);
  const [park,work]=g.bays;
  assert.equal(park.vehicleId,compileMetroLine(line).vehicles[0].id);
  assert.deepEqual(work.clearFirst,[park.id]);
  assert.equal(work.kind,'inspection');
  assert.ok(work.pitDepthM>0&&work.pitWidthM>0);
  assert.equal(work.vehicleId,undefined);
  assert.ok(g.staff[0].distanceM>g.depthM);
  assert.deepEqual(g.staff[0].access,line.stations[record.feeds[0][1]].access);
  const at=d=>yardMove(g,park.id,d);
  assert.deepEqual(at(0).point,line.track[0]);
  assert.deepEqual(at(0).carCenter,metroTrainAt(compileMetroLine(line),0).carCenter);
  assert.equal(at(-1),null);assert.equal(at(NaN),null);
  assert.equal(at(park.distanceM+1),null);
  assert.equal(yardMove(g,'absent',0),null);
  const site=at(park.distanceM);
  assert.ok(Math.hypot(...site.carCenter.map((x,i)=>x-park.carCenter[i]))<1e-6);
  assert.ok(report.poses>35);
});

test('large fleets get distinct bays, tangent turnouts and a safe walking route past the buffers',()=>{
  const {shard,line}=sample(590),{record,geometry:g,stats,report}=plan(shard);
  assert.equal(record.type,'depot');
  assert.equal(stats.yardStorage,compileMetroLine(line).vehicles.length);
  assert.ok(stats.yardStorage>10&&stats.yardSwitches>=3&&stats.yardInspection>=2);
  assert.ok(stats.yardTrackM<g.tracks.reduce((sum,t)=>sum+t.lengthM,0),'common throat counted twice');
  assert.ok(report.minRadiusM>=55);
  assert.equal(g.bays.length,record.capacity+record.inspection);
  assert.equal(new Set(g.tracks.map(t=>t.lock)).size,1);
  for(const b of g.bays)assert.ok(b.lengthM*m>yardBody.length&&b.widthM*m>yardBody.width);
});

test('an obstructed tail uses an actual shared approach switch and never crosses open water',()=>{
  const {shard,line}=sample();
  const left=line.track[0][0],right=line.track.at(-1)[0];
  const water=(a,b)=>Math.min(a[0],b[0])<left-1||Math.max(a[0],b[0])>right+1;
  const {record,geometry:g,stats}=plan(shard,{boundary,water});
  assert.equal(stats.yardApproaches,1);
  assert.equal(record.layout[0][3],1);
  assert.equal(g.feeds[0].inbound,true);
  assert.ok(g.footprint.every(p=>!water(p,p)));
  assert.throws(()=>planRailYards(shard,{boundary,water:()=>true}),/no safe rail yard/);
  assert.throws(()=>planRailYards(shard,{water}),/missing land/);
  assert.throws(()=>planRailYards(shard,{boundary}),/missing land/);
  const outside={type:'Polygon',coordinates:[[[0,0],[1,0],[1,1],[0,1],[0,0]]]};
  assert.throws(()=>planRailYards(shard,{boundary:outside,water:()=>false}),/no safe rail yard/);
});

test('replay rejects altered capacity, missing assets, relocated access and duplicate vehicle assignments',()=>{
  const {shard}=sample(),{copy}=plan(shard);
  for(const edit of [
    s=>s.metro.yards.pop(),s=>s.metro.yards[0].inspection++,s=>s.metro.yards[0].depthM++,
    s=>s.metro.yards[0].capacity++,s=>s.metro.yards[0].feeds[0][2]++,
    s=>s.metro.yards[0].layout[0][0]++,s=>s.metro.yards.push(s.metro.yards[0])
  ]){
    const altered=structuredClone(copy);edit(altered);
    assert.throws(()=>auditRailYards(altered,options),/mismatch/);
  }
  const none=structuredClone(copy);none.metro.yards=[];
  assert.throws(()=>verifyYardGeometry(none,options),/unassigned/);
  const double=structuredClone(copy);double.metro.yards.push(double.metro.yards[0]);
  assert.throws(()=>verifyYardGeometry(double,options),/duplicate/);
  for(const b of shard.places[0].blocks)b.length=8;
  assert.throws(()=>planRailYards(shard,options),/no physical staff entrance/);
});

test('building projection and unsafe foundation intrusion are distinct reservations',()=>{
  const {shard}=sample();
  shard.metro.lines=[];
  shard.specs[0].levels=24;shard.specs[0].grossM2=24*96;
  const lot=[...openDistrict(shard).blocks()][0].lots[0];
  const [x,y,w,h]=lot.rect;
  const polygon=[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
  const site=yardSite(shard,options);
  assert.equal(site.check({polygon,depthM:18}).reason,'foundation');
  assert.deepEqual(site.check({polygon,depthM:30}).projected,[lot.id]);
  assert.equal(foundationM(null),Infinity);
  assert.equal(foundationM(0),Infinity);
  shard.passages=[{ends:[{rect:[x,y,50,50]}],depthM:30}];
  assert.equal(yardSite(shard,options).check({polygon,depthM:30}).reason,'passage shaft');
});

test('a shared staff lift joins only the workrooms, never two running tracks',()=>{
  const {shard,line}=sample(),{record}=plan(shard);
  const shift=p=>[p[0],p[1]+8*m];
  const second=metroLine('line-2','山谷线',shard.district,line.stations.map(s=>({
    ...s,id:s.id+'-b',point:shift(s.point),shaft:shift(s.shaft)
  })),{depthM:30});
  const merged={...record,capacity:2,inspection:2,room:2,
    feeds:[record.feeds[0],[second.id,0,0,1]],layout:[record.layout[0],record.layout[0]]};
  const g=railYardGeometry(merged,[line,second]);
  assert.equal(g.common.lift.toM-g.common.lift.fromM,12);
  assert.equal(g.common.galleries.length,2);
  const volumes=workroomVolumes(g.common);
  assert.equal(volumes.length,3);
  const lift=volumes.at(-1);
  assert.deepEqual([lift.topM,lift.depthM,lift.areaM2],[18,30,0]);
  const [x,y]=g.common.center;
  shard.metro.lines=[{id:'between',stations:[{id:'mid',shaft:[x,y-20*m],depthM:30,
    transfers:[{shaft:[x,y+20*m],viaM:24}]}]}];
  const site=yardSite(shard,options);
  assert.ok(g.common.galleries.every(room=>!site.check(room).reason));
  assert.equal(site.check(lift).reason,'gallery');
  assert.notEqual(g.tracks[0].lock,g.tracks[1].lock);
  assert.deepEqual(yardMove(g,g.bays[0].id,0).point,line.track[0]);
  assert.deepEqual(yardMove(g,g.bays[2].id,0).point,second.track[0]);
  assert.throws(()=>railYardGeometry({...merged,room:99},[line,second]),/connection/);
});

test('grade separation protects other operating rails, vertical lifts and previously sited halls',()=>{
  const {shard}=sample(),{geometry:g}=plan(shard);
  const part=g.feeds[0],[x,y]=g.bays[0].carCenter;
  const other={id:'other',track:[[x,y-20*m],[x,y+20*m]],stations:[],depthM:part.depthM};
  shard.metro.lines.push(other);
  assert.equal(yardSite(shard,options).check(part).reason,'rail');
  other.depthM+=12;
  assert.ok(!yardSite(shard,options).check(part).reason);
  other.stations.push({id:'other-lift',shaft:[x,y],depthM:other.depthM});
  assert.equal(yardSite(shard,options).check(part).reason,'shaft');
  other.stations.length=0;
  const site=yardSite(shard,options);
  site.occupy(part);
  assert.equal(site.check(part).reason,'yard');
});

test('the far terminal retains its original heading while rolling into and out of the shed',()=>{
  const {shard,line}=sample(),left=line.track[0][0];
  const water=(p,q)=>Math.min(p[0],q[0])<left-1;
  const {geometry:g}=plan(shard,{boundary,water});
  assert.equal(g.feeds[0].stationIndex,1);
  const bay=g.bays[0];
  const poses=[0,bay.distanceM/2,bay.distanceM,bay.distanceM/2,0].map(v=>yardMove(g,bay.id,v));
  assert.deepEqual(poses[0],poses[4]);
  assert.deepEqual(poses[1],poses[3]);
  assert.ok(poses[0].point[0]<poses[1].point[0]&&poses[1].point[0]<poses[2].point[0]);
  assert.equal(poses[2].remainingM,0);
});

test('public galleries and pedestrian passages follow their bends at their surveyed depths',()=>{
  const {shard}=sample(),{geometry:g}=plan(shard);
  const part=g.feeds[0],[x,y]=g.bays[0].carCenter,z=part.depthM;
  const a=[x,y-20*m],b=[x,y+20*m],c=[x+4*m,y-20*m],d=[x+4*m,y+20*m];
  const transfer={viaM:z-6,shaft:c,via:[b,d]};
  const other={id:'other',track:[],depthM:z,stations:[{id:'other-lift',shaft:a,
    depthM:z,transfers:[transfer]}]};
  shard.metro.lines.push(other);
  const reason=()=>yardSite(shard,options).check(part).reason;
  assert.equal(reason(),undefined);
  transfer.viaM=z-5;
  assert.equal(reason(),'gallery');
  transfer.via=[];
  assert.equal(reason(),undefined);
  transfer.viaM=undefined;
  assert.throws(reason,/unsurveyed gallery/);
  other.stations[0].transfers=[];
  const entrance=other.stations[0];
  entrance.galleryDepthM=z-3;
  entrance.access=[a,b,d,c];
  assert.equal(reason(),'gallery');
  entrance.galleryDepthM=z-6;
  assert.equal(reason(),'access');
  other.stations=[];
  shard.passages=[{id:'underpass',depthM:z,ends:[a,c].map(shaft=>({shaft,rect:[...shaft,20,20]})),
    path:[a,a,b,d,c,c]}];
  assert.equal(reason(),'gallery');
  shard.passages[0].depthM=z-6;
  assert.equal(reason(),undefined);
});

test('a turning car may not foul an occupied neighboring siding',()=>{
  const parked={carCenter:[0,0],angle:0};
  const moving={carCenter:[0,4*m],angle:0};
  assert.ok(trainClearance(parked,moving));
  moving.angle=Math.PI/2;
  assert.equal(trainClearance(parked,moving),false);
  assert.equal(trainClearance(moving,parked),false);
  moving.carCenter=[3*m,10*m];
  assert.ok(trainClearance(parked,moving));
  moving.angle=0;
  moving.carCenter=[0,yardBody.width+m-1];
  assert.equal(trainClearance(parked,moving),false);
  moving.carCenter=[0,yardBody.width+m];
  assert.ok(trainClearance(parked,moving));
});

test('a clear shed wall does not waive a neighboring operator’s design corridor',()=>{
  const {shard}=sample(),{geometry:g}=plan(shard);
  const part=g.feeds[0],[x,y]=g.bays[0].carCenter,z=part.depthM;
  const other={id:'other',stations:[],track:[[x-2*m,y+8*m],[x+2*m,y+8*m]],depthM:z};
  shard.metro.lines.push(other);
  const check=()=>yardSite(shard,options).check(part).reason;
  assert.equal(check(),'main');
  other.depthM=z+12;
  assert.equal(check(),undefined);
  other.stations=[{id:'other-1',shaft:[x,y+6.5*m],depthM:z}];
  assert.equal(check(),'well');
  const a=[x,y-20*m],b=[x,y+20*m];
  other.stations=[{id:'other-2',shaft:a,depthM:z,galleryDepthM:z-6,
    access:[a,b,[x+m,y+20*m]]}];
  assert.equal(check(),'side');
  other.stations[0].galleryDepthM=z-12;
  assert.equal(check(),undefined);
});
