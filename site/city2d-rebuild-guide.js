// Navigation preferences are reversible. Search hits and bookmarks are
// references only. Re-read geometry under the active pin before each leg.
import {metre} from './city2d-grid.js';
import {hallId,hallName,stationId} from './city2d-rebuild-native.js';
import {planFootway} from './city2d-rebuild-itinerary.js';
import {createRebuildMetro} from './city2d-rebuild-metro.js';

const same=(a,b)=>a?.[0]===b?.[0]&&a?.[1]===b?.[1];
const length=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export const walkLabel=m=>m>=1000?(m/1000).toFixed(1)+' 公里':Math.ceil(m)+' 米';
export const publicTitle=lot=>hallId(lot.id)===lot.id?lot.name:hallName(lot);
// Retained district streets use districtStreet and pedestrianRoadPlace,
// not the replacement block's crossing table. The fourLane route uses
// the centre lines through the original corner points (±166).
function districtZebra(tile,x,y,u,v){
  if(!tile?.fourLane||tile.dy!==160||tile.rural||tile.avenue||tile.lake||
     tile.busCourt||tile.harbor||tile.network?.tunnel||tile.network?.closed||
     tile.roadWorks||tile.place?.promenade||typeof tile.streetSection!=='function')return null;
  // The path follower consumes a corner within .01 units. Pin the
  // reservation to the stripe, without snapping the walking position.
  const cx=tile.x+420,cy=tile.y+440;
  const vertical=Math.abs(v-y)>Math.abs(u-x);
  const side=(vertical?x<cx:y<cy)?-166:166;
  const line=(vertical?cx:cy)+side;
  if(Math.abs((vertical?x:y)-line)>.01||Math.abs((vertical?u:v)-line)>.01)return null;
  // Measure the carriageway perpendicular to the walk, including a
  // retained approach taper. Never reserve the adjacent kerb or turn.
  const half=tile.streetSection(vertical?0:1,(vertical?420:440)+side)?.half;
  if(!Number.isFinite(half)||half<72||half>144)return null;
  const along=vertical?y-cy:x-cx,end=vertical?v-cy:u-cx;
  if(Math.abs(along-end)<.01||Math.abs(along)>half+2*metre||Math.min(along,end)>half||Math.max(along,end)<-half)return null;
  return {x:vertical?line:cx,y:vertical?cy:line,c:+!vertical,s:+vertical,
    halfLength:half,halfWidth:12,level:'surface'};
}
// A surveyed route describes permanent ground. Moving traffic has to
// yield on the actual zebra, and a pedestrian still checks every stride
// against vehicles already there. Never join a second route to this wait.
export function createCrossingGuard(){
  let route=null,held=null;
  function follow(points){route=points.slice(1);held=null;return route}
  function wait(path,x,y,now,tell){
    if(route!==path||!path?.length)return false;
    if(!held||held.x!==x||held.y!==y){
      held={x,y,since:now};
      tell('等车辆通过后继续步行。');
    }
    return now-held.since<30000;
  }
  function priority(path,x,y,tile){
    if(path!==route||!path?.length)return null;
    const [u,v]=path[0];
    if(!tile?.rebuild)return districtZebra(tile,x,y,u,v);
    for(const [a,b,w,h] of tile.rebuild.crossings){
      const cx=a+w/2,cy=b+h/2,horizontal=w>h;
      const along=horizontal?x-cx:y-cy,side=horizontal?y-cy:x-cx;
      const end=horizontal?u-cx:v-cy,offset=horizontal?v-cy:u-cx;
      const half=Math.max(w,h)/2,width=Math.min(w,h)/2;
      if(Math.abs(side)>width||Math.abs(offset)>width||Math.abs(along)>half+2*metre)continue;
      if(Math.min(along,end)>half||Math.max(along,end)<-half)continue;
      return {x:cx,y:cy,c:+horizontal,s:+!horizontal,halfLength:half,halfWidth:width,level:'surface'};
    }
    return null;
  }
  return {follow,wait,priority};
}
export function finderDoor(row) {
  const title=publicTitle(row),place=row.place;
  return {key:'door:'+hallId(row.id),measured:row.id,name:place?.label?place.label+' · '+title:title,
    near:[...row.point,title],detail:[place?.fullAddress||row.settlementName,
      place?.detail||(row.kind==='housing'?'住宅入口':'公共入口')].join(' · ')};
}

