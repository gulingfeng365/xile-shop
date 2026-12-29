// A shopping hint links a permanent dwelling to a public entrance, two
// distinct stops and a real retail door. It never grants a ride or opens a
// business. Rural settlements already have a dedicated regional record.
import assert from 'node:assert/strict';
import {isRetailStore} from '../../../site/city2d-rebuild-services.js';
import {readFileSync} from 'node:fs';
import {isDeepStrictEqual as same} from 'node:util';
import {hash} from './artifact.mjs';
import {passageWalks} from './services-passages.mjs';
import {metre,streetRow} from '../../../site/city2d-grid.js';
import {newBuildingId,routeMetres} from '../../../site/city2d-map-contract.js';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {compileMetroLine,nextMetroDeparture} from '../../../site/city2d-rebuild-metro.js';
import {hydrography,retainedWorld,surveyTiles,verifyWalkLimit} from './settlement-audit.mjs';

let inventory,water;
function source(){
  if(inventory)return inventory;
  const {format,bases,homes,districts,digest}=JSON.parse(readFileSync(new URL('./shopping-ledger.json',import.meta.url)));
  assert.ok(format===1&&hash({format,bases,homes,districts})===digest,'invalid shopping inventory');
  let count=0;
  for(const rows of Object.values(districts))for(const [,,runs,old] of rows){
    assert.ok(Array.isArray(runs)&&runs.length%2===0&&Array.isArray(old));
    count+=old.length;
    for(let i=0;i<runs.length;i+=2){
      assert.ok(Number.isSafeInteger(runs[i])&&runs[i]>0&&Number.isSafeInteger(runs[i+1])&&runs[i+1]>0&&
        (!i||runs[i]>runs[i-2]+runs[i-1]),'invalid dwelling sequence');
      count+=runs[i+1];
    }
  }
  assert.equal(count,homes,'incomplete shopping inventory');
  return inventory=new Map(Object.entries(districts));
}

function entrance(line,id,view){
  const station=line.stations.find(s=>s.id===id||s.exits?.some(q=>q.id===id));
  const gate=station?.id===id?station:station?.exits.find(q=>q.id===id);
  assert.ok(gate,'missing shopping station '+id);
  const lot=gate.plotId&&view.locate(gate.plotId);
  const sidewalk=lot&&same(lot.point,gate.point)?lot.sidewalk:gate.point;
  const accessM=gate.depthM+Math.max(routeMetres(gate.access),gate.returnAccess?routeMetres(gate.returnAccess):0);
  assert.ok(Number.isFinite(accessM)&&accessM>0&&accessM<800);
  return {id,stop:station.id,point:gate.point,sidewalk,accessM,old:line.id.startsWith('xlt-')&&id.endsWith('-station')};
}

