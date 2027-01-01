// Verify a published landing site against the physical street door,
// service-floor programme and public elevator in the pinned map.
import {metre as m} from '../../../../site/city2d-grid.js';
import {expectRevision} from '../../../../site/city2d-map-contract.js';
import {storeyMetres} from '../../../../site/city2d-towers.js';
import {serviceFloor} from '../../../../site/city2d-rebuild-services.js';
import {toFloor} from '../../../../site/city2d-rebuild-block.js';
import {blockClear,floorClear,clip} from '../../../../site/city2d-rebuild-physics.js';
import {expandRoof,hospitalType,airGap,padRadiusM} from '../../../../site/city2d-rebuild-air-geometry.js';

const same=(a,b)=>a?.length===b?.length&&a.every((q,i)=>q===b[i]);
const check=(ok,why)=>{if(!ok)throw Error(why)};
export function publicFacility(spec){
  return spec?.kind==='service'&&spec.levels>=2&&(
    spec.type==='culture'&&spec.use==='civic'||
    spec.type===hospitalType&&spec.use==='healthcare');
}

export function padRecord(lot,districtName,elevation){
  const {id,district,name,spec,facing,rect}=lot;
  check(publicFacility(spec)&&id.startsWith('xlb-')&&!lot.source,'not a public roof');
  const first=serviceFloor(spec,1);
  const lift=first.fixtures.find(f=>f.kind==='lift');
  check(lift,'missing lift');
  const [x,y,w,h]=lift.rect;
  const row=[district,districtName,id,name,Number(spec.type===hospitalType),spec.levels,facing,
    ...rect,elevation,Math.round(storeyMetres(spec)*spec.levels*100)/100,x+w/2,y+h+16];
  const roof=expandRoof(row);
  const cabin=toFloor(lot,roof.cabin),door=roof.publicHall.at(-1);
  check(same(cabin,[x+w/2,y+h/2])&&w>=16&&h>=16&&
    first.fixtures.every(q=>q===lift||!clip(q.rect,door,cabin,8))&&
    first.walls.every(q=>!clip(q,door,cabin,8)),'missing lift cabin or blocked boarding path');
  check(same(lot.point,roof.point)&&same(lot.threshold,roof.threshold)&&
    same(first.entry,roof.publicHall[0]),'door and roof on different axes');
  for(let i=1;i<roof.publicHall.length;i++){
    const a=roof.publicHall[i-1],b=roof.publicHall[i];
    check(floorClear(spec,first,a,b)&&floorClear(spec,first,b,a),'blocked entrance to lift');
    check(first.rooms.every(r=>[a,b].every(p=>p[0]>=r.rect[0]+r.rect[2]||p[0]<=r.rect[0])),
      'route through a service room');
  }
  for(let level=1;level<=spec.levels;level++){
    const plan=level===1?first:serviceFloor(spec,level);
    check(same(plan.fixtures.find(o=>o.kind==='lift')?.rect,lift.rect)&&
      floorClear(spec,plan,roof.publicHall.at(-1)),'unconnected vertical shaft');
  }
  // The roof exit uses the actual lift position. Only that headhouse
  // protrudes above the reinforced deck. Its footprint is not a landing pad.
  const [u,v]=roof.publicHall.at(-1);
  for(const cx of roof.reserve?[11,spec.frontage/m-11]:[9.25]){
    const dx=Math.max(0,Math.abs(cx*m-u)-w/2-8);
    const dy=Math.max(0,spec.depth/2-v+8);
    check(Math.hypot(dx,dy)>padRadiusM*m,'aircraft overlaps headhouse');
  }
  check(!roof.reserve||airGap(roof.center,roof.reserve)>2*padRadiusM+2,'shared rescue berth');
  return row;
}

export async function verifyPad(view,pin,site){
  expectRevision(view.pin,pin);
  if(!site||site.kind!=='roof'||view.districtFor(site.door)!==site.district||
    view.districtAt(...site.point)!==site.district)return false;
  const district=await view.district(site.district,pin),lot=district?.locate(site.door);
  if(!lot||!blockClear(district.at(...site.point),site.point))return false;
  const measured=expandRoof(padRecord(lot,site.districtName,site.groundM));
  expectRevision(view.pin,pin);
  return JSON.stringify(measured)===JSON.stringify(site);
}
