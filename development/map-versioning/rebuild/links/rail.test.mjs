import test from 'node:test';
import assert from 'node:assert/strict';
import {linksFixture} from './fixture.mjs';
import {railSites,railSite,railOptions,railLeg,railCall,railVehicle} from '../../../../site/city2d-rebuild-link-rail.js';
import {metresBetween,linkWalk,linkWalker} from '../../../../site/city2d-rebuild-link-motion.js';
import {streetGround} from '../../../../site/city2d-rebuild-ground.js';
import {metre} from '../../../../site/city2d-grid.js';

const {original,view,pin}=await linksFixture();
const legs=railSites.flatMap(s=>railOptions(s.siteId).map(r=>railLeg(original,r)));

test('ten original ticket entrances and 22 directed rail services use checked gate paths',async()=>{
  assert.equal(metre,24);
  assert.equal(railSites.length,10);
  assert.equal(legs.length,22);
  assert.equal(legs.filter(l=>l.mode==='rail').length,2);
  const seen=new Set();
  for(const site of railSites){
    const s=railSite(original,site.siteId);
    const district=await view.district(s.district,pin);
    assert.equal(s.name,site.name);
    assert.equal(s.id,site.siteId.slice(8));
    const signed=district.metro.terminals.find(t=>t.id===s.id);
    assert.equal(signed.name,s.name);
    assert.deepEqual(s.point,signed.point);
    assert.ok(streetGround(district,original).clear(s.point));
    for(const leg of legs.filter(l=>l.siteId===site.siteId)){
      assert.ok(leg.travelMs>0);
      const origin=leg.origin;
      assert.deepEqual(origin.street,s.point);
      assert.deepEqual(origin.local,[420,leg.mode==='rail'?305:220]);
      assert.equal(origin.checkpoint,leg.mode==='rail'?'ordinaryRail':'service');
      assert.equal(origin.room,s.id+':1');
      assert.equal(origin.access.spans.filter(s=>s.vertical).length,2);
      assert.ok(origin.access.distanceM>20);
      assert.ok(origin.access.nodes.some(n=>n.length===2&&metresBetween(n,origin.gate)===0));
      assert.ok(Math.abs(metresBetween(origin.door,origin.platform)-.525)<1e-7);
      assert.ok(Math.abs(metresBetween(origin.door,origin.axisPoint)-1.675)<1e-7);
      const path=origin.access;
      assert.deepEqual(linkWalker(path,0).point,s.point);
      assert.deepEqual(linkWalker(path,path.durationMs).point,origin.platform);
      const inverse=linkWalk(path.nodes.slice().reverse());
      assert.equal(inverse.durationMs,path.durationMs);
      assert.deepEqual(linkWalker(inverse,inverse.durationMs).point,s.point);
      for(let t=0;t<path.durationMs;t+=100){
        const a=linkWalker(path,t),b=linkWalker(path,t+100);
        assert.ok(metresBetween([...a.point,a.heightM],[...b.point,b.heightM])<=.200001);
      }
      const back=legs.find(r=>r.service===leg.service&&r.from===leg.to&&r.to===leg.from);
      assert.equal(leg.km,back.km);
      assert.equal(back.direction,-leg.direction);
      assert.ok(Math.abs(metresBetween(back.destination.axisPoint,origin.axisPoint)-5)<1e-7);
      seen.add(leg.service);
    }
    assert.equal(railSite(original,'hall/'+s.id),null);
    assert.equal(railSite(original,s.id),null);
    assert.equal(railSite({at:()=>({})},site.siteId),null);
    assert.equal(railLeg(original,{...site,to:s.name,service:'K102'}),null);
  }
  assert.equal(seen.size,11);
});

test('trains board at the right platform only while doors are open and sample physical chainage',()=>{
  for(const leg of legs){
    const call=railCall(leg,4_000_000_000);
    const sample=now=>railVehicle(leg,call,now);
    assert.deepEqual(railCall(leg,call.boardUntilMs),call);
    assert.notEqual(railCall(leg,call.boardUntilMs+1).runId,call.runId);
    assert.equal(sample(call.dockMs-1),null);
    assert.equal(sample(call.openMs-1).canBoard,false);
    assert.equal(sample(call.openMs).canBoard,true);
    assert.deepEqual(sample(call.openMs).door,leg.origin.door);
    assert.equal(sample(call.boardUntilMs+1).canBoard,false);
    assert.equal(sample(call.departMs).progress,0);
    let last=0;
    for(let i=1;i<80;i++){
      const q=sample(call.departMs+Math.floor(leg.travelMs*i/80));
      assert.ok(q.progress>last&&q.progress<1);
      assert.equal(q.stopped,false);
      assert.equal(q.doors,0);
      assert.ok(Number.isFinite(q.heading));
      last=q.progress;
    }
    assert.equal(sample(call.arriveMs).progress,1);
    assert.deepEqual(sample(call.alightMs).door,leg.destination.door);
    assert.equal(sample(call.alightMs-1).canAlight,false);
    assert.equal(sample(call.alightMs).canAlight,true);
    assert.equal(sample(call.alightUntilMs).canAlight,true);
    assert.equal(sample(call.alightUntilMs+1).canAlight,false);
    assert.equal(sample(call.clearMs),null);
    assert.equal(railCall(leg,-1),null);
    assert.equal(railCall(leg,Number.MAX_SAFE_INTEGER),null);
  }
});

test('K102 and G102 share each directional track without overtaking or touching at dwell',()=>{
  for(const direction of [1,-1]){
    const runs=[];
    for(const l of legs.filter(l=>l.axis==='G102'&&l.direction===direction)){
      for(let t=0;t<3_600_000;){
        const run=railCall(l,t);
        runs.push({leg:l,run});
        t=run.departMs;
      }
    }
    runs.sort((a,b)=>a.run.departMs-b.run.departMs);
    for(let i=1;i<runs.length;i++){
      const a=runs[i-1],b=runs[i];
      assert.ok(a.run.arriveMs+80_000<=b.run.arriveMs);
      assert.ok(a.run.departMs<b.run.dockMs);
      for(let t=b.run.dockMs;t<a.run.clearMs;t+=500){
        const u=railVehicle(a.leg,a.run,t),v=railVehicle(b.leg,b.run,t);
        assert.ok((u.progress-v.progress)*a.leg.km*1000>200);
      }
    }
  }
});

test('a previous departure is restorable only by the precise admitted run and boarding time',()=>{
  const leg=legs.find(l=>l.service==='G101'&&l.direction===1);
  const admitted='G101/A/134000',now=120000;
  assert.equal(railCall(leg,now).runId,'G101/A/182000');
  assert.equal(railCall(leg,now,admitted).runId,admitted);
  assert.equal(railCall(leg,now,'G101/B/134000'),null);
  assert.equal(railCall(leg,140000,admitted),null);
  assert.equal(railVehicle(leg,railCall(leg,now,admitted),now).canBoard,true);
  assert.equal(railVehicle(leg,railCall(leg,now),now),null);
});
