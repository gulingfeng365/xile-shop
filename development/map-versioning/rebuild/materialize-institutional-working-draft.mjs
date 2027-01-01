// Generate an UNSIGNED, non-activatable institutional geometry working
// artifact from the exact #2443 land preflight. Never calls seal(), revise(),
// release-gate, any game, a production owner or a route/rights mutation.
import {readFileSync,mkdirSync,writeFileSync,realpathSync,existsSync} from 'node:fs';
import {join,resolve,dirname,sep} from 'node:path';
import {isDeepStrictEqual as same} from 'node:util';
import {national,metre} from '../../../site/city2d-grid.js';
import {bayId,verifySpec,requirePin} from '../../../site/city2d-map-contract.js';
import {readBlock} from '../../../site/city2d-rebuild-district.js';
import {designService} from './services.mjs';
import {sha,encode,districtPath} from './artifact.mjs';
import {reviewExistingReblockDistrict,measuredExistingBlockDigest} from './existing-reblock-impact.mjs';
import {projectJointDistrict} from './joint-institution-replay.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)};
const ready=new Set(['same-block-repack','adjacent-extent-review','same-settlement-whole-block-relocation-review']);
const schoolReady='whole-campus-relocation-geometric-candidate';
const geometryRef='d23dc64b534123bf22f497499f956ce6b9b0c9f3';
const landRef='c8fab364ad3578ce7b1b39015c719ab1da1a7d11';
const landBlobs={'settlement-footprints.geojson':'10628fc45ebef2d35dac4aad3273f022d12dbb3a','settlements.json':'5809312bd9ca55ca561f0facb8d10084518b647f','land-cells.json':'f429a93e0b5109a421140a26fb83d3edc9f26b8f'};
const key=(p,r)=>p.id+':'+r[7]+':'+r[0]+','+r[1];
const coords=l=>({point:l.point,rect:l.rect,parcel:l.parcel,threshold:l.threshold,facing:l.facing,approach:l.approach,sidewalk:l.sidewalk,corner:l.corner});
const validGrid=q=>Array.isArray(q)&&q.length>=4&&q.slice(0,4).every(Number.isSafeInteger)&&q[0]>=0&&q[1]>=0&&q[2]>0&&q[3]>0;
const intersects=(a,b)=>validGrid(a)&&validGrid(b)&&a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];
function pinnedJson(bytes,expected,label){
 ck(/^[0-9a-f]{64}$/.test(expected)&&sha(bytes)===expected,label+' independent exact hash mismatch');
 return JSON.parse(bytes);
}
function scope(report,pin,kind){
 ck(same(report.pin,pin)&&report.sourceLandGitRef===landRef&&same(report.sourceLandBlobs,landBlobs)&&report.formalWriteAuthorized===false&&
    report.actualLandRights===null&&Array.isArray(report.districts)&&report.districts.length===296&&
    new Set(report.districts.map(d=>d.district)).size===296,kind+' incomplete or wrong original land snapshot');
 if(kind==='institution'){
  ck(report.scope==='static-institutional-envelope-site-review-v1'&&report.geometryGitRef===geometryRef&&
    report.sourceOnly===true&&report.activationEligible===false&&report.constructionEligible===false,kind+' incorrect source boundary');
 }else ck(report.scope==='national-signed-school-campus-land-preflight-v1'&&report.mayActivate===false,kind+' incorrect source boundary');
}
function placementMatches(plan,oldBlock,newBlock){
 const actual=oldBlock.lots.map((a,i)=>{
  const b=newBlock.lots[i];ck(a.id===b?.id&&a.plotId===b?.plotId&&a.bays.length<=b.bays.length,'old lot or bay lost');
  return {id:a.id,plotId:a.plotId,old:coords(a),candidate:coords(b),
    parking:a.bays.map((old,j)=>({id:bayId(a.id,j+1),old,candidate:b.bays[j]})),newParkingNotAssigned:b.bays.length-a.bays.length};
 });
 ck(same(actual,plan.prospectiveAddressAndParking),'decoded geometry does not reproduce actual reviewed old/new land plan');
}
function addSpec(shard,s){
 verifySpec(s);
 ck(s.kind==='service'&&s.institutionalEnvelope==='v1-expanded'&&
    ['hospital-outpatient-and-ward','multi-tenant-shopping-centre'].includes(s.type)&&s.operatingCapacity===null,
    'not independently measured institutional design');
 ck(same(s,designService(s.type,{use:s.use,levels:s.levels,programLevels:s.programLevels,cityHall:false,institutionalEnvelope:s.institutionalEnvelope})),
    'canonical measured service design differs');
 let i=shard.specs.findIndex(x=>same(x,s));if(i<0)i=shard.specs.push(s)-1;return i;
}
// Takes real prior pinned bytes and the exact two preflight district records.
// Proposals meeting a known cross-purpose occupied footprint are withheld;
// no priority or legal allocation is fabricated.
export function materializeInstitutionalDistrict({pin,parentManifestBytes,previousBytes,landDistrict,schoolDistrict}={}){
 const old=JSON.parse(previousBytes),draft=structuredClone(old);
 ck(sha(previousBytes)===landDistrict.sourceDigest&&landDistrict.sourceDigest===schoolDistrict.sourceDigest&&
   old.district===landDistrict.district&&old.district===schoolDistrict.district,'signed district bytes mismatch');
 const originals=new Map(old.places.map((p,i)=>[p.id,{p,i}])),selected=[],withheld=[],unresolved=[];
 const schools=schoolDistrict.rows.filter(r=>r.state===schoolReady);
 for(const school of schools)ck(validGrid(school.candidate?.q)&&school.mayActivate===false&&school.actualLandRights===null,'invalid school geometry candidate');
 const seen=new Set();
 for(const plan of landDistrict.plans){
  ck(plan.district===old.district&&!seen.has(plan.blockKey)&&plan.activationEligible===false&&plan.constructionEligible===false&&plan.formalWriteAuthorized===false,'wrong or duplicate original land proposal');
  seen.add(plan.blockKey);
  if(!ready.has(plan.status)){unresolved.push({blockKey:plan.blockKey,status:plan.status,targets:plan.targets});continue;}
  ck(plan.actualLandRights===null&&plan.actualTitleLeaseParkingRights===null&&validGrid(plan.candidateBlock),'noncandidate or claimed title');
  const conflicts=schools.filter(s=>intersects(plan.candidateBlock,s.candidate.q)).map(s=>s.sourceId).sort();
  if(conflicts.length){withheld.push({blockKey:plan.blockKey,targets:plan.targets,conflicts,reason:'cross-purpose conflict; no priority or allocation assumed'});continue;}
  const lookup=originals.get(plan.settlementId);ck(lookup,'missing original settlement');
  const p=lookup.p,q=draft.places[lookup.i],j=p.blocks.findIndex(r=>key(p,r)===plan.blockKey);
  ck(j>=0,'missing original block key');
  const r=p.blocks[j],prior=readBlock(old,p,r);
  ck(same(r.slice(0,5),plan.parentBlock)&&r[5].length===plan.parentRowSplit&&r[9]==null&&!prior.stations?.length,'actual source block changed');
  const codes=[...r[5],...r[6]],proposals=new Map(plan.expanded.map(x=>[x.id,x]));
  ck(proposals.size===plan.expanded.length&&proposals.size===plan.targets.length&&new Set(plan.targets.map(t=>t.id)).size===plan.targets.length&&plan.targets.every(t=>proposals.get(t.id)?.type===t.type),'incomplete or wrong changed design references');
  for(const [i,lot] of prior.lots.entries()){
   const e=proposals.get(lot.id);if(!e)continue;
   ck(e.type===lot.spec.type&&lot.spec.grossM2===e.oldGrossM2&&same(e.designCapacity,lot.spec.capacity)&&
      e.measuredSpec.levels===lot.spec.levels&&e.measuredSpec.kind===lot.spec.kind&&e.measuredSpec.use===lot.spec.use&&same(e.measuredSpec.capacity,lot.spec.capacity),
      'old measured service capacity or owner type differs');
   const n=addSpec(draft,e.measuredSpec);
   if(codes[i]<0){const k=-codes[i]-1;draft.legacy[k]=draft.legacy[k].slice();draft.legacy[k][1]=n;}
   else codes[i]=n;
   proposals.delete(lot.id);
  }
  ck(!proposals.size&&Number.isInteger(plan.candidateRowSplit)&&plan.candidateRowSplit>=0&&plan.candidateRowSplit<=codes.length,'missing changed lot or row split');
  const moved=[...plan.candidateBlock,codes.slice(0,plan.candidateRowSplit),codes.slice(plan.candidateRowSplit),r[7],...r.slice(8)];
  q.blocks[j]=moved;
  selected.push({plan,p,q,r,moved,j,prior});
 }
 // Materialize all selected blocks from one district together before the
 // original structural/identity replay; exact layout and intended parking
 // positions must still equal the independently measured land proposal.
 const reblockPlans=[];
 for(const x of selected){
  placementMatches(x.plan,x.prior,readBlock(draft,x.q,x.moved));
  reblockPlans.push({placeId:x.p.id,blockIndex:x.j,beforeBlockDigest:measuredExistingBlockDigest(old,x.p,x.r),
    afterBlockDigest:measuredExistingBlockDigest(draft,x.q,x.moved)});
 }
 const candidateBytes=encode(draft);
 const review=reviewExistingReblockDistrict({expectedParentPin:pin,parentManifestBytes,previousBytes,candidateBytes,plans:reblockPlans});
 ck(review.counts.changedBlocks===selected.length&&review.mayActivate===false&&review.authorizesWrite===false,'reblock review incomplete');
 return {candidateBytes,review,selected:selected.map(x=>({blockKey:x.plan.blockKey,targets:x.plan.targets,originalSignedDependencyLocators:x.plan.signedDependencies.localSignedRefs,jointSelectedDependencyLocators:x.plan.jointSelectedDependencyLocators??null})),withheld,unresolved};
}
// External bytes are independently pinned and formally unsigned. The output
// folder must be new and outside the signed parent. We write only changed
// district work products and an explicitly non-signable draft inventory.
// No manifest.json or pin.json child is created.
export function materializeInstitutionalWorkingDraft({parentRoot,expectedParentPin,landReportBytes,expectedLandReportSha,schoolReportBytes,expectedSchoolReportSha,jointReportBytes=null,expectedJointReportSha=null,output}={}){
 ck(national===true&&metre===24,'national static frame required');
 const pin=requirePin(expectedParentPin),parent=realpathSync(parentRoot);
 const mb=readFileSync(join(parent,'manifest.json')),manifest=pinnedJson(mb,pin.manifestDigest,'parent manifest');
 ck(manifest.revision===pin.revision&&manifest.districts.length===296,'wrong actual national parent');
 const lands=pinnedJson(landReportBytes,expectedLandReportSha,'institutional plan'),schools=pinnedJson(schoolReportBytes,expectedSchoolReportSha,'school plan');
 scope(lands,pin,'institution');scope(schools,pin,'school');
 const joint=jointReportBytes===null?null:pinnedJson(jointReportBytes,expectedJointReportSha,'joint resolution');
 ck(!joint||joint.scope==='joint-site-geometry-resolution-source-v1'&&same(joint.pin,pin)&&same(joint.originalProofDigests,{institution:expectedLandReportSha,school:expectedSchoolReportSha})&&joint.formalWriteAuthorized===false&&joint.mayActivate===false&&joint.actualLandRights===null&&joint.actualPlacement===null&&joint.actualRoadAccess===null&&joint.actualMigrationApproval===null,'wrong independently pinned joint proof');
 if(joint?.nationalSecondaryExitCount!=null){
  const adm=schools.administrativeEvidence;
  ck(joint.nationalSecondaryExitCount===779&&schools.districts.every(d=>Number.isSafeInteger(d.secondaryExitCount)&&d.secondaryExitCount>=0)&&schools.districts.reduce((n,d)=>n+d.secondaryExitCount,0)===779&&adm?.districtAdminDigestsVerified===296&&adm.sourceManifestDigest===manifest.sourceManifestDigest&&adm.sourceRevision===manifest.sourceRevision&&adm.sourceGeometryVersion===manifest.sourceGeometryVersion,'joint secondary/administrative coverage incomplete');
 }
 const jointBy=new Map((joint?.districts??[]).map(d=>[d.district,d]));ck(!joint||jointBy.size===joint.districts.length,'duplicate joint district');

 const landBy=new Map(lands.districts.map(d=>[d.district,d])),schoolBy=new Map(schools.districts.map(d=>[d.district,d]));
 const out=join(realpathSync(dirname(resolve(output))),resolve(output).split(sep).at(-1));
 ck(!existsSync(out)&&out!==parent&&!out.startsWith(parent+sep),'new independent source artifact directory required');
 mkdirSync(out,{mode:0o700});mkdirSync(join(out,'changed-districts'),{mode:0o700});mkdirSync(join(out,'reviews'),{mode:0o700});
 const rows=[],counts={districts:0,changedDistricts:0,selectedBlocks:0,selectedInstitutions:0,withheldBlocks:0,withheldInstitutions:0,crossUseConflicts:0,unresolvedBlocks:0,unresolvedInstitutions:0,changedPublicObjects:0,jointResolvedNodes:0,jointChangedOriginalProposals:0};
 for(const d of manifest.districts){
  const raw=readFileSync(districtPath(parent,d.id)),l=landBy.get(d.id),s=schoolBy.get(d.id);
  ck(sha(raw)===d.digest&&raw.length===d.bytes&&l?.sourceDigest===d.digest&&s?.sourceDigest===d.digest,'unverified district inputs');
  // Even unchanged districts are accounted for with the real pinned bytes;
  // only actual institutional districts need an expensive reblock replay.
  if(!l.plans.length){rows.push({district:d.id,originalDigest:d.digest,unsignedCandidateDigest:d.digest,status:'no institutional plan'});counts.districts++;continue;}
  const projected=joint?projectJointDistrict(l,s,jointBy.get(d.id)):{land:l,school:s,resolved:0,changed:0};
  counts.jointResolvedNodes+=projected.resolved;counts.jointChangedOriginalProposals+=projected.changed;
  const x=materializeInstitutionalDistrict({pin,parentManifestBytes:mb,previousBytes:raw,landDistrict:projected.land,schoolDistrict:projected.school});
  const {review,selected,withheld,unresolved}=x;
  counts.districts++;counts.selectedBlocks+=selected.length;counts.selectedInstitutions+=selected.reduce((a,p)=>a+p.targets.length,0);
  counts.withheldBlocks+=withheld.length;counts.withheldInstitutions+=withheld.reduce((a,p)=>a+p.targets.length,0);
  counts.crossUseConflicts+=withheld.reduce((a,p)=>a+p.conflicts.length,0);
  counts.unresolvedBlocks+=unresolved.length;counts.unresolvedInstitutions+=unresolved.reduce((a,p)=>a+p.targets.length,0);
  counts.changedPublicObjects+=review.counts.changedPublicObjects;
  const rec={district:d.id,originalDigest:d.digest,unsignedCandidateDigest:review.candidateDigest,status:selected.length?'partial unsigned geometry':'no selected candidate',selected,withheld,unresolved,review};
  if(selected.length){writeFileSync(join(out,'changed-districts',d.id+'.json'),x.candidateBytes,{flag:'wx',mode:0o600});counts.changedDistricts++;}
  const proof=encode(rec);writeFileSync(join(out,'reviews',d.id+'.json'),proof,{flag:'wx',mode:0o600});
  rows.push({district:d.id,originalDigest:d.digest,unsignedCandidateDigest:review.candidateDigest,reviewDigest:sha(proof),status:rec.status});
 }
 ck(counts.districts===296&&(!joint||counts.jointResolvedNodes===joint.affected&&counts.withheldInstitutions===0&&[...jointBy.keys()].every(k=>landBy.has(k))),'incomplete source draft');
 const inventory={kind:'unsigned-institutional-working-draft-not-a-map',sourceOnly:true,signedMap:false,authorizesWrite:false,mayActivate:false,parentPin:pin,
   landPreflightSha:expectedLandReportSha,schoolPreflightSha:expectedSchoolReportSha,jointPreflightSha:expectedJointReportSha,schoolGeometryGitRef:schools.geometryGitRef??null,schoolAdministrativeEvidence:schools.administrativeEvidence??null,verifiedJointSecondaryExitCount:joint?.nationalSecondaryExitCount??null,geometryRef,landRef,landBlobs,reblockImpactSource:'0b71c1ac7f6112a7ea78b70da236d0c3c51c6f4d',counts,rows,
   unresolved:[joint?'school candidate collisions resolved only for pinned geometry; airports, housing, industry and actual campus placement still outstanding':'cross-purpose alternate sites including airports, housing and industry; this only withheld conflicts against school candidates',
     'original complete route/road/station/land and actual legal rights; permanent addresses/parking and private save migration',
     'original regional allocation ledger re-review, full signed child and actual official acceptance']};
 writeFileSync(join(out,'draft-inventory.json'),encode(inventory),{flag:'wx',mode:0o600});
 return inventory;
}
