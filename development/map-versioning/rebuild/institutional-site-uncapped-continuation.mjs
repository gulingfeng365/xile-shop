// Read-only full-site continuation: real signed parent, fixed joint selections,
// original land/site and native block geometry. No release/rights/allocator mutation.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {national,metre,across,deep,coreJ} from '../../../site/city2d-grid.js';
import {mapFormat,bayId} from '../../../site/city2d-map-contract.js';
import {readBlock} from '../../../site/city2d-rebuild-district.js';
import {streetX,streetY,streetRect,overlaps,pitch,rowDepth,sideSetback,verge} from '../../../site/city2d-rebuild-block.js';
import {auditBlock,emptyStats} from './placement.mjs';
import {landIndex,siteConstraints,touches} from './land.mjs';
import {nationalIndex} from './build.mjs';
import {designService} from './services.mjs';
import {readArtifact,hash} from './artifact.mjs';
import {airports} from '../../../site/city2d-rebuild-air-airport.js';
const sha=x=>createHash('sha256').update(x).digest('hex');
const currentPin=Object.freeze({...mapFormat,revision:'xl-map-02-05f56dbbb7a3b6f9ac5af2f9',manifestDigest:'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'});
const oldDims={'hospital-outpatient-and-ward':[1348,476],'multi-tenant-shopping-centre':[1276,596]};
const newDims={'hospital-outpatient-and-ward':[1964,860],'multi-tenant-shopping-centre':[2436,1076]};
const profile='v1-expanded',check=(ok,m)=>{if(!ok)throw Error(m)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const reports=Object.freeze({institution:'9ce4db5282026fce427c63f9ea045f9377c4b21479226d102d31b9ed8289bc97',school:'bdff4923a9834629a2082cf6b00be4ccff8e206ff56baa6fd630227026021b75',joint:'b83ccc17674e84569350aa2127875e5e1f8db0faa0ea613dcf0a7e0e885bb035',schoolLatest:'46f5b4c50fac5d345495e2f1ed42733ecc1b09404bd04d74ee9cf6c4adba81df',jointLatest:'f864636a293d58dca3aece3b93f9d335cf586c8468f0b481d3f939af0a3473a4',schoolMaterialized:'d162d0345f7f4d789c6c8325ae8bc1049c80b98eb67b00fb25dd48068de66c82',jointMaterialized:'d0cc9ae0a0df2d2047de4eeb1f0208aeb7422ea2f74bb6b5b12e70db9aa04c1c',inventory:'348fa7e79f17dfb566f925eb94672dd5650e56eeb33f171b414ca17a9f0a31f3'});
const inputBlobs=Object.freeze({'settlement-footprints.geojson':'10628fc45ebef2d35dac4aad3273f022d12dbb3a','settlements.json':'5809312bd9ca55ca561f0facb8d10084518b647f','land-cells.json':'f429a93e0b5109a421140a26fb83d3edc9f26b8f'});
const nativeSourcePins=Object.freeze({'site/city2d-rebuild-services.js':'1d0afa7cbb589b5f42239b22c0826599acb5a6cd25c2552ce39024cb0765468d','site/city2d-rebuild-block.js':'8dff50fb2c198b468118f01e7bc55abb241b9e2f51af06f3f70037d5a0559c98','site/city2d-rebuild-district.js':'006267b3f879071579fecc55171f2b9b16a64b5b0a07ef5149b7cc95f4c8a942','development/map-versioning/rebuild/services.mjs':'28e462c5083ba250aec043a458f8f233e0bed12d48d3bc45da8324cd3af825d1','development/map-versioning/rebuild/land.mjs':'a5c4bd4e0c46f0daf97f69ecd7d322e654d542f0669365cccc2d5b86708bec21','development/map-versioning/rebuild/placement.mjs':'85ef79dadce6acf9f1fb69059ffcd496e6386a1e6280f3f49e7fffeb2faa8d75','development/map-versioning/rebuild/build.mjs':'48c5e40fd5f16a731ab9c313cd5bed9338b3a6429aa32b348a25963778ab9520','development/map-versioning/rebuild/artifact.mjs':'0a297dbbaeefef7ae83933d12893bfb581869ab3e45f076e342727a442a116bf'});
const airportSourceHash='ba6161c514390abab3850f49a6947d6ac414872b5bccd18960cd5fddcfce66b9';
const safe={sourceOnly:true,actualLandRights:null,actualTitleLeaseParkingRights:null,actualOperatingCapacity:null,actualRoadAccess:null,actualMigrationApproval:null,activationEligible:false,constructionEligible:false,formalWriteAuthorized:false,mayActivate:false};
const shape=s=>[s.frontage,s.depth],target=s=>s?.kind==='service'&&s.cityHall!==true&&Object.hasOwn(oldDims,s.type);
const key=(p,r)=>p.id+':'+r[7]+':'+r[0]+','+r[1],ground=r=>{let b=streetRect(...r.slice(0,4));return b[2]*b[3]/metre**2};
const validRect=q=>q.length===4&&q.every(Number.isSafeInteger)&&q[0]>=0&&q[1]>=0&&q[2]>=1&&q[3]>=1&&q[2]<=4&&q[3]<=4&&q[0]+q[2]<across&&q[1]+q[3]<deep;
const validUnion=q=>q.length===4&&q.every(Number.isSafeInteger)&&q[0]>=0&&q[1]>=0&&q[2]>=1&&q[3]>=1&&q[2]<=8&&q[3]<=8&&(q[2]<=4||q[3]<=4)&&q[0]+q[2]<across&&q[1]+q[3]<deep;
const gi=(a,b)=>a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];
const cells=([i,j,nx,ny])=>{const out=[];for(let y=j;y<j+ny;y++)for(let x=i;x<i+nx;x++)out.push(y*across+x);return out;};
const readExact=(path,h)=>{const b=readFileSync(path);check(sha(b)===h,'exact input mismatch '+path);return JSON.parse(b)};
const readWorld=(root,name)=>{const b=readFileSync(join(root,'design/world',name));if(inputBlobs[name])check(createHash('sha1').update('blob '+b.length).update(Buffer.from([0])).update(b).digest('hex')===inputBlobs[name],'original land pin changed '+name);return JSON.parse(b);};
const dist=(q,old)=>{const a=streetRect(...q),b=streetRect(...old.slice(0,4));return (a[0]+a[2]/2-b[0]-b[2]/2)**2+(a[1]+a[3]/2-b[1]-b[3]/2)**2;};
const order=(a,b)=>a.d-b.d||ground(a.q)-ground(b.q)||a.q[0]-b.q[0]||a.q[1]-b.q[1]||a.q[2]-b.q[2]||a.q[3]-b.q[3];
// Exact original #2443 source helpers (including original capacity, ID and
// parking-preserving whole-block native geometry checks), copied byte-identically
// from d07dfe665be336a580dd6c2dffddb3d18b9a97a5 to avoid editing shared source.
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

