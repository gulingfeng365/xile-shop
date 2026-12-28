// Candidate consistency validator, not replacement for original district
// geography or actual geometry/collision authority. Evaluates point membership
// against the exact candidate manifest so moved/overlapping boundaries cannot
// silently reuse a source-map district assignment.
import {pixelsPerKm} from '../../site/city2d-grid.js';
import {createMapManifestReader} from './xl-map-02-a-manifest.mjs';
const finitePoint=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
function pointRing(r,[x,y]) {
  let inside=false;
  for(let i=1;i<r.length;i++){
    const [a,b]=r[i-1],[u,v]=r[i];
    if(Math.abs((x-a)*(v-b)-(y-b)*(u-a))<1e-9&&x>=Math.min(a,u)-1e-9&&x<=Math.max(a,u)+1e-9&&y>=Math.min(b,v)-1e-9&&y<=Math.max(b,v)+1e-9)return 0;
    if((b>y)!==(v>y)&&x<(u-a)*(y-b)/(v-b)+a)inside=!inside;
  }
  return inside?1:-1;
}
function pointParts(parts,p){
  let inside=false;
  for(const part of parts){
    const shell=pointRing(part[0],p);
    if(shell===0)return 0;
    if(shell<0)continue;
    const holes=part.slice(1).map(r=>pointRing(r,p));
    if(holes.includes(0))return 0;
    if(!holes.includes(1))inside=true;
  }
  return inside?1:-1;
}
export function createCandidateBoundaryLocator(manifest){
  const reader=createMapManifestReader(manifest),world=manifest.world,revision=manifest.sourceRevision,manifestDigest=manifest.manifestDigest;
  const query={world,revision,manifestDigest},idx=reader.readMapManifest(query);
  const polygons=idx.shards.map(s=>{
    const g=reader.readMapShard({...query,shardId:s.shardId,digest:s.digest}).boundary;
    const parts=g.type==='Polygon'?[g.coordinates]:g.coordinates;
    const points=parts.flat(2),bb=[Math.min(...points.map(x=>x[0])),Math.min(...points.map(x=>x[1])),Math.max(...points.map(x=>x[0])),Math.max(...points.map(x=>x[1]))];
    return {districtId:s.districtId,parts,bb};
  });
  function locatePoint(point) {
    if(!finitePoint(point))return {status:'invalid-point',districtId:null};
    const p=point.map(x=>x/pixelsPerKm),hits=[];
    for(const g of polygons){
      const [a,b,u,v]=g.bb;
      if(p[0]<a-1e-9||p[0]>u+1e-9||p[1]<b-1e-9||p[1]>v+1e-9)continue;
      const s=pointParts(g.parts,p);
      if(s===0)return {status:'on-administrative-boundary',districtId:null};
      if(s===1)hits.push(g.districtId);
    }
    return hits.length===1?{status:'unique-candidate-district',districtId:hits[0]}:
      {status:hits.length?'ambiguous-candidate-district':'outside-candidate-district',districtId:null};
  }
  return Object.freeze({
    world,revision,manifestDigest,
    locatePoint,
    checkStopBox({entrance,stopBox,declaredDistricts}={}) {
      if(!finitePoint(entrance)||!Array.isArray(stopBox)||stopBox.length!==4||!stopBox.every(Number.isFinite)||
        stopBox[2]<=0||stopBox[3]<=0||!Array.isArray(declaredDistricts)||!declaredDistricts.length||
        new Set(declaredDistricts).size!==declaredDistricts.length)
        return {status:'invalid-input',districtIds:[],sampledGeometryVerified:false,activationEligible:false};
      const [x,y,w,h]=stopBox,points=[entrance,[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x+w/2,y+h/2]];
      const samples=points.map(locatePoint);
      const districtIds=[...new Set(samples.flatMap(s=>s.districtId?[s.districtId]:[]))].sort();
      const sampledGeometryVerified=samples.every(s=>s.status==='unique-candidate-district'&&declaredDistricts.includes(s.districtId))&&
        districtIds.length===declaredDistricts.length;
      // This is entrance/box corner + centre evidence only. Holes, full
      // polygon edge intersection, obstruction, routes and rights are not
      // proven by sampled points; remain separate checks.
      return {status:sampledGeometryVerified?'sampled-points-consistent':'candidate-membership-unverified',
        districtIds,samples,sampledGeometryVerified,fullFootprintVerified:false,activationEligible:false};
    }
  });
}
