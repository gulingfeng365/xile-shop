// Static candidate resolution, no map signing, publication, property rights
// or active placement. Actual inputs are immutable exact prior source reports.
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {national,metre,across,deep} from '../../../site/city2d-grid.js';
import {streetX,streetY,streetRect,sideSetback,verge,overlaps} from '../../../site/city2d-rebuild-block.js';
import {readBlock} from '../../../site/city2d-rebuild-district.js';
import {bayId} from '../../../site/city2d-map-contract.js';
import {landIndex,siteConstraints,touches} from './land.mjs';
import {nationalIndex} from './build.mjs';
import {auditBlock,emptyStats} from './placement.mjs';
import {readArtifact,hash} from './artifact.mjs';
const root=fileURLToPath(new URL('../../../',import.meta.url)),landRef='c8fab364ad3578ce7b1b39015c719ab1da1a7d11';
const actualPin={world:'YD',major:1,minor:0,frame:'XL-KM-SE-1',unitsPerMetre:24,revision:'xl-map-02-05f56dbbb7a3b6f9ac5af2f9',manifestDigest:'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'};
const expectedInputs={institution:'9ce4db5282026fce427c63f9ea045f9377c4b21479226d102d31b9ed8289bc97',school:'46f5b4c50fac5d345495e2f1ed42733ecc1b09404bd04d74ee9cf6c4adba81df'};
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),check=(ok,e)=>{if(!ok)throw Error(e);};
const noAuthority={actualLandRights:null,actualPlacement:null,actualRoadAccess:null,actualMigrationApproval:null,formalWriteAuthorized:false,mayActivate:false};
const gi=(a,b)=>a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];
const cellKey=(i,j)=>j*across+i;
function cells([i,j,nx,ny]){const a=[];for(let y=j;y<j+ny;y++)for(let x=i;x<i+nx;x++)a.push(cellKey(x,y));return a;}
const validGeneral=q=>Array.isArray(q)&&q.length===4&&q.every(Number.isSafeInteger)&&q[0]>=0&&q[1]>=0&&q[2]>0&&q[3]>0&&q[0]+q[2]<=across&&q[1]+q[3]<=deep;
const valid=q=>q.length>=4&&q.slice(0,4).every(Number.isSafeInteger)&&q[0]>0&&q[1]>0&&q[2]>0&&q[3]>0&&q[2]<=12&&q[3]<=12&&q[0]+q[2]<across-1&&q[1]+q[3]<deep-1;
const order=(a,b)=>a<b?-1:a>b?1:0;
const shift=(r,d)=>[r[0]+d[0],r[1]+d[1],r[2],r[3]],inside=(a,b)=>a[0]>=b[0]&&a[1]>=b[1]&&a[0]+a[2]<=b[0]+b[2]&&a[1]+a[3]<=b[1]+b[3];
function readExact(path,expected){const b=readFileSync(path);check(createHash('sha256').update(b).digest('hex')===expected,'original input artifact digest differs');return JSON.parse(b);}
const world=name=>JSON.parse(execFileSync('git',['show',landRef+':design/world/'+name],{cwd:root,maxBuffer:128*1024*1024}));
function blockKey(p,r){return p.id+':'+r[7]+':'+r[0]+','+r[1];}
function mappings(b,x){return b.lots.map((a,i)=>{const n=x.lots[i],fields=l=>({point:l.point,rect:l.rect,parcel:l.parcel,threshold:l.threshold,facing:l.facing,approach:l.approach,sidewalk:l.sidewalk,corner:l.corner});return {id:a.id,plotId:a.plotId,old:fields(a),candidate:fields(n),parking:a.bays.map((old,j)=>({id:bayId(a.id,j+1),old,candidate:n.bays[j]})),newParkingNotAssigned:n.bays.length-a.bays.length};});}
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
function institutionGeometry(shard,p,v){
 const r=p.blocks.find(r=>blockKey(p,r)===v.blockKey);
 check(r&&eq(r.slice(0,5),v.parentBlock)&&r[8]!==1&&!r[9]&&v.status==='same-settlement-whole-block-relocation-review','unsupported original institution relocation');
 const b=readBlock(shard,p,r),work={...shard,specs:shard.specs.slice(),legacy:shard.legacy.slice()},codes=[...r[5],...r[6]],appendSpecs=[],legacyUpdates=[];
 for(let i=0;i<b.lots.length;i++){
  const t=v.expanded.find(x=>x.id===b.lots[i].id);if(!t)continue;
  const spec=t.measuredSpec;check(spec?.institutionalEnvelope==='v1-expanded','original measured institutional spec missing');
  let n=work.specs.findIndex(x=>eq(x,spec));if(n<0){n=work.specs.push(spec)-1;appendSpecs.push({index:n,spec});}
  if(codes[i]<0){const k=-codes[i]-1;work.legacy[k]=work.legacy[k].slice();work.legacy[k][1]=n;legacyUpdates.push({index:k,old:shard.legacy[k],candidate:work.legacy[k]});}else codes[i]=n;
 }
 const split=v.candidateRowSplit,axis=v.candidateBlock[4];
 function evaluate(q){
  const raw=[...q.slice(0,4),axis,codes.slice(0,split),codes.slice(split),r[7],...r.slice(8)];
  try{const x=readBlock(work,p,raw);auditBlock(x,emptyStats());if(x.end!==b.end||x.lots.length!==b.lots.length||x.lots.some((l,i)=>{const o=b.lots[i];return l.id!==o.id||l.plotId!==o.plotId||l.settlementId!==o.settlementId||l.bays.length<o.bays.length;}))return null;
   return {rawBlock:raw,appendSpecs,legacyUpdates,specIndexScope:'original-district-parent-only-reintern-before-unified-child',prospectiveAddressAndParking:mappings(b,x),localSignedDependencyLocators:localDependencyLocators(shard,p.id,b.lots.map(l=>l.id),[b.envelope,x.envelope]),completeNationwideDependencyProof:false};
  }catch{return null;}
 }
 check(evaluate(v.candidateBlock),'original institution candidate no longer decodes');
 return evaluate;
}
function schoolGeometry(shard,p,v){
 check(v.candidate&&v.requiresMultiBlockOwner&&v.state==='whole-campus-relocation-geometric-candidate','not original school relocation source');
 let old=null;for(const r of p.blocks){if(!eq(r.slice(0,5),v.oldBlock))continue;old=readBlock(shard,p,r).lots.find(l=>l.id===v.sourceId);if(old)break;}
 check(old&&eq(old.rect,v.oldFootprint)&&eq(old.point,v.oldPoint)&&old.spec.capacity.amount===v.sourceSeats,'old school source mismatch');
 const env=v.existingProposalEnvelope;
 return q=>{const bounds=streetRect(...q),delta=[bounds[0]+sideSetback-env[0],bounds[1]+sideSetback-env[1]],next=shift(env,delta);
  if(!inside(next,bounds))return null;
  return {newEnvelope:next,delta,proposedTeachingFootprint:shift(old.rect,delta),proposedTeachingPoint:[old.point[0]+delta[0],old.point[1]+delta[1]],requiresMultiBlockOwner:true,originalSchoolId:old.id,sourceSeats:old.spec.capacity.amount,localSignedDependencyLocators:localDependencyLocators(shard,p.id,[old.id],[env,bounds]),completeNationwideDependencyProof:false};
 };
}
// Generic equal-weight deterministic optimizer. Future airport/residential/
// industry providers must supply independently authorized/pinned proof and
// reserve actual geometry externally; this function confers no permission.
export function chooseMutuallyExclusive(nodes,{searchLimit=200000}={}){
 check(Array.isArray(nodes)&&nodes.length&&Number.isSafeInteger(searchLimit)&&searchLimit>0,'invalid candidate collection');
 check(new Set(nodes.map(n=>n.id)).size===nodes.length&&nodes.every(n=>typeof n.id==='string'&&Array.isArray(n.options)&&n.options.every(o=>validGeneral(o.q)&&Number.isFinite(o.displacement)&&o.displacement>=0&&typeof o.current==='boolean')),'invalid candidate choices');
 const ordered=[...nodes].sort((a,b)=>a.options.length-b.options.length||order(a.id,b.id)),all=[...nodes].map(n=>n.id).sort(order);
 let best=null,visits=0,capped=false,chosen=[];
 function assess(count,changed,distance){
  const signature=JSON.stringify(all.map(id=>{const v=chosen.find(q=>q.id===id);return [id,v?.option?.q??null];}));
  if(!best||count>best.count||(count===best.count&&(changed<best.changed||(changed===best.changed&&(distance<best.distance||(distance===best.distance&&signature<best.signature))))))best={count,changed,distance,signature,selected:chosen.slice()};
 }
 function walk(i,count,changed,distance){
  if(++visits>searchLimit){capped=true;return;}
  if(best&&(count+ordered.length-i<best.count||(count+ordered.length-i===best.count&&(changed>best.changed||(changed===best.changed&&distance>best.distance)))))return;
  if(i===ordered.length){assess(count,changed,distance);return;}
  const n=ordered[i],choices=[...n.options].sort((a,b)=>Number(b.current)-Number(a.current)||a.displacement-b.displacement||order(a.q.join(','),b.q.join(',')));
  for(const o of choices){if(chosen.some(p=>p.option&&gi(p.option.q,o.q)))continue;chosen.push({id:n.id,option:o});walk(i+1,count+1,changed+(o.current?0:1),distance+o.displacement);chosen.pop();if(capped)break;}
  if(!capped){chosen.push({id:n.id,option:null});walk(i+1,count,changed,distance);chosen.pop();}
 }
 // Always provide a valid baseline (all unselected), never silently claim optimal.
 best={count:0,changed:0,distance:0,signature:'',selected:nodes.map(n=>({id:n.id,option:null}))};
 walk(0,0,0,0);return {...best,visits,searchCapped:capped,optimalWithinEnumeratedOptions:!capped};
}
export function resolveNationalSiteConflicts({institutionReport,schoolReport,parentRoot=join(root,'development/map-versioning/rebuild/rail-map'),maxOptions=24,expandedOptions=128,progress=null}={}){
 check(national&&metre===24&&Number.isSafeInteger(maxOptions)&&maxOptions>=1&&maxOptions<=64&&Number.isSafeInteger(expandedOptions)&&expandedOptions>=maxOptions&&expandedOptions<=256,'invalid national static site resolution');
 const A=readExact(institutionReport,expectedInputs.institution),B=readExact(schoolReport,expectedInputs.school),parent=readArtifact(parentRoot,actualPin),m=parent.manifest;
 check(eq(A.pin,B.pin)&&eq(A.pin,parent.pin)&&A.districts.length===296&&B.districts.length===296,'parent map identity mismatch');
 const {base}=nationalIndex(),regions=world('regions.json'),hydro=world('hydrology.json'),transport=world('transport-network.json');
 check(m.sourceRevision===base.sourceRevision&&m.sourceManifestDigest===base.manifestDigest&&m.waterDigest===hash(hydro)&&m.transportDigest===hash(transport),'original land/road source mismatch');
 const footprints=Object.groupBy(world('settlement-footprints.geojson').features,f=>f.properties.districtId),landCells=Object.groupBy(world('land-cells.json'),r=>r[0]),settlements=Object.groupBy(world('settlements.json'),r=>r.districtId),constraints=siteConstraints(hydro,transport),districts=[];
 let pairCount=0,affected=0,nationalSecondaryExitCount=0,totalInstitution=0,totalSchool=0,affectedInstitution=0,affectedSchool=0;
 for(const d of A.districts){
  const e=B.districts.find(z=>z.district===d.district),ref=m.districts.find(z=>z.id===d.district);
  check(e&&ref&&d.sourceDigest===e.sourceDigest&&d.sourceDigest===ref.digest,'district pin mismatch');
  const aa=d.plans.filter(x=>x.candidateBlock).map(v=>({id:'institution:'+v.blockKey,kind:'institution',v,q:v.candidateBlock.slice(0,4),settlement:v.settlementId})),bb=e.rows.filter(x=>x.candidate?.q).map(v=>({id:'school:'+v.sourceId,kind:'school',v,q:v.candidate.q,settlement:v.settlement}));
  const shard=parent.district(d.district),signedBarrier=barrierGuard(shard);nationalSecondaryExitCount+=signedBarrier.secondaryExitCount;totalInstitution+=aa.length;totalSchool+=bb.length;
  for(const n of [...aa,...bb])check(!signedBarrier.secondaryHit(streetRect(...n.q)),'original proposal has unreviewed secondary exit overlap '+n.id);
  const pairs=[];for(const x of aa)for(const y of bb)if(gi(x.q,y.q))pairs.push([x.id,y.id]);
  if(!pairs.length)continue;pairCount+=pairs.length;
  const ids=new Set(pairs.flat()),affectedNodes=[...aa,...bb].filter(v=>ids.has(v.id)),fixed=[...aa,...bb].filter(v=>!ids.has(v.id));
  affected+=affectedNodes.length;affectedInstitution+=affectedNodes.filter(n=>n.kind==='institution').length;affectedSchool+=affectedNodes.filter(n=>n.kind==='school').length;
  const region=regions.find(r=>r.id===d.district),boundary=base.shards.find(r=>r.districtId===d.district);
  check(region&&boundary&&boundary.digest===ref.adminDigest,'district land owner mismatch');
  const places=new Map(shard.places.map(p=>[p.id,p])),byId=new Map(settlements[d.district].map(q=>[q.id,q])),footById=new Map(footprints[d.district].map(q=>[q.id,q]));
  check(byId.size===settlements[d.district].length&&footById.size===footprints[d.district].length&&byId.size===footById.size,'duplicate/missing original settlement');
  for(const p of shard.places){const q=byId.get(p.id),f=footById.get(p.id);check(q&&f&&q.districtId===d.district&&q.cityId===shard.city&&q.name===p.name&&q.kind===p.kind&&f.properties?.districtId===d.district&&f.properties?.id===p.id&&Math.abs(q.areaKm2-f.properties.areaKm2)<.00001,'signed settlement identity mismatch');}
  const land=landIndex({boundary:boundary.payload.boundary,footprints:footprints[d.district],landCells:landCells[d.district],constraints,expansionKm2:region.constructionKm2.expansion}),reserved=new Set(),cache=new Map();
  function reserve(q){for(const k of cells(q)){check(!reserved.has(k),'overlapping unaffected or original occupancy');reserved.add(k);}}
  for(const p of shard.places)for(const r of p.blocks)reserve(r);
  // Some fixed adjacent institution proposals contain own old block; those
  // original cells already reserved. Fixed proposals' mutual exclusivity
  // was independently proved; original cells are never released.
  for(let i=0;i<fixed.length;i++){check(fixed.slice(0,i).every(y=>!gi(y.q,fixed[i].q)),'unresolved fixed proposal overlap');for(const k of cells(fixed[i].q))reserved.add(k);}
  function enumerate(optionCap){const nodes=[];
  for(const n of affectedNodes){
   const p=places.get(n.settlement),shape=land.shapes.get(n.settlement);
   check(p&&shape,'missing original candidate settlement');
   const evaluate=n.kind==='institution'?institutionGeometry(shard,p,n.v):schoolGeometry(shard,p,n.v);
   const [i,j,nx,ny]=n.q,current=n.q.slice(0,4),key=n.settlement+'/'+nx+'/'+ny;
   if(!cache.has(key))cache.set(key,land.sites(n.settlement,nx,ny,1,1));
   const rows=cache.get(key),options=[],seen=new Set();let eligible=0,roadBlocked=0;
   function add(q){
    const k=q.join(',');if(seen.has(k))return;seen.add(k);
    if(!valid(q)||cells(q).some(c=>reserved.has(c)))return;
    const r=streetRect(...q);if(!land.eligible(shape,...q))return;
    if(signedBarrier.hit(r)){roadBlocked++;return;}
    const proof=evaluate(q);if(!proof)return;
    const displacement=(streetX(q[0])-streetX(i))**2+(streetY(q[1])-streetY(j))**2;
    const v={q,current:eq(q,current),displacement,proof,...noAuthority};
    eligible++;options.push(v);
   }
   add(current);
   // Scan the actual original same-settlement eligible sites, take nearest
   // bounded alternatives by displayed-land displacement. No artificial
   // site at a made-up point; old occupancy never released.
   const nearest=[];for(const q of rows){const r=[q.i,q.j,q.nx,q.ny];if(eq(r,current)||cells(r).some(c=>reserved.has(c)))continue;
    const x=(streetX(r[0])-streetX(i))**2+(streetY(r[1])-streetY(j))**2;
    const v={r,x};if(nearest.length>=optionCap*16&&x>=nearest.at(-1).x)continue;
    let at=nearest.findIndex(a=>a.x>x||(a.x===x&&order(a.r.join(','),r.join(','))>0));if(at<0)at=nearest.length;nearest.splice(at,0,v);if(nearest.length>optionCap*16)nearest.pop();
   }
   for(const a of nearest){if(options.length>=optionCap)break;add(a.r);}
   nodes.push({id:n.id,kind:n.kind,sourceKey:n.kind==='institution'?n.v.blockKey:n.v.sourceId,originalProposal:n.q,settlement:n.settlement,originalPlan:n.v,options,originalLandGeometryEligibleSitesBeforeReservation:rows.length,alternativesEvaluated:seen.size,roadBlocked,optionsBounded:true});
  }
  return nodes;}
  let nodes=enumerate(maxOptions),chosen=chooseMutuallyExclusive(nodes),expandedSearchUsed=false;
  if(chosen.count<nodes.length&&expandedOptions>maxOptions){expandedSearchUsed=true;const larger=enumerate(expandedOptions),retry=chooseMutuallyExclusive(larger,{searchLimit:2000000});if(retry.count>=chosen.count){nodes=larger;chosen=retry;}}
  const selected=chosen.selected.filter(x=>x.option),unselected=chosen.selected.filter(x=>!x.option).map(x=>x.id);
  check(selected.every((x,i)=>selected.slice(0,i).every(y=>!gi(x.option.q,y.option.q))&&cells(x.option.q).every(k=>!reserved.has(k))),'cross-use resolution overlaps reserved land');
  districts.push({district:d.district,sourceDigest:ref.digest,secondaryExitCount:signedBarrier.secondaryExitCount,pairs,nodes,selected,unselected,expandedSearchUsed,optimalWithinEnumeratedOptions:chosen.optimalWithinEnumeratedOptions,searchCapped:chosen.searchCapped,selectedCount:chosen.count,changedOriginalProposals:chosen.changed,displacementSquaredSum:chosen.distance});progress?.(d.district,nodes.length,chosen.count);
 }
 check(nationalSecondaryExitCount===779&&totalInstitution===464,'actual national secondary geometry or original institution source differs');
 return {scope:'joint-site-geometry-resolution-source-v1',pin:parent.pin,originalProofDigests:expectedInputs,originalPairCount:pairCount,affected,nationalSecondaryExitCount,unaffectedInstitution:totalInstitution-affectedInstitution,unaffectedSchool:totalSchool-affectedSchool,districts,priorityPolicy:'equal weight maximizing selected count; minimize altered proposals then squared relocation; stable tie ordering only',...noAuthority};
}
