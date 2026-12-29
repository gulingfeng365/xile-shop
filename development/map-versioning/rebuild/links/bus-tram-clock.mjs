// Certify two periodic surface services independently of the inverse-window
// planner. A complete bus cycle is locked to an integer number of actual tram
// periods. For every bus sample interval, bound relative motion and rotation
// on four separating axes, recursively narrowing any inconclusive pair.
import assert from 'node:assert/strict';
import {streetTrafficPace,metre} from '../../../../site/city2d-grid.js';
import {rail,railClock} from '../../../../site/city2d-corridors.js';
import {tramLength,transitSize} from '../../../../site/city2d-vehicles.js';
import {busDwellMs,busFleet,busPathSample,turnDelta} from '../../../../site/city2d-rebuild-link-bus.js';
import {tramPeriod,crossingWindows} from './bus-tram-window.mjs';

const spacing=1260,railVelocity=1.5*spacing*streetTrafficPace/12000;
const hl=tramLength/2,hw=transitSize['有轨电车'][1]/2;
const eps=1e-6;
const residue=t=>t-Math.floor(t/tramPeriod)*tramPeriod;
const same=(a,b)=>Math.abs(a-b)<eps;

export function chooseShift(now,windows){
  let delay=Infinity;
  for(const [a,b] of windows){
    if(b-a<eps)continue;
    const inset=Math.min(15,(b-a)/3),p=residue(now);
    if(p>=a+inset&&p<=b-inset)return 0;
    delay=Math.min(delay,residue(a+inset-p));
  }
  return delay;
}

// Spread a delay over free running, never lengthen a dwell, teleport or
// accelerate a sample. Keep the crossing itself at its surveyed speed.
function slow(call,changes){
  if(!changes.length)return call;
  const times=new Set(call.rows.map(p=>p[0]));
  let cursor=0;
  for(const {from,to,add} of changes){
    assert.ok(from>=cursor&&to<=call.travel&&to>from&&add>0&&Number.isFinite(add));
    cursor=to;
    const samples=Math.max(4,Math.ceil((to-from)/1200));
    for(let i=0;i<=samples;i++)times.add(i===samples?to:from+(to-from)*i/samples);
  }
  const rows=[];
  for(const t of [...times].sort((a,b)=>a-b)){
    if(rows.length&&t<call.travel&&call.travel-t<eps)continue;
    const [,x,y,a,distance]=busPathSample(call.rows,t);
    if(rows.length&&distance-rows.at(-1)[4]<eps&&t<call.travel)continue;
    let time=t;
    for(const q of changes){
      if(t<=q.from)break;
      const f=Math.min(1,(t-q.from)/(q.to-q.from));
      time+=q.add*f*f*(3-2*f);
    }
    rows.push([time,x,y,a,distance]);
  }
  assert.ok(rows.every((r,i)=>i===0||r[0]>rows[i-1][0]&&r[4]>rows[i-1][4]));
  return {...call,rows,travel:rows.at(-1)[0]};
}
export function planTramClock(group,track,{minimums=[]}={}){
  const calls=[],changes=[];
  let offset=0;
  for(const [i,call] of group.calls.entries()){
    const {events,windows}=crossingWindows(call.rows,track,{fleet:group.fleet});
    const bands=!events.length?[]:windows.length?[{start:events[0].start,end:events.at(-1).end,windows}]:events;
    let from=0,added=0;
    const spans=[];
    function delay(to,add){
      if(add<=eps)return true;
      if(to-from<250||!Number.isFinite(add))return false;
      const last=spans.at(-1);
      if(last&&last.from===from&&last.to===to)last.add+=add;
      else spans.push({from,to,add});
      added+=add;return true;
    }
    // A shorter diverted road must not move any old departure earlier.
    const defer=Math.max(0,(minimums[i]??0)-call.travel);
    if(!delay(bands[0]?.start??call.travel,defer))return {blocked:i,reason:'no-approach',events};
    for(const e of bands){
      const ms=chooseShift(offset+busDwellMs+added,e.windows);
      if(!delay(e.start,ms))return {blocked:i,reason:'no-window',events};
      from=e.end;
    }
    const final=i+1===group.calls.length;
    if(final){
      const end=offset+busDwellMs+call.travel+added;
      const span=Math.ceil(end/tramPeriod)*tramPeriod;
      if(!delay(call.travel,span-end))return {blocked:i,reason:'no-closure',events};
    }
    const next={...slow(call,spans),offset};
    if(spans.length)changes.push({i,service:call.service,spans});
    calls.push(next);
    offset+=busDwellMs+next.travel;
  }
  const period=Math.round(offset/tramPeriod)*tramPeriod;
  assert.ok(same(offset,period));
  return {calls,period,changes};
}

