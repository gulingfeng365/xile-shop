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
 const reserve=q=>{check(qvalid(q),'invalid original protected q');for(const c of cells(q))held.add(c)};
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
 counts.civic4=4;total+=57;return{school,old,held,areas,civicRoutes,counts,total,prior,collisions};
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
export function reselectTwoGovernment4IndustrialDelta({raw,parentRoot=join(root,'development/map-versioning/rebuild/rail-map'),progress=()=>{}}={}){
 check(national&&metre===24,'exact original national source');verifyNativeSource(root);verifySchoolHelper(raw.schoolHelper);
 const {school,old,held,areas,civicRoutes,counts,total,prior,collisions}=protection(raw),ctx=openVerifiedSchoolBoundaryContext(parentRoot),parent=ctx.artifact,m=parent.manifest,{base}=nationalIndex(),regions=world(root,'regions.json'),hydro=world(root,'hydrology.json'),transport=world(root,'transport-network.json');
 check(m.sourceRevision===base.sourceRevision&&m.sourceManifestDigest===base.manifestDigest&&m.waterDigest===hash(hydro)&&m.transportDigest===hash(transport),'signed land source differs');
 const targets=old.currentExactOwners.filter(t=>collisions.some(v=>v.district===t.industrialDistrict&&v.kind===t.kind&&eq(v.oldQ,t.industrialQ))),districts=[...new Set(targets.map(t=>t.industrialDistrict))],schoolRows=school.rows.filter(r=>districts.includes(r.district));check(targets.length===2&&districts.length===2&&schoolRows.length===124,'two government delta source scope differs');
 const bar=routeBarrier();for(const p of civicRoutes)bar.add(p);const civicSegments=bar.size(),native=surveyTiles(retainedWorld(parent)),routeProofs=[];
 for(const id of districts){const {view,districtSurface}=ctx.districtFor(id),ground=streetGround(view,native),cache=new Map(),rows=schoolRows.filter(r=>r.district===id),routes=[];let failure=null;for(const r of rows){try{const v=schoolRoute(r,view,ground,districtSurface,cache);routes.push(v);for(const a of [v.f,v.r,v.connector])bar.add(a)}catch(e){failure=String(e?.message??e);break}}const proof={district:id,expected:rows.length,reconstructed:routes.length,sha256:sha(JSON.stringify(routes)),failure};routeProofs.push(proof);progress({stage:'native-school-path',...proof});}
 const footprints=Object.groupBy(world(root,'settlement-footprints.geojson').features,f=>f.properties.districtId),landCells=Object.groupBy(world(root,'land-cells.json'),r=>r[0]),constraints=siteConstraints(hydro,transport),terrain=protectedLand(),data=new Map(),refs=[];
 for(const id of districts){const d=m.districts.find(v=>v.id===id),shard=parent.district(id),admin=base.shards.find(v=>v.districtId===id),region=regions.find(v=>v.id===id),{view,districtSurface}=ctx.districtFor(id);check(admin.digest===d.adminDigest,'original signed admin differs');
  const land=landIndex({boundary:admin.payload.boundary,footprints:footprints[id],landCells:landCells[id],constraints,expansionKm2:region.constructionKm2.expansion}),occupied=new Set(),edges=new Map();
  for(const p of shard.places)for(const r of p.blocks){for(const c of cells(r))occupied.add(c);for(const e of boundary(r))edges.set(qkey(e),{edge:e,sourceBlock:p.id+':'+r[7],source:'original signed block boundary'});}
  for(const [k,e]of(shard.footways?.roads??[]).entries())edges.set(qkey(e),{edge:e,source:'original signed footways/roads/'+k});
  data.set(id,{land,occupied,edges,districtSurface,sourceDigest:d.digest});
  for(const t of targets.filter(t=>t.industrialDistrict===id)){const names=t.owner.members?t.owner.members.map(v=>v.id):[t.owner.id],members=[];for(const name of names){const l=view.locate(name),b=l&&view.at(...l.point),given=t.owner.members?t.owner.members.find(v=>v.id===name)?.originalDoor:t.owner.originalDoor;
   check(l&&b&&(given===undefined||samePoint(l.point,given))&&(t.kind==='freightCurrent'?l.spec.type==='freight-logistics-terminal':l.spec.type==='manufacturing-workshop'),'exact original industry owner differs '+name);members.push({id:name,point:l.point,settlement:l.settlementId,originalQ:[b.i,b.j,b.nx,b.ny],footprint:l.rect,parcel:l.parcel,bays:l.bays})}
   check(new Set(members.map(v=>v.settlement)).size===1&&members.length>=1&&members.length<=4,'original shared group scope');refs.push({t,members});}
 }
 const strong=barrierIndex(parent,refs.flatMap(v=>v.members.map(a=>grow([...a.point,0,0],400*metre+3360))),new Set(),new Set()),lists=[];
 for(const {t,members}of refs){const d=data.get(t.industrialDistrict),a=members[0],q0=a.originalQ,shape=d.land.shapes.get(a.settlement),path=routeProofs.find(v=>v.district===t.industrialDistrict),c={examined:0,oldOrReserved:0,far:0,noOriginalRoad:0,landOrSurface:0,railOrAirport:0,verifiedPath:0,layout:0},options=[];
  check(shape,'original settlement missing');if(!path.failure&&path.reconstructed===path.expected)for(const dim of [[1,2],[2,1],[2,2]])for(let j=q0[1]-14;j<=q0[1]+q0[3]+14-dim[1];j++)for(let i=q0[0]-14;i<=q0[0]+q0[2]+14-dim[0];i++){
   const q=[i,j,...dim];if(!qvalid(q))continue;c.examined++;const cs=cells(q);if(cs.some(k=>held.has(k)||d.occupied.has(k))){c.oldOrReserved++;continue}const r=streetRect(...q),centre=[r[0]+r[2]/2,r[1]+r[3]/2],distances=members.map(v=>Math.hypot(centre[0]-v.point[0],centre[1]-v.point[1])/metre),far=Math.max(...distances);if(far>400){c.far++;continue}
   const roads=boundary(q).flatMap(e=>{const v=d.edges.get(qkey(e));return v?[v]:[]});if(!roads.length){c.noOriginalRoad++;continue}
   if(!d.land.eligible(shape,...q)||!d.districtSurface.contains(r)||!terrain.land(r)){c.landOrSurface++;continue}if(strong.hit(r)||areas.some(a=>overlaps(a,r))){c.railOrAirport++;continue}if(bar.hit(inner(q))){c.verifiedPath++;continue}
   let best=null;for(const road of roads){const geo=apron(q,road.edge);if(geo){best={q,geometry:geo,road,distancesM:distances,maxOriginalDoorStraightLineM:far,actualThreeDimensionalCollision:null,actualVehiclePath:null,actualRoadAccess:null,actualOperatingCapacity:null,actualConstructionApproval:null,sourceOnly:true,mayActivate:false};break}}if(!best){c.layout++;continue}options.push(best)}
  options.sort((a,b)=>a.maxOriginalDoorStraightLineM-b.maxOriginalDoorStraightLineM||a.q[0]-b.q[0]||a.q[1]-b.q[1]||a.q[2]-b.q[2]);const key=t.industrialDistrict+'/'+qkey(t.industrialQ)+'/'+t.kind;lists.push({key,t,members,counts:c,options,routeFailure:path.failure});progress({stage:'affected-owner-options',key,options:options.length})}
 const chosen=new Map(),chosenCells=new Map(),todo=new Set(lists.map(t=>t.key)),byKey=new Map(lists.map(x=>[x.key,x]));
 const available=x=>x.options.filter(o=>cells(o.q).every(k=>!chosenCells.has(k)));
 while(todo.size){const a=[...todo].map(k=>({x:byKey.get(k),o:available(byKey.get(k))}));a.sort((a,b)=>a.o.length-b.o.length||((a.x.t.kind==='freightCurrent'?0:1)-(b.x.t.kind==='freightCurrent'?0:1))||b.x.members.length-a.x.members.length||a.x.key.localeCompare(b.x.key));const {x,o}=a[0];todo.delete(x.key);if(!o.length)continue;chosen.set(x.key,o[0]);for(const k of cells(o[0].q))chosenCells.set(k,x.key)}
 let rescued=0;for(const x of lists.filter(x=>!chosen.has(x.key)&&x.options.length)){for(const o of x.options){const blockers=new Set(cells(o.q).map(k=>chosenCells.get(k)).filter(Boolean));if(blockers.size!==1)continue;const key=[...blockers][0],prior=byKey.get(key),oldChoice=chosen.get(key),needed=new Set(cells(o.q)),alt=prior.options.find(q=>cells(q.q).every(k=>!needed.has(k)&&(!chosenCells.has(k)||chosenCells.get(k)===key)));if(!alt)continue;for(const k of cells(oldChoice.q))if(chosenCells.get(k)===key)chosenCells.delete(k);chosen.set(key,alt);for(const k of cells(alt.q))chosenCells.set(k,key);chosen.set(x.key,o);for(const k of cells(o.q))chosenCells.set(k,x.key);rescued++;break}}
 const finalCells=new Set(),rows=[];for(const x of lists){const o=chosen.get(x.key)??null;if(o){check(cells(o.q).every(k=>!held.has(k)&&!finalCells.has(k))&&!bar.hit(inner(o.q)),'final selected candidate conflict');for(const k of cells(o.q))finalCells.add(k)}rows.push({district:x.t.industrialDistrict,kind:x.t.kind,oldConflictingQ:x.t.industrialQ,schoolSourceId:x.t.sourceId,schoolComponent:x.t.component,originalMembers:x.members,counts:x.counts,geometryOptionCount:x.options.length,replacement:o,state:o?'planar-replacement-review':'typed-school-priority-original-owner-pending',routeFailure:x.routeFailure,originalSitesUnchanged:true,mayActivate:false})}
 const stats=Object.fromEntries(['factoryCurrent','sharedCurrent','freightCurrent'].map(k=>[k,{targets:rows.filter(r=>r.kind===k).length,proposed:rows.filter(r=>r.kind===k&&r.replacement).length,pending:rows.filter(r=>r.kind===k&&!r.replacement).length}]));
 return{sourcePin:pin,affectedCurrentGovernment4Delta:rows.length,priorAccepted51Preserved:51,priorPending26Preserved:26,collisions,priorInitialProofSHA256:phasePins.priorSHA,schoolComponentsReproof:routeProofs.reduce((s,r)=>s+r.reconstructed,0),schoolRouteEvidence:routeProofs,civicPathCount:civicRoutes.length,civicUniqueSegments:civicSegments,allProtectedPathSegments:bar.size(),protectedQSourceRows:total,protectedQCells:held.size,protectedCivicCounts:counts,protectedAirportWorldRects:areas.length,stats,rescued,rows,formalWriteAuthorized:false,sourceOnly:true,actualLandRights:null,actualVehiclePath:null,actualOperatingCapacity:null,mayActivate:false};
}
