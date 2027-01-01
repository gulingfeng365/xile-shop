// Source-only national school campus land/corridor screen; no map revision,
// formal placement, title, enrollment or game environment. All old cells
// and permanent doors remain reserved; relocation is an advisory candidate.
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {national,metre,across,deep,streetRow} from '../../../site/city2d-grid.js';
import {streetX,streetY,streetRect,sideSetback,verge,overlaps} from '../../../site/city2d-rebuild-block.js';
import {readBlock} from '../../../site/city2d-rebuild-district.js';
import {landIndex,siteConstraints,touches} from './land.mjs';
import {nationalIndex} from './build.mjs';
import {hash} from './artifact.mjs';
import {schoolCampusCandidate} from './school-campus-native-candidate.mjs';
import {inspectSchoolCampusGeometry,openVerifiedSchoolBoundaryContext} from './school-campus-site-review.mjs';
const root=fileURLToPath(new URL('../../../',import.meta.url)),sourceRef='c8fab364ad3578ce7b1b39015c719ab1da1a7d11',
 geometryRef='97e0a46f544e01a3cdbb9106f3299f390490be00';
const sourceBlobs={'settlement-footprints.geojson':'10628fc45ebef2d35dac4aad3273f022d12dbb3a','settlements.json':'5809312bd9ca55ca561f0facb8d10084518b647f','land-cells.json':'f429a93e0b5109a421140a26fb83d3edc9f26b8f'};
const types=new Set(['school','primary-school','lower-secondary-school','upper-secondary-school']);
const check=(ok,error)=>{if(!ok)throw Error(error);};
const git=(args,opts={})=>execFileSync('git',args,{cwd:root,maxBuffer:128*1024*1024,...opts});
function world(name){
 const ref=sourceRef+':design/world/'+name;
 if(sourceBlobs[name])check(git(['rev-parse',ref],{encoding:'utf8'}).trim()===sourceBlobs[name],'original land blob mismatch '+name);
 return JSON.parse(git(['show',ref]));
}
const immutableBoundary={actualLandRights:null,actualPublicRoadConnection:null,actualCampusAccess:null,actualTitleAndLeases:null,actualOperatingCapacity:null,formalWriteAuthorized:false,mayActivate:false};
const target=s=>s?.kind==='service'&&types.has(s.type);
const key=(p,r)=>p.id+':'+r[7]+':'+r[0]+','+r[1];
const point=q=>Array.isArray(q)&&q.length===2&&q.every(Number.isFinite);
const rect=q=>Array.isArray(q)&&q.length===4&&q.every(Number.isFinite)&&q[2]>=0&&q[3]>=0;
function cells([i,j,nx,ny]){const a=[];for(let y=j;y<j+ny;y++)for(let x=i;x<i+nx;x++)a.push(y*across+x);return a;}
const valid=([i,j,nx,ny])=>[i,j,nx,ny].every(Number.isSafeInteger)&&i>0&&j>0&&nx>0&&ny>0&&nx<=12&&ny<=12&&i+nx<across-1&&j+ny<deep-1;
function rowAt(y){let j=streetRow(y);while(streetY(j)>y)j--;while(streetY(j+1)<=y)j++;return j;}
function gridCover([x,y,w,h]){
 const i=Math.floor((x-420)/840),j=rowAt(y);
 return [i,j,Math.max(1,Math.ceil((x+w-streetX(i))/840)),Math.max(1,rowAt(y+h)+1-j)];
}
export function buildSignedSchoolSurfaceBarrierIndex(shard){
 const entries=[];let secondaryExitCount=0;
 function addRect(q,source){if(rect(q))entries.push({source,rect:q});}
 function addPath(q,source,pad=8){if(Array.isArray(q)&&q.length>1&&q.every(point))for(let i=1;i<q.length;i++)entries.push({source,segment:[q[i-1],q[i]],pad});}
 function addEdge(q,source){if(Array.isArray(q)&&q.length===3&&q.every(Number.isSafeInteger)&&[0,1].includes(q[2]))addPath([[streetX(q[0]),streetY(q[1])],[streetX(q[0]+1-q[2]),streetY(q[1]+q[2])]],source,verge);}
 for(const [i,q] of (shard.footways?.roads??[]).entries())addEdge(q,'footways/roads/'+i);
 for(const [i,q] of (shard.footways?.bridges??[]).entries())addEdge(q.edge,'footways/bridges/'+i);
 // metro-plan.mjs connections() retains actual authored surface external
 // last-mile street edges, not an underground railway segment.
 for(const [i,q] of (shard.metro?.links??[]).entries())addEdge(q,'metro/links/'+i);
 for(const [i,q] of (shard.passages??[]).entries()){for(const [j,e] of (q.ends??[]).entries()){addRect(e.rect,'passages/'+i+'/ends/'+j);if(point(e.point)&&point(e.shaft))addPath([e.point,e.shaft],'passages/'+i+'/ends/'+j);}}
 function station(q,source){addRect(q.rect,source+'/rect');addPath(q.access,source+'/access');for(const [i,a] of (q.anchors??[]).entries())addPath(a.path,source+'/anchors/'+i);
  if(q.exits!=null)check(Array.isArray(q.exits),'malformed signed secondary exits '+source);
  for(const [i,e] of (q.exits??[]).entries()){
   const path=source+'/exits/'+i;check(rect(e?.rect)&&e.rect[2]>0&&e.rect[3]>0&&point(e.point)&&point(e.shaft)&&Array.isArray(e.access)&&e.access.length>=2&&e.access.every(point),'malformed signed secondary exit '+path);
   secondaryExitCount++;addRect(e.rect,path+'/rect');addRect([e.point[0]-8,e.point[1]-8,16,16],path+'/point');addRect([e.shaft[0]-8,e.shaft[1]-8,16,16],path+'/shaft');addPath([e.point,e.shaft],path+'/surfaceApproach');addPath(e.access,path+'/access');
  }
 }
 for(const [i,q] of (shard.metro?.terminals??[]).entries())station(q,'metro/terminals/'+i);
 for(const [i,l] of (shard.metro?.lines??[]).entries())for(const [j,q] of (l.stations??[]).entries())station(q,'metro/lines/'+i+'/stations/'+j);
 for(const [i,q] of (shard.metro?.city?.stations??[]).entries())station(q,'metro/city/stations/'+i);
 const hitFrom=(q,rows)=>rows.find(e=>e.rect?overlaps(e.rect,q,.0001):touches(e.segment[0],e.segment[1],q[0]-e.pad,q[1]-e.pad,q[0]+q[2]+e.pad,q[1]+q[3]+e.pad))?.source??null;
 const secondary=entries.filter(e=>e.source.includes('/exits/'));
 return {hit:q=>hitFrom(q,entries),secondaryHit:q=>hitFrom(q,secondary),entries:entries.length,secondaryExitCount};
}
function shifted(r,delta){return [r[0]+delta[0],r[1]+delta[1],r[2],r[3]];}
function inside(a,b){return a[0]>=b[0]&&a[1]>=b[1]&&a[0]+a[2]<=b[0]+b[2]&&a[1]+a[3]<=b[1]+b[3];}
function* ring(i,j,nx,ny,maxRadius){
 for(let r=0;r<=maxRadius;r++)
 for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++)if(Math.max(Math.abs(dx),Math.abs(dy))===r)yield [i+dx,j+dy,nx,ny];
}
export function reviewNationalSchoolLand({parentRoot=join(root,'development/map-versioning/rebuild/rail-map'),districtIds=null,searchRadiusCells=12,progress=null}={}){
 check(national&&metre===24&&Number.isSafeInteger(searchRadiusCells)&&searchRadiusCells>=0&&searchRadiusCells<=32,'invalid static national school land review scope');
 for(const file of ['school-campus-native-candidate.mjs','school-campus-site-review.mjs']){
  const path='development/map-versioning/rebuild/'+file;
  check(readFileSync(join(root,path)).equals(git(['show',geometryRef+':'+path])),'reviewed school geometry differs '+file);
 }
 const boundaryContext=openVerifiedSchoolBoundaryContext(parentRoot),parent=boundaryContext.artifact,m=parent.manifest,{base}=nationalIndex(),regions=world('regions.json'),hydro=world('hydrology.json'),transport=world('transport-network.json');
 check(m.sourceRevision===base.sourceRevision&&m.sourceManifestDigest===base.manifestDigest&&m.sourceGeometryVersion===base.sourceGeometryVersion&&m.seams===base.seams.length&&m.waterDigest===hash(hydro)&&m.transportDigest===hash(transport),'original map boundary/land/transport input differs');
 const footprints=Object.groupBy(world('settlement-footprints.geojson').features,f=>f.properties.districtId),landCells=Object.groupBy(world('land-cells.json'),r=>r[0]),settlements=Object.groupBy(world('settlements.json'),r=>r.districtId),constraints=siteConstraints(hydro,transport);
 const ids=districtIds??m.districts.map(r=>r.id),districts=[];let observed=0,seats=0;
 check(Array.isArray(ids)&&ids.length&&ids.length<=296&&new Set(ids).size===ids.length&&ids.every(id=>m.districts.some(r=>r.id===id)),'invalid district selection');
 for(const id of ids){
  const shard=parent.district(id),ref=m.districts.find(r=>r.id===id),region=regions.find(r=>r.id===id),boundary=base.shards.find(r=>r.districtId===id);
  check(region&&boundary&&boundary.digest===ref.adminDigest&&Array.isArray(footprints[id])&&Array.isArray(landCells[id])&&Array.isArray(settlements[id]),'missing original district data');
  const byId=new Map(settlements[id].map(q=>[q.id,q])),footById=new Map(footprints[id].map(q=>[q.id,q]));
  check(byId.size===settlements[id].length&&footById.size===footprints[id].length&&byId.size===footById.size,'duplicate/missing original settlement geometry');
  for(const p of shard.places){const q=byId.get(p.id),f=footById.get(p.id);check(q&&f&&q.districtId===id&&q.cityId===shard.city&&q.name===p.name&&q.kind===p.kind&&f.properties?.districtId===id&&f.properties?.id===p.id&&Math.abs(q.areaKm2-f.properties.areaKm2)<.00001,'signed school district/place mismatch');}
  const land=landIndex({boundary:boundary.payload.boundary,footprints:footprints[id],landCells:landCells[id],constraints,expansionKm2:region.constructionKm2.expansion}),districtSurface=boundaryContext.surfaceFor(id),signed=buildSignedSchoolSurfaceBarrierIndex(shard),view=boundaryContext.districtFor(id).view,occupied=new Map(),rows=[];
  function reserve(q,owner){for(const k of cells(q)){check(!occupied.has(k)||occupied.get(k)===owner,'overlapping old/proposed site');occupied.set(k,owner);}}
  for(const p of shard.places)for(const r of p.blocks)reserve(r,key(p,r));
  for(const p of shard.places)for(const r of p.blocks){
   if(![...r[5],...r[6]].some(c=>target(shard.specs[c<0?shard.legacy[-c-1]?.[1]:c])))continue;
   const block=readBlock(shard,p,r),owner=key(p,r),shape=land.shapes.get(p.id);
   check(shape,'missing original school settlement shape');
   for(const l of block.lots){if(!target(l.spec))continue;observed++;seats+=l.spec.capacity.amount;
    let candidate;try{candidate=schoolCampusCandidate(l);}catch(e){rows.push({sourceId:l.id,state:'blocked-original-school-geometry',reason:String(e?.message??e),sourceSeats:l.spec.capacity.amount,...immutableBoundary});continue;}
    const envelope=candidate.campus.worldEnvelopeProposal,q=gridCover(envelope),geometry=inspectSchoolCampusGeometry(view,candidate,districtSurface),oldSite={physical:geometry.state,withinOriginalSettlement:shape.contains(envelope),withinOriginalDistrict:districtSurface.contains(envelope),noOtherSignedBlock:valid(q)&&cells(q).every(c=>!occupied.has(c)||occupied.get(c)===owner),originalLandConstraint:valid(q)&&land.eligible(shape,...q),signedSurfaceConflict:signed.hit(envelope)};
    const dependencySources=[];const match=v=>typeof v==='string'?(v===l.id||v===p.id||(v.includes(':')&&v.split(':')[0]===l.id)):v&&typeof v==='object'?Object.values(v).some(match):false;
    for(const [section,list] of Object.entries({'footways/pairs':shard.footways?.pairs,'footways/transfers':shard.footways?.transfers,passages:shard.passages,'shopping/routes':shard.shopping?.routes,'shopping/doors':shard.shopping?.doors,'shopping/walks':shard.shopping?.walks,'metro/regional':shard.metro?.regional,'metro/access':shard.metro?.access,'metro/city/stations':shard.metro?.city?.stations,'metro/lines':shard.metro?.lines,'metro/terminals':shard.metro?.terminals}))for(const [n,item] of (list??[]).entries())if(match(item))dependencySources.push(section+'/'+n);
    const row={sourceId:l.id,settlement:p.id,localSignedDependencyLocators:dependencySources,completeNationwideDependencyProof:false,sourceType:l.spec.type,sourceSeats:l.spec.capacity.amount,oldBlock:r.slice(0,5),oldFootprint:l.rect,oldPoint:l.point,existingProposalEnvelope:envelope,oldSite,...immutableBoundary};
    if(geometry.state==='pending-native-land-and-road-authority'&&oldSite.withinOriginalSettlement&&oldSite.withinOriginalDistrict&&oldSite.noOtherSignedBlock&&oldSite.originalLandConstraint&&!oldSite.signedSurfaceConflict){reserve(q,owner);rows.push({...row,state:'retained-location-geometry-candidate'});continue;}
    // Whole-campus nearest bounded proposal retains original school identity
    // only as an explicit old->new mapping. Native block records remain
    // limited to <=4 x 4; multi-block construction owner MUST plan roads.
    const [x,y,w,h]=envelope,nx=Math.ceil((w+2*sideSetback)/840),ny=Math.ceil((h+2*sideSetback+160)/720);
    const i=Math.floor((x+w/2-nx*420-420)/840),j=rowAt(y+h/2-ny*360);
    let selected=null,searched=0,oldOccupied=0,protectedBarrier=0;
    if(searchRadiusCells>0)for(const q of ring(i,j,nx,ny,searchRadiusCells)){
     searched++;if(!valid(q)||cells(q).some(c=>occupied.has(c))){oldOccupied++;continue;}
     const bounds=streetRect(...q);
     if(!land.eligible(shape,...q))continue;
     if(signed.hit(bounds)){protectedBarrier++;continue;}
     const delta=[bounds[0]+sideSetback-x,bounds[1]+sideSetback-y],newEnvelope=shifted(envelope,delta);
     if(!inside(newEnvelope,bounds)||!shape.contains(newEnvelope)||!districtSurface.contains(newEnvelope))continue;
     selected={q,bounds,delta,newEnvelope,proposedTeachingFootprint:shifted(l.rect,delta),proposedTeachingPoint:[l.point[0]+delta[0],l.point[1]+delta[1]]};break;
    }
    if(selected){reserve(selected.q,'school-proposal:'+l.id);rows.push({...row,state:'whole-campus-relocation-geometric-candidate',searched,oldOccupied,protectedBarrier,candidate:selected,requiresMultiBlockOwner:selected.q[2]>4||selected.q[3]>4,required:['actual legal land, parcel and school rights owner','new exact school teaching ID/door/asset/save mapping preserving old school','native multi-block road and parking plus campus access','all signed and external traffic/footway/shopping/terminal dependencies and new map signature']});}
    else rows.push({...row,state:'campus-land-or-explicit-migration-required',searched,oldOccupied,protectedBarrier,boundedSearchRadiusCells:searchRadiusCells});
   }
  }
  const counts=Object.fromEntries(Object.entries(Object.groupBy(rows,r=>r.state)).map(([k,v])=>[k,v.length]));
  districts.push({district:id,sourceDigest:ref.digest,signedBarrierCount:signed.entries,secondaryExitCount:signed.secondaryExitCount,counts,rows});progress?.({district:id,counts});
 }
 if(districtIds===null)check(districts.length===296&&observed===5214&&seats===4431900&&seats===m.summary.services.schoolSeats&&districts.reduce((n,d)=>n+d.secondaryExitCount,0)===779,'national school or secondary-exit count mismatch');
 return {scope:'national-signed-school-campus-land-preflight-v1',pin:parent.pin,sourceLandGitRef:sourceRef,sourceLandBlobs:sourceBlobs,geometryGitRef:geometryRef,administrativeEvidence:boundaryContext.administrativeEvidence,searchRadiusCells,districts,observed,seats,...immutableBoundary};
}
