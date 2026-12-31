// Invert the real tram motion to obtain safe bus crossing windows over the
// entire periodic timetable. A sample-only collision test can miss a turn
// between frames or a later encounter after the two headways drift apart.
import assert from 'node:assert/strict';
import {rail,railClock} from '../../../../site/city2d-corridors.js';
import {streetTrafficPace} from '../../../../site/city2d-grid.js';
import {tramLength,transitSize} from '../../../../site/city2d-vehicles.js';
import {turnDelta,busFleet} from '../../../../site/city2d-rebuild-link-bus.js';

const halfTram=tramLength/2,halfRail=transitSize['有轨电车'][1]/2;
const spacing=1260;
const elapsed=1000/streetTrafficPace;
const epsilon=1e-6;
export const tramPeriod=16*elapsed;
const mod=t=>t-tramPeriod*Math.floor(t/tramPeriod);

// Inverse of f²(3−2f). The dwell at the origin of each 1260-unit
// interval is handled separately, including when it only touches an edge.
const arrival=x=>x<=0?0:x>=spacing?tramPeriod:
  elapsed*(4+12*(.5-Math.sin(Math.asin(1-2*x/spacing)/3)));

export function tramIntervals(track,d,x1,x2){
  const x0=track.left+4*840+631;
  const a=Math.max(x1,track.left)-halfTram,b=Math.min(x2,track.right)+halfTram;
  if(a+halfTram>b-halfTram)return [];
  const lo=d===1?a-x0:x0-b,hi=d===1?b-x0:x0-a;
  const bias=elapsed*railClock(0,d).phase;
  const out=[];
  for(let k=Math.ceil(lo/spacing)-1;k<=Math.floor(hi/spacing);k++){
    const u=lo-k*spacing,v=hi-k*spacing;
    const start=arrival(u),end=v<=epsilon?4*elapsed:arrival(v);
    out.push([start-bias,end-bias]);
  }
  return out;
}

function append(list,start,end){
  if(end-start>=tramPeriod){list.push([0,tramPeriod]);return}
  const a=mod(start),b=a+(end-start);
  list.push([a,Math.min(b,tramPeriod)]);
  if(b>tramPeriod)list.push([0,b-tramPeriod]);
}
export function openWindows(blocks){
  const result=[];
  let prior=0;
  for(const [a,b] of blocks.slice().sort((x,y)=>x[0]-y[0])){
    if(a>prior+epsilon)result.push([prior,a]);
    prior=Math.max(prior,b);
    if(prior>=tramPeriod-epsilon)break;
  }
  if(prior<tramPeriod-epsilon)result.push([prior,tramPeriod]);
  return result;
}

// Bound an oriented bus for the entire segment by translating its centre
// along the chord and inflating each half-axis by the maximum angular arc.
// Intersect that strip with the rail's y band. For a slanted turn the x
// extent can be much narrower at the tram than at the bus's widest point.
function span(track,d,x,y,c,s,dx,dy,arc,pad,{length,width}){
  const yt=track.top+rail.clear+d*rail.offset;
  const h=halfRail+dy+arc+pad+epsilon;
  const v=yt-y;
  const reach=Math.abs(s)*length/2+Math.abs(c)*width/2;
  if(Math.abs(v)>h+reach)return null;
  const xe=Math.abs(c)*length/2+Math.abs(s)*width/2;
  const axis=(u,w,r)=>Math.abs(u)<1e-10?[Infinity,Infinity]:
    [(r-w*v*Math.sign(u)+Math.abs(w)*h)/Math.abs(u),(r+w*v*Math.sign(u)+Math.abs(w)*h)/Math.abs(u)];
  const [hi,lo]=axis(c,s,length/2),[high,low]=axis(-s,c,width/2);
  const left=x-dx-arc-pad-Math.min(xe,lo,low)-epsilon;
  const right=x+dx+arc+pad+Math.min(xe,hi,high)+epsilon;
  return left>track.right||right<track.left?null:[left,right];
}

export function crossingWindows(rows,track,{pad=6,guardMs=30,step=40,fleet}={}){
  const bus=busFleet(fleet),radius=Math.hypot(bus.length,bus.width)/2;
  assert.ok(rows.length>=2&&track.kind==='tram'&&pad>=0&&guardMs>=0&&step>0);
  const mid=track.top+rail.clear;
  const band=rail.offset+halfRail+radius+pad+epsilon;
  const blocks=[],events=[];
  let event;
  function occupy(t,v,x,y,angle,dx,dy,arc){
    const c=Math.cos(angle),s=Math.sin(angle);
    for(const d of [-1,1]){
      const extent=span(track,d,x,y,c,s,dx,dy,arc,pad,bus);
      if(!extent)continue;
      for(const [start,end] of tramIntervals(track,d,...extent)){
        // A bus entering at phase P and overlapping at some instant
        // in [t,v] can meet this tram only if P belongs to the interval.
        const low=start-v-guardMs-epsilon,high=end-t+guardMs+epsilon;
        if(!event||event.end<t-epsilon){
          event={start:t,end:v,blocks:[]};events.push(event);
        }
        event.end=v;
        append(event.blocks,low,high);append(blocks,low,high);
      }
    }
  }
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1],b=rows[i];
    if(Math.min(a[2],b[2])>mid+band||Math.max(a[2],b[2])<mid-band)continue;
    const dt=b[0]-a[0],x=b[1]-a[1],y=b[2]-a[2],da=turnDelta(a[3],b[3]);
    const parts=Math.ceil(dt/step);
    assert.ok(Number.isSafeInteger(parts)&&parts>0&&parts<1e6);
    for(let j=0;j<parts;j++){
      const f=(j+.5)/parts;
      occupy(a[0]+j*dt/parts,a[0]+(j+1)*dt/parts,
        a[1]+x*f,a[2]+y*f,a[3]+da*f,Math.abs(x)/(2*parts),Math.abs(y)/(2*parts),radius*Math.abs(da)/(2*parts));
    }
  }
  return {windows:openWindows(blocks),
    events:events.map(({start,end,blocks})=>({start,end,windows:openWindows(blocks)}))};
}