// Exact #2452 V3 real signed surface and dependency helper, copied unchanged
// because the original module does not expose its private helper.
function barrierGuard(shard){
 const list=[];let secondaryExitCount=0;const pt=q=>Array.isArray(q)&&q.length===2&&q.every(Number.isFinite);
 function addPath(q,id,pad=8){if(Array.isArray(q)&&q.length>1&&q.every(pt))for(let i=1;i<q.length;i++)list.push({id,a:q[i-1],b:q[i],pad});}
 function edge(q,id){if(Array.isArray(q)&&q.length===3&&q.every(Number.isSafeInteger)&&[0,1].includes(q[2]))addPath([[streetX(q[0]),streetY(q[1])],[streetX(q[0]+1-q[2]),streetY(q[1]+q[2])]],id,verge);}
 function rect(q,id){if(Array.isArray(q)&&q.length===4&&q.every(Number.isFinite)&&q[2]>=0&&q[3]>=0)list.push({id,rect:q});}
 function station(v,id){rect(v.rect,id);addPath(v.access,id);for(const a of v.anchors??[])addPath(a.path,id);
  if(v.exits!=null)check(Array.isArray(v.exits),'malformed signed secondary exits '+id);
  for(const [i,e] of (v.exits??[]).entries()){
   const path=id+'/exits/'+i;check(Array.isArray(e?.rect)&&e.rect.length===4&&e.rect.every(Number.isFinite)&&e.rect[2]>0&&e.rect[3]>0&&pt(e.point)&&pt(e.shaft)&&Array.isArray(e.access)&&e.access.length>=2&&e.access.every(pt),'malformed signed secondary exit '+path);
   secondaryExitCount++;rect(e.rect,path+'/rect');rect([e.point[0]-8,e.point[1]-8,16,16],path+'/point');rect([e.shaft[0]-8,e.shaft[1]-8,16,16],path+'/shaft');addPath([e.point,e.shaft],path+'/surfaceApproach');addPath(e.access,path+'/access');
  }
 }
 for(const [i,q] of (shard.footways?.roads??[]).entries())edge(q,'footways/roads/'+i);
 for(const [i,q] of (shard.footways?.bridges??[]).entries())edge(q.edge,'footways/bridges/'+i);
 for(const [i,q] of (shard.metro?.links??[]).entries())edge(q,'metro/links/'+i);
 for(const [i,q] of (shard.passages??[]).entries())for(const v of q.ends??[]){rect(v.rect,'passages/'+i);if(pt(v.point)&&pt(v.shaft))addPath([v.point,v.shaft],'passages/'+i);}
 for(const [i,v] of (shard.metro?.terminals??[]).entries())station(v,'metro/terminals/'+i);
 for(const [i,v] of (shard.metro?.lines??[]).entries())for(const [k,a] of (v.stations??[]).entries())station(a,'metro/lines/'+i+'/stations/'+k);
 for(const [i,v] of (shard.metro?.city?.stations??[]).entries())station(v,'metro/city/stations/'+i);
 const hit=(q,rows)=>rows.find(v=>v.rect?overlaps(q,v.rect,.0001):touches(v.a,v.b,q[0]-v.pad,q[1]-v.pad,q[0]+q[2]+v.pad,q[1]+q[3]+v.pad))?.id??null;
 const secondary=list.filter(v=>v.id.includes('/exits/'));return {secondaryExitCount,hit:q=>hit(q,list),secondaryHit:q=>hit(q,secondary)};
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

async function airportReserves(root,sourceText){
 check(sha(sourceText)===airportSourceHash,'exact #2444 airport design source required');
 const src=sourceText.replace(/from '\.\/([^']+)'/g,(_,f)=>'from '+JSON.stringify(pathToFileURL(join(root,'site',f)).href));
 const {remoteAirportCampusCandidate}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
 const out=airports.map(s=>{
   const c=remoteAirportCampusCandidate(s.id);check(c?.mayActivate===false&&eq(c.sourcePin,currentPin),'airport candidate source differs');
   return {id:s.id,fieldDistrict:s.fieldDistrict,planningEnvelope:c.planningEnvelope,footprint:c.terminal.footprint,plaza:c.landside.plaza,street:c.landside.localStreet,portalShaft:c.landside.portalShaft,sideParking:c.futureSideReservations.publicTransportAndParking,sideService:c.futureSideReservations.serviceAndLogistics};
 });
 check(out.length===20&&new Set(out.map(x=>x.id)).size===20,'airport source coverage');return out;
}
const planSelection=(A,B,J,requireSecondaryProof=true)=>{
 const replacements=new Map(J.districts.flatMap(d=>d.selected.map(x=>[d.district+'/'+x.id,x.option.q])));
 const affected=new Set(J.districts.flatMap(d=>d.nodes.map(x=>d.district+'/'+x.id)));
 check(replacements.size===111&&affected.size===111&&(!requireSecondaryProof||J.nationalSecondaryExitCount===779),'joint selection source mismatch');
 const districts=new Map;
 for(const d of A.districts){
  const school=B.districts.find(x=>x.district===d.district);check(school?.sourceDigest===d.sourceDigest,'school pin mismatch');
  const v=[];
  for(const p of d.plans.filter(x=>x.candidateBlock)){
   const id='institution:'+p.blockKey,k=d.district+'/'+id,q=replacements.get(k)??p.candidateBlock.slice(0,4);
   check(!affected.has(k)||replacements.has(k),'lost joint institution');
   v.push({id,kind:'institution',q,source:p});
  }
  for(const p of school.rows.filter(x=>x.candidate?.q)){
   const id='school:'+p.sourceId,k=d.district+'/'+id,q=replacements.get(k)??p.candidate.q;
   check(!affected.has(k)||replacements.has(k),'lost joint school');
   v.push({id,kind:'school',q,source:p});
  }
  check(v.every((p,i)=>v.slice(0,i).every(x=>!gi(x.q,p.q))),'fixed selected conflict');
  districts.set(d.district,v);
 }
 return districts;
};
function actualExitGeometry(shard){
 const out=[];
 function station(s){
  for(const e of s.exits??[]){
   check(Array.isArray(e.rect)&&e.rect.length===4&&e.rect.every(Number.isFinite)&&e.rect[2]>0&&e.rect[3]>0&&Array.isArray(e.point)&&Array.isArray(e.shaft)&&Array.isArray(e.access),'invalid signed exit');
   out.push({rect:e.rect,point:e.point,shaft:e.shaft,access:e.access});
  }
 }
 for(const s of shard.metro?.terminals??[])station(s);
 for(const l of shard.metro?.lines??[])for(const s of l.stations??[])station(s);
 for(const s of shard.metro?.city?.stations??[])station(s);return out;
}
function globalExitHit(e,r){
 const p=q=>q[0]>=r[0]-8&&q[0]<=r[0]+r[2]+8&&q[1]>=r[1]-8&&q[1]<=r[1]+r[3]+8;
 const seg=(a,b)=>touches(a,b,r[0]-8,r[1]-8,r[0]+r[2]+8,r[1]+r[3]+8);
 return overlaps(r,e.rect,.0001)||p(e.point)||p(e.shaft)||seg(e.point,e.shaft)||e.access.some((x,i)=>i>0&&seg(e.access[i-1],x));
}
function allFixedReplayed(parent,inventory,root,A,current,oldSelection){
 const m=parent.manifest;let institution=0,school=0,reviewed=0,changed=0,allExits=[];
 for(const d of A.districts){
  const ref=m.districts.find(x=>x.id===d.district),iv=inventory.rows.find(x=>x.district===d.district),p=parent.district(d.district);
  check(ref?.digest===d.sourceDigest&&iv?.originalDigest===d.sourceDigest,'signed inventory parent identity');
  const a=current.get(d.district),old=oldSelection.get(d.district);
  check(eq(a.map(x=>[x.id,x.q]),old.map(x=>[x.id,x.q])),'latest school/joint coordinate differs from materialized inputs');
  institution+=a.filter(x=>x.kind==='institution').length;school+=a.filter(x=>x.kind==='school').length;
  allExits.push(...actualExitGeometry(p));
  const review=readExact(join(root,'reviews',d.district+'.json'),iv.reviewDigest);
  check(review.originalDigest===ref.digest&&review.district===d.district&&review.unsignedCandidateDigest===iv.unsignedCandidateDigest,'materialized review proof differs');reviewed++;
  if(iv.unsignedCandidateDigest!==iv.originalDigest){
   const child=readExact(join(root,'changed-districts',d.district+'.json'),iv.unsignedCandidateDigest);changed++;
   const actual=a.filter(x=>x.kind==='institution');
   check(review.selected.length===actual.length&&review.selected.every(x=>actual.some(v=>v.source.blockKey===x.blockKey)),'materialized chosen institution set differs');
   for(const n of actual){
    const p=child.places.find(v=>v.id===n.source.settlementId),r=p?.blocks.find(r=>eq(r.slice(0,4),n.q)&&r[7]===Number(n.source.blockKey.split(':').at(-2)));
    check(r,'materialized fixed block not present '+n.id);
    const b=readBlock(child,p,r);
    check(n.source.targets.every(t=>b.lots.some(l=>l.id===t.id&&l.spec.type===t.type&&l.spec.institutionalEnvelope===profile)),'materialized identity/type changed');
   }
  }else check(!a.some(x=>x.kind==='institution')&&!review.selected.length,'fixed institution absent from materialized child');
 }
 check(institution===464&&school===1822&&reviewed===296&&changed===287&&allExits.length===779,'fixed source totals differ');
 return {institution,school,reviewed,changed,allExits};
}
// Two contiguous compact serial segments are a review-only physical campus
// alternative. Both are independent native <=4x4 blocks, no fake large block,
// no new door or room IDs and no current signed shard mutation.
function segmentLayout(work,p,old,codes,first,q,preferredAxis,preferredSplit){
 if(!codes.length||!validRect(q))return null;
 const splits=Array.from({length:codes.length+1},(_,i)=>i).sort((a,b)=>Math.abs(a-preferredSplit)-Math.abs(b-preferredSplit)||a-b);
 for(const axis of [preferredAxis,1-preferredAxis])for(const split of splits){
  const raw=[...q,axis,codes.slice(0,split),codes.slice(split),first];
  try{const b=readBlock(work,p,raw);auditBlock(b,emptyStats());
   if(b.lots.length!==old.length||b.lots.some((l,i)=>{const o=old[i];return l.id!==o.id||l.plotId!==o.plotId||l.settlementId!==o.settlementId||l.bays.length<o.bays.length;}))continue;
   return {raw,block:b};
  }catch{continue;}
 }return null;
}
function pairLayout(p,r,b,q,c){
 for(const axis of [0,1]){
  const size=q[axis+2];if(size<2||size>8||q[3-axis]>4)continue;
  for(let split=Math.max(1,size-4);split<=Math.min(4,size-1);split++){
   const a=q.slice(),z=q.slice();a[axis+2]=split;z[axis]+=split;z[axis+2]-=split;
   for(let n=1;n<c.codes.length;n++){
    const A=segmentLayout(c.work,p,b.lots.slice(0,n),c.codes.slice(0,n),r[7],a,r[4],Math.min(n,r[5].length));if(!A)continue;
    const B=segmentLayout(c.work,p,b.lots.slice(n),c.codes.slice(n),A.block.end,z,r[4],Math.max(0,r[5].length-n));if(!B||B.block.end!==b.end)continue;
    const both={lots:[...A.block.lots,...B.block.lots],end:B.block.end};
    if(both.lots.some((l,i)=>l.id!==b.lots[i].id)||gi(a,z))continue;
    return {rawBlocks:[A.raw,B.raw],block:both,componentBlocks:[a,z],serialBreak:A.block.end};
   }
  }
 }return null;
}
function deltaSpecs(shard,c){
 const appendSpecs=c.work.specs.slice(shard.specs.length).map((spec,i)=>({index:shard.specs.length+i,spec}));
 const legacyUpdates=c.work.legacy.flatMap((candidate,i)=>eq(candidate,shard.legacy[i])?[]:[{index:i,old:shard.legacy[i],candidate}]);
 return {appendSpecs,legacyUpdates,specIndexScope:'original-district-parent-only-reintern-before-unified-child'};
}
export async function continueRealInstitutionSites({sourceRoot,parentRoot,materializedRoot,institutionReport,schoolReport,jointReport,schoolMaterializedReport,jointMaterializedReport,schoolLatestReport,jointLatestReport,airportSourceText,progress=null}={}){
 check(national&&metre===24&&sourceRoot&&parentRoot&&materializedRoot&&typeof airportSourceText==='string','real signed static source roots required');
 sourceRoot=resolve(sourceRoot);
 for(const [p,h] of Object.entries(nativeSourcePins))check(sha(readFileSync(join(sourceRoot,p)))===h,'native original source differs '+p);
 const A=readExact(institutionReport,reports.institution),B=readExact(schoolReport,reports.school),J=readExact(jointReport,reports.joint),B0=readExact(schoolMaterializedReport,reports.schoolMaterialized),J0=readExact(jointMaterializedReport,reports.jointMaterialized),B4=readExact(schoolLatestReport,reports.schoolLatest),J4=readExact(jointLatestReport,reports.jointLatest),inv=readExact(join(materializedRoot,'draft-inventory.json'),reports.inventory),parent=readArtifact(parentRoot,currentPin),m=parent.manifest;
 check([A,B,J,B0,J0,B4,J4].every(x=>eq(x.pin,parent.pin))&&eq(inv.parentPin,parent.pin)&&A.districts.length===296&&B.districts.length===296&&B0.districts.length===296,'same signed pin required');
 check(eq(B.districts,B4.districts)&&eq(J.districts,J4.districts),'V4 source rows changed, rerun joint geometry review');
 const fixed=planSelection(A,B4,J4),prior=planSelection(A,B0,J0,false),fixedProof=allFixedReplayed(parent,inv,materializedRoot,A,fixed,prior),air=await airportReserves(sourceRoot,airportSourceText);
 const {base}=nationalIndex(),regions=readWorld(sourceRoot,'regions.json'),hydro=readWorld(sourceRoot,'hydrology.json'),transport=readWorld(sourceRoot,'transport-network.json');
 check(m.sourceRevision===base.sourceRevision&&m.sourceManifestDigest===base.manifestDigest&&m.sourceGeometryVersion===base.sourceGeometryVersion&&m.seams===base.seams.length&&m.waterDigest===hash(hydro)&&m.transportDigest===hash(transport),'original national land/road source changed');
 const footprints=Object.groupBy(readWorld(sourceRoot,'settlement-footprints.geojson').features,f=>f.properties.districtId),landCells=Object.groupBy(readWorld(sourceRoot,'land-cells.json'),r=>r[0]),settlements=Object.groupBy(readWorld(sourceRoot,'settlements.json'),r=>r.districtId),constraints=siteConstraints(hydro,transport);
 const districts=[];let targets=0,stationExcluded=0;
 for(const d of A.districts){
  stationExcluded+=d.plans.filter(x=>x.status==='station-terminal-specialist').length;
  const unresolved=d.plans.filter(x=>x.status==='campus-or-explicit-land-and-migration-required');
  if(!unresolved.length)continue;
  const id=d.district,shard=parent.district(id),ref=m.districts.find(x=>x.id===id),region=regions.find(x=>x.id===id),boundary=base.shards.find(x=>x.districtId===id),land=landIndex({boundary:boundary.payload.boundary,footprints:footprints[id],landCells:landCells[id],constraints,expansionKm2:region.constructionKm2.expansion});
  check(ref.digest===d.sourceDigest&&boundary.digest===ref.adminDigest,'target land proof differs');
  const originalById=new Map(settlements[id].map(s=>[s.id,s])),footById=new Map(footprints[id].map(s=>[s.id,s]));
  for(const p of shard.places){const o=originalById.get(p.id),f=footById.get(p.id);check(o&&f&&o.districtId===id&&o.cityId===shard.city&&o.name===p.name&&o.kind===p.kind&&f.properties?.districtId===id&&f.properties?.id===p.id&&Math.abs(o.areaKm2-f.properties.areaKm2)<.00001,'signed settlement identity');}
  const occupied=new Map(),reserved=new Set(),chosen=[],cache=new Map(),barrier=barrierGuard(shard);
  for(const p of shard.places)for(const r of p.blocks)for(const c of cells(r)){check(!occupied.has(c),'overlapping original signed blocks');occupied.set(c,key(p,r));}
  for(const f of fixed.get(id))for(const c of cells(f.q))reserved.add(c);
  const origins=(r,w,h)=>[r[1],coreJ-h,coreJ-h+1,coreJ,coreJ+1].filter(y=>y>0&&y+h<deep-1).map(y=>[r[0],y,w,h]);
  const free=(q,k,allowOwn=false)=>cells(q).every(c=>!reserved.has(c)&&(!occupied.has(c)||allowOwn&&occupied.get(c)===k));
  const noBarrier=q=>{const r=streetRect(...q);return !barrier.hit(r)&&!fixedProof.allExits.some(e=>globalExitHit(e,r))&&!air.some(a=>[a.planningEnvelope,a.footprint,a.plaza,a.street,a.portalShaft,a.sideParking,a.sideService].some(x=>overlaps(r,x,.0001)));};
  const sites=(p,w,h)=>{const k=p.id+'/'+w+'/'+h;if(!cache.has(k))cache.set(k,land.sites(p.id,w,h,1,1));return cache.get(k);};
  // All old blocks remain reserved. A target's own original cells can be
  // considered only for its own adjacent extent, never for someone else.
  // Whole-site shapes are screened against real native layout before any
  // search; complete geometric site list has no arbitrary 128 result cap.
  for(const old of unresolved.sort((a,b)=>order({q:a.parentBlock.slice(0,4),d:-a.targets.length},{q:b.parentBlock.slice(0,4),d:-b.targets.length})||a.blockKey.localeCompare(b.blockKey))){
   const p=shard.places.find(x=>x.id===old.settlementId),r=p?.blocks.find(x=>key(p,x)===old.blockKey);
   check(r&&eq(r.slice(0,5),old.parentBlock)&&!r[9]&&old.searched===128&&old.capped===true,'unexpected unresolved or station block');
   const b=readBlock(shard,p,r),c=localChange(shard,r,b),settlement=land.shapes.get(p.id);
   check(!b.stations?.length&&!b.lots.some(l=>l.source?.terminalMode||l.spec.capacity?.unit==='waiting-seats'),'protected station/terminal excluded');
   check(eq(c.targets.map(x=>({id:x.id,type:x.type})),old.targets)&&settlement,'exact original institutional target set differs');
   targets+=old.targets.length;
   const stats={eligibleWholeShapeVariants:0,eligiblePairShapeVariants:0,originalSitesEnumerated:0,occupiedSkipped:0,protectedRoadAirportExitSkipped:0,layoutRejected:0,eligibleGeometry:0,wholeSearchComplete:true,pairSearchComplete:false};
   let best=null;
   function evaluate(q,mode,allowOwn=false){
    if(!free(q,old.blockKey,allowOwn)){stats.occupiedSkipped++;return null;}
    if(!land.eligible(settlement,...q)||!noBarrier(q)){stats.protectedRoadAirportExitSkipped++;return null;}
    const f=mode==='pair'?pairLayout(p,r,b,q,c):layout(p,r,b,q,c);if(!f){stats.layoutRejected++;return null;}
    stats.eligibleGeometry++;
    return {q,d:dist(q,r),kind:mode,allowOwn,f};
   }
   function accept(v){if(v&&(!best||order(v,best)<0))best=v;}
   // No expansion outside original settlement shape. Extra original land
   // requires its own original expansion ledger authority; preserve rather
   // than silently consuming its budget or inventing a site.
   if(r[8]!==1){
    for(const q of extents(r))accept(evaluate(q,'whole',true));
    for(let w=1;w<=4;w++)for(let h=1;h<=4;h++){
     // At the actual source origin this checks native width/height and all
     // co-lot/parking requirements only; it is NOT land approval.
     if(!origins(r,w,h).some(q=>layout(p,r,b,q,c)))continue;
     stats.eligibleWholeShapeVariants++;
     const candidates=sites(p,w,h);stats.originalSitesEnumerated+=candidates.length;
     for(const v of candidates){const q=[v.i,v.j,v.nx,v.ny],d=dist(q,r);if(best&&order({q,d},best)>=0)continue;accept(evaluate(q,'whole'))}
    }
    if(!best){
     // Multi-parcel fallback: every component is <=4x4 native, serial
     // ordering preserved. Restrict to at most two touching original-grid
     // blocks; no new large-block native format, no invented identities.
     stats.pairSearchComplete=true;
     for(let w=1;w<=8;w++)for(let h=1;h<=8;h++){
      if(w===1&&h===1||w>4&&h>4)continue;
      if(!origins(r,w,h).some(q=>validUnion(q)&&pairLayout(p,r,b,q,c)))continue;
      stats.eligiblePairShapeVariants++;
      const candidates=sites(p,w,h);stats.originalSitesEnumerated+=candidates.length;
      for(const v of candidates){const q=[v.i,v.j,v.nx,v.ny],d=dist(q,r);if(best&&order({q,d},best)>=0)continue;accept(evaluate(q,'pair'))}
     }
    }
   }
   if(!best){chosen.push({district:id,settlementId:p.id,blockKey:old.blockKey,parentBlock:r.slice(0,5),targets:old.targets,status:r[8]===1?'extra-land-original-owner-required':'same-settlement-native-shapes-exhausted-candidate-land-or-campus-owner-required',stats,...safe});continue;}
   const f=best.f,rawBlocks=best.kind==='pair'?f.rawBlocks:[f.trial];
   for(const q of best.kind==='pair'?f.componentBlocks:[best.q]){check(free(q,old.blockKey,best.allowOwn)&&noBarrier(q)&&land.eligible(settlement,...q),'final candidate changed');}
   for(const z of cells(best.q))reserved.add(z);
   const next=f.block;
   const area=c.targets.map(x=>({id:x.id,type:x.type,oldGrossM2:x.old.grossM2,candidateGrossM2:x.candidate.grossM2,originalCapacity:x.old.capacity,candidateCapacity:x.candidate.capacity}));
   const result={district:id,settlementId:p.id,blockKey:old.blockKey,parentBlock:r.slice(0,5),targets:old.targets,status:best.kind==='pair'?'two-native-block-campus-review':best.allowOwn?'own-adjacent-repack-review':'unbounded-same-settlement-whole-block-review',candidateUnion:best.q,candidateRawBlocks:rawBlocks,displacementSquared:best.d,originalSiteRetained:true,allOriginalLotsPreserved:b.lots.length,area,...deltaSpecs(shard,c),prospectiveAddressAndParking:mappings(b,next),localSignedDependencyLocators:localDependencyLocators(shard,p.id,b.lots.map(l=>l.id),[b.envelope,streetRect(...best.q)]),completeNationwideDependencyProof:false,stats,...safe};
   chosen.push(result);
  }
  districts.push({district:id,sourceDigest:ref.digest,plans:chosen});
  progress?.(id,chosen.length,chosen.filter(p=>p.candidateUnion).length);
 }
 check(targets===149&&districts.reduce((n,d)=>n+d.plans.length,0)===148&&stationExcluded===22,'original unresolved district/target scope changed');
 const candidates=districts.flatMap(d=>d.plans.filter(p=>p.candidateUnion));
 for(const d of districts){const a=d.plans.filter(p=>p.candidateUnion);check(a.every((p,i)=>a.slice(0,i).every(x=>!gi(x.candidateUnion,p.candidateUnion))&&fixed.get(d.district).every(x=>!gi(x.q,p.candidateUnion))),'final candidate union overlap');}
 return {scope:'uncapped-original-land-remaining-institution-source-v1',pin:parent.pin,sourceInputs:reports,fixedProof:{institution:fixedProof.institution,school:fixedProof.school,reviewed:fixedProof.reviewed,changed:fixedProof.changed,secondaryExitCount:fixedProof.allExits.length,airportReservations:air},targets,stationExcluded,selectedBlocks:candidates.length,selectedInstitutions:candidates.reduce((n,p)=>n+p.targets.length,0),districts,...safe};
}
