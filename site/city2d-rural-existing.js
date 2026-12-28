// Existing genuine rural residences: attach only verified geography metadata.
// Current title/lease/birth/real occupancy is not granted or changed.
import {existingRuralHomes} from './city2d-rural-existing-manifest.js';
import {districtAtKm} from './city2d-district-infill-geography.js';
import {project} from './city2d-nation.js';
import {residentialUnits} from './city2d-residential-units.js';
import {blocker} from './city2d-geometry.js';
import {driveSurface} from './city2d-drive-ground.js';
import {pedestrianRoadPlace} from './city2d-streets.js';
const byDoor=new Map(existingRuralHomes.map(x=>[x.door,x]));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function markVerifiedExistingRuralHousing(t,base){
 if(!t?.lots||t.water||t.lake||t.roadWorks||t.terminal||t.network?.tunnel||t.network?.closed)return t;
 const view={w:base.w,h:base.h,top:base.top,at:(x,y)=>x>=t.x&&x<t.x+840&&y>=t.y&&y<t.y+560+t.dy?t:base.at(x,y)};
 for(const l of t.lots){
  const r=byDoor.get(l.plotId);if(!r||l.use!=='residential'||l.closed||l.site||l.rebuilt||l.firm!=null||l.levels!==r.levels||!same(t.stops?.[l.plotId]?.slice(0,2),r.point))continue;
  const rooms=new Set([...residentialUnits(l)].map(x=>x.home));if(r.exclusiveFloorCandidates.some(p=>!rooms.has(p.home)))continue;
  const safe=p=>view.at(...p)===t&&districtAtKm(project(...p))===r.district&&!blocker('street',...p,view,true)&&pedestrianRoadPlace(t,...p)===null;
  if(!safe(r.point)||!safe(r.landing)||driveSurface(t,...r.landing)!=='sidewalk')continue;
  const n=Math.max(1,Math.ceil(Math.hypot(r.point[0]-r.landing[0],r.point[1]-r.landing[1])/2));let clear=true;
  for(let j=0;j<=n;j++){const p=[r.point[0]+(r.landing[0]-r.point[0])*j/n,r.point[1]+(r.landing[1]-r.point[1])*j/n];if(!safe(p)){clear=false;break}}
  if(!clear)continue;
  l.ruralExistingResidential={source:r.source,kind:'village',district:r.district,levels:r.levels,existingGeometry:true,formalOccupancyVerified:false};
 }
 return t
}
