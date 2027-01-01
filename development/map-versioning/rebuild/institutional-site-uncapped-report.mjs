// Exact native replay of already-found unsigned relocation candidates. Only
// source material for root's existing single-block or new split-block review.
// Direct API only replays native geometry against signed original shard bytes.
// It CANNOT certify land, protected-site barriers, or the original search.
// Independently authenticate the compact search artifact before extracting a row.
import {createHash} from 'node:crypto';
import {readBlock} from '../../../site/city2d-rebuild-district.js';
import {streetX,streetY,streetRect,overlaps,pitch,rowDepth,sideSetback} from '../../../site/city2d-rebuild-block.js';
import {bayId} from '../../../site/city2d-map-contract.js';
import {auditBlock,emptyStats} from './placement.mjs';
import {designService} from './services.mjs';
import {touches} from './land.mjs';
const h=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),sha=b=>createHash('sha256').update(b).digest('hex');
const oldDims={'hospital-outpatient-and-ward':[1348,476],'multi-tenant-shopping-centre':[1276,596]},newDims={'hospital-outpatient-and-ward':[1964,860],'multi-tenant-shopping-centre':[2436,1076]},profile='v1-expanded';
const check=(ok,m)=>{if(!ok)throw Error(m)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),shape=s=>[s.frontage,s.depth],target=s=>s?.kind==='service'&&s.cityHall!==true&&Object.hasOwn(oldDims,s.type),key=(p,r)=>p.id+':'+r[7]+':'+r[0]+','+r[1];
const noAuthority={sourceOnly:true,actualLandRights:null,actualTitleLeaseParkingRights:null,actualOperatingCapacity:null,actualRoadAccess:null,actualMigrationApproval:null,activationEligible:false,constructionEligible:false,formalWriteAuthorized:false,mayActivate:false};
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
function mappings(b,x){
 return b.lots.map((a,i)=>{const n=x.lots[i];return {id:a.id,plotId:a.plotId,old:{point:a.point,rect:a.rect,parcel:a.parcel,threshold:a.threshold,facing:a.facing,approach:a.approach,sidewalk:a.sidewalk,corner:a.corner},candidate:{point:n.point,rect:n.rect,parcel:n.parcel,threshold:n.threshold,facing:n.facing,approach:n.approach,sidewalk:n.sidewalk,corner:n.corner},
  parking:a.bays.map((old,j)=>({id:bayId(a.id,j+1),old,candidate:n.bays[j]})),newParkingNotAssigned:n.bays.length-a.bays.length};});
}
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
// Recompute local signed dependency locators at each alternative. The old
// source report remains evidence but its proposed coordinates are not reused
// as a new route proof. Cross-district and legal owner review remain open.
function localDependencyLocators(shard,settlement,ids,envelopes){
 const keys=new Set(ids),pt=q=>Array.isArray(q)&&q.length===2&&q.every(Number.isFinite);
 const segment=(a,b)=>pt(a)&&pt(b)&&envelopes.some(q=>touches(a,b,q[0],q[1],q[0]+q[2],q[1]+q[3]));
 const point=q=>pt(q)&&envelopes.some(r=>q[0]>=r[0]&&q[0]<=r[0]+r[2]&&q[1]>=r[1]&&q[1]<=r[1]+r[3]);
 const rect=q=>Array.isArray(q)&&q.length===4&&q.every(Number.isFinite)&&q[2]>=0&&q[3]>=0&&envelopes.some(r=>overlaps(q,r,.0001));
 const path=q=>Array.isArray(q)&&q.length>0&&q.every(pt)&&(q.some(point)||q.some((v,i)=>i>0&&segment(q[i-1],v)));
 const edge=q=>Array.isArray(q)&&q.length===3&&q.every(Number.isSafeInteger)&&[0,1].includes(q[2])&&segment([streetX(q[0]),streetY(q[1])],[streetX(q[0]+1-q[2]),streetY(q[1]+q[2])]);
 function match(v,k=''){
  if(typeof v==='string')return v===settlement||keys.has(v)||(v.includes(':')&&keys.has(v.split(':')[0]));
  if(!v||typeof v!=='object')return false;
  if(k==='edge'&&edge(v)||k==='rect'&&rect(v)||['point','shaft','platform','start','end'].includes(k)&&point(v)||['path','access','track','returnTrack','channel','walk','points','polyline'].includes(k)&&path(v))return true;
  if(k==='corner'&&Array.isArray(v)&&v.length===4&&v.every(Number.isSafeInteger)&&point([streetX(v[0]),streetY(v[1])]))return true;
  return Object.entries(v).some(([key,q])=>match(q,key));
 }
 const out=[];
 function scan(s,list,grid=false){if(Array.isArray(list))for(const [i,v] of list.entries())if((grid&&edge(v))||match(v))out.push(s+'/'+i);}
 for(const [k,v] of Object.entries(shard.footways??{}))scan('footways/'+k,v,k==='roads');
 scan('passages',shard.passages);
 for(const [k,v] of Object.entries(shard.shopping??{}))scan('shopping/'+k,v);
 for(const [k,v] of Object.entries(shard.metro??{})){if(Array.isArray(v))scan('metro/'+k,v,k==='links');else if(v&&typeof v==='object')for(const [sub,rows] of Object.entries(v))scan('metro/'+k+'/'+sub,rows);}
 return out;
}

