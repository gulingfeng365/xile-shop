import test from 'node:test';
import assert from 'node:assert/strict';
import {simulate,region,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {address,industries,towns,frontage} from '../../site/city2d-jobs.js';
import {schools} from '../../site/city2d-schools.js';
import {post} from '../../site/city2d-service.js';
import {districtSites} from '../../site/city2d-development.js';
import {roleCatalogForSector} from '../../site/city2d-occupation-catalog.js';
import {sunnyMallId} from '../../site/city2d-enterprise.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {workplaceSceneMap,workplaceSpace,workplaceAvailability,workplaceRoute,readWorkplacePresence} from './world63-workplace-space.mjs';
import {pilotSceneAdvance,pilotScenePath} from './world63-occupation-pilot-scene.mjs';

assert.equal(process.env.CITY_NATIONAL,'1');
const world=()=>expand(region(simulate(0)),0,()=>{});
const map=world();
const site=(sector,city=1)=>address(city,sector).id;
const byKey=(space,key)=>space.stations.find(s=>s.key===key);

test('installed districts, mapped schools and firehouses have real doors and only reachable floors',()=>{
  const refs=towns.flatMap((_,c)=>[...industries.map((_,s)=>address(c,s)),post(c,2)]).concat(schools);
  const ids=new Set(),roles=new Set();
  for (const r of refs) {
    const first=workplaceSpace(map,r.id);
    assert.ok(first,r.id);
    assert.equal(first.formalPresence,false);
    assert.equal(first.actualAttendance,null);
    assert.equal(first.entrance.room,'street');
    const tile=map.at(r.i*width,originY(r.j));
    const p=first.entrance.position;
    assert.deepEqual(p,tile.stops[r.id].slice(0,2));
    assert.notEqual(pedestrianRoadPlace(tile,...p),'road');
    assert.ok(!blocker('street',...p,map,true));
    for (let floor=1;floor<=first.top;floor++) {
      const v=floor===1?first:workplaceSpace(map,r.id,floor);
      assert.equal(v.room,r.id+':'+floor);
      assert.equal(v.stairs===null,floor===first.top);
      for(const s of v.stations) {
        assert.equal(s.room,v.room);
        assert.equal(s.capacity,1);
        assert.ok(!ids.has(s.id));
        ids.add(s.id);
        assert.ok(!blocker(v.room,...s.position,map,true));
        s.roles.forEach(role=>roles.add(v.sector+'/'+role));
      }
    }
  }
  assert.equal(refs.length,1953);
  // Prospective matches for regulated uses require a real construction.
  // No kindergarten or specialist shop is silently inserted into a city.
  for(const kind of [1,3]){
    const other=world(),plotId=districtSites[0].id;
    assert.equal(workplaceSpace(other,plotId),null);
    other.syncSites({[plotId]:{phase:'open',kind}});
    const v=workplaceSpace(other,plotId);
    assert.ok(v);
    v.stations.forEach(s=>s.roles.forEach(k=>roles.add(v.sector+'/'+k)));
  }
  const all=industries.flatMap((row,n)=>[
    ...row.jobs.map((_,i)=>n+'/base:'+i),...roleCatalogForSector(n).map(r=>n+'/'+r.key)]);
  assert.equal(all.length,204);
  assert.deepEqual([...roles].sort(),all.sort());
  console.log({mapped:refs.length,points:ids.size,roleMatches:roles.size,registered:0});
});

test('reject stale cache, wrong facade and inaccessible or invented floors',()=>{
  for(const id of ['','district-01-4','district-63-0','post-1-02','school:1','bank','road-0','__proto__',null])
    assert.equal(workplaceSpace(map,id),null);
  const q=address(2,3),original=map.at(q.i*width,originY(q.j));
  assert.equal(workplaceSpace(map,q.id).top,3);
  for (const floor of [0,2.5,4,NaN,'2']) assert.equal(workplaceSpace(map,q.id,floor),null);
  const stop=original.stops[q.id];
  const wrong={...original,stops:{...original.stops,[q.id]:[stop[0]+120,...stop.slice(1)]}};
  assert.equal(workplaceSpace({...map,at:()=>wrong},q.id),null);
  assert.equal(workplaceSpace({...map,at:()=>({...original,lots:[]})},q.id),null);
  for(let city=0;city<63;city++){
    const id=post(city,2).id;
    assert.deepEqual(workplaceSpace(map,id).stairs,[630,450]);
    const upper=workplaceSpace(map,id,2);
    assert.equal(byKey(upper,'service').title,'值班台');
    assert.equal(upper.stairs,null);
    assert.equal(workplaceSpace(map,id,3),null);
  }
  assert.equal(workplaceSpace(map,'school',3).stations.filter(s=>s.key.startsWith('shelf-')).length,4);
  assert.equal(byKey(workplaceSpace(map,sunnyMallId),'showcase').action,'mall-showcase');
});

function walk(segments,city,others,{resume=true}={}) {
  const [a]=segments;
  const initial={room:a.room,city,segments,position:a.pts[0],phase:'work-interior',segment:0,
    seq:0,cursor:0,crossedDoors:0,visitedRooms:[a.room],walked:0,waitMs:0};
  const scene=workplaceSceneMap(map,segments.at(-1).room.split(":")[0]);
  let state=initial;
  for(let i=0;i<18 && state.phase!=='arrived';i++) {
    const ms=Date.UTC(2026,11,22)+i*8000;
    const next=pilotSceneAdvance(scene,state,others,{worldMs:ms,motionMs:i*8000});
    assert.ok(next.walked-state.walked<=256.000001);
    assert.ok(next.walked>=state.walked);
    state=resume?JSON.parse(JSON.stringify(next)):next;
  }
  return state;
}
const route=(v,from,target,others)=>workplaceRoute(map,{plotId:v.plotId,floor:v.floor,from,
  target,others});
const start=v=>({room:v.room,position:v.landing});

test('reach each point and the exit with the other seats full, using the existing motion owner',()=>{
  const selected=[...industries.map((_,i)=>site(i)),post(1,2).id,'school',schools[0].id,sunnyMallId];
  let count=0;
  for (const id of selected) {
    const ground=workplaceSpace(map,id);
    const {approach,position}=ground.entrance;
    const forecourt=pilotScenePath(workplaceSceneMap(map,id),'street',ground.city,approach,position);
    assert.ok(forecourt,id);
    for(let floor=1;floor<=ground.top;floor++) {
      const v=floor===1?ground:workplaceSpace(map,id,floor);
      if (v.stairs) {
        const path=route(v,start(v),'stairs',v.stations);
        assert.ok(path,v.room);
        const arrival=walk([path],v.city,v.stations);
        assert.equal(arrival.phase,'arrived');
        assert.deepEqual(arrival.position,v.stairs);
      }
      for(const s of v.stations) {
        const others=v.stations.filter(q=>q!==s);
        const path=route(v,start(v),s.id,others);
        assert.ok(path,s.id);
        const inbound=floor===1?[forecourt,path]:[path];
        const arrival=walk(inbound,v.city,others);
        assert.equal(arrival.phase,'arrived',s.id);
        assert.equal(arrival.crossedDoors,floor===1?1:0);
        assert.deepEqual(arrival.position,s.position);
        const back=route(v,arrival,'exit',others);
        assert.ok(back,s.id);
        const exiting=walk([back],v.city,others);
        assert.equal(exiting.phase,'arrived');
        assert.deepEqual(exiting.position,v.landing);
        count++;
      }
    }
  }
  assert.ok(count>=150);
  console.log({arrivals:count,returns:count});
});

test('a real classroom wall, mid-walk reload, occupied exit, held destination and new obstacle',()=>{
  const v=workplaceSpace(map,site(5),2),student=byKey(v,'student'),from=start(v);
  assert.deepEqual(from.position,[161,490]);
  assert.deepEqual(student.position,[193,248]);
  assert.ok(blocker(v.room,180,430,map,true));
  const seg=route(v,from,student.id,[]);
  assert.ok(seg.pts.some(([x,y])=>x>=330 && x<=455 && y>=418 && y<=461));
  assert.equal(route(v,from,student.id,[student]),null);
  assert.equal(route(v,from,student.id,undefined),null);
  assert.equal(route(v,from,student.id,[{room:v.room,position:[NaN,250]}]),null);
  assert.equal(route(v,student,'exit',[from]),null);
  assert.equal(route(v,{...from,room:'street'},student.id,[]),null);
  assert.equal(route(v,from,v.plotId+':1/service',[]),null);
  assert.equal(route(v,{room:v.room,position:[180,430]},student.id,[]),null);
  assert.equal(route(v,from,'exit',[]).distance,0);
  assert.equal(route(v,from,'unknown',[]),null);
  const baseline=walk([seg],v.city,[],{resume:false});
  assert.deepEqual(walk([seg],v.city,[]),baseline);
  assert.equal(baseline.waitMs,0);
  const interrupted=walk([seg],v.city,[student]);
  assert.notEqual(interrupted.phase,'arrived');
  assert.ok(interrupted.waitMs>0 && interrupted.walked<baseline.walked);
  const replan=route(v,interrupted,student.id,[]);
  assert.deepEqual(replan.pts[0],interrupted.position);
  assert.deepEqual(walk([replan],v.city,[]).position,student.position);
});

test('a shared slot never generates another funded opening',()=>{
  const v=workplaceSpace(map,site(4)),station=byKey(v,'pediatrics');
  const q={plotId:v.plotId,floor:1,roleKey:'extra:pediatrician',roleCapacity:6,unitCapacity:11,
    assigned:0,unitAssigned:1,others:[],reservations:[]};
  const check=patch=>workplaceAvailability(map,{...q,...patch});
  assert.deepEqual(check({}).stationIds,[station.id]);
  for(const intent of [{roleCapacity:0},{unitAssigned:11},{assigned:1,roleCapacity:1},
      {roleKey:'extra:unqualified'},{reservations:[station.id]},{others:[station]}])
    assert.equal(check(intent).count,0);
  assert.equal(check({reservations:[station.id,station.id]}),null);
  assert.equal(check({reservations:['outside']}),null);
  assert.equal(check({unitAssigned:undefined}),null);
  assert.equal(check({others:[{...station,room:'another:1'}]}).count,1);
});

test('real firm lots require an installed door, the right city, an open business and fresh geometry',()=>{
  const local=world(),ref=frontage(1,0),branch=frontage(1,1);
  const firms=towns.map((_,city)=>({city,sector:6,name:'合成市场',open:true,form:'超市',sites:[0,1]}));
  assert.equal(workplaceSpace(local,ref.id),null);
  local.syncFronts(firms);
  for (const {city} of firms) for (const slot of [0,1]) {
    const id=frontage(city,slot).id;
    const v=workplaceSpace(local,id);
    assert.equal(v.city,city);
    assert.equal(v.capacity,5);
    assert.equal(byKey(v,'base-4').title,'商超经理');
    assert.equal(v.top,1);
    const {approach,position}=v.entrance;
    assert.ok(pilotScenePath(workplaceSceneMap(local,id),'street',city,approach,position));
  }
  assert.equal(workplaceSpace(local,'front-01-0'),null);
  const orig=local.at(ref.i*width,originY(ref.j));
  assert.equal(workplaceSpace({...local,at:()=>({...orig,urbanCity:2})},ref.id),null);
  assert.equal(workplaceSpace({...local,at:()=>({...orig,area:towns[0]})},ref.id),null);
  assert.equal(workplaceSpace({...local,at:()=>({...orig,lots:orig.lots.map(l=>({...l,firm:-1}))})},ref.id),null);
  const stale=workplaceSpace(local,branch.id);
  firms[1].sealed=true;
  local.syncFronts(firms);
  assert.equal(workplaceSpace(local,ref.id),null);
  assert.equal(workplaceRoute(local,{plotId:branch.id,floor:1,from:start(stale),target:stale.stations[0].id,others:[]}),null);
  firms[1].sealed=false;
  firms[1].open=false;
  local.syncFronts(firms);
  assert.equal(workplaceSpace(local,branch.id),null);
});

test('work proof binds the live person, assignment, on-duty record, employer and exact station',()=>{
  const sector=4,city=0,index=sector*5,shiftStart=Date.UTC(2026,11,25);
  const v=workplaceSpace(map,site(sector,city));
  const service=byKey(v,'service'),doctor=byKey(v,'base-0');
  const q={index,epochId:'isolated-group-nine',expectedVersion:12,worldMs:shiftStart+3600000,
    employerId:'hospital-0',plotId:v.plotId,floor:1,stationId:doctor.id};
  const base={epochId:q.epochId,worldVersion:q.expectedVersion};
  const person={...base,id:'civic-'+index,cid:'synthetic:'+index,generation:2};
  const identity={...person,index,revision:3,ok:true,blocked:false};
  const assignment={...person,confirmed:true,identityRevision:3,active:true,employerId:q.employerId,
    revision:8,employerRevision:11,roleKey:'base:0',city,sector,shiftGroup:0};
  const employer={...base,id:q.employerId,revision:11,open:true,roles:['base:0','base:1'],city,sector,
    shifts:[{startMinute:480,durationMinutes:480}],site:{city,sector,plotId:v.plotId,floor:1}};
  const position={...person,source:'authoritative-scene',sampleWorldMs:q.worldMs,sceneRevision:4,
    city,room:v.room,position:doctor.position};
  const receipt={...person,source:'employer-attendance',active:true,employerId:q.employerId,
    assignmentRevision:8,employerRevision:11,shiftStart,checkedInAt:shiftStart+60000};
  const readers={readIdentity:()=>identity,readAssignment:()=>assignment,readEmployer:()=>employer,
    readPresence:()=>position,readAttendance:()=>receipt};
  const prove=(updates,request)=>readWorkplacePresence(map,{...q,...request},{...readers,...updates});
  const ok=prove();
  assert.deepEqual(ok,{stationId:doctor.id,room:v.room,roleKey:'base:0',sceneRevision:4,
    worldVersion:12,assignmentRevision:8,sampleWorldMs:q.worldMs,shiftStart,atStation:true});
  assert.deepEqual(prove({},JSON.parse(JSON.stringify(q))),ok);
  assert.equal(prove({}, {stationId:service.id}),null);
  assert.equal(prove({}, {employerId:'hospital-1'}),null);
  assert.equal(prove({}, {floor:2}),null);
  for(const patch of [
    {readIdentity:()=>({id:person.id})},{readIdentity:()=>({...identity,blocked:true})},
    {readEmployer:()=>({...employer,open:false})},{readAssignment:()=>({...assignment,roleKey:'base:1'})},
    {readAttendance:()=>null},{readAttendance:()=>({...receipt,assignmentRevision:7})},
    {readAttendance:()=>({...receipt,shiftStart:shiftStart-86400000})},
    {readPresence:()=>({...position,source:'client'})},{readPresence:()=>({...position,worldVersion:11})},
    {readPresence:()=>({...position,sampleWorldMs:q.worldMs-1})},
    {readPresence:()=>({...position,position:[doctor.position[0],doctor.position[1]+1]})},
    {readPresence:()=>({...position,room:site(4,1)+':1'})}
  ]) assert.equal(prove(patch),null);
  assert.equal(readWorkplacePresence(map,{},{}),null);
  assert.equal(readWorkplacePresence(map,null,null),null);
});
