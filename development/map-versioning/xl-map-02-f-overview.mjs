// Regional geographic overview, preserving candidate design coordinates and
// distinguishing design-catalogue paths from actual mapped block witnesses.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {buildQinglanPlan} from './xl-map-02-f-qinglan.mjs';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {pixelsPerKm} from '../../site/city2d-grid.js';
const files=['administrative-boundaries.geojson','regions.json','settlements.json','hydrology.json','transport-network.json'];
const file=p=>readFileSync(new URL('../../design/world/'+p,import.meta.url));
const bytesHash=b=>createHash('sha256').update(b).digest('hex');
const finitePoint=p=>Array.isArray(p)&&p.length>=2&&p.slice(0,2).every(Number.isFinite);
const polygons=g=>g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[];
const point2=p=>{if(!finitePoint(p))throw Error('invalid coordinate');return p.slice(0,2);};
export function buildQinglanOverview(plan=buildQinglanPlan()){
 const data=Object.fromEntries(files.map(p=>[p,file(p)]));
 const [geo,regions,settlements,hydro,transport]=files.map(p=>JSON.parse(data[p]));
 const city=regions.find(r=>r.id===plan.cityId);
 if(!city||geo.localFrame!=='XL-KM-SE-1'||hydro.frame!=='XL-KM-SE-1'||transport.frame!=='XL-KM-SE-1')throw Error('wrong geography frame');
 const districts=plan.rows.map(row=>{
  const f=geo.features.find(x=>x.id===row.districtId&&x.properties.parentId===city.id);
  if(!f)throw Error('missing district boundary '+row.districtId);
  const parts=polygons(f.geometry).map(p=>p.map(ring=>ring.map(point2)));
  if(!parts.length||parts.some(p=>!p.length||p.some(r=>r.length<4||JSON.stringify(r[0])!==JSON.stringify(r.at(-1)))))throw Error('invalid polygon');
  const bySettlement=new Map(row.settlementCoverage.map(s=>[s.settlementId,s]));
  const points=settlements.filter(s=>s.districtId===row.districtId&&s.cityId===city.id).map(s=>{
   const evidence=bySettlement.get(s.id);if(!evidence)throw Error('settlement coverage missing');
   return {id:s.id,kind:s.kind,name:s.name,point:point2(s.center),mapBinding:evidence.mapBinding,
    districtSampleMatch:districtAtKm(s.center)===row.districtId,formalAddress:false};
  });
  if(points.length!==bySettlement.size)throw Error('settlement scope mismatch');
  const blocks=row.localNeighborhood.blocks.map(({geometry:g})=>({blockKey:g.key,origin:[g.x/pixelsPerKm,g.y/pixelsPerKm],
   center:[(g.x+420)/pixelsPerKm,(g.y+220)/pixelsPerKm],widthKm:840/pixelsPerKm,heightKm:720/pixelsPerKm}));
  return {id:row.districtId,name:row.name,role:row.visualCandidate.role,center:point2(regions.find(d=>d.id===row.districtId).center),
    boundaryParts:parts,settlements:points,hubPoint:point2(row.hub.centerKm),blocks};
 });
 const all=districts.flatMap(d=>d.boundaryParts.flat(2));const xs=all.map(p=>p[0]),ys=all.map(p=>p[1]);
 const bounds=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
 const unique=(ids,source,kind)=>[...new Set(ids)].map(id=>{
  const x=source.find(s=>s.id===id);if(!x||!Array.isArray(x.path)||x.path.length<2)throw Error('missing candidate '+kind+' '+id);
  return {id,kind,mode:x.mode??null,name:x.name??id,path:x.path.map(point2),verifiedOperational:false};
 });
 const rivers=unique(city.rivers,hydro.rivers,'water');
 const routes=unique(city.routeIds,transport.routes,'transport');
 return {schema:'xl-map-02-f-geographic-overview-v1',status:'candidate-design-catalogue-not-serving',
  frame:'XL-KM-SE-1',cityId:city.id,boundsKm:bounds,districts,rivers,routes,
  sourceDigests:Object.fromEntries(files.map(p=>[p,bytesHash(data[p])])),
  coverage:{districts:districts.length,settlementCentres:districts.flatMap(d=>d.settlements).length,
    exactSettlementBindings:districts.flatMap(d=>d.settlements).filter(s=>s.mapBinding==='exact-settlement-binding').length,
    mappedBlockWitnesses:districts.flatMap(d=>d.blocks).length,rivers:rivers.length,transportRoutes:routes.length},
  geometryChanged:false,activationEligible:false,formalTransportCapacity:null};
}
