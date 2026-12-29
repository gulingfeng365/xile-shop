// Isolated architectural geometry, not a current building survey or engineering approval.
// Metres, local frame x=along entrance wall, y=inward. Walls/door clearances
// are candidate geometry; no existing role, unit, legal address, or map changes.
import {metre} from '../../site/city2d-grid.js';
import {programmes,programmeFor} from './xl-map-02-d-programme.mjs';

const EPS=1e-7, DOOR=.9, CORRIDOR=1.8;
const pos=x=>Number.isFinite(x)&&x>EPS;
const point=(x,y)=>Number.isFinite(x)&&Number.isFinite(y);
const area=r=>r.w*r.h;
const rect=(x,y,w,h)=>({x,y,w,h});
const inRect=(p,r)=>p.x>=r.x-EPS&&p.x<=r.x+r.w+EPS&&p.y>=r.y-EPS&&p.y<=r.y+r.h+EPS;
const overlaps=(a,b)=>Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>EPS&&Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>EPS;
const warehouseRoom=(key)=>key==='industrial'||key==='logistics';
const minSide=s=>s.use==='equipment'?1.2:2;
function dimensionsOK(s,w,h){
 if(!pos(w)||!pos(h)||Math.min(w,h)+EPS<minSide(s))return false;
 if(s.use.startsWith('aisle-example-'))return (w+EPS>=3.658&&h+EPS>=15)||(h+EPS>=3.658&&w+EPS>=15);
 return true;
}
// A centered or original wall-aligned corridor divides the floor into two
// banks. Exhaustive partition of the small room programme prevents a greedy
// first-room decision from falsely claiming that the existing plate cannot fit.
function packFloor(spec,W,H,entryX,corridorWidth,key,multiLevel){
 if(!pos(W)||!pos(H)||W*H+EPS<spec.grossM2)return {reason:'gross-area-insufficient'};
 const left=entryX-corridorWidth/2,right=W-entryX-corridorWidth/2;
 if(left<-EPS||right<-EPS)return {reason:'entrance-corridor-outside-envelope'};
 const verticalSide=multiLevel?(left>=2.4?0:right>=2.4?1:-1):-1;
 if(multiLevel&&verticalSide<0)return {reason:'vertical-circulation-envelope-insufficient'};
 const offsets=[verticalSide===0?3:0,verticalSide===1?3:0];
 if(H+EPS<Math.max(...offsets))return {reason:'vertical-circulation-envelope-insufficient'};
 const spaces=[...spec.spaces,{use:'equipment',areaM2:spec.equipmentM2,basis:'game-planning-assumption'}].filter(s=>pos(s.areaM2));
 let chosen=null;
 for(let mask=0;mask<2**spaces.length;mask++){
  const banks=[[],[]];
  for(const [i,s] of spaces.entries())banks[(mask>>i)&1].push({...s,sourceIndex:i});
  if(banks[0].length&&!pos(left)||banks[1].length&&!pos(right))continue;
  const widths=[left,right];
  const depths=banks.map((b,k)=>offsets[k]+b.reduce((n,s)=>n+s.areaM2/widths[k],0));
  if(depths.some(d=>d>H+EPS)||banks.some((b,k)=>b.some(s=>!dimensionsOK(s,widths[k],s.areaM2/widths[k]))))continue;
  // Keep rooms and door fronts inside the actual candidate rectangle.
  const score=Math.max(...depths);
  if(chosen&&chosen.score<=score+EPS)continue;
  chosen={banks,widths,depths,score};
 }
 if(!chosen)return {reason:'room-dimensions-or-corridor-partition-insufficient'};
 const corridor=rect(left,0,corridorWidth,H),rooms=[],common=[{kind:'corridor',...corridor}];
 for(const [side,bank] of chosen.banks.entries()){
  const w=chosen.widths[side],x=side===0?0:left+corridorWidth;
  let y=offsets[side];
  if(y)common.push({kind:'vertical-circulation-reserve',...rect(x,0,w,y)});
  for(const s of bank){
   const depth=s.areaM2/w,box=rect(x,y,w,depth),doorY=y+depth/2,doorX=side===0?left:left+corridorWidth;
   rooms.push({sourceIndex:s.sourceIndex,use:s.use,areaM2:s.areaM2,basis:s.basis,reference:s.reference??null,
     rect:box,door:{x:doorX,y:doorY,widthM:DOOR},
     route:[{x:entryX,y:0},{x:entryX,y:doorY},{x:doorX,y:doorY},{x:x+w/2,y:doorY}]});
   y+=depth;
  }
  if(w>EPS&&H-y>EPS)common.push({kind:'unallocated-common-reserve',...rect(x,y,w,H-y)});
 }
 const grossM2=W*H,roomM2=rooms.filter(r=>r.use!=='equipment').reduce((n,r)=>n+area(r.rect),0),
  equipmentM2=rooms.filter(r=>r.use==='equipment').reduce((n,r)=>n+area(r.rect),0),commonM2=common.reduce((n,r)=>n+area(r),0);
 if(commonM2+EPS<spec.commonM2)return {reason:'common-area-insufficient'};
 return {floor:{level:spec.level,widthM:W,depthM:H,grossM2,roomM2,equipmentM2,commonM2,
   corridor,entry:{x:entryX,y:0,widthM:DOOR},rooms,common,
   verticalLink:verticalSide>=0?{reservedRect:common.find(c=>c.kind==='vertical-circulation-reserve'),door:{x:verticalSide===0?left:left+corridorWidth,y:1.5,widthM:DOOR},actualStairOrLiftVerified:false}:null}};
}
function envelope(record){
 const q=record.footprintRectWorld,f=record.originalFacing,p=record.originalDoorWorld;
 if(!Array.isArray(q)||q.length!==4||q.some(v=>!Number.isFinite(v))||!pos(q[2])||!pos(q[3]))return null;
 if(!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)||!['N','S','E','W'].includes(f))return null;
 const [x,y,w,h]=q;
 const vertical=f==='N'||f==='S',W=(vertical?w:h)/metre,H=(vertical?h:w)/metre;
 const entryX=(vertical?p[0]-x:p[1]-y)/metre;
 if(entryX<0||entryX>W)return null;
 // Existing marker is outside the physical rectangle, not a new door. Map
 // face projection only; physical bridge to indoor world remains unverified.
 const wall=f==='N'?[p[0],y]:f==='S'?[p[0],y+h]:f==='W'?[x,p[1]]:[x+w,p[1]];
 const outward=f==='N'?p[1]<=y:f==='S'?p[1]>=y+h:f==='W'?p[0]<=x:p[0]>=x+w;
 if(!outward)return null;
 const toWorld=(u,v)=>f==='N'?[x+u*metre,y+v*metre]:f==='S'?[x+u*metre,y+h-v*metre]:f==='W'?[x+v*metre,y+u*metre]:[x+w-v*metre,y+u*metre];
 return {W,H,entryX,wall,marker:p,face:f,toWorld};
}
function packing(key,W,H,entryX,specs=programmes[key],logistics=warehouseRoom(key)){
 const corridorWidth=logistics?3.658:CORRIDOR;
 const result=specs.map(f=>packFloor(f,W,H,entryX,corridorWidth,key,specs.length>1));
 return {floors:result.filter(x=>x.floor).map(x=>x.floor),failures:result.flatMap((x,i)=>x.reason?[{level:specs[i].level,reason:x.reason}]:[])};

}
const alternateCache=new Map();
// Deterministic minimum-area search on a half-metre planning grid. Search is
// intentionally bounded and reports its own limits; never allocates land.
function alternative(key,specs=programmes[key],logistics=warehouseRoom(key)){
 const cacheKey=JSON.stringify([key,specs,logistics]);
 if(alternateCache.has(cacheKey))return alternateCache.get(cacheKey);
 const limit=70,min=5,step=.5,minArea=Math.max(...specs.map(f=>f.grossM2));let best=null;
 for(let W=min;W<=limit;W+=step)for(let H=Math.max(min,Math.ceil(minArea/W/step)*step);H<=limit;H+=step){
  const score=W*H;if(best&&score>=best.areaM2-EPS)break;
  // Corridor centered for free-standing unplaced alternatives only.
  const entries=logistics?[W/2,3.658+3.658/2,15+3.658/2]:[W/2];
  const p=entries.map(x=>packing(key,W,H,x,specs,logistics)).find(x=>!x.failures.length);
  if(p){best={widthM:W,depthM:H,areaM2:score,levelPlans:p.floors,searchStepM:step,searchMaxDimensionM:limit};break}
 }
 alternateCache.set(cacheKey,best);return best;
}
// Enlarge the unplaced reusable programme by common-area reserve strips
// so a later same-door review can preserve the entire original footprint,
// not just the original marker. This remains an unplaced candidate.
function preserveOriginalEnvelope(shape,e){
 if(!shape||!e)return shape;
 const entrance=shape.levelPlans[0].entry.x;
 const left=Math.max(0,e.entryX-entrance),right=Math.max(0,e.W-e.entryX-(shape.widthM-entrance)),back=Math.max(0,e.H-shape.depthM);
 if(left+right+back<EPS)return shape;
 const W=shape.widthM+left+right,H=shape.depthM+back;
 const shift=p=>({...p,x:p.x+left});
 const floors=shape.levelPlans.map(f=>{
  const common=f.common.map(shift);
  if(left>EPS)common.push({kind:'original-envelope-reserve',...rect(0,0,left,H)});
  if(right>EPS)common.push({kind:'original-envelope-reserve',...rect(left+shape.widthM,0,right,H)});
  if(back>EPS)common.push({kind:'original-envelope-reserve',...rect(left,shape.depthM,shape.widthM,back)});
  const rooms=f.rooms.map(r=>({...r,rect:shift(r.rect),door:shift(r.door),route:r.route.map(shift)}));
  const verticalLink=f.verticalLink?{...f.verticalLink,reservedRect:common.find(c=>c.kind==='vertical-circulation-reserve'),door:shift(f.verticalLink.door)}:null;
  return {...f,widthM:W,depthM:H,grossM2:W*H,commonM2:common.reduce((n,r)=>n+area(r),0),corridor:shift(f.corridor),
   entry:shift(f.entry),rooms,common,verticalLink};
 });
 return {...shape,widthM:W,depthM:H,areaM2:W*H,levelPlans:floors,originalEnvelopeReserveM2:W*H-shape.areaM2};
}
export function createExplicitProgrammeFloorPlan(record,{key,specs,logisticsCorridor=false}={}){
 if(!record||typeof record.id!=='string'||!record.id||typeof key!=='string'||!key||
    !Array.isArray(specs)||!specs.length||specs.length>6||specs.some((f,i)=>f.level!==i+1||!Array.isArray(f.spaces)||!f.spaces.length||f.spaces.length>8||
      !pos(f.grossM2)||!Number.isFinite(f.commonM2)||f.commonM2<0||!Number.isFinite(f.equipmentM2)||f.equipmentM2<0||
      f.spaces.some(s=>!pos(s.areaM2)||typeof s.use!=='string'||!s.use)||
      Math.abs(f.spaces.reduce((n,s)=>n+s.areaM2,0)+f.commonM2+f.equipmentM2-f.grossM2)>EPS))return null;
 const e=envelope(record),p=e&&packing(key,e.W,e.H,e.entryX,specs,logisticsCorridor);
 const failures=e?p.failures:[{level:null,reason:'original-entrance-or-footprint-unknown'}];
 const storeys=Number.isSafeInteger(record.mappedLevels)?record.mappedLevels:null;
 if(storeys===null)failures.push({level:null,reason:'mapped-storey-count-unverified'});
 else if(storeys<specs.length)failures.push({level:null,reason:'mapped-storey-count-insufficient'});
 const shape=failures.length?preserveOriginalEnvelope(alternative(key,specs,logisticsCorridor),e):null;
 const bind=(floors,placed)=>floors.map(f=>({...f,candidateFloorId:record.id+':candidate:'+(placed?'existing':'unplaced')+':'+f.level,
  rooms:f.rooms.map(r=>({...r,candidateRoomId:record.id+':candidate:'+(placed?'existing':'unplaced')+':'+f.level+':'+r.sourceIndex,
    wallDoorWorld:placed?e.toWorld(r.door.x,r.door.y):null})),
  projectedEntryWorld:placed?e.toWorld(f.entry.x,f.entry.y):null}));
 return {id:record.id,originalDoorId:record.doorMapped?record.id:null,programme:key,scope:'isolated-architectural-candidate-only',
   existingEnvelope:e?{widthM:e.W,depthM:e.H,face:e.face,originalMarkerWorld:e.marker,projectedWallPointWorld:e.wall}:null,
   existingPlateFloorPlans:bind(p?.floors??[],true),existingEnvelopeGeometryFits:e?failures.length===0:null,failures,
   unplacedAlternative:shape?{...shape,levelPlans:bind(shape.levelPlans,false),placement:null,rightsVerified:false}:null,
   actualFunctionalFit:null,actualOperatingCapacity:null,constructionEligible:false};
}
// Legacy eleven-programme adapter retained byte-compatible at the output.
export function createFloorPlanCandidate(record){
 const key=programmeFor(record);
 return key?createExplicitProgrammeFloorPlan(record,{key,specs:programmes[key],logisticsCorridor:warehouseRoom(key)}):null;
}
// Independent consistency check, callable outside the generator.
export function validateFloorGeometry(f){
 if(!f||!pos(f.widthM)||!pos(f.depthM)||!Array.isArray(f.rooms)||!Array.isArray(f.common))return false;
 const plate=rect(0,0,f.widthM,f.depthM),pieces=[...f.rooms.map(r=>r.rect),...f.common];
 if(!pieces.every(r=>pos(r.w)&&pos(r.h)&&inRect({x:r.x,y:r.y},plate)&&inRect({x:r.x+r.w,y:r.y+r.h},plate)))return false;
 for(let i=0;i<pieces.length;i++)for(let j=i+1;j<pieces.length;j++)if(overlaps(pieces[i],pieces[j]))return false;
 if(Math.abs(pieces.reduce((n,r)=>n+area(r),0)-area(plate))>EPS)return false;
 if(!inRect(f.entry,f.corridor)||f.entry.y!==0)return false;
 const vertical=f.common.filter(c=>c.kind==='vertical-circulation-reserve');
 if(f.verticalLink){
  const r=f.verticalLink.reservedRect;
  if(vertical.length!==1||!r||r.kind!=='vertical-circulation-reserve'||
     !['x','y','w','h'].every(k=>Number.isFinite(r[k])&&r[k]===vertical[0][k])||
     !inRect(f.verticalLink.door,f.corridor)||!inRect(f.verticalLink.door,r))return false;
 }else if(vertical.length)return false;
 for(const room of f.rooms){
  if(!pos(room.areaM2)||Math.abs(area(room.rect)-room.areaM2)>EPS||room.door.widthM!==DOOR||!inRect(room.door,f.corridor)||!inRect(room.door,room.rect))return false;
  const r=room.rect;
  if(Math.abs(room.door.x-r.x)>EPS&&Math.abs(room.door.x-(r.x+r.w))>EPS)return false;
  if(room.door.y-r.y<DOOR/2-EPS||r.y+r.h-room.door.y<DOOR/2-EPS)return false;
  const path=room.route;
  if(path.length!==4||!path.every(p=>point(p.x,p.y))||!inRect(path[0],f.corridor)||!inRect(path[1],f.corridor)||!inRect(path[2],f.corridor)||!inRect(path[2],r)||!inRect(path[3],r))return false;
  if(Math.abs(path[0].x-f.entry.x)>EPS||Math.abs(path[0].y-f.entry.y)>EPS||Math.abs(path[2].x-room.door.x)>EPS||Math.abs(path[2].y-room.door.y)>EPS)return false;
  if(path[0].x!==path[1].x||path[1].y!==path[2].y||path[2].y!==path[3].y)return false;
 }
 return true;
}
export function generateDistrictFloorPlans(survey){
 if(survey?.scope!=='source-map-atlas-catalogues-and-design-settlement-samples-only'||survey.districts.length!==296)throw Error('wrong-survey-scope');
 return survey.districts.map(d=>({district:d.district,city:d.city,buildingPlans:d.buildings.map(createFloorPlanCandidate).filter(Boolean),constructionEligibleCount:0}));
}

