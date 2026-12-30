// Nearby street display only. Boarding is always a separate scene action.
// No browser clock can advance a vehicle past the server's authorized slice.
import {expectRevision} from './city2d-map-contract.js';
import {metre} from './city2d-grid.js';
import {upright} from './city2d-projection.js';
import {busDwellMs,busFleet,busPathSample} from './city2d-rebuild-link-bus.js';
import {clamp01,isLinkPoint,metresBetween,motionTime} from './city2d-rebuild-link-motion.js';

const inks={regional:'#157367',silver:'#aa6833',rural:'#425eaa',tram:'#983b4b'};
const near=(cam,x,y,pad)=>!cam||x>=cam.left-pad&&x<=cam.right+pad&&y>=cam.top-pad&&y<=cam.bottom+pad;
const routeFor=v=>'links/'+v.vehicleId;
const validPhase=t=>Number.isFinite(t)&&t>=0;

// The original car renderer and contact solver read the same model. Keep
// the bus role for priority decisions, but use the real smaller chassis
// when passing a rural bus to drawTraffic or roadVehicleFootprint.
export function linkChassis(v){
  return v?.linkBus&&v.fleet!=='v-city'?{...v,bus:false,shape:v.fleet}:v;
}
export function streetBusPose(v,elapsed,district,districtAt,revision){
  if(!validPhase(elapsed))return null;
  let part;
  for(let i=v.parts.length-1;i>=0;i--){
    const p=v.parts[i];
    if(p.rows[0][0]<=elapsed&&p.rows.at(-1)[0]>=elapsed){part=p;break}
  }
  if(!part)return null;
  const [,x,y,angle,travel]=busPathSample(part.rows,elapsed);
  if(districtAt(x,y)!==district)return null;
  const wait=elapsed-part.dock;
  const doors=part.stopped?clamp01(Math.min(wait,busDwellMs-wait)/350):0;
  const open=doors>0&&part.door&&part.foot;
  return {bus:true,linkBus:true,route:routeFor(v),service:part.service,vehicleId:v.vehicleId,
    fleet:v.fleet,shape:v.fleet,groundRevision:revision,source:v.source,color:inks[v.source],
    x,y,angle,spin:travel/9,stopped:part.stopped,brake:part.stopped,atStop:part.atStop,doors,
    ...(open?{doorX:part.door[0],doorY:part.door[1],footX:part.foot[0],footY:part.foot[1]}:{})};
}

function prepare(r,pin,district){
  if(!r?.ok||!r.traffic||!motionTime(r.nowMs))return null;
  expectRevision(r.pin,pin);
  const t=r.traffic;
  if(t.district!==district||!isLinkPoint(t.point)||t.horizonMs!==30000||!(t.rangeM>0&&t.rangeM<=240)||
     !Array.isArray(t.stops)||!Array.isArray(t.vehicles)||!t.stamps)return null;
  const vehicles=new Map();
  for(const v of t.vehicles){
    if(!v?.vehicleId||!busFleet(v.fleet)||!Array.isArray(v.parts)||!v.parts.length||
       !Object.hasOwn(inks,v.source)||vehicles.has(routeFor(v)))return null;
    vehicles.set(routeFor(v),v);
  }
  return {data:t,start:r.nowMs,end:r.nowMs+t.horizonMs,vehicles};
}
function sign(ctx,stop,label){
  const tint=stop.delayed?'#795016':inks[stop.source],tram=stop.source==='tram',small=stop.source==='rural';
  ctx.save();ctx.translate(...stop.point);upright(ctx);
  ctx.fillStyle='#203940';ctx.fillRect(8,-39,3,39);
  ctx.fillStyle='#faf8e8';ctx.beginPath();ctx.roundRect(-5,-62,29,28,6);ctx.fill();
  ctx.fillStyle=tint;ctx.beginPath();ctx.roundRect(-3,-60,25,24,5);ctx.fill();
  ctx.fillStyle='#fffdf4';ctx.beginPath();ctx.roundRect(1,-55,17,13,small?5:2);ctx.fill();
  ctx.fillStyle=tint;ctx.fillRect(3,-53,13,6);
  if(!small)ctx.fillRect(8,-53,2,6);
  ctx.fillStyle='#fffdf4';
  if(tram){
    ctx.fillRect(3,-59,12,1.6);ctx.fillRect(8,-58,1.6,3);
    ctx.fillRect(3,-40,13,1.4);
  }else for(const x of [3,13])ctx.fillRect(x,-42,3,2.5);
  if(label){
    const text=stop.delayed?'电车暂缓':stop.name;
    ctx.font='bold 13px "Noto Sans CJK SC", sans-serif';
    const w=Math.min(155,ctx.measureText(text).width+16);
    ctx.fillStyle='#13363b';ctx.beginPath();ctx.roundRect(27,-60,w,23,5);ctx.fill();
    ctx.fillStyle='#fffbea';ctx.textAlign='left';ctx.textBaseline='middle';ctx.fillText(text,35,-48,w-16);
  }
  ctx.restore();
}

