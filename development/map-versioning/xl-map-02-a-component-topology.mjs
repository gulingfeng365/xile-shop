// Shared candidate-only rectilinear component geometry owner. The original
// A locator/manifest is the source; components are not cadastral parcels and
// their adjacency never proves B transport access or formal topology rights.
import {createHash} from 'node:crypto';
import {createMapManifestReader} from './xl-map-02-a-manifest.mjs';
import {createCandidateBoundaryLocator} from './xl-map-02-a-boundary.mjs';
import {pixelsPerKm,metre} from '../../site/city2d-grid.js';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$/.test(x);
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const rectangle=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&r[2]>0&&r[3]>0;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const sorted=xs=>[...new Set(xs)].sort();
const fail=m=>{throw Error(m)};
const eps=1e-9,roundoff=1e-12,worldEps=1e-6;
const kmBox=([x,y,w,h])=>[x/pixelsPerKm,y/pixelsPerKm,(x+w)/pixelsPerKm,(y+h)/pixelsPerKm];
const canonical=(a,b)=>a[0]<b[0]||a[0]===b[0]&&a[1]<=b[1]?[a,b]:[b,a];
const segmentKey=(a,b)=>JSON.stringify(canonical(a,b));
const intersectRect=(a,b)=>[Math.max(a[0],b[0]),Math.max(a[1],b[1]),Math.min(a[0]+a[2],b[0]+b[2])-Math.max(a[0],b[0]),Math.min(a[1]+a[3],b[1]+b[3])-Math.max(a[1],b[1])];
const area=r=>r[2]*r[3]/(metre*metre);
const contains=(r,p)=>p[0]>=r[0]&&p[0]<=r[0]+r[2]&&p[1]>=r[1]&&p[1]<=r[1]+r[3];
function clipSegment(a,b,box){
 let lo=0,hi=1;for(let k=0;k<2;k++){
   const d=b[k]-a[k];if(d===0){if(a[k]<box[k]||a[k]>box[k+2])return null;continue}
   const x=(box[k]-a[k])/d,y=(box[k+2]-a[k])/d;lo=Math.max(lo,Math.min(x,y));hi=Math.min(hi,Math.max(x,y));if(lo>hi)return null;
 }
 return [a.map((v,k)=>v+(b[k]-v)*lo),a.map((v,k)=>v+(b[k]-v)*hi)];
}
const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
function intersectionX(a,b,c,d){
 const r=[b[0]-a[0],b[1]-a[1]],s=[d[0]-c[0],d[1]-c[1]],q=[c[0]-a[0],c[1]-a[1]],den=cross(r,s);
 if(Math.abs(den)<1e-16)return null; // parallel/collinear endpoints already critical
 const t=cross(q,s)/den,u=cross(q,r)/den;
 return t>=0&&t<=1&&u>=0&&u<=1?a[0]+t*r[0]:null;
}
function critical(values){
 const out=[];for(const x of values.sort((a,b)=>a-b)){if(!Number.isFinite(x))fail('Non-finite arrangement coordinate');if(!out.length||x-out.at(-1)>roundoff)out.push(x)}
 return out;
}
function touchEdge(a,b){
 const ax=a[0]+a[2],ay=a[1]+a[3],bx=b[0]+b[2],by=b[1]+b[3];
 const y0=Math.max(a[1],b[1]),y1=Math.min(ay,by),x0=Math.max(a[0],b[0]),x1=Math.min(ax,bx);
 if(y1-y0>worldEps&&(ax===b[0]||bx===a[0]))return {axis:'x',coordinateWorld:ax===b[0]?ax:bx,fromWorld:y0,toWorld:y1,lengthM:(y1-y0)/metre};
 if(x1-x0>worldEps&&(ay===b[1]||by===a[1]))return {axis:'y',coordinateWorld:ay===b[1]?ay:by,fromWorld:x0,toWorld:x1,lengthM:(x1-x0)/metre};
 return null;
}
export function createCandidateComponentTopology(manifest){
 const locator=createCandidateBoundaryLocator(manifest),reader=createMapManifestReader(manifest),pin={world:manifest.world,revision:manifest.sourceRevision,manifestDigest:manifest.manifestDigest},
  index=reader.readMapManifest(pin),districts=new Map(index.shards.map(s=>[s.districtId,s])),segments=new Map(),seams=new Map();
 for(const s of manifest.seams)for(const [i,[a,b]] of s.segments.entries()){
   const k=segmentKey(a,b);if(seams.has(k))fail('Repeated exact source seam segment');
   seams.set(k,{seamId:s.seamId,revision:s.revision,segmentIndex:i,districtIds:s.districtIds,segment:[a,b]});
 }
 for(const s of index.shards){
   const g=reader.readMapShard({...pin,shardId:s.shardId,digest:s.digest}).boundary,parts=g.type==='Polygon'?[g.coordinates]:g.coordinates;
   for(const p of parts)for(const ring of p)for(let i=1;i<ring.length;i++){
     const [a,b]=canonical(ring[i-1],ring[i]),k=segmentKey(a,b),entry=segments.get(k)??{a,b,owners:new Set(),seam:seams.get(k)};
     entry.owners.add(s.districtId);segments.set(k,entry);
   }
 }
 for(const [k,s] of seams){const e=segments.get(k);if(!e||!same(sorted(e.owners),sorted(s.districtIds)))fail('Source seam owners mismatch')}
 function coverage(rect,declared){
   const basic=locator.checkRectangle({rectangle:rect,declaredDistricts:declared});
   if(!same(sorted(basic.districtIds??[]),declared)||!basic.areaSumMatchesRectangle)fail('Component area/declaration not verified');
   if(basic.strictContainmentVerified)return {...basic,openCellCoverageVerified:true,coverageKind:'strict-source-district-containment',openCells:1,verifiedSeams:[],dependencyDistrictIds:declared};
   // Arrangement proof: all source polygon edges in the rectangle must be
   // exact shared source seams. Partition at every clipped endpoint and
   // crossing x. In each open slab the y-edge order is constant; testing
   // each open cell using the original locator detects overlap or holes.
   const box=kmBox(rect),relevant=[];
   for(const s of segments.values()){
     if(Math.max(s.a[0],s.b[0])<box[0]-eps||Math.min(s.a[0],s.b[0])>box[2]+eps||Math.max(s.a[1],s.b[1])<box[1]-eps||Math.min(s.a[1],s.b[1])>box[3]+eps)continue;
     const clipped=clipSegment(s.a,s.b,box);if(!clipped)continue;
     if(!s.seam||!same(sorted(s.owners),sorted(s.seam.districtIds)))fail('Unshared/unknown administrative edge touches component');
     relevant.push({clipped,seam:s.seam});
   }
   if(!relevant.length||relevant.length>128)fail('Incomplete or excessive exact seam arrangement');
   const xs=[box[0],box[2],...relevant.flatMap(x=>x.clipped.map(p=>p[0]))];
   for(let i=0;i<relevant.length;i++)for(let j=i+1;j<relevant.length;j++){
      const x=intersectionX(...relevant[i].clipped,...relevant[j].clipped);if(x!==null)xs.push(x);
   }
   const cuts=critical(xs),seen=new Set(),used=new Map(),dependency=new Set(declared);let cells=0;
   for(const s of relevant){used.set(s.seam.seamId+':'+s.seam.segmentIndex,s.seam);for(const d of s.seam.districtIds)dependency.add(d)}
   for(let i=1;i<cuts.length;i++){
      const left=cuts[i-1],right=cuts[i];if(right-left<=eps)fail('Uncertain source arrangement x precision');
      const x=(left+right)/2,crossings=[];
      for(const s of relevant){
        const [a,b]=s.clipped;if(Math.abs(b[0]-a[0])<=roundoff||x<Math.min(a[0],b[0])||x>Math.max(a[0],b[0]))continue;
        const y=a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]);
        if(y>=box[1]-roundoff&&y<=box[3]+roundoff)crossings.push({y:Math.max(box[1],Math.min(box[3],y)),seam:s.seam});
      }
      const ys=critical([box[1],box[3],...crossings.map(s=>s.y)]);let prior=null;
      for(let j=1;j<ys.length;j++){
        const lo=ys[j-1],hi=ys[j];if(hi-lo<=eps)fail('Uncertain source arrangement y precision');
        const witness=locator.locatePoint([x*pixelsPerKm,(lo+hi)/2*pixelsPerKm]);
        if(witness.status!=='unique-candidate-district'||!declared.includes(witness.districtId))fail('Administrative component contains gap/overlap/undeclared district');
        if(prior!==null&&prior!==witness.districtId&&!crossings.some(s=>Math.abs(s.y-lo)<=roundoff&&s.seam.districtIds.includes(prior)&&s.seam.districtIds.includes(witness.districtId)))fail('Missing exact shared edge between source cells');
        prior=witness.districtId;seen.add(prior);cells++;
      }
   }
   if(!same(sorted(seen),declared)||!cells)fail('Incomplete source district partition witnesses');
   return {...basic,openCellCoverageVerified:true,coverageKind:'exact-source-shared-edge-open-cell-partition',
     openCells:cells,crossDistrictUnionVerified:declared.length>1,verifiedSeams:[...used.values()],dependencyDistrictIds:sorted(dependency),
     boundaryOwnershipDetermined:false,sourcePrecisionKm:eps};
 }
 return Object.freeze({pin:()=>({...pin}),checkComponents({components,declaredDistricts,connectivity='connected',originalEntrance=null,candidateEntrance=originalEntrance,
     originalFootprint=null,entrancePolicy='declared-district-only'}={}){
   try{
     if(!Array.isArray(components)||!components.length||components.length>128||!Array.isArray(declaredDistricts)||!declaredDistricts.length||
       !same(sorted(declaredDistricts),[...declaredDistricts].sort())||declaredDistricts.some(d=>!districts.has(d))||
       !['connected','independent'].includes(connectivity)||!['declared-district-only','outside-components'].includes(entrancePolicy)||
       originalEntrance!==null&&!point(originalEntrance)||candidateEntrance!==null&&!point(candidateEntrance)||originalFootprint!==null&&!rectangle(originalFootprint))fail('Invalid exact component input');
     const seen=new Set(),normalized=components.map(c=>{
       if(!c||!id(c.componentId)||!id(c.sourceObjectId)||seen.has(c.componentId)||!rectangle(c.rectangle)||!Array.isArray(c.declaredDistricts)||
         !c.declaredDistricts.length||new Set(c.declaredDistricts).size!==c.declaredDistricts.length||c.declaredDistricts.some(d=>!districts.has(d))||
         c.role!==undefined&&!['building','walkway','service','other'].includes(c.role))fail('Invalid source component declaration');
       seen.add(c.componentId);return {componentId:c.componentId,sourceObjectId:c.sourceObjectId,rectangle:[...c.rectangle],declaredDistricts:sorted(c.declaredDistricts),role:c.role??'building'};
     }).sort((a,b)=>a.componentId.localeCompare(b.componentId));
     const dependency=new Set(),evidence=[],adjacencies=[],links=new Map(normalized.map(c=>[c.componentId,new Set()])),shared=new Map();
     for(const c of normalized){
       const proof=coverage(c.rectangle,c.declaredDistricts);for(const d of proof.dependencyDistrictIds)dependency.add(d);
       for(const seam of proof.verifiedSeams)shared.set(seam.seamId+':'+seam.segmentIndex,seam);
       evidence.push({...c,rectangleAreaM2:area(c.rectangle),boundaryCoverage:proof});
     }
     for(let i=0;i<normalized.length;i++)for(let j=i+1;j<normalized.length;j++){
       const a=normalized[i],b=normalized[j],r=intersectRect(a.rectangle,b.rectangle);
       if(r[2]>0&&r[3]>0)fail('Component interiors overlap');
       const edge=touchEdge(a.rectangle,b.rectangle);if(edge){adjacencies.push({a:a.componentId,b:b.componentId,...edge});links.get(a.componentId).add(b.componentId);links.get(b.componentId).add(a.componentId)}
     }
     const reached=new Set(),queue=[normalized[0].componentId];
     while(queue.length){const id=queue.pop();if(reached.has(id))continue;reached.add(id);queue.push(...links.get(id))}
     const connected=reached.size===normalized.length;if(connectivity==='connected'&&!connected)fail('Original candidate components not edge connected');
     let originalFootprintPreserved=null;
     if(originalFootprint){
       const covered=normalized.reduce((sum,c)=>{const r=intersectRect(c.rectangle,originalFootprint);return sum+(r[2]>0&&r[3]>0?area(r):0)},0);
       originalFootprintPreserved=Math.abs(covered-area(originalFootprint))<=Math.max(1e-6,area(originalFootprint)*1e-9);
       if(!originalFootprintPreserved)fail('Original footprint not fully retained');
     }
     const originalDoorPreserved=originalEntrance===null?null:same(originalEntrance,candidateEntrance);
     if(originalDoorPreserved===false)fail('Original owner entrance moved');
     if(candidateEntrance!==null){
       const e=locator.locatePoint(candidateEntrance);
       if(e.status!=='unique-candidate-district')fail('Original/candidate entrance district unknown');
       dependency.add(e.districtId);
       if(entrancePolicy==='outside-components'&&normalized.some(c=>contains(c.rectangle,candidateEntrance)))fail('Original entrance covered by component');
     }
     const actualDistricts=sorted(dependency);if(!same(actualDistricts,sorted(declaredDistricts)))fail('Incomplete or extra component/shard dependency declaration');
     const core={pin,components:normalized,declaredDistricts:actualDistricts,connectivity,originalEntrance,candidateEntrance,originalFootprint,entrancePolicy};
     return {scope:'candidate-component-topology-geometry-evidence-v1',status:'candidate-components-geometry-verified',pin:{...pin},
       componentGeometryDigest:hash(core),candidateTopologyVerified:true,formalTopologyVerified:false,componentUnionConnected:connected,originalFootprintPreserved,originalDoorPreserved,
       originalEntranceStatus:originalEntrance===null?'not-supplied':'unchanged-unique-source-district',
       components:evidence,adjacencies,declaredDistricts:actualDistricts,shardDependencies:actualDistricts.map(d=>({districtId:d,shardDigest:districts.get(d).digest,geometryRevision:districts.get(d).geometryRevision})),
       crossDistrictSeamEvidence:[...shared.values()],componentAreaM2:normalized.reduce((sum,c)=>sum+area(c.rectangle),0),
       geometryCoverageOnly:true,actualLandRights:null,actualRoadAccess:null,activationEligible:false};
   }catch(e){return {scope:'candidate-component-topology-geometry-evidence-v1',status:'blocked',reason:String(e?.message??'Component geometry unavailable'),candidateTopologyVerified:false,formalTopologyVerified:false,activationEligible:false}}
 }});
}
