// Detached map-only candidate for #1060. The physical-map owner must explicitly
// integrate its manifest and verify actual production geometry before publishing.
// No runtime routing, original-map mutation, housing registration or population writes.
import {districtInfillSites} from '../../site/city2d-district-infill-manifest.js';
import {candidateDistrictInfillTile} from '../../site/city2d-district-infill.js';
import {blockKey,national,pixelsPerKm} from '../../site/city2d-grid.js';
import {width,originY} from '../../site/city2d-region.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {inland,roadTier} from '../../site/city2d-nation.js';
import {verifyDistrictInfill} from './world63-pop-district-infill.mjs';
const specs=[{"district":"YD-XL-XLC-NW","source":"YD-XL-XLC/satellite/0003","name":"南湾区卫星城1 · 扩建片区","point":[344.8025,356.2583333333333],"i":9851,"j":11875,"extensionReference":"YD-XL-XLC/satellite/0003/extension/9851-11875"},{"district":"YD-XL-XLC-SQ","source":"YD-XL-XLC/town/0018","name":"石桥区山居镇1 · 扩建片区","point":[319.3925,326.5883333333333],"i":9125,"j":10886,"extensionReference":"YD-XL-XLC/town/0018/extension/9125-10886"},{"district":"YD-XL-XLC-D05","source":"YD-XL-XLC/satellite/0005","name":"云渡区卫星城1 · 扩建片区","point":[309.9075,361.41833333333335],"i":8854,"j":12047,"extensionReference":"YD-XL-XLC/satellite/0005/extension/8854-12047"},{"district":"YD-XL-XLC-D06","source":"YD-XL-XLC/satellite/0006","name":"桥西区卫星城2 · 扩建片区","point":[322.4725,376.4483333333333],"i":9213,"j":12548,"extensionReference":"YD-XL-XLC/satellite/0006/extension/9213-12548"},{"district":"YD-XL-02-D02","source":"YD-XL-02/satellite/0001","name":"栖林区卫星城1 · 扩建片区","point":[350.2275,301.0283333333333],"i":10006,"j":10034,"extensionReference":"YD-XL-02/satellite/0001/extension/10006-10034"},{"district":"YD-JH-01-D04","source":"YD-JH-01/satellite/0002","name":"芦花区卫星城1 · 扩建片区","point":[516.9325,361.05833333333334],"i":14769,"j":12035,"extensionReference":"YD-JH-01/satellite/0002/extension/14769-12035"},{"district":"YD-HT-01-D06","source":"YD-HT-01/satellite/0001","name":"滨晓区卫星城1 · 扩建片区","point":[305.7425,59.16833333333334],"i":8735,"j":1972,"extensionReference":"YD-HT-01/satellite/0001/extension/8735-1972"},{"district":"YD-HT-01-D04","source":"YD-HT-01/satellite/0004","name":"云帆区卫星城1 · 扩建片区","point":[281.3475,26.078333333333333],"i":8038,"j":869,"extensionReference":"YD-HT-01/satellite/0004/extension/8038-869"},{"district":"YD-XL2-01-D02","source":"YD-XL2-01/satellite/0002","name":"沙丘区卫星城1 · 扩建片区","point":[247.5025,456.48833333333334],"i":7071,"j":15216,"extensionReference":"YD-XL2-01/satellite/0002/extension/7071-15216"},{"district":"YD-JH-01-D03","source":"YD-JH-01/satellite/0001","name":"荷岸区卫星城1 · 扩建片区","point":[497.3675,374.1983333333333],"i":14210,"j":12473,"extensionReference":"YD-JH-01/satellite/0001/extension/14210-12473"},{"district":"YD-CG-01-D05","source":"YD-CG-01/satellite/0004","name":"白晨区卫星城2 · 扩建片区","point":[523.5825,107.79833333333333],"i":14959,"j":3593,"extensionReference":"YD-CG-01/satellite/0004/extension/14959-3593"},{"district":"YD-JH-01-D05","source":"YD-JH-01/satellite/0004","name":"白洲区卫星城1 · 扩建片区","point":[486.5175,375.12833333333333],"i":13900,"j":12504,"extensionReference":"YD-JH-01/satellite/0004/extension/13900-12504"},{"district":"YD-QL-01-D05","source":"YD-QL-01/satellite/0001","name":"晴坡区卫星城1 · 扩建片区","point":[184.3975,237.45833333333334],"i":5268,"j":7915,"extensionReference":"YD-QL-01/satellite/0001/extension/5268-7915"},{"district":"YD-FY-01-D05","source":"YD-FY-01/satellite/0001","name":"禾港区卫星城1 · 扩建片区","point":[409.3425,529.4483333333334],"i":11695,"j":17648,"extensionReference":"YD-FY-01/satellite/0001/extension/11695-17648"},{"district":"YD-HT-01-D03","source":"YD-HT-01/town/0021","name":"渔浦区集镇6 · 扩建片区","point":[260.2425,7.628333333333333],"i":7435,"j":254,"extensionReference":"YD-HT-01/town/0021/extension/7435-254"},{"district":"YD-HT-01-D05","source":"YD-HT-01/satellite/0002","name":"望潮区卫星城1 · 扩建片区","point":[282.5025,68.64833333333333],"i":8071,"j":2288,"extensionReference":"YD-HT-01/satellite/0002/extension/8071-2288"},{"district":"YD-XL-XLC-DH","source":"YD-XL-XLC/town/0052","name":"东湖区工贸镇7 · 扩建片区","point":[312.2525,368.97833333333335],"i":8921,"j":12299,"extensionReference":"YD-XL-XLC/town/0052/extension/8921-12299"},{"district":"YD-CG-03-D02","source":"YD-CG-03/satellite/0001","name":"渚北区卫星城1 · 扩建片区","point":[559.4575,102.99833333333333],"i":15984,"j":3433,"extensionReference":"YD-CG-03/satellite/0001/extension/15984-3433"},{"district":"YD-CG-01-D03","source":"YD-CG-01/satellite/0002","name":"潮桥区卫星城1 · 扩建片区","point":[496.1075,79.44833333333334],"i":14174,"j":2648,"extensionReference":"YD-CG-01/satellite/0002/extension/14174-2648"},{"district":"YD-YJ-01-D03","source":"YD-YJ-01/satellite/0001","name":"青澳区卫星城1 · 扩建片区","point":[67.6725,112.83833333333334],"i":1933,"j":3761,"extensionReference":"YD-YJ-01/satellite/0001/extension/1933-3761"}];
export function housingExpansion20Plan(){return structuredClone(specs)}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const centre=(i,j)=>[i*width+width/2,originY(j)+220]
const roadShape=t=>[t.key,t.x,t.y,t.dy,t.roadTier,t.fourLane,t.avenue,t.network,t.busCourt,t.landscape,t.plotIds];
function slots(spec){const out=[];for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)out.push({dx,dy,key:blockKey(spec.i+dx,spec.j+dy)});return out}
export function buildHousingExpansion20(base){
 if(!national||pixelsPerKm!==24000||!base?.venues||typeof base.at!=='function')throw new Error('requires-current-national-physical-map');
 const existingKeys=new Set(districtInfillSites.flatMap(s=>slots(s).map(p=>p.key)));
 const admittedKeys=new Set(),admittedPlots=new Set(),accepted=[],rejected=[];
 const deny=(s,reason)=>rejected.push({extensionReference:s.extensionReference,reason});
 for(const spec of specs){
  const [anchor]=districtInfillSites.filter(s=>s.district===spec.district&&s.source===spec.source);
  if(!anchor||districtAtKm(spec.point)!==spec.district||!inland(...spec.point)||roadTier(...spec.point)!==0){deny(spec,'changed-original-anchor');continue}
  const cells=slots(spec),tiles=new Map(),ownPlots=new Set();let reason=null;
  if(cells.some(p=>existingKeys.has(p.key)||admittedKeys.has(p.key))){deny(spec,'overlapping-existing-map');continue}
  for(const p of cells){
   const old=base.at(...centre(spec.i+p.dx,spec.j+p.dy));
   if(old?.key!==p.key||!old?.wilderness||old.lots?.some(l=>l.use||l.site||l.rebuilt||l.firm||l.officeCode||base.venues.has(l.plotId))){reason='occupied-or-changed-parcel';break}
   const candidate=candidateDistrictInfillTile(old,spec,[p.dx,p.dy],base);
   if(!candidate||!same(roadShape(candidate),roadShape(old))||candidate.districtSettlement?.rightsAssigned!==false){reason='unsafe-geometry';break}
   const lots=candidate.lots.filter(l=>l.use);
   if(lots.length!==2||lots.some(l=>admittedPlots.has(l.plotId)||ownPlots.has(l.plotId)||base.venues.has(l.plotId)||l.use==='residential'&&l.units!==0)){reason='conflicting-plot-or-rights';break}
   for(const l of lots)ownPlots.add(l.plotId);
   tiles.set(p.key,candidate);
  }
  if(reason){deny(spec,reason);continue}
  const proof=verifyDistrictInfill(base,tiles,spec);
  if(!proof||proof.tiles!==9||proof.residentialBuildings!==9||proof.facilityBuildings!==9||proof.approachesVerified!==18||proof.actualHousingUnits!==null||proof.formalPopulationWrites!==0||proof.formalTitleWrites!==0){deny(spec,'unverified-walkable-site');continue}
  for(const p of cells)admittedKeys.add(p.key);for(const id of ownPlots)admittedPlots.add(id);
  accepted.push({extensionReference:spec.extensionReference,spec:structuredClone(spec),tiles,proof});
 }
 return {accepted,rejected,formalHousingUnits:0,formalRightsAssigned:0,formalPopulationWrites:0};
}