export function createLinkTraffic({read,pin,districtAt,now=()=>performance.now()}){
  if(typeof read!=='function'||typeof districtAt!=='function')throw Error('缺少街面交通接口');
  let stopped=false,busy=null,area=null,frame=null,prior=null,point=null,phase=0,paused=false,nextCheck=0;
  function retireRead(){
    const request=busy;
    busy=null;
    request?.controller.abort();
  }
  function clear(){
    retireRead();area=frame=prior=point=null;nextCheck=0;
  }
  function current(t){
    if(!area||!validPhase(t))return null;
    const packet=frame&&t>=frame.start?frame:prior;
    return packet&&packet.start<=t&&t<=packet.end&&metresBetween(point,packet.data.point)<packet.data.rangeM?packet:null;
  }
  function step({point:p,district,motionMs,paused:hold=false,active=true}={}){
    if(stopped)return;
    if(!active||!district||!isLinkPoint(p)||!validPhase(motionMs)||districtAt(...p)!==district){
      if(area)clear();return;
    }
    if(district!==area||motionMs<phase||hold!==paused)clear();
    point=p;area=district;phase=motionMs;paused=hold;
    const time=now();
    // Wall time keeps a stalled read from blocking refresh even if scene
    // time is paused. Retry only from a subsequent active street frame.
    if(busy&&time>=busy.deadline)retireRead();
    if(busy||time<nextCheck)return;
    // Preserve at least the 12.6 seconds used by the original priority
    // lookahead. Movement triggers an earlier refresh on a long street.
    if(frame&&phase<frame.end-16000&&metresBetween(p,frame.data.point)<frame.data.rangeM*.35)return;
    const request={controller:new AbortController(),deadline:time+8000};
    busy=request;
    nextCheck=time+650;
    Promise.resolve().then(()=>busy===request?read(request.controller.signal):null).then(r=>{
      if(busy!==request||now()>=request.deadline)return;
      const q=prepare(r,pin,district);
      if(!q||q.end<=phase||q.data.paused!==paused||q.start>phase+3500||
        frame&&(frame.start>q.start||frame.data.groundSeq>q.data.groundSeq)){
        nextCheck=now()+1700;return;
      }
      prior=current(phase);
      frame=q;
    }).catch(()=>{if(busy===request)nextCheck=now()+2000}).finally(()=>{if(busy===request)busy=null});
  }
  function sample(route,t){
    const packet=current(t),v=packet?.vehicles.get(route);
    if(!v)return null;
    const table=v.source==='rural'?'rural':'bus';
    return streetBusPose(v,t-packet.start,area,districtAt,packet.data.stamps[table]);
  }
  function nearby(t,x,y,cam){
    const packet=current(t),found=[];
    if(!packet||!Number.isFinite(x)||!Number.isFinite(y))return found;
    for(const name of packet.vehicles.keys()){
      const v=sample(name,t);
      if(v&&near(cam,v.x,v.y,900))found.push(v);
    }
    return found;
  }
  function stops(t=phase){return current(t)?.data.stops??[]}
  function hit(x,y,t=phase,maxM=1.6){
    let found=null,limit=maxM*metre;
    for(const s of stops(t)){
      const d=Math.hypot(x-s.point[0],y-s.point[1]);
      if(d<limit){limit=d;found=s}
    }
    return found;
  }
  function drawStops(ctx,cam,t=phase){
    if(!ctx||!point)return;
    const labels=[];
    for(const s of stops(t)){
      if(!near(cam,...s.point,160))continue;
      const label=metresBetween(point,s.point)<=18&&labels.every(p=>metresBetween(p,s.point)>8);
      if(label)labels.push(s.point);
      sign(ctx,s,label);
    }
  }
  function dispose(){stopped=true;clear()}
  return {step,nearby,sample,drawStops,stops,hit,dispose};
}