// Surface directions come from the selected entrance, including secondary
// exits. Never swap to a closer-looking shaft on the wrong side of a road.
export function firstLeg(plan) {
  const {start,to,route}=plan;
  if(!route)return null;
  const foot=route.legs[0],points=foot.points;
  const transfer=route.legs.find(q=>q.kind==='ride'||q.kind==='passage');
  const tube=transfer?.kind==='passage';
  const next=tube?transfer.points[0]:transfer?route.legs.find(q=>q.kind==='enter').points[0]:to.point;
  if(!same(start,points[0])||!same(next,points.at(-1)))throw Error('disconnected door plan');
  const message=tube?
    '经'+transfer.lineName+'到'+transfer.toName.slice(-2)+' · 地道 '+walkLabel(transfer.distanceM)+
    ' · 约 '+Math.ceil(transfer.durationMs/1000)+' 秒':transfer?
    transfer.lineName+' → '+transfer.toName+' · 步行 '+walkLabel(route.walkM)+
      ' · 含候车约 '+Math.ceil(route.durationMs/60000)+' 分钟':
    '步行到'+publicTitle(to)+' · '+walkLabel(route.distanceM);
  return {id:tube?transfer.exitId:transfer?route.entry.exitId:to.station??hallId(to.id),points,transfer,message};
}
// The directory stores public ids, never personal destinations or receipts.
// Outside housing with its own feeder may still need a second service.
export function shoppingFrom(area,point){
  const b=area.at(...point)?.lots.find(l=>l.spec.kind==='housing'&&length(l.point,point)<=29);
  if(!b)return null;
  const assigned=area.shops?.get(b.id);
  if(assigned)return {...assigned,label:assigned.lineId?'乘地铁去商店':'步行去商店',from:b.id};
  const r=area.metro.regional?.find(q=>q.kind==='rural'&&q.settlement===b.settlementId);
  if(!r)return null;
  const pair=r.entryId&&r.exitId?{entryId:r.entryId,exitId:r.exitId}:{};
  return {destination:r.targetDoor,lineId:r.line,...pair,from:b.id,label:r.line?'乘地铁去商店':'步行去商店'};
}
export function connectionFrom(area,point) {
  const block=area.at(...point);
  for(const t of area.metro.terminals){
    const fromHall=block?.lots.some(b=>b.id===t.id&&length(b.point,point)<=29);
    if(!fromHall&&length(t.point,point)>29)continue;
    const label=fromHall?'原站检票口':t.mode==='航空'?'城市候机厅':'城市候车厅';
    return {destination:fromHall?stationId(t.id):t.id,label:(t.line?'乘地铁去':'步行去')+label};
  }
  if(block?.extension){
    const lot=block.lots.find(l=>length(l.point,point)<=29);
    const link=lot&&area.metro.access.find(l=>l.settlement===lot.settlementId);
    if(link)return {...link,from:lot.id};
  }
  return shoppingFrom(area,point);
}

export function reachableGate(world,point,preferred=null) {
  let best=null;
  const gates=world.area().metro.gates;
  // Solve the nearest candidates first. Two platforms sharing one surveyed
  // entrance need only one walk, even in the centre of a large city.
  const pool=preferred&&gates.has(preferred)?[gates.get(preferred)]:gates.values();
  const candidates=[],seen=new Set();
  for(const gate of pool){
    const key=gate.station.hub??gate.exitId;
    if(seen.has(key))continue;
    seen.add(key);
    const d=length(point,gate.entry.point)/metre;
    if(d<=800)candidates.push({d,gate});
  }
  for(const {d,gate} of candidates.sort((a,b)=>a.d-b.d)){
    if(best&&d>=best.distanceM)break;
    const arrived=d*metre<=16&&world.ground().clear(point,gate.entry.point);
    const route=arrived?null:world.walk(point,gate.entry.point,{limit:6000});
    if(!arrived&&(!route||route.distanceM>800))continue;
    const distanceM=arrived?d:route.distanceM;
    if(!best||distanceM<best.distanceM)best={gate,arrived,distanceM,route};
  }
  return best;
}

