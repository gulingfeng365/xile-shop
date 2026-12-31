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
// Clip a ring against a convex axis-aligned rectangle. Signed shoelace
// translated to local coordinates avoids cancellation on large national
// positions. Used for diagnostic intersection area; no assumption that the
// clipped subject is a single connected polygon.
const epsilon=1e-9; // km; source frame
function clipRingToRectangle(r,box){
  let points=r.slice(0,-1);
  const cuts=[[0,box[0],1],[0,box[2],-1],[1,box[1],1],[1,box[3],-1]];
  for(const [axis,line,side] of cuts){
    const output=[];
    if(!points.length)return 0;
    let a=points.at(-1);
    for(const b of points){
      const ai=(a[axis]-line)*side>=0,bi=(b[axis]-line)*side>=0;
      if(ai!==bi){
        const t=(line-a[axis])/(b[axis]-a[axis]),cross=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
        cross[axis]=line;output.push(cross);
      }
      if(bi)output.push(b);
      a=b;
    }
    points=output;
  }
  if(points.length<3)return 0;
  let sum=0;const [ox,oy]=points[0];
  for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length];
    sum+=(a[0]-ox)*(b[1]-oy)-(b[0]-ox)*(a[1]-oy);
  }
  return Math.abs(sum/2);
}
function rectangleContact(a,b,box){
  // Liang-Barsky: a clipped interval includes tangent contact or an entire
  // district boundary (including a hole) inside the rectangle.
  let lo=0,hi=1;
  for(let axis=0;axis<2;axis++){
    const d=b[axis]-a[axis],min=box[axis]-epsilon,max=box[axis+2]+epsilon;
    if(d===0){if(a[axis]<min||a[axis]>max)return 'none';continue;}
    const t1=(min-a[axis])/d,t2=(max-a[axis])/d;
    lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2));
    if(lo>hi)return 'none';
  }
  const mid=a.map((v,i)=>v+(b[i]-v)*(lo+hi)/2);
  return mid[0]>box[0]+epsilon&&mid[0]<box[2]-epsilon&&mid[1]>box[1]+epsilon&&mid[1]<box[3]-epsilon?'interior':'touch';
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
    checkRectangle({rectangle,declaredDistricts}={}) {
      const invalid={status:'invalid-input',districtIds:[],strictContainmentVerified:false,activationEligible:false};
      if(!Array.isArray(rectangle)||rectangle.length!==4||!rectangle.every(Number.isFinite)||rectangle[2]<=0||rectangle[3]<=0||
        !Array.isArray(declaredDistricts)||!declaredDistricts.length||new Set(declaredDistricts).size!==declaredDistricts.length||
        declaredDistricts.some(id=>!polygons.some(g=>g.districtId===id)))return invalid;
      const [x,y,w,h]=rectangle,box=[x/pixelsPerKm,y/pixelsPerKm,(x+w)/pixelsPerKm,(y+h)/pixelsPerKm];
      if(!box.every(Number.isFinite)||box[2]<=box[0]||box[3]<=box[1])return invalid;
      const areaM2=w*h/(pixelsPerKm/1000)**2;
      if(!Number.isFinite(areaM2)||areaM2<=0)return invalid;
      const areaTolerance=Math.max(1e-6,areaM2*1e-9),shares=[],contacts=[];
      for(const g of polygons){
        const [a,b,u,v]=g.bb;
        if(u<box[0]-epsilon||a>box[2]+epsilon||v<box[1]-epsilon||b>box[3]+epsilon)continue;
        let km2=0,interior=0,touch=0;
        for(const part of g.parts){
          km2+=clipRingToRectangle(part[0],box)-part.slice(1).reduce((sum,r)=>sum+clipRingToRectangle(r,box),0);
          for(const ring of part)for(let i=1;i<ring.length;i++){
            const contact=rectangleContact(ring[i-1],ring[i],box);
            if(contact==='interior')interior++;else if(contact==='touch')touch++;
          }
        }
        const intersectionM2=km2*1e6;
        if(intersectionM2>areaTolerance)shares.push({districtId:g.districtId,intersectionM2});
        // Negative clipped area means malformed overlapping hole geometry;
        // do not treat it as verified zero or allow a containment result.
        else if(intersectionM2 < -areaTolerance)contacts.push({districtId:g.districtId,invalidIntersection:true,interior,touch});
        if(interior||touch)contacts.push({districtId:g.districtId,interior,touch});
      }
      const districtIds=shares.map(x=>x.districtId).sort();
      const total=shares.reduce((sum,x)=>sum+x.intersectionM2,0);
      const strictContainmentVerified=districtIds.length===1&&declaredDistricts.length===1&&districtIds[0]===declaredDistricts[0]&&
        contacts.length===0&&Math.abs(total-areaM2)<=areaTolerance;
      const declaredMatches=districtIds.length===declaredDistricts.length&&districtIds.every(x=>declaredDistricts.includes(x));
      return {status:strictContainmentVerified?'strictly-contained-rectangle':contacts.some(x=>x.invalidIntersection)?'invalid-intersection':
        !declaredMatches?'undeclared-or-missing-district':districtIds.length>1?'cross-district-rectangle':contacts.length?'boundary-contact-or-intrusion':'area-unverified',
        districtIds,shares,contacts,rectangleAreaM2:areaM2,intersectionSumM2:total,
        strictContainmentVerified,areaSumMatchesRectangle:Math.abs(total-areaM2)<=areaTolerance,
        // An area sum cannot certify cross-district union coverage or exclude
        // simultaneous overlap and gap; only strict one-district containment.
        crossDistrictUnionVerified:false,activationEligible:false};
    },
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
