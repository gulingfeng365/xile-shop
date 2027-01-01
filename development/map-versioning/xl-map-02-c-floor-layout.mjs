// Exact existing-map candidate geometry only. No asset/title/save mutation.
// Use original studio/family/rural interior planners and their collision proofs;
// this module only adds explicit polyline/polygon accounting and SVG preview.
import {metre,blockCoords} from '../../site/city2d-grid.js';
import {width,originY} from '../../site/city2d-region.js';
import {reviewResidentialLot} from './xl-map-02-c-residential.mjs';
import {planResidentialRetrofit} from './xl-map-02-c-retrofit.mjs';
import {planUrbanFamilyOrStudios,urbanFamilyGeometryAuthority as F,validateFamilyGeometry} from '../../site/city2d-urban-family-interiors.js';
import {validateIndependentGeometry} from '../../site/city2d-urban-independent-interiors.js';
import {ruralInteriorPlan} from '../../site/city2d-rural-interior.js';
const round=n=>Math.round(n*1e6)/1e6;
const area=r=>r[2]*r[3]/(metre*metre);
const validRect=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&r[2]>0&&r[3]>0;
const within=(a,b)=>a[0]>=b[0]&&a[1]>=b[1]&&a[0]+a[2]<=b[0]+b[2]&&a[1]+a[3]<=b[1]+b[3];
const overlaps=(a,b)=>a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];
const polygon=r=>({type:'Polygon',coordinates:[[[r[0],r[1]],[r[0]+r[2],r[1]],[r[0]+r[2],r[1]+r[3]],[r[0],r[1]+r[3]],[r[0],r[1]]]]});
export const makeCandidatePart=(kind,rect,extra={})=>({kind,rect:rect.slice(),geometry:polygon(rect),areaM2:area(rect),...extra});
const part=makeCandidatePart;
const authority={mayActivate:false,mayRegister:false,mayEnter:false,mayAllocate:false,actualUsableM2:null,actualOccupants:null,actualAvailable:null,rightsVerified:false};
function remainingRectangles(bound,parts){
 const edges=axis=>[...new Set([bound[axis],bound[axis]+bound[axis+2],...parts.flatMap(p=>[p.rect[axis],p.rect[axis]+p.rect[axis+2]])])].sort((a,b)=>a-b);
 const xs=edges(0),ys=edges(1),remaining=[];
 for(let j=1;j<ys.length;j++)for(let i=1;i<xs.length;i++){
  const r=[xs[i-1],ys[j-1],xs[i]-xs[i-1],ys[j]-ys[j-1]];
  if(!parts.some(p=>overlaps(r,p.rect)))remaining.push(part('unclassified-wall-or-space',r));
 }
 return remaining;
}
// Reserve only a rectangular residual area directly adjoining original hall;
// dimensions are explicit preview assumptions, never actual core geometry.
function coreCandidate(bound,parts,hall,access){
 const coreDims=access==='elevator'?[[48,48]]:[[48,72],[72,48]];
 const xEdges=new Set([0,bound[2],...parts.flatMap(p=>[p.rect[0],p.rect[0]+p.rect[2]])]);
 const yEdges=new Set([0,bound[3],...parts.flatMap(p=>[p.rect[1],p.rect[1]+p.rect[3]])]);
 for(const [w,h] of coreDims)for(const x of [...xEdges,hall[0]-w,hall[0]+hall[2]-w])for(const y of [...yEdges,hall[1]-h,hall[1]+hall[3]-h]){
  const r=[x,y,w,h];if(!within(r,bound)||parts.some(p=>overlaps(r,p.rect)))continue;
  const joinX=Math.min(x+w,hall[0]+hall[2])-Math.max(x,hall[0]),joinY=Math.min(y+h,hall[1]+hall[3])-Math.max(y,hall[1]);
  const horizontal=joinX>=32&&(y+h===hall[1]||y===hall[1]+hall[3]),vertical=joinY>=32&&(x+w===hall[0]||x===hall[0]+hall[2]);if(!horizontal&&!vertical)continue;
  const landing=horizontal?[(Math.max(x,hall[0])+Math.min(x+w,hall[0]+hall[2]))/2,y+h===hall[1]?hall[1]:hall[1]+hall[3]]:[x+w===hall[0]?hall[0]:hall[0]+hall[2],(Math.max(y,hall[1])+Math.min(y+h,hall[1]+hall[3]))/2];
  return part('candidate-vertical-core',r,{landing,access,verticalContinuationVerified:false});
 }
 return null;
}
function compileUrbanParts(layout,kind,access){
 const bound=[0,0,layout.width,layout.depth],hall=kind==='studio'?layout.corridor:layout.hall;
 const rooms=kind==='studio'?layout.units:layout.rooms;
 const parts=[part('hall',hall)],overlays=[];
 for(const [index,u] of rooms.entries()){
  parts.push(part(kind==='studio'?'private-studio':'family-bedroom',u.bounds,{homeId:kind==='studio'?u.homeId:layout.homeId,index:index+1,door:u.door.slice(),hallDoor:(u.corridorDoor??u.hallDoor).slice()}));
  parts.push(part('door-portal',u.portal,{index:index+1}));
  const localRect=r=>layout.rotate?[u.bounds[0]+r[1],u.bounds[1]+r[0],r[3],r[2]]:[u.bounds[0]+r[0],u.bounds[1]+r[1],r[2],r[3]];
  for(const item of kind==='studio'?u.layout.fixtures:u.layout.beds){const rect=localRect(item.bounds);if(!within(rect,u.bounds))return null;overlays.push(part(item.kind,rect,{roomIndex:index+1}));}
 }
 return partitionCandidateRectangles(bound,parts,hall,access,overlays);
}
// Shared C partition accounting for any already source-validated arrangement.
export function partitionCandidateRectangles(bound,inputParts,hall,access,overlays=[],{reserveAdditionalCore=true}={}){
 const parts=inputParts.slice();
 if(!validRect(bound)||parts.some((p,i)=>!validRect(p.rect)||!within(p.rect,bound)||parts.slice(0,i).some(q=>overlaps(p.rect,q.rect))))return null;
 const core=reserveAdditionalCore?coreCandidate(bound,parts,hall,access):null;
 if(core)parts.push(core);
 const all=parts.concat(remainingRectangles(bound,parts));
 const total=all.reduce((n,p)=>n+p.areaM2,0),floorArea=area(bound);
 if(Math.abs(total-floorArea)>1e-7)return null;
 return {outline:polygon(bound),width:bound[2],depth:bound[3],parts:all,overlays,sourceRectangleM2:floorArea,partitionSumM2:total,
  privateEnvelopeM2:parts.filter(p=>['private-studio','family-bedroom'].includes(p.kind)).reduce((n,p)=>n+p.areaM2,0),
  hallAndPortalM2:parts.filter(p=>['hall','door-portal'].includes(p.kind)).reduce((n,p)=>n+p.areaM2,0),
  unknownOtherM2:all.filter(p=>p.kind==='unclassified-wall-or-space').reduce((n,p)=>n+p.areaM2,0),
  core:core??null};
}
// Extend a validated same-floor strip without inventing new room IDs. A physical
// enlargement belongs to the land/road owner; no expanded geometry is passed
// to the existing map or claimed already built. Original studio geometry is
// reused without scaling its beds, fixtures, private sanitary zone or proof.
export function proposeStudioExpansion(source,oldKeys){
 if(!validateIndependentGeometry(source)||!Array.isArray(oldKeys)||new Set(oldKeys).size!==oldKeys.length||
    oldKeys.length<=source.units.length||oldKeys.length>4||source.units.some((u,i)=>u.homeId!==oldKeys[i]))return null;
 const rotate=source.rotate,point=p=>rotate?[p[1],p[0]]:p,box=r=>rotate?[r[1],r[0],r[3],r[2]]:r;
 const actualW=rotate?source.depth:source.width,actualD=rotate?source.width:source.depth;
 const hall=box(source.corridor),W=8,depth=source.units[0].layout.height;
 const templates=oldKeys.map((_,i)=>source.units[i%source.units.length].layout);
 if(templates.some(q=>q.height!==depth))return null;
 // Additional residual room for a 2×3 m stairs/2×2 m elevator candidate;
 // the clearance and structure remain unverified until the actual owner joins.
 const extraCoreWidth=48+W,span=templates.reduce((n,p)=>n+p.width,0)+(templates.length-1)*W;
 const w=Math.max(actualW,2*W+span+extraCoreWidth),d=actualD,corridor=[W,hall[1],w-2*W,hall[3]];
 const units=[];let x=W;
 for(let i=0;i<templates.length;i++){
  const layout=templates[i],bounds=[x,W,layout.width,depth],door=[x+layout.entry[0],W+depth];
  units.push({homeId:oldKeys[i],roomKey:oldKeys[i],bounds:box(bounds),door:point(door),corridorDoor:point([door[0],corridor[1]+corridor[3]/2]),portal:box([door[0]-16,door[1],32,W]),layout});
  x+=layout.width+W;
 }
 const proposed={width:rotate?d:w,depth:rotate?w:d,rotate,corridor:box(corridor),landing:source.landing.slice(),units};
 if(!validateIndependentGeometry(proposed))return null;
 const compiled=compileUrbanParts(proposed,'studio',source.access);
 if(!compiled)return null;
 return {...compiled,kind:'expanded-studio-candidate',mappingComplete:true,representedRoomKeys:oldKeys.slice(),unrepresentedRoomKeys:[],mappedSleepingPlaces:oldKeys.length,
  requiredRectangleIncreaseM2:compiled.sourceRectangleM2-area([0,0,source.width,source.depth]),
  sourceExteriorReference:source.exterior?.slice()??null,actualExterior:null,landAndRoadReviewRequired:true,physicalMapVerified:false,
  verticalAccess:{sourceKind:source.access,landing:proposed.landing,coreCandidate:compiled.core,completeVerticalRouteVerified:false},...authority};
}
function findLot(map,door){
 const m=/^road-(0|[1-9]\d*)$/.exec(door??''),id=m&&Number(m[1]);if(!Number.isSafeInteger(id))return null;
 const c=blockCoords(Math.floor(id/4));if(!c)return null;
 const tile=map.at(c.i*width+420,originY(c.j)+220);
 const lot=tile?.lots?.find(l=>l.plotId===door);
 return lot?{tile,lot}:null;
}
const sameKeys=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
function ruralPreview(lot,f,p){
 const src=ruralInteriorPlan(lot,f.floor);if(!src)return {...p,status:'rural-original-layout-unknown'};
 const [x,y,w,h]=src.box,sx=lot.w/w,sy=lot.footprint/h;
 const rect=r=>[(r[0]-x)*sx,(r[1]-y)*sy,r[2]*sx,r[3]*sy];
 const point=q=>[(q[0]-x)*sx,(q[1]-y)*sy];
 const stops=Object.entries(src.stops).map(([id,q])=>({id,point:point(q.slice(0,2)),walkable:src.canWalk(...q.slice(0,2))}));
 if(stops.some(s=>!s.walkable))return {...p,status:'rural-original-route-unverified'};
 const stairs=src.items.filter(i=>i.kind==='stairs').map(i=>({id:i.id,geometry:polygon(rect(i.box)),landing:stops.find(s=>s.id===i.id)?.point??null,sourceExisting:true}));
 return {...p,status:'rural-original-layout-preserved',kind:'rural-original',horizontalGeometryVerified:true,sourceRectangleM2:area([0,0,lot.w,lot.footprint]),width:lot.w,depth:lot.footprint,outline:polygon([0,0,lot.w,lot.footprint]),
  walls:src.walls.map(r=>part('source-wall',rect(r))),fixtures:src.items.map(i=>part(i.kind,rect(i.box),{id:i.id})),stops,
  verticalAccess:{sourceKind:stairs.length?'stairs':null,stairs,completeVerticalRouteVerified:false},
  mappedSleepingPlaces:src.sleepingCapacity,actualCapacity:null};
}
// Caller passes the original review, not client-supplied new lot dimensions.
export function planVerifiedResidentialFloor(map,review,floor,{sharedFraction=.15}={}){
 const p={door:review?.door,floor,oldKeys:[],horizontalGeometryVerified:false,actualCapacity:null,...authority};
 if(!review)return {...p,status:'source-review-missing'};
 const record=review.floors.find(r=>r.floor===floor);if(!record)return {...p,status:'unknown-floor'};
 p.oldKeys=record.legacyRoomKeys.slice();
 const located=findLot(map,review.door);if(!located)return {...p,status:'map-lot-unverified'};
 const {tile,lot}=located,actual=reviewResidentialLot(lot),current=actual?.floors.find(f=>f.floor===floor);
 if(!current||!sameKeys(current.legacyRoomKeys,p.oldKeys)||current.rectangleM2!==record.rectangleM2)return {...p,status:'stale-map-review'};
 if(actual.kind==='rural')return ruralPreview(lot,record,p);
 const budget=planResidentialRetrofit(actual,{sharedFraction}).floors.find(f=>f.floor===floor);
 if(budget.status!=='area-budget-fits-needs-layout-and-access')return {...p,status:budget.status};
 const source=planUrbanFamilyOrStudios(map,tile,lot,floor,F);
 if(!source||!sameKeys(source.allRoomKeys,p.oldKeys))return {...p,status:'layout-or-door-unverified'};
 const studio=source.studios?.layout;
 const alternatives=[];let expansion=null;
 if(studio&&validateIndependentGeometry(studio)){
  const compiled=compileUrbanParts(studio,'studio',studio.access);
  if(compiled&&Math.abs(compiled.sourceRectangleM2-record.rectangleM2)<1e-7){
   const represented=studio.units.map(u=>u.homeId),mappingComplete=sameKeys(represented,p.oldKeys);
   if(!mappingComplete)expansion=proposeStudioExpansion(studio,p.oldKeys);
   alternatives.push({...compiled,kind:'studio',mappingComplete,representedRoomKeys:represented,unrepresentedRoomKeys:p.oldKeys.filter(k=>!represented.includes(k)),mappedSleepingPlaces:studio.verifiedIndependentBeds,
    exterior:studio.exterior,verticalAccess:{sourceKind:studio.access,landing:studio.landing,coreCandidate:compiled.core,completeVerticalRouteVerified:false}});
  }
 }
 for(const family of source.families){
  if(!validateFamilyGeometry(family))continue;
  const compiled=compileUrbanParts(family,'family',lot.tower?'elevator':'stairs');
  if(!compiled||Math.abs(compiled.sourceRectangleM2-record.rectangleM2)>=1e-7)continue;
  alternatives.push({...compiled,kind:'family',mappingComplete:p.oldKeys.length===1,representedRoomKeys:[family.homeId],unrepresentedRoomKeys:p.oldKeys.slice(1),
    mappedSleepingPlaces:family.bedCount,exterior:source.exterior,verticalAccess:{sourceKind:lot.tower?'elevator':'stairs',landing:family.entry,coreCandidate:compiled.core,completeVerticalRouteVerified:false}});
 }
 if(!alternatives.length)return {...p,status:'layout-or-door-unverified'};
 return {...p,status:alternatives.some(a=>a.mappingComplete)?'candidate-horizontal-layout-verified-rights-and-vertical-blocked':'candidate-layout-needs-authoritative-address-remap',horizontalGeometryVerified:true,alternatives,expansion,mutuallyExclusive:true};
}
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const points=g=>g.coordinates[0].map(p=>p.join(',')).join(' ');
const color=k=>({'hall':'#d8c99f','private-studio':'#a6d1bf','family-bedroom':'#a6d1bf','door-portal':'#fbf4dd','candidate-vertical-core':'#ce9ccc','unclassified-wall-or-space':'#b5b8be','source-wall':'#555','stairs':'#ce9ccc','bed':'#90b4d7','private-sanitary-zone':'#e2e6ef'}[k]??'#d7aa84');
export function renderResidentialFloorSvg(plan,index=0){
 const v=plan.kind==='rural-original'?plan:index==='expansion'?plan.expansion:plan.alternatives?.[index];
 if(!v||!v.outline||!v.width||!v.depth)throw Error('no verified preview');
 const all=v.parts?[...v.parts,...v.overlays]:[...v.walls,...v.fixtures],marks=all.flatMap(p=>p.door?[p.door,p.hallDoor]:[]);
 const shapes=all.map(p=>'<polygon points="'+points(p.geometry)+'" fill="'+color(p.kind)+'" stroke="#263238" stroke-width=".8"><title>'+esc(p.kind+(p.homeId?' '+p.homeId:'')+' '+round(p.areaM2)+' m²')+'</title></polygon>');
 const labels=all.filter(p=>p.homeId||p.kind==='candidate-vertical-core').map(p=>'<text x="'+(p.rect[0]+p.rect[2]/2)+'" y="'+(p.rect[1]+p.rect[3]/2)+'" text-anchor="middle" font-size="7">'+esc(p.homeId?(p.homeId.split('#')[1]??p.homeId):p.access+'*')+'</text>');
 const dots=marks.map(p=>'<circle cx="'+p[0]+'" cy="'+p[1]+'" r="3" fill="#9b321f"/>');
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-5 -24 '+(v.width+10)+' '+(v.depth+30)+'" role="img" aria-label="Candidate floor preview"><title>'+esc(plan.door+' '+plan.floor+'F — candidate, no rights')+'</title><text x="0" y="-12" font-size="10">'+esc(plan.door+' · '+plan.floor+'F · geometry preview only')+'</text><polygon points="'+points(v.outline)+'" fill="#ece7dc" stroke="#222"/>'+shapes.join('')+dots.join('')+labels.join('')+'</svg>';
}

