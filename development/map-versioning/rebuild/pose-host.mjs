// One process, one trusted snapshot. HTTP authentication supplies the scope.
// A pose packet contains a path, never permission, transit proof or a clock.
// No production save, building, tenancy, fare or vehicle data is modified.
import {sameRecord as equal} from './json-equal.mjs';
import {stationChange} from './metro-revision.mjs';
import {across,deep,metre,streetRow,streetTop} from '../../../site/city2d-grid.js';
import {expectRevision,requirePin,sameRevision,verifyLot} from '../../../site/city2d-map-contract.js';
import {mapUpdate} from '../../../site/city2d-map-updates.js';
import {contains} from '../../../site/city2d-rebuild-block.js';
import {createFloorVisit} from '../../../site/city2d-rebuild-floor.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {isPassage} from '../../../site/city2d-rebuild-passage.js';
import {cityEntrance,serviceLift} from '../../../site/city2d-rebuild-metro-city.js';
import {originalTerminal,terminalHall} from '../../../site/city2d-rebuild-transit-station.js';
import {blocker,lakeFooting,parkLakeSurface} from '../../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../../site/city2d-streets.js';
import {crossesWater} from '../../../site/city2d-rebuild-links.js';
import {blockClear,floorClear,terrainClear,clip} from '../../../site/city2d-rebuild-physics.js';
import {railMotionProtocol} from '../../../site/city2d-rail-resume.js';

const defaultScope=key=>typeof key==='string' && /^[0-9a-f]{64}$/.test(key);
const speedLimit=(_,scene)=>scene==='street'?240:120;
const point=p=>Array.isArray(p) && p.length===2 && Number.isFinite(p[0]) && Number.isFinite(p[1]) &&
  p[0]>=0 && p[1]>=0 && p[0]<across*840 && p[1]<streetTop(deep);
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const same=(a,b)=>a[0]===b[0] && a[1]===b[1];
const copy=p=>Object.freeze([p[0],p[1]]);
const steps=new Set(['move','enter','level','exit']);
const fields=new Set(['pin','seq','action','points','door','level','acceptPrefix']);
const jitterMs=100;
const maxPathMs=3000;
class Refused extends Error {}
function check(ok,reason) {
  if(!ok)throw new Refused(reason);
}
function pathLength(path) {
  let d=0;
  for(let n=1;n<path.length;n++)d+=distance(path[n-1],path[n]);
  return d;
}

// A dry navigation graph is not the authority over a foot that has
// already waded into a native park. Admit only the original painted shore
// and its eight-unit bank contact. This lives in the ordinary pose owner:
// it adds no route, no client flag, no water rescue and no vehicle permit.
function nativeShore(network,a,b){
  const i=Math.floor(a[0]/840),j=streetRow(a[1]);
  if(i!==Math.floor(b[0]/840)||j!==streetRow(b[1]))return false;
  const cell=network.lookup(i,j),{tile,terrain,bounds}=cell;
  if(cell.changed||!tile?.lake||!Array.isArray(tile.water)||
    !equal(tile.water,parkLakeSurface)||terrain?.water?.length!==1||!bounds||
    ![a,b].every(p=>contains(bounds,...p,8))||crossesWater(a,b))return false;
  const [u,v,rx,ry]=parkLakeSurface,cx=tile.x+u,cy=tile.y+v;
  const relative=p=>[(p[0]-cx)/rx,(p[1]-cy)/ry];
  const [ax,ay]=relative(a),[bx,by]=relative(b),dx=bx-ax,dy=by-ay,d=dx*dx+dy*dy;
  // In normalized ellipse coordinates the perpendicular projection is
  // the deepest point of the whole segment, not just a sampled endpoint.
  const k=d?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/d)):0;
  const at=k=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k];
  if(lakeFooting(tile,...at(k))?.kind==='deep')return false;
  if(terrainClear({water:terrain.water},a,b,{radius:8})||
    !terrainClear({solids:terrain.solids},a,b,{radius:8}))return false;
  // Keep the entire exception in the local lakeside enclosure. Never use
  // the water contact to cross a dry road or skip a neighbouring obstacle.
  const n=Math.max(1,Math.ceil(distance(a,b)/2));
  for(let k=0;k<=n;k++){
    const p=at(k/n);
    if(pedestrianRoadPlace(tile,...p))return false;
  }
  return true;
}

