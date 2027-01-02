// Static existing signed source: only 79 known current school-industrial overlaps.
import{readFileSync}from'node:fs';import{join}from'node:path';import{createHash}from'node:crypto';import{gunzipSync}from'node:zlib';
import{national,metre,across,deep}from'../../../site/city2d-grid.js';
import{streetRect,sideSetback,frontSetback,rearGap,pitch,layoutBlock,overlaps}from'../../../site/city2d-rebuild-block.js';
import{clip}from'../../../site/city2d-rebuild-physics.js';import{routeMetres}from'../../../site/city2d-map-contract.js';import{streetGround}from'../../../site/city2d-rebuild-ground.js';
import{landIndex,siteConstraints,surface}from'./land.mjs';import{nationalIndex}from'./build.mjs';import{hash}from'./artifact.mjs';import{protectedLand}from'./air/airfield-land.mjs';
import{retainedWorld,surveyTiles}from'./settlement-audit.mjs';import{schoolCampusCandidate}from'./school-campus-native-candidate.mjs';import{openVerifiedSchoolBoundaryContext}from'./school-campus-site-review.mjs';
import{root,pin,check,world,grow,cells,barrierIndex,verifyNativeSource}from'./station-protected-institution-site-review.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),same=eq,samePoint=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===2&&b.length===2&&a.every((v,i)=>Math.abs(v-b[i])<1e-6);
const inner=q=>{const[x,y,w,h]=streetRect(...q);return[x+sideSetback,y+sideSetback,w-2*sideSetback,h-2*sideSetback]},qkey=q=>q.join(',');
const qvalid=q=>Array.isArray(q)&&q.length===4&&q.every(Number.isSafeInteger)&&q[0]>0&&q[1]>0&&q[2]>0&&q[3]>0&&q[0]+q[2]<across-1&&q[1]+q[3]<deep-1;
const insidePoint=(p,r)=>p[0]>=r[0]&&p[0]<=r[0]+r[2]&&p[1]>=r[1]&&p[1]<=r[1]+r[3];
export const sourceRefs=Object.freeze([
  {
    "key": "overlap",
    "path": "development/map-versioning/rebuild/evidence/school-industrial-v74-current-overlap-v1.json",
    "ref": "e08eaa94a326528911dcd1cbe32365f28ffa34b9",
    "blob": "c81dcc9e47aa7ff5b4d82af55d4cc3caf095468a"
  },
  {
    "key": "school",
    "path": "development/map-versioning/rebuild/evidence/school-multiparcel-v74-priority-national-summary.json",
    "ref": "71378114318ef05daed92cfdc91370585f9b8630",
    "blob": "b6e237810a2c1df2c9183c5374a85d86298392d3"
  },
  {
    "key": "schoolHelper",
    "path": "development/map-versioning/rebuild/school-campus-multiparcel-preflight.mjs",
    "ref": "c0245c9",
    "blob": "88dfd6056301e1fc119c59567ab7b4aefb7062fc"
  },
  {
    "key": "fuel",
    "path": "development/map-versioning/rebuild/evidence/ordinary-vehicle-service-yard-concept-v1.json",
    "ref": "749cacc716a61bcf2d366950a5da24c01dcb4b50",
    "blob": "49d46da3e290f9ccaf86bfe7e8c30c7aa556fcf7"
  },
  {
    "key": "protect",
    "path": "development/map-versioning/rebuild/review/evidence/civic-compact-annex-site-94-v1/protection-index.json.gzip.b64",
    "ref": "cf21ba33f0a1dd4972aa2ec4c27fb2f3f0afdc7a",
    "blob": "ba4d5dd87b0f5c3c55750e5a6a9632650367fbf9"
  },
  {
    "key": "civicPilot",
    "path": "development/map-versioning/rebuild/review/evidence/civic-compact-annex-site-94-v1/pilot.json.gzip.b64",
    "ref": "cf21ba33f0a1dd4972aa2ec4c27fb2f3f0afdc7a",
    "blob": "9d1bbd962170bc56d79be5596a6276174422b253"
  },
  {
    "key": "civicRemaining",
    "path": "development/map-versioning/rebuild/review/evidence/civic-compact-annex-site-94-v1/remaining.json.gzip.b64",
    "ref": "cf21ba33f0a1dd4972aa2ec4c27fb2f3f0afdc7a",
    "blob": "f092009aff35f8c65000d0b4359ee9b4254d0a31"
  },
  {
    "key": "civicSix",
    "path": "development/map-versioning/rebuild/review/evidence/civic-six-school-path-repair-v1/six-replacement-proposals.json.gzip.b64",
    "ref": "2cd38bd197db11695559804865eb8dc97416b61b",
    "blob": "e04feebd55f296ff16aad18c168b4599377422a4"
  },
  {
    "key": "civic28",
    "path": "development/map-versioning/rebuild/review/evidence/restored-municipal-annex-sites-28-v1/restored-municipal-28-site-proposals.json.gzip.b64",
    "ref": "255bc5886362d91fbfad5f73f442b2747c79a8fd",
    "blob": "65aa5db93e073d0795f5e75bd3f2af46e6cc8da7"
  }
]),pins=Object.freeze({
  "overlap": "7dc6505f721d8694e029d6fb8b662e83bbccbbeac2e0f2cf06b87adaaba842b7",
  "school": "d85bb5ed268b59cb4f56576e8fa19c7f9eecf7b9ca67b47c637759d9e794b270",
  "schoolHelper": "6a607f39c21c94f19da4e1d2a873bcd65a513394f36706f79f91cdf8cba6b39c",
  "fuel": "a9a269639c736dc1b4c84f0a332091b2c1075312e6678cbed3b31e0c8d61a4dc",
  "protect": [
    "8f54f200aad675e8f9b597e82cabe346b7190c6d6b22ed0ad07a50e2e81a8013",
    "80e52b73d75ce74816d0c015ecf813b5f788f006f1ebcec51a05d19ef50b69a4",
    13237
  ],
  "civicPilot": [
    "a6972d5770ff71d06ac9a5564373c15285509cd85182ebaef5160d35f98f8eca",
    "7b13b629742b742a5b0fafbd430eaff829ebf0b97b467cf235e63152e371771f",
    4
  ],
  "civicRemaining": [
    "64d2321d7c99c01f7c709b4e07d08b33164b39d3487daec3fc2d20e036884506",
    "3974df38a59903dd66cf63a826a136c8696da8aa5161e5a0d0d48d4c4dbace66",
    90
  ],
  "civicSix": [
    "ca7d9449b86a1779f040bf301c835ad4ce0bfc48f4ea243ffaf397e9b204e121",
    "184e62fdf387e11fdc273fbff80daddac1512086b0fc4b331d0547606aae58df",
    6
  ],
  "civic28": [
    "56a635145118ee1ad4363f98c86d687738538463eb3bde6c81f71e7f75aa02fc",
    "89b0c3abbaaef378c030043d82f52b21e8e7ea8d37f533ebf439a812a626906e",
    28
  ]
});
function candidateGridSize(spec,facing){
 const horizontal=facing==='N'||facing==='S';
 const frontage=pitch(spec)+2*sideSetback,depth=spec.depth+frontSetback+rearGap+sideSetback;
 return horizontal?[Math.ceil(frontage/840),Math.ceil((depth+160)/720)]:
  [Math.ceil(depth/840),Math.ceil((frontage+160)/720)];
}
function proposalLot(q,spec,facing,id){
 const vertical=facing==='W'||facing==='E',first=facing==='W'||facing==='N';
 const building={id,spec};
 const block=layoutBlock(streetRect(...q),vertical,first?[building]:[],first?[]:[building]);
 const lot=block.lots[0];
 return {...lot,proposedNativeLocalLayout:{roads:block.roads,walks:block.walks,crossings:block.crossings,
  aprons:block.aprons,parkingGeometry:lot.bays,actualNewRoadAuthority:null,actualParkingAssignments:null}};
}
function originalCorner(q,lot,ground){
 const [i,j,nx,ny]=q,[x,y,w,h]=streetRect(...q),f=lot.facing;
 if(f==='N'||f==='S'){
  const left=Math.abs(lot.corner[0]-x)<Math.abs(lot.corner[0]-(x+w));
  return ground.footCorner(left?i:i+nx,f==='N'?j:j+ny,left?1:-1,f==='N'?1:-1);
 }
 const top=Math.abs(lot.corner[1]-y)<Math.abs(lot.corner[1]-(y+h));
 return ground.footCorner(f==='W'?i:i+nx,top?j:j+ny,f==='W'?1:-1,top?1:-1);
}
function pathWithinSignedDistrict(path,surface,radius=8){
 return path.every((b,i)=>{const a=path[Math.max(0,i-1)];return surface.contains([Math.min(a[0],b[0])-radius,Math.min(a[1],b[1])-radius,
  Math.abs(a[0]-b[0])+2*radius,Math.abs(a[1]-b[1])+2*radius]);});
}
function dimensions(c,kind){
 if(kind==='wing')return {frontage:c.support.spec.frontage,depth:c.support.spec.depth};
 if(kind==='gym')return {frontage:c.sports.spec.frontage,depth:c.sports.spec.depth};
 const r=c.campus.spaces[kind].localRect;return {frontage:r[2],depth:r[3]};
}
export const phasePins=Object.freeze({
  "priorSHA": "fedff9641ea22b62dc4ccfaa2053025117063e5fc4c5add3d92aa03f96bbe863",
  "govRawSHA": "1a7c17f89b3629babb3b18078c12b9900b57ade31fb18d1ba99c55198f85546f",
  "govDecodedSHA": "29ccc89c35a24184fba13cb1fbe5a416c4ddf9794060ecbd52e4c2cbfb099359",
  "govRef": "f5e7985cfa5418942a163aef84a76a65371c6e48",
  "govPath": "development/map-versioning/rebuild/review/evidence/restored-municipal-four-school-path-repair-v1/four-restored-municipal-replacements.json.gzip.b64",
  "fuelLatestSHA": "52a6ff9405b83f807996c9135806829ba1a1d16a93e5b372271fba7734ef3419",
  "fuelLatestRef": "5cb2e7641cdb0fbb3e791530daad62ea9aa77139",
  "fuelLatestPath": "development/map-versioning/rebuild/evidence/ordinary-vehicle-service-yard-concept-v1.json"
});
const schoolSpans=[["candidateGridSize",19267,19577],["proposalLot",19578,20056],["originalCorner",20057,20478],["pathWithinSignedDistrict",20479,20741],["dimensions",23880,24159]],knownSchool={candidateGridSize,proposalLot,originalCorner,pathWithinSignedDistrict,dimensions};
function verifySchoolHelper(raw){
 check(sha(raw)===pins.schoolHelper,'exact original connector source required');
 for(const [n,i,j]of schoolSpans)check(raw.slice(i,j)===knownSchool[n].toString(),'original school connector span changed '+n);
 for(const [p,d]of [['school-campus-native-candidate.mjs','8f5ce06e60694272b09a5eaaf3df8d983894b2db828b3edbaf46d5758087c2f8'],['school-campus-site-review.mjs','cf028ec34e4f4b7dbe6994977a08bbb652d0af99bed1d62b6451aa5debf1be42'],['settlement-audit.mjs','ad92604b6fdb16271898825c60f05bab29a3dea7bc1ba27ae2370ad80716c490']])check(sha(readFileSync(join(root,'development/map-versioning/rebuild',p)))===d,'native route owner differs');
}
function exact(raw,k){check(typeof raw[k]==='string'&&sha(raw[k])===pins[k],'wrong original source '+k);return JSON.parse(raw[k])}
function protection(raw){
 const school=exact(raw,'school'),old=exact(raw,'overlap'),fuel=exact(raw,'fuel'),held=new Set(),areas=[],civicRoutes=[],counts={};
 check(school.rows.length===1532&&old.currentExactOwners.length===79&&fuel.proposal?.q.join(',')==='10584,10718,1,2'&&fuel.mayActivate===false,'exact current planning scope');
 const protectedQs=new Map();const reserve=q=>{check(qvalid(q),'invalid original protected q');protectedQs.set(q.join(','),q);for(const c of cells(q))held.add(c)};
 let total=0;
 for(const k of ['protect','civicPilot','civicRemaining','civicSix','civic28']){const [rawSha,decodedSha,n]=pins[k];check(sha(raw[k])===rawSha,'wrong civic raw '+k);const u=gunzipSync(Buffer.from(raw[k].trim(),'base64'));check(sha(u)===decodedSha,'wrong civic decoded '+k);const a=JSON.parse(u.toString('utf8')),rows=k==='protect'?a.rows:a.rows.filter(r=>r.proposal);check(rows.length===n,'civic source count '+k);counts[k]=n;total+=n;
  if(k==='protect'){for(const r of rows)reserve(r.q);check(a.worldRects.length===4,'airport source protection');areas.push(...a.worldRects.map(r=>r.rect));continue}
  for(const r of rows){const p=r.proposal;reserve(p.q);for(const path of [p.originalForward?.points,p.originalReverse?.points,p.proposedSameSideConnector]){check(Array.isArray(path)&&path.length>=2,'government original path evidence missing');civicRoutes.push(path)}
   for(const path of [p.actualUnsignedRestoredCandidateForward?.points,p.actualUnsignedRestoredCandidateReverse?.points])if(Array.isArray(path)&&path.length>=2)civicRoutes.push(path);}
 }
 for(const r of school.rows)reserve(r.q);reserve(fuel.proposal.q);total+=1533;
 check(sha(raw.priorProof)===phasePins.priorSHA,'exact first 79 repair proof');const prior=JSON.parse(raw.priorProof);check(prior.rows.length===79&&prior.rows.filter(x=>x.replacement).length===53&&prior.mayActivate===false,'first 79 result differs');
 check(sha(raw.fuelLatest)===phasePins.fuelLatestSHA&&eq(JSON.parse(raw.fuelLatest).proposal,fuel.proposal),'fuel metadata correction geometry changed');
 check(sha(raw.government4)===phasePins.govRawSHA,'exact government4 delta');const decoded=gunzipSync(Buffer.from(raw.government4.trim(),'base64'));check(sha(decoded)===phasePins.govDecodedSHA,'exact government4 decoded');
 const current=JSON.parse(decoded.toString('utf8')).rows.filter(r=>r.proposal),intersects=(a,b)=>a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3];check(current.length===4,'latest government4 scope');
 const collisions=[];for(const x of prior.rows.filter(v=>v.replacement)){reserve(x.replacement.q);for(const g of current)if(intersects(x.replacement.q,g.proposal.q))collisions.push({district:x.district,kind:x.kind,oldQ:x.oldConflictingQ,previousNewQ:x.replacement.q,governmentQ:g.proposal.q})}
 check(collisions.length===2&&collisions.some(x=>x.district==='YD-CG-02-D01'&&x.kind==='factoryCurrent'&&x.previousNewQ.join(',')==='12739,2828,1,2')&&collisions.some(x=>x.district==='YD-XL2-02-D01'&&x.kind==='freightCurrent'&&x.previousNewQ.join(',')==='5758,15603,1,2'),'actual two government delta affected prior candidates differ');
 for(const g of current){const p=g.proposal;reserve(p.q);for(const r of [p.originalForward?.points,p.originalReverse?.points,p.proposedSameSideConnector]){check(Array.isArray(r)&&r.length>=2,'new original government paths missing');civicRoutes.push(r)}for(const r of [p.actualUnsignedRestoredCandidateForward?.points,p.actualUnsignedRestoredCandidateReverse?.points])if(Array.isArray(r)&&r.length>=2)civicRoutes.push(r)}
 counts.civic4=4;total+=57;return{school,old,held,areas,civicRoutes,counts,total,prior,collisions,protectedQs};
}
function routeBarrier(){
 const bins=new Map(),edges=new Set(),u=840;
 const range=(r,cb)=>{for(let i=Math.floor(r[0]/u);i<=Math.floor((r[0]+r[2])/u);i++)for(let j=Math.floor(r[1]/u);j<=Math.floor((r[1]+r[3])/u);j++)cb(i+':'+j)};
 function add(path){check(path.length>=2&&path.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)),'invalid original path');
  for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i],ak=a.join(','),bk=b.join(','),key=ak<bk?ak+'|'+bk:bk+'|'+ak;if(edges.has(key))continue;edges.add(key);const s={a,b,key},r=[Math.min(a[0],b[0])-8,Math.min(a[1],b[1])-8,Math.abs(a[0]-b[0])+16,Math.abs(a[1]-b[1])+16];range(r,k=>{if(!bins.has(k))bins.set(k,[]);bins.get(k).push(s)})}}
 function hit(r){const seen=new Set();let v=false;range(r,k=>{if(v)return;for(const s of bins.get(k)||[]){if(seen.has(s.key))continue;seen.add(s.key);if(clip(r,s.a,s.b,8)){v=true;break}}});return v}
 return{add,hit,size:()=>edges.size};
}
function schoolRoute(e,view,ground,districtSurface,cache){
 const original=view.locate(e.sourceId);check(original,'original school missing');
 const c=schoolCampusCandidate(original),spec=dimensions(c,e.kind),matches=[];
 for(const facing of ['N','S','W','E']){if(!same(e.q.slice(2),candidateGridSize(spec,facing)))continue;const lot=proposalLot(e.q,spec,facing,'candidate-school/'+e.sourceId+'/'+e.kind);if(!samePoint(lot.point,e.door))continue;const anchor=originalCorner(e.q,lot,ground);if(!anchor)continue;const connector=[anchor,lot.corner,lot.sidewalk,lot.point];if(Math.abs(routeMetres(connector)-e.connector)>1e-6)continue;matches.push(connector)}
 check(matches.length===1,'not one native connector '+e.sourceId+'/'+e.kind);
 const connector=matches[0],anchor=connector[0],origin=original.point;check(connector.every(p=>insidePoint(p,streetRect(...e.q))||samePoint(p,anchor))&&pathWithinSignedDistrict(connector,districtSurface),'connector left signed scope');
 const key=original.id+'/'+anchor.join(',');if(!cache.has(key))cache.set(key,{f:ground.walk(origin,anchor,{limit:2500}),r:ground.walk(anchor,origin,{limit:2500})});const {f,r}=cache.get(key);
 const good=(v,a,b,d)=>v&&samePoint(v.points[0],a)&&samePoint(v.points.at(-1),b)&&Math.abs(v.distanceM-d)<=1e-6&&Math.abs(routeMetres(v.points)-d)<=1e-6&&pathWithinSignedDistrict(v.points,districtSurface);
 check(good(f,origin,anchor,e.forward)&&good(r,anchor,origin,e.reverse),'exact native school walking distance differs '+e.sourceId+'/'+e.kind);return{key:e.sourceId+'/'+e.kind,f:f.points,r:r.points,connector};
}
function boundary(q){const [i,j,w,h]=q,a=[];for(let x=i;x<i+w;x++)a.push([x,j,0],[x,j+h,0]);for(let y=j;y<j+h;y++)a.push([i,y,1],[i+w,y,1]);return a}
function apron(q,e){const [x,y,w,h]=inner(q),T=16*metre,L=28*metre,vertical=e[2]===1,[W,H]=vertical?[L,T]:[T,L];if(w<W||h<H)return null;const p=[x+(w-W)/2,y+(h-H)/2,W,H],t=[p[0],p[1],T,T],l=vertical?[p[0]+T,p[1],12*metre,3.5*metre]:[p[0],p[1]+T,3.5*metre,12*metre];check(!overlaps(t,l,0),'abstract loading overlaps turning');return{reservedEnvelope:p,turningReserve:t,loadingLane:l,roadVergePreserved:sideSetback}}