// Pure local walk simulation for previews/tests. Crossing a partition is
// allowed only at the candidate door aperture, not through room walls.
// Start at the threshold and end inside the chosen room. No formal position
// or actual building arrival authority is produced.
export function traceCandidateRoomRoute(floor,candidateRoomId,{radiusM=.2,stepM=.05}={}){
 if(!validateFloorGeometry(floor)||!pos(radiusM)||!pos(stepM)||stepM>.1||radiusM>DOOR/2)return null;
 const room=floor.rooms.find(r=>r.candidateRoomId===candidateRoomId);
 if(!room)return null;
 const fit=(p,r)=>p.x-radiusM>=r.x-EPS&&p.x+radiusM<=r.x+r.w+EPS&&p.y-radiusM>=r.y-EPS&&p.y+radiusM<=r.y+r.h+EPS;
 const portalClear=p=>Math.abs(p.x-room.door.x)<=radiusM+EPS&&Math.abs(p.y-room.door.y)+radiusM<=room.door.widthM/2+EPS;
 const thresholdClear=p=>p.y>=-EPS&&p.y<=radiusM+EPS&&Math.abs(p.x-floor.entry.x)+radiusM<=floor.entry.widthM/2+EPS;
 const valid=p=>fit(p,floor.corridor)||fit(p,room.rect)||portalClear(p)||thresholdClear(p);
 const points=[];let distanceM=0;
 for(let i=1;i<room.route.length;i++){
  const a=room.route[i-1],b=room.route[i],d=Math.hypot(a.x-b.x,a.y-b.y),n=Math.max(1,Math.ceil(d/stepM));
  for(let k=0;k<=n;k++){
   const p={x:a.x+(b.x-a.x)*k/n,y:a.y+(b.y-a.y)*k/n};
   if(!valid(p))return null;
   if(k!==0||!points.length)points.push(p);
  }
  distanceM+=d;
 }
 return {candidateRoomId,points,distanceM,formalArrivalVerified:false,authorizesAction:false};
}
