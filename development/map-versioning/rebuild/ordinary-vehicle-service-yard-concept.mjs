// Fictional civilian vehicle service-yard planning only. No live fuel, transaction,
// facility engineering, title, driving permission, production map or game execution.
import {readFileSync} from 'node:fs';import{join}from'node:path';import{createHash}from'node:crypto';import{gunzipSync}from'node:zlib';
import{national,metre,across,deep}from'../../../site/city2d-grid.js';
import{streetRect,sideSetback,overlaps}from'../../../site/city2d-rebuild-block.js';
import{openDistrict}from'../../../site/city2d-rebuild-district.js';
import{landIndex,siteConstraints,surface}from'./land.mjs';import{nationalIndex}from'./build.mjs';import{readArtifact,hash}from'./artifact.mjs';import{protectedLand}from'./air/airfield-land.mjs';
import{root,pin,check,world,grow,cells,barrierIndex,verifyNativeSource}from'./station-protected-institution-site-review.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export const protectionPin='7da92dd075d82bdbf0eb288d3b19117ef9b489382dacfe1bc76795cb8f990314';
export const protectionInputs=Object.freeze([
  {
    "key": "protect",
    "path": "development/map-versioning/rebuild/review/evidence/civic-compact-annex-site-94-v1/protection-index.json.gzip.b64",
    "ref": "cf21ba33f0a1dd4972aa2ec4c27fb2f3f0afdc7a",
    "rawSHA": "8f54f200aad675e8f9b597e82cabe346b7190c6d6b22ed0ad07a50e2e81a8013",
    "decodedSHA": "80e52b73d75ce74816d0c015ecf813b5f788f006f1ebcec51a05d19ef50b69a4",
    "globalCount": 13237,
    "selectedCount": 135
  },
  {
    "key": "civicPilot",
    "path": "development/map-versioning/rebuild/review/evidence/civic-compact-annex-site-94-v1/pilot.json.gzip.b64",
    "ref": "cf21ba33f0a1dd4972aa2ec4c27fb2f3f0afdc7a",
    "rawSHA": "a6972d5770ff71d06ac9a5564373c15285509cd85182ebaef5160d35f98f8eca",
    "decodedSHA": "7b13b629742b742a5b0fafbd430eaff829ebf0b97b467cf235e63152e371771f",
    "globalCount": 4,
    "selectedCount": 2
  },
  {
    "key": "civicRemaining",
    "path": "development/map-versioning/rebuild/review/evidence/civic-compact-annex-site-94-v1/remaining.json.gzip.b64",
    "ref": "cf21ba33f0a1dd4972aa2ec4c27fb2f3f0afdc7a",
    "rawSHA": "64d2321d7c99c01f7c709b4e07d08b33164b39d3487daec3fc2d20e036884506",
    "decodedSHA": "3974df38a59903dd66cf63a826a136c8696da8aa5161e5a0d0d48d4c4dbace66",
    "globalCount": 90,
    "selectedCount": 0
  },
  {
    "key": "civicSix",
    "path": "development/map-versioning/rebuild/review/evidence/civic-six-school-path-repair-v1/six-replacement-proposals.json.gzip.b64",
    "ref": "2cd38bd197db11695559804865eb8dc97416b61b",
    "rawSHA": "ca7d9449b86a1779f040bf301c835ad4ce0bfc48f4ea243ffaf397e9b204e121",
    "decodedSHA": "184e62fdf387e11fdc273fbff80daddac1512086b0fc4b331d0547606aae58df",
    "globalCount": 6,
    "selectedCount": 0
  },
  {
    "key": "latestSchool1532",
    "path": "development/map-versioning/rebuild/evidence/school-multiparcel-v74-priority-national-summary.json",
    "ref": "71378114318ef05daed92cfdc91370585f9b8630",
    "rawSHA": "d85bb5ed268b59cb4f56576e8fa19c7f9eecf7b9ca67b47c637759d9e794b270",
    "globalCount": 1532,
    "selectedCount": 12
  }
]);
const bounds=[10400,10400,10800,10900],district='YD-XL-02-D01';
const qvalid=q=>Array.isArray(q)&&q.length===4&&q.every(Number.isSafeInteger)&&q[2]>0&&q[3]>0;
const qid=r=>r.district+'/'+r.q.join(','),qfilter=r=>qvalid(r.q)&&(r.district===district||(r.q[0]<bounds[2]&&r.q[0]+r.q[2]>bounds[0]&&r.q[1]<bounds[3]&&r.q[1]+r.q[3]>bounds[1]));
export function verifyFuelServiceProjection(rawInputs,projectionRaw){
 if(typeof projectionRaw!=='string'||sha(projectionRaw)!==protectionPin)throw Error('exact local protection projection required');
 const expected=JSON.parse(projectionRaw),all=[],external=[];
 for(const p of protectionInputs){const raw=rawInputs[p.key];check(typeof raw==='string'&&sha(raw)===p.rawSHA,'original protection raw mismatch '+p.key);
  let rows,value;
  if(p.key==='latestSchool1532'){value=JSON.parse(raw);rows=value.rows;check(rows.length===1532,'school source count');}
  else{const bytes=gunzipSync(Buffer.from(raw.trim(),'base64'));check(sha(bytes)===p.decodedSHA,'original compressed protection mismatch');value=JSON.parse(bytes.toString('utf8'));rows=p.key==='protect'?value.rows:value.rows.filter(r=>r.proposal).map(r=>({district:r.district,q:r.proposal.q}));if(p.key==='protect')external.push(...value.worldRects)}
  check(rows.length===p.globalCount&&rows.every(r=>qvalid(r.q)),'protection source incomplete');
  const selected=rows.filter(qfilter).map(r=>({district:r.district,q:r.q,source:p.key}));check(selected.length===p.selectedCount,'local projection count differs');all.push(...selected);
 }
 const unique=[...new Map(all.map(r=>[qid(r),r])).values()];
 check(eq(expected.rows,unique)&&eq(expected.worldRects,external)&&eq(expected.bounds,bounds)&&expected.rows.length===137&&expected.mayActivate===false,'local projection omitted source reservation');
 return expected;
}
const edgeKey=e=>e.join(':'),inside=(a,b)=>a[0]>=b[0]&&a[1]>=b[1]&&a[0]+a[2]<=b[0]+b[2]&&a[1]+a[3]<=b[1]+b[3];
function boundaryEdges(q){const [i,j,w,h]=q,a=[];for(let x=i;x<i+w;x++)a.push([x,j,0],[x,j+h,0]);for(let y=j;y<j+h;y++)a.push([i,y,1],[i+w,y,1]);return a;}
function yard(q,env){const [x,y,w,h]=env,m=sideSetback,b=[x+m,y+m,w-m*2,h-m*2],horizontal=q[2]===2,z=horizontal?b[3]:b[2],l=horizontal?b[2]:b[3];
 // Abstract in-game parking/service layout, not fueling equipment or site approval.
 if(z<(6+5.5)*metre||l<15*metre)return null;
 const lane=horizontal?[b[0],b[1]+(z-6*metre)/2,b[2],6*metre]:[b[0]+(z-6*metre)/2,b[1],6*metre,b[3]];
 const A=horizontal?[b[0]+metre*4,lane[1]+lane[3],2.5*metre,5.5*metre]:[lane[0]+lane[2],b[1]+4*metre,5.5*metre,2.5*metre];
 const B=horizontal?[b[0]+metre*8,lane[1]+lane[3],2.5*metre,5.5*metre]:[lane[0]+lane[2],b[1]+8*metre,5.5*metre,2.5*metre];
 if(![lane,A,B].every(r=>inside(r,b))||overlaps(lane,A,0)||overlaps(lane,B,0)||overlaps(A,B,0))return null;
 return {innerEnvelope:b,conceptualCirculation:lane,abstractServiceBays:[A,B],preservesExistingStreetVerge:m,sourceGeometryOnly:true};
}
export function inspectSingleVehicleServiceYardConcept({parentRoot=join(root,'development/map-versioning/rebuild/rail-map'),projectionRaw,rawInputs,sourceRoot=root}={}){
 check(national&&metre===24&&sourceRoot===root,'require exact original national source');
 verifyNativeSource(root);check(typeof projectionRaw==='string'&&sha(projectionRaw)===protectionPin,'protection projection hash');
 const protect=verifyFuelServiceProjection(rawInputs,projectionRaw);check(protect.district===district&&eq(protect.bounds,bounds)&&protect.rows.length===137&&protect.worldRects.length===4&&protect.mayActivate===false,'projection scope');
 const parent=readArtifact(parentRoot,pin),manifest=parent.manifest,{base}=nationalIndex(),regions=world(sourceRoot,'regions.json'),hydro=world(sourceRoot,'hydrology.json'),transport=world(sourceRoot,'transport-network.json');
 check(manifest.sourceRevision===base.sourceRevision&&manifest.sourceManifestDigest===base.manifestDigest&&manifest.waterDigest===hash(hydro)&&manifest.transportDigest===hash(transport),'native world source differs');
 const ref=manifest.districts.find(d=>d.id===district),admin=base.shards.find(d=>d.districtId===district),region=regions.find(d=>d.id===district);
 check(ref&&admin&&region&&admin.digest===ref.adminDigest,'original signed district mismatch');
 const footprints=world(sourceRoot,'settlement-footprints.geojson').features.filter(f=>f.properties.districtId===district),landCells=world(sourceRoot,'land-cells.json').filter(r=>r[0]===district);
 const constraint=siteConstraints(hydro,transport),land=landIndex({boundary:admin.payload.boundary,footprints,landCells,constraints:constraint,expansionKm2:region.constructionKm2.expansion});
 const shard=parent.district(district),view=openDistrict(shard),occupied=new Set(),edges=new Map(),held=new Set();
 for(const place of shard.places)for(const r of place.blocks){for(const k of cells(r))occupied.add(k);for(const e of boundaryEdges(r))edges.set(edgeKey(e),{edge:e,sourceBlock:place.id+':'+r[7],source:'original signed block boundary'});}
 for(const [k,e]of (shard.footways?.roads??[]).entries())edges.set(edgeKey(e),{edge:e,source:'original signed footways/roads/'+k});
 for(const r of protect.rows)for(const k of cells(r.q))held.add(k);
 const anchors=shard.legacy.filter(r=>shard.specs[r[1]]?.type==='industrial-support'&&/机修厂/.test(String(r[2]))).map(r=>{const l=view.locate(r[0]),b=l&&view.at(...l.point);check(l&&b&&l.spec.type==='industrial-support','missing exact original service reference');return {id:l.id,point:l.point,settlementId:l.settlementId,parcel:l.parcel,footprint:l.rect,originalQ:[b.i,b.j,b.nx,b.ny]}});
 check(anchors.length===21,'original mechanic-source count');
 const districtSurface=surface(admin.payload.boundary),terrain=protectedLand(),radius=400,barrier=barrierIndex(parent,anchors.map(a=>grow([...a.point,0,0],radius*metre+840)),new Set(),new Set());
 const options=[],seen=new Set(),counts={sourceOptions:0,outsideBounds:0,originalOccupied:0,protectedQ:0,landRejected:0,signedSurfaceRejected:0,oppositeRoadUnavailable:0,abstractLayoutRejected:0};for(const a of anchors){const [ci,cj]=a.originalQ;for(let i=ci-15;i<=ci+15;i++)for(let j=cj-18;j<=cj+18;j++)for(const dim of [[2,1],[1,2]]){const q=[i,j,...dim],env=streetRect(...q),d=Math.hypot(env[0]+env[2]/2-a.point[0],env[1]+env[3]/2-a.point[1])/metre;if(d<=radius)options.push({a,q,env,d});}}
 options.sort((a,b)=>a.d-b.d||a.q[0]-b.q[0]||a.q[1]-b.q[1]||a.q[2]-b.q[2]||a.a.id.localeCompare(b.a.id));let proposal=null;
 for(const o of options){const{a,q,env,d}=o,key=a.settlementId+'/'+q.join(',');if(seen.has(key))continue;seen.add(key);counts.sourceOptions++;const [i,j,w,h]=q;
  if(i<bounds[0]||j<bounds[1]||i+w>bounds[2]||j+h>bounds[3]){counts.outsideBounds++;continue}
  const cs=cells(q);if(cs.some(k=>occupied.has(k))){counts.originalOccupied++;continue}if(cs.some(k=>held.has(k))){counts.protectedQ++;continue}
  const shape=land.shapes.get(a.settlementId);if(!shape||!land.eligible(shape,...q)||!districtSurface.contains(env)){counts.landRejected++;continue}
  if(barrier.hit(env)||protect.worldRects.some(r=>overlaps(r.rect,env))||!terrain.land(env)){counts.signedSurfaceRejected++;continue}
  const opposite=w===2?[[i,j,1],[i+w,j,1]]:[[i,j,0],[i,j+h,0]],roads=opposite.map(e=>edges.get(edgeKey(e)));
  if(!roads.every(Boolean)){counts.oppositeRoadUnavailable++;continue}
  const g=yard(q,env);if(!g){counts.abstractLayoutRejected++;continue}
  proposal={q,worldEnvelope:env,referenceOriginalMechanic:a,proposedServiceUse:'ordinary civilian vehicle energy service concept only',sameSettlementOriginalPlanningEligible:true,straightLineReferenceM:d,oppositeOriginalRoadBoundaryRefs:roads,abstractLayout:g,originalSitesUnchanged:true,actualRoadCutPermission:null,actualVehicleRoute:null,actualServiceUseApproval:null,actualLandRights:null,actualFuelVendor:null,actualStock:null,actualGameFuelPrice:null,actualTransaction:null,mayActivate:false};break;
 }
 return {sourcePin:pin,district,sourceDigest:ref.digest,sourceAnchorCount:anchors.length,studyRadiusM:radius,protectedLocalQ:137,counts,proposal,reason:proposal?null:'No candidate satisfying exact original land, strong signed protection, dual original road boundary and abstract yard shape',formalWriteAuthorized:false,actualBusinessAuthority:null,sourceOnly:true,mayActivate:false};
}
