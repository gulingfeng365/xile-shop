import {streetGround} from '../../../../site/city2d-rebuild-ground.js';
import {createFloorVisit} from '../../../../site/city2d-rebuild-floor.js';
import {blockCoords,streetRow} from '../../../../site/city2d-grid.js';
import {streetX,streetY} from '../../../../site/city2d-rebuild-block.js';
import {blockClear} from '../../../../site/city2d-rebuild-physics.js';

// Only the old public point is projected. An unrecorded street does not
// establish title, occupation or a right to the closest private building.
const finite=point=>point.every(n=>Number.isFinite(n)&&n>=0);
const sequence=(a,b)=>a[0]-b[0]||a[1].localeCompare(b[1],'en');
const distance=(p,q)=>(p[0]-q[0])**2+(p[1]-q[1])**2;

// Indoor saves are room-local. A removed procedural entrance still
// has its permanent block number, even if no owner claimed the old unit.
export function formerStreet(id){
 const number=/^road-([0-9]+)$/.exec(id??'');
 const block=number&&blockCoords(Math.floor(Number(number[1])/4));
 return block?[streetX(block.i),streetY(block.j)]:null;
}

export function replacementFor(record,plans){
 if(!record||!plans||!/^road-[0-9]+$/.test(record.door)||
  !Number.isSafeInteger(record.floor)||record.floor<1||typeof record.room!=='string'||
  !/^[1-9][0-9]{0,2}0[1-4]$/.test(record.room)||record.room.slice(0,-2)!==String(record.floor)||
  record.home!==record.door+'#'+record.room)return null;
 const bit=1<<(Number(record.room.at(-1))-1);
 return plans.find(([,masks])=>masks[record.floor-1]&bit)?.[0]??null;
}

export async function resolveBirth(view,birth,redirects){
 if(typeof birth?.door!=='string')return null;
 if(view.districtFor(birth.door))return birth.door;
 const area=view.districtAt(birth.x,birth.y);
 const id=area&&replacementFor(birth,redirects.get(area)?.[4]);
 return id&&view.districtFor(id)===area?id:null;
}

function localDoor(district,point,settlements){
 // A ring is clipped to the selected district. A retained caller's exact
 // street coordinates can survive if the same public ground still exists.
 const nearby=settlements.map(([,x,y])=>[x,y]).sort((a,b)=>distance(a,point)-distance(b,point)).slice(0,3);
 for(const [centre,metres] of [[point,32],[point,128],[point,512],[point,1250],...nearby.map(p=>[p,320])]){
  const w=metres*24;
  const rows=district.around([Math.max(0,centre[0]-w),Math.max(0,centre[1]-w),2*w,2*w]);
  let best=null;
  for(const block of rows)for(const lot of block.lots){
   if(lot.spec.kind==='housing')continue;
   const d=distance(point,lot.point);
   if(distance(centre,lot.point)>w*w)continue;
   const x=[d,lot.id];
   if(!best||sequence(x,best)<0)best=x;
  }
  if(best)return best[1];
 }
 return null;
}