function grid(q){return Array.isArray(q)&&q.length===4&&q.every(Number.isSafeInteger)&&q[0]>=0&&q[1]>=0&&q[2]>0&&q[3]>0;}
function checkComponents(raw,union){
 check(grid(union)&&raw.length>=1&&raw.length<=2,'invalid union or block count');
 const cells=new Set();for(const r of raw){const q=r.slice(0,4);check(grid(q)&&q[2]<=4&&q[3]<=4&&q[0]>=union[0]&&q[1]>=union[1]&&q[0]+q[2]<=union[0]+union[2]&&q[1]+q[3]<=union[1]+union[3],'non-native or outside union');
 for(let y=q[1];y<q[1]+q[3];y++)for(let x=q[0];x<q[0]+q[2];x++){const k=x+':'+y;check(!cells.has(k),'overlapping campus component');cells.add(k);}}
 check(cells.size===union[2]*union[3],'noncontiguous campus components');
}
/** Geometry-only: raw districtPlan is not an authenticated search or land/protection proof. */
export function replayRemainingInstitutionDistrict({previousBytes,districtPlan,parentManifestBytes}){
 const manifest=JSON.parse(parentManifestBytes);
 check(sha(parentManifestBytes)==='306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27','signed parent manifest differs');
 const m=manifest.districts.find(r=>r.id===districtPlan.district);
 check(m?.digest===districtPlan.sourceDigest&&sha(previousBytes)===m.digest&&Buffer.byteLength(previousBytes)===m.bytes,'signed district bytes differ');
 const old=JSON.parse(previousBytes),plans=[];
 for(const x of districtPlan.plans){
  check(x.activationEligible===false&&x.constructionEligible===false&&x.formalWriteAuthorized===false&&x.actualLandRights===null&&x.candidateUnion,'unsigned original continuation plan required');
  const p=old.places.find(p=>p.id===x.settlementId),r=p?.blocks.find(r=>key(p,r)===x.blockKey);
  check(r&&eq(r.slice(0,5),x.parentBlock)&&r[8]!==1&&!r[9],'actual source compact block differs');
  const b=readBlock(old,p,r),c=localChange(old,r,b),targets=c.targets.map(z=>({id:z.id,type:z.type}));
  check(eq(targets,x.targets)&&b.lots.length===x.allOriginalLotsPreserved,'original targets or co-lot count differs');
  const appendSpecs=c.work.specs.slice(old.specs.length).map((spec,i)=>({index:old.specs.length+i,spec}));
  const legacyUpdates=c.work.legacy.flatMap((candidate,i)=>eq(candidate,old.legacy[i])?[]:[{index:i,old:old.legacy[i],candidate}]);
  check(eq(x.appendSpecs,appendSpecs)&&eq(x.legacyUpdates,legacyUpdates),'exact expanded specs or legacy updates changed');
  const raw=x.candidateRawBlocks;checkComponents(raw,x.candidateUnion);
  check(raw.length===(x.status==='two-native-block-campus-review'?2:1),'raw block vs candidate type mismatch');
  check(eq(raw.flatMap(r=>[...r[5],...r[6]]),c.codes),'original compact lot order or proposed codes changed');
  let serial=r[7],parts=[];
  for(const z of raw){check(z[7]===serial&&!z[9]&&(!z[8]||z[8]===0),'compact native serial boundary or protected station changed');const n=readBlock(c.work,p,z);auditBlock(n,emptyStats());serial=n.end;parts.push(n);}
  const next={lots:parts.flatMap(q=>q.lots),end:serial};
  check(serial===b.end&&next.lots.length===b.lots.length&&next.lots.every((q,i)=>{
    const o=b.lots[i],t=c.targets.find(x=>x.id===o.id);return q.id===o.id&&q.plotId===o.plotId&&q.settlementId===o.settlementId&&q.bays.length>=o.bays.length&&eq(q.spec,t?.candidate??o.spec)
  }),'serial, original identity, existing parking or measured spec changed');
  const prospectiveAddressAndParking=mappings(b,next);
  const localSignedDependencyLocators=localDependencyLocators(old,p.id,b.lots.map(l=>l.id),[b.envelope,streetRect(...x.candidateUnion)]);
  check(h(prospectiveAddressAndParking)===x.addressSHA&&prospectiveAddressAndParking.length===x.addressCount&&localSignedDependencyLocators.length===x.localDependencyCount,'full geometry replay differs from original run');
  const deps=parts.map(n=>dependencyRefs(old,p,b,n));
  const localSignedRefs=[...new Map([...localSignedDependencyLocators.map(source=>({source,kind:'record',recordId:null,mandatoryReview:true})),...deps.flatMap(d=>d.localSignedRefs)].map(v=>[v.source, v])).values()];
  const expanded=c.targets.map(t=>({id:t.id,type:t.type,old:t.old.frontage+'x'+t.old.depth,candidate:t.candidate.frontage+'x'+t.candidate.depth,levels:t.old.levels,oldGrossM2:t.old.grossM2,candidateGrossM2:t.candidate.grossM2,designCapacity:t.candidate.capacity,measuredSpec:t.candidate}));
  const componentRows=raw.map(z=>({candidateBlock:z.slice(0,5),candidateRowSplit:z[5].length,first:z[7],rawBlock:z}));
  plans.push({...x,continuationStatus:x.status,status:raw.length===1?'same-settlement-whole-block-relocation-review':'two-native-block-campus-review',
    candidateBlock:raw.length===1?raw[0].slice(0,5):null,candidateRowSplit:raw.length===1?raw[0][5].length:null,parentRowSplit:r[5].length,
    originalRawBlock:r,originalRawBlockDigest:h(r),candidateComponents:componentRows,
    oldGroundM2:b.envelope[2]*b.envelope[3]/576,candidateGroundM2:parts.reduce((n,b)=>n+b.envelope[2]*b.envelope[3]/576,0),
    expanded,prospectiveAddressAndParking,localSignedDependencyLocators,
    signedDependencies:{district:old.district,localSignedRefs,completeNationwideReferenceScan:false,oldBlockGeometry:deps[0].oldBlockGeometry,candidateBlockGeometry:raw.length===1?deps[0].candidateBlockGeometry:null,candidateComponentGeometries:deps.map(d=>d.candidateBlockGeometry),required:deps[0].required},
    completeNationwideDependencyProof:false,required:['original legal land and traffic owner review','complete signed local/cross-district road and transit compatibility, public access, parcel titles and actual original address/parking/role/save migration','fresh signed child and actual official acceptance'],...noAuthority});
 }
 return {district:old.district,sourceDigest:m.digest,plans,...noAuthority};
}
