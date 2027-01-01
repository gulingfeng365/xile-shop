// Source-only composition of a previously verified unsigned district and
// independently reviewed additional original-block single/two-part proposals.
// Never signs a map or changes the original allocation/transport owner.
import {isDeepStrictEqual as same} from 'node:util';
import {bayId,verifySpec} from '../../../site/city2d-map-contract.js';
import {readBlock} from '../../../site/city2d-rebuild-district.js';
import {designService} from './services.mjs';
import {encode,sha} from './artifact.mjs';
import {measuredExistingBlockDigest,reviewExistingAllocationSplitDistrict} from './existing-reblock-impact.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)};
const key=(p,r)=>p.id+':'+r[7]+':'+r[0]+','+r[1];
const coords=l=>({point:l.point,rect:l.rect,parcel:l.parcel,threshold:l.threshold,facing:l.facing,approach:l.approach,sidewalk:l.sidewalk,corner:l.corner});
function addCanonical(draft,s){
 verifySpec(s);ck(s.kind==='service'&&s.institutionalEnvelope==='v1-expanded'&&['hospital-outpatient-and-ward','multi-tenant-shopping-centre'].includes(s.type)&&s.operatingCapacity===null&&same(s,designService(s.type,{use:s.use,levels:s.levels,programLevels:s.programLevels,cityHall:false,institutionalEnvelope:s.institutionalEnvelope})),'noncanonical measured institutional spec');
 let i=draft.specs.findIndex(x=>same(x,s));if(i<0)i=draft.specs.push(s)-1;return i;
}
function maps(a,all){return a.lots.map((x,i)=>{const y=all[i];ck(y&&x.id===y.id&&x.plotId===y.plotId&&x.bays.length<=y.bays.length,'lost original identity or parking');return {id:x.id,plotId:x.plotId,old:coords(x),candidate:coords(y),parking:x.bays.map((old,k)=>({id:bayId(x.id,k+1),old,candidate:y.bays[k]})),newParkingNotAssigned:y.bays.length-x.bays.length};});}
export function materializeInstitutionalSupplementDistrict({pin,parentManifestBytes,previousBytes,baseCandidateBytes,baseReview,additionalPlans}={}){
 const old=JSON.parse(previousBytes),draft=JSON.parse(baseCandidateBytes);
 ck(sha(previousBytes)===baseReview.previousDigest&&sha(baseCandidateBytes)===baseReview.candidateDigest&&baseReview.sourceOnly===true&&baseReview.authorizesWrite===false&&baseReview.mayActivate===false&&same(pin,baseReview.parentPin)&&old.district===baseReview.district,'wrong prior unsigned draft');
 const ps=new Map();for(const p of additionalPlans){ck(p.district===old.district&&!ps.has(p.blockKey)&&p.formalWriteAuthorized===false&&p.activationEligible===false&&p.constructionEligible===false&&p.actualLandRights===null&&p.actualTitleLeaseParkingRights===null&&p.actualRoadAccess===null&&p.actualMigrationApproval===null&&p.actualOperatingCapacity===null&&p.sourceOnly===true&&p.mayActivate===false,'invalid additional candidate scope');ps.set(p.blockKey,p);}
 const applied=[],allPlanProofs=baseReview.changed.map(x=>({placeId:x.placeId,blockIndex:x.blockIndex,beforeBlockDigest:x.beforeBlockDigest,afterBlockDigests:[x.afterBlockDigest]}));
 for(const [i,p] of old.places.entries()){
  const q=draft.places[i];ck(q.id===p.id&&q.blocks.length===p.blocks.length,'prior same-block draft expected');const next=[];
  for(const [j,r] of p.blocks.entries()){
   const plan=ps.get(key(p,r)),priorCandidate=q.blocks[j];if(!plan){next.push(priorCandidate);continue;}
   ck(same(priorCandidate,r)&&same(r,plan.originalRawBlock)&&sha(Buffer.from(JSON.stringify(r)))===plan.originalRawBlockDigest&&same(r.slice(0,5),plan.parentBlock)&&r[5].length===plan.parentRowSplit&&r[9]==null,'extra candidate overwrites selected original block or wrong parent');ps.delete(plan.blockKey);
   const a=readBlock(old,p,r),codes=[...r[5],...r[6]],targets=new Map(plan.expanded.map(t=>[t.id,t]));
   ck(targets.size===plan.targets.length&&targets.size===plan.expanded.length&&new Set(plan.targets.map(x=>x.id)).size===targets.size&&plan.targets.every(x=>targets.get(x.id)?.type===x.type),'wrong exact target identity');
   for(const [k,lot] of a.lots.entries()){
    const t=targets.get(lot.id);if(!t)continue;const n=t.measuredSpec;
    ck(t.type===lot.spec.type&&t.oldGrossM2===lot.spec.grossM2&&same(t.designCapacity,lot.spec.capacity)&&same(n.capacity,lot.spec.capacity)&&n.levels===lot.spec.levels&&n.programLevels===lot.spec.programLevels&&n.use===lot.spec.use,'old capacity/program/identity changed');
    const v=addCanonical(draft,n);if(codes[k]<0){const m=-codes[k]-1;draft.legacy[m]=draft.legacy[m].slice();draft.legacy[m][1]=v;}else codes[k]=v;targets.delete(lot.id);
   }
   ck(!targets.size,'unapplied target');
   // Require exact physical extents, axis, per-row counts and serial start
   // from independently reviewed raw records. Re-intern all local spec ids.
   const shapes=plan.candidateRawBlocks;
   ck(Array.isArray(shapes)&&[1,2].includes(shapes.length),'not one or two actual native parts');let cursor=0;
   const real=shapes.map(s=>{ck(Array.isArray(s)&&s.slice(0,5).every(Number.isSafeInteger)&&Array.isArray(s[5])&&Array.isArray(s[6])&&Number.isSafeInteger(s[7])&&s[9]==null,'bad native part');const l=s[5].length,h=s[6].length;ck(l+h>0&&cursor+l+h<=codes.length,'wrong part lot count');const rowA=codes.slice(cursor,cursor+l),rowB=codes.slice(cursor+l,cursor+l+h);cursor+=l+h;return [...s.slice(0,5),rowA,rowB,s[7],...r.slice(8)];});
   const qx=Math.min(...real.map(s=>s[0])),qy=Math.min(...real.map(s=>s[1])),qw=Math.max(...real.map(s=>s[0]+s[2]))-qx,qh=Math.max(...real.map(s=>s[1]+s[3]))-qy;ck(same(plan.candidateUnion,[qx,qy,qw,qh])&&real.reduce((n,s)=>n+s[2]*s[3],0)===qw*qh,'wrong exact union of native parts');
   ck(cursor===codes.length,'original lots not exhausted');const actual=real.flatMap(s=>readBlock(draft,q,s).lots);
   ck(same(maps(a,actual),plan.prospectiveAddressAndParking),'actual old/new address/parking plan mismatch');
   const digests=real.map(s=>measuredExistingBlockDigest(draft,q,s));allPlanProofs.push({placeId:p.id,blockIndex:j,beforeBlockDigest:measuredExistingBlockDigest(old,p,r),afterBlockDigests:digests});
   next.push(...real);applied.push({blockKey:plan.blockKey,targets:plan.targets,partCount:real.length,localSignedDependencyLocators:plan.signedDependencies?.localSignedRefs??null});
  }
  q.blocks=next;
 }
 ck(!ps.size,'unapplied additional block plans');
 const candidateBytes=encode(draft),review=reviewExistingAllocationSplitDistrict({expectedParentPin:pin,parentManifestBytes,previousBytes,candidateBytes,plans:allPlanProofs});
 ck(review.counts.changedBlocks===baseReview.counts.changedBlocks+applied.length&&review.counts.splitBlocks===applied.filter(p=>p.partCount===2).length&&review.mayActivate===false&&review.authorizesWrite===false,'incomplete combined allocation review');
 return {candidateBytes,review,applied};
}
