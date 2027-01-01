// Independent check of both directions of the actual runtime. Input is a
// surveyed district with reciprocal transfer records already attached.
import assert from 'node:assert/strict';
import {metre} from '../../../site/city2d-grid.js';
import {createRebuildMetro,metroConcourse} from '../../../site/city2d-rebuild-metro.js';

const metres=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])/metre;
function lift(a,fromM,toM){
  return {kind:'lift',a,b:a,fromM,toM,durationMs:4000+Math.ceil(Math.abs(fromM-toM)/2*1000)};
}
function walk(a,b,z){
  return {kind:'walking',a,b,fromM:z,toM:z,durationMs:Math.ceil(metres(a,b)/1.4*1000)};
}
function into(station,viaM){
  const {access,depthM,shaft,galleryDepthM}=station;
  const start=access.findIndex(p=>metres(p,shaft)<1e-8),z=galleryDepthM??depthM;
  assert.ok(start>=0&&z>viaM&&depthM>=z,'missing first lift '+station.id);
  const steps=[lift(shaft,viaM,z)];
  for(let i=start+1;i<access.length;i++){
    const second=galleryDepthM!=null&&i===access.length-1;
    if(second)steps.push(lift(access[i-1],z,depthM));
    steps.push(walk(access[i-1],access[i],second?depthM:z));
  }
  return steps;
}
function expected(from,to,viaM,via){
  const steps=into(from,viaM).reverse()
    .map(({kind,a,b,fromM,toM,durationMs})=>({kind,a:b,b:a,fromM:toM,toM:fromM,durationMs}));
  const polyline=[from.shaft,...via,to.shaft];
  let total=0;
  for(let i=1;i<polyline.length;i++){
    const a=polyline[i-1],b=polyline[i],length=metres(a,b);
    if(!via.length&&length<1e-8)continue;
    assert.ok(length>0,'duplicate transfer step');
    total+=length;
    steps.push(walk(a,b,viaM));
  }
  assert.ok(total<=300,'overlong interchange corridor');
  return steps.concat(into(to,viaM));
}

export function auditRailTimings(shard,links,pin){
  const stations=new Map(),used=new Set(),unseen=new Set();
  const key=(a,b)=>JSON.stringify([a,b]);
  for(const l of shard.metro.lines)for(const s of l.stations){
    assert.ok(!stations.has(s.id),'duplicate station '+s.id);
    stations.set(s.id,{s,l});
    for(const t of s.transfers??[]){
      const id=key(s.id,t.stationId);
      assert.ok(!unseen.has(id),'duplicate transfer '+id);
      unseen.add(id);used.add(l);
    }
  }
  const metro=createRebuildMetro({pin,lines:used});
  let directions=0,maxTransferM=0,maxTransferMs=0;
  for(const {a,b,viaM,via=[]} of links){
    assert.equal(viaM,12);
    assert.ok(Array.isArray(via)&&via.length<=16,'invalid transfer corners');
    for(const [from,to] of [[a,b],[b,a]]){
      const id=key(from,to);
      assert.ok(unseen.delete(id),'missing transfer '+id);
      const x=stations.get(from),y=stations.get(to);
      assert.ok(x&&y&&x.l!==y.l&&x.l.district===shard.district&&y.l.district===shard.district,id);
      const corners=from===a?via:via.toReversed();
      const target=x.s.transfers.find(t=>t.stationId===to);
      assert.deepEqual(target.via??[],corners,'wrong transfer orientation '+id);
      const planned=expected(x.s,y.s,viaM,corners);
      const steps=metroConcourse(metro.access(x.l.id,from),metro.access(y.l.id,to));
      assert.deepEqual(steps,planned,'invalid platform legs '+id);
      const distance=steps.reduce((m,s)=>m+metres(s.a,s.b)+Math.abs(s.toM-s.fromM),0);
      const time=steps.reduce((t,s)=>t+s.durationMs,0);
      assert.ok(distance<=800&&time>0&&Number.isSafeInteger(time),'invalid walking cost '+id);
      directions++;maxTransferM=Math.max(maxTransferM,distance);maxTransferMs=Math.max(maxTransferMs,time);
    }
  }
  assert.equal(unseen.size,0,'unplanned station transfers '+shard.district);
  return {directions,maxTransferM:Math.round(maxTransferM*1000)/1000,maxTransferMs};
}
