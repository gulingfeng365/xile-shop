import test from 'node:test';
import assert from 'node:assert/strict';
import {tramPose} from '../../../../site/city2d-npc-street-mobility.js';
import {tramGroundBody} from '../../../../site/city2d-vehicles.js';
import {stationaryRoadOverlap,roadVehicleFootprint} from '../../../../site/city2d-traffic.js';
import {busDwellMs,busPathSample} from '../../../../site/city2d-rebuild-link-bus.js';
import {crossingWindows,tramIntervals,tramPeriod,openWindows} from './bus-tram-window.mjs';
import {chooseShift,planTramClock,certifyTramClock} from './bus-tram-clock.mjs';

const track={kind:'tram',id:0,left:8400,right:8400+72*840,top:264,bottom:456};
const origin=track.left+4*840+631;
const phase=t=>((t%tramPeriod)+tramPeriod)%tramPeriod;
function trams(t,x,d){
  const out=[];
  for(let n=0;n<72;n++){
    const left=track.left+840*n;
    if(left>x+205||left+840<x-205)continue;
    const q=tramPose({x:left,y:0,avenue:{tram:true,n}},t,d);
    if(q)out.push(tramGroundBody(q.x,q.y,d,track));
  }
  return out;
}

test('inverse timing covers real dwells, opposite phases, articulated tails and track edges',()=>{
  assert.equal(tramPeriod,6400);
  for(const d of [-1,1])for(const x of [track.left,origin,origin+170,origin+204,origin+413,origin-521,track.right]){
    const blocked=tramIntervals(track,d,x,x);
    for(let t=0;t<tramPeriod;t+=13){
      const actual=trams(t,x,d).some(q=>Math.abs(q.x-x)<=q.halfLength);
      // At a clipped track end the infinite periodic bound is conservative.
      if(actual)assert.ok(blocked.some(([a,b])=>[-tramPeriod,0,tramPeriod].some(period=>a<=t+period+1e-6&&t+period<=b+1e-6)));
    }
  }
  assert.deepEqual(openWindows([[500,1800],[0,420],[5900,6400],[470,510]]),[[420,470],[1800,5900]]);
  assert.equal(chooseShift(5000,[[300,600]]),1715);
  assert.equal(chooseShift(0,[]),Infinity);
});
const pi=Math.PI;
function leg(from,to,points){
  let length=0;
  const rows=points.map(([x,y,a],i)=>{
    if(i)length+=Math.hypot(x-points[i-1][0],y-points[i-1][1]);
    return [length/.18,x,y,a,length];
  });
  return {service:'test',from,to,rows,travel:rows.at(-1)[0],length};
}
function loop(){
  const east=origin+593,west=origin-593;
  return {calls:[
    leg(0,1,[[east,-640,pi/2],[east,1360,pi/2],[origin,1550,pi],[west,1360,-pi/2]]),
    leg(1,0,[[west,1360,-pi/2],[west,-640,-pi/2],[origin,-830,-pi],[east,-640,pi/2]])]};
}
test('two real directions can share the same street through a locked periodic window',()=>{
  const source=loop(),q=planTramClock(source,track);
  assert.ok(q.calls&&q.changes.length);
  const result=certifyTramClock(q,track);
  assert.equal(result.ok,true);assert.equal(result.cycles*tramPeriod,q.period);
  assert.ok(result.clearanceM>=3/24);
  for(const [i,l] of q.calls.entries()){
    const prior=source.calls[i];
    assert.ok(l.travel>=prior.travel);
    for(const p of prior.rows)assert.ok(l.rows.some(r=>r.slice(1).every((v,j)=>Math.abs(v-p[j+1])<1e-6)));
    for(let j=1;j<l.rows.length;j++){
      const a=l.rows[j-1],b=l.rows[j];
      assert.ok((b[4]-a[4])/(b[0]-a[0])<=.18+1e-7);
    }
    // Compare to the street renderer on a distant repetition of the same
    // duty, not to another copy of the admission approximation.
    for(let t=0;t<=l.travel;t+=17){
      const [,x,y,angle]=busPathSample(l.rows,t),body=roadVehicleFootprint({x,y,angle,bus:true});
      if(Math.abs(y-360)>210)continue;
      for(const dir of [-1,1]){
        const ms=Math.floor(q.period*21970+l.offset+busDwellMs+t);
        assert.ok(!trams(ms,x,dir).some(v=>stationaryRoadOverlap(body,v)));
      }
    }
  }
  assert.throws(()=>certifyTramClock({...q,period:q.period+1},track));
});
test('a crossing beside a stopping tram has no safe phase and an occupied lane is rejected',()=>{
  const x=origin+173;
  const rows=leg(0,1,[[x,-640,pi/2],[x,1360,pi/2]]).rows;
  assert.deepEqual(crossingWindows(rows,track).windows,[]);
  const call={offset:0,travel:3800,rows:[[0,origin,410,0,0],[3800,origin+20,410,0,20]]};
  const next={offset:12800,travel:3800,rows:[[0,origin+20,410,0,0],[3800,origin,410,0,20]]};
  const conflict=certifyTramClock({period:25600,calls:[call,next]},track);
  assert.equal(conflict.ok,false);assert.equal(conflict.dwell,true);
  assert.ok(phase(conflict.first)>=0);
});