export const designatedPins=Object.freeze({
  "finalOverlaySHA": "e361e32a9b428943f91d81a912b9aa270dfb5b564fe16e6d13eeb8381ce69c12",
  "designatedHelperSHA": "89435a51b6e6b6a9d7b7a02f3514d71635eab3235fb2ba24724d288d192b46dd",
  "designatedHelperSpan": [
    46567,
    46822
  ],
  "designatedHelperRef": "ad55073ff768d7a8055044f7c6749662d507c341",
  "designatedHelperPath": "development/map-versioning/rebuild/industrial-designated-expansion-preflight.mjs",
  "institutionUnsignedInventorySHA": "834864ccffb141da3cb89f34d35af7344c136ee78ebfda15b6d802124377e94e"
});
function expansionCellRect([,u,v,parts]){
 if(!(parts.construction>0))return null;
 return [parts.splitX&&Object.keys(parts)[0]!=='construction'?parts.splitX:u,v,parts.splitX&&Object.keys(parts)[0]==='construction'?parts.splitX:u+4,v+4].map(n=>n*24000);
}
const nearRect=(a,r)=>Math.hypot(Math.max(0,r[0]-a[0],a[0]-r[2]),Math.max(0,r[1]-a[1],a[1]-r[3]))/metre;
const area=q=>{const r=streetRect(...q);return r[2]*r[3]/metre**2};
export function inspectPending26DesignatedExpansion({raw,supplementRoot,parentRoot=join(root,'development/map-versioning/rebuild/rail-map'),progress=()=>{}}={}){
 check(national&&metre===24&&typeof supplementRoot==='string','exact original source / unsigned proof root required');verifyNativeSource(root);verifySchoolHelper(raw.schoolHelper);
 check(sha(raw.designatedHelper)===designatedPins.designatedHelperSHA&&raw.designatedHelper.slice(...designatedPins.designatedHelperSpan)===expansionCellRect.toString(),'original designated expansion source function differs');
 check(sha(raw.finalOverlay)===designatedPins.finalOverlaySHA,'exact final 79 owner overlay required');const final=JSON.parse(raw.finalOverlay);check(final.typedNewPending.length===26&&final.newReplacements.length===53&&final.mayActivate===false,'final current candidate scope');
 const {school,held,areas,civicRoutes,prior,protectedQs}=protection(raw);const reserve=q=>{protectedQs.set(q.join(','),q);for(const c of cells(q))held.add(c)};for(const r of [...final.newReplacements,...final.supersededIntermediateReservations])reserve(r.q);
 const pending=prior.rows.filter(r=>!r.replacement);check(pending.length===26&&pending.every(r=>final.typedNewPending.some(v=>v.kind===r.kind&&v.district===r.district&&eq(v.q,r.oldConflictingQ))),'pending exact scope');
 check(sha(raw.government1)==='02988694b3c0018d5fed8bd5e017e1008b77096deb2d637760f20bede1d2f053','exact government1 delta');const gd=gunzipSync(Buffer.from(raw.government1.trim(),'base64'));check(sha(gd)==='9e32e4f5b405f611f62844d32f1bf599dfaecb6ccffc2f17c627d073e94575b7','exact government1 decoded');const gp=JSON.parse(gd).rows[0].proposal;check(JSON.stringify(gp.q)==='[5759,15600,1,1]','last government candidate');reserve(gp.q);for(const p of [gp.originalForward.points,gp.originalReverse.points,gp.actualUnsignedRestoredCandidateForward.points,gp.actualUnsignedRestoredCandidateReverse.points,gp.proposedSameSideConnector]){check(Array.isArray(p)&&p.length>=2,'last government actual path');civicRoutes.push(p)}
 const invBytes=readFileSync(join(supplementRoot,'draft-inventory.json'));check(sha(invBytes)===designatedPins.institutionUnsignedInventorySHA,'exact unsigned prior construction inventory required');const inv=JSON.parse(invBytes.toString('utf8'));check(inv.counts.totalInstitutions===613&&inv.rows.length===296,'unsigned original scope mismatch');
 const ctx=openVerifiedSchoolBoundaryContext(parentRoot),parent=ctx.artifact,m=parent.manifest,{base}=nationalIndex(),regions=world(root,'regions.json'),hydro=world(root,'hydrology.json'),transport=world(root,'transport-network.json');check(eq(inv.parentPin,parent.pin)&&m.sourceRevision===base.sourceRevision&&m.sourceManifestDigest===base.manifestDigest&&m.waterDigest===hash(hydro)&&m.transportDigest===hash(transport),'original signed land differs');
 const footprints=Object.groupBy(world(root,'settlement-footprints.geojson').features,f=>f.properties.districtId),landCells=Object.groupBy(world(root,'land-cells.json'),r=>r[0]),constraints=siteConstraints(hydro,transport),terrain=protectedLand(),proximity=[],districtData=new Map();
 for(const [id,targets]of Object.entries(Object.groupBy(pending,r=>r.district))){
  const d=m.districts.find(v=>v.id===id),shard=parent.district(id),admin=base.shards.find(v=>v.districtId===id),reg=regions.find(v=>v.id===id),{view,districtSurface}=ctx.districtFor(id),v=inv.rows.find(v=>v.district===id);
  check(admin.digest===d.adminDigest&&v.originalDigest===d.digest,'original designated district differs');
  const land=landIndex({boundary:admin.payload.boundary,footprints:footprints[id],landCells:landCells[id],constraints,expansionKm2:reg.constructionKm2.expansion});
  for(const r of targets){const members=r.originalMembers.map(a=>{const l=view.locate(a.id),b=l&&view.at(...l.point);check(l&&b&&samePoint(l.point,a.point)&&eq([b.i,b.j,b.nx,b.ny],a.originalQ)&&l.settlementId===a.settlement,'exact original pending asset changed');return a});
   const options=land.expansion.map(rect=>({rect,lowerM:Math.max(...members.map(a=>nearRect(a.point,rect)))})).sort((a,b)=>a.lowerM-b.lowerM);
   proximity.push({district:id,kind:r.kind,oldConflictingQ:r.oldConflictingQ,originalMembers:members,expansionRectCount:options.length,nearestCommonRectangleLowerBoundM:options[0]?.lowerM??null,nearRectCount:options.filter(v=>v.lowerM<=400).length});
  }
  districtData.set(id,{d,shard,admin,reg,v,land,districtSurface});
 }
 const near=proximity.filter(r=>r.nearRectCount>0),far=proximity.filter(r=>r.nearRectCount===0);check(near.length===8&&far.length===18,'original designated proximity scope differs');
 const nearDistricts=[...new Set(near.map(x=>x.district))],schoolRows=school.rows.filter(r=>nearDistricts.includes(r.district)),bar=routeBarrier();for(const path of civicRoutes)bar.add(path);const native=surveyTiles(retainedWorld(parent)),routeProofs=[];
 for(const id of nearDistricts){const {view,districtSurface}=ctx.districtFor(id),ground=streetGround(view,native),cache=new Map(),rows=schoolRows.filter(r=>r.district===id),routes=[];let failure=null;
  for(const r of rows){try{const path=schoolRoute(r,view,ground,districtSurface,cache);routes.push(path);for(const s of [path.f,path.r,path.connector])bar.add(s)}catch(e){failure=String(e?.message??e);break}}
  const p={district:id,expected:rows.length,reconstructed:routes.length,sha256:sha(JSON.stringify(routes)),failure};check(failure||prior.schoolRouteEvidence.some(x=>x.district===id&&x.sha256===p.sha256&&x.reconstructed===p.reconstructed),'prior native path digest changed');routeProofs.push(p);progress({stage:'pending-designated-school-routes',...p});
 }
 const strong=barrierIndex(parent,near.flatMap(t=>t.originalMembers.map(a=>grow([...a.point,0,0],400*metre+3360))),new Set(),new Set()),results=[];
 for(const id of nearDistricts){const d=districtData.get(id),targets=near.filter(x=>x.district===id),route=routeProofs.find(v=>v.district===id),occupied=new Set(),edges=new Map(),oldExtra=new Map(),allExtra=new Map();
  for(const p of d.shard.places)for(const r of p.blocks){for(const c of cells(r))occupied.add(c);for(const e of boundary(r))edges.set(qkey(e),{edge:e,sourceBlock:p.id+':'+r[7],source:'original signed block boundary'});if(r[8]===1){const q=r.slice(0,4);oldExtra.set(q.join(','),area(q));allExtra.set(q.join(','),area(q))}}
  for(const [k,e]of(d.shard.footways?.roads??[]).entries())edges.set(qkey(e),{edge:e,source:'original signed footways/roads/'+k});
  if(d.v.unsignedCandidateDigest!==d.d.digest){const bytes=readFileSync(join(supplementRoot,'changed-districts',id+'.json'));check(sha(bytes)===d.v.unsignedCandidateDigest,'exact prior unsigned district differs');const child=JSON.parse(bytes.toString('utf8'));for(const p of child.places)for(const r of p.blocks){for(const c of cells(r))occupied.add(c);if(r[8]===1){const q=r.slice(0,4);allExtra.set(q.join(','),area(q))}}}
  const signedOld=[...oldExtra.values()].reduce((s,v)=>s+v,0),signedPlusDraft=[...allExtra.values()].reduce((s,v)=>s+v,0);check(Math.abs(signedOld-d.d.summary.streets.extraAreaM2)<.01,'original expansion budget differs');
  for(const q of protectedQs.values()){const r=streetRect(...q);if(d.land.expansion.some(([x,y,e,s])=>x<r[0]&&y<r[1]&&e>r[0]+r[2]&&s>r[1]+r[3])&&![...d.land.shapes.values()].some(v=>v.intersects(r)))allExtra.set(q.join(','),area(q))}
  const conservative=[...allExtra.values()].reduce((s,v)=>s+v,0),budget=Math.max(0,d.reg.constructionKm2.expansion*1e6-conservative);
  const relevantCells=landCells[id].filter(c=>{const r=expansionCellRect(c);return r&&targets.some(t=>t.originalMembers.every(a=>nearRect(a.point,r)<=400))});
  const localLand=landIndex({boundary:d.admin.payload.boundary,footprints:footprints[id],landCells:relevantCells,constraints,expansionKm2:budget/1e6}),options=new Map(),seen=new Set(),stats={enumerated:0,oldOrReserved:0,noGroupWithin400:0,noOriginalRoad:0,railOrAirport:0,protectedPath:0,layoutRejected:0,eligible:0};
  if(!route.failure&&route.reconstructed===route.expected&&budget>0)for(const [w,h]of[[1,2],[2,1],[2,2]])for(const a of localLand.additionalSites(targets[0].originalMembers[0].point,w,h)){
   stats.enumerated++;const q=[a.i,a.j,a.nx,a.ny],k=q.join(',');if(seen.has(k))continue;seen.add(k);if(cells(q).some(c=>occupied.has(c)||held.has(c))){stats.oldOrReserved++;continue}
   const r=streetRect(...q),center=[r[0]+r[2]/2,r[1]+r[3]/2],groups=targets.filter(t=>t.originalMembers.every(v=>Math.hypot(center[0]-v.point[0],center[1]-v.point[1])/metre<=400));if(!groups.length){stats.noGroupWithin400++;continue}
   const roads=boundary(q).flatMap(e=>{const road=edges.get(qkey(e));return road?[road]:[]});if(!roads.length){stats.noOriginalRoad++;continue}
   if(strong.hit(r)||areas.some(x=>overlaps(r,x))||!terrain.land(r)){stats.railOrAirport++;continue}if(bar.hit(inner(q))){stats.protectedPath++;continue}
   let geometry=null,road=null;for(const e of roads){geometry=apron(q,e.edge);if(geometry){road=e;break}}if(!geometry){stats.layoutRejected++;continue}stats.eligible++;
   for(const t of groups){const k=t.kind+'/'+t.oldConflictingQ.join(','),distances=t.originalMembers.map(v=>Math.hypot(center[0]-v.point[0],center[1]-v.point[1])/metre);if(!options.has(k))options.set(k,[]);options.get(k).push({q,geometry,road,distancesM:distances,maxOriginalDoorStraightLineM:Math.max(...distances),newDesignatedPlanningAreaM2:area(q),singleSimultaneousServiceSlot:1,actualLandRights:null,actualIndustrialUseApproval:null,actualVehiclePath:null,mayActivate:false})}
  }
  let used=0;const proposals=[];
  for(const t of [...targets].sort((a,b)=>(options.get(a.kind+'/'+a.oldConflictingQ.join(','))??[]).length-(options.get(b.kind+'/'+b.oldConflictingQ.join(','))??[]).length||b.originalMembers.length-a.originalMembers.length)){
   const q=options.get(t.kind+'/'+t.oldConflictingQ.join(','))??[];q.sort((a,b)=>a.maxOriginalDoorStraightLineM-b.maxOriginalDoorStraightLineM||a.q[0]-b.q[0]||a.q[1]-b.q[1]);const best=q.find(v=>used+v.newDesignatedPlanningAreaM2<=budget+1e-6&&cells(v.q).every(k=>!occupied.has(k)&&!held.has(k)))??null;
   if(best){localLand.reserve(...best.q,true);used+=best.newDesignatedPlanningAreaM2;check(Math.abs(localLand.extraAreaM2()-used)<.01&&used<=budget+1e-6,'designated expansion budget exceeded');for(const c of cells(best.q))held.add(c)}
   proposals.push({...t,replacement:best,reason:best?null:'no independent original designated construction site within current native 400m/road/land/path/budget search',geometryOptionCount:q.length,originalSitesUnchanged:true,mayActivate:false});
  }
  const result={district:id,originalBudgetM2:d.reg.constructionKm2.expansion*1e6,signedOldUsedM2:signedOld,signedAndDraftM2:signedPlusDraft,allConservativeUsedM2:conservative,remainingPlanningBudgetBeforeM2:budget,newPlanningAreaM2:used,relevantConstructionCells:relevantCells.length,stats,proposals};results.push(result);progress({stage:'designated-search',district:id,...stats,new:proposals.filter(x=>x.replacement).length});
 }
 return{sourcePin:pin,pending26:pending.length,proximity,nearEight:near.length,far18:far.length,schoolPathReproof160:routeProofs.reduce((n,x)=>n+x.reconstructed,0),routeProofs,protectedPathSegments:bar.size(),results,proposed:results.flatMap(x=>x.proposals).filter(v=>v.replacement).length,far,actualLandRights:null,actualRoadAccess:null,actualOperatingCapacity:null,formalWriteAuthorized:false,sourceOnly:true,mayActivate:false};
}
