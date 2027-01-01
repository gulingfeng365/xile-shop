import test from 'node:test';
import assert from 'node:assert/strict';
import {linksFixture} from './fixture.mjs';
import {tramSites,tramSite} from '../../../../site/city2d-rebuild-link-tram.js';
import {linkApproachGround} from '../../../../site/city2d-rebuild-link-ground.js';
import {stopApproach,nearbyInterchange,nearbyInterchanges,followApproach} from '../../../../site/city2d-rebuild-link-guide.js';
import {streetGround} from '../../../../site/city2d-rebuild-ground.js';
import {createRebuildMetro} from '../../../../site/city2d-rebuild-metro.js';
import {planItinerary} from '../../../../site/city2d-rebuild-itinerary.js';
import {routeMetres} from '../../../../site/city2d-map-contract.js';
const {view,pin,original}=await linksFixture();
const stop=tramSite(original,tramSites.find(s=>s.name==='长堤广场').siteId);
const district=await view.district(view.districtAt(...stop.point),pin);
const ground=streetGround(district,original);
const gates=new Map();
for(const line of district.metro.lines)for(const station of line.stations)
  for(const entry of [station,...station.exits??[]])gates.set(entry.id,{station,line,entry,exitId:entry.id});
const area={metro:{lines:district.metro.lines,gates}};
const world={area:()=>area,gate:id=>gates.get(id),ground:()=>ground,walk:ground.walk,at:()=>{}};
const session={pin,locked:()=>false,scene:()=>'street',world,street:()=>stop.point,guide:()=>null};
const gate=gates.get('xlr-local-xlb-yd-jc-05-main-0001-4k6-to');

test('a real tram sign connects to a real metro entrance along swept walking edges in both directions',async()=>{
  const a=nearbyInterchange(session,stop.point);
  assert.equal(a.leg.id,gate.exitId);
  assert.ok(a.distanceM>a.walkM&&a.distanceM<800);
  const g=linkApproachGround(ground,[stop.point]);
  for(const [from,to] of [[stop.point,gate.entry.point],[gate.entry.point,stop.point]]){
    const path=g.walk(from,to,{limit:6000});
    assert.deepEqual(path.points[0],from);
    assert.deepEqual(path.points.at(-1),to);
    assert.ok(path.points.length>5&&path.streets.length>3);
    assert.ok(path.points.every((p,i)=>!i||ground.clear(path.points[i-1],p)));
    assert.equal(path.distanceM,routeMetres(path.points));
    assert.ok(path.distanceM<=800);
  }
  const calls=[];
  const context={walking:()=>false,point:()=>stop.point,follow:a=>calls.push(a)};
  assert.equal(await followApproach({session,context},a),true);
  assert.deepEqual(calls[0].points,a.leg.points);
  assert.equal(await followApproach({session,context:{...context,point:()=>[1,2]}},a),false);
  assert.equal(calls.length,1);
});

test('metro alighting to a tram sign uses real street geometry and explicit station actions',async()=>{
  const {line}=gate,clock=()=>({motionMs:222500,protocol:'world63-dual-phase-v1',paused:false});
  const metro=createRebuildMetro({pin,lines:[line],clock});
  const entry=line.stations.find(s=>s.id!==gate.station.id);
  const client={sync:async()=>true,plan:q=>planItinerary({...q,pin,metro,lines:[line]})};
  const use={...session,street:()=>entry.point,metro:()=>client};
  const q=await stopApproach(use,stop);
  assert.ok(q);
  if(q.mode==='metro'){
    assert.equal(q.leg.id,entry.id);
    assert.equal(q.leg.transfer.lineId,line.id);
    assert.deepEqual(q.leg.points.at(-1),entry.point);
  }
  const route=client.plan({from:{id:'pedestrian',point:entry.point},to:{id:stop.siteId,point:stop.point},
    ground:linkApproachGround(ground,[stop.point]),requireMetro:true});
  assert.ok(route.legs.some(j=>j.kind==='ride'&&j.lineId===line.id));
  const last=route.legs.at(-1);
  assert.equal(last.kind,'walk');
  assert.deepEqual(last.points.at(-1),stop.point);
  assert.ok(last.points.every((p,i)=>!i||ground.clear(last.points[i-1],p)));
});

test('a blocked sign never fabricates a path or changes unrelated street walks',()=>{
  const closed={...ground,walk:()=>null,clear:()=>false};
  const g=linkApproachGround(closed,[stop.point]);
  assert.equal(g.walk(stop.point,gate.entry.point),null);
  const sentinel={mode:'walk',points:[]};
  assert.equal(linkApproachGround({...ground,walk:()=>sentinel},[stop.point]).walk([0,0],[1,1]),sentinel);
});

test('a changed street, blocked entrance or cancelled request drops the transfer menu',async()=>{
  const all=await nearbyInterchanges(session,stop.point);
  assert.ok(all.length);
  assert.deepEqual(nearbyInterchange(session,stop.point),all[0]);
  assert.equal(all[0].accessM+all[0].walkM,all[0].distanceM);
  assert.deepEqual(await nearbyInterchanges(session,stop.point,{cancelled:()=>true}),[]);
  assert.deepEqual(await nearbyInterchanges({...session,locked:()=>true},stop.point),[]);
  let i=0;
  const changed={...world,ground:()=>++i===1?ground:{...ground}};
  assert.deepEqual(await nearbyInterchanges({...session,world:changed},stop.point),[]);
});