function tramCentre(track,ms,d){
  const q=railClock(ms,d),f=Math.max(0,Math.min(1,(q.phase-4)/12));
  return track.left+4*840+631+spacing*d*f*f*(3-2*f);
}

function interval(track,first,last,a,b,ctx,level=0){
  const {L,W,R,mid}=ctx;
  const da=turnDelta(a[3],b[3]),angle=a[3]+da/2;
  const x=(a[1]+b[1])/2,y=(a[2]+b[2])/2;
  const c=Math.cos(angle),s=Math.sin(angle),u=Math.abs(c),v=Math.abs(s);
  const dx=Math.abs(b[1]-a[1])/2,dy=Math.abs(b[2]-a[2])/2;
  const drift=R*Math.abs(da)/2+eps;
  const halfX=L*u+W*v+dx+drift,halfY=L*v+W*u+dy+drift;
  const extend=(last-first)*railVelocity/2;
  const gap=Math.max(Math.abs(y-mid)-rail.offset-hw-halfY,track.left-x-halfX,x-track.right-halfX);
  ctx.intervals++;
  if(gap>ctx.pad){ctx.min=Math.min(ctx.min,gap);return true}
  const at=(first+last)/2;
  let bound=Infinity;
  for(const d of [-1,1]){
    const Y=mid+d*rail.offset,vert=Math.abs(y-Y)-hw-halfY;
    if(vert>ctx.pad){bound=Math.min(bound,vert);continue}
    // Every car centre belongs to a translate by 1260. Over the entire
    // interval it can move at most extend, even across the clock rollover.
    const X=tramCentre(track,at,d);
    const reach=halfX+hl+extend+ctx.pad;
    const start=Math.ceil((x-X-reach)/spacing),end=Math.floor((x-X+reach)/spacing);
    for(let k=start;k<=end;k++){
      const z=X+k*spacing;
      const west=Math.max(track.left,z-hl-extend),east=Math.min(track.right,z+hl+extend);
      if(west>east)continue;
      const ex=(east-west)/2+dx,ey=hw+dy,rx=x-(east+west)/2,ry=y-Y;
      const margin=Math.max(vert,Math.abs(rx)-halfX-(east-west)/2,
        Math.abs(c*rx+s*ry)-L-drift-u*ex-v*ey,Math.abs(s*rx-c*ry)-W-drift-v*ex-u*ey);
      if(margin<=ctx.pad){
        if(level>=20||last-first<.05){ctx.unresolved={first,last,d,margin};return false}
        const m=[0,x,y,angle];
        return interval(track,first,at,a,m,ctx,level+1)&&interval(track,at,last,m,b,ctx,level+1);
      }
      bound=Math.min(bound,margin);
    }
    // Neighbouring translates were rejected by the world x axis.
    if(start>end)bound=Math.min(bound,Math.abs(x-X-Math.round((x-X)/spacing)*spacing)-halfX-hl-extend);
    else bound=Math.min(bound,Math.abs(x-X-(start-1)*spacing)-halfX-hl-extend,
      Math.abs(x-X-(end+1)*spacing)-halfX-hl-extend);
  }
  ctx.min=Math.min(ctx.min,bound);
  return true;
}
export function certifyTramClock(group,track,{pad=3}={}){
  const bus=busFleet(group.fleet);
  assert.ok(bus&&track.kind==='tram'&&pad>=0&&Number.isSafeInteger(group.period/tramPeriod)&&group.period>0);
  const ctx={L:bus.length/2,W:bus.width/2,R:Math.hypot(bus.width,bus.length)/2,
    mid:track.top+rail.clear,min:Infinity,intervals:0,pad};
  let offset=0;
  for(const [i,call] of group.calls.entries()){
    assert.ok(same(offset,call.offset)&&call.rows.length>=2&&call.rows[0][0]===0&&call.rows.at(-1)[0]===call.travel);
    const move=call.offset+busDwellMs;
    const start=call.rows[0],end=call.rows.at(-1),next=group.calls[(i+1)%group.calls.length].rows[0];
    assert.ok(same(end[1],next[1])&&same(end[2],next[2])&&Math.abs(turnDelta(end[3],next[3]))<eps);
    if(!interval(track,call.offset,move,start,start,ctx))return {ok:false,i,dwell:true,...ctx.unresolved};
    for(let j=1;j<call.rows.length;j++){
      const p=call.rows[j-1],q=call.rows[j];
      assert.ok(q[0]>p[0]&&q[4]>p[4]&&q.every(Number.isFinite));
      if(!interval(track,move+p[0],move+q[0],p,q,ctx))return {ok:false,i,j,...ctx.unresolved};
    }
    offset=move+call.travel;
  }
  assert.ok(same(offset,group.period)&&Number.isFinite(ctx.min)&&ctx.min>=pad-eps);
  return {ok:true,cycles:group.period/tramPeriod,intervals:ctx.intervals,clearanceM:ctx.min/metre};
}
