// Compile only journeys certified under the same independent country pin.
// The small district index is read on demand. It contains measurements and
// public door IDs, never a person, ticket, timetable receipt or account.
import assert from 'node:assert/strict';
import {openDistrict} from '../../../../site/city2d-rebuild-district.js';
import {isRetailStore} from '../../../../site/city2d-rebuild-services.js';
import {buildingPrefix} from '../../../../site/city2d-map-contract.js';
import {compileMetroLine,nextMetroDeparture} from '../../../../site/city2d-rebuild-metro.js';
import {lookupRoute} from './lookup.js';
import {sha} from '../artifact.mjs';

function measure(m){
  assert.ok(Number.isFinite(m)&&m>=0&&m<=800,'invalid access distance');
  return m;
}

export function routeIndex(shard,bytes,receipt,connections){
  assert.equal(receipt.id,shard.district);
  assert.equal(sha(bytes),receipt.proofDigest,'district access proof changed '+shard.district);
  const rows=JSON.parse(bytes);
  const {metro,shopping}=shard;
  const district=openDistrict(shard);
  const sources=new Map(shard.places.map(q=>[q.id,q]));
  const lines=new Map(metro.lines.map(q=>[q.id,compileMetroLine(q)]));
  const settlements=new Map(metro.regional.filter(r=>r.kind==='rural').map(r=>[r.settlement,r]));
  const assignments=new Map(shopping.doors);
  const places=Object.create(null),originals=Object.create(null),destinations=[];
  const index={places,originals,destinations};
  const registered=new Map(),retail=new Set();
  const count={homes:0,walk:0,rail:0,transfer:0,passage:0};
  function store(id){
    if(retail.has(id))return;
    assert.ok(isRetailStore(district.locate(id)?.spec),'not a retail destination '+id);
    retail.add(id);
  }
  function destination(id,legs=[],exit=null,change=null,internal=false){
    store(id);
    const data=[id,legs,exit,change],key=JSON.stringify(data)+(internal?'/inside':'');
    if(internal)data.push(true);
    if(!registered.has(key))registered.set(key,destinations.push(data)-1);
    return registered.get(key);
  }
  const rides=new Map();
  function ride(id,enter,exit){
    const key=[id,enter,exit].join('/');
    if(rides.has(key))return rides.get(key);
    const line=lines.get(id);
    const station=gate=>line.stations.find(s=>s.id===gate||s.exits.some(g=>g.id===gate));
    const a=station(enter),b=station(exit);
    assert.ok(a&&b&&a!==b,'bad platform '+key);
    const go=nextMetroDeparture(line,a.id,b.id,0),back=nextMetroDeparture(line,b.id,a.id,0);
    assert.ok(go?.rideMs>0&&back?.rideMs>0,'unserved trip '+key);
    const name=(s,g)=>s.id===g?s.name:s.exits.find(q=>q.id===g).name;
    const leg={id,enter,exit,from:name(a,enter),to:name(b,exit),rideMs:go.rideMs,backMs:back.rideMs};
    rides.set(key,leg);
    return leg;
  }
  for(const r of metro.regional){
    assert.equal(district.locate(r.sourceDoor)?.spec.kind,'housing','source '+r.sourceDoor);
    store(r.targetDoor);
    if(r.line)assert.ok(lines.has(r.line));
  }
  for(const row of rows){
    const {place}=row,source=sources.get(place),rural=settlements.get(place);
    assert.equal(row.district,shard.district);
    assert.ok(source&&!Object.hasOwn(places,place)&&!row.pending.length);
    const prefix=buildingPrefix(place),slots=Array(source.highWater+1);
    places[place]={prefix,slots};
    const via=new Map(row.passages.map(([id,...links])=>[id,links.length]));
    const assigned=(id,goal,m)=>{
      const passage=via.get(id)??0;
      const value=passage?[goal,measure(m),passage]:[goal,measure(m)];
      if(passage){via.delete(id);count.passage++}
      if(id.startsWith(prefix)){
        const n=parseInt(id.slice(prefix.length),36);
        assert.ok(n>0&&n<=source.highWater&&!slots[n]&&id===prefix+n.toString(36));
        slots[n]=value;
      }else{
        const q=district.locate(id);
        assert.ok(q?.settlementId===place&&q.spec.kind==='housing'&&!Object.hasOwn(originals,id));
        originals[id]=[place,value];
      }
      const trip=lookupRoute(index,id,place);
      assert.ok(trip.targetDoor===destinations[goal][0]&&trip.approachM===m&&trip.passages===passage);
      count.homes++;
    };
    for(const [id,goal,m] of row.walk){
      assigned(id,destination(goal),m);
      count.walk++;
    }
    for(const [id,slot,m,out] of row.rail){
      let service;
      if(slot<0){
        assert.ok(rural?.line&&slot===-1);
        const {stations}=lines.get(rural.line);
        if(stations.length!==2)assert.ok(rural.line.startsWith('xlr-through-')&&stations.length>2&&
          rural.entryId&&rural.exitId&&rural.entryId!==rural.exitId,'missing through gate pair');
        service=[rural.line,rural.entryId??stations[0].id,rural.exitId??stations[1].id,rural.targetDoor];
      }else{
        assert.equal(assignments.get(id),slot);
        assignments.delete(id);
        service=shopping.routes[slot];
      }
      const [line,entry,exit,shop]=service;
      assigned(id,destination(shop,[ride(line,entry,exit)],measure(out)),m);
      count.rail++;
    }
    for(const [id,goal,ids,m,change,out] of row.transfers){
      assert.equal(ids.length,2);
      assert.equal(ids[1],rural?.line);
      assert.equal(goal,rural.targetDoor);
      const feeder=metro.access.find(r=>r.settlement===place&&r.mode==='metro');
      assert.equal(feeder?.line,ids[0]);
      // A public lift can be on the next plot over from the settlement
      // centre. Verify the actual landing blocks and direction separately.
      const first=metro.lines.find(q=>q.id===ids[0]).stations,second=lines.get(ids[1]).stations;
      assert.ok(first.length===2&&(second.length===2||second.length>2&&ids[1].startsWith('xlr-through-')&&
        rural.entryId&&rural.exitId));
      const centre=first.find(s=>s.id.endsWith('-centre')),extension=first.find(s=>s.id.endsWith('-extension'));
      const inExtension=(door,outer)=>{
        const lot=district.locate(door);
        return lot?.settlementId===place&&district.at(...lot.point)?.extension===outer;
      };
      assert.ok(centre&&extension&&inExtension(feeder.destination,false)&&inExtension(centre.plotId,false));
      assert.ok(inExtension(extension.plotId,true)&&inExtension(id,true));
      const checked=connections.get(id);
      assert.equal(checked?.district,shard.district);
      assert.equal(checked.target,goal);
      const {out:forward,back}=checked;
      assert.deepEqual(forward.legs.map(q=>q[0]),ids);
      assert.deepEqual(back.legs,forward.legs.map(([line,a,b])=>[line,b,a]).reverse());
      assert.deepEqual(forward.metres.map((v,i)=>Math.max(v,back.metres[2-i])),[m,change,out]);
      const legs=forward.legs.map(q=>ride(...q));
      assert.ok([extension,...extension.exits??[]].some(s=>s.id===legs[0].enter));
      assert.equal(legs[0].exit,centre.id);
      assert.equal(legs[1].enter,rural.entryId??second[0].id);
      assert.equal(legs[1].exit,rural.exitId??second[1].id);
      assigned(id,destination(goal,legs,measure(out),measure(change),forward.internal),m);
      count.rail++;count.transfer++;
    }
    assert.equal(via.size,0);
  }
  // Check all slots against the underlying designs, including old addresses
  // and gaps left by non-residential lots, without a full 3-D scene rebuild.
  let homes=0;
  for(const place of shard.places){
    const slots=places[place.id]?.slots;
    for(const block of place.blocks){
      let n=block[7];
      for(const side of [block[5],block[6]])for(const code of side){
        const old=code<0?shard.legacy[-code-1]:null;
        const spec=shard.specs[old?old[1]:code];
        const entry=old?originals[old[0]]:slots?.[n++];
        if(spec.kind==='housing')homes++;
        assert.equal(Boolean(entry),spec.kind==='housing','door coverage '+place.id);
      }
    }
  }
  assert.equal(homes,count.homes);
  assert.equal(assignments.size,0);
  for(const [label,n] of Object.entries(count))assert.equal(n,receipt.total[label],label);
  return {index,count};
}
