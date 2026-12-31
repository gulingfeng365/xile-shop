// Static development alternative on an existing mapped floor. The selected
// layout replaces its siblings. It never proves vacancy, changes a property
// right or supplies a committed floor to the production assignment reader.
import {blockCoords} from '../../../site/city2d-grid.js';
import {originY} from '../../../site/city2d-region.js';
import {onRoad,pedestrianRoadPlace} from '../../../site/city2d-streets.js';
import {driveSurface} from '../../../site/city2d-drive-ground.js';
import {blocker} from '../../../site/city2d-geometry.js';
import {districtAtKm} from '../../../site/city2d-district-infill-geography.js';
import {project} from '../../../site/city2d-nation.js';
import {readUrbanApartmentFloor,urbanApartmentCatalogueAuthority} from '../../../site/city2d-urban-apartment-catalogue.js';
import {connectedRoad} from './construction-roads.js';
import {noRights} from './city2d-national-streets.js';

const directions={E:[1,0],W:[-1,0],S:[0,1],N:[0,-1]};
const check=(ok,label)=>{if(!ok)throw Error('旧房改造校验失败 · '+label)};
const sum=(a,get)=>a.reduce((n,x)=>n+get(x),0);
const safe=Object.freeze({...noRights,formal:false,writes:0,currentLayoutPersisted:false,verified:false});
function reachesJunction(tile,map,x,y,dx){
 const a=tile.x+420,b=tile.y+440;
 const bend=dx?[a,y]:[x,b];
 for(const [[u,v],[i,j]] of [[[x,y],bend],[bend,[a,b]]]){
   const steps=Math.max(1,Math.ceil(Math.hypot(u-i,v-j)/6));
   for(let k=0;k<=steps;k++){
     const px=u+(i-u)*k/steps,py=v+(j-v)*k/steps;
     if(!onRoad(tile,px,py)||driveSurface(tile,px,py)!=='paved'||blocker('street',px,py,map))return false;
   }
 }
 return true;
}
function streetAccess(map,unit){
 const n=Number(unit.door.slice(5)),key=Math.floor(n/4),pos=blockCoords(key);
 if(!pos)return null;
 const t=map.at(pos.i*840+420,originY(pos.j)+220),l=t?.lots?.find(l=>l.plotId===unit.door);
 if(!l||t.key!==key||t.initialHousing||t.initialServices||t.lake||t.water||t.roadWorks||t.network||
    l.site||l.closed||l.rebuilt||l.use!=='residential'||!Object.hasOwn(directions,l.facing))return null;
 const point=t.stops?.[unit.door];
 if(!point||!Number.isFinite(point[0])||!Number.isFinite(point[1]))return null;
 const [x,y]=point,[dx,dy]=directions[l.facing],cx=t.x+l.u,cy=t.y+l.v-l.footprint/2;
 const front=dx?(x-cx)*dx-l.w/2:(y-cy)*dy-l.footprint/2;
 if(!(front>=0&&front<=60)||Math.abs(dx?y-cy:x-cx)>(dx?l.footprint:l.w)/2)return null;
 // Follow the actual outward normal to a paved street. A blocked door,
 // roadworks or a dead end cannot be cleared by changing the floor plan.
 for(let d=0;d<=360;d++){
   const a=x+dx*d,b=y+dy*d;
   if(a<t.x||a>=t.x+840||b<t.y||b>=t.y+560+t.dy)return null;
   if(onRoad(t,a,b)){
     if(!d||!reachesJunction(t,map,a,b,dx))return null;
     const link=connectedRoad(t,map);
     if(!link)return null;
     return {key,slot:n%4,facing:l.facing,entry:Object.freeze([x,y]),curb:Object.freeze([a,b]),link,
       district:districtAtKm(project(x,y)),levels:l.tower?.floors??l.residentialFloors??l.levels};
   }
   if(blocker('street',a,b,map,true)||pedestrianRoadPlace(t,a,b)==='road')return null;
 }
 return null;
}
export async function inspectOriginalFloor(street,map,homeId){
 const u=street.resolve(homeId);
 if(!u||u.source==='developer-remodel')return null;
 const access=streetAccess(map,u);
 if(!access)return null;
 const floor=await readUrbanApartmentFloor(map,u,urbanApartmentCatalogueAuthority,{includeGeometry:true});
 if(!floor?.mutuallyExclusive||floor.city!==street.city||floor.exclusiveGroup!==u.floorKey||
    floor.plotSlot!==access.slot||floor.blockKey!==access.key||access.levels<u.floor)return null;
 const layouts=floor.alternatives.filter(v=>v.consumesAllFloorRights&&v.previewGeometry&&
    (v.kind==='independent-studios'?v.unitCount===2:v.kind==='whole-floor-family'&&v.unitCount===1));
 const old=street.building(u.buildingIndex).filter(x=>x.floor===u.floor);
 const matches=g=>g.kind===u.layoutKind&&g.units.length===old.length&&
    g.units.every((v,i)=>v.homeId===old[i].homeId&&v.verifiedIndependentBeds===old[i].beds);
 if(!layouts.some(matches))return null;
 const identity=JSON.stringify([floor.sourceProofSha,access,old.map(v=>[v.homeId,v.beds,v.tenure])]);
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(identity));
 const proof=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
 return {city:street.city,door:u.door,floor:u.floor,floorKey:u.floorKey,access,old,layouts,proof,...safe};
}
export function remodelKey(city,homeId){return city+'/'+homeId}
const authentic=new WeakSet();
export async function reviewRemodel(street,map,request){
 check(request&&Object.keys(request).every(k=>['city','homeId','proof','beds','tenure'].includes(k))&&
   request.city===street.city&&[1,2,3,4].includes(request.beds)&&['owned','rental','keep'].includes(request.tenure),'参数');
 const {homeId,beds,tenure,proof}=request;
 const inspected=await inspectOriginalFloor(street,map,homeId);
 check(inspected&&inspected.proof===proof&&homeId===inspected.old[0].homeId,'原楼层、道路或地址已变化');
 const {old,access,city,door,floor,floorKey}=inspected;
 const layout=inspected.layouts.find(g=>g.units[0].verifiedIndependentBeds===beds);
 check(layout,'本层不支持所选布局');
 check(tenure!=='keep'||old.length===layout.unitCount||old.every(x=>x.tenure===old[0].tenure),'合并不同规划用途须明确选择新用途');
 const after=layout.units.map((v,i)=>Object.freeze({city,buildingIndex:old[0].buildingIndex,door,floor,
   floorKey,exclusiveGroup:floorKey,room:Number(v.room),homeId:v.homeId,layoutKind:layout.kind,
   beds,tenure:tenure==='keep'?(old[i]??old[0]).tenure:tenure,tenureIsPlan:true,
   ...(beds>1?{familyBeds:beds}:{}),source:'developer-remodel',...safe}));
 check(after.every((x,i)=>x.homeId===door+'#'+(floor*100+1+i)),'原门牌顺序');
 check(after.length!==old.length||after.some((x,i)=>x.beds!==old[i].beds||x.tenure!==old[i].tenure),'方案与原状相同');
 const reviewed=Object.freeze({city,door,floor,floorKey,access:Object.freeze(access),
   before:Object.freeze(old.map(x=>Object.freeze(x))),after:Object.freeze(after),
   request:Object.freeze({city,homeId,beds,tenure,proof}),...safe});
 authentic.add(reviewed);
 return reviewed;
}