// Saving an actually reached ordinary pedestrian position is not a route
// preference. Match the visible original ground's physical solids and
// water policy; don't apply the navigation graph's unmarked-road ban,
// synthetic river reservation or dry-park routing to the saved foot.
function nativeReachedFoot(tile,a,b){
  if(!tile||![a,b].every(point))return false;
  const solids=[];
  const add=([x,y,w,h,kind])=>{
    if(kind==='bus-sign'){x+=20;y+=40;w=6;h=4}
    if(w>0&&h>0)solids.push({rect:[tile.x+x,tile.y+y,w,h]});
  };
  for(const q of tile.boxes??[])add(q);
  for(const lamp of tile.streetLights??[])add(lamp.base);
  if(!terrainClear({solids},a,b,{radius:8}))return false;
  // The original manual avatar can swim in its authored park lake;
  // all other real water retains the original centre-foot collision.
  // Tangent ground contact is dry, not a failed saved position.
  if(tile.water&&!tile.lake){
    const [cx,cy,rx,ry]=tile.water;
    if(![cx,cy,rx,ry].every(Number.isFinite)||rx<=0||ry<=0)return false;
    const relative=p=>[(p[0]-tile.x-cx)/rx,(p[1]-tile.y-cy)/ry];
    const [x,y]=relative(a),[u,v]=relative(b),dx=u-x,dy=v-y,d=dx*dx+dy*dy;
    const t=d?Math.max(0,Math.min(1,-(x*dx+y*dy)/d)):0;
    if((x+t*dx)**2+(y+t*dy)**2<1)return false;
  }
  return true;
}