// The station suggestion is UI only, never a movement permission. Manual
// joystick movement leaves path.length empty in the host, so the old
// per-half-metre refresh accidentally ran full route searches while walking.
// Keep the last verified suggestion during motion; revalidate on a real tap
// through the host's existing walking/entry path. Re-solve when feet settle.
export function createGatePreview({settleMs=150,solve=reachableGate}={}){
  let previous=null,lastMove=-Infinity,area=null,preference=null,held=null,revision=0;
  function observe(world,point,preferred,walking,now){
    const next=world.area();
    if(next!==area||preferred!==preference){
      area=next;preference=preferred;held=null;revision++;
    }
    if(walking||previous&&!same(previous,point))lastMove=now;
    previous=[...point];
    return {moving:walking||now-lastMove<settleMs,revision};
  }
  function nearest(world,point,preferred,moving){
    if(!moving){held=solve(world,point,preferred);return held}
    // A suggestion from another pin/window or from outside the 800m
    // search range cannot be carried over as a current station.
    if(!held||world.area()!==area||preferred!==preference||
       world.area().metro.gates.get(held.gate.exitId)!==held.gate||
       length(point,held.gate.entry.point)>800*metre)return null;
    const d=length(point,held.gate.entry.point);
    const arrived=d<=16&&world.ground().clear(point,held.gate.entry.point);
    return {...held,arrived,preview:!arrived};
  }
  function reset(){previous=null;lastMove=-Infinity;area=null;preference=null;held=null;revision++}
  return {observe,nearest,reset};
}

export function interchange(world,gate) {
  if(!gate)return [];
  const hub=gate.station.hub;
  if(!hub)return [gate];
  return [...world.area().metro.gates.values()].filter(g=>g.station.hub===hub&&
    g.entry.plotId===gate.entry.plotId&&same(g.entry.point,gate.entry.point));
}

// Describe the ends of the same station relative to their common centre.
// For a guided trip include the vertical and horizontal station journey
// and the actual street path, including any public pedestrian passage.
export function stationExits(session,p,target){
  if(p?.stage!=='platform')return null;
  const gate=session.world.area().metro.gates.get(p.stationId);
  if(!gate?.station.exits?.length||gate.lineId!==p.lineId)return null;
  const all=[gate.station,...gate.station.exits];
  const [x,y]=[0,1].map(k=>all.reduce((n,g)=>n+g.point[k],0)/all.length);
  const compass=['东','东南','南','西南','西','西北','北','东北'];
  const pin=session.pin,metro=target&&createRebuildMetro({pin,lines:[gate.line]});
  let best=null;
  const directions=new Map();
  for(const [i,e] of all.entries()){
    const [a,b]=e.point,id=i?'exit:'+e.id:'exit';
    const dir=a===x&&b===y?'中央':compass[(8+Math.round(Math.atan2(b-y,a-x)*4/Math.PI))%8];
    directions.set(id,dir);
    if(!target||length(e.point,target.point)>800*metre)continue;
    const inside=metro.access(p.lineId,p.stationId,e.id);
    if(!inside||inside.distanceM>=800)continue;
    const walk=planFootway({pin,from:e,to:target,ground:session.world.ground(),walkLimitM:800-inside.distanceM});
    if(!walk||inside.distanceM+walk.distanceM>800)continue;
    const durationMs=inside.durationMs+walk.durationMs;
    if(!best||durationMs<best.durationMs)best={id,number:i+1,dir,durationMs,surfaceM:walk.distanceM};
  }
  return {directions,best};
}

