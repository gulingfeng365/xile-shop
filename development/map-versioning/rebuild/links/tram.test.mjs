import test from 'node:test';
import assert from 'node:assert/strict';
import {linksFixture} from './fixture.mjs';
import {tramSites,tramSite,tramOptions,tramLeg,tramCall,tramVehicle,renderTramVehicle} from '../../../../site/city2d-rebuild-link-tram.js';
import {bridgePoint} from '../../../../site/city2d-boulevard.js';
import {streetGround} from '../../../../site/city2d-rebuild-ground.js';
import {linkWalker,metresBetween} from '../../../../site/city2d-rebuild-link-motion.js';
import {tramPose} from '../../../../site/city2d-npc-street-mobility.js';
import {streetTrafficPace,metre} from '../../../../site/city2d-grid.js';

const {pin,view,original}=await linksFixture();
let last,network;
async function groundAt(point){
  const d=view.districtAt(...point);
  if(d!==last){
    network=streetGround(await view.district(d,pin),original);
    last=d;
  }
  return network;
}
function verifyBridge(end){
  const {access,bridge}=end;
  if(end.direction<0){
    assert.equal(bridge,null);
    assert.equal(access.nodes.some(p=>p.length===3),false);
    return;
  }
  const [,start,a,b,finish]=access.nodes;
  const tile=original.at(...start);
  assert.equal(tile.key,bridge);
  const span=320+finish[1]-start[1];
  for(const [node,f] of [[start,0],[a,160/span],[b,1-160/span],[finish,1]]){
    const {x,y,lift}=bridgePoint(tile,f);
    assert.ok(metresBetween(node,[x,y,lift/metre])<1e-7);
  }
}

test('all 63 tram lines use actual stations, swept street approaches and physical doors',async()=>{
  assert.equal(streetTrafficPace,2.5);
  assert.equal(tramSites.length,1386);
  assert.equal(new Set(tramSites.map(s=>s.service)).size,63);
  assert.equal(new Set(tramSites.map(s=>s.siteId)).size,1386);
  let count=0,alternate=0;
  for(const s of tramSites){
    const a=tramSite(original,s.siteId);
    assert.equal(a.name,s.name);
    const choices=tramOptions(a.siteId);
    assert.equal(choices.length,21);
    for(const option of choices.filter(r=>r.stops===1)){
      const l=await tramLeg(original,option,groundAt);
      assert.ok(l,option.service+' '+a.name);
      assert.equal(l.km,.105);
      for(const end of [l.origin,l.destination]){
        verifyBridge(end);
        if(end.bridge!=null&&end.siteId!=='tram-'+end.bridge)alternate++;
        assert.deepEqual(linkWalker(end.access,0).point,end.street);
        assert.deepEqual(linkWalker(end.access,end.access.durationMs).point,end.platform);
        assert.ok(metresBetween(end.door,end.platform)<.55);
        assert.ok(end.access.distanceM>40&&end.access.distanceM<250);
      }
      const run=tramCall(l,15_390_001_830);
      const sample=t=>tramVehicle(original,l,run,t);
      assert.equal(run.arriveMs-run.dockMs,12800);
      assert.deepEqual(tramCall(l,run.boardUntilMs),run);
      assert.match(run.runId,/^[a-zA-Z0-9._:/-]{1,160}$/);
      assert.equal(run.runId.startsWith('tram-'+l.city+'/'),true);
      assert.notEqual(tramCall(l,run.boardUntilMs+1).runId,run.runId);
      assert.equal(sample(run.dockMs-1),null);
      assert.equal(sample(run.openMs-1).canBoard,false);
      assert.equal(sample(run.openMs).canBoard,true);
      assert.equal(sample(run.boardUntilMs).canBoard,true);
      assert.equal(sample(run.boardUntilMs+1).canBoard,false);
      assert.equal(sample(run.alightMs).canAlight,true);
      assert.equal(sample(run.alightUntilMs+1).canAlight,false);
      assert.equal(sample(run.clearMs),null);
      for(let t=run.dockMs;t<run.clearMs;t+=499){
        const v=sample(t);
        assert.ok(v);
        const live=tramPose(original.at(...v.point),t,l.direction);
        assert.deepEqual(v.point,[live.x,live.y]);
        assert.deepEqual(v,renderTramVehicle(l,run,t));
        assert.equal(v.doors,live.doors);
      }
      count++;
    }
  }
  assert.equal(count,2646);
  assert.ok(alternate>0);
});

test('through rides remain on a single physical vehicle, including unserved half stops',async()=>{
  for(const start of [tramSites[0],tramSites[21]]){
    const l=await tramLeg(original,tramOptions(start.siteId).find(r=>r.stops===21),groundAt);
    const run=tramCall(l,0);
    let previous=0;
    for(let dt=0;dt<=21*12800;dt+=1600){
      const v=tramVehicle(original,l,run,run.dockMs+dt);
      assert.ok(v.progress>=previous);
      previous=v.progress;
      if(dt%6400===0&&dt%12800!==0){
        assert.equal(v.atStop,null);
        assert.equal(v.doors,0);
      }
    }
    assert.equal(previous,1);
    for(let k=1;k<21;k++){
      const s=tramSites[start.index+k*l.direction];
      const option=tramOptions(s.siteId).find(r=>r.to===l.to);
      const next=await tramLeg(original,option,groundAt);
      const t=run.openMs+k*12800,call=tramCall(next,t);
      const a=tramVehicle(original,l,run,t),b=tramVehicle(original,next,call,t);
      assert.equal(a.vehicleId,b.vehicleId);
      assert.notEqual(a.runId,b.runId);
      assert.deepEqual(a.door,b.door);
      assert.equal(a.atStop,s.name);
      assert.equal(a.canAlight,false);
      assert.equal(b.canBoard,true);
    }
  }
});

test('blocked roads, a missing station or a missing tram never authorize a ride',async()=>{
  const item=tramOptions(tramSites[0].siteId)[0];
  const l=await tramLeg(original,item,groundAt),run=tramCall(l,0);
  assert.equal(await tramLeg(original,item,()=>({clear:()=>false})),null);
  assert.equal(await tramLeg({at:()=>null},item,groundAt),null);
  assert.equal(await tramLeg(original,{...item,to:item.from},groundAt),null);
  assert.equal(await tramLeg(original,{...item,service:'G102'},groundAt),null);
  assert.equal(tramVehicle({at:()=>null},l,run,run.openMs),null);
  assert.equal(tramCall(l,NaN),null);
});