// read and land are synchronous. Preload the destination district before
// acknowledging a completed server metro trip. land is never a client action.
// Optional migrate(scope,pin) is a private, trusted projection supplied by
// the original owner. It may restore an untouched scope once, via recover.
export function createPoseHost({pin,view,initial,clock,access=()=>[],original=null,readPin=()=>view.pin,retained,
  validScope=defaultScope,maxSpeed=speedLimit,canMove=()=>true,migrate,resumeOnly=false}={}) {
  let bound=Object.freeze({...requirePin(pin)}),records=new Map(),grounds=new WeakMap(),transition=null;
  const busy=new Set();
  const topology=()=>original?.busGroundRevision?.();
  function checkMap() {
    try{expectRevision(view.pin,bound);expectRevision(readPin(),bound)}
    catch{throw new Refused('stale-map-revision')}
  }
  checkMap();
  // A cold owner can have a verified record but no default spawn. Never
  // assign a temporary stranger's residence when recovery is unavailable.
  let initialId=null,area=null,start=null;
  if(resumeOnly)check(initial==null,'unexpected-initial-door');
  else {
    verifyLot(initial);
    initialId=initial.id;area=initial.district;
    start=copy(initial.point);
    const first=view.cached(area)?.locate(initial.id);
    check(first && same(first.point,start) && view.districtFor(initial.id)===area &&
      view.districtAt(...start)===area && blockClear(view.cached(area).at(...start),start),'invalid-initial-door');
  }

  function time(active=false) {
    const t=clock();
    check(t && Number.isFinite(t.motionMs) && t.motionMs>=0 && t.motionMs<=Number.MAX_SAFE_INTEGER &&
      Number.isSafeInteger(t.revision??0) && (t.revision??0)>=0 &&
      (t.protocol==null || t.protocol===railMotionProtocol),'invalid-clock');
    if(active)check(!t.paused,'paused');
    return {ms:t.motionMs,revision:t.revision??0};
  }
  function valid(scope) {
    try{return typeof scope==='string' && scope.length>0 && validScope(scope)===true}
    catch{return false}
  }
  function visit(scope,lot,level=1,position) {
    const allowed=access(lot,scope);
    check(Array.isArray(allowed),'access-unavailable');
    return createFloorVisit({lot,level,visibleUnits:allowed,point:position});
  }
  function prepare(pin,old,t,credit,position,district,lot=null,level=null) {
    const seq=old?old.pose.seq+1:0;
    check(Number.isSafeInteger(seq) && point(position) && district && (!lot ||
      (lot.district===district && Number.isSafeInteger(level) && level>=1 && level<=lot.spec.levels)),'invalid-pose');
    const pose=Object.freeze({pin,seq,motionMs:t.ms,scene:lot?'indoor':'street',district,
      point:copy(position),...(lot?{door:lot.id,level}:{})});
    return {pose,credit,revision:t.revision,lot};
  }
  function store(scope,...args) {
    const row=prepare(bound,...args);
    records.set(scope,row);
    return row.pose;
  }
  function read(scope) {
    if(transition||!valid(scope))return null;
    try {
      checkMap();
      const r=records.get(scope);
      if(!r)return start?store(scope,null,time(),jitterMs,start,area):null;
      if(r.lot && !visit(scope,r.lot,r.pose.level,r.pose.point)) {
        // Revocation closes the old private floor. Only its public doorstep
        // can be returned, never another apartment or an indoor coordinate.
        const t=time();
        check(t.ms>=r.pose.motionMs && t.revision>=r.revision,'clock-rewound');
        checkMap();
        return store(scope,r,t,0,r.lot.point,r.lot.district);
      }
      checkMap();
      return r.pose;
    }catch{return null}
  }
  function ground(district,source=original,cache=grounds) {
    const revision=source?.busGroundRevision?.(),cached=cache.get(district);
    if(cached && cached.revision===revision)return cached.network;
    const network=streetGround(district,source);
    cache.set(district,{revision,network});
    return network;
  }
  // A rare fallback runs only when the original dry navigation check
  // cannot confirm an ordinary move. Union the actually present signed
  // shards at this segment (as the client does), then sweep their actual
  // solids. Do not apply one district's native fallback to its neighbour.
  async function reachedFoot(a,b,loaded){
    const shards=new Map(),n=Math.max(1,Math.ceil(distance(a,b)/4));
    for(let k=0;k<=n;k++){
      const p=[a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n];
      for(const [x,y] of [[0,0],[-8,-8],[-8,8],[8,-8],[8,8]]){
        const q=[p[0]+x,p[1]+y],id=point(q)&&view.districtAt(...q);
        if(!id){if(!x&&!y)return false;continue}
        if(shards.has(id))continue;
        const district=await view.district(id,bound);
        if(district?.district!==id)return false;
        const network=loaded.get(id)??ground(district);
        loaded.set(id,network);shards.set(id,{district,network});
      }
    }
    const aI=Math.floor(Math.min(a[0],b[0])/840),bI=Math.floor(Math.max(a[0],b[0])/840);
    const aJ=streetRow(Math.min(a[1],b[1])),bJ=streetRow(Math.max(a[1],b[1]));
    const along=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
    for(let j=aJ;j<=bJ;j++)for(let i=aI;i<=bI;i++){
      const bounds=[i*840,streetTop(j),840,streetTop(j+1)-streetTop(j)];
      const span=clip(bounds,a,b);
      if(!span)continue;
      const u=along(span[0]),v=along(span[1]);
      if(span[0]===span[1]&&(Math.floor(u[0]/840)!==i||streetRow(u[1])!==j))continue;
      const cells=[...shards.values()].map(({network})=>network.lookup(i,j));
      const measured=cells.filter(q=>q.changed);
      if(measured.length){
        const box=[Math.min(u[0],v[0])-8,Math.min(u[1],v[1])-8,
          Math.abs(u[0]-v[0])+16,Math.abs(u[1]-v[1])+16];
        const solids=[];
        for(const {district} of shards.values())for(const block of district.around(box)){
          for(const lot of block.lots)solids.push({rect:lot.rect});
          for(const station of block.stations??[])solids.push({rect:station.rect});
        }
        if(!terrainClear({solids},u,v,{radius:8})||
           measured.some(q=>q.terrain&&!terrainClear(q.terrain,u,v,{radius:8})))return false;
      }else{
        const native=cells.find(q=>q.tile)?.tile;
        if(!nativeReachedFoot(native,u,v))return false;
      }
    }
    return true;
  }
  async function street(path,acceptPrefix=false,ordinaryFoot=false) {
    let end,previousDistrict;
    const loaded=new Map();
    for(let n=0;n<path.length;n++) {
      const a=path[n-1]??path[0],b=path[n];
      const parts=Math.max(1,Math.ceil(distance(a,b)/8));
      const traversed=new Set();
      for(let k=0;k<=parts;k++){
        const x=k===parts?b[0]:a[0]+(b[0]-a[0])*k/parts;
        const y=k===parts?b[1]:a[1]+(b[1]-a[1])*k/parts;
        end=view.districtAt(x,y);
        check(end,'unknown-district');
        if(!loaded.has(end))loaded.set(end,ground(await view.district(end,bound)));
        const network=loaded.get(end);
        const tile=network.lookup(Math.floor(x/840),streetRow(y));
        check(tile.changed || tile.tile,'ground-unavailable');
        traversed.add(network);
      }
      // Only actual ordinary foot movement is independent of dry routing.
      // Existing transport/parking/door proofs keep their original guard.
      if(ordinaryFoot===true&&([...traversed].every(network=>network.clear(a,b,8))||
        await reachedFoot(a,b,loaded))){previousDistrict=end;continue}
      // Check the complete segment even if submitted as one long movement.
      for(const network of traversed){
        if(network.clear(a,b,8)||ordinaryFoot===true&&nativeShore(network,a,b)||ordinaryFoot&&network.reachedRoad(a,b))continue;
        // Never skip the obstruction or authorize an unvalidated suffix.
        // A prefix requires actual displacement, not a new seq at the origin.
        if(acceptPrefix&&n>1&&!same(path[0],a))return {district:previousDistrict,count:n-1};
        check(false,'blocked-street');
      }
      previousDistrict=end;
    }
    return acceptPrefix?{district:end,count:path.length-1}:end;
  }
  function budget(scope,record,t,path) {
    const speed=typeof maxSpeed==='function'?maxSpeed(scope,record.pose.scene):maxSpeed;
    check(Number.isFinite(speed) && speed>0 && speed<=speedLimit(scope,record.pose.scene),'invalid-speed-limit');
    const elapsed=t.ms-record.pose.motionMs;
    const available=Math.min(maxPathMs,elapsed+record.credit);
    const used=1000*pathLength(path)/speed;
    check(used<=available+1e-8,'too-fast');
    // An allowance for one late heartbeat, not one allowance per packet.
    return Math.max(0,Math.min(jitterMs,available-used));
  }
  async function transact(scope,op) {
    if(transition)return {ok:false,reason:'map-update-pending',pose:null};
    if(!valid(scope))return {ok:false,reason:'invalid-scope',pose:null};
    if(busy.has(scope))return {ok:false,reason:'move-pending',pose:read(scope)};
    busy.add(scope);
    try{
      checkMap();
      const pose=read(scope),record=records.get(scope);
      check(pose && record?.pose===pose,'pose-unavailable');
      check(canMove(scope)===true,'transit-active');
      const t=time(true),revision=topology();
      check(t.ms>=record.pose.motionMs && t.revision>=record.revision,'clock-rewound');
      const next=await op(record,t);
      checkMap();
      check(valid(scope) && canMove(scope)===true,'transit-active');
      const end=time(true);
      check(end.ms>=t.ms && end.revision===t.revision,'clock-changed');
      check(records.get(scope)===record && revision===topology(),'pose-changed');
      if(next.lot)check(visit(scope,next.lot,next.level,next.position),'access-changed');
      checkMap();
      const result=store(scope,record,t,next.credit,next.position,next.district,next.lot,next.level);
      return {ok:true,pose:result,...next.acceptedPoints!==undefined?{acceptedPoints:next.acceptedPoints}:{}};
    }catch(e){
      return {ok:false,reason:e instanceof Refused?e.message:'pose-unavailable',pose:read(scope)};
    }finally{busy.delete(scope)}
  }

  function move(scope,request) {
    return transact(scope,async(record,t)=>{
      const {pose}=record;
      check(request && typeof request==='object' && !Array.isArray(request) &&
        Object.keys(request).every(k=>fields.has(k)),'invalid-request');
      try{expectRevision(request.pin,bound)}catch{throw new Refused('stale-map-revision')}
      const {seq,action='move',points=[],door,level}=request;
      check(!Object.hasOwn(request,'acceptPrefix')||request.acceptPrefix===true&&action==='move'&&!record.lot,'invalid-request');
      check(seq===pose.seq,'stale-pose');
      check(steps.has(action) && Array.isArray(points) && points.length<=512 &&
        (points.length || action!=='move'),'invalid-path');
      const path=[pose.point];
      for(const p of points){
        check(point(p),'invalid-point');
        path.push(copy(p));
      }
      if(!record.lot) {
        const entering=action==='enter';
        check((action==='move' && door==null || entering && typeof door==='string') &&
          (level==null || entering && level===1),'invalid-street-action');
        const lot=entering?await view.locate(door,bound):null;
        if(entering){
          check(lot?.id===door && distance(path.at(-1),lot.point)<=1.5*metre,'not-at-door');
          path.push(lot.point);
        }
        const credit=budget(scope,record,t,path);
        if(request.acceptPrefix===true){
          const {district,count}=await street(path,true,true);
          if(count<points.length)return {credit:budget(scope,record,t,path.slice(0,count+1)),district,position:path[count],acceptedPoints:count};
          return {credit,district,position:path.at(-1)};
        }
        const district=await street(path,false,!entering);
        if(!entering)return {credit,district,position:path.at(-1)};
        check(district===lot.district,'wrong-district');
        const inside=visit(scope,lot);
        check(inside,'access-denied');
        const {x,y}=inside.pose();
        return {credit,district,position:[x,y],lot,level:1};
      }
      const lot=record.lot;
      check(action!=='enter' && (door==null || door===lot.id) &&
        (action==='level'?Number.isSafeInteger(level):level==null || level===pose.level),'invalid-indoor-action');
      const credit=budget(scope,record,t,path);
      const current=visit(scope,lot,pose.level,pose.point);
      check(current,'access-denied');
      const {spec,plan}=current.pose();
      for(let i=1;i<path.length;i++)check(floorClear(spec,plan,path[i-1],path[i]),'blocked-interior');
      const next=visit(scope,lot,pose.level,path.at(-1));
      check(next,'blocked-interior');
      if(action==='exit'){
        check(next.near()?.kind==='exit','not-at-exit');
        const district=await street([lot.point]);
        check(district===lot.district,'wrong-district');
        return {credit,district,position:lot.point};
      }
      if(action==='level')check(next.change(level),'not-at-landing');
      const moved=next.pose();
      return {credit,district:lot.district,lot,position:[moved.x,moved.y],level:moved.level};
    });
  }

  // A transfer reaches the primary public shaft of each station. A track
  // record alone cannot open an inaccessible or replaced entrance.
  function canTransfer(district,line,station){
    try{
      checkMap();
      const id=district.district,p=station.point;
      if(line.district!==id||view.lineDistrict(line.id)!==id||view.districtAt(...p)!==id)return false;
      if(!ground(district).clear(p,p,8))return false;
      const block=district.at(...p);
      const raw=district.metro.lines.find(l=>l.id===line.id)?.stations.find(s=>s.id===station.id);
      if(!raw||raw.district!==id||!equal(raw.transfers,station.transfers))return false;
      if(line.id.startsWith('xlt-')){
        const t=district.metro.terminals?.find(t=>t.line===line.id&&t.id===raw.plotId);
        if(!t)return false;
        if(station.id===line.id+'-station'){
          const owner=originalTerminal(original,t.id),[x,y]=p;
          if(!owner||owner.district!==id||!same(owner.point,p)||!same(t.point,p)||
            !same(station.shaft,[x-60,y-90])||!equal(raw.rect,[x-84,y-114,48,48])||
            !contains(owner.rect,x-84,y-114)||!contains(owner.rect,x-36,y-66))return false;
          for(let u=360;u<=420;u++)if(blocker(owner.room,u,409,null,true))return false;
          return equal(station.access,[p,[x,y-30],[x,y-90],station.shaft,station.platform]);
        }
        const lot=district.locate(t.id);
        if(!lot?.spec.cityHall||station.id!==line.id+'-hall'||!terminalHall(lot)||!blockClear(block,p))return false;
        const lift=serviceLift(lot);
        return !!lift&&same(lift.point,p)&&same(lift.shaft,station.shaft)&&equal(raw.rect,lift.rect)&&
          equal(station.access,[...lift.path,station.platform]);
      }
      if(!blockClear(block,p))return false;
      const gate=raw.hub?cityEntrance(district,line.id,station.id):
        block.stations?.find(g=>g.id===station.id);
      return !!gate&&gate.district===id&&gate.plotId===raw.plotId&&same(p,gate.point)&&
        same(station.shaft,gate.shaft)&&equal(station.access,raw.access)&&
        (!!raw.hub||equal(raw.access,[gate.point,gate.shaft,raw.platform]));
    }catch{return false}
  }

  // Called only by the server after a completed exit proof. A client cannot
  // supply this endpoint through move or choose a nearby 'close enough' bay.
  function land(scope,p,receipt) {
    if(transition || !valid(scope) || !point(p))return null;
    try {
      checkMap();
      const old=records.get(scope),t=time(true);
      if(!old || old.lot || t.ms<old.pose.motionMs || t.revision<old.revision)return null;
      const id=view.districtAt(...p),district=id && (retained?.(id)??view.cached(id)),block=district?.at(...p);
      if(!district||district.district!==id||receipt&&(receipt.stage!=='outside'||receipt.depthM!==0||
         !point(receipt.point)||!same(receipt.point,p)))return null;
      const lines=district.metro?.lines??[];
      let gate=block?.stations?.find(s=>s.district===id && same(s.point,p));
      if(isPassage(gate?.id)){
        // A street move and a train receipt cannot unlock a pedestrian lift.
        const passage=district.passages?.find(t=>t.id===receipt?.lineId);
        const start=passage?.ends.find(e=>e.id===receipt.fromId);
        if(!start||start.id===gate.id||receipt.stationId!==gate.id||receipt.exitId!==gate.id||
           old.pose.district!==id||Math.hypot(...start.point.map((v,k)=>v-old.pose.point[k]))>16||
           !Number.isSafeInteger(receipt.startMs)||receipt.startMs<0||t.ms-receipt.startMs<passage.durationMs||
           !passage.ends.some(e=>equal(e,gate))||!blockClear(block,p))return null;
      }else if(gate){
        if(!blockClear(block,p)||!lines.some(l=>(!receipt||l.id===receipt.lineId)&&l.stations.some(s=>
            (!receipt||s.id===receipt.stationId)&&[s,...s.exits??[]].some(entry=>
              entry.id===gate.id&&entry.plotId===gate.plotId&&same(entry.point,p)&&
              (!receipt||receipt.exitId===entry.id)))))return null;
      }else if(receipt?.lineId?.startsWith('xlu-')){
        // Shared city lobbies have separate platforms. A nearby platform
        // or a second line with the same coordinates is not an exit proof.
        gate=cityEntrance(district,receipt.lineId,receipt.stationId);
        if(!gate||receipt.exitId!==gate.id||!same(gate.point,p)||!block||!blockClear(block,p))return null;
      }else{
        // These shafts are inside existing buildings, not on a pavement
        // bay. Require the host's precise line / station receipt and verify
        // the original transport owner or the measured city hall again.
        const terminal=district.metro?.terminals?.find(t=>t.line&&t.line===receipt?.lineId);
        if(!terminal)return null;
        const line=lines.find(l=>l.id===terminal.line);
        gate=line?.stations.find(s=>s.id===receipt.stationId&&s.id===receipt.exitId&&
          s.district===id&&s.plotId===terminal.id&&same(s.point,p));
        if(!gate)return null;
        if(same(terminal.point,p)){
          const t=originalTerminal(original,terminal.id);
          if(!t||t.district!==id||!same(t.point,p)||!ground(district).clear(p,p,8))return null;
        }else{
          const hall=district.locate(terminal.id);
          if(!hall?.spec.cityHall||!same(hall.point,p)||!block||!blockClear(block,p))return null;
        }
      }
      checkMap();
      return store(scope,old,t,0,gate.point,id);
    }catch{return null}
  }

  // An original transport or parking owner has confirmed a completed
  // trip. This method is never dispatched by move(); no browser coordinate
  // or saved ticket can be substituted for the owner's verified endpoint.
  function handoff(scope,seq,position,verifiedRoadside=false) {
    const end=point(position)?copy(position):null;
    return transact(scope,async record=>{
      check(record.pose.seq===seq&&!record.lot,'stale-pose');
      check(end,'invalid-arrival');
      return {credit:0,position:end,district:await street([end],false,verifiedRoadside?'park-side-door':false)};
    });
  }

  // A private original authenticated native-position witness places the
  // already reached observed foot. Do not interpret the current terrain
  // classification as a refusal to persist an actual coordinate.
  function observedNativePosition(scope,seq,position) {
    const end=point(position)?copy(position):null;
    return transact(scope,async record=>{
      check(record.pose.seq===seq&&!record.lot,'stale-pose');
      check(end,'invalid-arrival');
      const district=view.districtAt(...end);check(district,'unknown-district');
      await view.district(district,bound);checkMap();
      return {credit:0,position:end,district};
    });
  }

  // Trusted owner checkpoint, never returned to a player. Carry the
  // unspent time allowance across process boundaries to prevent accumulating
  // a fresh movement budget on every request. No location is read from HTTP.
  function checkpoint(scope) {
    const pose=read(scope);
    if(!pose||busy.has(scope))return null;
    const {credit,revision,sourceLocation}=records.get(scope);
    return Object.freeze({pose,credit,revision,...sourceLocation?{sourceLocation}:{}});
  }
  // Only the original trusted checkpoint can supply a historical location.
  // A later map classification is information, never an instruction to
  // overwrite an authenticated coordinate or invent a new movement receipt.
  function retainedLocation(p,source={pin:p.pin,district:p.district,point:p.point}) {
    check(p.scene==='street'&&typeof source?.district==='string'&&source.district.length>0&&
      point(source.point)&&same(source.point,p.point),'invalid-source-location');
    return Object.freeze({pin:Object.freeze({...requirePin(source.pin)}),district:source.district,point:copy(source.point)});
  }
  function locationPending(scope) {
    const p=read(scope);
    if(p?.scene!=='street')return null;
    const currentDistrict=view.districtAt(...p.point)??null;
    if(currentDistrict===p.district)return null;
    const sourceLocation=retainedLocation(p,records.get(scope).sourceLocation);
    return Object.freeze({...sourceLocation,currentDistrict});

  }
  async function restore(scope,entry) {
    check(resumeOnly&&!transition&&valid(scope)&&!records.has(scope)&&!busy.has(scope),'unexpected-recovery');
    checkMap();
    busy.add(scope);
    try{
      const {pose:p,credit,revision,sourceLocation}=structuredClone(entry),now=time();
      expectRevision(p.pin,bound);
      check(Number.isSafeInteger(p.seq)&&p.seq>=0&&point(p.point)&&
        Number.isFinite(p.motionMs)&&p.motionMs>=0&&p.motionMs<=now.ms&&
        Number.isSafeInteger(revision)&&revision>=0&&revision<=now.revision&&
        Number.isFinite(credit)&&credit>=0&&credit<=jitterMs,'invalid-checkpoint');
      let lot=null;
      if(p.scene==='indoor'){
        lot=await view.locate(p.door,bound);
        check(lot?.id===p.door&&lot.district===p.district,'unavailable-lot');
      }else check(p.scene==='street'&&typeof p.district==='string'&&p.district.length>0,'unavailable-street');
      const row=prepare(bound,{pose:{seq:p.seq-1}},{ms:p.motionMs,revision},credit,p.point,p.district,lot,p.level);
      check(equal(p,row.pose)&&!transition&&valid(scope)&&!records.has(scope),'invalid-checkpoint');
      checkMap();
      if(sourceLocation!==undefined)row.sourceLocation=retainedLocation(p,sourceLocation);
      records.set(scope,row);
      // read() also reapplies today's access and, if revoked, returns
      // only the same public doorstep with an incremented sequence.
      const result=read(scope);
      check(result,'unavailable-checkpoint');
      return result;
    }catch(error){records.delete(scope);throw error}
    finally{busy.delete(scope)}
  }

  function exportPose(scope) {
    const p=read(scope);
    if(!p)return null;
    const {lot}=records.get(scope);
    return Object.freeze({version:2,mode:'national-63',mapRevision:bound.revision,
      mapManifestDigest:bound.manifestDigest,scene:p.scene,x:p.point[0],y:p.point[1],
      ...(lot?{locationId:p.door,floor:p.level,streetX:lot.point[0],streetY:lot.point[1]}:{})});
  }
  function recover(scope) {
    return transact(scope,async(record,t)=>{
      check(record.pose.seq===0 && typeof migrate==='function','recovery-unavailable');
      const outcome=await migrate(scope,bound);
      // Snapshot the projection before looking up another district asynchronously.
      const p={...outcome?.pose};
      check(outcome?.ok===true && p?.version===2 && p.mode==='national-63' && p.mapRevision===bound.revision &&
        (p.mapManifestDigest==null || p.mapManifestDigest===bound.manifestDigest),'invalid-migration');
      const position=[p.x,p.y];
      check(point(position),'invalid-point');
      if(p.scene==='street'){
        // This record is a verified migration from the existing owner,
        // not an HTTP movement or a request for a new route.
        const district=view.districtAt(...position);
        check(district,'unknown-district');
        return {credit:0,position,district};
      }
      check(p.kind!=='station','station-owner-required');
      check(p.scene==='indoor' && typeof p.locationId==='string' &&
        Number.isSafeInteger(p.floor) && p.floor>=1,'invalid-migration');
      const lot=await view.locate(p.locationId,bound);
      check(lot?.id===p.locationId && same([p.streetX,p.streetY],lot.point) &&
        visit(scope,lot,p.floor,position),'access-denied');
      return {credit:0,position,district:lot.district,lot,level:p.floor};
    });
  }
  // Recompute an authorized target inside the same enclosure. Coordinates
  // are reusable only when the design is identical. A former bedroom may
  // have become another flat, a wall or a locked enclosure in the child.
  function reenter(scope,old,lot) {
    const {level,point:p}=old.pose;
    const from=visit(scope,old.lot,level,p);
    if(!from||level>lot.spec.levels)return null;
    if(equal(old.lot.spec,lot.spec))return visit(scope,lot,level,p)?p:null;
    const to=visit(scope,lot,level);
    if(!to)return null;
    const a=from.pose().plan,b=to.pose().plan;
    const inside=r=>contains(r.rect,...p);
    const rooms=a.rooms.filter(inside);
    let target;
    if(rooms.length===1){
      const r=rooms[0];
      const fit=b.rooms.filter(q=>q.id===r.id&&q.kind===r.kind&&q.unit===r.unit&&q.slot===r.slot);
      if(fit.length===1)target=fit[0].point;
    }else if(!rooms.length){
      const unit=a.units?.find(inside);
      if(unit)target=b.units?.find(q=>q.room===unit.room&&q.slot===unit.slot)?.entry;
      else if(a.auxCore&&same(p,a.auxCore))target=b.auxCore;
      else if(a.core&&same(p,a.core))target=b.core;
      else target=level===1?b.entry:b.core;
    }
    return point(target)&&to.planTo(...target)&&visit(scope,lot,level,target)?target:null;
  }

  // Only createNationalMap supplies these two verified snapshots. Staging
  // blocks all mutations (including implicit starts, revocations and metro
  // handoffs) until both owners can commit, or either owner cancels.
  async function stageMapChange({previous,current,event,original:nextOriginal=original}={}) {
    check(!transition,'map-update-pending');
    check(!busy.size,'move-pending');
    checkMap();
    check(previous===view&&event?.type==='map.changed'&&event.districts?.length,'unexpected-map-change');
    const next=Object.freeze({...requirePin(current.pin)});
    expectRevision(event.previous,bound);
    expectRevision(event.current,next);
    const rail=stationChange({previous,current,event});
    if(!rail){
      const add=current.manifest.amendment,undo=previous.manifest.amendment;
      const changes=add&&sameRevision(add.parent,bound)?add.changes:
        undo&&sameRevision(undo.parent,next)?undo.changes.map(c=>({...c,before:c.after,after:c.before})):null;
      check(changes&&equal(mapUpdate(bound,next,changes),event),'unexpected-map-change');
    }
    const token=transition={};
    const cancel=()=>{if(transition===token)transition=null};
    try {
      const begun=time(),before=topology(),after=nextOriginal?.busGroundRevision?.();
      const nextGrounds=new WeakMap(),targets=new Map(),rows=new Map();
      function validGround(snapshot,district,p,network,ordinaryFoot=false) {
        check(point(p)&&snapshot.districtAt(...p)===district.district,'wrong-district');
        // An already persisted ordinary street location is a fact,
        // including when a new signed map changes its route geometry.
        // Door and gate migrations retain all their physical checks.
        if(ordinaryFoot)return;
        const cell=network.lookup(Math.floor(p[0]/840),streetRow(p[1]));
        check((cell.changed||cell.tile)&&(network.clear(p,p,8)||ordinaryFoot&&(nativeShore(network,p,p)||network.reachedRoad(p,p))),'blocked-street');
      }
      function remapDoor(from,to,id,network,updated) {
        const a=from.locate(id),b=to.locate(id);
        check(a?.id===id&&b?.id===id&&a.district===from.district&&b.district===a.district&&
          previous.districtFor(id)===a.district&&current.districtFor(id)===b.district&&
          a.spec.kind===b.spec.kind&&a.spec.use===b.spec.use,'changed-door');
        verifyLot(a);verifyLot(b);
        if(rail)check(equal(a,b),'changed-rail-door');
        validGround(previous,from,a.point,network);
        validGround(current,to,b.point,updated);
        return {a,b};
      }
      function gates(district,p) {
        const list=[];
        for(const line of district.metro?.lines??[])for(const station of line.stations){
          for(const gate of [station,...station.exits??[]])if(same(gate.point,p))
            list.push([line.id,station.id,gate.id,gate.plotId]);
        }
        for(const passage of district.passages??[])for(const e of passage.ends)
          if(same(e.point,p))list.push([passage.id,e.id,e.id,e.plotId]);
        return list;
      }
      // Retiring an empty public gate does not invalidate a pedestrian's
      // unchanged street point. A through service may retain that door as
      // a secondary entrance. No such change authorizes boarding or a move.
      function sameLanding(before,after){
        if(!rail)return equal(before,after);
        const base=rail.forward?before:after,child=rail.forward?after:before;
        return base.every(entry=>{
          const [line,,gate,plot]=entry;
          if(!rail.removed.has(line))return child.some(q=>equal(entry,q));
          const successor=rail.removed.get(line);
          return !successor||child.some(([id,,g,p])=>id===successor&&g===gate&&p===plot);
        })&&child.every(entry=>rail.added.has(entry[0])||rail.passages.has(entry[0])||
          base.some(q=>equal(entry,q)));
      }
      // Group by district so the two bounded caches need not retain the
      // entire country. A staged record holds only its lot or street point.
      const groups=new Map(area?[[area,[]]]:[]);
      for(const entry of records){
        const [scope,old]=entry,{pose}=old,id=pose.district;
        // An authenticated outdoor position may no longer have an entry
        // in the current administrative index. No district shard is needed
        // merely to preserve the historical point. Indoor and station
        // rights continue through their existing owner validation.
        if(!old.lot&&(previous.districtAt(...pose.point)!==id||current.districtAt(...pose.point)!==id)){
          expectRevision(pose.pin,bound);
          targets.set(scope,{old,position:pose.point,sourceLocation:retainedLocation(pose,old.sourceLocation)});
          continue;
        }
        if(!groups.has(id))groups.set(id,[]);
        groups.get(id).push(entry);
      }
      let nextStart;
      for(const [id,group] of groups){
        const from=await previous.district(id,bound),to=await current.district(id,next);
        check(from.district===id&&to.district===id,'wrong-district');
        const network=ground(from),updated=ground(to,nextOriginal,nextGrounds);
        const door=key=>remapDoor(from,to,key,network,updated);
        if(id===area){
          const {a,b}=door(initialId);
          check(same(start,a.point),'invalid-initial-door');
          nextStart=copy(b.point);
        }
        for(const [scope,old] of group){
          const {pose}=old;
          expectRevision(pose.pin,bound);
          if(old.lot){
            const {a,b}=door(pose.door);
            check(equal(a,old.lot),'changed-source-lot');
            targets.set(scope,{old,lot:b});
            continue;
          }
          const p=pose.point;
          validGround(previous,from,p,network,true);
          const stations=gates(from,p);
          const lots=from.at(...p)?.lots.filter(q=>same(q.point,p))??[];
          check(lots.length<=1,'ambiguous-door');
          let position=p;
          if((rail||!stations.length)&&lots.length){
            // Bind only an exact verified doorstep. A nearby walker keeps
            // their street coordinate, even if a facade changed direction.
            const {a,b}=door(lots[0].id);
            check(same(a.point,p),'changed-source-door');
            if(!rail)position=b.point;
          }
          check(sameLanding(stations,gates(to,position)),'changed-station');
          validGround(current,to,position,updated,true);
          targets.set(scope,{old,position});
        }
      }
      // No await between the final permission checks and the returned token.
      const t=time();
      check(t.revision===begun.revision&&t.ms>=begun.ms,'clock-changed');
      for(const [scope,{old,lot,position,sourceLocation}] of targets){
        check(valid(scope)&&t.ms>=old.pose.motionMs&&t.revision>=old.revision,'stale-pose');
        const indoor=lot&&reenter(scope,old,lot);
        if(rail&&lot)check(indoor&&same(indoor,old.pose.point),'changed-rail-interior');
        const row=prepare(next,old,t,0,indoor??lot?.point??position,old.pose.district,
          indoor?lot:null,indoor?old.pose.level:null);
        const historical=sourceLocation??old.sourceLocation;
        if(historical&&row.pose.scene==='street'&&same(historical.point,row.pose.point))
          row.sourceLocation=retainedLocation(row.pose,historical);
        rows.set(scope,row);
      }
      checkMap();
      expectRevision(current.pin,next);
      check(before===topology()&&after===nextOriginal?.busGroundRevision?.(),'ground-changed');
      function commit() {
        if(transition!==token)return;
        bound=next;view=current;original=nextOriginal;start=nextStart;
        records=rows;grounds=nextGrounds;transition=null;
      }
      return Object.freeze({commit,cancel});
    }catch(error){cancel();throw error}
  }
  return Object.freeze({read,move,land,canTransfer,exportPose,recover,stageMapChange,checkpoint,restore,handoff,observedNativePosition,locationPending});
}