// Evaluate all records, but only run expensive source layout validation for
// area-budget-fit and existing rural floors. Keep summaries bounded; call the
// individual floor reader for preview details instead of retaining every SVG.
export function surveyFloorLayouts(map,regions,records,options){
 const districts=new Map(regions.filter(r=>r.tier==='district').map(r=>[r.id,{district:r.id,buildings:0,floors:0,counts:{},horizontalVerified:0,exactAddressMapping:0,verticalCoreCandidate:0,expansionCandidate:0,expansionWithCoreCandidate:0,actualAvailable:null}]));
 const seen=new Set(),unmatched=[],samples={};
 for(const {district,review} of records){
  if(seen.has(review.door))throw Error('duplicate reviewed building');seen.add(review.door);
  const row=districts.get(district);if(!row){unmatched.push(review.door);continue;}
  row.buildings++;
  const classified=planResidentialRetrofit(review,options);
  for(const f of classified.floors){
   let result={status:f.status};
   if(f.status==='area-budget-fits-needs-layout-and-access'||review.kind==='rural')result=planVerifiedResidentialFloor(map,review,f.floor,options);
   const status=result.status;
   row.floors++;row.counts[status]=(row.counts[status]??0)+1;
   if(result.horizontalGeometryVerified){
    row.horizontalVerified++;
    if(result.alternatives?.some(a=>a.mappingComplete))row.exactAddressMapping++;
    if(result.alternatives?.some(a=>a.core))row.verticalCoreCandidate++;
    if(result.expansion){row.expansionCandidate++;if(result.expansion.core)row.expansionWithCoreCandidate++;}
    if(!samples[status])samples[status]=result;
   }
  }
 }
 return {districts:[...districts.values()],unmatched,samples,mayActivate:false,actualAvailable:null};
}