// Binary searches over modified floors only. Unaffected addresses and
// planned tenure are stable even when the number of rooms changes.
function previous(rows,k,n){
 let lo=0,hi=rows.length;
 while(lo<hi){
   const mid=(lo+hi)>>>1;
   if(rows[mid][k]<=n)lo=mid+1;else hi=mid;
 }
 return rows[lo-1];
}
export function remodeledStreet(street,urban,projects){
 const plan=Array.from(projects),floors=new Map(),byId=new Map(),spans=[];
 const s=street.summary,byBeds=s.byBeds.slice();
 let delta=0,rental=s.rental;
 for(const p of plan)check(authentic.has(p)&&p.city===street.city,'未经当前地图库校验');
 plan.sort((a,b)=>a.before[0].ordinal-b.before[0].ordinal);
 for(const p of plan){
   check(!floors.has(p.floorKey),'同层重复');
   const before=p.before[0].ordinal,start=before+delta;
   for(const old of p.before){
     const v=street.at(old.ordinal);
     check(v?.homeId===old.homeId&&v.beds===old.beds&&v.tenure===old.tenure,'原供给版本');
     byId.set(old.homeId,null);byBeds[old.beds-1]--;rental-=Number(old.tenure==='rental');
   }
   const next=p.after.map((u,i)=>({...u,ordinal:start+i}));
   for(const v of next){byId.set(v.homeId,v);byBeds[v.beds-1]++;rental+=Number(v.tenure==='rental')}
   floors.set(p.floorKey,next);
   delta+=next.length-p.before.length;
   spans.push({before,start,delta,next});
 }
 const units=s.units+delta,splitFloors=s.splitFloors+delta;
 let minimumShortage=0,gap=0;
 for(let i=3;i>=0;i--){gap+=urban.bySize[i]-byBeds[i];minimumShortage=Math.max(minimumShortage,gap)}
 check(sum(byBeds,n=>n)===units&&byBeds[0]===splitFloors*2&&rental>=0&&rental<=units,'套数及规划用途');
 const summary={...s,units,byBeds,rental,owned:units-rental,minimumShortage,
   additionalKeys:s.additionalKeys+delta,splitFloors,remodeled:plan.length,delta,...safe};
 summary.bedPlaces=byBeds.reduce((n,v,i)=>n+(i+1)*v,0);
 // The standard split quota is no longer applicable after a manual edit.
 delete summary.splits;
 const shift=v=>v?{...v,ordinal:v.ordinal+(previous(spans,'before',v.ordinal)?.delta??0)}:null;
 function at(ordinal){
   if(!Number.isSafeInteger(ordinal)||ordinal<0||ordinal>=units)return null;
   const span=previous(spans,'start',ordinal);
   if(span&&ordinal<span.start+span.next.length)return {...span.next[ordinal-span.start]};
   return shift(street.at(ordinal-(span?.delta??0)));
 }
 function resolve(id){
   if(!byId.has(id))return shift(street.resolve(id));
   const v=byId.get(id);
   return v?{...v}:null;
 }
 function building(index){
   const source=street.building(index);
   if(!source)return null;
   return source.flatMap(u=>{
     const made=floors.get(u.floorKey);
     if(!made)return [shift(u)];
     return u.homeId===made[0].homeId?made.map(x=>({...x})):[];
   });
 }
 return {city:street.city,summary,at,resolve,building,...safe};
}

export async function findRemodelFloor(street,map,mode,{start=0,omit=new Set(),cancelled=()=>false}={}){
 for(const ordinal of street.candidates(mode,start)){
   if(cancelled())return null;
   const u=street.at(ordinal);
   if(omit.has(u.floorKey))continue;
   const floor=await inspectOriginalFloor(street,map,u.homeId);
   const choice=floor?.layouts.find(g=>mode==='split'?g.kind==='independent-studios':
     g.kind==='whole-floor-family'&&g.householdBedCapacity!==u.beds);
   if(choice)return {floor,beds:choice.units[0].verifiedIndependentBeds};
 }
 return null;
}