// The initial landing is computed exactly once, before the first conditional
// insert. Later reads restore the server checkpoint, never browser storage.
export async function projectEntry({row,view,original,claim,birth,redirects,allowOriginalPresence=false,allowOriginalMotion=false,formalMotion=null,birthProof=null}){
 const pin=view.pin;
 const pose={version:2,mode:'national-63',mapRevision:pin.revision,mapManifestDigest:pin.manifestDigest};
 const room=typeof row.room==='string'?/^([a-z0-9-]+):([1-9][0-9]{0,2})$/.exec(row.room):null;
 const motion=finite([row.mx,row.my])&&row.since>0&&row.since>=(row.seen??0);
 const born=await resolveBirth(view,birth,redirects);
 if(typeof birthProof==='string'&&birthProof&&!motion&&row.room==null){
  // Actual native enrolled birth has a precise original public point.
  // Never manufacture a new address or point if its geometry changed.
  const point=[birth.x,birth.y],area=point.every(n=>Number.isSafeInteger(n)&&n>=0)&&view.districtAt(...point);
  if(!area||!born||born!==birth.door||view.districtFor(born)!==area)throw Error('original birth geometry unavailable');
  const district=await view.district(area,pin),ground=streetGround(district,original);
  if(!ground.clear(point,point,8))throw Error('original birth geometry unavailable');
  return {initialDoor:born,initialPresence:{point,birthProof},
   migration:{ok:true,pose:{...pose,scene:'street',x:point[0],y:point[1]}}};
 }
 if(!motion&&room){
  const door=room[1]===birth?.door?born:room[1];
  const lot=door?await view.locate(door,pin):null;
  if(lot){
   const level=Number(room[2]);
   const units=lot.id===claim?.door?[claim.room]:[];
   const floor=createFloorVisit({lot,level,visibleUnits:units});
   if(floor){
    const {x,y}=floor.pose();
    return {initialDoor:door,migration:{ok:true,pose:{...pose,scene:'indoor',x,y,
     floor:level,locationId:door,streetX:lot.point[0],streetY:lot.point[1]}}};
   }
   return {initialDoor:door};
  }
 }
 // Historical ordinary presence has a stable account key but no life
 // field. Only the first current life is compatible with that old source.
 // Do not move a later role to an old account's unbound street coordinate.
 const legacyFirstLifeStreet=row.generation===1&&row.room==='street'&&!row.vehicle;
 const p=motion?[row.mx,row.my]:legacyFirstLifeStreet?[row.x,row.y]:formerStreet(room?.[1]);
 const area=p&&finite(p)&&view.districtAt(...p);
 if(area){
  const district=await view.district(area,pin),ground=streetGround(district,original);
  const start=redirects.get(area)?.[3];
  const cell=ground.lookup(Math.floor(p[0]/840),streetRow(p[1]));
  if(allowOriginalMotion&&motion){
   // Original formal motion already accepted this precise point. The
   // original head+receipt+presence must still match at first insert.
   // If the narrow read raced, a null witness cannot commit; the existing
   // original first-GET retry re-reads the same life, never a new source.
   const door=start??localDoor(district,p,redirects.get(area)?.[5]??[]);
   if(!door)throw Error('original motion district entry unavailable');
   return {initialDoor:door,initialPresence:{point:[...p],formalMotion},
    migration:{ok:true,pose:{...pose,scene:'street',x:p[0],y:p[1]}}};
  }
  // Original accepted street presence is an existing coordinate, not a
  // new traversal grant or parking receipt. Only first entry into the signed
  // map may project it; current geography may disagree with later physics.
  // The private owner's insert rechecks this exact source row atomically.
  const originalPresence=allowOriginalPresence&&!motion&&legacyFirstLifeStreet&&!row.occupied&&
    p.every(Number.isSafeInteger)&&Number.isSafeInteger(row.seen)&&row.seen>=0;
  if(originalPresence){
   const door=start??localDoor(district,p,redirects.get(area)?.[5]??[]);
   if(door)return {initialDoor:door,initialPresence:{point:[...p],seen:row.seen},
    migration:{ok:true,pose:{...pose,scene:'street',x:p[0],y:p[1]}}};
  }
  // A retained native tile uses the same authoritative street network as
  // the measured map owner. Keep its verified old foot position; requiring
  // a measured block would move a lawful old walker to an unrelated door.
  const supported=cell.changed?blockClear(district.at(...p),p):
    !row.vehicle&&!row.occupied&&!!cell.tile;
  if((motion||!room)&&start&&supported&&ground.clear(p,p,8)){
   return {initialDoor:start,migration:{ok:true,pose:{...pose,scene:'street',x:p[0],y:p[1]}}};
  }
  const door=localDoor(district,p,redirects.get(area)?.[5]??[])??start;
  if(door)return {initialDoor:door};
 }
 // A valid original formal motion point without a compatible current
 // district cannot be replaced by a birth, residence or shop coordinate.
 // The prior native head remains authoritative; the map owner must retain
 // compatible geography before allowing a new map activation.
 if(allowOriginalMotion&&motion)throw Error('original motion district unavailable');
 // An old unindexed birthplace is only a navigation alias. Formal keys
 // still come from the original housing owner even at the same address.
 for(const id of [claim?.door,born,'home','shop']){
  if(id&&view.districtFor(id))return {initialDoor:id};
 }
 throw Error('no public entry');
}
