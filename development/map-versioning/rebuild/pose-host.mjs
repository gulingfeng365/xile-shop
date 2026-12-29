// One process, one trusted snapshot. HTTP authentication supplies the scope.
// A pose packet contains a path, never permission, transit proof or a clock.
// No production save, building, tenancy, fare or vehicle data is modified.
import {across,deep,metre,streetRow,streetTop} from '../../../site/city2d-grid.js';
import {expectRevision,requirePin,verifyLot} from '../../../site/city2d-map-contract.js';
import {createFloorVisit} from '../../../site/city2d-rebuild-floor.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {originalTerminal} from '../../../site/city2d-rebuild-transit-station.js';
import {blockClear,floorClear} from '../../../site/city2d-rebuild-physics.js';
import {railMotionProtocol} from '../../../site/city2d-rail-resume.js';

const defaultScope=key=>typeof key==='string' && /^[0-9a-f]{64}$/.test(key);
const speedLimit=(_,scene)=>scene==='street'?240:120;
const point=p=>Array.isArray(p) && p.length===2 && Number.isFinite(p[0]) && Number.isFinite(p[1]) &&
  p[0]>=0 && p[1]>=0 && p[0]<across*840 && p[1]<streetTop(deep);
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const same=(a,b)=>a[0]===b[0] && a[1]===b[1];
const copy=p=>Object.freeze([p[0],p[1]]);
const steps=new Set(['move','enter','level','exit']);
const fields=new Set(['pin','seq','action','points','door','level']);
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

// read and land are synchronous. Preload the destination district before
// acknowledging a completed server metro trip. land is never a client action.
// Optional migrate(scope,pin) is a private, trusted projection supplied by
// the original owner. It may restore an untouched scope once, via recover.
export function createPoseHost({pin,view,initial,clock,access=()=>[],original=null,readPin=()=>view.pin,
  validScope=defaultScope,maxSpeed=speedLimit,canMove=()=>true,migrate}={}) {
  const bound=Object.freeze({...requirePin(pin)});
  const records=new Map(),busy=new Set(),grounds=new WeakMap();
  const topology=()=>original?.busGroundRevision?.();
  function checkMap() {
    try{expectRevision(view.pin,bound);expectRevision(readPin(),bound)}
    catch{throw new Refused('stale-map-revision')}
  }
  checkMap();
  verifyLot(initial);
  const start=copy(initial.point),area=initial.district;
  const first=view.cached(area)?.locate(initial.id);
  check(first && same(first.point,start) && view.districtFor(initial.id)===area &&
    view.districtAt(...start)===area && blockClear(view.cached(area).at(...start),start),'invalid-initial-door');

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
  function store(scope,old,t,credit,position,district,lot=null,level=null) {
    const seq=old?old.pose.seq+1:0;
    check(Number.isSafeInteger(seq) && point(position) && district && (!lot ||
      (lot.district===district && Number.isSafeInteger(level) && level>=1 && level<=lot.spec.levels)),'invalid-pose');
    const pose=Object.freeze({pin:bound,seq,motionMs:t.ms,scene:lot?'indoor':'street',district,
      point:copy(position),...(lot?{door:lot.id,level}:{})});
    records.set(scope,{pose,credit,revision:t.revision,lot});
    return pose;
  }
  function read(scope) {
    if(!valid(scope))return null;
    try {
      checkMap();
      const r=records.get(scope);
      if(!r)return store(scope,null,time(),jitterMs,start,area);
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
  function ground(district) {
    const revision=topology(),cached=grounds.get(district);
    if(cached && cached.revision===revision)return cached.network;
    const network=streetGround(district,original);
    grounds.set(district,{revision,network});
    return network;
  }
  async function street(path) {
    let end;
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
      // Check the complete segment even if submitted as one long movement.
      for(const network of traversed)check(network.clear(a,b,8),'blocked-street');
    }
    return end;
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
      return {ok:true,pose:result};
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
        const district=await street(path);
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

  // Called only by the server after a completed exit proof. A client cannot
  // supply this endpoint through move or choose a nearby 'close enough' bay.
  function land(scope,p,receipt) {
    if(!valid(scope) || !point(p))return null;
    try {
      checkMap();
      const old=records.get(scope),t=time(true);
      if(!old || old.lot || t.ms<old.pose.motionMs || t.revision<old.revision)return null;
      const id=view.districtAt(...p),district=id && view.cached(id),block=district?.at(...p);
      if(!district?.metro||receipt&&(receipt.stage!=='outside'||receipt.depthM!==0||
         !point(receipt.point)||!same(receipt.point,p)))return null;
      const lines=district.metro.lines;
      let gate=block?.stations?.find(s=>s.district===id && same(s.point,p));
      if(gate){
        if(!blockClear(block,p)||!lines.some(l=>(!receipt||l.id===receipt.lineId)&&l.stations.some(s=>
            (!receipt||s.id===receipt.stationId)&&[s,...s.exits??[]].some(entry=>
              entry.id===gate.id&&entry.plotId===gate.plotId&&same(entry.point,p)&&
              (!receipt||receipt.exitId===entry.id)))))return null;
      }else{
        // These shafts are inside existing buildings, not on a pavement
        // bay. Require the host's precise line / station receipt and verify
        // the original transport owner or the measured city hall again.
        const terminal=district.metro.terminals?.find(t=>t.line&&t.line===receipt?.lineId);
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
      if(p.scene==='street')return {credit:0,position,district:await street([position])};
      check(p.kind!=='station','station-owner-required');
      check(p.scene==='indoor' && typeof p.locationId==='string' &&
        Number.isSafeInteger(p.floor) && p.floor>=1,'invalid-migration');
      const lot=await view.locate(p.locationId,bound);
      check(lot?.id===p.locationId && same([p.streetX,p.streetY],lot.point) &&
        visit(scope,lot,p.floor,position),'access-denied');
      return {credit:0,position,district:lot.district,lot,level:p.floor};
    });
  }
  return Object.freeze({read,move,land,exportPose,recover});
}