export function createDoorGuide(session,ui) {
  const {world}=session;
  let target=null,plannedGate=null,ride=null,journey=[],computing=false,serial=0;
  const pending=()=>computing;
  const goal=()=>target?.id===session.guide()?target:null;
  async function resume(){
    const id=session.guide();
    if(!id)return;
    const job=++serial;
    try{
      const to=await session.destination(id);
      if(serial!==job||session.guide()!==id||!to)return;
      target=to;
      // The persisted trip is authoritative. Reconstruct only the hint
      // using today's stops, never a saved coordinate or boarding command.
      const p=session.metro().pose();
      if(p&&['enter','platform','transfer','ride'].includes(p.stage)&&world.gate(p.stationId)){
        const route=session.metro().plan({from:{id:'pedestrian',point:session.street()},
          to,ground:world.ground(),walkLimitM:800});
        ride=route?.legs.find(q=>q.kind==='ride')??null;
        journey=route?.legs??[];
      }
    }catch{ui.tell('暂时无法核对目的地，已保留原行程。')}
  }
  async function cancel(){
    if(computing)return;
    const job=++serial;
    computing=true;
    try{
      if(session.guide())await session.bookmark(null);
      if(serial!==job)return;
      target=null;plannedGate=null;ride=null;journey=[];
      ui.stopGuide();
    }catch{ui.tell('未能取消目的地，请重新连接。')}
    finally{computing=false}
  }
  async function begin(id,mode='autoPublicTrip',current=()=>true) {
    if(computing||!current()||!ui.available(mode)||session.locked()||session.scene()!=='street')return false;
    const job=++serial;
    computing=true;
    try{
      const point=ui.point();
      session.mark(point);
      const direct=mode==='navigate'||mode==='motorwayMode';
      const plan=direct?{to:await session.destination(id),start:point}:
        await session.directions(id,{transit:mode==='autoPublicTrip'});
      const ready=()=>current()&&job===serial&&!session.locked()&&session.scene()==='street'&&same(point,ui.point());
      if(!plan?.to||!ready())return false;
      const leg=firstLeg(plan);
      if(plan.route?.legs.some(l=>l.kind==='ride')&&!ui.railEnabled())return false;
      if(!direct&&!leg)return false;
      if(leg?.transfer){
        const gate=world.area().metro.gates.get(leg.id);
        if(!gate||!same(gate.entry.point,leg.points.at(-1)))return false;
      }
      if(!direct)await session.bookmark(plan.to.id,mode==='walkTrip');
      else if(session.guide())await session.bookmark(null);
      // A player may move while the bookmark is in flight. Update only
      // the acknowledged target, never start the stale route in that case.
      if(job!==serial||session.guide()!==(direct?null:plan.to.id))return false;
      target=direct?null:plan.to;
      plannedGate=null;ride=null;journey=[];
      if(!ready())return false;
      ui.close();
      plannedGate=leg?.transfer?leg.id:null;
      ride=leg?.transfer??null;
      journey=plan.route?.legs??[];
      if(direct)ui.compass(publicTitle(plan.to),plan.to.point);
      else{
        world.at(...leg.points.at(-1));
        ui.follow(leg);
      }
      return true;
    }catch{return false}
    finally{computing=false}
  }
  // Wait for an explicit tap to continue after leaving a train. Alighting,
  // switching entrances and stopping never trigger another paid action.
  function stage(point) {
    const to=goal();
    if(to&&length(to.point,point)<=1)return {arrived:true,id:to.id,label:'到达 · '+publicTitle(to)};
    if(to)return {id:to.id,mode:session.walkOnlyGuide?.()?'walkTrip':'autoPublicTrip',
      label:'继续前往 '+publicTitle(to)};
    if(session.guide())return null;
    const link=connectionFrom(world.area(),point);
    return link?{id:link.destination,label:link.label??(link.mode==='metro'?'乘地铁去聚居点中心':'步行去聚居点中心')}:null;
  }
  function exited(){plannedGate=null;ride=null;journey=[]}
  function suggestedStop(p){
    if(p?.stage!=='platform')return null;
    const step=journey.find(q=>q.kind==='ride'&&q.lineId===p.lineId&&q.from===p.stationId)??ride;
    return step?.lineId===p.lineId&&step?.from===p.stationId?step.to:null;
  }
  function suggestedChange(p){
    if(p?.stage!=='platform')return null;
    return journey.find(q=>q.kind==='transfer'&&q.actionId&&q.from?.lineId===p.lineId&&
      q.from.stationId===p.stationId)?.actionId??null;
  }
  const exitOptions=p=>stationExits(session,p,goal());
  const exitSuggestion=p=>exitOptions(p)?.best?.id??null;
  return Object.freeze({begin,resume,cancel,stage,exited,exitOptions,exitSuggestion,suggestedStop,suggestedChange,pending,
    goal,preferred:()=>goal()?plannedGate:null});
}
