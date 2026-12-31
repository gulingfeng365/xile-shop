// Uncommitted study of small surface service pads. A construction cell
// is neither a land grant nor an assigned garage. Preserve all old lots,
// transit, declared uses, native public markers and prior reservations.
import {readFileSync} from 'node:fs';
import {nationalIndex} from '../../build.mjs';
import {siteConstraints,landIndex} from '../../land.mjs';
import {clearNativeJunction} from '../../station-roads-land.mjs';
import {readBlock} from '../../../../../site/city2d-rebuild-district.js';
import {streetX,streetY,streetRect,verge,overlaps} from '../../../../../site/city2d-rebuild-block.js';
import {metre} from '../../../../../site/city2d-grid.js';
import {gridPoint} from '../rural-roads.mjs';

const load=name=>JSON.parse(readFileSync(new URL('../../../../../design/world/'+name,import.meta.url)));
export function serviceLand(){
  const {base,regions}=nationalIndex();
  const footprints=Map.groupBy(load('settlement-footprints.geojson').features,f=>f.properties.districtId);
  const cells=Map.groupBy(load('land-cells.json'),r=>r[0]);
  const constraints=siteConstraints(load('hydrology.json'),load('transport-network.json'));
  const districts=new Map(base.shards.map(v=>[v.districtId,v]));
  return shard=>{
    const id=shard.district,{payload}=districts.get(id);
    const region=regions.find(v=>v.id===id);
    const land=landIndex({boundary:payload.boundary,footprints:footprints.get(id),landCells:cells.get(id),
      constraints,expansionKm2:region.constructionKm2.expansion});
    for(const place of shard.places)for(const r of place.blocks)land.reserve(...r.slice(0,4),!!r[8]);
    return land;
  };
}

export function workshopDoors(shard){
  const out=[];
  if(!shard.specs.some(q=>q.type==='industrial-support'))return out;
  for(const p of shard.places)for(const b of p.blocks)for(const l of readBlock(shard,p,b).lots){
    if(l.spec.type!=='industrial-support')continue;
    const {id,name,point,sidewalk,facing,bays,spec}=l;
    out.push({id,name,district:shard.district,point,sidewalk,facing,bays,
      capacity:spec.capacity,operatingCapacity:spec.operatingCapacity,confirmedVehicleService:false});
  }
  return out;
}

// Leave the 7.5 m street reservation untouched on all four sides. A
// rectangular 20 x 15 m pad leaves an 8 m aisle alongside five 3.5 x 7 m
// bays before object clearance. One bay stays out of the vehicle count.
// A pinched frontage can narrow to 7 m for two 3.5 m slots. Buildings,
// driveways, pavement crossings, rights and safety approvals are separate.
export function pad(i,j,objects=[]){
  const [x,y,w,h]=streetRect(i,j,1,1);
  const area=[x+verge,y+verge,w-2*verge,h-2*verge],margin=metre/2;
  if(area[2]<20*metre||area[3]<15*metre)return null;
  // Keep even the *whole* rectangular sign, not only its pole. Trees,
  // lights, visible native boxes and access markers are not spare space.
  let spans=[[area[0],area[0]+area[2]]];
  for(const r of objects)if(overlaps(area,r,margin)){
    spans=spans.flatMap(([a,b])=>[[a,Math.min(b,r[0]-margin)],[Math.max(a,r[0]+r[2]+margin),b]])
      .filter(([a,b])=>b-a>=7*metre);
  }
  const strip=spans.sort(([a,b],[c,d])=>d-c-(b-a))[0];
  if(!strip)return null;
  const width=Math.min(20,Math.floor((strip[1]-strip[0])/metre));
  const inner=[Math.floor((strip[0]+strip[1]-width*metre)/2),area[1],width*metre,15*metre];
  if(objects.some(r=>overlaps(inner,r,margin)))return null;
  const slots=Math.min(5,Math.floor(width/3.5));
  const left=inner[0]+(inner[2]-slots*3.5*metre)/2,top=inner[1];
  const bays=Array.from({length:slots},(_,n)=>[left+3.5*n*metre,top+8*metre,3.5*metre,7*metre]);
  return {i,j,cell:[x,y,w,h],inner,bays,capacity:bays.length-1,
    grossM2:w*h/metre**2,padM2:inner[2]*inner[3]/metre**2};
}

// Search measured settlements first. No agricultural, forest or new
// district expansion parcel is eligible. Free road-facing plots are scarce
// in some settlements; a miss here never waives the clearance check.
export function *nearCells(p,max=15){
  const [i,j]=gridPoint(p);
  for(let n=1;n<=max;n++){
    const a=i-n,b=i+n-1,c=j-n,d=j+n-1;
    for(let x=a;x<=b;x++){yield [x,c];yield [x,d]}
    for(let y=c+1;y<d;y++){yield [a,y];yield [b,y]}
  }
}
export function availableCell({original,land,g},id,i,j){
  const shape=land.shapes.get(id);
  if(!shape||!land.eligible(shape,i,j,1,1))return null;
  const objects=[];
  for(const x of [i,i+1])for(const y of [j,j+1]){
    const t=original.at(streetX(x),streetY(y));
    if(!clearNativeJunction(t))return null;
    for(const r of [...t.boxes??[],...(t.streetLights??[]).map(b=>b.base)]){
      objects.push([t.x+r[0],t.y+r[1],r[2],r[3]]);
    }
    for(const [cx,cy,,,plate] of Object.values(t.stops)){
      objects.push([cx-12,cy-12,24,24]);
      if(plate)objects.push(plate);
    }
    for(const {rect} of g?.lookup(x,y).terrain?.solids??[])if(rect)objects.push(rect);
  }
  return pad(i,j,objects);
}