// Reuse only the catalogue of permanent door assignments. A regional
// station can move to a different unallocated site during design. Resolve
// it anew and measure the actual first/last mile in this very district.
export function shoppingAssignments(shard,input,rows){
  const routes=[],doors=[],district=shard.district;
  if(input?.district?.id)assert.equal(input.district.id,district,'wrong shopping district');
  const local=new Map();
  for(const request of shard.metro?.regional??[])if(request.kind==='local'){
    assert.ok(!local.has(request.sourceDoor)&&request.line,'ambiguous local shopping route');
    local.set(request.sourceDoor,request);
  }
  if(!rows.length){
    assert.equal(local.size,0,'missing district shopping records '+district);
    return {routes,doors};
  }
  water??=hydrography();
  const view=openDistrict(shard,{cacheLimit:256});
  const projected={...view,footways:shard.footways},built=streetGround(projected);
  const lines=new Map(shard.metro.lines.map(l=>[l.id,l]));
  const seen=new Set(),catalogue=new Map(),compiled=new Map();
  let retained;
  function original(){
    if(!retained){
      const directory=()=>[{doors:shard.legacy.map(row=>row[0])}];
      retained=streetGround(projected,surveyTiles(retainedWorld({directory})));
    }
    return retained;
  }
  function access(homes,gate){
    // The old rail/airport entrance is attached by a surveyed bent apron,
    // not an ordinary frontage. Traverse the actual path in both directions.
    if(gate.old){
      const ground=original();
      for(const h of homes)for(const [a,b] of [[h.point,gate.point],[gate.point,h.point]]){
        const r=ground.walk(a,b,{limit:6000});
        assert.ok(r&&same(r.points[0],a)&&same(r.points.at(-1),b)&&routeMetres(r.points)+gate.accessM<=800,
          'missing passenger entrance '+h.id);
        for(let i=1;i<r.points.length;i++){
          const p=r.points[i-1],q=r.points[i],x=Math.floor((p[0]+q[0])/1680),y=streetRow((p[1]+q[1])/2);
          assert.ok(ground.clear(p,q));
          if(water(p,q)){
            const tile=ground.lookup(x,y).tile;
            assert.ok(ground.bridgeDeck(x,y,p,q)||tile?.avenue?.bridge||tile?.network?.bridge,'unlicensed crossing');
          }
        }
      }
      return;
    }
    // Search the nearest plausible streets first. A miss is always
    // expanded to the full 800 m and then the retained public roads.
    let reach=0;
    for(const h of homes)reach=Math.max(reach,Math.abs(h.point[0]-gate.point[0])+Math.abs(h.point[1]-gate.point[1]));
    const radius=Math.min(800,Math.ceil(reach/metre+gate.accessM+45));
    let left=homes;
    for(const cap of new Set([radius,800])){
      const fail=new Set(verifyWalkLimit(built,left,[gate],{water,radius:cap}).unresolved.map(q=>q[0]));
      if(!fail.size)return;
      left=left.filter(h=>fail.has(h.id));
    }
    // A shop served by an existing line can become reachable through
    // a new grade separation. Count every vertical and horizontal leg.
    const via=passageWalks(built,water,left,[gate],shard.passages);
    left=left.filter(h=>!via.has(h.id));
    if(!left.length)return;
    const fail=new Set(verifyWalkLimit(original(),left,[gate],{water}).unresolved.map(q=>q[0]));
    if(!fail.size)return;
    const through=passageWalks(original(),water,left.filter(h=>fail.has(h.id)),[gate],shard.passages);
    for(const id of fail)assert.ok(through.has(id),'no measured shopping approach '+id+' → '+gate.id);
  }
  for(const [place,service,runs,old] of rows){
    const ids=[];
    for(let i=0;i<runs.length;i+=2)for(let j=0;j<runs[i+1];j++)ids.push(newBuildingId(place,runs[i]+j));
    ids.push(...old);
    assert.ok(ids.length,'empty shopping assignment');
    const homes=ids.map(id=>{
      const h=view.locate(id);
      assert.ok(h?.district===district&&h.settlementId===place&&h.spec.kind==='housing'&&!seen.has(id),
        'wrong or duplicate shopping origin '+id);
      seen.add(id);
      return h;
    });
    let tuple=service;
    if(typeof service==='string'){
      const demand=local.get(service),line=lines.get(demand?.line);
      assert.ok(demand&&demand.settlement===place&&ids.includes(service)&&line?.stations.length===2,
        'missing regional anchor '+service);
      tuple=[line.id,line.stations[0].id,line.stations[1].id,demand.targetDoor];
      local.delete(service);
    }
    assert.ok(Array.isArray(tuple)&&tuple.length===4);
    const [lineId,entryId,exitId,shopId]=tuple,line=lines.get(lineId),shop=view.locate(shopId);
    assert.ok(line?.district===district&&shop?.district===district&&isRetailStore(shop.spec),
      'unverified shopping service '+shopId);
    const entry=entrance(line,entryId,view),exit=entrance(line,exitId,view);
    assert.notEqual(entry.stop,exit.stop);
    if(!compiled.has(lineId))compiled.set(lineId,compileMetroLine(line));
    const route=compiled.get(lineId);
    assert.ok(nextMetroDeparture(route,entry.stop,exit.stop,0)&&nextMetroDeparture(route,exit.stop,entry.stop,0),
      'no return shopping service '+lineId);
    access(homes,entry);
    const key=JSON.stringify(tuple);
    if(!catalogue.has(key)){
      access([shop],exit);
      catalogue.set(key,routes.length);
      routes.push([...tuple]);
    }
    const slot=catalogue.get(key);
    for(const id of ids)doors.push([id,slot]);
  }
  assert.equal(local.size,0,'unlisted shopping assignments '+district+' '+local.keys().next().value);
  return {routes,doors};
}

const derive=(shard,input)=>shoppingAssignments(shard,input,source().get(shard.district)??[]);
const counts=value=>({shoppingDoors:value.doors.length,shoppingRoutes:value.routes.length});

export function applyShopping({shard,summary},input){
  assert.ok(!Object.hasOwn(shard,'shopping'),'duplicate shopping catalogue');
  shard.shopping=derive(shard,input);
  const stats=counts(shard.shopping);
  Object.assign(summary.streets,stats);
  return stats;
}

export function auditShopping(shard,input){
  const expected=derive(shard,input);
  assert.ok(same(shard.shopping,expected),'missing, changed or extra shopping assignments '+shard.district);
  return counts(expected);
}
