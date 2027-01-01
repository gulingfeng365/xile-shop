// Static source-only institutional site migration review. No signed map output,
// no world runtime, no position/rights/asset mutation. Reuse native geometry.
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {national,metre,across,deep} from '../../../site/city2d-grid.js';
import {mapFormat,bayId} from '../../../site/city2d-map-contract.js';
import {readBlock} from '../../../site/city2d-rebuild-district.js';
import {streetX,streetY,streetRect,overlaps,pitch,rowDepth,sideSetback} from '../../../site/city2d-rebuild-block.js';
import {auditBlock,emptyStats} from './placement.mjs';
import {landIndex,siteConstraints,touches} from './land.mjs';
import {nationalIndex} from './build.mjs';
import {designService} from './services.mjs';
import {readArtifact,hash} from './artifact.mjs';
const gitRef='c8fab364ad3578ce7b1b39015c719ab1da1a7d11';
const geometryRef='d23dc64b534123bf22f497499f956ce6b9b0c9f3';
const geometryPath='site/city2d-rebuild-services.js';
const root=fileURLToPath(new URL('../../../',import.meta.url));
export const currentSignedInstitutionScalePin=Object.freeze({...mapFormat,revision:'xl-map-02-05f56dbbb7a3b6f9ac5af2f9',manifestDigest:'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'});
const oldDims={'hospital-outpatient-and-ward':[1348,476],'multi-tenant-shopping-centre':[1276,596]};
const newDims={'hospital-outpatient-and-ward':[1964,860],'multi-tenant-shopping-centre':[2436,1076]};
const profile='v1-expanded',check=(ok,m)=>{if(!ok)throw Error(m)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const inputBlobs=Object.freeze({'settlement-footprints.geojson':'10628fc45ebef2d35dac4aad3273f022d12dbb3a','settlements.json':'5809312bd9ca55ca561f0facb8d10084518b647f','land-cells.json':'f429a93e0b5109a421140a26fb83d3edc9f26b8f'});
const world=name=>{
 const file=gitRef+':design/world/'+name;
 if(inputBlobs[name])check(execFileSync('git',['rev-parse',file],{cwd:root,encoding:'utf8'}).trim()===inputBlobs[name],'original land blob differs');
 return JSON.parse(execFileSync('git',['show',file],{cwd:root,maxBuffer:128*1024*1024}));
};
const shape=s=>[s.frontage,s.depth],target=s=>s?.kind==='service'&&s.cityHall!==true&&Object.hasOwn(oldDims,s.type);
const key=(p,r)=>p.id+':'+r[7]+':'+r[0]+','+r[1],ground=r=>{let b=streetRect(...r.slice(0,4));return b[2]*b[3]/metre**2};
const validRect=q=>q.length===4&&q.every(Number.isSafeInteger)&&q[0]>=0&&q[1]>=0&&q[2]>=1&&q[3]>=1&&q[2]<=4&&q[3]<=4&&q[0]+q[2]<across&&q[1]+q[3]<deep;
function cells(r){let [i,j,nx,ny]=r,out=[];for(let y=j;y<j+ny;y++)for(let x=i;x<i+nx;x++)out.push(y*across+x);return out;}
function expanded(s){
 check(target(s)&&!s.institutionalEnvelope&&eq(shape(s),oldDims[s.type]),'unknown current institutional envelope');
 const n=designService(s.type,{use:s.use,levels:s.levels,programLevels:s.programLevels,cityHall:false,institutionalEnvelope:profile});
 check(n.institutionalEnvelope===profile&&eq(shape(n),newDims[s.type]),'exact #2440 measured floor/profile not integrated');
 check(n.kind===s.kind&&n.use===s.use&&n.type===s.type&&n.levels===s.levels&&n.programLevels===s.programLevels&&eq(n.capacity,s.capacity)&&n.beds===s.beds&&n.workstations===s.workstations&&n.operatingCapacity===null&&n.grossM2>s.grossM2,'original formal design capacity/role differs');
 return n;
}
function localChange(shard,r,b){
 const work={...shard,specs:shard.specs.slice(),legacy:shard.legacy.slice()},codes=[...r[5],...r[6]],targets=[];
 for(let i=0;i<b.lots.length;i++){const l=b.lots[i];if(!target(l.spec))continue;
  const s=expanded(l.spec);let idx=work.specs.findIndex(x=>eq(x,s));if(idx<0)idx=work.specs.push(s)-1;
  if(codes[i]<0){const n=-codes[i]-1;work.legacy[n]=work.legacy[n].slice();work.legacy[n][1]=idx;}else codes[i]=idx;
  targets.push({id:l.id,type:l.spec.type,old:l.spec,candidate:s});
 }
 return {work,codes,targets};
}
function layout(p,r,b,q,c){
 const {codes,work}=c,splits=Array.from({length:codes.length+1},(_,i)=>i).sort((a,b)=>Math.abs(a-r[5].length)-Math.abs(b-r[5].length));
 for(const axis of [r[4],1-r[4]])for(const split of splits){
  const trial=[...q,axis,codes.slice(0,split),codes.slice(split),r[7],...r.slice(8)];
  try{const x=readBlock(work,p,trial);auditBlock(x,emptyStats());
   if(x.end!==b.end||x.lots.length!==b.lots.length||x.lots.some((l,i)=>{const o=b.lots[i];return l.id!==o.id||l.plotId!==o.plotId||l.settlementId!==o.settlementId||l.bays.length<o.bays.length;}))continue;
   return {trial,block:x};
  }catch{continue;}
 }
 return null;
}
function extents(r){
 const [i,j,nx,ny]=r,out=[];
 for(let w=nx;w<=4;w++)for(let h=ny;h<=4;h++)for(let x=i+nx-w;x<=i;x++)for(let y=j+ny-h;y<=j;y++)if(validRect([x,y,w,h]))out.push([x,y,w,h]);
 return out.sort((a,b)=>ground(a)-ground(b)||Math.abs(a[0]-i)+Math.abs(a[1]-j)-Math.abs(b[0]-i)-Math.abs(b[1]-j)||a[0]-b[0]||a[1]-b[1]);
}
function mappings(b,x){
 return b.lots.map((a,i)=>{const n=x.lots[i];return {id:a.id,plotId:a.plotId,old:{point:a.point,rect:a.rect,parcel:a.parcel,threshold:a.threshold,facing:a.facing,approach:a.approach,sidewalk:a.sidewalk,corner:a.corner},candidate:{point:n.point,rect:n.rect,parcel:n.parcel,threshold:n.threshold,facing:n.facing,approach:n.approach,sidewalk:n.sidewalk,corner:n.corner},
  parking:a.bays.map((old,j)=>({id:bayId(a.id,j+1),old,candidate:n.bays[j]})),newParkingNotAssigned:n.bays.length-a.bays.length};});
}
// Signed dependency locator table: exact local reference paths and finite
// geometry contacts, never a claim of global network or rights compatibility.
// Unknown signed sections and external shards remain a mandatory full scan.
function dependencyRefs(shard,p,b,x){
 const ids=new Set(b.lots.map(l=>l.id)),envelopes=[b.envelope,x.envelope],out=[];
 const inside=(q,r)=>q[0]>=r[0]&&q[0]<=r[0]+r[2]&&q[1]>=r[1]&&q[1]<=r[1]+r[3];
 const pt=q=>Array.isArray(q)&&q.length===2&&q.every(Number.isFinite);
 const box=q=>Array.isArray(q)&&q.length===4&&q.every(Number.isFinite)&&q[2]>=0&&q[3]>=0;
 const segment=(a,c)=>pt(a)&&pt(c)&&envelopes.some(r=>touches(a,c,r[0],r[1],r[0]+r[2],r[1]+r[3]));
 const point=q=>pt(q)&&envelopes.some(r=>inside(q,r));
 const rect=q=>box(q)&&envelopes.some(r=>overlaps(q,r,.0001));
 const path=q=>Array.isArray(q)&&q.length>0&&q.every(pt)&&(q.some(point)||q.some((v,i)=>i>0&&segment(q[i-1],v)));
 const edge=q=>Array.isArray(q)&&q.length===3&&q.every(Number.isSafeInteger)&&[0,1].includes(q[2])&&segment([streetX(q[0]),streetY(q[1])],[streetX(q[0]+(q[2]===0?1:0)),streetY(q[1]+(q[2]===1?1:0))]);
 function match(v,key=''){
  if(typeof v==='string')return ids.has(v)||v===p.id||(v.includes(':')&&ids.has(v.split(':')[0]));
  if(!v||typeof v!=='object')return false;
  if((key==='edge'||key==='roads')&&edge(v))return true;
  if(key==='rect'&&rect(v))return true;
  if(['point','shaft','platform','start','end'].includes(key)&&point(v))return true;
  if(['path','access','track','returnTrack','channel','walk','points','polyline'].includes(key)&&path(v))return true;
  if(key==='corner'&&Array.isArray(v)&&v.length===4&&v.every(Number.isSafeInteger)&&point([streetX(v[0]),streetY(v[1])]))return true;
  return Object.entries(v).some(([k,u])=>match(u,k));
 }
 function scan(section,list,kind='record'){
  if(!Array.isArray(list)){if(list!=null)out.push({source:section,kind:'unclassified-section',mandatoryReview:true});return;}
  for(let i=0;i<list.length;i++){const v=list[i];
   if((kind==='grid-edge'&&edge(v))||match(v))out.push({source:section+'/'+i,kind,recordId:typeof v==='object'&&!Array.isArray(v)&&typeof v.id==='string'?v.id:null,mandatoryReview:true});
  }
 }
 scan('footways/roads',shard.footways?.roads,'grid-edge');
 scan('footways/bridges',shard.footways?.bridges);scan('footways/pairs',shard.footways?.pairs);scan('footways/transfers',shard.footways?.transfers);
 scan('passages',shard.passages);
 for(const [k,v] of Object.entries(shard.shopping??{}))scan('shopping/'+k,v);
 for(const [k,v] of Object.entries(shard.metro??{})){
  if(Array.isArray(v))scan('metro/'+k,v);
  else if(v&&typeof v==='object'){for(const [sub,rows] of Object.entries(v)){if(Array.isArray(rows))scan('metro/'+k+'/'+sub,rows);else if(match(rows,sub))out.push({source:'metro/'+k+'/'+sub,kind:'record',mandatoryReview:true});}}
  else if(match(v,k))out.push({source:'metro/'+k,kind:'record',mandatoryReview:true});
 }
 for(const [k,v] of Object.entries(shard.footways??{}))if(!['roads','bridges','pairs','transfers'].includes(k))scan('footways/'+k,v);
 return {district:shard.district,localSignedRefs:out,completeNationwideReferenceScan:false,oldBlockGeometry:{envelope:b.envelope,roads:b.roads,walks:b.walks,crossings:b.crossings,aprons:b.aprons},candidateBlockGeometry:{envelope:x.envelope,roads:x.roads,walks:x.walks,crossings:x.crossings,aprons:x.aprons},required:['revalidate all same-district and cross-district signed references against exact child geometry','preserve original room, plot and parking IDs, travel and route/terminal IDs; owner-approved mapping for changed actual geometry','reissue actual route distances, walk masks, crossings and terminal access only via original owners','save/lease/parking migration and fresh actual legal land proof; never infer from source locators']};
}
const boundaryOnly={sourceOnly:true,activationEligible:false,constructionEligible:false,formalWriteAuthorized:false,actualLandRights:null,actualTitleLeaseParkingRights:null,actualNavigation:null,actualOperatingCapacity:null};
export function inspectInstitutionalScaleSites({parentRoot=join(root,'development/map-versioning/rebuild/rail-map'),districtIds=null,allowRelocationPlanning=true,relocationLimit=128}={}){
 check(national&&metre===24&&Number.isSafeInteger(relocationLimit)&&relocationLimit>=0&&relocationLimit<=1024,'invalid static review scope');
 check(readFileSync(join(root,geometryPath)).equals(execFileSync('git',['show',geometryRef+':'+geometryPath],{cwd:root,maxBuffer:1024*1024})),'exact reviewed #2440 geometry source differs');
 const parent=readArtifact(parentRoot,currentSignedInstitutionScalePin),m=parent.manifest;
 const {base}=nationalIndex(),regions=world('regions.json'),hydro=world('hydrology.json'),transport=world('transport-network.json');
 check(m.sourceRevision===base.sourceRevision&&m.sourceManifestDigest===base.manifestDigest&&m.sourceGeometryVersion===base.sourceGeometryVersion&&m.seams===base.seams.length&&m.waterDigest===hash(hydro)&&m.transportDigest===hash(transport),'original land/road source changed');
 // These are the exact committed public land data, not arbitrary caller
 // supplied booleans or empty-map-cell guesses.
 const footprints=Object.groupBy(world('settlement-footprints.geojson').features,f=>f.properties.districtId),landCells=Object.groupBy(world('land-cells.json'),r=>r[0]),settlements=Object.groupBy(world('settlements.json'),r=>r.districtId),constraints=siteConstraints(hydro,transport);
 const ids=districtIds??m.districts.map(r=>r.id),results=[];
 check(Array.isArray(ids)&&ids.length>0&&ids.length<=296&&new Set(ids).size===ids.length&&ids.every(id=>m.districts.some(r=>r.id===id)),'invalid district selection');
 for(const id of ids){
  const shard=parent.district(id),ref=m.districts.find(x=>x.id===id),region=regions.find(x=>x.id===id),boundary=base.shards.find(x=>x.districtId===id);
  check(region&&boundary&&boundary.digest===ref.adminDigest&&Array.isArray(footprints[id])&&Array.isArray(landCells[id])&&Array.isArray(settlements[id]),'missing pinned district geography');
  const byId=new Map(settlements[id].map(q=>[q.id,q])),footById=new Map(footprints[id].map(q=>[q.id,q]));
  check(byId.size===settlements[id].length&&footById.size===footprints[id].length&&byId.size===footById.size,'duplicate/missing original settlement geometry');
  for(const p of shard.places){
   const q=byId.get(p.id),f=footById.get(p.id);
   check(q&&f&&q.districtId===id&&q.cityId===shard.city&&q.name===p.name&&q.kind===p.kind&&f.properties?.districtId===id&&f.properties?.id===p.id&&Math.abs(q.areaKm2-f.properties.areaKm2)<.00001,'signed place/original settlement metadata mismatch');
  }
  const land=landIndex({boundary:boundary.payload.boundary,footprints:footprints[id],landCells:landCells[id],constraints,expansionKm2:region.constructionKm2.expansion});
  const occupied=new Map(),plans=[];
  let extraUsed=0;
  function reserve(r,k){const cs=cells(r);check(cs.every(c=>!occupied.has(c)||occupied.get(c)===k),'overlapping signed or proposed block');for(const c of cs)occupied.set(c,k);}
  for(const p of shard.places)for(const r of p.blocks){reserve(r,key(p,r));if(r[8]===1)extraUsed+=ground(r);}
  check(Math.abs(extraUsed-ref.summary.streets.extraAreaM2)<.01,'original expansion budget ledger changed');
  let cachedPlace=null,siteCache=new Map();
  for(const p of shard.places)for(const r of p.blocks){
   if(![...r[5],...r[6]].some(c=>target(shard.specs[c<0?shard.legacy[-c-1]?.[1]:c])))continue;
   if(cachedPlace!==p.id){cachedPlace=p.id;siteCache=new Map();}
   const b=readBlock(shard,p,r),k=key(p,r),targets=b.lots.filter(l=>target(l.spec)).map(l=>({id:l.id,type:l.spec.type}));
   const info={district:id,settlementId:p.id,blockKey:k,parentBlock:r.slice(0,5),targets,...boundaryOnly};
   if(r[9]!=null||b.stations?.length||b.lots.some(l=>l.source?.terminalMode||l.spec.capacity?.unit==='waiting-seats')){plans.push({...info,status:'station-terminal-specialist',required:'original station, line, entrance/parking and route owner'});continue;}
   const local=localChange(shard,r,b),settlement=land.shapes.get(p.id),extra=r[8]===1;
   check(settlement,'missing original settlement geography');
   const expansionShape={contains:q=>land.expansion.some(([x,y,e,s])=>x<q[0]&&y<q[1]&&e>q[0]+q[2]&&s>q[1]+q[3])&&![...land.shapes.values()].some(s=>s.intersects(q))};
   function candidate(q){
    if(!validRect(q)||cells(q).some(c=>occupied.has(c)&&occupied.get(c)!==k))return null;
    const env=streetRect(...q);
    if((shard.metro?.terminals??[]).some(t=>Array.isArray(t.rect)&&overlaps(env,t.rect)))return null;
    if(extra&&extraUsed+ground(q)-ground(r)>region.constructionKm2.expansion*1e6+.001)return null;
    if(!land.eligible(extra?expansionShape:settlement,...q))return null;
    return layout(p,r,b,q,local);
   }
   let selected=null,mode=null,searched=0,capped=false;
   for(const q of extents(r)){selected=candidate(q);if(selected){mode=eq(q,r.slice(0,4))?'same-block-repack':'adjacent-extent-review';break;}}
   if(!selected&&allowRelocationPlanning&&!extra&&relocationLimit){
    // Do not treat unsurveyed nearby land as available; original landIndex
    // checks actual settlement polygons, district boundary, water and major
    // transport. Every original and proposed block stays reserved.
    const [x,y,w,h]=b.envelope,cx=x+w/2,cy=y+h/2,options=[];
    for(let w=1;w<=4;w++)for(let h=1;h<=4;h++){
     const maxPitch=Math.max(...local.targets.map(t=>pitch(t.candidate))),maxDepth=Math.max(...local.targets.map(t=>rowDepth(t.candidate)));
     if(!((w*840>=2*sideSetback+maxPitch&&h*720>=sideSetback+maxDepth)||(h*720>=2*sideSetback+maxPitch&&w*840>=sideSetback+maxDepth)))continue;
     const sk=w+'/'+h;if(!siteCache.has(sk))siteCache.set(sk,land.sites(p.id,w,h,1,1));
     const near=[];
     for(const a of siteCache.get(sk)){
      const q=[a.i,a.j,a.nx,a.ny];if(cells(q).some(c=>occupied.has(c)))continue;
      const v=streetRect(...q),dist=(v[0]+v[2]/2-cx)**2+(v[1]+v[3]/2-cy)**2;
      const v0={q,dist},order=(a,b)=>a.dist-b.dist||a.q[0]-b.q[0]||a.q[1]-b.q[1];
      if(near.length===relocationLimit){capped=true;if(order(v0,near[near.length-1])>=0)continue;near.pop();}
      let lo=0,hi=near.length;while(lo<hi){let mid=(lo+hi)>>>1;if(order(near[mid],v0)<=0)lo=mid+1;else hi=mid;}
      near.splice(lo,0,v0);
     }
     options.push(...near);
    }
    options.sort((a,b)=>a.dist-b.dist||ground(a.q)-ground(b.q)||a.q[0]-b.q[0]||a.q[1]-b.q[1]);
    if(options.length>relocationLimit)capped=true;
    for(const a of options.slice(0,relocationLimit)){searched++;selected=candidate(a.q);if(selected){mode='same-settlement-whole-block-relocation-review';break;}}
   }
   if(!selected){plans.push({...info,status:'campus-or-explicit-land-and-migration-required',searched,capped,priorCampusSource:'xl-map-02-d-multiparcel-campus.mjs'});continue;}
   // Old footprint remains reserved during review. New proposals never
   // displace another old or tentative block. No new building/parking ID.
   reserve(selected.trial,k);if(extra)extraUsed+=ground(selected.trial)-ground(r);
   plans.push({...info,status:mode,searched,capped,candidateBlock:selected.trial.slice(0,5),candidateRowSplit:selected.trial[5].length,parentRowSplit:r[5].length,oldGroundM2:ground(r),candidateGroundM2:ground(selected.trial),
    expanded:local.targets.map(t=>({id:t.id,type:t.type,old:t.old.frontage+'x'+t.old.depth,candidate:t.candidate.frontage+'x'+t.candidate.depth,levels:t.old.levels,oldGrossM2:t.old.grossM2,candidateGrossM2:t.candidate.grossM2,designCapacity:t.candidate.capacity,measuredSpec:t.candidate})),prospectiveAddressAndParking:mappings(b,selected.block),signedDependencies:dependencyRefs(shard,p,b,selected.block),
    required:['original road/network and rights owner review','all affected door/path/vehicle/metro and old role/save/tenancy migration','new signed child + exact map/runtime acceptance']});
  }
  results.push({district:id,sourceDigest:ref.digest,plans,counts:Object.fromEntries(Object.entries(Object.groupBy(plans,p=>p.status)).map(([k,a])=>[k,a.length]))});
 }
 return {scope:'static-institutional-envelope-site-review-v1',pin:parent.pin,sourceLandGitRef:gitRef,sourceLandBlobs:inputBlobs,geometryGitRef:geometryRef,...boundaryOnly,districts:results};
}
